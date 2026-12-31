// Écrit les cartes du moteur dans un fichier JSON, pour Blender. node tools/crue/cartes.mjs <fichier.json>
import { writeFileSync } from 'node:fs';
import { LEVELS, makeMap, W, H } from '../../crue/engine/sim.js';
writeFileSync(process.argv[2], JSON.stringify({ W, H, maps: LEVELS.map((_, l) => { const m = makeMap(l); return { theme: m.theme, paths: m.paths.map((p) => p.pts), base: [...m.base], g: [...m.g], bx: m.bx, by: m.by, seed: LEVELS[l].seed }; }) }));
