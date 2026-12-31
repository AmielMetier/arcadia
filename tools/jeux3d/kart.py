"""Modèles de Cyber Kart GP : les quatre karts, leurs roues, les huit pilotes. Lancer :
blender -b --factory-startup -P tools/jeux3d/kart.py            -> kart/models/pieces.bin
blender -b --factory-startup -P tools/jeux3d/kart.py -- image.png [noms]   -> image de contrôle
Repère de l'atelier : x vers l'avant du kart, y vers la gauche, z en haut ; mêmes cotes que buildKart / buildDriver de kart/index.html
(roues, siège, échappements : ne pas les déplacer ici seulement)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import *
from atelier import _cur
LIN[0] = True
# matières : peinture (teintée), chrome, sombre (tout ce qui est mat ou satiné), lisse (peau de robot, casque, yeux), verre, lueur
PAL.update(peint=('equipe', '#ffffff'), peintf=('equipe', '#8a8a8a'), chrome=('chrome', '#dfe4ec'), acier=('chrome', '#8f98a8'), or_=('chrome', '#ffc23a'), noir=('sombre', '#17181d'), gris=('sombre', '#3a3f4b'), cuir=('sombre', '#23242c'), pneu=('sombre', '#1d1d21'), pneu2=('sombre', '#34343a'), blanc=('lisse', '#f3f5fa'), jaune=('lisse', '#ffcf2e'), rouge=('lisse', '#e23430'), visiere=('lisse', '#090b12'),
    phare=('lueur', '#fff2c4'), feu=('lueur', '#ff2a22'), cyan=('lueur', '#3ff6ff'), violet=('lueur', '#b44dff'), orange=('lueur', '#ff7a1a'), rose=('lueur', '#ff4fd8'), menthe=('lueur', '#7fffe0'), dore=('lueur', '#ffd23d'),
    tissu=('sombre', '#2a3048'), gant=('sombre', '#f2f2f4'), bleu=('sombre', '#2a3d8f'), echarpe=('sombre', '#2f6bff'), foulard=('sombre', '#d8322e'), fourb=('sombre', '#fff4e6'), fourn=('sombre', '#17171c'), fourp=('teinte', '#ffffff'), fourf=('teinte', '#8c8c8c'), rosep=('sombre', '#ffab9c'), ventre=('sombre', '#d8f59c'), patte=('sombre', '#5fd36a'), bouche=('sombre', '#4a1420'), langue=('sombre', '#ff7088'), oeil=('lisse', '#fbfdff'), pupille=('lisse', '#0c0c12'), iris_v=('lisse', '#2bb14a'), iris_b=('lisse', '#8a5a18'), iris_n=('lisse', '#4a2c16'), plomb=('chrome', '#5a6270'))

def coque(S, col, k=26, e=3.0, cut=None, angle=40):
    """carénage : sections (x, demi-largeur, bas, haut[, arrondi]) reliées le long de x"""
    v = []; n = len(S)
    for s in S:
        x, w, z0, z1 = s[:4]; p = 2 / (s[4] if len(s) > 4 else e)
        for i in range(k): a = (i + 0.5) * TAU / k; c, d = math.cos(a), math.sin(a); v.append((x, math.copysign(abs(c) ** p, c) * w, (z0 + z1) / 2 + math.copysign(abs(d) ** p, d) * (z1 - z0) / 2))
    f = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(n - 1) for i in range(k)] + [tuple(range(k)), tuple(range((n - 1) * k, n * k))]; make(v, f, col, 0, 2, None, cut, angle)
def lisse_(S, m=5):
    """adoucit une suite de sections (courbe de Catmull-Rom)"""
    S = [s if len(s) > 4 else (*s, 3.0) for s in S]; o = []
    for i in range(len(S) - 1):
        a, b, c, d = S[max(0, i - 1)], S[i], S[i + 1], S[min(len(S) - 1, i + 2)]
        for j in range(m): t = j / m; o.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)))
    return o + [S[-1]]
def sy(x, y, z): return (x, y, z)
def etoile(r, e, at, col, rot): P = [(math.sin(i * PI / 5) * r * (1 if i % 2 == 0 else 0.45), math.cos(i * PI / 5) * r * (1 if i % 2 == 0 else 0.45)) for i in range(10)]; prism(P, e, col, at, rot, 0.006)
def macaron(x, z, pente, r=0.23):
    """rond blanc et étoile sur le capot ; pente = inclinaison vers l'avant"""
    q = R(pente, 'Y'); cyl(r, r, 0.02, (x, 0, z), 'blanc', 32, q, 0.005); n = q @ Vector((0, 0, 0.024)); etoile(r * 0.8, 0.012, (x + n.x, 0, z + n.z), 'jaune', q @ R(-PI / 2, 'X') @ R(PI / 2, 'Y') @ R(-PI / 2, 'Y'))
def pot(x, y, z, r=0.1, L=0.55, tilt=0.35):
    """échappement : même place que dans buildKart (centre x, y, z)"""
    q = R(-PI / 2 - tilt, 'Y'); a = Vector((x, y, z)) - q @ Vector((0, 0, L / 2)); lathe([(r * 0.72, -0.12), (r * 0.8, 0), (r * 0.95, 0.05), (r * 0.95, L * 0.55), (r * 1.02, L * 0.6), (r * 1.02, L * 0.66), (r * 0.98, L * 0.7), (r * 1.2, L), (r * 1.24, L + 0.01), (r * 1.12, L + 0.012), (r * 0.8, L * 0.75), (0, L * 0.7)], 'chrome', a, 22, q)
    e = a + q @ Vector((0, 0, L * 0.74)); cyl(r * 0.76, r * 0.76, 0.01, e, 'noir', 16, q, 0)
def siege(x, z, w=0.36):
    """baquet : assise, dossier enveloppant, appuie-tête et coutures"""
    coque(lisse_([(x - 0.32, w * 0.86, z - 0.06, z + 0.09), (x, w, z - 0.09, z + 0.05), (x + 0.3, w * 0.9, z - 0.07, z + 0.07)], 3), 'cuir', 20, 4)
    with pose(T((x - 0.36, 0, z + 0.02)) @ R(-0.2, 'Y')): prism([(-0.09, 0), (0.05, 0), (0.07, 0.1), (0.05, 0.62), (0.0, 0.74), (-0.07, 0.72), (-0.1, 0.4)], w * 1.86, 'cuir', bevel=0.05, cut=0.14); [box(0.1, 0.09, 0.56, (0.05, s * w * 0.84, 0.06), 'cuir', 0.04) for s in (-1, 1)]; box(0.02, w * 0.9, 0.42, (0.055, 0, 0.12), 'peint', 0.008); [box(0.022, 0.02, 0.42, (0.06, s * 0.1, 0.12), 'cuir', 0.004) for s in (-1, 0, 1)]
def volant(x, z):
    q = R(-0.57, 'Y'); ring(0.2, 0.034, (x, 0, z), 'cuir', 32, 10, q); cyl(0.06, 0.05, 0.05, Vector((x, 0, z)) + q @ Vector((0, 0, -0.03)), 'peint', 16, q); [tube([Vector((x, 0, z)), Vector((x, 0, z)) + q @ Vector((math.cos(a) * 0.19, math.sin(a) * 0.19, 0))], 0.018, 'chrome', 6) for a in (0.0, 2.2, -2.2)]; tube([(x, 0, z), Vector((x, 0, z)) + q @ Vector((0, 0, -0.46))], 0.032, 'acier', 10)
