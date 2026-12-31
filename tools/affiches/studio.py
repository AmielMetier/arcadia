"""Studio commun des affiches (Blender) : matières, formes, import des modèles du dépôt, lumières, rendu. Voir LISEZMOI.txt.
Repère : x à droite, y vers le fond, z en haut ; l'appareil photo regarde vers +y. Les personnages importés font face à l'appareil (rot = 0)."""
import numpy as np
import bpy, bmesh, json, math, os, random, struct, tempfile
from mathutils import Vector, Matrix, noise
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PI = math.pi; TAU = 2 * PI
S = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); S.clear(); S['sc'] = bpy.context.scene; S['mats'] = {}; S['glb'] = {}; random.seed(7)
    import addon_utils; addon_utils.enable('cycles')
    P = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try: P.compute_device_type = kind; P.get_devices()
        except TypeError: continue
        if any(d.type == kind for d in P.devices):
            for d in P.devices: d.use = d.type == kind
            break


def hexa(c):
    """couleur '#rrggbb' -> linéaire"""
    if not isinstance(c, str): return tuple(c)
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(q / 12.92 if q <= 0.04045 else ((q + 0.055) / 1.055) ** 2.4 for q in v)


def M(color='#ffffff', rough=0.5, metal=0.0, glow=0.0, glass=0.0, coat=0.0, tex=None, scale=1.0, nor=None, bump=0.0, bscale=8.0, alpha=1.0, sheen=0.0, sss=0.0):
    """matière ; tex : image du dépôt, répétée tous les `scale` mètres ; bump : relief de bruit"""
    key = str((color, rough, metal, glow, glass, coat, tex, scale, nor, bump, bscale, alpha, sheen, sss))
    if key in S['mats']: return S['mats'][key]
    m = bpy.data.materials.new('m'); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; I = b.inputs; c = (*hexa(color), 1)
    I['Base Color'].default_value = c; I['Roughness'].default_value = rough; I['Metallic'].default_value = metal; I['Transmission Weight'].default_value = glass; I['Coat Weight'].default_value = coat; I['Alpha'].default_value = alpha; I['Sheen Weight'].default_value = sheen
    if sss: I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (0.3, 0.15, 0.1)
    if glow and max(c[:3]) - min(c[:3]) > 0.45 * max(c[:3]): glow = glow ** 0.5  # une lueur colorée trop forte vire au blanc
    if glow: I['Emission Color'].default_value = c; I['Emission Strength'].default_value = glow
    if tex or bump or nor:
        co = T.nodes.new('ShaderNodeTexCoord'); mp = T.nodes.new('ShaderNodeMapping'); T.links.new(co.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = (1 / scale,) * 3
    if tex:
        t = T.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(ROOT, tex), check_existing=True); t.projection = 'BOX'; t.projection_blend = 0.2; T.links.new(mp.outputs[0], t.inputs[0])
        x = T.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = c; T.links.new(t.outputs[0], x.inputs[6]); T.links.new(x.outputs[2], I['Base Color'])
    if bump:
        n = T.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bscale; n.inputs['Detail'].default_value = 6; u = T.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = 0.1
        T.links.new(co.outputs['Object'], n.inputs[0]); T.links.new(n.outputs[0], u.inputs['Height']); T.links.new(u.outputs[0], I['Normal'])
    S['mats'][key] = m; return m


def _new(name, me, m, at=(0, 0, 0), rot=(0, 0, 0), scale=1, smooth=None):
    if m and not me.materials: me.materials.append(m)
    if smooth is not None:
        for p in me.polygons: p.use_smooth = True
        if smooth < PI: me.set_sharp_from_angle(angle=smooth)
    o = bpy.data.objects.new(name, me); o.location = at; o.rotation_euler = rot; o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale; S['sc'].collection.objects.link(o); return o


def mesh(v, f, m, at=(0, 0, 0), rot=(0, 0, 0), scale=1, smooth=0.6):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(q) for q in v], [], f); return _new('m', me, m, at, rot, scale, smooth)


