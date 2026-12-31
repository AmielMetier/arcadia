"""Affiche du casino : premier plan (cartes, jetons, tapis) calculé dans Blender, sur fond transparent.
  blender -b --factory-startup -P tools/casino-affiche.py -- <fond.png> <sortie.png>
<fond.png> : capture de la grande salle sans interface (1920 × 1080) ; elle sert d'éclairage et de reflets.
La mise en page finale (fond flou, titre) : tools/casino-affiche.html, photographiée en 960 × 540 -> casino/img/affiche.jpg."""
import bpy, math, os, random, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'casino'); FOND, OUT = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; random.seed(4); PI = math.pi

def mat(name, color=(1, 1, 1), rough=0.5, metal=0.0, image=None, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Sheen Weight'].default_value = sheen
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = image; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    return m
def obj(name, v, f, m, uv=None, smooth=False, at=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(m)
    if uv:
        l = me.uv_layers.new()
        for p in me.polygons:
            for i in p.loop_indices: l.data[i].uv = uv[me.loops[i].vertex_index]
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); o.location = at; o.rotation_euler = rot; sc.collection.objects.link(o); return o

# tapis : feutre vert, liseré d'or, bourrelet de cuir derrière
felt = mat('feutre', (0.012, 0.13, 0.07), 0.95, sheen=0.5); gold = mat('or', (0.9, 0.58, 0.2), 0.24, 1); leather = mat('cuir', (0.05, 0.016, 0.01), 0.38, coat=0.3)
n = felt.node_tree; no = n.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 90; bu = n.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.25; bu.inputs['Distance'].default_value = 0.02
n.links.new(no.outputs[0], bu.inputs['Height']); n.links.new(bu.outputs[0], n.nodes['Principled BSDF'].inputs['Normal'])
obj('tapis', [(-9, -5, 0), (9, -5, 0), (9, 2.4, 0), (-9, 2.4, 0)], [(0, 1, 2, 3)], felt)
def bar(y, z, r, m, bend=0.05):
    v, f = [], []; N = 60; K = 20
    for i in range(N + 1):
        x = -9 + 18 * i / N
        for k in range(K): a = k * 2 * PI / K; v.append((x, y - bend * x * x * 0.2 + math.cos(a) * r, z + math.sin(a) * r * 0.75))
    for i in range(N):
        for k in range(K): f.append((i * K + k, i * K + (k + 1) % K, (i + 1) * K + (k + 1) % K, (i + 1) * K + k))
    obj('bord', v, f, m, smooth=True)
bar(2.45, 0.05, 0.24, leather); bar(2.16, 0.01, 0.022, gold)

# jeton : tranche à encoches ivoire, face à filets d'or
def chip(c):
    base = mat('j', c, 0.35, coat=0.4); ivory = mat('i', (0.86, 0.8, 0.68), 0.35, coat=0.4); prof = [(0, .058), (.13, .058), (.135, .062), (.15, .062), (.155, .058), (.235, .058), (.24, .064), (.25, .064), (.255, .058), (.33, .06), (.35, .05), (.355, .035), (.355, -.035), (.35, -.05), (.33, -.06), (0, -.06)]
    v, f, w = [], [], []; N = 96
    for i in range(N):
        a = i * 2 * PI / N
        for r, z in prof: v.append((math.cos(a) * r, math.sin(a) * r, z))
    K = len(prof)
    for i in range(N):
        for k in range(K - 1):
            j = (i + 1) % N; f.append((i * K + k, i * K + k + 1, j * K + k + 1, j * K + k)); r = (prof[k][0] + prof[k + 1][0]) / 2
            w.append(2 if k in (1, 2, 3, 5, 6, 7) else 1 if (r > .25 and i % 16 < 6) or r < .13 else 0)
    me = bpy.data.meshes.new('jeton'); me.from_pydata(v, [], f)
    for m in (base, ivory, gold): me.materials.append(m)
    for p, k in zip(me.polygons, w): p.material_index = k; p.use_smooth = True
    me.set_sharp_from_angle(angle=0.6); return me
CH = [chip(c) for c in ((0.42, 0.012, 0.02), (0.01, 0.17, 0.09), (0.012, 0.012, 0.016), (0.05, 0.07, 0.3))]
def put(k, at, rot): o = bpy.data.objects.new('c', CH[k]); o.location = at; o.rotation_euler = rot; sc.collection.objects.link(o)
for x, y, n_, k in ((-2.95, 0.5, 9, 0), (-2.2, 0.95, 6, 2), (-3.55, 1.05, 12, 1), (-2.45, -0.15, 3, 3), (2.95, 0.5, 8, 2), (2.25, 0.95, 5, 0), (3.6, 1.0, 11, 3), (2.5, -0.15, 4, 1)):
    for i in range(n_): put(k, (x + random.gauss(0, .012), y + random.gauss(0, .012), .062 + i * .124), (0, 0, random.random() * 6))
for x, y, k, r in ((-1.6, -0.55, 0, 0), (1.65, -0.6, 2, 0), (-3.4, -0.45, 2, 0), (3.5, -0.4, 0, 0)): put(k, (x, y, .062), (0, 0, random.random() * 6))
for x, y, z, k in ((-1.75, 0.6, 1.55, 0), (1.85, 0.5, 1.45, 1), (-3.9, 0.2, 1.75, 2), (3.95, 0.3, 1.8, 0)): put(k, (x, y, z), (random.uniform(.6, 1.5), random.uniform(-.7, .7), random.random() * 6))  # jetés en l'air

# quinte flush royale à cœur, en éventail
im = bpy.data.images.load(os.path.join(ROOT, 'img', 'cartes.webp')); face = mat('carte', rough=0.3, image=im, coat=0.25); W, H, R = 0.63, 0.88, 0.045
for q, col in enumerate((8, 9, 10, 11, 12)):
    a = (2 - q) * 0.27; pts = []
    for cx, cy, s in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for t in range(7): b = (s + t / 6) * PI / 2; pts.append((cx * (W / 2 - R) + math.cos(b) * R, cy * (H / 2 - R) + math.sin(b) * R))
    k = 1.62; v, uv = [], []
    for x, y in pts:
        uv.append(((col + 0.5 + x / W * 0.985) / 13, (3 + 0.5 + y / H * 0.985) / 5)); Y = y + 1.02; x2 = x * math.cos(a) - Y * math.sin(a); y2 = x * math.sin(a) + Y * math.cos(a); v.append((x2 * k, y2 * k, 0))
    o = obj('carte', v, [tuple(range(len(v)))], face, uv, at=(0, 0.35 - q * 0.02, -0.72), rot=(1.22, 0, 0)); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = 0.008

# lumière : la salle elle-même, une lampe chaude au-dessus, un contre-jour
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(FOND); w.node_tree.links.new(t.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = 0.42
def area(at, to, e, size, c):
    L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.size = size; L.color = c; o = bpy.data.objects.new('l', L); o.location = at; sc.collection.objects.link(o); from mathutils import Vector; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
area((-2.5, -4.5, 5.5), (0, 0.3, 0.6), 250, 1.6, (1, 0.9, 0.76)); area((3.5, 4.5, 3.6), (0, 0, 0.7), 420, 1.2, (1, 0.7, 0.42)); area((-4.5, 4, 2.6), (0, 0, 0.7), 160, 1, (0.6, 1, 0.8))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (0, -5.6, 1.75); cam.rotation_euler = (1.445, 0, 0); cam.data.lens = 34; cam.data.shift_y = 0.035
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 6.0; cam.data.dof.aperture_fstop = 0.32
pr = bpy.context.preferences.addons
try:
    import addon_utils; addon_utils.enable('cycles'); P = pr['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try: P.compute_device_type = kind; P.get_devices()
        except TypeError: continue
        if any(d.type == kind for d in P.devices):
            for d in P.devices: d.use = d.type == kind
            break
except KeyError: pass
sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 160; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
