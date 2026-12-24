// Chaque jeu a sa petite affiche à jour (assets/vignettes, faite par tools/vignettes.py).
import fs from 'node:fs';
import crypto from 'node:crypto';
const R = new URL('../', import.meta.url), lire = (f) => fs.readFileSync(new URL(f, R));
const notes = JSON.parse(lire('assets/vignettes/vignettes.json'));
let ko = 0;
for (const [, f] of lire('hub/games.js').toString().matchAll(/cover: '([^']+)'/g)) {
  const jeu = f.split('/')[0], h = crypto.createHash('sha256').update(lire(f.split('?')[0])).digest('hex').slice(0, 12);
  if (notes[jeu] !== h || !fs.existsSync(new URL(`assets/vignettes/${jeu}.webp`, R))) { ko++; console.error('ÉCHEC', jeu, ': vignette absente ou périmée, lancer python3 tools/vignettes.py'); }
}
if (ko) process.exit(1);
console.log('VIGNETTES : À JOUR');
