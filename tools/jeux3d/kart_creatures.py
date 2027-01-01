"""Habitants des circuits de Cyber Kart GP : créatures géantes, animaux, spectateurs et objets qu'on percute, lus par kart.py.
Animés par kart/vivant.js : chaque membre est une partie posée sur son pivot (cuisse, tibia, tête, mâchoire, queue…). L'avant regarde +x, les pieds sont à z = 0.
Petites tailles ici (quelques mètres) : c'est le jeu qui les agrandit."""
from atelier import *
from kart_pilotes import fondre
S_ = lambda h: ('satin', h)
PAL.update(t_peau=S_('#6f9a3c'), t_dos=S_('#3f6427'), t_ventre=S_('#e2dca0'), t_raie=S_('#2c4a1e'), b_peau=S_('#5f8fb0'), b_dos=S_('#3a6284'), b_ventre=S_('#d9e4d4'), griffe=S_('#f3ead2'), gueule=S_('#b8364a'), dentc=('lisse', '#fffdf2'), langue=S_('#f07c8c'),
    oeilj=('lueur', '#ffd23a'), oeilb=('lisse', '#ffffff'), pup=('lisse', '#101014'), pt_peau=S_('#c8643a'), pt_aile=S_('#e8a45a'), y_poil=S_('#f2f6ff'), y_ombre=S_('#c4d2ee'), y_peau=S_('#6f9fe0'), dr_peau=S_('#7a2fb0'), dr_dos=S_('#3f1668'), dr_ventre=S_('#ffb04a'), dr_aile=S_('#d8406a'), corne_=S_('#f6e3b8'),
    w_peau=S_('#3f74c8'), w_ventre=S_('#e8f2ff'), w_raie=S_('#a9c6ec'), c_peau=S_('#ff5a3a'), c_clair=S_('#ffb08a'), k_peau=S_('#a044c8'), k_ventre=S_('#ffb3dc'), laine=S_('#fbf7ee'), m_tete=S_('#3a3236'), p_noir=S_('#22283a'), p_blanc=S_('#fbfbff'), p_bec=S_('#ffa028'),
    g_teinte=('teinte', '#ffffff'), g_teintef=('teinte', '#a8a8a8'), g_peau=S_('#f0b98e'), g_peaub=S_('#8a5a3c'), g_jean=('sombre', '#31456e'), g_noir=('sombre', '#1b1c24'), g_blanc=('sombre', '#f6f4ee'), f_lumi=('lumi', '#ffffff'), f_noir=('sombre', '#1a1030'),
    u_metal=('chrome', '#c9d2e0'), u_dome=('lueur', '#7dffd0'), u_lampe=('lueur', '#ffe14a'), cone_=('sombre', '#ff6a1a'), pn_=('sombre', '#1c1d22'), bois_=('sombre', '#b98048'), boisf_=('sombre', '#7a4f2a'))
v3 = lambda *a: Vector(a)
def boules(L, c='g_blanc'): [ball(b[3], b[:3], c, b[4] if len(b) > 4 else (1, 1, 1), 14) for b in L]
def oeil(x, y, z, r, col='oeilj', fente=True):
    ball(r, (x, y, z), col, seg=12); ball(r * 0.62, (x + r * 0.35, y * 1.0 + (1 if y > 0 else -1) * r * 0.55, z), 'pup', (0.45 if fente else 1, 1, 1), 10)
def griffes(x, y, z, n, l, ec, col='griffe'): [cyl(l * 0.32, 0.005, l, (x, y + (i - (n - 1) / 2) * ec, z), col, 8, R(1.45, 'Y'), 0) for i in range(n)]
def dents(x0, x1, y0, y1, z, n, l, bas=False):
    for i in range(n):
        t = i / (n - 1); x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        [cyl(l * 0.3, 0.004, l * (0.8 + 0.4 * (i % 2)), (x, s * y, z), 'dentc', 6, None if bas else R(PI, 'X'), 0) for s in (-1, 1)]
def patte(nom, cote, P, r, peau, tri=420, pied=None):
    """P : hanche, genou, cheville, sol ; cuisse puis tibia (le tibia porte le pied)"""
    a, b, c, d = [v3(p[0], p[1] * cote, p[2]) for p in P]; L = 'G' if cote > 0 else 'D'
    part('cuisse' + nom + L, a); fondre(lambda: (ball(r[0], a, 'g_blanc', (1.25, 0.85, 1.2), 14), tube([a, a.lerp(b, 0.6), b], [r[0], r[1] * 1.15, r[1]], 'g_blanc', 12), ball(r[1], b, 'g_blanc')), peau, r[0] * 0.13, 6, tri)
    part('tibia' + nom + L, b); fondre(lambda: (ball(r[1] * 0.98, b, 'g_blanc'), tube([b, b.lerp(c, 0.5), c, d + v3(0, 0, r[2])], [r[1] * 0.9, r[2] * 1.15, r[2], r[2] * 1.1], 'g_blanc', 12), pied(d, cote) if pied else ball(r[2] * 1.5, d + v3(r[2] * 0.5, 0, r[2] * 0.7), 'g_blanc', (1.4, 1.2, 0.6))), peau, r[0] * 0.11, 5, tri)
    return a, b, c, d

