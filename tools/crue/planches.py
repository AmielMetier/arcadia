"""Range les images de Blender dans crue/img/ : python tools/crue/planches.py <dossier des PNG>
Écrit tours.webp, creatures.webp, decor.webp, carte0.webp…, et crue/view/planches.js (où est chaque image, et son point au sol)."""
import sys, os, re, json, glob
import numpy as np
from PIL import Image
D = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(ROOT, 'crue', 'img'); os.makedirs(OUT, exist_ok=True)
PXS = 96; BAS = {'tours': 0.8, 'creatures': 0.9, 'kraken': 1.5, 'decor': 1.0}   # comme CADRE de images.py
FAM = {'tours': r'(pompe|brasier|givre|harpon|eclair|mortier|barrage)\d_', 'creatures': r'(goutte|anguille|crabe|meduse|golem|kraken)_\d_'}
out = {}
fichiers = {os.path.basename(f)[:-4]: f for f in glob.glob(os.path.join(D, '*.png')) if not os.path.basename(f).startswith('carte')}
fam = lambda n: next((k for k, r in FAM.items() if re.match(r, n)), 'decor')
for F in ('tours', 'creatures', 'decor'):
    L = []
    for n, f in fichiers.items():
        if fam(n) != F: continue
        im = Image.open(f).convert('RGBA'); w, h = im.size; a = np.asarray(im).astype(float).copy()
        bord = np.minimum(1, np.minimum.outer(np.minimum(np.arange(h) + 1, h - np.arange(h)) / 7, np.minimum(np.arange(w) + 1, w - np.arange(w)) / 9)); a[..., 3] *= bord   # l'ombre coupée par le cadre s'efface
        a[..., 3] = np.clip((a[..., 3] - 14) / 241 * 255, 0, 255); im = Image.fromarray(a.astype('uint8')); b = im.getbbox(); bas = BAS['kraken' if n.startswith('kraken') else F]
        L.append((n, im.crop(b), round(w / 2 - b[0], 1), round(h - bas * PXS - b[1], 1)))
    L.sort(key=lambda t: (-t[1].height, t[0])); lar = {'tours': 2048, 'creatures': 2560, 'decor': 1024}[F]; x = y = hl = 0; pos = {}
    for n, im, ax, ay in L:
        if x + im.width > lar: x = 0; y += hl + 2; hl = 0
        pos[n] = [x, y, im.width, im.height, ax, ay]; x += im.width + 2; hl = max(hl, im.height)
    P = Image.new('RGBA', (lar, y + hl))
    for n, im, *_ in L: P.paste(im, tuple(pos[n][:2]))
    P.save(os.path.join(OUT, F + '.webp'), quality=86, method=6); out[F] = {'f': F + '.webp', 'i': dict(sorted(pos.items()))}; print(F, len(L), P.size, os.path.getsize(os.path.join(OUT, F + '.webp')) // 1024, 'Ko')
for f in glob.glob(os.path.join(D, 'carte*.png')): q = os.path.join(OUT, os.path.basename(f)[:-4] + '.webp'); Image.open(f).convert('RGB').save(q, quality=80, method=6); print(os.path.basename(q), os.path.getsize(q) // 1024, 'Ko')
s = re.search(r'^MX, MY = |MX, MY = (\d+), (\d+)', open(os.path.join(ROOT, 'tools', 'crue', 'images.py'), encoding='utf8').read())
open(os.path.join(ROOT, 'crue', 'view', 'planches.js'), 'w', encoding='utf8', newline='\n').write('// Écrit par tools/crue/planches.py : ne pas modifier à la main. Chaque image : x, y, largeur, hauteur, point au sol.\n'
    + f'export const CASE = {PXS}, MX = {s[1]}, MY = {s[2]};   // pixels par case ; marges des vallées, en cases\nexport const CARTES = Array.from({{ length: 10 }}, (_, k) => `carte${{k}}.webp`);\nexport const PLANCHES = ' + json.dumps(out, separators=(',', ':')).replace('},"', '},\n"').replace('],"', '], "') + ';\n')
