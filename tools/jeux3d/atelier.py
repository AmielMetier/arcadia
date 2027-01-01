"""Atelier commun des modèles 3D faits par script dans Blender (Bastion Clash, Cyber Kart GP, CRS vs Manifs).
Un modèle = des morceaux arrondis (box, cyl, ball, ring, tube, prism, lathe), chacun d'une couleur de PAL. Il peut avoir des parties mobiles :
part('tour', pivot) : ce qui suit appartient à la partie « tour », qui tourne autour de son pivot.
Les creux et les contacts avec le sol sont assombris ici (ombre calculée par Cycles) et rangés dans la couleur des sommets.
ecrire(fichier) produit un seul fichier binaire, lu par shared/pieces.js : un en-tête JSON, puis positions, normales, couleurs et triangles.
Repère : x vers l'avant, y à gauche, z en haut ; dans les jeux : x vers l'avant, y en haut, z à droite."""
import bmesh, bpy, json, math, os, struct
import numpy as np
from mathutils import Matrix, Vector, noise
PI, TAU = math.pi, math.tau
T = Matrix.Translation
def R(a, axe): return Matrix.Rotation(a, 4, axe)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.world = bpy.data.worlds.new('w'); sc.render.bake.target = 'VERTEX_COLORS'
PAL = {}       # nom -> (matière, couleur) ; matières : equipe (teintée par le jeu), metal, mat, verre, lueur…
MODELES = {}
FIN = [2, 1.0]  # segments des arrondis, échelle de la découpe des grandes faces (moins fin pour les petites unités)
LIN = [False]  # True : couleurs rangées en linéaire (jeux dont three gère les couleurs)
_cur = {}
def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def lin(c): return tuple(v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)

def debut(nom): _cur.clear(); _cur.update(nom=nom, v=[], f=[], fm=[], fp=[], ft=[], fs=[], parts=[('corps', (0, 0, 0))], p=0, xf=Matrix(), mir=False)
def part(nom, pivot=(0, 0, 0)):
    P = _cur['parts']; k = next((i for i, q in enumerate(P) if q[0] == nom), None)
    if k is None: P.append((nom, tuple(pivot))); k = len(P) - 1
    _cur['p'] = k
def corps(): _cur['p'] = 0
class pose:
    """with pose(matrice): les morceaux du bloc sont placés par cette matrice"""
    def __init__(s, m): s.m = m
    def __enter__(s): s.o = _cur['xf']; _cur['xf'] = s.o @ s.m
    def __exit__(s, *a): _cur['xf'] = s.o

def make(verts, faces, col, bevel=0, seg=2, xf=None, cut=None, angle=36, lisse=True, jit=0):
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in verts], [], faces); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.5]; bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=min(seg, FIN[0]), profile=0.5, affect='EDGES', clamp_overlap=True)
    if cut:   # découpe les grandes faces : l'ombre des creux a besoin de sommets
        for _ in range(5):
            ed = [e for e in bm.edges if e.calc_length() > cut * FIN[1]]
            if not ed: break
            bmesh.ops.subdivide_edges(bm, edges=ed, cuts=1, use_grid_fill=True)
    if jit:
        for v in bm.verts: v.co += noise.noise_vector(v.co * 0.13) * jit
    m = _cur['xf'] @ (xf or Matrix()); bm.transform(m)
    if m.determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    b = len(_cur['v']); bm.verts.index_update(); _cur['v'] += [tuple(v.co) for v in bm.verts]
    for f in bm.faces: _cur['f'].append([b + v.index for v in f.verts]); _cur['fm'].append(PAL[col][0]); _cur['ft'].append(PAL[col][1]); _cur['fp'].append(_cur['p']); _cur['fs'].append((lisse, angle))
    bm.free(); bpy.data.meshes.remove(me)
