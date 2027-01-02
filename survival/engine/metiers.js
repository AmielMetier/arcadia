// survival/engine/metiers.js — le Moyen Âge : fours (feu, forge, moulin), établis, réparation, parade au bouclier. Ajouté à Sim comme vie.js.
import { OBJETS, RECETTES, FOURS, ATELIERS } from './donnees.js';
const ang = (a) => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
/** ce que coûte une remise à neuf : la moitié des matières, au prorata de l'usure */
export function devis(o) { const O = OBJETS[o?.i], r = RECETTES[o?.i]; if (!O?.dur || O.dur > 5000 || !r || !['outil', 'arme', 'habit'].includes(O.c)) return null; const u = 1 - o.d / O.dur, m = {}; if (u < .05) return {}; for (const k in r.m) m[k] = Math.max(1, Math.ceil(r.m[k] * u * .5)); return m; }
export const METIERS = {
  /** tout ce qui cuit, fond ou moud : c = ce qui entre -> [ce qui sort, secondes, combien, pour combien] */
  feux(dt) {
    for (const p of this.w.poses.values()) { const F = FOURS[p.t]; if (!F || !p.inv) continue;
      if (F.brule) { if (!p.feu) continue; if (!(p.brule > 0)) { const k = p.inv.findIndex((o) => o && F.brule[o.i]); if (k < 0) { p.feu = 0; this.dp.push(p.id); continue; } const o = p.inv[k]; p.brule = F.brule[o.i]; if (o.i === 'bois') this.donne(p.inv, 'charbon', this.R() < .7 ? 1 : 0); if (!--o.n) p.inv[k] = null; p.rev = (p.rev || 0) + 1; } p.brule -= dt; }
      const i = p.inv.find((o) => o && F.c[o.i] && this.nombre(p.inv, o.i) >= (F.c[o.i][3] || 1))?.i; if (!i) { p.cuit = 0; continue; } const [v, s, n = 1, e = 1] = F.c[i]; if (p.qui !== i) { p.qui = i; p.cuit = 0; } p.cuit = (p.cuit || 0) + dt * (F.vent ? .55 + this.meteo.f * .9 : 1); if (p.cuit < s) continue; p.cuit = 0; this.prend(p.inv, i, e); const r = this.donne(p.inv, v, n); if (r) this.laisse(p.x, p.y + .3, p.z, [{ i: v, n: r }]); p.rev = (p.rev || 0) + 1; if (p.t === 'forge') this.dit('fonte', { x: p.x, y: p.y, z: p.z }); }
  },
  /** ce que ce four accepte dans son ventre */
  admet(t, i) { const F = FOURS[t]; return !F || !!F.brule?.[i] || !!F.c[i] || Object.values(F.c).some((c) => c[0] === i); },
  atelier(j, t) { let r = false; this.w.posesPres(j.x, j.z, (p) => { if (p.t === t && Math.hypot(p.x - j.x, p.z - j.z) < 5 && (t !== 'forge' || p.feu)) r = true; }); return r; },
  sansAtelier(j, t) { this.dit('dit', { t: `Il faut ${ATELIERS[t]} à côté de toi.` }, j.id); },
  /** à l'enclume : remet à neuf ce qu'on tient */
  c_repare(j) { const o = j.inv[j.main], m = o && devis(o); if (!m) { this.dit('dit', { t: 'Prends en main un outil, une arme ou une pièce d’armure.' }, j.id); return; } if (!Object.keys(m).length) { this.dit('dit', { t: 'Il est comme neuf.' }, j.id); return; } if (!this.atelier(j, 'enclume')) return this.sansAtelier(j, 'enclume'); for (const k in m) if (this.nombre(j.inv, k) < m[k]) { this.dit('dit', { t: `Il te manque : ${OBJETS[k].n.toLowerCase()} (${this.nombre(j.inv, k)} sur ${m[k]}).` }, j.id); return; } for (const k in m) this.prend(j.inv, k, m[k]); o.d = OBJETS[o.i].dur; j.rev++; this.dit('repare', { j: j.id, i: o.i }, j.id); },
  /** levé et tourné vers celui qui frappe, le bouclier prend l'essentiel du coup */
  pare(j, src) { if (!(j.f & 128) || !src || !j.hab.bras || j.endu < 5 || j.monte || j.rad) return false; return Math.abs(ang(Math.atan2(-(src.z - j.z), src.x - j.x) - (j.capv ?? j.cap))) < 1.15; },
};
