"""Bâtiments, unités et décor de Bastion Clash.
blender -b --factory-startup -P tools/jeux3d/bastion.py [-- <planche.png> [noms…]]     -> bastion/models/pieces.bin
Cotes : celles du moteur (rayon r et hauteur h de bastion/engine/core.js). Parties mobiles attendues par bastion/view/three3d.js :
tour (visée), tourne (rotation lente), piston (va-et-vient), balise (clignote), pieds (mode Siège), charge, gaz, soudure."""
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from atelier import *
from atelier import _cur
PAL.update(eq=('equipe', '#ffffff'), eqs=('equipe', '#9a9a9a'), acier=('metal', '#8b94a4'), clair=('metal', '#c3cad6'), fonce=('metal', '#525a69'), noir=('mat', '#2b2f38'), pneu=('mat', '#1d2026'), beton=('mat', '#a09c92'), dalle=('mat', '#7f828a'), jaune=('mat', '#f2b630'), orange=('mat', '#e8742a'), blanc=('mat', '#e6e8ec'), vert=('mat', '#58a05a'), rouge=('mat', '#c93a2e'), cuivre=('metal', '#c98148'), or_=('metal', '#e2b04a'), graph=('metal', '#4a5164'), graphc=('metal', '#7d89a3'), nuit=('mat', '#232937'),
           cyan=('lueur', '#4fe9ff'), cyanc=('lueur', '#c9fbff'), ambre=('lueur', '#ffc14a'), feu=('lueur', '#ff7a3a'), vertl=('lueur', '#5cf09a'), rougel=('lueur', '#ff5a48'), vis=('lueur', '#8fe6ff'), cristal=('cristal', '#46d8f2'), cristalc=('cristal', '#a6f4ff'),
           ecorce=('mat', '#6b4a30'), feuille=('teinte', '#ffffff'), feuilleb=('teinte', '#d2d2d2'), roche=('teinte', '#ffffff'), basalte=('teinte', '#ffffff'), lave=('lueur', '#ff6a1e'))
def boulons(r, z, n, col='acier', s=1.4, seg=8): rond(n, lambda i: cyl(s, s * 0.8, 1.2, (r, 0, z), col, seg, bevel=0.3, cut=99), PI / n)
def socle(r, n=8, col='dalle', liseré='jaune'):
    lathe([(r * 1.12, 0), (r * 1.12, 2.4), (r * 1.06, 4.4), (r * 0.98, 5), (0, 5)], col, seg=n * 4 if n > 8 else n, rot=R(PI / n, 'Z'), cut=r * 0.3); rond(n, lambda i: box(r * 0.2, 1.8, 0.7, (r * 1.0, 0, 4.4), liseré, 0.2), 0)
def vent(x, y, z, w=9, d=7, col='fonce'):
    box(w, d, 3.2, (x, y, z), col, 0.6); [box(w * 0.8, 0.9, 0.8, (x, y + (i - 1.5) * d * 0.21, z + 3), 'noir', 0.1, cut=99) for i in range(4)]
def porte(x, y, z, w, h, a=0, col='fonce'):
    with pose(T((x, y, z)) @ R(a, 'Z')): box(2.6, w + 4, h + 3, (0, 0, 0), col, 0.8); box(1.2, w, h, (1.2, 0, 0.3), 'noir', 0.3); [box(0.8, w * 0.96, 0.9, (1.9, 0, h * k), 'acier', 0.2, cut=99) for k in (0.25, 0.5, 0.75)]; box(1.6, w * 0.8, 1.3, (1.6, 0, h + 0.8), 'ambre', 0.3, cut=99)
def antenne(x, y, z, h=16): cyl(1.1, 0.4, h, (x, y, z), 'clair', 8, bevel=0); ball(1.5, (x, y, z + h), 'rougel', seg=8); [box(5, 0.7, 0.7, (x, y, z + h * k), 'clair', 0.1, cut=99) for k in (0.55, 0.75)]
def parabole(r, inc=0.6):
    with pose(R(inc, 'Y')): lathe([(0.1, 0), (r * 0.5, r * 0.1), (r * 0.85, r * 0.3), (r, r * 0.46), (r * 1.02, r * 0.5), (r * 0.9, r * 0.42), (r * 0.5, r * 0.2), (0.1, r * 0.1)], 'clair', seg=24, angle=50); cyl(0.5, 0.4, r * 0.62, (0, 0, r * 0.1), 'fonce', 8); ball(r * 0.12, (0, 0, r * 0.72), 'ambre', seg=8)
def fenetres(n, r, z, w=4, h=2.2, col='ambre', tour=0): rond(n, lambda i: box(0.8, w, h, (r, 0, z), col, 0.2, cut=99), tour)

# ================================================================ bâtiments des Terriens
def hq():
    r, h = 48, 54; socle(r); lathe([(r * 0.95, 5), (r * 0.93, 12), (r * 0.84, 30), (r * 0.8, 33), (0, 33)], 'acier', seg=8, rot=R(PI / 8, 'Z'), cut=11)
    rond(8, lambda i: box(1.6, 22, 3, (r * 0.86, 0, 12), 'eq', 0.5, R(-0.28, 'Y')), 0); fenetres(8, r * 0.815, 21, 13, 3); porte(r * 0.85, 0, 5, 18, 15)
    rond(4, lambda i: (lathe([(12, 5), (12, 9), (10.4, 11), (10, 34), (11.4, 36), (11.4, 40), (9, 41.5), (0, 41.5)], 'eq', (r * 0.72, 0, 0), 8, angle=30, cut=8), box(8, 8, 2, (r * 0.72, 0, 41), 'fonce', 0.6), cyl(1.7, 1.5, 13, (r * 0.72 + 4, 2.4, 39), 'noir', 10, R(PI / 2, 'Y'), 0.3), cyl(1.7, 1.5, 13, (r * 0.72 + 4, -2.4, 39), 'noir', 10, R(PI / 2, 'Y'), 0.3)), PI / 4)
    lathe([(r * 0.62, 33), (r * 0.6, 36), (r * 0.5, 47), (r * 0.46, 48.5), (0, 48.5)], 'eq', seg=8, rot=R(PI / 8, 'Z'), cut=9); fenetres(8, r * 0.555 * 0.94, 38.5, 9, 3.4, 'vis'); lathe([(r * 0.44, 48), (r * 0.44, 50.5), (r * 0.42, 51.2), (0, 51.2)], 'fonce', seg=32, cut=8); ring(r * 0.36, 0.7, (0, 0, 51.4), 'jaune', 36, 6)
    [box(2.2, 11, 0.6, (x, 0, 51.1), 'blanc', 0.1) for x in (-4, 4)]; box(8, 2.2, 0.6, (0, 0, 51.1), 'blanc', 0.1); rond(6, lambda i: ball(1.2, (r * 0.36, 0, 52), 'cyan', seg=8)); vent(-r * 0.6, 0, 32.5, 10, 14); vent(0, r * 0.62, 32.5, 14, 9)
    part('tourne', (-r * 0.05, -r * 0.62, 33)); cyl(3.4, 2.2, 13, (-r * 0.05, -r * 0.62, 33), 'fonce', 12)
    with pose(T((-r * 0.05, -r * 0.62, 47))): parabole(12, 0.7)
    fin()
def pylon():
    r, h = 22, 48; socle(r, 8); box(r * 1.35, r * 1.35, 9, (0, 0, 5), 'fonce', 2); [porte(math.cos(a) * r * 0.68, math.sin(a) * r * 0.68, 5, 8, 6, a) for a in (0,)]
    for sx in (-1, 1):
        for sy in (-1, 1): lathe([(6.6, 10), (6.8, 12), (6.8, 26), (6.2, 30), (4.4, 32.8), (0, 34)], 'eq', (sx * r * 0.36, sy * r * 0.36, 0), 16, angle=40, cut=6); ring(6.9, 0.8, (sx * r * 0.36, sy * r * 0.36, 15), 'clair', 18, 6); ring(6.9, 0.8, (sx * r * 0.36, sy * r * 0.36, 25), 'clair', 18, 6); cyl(1.6, 1.4, 2.2, (sx * r * 0.36, sy * r * 0.36, 33.4), 'jaune', 10)
    cyl(5, 4, 27, (0, 0, 12), 'fonce', 12); [tube([(sx * 11, 0, 20), (sx * 14, 0, 20), (sx * 14.5, 0, 14), (sx * 14.5, 0, 9)], 1.2, 'cuivre') for sx in (-1, 1)]
    part('tourne', (0, 0, 40)); ring(8.6, 0.9, (0, 0, 40), 'clair', 24, 6); [ball(1.7, (math.cos(a) * 8.6, math.sin(a) * 8.6, 40), 'cyan', seg=8) for a in (0, TAU / 3, 2 * TAU / 3)]; ball(4.6, (0, 0, 42), 'cyan', (1, 1, 1.25), 12); fin()
