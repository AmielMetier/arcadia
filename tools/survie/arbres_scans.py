"""Arbres et plantes du jeu tirés des scans de Poly Haven (voir scans.py), allégés en deux finesses.
  blender -b --factory-startup -P tools/survie/arbres_scans.py -- <nom du jeu>...   -> survival/models/brut/v_<nom>.glb, puis  python tools/survie/emballer.py v_<nom>
Une feuille scannée (des dizaines de triangles) devient un rectangle posé à la même place, avec la même image : on garde le dessin, pas le poids.
Pièces : b<v><l> bois, f<v><l> feuilles (v variante, l finesse : 0 près, 1 loin). Couleur des sommets : r ombre du houppier, g souplesse au vent, b tirage de la feuille."""
import bpy, sys, os, math, numpy as np
from mathutils import Matrix
ICI = os.path.dirname(os.path.abspath(__file__)); BR = os.path.normpath(os.path.join(ICI, '..', '..', 'survival', 'models', 'brut')); PH = os.path.join(BR, 'ph')
# src scan, mailles retenues (rang), h hauteur voulue (m), lar largeur, bois / feuil : triangles voulus (près, loin), gros : agrandissement des feuilles, bas : ce qu'on enterre (part de la hauteur)
LISTE = {
    'jungle': [dict(src='jacaranda_tree', h=15, lar=.66, plus=1.15, fut=(.28, 1.7), bois=(5200, 900), feuil=(26000, 5200), arr=.55), dict(src='island_tree_01', h=13, lar=.8, plus=1.5, fut=(.24, 2.6), bois=(4200, 800), feuil=(24000, 5000), bas=.03, arr=.55)],
    'feuillu': [dict(src='island_tree_01', h=8.2, lar=1, plus=1.3, fut=(.2, 1.35), bois=(3800, 700), feuil=(20000, 4200), bas=.03, arr=.5), dict(src='jacaranda_tree', h=8.6, lar=.75, plus=1.1, bois=(4200, 800), feuil=(22000, 4400), arr=.5)],
    'mangrove': [dict(src='island_tree_02', h=5.8, lar=.95, plus=1.25, bois=(4200, 800), feuil=(18000, 3600), bas=.045, arr=.5)],
    'buisson': [dict(src='searsia_lucida', mai=[i], h=h, lar=l, bois=(700, 140), feuil=(4200, 800), arr=.5) for i, h, l in ((3, 1.25, 1.15), (4, 1.05, 1.1), (2, 1.45, 1))],
    'acacia': [dict(src='tree_small_02', h=6.6, lar=1.1, plus=1.35, bois=(4200, 800), feuil=(22000, 4200), arr=.45)],
    'sapin': [dict(src='fir_sapling_medium', mai=[i], h=h, lar=.95, bois=(2600, 500), feuil=(11000, 2200), arr=.35, rameaux=[(.311, .402, .643, .78), (.636, .455, .955, .83), (.655, .04, .94, .368)]) for i, h in ((0, 12.5), (1, 11.5), (2, 10))],
}
def comps(nv, E):
    """numéro de morceau de chaque sommet"""
    l = np.arange(nv)
    while True:
        a = l[E[:, 0]]; b = l[E[:, 1]]; m = np.minimum(a, b); n = l.copy(); np.minimum.at(n, E[:, 0], m); np.minimum.at(n, E[:, 1], m); np.minimum.at(n, a, m); np.minimum.at(n, b, m); n = n[n]; n = n[n]
        if (n == l).all(): return np.unique(l, return_inverse=True)[1]
        l = n
def tab(me):
    me.calc_loop_triangles(); n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); t = len(me.loop_triangles); T = np.empty(t * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); L = np.empty(t * 3, np.int32); me.loop_triangles.foreach_get('loops', L); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); M = np.empty(t, np.int32); me.loop_triangles.foreach_get('material_index', M)
    return co.reshape(-1, 3).astype(np.float64), T.reshape(-1, 3), uv.reshape(-1, 2)[L].reshape(-1, 3, 2), M