def _bm(fn, m, at, rot, scale, smooth, bevel=0, seg=3):
    b = bmesh.new(); fn(b)
    if bevel: bmesh.ops.bevel(b, geom=[e for e in b.edges if e.calc_face_angle(0) > 0.5], offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new('m'); b.to_mesh(me); b.free(); return _new('m', me, m, at, rot, scale, smooth)


def box(w, d, h, m, at=(0, 0, 0), rot=(0, 0, 0), r=0.03):
    """pavé centré, arêtes arrondies"""
    def fn(b): bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(w, d, h), verts=b.verts)
    return _bm(fn, m, at, rot, 1, 0.7, min(r, w / 2.1, d / 2.1, h / 2.1))
def ball(r, m, at=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=48): return _bm(lambda b: bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2, radius=r), m, at, rot, scale, 4)
def cyl(r, h, m, at=(0, 0, 0), rot=(0, 0, 0), r2=None, bevel=0.02, seg=48): return _bm(lambda b: bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h), m, at, rot, 1, 0.6, bevel)
def ring(R, r, m, at=(0, 0, 0), rot=(0, 0, 0), scale=1, n=72, k=16):
    v = [((R + math.cos(b * TAU / k) * r) * math.cos(a * TAU / n), (R + math.cos(b * TAU / k) * r) * math.sin(a * TAU / n), math.sin(b * TAU / k) * r) for a in range(n) for b in range(k)]
    return mesh(v, [(a * k + b, ((a + 1) % n) * k + b, ((a + 1) % n) * k + (b + 1) % k, a * k + (b + 1) % k) for a in range(n) for b in range(k)], m, at, rot, scale, 4)
def tube(pts, r, m, closed=False, res=12):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = res; c.use_fill_caps = True; s = c.splines.new('NURBS' if len(pts) > 2 else 'POLY'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q[:3], 1); p.radius = q[3] if len(q) > 3 else 1
    if len(pts) > 2: s.order_u = 3; s.use_endpoint_u = not closed; s.use_cyclic_u = closed
    c.materials.append(m); o = bpy.data.objects.new('c', c); S['sc'].collection.objects.link(o); return o
def text(t, size, m, at=(0, 0, 0), rot=(PI / 2, 0, 0), depth=0.08, bevel=0.012, font=None):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = size; c.extrude = depth; c.bevel_depth = bevel; c.bevel_resolution = 3; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    f = font or 'C:/Windows/Fonts/ariblk.ttf'
    if os.path.exists(f): c.font = bpy.data.fonts.load(f, check_existing=True)
    c.materials.append(m); o = bpy.data.objects.new('t', c); o.location = at; o.rotation_euler = rot; S['sc'].collection.objects.link(o); return o
def ground(w, d, m, at=(0, 0, 0), h=0.0, f=0.3, n=160, fn=None, seed=0):
    """sol de w × d m, relief de bruit h ; fn(x, y) : hauteur en plus"""
    k = max(2, int(n * d / w)); v = []
    for j in range(k + 1):
        for i in range(n + 1): x, y = (i / n - 0.5) * w, (j / k - 0.5) * d; v.append((x, y, (noise.fractal(Vector((x * f, y * f, seed)), 1, 2, 5) * h if h else 0) + (fn(x + at[0], y + at[1]) if fn else 0)))
    return mesh(v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)], m, at, smooth=4)


