"""Les douze pilotes de Cyber Kart GP, lus par kart.py. Un pilote = un corps assis (combinaison, bras « brasG » et « brasD » qui tournent
autour de l'épaule : il les lève sur le podium) et une tête qui tourne autour de (0.02, 0, 1.08).
fondre(fn, couleur) réunit les boules et tuyaux de fn en une seule peau lisse, comme de la pâte à modeler : plus de morceaux qui se croisent."""
import atelier as A
from atelier import *
from atelier import _cur
PAL.update(
    peau=('satin', '#f0b98e'), peauc=('satin', '#ffd4b4'), peaub=('satin', '#7d4a30'), peauv=('satin', '#f3cbb2'), joue=('satin', '#f08f80'), joueb=('satin', '#a8553c'), levre=('satin', '#c2414f'), levrer=('satin', '#e0245e'), dent=('lisse', '#ffffff'),
    chatain=('satin', '#5a2f1a'), marin_=('satin', '#1d2f7d'), gris_=('satin', '#dfe2ea'), barbe=('satin', '#3a1d14'), fuchsia=('satin', '#ff3fa4'),
    toile=('sombre', '#20263d'), blancm=('sombre', '#f4f5f8'), rougem=('sombre', '#e0322d'), jaunem=('sombre', '#ffc628'), noirm=('sombre', '#1b1c24'), marron=('sombre', '#6b3f22'), rosem=('sombre', '#ff9fbd'), kaki=('sombre', '#7d7a3a'),
    lime=('satin', '#b8d433'), limef=('satin', '#6f9226'), limec=('satin', '#f4efb0'), corne=('satin', '#f08a2c'), vert=('satin', '#43c450'), vertf=('satin', '#2a8f3c'), vertc=('satin', '#dff2a0'), alien=('satin', '#8ff0b4'), alienf=('satin', '#4cc78a'),
    roux=('satin', '#f5761f'), rouxf=('satin', '#b94a10'), creme=('satin', '#fff3e2'), pelage=('satin', '#f6f4f0'), pelagen=('satin', '#1d1c22'), bambou=('satin', '#8cc63f'), metal=('chrome', '#c9d2e0'), metalf=('chrome', '#6b7488'), vitre=('verre', '#ffffff'),
    iris_c=('lisse', '#3a7be0'), iris_m=('lisse', '#6b3a1c'), iris_o=('lisse', '#e8891a'), iris_r=('lisse', '#9b3fe0'), lunette=('lisse', '#1a2b52'))

def fondre(fn, col, vox=0.022, doux=8, tri=1500):
    """fn() pose des morceaux ; on les réunit en une peau lisse"""
    g = {k: _cur[k] for k in ('v', 'f', 'fm', 'ft', 'fp', 'fs', 'xf')}; _cur.update(v=[], f=[], fm=[], ft=[], fp=[], fs=[], xf=Matrix()); fn(); v, f = _cur['v'], _cur['f']; _cur.update(g)
    me = bpy.data.meshes.new('s'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('s', me); A.sc.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; m = o.modifiers.new('l', 'SMOOTH'); m.factor = 0.5; m.iterations = doux
    dg = bpy.context.evaluated_depsgraph_get(); n = len(o.evaluated_get(dg).data.polygons) * 2; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tri / max(n, 1)); m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); e = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); V = [tuple(p.co) for p in e.vertices]; F = [tuple(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o); bpy.data.meshes.remove(e); make(V, F, col, angle=180)

C = lambda x, y, z: (0.02 + x, y, 1.08 + z)      # dans la tête
def tete(): part('tete', (0.02, 0, 1.08))
def boules(L): [ball(b[3], b[:3], 'blancm', b[4] if len(b) > 4 else (1, 1, 1), 16) for b in L]
def bt(L): boules([(*C(*b[:3]), *b[3:]) for b in L])

def corps_pilote(haut, bande=None, manche=None, gant='blancm', jambe='toile', botte='noirm', ventre=0, carrure=1.0, col='noirm', g=1.0, signe=None):
    """combinaison : torse, bas, bottes, bras articulés et gants"""
    w = carrure
    fondre(lambda: boules([(-0.02, 0, 0.3, 0.25, (1, 1.05 * w, 0.9)), (0.02 + ventre * 0.3, 0, 0.45, 0.25 + ventre, (1, 1.05, 1)), (0.0, 0, 0.62, 0.235, (0.95, 1.2 * w, 0.95)), (0, 0, 0.8, 0.13)]), haut, 0.022, 10, 1500)
    ring(0.15, 0.045, (0.01, 0, 0.83), col, 24, 8, R(0.12, 'Y'), 1.1)
    if bande:   # bande verticale, ceinture, écusson
        coque_ = [(0.232 + ventre * 0.9 - 0.0, 0.34), (0.262 + ventre * 1.25, 0.46), (0.232 + ventre * 0.9, 0.6), (0.165, 0.73)]
        for s in (-1, 1): tube([(x - 0.012, s * 0.075, z) for x, z in coque_], 0.022, bande, 8)
        tube([(x + 0.008, 0, z) for x, z in coque_], 0.011, 'metal', 6)
    if signe: cyl(0.06, 0.06, 0.02, (0.2, 0.135 * w, 0.62), 'blancm', 18, R(0.42, 'Z') @ R(PI / 2 - 0.25, 'Y'), 0.006); ball(0.034, (0.222, 0.143 * w, 0.625), signe, (0.5, 1, 1), 10)
    for s in (-1, 1):
        fondre(lambda: tube([(-0.02, s * 0.13, 0.24), (0.2, s * 0.17, 0.3), (0.42, s * 0.2, 0.31), (0.58, s * 0.2, 0.17)], [0.135, 0.14, 0.12, 0.095], 'noirm', 14), jambe, 0.024, 6, 420)
        fondre(lambda: (tube([(0.5, s * 0.2, 0.25), (0.6, s * 0.2, 0.13), (0.62, s * 0.2, 0.06)], [0.11, 0.1, 0.1], 'noirm', 12), ball(0.11, (0.7, s * 0.2, 0.06), 'noirm', (1.35, 0.95, 0.8))), botte, 0.022, 5, 380)
    for s, nom in ((1, 'brasG'), (-1, 'brasD')):
        part(nom, (0, s * 0.27 * w, 0.68)); m = manche or haut; y = 0.27 * w
        fondre(lambda: (ball(0.125 * g, (0.0, s * y, 0.67), 'noirm'), tube([(0, s * (y + 0.02), 0.66), (0.12, s * (y + 0.1), 0.56), (0.28, s * (y + 0.1), 0.52), (0.46, s * 0.27, 0.57), (0.52, s * 0.25, 0.585)], [0.105 * g, 0.1 * g, 0.095 * g, 0.082 * g, 0.08 * g], 'noirm', 14)), m, 0.02, 6, 760)
        if bande: tube([(-0.02, s * (y + 0.085), 0.765), (0.1, s * (y + 0.16), 0.64), (0.24, s * (y + 0.175), 0.58), (0.4, s * (y + 0.12), 0.6)], 0.02, bande, 8)
        q = Vector((0.5, s * 0.255, 0.585)); ring(0.078 * g, 0.026, q, col, 20, 8, R(PI / 2, 'Y'), 1.2)
        fondre(lambda: (ball(0.085 * g, (0.585, s * 0.235, 0.6), 'noirm', (1.1, 0.95, 1.05)), [tube([(0.6, s * (0.19 + i * 0.045), 0.65), (0.675, s * (0.185 + i * 0.045), 0.655), (0.705, s * (0.185 + i * 0.045), 0.6), (0.675, s * (0.185 + i * 0.045), 0.555)], [0.033 * g, 0.034 * g, 0.032 * g, 0.027 * g], 'noirm', 8) for i in range(3)], tube([(0.58, s * 0.18, 0.63), (0.62, s * 0.14, 0.655), (0.665, s * 0.135, 0.64)], [0.035 * g, 0.033 * g, 0.026 * g], 'noirm', 8)), gant, 0.014, 4, 620)
    corps()

def oeil(x, y, z, r, iris, vers=0.0, paupiere=None, haut=1.22, ferme=0.30, cils=False, regard=0.0):
    """grand œil ovale ; vers = regard de côté (+ = dehors), paupiere = couleur de la paupière"""
    s = 1 if y > 0 else -1; d = Vector((1, s * vers, regard)).normalized(); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); c = Vector(C(x, y, z)); E = Matrix.Diagonal((1, 1, haut, 1))
    ball(r, c, 'oeil', (0.8, 1, haut), 22)
    for a, k, col in ((0.66, 0.004, iris), (0.4, 0.02, 'pupille')): lathe([(math.sin(t * a) * r * (1 + k), math.cos(t * a) * r * (1 + k)) for t in (1.0, 0.8, 0.6, 0.4, 0.2, 0)], col, c, 20, Matrix.Diagonal((0.8, 1, haut, 1)) @ q, 90)
    for a, b, k in ((0.3, 0.34, 0.2), (-0.26, -0.3, 0.1)): u = (d + Vector((0, a * -0.9, b * 0.9))).normalized(); ball(r * k, c + Vector((u.x * r * 0.84, u.y * r * 1.02, u.z * r * haut * 1.02)), 'dent', (0.5, 1, 1), 10)
    if paupiere: ball(r * 1.07, c, paupiere, (0.86, 1.02, haut * 1.0), 20, R(-0.35 - 0.0, 'Y'), ferme, 1)
    if cils: tube([c + Vector((r * 0.62, -s * r * 0.75, r * haut * 0.55)), c + Vector((r * 0.82, 0, r * haut * 0.84)), c + Vector((r * 0.5, s * r * 0.98, r * haut * 0.62)), c + Vector((r * 0.45, s * r * 1.35, r * haut * 0.86))], [0.008, 0.016, 0.018, 0.004], 'noirm', 8)
