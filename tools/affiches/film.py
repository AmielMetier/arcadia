"""Bandes-annonces du Hub : les scènes des affiches, animées. Trois plans de deux secondes par jeu, muets, en boucle.
blender -b --factory-startup -P tools/affiches/film.py -- <dossier> [essai] [n/N] <jeu>…
Écrit <dossier>/<jeu>/0001.png… (reprend où il s'était arrêté) ; ensuite film-monter.py, lui aussi dans Blender (voir LISEZMOI.txt).
MV[jeu](n, s, q) bouge la scène : n = plan (0 à 2), s = secondes depuis le début du plan, q = avancée du plan de 0 à 1.
PLANS[jeu] : deux plans rapprochés après celui de l'affiche : (position, position à la fin, cible, cible à la fin, focale)."""
import os, sys, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio as Z, scenes as A
from studio import *
FPS = 24; D = 2.0; NB = 3; REC = {}
sin, cos = math.sin, math.cos

# ------------------------------------------------------------------ les objets de la scène, notés à mesure qu'elle se construit
def noter(nom):
    f = getattr(A, nom)
    def g(*a, **k): o = f(*a, **k); REC.setdefault(nom, []).append(o); return o
    setattr(A, nom, g)
def glb_vivant(path, at=(0, 0, 0), rot=0.0, h=None, scale=1.0, anim=None, t=0.5, hide=(), only=None, acts=None, tilt=(0, 0), tint=None, peint=None):
    """comme glb de studio.py, mais l'animation continue de tourner (en boucle, décalée de t)"""
    if 'entite.glb' in path: anim = 'walk'
    if 'models/toon/' in path: hide = (*hide, 'ShoulderPad')
    if not anim: r = Z.glb(path, at, rot, h, scale, None, t, hide, only, None, tilt, tint, peint); REC.setdefault('glb', []).append((path, r)); return r
    src = fusion(path, acts, anim) if acts else path; before = set(bpy.data.objects); acts0 = set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, src)); new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        n = o.name.split('.0')[0]
        if o.type == 'MESH' and ('Icosphere' in o.name or any(n.startswith(x) for x in hide) or (only is not None and n not in only)): new.remove(o); bpy.data.objects.remove(o)
    arm = next(o for o in new if o.type == 'ARMATURE'); pool = [a for a in bpy.data.actions if a not in acts0]; a = next((a for a in pool if a.name.split('.0')[0].split('|')[-1] == anim), None) or next(a for a in pool if anim in a.name)
    arm.animation_data_create(); [arm.animation_data.nla_tracks.remove(tr) for tr in list(arm.animation_data.nla_tracks)]; arm.animation_data.action = None; f0, f1 = a.frame_range; L = max(1, f1 - f0); st = arm.animation_data.nla_tracks.new().strips.new('b', 1, a); st.action_frame_start = f0; st.action_frame_end = f1; st.repeat = 40; st.frame_start = -L * 4 - t * L; st.extrapolation = 'HOLD'
    if a.slots: st.action_slot = a.slots[0]
    S['sc'].frame_set(0); dg = bpy.context.evaluated_depsgraph_get(); P = []; ms = [o for o in new if o.type == 'MESH']
    for o in ms: e = o.evaluated_get(dg); me = e.to_mesh(); w = e.matrix_world; P += [w @ v.co for v in me.vertices]; e.to_mesh_clear()
    lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)]); k = h / (hi.z - lo.z) if h else scale; root = bpy.data.objects.new('g', None); S['sc'].collection.objects.link(root); W = [(o, o.matrix_world.copy()) for o in new if not o.parent or o.parent not in new]; base = Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    for o, w in W: q = bpy.data.objects.new('p', None); S['sc'].collection.objects.link(q); q.parent = root; q.matrix_basis = base; o.parent = q; o.matrix_parent_inverse = Matrix()
    root.location = at; root.rotation_euler = (tilt[0], tilt[1], rot); root.scale = (k,) * 3
    for o in ms:
        for m in [m for m in o.data.materials if m and m.node_tree]:
            q = m.node_tree.nodes.get('Principled BSDF')
            if q and not q.inputs['Alpha'].is_linked: q.inputs['Alpha'].default_value = 1
            c = (peint or {}).get(m.name.split('.0')[0])
            if q and c: [m.node_tree.links.remove(l) for l in list(q.inputs['Base Color'].links)]; q.inputs['Base Color'].default_value = (*hexa(c), 1)
        if tint:
            for i in range(len(o.data.materials)): o.data.materials[i] = tint
    REC.setdefault('glb', []).append((path, root)); return root
A.glb = glb_vivant
for n in ('ball', 'box', 'smoke', 'bulb', 'spot', 'text', 'tube', 'mesh', 'ring', 'ground', 'cyl', 'voxels', 'kart_', 'auto', 'tank', 'pantin', 'goutte', 'pokeball', 'balle', 'groupe', 'de'): noter(n)
import scenes; _de = A.de

R_ = lambda n: REC.get(n, [])
def P0(o):
    """position et orientation de départ"""
    if 'p0' not in o: o['p0'] = tuple(o.location); o['r0'] = tuple(o.rotation_euler); o['s0'] = tuple(o.scale)
    return Vector(o['p0'])
