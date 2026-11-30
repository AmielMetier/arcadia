// CRS vs Manifs — tests du moteur (sans DOM) : node tools/test-cordon.mjs
import { Sim, DT, MAP, VAN, CK, CS, INTRO_T, formSlots, waveMix, shopCost, SHOP_KEYS } from '../cordon/engine/sim.js';
import { makeBot, botInput } from '../cordon/engine/bots.js';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('  ✗ ' + msg); } };
const section = (t) => console.log('— ' + t);
const run = (sim, sec, bots = []) => { for (let i = 0; i < Math.round(sec / DT); i++) { for (const b of bots) sim.setInput(b.p.id, botInput(sim, b, DT)); sim.step(DT); } };
const calm = (sim) => { sim.ph = 'wave'; sim.pt = 0; sim.toSpawn = { pac: 0, cas: 0, dur: 1, t: 0, total: 0, done: 0 }; };
const IN = { mx: 0, mz: 0, ay: Math.PI, sc: 0, bc: 0, ec: 0, gc: 0, cc: 0 };

section('formations');
for (let f = 0; f < 4; f++) for (const k of [1, 4, 8]) { const s = formSlots(f, k); ok(s.length === k && s.every(([a, b]) => Number.isFinite(a) && Number.isFinite(b)), `formation ${f} × ${k}`); }
ok(waveMix(1, 1).cas >= 1 && waveMix(5, 4).pac > waveMix(1, 1).pac, 'les vagues grossissent');

section('départ et vague 1');
{
  const sim = new Sim({ seed: 7 });
  const p = sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  ok(sim.agents.length === 4, '4 agents au départ');
  sim.start(); run(sim, 3.2);
  ok(sim.ph === 'wave' && sim.wave === 1, 'la vague 1 démarre');
  run(sim, 5);
  ok(sim.crowd.length > 0, 'la foule arrive');
  ok(sim.agents.every((a) => Math.hypot(a.x - p.x, a.z - p.z) < 4), 'les agents suivent leur chef');
}

section('cinématique');
{
  const sim = new Sim({ seed: 7 });
  sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  sim.start({ intro: true });
  ok(sim.ph === 'intro' && sim.pt === INTRO_T, 'la partie commence par la cinématique');
  run(sim, INTRO_T - 1);
  ok(sim.ph === 'intro' && sim.crowd.length === 0, 'personne ne bouge pendant la cinématique');
  run(sim, 1.2);
  ok(sim.ph === 'count', 'puis le décompte');
  const s2 = new Sim({ seed: 7 }); s2.addPlayer({ id: 1, name: 'A', color: '#f00' }); s2.start({ intro: true }); run(s2, 2);
  s2.skipIntro();
  ok(s2.ph === 'count' && s2.drainEvents().some((e) => e.e === 'skip'), 'on peut la passer');
}

section('poussée, matraque, interpellation');
{
  const sim = new Sim({ seed: 3 });
  const p = sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  calm(sim); sim.agents = [];
  p.x = 0; p.z = 0; p.yaw = Math.PI;
  const pac = sim.addCrowd(CK.PAC, 0, -1.2);
  sim.setInput(1, IN); sim.step(DT);
  sim.setInput(1, { ...IN, sc: 1 }); sim.step(DT);
  run(sim, 0.3);
  ok(pac.z < -1.8, 'la poussée fait reculer');
  ok(sim.tension === 0, 'pousser un pacifique ne fâche personne');
  pac.x = 0; pac.z = -1; pac.st = CS.WALK; p.batonCd = 0;
  sim.setInput(1, { ...IN, sc: 1, bc: 1 }); sim.step(DT);
  ok(p.bavures === 1 && sim.tension >= 6, 'matraquer un pacifique est une bavure');
  sim.crowd = []; sim.tension = 0;
  const cas = sim.addCrowd(CK.CAS, 0, -1.1);
  let bc = 1; run(sim, 0.6);
  for (let k = 0; k < 3; k++) { cas.x = 0; cas.z = -1.1; if (cas.st !== CS.DOWN) cas.st = CS.WALK; sim.setInput(1, { ...IN, sc: 1, bc: ++bc }); sim.step(DT); run(sim, 0.6); }
  ok(cas.st === CS.DOWN, 'trois coups mettent un casseur à terre');
  p.x = cas.x; p.z = cas.z + 0.8;
  sim.setInput(1, { ...IN, sc: 1, bc, ec: 1 }); sim.step(DT);
  ok(p.carry === cas.id && cas.st === CS.CARRIED, 'E interpelle');
  p.x = VAN.x + VAN.w / 2 + 0.8; p.z = VAN.z;
  const cr = sim.credits;
  sim.setInput(1, { ...IN, sc: 1, bc, ec: 2 }); sim.step(DT);
  ok(p.arrests === 1 && sim.credits === cr + 30 && !sim.crowd.includes(cas), 'E au fourgon : interpellation comptée');
}