def sourcil(x, y, z, L, col, pente=0.0, e=0.024, arc=0.03):
    s = 1 if y > 0 else -1; tube([C(x + 0.02, y - s * L, z - pente), C(x + 0.03, y, z + arc), C(x - 0.05, y + s * L, z + pente)], [e * 0.75, e, e * 0.35], col, 8)
def sourire(x, z, w, ouvert=0.0, col='bouche', courbe=0.05, prof=0.35, e=0.012):
    """bouche : trait, ou grande bouche ouverte avec dents et langue"""
    P = [(x - prof * (t * w) ** 2 / w, t * w, z + courbe * t * t) for t in [-1 + i / 6 for i in range(13)]]
    if ouvert:
        n = len(P); haut_ = [C(a + 0.012, b, c) for a, b, c in P]; bas = [C(a + 0.004, b * 0.94, c - ouvert * (1 - (i / (n - 1) * 2 - 1) ** 2) ** 0.6) for i, (a, b, c) in enumerate(P)]; back = [C(a - 0.08, b * 0.9, c - ouvert * 0.4) for a, b, c in P]
        make(haut_ + bas + back, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)] + [(i + 1, i, 2 * n + i, 2 * n + i + 1) for i in range(n - 1)] + [(n + i, n + i + 1, 2 * n + i + 1, 2 * n + i) for i in range(n - 1)], 'bouche', angle=180)
        k = 9; D = P[2:-2]; make([C(a + 0.02, b, c - 0.002) for a, b, c in D] + [C(a + 0.016, b, c - ouvert * 0.3) for a, b, c in D], [(i, i + 1, len(D) + i + 1, len(D) + i) for i in range(len(D) - 1)], 'dent', angle=180); ball(w * 0.42, C(x - 0.005, 0, z - ouvert * 0.78), 'langue', (0.5, 1, 0.42), 12); tube(haut_, e * 0.8, col, 6); tube(bas, e * 0.9, col, 6)
    else: tube([C(a + 0.008, b, c) for a, b, c in P], [e * (0.5 + 0.5 * (1 - abs(i / 6 - 1))) for i in range(13)], col, 8)
def meches(L, col, tri=1500, vox=0.018, doux=3): fondre(lambda: [tube([C(*p) for p in P], r, 'noirm', 10) for P, r in L], col, vox, doux, tri)
def lunettes_course(z=0.2, x=0.0, incl=0.35, r=0.43, verre='lunette', cadre='noirm', sangle='marron'):
    """lunettes de pilote relevées sur le front"""
    with pose(T(C(x, 0, z)) @ R(-incl, 'Y')):
        ring(r, 0.03, (0, 0, 0), sangle, 36, 8, None, 1.6)
        for s in (-1, 1):
            with pose(R(s * 0.38, 'Z') @ T((r + 0.005, 0, 0)) @ R(PI / 2, 'Y')): lathe([(0.1, -0.03), (0.125, -0.01), (0.125, 0.03), (0.105, 0.05), (0.095, 0.035)], 'metal', seg=22); ball(0.1, (0, 0, 0.015), verre, (1, 1, 0.42), 18)
