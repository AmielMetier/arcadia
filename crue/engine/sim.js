// Crue — moteur sans DOM ni réseau (testé par tools/test-crue.mjs).
// L'ennemi est l'eau : une grille de W × H cases, chacune avec son sol (g), sa digue (wall), sa glace (ice) et sa hauteur d'eau (d).
// L'eau coule d'une case à l'autre selon la hauteur de surface (méthode des « tuyaux virtuels » : un débit par côté, avec de l'élan),
// s'accumule dans les creux, ronge le sol et les berges là où elle court vite, et tout ce qui atteint le village lui coûte des PV.
// Les tours la pompent, l'évaporent, la gèlent ou lui barrent la route. Aucun Math.random ni Date ici : même graine, même partie.

export const W = 64, H = 40, N = W * H, DT = 1 / 30;
const SUB = 2, G = 9, FRIC = 0.985;
const SOAK = 0.004;            // ce que le sol boit (par seconde et par case mouillée)
const E0 = 1.1, EK = 0.05;     // érosion : vitesse au-delà de laquelle l'eau ronge, et à quel rythme
const DRY = 0.04;              // en dessous, une case compte pour sèche
const COIN = 2.5;              // pièces par unité d'eau retirée
export const WAVES = 12;
export const START_T = 25, BREAK_T = 14, BASE_HP = 100;

export const TOWERS = {
  digue:   { name: 'Digue',    cost: 15,  desc: 'Surélève une case : l\'eau doit la contourner. Le courant l\'use.' },
  pompe:   { name: 'Pompe',    cost: 70,  desc: 'Aspire l\'eau autour d\'elle, même noyée.' },
  brasier: { name: 'Brasier',  cost: 90,  desc: 'Lance des boules de feu qui évaporent l\'eau la plus avancée.' },
  givre:   { name: 'Givre',    cost: 110, desc: 'Gèle l\'eau en blocs de glace qui barrent le passage, puis fondent.' },
};
export const TOWER_IDS = Object.keys(TOWERS);
// caractéristiques par niveau (1 à 3)
export const STATS = {
  digue:   [{ h: 1.0 }, { h: 1.7 }, { h: 2.4 }],
  pompe:   [{ r: 1.5, rate: 0.9 }, { r: 2.0, rate: 1.6 }, { r: 2.5, rate: 2.5 }],
  brasier: [{ range: 4.5, amt: 0.9, cd: 1.0 }, { range: 5.5, amt: 1.5, cd: 0.9 }, { range: 6.5, amt: 2.2, cd: 0.8 }],
  givre:   [{ range: 4, r: 1.0, cd: 3.5 }, { range: 5, r: 1.5, cd: 3.0 }, { range: 6, r: 2.0, cd: 2.5 }],
};
export const upCost = (t) => Math.round(TOWERS[t.type].cost * 0.8 * t.lvl);
export const sellValue = (t) => Math.round(t.spent * 0.6);

export const ABILITIES = {
  feu:    { name: 'Boule de feu', cd: 20, desc: 'Évapore une grosse flaque là où tu cliques.' },
  glace:  { name: 'Mur de glace', cd: 30, desc: 'Gèle d\'un coup toute une zone.' },
  reflux: { name: 'Reflux',       cd: 60, desc: 'Pendant 5 s, l\'eau remonte vers les sources.' },
};
export const ABILITY_IDS = Object.keys(ABILITIES);

export const MAPS = {
  vallee: { name: 'La Vallée', seed: 7, sources: [20], canyon: 0 },
  delta:  { name: 'Les Trois Rus', seed: 31, sources: [8, 32, 56], canyon: 0 },
  canyon: { name: 'Le Canyon', seed: 5, sources: [46], canyon: 1 },
};
export const DIFF = {
  facile:    { rate: 0.75, money: 300 },
  normal:    { rate: 1.0,  money: 220 },
  difficile: { rate: 1.3,  money: 180 },
};

// vague n (1, 2…) : débit des sources (unités d'eau par seconde), durée, pluie, rupture
export function waveSpec(n, diff = 'normal') {
  const m = (DIFF[diff] || DIFF.normal).rate;
  return {
    rate: (2.2 + 0.75 * n) * m,
    dur: 16 + 1.5 * n,
    rain: n % 4 === 3 ? 0.0025 * (1 + n / 6) * m : 0,
    surge: n % 5 === 0,
  };
}

