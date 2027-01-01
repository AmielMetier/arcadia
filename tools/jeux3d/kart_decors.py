"""Décors posés au bord des circuits de Cyber Kart GP (et trophée du podium), lus par kart.py ; posés par « habillage » dans kart/index.html.
En mètres, posés sur z = 0 (pied un peu enterré), l'avant (+x) regarde la piste. Matières : « teinte » prend la couleur donnée à chaque exemplaire."""
import random
from atelier import *
from atelier import _cur
from kart_pilotes import fondre
PAL.update(d_teinte=('teinte', '#ffffff'), d_teintef=('teinte', '#b9b9b9'), d_blanc=('sombre', '#f5f3ee'), d_rouge=('sombre', '#e5352f'), d_bleu=('sombre', '#2f6bff'), d_jaune=('sombre', '#ffc928'), d_orange=('sombre', '#ff8a1f'), d_rose=('sombre', '#ff6fa8'), d_violet=('sombre', '#8a4bd8'), d_vert=('sombre', '#4fae3c'), d_vertf=('sombre', '#2c6b2a'),
    d_bois=('sombre', '#9a6236'), d_boisf=('sombre', '#5f3a20'), d_noir=('sombre', '#1c1d24'), d_gris=('sombre', '#8d929e'), d_pierre=('sombre', '#9c9486'), d_pierref=('sombre', '#6e675d'), d_mousse=('sombre', '#6b8f3a'), d_neige=('satin', '#f4f9ff'), d_glace=('lisse', '#7fd0ff'), d_glacec=('lisse', '#c9f0ff'), d_or=('chrome', '#ffc23a'), d_acier=('chrome', '#b9c2d0'),
    d_fen=('lueur', '#ffb648'), d_cyan=('lueur', '#35e6ff'), d_magenta=('lueur', '#ff3fd0'), d_lime=('lueur', '#9dff4a'), d_violetl=('lueur', '#9a5bff'), d_feu=('lueur', '#ff7a1a'), d_cristal=('lisse', '#a77bff'), d_paille=('sombre', '#e3bf62'), d_corail=('satin', '#ff6a5a'), d_corail2=('satin', '#ffa73d'), d_corail3=('satin', '#e04fb0'), d_nacre=('satin', '#ffe3d3'), d_sable=('sombre', '#ecd39a'), d_tombe=('sombre', '#6f7488'), d_ardoise=('sombre', '#3b2f55'), d_mur=('sombre', '#4a4258'), d_arbre=('sombre', '#3a2c36'), d_citr=('satin', '#ff7d1a'), d_cire=('satin', '#f4ead0'))
rn = random.Random(7)
def pt(x, y, z): return Vector((x, y, z))
# ---- Grand Circuit
def ballon():
    """montgolfière : l'enveloppe à côtes, moitié teinte, moitié blanche"""
    P = [(1.1, 5.0), (2.2, 6.2), (4.2, 8.6), (5.6, 11.6), (5.9, 14.0), (5.3, 16.6), (3.6, 18.7), (1.5, 19.7), (0, 19.9)]
    for k in range(12):
        v = []; n = 5
        for r, z in P:
            for j in range(n): a = (k + j / (n - 1)) * TAU / 12; b = r * (1 + 0.05 * math.sin(j / (n - 1) * PI)); v.append((math.cos(a) * b, math.sin(a) * b, z))
        make(v, [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n - 1)], ('d_teinte', 'd_blanc')[k % 2], angle=80)
    ring(1.1, 0.12, (0, 0, 5.0), 'd_boisf', 20, 6); box(1.7, 1.7, 1.3, (0, 0, 0.6), 'd_bois', 0.15); ring(0.9, 0.13, (0, 0, 1.9), 'd_boisf', 4, 6, R(PI / 4, 'Z')); [tube([(x * 0.75, y * 0.75, 1.9), (x * 0.9, y * 0.9, 5.0)], 0.04, 'd_boisf', 5) for x in (-1, 1) for y in (-1, 1)]; ball(0.35, (0, 0, 3.2), 'd_feu', (1, 1, 1.6), 10); fin(sol=False, portee=2)
def pneus():
    """barrière de piles de pneus"""
    for i in range(5):
        for k in range(4): ring(0.5, 0.24, ((i % 2) * 0.25, (i - 2) * 1.12, 0.22 + k * 0.42), 'd_teinte' if (i + k) % 2 else 'd_blanc', 16, 7, None, 0.9)
    fin(portee=0.6)
def tente():
    """stand de course à toit rayé"""
    for k in range(10):
        y0, y1 = -3 + k * 0.6, -2.4 + k * 0.6; c = ('d_teinte', 'd_blanc')[k % 2]; make([(-2, y0, 3.5), (-2, y1, 3.5), (0, y1, 4.5), (0, y0, 4.5), (2.5, y1, 3.1), (2.5, y0, 3.1), (2.5, y0, 2.6), (2.5, (y0 + y1) / 2, 2.45), (2.5, y1, 2.6)], [(0, 1, 2, 3), (3, 2, 4, 5), (5, 4, 8, 7, 6), (3, 2, 1, 0), (5, 4, 2, 3)], c, angle=20)
    [cyl(0.08, 0.08, 3.6, (x, y, -0.2), 'd_acier', 10) for x in (-1.9, 2.3) for y in (-2.9, 2.9)]; box(0.9, 5.4, 1.15, (1.3, 0, 0), 'd_teinte', 0.08); box(1.1, 5.7, 0.12, (1.3, 0, 1.15), 'd_blanc', 0.05); box(0.15, 5.8, 3.3, (-1.9, 0, 0), 'd_gris', 0.05); [cyl(0.22, 0.18, 0.5, (1.2, -2 + i, 1.27), ('d_rouge', 'd_jaune', 'd_bleu')[i % 3], 12) for i in range(5)]; fin(portee=1)