def crane(joues=0.2, menton=0.16, peau='peau', nez=0.05, large=1.0, oreilles=True):
    def f(): bt([(-0.03, 0, 0.06, 0.4, (1.0, 0.98 * large, 1.0)), (0.1, 0.15, -0.14, joues), (0.1, -0.15, -0.14, joues), (0.16, 0, -0.24, menton, (1, 1.15, 0.8)), (0.1, 0, -0.05, 0.3, (1, 1.1, 1))])
    fondre(f, peau, 0.026, 10, 1700)
    if oreilles: [fondre(lambda: (ball(0.09, C(-0.04, s * 0.385, -0.03), 'noirm', (0.75, 0.5, 1.15)), ring(0.065, 0.022, C(-0.03, s * 0.415, -0.02), 'noirm', 16, 6, R(PI / 2, 'X') @ R(s * 0.3, 'Y'))), peau, 0.014, 3, 260) for s in (-1, 1)]
    if nez: fondre(lambda: bt([(0.385, 0, -0.055, nez, (1, 1.1, 0.95)), (0.34, 0, 0.0, nez * 0.75)]), peau, 0.012, 4, 260)
def joues_(x, y, z, r, col='joue'): [ball(r, C(x, s * y, z), col, (0.35, 1, 0.72), 14, R(s * 0.45, 'Z')) for s in (-1, 1)]

def jordan():
    corps_pilote('rougem', 'blancm', None, 'blancm', 'toile', 'rougem', signe='jaunem'); tete(); crane(0.2, 0.17)
    for s in (-1, 1): oeil(0.27, s * 0.15, 0.03, 0.105, 'iris_m', 0.04); sourcil(0.345, s * 0.155, 0.19, 0.085, 'chatain', 0.02, 0.03)
    sourire(0.365, -0.165, 0.12, 0.085, 'levre', 0.045); joues_(0.31, 0.25, -0.12, 0.055)
    def f():
        bt([(-0.07, 0, 0.12, 0.4, (0.98, 1.04, 0.95))])
        for a, h, x in [(-1.0, 0.16, -0.02), (-0.5, 0.24, 0.05), (0.0, 0.3, 0.08), (0.5, 0.24, 0.05), (1.0, 0.16, -0.02), (-0.75, 0.2, -0.25), (0, 0.26, -0.25), (0.75, 0.2, -0.25)]: tube([C(x - 0.05, math.sin(a) * 0.3, 0.1 + math.cos(a) * 0.3), C(x + 0.02, math.sin(a) * 0.4, 0.1 + math.cos(a) * (0.36 + h * 0.3)), C(x - 0.12, math.sin(a) * 0.48, 0.1 + math.cos(a) * (0.36 + h))], [0.16, 0.12, 0.012], 'noirm', 10)
        for s in (-1, 1): tube([C(0.0, s * 0.38, 0.08), C(0.03, s * 0.385, -0.06)], [0.06, 0.02], 'noirm', 8)
        for y, h in ((-0.2, 0.1), (-0.05, 0.14), (0.12, 0.12), (0.26, 0.06)): tube([C(0.16, y, 0.38), C(0.33, y * 1.05, 0.33), C(0.385, y * 1.1 + 0.03, 0.33 - h)], [0.1, 0.07, 0.01], 'noirm', 8)
    fondre(f, 'chatain', 0.018, 3, 2400); lunettes_course(0.3, -0.04, 0.3, 0.415, 'iris_o', 'noirm', 'marron'); fin(portee=0.45)
def marine():
    corps_pilote('blancm', None, 'blancm', 'blancm', 'toile', 'blancm', carrure=0.9, col='marin_', g=0.9)
    for z, r in ((0.36, 0.262), (0.45, 0.262), (0.54, 0.25)): ring(r, 0.016, (0.01, 0, z), 'iris_c', 32, 6, Matrix.Diagonal((1, 1.03, 1, 1)), 1.6)
    fondre(lambda: (ring(0.2, 0.06, (0, 0, 0.8), 'noirm', 24, 8, R(0.2, 'Y')), tube([(0.17, 0, 0.74), (0.25, 0.04, 0.62), (0.27, 0.07, 0.5)], [0.05, 0.05, 0.02], 'noirm'), tube([(0.17, 0, 0.74), (0.25, -0.04, 0.62), (0.27, -0.09, 0.52)], [0.05, 0.05, 0.02], 'noirm')), 'rougem', 0.016, 3, 700)
    tete(); crane(0.19, 0.14, 'peauc', 0.036)
    for s in (-1, 1): oeil(0.27, s * 0.15, 0.02, 0.115, 'iris_c', 0.04, 'peauc', 1.28, 0.62, True); sourcil(0.335, s * 0.15, 0.2, 0.07, 'marin_', 0.0, 0.018); [ball(0.009, C(0.37, s * (0.11 + 0.035 * i), -0.085 - 0.018 * (i % 2)), 'joue', seg=6) for i in range(3)]
    sourire(0.37, -0.17, 0.075, 0, 'levre', 0.035, e=0.018); joues_(0.3, 0.24, -0.11, 0.055)
    def f():
        bt([(-0.09, 0, 0.1, 0.405, (1, 1.05, 0.98))])
        for s in (-1, 1): tube([C(0.16, s * 0.3, 0.26), C(0.17, s * 0.385, 0.05), C(0.1, s * 0.4, -0.18), C(0.16, s * 0.36, -0.34)], [0.1, 0.1, 0.085, 0.015], 'noirm')
        tube([C(0.18, 0.1, 0.38), C(0.34, -0.06, 0.26), C(0.33, -0.24, 0.16)], [0.1, 0.085, 0.02], 'noirm'); tube([C(0.18, 0.1, 0.38), C(0.33, 0.2, 0.25), C(0.28, 0.32, 0.12)], [0.09, 0.07, 0.02], 'noirm')
    fondre(f, 'marin_', 0.02, 4, 2000)
    fondre(lambda: tube([C(-0.4, 0, 0.16), C(-0.6, 0, 0.22), C(-0.76, 0.02, 0.0), C(-0.8, 0.05, -0.28), C(-0.72, 0.09, -0.52)], [0.09, 0.14, 0.16, 0.12, 0.015], 'noirm', 12), 'marin_', 0.022, 4, 700); ring(0.085, 0.035, C(-0.44, 0, 0.18), 'rougem', 20, 8, R(PI / 2 + 0.2, 'Y'))
    with pose(T(C(-0.02, 0.03, 0.36)) @ R(-0.16, 'Y') @ R(0.12, 'X')):   # casquette de capitaine
        lathe([(0.33, 0), (0.345, 0.03), (0.345, 0.1)], 'marin_', seg=32, bouts=False); ring(0.348, 0.014, (0, 0, 0.1), 'or_', 32, 6); lathe([(0.34, 0.1), (0.43, 0.17), (0.45, 0.22), (0.4, 0.27), (0.2, 0.285), (0, 0.285)], 'blancm', seg=32, angle=70); prism([(0.3, 0.0), (0.5, -0.05), (0.49, -0.025), (0.32, 0.04)], 0.4, 'lunette', bevel=0.02); ball(0.05, (0.35, 0, 0.1), 'or_', (0.4, 1, 1.1), 12)
    fin(portee=0.45)
