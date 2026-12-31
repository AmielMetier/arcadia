"""Les scènes des affiches, une fonction par jeu. blender -b --factory-startup -P tools/affiches/scenes.py -- <dossier> [vite] <jeu> [<jeu>…]"""
import os, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *

FM = 'fief/models/'
def heros(n, at, rot, anim, t, hide=(), **k): return glb(f'{FM}persos/{n}.glb', at, rot, anim=anim, t=t, hide=hide, acts=FM + 'anims.glb', h=1.75, **k)
def os_(n, at, rot, anim, t, src='anims-squelettes.glb', hide=()): return glb(f'{FM}persos/skeleton_{n}.glb', at, rot, anim=anim, t=t, acts=FM + src, h=1.65, hide=hide)

VERTS = {'leafsDark': '#2f6b3c', 'woodBarkDark': '#5d3f2b', 'leafsGreen': '#4c8a3f', 'woodBark': '#6b4a32'}
def foret(places, h=(3.5, 6), dirc='convoy/models/nature/', noms=('tree_pineTallA', 'tree_pineRoundA', 'tree_pineTallC')):
    for i, n in enumerate(noms):
        L = places[i::len(noms)]
        if L: r = glb(dirc + n + '.glb', (*L[0], 0), random.random() * 6, h=random.uniform(*h), peint=VERTS); copies(r, [(x, y, -0.05, random.random() * 6, random.uniform(0.75, 1.25)) for x, y in L[1:]])

def fief():
    sky('#1a2a4a', '#050912', 0.55, mid='#101b33')
    ground(40, 40, M('#5a6a48', 0.95, tex='kart/tex/dirt.jpg', scale=3, bump=0.4), (0, 14, 0), 0.22, 0.5)
    heros('knight', (-0.95, 0.1, 0), 0.5, '1H_Melee_Attack_Slice_Diagonal', 0.32, ('2H_Sword', '1H_Sword_Offhand', 'Rectangle_Shield', 'Spike_Shield', 'Badge_Shield'))
    heros('mage', (0.15, 1.35, 0), 0.05, 'Spellcast_Raise', 0.5, ('1H_Wand', 'Spellbook'))
    heros('barbarian', (1.15, 0.25, 0), -0.45, '2H_Melee_Idle', 0.3, ('1H_Axe', 'Mug', 'Barbarian_Round_Shield'))
    for n, x, y, r, a, t in (('warrior', -3.1, 1.1, 1.0, 'Idle_Combat', 0.2), ('minion', -2.6, 3.2, 0.6, 'Walking_C', 0.3), ('rogue', 3.2, 1.3, -1.0, 'Idle_Combat', 0.6), ('minion', 2.6, 3.5, -0.5, 'Walking_C', 0.7), ('minion', 0.9, 5.2, -0.2, 'Walking_C', 0.1), ('warrior', -1.0, 5.6, 0.2, 'Walking_C', 0.5), ('minion', -4.4, 5.0, 0.6, 'Walking_C', 0.8), ('rogue', 4.6, 4.6, -0.6, 'Walking_C', 0.4)): os_(n, (x, y, 0), r, a, t)
    foret([(random.uniform(-14, 14), random.uniform(8, 20)) for _ in range(60)], (4, 7), noms=('tree_pineTallA', 'tree_pineTallC', 'tree_pineRoundC'))
    glb('fief/models/village.glb', (-6.2, 9.5, 0), 0.5, only=('Roof_Tower_RoundTiles',), scale=0.7).location.z = 3.6; box(3, 3, 3.8, M('#6b6257', 0.9, tex='kart/tex/stone.jpg', scale=2), (-6.2, 9.5, 1.9), (0, 0, 0.5))
    box(0.7, 0.05, 1.2, M('#ffb45a', glow=9), (-5.5, 7.9, 2.4), (0, 0, 0.5), 0.02)
    glb('convoy/models/survival/campfire-pit.glb', (0.1, -0.85, 0), 0, h=0.22, scale=1)
    for k in range(9): ball(0.1 * (1 - k * 0.07), M(('#ff5a10', '#ff8a1a', '#ffb52a')[k % 3], glow=6), (0.1 + random.gauss(0, 0.06), -0.85, 0.16 + k * 0.05), (0.8, 0.8, 1.7), seg=16)
    for k in range(60): ball(random.uniform(0.006, 0.015), M('#ffa040', glow=30), (random.gauss(0, 1.3), random.uniform(-1.2, 2), random.uniform(0.2, 3.0)), seg=8)
    bulb((0.1, -0.95, 0.55), 95, '#ff8a3a', 0.2); area((0, 11, 7), (0, 1, 0.8), 1500, 5, '#6fa0ff'); area((-4, -4, 4), (0, 1, 0.8), 190, 3, '#8fb0ff'); bulb((0.15, 1.1, 2.6), 22, '#a06bff', 0.1)
    smoke((14, 5, 1.1), (0, 8, 0.4), '#8fb0e0', 0.35, 1.6); cam((0, -4.9, 0.95), (0, 1.5, 1.55), 35, (0, 0.3, 1), 1.4)

