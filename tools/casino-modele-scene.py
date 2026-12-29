"""Modèles du défilé : personnages adultes créés avec MPFB / MakeHuman (éléments CC0), habillés, posés sur le squelette de femmes.glb.
d01 : haut à manches courtes, mini-jupe, sandales, carré bouclé brun (tenues noire, bleue, blanche) ; d02 : haut sans manches, short, bottes, cheveux blonds (rouge, dorée, verte).
  blender -b -P tools/casino-modele-scene.py -- <d01|d02> <dossier des éléments MakeHuman> [image d'aperçu .png]   (MPFB installé dans ce Blender)
      -> casino/models/gens/<code>.glb : <code> (de près) et <code>_loin
  python tools/casino-modele-scene.py textures <d01|d02> <dossier des éléments MakeHuman>                          (Pillow, numpy)
      -> <code>.webp, <code>_hd.webp, <code>_relief.webp
Sous les vêtements il n'y a rien : ni maillage, ni image de peau.
Atlas (u, v de Blender) : peau 0-0,5 ; cheveux 0,5-0,75 ; à droite tissu, chaussures, yeux, cils, sourcils."""
import os, sys

GENS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'casino', 'models', 'gens')
WAVES = 3.4  # ondulations d'une mèche, de la racine à la pointe
CELL = {'peau': (0, 0.5, 0, 1), 'cheveux': (0.5, 0.75, 0.5, 1), 'boucles': (0.5, 0.75, 0, 0.5), 'tissu': (0.76, 0.99, 0.02, 0.6), 'chaussure': (0.76, 0.87, 0.64, 0.72), 'galon': (0.89, 0.98, 0.65, 0.71), 'oeil': (0.76, 0.87, 0.86, 0.97), 'cils': (0.88, 0.99, 0.86, 0.97), 'sourcils': (0.88, 0.99, 0.74, 0.85)}
BROW = 'eyebrows/eyebrow001'
FACE = {'chin-width-decr': 0.85, 'chin-height-decr': 0.45, 'chin-prominent-decr': 0.35, 'chin-bones-decr': 0.8, 'head-oval': 0.6, 'eye-scale-incr': 0.6, 'eye-height2-incr': 0.3, 'eye-bag-decr': 0.8, 'mouth-upperlip-volume-incr': 0.75, 'mouth-lowerlip-volume-incr': 0.7, 'mouth-angles-up': 0.55,
        'nose-scale-horiz-decr': 0.5, 'nose-point-width-decr': 0.5, 'nose-hump-decr': 0.6, 'nose-width2-decr': 0.5, 'nose-point-up': 0.25, 'cheek-bones-incr': 0.4, 'cheek-volume-incr': 0.25, 'forehead-nubian-decr': 0.2, 'eyebrows-trans-up': 0.45, 'eyebrows-angle-up': 0.5}
BODY = {'torso/measure-waist-circ-decr': 0.45, 'torso/torso-vshape-decr': 0.35, 'hip/hip-scale-horiz-incr': 0.3, 'neck/neck-scale-horiz-decr': 0.45, 'neck/neck-scale-depth-decr': 0.35,  # taille marquée, cou fin, épaules et bras moins carrés
        **{f'arms/{q}-{n}': x for q in 'lr' for n, x in (('upperarm-shoulder-muscle-decr', 0.8), ('upperarm-muscle-decr', 0.5), ('upperarm-fat-decr', 0.4), ('lowerarm-muscle-decr', 0.4))}}
WHO = {
    'd01': dict(skin='skins/callharvey3d_midtoned_female/harvey_midtoned_female_diffuse.png', hair='hair/afro01/afro01', photo='hair/afro01/afro_diffuse.png', eye='brown_eye.png', race=(0.5, 0.5), face={**FACE, 'eyebrows-angle-up': 1.0, 'eyebrows-trans-up': 0.6}, curly=True, lips=(158, 62, 66), lid=(0.16, 0.22, 0.24), sleeve=0.42, neck=(0.084, 0.08), shorts=False),
    'd02': dict(skin='skins/young_caucasian_female/young_lightskinned_female_diffuse.png', hair='hair/long01/long01', photo='hair/long01/long01_diffuse.png', eye='bluegreen_eye.png', race=(1.0, 0.0), face={**FACE, 'head-oval': 0.7, 'mouth-upperlip-volume-incr': 0.6, 'mouth-lowerlip-volume-incr': 0.55, 'nose-scale-vert-decr': 0.2}, curly=False, lips=(196, 74, 84), lid=(0.24, 0.34, 0.36), sleeve=0.03, neck=(0.112, 0.105), shorts=True),
}

# tenues entièrement cousues (aucune peau peinte sur le tissu) : sans manches, encolure dégagée, coutures et galons en relief
WHO['d03'] = {**WHO['d01'], 'sleeve': 0.03, 'neck': (0.11, 0.122), 'sewn': True}
WHO['d04'] = {**WHO['d02'], 'sleeve': 0.03, 'neck': (0.11, 0.122), 'sewn': True}


