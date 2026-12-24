// CRS vs Manifs — tests du moteur (sans DOM) : node tools/test-cordon.mjs [graines par config]
import { Sim, DT, CS, PF, INTRO_T, TITLE_T, landing, comboMult } from '../cordon/engine/sim.js';
import { MAP, VAN, CK, KINDS, MISSIONS, QUARTIERS, PERKS, PERK_KEYS, formSlots, mixOf } from '../cordon/engine/missions.js';
import { decode } from '../cordon/engine/etat.js';
import { makeBot, botInput } from '../cordon/engine/bots.js';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('  ✗ ' + msg); } };
const section = (t) => console.log('— ' + t);
const run = (s, sec, bots = []) => { for (let i = 0; i < Math.round(sec / DT); i++) { for (const b of bots) s.setInput(b.p.id, botInput(s, b, DT)); s.step(DT); } };
// une vague vide : le terrain est à nous
const arena = (np = 1, seed = 5) => {
  const s = new Sim({ seed }); for (let i = 1; i <= np; i++) s.addPlayer({ id: i, name: 'J' + i, color: '#f00' });
  s.start(); s.startWave(); s.queue = []; s.crowd = []; s.wt = 0; s.drainEvents();
  s.judge = () => {}; s.agents = []; const p = s.players.get(1); p.x = 0; p.z = 0; return { s, p };
};
const IN = { mx: 0, mz: 0, ay: Math.PI, ad: 9, sc: 0, dc: 0, ec: 0, gc: 0, cc: 0, form: 0, hold: false };
const press = (s, o) => { s.setInput(1, { ...IN, ...s.last, ...o }); s.last = { ...s.last, ...o }; s.step(DT); };
const first = (s) => { s.last = {}; s.setInput(1, IN); s.step(DT); };
const still = (c) => Object.assign(c, { sp: 0, cd: 99, mt: 99, pat: 99 });

section('données');
ok(MISSIONS.length === 9 && [2, 5, 8].every((i) => MISSIONS[i].boss), 'neuf missions, un boss toutes les trois');
ok(MISSIONS.every((m) => QUARTIERS[m.q] && m.titre && m.but && m.astuce), 'chaque mission a son quartier et ses textes');
for (let f = 0; f < 3; f++) for (const k of [1, 4, 9]) ok(formSlots(f, k).length === k && formSlots(f, k).flat().every(Number.isFinite), `formation ${f} × ${k}`);
ok(mixOf(5, 4).length > mixOf(5, 1).length && mixOf(14, 1).length > mixOf(5, 1).length, 'plus de monde à plusieurs, et au deuxième tour');
ok(QUARTIERS.every((q) => q.obs.every((o) => Math.hypot(o.x - VAN.x, o.z - VAN.z) > o.r + VAN.r + 1.5)), 'rien ne bouche le fourgon');

