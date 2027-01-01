# tools/survie/sculpt.py — atelier des créatures d'Arcadia Survival (Blender 5, sans interface).
# Une créature = un volume (distance signée) sculpté par des chaînes de boules : corps, muscles, os sous la peau, creux.
# On en tire une peau très fine (le détail) et une peau légère (le jeu) ; le détail est reporté en textures, puis on pose un squelette.
import bpy, bmesh, numpy as np, math, sys, os, json, time
from mathutils import Vector as V, Matrix
PI = math.pi; TAU = PI * 2
ICI = os.path.dirname(os.path.abspath(__file__)); JEU = os.path.normpath(os.path.join(ICI, '..', '..', 'survival'))

def hexa(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def cr(P, pas=.35):
    """points (x, y, z, r[, largeur, hauteur]) -> mêmes points serrés sur une courbe lisse"""
    P = [np.array((list(p) + [1, 1])[:6] if len(p) < 6 else p, float) for p in P]; out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]; L = np.linalg.norm(c[:3] - b[:3]); n = int(min(40, max(1, math.ceil(L / (pas * max(.01, max(b[3], c[3])) * 2)))))
        for k in range(n):
            t = k / n; q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); q[3] = max(q[3], min(b[3], c[3]) * .9); q[4:] = b[4:] + (c[4:] - b[4:]) * t; out.append(q)
    out.append(P[-1]); return out

