// Crue — moteur sans DOM ni réseau (testé par tools/test-crue.mjs).
// La crue envoie ses créatures (gouttes, anguilles, crabes, méduses, golems de vase, kraken) le long des lits asséchés
// jusqu'au village. Les tours les arrêtent ; le barrage, posé sur le lit, les bloque tant qu'il tient.
// Trois façons de jouer : campagne (niveaux à étoiles, seul ou en coop), sans fin, et duel (une équipe défend,
// l'autre envoie les créatures avec sa propre caisse). Aucun Math.random ni Date ici : même graine, même partie.

export const W = 32, H = 20, N = W * H, DT = 1 / 30;
export const START_T = 20, BREAK_T = 12, LIVES = 20, DUEL_LIVES = 30, DUEL_T = 420;
export const idx = (x, y) => y * W + x;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ------------------------------------------------------------------ tours
// unlock : niveau de campagne (0 = le premier) à partir duquel la tour est disponible
export const TOWERS = {
  pompe:   { name: 'Pompe',    cost: 60,  unlock: 0, air: 1, desc: 'Jet rapide sur une seule créature. Touche aussi les méduses.' },
  brasier: { name: 'Brasier',  cost: 90,  unlock: 0, air: 0, desc: 'Boule de feu qui éclabousse et brûle un groupe au sol.' },
  barrage: { name: 'Barrage',  cost: 40,  unlock: 0, air: 0, path: 1, desc: 'Se pose sur le lit : les créatures au sol doivent le casser pour passer.' },
  givre:   { name: 'Givre',    cost: 80,  unlock: 1, air: 1, desc: 'Ralentit tout ce qu\'il touche autour du point d\'impact.' },
  harpon:  { name: 'Harpon',   cost: 120, unlock: 2, air: 1, desc: 'Tir lent et lointain qui perce les carapaces.' },
  eclair:  { name: 'Éclair',   cost: 140, unlock: 4, air: 1, desc: 'La foudre saute d\'une créature à l\'autre.' },
  mortier: { name: 'Mortier',  cost: 160, unlock: 6, air: 0, desc: 'Très longue portée, gros dégâts de zone, mais pas de près.' },
};
export const TOWER_IDS = Object.keys(TOWERS);
// par niveau (1 à 3) : portée, dégâts, recharge, zone, ralentissement, brûlure, rebonds, PV du barrage
export const STATS = {
  pompe:   [{ range: 2.8, dmg: 9, cd: 0.5 }, { range: 3.2, dmg: 15, cd: 0.45 }, { range: 3.6, dmg: 24, cd: 0.38 }],
  brasier: [{ range: 2.6, dmg: 14, cd: 1.3, splash: 1.0, burn: 5 }, { range: 3.0, dmg: 24, cd: 1.2, splash: 1.2, burn: 9 }, { range: 3.4, dmg: 38, cd: 1.1, splash: 1.4, burn: 15 }],
  barrage: [{ hp: 140 }, { hp: 300 }, { hp: 520 }],
  givre:   [{ range: 2.6, dmg: 4, cd: 1.0, splash: 0.9, slow: 0.45 }, { range: 3.0, dmg: 7, cd: 0.9, splash: 1.1, slow: 0.55 }, { range: 3.4, dmg: 11, cd: 0.8, splash: 1.3, slow: 0.65 }],
  harpon:  [{ range: 4.6, dmg: 45, cd: 1.7, pierce: 1 }, { range: 5.3, dmg: 85, cd: 1.55, pierce: 1 }, { range: 6.0, dmg: 150, cd: 1.4, pierce: 1 }],
  eclair:  [{ range: 3.0, dmg: 18, cd: 1.0, chain: 3 }, { range: 3.3, dmg: 28, cd: 0.9, chain: 4 }, { range: 3.6, dmg: 42, cd: 0.8, chain: 5 }],
  mortier: [{ range: 6.0, min: 1.6, dmg: 45, cd: 2.6, splash: 1.4 }, { range: 7.0, min: 1.6, dmg: 80, cd: 2.4, splash: 1.6 }, { range: 8.0, min: 1.6, dmg: 130, cd: 2.2, splash: 1.8 }],
};
export const upCost = (t) => Math.round(TOWERS[t.type].cost * 0.75 * t.lvl);
export const sellValue = (t) => Math.round(t.spent * 0.7);
export const rangeOf = (type, lvl) => STATS[type][lvl - 1].range || 0;

