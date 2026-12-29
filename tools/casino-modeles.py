"""Mobilier du casino modelé par script : tables de jeu, bornes Fruit Royal, bar, pupitre -> casino/models/salle.glb
  blender -b --factory-startup -P tools/casino-modeles.py
Une pièce = un objet ; ses matières (acajou, cuir, laiton…) ne sont que des noms, remplacées dans le jeu (view/casino3d.js, PIECES).
Les ombres de contact sont calculées ici et rangées dans la couleur des sommets. `_loin` : version légère pour voir de loin.
Repère du jeu : x à droite, y en haut, z vers le joueur, en mètres. Après un changement, relancer aussi tools/casino-lumiere.py."""
import math, os
import bmesh, bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'casino')
PI, TAU = math.pi, math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
MATS = {}
def mat(n):
    if n not in MATS:
        MATS[n] = bpy.data.materials.new(n)
    return MATS[n]
B = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # jeu -> Blender
parts = []  # morceaux de la pièce en cours


def make(verts, faces, m, uvs=None, bevel=0, seg=2, xf=None, tint=None, flat=False):
    """un morceau ; uvs : par sommet, sinon projection en mètres selon la face"""
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in verts], [], faces); bm = bmesh.new(); bm.from_mesh(me)
    if uvs:
        lay = bm.loops.layers.uv.new('UV'); bm.verts.ensure_lookup_table()
        for f in bm.faces:
            for l in f.loops:
                l[lay].uv = uvs[l.vert.index]
    else:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        ed = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=ed, offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    if not uvs:
        lay = bm.loops.layers.uv.new('UV'); bm.normal_update()
        for f in bm.faces:
            n = [abs(c) for c in f.normal]; k = n.index(max(n))
            for l in f.loops:
                x, y, z = l.vert.co
                l[lay].uv = (z, y) if k == 0 else (x, z) if k == 1 else (x, y)
    bm.to_mesh(me); bm.free(); me.materials.append(mat(m))
    me.transform(B @ xf if xf else B)
    for p in me.polygons:
        p.use_smooth = not flat
    me.set_sharp_from_angle(angle=math.radians(38))
    o = bpy.data.objects.new('m', me); sc.collection.objects.link(o)
    c = me.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.tile(np.array([*(tint or (1, 1, 1)), 1], 'f'), len(me.vertices)))
    parts.append(o); return o


T = Matrix.Translation
def rx(a): return Matrix.Rotation(a, 4, 'X')
def ry(a): return Matrix.Rotation(a, 4, 'Y')
def rz(a): return Matrix.Rotation(a, 4, 'Z')