def trex():
    P = [(-0.9, 2.15, 0.52), (-0.35, 2.15, 0.72), (0.3, 2.25, 0.78), (0.95, 2.45, 0.62), (1.4, 2.85, 0.42)]
    fondre(lambda: (boules([(x, 0, z, r, (1, 0.9, 1.05)) for x, z, r in P]), tube([(0.9, 0, 2.5), (1.35, 0, 2.85), (1.6, 0, 3.15)], [0.52, 0.42, 0.36], 'g_blanc', 14)), 't_peau', 0.06, 9, 2600)
    fondre(lambda: boules([(x + 0.06, 0, z - 0.22, r * 0.86, (1, 0.72, 0.95)) for x, z, r in P]), 't_ventre', 0.07, 8, 900)
    for i in range(7): t = i / 6; x = -0.9 + 2.2 * t; ball(0.3, (x, 0, 2.72 + 0.1 * math.sin(t * 3) + 0.38 * t * t), 't_raie', (0.34, 1.5 - 0.5 * abs(t - 0.4), 0.55), 10)
    for s in (-1, 1): tube([(1.0, s * 0.5, 2.25), (1.25, s * 0.62, 1.98), (1.48, s * 0.55, 2.02)], [0.13, 0.1, 0.07], 't_peau', 8); griffes(1.5, s * 0.55, 2.02, 2, 0.17, 0.1)
    part('tete', (1.5, 0, 3.05)); fondre(lambda: boules([(1.65, 0, 3.3, 0.46, (1, 0.95, 0.95)), (2.0, 0, 3.38, 0.42, (1.2, 0.95, 0.85)), (2.45, 0, 3.3, 0.36, (1.35, 0.95, 0.72)), (2.8, 0, 3.24, 0.27, (1.2, 1.05, 0.8))]), 't_peau', 0.045, 7, 1700)
    for s in (-1, 1): oeil(2.02, s * 0.37, 3.52, 0.12); fondre(lambda: tube([(1.8, s * 0.33, 3.66), (2.05, s * 0.4, 3.7), (2.25, s * 0.33, 3.6)], [0.05, 0.1, 0.05], 'g_blanc', 8), 't_dos', 0.03, 3, 160); ball(0.05, (3.05, s * 0.13, 3.36), 't_raie')
    [ball(0.12, (1.55 + i * 0.16, 0, 3.72 - i * 0.02 - 0.02 * i * i), 't_raie', (0.5, 1.7, 0.5), 8) for i in range(4)]; dents(2.05, 3.0, 0.33, 0.2, 3.12, 9, 0.2)
    part('machoire', (1.85, 0, 3.05)); fondre(lambda: boules([(1.85, 0, 2.98, 0.24, (1.2, 1.3, 0.6)), (2.25, 0, 2.94, 0.25, (1.5, 1.15, 0.5)), (2.65, 0, 2.95, 0.2, (1.4, 1.1, 0.5))]), 't_ventre', 0.035, 5, 700); ball(0.24, (2.3, 0, 3.03), 'gueule', (2.0, 0.95, 0.25)); ball(0.16, (2.4, 0, 3.08), 'langue', (2.2, 0.8, 0.3)); dents(2.15, 2.82, 0.25, 0.14, 3.02, 6, 0.15, True)
    part('queue1', (-1.05, 0, 2.15)); fondre(lambda: tube([(-0.85, 0, 2.15), (-1.5, 0, 2.15), (-2.15, 0, 2.2)], [0.5, 0.38, 0.27], 'g_blanc', 14), 't_peau', 0.05, 6, 700); [ball(0.2, (-1.2 - i * 0.3, 0, 2.5 - i * 0.07), 't_raie', (0.4, 1.4 - 0.2 * i, 0.5), 8) for i in range(4)]
    part('queue2', (-2.1, 0, 2.2)); fondre(lambda: tube([(-2.05, 0, 2.2), (-2.7, 0, 2.25), (-3.4, 0, 2.4)], [0.28, 0.17, 0.04], 'g_blanc', 12), 't_peau', 0.035, 5, 420); [ball(0.12, (-2.3 - i * 0.28, 0, 2.43 - i * 0.02), 't_raie', (0.4, 1.3 - 0.25 * i, 0.5), 8) for i in range(3)]
    for s in (1, -1):
        patte('', s, ((-0.25, 0.5, 2.0), (0.25, 0.6, 1.2), (-0.2, 0.6, 0.55), (0.05, 0.6, 0)), (0.5, 0.27, 0.15), 't_peau', 600, lambda d, c: [tube([d + v3(0, 0, 0.14), d + v3(0.4, k * 0.2, 0.08)], [0.15, 0.09], 'g_blanc', 8) for k in (-1, 0, 1)]); [griffes(0.43, s * 0.6 + k * 0.2, 0.09, 1, 0.18, 0) for k in (-1, 0, 1)]
    fin(sol=False, portee=0.7)
