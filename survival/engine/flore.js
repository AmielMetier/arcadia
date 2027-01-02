// survival/engine/flore.js — ce qui pousse et ce qui se ramasse, tiré de la graine : même forêt chez tous, rien à envoyer.
// Le monde est coupé en carrés de CEL mètres ; chaque chose a un numéro (case × 64 + rang) qui sert à dire « coupé ».
import { hash2, noise2, mulberry } from './rng.js'; import { M, BIOMES as B } from './archipel.js'; import { FLORE } from './donnees.js'; import { ZG, IDG, bouche, grotte, grotteEn } from './grottes.js';
export const CEL = 24, NC = Math.ceil(2 * M / CEL);
// biome -> [essence, nombre moyen par case, taille mini, taille maxi, regroupement 0..1]
const PEUPLE = {
  [B.plage]: [['palmier', 1.3, .8, 1.25, .8], ['galet', 1.5, .8, 1.3, 0], ['branche', .9, .8, 1.3, 0], ['rocher', .22, .6, 1.2, .3], ['buisson', .35, .8, 1.1, .5]],
  [B.jungle]: [['jungle', 3.6, .75, 1.35, .25], ['feuillu', 2.1, .8, 1.3, .3], ['palmier', 1, .9, 1.3, .6], ['banane', 3.4, .8, 1.3, .6], ['fougere', 8, .8, 1.6, .4], ['buisson', 2.6, .8, 1.4, .3], ['rocher', .35, .7, 1.4, .2], ['bloc', .1, .7, 1.2, 0], ['branche', .5, .8, 1.3, 0], ['galet', .3, .8, 1.2, 0]],
  [B.prairie]: [['feuillu', .55, .9, 1.5, .8], ['buisson', 1.5, .8, 1.25, .5], ['rocher', .35, .7, 1.4, .3], ['bloc', .07, .8, 1.3, 0], ['fougere', .7, .7, 1.1, .6], ['branche', .3, .8, 1.2, 0], ['galet', .4, .8, 1.2, 0]],
  [B.montagne]: [['sapin', .9, .6, 1.1, .5], ['rocher', 1, .8, 1.7, .2], ['bloc', .4, .8, 1.5, 0], ['galet', .8, .8, 1.2, 0]],
  [B.volcan]: [['mort', .7, .8, 1.3, .4], ['rocher', .8, .8, 1.6, .2], ['bloc', .3, .8, 1.5, 0], ['galet', .6, .8, 1.2, 0]],
  [B.neige]: [['sapin', 2.6, .7, 1.4, .6], ['rocher', .4, .8, 1.5, .2], ['bloc', .14, .8, 1.5, 0], ['branche', .3, .8, 1.2, 0], ['mort', .15, .8, 1.2, 0]],
  [B.savane]: [['acacia', .5, .8, 1.35, .6], ['buisson', .7, .8, 1.1, .6], ['rocher', .5, .8, 1.6, .3], ['bloc', .2, .9, 1.6, 0], ['branche', .4, .8, 1.3, 0], ['galet', .4, .8, 1.2, 0], ['mort', .12, .8, 1.2, 0]],
  [B.marais]: [['mangrove', 2.6, .8, 1.4, .3], ['roseau', 3.2, .8, 1.3, .7], ['fougere', 1.8, .8, 1.3, .4], ['buisson', .7, .8, 1.2, .3], ['mort', .25, .9, 1.3, 0], ['branche', .5, .8, 1.3, 0]],
  [B.sequoia]: [['sequoia', .7, .75, 1.35, 0], ['sapin', .7, .6, 1.1, .5], ['fougere', 8, .8, 1.7, .2], ['buisson', .9, .8, 1.2, .4], ['rocher', .35, .8, 1.5, .2], ['branche', .6, .8, 1.4, 0]],
};
// une seule de ces choses par case, au rang 63 que rien d'autre ne prend : la forêt d'avant ne bouge pas
/** un rocher s'enfonce assez pour que son bord le plus bas touche le sol, même en pente */
const assise = (c, x, z, y, s, r) => { let m = y; for (let n = 0; n < 8; n++) m = Math.min(m, c.hauteur(x + Math.cos(n * .785) * r * s, z + Math.sin(n * .785) * r * s)); return Math.max(y - 1.05 * s * r, Math.min(y - .24 * s, m - .1 * s)); };
const RARE = { [B.montagne]: ['filfer', .32, .8, 1.25], [B.volcan]: ['filfer', .24, .8, 1.3], [B.neige]: ['filfer', .1, .8, 1.25], [B.sequoia]: ['filfer', .035, .7, 1], [B.prairie]: ['ble', .5, .9, 1.4], [B.savane]: ['ble', .3, .8, 1.2] };
export class Flore {
  constructor(carte, graine = 7) { this.c = carte; this.g = graine; this.cases = new Map(); }
  /** contenu d'une case : [{ id, k, x, y, z, s taille, r orientation }] */
  la(i, j) {
    const cle = j * NC + i; let L = this.cases.get(cle); if (L) return L; L = []; if (i < 0 || j < 0 || i >= NC || j >= NC) return L;
    const R = mulberry(Math.floor(hash2(i, j, this.g) * 4294967296)), c = this.c, x0 = i * CEL - M, z0 = j * CEL - M, pris = []; let n = 0;
    const b0 = c.biome(x0 + CEL / 2, z0 + CEL / 2), P = new Set([b0, c.biome(x0 + 3, z0 + 3), c.biome(x0 + CEL - 3, z0 + CEL - 3)]);
    for (const b of P) for (const [k, nb, a, e, gr] of PEUPLE[b] || []) {
      const d = gr ? Math.max(0, 1 + gr * 2.4 * noise2(x0 / 46, z0 / 46, k.length * 31 + k.charCodeAt(0))) : 1, q = nb * d; let m = Math.floor(q) + (R() < q % 1 ? 1 : 0), f = FLORE[k];
      while (m-- > 0 && n < 63) { const x = x0 + R() * CEL, z = z0 + R() * CEL, s = a + (e - a) * R(), r = R() * 6.283, id = cle * 64 + n++; if (c.biome(x, z) !== b) continue; const bo = bouche(x, z, 15); if (bo && (Math.hypot(bo[1] + 5, bo[2]) < 9.5 || bo[1] > -2 && Math.abs(bo[2]) < 2.6)) continue; const y = c.hauteur(x, z), eau = c.eau(x, z); if (y < eau + (k === 'mangrove' ? -.9 : k === 'roseau' ? -.6 : .35)) continue; const p = c.pente(x, z); if (p > (f.roc ? 1.3 : k === 'sapin' ? 1 : .72)) continue;
        const ray = (f.r || .35) * s + (f.main ? .5 : 1.3); if (pris.some((o) => (o[0] - x) ** 2 + (o[1] - z) ** 2 < (o[2] + ray) ** 2 * (f.main ? .35 : 1))) continue; pris.push([x, z, ray]); L.push({ id, k, x, y: f.roc ? assise(c, x, z, y, s, f.r) : y - .04, z, s, r }); }
    }
    const S = mulberry(Math.floor(hash2(i, j, this.g + 911) * 4294967296)), U = RARE[b0]; if (U && S() < U[1] * (U[0] === 'ble' ? Math.max(0, 1 + 3 * noise2(x0 / 90, z0 / 90, 77)) : 1)) for (let q = 0; q < 14; q++) { const k = U[0], f = FLORE[k], x = x0 + 2 + S() * (CEL - 4), z = z0 + 2 + S() * (CEL - 4), s = U[2] + (U[3] - U[2]) * S(), r = S() * 6.283, y = c.hauteur(x, z); if (c.biome(x, z) !== b0 || y < c.eau(x, z) + .4 || c.pente(x, z) > .6 || bouche(x, z, 15) || pris.some((o) => (o[0] - x) ** 2 + (o[1] - z) ** 2 < (o[2] + (f.r || .5) * s + .8) ** 2)) continue; L.push({ id: cle * 64 + 63, k, x, y: f.roc ? assise(c, x, z, y, s, 1): y - .04, z, s, r }); break; }
    if (this.cases.size > 9000) this.cases.clear(); this.cases.set(cle, L); return L;
  }
  ici(x, z) { return this.la(Math.floor((x + M) / CEL), Math.floor((z + M) / CEL)); }
  autour(x, z, r, f) { if (x > ZG) { for (const o of grotteEn(x).flore) { const u = o.x - x, v = o.z - z; if (u * u + v * v < r * r) f(o, u * u + v * v); } return; } const a = Math.floor((x - r + M) / CEL), b = Math.floor((x + r + M) / CEL), c = Math.floor((z - r + M) / CEL), d = Math.floor((z + r + M) / CEL); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const o of this.la(i, j)) { const u = o.x - x, v = o.z - z; if (u * u + v * v < r * r) f(o, u * u + v * v); } }
  trouve(id) { if (id >= IDG) return grotte(Math.floor((id - IDG) / 256))?.flore.find((o) => o.id === id); const c = Math.floor(id / 64); return this.la(c % NC, Math.floor(c / NC)).find((o) => o.id === id); }
}
