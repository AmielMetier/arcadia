"""Images de Crue, modelées et calculées dans Blender. Voir LISEZMOI.txt.
blender -b --factory-startup -P tools/crue/images.py -- <dossier> carte <cartes.json> <n°> [vite]      une vallée
blender -b --factory-startup -P tools/crue/images.py -- <dossier> <tours|creatures|decor> [vite] [nom…]  les figurines, une image par pose
Une case = 1 m. Vue de dessus penchée (THETA), étirée en hauteur pour que les cases du sol restent carrées à l'écran."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'affiches'))
from studio import *
from studio import _new
THETA = math.radians(38); MX, MY = 7, 4; PXC = 56; PXS = 96

def camera(cx, cy, w, h, px):
    """image de w × h cases centrée sur le point (cx, cy) du sol"""
    sc = S['sc']; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; c.type = 'ORTHO'; c.clip_end = 200
    d = Vector((0, -math.sin(THETA), math.cos(THETA))); o.location = Vector((cx, cy, 0)) + d * 60; o.rotation_euler = (THETA, 0, 0); sc.render.resolution_x = round(w * px); sc.render.resolution_y = round(h * px); a = 1 / math.cos(THETA); sc.render.pixel_aspect_x = a; sc.render.pixel_aspect_y = 1
    c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = w

def regler(out, n, film=False):
    sc = S['sc']; sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = n; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.render.film_transparent = film; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.12; sc.render.use_persistent_data = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if film else 'RGB'; sc.render.filepath = out
def soleil(): sky('#ffe0b8', '#6f9fe0', 0.62, mid='#bcd2ee'); sun((-4.5, 3.2, 5.4), 5.2, '#ffe2b4', 0.04)

# ------------------------------------------------------------------ vallées
TH = {
    'pre': dict(h1='#4a8a2c', h2='#76a83a', h3='#2f6a26', berge='#c49a5c', roc='#8d8271', fond='#b89a66', eau='#1b86b4', pin=0.4, fleur=1),
    'marais': dict(h1='#3a6a3a', h2='#5c8244', h3='#234c30', berge='#7d6a48', roc='#6b6656', fond='#6a5c40', eau='#2a7362', pin=0.15, fleur=0.35),
    'roche': dict(h1='#a08a52', h2='#b9a266', h3='#7f7a44', berge='#c98f5c', roc='#a8704a', fond='#b5794c', eau='#1f86aa', pin=0.6, fleur=0.3),
    'neige': dict(h1='#e4edf6', h2='#f6fafe', h3='#c6d6e6', berge='#a9bccd', roc='#7f8b9a', fond='#7f9cb2', eau='#3f9cc8', pin=1, fleur=0),
}
def arbre_pin(c='#2f6b3a', neige=False, k=1.0, n=4):
    n0 = set(bpy.data.objects); cyl(0.05, 0.35, M('#5d3f2b', 0.9), (0, 0, 0.15), seg=8); rnd = random.Random(int(k * 100))
    for i in range(n):
        r = 0.36 * (1 - i / (n + 0.8)); z = 0.3 + i * 0.24; m = 11; v = [(0, 0, z + 0.42)] + [(math.cos(a * TAU / (2 * m)) * r * (1.0 if a % 2 == 0 else 0.74) * rnd.uniform(0.92, 1.06), math.sin(a * TAU / (2 * m)) * r * (1.0 if a % 2 == 0 else 0.74), z - (0.07 if a % 2 == 0 else 0)) for a in range(2 * m)]
        mesh(v, [(0, 1 + a, 1 + (a + 1) % (2 * m)) for a in range(2 * m)] + [tuple(range(2 * m, 0, -1))], M(c, 0.85, bump=0.4, bscale=30), rot=(0, 0, i * 0.7), smooth=None)
        if neige: mesh([(p[0] * 0.86, p[1] * 0.86, p[2] + 0.05 if j else p[2] + 0.03) for j, p in enumerate(v)], [(0, 1 + a, 1 + (a + 1) % (2 * m)) for a in range(2 * m)], M('#f4f9ff', 0.6, sss=0.1), rot=(0, 0, i * 0.7), smooth=None)
    return grp(n0, k=k)
def grp(n0, at=(0, 0, 0), rot=0.0, k=1.0):
    r = bpy.data.objects.new('g', None); S['sc'].collection.objects.link(r)
    for o in [o for o in bpy.data.objects if o not in n0 and o != r and not o.parent]: o.parent = r
    r.location = at; r.rotation_euler = (0, 0, rot); r.scale = (k,) * 3 if not isinstance(k, tuple) else k; return r
def feuillage(r, at, c, seed, sq=0.85):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1)
    for v in b.verts: p = v.co; v.co = p * (1 + 0.2 * noise.noise(p * 2.2 + Vector((seed, 0, 0))) + 0.13 * noise.noise(p * 6 + Vector((0, seed, 0)))); v.co.z *= sq
    me = bpy.data.meshes.new('f'); b.to_mesh(me); b.free(); return _new('f', me, M(c, 0.85, bump=1.0, bscale=16, sheen=0.3), at, (0, 0, seed), r, 4)
def arbre_rond(c='#4f8f35', c2='#6fae44', k=1.0, seed=1):
    n0 = set(bpy.data.objects); tube([(0, 0, 0, 1.5), (0.02, 0, 0.25, 1), (0, 0.02, 0.6, 0.8)], 0.055, M('#6b4a32', 0.9)); feuillage(0.34, (0, 0, 0.82), c, seed); feuillage(0.24, (-0.22, -0.08, 0.68), c2, seed + 1); feuillage(0.23, (0.22, 0.03, 0.7), c, seed + 2); feuillage(0.2, (0.02, -0.16, 1.02), c2, seed + 3); return grp(n0, k=k)
def rocher(c='#8d8271', k=1.0, seed=1, sq=0.7):
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1); rnd = random.Random(seed); P = [(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.uniform(0.62, 0.9)) for _ in range(11)]
    for v in b.verts:
        for n, d in P:
            e = v.co.dot(n) - d
            if e > 0: v.co -= n * e
        v.co.z = v.co.z * sq + 0.25 * sq
    me = bpy.data.meshes.new('r'); b.to_mesh(me); b.free(); return _new('r', me, M(c, 0.9, bump=0.7, bscale=9), (0, 0, 0), (0, 0, 0), 0.3 * k, 0.5)
def roseaux(k=1.0, seed=1):
    n0 = set(bpy.data.objects); R = random.Random(seed)
    for i in range(15): a, r = R.random() * TAU, R.random() ** 0.5 * 0.26; x, y = math.cos(a) * r, math.sin(a) * r; h = R.uniform(0.35, 0.7); dx = R.gauss(0, 0.09); tube([(x, y, 0, 1), (x + dx * 0.4, y, h * 0.6, 0.8), (x + dx, y, h, 0.25)], 0.014, M(('#7a9a44', '#5a7f38', '#8fa850')[i % 3], 0.8)); i % 3 == 0 and cyl(0.024, 0.13, M('#6a4526', 0.9), (x + dx * 0.8, y, h * 0.92), seg=10)
    return grp(n0, k=k)
def buisson(c='#4f8f35', k=1.0, seed=1): n0 = set(bpy.data.objects); [feuillage(r, p, c, seed + i, 0.8) for i, (r, p) in enumerate(((0.22, (0, 0, 0.15)), (0.16, (0.2, 0.04, 0.11)), (0.17, (-0.18, -0.04, 0.12))))]; return grp(n0, k=k)
def fleurs(c, seed=1):
    n0 = set(bpy.data.objects); R = random.Random(seed)
    for i in range(11): x, y = R.gauss(0, 0.16), R.gauss(0, 0.13); h = R.uniform(0.07, 0.14); cyl(0.007, h, M('#4f8f35', 0.8), (x, y, h / 2), seg=5, bevel=0); ball(0.034, M(c, 0.6), (x, y, h), (1, 1, 0.55), seg=8); ball(0.014, M('#ffd34d', 0.6), (x, y, h + 0.016), seg=6)
    return grp(n0)

def melange(m, th):
    """matière du terrain : herbe, berge, roche et fond de rivière, mêlés par les couleurs des sommets"""
    T = m.node_tree; b = T.nodes['Principled BSDF']; N = T.nodes; Lk = T.links.new; co = N.new('ShaderNodeTexCoord'); at = N.new('ShaderNodeVertexColor'); at.layer_name = 'k'; sp = N.new('ShaderNodeSeparateColor'); Lk(at.outputs[0], sp.inputs[0])
    def bruit(s, d=5): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = s; n.inputs['Detail'].default_value = d; Lk(co.outputs['Object'], n.inputs[0]); return n.outputs[0]
    def mix(f, a, c, mode='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        if isinstance(f, (int, float)): x.inputs[0].default_value = f
        else: Lk(f, x.inputs[0])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, str): x.inputs[i].default_value = (*hexa(v), 1)
            else: Lk(v, x.inputs[i])
        return x.outputs[2]
    def rampe(v, a, c): r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = a; r.inputs[2].default_value = c; r.interpolation_type = 'SMOOTHSTEP'; Lk(v, r.inputs[0]); return r.outputs[0]
    def photo(f, s): t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(ROOT, f), check_existing=True); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / s,) * 3; Lk(co.outputs['Object'], mp.inputs[0]); Lk(mp.outputs[0], t.inputs[0]); bw = N.new('ShaderNodeRGBToBW'); Lk(t.outputs[0], bw.inputs[0]); return bw.outputs[0]
    h = mix(rampe(bruit(0.55), 0.38, 0.62), th['h1'], th['h2']); h = mix(rampe(bruit(1.7), 0.52, 0.72), h, th['h3']); g = photo('kart/tex/snow.jpg' if th['fleur'] == 0 else 'kart/tex/grass.jpg', 2.2)
    br = N.new('ShaderNodeMapRange'); br.inputs[1].default_value = 0.05; br.inputs[2].default_value = 0.45; br.inputs[3].default_value = 0.72 if th['fleur'] else 0.93; br.inputs[4].default_value = 1.22 if th['fleur'] else 1.04; Lk(g, br.inputs[0]); cg = N.new('ShaderNodeCombineColor'); [Lk(br.outputs[0], cg.inputs[i]) for i in range(3)]; h = mix(1.0, h, cg.outputs[0], 'MULTIPLY')
    def bord(ch, k=0.35): a = N.new('ShaderNodeMath'); a.operation = 'ADD'; Lk(sp.outputs[ch], a.inputs[0]); q = N.new('ShaderNodeMapRange'); q.inputs[3].default_value = -k; q.inputs[4].default_value = k; Lk(bruit(5.5, 8), q.inputs[0]); Lk(q.outputs[0], a.inputs[1]); return rampe(a.outputs[0], 0.42, 0.58)
    c = mix(bord(0), h, mix(rampe(bruit(7), 0.35, 0.65), th['berge'], th['roc'])); c = mix(bord(1, 0.2), c, mix(rampe(bruit(9), 0.4, 0.6), th['fond'], th['berge'])); c = mix(bord(2, 0.28), c, mix(rampe(bruit(4), 0.4, 0.65), '#b9a27c', '#96805c'))
    Lk(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.92; u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = 0.5; u.inputs['Distance'].default_value = 0.05; Lk(bruit(14, 8), u.inputs['Height']); Lk(u.outputs[0], b.inputs['Normal'])

def carte(D, n, out, vite=False):
    m = D['maps'][n]; W, H = D['W'], D['H']; th = TH[m['theme']]; R = random.Random(m['seed']); P = []
    for p in m['paths']:
        q = [Vector(a) for a in p]; d = (q[0] - q[1]).normalized(); P.append([q[0] + d * 9] + q)   # la rivière vient de plus loin que le bord
    seg = [(a, b) for p in P for a, b in zip(p, p[1:])]
    def dist(x, y):
        best = 99
        for a, b in seg: d = b - a; f = max(0, min(1, ((x - a.x) * d.x + (y - a.y) * d.y) / d.length_squared)); best = min(best, math.hypot(x - a.x - d.x * f, y - a.y - d.y * f))
        return best
    bx, by = m['bx'] + 0.5, m['by'] + 0.5; g = m['g']
    def bil(x, y): x = min(max(x - 0.5, 0), W - 1.001); y = min(max(y - 0.5, 0), H - 1.001); i, j = int(x), int(y); fx, fy = x - i, y - j; k = j * W + i; r = 1 if i < W - 1 else 0; s = W if j < H - 1 else 0; return (g[k] * (1 - fx) + g[k + r] * fx) * (1 - fy) + (g[k + s] * (1 - fx) + g[k + s + r] * fx) * fy
    pas = 6 if vite else 10; x0, x1, y0, y1 = -MX - 1, W + MX + 1, -MY - 3, H + MY + 1; nx, ny = (x1 - x0) * pas, (y1 - y0) * pas; V = []; K = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + i / pas, y0 + j / pas; d = dist(x, y) + 0.075 * noise.fractal(Vector((x * 1.4, y * 1.4, m['seed'])), 1, 2, 3); vil = max(abs(x - bx), abs(y - by)); hors = max(0, -x, x - W, -y, y - H); t = min(1, max(0, (d - 0.38) / 0.3)); t = t * t * (3 - 2 * t); haut = 0.085 * (bil(x, y) - 1.5) + 0.07 * noise.fractal(Vector((x * 0.8, y * 0.8, 3)), 1, 2, 4) + min(1.3, hors * 0.17) * (0.5 + noise.noise(Vector((x * 0.35, y * 0.35, 9))) * 0.9 + 0.35)
            if vil < 1.75: haut = haut * max(0, (vil - 1.35) / 0.4) if vil > 1.35 else 0.0
            dansv = vil < 1.45; z = haut if dansv else -0.34 + (haut + 0.34) * t; V.append((x, -y, z)); K.append((0 if dansv else max(0, 1 - max(0, d - 0.5) / 0.42) if d > 0.35 else 1, 0 if dansv else max(0, min(1, (0.62 - d) / 0.24)), 1 if vil < 1.42 else max(0, 1 - (vil - 1.42) / 0.3)))
    mt = bpy.data.materials.new('sol'); mt.use_nodes = True; melange(mt, th); o = mesh(V, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(ny) for i in range(nx)], mt, smooth=4); a = o.data.color_attributes.new('k', 'FLOAT_COLOR', 'POINT')
    for i, k in enumerate(K): a.data[i].color = (*k, 1)
    # l'eau : une nappe à fleur de lit, plus sombre au milieu
    eau = M(th['eau'], 0.06, coat=1, bump=0.35, bscale=3.2); eau.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = 0.72; mesh([(x0, -y0, -0.15), (x1, -y0, -0.15), (x1, -y1, -0.15), (x0, -y1, -0.15)], [(0, 3, 2, 1)], eau, smooth=None)
    H0 = lambda x, y: V[min(ny, max(0, round((y - y0) * pas))) * (nx + 1) + min(nx, max(0, round((x - x0) * pas)))][2]
    pose = lambda o, x, y, k, dz=0.0: copies_(o, x, y, H0(x, y) + dz, R.random() * TAU, k)
    def copies_(o, x, y, z, r, k): c = o.copy(); S['sc'].collection.objects.link(c); c.location = (x, -y, z); c.rotation_euler = (0, 0, r); c.scale = (o.scale[0] * k,) * 3; [enfant(e, c) for e in o.children]; return c
    def enfant(e, p): q = e.copy(); S['sc'].collection.objects.link(q); q.parent = p
    loin = lambda o: (setattr(o, 'location', (0, 0, -50)), o)[1]
    neige = m['theme'] == 'neige'; pins = [loin(arbre_pin(c, neige, k)) for c, k in (('#2f6b3a', 1.35), ('#3a7a42', 1.6), ('#27593a', 1.15))]; ronds = [loin(arbre_rond(*c, k=k, seed=s)) for c, k, s in ((('#4f8f35', '#6fae44'), 1.3, 1), (('#5f9a34', '#86b94a'), 1.1, 5))]; rocs = [loin(rocher(th['roc'], k, s)) for k, s in ((1, 1), (1.3, 2), (0.8, 3))]; ptits = [loin(rocher(th['roc'], k, s)) for k, s in ((0.28, 4), (0.2, 5))]
    # forêt autour de la vallée (hors du terrain de jeu), rochers et galets des berges
    for _ in range(2300):
        x, y = R.uniform(x0, x1), R.uniform(y0, y1); hors = max(-x, x - W, -y, y - H)
        if hors < 0.35 or dist(x, y) < 1.15: continue
        if noise.noise(Vector((x * 0.3, y * 0.3, 4))) < -0.42: continue
        pose(R.choice(pins if R.random() < th['pin'] else ronds) if R.random() < 0.9 else R.choice(rocs), x, y, R.uniform(0.75, 1.2))
    for a, b in seg:
        L = (b - a).length; d = (b - a).normalized(); q = Vector((-d.y, d.x))
        for _ in range(int(L * 5)): p = a + d * R.uniform(0, L) + q * R.choice((-1, 1)) * R.gauss(0.5, 0.055); (0.36 < dist(p.x, p.y) < 0.7 and max(abs(p.x - bx), abs(p.y - by)) > 1.6) and pose(R.choice(ptits), p.x, p.y, R.uniform(0.6, 1.8), -0.02)
        if m['theme'] in ('marais', 'pre'):
            ro = roseaux(0.55, 3); loin(ro)
            for _ in range(int(L * (1.6 if m['theme'] == 'marais' else 0.35))): p = a + d * R.uniform(0, L) + q * R.choice((-1, 1)) * R.uniform(0.47, 0.58); 0.42 < dist(p.x, p.y) < 0.66 and pose(ro, p.x, p.y, R.uniform(0.6, 1.1))
    if not vite: touffes(R, dist, H0, th, W, H, bx, by)
    # l'arche d'où sort la rivière
    pr = M('#b3a78f' if not neige else '#a9b6c6', 0.9, bump=0.7, bscale=10)
    for p in m['paths']:
        a = Vector(p[0]); d = (Vector(p[1]) - a).normalized(); c = a - d * 0.95; an = math.atan2(-d.y, d.x); n0 = set(bpy.data.objects); [box(0.75, 0.42, 1.25, pr, (0, s * 0.8, 0.3), r=0.05) for s in (-1, 1)]; [box(0.7, 0.3, 0.27, pr, (0, math.sin(t) * 0.67, 0.62 + math.cos(t) * 0.42), (-t, 0, 0), 0.03) for t in [(-3 + i) * 0.4 for i in range(7)]]; box(0.85, 2.1, 0.2, pr, (0, 0, 1.2), r=0.04); [box(0.2, 0.25, 0.2, pr, (0.28, (i - 2) * 0.46, 1.38), r=0.03) for i in range(5)]; box(0.1, 1.25, 1.1, M('#05080c', 1), (-0.3, 0, 0.2)); grp(n0, (c.x, -c.y, 0), an)
    # pavés du village
    for i in range(-4, 5):
        for j in range(-4, 5): box(0.29, 0.29, 0.05, M(('#b8a888', '#a89878', '#c4b698')[R.randrange(3)] if not neige else ('#c4ccd6', '#b2bcc8', '#d8e0e8')[R.randrange(3)], 0.9), (bx + i * 0.315, -(by + j * 0.315), 0.012 + R.random() * 0.012), (0, 0, R.gauss(0, 0.04)), 0.02)
    soleil(); camera(W / 2, -H / 2, W + 2 * MX, H + 2 * MY, 24 if vite else PXC); regler(out, 24 if vite else 72); bpy.ops.render.render(write_still=True)
def touffes(R, dist, H0, th, W, H, bx, by):
    """brins d'herbe, petites fleurs et cailloux : trop petits pour gêner les tours"""
    v = []; f = []; mi = []
    for _ in range(60000):
        x, y = R.uniform(-MX, W + MX), R.uniform(-MY - 1, H + MY)
        if noise.noise(Vector((x * 0.8, y * 0.8, 7))) < -0.05 or dist(x, y) < 0.68 or max(abs(x - bx), abs(y - by)) < 1.6: continue
        h = R.uniform(0.05, 0.13) * (1 if th['fleur'] else 0.4); a = R.random() * PI; c, s = math.cos(a) * 0.012, math.sin(a) * 0.012; z = H0(x, y) - 0.01; k = len(v); dx, dy = R.gauss(0, 0.03), R.gauss(0, 0.03); v += [(x - c, -y - s, z), (x + c, -y + s, z), (x + dx, -y + dy, z + h)]; f.append((k, k + 1, k + 2)); mi.append(R.randrange(3))
    o = mesh(v, f, M(th['h1'], 0.8), smooth=4); o.data.materials.append(M(th['h2'], 0.8)); o.data.materials.append(M(th['h3'], 0.8))
    for p, i in zip(o.data.polygons, mi): p.material_index = i
    for _ in range(int(420 * th['fleur'])):
        x, y = R.uniform(-1, W + 1), R.uniform(-1, H + 1)
        if noise.noise(Vector((x * 0.5, y * 0.5, 17))) > 0.12 and dist(x, y) > 0.75 and max(abs(x - bx), abs(y - by)) > 1.6: ball(0.026, M(('#ffffff', '#ffe066', '#ff9ac0', '#c0a0ff')[int(abs(noise.noise(Vector((x * 0.25, y * 0.25, 30)))) * 12) % 4], 0.6), (x, -y, H0(x, y) + 0.05), (1, 1, 0.6), seg=6)