section('camion à eau');
{
  const sim = new Sim({ seed: 4 });
  const p = sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  calm(sim);
  p.x = sim.truck.x - 2.5; p.z = sim.truck.z;
  const inp = { ...IN, ay: undefined };
  sim.setInput(1, inp); sim.step(DT);
  sim.setInput(1, { ...inp, ec: 1 }); sim.step(DT);
  ok(sim.truck.driver === 1, 'on monte dans le camion');
  const z0 = sim.truck.z;
  sim.setInput(1, { ...inp, ec: 1, mz: -1 }); run(sim, 2);
  ok(sim.truck.z < z0 - 2, 'le camion avance');
  const c = sim.addCrowd(CK.PAC, sim.truck.x, sim.truck.z - 7);
  const cz = c.z;
  sim.setInput(1, { ...inp, ec: 1, fire: true, ay: Math.PI }); run(sim, 0.8);
  ok(c.z < cz - 0.8 && sim.truck.water < sim.waterCap(), 'la lance repousse et vide la citerne');
  sim.setInput(1, { ...inp, ec: 2 }); sim.step(DT);
  ok(sim.truck.driver == null, 'on redescend');
}

section('grenade, cailloux, percée');
{
  const sim = new Sim({ seed: 5 });
  const p = sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  calm(sim);
  p.x = 0; p.z = 0;
  const cs = [0, 1, 2].map((k) => sim.addCrowd(CK.PAC, k - 1, -7));
  sim.setInput(1, IN); sim.step(DT);
  sim.setInput(1, { ...IN, gc: 1, ad: 7 }); run(sim, 1.2);
  ok(p.gasN === 1 && sim.gas.length === 1, 'la grenade part');
  ok(cs.some((c) => c.st === CS.FLEE || c.st === CS.LEAVE), 'la fumée fait reculer');
  sim.crowd = [];
  const a = sim.agents[0];
  const cas = sim.addCrowd(CK.CAS, 0, -10);
  a.x = 0; a.z = -2; a.vx = a.vz = 0; a.yaw = 0; // dos tourné à la foule
  sim.throwStone(cas, a);
  let downEv = false;
  for (let i = 0; i < 120; i++) { sim.agents.forEach((q) => { q.yaw = 0; }); if (a.stun <= 0) { a.x = 0; a.z = -2; } cas.x = 0; cas.z = -10; cas.vx = cas.vz = 0; sim.step(DT); if (sim.drainEvents().some((e) => e.e === 'agentDown')) downEv = true; }
  ok(downEv, 'un caillou dans le dos fait tomber un agent');
  sim.crowd = []; sim.tension = 0;
  Object.assign(sim.addCrowd(CK.CAS, 3, MAP.GATE_Z - 0.2), { vz: 3, mode: 1, modeT: 9 });
  run(sim, 0.3);
  ok(sim.tension >= 7 && sim.stats.breaches >= 1, `une percée fait monter la tension (${sim.tension}, ${sim.stats.breaches})`);
}

section('chef IA (numéro négatif)');
{
  const sim = new Sim({ seed: 2 });
  sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  const b = makeBot(sim, sim.addPlayer({ id: -1, name: 'IA', color: '#0f0' }));
  sim.start(); run(sim, 4, [b]);
  ok(sim.truck.driver == null && Math.hypot(b.p.x - sim.truck.x, b.p.z - sim.truck.z) > 2, 'le chef IA ne se confond pas avec le conducteur du camion');
}