def _lire(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def fusion(path, acts, anim):
    """le modèle avec l'animation d'un autre fichier du même squelette (mêmes noms d'os), dans un fichier temporaire"""
    j, b = _lire(os.path.join(ROOT, path)); k, c = _lire(os.path.join(ROOT, acts)); names = {n.get('name'): i for i, n in enumerate(j['nodes'])}; a = next(x for x in k['animations'] if x['name'] == anim); b += b'\0' * (-len(b) % 4); off = len(b); nb = len(j['bufferViews']); na = len(j['accessors'])
    for v in k['bufferViews']: j['bufferViews'].append({**v, 'buffer': 0, 'byteOffset': v.get('byteOffset', 0) + off})
    for v in k['accessors']: j['accessors'].append({**v, 'bufferView': v['bufferView'] + nb} if 'bufferView' in v else v)
    ch = [{**q, 'target': {**q['target'], 'node': names[k['nodes'][q['target']['node']]['name']]}} for q in a['channels'] if k['nodes'][q['target']['node']].get('name') in names]
    j['animations'] = [{'name': anim, 'channels': ch, 'samplers': [{**q, 'input': q['input'] + na, 'output': q['output'] + na} for q in a['samplers']]}]; b += c; b += b'\0' * (-len(b) % 4); j['buffers'] = [{'byteLength': len(b)}]
    t = json.dumps(j).encode(); t += b' ' * (-len(t) % 4); f = os.path.join(tempfile.gettempdir(), 'affiche_fusion.glb')
    with open(f, 'wb') as o: o.write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(b)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(b), b'BIN\0') + b)
    return f


