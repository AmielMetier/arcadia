// survival/engine/archipel.js — la carte : sept grandes îles, des îlots, un atoll. Le relief est calculé d'avance
// (tools/survie/archipel.mjs) ; ici on le lit : hauteur, pente, biome, niveau d'eau. x vers l'est, z vers le sud, y = 0 à la mer.
export const N = 1024, PAS = 3, M = (N - 1) / 2 * PAS;
export const BIOMES = { ocean: 0, recif: 1, plage: 2, jungle: 3, prairie: 4, montagne: 5, volcan: 6, neige: 7, savane: 8, marais: 9, sequoia: 10 };
export const NOMS = ['Haute mer', 'Récif', 'Plage', 'Jungle', 'Prairie', 'Montagne', 'Terres brûlées', 'Terres gelées', 'Savane rouge', 'Marais', 'Forêt géante'];
export const ILES = [
  { nom: 'Grande Île', t: 'jungle', x: -120, z: 60, r: 560, ex: 1.12 }, { nom: 'Mont Braise', t: 'volcan', x: 830, z: -790, r: 330 }, { nom: 'Île Blanche', t: 'neige', x: -930, z: -930, r: 360 },
  { nom: 'Terre Rouge', t: 'savane', x: 1010, z: 330, r: 330 }, { nom: 'Les Mangroves', t: 'marais', x: 120, z: 1090, r: 270, ex: 1.25 }, { nom: 'Île des Géants', t: 'sequoia', x: -1090, z: 420, r: 300 },
  { nom: 'Atoll', t: 'atoll', x: 880, z: 1090, r: 190 }, { nom: 'Îlot', t: 'ilot', x: 60, z: -900, r: 95 }, { nom: 'Îlot', t: 'ilot', x: 230, z: -820, r: 60 }, { nom: 'Îlot', t: 'ilot', x: -760, z: 1020, r: 110 }, { nom: 'Îlot', t: 'ilot', x: -610, z: 930, r: 55 },
  { nom: 'Îlot', t: 'ilot', x: 690, z: -240, r: 70 }, { nom: 'Îlot', t: 'ilot', x: 640, z: 690, r: 62 }, { nom: 'Îlot', t: 'ilot', x: -800, z: -360, r: 66 }, { nom: 'Îlot', t: 'ilot', x: 1290, z: -320, r: 58 }, { nom: 'Îlot', t: 'ilot', x: -260, z: -760, r: 46 },
];
// eau douce : r = rayon, p = profondeur ; le niveau est trouvé par l'outil
export const LACS = [{ x: 190, z: 190, r: 62, p: 7 }, { x: -60, z: 395, r: 26, p: 3 }, { x: -520, z: 160, r: 30, p: 4 }, { x: 250, z: -170, r: 24, p: 3 }, { x: 1030, z: 300, r: 26, p: 3 }, { x: -1100, z: 430, r: 34, p: 5 }, { x: -900, z: -800, r: 30, p: 4 }, { x: 760, z: -600, r: 18, p: 3 }, { x: -770, z: 1010, r: 14, p: 2 }];
export class Archipel {
  constructor(octets) {
    const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength), l = v.getUint32(0, true), t = JSON.parse(new TextDecoder().decode(octets.subarray(4, 4 + l))), o = octets.subarray(4 + l), H = this.H = new Float32Array(N * N), n = N * N; let g = 0, b = 0;
    for (let k = 0; k < n; k++) { const d = o[k] | o[k + n] << 8; if (k % N) b = b + d & 65535; else { g = g + d & 65535; b = g; } H[k] = b / 160 - 80; }
    this.B = o.slice(2 * n, 3 * n); this.lacs = t.lacs;
  }
  hauteur(x, z) { let u = (x + M) / PAS, v = (z + M) / PAS; if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return -60; const i = u | 0, j = v | 0, k = j * N + i, H = this.H; u -= i; v -= j; return u + v < 1 ? H[k] + (H[k + 1] - H[k]) * u + (H[k + N] - H[k]) * v : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - u) + (H[k + 1] - H[k + N + 1]) * (1 - v); }
  pente(x, z, e = 2) { return Math.hypot(this.hauteur(x + e, z) - this.hauteur(x - e, z), this.hauteur(x, z + e) - this.hauteur(x, z - e)) / (2 * e); }
  biome(x, z) { const i = Math.round((x + M) / PAS), j = Math.round((z + M) / PAS); return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.B[j * N + i]; }
  /** niveau de l'eau ici (la mer, ou un lac plus haut) */
  eau(x, z) { for (const L of this.lacs) { const a = x - L.x, b = z - L.z; if (a * a + b * b < L.r * L.r * 1.5) return L.y; } return 0; }
  douce(x, z) { for (const L of this.lacs) { const a = x - L.x, b = z - L.z; if (a * a + b * b < L.r * L.r * 1.5) return true; } return false; }
  fond(x, z) { return this.eau(x, z) - this.hauteur(x, z); }
  ile(x, z) { let b = null, m = 1.25; for (const L of ILES) { const d = Math.hypot((x - L.x) / (L.ex || 1), z - L.z) / L.r; if (d < m) { m = d; b = L; } } return b; }
}
export async function lireArchipel(src) { // navigateur : adresse ; Node : octets déjà lus
  const s = typeof src === 'string' ? (await fetch(src)).body : new Blob([src]).stream(); return new Archipel(new Uint8Array(await new Response(s.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
}