section('vols planés et slogans');
{
  const sim = new Sim({ seed: 12 });
  const p = sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  calm(sim);
  p.x = 0; p.z = 0;
  const c = sim.addCrowd(CK.PAC, 0, -1.5);
  const a = sim.agents[0]; a.x = 0; a.z = -0.6; a.rush = 0.5; a.rx = 0; a.rz = -1; a.yaw = Math.PI;
  sim.agents = [a];
  let flew = false, landed = false;
  for (let i = 0; i < 120; i++) { sim.step(DT); if (c.y > 0.5) flew = true; for (const e of sim.drainEvents()) if (e.e === 'plop') landed = true; }
  ok(flew && landed && c.y === 0, 'une charge fait voler le manifestant, qui retombe');
  const s2 = new Sim({ seed: 13 });
  s2.addPlayer({ id: 1, name: 'A', color: '#f00' });
  calm(s2);
  for (let k = 0; k < 6; k++) s2.addCrowd(CK.PAC, k - 3, 0);
  s2.addCrowd(CK.CAS, 5, -2);
  const evs = [];
  for (let i = 0; i < 60 * 12; i++) { s2.step(DT); evs.push(...s2.drainEvents()); }
  ok(evs.some((e) => e.e === 'chant' && Number.isInteger(e.s)), 'la foule scande');
  ok(evs.some((e) => e.e === 'taunt'), 'les casseurs provoquent');
  ok(JSON.stringify(s2.snapshot()).length > 0 && s2.snapshot().C.length % 6 === 0, 'la hauteur part dans l\'instantané');
}

section('boutique');
{
  const sim = new Sim({ seed: 6 });
  sim.addPlayer({ id: 1, name: 'A', color: '#f00' }); sim.addPlayer({ id: 2, name: 'B', color: '#00f' });
  sim.ph = 'break'; sim.credits = 1000;
  ok(sim.buy(1, 'agent') && sim.agents.length === 10, 'un agent de plus par section');
  ok(sim.buy(2, 'casque') && sim.lv.casque === 1, 'casques');
  sim.tension = 50; ok(sim.buy(1, 'renfort') && sim.tension === 25, 'médiateurs');
  sim.credits = 0; ok(!sim.buy(1, 'lacry'), 'pas de crédit, pas d\'achat');
  ok(SHOP_KEYS.every((k) => shopCost(sim, k) != null), 'chaque article a un prix');
  sim.ph = 'wave'; sim.credits = 999; ok(!sim.buy(1, 'lacry'), 'pas d\'achat pendant la vague');
}

section('instantané et reprise');
{
  const sim = new Sim({ seed: 8 });
  const p = sim.addPlayer({ id: 1, name: 'A', color: '#f00' });
  const bots = [makeBot(sim, p)];
  sim.start(); run(sim, 15, bots);
  const json = JSON.stringify(sim.snapshot());
  ok(json.length < 8000, `instantané compact (${json.length} octets, ${sim.crowd.length} manifestants)`);
  const copy = Sim.restore(JSON.parse(JSON.stringify(sim.dump())));
  ok(copy.crowd.length === sim.crowd.length && copy.agents.length === sim.agents.length && copy.wave === sim.wave, 'dump / restore');
  run(copy, 2);
  ok(copy.t > sim.t, 'la copie repart');
}

section('parties entre bots');
for (const np of [1, 2, 4]) {
  const sim = new Sim({ seed: 100 + np });
  const bots = [];
  for (let i = 0; i < np; i++) bots.push(makeBot(sim, sim.addPlayer({ id: i + 1, name: 'B' + i, color: '#888' }), 'expert'));
  sim.start();
  let t = 0, maxCrowd = 0, cost = 0;
  while (sim.ph !== 'over' && t < 900) {
    if (sim.ph === 'break') { for (const k of ['agent', 'bouclier', 'casque', 'lacry', 'renfort']) sim.buy(1, k); for (const b of bots) sim.setReady(b.p.id, true); }
    const t0 = performance.now();
    run(sim, 1, bots);
    cost = Math.max(cost, (performance.now() - t0) / 60);
    maxCrowd = Math.max(maxCrowd, sim.crowd.length);
    t++;
    if (sim.crowd.concat(sim.agents).some((o) => !Number.isFinite(o.x) || !Number.isFinite(o.z))) { ok(false, 'position non finie'); break; }
  }
  const s = sim.stats;
  console.log(`  ${np} bot(s) : vague ${sim.wave} en ${t} s, ${s.arrests} interpellations, ${s.breaches} percées, ${s.dispersed} dispersés, ${s.bavures} bavures, foule max ${maxCrowd}, pas max ${cost.toFixed(2)} ms`);
  ok(sim.wave >= 2, `${np} bot(s) passent la première vague`);
  ok(cost < 8, 'un pas de simulation reste léger');
}

console.log(fails ? `${fails} échec(s) sur ${n}` : `ok : ${n} vérifications`);
process.exit(fails ? 1 : 0);