// ------------------------------------------------------------------ créatures
// cost : prix pour l'attaquant en duel ; pts : poids dans une vague de campagne ; gold : butin du défenseur
export const ENEMIES = {
  goutte:   { name: 'Goutte',        hp: 34,   sp: 1.3,  armor: 0, dmg: 1,  gold: 3,   pts: 1,   cost: 8,   gap: 0.7 },
  anguille: { name: 'Anguille',      hp: 26,   sp: 2.6,  armor: 0, dmg: 1,  gold: 3,   pts: 1.3, cost: 11,  gap: 0.5 },
  crabe:    { name: 'Crabe',         hp: 110,  sp: 0.9,  armor: 5, dmg: 2,  gold: 6,   pts: 3,   cost: 24,  gap: 1.1 },
  meduse:   { name: 'Méduse',        hp: 52,   sp: 1.4,  armor: 0, dmg: 1,  gold: 5,   pts: 2,   cost: 18,  gap: 0.9, air: 1 },
  golem:    { name: 'Golem de vase', hp: 420,  sp: 0.7,  armor: 2, dmg: 5,  gold: 16,  pts: 12,  cost: 80,  gap: 2.5, split: 3, after: 60 },
  kraken:   { name: 'Kraken',        hp: 3400, sp: 0.42, armor: 6, dmg: 20, gold: 150, pts: 120, cost: 420, gap: 4,   boss: 1, after: 240 },
};
export const ENEMY_IDS = Object.keys(ENEMIES);
export const ECO_COST = 100, ECO_GAIN = 4, QUEUE_MAX = 30;

export const ABILITIES = {
  feu:    { name: 'Boule de feu', cd: 25, side: 'def', desc: 'Brûle tout ce qui se trouve là où tu cliques.' },
  glace:  { name: 'Gel',          cd: 30, side: 'def', desc: 'Fige sur place les créatures d\'une zone pendant 3 s.' },
  reflux: { name: 'Reflux',       cd: 60, side: 'def', desc: 'Repousse toutes les créatures au sol de 3 cases.' },
  deluge: { name: 'Déluge',       cd: 40, side: 'att', desc: 'Tes créatures vont 60 % plus vite pendant 5 s.' },
};
export const ABILITY_IDS = Object.keys(ABILITIES);

export const DIFF = {
  facile:    { hp: 0.8,  money: 1.25 },
  normal:    { hp: 1.0,  money: 1.0 },
  difficile: { hp: 1.3,  money: 0.85 },
};

// ------------------------------------------------------------------ niveaux
// chemins : points de passage en cases ; tous finissent au village. theme : pre, marais, roche, neige
export const LEVELS = [
  { name: 'Le Ruisseau', duel: 0.78, theme: 'pre', seed: 3, waves: 6, roster: ['goutte', 'anguille'],
    paths: [[[2, 0], [2, 8], [12, 8], [12, 4], [22, 4], [22, 14], [16, 14], [16, 17]]] },
  { name: 'Les Méandres', duel: 0.98, theme: 'pre', seed: 8, waves: 8, roster: ['goutte', 'anguille', 'crabe'],
    paths: [[[29, 0], [29, 5], [4, 5], [4, 10], [27, 10], [27, 15], [8, 15], [8, 17]]] },
  { name: 'Le Gué', duel: 1.0, theme: 'pre', seed: 13, waves: 9, roster: ['goutte', 'anguille', 'crabe'],
    paths: [[[3, 0], [3, 9], [14, 9], [14, 17]], [[28, 0], [28, 6], [20, 6], [20, 9], [14, 9], [14, 17]]] },
  { name: 'Les Marais', duel: 0.85, theme: 'marais', seed: 21, waves: 10, roster: ['goutte', 'anguille', 'crabe', 'meduse'],
    paths: [[[0, 3], [9, 3], [9, 15], [17, 15], [17, 3], [25, 3], [25, 15], [30, 15]]] },
  { name: 'Le Moulin', duel: 0.48, theme: 'marais', seed: 34, waves: 10, roster: ['goutte', 'anguille', 'crabe', 'meduse', 'golem'], boss: 'golem',
    paths: [[[0, 2], [10, 2], [10, 10], [16, 10], [16, 17]], [[31, 4], [24, 4], [24, 13], [19, 13], [19, 17], [16, 17]]] },
  { name: 'Les Gorges', duel: 0.75, theme: 'roche', seed: 55, waves: 12, roster: ['goutte', 'anguille', 'crabe', 'meduse', 'golem'],
    paths: [[[16, 0], [16, 5], [5, 5], [5, 12], [26, 12], [26, 7], [30, 7]]] },
  { name: 'Le Delta', duel: 0.88, theme: 'roche', seed: 89, waves: 12, roster: ['goutte', 'anguille', 'crabe', 'meduse', 'golem'],
    paths: [[[2, 0], [2, 10], [15, 10], [15, 17]], [[15, 0], [15, 4], [20, 4], [20, 10], [15, 10], [15, 17]], [[29, 0], [29, 14], [15, 14], [15, 17]]] },
  { name: 'La Digue rompue', duel: 0.64, theme: 'neige', seed: 144, waves: 13, roster: ['goutte', 'anguille', 'crabe', 'meduse', 'golem'],
    paths: [[[0, 3], [22, 3], [22, 16], [15, 16]], [[31, 8], [9, 8], [9, 16], [15, 16]]] },
  { name: 'Le Glacier', duel: 3.6, theme: 'neige', seed: 233, waves: 14, roster: ['goutte', 'anguille', 'crabe', 'meduse', 'golem'],
    paths: [[[0, 1], [30, 1], [30, 18], [2, 18], [2, 4], [27, 4], [27, 15], [5, 15], [5, 8], [23, 8], [23, 12], [12, 12]]] },
  { name: 'Le Grand Barrage', duel: 0.4, theme: 'roche', seed: 377, waves: 15, roster: ['goutte', 'anguille', 'crabe', 'meduse', 'golem'], boss: 'kraken',
    paths: [[[1, 0], [1, 9], [10, 9], [10, 17], [16, 17]], [[16, 0], [16, 6], [13, 6], [13, 12], [16, 12], [16, 17]], [[30, 0], [30, 9], [22, 9], [22, 17], [16, 17]]] },
];
export const starsFor = (lives, max) => (lives <= 0 ? 0 : lives >= max * 0.9 ? 3 : lives >= max * 0.5 ? 2 : 1);