def cordon():
    sky('#ffd9a8', '#5aa0e0', 0.9, mid='#bfe0f5'); C = 'cordon/models/'
    ground(40, 60, M('#6a6d75', 0.85, tex='kart/tex/asphalt.jpg', scale=4), (0, 20, 0)); [box(0.9, 5, 0.012, M('#f4f2ea', 0.7), (-6 + k * 1.7, 0.9, 0.005), r=0.002) for k in range(8)]
    for i, x in enumerate((-2.7, -1.35, 0, 1.35, 2.7)):
        glb(C + 'perso/m-swat.glb', (x, 0.4 + abs(x) * 0.16, 0), PI + x * 0.05, h=1.8, anim='Run' if i % 2 else 'Punch', t=0.2 + i * 0.13)
        box(0.95, 0.05, 1.45, M('#cfe6ff', 0.04, glass=0.92, coat=1), (x + 0.02, 1.15 + abs(x) * 0.16, 1.02), (0.1, 0, x * -0.05), 0.09); box(0.7, 0.03, 0.17, M('#14307a', 0.4), (x + 0.02, 1.1 + abs(x) * 0.16, 1.4), (0.1, 0, x * -0.05), 0.02)
        text('CRS', 0.17, M('#ffffff', 0.4, glow=0.4), (x + 0.02, 1.07 + abs(x) * 0.16, 1.4), (PI / 2 + 0.1, 0, x * -0.05), 0.004, 0)
    N = ('m-punk', 'w-punk', 'm-hoodie', 'm-farmer', 'w-a', 'm-beach', 'w-worker', 'm-casual', 'w-b', 'm-worker', 'w-suit', 'm-suit')
    for i in range(30):
        row = i // 8; x = (i % 8 - 3.5) * 1.05 + random.gauss(0, 0.18) + (row % 2) * 0.4; y = 3.4 + row * 1.25 + random.gauss(0, 0.2); glb(f'{C}perso/{N[(i * 5) % 12]}.glb', (x, y, 0), random.gauss(0, 0.15), h=1.8, anim=('Wave', 'Run', 'Punch', 'Wave')[i % 4], t=random.random())
    for x, y, t, c, z in ((-2.9, 4.2, 'GRÈVE !', '#e02b3c', 3.0), (0.1, 4.6, 'NON !', '#7a2bd0', 3.25), (3.0, 4.2, 'KEBAB\nGRATUIT', '#2f7de0', 3.0), (-5.2, 5.6, 'RAS LE BOL', '#33a06a', 3.35), (5.4, 5.8, 'SIESTE\nPOUR TOUS', '#e07a2b', 3.35)):
        box(1.55, 0.05, 0.85, M('#fbf6ea', 0.8), (x, y, z), (0, random.gauss(0, 0.1), 0), 0.02); cyl(0.025, 1.8, M('#8a5a30', 0.8), (x, y + 0.05, z - 1.1)); text(t, 0.27, M(c, 0.6), (x, y - 0.035, z), depth=0.004, bevel=0)
    for s in (-1, 1):
        for k in range(7):
            y = 5 + k * 5.2; col = ('#e8cfa8', '#d9b48a', '#eadfc8', '#c98f6e')[(k + s) % 4]; h = 8 + (k * 3 % 4); box(6, 5.1, h, M(col, 0.85), (s * 10.6, y, h / 2)); box(6.4, 5.2, 0.35, M('#f3ead8', 0.7), (s * 10.6, y, h)); box(6, 5.1, 1.6, M('#5d6b7a', 0.6), (s * 10.6, y, h + 0.8), r=0.6)
            for a in range(3):
                for b in range(int(h // 2.3)): box(0.1, 0.95, 1.4, M('#2a3b50', 0.12, coat=1), (s * 7.58, y - 1.6 + a * 1.6, 1.5 + b * 2.3)); box(0.2, 1.2, 0.1, M('#f3ead8', 0.7), (s * 7.55, y - 1.6 + a * 1.6, 0.72 + b * 2.3))
    glb(C + 'vehicules.glb', (-4.9, 1.6, 0), PI - 0.45, only=('fourgon',), h=2.3)
    for x, y, r in ((-1.9, 2.4, 0.5), (1.2, 2.5, 0.35), (4.1, 2.2, 0.55)): smoke(r * 1.9, (x, y, r * 0.8), ('#ff9ab0', '#ffe28a', '#9ad0ff')[int(x) % 3], 2.2, 2.0)
    for k in range(120): box(0.06, 0.004, 0.09, M(('#ff4b5c', '#ffd23f', '#3fa7ff', '#5fd36a')[k % 4], 0.6), (random.uniform(-6, 6), random.uniform(0, 8), random.uniform(1.5, 6)), (random.random() * 6,) * 3, 0.001)
    sun((-3, -6, 6), 5.5, '#ffe6bf', 0.02); area((0, -5, 4), (0, 2, 1), 420, 4, '#cfe0ff'); cam((0, -6.2, 2.9), (0, 3, 2.35), 31, (0, 1.5, 1.2), 5.6)

def convoy():
    sky('#93b4d6', '#22344f', 0.8, mid='#5b7ea6'); T = 'convoy/models/'
    ground(120, 120, M('#e9f2fb', 0.6, tex='kart/tex/snow.jpg', scale=5, sss=0.15), (0, 45, 0), 0.7, 0.14, fn=lambda x, y: -0.35 if abs(x * 0.5 + y * 0.12 - 0.2) < 1.3 and y < 60 else 0.0 + max(0, y - 40) * 0.02)
    ang = 0.24; dirv = Vector((-math.sin(ang), math.cos(ang), 0)); o0 = Vector((0.75, 0.5, 0.1))
    for k in range(70): p = o0 + dirv * (k * 0.55 - 7); box(2.5, 0.28, 0.14, M('#4a3426', 0.9), tuple(p + Vector((0, 0, 0.0))), (0, 0, ang))
    for s in (-0.62, 0.62): q = Vector((math.cos(ang), math.sin(ang), 0)) * s; a = o0 + q - dirv * 7; b = o0 + q + dirv * 40; tube([(*a.to_tuple()[:2], 0.24), (*b.to_tuple()[:2], 0.24)], 0.05, M('#8a93a0', 0.3, 1))
    glb(T + 'train/train-locomotive-b.glb', tuple(o0 + Vector((0, 0, 0.2))), ang, scale=1.75)
    for k, n in enumerate(('coal', 'box', 'flatbed', 'tank', 'box', 'lumber')): glb(f'{T}train/train-carriage-{n}.glb', tuple(o0 + dirv * (4.75 + k * 4.75) + Vector((0, 0, 0.2))), ang, scale=1.75)
    spot(tuple(o0 - dirv * 2.4 + Vector((0, 0, 1.5))), tuple(o0 - dirv * 9 + Vector((0, 0, 0))), 2600, '#ffe2a8', 0.7, 0.6)
    for k in range(6): p = o0 - dirv * (1.5 - k * 1.5) + Vector((k * 0.35, 0, 3.4 + k * 0.55)); smoke(0.7 + k * 0.33, tuple(p), '#e8eef6', 1.6 / (1 + k * 0.4), 1.8)
    glb(T + 'holiday/sled.glb', (-3.3, -0.6, 0.05), 0.5, h=0.75); glb('royale/models/toon/soldat.glb', (-2.5, 0.6, 0.02), 0.35, h=1.75, anim='Run_Gun', t=0.4, hide=('Pistol', 'RocketLauncher', 'Shotgun', 'Shovel', 'SMG', 'Sniper')); glb('royale/models/toon/ennemi.glb', (4.4, 1.2, 0.02), -0.7, h=1.7, anim='Run_Shoot', t=0.5)
    foret([(s * random.uniform(5.5, 24), random.uniform(3, 45)) for _ in range(45) for s in (-1, 1)], (3.2, 5.5), T + 'holiday/', ('tree-snow-a', 'tree-snow-b', 'tree-snow-c'))
    for k, (x, y, r, h) in enumerate(((-34, 80, 26, 26), (0, 95, 34, 34), (36, 85, 28, 24), (62, 90, 30, 30), (-66, 92, 32, 28))): ground(r * 2, r * 2, M('#b9cbe0', 0.8), (x, y, -2), 5, 0.12, 70, lambda X, Y, x=x, y=y, r=r, h=h: h * max(0, 1 - math.hypot(X - x, Y - y) / r) ** 1.15, k)
    for k in range(420): ball(random.uniform(0.008, 0.028), M('#ffffff', 0.6, glow=0.7), (random.uniform(-7, 7), random.uniform(-4, 9), random.uniform(0, 6)), seg=6)
    area((-8, -5, 7), (0, 2, 1), 900, 5, '#bcd4ff'); sun((6, 9, 5), 1.6, '#ffd9b0'); smoke((40, 6, 2.5), (0, 34, 1), '#dbe8f6', 0.12, 0); cam((-1.1, -7.4, 1.35), (0.15, 3, 2.35), 32, (0.4, -1.5, 1.4), 4)

def dogfight():
    sky('#ffb878', '#2a4f96', 1.0, mid='#e9a58a')
    glb('dogfight/f-22.glb', (0.4, 0, 0), 0.62, scale=0.053, tilt=(0.16, -0.42)).location = (0.8, 0, -0.9); glb('dogfight/avions/su35.glb', (-13, 24, 3.0), 2.5, scale=0.62, tilt=(0.1, 0.55)); glb('dogfight/avions/rafale.glb', (16, 32, 4.4), 0.9, scale=0.62, tilt=(0.0, 0.5))
    ground(900, 900, M('#24496e', 0.18, bump=0.5, bscale=0.6), (0, 440, -40))
    for k, (x, y, r, h) in enumerate(((-90, 300, 80, 34), (60, 330, 110, 44), (190, 400, 90, 30), (-230, 420, 120, 42))): ground(r * 2, r * 2, M('#4c5f3c', 0.95, bump=0.8, bscale=0.4), (x, y, -44), 7, 0.03, 120, lambda X, Y, x=x, y=y, r=r, h=h: h * max(0, 1 - math.hypot(X - x, Y - y) / r) ** 0.9, k)
    for x, y, z, r in ((-26, 60, -14, 14), (24, 70, -16, 17), (0, 100, -14, 20), (52, 120, -8, 22), (-60, 120, -8, 24), (-9, 26, -9, 6), (12, 30, -10, 7)): smoke((r, r * 0.7, r * 0.34), (x, y, z), '#fff2e6', 0.55, 1.7)
    P = [(-14.5, 21, 2.6), (-11, 15, 1.2), (-9, 9, 0.6), (-6.5, 4, 0.3)]; tube([(*p, 0.35 + i * 0.35) for i, p in enumerate(P)], 0.22, M('#ffffff', 0.9, alpha=0.7)); cyl(0.09, 1.2, M('#e8e8ea', 0.3), (-6.2, 3.4, 0.28), (1.4, 0, -0.45)); ball(0.2, M('#ffb050', glow=60), (-6.5, 4.1, 0.3))
    bulb((-6.5, 4.3, 0.4), 900, '#ff9a40', 0.3); sun((-7, 7, 3.2), 5, '#ffcf98', 0.02); area((4, -9, 5), (0, 0, 0), 700, 5, '#a8c4ff'); area((0, -6, -6), (0, 0, 0), 180, 5, '#ffb98a'); cam((0, -13.2, 0.5), (0, 3, 1.35), 34, None)

def backrooms():
    sky('#000000', '#000000', 0); B = 'backrooms/tex/'; wall = M((2.3, 2.0, 1.15), 0.85, tex=B + 'papier.jpg', scale=1.6); L = 46
    ground(24, L + 10, M((1.3, 1.1, 0.7), 1, tex=B + 'moquette_rase.jpg', scale=1.2), (0, L / 2 - 4, 0)); box(24, L + 10, 0.1, M((2.2, 2.0, 1.5), 0.95, tex=B + 'plafond.jpg', scale=2.4), (0, L / 2 - 4, 2.95))
    for x, y, w, d in ((-3.3, 1.5, 1.2, 10), (3.4, 0, 1.2, 6.5), (-2.4, 11, 3.2, 0.4), (3.6, 9, 0.4, 5), (2.7, 15, 2.6, 0.4), (-3.6, 18, 0.4, 9), (-2.6, 24, 2.4, 0.4), (3.4, 24, 0.4, 8), (0.9, 34, 6, 0.4), (-6, 30, 6, 0.4), (-9, 12, 0.4, 40), (9, 14, 0.4, 44)): box(w, d, 2.9, wall, (x, y, 1.45), r=0.004); box(w + 0.03, d + 0.03, 0.11, M('#cdb765', 0.7), (x, y, 0.055), r=0.01)
    for k in range(15):
        for x in (-5.4, 0, 5.4):
            on = (k * 7 + int(x)) % 6 != 1; y = -1 + k * 2.6; box(1.15, 0.58, 0.03, M('#fff4c4', glow=22 if on else 0.15), (x, y, 2.885), r=0.005); box(1.24, 0.67, 0.02, M('#b9b08a', 0.6), (x, y, 2.893), r=0.005)
    glb('backrooms/models/commun/hazmat.glb', (0.55, 1.1, 0), PI - 0.12, h=1.78, anim='Walk', t=0.3)
    glb('backrooms/models/commun/plastic_monobloc_chair_01.glb', (-1.75, 4.2, 0), 0.8, h=0.82); smoke((9, 30, 1.6), (0, 26, 1.4), '#fff3c8', 0.006, 0, ball_=False)
    glb('backrooms/models/level1/entite.glb', (-0.62, 25, 0), 0, h=2.35, tint=M('#070604', 0.9)); spot((0.9, 0.9, 1.25), (0.2, 14, 0.7), 260, '#fff6e0', 0.55, 0.5); cam((-0.35, -3.1, 1.35), (-0.1, 8, 1.62), 26, (0.5, 1.1, 1.2), 4, roll=0.035)

def sitenoir():
    sky('#000000', '#000000', 0); K = 'sitenoir/models/'; B = 'backrooms/tex/'; wall = M('#5d6058', 0.75, tex='kart/tex/concrete.jpg', scale=3, bump=0.3)
    ground(5.4, 40, M('#3c3d3a', 0.22, tex=B + 'l1_sol.jpg', scale=3, bump=0.15), (0, 14, 0)); [box(0.4, 40, 3.4, wall, (s * 2.7, 14, 1.7)) for s in (-1, 1)]; box(6, 40, 0.3, M('#2c2d2b', 0.9), (0, 14, 3.4))
    for k in range(9): [box(0.35, 0.4, 3.3, M('#3f423e', 0.8), (s * 2.38, k * 3.4, 1.65)) for s in (-1, 1)]; box(5, 0.25, 0.3, M('#33352f', 0.7, 0.5), (0, k * 3.4, 3.15))
    for x, r in ((-1.9, 0.09), (-1.62, 0.06), (1.85, 0.11)): tube([(x, -4, 2.86), (x, 32, 2.86)], r, M('#6b4a34', 0.45, 0.8))
    for n, x, y, r, h in (('oildrum', -1.85, 2.6, 0.3, 1), ('locker', 2.1, 4.6, -PI / 2, 2), ('crate', -1.75, 6.2, 0.2, 0.8), ('scificrate', 1.7, 8.6, 0.4, 0.8), ('chair', 1.35, 2.3, 2.2, 0.95), ('oildrum', -1.9, 9.6, 1.2, 1)): glb(K + n + '.glb', (x, y, 0), r, h=h)
    glb(K + 'animhuman.glb', (0.25, 9.4, 0), 0.05, h=2.55, anim='Walk', t=0.25, tint=M('#0b0a0a', 0.55))
    for s in (-0.07, 0.07): ball(0.026, M('#ff2a1c', glow=120), (0.27 + s, 8.95, 2.27), seg=12)
    glb(K + 'hazmat.glb', (-0.85, 0.0, 0), PI - 0.15, h=1.75, anim='run_anydirection', t=0.35); glb(K + 'hazmat.glb', (0.95, -0.35, 0), PI + 0.2, h=1.75, anim='run_anydirection', t=0.75)
    spot((-0.4, 0.75, 1.3), (0.2, 9, 1.35), 1800, '#fff1d0', 0.42, 0.35, 0.03); spot((0.7, 0.55, 1.2), (-0.5, 9, 0.5), 900, '#fff1d0', 0.4, 0.35, 0.03)
    for y, e in ((14, 420), (22, 260)): box(0.5, 0.14, 0.1, M('#ff3a24', glow=20), (0, y, 3.0)); bulb((0, y, 2.8), e, '#ff2a18', 0.15)
    area((0, -3.6, 3.0), (0, 1, 0.8), 170, 1.6, '#8fb0d0'); area((0, 5, 3.1), (0, 5, 0), 90, 1.5, '#9fb8c8'); area((0, 12.5, 2.6), (0, 8, 1.2), 600, 2, '#ff4a30'); smoke((2.6, 17, 1.7), (0, 13, 1.65), '#c8c0b0', 0.03, 0, ball_=False); cam((0.05, -4.1, 1.35), (0.05, 6, 1.72), 28, (0, 0, 1.2), 4)

def royale():
    sky('#ffe0b0', '#2f86d8', 1.0, mid='#a6daf2'); R = 'royale/models/'
    ground(220, 160, M('#1f9fc0', 0.08, bump=0.4, bscale=1.2), (0, 70, -1.6))
    ground(30, 26, M('#6fae45', 0.95, tex='kart/tex/grass.jpg', scale=3), (0, 7, 0), 0.25, 0.3, fn=lambda x, y: -2.6 * max(0, (math.hypot(x / 13.5, (y - 6) / 11) - 0.72)) * 3)
    for k, (x, y, r, h) in enumerate(((-34, 62, 24, 17), (30, 70, 30, 22), (4, 90, 34, 14))): ground(r * 2, r * 2, M('#6d9a55', 0.95, bump=0.6, bscale=0.8), (x, y, -2.2), 3, 0.1, 80, lambda X, Y, x=x, y=y, r=r, h=h: h * max(0, 1 - math.hypot(X - x, Y - y) / r) ** 1.2, k)
    W = ('Pistol', 'RocketLauncher', 'Shotgun', 'Shovel', 'SMG', 'Sniper'); glb(R + 'toon/soldat.glb', (-0.35, 0.2, 0.06), 0.28, h=2.0, anim='Run_Gun', t=0.35, hide=W); glb(R + 'toon/ennemi.glb', (2.7, 2.7, 0.05), -0.5, h=1.95, anim='Idle_Shoot', t=0.4); glb(R + 'toon/hazmat.glb', (-3.2, 2.6, 0.05), 0.55, h=1.95, anim='Run', t=0.6)
    glb(R + 'survival/chest.glb', (1.55, -0.3, 0.12), -0.35, h=0.62); area((1.55, -0.5, 0.9), (1.55, 1, 0.4), 40, 0.5, '#ffd34d'); glb(R + 'city/voiture-sport.glb', (4.9, 5.4, 0.05), 0.9, scale=1); glb(R + 'toon/barriere-grande.glb', (-4.9, 4.6, 0.05), 0.4, h=1.1); glb(R + 'toon/epave.glb', (-6.5, 7.6, 0), 1.9, scale=1)
    for x, y, k, c in ((-4.6, 11, 0.8, '#ff4b5c'), (5.6, 15, 0.92, '#ffd23f'), (-9.5, 24, 1.05, '#8f5bff')):
        z = 5.6 * k + (y - 9) * 0.14; v = []; n = 24
        for j in range(7):
            for i in range(n): a = i * TAU / n; p = j / 6 * PI / 2; q = 1 + 0.05 * math.cos(a * 8); v.append((math.cos(a) * math.sin(p) * 1.5 * q, math.sin(a) * math.sin(p) * 1.5 * q, math.cos(p) * 1.0))
        o = mesh(v, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(6) for i in range(n)], M(c, 0.7), (x, y, z), (0.1, 0.15, 0)); o.data.materials.append(M('#ffffff', 0.7))
        for p in o.data.polygons: p.material_index = (p.index % n) // 3 % 2
        glb(R + 'toon/caisse.glb', (x, y, z - 2.6), 0.4, h=0.95); [tube([(x + math.cos(a) * 1.45, y + math.sin(a) * 1.45, z), (x, y, z - 1.7)], 0.012, M('#333333')) for a in (0.5, 2, 3.6, 5.2)]
    foret([(s * random.uniform(5.5, 11), random.uniform(6, 15)) for _ in range(9) for s in (-1, 1)], (3, 5)); [glb(R + f'nature/{n}.glb', (x, y, 0), x, h=h) for n, x, y, h in (('plant_bushLarge', 5.0, 1.0, 0.8), ('plant_bushDetailed', -1.9, -0.9, 0.42), ('plant_bush', 3.3, -0.6, 0.4))]
    smoke((40, 14, 5), (0, 80, 17), '#ffffff', 0.25, 1.8); sun((-5, -3, 6), 4.6, '#ffeccc'); area((3, -6, 4), (0, 1, 1), 180, 4, '#cfe4ff'); cam((0.1, -7.2, 1.45), (0.1, 3, 2.6), 31, (0, 0.2, 1.1), 3.2)

def invite(col, peau, chev, pant='#2c2f3a'): return {'Skin': peau, 'Hair': chev, 'Face': '#1c1820', 'Black': col, 'Shirt': col, 'Pants': pant, 'Details': '#b3202e', 'Belt': '#2a1d16'}
INVITES = [invite('#26407a', '#f0c4a0', '#3a2416'), invite('#8a2a6a', '#8d5a3c', '#17110e'), invite('#2f8f6a', '#f3cdb0', '#c98a3a'), invite('#c9972f', '#c98f6a', '#1e1512'), invite('#5a4a9a', '#e8b890', '#8a8a90'), invite('#b5462f', '#f0c4a0', '#6a2a1a')]


def mystery():
    sky('#0c0812', '#050308', 0.4); U = 'mystery/models/'; B = 'backrooms/tex/'; rouge = M('#7a1420', 0.85, tex=B + 'l5_velours.jpg', scale=2); bois = M('#5a3018', 0.4, tex=B + 'l5_noyer.jpg', scale=2)
    n = 14
    for i in range(n):
        for j in range(n): box(1, 1, 0.1, M('#e9e2d2' if (i + j) % 2 else '#15131a', 0.12, coat=0.6), (i - n / 2 + 0.5, j - 3.5, -0.05), r=0.004)
    box(14, 0.3, 7, rouge, (0, 8.6, 3.5)); [box(0.3, 14, 7, rouge, (s * 6, 3, 3.5)) for s in (-1, 1)]; box(14, 0.42, 1.2, bois, (0, 8.45, 0.6)); [box(0.42, 14, 1.2, bois, (s * 5.85, 3, 0.6)) for s in (-1, 1)]
    box(3.2, 0.2, 4.1, bois, (0, 8.3, 2.05)); box(2.5, 0.25, 3.5, M('#1a2340', 0.2, glow=0.35), (0, 8.24, 2.0)); [box(0.07, 0.3, 3.5, bois, (x, 8.2, 2.0)) for x in (-0.6, 0, 0.6)]; [box(2.5, 0.3, 0.07, bois, (0, 8.2, z)) for z in (1.2, 2.4)]
    for i, (p, x, y, r, a, t) in enumerate((('man-suit', -2.7, 2.6, 0.45, 'Idle', 0.3), ('woman-suit', -1.35, 3.6, 0.2, 'Idle', 0.6), ('woman-casual', 1.4, 3.6, -0.2, 'RecieveHit', 0.4), ('man-casual', 2.75, 2.6, -0.45, 'Idle', 0.1), ('man-casual-2', -3.9, 4.6, 0.5, 'Idle', 0.8), ('woman-casual-2', 3.9, 4.6, -0.5, 'Idle', 0.5))): glb(f'{U}perso/{p}.glb', (x, y, 0), r, h=1.85, anim=a, t=t, peint=INVITES[i])
    for x, z in ((-4.9, 3.6), (4.9, 3.6), (-3.0, 4.2), (3.0, 4.2)): box(1.1, 0.1, 1.4, M('#c9973f', 0.35, 1), (x * 0.92, 8.3, z), r=0.05); box(0.86, 0.12, 1.15, M('#2b3a3a', 0.6), (x * 0.92, 8.27, z))
    glb(U + 'meubles/k-lamp-standing.glb', (-4.9, 6.6, 0), 0, h=2.0); glb(U + 'meubles/bookcaseClosedWide.glb', (4.4, 7.7, 0), 0, h=2.3); glb(U + 'meubles/k-armchair.glb', (-4.4, 5.4, 0), 0.7, h=1.1); bulb((-4.9, 6.5, 2.2), 70, '#ffb060')
    # la main du meurtrier au premier plan : un gant noir et un grand couteau
    lame = [(0, 0, 0), (0.34, 0, 0.02), (0.33, 0, 1.0), (0.2, 0, 1.5), (0, 0, 1.95), (0, 0, 0)]; mesh([(x, s * (0.035 if x < 0.2 else 0.006), z) for s in (-1, 1) for x, _, z in lame[:5]], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 5, 6, 1), (1, 6, 7, 2), (2, 7, 8, 3), (3, 8, 9, 4), (4, 9, 5, 0)], M('#f2f5fa', 0.22, 1, glow=0.12), (0.02, -1.75, 0.86), (0, 0.5, 0.35), 0.48, 0.3)
    k = Matrix.Rotation(0.35, 3, 'Z') @ Matrix.Rotation(0.5, 3, 'Y'); q = Vector((0.02, -1.75, 0.86)); P = lambda x, z: tuple(q + k @ Vector((x, 0, z)) * 0.48)
    o = box(0.23, 0.05, 0.04, M('#c9973f', 0.25, 1), P(0.17, -0.02), (0, 0.5, 0.35), 0.015); o = cyl(0.045, 0.42, M('#241008', 0.35, coat=0.6), P(0.15, -0.48), (0, 0.5, 0.35))
    for i in range(4): ball(0.05, M('#0d0d10', 0.5), P(0.13 + 0.02 * i, -0.2 - i * 0.18), (1.25, 1.35, 0.85), (0, 0.5, 0.35), 24)
    ball(0.12, M('#0d0d10', 0.5), P(0.3, -0.5), (0.8, 0.95, 1.05), seg=24); tube([P(0.34, -0.62), P(0.9, -1.6), P(1.5, -3)], 0.105, M('#0b0b0e', 0.8))
    area((0, 5, 6.4), (0, 3, 0), 900, 2.8, '#ffd8ac'); area((-3.5, -3, 3), (0, -1.7, 1.2), 90, 1, '#8fb4ff'); spot((2.8, -3.4, 3.4), (0, 3, 1), 500, '#ff5a4a', 0.9, 0.6); smoke((6, 6.5, 3), (0, 3.5, 3), '#ffd8b0', 0.018, 0, ball_=False); cam((0, -4.2, 1.35), (0, 3, 1.66), 32, (0.1, -1.75, 1.2), 5.6)