def pos(o, dx=0, dy=0, dz=0): o.location = P0(o) + Vector((dx, dy, dz))
def tour(o, x=0, y=0, z=0): P0(o); r = o['r0']; o.rotation_euler = (r[0] + x, r[1] + y, r[2] + z)
def taille(o, x, y=None, z=None): P0(o); s = o['s0']; o.scale = (s[0] * x, s[1] * (x if y is None else y), s[2] * (x if z is None else z))
G = lambda mot: [r for p, r in R_('glb') if mot in p]
def grains(vx=0, vy=0, vz=0, lo=(-7, -4, 0), hi=(7, 14, 6), t=0, rmax=0.05, w=0.15, src='ball'):
    """neige, braises, poussières : tout ce qui est minuscule et libre dérive, et revient de l'autre côté"""
    for i, o in enumerate(o for o in R_(src) if not o.parent and max(o.dimensions) < rmax * 2.2):
        p = P0(o) + Vector((vx, vy, vz)) * t * (0.6 + (i * 37 % 100) / 125) + Vector((sin(t * 2 + i) * w, cos(t * 1.7 + i * 2) * w, 0)); o.location = [lo[k] + (p[k] - lo[k]) % (hi[k] - lo[k]) for k in range(3)]
def lueur(o, k):
    if 'e0' not in o: o['e0'] = o.data.energy
    o.data.energy = o['e0'] * k
vacille = lambda t, i=0: 0.82 + 0.13 * sin(t * 17 + i) + 0.09 * sin(t * 29 + i * 3)
adouci = lambda q: q * q * (3 - 2 * q)

# ------------------------------------------------------------------ mouvements
def m_fief(n, s, q):
    t = n * D + s; grains(0, 0, 0.9, (-3, -1.5, 0.1), (3, 2.5, 3.4), t, 0.02); lueur(R_('bulb')[0], vacille(t))
    for i, o in enumerate(o for o in R_('ball')[:9]): taille(o, 1 + 0.25 * sin(t * 15 + i * 2), None, 1 + 0.4 * sin(t * 11 + i)); pos(o, 0.03 * sin(t * 13 + i), 0, 0.04 * sin(t * 9 + i * 2))
    for r in G('skeleton_'): p = P0(r); a = r['r0'][2]; k = 0.45 * t if p.y > 3 else 0; pos(r, sin(a) * k, -cos(a) * k)
def m_cordon(n, s, q):
    t = n * D + s
    for o in bpy.data.objects:
        if o.name.startswith('piece') and o.location.y > 12: P0(o); pos(o, 0.5 * sin(t * 1.3), 0, 0.35 * abs(sin(t * 3.2)))
    for i, o in enumerate(o for o in R_('box') if max(o.dimensions) < 0.13 and not o.parent): p = P0(o); o.location = (p.x + 0.2 * sin(t * 2 + i), p.y, 0.2 + (p.z - 1.1 * t) % 6); tour(o, t * 5 + i, t * 3)
    for i, o in enumerate(R_('smoke')): taille(o, 1 + 0.12 * t); pos(o, 0.1 * t, 0, 0.12 * t)
def m_convoy(n, s, q):
    t = n * D + s; d = Vector((-sin(0.24), cos(0.24), 0)); a = 3.6 - s * 1.7 if n != 1 else 2.4 - s * 1.7
    for r in G('train/'): pos(r, *(d * a)); r.location.z += 0.012 * sin(t * 26 + r['p0'][1])
    [pos(o, *(d * a)) for o in R_('spot')]
    for i, o in enumerate(R_('smoke')[:6]): g = (s * 0.7 + i) % 6; pos(o, *(d * a)); p = Vector((0.75, 0.5, 0.1)) + d * a - d * (1.5 - g * 1.5) + Vector((g * 0.35, 0, 3.4 + g * 0.55)); o.location = p; o.scale = (0.7 + g * 0.33,) * 3
    grains(-1.2, -0.8, -1.7, (-7, -4, 0), (7, 9, 6), t, 0.03)
    for r in G('toon/'): z = r.get('r0', tuple(r.rotation_euler))[2]; pos(r, sin(z) * 1.6 * s, -cos(z) * 1.6 * s)
def m_dogfight(n, s, q):
    t = n * D + s
    for r in G('f-22'): pos(r, 0.4 * sin(t * 0.9), 0, 0.25 * sin(t * 1.3)); tour(r, 0.05 * sin(t * 1.1), 0.22 * sin(t * 0.9 + 0.6), 0.05 * sin(t))
    for r, v in zip(G('avions/'), ((5, -4, 0.6), (-4.5, -3, 0.2))): pos(r, *(k * s for k in v)); tour(r, 0, 0.12 * sin(t * 2))
    for o in R_('smoke'): p = P0(o); y = 8 + (p.y - 8 - 26 * t) % 118; o.location = (p.x, y, p.z)
    for o in [o for o in R_('tube') + R_('cyl') + R_('bulb') + [b for b in R_('ball') if max(b.dimensions) < 1] if P0(o).x < -4 or o in R_('tube')]: pos(o, 3.4 * s, -5 * s, 0.35 * s); o.hide_render = n > 0
def m_backrooms(n, s, q):
    t = n * D + s; [pos(r, 0, 1.15 * s) for r in G('hazmat')]; [pos(o, 0, 1.15 * s) for o in R_('spot')]; tour(R_('spot')[0], 0, 0, 0.08 * sin(t * 1.6))
    for r in G('entite'): r.location = ((-0.62, -0.5, -0.3)[n], (25 - 1.6 * s, 17.5 - 1.6 * s, 17.5 - 1.7 * s)[n], 0)
    e = 0.12 if (t % 1.7) < 0.09 or 0.18 < (t % 1.7) < 0.24 else 1
    m = M('#fff4c4', glow=22); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 22 * e