def moteur(x, z, w=0.42, l=0.5, h=0.42):
    """bloc : carter, culasses à ailettes, courroie, durites"""
    box(l, w * 1.5, h * 0.62, (x, 0, z - h / 2), 'gris', 0.05, cut=0.14)
    for s in (-1, 1):
        with pose(T((x, s * w * 0.6, z - 0.02)) @ R(-s * 0.45, 'X')): box(l * 0.92, w * 0.56, 0.14, (0, 0, 0), 'acier', 0.02); [box(l * 0.96, w * 0.6, 0.016, (0, 0, 0.14 + i * 0.03), 'chrome', 0.004) for i in range(4)]; box(l * 0.8, w * 0.42, 0.06, (0, 0, 0.26), 'peint', 0.025)
    q = R(-PI / 2, 'Y'); [cyl(r, r, 0.05, (x - l / 2, y, zz), c, 20, q, 0.012) for r, y, zz, c in ((0.11, 0, z - 0.08, 'chrome'), (0.07, w * 0.42, z + 0.06, 'acier'), (0.07, -w * 0.42, z + 0.06, 'acier'))]; tube([(x - l / 2 - 0.03, 0.1, z - 0.13), (x - l / 2 - 0.03, w * 0.5, z + 0.02), (x - l / 2 - 0.03, w * 0.4, z + 0.13), (x - l / 2 - 0.03, 0, z + 0.05), (x - l / 2 - 0.03, -w * 0.4, z + 0.13), (x - l / 2 - 0.03, -w * 0.5, z + 0.02), (x - l / 2 - 0.03, -0.1, z - 0.13)], 0.016, 'noir', 6, True); lathe([(0.13, 0), (0.15, 0.02), (0.15, 0.09), (0.1, 0.13), (0, 0.13)], 'chrome', (x, 0, z + 0.12), 20)
def train(x, y, z, r):
    """triangles de suspension et amortisseur, du châssis à la roue"""
    for s in (-1, 1): [tube([(x + d, s * 0.42, z - 0.02), (x, s * (y - 0.06), z)], 0.024, 'acier', 8) for d in (-0.2, 0.2)]; tube([(x, s * 0.42, z + 0.2), (x, s * (y - 0.12), z + 0.03)], 0.03, 'gris', 8); a, b = Vector((x, s * 0.44, z + 0.19)), Vector((x, s * (y - 0.16), z + 0.05)); tube([a.lerp(b, i / 40) + Vector((math.cos(i * 0.9) * 0.05, 0, math.sin(i * 0.9) * 0.05)) for i in range(41)], 0.011, 'rouge', 5)

