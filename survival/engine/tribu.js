// survival/engine/tribu.js — les tribus : on la fonde, on invite, on donne des rangs, et bêtes comme constructions deviennent communes.
// Une tribu : { id, n nom, c couleur, e emblème, m: { nom du joueur: rang }, log: [[jour, heure, texte, genre]], mot, reg: réglages, al: [tribus alliées], dem: [tribus qui demandent l'alliance] }
// Rangs : 2 chef (un seul), 1 officier, 0 membre. Tout est jugé par l'hôte ; l'écran ne fait que demander.
export const RANGS = ['Membre', 'Officier', 'Chef'], COULEURS = ['#d8573f', '#e6a84c', '#8fbf63', '#4fa8a0', '#5b8fd6', '#9a78cf', '#d676a8', '#e9e2d0'], EMBLEMES = ['griffe', 'crane', 'soleil', 'vague', 'montagne', 'corne', 'feuille', 'oeil'], MEMBRES = 10;
// réglages : clé -> [titre, explication, valeur de départ, choix]
export const REGLES = {
  b: ['Créatures', 'Qui peut monter, soigner et commander les bêtes de la tribu', 1, ['Leur dompteur', 'Toute la tribu']],
  p: ['Constructions', 'Qui peut ouvrir portes, coffres et feux de la tribu', 1, ['Leur bâtisseur', 'Toute la tribu']],
  i: ['Inviter', 'À partir de quel rang on peut inviter quelqu’un', 1, RANGS], d: ['Démonter', 'À partir de quel rang on peut démonter ce qu’un autre a bâti', 1, RANGS],
};
const propre = (t, n) => String(t ?? '').replace(/[\u0000-\u001f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
export const TRIBUS = {
  tribuDe(nom) { for (const t of this.tribus.values()) if (Object.hasOwn(t.m, nom)) return t; return null; },
  /** les deux joueurs sont-ils du même camp ? (même tribu, ou tribus alliées) */
  amis(a, b) { if (a === b) return true; const t = this.tribuDe(a), q = t && this.tribuDe(b); return !!q && (t === q || t.al.includes(q.id)); },
  /** j peut-il se servir de ce qui appartient à « nom » ? g : 'b' bêtes, 'p' constructions */
  possede(j, nom, g) { if (!nom || nom === j.nom) return !!nom; const t = this.tribuDe(j.nom); return !!t && Object.hasOwn(t.m, nom) && !!t.reg[g]; },
  refuse(j, nom) { if (this.t < (j.tre || 0)) return; j.tre = this.t + 1.5; const t = this.tribuDe(nom), m = this.tribuDe(j.nom); this.dit('dit', { t: t && t === m ? `C’est à ${nom}, et la tribu ne partage pas ça.` : t ? `C’est à la tribu ${t.n}.` : `C’est à ${nom}. Dans une même tribu (L), vous partageriez tout.` }, j.id); },
  note(t, texte, g = '') { if (!t) return; t.log.push([this.jour, Math.round(this.h * 100) / 100, texte, g]); if (t.log.length > 60) t.log.shift(); },
  noteDe(nom, texte, g) { this.note(this.tribuDe(nom), texte, g); },
  aTribu(t, k, d, sauf = 0) { for (const j of this.j.values()) if (j.id !== sauf && Object.hasOwn(t.m, j.nom)) this.dit(k, d, j.id); },
  c_tribu(j, c) {
    const t = this.tribuDe(j.nom), r = t ? t.m[j.nom] : -1, dit = (x) => this.dit('dit', { t: x }, j.id), f = { cree: () => {
      const n = propre(c.n, 22); if (t) return dit('Tu as déjà une tribu.'); if (n.length < 2) return dit('Donne un nom à ta tribu.'); if ([...this.tribus.values()].some((q) => q.n.toLowerCase() === n.toLowerCase())) return dit('Ce nom est déjà pris.');
      const q = { id: this.id(), n, c: COULEURS.includes(c.c) ? c.c : COULEURS[0], e: EMBLEMES.includes(c.e) ? c.e : EMBLEMES[0], m: { [j.nom]: 2 }, log: [], mot: '', reg: Object.fromEntries(Object.entries(REGLES).map(([k, v]) => [k, v[2]])), al: [], dem: [] }; this.tribus.set(q.id, q); j.tin = []; this.note(q, `${j.nom} fonde la tribu`, 'or'); this.dit('tribu', { n, j: j.id }); },
    invite: () => { const q = this.j.get(c.j); if (!t || !q || q === j) return; if (r < t.reg.i) return dit(`Il faut être ${RANGS[t.reg.i].toLowerCase()} pour inviter.`); if (this.tribuDe(q.nom)) return dit(`${q.nom} a déjà une tribu.`); if (Object.keys(t.m).length >= MEMBRES) return dit('La tribu est au complet.'); q.tin = (q.tin || []).filter((i) => i !== t.id).concat(t.id).slice(-4); this.dit('invite', { n: t.n, p: j.nom }, q.id); dit(`Invitation envoyée à ${q.nom}.`); },
    accepte: () => { const q = this.tribus.get(c.t); if (t || !q || !(j.tin || []).includes(q.id)) return; if (Object.keys(q.m).length >= MEMBRES) return dit('La tribu est au complet.'); q.m[j.nom] = 0; j.tin = []; this.note(q, `${j.nom} rejoint la tribu`, 'ok'); this.aTribu(q, 'dit', { t: `${j.nom} rejoint la tribu ${q.n}.` }); },
    refuse: () => { j.tin = (j.tin || []).filter((i) => i !== c.t); },
    quitte: () => { if (!t) return; delete t.m[j.nom]; this.note(t, `${j.nom} quitte la tribu`, 'rg'); const L = Object.keys(t.m); if (!L.length) this.dissout(t); else if (r === 2) { const n = L.sort((a, b) => t.m[b] - t.m[a])[0]; t.m[n] = 2; this.note(t, `${n} devient chef`, 'or'); } dit(`Tu as quitté la tribu ${t.n}.`); },
    exclut: () => { if (!t || !Object.hasOwn(t.m, c.n) || c.n === j.nom || r < 1 || t.m[c.n] >= r) return; delete t.m[c.n]; this.note(t, `${j.nom} exclut ${c.n}`, 'rg'); const q = [...this.j.values()].find((x) => x.nom === c.n); if (q) this.dit('dit', { t: `Tu ne fais plus partie de la tribu ${t.n}.` }, q.id); },
    rang: () => { const v = c.r | 0; if (r !== 2 || !Object.hasOwn(t.m, c.n) || c.n === j.nom || v < 0 || v > 2) return; if (v === 2) t.m[j.nom] = 1; t.m[c.n] = v; this.note(t, `${c.n} devient ${RANGS[v].toLowerCase()}`, 'or'); },
    regle: () => { const q = REGLES[c.x]; if (r !== 2 || !Object.hasOwn(REGLES, c.x) || !(c.v >= 0 && c.v < q[3].length)) return; t.reg[c.x] = c.v | 0; this.note(t, `${q[0]} : ${q[3][c.v | 0].toLowerCase()}`); },
    drapeau: () => { if (r < 1) return; if (COULEURS.includes(c.c)) t.c = c.c; if (EMBLEMES.includes(c.e)) t.e = c.e; },
    mot: () => { if (r >= 1) t.mot = propre(c.n, 120); },
    dit: () => { const x = propre(c.n, 140); if (!t || !x || this.t < (j.tdi || 0)) return; j.tdi = this.t + .4; this.aTribu(t, 'tdit', { n: j.nom, t: x }); },
    allie: () => { const q = this.tribus.get(c.t); if (r < 1 || !q || q === t || t.al.includes(q.id)) return; if (t.dem.includes(q.id)) { t.dem = t.dem.filter((i) => i !== q.id); t.al.push(q.id); q.al.push(t.id); for (const [a, b] of [[t, q], [q, t]]) { this.note(a, `Alliance avec ${b.n}`, 'ok'); this.aTribu(a, 'dit', { t: `Ta tribu est alliée à ${b.n}.` }); } return; } if (!q.dem.includes(t.id)) { q.dem.push(t.id); this.note(q, `${t.n} propose une alliance`, 'or'); this.aTribu(q, 'dit', { t: `La tribu ${t.n} propose une alliance ({L}).` }); dit(`Proposition envoyée à ${q.n}.`); } },
    rompt: () => { const q = this.tribus.get(c.t); if (r < 1 || !q) return; t.dem = t.dem.filter((i) => i !== q.id); if (!t.al.includes(q.id)) return; t.al = t.al.filter((i) => i !== q.id); q.al = q.al.filter((i) => i !== t.id); this.note(t, `Fin de l’alliance avec ${q.n}`, 'rg'); this.note(q, `${t.n} rompt l’alliance`, 'rg'); },
    dissout: () => { if (r !== 2) return; this.aTribu(t, 'dit', { t: `La tribu ${t.n} est dissoute.` }); this.dissout(t); } };
    if (typeof c.a === 'string' && Object.hasOwn(f, c.a)) f[c.a]();
  },
  dissout(t) { this.tribus.delete(t.id); for (const q of this.tribus.values()) { q.al = q.al.filter((i) => i !== t.id); q.dem = q.dem.filter((i) => i !== t.id); } for (const j of this.j.values()) j.tin = (j.tin || []).filter((i) => i !== t.id); },
  /** ce que voit un joueur : sa tribu en détail, les autres en résumé, ses invitations */
  tribuVue(j) { const t = this.tribuDe(j.nom), li = new Set([...this.j.values()].map((q) => q.nom)), niv = (n) => [...this.j.values()].find((q) => q.nom === n)?.niv ?? this.abs.get(n)?.niv ?? 1; return { t: t && { id: t.id, n: t.n, c: t.c, e: t.e, r: t.m[j.nom], mot: t.mot, reg: t.reg, al: t.al, dem: t.dem, log: t.log, m: Object.entries(t.m).map(([n, r]) => [n, r, li.has(n) ? 1 : 0, niv(n)]).sort((a, b) => b[1] - a[1] || b[2] - a[2]) }, L: [...this.tribus.values()].map((q) => [q.id, q.n, q.c, q.e, Object.keys(q.m)]), inv: (j.tin || []).filter((i) => this.tribus.has(i)), l: [...this.j.values()].filter((q) => q !== j && !this.tribuDe(q.nom)).map((q) => [q.id, q.nom]) }; },
  /** relit les tribus d'une sauvegarde sans lui faire confiance */
  chargeTribus(L) { for (const q of Array.isArray(L) ? L : []) { if (!q || !Number.isInteger(q.id) || !q.m || typeof q.m !== 'object') continue; const m = {}; let chef = false; for (const [n, r] of Object.entries(q.m).slice(0, MEMBRES)) { const v = r === 2 && !chef ? 2 : r >= 1 ? 1 : 0; if (v === 2) chef = true; m[n] = v; } if (!Object.keys(m).length) continue; if (!chef) m[Object.keys(m)[0]] = 2; const N = (l) => (Array.isArray(l) ? l.filter(Number.isInteger) : []); this.tribus.set(q.id, { id: q.id, n: propre(q.n, 22) || 'Tribu', c: COULEURS.includes(q.c) ? q.c : COULEURS[0], e: EMBLEMES.includes(q.e) ? q.e : EMBLEMES[0], m, mot: propre(q.mot, 120), al: N(q.al), dem: N(q.dem), reg: Object.fromEntries(Object.entries(REGLES).map(([k, v]) => [k, q.reg?.[k] >= 0 && q.reg[k] < v[3].length ? q.reg[k] | 0 : v[2]])), log: (Array.isArray(q.log) ? q.log : []).slice(-60).map((l) => [+l[0] || 1, +l[1] || 0, String(l[2] ?? '').slice(0, 160), ['or', 'ok', 'rg'].includes(l[3]) ? l[3] : '']) }); } },
};