def auto(c1, at, rot, tilt=(0, 0), k=1.0): return glb('royale/models/city/voiture-sport.glb', at, rot, scale=k, tilt=tilt, peint={'White': c1})
def drift():
    sky('#ffb27a', '#3a4f9a', 0.9, mid='#e88a8a'); ground(80, 80, M('#c98a55', 0.95, tex='kart/tex/sand.jpg', scale=4), (0, 30, -0.03), 0.25, 0.15); R0 = 17; c = Vector((-13.5, 13.5, 0))
    def bande(a, b, z, m, n=220, sel=None):
        v = []; f = []
        for i in range(n + 1): t = -1.75 + i / n * 2.9; v += [tuple(c + Vector((math.cos(t) * r, math.sin(t) * r, z))) for r in (a, b)]
        f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n) if sel is None or sel(i)]; mesh(v, f, m, smooth=None)
    bande(R0 - 6, R0 + 6, 0.26, M('#9a9ca8', 0.45, tex='kart/tex/asphalt.jpg', scale=3))
    for r in (R0 - 6.8, R0 + 6): bande(r, r + 0.8, 0.3, M('#f5f1e8', 0.5), sel=lambda i: i // 4 % 2); bande(r, r + 0.8, 0.3, M('#e0302a', 0.5), sel=lambda i: not i // 4 % 2)
    for d in (0, 0.18): bande(R0 - 0.7 + d * 9, R0 - 0.45 + d * 9, 0.264, M('#1b1b20', 0.8))
    auto('#e01505', (0.35, 0.0, 0.28), 0.75, (0, 0.06)); auto('#0a4fe0', (3.5, 4.2, 0.28), 1.05, (0, 0.06)); auto('#ffc531', (-3.4, -0.0, 0.28), 0.2).location = (4.6, 12.5, 0.28)
    for x, y, r in ((-0.9, 1.6, 0.7), (-1.9, 2.3, 1.0), (-3.2, 3.2, 1.3), (-0.4, 2.4, 0.8), (2.2, 5.6, 0.9), (1.0, 6.6, 1.3), (-5.0, 4.4, 1.6)): smoke((r * 1.5, r * 1.2, r), (x, y, 0.45 + r * 0.5), '#fff6ee', 6, 1.3, thr=0.36)
    for k in range(7): t = -1.3 + k * 0.2; p = c + Vector((math.cos(t), math.sin(t), 0)) * (R0 + 8); [ring(0.42, 0.17, M('#17181c' if k % 2 else '#f2f2f2', 0.7), (p.x, p.y, 0.3 + z * 0.33)) for z in range(3)]
    foret([(random.uniform(-26, 26), random.uniform(30, 48)) for _ in range(30)], (4, 7))
    sun((-6, 3, 3), 4.5, '#ffb37a', 0.03); area((2, -8, 5), (1, 1, 0.5), 700, 5, '#ffe2cf'); bulb((0, -3, 3), 260, '#ffe8d8', 0.8); cam((0.3, -6.0, 1.35), (0.5, 3, 1.75), 30, (0.4, -1.4, 0.7), 4, roll=-0.06)

def maison(at, m, k=1.0, rot=0.0):
    """pion maison : un corps et son toit, d'un seul bloc"""
    v = [(x * 0.5, y * 0.7, z) for y in (-1, 1) for x, z in ((-1, 0), (1, 0), (1, 0.62), (0, 1.12), (-1, 0.62))]; return mesh(v, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, i + 5, (i + 1) % 5 + 5, (i + 1) % 5) for i in range(5)], m, at, (0, 0, rot), k, 0.3)
def de(at, rot, k=0.5, n=(6, 3, 2)):
    o = box(k, k, k, M('#fbf7ee', 0.12, coat=0.8), at, rot, k * 0.13); mt = Matrix.Translation(Vector(at)) @ __import__('mathutils').Euler(rot).to_matrix().to_4x4(); P = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(x, y) for x in (-1, 1) for y in (-1, 0, 1)]}
    for q, ax in zip(n, (lambda a, b: (a, b, k / 2), lambda a, b: (a, -k / 2, b), lambda a, b: (k / 2, a, b))):
        for a, b in P[q]: ball(k * 0.085, M('#c8102e' if q == 1 else '#16181d', 0.2), tuple(mt @ Vector(ax(a * k * 0.26, b * k * 0.26))), seg=16)
def david():
    sky('#2a1c12', '#0e0a08', 0.5); box(30, 30, 0.4, M('#8a5a34', 0.3, tex='backrooms/tex/l5_noyer.jpg', scale=3, coat=0.4), (0, 6, -0.4)); box(8.6, 8.6, 0.16, M('#cfe6d2', 0.35, coat=0.3), (0, 3, -0.08)); C = ('#8a4a2a', '#6ec6ee', '#d33a8c', '#f08a24', '#e02b2b', '#f4d024', '#1f9a55', '#1f4fb8')
    noms = ('PORT', 'VIEUX\nNICE', 'CIMIEZ', 'GARE', 'PROM', 'MASSÉNA', 'CARRAS', 'ARENAS', 'LIBÉ')
    for s in range(4):
        R = Matrix.Rotation(s * PI / 2, 4, 'Z')
        for i in range(10):
            p = R @ Vector((-3.35 + i * 0.745 if i else -3.75, -3.75, 0)); w = 0.72 if i else 1.06; a = s * PI / 2
            box(w, 1.06, 0.02, M('#f7f2e2', 0.35, coat=0.3), (p.x, p.y + 3, 0.012), (0, 0, a), 0.004)
            if i and i != 5: q = R @ Vector((-3.35 + i * 0.745, -3.36, 0)); box(w, 0.26, 0.022, M(C[(s * 2 + (i > 5)) % 8], 0.35, coat=0.4), (q.x, q.y + 3, 0.016), (0, 0, a), 0.004)
            if i and s in (0, 1, 3): q = R @ Vector((-3.35 + i * 0.745, -3.68, 0)); text(noms[i - 1], 0.125, M('#22252c', 0.6), (q.x, q.y + 3, 0.026), (0, 0, a), 0.001, 0)
    box(5.4, 1.15, 0.04, M('#d8202c', 0.3, coat=0.5), (-0.1, 3.7, 0.03), (0, 0, 0.12)); text('DAVIDSIMULATOR', 0.55, M('#ffffff', 0.3, coat=0.6), (-0.1, 3.7, 0.08), (0, 0, 0.12), 0.03, 0.006)
    for i, k in ((1, 3), (2, 2), (3, 4), (6, 1), (7, 3), (8, 2)):
        for j in range(k): maison((-3.35 + i * 0.745 - 0.24 + j * 0.16, -0.36, 0.03), M('#27b35c', 0.2, coat=0.8), 0.19)
    maison((-3.35 + 9 * 0.745, -0.36, 0.03), M('#e02a2a', 0.2, coat=0.8), 0.42, PI / 2); maison((2.1, 1.75, 0.03), M('#e02a2a', 0.2, coat=0.8), 0.85, 0.5); maison((2.95, 2.3, 0.03), M('#27b35c', 0.2, coat=0.8), 0.6, 0.2)
    de((-0.85, 0.35, 0.42), (0.12, 0.1, 0.5), 0.72, (6, 5, 3)); de((0.35, 0.05, 0.85), (0.5, 0.65, -0.4), 0.72, (4, 6, 2))
    or_ = M('#e8b04a', 0.18, 1); ar = M('#e6e9ee', 0.14, 1)
    # pions de métal : voiture, haut-de-forme, palmier
    glb('royale/models/city/voiture-sport.glb', (-2.55, -0.95, 0.03), 0.7, scale=0.24, tint=ar); cyl(0.3, 0.05, or_, (1.65, -0.75, 0.06)); cyl(0.19, 0.42, or_, (1.65, -0.75, 0.28), r2=0.22)
    tube([(3.0, 0.15, 0.03, 1.4), (3.06, 0.15, 0.6, 1), (3.0, 0.15, 1.15, 0.8)], 0.06, ar); [tube([(3, 0.15, 1.12), (3 + math.cos(a) * 0.28, 0.15 + math.sin(a) * 0.28, 1.28), (3 + math.cos(a) * 0.58, 0.15 + math.sin(a) * 0.58, 0.98, 0.25)], 0.05, ar) for a in [k * TAU / 7 for k in range(7)]]
    for x, y, n in ((-3.2, 1.6, 9), (-2.6, 1.9, 6), (-2.95, 1.05, 4)): [cyl(0.26, 0.05, or_, (x + random.gauss(0, 0.012), y + random.gauss(0, 0.012), 0.055 + j * 0.055), bevel=0.012) for j in range(n)]
    for k in range(7):
        b = box(1.5, 0.75, 0.006, M(('#7fc08a', '#e8a0b0', '#8fb6e8')[k % 3], 0.7), (4.6 + k * 0.05, 2.2 + k * 0.09, 0.02 + k * 0.012), (0, 0, 0.3 + k * 0.1), 0.001)
    area((-5, 3, 6), (0, 2, 0), 900, 2, '#ffd2a0'); area((5, -3, 4), (0, 1, 0), 260, 3, '#cfe0ff'); cam((-0.2, -5.6, 3.7), (0, 1.9, 0.95), 34, (-0.3, 0.1, 0.5), 5)

