// CRS vs Manifs — moteur sans DOM : une avenue, des sections (un chef joueur et ses agents), une foule qui avance vague après vague.
// Repère : x vers la droite, z vers le sud ; la foule arrive du nord (z négatif), la ligne à tenir est à LINE_Z, la grille à GATE_Z.
// Une direction se note par un cap `yaw` : (sin yaw, cos yaw). Face au nord : yaw = π.
// L'hôte fait tourner step() à 60 Hz ; snapshot() part aux invités, dump() / Sim.restore() servent à la reprise par un nouvel hôte.
import { makeRng } from './rng.js';

export const DT = 1 / 60;
export const MAP = { W: 15.5, NORTH: -78, SOUTH: 22, SPAWN: -40, LINE_Z: 6, GATE_Z: 16, WALL: 16.5 };
export const VAN = { x: -11.5, z: 13, w: 2.6, d: 6 };          // le fourgon où l'on dépose les interpellés (boîte alignée)
export const TRUCK = { w: 2.6, d: 6.4, speed: 4.2, range: 10, cone: 0.32, cap: 100 };
export const PLANTERS = [-50, -34, -18, -2].flatMap((z) => [{ x: -14.6, z, r: 0.9 }, { x: 14.6, z, r: 0.9 }]);
export const FORMS = ['ligne', 'coin', 'cercle', 'colonne'];
export const CK = { PAC: 0, CAS: 1 };                            // pacifique, casseur
export const CS = { WALK: 0, DOWN: 1, CARRIED: 2, LEAVE: 3, FLEE: 4 };
export const PF = { STUN: 1, TRUCK: 2, CARRY: 4, HOLD: 8, CHARGE: 16, SHOVE: 32, BATON: 64, READY: 128 };
export const SHOP = {
  agent: { name: 'Agent en renfort', desc: '+1 agent dans chaque section', cost: [120, 200, 300, 420] },
  casque: { name: 'Casques lourds', desc: 'Tes agents se relèvent plus vite', cost: [100, 180] },
  bouclier: { name: 'Boucliers larges', desc: 'Les poussées portent plus loin', cost: [90, 160, 240] },
  lacry: { name: 'Grenades fumigènes', desc: '+1 grenade par vague et par chef', cost: [80, 150, 220] },
  citerne: { name: 'Grande citerne', desc: 'Plus d\'eau, qui revient plus vite', cost: [90, 170] },
  renfort: { name: 'Médiateurs', desc: 'Fait retomber la tension de 25', cost: null },
};
export const SHOP_KEYS = Object.keys(SHOP);
export const CHANT_N = 10, TAUNT_N = 8; // slogans scandés et provocations : le texte est dans la vue, le moteur ne tire que le numéro
const R = { chef: 0.45, agent: 0.5, crowd: 0.38 };
const BASE_AGENTS = 4, MAX_AGENTS = 8;
const BREAK_T = 15, COUNT_T = 3;
const FACE = Math.PI; // la section fait toujours face à la foule (au nord) : la souris ne fait tourner que le chef
export const INTRO_T = 15; // la cinématique du début : même durée chez tous, l'hôte la tient (phase 'intro')
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const fwd = (yaw) => [Math.sin(yaw), Math.cos(yaw)];

export function renfortCost(n) { return 70 + n * 40; }
export function shopCost(sim, key) {
  if (key === 'renfort') return renfortCost(sim.renforts);
  const c = SHOP[key] && SHOP[key].cost; if (!c) return null;
  const lv = sim.lv[key] || 0;
  return lv < c.length ? c[lv] : null;
}

// Composition d'une vague : la n-ième, pour np chefs
export function waveMix(n, np) {
  const k = 0.6 + 0.4 * Math.max(1, np);
  return { pac: Math.round((12 + 6 * n) * k), cas: Math.round((1 + 1.3 * (n - 1)) * k), dur: 16 + n * 1.5 };
}

// slots d'une formation, dans le repère du chef : [latéral, avant]
export function formSlots(form, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = i - (n - 1) / 2;
    if (form === 0) out.push([c * 1.15, 1.7]);
    else if (form === 1) out.push([c * 1.1, 2.4 - Math.abs(c) * 0.85]);
    else if (form === 2) { const r = Math.max(1.45, n * 0.32), a = (i / n) * Math.PI * 2; out.push([Math.sin(a) * r, Math.cos(a) * r]); }
    else out.push([(i % 2 ? 0.6 : -0.6), 1.5 + Math.floor(i / 2) * 1.15]);
  }
  return out;
}

export class Sim {
  constructor({ seed = 1 } = {}) {
    this.seed = seed; this.rng = makeRng(seed);
    this.players = new Map(); this.agents = []; this.crowd = []; this.shots = []; this.gas = [];
    this.truck = { x: 9.5, z: 13, yaw: Math.PI, v: 0, driver: null, water: TRUCK.cap, spray: 0, aim: Math.PI };
    this.ph = 'wait'; this.pt = 0; this.wave = 0; this.tension = 0; this.credits = 0; this.t = 0;
    this.lv = { agent: 0, casque: 0, bouclier: 0, lacry: 0, citerne: 0 }; this.renforts = 0;
    this.toSpawn = { pac: 0, cas: 0, dur: 1, t: 0, total: 0 };
    this.stats = { arrests: 0, breaches: 0, dispersed: 0, bavures: 0, waves: 0 };
    this.calm = 0; this.nextId = 1; this.events = [];
  }

  ev(e) { this.events.push(e); }
  drainEvents() { const e = this.events; this.events = []; return e; }

  // ------------------------------------------------------------------ joueurs
  addPlayer({ id, name, color }) {
    if (this.players.has(id)) return this.players.get(id);
    const i = this.players.size, x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5 + (i === 0 ? 0 : 0);
    const p = { id, name: String(name || 'Chef').slice(0, 14), color, x: clamp(x, -12, 12), z: MAP.LINE_Z - 1, vx: 0, vz: 0, yaw: Math.PI,
      stun: 0, carry: -1, form: 0, hold: false, holdAt: null, charge: 0, chargeCd: 0, shoveCd: 0, batonCd: 0, shoveT: 0, batonT: 0, gasN: this.gasPerWave(),
      arrests: 0, bavures: 0, shoves: 0, ready: false, inp: null, seen: { sc: 0, bc: 0, ec: 0, gc: 0, cc: 0 } };
    this.players.set(id, p);
    for (let k = 0; k < BASE_AGENTS + this.lv.agent; k++) this.addAgent(p);
    return p;
  }
  removePlayer(id) {
    const p = this.players.get(id); if (!p) return;
    if (this.truck.driver === id) this.truck.driver = null;
    if (p.carry >= 0) this.dropCarry(p);
    this.agents = this.agents.filter((a) => a.owner !== id);
    this.players.delete(id);
  }
  addAgent(p) {
    const k = this.agents.filter((a) => a.owner === p.id).length;
    this.agents.push({ id: this.nextId++, owner: p.id, k, x: p.x + (k - 2) * 1.1, z: p.z - 1.6, vx: 0, vz: 0, yaw: Math.PI, stun: 0, hx: 0, hz: 0, rush: 0 });
  }
  gasPerWave() { return 2 + this.lv.lacry; }