def rectangles(co, T, UV):
    """chaque feuille -> centre, deux axes (pour un pas de 1 en u et v), cadre uv, surface"""
    used, inv = np.unique(T, return_inverse=True); inv = inv.reshape(-1, 3); c = comps(len(used), np.concatenate([inv[:, [0, 1]], inv[:, [1, 2]]])); g = c[inv[:, 0]]; n = g.max() + 1; G = np.repeat(g, 3); P = co[T].reshape(-1, 3); u = UV.reshape(-1, 2).astype(np.float64); nb = np.bincount(G, minlength=n).astype(float)
    mu = np.stack([np.bincount(G, u[:, k], n) for k in (0, 1)], 1) / nb[:, None]; mp = np.stack([np.bincount(G, P[:, k], n) for k in range(3)], 1) / nb[:, None]; du = u - mu[G]; dp = P - mp[G]
    S = np.stack([np.bincount(G, du[:, i] * du[:, j], n) for i, j in ((0, 0), (0, 1), (1, 1))], 1); det = S[:, 0] * S[:, 2] - S[:, 1] ** 2; X = np.stack([np.stack([np.bincount(G, du[:, i] * dp[:, k], n) for k in range(3)], 1) for i in (0, 1)], 1); ok = det > 1e-16; d = np.where(ok, det, 1)[:, None]
    A = (S[:, 2, None] * X[:, 0] - S[:, 1, None] * X[:, 1]) / d; B = (S[:, 0, None] * X[:, 1] - S[:, 1, None] * X[:, 0]) / d; r = dp - A[G] * du[:, :1] - B[G] * du[:, 1:]; er = np.sqrt(np.bincount(G, (r ** 2).sum(1), n) / nb); ta = np.sqrt(np.bincount(G, (dp ** 2).sum(1), n) / nb)
    lo = np.full((n, 2), 1e9); hi = np.full((n, 2), -1e9); np.minimum.at(lo, G, u); np.maximum.at(hi, G, u); e1, e2 = co[T[:, 1]] - co[T[:, 0]], co[T[:, 2]] - co[T[:, 0]]; ai = np.bincount(g, np.linalg.norm(np.cross(e1, e2), axis=1) / 2, n)
    print('   feuilles', n, 'triangles par feuille', round(len(T) / n, 1), 'écart moyen', round(float(np.median(er / (ta + 1e-9))), 3)); return dict(p=mp, A=A, B=B, mu=mu, lo=lo, hi=hi, ok=ok & (ta > 1e-5), er=er / (ta + 1e-9), ai=ai)
def rameaux(RR, c, h, UVs, n, R):
    """scan fait aiguille par aiguille : on pose des rameaux photographiés là où elles sont, le long de leur branche"""
    from mathutils.kdtree import KDTree
    P = RR['p'][RR['ok']]; P = P[R.choice(len(P), min(len(P), 40000), replace=False)]; k = KDTree(len(P)); [k.insert(q, i) for i, q in enumerate(P)]; k.balance(); ids = R.choice(len(P), n, replace=False); A, B, mu, lo, hi, Q = ([] for _ in range(6))
    for i in ids:
        v = P[[x[1] for x in k.find_n(P[i], 60)]]; m = v - v.mean(0); d = np.linalg.svd(m, full_matrices=False)[2][0]; o = P[i] * [1, 1, 0]; o /= np.linalg.norm(o) + 1e-6; d = d * (1 if d @ o > 0 else -1) * .6 + o * .6 + [0, 0, .12]; d /= np.linalg.norm(d); s = np.cross([0, 0, 1], d); s /= np.linalg.norm(s) + 1e-6; t = R.normal(0, .55); s = s * math.cos(t) + np.cross(d, s) * math.sin(t); u0, v0, u1, v1 = UVs[R.integers(len(UVs))]; l = h * .062 * R.uniform(.8, 1.3) * (1.15 - .45 * P[i][2] / h); a = l * (u1 - u0) / (v1 - v0)
        A.append(s * a / (u1 - u0)); B.append(d * l / (v1 - v0)); lo.append((u0, 1 - v1)); hi.append((u1, 1 - v0)); mu.append(((u0 + u1) / 2, 1 - v1 + (v1 - v0) * .35)); Q.append(P[i])
    n = len(Q); return dict(p=np.array(Q), A=np.array(A), B=np.array(B), mu=np.array(mu), lo=np.array(lo), hi=np.array(hi), ok=np.ones(n, bool), er=np.zeros(n), ai=np.ones(n))