def box(w, h, d, at, m, bevel=0.006, seg=2, rot=None, **k):
    v = [(x * w / 2, y * h / 2, z * d / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return make(v, f, m, bevel=bevel, seg=seg, xf=T(at) @ rot if rot else T(at), **k)


def lathe(pts, m, seg=32, a0=0.0, a1=TAU, xf=None, tint=None):
    """profil (rayon, hauteur) tourné autour de y ; du bas vers le haut par l'extérieur"""
    full = abs(a1 - a0 - TAU) < 1e-6; v, f, uv = [], [], []; run = [0]
    for p, q in zip(pts, pts[1:]):
        run.append(run[-1] + math.dist(p, q))
    rmax = max(r for r, _ in pts)
    for i in range(seg + 1):
        a = a0 + (a1 - a0) * i / seg
        for (r, y), t in zip(pts, run):
            x, z = math.sin(a) * r, math.cos(a) * r; v.append((x, y, z)); uv.append((a * rmax, t))
    n = len(pts)
    for i in range(seg):
        for j in range(n - 1):
            a, b = i * n + j, (i + 1) * n + j; q = [a, b, b + 1, a + 1]
            if pts[j][0] < 1e-6: q = [a, b + 1, a + 1]
            if pts[j + 1][0] < 1e-6: q = [a, b, b + 1]
            f.append(q)
    o = make(v, f, m, uvs=uv, xf=xf, tint=tint); me = o.data; lay = me.uv_layers[0].data; inv = (B @ xf if xf else B).inverted()
    for p in me.polygons:  # dessus plats : la pierre et le bois ne s'étirent pas en rayons
        if abs(p.normal.z) > 0.8:
            for l in p.loop_indices:
                c = inv @ me.vertices[me.loops[l].vertex_index].co; lay[l].uv = (c.x, c.z)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free(); return o


def sweep(prof, path, m, closed=True, ring=False, caps=False, xf=None, tint=None):
    """profil (vers l'extérieur, vers le haut) promené le long d'un tracé (x, z) à plat, onglets compris. ring : profil fermé"""
    P = [Vector((x, z)) for x, z in path]; n = len(P); v, f, uv = [], [], []; run = 0; k = len(prof); prun = [0]
    for a, b in zip(prof, prof[1:] + prof[:1]):
        prun.append(prun[-1] + math.dist(a, b))
    area = sum(P[i].x * P[(i + 1) % n].y - P[(i + 1) % n].x * P[i].y for i in range(n)); s = 1 if area > 0 else -1
    N = n + 1 if closed else n; K = k + 1 if ring else k
    for i in range(N):
        p = P[i % n]; a = P[(i - 1) % n] if closed or i else p; b = P[(i + 1) % n] if closed or i < n - 1 else p
        d1 = (p - a).normalized() if (p - a).length > 1e-9 else (b - p).normalized(); d2 = (b - p).normalized() if (b - p).length > 1e-9 else d1
        n1, n2 = Vector((d1.y, -d1.x)) * s, Vector((d2.y, -d2.x)) * s; q = (n1 + n2).normalized(); q /= max(0.4, q.dot(n1))
        if i: run += (p - P[i - 1]).length
        for j in range(K):
            o, h = prof[j % k]; v.append((p.x + q.x * o, h, p.y + q.y * o)); uv.append((run, prun[j]))
    for i in range(N - 1):
        for j in range(K - 1):
            a, b = i * K + j, (i + 1) * K + j; f.append([a, a + 1, b + 1, b] if s > 0 else [a, b, b + 1, a + 1])
    o = make(v, f, m, uvs=uv, xf=xf, tint=tint); bm = bmesh.new(); bm.from_mesh(o.data)
    if caps:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if ring else None
    bm.to_mesh(o.data); bm.free(); return o


def slab(path, y, m, up=True, tint=None):
    v = [(x, y, z) for x, z in path]; o = make(v, [list(range(len(v)))], m, uvs=[(x, z) for x, z in path], tint=tint)
    if (o.data.polygons[0].normal.z > 0) != up: o.data.flip_normals()
    return o


def offset(path, d):
    c = [Vector(p) for p in path]; n = len(c); area = sum(c[i].x * c[(i + 1) % n].y - c[(i + 1) % n].x * c[i].y for i in range(n)); s = 1 if area > 0 else -1; out = []
    for i in range(n):
        d1, d2 = (c[i] - c[i - 1]).normalized(), (c[(i + 1) % n] - c[i]).normalized(); q = (Vector((d1.y, -d1.x)) + Vector((d2.y, -d2.x))).normalized() * s; out.append(tuple(c[i] + q * d))
    return out


circle = lambda r, n=8, c=(0, 0), k=1: [(c[0] + math.cos(a * TAU / n) * r, c[1] + math.sin(a * TAU / n) * r * k) for a in range(n)]
def tube(path3, r, m, n=8, closed=False):
    """tuyau le long de points 3D"""
    P = [Vector(p) for p in path3]; v, f, uv = [], [], []; N = len(P); up = None; run = 0
    for i, p in enumerate(P):
        d = (P[(i + 1) % N] - P[i - 1]) if closed or 0 < i < N - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]); d.normalize()
        up = (up - d * up.dot(d)).normalized() if up else d.orthogonal().normalized(); w = d.cross(up); run += (p - P[i - 1]).length if i else 0
        for k in range(n):
            a = k * TAU / n; v.append(p + up * math.cos(a) * r + w * math.sin(a) * r); uv.append((run, k / n * TAU * r))
    M = N if closed else N - 1
    for i in range(M):
        for k in range(n):
            a, b, c, d = i * n + k, i * n + (k + 1) % n, ((i + 1) % N) * n + (k + 1) % n, ((i + 1) % N) * n + k; f.append((a, b, c, d))
    if not closed: f += [tuple(reversed(range(n))), tuple(range((N - 1) * n, N * n))]
    return make(v, f, m, uvs=uv)