// ------------------------------------------------------------------ carte
function rng(seed) {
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
export const idx = (x, y) => y * W + x;

export function makeMap(id) {
  const M = MAPS[id] || MAPS.vallee, r = rng(M.seed);
  const n1 = noise(r, 9), n2 = noise(r, 4);
  const g = new Float32Array(N), bed = new Float32Array(N);
  const baseX0 = W / 2 - 5, baseX1 = W / 2 + 4, baseY0 = H - 3;
  // lits des rivières : une marche au hasard de chaque source vers le village
  const paths = M.sources.map((sx) => {
    const pts = []; let x = sx, drift = 0;
    for (let y = 1; y < H - 1; y++) {
      const goal = W / 2 - 0.5, k = y / (H - 1);
      drift = drift * 0.85 + (r() - 0.5) * 1.6;
      x += drift + (goal - x) * (0.03 + 0.25 * k * k);
      x = Math.max(3, Math.min(W - 4, x));
      pts.push([x, y]);
    }
    return pts;
  });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let dmin = 99;
    for (const p of paths) for (const [px, py] of p) { const dd = Math.hypot(px - x, (py - y) * 1.2); if (dd < dmin) dmin = dd; }
    let h = 1.0 + 5.2 * (1 - y / (H - 1)) + (n1(x, y) - 0.5) * 1.6 + (n2(x, y) - 0.5) * 0.5;
    h -= 1.7 * Math.exp(-((dmin / 2.4) ** 2));
    if (M.canyon) h += 2.6 / (1 + Math.exp(-(dmin - 4.5) * 1.4));
    // bords relevés : l'eau ne se perd pas dans un coin de la carte
    const edge = Math.min(x, W - 1 - x, y);
    if (edge < 2) h += (2 - edge) * 0.7;
    if (y >= baseY0 && x >= baseX0 && x <= baseX1) h = 0.2;
    else h = Math.max(h, 0.7);
    g[idx(x, y)] = h;
  }
  const base = new Uint8Array(N), src = new Uint8Array(N), sources = [];
  for (let y = baseY0; y < H; y++) for (let x = baseX0; x <= baseX1; x++) base[idx(x, y)] = 1;
  for (const p of paths) { const i = idx(Math.round(p[0][0]), 1); src[i] = 1; sources.push(i); }
  for (let i = 0; i < N; i++) bed[i] = base[i] || src[i] ? g[i] : g[i] - 1.5;
  // distance (en cases) jusqu'au village : les tours visent l'eau la plus avancée
  const dist = new Int16Array(N).fill(-1), q = [];
  for (let i = 0; i < N; i++) if (base[i]) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = idx(nx, ny); if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); }
    }
  }
  let maxDist = 1; for (let i = 0; i < N; i++) maxDist = Math.max(maxDist, dist[i]);
  return { id: MAPS[id] ? id : 'vallee', name: M.name, g, bed, base, src, sources, dist, maxDist };
}

// ------------------------------------------------------------------ partie
const ARRAYS = ['d', 'g', 'wall', 'ice', 'fl', 'fr', 'fu', 'fdn'];
const b64 = (f32) => { const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Float32Array(u.buffer); };

export class Sim {
  constructor(cfg = {}) {
    this.cfg = { map: MAPS[cfg.map] ? cfg.map : 'vallee', diff: DIFF[cfg.diff] ? cfg.diff : 'normal', endless: !!cfg.endless };
    this.auth = cfg.auth !== false;           // false : copie d'un invité, qui ne décide pas de la fin
    this.map = makeMap(this.cfg.map);
    this.d = new Float32Array(N); this.g = Float32Array.from(this.map.g); this.wall = new Float32Array(N); this.ice = new Float32Array(N);
    this.fl = new Float32Array(N); this.fr = new Float32Array(N); this.fu = new Float32Array(N); this.fdn = new Float32Array(N);
    this.tw = new Int32Array(N);              // case → numéro de la tour (0 : libre)
    this.towers = []; this.proj = []; this.players = []; this.ev = [];
    this.t = 0; this.tick = 0; this.nextId = 1;
    this.ph = 'build'; this.phT = START_T; this.wave = 0; this.pour = 0; this.spec = null;
    this.money = (DIFF[this.cfg.diff]).money; this.hp = BASE_HP; this.refluxT = 0;
    this.stats = { removed: 0, reached: 0, lost: 0 };
    this.groundVer = 0;
    this._s = new Float32Array(N);
  }