def brachio():
    """corps 7 m ; les pattes avant et arrière sont écartées : la piste passe entre elles"""
    fondre(lambda: (boules([(-1.9, 0, 5.1, 1.0), (-0.9, 0, 5.15, 1.25), (0.3, 0, 5.3, 1.3), (1.5, 0, 5.6, 1.12), (2.3, 0, 6.0, 0.85)]), tube([(1.9, 0, 5.8), (2.9, 0, 6.5)], [0.8, 0.6], 'g_blanc', 14)), 'b_peau', 0.11, 10, 2400)
    fondre(lambda: boules([(x, 0, z - 0.28, r) for x, z, r in ((-1.6, 5.1, 1.0), (-0.6, 5.1, 1.2), (0.4, 5.2, 1.22), (1.5, 5.5, 1.0))]), 'b_ventre', 0.12, 8, 900)
    for i in range(9): ball(0.28, (-2.1 + i * 0.52, 0, 6.15 + 0.32 * math.sin(i / 8 * PI) + 0.06 * i), 'b_dos', (0.7, 0.45, 1.0), 8)
    for i in range(12): a = (i * 2.4) % 1.9 - 0.95; ball(0.2 + 0.08 * (i % 3), (-1.7 + (i * 0.77) % 3.6, 1.22 * math.sin(a) * 1.02, 5.3 + 1.18 * math.cos(a) * 0.95), 'b_dos', (1.2, 1, 0.5), 8)
    part('cou1', (2.6, 0, 6.3)); fondre(lambda: tube([(2.4, 0, 6.15), (3.2, 0, 7.1), (3.75, 0, 8.3)], [0.66, 0.5, 0.42], 'g_blanc', 14), 'b_peau', 0.07, 6, 800); [ball(0.17, (2.5 + i * 0.28, 0, 6.95 + i * 0.5), 'b_dos', (0.8, 0.5, 1), 8) for i in range(4)]
    part('cou2', (3.75, 0, 8.3)); fondre(lambda: tube([(3.7, 0, 8.2), (4.0, 0, 9.4), (4.15, 0, 10.6)], [0.43, 0.36, 0.32], 'g_blanc', 14), 'b_peau', 0.06, 6, 700); [ball(0.14, (3.48 + i * 0.1, 0, 8.7 + i * 0.5), 'b_dos', (0.8, 0.5, 1), 8) for i in range(4)]
    part('tete', (4.15, 0, 10.6)); fondre(lambda: boules([(4.2, 0, 10.85, 0.46), (4.6, 0, 10.95, 0.42, (1.1, 1, 0.85)), (5.05, 0, 10.8, 0.36, (1.2, 1.1, 0.7))]), 'b_peau', 0.05, 7, 900); fondre(lambda: ball(0.3, (4.35, 0, 11.25), 'g_blanc', (1.1, 0.7, 1)), 'b_dos', 0.05, 4, 160)
    for s in (-1, 1): ball(0.13, (4.62, s * 0.38, 11.1), 'oeilb'); ball(0.075, (4.7, s * 0.45, 11.1), 'pup'); ball(0.05, (5.35, s * 0.14, 10.98), 'b_dos')
    ball(0.3, (5.05, 0, 10.62), 'b_ventre', (1.3, 1.1, 0.4)); tube([(5.38, 0.28, 10.72), (5.5, 0, 10.68), (5.38, -0.28, 10.72)], 0.025, 'b_dos', 6)
    part('queue1', (-2.6, 0, 5.1)); fondre(lambda: tube([(-2.3, 0, 5.1), (-3.6, 0, 4.7), (-4.8, 0, 4.4)], [0.85, 0.5, 0.32], 'g_blanc', 14), 'b_peau', 0.08, 6, 700); part('queue2', (-4.8, 0, 4.4)); fondre(lambda: tube([(-4.7, 0, 4.42), (-6.1, 0, 4.4), (-7.6, 0, 4.8)], [0.33, 0.18, 0.05], 'g_blanc', 12), 'b_peau', 0.05, 5, 400)
    for n, x, z in (('A', 2.0, 5.2), ('B', -2.1, 4.8)):
        for s in (1, -1): patte(n, s, ((x, 0.75, z), (x + 0.1, 0.85, 2.7), (x, 0.85, 1.0), (x, 0.85, 0)), (0.66, 0.44, 0.4), 'b_peau', 420, lambda d, c: cyl(0.52, 0.42, 0.5, d, 'g_blanc', 14)); [ball(0.13, (x + 0.42, s * 0.85 + k * 0.24, 0.12), 'griffe', (1, 1, 1.1), 8) for k in (-1, 0, 1)]
    fin(sol=False, portee=1.6)
def ptero():
    """ailes ouvertes ; en vol, centré sur le corps"""
    fondre(lambda: (tube([(-1.1, 0, 0), (0, 0, 0.05), (0.8, 0, 0.15)], [0.1, 0.32, 0.2], 'g_blanc', 12), ball(0.26, (1.1, 0, 0.35), 'g_blanc', (1.2, 0.9, 0.9)), tube([(0.7, 0, 0.1), (1.1, 0, 0.35)], [0.2, 0.18], 'g_blanc')), 'pt_peau', 0.04, 7, 900)
    cyl(0.16, 0.01, 1.25, (1.2, 0, 0.35), 'corne_', 10, R(1.65, 'Y'), 0); cyl(0.13, 0.01, 1.0, (1.2, 0, 0.24), 'corne_', 10, R(1.8, 'Y'), 0); cyl(0.14, 0.01, 1.0, (1.05, 0, 0.5), 'dr_aile', 8, R(-1.1, 'Y'), 0); [oeil(1.22, s * 0.2, 0.45, 0.07) for s in (-1, 1)]; [tube([(-0.9, s * 0.1, 0), (-1.6, s * 0.2, -0.1)], [0.06, 0.03], 'pt_peau', 6) for s in (-1, 1)]
    for s, n in ((1, 'aileG'), (-1, 'aileD')):
        part(n, (0.3, s * 0.2, 0.1)); O = [(0.55, 0.2), (0.75, 1.4), (0.45, 2.3), (-0.5, 3.6), (-0.35, 2.4), (-0.75, 1.9), (-0.6, 1.2), (-1.0, 0.8), (-0.8, 0.2)]; make([(x, s * y, 0.1 + e) for e in (-0.025, 0.025) for x, y in O], [tuple(range(9)), tuple(range(9, 18))] + [(i, (i + 1) % 9, 9 + (i + 1) % 9, 9 + i) for i in range(9)], 'pt_aile', cut=0.08); tube([(0.5, s * 0.15, 0.12), (0.75, s * 1.4, 0.16), (0.45, s * 2.3, 0.14), (-0.5, s * 3.6, 0.1)], [0.12, 0.09, 0.07, 0.02], 'pt_peau', 8)
    fin(sol=False, portee=0.6)
