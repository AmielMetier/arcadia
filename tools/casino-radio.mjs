// Radio du casino : écrit casino/radio/liste.json, la liste des morceaux posés dans casino/radio (un site statique ne sait pas lire un dossier).
// node tools/casino-radio.mjs : à lancer après avoir ajouté ou retiré une musique, avant de publier.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cleanList, titleOf } from '../casino/engine/radio.js';
const dir = fileURLToPath(new URL('../casino/radio/', import.meta.url));
const list = cleanList(readdirSync(dir).map((n) => n.normalize('NFC')));
writeFileSync(dir + 'liste.json', JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} morceau(x) dans la radio`);
for (const n of list) { const mo = statSync(dir + n).size / 1e6; console.log(`  ${titleOf(n)} · ${mo.toFixed(1)} Mo${mo > 8 ? '  (lourd : long à charger pour les autres joueurs)' : ''}`); }