# ------------------------------------------------------------------ tours (nez vers -y : « bas » de l'écran)
PI2 = PI / 2; BOIS = ('#8a5a32', '#75472a', '#5d3a26'); LAITON = '#d9a441'; ACIER = '#8f9aa8'
def pierre(): return M('#a89e8c', 0.9, bump=0.6, bscale=14)
def orn(l): return M((ACIER, '#c98a4a', '#f0bd45')[l], 0.25, 1)
def socle(l, r=0.4):
    cyl(r + 0.04, 0.1, pierre(), (0, 0, 0.05), seg=28); cyl(r - 0.02, 0.12, pierre(), (0, 0, 0.15), seg=28)
    if l: ring(r - 0.01, 0.022, orn(l), (0, 0, 0.21))
    if l == 2: [ball(0.04, M('#e0202a', 0.1, glow=0.2, coat=1), (math.cos(a) * (r - 0.0), math.sin(a) * (r - 0.0), 0.17), seg=12) for a in [i * TAU / 8 + 0.39 for i in range(8)]]
def t_pompe(l, a):
    socle(l); b = M(('#9a6236', '#4f7f9a', '#3a66a8')[l], 0.5 if not l else 0.3, 0 if not l else 0.4); [box(0.115, 0.05, 0.46, b, (math.cos(t) * 0.27, math.sin(t) * 0.27, 0.43), (0, 0, t + PI2), 0.015) for t in [i * TAU / 15 for i in range(15)]]; cyl(0.25, 0.44, b, (0, 0, 0.43)); [ring(0.295, 0.018, orn(l), (0, 0, z)) for z in (0.28, 0.58)]; n0 = set(bpy.data.objects); cyl(0.2, 0.09, orn(l), (0, 0, 0.69)); ball(0.16, M(LAITON, 0.22, 1), (0, 0, 0.78)); k = 1 + l * 0.12; tube([(0, 0, 0.8), (0, -0.2 * k, 0.86), (0, -0.44 * k, 0.8)], 0.062 * k, M(LAITON, 0.22, 1)); cyl(0.095 * k, 0.09, orn(l), (0, -0.44 * k, 0.8), (PI2 + 0.22, 0, 0)); cyl(0.05 * k, 0.1, M('#7fe3ff', 0.1, glow=1.4), (0, -0.455 * k, 0.8), (PI2 + 0.22, 0, 0)); ring(0.1, 0.018, M('#d8402c', 0.35), (0, 0.16, 0.86), (0.5, 0, 0)); l and [tube([(s * 0.12, 0.02, 0.78), (s * 0.15, -0.25, 0.8)], 0.035, orn(l)) for s in (-1, 1)]; grp(n0, rot=a)