def fanion():
    """grande voile publicitaire"""
    cyl(0.5, 0.45, 0.25, (0, 0, -0.05), 'd_noir', 16); P = [(0, 0, 0), (0, 0, 4.6), (0, 0.25, 5.5), (0, 0.85, 6.0), (0, 1.35, 5.9)]; tube(P, [0.06, 0.05, 0.04, 0.03, 0.02], 'd_acier', 6)
    L = [(0.05, 0.9), (0.9, 1.1), (1.15, 2.6), (1.3, 4.2), (1.35, 5.6), (1.0, 5.95), (0.5, 5.8), (0.12, 4.9)]; v = [(s * 0.02 + 0.1 * math.sin(z * 1.1) * y, y, z) for s in (-1, 1) for y, z in L]; n = len(L); make(v, [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], 'd_teinte'); make([(s * 0.045 + 0.1 * math.sin(z * 1.1) * y, y, z) for s in (-1, 1) for y, z in ((0.12, 2.9), (1.1, 3.3), (1.12, 3.9), (0.12, 3.5))], [(0, 1, 2, 3), (7, 6, 5, 4)], 'd_blanc'); fin(portee=0.6)
def fleurs():
    """massif de fleurs"""
    fondre(lambda: [ball(0.55, (x, y, 0.15), 'd_vert', (1, 1, 0.75), 10) for x, y in ((0, 0), (0.5, 0.9), (-0.3, -1.0), (0.3, 1.9), (0.1, -2.0), (0.6, -0.5))], 'd_vertf', 0.09, 2, 420)
    for i in range(46): y = rn.uniform(-2.5, 2.4); x = rn.uniform(-0.4, 0.9); z = 0.55 + rn.uniform(-0.12, 0.25); c = ('d_teinte', 'd_teinte', 'd_blanc', 'd_jaune')[i % 4]; lathe([(0.02, 0), (0.17, 0.07), (0.1, 0.1), (0, 0.06)], c, (x, y, z), 6, R(rn.uniform(-0.5, 0.5), 'X') @ R(rn.uniform(0, 0.8), 'Y'), 80)
    fin(portee=0.5)
def paille():
    """bottes de paille"""
    for y, z, r in ((-1.0, 0, 0), (1.0, 0, 0.1), (0.05, 1.0, -0.08)):
        with pose(T((0, y, z)) @ R(r, 'Z')): box(1.1, 1.85, 0.98, (0, 0, 0), 'd_paille', 0.14, None, None, 2, 0.5); [box(1.14, 0.07, 1.0, (0, s * 0.5, 0), 'd_teinte', 0.03) for s in (-1, 1)]
    fin(portee=0.6)
def trophee():
    """coupe du vainqueur (podium)"""
    cyl(0.34, 0.3, 0.14, (0, 0, 0), 'd_noir', 32, None, 0.03); cyl(0.27, 0.25, 0.1, (0, 0, 0.14), 'd_noir', 32, None, 0.02); lathe([(0.2, 0.24), (0.1, 0.3), (0.06, 0.42), (0.09, 0.48), (0.06, 0.54), (0.16, 0.62), (0.32, 0.8), (0.38, 1.05), (0.41, 1.22), (0.38, 1.22), (0.3, 0.9), (0, 0.7)], 'd_teinte_or', (0, 0, 0), 40, None, 50)
    for s in (-1, 1): tube([(0, s * 0.36, 1.1), (0, s * 0.56, 1.12), (0, s * 0.58, 0.92), (0, s * 0.42, 0.76), (0, s * 0.27, 0.74)], 0.035, 'd_teinte_or', 10)
    P = [(math.sin(i * PI / 5) * 0.15 * (1 if i % 2 == 0 else 0.45), math.cos(i * PI / 5) * 0.15 * (1 if i % 2 == 0 else 0.45)) for i in range(10)]; prism(P, 0.05, 'd_blanc', (0.36, 0, 0.98), R(PI / 2, 'Z') @ R(0.2, 'X'), 0.01); fin(portee=0.3)
PAL['d_teinte_or'] = ('chromet', '#ffffff')
# ---- Whisky Peak
def chalet():
    """chalet enneigé, fenêtres allumées"""
    box(5.4, 7.4, 1.0, (0, 0, -0.5), 'd_pierref', 0.1); [cyl(0.24, 0.24, 7.6, (s * 2.5, -3.8, 0.7 + k * 0.45), ('d_bois', 'd_boisf')[k % 2], 10, R(-PI / 2, 'X')) for k in range(7) for s in (-1, 1)]; [cyl(0.24, 0.24, 5.4, (-2.7, s * 3.5, 0.7 + k * 0.45), ('d_bois', 'd_boisf')[k % 2], 10, R(PI / 2, 'Y')) for k in range(7) for s in (-1, 1)]; box(4.9, 6.9, 3.2, (0, 0, 0.5), 'd_bois', 0)
    [prism([(-2.5, 3.6), (2.5, 3.6), (0, 6.3)], 0.25, 'd_bois', (0, s * 3.4, 0), None, 0.03) for s in (-1, 1)]; prism([(-3.5, 3.05), (0, 6.5), (3.5, 3.05), (3.5, 3.3), (0, 6.8), (-3.5, 3.3)], 8.6, 'd_boisf', bevel=0.04); fondre(lambda: prism([(-3.55, 3.2), (0, 6.65), (3.55, 3.2), (3.65, 3.55), (0, 7.3), (-3.65, 3.55)], 8.8, 'd_neige', bevel=0.1), 'd_neige', 0.14, 4, 700)
    box(0.2, 1.3, 2.2, (2.65, 0, 0.5), 'd_teinte', 0.05); [(box(0.16, 1.3, 1.1, (2.68, s * 2.1, 1.5), 'd_boisf', 0.03), box(0.08, 1.05, 0.85, (2.76, s * 2.1, 1.62), 'd_fen', 0.01), box(0.14, 0.07, 0.9, (2.79, s * 2.1, 1.6), 'd_boisf', 0), box(0.16, 0.35, 1.15, (2.72, s * 2.1 - 0.85, 1.48), 'd_teinte', 0.03), box(0.16, 0.35, 1.15, (2.72, s * 2.1 + 0.85, 1.48), 'd_teinte', 0.03)) for s in (-1, 1)]; box(0.9, 0.9, 2.2, (-1.3, 1.8, 5.2), 'd_pierre', 0.06); ball(0.6, (-1.3, 1.8, 7.4), 'd_neige', (1, 1, 0.4), 12); fin(portee=1.6)
