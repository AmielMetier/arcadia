"""Images d'Arcadia Survival : python tools/survie/textures.py <dossier de téléchargement>  -> survival/tex/
Matières du sol (Poly Haven, CC0) rangées une par couche ; couleur 1024, relief 512 (pente en rouge et vert, rugosité en bleu) ; écorces, bois, chaume, cuir ; planche de feuilles."""
import os, sys, json, numpy as np, urllib.request as u
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); T = os.path.normpath(os.path.join(ICI, '..', '..', 'survival', 'tex')); BR = os.path.join(ICI, '..', '..', 'survival', 'models', 'brut'); os.makedirs(T, exist_ok=True); D = sys.argv[1]; H = {'User-Agent': 'Mozilla/5.0'}
SOL = ['aerial_beach_01', 'forrest_ground_01', 'leafy_grass', 'forrest_ground_03', 'brown_mud_leaves_01', 'rock_wall_02', 'snow_02', 'burned_ground_01', 'terrain_red_01', 'coral_ground_02', 'forest_leaves_02', 'withered_grass', 'rock_face']
AUTRES = {'e_palmier': 'palm_tree_bark', 'e_brun': 'bark_brown_02', 'e_cedre': 'japanese_cedar_bark', 'e_saule': 'bark_willow', 'bois': 'wood_planks_dirt', 'chaume': 'thatch_roof_angled', 'cuir': 'brown_leather', 'toile': 'rough_linen', 'roche': 'rock_boulder_dry'}
def prend(n):
    f = None
    for s, K in (('c', ('Diffuse', 'diffuse', 'col_01', 'coll1', 'col1', 'col_1', 'Color')), ('n', ('nor_gl',)), ('r', ('Rough', 'rough'))):
        p = os.path.join(D, f'{n}_{s}.jpg')
        if os.path.exists(p): continue
        f = f or json.loads(u.urlopen(u.Request('https://api.polyhaven.com/files/' + n, headers=H), timeout=30).read()); k = next((k for k in K if k in f), None)
        if k: open(p, 'wb').write(u.urlopen(u.Request(f[k]['1k']['jpg']['url'], headers=H), timeout=60).read())
def nr(n, t):
    a = np.array(Image.open(os.path.join(D, n + '_n.jpg')).convert('RGB').resize((t, t), Image.LANCZOS)); p = os.path.join(D, n + '_r.jpg'); a[..., 2] = np.asarray(Image.open(p).convert('L').resize((t, t), Image.LANCZOS)) if os.path.exists(p) else 200; return Image.fromarray(a)
VITE = len(sys.argv) > 2  # « feuilles » : la planche seulement
for i, n in enumerate([] if VITE else SOL): prend(n); Image.open(os.path.join(D, n + '_c.jpg')).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(T, f's{i}_c.webp'), quality=80, method=6); nr(n, 512).save(os.path.join(T, f's{i}_n.webp'), quality=84, method=6)
for k, n in ({} if VITE else AUTRES).items(): prend(n); Image.open(os.path.join(D, n + '_c.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(T, k + '_c.webp'), quality=82, method=6); nr(n, 512).save(os.path.join(T, k + '_n.webp'), quality=84, method=6)
def herbe(seche, E=4, t=512):
    """une touffe de brins courbes, dessinée à la main : base étroite, pointes qui s'ouvrent"""
    from PIL import ImageDraw; R = np.random.default_rng(3 + seche); im = Image.new('RGBA', (t * E, t * E), (0, 0, 0, 0)); dr = ImageDraw.Draw(im); n = 62 if not seche else 46
    for i in range(n):
        f = i / n; x0 = .5 + R.normal(0, .13); pen = (x0 - .5) * 1.5 + R.normal(0, .17); h = R.uniform(.5, .97) * (1 - .35 * abs(x0 - .5) * 2) * (.62 + .38 * (1 - f)); l = R.uniform(.010, .019) * (.8 if seche else 1); co = R.uniform(.15, .6); cl = np.array([[150, 168, 78], [176, 150, 82]][seche]) * (.55 + .5 * f) * R.uniform(.86, 1.14, 3); P = []
        for k in range(15): u = k / 14; P.append((x0 + pen * (u * (1 - co) + co * u * u), 1 - h * (u - .18 * abs(pen) * u * u), l * (1 - u ** 2.2) + .0009))
        for k in range(14): (a, b, c), (d, e, g) = P[k], P[k + 1]; z = tuple(int(v) for v in np.clip(cl * (.5 + .75 * (k / 14)), 0, 255)); z2 = tuple(int(v * .8) for v in z); dr.polygon([tuple(v * t * E for v in q) for q in ((a - c, b), (a, b), (d, e), (d - g, e))], z + (255,)); dr.polygon([tuple(v * t * E for v in q) for q in ((a, b), (a + c, b), (d + g, e), (d, e))], z2 + (255,))
    return im.resize((t, t), Image.LANCZOS)
c = Image.open(os.path.join(BR, 'feuilles_c.png')).convert('RGBA'); [c.paste(herbe(q), ((5 + q) % 4 * 512, 512)) for q in (0, 1)]; a = np.array(c); pl = lambda i: (slice(i // 4 * 512, (i // 4 + 1) * 512), slice(i % 4 * 512, (i % 4 + 1) * 512), slice(0, 3))
for i, k in ((0, 1.28), (1, 1.25), (2, 1.45), (13, 1.45), (3, .95), (8, .92)): a[pl(i)] = np.clip(a[pl(i)] * k, 0, 255)  # feuillages trop sombres une fois dans l'ombre
on = a[..., 3] > 127  # la couleur des bords déborde sous le vide : pas de liseré de loin
m = a[..., :3].astype(np.float32) * on[..., None]; w = on.astype(np.float32)
for r in (2, 4, 8, 16, 32):
    s = (a.shape[1] // r, a.shape[0] // r); mm = np.stack([np.asarray(Image.fromarray(m[..., k]).resize(s, Image.BOX).resize(c.size, Image.BILINEAR)) for k in range(3)], -1); ww = np.asarray(Image.fromarray(w).resize(s, Image.BOX).resize(c.size, Image.BILINEAR)); v = (w < .01) & (ww > .02); m[v] = mm[v] / ww[v][:, None]; w = np.where(v, 1, w)
a[..., :3] = np.where(w[..., None] > 0, m / np.maximum(w, 1e-3)[..., None], [60, 80, 40]).clip(0, 255).astype(np.uint8); Image.fromarray(a).save(os.path.join(T, 'feuilles_c.webp'), quality=84, method=6, exact=True)
Image.open(os.path.join(BR, 'feuilles_n.png')).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(T, 'feuilles_n.webp'), quality=84, method=6)
print(round(sum(os.path.getsize(os.path.join(T, f)) for f in os.listdir(T)) / 1e6, 2), 'Mo', len(os.listdir(T)))
