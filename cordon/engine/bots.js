// CRS vs Manifs — chefs tenus par l'ordinateur : botInput renvoie ce qu'enverrait un clavier, rien de plus.
// Le bot garde sa part de la ligne, tape ce qui arrive, va chercher les casseurs assommés et les lance dans le fourgon, sort de la
// trajectoire des costauds et des boss, et contourne Mamie.
import { MAP, VAN, CK, KINDS } from './missions.js';
import { CS, throwRange } from './sim.js';

const LEVEL = { facile: { react: 0.5, aim: 0.35 }, normal: { react: 0.28, aim: 0.18 }, expert: { react: 0.12, aim: 0.06 } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function makeBot(sim, p, level = 'normal') { p.bot = true; return { p, L: LEVEL[level] || LEVEL.normal, sc: 0, dc: 0, ec: 0, gc: 0, cc: 0, cd: 0, dodge: 0, ddx: 0, ddz: 0 }; }

// sa place sur la ligne : le créneau le plus loin des joueurs et des bots déjà placés
export function postX(sim, me) {
  const taken = [], slots = [-8.5, -4.2, 0, 4.2, 8.5];
  for (const q of sim.players.values()) if (!q.bot) taken.push(Math.max(-10, Math.min(10, q.x)));
  for (const q of sim.players.values()) {
    if (!q.bot) continue;
    let best = 0, bd = -1;
    for (const x of slots) { const d = taken.length ? Math.min(...taken.map((t) => Math.abs(t - x))) : 10 - Math.abs(x); if (d > bd + 0.01) { bd = d; best = x; } }
    if (q === me) return best;
    taken.push(best);
  }
  return 0;
}

export function botInput(sim, b, dt) {
  const p = b.p, R = sim.rng, out = { mx: 0, mz: 0, ay: Math.PI, sc: b.sc, dc: b.dc, ec: b.ec, gc: b.gc, cc: b.cc, form: 0, hold: false };
  if (!sim.players.has(p.id) || sim.ph !== 'wave') return out;
  b.cd -= dt; b.dodge -= dt;
  const live = sim.crowd.filter((c) => c.k !== CK.MAMIE && c.y <= 0.3 && (c.st === CS.WALK || c.st === CS.DIZZY || c.st === CS.STEAL || c.st === CS.TELL || c.st === CS.RUSH));
  const boss = sim.boss && !sim.boss.gone && sim.boss.st !== 'dead' ? sim.boss : null, vip = sim.obj && sim.obj.k === 'vip' ? sim.obj : null;
  const post = { x: postX(sim, p), z: vip ? vip.z - 3.5 : MAP.LINE_Z - 2 };
  let goal = post, aim = null, act = '';
  if (p.carry >= 0) {
    // lancer dès qu'on est à portée
    if (dist(p, VAN) < throwRange(p) - 1) { aim = VAN; act = 'throw'; } else goal = VAN;
  } else {
    const down = sim.crowd.filter((c) => c.st === CS.DOWN && c.y <= 0.3 && KINDS[c.k].bad && !c.thrown && dist(c, p) < 11).sort((x, y) => dist(x, p) - dist(y, p))[0];
    let th = null, ts = 1e9;
    for (const c of live) { const s = dist(c, p) - (KINDS[c.k].bad ? 3 : 0) - (c.loot ? 6 : 0) + Math.abs(c.x - post.x) * 0.35 - (c.z - post.z) * 0.25; if (s < ts) { ts = s; th = c; } }
    if (down && (!th || dist(down, p) < 7)) { goal = down; aim = down; if (dist(down, p) < 1.7) act = 'grab'; }
    else if (boss && boss.st === 'stuck' && dist(boss, p) < 16) { goal = boss; aim = boss; if (dist(boss, p) < boss.r + 2) act = 'bash'; }
    else if (th && (dist(th, p) < 6 || th.z > post.z - 6 || th.loot)) { aim = th; if (dist(th, p) > 1.7) goal = th; if (dist(th, p) < 2.6) act = 'bash'; }
  }
  // s'écarter : un costaud qui prend son élan, un boss qui vise
  const threat = live.find((c) => (c.st === CS.TELL || c.st === CS.RUSH) && dist(c, p) < 9 && c.k === CK.BRUTE) || (boss && ((boss.st === 'rush' && dist(boss, p) < 9) || ((boss.st === 'jump' || boss.st === 'tell') && Math.hypot(boss.tx - p.x, boss.tz - p.z) < 4.4)) ? boss : null);
  if (threat && b.dodge <= 0) { const cx = threat === boss && boss.k !== 'tracteur' ? boss.tx : threat.x, s = Math.sign(p.x - cx) || 1; b.ddx = Math.abs(p.x) > 11 ? -Math.sign(p.x) : s; b.ddz = 0.35; b.dodge = 0.6; if (R.next() > b.L.aim) b.dc++; }
  if (b.dodge > 0) { out.mx = b.ddx; out.mz = b.ddz; } else {
    let dx = goal.x - p.x, dz = goal.z - p.z; const d = Math.hypot(dx, dz);
    if (d > 0.5) { dx /= d; dz /= d; for (const q of [...sim.obs, { ...VAN, r: 1.7 }, { x: sim.truck.x, z: sim.truck.z, r: 2.6 }, ...sim.crowd.filter((c) => c.k === CK.MAMIE).map((c) => ({ x: c.x, z: c.z, r: 1 }))]) { const ox = q.x - p.x, oz = q.z - p.z, od = Math.hypot(ox, oz); if (q.x === goal.x || od > q.r + 1.8 || ox * dx + oz * dz < 0) continue; const s = -(Math.sign(ox * dz - oz * dx) || 1), w = 1.4 * (1 - (od - q.r) / 1.8), hx = dx; dx += dz * s * w; dz -= hx * s * w; } out.mx = Math.max(-1, Math.min(1, dx)); out.mz = Math.max(-1, Math.min(1, dz)); }
  }
  if (aim) { out.ay = Math.atan2(aim.x - p.x, aim.z - p.z) + (R.next() - 0.5) * b.L.aim; out.ad = dist(aim, p); }
  if (b.cd <= 0) {
    b.cd = b.L.react * (0.7 + R.next() * 0.6);
    const mamie = sim.crowd.some((c) => c.k === CK.MAMIE && dist(c, p) < 3.4);
    if (act === 'throw' || act === 'grab') b.ec++;
    else if (act === 'bash' && !mamie) b.sc++;
    const near = live.filter((c) => dist(c, p) < 5).length;
    if (near > 6 && p.chargeCd <= 0) b.cc++;
    if (near > 9 && p.gasN > 0 && R.chance(0.15)) { b.gc++; out.ad = 5; }
    if (near > 5 && p.dashCd <= 0 && !mamie && R.chance(0.4) && aim) { out.mx = Math.sin(out.ay); out.mz = Math.cos(out.ay); b.dc++; }
  }
  Object.assign(out, { sc: b.sc, dc: b.dc, ec: b.ec, gc: b.gc, cc: b.cc });
  return out;
}