def bonhomme():
    fondre(lambda: (ball(1.05, (0, 0, 0.75), 'd_neige', seg=20), ball(0.75, (0, 0, 2.1), 'd_neige', seg=18), ball(0.56, (0.02, 0, 3.15), 'd_neige', seg=18)), 'd_neige', 0.07, 2, 900); [ball(0.085, (0.49, s * 0.19, 3.33), 'd_noir', seg=8) for s in (-1, 1)]; [ball(0.08, (0.72 - 0.06 * i, 0, 2.45 - 0.3 * i), 'd_noir', seg=8) for i in range(3)]; lathe([(0.1, 0), (0.07, 0.3), (0, 0.65)], 'd_orange', (0.5, 0, 3.15), 10, R(PI / 2, 'Y'))
    [ball(0.045, (0.5 - 0.02 * abs(i), 0.09 * i, 2.9 + 0.02 * i * i), 'd_noir', seg=6) for i in range(-2, 3)]; ring(0.5, 0.15, (0, 0, 2.72), 'd_teinte', 22, 8); tube([(0.45, 0.25, 2.7), (0.68, 0.35, 2.3), (0.72, 0.36, 1.8)], [0.13, 0.16, 0.13], 'd_teinte', 8); lathe([(0.75, 0), (0.75, 0.08), (0.48, 0.1), (0.45, 0.75), (0, 0.78)], 'd_noir', (0, 0, 3.55), 20, R(0.12, 'X')); ring(0.47, 0.06, (0, 0, 3.72), 'd_teinte', 20, 6, None, 1.4)
    for s in (-1, 1): a = pt(0, s * 0.65, 2.3); b = pt(0.2, s * 1.7, 2.9); tube([a, a.lerp(b, 0.5) - pt(0, 0, 0.1), b], [0.07, 0.055, 0.04], 'd_boisf', 6); [tube([b, b + pt(0.1 * k, s * 0.3, 0.25 + 0.1 * k)], 0.03, 'd_boisf', 5) for k in (-1, 1)]
    fin(portee=0.9)
def cristal():
    """bouquet de cristaux de glace (ou de néon : même forme, teinte)"""
    for i, (x, y, a, b, h, r) in enumerate(((0, 0, 0, 0.05, 5.2, 0.75), (0.5, 0.8, -0.35, 0.2, 3.6, 0.55), (-0.3, -0.9, 0.4, -0.1, 3.9, 0.6), (0.7, -0.5, 0.2, 0.5, 2.6, 0.45), (-0.5, 0.7, -0.5, -0.3, 2.4, 0.42), (0.2, 1.5, -0.7, 0.1, 1.9, 0.34), (0.3, -1.6, 0.75, 0.2, 2.0, 0.34))): q = R(a, 'X') @ R(b, 'Y') @ R(i, 'Z'); make([(math.cos(k * TAU / 6) * r * s, math.sin(k * TAU / 6) * r * s, z) for s, z in ((0.8, -0.5), (1, h * 0.68), (0.02, h)) for k in range(6)], [(j * 6 + k, j * 6 + (k + 1) % 6, j * 6 + 6 + (k + 1) % 6, j * 6 + 6 + k) for j in range(2) for k in range(6)], ('d_lumi', 'd_lumi2')[i % 2], 0, 2, T((x, y, 0)) @ q, None, 10)
    fin(portee=1.2)
PAL['d_lumi'] = ('lumi', '#ffffff'); PAL['d_lumi2'] = ('lumi', '#b8c8d8')
def lanterne():
    """réverbère de montagne avec couronne de neige"""
    cyl(0.16, 0.12, 4.4, (0, 0, -0.2), 'd_noir', 12); cyl(0.4, 0.3, 0.4, (0, 0, -0.1), 'd_noir', 12); tube([(0, 0, 4.0), (0.5, 0, 4.6), (1.1, 0, 4.5)], 0.07, 'd_noir', 8); cyl(0.3, 0.36, 0.55, (1.1, 0, 3.6), 'd_fen', 6, None, 0); cyl(0.46, 0.1, 0.35, (1.1, 0, 4.15), 'd_noir', 6, None, 0.02); cyl(0.3, 0.34, 0.1, (1.1, 0, 3.5), 'd_noir', 6, None, 0.01); ring(0.45, 0.14, (0.16, 0, 2.7), 'd_vertf', 20, 8, R(PI / 2, 'Y')); tube([(0.3, -0.3, 2.35), (0.36, 0, 2.25), (0.3, 0.3, 2.35)], 0.11, 'd_teinte', 6); fin(portee=0.6)
def tonneaux():
    for y, z, a in ((-0.95, 0.8, 0), (0.95, 0.8, 0), (0, 2.3, 0)):
        with pose(T((-0.9, y, z)) @ R(PI / 2, 'Y')): lathe([(0.62, 0), (0.8, 0.45), (0.86, 0.9), (0.8, 1.35), (0.62, 1.8), (0.55, 1.78), (0, 1.75)], 'd_bois', seg=20, angle=50); [ring(r, 0.05, (0, 0, h), 'd_noir', 22, 6, None, 1.6) for h, r in ((0.3, 0.76), (0.72, 0.85), (1.1, 0.85), (1.5, 0.76))]; cyl(0.34, 0.34, 0.04, (0, 0, 1.76), 'd_teinte', 18, None, 0)
    fondre(lambda: ball(0.7, (0, 0, 3.08), 'd_neige', (1.2, 0.9, 0.35)), 'd_neige', 0.08, 2, 160); fin(portee=0.8)