def arc_panel(r, a0, a1, y0, y1, m, up=0.022, d=0.035, seg=5):
    """panneau saillant à bords biseautés sur un mur rond"""
    da = d / r; A = [a0, a0 + da] + [a0 + da + (a1 - a0 - 2 * da) * i / seg for i in range(1, seg)] + [a1 - da, a1]; Y = [y0, y0 + d, y1 - d, y1]; v, f, uv = [], [], []
    for i, a in enumerate(A):
        for j, y in enumerate(Y):
            q = r + (up if 0 < i < len(A) - 1 and 0 < j < 3 else 0); v.append((math.sin(a) * q, y, math.cos(a) * q)); uv.append((a * r, y))
    for i in range(len(A) - 1):
        for j in range(3):
            a, b = i * 4 + j, (i + 1) * 4 + j; f.append((a, b, b + 1, a + 1))
    return make(v, f, m, uvs=uv)


def arc_frame(r, a0, a1, y0, y1, m, w=0.007):
    n = 5; P = [(a0 + (a1 - a0) * i / n, y0) for i in range(n + 1)] + [(a1 - (a1 - a0) * i / n, y1) for i in range(n + 1)]
    return tube([(math.sin(a) * r, y, math.cos(a) * r) for a, y in P], w, m, n=4, closed=True)


# ---------------------------------------------------------------- fin d'une pièce : ombres de contact, réunion
def finish(name, floor=True, far=None, reach=0.3):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = name; parts.clear(); me = o.data
    # triangles tout de suite : les ombres se calculent sur la forme finale
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-9], context='FACES'); bm.to_mesh(me); bm.free()
    ao = me.color_attributes.new('ombre', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ao; g = None
    if floor:
        g = bpy.data.objects.new('sol', bpy.data.meshes.new('sol')); g.data.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)]); sc.collection.objects.link(g)
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = reach; sc.cycles.samples = 48; sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO')
    n = len(me.vertices); a = np.empty(n * 4, 'f'); t = np.empty(n * 4, 'f'); me.color_attributes['ombre'].data.foreach_get('color', a); me.color_attributes['teinte'].data.foreach_get('color', t)
    a = a.reshape(n, 4); t = t.reshape(n, 4); k = np.clip(a[:, :1] * 1.15, 0.1, 1) ** 0.65; low = np.zeros(n, 'f')  # le tapis reste uni, la laque et les grands panneaux gardent leur couleur
    for p in me.polygons:
        low[list(p.vertices)] = {'feutre': 1.0, 'laque': 0.6}.get(me.materials[p.material_index].name, 0)
    k = np.maximum(k, low[:, None]); a[:, :3] = k * t[:, :3]; a[:, 3] = 1; me.color_attributes['ombre'].data.foreach_set('color', a.ravel())
    me.color_attributes.remove(me.color_attributes['teinte']); me.color_attributes.active_color = me.color_attributes['ombre']; me.color_attributes.render_color_index = 0
    if g: bpy.data.objects.remove(g)
    base = me.copy()
    w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 90; bpy.ops.object.modifier_apply(modifier='n')  # les grandes faces restent planes, l'arrondi se joue sur les bords
    o.hide_render = True; info = f'{len(me.polygons)}'
    if far:
        q = o.copy(); q.data = base; q.name = q.data.name = name + '_loin'; sc.collection.objects.link(q)
        bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active = q; d = q.modifiers.new('d', 'DECIMATE'); d.ratio = far; bpy.ops.object.modifier_apply(modifier='d'); info += f' / loin {len(q.data.polygons)}'
    print('##', name, 'triangles', info, 'matières', [m.name for m in me.materials], flush=True)


prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL'):
    try:
        prefs.compute_device_type = kind; prefs.get_devices()
    except TypeError:
        continue
    if any(d.type == kind for d in prefs.devices):
        for d in prefs.devices: d.use = d.type == kind
        sc.cycles.device = 'GPU'; break