def cybertype():
    corps_pilote('metalf', None, 'metal', 'noirm', 'noirm', 'metalf', carrure=1.18, g=1.12); cyl(0.085, 0.085, 0.03, (0.215, 0, 0.55), 'violet', 22, R(PI / 2, 'Y')); ring(0.11, 0.024, (0.235, 0, 0.55), 'metal', 28, 8, R(PI / 2, 'Y'))
    for s in (-1, 1): [lathe([(0.19 - i * 0.02, 0), (0.19 - i * 0.02, 0.03), (0.12, 0.12), (0, 0.15)], 'metal', (0, s * (0.33 + i * 0.03), 0.74 - i * 0.09), 22, R(-s * 0.75, 'X')) for i in range(2)]; ring(0.19, 0.012, (0, s * 0.33, 0.74), 'violet', 24, 6, R(-s * 0.75, 'X'))
    tete(); fondre(lambda: bt([(-0.03, 0, 0.07, 0.41), (0.1, 0.13, -0.14, 0.2), (0.1, -0.13, -0.14, 0.2), (0.2, 0, -0.23, 0.16, (1, 1.2, 0.8))]), 'metal', 0.022, 7, 2200)
    fondre(lambda: (tube([C(0.27, y, 0.05 - 0.9 * y * y) for y in (-0.3, -0.15, 0, 0.15, 0.3)], [0.09, 0.14, 0.15, 0.14, 0.09], 'noirm', 14)), 'visiere', 0.016, 5, 900)
    for s in (-1, 1): tube([C(0.415, s * 0.05, 0.035), C(0.4, s * 0.15, 0.065), C(0.36, s * 0.23, 0.07)], [0.034, 0.04, 0.012], 'violet', 10); lathe([(0.13, 0), (0.15, 0.02), (0.15, 0.06), (0.1, 0.1), (0, 0.1)], 'metalf', C(-0.02, s * 0.37, 0.02), 26, R(-s * PI / 2, 'X')); ring(0.095, 0.02, C(-0.02, s * 0.47, 0.02), 'violet', 26, 8, R(PI / 2, 'X')); tube([C(0.27, s * 0.2, -0.16), C(0.35, s * 0.1, -0.235), C(0.36, 0, -0.25)], 0.012, 'noirm', 6)
    [tube([C(0.33, y, -0.17), C(0.345, y, -0.225)], 0.012, 'noirm', 6) for y in (-0.06, -0.02, 0.02, 0.06)]
    for k in range(7): a = 0.62 - k * 0.3; h = 0.2 + 0.14 * math.sin((k + 1) / 8 * PI); prism([(-0.08, -0.05), (0.07, -0.05), (0.0, h * 0.75), (-0.13, h)], 0.06, 'violet' if k % 2 == 0 else 'metalf', C(math.sin(a) * 0.43 - 0.03, 0, 0.07 + math.cos(a) * 0.42), R(a, 'Y'), 0.014)
    fin(portee=0.45)
def leapfrog():
    corps_pilote('vert', None, 'vert', 'vertf', 'toile', 'rougem', 0.03); fondre(lambda: ball(0.24, (0.11, 0, 0.47), 'noirm', (0.72, 0.9, 1.15)), 'vertc', 0.02, 4, 500); tete()
    fondre(lambda: bt([(0.0, 0, -0.04, 0.42, (1.0, 1.28, 0.82)), (0.16, 0, -0.13, 0.33, (1, 1.3, 0.72)), (0.06, 0.25, 0.27, 0.19), (0.06, -0.25, 0.27, 0.19)]), 'vert', 0.026, 9, 2600); fondre(lambda: bt([(0.13, 0, -0.24, 0.34, (1.02, 1.2, 0.5))]), 'vertc', 0.024, 5, 700)
    for s in (-1, 1): oeil(0.13, s * 0.255, 0.3, 0.155, 'iris_o', -0.08, 'vertf', 1.05, 0.5); ball(0.014, C(0.472, s * 0.05, 0.02), 'vertf', seg=6); [ball(0.05 - i * 0.012, C(-0.15 - 0.065 * i, s * (0.28 + 0.045 * i), 0.19 - 0.05 * i), 'vertf', (1, 1, 0.5), 8) for i in range(3)]
    sourire(0.492, -0.13, 0.33, 0.11, 'vertf', 0.09, 0.4); joues_(0.35, 0.36, -0.07, 0.055)
    corps(); fondre(lambda: (ring(0.2, 0.075, (0, 0, 0.82), 'noirm', 26, 10), tube([(-0.16, 0.1, 0.84), (-0.42, 0.18, 0.88), (-0.66, 0.16, 0.78), (-0.84, 0.24, 0.84)], [0.05, 0.08, 0.07, 0.03], 'noirm'), tube([(-0.16, 0.06, 0.82), (-0.4, 0.06, 0.74), (-0.6, 0.0, 0.66)], [0.05, 0.07, 0.03], 'noirm')), 'rougem', 0.02, 4, 1000); fin(portee=0.45)