section('coup de bouclier');
{
  const { s, p } = arena(); first(s);
  const c = still(s.addCrowd(CK.PAC, 0, -1.6)); press(s, { sc: 1 }); run(s, 0.5);
  ok(c.z < -2.6 && s.pat === 100 && p.combo === 1, 'le pacifiste recule, le préfet ne dit rien, la série commence');
  s.crowd = []; const b = still(s.addCrowd(CK.CAS, 0, -1.5)); let k = 1;
  for (let i = 0; i < 3; i++) { b.x = p.x; b.z = p.z - 1.5; b.y = 0; press(s, { sc: ++k }); run(s, 0.5); }
  ok(b.st === CS.DOWN && p.kos === 1, 'trois coups et le casseur est par terre');
}
section('attraper et lancer');
{
  const { s, p } = arena(); p.x = -1; p.z = 1; first(s);
  const c = s.addCrowd(CK.CAS, -0.5, 0); c.st = CS.DOWN; c.t = 9;
  press(s, { ec: 1 }); ok(p.carry === c.id && c.st === CS.HELD, 'on attrape le casseur');
  const yaw = Math.atan2(VAN.x - p.x, VAN.z - p.z), d = Math.hypot(VAN.x - p.x, VAN.z - p.z);
  ok(landing(p, yaw, d + 1.5).van && !landing(p, 0, 5).van, 'viser à peu près le fourgon suffit');
  press(s, { ec: 2, ay: yaw, ad: d }); ok(p.carry < 0 && c.thrown, 'on le lance'); run(s, 1.6);
  ok(p.arrests === 1 && s.stats.far === 1 && !s.crowd.includes(c) && p.score >= 250, 'panier à trois points');
  const v = s.addCrowd(CK.PAC, p.x, p.z - 1); v.st = CS.DOWN; v.t = 9; press(s, { ec: 3 }); press(s, { ec: 4 }); run(s, 1.6);
  ok(p.bavures === 1 && s.pat < 100 && p.arrests === 1, 'un pacifiste au fourgon : bavure');
  s.crowd = []; const h = s.addCrowd(CK.CAS, p.x, p.z - 1); h.st = CS.DOWN; h.t = 9; const q = [-1, 0, 1, 2].map((i) => still(s.addCrowd(CK.PAC, i * 0.9, -9)));
  p.x = 0; p.z = 0; h.x = 0; h.z = -1; press(s, { ec: 5, ay: Math.PI, ad: 9 }); press(s, { ec: 6 }); run(s, 1.2);
  ok(q.filter((o) => o.st === CS.DOWN || o.y > 0).length >= 3, 'lancé dans le tas, il fait un strike');
}
section('percée');
{
  const { s, p } = arena(); first(s);
  const l = [0, 1, 2, 3, 4].map((i) => still(s.addCrowd(CK.PAC, (i % 2) * 0.5, -1.5 - i * 0.6)));
  press(s, { dc: 1, mz: -1 }); run(s, 0.12);
  ok(p.z < -1 && p.inv > 0, 'on fonce, et rien ne nous arrête');
  let air = false; for (let i = 0; i < 30; i++) { s.step(DT); if (l.some((c) => c.y > 0.4)) air = true; }
  ok(air && s.drainEvents().some((e) => e.e === 'pts' && e.label === 'STRIKE'), 'les manifestants décollent, strike à cinq');
  const z = p.z; press(s, { dc: 2, mz: -1 }); ok(p.dashT <= 0 && Math.abs(p.z - z) < 0.3, 'pas deux percées de suite');
}
section('Mamie, costaud, meneur, trottinette');
{
  let { s, p } = arena(); first(s);
  s.addCrowd(CK.MAMIE, 0, -1.4); press(s, { sc: 1 }); ok(p.stun > 0 && p.bavures === 1 && s.pat < 100, 'on ne touche pas à Mamie : coup de sac');
  ({ s, p } = arena()); first(s);
  const b = s.addCrowd(CK.BRUTE, 0, -7); b.cd = 0; let tell = false, rush = false, dizzy = false; p.x = 0;
  for (let i = 0; i < 60 * 5; i++) { if (rush) p.x = 6; s.step(DT); tell ||= b.st === CS.TELL; rush ||= b.st === CS.RUSH; dizzy ||= b.st === CS.DIZZY; }
  ok(tell && rush && dizzy, 'le costaud prévient, fonce, et finit sonné');
  ({ s, p } = arena()); first(s);
  const m = still(s.addCrowd(CK.MEGA, 0, -1.4)); m.hp = 1; const f = [2, 3, 4].map((x) => still(s.addCrowd(CK.PAC, x, -3))); press(s, { sc: 1 });
  ok(f.every((c) => c.st === CS.LEAVE), 'sans meneur, les autres rentrent chez eux');
}
section('fumigène, bananes, foin, tarte, chien');
{
  let { s, p } = arena(); first(s);
  const c = still(s.addCrowd(CK.PAC, 0, -7)); c.sp = 2; press(s, { gc: 1, ad: 7 }); run(s, 1.4); ok(p.gasN === 1 && c.z < -7.4, 'la fumée fait reculer');
  ({ s, p } = arena()); p.perks.banane = 1; first(s); press(s, { dc: 1, mz: -1 }); run(s, 0.4); ok(s.bananas.length >= 2, 'la percée sème des peaux');
  const g = s.addCrowd(CK.PAC, s.bananas[0].x, s.bananas[0].z); s.step(DT); ok(g.y > 0, 'et ça glisse');
  ({ s, p } = arena()); first(s); s.bales.push({ id: 900, x: 0, z: -2, vx: 0, vz: 0, roll: 0, by: null, life: 20 }); const h = still(s.addCrowd(CK.CAS, 0, -7)); press(s, { sc: 1 }); run(s, 0.8); ok(h.hp < 3, 'la botte de foin roule sur le casseur');
  ({ s, p } = arena()); p.perks.tarte = 2; first(s); const t = still(s.addCrowd(CK.CAS, 0, -7)); press(s, { sc: 1 }); run(s, 0.5); press(s, { sc: 2 }); run(s, 0.8); ok(t.hp < 3, 'la tarte arrive à destination');
  ({ s, p } = arena()); p.perks.chien = 1; s.fitAgents(); s.agents = []; first(s); const k = s.addCrowd(CK.CAS, 3, -4); k.st = CS.DOWN; k.t = 20; run(s, 9); ok(p.arrests === 1, 'Rex rapporte le casseur');
}
section('camion');
{
  const { s, p } = arena(); first(s); p.x = s.truck.x - 2.8; p.z = s.truck.z; press(s, { ec: 1 }); ok(s.truck.driver === 1, 'on monte');
  const z = s.truck.z; press(s, { mz: -1 }); run(s, 1.5); ok(s.truck.z < z - 3, 'il avance');
  const c = still(s.addCrowd(CK.PAC, s.truck.x, s.truck.z - 6)), cz = c.z; press(s, { mz: 0, fire: true }); run(s, 0.8); ok(c.z < cz - 1 && s.truck.water < 100, 'la lance repousse');
  press(s, { ec: 2, fire: false }); ok(s.truck.driver == null && Math.hypot(p.x - s.truck.x, p.z - s.truck.z) > 1.5, 'on descend à côté');
}
section('boss');
for (const [w, k] of [[3, 'tracteur'], [6, 'sono'], [9, 'canard']]) {
  const s = new Sim({ seed: 3 }); const p = s.addPlayer({ id: 1, name: 'A', color: '#f00' }); s.start({ at: w }); s.startWave(); s.queue = [];
  const seen = new Set(); p.inv = 1e9;
  for (let i = 0; i < 60 * 30; i++) { s.pat = 100; s.step(DT); if (s.boss) seen.add(s.boss.st); }
  ok(s.boss.k === k && seen.has('tell') && seen.has('stuck') && Number.isFinite(s.boss.x + s.boss.z), `${k} : il prévient avant, il est vulnérable après (${[...seen].join(', ')})`);
  while (s.boss && s.boss.hp > 0) s.hurtBoss(5, p); for (let i = 0; i < 60 && s.ph === 'wave'; i++) run(s, 1);
  ok(s.ph !== 'wave', `${k} vaincu, la mission se termine`);
}
section('objectifs');
{
  let s = new Sim({ seed: 4 }); s.addPlayer({ id: 1, name: 'A', color: '#f00' }); s.start({ at: 4 }); s.startWave(); s.players.get(1).x = -14; s.agents = []; run(s, 45);
  ok(s.obj.k === 'vol' && s.obj.stock < 10 && s.stats.breaches >= 0, 'sans personne, les croissants partent');
  s = new Sim({ seed: 4 }); s.addPlayer({ id: 1, name: 'A', color: '#f00' }); s.start({ at: 8 }); s.startWave(); s.queue = []; s.spawn = () => {}; run(s, 32);
  ok(s.obj.done, 'la voie est libre : le ministre passe');
}
section('déroulé, améliorations');
{
  const s = new Sim({ seed: 9 }); s.addPlayer({ id: 1, name: 'A', color: '#f00' }); s.addPlayer({ id: 2, name: 'B', color: '#00f' });
  s.start({ intro: true }); run(s, INTRO_T - 1); ok(s.ph === 'intro', 'cinématique'); s.skipIntro(); ok(s.ph === 'title' && s.wave === 1, 'on peut la passer');
  run(s, TITLE_T + 0.1); ok(s.ph === 'wave', 'la mission commence'); s.endWave(); ok(s.ph === 'break', 'puis le choix');
  const p = s.players.get(1); ok(p.offer.length === 3 && new Set(p.offer).size === 3 && !s.choose(1, 'nimporte'), 'trois améliorations différentes, et pas une autre');
  ok(s.choose(1, p.offer[0]) && !s.choose(1, p.offer[1]), 'une seule par pause'); s.choose(2, s.players.get(2).offer[0]); run(s, 2); ok(s.ph === 'title' && s.wave === 2, 'tout le monde a choisi : on enchaîne');
  for (const k of PERK_KEYS) { p.perks[k] = PERKS[k].max; } ok(s.makeOffer(p).length <= 1, 'une amélioration au maximum ne revient plus');
  s.start({ at: 9 }); s.wave = 9; s.endWave(); ok(s.ph === 'over' && s.win, 'neuf missions : victoire');
  ok(comboMult(0) === 1 && comboMult(999) === 5, 'multiplicateur de 1 à 5');
}
section('instantané et reprise');
{
  const s = new Sim({ seed: 8 }); const bots = [1, 2, 3].map((i) => makeBot(s, s.addPlayer({ id: i === 3 ? -1 : i, name: 'B' + i, color: '#888888' })));
  s.start({ at: 5 }); let big = 0, bad = 0;
  for (let i = 0; i < 40; i++) {
    run(s, 1, bots); const a = JSON.stringify(s.snapshot()); big = Math.max(big, a.length); const v = decode(JSON.parse(a), JSON.parse(a), 0, 1);
    for (const c of v.crowd) { const o = s.crowd.find((q) => q.id === c.id); if (!o || o.k !== c.k || o.st !== c.st || Math.abs(o.x - c.x) > 0.06 || Math.abs(Math.max(0, o.y) - c.y) > 0.06) bad++; }
    if (v.me.id !== 1 || v.agents.length !== s.agents.length) bad++;
  }
  ok(!bad, 'ce qui est décodé est ce qui a été envoyé'); ok(big < 7000, `instantané compact (${big} octets au plus)`);
  const c = Sim.restore(JSON.parse(JSON.stringify(s.dump()))); ok(c.crowd.length === s.crowd.length && c.wave === s.wave && c.players.size === 3, 'reprise par un nouvel hôte');
  const nb = [...c.players.values()].map((p) => makeBot(c, p)); run(c, 20, nb); ok(c.t > s.t + 19, 'et la partie continue');
  c.removePlayer(1); run(c, 2, nb.slice(1)); ok(c.players.size === 2 && c.agents.every((a) => a.owner !== 1), 'un joueur part, sa section aussi');
}

