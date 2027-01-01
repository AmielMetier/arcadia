# tools/survie/feuillages.py — planche des feuillages d'Arcadia Survival : blender -b -P tools/survie/feuillages.py -- <dossier des modèles Poly Haven> [brouillon]
# Des bouquets de feuilles (modèles Poly Haven, CC0, ou faits ici) photographiés de face : couleur + transparence, et pente (normale).
# -> survival/models/brut/feuilles_c.png, feuilles_n.png (4 × 4 cases de 512) ; l'ordre des cases est celui de CASES, repris par survival/view/arbres.js
import bpy, sys, os, math, numpy as np
from mathutils import Vector as V, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from sculpt import gpu, hexa
A = sys.argv[sys.argv.index('--') + 1:]; PH = A[0]; C = 512; SAM = 8 if 'brouillon' in A else 24; OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'survival', 'models', 'brut')); os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; gpu(); sc.cycles.samples = SAM; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = C; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
def charge(nom):
    av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PH, nom, nom + '.gltf')); L = [o for o in bpy.data.objects if o not in av and o.type == 'MESH']
    for o in L:
        o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    return L
def materiau(nom=None, teinte=(1, 1, 1), sombre=.45, ao_d=.22):
    """couleur de la photo, assombrie au cœur du bouquet (occlusion) ; une seconde matière donne la pente"""
    img = alp = None
    if nom:
        d = os.path.join(PH, nom[0], 'textures'); img = os.path.join(d, f'{nom[0]}{nom[1]}_diff_1k.jpg'); alp = os.path.join(d, f'{nom[0]}{nom[1]}_alpha_1k.png')
    R = []
    for k in 'cn':
        m = bpy.data.materials.new('m' + k); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); N = T.nodes.new; L = T.links.new; out = N('ShaderNodeOutputMaterial'); e = N('ShaderNodeEmission'); last = e
        if k == 'c':
            ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = ao_d; mr = N('ShaderNodeMapRange'); mr.inputs[3].default_value = sombre; mr.inputs[4].default_value = 1.05; L(ao.outputs['AO'], mr.inputs[0]); x = N('ShaderNodeVectorMath'); x.operation = 'SCALE'
            if img: i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(img, check_existing=True); L(i.outputs[0], x.inputs[0])
            else: a = N('ShaderNodeAttribute'); a.attribute_name = 'Col'; L(a.outputs[0], x.inputs[0])
            L(mr.outputs[0], x.inputs['Scale']); y = N('ShaderNodeVectorMath'); y.operation = 'MULTIPLY'; L(x.outputs[0], y.inputs[0]); y.inputs[1].default_value = teinte; L(y.outputs[0], e.inputs[0])
        else:
            g = N('ShaderNodeNewGeometry'); t = N('ShaderNodeVectorTransform'); t.vector_type = 'NORMAL'; t.convert_from = 'WORLD'; t.convert_to = 'CAMERA'; L(g.outputs['Normal'], t.inputs[0]); a = N('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; L(t.outputs[0], a.inputs[0]); a.inputs[1].default_value = (.5, .5, -.5); a.inputs[2].default_value = (.5, .5, .5); L(a.outputs[0], e.inputs[0])
        if alp: i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(alp, check_existing=True); i.image.colorspace_settings.name = 'Non-Color'; tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); L(i.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); last = mx
        L(last.outputs[0], out.inputs[0]); R.append(m)
    return R
def pose(L, mats):
    for o in L:
        o.data.materials.clear(); o.data.materials.append(mats[0])
        for p in o.data.polygons: p.material_index = 0