def box(w, d, h, at, col, bevel=None, rot=None, top=None, seg=2, cut=None, shear=0):
    """boîte posée : at = centre de sa base ; top = (part de la largeur, part de la profondeur) du dessus ; shear = décalage du dessus en x"""
    tx, ty = top or (1, 1); v = [(x * w / 2 * (tx if z else 1) + z * shear, y * d / 2 * (ty if z else 1), z * h) for x in (-1, 1) for y in (-1, 1) for z in (0, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; b = min(w, d, h) * 0.12 if bevel is None else bevel; make(v, f, col, b, seg, T(at) @ (rot or Matrix()), cut or max(w, d, h) * 0.3)
def cyl(r0, r1, h, at, col, seg=20, rot=None, bevel=None, cut=None, tour=0):
    """cylindre ou cône posé : at = centre de sa base"""
    v = [(math.cos(i * TAU / seg + tour) * r, math.sin(i * TAU / seg + tour) * r, z) for z, r in ((0, max(r0, 1e-3)), (h, max(r1, 1e-3))) for i in range(seg)]; f = [tuple(range(seg)), tuple(range(seg, seg * 2))] + [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
    make(v, f, col, min(max(r0, r1), h) * 0.1 if bevel is None else bevel, 2, T(at) @ (rot or Matrix()), cut)
def lathe(pts, col, at=(0, 0, 0), seg=24, rot=None, angle=36, cut=None, bouts=True):
    """profil (rayon, hauteur) tourné autour de la verticale"""
    v = [(math.cos(i * TAU / seg) * max(r, 1e-3), math.sin(i * TAU / seg) * max(r, 1e-3), z) for r, z in pts for i in range(seg)]; f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(pts) - 1) for i in range(seg)]
    if bouts and pts[0][0] > 1e-2: f.append(tuple(range(seg)))
    if bouts and pts[-1][0] > 1e-2: f.append(tuple(range((len(pts) - 1) * seg, len(pts) * seg)))
    make(v, f, col, 0, 2, T(at) @ (rot or Matrix()), cut, angle)
def ball(r, at, col, scale=(1, 1, 1), seg=16, rot=None, z0=-1.0, z1=1.0):
    n = max(4, seg // 2); a0, a1 = math.asin(max(-1, z0)), math.asin(min(1, z1)); P = [(math.cos(a0 + (a1 - a0) * j / n) * r, math.sin(a0 + (a1 - a0) * j / n) * r) for j in range(n + 1)]; lathe(P, col, seg=seg, rot=T(at) @ (rot or Matrix()) @ Matrix.Diagonal((*scale, 1)), angle=60)
def ring(R0, r, at, col, seg=28, k=8, rot=None, aplat=1):
    v = [((R0 + math.cos(j * TAU / k) * r) * math.cos(i * TAU / seg), (R0 + math.cos(j * TAU / k) * r) * math.sin(i * TAU / seg), math.sin(j * TAU / k) * r * aplat) for i in range(seg) for j in range(k)]; f = [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(seg) for j in range(k)]; make(v, f, col, 0, 2, T(at) @ (rot or Matrix()), None, 60)
def tube(P, r, col, k=8, ferme=False, bouts=True):
    """tuyau le long de points ; r : un rayon ou un par point"""
    P = [Vector(p) for p in P]; n = len(P); rr = r if isinstance(r, (list, tuple)) else [r] * n; v = []; u = None
    for i, p in enumerate(P):
        d = ((P[(i + 1) % n] if ferme or i < n - 1 else p) - (P[i - 1] if ferme or i else p)).normalized(); u = (d.orthogonal() if u is None else u - d * u.dot(d)).normalized(); w = d.cross(u); v += [tuple(p + (u * math.cos(j * TAU / k) + w * math.sin(j * TAU / k)) * rr[i]) for j in range(k)]
    f = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(n if ferme else n - 1) for j in range(k)]
    if not ferme and bouts: f += [tuple(range(k)), tuple(range((n - 1) * k, n * k))]
    make(v, f, col, 0, 2, None, None, 50)
def prism(poly, e, col, at=(0, 0, 0), rot=None, bevel=0.5, cut=None, seg=2):
    """contour (x, z) épaissi de e en y, centré"""
    n = len(poly); v = [(x, s * e / 2, z) for s in (-1, 1) for x, z in poly]; f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; make(v, f, col, bevel, seg, T(at) @ (rot or Matrix()), cut)
def deux(fn):
    """fait un morceau et son symétrique (gauche / droite)"""
    fn(1); 
    with pose(Matrix.Diagonal((1, -1, 1, 1))): fn(-1)
def rond(n, fn, tour=0):
    for i in range(n):
        with pose(R(i * TAU / n + tour, 'Z')): fn(i)
def feuillage(boules, n, taille, cols, graine=1, coeur=None, large=0.55):
    """feuilles pliées en deux semées sur des boules (x, y, z, rayon) ; l'éclairage est arrondi dans fin()"""
    import random; rn = random.Random(graine); _cur.setdefault('cn', []); aire = sum(b[3] ** 2 for b in boules)
    for x, y, z, r in boules:
        _cur['cn'].append((x, y, z, r)); 
        if coeur: ball(r * 0.82, (x, y, z), coeur, (1, 1, 0.92), 10)
        for i in range(int(n * r * r / aire)):
            u = rn.uniform(-0.75, 1); a = rn.random() * TAU; q = math.sqrt(1 - u * u); d = Vector((q * math.cos(a), q * math.sin(a), u)); p = Vector((x, y, z)) + d * r * rn.uniform(0.8, 1.0); t = d.orthogonal().normalized(); t.rotate(Matrix.Rotation(rn.random() * TAU, 3, d)); t = (t + d * rn.uniform(-0.1, 0.75)).normalized(); w = d.cross(t).normalized(); s = taille * rn.uniform(0.7, 1.25); b = len(_cur['v']); f = d * s * 0.12
            _cur['v'] += [tuple(_cur['xf'] @ v) for v in (p - t * s * 0.35, p + w * s * large * 0.5 + f, p + t * s * 0.75, p - w * s * large * 0.5 + f)]; col = cols[min(len(cols) - 1, int(rn.random() * len(cols)))]; _cur['f'] += [[b, b + 1, b + 2], [b, b + 2, b + 3]]; _cur['fm'] += [PAL[col][0]] * 2; _cur['ft'] += [PAL[col][1]] * 2; _cur['fp'] += [_cur['p']] * 2; _cur['fs'] += [(True, 180)] * 2

def fin(sol=True, portee=None, force=0.75, ech=1.0, essai=None):
    """calcule les ombres des creux et range le modèle"""
    c = _cur; me = bpy.data.meshes.new(c['nom']); me.from_pydata(c['v'], [], c['f']); me.validate(); noms = []; M = {}
    for i, m in enumerate(c['fm']):
        if m not in M: M[m] = len(M); noms.append(m)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
    ang = {}; 
    for f, (l, a) in zip(c['f'], c['fs']):
        for i in range(len(f)): ang[tuple(sorted((f[i], f[(i + 1) % len(f)])))] = a
    bm = bmesh.new(); bm.from_mesh(me); bm.edges.ensure_lookup_table(); fa = [e.calc_face_angle(0) for e in bm.edges]; ev = [tuple(sorted(v.index for v in e.verts)) for e in bm.edges]; bm.free(); at = me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE'); at.data.foreach_set('value', [a > math.radians(ang.get(k, 36)) for a, k in zip(fa, ev)])
    o = bpy.data.objects.new(c['nom'], me); sc.collection.objects.link(o); ao = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ao; V = np.array(c['v'], 'f'); taille = float((V.max(0) - V.min(0)).max()); g = None
    if sol: gm = bpy.data.meshes.new('g'); s = taille * 4; z = float(V[:, 2].min()) - taille * 0.002; gm.from_pydata([(-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('g', gm); sc.collection.objects.link(g)
    sc.world.light_settings.distance = portee or taille * 0.35; sc.cycles.samples = 40; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO')
    n = len(V); a = np.empty(n * 4, 'f'); me.color_attributes['ao'].data.foreach_get('color', a); k = np.clip(a.reshape(-1, 4)[:, 0], 0, 1) ** 1.15; k = 1 - (1 - k) * force
    md = o.modifiers.new('n', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 60; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))   # faces bien planes entre deux arrondis
    me.calc_loop_triangles(); nt = len(me.loop_triangles); tl = np.empty(nt * 3, 'i'); me.loop_triangles.foreach_get('loops', tl); tp = np.empty(nt, 'i'); me.loop_triangles.foreach_get('polygon_index', tp); lv = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', lv); ln = np.empty(len(me.loops) * 3, 'f'); me.corner_normals.foreach_get('vector', ln); ln = ln.reshape(-1, 3); lp = np.zeros(len(me.loops), 'i')
    for p in me.polygons: lp[p.loop_start:p.loop_start + p.loop_total] = p.index
    tint = np.array([lin(rgb(t)) if LIN[0] else rgb(t) for t in c['ft']], 'f'); fp = np.array(c['fp']); fm = np.array([M[m] for m in c['fm']]); D = {'parts': [], 'n': 0}
    for ip, (nom, piv) in enumerate(c['parts']):
        for im, m in enumerate(noms):
            sel = (fp[tp] == ip) & (fm[tp] == im)
            if not sel.any(): continue
            L = tl.reshape(-1, 3)[sel].ravel(); pos = (V[lv[L]] - np.array(piv, 'f')) * ech; nor = ln[L]; kk = k[lv[L]]
            if m == 'feuille' and c.get('cn'):   # feuillage : éclairé comme une boule, plus sombre au cœur
                CN = np.array(c['cn'], 'f'); P_ = V[lv[L]]; dd = np.linalg.norm(P_[:, None] - CN[None, :, :3], axis=2) / CN[None, :, 3]; j = dd.argmin(1); nn = (P_ - CN[j, :3]) / CN[j, 3:4]; nn[:, 2] += 0.25; nor = nn / np.maximum(np.linalg.norm(nn, axis=1), 1e-4)[:, None]; z0_, z1_ = CN[:, 2].min() - CN[:, 3].max(), (CN[:, 2] + CN[:, 3]).max(); kk = np.clip(0.3 + 0.7 * np.clip(dd.min(1), 0, 1) ** 2, 0, 1) * (0.62 + 0.38 * np.clip((P_[:, 2] - z0_) / (z1_ - z0_), 0, 1))
            col = np.clip(tint[lp[L]] * (np.ones((len(L), 1), 'f') if m == 'lueur' else kk[:, None]), 0, 1)
            pos = pos[:, [0, 2, 1]] * np.array([1, 1, -1], 'f'); nor = nor[:, [0, 2, 1]] * np.array([1, 1, -1], 'f'); lo, hi = pos.min(0), pos.max(0); d = np.maximum(hi - lo, 1e-6)
            q = np.concatenate([np.rint((pos - lo) / d * 65535).astype('i4'), np.rint(nor * 127).astype('i4'), np.rint(col * 255).astype('i4')], 1); u, inv = np.unique(q, axis=0, return_inverse=True); D['parts'].append({'p': nom, 'at': [round(piv[0] * ech, 4), round(piv[2] * ech, 4), round(-piv[1] * ech, 4)], 'm': m, 'lo': [round(float(x), 5) for x in lo], 'd': [round(float(x), 5) for x in d], 'q': u, 'i': inv.ravel().astype('u4')}); D['n'] += len(u)
    MODELES[c['nom']] = D; [bpy.data.objects.remove(x) for x in (o, g) if x]; print('##', c['nom'], D['n'], 'sommets', nt, 'triangles', flush=True)

def ecrire(f):
    H = {}; B = bytearray()
    for nom, D in MODELES.items():
        L = []
        for p in D['parts']:
            q = p['q']; n = len(q); o = len(B); B += q[:, :3].astype('<u2').tobytes(); B += q[:, 3:6].astype('i1').tobytes(); B += q[:, 6:9].astype('u1').tobytes(); t = p['i']; B += t.astype('<u2' if n < 65536 else '<u4').tobytes(); B += b'\0' * (-len(B) % 4); L.append({'p': p['p'], 'at': p['at'], 'm': p['m'], 'lo': p['lo'], 'd': p['d'], 'o': o, 'n': n, 't': len(t)})
        H[nom] = L
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'wb').write(struct.pack('<I', len(h)) + h + B); print('##', os.path.basename(f), len(MODELES), 'modèles', os.path.getsize(f) // 1024, 'Ko')

def planche(sortie, noms=None, cols=6, teinte='#e23b2e', pas=1.25, angle=48):
    """image de contrôle : tous les modèles côte à côte"""
    noms = noms or list(MODELES); sc.render.engine = 'CYCLES'; [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]; mats = {}
    def mat(m):
        if m not in mats:
            x = bpy.data.materials.new(m); x.use_nodes = True; N = x.node_tree.nodes; b = N['Principled BSDF']; a = N.new('ShaderNodeVertexColor'); a.layer_name = 'c'; mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[6].default_value = (*lin(rgb(teinte)), 1) if m == 'equipe' else (1, 1, 1, 1); x.node_tree.links.new(a.outputs[0], mx.inputs[7]); x.node_tree.links.new(mx.outputs[2], b.inputs['Base Color']); b.inputs['Metallic'].default_value = 0.6 if m == 'metal' else 0; b.inputs['Roughness'].default_value = {'metal': 0.4, 'mat': 0.8, 'equipe': 0.35, 'verre': 0.1}.get(m, 0.5)
            if m == 'lueur': x.node_tree.links.new(a.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 3
            mats[m] = x
        return mats[m]
    x = y = 0
    for i, nom in enumerate(noms):
        D = MODELES[nom]; A = [np.array(p['lo']) + p['q'][:, :3] / 65535 * np.array(p['d']) + np.array(p['at']) for p in D['parts']]; W = np.concatenate(A); lo, hi = W.min(0), W.max(0); s = 1 / max((hi - lo).max(), 1e-6)
        for p, P in zip(D['parts'], A):
            P = (P - (lo + hi) / 2) * s; P[:, 1] = (A[0][:, 1].min() * 0) + (P[:, 1] + (hi[1] - lo[1]) / 2 * s); v = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); me = bpy.data.meshes.new('p'); me.from_pydata([tuple(q) for q in v], [], [tuple(t) for t in p['i'].reshape(-1, 3)]); nn = p['q'][:, 3:6] / 127.0; c = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); C = p['q'][:, 6:9] / 255; C = C if LIN[0] else np.where(C < 0.04045, C / 12.92, ((C + 0.055) / 1.055) ** 2.4); c.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype('f').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(mat(p['m'])); o = bpy.data.objects.new('p', me); sc.collection.objects.link(o); o.location = ((i % cols) * pas, -(i // cols) * pas, 0); o.rotation_euler = (0, 0, -0.9)
    rows = (len(noms) + cols - 1) // cols; gm = bpy.data.meshes.new('g'); gm.from_pydata([(-99, -99, 0), (99, -99, 0), (99, 99, 0), (-99, 99, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.12, 0.17, 0.12, 1); gm.materials.append(g); sc.collection.objects.link(bpy.data.objects.new('g', gm))
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; e = math.radians(angle); c.ortho_scale = max(cols * pas, 0.1); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); ctr = Vector(((cols - 1) * pas / 2, -(rows - 1) * pas / 2, 0.3)); co.location = ctr + Vector((0, -math.sin(e), math.cos(e))) * 30; co.rotation_euler = (e, 0, 0); sc.camera = co
    l = bpy.data.lights.new('l', 'SUN'); l.energy = 4; l.angle = 0.1; lo_ = bpy.data.objects.new('l', l); lo_.rotation_euler = (0.7, 0.5, 0); sc.collection.objects.link(lo_); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes.get('Background') or sc.world.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (0.5, 0.65, 0.9, 1); bg.inputs[1].default_value = 0.8
    sc.render.resolution_x = 1500; sc.render.resolution_y = int(1500 * (rows * pas * math.cos(e) + 0.9) / (cols * pas)); sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = sortie; bpy.ops.render.render(write_still=True)