def extractor():
    r, h = 28, 42; socle(r, 10); lathe([(r * 0.92, 5), (r * 0.9, 9), (r * 0.74, 24), (r * 0.7, 26), (r * 0.62, 26), (r * 0.6, 20), (0, 20)], 'acier', seg=20, cut=8); ring(r * 0.86, 1.7, (0, 0, 13), 'eq', 30, 8, aplat=1.6); ring(r * 0.68, 1.3, (0, 0, 26), 'jaune', 28, 6)
    for i in range(3):
        a = i * TAU / 3 + 0.5; x, y = math.cos(a) * r * 0.74, math.sin(a) * r * 0.74; lathe([(7.6, 5), (7.6, 28), (6.6, 31.4), (3.6, 33.6), (0, 34.2)], 'clair', (x, y, 0), 18, angle=40, cut=7); [ring(7.7, 0.7, (x, y, z), 'eq', 18, 6) for z in (12, 24)]; tube([(x, y, 33), (x * 0.95, y * 0.95, 37), (x * 0.6, y * 0.6, 37), (x * 0.42, y * 0.42, 31), (x * 0.4, y * 0.4, 22)], 1.7, 'cuivre'); box(3, 3, 1, (x, y, 34), 'rouge', 0.3)
    rond(3, lambda i: vent(r * 0.86, 0, 5, 8, 9), -0.55); cyl(r * 0.42, r * 0.42, 3, (0, 0, 19), 'vertl', 20)
    part('piston', (0, 0, 26)); cyl(r * 0.2, r * 0.2, 12, (0, 0, 22), 'vertl', 16); cyl(r * 0.3, r * 0.26, 4, (0, 0, 33), 'eq', 16); fin()
def barracks():
    r, h = 36, 40; socle(r); box(r * 1.5, r * 1.36, 19, (0, 0, 5), 'acier', 2.4, top=(0.95, 0.95)); [box(r * 1.54, 3.4, 20, (0, s * r * 0.46, 5), 'fonce', 0.8) for s in (-1, 1)]
    P = [(-r * 0.62, 0), (r * 0.62, 0), (r * 0.62, 4), (r * 0.44, 11), (-r * 0.44, 11), (-r * 0.62, 4)]; prism([(y, z) for y, z in P], r * 1.3, 'eq', (0, 0, 23.5), R(PI / 2, 'Z'), 1.4, 8)
    [box(3.2, r * 1.0, 1.2, (x, 0, 34), 'clair', 0.4) for x in (-r * 0.42, 0, r * 0.42)]; vent(-r * 0.2, 0, 34.2, 11, 12); cyl(4.2, 4.2, 3, (r * 0.2, 6, 34), 'fonce', 14); cyl(3.2, 3.2, 0.5, (r * 0.2, 6, 37), 'noir', 14)
    porte(r * 0.74, 0, 5, 22, 13); [box(9, 5, 7, (r * 0.86, s * 17, 5), 'beton', 1) for s in (-1, 1)]; [box(1, 3, 2.4, (r * 0.755, s * 18, 15), 'ambre', 0.3) for s in (-1, 1)]
    [box(4.5, 0.9, 2.4, (x, s * r * 0.715, 13), 'ambre', 0.2, cut=99) for x in (-16, -6, 6, 16) for s in (-1, 1)]; antenne(-r * 0.55, -r * 0.36, 26, 18); [box(6, 6, 6, (-r * 0.94, y, 5), c, 0.5) for y, c in ((-8, 'vert'), (0, 'vert'))]; box(5, 5, 5, (-r * 0.93, -5, 11), 'orange', 0.5)
    box(9, 9, 0.8, (r * 0.2, -9, 34.2), 'blanc', 0.2); prism([(-3, -1), (0, 2), (3, -1), (3, 1), (0, 4), (-3, 1)], 0.8, 'rouge', (r * 0.2, -9, 35.4), R(PI / 2, 'X') @ R(PI / 2, 'Y'), 0.1); fin()
def factory():
    r, h = 41, 46; socle(r); box(r * 1.62, r * 1.5, 20, (0, 0, 5), 'fonce', 2.4)
    for s in (-1, 1):
        n = 9; P = [(-r * 0.33, 0), (r * 0.33, 0)] + [(math.cos(i * PI / n) * r * 0.33, 2.5 + math.sin(i * PI / n) * 12) for i in range(n + 1)]; prism(P, r * 1.42, 'eq', (0, s * r * 0.36, 24.6), R(PI / 2, 'Z'), 0.8, 9); [prism([(math.cos(i * PI / n) * r * k, 2.5 + math.sin(i * PI / n) * 36.4 * k) for i in range(n + 1) for k in [0.345]] + [(math.cos(i * PI / n) * r * 0.32, 2.5 + math.sin(i * PI / n) * 11.6) for i in range(n, -1, -1)], 2.6, 'clair', (x, s * r * 0.36, 24.8), R(PI / 2, 'Z'), 0.2) for x in (-22, -7, 8, 23)]
        porte(r * 0.79, s * r * 0.36, 5, 20, 16); box(12, 4, 1.5, (r * 0.94, s * r * 0.36, 4.6), 'jaune', 0.3)
    for s in (-1, 1): lathe([(6.4, 24), (5.2, 30), (4.6, 46), (5.6, 47), (5.6, 50), (4.4, 50), (4.2, 46), (0, 46)], 'beton', (-r * 0.66, s * 9, 0), 16, cut=7); ring(5, 0.8, (-r * 0.66, s * 9, 42), 'rouge', 16, 6); cyl(4, 4, 0.8, (-r * 0.66, s * 9, 46.2), 'feu', 14)
    box(r * 1.3, 6, 3, (0, 0, 26), 'jaune', 0.6); box(9, 9, 5, (r * 0.3, 0, 28.4), 'jaune', 1); [box(6, 0.9, 3, (x, s * r * 0.755, 14), 'ambre', 0.2) for x in (-20, -8, 4, 16) for s in (-1, 1)]; [tube([(-r * 0.8, y, 8), (-r * 0.94, y, 8), (-r * 0.94, y, 5)], 1.8, 'cuivre') for y in (-16, 0, 16)]; fin()
def starport():
    r, h = 42, 48; socle(r); lathe([(r * 1.0, 5), (r * 0.98, 14), (r * 0.94, 17), (0, 17)], 'fonce', seg=8, rot=R(PI / 8, 'Z'), cut=10); cyl(r * 0.82, r * 0.82, 1.6, (-3, 0, 16.6), 'dalle', 40, bevel=0.4, cut=10); ring(r * 0.72, 0.9, (-3, 0, 18.4), 'eq', 44, 6); ring(r * 0.5, 0.5, (-3, 0, 18.3), 'jaune', 36, 6)
    [box(3.4, 20, 0.7, (-3 + x, 0, 18), 'blanc', 0.15) for x in (-7, 7)]; box(14, 3.4, 0.7, (-3, 0, 18), 'blanc', 0.15); rond(8, lambda i: (box(5, 3, 1.4, (r * 0.86, 0, 17), 'jaune', 0.3), ball(1.5, (r * 0.9, 0, 19), 'cyan', seg=8)), PI / 8); rond(8, lambda i: box(1.6, 18, 4, (r * 0.93, 0, 9), 'eq', 0.4))
    with pose(T((r * 0.62, r * 0.5, 0))): cyl(8, 6.6, 24, (0, 0, 14), 'acier', 8); lathe([(7, 36), (10.4, 39), (10.4, 45), (8, 47.6), (0, 48)], 'eq', seg=8, angle=30); fenetres(8, 9.7, 40.5, 6.6, 3.4, 'vis', PI / 8); antenne(-3, 0, 47, 10)
    box(20, 13, 11, (-r * 0.5, -r * 0.62, 17), 'eq', 1.6); vent(-r * 0.5, -r * 0.62, 28, 10, 8); tube([(-r * 0.2, -r * 0.62, 20), (0, -r * 0.6, 20), (3, -r * 0.55, 18)], 1.3, 'cuivre')
    part('tourne', (r * 0.62 + 3, r * 0.5, 48)); cyl(1.4, 1.2, 5, (r * 0.62 + 3, r * 0.5, 47.5), 'fonce', 8); 
    with pose(T((r * 0.62 + 3, r * 0.5, 52))): box(3, 15, 4, (0, 0, 0), 'clair', 0.8); box(0.8, 13, 2.6, (1.5, 0, 0.7), 'noir', 0.2)
    fin()