def t_brasier(l, a):
    socle(l); cyl(0.2, 0.42, pierre(), (0, 0, 0.4), r2=0.15, seg=20); fer = M('#3a3633', 0.5, 0.8); cyl(0.17, 0.2, fer, (0, 0, 0.68), r2=0.34, seg=24); ring(0.34, 0.03, orn(l) if l else fer, (0, 0, 0.78)); [box(0.035, 0.035, 0.2, fer, (math.cos(t) * 0.35, math.sin(t) * 0.35, 0.86), (0, 0, t), 0.01) for t in [i * TAU / (6 + 2 * l) for i in range(6 + 2 * l)]]; R = random.Random(2); [ball(R.uniform(0.05, 0.09), M(('#ff7a1a', '#ff4a10', '#3a1a10')[i % 3], 0.8, glow=(1.2, 0.7, 0)[i % 3]), (R.gauss(0, 0.13), R.gauss(0, 0.13), 0.79 + R.random() * 0.05), seg=8) for i in range(24)]; l == 2 and [tube([(math.cos(t) * 0.2, math.sin(t) * 0.2, 0.25), (math.cos(t) * 0.36, math.sin(t) * 0.36, 0.45), (math.cos(t) * 0.27, math.sin(t) * 0.27, 0.68)], 0.03, orn(l)) for t in (0.8, 2.36, 3.9, 5.5)]; bulb((0, 0, 1.0), 6, '#ff8a3a', 0.15)
