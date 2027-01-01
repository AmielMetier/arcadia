"""Petites plantes, herbes, roches et bois morts du jeu, tirés des scans de Poly Haven (voir scans.py).
  blender -b --factory-startup -P tools/survie/plantes_scans.py -- modeles [noms]   -> survival/models/brut/v_<nom>.glb, puis  python tools/survie/emballer.py v_<nom>
  blender -b --factory-startup -P tools/survie/plantes_scans.py -- touffes          -> survival/models/brut/touffes/<case>.png : herbes et fleurs photographiées, pour le tapis lointain
Pièces : p<variante><finesse>. Couleur des sommets : r ombre du pied, g souplesse au vent, b tirage."""
import bpy, sys, os, math, numpy as np
from mathutils import Matrix, Vector
ICI = os.path.dirname(os.path.abspath(__file__)); BR = os.path.normpath(os.path.join(ICI, '..', '..', 'survival', 'models', 'brut')); PH = os.path.join(BR, 'ph')
# nom du jeu : scan, échelle, variantes (chacune : liste de (maille, x, y, cap, échelle)), triangles près et loin
un = lambda L, e=1: [[(i, 0, 0, 0, e)] for i in L]
LISTE = {
    'fougere': ('fern_02', 1.55, [[(0, 0, 0, 0, 1)], [(1, 0, 0, 2, 1.1)], [(2, -.18, .1, 1, 1.1), (3, .2, -.08, 3, 1.2)]], (1500, 300), .5),
    'banane': ('anthurium_botany_01', 1.9, [[(0, 0, 0, 0, 1)], [(1, 0, 0, 1, 1.25)], [(3, 0, 0, 2, 1.3)]], (4200, 620), .6),
    'roseau': ('grass_medium_02', 3.9, [[(4, 0, 0, 0, 1), (2, .1, .06, 1, 1.1)], [(3, 0, 0, 2, 1.15), (4, -.08, .05, 4, .9)]], (1500, 380), 1),
    'sousbois': ('calathea_orbifolia_01', 1.15, [[(0, 0, 0, 0, 1)], [(2, 0, 0, 1, 1), (4, .25, .1, 2, 1)]], (1100, 260), .4),
    'ortie': ('shrub_04', 2.1, [[(0, 0, 0, 0, 1)]], (2600, 500), .7),
    'fleurA': ('flower_gazania', 1.9, [[(4, 0, 0, 0, 1)], [(5, 0, 0, 2, 1)]], (900, 260), .4), 'fleurB': ('flower_empodium', 1.5, [[(0, 0, 0, 0, 1), (1, .12, .08, 2, 1)]], (900, 260), .8), 'fleurC': ('periwinkle_plant', 1.35, [[(3, 0, 0, 0, 1), (1, .15, .1, 2, 1.1)]], (1500, 340), .7), 'feuilles': ('weed_plant_02', 1.8, [[(0, 0, 0, 0, 1), (2, .2, .12, 2, 1)]], (900, 240), .3),
    'herbe': ('grass_medium_01', 1.5, [[(4, 0, 0, 0, 1.2), (3, .13, .07, 2, 1), (5, -.12, .1, 4, 1.15), (4, .02, -.14, 1, 1)], [(5, 0, 0, 0, 1.2), (3, -.11, .1, 3, 1.1), (5, .14, -.06, 5, 1), (4, -.06, -.13, 2, 1.1)]], (1300, 320), 1),
    'seche': ('grass_medium_02', 1.5, [[(0, 0, 0, 0, 1.2), (0, .12, .05, 2, 1), (0, -.1, .1, 4, 1.1)], [(2, 0, 0, 0, 1), (0, .1, -.08, 3, 1.1)]], (420, 150), 1),
    'rocher': ('rock_moss_set_02', 1, un(range(7)), (2600, 420), 0), 'bloc': ('rock_moss_set_01', 1, un(range(6)), (4200, 600), 0), 'grand': ('namaqualand_boulder_03', 1, un([0]), (4200, 600), 0), 'rond': ('namaqualand_boulder_04', 1, un([0]), (4200, 600), 0),
    'galet': ('namaqualand_stones_01', 1.7, [[(0, 0, 0, 0, 1), (1, .17, .1, 1, 1), (2, -.16, .12, 2, 1), (3, .04, -.17, 3, 1)], [(4, 0, 0, 0, 1), (2, .18, -.08, 2, .9), (0, -.14, -.12, 1, 1.1), (3, -.1, .17, 4, 1)]], (900, 160), 0),
    'branche': ('dry_branches_medium_01', 1.1, [[(2, 0, 0, 0, 1), (1, .1, .12, .7, .9)], [(1, 0, 0, 0, 1), (0, .16, -.1, 2, 1), (2, -.1, .1, 2.6, .7)]], (1300, 240), 0), 'tronc': ('dead_tree_trunk', 1, un([0]), (2600, 420), 0),
}
TAILLE = {'rocher': 2.05, 'bloc': 4.3, 'grand': 4.5, 'rond': 4.2}  # roches : ramenées à cette largeur (m), posées au sol
def vide():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def prend(src):
    av = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(PH, src, src + '.gltf')); N = [o for o in bpy.data.objects if o not in av]; bpy.context.view_layer.update(); L = []
    for o in N:
        if o.type != 'MESH': continue
        me = o.data.copy(); me.transform(o.matrix_world); P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); z = P[:, 2].min(); b = P[P[:, 2] < z + .06 * (P[:, 2].max() - z) + 1e-4]; c = np.median(b, 0) if len(b) else P.mean(0); c2 = (P.max(0) + P.min(0)) / 2; me['c'] = [float(c[0]), float(c[1]), float(z)]; me['c2'] = [float(c2[0]), float(c2[1]), float(z)]; me['l'] = float(np.sort(np.ptp(P, 0))[-2:].mean()); L.append(me)
    for o in N: bpy.data.objects.remove(o)
    return L