def turret():
    r, h = 25, 36; socle(r); lathe([(r * 0.95, 5), (r * 0.9, 13), (r * 0.7, 20), (r * 0.66, 21), (0, 21)], 'beton', seg=8, rot=R(PI / 8, 'Z'), cut=8); rond(8, lambda i: box(1.6, 9, 2.4, (r * 0.86, 0, 9.5), 'noir', 0.4)); rond(4, lambda i: box(9, 7, 5, (r * 1.0, 0, 5), 'eq', 1), PI / 4)
    ring(r * 0.52, 1.4, (0, 0, 21.5), 'fonce', 28, 6); part('tour', (0, 0, 22)); cyl(11, 10, 3.6, (0, 0, 21.6), 'fonce', 20); box(18, 15, 10, (-1, 0, 24.6), 'eq', 2, top=(0.72, 0.84)); box(4, 9, 3, (6.6, 0, 28), 'vis', 0.7)
    for s in (-1, 1): box(17, 6, 9, (0, s * 11, 25), 'eqs', 1.4); [cyl(1.7, 1.7, 20, (5, s * 11 + dy, 28 + dz), 'noir', 12, R(PI / 2, 'Y'), 0.3) for dy in (-1.5, 1.5) for dz in (0, 3)]; box(4, 7, 8, (17, s * 11, 25.4), 'fonce', 0.8); [cyl(1, 1, 0.6, (25.1, s * 11 + dy, 28 + dz), 'feu', 8, R(PI / 2, 'Y'), 0) for dy in (-1.5, 1.5) for dz in (0, 3)]; box(8, 4, 6, (-10, s * 11, 26), 'jaune', 0.8)
    antenne(-7, 4, 34, 8); fin()
def tesla():
    r, h = 28, 58; socle(r, 10); lathe([(r * 0.86, 5), (r * 0.8, 11), (r * 0.5, 17), (r * 0.4, 22), (0, 22)], 'fonce', seg=20, cut=8); rond(5, lambda i: (prism([(r * 0.92, 0), (r * 0.92, 5), (r * 0.44, 21), (r * 0.3, 21), (r * 0.5, 0)], 4.6, 'eq', (0, 0, 5), None, 0.9), ball(1.7, (r * 0.86, 0, 12), 'cyan', seg=8)))
    cyl(6.6, 4.6, 38, (0, 0, 16), 'acier', 16, cut=7); [ring(R0, 1.9, (0, 0, z), 'cuivre', 30, 8) for R0, z in ((13.6, 26), (13.2, 30), (12.4, 34), (11.4, 38), (10.2, 42), (9, 46))]; rond(3, lambda i: box(1.6, 2.2, 24, (9.6, 0, 24), 'noir', 0.4)); [ring(R0 + 0.4, 0.6, (0, 0, z), 'cyan', 30, 6) for R0, z in ((14.2, 28), (11.8, 36), (9.6, 44))]
    lathe([(8, 50), (9.4, 52), (8, 54), (0, 54)], 'clair', seg=20); part('tourne', (0, 0, 60)); ball(7.6, (0, 0, 60), 'cyanc', seg=18); ring(11, 0.7, (0, 0, 60), 'cyan', 26, 6, R(0.5, 'X')); ring(12.6, 0.6, (0, 0, 60), 'cyan', 26, 6, R(-0.6, 'Y')); fin()
def wall():
    r, h = 20, 28; box(r * 1.7, r * 1.7, 5, (0, 0, 0), 'dalle', 1.2); box(r * 1.5, r * 1.5, 18, (0, 0, 5), 'beton', 2.4, top=(0.84, 0.84)); [box(5, 5, 22, (sx * r * 0.66, sy * r * 0.66, 3), 'fonce', 1, top=(0.8, 0.8)) for sx in (-1, 1) for sy in (-1, 1)]; box(r * 1.24, r * 1.24, 4.4, (0, 0, 23), 'eq', 1.4); box(r * 0.7, r * 0.7, 1.6, (0, 0, 27.2), 'fonce', 0.5); [box(0.8, 10, 2, (s * r * 0.71, 0, 13), 'ambre', 0.2) for s in (-1, 1)]; [box(10, 0.8, 2, (0, s * r * 0.71, 13), 'ambre', 0.2) for s in (-1, 1)]; [box(2, r * 0.62, 0.5, (x, 0, 27.5), 'jaune', 0.1, R(0.5, 'Z')) for x in (-4, 0, 4)]; fin()
def armory():
    r, h = 34, 42; socle(r, 6); lathe([(r * 0.96, 5), (r * 0.94, 16), (r * 0.8, 21), (0, 21)], 'acier', seg=6, cut=9); fenetres(6, r * 0.82, 10, 15, 4, 'vis', PI / 6); lathe([(r * 0.7, 21), (r * 0.68, 26), (r * 0.56, 33), (r * 0.36, 37), (0, 38)], 'eq', seg=24, cut=7, angle=30); rond(6, lambda i: prism([(r * 0.72, 0), (r * 0.7, 7), (r * 0.36, 17), (r * 0.3, 17), (r * 0.6, 0)], 2.6, 'clair', (0, 0, 21), None, 0.6))
    ring(r * 0.5, 0.8, (0, 0, 35.4), 'cyan', 30, 6); porte(r * 0.8, 0, 5, 13, 11); [(box(9, 7, 6, (-r * 0.5, s * r * 0.8, 5), 'orange', 0.8), cyl(3, 3, 9, (-r * 0.15, s * r * 0.92, 5), 'rouge', 14)) for s in (-1, 1)]
    part('tourne', (0, 0, 38)); cyl(3.6, 2.4, 7, (0, 0, 37), 'fonce', 12); 
    with pose(T((0, 0, 45))): parabole(9.4, 0.65)
    box(8, 2.4, 2.4, (-6, 0, 42), 'jaune', 0.5); fin()
def radar():
    r, h = 20, 72; socle(r, 6); lathe([(r * 0.8, 5), (r * 0.76, 12), (r * 0.5, 15), (0, 15)], 'eq', seg=6, cut=7); L = [[(sx * 8.4, sy * 8.4, 13), (sx * 4, sy * 4, 58)] for sx in (-1, 1) for sy in (-1, 1)]; [tube(l, [1.5, 1], 'fonce', 8) for l in L]
    for k in range(5):
        a, b = k / 5, (k + 1) / 5; w0, w1 = 8.4 - 4.4 * a, 8.4 - 4.4 * b; z0, z1 = 13 + 45 * a, 13 + 45 * b
        for i in range(4):
            with pose(R(i * PI / 2, 'Z')): tube([(w0, -w0, z0), (w1, w1, z1)], 0.55, 'clair', 6); tube([(w1, -w1, z1), (w1, w1, z1)], 0.6, 'eq' if k % 2 else 'clair', 6)
    cyl(6, 6, 3, (0, 0, 57), 'fonce', 14); part('balise', (0, 0, 78)); ball(3, (0, 0, 80), 'rougel', seg=12); part('tourne', (0, 0, 60)); cyl(3.4, 3, 6, (0, 0, 60), 'fonce', 12); 
    with pose(T((1, 0, 66))): parabole(17, 0.95)
    box(9, 6, 7, (-6, 0, 63), 'eq', 1); fin()

# ================================================================ bâtiments de la Synthèse : graphite, plaques d'équipe et cristaux
def eclat(s, at, col='cristal', k=2.2, rot=None): lathe([(0, 0), (s * 0.62, s * k * 0.42), (s * 0.7, s * k * 0.62), (0, s * k * 1.55)], col, at, 6, rot, angle=15)
def hexa(r0, r1, z0, z1, col, b=1.6, tour=0): cyl(r0, r1, z1 - z0, (0, 0, z0), col, 6, bevel=b, cut=9, tour=tour)
def soclesy(r): hexa(r * 1.12, r * 1.06, 0, 5, 'nuit', 1.4); rond(6, lambda i: box(1.2, r * 0.62, 1, (r * 0.93, 0, 4.5), 'cyan', 0.3), PI / 6)
def lame(r0, r1, z0, z1, e, col='eq', pli=0.35, b=0.8): prism([(r0, z0), (r0 + (r1 - r0) * pli + 3, z0 + (z1 - z0) * 0.45), (r1, z1), (r1 - 3.4, z1 - 1), (r0 - 5, z0 + (z1 - z0) * 0.4), (r0 - 6, z0)], e, col, bevel=b)
def core():
    r, h = 48, 60; soclesy(r); hexa(r * 0.96, r * 0.86, 5, 18, 'graph'); hexa(r * 0.8, r * 0.68, 18, 28, 'eq'); hexa(r * 0.62, r * 0.5, 28, 38, 'graph'); [rond(6, lambda i: box(1, w, 1.2, (d, 0, z), 'cyan', 0.3), PI / 6) for d, z, w in ((r * 0.79, 11, 26), (r * 0.59, 33 - 10, 20), (r * 0.485, 33, 15))]
    rond(6, lambda i: (lame(r * 0.92, r * 0.56, 5, 48, 6, 'graphc'), box(9, 7.6, 2, (r * 0.86, 0, 17), 'eq', 0.6, R(0.75, 'Y')), eclat(5, (r * 0.98, 0, 5), 'cristal', 2)))
    ball(8, (0, 0, 40), 'cyan', (1, 1, 0.4), 12); eclat(12, (0, 0, 39), 'cristalc', 2.1); part('tourne', (0, 0, 54)); ring(r * 0.5, 1.8, (0, 0, 54), 'eq', 36, 6, aplat=1.8); rond(6, lambda i: box(5, 3, 5, (r * 0.5, 0, 51.5), 'graphc', 0.8)); ring(r * 0.38, 0.9, (0, 0, 54), 'cyan', 32, 6, R(0.45, 'X')); fin()