def cristal(h, r, at, rot, c, g):
    v = [(math.cos(i * TAU / 6) * r * q, math.sin(i * TAU / 6) * r * q, z * h) for q, z in ((0.55, 0), (1, 0.45), (0.8, 0.72)) for i in range(6)] + [(0, 0, h)]; mesh(v, [(j * 6 + i, j * 6 + (i + 1) % 6, j * 6 + 6 + (i + 1) % 6, j * 6 + 6 + i) for j in range(2) for i in range(6)] + [(12 + i, 12 + (i + 1) % 6, 18) for i in range(6)], M(c, 0.06, glow=g, coat=1, sss=0.3), at, rot, smooth=None)
def t_givre(l, a):
    socle(l); c = ('#4fbcf0', '#3f8cf0', '#7fdcff')[l]; cristal(0.85 + l * 0.1, 0.19 + l * 0.015, (0, 0, 0.2), (0.05, 0.05, 0.2), c, 0.12); [cristal(0.42 + 0.06 * (i % 3) + l * 0.05, 0.105, (math.cos(t) * 0.2, math.sin(t) * 0.2, 0.18), (-math.sin(t) * 0.5, math.cos(t) * 0.5, t), c, 0.08) for i, t in enumerate([i * TAU / (5 + l) for i in range(5 + l)])]; [ball(0.07, M('#f4faff', 0.6), (math.cos(t) * 0.33, math.sin(t) * 0.33, 0.21), (1.5, 1.2, 0.5), seg=12) for t in [i * 0.9 for i in range(7)]]; l and ring(0.36, 0.02, orn(l), (0, 0, 0.62)); l == 2 and ring(0.27, 0.02, orn(l), (0, 0, 0.92))
