"""Lumière du casino, calculée dans Blender (Cycles), rebonds compris : casino/tex/lumiere_{sol,murs,plafond}.webp et casino/view/bake-data.js.
  python tools/casino-lumiere.py [rayons par pixel, 96 par défaut ; 24 pour un essai ; 0 pour régler EXPO sans recalculer] [sol,murs,plafond] [vip]
avec « vip » : le sous-sol (tex/lumiere_vip_*.webp et view/bake-data-vip.js)
À relancer quand un meuble fixe, un mur ou une lampe du casino change de place. Demande Chrome, Blender 5 et Pillow
(CHROME_PATH et BLENDER_PATH s'ils sont ailleurs). Aucun serveur : Chrome construit la salle du jeu (tools/casino-lumiere.html),
la donne en un fichier, Blender l'éclaire, et les images sont compressées ici."""
import base64, json, os, re, shutil, subprocess, sys, tempfile, threading, time

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
VIP = 'vip' in sys.argv
WORK = os.environ.get('LUMIERE_DIR') or os.path.join(tempfile.gettempdir(), 'casino-lumiere' + ('-vip' if VIP else ''))
PRE = 'vip_' if VIP else ''
# surfaces de chaque image et sa taille ; les murs se rangent en bandes
MAPS = {'sol': (2048, 1962), 'murs': (2048, 1024), 'plafond': (1024, 1536)}
WALL_PX = 32  # pixels par mètre de mur
# réglage de la lumière : force, et contraste (moins de 1 : remonte les ombres, comme l'œil qui s'habitue)
EXPO = {'sol': (1.65, 1.1), 'murs': (1.7, 0.88), 'plafond': (1.25, 0.9), 'nuages': (1.7, 0.62)}
if VIP:  # murs bleu nuit et marbre noir renvoient moins de lumière
    EXPO = {'sol': (2.0, 1.05), 'murs': (2.3, 0.85), 'plafond': (1.6, 0.9), 'nuages': (1.9, 0.62)}
PALE = {'nuages': 0.55, 'plafond': 0.25}  # part de blanc rendue à la lumière : le rouge de la moquette et des murs y rebondit beaucoup


def export():
    chrome = os.environ.get('CHROME_PATH') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
    prof = tempfile.mkdtemp(prefix='profil_', dir=WORK)
    p = subprocess.Popen([chrome, '--headless=new', '--no-first-run', '--mute-audio', '--user-data-dir=' + prof, '--allow-file-access-from-files', '--enable-logging=stderr', '--log-level=0',
                          'file:///' + os.path.join(HERE, 'casino-lumiere.html').replace('\\', '/') + ('#vip' if VIP else '')], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding='utf8', errors='replace')
    stop = threading.Timer(90, p.kill); stop.start(); data = bytearray(); ok = False
    for line in p.stderr:
        m = re.search(r'"##(.*?)", source', line)
        if not m:
            continue
        if m[1].startswith('BIN '):
            data += base64.b64decode(m[1][4:]); continue
        print('salle :', m[1][:600], flush=True); ok = m[1] == 'FIN'
        if ok or m[1].startswith('ECHEC'):
            break
    stop.cancel(); p.kill(); p.wait(); time.sleep(0.5); shutil.rmtree(prof, ignore_errors=True)
    if not ok:
        sys.exit("La salle n'est pas sortie de Chrome.")
    with open(os.path.join(WORK, 'salle.bin'), 'wb') as f:
        f.write(data)


def layout(surfaces):
    """où va chaque surface : { nom: [image, x, y, l, h] } en parts de l'image, origine en bas à gauche"""
    rects = {'sol': ['sol', 0, 0, 1, 1], 'plafond': ['plafond', 0, 0, 1, 0.5], 'nuages': ['plafond', 0, 0.5, 1, 0.5]}
    W, H = MAPS['murs']; x = y = row = 0; size = lambda a: sum(k * k for k in a) ** 0.5
    for s in sorted((s for s in surfaces if s['name'].startswith('mur')), key=lambda s: -size(s['v'])):
        w, h = round(size(s['u']) * WALL_PX), round(size(s['v']) * WALL_PX)
        if x + w + 8 > W:
            x = 0; y += row; row = 0
        rects[s['name']] = ['murs', (x + 4.5) / W, (y + 4.5) / H, (w - 1) / W, (h - 1) / H]; x += w + 8; row = max(row, h + 8)
    assert y + row <= H, 'les murs débordent de leur image'
    return rects