def photo(case, cible, taille, dos=(0, -1, 0), haut=(0, 0, 1)):
    global PC, PN
    d = V(dos).normalized(); z = d; x = V(haut).cross(z).normalized(); y = z.cross(x); cam.matrix_world = Matrix.Translation(V(cible) + d * 30) @ Matrix((x, y, z)).transposed().to_4x4(); cam.data.ortho_scale = taille; cam.data.clip_end = 80; r = []
    for k in (0, 1):
        for o, mats in VUS: o.data.materials[0] = mats[k]
        p = os.path.join(OUT, '_f.exr'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(p); a = np.zeros(C * C * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); r.append(a.reshape(C, C, 4)[::-1])
    i, j = case % 4, case // 4; al = r[0][..., 3:]; c = np.where(al > .01, r[0][..., :3] / np.maximum(al, .01), 0); n = np.where(al > .01, r[1][..., :3] / np.maximum(al, .01), .5); PC[j * C:j * C + C, i * C:i * C + C] = np.concatenate([c, al], 2); PN[j * C:j * C + C, i * C:i * C + C] = n
    print('case', case, 'couverture', round(float(al.mean()), 2), flush=True)
PC = np.zeros((4 * C, 4 * C, 4), np.float32); PN = np.full((4 * C, 4 * C, 3), .5, np.float32); VUS = []
def vide():
    global VUS
    for o, _ in VUS: bpy.data.objects.remove(o)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']: bpy.data.objects.remove(o)
    VUS = []
def maille(nom, v, f, uv, col=None):
    m = bpy.data.meshes.new(nom); m.from_pydata(v, [], f); l = m.uv_layers.new(name='UVMap'); q = [c for c in uv]; l.data.foreach_set('uv', np.array([q[i] for p in m.polygons for i in p.vertices], np.float32).ravel()); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); o = bpy.data.objects.new(nom, m); sc.collection.objects.link(o)
    if col is not None: a = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.array(col), np.ones((len(col), 1))], 1).astype(np.float32).ravel())
    return o
R = np.random.default_rng(11)
class Lot:
    def __init__(s): s.v, s.f, s.u, s.c = [], [], [], []
    def feuille(s, p, d, n, l, w, c=(1, 1, 1), arc=.25, k=5, rect=None, pli=.18):
        """ruban courbe plié sur sa nervure ; rect = (tige u, v, pointe u, v, largeur) dans la photo, sinon forme de feuille"""
        p, d, n, c = (np.array(q, float) for q in (p, d, n, c)); d /= np.linalg.norm(d); n = n - d * (n @ d); n /= np.linalg.norm(n) + 1e-9; x = np.cross(d, n); i0 = len(s.v)
        if rect: a, b = np.array(rect[:2]), np.array(rect[2:4]); q = b - a; pe = np.array([q[1], -q[0]]) / np.linalg.norm(q) * rect[4]
        for i in range(k + 1):
            t = i / k; o = p + d * l * t - n * arc * l * t * t; h = w if rect else w * max(.03, math.sin(math.pi * (t * .93 + .05)) ** .75)
            for e in (-1, 0, 1): s.v.append(tuple(o + x * h * .5 * e + n * h * pli * abs(e))); s.u.append(tuple(a + q * t + pe * e * .5) if rect else (.5 + e * .5, t)); s.c.append(c * (.75 + .4 * t) * (1.2 if e == 0 else 1))
        for i in range(k):
            for e in (0, 1): a_ = i0 + i * 3 + e; s.f.append((a_, a_ + 1, a_ + 4, a_ + 3))
    def tige(s, P, r, c, k=5, fin=.75):
        c = np.array(c, float); pr = None
        for i, q in enumerate(P):
            q = np.array(q, float); t = np.array(P[min(i + 1, len(P) - 1)], float) - np.array(P[max(0, i - 1)], float); t /= np.linalg.norm(t) + 1e-9; a = np.cross(t, (.1, 1, .05)); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a); e = r * (1 - fin * i / max(1, len(P) - 1)); j = len(s.v)
            for h in range(k): s.v.append(tuple(q + (a * math.cos(h / k * 6.283) + b * math.sin(h / k * 6.283)) * e)); s.u.append((.5, .5)); s.c.append(c)
            if pr is not None: s.f.extend([(pr + h, pr + (h + 1) % k, j + (h + 1) % k, j + h) for h in range(k)])
            pr = j
    def objet(s, m): o = maille('o', s.v, s.f, s.u, s.c); o.data.materials.append(m[0]); VUS.append((o, m))
