// CRS vs Manifs — moteur sans DOM. Chaque joueur est un chef CRS suivi de sa section : coup de bouclier, percée, attraper et lancer
// les casseurs assommés dans le fourgon, camion à eau, fumigènes. Neuf missions dans trois quartiers, un boss toutes les trois,
// une amélioration à choisir entre deux missions. La partie est perdue quand le préfet perd patience.
// Un cap `yaw` vaut (sin yaw, cos yaw) ; face au nord (la manif), yaw = π. L'hôte appelle step() à 60 Hz ;
// snapshot() part aux invités, dump() / Sim.restore() servent à la reprise par un nouvel hôte. Données : missions.js.
import { makeRng } from './rng.js';
import { MAP, VAN, TRUCK, STAND, CK, KINDS, BOSSES, QUARTIERS, MISSIONS, PERKS, PERK_KEYS, FORMS, formSlots, missionOf, mixOf } from './missions.js';

export const DT = 1 / 60;
// états d'un manifestant : marche, à terre, porté par un chef, rentre chez lui, prend son élan, fonce, sonné debout, vole
export const CS = { WALK: 0, DOWN: 1, HELD: 2, LEAVE: 3, TELL: 4, RUSH: 5, DIZZY: 6, STEAL: 7 };
export const PF = { STUN: 1, TRUCK: 2, CARRY: 4, HOLD: 8, DASH: 16, BASH: 32, CHARGE: 64, READY: 128 };
export const INTRO_T = 15, TITLE_T = 3.4, BREAK_T = 18;
export const DASH = { v: 17, t: 0.26, cd: 2.4 }, BASH = { cd: 0.42, reach: 2.5, half: 0.95 }, CHARGE_CD = 9, COMBO_T = 4.5;
export const SPEED = 5.4, CARRY_SPEED = 4.6;
const FACE = Math.PI, G = 22;
const R = { chef: 0.45, agent: 0.45 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const comboMult = (n) => 1 + Math.min(4, Math.floor(n / 6));
export const throwRange = (p) => 13 + 2.5 * (p.perks?.bras || 0);
// là où retombe un lancer : le point visé, attiré par le fourgon quand on vise à côté
export function landing(p, yaw, ad) {
  const d = clamp(Number.isFinite(ad) ? ad : 9, 3, throwRange(p));
  let x = p.x + Math.sin(yaw) * d, z = p.z + Math.cos(yaw) * d, van = false;
  if (Math.hypot(x - VAN.x, z - VAN.z) < VAN.basket + 0.9 && Math.hypot(p.x - VAN.x, p.z - VAN.z) <= throwRange(p) + 1.5) { x = VAN.x; z = VAN.z; van = true; }
  return { x: clamp(x, -MAP.W, MAP.W), z: clamp(z, MAP.NORTH, MAP.SOUTH), van };
}

export class Sim {
  constructor({ seed = 1, level = 'normal', endless = false } = {}) {
    this.seed = seed; this.rng = makeRng(seed); this.level = level; this.endless = endless;
    this.players = new Map(); this.agents = []; this.crowd = []; this.shots = []; this.gas = []; this.bananas = []; this.bales = []; this.dogs = [];
    this.truck = { x: TRUCK.x, z: TRUCK.z, yaw: Math.PI, v: 0, driver: null, water: TRUCK.cap, spray: 0, aim: Math.PI };
    this.ph = 'wait'; this.pt = 0; this.wave = 0; this.q = 0; this.t = 0; this.wt = 0;
    this.pat = 100; this.score = 0; this.win = false;
    this.queue = []; this.total = 0; this.pulseT = 0; this.boss = null; this.obj = null;
    this.stats = { arrests: 0, breaches: 0, home: 0, bavures: 0, baskets: 0, far: 0 };
    this.nextId = 1; this.chantT = 3; this.tauntT = 5; this.events = [];
  }
  ev(e) { this.events.push(e); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  get obs() { return QUARTIERS[this.q].obs; }

  // ------------------------------------------------------------------ joueurs
  addPlayer({ id, name, color }) {
    if (this.players.has(id)) return this.players.get(id);
    const i = this.players.size;
    const p = { id, name: String(name || 'Chef').slice(0, 14), color, x: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5, z: MAP.LINE_Z - 1, vx: 0, vz: 0, yaw: FACE, aim: null,
      stun: 0, inv: 0, carry: -1, form: 0, hold: false, holdAt: null, dashT: 0, dashCd: 0, dx: 0, dz: -1, dashN: 0, bashCd: 0, bashT: 0, bashN: 0, chargeCd: 0, chargeT: 0, gasN: 2,
      score: 0, combo: 0, comboT: 0, best: 0, arrests: 0, bavures: 0, kos: 0, perks: {}, offer: [], ready: false, inp: null, seen: {} };
    this.players.set(id, p);
    if (this.ph === 'break') { p.offer = this.makeOffer(p); }
    this.fitAgents();
    return p;
  }
  removePlayer(id) {
    const p = this.players.get(id); if (!p) return;
    if (this.truck.driver === id) this.truck.driver = null;
    if (p.carry >= 0) this.release(p);
    this.players.delete(id);
    this.agents = this.agents.filter((a) => a.owner !== id); this.dogs = this.dogs.filter((d) => d.owner !== id);
  }
  // seul, on a une section plus fournie
  agentsOf(p) { return ([6, 5, 4, 4][Math.min(3, this.players.size - 1)] || 4) + (p.perks.renfort || 0); }
  fitAgents() {
    for (const p of this.players.values()) {
      const mine = this.agents.filter((a) => a.owner === p.id), n = this.agentsOf(p);
      for (let k = mine.length; k < n; k++) this.agents.push({ id: this.nextId++, owner: p.id, x: p.x + (k - 2) * 1.1, z: p.z + 1.6, vx: 0, vz: 0, yaw: FACE, stun: 0, rush: 0, rx: 0, rz: 0, cd: this.rng.range(0.4, 1.4), hit: 0 });
      if (mine.length > n) { const drop = new Set(mine.slice(n).map((a) => a.id)); this.agents = this.agents.filter((a) => !drop.has(a.id)); }
      const d = this.dogs.filter((o) => o.owner === p.id).length;
      for (let k = d; k < (p.perks.chien || 0); k++) this.dogs.push({ id: this.nextId++, owner: p.id, x: p.x + 1, z: p.z + 1, yaw: FACE, tg: -1, got: false });
    }
  }
  setInput(id, inp) { const p = this.players.get(id); if (p) p.inp = inp; }
  cd(p, v) { return v * (1 - 0.2 * (p.perks.cafe || 0)); }

  // ------------------------------------------------------------------ déroulé
  start({ intro = false, at = 1 } = {}) { this.wave = at - 1; if (intro) { this.ph = 'intro'; this.pt = INTRO_T; } else this.title(); this.ev({ e: 'start', intro }); }
  skipIntro() { if (this.ph === 'intro') { this.title(); this.ev({ e: 'skip' }); } }
  // le carton de la mission : chacun reprend sa place, le décor change si on change de quartier
  title() {
    this.wave++;
    const m = missionOf(this.wave), moved = m.q !== this.q || this.wave === 1;
    this.q = m.q; this.ph = 'title'; this.pt = TITLE_T; this.wt = 0;
    this.crowd = []; this.shots = []; this.gas = []; this.bananas = []; this.bales = []; this.boss = null; this.obj = null;
    let i = 0; const n = this.players.size;
    for (const p of this.players.values()) {
      if (moved && this.truck.driver !== p.id) { p.x = -7.5 + 15 * ((i + 0.5) / n); p.z = MAP.LINE_Z - 1; }
      Object.assign(p, { carry: -1, stun: 0, inv: 0, ready: false, offer: [], gasN: 2 + 2 * (p.perks.fumee || 0), combo: 0, comboT: 0 }); i++;
    }
    if (moved && this.truck.driver == null) Object.assign(this.truck, { x: TRUCK.x, z: TRUCK.z, yaw: Math.PI, v: 0 });
    this.truck.water = TRUCK.cap;
    this.fitAgents();
    for (const a of this.agents) { a.stun = 0; a.rush = 0; }
    if (m.obj === 'vol') this.obj = { k: 'vol', x: STAND.x, z: STAND.z, stock: 10, max: 10 };
    if (m.obj === 'vip') this.obj = { k: 'vip', x: 0, z: 9, yaw: Math.PI, go: 0, block: 0 };
    this.ev({ e: 'title', n: this.wave, q: this.q, moved });
  }
  startWave() {
    const m = missionOf(this.wave);
    this.ph = 'wave'; this.pt = 0; this.wt = 0;
    this.queue = this.rng.shuffle(mixOf(this.wave, this.players.size, this.level));
    // on commence par des pacifistes, le temps de prendre ses marques ; le premier casseur suit de près
    this.queue.sort((a, b) => (a === CK.PAC ? 0 : 1) - (b === CK.PAC ? 0 : 1));
    const head = this.queue.splice(0, 5); this.queue = [...head, ...this.rng.shuffle(this.queue)];
    this.total = this.queue.length; this.pulseT = 0;
    if (m.boss) {
      const B = BOSSES[m.boss], hp = Math.round(B.hp * (0.55 + 0.45 * this.players.size) * (1 + 0.4 * m.lap) * ({ facile: 0.75, expert: 1.25 }[this.level] || 1));
      this.boss = { k: m.boss, x: 0, z: MAP.NORTH + 1, y: 0, yaw: 0, hp, max: hp, r: B.r, st: 'enter', t: 0, tx: 0, tz: 0, n: 0, hit: 0, cry: 0 };
      this.ev({ e: 'boss', k: m.boss });
    }
    this.ev({ e: 'wave', n: this.wave });
  }
  endWave() {
    const clean = this.pat > 60 ? 300 : 100;
    for (const p of this.players.values()) { p.score += 200 + clean; if (p.carry >= 0) p.carry = -1; }
    this.score += (200 + clean) * this.players.size;
    this.pat = Math.min(100, this.pat + 20);
    this.crowd = []; this.shots = []; this.gas = []; this.bananas = []; this.bales = []; this.boss = null;
    this.ev({ e: 'cleared', n: this.wave, bonus: 200 + clean });
    if (!this.endless && this.wave >= MISSIONS.length) { this.finish(true); return; }
    this.ph = 'break'; this.pt = BREAK_T;
    for (const a of this.agents) a.stun = 0;
    for (const p of this.players.values()) { p.stun = 0; p.ready = false; p.offer = this.makeOffer(p); }
  }
  finish(win) { this.ph = 'over'; this.pt = 0; this.win = win; this.ev({ e: 'over', win, wave: this.wave }); }
  makeOffer(p) {
    const pool = PERK_KEYS.filter((k) => (p.perks[k] || 0) < PERKS[k].max && (k !== 'medaille' || this.pat < 75));
    return this.rng.shuffle(pool).slice(0, 3);
  }
  choose(id, key) {
    const p = this.players.get(id);
    if (!p || this.ph !== 'break' || p.ready || !p.offer.includes(key)) return false;
    p.perks[key] = (p.perks[key] || 0) + 1; p.ready = true;
    if (key === 'medaille') this.pat = Math.min(100, this.pat + 30);
    this.fitAgents();
    this.ev({ e: 'perk', id, k: key });
    return true;
  }

  step(dt = DT) {
    this.t += dt;
    if (this.ph === 'over' || this.ph === 'wait') return;
    if (this.ph === 'intro') { this.pt -= dt; if (this.pt <= 0) this.title(); return; }
    if (this.ph === 'title') { this.pt -= dt; this.stepPlayers(dt); this.stepTruck(dt); this.stepAgents(dt); this.stepDogs(dt); this.collide(); if (this.pt <= 0) this.startWave(); return; }
    if (this.ph === 'break') {
      this.pt -= dt;
      const ps = [...this.players.values()];
      if (ps.length && ps.every((p) => p.ready) && this.pt > 1.6) this.pt = 1.6; // tout le monde a choisi : on y va
      if (this.pt <= 0) { for (const p of ps) if (!p.ready && p.offer.length) this.choose(p.id, p.offer[0]); this.title(); return; }
      this.stepPlayers(dt); this.stepTruck(dt); this.stepAgents(dt); this.stepDogs(dt); this.collide();
      return;
    }
    this.wt += dt;
    this.spawn(dt); this.stepPlayers(dt); this.stepTruck(dt); this.stepAgents(dt); this.stepCrowd(dt); this.stepBoss(dt); this.stepObj(dt);
    this.stepBales(dt); this.stepDogs(dt); this.stepShots(dt); this.stepGas(dt); this.collide(); this.judge(dt);
  }

  // ------------------------------------------------------------------ arrivées, par groupes : ça monte, ça retombe
  spawn(dt) {
    const m = missionOf(this.wave);
    if (!this.queue.length) {
      // un boss ou une escorte qui dure : des renforts, au compte-gouttes
      if (((this.boss && this.boss.st !== 'dead') || (this.obj && this.obj.k === 'vip' && !this.obj.done)) && this.crowd.length < 8 + 4 * this.players.size && (this.pulseT -= dt) <= 0) {
        this.pulseT = 7; for (let i = 0; i < 3 + this.players.size; i++) this.queue.push(this.rng.chance(0.25) ? CK.CAS : CK.PAC);
      }
      return;
    }
    if ((this.pulseT -= dt) > 0 || this.crowd.length > 110) return;
    this.pulseT = m.pulse * this.rng.range(0.85, 1.15);
    const n = Math.min(this.queue.length, Math.max(3, Math.round(this.total / 6)));
    const side = this.wave > 1 && this.rng.chance(0.35) ? (this.rng.chance(0.5) ? 1 : -1) : 0, cx = this.rng.range(-8, 8);
    for (let i = 0; i < n; i++) {
      const k = this.queue.shift();
      if (side && k !== CK.MAMIE && k !== CK.BRUTE) this.addCrowd(k, side * (MAP.W - 0.6), this.rng.range(-16, -9));
      else this.addCrowd(k, clamp(cx + this.rng.range(-5, 5), -12, 12), MAP.SPAWN + this.rng.range(-2, 4));
    }
  }
  addCrowd(k, x, z) {
    const r = this.rng, K = KINDS[k];
    const c = { id: this.nextId++, k, x: x ?? r.range(-12, 12), z: z ?? MAP.SPAWN, y: 0, vx: 0, vz: 0, vy: 0, air: 0, yaw: 0, st: CS.WALK, t: 0, hp: K.hp, r: K.r, m: K.m,
      tx: r.range(-11, 11), pat: r.range(16, 26), sp: r.range(K.sp[0], K.sp[1]), v: r.int(0, 31), knock: 0, cd: r.range(1.5, 3.5), mode: 0, mt: r.range(3, 6), ups: 0, by: null, thrown: false, soak: 0, gas: 0, loot: false, buff: 0, aimT: 0, gapT: 0 };
    if (k === CK.MAMIE) { c.x = clamp(c.x, -7, 7); c.tx = c.x; c.cd = 0; }
    this.crowd.push(c);
    return c;
  }

  // ------------------------------------------------------------------ points : une série sans trou multiplie tout
  points(p, n, x, z, label) {
    if (!p) return;
    p.combo++; p.comboT = COMBO_T; p.best = Math.max(p.best, p.combo);
    const got = n * comboMult(p.combo); p.score += got; this.score += got;
    if (label) this.ev({ e: 'pts', id: p.id, n: got, x, z, label });
  }
  anger(n, why, x, z) { this.pat = Math.max(0, this.pat - n); this.ev({ e: 'anger', n, why, x, z }); }

  // ------------------------------------------------------------------ chefs
  stepPlayers(dt) {
    for (const p of this.players.values()) {
      const inp = p.inp || {};
      for (const k of ['bashCd', 'dashCd', 'chargeCd', 'bashT', 'chargeT', 'inv', 'stun']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
      if (p.comboT > 0 && (p.comboT -= dt) <= 0) { if (p.combo >= 6) this.ev({ e: 'comboEnd', id: p.id, n: p.combo }); p.combo = 0; }
      const S = p.seen;
      if (!S.ok && p.inp) { for (const k of ['sc', 'dc', 'ec', 'gc', 'cc']) S[k] = inp[k] | 0; S.hold = !!inp.hold; S.form = inp.form; S.ok = true; } // compteurs déjà avancés : on part de là
      const edge = (k) => { const v = inp[k] | 0, hit = v > (S[k] | 0); S[k] = v; return hit; };
      const sc = edge('sc'), dc = edge('dc'), ec = edge('ec'), gc = edge('gc'), cc = edge('cc');
      if (Number.isInteger(inp.form) && inp.form !== S.form && inp.form >= 0 && inp.form < FORMS.length) { S.form = inp.form; p.form = inp.form; if (p.hold) this.freeze(p); this.ev({ e: 'order', id: p.id }); }
      if (typeof inp.hold === 'boolean' && inp.hold !== S.hold) { S.hold = inp.hold; p.hold = !p.hold; if (p.hold) this.freeze(p); else p.holdAt = null; this.ev({ e: 'order', id: p.id }); }
      if (Number.isFinite(inp.ay)) p.aim = inp.ay; else p.aim = null;
      if (this.truck.driver === p.id) { if (ec) this.leaveTruck(p); continue; }
      const mx = clamp(+inp.mx || 0, -1, 1), mz = clamp(+inp.mz || 0, -1, 1), l = Math.hypot(mx, mz);
      const want = p.aim ?? (l > 0.15 ? Math.atan2(mx, mz) : p.yaw);
      if (p.stun <= 0) p.yaw += angDiff(p.yaw, want) * Math.min(1, dt * 18);
      if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dx * DASH.v; p.vz = p.dz * DASH.v; this.plough(p); if (p.dashT <= 0) { p.vx *= 0.35; p.vz *= 0.35; if (p.dashN >= 5) { this.points(p, 100, p.x, p.z, 'STRIKE'); } } } else {
        const sp = p.stun > 0 ? 0 : (p.carry >= 0 ? CARRY_SPEED : SPEED) * (1 + 0.14 * (p.perks.rollers || 0)), k = Math.min(1, dt * (p.stun > 0 ? 5 : 14));
        p.vx += (mx * sp - p.vx) * k; p.vz += (mz * sp - p.vz) * k;
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (p.stun > 0 || this.ph !== 'wave' && this.ph !== 'title') continue;
      if (dc && p.dashCd <= 0) this.dash(p, l > 0.15 ? mx / l : Math.sin(p.yaw), l > 0.15 ? mz / l : Math.cos(p.yaw));
      if (p.carry >= 0) { if (sc || ec) this.throwHeld(p, inp.ad); continue; }
      if (sc && p.bashCd <= 0) this.bash(p);
      if (gc && p.gasN > 0) this.throwGas(p, inp.ad);
      if (cc && p.chargeCd <= 0) this.charge(p);
      if (ec) this.use(p);
    }
  }
  freeze(p) {
    const s = Math.sin(FACE), c = Math.cos(FACE);
    p.holdAt = formSlots(p.form, this.agents.filter((a) => a.owner === p.id).length).map(([l, f]) => [p.x + s * f + c * l, p.z + c * f - s * l, p.form === 2 ? FACE + Math.atan2(l, f) : FACE]);
  }

  // coup de bouclier : tout ce qui est devant recule ; ceux qui cherchent les ennuis encaissent
  bash(p) {
    const P = p.perks, reach = BASH.reach + 0.55 * (P.mousse || 0), half = BASH.half + 0.18 * (P.mousse || 0), force = 9 * (1 + 0.35 * (P.ressort || 0)), dmg = 1 + 0.5 * (P.gants || 0);
    p.bashCd = this.cd(p, BASH.cd); p.bashT = 0.22; p.bashN++;
    const sx = Math.sin(p.yaw), sz = Math.cos(p.yaw);
    p.vx += sx * 2.2; p.vz += sz * 2.2;
    let n = 0;
    for (const c of this.crowd) {
      if (c.st === CS.HELD || c.y > 1.2) continue;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
      if (d > reach + c.r || Math.abs(angDiff(p.yaw, Math.atan2(dx, dz))) > half + 0.35 / Math.max(0.5, d)) continue;
      n++;
      const f = force / Math.sqrt(c.m);
      this.push(c, (dx / (d || 1) * 0.4 + sx * 0.6) * f, (dz / (d || 1) * 0.4 + sz * 0.6) * f, 0.3);
      this.hurt(c, dmg, p, 'bash');
    }
    const b = this.boss;
    if (b && b.st !== 'dead' && b.y < 1.5 && dist(b, p) < reach + b.r && Math.abs(angDiff(p.yaw, Math.atan2(b.x - p.x, b.z - p.z))) < half + 0.5) { this.hurtBoss(dmg, p); n++; }
    for (const o of this.bales) if (dist(o, p) < reach + 0.8 && Math.abs(angDiff(p.yaw, Math.atan2(o.x - p.x, o.z - p.z))) < half + 0.4) { o.vx = sx * 15; o.vz = sz * 15; o.by = p.id; o.life = 5; n++; }
    this.ev({ e: 'bash', id: p.id, x: p.x + sx * 1.4, z: p.z + sz * 1.4, n });
    if (P.tarte && p.bashN % (P.tarte > 1 ? 2 : 3) === 0) this.shots.push({ id: this.nextId++, k: 1, x: p.x + sx, z: p.z + sz, y: 1.3, vx: sx * 17, vz: sz * 17, vy: 2.2, by: p.id });
  }
  // percée : on fonce, on renverse tout le monde, rien ne nous arrête
  dash(p, dx, dz) {
    p.dashT = DASH.t * (1 + 0.25 * (p.perks.rollers || 0)); p.dashCd = this.cd(p, DASH.cd); p.dx = dx; p.dz = dz; p.inv = p.dashT + 0.15; p.dashN = 0; p.dashHit = [];
    if (p.perks.banane) p.banT = 0;
    this.ev({ e: 'dash', id: p.id, x: p.x, z: p.z });
  }
  plough(p) {
    if (p.perks.banane && this.ph === 'wave' && (p.banT = (p.banT || 0) - DT) <= 0) { p.banT = 0.075; this.bananas.push({ id: this.nextId++, x: p.x - p.dx, z: p.z - p.dz, t: 14, by: p.id }); if (this.bananas.length > 24) this.bananas.shift(); }
    for (const c of this.crowd) {
      if (c.st === CS.HELD || p.dashHit.includes(c.id) || dist(c, p) > 1.15 + c.r) continue;
      p.dashHit.push(c.id);
      const side = Math.sign((c.x - p.x) * p.dz - (c.z - p.z) * p.dx) || 1;
      this.push(c, (p.dx * 8 + p.dz * side * 5) / Math.sqrt(c.m), (p.dz * 8 - p.dx * side * 5) / Math.sqrt(c.m), 0.5);
      p.dashN++;
      this.launch(c, 5.5 / Math.sqrt(c.m), 'dash');
      this.hurt(c, 1 + 0.5 * (p.perks.gants || 0), p, 'dash');
    }
    const b = this.boss;
    if (b && b.st !== 'dead' && b.y < 1.5 && !p.dashHit.includes(-1) && dist(b, p) < 1 + b.r) { p.dashHit.push(-1); this.hurtBoss(2.5, p); }
  }
  charge(p) {
    p.chargeCd = this.cd(p, CHARGE_CD); p.chargeT = 1;
    const sx = Math.sin(p.yaw), sz = Math.cos(p.yaw);
    for (const a of this.agents) if (a.owner === p.id && a.stun <= 0) { a.rush = 0.95; a.rx = sx; a.rz = sz; a.hits = []; }
    if (p.perks.sifflet) for (const c of this.crowd) if (c.st === CS.WALK && c.k !== CK.MAMIE && dist(c, p) < 6) { c.st = CS.DIZZY; c.t = 2.2; }
    this.ev({ e: 'charge', id: p.id, x: p.x, z: p.z });
  }

  // attraper quelqu'un d'assommé, sinon monter dans le camion
  use(p) {
    const reach = 2.1; let best = null, bd = reach;
    for (const c of this.crowd) {
      if (c.k === CK.MAMIE || c.y > 0.3 || !(c.st === CS.DOWN || (c.st === CS.DIZZY && c.k !== CK.BRUTE))) continue;
      const d = dist(c, p) - (KINDS[c.k].bad ? 0.6 : 0); // à choisir, on prend le casseur
      if (d < bd) { bd = d; best = c; }
    }
    if (best) { best.st = CS.HELD; best.t = 10; best.by = p.id; best.y = 0; best.vy = 0; best.thrown = false; p.carry = best.id; this.ev({ e: 'grab', id: p.id, cid: best.id, k: best.k }); return; }
    if (this.truck.driver == null && !p.bot && dist(p, this.truck) < 3.4) { this.truck.driver = p.id; this.ev({ e: 'board', id: p.id }); }
  }
  held(p) { return this.crowd.find((c) => c.id === p.carry); }
  release(p) { const c = this.held(p); p.carry = -1; if (c) { c.st = CS.DOWN; c.t = 1.2; } }
  throwHeld(p, ad) {
    const c = this.held(p); p.carry = -1; if (!c) return;
    const L = landing(p, p.aim ?? p.yaw, ad), d = Math.max(0.5, Math.hypot(L.x - p.x, L.z - p.z)), T = 0.42 + d / 21;
    Object.assign(c, { st: CS.DOWN, t: 9, x: p.x, z: p.z, y: 1.7, thrown: true, by: p.id, ox: p.x, oz: p.z, air: 0 });
    c.vx = (L.x - p.x) / T; c.vz = (L.z - p.z) / T; c.vy = G * T / 2 - 1.7 / T;
    p.bashT = 0.22; p.bashCd = 0.25;
    this.ev({ e: 'throw', id: p.id, cid: c.id, k: c.k });
  }
  throwGas(p, ad) {
    p.gasN--;
    const d = clamp(Number.isFinite(+ad) ? +ad : 7, 3, 11), yaw = p.aim ?? p.yaw;
    this.gas.push({ id: this.nextId++, x: clamp(p.x + Math.sin(yaw) * d, -MAP.W, MAP.W), z: p.z + Math.cos(yaw) * d, t: 6.5, r: 3.6, fly: 0.55, ox: p.x, oz: p.z, by: p.id });
    this.ev({ e: 'gasThrow', id: p.id });
  }
  stunChef(p, t, x, z) {
    if (p.inv > 0 || p.stun > 0 || this.truck.driver === p.id) return false;
    p.stun = t; p.inv = t + 1.1; p.dashT = 0; if (p.combo >= 6) this.ev({ e: 'comboEnd', id: p.id, n: p.combo }); p.combo = 0; p.comboT = 0;
    if (p.carry >= 0) this.release(p);
    const d = Math.hypot(p.x - x, p.z - z) || 1; p.vx = (p.x - x) / d * 7; p.vz = (p.z - z) / d * 7;
    this.ev({ e: 'chefDown', id: p.id, x: p.x, z: p.z });
    return true;
  }
  stunAgent(a, t, vx = 0, vz = 0) { if (a.stun > 0) return; a.stun = t; a.rush = 0; a.vx = vx; a.vz = vz; this.ev({ e: 'agentDown', x: a.x, z: a.z, owner: a.owner }); }

  // ------------------------------------------------------------------ encaisser, décoller, tomber
  push(c, vx, vz, t) { c.vx = vx; c.vz = vz; c.knock = Math.max(c.knock, t); }
  launch(c, vy, why) { if (c.y > 0.1 || c.st === CS.HELD || c.k === CK.MAMIE) return; c.y = 0.02; c.vy = vy; c.air = 0; if (vy > 3) this.ev({ e: 'fly', cid: c.id, x: c.x, z: c.z, k: c.k, why }); }
  ko(c, t, by) { if (c.st === CS.DOWN || c.st === CS.HELD) return; c.st = CS.DOWN; c.t = t; c.by = by ? by.id : null; if (KINDS[c.k].bad) this.ev({ e: 'down', x: c.x, z: c.z, cid: c.id, k: c.k, by: by ? by.id : null }); }
  hurt(c, dmg, p, why) {
    const K = KINDS[c.k];
    if (c.k === CK.MAMIE) {
      if (c.cd > 0) return; c.cd = 2.5;
      if (p) { p.bavures++; this.stats.bavures++; this.anger(7, 'mamie', c.x, c.z); p.inv = 0; this.stunChef(p, 1.4, c.x, c.z); }
      this.ev({ e: 'sac', x: c.x, z: c.z, cid: c.id });
      return;
    }
    if (c.loot) { c.loot = false; if (this.obj && this.obj.k === 'vol') { this.obj.stock = Math.min(this.obj.max, this.obj.stock + 1); this.points(p, 60, c.x, c.z, 'RÉCUPÉRÉ'); } }
    if (!K.hp) { // pacifiste : ça le décourage, ça ne le blesse pas
      c.pat -= why === 'dash' ? 7 : 4;
      if (why !== 'bash') this.ko(c, 1.7, p); else if (this.rng.chance(0.3)) this.launch(c, 3.4, why);
      if (c.st !== CS.DOWN || why !== 'bash') this.points(p, K.pts, c.x, c.z);
      return;
    }
    if (c.st === CS.DOWN) return;
    c.hp -= dmg * (c.st === CS.DIZZY ? 2 : 1);
    if (c.k === CK.BRUTE && c.st === CS.RUSH && why !== 'stone') c.vx *= 0.4;
    this.ev({ e: 'hit', x: c.x, z: c.z, cid: c.id, k: c.k, by: p ? p.id : null, why });
    if (c.hp <= 0) {
      this.launch(c, c.k === CK.BRUTE ? 4 : 6, why); this.ko(c, 7, p);
      if (p) { p.kos++; this.points(p, K.pts, c.x, c.z, 'K.O.'); }
      if (c.k === CK.MEGA) { // plus de meneur : les autres perdent la foi
        for (const o of this.crowd) if (o.k === CK.PAC && o.st === CS.WALK && dist(o, c) < 8) { o.st = CS.LEAVE; o.t = 0; }
        this.ev({ e: 'megaOut', x: c.x, z: c.z });
      }
    }
  }
  // quelqu'un retombe : dans le fourgon, sur les autres, ou sur le nez
  land(c) {
    const p = this.players.get(c.by), K = KINDS[c.k], air = c.air, thrown = c.thrown;
    c.y = 0; c.vy = 0; c.air = 0; c.thrown = false; c.vx *= 0.3; c.vz *= 0.3;
    if ((thrown || c.st === CS.DOWN) && Math.hypot(c.x - VAN.x, c.z - VAN.z) < (thrown ? VAN.basket : 1.6)) {
      if (K.bad) { this.arrest(c, p, thrown ? Math.hypot(c.ox - VAN.x, c.oz - VAN.z) : 0); return true; }
      if (thrown) { // un pacifiste au fourgon : le préfet reçoit la facture
        if (p) p.bavures++; this.stats.bavures++; this.anger(8, 'arrestation', VAN.x, VAN.z);
        c.st = CS.LEAVE; c.t = 0; c.x = VAN.x + 3; return false;
      }
    }
    if (thrown) {
      const r = 2.1 + 0.7 * (p ? p.perks.bras || 0 : 0); let n = 0;
      for (const o of this.crowd) if (o !== c && o.st !== CS.HELD && o.y < 1 && dist(o, c) < r + o.r) { const d = dist(o, c) || 1; this.push(o, (o.x - c.x) / d * 7, (o.z - c.z) / d * 7, 0.4); this.launch(o, 5, 'bowling'); this.hurt(o, 2, p, 'bowling'); n++; }
      if (this.boss && this.boss.st !== 'dead' && dist(this.boss, c) < r + this.boss.r) { this.hurtBoss(6, p); n++; }
      if (n >= 4 && p) this.points(p, 80, c.x, c.z, 'STRIKE');
      c.t = K.bad ? 4 : 1.8;
      this.ev({ e: 'impact', x: c.x, z: c.z, n });
    } else if (air > 0.3) this.ev({ e: 'plop', x: c.x, z: c.z });
    return false;
  }
  arrest(c, p, d) {
    c.gone = true; this.stats.arrests++; if (p) p.arrests++;
    const far = d > 9;
    if (d > 0) { this.stats.baskets++; if (far) this.stats.far++; }
    this.pat = Math.min(100, this.pat + (far ? 3 : 2));
    this.points(p, (c.k === CK.BRUTE ? 200 : 100) + (far ? 150 : 0), VAN.x, VAN.z, far ? 'PANIER À TROIS POINTS' : d > 0 ? 'AU FOURGON' : 'TOUT SEUL !');
    this.ev({ e: 'arrest', id: p ? p.id : null, k: c.k, far });
  }

  // ------------------------------------------------------------------ camion à eau
  leaveTruck(p) {
    const T = this.truck; T.driver = null; T.spray = 0;
    p.x = clamp(T.x - Math.cos(T.yaw) * 2.6, -MAP.W + 1, MAP.W - 1); p.z = T.z + Math.sin(T.yaw) * 2.6; if (dist(p, T) < 2.4) p.x = T.x - Math.sign(T.x || 1) * 2.6; p.vx = p.vz = 0;
    this.ev({ e: 'unboard', id: p.id });
  }
  stepTruck(dt) {
    const T = this.truck, p = T.driver == null ? null : this.players.get(T.driver);
    if (!p) { T.driver = null; T.v *= 0.9; T.spray = 0; T.water = Math.min(TRUCK.cap, T.water + dt * 9); return; }
    const inp = p.inp || {}, mx = clamp(+inp.mx || 0, -1, 1), mz = clamp(+inp.mz || 0, -1, 1), m = Math.min(1, Math.hypot(mx, mz));
    let target = 0;
    if (m > 0.2) { // on montre une direction, il braque vers elle (en marche arrière si elle est dans son dos)
      const want = Math.atan2(mx, mz), d = angDiff(T.yaw, want);
      if (Math.abs(d) < 2.1) { T.yaw += clamp(d * 3, -1.9, 1.9) * dt; target = TRUCK.speed * m * Math.max(0.35, Math.cos(d)); }
      else { T.yaw += clamp(angDiff(T.yaw + Math.PI, want) * 3, -1.5, 1.5) * dt; target = -TRUCK.speed * 0.6 * m; }
    }
    T.v += (target - T.v) * Math.min(1, dt * 3);
    T.x = clamp(T.x + Math.sin(T.yaw) * T.v * dt, -MAP.W + 1.5, MAP.W - 1.5); T.z = clamp(T.z + Math.cos(T.yaw) * T.v * dt, -20, MAP.SOUTH - 3);
    for (const q of this.obs) { const dx = T.x - q.x, dz = T.z - q.z, d = Math.hypot(dx, dz), rr = q.r + TRUCK.r; if (d < rr && d > 1e-3) { T.x = q.x + dx / d * rr; T.z = q.z + dz / d * rr; } }
    { const dx = T.x - VAN.x, dz = T.z - VAN.z, d = Math.hypot(dx, dz), rr = VAN.r + TRUCK.r; if (d < rr && d > 1e-3) { T.x = VAN.x + dx / d * rr; T.z = VAN.z + dz / d * rr; } }
    p.x = T.x; p.z = T.z; p.vx = p.vz = 0; T.aim = p.aim ?? (m > 0.2 ? Math.atan2(mx, mz) : T.aim); p.yaw = T.aim;
    if (Math.abs(T.v) > 2.5) for (const c of this.crowd) if (c.k !== CK.MAMIE && c.st !== CS.HELD && c.y < 0.5 && dist(c, T) < TRUCK.r + c.r + 0.25) { const d = dist(c, T) || 1; this.push(c, (c.x - T.x) / d * 7, (c.z - T.z) / d * 7, 0.4); this.launch(c, 4.5, 'truck'); }
    T.spray = inp.fire && T.water > 1 && this.ph === 'wave' ? 1 : 0;
    if (!T.spray) { T.water = Math.min(TRUCK.cap, T.water + dt * 9); return; }
    T.water = Math.max(0, T.water - dt * 17);
    const ax = Math.sin(T.aim), az = Math.cos(T.aim);
    for (const c of this.crowd) {
      if (c.st === CS.HELD || c.k === CK.MAMIE) continue;
      const dx = c.x - T.x, dz = c.z - T.z, d = Math.hypot(dx, dz);
      if (d > TRUCK.range || d < 0.5 || Math.abs(angDiff(T.aim, Math.atan2(dx, dz))) > TRUCK.cone * 0.6 + 0.7 / d) continue;
      const k = 62 * (1 - d / (TRUCK.range * 1.5)) / Math.sqrt(c.m);
      c.vx += ax * k * dt; c.vz += az * k * dt; c.knock = Math.max(c.knock, 0.15); c.soak = 1.5; c.pat -= dt * 7;
      if (c.st === CS.RUSH) { c.st = CS.DIZZY; c.t = 2; }
      if (c.y <= 0 && this.rng.next() < dt * 1.4) { this.launch(c, 4.4, 'water'); this.points(p, 4, c.x, c.z); }
      if (KINDS[c.k].hp && c.st !== CS.DOWN) { c.wet = (c.wet || 0) + dt; if (c.wet > 0.7) { c.wet = 0; this.hurt(c, 1, p, 'water'); } }
    }
    const b = this.boss;
    if (b && b.st !== 'dead' && dist(b, T) < TRUCK.range + b.r && Math.abs(angDiff(T.aim, Math.atan2(b.x - T.x, b.z - T.z))) < 0.3) { b.wet = (b.wet || 0) + dt; if (b.wet > 0.4) { b.wet = 0; this.hurtBoss(1.4, p); } }
  }

  // ------------------------------------------------------------------ agents : ils suivent, tiennent, repoussent d'eux-mêmes
  stepAgents(dt) {
    const idx = new Map(), slots = new Map();
    for (const a of this.agents) {
      const p = this.players.get(a.owner); if (!p) continue;
      const i = idx.get(a.owner) || 0; idx.set(a.owner, i + 1);
      if (a.hit > 0) a.hit -= dt;
      if (a.stun > 0) { a.stun -= dt; a.vx *= 0.9; a.vz *= 0.9; a.x += a.vx * dt; a.z += a.vz * dt; continue; }
      if (a.rush > 0) {
        a.rush -= dt; a.vx = a.rx * 10; a.vz = a.rz * 10; a.x += a.vx * dt; a.z += a.vz * dt; a.yaw += angDiff(a.yaw, Math.atan2(a.rx, a.rz)) * Math.min(1, dt * 14);
        for (const c of this.crowd) if (c.st !== CS.HELD && c.k !== CK.MAMIE && !a.hits.includes(c.id) && dist(c, a) < 1.1 + c.r) { a.hits.push(c.id); this.push(c, (a.rx * 9 + (c.x - a.x) * 2) / Math.sqrt(c.m), (a.rz * 9 + (c.z - a.z) * 2) / Math.sqrt(c.m), 0.45); this.launch(c, 5 / Math.sqrt(c.m), 'charge'); this.hurt(c, 1, p, 'charge'); }
        if (this.boss && this.boss.st !== 'dead' && this.boss.y < 1.5 && !a.hits.includes(-1) && dist(this.boss, a) < 1 + this.boss.r) { a.hits.push(-1); this.hurtBoss(1, p); }
        if (a.rush <= 0 && p.hold) this.freeze(p);
        continue;
      }
      let tx, tz, ty;
      if (p.hold && p.holdAt && p.holdAt[i]) [tx, tz, ty] = p.holdAt[i];
      else {
        let sl = slots.get(p.id); if (!sl) slots.set(p.id, sl = formSlots(p.form, this.agents.reduce((n, o) => n + (o.owner === p.id), 0)));
        const [l, f] = sl[i], inT = this.truck.driver === p.id, yaw = inT ? this.truck.yaw : FACE, s = Math.sin(yaw), c = Math.cos(yaw), ff = f - (inT ? 5 : 0);
        tx = p.x + s * ff + c * l; tz = p.z + c * ff - s * l; ty = p.form === 2 && !inT ? yaw + Math.atan2(l, f) : yaw;
      }
      const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), sp = Math.min(7.5, d * 5), k = Math.min(1, dt * 10);
      a.vx += ((d > 0.04 ? dx / d * sp : 0) - a.vx) * k; a.vz += ((d > 0.04 ? dz / d * sp : 0) - a.vz) * k;
      a.x += a.vx * dt; a.z += a.vz * dt;
      // un petit coup de bouclier à qui s'approche trop
      let face = d > 1.4 ? Math.atan2(dx, dz) : ty;
      if ((a.cd -= dt) <= 0 && this.ph === 'wave') {
        let best = null, bd = 1.65;
        for (const c of this.crowd) if ((c.st === CS.WALK || c.st === CS.DIZZY) && c.k !== CK.MAMIE && c.y <= 0) { const q = dist(c, a) - c.r; if (q < bd) { bd = q; best = c; } }
        if (best) {
          a.cd = this.rng.range(1.1, 1.8); a.hit = 0.25; const q = dist(best, a) || 1; a.yaw = Math.atan2(best.x - a.x, best.z - a.z);
          this.push(best, (best.x - a.x) / q * 6 / Math.sqrt(best.m), (best.z - a.z) / q * 6 / Math.sqrt(best.m), 0.28); best.pat -= 2.5;
          if (KINDS[best.k].hp && best.st === CS.WALK) { best.hp -= 0.34; if (best.hp <= 0) { this.launch(best, 5, 'agent'); this.ko(best, 7, p); } }
          this.ev({ e: 'tap', x: best.x, z: best.z });
        } else a.cd = 0.12;
      }
      if (a.hit <= 0) a.yaw += angDiff(a.yaw, face) * Math.min(1, dt * 9);
    }
  }
  stepDogs(dt) {
    for (const d of this.dogs) {
      const p = this.players.get(d.owner); if (!p) continue;
      let c = d.tg >= 0 ? this.crowd.find((o) => o.id === d.tg) : null;
      if (!c || (c.st !== CS.DOWN && !d.got) || (d.got && c.by !== 'd' + d.id)) { d.tg = -1; d.got = false; c = null; }
      if (!c && this.ph === 'wave') { let bd = 22; for (const o of this.crowd) if (o.st === CS.DOWN && !o.thrown && KINDS[o.k].bad && o.y <= 0 && !this.dogs.some((e) => e !== d && e.tg === o.id)) { const q = dist(o, d); if (q < bd) { bd = q; c = o; } } if (c) d.tg = c.id; }
      const T = d.got ? VAN : c || { x: p.x + 1.6, z: p.z + 1.2 }, q = dist(T, d), sp = d.got ? 5.5 : c ? 9 : Math.min(7, q * 3);
      if (q > (c ? 0.3 : 0.6)) { d.yaw += angDiff(d.yaw, Math.atan2(T.x - d.x, T.z - d.z)) * Math.min(1, dt * 12); d.x += (T.x - d.x) / q * sp * dt; d.z += (T.z - d.z) / q * sp * dt; }
      if (c && !d.got && q < 0.9) { d.got = true; c.st = CS.HELD; c.by = 'd' + d.id; this.ev({ e: 'woof', x: d.x, z: d.z }); }
      if (c && d.got) { c.x = d.x - Math.sin(d.yaw) * 0.9; c.z = d.z - Math.cos(d.yaw) * 0.9; c.yaw = d.yaw; if (q < VAN.r + 0.7) { d.got = false; d.tg = -1; this.arrest(c, p, 0); } }
    }
    if (this.dogs.length) this.crowd = this.crowd.filter((c) => !c.gone);
  }

  // ------------------------------------------------------------------ foule
  nearestPolice(x, z, chefsOnly) {
    let best = null, bd = 1e9;
    if (!chefsOnly) for (const a of this.agents) { if (a.stun > 0) continue; const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; best = a; } }
    for (const p of this.players.values()) { if (this.truck.driver === p.id) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
    return best ? { o: best, d: Math.sqrt(bd) } : null;
  }
  // l'endroit le moins gardé de la ligne
  gapX(x0) {
    let bx = 0, bd = -1e9;
    for (let x = -12; x <= 12; x += 1.5) {
      let d = 9;
      for (const a of this.agents) if (a.stun <= 0) d = Math.min(d, Math.abs(a.x - x));
      for (const p of this.players.values()) d = Math.min(d, Math.abs(p.x - x));
      d += this.rng.next() * 1.5 - Math.abs(x - x0) * 0.12;
      if (d > bd) { bd = d; bx = x; }
    }
    return bx;
  }
  buildNear() {
    const g = this.near = new Map();
    const add = (o, pol) => { const k = Math.floor(o.x / 1.5) * 4096 + Math.floor(o.z / 1.5); let l = g.get(k); if (!l) g.set(k, l = []); l.push(o, pol); };
    for (const a of this.agents) if (a.stun <= 0) add(a, true);
    for (const p of this.players.values()) if (p.stun <= 0 && this.truck.driver !== p.id) add(p, true);
    for (const c of this.crowd) if (c.st !== CS.HELD && c.st !== CS.DOWN) add(c, false);
  }
  ahead(c, dx, dz) {
    const cx = Math.floor(c.x / 1.5), cz = Math.floor(c.z / 1.5); let slow = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = this.near.get((cx + i) * 4096 + cz + j); if (!l) continue;
      for (let n = 0; n < l.length; n += 2) {
        const o = l[n], pol = l[n + 1]; if (o === c) continue;
        const ox = o.x - c.x, oz = o.z - c.z, d = Math.hypot(ox, oz);
        if (d > (pol ? 1.4 : 1) || d < 1e-4 || (ox * dx + oz * dz) / d < 0.55) continue;
        if (pol) return 'pol';
        const v = Math.hypot(o.vx, o.vz); if (slow === null || v < slow) slow = v;
      }
    }
    return slow;
  }
  stepCrowd(dt) {
    this.buildNear();
    const megas = this.crowd.filter((c) => c.k === CK.MEGA && c.st === CS.WALK);
    const vip = this.obj && this.obj.k === 'vip' ? this.obj : null, crew = this.crowd.some((c) => c.k === CK.PAC && c.st === CS.WALK);
    for (const c of this.crowd) {
      if (c.gone) continue;
      if (c.knock > 0) c.knock -= dt; if (c.soak > 0) c.soak -= dt; if (c.gas > 0) c.gas -= dt; if (c.cd > 0) c.cd -= dt;
      if (c.st === CS.HELD) {
        const p = this.players.get(c.by);
        if (p && p.carry === c.id) { c.x = p.x; c.z = p.z; c.yaw = p.yaw; c.vx = c.vz = 0; if ((c.t -= dt) <= 0) { p.carry = -1; c.st = CS.WALK; c.hp = 1; c.z -= 0.8; this.ev({ e: 'escape', id: p.id, cid: c.id }); } } // il gigote : pas plus de 10 s dans les bras
         else if (typeof c.by !== 'string') { c.st = CS.DOWN; c.t = 1; }
        continue;
      }
      if (c.y > 0) {
        c.vy -= G * dt; c.y += c.vy * dt; c.air += dt; c.x += c.vx * dt; c.z += c.vz * dt;
        if (c.y <= 0) this.land(c);
        continue;
      }
      if (c.st === CS.DOWN) {
        c.t -= dt; c.vx *= 0.88; c.vz *= 0.88; c.x += c.vx * dt; c.z += c.vz * dt;
        if (c.t <= 0) {
          c.ups++;
          if (KINDS[c.k].bad && c.ups < 3) { c.st = CS.WALK; c.hp = Math.max(1, Math.ceil(KINDS[c.k].hp / 2)); this.ev({ e: 'up', cid: c.id, x: c.x, z: c.z }); }
          else c.st = c.k === CK.PAC && c.pat > 0 ? CS.WALK : CS.LEAVE;
          c.t = 0;
        }
        continue;
      }
      let tx = 0, tz = 0, sp = c.sp; // direction voulue et vitesse
      const go = (x, z) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; tx = dx / d; tz = dz / d; return d; };
      c.buff = c.k !== CK.MEGA && megas.some((m) => dist(m, c) < 6) ? 1 : 0;
      if (c.buff) sp *= 1.3;
      if (c.st === CS.DIZZY) { c.t -= dt; sp = 0; if (c.t <= 0) c.st = CS.WALK; }
      else if (c.gas > 0 && c.k !== CK.MAMIE) { tz = -1; tx = Math.sin(c.id) * 0.5; sp = 3; c.pat -= dt * 5; if (c.st !== CS.LEAVE) c.st = CS.WALK; }
      else if (c.st === CS.LEAVE) { go(Math.sign(c.x || 1) * (MAP.W + 3), c.z - 2); sp = 3; c.t += dt; if (Math.abs(c.x) > MAP.W - 0.5 || c.t > 12) { c.gone = true; this.stats.home++; this.ev({ e: 'home', x: c.x, z: c.z }); } }
      else if (c.k === CK.PAC) {
        c.pat -= dt * (c.z > -14 ? 1 : 0.5);
        if (c.pat <= 0) { c.st = CS.LEAVE; c.t = 0; continue; }
        if (vip) { if (go(vip.x + (c.v / 31 - 0.5) * 3, vip.z - 1.5) < 1.7) sp = 0.2; }
        else {
          if ((c.aimT -= dt) <= 0) { c.aimT = this.rng.range(2, 4); const np = this.nearestPolice(c.x, c.z, true); c.tx = np && c.z < MAP.LINE_Z ? clamp(np.o.x + (c.v / 31 - 0.5) * 9, -12, 12) : c.x; }
          go(c.tx, Math.max(MAP.GATE_Z + 4, c.z + 5));
        }
        const bl = this.ahead(c, tx, tz); // devant les boucliers on pousse, derrière quelqu'un on attend
        if (bl === 'pol') sp = 0.7; else if (bl !== null && bl < sp) sp = Math.max(0.3, bl);
      } else if (c.k === CK.MAMIE) { go(c.x * 0.6, MAP.GATE_Z + 4); if (c.cd > 1.5) sp = 0; }
      else if (c.k === CK.TROT) { if ((c.gapT -= dt) <= 0) { c.gapT = 0.8; c.tx = this.gapX(c.x); } go(c.tx + Math.sin(this.t * 3 + c.id) * 2.5, Math.max(MAP.GATE_Z + 3, c.z + 4)); }
      else if (c.k === CK.VOL && this.obj && this.obj.k === 'vol') {
        if (c.loot) { go(c.tx, MAP.NORTH - 4); sp = c.sp * 0.92; if (c.z < MAP.SPAWN + 1) { c.gone = true; this.anger(5, 'vol', c.x, c.z); } }
        else if (c.st === CS.STEAL) { sp = 0; c.t -= dt; if (c.t <= 0) { c.st = CS.WALK; if (this.obj.stock > 0) { this.obj.stock--; c.loot = true; c.tx = this.rng.range(-8, 8); this.ev({ e: 'vole', x: c.x, z: c.z }); } else c.st = CS.LEAVE; } }
        else if (go(this.obj.x - 2, this.obj.z + ((c.id % 5) - 2) * 0.7) < 0.7) { c.st = CS.STEAL; c.t = 0.9; }
      } else if (c.k === CK.BRUTE) {
        if (c.st === CS.TELL) { sp = 0; c.t -= dt; c.yaw += angDiff(c.yaw, Math.atan2(c.tx - c.x, c.tz - c.z)) * Math.min(1, dt * 10); if (c.t <= 0) { c.st = CS.RUSH; c.t = 1.25; const d = Math.hypot(c.tx - c.x, c.tz - c.z) || 1; c.rx = (c.tx - c.x) / d; c.rz = (c.tz - c.z) / d; c.hits = []; } }
        else if (c.st === CS.RUSH) {
          c.t -= dt; tx = c.rx; tz = c.rz; sp = 11; c.vx = tx * sp; c.vz = tz * sp;
          for (const a of this.agents) if (a.stun <= 0 && dist(a, c) < 1.1) { this.stunAgent(a, 2.4, c.rx * 9, c.rz * 9); c.t -= 0.12; }
          for (const p of this.players.values()) if (dist(p, c) < 1.15) { if (p.bashT > 0 && Math.abs(angDiff(p.yaw, Math.atan2(c.x - p.x, c.z - p.z))) < 0.9) { c.t = 0; this.points(p, 60, c.x, c.z, 'CONTRE !'); this.hurt(c, 3, p, 'parry'); } else this.stunChef(p, 1.3, c.x, c.z); }
          for (const o of this.crowd) if (o !== c && o.y <= 0 && o.st !== CS.HELD && !c.hits.includes(o.id) && dist(o, c) < 1.1) { c.hits.push(o.id); this.push(o, c.rx * 6, c.rz * 6, 0.4); this.launch(o, 5, 'brute'); if (o.k === CK.PAC) this.ko(o, 1.6); }
          if (c.t <= 0 || Math.abs(c.x) > MAP.W - 1) { if (c.st === CS.RUSH) { c.st = CS.DIZZY; c.t = 2.6; c.cd = 3.5; this.ev({ e: 'dizzy', cid: c.id, x: c.x, z: c.z }); } }
        } else {
          const np = this.nearestPolice(c.x, c.z);
          if (np && np.d < 11 && c.cd <= 0 && c.z > -17) { c.st = CS.TELL; c.t = 0.95; c.tx = np.o.x; c.tz = np.o.z; this.ev({ e: 'tell', cid: c.id, x: c.x, z: c.z }); }
          else go(np ? np.o.x : c.tx, MAP.GATE_Z + 4);
        }
      } else if (c.k === CK.MEGA && crew) { const np = this.nearestPolice(c.x, c.z); if (np) { const d = go(np.o.x, np.o.z); if (d < 9) { tx *= -0.7; tz *= -0.7; } else if (d < 11) { [tx, tz] = [-tz * 0.4, tx * 0.4]; } } }
      else { // casseur : il canarde de loin, puis tente la percée
        if ((c.mt -= dt) <= 0) { c.mode ^= 1; c.mt = c.mode ? this.rng.range(4, 6) : this.rng.range(4, 7); c.gapT = 0; }
        const np = this.nearestPolice(c.x, c.z);
        if (!c.mode && np && c.z > MAP.SPAWN + 6) {
          const d = go(np.o.x, np.o.z), rad = clamp((d - 7.5) * 0.6, -1, 1), s = c.v % 2 ? 1 : -1;
          [tx, tz] = [tx * rad - tz * 0.4 * s, tz * rad + tx * 0.4 * s];
          if (c.cd <= 0 && d < 12) { c.cd = this.rng.range(2.6, 4.4) * (c.buff ? 0.6 : 1); this.stone(c, np.o); }
        } else { if ((c.gapT -= dt) <= 0) { c.gapT = 1.2; c.tx = this.gapX(c.x); } go(c.tx, Math.max(MAP.GATE_Z + 4, c.z + 4)); sp *= 1.15; }
      }
      if (sp > 0 && c.st !== CS.RUSH) for (const q of this.obs) { // contourner le décor
        const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); if (d > q.r + 2.2 || dx * tx + dz * tz < 0) continue;
        const s = Math.abs(dx * tz - dz * tx) < 0.15 ? (c.id % 2 ? 1 : -1) : -Math.sign(dx * tz - dz * tx), w = 1.5 * (1 - (d - q.r) / 2.2), hx = tx; tx += tz * s * w; tz -= hx * s * w;
      }
      const l = Math.hypot(tx, tz); if (l > 1) { tx /= l; tz /= l; }
      const k = Math.min(1, dt * (c.knock > 0 ? 1.6 : 6));
      c.vx += (tx * sp - c.vx) * k; c.vz += (tz * sp - c.vz) * k; c.x += c.vx * dt; c.z += c.vz * dt;
      if (c.st !== CS.TELL && c.knock <= 0 && Math.hypot(c.vx, c.vz) > 0.4) c.yaw += angDiff(c.yaw, Math.atan2(c.vx, c.vz)) * Math.min(1, dt * 9);
      for (const b of this.bananas) if (b.t > 0 && c.k !== CK.MAMIE && Math.hypot(b.x - c.x, b.z - c.z) < 0.6) { b.t = 0; const p = this.players.get(b.by); this.push(c, c.vx * 2.2, c.vz * 2.2, 0.4); this.launch(c, 5.5, 'banane'); this.hurt(c, 1, p, 'banane'); break; }
    }
    this.crowd = this.crowd.filter((c) => !c.gone);
    for (const b of this.bananas) b.t -= dt; this.bananas = this.bananas.filter((b) => b.t > 0);
    if ((this.chantT -= dt) <= 0) { this.chantT = this.rng.range(4.5, 8); const f = this.crowd.filter((c) => c.st === CS.WALK && (c.k === CK.PAC || c.k === CK.MEGA) && c.z > -16); if (f.length > 2) { const c = f.find((o) => o.k === CK.MEGA) || this.rng.pick(f); this.ev({ e: 'chant', cid: c.id, s: this.rng.int(0, 999), n: f.length, x: c.x, z: c.z }); } }
    if ((this.tauntT -= dt) <= 0) { this.tauntT = this.rng.range(6, 10); const f = this.crowd.filter((c) => c.st === CS.WALK && c.k !== CK.PAC && c.z > -16); if (f.length) { const c = this.rng.pick(f); this.ev({ e: 'taunt', cid: c.id, k: c.k, s: this.rng.int(0, 999), x: c.x, z: c.z }); } }
  }
  stone(c, o) {
    const tx = o.x + (o.vx || 0) * 0.4, tz = o.z + (o.vz || 0) * 0.4, d = Math.hypot(tx - c.x, tz - c.z), T = 0.4 + d / 13;
    this.shots.push({ id: this.nextId++, k: 0, x: c.x, z: c.z, y: 1.6, vx: (tx - c.x) / T, vz: (tz - c.z) / T, vy: 9.8 * T / 2 - 1.1 / T, by: c.id });
    this.ev({ e: 'stone', cid: c.id, x: c.x, z: c.z });
  }

  // projectiles : 0 caillou, 1 tarte à la crème, 2 caillou renvoyé
  stepShots(dt) {
    const keep = [];
    for (const s of this.shots) {
      s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; s.vy -= (s.k === 1 ? 5 : 9.8) * dt;
      let done = false;
      if (s.k === 0) {
        if (s.y < 2) {
          const inc = Math.atan2(-s.vx, -s.vz);
          for (const p of this.players.values()) if (!done && this.truck.driver !== p.id && Math.hypot(p.x - s.x, p.z - s.z) < 0.65) {
            if (p.stun > 0) continue; done = true;
            const open = Math.abs(angDiff(p.yaw, inc)) < 0.75 && p.carry < 0;
            if (p.inv > 0 || open) { this.ev({ e: 'block', x: s.x, z: s.z }); if (p.perks.ressort) { s.k = 2; s.vx *= -1.4; s.vz *= -1.4; s.vy = 2.5; s.by = p.id; done = false; } } else this.stunChef(p, 1, s.x - s.vx, s.z - s.vz);
          }
          if (!done && s.k === 0) for (const a of this.agents) if (a.stun <= 0 && Math.hypot(a.x - s.x, a.z - s.z) < 0.65) { done = true; if (Math.abs(angDiff(a.yaw, inc)) < 0.95) this.ev({ e: 'block', x: s.x, z: s.z }); else this.stunAgent(a, 2, s.vx * 0.2, s.vz * 0.2); break; }
        }
      } else {
        const p = this.players.get(s.by);
        for (const c of this.crowd) if (c.k !== CK.MAMIE && c.st !== CS.HELD && c.st !== CS.DOWN && Math.hypot(c.x - s.x, c.z - s.z) < 0.75 && s.y < c.y + 2.2) { this.push(c, s.vx * 0.4, s.vz * 0.4, 0.4); if (s.k === 1) this.launch(c, 4, 'tarte'); this.hurt(c, 1.5, p, 'tarte'); if (s.k === 1) this.ev({ e: 'splat', x: c.x, z: c.z }); done = true; break; }
        if (!done && this.boss && this.boss.st !== 'dead' && dist(this.boss, s) < this.boss.r) { this.hurtBoss(1.5, p); if (s.k === 1) this.ev({ e: 'splat', x: s.x, z: s.z }); done = true; }
      }
      if (done) continue;
      if (s.y <= 0 || Math.abs(s.x) > MAP.W + 4) { this.ev({ e: s.k === 1 ? 'splat' : 'land', x: s.x, z: s.z }); continue; }
      keep.push(s);
    }
    this.shots = keep;
  }
  stepGas(dt) {
    for (const g of this.gas) {
      if (g.fly > 0) { g.fly -= dt; if (g.fly <= 0) this.ev({ e: 'gasPop', x: g.x, z: g.z }); continue; }
      g.t -= dt;
      for (const c of this.crowd) if (c.st !== CS.HELD && c.st !== CS.DOWN && Math.hypot(c.x - g.x, c.z - g.z) < g.r) c.gas = 1.4;
    }
    this.gas = this.gas.filter((g) => g.t > 0);
  }
  // bottes de foin : un coup de bouclier et elles roulent sur tout le monde
  stepBales(dt) {
    for (const o of this.bales) {
      const v = Math.hypot(o.vx, o.vz); o.x += o.vx * dt; o.z += o.vz * dt; o.vx *= 1 - 0.35 * dt; o.vz *= 1 - 0.35 * dt; o.roll += v * dt / 0.8; if (v < 0.4) { o.vx = o.vz = 0; } o.life -= dt;
      if (Math.abs(o.x) > MAP.W - 0.8) { o.vx *= -0.7; o.x = clamp(o.x, -MAP.W + 0.8, MAP.W - 0.8); }
      if (v < 3) continue;
      const p = this.players.get(o.by);
      for (const c of this.crowd) if (c.k !== CK.MAMIE && c.st !== CS.HELD && c.y < 0.3 && dist(c, o) < 1 + c.r) { this.push(c, o.vx * 0.7, o.vz * 0.7, 0.4); this.launch(c, 6, 'foin'); this.hurt(c, 2, p, 'foin'); }
      const b = this.boss; if (b && b.st !== 'dead' && dist(b, o) < b.r + 0.8) { this.hurtBoss(6, p); o.life = 0; this.ev({ e: 'impact', x: o.x, z: o.z, n: 1 }); }
    }
    this.bales = this.bales.filter((o) => o.life > 0 && o.z > MAP.NORTH - 2 && o.z < MAP.SOUTH + 1);
  }

  // ------------------------------------------------------------------ boss
  hurtBoss(dmg, p) {
    const b = this.boss; if (!b || b.st === 'dead' || b.st === 'enter') return;
    const weak = b.st === 'stuck'; b.hp -= dmg * (weak ? 2 : 1); b.hit = 0.15;
    if (p) this.points(p, Math.round(6 * dmg));
    this.ev({ e: 'bossHit', x: b.x, z: b.z, n: dmg, weak, by: p ? p.id : null });
    if (b.hp <= 0) {
      b.hp = 0; b.st = 'dead'; b.t = 3; this.queue = [];
      for (const q of this.players.values()) this.points(q, 500, b.x, b.z, 'BOSS VAINCU');
      for (const c of this.crowd) if (c.st !== CS.HELD && c.k !== CK.MAMIE) { if (KINDS[c.k].bad) { this.launch(c, 6, 'boss'); this.ko(c, 7); } else { c.st = CS.LEAVE; c.t = 0; } }
      this.ev({ e: 'bossDown', k: b.k, x: b.x, z: b.z });
    }
  }
  // onde de choc : renverse la foule, les agents, et les chefs qui ne la parent pas
  shock(x, z, r, by) {
    for (const c of this.crowd) if (c.st !== CS.HELD && c.k !== CK.MAMIE && c.y <= 0 && Math.hypot(c.x - x, c.z - z) < r) { const d = Math.hypot(c.x - x, c.z - z) || 1; this.push(c, (c.x - x) / d * 7, (c.z - z) / d * 7, 0.4); this.launch(c, 6, by); this.ko(c, 1.8); }
    for (const a of this.agents) if (Math.hypot(a.x - x, a.z - z) < r) { const d = Math.hypot(a.x - x, a.z - z) || 1; this.stunAgent(a, 2.2, (a.x - x) / d * 8, (a.z - z) / d * 8); }
    for (const p of this.players.values()) if (Math.hypot(p.x - x, p.z - z) < r) this.stunChef(p, 1.3, x, z);
  }
  stepBoss(dt) {
    const b = this.boss; if (!b) return;
    b.t -= dt; if (b.hit > 0) b.hit -= dt;
    const target = () => { const np = this.nearestPolice(b.x, b.z, true); return np ? np.o : { x: 0, z: 5 }; };
    if (b.st === 'dead') { if (b.t <= 0) this.boss = { ...b, st: 'dead', t: 0, gone: 1 }; return; }
    if (b.st === 'enter') { b.z += dt * 7; b.yaw = 0; if (b.z > (b.k === 'canard' ? -9 : -14)) { b.st = 'rest'; b.t = 1.2; } return; }
    if (b.k === 'tracteur') {
      if (b.st === 'rest') { if (b.t <= 0) { const o = target(); b.st = 'tell'; b.t = 1.1; b.tx = clamp(o.x, -12, 12); b.tz = 9; this.ev({ e: 'bossTell', k: b.k }); } }
      else if (b.st === 'tell') { b.yaw += angDiff(b.yaw, Math.atan2(b.tx - b.x, b.tz - b.z)) * Math.min(1, dt * 6); if (b.t <= 0) { b.st = 'rush'; b.t = 3; this.ev({ e: 'bossGo', k: b.k }); } }
      else if (b.st === 'rush') {
        b.x += Math.sin(b.yaw) * 13 * dt; b.z += Math.cos(b.yaw) * 13 * dt;
        this.shock(b.x, b.z, b.r + 0.35, 'tracteur');
        if (b.z > 8.5 || Math.abs(b.x) > MAP.W - 1.6 || b.t <= 0) { b.st = 'stuck'; b.t = 3.2; b.n++; if (b.z > 8) this.anger(5, 'boss', b.x, b.z); this.ev({ e: 'bossStuck', k: b.k, x: b.x, z: b.z }); }
      } else if (b.st === 'stuck') { if (b.t <= 0) { b.st = 'back'; b.t = 5; for (let i = 0; i < 2; i++) if (this.bales.length < 6) this.bales.push({ id: this.nextId++, x: clamp(b.x + (i ? 1.6 : -1.6), -13, 13), z: b.z - 2.8, vx: 0, vz: -2, roll: 0, by: null, life: 25 }); this.ev({ e: 'foin', x: b.x, z: b.z }); } }
      else if (b.st === 'back') { b.x += -Math.sin(b.yaw) * 7 * dt; b.z += -Math.cos(b.yaw) * 7 * dt; b.x = clamp(b.x, -12, 12); if (b.z < -13) { b.st = 'rest'; b.t = b.hp < b.max / 2 ? 0.4 : 1.1; } }
    } else if (b.k === 'sono') {
      const o = target();
      if (b.st !== 'tell') { b.z += dt * 0.42; b.x += clamp(o.x - b.x, -1, 1) * dt * 0.5; b.yaw = 0; }
      if (b.st === 'rest' && b.t <= 0) { b.st = 'tell'; b.t = 1; this.ev({ e: 'bossTell', k: b.k }); }
      else if (b.st === 'tell' && b.t <= 0) { b.st = 'wave'; b.t = 1.35; b.n++; b.hits = []; this.ev({ e: 'bossGo', k: b.k, x: b.x, z: b.z }); }
      else if (b.st === 'wave') {
        const rad = (1.35 - b.t) * 11;
        for (const p of this.players.values()) if (this.truck.driver !== p.id && !b.hits.includes(p.id) && Math.abs(dist(p, b) - rad) < 0.7) {
          b.hits.push(p.id);
          if (p.bashT > 0 && Math.abs(angDiff(p.yaw, Math.atan2(b.x - p.x, b.z - p.z))) < 1.1) { this.points(p, 80, p.x, p.z, 'PARADE !'); this.hurtBoss(4, p); } else this.stunChef(p, 1.1, b.x, b.z);
        }
        for (const a of this.agents) if (a.stun <= 0 && Math.abs(dist(a, b) - rad) < 0.6) { const d = dist(a, b) || 1; a.vx = (a.x - b.x) / d * 9; a.vz = (a.z - b.z) / d * 9; }
        if (b.t <= 0) { const dbl = b.hp < b.max / 2 && b.n % 2; b.st = dbl ? 'tell' : 'stuck'; b.t = dbl ? 0.55 : 2.6; if (!dbl) for (let i = 0; i < 2 + this.players.size && this.crowd.length < 60; i++) this.addCrowd(CK.PAC, b.x + (i % 2 ? 2.6 : -2.6), b.z + i * 0.5); }
      } else if (b.st === 'stuck' && b.t <= 0) { b.st = 'rest'; b.t = 0.9; }
      if (b.z > MAP.GATE_Z - 4) { b.z = -6; this.anger(30, 'boss', b.x, MAP.GATE_Z); this.shock(b.x, 6, 6, 'sono'); }
    } else { // le canard : il saute, son ombre dit où
      if ((b.st === 'rest' || b.st === 'stuck') && b.t <= 0) { const o = target(); b.st = 'tell'; b.t = b.combo > 0 ? 0.45 : 0.75; b.tx = clamp(o.x + (o.vx || 0) * 0.4, -11, 11); b.tz = clamp(o.z + (o.vz || 0) * 0.4, -14, 11); this.ev({ e: 'bossTell', k: b.k }); }
      else if (b.st === 'tell') { b.yaw += angDiff(b.yaw, Math.atan2(b.tx - b.x, b.tz - b.z)) * Math.min(1, dt * 8); if (b.t <= 0) { b.st = 'jump'; b.T = b.t = 0.95; b.sx = b.x; b.sz = b.z; this.ev({ e: 'bossGo', k: b.k, x: b.x, z: b.z }); } }
      else if (b.st === 'jump') {
        const f = clamp(1 - b.t / b.T, 0, 1); b.x = b.sx + (b.tx - b.sx) * f; b.z = b.sz + (b.tz - b.sz) * f; b.y = Math.sin(f * Math.PI) * 5.5;
        if (b.t <= 0) {
          b.y = 0; b.n++; this.shock(b.x, b.z, 3.9, 'canard'); this.ev({ e: 'bossLand', x: b.x, z: b.z });
          if (b.combo > 0) b.combo--; else if (b.hp < b.max * 0.6 && b.n % 3 === 0) b.combo = 2;
          b.st = b.combo > 0 ? 'rest' : 'stuck'; b.t = b.combo > 0 ? 0.1 : 2.3; if (b.z > MAP.LINE_Z + 2) this.anger(3, 'boss', b.x, b.z);
        }
      }
    }
  }

  // ------------------------------------------------------------------ objectifs : l'étal, la voiture du ministre
  stepObj(dt) {
    const o = this.obj; if (!o || o.k !== 'vip' || o.done) return;
    let near = 0; for (const c of this.crowd) if ((c.st === CS.WALK || c.st === CS.RUSH || c.st === CS.DIZZY) && c.k !== CK.MAMIE && Math.hypot(c.x - o.x, c.z - (o.z - 1.6)) < 2.9) near++;
    if (near) { o.block += dt; o.go = Math.max(0, o.go - dt * 4); this.pat = Math.max(0, this.pat - dt * Math.min(1.6, 0.35 * near)); if (o.block > 1 && !o.said) { o.said = 1; this.ev({ e: 'klaxon', x: o.x, z: o.z }); } }
    else { o.block = 0; o.said = 0; o.go = Math.min(1, o.go + dt * 1.5); }
    o.z -= o.go * 1.05 * dt;
    if (o.z < -21) { o.done = true; for (const p of this.players.values()) this.points(p, 300, o.x, o.z, 'MINISTRE LIVRÉ'); this.queue = []; for (const c of this.crowd) if (c.k === CK.PAC) c.pat = 0; this.ev({ e: 'vip' }); }
  }

  // ------------------------------------------------------------------ collisions
  collide() {
    const L = [];
    for (const p of this.players.values()) if (this.truck.driver !== p.id) L.push({ o: p, r: R.chef, m: 4, pol: 1 });
    for (const a of this.agents) { const p = this.players.get(a.owner); L.push({ o: a, r: R.agent, m: a.stun > 0 ? 1 : p && p.hold ? 7 : 4, pol: 1 }); }
    for (const c of this.crowd) if (c.st !== CS.HELD && c.st !== CS.DOWN && c.y <= 0.4) L.push({ o: c, r: c.r, m: c.m, pol: 0 });
    const g = new Map();
    for (let b = 0; b < L.length; b++) { const k = Math.floor(L[b].o.x / 1.5) * 4096 + Math.floor(L[b].o.z / 1.5); let l = g.get(k); if (!l) g.set(k, l = []); l.push(b); }
    for (let b = 0; b < L.length; b++) {
      const A = L[b], a = A.o, ci = Math.floor(a.x / 1.5), cj = Math.floor(a.z / 1.5);
      if (A.pol && a.dashT > 0) continue;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of g.get((ci + i) * 4096 + cj + j) || []) {
        if (n <= b) continue; const B = L[n], o = B.o;
        if ((A.pol && B.pol) || (B.pol && o.dashT > 0) || ((a.k === CK.MAMIE || o.k === CK.MAMIE) && (A.pol || B.pol))) continue; // les policiers passent entre eux, et on laisse passer Mamie
        const dx = o.x - a.x, dz = o.z - a.z, rr = A.r + B.r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1e-3, pen = rr - d, nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0, wa = B.m / (A.m + B.m);
        a.x -= nx * pen * wa; a.z -= nz * pen * wa; o.x += nx * pen * (1 - wa); o.z += nz * pen * (1 - wa);
      }
    }
    const T = this.truck, V = this.obj && this.obj.k === 'vip' && !this.obj.done ? this.obj : null, S = this.obj && this.obj.k === 'vol' ? this.obj : null, b = this.boss && !this.boss.gone && this.boss.st !== 'dead' && this.boss.y < 1 ? this.boss : null;
    for (const { o, r, pol } of L) {
      const out = (x, z, rr) => { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); rr += r; if (d < rr && d > 1e-4) { o.x = x + dx / d * rr; o.z = z + dz / d * rr; } };
      for (const q of this.obs) out(q.x, q.z, q.r);
      out(VAN.x, VAN.z, VAN.r); out(T.x + Math.sin(T.yaw) * 1.3, T.z + Math.cos(T.yaw) * 1.3, 1.4); out(T.x - Math.sin(T.yaw) * 1.3, T.z - Math.cos(T.yaw) * 1.3, 1.4);
      if (V) { out(V.x, V.z - 0.9, 1.1); out(V.x, V.z + 0.9, 1.1); } if (S) out(S.x, S.z, STAND.r); if (b) out(b.x, b.z, b.r);
      for (const h of this.bales) out(h.x, h.z, 0.75);
      const lim = MAP.W - r; if (pol || (o.st !== CS.LEAVE && Math.abs(o.x) < MAP.W + 1)) o.x = clamp(o.x, -lim, lim);
      o.z = clamp(o.z, pol ? -23 : MAP.NORTH, MAP.SOUTH - r);
    }
    for (const c of this.crowd) if (c.st === CS.DOWN || c.y > 0) { c.x = clamp(c.x, -MAP.W + 0.5, MAP.W - 0.5); c.z = clamp(c.z, MAP.NORTH, MAP.SOUTH - 0.5); }
  }

  // ------------------------------------------------------------------ percées, patience du préfet, fin de mission
  judge() {
    for (const c of this.crowd) {
      if (c.z < MAP.GATE_Z || c.y > 0 || c.st === CS.HELD || c.st === CS.DOWN || c.st === CS.LEAVE) continue;
      c.gone = true;
      if (c.k === CK.MAMIE) { this.pat = Math.min(100, this.pat + 12); for (const p of this.players.values()) p.score += 150; this.score += 150 * this.players.size; this.ev({ e: 'mamie', x: c.x, z: c.z }); continue; }
      this.stats.breaches++; this.anger(KINDS[c.k].breach, 'percee', c.x, c.z);
    }
    this.crowd = this.crowd.filter((c) => !c.gone);
    if (this.obj && this.obj.k === 'vol' && this.obj.stock <= 0 && !this.crowd.some((c) => c.loot)) { this.pat = 0; }
    if (this.pat <= 0) { this.finish(false); return; }
    const bossOn = this.boss && !this.boss.gone, vipOn = this.obj && this.obj.k === 'vip' && !this.obj.done;
    if (this.queue.length || this.wt < 4 || bossOn || vipOn) return;
    // les derniers pacifistes rentrent vite : on ne court pas après trois retardataires
    const act = this.crowd.filter((c) => c.st !== CS.LEAVE);
    if (act.length <= 5) for (const c of act) { if (c.k === CK.PAC) c.pat = Math.min(c.pat, 1.5); if (c.k === CK.MEGA && act.length === 1) c.mode = 1; }
    if (!act.length) this.endWave();
  }
  // avancement de la mission, de 0 à 1
  progress() {
    if (this.boss) return 1 - this.boss.hp / this.boss.max;
    if (this.obj && this.obj.k === 'vip') return clamp((9 - this.obj.z) / 30, 0, 1);
    if (!this.total) return 0;
    return clamp(1 - (this.queue.length + this.crowd.filter((c) => c.st !== CS.LEAVE).length) / this.total, 0, 1);
  }
  ranking() { return [...this.players.values()].sort((a, b) => b.score - a.score || b.arrests - a.arrests); }

  // ------------------------------------------------------------------ réseau
  // instantané compact envoyé aux invités ~15 fois par seconde (décodé par engine/etat.js) ; c'est aussi ce que dessine l'hôte
  snapshot() {
    const r1 = (v) => Math.round(v * 10), r2 = (v) => Math.round(v * 100), P = [], N = [], A = [], C = [], X = [], O = [];
    for (const p of this.players.values()) {
      const fl = (p.stun > 0 ? PF.STUN : 0) | (this.truck.driver === p.id ? PF.TRUCK : 0) | (p.carry >= 0 ? PF.CARRY : 0) | (p.hold ? PF.HOLD : 0) | (p.dashT > 0 ? PF.DASH : 0) | (p.bashT > 0 ? PF.BASH : 0) | (p.chargeT > 0 ? PF.CHARGE : 0) | (p.ready ? PF.READY : 0);
      P.push([p.id, r2(p.x), r2(p.z), r2(p.yaw), fl, p.form, p.gasN, p.score, p.combo, r1(p.comboT), r2(p.dashCd / this.cd(p, DASH.cd)), r2(p.chargeCd / this.cd(p, CHARGE_CD)), p.arrests, p.bavures, p.best, p.carry]);
      N.push([p.id, p.name, p.color, p.perks, p.offer]);
    }
    for (const a of this.agents) A.push(a.id, a.owner, r1(a.x), r1(a.z), r1(a.yaw), (a.stun > 0 ? 1 : 0) | (a.rush > 0 ? 2 : 0) | (a.hit > 0 ? 4 : 0));
    for (const c of this.crowd) {
      const yaw = Math.round(((c.yaw % (2 * Math.PI)) + 2 * Math.PI) / (2 * Math.PI) * 32) & 31;
      C.push(c.id, c.k | c.st << 3 | c.v << 6 | (c.gas > 0 ? 1 << 11 : 0) | (c.loot ? 1 << 12 : 0) | (c.buff ? 1 << 13 : 0) | Math.min(127, Math.round(Math.max(0, c.y) * 10)) << 14 | yaw << 21 | (c.soak > 0 ? 1 << 26 : 0) | (c.thrown ? 1 << 27 : 0), r1(c.x), r1(c.z));
    }
    for (const s of this.shots) X.push(s.id, s.k, r1(s.x), r1(Math.max(0, s.y)), r1(s.z));
    for (const g of this.gas) O.push([0, g.id, r1(g.x), r1(g.z), r1(g.fly > 0 ? -g.fly : g.t), r1(g.ox), r1(g.oz)]);
    for (const b of this.bananas) O.push([1, b.id, r1(b.x), r1(b.z)]);
    for (const b of this.bales) O.push([2, b.id, r1(b.x), r1(b.z), r1(b.roll), r1(Math.atan2(b.vx, b.vz))]);
    for (const d of this.dogs) O.push([3, d.id, r1(d.x), r1(d.z), r1(d.yaw), d.got ? 1 : 0, d.owner]);
    const T = this.truck, b = this.boss, o = this.obj;
    return { t: this.t, ph: this.ph, pt: r2(this.pt), w: this.wave, q: this.q, pat: r1(this.pat), sc: this.score, win: this.win ? 1 : 0, pg: r2(this.progress()), st: this.stats,
      tr: [r2(T.x), r2(T.z), r2(T.yaw), T.driver, Math.round(T.water), T.spray, r2(T.aim)],
      B: b && !b.gone ? [b.k, r2(b.x), r2(b.z), r2(b.y), r2(b.yaw), Math.ceil(b.hp), b.max, b.st, r2(b.t), r2(b.tx), r2(b.tz), b.hit > 0 ? 1 : 0] : null,
      J: o ? [o.k, r2(o.x), r2(o.z), o.stock ?? 0, o.max ?? 0, o.block > 0 ? 1 : 0, o.done ? 1 : 0] : null, P, N, A, C, X, O };
  }
  dump() {
    const D = {}; for (const k of Sim.KEEP) D[k] = this[k];
    return JSON.parse(JSON.stringify({ ...D, nextSeed: (this.seed ^ (this.nextId * 7919)) >>> 0, players: [...this.players.values()].map((p) => ({ ...p, inp: null, seen: {} })) }));
  }
  static restore(d) {
    const s = new Sim({ seed: d.nextSeed, level: d.level, endless: d.endless });
    for (const k of Sim.KEEP) if (d[k] !== undefined) s[k] = d[k];
    for (const p of d.players) s.players.set(p.id, p);
    return s;
  }
}
Sim.KEEP = ['level', 'endless', 'agents', 'crowd', 'shots', 'gas', 'bananas', 'bales', 'dogs', 'truck', 'ph', 'pt', 'wave', 'q', 't', 'wt', 'pat', 'score', 'win', 'queue', 'total', 'pulseT', 'boss', 'obj', 'stats', 'nextId', 'chantT', 'tauntT'];