# ---------------------------------------------------------------- tables de jeu. Tapis à 0,935 m : les cartes du jeu s'y posent
APRON = [(0.02, 0.905), (0.118, 0.9), (0.142, 0.888), (0.146, 0.872), (0.138, 0.856), (0.12, 0.848), (0.116, 0.795), (0.122, 0.782), (0.134, 0.772), (0.134, 0.752), (0.1, 0.742), (0.0, 0.742)][::-1]
ROLL = circle(1, 14); ROLL = [(0.076 + x * 0.072, 0.932 + y * 0.044) for x, y in ROLL]
CHIPS = [(0.55, 0.02, 0.05), (0.03, 0.09, 0.42), (0.02, 0.3, 0.1), (0.03, 0.03, 0.035), (0.62, 0.55, 0.42)]
def piping(path, closed): sweep([(0.012 + x, 0.944 + y) for x, y in circle(0.006, 5)], path, 'laiton', closed=closed, ring=True, caps=not closed)
def rack(z, n=9, xf=None):  # râtelier à jetons du croupier
    w = n * 0.046 + 0.03; box(w, 0.02, 0.15, (0, 0.944, z), 'noir', 0.005)
    for k in range(n):
        lathe([(0, -0.07), (0.019, -0.07), (0.0195, -0.066), (0.0195, 0.066), (0.019, 0.07), (0, 0.07)], 'jeton', 10, xf=T(((k - (n - 1) / 2) * 0.046, 0.956, z)) @ rx(PI / 2), tint=CHIPS[k % 5])
        for q in (-0.035, 0.0, 0.035): lathe([(0.0197, -0.003), (0.0199, 0), (0.0197, 0.003)], 'jeton', 10, xf=T(((k - (n - 1) / 2) * 0.046, 0.956, z + q)) @ rx(PI / 2), tint=(0.8, 0.77, 0.7))
def foot(x, z, s=1.0):
    lathe([(0.43 * s, 0), (0.43 * s, 0.03), (0.415 * s, 0.045), (0.36 * s, 0.05)], 'laiton', 36, xf=T((x, 0, z)))
    lathe([(0.37 * s, 0.045), (0.375 * s, 0.07), (0.35 * s, 0.095), (0.26 * s, 0.115), (0.17 * s, 0.16), (0.128 * s, 0.24), (0.115 * s, 0.33), (0.125 * s, 0.42), (0.16 * s, 0.5), (0.168 * s, 0.53), (0.15 * s, 0.555), (0.135 * s, 0.58), (0.15 * s, 0.63), (0.21 * s, 0.69), (0.3 * s, 0.725), (0.32 * s, 0.745)], 'acajou', 28, xf=T((x, 0, z)))
    lathe([(0.166 * s, 0.517), (0.178 * s, 0.522), (0.178 * s, 0.538), (0.166 * s, 0.543)], 'laiton', 28, xf=T((x, 0, z)))

R, F = 1.24, 0.1; cx = math.sqrt((R - F) ** 2 - F * F); ph = math.atan2(F, cx)
right = [(cx + math.cos(a) * F, F + math.sin(a) * F) for a in np.linspace(-PI / 2, ph, 6)]
arc = [(math.cos(a) * R, math.sin(a) * R) for a in np.linspace(ph, PI - ph, 41)][1:-1]
D = right + arc + [(-x, z) for x, z in reversed(right)]
slab(offset(D, 0.03), 0.935, 'feutre'); sweep(APRON, D, 'acajou'); slab(D, 0.742, 'acajou', up=False)
sweep([(0.147 + x, 0.872 + y) for x, y in circle(0.0055, 5)], D, 'laiton', ring=True)
lean = right[2:] + arc + [(-x, z) for x, z in reversed(right[2:])]
sweep(ROLL, lean, 'cuir', closed=False, ring=True, caps=True); piping(lean, False)
for k in (0, len(lean) - 1): lathe([(0.0, -0.044), (0.03, -0.038), (0.05, -0.02), (0.056, 0), (0.05, 0.02), (0.03, 0.038), (0, 0.044)], 'cuir', 12, xf=T((offset(D, 0.076)[2 if k == 0 else len(D) - 3][0], 0.932, offset(D, 0.076)[2][1])))
box(2 * cx - 0.1, 0.05, 0.1, (0, 0.925, -0.06), 'acajou', 0.014, 3); rack(0.09); foot(0, 0.52)
finish('table_demi', far=0.3)