def calcul():
    sky('#160a24', '#0a0614', 0.6); ground(60, 40, M('#1a0f2c', 0.14, coat=0.6), (0, 12, 0)); rose = M('#ff3d90', 0.22, coat=1); orr = M('#ffb52a', 0.2, coat=1); blc = M('#fdf8ff', 0.2, coat=1); cy = M('#38c8ff', 0.2, coat=1); vi = M('#8a4dff', 0.2, coat=1)
    for t, z, x, y, m, r in (('7', 2.6, -3.5, 2.2, orr, 0.25), ('×', 1.5, -2.05, 1.2, rose, 0.1), ('8', 2.4, 3.45, 2.3, cy, -0.25), ('=', 1.5, 2.1, 1.2, blc, -0.1), ('5', 1.9, -5.3, 3.8, vi, 0.4), ('3', 1.9, 5.5, 3.8, rose, -0.35), ('÷', 1.5, -4.5, -0.1, cy, 0.3), ('+', 1.4, 4.35, -0.1, orr, -0.3)): text(t, z, m, (x, y, z * 0.36), (PI / 2, 0, r), 0.2, 0.045)
    for i, (t, m) in enumerate((('9', vi), ('√', orr), ('%', rose), ('4', cy), ('2', orr), ('π', blc))): text(t, 0.85, m, ((-1) ** i * (1.2 + i * 0.72), 2.8 + i * 0.35, 2.9 + math.sin(i * 2) * 0.35), (PI / 2 + 0.2, random.gauss(0, 0.3), (-1) ** i * -0.3), 0.09, 0.025)
    cyl(1.25, 0.5, M('#d8dbe4', 0.2, 1), (0, 0.4, 0.25), bevel=0.08); ring(1.15, 0.06, M('#ffd34d', glow=8), (0, 0.4, 0.5)); cyl(0.98, 0.3, M('#8a0f1c', 0.3), (0, 0.4, 0.6), bevel=0.05); ball(0.94, M('#ff1f36', 0.1, coat=1, glow=0.5), (0, 0.4, 0.72), (1, 1, 0.62))
    # chronomètre
    o = Vector((0, 3.1, 2.1)); cyl(1.32, 0.35, M('#f0b43a', 0.15, 1), tuple(o), (PI / 2, 0, 0), bevel=0.07, seg=96); cyl(1.14, 0.04, M('#fffaf0', 0.3), (0, 2.91, 2.1), (PI / 2, 0, 0), seg=96); cyl(0.17, 0.4, M('#f0b43a', 0.15, 1), (0, 3.1, 3.55)); ring(0.26, 0.05, M('#f0b43a', 0.15, 1), (0, 3.1, 3.85), (PI / 2, 0, 0))
    for k in range(12): a = k * TAU / 12; box(0.05, 0.02, 0.2 if k % 3 else 0.3, M('#22242c'), (math.sin(a) * 0.95, 2.88, 2.1 + math.cos(a) * 0.95), (0, a, 0), 0.005)
    for a, l, w, c in ((-0.75, 0.82, 0.07, '#e01f3c'), (1.1, 0.55, 0.09, '#22242c')): box(w, 0.03, l, M(c, 0.3), (math.sin(a) * l / 2, 2.85, 2.1 + math.cos(a) * l / 2), (0, a, 0), 0.01)
    ball(0.09, M('#e01f3c'), (0, 2.85, 2.1))
    for x in range(-6, 7): box(0.09, 0.09, 5.5, M(('#ff3d90', '#ffb52a', '#8a4dff')[x % 3], glow=5), (x * 1.35, 8.5, 2.6)); 
    for k in range(70): ball(random.uniform(0.01, 0.03), M('#ffd98a', glow=8), (random.uniform(-6, 6), random.uniform(0, 7), random.uniform(0.4, 5)), seg=8)
    area((-5, -4, 6), (0, 1, 1), 700, 3, '#ffd0e4'); area((5, -4, 5), (0, 1, 1), 550, 3, '#c4dcff'); area((0, 6, 6), (0, 1, 1), 700, 4, '#b070ff'); cam((1.75, -7.4, 1.7), (1.75, 2, 2.55), 32, (0, 0, 1), 4)

def tank(at, rot, c, k=1.0, vise=0.0):
    n0 = set(bpy.data.objects); m = M(c, 0.35, coat=0.5); d = M('#2a2d35', 0.6); [box(0.36, 1.9, 0.46, d, (s * 0.62, 0, 0.24), r=0.2) for s in (-1, 1)]; [cyl(0.17, 0.38, M('#6a6f7c', 0.4, 0.7), (s * 0.63, y * 0.42, 0.22), (0, PI / 2, 0)) for s in (-1, 1) for y in (-1.6, -0.55, 0.55, 1.6)]
    box(1.05, 1.75, 0.38, m, (0, 0, 0.52), r=0.1); box(0.82, 0.86, 0.34, m, (0, 0.08, 0.86), (0, 0, vise), 0.13); R = Matrix.Rotation(vise, 3, 'Z'); p = R @ Vector((0, -0.85, 0)); cyl(0.085, 1.2, d, (p.x, p.y + 0.08, 0.9), (PI / 2, 0, vise)); p = R @ Vector((0, -1.45, 0)); cyl(0.13, 0.22, m, (p.x, p.y + 0.08, 0.9), (PI / 2, 0, vise)); return groupe(n0, at, rot, k)
def groupe(n0, at, rot=0.0, k=1.0):
    r = bpy.data.objects.new('g', None); S['sc'].collection.objects.link(r)
    for o in [o for o in bpy.data.objects if o not in n0 and o != r and not o.parent]: o.parent = r
    r.location = at; r.rotation_euler = (0, 0, rot) if isinstance(rot, (int, float)) else rot; r.scale = (k,) * 3; return r
def bastion():
    sky('#ffe3b0', '#3d86d0', 0.9, mid='#b4def2'); ground(70, 60, M('#5fa84a', 0.9, tex='kart/tex/grass.jpg', scale=3), (0, 20, 0), 0.25, 0.2); v = M('#2fbf71', 0.3, coat=0.6); b = M('#e9edf3', 0.35, coat=0.4); g = M('#4a505e', 0.5, 0.3); lum = M('#6dffb0', glow=9); jaune = M('#ffcf33', 0.35, coat=0.4)
    cyl(4.6, 0.5, M('#a9b0bc', 0.7, tex='kart/tex/concrete.jpg', scale=3), (0, 6.6, 0.2), seg=6, bevel=0.06)
    for r, z, h, m in ((2.1, 0.9, 1.0, b), (1.75, 1.75, 0.8, v), (1.35, 2.5, 0.9, b), (0.95, 3.25, 0.7, v)): cyl(r, h, m, (0, 6.6, z), seg=8, bevel=0.07)
    ring(1.8, 0.06, lum, (0, 6.6, 1.35)); ring(1.42, 0.05, lum, (0, 6.6, 2.15)); ball(0.72, M('#8affc4', 0.05, glow=4), (0, 6.6, 3.75)); [box(0.1, 0.1, 1.5, g, (math.cos(a) * 0.85, 6.6 + math.sin(a) * 0.85, 4.0), (0, 0, a)) for a in (0.4, 1.97, 3.54, 5.1)]
    for a in [PI + k * PI / 8 for k in range(9)]:
        if abs(a - 1.5 * PI) < 0.3: continue
        x, y = math.cos(a) * 5, 6.6 + math.sin(a) * 4.3; box(1.75, 0.5, 1.1, b, (x, y, 0.55), (0, 0, a + PI / 2), 0.05); [box(0.38, 0.56, 0.32, v, (x + math.cos(a + PI / 2) * q, y + math.sin(a + PI / 2) * q * 0.9, 1.2), (0, 0, a + PI / 2), 0.04) for q in (-0.6, 0, 0.6)]
    for x, y in ((-3.6, 3.3), (3.6, 3.3)): cyl(0.7, 1.7, b, (x, y, 0.85), seg=8); cyl(0.8, 0.25, v, (x, y, 1.75), seg=8); box(0.85, 1.0, 0.55, g, (x, y, 2.15), (0.12, 0, 0), 0.1); [cyl(0.085, 1.3, M('#22252d', 0.4, 0.6), (x + s * 0.2, y - 0.95, 2.05), (PI / 2 + 0.12, 0, 0)) for s in (-1, 1)]
    for x, y, r, vv in ((-1.35, 0.7, 0.35, 0.25), (1.35, 1.5, 0.1, -0.35)): tank((x, y, 0.05), r, '#2fbf71', 0.95, vv)
    for x, y, r in ((-4.3, -1.6, 2.5), (4.2, -1.5, -2.5), (6.0, 1.4, -2.0)): tank((x, y, 0.05), r, '#e0392c', 0.95, 0.2)
    for a, c in (((-3.4, 2.1, 2.0), (-4.5, -0.4, 0.9)), ((3.8, 2.1, 2.0), (4.3, -0.3, 0.9))): tube([a, c], 0.04, M('#8affc4', glow=30)); ball(0.3, M('#ffb347', glow=14), c, seg=16); smoke(0.75, (c[0], c[1], c[2] + 0.3), '#5a4a40', 3, 2)
    for x, y in ((-7, 8), (7.2, 7.5), (-6.2, 5.0)): [mesh([(0, 0, 1)] + [(math.cos(q) * 0.3, math.sin(q) * 0.3, 0.25) for q in [w * TAU / 6 for w in range(6)]] + [(0, 0, -0.3)], [(0, 1 + i, 1 + (i + 1) % 6) for i in range(6)] + [(7, 1 + (i + 1) % 6, 1 + i) for i in range(6)], M('#3fe0ff', 0.05, glow=1.6, coat=1), (x + random.gauss(0, 0.5), y + random.gauss(0, 0.5), 0), (random.gauss(0, 0.3), random.gauss(0, 0.3), 0), random.uniform(0.7, 1.7), 0.1) for _ in range(6)]
    foret([(s * random.uniform(9, 22), random.uniform(9, 32)) for _ in range(28) for s in (-1, 1)], (3, 5.5)); sun((-5, -4, 6), 5, '#ffe9c4'); area((3, -6, 4), (0, 2, 1), 260, 4, '#d5e6ff'); cam((0, -9.4, 3.5), (0, 4, 3.3), 32, (0, 1, 1), 6)