  addPlayer({ id, name, color }) {
    if (this.players.some((p) => p.id === id)) return;
    this.players.push({ id, name: String(name || 'Joueur').slice(0, 14), color: color || '#3aa0ff', cd: { feu: 0, glace: 0, reflux: 0 }, removed: 0, built: 0 });
  }
  removePlayer(id) { this.players = this.players.filter((p) => p.id !== id); }
  player(id) { return this.players.find((p) => p.id === id); }
  emit(e) { this.ev.push(e); }
  drainEvents() { const e = this.ev; this.ev = []; return e; }
  volume() { let v = 0; for (let i = 0; i < N; i++) v += this.d[i]; return v; }
  towerAt(x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return null; const id = this.tw[idx(x, y)]; return id ? this.towers.find((t) => t.id === id) : null; }

  // ---------------------------------------------------------------- commandes des joueurs (null = accepté, sinon la raison du refus)
  command(pid, c) {
    if (!c || typeof c !== 'object' || this.ph === 'won' || this.ph === 'lost') return 'fin';
    const p = this.player(pid); if (!p) return 'joueur';
    const x = c.x | 0, y = c.y | 0, inside = x >= 0 && y >= 0 && x < W && y < H, i = inside ? idx(x, y) : -1;
    if (c.k === 'build') {
      const T = TOWERS[c.type]; if (!T || !inside) return 'case';
      if (this.tw[i] || this.map.base[i] || this.map.src[i]) return 'occupé';
      if (c.type !== 'pompe' && this.d[i] > (c.type === 'digue' ? 0.3 : 0.15)) return 'Trop d\'eau ici';
      if (this.money < T.cost) return 'Pas assez de pièces';
      this.money -= T.cost;
      const t = { id: this.nextId++, type: c.type, x, y, lvl: 1, cd: 0.5, sub: 0, g0: this.g[i], owner: pid, spent: T.cost, ang: 0 };
      this.towers.push(t); this.tw[i] = t.id; p.built++;
      if (t.type === 'digue') { this.wall[i] = STATS.digue[0].h; this.groundVer++; }
      this.emit({ k: 'build', x, y, type: t.type, pid });
      return null;
    }
    if (c.k === 'up' || c.k === 'sell') {
      const t = inside && this.towerAt(x, y); if (!t) return 'tour';
      if (c.k === 'sell') {
        this.money += sellValue(t); this.removeTower(t, null);
        this.emit({ k: 'sell', x, y, pid }); return null;
      }
      if (t.lvl >= 3) return 'Niveau max';
      const cost = upCost(t); if (this.money < cost) return 'Pas assez de pièces';
      this.money -= cost; t.spent += cost; t.lvl++;
      if (t.type === 'digue') { this.wall[i] = STATS.digue[t.lvl - 1].h; this.groundVer++; }
      this.emit({ k: 'up', x, y, lvl: t.lvl, pid }); return null;
    }
    if (c.k === 'ab') {
      const A = ABILITIES[c.a]; if (!A) return 'pouvoir';
      if (p.cd[c.a] > 0) return 'Pas encore prêt';
      if (c.a !== 'reflux' && !inside) return 'case';
      p.cd[c.a] = A.cd;
      if (c.a === 'feu') { p.removed += this.evaporate(x, y, 3, 14); this.emit({ k: 'boom', x, y, pid }); }
      else if (c.a === 'glace') { this.freeze(x, y, 2.5, 1.2); this.emit({ k: 'frost', x, y, r: 2.5, pid }); }
      else { this.refluxT = 5; this.emit({ k: 'reflux', pid }); }
      return null;
    }
    if (c.k === 'skip') {
      if (this.ph !== 'build') return 'Vague déjà en cours';
      const bonus = Math.round(this.phT * 2); this.money += bonus;
      this.startWave(); this.emit({ k: 'skip', bonus, pid }); return null;
    }
    return 'commande';
  }

  removeTower(t, why) {
    const i = idx(t.x, t.y);
    this.towers = this.towers.filter((o) => o !== t); this.tw[i] = 0;
    if (t.type === 'digue') { this.wall[i] = 0; this.groundVer++; }
    if (why) { this.stats.lost++; this.emit({ k: 'lost', x: t.x, y: t.y, type: t.type, why }); }
  }