def voxels(img, h, at=(0, 0, 0), rot=0.0, crop=None, epais=3, rough=0.45, coat=0.4, tilt=0.0):
    """une image en pixels du dépôt changée en figurine : un petit cube par pixel, l'épaisseur croît vers le milieu du dessin"""
    im = bpy.data.images.load(os.path.join(ROOT, img), check_existing=True); W, H = im.size; px = list(im.pixels); x0, y0, x1, y1 = crop or (0, 0, W, H); on = lambda x, y: x0 <= x < x1 and y0 <= y < y1 and px[((H - 1 - y) * W + x) * 4 + 3] > 0.5
    P = [(x, y) for y in range(y0, y1) for x in range(x0, x1) if on(x, y)]; D = {}
    for x, y in P:
        d = 0
        while d < epais and all(on(x + i, y + j) for i, j in ((d + 1, 0), (-d - 1, 0), (0, d + 1), (0, -d - 1))): d += 1
        D[x, y] = d
    lo = max(y for _, y in P); u = h / (lo - min(y for _, y in P) + 1); cx = (min(x for x, _ in P) + max(x for x, _ in P)) / 2; v = []; f = []; uv = []; g = 0.47
    for x, y in P:
        z = 0.8 + D[x, y] * 0.8; k = len(v); v += [((x - cx + a * g) * u, b * z * u, (lo - y + 0.5 + c * g) * u) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]; f += [tuple(k + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]; uv += [((x + 0.5) / W, 1 - (y + 0.5) / H)] * 24
    m = bpy.data.materials.new('vox'); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; t = T.nodes.new('ShaderNodeTexImage'); t.image = im; t.interpolation = 'Closest'; T.links.new(t.outputs[0], b.inputs['Base Color'])
    o = mesh(v, f, m, at, (tilt, 0, rot), 1, None); l = o.data.uv_layers.new()
    for i, q in enumerate(uv): l.data[i].uv = q
    return o


_PC = {}
def piece(jeu, nom, at=(0, 0, 0), rot=0.0, k=1.0, teinte='#ffffff', accent='#7fe8ff', tourne=None, quart=True):
    """pose un modèle de <jeu>/models/pieces.bin (tools/jeux3d) ; l'avant regarde la caméra (-y) ; teinte : couleur d'équipe ;
    tourne : {partie: angle} autour de son pivot ; quart=False : modèles de CRS vs Manifs, déjà tournés"""
    import json, struct
    if jeu not in _PC: b = open(os.path.join(ROOT, jeu, 'models', 'pieces.bin'), 'rb').read(); n = struct.unpack('<I', b[:4])[0]; _PC[jeu] = (json.loads(b[4:4 + n]), b, 4 + n)
    H, b, base = _PC[jeu]; r = bpy.data.objects.new('piece', None); S['sc'].collection.objects.link(r); r.location = at; r.rotation_euler = (0, 0, rot - (PI / 2 if quart else 0)); r.scale = (k,) * 3; G = {}
    for d in H[nom]:
        if d['p'] not in G: g = G[d['p']] = bpy.data.objects.new(d['p'], None); S['sc'].collection.objects.link(g); g.parent = r; x, y, z = d['at']; g.location = (x, -z, y); g.rotation_euler = (0, 0, (tourne or {}).get(d['p'], 0))
        n, t, o = d['n'], d['t'], base + d['o']; q = np.frombuffer(b, '<u2', n * 3, o).reshape(-1, 3) / 65535 * np.array(d['d']) + np.array(d['lo']); o += n * 6; N = np.frombuffer(b, 'i1', n * 3, o).reshape(-1, 3) / 127.0; o += n * 3; C = np.frombuffer(b, 'u1', n * 3, o).reshape(-1, 3) / 255.0; o += n * 3; I = np.frombuffer(b, '<u2' if n < 65536 else '<u4', t, o).reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; I = I[np.unique(np.sort(I, 1), axis=0, return_index=True)[1]]
        if jeu == 'bastion': C = np.where(C < 0.04045, C / 12.92, ((C + 0.055) / 1.055) ** 2.4)
        me = bpy.data.meshes.new(nom); me.from_pydata(np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1).tolist(), [], I.tolist()); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((n, 1))], 1).astype('f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
        c = teinte if d['m'] in ('equipe', 'teinte') else accent if d['m'] in ('accent', 'cx') else '#ffffff'; key = 'P' + d['m'] + c
        if key not in S['mats']:
            m = S['mats'][key] = bpy.data.materials.new(key); m.use_nodes = True; T = m.node_tree; w = T.nodes['Principled BSDF']; v = T.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'c'; x = T.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = (*hexa(c), 1); T.links.new(v.outputs[0], x.inputs[7]); T.links.new(x.outputs[2], w.inputs['Base Color'])
            ro, mt, co, em = {'equipe': (0.28, 0.05, 0.8, 0), 'vernis': (0.28, 0.05, 0.6, 0), 'chrome': (0.14, 0.95, 0, 0), 'metal': (0.35, 0.6, 0, 0), 'verre': (0.05, 0.2, 1, 0), 'lisse': (0.15, 0, 1, 0), 'gonfle': (0.16, 0, 0.8, 0), 'lueur': (0.5, 0, 0, 5), 'accent': (0.3, 0, 0, 3), 'cristal': (0.08, 0, 1, 0.8), 'cx': (0.08, 0, 1, 0.8)}.get(d['m'], (0.75, 0, 0, 0)); w.inputs['Roughness'].default_value = ro; w.inputs['Metallic'].default_value = mt; w.inputs['Coat Weight'].default_value = co
            if em: T.links.new(x.outputs[2], w.inputs['Emission Color']); w.inputs['Emission Strength'].default_value = em
        me.materials.append(S['mats'][key]); o_ = bpy.data.objects.new(nom, me); S['sc'].collection.objects.link(o_); o_.parent = G[d['p']]
    return r

def glb(path, at=(0, 0, 0), rot=0.0, h=None, scale=1.0, anim=None, t=0.5, hide=(), only=None, acts=None, tilt=(0, 0), tint=None, peint=None):
    """pose un modèle du dépôt, pieds au sol. h : hauteur voulue ; anim : nom (ou fin du nom) de l'animation, t : instant (0 à 1) ;
    acts : fichier qui porte les animations ; only : morceaux gardés ; hide : début des noms à retirer ; peint : nouvelles couleurs par nom de matière"""
    if acts: path = fusion(path, acts, anim)
    if 'models/toon/' in path: hide = (*hide, 'ShoulderPad')   # ces épaulières se posent de travers hors du jeu
    before = set(bpy.data.objects); acts0 = set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, path)); new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        n = o.name.split('.0')[0]
        if o.type == 'MESH' and ('Icosphere' in o.name or any(n.startswith(x) for x in hide) or (only is not None and n not in only)): new.remove(o); bpy.data.objects.remove(o)
    arm = next((o for o in new if o.type == 'ARMATURE'), None); pool = [a for a in bpy.data.actions if a not in acts0]
    if arm and anim:
        a = next((a for a in pool if a.name.split('.0')[0].split('|')[-1] == anim), None) or next((a for a in pool if anim in a.name), None)
        if not a: raise ValueError(f'{path} : pas d’animation {anim} dans {[x.name for x in pool]}')
        arm.animation_data_create()
        for tr in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(tr)
        arm.animation_data.action = a
        if a.slots: arm.animation_data.action_slot = a.slots[0]
        S['sc'].frame_set(int(a.frame_range[0] + (a.frame_range[1] - a.frame_range[0]) * t))
        # on fige la pose : une seule image par affiche, plusieurs personnages à des instants différents
        dg = bpy.context.evaluated_depsgraph_get(); frozen = []
        for o in [o for o in new if o.type == 'MESH']:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); q = bpy.data.objects.new(o.name + '_f', me); q.matrix_world = o.evaluated_get(dg).matrix_world.copy(); S['sc'].collection.objects.link(q); frozen.append(q)
        for o in new: bpy.data.objects.remove(o)
        new = frozen
    bpy.context.view_layer.update(); ms = [o for o in new if o.type == 'MESH']; P = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
    lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)]); k = h / (hi.z - lo.z) if h else scale
    root = bpy.data.objects.new('g', None); S['sc'].collection.objects.link(root); W = [(o, o.matrix_world.copy()) for o in new if not o.parent or o.parent not in new]
    base = Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    for o, w in W: o.parent = root; o.matrix_parent_inverse = Matrix(); o.matrix_basis = base @ w
    root.location = at; root.rotation_euler = (tilt[0], tilt[1], rot); root.scale = (k,) * 3
    for o in ms:
        for m in [m for m in o.data.materials if m and m.node_tree]:
            q = m.node_tree.nodes.get('Principled BSDF')
            if q and not q.inputs['Alpha'].is_linked: q.inputs['Alpha'].default_value = 1
            c = (peint or {}).get(m.name.split('.0')[0])
            if q and c:
                for l in list(q.inputs['Base Color'].links): m.node_tree.links.remove(l)
                q.inputs['Base Color'].default_value = (*hexa(c), 1)
    if tint:
        for o in ms:
            for i, m in enumerate(o.data.materials): o.data.materials[i] = tint
    return root


