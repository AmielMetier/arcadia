// survival/engine/monde.js — ce sur quoi on marche et ce qui arrête : relief, troncs, roches, maisons. Puis le déplacement,
// le même chez tous : à pied, à la nage, sur une monture, à la barre du radeau.
import { Flore } from './flore.js'; import { FLORE, POSES, COTE, HMUR, ESPECES, BATEAUX } from './donnees.js'; import { clamp } from './rng.js'; import { M } from './archipel.js'; import { ZG, GROTTES, grotteEn, bloque } from './grottes.js'; import { nidsDe } from './nids.js';
const G = 22, CP = 8;
export class Monde {
  constructor(carte) { this.c = carte; this.flore = new Flore(carte); this.coupes = new Map(); this.poses = new Map(); this.grille = new Map(); this.bateaux = new Map(); for (const G of GROTTES) G.y = carte.hauteur(G.x, G.z); this.nids = nidsDe(carte); }
  cle(x, z) { return Math.floor(x / CP) * 4096 + Math.floor(z / CP); }
  ajoutePose(p) { this.retirePose(p.id); this.poses.set(p.id, p); const k = this.cle(p.x, p.z); let L = this.grille.get(k); if (!L) this.grille.set(k, L = []); L.push(p); p._k = k; }
  retirePose(id) { const p = this.poses.get(id); if (!p) return; this.poses.delete(id); const L = this.grille.get(p._k); if (L) { const i = L.indexOf(p); if (i >= 0) L.splice(i, 1); } }
  posesPres(x, z, f) { const a = Math.floor(x / CP), b = Math.floor(z / CP); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const L = this.grille.get(i * 4096 + j); if (L) for (const p of L) f(p); } }
  local(p, x, z) { const c = Math.cos(p.r), s = Math.sin(p.r), a = x - p.x, b = z - p.z; return [a * c - b * s, a * s + b * c]; } // repère de la pose (r tourne comme rotation.y)
  /** hauteur où l'on se tient : relief, roches, planchers et toits sous les pieds */
  sol(x, z, y = 1e9) {
    let h = this.c.hauteur(x, z); const t = y + .65;
    this.posesPres(x, z, (p) => { const k = POSES[p.t].k; if (k !== 'fond' && k !== 'toit') return; const [a, b] = this.local(p, x, z); if (Math.abs(a) < COTE / 2 + .08 && Math.abs(b) < COTE / 2 + .08) { const q = p.y + (k === 'toit' ? .12 : 0); if (q <= t && q > h) h = q; } });
    if (y < 1e8) this.flore.autour(x, z, 3.2, (o, d) => { const f = FLORE[o.k]; if (!f.roc || this.coupes.has(o.id)) return; const r = f.r * o.s * .8, q = o.y + f.r * o.s * .78; if (d < r * r && q <= t && q > h) h = q; });
    return h;
  }
  /** repousse un cercle (rayon r, pieds y, hauteur ht) hors des troncs, roches et murs ; rend vrai s'il a touché */
  pousse(p, r, ht = 1.8, gros = false) {
    let t = false;
    if (p.x > ZG) { const g = grotteEn(p.x), m = -.55 - r, d = g.d(p.x, p.z); if (d > m) { let a = g.d(p.x + .3, p.z) - g.d(p.x - .3, p.z), b = g.d(p.x, p.z + .3) - g.d(p.x, p.z - .3); const l = Math.hypot(a, b); if (l > 1e-4) { const q = Math.min(d - m, .8) / l; p.x -= a * q; p.z -= b * q; t = true; } } } else if (bloque(p, r)) t = true;
    this.flore.autour(p.x, p.z, 4.5, (o, d2) => { const f = FLORE[o.k]; if (!f.r || this.coupes.has(o.id) || (gros && !f.roc && f.r * o.s < .6)) return; if (f.roc && p.y > o.y + f.r * o.s * .78 - .5) return; const R = f.r * o.s * (f.roc ? .86 : 1) + r; if (d2 < R * R && d2 > 1e-9) { const d = Math.sqrt(d2); p.x = o.x + (p.x - o.x) / d * R; p.z = o.z + (p.z - o.z) / d * R; t = true; } });
    this.posesPres(p.x, p.z, (q) => { const P = POSES[q.t]; if (P.k === 'mur' || P.k === 'porte') { if (p.y > q.y + HMUR - .3 || p.y + ht < q.y + .2) return; const [a, b] = this.local(q, p.x, p.z), e = .1 + r; if (Math.abs(b) > e || Math.abs(a) > COTE / 2 + r) return; if (P.k === 'porte') { const l = .52 - Math.min(r, .3) * .4; if (q.o && Math.abs(a) < l) return; } let na = a, nb = b; if (Math.abs(a) > COTE / 2) na = Math.sign(a) * (COTE / 2 + r); else nb = (b < 0 ? -1 : 1) * e; const c = Math.cos(q.r), s = Math.sin(q.r); p.x = q.x + na * c + nb * s; p.z = q.z - na * s + nb * c; t = true; }
      else if (P.k === 'meuble' && q.t !== 'couche') { if (p.y > q.y + (P.ht || 1) || p.y + ht < q.y) return; const a = p.x - q.x, b = p.z - q.z, d = Math.hypot(a, b), R = P.r * .8 + r; if (d < R && d > 1e-6) { p.x = q.x + a / d * R; p.z = q.z + b / d * R; t = true; } }
      else if (P.k === 'fond') { const h = q.y - p.y; if (h < .66 || p.y + ht < q.y - .5) return; const [a, b] = this.local(q, p.x, p.z), e = COTE / 2 + r; if (Math.abs(a) < e && Math.abs(b) < e) { let na = a, nb = b; if (e - Math.abs(a) < e - Math.abs(b)) na = Math.sign(a) * e; else nb = Math.sign(b) * e; const c = Math.cos(q.r), s = Math.sin(q.r); p.x = q.x + na * c + nb * s; p.z = q.z - na * s + nb * c; t = true; } } });
    return t;
  }
  /** sous un toit ? (pluie, froid) */
  abri(x, z, y) { if (x > ZG) return true; let t = false; this.posesPres(x, z, (p) => { if (!t && POSES[p.t].k === 'toit' && p.y > y + 1) { const [a, b] = this.local(p, x, z); t = Math.abs(a) < COTE / 2 && Math.abs(b) < COTE / 2; } }); return t; }
  /** premier obstacle sur un rayon (flèche, vue) : distance, ou l */
  rayon(ox, oy, oz, dx, dy, dz, l) { for (let d = .5; d < l; d += .5) { const x = ox + dx * d, y = oy + dy * d, z = oz + dz * d; if (y < this.c.hauteur(x, z)) return d; } return l; }
}
const LIM = M - 30;
/** à pied et à la nage. e : { ax, az (repère du regard), saut, court, acc, cap, incl } ; rend { chute } en m/s à l'atterrissage */
export function marche(p, e, dt, w, vit = 1) {
  const c = w.c, eau = c.eau(p.x, p.z), prof = eau - p.y, r = {}; let n = Math.hypot(e.ax, e.az); n = n > 1 ? 1 / n : 1; const s = Math.sin(e.cap), k = Math.cos(e.cap); let ax = e.ax * n, az = e.az * n;
  // avant = (cos cap, -sin cap) ; droite = (sin cap, cos cap)
  let vx = k * az + s * ax, vz = -s * az + k * ax; p.cap = e.cap; const nage = prof > (p.nage ? 1.15 : 1.4);
  if (nage) {
    p.nage = true; p.sol = false; const v = (e.court ? 4.3 : 2.9) * vit; let vy = 0; if (prof > 1.7 || e.incl < -.35) vy = Math.sin(e.incl) * az; if (e.saut) vy += .8; if (e.acc) vy -= .8; const h = vy && Math.abs(az) > .1 ? Math.cos(e.incl) : 1; const a = 1 - Math.exp(-4 * dt); p.vx += (vx * v * h - p.vx) * a; p.vz += (vz * v * h - p.vz) * a; p.vy += (vy * v - p.vy) * a;
    const haut = eau - 1.38; p.y += p.vy * dt; if (p.y > haut) { p.y = Math.max(haut, p.y - 3 * dt); if (p.vy > 0) p.vy = 0; } else if (!e.acc && Math.abs(vy) < .05) p.y = Math.min(haut, p.y + .9 * dt);
  } else {
    if (p.nage) { p.nage = false; if (e.saut) p.vy = 5.5; } const gue = clamp(prof / 1.3, 0, 1), v = (e.acc ? 1.7 : e.court ? 6.6 : 3.9) * vit * (1 - gue * .5), a = 1 - Math.exp(-(p.sol ? 12 : 2.2) * dt); p.vx += (vx * v - p.vx) * a; p.vz += (vz * v - p.vz) * a; if (p.sol && e.saut && !p._s) { p.vy = 7.4; p.sol = false; r.saut = 1; } p._s = e.saut; p.vy -= G * dt; p.y += p.vy * dt;
  }
  // recul d'un coup reçu (kx, kz) : il s'éteint tout seul, plus vite dans l'eau
  const kx = p.kx || 0, kz = p.kz || 0; if (kx || kz) { const a = Math.exp(-(nage ? 5 : p.sol ? 4.2 : 1.6) * dt); p.kx = Math.abs(kx) < .15 ? 0 : kx * a; p.kz = Math.abs(kz) < .15 ? 0 : kz * a; }
  const h0 = w.sol(p.x, p.z, p.y); let nx = p.x > ZG ? p.x + (p.vx + kx) * dt : clamp(p.x + (p.vx + kx) * dt, -LIM, LIM), nz = clamp(p.z + (p.vz + kz) * dt, -LIM, LIM); const q = { x: nx, y: p.y, z: nz }; w.pousse(q, .34); nx = q.x; nz = q.z; let h = w.sol(nx, nz, p.y); const d = Math.hypot(nx - p.x, nz - p.z);
  if (p.sol && d > 1e-5 && h - h0 > d * 1.5 && h - h0 > .05 && h - h0 < 3) { const gx = w.sol(nx, p.z, p.y) - h0, gz = w.sol(p.x, nz, p.y) - h0; if (gx < Math.abs(nx - p.x) * 1.5 + .02) { nz = p.z; } else if (gz < Math.abs(nz - p.z) * 1.5 + .02) nx = p.x; else { nx = p.x; nz = p.z; } h = w.sol(nx, nz, p.y); }
  p.x = nx; p.z = nz;
  if (p.nage) { if (p.y < h + .1) { p.y = h + .1; if (p.vy < 0) p.vy = 0; } }
  else if (p.y <= h || (p.sol && p.vy <= 0 && p.y - h < .55)) { if (!p.sol && p.vy < -12 && prof < .8) r.chute = -p.vy; p.y = h; p.vy = Math.max(p.vy, 0); if (p.vy <= 0) p.vy = -1; p.sol = true; if (!p.nage && c.pente(nx, nz, .8) > 1.25 && h <= c.hauteur(nx, nz) + .01) { const a = c.hauteur(nx + .8, nz) - c.hauteur(nx - .8, nz), b = c.hauteur(nx, nz + .8) - c.hauteur(nx, nz - .8), l = Math.hypot(a, b) || 1; p.x -= a / l * 4 * dt; p.z -= b / l * 4 * dt; p.y = Math.min(p.y, w.sol(p.x, p.z, p.y)); } } else p.sol = false;
  return r;
}
/** sur une monture : c = { e espèce, x, y, z, cap, v, vy } */
export function chevauche(c, e, dt, w, vit = 1) {
  const E = ESPECES[c.e], C = w.c, d = ((e.cap - c.cap + Math.PI * 3) % (Math.PI * 2)) - Math.PI, go = clamp(e.az, -.5, 1), lat = e.ax; c.vy = c.vy || 0; const cible = (e.court ? E.course : E.marche * 2.1) * go * vit;
  const tour = (E.vole ? 2 : 2.6 / (.7 + E.r * .5)) * dt * (Math.abs(go) > .05 || E.vole || E.mer ? 1 : .6); c.cap += clamp(d + lat * -.9, -tour, tour); c.v += (cible - c.v) * (1 - Math.exp(-dt * (E.vole ? 1.1 : 2.6))); const k = Math.cos(c.cap), s = -Math.sin(c.cap); let y;
  if (E.vole) {
    const sol = Math.max(w.sol(c.x, c.z, c.y), C.eau(c.x, c.z)), haut = c.y - sol; if (!c.vol && e.saut) { c.vol = true; c.vy = 6; } if (c.vol) { const mont = (e.saut ? 5.5 : 0) - (e.acc ? 6.5 : 0) + Math.sin(e.incl) * Math.max(0, c.v) * .75; c.vy += (mont - c.vy) * (1 - Math.exp(-2.5 * dt)); c.y = Math.min(c.y + c.vy * dt, 330); if (haut < .3 && c.vy < 0 && C.fond(c.x, c.z) < .6) { c.vol = false; c.vy = 0; } } else c.v = clamp(c.v, -2, E.marche * 2.4);
    c.x = clamp(c.x + k * c.v * dt, -LIM, LIM); c.z = clamp(c.z + s * c.v * dt, -LIM, LIM); const h = Math.max(w.sol(c.x, c.z, c.y), C.eau(c.x, c.z)); if (c.y < h || !c.vol) c.y = h; return;
  }
  const q = { x: clamp(c.x + k * c.v * dt, -LIM, LIM), y: c.y, z: clamp(c.z + s * c.v * dt, -LIM, LIM) };
  if (E.mer) { if (C.fond(q.x, q.z) < E.h * 1.05) { c.v *= .3; return; } c.x = q.x; c.z = q.z; const eau = C.eau(c.x, c.z), m = Math.sin(e.incl) * c.v + (e.saut ? 3 : 0) - (e.acc ? 3 : 0); c.vy += (m - c.vy) * (1 - Math.exp(-3 * dt)); c.y = clamp(c.y + c.vy * dt, C.hauteur(c.x, c.z) + .3, eau - E.h * .62); return; }
  w.pousse(q, E.r * .8, E.h, E.r > 1); const h = w.sol(q.x, q.z, c.y + .6), m = Math.hypot(q.x - c.x, q.z - c.z); if (h - c.y > m * 1.7 + .05 && h - c.y > .5 || C.fond(q.x, q.z) > E.h * (E.amphi ? 99 : 2.2)) { c.v *= .5; } else { c.x = q.x; c.z = q.z; }
  c.vy -= G * dt; y = c.y + c.vy * dt; const g = Math.max(w.sol(c.x, c.z, c.y + .6), C.eau(c.x, c.z) - E.h * .68); if (y <= g || c.y - g < .5 && c.vy < 0) { c.y += (g - c.y) * Math.min(1, dt * 14); if (Math.abs(g - c.y) > 2) c.y = g; c.vy = e.saut && !E.mer && E.r < 1 && c.v > 1 ? 7.5 : 0; } else c.y = y;
}
/** à la barre du radeau */
export function navigue(b, e, dt, w) { const E = BATEAUX[b.t || 'radeau'], t = clamp(e.az, -.4, 1) * E.v[e.court ? 1 : 0]; b.v += (t - b.v) * (1 - Math.exp(-dt * (E.l > 3 ? .6 : .9))); b.cap -= e.ax * dt * E.tour * clamp(.35 + Math.abs(b.v) / 4, 0, 1); const x = b.x + Math.cos(b.cap) * b.v * dt, z = b.z - Math.sin(b.cap) * b.v * dt; if (w.c.fond(x, z) > E.fond && w.c.fond(x + Math.cos(b.cap) * E.l * Math.sign(b.v), z - Math.sin(b.cap) * E.l * Math.sign(b.v)) > E.fond - .2 && Math.abs(x) < LIM && Math.abs(z) < LIM) { b.x = x; b.z = z; } else b.v *= -.2; b.y = w.c.eau(b.x, b.z); }
/** où se tient le passager n d'un radeau */
export function surRadeau(b, n) { const L = BATEAUX[b.t || 'radeau'].pl, [a, q] = L[n] || L[0], c = Math.cos(b.cap), s = Math.sin(b.cap); return [b.x + a * c + q * s, b.z - a * s + q * c]; }