# ---- Jungle
def totem():
    """totem à trois visages"""
    for k, (c, c2) in enumerate((('d_teinte', 'd_jaune'), ('d_bois', 'd_rouge'), ('d_vert', 'd_orange'))):
        z = k * 2.0; box(1.7, 1.7, 1.95, (0, 0, z), 'd_bois' if k != 1 else 'd_boisf', 0.18, None, None, 2, 0.6); box(0.25, 1.5, 0.28, (0.85, 0, z + 1.5), c, 0.06); [(box(0.16, 0.48, 0.36, (0.88, s * 0.4, z + 1.05), 'd_blanc', 0.08), ball(0.13, (0.98, s * 0.38, z + 1.2), 'd_noir', (0.5, 1, 1), 8)) for s in (-1, 1)]; prism([(0, 0), (0.45, 0.05), (0, 0.6)], 0.34, c2, (0.82, 0, z + 0.65), None, 0.05); box(0.16, 1.1, 0.34, (0.86, 0, z + 0.2), 'd_rouge' if k % 2 == 0 else 'd_noir', 0.05); [prism([(-0.07, 0), (0.07, 0), (0, 0.18 if i % 2 else -0.18)], 0.12, 'd_blanc', (0.96, -0.4 + i * 0.2, z + 0.28 + (0 if i % 2 else 0.2)), R(PI / 2, 'Z'), 0) for i in range(5)]
    [prism([(0, 0), (2.2, 0.9), (2.0, 0.2), (1.7, -0.1), (1.4, -0.5), (0.9, -0.5), (0, -0.7)], 0.16, 'd_teinte', (0, s * 0.8, 5.3), R(s * PI / 2, 'Z'), 0.04) for s in (-1, 1)]; [tube([(0, y * 0.5, 5.9), (-0.2, y * 0.9, 7.1), (-0.5, y * 1.3, 7.8)], [0.12, 0.26, 0.02], ('d_rouge', 'd_jaune', 'd_bleu')[i], 6) for i, y in enumerate((-1, 0, 1))]; fin(portee=0.8)
def champignon():
    """champignons géants"""
    for x, y, h, r, c in ((0, 0, 3.6, 2.1, 'd_teinte'), (0.9, 2.0, 2.1, 1.25, 'd_teinte'), (0.9, -1.7, 1.5, 0.95, 'd_teinte')):
        fondre(lambda: tube([(x, y, -0.3), (x + 0.1, y, h * 0.5), (x, y, h)], [r * 0.3, r * 0.2, r * 0.25], 'd_cire', 12), 'd_cire', 0.1, 2, 200); lathe([(0, h * 0.02), (r * 0.9, 0), (r, r * 0.14), (r * 0.9, r * 0.38), (r * 0.6, r * 0.62), (0, r * 0.74)], c, (x, y, h), 22, None, 60); ring(r * 0.84, 0.06, (x, y, h - 0.04), 'd_lime', 24, 6, None, 0.6)
        for i in range(8): a = i * 2.4; u = 0.35 + 0.5 * ((i * 0.37) % 1); ball(r * 0.13, (x + math.cos(a) * r * u, y + math.sin(a) * r * u, h + r * 0.74 * (1 - u * u) ** 0.62 - 0.02), 'd_blanc', (1, 1, 0.45), 8)
    fin(portee=1.1)
def colonne():
    """colonne en ruine envahie de mousse"""
    box(2.0, 2.0, 0.6, (0, 0, -0.1), 'd_pierref', 0.1); [cyl(0.72, 0.7, 0.95, (0.04 * (k % 2), 0.05 * (k % 3), 0.5 + k * 0.98), ('d_pierre', 'd_pierref')[k % 2], 14, R(k * 0.4, 'Z'), 0.07) for k in range(4)]; prism([(-0.7, 0), (0.7, 0), (0.5, 0.9), (0.1, 0.5), (-0.5, 1.2)], 1.3, 'd_pierre', (0, 0, 4.4), None, 0.06); cyl(0.7, 0.68, 1.5, (1.6, -1.6, 0.55), 'd_pierre', 14, R(PI / 2, 'Y') @ R(0.3, 'X'), 0.08)
    fondre(lambda: [ball(0.42, p, 'd_mousse', (1, 1, 0.5), 10) for p in ((0.3, 0.4, 0.45), (-0.6, 0.5, 0.45), (0.2, -0.7, 0.5), (0.1, 0.2, 4.55), (2.2, -1.6, 1.2))], 'd_mousse', 0.1, 2, 300); [tube([(math.cos(a) * 0.76, math.sin(a) * 0.76, 4.4), (math.cos(a + 0.3) * 0.8, math.sin(a + 0.3) * 0.8, 3.0), (math.cos(a) * 0.82, math.sin(a) * 0.82, 1.4 + a * 0.2)], [0.07, 0.06, 0.02], 'd_vertf', 5) for a in (0.2, 1.5, 3.0, 4.6)]; fin(portee=0.8)
def fleur_geante():
    tube([(0, 0, -0.3), (0.3, 0, 1.6), (0.1, 0.1, 3.3)], [0.22, 0.16, 0.14], 'd_vert', 8); [lathe([(0.02, 0), (0.55, 0.9), (0.6, 1.5), (0.02, 2.3)], 'd_teinte', (0.1, 0.1, 3.3), 10, R(k * TAU / 7, 'Z') @ R(1.05, 'Y') @ Matrix.Diagonal((0.25, 1, 1, 1)), 80) for k in range(7)]; fondre(lambda: ball(0.62, (0.1, 0.1, 3.45), 'd_jaune', (1, 1, 0.8)), 'd_jaune', 0.1, 1, 160); [prism([(0, 0), (1.0, 0.5), (2.2, 0.35), (3.0, -0.3), (1.8, -0.15), (0.9, -0.1)], 0.9, 'd_vertf', (0, 0, 0.3), R(k * 1.3, 'Z'), 0.04) for k in range(5)]; fin(portee=0.9)