def nonnon():
    corps_pilote('pelagen', None, 'pelagen', 'pelagen', 'pelagen', 'pelagen', 0.07, 1.12, 'rougem', 1.15); fondre(lambda: ball(0.27, (0.12, 0, 0.45), 'noirm', (0.85, 0.95, 1.1)), 'pelage', 0.022, 5, 600); tete()
    fondre(lambda: bt([(-0.02, 0, 0.03, 0.43, (0.98, 1.1, 0.96)), (0.13, 0.21, -0.14, 0.24), (0.13, -0.21, -0.14, 0.24), (0.27, 0, -0.13, 0.19, (1, 1.1, 0.8))]), 'pelage', 0.026, 9, 2400)
    for s in (-1, 1): fondre(lambda: bt([(-0.05, s * 0.35, 0.37, 0.155, (0.6, 1, 1))]), 'pelagen', 0.02, 3, 400); ball(0.085, C(0.03, s * 0.355, 0.375), 'gris', (0.4, 1, 1), 14); fondre(lambda: tube([C(0.315, s * 0.13, 0.1), C(0.3, s * 0.2, 0.02), C(0.25, s * 0.26, -0.06)], [0.1, 0.125, 0.07], 'noirm', 12), 'pelagen', 0.018, 4, 500); oeil(0.345, s * 0.165, 0.065, 0.085, 'iris_m', -0.05, 'pelagen', 1.1, 0.35)
    fondre(lambda: bt([(0.455, 0, -0.07, 0.052, (0.8, 1.4, 0.85))]), 'pupille', 0.01, 3, 260); tube([C(0.47, 0, -0.11), C(0.455, 0, -0.16)], 0.01, 'bouche', 6); sourire(0.452, -0.18, 0.1, 0, 'bouche', 0.03, 0.5, 0.013)
    tube([C(0.44, -0.05, -0.185), C(0.5, -0.24, -0.21), C(0.5, -0.38, -0.2)], 0.022, 'bambou', 10); [tube([C(0.5, -0.33 - 0.02 * i, -0.2), C(0.52, -0.42, -0.12 - 0.1 * i), C(0.5, -0.52, -0.1 - 0.16 * i)], [0.01, 0.034, 0.004], 'vertf', 6) for i in (0, 1)]
    ring(0.425, 0.05, C(-0.03, 0, 0.23), 'rougem', 44, 10, R(-0.18, 'Y') @ Matrix.Diagonal((0.97, 1.07, 1, 1)), 1.3); fondre(lambda: (ball(0.08, C(-0.46, 0, 0.3), 'noirm'), [tube([C(-0.46, s * 0.03, 0.29), C(-0.62, s * 0.12, 0.2), C(-0.74, s * 0.16, -0.04)], [0.05, 0.075, 0.03], 'noirm') for s in (-1, 1)]), 'rougem', 0.018, 3, 600)
    cyl(0.06, 0.06, 0.02, C(0.37, 0, 0.3), 'blancm', 20, R(PI / 2 - 0.5, 'Y'), 0.004); fin(portee=0.45)
def runner():
    corps_pilote('marin_', 'jaunem', None, 'blancm', 'toile', 'rougem', signe='rougem', g=0.95); tete()
    fondre(lambda: (bt([(-0.03, 0, 0.04, 0.4, (1, 1.06, 0.96)), (0.08, 0.22, -0.1, 0.2), (0.08, -0.22, -0.1, 0.2)]), tube([C(0.16, 0, 0.0), C(0.38, 0, -0.07), C(0.54, 0, -0.1)], [0.25, 0.14, 0.06], 'noirm', 14)), 'roux', 0.024, 8, 2300)
    fondre(lambda: (tube([C(0.14, 0, -0.15), C(0.36, 0, -0.16), C(0.53, 0, -0.145)], [0.22, 0.13, 0.05], 'noirm', 14), [tube([C(0.08, s * 0.2, -0.16), C(0.0, s * 0.36, -0.15), C(-0.1, s * 0.5, -0.2)], [0.15, 0.1, 0.01], 'noirm') for s in (-1, 1)], [tube([C(0.08, s * 0.22, -0.1), C(0.02, s * 0.38, -0.05), C(-0.06, s * 0.54, -0.04)], [0.12, 0.07, 0.008], 'noirm') for s in (-1, 1)]), 'creme', 0.02, 4, 1700); ball(0.05, C(0.595, 0, -0.085), 'pupille', (0.85, 1.15, 0.8), 14); sourire(0.55, -0.175, 0.13, 0.05, 'bouche', 0.06, 1.6)
    for s in (-1, 1):
        with pose(T(C(-0.05, s * 0.235, 0.27)) @ R(-s * 0.3, 'X') @ R(-0.12, 'Y')): fondre(lambda: lathe([(0.16, -0.06), (0.165, 0.06), (0.11, 0.26), (0.03, 0.45), (0, 0.47)], 'noirm', seg=18, rot=Matrix.Diagonal((0.55, 1, 1, 1))), 'roux', 0.018, 3, 500); lathe([(0.066, 0.335), (0.03, 0.46), (0, 0.485)], 'pelagen', seg=16, rot=Matrix.Diagonal((0.62, 1, 1, 1)), angle=70); ball(0.1, (0.055, 0, 0.14), 'creme', (0.35, 0.9, 1.8), 14)
        oeil(0.26, s * 0.17, 0.085, 0.115, 'iris_v', 0.02, 'roux', 1.15, 0.45); sourcil(0.35, s * 0.17, 0.235, 0.085, 'rouxf', 0.035, 0.024)
    meches([([(0.2, 0.05 * i, 0.38), (0.2 - 0.03 * abs(i), 0.13 * i, 0.52), (0.07, 0.17 * i, 0.6 - 0.04 * abs(i))], [0.09, 0.07, 0.008]) for i in (-1, 0, 1)], 'roux', 500); lunettes_course(0.27, -0.03, 0.32, 0.42, 'iris_c', 'noirm', 'noirm')
    corps(); fondre(lambda: (ring(0.19, 0.075, (0, 0, 0.83), 'noirm', 26, 10), tube([(-0.16, 0.1, 0.84), (-0.42, 0.2, 0.86), (-0.66, 0.16, 0.76), (-0.86, 0.26, 0.82)], [0.05, 0.08, 0.07, 0.03], 'noirm')), 'jaunem', 0.02, 4, 800)
    fondre(lambda: tube([(-0.26, 0, 0.26), (-0.46, 0, 0.34), (-0.64, 0, 0.54), (-0.72, 0, 0.8), (-0.7, 0, 1.02)], [0.08, 0.15, 0.21, 0.22, 0.17], 'noirm', 16), 'roux', 0.026, 5, 700); fondre(lambda: tube([(-0.71, 0, 0.94), (-0.7, 0, 1.06), (-0.64, 0, 1.2), (-0.56, 0, 1.3)], [0.185, 0.175, 0.1, 0.008], 'noirm', 16), 'creme', 0.024, 3, 400); fin(portee=0.45)