class Volume:
    """demi-créature (y ≥ 0) ; l'autre moitié est son miroir"""
    def __init__(s, lo, hi, vox):
        s.v = vox; s.lo = np.array([lo[0], -6 * vox, lo[1]]); n = np.ceil((np.array([hi[0], hi[1], hi[2]]) - s.lo) / vox).astype(int) + 1; s.ax = [(s.lo[i] + np.arange(n[i]) * vox).astype(np.float32) for i in range(3)]; s.D = np.full(n, 9., np.float32)
    def boite(s, Q, m):
        a = np.min([q[:3] - q[3] * max(1, q[4], q[5]) for q in Q], 0) - m; b = np.max([q[:3] + q[3] * max(1, q[4], q[5]) for q in Q], 0) + m
        i0 = np.maximum(0, np.floor((a - s.lo) / s.v).astype(int)); i1 = np.minimum(s.D.shape, np.ceil((b - s.lo) / s.v).astype(int) + 1); return i0, i1
    def champ(s, Q, m):
        g0, g1 = s.boite(Q, m)
        if np.any(g1 <= g0): return None, None
        T = np.full(g1 - g0, 9., np.float32); Q2 = Q if len(Q) > 1 else Q * 2
        for a, b in zip(Q2[:-1], Q2[1:]):
            i0, i1 = s.boite([a, b], m); i0 = np.maximum(i0, g0); i1 = np.minimum(i1, g1)
            if np.any(i1 <= i0): continue
            X = s.ax[0][i0[0]:i1[0], None, None] - np.float32(a[0]); Y = s.ax[1][None, i0[1]:i1[1], None] - np.float32(a[1]); Z = s.ax[2][None, None, i0[2]:i1[2]] - np.float32(a[2])
            d = b[:3] - a[:3]; L2 = float(d @ d)
            if L2 < 1e-9: t = np.zeros((1, 1, 1), np.float32); u = np.array([1., 0, 0])
            else: t = np.clip((X * d[0] + Y * d[1] + Z * d[2]) / L2, 0, 1).astype(np.float32); u = d / math.sqrt(L2)
            c = np.array([0, 1., 0]) - u * u[1]; nc = np.linalg.norm(c); c = c / nc if nc > .05 else np.array([1., 0, 0]); h = np.cross(u, c)
            qx, qy, qz = X - t * d[0], Y - t * d[1], Z - t * d[2]; r = a[3] + (b[3] - a[3]) * t; w = a[4] + (b[4] - a[4]) * t; k = a[5] + (b[5] - a[5]) * t
            A = qx * u[0] + qy * u[1] + qz * u[2]; B = (qx * c[0] + qy * c[1] + qz * c[2]) / w; C = (qx * h[0] + qy * h[1] + qz * h[2]) / k
            l = np.sqrt(A * A + B * B + C * C) + 1e-6; g = np.sqrt(A * A + (B / w) ** 2 + (C / k) ** 2) + 1e-6  # correction du pas pour les coupes ovales
            e = (l - r) * np.minimum(l / g, np.maximum(w, k)); sl = tuple(slice(i0[i] - g0[i], i1[i] - g0[i]) for i in range(3)); T[sl] = np.minimum(T[sl], e.astype(np.float32))
        return T, tuple(slice(g0[i], g1[i]) for i in range(3))
    def plus(s, P, k=.05, pas=.35):
        T, sl = s.champ(cr(P, pas), k + 3 * s.v)
        if T is not None: D = s.D[sl]; h = np.maximum(k - np.abs(D - T), 0) / k; s.D[sl] = np.minimum(D, T) - h * h * k * .25
        return s
    def moins(s, P, k=.03, pas=.35):
        T, sl = s.champ(cr(P, pas), k + 3 * s.v)
        if T is not None: D = s.D[sl]; T = -T; h = np.maximum(k - np.abs(D - T), 0) / k; s.D[sl] = np.maximum(D, T) + h * h * k * .25
        return s
    def haut(s, x, y=0.):
        """hauteur de la peau au-dessus de (x, y)"""
        i = int(round((x - s.lo[0]) / s.v)); j = int(round((y - s.lo[1]) / s.v)); c = np.nonzero(s.D[min(max(i, 0), s.D.shape[0] - 1), min(j, s.D.shape[1] - 1)] < 0)[0]; return float(s.lo[2] + c[-1] * s.v) if len(c) else s.lo[2]
    def flanc(s, x, z):
        """largeur de la peau à (x, z)"""
        i = int(round((x - s.lo[0]) / s.v)); k = int(round((z - s.lo[2]) / s.v)); c = np.nonzero(s.D[min(max(i, 0), s.D.shape[0] - 1), :, min(max(k, 0), s.D.shape[2] - 1)] < 0)[0]; return float(s.lo[1] + c[-1] * s.v) if len(c) else 0.
    def maille(s):
        """filets de surface : un sommet par case traversée, un carré par arête traversée"""
        D = s.D; n = np.array(D.shape); I = D < 0; c = np.zeros(n - 1, np.int8)
        for a in (0, 1):
            for b in (0, 1):
                for d in (0, 1): c += I[a:n[0] - 1 + a, b:n[1] - 1 + b, d:n[2] - 1 + d]
        cel = np.argwhere((c > 0) & (c < 8)); idx = np.full(n - 1, -1, np.int64); idx[tuple(cel.T)] = np.arange(len(cel)); S = np.zeros((len(cel), 3)); k = np.zeros(len(cel)); co = [np.array((a, b, d)) for a in (0, 1) for b in (0, 1) for d in (0, 1)]; val = [D[tuple((cel + q).T)] for q in co]
        for i in range(8):
            for j in range(i + 1, 8):
                if np.abs(co[i] - co[j]).sum() != 1: continue
                m = (val[i] < 0) != (val[j] < 0); t = val[i] / np.where(val[i] == val[j], 1, val[i] - val[j]); S[m] += (co[i] + np.outer(t, co[j] - co[i]))[m]; k[m] += 1
        v = (cel + S / k[:, None]) * s.v + s.lo; F = []
        for ax in range(3):
            u, w = (ax + 1) % 3, (ax + 2) % 3; a = [slice(None)] * 3; b = [slice(None)] * 3; a[ax] = slice(0, -1); b[ax] = slice(1, None); q = np.argwhere(I[tuple(a)] != I[tuple(b)]); q = q[(q[:, u] > 0) & (q[:, w] > 0) & (q[:, u] < n[u] - 1) & (q[:, w] < n[w] - 1)]
            def V_(du, dw): r = q.copy(); r[:, u] += du; r[:, w] += dw; return idx[tuple(r.T)]
            f = np.stack([V_(-1, -1), V_(0, -1), V_(0, 0), V_(-1, 0)], 1); de = I[tuple(q.T)]; f[~de] = f[~de][:, ::-1]; F.append(f)
        return v, np.concatenate(F)

