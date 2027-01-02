"""Les survivants d'Arcadia Survival, homme et femme adultes : corps MPFB / MakeHuman (éléments CC0), tenues de fibre et de peau taillées ici.
  BLENDER_USER_EXTENSIONS=<dossier de MPFB> blender -b -P tools/survie/humains.py -- <homme|femme> <éléments MakeHuman> [image d'aperçu]  -> survival/models/brut/<nom>.glb
  python tools/survie/humains.py textures <éléments MakeHuman> <textures Poly Haven>   -> survival/models/{homme,femme}_c.webp, <nom>_t.webp (cheveux, yeux…), tissu_{c,n}.webp
Sous les sous-vêtements il n'y a rien : ni maillage, ni image de peau."""
import os, sys
ICI = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.normpath(os.path.join(ICI, '..', '..', 'survival', 'models')); BR = os.path.join(MOD, 'brut')
QUI = {'homme': dict(genre=1., peau='young_caucasian_male/young_lightskinned_male_diffuse.png', chev='short04', sourc='eyebrow001', muscle=.72, poids=.42, race=(1, 0, 0), traits={'chin-prominent-incr': .4, 'chin-width-incr': .3, 'nose-hump-incr': .25}), 'femme': dict(genre=0., peau='young_caucasian_female/young_lightskinned_female_diffuse.png', chev='braid01', sourc='eyebrow003', muscle=.62, poids=.42, race=(.6, .2, .2), traits={'head-oval': .5})}
ZONE = {'cheveux': (0, .5, 0, 1), 'yeux': (.5, .75, .75, 1), 'sourcils': (.5, 1, .5, .75), 'cils': (.5, 1, .25, .5)}