def outbreak():
    sky('#241a2e', '#07060c', 0.7, mid='#3a1c2c'); ground(40, 60, M('#4c5058', 0.35, tex='kart/tex/asphalt.jpg', scale=3, bump=0.1), (0, 22, 0)); [box(0.16, 1.8, 0.01, M('#d9c25a', 0.7), (0, k * 3.4 - 1, 0.004), r=0.001) for k in range(10)]
    for s in (-1, 1):
        for k in range(7):
            h = 7 + (k * 5 + s) % 6; box(6, 5.6, h, M(('#5a4a46', '#4a4d58', '#64564a')[k % 3], 0.9, tex='kart/tex/brick.jpg' if k % 2 else 'kart/tex/concrete.jpg', scale=2.5), (s * 9.2, k * 5.8 + 1, h / 2), r=0.03)
            for a in range(3):
                for z in range(int(h // 2.2)): on = (k * 7 + a * 3 + z * 5) % 9 == 0; box(0.08, 1.0, 1.3, M('#ffb55a', glow=3.5) if on else M('#14161d', 0.1, coat=1), (s * 6.18, k * 5.8 - 0.8 + a * 1.75, 1.5 + z * 2.2), r=0.01)
    glb('royale/models/city/voiture-police.glb', (-3.9, 4.4, 0), 0.7); glb('royale/models/city/voiture-a.glb', (4.1, 6.2, 0), -2.0, tilt=(0, 0)); glb('royale/models/toon/barriere-grande.glb', (3.7, 1.2, 0), -0.35, h=1.0); glb('royale/models/toon/baril.glb', (-3.7, 0.7, 0), 0, h=1.0)
    bulb((-4.1, 4.3, 1.9), 260, '#2a5cff', 0.1); bulb((-3.6, 4.2, 1.9), 260, '#ff2a2a', 0.1)
    Z = {'Skin': '#7fa05a', 'Hair': '#2a2a22', 'Face': '#e8ff5a', 'Black': '#2f3340', 'Belt': '#2a1d16', 'Details': '#6a1a1a'}; T = ('#6a5a48', '#4f5a6a', '#7a4a42', '#5d6a4a')
    for i in range(24): p = ('man-casual', 'woman-casual', 'man-suit', 'man-casual-2', 'woman-suit')[i % 5]; row = i // 6; glb(f'mystery/models/perso/{p}.glb', ((i % 6 - 2.5) * 1.15 + random.gauss(0, 0.25), 4.6 + row * 1.9 + random.gauss(0, 0.35), 0), random.gauss(0, 0.25), h=1.8, anim=('Walk_Carry', 'Walk', 'Walk_Carry')[i % 3], t=random.random(), tilt=(random.uniform(0, 0.15), random.gauss(0, 0.1)), peint={**Z, 'Shirt': T[i % 4], 'Pants': T[(i + 2) % 4]})
    W = ('Pistol', 'RocketLauncher', 'Shotgun', 'Shovel', 'SMG', 'Sniper'); glb('royale/models/toon/soldat.glb', (-1.0, 0.1, 0), PI + 0.1, h=1.8, anim='Run_Gun', t=0.3, hide=W); glb('royale/models/toon/hazmat.glb', (0.95, 0.35, 0), PI - 0.15, h=1.8, anim='Idle_Shoot', t=0.5)
    spot((-0.7, 0.9, 1.35), (-1.2, 6, 1.0), 1500, '#fff0d0', 0.75, 0.5, 0.03); spot((1.0, 1.1, 1.35), (1.6, 6, 1.0), 1500, '#fff0d0', 0.75, 0.5, 0.03); area((0, 26, 9), (0, 4, 0), 1500, 7, '#ff7a6a'); area((-3, -5, 5), (0, 0, 1), 420, 3, '#a8c4ff'); area((0, 0, 9), (0, 8, 0), 900, 6, '#6f8fd8'); smoke((16, 22, 2.6), (0, 18, 2), '#b8c0c8', 0.02, 0, ball_=False); cam((0.1, -3.9, 1.5), (0.05, 4, 1.95), 30, (0, 0.6, 1.2), 3.2)

def filrouge():
    sky('#140d0a', '#060405', 0.5); box(14, 9, 0.3, M('#6b4327', 0.35, tex='backrooms/tex/l5_noyer.jpg', scale=2.4), (0, 2, -0.15)); acier = M('#3a4038', 0.38, 0.6, bump=0.05, bscale=60); noir = M('#15171b', 0.5); C = ('#e01a26', '#2a6bff', '#ffc81f', '#29b35a', '#f2f2f2')
    box(5.0, 2.3, 0.75, acier, (0, 1.6, 0.38), r=0.1); box(4.6, 1.95, 0.06, noir, (0, 1.6, 0.76), r=0.03); [cyl(0.07, 0.05, M('#c9cdd4', 0.2, 1), (x, y, 0.8), seg=6) for x in (-2.15, 2.15) for y in (0.78, 2.42)]
    for i in range(5): x = -1.55 + i * 0.36; cyl(0.155, 1.6, M('#c8261f', 0.5), (x, 2.02, 0.98), (PI / 2, 0, 0), bevel=0.03); [cyl(0.158, 0.05, M('#e8d9b0', 0.6), (x, y, 0.98), (PI / 2, 0, 0)) for y in (1.55, 2.5)]
    [box(1.95, 0.13, 0.05, M('#22252b', 0.6), (-0.83, y, 1.14), r=0.02) for y in (1.75, 2.35)]
    box(1.75, 0.55, 0.85, noir, (1.15, 1.95, 1.12), (-0.25, 0, 0), 0.06); text('00:07', 0.56, M('#ff2a1a', glow=14), (1.15, 1.62, 1.18), (PI / 2 - 0.25, 0, 0), 0.004, 0, 'C:/Windows/Fonts/consolab.ttf')
    for i, c in enumerate(C):
        x0 = -1.7 + i * 0.36; x1 = 0.55 + i * 0.3; h = 1.15 + (0.55 if i == 0 else 0.12 * (i % 3)); y = 0.55 - (0.55 if i == 0 else 0.0)
        if i: tube([(x0, 1.2, 0.95), (x0, 0.95, 1.05), ((x0 + x1) / 2, 0.75 - i * 0.02, 1.0 + i * 0.09), (x1, 1.0, 0.95), (x1, 1.45, 0.85)], 0.038, M(c, 0.28, coat=0.6))
    r = M(C[0], 0.25, coat=0.8); tube([(-1.7, 1.2, 0.95), (-1.65, 0.75, 1.15), (-0.75, 0.2, 1.62), (0.05, 0.02, 1.5), (0.62, 0.45, 1.05), (0.75, 1.0, 0.85), (0.75, 1.45, 0.85)], 0.055, r)
    # pince coupante, ouverte sur le fil rouge
    q = Vector((-0.42, 0.06, 1.62)); st = M('#d5dae2', 0.18, 1); 
    for s in (-1, 1):
        R = lambda x, z, y=0.0: tuple(q + Vector((x * s * 0.8 + 0.42 * z * 0.9, -0.02 + y + z * 0.75, z * 0.62)))
        tube([R(0.14, 0.32), R(0.27, 0.02), R(0.06, -0.3)][::-1] if False else [R(0.03, 0.16, 0.0), R(0.21, -0.06), R(0.02, -0.36)], 0.055, st)
        tube([R(0.0, -0.36), R(-0.22, -0.7), R(-0.36, -1.15), R(-0.32, -1.75)], 0.1, M('#e8461f', 0.45, coat=0.3))
    cyl(0.1, 0.2, st, R(0.0, -0.36), (PI / 2 - 0.3, 0, 0))
    box(1.7, 1.2, 0.03, M('#f3ead2', 0.8), (-3.25, 0.35, 0.03), (0, 0, 0.35), 0.005); text('MANUEL', 0.2, M('#b01a22', 0.7), (-3.4, 0.65, 0.055), (0, 0, 0.35), 0.001, 0); [box(1.25, 0.03, 0.004, M('#5a5148', 0.8), (-3.25 + k * 0.05, 0.42 - k * 0.14, 0.05), (0, 0, 0.35), 0.001) for k in range(5)]
    for x, y, c in ((2.75, 1.0, '#29ff6a'), (2.75, 1.0, '#29ff6a')): pass
    for i in range(4): ball(0.055, M(('#ff2a1a', '#ff2a1a', '#ffb01a', '#3a1210')[i], glow=(12, 12, 9, 0)[i]), (0.62 + i * 0.34, 1.05, 0.81), seg=16)
    bulb((1.15, 0.9, 1.45), 42, '#ff2a18', 0.25); spot((-3.2, -1.2, 5.2), (0, 1.2, 0.8), 1100, '#ffd6a0', 0.75, 0.6, 0.15); area((4, 3.5, 3.5), (0, 1.5, 0.8), 170, 2, '#6f9cff'); area((0, -4, 2.2), (0, 1, 0.9), 45, 2, '#ffe6cc'); area((0, 2, 5), (0, 1.5, 0.8), 260, 3, '#ffe2c0'); cam((0.1, -3.7, 3.7), (0.05, 1.35, 1.3), 36, (0, 0.9, 1.1), 5)

def kart_(at, rot, c1, c2, k=1.0, tilt=(0, 0)):
    n0 = set(bpy.data.objects); a = M(c1, 0.16, coat=1); b = M(c2, 0.2, coat=1); d = M('#17191f', 0.55); al = M('#d3d8e2', 0.15, 1); lum = M(c2, glow=9)
    box(0.72, 1.9, 0.2, a, (0, 0, 0.3), r=0.09); box(0.5, 0.95, 0.24, a, (0, -0.95, 0.38), (-0.14, 0, 0), 0.11); box(1.35, 0.26, 0.1, b, (0, -1.42, 0.25), r=0.045); [box(0.34, 0.95, 0.26, a, (s * 0.52, 0.1, 0.33), r=0.1) for s in (-1, 1)]; box(0.62, 0.16, 0.68, d, (0, 0.5, 0.72), (0.22, 0, 0), 0.07); box(1.2, 0.32, 0.05, b, (0, 0.98, 0.98), (0.15, 0, 0), 0.02); [box(0.05, 0.22, 0.5, d, (s * 0.38, 0.92, 0.72)) for s in (-1, 1)]
    for x, y, r, w in ((-0.68, -0.85, 0.27, 0.27), (0.68, -0.85, 0.27, 0.27), (-0.7, 0.72, 0.33, 0.36), (0.7, 0.72, 0.33, 0.36)): cyl(r, w, d, (x, y, r), (0, PI / 2, 0), bevel=0.07); [cyl(r * 0.58, 0.02, al, (x + s * w / 2, y, r), (0, PI / 2, 0)) for s in (-1, 1)]; ring(r * 0.6, 0.02, lum, (x + math.copysign(w / 2 + 0.01, x), y, r), (0, PI / 2, 0))
    [cyl(0.07, 0.45, al, (s * 0.2, 1.08, 0.45), (PI / 2 - 0.2, 0, 0)) for s in (-1, 1)]; [ball(0.07, M('#7ff0ff', glow=30), (s * 0.2, 1.35, 0.5), (1, 3.2, 1), seg=16) for s in (-1, 1)]
    ball(0.27, b, (0, 0.18, 0.74), (0.95, 0.8, 1.15)); ball(0.33, a, (0, 0.12, 1.28)); ball(0.3, M('#0b1020', 0.03, coat=1), (0, 0.045, 1.29), (0.94, 0.96, 0.6)); tube([(-0.2, -0.24, 1.3), (0, -0.29, 1.29), (0.2, -0.24, 1.3)], 0.028, lum); ring(0.17, 0.028, d, (0, -0.32, 0.8), (PI / 2 - 0.5, 0, 0))
    [tube([(s * 0.24, 0.12, 0.92), (s * 0.4, -0.1, 0.78), (s * 0.16, -0.3, 0.82)], 0.075, b) for s in (-1, 1)]; [ball(0.09, M('#f4f4f8', 0.4), (s * 0.16, -0.32, 0.83), seg=20) for s in (-1, 1)]; return groupe(n0, at, (tilt[0], tilt[1], rot), k)
def kart():
    sky('#5a1f9a', '#080420', 0.55, mid='#2a0f5a'); X = lambda y: math.sin(max(0, y - 2) * 0.085) * 9; Zz = lambda y: 1.6 * math.sin(max(0, y - 4) * 0.13)
    C = ('#ff2a55', '#ff8a1f', '#ffe02a', '#36e06a', '#25c4ff', '#6a5bff', '#d63cff'); n = 150; w = 8.4 / 7
    for i, c in enumerate(C):
        v = [(X(y) + (i - 3.5 + q) * w, y, Zz(y)) for y in [-7 + k * 0.4 for k in range(n)] for q in (0, 1)]; mesh(v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(n - 1)], M(c, 0.12, glow=0.55, coat=1))
    for s in (-1, 1): tube([(X(y) + s * 4.35, y, Zz(y) + 0.42) for y in [-7 + k * 1.2 for k in range(50)]], 0.09, M('#eaf6ff', glow=5)); [cyl(0.05, 0.5, M('#c9b8ff', 0.2, 1), (X(y) + s * 4.35, y, Zz(y) + 0.2)) for y in [-6 + k * 2 for k in range(28)]]
    kart_((-0.75, 0.3, 0.02), 0.32, '#ff2348', '#ffd42a', 1.12, (0, 0.03)); kart_((2.35, 3.0, 0.02), -0.12, '#1f7dff', '#6affea', 1.12); kart_((-2.9, 5.0, 0.03), 0.18, '#2fc95a', '#ffffff', 1.12)
    for k, (x, y, z) in enumerate(((1.0, 8.5, 1.3), (-0.9, 8.7, 1.3), (2.9, 8.8, 1.3))): y0 = y; box(0.85, 0.85, 0.85, M('#ffd23f', 0.04, glass=0.75, glow=0.5, coat=1), (X(y) + x, y, Zz(y) + z), (0.5, 0.4, k), 0.09); text('?', 0.7, M('#ffffff', glow=6), (X(y) + x, y - 0.1, Zz(y) + z), (PI / 2, 0, 0), 0.05)
    for x, y, r in ((-0.2, 1.75, 0.2), (0.05, 2.0, 0.26), (-1.55, 1.7, 0.2)): ball(r * 0.5, M('#ff8a2a', glow=24), (x, y, 0.25), seg=12)
    for k in range(34): a = random.uniform(-0.6, 0.6); tube([(-0.45 + random.gauss(0, 0.5), 1.6, 0.1), (-0.45 + random.gauss(0, 0.7) + a, 1.6 + random.uniform(0.2, 1), random.uniform(0.15, 0.7))], 0.009, M('#ffb03a', glow=26))
    ball(9, M('#8a4bd8', 0.7, bump=0.5, bscale=0.4), (-19, 52, 13)); ring(13.5, 0.7, M('#ffb0e0', 0.5, glow=0.7), (-19, 52, 13), (0.45, 0.35, 0), (1, 1, 1)); ball(4, M('#3fb6e8', 0.6, bump=0.6, bscale=0.6), (23, 58, 17))
    for k in range(320): p = Vector((random.gauss(0, 1), abs(random.gauss(0, 1)) + 0.4, random.gauss(0.1, 0.6))).normalized() * 90; ball(random.uniform(0.06, 0.2), M('#ffffff', glow=12), tuple(p), seg=6)
    area((-5, -4, 5), (0, 1, 0.5), 520, 3, '#ffd9f0'); area((5, -3, 4), (0, 1, 0.5), 420, 3, '#a8d4ff'); area((0, 9, 5), (0, 1, 0.6), 800, 4, '#ff8ae8'); cam((0.25, -4.7, 1.0), (0.2, 3, 1.75), 28, (-0.6, -0.6, 0.7), 4, roll=0.05)

def balle(r, at, c='#ffffff', rot=0.3):
    """balle de golf : alvéoles creusées dans la maille"""
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=7, radius=1); from mathutils import kdtree; N = 330; T = kdtree.KDTree(N)
    for i in range(N): z = 1 - (2 * i + 1) / N; a = i * 2.399963; q = math.sqrt(1 - z * z); T.insert((math.cos(a) * q, math.sin(a) * q, z), i)
    T.balance()
    for v in b.verts: d = T.find(v.co)[2] / 0.083; v.co *= 1 - (0.032 * (1 - d * d) if d < 1 else 0)
    me = bpy.data.meshes.new('b'); b.to_mesh(me); b.free(); return _balle(me, M(c, 0.18, coat=0.9, sss=0.1), at, rot, r)