  setInput(id, inp) { const p = this.players.get(id); if (p) p.inp = inp; }

  start({ intro = false } = {}) { this.ph = intro ? 'intro' : 'count'; this.pt = intro ? INTRO_T : COUNT_T; this.wave = 0; this.ev({ e: 'start', intro }); }
  // n'importe quel joueur peut passer la cinématique : tout le monde enchaîne sur le décompte
  skipIntro() { if (this.ph === 'intro') { this.ph = 'count'; this.pt = COUNT_T; this.ev({ e: 'skip' }); } }

  // ------------------------------------------------------------------ boutique
  buy(id, key) {
    if (this.ph !== 'break' || !this.players.has(id)) return false;
    const cost = shopCost(this, key);
    if (cost == null || this.credits < cost) return false;
    this.credits -= cost;
    if (key === 'renfort') { this.renforts++; this.tension = Math.max(0, this.tension - 25); }
    else {
      this.lv[key]++;
      if (key === 'agent') for (const p of this.players.values()) if (this.agents.filter((a) => a.owner === p.id).length < MAX_AGENTS) this.addAgent(p);
      if (key === 'citerne') this.truck.water = this.waterCap();
    }
    this.ev({ e: 'buy', id, k: key });
    return true;
  }
  setReady(id, on) { const p = this.players.get(id); if (p && this.ph === 'break') p.ready = !!on; }
  waterCap() { return TRUCK.cap * (1 + 0.5 * this.lv.citerne); }

  // ------------------------------------------------------------------ déroulé
  startWave() {
    this.wave++; this.ph = 'wave'; this.pt = 0;
    const m = waveMix(this.wave, this.players.size);
    this.toSpawn = { pac: m.pac, cas: m.cas, dur: m.dur, t: 0, total: m.pac + m.cas, done: 0 };
    // la tête du cortège est déjà là : ça commence tout de suite, sans attendre qu'ils descendent l'avenue
    const head = Math.round(m.pac * 0.3);
    for (let i = 0; i < head; i++) this.addCrowd(CK.PAC, this.rng.range(-11, 11), this.rng.range(-20, -11));
    this.toSpawn.pac -= head; this.toSpawn.done += head;
    for (const p of this.players.values()) { p.gasN = this.gasPerWave(); p.ready = false; }
    this.ev({ e: 'wave', n: this.wave, pac: m.pac, cas: m.cas });
  }
  endWave() {
    const bonus = 60 + 10 * this.wave;
    this.credits += bonus; this.stats.waves = this.wave;
    this.ph = 'break'; this.pt = BREAK_T;
    this.shots = []; this.gas = [];
    for (const a of this.agents) a.stun = 0;
    for (const p of this.players.values()) { p.stun = 0; p.ready = false; if (p.hold) { p.hold = false; p.holdAt = null; } }
    this.ev({ e: 'cleared', n: this.wave, bonus });
  }

  step(dt = DT) {
    this.t += dt;
    if (this.ph === 'over' || this.ph === 'wait') return;
    if (this.ph === 'intro') { this.pt -= dt; if (this.pt <= 0) { this.ph = 'count'; this.pt = COUNT_T; } return; }
    if (this.ph === 'count') { this.pt -= dt; this.stepPlayers(dt); this.stepAgents(dt); this.collide(); if (this.pt <= 0) this.startWave(); return; }
    if (this.ph === 'break') {
      this.pt -= dt;
      const ps = [...this.players.values()];
      if (this.pt <= 0 || (ps.length && ps.every((p) => p.ready))) this.startWave();
      this.stepPlayers(dt); this.stepTruck(dt); this.stepAgents(dt); this.collide();
      this.tension = Math.max(0, this.tension - dt * 2);
      return;
    }
    this.pt += dt;
    this.spawn(dt);
    this.stepPlayers(dt);
    this.stepTruck(dt);
    this.stepAgents(dt);
    this.stepCrowd(dt);
    this.stepShots(dt);
    this.stepGas(dt);
    this.collide();
    this.judge(dt);
  }

  spawn(dt) {
    const S = this.toSpawn;
    if (S.done >= S.total) return;
    S.t += dt;
    const due = Math.min(S.total, Math.ceil((S.t / S.dur) * S.total + 0.001));
    while (S.done < due && this.crowd.length < 140) {
      const left = S.total - S.done;
      const cas = S.cas > 0 && (S.pac === 0 || this.rng.next() < S.cas / left);
      if (cas) S.cas--; else S.pac--;
      S.done++;
      this.addCrowd(cas ? CK.CAS : CK.PAC);
    }
  }
  addCrowd(k, x, z) {
    const r = this.rng;
    const c = { id: this.nextId++, k, x: x ?? r.range(-12, 12), z: z ?? (MAP.SPAWN + r.range(-5, 3)), vx: 0, vz: 0, y: 0, vy: 0, air: 0, yaw: 0, st: CS.WALK, t: 0,
      tx: r.range(-11, 11), pat: k === CK.PAC ? r.range(28, 48) : r.range(50, 70), hp: k === CK.CAS ? 3 : 1, throwCd: r.range(2, 4),
      mode: 0, modeT: r.range(4, 8), soak: 0, v: (r.next() * 16) | 0, sp: k === CK.CAS ? r.range(2.6, 3) : r.range(1.9, 2.3), by: -1 };
    this.crowd.push(c);
    return c;
  }