# ---- Château
def citrouille():
    """citrouille-lanterne"""
    fondre(lambda: [ball(0.85, (math.cos(k * TAU / 9) * 0.5, math.sin(k * TAU / 9) * 0.5, 0.95), 'd_citr', (0.75, 0.75, 1.1), 12) for k in range(9)], 'd_citr', 0.06, 1, 1100); tube([(0, 0, 1.75), (0.05, 0, 2.15), (0.28, 0.1, 2.35)], [0.2, 0.13, 0.15], 'd_vertf', 7)
    for s in (-1, 1): prism([(-0.26, 0), (0.26, 0), (0.05 * s, 0.42)], 0.2, 'd_fen', (1.12, s * 0.42, 1.08), R(PI / 2 + s * 0.35, 'Z'), 0.02)
    P = [(-0.72, 0.28), (-0.45, 0.05), (-0.3, 0.16), (-0.1, -0.05), (0.1, 0.12), (0.32, -0.03), (0.5, 0.08), (0.72, 0.28), (0.42, 0.24), (0.25, 0.38), (0.05, 0.2), (-0.2, 0.34), (-0.42, 0.22)]; prism(P, 0.3, 'd_fen', (1.1, 0, 0.5), R(PI / 2, 'Z'), 0.01); fin(portee=0.7)
def tombe():
    box(0.9, 2.0, 0.35, (0, 0, -0.1), 'd_pierref', 0.06); prism([(-0.75, 0), (0.75, 0), (0.75, 1.5), (0.55, 2.0), (0, 2.25), (-0.55, 2.0), (-0.75, 1.5)], 0.4, 'd_tombe', (0, 0, 0.2), R(PI / 2, 'Z') @ R(0.06, 'Y'), 0.06, 0.5); box(0.06, 0.14, 0.9, (0.2, 0, 0.9), 'd_noir', 0.01); box(0.06, 0.55, 0.14, (0.2, 0, 1.4), 'd_noir', 0.01); [(cyl(0.12, 0.12, h, (0.55, y, 0.1), 'd_cire', 10), ball(0.08, (0.55, y, 0.2 + h), 'd_feu', (1, 1, 1.8), 8)) for y, h in ((-0.7, 0.5), (0.75, 0.35), (0.45, 0.25))]; fin(portee=0.6)
def arbre_mort():
    def f():
        tube([(0, 0, -0.5), (0.2, 0.1, 1.8), (-0.2, 0.3, 3.8), (0.3, 0.1, 5.4)], [0.75, 0.5, 0.42, 0.3], 'd_arbre', 10); [tube([(0, 0, 0.5), (math.cos(a) * 0.9, math.sin(a) * 0.9, 0.05), (math.cos(a) * 1.7, math.sin(a) * 1.7, -0.4)], [0.35, 0.24, 0.1], 'd_arbre', 8) for a in (0.3, 1.9, 3.4, 4.8)]
        for a, z, l in ((0.4, 3.2, 2.6), (2.6, 3.8, 2.9), (4.4, 4.4, 2.4), (1.5, 5.2, 2.2), (5.6, 5.3, 2.0), (3.4, 5.3, 1.8)): c, s = math.cos(a), math.sin(a); tube([(0, 0.2, z), (c * l * 0.5, s * l * 0.5, z + 0.5), (c * l * 0.8, s * l * 0.8, z + 1.4), (c * l * 1.1, s * l * 1.1, z + 1.9)], [0.26, 0.18, 0.12, 0.03], 'd_arbre', 7); tube([(c * l * 0.6, s * l * 0.6, z + 0.7), (c * l * 1.05 - s * 0.5, s * l * 1.05 + c * 0.5, z + 1.0)], [0.12, 0.03], 'd_arbre', 6)
    fondre(f, 'd_arbre', 0.085, 1, 1500); ball(0.25, (0.42, 0.25, 2.5), 'd_feu', (0.5, 0.8, 1), 10); ball(0.25, (0.42, -0.3, 2.5), 'd_feu', (0.5, 0.8, 1), 10); fin(portee=1)
def lampadaire():
    """lampadaire gothique"""
    cyl(0.42, 0.3, 0.6, (0, 0, -0.1), 'd_noir', 8, None, 0.04); cyl(0.13, 0.1, 4.2, (0, 0, 0.4), 'd_noir', 10); [ring(0.17, 0.05, (0, 0, z), 'd_noir', 12, 6) for z in (1.2, 2.6, 4.0)]; cyl(0.26, 0.4, 0.95, (0, 0, 4.6), 'd_violetl', 6, None, 0); [tube([(math.cos(k * TAU / 6) * 0.27, math.sin(k * TAU / 6) * 0.27, 4.6), (math.cos(k * TAU / 6) * 0.42, math.sin(k * TAU / 6) * 0.42, 5.55)], 0.03, 'd_noir', 5) for k in range(6)]; cyl(0.52, 0.06, 0.7, (0, 0, 5.55), 'd_noir', 6, None, 0.02); ball(0.1, (0, 0, 6.3), 'd_noir', seg=8); fin(portee=0.5)