def yeti():
    fondre(lambda: (boules([(0, 0, 1.5, 0.95, (0.9, 1.05, 1)), (0.05, 0, 2.4, 0.92, (0.9, 1.15, 0.95)), (0.1, 0, 3.05, 0.6, (1, 1.2, 0.8))]), [ball(0.24, (-0.3 + 0.5 * math.sin(i * 2.1), 0.95 * math.cos(i * 2.1), 0.95 + i * 0.16), 'g_blanc') for i in range(14)]), 'y_poil', 0.075, 5, 2200); fondre(lambda: ball(0.62, (0.5, 0, 1.75), 'g_blanc', (0.75, 1, 1.25)), 'y_ombre', 0.08, 5, 300)
    part('tete', (0.15, 0, 3.2)); fondre(lambda: (boules([(0.15, 0, 3.55, 0.62, (1, 1.05, 1)), (0.1, 0, 3.95, 0.42)]), [ball(0.16, (0.0, 0.55 * math.cos(a), 3.6 + 0.55 * math.sin(a)), 'g_blanc') for a in (0, 0.6, 1.2, 1.9, 2.5, 3.14)]), 'y_poil', 0.055, 5, 1100); fondre(lambda: boules([(0.55, 0, 3.5, 0.4, (0.7, 1, 0.9)), (0.62, 0, 3.75, 0.28, (0.7, 1.2, 0.7))]), 'y_peau', 0.045, 6, 420)
    for s in (-1, 1): ball(0.12, (0.84, s * 0.17, 3.78), 'oeilb'); ball(0.06, (0.94, s * 0.17, 3.77), 'pup'); tube([(0.25, s * 0.5, 4.0), (0.3, s * 0.78, 4.2), (0.35, s * 0.8, 4.5)], [0.13, 0.1, 0.02], 'corne_', 8); tube([(0.86, s * 0.33, 4.0), (0.95, s * 0.1, 3.92)], 0.05, 'y_poil', 6)
    ball(0.22, (0.78, 0, 3.38), 'gueule', (0.5, 1.15, 0.6)); [cyl(0.05, 0.005, 0.17, (0.9, s * 0.13, 3.3), 'dentc', 6, None, 0) for s in (-1, 1)]; ball(0.1, (0.9, 0, 3.62), 'y_ombre', (0.8, 1.3, 0.8))
    for s, n in ((1, 'brasG'), (-1, 'brasD')): part(n, (0.05, s * 0.95, 2.75)); fondre(lambda: (tube([(0.05, s * 0.85, 2.75), (0.15, s * 1.4, 2.1), (0.45, s * 1.45, 1.3)], [0.42, 0.34, 0.36], 'g_blanc', 12), [ball(0.17, (0.05 + 0.08 * i, s * (1.3 + 0.1 * (i % 3)), 2.5 - i * 0.16), 'g_blanc') for i in range(6)]), 'y_poil', 0.06, 4, 620); fondre(lambda: (ball(0.3, (0.55, s * 1.45, 0.95), 'g_blanc'), [tube([(0.6, s * 1.45 + k * 0.17, 0.9), (0.78, s * 1.45 + k * 0.19, 0.62)], 0.1, 'g_blanc', 7) for k in (-1, 0, 1)]), 'y_peau', 0.045, 4, 340)
    for s in (1, -1): patte('', s, ((0, 0.45, 1.1), (0.15, 0.5, 0.65), (0, 0.5, 0.3), (0.05, 0.5, 0)), (0.46, 0.36, 0.3), 'y_poil', 340); ball(0.3, (0.32, s * 0.5, 0.16), 'y_peau', (1.3, 1.1, 0.55))
    fin(sol=False, portee=0.9)