section('campagnes entières entre bots');
const SEEDS = +process.argv[2] || 2;
for (const [np, level] of [[1, 'normal'], [2, 'normal'], [4, 'normal'], [1, 'facile'], [2, 'expert']]) {
  const res = []; let cost = 0, steps = 0, stuck = 0;
  for (let q = 0; q < SEEDS; q++) {
    const s = new Sim({ seed: 100 + q * 31 + np, level }); const bots = [];
    for (let i = 0; i < np; i++) bots.push(makeBot(s, s.addPlayer({ id: i + 1, name: 'B', color: '#888888' }), 'normal'));
    s.start(); let t = 0; const dur = []; let w = 0, t0 = 0;
    while (s.ph !== 'over' && t < 1500) {
      if (s.ph === 'break') for (const b of bots) s.choose(b.p.id, b.p.offer[0]);
      const a = performance.now(); run(s, 1, bots); cost += performance.now() - a; steps += 60; t++;
      if (s.wave !== w) { if (w) dur.push(t - t0); t0 = t; w = s.wave; }
      if (t - t0 > 220) { stuck++; console.log('    bloqué', s.wave, s.ph, s.queue.length, s.crowd.slice(0, 4).map((c) => [c.k, c.st, c.x | 0, c.z | 0, c.pat | 0]), s.boss && [s.boss.st, s.boss.hp], s.obj); break; }
      if (s.crowd.concat(s.agents, [...s.players.values()]).some((o) => !Number.isFinite(o.x + o.z))) { ok(false, 'position impossible'); break; }
    }
    res.push(`${s.win ? 'gagné' : 'mission ' + s.wave} en ${Math.round(t / 60)} min (${s.score} pts, ${s.stats.arrests} embarqués dont ${s.stats.far} de loin, ${s.stats.breaches} percées ; ${dur.join('/')} s)`);
  }
  console.log(`  ${np} chef(s), ${level} : ${res.join(' · ')} · pas moyen ${(cost / steps).toFixed(3)} ms`);
  ok(!stuck, 'aucune mission ne reste bloquée'); ok(cost / steps < 3, 'un pas reste léger');
}
console.log(fails ? `${fails} échec(s) sur ${n}` : `ok : ${n} vérifications`);
process.exit(fails ? 1 : 0);