def manoir():
    """maison hantée de travers"""
    with pose(R(0.05, 'X')):
        box(6, 6.5, 6.2, (0, 0, -0.6), 'd_mur', 0.05, None, (0.96, 1.04), 2, 1.4); prism([(-3.8, 0), (3.8, 0), (0.2, 4.6)], 7.4, 'd_ardoise', (0, 0, 5.5), None, 0.08); box(3.4, 3.2, 9.5, (0.6, 3.4, -0.6), 'd_mur', 0.05, None, (1, 1.06), 2, 1.4); cyl(2.9, 0.05, 4.8, (0.6, 3.5, 8.9), 'd_ardoise', 4, R(PI / 4, 'Z'), 0.05); tube([(0.6, 3.5, 13.5), (0.6, 3.5, 14.8)], 0.06, 'd_noir', 5)
        for x, y, z, w, h in ((3.0, -1.6, 3.2, 1.0, 1.5), (3.0, 0.3, 3.2, 1.0, 1.5), (2.45, 3.5, 6.2, 1.1, 1.8), (2.45, 3.5, 2.6, 1.0, 1.5), (3.05, -1.7, 0.6, 0.9, 1.3)): box(0.14, w + 0.35, h + 0.35, (x, y, z - 0.15), 'd_noir', 0.03); box(0.12, w, h, (x + 0.06, y, z), 'd_fen', 0); box(0.12, 0.08, h, (x + 0.1, y, z), 'd_noir', 0); box(0.12, w, 0.08, (x + 0.1, y, z + h * 0.5), 'd_noir', 0)
        box(0.3, 1.4, 2.4, (3.0, 0.2, -0.3), 'd_boisf', 0.04); [box(0.12, 0.12, 1.6, (4.6, -3 + i * 0.75, -0.4), 'd_noir', 0.01, R(0.08 * (-1) ** i, 'X')) for i in range(9)]; box(0.1, 6.4, 0.1, (4.6, 0, 0.6), 'd_noir', 0)
    fin(portee=1.6)
# ---- Plage
def parasol():
    tube([(0, 0, -0.3), (0.3, 0, 3.2)], 0.06, 'd_blanc', 8)
    with pose(T((0.3, 0, 3.1)) @ R(0.1, 'Y')):
        for k in range(8): v = [(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.02, 0.55), (1.0, 0.38), (2.0, -0.15)) for a in (k * TAU / 8, (k + 0.5) * TAU / 8, (k + 1) * TAU / 8)]; F = [(j * 3 + i, j * 3 + i + 1, j * 3 + 4 + i, j * 3 + 3 + i) for j in range(2) for i in range(2)]; make(v + [(x, y, z - 0.04) for x, y, z in v], F + [tuple(9 + i for i in reversed(f)) for f in F], ('d_teinte', 'd_blanc')[k % 2], angle=25)
    for s in (-1, 1): box(2.0, 0.75, 0.1, (0.6, s * 1.5, 0.35), 'd_teinte', 0.04); box(0.9, 0.75, 0.1, (-0.75, s * 1.5, 0.38), 'd_teinte', 0.04, R(0.7, 'Y')); [cyl(0.05, 0.05, 0.5, (x, s * 1.5 + y, -0.1), 'd_bois', 6) for x in (-0.2, 1.4) for y in (-0.3, 0.3)]
    ball(0.36, (1.9, 0.2, 0.34), 'd_jaune', seg=16); fin(portee=0.7)
def cabane():
    """cabine de plage rayée"""
    for k in range(8): box(3.0, 0.45, 3.0, (0, -1.575 + k * 0.45, 0.2), ('d_teinte', 'd_blanc')[k % 2], 0.02)
    box(3.5, 4.0, 0.25, (0.1, 0, -0.02), 'd_bois', 0.03); prism([(-1.8, 0), (1.8, 0), (1.8, 0.16), (0, 0), (-1.8, 0.16)], 0.01, 'd_blanc', (0, 0, 3.1)); make([(x, y, z) for x in (-1.5, 1.52) for y, z in ((-1.8, 3.2), (1.8, 3.2), (0, 4.7))], [(0, 1, 2), (5, 4, 3)], 'd_teinte'); [box(3.7, 2.55, 0.14, (0, s * 1.02, 3.86), 'd_blanc', 0.03, R(-s * 0.695, 'X')) for s in (-1, 1)]; box(0.1, 1.2, 2.1, (1.53, 0, 0.25), 'd_bois', 0.03); ball(0.07, (1.62, 0.42, 1.25), 'd_or', seg=8); ring(0.42, 0.11, (1.62, 0, 3.55), 'd_rouge', 20, 8, R(PI / 2, 'Y'))
    for y, c in ((-2.3, 'd_orange'), (2.35, 'd_bleu')): lathe([(0.02, 0), (0.28, 0.5), (0.36, 1.5), (0.28, 2.5), (0.02, 3.1)], c, (0.9, y, 0), 14, R(-0.15, 'Y') @ Matrix.Diagonal((0.16, 1, 1, 1)), 80); tube([(0.99, y, 0.2), (0.53, y, 3.0)], 0.02, 'd_blanc', 5)
    fin(portee=0.9)
def glacier():
    """camion de glaces"""
    box(4.6, 2.2, 1.9, (0, 0, 0.75), 'd_blanc', 0.25, None, (1, 0.94)); box(4.64, 2.24, 0.55, (0, 0, 0.75), 'd_teinte', 0.15); box(1.5, 2.1, 1.15, (-2.9, 0, 0.75), 'd_teinte', 0.25); prism([(-3.1, 1.8), (-2.2, 1.8), (-2.2, 2.6), (-2.6, 2.6)], 1.9, 'visiere', (0, 0, 0), None, 0.05)
    [cyl(0.45, 0.45, 0.35, (x, s * 1.15 + (0.175 if s > 0 else -0.175) * -1, 0.45), 'd_noir', 18, R(-PI / 2, 'X')) for x in (-2.5, 1.4) for s in (-1, 1)]
    with pose(R(-PI / 2, 'Z')):   # comptoir du côté de la piste
        pass
    box(2.4, 0.1, 1.0, (0.2, -1.1, 1.5), 'd_fen', 0.02); box(2.6, 0.55, 0.1, (0.2, -1.35, 1.42), 'd_bois', 0.03); [box(0.32, 0.95, 0.06, (-0.92 + k * 0.32, -1.5, 2.75), ('d_rouge', 'd_blanc')[k % 2], 0.01, R(0.45, 'X')) for k in range(8)]
    lathe([(0.02, 2.6), (0.5, 3.9), (0.55, 3.95)], 'd_paille', (1.3, 0, 0), 14); fondre(lambda: [ball(r, (1.3 + 0.02, 0, z), 'd_rose', seg=12) for r, z in ((0.62, 4.15), (0.5, 4.65), (0.3, 5.05))], 'd_rose', 0.07, 2, 400); ball(0.16, (1.32, 0, 5.4), 'd_rouge', seg=10); fin(portee=0.9)