def light(samples, only):
    """dans Blender : reconstruit la salle, l'éclaire, écrit <image>.npy"""
    import math
    import bpy
    import numpy as np
    from mathutils import Matrix
    raw = open(os.path.join(WORK, 'salle.bin'), 'rb').read(); n = int.from_bytes(raw[:4], 'little'); S = json.loads(raw[4:4 + n]); raw = raw[4 + n:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; col = sc.collection
    Y = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)  # y vers le haut (three) -> z vers le haut (Blender)
    P = lambda x, y, z: (x, -z, y)
    mats = []
    for tube in (False, True):  # les tubes lumineux (gorges) éclairent bien plus que les enseignes et les écrans
        for k, m in enumerate(S['mats']):
            b = bpy.data.materials.new(f'm{k}{tube}'); q = b.node_tree.nodes['Principled BSDF']; c = (*[min(0.9, v) for v in m['color']], 1)
            q.inputs['Base Color'].default_value = c; q.inputs['Metallic'].default_value = m['metal'] * 0.8; q.inputs['Roughness'].default_value = max(0.35, m['rough'])
            if m['glow']:
                q.inputs['Emission Color'].default_value = (*m['color'], 1); q.inputs['Emission Strength'].default_value = 22 if tube and m['cove'] else 0 if tube else 1.2  # les LED des bornes changent de couleur : pas de lumière figée
            mats.append(b)
    geo = {}
    for gi, mi, *e in S['objects']:
        g = S['geos'][gi]; key = (gi, mi)
        if key not in geo:
            p = np.frombuffer(raw, '<f4', g['p'][1], g['p'][0]); i = np.frombuffer(raw, '<u4', g['i'][1], g['i'][0])
            me = bpy.data.meshes.new('g'); nt = len(i) // 3; me.vertices.add(len(p) // 3); me.vertices.foreach_set('co', p); me.loops.add(nt * 3); me.loops.foreach_set('vertex_index', i[:nt * 3].astype('i4'))
            me.polygons.add(nt); me.polygons.foreach_set('loop_start', np.arange(0, nt * 3, 3, 'i4')); me.materials.append(mats[mi + (len(S['mats']) if g['tube'] else 0)]); me.update(); me.validate(); geo[key] = me
        o = bpy.data.objects.new('o', geo[key]); col.objects.link(o); o.matrix_world = Matrix((Y @ np.array(e).reshape(4, 4).T).tolist())

    def lamp(kind, at, energy, radius, color, **kw):
        L = bpy.data.lights.new('l', kind); L.energy = energy; L.shadow_soft_size = radius; L.color = color
        for k, v in kw.items():
            setattr(L, k, v)
        o = bpy.data.objects.new('l', L); o.location = P(*at); col.objects.link(o)
    WARM = (1, 0.78, 0.55)
    for x, y, z, *k in S['down']:
        lamp('SPOT', (x, y - 0.03, z), 330 * (k[0] if k else 1), 0.09, WARM, spot_size=1.65, spot_blend=1.0)
    for x, y, z, ry in S['sconces']:
        for dy in (0.24, -0.24):  # l'abat-jour laisse passer la lumière en haut et en bas
            lamp('POINT', (x + math.sin(ry) * 0.3, y + dy, z + math.cos(ry) * 0.3), 20 if VIP else 8, 0.08, (1, 0.68, 0.4))
    for x, y, z in S.get('art', []):  # lampes à tableau
        lamp('POINT', (x, y, z), 7, 0.1, (1, 0.8, 0.58))
    for x, y, z, *k in S['hung']:
        lamp('POINT', (x, y - 0.12, z), 60 * (k[0] if k else 1), 0.25, WARM)
    # surfaces à éclairer : des plans juste devant les vraies, invisibles aux rayons
    def denoise(a):
        # débruiteur d'Intel (Open Image Denoise), par le compositeur
        H, W = a.shape[:2]; src = bpy.data.images.new('bruit', W, H, float_buffer=True, alpha=False); src.colorspace_settings.name = 'Non-Color'
        q = np.ones((H, W, 4), 'f'); q[..., :3] = a; src.pixels.foreach_set(q.ravel()); src.update()
        f = os.path.join(WORK, 'bruit.exr'); src.filepath_raw = f; src.file_format = 'OPEN_EXR'; src.save(); src = bpy.data.images.load(f, check_existing=False)
        s2 = bpy.data.scenes.new('d'); s2.render.resolution_x, s2.render.resolution_y, s2.render.resolution_percentage = W, H, 100; s2.render.engine = 'BLENDER_WORKBENCH'
        s2.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s2.collection.objects.link(s2.camera)
        g = bpy.data.node_groups.new('d', 'CompositorNodeTree'); g.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); s2.compositing_node_group = g
        i, d, o = g.nodes.new('CompositorNodeImage'), g.nodes.new('CompositorNodeDenoise'), g.nodes.new('NodeGroupOutput'); i.image = src
        g.links.new(i.outputs['Image'], d.inputs['Image']); g.links.new(d.outputs['Image'], o.inputs[0])
        s2.render.image_settings.file_format = 'OPEN_EXR'; s2.render.image_settings.color_depth = '32'; s2.render.filepath = os.path.join(WORK, 'net.exr')
        bpy.ops.render.render(write_still=True, scene=s2.name)
        r = bpy.data.images.load(s2.render.filepath, check_existing=False); out = np.empty(W * H * 4, 'f'); r.pixels.foreach_get(out)
        return np.maximum(0, out.reshape(H, W, 4)[..., :3])

    rects = layout(S['surfaces']); parts = {k: ([], [], []) for k in MAPS}
    for s in S['surfaces']:
        im, rx, ry, rw, rh = rects[s['name']]; vs, fs, uv = parts[im]; o, u, v, nn = (np.array(s[k], float) for k in 'ouvn')
        if s['name'] == 'nuages':  # sous chaque plafond suspendu, à sa hauteur
            for c in S['clouds']:
                q = np.array(c['out']); m = q.mean(0); q = m + (q - m) * 1.03; a = len(vs)
                vs += [P(x, c['y'] - 0.08, z) for x, z in q]; fs.append(list(range(a, a + len(q))))
                uv += [(rx + (x - o[0]) / u[0] * rw, ry + (z - o[2]) / v[2] * rh) for x, z in q]
            continue
        lift = 0.03 if s['name'] in ('sol', 'plafond') else 0.1; a = len(vs)
        for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
            # les murs s'arrêtent juste avant le sol et le plafond
            e = 0 if s['name'] in ('sol', 'plafond') else 0.004; vs.append(P(*(o + u * abs(i - e) + v * abs(j - e) + nn * lift))); uv.append((rx + i * rw, ry + j * rh))
        fs.append([a, a + 1, a + 2, a + 3])
    prefs = bpy.context.preferences.addons['cycles'].preferences; sc.cycles.device = 'CPU'
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
        except TypeError:
            continue
        found = [d for d in prefs.devices if d.type == kind]
        if found:
            for d in prefs.devices:
                d.use = d.type == kind
            sc.cycles.device = 'GPU'; print('##', kind, found[0].name, flush=True); break
    c = sc.cycles; c.samples = samples; c.use_adaptive_sampling = False; c.max_bounces = 8; c.diffuse_bounces = 6; c.glossy_bounces = 2; c.sample_clamp_indirect = 3; c.caustics_reflective = c.caustics_refractive = False
    b = sc.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 4
    for name in only:
        W, H = MAPS[name]; vs, fs, uv = parts[name]; t0 = time.time()
        # la normale de chaque plan regarde la salle
        me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); layer = me.uv_layers.new(name='UV')
        for l in me.loops:
            layer.data[l.index].uv = uv[l.vertex_index]
        want = {}; k = 0
        for s in S['surfaces']:
            if rects[s['name']][0] == name:
                for _ in range(len(S['clouds']) if s['name'] == 'nuages' else 1):
                    want[k] = P(*s['n']); k += 1
        bad = [p.index for p in me.polygons if sum(a * d for a, d in zip(p.normal, want[p.index])) < 0]
        if bad:
            for i in bad:
                me.polygons[i].flip()
        me.update()
        o = bpy.data.objects.new(name, me); col.objects.link(o)
        for k in ('diffuse', 'glossy', 'transmission', 'shadow', 'volume_scatter'):
            setattr(o, 'visible_' + k, False)
        m = bpy.data.materials.new(name); me.materials.append(m); t = m.node_tree.nodes.new('ShaderNodeTexImage')
        im = bpy.data.images.new(name, W, H, float_buffer=True, alpha=False); t.image = im; m.node_tree.nodes.active = t
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='DIFFUSE', use_clear=True, margin=4)
        a = np.empty(W * H * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[..., :3]; raw_mean = a.mean(); a = denoise(a); np.save(os.path.join(WORK, name + '.npy'), a)
        print(f'## {name} : {time.time() - t0:.0f} s, moyenne {raw_mean:.3f} -> {a.mean():.3f}, 99 % sous {np.percentile(a, 99):.2f}', flush=True)
        bpy.data.objects.remove(o)


def pack():
    """images compressées (racine carrée du navigateur : sRGB) et table des surfaces"""
    import numpy as np
    from PIL import Image
    raw = open(os.path.join(WORK, 'salle.bin'), 'rb').read(); n = int.from_bytes(raw[:4], 'little'); S = json.loads(raw[4:4 + n]); maps = {}
    for name in MAPS:
        a = np.load(os.path.join(WORK, name + '.npy')); half = a.shape[0] // 2
        for zone, key in ((a[:half], name), (a[half:], 'nuages' if name == 'plafond' else name)):
            lum = np.maximum(zone.mean(2, keepdims=True), 1e-5); on = lum[lum > 2e-3]; print(f'  {key} : médiane {np.median(on):.3f}', end='')
            zone += (lum - zone) * PALE.get(key, 0)
            zone *= EXPO[key][0] * lum ** (EXPO[key][1] - 1); print(f' -> {np.median(zone.mean(2, keepdims=True)[lum > 2e-3]):.3f}')
        top = float(np.percentile(a[a.sum(2) > 0], 99.7)); x = np.clip(a / top, 0, 1)
        x = np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055); f = os.path.join(ROOT, 'casino', 'tex', f'lumiere_{PRE}{name}.webp')
        Image.fromarray((x[::-1] * 255 + 0.5).astype('uint8')).save(f, quality=88, method=6); maps[name] = {'gain': round(top, 4)}
        print(name, os.path.getsize(f) // 1024, 'Ko')
    rects = {k: [v[0], *[round(q, 6) for q in v[1:]]] for k, v in layout(S['surfaces']).items()}
    with open(os.path.join(ROOT, 'casino', 'view', 'bake-data-vip.js' if VIP else 'bake-data.js'), 'w', encoding='utf8', newline='\n') as f:
        f.write('// Écrit par tools/casino-lumiere.py : ne pas modifier à la main.\n// maps : force de la lumière de chaque image ; rects : place de chaque surface (image, x, y, largeur, hauteur)\n'
                f"export const LUMIERE = {{ v: '{int(time.time()):x}',{' pre: ' + repr(PRE) + ',' if VIP else ''} maps: {json.dumps(maps)},\n  rects: {json.dumps(rects)} }};\n")


if '--' in sys.argv:  # appelé par Blender
    a = sys.argv[sys.argv.index('--') + 1:]; light(int(a[0]), a[1].split(','))
else:
    os.makedirs(WORK, exist_ok=True)
    args = [a for a in sys.argv[1:] if a != 'vip']; samples = args[0] if args else '96'; only = args[1] if len(args) > 1 else ','.join(MAPS)
    if samples != '0':  # 0 : seulement recompresser, après un changement d'EXPO
        export()
        blender = os.environ.get('BLENDER_PATH') or shutil.which('blender') or r'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
        r = subprocess.run([blender, '-b', '--factory-startup', '--python-exit-code', '1', '-P', os.path.abspath(__file__), '--', samples, only, *(['vip'] if VIP else [])], capture_output=True, text=True, encoding='utf8', errors='replace')
        print('\n'.join(l for l in r.stdout.splitlines() if l.startswith('##')))
        if r.returncode:
            sys.exit((r.stdout + r.stderr)[-2500:])
    pack()
