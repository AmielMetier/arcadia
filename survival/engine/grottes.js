// survival/engine/grottes.js — les grottes : une entrée dans un rocher sur l'île, et la grotte elle-même, tirée de sa graine, rangée à l'écart
// de la carte (x > ZG). Là-bas le sol, l'eau et le biome se lisent comme ailleurs (archipel.js) : marcher, chasser, poser un feu marche tout seul.
import { mulberry, noise2, clamp, smooth } from './rng.js';
export const ZG = 2500, COTEG = 130, NIVG = 40, LARG = 1.45; // demi-côté d'une grotte, hauteur de son entrée, demi-largeur de la bouche
const X0 = 3200, PASX = 700, PG = .5, NG = COTEG * 2 / PG + 1;
/** x, z, cap : la bouche, et le côté où elle regarde ; T température ; niv difficulté ; hote : qui y vit [espèce, nombre] ; garde : le vieux gardien de la dernière salle */
export const GROTTES = [
  { nom: 'Grotte du Ruisseau', x: -75, z: 290, cap: .79, g: 11, T: 14, th: 'calcaire', niv: 1, hote: [['compy', 3], ['arthro', 1]], garde: 'raptor', fr: 'Des silhouettes écrasent des baies noires au mortier. Plus bas, une grande bête dort, puis les porte sur son dos.' },
  { nom: 'Antre des Raptors', x: -295, z: -30, cap: .79, g: 24, T: 17, th: 'mousse', niv: 2, hote: [['raptor', 2], ['arthro', 2]], garde: 'carno', fr: 'Une bande de raptors, peinte en cercle. Celui du milieu est plus grand que les autres, et tous le regardent.' },
  { nom: 'Boyaux de Braise', x: 632, z: -766, cap: 1.97, g: 37, T: 41, th: 'lave', niv: 3, hote: [['raptor', 3], ['compy', 4], ['arthro', 2]], garde: 'carno', fr: 'La montagne crache du feu. Des gens portent des pierres qui brillent vers les flammes, et en tirent des lames.' },
  { nom: 'Caverne Bleue', x: -1110, z: -1010, cap: 3.54, g: 45, T: -13, th: 'glace', niv: 3, hote: [['raptor', 3], ['compy', 4]], garde: 'yuty', fr: 'Un mammouth cerné par des lances. À côté, les mêmes chasseurs lui tendent des herbes, et il les suit.' },
  { nom: 'Faille Rouge', x: 975, z: 120, cap: 5.11, g: 58, T: 25, th: 'gres', niv: 2, hote: [['arthro', 3], ['raptor', 2]], garde: 'rex', fr: 'Une main soulève un œuf plus gros qu’une tête. Derrière, deux ombres immenses arrivent.' },
  { nom: 'Trou des Palétuviers', x: 194, z: 1134, cap: 2.75, g: 63, T: 21, th: 'vase', niv: 2, hote: [['arthro', 2], ['compy', 5]], garde: 'croco', fr: 'Un homme pêche, assis. Sous sa ligne, le poisson est dessiné dix fois plus grand que lui.' },
  { nom: 'Sous les Racines', x: -1090, z: 360, cap: 3.54, g: 71, T: 11, th: 'racines', niv: 3, hote: [['arthro', 3], ['raptor', 3]], garde: 'theri', fr: 'Un arbre monte jusqu’au plafond. Dans ses racines, des gens dorment, et une bête griffue veille sur eux.' },
];
export const numG = (x) => x < ZG ? -1 : clamp(Math.round((x - X0) / PASX), 0, GROTTES.length - 1);
const seg = (x, z, s) => { const a = s.b.x - s.a.x, b = s.b.z - s.a.z, t = clamp(((x - s.a.x) * a + (z - s.a.z) * b) / (a * a + b * b)); return [Math.hypot(x - s.a.x - a * t, z - s.a.z - b * t) - s.l, s.a.y + (s.b.y - s.a.y) * t, s.h]; };
/** le plan : une suite de salles qui s'enfonce, des culs-de-sac sur les côtés, et la grande salle au bout */
function plan(G) {
  const R = mulberry(G.g * 7919);
  for (let essai = 0; ; essai++) {
    const S = [{ x: 0, z: 0, r: 2.3, h: 3.5, y: 0 }], L = []; let a = R() * 6.283, ok = true; const n = 3 + G.niv, a0 = a, loin = (x, z, r, sauf) => S.every((o) => o === sauf || Math.hypot(o.x - x, o.z - z) > o.r + r + 7);
    const lie = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z), e = (R() - .5) * 7, m = { x: (p.x + q.x) / 2 - (q.z - p.z) / d * e, z: (p.z + q.z) / 2 + (q.x - p.x) / d * e, y: (p.y + q.y) / 2 }, l = 2.25 + R() * .55, h = 3.7 + R() * 1.1; L.push({ a: p, b: m, l, h }, { a: m, b: q, l, h }); };
    for (let i = 0; i < n && ok; i++) { const p = S.at(-1), fin = i === n - 1, r = fin ? 13 + R() * 1.5 : 6.5 + R() * 4, d = p.r + r + 9 + R() * 8; let q = null; for (let t = 0; t < 14 && !q; t++) { const b = a + (i ? (R() - .5) * 2.3 : 0), x = p.x + Math.cos(b) * d, z = p.z + Math.sin(b) * d; if (loin(x, z, r, p)) { q = { x, z, r, h: fin ? 10 : 5 + R() * 3.4, y: p.y - 1 - R() * Math.min(3.4, d * .09), fin }; a = b; } } if (!q) { ok = false; break; } lie(p, q); S.push(q); }
    if (!ok) continue; const ch = S.slice(1, -1); for (const p of ch.slice(0, 2 + G.niv)) { const r = 4.6 + R() * 1.8; for (let t = 0; t < 20; t++) { const b = R() * 6.283, d = p.r + r + 6 + R() * 6, x = p.x + Math.cos(b) * d, z = p.z + Math.sin(b) * d; if (!loin(x, z, r, p) || L.some((s) => s.a !== p && s.b !== p && seg(x, z, s)[0] < r + 5)) continue; const q = { x, z, r, h: 4.2 + R(), y: p.y + (R() - .5) * 2, bout: true }; lie(p, q); S.push(q); break; } }
    const mx = (Math.min(...S.map((s) => s.x - s.r)) + Math.max(...S.map((s) => s.x + s.r))) / 2, mz = (Math.min(...S.map((s) => s.z - s.r)) + Math.max(...S.map((s) => s.z + s.r))) / 2; if (S.some((s) => Math.abs(s.x - mx) + s.r > COTEG - 8 || Math.abs(s.z - mz) + s.r > COTEG - 8) || !S.some((s) => s.bout)) continue;
    const vu = new Set(); for (const o of [...S, ...L.map((s) => s.a), ...L.map((s) => s.b)]) if (!vu.has(o)) { vu.add(o); o.x -= mx; o.z -= mz; } const pil = []; for (const s of S) if (s.r > 7.5) for (let k = 0; k < (s.fin ? 3 : 1 + (R() < .5 ? 1 : 0)); k++) { const b = R() * 6.283, d = s.r * (.42 + R() * .2), x = s.x + Math.cos(b) * d, z = s.z + Math.sin(b) * d, r = .8 + R() * .8; if (L.every((q) => seg(x, z, q)[0] + q.l > r + 1.7)) /* jamais en travers du passage */ pil.push([x, z, r]); } return { S, L, pil, a0, R };
  }
}
export class Grotte {
  constructor(i) {
    const G = this.G = GROTTES[i], P = plan(G), g = G.g; this.i = i; this.S = P.S; this.L = P.L; this.x = X0 + i * PASX; this.z = 0; this.sol = new Float32Array(NG * NG); this.D = new Float32Array(NG * NG); this.H = new Float32Array(NG * NG);
    for (let j = 0; j < NG; j++) for (let k = 0; k < NG; k++) {
      const x = k * PG - COTEG, z = j * PG - COTEG, c = j * NG + k; let d = 1e9, sw = 0, y = 0, h = 0; const met = (e, yy, hh) => { const q = clamp(.5 + .5 * (d - e) / 2.2); d = d * (1 - q) + e * q - 2.2 * q * (1 - q); const w = Math.exp(-Math.max(-6, e) * .75); sw += w; y += yy * w; h += hh * w; };
      for (const s of P.S) { const e = Math.hypot(x - s.x, z - s.z) - s.r; if (e < 9) met(e, s.y, s.h); } for (const s of P.L) { const e = seg(x, z, s); if (e[0] < 9) met(...e); }
      if (d > 4) { this.D[c] = Math.min(d, 9); this.sol[c] = NIVG + 14; this.H[c] = 1; continue; } y /= sw; h /= sw; for (const [a, b, r] of P.pil) d = Math.max(d, r - Math.hypot(x - a, z - b)); d += noise2(x / 4.3, z / 4.3, g) * .62 + noise2(x / 1.7, z / 1.7, g + 1) * .24; const plat = NIVG + y + noise2(x / 9, z / 9, g + 2) * .45 + noise2(x / 2.7, z / 2.7, g + 3) * .15; this.D[c] = d; this.H[c] = h; this.sol[c] = plat + Math.max(0, d + .75) * 3.6;
    }
    const e = P.S[0], c = Math.cos(P.a0), s = Math.sin(P.a0), W = (x, z) => { const X = this.x + x, Z = this.z + z; return { x: X, y: this.hauteur(X, Z), z: Z }; }, R = mulberry(g * 31 + 5); this.porte = { ...W(e.x - c * .6, e.z - s * .6), dx: c, dz: s }; this.debut = { ...W(e.x + c * 5, e.z + s * 5), cap: Math.atan2(-s, c) };
    // ce qu'on y trouve : coffres dans les culs-de-sac, peinture au fond, champignons et filons le long des parois, bêtes dans les salles
    const fin = P.S.find((q) => q.fin), bouts = P.S.filter((q) => q.bout), murDe = (q, a, m = .9) => { let r = .5; while (r < 30 && this.d(this.x + q.x + Math.cos(a) * r, this.z + q.z + Math.sin(a) * r) < -m) r += .1; return { ...W(q.x + Math.cos(a) * r, q.z + Math.sin(a) * r), r: Math.atan2(Math.sin(a), -Math.cos(a)) }; };
    this.coffres = bouts.map((q, n) => ({ id: i * 10 + n, ...murDe(q, R() * 6.28, 1.5) })); const va = (() => { const l = P.L.at(-1 - 2 * bouts.length); return Math.atan2(fin.z - l.a.z, fin.x - l.a.x); })(); this.coffres.push({ id: i * 10 + 9, ...murDe(fin, va + .75, 1.6), or: 1 }); this.fresque = murDe(fin, va - .1, .72);
    this.flore = []; let n = 0; const pose = (k, a, b, m, s0, s1) => { for (let t = 0; t < 900 && m > 0; t++) { const q = P.S[1 + Math.floor(R() * (P.S.length - 1))], x = this.x + q.x + (R() - .5) * 2 * q.r, z = this.z + q.z + (R() - .5) * 2 * q.r, d = this.d(x, z); if (d < a || d > b || this.flore.some((o) => Math.hypot(o.x - x, o.z - z) < 2.4) || this.coffres.some((o) => Math.hypot(o.x - x, o.z - z) < 2.2) || Math.hypot(this.fresque.x - x, this.fresque.z - z) < 4) continue; m--; this.flore.push({ id: IDG + i * 256 + n++, k, x, y: this.hauteur(x, z) - .04, z, s: s0 + R() * (s1 - s0), r: R() * 6.283 }); } }; pose('champi', -2.6, -.95, 16 + G.niv * 4, .8, 1.5); pose('filon', -2.2, -1.1, 4 + G.niv, .8, 1.2); pose('filfer', -2.4, -1.2, 3 + G.niv, .7, 1);
    this.betes = []; const salles = P.S.filter((q) => q !== e && !q.fin && !q.bout); G.hote.forEach(([k, m], u) => { const q = salles[(u + 1) % salles.length]; for (let t = 0; t < m; t++) { const a = R() * 6.28; this.betes.push({ e: k, ...W(q.x + Math.cos(a) * 2.6, q.z + Math.sin(a) * 2.6), gr: u }); } }); this.betes.push({ e: G.garde, ...W(fin.x, fin.z), anc: 1, ray: fin.r + 4 }); this.fin = W(fin.x, fin.z);
  }
  lis(T, x, z) { const u = clamp((x - this.x + COTEG) / PG, 0, NG - 1.001), v = clamp((z - this.z + COTEG) / PG, 0, NG - 1.001), i = u | 0, j = v | 0, k = j * NG + i, a = u - i, b = v - j; return (T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + NG] * (1 - a) + T[k + NG + 1] * a) * b; }
  hauteur(x, z) { return this.lis(this.sol, x, z); }
  /** rien entre les deux points ? */
  libre(x, z, a, b) { const n = Math.ceil(Math.hypot(a - x, b - z) / .8); for (let i = 1; i < n; i++) if (this.d(x + (a - x) * i / n, z + (b - z) * i / n) > -.6) return false; return true; }
  /** par où passer pour aller là-bas : le prochain carrefour, de salle en couloir */
  vers(x, z, tx, tz) {
    const N = this.N ??= (() => { const N = [...new Set(this.L.flatMap((s) => [s.a, s.b]))]; for (const o of N) o.v = []; for (const s of this.L) { s.a.v.push(s.b); s.b.v.push(s.a); } return N; })(), pres = (x, z) => { let b = null, m = 1e9; for (const o of N) { const d = Math.hypot(o.x + this.x - x, o.z + this.z - z); if (d < m) { m = d; b = o; } } return b; };
    const a = pres(x, z), b = pres(tx, tz), de = new Map([[b, null]]), F = [b]; for (let i = 0; i < F.length && !de.has(a); i++) for (const o of F[i].v) if (!de.has(o)) { de.set(o, F[i]); F.push(o); } let r = null; for (let o = a; o; o = de.get(o)) { const X = o.x + this.x, Z = o.z + this.z; if (!r || Math.hypot(r[0] - x, r[1] - z) < 1 || this.libre(x, z, X, Z)) r = [X, Z]; else break; } return r;
  }
  /** distance à la paroi, négative à l'intérieur */
  d(x, z) { return this.lis(this.D, x, z); }
  /** hauteur libre au-dessus du sol plat ; baisse vers les parois */
  voute(x, z) { const d = this.d(x, z); return this.lis(this.H, x, z) * (1 - .42 * smooth(-3.4, .3, d)); }
}
export const IDG = 4e6, grottes = []; // numéros des champignons et filons : après ceux de la forêt
export const grotte = (i) => i < 0 ? null : grottes[i] ??= new Grotte(i);
export const grotteEn = (x) => x < ZG ? null : grotte(numG(x));
/** repère de la bouche la plus proche : [grotte, a vers l'extérieur, b en travers] */
export function bouche(x, z, d = 14) { if (x > ZG) return null; for (const G of GROTTES) { const u = x - G.x, v = z - G.z; if (u * u + v * v > d * d) continue; const c = Math.cos(G.cap), s = -Math.sin(G.cap); return [G, u * c + v * s, -u * s + v * c]; } return null; }
export const ROC = { r: 6.3, a: -5.6 }; // le rocher de l'entrée : rayon, et centre en retrait de la bouche
/** le rocher arrête, sauf dans le couloir ; rend vrai s'il a touché */
export function bloque(p, r) { const q = bouche(p.x, p.z); if (!q || p.y > q[0].y + 6.5) return false; const [G, a, b] = q, d = Math.hypot(a - ROC.a, b); if (d > ROC.r + r) return false; let na = a, nb = b; if (Math.abs(b) < LARG + .25 && a > -4.4 && r < 1) { const l = Math.max(.1, LARG - r * .7); if (Math.abs(b) < l && a > -3.6) return false; nb = clamp(b, -l, l); na = Math.max(a, -3.6); } else { const k = (ROC.r + r) / d; na = d < .05 ? ROC.a - ROC.r - r : ROC.a + (a - ROC.a) * k; nb = d < .05 ? 0 : b * k; } const c = Math.cos(G.cap), s = -Math.sin(G.cap); p.x = G.x + na * c - nb * s; p.z = G.z + na * s + nb * c; return true; }
/** devant l'entrée, dehors */
export const devant = (G, d = 3) => { const x = G.x + Math.cos(G.cap) * d, z = G.z - Math.sin(G.cap) * d; return { x, z }; };