def pose(L, piece, roc):
    i, x, y, r, e = piece; me = L[i].copy(); c = me['c2' if roc else 'c']; me.transform(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(r, 4, 'Z') @ Matrix.Scale(e, 4) @ Matrix.Translation((-c[0], -c[1], -c[2]))); o = bpy.data.objects.new('w', me); bpy.context.scene.collection.objects.link(o); return o
def reunis(O, nom):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in O]; bpy.context.view_layer.objects.active = O[0]
    if len(O) > 1: bpy.ops.object.join()
    O[0].name = nom; return O[0]
def modele(nom):
    vide(); src, ech, V, tri, sou = LISTE[nom]; L = prend(src); roc = nom in TAILLE
    for v, P in enumerate(V):
        for l in (0, 1):
            o = reunis([pose(L, p, roc) for p in P], f'p{v}{l}'); k = TAILLE[nom] / L[P[0][0]]['l'] if roc else ech; o.data.transform(Matrix.Scale(k, 4)); w = o.modifiers.new('s', 'WELD'); w.merge_threshold = .0004; t = sum(len(p.vertices) - 2 for p in o.data.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tri[l] / t); d.use_collapse_triangulate = True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.convert(target='MESH'); me = o.data; n = len(me.vertices); C = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', C); C = C.reshape(-1, 3); h = max(C[:, 2].max(), .01); q = np.clip(C[:, 2] / h, 0, 1)
            a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); W = np.stack([(.5 + .5 * np.sqrt(q)) if not roc else .55 + .45 * np.clip(C[:, 2] / h * 2.2, 0, 1), q ** 1.3 * sou, np.full(n, .5), np.ones(n)], 1); a.data.foreach_set('color', W.ravel().astype(np.float32)); me.color_attributes.active_color = a; me.shade_smooth(); print(' ', nom, o.name, t, '->', len(me.polygons), 'taille', [round(float(x), 2) for x in np.ptp(C, 0)], flush=True)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in bpy.data.objects if o.type == 'MESH']; nettes(); bpy.ops.export_scene.gltf(filepath=os.path.join(BR, f'v_{nom}.glb'), use_selection=True, export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
# cases du tapis : (scan, mailles, échelle, nombre, largeur, hauteur en mètres)
CASES = [('grass_medium_01', [3, 4, 5], 1.5, 15, .9, .5), ('grass_medium_01', [0, 1, 2, 6, 7, 8], 1.5, 15, .9, .42), ('grass_medium_02', [2, 3], 1.3, 9, .9, .5), ('grass_medium_02', [3, 4], 1.5, 7, 1, .68), ('grass_medium_02', [0, 1], 1.5, 11, .9, .4), ('fern_02', [0, 1, 2, 3], .9, 3, 1.1, .5), ('weed_plant_02', [0, 1, 2], 1.6, 4, .7, .3), ('flower_gazania', [2, 3, 4, 5, 6], 1.5, 5, .8, .36), ('flower_empodium', [0, 1, 2, 3], 1.4, 6, .7, .42), ('flower_ursinia', [0, 1, 2], 1.25, 4, .8, .32), ('shrub_03', [0, 1, 2, 3], 1.2, 5, .7, .5), ('shrub_04', [0], 1.1, 2, .8, .55), ('periwinkle_plant', [2, 3, 5], 1.1, 4, .7, .48), ('celandine_01', [0, 1, 2, 3], 1.3, 5, .7, .34), ('nettle_plant', [0, 1, 4, 5], 2, 6, .7, .5), ('shrub_02', [0, 1], .55, 2, .9, .75)]
def touffes():
    D = os.path.join(BR, 'touffes'); os.makedirs(D, exist_ok=True); s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE'; s.render.film_transparent = True; s.eevee.taa_render_samples = 32; s.view_settings.view_transform = 'Standard'; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = .75; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    for i, (src, M, e, n, W, H) in enumerate(CASES):
        vide(); L = prend(src); R = np.random.default_rng(i + 2); al = [f for f in os.listdir(os.path.join(PH, src, 'textures')) if f.lower().endswith('alpha.png')]
        for me in L[:1]:
            for m in me.materials:
                nt = m.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = 1; [nt.links.remove(k) for k in list(nt.links) if k.to_socket in (b.inputs['Roughness'], b.inputs['Alpha'])]
                if al: t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(PH, src, 'textures', al[0])); t.image.colorspace_settings.name = 'Non-Color'; nt.links.new(t.outputs[0], b.inputs['Alpha'])
        for k in range(n): x = ((k + .5) / n - .5) * W * .74 + R.normal(0, .02) if n > 1 else 0; pose(L, (int(M[k % len(M)]), x, R.uniform(-.1, .1), R.uniform(0, 6.3), e * R.uniform(.8, 1.15)), False)
        l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = 1.6; l.data.angle = .4; l.rotation_euler = (.5, .3, 0); s.collection.objects.link(l); c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'; c.data.ortho_scale = max(W, H); c.location = (0, -5, H / 2); c.rotation_euler = (math.pi / 2, 0, 0); s.render.resolution_x = 1024; s.render.resolution_y = round(1024 * H / W); s.render.filepath = os.path.join(D, f'{i:02d}.png'); bpy.ops.render.render(write_still=True)
def nettes():
    """matières nues, du même nom : certaines d'origine empêchent l'export des couleurs de sommets"""
    N = {}
    for o in bpy.data.objects:
        if o.type == 'MESH':
            m = o.data.materials[0]
            if m not in N: k = m.name; m.name = k + '_'; N[m] = bpy.data.materials.new(k)
            o.data.materials.clear(); o.data.materials.append(N[m])
if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:]
    if A[0] == 'touffes': touffes()
    else: [modele(n) for n in A[1:] or LISTE]