def m_sitenoir(n, s, q):
    t = n * D + s; [pos(r, 0, 1.9 * s) for r in G('hazmat')]; [pos(o, 0, 1.9 * s) for o in R_('spot')]; [tour(o, 0, 0, 0.07 * sin(t * 2.4 + i * 2)) for i, o in enumerate(R_('spot'))]; k = -0.75 * s + (14 if n == 2 else 0); [pos(r, 0, k) for r in G('animhuman')]; [pos(o, 0, k) for o in R_('ball')]; [lueur(o, 0.35 + 0.65 * max(0, sin(t * 6 + i * 1.5))) for i, o in enumerate(R_('bulb'))]
def m_royale(n, s, q):
    t = n * D + s; W = G('toon/soldat') + G('toon/hazmat')
    for r in W: P0(r); z = r['r0'][2]; v = (1.5, 0.8, 1.2)[n]; pos(r, sin(z) * v * s, -cos(z) * v * s)
    for i, (o, r) in enumerate(zip([o for o in R_('mesh') if len(o.data.materials) == 2], G('toon/caisse'))): a = 0.05 * sin(t * 1.5 + i * 2); z = -0.55 * t; pos(o, a * 2, 0, z); tour(o, 0, a); pos(r, 0, 0, z); tour(r, 0, a, 0.2 * t); [pos(c, 0, 0, z) for c in R_('tube')[i * 4:i * 4 + 4]]
def m_mystery(n, s, q):
    t = n * D + s; L = [o for o in R_('mesh')[-1:] + R_('box')[-1:] + R_('cyl')[-1:] + R_('ball')[-5:] + R_('tube')[-1:]]; z = 0.07 * sin(t * 1.7) + (0.0 if n else 0); [pos(o, 0.03 * sin(t * 1.1), 0.05 * sin(t * 2.1) + (0.35 * adouci(q) if n == 0 else 0), z) for o in L]; [lueur(o, vacille(t)) for o in R_('bulb')]
def m_drift(n, s, q):
    t = n * D + s; c = Vector((-13.5, 13.5, 0)); a = 0.5 * s - 0.55
    if 'monde' not in REC:
        w = bpy.data.objects.new('monde', None); S['sc'].collection.objects.link(w); w.location = c; bpy.context.view_layer.update(); garde = set(R_('auto')) | set(R_('smoke')) | {S['sc'].camera}
        for o in [o for o in bpy.data.objects if not o.parent and o not in garde and o.type != 'LIGHT' and o != w]: o.parent = w; o.matrix_parent_inverse = w.matrix_world.inverted()
        REC['monde'] = w
    REC['monde'].rotation_euler = (0, 0, -a)
    for i, r in enumerate(R_('auto')): pos(r, 0.12 * sin(t * 2 + i), 0.18 * sin(t * 1.4 + i * 2)); tour(r, 0, 0.02 * sin(t * 9 + i), 0.1 * sin(t * 1.9 + i))
    for i, o in enumerate(R_('smoke')): g = (t * 1.2 + i * 0.37) % 1; pos(o, -0.5 * g, 0.9 * g, 0.25 * g); taille(o, 0.7 + 0.6 * g)
def m_david(n, s, q):
    t = n * D + s; k = min(1, (s + (0 if n == 0 else 0.25)) / 1.15) if n != 2 else 1
    for i, L in enumerate(REC.get('des', [])): h = abs(cos(min(1, k * 1.05 - i * 0.05) * PI * 1.5)) * (1 - k) * 2.6; pos(L, (1 - k) * (2.4 + i), (1 - k) * -0.8, h); L.rotation_euler = ((1 - k) * 9, (1 - k) * (7 - i * 3), (1 - k) * 4)
    [pos(r, 0.45 * s, -0.52 * s * 0) for r in G('voiture-sport')]
def m_calcul(n, s, q):
    t = n * D + s
    for i, o in enumerate(R_('text')): pos(o, 0.05 * sin(t + i), 0, (0.14 if i > 7 else 0.05) * sin(t * 1.8 + i * 1.7)); tour(o, 0, 0, 0.28 * sin(t * 1.2 + i * 1.3))
    B = [o for o in R_('box')]; o = B[12]; a = -0.75 + t * TAU / 6; o.location = (sin(a) * 0.41, 2.85, 2.1 + cos(a) * 0.41); o.rotation_euler = (0, a, 0)
    k = max(0, 1 - abs(s - 0.9) * 6) if n == 1 else 0; b = R_('ball')[0]; pos(b, 0, 0, -0.17 * k); grains(0, 0, 0.35, (-6, 0, 0.3), (6, 7, 5), t, 0.035)
    if 'tete' not in REC:
        im = bpy.data.images.load(os.path.join(ROOT, 'calcul/img/tete.webp')); m = bpy.data.materials.new('tete'); m.use_nodes = True; T = m.node_tree; T.nodes.remove(T.nodes['Principled BSDF']); x = T.nodes.new('ShaderNodeTexImage'); x.image = im; e = T.nodes.new('ShaderNodeEmission'); tr = T.nodes.new('ShaderNodeBsdfTransparent'); mx = T.nodes.new('ShaderNodeMixShader'); L = T.links.new; L(x.outputs[0], e.inputs[0]); L(x.outputs[1], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); L(mx.outputs[0], T.nodes['Material Output'].inputs[0]); W, H = im.size; o = Z.mesh([(-W / H / 2, 0, 0), (W / H / 2, 0, 0), (W / H / 2, 0, 1), (-W / H / 2, 0, 1)], [(0, 1, 2, 3)], m, smooth=None); u = o.data.uv_layers.new(); [setattr(u.data[i], 'uv', c) for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]; REC['tete'] = o
    # la photo ne bouge que d'un bloc : elle entre par la droite, puis reste là
    o = REC['tete']; c = S['sc'].camera; e = 1 - adouci(min(1, s / 0.5)) if n == 0 else 0; h = (0.66, 0.0, 0.92)[n]; d = 1.2; f = c.data.lens / 36; w = d / f; o.hide_render = h == 0; o.matrix_world = c.matrix_world @ Matrix.Translation((w * ((0.24, 0, 0.0)[n] + e * 0.5), -w * 9 / 32 - 0.01, -d)) @ Matrix.Rotation(-PI / 2, 4, 'X') @ Matrix.Scale(w * 9 / 16 * h * (1 + 0.03 * q), 4)