def t_harpon(l, a):
    socle(l); b = M(BOIS[l], 0.7, bump=0.4, bscale=22); [tube([(x * 0.24, y * 0.24, 0.18), (x * 0.13, y * 0.13, 0.62)], 0.045, b) for x in (-1, 1) for y in (-1, 1)]; [box(0.4, 0.05, 0.05, b, (0, y * 0.18, 0.4)) for y in (-1, 1)]; cyl(0.24, 0.07, b, (0, 0, 0.63), seg=24); n0 = set(bpy.data.objects); k = 1 + l * 0.1; box(0.13, 0.72 * k, 0.11, b, (0, 0, 0.74), r=0.02); box(0.15, 0.06, 0.13, orn(l), (0, -0.33 * k, 0.74)); [tube([(0, -0.3 * k, 0.76), (s * 0.24 * k, -0.27 * k, 0.77), (s * 0.42 * k, -0.08, 0.78, 0.6)], 0.035, orn(l) if l else b) for s in (-1, 1)]; [tube([(s * 0.42 * k, -0.08, 0.78), (0, 0.16, 0.8)], 0.009, M('#efe6d0', 0.8)) for s in (-1, 1)]; cyl(0.02, 0.72, M('#c9ced6', 0.2, 1), (0, -0.14, 0.82), (PI2, 0, 0)); cyl(0.055, 0.15, M('#e6ebf2', 0.12, 1), (0, -0.55, 0.82), (PI2, 0, 0), r2=0.002, seg=4, bevel=0); [cyl(0.075, 0.05, orn(l), (s * 0.1, 0.24, 0.74), (0, PI2, 0)) for s in (-1, 1)]; grp(n0, rot=a)
def t_eclair(l, a):
    socle(l); cu = M(('#c87a3a', '#d98f45', '#f0bd45')[l], 0.2, 1); cyl(0.11, 0.75, M('#2f3440', 0.5, 0.5), (0, 0, 0.55)); [ring(0.155 + (0.05 if i % 4 == 0 else 0), 0.024, cu, (0, 0, 0.27 + i * 0.052)) for i in range(11)]; cyl(0.17, 0.05, orn(l), (0, 0, 0.88)); ball(0.155 + l * 0.015, M('#4fb4ff', 0.08, glow=0.5, coat=1), (0, 0, 1.0)); [tube([(math.cos(t) * 0.3, math.sin(t) * 0.3, 0.2), (math.cos(t) * 0.33, math.sin(t) * 0.33, 0.55), (math.cos(t) * 0.24, math.sin(t) * 0.24, 0.8, 0.6)], 0.025, cu) for t in [i * TAU / (3 + l) + 0.5 for i in range(3 + l)]]; l == 2 and ring(0.26, 0.022, cu, (0, 0, 1.0), (0.3, 0, 0)); bulb((0, 0, 1.0), 2.5, '#9fd8ff', 0.15)
def t_mortier(l, a):
    socle(l, 0.42); f = M(('#525a66', '#434c5c', '#343c4c')[l], 0.35, 0.8); cyl(0.33, 0.1, M(BOIS[l], 0.7), (0, 0, 0.25), seg=28); n0 = set(bpy.data.objects); [box(0.07, 0.42, 0.3, orn(l), (s * 0.23, 0.03, 0.42), r=0.05) for s in (-1, 1)]; R = Matrix.Rotation(0.75, 3, 'X'); P = lambda z: tuple(Vector((0, 0.08, 0.45)) + R @ Vector((0, 0, z))); cyl(0.2, 0.5, f, P(0.17), (0.75, 0, 0), r2=0.17); ball(0.2, f, P(-0.08)); cyl(0.215, 0.09, orn(l), P(0.42), (0.75, 0, 0)); cyl(0.13, 0.1, M('#08090c', 1), P(0.43), (0.75, 0, 0)); l and cyl(0.21, 0.06, orn(l), P(0.12), (0.75, 0, 0)); cyl(0.05, 0.6, orn(l), (0, 0.08, 0.45), (0, PI2, 0)); grp(n0, rot=a); R2 = random.Random(1); [ball(0.075, M('#22252c', 0.3, 0.7), p, seg=16) for p in ((-0.34, 0.24, 0.27), (-0.22, 0.34, 0.27), (-0.31, 0.32, 0.38))]
def t_barrage(l, a):
    n0 = set(bpy.data.objects)
    if l == 0:
        b = M('#9a6638', 0.85, bump=0.7, bscale=18); [cyl(0.085, 0.72 + 0.09 * (i % 3), b, ((i - 3) * 0.165, 0.02 * (i % 2), 0.2), seg=14, bevel=0.03) for i in range(7)]; [cyl(0.05, 1.2, b, (0, -0.12, z), (0, PI2, 0), seg=10) for z in (0.15, 0.42)]; [ring(0.095, 0.014, M('#d8c49a', 0.9), ((i - 3) * 0.165, 0, 0.42)) for i in (0, 3, 6)]
    else:
        p = pierre(); [box(0.3, 0.32, 0.17, p, ((i - 1.5 + (j % 2) * 0.5 - 0.25) * 0.31, 0, -0.03 + j * 0.175), r=0.03) for j in range(4) for i in range(4)]; box(1.24, 0.38, 0.09, p, (0, 0, 0.66), r=0.02); [box(0.2, 0.4, 0.14, p, ((i - 1.5) * 0.34, 0, 0.76), r=0.025) for i in range(4)]
        if l == 2: [box(0.09, 0.42, 0.8, M('#3c4350', 0.35, 0.9), (x, 0, 0.3), r=0.015) for x in (-0.42, 0.42)]; box(1.26, 0.41, 0.06, orn(2), (0, 0, 0.6), r=0.01); cyl(0.13, 0.42, orn(2), (0, 0, 0.36), (PI2, 0, 0)); ball(0.07, M('#5fd8ff', 0.1, glow=1.5), (0, -0.21, 0.36), seg=16)
    grp(n0, rot=a)

# ------------------------------------------------------------------ créatures (nez vers -y ; f : phase de 0 à 1)
def yeux(x, y, z, r, c='#0b1a2a'):
    for s in (-1, 1): ball(r, M('#ffffff', 0.15), (s * x, y, z), (1, 0.7, 1.15), seg=20); ball(r * 0.52, M(c, 0.1), (s * x * 0.92, y - r * 0.55, z - r * 0.05), (1, 0.6, 1.15), seg=14)
