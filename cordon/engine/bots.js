// CRS vs Manifs — chefs de section tenus par l'ordinateur : mêmes entrées qu'un joueur (botInput renvoie ce qu'enverrait un clavier).
// Le bot garde sa place sur la ligne, pousse ce qui arrive, frappe les casseurs, ramène les interpellés au fourgon,
// lance une grenade quand la foule s'entasse, charge quand la ligne plie. Il évite de frapper les pacifiques.
import { MAP, VAN, CK, CS } from './sim.js';

const LEVEL = { facile: { react: 0.45, aim: 0.5 }, normal: { react: 0.25, aim: 0.25 }, expert: { react: 0.1, aim: 0.1 } };

export function makeBot(sim, p, level = 'normal') {
  const L = LEVEL[level] || LEVEL.normal;
  p.bot = true;
  const b = { p, L, sc: 0, bc: 0, ec: 0, gc: 0, cc: 0, cd: 0, post: null, form: 0 };
  return b;
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// sa place sur la ligne : les chefs IA, dans l'ordre, prennent le créneau le plus loin des joueurs et des IA déjà placées
export function postX(sim, me) {
  const taken = [], slots = [-9.5, -4.75, 0, 4.75, 9.5];
  for (const q of sim.players.values()) if (!q.bot) taken.push(Math.max(-11, Math.min(11, q.x)));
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
  const p = b.p, inp = { mx: 0, mz: 0, ay: Math.PI, sc: b.sc, bc: b.bc, ec: b.ec, gc: b.gc, cc: b.cc, form: b.form, hold: false };
  if (!sim.players.has(p.id)) return inp;
  if (sim.truck.driver === p.id) { if ((b.cd -= dt) <= 0) { b.cd = 1; b.ec++; } inp.ec = b.ec; return inp; }
  // sa place : réparti sur la largeur de l'avenue selon son rang
  const post = { x: postX(sim, p), z: MAP.LINE_Z - 2.5 };
  b.cd -= dt;
  let goal = post;
  if (p.carry >= 0) goal = { x: VAN.x + 2.2, z: VAN.z };
  else {
    const down = sim.crowd.filter((c) => c.st === CS.DOWN && dist(c, p) < 9);
    if (down.length) goal = down.sort((a, c) => dist(a, p) - dist(c, p))[0];
  }
  // viser : la menace la plus proche devant
  let th = null, ts = 1e9, td = 1e9;
  for (const c of sim.crowd) {
    if (c.st === CS.DOWN || c.st === CS.CARRIED || c.st === CS.LEAVE) continue;
    const dd = dist(c, p), sc = dd - (c.k === CK.CAS ? 1.5 : 0);
    if (sc < ts) { ts = sc; td = dd; th = c; }
  }
  // un casseur à portée : on va le chercher (sans quitter la ligne de plus de 5 m)
  if (goal === post && th && th.k === CK.CAS && td < 6 && Math.abs(th.z - post.z) < 5) goal = { x: th.x, z: th.z + 0.9 };
  const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz);
  if (d > 0.6) { inp.mx = dx / d; inp.mz = dz / d; }
  if (th) inp.ay = Math.atan2(th.x - p.x, th.z - p.z) + (Math.random() - 0.5) * b.L.aim;
  if (b.cd <= 0) {
    b.cd = b.L.react + Math.random() * b.L.react;
    if (p.carry >= 0 && sim.nearVan(p.x, p.z) < 1.5) b.ec++;
    else if (p.carry < 0 && goal.st === CS.DOWN && d < 1.2) b.ec++;
    else if (th && td < 1.6 && th.k === CK.CAS) b.bc++;
    else if (th && td < 2) b.sc++;
    // grenade : beaucoup de monde devant
    if (p.gasN > 0 && th) {
      const near = sim.crowd.filter((c) => c.st === CS.WALK && dist(c, p) < 9 && c.z < p.z).length;
      if (near > 14 && Math.random() < 0.15) { b.gc++; inp.ad = Math.min(9, Math.max(4, td + 2)); }
    }
    // charge : la ligne plie (la foule a dépassé sa place)
    const past = sim.crowd.filter((c) => c.st === CS.WALK && c.z > post.z + 1 && Math.abs(c.x - post.x) < 6).length;
    if (past > 3 && p.chargeCd <= 0) b.cc++;
  }
  Object.assign(inp, { sc: b.sc, bc: b.bc, ec: b.ec, gc: b.gc, cc: b.cc });
  return inp;
}