def protontype():
    corps_pilote('blancm', 'cyan', None, 'noirm', 'blancm', 'noirm', carrure=0.95, col='metalf', g=0.95); lathe([(0.1, 0), (0.1, 0.02), (0.07, 0.03)], 'metal', (0.235, 0, 0.5), 20, R(PI / 2, 'Y')); ball(0.06, (0.25, 0, 0.5), 'menthe', (0.4, 1, 1), 14); tete()
    lathe([(0.26, -0.33), (0.36, -0.31), (0.38, -0.25), (0.35, -0.22), (0, -0.22)], 'metal', C(0, 0, 0), 34); ring(0.365, 0.03, C(0, 0, -0.235), 'peint', 36, 10)
    fondre(lambda: (bt([(-0.02, 0, 0.1, 0.33, (1, 1.12, 0.92)), (0.06, 0, -0.1, 0.2, (1, 1.05, 0.9)), (0, 0, -0.24, 0.1)]), [tube([C(-0.03, s * 0.12, 0.36), C(-0.03, s * 0.18, 0.47), C(0.02, s * 0.23, 0.52)], [0.045, 0.026, 0.024], 'noirm') for s in (-1, 1)]), 'alien', 0.022, 6, 2000)
    for s in (-1, 1): fondre(lambda: ball(0.135, C(0.24, s * 0.15, 0.06), 'noirm', (0.5, 0.85, 1.2), 18, R(s * -0.5, 'X')), 'pupille', 0.014, 2, 600); ball(0.036, C(0.315, s * 0.13, 0.13), 'dent', (0.4, 1, 1.1), 10); ball(0.018, C(0.31, s * 0.19, 0.0), 'dent', (0.4, 1, 1), 8); ball(0.045, C(0.03, s * 0.235, 0.53), 'rose', seg=14); [ball(0.03, C(-0.04 - 0.1 * i, s * 0.3, 0.24 - 0.02 * i), 'alienf', (1, 0.6, 1), 8) for i in range(2)]
    sourire(0.252, -0.125, 0.07, 0.03, 'alienf', 0.03); joues_(0.235, 0.2, -0.08, 0.035); ball(0.47, C(0, 0, 0.1), 'vitre', seg=36, z0=-0.72); tube([C(0.2, 0.3, 0.38), C(0.07, 0.34, 0.45), C(-0.07, 0.3, 0.49)], [0.004, 0.018, 0.004], 'dent', 8); fin(portee=0.35)
def draftpunk():
    corps_pilote('peintf', None, 'noirm', 'metalf', 'noirm', 'peintf', 0.02, 1.15, 'or_', 1.1); prism([(0, 0), (0.09, 0.1), (0.1, 0.3), (0.02, 0.42)], 0.44, 'peint', (0.17, 0, 0.34), None, 0.05); prism([(-0.02, 0), (0.02, 0), (0.02, 0.26), (-0.02, 0.26)], 0.05, 'or_', (0.28, 0, 0.42), None, 0.008); prism([(-0.02, 0), (0.02, 0), (0.02, 0.05), (-0.02, 0.05)], 0.2, 'or_', (0.285, 0, 0.56), None, 0.008)
    for s in (-1, 1): [(lathe([(0.2 - i * 0.02, 0), (0.2 - i * 0.02, 0.025), (0.14, 0.12), (0, 0.15)], 'peint', (0, s * (0.35 + i * 0.035), 0.75 - i * 0.1), 22, R(-s * 0.75, 'X')), ring(0.198 - i * 0.02, 0.014, (0, s * (0.35 + i * 0.035), 0.75 - i * 0.1), 'or_', 24, 6, R(-s * 0.75, 'X'))) for i in range(2)]
    tete(); fondre(lambda: (bt([(-0.02, 0, 0.08, 0.42, (1, 0.98, 1)), (0.0, 0, -0.14, 0.36, (1, 0.98, 0.9))]), tube([C(0.25, 0, 0.0), C(0.4, 0, -0.1), C(0.38, 0, -0.26)], [0.22, 0.13, 0.1], 'noirm', 14)), 'peint', 0.022, 5, 2400)
    fondre(lambda: tube([C(0.38 - 1.1 * y * y, y, 0.07) for y in (-0.33, -0.2, 0, 0.2, 0.33)], [0.05, 0.075, 0.085, 0.075, 0.05], 'noirm', 12), 'visiere', 0.014, 3, 700)
    for s in (-1, 1): tube([C(0.45, s * 0.06, 0.05), C(0.43, s * 0.14, 0.075), C(0.4, s * 0.19, 0.1)], [0.026, 0.03, 0.006], 'dore', 10); cyl(0.1, 0.1, 0.05, C(-0.02, s * 0.385, 0.05), 'or_', 22, R(-s * PI / 2, 'X')); [tube([C(0.47 - 0.05 * i, s * (0.05 + 0.055 * i), -0.07), C(0.475 - 0.055 * i, s * (0.05 + 0.055 * i), -0.18)], 0.011, 'noirm', 6) for i in range(3)]; fondre(lambda: tube([C(-0.05, s * 0.36, 0.2), C(-0.08, s * 0.56, 0.3), C(0.02, s * 0.64, 0.5), C(0.12, s * 0.6, 0.64)], [0.09, 0.08, 0.055, 0.006], 'noirm', 12), 'creme', 0.018, 3, 420); ring(0.085, 0.025, C(-0.055, s * 0.4, 0.215), 'or_', 20, 8, R(PI / 2 - s * 0.4, 'X'))
    tube([C(0.43, 0, 0.19), C(0.32, 0, 0.38), C(0.05, 0, 0.505), C(-0.25, 0, 0.44), C(-0.43, 0, 0.2)], 0.035, 'or_', 10)
    for i in range(6): a = i * 0.2; fondre(lambda: tube([C(0.12 - 0.09 * i, 0, 0.48 - 0.008 * i), C(0.04 - 0.11 * i, 0, 0.72 - 0.03 * i), C(-0.16 - 0.11 * i, 0.03 * (-1) ** i, 0.8 - 0.09 * i), C(-0.36 - 0.07 * i, 0.03 * (-1) ** i, 0.66 - 0.13 * i)], [0.05, 0.1, 0.09, 0.01], 'noirm', 10), ('rougem', 'jaunem')[i % 2], 0.02, 2, 240)
    fin(portee=0.45)
