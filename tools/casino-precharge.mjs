// tools/casino-precharge.mjs : écrit dans casino/index.html la liste des fichiers à demander dès l'ouverture de la page.
// Sans elle, les modules se découvrent en cascade, et les modèles et les images ne partent qu'une fois la salle construite.
//   node tools/casino-precharge.mjs          réécrit la liste (à relancer quand un module ou un gros fichier de la grande salle change de nom)
//   node tools/casino-precharge.mjs --check  vérifie seulement (code de sortie 1 si elle est périmée)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'casino'), HTML = path.join(DIR, 'index.html');
const THREE = path.join(ROOT, 'shared/vendor/three/three.module.min.js'), seen = new Set();
(function walk(f) {
  if (seen.has(f)) return; seen.add(f); if (f === THREE) return;
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) {
    const s = m[1] || m[2]; if (s === 'three') walk(THREE); else if (s.startsWith('.')) walk(path.resolve(path.dirname(f), s));
  }
})(path.join(DIR, 'app.js'));
// les plus gros fichiers de la grande salle, demandés de toute façon
const MODELES = ['models/palace.glb', 'models/gens/hommes.glb', 'models/gens/femmes.glb', 'models/gens/m030.glb', 'models/gens/m031.glb', 'models/wine_bottles_01.glb'];
const IMAGES = ['tex/lumiere_sol.webp', 'tex/lumiere_murs.webp', 'tex/lumiere_plafond.webp', 'tex/toiles.webp', 'img/cartes.webp', '../backrooms/tex/moquette_rase.jpg'];
for (const f of MODELES) if (!fs.existsSync(path.join(DIR, f))) { console.error('fichier introuvable : ' + f); process.exit(1); }
const rel = (f) => path.relative(DIR, f).split(path.sep).join('/');
const V = /LUMIERE\s*=\s*\{[^}]*?\bv:\s*['"]?([\w.]+)/.exec(fs.readFileSync(path.join(DIR, 'view/bake-data.js'), 'utf8'))?.[1];
const liste = [...[...seen].slice(1).map((f) => `<link rel="modulepreload" href="${rel(f)}">`),
  ...MODELES.map((f) => `<link rel="preload" as="fetch" crossorigin href="${f}">`),
  ...IMAGES.map((f) => `<link rel="preload" as="image" crossorigin href="${f}${/lumiere_/.test(f) ? '?v=' + V : ''}">`)].join('\n');
const src = fs.readFileSync(HTML, 'utf8').replace(/\r\n/g, '\n'), carte = /(<script type="importmap">.*?<\/script>\n)(?:<!-- précharge -->\n[\s\S]*?<!-- \/précharge -->\n)?/;
if (!carte.test(src)) { console.error('carte des imports introuvable'); process.exit(1); }
const out = src.replace(carte, (_, a) => `${a}<!-- précharge -->\n${liste}\n<!-- /précharge -->\n`);
if (process.argv.includes('--check')) { const ok = out === src; console.log(ok ? 'précharge du casino à jour' : 'précharge du casino périmée : node tools/casino-precharge.mjs'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(HTML, out); console.log(`${seen.size - 1} modules, ${MODELES.length} modèles, ${IMAGES.length} images`);