def condenser():
    r = 20; soclesy(r); hexa(r * 0.8, r * 0.6, 5, 12, 'graph'); rond(3, lambda i: (lame(r * 0.8, r * 0.52, 8, 44, 6, 'eq', 0.7), box(1, 2, 17, (r * 0.72, 0, 16), 'cyan', 0.3)), 0.4); cyl(5, 2, 8, (0, 0, 11), 'graphc', 12); part('tourne', (0, 0, 29)); ball(6.4, (0, 0, 29), 'cyanc', seg=14); ring(9.2, 0.8, (0, 0, 29), 'graphc', 24, 6, R(0.3, 'X')); fin()
def siphon():
    r = 28; soclesy(r); hexa(r * 0.95, r * 0.78, 5, 20, 'graph'); hexa(r * 0.8, r * 0.6, 20, 25, 'eq'); rond(6, lambda i: (tube([(r * 0.92, 0, 6), (r * 0.98, 0, 18), (r * 0.7, 0, 31), (r * 0.3, 0, 33)], [2.4, 2.2, 1.8, 1.4], 'graphc', 8), ball(1.6, (r * 0.96, 0, 19), 'vertl', seg=8))); ring(r * 0.3, 2, (0, 0, 33), 'eq', 24, 8); cyl(r * 0.24, r * 0.24, 8, (0, 0, 24), 'vertl', 16); part('piston', (0, 0, 26)); cyl(r * 0.18, r * 0.18, 12, (0, 0, 24), 'vertl', 14); eclat(4, (0, 0, 35), 'cristalc', 1.6); fin()
def prod(kind, r, h):
    soclesy(r); hexa(r * 0.95, r * 0.86, 5, h * 0.52 + 5, 'graph'); hexa(r * 0.84, r * 0.56, h * 0.52 + 5, h * 0.76 + 5, 'eq'); rond(6, lambda i: (box(1.2, r * 0.6, 1.6, (r * 0.785, 0, h * 0.3 + 5), 'cyan', 0.3) if i else None), PI / 6); rond(6, lambda i: lame(r * 0.96, r * 0.62, 5, h * 0.78 + 5, 5, 'graphc'))
    with pose(R(PI / 6, 'Z')): box(8, r * 0.62, h * 0.4, (r * 0.76, 0, 5), 'graphc', 1.6); box(1.4, r * 0.46, h * 0.32, (r * 0.76 + 4, 0, 5.4), 'cyanc', 0.5)
def forge(): r, h = 36, 42; prod('forge', r, h); [eclat(5.4, (-r * 0.12, s * r * 0.24, h * 0.72 + 5), 'cristal', 2) for s in (-1, 1)]; box(12, 9, 3, (r * 0.2, 0, h * 0.76 + 4.6), 'graph', 0.8); box(9, 1.4, 1, (r * 0.2, 0, h * 0.76 + 7.4), 'feu', 0.2); fin()
def workshop():
    r, h = 41, 48; prod('w', r, h); z = h * 0.76 + 5; cyl(9, 7, 4, (0, 0, z), 'graph', 12); part('tourne', (0, 0, z + 5)); box(r * 1.1, 5, 4, (0, 0, z + 4), 'graphc', 1); [(box(7, 9, 7, (s * r * 0.5, 0, z + 0.5), 'eq', 1.2), ball(2.2, (s * r * 0.5, 0, z), 'cyan', seg=8)) for s in (-1, 1)]; eclat(4.4, (0, 0, z + 6), 'cristalc', 1.6); fin()
def aerie():
    r, h = 40, 50; prod('a', r, h); z = h * 0.76 + 5; hexa(r * 0.6, r * 0.64, z - 1, z + 2, 'graphc'); hexa(r * 0.4, r * 0.4, z + 1.6, z + 2.4, 'nuit', 0.2); rond(6, lambda i: ball(1.6, (r * 0.56, 0, z + 2.6), 'cyan', seg=8)); part('tourne', (0, 0, z + 8)); ring(r * 0.44, 1.2, (0, 0, z + 8), 'cyan', 34, 6); rond(3, lambda i: prism([(r * 0.44 - 3, -2), (r * 0.44 + 9, 0), (r * 0.44 - 3, 2)], 2, 'eq', (0, 0, z + 8), None, 0.3)); fin()
def archive():
    r, h = 34, 44; prod('r', r, h); z = h * 0.76 + 5; cyl(8, 5, 4, (0, 0, z), 'graph', 6); cyl(2.6, 2.6, 7, (0, 0, z + 3), 'cyan', 10); part('tourne', (0, 0, z + 12)); [eclat(4.4, (math.cos(i * TAU / 3) * r * 0.4, math.sin(i * TAU / 3) * r * 0.4, z + 6), 'cristal', 1.9) for i in range(3)]; ring(r * 0.4, 0.7, (0, 0, z + 12), 'graphc', 30, 6); fin()
def prism_():
    r, h = 24, 52; soclesy(r); hexa(r * 0.86, r * 0.6, 5, 18, 'graph'); hexa(r * 0.58, r * 0.44, 18, 30, 'eq'); rond(3, lambda i: (lame(r * 0.86, r * 0.5, 5, 36, 5, 'graphc'), eclat(3, (r * 0.95, 0, 5), 'cristal')), 0.5); ring(r * 0.36, 1.3, (0, 0, 33), 'cyan', 22, 6); part('tour', (0, 0, 42)); eclat(7.6, (-1, 0, 31), 'cristalc', 1.75); [prism([(-9, -5), (4, -8), (19, -2), (19, 2), (4, 8), (-9, 5)], 2.4, 'eq', (0, s * 8, 42), None, 0.6) for s in (-1, 1)]; cyl(2.2, 1.4, 12, (8, 0, 42), 'cyanc', 10, R(PI / 2, 'Y')); fin()
def oculus():
    r, h = 20, 70; soclesy(r); hexa(r * 0.8, r * 0.5, 5, 16, 'graph'); hexa(r * 0.42, r * 0.22, 16, 50, 'graphc'); rond(3, lambda i: (lame(r * 0.74, r * 0.3, 5, 48, 4, 'eq', 0.2), box(1, 1.6, 20, (r * 0.4, 0, 22), 'cyan', 0.2)), 0.5); rond(3, lambda i: tube([(3, 0, 46), (13, 0, 52), (15, 0, 62), (11, 0, 70)], [1.8, 1.8, 1.4, 0.7], 'graphc', 8), 0.5); part('tourne', (0, 0, 60)); ball(8.6, (0, 0, 60), 'cristal', seg=18); ball(4.4, (5.6, 0, 60), 'cyanc', seg=12); ring(9.6, 0.8, (0, 0, 60), 'eq', 24, 6); part('balise', (0, 0, 76)); ball(2.4, (0, 0, 76), 'cyanc', seg=10); fin()
def barrier():
    r = 20; hexa(r * 1.0, r * 0.92, 0, 6, 'nuit'); hexa(r * 0.86, r * 0.7, 6, 12, 'graph'); rond(6, lambda i: box(1, 9, 1.2, (r * 0.73, 0, 8.5), 'cyan', 0.2), PI / 6); eclat(9, (0, 0, 9), 'cristal', 1.5); rond(5, lambda i: eclat(5, (9, 0, 9), 'cristalc' if i % 2 else 'cristal', 1.5, R(0.45, 'Y'))); rond(3, lambda i: lame(r * 0.9, r * 0.66, 3, 20, 4, 'eq')); fin()

# ================================================================ unités : x vers l'avant
def chenille(L, w, h, y, col='pneu', roues=5):
    P = [(-L / 2 + h * 0.35, 0), (L / 2 - h * 0.35, 0), (L / 2, h * 0.45), (L / 2 - h * 0.1, h), (-L / 2 + h * 0.1, h), (-L / 2, h * 0.45)]; prism(P, w, col, (0, y, 0), None, h * 0.14, 6); n = int(L / 2.6); [box(1.1, w * 1.06, 0.8, (-L / 2 + h * 0.4 + i * (L - h * 0.8) / (n - 1), y, h - 0.35), 'noir', 0.15, cut=99) for i in range(n)]; s = 1 if y > 0 else -1; [cyl(h * 0.33, h * 0.33, 1, (-L / 2 + h * 0.6 + i * (L - h * 1.2) / (roues - 1), y + s * (w / 2 - 0.3), h * 0.45), 'acier', 12, R(-s * PI / 2, 'X'), 0.2) for i in range(roues)]
