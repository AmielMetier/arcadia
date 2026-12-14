// Crue — tests du moteur (sans DOM) : node tools/test-crue.mjs
import assert from 'node:assert/strict';
import { Sim, DT, W, H, N, idx, MAPS, TOWERS, STATS, upCost, sellValue } from '../crue/engine/sim.js';

let ok = 0;
const test = (name, fn) => { fn(); ok++; console.log('✓', name); };
const run = (s, sec) => { for (let i = 0; i < Math.round(sec / DT); i++) s.step(DT); };
const mouth = (s) => { const c = []; for (let i = 0; i < N; i++) if (s.map.dist[i] >= 2 && s.map.dist[i] <= 6) c.push(i); return c.sort((a, b) => s.g[a] - s.g[b]); };
const place = (s, type, cells) => { for (const i of cells) if (!s.command(0, { k: 'build', type, x: i % W, y: (i / W) | 0 })) return true; return false; };

test('les cartes ont des sources, un village, et chaque case sait sa distance au village', () => {
  for (const id of Object.keys(MAPS)) {
    const s = new Sim({ map: id });
    assert.equal(s.map.sources.length, MAPS[id].sources.length);
    assert.ok(s.map.base.some((v) => v));
    for (let i = 0; i < N; i++) assert.ok(s.map.dist[i] >= 0);
  }
});

test('sans défense, l\'eau atteint le village et la partie est perdue', () => {
  for (const id of Object.keys(MAPS)) {
    const s = new Sim({ map: id }); s.addPlayer({ id: 0 });
    run(s, 400);
    assert.equal(s.ph, 'lost', id);
    assert.ok(s.stats.reached > 50);
  }
});

test('trois pompes à l\'entrée du village tiennent la première vague', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 });
  const c = mouth(s);
  for (let k = 0; k < 3; k++) assert.ok(place(s, 'pompe', c));
  while (s.wave < 2 && s.ph !== 'lost') s.step(DT);
  assert.equal(s.hp, 100);
  assert.ok(s.stats.removed > 10);
});

test('une défense qui grandit gagne la campagne', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 });
  const c = mouth(s);
  for (let k = 0; k < 3; k++) place(s, 'pompe', c);
  while (s.ph !== 'lost' && s.ph !== 'won' && s.t < 1500) { s.step(DT); if (s.ph === 'build') while (s.money >= 110 && place(s, s.wave % 2 ? 'brasier' : 'pompe', c)); }
  assert.equal(s.ph, 'won');
});

test('l\'eau se conserve : seuls les sources, le sol, le village et les tours la font varier', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 });
  // de l'eau posée à la main, sans source ni vague : on ne garde que ce qui coule
  s.ph = 'build'; s.phT = 1e9;
  const i0 = idx(20, 8); s.d[i0] = 30;
  const v0 = s.volume();
  for (let k = 0; k < 60; k++) s.step(DT);
  const v1 = s.volume(), wet = s.d.filter((v) => v > 0).length;
  // le sol en boit au plus SOAK par case mouillée : la perte reste petite
  assert.ok(v1 <= v0 + 1e-3, 'pas d\'eau créée');
  assert.ok(v0 - v1 - s.stats.reached < 0.004 * 2 * wet + 0.5, `perte ${v0 - v1}`);
  assert.ok(wet > 10, 'l\'eau s\'est étalée');
});

test('commandes : argent, cases interdites, amélioration et revente', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 });
  const b = s.map.sources[0];
  assert.ok(s.command(0, { k: 'build', type: 'pompe', x: b % W, y: (b / W) | 0 }));
  assert.ok(s.command(0, { k: 'build', type: 'nucleaire', x: 5, y: 5 }));
  assert.ok(s.command(0, { k: 'build', type: 'pompe', x: -3, y: 999 }));
  assert.ok(s.command(7, { k: 'build', type: 'pompe', x: 5, y: 5 }), 'joueur inconnu');
  const m0 = s.money;
  assert.equal(s.command(0, { k: 'build', type: 'digue', x: 10, y: 10 }), null);
  assert.equal(s.money, m0 - TOWERS.digue.cost);
  assert.ok(s.command(0, { k: 'build', type: 'pompe', x: 10, y: 10 }), 'case prise');
  assert.ok(Math.abs(s.wall[idx(10, 10)] - STATS.digue[0].h) < 1e-6);
  const t = s.towerAt(10, 10), c = upCost(t);
  assert.equal(s.command(0, { k: 'up', x: 10, y: 10 }), null);
  assert.equal(s.money, m0 - TOWERS.digue.cost - c);
  assert.ok(s.wall[idx(10, 10)] > STATS.digue[0].h);
  const back = sellValue(t);
  assert.equal(s.command(0, { k: 'sell', x: 10, y: 10 }), null);
  assert.equal(s.towerAt(10, 10), null);
  assert.equal(s.wall[idx(10, 10)], 0);
  assert.equal(s.money, m0 - TOWERS.digue.cost - c + back);
  s.money = 0;
  assert.ok(s.command(0, { k: 'build', type: 'givre', x: 12, y: 12 }), 'pas assez de pièces');
});