def c_goutte(f):
    q = math.sin(f * TAU); n0 = set(bpy.data.objects); o = ball(1, M('#1488e0', 0.05, coat=1, glow=0.04, sss=0.2), seg=40)
    for v in o.data.vertices: z = v.co.z; e = (1 - z) / 2; w = 1.02 * math.sqrt(max(0, e)) * (0.55 + 0.6 * e) if z > 0 else math.sqrt(max(0, 1 - z * z)) * 0.8; l = math.hypot(v.co.x, v.co.y) or 1; v.co.x *= w / l; v.co.y *= w / l; v.co.z = z * (1.45 if z > 0 else 0.62); v.co.y += max(0, z) ** 2 * 0.35 * (1 + 0.4 * q)
    yeux(0.33, -0.62, 0.4, 0.25); [box(0.36, 0.1, 0.08, M('#0d5f92', 0.3), (s * 0.33, -0.7, 0.74), (0, -s * 0.45, 0), 0.03) for s in (-1, 1)]; ball(0.13, M('#08304a', 0.4), (0, -0.84, 0.08), (1.5, 0.5, 0.8), seg=14); grp(n0, (0, 0, 0.27 + 0.07 * abs(q)), 0, (0.42 * (1 + 0.07 * q), 0.42 * (1 + 0.07 * q), 0.42 * (1 - 0.09 * q)))
def c_anguille(f):
    P = [(math.sin(i * 0.95 - f * TAU) * 0.1 * min(1, 0.35 + i * 0.12), -0.52 + i * 0.125, 0.12, (0.8, 1.15, 1.1, 1, 0.95, 0.85, 0.7, 0.5, 0.3, 0.12)[i]) for i in range(10)]; tube(P, 0.115, M('#35c48a', 0.12, coat=1), res=8); [tube([(p[0], p[1], 0.2), (p[0] * 1.05, p[1] + 0.07, 0.3 - i * 0.012), (p[0], p[1] + 0.15, 0.19)], 0.02, M('#f4e25a', 0.3)) for i, p in enumerate(P[2:8])]; h = P[0]; ball(0.14, M('#35c48a', 0.12, coat=1), (h[0], h[1] - 0.02, 0.15), (1, 1.25, 0.9)); n0 = set(bpy.data.objects); yeux(0.085, 0, 0, 0.05); grp(n0, (h[0], h[1] - 0.1, 0.23)); tube([(h[0] - 0.07, h[1] - 0.17, 0.12), (h[0], h[1] - 0.2, 0.1), (h[0] + 0.07, h[1] - 0.17, 0.12)], 0.012, M('#0f3a2a', 0.5))
def c_crabe(f):
    m = M('#e0452a', 0.25, coat=0.8); d = M('#b52f1c', 0.35, coat=0.5); q = math.sin(f * TAU); b = 0.02 * abs(q); ball(0.3, m, (0, 0, 0.24 + b), (1.2, 0.85, 0.62)); [ball(0.045, M('#ff8a5a', 0.4), (x, y, 0.4 + b - abs(x) * 0.2), (1, 1, 0.5), seg=12) for x, y in ((-0.13, 0.02), (0.1, 0.08), (0.02, -0.08))]
    for s in (-1, 1):
        for i in range(3): w = 0.06 * math.sin(f * TAU + i * 2.1 + (s > 0) * PI); y = 0.16 - i * 0.14; tube([(s * 0.28, y, 0.22), (s * 0.46, y + w, 0.27), (s * 0.55, y + w * 1.5, 0.02)], 0.035, d)
        tube([(s * 0.25, -0.16, 0.24), (s * 0.4, -0.3, 0.3), (s * 0.3, -0.45, 0.32)], 0.05, d); n0 = set(bpy.data.objects); ball(0.13, m, (0, 0, 0), (0.85, 1.25, 0.75)); ball(0.075, m, (s * 0.07, -0.17, 0.02), (0.6, 1.5, 0.7), seg=20); ball(0.055, m, (-s * 0.06, -0.15, 0.0), (0.6, 1.4, 0.7), seg=20); grp(n0, (s * 0.3, -0.47, 0.33 + 0.03 * q * s), s * 0.25); tube([(s * 0.1, -0.2, 0.33 + b), (s * 0.11, -0.24, 0.45 + b)], 0.02, d)
    n0 = set(bpy.data.objects); yeux(0.11, 0, 0, 0.062); grp(n0, (0, -0.24, 0.49 + b))
def c_meduse(f):
    q = 0.5 + 0.5 * math.sin(f * TAU); r = 0.3 * (0.92 + 0.14 * q); m = M('#e84aaa', 0.1, coat=1, glow=0.08, sss=0.3); z0 = 0.75; v = [(math.cos(i * TAU / 32) * math.sin(j / 10 * 1.75) * r * (1 + 0.05 * math.cos(i * TAU / 4) * (j / 10) ** 3), math.sin(i * TAU / 32) * math.sin(j / 10 * 1.75) * r * (1 + 0.05 * math.cos(i * TAU / 4) * (j / 10) ** 3), z0 + math.cos(j / 10 * 1.75) * 0.3 * (1.08 - 0.16 * q)) for j in range(1, 11) for i in range(32)] + [(0, 0, z0 + 0.3 * (1.08 - 0.16 * q))]; mesh(v, [(j * 32 + i, (j + 1) * 32 + i, (j + 1) * 32 + (i + 1) % 32, j * 32 + (i + 1) % 32) for j in range(9) for i in range(32)] + [(320, i, (i + 1) % 32) for i in range(32)], m, smooth=4)
    [ball(0.04, M('#ffd0f0', 0.3, glow=0.6), (math.cos(t) * 0.17, math.sin(t) * 0.17, z0 + 0.245), (1, 1, 0.5), seg=12) for t in [i * TAU / 5 for i in range(5)]]; yeux(0.11, -0.25, z0 + 0.12, 0.075)
    for i in range(8): t = i * TAU / 8 + 0.2; x, y = math.cos(t) * r * 0.72, math.sin(t) * r * 0.72; tube([(x, y, z0 - 0.03)] + [(x * (1 - 0.06 * k) + 0.05 * math.sin(f * TAU + i + k * 1.2), y * (1 - 0.06 * k) + 0.05 * math.cos(f * TAU + i * 2 + k), z0 - 0.03 - k * 0.12, 1 - k * 0.2) for k in range(1, 5)], 0.022, M('#c850a8' if i % 2 else '#ff9ae0', 0.3, glow=0.25))
def c_golem(f):
    q = math.sin(f * TAU); a = M('#7a5a3c', 0.9, bump=1.0, bscale=7); b = M('#5d4530', 0.95, bump=1.0, bscale=9); mo = M('#5f8a3a', 0.9, bump=0.8, bscale=20); z = 0.03 * abs(q); [ball(r, m, (p[0], p[1], p[2] + z), s) for r, m, p, s in ((0.36, a, (0, 0.04, 0.55), (1.15, 0.85, 1)), (0.24, a, (0, -0.06, 0.98), (1, 0.95, 0.85)), (0.2, b, (-0.34, 0.03, 0.78), (1, 1, 0.9)), (0.2, b, (0.34, 0.03, 0.78), (1, 1, 0.9)), (0.17, mo, (-0.32, 0.05, 0.9), (1.1, 1, 0.5)), (0.2, mo, (0.02, 0.0, 1.13), (1, 1, 0.4)))]
    for s in (-1, 1): w = s * q * 0.13; tube([(s * 0.38, 0, 0.72), (s * 0.5, -0.05 + w, 0.48), (s * 0.46, -0.16 + w, 0.27)], 0.1, b); ball(0.16, a, (s * 0.46, -0.18 + w, 0.22), (1, 1.05, 0.9)); ball(0.17, b, (s * 0.2, -w * 0.9, 0.12), (1, 1.25, 0.85)); ball(0.045, M('#ffd84a', glow=4), (s * 0.085, -0.265, 1.0 + z), seg=12)
    [ball(0.05, M('#6fd0ff', 0.05, coat=1), p, (1, 1, 1.4), seg=12) for p in ((-0.2, -0.27, 0.42 - f * 0.1), (0.22, -0.26, 0.6 - f * 0.12))]
