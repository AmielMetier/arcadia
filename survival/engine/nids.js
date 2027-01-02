// survival/engine/nids.js — où sont les nids : toujours aux mêmes endroits, tirés de la carte. L'hôte ne retient que ceux qu'on a pillés.
import { mulberry, hash2 } from './rng.js'; import { M, BIOMES as B } from './archipel.js'; import { ESPECES } from './donnees.js'; import { bouche } from './grottes.js';
const CN = 150, NN = Math.floor(2 * M / CN);
// biome -> [espèce, poids]
const QUI = { [B.plage]: [['compy', 1]], [B.jungle]: [['raptor', 3], ['stego', 2], ['compy', 2], ['rex', .5]], [B.prairie]: [['para', 3], ['galli', 3], ['trike', 2], ['stego', 1]], [B.montagne]: [['raptor', 2], ['rex', 1], ['anky', 2]], [B.volcan]: [['anky', 2], ['rex', 1], ['carno', 1]], [B.neige]: [['yuty', 2], ['raptor', 2]], [B.savane]: [['galli', 3], ['carno', 2], ['trike', 2], ['rex', .5]], [B.marais]: [['croco', 3], ['spino', 1], ['compy', 1]], [B.sequoia]: [['theri', 2], ['raptor', 2], ['para', 2], ['stego', 1]] };
/** [{ id, e, x, y, z, n œufs, r rayon }] */
export function nidsDe(c) {
  const L = []; for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
    const R = mulberry(Math.floor(hash2(i, j, 911) * 4294967296)); if (R() > .8) continue;
    for (let t = 0; t < 7; t++) { const x = (i + .1 + R() * .8) * CN - M, z = (j + .1 + R() * .8) * CN - M, q = QUI[c.biome(x, z)], h = c.hauteur(x, z); if (!q || h < c.eau(x, z) + 1 || c.pente(x, z, 1.5) > .3 || Math.hypot(x + 150, z - 610) < 170 || bouche(x, z, 24)) continue;
      let s = 0; for (const a of q) s += a[1]; let r = R() * s, e = q[0][0]; for (const a of q) { r -= a[1]; if (r <= 0) { e = a[0]; break; } } const E = ESPECES[e]; L.push({ id: j * NN + i + 1, e, x, y: h, z, n: 2 + Math.floor(R() * 3), r: .45 + Math.min(1.3, E.r * .55) }); break; }
  } return L;
}
/** l'œuf que pond une espèce */
export const oeufDe = (e) => ESPECES[e].r < 1.05 ? 'oeuf' : 'oeufg';