def mamie():
    corps_pilote('rosem', None, 'rosem', 'blancm', 'toile', 'marron', 0.05, 0.95, 'blancm', 0.95); [ball(0.03, (0.27 - 0.0009 * (z - 45) ** 2 * 0.1, 0, z / 100), 'dent', (0.5, 1, 1), 10) for z in (38, 48, 58)]; [ball(0.032, (0.17 * math.cos(a) + 0.03, 0.17 * math.sin(a), 0.78 - 0.05 * math.cos(a)), 'dent', seg=10) for a in [-1.5 + i * 0.3 for i in range(11)]]; tete(); crane(0.2, 0.16, 'peauv', 0.06)
    for s in (-1, 1):
        oeil(0.27, s * 0.15, 0.02, 0.1, 'iris_c', 0.0, 'peauv', 1.15, 0.55, True); sourcil(0.35, s * 0.15, 0.215, 0.07, 'gris_', -0.01, 0.022); ring(0.135, 0.016, C(0.385, s * 0.15, 0.02), 'rouge', 30, 8, R(PI / 2, 'Y') @ R(s * -0.0, 'X')); ball(0.13, C(0.385, s * 0.15, 0.02), 'vitre', (0.2, 1, 1), 20); tube([C(0.38, s * 0.28, 0.04), C(0.2, s * 0.39, 0.05), C(-0.02, s * 0.41, 0.03)], 0.012, 'rouge', 6); ball(0.035, C(-0.02, s * 0.44, -0.13), 'dent', seg=12); [tube([C(0.33, s * (0.26 + 0.02 * i), -0.04 - 0.03 * i), C(0.28, s * 0.32, -0.05 - 0.045 * i)], 0.006, 'joue', 5) for i in range(2)]
    tube([C(0.395, -0.03, 0.03), C(0.41, 0, 0.045), C(0.395, 0.03, 0.03)], 0.012, 'rouge', 6); sourire(0.365, -0.18, 0.1, 0.045, 'levrer', 0.04, e=0.02); joues_(0.3, 0.25, -0.13, 0.06)
    def f():
        bt([(-0.1, 0, 0.1, 0.39, (1, 1.04, 0.98)), (-0.14, 0, 0.56, 0.19, (1, 1.05, 0.9))])
        for i in range(9): a = -1.5 + i * 0.375; bt([(0.18 * math.cos(a) + 0.06, math.sin(a) * 0.35, 0.27 + 0.1 * math.cos(a), 0.11)])
        [bt([(0.02, s * 0.37, 0.1, 0.09), (-0.05, s * 0.38, -0.03, 0.08)]) for s in (-1, 1)]
    fondre(f, 'gris_', 0.02, 3, 2600); [tube([C(-0.14, s * 0.2, 0.5), C(-0.14, s * -0.24, 0.66)], [0.012, 0.016], 'or_', 8) for s in (-1, 1)]; [ball(0.03, C(-0.14, s * -0.25, 0.665), 'rouge', seg=10) for s in (-1, 1)]
    corps(); fondre(lambda: (ring(0.21, 0.07, (-0.02, 0, 0.8), 'noirm', 26, 10), tube([(-0.18, 0.08, 0.82), (-0.45, 0.16, 0.86), (-0.68, 0.14, 0.76), (-0.9, 0.24, 0.82)], [0.05, 0.08, 0.07, 0.03], 'noirm')), 'fuchsia', 0.02, 4, 800); fin(portee=0.45)
def rexo():
    corps_pilote('lime', None, 'lime', 'lime', 'kaki', 'marron', 0.06, 1.05, 'corne', 0.85); fondre(lambda: ball(0.25, (0.12, 0, 0.46), 'noirm', (0.8, 0.9, 1.15)), 'limec', 0.022, 5, 500); tete()
    fondre(lambda: (bt([(-0.07, 0, 0.1, 0.37, (1.0, 1.0, 1)), (0.02, 0.2, 0.22, 0.16), (0.02, -0.2, 0.22, 0.16)]), tube([C(0.0, 0, 0.08), C(0.25, 0, 0.06), C(0.48, 0, 0.05), C(0.58, 0, 0.03)], [0.33, 0.285, 0.24, 0.17], 'noirm', 16)), 'lime', 0.026, 7, 2600); fondre(lambda: tube([C(0.0, 0, -0.2), C(0.25, 0, -0.24), C(0.46, 0, -0.23)], [0.25, 0.21, 0.15], 'noirm', 14), 'limec', 0.024, 6, 900)
    fondre(lambda: tube([C(0.18, 0, -0.13), C(0.5, 0, -0.13)], [0.26, 0.19], 'noirm', 14), 'bouche', 0.024, 3, 400); ball(0.13, C(0.43, 0, -0.15), 'langue', (1.3, 0.9, 0.35), 14)
    for s in (-1, 1): oeil(0.12, s * 0.215, 0.25, 0.125, 'iris_o', 0.06, 'limef', 1.1, 0.42); ball(0.022, C(0.7, s * 0.07, 0.12), 'limef', seg=8); [lathe([(0.032, 0), (0.024, -0.03), (0, -0.075)], 'dent', C(0.66 - 0.085 * i, s * (0.09 + 0.045 * min(i, 3)), -0.06), 8) for i in range(5)]; [ball(0.045 - 0.008 * i, C(-0.17 - 0.05 * i, s * (0.31 - 0.015 * i), 0.2 - 0.1 * i), 'limef', (1, 0.5, 1), 8) for i in range(3)]; sourcil(0.2, s * 0.22, 0.405, 0.1, 'limef', 0.03, 0.035)
    for k in range(6): a = 0.15 - k * 0.42; lathe([(0.085, -0.03), (0.06, 0.06), (0.0, 0.17 - 0.012 * k)], 'corne', C(math.sin(a) * 0.36 - 0.08, 0, 0.1 + math.cos(a) * 0.36), 10, R(a, 'Y') @ Matrix.Diagonal((1, 0.55, 1, 1)), 70)
    corps(); [lathe([(0.08, -0.03), (0.055, 0.06), (0, 0.15)], 'corne', (-0.27 - 0.02 * k, 0, 0.66 - 0.17 * k), 10, R(-1.5, 'Y') @ Matrix.Diagonal((1, 0.55, 1, 1)), 70) for k in range(3)]; fondre(lambda: tube([(-0.2, 0, 0.25), (-0.5, 0.05, 0.24), (-0.76, 0.14, 0.36), (-0.95, 0.2, 0.58)], [0.2, 0.16, 0.1, 0.015], 'noirm', 12), 'lime', 0.026, 4, 600); fin(portee=0.45)