# --- bruit vectorisé ---
_R = np.random.default_rng(7); _G = _R.random((64, 64, 64)).astype(np.float32)
def bruit(p, f=1., oc=1, gain=.5):
    o = np.zeros(len(p), np.float32); a = 1.; t = 0.
    for k in range(oc):
        q = p * f + 17.3 * k; i = np.floor(q).astype(int); w = (q - i); w = (w * w * (3 - 2 * w)).astype(np.float32); i0 = i & 63; i1 = (i + 1) & 63; r = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    r = r + _G[i1[:, 0] if dx else i0[:, 0], i1[:, 1] if dy else i0[:, 1], i1[:, 2] if dz else i0[:, 2]] * (w[:, 0] if dx else 1 - w[:, 0]) * (w[:, 1] if dy else 1 - w[:, 1]) * (w[:, 2] if dz else 1 - w[:, 2])
        o += r * a; t += a; a *= gain; f *= 2.03
    return o / t
def lisse(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def objet(nom, v, f, mat=None, doux=True):
    m = bpy.data.meshes.new(nom); m.from_pydata(np.asarray(v, float).tolist() if not isinstance(v, list) else v, [], f.tolist() if isinstance(f, np.ndarray) else f); m.update(); o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    if doux: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    return o
def attr(o, nom, c):
    n = len(o.data.vertices); a = o.data.color_attributes.new(nom, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([c, np.ones((n, 1))], 1).astype(np.float32).ravel())
def sommets(o):
    n = len(o.data.vertices); c = np.zeros(n * 3); o.data.vertices.foreach_get('co', c); N = np.zeros(n * 3); o.data.vertices.foreach_get('normal', N); return c.reshape(-1, 3), N.reshape(-1, 3)
def seul(*L):
    bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]

def corne(P, k=12):
    """griffe, dent, corne, épine : points (x, y, z, r) -> sommets, faces"""
    Q = cr(P, .6); v, f = [], []; c = [V(q[:3]) for q in Q]; up = V((.13, .97, .2))
    for i, q in enumerate(Q):
        t = (c[min(i + 1, len(c) - 1)] - c[max(0, i - 1)]).normalized(); a = t.cross(up).normalized(); b = t.cross(a); r = max(q[3], .0008)
        v += [c[i] + (a * math.cos(TAU * j / k) * q[4] + b * math.sin(TAU * j / k) * q[5]) * r for j in range(k)]
        if i: f += [((i - 1) * k + j, (i - 1) * k + (j + 1) % k, i * k + (j + 1) % k, i * k + j) for j in range(k)]
    f.append(tuple(range(len(v) - k, len(v)))); return [tuple(p) for p in v], f