JAC = [(.16, .77, .985, .76, .44), (.0, .5, .42, .47, .34), (1, .2, .25, .18, .4)]; SAP = [(.48, .22, .48, .6, .33), (.8, .17, .815, .56, .32), (.815, .62, .815, .995, .32), (.305, .7, .295, .965, .22)]
ILE = [(.096, .605, .1, .97, .13), (.28, .615, .288, .975, .17), (.42, .64, .41, .97, .12), (.096, .03, .085, .37, .165), (.31, .01, .283, .42, .14), (.505, .01, .505, .395, .14)]
PAC = [(.25, .5, .25, .98, .46), (.72, .55, .72, .96, .42), (.27, .03, .27, .52, .5), (.75, .08, .75, .5, .46)]
V1 = lambda *c: np.array(c, float)
def bouquet(case, nom, rects, n, lon, lar, arc, teinte, ram=5, sombre=.35, ray=.85, ouv=2.3, bois='#4d3b28', face=.5, cote=(.7, 1.1)):
    F, B = Lot(), Lot()
    for r in range(ram):
        a = (r - (ram - 1) / 2) / max(1, ram - 1) * ouv if ram > 1 else 0; L = ray * (1 - .25 * abs(a) / 1.15) * R.uniform(.9, 1.1); D = V1(math.sin(a), R.uniform(-.3, .2), math.cos(a)); P = [V1(0, 0, -.55) + D * L * t / n + V1(0, 0, -.12 * (t / n) ** 2 * abs(a)) for t in range(n + 1)]; B.tige(P, .014, hexa(bois))
        for i in range(1, n + 1):
            t = i / n
            for sg in (-1, 1, 0) if i == n else (-1, 1):
                si = V1(D[2], 0, -D[0]); d = D * (.6 if sg else 1) + si * sg * R.uniform(*cote) + V1(0, R.uniform(-.45, .25), 0); l = lon * (1.08 - .35 * t) * R.uniform(.8, 1.15); F.feuille(P[i], d, V1(R.uniform(-face, face), -1, R.uniform(0, face)), l, l * lar, arc=arc, k=4, rect=rects[int(R.integers(len(rects)))])
    F.objet(materiau(nom, teinte, sombre)); B.objet(materiau()); photo(case, (0, 0, -.06), 1.16); vide()
V3 = V
bouquet(0, ('jacaranda_tree', '_leaves'), JAC, 4, .4, .55, .3, (.8, 1.0, .6), 8, .3, .7, 2.1)
bouquet(1, ('island_tree_02', '_leaves'), ILE, 6, .21, .42, .25, (.85, 1.1, .75), 8, .35, .75, 2.0)
bouquet(2, ('fir_tree_01', '_twig'), SAP, 6, .3, .8, .1, (.8, .95, .8), 6, .3, .85, 1.5, cote=(.6, .9))
F = Lot(); c = hexa('#5f7f2e')  # palme : une nervure, deux rangs de folioles
P = [V1(0, 0, -.5) + V1(.0, 0, 1) * t / 14 for t in range(15)]; F.tige(P, .016, hexa('#8d8a4a'))
for i in range(58):
    t = i / 57; l = .33 * math.sin(math.pi * (t * .86 + .12)) ** .7
    for sg in (-1, 1): F.feuille(V1(0, 0, -.38 + t * .86), V1(sg * 1, R.uniform(-.25, .05), .55 + .7 * t + R.uniform(-.06, .06)), V1(-sg * .35, -1, .2), l * R.uniform(.9, 1.08), .024, c * R.uniform(.65, 1.25) * (V1(1.5, 1.15, .7) if R.random() < .06 else 1), .22, 4)
F.objet(materiau(sombre=.5, ao_d=.08)); photo(3, (0, 0, 0), 1.0); vide()
F = Lot(); F.feuille((0, 0, -.5), (0, 0, 1), (0, -1, 0), 1, .17 / .84, rect=(.156, .05, .18, .895, .14), arc=0, pli=0); F.feuille((.25, 0, -.5), (0, 0, 1), (0, -1, 0), .9, .15, rect=(.385, .205, .385, .98, .12), arc=0, pli=0); F.feuille((-.25, 0, -.5), (0, 0, 1), (0, -1, 0), .75, .15, rect=(.78, .255, .78, .895, .13), arc=0, pli=0); F.objet(materiau(('fern_02', ''), (1.15, 1.2, .9), 1)); photo(4, (0, 0, 0), 1.0); vide()
def herbe(case, nom, motifs, teinte, taille, n, larg, ech=1., bas=.0):
    L = charge(nom); m = materiau((nom, ''), teinte, .3, .12); G = [o for o in L if any(k in o.name for k in motifs)]
    for o in L:
        if o not in G: bpy.data.objects.remove(o)
    for o in G: c = np.array([v.co for v in o.data.vertices]); o.data.transform(Matrix.Translation(V3((-c[:, 0].mean(), -c[:, 1].mean(), -np.percentile(c[:, 2], 3))))); o.data.materials.clear(); o.data.materials.append(m[0]); [setattr(p, 'material_index', 0) for p in o.data.polygons]
    for i in range(n): o = G[i % len(G)]; o = o.copy(); sc.collection.objects.link(o); o.data = o.data; o.location = ((i / max(1, n - 1) - .5) * larg, R.uniform(-.12, .12), 0); e = ech * R.uniform(.8, 1.15); o.scale = (e, e, e); o.rotation_euler = (0, 0, R.uniform(0, 6.28)); VUS.append((o, m))
    for o in G: bpy.data.objects.remove(o)
    photo(case, (0, 0, taille / 2 - .02), taille); vide()