E = [(math.cos(a) * 1.44, math.sin(a) * 0.88) for a in np.linspace(0, TAU, 57)[:-1]]
slab(offset(E, 0.03), 0.935, 'feutre'); sweep(APRON, E, 'acajou'); slab(E, 0.742, 'acajou', up=False); sweep([(0.147 + x, 0.872 + y) for x, y in circle(0.0055, 5)], E, 'laiton', ring=True)
sweep(ROLL, E, 'cuir', ring=True); piping(E, True); rack(0.71, 8); foot(-0.62, 0, 0.82); foot(0.62, 0, 0.82)
finish('table_ovale', far=0.3)

def rrect(w, d, r, n=5): return [(sx * (w - r) + math.cos(a) * r, sz * (d - r) + math.sin(a) * r) for sx, sz, q in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in np.linspace(q * PI / 2, (q + 1) * PI / 2, n)]
Q = [(x - 0.085, z) for x, z in rrect(1.775, 0.7, 0.16)]
slab(offset(Q, 0.03), 0.93, 'feutre'); sweep(APRON, Q, 'acajou'); slab(Q, 0.742, 'acajou', up=False); sweep([(0.147 + x, 0.872 + y) for x, y in circle(0.0055, 5)], Q, 'laiton', ring=True)
sweep(ROLL, Q, 'cuir', ring=True); piping(Q, True)
W = T((-1.2, 0, 0))  # cuvette du cylindre ; le disque des numéros tourne à 1,115 m, dessiné par le jeu
lathe([(0.55, 0.93), (0.585, 0.95), (0.6, 0.99), (0.6, 1.08), (0.612, 1.095), (0.615, 1.125), (0.603, 1.15), (0.58, 1.158), (0.556, 1.15), (0.535, 1.125), (0.52, 1.108)], 'acajou', 56, xf=W)
lathe([(0.601, 1.0), (0.607, 1.004), (0.607, 1.016), (0.601, 1.02)], 'laiton', 56, xf=W)
for k in range(8): box(0.05, 0.012, 0.018, (0, 0, 0), 'laiton', 0.004, 1, rot=W @ ry(k * PI / 4) @ T((0, 1.137, 0.548)) @ rx(0.75) @ ry(0 if k % 2 else PI / 2))
lathe([(0.105, 1.116), (0.1, 1.128), (0.06, 1.14), (0.028, 1.155), (0.018, 1.185), (0.03, 1.2), (0.032, 1.215), (0.018, 1.232), (0.012, 1.245), (0.018, 1.255), (0.012, 1.268), (0, 1.27)], 'laiton', 20, xf=W)
for k in range(4): tube([W @ ry(k * PI / 2 + 0.4) @ Vector((0, 1.205, 0.02)), W @ ry(k * PI / 2 + 0.4) @ Vector((0, 1.205, 0.075))], 0.006, 'laiton', 6)
for x in (-1.0, 1.0):
    box(0.62, 0.05, 1.08, (x, 0.025, 0), 'laiton', 0.012); box(0.56, 0.08, 1.02, (x, 0.09, 0), 'acajou', 0.02, 3); box(0.44, 0.6, 0.9, (x, 0.43, 0), 'acajou', 0.014); box(0.54, 0.05, 1.0, (x, 0.722, 0), 'acajou', 0.016, 3)
    for s in (-1, 1):
        box(0.3, 0.42, 0.03, (x, 0.43, s * 0.45), 'acajou', 0.014); sweep([(a, b) for a, b in circle(0.006, 4)], rrect(0.168, 0.228, 0.02, 3), 'laiton', ring=True, xf=T((x, 0.43, s * 0.4535)) @ rx(PI / 2))
finish('table_roulette', far=0.3)