def baleine():
    """centrée sur son corps (nage ou saut)"""
    P = [(2.9, 0.1, 0.75), (1.9, 0.1, 1.25), (0.6, 0.1, 1.45), (-0.8, 0.1, 1.15), (-1.9, 0.15, 0.7)]
    fondre(lambda: tube([(3.5, 0, 0)] + [(x, 0, z) for x, z, r in P] + [(-2.6, 0, 0.25)], [0.3] + [r for _, _, r in P] + [0.42], 'g_blanc', 18), 'w_peau', 0.1, 8, 2200); fondre(lambda: tube([(3.35, 0, -0.35), (1.8, 0, -0.32), (0.4, 0, -0.36), (-0.9, 0, -0.2)], [0.35, 0.98, 1.12, 0.75], 'g_blanc', 16), 'w_ventre', 0.1, 6, 900)
    for k in range(-3, 4): tube([(3.1 - abs(k) * 0.15, k * 0.24, -0.62 + 0.06 * k * k - 0.1), (1.9, k * 0.27, -1.3 + 0.055 * k * k), (0.5, k * 0.27, -1.47 + 0.05 * k * k)], 0.035, 'w_raie', 5)
    for s in (-1, 1): ball(0.17, (2.5, s * 0.93, 0.12), 'oeilb'); ball(0.1, (2.57, s * 1.04, 0.12), 'pup'); tube([(3.45, s * 0.25, -0.18), (2.9, s * 0.84, -0.28), (2.2, s * 1.12, -0.18)], 0.04, 'pup', 6); [ball(0.1 + 0.03 * (i % 3), (1.4 - i * 0.5, s * (1.05 - 0.1 * i), 0.9 - 0.06 * i), 'w_raie', seg=8) for i in range(5)]
    prism([(-0.6, 1.1), (-1.3, 1.1), (-1.5, 1.75)], 0.14, 'w_peau', bevel=0.05)
    for s, n in ((1, 'aileG'), (-1, 'aileD')): part(n, (1.3, s * 1.1, -0.5)); fondre(lambda: tube([(1.4, s * 1.0, -0.5), (0.9, s * 1.9, -0.9), (0.1, s * 2.6, -1.2)], [0.36, 0.34, 0.12], 'g_blanc', 10), 'w_peau', 0.06, 4, 260)
    part('queue1', (-2.4, 0, 0.25)); fondre(lambda: (tube([(-2.2, 0, 0.2), (-3.1, 0, 0.4), (-3.7, 0, 0.55)], [0.5, 0.3, 0.2], 'g_blanc', 12), [tube([(-3.5, 0, 0.5), (-4.0, s * 0.8, 0.62), (-4.5, s * 1.5, 0.66)], [0.24, 0.24, 0.06], 'g_blanc', 8) for s in (-1, 1)]), 'w_peau', 0.06, 5, 700)
    fin(sol=False, portee=1.2)
def dragon():
    """en vol, centré sur le corps"""
    fondre(lambda: (tube([(-1.6, 0, 0), (-0.6, 0, 0.05), (0.6, 0, 0.1), (1.3, 0, 0.35), (1.9, 0, 0.9)], [0.42, 0.72, 0.75, 0.5, 0.36], 'g_blanc', 16)), 'dr_peau', 0.06, 7, 1700); fondre(lambda: tube([(-1.4, 0, -0.18), (0, 0, -0.24), (1.2, 0, 0.1)], [0.32, 0.6, 0.42], 'g_blanc', 14), 'dr_ventre', 0.06, 6, 600)
    for i in range(9): x = -1.5 + i * 0.4; cyl(0.14, 0.01, 0.42, (x, 0, 0.5 + 0.32 * math.sin(min(1, i / 5) * PI / 2) + max(0, i - 6) * 0.26), 'dr_dos', 6, R(-0.4, 'Y'), 0)
    part('tete', (1.85, 0, 0.9)); fondre(lambda: boules([(2.05, 0, 1.15, 0.42), (2.45, 0, 1.15, 0.36, (1.2, 0.95, 0.8)), (2.9, 0, 1.08, 0.28, (1.3, 1, 0.75))]), 'dr_peau', 0.045, 6, 900); dents(2.5, 3.15, 0.28, 0.17, 0.95, 6, 0.15)
    for s in (-1, 1): oeil(2.42, s * 0.31, 1.33, 0.1); tube([(2.0, s * 0.25, 1.45), (1.65, s * 0.45, 1.85), (1.2, s * 0.5, 2.0)], [0.12, 0.09, 0.02], 'corne_', 8); cyl(0.12, 0.01, 0.4, (2.05, s * 0.38, 1.1), 'dr_aile', 6, R(-s * 1.3, 'X'), 0); ball(0.05, (3.2, s * 0.12, 1.22), 'dr_dos')
    part('machoire', (2.2, 0, 0.9)); fondre(lambda: boules([(2.3, 0, 0.82, 0.24, (1.2, 1.1, 0.6)), (2.8, 0, 0.78, 0.2, (1.6, 1.1, 0.5))]), 'dr_ventre', 0.035, 5, 380); ball(0.18, (2.65, 0, 0.88), 'gueule', (2, 1, 0.3)); dents(2.55, 3.0, 0.2, 0.12, 0.86, 4, 0.12, True)
    part('queue1', (-1.5, 0, 0)); fondre(lambda: tube([(-1.4, 0, 0), (-2.4, 0, -0.05), (-3.3, 0, 0.05)], [0.44, 0.28, 0.18], 'g_blanc', 12), 'dr_peau', 0.05, 5, 480); [cyl(0.1, 0.01, 0.3, (-1.8 - i * 0.45, 0, 0.3 - i * 0.05), 'dr_dos', 6, R(-0.5, 'Y'), 0) for i in range(4)]
    part('queue2', (-3.2, 0, 0.05)); fondre(lambda: tube([(-3.15, 0, 0.05), (-4.2, 0, 0.2), (-5.0, 0, 0.45)], [0.19, 0.11, 0.05], 'g_blanc', 10), 'dr_peau', 0.035, 4, 300); prism([(-4.8, 0.1), (-5.5, 0.55), (-4.9, 0.85), (-4.75, 0.45)], 0.1, 'dr_aile', bevel=0.03)
    for s, n in ((1, 'aileG'), (-1, 'aileD')):
        part(n, (0.5, s * 0.5, 0.45)); O = [(0.8, 0.5, 0.45), (1.1, 2.0, 1.0), (0.4, 4.6, 0.7), (-0.5, 3.7, 0.55), (-0.9, 3.0, 0.6), (-1.5, 2.3, 0.5), (-1.3, 1.6, 0.5), (-1.7, 1.0, 0.35), (-1.0, 0.45, 0.35)]; make([(x, s * y, z + e) for e in (-0.03, 0.03) for x, y, z in O], [(i, (i + 1) % 9, 9 + (i + 1) % 9, 9 + i) for i in range(9)] + [t for o in (0, 9) for t in ((o, o + 1, o + 7), (o, o + 7, o + 8), (o + 1, o + 2, o + 3), (o + 1, o + 3, o + 4), (o + 1, o + 4, o + 5), (o + 1, o + 5, o + 6), (o + 1, o + 6, o + 7))], 'dr_aile', cut=0.09, angle=70)
        tube([(0.6, s * 0.4, 0.45), (1.1, s * 2.0, 1.05), (0.4, s * 4.6, 0.72)], [0.2, 0.13, 0.03], 'dr_peau', 8); [tube([(1.08, s * 2.0, 1.02), (x, s * y, z)], [0.09, 0.025], 'dr_dos', 6) for x, y, z in ((-0.9, 3.0, 0.62), (-1.3, 1.6, 0.52), (-0.5, 3.7, 0.57))]; cyl(0.07, 0.005, 0.3, (1.15, s * 2.0, 1.05), 'corne_', 6, R(0.9, 'Y'), 0)
    for s in (-1, 1): fondre(lambda: tube([(-0.5, s * 0.5, -0.3), (-0.7, s * 0.6, -0.8), (-1.1, s * 0.6, -1.1)], [0.3, 0.2, 0.13], 'g_blanc', 10), 'dr_peau', 0.05, 4, 200); griffes(-1.1, s * 0.6, -1.12, 3, 0.25, 0.1)
    fin(sol=False, portee=0.9)