herbe(5, 'grass_medium_01', ('large', 'mid'), (1.2, 1.3, .8), .27, 7, .17, 1.0)
herbe(6, 'grass_medium_01', ('tall', 'large'), (2.1, 1.6, 1.0), .42, 9, .24, 1.0)
F = Lot()  # épis : hautes tiges dorées
for i in range(30):
    x = R.uniform(-.3, .3); h = R.uniform(.6, .95); k = R.uniform(-.14, .14); P = [V1(x + k * (t / 7) ** 2, R.uniform(-.1, .1) * 0, -.5 + h * t / 7) for t in range(8)]; co = hexa('#8c8648') * R.uniform(.7, 1.3); F.tige(P, .004, co)
    for j in range(16): t = j / 15; q = P[-1] + V1(k * .15, 0, .01) * 0 + V1(0, 0, -.16 * (1 - t)); F.feuille(q, V1((-1) ** j * .5, -.2, 1), V1(0, -1, 0), .035, .01, hexa('#c8ad66') * R.uniform(.8, 1.2), .1, 2)
    F.feuille(P[2], V1(R.uniform(-.8, .8), -.1, 1), V1(0, -1, .2), .34, .014, co, .5, 5)
F.objet(materiau(sombre=.5, ao_d=.08)); photo(7, (0, 0, 0), 1.0); vide()
F = Lot(); c = hexa('#4f7d26'); F.tige([V1(0, 0, -.5 + t / 10) for t in range(11)], .013, hexa('#a9b56a'))  # feuille de bananier, déchirée
for sg in (-1, 1):
    for i in range(34): t = i / 33; l = .2 * math.sin(math.pi * (t * .8 + .14)) ** .5 * R.uniform(.88, 1.04); F.feuille(V1(0, 0, -.36 + t * .84), V1(sg, 0, .28 + t * .5), V1(-sg * .2, -1, 0), l, .036 if i % 7 else .018, c * R.uniform(.85, 1.15), .1 + .2 * R.random(), 4, pli=.05)
F.objet(materiau(sombre=.7, ao_d=.05)); photo(8, (0, 0, 0), 1.0); vide()
F = Lot()  # lianes qui pendent
for i in range(9):
    x = -.38 + i * .095; P = [V1(x + .03 * math.sin(t * .9 + i), 0, .5 - t * R.uniform(.075, .1)) for t in range(10)]; F.tige(P, .006, hexa('#5d5a34'))
    for q in P:
        for j in range(4): F.feuille(q + V1(0, 0, -.02 * j), V1(R.uniform(-1, 1), -.4, -.7), V1(0, -1, .3), R.uniform(.05, .085), .045, hexa('#56782c') * R.uniform(.6, 1.35), .3, 3)
F.objet(materiau(sombre=.4, ao_d=.1)); photo(9, (0, 0, 0), 1.0); vide()
F = Lot()  # brindilles sèches
def ram(p, d, l, r, n):
    P = [p]; d = d / np.linalg.norm(d)
    for i in range(5): d = d + R.normal(0, .13, 3) * V1(1, .5, 1); d /= np.linalg.norm(d); P.append(P[-1] + d * l / 5)
    F.tige(P, r, hexa('#7a6248') * R.uniform(.7, 1.2), 4)
    if n:
        for q in P[2:]: ram(q, d + V1(R.uniform(-1, 1), R.uniform(-.3, .3), R.uniform(-.1, .5)), l * .55, r * .55, n - 1)
for a in (-.7, -.35, 0, .35, .7): ram(V1(a * .1, 0, -.5), V1(a, 0, 1), .62, .012, 2)
F.objet(materiau(sombre=.5, ao_d=.06)); photo(10, (0, 0, 0), 1.0); vide()
F = Lot()  # fleurs sauvages
for i in range(16):
    x = R.uniform(-.34, .34); h = R.uniform(.35, .8); P = [V1(x + .05 * math.sin(i + t * .4), 0, -.5 + h * t / 6) for t in range(7)]; F.tige(P, .005, hexa('#5c7a34'))
    for q in P[1:5]: F.feuille(q, V1(R.uniform(-1, 1), -.3, .5), V1(0, -1, .3), .1, .03, hexa('#55782c') * R.uniform(.7, 1.3), .4, 3)
    cf = hexa(['#e8a21c', '#d8492e', '#efe6d8', '#a860c8'][i % 4]); n = 8
    for j in range(n): a = j / n * 6.283; F.feuille(P[-1], V1(math.cos(a), -.25, math.sin(a) * .8 + .1), V1(0, -1, .4), .055, .028, cf * R.uniform(.8, 1.15), .2, 3)
    F.feuille(P[-1] + V1(0, -.02, -.012), V1(0, 0, 1), V1(0, -1, 0), .028, .03, hexa('#6a4a14'), 0, 2)
