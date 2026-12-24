#!/usr/bin/env python3
"""Petites affiches de l'accueil et du salon : assets/vignettes/<jeu>.webp (640 × 360), tirées de l'affiche de chaque jeu (`cover` de hub/games.js).
À relancer quand une affiche change ou qu'un jeu est ajouté : python3 tools/vignettes.py
vignettes.json garde l'empreinte des affiches ; tools/test-vignettes.mjs signale une vignette absente ou périmée."""
import hashlib, json, re
from pathlib import Path
from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / 'assets' / 'vignettes'
SORTIE.mkdir(parents=True, exist_ok=True)
notes = {}
for f in re.findall(r"cover: '([^']+)'", (RACINE / 'hub/games.js').read_text(encoding='utf8')):
    src = RACINE / f.split('?')[0]
    jeu = f.split('/')[0]
    notes[jeu] = hashlib.sha256(src.read_bytes()).hexdigest()[:12]
    Image.open(src).convert('RGB').resize((640, 360), Image.LANCZOS).save(SORTIE / f'{jeu}.webp', quality=80, method=6)
(SORTIE / 'vignettes.json').write_text(json.dumps(notes, indent=1, sort_keys=True) + '\n')
print(len(notes), 'vignettes,', sum(p.stat().st_size for p in SORTIE.glob('*.webp')) // 1000, 'ko')