def _balle(me, m, at, rot, r):
    from studio import _new
    return _new('b', me, m, at, (rot, 0.4, 0), r, 4)
def brins(n, zone, h, m, z=lambda x, y: 0.0, w=0.012):
    v = []; f = []
    for _ in range(n): x, y = random.uniform(*zone[0]), random.uniform(*zone[1]); a = random.random() * PI; k = random.uniform(0.6, 1.2) * h; l = (random.gauss(0, 0.35) * k, random.gauss(0, 0.35) * k); q = len(v); c, s = math.cos(a) * w, math.sin(a) * w; b = z(x, y); v += [(x - c, y - s, b), (x + c, y + s, b), (x + l[0] * 0.4 + c * 0.6, y + l[1] * 0.4 + s * 0.6, b + k * 0.6), (x + l[0] * 0.4 - c * 0.6, y + l[1] * 0.4 - s * 0.6, b + k * 0.6), (x + l[0], y + l[1], b + k)]; f += [(q, q + 1, q + 2, q + 3), (q + 3, q + 2, q + 4)]
    return mesh(v, f, m, smooth=4)
def golf():
    sky('#ffe0ac', '#3f8fe0', 0.95, mid='#b8dcf4'); H = lambda x, y: 0.5 * math.sin(x * 0.16 + 1) + 0.6 * math.sin(y * 0.11) * min(1, max(0, y) / 10) - 0.42 - (1.5 * max(0, 1 - math.hypot((x - 9) / 8.5, (y - 23) / 7) ** 2))
    ground(110, 90, M('#5fa63c', 0.95, tex='kart/tex/grass.jpg', scale=5), (0, 38, 0), 0, 1, 220, H); ground(60, 40, M('#2f8fc0', 0.05, coat=1, bump=0.15, bscale=1), (9, 23, -1.0), n=4)
    base = H(0, 0); brins(26000, ((-3.4, 3.4), (-1.6, 5)), 0.13, M('#5fb038', 0.75), H, 0.007); brins(9000, ((-7, 7), (5, 13)), 0.2, M('#6cba42', 0.75), H, 0.016)
    cyl(0.075, 0.55, M('#ffb02a', 0.3, coat=0.7), (-0.5, 0, base + 0.2), r2=0.05); cyl(0.05, 0.12, M('#ffb02a', 0.3, coat=0.7), (-0.5, 0, base + 0.52), r2=0.16); balle(0.44, (-0.5, 0, base + 0.99))
    # tête de club et sa canne
    n0 = set(bpy.data.objects); ball(0.5, M('#1b1d24', 0.12, coat=1), (0, 0.12, 0.3), (1, 1.15, 0.6)); box(0.86, 0.06, 0.46, M('#cfd5de', 0.16, 1), (0, -0.5, 0.29), r=0.08); [box(0.7, 0.012, 0.015, M('#4a4f5a'), (0, -0.535, 0.17 + k * 0.07), r=0.002) for k in range(4)]; tube([(-0.32, -0.25, 0.42), (-0.5, -0.27, 0.95), (-1.7, -0.3, 4.6)], 0.045, M('#d9dee6', 0.15, 1)); ring(0.36, 0.03, M('#e02b2b', 0.3), (0, 0.1, 0.5), (0.15, 0, 0)); groupe(n0, (1.75, 0.55, base + 0.05), (0, 0.0, -0.95), 0.95).scale = (-0.95, 0.95, 0.95)
    px, py = 2.6, 16; z = H(px, py); cyl(3.4, 0.06, M('#7ed04e', 0.9), (px, py, z + 0.08), seg=64); cyl(0.05, 4.4, M('#f4f4f4', 0.3), (px, py, z + 2.2)); v = [(px + 0.05 + i * 0.16, py + math.sin(i * 0.8) * 0.12, z + 4.35 - q * (1.15 - i * 0.055)) for i in range(12) for q in (0, 1)]; mesh(v, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(11)], M('#e8262c', 0.6, sheen=0.4))
    for n, x, y, h, r in (('plant_bushLarge', -9.5, 13, 1.5, 1), ('rock_largeA', 3.4, 15.5, 0.8, 2), ('plant_bushDetailed', 14, 14, 1.4, 0)): glb(f'golf/models/nature/{n}.glb', (x, y, H(x, y)), r, h=h, peint={'leafsGreen': '#4c8a3f', 'grass': '#5fa63c', 'dirt': '#8a6a48'})
    A = [(s * random.uniform(11, 34), random.uniform(28, 62)) for _ in range(55) for s in (-1, 1)]; foret(A, (5, 8)); [setattr(o, 'location', (o.location.x, o.location.y, H(o.location.x, o.location.y))) for o in bpy.data.objects if o.type == 'EMPTY' and o.location.y > 27]
    for k, (x, y, r, h) in enumerate(((-45, 118, 48, 24), (15, 130, 58, 30), (66, 120, 46, 22))): ground(r * 2, r * 2, M('#7f9fb8', 0.95), (x, y, -3), 4, 0.06, 60, lambda X_, Y_, x=x, y=y, r=r, h=h: h * max(0, 1 - math.hypot(X_ - x, Y_ - y) / r), k)
    sun((-6, -2, 5), 5, '#ffe9c0'); area((3, -5, 3), (0, 0, 0.3), 90, 3, '#dcebff'); cam((0, -3.7, 0.95), (0, 3, 1.52), 33, (-0.5, -0.35, 0.9), 2.4)

PK = 'odyssee/img/pokeapi/pokemon/versions/generation-iv/heartgold-soulsilver/'
def pokeball(r, at, rot=(0, 0, 0)):
    n0 = set(bpy.data.objects); b = 48
    for s, c in ((1, '#e8202c'), (-1, '#f6f6f8')):
        v = [(math.cos(i * TAU / 64) * math.sin(j / 16 * 1.53), math.sin(i * TAU / 64) * math.sin(j / 16 * 1.53), s * math.cos(j / 16 * 1.53)) for j in range(17) for i in range(64)]; mesh(v, [(j * 64 + i, j * 64 + (i + 1) % 64, (j + 1) * 64 + (i + 1) % 64, (j + 1) * 64 + i) for j in range(16) for i in range(64)], M(c, 0.08, coat=1), smooth=4)
    cyl(0.985, 0.1, M('#14151a', 0.3), bevel=0.01, seg=64); cyl(0.3, 0.12, M('#14151a', 0.3), (0, -0.97, 0), (PI / 2, 0, 0)); cyl(0.2, 0.16, M('#ffffff', 0.15, coat=1, glow=0.4), (0, -0.99, 0), (PI / 2, 0, 0)); return groupe(n0, at, rot, r)
def pokemon():
    sky('#1c2a66', '#060818', 0.6, mid='#28357a'); ground(60, 40, M('#1a2348', 0.16, coat=0.5), (0, 12, 0)); 
    for x, c in ((-2.75, '#ffd42a'), (2.75, '#ff6a1f')): cyl(2.3, 0.35, M('#e6eaf4', 0.3, coat=0.5), (x, 1.6, 0.17), seg=96, bevel=0.05); ring(2.3, 0.06, M(c, glow=9), (x, 1.6, 0.34)); cyl(1.95, 0.02, M('#2a3566', 0.25), (x, 1.6, 0.36), seg=96); ring(1.0, 0.04, M('#e6eaf4', 0.4), (x, 1.6, 0.37))
    voxels(PK + '25.png', 2.5, (-2.75, 1.6, 0.38), 0.42); voxels(PK + '6.png', 3.25, (2.75, 1.9, 0.38), -0.3)
    pokeball(0.62, (0, -0.35, 0.62), (0.25, 0.25, 0.15))
    # l'éclair et la flamme se rencontrent au milieu
    ecl = [(-1.6, 1.4, 1.7), (-1.05, 1.4, 2.0), (-1.15, 1.4, 1.65), (-0.5, 1.4, 1.95), (-0.55, 1.4, 1.6), (0, 1.4, 1.85)]; [tube([a, b], 0.055, M('#ffe23a', glow=22)) for a, b in zip(ecl, ecl[1:])]; [tube([a, (a[0] + 0.25, 1.4, a[2] + random.choice((-0.35, 0.35)))], 0.022, M('#fff3a0', glow=22)) for a in ecl[:-1]]
    for k in range(26): t = k / 25; ball(0.07 + 0.13 * math.sin(t * PI * 0.8), M(('#ffb02a', '#ff6a1a', '#ff3a12')[k % 3], glow=9), (1.55 - t * 1.5 + random.gauss(0, 0.05), 1.4, 2.0 - t * 0.15 + random.gauss(0, 0.09)), seg=12)
    ball(0.26, M('#ffffff', glow=30), (0.05, 1.4, 1.82), seg=24)
    for r in range(4):
        for k in range(46): ball(0.32, M(('#33407c', '#2a3568', '#3d4b8e', '#5a3a6e')[(k * 3 + r) % 4], 0.8), ((k - 23) * 0.75 + r % 2 * 0.35, 11 + r * 1.1, 1.3 + r * 0.75), (1, 0.9, 1.15), seg=12)
    box(40, 0.3, 1.1, M('#3a4a9a', 0.4), (0, 10, 0.55)); [box(1.6, 0.05, 0.12, M(('#ffd42a', '#ff5a2a')[k % 2], glow=5), (k * 2.3 - 16, 9.8, 0.75)) for k in range(15)]
    for x, c in ((-7, '#bcd0ff'), (-3.5, '#ffe9a8'), (3.5, '#ffc09a'), (7, '#bcd0ff')): spot((x, 9, 8.5), (x * 0.35, 1.5, 0.5), 1600, c, 0.45, 0.4, 0.2)
    area((-4, -5, 5), (-2, 1.5, 1.5), 420, 3, '#fff0c8'); area((4, -5, 5), (2, 1.5, 1.5), 420, 3, '#ffd6c0'); smoke((12, 9, 4.4), (0, 4, 4.3), '#a8b8ff', 0.012, 0, ball_=False); cam((0, -5.6, 1.45), (0, 2, 2.05), 30, (0, 1.3, 1.5), 4)

def toit(w, d, h, m, at, rot=0.0):
    v = [(s * w / 2, y, 0) for y in (-d / 2, d / 2) for s in (-1, 1)] + [(0, y, h) for y in (-d / 2, d / 2)]; mesh(v, [(0, 1, 4), (3, 2, 5), (0, 4, 5, 2), (1, 3, 5, 4), (0, 2, 3, 1)], m, at, (0, 0, rot), 1, 0.1)
def logis(at, rot, c, k=1.0):
    n0 = set(bpy.data.objects); box(2.6, 2.2, 1.5, M('#f6ead2', 0.7), (0, 0, 0.75), r=0.03); [box(0.1, 2.24, 1.5, M('#7a4a2a', 0.6), (s * 1.27, 0, 0.75), r=0.02) for s in (-1, 1)]; box(2.7, 2.3, 0.14, M('#8a8f9a', 0.8), (0, 0, 0.07), r=0.02)
    for s in (-1, 1): [box(1.98, 0.42, 0.09, M(c, 0.4, coat=0.4), (s * 0.78, -1.3 + j * 0.43, 2.12), (0, s * 0.72, 0), 0.04) for j in range(7)]
    toit(2.6, 2.2, 1.12, M('#f6ead2', 0.7), (0, 0, 1.5)); box(0.24, 2.95, 0.14, M('#f4f0e6', 0.4), (0, 0, 2.78), r=0.05); box(0.52, 0.06, 0.95, M('#6a3a1e', 0.5), (0, -1.12, 0.55), r=0.02); [box(0.5, 0.05, 0.5, M('#ffe2a0', 0.2, glow=2.2), (s * 0.85, -1.12, 0.85), r=0.02) for s in (-1, 1)]; [box(0.6, 0.08, 0.07, M('#fff'.replace('#fff', '#ffffff'), 0.5), (s * 0.85, -1.14, 0.57), r=0.01) for s in (-1, 1)]; box(0.3, 0.3, 0.7, M('#b0665a', 0.8), (0.65, 0.5, 2.65), r=0.02); return groupe(n0, at, rot, k)