F.objet(materiau(sombre=.5, ao_d=.08)); photo(11, (0, 0, 0), 1.0); vide()
F = Lot()  # roseaux et quenouilles
for i in range(24):
    x = R.uniform(-.36, .36); h = R.uniform(.6, .98); k = R.uniform(-.1, .1); co = hexa('#68803a') * R.uniform(.7, 1.3)
    F.feuille(V1(x, 0, -.5), V1(k, R.uniform(-.1, .1), 1), V1(0, -1, 0), h, .026, co, R.uniform(0, .25), 7)
    if i % 4 == 0: P = [V1(x + .02 + k * t / 6, -.05, -.5 + h * t / 6) for t in range(7)]; F.tige(P, .005, co); F.tige([P[-1] + V1(0, 0, -.13), P[-1] + V1(0, 0, -.12), P[-1] + V1(0, 0, -.02), P[-1]], .02, hexa('#5a3a1e'), 8)
F.objet(materiau(sombre=.45, ao_d=.08)); photo(12, (0, 0, 0), 1.0); vide()
bouquet(13, ('fir_tree_01', '_twig'), SAP[:3], 6, .25, .7, .35, (.75, 1.0, .6), 8, .3, .76, 1.9, '#6b3f28', cote=(.8, 1.2))
F = Lot()  # corail : éventail qui se divise
def cor(p, d, l, r, n, co):
    q = p + d * l; F.tige([p, p + d * l * .5, q], r, co, 6, .12)
    if n: 
        for s_ in (-1, 1): a = s_ * R.uniform(.25, .5); e = V1(d[0] * math.cos(a) - d[2] * math.sin(a), R.uniform(-.15, .15), d[0] * math.sin(a) + d[2] * math.cos(a)); cor(q, e / np.linalg.norm(e), l * R.uniform(.72, .86), r * .84, n - 1, co * 1.08)
for a in (-.5, -.2, .2, .5): cor(V1(a * .12, 0, -.5), V1(math.sin(a), 0, math.cos(a)), .19, .024, 5, V1(.62, .5, .45))
F.objet(materiau(sombre=.45, ao_d=.08)); photo(14, (0, 0, 0), 1.0); vide()
F = Lot()  # algues
for i in range(12):
    x = R.uniform(-.27, .27); h = R.uniform(.6, .9); P = [V1(x + .05 * math.sin(t * .8 + i), 0, -.5 + h * t / 12) for t in range(13)]; F.tige(P, .006, hexa('#6a6a2a'))
    for j, q in enumerate(P[1:]): F.feuille(q, V1((-1) ** j, -.2, .9), V1(0, -1, 0), .15, .035, hexa('#5d6f26') * R.uniform(.7, 1.4), .15, 4)
F.objet(materiau(sombre=.5, ao_d=.08)); photo(15, (0, 0, 0), 1.0); vide()
# sous les pixels transparents : la couleur moyenne, pour éviter les liserés noirs
for q in range(16):
    s_ = (slice(q // 4 * C, q // 4 * C + C), slice(q % 4 * C, q % 4 * C + C)); a = PC[s_]; a[:3, :, 3] = a[:, :3, 3] = a[:, -3:, 3] = 0; on = a[..., 3] > .5; a[~on, :3] = a[on, :3].mean(0) if on.any() else .3
def ecrit(p, a):
    i = bpy.data.images.new('x', 4 * C, 4 * C, alpha=True); i.colorspace_settings.name = 'Non-Color'; i.alpha_mode = 'CHANNEL_PACKED'; b = np.ones((4 * C, 4 * C, 4), np.float32); b[..., :a.shape[2]] = a; i.pixels.foreach_set(b[::-1].ravel()); i.filepath_raw = p; i.file_format = 'PNG'; i.save()
q = np.clip(PC, 0, 1); q[..., :3] = np.where(q[..., :3] <= .0031308, q[..., :3] * 12.92, 1.055 * q[..., :3] ** (1 / 2.4) - .055); ecrit(os.path.join(OUT, 'feuilles_c.png'), q); ecrit(os.path.join(OUT, 'feuilles_n.png'), np.clip(PN, 0, 1)); os.remove(os.path.join(OUT, '_f.exr')); print('écrit')