# sabot à cartes : bloc incliné, bouche de laiton, carte qui dépasse
s = [(-0.15, 0), (0.14, 0), (0.15, 0.035), (0.05, 0.115), (-0.13, 0.13), (-0.15, 0.12)]
make([(z * 0 + x, y, zz) for zz in (-0.075, 0.075) for x, y in s for z in (0,)], [tuple(range(6)), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], 'noir', bevel=0.008, seg=2)
box(0.1, 0.004, 0.12, (0.102, 0.079, 0), 'laiton', 0.0015, 1, rot=rz(-0.675)); box(0.09, 0.003, 0.1, (0.135, 0.05, 0), 'jeton', 0, rot=rz(-0.675), tint=(0.8, 0.77, 0.7))
finish('sabot', floor=False)

# ---------------------------------------------------------------- borne Fruit Royal. Écran 0,75 x 0,45 à (1,60 ; 0,155), enseigne 0,74 x 0,20 à (2,03 ; 0,127) : dessinés par le jeu
def soft(p, n=2):
    for _ in range(n):
        p = [q for i in range(len(p)) for a, b in [(p[i], p[(i + 1) % len(p)])] for q in ((a[0] * 0.8 + b[0] * 0.2, a[1] * 0.8 + b[1] * 0.2), (a[0] * 0.2 + b[0] * 0.8, a[1] * 0.2 + b[1] * 0.8))]
    return p
side = soft([(-0.36, 0.02), (0.31, 0.02), (0.35, 0.1), (0.352, 0.7), (0.47, 0.79), (0.485, 0.85), (0.24, 0.965), (0.2, 1.1), (0.188, 1.6), (0.18, 2.14), (0.08, 2.3), (-0.16, 2.32), (-0.36, 2.22)])
for sx in (-1, 1):
    n = len(side); make([(sx * 0.421 + dx, y, z) for dx in (-0.021, 0.021) for z, y in side], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], 'laque', bevel=0.009, seg=2)
    front = [(z, y) for z, y in side if z > 0.06 and y > 0.05]; tube([(sx * 0.421, y + 0.001, z + 0.002) for z, y in front], 0.0065, 'laiton', 5)
box(0.8, 0.07, 0.6, (0, 0.045, -0.04), 'noir', 0.004); box(0.8, 0.74, 0.66, (0, 0.44, -0.01), 'laque', 0.006); box(0.8, 1.45, 0.44, (0, 1.5, -0.13), 'laque', 0.006)
prism = [(0.17, 0.78), (0.315, 0.74), (0.455, 0.792), (0.462, 0.815), (0.17, 0.932)]
make([(x, y, z) for x in (-0.4, 0.4) for z, y in prism], [tuple(range(5)), tuple(range(5, 10))] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], 'laque', bevel=0.006)
SLOPE = T((0, 0.878, 0.312)) @ rx(0.38); box(0.76, 0.014, 0.25, (0, 0, 0), 'noir', 0.005, 2, rot=SLOPE)
box(0.8, 0.5, 0.05, (0, 1.6, 0.105), 'noir', 0.004)
def frame(w, h, at, prof, m): sweep(prof, rrect(w / 2, h / 2, 0.012, 3), m, xf=T(at) @ rx(PI / 2) )
# cadre : profil arrondi, et un jonc de laiton autour de l'image
VIEW = [(0.0, -0.012), (0.0, 0.0), (0.004, 0.014), (0.012, 0.022), (0.022, 0.024), (0.026, 0.02), (0.027, -0.03)][::-1]
for w, h, y, z in ((0.745, 0.445, 1.6, 0.158), (0.735, 0.195, 2.03, 0.13)):
    frame(w, h, (0, y, z), VIEW, 'noir'); sweep([(0.002 + a, 0.006 + b) for a, b in circle(0.004, 5)], rrect(w / 2, h / 2, 0.012, 3), 'laiton', ring=True, xf=T((0, y, z)) @ rx(PI / 2))