  // retire jusqu'à `amt` d'eau dans un disque, les cases les plus pleines d'abord ; renvoie ce qui a été retiré
  evaporate(cx, cy, r, amt) {
    const cells = [];
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && this.d[idx(x, y)] > 0) cells.push(idx(x, y));
    let total = 0; for (const i of cells) total += this.d[i];
    if (total <= 0) return 0;
    const k = Math.min(1, amt / total);
    for (const i of cells) this.d[i] -= this.d[i] * k;
    const got = total * k;
    this.money += got * COIN; this.stats.removed += got;
    return got;
  }
  freeze(cx, cy, r, extra) {
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        const i = idx(x, y); if (this.map.base[i] || this.map.src[i]) continue;
        const f = Math.min(this.d[i], 0.8);
        this.d[i] -= f; this.ice[i] = Math.min(2.5, this.ice[i] + f + (this.d[i] + f > DRY ? extra : extra * 0.5));
        this.fl[i] = this.fr[i] = this.fu[i] = this.fdn[i] = 0;
      }
    this.groundVer++;
  }

  startWave() {
    this.wave++; this.spec = waveSpec(this.wave, this.cfg.diff);
    this.ph = 'wave'; this.pour = this.spec.dur; this.phT = this.spec.dur;
    this.emit({ k: 'wave', n: this.wave, rain: this.spec.rain > 0, surge: this.spec.surge });
  }
  lastWave() { return !this.cfg.endless && this.wave >= WAVES; }

  // ---------------------------------------------------------------- un pas de simulation
  step(dt = DT) {
    if (this.ph === 'won' || this.ph === 'lost') return;
    this.t += dt; this.tick++;
    for (const p of this.players) for (const a of ABILITY_IDS) p.cd[a] = Math.max(0, p.cd[a] - dt);
    this.refluxT = Math.max(0, this.refluxT - dt);
    // phases : préparation → vague (les sources coulent) → pause → … ; après la dernière, il faut que l'eau se calme
    this.phT -= dt;
    if (this.ph === 'build' && this.phT <= 0) this.startWave();
    else if (this.ph === 'wave' && this.phT <= 0) {
      this.money += 30 + 8 * this.wave; this.emit({ k: 'cleared', n: this.wave, bonus: 30 + 8 * this.wave });
      if (this.lastWave()) { this.ph = 'final'; this.phT = 40; }
      else { this.ph = 'build'; this.phT = BREAK_T; }
    } else if (this.ph === 'final' && this.auth && (this.phT <= 0 || this.volume() < 4)) { this.ph = 'won'; this.emit({ k: 'won' }); return; }

    const h = dt / SUB;
    for (let s = 0; s < SUB; s++) this.flow(h);
    this.stepTowers(dt);
    if (this.auth && this.hp <= 0) { this.hp = 0; this.ph = 'lost'; this.emit({ k: 'defeat' }); }
    if (!this.auth) this.hp = Math.max(1, this.hp);
  }

  flow(h) {
    const { d, g, wall, ice, fl, fr, fu, fdn, _s: s, map } = this;
    // sources et pluie
    if (this.ph === 'wave' && this.spec) {
      const el = this.spec.dur - this.phT;
      let rate = this.spec.rate;
      if (this.spec.surge && el > this.spec.dur * 0.45 && el < this.spec.dur * 0.45 + 5) rate *= 2.2;
      for (const i of map.sources) d[i] += rate / map.sources.length * h;
      if (this.spec.rain) for (let i = 0; i < N; i++) if (!map.base[i]) d[i] += this.spec.rain * h;
    }
    // surface ; pendant le Reflux, une pente invisible pousse l'eau loin du village
    const rf = this.refluxT > 0 ? 5 * Math.min(1, this.refluxT, (5 - this.refluxT) * 3) : 0;
    for (let i = 0; i < N; i++) s[i] = g[i] + wall[i] + ice[i] + d[i] + (rf ? rf * (1 - map.dist[i] / map.maxDist) : 0);
    const k = h * G;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (d[i] <= 1e-5) { fl[i] = fr[i] = fu[i] = fdn[i] = 0; continue; }
      const si = s[i];
      let a = x > 0 ? Math.max(0, fl[i] * FRIC + k * (si - s[i - 1])) : 0;
      let b = x < W - 1 ? Math.max(0, fr[i] * FRIC + k * (si - s[i + 1])) : 0;
      let c = y > 0 ? Math.max(0, fu[i] * FRIC + k * (si - s[i - W])) : 0;
      let e = y < H - 1 ? Math.max(0, fdn[i] * FRIC + k * (si - s[i + W])) : 0;
      const sum = (a + b + c + e) * h;
      if (sum > d[i]) { const q = d[i] / sum; a *= q; b *= q; c *= q; e *= q; }
      fl[i] = a; fr[i] = b; fu[i] = c; fdn[i] = e;
    }
    let reached = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const out = fl[i] + fr[i] + fu[i] + fdn[i];
      const inn = (x > 0 ? fr[i - 1] : 0) + (x < W - 1 ? fl[i + 1] : 0) + (y > 0 ? fdn[i - W] : 0) + (y < H - 1 ? fu[i + W] : 0);
      const before = d[i];
      d[i] = Math.max(0, d[i] + (inn - out) * h);
      // érosion : l'eau qui court vite creuse son lit et ronge les berges voisines (les digues d'abord)
      if (out > 0 && before > DRY && !map.src[i]) {
        const v = out / Math.max(before, 0.15);
        if (v > E0) {
          const amt = EK * (v - E0) * h;
          this.erode(i, amt);
          if (x > 0 && g[i - 1] + wall[i - 1] > s[i]) this.erode(i - 1, amt * 0.5);
          if (x < W - 1 && g[i + 1] + wall[i + 1] > s[i]) this.erode(i + 1, amt * 0.5);
          if (y > 0 && g[i - W] + wall[i - W] > s[i]) this.erode(i - W, amt * 0.5);
          if (y < H - 1 && g[i + W] + wall[i + W] > s[i]) this.erode(i + W, amt * 0.5);
        }
      }
      if (d[i] > 0) d[i] = Math.max(0, d[i] - SOAK * h);
      if (map.base[i] && d[i] > 0) { reached += d[i]; d[i] = 0; fl[i] = fr[i] = fu[i] = fdn[i] = 0; }
      // la glace fond et rend une partie de son eau
      if (ice[i] > 0) { const m = Math.min(ice[i], 0.05 * h); ice[i] -= m; d[i] += m * 0.5; if (ice[i] <= 0) this.groundVer++; }
    }
    if (reached > 0) { this.hp -= reached; this.stats.reached += reached; this._hit = (this._hit || 0) + reached; }
  }

  erode(i, amt) {
    if (this.map.base[i] || this.map.src[i]) return;
    if (this.wall[i] > 0) {
      this.wall[i] = Math.max(0, this.wall[i] - amt * 0.6);
      if (this.wall[i] < 0.05) { const t = this.tw[i] && this.towers.find((o) => o.id === this.tw[i]); if (t) this.removeTower(t, 'usée'); else this.wall[i] = 0; }
    } else if (this.g[i] > this.map.bed[i]) this.g[i] = Math.max(this.map.bed[i], this.g[i] - amt);
    this._eroded = true;
  }

  // l'eau la plus avancée (la plus proche du village) à portée
  target(t, range) {
    let best = -1, bd = 1e9, bv = 0;
    const r2 = range * range, { d, map } = this;
    for (let y = Math.max(0, Math.floor(t.y - range)); y <= Math.min(H - 1, Math.ceil(t.y + range)); y++)
      for (let x = Math.max(0, Math.floor(t.x - range)); x <= Math.min(W - 1, Math.ceil(t.x + range)); x++) {
        if ((x - t.x) ** 2 + (y - t.y) ** 2 > r2) continue;
        const i = idx(x, y); if (d[i] < 0.08) continue;
        const dd = map.dist[i];
        if (dd < bd || (dd === bd && d[i] > bv)) { bd = dd; bv = d[i]; best = i; }
      }
    return best;
  }

  stepTowers(dt) {
    const { d } = this;
    if (this._eroded) { this._eroded = false; this.groundVer++; }
    if (this._hit) { this.emit({ k: 'hit', v: this._hit }); this._hit = 0; }
    for (const t of [...this.towers]) {
      const i = idx(t.x, t.y), S = STATS[t.type][t.lvl - 1];
      // une tour ne tient pas sur une berge emportée, ni longtemps sous l'eau (la pompe, si)
      if (t.type !== 'digue') {
        if (this.g[i] < t.g0 - 0.6) { this.removeTower(t, 'berge'); continue; }
        if (t.type !== 'pompe') { t.sub = d[i] > 0.35 ? t.sub + dt : Math.max(0, t.sub - dt * 0.5); if (t.sub > 4) { this.removeTower(t, 'noyée'); continue; } }
      }
      const owner = this.player(t.owner);
      if (t.type === 'pompe') {
        let got = 0; const r = S.r, cells = [];
        for (let y = Math.max(0, Math.floor(t.y - r)); y <= Math.min(H - 1, Math.ceil(t.y + r)); y++)
          for (let x = Math.max(0, Math.floor(t.x - r)); x <= Math.min(W - 1, Math.ceil(t.x + r)); x++)
            if ((x - t.x) ** 2 + (y - t.y) ** 2 <= r * r) cells.push(idx(x, y));
        const per = S.rate * dt / cells.length;
        for (const j of cells) { const m = Math.min(d[j], per * 2); d[j] -= m; got += m; }
        t.on = got > 0.001; t.ang += got * 40;
        this.money += got * COIN; this.stats.removed += got; if (owner) owner.removed += got;
      } else if (t.type === 'brasier' || t.type === 'givre') {
        t.cd -= dt; if (t.cd > 0) continue;
        const j = this.target(t, S.range);
        if (j < 0) { t.cd = 0.2; continue; }
        t.cd = S.cd;
        const tx = j % W, ty = (j / W) | 0;
        t.ang = Math.atan2(ty - t.y, tx - t.x);
        const tt = Math.hypot(tx - t.x, ty - t.y) / 14 + 0.12;
        this.proj.push({ kind: t.type, x: t.x, y: t.y, tx, ty, t: 0, tt, amt: S.amt || 0, r: S.r || 1.5, owner: t.owner });
        this.emit({ k: 'shot', kind: t.type, x: t.x, y: t.y });
      }
    }
    for (const p of this.proj) {
      p.t += dt; if (p.t < p.tt) continue;
      if (p.kind === 'brasier') { const got = this.evaporate(p.tx, p.ty, 1.5, p.amt); const o = this.player(p.owner); if (o) o.removed += got; this.emit({ k: 'steam', x: p.tx, y: p.ty }); }
      else { this.freeze(p.tx, p.ty, p.r, 0.35); this.emit({ k: 'frost', x: p.tx, y: p.ty, r: p.r }); }
    }
    this.proj = this.proj.filter((p) => p.t < p.tt);
  }

  ranking() { return [...this.players].sort((a, b) => b.removed - a.removed); }

  // ---------------------------------------------------------------- état complet (invités, nouvel hôte)
  dump() {
    const o = { v: 1, cfg: this.cfg, t: this.t, tick: this.tick, ph: this.ph, phT: this.phT, wave: this.wave, spec: this.spec,
      money: this.money, hp: this.hp, refluxT: this.refluxT, nextId: this.nextId, stats: this.stats,
      players: this.players, towers: this.towers, proj: this.proj, A: {} };
    for (const k of ARRAYS) o.A[k] = b64(this[k]);
    return JSON.parse(JSON.stringify(o));
  }
  static restore(o, opts = {}) {
    const s = new Sim({ ...o.cfg, auth: opts.auth });
    s.load(o); return s;
  }
  load(o) {
    for (const k of ['t', 'tick', 'ph', 'phT', 'wave', 'spec', 'money', 'hp', 'refluxT', 'nextId', 'stats']) this[k] = o[k];
    this.players = o.players.map((p) => ({ ...p, cd: { ...p.cd } }));
    this.towers = o.towers.map((t) => ({ ...t })); this.proj = o.proj.map((p) => ({ ...p }));
    for (const k of ARRAYS) { const a = unb64(o.A[k]); if (a.length === N) this[k].set(a); }
    this.tw.fill(0); for (const t of this.towers) this.tw[idx(t.x, t.y)] = t.id;
    if (!this.auth && (this.ph === 'won' || this.ph === 'lost')) this.ph = o.ph; // la fin vient de l'hôte
    this.groundVer++;
  }
}