def voilier():
    """petit voilier"""
    fondre(lambda: [ball(1.0, (x, 0, 0.1), 'd_blanc', (1.2, w, 0.75), 14) for x, w in ((-1.5, 0.95), (-0.4, 1.05), (0.9, 0.9), (1.9, 0.5), (2.6, 0.2))], 'd_teinte', 0.12, 2, 500); box(4.6, 1.5, 0.12, (0.2, 0, 0.68), 'd_bois', 0.05); cyl(0.09, 0.06, 7.2, (0.4, 0, 0.6), 'd_blanc', 8); tube([(0.4, 0, 1.4), (-2.3, 0, 1.3)], 0.06, 'd_blanc', 6)
    for P, c in (([(0.3, 1.5), (-2.2, 1.4), (0.3, 7.4)], 'd_blanc'), ([(0.55, 1.3), (2.9, 1.0), (0.55, 6.6)], 'd_teinte')): n = 7; v = [((1 - u) * P[0][0] + u * (1 - t) * P[1][0] + u * t * P[2][0], 0.5 * math.sin(u * PI) * (1 - t * 0.5), (1 - u) * P[0][1] + u * (1 - t) * P[1][1] + u * t * P[2][1]) for u in [i / 6 for i in range(n)] for t in [j / 6 for j in range(n)]]; F = [(i * n + j, i * n + j + 1, i * n + n + j + 1, i * n + n + j) for i in range(n - 1) for j in range(n - 1)]; make(v + [(x, y - 0.04, z) for x, y, z in v], F + [tuple(n * n + q for q in reversed(f)) for f in F], c, angle=80)
    fin(portee=1)
# ---- Abysses
def corail():
    """corail branchu"""
    def f():
        for a, l in ((0.2, 1.5), (1.4, 1.9), (2.7, 1.6), (4.0, 2.0), (5.2, 1.5)):
            c, s = math.cos(a), math.sin(a); tube([(0, 0, -0.3), (c * 0.5, s * 0.5, 0.9), (c * l * 0.7, s * l * 0.7, 2.1), (c * l * 0.75, s * l * 0.75, 3.2)], [0.42, 0.32, 0.25, 0.2], 'd_teinte', 9); [tube([(c * l * (0.45 + 0.12 * k), s * l * (0.45 + 0.12 * k), 1.3 + 0.55 * k), (c * l * 0.9 + s * 0.6 * (-1) ** k, s * l * 0.9 - c * 0.6 * (-1) ** k, 2.0 + 0.6 * k), (c * l + s * 0.7 * (-1) ** k, s * l - c * 0.7 * (-1) ** k, 2.9 + 0.5 * k)], [0.22, 0.18, 0.17], 'd_teinte', 8) for k in range(3)]
    fondre(f, 'd_teinte', 0.1, 1, 1500); fin(portee=0.9)
def eponge():
    """éponges tubes lumineuses"""
    for x, y, h, r in ((0, 0, 3.6, 0.6), (0.8, 0.9, 2.6, 0.5), (0.6, -0.9, 2.9, 0.52), (-0.5, 0.9, 1.9, 0.42), (1.2, 0, 1.5, 0.4)): lathe([(r * 0.7, -0.3), (r * 0.8, h * 0.4), (r, h * 0.9), (r * 1.15, h), (r * 0.9, h * 1.0), (r * 0.7, h * 0.85), (r * 0.6, h * 0.5), (0, h * 0.5)], 'd_teinte', (x, y, 0), 16, None, 60); ring(r * 1.02, 0.07, (x, y, h), 'd_cyan', 20, 6)
    fin(portee=0.9)
def coquillage():
    """coquille géante et sa perle"""
    for up in (0, 1):
        n = 21; v = [(0, 0, 0)]
        for i in range(n): a = -1.35 + 2.7 * i / (n - 1); rr = 2.4 * (1 + 0.06 * math.cos(i * PI)) ; [v.append((math.cos(a) * rr * q - 0.3 * 0, math.sin(a) * rr * q, (0.55 * math.sin(q * PI * 0.8) + 0.06 * math.cos(i * PI) * q))) for q in (0.35, 0.7, 1.0)]
        F = [(0, 1 + i * 3, 4 + i * 3) for i in range(n - 1)] + [(1 + i * 3 + j, 2 + i * 3 + j, 5 + i * 3 + j, 4 + i * 3 + j) for i in range(n - 1) for j in range(2)]; m = T((-1.1, 0, 0.55)) @ (R(-1.0, 'Y') if up else R(0.12, 'Y') @ Matrix.Diagonal((1, 1, -1, 1)))
        G = [tuple(reversed(f)) for f in F]; make(v, F if up else G, 'd_teinte', 0, 2, m, None, 70); make([(x * 0.97, y * 0.97, z - 0.07) for x, y, z in v], G if up else F, 'd_nacre', 0, 2, m, None, 70)
    ball(0.6, (0.3, 0, 0.75), 'd_perle', seg=20); fin(portee=0.9)