def scv():
    [chenille(18, 5, 6.4, s * 7, roues=4) for s in (-1, 1)]; box(15, 11, 8, (-1, 0, 4), 'eq', 1.6); box(8, 9.4, 8.6, (0.6, 0, 11.4), 'jaune', 1.8, top=(0.78, 0.86)); box(1.6, 7, 4.4, (4.4, 0, 13.4), 'vis', 0.6, R(-0.1, 'Y')); box(5.4, 7, 1.2, (0.4, 0, 19.7), 'noir', 0.4); ball(1.5, (-1, 0, 21.4), 'ambre', seg=8); [cyl(1.3, 1.1, 7, (-7.4, s * 3.4, 10), 'fonce', 10) for s in (-1, 1)]; box(5, 10, 4, (-7, 0, 9), 'fonce', 0.8)
    for s in (-1, 1): tube([(3, s * 6.6, 11), (8, s * 7.6, 12.6), (11.4, s * 5.6, 8.6)], [1.7, 1.5, 1.2], 'fonce'); ball(2.1, (3, s * 6.6, 11), 'eq', seg=10); ball(1.7, (8, s * 7.6, 12.6), 'jaune', seg=10); [box(5, 1.3, 1.6, (13.4, s * 5.6 + k * 1.5, 7.2), 'clair', 0.3, R(k * 0.25, 'Z')) for k in (-1, 1)]
    part('charge', (-4, 0, 21)); [eclat(3, (-4 + x, y, 18), 'cristal', 1.6, R(a, 'X')) for x, y, a in ((0, 0, 0), (1, 3, -0.4), (-1, -3, 0.4))]; part('gaz', (-4, 0, 21)); cyl(4, 4, 9, (-4, 4.5, 20), 'clair', 14, R(PI / 2, 'X')); cyl(4.2, 4.2, 3, (-4, 1.5, 20), 'vertl', 14, R(PI / 2, 'X')); part('soudure', (15, 0, 8)); ball(3.2, (15, 0, 8), 'cyanc', seg=10); fin()
def soldat(kind):
    k = {'marine': 1.0, 'rocket': 1.16, 'sapper': 1.04}[kind]; _cur['xf'] = Matrix.Scale(k * 1.12, 4)
    for s in (-1, 1): box(5.4, 3.8, 2.6, (0.6, s * 2.8, 0), 'fonce', 0.8); cyl(2.1, 2.5, 6, (0, s * 2.7, 2), 'eqs', 10, bevel=0.8); ball(1.7, (0.9, s * 2.8, 5.6), 'clair', (0.7, 1, 1), 8)
    cyl(3.6, 4.2, 3, (0, 0, 7), 'fonce', 12, bevel=0.6); box(7, 9, 7, (0, 0, 9.2), 'eq', 1.8, top=(0.9, 1.12)); box(2.2, 6, 3.4, (3, 0, 11.4), 'eqs', 0.8); box(1, 2, 1.2, (4.1, 0, 12.4), 'cyan', 0.3); box(4.4, 7, 7, (-4.4, 0, 9.4), 'fonce', 1.2); [cyl(1.2, 0.9, 3, (-5.6, s * 2.2, 15.6), 'noir', 8) for s in (-1, 1)]
    for s in (-1, 1): ball(3.7, (0, s * 6.2, 15), 'eq', (1, 0.95, 0.9), 14); ring(3.4, 0.45, (0, s * 6.4, 14.2), 'clair', 16, 6); tube([(0.4, s * 6.6, 13), (2.4, s * 6.4, 10.4), (6.2, s * 3.6, 10.8)], [1.8, 1.7, 1.5], 'eqs', 8); ball(1.7, (6.4, s * 3.4, 10.8), 'fonce', seg=8)
    ball(3.9, (0.2, 0, 19), 'eq', (1.05, 1, 1.02), 16); box(3, 5.6, 2.8, (3.1, 0, 17.8), 'ambre' if kind == 'sapper' else 'vis', 0.9); ring(3.95, 0.5, (0.2, 0, 17.2), 'fonce', 18, 6); box(3.4, 1.2, 1.2, (-0.6, 0, 22.3), 'clair', 0.4)
    if kind == 'marine': box(13, 1.9, 2.8, (7.4, 1.6, 10), 'noir', 0.5); cyl(0.8, 0.7, 6, (13.6, 1.6, 11.6), 'acier', 8, R(PI / 2, 'Y')); box(3, 1.5, 3.4, (6.6, 1.6, 7.2), 'acier', 0.4, R(0.2, 'Y')); box(4, 0.9, 1, (7, 1.6, 12.8), 'eq', 0.2)
    if kind == 'rocket':
        for s in (-1, 1): cyl(2.7, 2.7, 13, (-3, s * 7.4, 19), 'fonce', 14, R(PI / 2, 'Y')); cyl(3, 3, 2, (8.8, s * 7.4, 19), 'eq', 14, R(PI / 2, 'Y')); ball(1.9, (10.4, s * 7.4, 19), 'rougel', (1.4, 1, 1), 10); cyl(2, 2.6, 2, (-5, s * 7.4, 19), 'noir', 12, R(PI / 2, 'Y'))
        box(9, 4.4, 4, (8, 0, 8.4), 'acier', 0.8)
    if kind == 'sapper':
        for s in (-1, 1): lathe([(1.4, 0), (2.2, 1.6), (2.2, 8), (1, 10), (0, 10.4)], 'acier', (-7.2, s * 2.8, 8), 12); cyl(1.6, 1.1, 1.6, (-7.2, s * 2.8, 6.6), 'feu', 10); prism([(-8, 12), (-13, 15), (-12, 11), (-8, 8)], 1, 'eq', (0, s * 5, 0), None, 0.2)
        cyl(3.4, 3.4, 4, (8, 0, 8.6), 'rouge', 16); cyl(2, 2, 0.8, (8, 0, 12.4), 'rougel', 12); [box(5, 1.1, 1.8, (9, s * 5.4, 11), 'noir', 0.3) for s in (-1, 1)]
    fin(portee=8)
def char(siege):
    r = 18; [chenille(40, 8, 10, s * 12.6, roues=6) for s in (-1, 1)]; prism([(-19, 0), (16, 0), (21.5, 4), (17, 8.6), (-18, 8.6), (-21, 5)], 18, 'eqs', (0, 0, 5), None, 1.2, 7); [box(36, 9, 1.8, (-0.6, s * 12.6, 10), 'eq', 0.6) for s in (-1, 1)]; [box(8, 2.4, 3, (-14, s * 14.6, 11.6), 'fonce', 0.6) for s in (-1, 1)]; vent(-14, 0, 13.2, 9, 12); [ball(1.4, (20.4, s * 6.6, 10.4), 'ambre', seg=8) for s in (-1, 1)]; [cyl(1.5, 1.5, 6, (-20, s * 5, 10), 'cuivre', 10, R(-PI / 2, 'Y')) for s in (-1, 1)]
    if siege:
        part('pieds'); rond(4, lambda i: (box(16, 4.4, 3.4, (20, 0, 5), 'jaune', 0.8, R(0.25, 'Y')), box(7, 9, 2.4, (28, 0, 0), 'fonce', 0.8)), PI / 4)
    part('tour', (0, 0, 15)); cyl(11, 10.4, 2.4, (0, 0, 13.6), 'fonce', 22)
    if siege:
        box(25, 19, 8, (-3, 0, 15.6), 'eq', 2, top=(0.72, 0.76)); [(lathe([(3, 0), (3, 8), (2.2, 9), (2.1, 29), (3, 29.6), (3, 34), (2, 34), (1.8, 31), (0, 31)], 'acier', (7, s * 4.2, 20), 14, R(PI / 2, 'Y')), box(8, 5, 5.4, (8, s * 4.2, 17.4), 'eqs', 1)) for s in (-1, 1)]; box(9, 15, 4, (-13, 0, 18), 'fonce', 1); [box(5, 1.2, 0.5, (-3, s * 5, 23.4), 'jaune', 0.1) for s in (-1, 1)]
    else:
        prism([(-13, 0), (11, 0), (14, 3.4), (9, 8.4), (-10, 8.4), (-14, 4)], 18, 'eq', (0, 0, 15.6), None, 1.8, 6); lathe([(2.8, 0), (2.8, 7), (2, 8), (1.9, 24), (2.8, 24.6), (2.8, 29), (1.8, 29), (1.6, 26), (0, 26)], 'fonce', (11, 0, 19.6), 14, R(PI / 2, 'Y')); box(7, 7, 5, (12, 0, 17), 'eqs', 1); [box(8, 3.4, 4.6, (-4, s * 10.6, 17.4), 'eqs', 0.8) for s in (-1, 1)]; [cyl(1, 1, 0.5, (0.1, s * 10.6 + d, 19.8), 'rougel', 8, R(PI / 2, 'Y'), 0) for s in (-1, 1) for d in (-0.9, 0.9)]
    cyl(3.6, 3.4, 1.8, (-4, 4, 23.6), 'fonce', 14); box(2, 3, 2, (3, -4, 23.4), 'vis', 0.5); antenne(-9, -6, 23, 9); fin()
