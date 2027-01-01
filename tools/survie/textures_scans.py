"""Images des arbres, plantes et roches scannés (voir scans.py) : python tools/survie/textures_scans.py [noms]  -> survival/tex/v_<nom>_c.webp (couleur, et transparence des feuilles) et _n.webp (pente, rugosité en bleu)
« touffes » : réunit les herbes photographiées par plantes_scans.py en une planche de 4 x 4 cases."""
import os, sys, glob, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); R = os.path.normpath(os.path.join(ICI, '..', '..', 'survival')); PH = os.path.join(R, 'models', 'brut', 'ph'); T = os.path.join(R, 'tex')
# nom : (scan, début du nom des images, masque, taille couleur, taille pente)
L = {'jaca': ('jacaranda_tree', 'jacaranda_tree_leaves', 'leaves_alpha', 1024, 512), 'ile': ('island_tree_01', 'island_tree_01_leaves', 'leaves_alpha', 1024, 512), 'aca': ('tree_small_02', 'tree_small_02_leaves', 'leaves_alpha', 1024, 512), 'sapin': ('fir_sapling_medium', 'fir_sapling_medium_twigs', 'twigs_alpha', 1024, 512),
     'buis': ('searsia_lucida', 'searsia_lucida', 'Alpha', 1024, 512),
     'b_jaca': ('jacaranda_tree', 'jacaranda_tree_trunk', 0, 1024, 1024), 'b_ile': ('island_tree_01', 'island_tree_01', 0, 1024, 1024), 'b_ile2': ('island_tree_02', 'island_tree_02', 0, 1024, 1024), 'b_aca': ('tree_small_02', 'tree_small_02', 0, 1024, 1024), 'b_br': ('jacaranda_tree', 'jacaranda_tree_branches', 0, 512, 512),
     **{k: (s, s, 'Alpha', t, 512) for k, s, t in (('fougere', 'fern_02', 1024), ('banane', 'anthurium_botany_01', 1024), ('herbe2', 'grass_medium_02', 1024), ('herbe', 'grass_medium_01', 1024), ('sousbois', 'calathea_orbifolia_01', 1024), ('ortie', 'shrub_04', 1024), ('fleurA', 'flower_gazania', 1024), ('fleurB', 'flower_empodium', 1024), ('fleurC', 'periwinkle_plant', 1024), ('feuilles', 'weed_plant_02', 1024))},
     **{k: (s, s, 0, t, 1024) for k, s, t in (('rocher', 'rock_moss_set_02', 2048), ('bloc', 'rock_moss_set_01', 2048), ('grand', 'namaqualand_boulder_03', 1024), ('rond', 'namaqualand_boulder_04', 1024), ('galet', 'namaqualand_stones_01', 1024), ('branche', 'dry_branches_medium_01', 1024), ('tronc', 'dead_tree_trunk', 1024))}}
def deborde(a):
    """la couleur des feuilles déborde sous le vide : pas de liseré de loin"""
    on = a[..., 3] > 110; m = a[..., :3].astype(np.float32) * on[..., None]; w = on.astype(np.float32); s0 = a.shape[1::-1]
    for r in (2, 4, 8, 16, 32, 64):
        s = (s0[0] // r, s0[1] // r); mm = np.stack([np.asarray(Image.fromarray(m[..., k]).resize(s, Image.BOX).resize(s0, Image.BILINEAR)) for k in range(3)], -1); ww = np.asarray(Image.fromarray(w).resize(s, Image.BOX).resize(s0, Image.BILINEAR)); v = (w < .01) & (ww > .02); m[v] = mm[v] / ww[v][:, None]; w = np.where(v, 1, w)
    a[..., :3] = np.where(w[..., None] > 0, m / np.maximum(w, 1e-3)[..., None], a[..., :3][on].mean(0) if on.any() else 90).clip(0, 255).astype(np.uint8); return Image.fromarray(a)
def masque(s, mat, t):
    """la place que les triangles des feuilles occupent vraiment dans l'image : le masque fourni laisse parfois des bavures autour"""
    import json; g = json.load(open(os.path.join(PH, s, s + '.gltf'))); b = np.memmap(os.path.join(PH, s, g['buffers'][0]['uri']), np.uint8, 'r'); m = Image.new('L', (t, t)); dr = __import__('PIL.ImageDraw', fromlist=['x']).Draw(m); R = np.random.default_rng(1)
    def acc(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; return np.frombuffer(b, {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']], a['count'] * {'SCALAR': 1, 'VEC2': 2}[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0))
    for me in g['meshes']:
        for p in me['primitives']:
            if g['materials'][p['material']]['name'] != mat: continue
            I = acc(p['indices']).reshape(-1, 3); u = acc(p['attributes']['TEXCOORD_0']).reshape(-1, 2); [dr.polygon([tuple(q) for q in (u[t3] * t).tolist()], 255, 255) for t3 in I[R.choice(len(I), min(len(I), 70000), replace=False)]]
    return np.asarray(m)
def une(k):
    s, d, al, tc, tn = L[k]; D = os.path.join(PH, s, 'textures'); f = lambda q: next((x for x in glob.glob(os.path.join(D, d + '_' + q + '_[12]k.*'))), None); c = Image.open(f('diff')).convert('RGB').resize((tc, tc), Image.LANCZOS)
    if al: m = Image.open(os.path.join(D, al + '.png')) if os.path.exists(os.path.join(D, al + '.png')) else Image.new('L', (tc, tc), 255); m = m.convert('I').point(lambda v: v / 257).convert('L') if m.mode.startswith('I') else m.convert('L'); a = np.dstack([np.asarray(c), np.minimum(np.asarray(m.resize((tc, tc), Image.LANCZOS)), masque(s, d, tc)) if k in ('aca', 'ortie', 'fleurC') else np.asarray(m.resize((tc, tc), Image.LANCZOS))]); deborde(a.copy()).save(os.path.join(T, f'v_{k}_c.webp'), quality=84, method=5, exact=True)
    else: c.save(os.path.join(T, f'v_{k}_c.webp'), quality=82, method=5)
    n = np.array(Image.open(f('nor_gl')).convert('RGB').resize((tn, tn), Image.LANCZOS)); r = f('arm'); n[..., 2] = np.asarray(Image.open(r).convert('RGB').split()[1].resize((tn, tn), Image.LANCZOS)) if r else np.asarray(Image.open(f('rough')).convert('L').resize((tn, tn), Image.LANCZOS)); Image.fromarray(n).save(os.path.join(T, f'v_{k}_n.webp'), quality=82, method=5)
    return k, *(os.path.getsize(os.path.join(T, f'v_{k}_{q}.webp')) // 1024 for q in 'cn')
def touffes():
    A = np.zeros((2048, 2048, 4), np.uint8); h = []
    for i in range(16):
        im = Image.open(os.path.join(R, 'models', 'brut', 'touffes', f'{i:02d}.png')).convert('RGBA'); a = np.array(im.resize((500, 506), Image.LANCZOS)); y, x = i // 4 * 512, i % 4 * 512; A[y + 6:y + 512, x + 6:x + 506] = a
    A[..., 3] = np.clip(A[..., 3] * 1.15, 0, 255); deborde(A).save(os.path.join(T, 'touffes_c.webp'), quality=84, method=5, exact=True); return 'touffes', os.path.getsize(os.path.join(T, 'touffes_c.webp')) // 1024
if __name__ == '__main__':
    K = sys.argv[1:] or [*L, 'touffes']
    with ThreadPoolExecutor(6) as e: [print(*r, 'Ko', end=' | ') for r in e.map(lambda k: touffes() if k == 'touffes' else une(k), K)]