box(0.8, 0.3, 0.05, (0, 2.04, 0.08), 'noir', 0.004); box(0.8, 0.022, 0.03, (0, 1.875, 0.14), 'laiton', 0.006); box(0.8, 0.09, 0.26, (0, 2.235, 0.0), 'laque', 0.03, 3); box(0.8, 0.012, 0.02, (0, 2.182, 0.125), 'laiton', 0.004)
# repose-poignets de cuir
tube([(-0.392, 0.815, 0.468), (-0.38, 0.815, 0.47), (0.38, 0.815, 0.47), (0.392, 0.815, 0.468)], 0.026, 'cuir', 12)
# façade du socle : panneau sombre bordé de laiton, repose-pieds
box(0.64, 0.46, 0.014, (0, 0.41, 0.325), 'noir', 0.005); sweep(circle(0.006, 4), rrect(0.325, 0.235, 0.02, 3), 'laiton', ring=True, xf=T((0, 0.41, 0.333)) @ rx(PI / 2))
tube([(-0.4, 0.115, 0.375), (0.4, 0.115, 0.375)], 0.014, 'laiton', 8)
finish('borne', far=0.28)
# détails vus de près : boutons, lecteur de billets, haut-parleurs, serrure
def on(x, z, y=0.007): return SLOPE @ T((x, y, z))
for k in range(5):
    x = -0.31 + k * 0.098; sweep([(0.0, 0), (0.0, 0.007), (0.003, 0.009), (0.007, 0.008), (0.009, 0)][::-1], rrect(0.036, 0.023, 0.007, 3), 'chrome', xf=on(x, 0.01)); box(0.07, 0.016, 0.044, (0, 0, 0), 'touche', 0.006, 2, rot=on(x, 0.01, 0.012))
lathe([(0.078, 0), (0.077, 0.01), (0.071, 0.015), (0.063, 0.013), (0.06, 0.004)], 'chrome', 32, xf=on(0.27, 0.0)); lathe([(0.059, 0.002), (0.058, 0.016), (0.052, 0.022), (0.03, 0.025), (0, 0.026)], 'lancer', 28, xf=on(0.27, 0.0))
box(0.19, 0.075, 0.02, (0.23, 0.715, 0.335), 'chrome', 0.008, 2); box(0.13, 0.012, 0.008, (0.23, 0.715, 0.346), 'noir', 0.002, 1); box(0.12, 0.004, 0.004, (0.23, 0.735, 0.346), 'touche', 0.001, 1)
for sx in (-1, 1):
    for k in range(6): box(0.2, 0.009, 0.01, (sx * 0.18, 0.3 + k * 0.021, 0.334), 'chrome', 0.003, 1)
lathe([(0.016, 0), (0.016, 0.006), (0.012, 0.009), (0, 0.009)], 'chrome', 14, xf=T((0, 0.56, 0.332)) @ rx(PI / 2)); box(0.2, 0.05, 0.006, (0, 0.49, 0.334), 'laiton', 0.002, 1)
finish('borne_detail', floor=False)

# ---------------------------------------------------------------- bar rond : comptoir à panneaux, dalle de marbre, boudin de cuir, repose-pieds
N = 14; bay = TAU / N
lathe([(2.6, 0.1), (2.58, 0.14), (2.58, 0.955), (2.592, 0.965), (2.6, 0.985), (2.625, 1.01), (2.655, 1.03), (2.665, 1.055), (2.665, 1.085)], 'acajou', 84)
lathe([(2.67, 0), (2.67, 0.1), (2.655, 0.12), (2.61, 0.128), (2.575, 0.13)], 'marbre', 84); lathe([(2.02, 1.09), (2.02, 0)], 'acajou', 56)
for k in range(N):
    a = k * bay; half = 0.085 / 2.58; arc_panel(2.58, a + half + 0.03, a + bay - half - 0.03, 0.2, 0.9, 'acajou'); arc_frame(2.585, a + half + 0.018, a + bay - half - 0.018, 0.17, 0.93, 'laiton', 0.006)
    M = ry(a); box(0.15, 0.82, 0.05, (0, 0, 0), 'acajou', 0.01, 2, rot=M @ T((0, 0.545, 2.6)))
    for x in (-0.04, 0, 0.04): tube([M @ Vector((x, 0.22, 2.624)), M @ Vector((x, 0.86, 2.624))], 0.012, 'acajou', 6)  # cannelures en relief
    box(0.17, 0.035, 0.065, (0, 0, 0), 'laiton', 0.01, 2, rot=M @ T((0, 0.925, 2.6))); box(0.17, 0.05, 0.065, (0, 0, 0), 'acajou', 0.01, 2, rot=M @ T((0, 0.165, 2.6)))
    tube([M @ Vector((0, 0.24, 2.6)), M @ Vector((0, 0.24, 2.92))], 0.014, 'laiton', 8); lathe([(0.04, 0), (0.04, 0.01), (0.025, 0.018), (0.014, 0.022)], 'laiton', 14, xf=M @ T((0, 0.24, 2.624)) @ rx(PI / 2))
    lathe([(0, -0.036), (0.025, -0.026), (0.036, 0), (0.025, 0.026), (0, 0.036)], 'laiton', 12, xf=M @ T((0, 0.24, 2.92)))