def titan():
    r = 25
    for s in (-1, 1): box(19, 11, 5, (2, s * 11, 0), 'fonce', 1.6, top=(0.8, 0.85)); [box(5, 3, 2.4, (12, s * 11 + d, 0), 'clair', 0.6) for d in (-3.6, 0, 3.6)]; tube([(0, s * 11, 4), (-3, s * 11.4, 12), (1, s * 10.6, 21), (0, s * 7, 25)], [4, 4, 4.6, 5], 'acier', 12); box(8, 9, 10, (0.6, s * 11.4, 10), 'eqs', 1.6, R(-0.16, 'Y')); ball(3.6, (1.6, s * 11, 21), 'clair', seg=12)
    part('tour', (0, 0, 26)); cyl(11, 9, 5, (0, 0, 23), 'fonce', 16); box(30, 27, 15, (-1, 0, 27), 'eq', 3.4, top=(0.82, 1.08)); box(8, 17, 9, (12.6, 0, 29), 'eqs', 1.8, top=(0.7, 0.9)); ball(4.4, (16.6, 0, 33), 'cyanc', (0.6, 1, 1), 14); ring(5.2, 1, (16, 0, 33), 'clair', 22, 6, R(PI / 2, 'Y')); box(10, 9, 7.6, (5, 0, 41.6), 'fonce', 1.6, top=(0.8, 0.8)); box(1.6, 7, 2.4, (9.4, 0, 44), 'rougel', 0.5); box(12, 17, 11, (-15, 0, 28), 'fonce', 1.6); [cyl(2.2, 1.8, 9, (-16, s * 5, 38), 'noir', 12) for s in (-1, 1)]; [cyl(1.6, 1.6, 0.6, (-16, s * 5, 46.8), 'feu', 10) for s in (-1, 1)]
    for s in (-1, 1):
        ball(7, (0, s * 19, 38), 'eq', (1.1, 0.9, 0.95), 16); box(15, 10, 8, (-3, s * 20, 42.6), 'eqs', 1.4); [cyl(1.4, 1.4, 0.8, (4.4, s * 20 + a, 44.6 + b), 'rougel', 8, R(PI / 2, 'Y'), 0) for a in (-2.8, 0, 2.8) for b in (0, 3.6)]
        box(18, 9, 9, (6, s * 22, 26.6), 'fonce', 1.8); box(10, 10, 3, (3, s * 22, 34.6), 'eq', 0.8); [lathe([(2.2, 0), (2.2, 5), (1.7, 6), (1.7, 17), (2.4, 17.6), (2.4, 21), (0, 21)], 'acier', (14, s * 22 + d, 31), 12, R(PI / 2, 'Y')) for d in (-2.4, 2.4)]; [cyl(1.5, 1.5, 0.5, (35, s * 22 + d, 31), 'cyanc', 10, R(PI / 2, 'Y'), 0) for d in (-2.4, 2.4)]
    fin()
def dropship():
    prism([(-19, 1), (12, 0), (21, 4), (13, 10), (-15, 11), (-21, 7)], 17, 'eq', (0, 0, 0), None, 2.4, 6); prism([(9, 9.5), (17.6, 5.6), (13, 10.4), (6, 12.8), (3, 12)], 11, 'vis', (0, 0, 0), None, 0.8); box(20, 9, 2.4, (-6, 0, 10.6), 'eqs', 0.8); vent(-10, 0, 12.6, 9, 7)
    for s in (-1, 1): prism([(-9, 0), (8, 0), (3, 1.8), (-9, 2.4)], 9, 'eqs', (0, s * 11, 5), None, 0.4); lathe([(3, 0), (4.6, 2), (4.9, 14), (4, 20), (2.8, 21), (2.6, 18), (0, 18)], 'fonce', (-12, s * 16.4, 6), 16, R(PI / 2, 'Y')); ring(4.8, 0.7, (2, s * 16.4, 6), 'eq', 18, 6, R(PI / 2, 'Y')); cyl(3.2, 2.4, 2.4, (-12.2, s * 16.4, 6), 'cyan', 14, R(-PI / 2, 'Y'), 0.2); prism([(-20, 8), (-13, 9), (-18, 20), (-22, 20)], 1.6, 'eq', (0, s * 6, 0), None, 0.4); ball(1, (4, s * 20.8, 6), 'rougel' if s > 0 else 'vertl', seg=8)
    box(1, 9, 5, (-20.4, 0, 3), 'noir', 0.3); box(8, 2.4, 0.4, (-2, 0, 13), 'blanc', 0.1); fin(False)
def medivac():
    lathe([(0, 0), (4, 3), (6.4, 9), (7, 18), (6, 27), (3, 31), (0, 31.6)], 'blanc', (17, 0, 5), 18, R(-PI / 2, 'Y'), 45, 6); ball(4.6, (7, 0, 8.6), 'vis', (1.6, 0.85, 0.8), 14); [box(9, 2.6, 0.7, (-4, 0, 11.7), 'rouge', 0.1), box(2.6, 9, 0.7, (-4, 0, 11.7), 'rouge', 0.1)]
    for s in (-1, 1): prism([(-9, 0), (5, 0), (-1, 1.8), (-9, 1.8)], 9, 'eq', (0, s * 9.4, 4), None, 0.4); lathe([(2.4, 0), (3.8, 2), (3.9, 11), (2.8, 14), (2.2, 12), (0, 12)], 'fonce', (-9, s * 14.6, 5), 16, R(PI / 2, 'Y')); cyl(2.6, 1.8, 2.2, (-9.2, s * 14.6, 5), 'vertl', 12, R(-PI / 2, 'Y'), 0.2); ring(3.9, 0.6, (1, s * 14.6, 5), 'eq', 16, 6, R(PI / 2, 'Y')); prism([(-15, 8), (-9, 9), (-14, 17), (-17, 17)], 1.4, 'eq', (0, s * 3.6, 0), None, 0.3)
    cyl(3, 2, 2.4, (2, 0, -3), 'vertl', 14); fin(False)
def drone():
    with pose(T((0, 0, 9))): hexa(9.6, 11.4, 0, 3, 'graph', 0.8); hexa(10.8, 7, 3, 6, 'eq', 0.8); ball(3.6, (0, 0, 5.6), 'cyan', (1, 1, 0.5), 12); ball(2, (8.6, 0, 3), 'cyanc', seg=10); rond(3, lambda i: (box(8, 2.4, 1.6, (11, 0, 1), 'graphc', 0.4), cyl(2.6, 3.2, 1.6, (15, 0, 0), 'nuit', 12), cyl(2, 2, 0.5, (15, 0, -0.4), 'cyan', 10)), PI / 3)
    for s in (-1, 1): tube([(6, s * 4.6, 9), (12, s * 5.4, 7), (15, s * 3, 5)], [1.2, 1, 0.5], 'graphc', 7)
    part('charge', (-2, 0, 18)); eclat(3.6, (-2, 0, 14.6), 'cristalc', 1.7); part('soudure', (15, 0, 6)); ball(2.8, (15, 0, 6), 'cyanc', seg=10); fin()
def lancer():
    _cur['xf'] = Matrix.Scale(1.12, 4)
    for s in (-1, 1): tube([(-0.6, s * 3, 0.6), (-2.6, s * 3.4, 6), (0, s * 2.4, 11)], [1.3, 1.1, 1.7], 'graph', 8); box(4.6, 2.4, 1.4, (0.4, s * 3, 0), 'graphc', 0.4); prism([(-1.6, 6), (1.4, 5), (1, 11), (-1, 11)], 2.6, 'eqs', (0, s * 3, 0), None, 0.4); ball(2.8, (-0.4, s * 5.4, 18), 'eq', (1, 0.9, 1.1), 10); prism([(-2.4, 17), (2, 18), (-3.4, 25)], 1.2, 'eq', (0, s * 6.4, 0), None, 0.2)
    hexa(2.6, 3, 10, 12, 'graph', 0.4); cyl(3, 4.8, 7, (0, 0, 12), 'eq', 6, bevel=0.8); ball(1.5, (4, 0, 16), 'cyanc', seg=8); eclat(2.4, (0.2, 0, 19.4), 'cristalc', 1.7); prism([(-3, 19), (-1, 24), (-4, 25)], 3, 'graphc', bevel=0.3); tube([(0, -5.4, 17), (3, -5.4, 13), (7, -2, 13)], 1.1, 'graphc', 7); tube([(0, 5.4, 17), (2, 5.8, 13.6), (5, 4.6, 13.6)], 1.1, 'graphc', 7)
    box(15, 1.8, 2.2, (8.4, 3.6, 12.6), 'graphc', 0.5); box(10, 0.7, 0.7, (9, 3.6, 14.9), 'cyan', 0.1); [prism([(14, -1.6), (21, 0), (14, 0.6)], 0.8, 'graph', (0, 3.6 + d, 13.8), None, 0.15) for d in (-1.1, 1.1)]; ball(1.2, (18, 3.6, 13.7), 'cyanc', seg=8); fin(portee=8)