def crabe():
    fondre(lambda: ball(1.0, (0, 0, 1.0), 'g_blanc', (0.9, 1.35, 0.55), 20), 'c_peau', 0.06, 5, 800); ball(0.9, (0.02, 0, 0.85), 'c_clair', (0.9, 1.3, 0.45), 16); [ball(0.13, (-0.3 + 0.35 * (i % 3), (i - 2.5) * 0.36, 1.48 - 0.05 * abs(i - 2.5)), 'c_clair', (1, 1, 0.5), 8) for i in range(6)]
    for s in (-1, 1): cyl(0.07, 0.07, 0.5, (0.65, s * 0.35, 1.3), 'c_peau', 8); ball(0.2, (0.66, s * 0.35, 1.9), 'oeilb', seg=12); ball(0.11, (0.8, s * 0.35, 1.92), 'pup')
    tube([(0.86, 0.3, 0.98), (0.95, 0, 0.9), (0.86, -0.3, 0.98)], 0.03, 'm_tete', 6)
    for s, n in ((1, 'pinceG'), (-1, 'pinceD')):
        part(n, (0.5, s * 1.0, 1.0)); fondre(lambda: (tube([(0.5, s * 1.0, 1.0), (0.95, s * 1.6, 1.15), (1.35, s * 1.5, 1.4)], [0.18, 0.2, 0.2], 'g_blanc', 10), ball(0.45, (1.65, s * 1.4, 1.6), 'g_blanc', (1.2, 0.7, 1))), 'c_peau', 0.05, 5, 480); tube([(1.8, s * 1.4, 1.85), (2.3, s * 1.3, 2.15), (2.55, s * 1.25, 1.85)], [0.24, 0.17, 0.03], 'c_peau', 8); tube([(1.9, s * 1.4, 1.5), (2.3, s * 1.35, 1.45), (2.55, s * 1.3, 1.72)], [0.19, 0.12, 0.03], 'c_clair', 8)
    for s, n in ((1, 'pattesG'), (-1, 'pattesD')): part(n, (0, s * 0.95, 0.9)); [tube([(-0.5 + i * 0.35, s * 0.95, 0.9), (-0.65 + i * 0.42, s * 1.75, 1.15), (-0.75 + i * 0.47, s * 2.15, 0)], [0.13, 0.11, 0.03], 'c_peau', 8) for i in range(4)]
    fin(sol=False, portee=0.7)
def tentacule():
    """un anneau de tentacule, du pivot z = 0 à z = 1 : empilé et rétréci par le jeu ; les ventouses regardent +x"""
    lathe([(1.0, -0.12), (1.06, 0.15), (1.0, 0.5), (0.97, 0.85), (0.9, 1.05)], 'k_peau', (0, 0, 0), 20, None, 80, None, False); [(ring(0.24, 0.1, (0.92, s * 0.4, z), 'k_ventre', 12, 6, R(PI / 2, 'Y') ), ball(0.2, (0.9, s * 0.4, z), 'dr_dos', (0.5, 1, 1), 8)) for s in (-1, 1) for z in (0.22, 0.74)]; ball(0.9, (0.14, 0, 0.45), 'k_ventre', (0.93, 0.8, 0.62), 12); fin(sol=False, portee=0.3)
def soucoupe():
    lathe([(0.3, -0.35), (1.3, -0.3), (2.4, 0.0), (2.6, 0.12), (2.4, 0.26), (1.2, 0.62), (0.9, 0.66)], 'u_metal', (0, 0, 0), 40); ball(0.95, (0, 0, 0.6), 'u_dome', (1, 1, 0.85), 24, None, 0); [ball(0.14, (2.35 * math.cos(a), 2.35 * math.sin(a), 0.0), 'u_lampe', seg=8) for a in [i * TAU / 12 for i in range(12)]]; cyl(0.75, 0.55, 0.16, (0, 0, -0.5), 'u_dome', 24); ring(1.5, 0.07, (0, 0, 0.52), 'dr_aile', 36, 6); fin(sol=False, portee=0.6)