def m_bastion(n, s, q):
    t = n * D + s; T = R_('tank')
    for i, r in enumerate(T): P0(r); z = r['r0'][2]; v = 0.5 * s - 0.4; pos(r, sin(z) * v, -cos(z) * v, 0.012 * sin(t * 21 + i)); tour(r, 0.015 * sin(t * 18 + i))
    on = (t * 3.3) % 1 < 0.45; [setattr(o, 'hide_render', not on if i % 2 else on) for i, o in enumerate(R_('tube')[:2])]
    for i, o in enumerate([o for o in R_('ball') if not o.parent and 0.5 < max(o.dimensions) < 0.7]): taille(o, 1 + 0.5 * sin(t * 20 + i) if (on if not i % 2 else not on) else 0.25)
    [taille(o, 1 + 0.3 * s) for o in R_('smoke')]
def m_outbreak(n, s, q):
    t = n * D + s
    for r in G('perso/'): P0(r); z = r['r0'][2]; pos(r, sin(z) * 0.7 * s, -cos(z) * 0.7 * s)
    b = R_('bulb'); lueur(b[0], 1.8 if (t * 2.6) % 1 < 0.5 else 0.05); lueur(b[1], 1.8 if (t * 2.6) % 1 >= 0.5 else 0.05); [lueur(o, 1.9 if (t * 5 + i * 0.5) % 1 < 0.22 else 0.9) for i, o in enumerate(R_('spot'))]; [tour(o, 0, 0, 0.1 * sin(t * 1.7 + i * 2)) for i, o in enumerate(R_('spot'))]
def m_filrouge(n, s, q):
    t = n * D + s; x = next(o for o in R_('text') if o.data.body.startswith('00')); x.data.body = f'00:0{7 - int(t)}'; on = t % 1 < 0.55; [setattr(o, 'hide_render', not on) for o in R_('ball')[-4:-2]]; lueur(R_('bulb')[0], 1.35 if on else 0.6)
    P = [o for o in R_('tube')[5:9]] + [R_('cyl')[-1]]; k = 0.35 * (1 - adouci(q)) if n == 0 else 0.02 * sin(t * 5); [pos(o, 0.5 * k, -k, 0.8 * k) for o in P]
def m_kart(n, s, q):
    t = n * D + s; X = lambda y: sin(max(0, y - 2) * 0.085) * 9; Zz = lambda y: 1.6 * sin(max(0, y - 4) * 0.13); v = 15 * t
    for i, o in enumerate([o for o in R_('cyl') if not o.parent]): P0(o); sg = -1 if i < 28 else 1; y = -6 + ((o['p0'][1] + 6 - v) % 56); o.location = (X(y) + sg * 4.35, y, Zz(y) + 0.2)
    C = [o for o in R_('box') if not o.parent]; Q = R_('text')
    for i, (b, x) in enumerate(zip(C, Q)): y = -5 + ((13.5 + i * 0.1 - v) % 30); dx = (1.0, -0.9, 2.9)[i % 3]; b.location = (X(y) + dx, y, Zz(y) + 1.3); b.rotation_euler = (0.5, 0.4, t * 3 + i); x.location = (X(y) + dx, y - 0.1, Zz(y) + 1.3)
    for i, r in enumerate(R_('kart_')): pos(r, 0.35 * sin(t * 1.6 + i * 2), 0.5 * sin(t * 1.1 + i * 2.2), 0.012 * sin(t * 30 + i)); tour(r, 0, 0.03 * sin(t * 3 + i), 0.12 * cos(t * 1.6 + i * 2)); 
    for o in bpy.data.objects:
        if 'roue' in o: P0(o); o.rotation_mode = 'XYZ'; o.rotation_euler = (o['r0'][0], o['roue'] * -v / 0.4, o['r0'][2])
    k = R_('kart_')[0].location - P0(R_('kart_')[0]); [pos(o, k.x + 0.04 * sin(t * 40 + i * 5), 0.25 * ((t * 7 + i * 0.37) % 1), 0.08 * ((t * 9 + i * 0.61) % 1)) for i, o in enumerate(R_('tube')) if not o.parent and i >= len(R_('tube')) - 34]
    if 'traits' not in REC: m = M('#ffffff', glow=5); REC['traits'] = [Z.box(0.018, 1.6, 0.018, m, (random.choice((-1, 1)) * random.uniform(4.6, 8), random.uniform(-4, 26), random.uniform(0.3, 5)), r=0.004) for _ in range(46)]
    for o in REC['traits']: p = P0(o); y = -5 + (p.y + 5 - v * 2) % 32; o.location = (p.x + X(y), y, p.z)