class Bete:
    def __init__(s, nom, vox, lo, hi, ecaille=18., tris=14000, tex=2048, relief=1.):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        for D in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures):
            for x in list(D): D.remove(x)
        s.nom, s.vol, s.os, s.durs, s.yeux, s.ecaille, s.tris, s.tex, s.relief = nom, Volume(lo, hi, vox), [], [], [], ecaille, tris, tex, relief; s.plis, s.plumes, s.machoire, s.polir = [], [], None, 2; s.voiles = []
    def plus(s, *a, **k): s.vol.plus(*a, **k); return s
    def moins(s, *a, **k): s.vol.moins(*a, **k); return s
    def bone(s, nom, parent, a, b, mir=False):
        if mir: s.os.append((nom + 'L', parent, a, b)); par = parent[:-1] + 'R' if parent and parent.endswith('L') else parent; s.os.append((nom + 'R', par, (a[0], -a[1], a[2]), (b[0], -b[1], b[2])))
        else: s.os.append((nom, parent, a, b))
    def dur(s, P, bone, c, k=10): s.durs.append((P, bone, c, k))  # griffes, dents, cornes : rigides, collées à un os
    def oeil(s, x, z, r, c, sort=.35):
        y = s.vol.flanc(x, z) - r * (1 - sort); s.yeux.append((x, y, z, r, c)); s.moins([(x, y + r * .5, z, r * 1.0)], r * .3)
        for sg, e in ((1, .36), (-1, .27)): s.plus([(x - r * 1.35, y + r * .35, z + r * .05 * sg, r * .25), (x - r * .55, y + r * .72, z + r * .74 * sg, r * e), (x + r * .55, y + r * .68, z + r * .7 * sg, r * e), (x + r * 1.35, y + r * .3, z + r * .02, r * .24)], r * .35, .2)
    def pli(s, c, axe, n, amp, ray): s.plis.append((np.array(c, float), np.array(axe, float), n, amp, ray))
    # -- fabrication --
    def faire(s, couleur):
        t0 = time.time(); sc = bpy.context.scene; v, f = s.vol.maille(); s.vol.D = None
        fin = objet('fin', v, f); fin.modifiers.new('s', 'SMOOTH').iterations = s.polir; dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(fin.evaluated_get(dg)); fin.modifiers.clear(); fin.data = m; co, no = sommets(fin)
        d = (bruit(co, 2.2 * s.ecaille / 18, 4) - .5) * .016 * 18 / s.ecaille * s.relief
        for c, a, n, amp, ray in s.plis:  # plis de peau aux articulations
            w = np.exp(-((co - c) ** 2).sum(1) / (ray * ray)); u = (co - c) @ (a / np.linalg.norm(a)) / ray * n + (bruit(co, 2.5 / ray, 2) - .5) * 2.4; d -= amp * w * np.abs(np.sin(u * PI)) ** .5 * (bruit(co, 1.7 / ray) > .2)
        co2 = co + no * d[:, None]; fin.data.vertices.foreach_set('co', co2.ravel()); fin.data.update(); co, no = sommets(fin); C, E = couleur(co, no); attr(fin, 'Col', np.clip(C, 0, 1)); attr(fin, 'Ecl', E)
        for p in fin.data.polygons: p.use_smooth = True
        fin.data.materials.append(s.peau())
        # peau légère : moitié, réduite, dépliée
        bas = fin.copy(); bas.data = fin.data.copy(); bas.name = 'bas'; sc.collection.objects.link(bas); bm = bmesh.new(); bm.from_mesh(bas.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, -1, 0), clear_outer=True, dist=1e-5); bm.to_mesh(bas.data); bm.free()
        k = bas.modifiers.new('d', 'DECIMATE'); k.ratio = min(1, s.tris / 2 / (len(bas.data.polygons) * 2)); k.use_collapse_triangulate = True; seul(bas); bpy.ops.object.modifier_apply(modifier='d')
        bm = bmesh.new(); bm.from_mesh(bas.data)
        for e in bm.edges:
            if e.is_boundary:
                for q in e.verts:
                    if abs(q.co.y) < s.vol.v * 4: q.co.y = 0
        bm.to_mesh(bas.data); bm.free()
        # griffes, dents et cornes : mêmes formes dans les deux peaux
        dm = s.corne_mat(); extras = []
        for P, bone, c, kk in s.durs:
            vv, ff = corne(P, kk); o = objet('dur', vv, ff, dm); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); a = np.linspace(0, 1, len(vv))[:, None]; base = hexa(c); attr(o, 'Col', base * (.55 + .55 * np.clip(a * 1.6, 0, 1))); attr(o, 'Ecl', np.zeros((len(vv), 3))); o['os'] = bone; extras.append(o)
        durb = []
        for o in extras: q = o.copy(); q.data = o.data.copy(); sc.collection.objects.link(q); g = q.vertex_groups.new(name=o['os']); g.add(range(len(q.data.vertices)), 1, 'REPLACE'); durb.append(q)
        nb = len(bas.data.vertices); seul(bas, *durb); bpy.ops.object.join(); seul(fin, *extras); bpy.ops.object.join()
        bas.data.uv_layers.new(name='UVMap'); seul(bas); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0018, area_weight=.3); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0022, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
        print(s.nom, 'fine', len(fin.data.polygons), 'légère', len(bas.data.polygons) * 2, 'os', len(s.os), round(time.time() - t0, 1), 's', flush=True); s.cuire(fin, bas); bpy.data.objects.remove(fin)
        # miroir, squelette, poids
        bas.data.materials.clear(); bas.data.materials.append(s.mat_jeu()); mi = bas.modifiers.new('m', 'MIRROR'); mi.use_axis = (False, True, False); mi.use_mirror_vertex_groups = True; mi.merge_threshold = s.vol.v * .6; seul(bas); bpy.ops.object.modifier_apply(modifier='m'); s.squelette(bas); return s.sortir(bas)
    def peau(s):
        m = bpy.data.materials.new('peau'); m.use_nodes = True; T = m.node_tree; N = T.nodes.new; L = T.links.new; b = T.nodes['Principled BSDF']; co = N('ShaderNodeTexCoord'); E = s.ecaille
        col = N('ShaderNodeAttribute'); col.attribute_name = 'Col'; ec = N('ShaderNodeAttribute'); ec.attribute_name = 'Ecl'; sep = N('ShaderNodeSeparateColor'); L(ec.outputs['Color'], sep.inputs[0])
        nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = E * .35; nz.inputs['Detail'].default_value = 6; L(co.outputs['Object'], nz.inputs['Vector'])
        def mul(a, k, op='MULTIPLY'): x = N('ShaderNodeMath'); x.operation = op; L(a, x.inputs[0]); (L(k, x.inputs[1]) if hasattr(k, 'node') else setattr(x.inputs[1], 'default_value', k)); return x.outputs[0]
        dis = N('ShaderNodeVectorMath'); dis.operation = 'SCALE'; L(nz.outputs['Color'], dis.inputs[0]); dis.inputs['Scale'].default_value = .5 / E; ad = N('ShaderNodeVectorMath'); ad.operation = 'ADD'; L(co.outputs['Object'], ad.inputs[0]); L(dis.outputs[0], ad.inputs[1])
        def caillou(f):
            x = N('ShaderNodeTexVoronoi'); x.feature = 'DISTANCE_TO_EDGE'; x.inputs['Scale'].default_value = f; L(ad.outputs[0], x.inputs['Vector']); r = N('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value = 0; r.inputs[2].default_value = .2; L(x.outputs['Distance'], r.inputs[0]); return r.outputs[0]
        p1, p2 = caillou(E), caillou(E * .42); h1 = mul(p1, mul(mul(sep.outputs[1], -.65, 'MULTIPLY'), 1., 'ADD')); h2 = mul(mul(p2, sep.outputs[1]), 2.1); h = mul(mul(h1, h2, 'ADD'), sep.outputs[0]); h = mul(h, mul(nz.outputs['Fac'], .9), 'ADD')
        bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = .9; bu.inputs['Distance'].default_value = .18 / E * s.relief; L(h, bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal'])
        # teinte : creux sombres entre les écailles, écailles de tons différents
        v = N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = E; L(ad.outputs[0], v.inputs['Vector']); vs = N('ShaderNodeSeparateColor'); L(v.outputs['Color'], vs.inputs[0])
        g = mul(mul(vs.outputs[0], .3), .78, 'ADD'); g = mul(g, mul(mul(mul(p1, .42), sep.outputs[0]), 1., 'ADD')); pt = N('ShaderNodeNewGeometry'); pr = N('ShaderNodeMapRange'); pr.inputs[1].default_value = .44; pr.inputs[2].default_value = .56; pr.inputs[3].default_value = .72; pr.inputs[4].default_value = 1.25; L(pt.outputs['Pointiness'], pr.inputs[0]); g = mul(g, pr.outputs[0]); g = mul(g, mul(mul(nz.outputs['Fac'], .8), .6, 'ADD')); g = mul(g, .88)
        x = N('ShaderNodeVectorMath'); x.operation = 'SCALE'; L(col.outputs['Color'], x.inputs[0]); L(g, x.inputs['Scale']); L(x.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .6; return m
    def corne_mat(s):
        m = bpy.data.materials.new('dur'); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; a = T.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; co = T.nodes.new('ShaderNodeTexCoord'); w = T.nodes.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value = s.ecaille * 1.4; w.inputs['Detail'].default_value = 5; T.links.new(co.outputs['Object'], w.inputs['Vector']); r = T.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value = .6; r.inputs[4].default_value = 1.35; T.links.new(w.outputs['Fac'], r.inputs[0])
        x = T.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; T.links.new(a.outputs['Color'], x.inputs[0]); T.links.new(r.outputs[0], x.inputs['Scale']); T.links.new(x.outputs[0], b.inputs['Base Color']); u = T.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .35; u.inputs['Distance'].default_value = .2 / s.ecaille; T.links.new(w.outputs['Fac'], u.inputs['Height']); T.links.new(u.outputs[0], b.inputs['Normal']); return m
    def cuire(s, fin, bas):
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; gpu(); sc.cycles.use_denoising = False; t0 = time.time(); m = bpy.data.materials.new('cuisson'); m.use_nodes = True; bas.data.materials.clear(); bas.data.materials.append(m)
        for p in bas.data.polygons: p.material_index = 0; p.use_smooth = True
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active = n; seul(bas); fin.select_set(True); b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = s.vol.v * 2.2; b.max_ray_distance = s.vol.v * 6; b.margin = 12; b.margin_type = 'EXTEND'; im = {}
        for k, ty, sam in (('normal', 'NORMAL', 4), ('color', 'DIFFUSE', 4), ('ao', 'AO', 24)):
            i = bpy.data.images.new(k, s.tex, s.tex, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; n.image = i; sc.cycles.samples = sam
            if ty == 'DIFFUSE': b.use_pass_direct = b.use_pass_indirect = False; b.use_pass_color = True
            if ty == 'AO': sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = s.vol.v * 40
            bpy.ops.object.bake(type=ty); a = np.zeros(s.tex * s.tex * 4, np.float32); i.pixels.foreach_get(a); im[k] = a.reshape(s.tex, s.tex, 4)[::-1, :, :3]
        ao = im['ao'][..., :1]; c = np.clip(im['color'] * (.5 + .5 * ao), 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); d = os.path.join(JEU, 'models', 'brut'); os.makedirs(d, exist_ok=True)
        for k, a in (('c', c), ('n', im['normal'])): png(os.path.join(d, f'{s.nom}_{k}.png'), np.clip(a, 0, 1))
        print('textures', round(time.time() - t0, 1), 's', flush=True)
    def mat_jeu(s):
        m = bpy.data.materials.new('corps'); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; d = os.path.join(JEU, 'models', 'brut')
        for k in 'cn':
            i = T.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(d, f'{s.nom}_{k}.png'), check_existing=False)
            if k == 'c': T.links.new(i.outputs[0], b.inputs['Base Color'])
            else: i.image.colorspace_settings.name = 'Non-Color'; q = T.nodes.new('ShaderNodeNormalMap'); T.links.new(i.outputs[0], q.inputs['Color']); T.links.new(q.outputs[0], b.inputs['Normal'])
        b.inputs['Roughness'].default_value = .62; return m
    def squelette(s, bas):
        A = bpy.data.armatures.new('os'); a = bpy.data.objects.new('os', A); bpy.context.scene.collection.objects.link(a); seul(a); bpy.ops.object.mode_set(mode='EDIT'); E = {}
        for nom, par, p, q in s.os: e = A.edit_bones.new(nom); e.head = p; e.tail = q; e.roll = 0; e.parent = E.get(par); E[nom] = e
        bpy.ops.object.mode_set(mode='OBJECT')
        # dures à part le temps du calcul automatique des poids
        rig = {}; G = {g.index: g.name for g in bas.vertex_groups}
        for v in bas.data.vertices:
            if len(v.groups): rig[v.index] = G[v.groups[0].group]
        n = len(bas.data.vertices); co, _ = sommets(bas); B = {nom: (np.array(p, float), np.array(q, float)) for nom, _, p, q in s.os}
        ec = [v for v in rig]; W = np.zeros((n, len(s.os))); peau = bas.copy(); peau.data = bas.data.copy(); bpy.context.scene.collection.objects.link(peau); peau.vertex_groups.clear(); bm = bmesh.new(); bm.from_mesh(peau.data); lay = bm.verts.layers.int.new('i'); bm.verts.ensure_lookup_table()
        for v in bm.verts: v[lay] = v.index
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in ec], context='VERTS'); idx = [v[lay] for v in bm.verts]; bm.to_mesh(peau.data); bm.free(); seul(a); peau.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active = a
        bpy.ops.object.parent_set(type='ARMATURE_AUTO'); noms = [o[0] for o in s.os]; ga = {g.index: noms.index(g.name) for g in peau.vertex_groups if g.name in noms}
        for i, v in zip(idx, peau.data.vertices):
            for g in v.groups: W[i, ga[g.group]] = g.weight
        vides = [i for i in idx if W[i].sum() < 1e-4]
        for i in vides:  # oubliés par le calcul : os le plus proche
            d = [np.linalg.norm(co[i] - (p + (q - p) * np.clip((co[i] - p) @ (q - p) / max(1e-9, (q - p) @ (q - p)), 0, 1))) for p, q in B.values()]; W[i, int(np.argmin(d))] = 1
        bpy.data.objects.remove(peau); ed = np.zeros(len(bas.data.edges) * 2, int); bas.data.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); W /= W.sum(1, keepdims=True) + 1e-9
        for _ in range(4):  # poids adoucis
            S = W.copy(); c = np.ones((n, 1)); np.add.at(S, ed[:, 0], W[ed[:, 1]]); np.add.at(S, ed[:, 1], W[ed[:, 0]]); np.add.at(c, ed[:, 0], 1); np.add.at(c, ed[:, 1], 1); W = S / c
        if s.machoire:  # la mâchoire ne suit que son os
            x0, z0, pente, fl, xm = s.machoire; t, j = noms.index('head'), noms.index('jaw'); z = co[:, 2] - (z0 + (co[:, 0] - x0) * pente); g = (co[:, 0] > x0 - fl) & (W[:, t] + W[:, j] + W[:, noms.index(xm)] > .25); w = lisse(x0 - fl, x0 + fl, co[:, 0]) * (z < 0); lib = W[:, t] + W[:, j]; W[g, j] = (lib * w)[g]; W[g, t] = (lib * (1 - w))[g]
        for i, nom in rig.items(): W[i] = 0; W[i, noms.index(nom)] = 1
        o4 = np.argsort(-W, 1)[:, :4]; M = np.zeros_like(W); np.put_along_axis(M, o4, np.take_along_axis(W, o4, 1), 1); M /= M.sum(1, keepdims=True) + 1e-9; bas.vertex_groups.clear()
        for j, nom in enumerate(noms):
            g = bas.vertex_groups.new(name=nom)
            for i in np.nonzero(M[:, j] > .004)[0]: g.add([int(i)], float(M[i, j]), 'REPLACE')
        bas.parent = a; bas.modifiers.new('os', 'ARMATURE').object = a; s.arm = a; print('poids', len(vides), 'oubliés', flush=True)
    def sortir(s, bas):
        bas.name = 'lod0'; L = [bas]
        for i, k in ((1, .28), (2, .07)):
            q = bas.copy(); q.data = bas.data.copy(); q.name = f'lod{i}'; bpy.context.scene.collection.objects.link(q); d = q.modifiers.new('d', 'DECIMATE'); d.ratio = k; seul(q); bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d'); q.parent = s.arm; L.append(q)
        for x, y, z, r, c in s.yeux:
            for sg in (1, -1):
                bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=r); m = bpy.data.meshes.new('oeil'); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new('oeil' + 'LR'[sg < 0], m); bpy.context.scene.collection.objects.link(o); o.location = (x, sg * y, z); dr = V((.28, sg * 1, .08)).normalized(); k = hexa(c)
                col = np.array([(.004, .004, .004) if abs(V((v.co.x, 0, v.co.z * .55)).length) < r * .2 and v.co.y * sg > 0 else k * (1.15 - .5 * (V((v.co.x, 0, v.co.z)).length / r)) for v in m.vertices]); attr(o, 'Col', col); g = o.vertex_groups.new(name='head'); g.add(range(len(m.vertices)), 1, 'REPLACE')
                mt = bpy.data.materials.get('oeil') or bpy.data.materials.new('oeil'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .08
                if not any(n.type == 'ATTRIBUTE' for n in mt.node_tree.nodes): a = mt.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; mt.node_tree.links.new(a.outputs[0], b.inputs[0])
                m.materials.append(mt); [setattr(p, 'use_smooth', True) for p in m.polygons]; seul(o); bpy.ops.object.transform_apply(location=True, rotation=True); o.parent = s.arm; o.modifiers.new('os', 'ARMATURE').object = s.arm; L.append(o)
        ye = [o for o in L if o.name.startswith('oeil')]
        if ye: seul(*ye); bpy.ops.object.join(); ye[0].name = 'yeux'; L = [o for o in L if o not in ye[1:]]
        for f in s.plumes: o = f(s); o.parent = s.arm; o.modifiers.new('os', 'ARMATURE').object = s.arm; L.append(o)
        seul(s.arm, *L); p = os.path.join(JEU, 'models', 'brut', s.nom + '.glb')
        mats = [(o, o.data.materials[0]) for o in L if o.name.startswith('lod')]; vide = bpy.data.materials.new('corps_jeu'); vide.use_nodes = True
        for o, _ in mats: o.data.materials[0] = vide
        bpy.ops.export_scene.gltf(filepath=p, use_selection=True, export_format='GLB', export_animations=False, export_skins=True, export_vertex_color='ACTIVE', export_yup=True, export_all_influences=False); print('écrit', p, os.path.getsize(p) // 1024, 'Ko', flush=True)
        for o, m in mats: o.data.materials[0] = m
        for o in L[1:3]: o.hide_render = True
        return L

def png(p, a):
    h, w = a.shape[:2]; i = bpy.data.images.new('x', w, h, float_buffer=False); i.colorspace_settings.name = 'Non-Color'; b = np.ones((h, w, 4), np.float32); b[..., :3] = a; i.pixels.foreach_set(b[::-1].ravel()); i.filepath_raw = p; i.file_format = 'PNG'; i.save(); bpy.data.images.remove(i)
def gpu():
    pr = bpy.context.preferences.addons['cycles'].preferences
    for t in ('ONEAPI', 'OPTIX', 'CUDA', 'HIP'):
        try:
            pr.compute_device_type = t; pr.get_devices()
            if any(d.type == t for d in pr.devices):
                for d in pr.devices: d.use = d.type == t
                bpy.context.scene.cycles.device = 'GPU'; return
        except Exception: pass
def photo(nom, cible, dist, haut=.25, cap=-.9, fov=38, w=1500, h=900, sam=40, out=None):
    sc = bpy.context.scene; c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c; c.data.angle = math.radians(fov); t = V(cible); c.location = t + V((math.cos(cap) * math.cos(haut), math.sin(cap) * math.cos(haut), math.sin(haut))) * dist; c.rotation_euler = (t - c.location).to_track_quat('-Z', 'Y').to_euler()
    if not bpy.data.objects.get('sol'):
        objet('sol', [(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], doux=False); mm = bpy.data.materials.new('sol'); mm.use_nodes = True; mm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.16, .15, .13, 1); bpy.data.objects['sol'].data.materials.append(mm); l = bpy.data.lights.new('s', 'SUN'); l.energy = 4.2; l.angle = .03; l.color = (1, .93, .82); o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = (.75, .25, -.5); wd = sc.world or bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .62, .8, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .55
    sc.render.engine = 'CYCLES'; gpu(); sc.cycles.samples = sam; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = os.path.join(out or '.', nom + '.png'); bpy.ops.render.render(write_still=True)