tube([(math.sin(a) * 2.92, 0.24, math.cos(a) * 2.92) for a in np.linspace(0, TAU, 85)[:-1]], 0.024, 'laiton', 8, closed=True)
lathe([(1.95, 1.085), (1.94, 1.095), (1.94, 1.135), (1.947, 1.15), (1.96, 1.158), (1.98, 1.16), (2.35, 1.16), (2.73, 1.16)][::-1], 'marbre', 84); lathe([(2.6, 1.085), (2.78, 1.085), (2.8, 1.1)], 'acajou', 84); lathe([(2.6, 1.0851), (1.95, 1.0851)][::-1], 'acajou', 56)
ring = [(math.sin(a) * 2.79, math.cos(a) * 2.79) for a in np.linspace(0, TAU, 85)[:-1]]
sweep([(x * 0.07, 1.138 + y * 0.042) for x, y in circle(1, 14)], ring, 'cuir', ring=True); tube([(math.sin(a) * 2.727, 1.162, math.cos(a) * 2.727) for a in np.linspace(0, TAU, 85)[:-1]], 0.007, 'laiton', 5, closed=True)
# meuble central, sous les bouteilles
lathe([(1.12, 0), (1.12, 0.08), (1.1, 0.1), (1.08, 0.11), (1.08, 0.9), (1.1, 0.92), (1.12, 0.95), (1.14, 0.975), (1.14, 0.995)], 'acajou', 60); lathe([(1.12, 0.995), (1.165, 0.998), (1.175, 1.01), (1.175, 1.03), (1.165, 1.043), (1.15, 1.046), (0.6, 1.046)], 'marbre', 60)
for k in range(10): arc_panel(1.08, k * TAU / 10 + 0.05, (k + 1) * TAU / 10 - 0.05, 0.17, 0.85, 'acajou', seg=4); lathe([(0, -0.012), (0.012, 0), (0, 0.012)], 'laiton', 8, xf=ry(k * TAU / 10 + 0.12) @ T((0, 0.5, 1.112)))
finish('bar', far=0.4)

# pupitre du chef de table
lathe([(0.68, 0), (0.68, 0.07), (0.66, 0.095), (0.62, 0.105), (0.6, 0.12), (0.6, 0.88), (0.612, 0.9), (0.64, 0.935), (0.66, 0.96), (0.67, 0.985), (0.67, 1.02)], 'acajou', 48); lathe([(0.65, 1.02), (0.72, 1.023), (0.735, 1.035), (0.735, 1.055), (0.72, 1.072), (0.7, 1.075), (0, 1.075)], 'marbre', 48)
for k in range(8): arc_panel(0.6, k * TAU / 8 + 0.07, (k + 1) * TAU / 8 - 0.07, 0.19, 0.82, 'acajou', up=0.016, d=0.03, seg=3); arc_frame(0.603, k * TAU / 8 + 0.045, (k + 1) * TAU / 8 - 0.045, 0.165, 0.845, 'laiton', 0.005)
finish('pupitre', far=0.5)

for o in bpy.data.objects: o.select_set(True)
f = os.path.join(ROOT, 'models', 'salle.glb')
bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_draco_position_quantization=14, export_draco_normal_quantization=9, export_draco_texcoord_quantization=12, export_draco_color_quantization=8, export_animations=False)
print('##', os.path.getsize(f) // 1024, 'Ko')