def textures(code, src):
    me = WHO[code]
    from PIL import Image, ImageDraw, ImageFilter
    import glob, math
    import numpy as np
    W, H = 2048, 2048
    sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0)); rough = np.full((H, W), 0.8, np.float32); grey = np.zeros((H, W), np.float32)
    def put(cell, im):
        u0, u1, v0, v1 = CELL[cell]; x0, x1, y0, y1 = round(u0 * W), round(u1 * W), round((1 - v1) * H), round((1 - v0) * H)
        im = im.convert('RGBA').resize((x1 - x0, y1 - y0), Image.LANCZOS); sheet.paste(im, (x0, y0)); return (slice(y0, y1), slice(x0, x1)), im
    # peau : tout ce que les vêtements couvrent est remplacé par une teinte unie (masque écrit par la fabrication du modèle)
    im = Image.open(os.path.join(src, me['skin'])).convert('RGB'); mask = Image.open(os.path.join(src, f'peau_visible_{code}.png')).convert('L').resize(im.size)
    a = np.asarray(im, np.float32); m = np.asarray(mask) > 127
    if not me['curly']:  # genoux de la photo trop rouges : ramenés vers la teinte de la cuisse
        h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; leg = m & (y > h * 0.545) & (y < h * 0.79) & (x < w * 0.66); q = a[leg]; aim = np.median(a[m & (y > h * 0.34) & (y < h * 0.5) & (x > w * 0.16) & (x < w * 0.6)], 0); l = q.mean(1, keepdims=True); l2 = np.maximum(l, np.median(l) - 6 + (l - np.median(l)) * 0.35); a[leg] = q * 0.2 + 0.8 * aim / aim.mean() * l2
    # maquillage léger : lèvres, joues, contour des yeux (sur l'image, le visage est couché : le front est à gauche)
    h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; x, y = x / w, y / h; spot = lambda cx, cy, rx, ry: np.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)[..., None]
    red = a[..., 0] - a[..., 1]; near = ((x - 0.909) / 0.02) ** 2 + ((y - 0.517) / 0.032) ** 2 < 1; edge = np.median(red[(((x - 0.909) / 0.03) ** 2 + ((y - 0.517) / 0.045) ** 2 < 1) & ~near])
    lip = np.clip((red - edge - 6) / 14, 0, 1) * near; lip = np.asarray(Image.fromarray((lip * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5)), np.float32)[..., None] / 255
    l = a.mean(2, keepdims=True); a = a * (1 - 0.6 * lip) + 0.6 * lip * np.array(me['lips'], np.float32) * (l / max(1, np.median(l[lip[..., 0] > 0.5])))
    for e in (0.480, 0.553):
        a *= 1 - spot(0.829, e, 0.009, 0.019) * np.array(me['lid']); a *= 1 - 0.35 * spot(0.838, e, 0.006, 0.019) * (a.mean(2, keepdims=True) < 150)
    for e in (0.437, 0.597):
        a *= 1 - spot(0.873, e, 0.026, 0.032) * np.array([0.0, 0.11, 0.09])
    flat = a[m].mean(0); a[~m] = flat; s, im = put('peau', Image.fromarray(a.astype(np.uint8)))
    p = np.asarray(im.convert('RGB'), np.float32) / 255; lum = p.mean(2); warm = (p[..., 0] - p[..., 2]) / np.maximum(p.max(2), 1e-3)
    rough[s] = np.where((lum < 0.16) | (warm < 0.2), 0.66, 0.5); on = np.asarray(mask.resize(im.size)) > 127; blur = lambda x: np.asarray(Image.fromarray((x * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255; g = blur(lum * on) / np.maximum(blur(on.astype(np.float32)), 0.02)
    grey[s] = np.where(on, np.clip(lum - g, -0.05, 0.05) * 2.4, 0)  # le grain de la photo donne un léger relief
    q = np.asarray(Image.open(os.path.join(src, me['photo'])).convert('RGBA'), np.float32).copy(); l = q[..., :3].mean(2, keepdims=True); 
    if me['curly']:
        q[..., :3] *= np.minimum(1, 46 / np.maximum(l, 1))  # sans les mèches blanches
    else:  # blond : la lumière de la photo, d'autres couleurs
        on = q[..., 3] > 120; lo, hi = np.percentile(l[on], (4, 97)); k = np.clip((l - lo) / (hi - lo), 0, 1); q[..., :3] = np.array([92, 66, 38]) * (1 - k) + np.array([228, 194, 142]) * k
    if me['curly']:  # la calotte, presque noire, prend le brun des mèches qui la couvrent
        q[..., :3] = np.clip(q[..., :3].mean(2, keepdims=True) * np.array([1.25, 0.88, 0.67]) + np.array([24, 17, 13]), 0, 255)
    s, im = put('cheveux', Image.fromarray(q.astype(np.uint8))); rough[s] = 0.6; grey[s] = np.asarray(im.convert('L'), np.float32) / 255 * 3
    # boucles : quatre mèches ondulées, dépliées (en travers : le tour de la mèche, claire au milieu ; en long : de la racine à la pointe effilée)
    r = np.random.default_rng(3); w, h = 256, 2048; cols = []
    for k in range(4):
        x, y = np.meshgrid(np.arange(w) / w, np.arange(h) / h); out = np.sin((x - 0.5) * np.pi); fine = np.zeros((h, w)); drift = (6 * np.sin(y * 9 + k)).astype(int)
        for size, amp in ((1, 0.5), (3, 0.3), (9, 0.35)):  # des brins fins, réunis en petites mèches
            q = np.repeat(r.normal(0, 1, w // size + 2), size)[:w]; fine += amp * q[(np.arange(w)[None] + drift) % w]
        wave = 0.5 + 0.5 * np.cos(y * WAVES * 2 * np.pi + k * np.pi / 2); lit = (0.34 + 0.66 * np.cos((x - 0.5) * np.pi) ** 1.4) * (0.68 + 0.5 * wave) * (1 + 0.2 * fine) * (0.6 + 0.4 * np.minimum(1, y * 5))
        rgb = np.clip(np.stack([72 * lit + 7, 50 * lit + 5, 38 * lit + 4], 2), 0, 255); end = np.repeat(r.uniform(0.84, 1.0, w // 4), 4); cols.append(np.dstack([rgb, np.where(y < end[None], 255, 0)]))
    big = Image.fromarray(np.hstack(cols).astype(np.uint8), 'RGBA')
    s, im = put('boucles', big); rough[s] = 0.62; grey[s] = np.asarray(im.convert('L'), np.float32) / 255 * 3
    # tissu : piqué blanc cassé
    u0, u1, v0, v1 = CELL['tissu']; w, h = round(u1 * W) - round(u0 * W), round((1 - v0) * H) - round((1 - v1) * H); y, x = np.mgrid[0:h, 0:w]; r = np.random.default_rng(5)
    weave = 0.5 + 0.25 * np.sin(x * np.pi / 2) * np.sin(y * np.pi / 2) + 0.25 * r.random((h, w))
    s, _ = put('tissu', Image.fromarray((np.stack([0.83 + 0.07 * weave, 0.8 + 0.07 * weave, 0.74 + 0.07 * weave], 2) * 255).astype(np.uint8))); rough[s] = 0.7; grey[s] = weave
    s, _ = put('chaussure', Image.new('RGB', (8, 8), (214, 205, 190))); rough[s] = 0.34
    if me.get('sewn'):  # galon torsadé
        y, x = np.mgrid[0:64, 0:256]; t = 0.5 + 0.5 * np.sin((x + y * 2) * 0.2); s, _ = put('galon', Image.fromarray((np.stack([t] * 3, 2) * 60 + 190).astype(np.uint8))); rough[s] = 0.3
    s, _ = put('oeil', Image.open(os.path.join(src, 'eyes/materials', me['eye']))); rough[s] = 0.1
    s, _ = put('cils', Image.open(os.path.join(src, 'eyelashes/eyelashes01/eyelashes01.png'))); brow = np.asarray(Image.open(glob.glob(os.path.join(src, BROW, '*.png'))[0]).convert('RGBA'), np.float32).copy()
    brow[..., :3] = brow[..., :3] * 0.5 + np.array([54, 38, 30] if me['curly'] else [112, 84, 56])  # noir pur : regard trop dur
    s, _ = put('sourcils', Image.fromarray(np.clip(brow, 0, 255).astype(np.uint8)))
    # sous les pixels transparents, la couleur moyenne de la mèche : pas de liseré noir
    A = np.array(sheet)
    for c in ('cheveux', 'boucles', 'cils', 'sourcils'):
        u0, u1, v0, v1 = CELL[c]; q = A[round((1 - v1) * H):round((1 - v0) * H), round(u0 * W):round(u1 * W)]; on = q[..., 3] > 120
        if on.any():
            q[~on, :3] = q[on, :3].mean(0)
    sheet = Image.fromarray(A); sheet.save(os.path.join(GENS, f'{code}_hd.webp'), quality=84, method=6, exact=True)
    sheet.resize((W, H // 2), Image.LANCZOS).save(os.path.join(GENS, f'{code}.webp'), quality=82, method=6, exact=True)
    dy, dx = np.gradient(grey); out = np.stack([0.5 - np.clip(dx, -0.4, 0.4), 0.5 + np.clip(dy, -0.4, 0.4), rough], 2)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).resize((W, H // 2), Image.BOX).save(os.path.join(GENS, f'{code}_relief.webp'), quality=88, method=6)


def modele(code, src, view=None):
    who = WHO[code]
    import bpy, bmesh, math
    import numpy as np
    from mathutils import Matrix, Vector
    from mathutils.bvhtree import BVHTree
    from bl_ext.user_default.mpfb.services.humanservice import HumanService as Hu
    from bl_ext.user_default.mpfb.services.targetservice import TargetService as Ta
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    base = Hu.create_human(macro_detail_dict=dict(gender=0.0, age=0.5, muscle=0.5, weight=0.42, proportions=0.75, height=0.6, cupsize=0.42, firmness=0.6, race=dict(asian=0.0, caucasian=who['race'][0], african=who['race'][1])), feet_on_ground=True, scale=0.1)
    for f, w in who['face'].items():  # traits du visage
        for q in ([f'eyes/l-{f}', f'eyes/r-{f}'] if f.startswith('eye-') else [f'cheek/l-{f}', f'cheek/r-{f}'] if f.startswith('cheek') else [f.split('-')[0] + '/' + f]):
            Ta.load_target(base, Ta.target_full_path(os.path.basename(q)), weight=w)
    for q, w in BODY.items():
        Ta.load_target(base, Ta.target_full_path(os.path.basename(q)), weight=w)
    rig = Hu.add_builtin_rig(base, 'game_engine'); parts = {}
    for name, f, kind in (('cheveux', who['hair'] + '.mhclo', 'Hair'), ('oeil', 'eyes/low-poly/low-poly.mhclo', 'Eyes'), ('cils', 'eyelashes/eyelashes01/eyelashes01.mhclo', 'Eyelashes'), ('sourcils', BROW + '/' + os.path.basename(BROW) + '.mhclo', 'Eyebrows')):
        parts[name] = Hu.add_mhclo_asset(os.path.join(src, f), base, asset_type=kind, subdiv_levels=0)
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(GENS, 'femmes.glb')); news = [o for o in bpy.data.objects if o not in before]
    bip = next(o for o in news if o.type == 'ARMATURE')
    S = {b.name: np.array(rig.matrix_world @ b.head_local) for b in rig.data.bones}; T = {b.name: np.array(bip.matrix_world @ b.head_local) for b in bip.data.bones}
    # ---- de la pose de MakeHuman à celle du squelette du jeu
    def hom(R, a, b):
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = np.array(b) - R @ np.array(a); return M
    def limb(a, b, ta, tb):
        d, e = b - a, tb - ta; q = np.array(Vector(d).rotation_difference(Vector(e)).to_matrix()); n = d / np.linalg.norm(d)
        return hom(q @ (np.eye(3) + (np.linalg.norm(e) / np.linalg.norm(d) - 1) * np.outer(n, n)), a, ta)
    A = {}
    for s, t in (('l', 'L'), ('r', 'R')):
        A['upperarm_' + s] = limb(S['upperarm_' + s], S['lowerarm_' + s], T[t + '_UpperArm'], T[t + '_Forearm']); A['lowerarm_' + s] = limb(S['lowerarm_' + s], S['hand_' + s], T[t + '_Forearm'], T[t + '_Hand'])
        A['thigh_' + s] = limb(S['thigh_' + s], S['calf_' + s], T[t + '_Thigh'], T[t + '_Calf']); A['calf_' + s] = limb(S['calf_' + s], S['foot_' + s], T[t + '_Calf'], T[t + '_Foot'])
        d = S['middle_01_' + s] - S['hand_' + s]; e = np.array([0.047 * (1 if s == 'l' else -1), -0.039, -0.094])
        A['hand_' + s] = hom(np.array(Vector(d).rotation_difference(Vector(e)).to_matrix()), S['hand_' + s], T[t + '_Hand'])
        for n in S:
            if n.endswith('_' + s) and n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb'):
                A[n] = A['hand_' + s]
        tip = S['thumb_03_' + s]; wide = Vector(S['pinky_01_' + s] - S['index_01_' + s]).normalized(); ax = wide if np.array(wide.cross(Vector(d).normalized())) @ (tip - S['index_01_' + s]) > 0 else -wide
        for fi, more in (('index', 0.8), ('middle', 1), ('ring', 1.1), ('pinky', 1.2)):
            M = np.eye(4)
            for j, deg in ((1, 16), (2, 28), (3, 18)):
                o = S[f'{fi}_0{j}_{s}']; M = M @ hom(np.array(Matrix.Rotation(math.radians(deg * more), 3, ax)), o, o); A[f'{fi}_0{j}_{s}'] = A['hand_' + s] @ M
        o = S['thumb_01_' + s]; a0 = Vector(S['thumb_03_' + s] - o).normalized(); a1 = Vector(S['index_02_' + s] - o).normalized(); M = hom(np.array(Matrix.Rotation(math.radians(20), 3, a0.cross(a1))), o, o)
        for j in (1, 2, 3):
            A[f'thumb_0{j}_{s}'] = A['hand_' + s] @ M
        A['foot_' + s] = hom(np.array(Matrix.Rotation(math.radians(13), 3, 'X')), S['foot_' + s], T[t + '_Foot'])
        ball = (A['foot_' + s] @ np.append(S['ball_' + s], 1))[:3]; A['ball_' + s] = hom(np.eye(3), S['ball_' + s], ball)
    to = {'pelvis': 'Pelvis', 'neck_01': 'Neck', 'head': 'Head'}
    for s, t in (('l', 'L'), ('r', 'R')):
        to.update({'clavicle_' + s: t + '_Clavicle', 'upperarm_' + s: t + '_UpperArm', 'lowerarm_' + s: t + '_Forearm', 'hand_' + s: t + '_Hand', 'thigh_' + s: t + '_Thigh', 'calf_' + s: t + '_Calf', 'foot_' + s: t + '_Foot', 'ball_' + s: t + '_Foot'})
        to.update({n: t + '_Hand' for n in S if n.endswith('_' + s) and n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb')})
    ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
    def shape(o):  # le maillage avec ses formes, dans la pose de MakeHuman
        for md in o.modifiers:
            md.show_viewport = False
        bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); return me, {x.index: x.name for x in o.vertex_groups}
    def place(co, raw):  # un point de MakeHuman et ses poids -> sa place et ses poids sur les os du jeu
        w = {n: x for n, x in raw.items() if n in S and x > 0.001} or {'head': 1}; n = sum(w.values()); p = np.append(np.array(co), 1); r = np.zeros(3); k = {}
        u = ease(0.94, 1.5, p[2]); D = np.array([0, 0.022 + 0.049 * u, -0.018 - 0.028 * u])
        for b, x in w.items():
            x /= n; r += x * ((A[b] @ p)[:3] if b in A else p[:3] + D)
            if b.startswith('spine') or b == 'Root':
                z = p[2] - 0.03; a, c = ease(1.08, 1.2, z), ease(1.2, 1.33, z)
                for m, y in (('Spine', 1 - a), ('Spine1', a * (1 - c)), ('Spine2', a * c)):
                    k[m] = k.get(m, 0) + x * y
            else:
                k[to[b]] = k.get(to[b], 0) + x
        k = dict(sorted(k.items(), key=lambda t: -t[1])[:4]); n = sum(k.values()); return r, {a: b / n for a, b in k.items()}
    def settle(c, w):  # à la taille, peau et tissu suivent exactement les mêmes os, selon la hauteur seule : le bord ne bâille pas et le ventre ne passe pas par-dessus
        if who['shorts'] and c[2] < 0.47:  # au bord de la botte aussi : sous le genou, tout suit le mollet
            k = 1 - ease(0.42, 0.47, c[2]) if c[2] > 0.3 else 0; n = sum(x for q, x in w.items() if q in S) or 1; r = {q: x / n * (1 - k) for q, x in w.items() if q in S}; q = 'calf_l' if c[0] > 0 else 'calf_r'; r[q] = r.get(q, 0) + k; return r
        k = ease(0.895, 0.95, c[2]) * (1 - ease(1.07, 1.14, c[2]))
        if k <= 0 or sum(x for n, x in w.items() if n[:8] in ('upperarm', 'lowerarm') or n[:5] == 'hand_' or n.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb')) > 0.05:
            return w
        t = ease(0.97, 1.13, c[2]); n = sum(x for q, x in w.items() if q in S) or 1; r = {q: x / n * (1 - k) for q, x in w.items() if q in S}
        r['pelvis'] = r.get('pelvis', 0) + k * (1 - t); r['spine_01'] = r.get('spine_01', 0) + k * t; return r
    def take(me, g, name, cell, keep=None, cuts=(), uv=None, push=0, smooth=0, seen=None, drape=None, mix=None, lip=0, soft=0):  # un morceau du personnage : coupé net, ses faces, ses UV dans leur case
        bm = bmesh.new(); bm.from_mesh(me); dl = bm.verts.layers.deform.verify(); raw = lambda v: {g[i]: x for i, x in v[dl].items() if i in g}
        mean = lambda f: (lambda q: {n: sum(d.get(n, 0) for d in q) / len(q) for d0 in q for n in d0})([raw(v) for v in f.verts])
        for c, n, only in cuts:  # plan de coupe : point, normale, faces concernées
            fs = [f for f in bm.faces if only(f.calc_center_median(), mean(f))]; bmesh.ops.bisect_plane(bm, geom=fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}), plane_co=c, plane_no=n, dist=1e-5)
        if keep:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median(), mean(f))], context='FACES')
        for v in [v for v in bm.verts if not v.link_faces]:
            bm.verts.remove(v)
        if drape:
            for v in bm.verts:
                v.co = drape(v.co)
        bm.normal_update()
        for _ in range(smooth):
            bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary and v.co.z < 1.37], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update(); L = bm.loops.layers.uv.verify(); u0, u1, v0, v1 = CELL[cell]
        for v in bm.verts:
            v.co += v.normal * push
        if lip:  # ourlet : le bord du tissu se replie vers le corps, il a une épaisseur et ne laisse pas voir de vide
            back = {v: v.normal.copy() for v in bm.verts if v.is_boundary}; rim = [e for e in bm.edges if e.is_boundary]; new = bmesh.ops.extrude_edge_only(bm, edges=rim)['geom']; new = [v for v in new if isinstance(v, bmesh.types.BMVert)]
            for v in new:
                old = next(e.other_vert(v) for e in v.link_edges if e.other_vert(v) in back); v.co = old.co - back[old] * 0.004 - V((0, 0, 0.012)) if name == 'botte' else old.co - back[old] * lip
            for e in rim:  # arête vive : sans ça l'ourlet paraît gonflé
                e.smooth = False
        for f in bm.faces:
            q = [uv(l.vert.co) if uv else l[L].uv[:] for l in f.loops]
            if seen is not None:
                seen.append(q)
            if uv and max(a for a, _ in q) - min(a for a, _ in q) > 0.5:
                q = [(a + 1 if a < 0.5 else a, b) for a, b in q]; k = max(a for a, _ in q) - 1; q = [(a - k, b) for a, b in q]
            for l, (a, b) in zip(f.loops, q):
                l[L].uv = (u0 + min(1, max(0, a)) * (u1 - u0), v0 + min(1, max(0, b)) * (v1 - v0))
            f.smooth = True
        ws = {v: settle(v.co, mix(v.co) if mix else raw(v)) for v in bm.verts}; w2 = []
        for _ in range(soft):  # le tissu lisse les plis : chaque point suit un peu ses voisins
            ws = {v: w if v.is_boundary or any(e.other_vert(v).is_boundary for e in v.link_edges) else (lambda q: {n: 0.5 * w.get(n, 0) + 0.5 * sum(d.get(n, 0) for d in q) / len(q) for d0 in q + [w] for n in d0})([ws[e.other_vert(v)] for e in v.link_edges]) for v, w in ws.items()}
        for v in bm.verts:
            r, k = place(v.co, ws[v]); v.co = r; w2.append(k)
        bm.verts.layers.deform.remove(dl)  # les poids de MakeHuman ne doivent pas rester à côté des nouveaux
        m2 = bpy.data.meshes.new(name); bm.to_mesh(m2); bm.free(); m2.materials.clear()
        o = bpy.data.objects.new(name, m2); bpy.context.scene.collection.objects.link(o); vg = {n: o.vertex_groups.new(name=n) for n in T if n != 'neutral_bone'}
        for i, w in enumerate(w2):
            for k, x in w.items():
                vg[k].add([i], x, 'REPLACE')
        for l in m2.uv_layers[1:]:
            m2.uv_layers.remove(l)
        m2.uv_layers[0].name = 'UVMap'; return o
    me, g = shape(base); V = Vector
    LOW, HEM, WAIST, SLEEVE = 1.185, 0.745 if who['shorts'] else 0.69, 0.988, who['sleeve']  # bas du haut, ourlet et ceinture de la jupe, longueur des manches (dans la pose de MakeHuman)
    side = lambda c: 'l' if c[0] > 0 else 'r'; FIN = ('index', 'middle', 'ring', 'pinky', 'thumb')
    limbs = lambda w: sum(x for n, x in w.items() if n[:8] in ('upperarm', 'lowerarm') or n[:5] == 'hand_' or n.split('_')[0] in FIN)
    def arm(c):  # avancée le long du bras : 0 à l'épaule, 1 au coude
        a, b = S['upperarm_' + side(c)], S['lowerarm_' + side(c)]; return float((np.array(c) - a) @ (b - a) / ((b - a) @ (b - a)))
    # encolure ronde : un anneau de vingt pans autour du cou
    COL = [V((math.sin(i * math.tau / 20), -math.cos(i * math.tau / 20), 0)) for i in range(20)]; hole = lambda n, e: V((n.x * (who['neck'][0] + e), -0.012 + n.y * (who['neck'][1] + e), 0)); neck = lambda c, e=0: -max((V((c[0], c[1], 0)) - hole(n, e)).dot(n) for n in COL)
    EDGE, OFF, BACK = (0.2, -0.04, 1.4) if who['sleeve'] < 0.1 else (0.5, 0.1, 1.462)  # emmanchure : poids et avancée le long du bras ; hauteur du dos
    isarm = lambda c, w: limbs(w) > EDGE and arm(c) > OFF; torso = lambda c, w: limbs(w) < EDGE
    ARMX, ARMZ, SLOPE = 0.148, 1.35, 1.5  # tenue cousue : bretelle coupée droit, puis emmanchure en biais jusque sous le bras
    def top(c, w, e=0):  # sous le haut ; e : marge
        if who.get('sewn'):
            x = abs(c[0]); return LOW + e < c[2] < 1.52 and x < 0.2 and (x < ARMX - e or (limbs(w) < 0.6 and c[2] < ARMZ - (x - ARMX) * SLOPE - e)) and (c[2] < (1.36 - e if c[1] < 0.01 else BACK + e) or neck(c, e) < 0)
        return arm(c) < SLEEVE - e * 4 if isarm(c, w) else c[2] > LOW + e and c[2] < 1.5 and (c[2] < (1.36 if c[1] < 0.01 else BACK + e) or neck(c, e) < 0)
    def seams(e=0):
        q = [(V((0, 0, LOW + e)), V((0, 0, 1)), torso), (V((0, 0, 1.5)), V((0, 0, 1)), torso), (V((0, 0, BACK + e)), V((0, 0, 1)), lambda c, w: torso(c, w) and c[1] > 0)] + [(hole(n, e), n, lambda c, w, n=n: c[2] > (1.36 if c[1] < 0.01 else BACK - 0.022) and c[2] < 1.52 and limbs(w) < 0.5 and V((c[0], c[1] + 0.012, 0)).normalized().dot(n) > 0.93) for n in COL]
        if who.get('sewn'):
            q[1:2] = []; q = [(p, n, (lambda c, w, f=f: f(c, w) or (c[2] > 1.3 and abs(c[0]) < 0.16 and c[2] < 1.52)) if i > 1 else f) for i, (p, n, f) in enumerate(q)]
            q.append((V((0, 0, 1.36 - e)), V((0, 0, 1)), lambda c, w: c[1] < 0.01 and abs(c[0]) < 0.14 and 1.32 < c[2] < 1.4))
            for k in (1, -1):
                q.append((V((k * (ARMX - e), 0, 0)), V((k, 0, 0)), lambda c, w, k=k: c[2] > ARMZ - 0.03 and 0.1 < c[0] * k < 0.2 and c[2] < 1.56))
                q.append((V((k * ARMX, 0, ARMZ - e)), V((k * SLOPE, 0, 1)).normalized(), lambda c, w, k=k: ARMZ - 0.11 < c[2] < ARMZ + 0.03 and 0.12 < c[0] * k < 0.22))
            return q
        for s in 'lr':
            a, b = V(S['upperarm_' + s]), V(S['lowerarm_' + s]); q.append((a + (b - a) * (SLEEVE - e * 4), (b - a).normalized(), lambda c, w, s=s: isarm(c, w) and side(c) == s))
        return q
    flat = lambda z, only: (V((0, 0, z)), V((0, 0, 1)), only); part = lambda n: lambda c, w: w.get(n, 0) > 0.6
    legs = lambda c, w: limbs(w) < 0.1 and c[2] < 1.1
    ring = lambda k: (math.atan2(k.x, -k.y) / math.tau + 0.5, (k.z - 0.6) / 0.95)
    seen = []; BOOT, SOCK = 0.385, 0.365; INN = 0.018 if who['shorts'] else 0.044 if who.get('sewn') else 0.026  # la peau s'arrête plus haut que l'ourlet : une cuisse levée ne le traverse pas
    # le tissu du haut est tendu : un pan calculé à part (enveloppe convexe du buste, en hauteur puis en largeur, puis lissée), qui ne suit aucun creux ni aucun détail du corps
    tm = bmesh.new(); tm.from_mesh(me); dl = tm.verts.layers.deform.verify(); gi = next(i for i, n in g.items() if n == 'body'); bmesh.ops.delete(tm, geom=[v for v in tm.verts if gi not in v[dl]], context='VERTS'); hull = BVHTree.FromBMesh(tm)
    GX, GZ = np.linspace(-0.15, 0.15, 31), np.linspace(LOW - 0.03, 1.44, 27); Yf = np.array([[(lambda h: h.y if h else 0.0)(hull.ray_cast(V((x, -1, z)), V((0, 1, 0)))[0]) for x in GX] for z in GZ])
    def convex(t, y):
        q = []
        for a, b in zip(t, y):
            while len(q) > 1 and (q[-1][0] - q[-2][0]) * (b - q[-2][1]) - (q[-1][1] - q[-2][1]) * (a - q[-2][0]) <= 0:
                q.pop()
            q.append((a, b))
        return np.interp(t, [a for a, _ in q], [b for _, b in q])
    for i in range(31):
        Yf[:, i] = Yf[:, i] * 0.35 + convex(GZ, Yf[:, i]) * 0.65
    Yf = np.array([convex(GX, y) for y in Yf])
    for _ in range(14):
        e = np.pad(Yf, 1, mode='edge'); Yf = (e[:-2, 1:-1] + e[2:, 1:-1] + e[1:-1, :-2] + e[1:-1, 2:] + 2 * Yf) / 6
    if who['shorts']:  # le bas du haut tombe droit : s'il rentrait sous la poitrine, il ferait une tache sombre au milieu
        for i in range(int((0.075) / (GZ[1] - GZ[0])), -1, -1):
            Yf[i] = np.minimum(Yf[i], Yf[i + 1] + 0.0035)
    def tense(c):
        if c.y > -0.02 or abs(c.x) > 0.158 or c.z > 1.43:
            return c
        i, j = min(29.999, max(0, (c.x + 0.15) / 0.01)), min(25.999, max(0, (c.z - GZ[0]) / (GZ[1] - GZ[0]))); a, b = int(i), int(j); u, v = i - a, j - b
        y = (Yf[b, a] * (1 - u) + Yf[b, a + 1] * u) * (1 - v) + (Yf[b + 1, a] * (1 - u) + Yf[b + 1, a + 1] * u) * v
        return V((c.x, c.y + (y - c.y) * (1 - ease(0.128, 0.158, abs(c.x))) * (1 - ease(1.35, 1.43, c.z)), c.z))
    def span(c):  # la jupe est tendue d'une cuisse à l'autre : elle ne se fend pas quand les jambes se croisent
        t = 1 - ease(0.72, 0.95, c.z); l = ease(-0.13, 0.13, c.x); return {'pelvis': 1 - t + 1e-4, 'thigh_l': t * l, 'thigh_r': t * (1 - l)}
    fitted = lambda c: (lambda k: V((c.x * k, (c.y + 0.02) * k - 0.02, c.z)))(1 - 0.05 * ease(WAIST - 0.09, WAIST, c.z))
    # short : devant et derrière, un pan tendu d'une hanche à l'autre au-dessus de l'entrejambe
    if who['shorts']:
        tm = bmesh.new(); tm.from_mesh(me); dl = tm.verts.layers.deform.verify(); gi = next(i for i, n in g.items() if n == 'helper-tights'); bmesh.ops.delete(tm, geom=[v for v in tm.verts if gi not in v[dl]], context='VERTS'); hose = BVHTree.FromBMesh(tm)
        hit = lambda x, z, d: hose.ray_cast(V((x, -d, z)), V((0, d, 0)))[0]
        PX = np.linspace(-0.13, 0.13, 27); PZ = np.arange(HEM, WAIST + 0.02, 0.008); FORK = min(z for z in PZ if hit(0.0, z, 1)); pan = {}
        for d in (1, -1):
            q = np.array([[(lambda h: h.y * d if h else 0.0)(hit(x, z, d)) for x in PX] for z in PZ]); q = np.array([convex(PX, y) for y in q]); k = PZ >= HEM
            for _ in range(8):
                e = np.pad(q[k], 1, mode='edge'); q[k] = (e[:-2, 1:-1] + e[2:, 1:-1] + e[1:-1, :-2] + e[1:-1, 2:] + 2 * q[k]) / 6
            pan[d] = q * d
        print('## entrejambe', round(float(FORK), 3))
    def panel(c):
        t = ease(FORK - 0.01, FORK + 0.06, c.z) * (1 - ease(0.1, 0.128, abs(c.x))); d = 1 if c.y < 0.01 else -1
        if t > 0:
            i, j = min(25.999, max(0, (c.x + 0.13) / 0.01)), min(len(PZ) - 1.001, max(0, (c.z - PZ[0]) / 0.008)); a, b = int(i), int(j); u, v = i - a, j - b; q = pan[d]
            y = (q[b, a] * (1 - u) + q[b, a + 1] * u) * (1 - v) + (q[b + 1, a] * (1 - u) + q[b + 1, a + 1] * u) * v; c = V((c.x, c.y + (y - c.y) * t, c.z))
        return fitted(c)
    belly = lambda c, w: limbs(w) < 0.1 and WAIST - 0.02 < c[2] < LOW + 0.02; bare = lambda c, w: part('body')(c, w) and not (who['shorts'] and c[2] < SOCK) and not top(c, w, 0.012) and not (legs(c, w) and HEM + INN < c[2] < WAIST - 0.01)
    cut = seams(0.012) + ([flat(SOCK, lambda c, w: c[2] < 0.6)] if who['shorts'] else []) + [flat(HEM + INN, legs), flat(WAIST - 0.01, legs)]
    out = [take(me, g, 'peau', 'peau', lambda c, w: bare(c, w) and not belly(c, w), cut, seen=seen), take(me, g, 'ventre', 'peau', lambda c, w: bare(c, w) and belly(c, w), cut, seen=seen),  # le ventre garde toute sa finesse : allégé, il montrait des facettes
           take(me, g, 'haut', 'tissu', lambda c, w: part('body')(c, w) and top(c, w), seams(), uv=ring, push=0.009, smooth=2 if who['shorts'] else 6, drape=tense, lip=0.008)]
    if who['shorts']:
        out.append(take(me, g, 'short', 'tissu', lambda c, w: part('helper-tights')(c, w) and legs(c, w) and HEM < c[2] < WAIST, [flat(HEM, legs), flat(WAIST, legs)], uv=ring, push=0.007, smooth=3, drape=panel, lip=0.006, soft=8))
    else:
        out.append(take(me, g, 'jupe', 'tissu', lambda c, w: part('helper-skirt')(c, w) and HEM < c[2] < WAIST, [flat(HEM, legs), flat(WAIST, legs)], uv=ring, push=0.011 if who.get('sewn') else 0.007, smooth=2, drape=fitted, mix=span, lip=0.006))
    if who.get('sewn'):  # coutures et galons : de fins cordons posés sur le tissu, qui suivent exactement les mêmes os que lui
        cv, cf, cw = [], [], []
        def cord(pts, r, closed=False, sides=5):
            n = len(pts); j = len(cv)
            for i, (p, nn, w) in enumerate(pts):
                a, b = pts[(i + 1) % n if closed else min(n - 1, i + 1)][0], pts[i - 1 if closed else max(0, i - 1)][0]; t = (a - b).normalized(); u = t.cross(nn).normalized(); nn = u.cross(t).normalized()
                for k in range(sides):
                    e = k / sides * math.tau; cv.append(p + nn * math.cos(e) * r + u * math.sin(e) * r); cw.append(w)
            for i in range(n if closed else n - 1):
                for k in range(sides):
                    i2 = (i + 1) % n; cf.append((j + i * sides + k, j + i * sides + (k + 1) % sides, j + i2 * sides + (k + 1) % sides, j + i2 * sides + k))
        for o in [o for o in out if o.name in ('haut', 'short', 'jupe')]:
            h = o.data; names = {q.index: q.name for q in o.vertex_groups}; W = [{names[q.group]: q.weight for q in v.groups} for v in h.vertices]; bvh = BVHTree.FromPolygons([v.co[:] for v in h.vertices], [f.vertices[:] for f in h.polygons]); zs = [v.co.z for v in h.vertices]; z0, z1 = min(zs), max(zs)
            nb = {}  # bords : chaque ourlet, encolure et emmanchure reçoit un galon
            for e in h.edges:
                if e.use_edge_sharp:
                    a, b = e.vertices; nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
            left = set(nb)
            while left:
                a = left.pop(); loop = [a]
                while True:
                    n = next((q for q in nb[loop[-1]] if q in left), None)
                    if n is None:
                        break
                    left.discard(n); loop.append(n)
                if len(loop) < 12:
                    continue
                P = [h.vertices[i].co.copy() for i in loop]; m = len(P); D = [h.vertices[i].normal.copy() for i in loop]
                for _ in range(2):
                    P = [(P[i - 1] + P[i] * 2 + P[(i + 1) % m]) / 4 for i in range(m)]
                step = max(1, m // 90); cord([(P[i] + D[i] * 0.0006, D[i], W[loop[i]]) for i in range(0, m, step)], 0.0026, True)
            def trace(x0, x1, ax, r=0.0015):  # une couture : du bas vers le haut du tissu, vue de face (ax = -1), de dos (1) ou de côté (2, -2)
                pts = []
                for i in range(41):
                    z = z0 + 0.004 + (z1 - z0) * i / 40; x = x0 + (x1 - x0) * i / 40; org, d = (V((x, ax, z)), V((0, -ax, 0))) if abs(ax) == 1 else (V((ax / 2, x, z)), V((-ax / 2, 0, 0))); p, n, f, dist = bvh.ray_cast(org, d)
                    if p is None or n.dot(d) > -0.12 or abs(p.y if abs(ax) == 1 else p.x) < 0.012 or (pts and (p - pts[-1][0]).length > 0.03):
                        if len(pts) > 5:
                            break
                        pts = []; continue
                    w = {}; tot = 0
                    for q in h.polygons[f].vertices:
                        g0 = 1 / (1e-4 + (h.vertices[q].co - p).length); tot += g0
                        for b, y in W[q].items():
                            w[b] = w.get(b, 0) + y * g0
                    pts.append((p, n, {b: y / tot for b, y in w.items()}))
                if len(pts) > 5:
                    P = [q[0] for q in pts]
                    for _ in range(3):
                        P = [P[0]] + [(P[i - 1] + P[i] * 2 + P[i + 1]) / 4 for i in range(1, len(P) - 1)] + [P[-1]]
                    cord([(p + n * 0.0008, n, w) for p, (_, n, w) in zip(P, pts)], r, sides=4)
            ym = sum(v.co.y for v in h.vertices) / len(h.vertices)
            if o.name != 'jupe':  # un rang de pierres cousues sur la bande de satin (la ceinture de la traîne couvre celle de la jupe)
                z = z0 + 0.0125 if o.name == 'haut' else z1 - 0.024
                for i in range(56):
                    a = i / 56 * math.tau; d = V((-math.sin(a), -math.cos(a), 0)); p, n, f, _ = bvh.ray_cast(V((0, ym, z)) - d * 0.5, d)
                    if p is None:
                        continue
                    c = min(h.polygons[f].vertices, key=lambda q: (h.vertices[q].co - p).length); u = V((0, 0, 1)).cross(n).normalized(); t = n.cross(u); j = len(cv); r = 0.0036 if i % 2 else 0.0024
                    for q in (u * r, t * r, u * -r, t * -r, n * r * 0.8):
                        cv.append(p + n * 0.0006 + q); cw.append(W[c])
                    cf.extend((j + k, j + (k + 1) % 4, j + 4) for k in range(4))
            for s in (1, -1):
                for ax in (-1, 1):
                    trace(s * (0.05 if o.name == 'haut' else 0.066), s * (0.082 if o.name == 'haut' else 0.05), ax)
                trace(ym, ym, 2 * s)
            if o.name != 'haut':
                trace(0.0, 0.0, 1)
        h = bpy.data.meshes.new('passepoil'); h.from_pydata(cv, [], cf); L = h.uv_layers.new(name='UVMap').data; u0, u1, v0, v1 = CELL['galon']
        for l in h.loops:
            L[l.index].uv = ((u0 + u1) / 2, (v0 + v1) / 2)
        for f in h.polygons:
            f.use_smooth = True
        o = bpy.data.objects.new('passepoil', h); bpy.context.scene.collection.objects.link(o); vg = {n: o.vertex_groups.new(name=n) for n in T if n != 'neutral_bone'}
        for i, w in enumerate(cw):
            for b, y in w.items():
                vg[b].add([i], y, 'REPLACE')
        out.append(o); print('## passepoil', len(cf) * 2)
    # sandales : une bride sur les orteils, une à la cheville, une semelle et un talon
    foot = lambda c, w: c[2] < 0.2 and part('body')(c, w); Y = V((0, 1, 0)); dot = lambda k: (0.5, 0.5)
    shin = lambda c, w: c[2] < 0.6 and part('body')(c, w)
    if not who['shorts']:
        out.append(take(me, g, 'bride', 'chaussure', lambda c, w: foot(c, w) and -0.15 < c[1] < -0.116 and c[2] > 0.006, [(V((0, -0.15, 0)), Y, foot), (V((0, -0.116, 0)), Y, foot), flat(0.006, foot)], uv=dot, push=0.003))
        out.append(take(me, g, 'bride2', 'chaussure', lambda c, w: foot(c, w) and 0.098 < c[2] < 0.11, [flat(0.098, foot), flat(0.11, foot)], uv=dot, push=0.003))
    low = np.array([v.co[:] for v in me.vertices if v.co.z < 0.022 and any(g[q.group] == 'body' for q in v.groups)]); gs = {n: i for i, n in g.items()}
    for s, sg in (('l', 1), ('r', -1)):
        if who['shorts']:  # botte d'une seule pièce : la jambe et l'enveloppe du pied, fondues en un volume lisse, ouvertes en haut
            bm = bmesh.new()
            for v in me.vertices:
                if v.co.x * sg > 0 and v.co.z < 0.105 and any(g[q.group] == 'body' for q in v.groups):
                    bm.verts.new((v.co.x, v.co.y - max(0, -0.13 - v.co.y) * 0.3, v.co.z))
            h = bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.delete(bm, geom=list({v for v in h['geom_interior'] + h['geom_unused'] if isinstance(v, bmesh.types.BMVert)}), context='VERTS')
            leg = bmesh.new(); leg.from_mesh(me); dl = leg.verts.layers.deform.verify(); bi = next(i for i, n in g.items() if n == 'body')
            bmesh.ops.delete(leg, geom=[v for v in leg.verts if bi not in v[dl] or v.co.x * sg < 0 or v.co.z > 0.6], context='VERTS')
            bmesh.ops.recalc_face_normals(leg, faces=leg.faces[:]); shank = BVHTree.FromBMesh(leg)
            for z, n in ((0.06, -1), (BOOT + 0.07, 1)):
                bmesh.ops.bisect_plane(leg, geom=leg.verts[:] + leg.edges[:] + leg.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, n), clear_outer=True)
            bmesh.ops.holes_fill(leg, edges=[e for e in leg.edges if e.is_boundary], sides=0)
            for b, d in ((bm, 0.005), (leg, 0.008)):
                bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); b.normal_update()
                for v, n in [(v, v.normal.copy()) for v in b.verts]:
                    v.co += n * (d + (0.003 * ease(0.2, BOOT, v.co.z) if b is leg else 0))
            h = bpy.data.meshes.new('b'); leg.to_mesh(h); bm.from_mesh(h); leg.free(); h = bpy.data.meshes.new('botte'); bm.to_mesh(h); bm.free(); o = bpy.data.objects.new('b', h); bpy.context.scene.collection.objects.link(o)
            md = o.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = 0.0045; md = o.modifiers.new('s', 'SMOOTH'); md.factor = 0.5; md.iterations = 14; md = o.modifiers.new('d', 'DECIMATE'); md.ratio = 0.075; bpy.context.view_layer.update()
            h = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); bm = bmesh.new(); bm.from_mesh(h); bm.loops.layers.uv.new('UVMap')
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, BOOT), plane_no=(0, 0, 1), clear_outer=True); dl = bm.verts.layers.deform.verify()
            for v in bm.verts:
                if v.co.z > 0.12:  # le lissage déforme la tige : on la remet à 4 mm de la jambe, tout autour
                    p, n, _, _ = shank.find_nearest(v.co); v.co += n * (0.0045 - (v.co - p).dot(n)) * ease(0.12, 0.2, v.co.z)
                v.co.z = max(v.co.z, 0.0); up = ease(0.075, 0.14, v.co.z); t = min(1, max(0, (-0.125 - v.co.y) / 0.03)) * (1 - up)
                for n, x in (('calf_', up), ('foot_', (1 - up) * (1 - t)), ('ball_', (1 - up) * t)):  # tige raide : elle ne suit que le mollet
                    if x > 0:
                        v[dl][gs[n + s]] = x
            h = bpy.data.meshes.new('botte'); bm.to_mesh(h); bm.free(); out.append(take(h, g, 'botte', 'chaussure', uv=dot, lip=0.012)); continue
        q = low[low[:, 0] * sg > 0]; y0, y1 = q[:, 1].min() - 0.004, q[:, 1].max() + 0.002; bm = bmesh.new(); dl = bm.verts.layers.deform.verify(); bm.loops.layers.uv.new('UVMap'); rows = []
        for i in range(17):
            y = y0 + (y1 - y0) * (0.5 - 0.5 * math.cos(math.pi * i / 16)); near_y = q[np.abs(q[:, 1] - y) < 0.013]; a, b = near_y[:, 0].min() + 0.001, near_y[:, 0].max() - 0.001
            if i in (0, 16):
                m = (a + b) / 2; a, b = m + (a - m) * 0.45, m + (b - m) * 0.45
            r = [bm.verts.new((x, y, z)) for x, z in ((a, 0.001), (b, 0.001), (b, -0.004), (a, -0.004))]; t = min(1, max(0, (-0.125 - y) / 0.03)); rows.append(r)
            for v in r:
                v[dl][gs['foot_' + s]] = 1 - t; v[dl][gs['ball_' + s]] = t
        for r, t in zip(rows, rows[1:]):
            for i in range(4):
                bm.faces.new((r[i], r[(i + 1) % 4], t[(i + 1) % 4], t[i]))
        bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); h = bpy.data.meshes.new('semelle'); bm.to_mesh(h); bm.free(); out.append(take(h, g, 'semelle', 'chaussure', uv=dot))
        out[-1].data.polygons.foreach_set('use_smooth', [False] * len(out[-1].data.polygons))
    F = [np.array(q) for q in seen]
    # la peau encore visible, dépliée : le reste de l'image sera effacé
    n = 1024; m = np.zeros((n, n), np.uint8)
    for q in F:
        q = q * n; c = q.mean(0); q = c + (q - c) * 1.25; x0, y0 = np.floor(q.min(0)).astype(int) - 1; x1, y1 = np.ceil(q.max(0)).astype(int) + 2
        m[max(0, y0):min(n, y1), max(0, x0):min(n, x1)] = 255
    img = bpy.data.images.new('m', n, n); img.pixels = np.repeat((m / 255.0).astype(np.float32).reshape(-1, 1), 4, 1).ravel(); img.filepath_raw = os.path.join(src, f'peau_visible_{code}.png'); img.file_format = 'PNG'; img.save()
    for name, o in parts.items():
        if name == 'cheveux' and not who['curly']:  # longue chevelure ramenée aux épaules ; elle suit la tête
            h, hg = shape(o); z0 = min(v.co.z for v in h.vertices); out.append(take(h, hg, name, name, drape=lambda c: V((c.x, c.y, c.z if c.z > 1.6 else 1.6 - (1.6 - c.z) / (1.6 - z0) * 0.23)), mix=lambda c: {'head': 1}))
        else:
            out.append(take(*shape(o), name, name))
    # boucles : des mèches pleines qui partent d'une raie au milieu (du front au sommet), suivent le crâne puis tombent en vagues jusqu'aux épaules ; moins nombreuses et plus larges de loin
    def curls(name, count, sides, segs, wide):
        cap = next(o for o in out if o.name == 'peau').data; tree = BVHTree.FromPolygons([v.co[:] for v in cap.vertices], [f.vertices[:] for f in cap.polygons]); mid = V((0, 0.045, 1.66)); rnd = np.random.default_rng(8)
        pos, uvs, fs = [], [], []; u0, u1, v0, v1 = CELL['boucles']
        def skull(d):
            hit = tree.ray_cast(mid + d * 0.4, -d, 0.39)[0]; return min(0.135, max(0.075, (hit - mid).length)) if hit else 0.1
        roots = next(o for o in out if o.name == 'cheveux').data; roots = BVHTree.FromPolygons([v.co[:] for v in roots.vertices], [f.vertices[:] for f in roots.polygons])
        brow = max(p for p in np.linspace(0.2, 1.4, 60) if roots.ray_cast(mid + V((0.004, -math.sin(p), math.cos(p))) * 0.4, V((0, math.sin(p), -math.cos(p))), 0.33)[0]); print('## front', round(brow, 2))
        for i in range(count):
            layer = i % 3; a = -2.0 + 4.0 * (i + rnd.uniform(0.1, 0.9)) / count; far = min(1, abs(a) / 2.0); s0 = 0.45 - (0.45 + brow - 0.03) * far ** 1.5; d0 = V((math.copysign(0.03, a), math.sin(s0), math.cos(s0))).normalized(); k = int(rnd.integers(4)); ph = k * math.pi / 2; low = rnd.uniform(1.41, 1.455) + 0.02 * layer; w = wide * rnd.uniform(0.85, 1.2); lift = 0.009 + 0.007 * layer; sway = rnd.uniform(0.6, 1.2); path = []
            for q in range(segs + 1):
                t = q / segs; over = min(1, t / 0.42); b = a * 0.9
                if t <= 0.42:
                    d = d0.lerp(V((math.sin(b), math.cos(b), 0)), over).normalized(); c = mid + d * (skull(d) + lift * (0.35 + 0.65 * over))
                    last = c
                else:
                    f = (t - 0.42) / 0.58; o = V((math.sin(b), math.cos(b), 0)); c = last + o * (0.016 * math.sin(f * 2.6)); c.z = last.z + (low - last.z) * f
                wave = min(1, t * 3) * math.cos(t * WAVES * 2 * math.pi + ph); o = V((math.sin(b), math.cos(b), 0)); e = V((math.cos(b), -math.sin(b), 0)); side = min(1, t * 3) * math.sin(t * WAVES * 2 * math.pi + ph)
                path.append((c + o * wave * 0.0065 + e * side * 0.0095 * sway, o))
            j = len(pos)
            for q, (c, o) in enumerate(path):
                t = q / segs; g = (path[min(segs, q + 1)][0] - path[max(0, q - 1)][0]).normalized(); o = path[q][1] if t > 0.42 else (c - mid).normalized(); e = g.cross(o).normalized(); o = e.cross(g).normalized(); r = w * (0.55 + 0.45 * min(1, t * 4)) * (1 - 0.6 * max(0, (t - 0.6) / 0.4) ** 1.6)
                for n in range(sides + 1):  # la couture est du côté du crâne
                    x = n / sides * 2 * math.pi - math.pi; pos.append(c + o * math.cos(x) * r * 0.6 + e * math.sin(x) * r); uvs.append((u0 + (u1 - u0) * (k + 0.03 + 0.94 * n / sides) / 4, v1 - (v1 - v0) * (0.005 + 0.99 * t)))
            m = sides + 1; fs += [(j + q * m + n, j + q * m + n + 1, j + (q + 1) * m + n + 1, j + (q + 1) * m + n) for q in range(segs) for n in range(sides)]
        h = bpy.data.meshes.new(name); h.from_pydata(pos, [], fs); L = h.uv_layers.new(name='UVMap').data
        for l in h.loops:
            L[l.index].uv = uvs[l.vertex_index]
        for f in h.polygons:
            f.use_smooth = True
        o = bpy.data.objects.new(name, h); bpy.context.scene.collection.objects.link(o); vg = {n: o.vertex_groups.new(name=n) for n in T if n != 'neutral_bone'}; vg['Head'].add(range(len(pos)), 1, 'REPLACE'); return o
    if who['curly']:
        out.append(curls('boucles', 78, 5, 12, 0.0135)); lighter = curls('boucles', 34, 3, 9, 0.02)
    for t in 'LR':
        c = T[t + '_Foot']; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.011 if who['shorts'] else 0.007, radius2=0.022 if who['shorts'] else 0.017, depth=0.036, matrix=Matrix.Translation((c[0], c[1] + 0.034, 0.018))); L = bm.loops.layers.uv.new('UVMap'); u0, u1, v0, v1 = CELL['chaussure']
        for f in bm.faces:
            f.smooth = True
            for l in f.loops:
                l[L].uv = ((u0 + u1) / 2, (v0 + v1) / 2)
        h = bpy.data.meshes.new('talon'); bm.to_mesh(h); bm.free(); o = bpy.data.objects.new('talon', h); bpy.context.scene.collection.objects.link(o); vg = {n: o.vertex_groups.new(name=n) for n in T if n != 'neutral_bone'}; vg[t + '_Foot'].add(range(len(h.vertices)), 1, 'REPLACE'); out.append(o)
    def select(*q):
        bpy.ops.object.select_all(action='DESELECT')
        for o in q:
            o.select_set(True)
        bpy.context.view_layer.objects.active = q[0]
    tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons); near = {'peau': 10500, 'cheveux': 3800, 'short': 2000, 'botte': 2600, 'haut': 1900, 'jupe': 1200, 'oeil': 400}
    if who.get('sewn'):
        near.update(haut=3000, short=3000, jupe=1800, passepoil=1e9)
    print('## bras', T['L_UpperArm'].round(3), T['L_Forearm'].round(3), T['L_Hand'].round(3), 'genou', S['calf_l'].round(3), T['L_Calf'].round(3), 'bassin', T['Pelvis'].round(3)); print('## triangles', {o.name: tris(o) for o in out})
    def build(name, k):
        q = []
        for o in out:
            if o.name == 'passepoil' and k < 1:  # de loin, une couture ne se voit plus
                continue
            if o.name == 'boucles' and k < 1:
                o = lighter
            c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); goal = near.get(o.name.split('.')[0], 1e9 if k == 1 else 300) * k
            if tris(c) > goal and not o.name.startswith('boucles'):
                select(c); d = c.modifiers.new('d', 'DECIMATE'); d.ratio = goal / tris(c); bpy.ops.object.modifier_apply(modifier='d')
            if o.name.split('.')[0] in ('haut', 'short', 'jupe', 'botte'):  # l'allègement perd des arêtes vives de l'ourlet : sans elles, une ombre bave sur le bord
                c.data.set_sharp_from_angle(angle=1.0)
            if k < 1 and o.name in ('haut', 'short', 'jupe'):  # de loin, peau et tissu ont moins de points : un peu plus d'écart, pour que la peau ne traverse pas
                for v, n in [(v, v.normal.copy()) for v in c.data.vertices]:
                    v.co += n * 0.005
            q.append(c)
        select(*q); bpy.ops.object.join(); o = q[0]; o.name = o.data.name = name; o.parent = bip; o.modifiers.new('os', 'ARMATURE').object = bip; print('##', name, tris(o)); return o
    d, far = build(code, 1), build(code + '_loin', 0.22); bip.data.pose_position = 'REST'
    if view:
        import mathutils
        im = bpy.data.images.load(os.path.join(GENS, f'{code}_hd.webp')) if os.path.exists(os.path.join(GENS, f'{code}_hd.webp')) else None
        mat = bpy.data.materials.new('v'); mat.use_nodes = True; nt = mat.node_tree; p = nt.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = 0.55
        if im:
            x = nt.nodes.new('ShaderNodeTexImage'); x.image = im; nt.links.new(x.outputs[0], p.inputs['Base Color']); nt.links.new(x.outputs[1], p.inputs['Alpha'])
        d.data.materials.append(mat); sc = bpy.context.scene
        for o in bpy.data.objects:
            o.hide_render = o is not d
        for e, (loc, en) in enumerate((((-2, -3, 3), 160), ((2.5, -2, 2), 90), ((0, 3, 2.5), 140))):
            l = bpy.data.lights.new('l', 'AREA'); l.energy = en; l.size = 1.5; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector((0, 0, 1.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT', 'CYCLES') if e in [q.identifier for q in type(sc.render).bl_rna.properties['engine'].enum_items] or e == 'CYCLES')
        for i, (loc, at, ln, wd) in enumerate((((-0.6, -3.4, 1.2), (0, 0, 0.86), 44, 560), ((0.9, 3.3, 1.2), (0, 0, 0.86), 44, 560), ((-0.35, -1.6, 1.15), (0, 0, 1.05), 75, 800), ((-0.25, -1.1, 1.6), (0, 0, 1.58), 60, 700), ((-0.7, -0.9, 0.35), (0, -0.03, 0.06), 70, 700))):
            cam.location = loc; cam.data.lens = ln; cam.data.sensor_fit = 'VERTICAL'; cam.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = wd, 900; sc.render.filepath = view.replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
        d.data.materials.clear()
    for o in list(bpy.data.objects):
        if o not in (d, far, bip):
            bpy.data.objects.remove(o)
    bip.animation_data_clear(); bip.data.pose_position = 'POSE'
    for b in bip.pose.bones:
        b.matrix_basis = Matrix()
    bpy.ops.export_scene.gltf(filepath=os.path.join(GENS, code + '.glb'), export_format='GLB', export_animations=False, export_materials='NONE', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_yup=True)


args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
textures(*args[1:]) if args[0] == 'textures' else modele(*args)
