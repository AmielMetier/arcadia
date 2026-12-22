// Crue — tests du moteur (sans DOM) : node tools/test-crue.mjs
import assert from 'node:assert/strict';
import { Sim, DT, W, H, LEVELS, TOWERS, ENEMIES, STATS, upCost, sellValue, waveSpec, posOn, starsFor } from '../crue/engine/sim.js';

let ok = 0;
const test = (name, fn) => { fn(); ok++; console.log('✓', name); };
const until = (s, f, max = 3000) => { let n = 0; while (!f() && n++ < max / DT) s.step(DT); };
const over = (s) => s.ph === 'won' || s.ph === 'lost';

test('chaque niveau : chemins dans la carte, qui finissent au village, et des vagues', () => {
  for (let l = 0; l < LEVELS.length; l++) {
    const s = new Sim({ level: l });
    for (const P of s.map.paths) {
      for (let k = 0; k <= P.len; k += 0.5) { const [x, y] = posOn(P, k); assert.ok(x >= 0 && y >= 0 && x <= W && y <= H, `niveau ${l}`); }
      const [x, y] = posOn(P, P.len); assert.ok(s.map.base[(y | 0) * W + (x | 0)], `niveau ${l} : le chemin finit au village`);
    }
    for (let n = 1; n <= LEVELS[l].waves; n++) assert.ok(waveSpec(l, n).length > 0);
  }
});

test('sans défense, chaque niveau est perdu', () => {
  for (let l = 0; l < LEVELS.length; l++) { const s = new Sim({ level: l }); s.addPlayer({ id: 0 }); until(s, () => over(s)); assert.equal(s.ph, 'lost', `niveau ${l}`); }
});

test('le défenseur automatique gagne chaque niveau, avec 3 étoiles au moins une fois', () => {
  let three = 0;
  for (let l = 0; l < LEVELS.length; l++) {
    const s = new Sim({ level: l }); s.addPlayer({ id: -1, bot: true });
    until(s, () => over(s), 5000);
    assert.equal(s.ph, 'won', `niveau ${l}`); assert.ok(s.stars >= 1);
    if (s.stars === 3) three++;
  }
  assert.ok(three > 0);
  assert.equal(starsFor(20, 20), 3); assert.equal(starsFor(12, 20), 2); assert.equal(starsFor(3, 20), 1); assert.equal(starsFor(0, 20), 0);
});

test('construire, améliorer, vendre ; règles de placement', () => {
  const s = new Sim({ level: 0 }); s.addPlayer({ id: 0 }); s.money = 1000;
  const lit = s.map.path.findIndex((v, i) => v && !s.map.base[i] && !s.map.sources.includes(i));
  const sec = s.map.path.findIndex((v, i) => !v && !s.map.base[i]);
  const at = (i) => ({ x: i % W, y: (i / W) | 0 });
  assert.ok(s.command(0, { k: 'build', type: 'pompe', ...at(lit) }), 'pas de pompe sur le lit');
  assert.ok(s.command(0, { k: 'build', type: 'barrage', ...at(sec) }), 'pas de barrage hors du lit');
  assert.ok(s.command(0, { k: 'build', type: 'harpon', ...at(sec) }), 'harpon pas encore débloqué au niveau 1');
  assert.equal(s.command(0, { k: 'build', type: 'pompe', ...at(sec) }), null);
  assert.equal(s.command(0, { k: 'build', type: 'barrage', ...at(lit) }), null);
  const t = s.towerAt(at(sec).x, at(sec).y), before = s.money;
  assert.equal(s.command(0, { k: 'up', ...at(sec) }), null); assert.equal(t.lvl, 2); assert.equal(before - s.money, Math.round(TOWERS.pompe.cost * 0.75));
  const v = sellValue(t); assert.equal(s.command(0, { k: 'sell', ...at(sec) }), null); assert.equal(s.money, before - upCost({ type: 'pompe', lvl: 1 }) + v);
  assert.equal(s.towerAt(at(sec).x, at(sec).y), null);
});

test('le barrage arrête les créatures au sol jusqu\'à céder, pas les méduses', () => {
  const s = new Sim({ level: 0, mode: 'infini' }); s.addPlayer({ id: 0 }); s.money = 1000; s.ph = 'wave';
  const P = s.map.paths[0], [bx, by] = posOn(P, 6);
  assert.equal(s.command(0, { k: 'build', type: 'barrage', x: bx | 0, y: by | 0 }), null);
  const g = s.spawn('crabe', 0), m = s.spawn('meduse', 0);
  for (let k = 0; k < 30 * 9; k++) s.step(DT);
  assert.ok(g.s < 6.5 && g.block, 'le crabe attend devant le barrage');
  assert.ok(m.s > 7, 'la méduse passe au-dessus');
  until(s, () => !s.towers.length, 120);
  assert.equal(s.towers.length, 0, 'le barrage finit par céder');
});

test('dégâts : carapace, harpon qui la perce, golem qui se divise', () => {
  const s = new Sim({ level: 0 }); s.addPlayer({ id: 0 });
  const c = s.spawn('crabe', 0), h0 = c.hp;
  s.hurt(c, 10, false, 0); assert.equal(h0 - c.hp, 10 - ENEMIES.crabe.armor);
  s.hurt(c, 10, true, 0); assert.equal(h0 - c.hp, 10 - ENEMIES.crabe.armor + 10);
  const g = s.spawn('golem', 0, 5); s.hurt(g, 99999, true, 0);
  assert.equal(s.units.filter((u) => u.type === 'goutte').length, ENEMIES.golem.split);
});