  // ------------------------------------------------------------------ chefs
  stepPlayers(dt) {
    const bl = 1 + 0.3 * this.lv.bouclier;
    for (const p of this.players.values()) {
      const inp = p.inp || {};
      p.shoveCd -= dt; p.batonCd -= dt; p.chargeCd -= dt; p.shoveT -= dt; p.batonT -= dt;
      if (p.stun > 0) p.stun -= dt;
      const S = p.seen;
      if (!S.ok && p.inp) { for (const k of ['sc', 'bc', 'ec', 'gc', 'cc']) S[k] = inp[k] | 0; S.ok = true; } // compteurs déjà avancés : on part de là
      const edge = (k) => { const v = inp[k] | 0; const hit = v !== S[k] && v > S[k]; S[k] = v; return hit; };
      const sc = edge('sc'), bc = edge('bc'), ec = edge('ec'), gc = edge('gc'), cc = edge('cc');
      // ordres de section : ils passent même sonné
      if (Number.isInteger(inp.form) && inp.form >= 0 && inp.form < FORMS.length && inp.form !== p.form) { p.form = inp.form; if (p.hold) this.freeze(p); this.ev({ e: 'form', id: p.id, f: p.form }); }
      if (typeof inp.hold === 'boolean' && inp.hold !== p.hold && this.ph !== 'count') { p.hold = inp.hold; if (p.hold) this.freeze(p); else p.holdAt = null; this.ev({ e: 'order', id: p.id, hold: p.hold }); }
      if (Number.isFinite(inp.ay)) p.aim = inp.ay;
      if (this.truck.driver === p.id) {
        if (ec) this.leaveTruck(p);
        continue;
      }
      // déplacement
      const sp = p.stun > 0 ? 0 : p.carry >= 0 ? 2.4 : 4.2;
      const mx = clamp(+inp.mx || 0, -1, 1), mz = clamp(+inp.mz || 0, -1, 1);
      const tvx = mx * sp, tvz = mz * sp, k = Math.min(1, dt * 12);
      p.vx += (tvx - p.vx) * k; p.vz += (tvz - p.vz) * k;
      p.x += p.vx * dt; p.z += p.vz * dt;
      const want = Number.isFinite(p.aim) ? p.aim : (mx || mz ? Math.atan2(mx, mz) : p.yaw);
      p.yaw += angDiff(p.yaw, want) * Math.min(1, dt * 14);
      if (p.stun > 0 || this.ph === 'count') continue;
      if (sc && p.shoveCd <= 0 && p.carry < 0) { p.shoveCd = 0.65; p.shoveT = 0.25; p.shoves++; const n = this.shove(p.x, p.z, p.yaw, 2.3 * bl, 0.85 + 0.12 * this.lv.bouclier, 5.6 * bl, p.id, 3.2); this.ev({ e: 'shove', id: p.id, x: p.x, z: p.z, n }); }
      if (bc && p.batonCd <= 0 && p.carry < 0) { p.batonCd = 0.55; p.batonT = 0.25; this.baton(p); }
      if (cc && p.chargeCd <= 0) this.charge(p);
      if (gc && p.gasN > 0 && p.carry < 0) this.throwGas(p, inp.ad);
      if (ec) this.use(p);
    }
  }

  freeze(p) {
    const slots = formSlots(p.form, this.agents.filter((a) => a.owner === p.id).length);
    const [fx, fz] = fwd(FACE);
    p.holdAt = slots.map(([l, f]) => [p.x + fx * f + fz * l, p.z + fz * f - fx * l, p.form === 2 ? FACE + Math.atan2(l, f) : FACE]);
  }

  charge(p) {
    p.chargeCd = 7; p.charge = 1.1;
    const [fx, fz] = fwd(p.yaw);
    for (const a of this.agents) if (a.owner === p.id && a.stun <= 0) { a.rush = 1.1; a.rx = fx; a.rz = fz; }
    this.ev({ e: 'charge', id: p.id, x: p.x, z: p.z });
  }