def m_golf(n, s, q):
    b = R_('balle')[0]; club = R_('groupe')[0]; t0 = 1.15 if n == 0 else -9; P0(club); piv = Vector((-0.1, 0.4, 4.9))
    if n == 0:   # le coup
        a = 1.15 * adouci(min(1, s / 0.75)) if s < 0.75 else 1.15 - 2.6 * min(1, (s - 0.75) / 0.42) ** 1.6 - 0.35 * max(0, s - 1.17); m = Matrix.Translation(piv) @ Matrix.Rotation(a, 4, Vector((0.35, 1, 0)).normalized()) @ Matrix.Translation(-piv); base = Matrix.Translation(P0(club) - Vector((1.35, 0.1, 0))) @ Matrix.Rotation(club['r0'][2], 4, 'Z') @ Matrix.Diagonal((*club['s0'], 1)); club.matrix_world = m @ base
        k = max(0, s - 1.0); pos(b, 3.1 * k * 1.5, 17 * k * 1.6, 9 * k - 5 * k * k); tour(b, -k * 14)
    elif n == 1: club.location.z = -50; pos(b, 0.5 + 2.55 * q, 3 + 12.6 * q, 0.6 + 7.6 * q * (1 - q) * 2 - 1.2 * q); tour(b, -t_(n, s) * 9)
    else:   # elle roule jusqu'au trou
        club.location.z = -50; k = 1 - (1 - min(1, q * 1.12)) ** 2; z = b['p0'][2]; o = Vector((2.55, 15.7)); a = Vector((0.4, 13.2)); p = a.lerp(o, k); H = REC['H']; b.location = (p.x, p.y, H(2.6, 16) + 0.24 - (0.5 * max(0, q - 0.89) / 0.1 if q > 0.89 else 0)); b.scale = (0.14,) * 3; tour(b, -k * 14)
    if n:   # le rocher du bord du trou cacherait la balle
        for r in G('rock_largeA'): r.scale = (0.001,) * 3
    for o in R_('mesh'):
        if len(o.data.vertices) == 24 and len(o.data.polygons) == 11:
            for i, v in enumerate(o.data.vertices): v.co.y = 16 + sin((i // 2) * 0.8 - t_(n, s) * 7) * 0.02 * (i // 2 + 1)
t_ = lambda n, s: n * D + s
def m_pokemon(n, s, q):
    t = t_(n, s); a, b = R_('voxels')[:2]; saut = abs(sin(t * 4.2)); pos(a, 0, 0, 0.16 * saut); taille(a, 1 + 0.03 * (1 - saut), None, 1 - 0.04 * (1 - saut)); pos(b, 0, 0, 0.12 + 0.12 * sin(t * 2.6)); tour(b, 0, 0.04 * sin(t * 1.7)); [tour(p, 0, 0.3 * sin(t * 3.2) * (1 if (t % 2) < 1.2 else 0.15)) for p in R_('pokeball')]
    on = (t * 7) % 1 < 0.7; [setattr(o, 'hide_render', not on) for o in R_('tube')]; [pos(o, 0, 0, 0.09 * sin(t * 60 + i * 7)) for i, o in enumerate(R_('tube'))]
    F = [o for o in R_('ball') if not o.parent][:26]
    for i, o in enumerate(F): g = (i / 25 + t * 1.9) % 1; o.location = (1.55 - g * 1.5, 1.4 + 0.05 * sin(i * 3), 2.0 - g * 0.15 + 0.09 * sin(t * 12 + i * 2)); o.scale = ((0.07 + 0.13 * sin(g * PI * 0.8)) / (0.07 + 0.13 * sin(i / 25 * PI * 0.8)),) * 3
    e = [o for o in R_('ball') if not o.parent][26]; taille(e, 1 + 0.35 * sin(t * 31)); [pos(o, 0, 0, 0.12 * abs(sin(t * 5 + i * 1.3))) for i, o in enumerate([o for o in R_('ball') if not o.parent][27:])]
def m_odyssee(n, s, q):
    t = t_(n, s); V = R_('voxels'); pos(V[0], 0, 0, 0.025 * abs(sin(t * 3))); pos(V[1], 0, 0, 0.14 * abs(sin(t * 4.5))); a = 0.5 * t; pos(V[2], -1.6 * s if n == 2 else 0.8 * sin(a), 0, 0.5 * sin(t * 1.6)); tour(V[2], 0, 0.09 * sin(t * 1.6 + 1)); [pos(o, 0.8 * t) for o in R_('smoke')]
def m_minigolf(n, s, q):
    t = t_(n, s); N = 230; f = lambda t: (Vector((-2.2 + t / 0.3 * 1.4, -4 + t / 0.3 * 7, 0)), Vector((0, 0, 1))) if t < 0.3 else (Vector((-0.8 + (t - 0.3) / 0.4 * 2.1, 3 + sin((t - 0.3) / 0.4 * TAU) * 1.75, 1.75 - cos((t - 0.3) / 0.4 * TAU) * 1.75)), Vector((0, -sin((t - 0.3) / 0.4 * TAU), cos((t - 0.3) / 0.4 * TAU)))) if t < 0.7 else (Vector((1.3 + (t - 0.7) / 0.3 * 1.5 + ((t - 0.7) / 0.3) ** 2 * 0.9, 3 + (t - 0.7) / 0.3 * 8, ((t - 0.7) / 0.3) ** 2 * 0.9)), Vector((0, 0, 1)))
    for i, (b, r) in enumerate(zip(R_('balle'), (0.3, 0.26, 0.26))): u = ((0.1, 0.42, 0.72)[i] + 0.3 * t * 0.55) % 0.96; p, h = f(u); P0(b); b.location = p + h * (r + 0.05); tour(b, -t * 9)
    if 'ailes' not in REC:
        g = R_('groupe')[0]; e = bpy.data.objects.new('ailes', None); S['sc'].collection.objects.link(e); e.parent = g; e.location = (0, -1.05, 2.75); REC['ailes'] = e
        for o in [o for o in g.children if abs(o.rotation_euler.y) > 0.1]: o.parent = e; o.matrix_parent_inverse = Matrix.Translation((0, 1.05, -2.75))
    REC['ailes'].rotation_euler = (0, t * 1.3, 0); grains(0, 0, 0.8, (-7, -1, -2), (7, 14, 5), t, 0.04)
def m_mollo(n, s, q):
    t = t_(n, s); L = R_('pantin')
    for i, r in enumerate(L):
        if i == 1: k = s / D; pos(r, (1.5 * k - 0.9 if n == 1 else 2.6 * k - 0.6), 0, 1.6 * k - 2.2 * k * k + 0.1); tour(r, 0.5 * s, 2.4 * s, 0.6 * s)
        else: w = 0.09 if i else 0.06; tour(r, w * sin(t * 4 + i * 2), w * sin(t * 5.3 + i), 0.12 * sin(t * 2 + i)); pos(r, 0, 0, 0.09 * abs(sin(t * 5 + i)) if i > 2 else 0)
    for o in [o for o in R_('tube')[-9:-1] + R_('mesh')[-7:]]: pos(o, (1.5 * s / D - 0.9 if n == 1 else 2.6 * s / D - 0.6), 0, 0.3 * s)
def m_synapse(n, s, q):
    t = t_(n, s); [tour(o, 0, 0, 0.3 * t if i == 0 else 0) for i, o in enumerate(R_('ring'))]
    for o in R_('ring'): tour(o, 0.1 * sin(t * 0.8), 0.1 * cos(t * 0.7))
    B = [o for o in bpy.data.objects if o.name.startswith('c') and o.type == 'MESH' and len(o.data.vertices) > 1e5]
    for o in B: taille(o, 1 + 0.025 * sin(t * 6)); tour(o, 0, 0, 0.12 * sin(t * 0.9))
    for i, (o, a) in enumerate(zip(R_('ball')[:4], (0.5, 2.4, 3.7, 5.5))): p = Matrix.Rotation(1.35, 3, 'X') @ Vector((cos(a + t * 1.7) * 1.98, sin(a + t * 1.7) * 1.98, 0)); o.location = (p.x, 1.6 + p.y, 1.75 + p.z)
    for i, o in enumerate(R_('ball')[4:]): taille(o, 1 + 0.6 * max(0, sin(t * 5 + i * 1.9)))
def m_crue(n, s, q):
    t = t_(n, s); X = lambda y: 2.0 * sin(y * 0.16 + 0.35) + 0.3
    for i, r in enumerate(R_('goutte')): p = P0(r); y = p.y - 0.75 * s; dx = p.x - X(p.y); r.location = (X(y) + dx, y, p.z + 0.12 * abs(sin(t * 5 + i))); k = sin(t * 10 + i * 2) * 0.06; taille(r, 1 - k, None, 1 + k); tour(r, 0, 0.08 * sin(t * 4 + i))
    K = [o for o in R_('ball') if not o.parent]; [P0(o) for o in K]; [pos(o, 0.15 * sin(t * 1.5), -0.35 * s, 0.12 * sin(t * 2)) for o in K if P0(o).y > 10 and P0(o).z > 0.8]
    for i, o in enumerate(R_('tube')[:6]): pos(o, 0.15 * sin(t * 1.5 + i), -0.35 * s, 0.25 * sin(t * 2.4 + i * 1.3)); tour(o, 0, 0.03 * sin(t * 2 + i))
    B = [o for o in K if max(o.dimensions) < 0.32 and abs(P0(o).z - 1.55) < 0.12]; T = R_('tube')[6:8]
    for i, (o, a, b) in enumerate(zip(B, ((-2.1, 1.6, 2.9), (3.05, 1.15, 2.9)), ((-0.7, 1.0, 1.0), (1.4, 0.7, 0.9)))): k = (t * 1.7 + i * 0.5) % 1; o.location = Vector(a).lerp(Vector(b), k) + Vector((0, 0, sin(k * PI) * 0.5)); T[i].hide_render = k > 0.35
    for i, o in enumerate(o for o in K if P0(o).z < 0.4): p = P0(o); y = -3 + (p.y + 3 - 0.9 * t) % 29; o.location = (p.x - X(p.y) + X(y), y, 0.13 + y * 0.006)
MV = {k[2:]: v for k, v in list(globals().items()) if k.startswith('m_') and callable(v)}

# ------------------------------------------------------------------ caméras
PLANS = {
    'fief': [((-2.6, -2.4, 1.0), (-1.9, -2.1, 1.1), (-0.8, 0.4, 1.25), (-0.7, 0.4, 1.3), 38), ((2.6, -2.0, 0.7), (1.7, -2.5, 0.8), (0.4, 1.2, 1.3), (0.1, 1.2, 1.4), 32)],
    'cordon': [((-3.6, -2.4, 1.5), (-2.4, -2.6, 1.5), (0.2, 2.4, 1.7), (0.6, 2.4, 1.7), 30), ((1.7, 1.2, 3.5), (0.7, 0.9, 3.5), (-0.4, 5.0, 2.4), (-0.2, 5.0, 2.4), 26)],
    'convoy': [((-1.9, -5.2, 0.6), (-1.6, -4.8, 0.7), (0.6, 1, 1.9), (0.7, 0.6, 1.8), 26), ((-5.6, -4.4, 1.6), (-5.0, -4.6, 1.5), (-1.6, 1.5, 1.6), (-1.4, 1.2, 1.5), 34)],
    'dogfight': [((4.6, -8.4, 1.8), (3.0, -8.8, 1.4), (0.4, 0, -0.2), (0.4, 0, -0.1), 38), ((-5.2, -8.2, -1.6), (-3.8, -8.8, -1.2), (0.6, 2, 0.4), (0.6, 2, 0.4), 32)],
    'backrooms': [((-0.9, 3.8, 1.5), (-0.9, 5.4, 1.5), (0.2, 14, 1.5), (0, 14, 1.5), 34), ((0.2, 6.5, 1.55), (0.1, 7.4, 1.6), (-0.4, 16, 1.6), (-0.5, 14, 1.7), 46)],
    'sitenoir': [((0.1, 2.2, 1.2), (0.1, 3.0, 1.2), (0.2, 9, 1.7), (0.2, 8, 1.9), 40), ((-0.9, 3.3, 1.35), (-0.3, 6.6, 1.2), (0.1, 0, 1.25), (0.05, 3.6, 1.2), 24)],
    'royale': [((2.2, -3.6, 0.8), (1.6, -4.4, 0.8), (-0.2, 0.0, 1.3), (0, -0.8, 1.3), 34), ((-2.4, -2.2, 1.0), (-1.6, -2.2, 1.0), (0.6, 8, 4.4), (0.8, 8, 3.8), 26)],
    'mystery': [((-1.7, 0.2, 1.6), (-1.2, 0.0, 1.6), (0.2, 3.6, 1.45), (0.6, 3.6, 1.45), 40), ((1.6, -3.4, 1.0), (1.0, -3.6, 1.1), (0.1, -1.6, 1.3), (0.1, -1.5, 1.35), 40)],
    'drift': [((-2.6, -4.0, 0.7), (-2.0, -4.4, 0.7), (0.5, 0.6, 0.9), (0.5, 0.6, 0.9), 30), ((6.2, -4.6, 3.0), (5.2, -5.4, 2.5), (-0.5, 2.4, 0.5), (-0.3, 2.4, 0.6), 30)],
    'david': [((2.2, -3.2, 1.4), (1.3, -3.4, 1.5), (-0.1, 0.4, 0.4), (-0.2, 0.4, 0.4), 40), ((-4.6, -2.6, 1.2), (-3.2, -2.8, 1.5), (-0.4, 1.4, 0.3), (0.3, 1.4, 0.3), 32)],
    'calcul': [((-2.2, -3.4, 1.5), (-1.4, -3.6, 1.7), (0, 1.2, 1.4), (0, 1.2, 1.5), 34), ((0.6, -7.4, 2.4), (-0.4, -7.2, 2.4), (0, 2, 2.5), (0, 2, 2.5), 40)],
    'bastion': [((-3.4, -2.6, 1.2), (-2.6, -2.9, 1.3), (-0.4, 2.0, 1.3), (-0.2, 2.0, 1.4), 32), ((6.4, -5.0, 1.4), (5.6, -5.4, 1.5), (1.6, 3.2, 2.0), (1.2, 3.2, 2.1), 30)],
    'outbreak': [((-2.7, -1.6, 1.3), (-2.0, -1.9, 1.4), (0.6, 4, 1.4), (0.9, 4, 1.4), 28), ((0.1, 1.0, 1.3), (0.1, 1.5, 1.4), (0, 6, 1.45), (0.1, 6, 1.45), 32)],
    'filrouge': [((0.6, -0.9, 1.9), (0.9, -0.6, 1.8), (1.0, 1.6, 1.15), (1.1, 1.6, 1.15), 34), ((-2.6, -1.4, 2.5), (-1.8, -1.6, 2.5), (-0.5, 0.6, 1.25), (-0.4, 0.6, 1.3), 40)],
    'kart': [((-2.9, -2.6, 0.55), (-2.4, -3.1, 0.7), (-0.4, 1.0, 0.8), (-0.3, 1.0, 0.8), 28), ((2.6, -3.4, 2.4), (1.8, -4.0, 2.0), (-0.2, 3.5, 0.7), (0, 3.5, 0.8), 30)],
    'golf': [((-3.2, 0.2, 2.0), (-0.6, 9.4, 3.4), (0.6, 6, 2.2), (2.8, 17, 1.2), 30), ((0.6, 10.6, 1.3), (0.9, 11.0, 1.2), (1.6, 15, 0.4), (2.2, 15.8, 0.4), 40)],
    'pokemon': [((-0.9, -2.2, 1.7), (-1.3, -2.0, 1.7), (-2.2, 1.6, 1.6), (-2.0, 1.6, 1.6), 34), ((0.6, -2.4, 1.5), (1.0, -2.0, 1.7), (2.1, 1.8, 1.9), (2.0, 1.8, 2.0), 32)],
    'odyssee': [((-3.4, -2.6, 0.9), (-2.8, -2.9, 0.95), (-1.0, 0.6, 0.95), (-0.9, 0.6, 1.0), 34), ((3.0, 4.6, 2.6), (3.6, 4.0, 2.8), (6.6, 17, 3.6), (6.0, 17, 3.7), 30)],
    'minigolf': [((-3.4, -3.4, 2.0), (-2.8, -2.6, 2.1), (0.3, 3.4, 1.9), (0.5, 3.4, 1.9), 32), ((4.6, 5.4, 3.0), (3.4, 5.6, 2.8), (3.4, 12, 1.2), (2.6, 11, 1.2), 28)],
    'mollo': [((2.2, -5.6, 1.7), (3.0, -6.0, 1.7), (2.0, 0.8, 2.1), (2.9, 0.8, 1.7), 34), ((-4.6, -3.0, 1.4), (-3.8, -3.2, 1.5), (-2.2, 0.8, 1.6), (-1.8, 0.8, 1.6), 34)],
    'synapse': [((-3.4, -3.0, 2.2), (-2.4, -3.6, 2.1), (0, 1.6, 1.8), (0, 1.6, 1.8), 36), ((2.6, -2.4, 1.2), (3.2, -1.8, 1.3), (0, 1.6, 1.8), (0, 1.6, 1.8), 34)],
    'crue': [((-1.0, -2.9, 0.9), (-0.7, -3.4, 1.0), (1.2, 2.0, 0.9), (1.0, 1.0, 0.9), 34), ((1.2, 3.4, 1.7), (1.3, 4.6, 1.8), (2.0, 12, 2.0), (2.0, 12, 2.1), 28)],
}
def camera(jeu, n, s, q):
    c = S['sc'].camera
    if 'cam' not in REC: REC['cam'] = (c.location.copy(), c.matrix_world.to_quaternion() @ Vector((0, 0, -1)), c.data.lens, c.rotation_euler.to_quaternion())
    p, d, lens, rq = REC['cam']; t = n * D + s; main = Vector((sin(t * 1.9), 0, cos(t * 2.3))) * 0.012
    if n == 0:   # le plan de l'affiche, qui s'approche en glissant
        e = c.data.dof.focus_distance if c.data.dof.use_dof else 9; k = Vector(p) + d * e * 0.12 * q + Vector((0.32 * (q - 0.5) * e / 7, 0, 0)); v = (Vector(p) + d * e * 1.3 - k).normalized(); c.data.lens = lens
        if c.data.dof.use_dof: c.data.dof.aperture_fstop = max(c.data.dof.aperture_fstop, 4)
        if jeu in ('backrooms', 'sitenoir'): k += Vector((0.03 * sin(t * 6), (1.15 if jeu == 'backrooms' else 1.6) * s - e * 0.1 * q, 0.03 * abs(sin(t * 6)))); v = d.normalized()
    else: a, b, x, y, f = PLANS[jeu][n - 1]; k = Vector(a).lerp(Vector(b), q); x = Vector(x).lerp(Vector(y), q); v = (x - k).normalized(); c.data.lens = f; c.data.dof.focus_distance = (x - k).length; c.data.dof.aperture_fstop = 5.6
    c.location = k + main; c.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler(); bpy.context.view_layer.update()

# Eevee (temps réel, 0,7 s par image) pour presque tous ; Cycles là où la lumière rebondit partout (image plus petite, moins d'images : 4 s chacune)
CYCLES = {'backrooms', 'odyssee'}
def filmer(jeu, dos, essai=False, part=(0, 1)):
    global FPS
    lent = jeu in CYCLES; FPS = 20 if lent else 24; REC.clear(); reset(); sc = S['sc']; sc.render.fps = FPS
    if jeu == 'david':   # un dé et ses points tournent ensemble
        def d(at, *a, **k): n0 = set(bpy.data.objects); o = _de(at, *a, **k); r = bpy.data.objects.new('de', None); S['sc'].collection.objects.link(r); r.location = at; bpy.context.view_layer.update(); L = [x for x in bpy.data.objects if x not in n0 and x != r]; [(setattr(x, 'parent', r), setattr(x, 'matrix_parent_inverse', r.matrix_world.inverted())) for x in L]; REC.setdefault('des', []).append(r); return o
        A.de = d
    getattr(A, jeu)(); REC['H'] = lambda x, y: 0.5 * sin(x * 0.16 + 1) + 0.6 * sin(y * 0.11) * min(1, max(0, y) / 10) - 0.42 - (1.5 * max(0, 1 - math.hypot((x - 9) / 8.5, (y - 23) / 7) ** 2))
    ex = A.EXPO.get(jeu, {}).get('expo', 0) + {'fief': 1.1}.get(jeu, 0); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = ex; sc.render.resolution_x, sc.render.resolution_y = (800, 450) if lent else (960, 540); sc.render.image_settings.file_format = 'PNG'
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 20; sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.06; sc.cycles.max_bounces = 5; sc.cycles.volume_step_rate = 4; sc.cycles.volume_max_steps = 128; sc.cycles.volume_bounces = 0; sc.cycles.sample_clamp_indirect = 4; sc.render.use_persistent_data = True; sc.cycles.seed = 3
    if not lent: sc.render.engine = 'BLENDER_EEVEE'; e = sc.eevee; e.taa_render_samples = 24; e.use_raytracing = True; e.ray_tracing_method = 'SCREEN'; e.use_shadows = True
    if not lent:   # Eevee : le verre devient simplement transparent
        for m in bpy.data.materials:
            w = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            if w and w.inputs['Transmission Weight'].default_value > 0.5: w.inputs['Transmission Weight'].default_value = 0; w.inputs['Alpha'].default_value = 0.3
    per = int(D * FPS); os.makedirs(os.path.join(dos, jeu), exist_ok=True); F = range(per * NB) if not essai else [n * per + k for n in range(NB) for k in (4, 34)]
    if essai: sc.render.resolution_percentage = 50
    for f in F:
        out = os.path.join(dos, jeu, f'{f + 1:04d}.png')
        if f % part[1] != part[0] or (os.path.exists(out) and not essai): continue
        n = f // per; s = (f % per) / FPS; q = s / D; sc.frame_set(f + 1); camera(jeu, n, s, q); MV[jeu](n, s, q); sc.render.filepath = out; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; dos = a.pop(0); essai = 'essai' in a; part = next((tuple(int(v) for v in x.split('/')) for x in a if '/' in x), (0, 1))
    for n in [n for n in a if n != 'essai' and '/' not in n]:
        try: import time; t = time.time(); filmer(n, dos, essai, part); print('##', n, 'OK', round(time.time() - t), 's', flush=True)
        except Exception: traceback.print_exc(); print('##', n, 'KO', flush=True)