function rngFrom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function noise(r, cw) {
  const gw = Math.ceil(W / cw) + 2, gh = Math.ceil(H / cw) + 2, v = Array.from({ length: gw * gh }, r);
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cw, fy = y / cw, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
    const a = v[iy * gw + ix], b = v[iy * gw + ix + 1], c = v[(iy + 1) * gw + ix], d = v[(iy + 1) * gw + ix + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

// carte d'un niveau : chemins (polylignes au centre des cases), cases du lit, village, relief pour le dessin
export function makeMap(level) {
  const L = LEVELS[clamp(level | 0, 0, LEVELS.length - 1)], r = rngFrom(L.seed);
  const paths = L.paths.map((wp) => {
    const pts = wp.map(([x, y]) => [x + 0.5, y + 0.5]), acc = [0];
    for (let k = 1; k < pts.length; k++) acc.push(acc[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    return { pts, acc, len: acc[acc.length - 1] };
  });
  const path = new Uint8Array(N), near = new Float32Array(N).fill(99);
  for (const p of paths) for (let s = 0; s <= p.len; s += 0.25) {
    const [x, y] = posOn(p, s); path[idx(clamp(x | 0, 0, W - 1), clamp(y | 0, 0, H - 1))] = 1;
  }
  for (let i = 0; i < N; i++) if (path[i]) {
    const x = i % W, y = (i / W) | 0;
    for (let k = -3; k <= 3; k++) for (let j = -3; j <= 3; j++) { const xx = x + j, yy = y + k; if (xx >= 0 && yy >= 0 && xx < W && yy < H) { const d = Math.hypot(j, k), o = idx(xx, yy); if (d < near[o]) near[o] = d; } }
  }
  const [bx, by] = L.paths[0][L.paths[0].length - 1], base = new Uint8Array(N);
  for (let y = by - 1; y <= by + 1; y++) for (let x = bx - 1; x <= bx + 1; x++) if (x >= 0 && y >= 0 && x < W && y < H) base[idx(x, y)] = 1;
  const n1 = noise(r, 6), n2 = noise(r, 3), g = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    let h = 1.6 + n1(x, y) * 3.6 + (n2(x, y) - 0.5) * 0.8 + (L.theme === 'roche' ? 1.2 : 0);
    if (near[i] < 2.2) h = Math.min(h, 1.2 + near[i] * 0.9);  // berges en pente douce vers le lit
    if (path[i]) h = 0.5;
    if (base[i]) h = 1.3;
    g[i] = h;
  }
  const sources = paths.map((p) => idx(clamp(p.pts[0][0] | 0, 0, W - 1), clamp(p.pts[0][1] | 0, 0, H - 1)));
  return { level: L === LEVELS[level] ? level : 0, name: L.name, theme: L.theme, paths, path, near, base, g, sources, bx, by };
}
export function posOn(p, s) {
  s = clamp(s, 0, p.len);
  let k = 1; while (k < p.acc.length - 1 && p.acc[k] < s) k++;
  const a = p.pts[k - 1], b = p.pts[k], f = (s - p.acc[k - 1]) / Math.max(1e-6, p.acc[k] - p.acc[k - 1]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

// vague n (1, 2…) d'un niveau : liste de { type, p, at } (secondes depuis le début de la vague)
export function waveSpec(level, n, diff = 'normal', endless = false) {
  const L = LEVELS[level] || LEVELS[0], r = rngFrom(L.seed * 1000 + n * 7 + 1);
  const np = L.paths.length, out = [], last = !endless && n === L.waves;
  let budget = (10 + 7 * n + 0.5 * n * n) * (1 + 0.12 * level) * (1 - 0.12 * (np - 1));
  const pool = L.roster.filter((t) => t !== 'kraken' && (t === 'goutte' || (t === 'anguille' && n >= 2) || ((t === 'crabe' || t === 'meduse') && n >= 3) || (t === 'golem' && n >= 6)));
  const at = new Array(np).fill(0);
  const push = (type, count) => { for (let c = 0; c < count; c++) { const p = (out.length + c) % np; out.push({ type, p, at: at[p] }); at[p] += ENEMIES[type].gap; } };
  if (last && L.boss) { push(L.boss, 1); budget *= 0.5; }
  let guard = 0;
  while (budget > 0.9 && guard++ < 50) {
    const type = pool[Math.floor(r() * pool.length)], e = ENEMIES[type];
    const count = Math.max(1, Math.min(Math.floor((budget * (0.3 + r() * 0.4)) / e.pts), 14));
    push(type, count); budget -= count * e.pts;
    for (let p = 0; p < np; p++) at[p] += 1.5;
  }
  return out.sort((a, b) => a.at - b.at);
}

// ------------------------------------------------------------------ partie
export class Sim {
  constructor(cfg = {}) {
    const mode = ['campagne', 'infini', 'duel'].includes(cfg.mode) ? cfg.mode : 'campagne';
    this.cfg = { level: clamp(cfg.level | 0, 0, LEVELS.length - 1), diff: DIFF[cfg.diff] ? cfg.diff : 'normal', mode };
    this.auth = cfg.auth !== false;           // false : copie d'un invité, qui ne décide ni de la fin ni des bots
    this.map = makeMap(this.cfg.level);
    this.tw = new Int32Array(N);              // case → numéro de la tour (0 : libre)
    this.units = []; this.towers = []; this.proj = []; this.players = []; this.queue = []; this.ev = [];
    this.t = 0; this.nextId = 1; this.rs = (this.cfg.level + 1) * 7919;
    this.groundVer = 1;
    const dm = DIFF[this.cfg.diff];
    this.duel = mode === 'duel';
    this.maxLives = this.duel ? DUEL_LIVES : LIVES; this.lives = this.maxLives;
    this.money = Math.round((this.duel ? 260 : 200 + 40 * this.cfg.level) * (1 + 0.35 * (this.map.paths.length - 1)) * dm.money);
    // attaquant : revenus réglés carte par carte (LEVELS[].duel), mesurés en duel ordinateur contre ordinateur
    this.amoney = 120; this.ainc = 9 * (LEVELS[this.cfg.level].duel || 1); this.eco = 0; this.delugeT = 0;
    this.wave = 0; this.waveT = 0;
    this.ph = this.duel ? 'duel' : 'build'; this.phT = this.duel ? DUEL_T : START_T;
    this.winner = null; this.stats = { kills: 0, leaked: 0, sent: 0, lost: 0 };
  }
  get waves() { return this.cfg.mode === 'campagne' ? LEVELS[this.cfg.level].waves : 0; }
  rand() { this.rs = (this.rs + 0x6d2b79f5) >>> 0; let t = this.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  emit(e) { this.ev.push(e); }
  drainEvents() { const e = this.ev; this.ev = []; return e; }

  // ---------------------------------------------------------------- joueurs
  addPlayer({ id, name, color, side, bot }) {
    if (this.player(id)) return this.player(id);
    if (!this.duel) side = 'def';
    else if (side !== 'att' && side !== 'def') { const d = this.players.filter((p) => p.side === 'def').length, a = this.players.length - d; side = d <= a ? 'def' : 'att'; }
    const p = { id, name: String(name || 'Joueur').slice(0, 14), color: color || '#2b8cff', side, bot: !!bot, cd: {}, dmg: 0, kills: 0, sent: 0, botT: 0 };
    for (const a of ABILITY_IDS) p.cd[a] = 0;
    this.players.push(p); return p;
  }
  // un joueur qui part en duel : si son camp se vide, un bot reprend sa place
  removePlayer(id) {
    const p = this.player(id); if (!p) return;
    this.players = this.players.filter((o) => o.id !== id);
    if (this.duel && !this.players.some((o) => o.side === p.side)) this.addPlayer({ id: p.side === 'att' ? -2 : -1, name: 'IA', color: '#9aa4ad', side: p.side, bot: true });
  }
  player(id) { return this.players.find((p) => p.id === id) || null; }
  side(id) { const p = this.player(id); return p ? p.side : null; }
  ranking() {
    const score = (p) => (p.side === 'att' ? p.sent * 10 : p.dmg);
    return [...this.players].filter((p) => !p.bot).sort((a, b) => (this.winner ? (b.side === this.winner) - (a.side === this.winner) : 0) || score(b) - score(a));
  }
  unlocked(type) { return this.cfg.mode !== 'campagne' || TOWERS[type].unlock <= this.cfg.level; }
  towerAt(x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return null; const id = this.tw[idx(x, y)]; return id ? this.towers.find((t) => t.id === id) : null; }
  canBuild(x, y, type) {
    if (x < 0 || y < 0 || x >= W || y >= H || !TOWERS[type]) return false;
    const i = idx(x, y), m = this.map;
    if (this.tw[i] || m.base[i] || m.sources.includes(i)) return false;
    return TOWERS[type].path ? !!m.path[i] : !m.path[i];
  }

  // ---------------------------------------------------------------- commandes : null si acceptée, sinon la raison
  command(id, c) {
    const p = this.player(id);
    if (!p || !c) return 'joueur';
    if (this.ph === 'won' || this.ph === 'lost') return 'fin';
    const def = p.side === 'def';
    switch (c.k) {
      case 'build': {
        const T = TOWERS[c.type];
        if (!def) return 'Tu attaques : envoie des créatures';
        if (!T || !this.unlocked(c.type)) return 'Tour pas encore débloquée';
        if (!this.canBuild(c.x, c.y, c.type)) return T.path ? 'Le barrage se pose sur le lit' : 'Impossible de construire ici';
        if (this.money < T.cost) return 'Pas assez de pièces';
        this.money -= T.cost;
        const t = { id: this.nextId++, type: c.type, x: c.x, y: c.y, lvl: 1, spent: T.cost, owner: id, cd: 0, ang: 0, hp: 0, max: 0 };
        if (T.path) { t.hp = t.max = STATS.barrage[0].hp; }
        this.towers.push(t); this.tw[idx(c.x, c.y)] = t.id;
        this.emit({ k: 'build', pid: id, type: c.type, x: c.x, y: c.y });
        return null;
      }
      case 'up': {
        if (!def) return 'camp';
        const t = this.towerAt(c.x, c.y); if (!t) return 'tour';
        if (t.lvl >= 3) return 'Niveau maximum';
        const cost = upCost(t); if (this.money < cost) return 'Pas assez de pièces';
        this.money -= cost; t.spent += cost; t.lvl++;
        if (t.type === 'barrage') { const k = STATS.barrage[t.lvl - 1].hp; t.hp += k - t.max; t.max = k; }
        this.emit({ k: 'up', pid: id, x: t.x, y: t.y, lvl: t.lvl });
        return null;
      }
      case 'sell': {
        if (!def) return 'camp';
        const t = this.towerAt(c.x, c.y); if (!t) return 'tour';
        this.money += sellValue(t); this.removeTower(t);
        this.emit({ k: 'sell', pid: id, x: t.x, y: t.y });
        return null;
      }
      case 'ab': {
        const A = ABILITIES[c.a]; if (!A) return 'pouvoir';
        if (A.side !== p.side) return 'camp';
        if (c.a === 'deluge' && !this.duel) return 'camp';
        if (p.cd[c.a] > 0) return 'Pouvoir en recharge';
        p.cd[c.a] = A.cd;
        if (c.a === 'feu') { for (const u of this.unitsNear(c.x + 0.5, c.y + 0.5, 1.8, true)) this.hurt(u, 160, true, id); this.emit({ k: 'boom', x: c.x, y: c.y }); }
        else if (c.a === 'glace') { for (const u of this.unitsNear(c.x + 0.5, c.y + 0.5, 2.2, true)) u.frozen = 3; this.emit({ k: 'frost', x: c.x, y: c.y, r: 2.2 }); }
        else if (c.a === 'reflux') { for (const u of this.units) if (!ENEMIES[u.type].air && !ENEMIES[u.type].boss) { u.s = Math.max(0, u.s - 3); u.block = 0; } this.emit({ k: 'reflux' }); }
        else if (c.a === 'deluge') { this.delugeT = 5; this.emit({ k: 'deluge' }); }
        return null;
      }
      case 'skip': {
        if (!def || this.duel) return 'camp';
        if (this.ph !== 'build') return 'Vague déjà en cours';
        const bonus = Math.round(this.phT * 2); this.money += bonus; this.phT = 0;
        this.emit({ k: 'skip', bonus });
        return null;
      }
      case 'send': {
        const e = ENEMIES[c.u];
        if (!this.duel || p.side !== 'att') return 'camp';
        if (!e) return 'créature';
        if (e.after && this.t < e.after) return `${e.name} : disponible dans ${Math.ceil(e.after - this.t)} s`;
        if (this.amoney < e.cost) return 'Pas assez de pièces';
        const np = this.map.paths.length, pp = Number.isInteger(c.p) && c.p >= 0 && c.p < np ? c.p : Math.floor(this.rand() * np);
        if (this.queue.length >= QUEUE_MAX) return 'Trop de créatures en attente';
        this.amoney -= e.cost; p.sent++; this.stats.sent++;
        const lastAt = this.queue.reduce((m, q) => (q.p === pp ? Math.max(m, q.at) : m), this.t - 1);
        this.queue.push({ type: c.u, p: pp, at: Math.max(this.t, lastAt + e.gap * 0.4) });
        this.emit({ k: 'send', pid: id, u: c.u, p: pp });
        return null;
      }
      case 'eco': {
        if (!this.duel || p.side !== 'att') return 'camp';
        const cost = ECO_COST * (1 + this.eco * 0.5);
        if (this.amoney < cost) return 'Pas assez de pièces';
        this.amoney -= cost; this.eco++; this.ainc += ECO_GAIN;
        this.emit({ k: 'eco', pid: id, lvl: this.eco });
        return null;
      }
    }
    return 'commande';
  }
  removeTower(t) { this.towers = this.towers.filter((o) => o !== t); this.tw[idx(t.x, t.y)] = 0; for (const u of this.units) if (u.block === t.id) u.block = 0; }

  // ---------------------------------------------------------------- créatures
  hpMul() {
    const dm = DIFF[this.cfg.diff].hp;
    if (this.duel) return (1 + this.t / 120) * Math.sqrt(LEVELS[this.cfg.level].duel || 1);
    return dm * (1 + 0.15 * (this.wave - 1) + 0.08 * this.cfg.level) * (this.cfg.mode === 'infini' ? 1 + Math.max(0, this.wave - 10) * 0.08 : 1);
  }
  spawn(type, p, s = 0) {
    const e = ENEMIES[type], hp = Math.round(e.hp * this.hpMul());
    const u = { id: this.nextId++, type, p, s, hp, max: hp, slow: 0, slowT: 0, burn: 0, burnT: 0, frozen: 0, block: 0, x: 0, y: 0 };
    [u.x, u.y] = posOn(this.map.paths[p], s);
    this.units.push(u); return u;
  }
  unitsNear(x, y, r, air) { return this.units.filter((u) => (air || !ENEMIES[u.type].air) && (u.x - x) ** 2 + (u.y - y) ** 2 <= r * r); }
  hurt(u, dmg, pierce, pid) {
    if (u.hp <= 0) return;
    const a = ENEMIES[u.type].armor, eff = pierce ? dmg : Math.max(dmg * 0.25, dmg - a);
    u.hp -= eff;
    const p = this.player(pid); if (p) p.dmg += eff;
    if (u.hp <= 0) {
      const e = ENEMIES[u.type];
      this.money += this.duel ? Math.round(e.cost * 0.3) : Math.round(e.gold * (1 + 0.06 * this.cfg.level));
      this.stats.kills++; if (p) p.kills++;
      this.emit({ k: 'kill', type: u.type, x: u.x, y: u.y, boss: !!e.boss });
      if (e.split) for (let k = 0; k < e.split; k++) this.spawn('goutte', u.p, Math.max(0, u.s - 0.3 + k * 0.3));
    }
  }

  // ---------------------------------------------------------------- pas de simulation
  step(dt) {
    if (this.ph === 'won' || this.ph === 'lost') return;
    this.t += dt;
    for (const p of this.players) for (const a of ABILITY_IDS) p.cd[a] = Math.max(0, p.cd[a] - dt);
    if (this.auth) for (const p of this.players) if (p.bot && (p.botT -= dt) <= 0) { p.botT = 0.5; p.side === 'att' ? botAttack(this, p) : botDefend(this, p); }
    // déroulé
    if (this.duel) {
      this.amoney += this.ainc * dt; this.money += 2 * (1 + 0.6 * (this.map.paths.length - 1)) * dt; this.delugeT = Math.max(0, this.delugeT - dt);
      if (this.auth && (this.phT -= dt) <= 0) return this.finish('def');
    } else if (this.ph === 'build') {
      if ((this.phT -= dt) <= 0) {
        this.wave++; this.ph = 'wave'; this.waveT = 0;
        for (const q of waveSpec(this.cfg.level, this.wave, this.cfg.diff, this.cfg.mode === 'infini')) this.queue.push({ ...q, at: this.t + q.at });
        const L = LEVELS[this.cfg.level];
        this.emit({ k: 'wave', n: this.wave, boss: this.wave === this.waves && L.boss ? ENEMIES[L.boss].name : '' });
        for (const t of this.towers) if (t.type === 'barrage') t.hp = t.max;
      }
    }
    for (let k = this.queue.length - 1; k >= 0; k--) { const q = this.queue[k]; if (q.at <= this.t) { this.queue.splice(k, 1); this.spawn(q.type, q.p); } }
    this.stepUnits(dt);
    this.stepTowers(dt);
    this.stepProj(dt);
    this.units = this.units.filter((u) => u.hp > 0 && !u.out);
    if (this.lives <= 0 && this.auth) return this.finish('att');
    if (this.ph === 'wave' && !this.queue.length && !this.units.length) {
      if (this.cfg.mode === 'campagne' && this.wave >= this.waves) { if (this.auth) this.finish('def'); return; }
      const bonus = 20 + 5 * this.wave; this.money += bonus;
      this.ph = 'build'; this.phT = BREAK_T;
      this.emit({ k: 'cleared', n: this.wave, bonus });
    }
  }
  finish(side) {
    this.winner = side; this.ph = side === 'def' ? 'won' : 'lost';
    this.stars = this.duel ? 0 : starsFor(this.lives, this.maxLives);
    this.emit({ k: side === 'def' ? 'won' : 'defeat' });
  }

  stepUnits(dt) {
    for (const u of this.units) {
      const e = ENEMIES[u.type], P = this.map.paths[u.p];
      if (u.burnT > 0) { u.burnT -= dt; this.hurt(u, u.burn * dt, true, u.burnBy); if (u.hp <= 0) continue; }
      u.slowT = Math.max(0, u.slowT - dt); u.frozen = Math.max(0, u.frozen - dt);
      let sp = e.sp * (u.slowT > 0 ? 1 - u.slow : 1) * (this.delugeT > 0 ? 1.6 : 1);
      if (u.frozen > 0) sp = 0;
      // barrage devant : on s'arrête et on cogne
      if (!e.air) {
        if (u.block) {
          const b = this.towers.find((t) => t.id === u.block);
          if (b) { b.hp -= e.dmg * 9 * dt * (u.frozen > 0 ? 0 : 1); if (b.hp <= 0) { this.removeTower(b); this.stats.lost++; this.emit({ k: 'broke', x: b.x, y: b.y }); } continue; }
          u.block = 0;
        }
        const ns = u.s + sp * dt;
        for (const b of this.towers) {
          if (b.type !== 'barrage') continue;
          const bs = this.barrierS(b, u.p);
          if (bs >= 0 && u.s <= bs - 0.45 && ns > bs - 0.45) { u.s = bs - 0.45; u.block = b.id; break; }
        }
        if (!u.block) u.s = ns;
      } else u.s += sp * dt;
      [u.x, u.y] = posOn(P, u.s);
      if (u.s >= P.len) { u.out = 1; this.lives -= e.dmg; this.stats.leaked++; this.emit({ k: 'hit', v: e.dmg, type: u.type }); }
    }
  }
  // abscisse du barrage sur un chemin (-1 s'il n'y est pas) ; gardée en cache par tour
  barrierS(b, p) {
    if (!b.bs) {
      b.bs = this.map.paths.map((P) => { for (let s = 0; s <= P.len; s += 0.1) { const [x, y] = posOn(P, s); if ((x | 0) === b.x && (y | 0) === b.y) return s + 0.5; } return -1; });
      Object.defineProperty(b, 'bs', { enumerable: false, value: b.bs, writable: true });
    }
    return b.bs[p];
  }

  stepTowers(dt) {
    for (const t of this.towers) {
      if (t.type === 'barrage') continue;
      const S = STATS[t.type][t.lvl - 1], T = TOWERS[t.type];
      t.cd -= dt; if (t.cd > 0) continue;
      const cx = t.x + 0.5, cy = t.y + 0.5;
      let best = null, bestLeft = 1e9;
      for (const u of this.units) {
        if (ENEMIES[u.type].air && !T.air) continue;
        const d2 = (u.x - cx) ** 2 + (u.y - cy) ** 2;
        if (d2 > S.range * S.range || (S.min && d2 < S.min * S.min)) continue;
        const left = this.map.paths[u.p].len - u.s;
        if (left < bestLeft) { bestLeft = left; best = u; }
      }
      if (!best) { t.cd = 0.1; continue; }
      t.cd = S.cd; t.ang = Math.atan2(best.y - cy, best.x - cx);
      if (t.type === 'eclair') {
        const hit = [best], pts = [[cx, cy - 0.4], [best.x, best.y]];
        this.hurt(best, S.dmg, false, t.owner);
        let cur = best;
        for (let k = 1; k < S.chain; k++) {
          let nx = null, nd = 1.8 * 1.8;
          for (const u of this.units) { if (hit.includes(u) || u.hp <= 0) continue; const d2 = (u.x - cur.x) ** 2 + (u.y - cur.y) ** 2; if (d2 < nd) { nd = d2; nx = u; } }
          if (!nx) break;
          hit.push(nx); pts.push([nx.x, nx.y]); this.hurt(nx, S.dmg * 0.8, false, t.owner); cur = nx;
        }
        this.emit({ k: 'zap', pts });
        continue;
      }
      const speed = { pompe: 14, harpon: 18, brasier: 7, givre: 8, mortier: 4 }[t.type];
      const dist = Math.hypot(best.x - cx, best.y - cy);
      this.proj.push({ kind: t.type, x: cx, y: cy - 0.3, sx: cx, sy: cy - 0.3, tx: best.x, ty: best.y, tid: best.id, t: 0, tt: Math.max(0.08, dist / speed), dmg: S.dmg, splash: S.splash || 0, slow: S.slow || 0, burn: S.burn || 0, pierce: !!S.pierce, air: T.air, pid: t.owner });
      this.emit({ k: 'shot', type: t.type, x: t.x, y: t.y });
    }
  }
  stepProj(dt) {
    for (const p of this.proj) {
      const u = !p.splash || p.kind === 'givre' ? this.units.find((o) => o.id === p.tid && o.hp > 0) : null;
      if (u && p.kind !== 'mortier') { p.tx = u.x; p.ty = u.y; }  // les tirs directs suivent leur cible
      if ((p.t += dt) < p.tt) continue;
      p.done = 1;
      if (p.splash) {
        for (const o of this.unitsNear(p.tx, p.ty, p.splash, p.air)) {
          this.hurt(o, p.dmg, p.pierce, p.pid);
          if (p.slow) { o.slow = Math.max(o.slowT > 0 ? o.slow : 0, p.slow); o.slowT = 1.8; }
          if (p.burn) { o.burn = p.burn; o.burnT = 2; o.burnBy = p.pid; }
        }
        this.emit({ k: 'splash', type: p.kind, x: p.tx, y: p.ty, r: p.splash });
      } else if (u) { this.hurt(u, p.dmg, p.pierce, p.pid); this.emit({ k: 'impact', type: p.kind, x: p.tx, y: p.ty }); }
    }
    this.proj = this.proj.filter((p) => !p.done);
  }

  // ---------------------------------------------------------------- état (réseau, reprise par un nouvel hôte)
  dump() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      cfg: this.cfg, t: r2(this.t), nextId: this.nextId, rs: this.rs, ph: this.ph, phT: r2(this.phT), wave: this.wave,
      lives: this.lives, maxLives: this.maxLives, money: r2(this.money), amoney: r2(this.amoney), ainc: r2(this.ainc), eco: this.eco, delugeT: r2(this.delugeT),
      winner: this.winner, stars: this.stars || 0, stats: this.stats, queue: this.queue,
      players: this.players,
      towers: this.towers.map((t) => [t.id, t.type, t.x, t.y, t.lvl, t.spent, t.owner, r2(t.cd), Math.round(t.hp), t.max]),
      units: this.units.map((u) => [u.id, u.type, u.p, r2(u.s), r2(u.hp), u.max, r2(u.slow), r2(u.slowT), u.burn, r2(u.burnT), r2(u.frozen), u.block, u.burnBy ?? null]),
      proj: this.proj,
    };
  }
  static restore(o, opts = {}) { const s = new Sim({ ...o.cfg, auth: opts.auth }); s.load(o); return s; }
  load(o) {
    for (const k of ['t', 'nextId', 'rs', 'ph', 'phT', 'wave', 'lives', 'maxLives', 'money', 'amoney', 'ainc', 'eco', 'delugeT', 'winner', 'stars']) this[k] = o[k];
    this.stats = { ...o.stats }; this.queue = o.queue.map((q) => ({ ...q })); this.proj = o.proj.map((p) => ({ ...p }));
    this.players = o.players.map((p) => ({ ...p, cd: { ...p.cd } }));
    this.tw.fill(0);
    this.towers = o.towers.map(([id, type, x, y, lvl, spent, owner, cd, hp, max]) => { this.tw[idx(x, y)] = id; return { id, type, x, y, lvl, spent, owner, cd, hp, max, ang: 0 }; });
    this.units = o.units.map(([id, type, p, s, hp, max, slow, slowT, burn, burnT, frozen, block, burnBy]) => { const [x, y] = posOn(this.map.paths[p], s); return { id, type, p, s, hp, max, slow, slowT, burn, burnT, frozen, block, burnBy, x, y }; });
  }
}

// ------------------------------------------------------------------ IA (duel contre l'ordinateur, camp sans joueur, tests)
// défense : la case qui couvre le plus de lit pour la portée de la tour voulue ; améliore quand elle a de quoi
export function botDefend(s, p) {
  const plan = ['pompe', 'brasier', 'pompe', 'givre', 'harpon', 'eclair', 'pompe', 'mortier', 'brasier', 'harpon'].filter((t) => s.unlocked(t));
  const n = s.towers.filter((t) => t.type !== 'barrage').length;
  const up = s.towers.filter((t) => t.type !== 'barrage' && t.lvl < 3).sort((a, b) => a.lvl - b.lvl || upCost(a) - upCost(b))[0];
  if (n >= 4 && up && (p.acts || 0) % 3 === 2) { if (s.money >= upCost(up) && !s.command(p.id, { k: 'up', x: up.x, y: up.y })) p.acts = (p.acts || 0) + 1; return; }
  const type = plan[n % plan.length];
  if (s.money < TOWERS[type].cost) return;
  const r = rangeOf(type, 1), samples = [];
  for (const P of s.map.paths) for (let k = 0; k <= P.len; k += 0.5) samples.push(posOn(P, k));
  let best = null, bs = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!s.canBuild(x, y, type)) continue;
    let sc = 0;
    for (const [px, py] of samples) { const d2 = (px - x - 0.5) ** 2 + (py - y - 0.5) ** 2; if (d2 <= r * r && d2 >= 2.6) sc++; }
    sc += s.rand() * 0.5;
    if (sc > bs) { bs = sc; best = [x, y]; }
  }
  if (best && !s.command(p.id, { k: 'build', type, x: best[0], y: best[1] })) p.acts = (p.acts || 0) + 1;
}
// attaque : achète des revenus au début, puis économise et lâche de gros paquets sur un seul chemin
export function botAttack(s, p) {
  if (p.cd.deluge <= 0 && s.units.length > 10) s.command(p.id, { k: 'ab', a: 'deluge' });
  if (s.t < 180 && s.eco < 3) { if (s.amoney >= ECO_COST * (1 + s.eco * 0.5)) s.command(p.id, { k: 'eco' }); return; }
  if (!p.goal) p.goal = 150 + s.rand() * 150 + s.t * 1.2;
  if (s.amoney < p.goal) return;
  p.goal = 0;
  const pp = Math.floor(s.rand() * s.map.paths.length);
  const ok = ENEMY_IDS.filter((u) => !ENEMIES[u].after || s.t >= ENEMIES[u].after);
  let guard = 0;
  while (guard++ < QUEUE_MAX) {
    const can = ok.filter((u) => ENEMIES[u].cost <= s.amoney); if (!can.length) break;
    const u = can[Math.floor(s.rand() * can.length)];
    if (s.command(p.id, { k: 'send', u, p: pp })) break;
  }
}