def mouton():
    rn_ = [(math.cos(i * 2.4) * math.sqrt(1 - (1 - 2 * (i + 0.5) / 26) ** 2), math.sin(i * 2.4) * math.sqrt(1 - (1 - 2 * (i + 0.5) / 26) ** 2), 1 - 2 * (i + 0.5) / 26) for i in range(26)]
    fondre(lambda: (ball(0.42, (0, 0, 0.72), 'g_blanc', (1.35, 1, 0.9)), [ball(0.17, (x * 0.52, y * 0.38, 0.72 + z * 0.34), 'g_blanc') for x, y, z in rn_]), 'laine', 0.035, 3, 1100)
    part('tete', (0.5, 0, 0.9)); fondre(lambda: boules([(0.62, 0, 0.95, 0.2), (0.8, 0, 0.87, 0.15, (1.2, 0.9, 0.9))]), 'm_tete', 0.025, 4, 260); ball(0.17, (0.56, 0, 1.13), 'laine', seg=10)
    for s in (-1, 1): ball(0.05, (0.77, s * 0.12, 1.02), 'oeilb', seg=8); ball(0.026, (0.81, s * 0.135, 1.02), 'pup', seg=6); ball(0.1, (0.56, s * 0.24, 1.02), 'm_tete', (0.5, 1.2, 0.5), 8)
    for n, x in (('A', 0.32), ('B', -0.34)):
        for s in (1, -1): part('cuisse' + n + ('G' if s > 0 else 'D'), (x, s * 0.2, 0.5)); cyl(0.06, 0.07, 0.5, (x, s * 0.2, 0), 'm_tete', 8)
    fin(portee=0.3)
def personne(nom, haut):
    """spectateur : jambes, bras et tête mobiles ; le haut prend la couleur de chacun"""
    fondre(lambda: (ball(0.24, (0, 0, 1.0), 'g_blanc', (0.8, 1.05, 1)), ball(0.25, (0, 0, 1.3), 'g_blanc', (0.8, 1.15, 0.9))), 'g_teinte', 0.035, 6, 420)
    part('tete', (0, 0, 1.52)); ball(0.24, (0, 0, 1.78), 'g_peaub' if nom == 2 else 'g_peau', (0.95, 0.95, 1.05), 16)
    for s in (-1, 1): ball(0.045, (0.2, s * 0.085, 1.82), 'oeilb', (0.6, 1, 1.2), 8); ball(0.026, (0.226, s * 0.085, 1.82), 'pup', seg=6)
    tube([(0.205, 0.08, 1.7), (0.235, 0, 1.675), (0.205, -0.08, 1.7)], 0.014, 'gueule', 5); haut()
    for s, L in ((1, 'G'), (-1, 'D')):
        part('bras' + L, (0, s * 0.27, 1.4)); tube([(0, s * 0.27, 1.4), (0.03, s * 0.36, 1.15), (0.1, s * 0.36, 0.95)], [0.09, 0.075, 0.06], 'g_teintef', 8); ball(0.08, (0.12, s * 0.36, 0.9), 'g_peaub' if nom == 2 else 'g_peau', seg=8)
        part('cuisse' + L, (0, s * 0.12, 0.85)); tube([(0, s * 0.12, 0.88), (0.02, s * 0.13, 0.45), (0, s * 0.13, 0.08)], [0.13, 0.1, 0.08], 'g_jean', 8); ball(0.11, (0.06, s * 0.13, 0.07), 'g_noir', (1.4, 0.9, 0.65), 8)
    fin(portee=0.35)
def gens1(): personne(1, lambda: (ball(0.25, (-0.015, 0, 1.84), 'g_teinte', (1, 1, 0.95), 14, None, 0.15), ball(0.2, (0.2, 0, 1.9), 'g_teintef', (1, 0.95, 0.14), 10)))      # casquette
def gens2(): personne(2, lambda: fondre(lambda: [ball(0.16, (-0.06 + 0.1 * math.sin(i * 2), 0.17 * math.cos(i * 2), 1.92 + 0.06 * (i % 3)), 'g_blanc') for i in range(9)], 'm_tete', 0.03, 3, 300))    # cheveux
def gens3(): personne(3, lambda: (cyl(0.4, 0.36, 0.04, (0, 0, 1.92), 'dr_ventre', 18), ball(0.24, (0, 0, 1.94), 'dr_ventre', (1, 1, 0.8), 14, None, 0)))    # chapeau de paille
def pingouin():
    fondre(lambda: (ball(0.42, (0, 0, 0.55), 'g_blanc', (0.95, 1, 1.25)), ball(0.3, (0.03, 0, 1.15), 'g_blanc')), 'p_noir', 0.035, 6, 560); ball(0.4, (0.1, 0, 0.55), 'p_blanc', (0.85, 0.85, 1.15), 16); [ball(0.14, (0.2, s * 0.1, 1.18), 'p_blanc', seg=10) for s in (-1, 1)]; [ball(0.035, (0.33, s * 0.1, 1.23), 'pup', seg=6) for s in (-1, 1)]; cyl(0.08, 0.005, 0.24, (0.27, 0, 1.1), 'p_bec', 8, R(1.6, 'Y'), 0); ring(0.25, 0.07, (0.02, 0, 0.93), 'g_teinte', 18, 6)
    for s, L in ((1, 'G'), (-1, 'D')): part('bras' + L, (0, s * 0.36, 0.85)); ball(0.24, (0, s * 0.43, 0.62), 'p_noir', (0.5, 0.25, 1.15), 10); part('cuisse' + L, (0, s * 0.17, 0.2)); ball(0.14, (0.1, s * 0.17, 0.05), 'p_bec', (1.3, 0.9, 0.4), 8)
    fin(portee=0.3)