def odyssee():
    sky('#ffc98a', '#4f78d0', 1.0, mid='#f0a8a0'); ground(240, 150, M('#2f7fb8', 0.07, coat=1, bump=0.35, bscale=1.4), (0, 80, -3.2), n=4)
    ground(9, 6, M('#6cb84a', 0.95, tex='kart/tex/grass.jpg', scale=2.5), (-1.6, 0.0, 0), 0.05, 0.8, 80, lambda x, y: -4 * max(0, math.hypot((x + 1.6) / 4.2, y / 2.2) - 0.72)); brins(9000, ((-4.4, 1.2), (-1.5, 1.3)), 0.1, M('#7cc84e', 0.8), lambda x, y: -4 * max(0, math.hypot((x + 1.6) / 4.2, y / 2.2) - 0.72), 0.009)
    voxels('odyssee/img/chars.png', 1.55, (-1.75, 0.0, 0.03), 0.12, crop=(640, 0, 704, 64)); voxels(PK + 'back/25.png', 0.95, (-0.62, 0.15, 0.03), -0.15)
    I = lambda x, y: 1.3 * max(-1.5, 1 - math.hypot((x - 1) / 15, (y - 22) / 9.5) ** 3) - 2.9
    ground(44, 34, M('#74b850', 0.95, tex='kart/tex/grass.jpg', scale=3), (1, 22, 0), 0.12, 0.4, 150, I)
    for i, (x, y, r, c) in enumerate(((-6.5, 18.5, 0.25, '#d8402c'), (-2.4, 20.5, 0.1, '#2f66c8'), (2.3, 18.4, -0.1, '#d8402c'), (6.6, 20.3, -0.25, '#2f9a6a'), (-8.6, 23.5, 0.35, '#2f66c8'), (10.2, 22.6, -0.4, '#e08a2a'), (0.2, 24.8, 0.0, '#8a4ac0'))): logis((x, y, I(x, y)), r + (0.75 if x < 1 else -0.75), c, 1.2)
    x, y = -12.5, 25; z = I(x, y); cyl(1.0, 6.2, M('#fbf6ea', 0.5), (x, y, z + 3), r2=0.7); [cyl(1.0 - 0.05 * (1.3 + k * 2) + 0.02, 0.95, M('#d8302c', 0.4), (x, y, z + 1.3 + k * 2), r2=1.0 - 0.05 * (1.9 + k * 2) + 0.02) for k in range(3)]; cyl(0.55, 0.8, M('#fff0b0', glow=12), (x, y, z + 6.5)); cyl(0.85, 0.7, M('#d8302c', 0.4), (x, y, z + 7.2), r2=0.05)
    L = [(random.uniform(-13, 13), random.uniform(25.5, 30)) for _ in range(42)] + [(-11.5, 19), (-10, 17.2), (9.6, 18), (4.6, 23)]; foret(L, (2.2, 3.6)); [setattr(o, 'location', (o.location.x, o.location.y, I(o.location.x, o.location.y) - 0.05)) for o in bpy.data.objects if o.type == 'EMPTY' and any(abs(o.location.x - a) < 1e-4 and abs(o.location.y - b) < 1e-4 for a, b in L)]
    voxels(PK + '249.png', 4.6, (9.3, 15.5, 1.4), -0.35, tilt=0.0)
    for k, (x, y, r, h) in enumerate(((-52, 118, 34, 24), (-8, 130, 40, 31), (46, 122, 38, 27))): ground(r * 2, r * 2, M('#8f8fc0', 0.95), (x, y, -4), 4, 0.08, 70, lambda X_, Y_, x=x, y=y, r=r, h=h: h * max(0, 1 - math.hypot(X_ - x, Y_ - y) / r) ** 1.1, k)
    for x, y, z, r in ((-30, 90, 26, 13), (6, 100, 31, 15), (40, 95, 24, 12)): smoke((r, r * 0.6, r * 0.3), (x, y, z), '#ffffff', 0.12, 1.4, glow=0.35)
    sun((-7, 3, 4), 4.4, '#ffd09a', 0.03); area((1, -6, 4), (-1, 1, 0.8), 260, 3, '#ffe9d8'); area((9, 4, 8), (8.6, 15.5, 5), 1500, 4, '#dfe8ff'); cam((0.1, -6.3, 1.9), (0.7, 5, 2.0), 32, (-1.2, 0.2, 1), 5.6)

def minigolf():
    sky('#3a0f0a', '#0a0308', 0.55, mid='#5a1a0c'); ground(90, 70, M('#ff4a0c', 0.5, glow=1.6, bump=0.9, bscale=0.9), (0, 28, -3.2), 0.3, 0.3)
    for _ in range(60): x, y = random.uniform(-20, 20), random.uniform(4, 45); r = random.uniform(0.7, 2.6); ball(r, M('#241614', 0.9, bump=0.8, bscale=2), (x, y, -3.2), (1.2, 1, 0.28), (0, 0, x), 14)
    def piste(P, w=1.3):
        T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized() for i in range(len(P))]; return P, T
    n = 230; P = []
    for i in range(n):
        t = i / (n - 1)
        if t < 0.3: q = t / 0.3; P.append(Vector((-2.2 + q * 1.4, -4 + q * 7, 0)))
        elif t < 0.7: q = (t - 0.3) / 0.4; a = q * TAU; P.append(Vector((-0.8 + q * 2.1, 3 + math.sin(a) * 1.75, 1.75 - math.cos(a) * 1.75)))
        else: q = (t - 0.7) / 0.3; P.append(Vector((1.3 + q * 1.5 + q * q * 0.9, 3 + q * 8, q * q * 0.9)))
    vv = [[], [], []]; W = 0.72
    for i, p in enumerate(P):
        t = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); x = Vector((1, 0, 0)); x = (x - t * x.dot(t)).normalized(); u = x.cross(t)
        vv[0] += [p - x * W, p + x * W, p + x * W - u * 0.16, p - x * W - u * 0.16]; vv[1].append(p - x * W + u * 0.07); vv[2].append(p + x * W + u * 0.07)
    mesh(vv[0], [(4 * i + a, 4 * i + (a + 1) % 4, 4 * i + 4 + (a + 1) % 4, 4 * i + 4 + a) for i in range(n - 1) for a in range(4)], M('#1fae5a', 0.75, sheen=0.5, bump=0.1, bscale=60)); [tube([tuple(p) for p in vv[k][::3]], 0.075, M('#2ff0ff', glow=6)) for k in (1, 2)]
    box(4.4, 4.0, 0.3, M('#1fae5a', 0.75, sheen=0.5), (3.7, 12.6, 0.76), r=0.12); cyl(0.32, 0.02, M('#050505', 1), (3.9, 12.2, 0.92)); cyl(0.035, 2.6, M('#ffffff', 0.3), (3.9, 12.2, 2.2)); mesh([(3.93, 12.2, 3.5), (3.93, 12.2, 2.75), (5.1, 12.15, 3.12)], [(0, 1, 2)], M('#ff2f7a', 0.5, glow=0.6))
    for x, y, h in ((-2.1, -3, 3), (-1.2, 1.4, 3), (2.4, 7, 3.2), (3.8, 11.5, 3.8)): cyl(0.13, h, M('#4a3a3a', 0.4, 0.8), (x, y, -h / 2 - 0.1))
    balle(0.3, (-1.42, 0.0, 0.36), '#ffffff'); balle(0.26, (0.05, 4.62, 2.2), '#ff9a1f'); balle(0.26, (3.1, 10.0, 0.98), '#ff4fa0')
    # moulin
    n0 = set(bpy.data.objects); cyl(1.15, 3.0, M('#f6ead6', 0.6), (0, 0, 1.5), r2=0.8, seg=8); cyl(1.05, 1.0, M('#e0302a', 0.4, coat=0.5), (0, 0, 3.45), r2=0.05, seg=8); [box(0.12, 0.1, 2.3, M('#8a5a34', 0.6), (math.sin(a) * 1.15, -1.05, 2.75 + math.cos(a) * 1.15), (0, a, 0)) for a in (0.4, 1.97, 3.54, 5.11)]; [box(0.5, 0.05, 1.7, M('#ffffff', 0.6), (math.sin(a) * 1.35 + math.cos(a) * 0.28, -1.03, 2.75 + math.cos(a) * 1.35 - math.sin(a) * 0.28), (0, a, 0)) for a in (0.4, 1.97, 3.54, 5.11)]; ball(0.17, M('#ffc531', 0.3), (0, -1.12, 2.75)); box(0.7, 0.1, 1.0, M('#241614', 0.9), (0, -1.06, 0.5), r=0.05); groupe(n0, (-4.7, 6.8, -0.4), 0.45, 1.1); cyl(2.0, 3, M('#241614', 0.9, bump=0.6), (-4.7, 6.8, -1.9), r2=1.7, seg=14)
    for k in range(120): ball(random.uniform(0.012, 0.035), M('#ff9a30', glow=22), (random.uniform(-7, 7), random.uniform(-1, 14), random.uniform(-2, 5)), seg=6)
    area((-4, -5, 6), (0, 3, 1), 900, 3, '#ffe0c8'); area((5, -2, 5), (0, 3, 1), 420, 3, '#9adfff'); area((0, 6, -2.6), (0, 4, 2), 500, 6, '#ff5a1a'); cam((0.2, -7.6, 2.6), (0.0, 3.5, 2.5), 29, (-0.9, 1, 1), 5.6)

def pantin(at, c, rot, pose, k=1.0, yeux='o', c2=None):
    """pantin mou : pose = angles des membres (épaule et coude, hanche et genou), en points relatifs"""
    n0 = set(bpy.data.objects); m = M(c, 0.55, sheen=0.5, coat=0.15); d = M(c2 or c, 0.55, sheen=0.5); tube([(0, 0, 0.62, 1.05), (0, 0.02, 0.95, 1.12), (0, 0, 1.28, 0.85)], 0.29, m, res=16); ball(0.36, m, (0, -0.02, 1.68), (1, 0.95, 1.0))
    for s, (a, b) in zip((-1, 1), pose[:2]): tube([(s * 0.2, 0, 1.24), a, b], 0.115, d); ball(0.16, m, b)
    for s, (a, b) in zip((-1, 1), pose[2:]): tube([(s * 0.14, 0, 0.6), a, b], 0.135, d); ball(0.17, M('#2b2d36', 0.6), (b[0], b[1] - 0.05, b[2]), (1, 1.4, 0.75))
    for s in (-1, 1):
        if yeux == 'x': [box(0.17, 0.03, 0.035, M('#16181d'), (s * 0.13, -0.355, 1.73), (0, q, 0), 0.01) for q in (0.78, -0.78)]
        else: ball(0.088, M('#ffffff', 0.15), (s * 0.125, -0.3, 1.74), (1, 0.6, 1.2), seg=24); ball(0.045, M('#16181d', 0.1), (s * 0.11, -0.355, 1.73), (1, 0.5, 1.2), seg=16)
    ball(0.07, M('#5a1520', 0.5), (0, -0.345, 1.52), (1.5, 0.4, 0.9 if yeux == 'o' else 1.6), seg=16); return groupe(n0, at, rot, k)
def mollo():
    sky('#ff9a6a', '#2a2a6e', 0.8, mid='#c05a8a')
    for i in range(90): x = random.uniform(-60, 60); y = random.uniform(16, 90); h = random.uniform(-9, 7) - (6 if abs(x) < 9 and y < 40 else 0); w = random.uniform(4, 8); box(w, w, 34, M(('#3a3150', '#4a3a58', '#2f2c48')[i % 3], 0.8), (x, y, h - 17), r=0.02); [box(0.55, 0.06, 0.8, M('#ffcf7a', glow=3.5), (x - w / 2 + 0.7 + a * 1.1, y - w / 2 - 0.02, h - 1.2 - b * 1.6), r=0.01) for a in range(int(w - 1)) for b in range(9) if (a * 7 + b * 3 + i) % 5 < 2]
    box(9.5, 7, 12, M('#b0583c', 0.85, tex='kart/tex/brick.jpg', scale=2), (-1.9, 2.6, -6.0), r=0.02); box(9.6, 7.1, 0.16, M('#8b8f9a', 0.85, tex='kart/tex/concrete.jpg', scale=2.5), (-1.9, 2.6, 0.0), r=0.02); [box(a, b, 0.32, M('#d9d2c4', 0.7), p, r=0.04) for a, b, p in ((9.8, 0.35, (-1.9, 6.0, 0.2)), (0.35, 7, (-6.6, 2.6, 0.2)))]
    # celui qui jette, celui qui vole, celui qui tient une poêle, celui qui s'accroche au bord
    pantin((0.55, 0.9, 0.08), '#ff4b3a', -0.95, [((-0.5, -0.45, 1.5), (-0.45, -0.95, 1.85)), ((0.5, -0.45, 1.5), (0.45, -0.95, 1.85)), ((-0.35, -0.2, 0.35), (-0.4, 0.1, 0.1)), ((0.35, 0.2, 0.35), (0.42, 0.5, 0.1))])
    pantin((3.3, 0.6, 1.3), '#ffc531', (0.35, -1.0, 0.35), [((-0.6, -0.1, 1.5), (-1.0, -0.2, 1.85)), ((0.6, 0, 1.45), (1.05, 0.1, 1.75)), ((-0.35, -0.1, 0.25), (-0.65, 0.2, -0.05)), ((0.4, 0, 0.3), (0.75, -0.1, 0.02))], yeux='x')
    pantin((-2.75, 0.5, 0.08), '#2fa8ff', 0.55, [((-0.55, -0.15, 1.45), (-0.62, -0.25, 1.95)), ((0.5, -0.3, 1.0), (0.4, -0.65, 1.1)), ((-0.2, -0.15, 0.35), (-0.25, 0, 0.1)), ((0.2, 0.1, 0.35), (0.28, 0.2, 0.1))])
    q = (-2.95, 0.05, 2.5); cyl(0.42, 0.09, M('#24262e', 0.35, 0.8), q, (1.2, 0.35, 0), bevel=0.03); cyl(0.37, 0.05, M('#0e0f13', 0.5), (q[0] - 0.01, q[1] - 0.05, q[2] - 0.01), (1.2, 0.35, 0)); tube([(-3.12, 0.12, 2.1), (-3.25, 0.2, 1.78)], 0.045, M('#8a4a2a', 0.5))
    pantin((-1.35, 3.6, 0.08), '#8f5bff', 0.15, [((-0.6, 0, 1.5), (-0.75, -0.1, 1.95)), ((0.6, 0, 1.5), (0.75, -0.1, 1.95)), ((-0.2, 0, 0.35), (-0.25, 0, 0.1)), ((0.2, 0, 0.35), (0.25, 0, 0.1))]); pantin((-4.9, 3.0, 0.08), '#3fd07a', 0.5, [((-0.5, -0.3, 1.2), (-0.35, -0.6, 1.5)), ((0.5, -0.3, 1.2), (0.35, -0.6, 1.5)), ((-0.25, 0, 0.35), (-0.3, 0, 0.1)), ((0.25, 0, 0.35), (0.3, 0, 0.1))])
    for a in range(5): x = 2.0 + a * 0.16; tube([(x, 0.55 - a * 0.1, 1.6 + a * 0.12), (x + 0.45, 0.45 - a * 0.1, 1.75 + a * 0.12)], 0.018, M('#ffffff', glow=2))
    for a in range(7): t = a * TAU / 7; mesh([(math.cos(i * PI / 5) * (0.13 if i % 2 else 0.3) * 0.5, 0, math.sin(i * PI / 5) * (0.13 if i % 2 else 0.3) * 0.5) for i in range(10)], [tuple(range(10))], M('#ffe04a', glow=4), (2.4 + math.cos(t) * 0.55, -0.35, 2.55 + math.sin(t) * 0.45), (0, t, 0), 1, None)
    cyl(0.7, 1.2, M('#a86a44', 0.8), (-5.4, 5.0, 1.5), seg=20); cyl(0.85, 0.5, M('#6a4030', 0.8), (-5.4, 5.0, 2.35), r2=0.05, seg=20); [cyl(0.05, 0.9, M('#4a4a52', 0.5, 0.6), (-5.4 + math.cos(a) * 0.55, 5 + math.sin(a) * 0.55, 0.45)) for a in (0.8, 2.4, 3.9, 5.5)]
    sun((6, 5, 3.4), 3.6, '#ffb08a', 0.04); area((-2, -6, 5), (0, 1, 1), 650, 4, '#ffe6d8'); area((5, -4, 2), (2, 0.5, 1.5), 200, 2, '#a8b8ff'); cam((0.3, -7.8, 1.95), (0.3, 2, 2.4), 32, (0.4, 0.7, 1.4), 5.6, roll=-0.04)