  // une poussée au bouclier : tout ce qui est devant recule, sans dommage
  shove(x, z, yaw, reach, half, force, by, lift = 2.2) {
    const [fx, fz] = fwd(yaw);
    let n = 0;
    for (const c of this.crowd) {
      if (c.st === CS.CARRIED || c.st === CS.DOWN) continue;
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz);
      if (d > reach + R.crowd || d < 1e-4) continue;
      if (Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > half) continue;
      const k = force * (1 - 0.4 * d / reach);
      c.vx = (dx / d * 0.5 + fx * 0.5) * k * 1.6; c.vz = (dz / d * 0.5 + fz * 0.5) * k * 1.6;
      c.knock = 0.35;
      c.pat -= c.k === CK.PAC ? 3 : 1;
      this.launch(c, lift * (0.8 + this.rng.next() * 0.5), lift > 4 ? 'charge' : 'shove');
      n++;
    }
    return n;
  }

  baton(p) {
    const [fx, fz] = fwd(p.yaw);
    let best = null, bd = 1e9;
    for (const c of this.crowd) {
      if (c.st === CS.CARRIED || c.st === CS.DOWN) continue;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
      if (d > 1.7 || Math.abs(angDiff(p.yaw, Math.atan2(dx, dz))) > 0.9) continue;
      const s = d - (c.k === CK.CAS ? 0.25 : 0); // à distance égale, le coup va au casseur
      if (s < bd) { bd = s; best = c; }
    }
    this.ev({ e: 'swing', id: p.id });
    if (!best) return;
    const c = best;
    c.vx = fx * 3.5; c.vz = fz * 3.5; c.knock = 0.3;
    this.launch(c, c.k === CK.CAS && c.hp <= 1 ? 4.2 : 1.8, 'baton');
    if (c.k === CK.CAS) {
      c.hp--;
      this.ev({ e: 'hit', x: c.x, z: c.z, by: p.id, cid: c.id });
      if (c.hp <= 0) this.down(c, p.id);
    } else {
      p.bavures++; this.stats.bavures++;
      this.tension = Math.min(100, this.tension + 6);
      c.st = CS.FLEE; c.t = 2.5; c.pat -= 12;
      this.ev({ e: 'bavure', x: c.x, z: c.z, by: p.id });
    }
  }
  // vol plané (pour rire) : le manifestant décolle, tourne en l'air et retombe
  launch(c, vy, why) {
    if ((c.y || 0) > 0.05 || c.st === CS.CARRIED) return;
    c.y = 0.01; c.vy = vy; c.air = 0;
    if (vy > 3) this.ev({ e: 'fly', cid: c.id, x: c.x, z: c.z, k: c.k, why });
  }
  down(c, by) { c.st = CS.DOWN; c.t = 8; c.vx = c.vz = 0; c.by = by; this.ev({ e: 'down', x: c.x, z: c.z, by, cid: c.id }); }

  throwGas(p, ad) {
    p.gasN--;
    const d = clamp(Number.isFinite(+ad) ? +ad : 7, 3, 10), [fx, fz] = fwd(p.yaw);
    const x = clamp(p.x + fx * d, -MAP.W, MAP.W), z = p.z + fz * d;
    this.gas.push({ id: this.nextId++, x, z, t: 7, r: 3.3, fly: 0.6, ox: p.x, oz: p.z, by: p.id, hit: new Set() });
    this.ev({ e: 'gasThrow', id: p.id, x, z });
  }

  // E : interpeller, déposer au fourgon, monter dans le camion
  use(p) {
    if (p.carry >= 0) {
      if (this.nearVan(p.x, p.z) < 1.8) {
        const c = this.crowd.find((q) => q.id === p.carry);
        this.crowd = this.crowd.filter((q) => q.id !== p.carry);
        p.carry = -1; p.arrests++; this.stats.arrests++;
        this.credits += 30; this.tension = Math.max(0, this.tension - 5);
        this.ev({ e: 'arrest', id: p.id, x: VAN.x, z: VAN.z, cid: c ? c.id : -1 });
      } else { this.dropCarry(p); }
      return;
    }
    let best = null, bd = 1.8;
    for (const c of this.crowd) if (c.st === CS.DOWN) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
    if (best) { best.st = CS.CARRIED; best.y = 0; best.vy = 0; best.by = p.id; p.carry = best.id; this.ev({ e: 'cuff', id: p.id, cid: best.id }); return; }
    if (this.truck.driver == null && !p.bot && Math.hypot(p.x - this.truck.x, p.z - this.truck.z) < 3.6) { this.truck.driver = p.id; p.hold = false; p.holdAt = null; this.ev({ e: 'board', id: p.id }); }
  }
  dropCarry(p) {
    const c = this.crowd.find((q) => q.id === p.carry);
    p.carry = -1;
    if (c) { c.st = CS.FLEE; c.t = 3; c.hp = 1; c.pat = Math.min(c.pat, 5); this.ev({ e: 'escape', cid: c.id }); }
  }
  leaveTruck(p) {
    const T = this.truck, [fx, fz] = fwd(T.yaw);
    T.driver = null; T.spray = 0;
    p.x = clamp(T.x + fz * 2.2, -MAP.W, MAP.W); p.z = T.z - fx * 2.2; p.vx = p.vz = 0;
    this.ev({ e: 'unboard', id: p.id });
  }
  nearVan(x, z) {
    const dx = Math.max(0, Math.abs(x - VAN.x) - VAN.w / 2), dz = Math.max(0, Math.abs(z - VAN.z) - VAN.d / 2);
    return Math.hypot(dx, dz);
  }

  // ------------------------------------------------------------------ camion à eau
  stepTruck(dt) {
    const T = this.truck, p = this.players.get(T.driver);
    const cap = this.waterCap();
    if (!p) { T.driver = null; T.v *= 0.9; T.spray = 0; T.water = Math.min(cap, T.water + dt * (6 + 3 * this.lv.citerne)); return; }
    const inp = p.inp || {};
    const mx = clamp(+inp.mx || 0, -1, 1), mz = clamp(+inp.mz || 0, -1, 1), m = Math.hypot(mx, mz);
    // on montre la direction : le camion braque vers elle et avance (en marche arrière si elle est derrière lui)
    let target = 0;
    if (m > 0.2) {
      const want = Math.atan2(mx, mz), d = angDiff(T.yaw, want);
      if (Math.abs(d) < 2.2) { T.yaw += clamp(d, -1, 1) * dt * 1.6 * Math.min(1, Math.abs(T.v) / 1.5 + 0.35); target = TRUCK.speed * m * Math.max(0.25, Math.cos(d)); }
      else { const back = angDiff(T.yaw + Math.PI, want); T.yaw -= clamp(back, -1, 1) * dt * 1.2; target = -TRUCK.speed * 0.5 * m; }
    }
    T.v += (target - T.v) * Math.min(1, dt * 2.2);
    const [fx, fz] = fwd(T.yaw);
    T.x += fx * T.v * dt; T.z += fz * T.v * dt;
    T.x = clamp(T.x, -MAP.W + 1.3, MAP.W - 1.3); T.z = clamp(T.z, MAP.NORTH + 6, MAP.SOUTH - 3);
    p.x = T.x; p.z = T.z; p.vx = fx * T.v; p.vz = fz * T.v;
    if (Number.isFinite(p.aim)) T.aim = p.aim;
    p.yaw = T.aim;
    T.spray = inp.fire && T.water > 1 ? 1 : 0;
    if (T.spray) {
      T.water = Math.max(0, T.water - dt * 16);
      const [ax, az] = fwd(T.aim);
      const ox = T.x + fx * 1.6, oz = T.z + fz * 1.6;
      for (const c of this.crowd) {
        if (c.st === CS.CARRIED) continue;
        const dx = c.x - ox, dz = c.z - oz, d = Math.hypot(dx, dz);
        if (d > TRUCK.range || d < 0.3) continue;
        if (Math.abs(angDiff(T.aim, Math.atan2(dx, dz))) > TRUCK.cone + 0.4 / d) continue;
        const k = 6 * (1 - d / (TRUCK.range * 1.3));
        c.vx += ax * k * dt * 9; c.vz += az * k * dt * 9; c.knock = Math.max(c.knock || 0, 0.15);
        if (d < 7 && this.rng.next() < dt * 1.2) this.launch(c, 3.6 + this.rng.next() * 1.5, 'water');
        if (c.st === CS.DOWN) continue;
        c.pat -= dt * (c.k === CK.PAC ? 8 : 4);
        if (c.k === CK.CAS) { c.soak += dt; if (c.soak > 2.2) { c.soak = 0; c.hp--; if (c.hp <= 0) this.down(c, p.id); } }
        else if (c.soak <= 0) { c.soak = 4; this.tension = Math.min(100, this.tension + 0.8); }
      }
    } else T.water = Math.min(cap, T.water + dt * (6 + 3 * this.lv.citerne));
  }

  // ------------------------------------------------------------------ agents
  stepAgents(dt) {
    const counts = new Map(), slotsOf = new Map();
    for (const a of this.agents) counts.set(a.owner, (counts.get(a.owner) || 0) + 1);
    const casque = 1 - 0.3 * this.lv.casque, bl = 1 + 0.3 * this.lv.bouclier;
    const idx = new Map();
    for (const a of this.agents) {
      const p = this.players.get(a.owner); if (!p) continue;
      const i = idx.get(a.owner) || 0; idx.set(a.owner, i + 1);
      if (a.stun > 0) { a.stun -= dt * (1 / casque); a.vx *= 0.85; a.vz *= 0.85; a.x += a.vx * dt; a.z += a.vz * dt; continue; }
      if (a.rush > 0) {
        a.rush -= dt;
        a.vx = a.rx * 5.5; a.vz = a.rz * 5.5;
        a.x += a.vx * dt; a.z += a.vz * dt;
        a.yaw += angDiff(a.yaw, Math.atan2(a.rx, a.rz)) * Math.min(1, dt * 12);
        this.shove(a.x, a.z, a.yaw, 1.3, 0.9, 4.5 * bl, p.id, 5.5);
        if (a.rush <= 0 && p.hold) this.freeze(p);
        continue;
      }
      let tx, tz, ty;
      if (p.hold && p.holdAt && p.holdAt[i]) [tx, tz, ty] = p.holdAt[i];
      else {
        let sl = slotsOf.get(a.owner); if (!sl) { sl = formSlots(p.form, counts.get(a.owner)); slotsOf.set(a.owner, sl); }
        const [l, f] = sl[i];
        const inT = this.truck.driver === p.id, yaw = inT ? this.truck.yaw : FACE;
        const [fx, fz] = fwd(yaw), back = inT ? -4.2 : 0;
        tx = p.x + fx * (f + back) + fz * l; tz = p.z + fz * (f + back) - fx * l;
        ty = yaw;
        if (p.form === 2) ty = yaw + Math.atan2(l, f);
      }
      const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
      const sp = Math.min(4.6, d * 4);
      const tvx = d > 0.02 ? dx / d * sp : 0, tvz = d > 0.02 ? dz / d * sp : 0;
      const k = Math.min(1, dt * 10);
      a.vx += (tvx - a.vx) * k; a.vz += (tvz - a.vz) * k;
      a.x += a.vx * dt; a.z += a.vz * dt;
      const face = d > 1.2 ? Math.atan2(dx, dz) : ty;
      a.yaw += angDiff(a.yaw, face) * Math.min(1, dt * 8);
    }
    for (const p of this.players.values()) if (p.charge > 0) p.charge -= dt;
  }

  // ------------------------------------------------------------------ foule
  nearestPolice(x, z) {
    let best = null, bd = 1e9;
    for (const a of this.agents) { const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < bd) { bd = d; best = a; } }
    for (const p of this.players.values()) { if (this.truck.driver === p.id) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = p; } }
    return best ? { o: best, d: Math.sqrt(bd) } : null;
  }

  nearestChef(x) {
    let best = null, bd = 1e9;
    for (const p of this.players.values()) { const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  // le point de la ligne le plus loin de tout policier
  gapX() {
    let bx = 0, bd = -1;
    for (let x = -11; x <= 11; x += 1) {
      let d = 1e9;
      for (const a of this.agents) if (a.stun <= 0 && Math.abs(a.z - MAP.LINE_Z) < 9) d = Math.min(d, Math.abs(a.x - x));
      for (const p of this.players.values()) if (Math.abs(p.z - MAP.LINE_Z) < 9) d = Math.min(d, Math.abs(p.x - x));
      d += this.rng.next() * 0.8;
      if (d > bd) { bd = d; bx = x; }
    }
    return bx;
  }

  // grille des corps (1,5 m) pour savoir qui est juste devant qui
  buildNear() {
    const g = new Map(), key = (x, z) => (Math.floor(x / 1.5) + 2048) * 4096 + Math.floor(z / 1.5) + 2048;
    const add = (o, pol) => { const k = key(o.x, o.z); let l = g.get(k); if (!l) g.set(k, (l = [])); l.push({ o, pol }); };
    for (const a of this.agents) if (a.stun <= 0) add(a, true);
    for (const p of this.players.values()) if (p.stun <= 0 && this.truck.driver !== p.id) add(p, true);
    for (const c of this.crowd) if (c.st !== CS.CARRIED) add(c, false);
    this.near = { g, key };
  }
  // ce qui bloque devant (dans la direction dx, dz) : null, 'pol' ou la vitesse du manifestant devant
  ahead(c, dx, dz) {
    const { g, key } = this.near, cx = Math.floor(c.x / 1.5) + 2048, cz = Math.floor(c.z / 1.5) + 2048;
    let slow = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const l = g.get((cx + i) * 4096 + cz + j); if (!l) continue;
      for (const { o, pol } of l) {
        if (o === c) continue;
        const ox = o.x - c.x, oz = o.z - c.z, d = Math.hypot(ox, oz);
        if (d > (pol ? 1.35 : 1.0) || d < 1e-4 || (ox * dx + oz * dz) / d < 0.55) continue;
        if (pol) return 'pol';
        const v = Math.hypot(o.vx, o.vz); if (slow === null || v < slow) slow = v;
      }
    }
    return slow;
  }

  stepCrowd(dt) {
    this.buildNear();
    const out = [];
    for (const c of this.crowd) {
      if (c.knock > 0) c.knock -= dt;
      if (c.y > 0 && c.st !== CS.CARRIED) {
        c.vy -= 18 * dt; c.y += c.vy * dt; c.air += dt;
        if (c.y <= 0) { c.y = 0; if (c.air > 0.35) this.ev({ e: 'plop', cid: c.id, x: c.x, z: c.z, k: c.k }); c.vy = 0; }
      }
      if (c.soak > 0 && c.k === CK.PAC) c.soak -= dt;
      if (c.st === CS.CARRIED) {
        const p = this.players.get(c.by);
        if (!p || p.carry !== c.id) { c.st = CS.FLEE; c.t = 3; continue; }
        const [fx, fz] = fwd(p.yaw); c.x = p.x - fx * 0.5 + fz * 0.4; c.z = p.z - fz * 0.5 - fx * 0.4; c.yaw = p.yaw; c.vx = c.vz = 0;
        continue;
      }
      if (c.st === CS.DOWN) {
        c.t -= dt; c.vx *= 0.8; c.vz *= 0.8; c.x += c.vx * dt; c.z += c.vz * dt;
        if (c.t <= 0) { c.st = CS.LEAVE; c.t = 0; c.hp = 1; this.ev({ e: 'up', cid: c.id }); }
        continue;
      }
      c.pat -= dt * (c.z > -20 ? 1 : 0.2);
      if (c.st === CS.WALK && c.pat <= 0) { c.st = CS.LEAVE; c.t = 0; }
      let tvx = 0, tvz = 0, sp = c.sp;
      if (c.st === CS.FLEE) {
        c.t -= dt; tvz = -1; tvx = 0; sp = c.sp * 1.6;
        if (c.t <= 0) { c.st = c.pat > 0 ? CS.WALK : CS.LEAVE; c.t = 0; }
      } else if (c.st === CS.LEAVE) {
        // repartir par où l'on est venu ; passé la ligne, on rentre par l'arrière (sans compter comme une percée)
        c.t += dt;
        const back = c.z > MAP.LINE_Z - 3;
        tvz = back ? 1 : -1; sp = c.k === CK.CAS ? 2.8 : 2;
        if (c.z < MAP.SPAWN - 4 || c.z > MAP.GATE_Z || c.t > 30) { out.push(c); continue; }
      } else if (c.k === CK.PAC) {
        // en approchant, la foule se masse face aux policiers (c'est à eux qu'elle s'adresse) ; personne en face : elle passe
        if (c.z > MAP.LINE_Z - 16 && (c.aimT = (c.aimT || 0) - dt) <= 0) {
          c.aimT = this.rng.range(3, 6);
          const np = this.nearestChef(c.x);
          if (np) c.tx = clamp(np.x + (c.v / 15 - 0.5) * 4.5, -11, 11);
        }
        const gx = c.tx, gz = MAP.GATE_Z + 4, dx = gx - c.x, dz = gz - c.z, d = Math.hypot(dx, dz) || 1;
        tvx = dx / d; tvz = dz / d;
        // face au cordon, on pousse sans forcer ; derrière quelqu'un d'arrêté, on fait la queue
        const bl = this.ahead(c, tvx, tvz);
        if (bl === 'pol') { sp = 0.35; c.press = 1; } else if (bl !== null && bl < sp) { sp = Math.max(0.25, bl); c.press = 0; } else c.press = 0;
      } else {
        // casseur : il harcèle à distance, puis tente une percée
        c.modeT -= dt;
        if (c.modeT <= 0) { c.mode = c.mode ? 0 : 1; c.modeT = c.mode ? this.rng.range(3, 5) : this.rng.range(5, 9); }
        const np = this.nearestPolice(c.x, c.z);
        if (c.mode === 0 && np && c.z > MAP.SPAWN + 8) {
          const dx = c.x - np.o.x, dz = c.z - np.o.z, d = np.d || 1;
          const want = 8;
          const radial = clamp((want - d) * 0.6, -1, 1);
          tvx = dx / d * radial + (-dz / d) * 0.35 * (c.v % 2 ? 1 : -1); tvz = dz / d * radial + (dx / d) * 0.35 * (c.v % 2 ? 1 : -1);
          c.throwCd -= dt;
          if (c.throwCd <= 0 && d < 13 && !c.gassed) { c.throwCd = this.rng.range(2.4, 4); this.throwStone(c, np.o); }
        } else {
          // percée : vers le plus grand trou de la ligne
          if (c.gapT === undefined || (c.gapT -= dt) <= 0) { c.gapT = 1.5; c.tx = this.gapX(); }
          const gz = MAP.GATE_Z + 4, dx = c.tx - c.x, dz = gz - c.z, d = Math.hypot(dx, dz) || 1;
          tvx = dx / d; tvz = dz / d; sp = c.sp * 1.15;
        }
      }
      // contourner les jardinières (toutes au bord de l'avenue) : s'écarter vers le milieu
      for (const q of PLANTERS) if (Math.abs(c.z - q.z) < q.r + 1.6 && Math.abs(c.x - q.x) < q.r + 1.2 && (c.z - q.z) * tvz < 0) tvx += -Math.sign(q.x) * 0.9;
      const tl = Math.hypot(tvx, tvz); if (tl > 1) { tvx /= tl; tvz /= tl; }
      const k = Math.min(1, dt * (c.y > 0 ? 0.3 : c.knock > 0 ? 1.5 : 4));
      c.vx += (tvx * sp - c.vx) * k; c.vz += (tvz * sp - c.vz) * k;
      c.x += c.vx * dt; c.z += c.vz * dt;
      const vl = Math.hypot(c.vx, c.vz);
      if (vl > 0.3) c.yaw += angDiff(c.yaw, Math.atan2(c.vx, c.vz)) * Math.min(1, dt * 8);
      if (c.st === CS.WALK && c.k === CK.CAS && c.mode === 0 && vl < 1) {
        const np = this.nearestPolice(c.x, c.z); if (np) c.yaw += angDiff(c.yaw, Math.atan2(np.o.x - c.x, np.o.z - c.z)) * Math.min(1, dt * 8);
      }
      c.gassed = false;
    }
    // la foule scande ses slogans, les casseurs provoquent
    if ((this.chantT = (this.chantT ?? 2) - dt) <= 0) {
      this.chantT = this.rng.range(3, 6);
      const front = this.crowd.filter((c) => c.st === CS.WALK && c.k === CK.PAC && c.z > MAP.LINE_Z - 22);
      if (front.length) { const c = this.rng.pick(front); this.ev({ e: 'chant', cid: c.id, s: this.rng.int(0, CHANT_N - 1), n: front.length, x: c.x, z: c.z }); }
    }
    if ((this.tauntT = (this.tauntT ?? 5) - dt) <= 0) {
      this.tauntT = this.rng.range(5, 9);
      const cas = this.crowd.filter((c) => c.st === CS.WALK && c.k === CK.CAS && c.z > MAP.LINE_Z - 20);
      if (cas.length) this.ev({ e: 'taunt', cid: this.rng.pick(cas).id, s: this.rng.int(0, TAUNT_N - 1) });
    }
    if (out.length) {
      const gone = new Set(out.map((c) => c.id));
      for (const c of out) {
        if (c.k === CK.PAC) { this.credits += 2; this.stats.dispersed++; } else this.credits += 5;
      }
      this.crowd = this.crowd.filter((c) => !gone.has(c.id));
      this.ev({ e: 'gone', n: out.length });
    }
  }

  throwStone(c, target) {
    const tx = target.x + (target.vx || 0) * 0.4, tz = target.z + (target.vz || 0) * 0.4;
    const d = Math.hypot(tx - c.x, tz - c.z), T = 0.35 + d / 13;
    this.shots.push({ id: this.nextId++, x: c.x, z: c.z, y: 1.6, vx: (tx - c.x) / T, vz: (tz - c.z) / T, vy: 9.8 * T / 2 - 1.6 / T, t: T, from: c.id });
    this.ev({ e: 'throw', x: c.x, z: c.z });
  }

  stepShots(dt) {
    const keep = [];
    for (const s of this.shots) {
      s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; s.vy -= 9.8 * dt; s.t -= dt;
      if (s.y > 2.2 && s.t > 0) { keep.push(s); continue; }
      // à hauteur d'homme : touche un agent ou un chef
      let hit = null;
      for (const a of this.agents) if (a.stun <= 0 && Math.hypot(a.x - s.x, a.z - s.z) < 0.65) { hit = a; break; }
      if (!hit) for (const p of this.players.values()) if (p.stun <= 0 && this.truck.driver !== p.id && Math.hypot(p.x - s.x, p.z - s.z) < 0.55) { hit = p; break; }
      if (hit) {
        const inc = Math.atan2(-s.vx, -s.vz);
        const facing = Math.abs(angDiff(hit.yaw, inc));
        if (hit.owner !== undefined && facing < 0.8) this.ev({ e: 'block', x: s.x, z: s.z });
        else if (hit.owner !== undefined) { hit.stun = 2.6; hit.rush = 0; hit.vx = s.vx * 0.15; hit.vz = s.vz * 0.15; this.ev({ e: 'agentDown', x: s.x, z: s.z, owner: hit.owner }); }
        else if (facing < 0.6) this.ev({ e: 'block', x: s.x, z: s.z });
        else { hit.stun = 1.4; if (hit.carry >= 0) this.dropCarry(hit); this.ev({ e: 'chefDown', id: hit.id, x: s.x, z: s.z }); }
        continue;
      }
      if (s.y > 0 && s.t > -1) { keep.push(s); continue; }
      this.ev({ e: 'land', x: s.x, z: s.z });
    }
    this.shots = keep;
  }

  stepGas(dt) {
    const keep = [];
    for (const g of this.gas) {
      if (g.fly > 0) { g.fly -= dt; if (g.fly <= 0) this.ev({ e: 'gasPop', x: g.x, z: g.z }); keep.push(g); continue; }
      g.t -= dt;
      if (g.t <= 0) continue;
      keep.push(g);
      const r = g.r * Math.min(1, 0.6 + (7 - g.t) * 0.4);
      for (const c of this.crowd) {
        if (c.st === CS.DOWN || c.st === CS.CARRIED) continue;
        if (Math.hypot(c.x - g.x, c.z - g.z) > r) continue;
        c.gassed = true;
        if (!g.hit.has(c.id)) {
          g.hit.add(c.id);
          c.pat -= c.k === CK.PAC ? 14 : 8;
          if (c.k === CK.PAC) this.tension = Math.min(100, this.tension + 0.35);
        }
        if (c.st === CS.WALK) { c.st = CS.FLEE; c.t = 2.5; }
      }
    }
    this.gas = keep;
  }

  // ------------------------------------------------------------------ collisions (grille de 1,5 m)
  collide() {
    const bodies = [];
    // les policiers ne se bousculent pas entre eux : le chef passe entre ses agents sans buter
    for (const p of this.players.values()) if (this.truck.driver !== p.id) bodies.push({ o: p, r: R.chef, m: p.stun > 0 ? 1.5 : 2.5, pol: true });
    for (const a of this.agents) {
      const p = this.players.get(a.owner);
      bodies.push({ o: a, r: R.agent, m: a.stun > 0 ? 1.2 : a.rush > 0 ? 8 : p && p.hold ? 6 : 3.2, pol: true });
    }
    for (const c of this.crowd) if (c.st !== CS.CARRIED) bodies.push({ o: c, r: R.crowd, m: c.st === CS.DOWN ? 4 : 1, pol: false });
    const cell = 1.5, grid = new Map(), key = (i, j) => i * 4096 + j;
    for (let iter = 0; iter < 2; iter++) {
      grid.clear();
      for (let b = 0; b < bodies.length; b++) {
        const o = bodies[b].o, k = key(Math.floor(o.x / cell) + 2048, Math.floor(o.z / cell) + 2048);
        let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(b);
      }
      for (let b = 0; b < bodies.length; b++) {
        const A = bodies[b], oa = A.o, ci = Math.floor(oa.x / cell) + 2048, cj = Math.floor(oa.z / cell) + 2048;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const l = grid.get(key(ci + di, cj + dj)); if (!l) continue;
          for (const bb of l) {
            if (bb <= b) continue;
            const B = bodies[bb], ob = B.o;
            if (A.pol && B.pol) continue;
            const dx = ob.x - oa.x, dz = ob.z - oa.z, rr = A.r + B.r, d2 = dx * dx + dz * dz;
            if (d2 >= rr * rr) continue;
            const d = Math.sqrt(d2) || 1e-3, pen = rr - d, nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0;
            const wa = B.m / (A.m + B.m), wb = A.m / (A.m + B.m);
            oa.x -= nx * pen * wa; oa.z -= nz * pen * wa; ob.x += nx * pen * wb; ob.z += nz * pen * wb;
          }
        }
      }
    }
    for (const { o, r } of bodies) this.walls(o, r);
  }
  walls(o, r) {
    o.x = clamp(o.x, -MAP.W + r, MAP.W - r); o.z = clamp(o.z, MAP.NORTH, MAP.SOUTH - r);
    for (const q of PLANTERS) { const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz), rr = q.r + r; if (d < rr && d > 1e-4) { o.x = q.x + dx / d * rr; o.z = q.z + dz / d * rr; } }
    this.boxOut(o, r, VAN.x, VAN.z, VAN.w, VAN.d, 0);
    const T = this.truck; this.boxOut(o, r, T.x, T.z, TRUCK.w, TRUCK.d, T.yaw);
  }
  // pousse un cercle hors d'une boîte tournée de `yaw` (largeur w sur l'axe latéral, longueur d sur l'axe du cap)
  boxOut(o, r, bx, bz, w, d, yaw) {
    const [fx, fz] = fwd(yaw), dx = o.x - bx, dz = o.z - bz;
    const lf = dx * fx + dz * fz, ll = dx * fz - dz * fx;
    const hw = w / 2 + r, hd = d / 2 + r;
    if (Math.abs(ll) >= hw || Math.abs(lf) >= hd) return;
    const pl = hw - Math.abs(ll), pf = hd - Math.abs(lf);
    let nl = ll, nf = lf;
    if (pl < pf) nl = Math.sign(ll || 1) * hw; else nf = Math.sign(lf || 1) * hd;
    o.x = bx + fx * nf + fz * nl; o.z = bz + fz * nf - fx * nl;
  }

  // ------------------------------------------------------------------ percées, tension, fin de vague
  judge(dt) {
    const through = [];
    for (const c of this.crowd) if ((c.st === CS.WALK || c.st === CS.FLEE) && c.z > MAP.GATE_Z) through.push(c);
    if (through.length) {
      const ids = new Set(through.map((c) => c.id));
      let add = 0;
      for (const c of through) { add += c.k === CK.CAS ? 8 : 3; this.stats.breaches++; this.ev({ e: 'breach', x: c.x, z: c.z, k: c.k }); }
      this.tension = Math.min(100, this.tension + add);
      this.crowd = this.crowd.filter((c) => !ids.has(c.id));
      this.calm = 0;
    } else this.calm += dt;
    if (this.calm > 4) this.tension = Math.max(0, this.tension - dt * 0.8);
    if (this.tension >= 100) { this.ph = 'over'; this.pt = 0; this.ev({ e: 'over', wave: this.wave }); return; }
    const S = this.toSpawn;
    if (S.done >= S.total && !this.crowd.some((c) => c.st !== CS.CARRIED) && this.pt > 3) {
      for (const p of this.players.values()) if (p.carry >= 0) { p.carry = -1; }
      this.crowd = [];
      this.endWave();
    }
  }

  ranking() {
    return [...this.players.values()].sort((a, b) => b.arrests - a.arrests || a.bavures - b.bavures || b.shoves - a.shoves);
  }

  // ------------------------------------------------------------------ réseau
  // instantané compact (nombres entiers) envoyé aux invités ~15 fois par seconde
  snapshot() {
    const r1 = (v) => Math.round(v * 10), r2 = (v) => Math.round(v * 100);
    const P = [], N = [], A = [], C = [], X = [], G = [];
    for (const p of this.players.values()) {
      const fl = (p.stun > 0 ? PF.STUN : 0) | (this.truck.driver === p.id ? PF.TRUCK : 0) | (p.carry >= 0 ? PF.CARRY : 0) | (p.hold ? PF.HOLD : 0)
        | (p.charge > 0 ? PF.CHARGE : 0) | (p.shoveT > 0 ? PF.SHOVE : 0) | (p.batonT > 0 ? PF.BATON : 0) | (p.ready ? PF.READY : 0);
      P.push([p.id, r2(p.x), r2(p.z), r2(p.yaw), fl, p.form, p.gasN, p.arrests, p.bavures, Math.max(0, Math.ceil(p.chargeCd)), p.carry]);
      N.push([p.id, p.name, p.color]);
    }
    for (const a of this.agents) A.push(a.owner, r1(a.x), r1(a.z), r1(a.yaw), (a.stun > 0 ? 1 : 0) | (a.rush > 0 ? 2 : 0), a.id);
    for (const c of this.crowd) C.push(c.id, c.k | (c.st << 1) | (c.v << 4) | (c.gassed || (c.soak > 0 && c.k === CK.PAC) ? 512 : 0) | (Math.min(63, Math.round((c.y || 0) * 10)) << 10), r1(c.x), r1(c.z));
    for (const s of this.shots) X.push(s.id, r1(s.x), r1(s.y), r1(s.z));
    for (const g of this.gas) G.push(g.id, r1(g.x), r1(g.z), r1(g.fly > 0 ? -g.fly : g.t), r1(g.ox), r1(g.oz));
    const T = this.truck;
    return { t: this.t, ph: this.ph, pt: r1(this.pt), w: this.wave, ten: r1(this.tension), cr: this.credits, lv: this.lv, rf: this.renforts,
      tr: [r2(T.x), r2(T.z), r2(T.yaw), T.driver, Math.round(T.water), T.spray, r2(T.aim), Math.round(this.waterCap())],
      left: this.toSpawn.total - this.toSpawn.done + this.crowd.length, st: this.stats, P, N, A, C, X, G };
  }

  // état complet pour la reprise par un nouvel hôte
  dump() {
    const strip = (o) => ({ ...o, inp: null, seen: { ...o.seen } });
    return { seed: this.seed, t: this.t, ph: this.ph, pt: this.pt, wave: this.wave, tension: this.tension, credits: this.credits, lv: { ...this.lv }, renforts: this.renforts,
      toSpawn: { ...this.toSpawn }, stats: { ...this.stats }, calm: this.calm, nextId: this.nextId, chantT: this.chantT, tauntT: this.tauntT, truck: { ...this.truck },
      players: [...this.players.values()].map(strip), agents: this.agents.map((a) => ({ ...a })), crowd: this.crowd.map((c) => ({ ...c })),
      shots: this.shots.map((s) => ({ ...s })), gas: this.gas.map((g) => ({ ...g, hit: [...g.hit] })) };
  }
  static restore(d) {
    const s = new Sim({ seed: (d.seed ^ (d.nextId * 7919)) >>> 0 });
    for (const k of ['t', 'ph', 'pt', 'wave', 'tension', 'credits', 'renforts', 'calm', 'nextId', 'chantT', 'tauntT']) s[k] = d[k];
    s.lv = { ...s.lv, ...d.lv }; s.toSpawn = { ...d.toSpawn }; s.stats = { ...s.stats, ...d.stats }; s.truck = { ...d.truck };
    for (const p of d.players) s.players.set(p.id, { ...p, inp: null, seen: { sc: 0, bc: 0, ec: 0, gc: 0, cc: 0 } });
    s.agents = d.agents.map((a) => ({ ...a })); s.crowd = d.crowd.map((c) => ({ ...c }));
    s.shots = d.shots.map((x) => ({ ...x })); s.gas = d.gas.map((g) => ({ ...g, hit: new Set(g.hit) }));
    return s;
  }
}