PAL['d_perle'] = ('lueur', '#bff4ff')
def coffre():
    """coffre au trésor ouvert"""
    box(1.6, 2.6, 1.15, (0, 0, 0), 'd_bois', 0.08); [box(1.68, 0.22, 1.2, (0, y, -0.02), 'd_or', 0.03) for y in (-1.0, 0, 1.0)]; box(0.2, 0.4, 0.45, (0.82, 0, 0.75), 'd_or', 0.05)
    with pose(T((-0.8, 0, 1.15)) @ R(-1.15, 'Y')): make([(0.8 + math.cos(a) * 0.8, y, math.sin(a) * 0.62) for y in (-1.3, 1.3) for a in [PI - i * PI / 8 for i in range(9)]], [(i, i + 1, 10 + i, 9 + i) for i in range(8)] + [tuple(range(9)), tuple(range(17, 8, -1)), (0, 9, 17, 8)], 'd_boisf', 0.04); [tube([(0.8 + math.cos(a) * 0.84, y, math.sin(a) * 0.66) for a in [PI - i * PI / 8 for i in range(9)]], 0.08, 'd_or', 6) for y in (-1.0, 0, 1.0)]
    for i in range(46): cyl(0.17, 0.17, 0.05, (rn.uniform(-0.6, 0.6), rn.uniform(-1.1, 1.1), 1.1 + rn.uniform(0, 0.28)), 'd_or', 10, R(rn.uniform(-0.6, 0.6), 'X') @ R(rn.uniform(-0.6, 0.6), 'Y'), 0)
    [ball(0.2, (x, y, 1.4), c, (1, 1, 1), 6) for x, y, c in ((0.2, 0.5, 'd_magenta'), (-0.2, -0.6, 'd_cyan'), (0.35, -0.1, 'd_lime'))]; fin(portee=0.6)
def meduse():
    """méduse lumineuse, centrée sur sa cloche (flotte)"""
    lathe([(0, 0.15), (1.1, 0.0), (1.5, 0.1), (1.6, 0.45), (1.3, 1.05), (0.7, 1.45), (0, 1.58)], 'd_lumi', (0, 0, 0), 22, None, 80); ring(1.5, 0.08, (0, 0, 0.12), 'd_magenta', 26, 6); [ball(0.22, (math.cos(a) * 0.85, math.sin(a) * 0.85, 1.12), 'd_cyan', (1, 1, 0.6), 8) for a in [i * TAU / 5 for i in range(5)]]
    for k in range(9): a = k * TAU / 9; r = 1.15 if k % 2 else 0.6; tube([(math.cos(a) * r, math.sin(a) * r, 0.1), (math.cos(a + 0.3) * r * 1.1, math.sin(a + 0.3) * r * 1.1, -1.2), (math.cos(a - 0.1) * r * 0.85, math.sin(a - 0.1) * r * 0.85, -2.4), (math.cos(a + 0.35) * r, math.sin(a + 0.35) * r, -3.6)], [0.11, 0.08, 0.06, 0.015], 'd_lumi2', 6)
    fin(sol=False, portee=0.8)
# ---- Arc-en-ciel
def etoile3d():
    """étoile souriante"""
    P = [(math.sin(i * PI / 5) * (2.0 if i % 2 == 0 else 1.05), math.cos(i * PI / 5) * (2.0 if i % 2 == 0 else 1.05)) for i in range(10)]; fondre(lambda: (prism(P, 0.9, 'd_lumi', (0, 0, 0), R(PI / 2, 'Z'), 0.2), ball(1.0, (0, 0, 0), 'd_lumi', (0.75, 1, 1), 14)), 'd_lumi', 0.09, 5, 900); [ball(0.19, (0.72, s * 0.36, 0.2), 'd_noir', (0.5, 0.8, 1.5), 10) for s in (-1, 1)]; tube([(0.78 - 0.3 * abs(y) ** 2, y, -0.3 + 0.55 * y * y) for y in [-0.36 + i * 0.09 for i in range(9)]], 0.055, 'd_noir', 6); fin(sol=False, portee=0.8)
def planete():
    """petite planète à anneaux"""
    ball(2.0, (0, 0, 0), 'd_teinte', seg=26); [ring(2.0 * math.cos(a), 0.09, (0, 0, 2.0 * math.sin(a)), 'd_blanc', 32, 6, None, 0.9) for a in (-0.5, 0.1, 0.55)]; q = R(0.45, 'X') @ R(0.2, 'Y'); [ring(r, 0.13, (0, 0, 0), c, 44, 6, q, 0.25) for r, c in ((2.75, 'd_jaune'), (3.1, 'd_lumi'), (3.45, 'd_rose'))]; fin(sol=False, portee=0.9)
def sucette():
    """sucette en spirale"""
    tube([(0, 0, -3.0), (0, 0, 1.0)], 0.16, 'd_blanc', 8); cyl(1.9, 1.9, 0.55, (-0.27, 0, 2.6), 'd_teinte', 32, R(PI / 2, 'Y'), 0.16); [tube([(s * 0.3, math.cos(a) * a * 0.118, 2.6 + math.sin(a) * a * 0.118) for a in [0.4 + i * 0.35 for i in range(42)]], 0.13, 'd_blanc', 6) for s in (-1, 1)]; prism([(0, 0), (0.7, 0.45), (0.7, -0.45)], 0.2, 'd_rose', (0.05, 0, 0.75), R(PI / 2, 'Z'), 0.05); prism([(0, 0), (-0.7, 0.45), (-0.7, -0.45)], 0.2, 'd_rose', (0.05, 0, 0.75), R(PI / 2, 'Z'), 0.05); fin(sol=False, portee=0.8)
HABITS = [ballon, pneus, tente, fanion, fleurs, paille, trophee, chalet, bonhomme, cristal, lanterne, tonneaux, totem, champignon, colonne, fleur_geante, citrouille, tombe, arbre_mort, lampadaire, manoir, parasol, cabane, glacier, voilier, corail, eponge, coquillage, coffre, meduse, etoile3d, planete, sucette]