def c_kraken(f):
    m = M('#7a3fc0', 0.18, coat=1, sss=0.15); d = M('#c89af0', 0.35); q = math.sin(f * TAU); ball(0.62, m, (0, 0.12, 0.78 + 0.03 * q), (1, 0.95, 1.22 - 0.05 * q)); [ball(0.07 + 0.02 * (i % 3), M('#9a62dc', 0.3, coat=1), (math.cos(t) * 0.34, 0.12 + math.sin(t) * 0.3, 1.36), (1, 1, 0.5), seg=14) for i, t in enumerate([i * 1.1 for i in range(6)])]
    for s in (-1, 1): ball(0.17, M('#ffe45a', 0.15, glow=0.9), (s * 0.27, -0.42, 0.82), (1, 0.6, 1.15), seg=24); ball(0.075, M('#16081f', 0.1), (s * 0.25, -0.515, 0.8), (0.65, 0.5, 1.6), seg=16); box(0.36, 0.12, 0.09, m, (s * 0.27, -0.47, 1.03), (0, -s * 0.42, 0), 0.04)
    for i in range(8):
        t = i * TAU / 8 + 0.39; c, s = math.cos(t), math.sin(t); w = 0.14 * math.sin(f * TAU + i * 1.7); u = 0.1 + 0.42 * (0.5 + 0.5 * math.sin(f * TAU + i * 2.3)); P = [(c * 0.42, 0.1 + s * 0.4, 0.3, 1.5), (c * 0.8 - s * w, 0.1 + s * 0.72 + c * w, 0.14, 1.15), (c * 1.12 - s * w * 2, 0.1 + s * 1.0 + c * w * 2, 0.12 + u * 0.4, 0.75), (c * 1.18 + s * 0.16, 0.1 + s * 1.05 - c * 0.16, 0.12 + u, 0.42), (c * 1.02 + s * 0.22, 0.1 + s * 0.92 - c * 0.22, 0.14 + u * 1.15, 0.18)]; tube(P, 0.14, m, res=14); [ball(0.035, d, (p[0] * 0.98, p[1], p[2] + 0.13 * p[3]), seg=8) for p in P[1:3]]

# ------------------------------------------------------------------ décor et village
def toit2(w, d, z, h, c):
    v = [(s * w / 2, y, z) for y in (-d / 2, d / 2) for s in (-1, 1)] + [(0, y, z + h) for y in (-d / 2, d / 2)]; mesh(v, [(0, 1, 4), (3, 2, 5), (0, 4, 5, 2), (1, 3, 5, 4), (0, 2, 3, 1)], M('#efe0c0', 0.8), smooth=None); a = math.atan2(h, w / 2); L = math.hypot(h, w / 2) + 0.07
    for s in (-1, 1):
        for i in range(4): t = (i + 0.5) / 4; box(L / 4 + 0.03, d + 0.12, 0.035, M(c, 0.7, bump=0.5, bscale=24), (s * (w / 2 + 0.05) * (1 - t), 0, z - 0.03 + (h + 0.05) * t + 0.03), (0, s * a, 0), 0.012)
def d_maison(c, mur='#f0e2c4', etage=0):
    h = 0.42 + etage * 0.2; box(0.66, 0.56, h, M(mur, 0.85), (0, 0, h / 2), r=0.01); [box(0.05, 0.58, h, M('#6b4429', 0.8), (s * 0.32, 0, h / 2), r=0.008) for s in (-1, 1)]; box(0.68, 0.58, 0.05, M('#6b4429', 0.8), (0, 0, h), r=0.008); toit2(0.72, 0.62, h, 0.34, c); box(0.15, 0.03, 0.25, M('#5a3520', 0.7), (0.0, -0.285, 0.13), r=0.01); [box(0.12, 0.03, 0.12, M('#ffd98a', 0.3, glow=1.6), (s * 0.2, -0.285, 0.25 + etage * 0.2), r=0.01) for s in (-1, 1)]; box(0.1, 0.1, 0.26, M('#a0705a', 0.9), (0.17, 0.12, h + 0.32), r=0.01)
def d_eglise():
    box(0.6, 0.7, 0.55, M('#efe6d2', 0.85), (0, 0.05, 0.27), r=0.01); toit2(0.68, 0.76, 0.55, 0.42, '#5f7690'); box(0.3, 0.3, 1.15, M('#e6dcc6', 0.85), (0, -0.3, 0.57), r=0.012); cyl(0.26, 0.5, M('#5f7690', 0.6), (0, -0.3, 1.4), r2=0.01, seg=4, rot=(0, 0, PI / 4), bevel=0.0); box(0.32, 0.32, 0.05, M('#8a6a3a', 0.6), (0, -0.3, 1.14)); cyl(0.085, 0.02, M('#ffd34d', 0.3, glow=0.8), (0, -0.46, 0.92), (PI2, 0, 0)); box(0.15, 0.03, 0.28, M('#5a3520', 0.7), (0, -0.46, 0.14)); ball(0.035, M('#ffd34d', 0.2, 1), (0, -0.3, 1.68), seg=10)
