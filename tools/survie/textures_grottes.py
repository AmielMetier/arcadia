"""Parois des grottes : python tools/survie/textures_grottes.py <dossier de téléchargement>  -> survival/tex/g_<nom>_c.webp (couleur, 1024) et _n.webp (pente en rouge et vert, rugosité en bleu).
Roches scannées de Poly Haven (CC0) ; qui porte quoi : table THEMES de survival/view/grottes.js."""
import os, sys, json, numpy as np, urllib.request as u
from PIL import Image
T = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'survival', 'tex')); D = sys.argv[1]; os.makedirs(D, exist_ok=True); H = {'User-Agent': 'asset-tool/1.0'}
L = {'calcaire': 'rock_face_03', 'gres': 'cliff_side', 'sombre': 'dark_rock_02', 'mousse': 'mossy_rock', 'cannelure': 'marble_cliff_01'}
def prend(n):
    f = json.loads(u.urlopen(u.Request('https://api.polyhaven.com/files/' + n, headers=H), timeout=30).read()); r = []
    for s, K in (('c', ('Diffuse', 'diffuse', 'col_01', 'col1', 'col_1')), ('n', ('nor_gl',)), ('r', ('Rough', 'rough'))):
        p = os.path.join(D, f'{n}_{s}.jpg'); k = next(k for k in K if k in f); r.append(p)
        if not os.path.exists(p): open(p, 'wb').write(u.urlopen(u.Request(f[k]['1k']['jpg']['url'], headers=H), timeout=60).read())
    return [Image.open(p).convert(m).resize((1024, 1024), Image.LANCZOS) for p, m in zip(r, ('RGB', 'RGB', 'L'))]
for k, n in L.items():
    c, a, r = prend(n); a = np.array(a); a[..., 2] = np.asarray(r); c.save(os.path.join(T, f'g_{k}_c.webp'), quality=82, method=6); Image.fromarray(a).resize((1024, 1024)).save(os.path.join(T, f'g_{k}_n.webp'), quality=84, method=6); print(k, [os.path.getsize(os.path.join(T, f'g_{k}_{q}.webp')) // 1024 for q in 'cn'], 'Ko')