def spectre():
    _cur['xf'] = Matrix.Scale(1.12, 4); lathe([(0, 1), (2, 4), (4, 11), (4.6, 16), (3, 19), (0, 20)], 'graph', seg=6, angle=20); rond(6, lambda i: prism([(1.4, 1), (4.2, 11), (5.4, 17), (4.4, 17), (3.2, 10)], 1.8, 'graphc', bevel=0.2)); [prism([(-2, 15), (3, 17), (-1, 22), (-7, 24)], 2.2, 'eq', (0, s * 5, 0), None, 0.4) for s in (-1, 1)]; ball(3, (0.6, 0, 21.4), 'graph', (1.15, 0.9, 1.1), 12); box(1, 3.6, 1, (3.4, 0, 21.2), 'cyanc', 0.3); prism([(-3, 21), (1, 25), (-6, 27)], 1.2, 'eq', bevel=0.2)
    for s in (-1, 1): tube([(0, s * 5, 16), (4, s * 7, 13), (7, s * 6, 13)], [1.4, 1.1, 1], 'graphc', 7); prism([(6, 0), (12, 2), (23, 0), (12, -1.2)], 0.9, 'cyan', (0, s * 6, 13), None, 0.2)
    fin(False)
def strider():
    rond(4, lambda i: (tube([(6, 0, 18), (14, 0, 24), (19, 0, 10), (20, 0, 1)], [2.6, 2.4, 1.9, 0.9], 'graph', 9), ball(2.8, (14, 0, 24), 'eq', seg=10), prism([(14.6, 23), (19.6, 11), (21.4, 11), (17.6, 24)], 3, 'graphc', bevel=0.4), ball(1, (19.4, 0, 10), 'cyan', seg=8)), PI / 4); hexa(8, 12, 14, 18, 'graph'); hexa(13, 8.6, 18, 23, 'eq'); ring(9.4, 0.8, (0, 0, 22.6), 'cyan', 26, 6); part('tour', (0, 0, 26)); cyl(7, 5.6, 5, (0, 0, 23), 'graph', 12); box(13, 9, 6, (0, 0, 26.6), 'eq', 1.6, top=(0.7, 0.7)); [prism([(3, -2.4), (22, -1), (27, 0.6), (3, 2.6)], 1.8, 'graphc', (0, s * 3.4, 29.6), None, 0.4) for s in (-1, 1)]; [ring(2, 0.5, (x, 0, 29.6), 'cyan', 14, 6, R(PI / 2, 'Y')) for x in (10, 15, 20)]; ball(2.4, (25, 0, 29.8), 'cyanc', seg=12); eclat(2.6, (-4, 0, 31), 'cristal', 1.5); fin()
def monolith():
    hexa(24, 19, 0, 7, 'nuit'); hexa(19, 16, 7, 14, 'graph'); rond(6, lambda i: box(1, 9, 1.4, (15.6, 0, 9.6), 'cyan', 0.3), PI / 6); eclat(17, (0, 0, 12), 'cristal', 1.75); eclat(7, (9, 7, 12), 'cristalc', 1.7, R(0.35, 'Y')); eclat(6, (-9, 6, 12), 'cristalc', 1.7, R(-0.35, 'Y')); eclat(6, (0, -11, 12), 'cristalc', 1.7, R(0.35, 'X')); rond(3, lambda i: (prism([(18, 8), (23, 20), (19, 40), (15.6, 42), (17.6, 20), (13, 9)], 15, 'eq', bevel=1.4, cut=9), box(1.2, 2.4, 14, (22, 0, 19), 'cyan', 0.4), prism([(19.6, 38), (17, 50), (14.8, 41)], 4, 'graphc', bevel=0.5)))
    fin()
def dragonfly():
    lathe([(0, 0), (2, 3), (4.2, 8), (3.6, 14), (2, 22), (1.2, 34), (0, 38)], 'eq', (15, 0, 0), 10, R(-PI / 2, 'Y'), 40, 6); ball(3.6, (11, 0, 1), 'cyanc', (1, 1.1, 0.8), 12); ball(4.4, (4, 0, 1.4), 'graph', (1.6, 1, 0.8), 12); ring(3.4, 0.6, (-8, 0, 0), 'cyan', 16, 6, R(PI / 2, 'Y')); prism([(-20, 0), (-26, 6), (-23, 0), (-26, -4)], 1, 'graphc', bevel=0.2)
    for s in (-1, 1):
        for x, a, L in ((5, 0.18, 24), (-1, -0.32, 19)):
            with pose(T((x, 0, 2)) @ R(s * a, 'Z') @ R(s * 0.14, 'X')): v = [(-2, s * 3, 0), (2, s * 3, 0), (4, s * L * 0.55, 0), (1.6, s * L, 0), (-2.4, s * L * 0.9, 0), (-4, s * L * 0.5, 0)]; make([(p[0], p[1], z) for z in (-0.35, 0.35) for p in v], [tuple(range(6)), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], 'cristal', 0.1); tube([(1.6, s * 2, 0), (3.4, s * L * 0.55, 0), (1.4, s * L, 0)], [0.9, 0.7, 0.3], 'graphc', 6)
        tube([(8, s * 2, -2), (13, s * 3, -4), (18, s * 2.4, -3)], [0.9, 0.7, 0.4], 'graph', 6)
    fin(False)

# ================================================================ décor (hauteur 1 et rayon 1 environ, mis à l'échelle par le jeu)
def sapin(n):
    random.seed(n); cyl(0.075, 0.04, 0.95, (0, 0, 0), 'ecorce', 8, bevel=0.01)
    for t in range(6):
        z = 0.16 + t * 0.135; rr = 0.92 * (1 - t / 6.6); v, f = [], []; N = 15; tour = random.random() * 6
        for i in range(N * 2): a = i * PI / N + tour; q = rr * (random.uniform(0.92, 1.12) if i % 2 == 0 else random.uniform(0.62, 0.74)); v.append((math.cos(a) * q * 0.5, math.sin(a) * q * 0.5, z - (0.07 if i % 2 == 0 else 0.0) + random.uniform(-0.012, 0.012)))
        for i in range(N * 2): a = i * PI / N + tour; v.append((math.cos(a) * rr * 0.22, math.sin(a) * rr * 0.22, z + 0.12))
        v += [(0, 0, z + 0.25), (0, 0, z + 0.03)]; M_ = N * 2; f = [(i, (i + 1) % M_, M_ + (i + 1) % M_, M_ + i) for i in range(M_)] + [(M_ + i, M_ + (i + 1) % M_, M_ * 2) for i in range(M_)] + [((i + 1) % M_, i, M_ * 2 + 1) for i in range(M_)]; make(v, f, 'feuille' if t % 2 else 'feuilleb', angle=28)
    fin(portee=0.35, force=0.9)
def feuillu(n):
    random.seed(n); tube([(0, 0, 0), (0.02, 0, 0.25), (-0.01, 0.02, 0.5)], [0.085, 0.06, 0.045], 'ecorce', 8); [tube([(0, 0, 0.36), (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.56)], [0.04, 0.025], 'ecorce', 6) for a in (0.4, 2.5, 4.4)]
    for i in range(11): a = i * 2.4; q = 0.33 * math.sqrt(i / 10); v = bmesh.new(); bmesh.ops.create_icosphere(v, subdivisions=2, radius=1); s = random.uniform(0.2, 0.29); at = Vector((math.cos(a) * q, math.sin(a) * q, 0.72 + random.uniform(-0.1, 0.12) - q * 0.35)); v.verts.index_update(); V = [tuple(at + p.co * s * (1 + noise.noise(p.co * 2.3 + at * 9) * 0.42) * Vector((1, 1, 0.82)).x) for p in v.verts]; make(V, [tuple(q.index for q in f.verts) for f in v.faces], 'feuille' if i % 3 else 'feuilleb', angle=24); v.free()
    fin(portee=0.35, force=0.95)
def rocher(n):
    random.seed(n * 7 + 1); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1); P = [(Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 0.8))).normalized(), random.uniform(0.62, 0.95)) for _ in range(16)]; V = []
    for p in b.verts:
        d = p.co.normalized(); q = min([k / max(0.05, d.dot(m)) for m, k in P if d.dot(m) > 0.05] + [1.15]); V.append(tuple(d * (q + noise.noise(d * 4 + Vector((n, 0, 0))) * 0.05)))
    b.verts.index_update(); make(V, [tuple(q.index for q in f.verts) for f in b.faces], 'roche', angle=26); b.free(); fin(portee=1.2, force=0.8)
def cactus():
    def cote(P, r, k=12):
        for i in range(1): tube(P, r, 'feuille', 12)
        for j in range(8):
            a = j * TAU / 8; Q = [(p[0] + math.cos(a) * q * 0.93, p[1] + math.sin(a) * q * 0.93, p[2]) for p, q in zip(P, r)]; tube(Q, [q * 0.17 for q in r], 'feuilleb', 5)
    cote([(0, 0, 0), (0, 0, 0.3), (0, 0, 0.7), (0, 0, 0.93), (0, 0, 1)], [0.12, 0.14, 0.14, 0.11, 0.03]); [tube(P, [0.08, 0.085, 0.09, 0.09, 0.07, 0.02], 'feuille', 12) for P in ([(0.08, 0, 0.34), (0.24, 0, 0.35), (0.31, 0, 0.44), (0.32, 0, 0.62), (0.32, 0, 0.72), (0.32, 0, 0.76)], [(-0.08, 0, 0.48), (-0.22, 0, 0.49), (-0.29, 0, 0.57), (-0.3, 0, 0.74), (-0.3, 0, 0.84), (-0.3, 0, 0.88)])]; ball(0.05, (0, 0.03, 1.0), 'rouge', seg=8); ball(0.04, (-0.3, 0, 0.88), 'rouge', seg=8); fin(portee=0.3)