def d_puits(): cyl(0.24, 0.24, pierre(), (0, 0, 0.12), seg=20); cyl(0.18, 0.02, M('#2f9fc4', 0.05, coat=1), (0, 0, 0.2)); [box(0.05, 0.05, 0.6, M('#6b4429', 0.8), (s * 0.2, 0, 0.42)) for s in (-1, 1)]; n0 = set(bpy.data.objects); toit2(0.6, 0.46, 0, 0.24, '#b5563c'); grp(n0, (0, 0, 0.7))
DECOR = {
    'pin0': lambda: arbre_pin('#2f6b3a', False, 1.15), 'pin1': lambda: arbre_pin('#3f8046', False, 1.3), 'pinn0': lambda: arbre_pin('#2f6b46', True, 1.15), 'pinn1': lambda: arbre_pin('#3a7650', True, 1.3),
    'rond0': lambda: arbre_rond('#4f8f35', '#6fae44', 1.15, 1), 'rond1': lambda: arbre_rond('#6a9a34', '#93bd4c', 1.05, 5), 'saule': lambda: arbre_rond('#4a7a44', '#66904e', 1.15, 9), 'automne': lambda: arbre_rond('#c07a30', '#dba040', 1.05, 7),
    'roc0': lambda: rocher('#8d8271', 1.05, 1), 'roc1': lambda: rocher('#9a8f7c', 0.75, 2), 'rocr0': lambda: rocher('#a8704a', 1.15, 3), 'rocr1': lambda: rocher('#b5825a', 0.8, 4), 'rocn0': lambda: rocher('#8b98a8', 1.05, 1), 'rocn1': lambda: rocher('#a0adbc', 0.75, 2),
    'roseaux': lambda: roseaux(1.0, 1), 'buisson': lambda: buisson('#4f8f35', 1.0, 1), 'buissonr': lambda: buisson('#8f8a40', 0.9, 4), 'fleur0': lambda: fleurs('#fff3a0', 1), 'fleur1': lambda: fleurs('#ff9ac0', 2), 'fleur2': lambda: fleurs('#ffffff', 3), 'fleur3': lambda: fleurs('#b99cf2', 4),
    'maison0': lambda: d_maison('#c4553a'), 'maison1': lambda: d_maison('#8d3f2c', '#f6ead6', 1), 'maison2': lambda: d_maison('#3f6c9a', '#e9d8b4'), 'maison3': lambda: d_maison('#c08034', '#f3e6cc', 1), 'eglise': d_eglise, 'puits': d_puits,
}
def i_feu(): [feuillage_feu(r, p, c, g) for r, p, c, g in ((0.36, (0, 0, 0.4), '#ff3a08', 0.25), (0.27, (0.02, -0.16, 0.36), '#ff9a14', 0.5), (0.16, (0, -0.32, 0.3), '#ffe25a', 0.9))]
def feuillage_feu(r, p, c, g):
    o = ball(r, M(c, 0.5, glow=g), p, seg=32)
    for v in o.data.vertices: z = max(0, v.co.z / r); v.co.z += z * z * r * (0.9 + 0.5 * math.sin(math.atan2(v.co.y, v.co.x) * 3 + r * 20)); v.co.x += 0.25 * r * z * z
def i_glace(): cristal(1.0, 0.24, (0, 0, 0), (0.1, 0.12, 0), '#4fc0ff', 0.12); cristal(0.65, 0.17, (-0.28, 0.02, 0), (0, -0.45, 0.5), '#3a90f0', 0.1); cristal(0.6, 0.16, (0.28, 0, 0), (0, 0.5, 0.2), '#7fd8ff', 0.12)
def i_reflux(): m = M('#7a4af0', 0.15, coat=1, glow=0.1); tube([(math.sin(t) * 0.4, -math.cos(t) * 0.4 + 0.1, 0.25 + 0.02 * i, 0.55 + i * 0.05) for i, t in enumerate([-0.6 - i * 0.5 for i in range(10)])], 0.13, m); t = -5.35; cyl(0.27, 0.36, m, (math.sin(t) * 0.4 + 0.02, -math.cos(t) * 0.4 + 0.1, 0.45), (PI2, 0, t + PI2 + 1.4), r2=0.01)
def i_deluge(): n = M('#b8c8dc', 0.6, sss=0.2); [ball(r, n, p, (1, 0.8, 0.8)) for r, p in ((0.3, (0, 0, 0.95)), (0.22, (-0.3, 0, 0.88)), (0.24, (0.3, 0, 0.9)))]; [ball(0.075, M('#2aa0ee', 0.05, coat=1, glow=0.1), ((i % 4 - 1.5) * 0.19 + 0.05 * (i // 4), 0, 0.6 - (i // 4) * 0.24 - 0.06 * (i % 2)), (0.8, 0.8, 1.6), seg=14) for i in range(8)]
def i_eco(): o = M('#ffc83a', 0.3, 0.7); [cyl(0.32, 0.09, o, (0.02 * (-1) ** i, 0, 0.06 + i * 0.1), seg=40) for i in range(4)]; cyl(0.34, 0.09, o, (0, -0.12, 0.72), (1.25, 0, 0), seg=40); ring(0.26, 0.02, M('#fff0b0', 0.2, 1), (0, -0.165, 0.735), (1.25, 0, 0))
DECOR.update({'i_feu': i_feu, 'i_glace': i_glace, 'i_reflux': i_reflux, 'i_deluge': i_deluge, 'i_eco': i_eco})
TOURS = {'pompe': t_pompe, 'brasier': t_brasier, 'givre': t_givre, 'harpon': t_harpon, 'eclair': t_eclair, 'mortier': t_mortier, 'barrage': t_barrage}
TOURNE = {'pompe': 16, 'harpon': 16, 'mortier': 16, 'barrage': 2}
CREAT = {'goutte': c_goutte, 'anguille': c_anguille, 'crabe': c_crabe, 'meduse': c_meduse, 'golem': c_golem, 'kraken': c_kraken}
POSES = 6
# cadre des images, en cases : largeur, hauteur, hauteur du point au sol au-dessus du bas
CADRE = {'tours': (2.1, 2.2, 0.8), 'creatures': (2.0, 2.1, 0.9), 'kraken': (3.8, 3.5, 1.5), 'decor': (2.8, 2.8, 1.0)}

def figurine(fn, cadre, out, vite):
    """une figurine seule sur fond transparent, avec son ombre"""
    w, h, bas = CADRE[cadre]; reset(); fn(); s = box(12, 12, 0.02, M('#7f9a5a', 1), (0, 0, -0.012), r=0.001); s.is_shadow_catcher = True; soleil(); area((2, -5, 4), (0, 0, 0.4), 60, 3, '#ffffff'); camera(0, h / 2 - bas, w, h, PXS); regler(out, 16 if vite else 40, True); bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; vite = 'vite' in a; a = [x for x in a if x != 'vite']; dos, quoi = a[0], a[1]
    if quoi == 'carte': reset(); carte(json.load(open(a[2])), int(a[3]), os.path.join(dos, f'carte{a[3]}.png'), vite)
    noms = a[2:]
    if quoi == 'decor':
        for n, f in DECOR.items(): (not noms or n in noms) and figurine(f, 'decor', os.path.join(dos, n + '.png'), vite)
    if quoi == 'tours':
        for n, f in TOURS.items():
            if noms and n not in noms: continue
            for l in range(3):
                for k in range(TOURNE.get(n, 1)): figurine(lambda: f(l, PI2 * k if n == 'barrage' else PI2 - k * TAU / 16), 'tours', os.path.join(dos, f'{n}{l}_{k}.png'), vite)   # k : angle à l'écran, 0 = vers la droite, puis dans le sens des aiguilles
    if quoi == 'creatures':
        for n, f in CREAT.items():
            if noms and n not in noms: continue
            for d in range(4):
                for k in range(POSES):
                    def g(): n0 = set(bpy.data.objects); f(k / POSES); grp(n0, rot=PI2 - d * PI2)
                    figurine(g, 'kraken' if n == 'kraken' else 'creatures', os.path.join(dos, f'{n}_{d}_{k}.png'), vite)
    print('##', quoi, 'OK', flush=True)