def roue(r, w, crampons=False, n=10):
    """pneu (flancs, rainures), jante à rayons, écrou ; axe en y, la face visible vers +y"""
    q = R(-PI / 2, 'X'); h = w / 2; g = 0.012; P = [(r * 0.62, -h), (r * 0.8, -h * 1.04), (r * 0.94, -h * 0.96), (r, -h * 0.72)]
    if not crampons:
        for a in (-0.4, 0.0, 0.4): P += [(r, h * (a - 0.06)), (r - g * 1.6, h * (a - 0.04)), (r - g * 1.6, h * (a + 0.04)), (r, h * (a + 0.06))]
    P += [(r, h * 0.72), (r * 0.94, h * 0.96), (r * 0.8, h * 1.04), (r * 0.62, h)]; lathe(P, 'pneu', seg=36, rot=q, angle=30)
    for s in (-1, 1): ring(r * 0.79, 0.012, (0, s * h * 1.03, 0), 'blanc' if not crampons else 'pneu2', 40, 6, R(PI / 2, 'X'))
    N = 18 if crampons else 30
    for i in range(N):
        with pose(R(i * TAU / N, 'Y')):
            for s in (-1, 1):
                if crampons: box(0.1, w * 0.3, 0.1, (s * 0.05, s * w * 0.3, r - 0.03), 'pneu2', 0.02, top=(0.75, 0.85), seg=1)
                else: box(0.03, w * 0.13, 0.016, (0, s * h * 0.84, r * 0.975), 'pneu2', 0, R(s * -0.5, 'X') @ R(s * 0.5, 'Z'))
    lathe([(r * 0.6, h * 1.0), (r * 0.655, h * 1.04), (r * 0.65, h * 0.96), (r * 0.58, h * 0.8), (r * 0.54, h * 0.35), (0, h * 0.3)], 'chrome', seg=36, rot=q); lathe([(r * 0.6, -h), (r * 0.64, -h * 1.02), (r * 0.5, -h * 0.7), (0, -h * 0.7)], 'gris', seg=24, rot=q)
    for i in range(n // 2):
        with pose(R(i * TAU / (n // 2), 'Y')): prism([(-r * 0.1, 0), (r * 0.1, 0), (r * 0.13, r * 0.6), (-r * 0.13, r * 0.6)], 0.05, 'peint', (0, h * 0.86, 0), R(-0.1, 'X'), 0.012); cyl(0.014, 0.014, 0.03, (r * 0.13, h * 0.9, r * 0.13), 'chrome', 6, q, 0)
    lathe([(r * 0.2, h * 0.8), (r * 0.2, h * 1.02), (r * 0.15, h * 1.12), (r * 0.09, h * 1.14), (r * 0.08, h * 1.26), (0, h * 1.26)], 'or_', seg=20, rot=q); lathe([(r * 0.42, h * 0.36), (r * 0.42, h * 0.5), (0, h * 0.5)], 'acier', seg=24, rot=q); fin(False, r * 0.5, 0.8)

def comete():
    coque(lisse_([(-1.34, 0.5, 0.26, 0.5), (-1.1, 0.56, 0.2, 0.62), (-0.5, 0.58, 0.2, 0.56), (0.2, 0.55, 0.2, 0.6), (0.7, 0.5, 0.2, 0.72), (1.15, 0.42, 0.22, 0.66), (1.45, 0.34, 0.26, 0.56), (1.62, 0.2, 0.32, 0.48, 2.2)]), 'peint', cut=0.24)      # coque et nez
    coque(lisse_([(0.42, 0.42, 0.55, 0.86), (0.7, 0.36, 0.55, 0.8), (1.1, 0.26, 0.5, 0.7), (1.42, 0.16, 0.48, 0.59)]), 'peint', 24, 2.6)                                                                                                         # capot bombé
    for s in (-1, 1):
        with pose(T((0, s * 0.72, 0))): coque(lisse_([(-0.6, 0.06, 0.34, 0.54, 2.4), (-0.5, 0.15, 0.24, 0.66), (-0.1, 0.18, 0.21, 0.69), (0.36, 0.17, 0.22, 0.62), (0.58, 0.08, 0.28, 0.48, 2.4)]), 'peint', 22, cut=0.2); coque(lisse_([(-0.5, 0.155, 0.4, 0.46), (-0.1, 0.187, 0.42, 0.48), (0.36, 0.176, 0.38, 0.44)]), 'blanc', 16, 6); [box(0.05, 0.05, 0.13, (-0.34 + i * 0.09, s * 0.155, 0.5), 'noir', 0.012, R(0.35, 'Y')) for i in range(3)]
        ball(0.115, (1.34, s * 0.3, 0.5), 'chrome', (0.8, 1, 0.9), 16); ball(0.092, (1.375, s * 0.3, 0.505), 'phare', (0.75, 1, 0.9), 14); cyl(0.05, 0.05, 0.03, (-1.4, s * 0.42, 0.46), 'feu', 14, R(-PI / 2, 'Y'))
        tube([(1.3, s * 0.3, 0.3), (1.56, s * 0.42, 0.33), (1.66, s * 0.26, 0.35)], 0.045, 'chrome', 10); tube([(-1.32, s * 0.44, 0.7), (-1.36, s * 0.47, 1.0), (-1.42, s * 0.47, 1.26)], 0.03, 'acier', 8)
    tube([(1.63, 0.36, 0.35), (1.7, 0.14, 0.36), (1.7, -0.14, 0.36), (1.63, -0.36, 0.35)], 0.055, 'chrome', 12); tube([(-1.38, y, 0.32) for y in (-0.5, 0, 0.5)], 0.045, 'chrome', 10); macaron(0.98, 0.735, 0.24, 0.19)
    prism([(-0.26, 0), (0.0, 0.05), (0.26, 0.015), (0.27, 0.035), (0.0, 0.085), (-0.27, 0.05)], 1.66, 'peint', (-1.34, 0, 1.24), R(0.12, 'Y'), 0.014); [prism([(-0.3, -0.12), (0.3, -0.05), (0.27, 0.16), (-0.33, 0.2)], 0.04, 'blanc', (-1.34, s * 0.83, 1.22), None, 0.015) for s in (-1, 1)]
    moteur(-1.02, 0.84); pot(-1.35, 0.28, 0.9); pot(-1.35, -0.28, 0.9); siege(-0.38, 0.72); volant(0.36, 1.08); train(0.95, 0.76, 0.36, 0.36); train(-0.95, 0.78, 0.42, 0.45); tube([(-0.72, 0.33, 0.6), (-0.8, 0.33, 1.28), (-0.82, 0.2, 1.42), (-0.82, -0.2, 1.42), (-0.8, -0.33, 1.28), (-0.72, -0.33, 0.6)], 0.035, 'chrome', 10); fin(portee=0.7)
def fleche():
    coque(lisse_([(-1.44, 0.4, 0.26, 0.46), (-1.1, 0.48, 0.18, 0.56), (-0.4, 0.5, 0.18, 0.5), (0.3, 0.44, 0.18, 0.54), (0.9, 0.32, 0.19, 0.58), (1.5, 0.19, 0.22, 0.48), (2.0, 0.1, 0.26, 0.38, 2.2)]), 'peint', cut=0.24)
    coque(lisse_([(0.36, 0.34, 0.5, 0.78), (0.8, 0.26, 0.46, 0.68), (1.4, 0.12, 0.4, 0.54), (1.8, 0.05, 0.36, 0.44)]), 'peint', 24, 2.4); [coque(lisse_([(0.38, 0.05, 0.7, 0.79), (0.8, 0.045, 0.62, 0.693), (1.4, 0.035, 0.5, 0.552), (1.84, 0.02, 0.4, 0.45)]), 'blanc', 12, 4)]
    prism([(-0.16, 0), (0.12, 0.02), (0.18, 0.045), (0.1, 0.06), (-0.17, 0.05)], 1.36, 'blanc', (1.92, 0, 0.2), None, 0.012)                                                                                             # aileron avant
    for s in (-1, 1):
        prism([(-0.22, -0.04), (0.2, -0.04), (0.16, 0.2), (-0.2, 0.24)], 0.035, 'peint', (1.92, s * 0.69, 0.22), None, 0.012)
        with pose(T((0, s * 0.66, 0))): coque(lisse_([(-0.9, 0.05, 0.3, 0.42, 2.4), (-0.7, 0.14, 0.2, 0.52), (0.1, 0.17, 0.18, 0.6), (0.52, 0.16, 0.2, 0.58, 4)]), 'peint', 22, cut=0.22); prism([(0, 0.03), (0, 0.33)] + [(0.02, 0.33), (0.02, 0.03)], 0.25, 'noir', (0.515, 0, 0.21), None, 0.006); coque(lisse_([(-0.7, 0.146, 0.3, 0.34), (0.1, 0.176, 0.33, 0.38), (0.5, 0.166, 0.33, 0.38)]), 'blanc', 14, 6)
        prism([(-0.36, -0.42), (0.3, -0.24), (0.3, 0.12), (-0.3, 0.14)], 0.04, 'blanc', (-1.42, s * 0.96, 1.46), None, 0.015); tube([(-1.2, s * 0.24, 0.6), (-1.36, s * 0.26, 1.0), (-1.42, s * 0.28, 1.42)], 0.032, 'noir', 8); tube([(1.7, s * 0.1, 0.36), (1.9, s * 0.3, 0.22)], 0.025, 'noir', 6); cyl(0.04, 0.04, 0.03, (-1.46, s * 0.32, 0.4), 'feu', 12, R(-PI / 2, 'Y'))
    for dz, x, k in ((0, -1.42, 1), (0.13, -1.62, 0.7)): prism([(-0.3 * k, 0.02), (0.0, 0.05), (0.3 * k, 0.0), (0.3 * k, 0.02), (0.0, 0.085), (-0.3 * k, 0.07)], 1.88, 'peint', (x, 0, 1.42 + dz), R(0.14, 'Y'), 0.012)
    moteur(-1.12, 0.74, 0.38, 0.5, 0.36); pot(-1.42, 0.22, 0.8, 0.09, 0.5, 0.15); pot(-1.42, -0.22, 0.8, 0.09, 0.5, 0.15); siege(-0.42, 0.6, 0.34); volant(0.32, 0.98); macaron(1.02, 0.66, 0.2, 0.17); train(1.15, 0.7, 0.33, 0.33); train(-1.0, 0.7, 0.42, 0.48)
    coque(lisse_([(-1.3, 0.06, 0.8, 0.98), (-1.0, 0.14, 0.8, 1.2), (-0.78, 0.17, 0.82, 1.36, 2.4)]), 'peint', 20); cyl(0.11, 0.11, 0.02, (-0.775, 0, 1.2), 'noir', 18, R(PI / 2, 'Y'), 0) ; fin(portee=0.7)
def buggy():
    with pose(T((0, 0, 0))):
        coque(lisse_([(-1.1, 0.5, 0.36, 0.62), (-0.7, 0.55, 0.28, 0.62), (0.1, 0.55, 0.28, 0.6), (0.6, 0.53, 0.3, 0.72), (1.05, 0.46, 0.34, 0.72), (1.34, 0.3, 0.42, 0.62)]), 'peint', cut=0.24); coque(lisse_([(0.42, 0.44, 0.55, 0.86), (0.8, 0.4, 0.55, 0.82), (1.2, 0.3, 0.52, 0.7)]), 'peint', 24, 3)
        for s in (-1, 1):
            tube([(0.6, s * 0.5, 0.66), (0.42, s * 0.48, 1.1), (0.16, s * 0.45, 1.56), (-0.1, s * 0.43, 1.7), (-0.4, s * 0.43, 1.68), (-0.62, s * 0.46, 1.3), (-0.85, s * 0.48, 0.76)], 0.05, 'chrome', 10); tube([(-0.4, s * 0.43, 1.66), (-1.0, s * 0.4, 0.95)], 0.036, 'chrome', 8); tube([(1.2, s * 0.36, 0.48), (1.5, s * 0.62, 0.42), (1.58, s * 0.3, 0.42)], 0.055, 'chrome', 10); tube([(0.7, s * 0.66, 0.34), (0.0, s * 0.72, 0.3), (-0.62, s * 0.66, 0.34)], 0.05, 'chrome', 10)
            with pose(T((0.95, s * 0.98, 0.33))): prism([(math.cos(a) * 0.66, math.sin(a) * 0.62) for a in [0.35 + i * 0.25 for i in range(10)]] + [(math.cos(a) * 0.62, math.sin(a) * 0.58) for a in [2.6 - i * 0.25 for i in range(10)]], 0.42, 'peint', bevel=0.012)     # garde-boue
            with pose(T((-0.9, s * 1.0, 0.39))): prism([(math.cos(a) * 0.71, math.sin(a) * 0.68) for a in [0.45 + i * 0.25 for i in range(10)]] + [(math.cos(a) * 0.67, math.sin(a) * 0.64) for a in [2.7 - i * 0.25 for i in range(10)]], 0.5, 'peint', bevel=0.012)
            cyl(0.12, 0.13, 0.07, (1.24, s * 0.34, 0.66), 'chrome', 18, R(PI / 2, 'Y')); ball(0.105, (1.31, s * 0.34, 0.66), 'phare', (0.4, 1, 1), 14); ball(0.05, (-1.12, s * 0.42, 0.56), 'feu', (0.6, 1, 1), 10)
        tube([(0.14, -0.45, 1.57), (0.16, 0, 1.6), (0.14, 0.45, 1.57)], 0.045, 'chrome', 10); tube([(-0.4, -0.43, 1.68), (-0.4, 0, 1.71), (-0.4, 0.43, 1.68)], 0.045, 'chrome', 10); tube([(1.58, -0.32, 0.42), (1.62, 0, 0.42), (1.58, 0.32, 0.42)], 0.06, 'chrome', 10); box(0.5, 0.78, 0.04, (-0.13, 0, 1.685), 'peint', 0.02)
        for y in (-0.33, -0.11, 0.11, 0.33): cyl(0.09, 0.1, 0.09, (0.12, y, 1.72), 'noir', 14, R(PI / 2, 'Y')); ball(0.085, (0.21, y, 1.72), 'phare', (0.35, 1, 1), 12)
        with pose(T((-1.3, 0, 1.0)) @ R(PI / 2, 'Z')): roue_nue(0.42, 0.26)
        moteur(-0.92, 0.84, 0.4, 0.42, 0.38); pot(-1.2, 0.32, 0.95, 0.09, 0.55, 0.6); pot(-1.2, -0.32, 0.95, 0.09, 0.55, 0.6); siege(-0.3, 0.72); volant(0.38, 1.08); macaron(0.86, 0.835, 0.12, 0.19); train(0.95, 0.8, 0.36, 0.5); train(-0.9, 0.8, 0.42, 0.56)
    fin(portee=0.7)
def roue_nue(r, w):
    q = R(-PI / 2, 'X'); h = w / 2; lathe([(r * 0.5, -h), (r * 0.86, -h), (r, -h * 0.6), (r, h * 0.6), (r * 0.86, h), (r * 0.5, h)], 'pneu', seg=30, rot=q); lathe([(r * 0.52, h * 0.7), (r * 0.5, h), (r * 0.4, h * 0.6), (0, h * 0.8)], 'chrome', seg=24, rot=q)
    for i in range(16):
        with pose(R(i * TAU / 16, 'Y')): [box(0.09, w * 0.36, 0.06, (s * 0.035, s * w * 0.24, r - 0.02), 'pneu2', 0.012, top=(0.8, 0.9), seg=1) for s in (-1, 1)]
def mastodonte():
    coque(lisse_([(-1.32, 0.72, 0.32, 0.8, 5), (-1.0, 0.8, 0.26, 0.86, 5), (0.0, 0.82, 0.26, 0.82, 5), (0.7, 0.8, 0.26, 0.86, 5), (1.3, 0.74, 0.3, 0.86, 5), (1.42, 0.66, 0.36, 0.8, 5)]), 'peint', 32, cut=0.26)
    coque(lisse_([(0.42, 0.66, 0.7, 1.2, 4.5), (0.8, 0.66, 0.7, 1.2, 4.5), (1.2, 0.6, 0.66, 1.1, 4.5), (1.4, 0.5, 0.6, 0.94, 4)]), 'peint', 30, cut=0.24); [coque(lisse_([(0.44, 0.06, 1.12, 1.215), (0.8, 0.06, 1.12, 1.215), (1.2, 0.055, 1.02, 1.115), (1.39, 0.04, 0.9, 0.955)]), 'blanc', 12, 5) for _ in (0,)]
    with pose(T((1.4, 0, 0.4))):      # calandre
        prism([(0, 0), (0.1, 0.02), (0.12, 0.42), (0, 0.46)], 1.06, 'chrome', bevel=0.03, cut=0.2); box(0.04, 0.9, 0.34, (0.115, 0, 0.05), 'noir', 0.01); [box(0.07, 0.045, 0.34, (0.125, -0.4 + i * 0.1, 0.05), 'chrome', 0.012) for i in range(9)]
    tube([(1.38, 0.86, 0.34), (1.58, 0.72, 0.34), (1.62, 0, 0.34), (1.58, -0.72, 0.34), (1.38, -0.86, 0.34)], 0.085, 'chrome', 12); prism([(0, 0), (0.12, 0.02), (0.1, 0.12), (0.0, 0.14)], 0.5, 'or_', (1.4, 0, 0.92), None, 0.02)
    for s in (-1, 1):
        lathe([(0.12, 0), (0.16, 0.03), (0.17, 0.1), (0.14, 0.11), (0, 0.09)], 'chrome', (1.38, s * 0.66, 0.68), 24, R(PI / 2, 'Y')); ball(0.135, (1.46, s * 0.66, 0.68), 'phare', (0.35, 1, 1), 16); box(2.0, 0.07, 0.1, (0.0, s * 0.83, 0.7), 'blanc', 0.03); tube([(0.62, s * 0.94, 0.3), (0, s * 0.97, 0.28), (-0.55, s * 0.94, 0.3)], 0.06, 'chrome', 10)
        lathe([(0.13, 0), (0.13, 0.35), (0.145, 0.37), (0.145, 0.44), (0.12, 0.46), (0.11, 0.95), (0.13, 0.98), (0.135, 1.1), (0.115, 1.12), (0.09, 1.02), (0, 0.98)], 'chrome', (-0.95, s * 0.72, 0.7), 22); [box(0.02, 0.05, 0.2, (-0.95 + 0.135, s * 0.72, 0.76 + i * 0.03), 'noir', 0.004) for i in range(1)]
        cyl(0.075, 0.075, 0.03, (-1.33, s * 0.54, 0.62), 'feu', 16, R(-PI / 2, 'Y')); box(0.34, 0.26, 0.05, (0.95, s * 0.86, 0.86), 'peint', 0.02)
    moteur(-0.98, 1.0, 0.44, 0.56, 0.44); siege(-0.3, 0.96, 0.4); volant(0.45, 1.3); macaron(1.02, 1.17, 0.14, 0.2); train(0.95, 0.84, 0.42, 0.42); train(-0.95, 0.86, 0.5, 0.56); fin(portee=0.8)

# ------------------------------------------------------------------ pilotes : origine = siège, la tête tourne autour de (0.02, 0, 1.08)
def buste(col, plastron=None, manche=None, gant='gant', jambe='tissu', botte='noir'):
    if plastron: ball(0.25, (0.15, 0, 0.46), plastron, (0.55, 0.95, 1.2), 20)
    for s in (-1, 1):
        sh = Vector((0.0, s * 0.3, 0.68)); co = Vector((0.26, s * 0.4, 0.5)); hd = Vector((0.6, s * 0.21, 0.57)); m = manche or col; ball(0.125, sh, m, seg=14); tube([sh, sh.lerp(co, 0.5) + Vector((0, s * 0.03, 0)), co, co.lerp(hd, 0.6), hd], [0.1, 0.1, 0.092, 0.08, 0.07], m, 14); lathe([(0.075, 0), (0.095, 0.02), (0.095, 0.06), (0.075, 0.08)], gant, hd - Vector((0.07, 0, 0)), 16, R(PI / 2, 'Y')); ball(0.105, hd + Vector((0.03, 0, 0)), gant, (1.1, 0.95, 1), 14); [tube([hd + Vector((0.06, s * (-0.05 + i * 0.045), 0.06)), hd + Vector((0.13, s * (-0.05 + i * 0.045), 0.03)), hd + Vector((0.12, s * (-0.05 + i * 0.045), -0.05))], 0.03, gant, 8) for i in range(3)]
        tube([(0.06, s * 0.15, 0.2), (0.4, s * 0.2, 0.3), (0.62, s * 0.2, 0.18)], [0.13, 0.115, 0.095], jambe, 14)
def tete(): part('tete', (0.02, 0, 1.08))
C = lambda x, y, z: (0.02 + x, y, 1.08 + z)      # coordonnées dans la tête
def oeil_(x, y, z, r, iris, dir=(1, 0, 0), haut=1.12):
    """œil brillant : blanc, iris, pupille, reflet ; dir = où il regarde"""
    d = Vector(dir).normalized(); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); c = Vector(C(x, y, z)); ball(r, c, 'oeil', (1, 1, haut), 18)
    for a, k, col in ((0.62, 0.0, iris), (0.38, 0.018, 'pupille')): ball(r * (1.0 + k), c, col, (1.03 + k, 1.03 + k, 1.03 + k), 18, q, math.cos(math.asin(a)), 1.0)
    u = (q @ Vector((0.0, 0.0, 1))) ; ball(r * 0.17, c + d * r * 0.98 + Vector((0, r * 0.28, r * 0.36)), 'oeil', seg=8)
def casque_boulons(r, z, n, col): [ball(0.018, C(math.cos(i * TAU / n) * r, math.sin(i * TAU / n) * r, z), col, seg=6) for i in range(n)]
def robot(rouge):
    buste('peint', None, 'acier', 'gris', 'gris'); prism([(0, 0), (0.05, 0), (0.05, 0.2), (0, 0.24)], 0.34, 'blanc', (0.25, 0, 0.44), None, 0.02); cyl(0.06, 0.06, 0.02, (0.3, 0, 0.55), 'cyan', 20, R(PI / 2, 'Y')); ring(0.075, 0.014, (0.305, 0, 0.55), 'chrome', 22, 6, R(PI / 2, 'Y')); cyl(0.13, 0.15, 0.12, (0, 0, 0.82), 'acier', 20); [ring(0.145, 0.014, (0, 0, 0.85 + i * 0.035), 'noir', 22, 6) for i in range(3)]
    for s in (-1, 1): lathe([(0.17, 0), (0.17, 0.05), (0.12, 0.13), (0, 0.16)], 'peint', (0, s * 0.31, 0.68), 20, R(-s * 0.75, 'X'))
    tete(); coque([(0.02 + x, w, 1.08 + a, 1.08 + b, e) for x, w, a, b, e in lisse_([(-0.4, 0.22, -0.2, 0.24, 3), (-0.32, 0.38, -0.32, 0.36, 3.4), (0.0, 0.45, -0.36, 0.41, 3.6), (0.26, 0.42, -0.34, 0.38, 3.6), (0.38, 0.33, -0.27, 0.31, 3.4)])], 'peint', 34)
    coque([(0.02 + x, w, 1.08 + a, 1.08 + b, 3.6) for x, w, a, b in ((0.3, 0.37, -0.17, 0.27), (0.415, 0.355, -0.16, 0.26), (0.43, 0.33, -0.14, 0.24))], 'chrome', 32); coque([(0.02 + x, w, 1.08 + a, 1.08 + b, 3.6) for x, w, a, b in ((0.38, 0.32, -0.13, 0.23), (0.45, 0.31, -0.12, 0.22), (0.475, 0.26, -0.08, 0.18))], 'visiere', 32)
    for s in (-1, 1): ball(0.072, C(0.462, s * 0.14, 0.08), 'cyan', (0.35, 1, 1.5), 16); lathe([(0.13, 0), (0.15, 0.02), (0.15, 0.06), (0.1, 0.09), (0.06, 0.09), (0.05, 0.12), (0, 0.12)], 'chrome', C(0, s * 0.43, 0.02), 24, R(-s * PI / 2, 'X')); cyl(0.05, 0.05, 0.02, C(0, s * 0.545, 0.02), 'cyan', 16, R(-s * PI / 2, 'X'), 0)
    tube([C(0.475, y, -0.045 - 0.03 * math.cos(y * 14)) for y in [-0.1 + i * 0.025 for i in range(9)]], 0.013, 'cyan', 6)
    coque([(0.02 + x, 0.055, 1.08 + a, 1.08 + b, 3) for x, a, b in ((-0.36, 0.1, 0.34), (-0.1, 0.2, 0.46), (0.2, 0.2, 0.43), (0.34, 0.15, 0.33))], 'blanc', 14); lathe([(0.05, 0), (0.05, 0.04), (0.018, 0.07), (0.014, 0.3), (0, 0.3)], 'chrome', C(-0.05, 0.2, 0.36), 14, R(-0.2, 'X')); ball(0.062, C(-0.05, 0.27, 0.7), 'feu' if rouge else 'dore', seg=14); fin(portee=0.45)
def cybertype():
    buste('plomb', None, 'chrome', 'plomb', 'gris'); prism([(0, 0), (0.09, 0.05), (0.1, 0.28), (0, 0.36)], 0.5, 'chrome', (0.2, 0, 0.36), None, 0.03); cyl(0.085, 0.085, 0.02, (0.3, 0, 0.56), 'orange', 22, R(PI / 2, 'Y')); ring(0.11, 0.02, (0.305, 0, 0.56), 'violet', 28, 8, R(PI / 2, 'Y')); cyl(0.13, 0.15, 0.12, (0, 0, 0.82), 'gris', 20); [ring(0.145, 0.014, (0, 0, 0.85 + i * 0.035), 'violet' if i == 1 else 'noir', 22, 6) for i in range(3)]
    for s in (-1, 1): [lathe([(0.2 - i * 0.02, 0), (0.2 - i * 0.02, 0.03), (0.13, 0.12), (0, 0.15)], 'chrome', (0, s * (0.33 + i * 0.03), 0.72 - i * 0.09), 22, R(-s * 0.75, 'X')) for i in range(2)]; tube([(-0.2, s * 0.14, 0.4), (-0.28, s * 0.16, 0.66), (-0.14, s * 0.14, 0.9)], 0.03, 'noir', 8)
    tete(); ball(0.43, C(-0.02, 0, 0.05), 'chrome', (1.04, 1, 1.02), 32); lathe([(0.37, -0.3), (0.4, -0.27), (0.4, -0.2), (0.36, -0.17)], 'plomb', C(0, 0, 0), 32)
    coque([(0.02 + x, w, 1.08 + a, 1.08 + b, 3) for x, w, a, b in ((0.25, 0.33, -0.06, 0.19), (0.4, 0.29, -0.05, 0.18), (0.425, 0.25, -0.02, 0.15))], 'visiere', 28)
    for s in (-1, 1): ball(0.07, C(0.41, s * 0.13, 0.065), 'violet', (0.35, 1.5, 0.62), 16, R(s * 0.2, 'X')); lathe([(0.14, 0), (0.16, 0.02), (0.16, 0.06), (0.1, 0.1), (0, 0.1)], 'plomb', C(0, s * 0.39, 0.02), 26, R(-s * PI / 2, 'X')); ring(0.1, 0.02, C(0, s * 0.49, 0.02), 'violet', 26, 8, R(PI / 2, 'X')); [tube([C(0.36, s * (0.03 + i * 0.05), -0.13), C(0.34, s * (0.03 + i * 0.05), -0.23)], 0.012, 'noir', 6) for i in range(3)]
    for k in range(6): a = 0.55 - k * 0.32; prism([(-0.07, -0.05), (0.06, -0.05), (0.03, 0.17 + 0.07 * math.sin(k / 5 * PI)), (-0.1, 0.2 + 0.07 * math.sin(k / 5 * PI))], 0.05, 'chrome' if k % 2 else 'violet', C(math.sin(a) * 0.43 - 0.02, 0, 0.05 + math.cos(a) * 0.42), R(a, 'Y'), 0.012)
    fin(portee=0.45)
def protontype():
    buste('blanc', None, 'blanc', 'gris', 'gris'); ball(0.25, (0.13, 0, 0.5), 'peint', (0.6, 0.95, 1.0), 22); coque(lisse_([(0.27, 0.15, 0.36, 0.44, 3), (0.3, 0.14, 0.37, 0.43, 3)], 2), 'menthe', 18); [lathe([(0.15, 0), (0.15, 0.03), (0.1, 0.1), (0, 0.13)], 'peint', (0, s * 0.31, 0.69), 20, R(-s * 0.75, 'X')) for s in (-1, 1)]
    tete(); lathe([(0.34, -0.42), (0.4, -0.4), (0.41, -0.3), (0.38, -0.26), (0, -0.24)], 'gris', C(0, 0, 0), 32); ring(0.385, 0.035, C(0, 0, -0.26), 'peint', 36, 10); ring(0.36, 0.014, C(0, 0, -0.215), 'menthe', 36, 6)
    lathe([(0.12, -0.24), (0.1, -0.18), (0.05, -0.13), (0.03, -0.08), (0, -0.08)], 'chrome', C(0, 0, 0), 20); ball(0.15, C(0, 0, 0.06), 'menthe', seg=20)
    for col, r, a, b in (('rose', 0.28, 0.6, 0.4), ('menthe', 0.25, -0.7, -0.5), ('rose', 0.31, 1.4, 0.9)): q = R(a, 'X') @ R(b, 'Y'); ring(r, 0.012, C(0, 0, 0.06), col, 44, 6, q); ball(0.035, Vector(C(0, 0, 0.06)) + q @ Vector((r, 0, 0)), 'dore', seg=10)
    [ball(0.028, C(0.17, s * 0.06, 0.1), 'pupille', (0.5, 1, 1.7), 10) for s in (-1, 1)]; ball(0.46, C(0, 0, 0.05), 'verre_', seg=32, z0=-0.62)
    lathe([(0.05, 0), (0.05, 0.03), (0.016, 0.05), (0.012, 0.3), (0, 0.3)], 'chrome', C(-0.05, 0.16, 0.46), 12, R(-0.3, 'X')); ball(0.05, C(-0.05, 0.26, 0.76), 'rose', seg=12); fin(portee=0.4)
def leapfrog():
    buste('fourp', 'ventre', 'fourp', 'patte', 'tissu', 'foulard'); tete(); coque([(0.02 + x, w, 1.08 + a, 1.08 + b, 2.3) for x, w, a, b, e in lisse_([(-0.42, 0.18, -0.2, 0.12, 2), (-0.3, 0.42, -0.34, 0.27, 2), (0.0, 0.56, -0.39, 0.34, 2), (0.26, 0.48, -0.36, 0.22, 2), (0.42, 0.28, -0.26, 0.06, 2), (0.47, 0.1, -0.18, -0.02, 2)])], 'fourp', 36, angle=70)
    ball(0.42, C(0.07, 0, -0.2), 'ventre', (0.92, 1.1, 0.42), 26)
    for s in (-1, 1): ball(0.2, C(0.08, s * 0.24, 0.29), 'fourp', seg=20); oeil_(0.15, s * 0.245, 0.33, 0.15, 'iris_b', (1, s * 0.12, 0.1)); ball(0.205, C(0.08, s * 0.24, 0.3), 'fourf', (1.0, 1.0, 1.0), 20, R(-0.55, 'Y'), 0.42, 1); ball(0.06, C(0.33, s * 0.36, -0.12), 'rosep', (0.45, 1, 0.75), 12); ball(0.014, C(0.47, s * 0.05, 0.0), 'bouche', seg=6)
    P = [C(0.44 * math.cos(a * 0.9) + 0.03, math.sin(a) * 0.4, -0.16 + 0.12 * a * a) for a in [-1.1 + i * 0.137 for i in range(17)]]; tube(P, 0.018, 'bouche', 8); [ball(0.025, C(-0.1 + 0.1 * i, s * 0.3, 0.27 - 0.05 * i), 'fourf', (1, 1, 0.4), 8) for i in range(2) for s in (-1, 1)]
    corps(); ring(0.25, 0.07, (0, 0, 0.8), 'foulard', 28, 10, aplat=0.8); [tube([(0.2, 0.06 * i, 0.76), (0.32, 0.08 * i + 0.03, 0.66), (0.33, 0.1 * i + 0.05, 0.52)], [0.04, 0.06, 0.02], 'foulard', 8) for i in (0, 1)]; fin(portee=0.45)
def nonnon():
    buste('fourn', 'fourb', 'fourn', 'fourn', 'fourn', 'fourn'); tete(); ball(0.46, C(0, 0, 0), 'fourb', (0.99, 1.08, 0.95), 32); [ball(0.2, C(0.28, s * 0.22, -0.13), 'fourb', (0.8, 1, 0.85), 18) for s in (-1, 1)]
    for s in (-1, 1): ball(0.155, C(-0.04, s * 0.34, 0.36), 'fourn', (0.6, 1, 1), 18); ball(0.09, C(0.03, s * 0.34, 0.36), 'gris', (0.5, 1, 1), 14); ball(0.13, C(0.35, s * 0.18, 0.06), 'fourn', (0.55, 1.0, 1.35), 18, R(s * -0.5, 'X')); oeil_(0.39, s * 0.165, 0.075, 0.08, 'iris_n', (1, s * 0.1, 0.05))
    ball(0.17, C(0.37, 0, -0.14), 'fourb', (0.75, 1.15, 0.8), 18); ball(0.06, C(0.5, 0, -0.08), 'pupille', (0.7, 1.35, 0.85), 14); tube([C(0.5, 0, -0.12), C(0.5, 0, -0.18)], 0.012, 'bouche', 6); [tube([C(0.5, 0, -0.18), C(0.49, s * 0.05, -0.21), C(0.47, s * 0.1, -0.19)], 0.013, 'bouche', 6) for s in (-1, 1)]
    ring(0.42, 0.045, C(-0.02, 0, 0.21), 'foulard', 40, 10, R(-0.2, 'Y') @ Matrix.Diagonal((0.97, 1.05, 1, 1)), 1.3); ball(0.09, C(-0.46, 0, 0.25), 'foulard', seg=14); [tube([C(-0.47, s * 0.03, 0.24), C(-0.62, s * 0.1, 0.12), C(-0.66, s * 0.14, -0.12)], [0.05, 0.07, 0.025], 'foulard', 8) for s in (-1, 1)]; fin(portee=0.45)
def runner():
    buste('bleu', 'gant', 'bleu', 'fourn', 'tissu', 'foulard'); tete(); ball(0.44, C(-0.02, 0, 0.02), 'fourp', (0.98, 1.06, 0.95), 32)
    coque([(0.02 + x, w, 1.08 + a, 1.08 + b, 2.1) for x, w, a, b, e in lisse_([(0.2, 0.3, -0.3, 0.14, 2), (0.4, 0.17, -0.23, 0.04, 2), (0.56, 0.09, -0.17, -0.02, 2), (0.66, 0.045, -0.13, -0.05, 2)])], 'fourp', 24, angle=70); coque([(0.02 + x, w, 1.08 + a, 1.08 + b, 2.1) for x, w, a, b, e in lisse_([(0.16, 0.34, -0.33, -0.06, 2), (0.38, 0.19, -0.25, -0.075, 2), (0.56, 0.092, -0.18, -0.08, 2), (0.65, 0.05, -0.14, -0.08, 2)])], 'fourb', 24, angle=70); ball(0.062, C(0.67, 0, -0.06), 'pupille', (0.85, 1.1, 0.8), 14)
    for s in (-1, 1):
        with pose(T(C(-0.04, s * 0.24, 0.3)) @ R(-s * 0.28, 'X') @ R(-0.1, 'Y')): lathe([(0.16, 0), (0.155, 0.1), (0.1, 0.27), (0.055, 0.36)], 'fourp', seg=18, rot=Matrix.Diagonal((0.6, 1, 1, 1)), angle=70); lathe([(0.055, 0.36), (0.02, 0.45), (0, 0.47)], 'fourn', seg=18, rot=Matrix.Diagonal((0.6, 1, 1, 1)), angle=70); ball(0.1, (0.07, 0, 0.13), 'rosep', (0.3, 0.9, 1.7), 14)
        ball(0.17, C(0.13, s * 0.33, -0.12), 'fourb', (0.9, 0.75, 0.85), 16); [tube([C(0.1, s * 0.4, -0.14 + i * 0.06), C(0.0, s * 0.53, -0.2 + i * 0.09)], [0.05, 0.005], 'fourb', 8) for i in range(3)]; oeil_(0.33, s * 0.17, 0.09, 0.105, 'iris_v', (1, s * 0.15, 0.0)); ball(0.112, C(0.325, s * 0.172, 0.095), 'fourp', (1, 1, 1.12), 18, R(-0.62, 'Y') @ R(s * 0.35, 'X'), 0.45, 1); tube([C(0.42, s * 0.08, 0.235), C(0.36, s * 0.2, 0.275), C(0.28, s * 0.28, 0.25)], [0.012, 0.026, 0.01], 'fourn', 8)
    [tube([C(0.32, 0.03 * i, 0.4), C(0.24 - 0.06 * abs(i), 0.09 * i, 0.55), C(0.12, 0.12 * i, 0.56)], [0.06, 0.045, 0.006], 'fourp', 8) for i in (-1, 0, 1)]
    corps(); ring(0.24, 0.085, (0, 0, 0.82), 'echarpe', 28, 10, aplat=0.85); [tube([(-0.2, 0.05 + 0.08 * i, 0.82), (-0.45, 0.12 + 0.1 * i, 0.84), (-0.7, 0.12 + 0.14 * i, 0.76), (-0.92, 0.2 + 0.14 * i, 0.82)], [0.05, 0.07, 0.07, 0.03], 'echarpe', 10) for i in (0, 1)]
    P = [(-0.3, 0, 0.3), (-0.46, 0, 0.38), (-0.62, 0, 0.56), (-0.72, 0, 0.8), (-0.74, 0, 1.02)]; tube(P, [0.08, 0.13, 0.19, 0.21, 0.165], 'fourp', 16); tube([(-0.74, 0, 1.0), (-0.72, 0, 1.14), (-0.66, 0, 1.28)], [0.168, 0.12, 0.01], 'fourb', 16); fin(portee=0.45)
def draftpunk():
    buste('peint', None, 'peint', 'plomb', 'gris', 'plomb'); prism([(0, 0), (0.08, 0.1), (0.1, 0.3), (0.02, 0.42)], 0.46, 'peint', (0.2, 0, 0.36), None, 0.04); prism([(-0.02, 0), (0.02, 0), (0.02, 0.26), (-0.02, 0.26)], 0.05, 'or_', (0.31, 0, 0.44), None, 0.008); prism([(-0.02, 0), (0.02, 0), (0.02, 0.05), (-0.02, 0.05)], 0.22, 'or_', (0.31, 0, 0.58), None, 0.008); ring(0.3, 0.035, (-0.02, 0, 0.3), 'or_', 32, 8, Matrix.Diagonal((0.92, 1.1, 1, 1)))
    for s in (-1, 1): [(lathe([(0.21 - i * 0.02, 0), (0.21 - i * 0.02, 0.025), (0.14, 0.12), (0, 0.15)], 'peint', (0, s * (0.33 + i * 0.035), 0.73 - i * 0.1), 22, R(-s * 0.75, 'X')), ring(0.205 - i * 0.02, 0.013, (0, s * (0.33 + i * 0.035), 0.73 - i * 0.1), 'or_', 24, 6, R(-s * 0.75, 'X'))) for i in range(2)]
    tete(); lathe([(0.3, -0.42), (0.38, -0.38), (0.42, -0.2), (0.44, 0.0), (0.43, 0.18), (0.36, 0.34), (0.22, 0.44), (0.0, 0.47)], 'peint', C(0, 0, 0), 36, None, 30); ring(0.4, 0.03, C(0, 0, -0.35), 'or_', 36, 8); prism([(0.2, -0.34), (0.5, -0.22), (0.52, 0.0), (0.44, 0.02), (0.2, 0.02)], 0.5, 'peint', C(0, 0, 0), None, 0.05)
    prism([(0.2, 0.0), (0.475, 0.0), (0.475, 0.1), (0.2, 0.1)], 0.6, 'visiere', C(0, 0, 0), None, 0.02); prism([(0.15, 0.1), (0.5, 0.09), (0.46, 0.18), (0.3, 0.3), (0.15, 0.3)], 0.56, 'peint', C(0, 0, 0), None, 0.05); [ball(0.034, C(0.468, s * 0.12, 0.05), 'dore', (0.5, 1.7, 0.8), 12) for s in (-1, 1)]; [cyl(0.014, 0.014, 0.02, C(0.5, s * (0.07 + 0.06 * (i % 3)), -0.17 + 0.06 * (i // 3)), 'noir', 8, R(PI / 2, 'Y'), 0) for i in range(6) for s in (-1, 1)]
    for s in (-1, 1): cyl(0.09, 0.09, 0.04, C(0.05, s * 0.42, 0.06), 'or_', 20, R(-s * PI / 2, 'X')); [ball(0.016, C(0.18 - i * 0.12, s * 0.44, -0.22), 'or_', seg=8) for i in range(4)]
    coque([(0.02 + x, 0.032, 1.08 + a, 1.08 + b, 3) for x, a, b in ((0.42, 0.14, 0.24), (0.24, 0.32, 0.46), (0.0, 0.4, 0.55), (-0.26, 0.3, 0.46), (-0.4, 0.1, 0.24))], 'or_', 12)
    for i in range(5): a = i * 0.24; tube([C(-0.02 - 0.05 * i, 0, 0.5 - 0.01 * i), C(-0.14 - 0.09 * i, 0.03 * (-1) ** i, 0.76 - 0.04 * i), C(-0.36 - 0.08 * i, 0.05 * (-1) ** i, 0.72 - 0.12 * i), C(-0.5 - 0.05 * i, 0.03 * (-1) ** i, 0.44 - 0.13 * i)], [0.05, 0.12, 0.12, 0.015], 'foulard' if i % 2 == 0 else 'jaune_', 10)
    fin(portee=0.45)
PAL['jaune_'] = ('sombre', '#ffb52e'); PAL['verre_'] = ('verre', '#ffffff')
# ------------------------------------------------------------------ décors : arbres et montagnes (mètres ; la montagne a un rayon et une hauteur de 1)
import random
PAL.update(f1=('feuille', '#4f8f2a'), f2=('feuille', '#66a834'), f3=('feuille', '#7fbd40'), f0=('feuille', '#254a16'), g0=('feuille', '#6a2a0a'), g1=('feuille', '#d9731c'), g2=('feuille', '#e8982a'), g3=('feuille', '#c9501a'), j0=('feuille', '#143813'), j1=('feuille', '#2f7d28'), j2=('feuille', '#4a9a30'), j3=('feuille', '#69b338'), p1=('aiguille', '#2c5c30'), p2=('aiguille', '#386f38'), p3=('aiguille', '#1f4526'), neige=('aiguille', '#f4f8ff'), ecorce=('tronc', '#6b4c34'), ecorce2=('tronc', '#8a6a4a'), palme=('palme', '#5fa52c'), palme2=('palme', '#7dbb3a'), nervure=('palme', '#a8b852'), noix=('tronc', '#5a3b1c'), roc=('mont', '#8d8a86'), roc2=('mont', '#6f6e70'), sapinm=('mont', '#4c6b3c'), pre=('mont', '#7d9a55'), neigem=('mont', '#f2f6fc'))
def tronc(h, r, branches, graine, racines=5, col='ecorce'):
    rn = random.Random(graine); P = [(math.sin(i * 0.9 + graine) * r * 0.35 * i / 6, math.cos(i * 1.3 + graine) * r * 0.35 * i / 6, h * i / 6) for i in range(7)]; tube(P, [r * (1.25 if i == 0 else 1 - 0.09 * i) for i in range(7)], col, 9)
    for i in range(racines): a = i * TAU / racines + rn.random(); tube([(math.cos(a) * r * 1.9, math.sin(a) * r * 1.9, -0.1), (math.cos(a) * r * 1.15, math.sin(a) * r * 1.15, r * 0.5), (math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, r * 2.2)], [r * 0.18, r * 0.42, r * 0.3], col, 6)
    for a, z, L in branches: tube([(0, 0, h * z), (math.cos(a) * L * 0.5, math.sin(a) * L * 0.5, h * z + L * 0.35), (math.cos(a) * L, math.sin(a) * L, h * z + L * 0.95)], [r * 0.5, r * 0.36, r * 0.18], col, 6)
def chene(cols=('f1', 'f2', 'f3'), coeur='f0', g=1):
    tronc(6.4, 0.5, [(a, 0.6 + 0.06 * i, 2.1) for i, a in enumerate((0.3, 2.3, 4.4, 5.5))], g); B = [(0, 0, 8.0, 2.3), (1.9, 0.5, 6.7, 1.9), (-1.6, 1.3, 6.9, 1.8), (-0.9, -1.8, 6.5, 1.8), (1.2, -1.5, 7.3, 1.5), (0.4, 1.9, 7.4, 1.5)]; feuillage(B, 1050, 0.78, cols, g, coeur); fin(portee=3)
def peuplier(): tronc(5, 0.34, [], 4, 4); feuillage([(0, 0, 4.4, 1.15), (0.1, 0.1, 6.1, 1.45), (-0.1, 0, 7.9, 1.4), (0.05, -0.05, 9.6, 1.15), (0, 0, 11.1, 0.75)], 800, 0.62, ('f1', 'f2', 'f2', 'f3'), 5, 'f0'); fin(portee=3)
def buisson(cols=('f1', 'f2', 'f3'), coeur='f0'): feuillage([(0, 0, 1.0, 1.7), (1.4, 0.4, 0.7, 1.2), (-1.2, 0.9, 0.7, 1.25), (-0.3, -1.4, 0.7, 1.25)], 420, 0.66, cols, 9, coeur); fin(portee=2)
def geant(): tronc(16, 1.15, [(a, 0.72 + 0.04 * i, 5.4) for i, a in enumerate((0.3, 1.7, 2.9, 4.2, 5.4))], 11, 7); feuillage([(0, 0, 18.6, 5.0), (5.0, 1.2, 17.2, 3.7), (-4.4, 3.2, 17.4, 3.6), (-3.2, -4.4, 16.8, 3.7), (3.2, -4.0, 18.0, 3.3), (1.4, 5.0, 18.2, 3.2)], 1400, 1.6, ('j1', 'j2', 'j3'), 12, 'j0'); fin(portee=7)
def moyen(): chene(('j1', 'j2', 'j3'), 'j0', 17)
def sapin(neige=False, g=7):
    rn = random.Random(g); tube([(0, 0, -0.2), (0, 0, 3), (0, 0, 11)], [0.42, 0.34, 0.05], 'ecorce', 8); N = 8
    for k in range(N):
        t = k / (N - 1); z = 1.9 + 8.6 * t ** 0.95; R0 = 3.1 * (1 - t) ** 0.9 + 0.45; h = 2.3 - 0.9 * t; m = 26; tr = rn.random() * 6
        def jupe(r0, h0, dz, col, e=1.0):
            v = [(0, 0, z + h0)]; 
            for q, b in ((0.42, 0.5), (0.78, 0.2), (1.0, 0.0)):
                for i in range(m): a = i * TAU / m + tr; d = (0.72 if i % 2 else 1.0) if q > 0.9 else (0.88 if i % 2 else 1); j = 1 + 0.12 * math.sin(i * 2.7 + k * 1.9); v.append((math.cos(a) * r0 * q * d * j, math.sin(a) * r0 * q * d * j, z + dz + b * h0 - (0.28 * r0 * 0.3 if (q > 0.9 and i % 2 == 0) else 0)))
            f = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)] + [(1 + c * m + i, 1 + (c + 1) * m + i, 1 + (c + 1) * m + (i + 1) % m, 1 + c * m + (i + 1) % m) for c in range(2) for i in range(m)]; make(v, f, col, angle=80)
        jupe(R0, h, 0, ('p1', 'p2', 'p3')[k % 3])
        if neige: jupe(R0 * 0.84, h + 0.3, 0.27, 'neige')
    fin(portee=1.6, force=0.95)
def palmier(h, pli, g):
    rn = random.Random(g); P = [(pli * (i / 10) ** 2, 0, h * i / 10) for i in range(11)]; tube(P, [0.5, 0.36, 0.32, 0.3, 0.29, 0.28, 0.27, 0.26, 0.25, 0.25, 0.27], 'ecorce2', 10)
    for i in range(1, 26): t = i / 26; ring(0.33 - 0.075 * t if t > 0.1 else 0.38, 0.035, (pli * t * t, 0, h * t), 'ecorce', 10, 4, R(math.atan2(2 * pli * t, h), 'Y'))
    top = Vector(P[-1]); [ball(0.24, top + Vector((math.cos(k * 1.4) * 0.36, math.sin(k * 1.4) * 0.36, -0.28)), 'noix', seg=8) for k in range(5)]; ball(0.34, top, 'ecorce2', (1, 1, 1.3), 8)
    for k in range(13):
        a = k * TAU / 13 + rn.uniform(-0.15, 0.15); L = rn.uniform(4.2, 5.4); up = (0.9, 0.55, 0.25)[k % 3]; q = R(a, 'Z'); pt = lambda t: top + q @ Vector((L * t * (1 - 0.12 * t), 0, math.sin(t * 1.5) * up * 2.2 - t * t * (2.6 + 1.2 * (k % 3 == 2)))); tube([pt(i / 7) for i in range(8)], [0.06 - 0.007 * i for i in range(8)], 'nervure', 4)
        v, f = [], []
        for i in range(17):
            t = 0.08 + i * 0.054; p = pt(t); d = (pt(t + 0.03) - p).normalized(); s0 = q @ Vector((0, 1, 0)); w = 1.25 * math.sin(math.pi * (0.12 + 0.86 * t)) + 0.1
            for s in (-1, 1): b = len(v); e = s0 * s; v += [p, p + d * 0.27, p + e * w + d * 0.75 - Vector((0, 0, 0.42 * w)), p + e * w * 0.6 + d * 0.25 - Vector((0, 0, 0.16 * w))]; f += [(b, b + 1, b + 2, b + 3)]
        make(v, f, 'palme' if k % 2 else 'palme2', angle=10)
    fin(portee=1.8, force=0.6)
def montagne(g):
    """massif : crêtes et ravines, forêt en bas, roche, neige en haut"""
    N, K = 88, 34; v, zz = [(0, 0, 0)], []; o = Vector((g * 7.3, g * 3.1, 0)); pics = [(0, 0, 1.0, 1.0), (0.4, 0.16, 0.68, 0.62), (-0.34, 0.3, 0.6, 0.66), (-0.12, -0.42, 0.52, 0.6)]
    def h(x, y):
        p = Vector((x, y, 0)); w = noise.noise_vector(p * 2.2 + o) * 0.13; x2, y2 = x + w.x, y + w.y; b = max(H * max(0, 1 - math.hypot(x2 - a, y2 - c) / r) ** 1.15 for a, c, H, r in pics); rd = sum((1 - abs(noise.noise(Vector((x2, y2, 0.3)) * f + o)) * 2) * q for f, q in ((4, 0.5), (9, 0.25), (19, 0.12))); return max(-0.05, b * (0.72 + 0.42 * rd) + 0.02 * noise.noise(p * 25 + o)) * min(1, (1 - math.hypot(x, y)) * 5 + 0.0)
    v[0] = (0, 0, h(0, 0))
    for j in range(1, K + 1):
        r = (j / K) ** 1.1
        for i in range(N): a = i * TAU / N + j * 0.03; x, y = math.cos(a) * r, math.sin(a) * r; v.append((x, y, h(x, y) - (0.12 if j == K else 0)))
    f = [(0, 1 + i, 1 + (i + 1) % N) for i in range(N)] + [(1 + (j - 1) * N + i, 1 + j * N + i, 1 + j * N + (i + 1) % N, 1 + (j - 1) * N + (i + 1) % N) for j in range(1, K) for i in range(N)]; b = len(_cur['v']); _cur['v'] += v
    for q in f:
        P = [Vector(v[i]) for i in q]; n = (P[1] - P[0]).cross(P[2] - P[0]).normalized(); z = sum(p.z for p in P) / len(P); e = z + 0.09 * noise.noise(P[0] * 9 + o); up = abs(n.z); col = 'neigem' if e > 0.46 and up > 0.36 else ('roc2' if up < 0.42 else 'roc') if e > 0.27 or up < 0.4 else 'sapinm' if e > 0.07 else 'pre'
        _cur['f'].append([b + i for i in q]); _cur['fm'].append('mont'); _cur['ft'].append(PAL[col][1]); _cur['fp'].append(0); _cur['fs'].append((True, 42))
    fin(portee=0.35, force=0.8)
ROUES = dict(comete=((0.36, 0.32, 0), (0.45, 0.44, 0)), fleche=((0.33, 0.28, 0), (0.48, 0.5, 0)), buggy=((0.5, 0.42, 1), (0.56, 0.5, 1)), mastodonte=((0.42, 0.4, 0), (0.56, 0.58, 0)))
TOUT = dict(comete=comete, fleche=fleche, buggy=buggy, mastodonte=mastodonte, jordan=lambda: robot(True), marine=lambda: robot(False), cybertype=cybertype, protontype=protontype, leapfrog=leapfrog, nonnon=nonnon, runner=runner, draftpunk=draftpunk,
    chene=chene, chene_or=lambda: chene(('g1', 'g2', 'g3'), 'g0', 2), peuplier=peuplier, buisson=buisson, buisson_j=lambda: buisson(('j1', 'j2', 'j3'), 'j0'), geant=geant, moyen=moyen, sapin=sapin, sapin_neige=lambda: sapin(True), palmier0=lambda: palmier(10.5, 1.6, 3), palmier1=lambda: palmier(12.5, 2.8, 4), montagne0=lambda: montagne(1), montagne1=lambda: montagne(4))
DECORS = 'chene chene_or peuplier buisson buisson_j geant moyen sapin sapin_neige palmier0 palmier1 montagne0 montagne1'.split()
for k, (a, b) in ROUES.items(): TOUT['roue_av_' + k] = lambda a=a: roue(*a); TOUT['roue_ar_' + k] = lambda b=b: roue(*b)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; noms = a[1:] or list(TOUT)
    for n in noms:
        FIN[:] = [1, 9] if n in DECORS else [2, 1.8]
        try: debut(n); TOUT[n]()
        except Exception: import traceback; traceback.print_exc(); print('##', n, 'KO')
    if not a[1:]: ecrire(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'kart', 'models', 'pieces.bin'))
    if a: planche(a[0], [n for n in noms if n in MODELES], 4)