def copies(root, places):
    """d'autres exemplaires du même objet : [(x, y, z, rot, échelle)]"""
    kids = [o for o in bpy.data.objects if o.parent == root] or [root]
    for x, y, z, r, k in places:
        q = bpy.data.objects.new('i', None); S['sc'].collection.objects.link(q); q.location = (x, y, z); q.rotation_euler = (0, 0, r); q.scale = tuple(s * k for s in root.scale)
        def dup(o, p):
            c = o.copy(); S['sc'].collection.objects.link(c); c.parent = p; c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
            for e in [e for e in bpy.data.objects if e.parent == o]: dup(e, c)
        for o in kids: dup(o, q)


def sky(low, high, k=1.0, mid=None, img=None, turn=0.0):
    """ciel : dégradé de l'horizon au zénith, ou panorama du dépôt"""
    w = bpy.data.worlds.new('w'); S['sc'].world = w; w.use_nodes = True; T = w.node_tree; bg = T.nodes['Background']; bg.inputs[1].default_value = k; co = T.nodes.new('ShaderNodeTexCoord')
    if img:
        mp = T.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, turn); t = T.nodes.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(os.path.join(ROOT, img)); T.links.new(co.outputs['Generated'], mp.inputs[0]); T.links.new(mp.outputs[0], t.inputs[0]); T.links.new(t.outputs[0], bg.inputs[0]); return
    s = T.nodes.new('ShaderNodeSeparateXYZ'); r = T.nodes.new('ShaderNodeValToRGB'); T.links.new(co.outputs['Generated'], s.inputs[0]); T.links.new(s.outputs[2], r.inputs[0]); T.links.new(r.outputs[0], bg.inputs[0])
    r.color_ramp.elements[0].color = (*hexa(low), 1); r.color_ramp.elements[1].color = (*hexa(high), 1); r.color_ramp.elements[1].position = 0.55
    if mid: e = r.color_ramp.elements.new(0.16); e.color = (*hexa(mid), 1)
