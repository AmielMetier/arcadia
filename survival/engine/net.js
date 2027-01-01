// survival/engine/net.js — qui reçoit quoi. L'hôte (Hote) fait tourner la partie et l'envoie ; chacun, hôte compris, en tient une copie (Copie)
// qu'il dessine avec un léger retard, pour que tout bouge sans à-coup. Aucun affichage ici.
import { OBJ } from './sim.js';
const PAS = 1 / 20, TAU = Math.PI * 2, arc = (a, b, k) => a + (((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;
export class Hote {
  /** envoie(id, message, volatil) ; moi = numéro du joueur sur cette machine */
  constructor(sim, moi, envoie) { this.s = sim; this.moi = moi; this.envoie = envoie; this.L = new Map(); this.r = 0; this.n = 0; this.reprise = false; }
  arrive(id, nom, o = {}) { let n = nom || 'Survivant', i = 2; while ([...this.s.j.values()].some((j) => j.nom === n && j.id !== id)) n = `${nom} ${i++}`; const j = this.s.entre(id, n, o); if (o.p && this.reprise && o.p.every(Number.isFinite)) [j.x, j.y, j.z] = o.p; this.L.set(id, { fv: new Map(), sac: '', moi: '', bo: '', tr: '', rev: -1 }); this.envoie(id, { k: 'mon', ...this.s.mondeVu(), nom: n, p: [j.x, j.y, j.z], sexe: j.sexe }); return j; }
  part(id) { this.s.sort(id); this.L.delete(id); }
  recoit(id, m) { if (m.k === 'p') this.s.position(id, m); else if (m.k === 'c') this.s.commande(id, m.c); }
  avance(dt) { this.r = Math.min(this.r + dt, .25); while (this.r >= PAS) { this.r -= PAS; this.s.pas(PAS); this.n++; this.diffuse(); } }
  diffuse() {
    const s = this.s, ev = s.ev.splice(0), st = [...new Set(s.dp.splice(0))].map((i) => { const p = s.w.poses.get(i); return p ? s.fichePose(p) : [i]; });
    for (const [id, c] of this.L) { const j = s.j.get(id); if (!j) continue; const ici = id === this.moi, m = { k: 'r' }; let q = 0;
      if (ici || this.n % 2 === id % 2) { const e = s.etat(id); const fi = []; for (const b of e.B) if (c.fv.get(b[0]) !== b[9]) { c.fv.set(b[0], b[9]); const f = s.b.get(b[0]); if (f) fi.push(s.fiche(f)); } if (c.fv.size > 400) c.fv.clear(); if (fi.length) { m.fi = fi; q = 1; } this.envoie(id, { k: 'e', ...e }, true); }
      const E = ev.filter((e) => !e.pour || e.pour === id).map(({ pour, ...e }) => e); if (E.length) { m.ev = E; q = 1; } if (st.length) { m.st = st; q = 1; }
      if (this.n % 3 === id % 3) { if (c.rev !== j.rev) { c.rev = j.rev; const { rev, ...v } = s.sacj(j), t = JSON.stringify(v); if (t !== c.sac) { c.sac = t; m.sac = v; q = 1; } } const b = s.boiteVue(j), u = b ? JSON.stringify(b) : ''; if (u !== c.bo) { c.bo = u; m.bo = b || { k: null }; q = 1; } }
      if (this.n % 4 === id % 4) { const v = s.moi(j), t = JSON.stringify(v); if (t !== c.moi) { c.moi = t; m.moi = v; q = 1; } } if (this.n % 8 === id % 8) { const v = s.tribuVue(j), t = JSON.stringify(v); if (t !== c.tr) { c.tr = t; m.tr = v; q = 1; } } if (q) this.envoie(id, m); }
  }
}
export class Copie {
  /** sur : { mon, ev, st, sac, moi, bo, tr, fi, oubli } appelés quand ça change */
  constructor(sur, retard = .1) { this.sur = sur; this.retard = retard; this.vide(); }
  vide() { this.H = { J: new Map(), B: new Map(), P: new Map() }; this.fi = new Map(); this.dec = null; this.der = 0; this.t = 0; this.h = 8; this.jr = 1; this.m = ['beau', 0]; }
  recoit(m, now) {
    if (m.k === 'mon') { this.vide(); this.sur.mon(m); return; }
    if (m.k === 'r') { for (const f of m.fi || []) { this.fi.set(f[0], f); this.sur.fi?.(f); } if (m.st) this.sur.st(m.st); if (m.sac) this.sur.sac(m.sac); if (m.moi) this.sur.moi(m.moi); if (m.bo) this.sur.bo(m.bo); if (m.tr) this.sur.tr?.(m.tr); for (const e of m.ev || []) this.sur.ev(e); return; }
    if (m.k !== 'e' || m.t < this.der) return; this.der = m.t; const d = now - m.t; this.dec = this.dec === null || Math.abs(d - this.dec) > 1.5 ? d : d < this.dec ? this.dec + (d - this.dec) * .3 : this.dec + (d - this.dec) * .02; this.h = m.h; this.jr = m.jr; this.m = m.m;
    for (const g of ['J', 'B', 'P']) { const H = this.H[g], vu = new Set(); for (const o of m[g]) { vu.add(o[0]); let e = H.get(o[0]); if (!e) H.set(o[0], e = { L: [] }); const a = e.L.at(-1); if (a && Math.hypot(a[1] - o[1], a[3] - o[3]) > 9) e.L.length = 0; e.L.push([m.t, o[1], o[2], o[3], o[4], g === 'J' ? o[5] : o[5]]); if (e.L.length > 8) e.L.shift(); e.o = o; } for (const i of H.keys()) if (!vu.has(i)) { H.delete(i); this.sur.oubli?.(g, i); } }
  }
  /** place chaque chose à l'instant montré ; rend H où chaque entrée porte x, y, z, cap, v (ou incl), vx, vz, vy */
  lisse(now, dt) { if (this.dec === null) return this.H; const t = this.t = now - this.dec - this.retard; for (const g of ['J', 'B', 'P']) for (const e of this.H[g].values()) { const L = e.L; let i = L.length - 1; while (i > 0 && L[i - 1][0] > t) i--; const b = L[i], a = L[i - 1] || b, d = b[0] - a[0], k = d > 0 ? Math.max(0, Math.min(1.6, (t - a[0]) / d)) : 1, x = a[1] + (b[1] - a[1]) * k, y = a[2] + (b[2] - a[2]) * k, z = a[3] + (b[3] - a[3]) * k; if (e.x !== undefined && dt > 0) { const q = 1 - Math.exp(-14 * dt); e.vx += ((x - e.x) / dt - e.vx) * q; e.vy += ((y - e.y) / dt - e.vy) * q; e.vz += ((z - e.z) / dt - e.vz) * q; } else e.vx = e.vy = e.vz = 0; e.x = x; e.y = y; e.z = z; e.cap = arc(a[4], b[4], k); e.v = a[5] + (b[5] - a[5]) * k; } return this.H; }
  nomObjet(i) { return i >= 0 ? OBJ[i] : null; }
}