def objet(nom, V, F, UV, C, mat, N=None):
    me = bpy.data.meshes.new(nom); me.from_pydata(V.tolist(), [], F.tolist()); l = me.uv_layers.new(name='u'); l.data.foreach_set('uv', UV[F].ravel() if len(UV) == len(V) else UV.ravel()); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].ravel().astype(np.float32)); me.color_attributes.active_color = a; me.materials.append(mat); me.shade_smooth(); 
    if N is not None: me.normals_split_custom_set_from_vertices(N.tolist())
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o
def couronne(P, c, r): return np.clip(.42 + .66 * np.linalg.norm((P - c) / r, axis=1) ** 1.2, .4, 1.08) * np.clip(.86 + .2 * (P[:, 2] - c[2]) / r[2], .7, 1.06)
def arbre(nom, v, q):
    R = np.random.default_rng(v * 7 + 3); av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PH, q['src'], q['src'] + '.gltf')); N = [o for o in bpy.data.objects if o not in av]; bpy.context.view_layer.update(); M = [o for o in N if o.type == 'MESH']; M = [M[i] for i in q.get('mai', range(len(M)))]; bois = []; fe = []
    for o in M:
        me = o.data; me.transform(o.matrix_world); co, T, UV, mi = tab(me); no = [s.name.lower() for s in me.materials]
        for k, s in enumerate(no):
            m = mi == k
            if m.any(): (fe if 'leaves' in s or 'twigs' in s else bois).append((co, T[m], UV[m], me.materials[k], s))
    tc = np.concatenate([c[np.unique(t)] for c, t, *_ in bois if len(t)]); z0, z1 = min(c[np.unique(t)][:, 2].min() for c, t, *_ in bois), max(c[np.unique(t)][:, 2].max() for c, t, *_ in fe); z0 += (z1 - z0) * q.get('bas', .004); pied = tc[tc[:, 2] < z0 + (z1 - z0) * .04][:, :2]; cx, cy = np.median(pied, 0); e = q['h'] / (z1 - z0); ex = e * q.get('lar', 1)
    zf, kf = q.get('fut', (0, 1)); zf *= q['h']
    def pos(c):  # fut : part basse de l'arbre qu'on étire, pour un tronc plus haut
        P = (c - [cx, cy, z0]) * [ex, ex, e]; P[:, 2] = np.where(P[:, 2] < zf, P[:, 2] * kf, P[:, 2] + zf * (kf - 1)); return P
    RE = [(rectangles(pos(c), t, u), mt, s) for c, t, u, mt, s in fe]
    if 'rameaux' in q: RE = [(rameaux(r, 0, q['h'], q['rameaux'], q['feuil'][0] // 2, R), mt, s) for r, mt, s in RE]
    tp = np.concatenate([r['p'][r['ok']] for r, *_ in RE]); c = np.percentile(tp, 50, 0); r = np.maximum(np.percentile(np.abs(tp - c), 97, 0), .3); cn = c - [0, 0, r[2] * .5]
    # bois : les brindilles trop fines s'en vont, le reste est simplifié
    BO = []
    for co, t, u, mt, s in bois:
        if 'dead' in s and len(bois) > 1: continue
        us, inv = np.unique(t, return_inverse=True); inv = inv.reshape(-1, 3); P = pos(co[us]); g = comps(len(us), np.concatenate([inv[:, [0, 1]], inv[:, [1, 2]]])); n = g.max() + 1; lo = np.full((n, 3), 1e9); hi = -lo; np.minimum.at(lo, g, P); np.maximum.at(hi, g, P); BO.append([P, inv, u, mt, g, np.linalg.norm(hi - lo, axis=1)])
    for l in (0, 1):
        tot = sum(len(b[1]) for b in BO); but = q['bois'][l]; L = []
        for P, t, u, mt, g, ta in BO:
            seuil = np.sort(ta)[::-1][min(len(ta) - 1, (90, 26)[l])]; m = ta[g[t[:, 0]]] >= max(seuil, q['h'] * (.05, .12)[l]) if len(ta) > 5 else np.ones(len(t), bool)
            if not m.any(): continue
            tt = t[m]; us, inv = np.unique(tt, return_inverse=True); inv = inv.reshape(-1, 3); V = P[us]; C = np.zeros((len(V), 3)); C[:, 0] = np.clip(.55 + V[:, 2] / q['h'] * 2.2, .55, 1) * np.where(V[:, 2] > cn[2], .8, 1); C[:, 1] = np.clip(np.linalg.norm(V[:, :2], axis=1) / r[0] * .5, 0, .6) * np.clip(V[:, 2] / q['h'], 0, 1); C[:, 2] = .5
            o = objet('w', V, inv, u[m].reshape(-1, 2), C, mt); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); w = o.modifiers.new('s', 'WELD'); w.merge_threshold = .0005; L.append([o, len(tt), mt])
        s = sum(x[1] for x in L)
        for o, n, mt in L: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, but * max(.12, n / s) / n); d.use_collapse_triangulate = True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); me = o.data; C = np.empty(len(me.vertices) * 4, np.float32)
        for k, (o, n, mt) in enumerate(L): o.name = f'b{v}{l}{k}'; o['s'] = 1; print('  bois', o.name, len(o.data.polygons), mt.name)
        nq = q['feuil'][l] // 2; tf = sum(x[0]['ok'].sum() for x in RE); a = [[], [], [], []]; par = {}
        for RR, mt, s in RE:
            ids = np.flatnonzero(RR['ok'] & (RR['er'] < .75)); k = min(len(ids), int(nq * len(ids) / tf)); w = RR['ai'][ids] + 1e-9; w = w / w.sum(); ids = R.choice(ids, k, replace=False, p=w * .5 + .5 / len(ids)) if k < len(ids) else ids; gr = min(q.get('gros', 3.4), (tf / nq) ** .5 * .92); gr = max(1, gr) * q.get('plus', 1); print('  feuilles', k, 'sur', len(RR['ok']), 'agrandies', round(gr, 2))
            A, B, mu, lo, hi, p = (RR[x][ids] for x in ('A', 'B', 'mu', 'lo', 'hi', 'p')); V = []; U = []
            for a_, b_ in ((0, 0), (1, 0), (1, 1), (0, 1)): uu = np.stack([np.where(a_, hi[:, 0], lo[:, 0]), np.where(b_, hi[:, 1], lo[:, 1])], 1); V.append(p + gr * (A * (uu[:, :1] - mu[:, :1]) + B * (uu[:, 1:] - mu[:, 1:]))); U.append(uu)
            V = np.stack(V, 1).reshape(-1, 3); U = np.stack(U, 1).reshape(-1, 2); nf = np.cross(A, B); nf /= np.linalg.norm(nf, axis=1, keepdims=True) + 1e-12; out = (p - cn) / r; out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; nf *= np.where((nf * out).sum(1) < 0, -1, 1)[:, None]; ar = q.get('arr', .5); N4 = nf * (1 - ar) + out * ar; N4 = np.repeat(N4, 4, 0) + .25 * (V - np.repeat(p, 4, 0)) / (np.linalg.norm(V - np.repeat(p, 4, 0), axis=1, keepdims=True) + 1e-9); N4 /= np.linalg.norm(N4, axis=1, keepdims=True) + 1e-9
            C = np.zeros((len(V), 3)); C[:, 0] = np.repeat(couronne(p, c, r), 4); C[:, 1] = np.repeat(np.clip(.35 + np.linalg.norm((p - c) / r, axis=1) * .5, 0, 1), 4); C[:, 2] = np.repeat(R.random(len(ids)), 4); I = np.arange(len(V)).reshape(-1, 4); o = objet(f'f{v}{l}{"t" if "twigs" in s and len(RE) > 1 else ""}', V, np.concatenate([I[:, :3], I[:, [0, 2, 3]]]), U, C, mt, N4); o['s'] = 1
    for o in N: bpy.data.objects.remove(o)
def nettes():
    """matières nues, du même nom : certaines d'origine empêchent l'export des couleurs de sommets"""
    N = {}
    for o in bpy.data.objects:
        if o.type == 'MESH':
            m = o.data.materials[0]
            if m not in N: k = m.name; m.name = k + '_'; N[m] = bpy.data.materials.new(k)
            o.data.materials.clear(); o.data.materials.append(N[m])
if __name__ == '__main__':
    for nom in sys.argv[sys.argv.index('--') + 1:]:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        for v, q in enumerate(LISTE[nom]): print(nom, v, q['src'], flush=True); arbre(nom, v, q)
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in bpy.data.objects if o.type == 'MESH']; nettes(); bpy.ops.export_scene.gltf(filepath=os.path.join(BR, f'v_{nom}.glb'), use_selection=True, export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_apply=False)
        for m in list(bpy.data.meshes) + list(bpy.data.materials) + list(bpy.data.images): (bpy.data.meshes if m.bl_rna.identifier == 'Mesh' else bpy.data.materials if m.bl_rna.identifier == 'Material' else bpy.data.images).remove(m)