def synapse():
    sky('#0a1836', '#03060f', 0.7); random.seed(3)
    # cerveau : deux hémisphères plissés, en verre bleuté
    for s in (-1, 1):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=7, radius=1)
        for v in b.verts:
            p = v.co.copy(); q = p * 1.75 + Vector((noise.noise(p * 1.6 + Vector((s * 5, 0, 0))), noise.noise(p * 1.6 + Vector((9, s, 0))), noise.noise(p * 1.6 + Vector((0, 7, s))))) * 1.5; f = abs(noise.noise(q * 1.25)); g = min(1, f * 5.2); x = p.x * 0.72
            if x * s < 0: x *= 0.22
            v.co = Vector((x + s * 0.09, p.y * 1.28, p.z * (0.95 if p.z > 0 else 0.62))) * (1.16 + 0.1 * g ** 0.6 - 0.1)
        me = bpy.data.meshes.new('c'); b.to_mesh(me); b.free(); from studio import _new; o = _new('c', me, M('#38b4ff', 0.18, glow=0.12, coat=1, sss=0.35), (0, 1.6, 1.75), (0, 0, 1.15), 1.12, 4)
    for r, w, c, a in ((1.75, 0.028, '#36e0a0', (1.25, 0.2, 0)), (1.98, 0.018, '#38bdf8', (1.45, -0.25, 0)), (2.2, 0.022, '#b06bff', (1.15, 0.1, 0.4))): ring(r, w, M(c, glow=9), (0, 1.6, 1.75), a, n=160)
    for a, c in ((0.5, '#36e0a0'), (2.4, '#ffd24a'), (3.7, '#ff5fa2'), (5.5, '#38bdf8')): R = Matrix.Rotation(1.35, 3, 'X') @ Vector((math.cos(a) * 1.98, math.sin(a) * 1.98, 0)); ball(0.17, M(c, glow=7), (R.x, 1.6 + R.y, 1.75 + R.z), seg=24)
    N = [Vector((random.uniform(-7, 7), random.uniform(3.5, 9), random.uniform(-1, 5.5))) for _ in range(75)]
    for i, p in enumerate(N):
        ball(random.uniform(0.03, 0.09), M(('#38bdf8', '#36e0a0', '#7a8bff')[i % 3], glow=9), tuple(p), seg=12)
        for q in sorted(N, key=lambda q: (q - p).length)[1:4]: tube([tuple(p), tuple((p + q) / 2 + Vector((random.gauss(0, 0.15),) * 3)), tuple(q)], 0.009, M('#2f7fd0', glow=2.2), res=6)
    for k in range(18):
        a = k * 2.4; z = 1.75 + math.sin(k * 1.7) * 0.75; P = [(0.75 * math.cos(a), 1.6 + 0.75 * math.sin(a), z)]; 
        for j in range(5): l = P[-1]; P.append((l[0] + math.cos(a) * 0.32 + random.gauss(0, 0.1), l[1] + math.sin(a) * 0.32, l[2] + random.gauss(0, 0.14)))
        tube([(*p, 1 - 0.16 * j) for j, p in enumerate(P)], 0.017, M('#a8f4ff', glow=11), res=4); ball(0.045, M('#ffffff', glow=16), P[-1], seg=12)
    ground(40, 30, M('#081022', 0.1, coat=1), (0, 10, -0.35), n=2); area((-4, -3, 5), (0, 1.6, 1.7), 420, 2, '#9adcff'); area((4, -2, 1), (0, 1.6, 1.7), 260, 2, '#ff8ad0'); area((0, 6, 5), (0, 1.6, 1.7), 700, 3, '#4affc0'); cam((0, -7.6, 1.6), (0, 1.6, 2.75), 32, (0, 0.6, 1.7), 2.8)

def goutte(at, k, rot=0.0, c='#22a8e8', fache=True):
    n0 = set(bpy.data.objects); o = ball(1, M(c, 0.04, glass=0.35, coat=1, glow=0.12), seg=64)
    for v in o.data.vertices: z = v.co.z; q = (1 - z) / 2; w = 1.02 * math.sqrt(max(0, q)) * (0.55 + 0.6 * q) if z > 0.0 else math.sqrt(max(0, 1 - z * z)) * 0.8; l = math.hypot(v.co.x, v.co.y) or 1; v.co.x *= w / l; v.co.y *= w / l; v.co.z = z * (1.5 if z > 0 else 0.62)
    for s in (-1, 1): ball(0.23, M('#ffffff', 0.12), (s * 0.29, -0.68, 0.24), (1, 0.6, 1.15), seg=24); ball(0.115, M('#0b1a2a', 0.1), (s * 0.25, -0.815, 0.22), (1, 0.5, 1.15), seg=16); box(0.42, 0.1, 0.09, M('#0d5f92', 0.3), (s * 0.29, -0.8, 0.55), (0, s * 0.45, 0), 0.03)
    ball(0.17, M('#08304a', 0.4), (0, -0.77, -0.16), (1.6, 0.4, 0.75), seg=20); return groupe(n0, (at[0], at[1], at[2] + 0.6 * k), rot, k)
def crue():
    sky('#ffdca8', '#3f8ad8', 0.95, mid='#b6dcf0'); X = lambda y: 2.0 * math.sin(y * 0.16 + 0.35) + 0.3; D = lambda x, y: abs(x - X(y)) / (1.9 + max(0, y) * 0.02)
    H = lambda x, y: (0.75 if D(x, y) > 1 else -0.65 + 1.4 * D(x, y) ** 3 if D(x, y) ** 3 * 1.4 - 0.65 < 0.75 else 0.75) + 0.35 * math.sin(x * 0.4) * math.cos(y * 0.3) * min(1, max(0, D(x, y) - 1))
    ground(60, 60, M('#6fb548', 0.95, tex='kart/tex/grass.jpg', scale=3), (0, 24, 0), 0, 1, 260, H); v = [(X(y) + s * (2.2 + max(0, y) * 0.02), y, 0.12 + y * 0.006) for y in [-6 + k * 0.4 for k in range(150)] for s in (-1, 1)]; mesh(v, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(149)], M('#1f9fd0', 0.05, coat=1, bump=0.8, bscale=1.6))
    for k in range(150): y = random.uniform(-3, 26); s = random.choice((-1, 1)); ball(random.uniform(0.05, 0.16), M('#ffffff', 0.7), (X(y) + s * (1.62 + random.gauss(0, 0.1)), y, 0.13 + y * 0.006), (1, 1.5, 0.35), seg=10)
    goutte((X(0.4) - 0.1, 0.4, 0.1), 0.85, 0.05); goutte((X(3) + 0.75, 3.0, 0.1), 0.62, -0.25, '#2fd4c4'); goutte((X(3.6) - 0.85, 3.8, 0.12), 0.6, 0.2, '#4a8aff'); goutte((X(6) + 0.2, 6.3, 0.14), 0.6, 0, '#22a8e8')
    # le kraken au fond de la rivière
    y = 12.5; x = X(y); kr = M('#7a3fc0', 0.22, coat=1); ball(1.7, kr, (x, y, 1.7), (1, 0.9, 1.35)); [(ball(0.4, M('#ffe45a', 0.15, glow=1.2), (x + s * 0.68, y - 1.36, 1.85), (1, 0.5, 1.2), seg=24), ball(0.17, M('#16081f', 0.1), (x + s * 0.64, y - 1.58, 1.82), (0.7, 0.5, 1.5), seg=16)) for s in (-1, 1)]
    for k in range(6): s = -1 if k % 2 else 1; q = 1.7 + (k // 2) * 0.55; h = 2.6 + (k // 2) * 0.9; tube([(x + s * q * 0.7, y - 0.8, 0, 1.3), (x + s * q * 1.25, y - 1.3 + k * 0.25, h * 0.55, 1.05), (x + s * q * 1.05, y - 1.4 + k * 0.25, h, 0.7), (x + s * q * 0.62, y - 1.5 + k * 0.25, h * 1.02, 0.4), (x + s * q * 0.6, y - 1.5 + k * 0.25, h * 0.84, 0.15)], 0.42, kr, res=20)
    pr = M('#c9b79a', 0.85, tex='kart/tex/stone.jpg', scale=1.4)
    def tour(x, y, c, vers, k=1.0):
        n0 = set(bpy.data.objects); cyl(0.8, 1.9, pr, (0, 0, 0.95), r2=0.66, seg=20); cyl(0.9, 0.28, pr, (0, 0, 1.95), seg=20); [box(0.26, 0.2, 0.26, pr, (math.cos(a) * 0.76, math.sin(a) * 0.76, 2.2), (0, 0, a + PI / 2)) for a in [i * TAU / 8 for i in range(8)]]; ring(0.75, 0.055, M(c, 0.4, glow=0.8), (0, 0, 1.45))
        a = math.atan2(vers[1] - y, vers[0] - x) + PI / 2; R = Matrix.Rotation(a, 3, 'Z'); p = R @ Vector((0, -0.55, 2.5)); cyl(0.2, 1.4, M('#2c303a', 0.3, 0.8), tuple(p), (PI / 2 + 0.22, 0, a), r2=0.27); ball(0.36, M(c, 0.35, coat=0.6), (0, 0, 2.45)); p = R @ Vector((0, -1.35, 2.34)); ball(0.2, M('#ffb03a', glow=20), tuple(p), seg=16); return groupe(n0, (x, y, H(x, y) - 0.05), 0, k)
    tour(-3.3, 1.9, '#e0392c', (0.3, 1)); tour(4.3, 1.2, '#ffc531', (1, 1)); tour(-3.4, 7.5, '#2fbf71', (1.5, 8)); tour(6.0, 7.2, '#8f5bff', (2, 9))
    for a, b in (((-2.1, 1.6, 2.9), (-0.7, 1.0, 1.6)), ((3.05, 1.15, 2.9), (1.9, 0.9, 1.5))): tube([a, b], 0.035, M('#ffd98a', glow=18)); ball(0.15, M('#22242c', 0.3, 0.7), b)
    for x, y, r, c in ((-7.5, 4.3, 0.5, '#d8402c'), (-8.8, 8.2, 0.4, '#e08a2a'), (9.3, 4.0, -0.5, '#d8402c'), (10.6, 8.5, -0.4, '#2f66c8')): logis((x, y, H(x, y) - 0.05), r, c, 1.05)
    A = [(s * random.uniform(8, 24), random.uniform(11, 40)) for _ in range(40) for s in (-1, 1)]; foret(A, (2.8, 4.8)); [setattr(o, 'location', (o.location.x, o.location.y, H(o.location.x, o.location.y) - 0.05)) for o in bpy.data.objects if o.type == 'EMPTY' and any(abs(o.location.x - a) < 1e-4 and abs(o.location.y - b) < 1e-4 for a, b in A)]
    for k, (x, y, r, h) in enumerate(((-26, 66, 24, 18), (6, 74, 30, 24), (36, 66, 26, 17))): ground(r * 2, r * 2, M('#8fa8c4', 0.95), (x, y, -1), 4, 0.1, 60, lambda X_, Y_, x=x, y=y, r=r, h=h: h * max(0, 1 - math.hypot(X_ - x, Y_ - y) / r), k)
    sun((-5, -4, 6), 4.8, '#ffecc8'); area((3, -6, 4), (0, 1, 1), 260, 4, '#d8e8ff'); cam((0.1, -7.0, 2.9), (0.4, 5, 2.25), 31, (0.3, 0, 1), 6)

EXPO = {'backrooms': {'expo': 1.5}, 'sitenoir': {'expo': 0.7}, 'fief': {'expo': 0.35}, 'mystery': {'expo': 0.4}, 'outbreak': {'expo': 0.5}, 'filrouge': {'expo': 0.5}}

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; out = a.pop(0); vite = 'vite' in a
    for n in [n for n in a if n != 'vite']:
        try: reset(); globals()[n](); render(os.path.join(out, n + '.png'), vite, **EXPO.get(n, {}) if 'EXPO' in globals() else {}); print('##', n, 'OK', flush=True)
        except Exception: traceback.print_exc(); print('##', n, 'KO', flush=True)