def barbak():
    corps_pilote('peint', 'or_', None, 'marron', 'noirm', 'marron', 0.04, 1.12, 'blancm', 1.1); ring(0.3, 0.04, (0.0, 0, 0.32), 'marron', 32, 8, Matrix.Diagonal((1, 1.02, 1, 1)), 1.4); box(0.03, 0.12, 0.1, (0.305, 0, 0.27), 'or_', 0.012); tete(); crane(0.21, 0.16, 'peau', 0.075)
    oeil(0.27, 0.15, 0.03, 0.1, 'iris_v', 0.0, 'peau', 1.15, 0.5); sourcil(0.35, 0.15, 0.18, 0.1, 'barbe', 0.035, 0.04); sourcil(0.35, -0.15, 0.19, 0.1, 'barbe', 0.0, 0.04); ball(0.12, C(0.3, -0.155, 0.03), 'noirm', (0.55, 1, 1.05), 18); tube([C(0.37, -0.1, 0.1), C(0.33, 0.1, 0.235), C(0.05, 0.36, 0.24)], 0.016, 'noirm', 6); tube([C(0.33, -0.25, 0.0), C(0.1, -0.39, -0.02)], 0.016, 'noirm', 6)
    def f():
        bt([(0.12, 0, -0.3, 0.2, (1, 1.25, 0.9)), (-0.1, 0, 0.0, 0.4, (0.9, 1, 1))]); [tube([C(0.02, s * 0.36, 0.05), C(0.1, s * 0.34, -0.16), C(0.24, s * 0.16, -0.3)], [0.05, 0.1, 0.13], 'noirm') for s in (-1, 1)]; [tube([C(0.22, 0.1 * i, -0.34), C(0.28, 0.12 * i, -0.48), C(0.24, 0.13 * i, -0.62 + 0.05 * abs(i))], [0.11, 0.08, 0.01], 'noirm') for i in (-2, -1, 0, 1, 2)]; [tube([C(0.4, s * 0.02, -0.125), C(0.38, s * 0.14, -0.15), C(0.3, s * 0.28, -0.09)], [0.035, 0.055, 0.008], 'noirm') for s in (-1, 1)]
    fondre(f, 'barbe', 0.02, 4, 2400); sourire(0.375, -0.205, 0.08, 0.05, 'levre', 0.02); [ring(0.045, 0.014, C(-0.02, 0.41, -0.16), 'or_', 18, 6, R(PI / 2, 'X'))]
    with pose(T(C(-0.05, 0, 0.27)) @ R(-0.12, 'Y')):   # tricorne
        fondre(lambda: (ball(0.36, (0, 0, 0.05), 'noirm', (1, 1.02, 0.85)), [tube([(0.5, 0, 0.02), (0.2, s * 0.44, 0.1), (-0.2, s * 0.5, 0.24), (-0.46, s * 0.1, 0.08)], [0.05, 0.085, 0.085, 0.05], 'noirm') for s in (-1, 1)], [prism([(-0.4, -0.02), (0.4, -0.02), (0.3, 0.25), (-0.3, 0.3)], 0.07, 'noirm', (-0.02, s * 0.4, 0), R(s * -0.35, 'X'), 0.02) for s in (-1, 1)]), 'noirm', 0.024, 4, 2000)
        for s in (-1, 1): tube([(0.5, 0, 0.07), (0.3, s * 0.36, 0.22), (0.0, s * 0.53, 0.33), (-0.3, s * 0.48, 0.31), (-0.47, s * 0.1, 0.14)], 0.022, 'or_', 8)
        ball(0.075, (0.41, 0, 0.16), 'blancm', (0.45, 1, 0.95), 14); [ball(0.02, (0.44, s * 0.028, 0.17), 'noirm', seg=8) for s in (-1, 1)]; box(0.03, 0.06, 0.05, (0.43, 0, 0.065), 'blancm', 0.01)
    fin(portee=0.45)
def nova():
    corps_pilote('noirm', 'cyan', 'peint', 'noirm', 'noirm', 'fuchsia', carrure=0.9, col='peint', g=0.92, signe='jaunem'); tete(); crane(0.19, 0.145, 'peaub', 0.045)
    for s in (-1, 1): oeil(0.27, s * 0.15, 0.02, 0.112, 'iris_o', 0.04, 'peaub', 1.25, 0.6, True); ball(0.1, C(0.285, s * 0.155, 0.09), 'cyan', (0.45, 1.0, 0.8), 14, None, 0.55, 1); sourcil(0.345, s * 0.15, 0.215, 0.075, 'noirm', 0.02, 0.02)
    sourire(0.368, -0.16, 0.1, 0.06, 'levrer', 0.045, e=0.018); joues_(0.3, 0.245, -0.11, 0.05, 'joueb')
    def f():
        import random; r = random.Random(4); bt([(-0.14, 0, 0.16, 0.44, (1, 1.1, 1))])
        for i in range(70):
            u = r.uniform(-0.45, 1); a = r.uniform(0.0, TAU); k = math.sqrt(1 - u * u); d = (k * math.cos(a), k * math.sin(a), u)
            if d[0] > 0.45 and d[2] < 0.55: continue
            bt([(-0.14 + d[0] * 0.43, d[1] * 0.5, 0.17 + d[2] * 0.46, r.uniform(0.09, 0.13))])
    fondre(f, 'fuchsia', 0.024, 2, 3200)
    tube([C(-0.02, math.sin(a) * 0.47, 0.06 + math.cos(a) * 0.62) for a in [-1.5 + i * 0.25 for i in range(13)]], 0.035, 'blanc', 10)   # casque audio
    for s in (-1, 1): lathe([(0.13, 0), (0.15, 0.03), (0.14, 0.09), (0.1, 0.11), (0, 0.11)], 'blanc', C(0.0, s * 0.39, 0.0), 26, R(-s * PI / 2, 'X')); ring(0.09, 0.02, C(0.0, s * 0.505, 0.0), 'cyan', 24, 8, R(PI / 2, 'X')); ring(0.045, 0.012, C(0.06, s * 0.42, -0.23), 'or_', 18, 6, R(PI / 2, 'X'))
    fin(portee=0.45)
PILOTES = [jordan, marine, cybertype, leapfrog, nonnon, runner, protontype, draftpunk, mamie, rexo, barbak, nova]
if __name__ == '__main__': pass