def volcan():
    v, f = [], []; N, K = 26, 9; prof = [(1.05, 0), (0.86, 0.12), (0.7, 0.32), (0.56, 0.58), (0.47, 0.84), (0.44, 0.98), (0.36, 1.0), (0.3, 0.9), (0.0, 0.86)]
    for r, z in prof:
        for i in range(N): a = i * TAU / N; q = r * (1 + 0.16 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, z * 3))) + (0.07 if i % 4 == 0 else 0)); v.append((math.cos(a) * q, math.sin(a) * q, z + 0.05 * noise.noise(Vector((a * 3, z * 9, 1)))))
    f = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(K - 1) for i in range(N)]; make(v, f, 'basalte', angle=24); cyl(0.33, 0.33, 0.03, (0, 0, 0.9), 'lave', 18, bevel=0)
    for a in (0.5, 2.6, 4.5): P = [(math.cos(a + 0.12 * math.sin(k * 2)) * q, math.sin(a + 0.12 * math.sin(k * 2)) * q, z) for k, (q, z) in enumerate(((0.36, 0.97), (0.47, 0.9), (0.55, 0.66), (0.68, 0.4), (0.84, 0.18)))]; tube(P, [0.05, 0.055, 0.05, 0.045, 0.02], 'lave', 6)
    fin(portee=0.8)
def cristaux(n, col='roche'):
    """touffe de cristaux ; teinte et lueur données par le jeu"""
    PAL['cx'] = ('cx', '#ffffff'); PAL['cxb'] = ('cx', '#c8c8c8'); random.seed(n)
    for i, (x, y, s, h, ax, ay) in enumerate(((0, 0, 0.3, 1.0, 0.03, -0.05), (0.42, 0.12, 0.22, 0.72, 0, 0.34), (-0.42, -0.1, 0.23, 0.76, 0, -0.3), (0.05, 0.45, 0.2, 0.62, -0.36, 0.05), (0.12, -0.44, 0.18, 0.54, 0.4, 0.1), (-0.32, 0.36, 0.13, 0.4, -0.4, -0.4), (0.38, -0.34, 0.12, 0.36, 0.4, 0.45))): lathe([(s * 0.7, 0), (s, h * 0.2), (s * 0.86, h * 0.72), (0, h)], 'cxb' if i % 2 else 'cx', (x, y, 0), 6, R(ax, 'X') @ R(ay, 'Y') @ R(random.random() * 6, 'Z'), 12, 0.3)
    [ball(0.13 + 0.05 * random.random(), (math.cos(a) * 0.62, math.sin(a) * 0.62, 0), 'roche', (1.2, 1, 0.7), 8, R(a, 'Z')) for a in (0.7, 1.9, 3.3, 4.6, 5.7)]; fin(portee=0.5)
def geyser():
    v, f = [], []; N = 30; prof = [(30, 0), (27, 6), (22, 12), (18, 14.5), (14.6, 13.6), (12.6, 9), (0, 7.6)]
    for r, z in prof:
        for i in range(N): a = i * TAU / N; q = r * (1 + 0.14 * noise.noise(Vector((math.cos(a) * 1.7, math.sin(a) * 1.7, z * 0.2)))); v.append((math.cos(a) * q, math.sin(a) * q, z + 1.6 * noise.noise(Vector((a * 2.3, z, 4)))))
    make(v, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(len(prof) - 1) for i in range(N)], 'roche', angle=26); random.seed(3)
    for a in (0.4, 1.7, 2.6, 4.1, 5.3): ball(random.uniform(3.4, 6), (math.cos(a) * 28, math.sin(a) * 28, 1), 'roche', (1.2, 1, 0.8), 8, R(a, 'Z'))
    fin(portee=16)
def pilier():
    random.seed(2); box(1.5, 1.5, 0.1, (0, 0, 0), 'beton', 0.03); box(1.1, 1.1, 0.72, (0, 0, 0.08), 'beton', 0.03, cut=0.2); box(0.8, 1.05, 0.12, (-0.12, 0, 0.78), 'beton', 0.03); box(0.4, 0.8, 0.1, (-0.28, -0.1, 0.88), 'beton', 0.02); [tube([(x, y, 0.75), (x + random.uniform(-0.06, 0.06), y, 0.92 + random.random() * 0.1), (x + random.uniform(-0.18, 0.18), y + 0.08, 1.02 + random.random() * 0.12)], 0.025, 'cuivre', 5) for x, y in ((0.35, 0.35), (0.35, -0.3), (-0.35, 0.36), (0.1, 0.4))]; [box(0.3, 0.26, 0.05, (0.9, -0.3, 0), 'beton', 0.02), box(0.2, 0.3, 0.06, (0.6, 0.85, 0), 'beton', 0.02)]; fin(portee=0.5)
def balise():
    lathe([(5.4, 0), (5, 3), (2.8, 4.4), (2.2, 15), (3.6, 16), (3.6, 17.4), (0, 17.4)], 'fonce', seg=12); PAL['acc'] = ('accent', '#ffffff'); ball(4, (0, 0, 20.6), 'acc', seg=14); [tube([(math.cos(a) * 3.4, math.sin(a) * 3.4, 16.6), (math.cos(a) * 4.8, math.sin(a) * 4.8, 21), (0, 0, 25.6)], 0.6, 'fonce', 6) for a in (0, TAU / 3, 2 * TAU / 3)]; fin()
def monument():
    PAL['acc'] = ('accent', '#ffffff'); lathe([(106, 0), (104, 3), (98, 5), (0, 5)], 'dalle', seg=48, cut=22); [ring(q, 1.1, (0, 0, 5), 'acc', 64, 6) for q in (84, 48)]; rond(12, lambda i: box(24, 15, 1.2, (66, 0, 4.4), 'beton', 0.5)); rond(6, lambda i: (box(16, 14, 10, (92, 0, 3), 'fonce', 2, top=(0.7, 0.7)), prism([(98, 0), (99, 22), (86, 44), (82, 44), (92, 21), (88, 0)], 7, 'graphc', (0, 0, 10), None, 1.4, 9), box(1.4, 2.4, 14, (98.4, 0, 14), 'acc', 0.4)))
    lathe([(30, 5), (28, 12), (18, 16), (13, 26), (9, 50), (11, 54), (0, 54)], 'fonce', seg=6, cut=12, angle=25); rond(3, lambda i: prism([(26, 8), (15, 40), (17, 64), (12, 60), (9, 38), (16, 8)], 6, 'graphc', bevel=1, cut=9)); ring(13, 1.4, (0, 0, 56), 'acc', 24, 6); lathe([(0, 60), (10, 74), (11, 80), (0, 104)], 'acc', seg=6, angle=12); fin()

TOUT = dict(hq=hq, pylon=pylon, extractor=extractor, barracks=barracks, factory=factory, starport=starport, turret=turret, tesla=tesla, wall=wall, armory=armory, radar=radar, core=core, condenser=condenser, siphon=siphon, forge=forge, workshop=workshop, aerie=aerie, archive=archive, prism=prism_, oculus=oculus, barrier=barrier,
            scv=scv, marine=lambda: soldat('marine'), rocket=lambda: soldat('rocket'), sapper=lambda: soldat('sapper'), tank=lambda: char(False), siege=lambda: char(True), titan=titan, dropship=dropship, medivac=medivac, drone=drone, lancer=lancer, spectre=spectre, strider=strider, monolith=monolith, dragonfly=dragonfly,
            sapin0=lambda: sapin(1), sapin1=lambda: sapin(2), arbre0=lambda: feuillu(3), arbre1=lambda: feuillu(5), rocher0=lambda: rocher(1), rocher1=lambda: rocher(2), rocher2=lambda: rocher(3), cactus=cactus, volcan=volcan, cristaux=lambda: cristaux(1), geyser=geyser, pilier=pilier, balise=balise, monument=monument)
UNITES = 'scv marine rocket sapper tank siege titan dropship medivac drone lancer spectre strider monolith dragonfly wall barrier balise'.split()
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; noms = a[1:] or list(TOUT)
    for n in noms:
        FIN[:] = [1, 3.0] if n in UNITES else [2, 1.7]
        try: debut(n); TOUT[n]()
        except Exception as e: import traceback; traceback.print_exc(); print('##', n, 'KO')
    if not a[1:]: ecrire(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'bastion', 'models', 'pieces.bin'))
    if a: planche(a[0], [n for n in noms if n in MODELES], 6 if len(noms) > 12 else 4)