def fantome():
    """flotte : centré sur sa robe"""
    fondre(lambda: (ball(0.5, (0, 0, 1.3), 'g_blanc', (0.95, 1, 1.1)), tube([(0, 0, 1.3), (-0.05, 0, 0.7), (-0.25, 0, 0.2)], [0.5, 0.52, 0.5], 'g_blanc', 14), [ball(0.2, (-0.25 + 0.4 * math.cos(a), 0.4 * math.sin(a), 0.0 + 0.1 * (i % 2)), 'g_blanc') for i, a in enumerate([k * TAU / 7 for k in range(7)])]), 'f_lumi', 0.05, 5, 900); [ball(0.1, (0.43, s * 0.17, 1.42), 'f_noir', (0.5, 1, 1.5), 10) for s in (-1, 1)]; ball(0.12, (0.47, 0, 1.13), 'f_noir', (0.4, 1, 1.3), 10)
    for s, L in ((1, 'G'), (-1, 'D')): part('bras' + L, (0.05, s * 0.45, 1.1)); fondre(lambda: tube([(0.05, s * 0.4, 1.1), (0.35, s * 0.62, 1.05), (0.6, s * 0.6, 1.2)], [0.15, 0.13, 0.1], 'g_blanc', 10), 'f_lumi', 0.035, 4, 160)
    fin(sol=False, portee=0.4)
def poisson():
    fondre(lambda: ball(0.5, (0, 0, 0), 'g_blanc', (1.3, 0.45, 0.85), 16), 'g_teinte', 0.04, 4, 420); [ring(0.36, 0.05, (x, 0, 0), 'g_blanc', 18, 5, R(PI / 2, 'Y') @ Matrix.Diagonal((1, 0.5, 1, 1)), 1) for x in (0.2, -0.12)]; [(ball(0.09, (0.45, s * 0.14, 0.1), 'oeilb', seg=8), ball(0.05, (0.48, s * 0.2, 0.1), 'pup', seg=6)) for s in (-1, 1)]; prism([(-0.25, 0.35), (0.25, 0.38), (-0.2, 0.75)], 0.05, 'dr_ventre', bevel=0.01)
    part('queue1', (-0.58, 0, 0)); prism([(-0.55, 0.05), (-1.0, 0.42), (-0.88, 0), (-1.0, -0.42), (-0.55, -0.05)], 0.06, 'dr_ventre', bevel=0.015); fin(sol=False, portee=0.3)
# ---- objets qu'on envoie valser
def cone(): lathe([(0.27, 0.07), (0.2, 0.3)], 'cone_', seg=16); lathe([(0.2, 0.3), (0.14, 0.5)], 'g_blanc', seg=16); lathe([(0.14, 0.5), (0.05, 0.82), (0.0, 0.84)], 'cone_', seg=16); box(0.66, 0.66, 0.08, (0, 0, 0), 'cone_', 0.03); fin(portee=0.3)
def pneu1():
    """centré"""
    ring(0.4, 0.21, (0, 0, 0), 'pn_', 20, 10); ring(0.41, 0.212, (0, 0, 0), 'g_teinte', 20, 10, None, 0.25); fin(sol=False, portee=0.3)
def balle():
    """ballon de plage, centré"""
    for k in range(6): P = [(math.cos(-PI / 2 + PI * j / 10) * 0.75, math.sin(-PI / 2 + PI * j / 10) * 0.75) for j in range(11)]; make([(math.cos((k + i / 4) * TAU / 6) * r, math.sin((k + i / 4) * TAU / 6) * r, z) for r, z in P for i in range(5)], [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(10) for i in range(4)], ('g_teinte', 'g_blanc')[k % 2], angle=80)
    fin(sol=False, portee=0.3, force=0.2)
def caisse():
    """centrée"""
    box(1.0, 1.0, 1.0, (0, 0, -0.5), 'bois_', 0.03); [box(1.06, 0.14, 0.14, (0, a, b - 0.07), 'boisf_', 0.02) for a in (-0.46, 0.46) for b in (-0.45, 0.45)]; [box(0.14, 1.06, 0.14, (a, 0, b - 0.07), 'boisf_', 0.02) for a in (-0.46, 0.46) for b in (-0.45, 0.45)]; [box(0.14, 0.14, 1.06, (a, b, -0.53), 'boisf_', 0.02) for a in (-0.46, 0.46) for b in (-0.46, 0.46)]; fin(sol=False, portee=0.3)
def boule(): ball(0.7, (0, 0, 0), 'laine', seg=14); fin(sol=False, portee=0.3, force=0.2)
CREATURES = [trex, brachio, ptero, yeti, baleine, dragon, crabe, tentacule, soucoupe, mouton, gens1, gens2, gens3, pingouin, fantome, poisson, cone, pneu1, balle, caisse, boule]