test('pouvoirs : temps de recharge, feu qui évapore, glace qui bloque, reflux', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 });
  const i = idx(30, 20); s.d[i] = 3;
  assert.equal(s.command(0, { k: 'ab', a: 'feu', x: 30, y: 20 }), null);
  assert.ok(s.d[i] < 3);
  assert.ok(s.command(0, { k: 'ab', a: 'feu', x: 30, y: 20 }), 'recharge');
  s.d[i] = 1;
  assert.equal(s.command(0, { k: 'ab', a: 'glace', x: 30, y: 20 }), null);
  assert.ok(s.ice[i] > 1);
  assert.equal(s.command(0, { k: 'ab', a: 'reflux' }), null);
  assert.ok(s.refluxT > 0);
});

test('le Reflux renvoie l\'eau vers les sources', () => {
  const mk = () => { const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 }); s.ph = 'build'; s.phT = 1e9; s.d[idx(31, 30)] = 20; return s; };
  const a = mk(), b = mk();
  b.command(0, { k: 'ab', a: 'reflux' });
  run(a, 4); run(b, 4);
  assert.ok(b.stats.reached < a.stats.reached || b.stats.reached === 0);
  const mean = (s) => { let v = 0, m = 0; for (let i = 0; i < N; i++) { v += s.d[i]; m += s.d[i] * s.map.dist[i]; } return m / v; };
  assert.ok(mean(b) > mean(a), 'l\'eau est plus loin du village');
});

test('le courant ronge les berges et emporte la tour qui y était', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 });
  s.money = 1e6;
  // un brasier au bord du lit, puis un torrent qui passe à côté
  let spot = -1;
  for (let y = 10; y < 30 && spot < 0; y++) for (let x = 2; x < W - 2; x++) { const i = idx(x, y); if (s.map.dist[i] > 6 && s.g[i] - s.g[i + 1] > 0.6) { spot = i; break; } }
  assert.ok(spot >= 0);
  const x = spot % W, y = (spot / W) | 0;
  assert.equal(s.command(0, { k: 'build', type: 'brasier', x, y }), null);
  s.ph = 'build'; s.phT = 1e9;
  for (let k = 0; k < 600 && s.towerAt(x, y); k++) { s.d[spot + 1] += 1.5; s.d[spot] += 0.2; s.step(DT); }
  assert.equal(s.towerAt(x, y), null, 'la tour est tombée');
  assert.ok(s.g[spot] < s.map.g[spot], 'le sol a reculé');
  assert.ok(s.drainEvents().some((e) => e.k === 'lost'));
});

test('la digue détourne l\'eau, et le courant finit par l\'user', () => {
  const s = new Sim({ map: 'vallee' }); s.addPlayer({ id: 0 }); s.money = 1e6;
  const i = idx(20, 20);
  s.command(0, { k: 'build', type: 'digue', x: 20, y: 20 });
  s.ph = 'build'; s.phT = 1e9;
  for (let k = 0; k < 3000 && s.towerAt(20, 20); k++) { s.d[i - 1] += 0.6; s.step(DT); }
  assert.equal(s.towerAt(20, 20), null);
  assert.equal(s.wall[i], 0);
});

test('l\'état complet se recharge à l\'identique (invités, nouvel hôte)', () => {
  const a = new Sim({ map: 'delta', diff: 'difficile' }); a.addPlayer({ id: 1, name: 'A' }); a.addPlayer({ id: 2, name: 'B' });
  const c = mouth(a); place(a, 'pompe', c); place(a, 'brasier', c);
  run(a, 50);
  const dump = a.dump();
  const size = JSON.stringify(dump).length;
  assert.ok(size < 200 * 1024, `état de ${size} octets`);
  const b = Sim.restore(dump);
  run(a, 20); run(b, 20);
  assert.equal(b.wave, a.wave); assert.equal(b.ph, a.ph);
  assert.ok(Math.abs(a.hp - b.hp) < 1e-6 && Math.abs(a.money - b.money) < 1e-6);
  for (let i = 0; i < N; i++) assert.equal(a.d[i], b.d[i]);
  assert.equal(b.towers.length, a.towers.length);
});

test('la copie d\'un invité ne décide pas de la fin', () => {
  const s = new Sim({ map: 'vallee', auth: false }); s.addPlayer({ id: 0 });
  run(s, 400);
  assert.notEqual(s.ph, 'lost');
  assert.ok(s.hp >= 1);
});

console.log(`\n${ok} tests réussis`);