def textures(src, ph):
    from PIL import Image, ImageDraw; import glob, json, numpy as np
    for nom, q in QUI.items():
        d = os.path.join(src, 'skins', q['peau']); d = d if os.path.exists(d) else sorted(glob.glob(os.path.join(src, 'skins', q['peau'].split('/')[0], '*diffuse*.png')))[0]; im = Image.open(d).convert('RGB').resize((1024, 1024), Image.LANCZOS); m = Image.open(os.path.join(BR, nom + '_masque.png')).convert('L').resize((1024, 1024)); a = np.asarray(im, np.float32); k = np.asarray(m, np.float32)[..., None] / 255; moy = np.median(a[(k[..., 0] > .9) & (a.sum(2) > 200)], 0); Image.fromarray((a * k + moy * (1 - k)).astype(np.uint8)).save(os.path.join(MOD, nom + '_c.webp'), quality=86, method=6)
        A = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
        def met(z, im): u0, u1, v0, v1 = ZONE[z]; A.paste(im.convert('RGBA').resize((int((u1 - u0) * 1024), int((v1 - v0) * 1024)), Image.LANCZOS), (int(u0 * 1024), int((1 - v1) * 1024)))
        h = sorted(glob.glob(os.path.join(src, 'hair', q['chev'], '*.png')), key=lambda p: ('diff' not in p, len(p)))[0]; im = np.asarray(Image.open(h).convert('RGBA'), np.float32).copy(); l = im[..., :3].mean(2, keepdims=True) / 255; l = (l - l.min()) / (np.percentile(l, 99) - l.min() + 1e-6); im[..., :3] = np.clip(l, 0, 1.2) * np.array([150, 104, 66] if nom == 'homme' else [120, 70, 40]) + np.array([26, 17, 11]); met('cheveux', Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)))
        met('yeux', Image.open(os.path.join(src, 'eyes', 'materials', 'brown_eye.png' if nom == 'homme' else 'green_eye.png'))); met('sourcils', Image.open(glob.glob(os.path.join(src, 'eyebrows', q['sourc'], '*.png'))[0])); met('cils', Image.open(sorted(glob.glob(os.path.join(src, 'eyelashes', 'eyelashes01', '*.png')))[0]))
        b = np.array(A); on = b[..., 3] > 100
        for z in ('cheveux', 'sourcils', 'cils'): u0, u1, v0, v1 = ZONE[z]; s = (slice(int((1 - v1) * 1024), int((1 - v0) * 1024)), slice(int(u0 * 1024), int(u1 * 1024))); r, o = b[s], on[s]; r[~o, :3] = r[o, :3].mean(0) if o.any() else 30
        Image.fromarray(b).save(os.path.join(MOD, nom + '_t.webp'), quality=86, method=6, exact=True)
    for s in 'cn':  # tissus côte à côte : toile de fibre à gauche, peau tannée à droite
        A = Image.new('RGB', (1024, 512))
        for i, n in enumerate(('hessian_230', 'brown_leather')): A.paste(Image.open(os.path.join(ph, f'{n}_{s}.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS), (i * 512, 0))
        A.save(os.path.join(MOD, f'tissu_{s}.webp'), quality=86, method=6)
    print('textures écrites')

def modele(nom, src, vue=None):
    import bpy, bmesh, math, numpy as np
    from mathutils import Vector as V, Matrix
    if os.environ.get('PYLIB'):  # Blender allégé : modules manquants
        import types; sys.modules['asyncio'] = types.ModuleType('asyncio'); sys.path += [os.environ['PYLIB'], os.path.dirname(os.environ['PYLIB'])]
        try: import bpy.utils.previews
        except ImportError:
            class Vues(dict):
                def load(s, n, *k): s[n] = types.SimpleNamespace(icon_id=0); return s[n]
                def close(s): pass
            m = types.ModuleType('bpy.utils.previews'); m.new = Vues; m.remove = lambda *k: None; sys.modules['bpy.utils.previews'] = m; bpy.utils.previews = m
    bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
    from bl_ext.user_default.mpfb.services.humanservice import HumanService as Hu
    from bl_ext.user_default.mpfb.services.targetservice import TargetService as Ta
    q = QUI[nom]; R = np.random.default_rng(4)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    base = Hu.create_human(macro_detail_dict=dict(gender=q['genre'], age=.55, muscle=q['muscle'], weight=q['poids'], proportions=.78, height=.56, cupsize=.42, firmness=.6, race=dict(caucasian=q['race'][0], african=q['race'][1], asian=q['race'][2])), feet_on_ground=True, scale=.1)
    for f, w in q['traits'].items():
        try: Ta.load_target(base, Ta.target_full_path(f), weight=w)
        except Exception as e: print('trait', f, e)
    rig = Hu.add_builtin_rig(base, 'game_engine'); P = {}
    for n, f, k in (('cheveux', f"hair/{q['chev']}/{q['chev']}.mhclo", 'Hair'), ('yeux', 'eyes/low-poly/low-poly.mhclo', 'Eyes'), ('cils', 'eyelashes/eyelashes01/eyelashes01.mhclo', 'Eyelashes'), ('sourcils', f"eyebrows/{q['sourc']}/{q['sourc']}.mhclo", 'Eyebrows')): P[n] = Hu.add_mhclo_asset(os.path.join(src, f), base, asset_type=k, subdiv_levels=0)
    OS = [b.name for b in rig.data.bones]; PAR = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}; TETE = {b.name: rig.matrix_world @ b.head_local for b in rig.data.bones}; BOUT = {b.name: rig.matrix_world @ b.tail_local for b in rig.data.bones}; print(OS)
    def plat(o):  # formes appliquées, sans os ni masque
        for m in o.modifiers: m.show_viewport = m.type not in ('ARMATURE', 'MASK', 'SUBSURF')
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.transform(o.matrix_world); return me
    G = {g.index: g.name for g in base.vertex_groups}; me = plat(base); n = len(me.vertices); co = np.array([v.co[:] for v in me.vertices]); no = np.array([v.normal[:] for v in me.vertices]); gr = [{G[g.group]: g.weight for g in v.groups if g.group in G} for v in me.vertices]; corps = np.array(['body' in g for g in gr]); coll = np.array(['helper-tights' in g for g in gr]); jupe = np.array(['helper-skirt' in g for g in gr]); sou = lambda L: np.array([sum(w for k, w in g.items() if k in L) for g in gr])
    bras = sou([k for k in OS if any(x in k for x in ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]); main = sou([k for k in OS if any(x in k for x in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]); avb = sou([k for k in OS if 'lowerarm' in k]); tete = sou(['head']); cou = sou(['neck_01']); jamb = sou([k for k in OS if any(x in k for x in ('thigh', 'calf', 'foot', 'ball'))]); pied = sou([k for k in OS if 'foot' in k or 'ball' in k])
    Z = {k: TETE[k].z for k in OS}; ent = Z['thigh_l'] - .075; tai = Z['spine_01'] + .03; gen = Z['calf_l']; chev = Z['foot_l']; epa = Z['upperarm_l']; z = co[:, 2]; print('repères', round(ent, 2), round(tai, 2), round(gen, 2), round(chev, 2), round(epa, 2), 'taille', round(z[corps].max(), 2))
    FA = [tuple(p.vertices) for p in me.polygons]; uvb = me.uv_layers[0].data; PIE = []; fc = lambda m: [i for i, f in enumerate(FA) if all(m[j] for j in f)]
    def piece(nm, masque, pousse=.006, ep=.005, teinte=(1, 1, 1), tissu=0, lis=2, frange=0, bords=None, evase=0, bosse=0, forme=None):
        """taille un vêtement dans une surface du corps : copie, écarte, épaissit, ourle, et coud une frange"""
        L = fc(masque); ids = sorted({j for i in L for j in FA[i]}); ix = {j: k for k, j in enumerate(ids)}; bm = bmesh.new(); lay = bm.verts.layers.int.new('src'); vs = []
        for j in ids: v = bm.verts.new(co[j] + no[j] * pousse); v[lay] = j; vs.append(v)
        for i in L: bm.faces.new([vs[ix[j]] for j in FA[i]])
        bm.normal_update()
        for _ in range(lis): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        b = [v for v in bm.verts if v.is_boundary]
        for _ in range(6):  # ourlets réguliers
            N = {v: sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), V()) / max(1, sum(e.is_boundary for e in v.link_edges)) for v in b}
            for v in b: v.co = v.co.lerp(N[v], .5)
        bm.normal_update(); z0 = min(v.co.z for v in bm.verts); z1 = max(v.co.z for v in bm.verts)
        for v in bm.verts:
            a = v.co; pl = math.sin(math.atan2(a.y, a.x) * 23 + a.z * 9) * bosse; v.co = a + v.normal * (pl + evase * ((z1 - a.z) / (z1 - z0 + 1e-6)) ** 2 + (forme(a) if forme else 0))
        bm.normal_update(); base_ = [(v.co.copy(), v.normal.copy(), v[lay], v.is_boundary) for v in bm.verts]; F = [[v.index for v in f.verts] for f in bm.faces]; bm.verts.index_update(); F = [[v.index for v in f.verts] for f in bm.faces]; B_ = [(e.verts[0].index, e.verts[1].index, e.link_faces[0]) for e in bm.edges if e.is_boundary]; B_ = [(a, b) if any(list(c_.verts)[k].index == a and list(c_.verts)[(k + 1) % len(c_.verts)].index == b for k in range(len(c_.verts))) else (b, a) for a, b, c_ in B_]
        v_ = [x[0] for x in base_]; s_ = [x[2] for x in base_]; k = len(v_); v_ += [x[0] - x[1] * ep for x in base_]; s_ += s_[:k]; c_ = [np.array(teinte) * (.62 if x[3] else 1) * R.uniform(.9, 1.06) for x in base_]; c_ += [c * .4 for c in c_[:k]]; F2 = [f for f in F] + [(b, a, a + k, b + k) for a, b in B_]
        if frange:
            for a, b in B_:
                if v_[a].z > z0 + (z1 - z0) * .35 and nm not in ('t_peau',): continue
                for t in (0, .5): p = v_[a].lerp(v_[b], t); r = v_[a].lerp(v_[b], t + .42); l = frange * R.uniform(.6, 1.15); nn = base_[a][1]; i = len(v_); d = V((0, 0, -l)) + nn * .012; v_ += [p, r, p.lerp(r, .8) + d, p.lerp(r, .2) + d]; s_ += [s_[a], s_[b], s_[b], s_[a]]; c_ += [np.array(teinte) * .8] * 2 + [np.array(teinte) * 1.1] * 2; F2 += [(i, i + 1, i + 2, i + 3)]
        bm.free(); PIE.append((nm, v_, F2, s_, c_, tissu)); return ids
    homme = q['genre'] > .5; lib = coll if coll.any() else corps; dess = lib & (z > ent - .07) & (z < tai - .01) & (bras < .2); piece('dessous', dess, .003, .004, (.62, .55, .44), 0, 3)
    bande = lib & (bras < .25) & (z > Z['spine_03'] - .035) & (z < epa - .045)
    if not homme: piece('dessous2', bande, .004, .004, (.62, .55, .44), 0, 2)
    piece('t_fibre', lib & (bras < .42) & (z > ent + .06) & (cou < .35) & (z < epa + .06), .011, .006, (.95, .86, .62), 0, 4, .05, bosse=.0025); piece('j_fibre', jupe & (z > gen + .1) & (z < tai), .006, .006, (.85, .74, .5), 0, 2, .08, evase=.03, bosse=.006); piece('p_fibre', corps & (z < chev - .035), .006, .006, (.8, .68, .45), 0, 1)
    piece('t_peau', lib & (main < .15) & (z > ent - .03) & (cou < .6) & (z < epa + .085), .019, .01, (1, .92, .82), 1, 5, .06, bosse=.003); piece('j_peau', lib & (jamb > .05) & (z < tai) & (z > chev + .03), .013, .007, (.8, .7, .6), 1, 3, bosse=.002); piece('p_peau', corps & (z < chev + .24) & (jamb > .5), .024, .01, (.72, .6, .5), 1, 16)
    av = -co[:, 1] + co[tete > .9][:, 1].mean(); hz = z[corps].max(); visage = (no[:, 1] < -.25) & (z > hz - .235) & (z < hz - .045) & (np.abs(co[:, 0]) < .078); piece('h_peau', corps & ((tete > .5) | (cou > .45)) & ~visage & (z < hz + 1), .024, .012, (.9, .8, .7), 1, 5, bosse=.003)
    def anneau(nm, masque, z0, h, ep, teinte, tissu, poil=0, ecart=.004, axe=None, n_=40):
        """ceinture, lanière ou col de fourrure : suit le tour du corps à une hauteur (ou en travers du membre, axe)"""
        pts = co[masque]; idx = np.nonzero(masque)[0]; A_ = np.array(axe if axe is not None else (0, 0, 1.)); A_ /= np.linalg.norm(A_); h_ = pts @ A_; S_ = np.abs(h_ - z0) < .035; c = pts[S_].mean(0); u = np.cross(A_, (0, 1, 0.01)); u /= np.linalg.norm(u); w = np.cross(A_, u); d = pts[S_] - c; an = np.arctan2(d @ w, d @ u); ra = np.hypot(d @ w, d @ u); iS = idx[S_]; v_, f_, s_, c_ = [], [], [], []; rr = []
        for j in range(n_): a = j / n_ * 2 * math.pi - math.pi; k = np.abs((an - a + math.pi) % (2 * math.pi) - math.pi) < .2; rr.append(ra[k].max() if k.any() else ra.max())
        rr = np.array(rr); rr = (np.roll(rr, 1) + rr * 2 + np.roll(rr, -1)) / 4 + ecart; pr = ((-h / 2, 0), (-h / 2, ep), (h / 2, ep), (h / 2, 0))
        for j in range(n_):
            a = j / n_ * 2 * math.pi - math.pi; di = u * math.cos(a) + w * math.sin(a); q0 = c - A_ * (c @ A_) + A_ * z0; near = int(iS[np.argmin(((pts[S_] - (q0 + di * rr[j])) ** 2).sum(1))])
            for e, t in pr: v_.append(V(q0 + di * (rr[j] + t) + A_ * e)); s_.append(near); c_.append(np.array(teinte) * (1 if t else .5) * R.uniform(.9, 1.1))
            for e in range(4): f_.append((j * 4 + e, (j + 1) % n_ * 4 + e, (j + 1) % n_ * 4 + (e + 1) % 4, j * 4 + (e + 1) % 4))
            if poil:
                for _ in range(9): b = a + R.uniform(0, 2 * math.pi / n_); db = u * math.cos(b) + w * math.sin(b); t = R.uniform(-.5, .5); p0 = q0 + db * (rr[j] + ep * .6) + A_ * (h * t); tip = p0 + (db * .8 + A_ * (t * 1.3 + R.uniform(-.5, .2)) + np.cross(A_, db) * R.uniform(-.5, .5)) * poil * R.uniform(.6, 1.2); sd = np.cross(A_, db) * .009; i = len(v_); v_ += [V(p0 - sd), V(p0 + sd), V(tip)]; s_ += [near] * 3; c_ += [np.array(teinte) * .6] * 2 + [np.array(teinte) * 1.5]; f_.append((i, i + 1, i + 2))
        PIE.append((nm, v_, f_, s_, c_, tissu))
    def joint(nm, k):
        """réunit les k derniers morceaux à la pièce du même nom"""
        L = [p for p in PIE if p[0] == nm]; v_, f_, s_, c_, t_ = [], [], [], [], []
        for p in L: b = len(v_); t_ += p[5] if isinstance(p[5], list) else [p[5]] * len(p[2]); v_ += p[1]; f_ += [tuple(j + b for j in f) for f in p[2]]; s_ += p[3]; c_ += p[4]
        PIE[:] = [p for p in PIE if p[0] != nm] + [(nm, v_, f_, s_, c_, t_)]
    tronc = lib & (bras < .3) & (cou < .5); cv = lambda k: co[:, 0] * k > 0
    anneau('j_fibre', tronc, tai - .02, .035, .007, (.55, .4, .22), 0, ecart=.008); anneau('t_fibre', lib & (bras < .3) & (cou < .6), epa + .035, .02, .006, (.6, .45, .25), 0, ecart=.006)
    for nm, h, e in (('t_peau', .045, .016),): anneau(nm, tronc, tai + .0, h, .008, (.42, .3, .22), 1, ecart=e)
    anneau('t_peau', lib & ((cou > .3) | (tete > .01)) & (z > epa), epa + .07, .05, .018, (1.5, 1.25, 1), 1, .038, .008); 
    for sg, l in ((1, 'l'), (-1, 'r')):
        ax = np.array(TETE['hand_' + l] - TETE['lowerarm_' + l]); ax /= np.linalg.norm(ax); anneau('t_peau', corps & cv(sg) & (avb > .5), float(np.array(TETE['hand_' + l]) @ ax) - .04, .045, .012, (1.5, 1.25, 1), 1, .026, .012, ax, 20); ja = corps & cv(sg) & (jamb > .6) & (bras < .1)
        anneau('p_peau', ja, chev + .22, .05, .012, (1.5, 1.25, 1), 1, .028, .014, None, 22); anneau('p_peau', ja, chev + .1, .014, .008, (.35, .25, .18), 1, 0, .013, None, 22); anneau('p_peau', ja, chev + .05, .014, .008, (.35, .25, .18), 1, 0, .013, None, 22); anneau('p_fibre', ja, chev + .035, .012, .006, (.5, .36, .2), 0, 0, .004, None, 20); anneau('j_peau', ja, gen + .0, .04, .005, (.55, .42, .34), 1, 0, .008, None, 22)
    sac = co[tronc & (np.abs(z - tai) < .03)]; k = sac[np.argmax(sac[:, 0] * .8 - sac[:, 1] * .5)]; near = int(np.argmin(((co - k) ** 2).sum(1) + (~tronc) * 9)); v_ = []; f_ = []  # bourse à la ceinture
    for i in range(7):
        t = i / 6; rr_ = .05 * math.sin(math.pi * (t * .8 + .12)) ** .6
        for j in range(12): a = j / 12 * 2 * math.pi; v_.append(V((k[0] + .03 + math.cos(a) * rr_ * .7, k[1] + math.sin(a) * rr_, tai - .01 - t * .13)))
        if i: f_ += [((i - 1) * 12 + j, (i - 1) * 12 + (j + 1) % 12, i * 12 + (j + 1) % 12, i * 12 + j) for j in range(12)]
    for nm, ti, cc in (('t_peau', 1, (.6, .45, .34)), ('j_fibre', 0, (.6, .46, .28))): PIE.append((nm, list(v_), list(f_), [near] * len(v_), [np.array(cc) * (1.1 - i / len(v_) * .5) for i in range(len(v_))], ti))
    for nm in ('t_peau', 'p_peau', 'p_fibre', 'j_fibre', 't_fibre', 'j_peau'): joint(nm, 0)
    # ---- le Moyen Âge : mailles et fer, puis plates d'acier (2 mailles, 3 plaque, 4 cuir sous le métal)
    def grille(nm, P_, ep, teinte, st, poids):
        """une tôle : grille de points, épaissie vers l'intérieur, chaque point suit le point du corps le plus proche"""
        a, b = len(P_), len(P_[0]); X = np.array(P_, float); du = np.gradient(X, axis=0); dv = np.gradient(X, axis=1); N_ = np.cross(du, dv); N_ /= np.linalg.norm(N_, axis=2, keepdims=True) + 1e-9; c = X.reshape(-1, 3).mean(0); N_ *= np.sign(((X - c) * N_).sum()) or 1; idx = np.nonzero(poids)[0]; f = lambda i, j: i * b + j; v_ = [V(p) for p in X.reshape(-1, 3)] + [V(p) for p in (X - N_ * ep).reshape(-1, 3)]; k = a * b; s_ = [int(idx[np.argmin(((co[idx] - np.array(p)) ** 2).sum(1))]) for p in v_[:k]]; F_ = []
        for i in range(a - 1):
            for j in range(b - 1): F_ += [(f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)), (k + f(i, j), k + f(i, j + 1), k + f(i + 1, j + 1), k + f(i + 1, j))]
        for i in range(a - 1): F_ += [(f(i, 0), k + f(i, 0), k + f(i + 1, 0), f(i + 1, 0)), (f(i, b - 1), f(i + 1, b - 1), k + f(i + 1, b - 1), k + f(i, b - 1))]
        for j in range(b - 1): F_ += [(f(0, j), f(0, j + 1), k + f(0, j + 1), k + f(0, j)), (f(a - 1, j), k + f(a - 1, j), k + f(a - 1, j + 1), f(a - 1, j + 1))]
        bd = [(1.25 if i in (0, a - 1) or j in (0, b - 1) else R.uniform(.9, 1.02)) for i in range(a) for j in range(b)]; PIE.append((nm, v_, F_, s_ * 2, [np.array(teinte) * x for x in bd] + [np.array(teinte) * .35] * k, st))
    def tour(c, ax, dev, r, h0, h1, an, prof, n_=22, m_=7, ov=1.):
        """bande bombée autour d'un axe : dev = le côté couvert, an = demi-angle, prof(u) = rayon le long de la bande"""
        ax = np.array(ax, float); ax /= np.linalg.norm(ax); d = np.array(dev, float); d -= ax * (d @ ax); d /= np.linalg.norm(d); w = np.cross(ax, d); return [[np.array(c) + ax * (h0 + (h1 - h0) * i / (m_ - 1)) + (d * math.cos(t) + w * math.sin(t) * ov) * r * prof(i / (m_ - 1)) for t in [(-1 + 2 * j / (n_ - 1)) * an for j in range(n_)]] for i in range(m_)]
    def moule(c, ax, dev, h0, h1, an, marge, masque, prof=lambda u: 1, n_=24, m_=12, lis=3, centre=0):
        """comme tour, mais épouse le corps : rayon mesuré dans chaque direction, puis lissé ; an peut dépendre de la hauteur"""
        ax = np.array(ax, float); ax /= np.linalg.norm(ax); d = np.array(dev, float); d -= ax * (d @ ax); d /= np.linalg.norm(d); w = np.cross(ax, d); c = np.array(c, float); q_ = co[masque] - c; h = q_ @ ax; t_ = np.arctan2(q_ @ w, q_ @ d); r_ = np.hypot(q_ @ w, q_ @ d); an_ = an if callable(an) else (lambda u: an); G_ = np.zeros((m_, n_)); A2 = np.zeros((m_, n_))
        for i in range(m_):
            for j in range(n_):
                u = i / (m_ - 1); A2[i, j] = (-1 + 2 * j / (n_ - 1)) * an_(u); k = (np.abs(h - (h0 + (h1 - h0) * u)) < .035) & (np.abs((t_ - A2[i, j] + math.pi) % (2 * math.pi) - math.pi) < .28); G_[i, j] = r_[k].max() if k.any() else np.nan
        G_[np.isnan(G_)] = np.nanmean(G_)
        for _ in range(lis): E2 = np.pad(G_, 1, mode='edge'); G_ = (E2[1:-1, 1:-1] * 2 + E2[:-2, 1:-1] + E2[2:, 1:-1] + E2[1:-1, :-2] + E2[1:-1, 2:]) / 6
        return [[c + ax * (h0 + (h1 - h0) * i / (m_ - 1)) + (d * math.cos(A2[i, j]) + w * math.sin(A2[i, j])) * (G_[i, j] + marge) * (prof(i / (m_ - 1)) + centre * math.exp(-(A2[i, j] / .13) ** 2)) for j in range(n_)] for i in range(m_)]
    FE, AC, CU, MA = (.5, .48, .46), (.74, .75, .77), (.34, .22, .15), (.52, .51, .5); bm_t = lib & (main < .15) & (z > ent - .03) & (cou < .6) & (z < epa + .085); jmb = lib & (jamb > .05) & (z < tai) & (z > chev + .03); pd = corps & (z < chev + .24) & (jamb > .5); ttr = corps & ((tete > .5) | (cou > .45)); ry = lambda m, k: float(np.percentile(np.hypot(co[m][:, 0] - k[0], co[m][:, 1] - k[1]), 92))
    for nm in ('t_fer', 't_acier'): piece(nm, bm_t, .02, .008, MA, 2, 5, bosse=.002)
    for nm, e_ in (('t_fer', .2), ('t_acier', .3)): piece(nm, jupe & (z > gen + e_) & (z < tai + .01), .014, .007, MA, 2, 2, evase=.03, bosse=.005)
    for nm in ('j_fer', 'j_acier'): piece(nm, jmb, .014, .007, MA, 2, 3, bosse=.0015)
    for nm in ('p_fer', 'p_acier'): piece(nm, pd, .022, .01, CU, 4, 16)
    for nm in ('h_fer', 'h_acier'): piece(nm, ttr & ~visage, .018, .008, MA, 2, 5)
    anneau('t_fer', tronc, tai, .05, .008, CU, 4, ecart=.018); anneau('t_acier', tronc, tai + .005, .04, .008, CU, 4, ecart=.03); anneau('j_fer', tronc, tai - .02, .035, .006, CU, 4, ecart=.01)
    cr = co[corps & (z > hz - .1)].mean(0); hx, hy = np.abs(co[corps & (z > hz - .09) & (z < hz - .05)] - cr)[:, :2].max(0) + .02; cu = lambda t, r, h: cr * (1, 1, 0) + np.array([math.sin(t) * hx * r, -math.cos(t) * hy * r, h])
    # le casque : calotte conique à nervures, bandeau, nasal
    zb = hz - .09; cal = [(1.0, 0), (1.0, .03), (.97, .055), (.87, .085), (.68, .113), (.42, .137), (.16, .152), (.012, .158)]
    grille('h_fer', [[cu(t, r * (1 + .018 * max(0, math.cos(t * 4)) ** 30), zb + h) for t in np.linspace(-math.pi, math.pi, 65)] for r, h in cal], .006, FE, 3, tete > .9); grille('h_fer', [[cu(t, 1.03 + .02 * (i % 3 == 1), zb - .006 + i * .0125) for t in np.linspace(-math.pi, math.pi, 49)] for i in range(4)], .006, (.62, .58, .5), 3, tete > .9)
    grille('h_fer', [[cu(0, 1.05 + .07 * u, zb + .02 - .085 * u) + np.array([x * (.012 + .006 * u), .004 * abs(x) * 2, 0]) for x in np.linspace(-1, 1, 5)] for u in np.linspace(0, 1, 7)], .005, (.62, .58, .5), 3, tete > .9)
    # le heaume : une seule tôle, fente en T, arête au milieu
    za = hz - .245; H_ = [(.9, 0), (.88, .03), (.9, .06), (.95, .09), (.99, .12), (1.0, .145), (1.0, .158), (1.0, .185), (.96, .212), (.86, .236), (.69, .257), (.45, .273), (.18, .282), (.012, .284)]; th = sorted(set([round(x, 4) for x in np.linspace(-math.pi, math.pi, 57)] + [-.95, -.13, .13, .95])); hp = lambda t, r, h: cu(t, r * (1 + .1 * math.exp(-(t / .16) ** 2) * (h > .05) + (.05 if abs(t) < 1 and h < .14 else 0)), za + h)
    def heaume(t0, t1, i0, i1): T_ = [t for t in th if t0 - 1e-6 <= t <= t1 + 1e-6]; grille('h_acier', [[hp(t, *H_[i]) for t in T_] for i in range(i0, i1 + 1)], .006, AC, 3, tete > .9)
    heaume(-math.pi, -.95, 0, 6); heaume(.95, math.pi, 0, 6); heaume(-.95, -.13, 0, 4); heaume(.13, .95, 0, 4); heaume(-math.pi, math.pi, 6, 13)
    grille('h_acier', [[cr * (1, 1, 0) + np.array([x * (.005 + .002 * u), 0, za]) + np.array([0, -math.cos(a) * hy * 1.0, .17 + math.sin(a) * .118]) for x in (-1, -.4, .4, 1) for u in (1,)] for a in np.linspace(.1, math.pi - .1, 26)], .012, (.8, .68, .42), 3, tete > .9)
    # le plastron : taillé dans le torse, lissé, arête au milieu ; dossière comprise
    trc = lib & (bras < .25) & (cou < .25) & (z > tai - .05) & (z < epa + .05); c0_ = co[trc].mean(0) * (1, 1, 0); eg = lambda u: 1.5 if u < .5 else 1.5 - .85 * min(1, (u - .5) / .42) ** .8
    for dv_ in ((0, -1, 0), (0, 1, 0)): grille('t_acier', moule(c0_, (0, 0, 1), dv_, tai - .01, epa + .005, eg, .031, trc, lambda u: 1 + .03 * (u > .96) + .03 * (u < .05), 41, 22, 6, .09 if dv_[1] < 0 else -.03), .007, AC, 3, trc)
    for k in range(3): anneau('t_acier', tronc, tai - .035 - k * .042, .055, .006, AC, 3, ecart=.034 + k * .007, n_=48)
    for sg, l in ((1, 'l'), (-1, 'r')):
        S_ = np.array(TETE['upperarm_' + l]); E_ = np.array(TETE['lowerarm_' + l]); W_ = np.array(TETE['hand_' + l]); a1 = (E_ - S_) / np.linalg.norm(E_ - S_); a2 = (W_ - E_) / np.linalg.norm(W_ - E_); ha = np.array((sg * .35, 0, 1.)); bm_ = corps & cv(sg) & (bras > .3) & (main < .3); K_ = np.array(TETE['calf_' + l]); A_ = np.array(TETE['foot_' + l]); C_ = np.array(TETE['thigh_' + l]); ax2 = (A_ - K_) / np.linalg.norm(A_ - K_); ax1 = (K_ - C_) / np.linalg.norm(K_ - C_); jb = corps & cv(sg) & (jamb > .5); av_ = (sg * .12, -1, 0)
        grille('t_fer', tour(S_, a1, ha, .088, -.045, .085, 1.5, lambda u: .55 + .5 * math.sin(min(1, .15 + u * 1.0) * math.pi * .5), m_=9), .006, FE, 3, bm_)
        for k in range(3): grille('t_acier', tour(S_ + a1 * (k * .04 - .0), a1, ha, .104 - k * .007, -.06 if k == 0 else -.012, .05, 1.75 - k * .12, (lambda u: .42 + .6 * math.sin(min(1, .1 + u) * math.pi * .5)) if k == 0 else (lambda u: .97 + .06 * u), m_=9), .006, AC, 3, bm_)
        grille('t_acier', tour(E_, a2 * .5 + a1 * .5, (sg * .4, 1, .2), .066, -.05, .05, 1.5, lambda u: .8 + .26 * math.sin(u * math.pi), m_=9), .006, AC, 3, bm_); grille('t_acier', tour(E_, a2, (0, -1, .2), .0525, .065, np.linalg.norm(W_ - E_) - .02, 3.12, lambda u: 1.0 - .2 * u + .06 * (u > .93), m_=12, n_=28), .005, AC, 3, bm_); grille('t_fer', tour(E_, a2, (sg * .3, .5, 1), .052, .08, np.linalg.norm(W_ - E_) - .03, 1.5, lambda u: 1.0 - .2 * u, m_=8), .005, FE, 3, bm_)
        grille('j_acier', moule(C_, ax1, (sg * .25, -1, 0), .12, np.linalg.norm(K_ - C_) - .05, 1.35, .019, jb, lambda u: 1 + .04 * (u < .05)), .006, AC, 3, jb); grille('j_fer', tour(K_, ax1, av_, .074, -.06, .055, 1.35, lambda u: .82 + .24 * math.sin(u * math.pi), m_=9), .006, FE, 3, jb)
        for h0, h1, r_ in ((-.1, -.035, .078), (-.055, .055, .082), (.03, .095, .074)): grille('j_acier', tour(K_, ax1, av_, r_, h0, h1, 1.5, lambda u: .9 + .14 * math.sin(u * math.pi), m_=8), .006, AC, 3, jb)
        L_ = np.linalg.norm(A_ - K_); grille('p_acier', moule(K_, ax2, av_, .09, L_ - .03, 2.9, .03, jb, lambda u: 1 + .05 * (u < .05) + .06 * (u > .95), 34, 14, 3, .05), .006, AC, 3, jb); grille('p_fer', moule(K_, ax2, av_, L_ - .24, L_ - .05, 1.1, .034, jb, lambda u: 1 + .05 * (u < .08)), .005, FE, 3, jb)
        bo_ = lambda q: math.sqrt(max(.02, 1 - (max(0, q - .7) / .3) ** 2)); B_ = np.array(TETE['ball_' + l]); po = corps & cv(sg) & (z < chev + .05); fx = co[po]; lw = float(np.abs(fx[:, 0] - B_[0]).max()); y0, y1 = float(A_[1]) - .0, float(fx[:, 1].min()) - .03
        for nm, n_, t_ in (('p_acier', 6, AC), ('p_fer', 1, FE)):
            for k in range(n_):
                q0 = k / n_; q1 = (k + 1.25) / n_; 
                if nm == 'p_fer': q0, q1 = .62, 1.
                grille(nm, [[np.array([A_[0] + (B_[0] - A_[0]) * 1.25 * q + math.sin(t) * (lw + .028) * bo_(q), y0 + (y1 - y0) * min(1, q), .008 + math.cos(t) * ((chev + .05) * (1 - q) ** 1.15 + .058) * bo_(q)]) for t in np.linspace(-1.45, 1.45, 13)] for q in np.linspace(q0, min(1.0, q1), 5 if n_ > 1 else 9)], .005, t_, 3, po)
    for nm in ('t_fer', 't_acier', 'j_fer', 'j_acier', 'p_fer', 'p_acier', 'h_fer', 'h_acier'): joint(nm, 0)
    # chapeau tressé
    c0 = co[corps & (z > hz - .07)].mean(0); v_, F_, c_ = [], [], []
    for i, (r, dz) in enumerate(((.012, .19), (.06, .16), (.105, .1), (.122, .035), (.16, .012), (.22, -.008), (.27, -.03), (.266, -.036), (.16, .004), (.115, .028))):
        for j in range(36): a = j / 36 * 2 * math.pi; k = 1 + .012 * math.sin(j * 9); v_.append(V((c0[0] + math.cos(a) * r * k, c0[1] + math.sin(a) * r * 1.08 * k + .012, hz - .045 + dz + .006 * math.sin(a * 3) * (r > .2)))); c_.append(np.array([1, .88, .6]) * (.75 + .3 * (i % 2)) * (.5 if i > 6 else 1))
        if i: F_ += [((i - 1) * 36 + j, i * 36 + j, i * 36 + (j + 1) % 36, (i - 1) * 36 + (j + 1) % 36) for j in range(36)]
    PIE.append(('h_fibre', v_, F_, None, c_, 0))
    # ---- assemblage : tout tourné vers +x, poids des os gardés
    T = Matrix.Rotation(math.pi / 2, 4, 'Z'); A = bpy.data.armatures.new('os'); arm = bpy.data.objects.new('os', A); bpy.context.scene.collection.objects.link(arm); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); E = {}
    for k in OS: e = A.edit_bones.new(k); e.head = T @ TETE[k]; e.tail = T @ BOUT[k]; e.parent = E.get(PAR[k]); E[k] = e
    bpy.ops.object.mode_set(mode='OBJECT'); mats = {}
    def mat(k):
        if k not in mats: m = bpy.data.materials.new(k); m.use_nodes = True; mats[k] = m
        return mats[k]
    def ajoute(nm, v, f, uv, poids, col, m):
        d = bpy.data.meshes.new(nm); d.from_pydata([tuple(T @ V(p)) for p in v], [], f); d.materials.append(mat(m)); l = d.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.array(uv, np.float32).ravel()); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); o = bpy.data.objects.new(nm, d); bpy.context.scene.collection.objects.link(o)
        a = d.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.array(col, np.float32).reshape(-1, 3), np.ones((len(v), 1))], 1).astype(np.float32).ravel()); gg = {k: o.vertex_groups.new(name=k) for k in OS}
        for i, w in enumerate(poids):
            t = sorted(((x, k) for k, x in w.items() if k in gg), reverse=True)[:4]; s = sum(x for x, _ in t) or 1
            if not t: t = [(1, 'head')]
            for x, k in t: gg[k].add([i], x / s, 'REPLACE')
        o.parent = arm; o.modifiers.new('os', 'ARMATURE').object = arm; d.update(); return o
    cache = dess | (bande if not homme else np.zeros(n, bool)); zc = np.zeros(n, bool); D2 = (corps & (bras < .2) & (z > ent - .05) & (z < tai - .035)) | (corps & (bras < .25) & (z > Z['spine_03'] - .01) & (z < epa - .07) if not homme else np.zeros(n, bool)); Lc = [i for i in fc(corps) if not all(D2[j] for j in FA[i])]; ids = sorted({j for i in Lc for j in FA[i]}); ix = {j: k for k, j in enumerate(ids)}; out = []
    out.append(ajoute('corps', [co[j] for j in ids], [[ix[j] for j in FA[i]] for i in Lc], [uvb[l].uv[:] for i in Lc for l in me.polygons[i].loop_indices], [gr[j] for j in ids], [(float(z[j] < chev + .2 and jamb[j] > .5), float(jamb[j] > .3 and z[j] < tai), float(bras[j] > .2 and main[j] < .5 or (z[j] > ent and cou[j] < .5 and jamb[j] < .5 and tete[j] < .3 and main[j] < .2))) for j in ids], 'corps'))
    im = bpy.data.images.new('masque', 1024, 1024); pix = np.zeros((1024, 1024, 4), np.float32); pix[..., 3] = 1; yy, xx = np.mgrid[0:1024, 0:1024]
    for i in Lc:  # peau gardée : seulement ce qui se voit
        U = np.array([uvb[l].uv[:] for l in me.polygons[i].loop_indices]) * 1024; a, b = np.floor(U.min(0)).astype(int) - 1, np.ceil(U.max(0)).astype(int) + 2; a = np.maximum(a, 0); sx, sy = xx[a[1]:b[1], a[0]:b[0]] + .5, yy[a[1]:b[1], a[0]:b[0]] + .5; S = [(U[(k + 1) % len(U)][0] - U[k][0]) * (sy - U[k][1]) - (U[(k + 1) % len(U)][1] - U[k][1]) * (sx - U[k][0]) for k in range(len(U))]; ok = np.all([s >= -2.5 * np.linalg.norm(U[(k + 1) % len(U)] - U[k]) for k, s in enumerate(S)], 0) | np.all([s <= 2.5 * np.linalg.norm(U[(k + 1) % len(U)] - U[k]) for k, s in enumerate(S)], 0); pix[a[1]:b[1], a[0]:b[0], :3][ok] = 1
    im.pixels.foreach_set(pix.ravel()); im.filepath_raw = os.path.join(BR, nom + '_masque.png'); im.file_format = 'PNG'; im.save()
    for k, o in P.items():
        m = plat(o); u0, u1, v0, v1 = ZONE[k]; g2 = {g.index: g.name for g in o.vertex_groups}; w = [{g2[g.group]: g.weight for g in v.groups} for v in m.vertices]; out.append(ajoute(k, [v.co for v in m.vertices], [tuple(p.vertices) for p in m.polygons], [(u0 + (u1 - u0) * (m.uv_layers[0].data[l].uv[0] % 1.0001), v0 + (v1 - v0) * (m.uv_layers[0].data[l].uv[1] % 1.0001)) for p in m.polygons for l in p.loop_indices], w if k == 'cheveux' and q['chev'] == 'braid01' else [{'head': 1}] * len(w), np.ones((len(w), 3)), 'tete'))
    for nm, v_, F_, s_, c_, ti in PIE:
        uv = []; tl = ti if isinstance(ti, list) else [ti] * len(F_)
        for f, st in zip(F_, tl):
            p = [v_[j] for j in f]; nn = (p[1] - p[0]).cross(p[2] - p[0]); ax = max(range(3), key=lambda k: abs(nn[k])); ot = [k for k in range(3) if k != ax]; uv += [(x[ot[0]] / .42 + {3: 50, 4: -50}.get(st, 0), x[ot[1]] / .42) for x in p]
        o = ajoute(nm, v_, F_, uv, [gr[j] for j in s_] if s_ else [{'head': 1}] * len(v_), c_, 'metal' if max(tl) > 1 else 'peau' if max(tl) else 'fibre'); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); out.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in [arm] + out: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(BR, nom + '.glb'), use_selection=True, export_format='GLB', export_animations=False, export_skins=True, export_vertex_color='ACTIVE', export_yup=True); print('écrit', nom, [(o.name, len(o.data.polygons)) for o in out])
    if vue:
        for o in [base, rig] + list(P.values()): o.hide_render = True
        for k, c in (('corps', (.55, .36, .26)), ('tete', (.12, .07, .04)), ('fibre', (.42, .33, .19)), ('peau', (.22, .12, .06)), ('metal', (.5, .5, .52))):
            if k in mats: mats[k].node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*c, 1); mats[k].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
        import importlib; sys.path.insert(0, ICI); from sculpt import photo
        for i, su in enumerate(('dessous', 'fibre', 'peau', 'fer', 'acier')):
            for o in out: o.hide_render = (o.name[:2] in ('h_', 't_', 'j_', 'p_') and not o.name.endswith('_' + su)) or (o.name.startswith('dessous') and i > 0)
            photo(f'{nom}_{i}', (0, 0, .93), 4.6, .08, -.5, 26, 520, 900, 24, vue)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if a[0] == 'textures': textures(*a[1:])
    else: modele(*a)