test('pouvoirs : recharge, feu, gel, reflux ; Déluge réservé à l\'attaque', () => {
  const s = new Sim({ level: 0 }); s.addPlayer({ id: 0 });
  const u = s.spawn('goutte', 0, 8);
  assert.equal(s.command(0, { k: 'ab', a: 'glace', x: u.x | 0, y: u.y | 0 }), null); assert.ok(u.frozen > 0);
  assert.ok(s.command(0, { k: 'ab', a: 'glace', x: 0, y: 0 }), 'recharge');
  assert.equal(s.command(0, { k: 'ab', a: 'reflux' }), null); assert.equal(u.s, 5);
  assert.ok(s.command(0, { k: 'ab', a: 'deluge' }));
  assert.equal(s.command(0, { k: 'ab', a: 'feu', x: u.x | 0, y: u.y | 0 }), null); assert.ok(u.hp <= 0);
});

test('duel : chaque camp n\'a que ses commandes, et les deux camps peuvent gagner', () => {
  const s = new Sim({ level: 2, mode: 'duel' });
  const d = s.addPlayer({ id: 1 }), a = s.addPlayer({ id: 2 });
  assert.equal(d.side, 'def'); assert.equal(a.side, 'att');
  assert.ok(s.command(2, { k: 'build', type: 'pompe', x: 0, y: 0 }));
  assert.ok(s.command(1, { k: 'send', u: 'goutte' }));
  assert.ok(s.command(1, { k: 'skip' }));
  assert.ok(s.command(2, { k: 'send', u: 'kraken' }), 'kraken pas encore disponible');
  assert.equal(s.command(2, { k: 'send', u: 'goutte', p: 1 }), null);
  assert.equal(s.command(2, { k: 'eco' }), null); assert.equal(s.eco, 1);
  // attaquant contre personne : il gagne ; défenseur contre un attaquant qui n'envoie rien : il tient
  const x = new Sim({ level: 0, mode: 'duel' }); x.addPlayer({ id: 1, side: 'def' }); x.addPlayer({ id: -2, side: 'att', bot: true });
  until(x, () => over(x)); assert.equal(x.winner, 'att');
  const y = new Sim({ level: 0, mode: 'duel' }); y.addPlayer({ id: -1, side: 'def', bot: true }); y.addPlayer({ id: 2, side: 'att' });
  until(y, () => over(y)); assert.equal(y.winner, 'def');
});

test('duel ordinateur contre ordinateur : chaque camp gagne sur certaines cartes, la file d\'attente reste bornée', () => {
  const wins = { att: 0, def: 0 };
  for (let l = 0; l < LEVELS.length; l++) for (let k = 0; k < 2; k++) {
    const s = new Sim({ level: l, mode: 'duel' }); s.rs += 99 + k * 7777;
    s.addPlayer({ id: -1, bot: true, side: 'def' }); s.addPlayer({ id: -2, bot: true, side: 'att' });
    until(s, () => { assert.ok(s.queue.length <= 30); return over(s); });
    wins[s.winner]++;
  }
  assert.ok(wins.att >= 4 && wins.def >= 4, JSON.stringify(wins));
});

test('duel : un camp qui se vide est repris par l\'IA', () => {
  const s = new Sim({ level: 0, mode: 'duel' }); s.addPlayer({ id: 1 }); s.addPlayer({ id: 2 });
  s.removePlayer(2);
  const bot = s.players.find((p) => p.side === 'att');
  assert.ok(bot && bot.bot);
});

test('l\'état se copie : une copie rechargée continue comme l\'original', () => {
  const s = new Sim({ level: 3 }); s.addPlayer({ id: -1, bot: true }); s.addPlayer({ id: 5, name: 'Léa' });
  for (let k = 0; k < 30 * 70; k++) s.step(DT);
  const c = Sim.restore(JSON.parse(JSON.stringify(s.dump())), { auth: true });
  assert.equal(c.units.length, s.units.length); assert.equal(c.towers.length, s.towers.length);
  for (let k = 0; k < 30 * 5; k++) { s.step(DT); c.step(DT); }
  assert.equal(c.lives, s.lives); assert.equal(Math.round(c.money), Math.round(s.money));
  assert.ok(JSON.stringify(s.dump()).length < 40000, 'état assez petit pour partir souvent');
});

test('une copie d\'invité ne décide pas de la fin', () => {
  const s = new Sim({ level: 0, auth: false }); s.addPlayer({ id: 0 }); s.lives = 0; s.ph = 'wave';
  s.step(DT); assert.notEqual(s.ph, 'lost');
});

test('un pas de simulation reste léger', () => {
  const s = new Sim({ level: 9 }); s.addPlayer({ id: -1, bot: true });
  const t0 = performance.now(); let n = 0;
  while (!over(s) && n < 30 * 600) { s.step(DT); n++; }
  assert.ok((performance.now() - t0) / n < 1, `${((performance.now() - t0) / n).toFixed(3)} ms`);
  assert.ok(STATS.pompe.length === 3);
});

console.log(`\n${ok} tests réussis`);