def _lamp(kind, at, to, e, c, **kw):
    L = bpy.data.lights.new('l', kind); L.energy = e; L.color = hexa(c)
    for k, v in kw.items(): setattr(L, k, v)
    o = bpy.data.objects.new('l', L); o.location = at; S['sc'].collection.objects.link(o)
    if to is not None: o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    return o
def area(at, to, e, size=2, c='#ffffff'): o = _lamp('AREA', at, to, e, c, size=size); o.visible_camera = False; return o
def sun(frm, e=3, c='#fff2dc', soft=0.03): return _lamp('SUN', frm, (0, 0, 0), e, c, angle=soft)
def spot(at, to, e, c='#ffffff', cone=0.8, blend=0.4, r=0.1): return _lamp('SPOT', at, to, e, c, spot_size=cone, spot_blend=blend, shadow_soft_size=r)
def bulb(at, e, c='#ffffff', r=0.1): return _lamp('POINT', at, None, e, c, shadow_soft_size=r)
def cam(at, to, lens=35, focus=None, f=2.8, roll=0.0):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S['sc'].collection.objects.link(o); S['sc'].camera = o; o.location = at; q = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y'); o.rotation_euler = (q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')).to_euler(); c.lens = lens; c.clip_end = 5000
    if focus is not None: c.dof.use_dof = True; c.dof.focus_distance = (Vector(focus) - Vector(at)).length if not isinstance(focus, (int, float)) else focus; c.dof.aperture_fstop = f
def smoke(size, at, m_color='#ffffff', dens=0.3, noise_k=1.2, glow=0.0, ball_=True, thr=0.45):
    """nuage, fumée ou brume : volume de bruit dans une boule (ou un pavé)"""
    m = bpy.data.materials.new('v'); m.use_nodes = True; T = m.node_tree; T.nodes.remove(T.nodes['Principled BSDF']); v = T.nodes.new('ShaderNodeVolumePrincipled'); T.links.new(v.outputs[0], T.nodes['Material Output'].inputs['Volume']); v.inputs['Color'].default_value = (*hexa(m_color), 1)
    if noise_k:
        co = T.nodes.new('ShaderNodeTexCoord'); n = T.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = noise_k; n.inputs['Detail'].default_value = 5; r = T.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = thr; r.inputs[2].default_value = thr + 0.22; r.inputs[4].default_value = dens; T.links.new(co.outputs['Object'], n.inputs[0]); T.links.new(n.outputs[0], r.inputs[0]); src = r.outputs[0]
        if ball_:
            L = T.nodes.new('ShaderNodeVectorMath'); L.operation = 'LENGTH'; T.links.new(co.outputs['Object'], L.inputs[0]); q = T.nodes.new('ShaderNodeMapRange'); q.inputs[1].default_value = 1; q.inputs[2].default_value = 0.35; x = T.nodes.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; T.links.new(L.outputs['Value'], q.inputs[0]); T.links.new(q.outputs[0], x.inputs[0]); T.links.new(src, x.inputs[1]); src = x.outputs[0]
        T.links.new(src, v.inputs['Density'])
        if glow: T.links.new(src, v.inputs['Emission Strength']); v.inputs['Emission Color'].default_value = (*[c * glow for c in hexa(m_color)], 1)
    else: v.inputs['Density'].default_value = dens
    s = size if isinstance(size, (tuple, list)) else (size,) * 3
    return ball(1, m, at, scale=s, seg=24) if ball_ else _bm(lambda b: bmesh.ops.create_cube(b, size=2), m, at, (0, 0, 0), s, None)


def render(out, quick=False, look='AgX - Medium High Contrast', expo=0.0, samples=96):
    sc = S['sc']; sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 24 if quick else samples; sc.cycles.use_denoising = True; sc.cycles.volume_step_rate = 2.5 if quick else 1.5; sc.cycles.max_bounces = 8; sc.cycles.sample_clamp_indirect = 6
    sc.render.resolution_x, sc.render.resolution_y = (640, 360) if quick else (1440, 810); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = look; sc.view_settings.exposure = expo
    sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
