// Tests unitaires du moteur des Backrooms : node tools/test-backrooms.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBackroomsMap, CELL_SIZE, T } from '../backrooms/engine/map.js';
import { findPath, hasLineOfSight } from '../backrooms/engine/nav.js';
import { BackroomsSim, CALM_HOLD, HAUNT_COOLDOWN, DT, DEPART_T, SLIDE_T, BOARD_T, FUSES, WHISTLE_CD, GRAB_T, MONSTER_STUN_T, NOISE, PANEL_T, stairAt, stairLocal, feetY, mapPrint, LIFT_CLOSE_T, ARRIVE_T, FINALE_WAIT, HUNT_DELAY, WATER_DRAIN, WATER_RUN, THIRST_BLUR, ALMOND_WATER, WATER_LEVEL_MIN, LIFT_SHUT_T, LIFT_FACE, PLAYER_RADIUS, INV_SIZE, DROP_AHEAD, DOCK_OPEN_T, DOCK_CLOSE_T, DOCK_FORCE_T, ALARM_T, DUCT_LAND, HOTEL_LEVEL, RELAY_ARM, RELAY_SYNC, LIFT_CALL_T, L1_CALM, L1_FIRST_BLACKOUT, SECTOR_STEP, REELS, FILM_LEAD_T, PICK_R, USE_R, SPRINT_SPEED, STAIRS_T, CALM_KEEP, ARRIVAL_CALM } from '../backrooms/engine/sim.js';
import { hideFront } from '../backrooms/engine/hides.js';
import { navOf, roamable } from '../backrooms/engine/gait.js';
import { PIT_HALF, bfs, createLevel0, FLOOR_DY } from '../backrooms/engine/map.js';

// distance en marche (en cases) entre deux cases
// les tests du comportement de l'entité la veulent présente dès le départ : le prélude a son propre test
BackroomsSim.PRELUDE = false;
// (de même, au Level 1, l'entité commence sous sa vraie forme : son déguisement a ses propres tests)
BackroomsSim.DISGUISE = false;
// (les poissons des Poolrooms sautent au hasard : seulement dans leur test)
BackroomsSim.FISH = false;
const bfsDist = (m, ax, az, bx, bz) => bfs(m.grid, m.W, m.H, ax, az)[bz * m.W + bx];

// amène un joueur sur une cassette, à son étage (celle du renfoncement : échelle posée, au pied de l'échelle)
const putOn = (sim, P, cas) => {
  P.floor = Math.max(0, sim.floors.findIndex((f) => (f.cassettes || []).includes(cas)));
  if (cas.high) {
    sim.fm(P.floor).niche.ladder = true;
    P.x = sim.fm(P.floor).niche.baseX;
    P.z = sim.fm(P.floor).niche.baseZ;
  } else {
    P.x = cas.x;
    P.z = cas.z;
  }
};
import { createWarehouseMap, DOCK_PASS } from '../backrooms/engine/level1.js';
import { createPoolMap } from '../backrooms/engine/poolrooms.js';
import { createOceanMap, OCEAN_LEVEL, RAFT, CANS, FUEL_START, seatPos } from '../backrooms/engine/ocean.js';
import { createHotelMap, parseWords, WORDS } from '../backrooms/engine/hotel.js';
import { createMallMap, MALL_LEVEL, polyDist as mallPolyDist } from '../backrooms/engine/mall.js';
import { dollTerrain, dollCanStand, DOLL_R, DOLL_VMAX, DOLL_RELOC_T, DOLL_BORED_T, DOLL_LIFT_T } from '../backrooms/engine/doll.js';

// avance la partie de n secondes
// Level 0 : la clé de l'escalier trouvée (la fin ne s'enclenche qu'avec elle)
const takeKey = (sim) => {
  for (const f of sim.floors || []) if (f.key) f.key.taken = true;
};
const run = (sim, sec, input = {}, others = null) => {
  for (let i = 0; i < Math.round(sec / DT); i++) sim.step(input, others);
};

let count = 0;
function test(name, fn) {
  try {
    fn();
    count++;
    console.log('✓', name);
  } catch (err) {
    console.error('✗', name);
    throw err;
  }
}

// Level 1 : ramasser les fusibles (celui du casier en s'y enfermant)
function stepAs(sim, P, inp, others = {}) {
  if (P === sim.player) sim.step(inp, others);
  else sim.step({}, { ...others, [P.id]: inp });
}
function takeFuses(sim, P = sim.player) {
  for (const f of sim.map.fuses) {
    if (f.locker >= 0) {
      const fr = hideFront(sim.map.hides[f.locker]);
      P.x = fr.x;
      P.z = fr.z;
      stepAs(sim, P, { pick: true });
      stepAs(sim, P, { pick: true });
    } else {
      P.x = f.x;
      P.z = f.z;
      sim.step();
    }
  }
}
// Level 1 : tenir les disjoncteurs généraux, seul (la console du poste de garde, puis les armoires)
function throwMains(sim, P = sim.player) {
  for (const r of sim.relaysNeeded()) {
    if (r.desk) {
      const S = sim.map.post;
      P.x = S.front.x;
      P.z = S.front.z;
      stepAs(sim, P, { pick: true });
      for (let t = 0; t < RELAY_ARM + 0.2; t += DT) stepAs(sim, P, {});
      stepAs(sim, P, { pick: true });
    } else {
      P.x = r.x + r.nx * 0.9;
      P.z = r.z + r.nz * 0.9;
      stepAs(sim, P, { pick: true });
    }
  }
}

const map = createBackroomsMap(42);

test('génération de la carte : dimensions, sols, murs et pièces', () => {
  assert.equal(map.W, 64);
  assert.equal(map.H, 64);
  assert.ok(map.walkable.length > 1500, 'au moins 1500 cases praticables');
  assert.equal(map.isWall(map.spawn.gx, map.spawn.gz), false, 'le spawn est sur du sol');
  assert.equal(map.isWall(map.exit.gx, map.exit.gz), false, 'la sortie est sur du sol');
});

test('cassettes VHS : 6 cassettes placées et atteignables', () => {
  assert.equal(map.cassettes.length, 6, 'exactement 6 cassettes');
  for (const cas of map.cassettes) {
    assert.equal(map.isWall(cas.gx, cas.gz), false, `la cassette ${cas.id} n'est pas dans un mur`);
    // celle du trou dans le mur se prend depuis le pied de l'échelle, dans la case devant le mur
    const to = cas.high ? { x: map.niche.baseX, z: map.niche.baseZ } : cas;
    const path = findPath(map, map.spawn.x, map.spawn.z, to.x, to.z);
    assert.ok(path, `un chemin existe du spawn vers la cassette ${cas.id}`);
  }
});

test('sortie : atteignable depuis le spawn', () => {
  const pathToExit = findPath(map, map.spawn.x, map.spawn.z, map.exit.x, map.exit.z);
  assert.ok(pathToExit, 'un chemin existe jusqu\'à la sortie');
  assert.ok(pathToExit.length > 5, 'la sortie n\'est pas collée au spawn');
});

test('champ de vision et raymarching : détection d\'obstacles', () => {
  // Même position : visible
  assert.ok(hasLineOfSight(map, 10, 10, 10, 10));
  // À travers le spawn dans la même pièce : visible
  assert.ok(hasLineOfSight(map, map.spawn.x, map.spawn.z, map.spawn.x + 0.5, map.spawn.z + 0.5));
});

test('simulation : déplacement du joueur et collisions murales', () => {
  const sim = new BackroomsSim({ map, difficulty: 'peaceful' });
  const startX = sim.player.x;
  const startZ = sim.player.z;

  // Avancer pendant 30 ticks
  for (let i = 0; i < 30; i++) {
    sim.step({ my: 1, yaw: 0 }); // avancer droit
  }
  assert.notEqual(sim.player.z, startZ, 'le joueur a avancé');
});

test("course infinie ; la soif monte peu à peu, plus vite en courant, et tue à sec", () => {
  const sim = new BackroomsSim({ map, difficulty: 'peaceful' });
  const P = sim.player;
  assert.equal(P.water, 100);
  assert.equal(P.stamina, undefined, "plus d'endurance");
  // on court une minute entière sans jamais s'essouffler
  let ran = 0;
  for (let i = 0; i < 60 / DT; i++) {
    sim.step({ my: 1, run: true, yaw: (i % 600) < 300 ? 0 : Math.PI });
    if (P.running) ran++;
  }
  assert.ok(ran > 0.95 * (60 / DT), `on court tout du long (${ran})`);
  const afterRun = 100 - P.water;
  assert.ok(Math.abs(afterRun - 60 * WATER_DRAIN * WATER_RUN) < 0.5, `en courant : -${afterRun.toFixed(1)} en une minute`);
  const w = P.water;
  run(sim, 60, { my: 1, yaw: 0, crouch: true });
  assert.ok(Math.abs(w - P.water - 60 * WATER_DRAIN) < 0.5, 'en marchant : plus lentement');
  // la vue se brouille sous THIRST_BLUR, puis on s'effondre
  P.water = THIRST_BLUR + 0.05;
  run(sim, 1);
  assert.ok(sim.drainEvents().some((e) => e.type === 'thirsty' && e.level === 1), 'premier signe de soif');
  P.water = 0.2;
  run(sim, 2);
  assert.equal(P.status, 'dead', 'mort de soif');
  assert.ok(sim.drainEvents().some((e) => e.type === 'dead' && e.thirst), "l'écran de fin sait que c'est la soif");
});

test("ramassage des 6 cassettes, l'ascenseur s'ouvre et descend au Level 1", () => {
  const map = createBackroomsMap(42);
  const sim = new BackroomsSim({ map, difficulty: 'peaceful' });
  assert.equal(sim.cassettes, 0);
  assert.ok(map.elevator, "l'ascenseur est creusé dans un mur");
  assert.equal(map.grid[map.elevator.gz * map.W + map.elevator.gx], T.EXIT);
  // fermé : la cabine est un mur
  assert.ok(sim.isColliding(map.elevator.x, map.elevator.z, 0.3));

  // chaque cassette est posée au sol : marcher dessus ne suffit plus, il faut F
  for (const cas of map.cassettes) {
    putOn(sim, sim.player, cas);
    sim.step();
    assert.ok(!cas.collected, `la cassette ${cas.id} ne se ramasse pas en passant`);
    sim.step({ pick: true });
    assert.ok(cas.collected, `F : la cassette ${cas.id} est ramassée`);
  }

  assert.equal(sim.cassettes, 6);
  // la 6e trouvée, rien ne se passe pendant quelques secondes
  assert.ok(!sim.drainEvents().some((e) => e.type === 'exitUnlocked'), 'rien tout de suite');
  run(sim, FINALE_WAIT - 0.3);
  assert.ok(!sim.drainEvents().some((e) => e.type === 'exitUnlocked'), "toujours rien juste avant FINALE_WAIT");
  assert.ok(sim.isColliding(map.elevator.x, map.elevator.z, 0.3), 'la cabine reste fermée pendant l\'attente');
  run(sim, 0.5);
  assert.ok(sim.drainEvents().some((e) => e.type === 'exitUnlocked'), 'puis tout se met en route');
  assert.ok(!sim.isColliding(map.elevator.x, map.elevator.z, 0.3), "ouvert : on peut entrer dans la cabine");

  // de l'entrée, on marche dans la cabine : elle ne part pas toute seule
  sim.player.x = map.exit.x;
  sim.player.z = map.exit.z;
  sim.player.yaw = Math.atan2(-map.elevator.dx, -map.elevator.dz);
  for (let i = 0; i < 120; i++) sim.step({ my: 1, yaw: sim.player.yaw });
  assert.ok(sim.inCabin(sim.player), 'le joueur est dans la cabine');
  assert.equal(sim.player.status, 'alive', "entrer ne suffit pas : il faut le bouton");
  assert.ok(!sim.drainEvents().some((e) => e.type === 'depart'));
  // F dans la cabine : le bouton, les portes se ferment, puis elle part
  sim.step({ pick: true });
  assert.ok(sim.drainEvents().some((e) => e.type === 'liftClose'), 'le bouton ferme les portes');
  run(sim, LIFT_CLOSE_T + 0.1);
  assert.equal(sim.player.status, 'elevator', 'portes fermées : la cabine emporte le joueur');
  assert.ok(sim.drainEvents().some((e) => e.type === 'depart'), "seul, l'ascenseur part dès les portes fermées");
  run(sim, DEPART_T + 0.2);
  assert.equal(sim.state, 'playing');
  assert.equal(sim.level, 1, 'arrivée au Level 1');
  assert.equal(sim.map.level, 1);
  assert.equal(sim.player.status, 'alive');
  assert.ok(sim.drainEvents().some((e) => e.type === 'level'));
  // on reprend dans la cabine qui finit de descendre : immobile, portes fermées, puis elles s'ouvrent
  const A = sim.map.arrival;
  assert.ok(A, "le Level 1 a sa cabine d'arrivée");
  const Q = sim.player;
  assert.equal(Math.floor(Q.x / CELL_SIZE), A.gx);
  assert.equal(Math.floor(Q.z / CELL_SIZE), A.gz);
  assert.ok(sim.arriveT > 0);
  const x0 = Q.x, z0 = Q.z;
  run(sim, 1, { my: 1, yaw: Q.yaw });
  assert.ok(Math.hypot(Q.x - x0, Q.z - z0) < 1e-6, 'on ne bouge pas tant que la cabine descend');
  run(sim, ARRIVE_T);
  assert.ok(sim.drainEvents().some((e) => e.type === 'arrived'), 'les portes s\'ouvrent');
  run(sim, 6, { my: 1, yaw: Q.yaw });
  assert.ok(Math.hypot(Q.x - A.x, Q.z - A.z) > 3.4, 'on sort de la cabine');
  run(sim, 0.2);
  assert.ok(sim.liftShut, 'derrière nous, la cabine se referme');
  assert.ok(sim.isColliding(A.x, A.z, 0.3), "et on n'y rentre plus");
});

test("Level 0 : toutes les cassettes sans la clé de l'escalier, la fin attend la clé (et la flèche y mène)", () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 4, players: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }] });
  const P = sim.player;
  assert.ok(sim.stairsLocked, "les portes de l'escalier sont cadenassées");
  for (const c of sim.allCassettes) if (!c.collected) sim.takeCassette(P, c);
  assert.ok(sim.drainEvents().some((e) => e.type === 'needKey'), "on annonce qu'il manque la clé");
  run(sim, FINALE_WAIT + 1);
  assert.ok(!sim.open && !sim.unlocked && !(sim.finaleT > 0), "sans la clé, rien ne s'ouvre");
  sim.updateSignal(P);
  const K = sim.keyOf(P.floor);
  assert.equal(P.sigTo, 'key');
  assert.ok(P.sigX === K.x && P.sigZ === K.z, 'la flèche du caméscope mène à la clé');
  P.x = K.x;
  P.z = K.z;
  sim.pickUp(P);
  assert.ok(!sim.stairsLocked && sim.finaleT > 0, 'la clé enclenche la fin');
  run(sim, FINALE_WAIT + 0.1);
  assert.ok(sim.open && sim.unlocked, "puis le vrai ascenseur s'ouvre");
});

test("Level 0 : toute l'équipe tombée en bas, l'escalier cadenassé : le caméscope mène à la clé du bas, chez l'invité aussi", () => {
  const players = [{ id: 0, name: 'A' }, { id: 1, name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 9, players });
  const [A, B] = sim.players;
  const S1 = sim.fm(1).spawn;
  Object.assign(A, { floor: 1, x: S1.x, z: S1.z });
  sim.updateSignal(A);
  assert.ok(!A.sigArrow, "B est encore en haut : pas de flèche");
  Object.assign(B, { floor: 1, x: S1.x, z: S1.z });
  assert.ok(sim.stuckBelow(A));
  sim.updateSignal(A);
  const K = sim.keyOf(1);
  assert.ok(A.sigArrow && A.sigTo === 'key' && A.sigX === K.x && A.sigZ === K.z, 'la flèche mène à la clé du bas');
  // l'invité B : la flèche se recalcule chez lui à partir de l'instantané
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 9, players, localId: 1 });
  for (const Q of sim.players) sim.updateSignal(Q);
  guest.applySnapshot(sim.snapshot(), 0);
  const G = guest.player;
  assert.ok(G.sigArrow && G.sigX === K.x && G.sigZ === K.z, "chez l'invité aussi");
  // la clé prise, plus de flèche
  A.x = K.x;
  A.z = K.z;
  sim.pickUp(A);
  sim.updateSignal(A);
  assert.ok(!sim.stuckBelow(A) && !A.sigArrow);
});

test("phase finale : après la pause, l'alarme ; quelques secondes plus tard, l'entité poursuit l'équipe sans relâche", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 7 });
  const P = sim.player;
  const M = sim.monster;
  sim.cassettes = 5;
  for (const f of sim.floors) if (f.key) f.key.taken = true; // (la clé de l'escalier déjà trouvée)
  const cas = sim.allCassettes.find((c) => !c.high);
  for (const c of sim.allCassettes) if (c !== cas) c.collected = true;
  putOn(sim, P, cas);
  sim.step({ pick: true });
  assert.equal(sim.cassettes, 6);
  run(sim, FINALE_WAIT + 0.1);
  assert.ok(sim.open && !sim.hunt, "l'ascenseur s'ouvre, pas encore la traque");
  sim.drainEvents();
  run(sim, HUNT_DELAY);
  assert.ok(sim.hunt);
  const ev = sim.drainEvents().find((e) => e.type === 'finalHunt');
  assert.ok(ev, 'la traque est annoncée');
  assert.equal(M.mode, 'chase', 'elle fonce sur nous');
  assert.equal(M.floor, P.floor, 'à notre étage');
  const d = Math.hypot(M.x - P.x, M.z - P.z);
  assert.ok(d > 5 && d < 40, `assez près pour qu'on la sente venir (${d.toFixed(1)} m)`);
  // elle ne lâche plus : ni le calme, ni l'attente, même immobile dans le noir
  for (let i = 0; i < 4 / DT; i++) {
    sim.step({});
    if (P.status !== 'alive') break;
    assert.ok(M.mode === 'chase' || M.grabbing != null, `toujours en chasse (${M.mode})`);
  }
  // plus rapide qu'en marchant, moins qu'en courant
  sim.monster.mode = 'chase';
  if (P.status === 'alive') {
    sim.updateMonster();
    assert.ok(M.speed > WALK_SPEED * 1.3 && M.speed < 4.4, `vitesse ${M.speed.toFixed(2)}`);
  }
});

test('l\'entité : calcul du danger sonore selon la distance et course-poursuite', () => {
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  assert.ok(sim.hasMonster);

  // Loin : danger à 0
  sim.monster.x = map.spawn.x + 50;
  sim.monster.z = map.spawn.z + 50;
  sim.step();
  assert.equal(sim.monster.danger, 0, 'aucun bruit de monstre à plus de 35 m');

  // Rapproché à 10 m : danger monte
  sim.monster.x = sim.player.x + 10;
  sim.monster.z = sim.player.z;
  sim.step();
  assert.ok(sim.monster.danger > 0.2, 'le son s\'amplifie à 10 m');

  // Très proche à 2 m : danger très élevé (> 0.8)
  sim.monster.x = sim.player.x + 2;
  sim.monster.z = sim.player.z;
  sim.step();
  assert.ok(sim.monster.danger > 0.7, 'le son devient assourdissant à 2 m');

  // Contact : elle l'agrippe d'abord ; sans se débattre, c'est la fin
  sim.monster.x = sim.player.x + 0.5;
  sim.monster.z = sim.player.z + 0.5;
  sim.step();
  assert.ok(sim.player.grabT > 0, 'le contact est une prise, pas une mort immédiate');
  assert.equal(sim.monster.mode, 'grab');
  assert.ok(sim.drainEvents().some((e) => e.type === 'grab'));
  run(sim, GRAB_T + 0.2);
  assert.equal(sim.state, 'dead', 'le joueur meurt s\'il ne se débat pas');
  assert.equal(sim.player.status, 'dead');
  const events = sim.drainEvents();
  assert.ok(events.some((e) => e.type === 'jumpscare'), 'jumpscare déclenché à la mort');
});

test('la prise : se débattre libère, la seconde prise est mortelle', () => {
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  sim.monster.x = P.x + 0.5;
  sim.monster.z = P.z;
  sim.step();
  assert.ok(P.grabT > 0);
  for (let i = 0; i < 12 && P.grabT > 0; i++) sim.step({ struggle: 1 });
  assert.equal(P.grabT, 0, 'on se dégage en se débattant');
  assert.equal(P.status, 'alive');
  assert.equal(sim.monster.mode, 'stun', 'elle est sonnée');
  assert.ok(sim.drainEvents().some((e) => e.type === 'release' && e.escaped));
  run(sim, MONSTER_STUN_T + 0.5);
  assert.notEqual(sim.monster.mode, 'stun');
  sim.monster.mode = 'chase';
  sim.monster.x = P.x + 0.5;
  sim.monster.z = P.z;
  sim.step();
  assert.equal(P.status, 'dead', 'la seconde prise ne pardonne pas');
});

test('perception : accroupi derrière elle, on passe ; en courant, elle entend', () => {
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  M.dormantT = 0;
  sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H); // hors de la lumière franche du départ
  M.warpT = 999;
  // elle regarde ailleurs (dos au joueur), à 6 m
  M.x = P.x + 6;
  M.z = P.z;
  M.yaw = Math.PI / 2; // regarde vers +x : le joueur est derrière elle
  M.mode = 'patrol';
  M.stalkT = 99;
  M.ambushT = 99;
  P.flashlight = false;
  for (let i = 0; i < 20; i++) {
    sim.step({ crouch: true });
    M.x = P.x + 6;
    M.z = P.z;
    M.yaw = Math.PI / 2;
  }
  assert.notEqual(M.mode, 'chase', 'accroupi, immobile, dans son dos : rien');
  P.noise = 0;
  P.running = true;
  P.bumpV = NOISE.run;
  P.bumpT = 1;
  P.sawM = sim.time; // il l'a vue (sinon elle se montre d'abord : voir le test suivant)
  sim.step();
  assert.equal(M.mode, 'chase', 'un bruit de course tout près : elle se retourne');
  sim.map.brightCells = null;
});

test("vue d'abord : avant la 3e cassette, elle ne se lance pas sur quelqu'un qui ne l'a pas vue ; vue, elle charge", () => {
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  M.dormantT = 0;
  sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H);
  M.warpT = 999;
  M.stalkT = 99;
  M.ambushT = 99;
  P.flashlight = false;
  // elle est dans son dos, à 5 m, et l'entend courir
  M.x = P.x - Math.sin(P.yaw) * -5;
  M.z = P.z - Math.cos(P.yaw) * -5;
  M.mode = 'patrol';
  let chased = false;
  for (let i = 0; i < 60; i++) {
    P.running = true;
    P.bumpV = NOISE.run;
    P.bumpT = 1;
    sim.step();
    if (M.mode === 'chase') chased = true;
  }
  assert.ok(!chased, "jamais lancée dans le dos de quelqu'un qui ne l'a pas vue");
  assert.equal(M.mode, 'watch', 'elle se montre : postée, tournée vers lui');
  // il la voit (de près) : elle charge
  P.yaw = Math.atan2(-(M.x - P.x), -(M.z - P.z));
  let charged = false;
  for (let i = 0; i < 120 && !charged; i++) {
    sim.step();
    if (M.mode === 'chase') charged = true;
  }
  assert.ok(charged, 'vue, elle se lance');
  // à partir de la 3e cassette, une partie des poursuites peut partir dans le dos
  sim.cassettes = 3;
  M.mode = 'patrol';
  M.chasedAt = -1e9;
  P.sawM = -1e9;
  M.backRollT = sim.time + 99;
  M.backOk = true;
  assert.ok(sim.mayChase(M, P, false), 'tirage favorable : elle peut partir dans le dos');
  M.backOk = false;
  assert.ok(!sim.mayChase(M, P, false), 'sinon elle se montre encore');
  sim.map.brightCells = null;
});

test('nez à nez : découverte en face, de près, elle hurle et fonce (même au repos)', () => {
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H); // hors de la lumière franche du départ
  M.warpT = 999;
  // une direction dégagée sur 6,5 m depuis le départ (plus près, elle chargerait d'elle-même)
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [dx, dz] = dirs.find(([x, z]) => hasLineOfSight(sim.map, P.x, P.z, P.x + x * 6.5, P.z + z * 6.5));
  const place = () => {
    M.x = P.x + dx * 6.5;
    M.z = P.z + dz * 6.5;
  };
  place();
  M.mode = 'watch';
  M.waitT = 99;
  M.dormantT = 99;
  M.yaw = Math.atan2(-dx, -dz);
  P.flashlight = true;
  // le joueur regarde ailleurs : elle reste plantée là
  P.yaw = Math.atan2(dx, dz);
  for (let i = 0; i < 60; i++) {
    sim.step({ yaw: P.yaw, pitch: 0 });
    place();
  }
  assert.equal(M.mode, 'watch', 'pas vue : elle observe');
  // il se retourne et la voit en plein dans sa lampe
  const yaw = Math.atan2(-dx, -dz);
  sim.events.length = 0;
  for (let i = 0; i < 20; i++) {
    sim.step({ yaw, pitch: 0 });
    place();
  }
  assert.notEqual(M.mode, 'chase', 'un regard fugace ne suffit pas');
  for (let i = 0; i < 25; i++) sim.step({ yaw, pitch: 0 });
  assert.equal(M.mode, 'chase', 'découverte : elle charge');
  assert.ok(M.rushT > 0, 'en hurlant (charge rapide)');
  assert.ok(sim.events.some((e) => e.type === 'rush'), 'le cri est annoncé');
  // elle crie d'abord sur place, puis part en courant
  for (let i = 0; i < 60 && M.windT > 0; i++) {
    assert.equal(M.speed, 0, 'immobile le temps du cri');
    sim.step({ yaw, pitch: 0 });
  }
  sim.step({ yaw, pitch: 0 });
  assert.ok(M.speed > sim.monsterChaseSpeed, 'plus vite qu\'une poursuite ordinaire');
  sim.map.brightCells = null;
});

test('la fixer de loin la provoque ; s\'en approcher aussi ; la lampe ne la fait plus fuir', () => {
  let stared = 0;
  let approached = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const make = () => {
      const sim = new BackroomsSim({ seed, difficulty: 'normal' });
      sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H);
      sim.glimpseAt = Infinity;
      sim.director.huntT = 1e9;
      sim.director.fakeT = 1e9;
      return sim;
    };
    const sim = make();
    const P = sim.player;
    const M = sim.monster;
    const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([x, z]) => hasLineOfSight(sim.map, P.x, P.z, P.x + x * 12, P.z + z * 12));
    if (!dir) continue;
    const [dx, dz] = dir;
    const put = (d) => {
      M.x = P.x + dx * d;
      M.z = P.z + dz * d;
    };
    // elle observe à 12 m ; il la fixe, lampe allumée
    put(12);
    Object.assign(M, { mode: 'watch', waitT: 99, dormantT: 0, warpT: 1e9, flees: 0 });
    P.flashlight = true;
    const yaw = Math.atan2(-dx, -dz);
    sim.events.length = 0;
    for (let i = 0; i < 30; i++) {
      sim.step({ yaw, pitch: 0 });
      put(12);
    }
    assert.notEqual(M.mode, 'flee', 'la lampe ne la fait plus fuir');
    assert.notEqual(M.mode, 'chase', 'une demi-seconde de loin ne suffit pas');
    for (let i = 0; i < 60 && M.mode !== 'chase'; i++) sim.step({ yaw, pitch: 0 });
    assert.equal(M.mode, 'chase', 'fixée une seconde à 12 m : elle charge');
    assert.ok(M.rushT > 0 && sim.events.some((e) => e.type === 'rush'), 'en hurlant');
    // le joueur apprend pourquoi : l'annonce dit qu'on l'a fixée (le jeu l'écrit à l'écran)
    assert.ok(sim.events.some((e) => e.type === 'rush' && e.why === 'stare' && e.id === P.id), 'la charge dit qu’on l’a fixée');
    stared++;
    // une autre : elle observe à 5 m, il regarde ailleurs mais elle le voit (et lui l'a vue juste avant de se
    // détourner : sans ça, elle ne se lance pas dans son dos)
    const s2 = make();
    const Q = s2.player;
    const N = s2.monster;
    N.x = Q.x + dx * 5;
    N.z = Q.z + dz * 5;
    Object.assign(N, { mode: 'watch', waitT: 99, dormantT: 0, warpT: 1e9 });
    Q.flashlight = false;
    Q.sawM = s2.time;
    for (let i = 0; i < 10; i++) s2.step({ yaw: Math.atan2(dx, dz), pitch: 0 });
    assert.equal(N.mode, 'chase', 'trop près d\'elle : elle charge');
    approached++;
  }
  assert.ok(stared >= 4 && approached >= 4, `cas testés (${stared}, ${approached})`);
});

test('zone très éclairée : à l\'abri, elle ne s\'y lance pas ; elle renonce au bord de l\'ombre et s\'y fond, hors de vue', () => {
  // une carte neuve : les parties d'avant laissent parfois un néon de la zone claire éteint ou grésillant (leurs
  // fantômes n'ont pas eu le temps de le rallumer), et le départ ne serait plus à l'abri
  const sim = new BackroomsSim({ map: createBackroomsMap(42), difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  assert.ok(sim.brightCell(sim.map, P.x, P.z), 'le départ est dans une zone claire');
  M.dormantT = 0;
  M.warpT = 999;
  const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([x, z]) => hasLineOfSight(sim.map, P.x, P.z, P.x + x * 6, P.z + z * 6));
  const put = () => {
    M.x = P.x + dx * 6;
    M.z = P.z + dz * 6;
  };
  put();
  M.mode = 'patrol';
  M.stalkT = 99;
  M.ambushT = 99;
  P.flashlight = false;
  P.yaw = Math.atan2(dx, dz); // il regarde ailleurs
  P.running = true;
  P.bumpV = NOISE.run;
  P.bumpT = 1;
  sim.step({ yaw: P.yaw });
  assert.notEqual(M.mode, 'chase', 'dans la lumière, un bruit de course à 6 m ne la lance pas');
  // déjà lancée : elle renonce au bord de la lumière et l'observe
  M.mode = 'chase';
  M.unseenT = 0;
  for (let i = 0; i < 60 * 3 && M.mode === 'chase'; i++) {
    sim.step({ yaw: P.yaw });
    put();
  }
  assert.notEqual(M.mode, 'chase', 'elle renonce au bord de la lumière');
  // il la regarde : elle ne reste pas plantée là à le fixer, elle se glisse hors de sa vue
  let still = 0;
  let worst = 0;
  let px = M.x;
  let pz = M.z;
  const d0 = Math.hypot(M.x - P.x, M.z - P.z);
  for (let i = 0; i < 60 * 6; i++) {
    sim.step({ yaw: Math.atan2(-(M.x - P.x), -(M.z - P.z)) });
    const v = Math.hypot(M.x - px, M.z - pz) / DT;
    px = M.x;
    pz = M.z;
    still = v < 0.4 && sim.inSomeView(0, M.x, M.z) && Math.hypot(M.x - P.x, M.z - P.z) < 22 ? still + DT : 0;
    worst = Math.max(worst, still);
    assert.notEqual(M.mode, 'chase', 'à l\'abri, il ne risque rien');
  }
  assert.ok(worst < 1.5, `jamais plantée à le fixer (${worst.toFixed(1)} s immobile sous ses yeux)`);
  assert.ok(!sim.inSomeView(0, M.x, M.z) || Math.hypot(M.x - P.x, M.z - P.z) > d0 + 4, 'elle a quitté sa vue (ou s\'éloigne)');
  // pendant une coupure, plus d'abri
  sim.blackout = 10;
  assert.ok(!(sim.level === 0 && !(sim.blackout > 0) && sim.brightCell(sim.map, P.x, P.z)), 'la coupure retire l\'abri');
});

test("jamais plantée sous les yeux du joueur : fixée, elle charge ; vue de côté, ou devant un joueur à l'abri, elle se glisse hors de vue", () => {
  const C = CELL_SIZE;
  const at = (c) => ({ x: (c.x + 0.5) * C, z: (c.z + 0.5) * C });
  const look = (P, M, off = 0) => () => Math.atan2(-(M.x - P.x), -(M.z - P.z)) + off;
  // le plus long moment où elle reste immobile (ni pas, ni demi-tour), hors poursuite, dans le cadre d'un joueur
  const watchIt = (sim, sec, yaw) => {
    const P = sim.player;
    const M = sim.monster;
    let px = M.x;
    let pz = M.z;
    let pyaw = M.yaw || 0;
    let t = 0;
    let worst = 0;
    let charged = false;
    let grabbed = false;
    let hidden = false;
    const d0 = Math.hypot(M.x - P.x, M.z - P.z);
    for (let i = 0; i < Math.round(sec / DT); i++) {
      sim.step({ yaw: yaw(), pitch: 0 });
      if (!sim.viewerOf(M, 22) && M.mode !== 'chase') hidden = true;
      if (M.mode === 'chase') charged = true;
      if (M.mode === 'grab' || P.grabT > 0 || P.status !== 'alive') {
        grabbed = true;
        break;
      }
      const v = Math.hypot(M.x - px, M.z - pz) / DT;
      const w = Math.abs(Math.atan2(Math.sin((M.yaw || 0) - pyaw), Math.cos((M.yaw || 0) - pyaw))) / DT;
      px = M.x;
      pz = M.z;
      pyaw = M.yaw || 0;
      t = sim.viewerOf(M, 22) && v < 0.4 && w < 0.6 && M.mode !== 'chase' ? t + DT : 0;
      worst = Math.max(worst, t);
    }
    return { worst, charged, grabbed, hidden, away: Math.hypot(M.x - P.x, M.z - P.z) - d0 };
  };
  const make = (seed) => {
    const sim = new BackroomsSim({ seed, difficulty: 'normal' });
    sim.glimpseAt = Infinity;
    if (sim.director) Object.assign(sim.director, { phase: 'build', huntT: 1e9, fakeT: 1e9 });
    return sim;
  };
  // une case libre en vue du joueur, entre dMin et dMax
  const inView = (sim, P, dMin, dMax, ok = () => true) => sim.map.walkable.map(at).find((p) => {
    const d = Math.hypot(p.x - P.x, p.z - P.z);
    return d > dMin && d < dMax && !sim.map.pillarAt(Math.floor(p.x / C), Math.floor(p.z / C)) && hasLineOfSight(sim.map, P.x, P.z, p.x, p.z) && ok(p);
  });
  const n = { fixee: 0, cote: 0, lumiere: 0, recoin: 0, apparition: 0 };
  for (const seed of [42, 1, 9, 31]) {
    // dans le noir, lampe éteinte, il la fixe : elle charge (au bout d'une seconde au plus)
    for (const off of [0, 0.75]) {
      const sim = make(seed);
      const P = sim.player;
      const M = sim.monster;
      const free = (p) => !sim.brightCell(sim.map, p.x, p.z) && !sim.litCell(sim.map, p.x, p.z) && !sim.map.pillarAt(Math.floor(p.x / C), Math.floor(p.z / C)) && !(sim.map.calm || []).some((k) => k.cells.some((q) => q.x === Math.floor(p.x / C) && q.z === Math.floor(p.z / C)));
      const home = sim.map.walkable.map(at).filter(free).find((p) => inView(sim, p, 9, 16, free));
      if (!home) continue;
      Object.assign(P, home);
      P.flashlight = false;
      const s = inView(sim, P, 9, 16, free);
      Object.assign(M, { x: s.x, z: s.z, mode: 'watch', waitT: 30, dormantT: 0, warpT: 1e9, watch: null, path: [] });
      M.yaw = Math.atan2(P.x - M.x, P.z - M.z);
      const r = watchIt(sim, off ? 6 : 3, look(P, M, off));
      assert.ok(r.worst < 1.5, `graine ${seed}${off ? ', vue de côté' : ''} : plantée ${r.worst.toFixed(1)} s sous ses yeux`);
      if (!off) {
        assert.ok(r.charged, `graine ${seed} : fixée, elle charge`);
        n.fixee++;
      } else {
        assert.ok(!r.charged, `graine ${seed} : vue de côté et de loin, elle ne charge pas`);
        assert.ok(r.hidden || r.away > 3, `graine ${seed} : vue de côté, elle se glisse hors de vue (ou s'éloigne)`);
        n.cote++;
      }
    }
    // à l'abri dans la lumière franche, ou dans un recoin calme : elle le poursuivait, elle ne reste pas plantée devant
    {
      const sim = make(seed);
      const P = sim.player;
      const M = sim.monster;
      if (sim.brightCell(sim.map, P.x, P.z)) {
        const s = inView(sim, P, 8, 14, (p) => !sim.brightCell(sim.map, p.x, p.z));
        if (s) {
          Object.assign(M, { x: s.x, z: s.z, mode: 'chase', dormantT: 0, warpT: 1e9, unseenT: 0, lastSeenX: P.x, lastSeenZ: P.z, repathT: 0 });
          const r = watchIt(sim, 6, look(P, M));
          assert.ok(r.worst < 1.5, `graine ${seed}, à l'abri dans la lumière : plantée ${r.worst.toFixed(1)} s`);
          n.lumiere++;
        }
      }
    }
    {
      const sim = make(seed);
      const P = sim.player;
      const M = sim.monster;
      const nook = (sim.map.calm || [])[0];
      if (nook) {
        Object.assign(P, at(nook.cells[nook.cells.length - 1]));
        const s = inView(sim, P, 5, 12);
        if (s) {
          Object.assign(M, { x: s.x, z: s.z, mode: 'chase', dormantT: 0, warpT: 1e9, unseenT: 0, lastSeenX: P.x, lastSeenZ: P.z, repathT: 0 });
          const r = watchIt(sim, 6, look(P, M));
          assert.ok(r.worst < 1.5 && !r.grabbed, `graine ${seed}, dans un recoin calme : plantée ${r.worst.toFixed(1)} s${r.grabbed ? ', attrapé' : ''}`);
          n.recoin++;
        }
      }
    }
    // la première rencontre : vue de côté (pas en plein centre), elle disparaît vite elle aussi
    {
      const sim = new BackroomsSim({ seed, difficulty: 'normal' });
      if (sim.director) Object.assign(sim.director, { huntT: 1e9, fakeT: 1e9 });
      const P = sim.player;
      const M = sim.monster;
      // hors de la zone éclairée du départ (elle n'apparaît jamais dans la lumière franche), là où une longue vue s'ouvre
      const dim = (p) => !sim.brightCell(sim.map, p.x, p.z);
      const home = sim.map.walkable.map(at).find((p) => dim(p) && inView(sim, p, 13, 19, dim));
      if (home) Object.assign(P, home);
      sim.glimpseAt = 0;
      let show = null;
      for (let i = 0; i < 60 * 30 && !show; i++) {
        sim.events.length = 0;
        sim.step({ yaw: P.yaw + 0.01 });
        show = sim.events.find((e) => e.type === 'glimpse' && e.phase === 'show');
      }
      if (show) {
        let gone = null;
        let t = 0;
        for (; t < 3 && !gone; t += DT) {
          sim.events.length = 0;
          sim.step({ yaw: Math.atan2(-(M.x - P.x), -(M.z - P.z)) + 0.5 });
          gone = sim.events.find((e) => e.type === 'glimpse' && e.phase === 'gone');
        }
        assert.ok(gone && t < 2, `graine ${seed} : vue de côté, la première apparition dure ${t.toFixed(1)} s`);
        n.apparition++;
      }
    }
  }
  assert.ok(n.fixee >= 3 && n.cote >= 3 && n.lumiere + n.recoin >= 3 && n.apparition >= 3, `cas testés : ${JSON.stringify(n)}`);
});

test('triche : invisible de tous, elle réapparaît juste derrière un angle devant sa proie, ou disparaît', () => {
  let corner = 0;
  let behind = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const sim = new BackroomsSim({ map: createBackroomsMap(seed), difficulty: 'normal' });
    const P = sim.player;
    const M = sim.monster;
    M.dormantT = 0;
    if (sim.director) sim.director.phase = 'build';
    // elle est loin, hors de vue ; le joueur, hors de la lumière franche, regarde le long d'un couloir
    sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H);
    const far = sim.map.walkable.find((c) => Math.hypot((c.x + 0.5) * CELL_SIZE - P.x, (c.z + 0.5) * CELL_SIZE - P.z) > 50);
    M.x = (far.x + 0.5) * CELL_SIZE;
    M.z = (far.z + 0.5) * CELL_SIZE;
    M.floor = 0;
    M.mode = 'patrol';
    M.warpT = 0;
    M.stalkT = 99;
    M.ambushT = 99;
    M.unseenAllT = 5;
    const evs = [];
    let tell = null;
    let tellStep = -1;
    for (let i = 0; i < 150 && !evs.length; i++) {
      sim.events.length = 0;
      sim.step({ yaw: P.yaw });
      const t = sim.events.find((e) => e.type === 'tell');
      if (t && !tell) {
        tell = t;
        tellStep = i;
        assert.ok(Math.hypot(t.x - P.x, t.z - P.z) > 5, 'le signe vient de là où elle va surgir');
      }
      evs.push(...sim.events.filter((e) => e.type === 'warp'));
    }
    const w = evs[0];
    if (!w) continue;
    // jamais sans prévenir : un craquement ou un souffle, plus d'une seconde avant, de l'endroit même
    assert.ok(tell, 'un signe avant chaque apparition');
    assert.ok(tellStep >= 0 && Math.hypot(tell.x - M.x, tell.z - M.z) < 0.3, 'elle surgit là où on l\'a entendue');
    assert.ok(!sim.inSomeView(0, M.x, M.z), 'elle n\'apparaît jamais sous les yeux d\'un joueur');
    assert.ok(Math.hypot(M.x - P.x, M.z - P.z) > 6, 'pas collée au joueur, hors de portée de charge');
    if (w.kind === 'corner') {
      corner++;
      assert.equal(M.mode, 'watch', 'postée, elle attend');
    } else behind++;
  }
  assert.ok(corner + behind >= 8, `elle trouve où apparaître (${corner} devant, ${behind} derrière sur 12)`);
  // la disparition : elle finit d'observer, personne ne la regarde, elle est partie loin
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  M.dormantT = 0;
  sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H);
  const spot = sim.warpSpot(P, 'behind') || sim.warpSpot(P, 'corner');
  M.x = spot.x;
  M.z = spot.z;
  M.mode = 'watch';
  M.waitT = 0.01;
  M.warpT = 999;
  M.unseenAllT = 5;
  P.yaw = Math.atan2(M.x - P.x, M.z - P.z); // il lui tourne le dos
  for (let i = 0; i < 5; i++) sim.step({ yaw: P.yaw });
  assert.ok(sim.players.every((Q) => Math.hypot(Q.x - M.x, Q.z - M.z) >= 30), 'on se retourne : elle a disparu');
  sim.map.brightCells = null;
});

test('première rencontre : au bout du couloir, elle est là ; regardée, le néon claque et elle a disparu', () => {
  // (le joueur tourne sur place au départ : sur certaines cartes, aucun couloir assez long ne s'y prête)
  let shown = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const sim = new BackroomsSim({ seed, difficulty: 'normal' });
    const P = sim.player;
    const M = sim.monster;
    assert.ok(M.dormantT > 0 && sim.glimpseAt < M.dormantT, 'elle se montre pendant la minute de calme du début');
    sim.glimpseAt = 0;
    let show = null;
    // le joueur tourne lentement sur lui-même jusqu'à ce qu'elle se montre devant lui
    for (let i = 0; i < 60 * 30 && !show; i++) {
      sim.events.length = 0;
      sim.step({ yaw: P.yaw + 0.01 });
      show = sim.events.find((e) => e.type === 'glimpse' && e.phase === 'show');
    }
    if (!show) continue;
    shown++;
    const d = Math.hypot(M.x - P.x, M.z - P.z);
    assert.ok(d > 10 && d < 26, `au bout du couloir (${d.toFixed(1)} m)`);
    assert.ok(hasLineOfSight(sim.map, P.x, P.z, M.x, M.z), 'droit devant, bien en vue');
    assert.equal(M.mode, 'watch', 'immobile, elle regarde');
    // on la fixe : moins d'une seconde plus tard, le néon claque et elle n'est plus là
    let gone = null;
    for (let i = 0; i < 90 && !gone; i++) {
      sim.events.length = 0;
      sim.step({ yaw: Math.atan2(-(M.x - P.x), -(M.z - P.z)) });
      gone = sim.events.find((e) => e.type === 'glimpse' && e.phase === 'gone');
    }
    assert.ok(gone && gone.seen, 'regardée, elle disparaît');
    assert.ok(Math.hypot(M.x - P.x, M.z - P.z) >= 30, 'loin, très loin');
    assert.equal(M.mode, 'patrol');
    assert.equal(sim.glimpseAt, Infinity, 'une seule fois par partie');
  }
  assert.ok(shown >= 12, `elle se montre (${shown}/20)`);
});

test("à plusieurs : après un gel de l'hôte, la position de l'invité est reprise (pas de retour en arrière) ; les ambiances viennent de l'hôte", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const host = new BackroomsSim({ seed: 12, players, localId: 1 });
  const G = host.players[1];
  const at = { x: G.x, z: G.z };
  // un point accessible à une dizaine de mètres
  const far = host.map.walkable.map((c) => ({ x: (c.x + 0.5) * CELL_SIZE, z: (c.z + 0.5) * CELL_SIZE })).find((c) => Math.hypot(c.x - at.x, c.z - at.z) > 9 && Math.hypot(c.x - at.x, c.z - at.z) < 12);
  assert.ok(far, 'un point à une dizaine de mètres');
  host.step({}, { 2: { remote: true, seq: 100, pos: { x: at.x, z: at.z } } });
  // 2 s plus tard chez l'invité (l'hôte était figé) : 120 pas, à la course, ça passe
  host.step({}, { 2: { remote: true, seq: 220, pos: far } });
  assert.ok(Math.hypot(G.x - far.x, G.z - far.z) < 0.5, "l'hôte reprend la position de l'invité");
  // mais pas un bond impossible
  const back = { x: at.x, z: at.z };
  host.step({}, { 2: { remote: true, seq: 223, pos: back } });
  assert.ok(Math.hypot(G.x - far.x, G.z - far.z) < 0.5, 'un bond de 10 m en 3 pas est refusé');
  // les ambiances : tirées par l'hôte, avec un endroit et des tirages que tout le monde rejoue pareil
  const amb = [];
  for (let i = 0; i < 60 * 70; i++) {
    host.events.length = 0;
    host.step({}, {});
    amb.push(...host.events.filter((e) => e.type === 'amb'));
  }
  assert.ok(amb.length >= 1, `des ambiances (${amb.length})`);
  for (const e of amb) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.a) && e.u >= 0 && e.u <= 1 && ['rec', 'a', 'b', 'c'].includes(e.s));
});

test("même version, même carte : tous les fichiers du jeu sont versionnés, et l'empreinte voit une cassette déplacée", () => {
  const html = fs.readFileSync(new URL('../backrooms/index.html', import.meta.url), 'utf8');
  const listed = new Set([...html.matchAll(/'((?:engine|view)\/[\w-]+\.js|app\.js)'/g)].map((m) => m[1]));
  for (const dir of ['', 'engine/', 'view/']) {
    for (const f of fs.readdirSync(new URL('../backrooms/' + dir, import.meta.url))) {
      if (f.endsWith('.js')) assert.ok(listed.has(dir + f), `backrooms/index.html doit charger ${dir + f} à la version du Hub`);
    }
  }
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const a = new BackroomsSim({ seed: 77, players, localId: 1 });
  const b = new BackroomsSim({ seed: 77, players, localId: 2 });
  assert.equal(a.fp, b.fp, 'même graine, même empreinte');
  const cas = b.floors[1].cassettes[0];
  cas.x += 5;
  assert.notEqual(mapPrint(b.floors), a.fp, 'une cassette ailleurs : empreinte différente');
});

test('prélude : avant la première cassette, rien que la première apparition ; l\'entité n\'est pas là', () => {
  BackroomsSim.PRELUDE = true;
  try {
    for (let seed = 1; seed <= 4; seed++) {
      const sim = new BackroomsSim({ seed, difficulty: 'hard', players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], localId: 'a' });
      const M = sim.monster;
      assert.ok(sim.prelude, 'Level 0, aucune cassette : le prélude');
      const types = new Set();
      let glimpses = 0;
      // trois minutes à parler fort et à courir partout
      for (let i = 0; i < 60 * 180; i++) {
        sim.events.length = 0;
        const t = i / 60;
        sim.step({ my: 1, mx: Math.sin(t * 0.7), run: true, voice: 0.9, radio: (i % 600) < 200 }, { b: { my: 1, mx: Math.cos(t * 0.5), voice: 0.9 } });
        for (const e of sim.events) types.add(e.type);
        if (sim.events.some((e) => e.type === 'glimpse' && e.phase === 'show')) glimpses++;
        if (!M.glimpse) assert.ok(M.away, 'hors de l\'apparition, elle n\'est pas là');
        assert.ok(M.mode !== 'chase' && M.mode !== 'grab', 'jamais de poursuite');
        assert.ok(sim.players.every((P) => !(P.danger > 0) || M.glimpse), 'pas de bourdonnement');
      }
      assert.ok(glimpses <= 1, 'une seule apparition');
      for (const t of ['spotted', 'phantom', 'din', 'tell', 'warp', 'blackout']) assert.ok(!types.has(t), `rien d'autre : ${t}`);
      assert.ok(!sim.lightsOut, 'pas de néons qui meurent');
      assert.ok(sim.players.every((P) => P.status === 'alive'), 'personne ne meurt');
      // la première cassette : elle arrive, une vingtaine de secondes plus tard, et de loin
      sim.cassettes = 1;
      run(sim, 1);
      assert.ok(!sim.prelude);
      let back = 0;
      for (let i = 0; i < 60 * 30 && !back; i++) {
        sim.step({});
        if (!M.away) back = i / 60;
      }
      assert.ok(back > 0, 'elle est revenue');
    }
  } finally {
    BackroomsSim.PRELUDE = false;
  }
});

test('traque annoncée : les néons meurent un à un jusqu\'au joueur, puis elle est lâchée du fond', () => {
  let hunts = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const sim = new BackroomsSim({ seed, difficulty: 'normal' });
    const P = sim.player;
    const M = sim.monster;
    M.dormantT = 0;
    M.warpT = 1e9;
    sim.glimpseAt = Infinity;
    // elle rôde loin
    const far = sim.map.walkable.find((c) => Math.hypot((c.x + 0.5) * CELL_SIZE - P.x, (c.z + 0.5) * CELL_SIZE - P.z) > 60);
    M.x = (far.x + 0.5) * CELL_SIZE;
    M.z = (far.z + 0.5) * CELL_SIZE;
    M.stalkT = 99;
    M.ambushT = 99;
    sim.director.huntT = 0.01;
    sim.director.fakeT = 999;
    const offAt = [];
    let hunt = null;
    for (let i = 0; i < 60 * 8 && !hunt; i++) {
      sim.events.length = 0;
      sim.step({ yaw: P.yaw });
      for (const e of sim.events) if (e.type === 'phantom' && e.kind === 'neon') offAt.push(Math.hypot(e.x - P.x, e.z - P.z));
      hunt = sim.events.find((e) => e.type === 'hunt');
      if (sim.events.some((e) => e.type === 'rare' && e.kind === 'lightsOut')) assert.ok(sim.lightsOut && sim.lightsOut.hunt, 'c\'est une traque');
    }
    if (!hunt) continue;
    hunts++;
    assert.ok(offAt.length >= 3, 'plusieurs néons s\'éteignent');
    assert.ok(offAt[offAt.length - 1] < offAt[0], 'du plus loin jusqu\'à lui');
    assert.ok(!sim.inSomeView(0, M.x, M.z, 0.1) || Math.hypot(M.x - P.x, M.z - P.z) > 10, 'lâchée hors de vue, au fond');
    assert.ok(Math.hypot(M.x - P.x, M.z - P.z) < 30, 'tout près maintenant');
    assert.equal(M.mode, 'search', 'elle vient le chercher');
    assert.ok(Math.hypot(M.lastSeenX - P.x, M.lastSeenZ - P.z) < 0.5, 'droit sur lui');
  }
  assert.ok(hunts >= 6, `traques lancées (${hunts}/8)`);
});

test('recoin calme : elle n\'y voit ni n\'y entre ; au bout de 45 s, sa lampe grésille et plus rien n\'y protège', () => {
  let tested = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const sim = new BackroomsSim({ seed, difficulty: 'normal' });
    const nooks = sim.floors[0].calm;
    assert.ok(nooks.length >= 1, `des recoins calmes (graine ${seed})`);
    for (const n of nooks) {
      assert.ok(n.cells.length === 2 && !sim.map.isWall(n.gx, n.gz), 'un cul-de-sac libre');
      assert.ok(Math.hypot(n.x - sim.map.spawn.x, n.z - sim.map.spawn.z) >= 18, 'loin du départ');
    }
    const n = nooks[0];
    const P = sim.player;
    const M = sim.monster;
    M.dormantT = 0;
    M.warpT = 1e9;
    sim.glimpseAt = Infinity;
    sim.director.huntT = 1e9;
    P.x = n.x;
    P.z = n.z;
    P.flashlight = false;
    // elle le poursuit, juste devant l'entrée du recoin
    const ox = (n.cells[1].x + 0.5) * CELL_SIZE - n.dx * CELL_SIZE * 1.6;
    const oz = (n.cells[1].z + 0.5) * CELL_SIZE - n.dz * CELL_SIZE * 1.6;
    if (sim.map.isWall(Math.floor(ox / CELL_SIZE), Math.floor(oz / CELL_SIZE))) continue;
    tested++;
    M.x = ox;
    M.z = oz;
    M.mode = 'chase';
    M.lastSeenX = P.x;
    M.lastSeenZ = P.z;
    assert.ok(sim.calmAt(P), 'à l\'abri');
    let grabbed = false;
    for (let i = 0; i < 60 * 20; i++) {
      sim.step({ yaw: P.yaw });
      if (P.grabT > 0 || P.status !== 'alive') grabbed = true;
    }
    assert.ok(!grabbed, 'elle ne franchit pas le seuil');
    assert.notEqual(M.mode, 'chase', 'elle a cessé la poursuite');
    // il s'y éternise : la protection s'use
    sim.events.length = 0;
    for (let i = 0; i < 60 * (CALM_HOLD - 18); i++) sim.step({ yaw: P.yaw });
    assert.ok(!sim.calmAt(P), 'usé : plus d\'abri');
    assert.ok(n.wear >= 1);
    // dehors, il se recharge peu à peu
    P.x = sim.map.spawn.x;
    P.z = sim.map.spawn.z;
    for (let i = 0; i < 60 * CALM_HOLD * 3; i++) sim.updateCalm();
    assert.ok(n.wear < 0.05, 'reposé, il protège à nouveau');
  }
  assert.ok(tested >= 5, `recoins testés (${tested})`);
});

test('spectateurs : un mort fait grésiller le néon près d\'un vivant, ou frappe plus loin pour attirer l\'entité', () => {
  const sim = new BackroomsSim({ seed: 4, difficulty: 'normal', players: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }] });
  const [A, B] = sim.players;
  A.status = 'dead';
  sim.glimpseAt = Infinity;
  sim.monster.dormantT = 0;
  // E : le néon le plus proche de B grésille
  const lit = sim.map.lights.filter((l) => l.state === 'on').sort((a, b) => Math.hypot(a.x - B.x, a.z - B.z) - Math.hypot(b.x - B.x, b.z - B.z))[0];
  B.x = lit.x + 1;
  B.z = lit.z;
  sim.events.length = 0;
  sim.step({ useSel: true, view: 1 }, { 1: {} });
  const f = sim.events.find((e) => e.type === 'haunt');
  assert.ok(f && f.kind === 'flicker' && f.id === 1, 'le néon de B grésille');
  assert.equal(lit.state, 'flicker');
  // pas deux de suite
  sim.events.length = 0;
  sim.step({ whistle: true, view: 1 }, { 1: {} });
  assert.ok(!sim.events.some((e) => e.type === 'haunt'), 'il faut attendre');
  // après le délai : des coups devant B, qui attirent l'entité
  A.hauntAt = 0;
  sim.events.length = 0;
  sim.step({ whistle: true, view: 1 }, { 1: {} });
  const k = sim.events.find((e) => e.type === 'haunt');
  assert.ok(k && k.kind === 'knock', 'des coups');
  const dk = Math.hypot(k.x - B.x, k.z - B.z);
  assert.ok(dk > 4 && dk < 18, `un peu plus loin (${dk.toFixed(1)} m)`);
  assert.ok(A.hauntAt - sim.time > HAUNT_COOLDOWN - 1);
  // un vivant ne hante pas
  const before = sim.events.length;
  sim.step({ useSel: true }, { 1: { whistle: true } });
  assert.ok(!sim.events.slice(before).some((e) => e.type === 'haunt'));
});

test('elle préfère celui qui s\'isole ; plus on joue bien, plus elle triche (et inversement)', () => {
  const sim = new BackroomsSim({ seed: 9, difficulty: 'normal', players: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }, { id: 2, name: 'C' }] });
  const [A, B, C] = sim.players;
  const M = sim.monster;
  const cells = sim.map.walkable.map((c) => ({ x: (c.x + 0.5) * CELL_SIZE, z: (c.z + 0.5) * CELL_SIZE }));
  // A et B ensemble, C seul à 40 m d'eux ; l'entité un peu plus près du groupe
  const g = cells.find((c) => Math.hypot(c.x - M.x, c.z - M.z) > 25 && Math.hypot(c.x - M.x, c.z - M.z) < 30);
  const lone = cells.find((c) => Math.hypot(c.x - M.x, c.z - M.z) > 31 && Math.hypot(c.x - M.x, c.z - M.z) < 36 && Math.hypot(c.x - g.x, c.z - g.z) > 40);
  A.x = B.x = g.x;
  A.z = g.z;
  B.z = g.z + 0.5;
  C.x = lone.x;
  C.z = lone.z;
  for (const P of sim.players) P.seen = false;
  assert.equal(sim.senseMonster().id, 2, 'le joueur seul');
  const easy = new BackroomsSim({ seed: 9, skill: 0 });
  const pro = new BackroomsSim({ seed: 9, skill: 1 });
  assert.ok(easy.monster.dormantT > pro.monster.dormantT + 20, 'plus de répit au début pour qui débute');
  assert.equal(new BackroomsSim({ seed: 9, skill: 'x' }).skill, 0.5);
});

test('invités : ils voient les néons mourir et les recoins s\'user (seuls les néons changés voyagent)', () => {
  const host = new BackroomsSim({ seed: 3 });
  const guest = new BackroomsSim({ seed: 3 });
  const a = host.map.lights.find((l) => l.state === 'on');
  const b = host.floors[1].lights.find((l) => l.state === 'on');
  a.state = 'off';
  b.state = 'flicker';
  host.floors[0].calm[0].wear = 0.6;
  const snap = JSON.parse(JSON.stringify(host.snapshot()));
  assert.ok(JSON.stringify(snap).length < 900, 'un instantané léger');
  guest.applySnapshot(snap);
  assert.equal(guest.map.lights[host.map.lights.indexOf(a)].state, 'off');
  assert.equal(guest.floors[1].lights[host.floors[1].lights.indexOf(b)].state, 'flicker');
  assert.equal(guest.floors[0].calm[0].wear, 0.6);
  a.state = 'on';
  b.state = 'on';
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.equal(guest.map.lights[host.map.lights.indexOf(a)].state, 'on', 'rallumé chez l\'invité aussi');
  assert.equal(guest.floors[1].lights[host.floors[1].lights.indexOf(b)].state, 'on');
});

test('casier : caché, l\'entité ne le voit pas ; vu en entrant, elle vient le chercher', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 5, level: 1 });
  const hides = sim.map.hides;
  assert.ok(hides && hides.length >= 3, 'des casiers à l\'entrepôt');
  const P = sim.player;
  const h = hides[0];
  const f = hideFront(h);
  P.x = f.x;
  P.z = f.z;
  // l'entité loin, dos tourné
  sim.monster.x = P.x + 40;
  sim.monster.z = P.z;
  sim.step({ pick: true });
  assert.equal(P.hidden, h.id, 'F devant le casier : on s\'y enferme');
  assert.equal(P.flashlight, false);
  // elle arrive tout près sans l'avoir vu : elle ne le trouve pas tant qu'il retient son souffle
  sim.monster.x = h.x + h.dx * 2.5;
  sim.monster.z = h.z + h.dz * 2.5;
  sim.monster.mode = 'search';
  for (let i = 0; i < 60; i++) sim.step({ run: true });
  assert.equal(P.status, 'alive');
  assert.ok(!(P.grabT > 0), 'souffle retenu : elle passe');
  sim.step({ pick: true });
  assert.equal(P.hidden, -1, 'F pour ressortir');
});

test('Level 1 : les fusibles se portent jusqu\'au panneau et tombent avec celui qui meurt', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 3, level: 1 });
  const P = sim.player;
  const f0 = sim.map.fuses[0];
  P.x = f0.x;
  P.z = f0.z;
  sim.step();
  assert.equal(P.carry.length, 1, 'le fusible est en poche');
  sim.killPlayer(P);
  assert.equal(P.carry.length, 0);
  assert.equal(f0.taken, false, 'il est tombé par terre');
  assert.equal(sim.fuses, 0);
});

test('grande carte : générée sans erreur pour 200 graines, sortie loin du départ', () => {
  for (let sd = 0; sd < 200; sd++) {
    const m = createBackroomsMap(sd);
    const exitD = m.dist[m.exit.gz * m.W + m.exit.gx];
    assert.ok(exitD > 40, `graine ${sd} : la sortie est à ${exitD} cases du départ`);
    for (const c of m.cassettes) assert.ok(m.dist[c.gz * m.W + c.gx] > 0, `graine ${sd} : cassette ${c.id} atteignable`);
    assert.ok(m.lights.some((l) => l.state === 'off'), `graine ${sd} : il y a des zones sombres`);
  }
});

test("eau d'amande : rend la moitié de la gourde", () => {
  const m = createBackroomsMap(7);
  const sim = new BackroomsSim({ map: m, difficulty: 'peaceful' });
  sim.player.water = 10;
  const b = m.bottles[0];
  sim.player.x = b.x;
  sim.player.z = b.z;
  sim.step();
  assert.equal(b.taken, false, 'on ne ramasse plus en passant');
  sim.step({ pick: true });
  assert.equal(b.taken, true);
  assert.deepEqual(sim.player.inv, ['bottle', null], "F : la bouteille va dans l'inventaire");
  assert.ok(sim.player.water < 11, "elle ne se boit pas toute seule");
  const before = sim.player.water;
  sim.step({ useSel: true });
  assert.ok(Math.abs(sim.player.water - (before + ALMOND_WATER)) < 0.1, 'E : on boit la case choisie (+50)');
  assert.deepEqual(sim.player.inv, [null, null]);
  assert.ok(sim.drainEvents().some((e) => e.type === 'bottle'));
  // gourde pleine : on la garde
  sim.player.water = 99;
  sim.player.inv = ['bottle', null];
  sim.step({ useSel: true, sel: 1 });
  assert.deepEqual(sim.player.inv, ['bottle', null], 'pas soif : la bouteille reste dans le sac');
  assert.ok(sim.drainEvents().some((e) => e.type === 'useless'));
  // un nouvel étage : jamais à sec en arrivant
  sim.player.water = 5;
  sim.loadLevel(1);
  assert.equal(sim.player.water, WATER_LEVEL_MIN);
});

test("inventaire : deux cases d'objets ; plein, F échange l'objet de la case choisie contre celui du sol", () => {
  const m = createBackroomsMap(9);
  const sim = new BackroomsSim({ map: m, difficulty: 'peaceful' });
  const P = sim.player;
  assert.equal(INV_SIZE, 2);
  const ladder = m.items.find((i) => i.kind === 'ladder');
  for (const o of [m.bottles[0], m.batteries[0]]) {
    P.x = o.x;
    P.z = o.z;
    sim.step({ pick: true });
  }
  assert.deepEqual(P.inv, ['bottle', 'battery']);
  // plein : la case choisie (2, l'eau d'amande) part au sol à la place de l'échelle
  const at = { x: ladder.x, z: ladder.z };
  const n0 = m.items.length;
  P.x = ladder.x;
  P.z = ladder.z;
  sim.step({ pick: true, sel: 1 });
  assert.deepEqual(P.inv, ['ladder', 'battery']);
  const dropped = m.items.find((o) => !o.taken && o.kind === 'bottle' && Math.hypot(o.x - at.x, o.z - at.z) < 0.01);
  assert.ok(dropped, "l'eau d'amande est posée là où était l'échelle");
  assert.ok(!m.items.some((o) => !o.taken && o.kind === 'ladder'), "l'échelle n'est plus au sol");
  assert.equal(m.items.length, n0, "l'échange n'ajoute pas d'objet (avant, chaque échange en ajoutait un, sans fin)");
  // échanger encore et encore au même endroit : toujours le même nombre d'objets
  for (let i = 0; i < 6; i++) sim.step({ pick: true, sel: 1 });
  assert.equal(m.items.length, n0, 'des échanges répétés ne font pas grossir la partie');
  if (P.inv[0] !== 'ladder') sim.step({ pick: true, sel: 1 });
  assert.deepEqual(P.inv, ['ladder', 'battery']);
  // une case vide : F y range l'objet sans rien poser
  P.x = m.spawn.x;
  P.z = m.spawn.z;
  P.battery = 10;
  sim.step({ sel: 2 });
  sim.step({ useSel: true });
  assert.ok(P.battery > 60, 'E : la pile de la case 3 recharge la lampe');
  assert.deepEqual(P.inv, ['ladder', null]);
  P.x = dropped.x;
  P.z = dropped.z;
  const before = m.items.length;
  sim.step({ pick: true });
  assert.deepEqual(P.inv, ['ladder', 'bottle']);
  assert.equal(m.items.length, before, 'rien de posé : il restait une case');
  // E sur une eau d'amande quand on a soif : on la boit
  P.water = 40;
  sim.step({ useSel: true });
  assert.deepEqual(P.inv, ['ladder', null]);
  assert.ok(P.water > 89);
  // une case qui n'existe pas ne se choisit pas
  sim.step({ sel: INV_SIZE + 1 });
  assert.equal(P.sel, 2);
});

test("inventaire : G pose l'objet choisi devant soi (contre un mur : à ses pieds ; sur un trou : nulle part), un coéquipier le ramasse, l'invité le voit", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 9, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 9, players, localId: 2 });
  const wire = () => guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  const [A, B] = host.players;
  const m = host.map;
  const C = CELL_SIZE;
  // une case libre, loin des trous, avec un mur juste à l'est
  const cell = (() => {
    for (let gz = 1; gz < m.H - 1; gz++) for (let gx = 1; gx < m.W - 2; gx++) {
      if (m.grid[gz * m.W + gx] !== T.FLOOR || m.grid[gz * m.W + gx + 1] !== T.WALL || m.pitAt(gx, gz) >= 0) continue; // un vrai mur (pas une cloison fine, au milieu de la case)
      if ([[-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => m.pitAt(gx + dx, gz + dz) >= 0 || m.grid[(gz + dz) * m.W + gx + dx] !== T.FLOOR)) continue;
      if (host.isColliding((gx + 0.5) * C, (gz + 0.5) * C, 0.5)) continue;
      // et rien de posé contre ce mur (un meuble du décor) : on s'y tiendra, à 40 cm
      if (host.isColliding((gx + 1) * C - 0.4, (gz + 0.5) * C, 0.3)) continue;
      return { gx, gz };
    }
  })();
  assert.ok(cell, 'une case contre un mur');
  const cx = (cell.gx + 0.5) * C;
  const cz = (cell.gz + 0.5) * C;
  A.x = cx;
  A.z = cz;
  A.yaw = Math.PI / 2; // regarde vers l'ouest (devant : -sin(yaw), -cos(yaw))
  B.x = m.spawn.x;
  B.z = m.spawn.z;
  A.inv = [null, 'bottle'];
  const n0 = m.items.length;
  host.drainEvents();
  host.step({ sel: 2, drop: true });
  assert.deepEqual(A.inv, [null, null], 'G : la case choisie se vide');
  const ev = host.drainEvents().find((e) => e.type === 'drop');
  assert.ok(ev && ev.kind === 'bottle' && ev.id === 1, "l'équipe entend tomber l'eau d'amande");
  const it = m.items.find((o) => !o.taken && o.kind === 'bottle' && Math.hypot(o.x - (cx - DROP_AHEAD), o.z - cz) < 0.01);
  assert.ok(it, 'posée par terre, juste devant soi');
  assert.ok(m.items.length <= n0 + 1, "au plus un objet de plus (on reprend d'abord un objet déjà ramassé)");
  assert.ok(Math.hypot(it.x - A.x, it.z - A.z) < 1.4, 'à portée de F');
  // un deuxième objet posé au même endroit : à côté du premier, pas dedans
  A.inv = [null, 'battery'];
  host.step({ sel: 2, drop: true });
  const bat = m.items.find((o) => !o.taken && o.kind === 'battery' && Math.hypot(o.x - A.x, o.z - A.z) < 1);
  assert.ok(bat && Math.hypot(bat.x - it.x, bat.z - it.z) >= 0.28, 'le deuxième objet se pose à côté du premier');
  bat.taken = true;
  wire();
  const gi = guest.map.items.find((o) => !o.taken && o.kind === 'bottle' && Math.hypot(o.x - it.x, o.z - it.z) < 0.02);
  assert.ok(gi, "l'invité la voit au même endroit");
  assert.deepEqual(guest.players.find((p) => p.id === 1).inv, [null, null], "et l'inventaire de A, vide, chez lui aussi");
  // B la ramasse
  B.x = it.x;
  B.z = it.z;
  host.step({}, { 2: { pick: true } });
  assert.ok(B.inv.includes('bottle') && it.taken, 'un coéquipier la ramasse');
  wire();
  assert.ok(guest.player.inv.includes('bottle') && !guest.map.items.some((o) => !o.taken && Math.hypot(o.x - it.x, o.z - it.z) < 0.02), "chez l'invité, elle est dans son sac");
  // face au mur : à ses pieds
  A.inv = [null, 'battery'];
  A.x = (cell.gx + 1) * C - 0.4;
  A.z = cz;
  A.yaw = -Math.PI / 2; // vers l'est, le mur
  host.step({ sel: 2, drop: true });
  assert.ok(m.items.some((o) => !o.taken && o.kind === 'battery' && Math.hypot(o.x - A.x, o.z - A.z) < 0.05), 'contre un mur : à ses pieds');
  // une case vide : rien à poser
  host.drainEvents();
  host.step({ sel: 1, drop: true });
  assert.ok(host.drainEvents().some((e) => e.type === 'emptySlot'));
  // au-dessus d'un trou du couloir piégé : nulle part où le poser
  let pit = null;
  for (let gz = 0; gz < m.H && !pit; gz++) for (let gx = 0; gx < m.W && !pit; gx++) if (m.pitAt(gx, gz) >= 0 && !m.pits[m.pitAt(gx, gz)].deep) pit = { gx, gz };
  assert.ok(pit, 'un trou à cet étage');
  A.inv = ['bottle', null];
  A.x = (pit.gx + 0.5) * C;
  A.z = (pit.gz + 0.5) * C;
  host.drainEvents();
  host.step({ sel: 1, drop: true });
  assert.ok(host.drainEvents().some((e) => e.type === 'noDrop'), 'au-dessus du vide : refusé');
  assert.equal(A.inv[0], 'bottle', "l'objet reste dans le sac");
});

test("renfoncement : la cassette en hauteur s'attrape seulement depuis l'échelle, qu'il faut aller chercher", () => {
  for (const sd of [2, 9, 31]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd });
    const m = sim.map;
    const N = m.niche;
    assert.ok(N, `graine ${sd} : un renfoncement`);
    const cas = m.cassettes.find((c) => c.id === N.cas);
    assert.ok(cas.high);
    const ladder = m.items.find((i) => i.kind === 'ladder');
    assert.ok(ladder, "une échelle sur la carte");
    const d = bfsDist(m, N.gx, N.gz, ladder.gx, ladder.gz);
    assert.ok(d >= 6 && d <= 40, `graine ${sd} : échelle à ${d} cases du renfoncement (dans les parages)`);
    const P = sim.player;
    // sans échelle, même juste dessous : trop haut
    P.x = N.baseX;
    P.z = N.baseZ;
    sim.step();
    assert.equal(cas.collected, false, 'trop haut sans échelle');
    // on va chercher l'échelle, on la pose dessous (E), on grimpe
    P.x = ladder.x;
    P.z = ladder.z;
    sim.step({ pick: true });
    assert.deepEqual(P.inv, ['ladder', null], "l'échelle va dans l'inventaire");
    P.x = N.baseX + 1.5;
    P.z = N.baseZ;
    if (sim.isColliding(P.x, P.z, 0.3)) {
      P.x = N.baseX;
      P.z = N.baseZ;
    }
    sim.step({ useSel: true });
    assert.ok(N.ladder, 'échelle posée');
    assert.deepEqual(P.inv, [null, null]);
    P.x = N.baseX;
    P.z = N.baseZ;
    sim.step();
    assert.ok(P.onLadder, "en haut de l'échelle");
    assert.equal(cas.collected, false, 'il faut encore la prendre');
    sim.step({ pick: true });
    assert.ok(cas.collected, 'F : cassette récupérée');
  }
});

test("échelle : le caméscope y mène s'il ne reste que la cassette perchée, ou si elle tombe des mains d'un mort (l'équipe est prévenue, l'invité le sait)", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  for (const sd of [2, 9, 31]) {
    const host = new BackroomsSim({ difficulty: 'peaceful', seed: sd, players, localId: 1 });
    const guest = new BackroomsSim({ difficulty: 'peaceful', seed: sd, players, localId: 2 });
    const wire = () => guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
    const [A, B] = host.players;
    const m = host.map;
    const N = m.niche;
    const ladder = m.items.find((i) => i.kind === 'ladder');
    const others = m.cassettes.filter((c) => !c.high);
    // A loin de tout, au départ ; B au pied de l'échelle
    const sigOf = (inB = {}) => {
      host.step({}, { 2: inB });
      return A.sigTo;
    };
    assert.equal(sigOf(), 'goal', `graine ${sd} : des cassettes à trouver, le signal les suit`);
    // il ne reste à l'étage que la cassette perchée : le signal mène à l'échelle
    for (const c of others.slice(1)) c.collected = true;
    others[0].collected = true;
    assert.equal(sigOf(), 'ladder', "il ne reste que la cassette perchée : à l'échelle");
    A.x = ladder.x + 0.6;
    A.z = ladder.z;
    host.step();
    assert.ok(A.signal > 0.9, "tout près de l'échelle, le signal est au plus fort");
    // B la ramasse : le signal de A repart vers la cassette (le renfoncement)
    B.x = ladder.x;
    B.z = ladder.z;
    A.x = host.map.spawn.x;
    A.z = host.map.spawn.z;
    sigOf({ pick: true });
    assert.ok(B.inv.includes('ladder'), "B a l'échelle");
    assert.equal(sigOf(), 'goal', "quelqu'un a l'échelle : vers la cassette");
    // une autre cassette reste à trouver ; B meurt l'échelle en main, loin du renfoncement
    others[0].collected = false;
    host.drainEvents();
    host.killPlayer(B);
    const ev = host.drainEvents().find((e) => e.type === 'ladderDrop');
    assert.ok(ev && ev.name === 'B', "l'équipe apprend que B a lâché l'échelle");
    const lying = m.items.find((i) => i.kind === 'ladder' && !i.taken);
    assert.ok(lying && lying.lost && Math.hypot(lying.x - B.x, lying.z - B.z) < 1, 'elle est par terre, là où il est tombé');
    assert.equal(sigOf(), 'ladder', "l'échelle perdue d'abord, même s'il reste une autre cassette");
    wire();
    assert.equal(guest.player.status, 'dead');
    const gl = guest.map.items.find((i) => i.kind === 'ladder' && !i.taken);
    assert.ok(gl && gl.lost && Math.abs(gl.x - lying.x) < 0.02, "l'invité la voit au même endroit, perdue");
    // A la ramasse puis la pose : plus de guidage vers l'échelle
    A.x = lying.x;
    A.z = lying.z;
    host.step({ pick: true });
    assert.ok(A.inv.includes('ladder') && !lying.lost);
    wire();
    assert.ok(!guest.map.items.some((i) => i.lost), "chez l'invité aussi, elle n'est plus perdue");
    // posée à côté du pied du renfoncement (sans grimper dans la foulée)
    let placed = false;
    for (const [ox, oz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
      if (placed || host.isColliding(N.baseX + ox, N.baseZ + oz, 0.3)) continue;
      A.x = N.baseX + ox;
      A.z = N.baseZ + oz;
      A.sel = A.inv.indexOf('ladder') + 1;
      host.step({ useSel: true });
      placed = N.ladder;
    }
    assert.ok(N.ladder, 'échelle posée');
    assert.equal(m.cassettes.find((c) => c.high).collected, false);
    others[0].collected = true;
    A.x = host.map.spawn.x;
    A.z = host.map.spawn.z;
    assert.equal(sigOf(), 'goal', 'échelle posée : vers la cassette perchée');
  }
});

test("couloir piégé : une cassette n'est accessible qu'en traversant les trous", () => {
  for (const sd of [1, 4, 8, 15, 23, 42, 77]) {
    const m = createBackroomsMap(sd);
    const v = m.cassettes.find((c) => c.vault);
    assert.ok(v, `graine ${sd} : une cassette gardée`);
    assert.ok(m.pits.length >= 6);
    const g = m.grid.map((val, i) => (m.pitAt(i % m.W, Math.floor(i / m.W)) >= 0 ? T.WALL : val));
    const d = bfs(g, m.W, m.H, m.spawn.gx, m.spawn.gz);
    assert.ok(d[v.gz * m.W + v.gx] < 0, `graine ${sd} : impossible de contourner les trous`);
    assert.ok(m.dist[v.gz * m.W + v.gx] > 0, 'mais accessible en les traversant');
    for (const c of m.cassettes) if (!c.vault) assert.ok(d[c.gz * m.W + c.gx] >= 0, 'les autres cassettes sans trou');
    assert.ok(d[m.exit.gz * m.W + m.exit.gx] >= 0, "l'ascenseur sans trou");
  }
});

test("sifflet (T) : les autres l'entendent ; trop de coups rapprochés attirent l'entité", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 40 });
  const P = sim.player;
  const M = sim.monster;
  // l'entité rôde à 30 m, sans voir le joueur
  M.x = P.x + 30;
  M.z = P.z;
  M.mode = 'patrol';
  const origRandom = Math.random;
  Math.random = () => 0.99; // pas de coup de chance : il faut insister
  try {
    sim.step({ whistle: true });
    sim.step({ whistle: true });
    const ev = sim.drainEvents().filter((e) => e.type === 'whistle');
    assert.equal(ev.length, 1, 'un coup de sifflet à la fois');
    assert.notEqual(M.mode, 'search', 'un coup : elle ne vient pas encore');
    run(sim, WHISTLE_CD + 0.05);
    sim.step({ whistle: true });
    run(sim, WHISTLE_CD + 0.05);
    sim.step({ whistle: true });
    assert.equal(M.mode, 'search', "au 3e coup rapproché, elle vient voir");
    assert.ok(Math.hypot(M.lastSeenX - P.x, M.lastSeenZ - P.z) < 0.01);
  } finally {
    Math.random = origRandom;
  }
});

test('murs : chaque graine donne un dédale différent', () => {
  const a = createBackroomsMap(1);
  const b = createBackroomsMap(2);
  let diff = 0;
  for (let i = 0; i < a.grid.length; i++) if (a.grid[i] !== b.grid[i]) diff++;
  assert.ok(diff > a.grid.length * 0.1, `${diff} cases différentes`);
});

test("l'entité perd le joueur quand elle ne le voit plus pendant quelques secondes", () => {
  const m = createBackroomsMap(11);
  const sim = new BackroomsSim({ map: m });
  sim.monster.mode = 'chase';
  for (let i = 0; i < 60 * 6 && sim.monster.mode === 'chase'; i++) {
    // on la garde loin, hors de vue, pour tester la perte de vue seule
    sim.monster.x = m.monsterSpawn.x;
    sim.monster.z = m.monsterSpawn.z;
    sim.step({ my: 0 });
  }
  assert.notEqual(sim.monster.mode, 'chase');
});

test("lampe torche : la pile se vide, la lampe s'éteint, une pile la recharge", () => {
  const m = createBackroomsMap(5);
  const sim = new BackroomsSim({ map: m, difficulty: 'peaceful' });
  assert.ok(m.batteries.length >= 6, 'des piles dans le dédale');
  sim.player.hasLamp = true;
  sim.player.flashlight = true;
  for (let i = 0; i < 60 * 300; i++) sim.step({});
  assert.equal(sim.player.battery, 0);
  assert.equal(sim.player.flashlight, false, "la lampe s'éteint à plat");
  sim.step({ toggleFlashlight: true });
  assert.equal(sim.player.flashlight, false, 'impossible de la rallumer sans pile');
  const b = m.batteries[0];
  sim.player.x = b.x;
  sim.player.z = b.z;
  sim.step({ pick: true });
  sim.step({ useSel: true });
  assert.ok(sim.player.battery > 50, 'la pile recharge la lampe');
  sim.step({ toggleFlashlight: true });
  assert.equal(sim.player.flashlight, true);
});

test("Level 1 : l'entrepôt, ses étagères, ses 3 fusibles et le monte-charge", () => {
  for (const sd of [1, 2, 3, 50, 99]) {
    const m = createWarehouseMap(sd);
    assert.equal(m.level, 1);
    assert.ok(m.shelves.length > 60, `graine ${sd} : des rangées d'étagères`);
    assert.ok(m.elevator, `graine ${sd} : un monte-charge`);
    assert.equal(m.fuses.length, FUSES);
    for (const f of m.fuses) assert.ok(m.dist[f.gz * m.W + f.gx] > 0, `graine ${sd} : fusible ${f.id} atteignable`);
    assert.ok(m.dist[m.exit.gz * m.W + m.exit.gx] > 30, `graine ${sd} : le monte-charge est loin`);
    let shelf = 0;
    for (const v of m.grid) if (v === T.SHELF) shelf++;
    assert.ok(shelf > 100);
    // une étagère bloque le passage et la vue
    const sh = m.shelves[0];
    assert.ok(m.isWall(sh.gx, sh.gz));
  }
});

test('Level 1 : les fusibles rapportés au panneau ouvrent le monte-charge, qui descend aux Poolrooms (Level 37)', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 4, level: 1 });
  assert.equal(sim.open, false);
  const lk = sim.map.fuses.find((f) => f.locker >= 0);
  assert.ok(lk, 'un des fusibles est rangé dans un casier');
  sim.player.x = lk.x;
  sim.player.z = lk.z;
  sim.step();
  assert.equal(lk.taken, false, 'celui du casier ne se ramasse pas en passant devant');
  takeFuses(sim);
  assert.equal(sim.fuses, FUSES);
  assert.equal(sim.player.hidden, -1);
  assert.equal(sim.open, false, 'il faut encore les brancher au panneau');
  sim.player.x = sim.map.exit.x;
  sim.player.z = sim.map.exit.z;
  sim.step();
  assert.equal(sim.delivered, FUSES, 'les fusibles sont au panneau');
  assert.equal(sim.powered, false, 'il faut encore relancer le monte-charge');
  run(sim, PANEL_T + 0.2);
  assert.equal(sim.powered, false, 'sans les disjoncteurs généraux, le panneau ne répond pas');
  throwMains(sim);
  assert.equal(sim.mains, true, "seul, les disjoncteurs tiennent le temps de courir de l'un à l'autre");
  sim.player.x = sim.map.exit.x;
  sim.player.z = sim.map.exit.z;
  run(sim, PANEL_T + 0.2);
  assert.equal(sim.powered, true);
  assert.ok(sim.drainEvents().some((e) => e.type === 'powered'));
  assert.equal(sim.open, false, 'le monte-charge descend encore');
  assert.ok(sim.liftCallT > LIFT_CALL_T - 1 && sim.hunt, "elle traque l'équipe pendant ce temps");
  run(sim, sim.liftCallT + 0.1);
  assert.equal(sim.open, true, 'le monte-charge est arrivé');
  const E = sim.map.elevator;
  sim.player.x = E.x;
  sim.player.z = E.z;
  sim.step();
  assert.equal(sim.player.status, 'alive', 'le monte-charge aussi attend le bouton');
  sim.step({ pick: true });
  run(sim, LIFT_CLOSE_T + 0.1);
  run(sim, DEPART_T + 0.2);
  assert.equal(sim.state, 'playing');
  assert.equal(sim.level, 2, 'on arrive aux Poolrooms');
  assert.ok(sim.drainEvents().some((e) => e.type === 'level' && e.level === 2));
  // rien à ramasser : les toboggans sont ouverts dès l'arrivée ; on se glisse dans l'un d'eux
  const sl = sim.map.slides[2]; // le bleu (le rouge mène au Terror Hotel, le jaune aux Tuyauteries, le bleu au Level 7)
  assert.equal(sim.map.fuses.length, 0, 'aucun objet à trouver aux Poolrooms');
  assert.equal(sim.open, true, 'les toboggans sont ouverts dès l\'arrivée');
  sim.player.x = sl.x - sl.dx * 0.6;
  sim.player.z = sl.z - sl.dz * 0.6;
  sim.step();
  assert.equal(sim.player.status, 'elevator');
  assert.equal(sim.slide, 2, 'le toboggan bleu est pris');
  run(sim, SLIDE_T + 0.2);
  assert.equal(sim.state, 'playing');
  assert.equal(sim.level, OCEAN_LEVEL, "le toboggan bleu mène au Level 7, l'océan");
});

test("Level 7 : l'océan, le radeau (monter, mener, descendre), les bidons, la chose sous l'eau et la porte", () => {
  // la carte, sur plusieurs graines : on part au sec, le radeau flotte, la porte et les bidons sont sur la terre
  for (const seed of [1, 7, 77, 4242]) {
    const m = createOceanMap(seed);
    assert.equal(m.cassettes.length, CANS, 'trois bidons');
    assert.ok(!m.inSea(m.spawn.x, m.spawn.z) && !m.inSea(m.exit.x, m.exit.z), 'départ et porte au sec');
    assert.ok(m.cassettes.every((c) => !m.inSea(c.x, c.z)), 'bidons au sec');
    assert.ok(m.inSea(m.raft0.x, m.raft0.z) && m.inSea(m.monsterSpawn.x, m.monsterSpawn.z), "le radeau et la chose sont dans l'eau");
    assert.ok(m.collide(m.raft0.x, m.raft0.z, 0.3), "à pied, on ne va pas dans l'eau");
    // les maisons : de leur ponton, on va à pied jusqu'au bidon (portes de la façade et de la cloison) ; de la maison du
    // départ, jusqu'au ponton où attend la barque
    const reach = (from, to) => {
      const S = 0.25;
      const k = (x, z) => Math.round(x / S) + ',' + Math.round(z / S);
      const seen = new Set([k(from.x, from.z)]);
      const q = [[from.x, from.z]];
      while (q.length) {
        const [x, z] = q.shift();
        if (Math.hypot(x - to.x, z - to.z) < 0.5) return true;
        for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
          const nx = x + dx;
          const nz = z + dz;
          if (seen.has(k(nx, nz)) || m.collide(nx, nz, 0.3)) continue;
          seen.add(k(nx, nz));
          q.push([nx, nz]);
        }
      }
      return false;
    };
    assert.equal(m.houses.length, 4, 'la maison du départ et trois maisons à bidon');
    for (const hs of m.houses) {
      const P = hs.porch;
      const porch = { x: P.side === 'w' ? P.x0 + 1.25 : P.side === 'e' ? P.x1 - 1.25 : (P.x0 + P.x1) / 2, z: P.side === 'n' ? P.z0 + 1.25 : P.side === 's' ? P.z1 - 1.25 : (P.z0 + P.z1) / 2 };
      const can = m.cassettes.find((c) => c.x > P.x0 && c.x < P.x1 && c.z > P.z0 && c.z < P.z1);
      assert.ok(hs.o.kind === 'start' ? reach(m.spawn, porch) : reach(porch, can), `maison ${hs.o.id} (${hs.o.kind}) : on y circule`);
    }
  }
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 5, players: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }], localId: 0, level: OCEAN_LEVEL });
  sim.arriveT = 0;
  const m = sim.map;
  const R = sim.raft;
  const M = sim.monster;
  const [A, B] = sim.players;
  M.restT = 9999; // (la chose dort pendant qu'on apprend à mener)
  // monter : le premier tient la barre
  A.x = R.x;
  A.z = m.raft0.z + RAFT.hl + 0.8;
  B.x = A.x + 0.5;
  B.z = A.z;
  sim.step({ pick: true }, { 1: { pick: true } });
  assert.deepEqual(R.seats.slice(0, 2), [0, 1], 'A à la barre, B passager');
  // mener : en avant, le radeau avance et boit l'essence ; ceux qui sont à bord suivent
  run(sim, 4, { my: 1 }, { 1: {} });
  assert.ok(R.v > RAFT.speed * 0.8 && R.fuel < FUEL_START, `il avance (${R.v.toFixed(1)} m/s) et consomme`);
  const p = seatPos(R, 1);
  assert.ok(Math.hypot(B.x - p.x, B.z - p.z) < 1e-6, 'le passager suit le radeau');
  // descendre au large : impossible
  sim.step({}, { 1: { pick: true } });
  assert.ok(sim.drainEvents().some((e) => e.type === 'raftNoLand'), 'pas de terre à portée');
  // la chose entend le moteur et fond sur le radeau ; en marche, elle emporte le passager
  M.restT = 0;
  M.x = R.x + 25;
  M.z = R.z;
  M.mode = 'patrol';
  let took = null;
  for (let i = 0; i < 60 * 15 && !took; i++) {
    sim.step({ my: 1, mx: 0.3 }, { 1: {} });
    took = sim.drainEvents().find((e) => e.type === 'leviTake');
  }
  assert.ok(took && took.id === 1 && B.status === 'dead', 'le passager a été emporté');
  // moteur coupé : elle perd la trace
  M.restT = 0;
  M.mode = 'chase';
  run(sim, 6, {}, { 1: {} });
  assert.notEqual(M.mode, 'chase', 'moteur coupé, elle abandonne');
  // un bidon : de l'essence en plus ; la porte : la fin
  const s2 = new BackroomsSim({ difficulty: 'normal', seed: 5, players: [{ id: 0, name: 'A' }], localId: 0, level: OCEAN_LEVEL });
  s2.arriveT = 0;
  s2.monster.restT = 9999;
  const P = s2.player;
  const c = s2.map.cassettes[0];
  P.x = c.x;
  P.z = c.z;
  s2.step({ pick: true });
  assert.ok(Math.abs(s2.raft.fuel - (FUEL_START + 0.38)) < 1e-6, 'le bidon remplit le réservoir');
  P.x = s2.map.exit.x;
  P.z = s2.map.exit.z;
  run(s2, DEPART_T + 2);
  assert.equal(s2.state, 'won', 'la porte sort des Backrooms');
});

test('Level 1 : la première coupure est un vrai noir de 15 à 20 s, au bout de deux minutes environ', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 8, level: 1 });
  let start = -1;
  let len = 0;
  for (let i = 0; i < 60 * 200; i++) {
    sim.step();
    for (const e of sim.drainEvents()) {
      if (e.type === 'blackout' && start < 0) start = sim.time;
      if (e.type === 'power' && start >= 0 && !len) len = sim.time - start;
    }
  }
  assert.ok(start >= L1_FIRST_BLACKOUT[0] - 0.1 && start < 200, `elle tombe à ${start.toFixed(0)} s`);
  assert.ok(len >= 14.9 && len <= 20.1, `elle dure ${len.toFixed(1)} s`);
});

test("Level 1 : l'entité se cache au bout des étagères pour tendre une embuscade", () => {
  let ambushes = 0;
  for (const sd of [3, 5, 9, 12]) {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: sd, level: 1 });
    const P = sim.player;
    const M = sim.monster;
    // le joueur marche dans une grande allée ; l'entité est à 25 m, hors de vue
    M.x = P.x + 25;
    M.z = P.z;
    M.ambushT = 0;
    M.dormantT = 0; // (en pleine partie : passé le calme de l'arrivée)
    P.yaw = -Math.PI / 2;
    sim.step({});
    if (M.mode === 'ambush') {
      ambushes++;
      assert.ok(M.silent, "elle se tait en embuscade");
      assert.ok(!hasLineOfSight(sim.map, P.x, P.z, M.ambush.x, M.ambush.z), 'cachée de la vue du joueur');
      assert.ok(sim.map.isShelfSide(M.ambush.gx, M.ambush.gz), 'contre une étagère');
    }
  }
  assert.ok(ambushes >= 2, `${ambushes} embuscades sur 4`);
});

test("à plusieurs : le bouton de la cabine attend les autres, sinon on part sans eux", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }];
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 21, players, localId: 1 });
  takeKey(sim);
  for (const c of sim.allCassettes) {
    putOn(sim, sim.player, c);
    sim.step(); // (en haut de l'échelle pour la cassette perchée)
    sim.step({ pick: true });
  }
  assert.equal(sim.cassettes, 6, "les cassettes comptent pour toute l'équipe");
  run(sim, FINALE_WAIT + 0.1);
  assert.ok(sim.open);
  const E = sim.fm(sim.realFloor).elevator;
  // tout le monde à l'étage du vrai ascenseur, au départ de cet étage (pas au-dessus d'un puits sans fond)
  const S0 = sim.fm(sim.realFloor).spawn;
  for (const P of sim.players) Object.assign(P, { floor: sim.realFloor, x: S0.x, z: S0.z });
  const [a, b, c] = sim.players;
  sim.monster.x = sim.monster.z = -999; // loin de tout le monde
  a.x = E.x; a.z = E.z;
  sim.step();
  assert.equal(a.status, 'alive', 'dans la cabine, on reste joueur');
  assert.ok(Math.abs(sim.rage - 1 / 2) < 1e-9, "l'entité s'énerve");
  // A appuie : les autres sont dehors, il faut confirmer
  sim.step({ pick: true });
  assert.ok(sim.drainEvents().some((e) => e.type === 'liftWait' && e.n === 2), 'on prévient : deux joueurs dehors');
  assert.equal(sim.liftT, 0, 'les portes restent ouvertes');
  b.x = E.x; b.z = E.z;
  sim.step();
  assert.ok(Math.abs(sim.rage - 1) < 1e-9, 'le dernier dehors : colère au maximum');
  // A confirme : C reste dehors
  sim.step({ pick: true });
  assert.ok(sim.liftT > 0, 'deuxième appui : les portes se ferment');
  run(sim, LIFT_CLOSE_T + 0.1);
  assert.equal(a.status, 'elevator');
  assert.equal(b.status, 'elevator');
  assert.equal(c.status, 'dead', 'C est resté dehors');
  assert.ok(sim.drainEvents().some((e) => e.type === 'leftBehind' && e.id === c.id));
  assert.ok(sim.departT > 0, 'la cabine part');
  run(sim, DEPART_T + 0.2);
  assert.equal(sim.level, 1);
  assert.ok(sim.players.every((p) => p.status === 'alive'), "tout le monde au Level 1 (C revient à l'étage suivant)");
  // tous ensemble dans la cabine : un seul appui suffit
  const s2 = new BackroomsSim({ difficulty: 'normal', seed: 21, players, localId: 1 });
  s2.cassettes = 6;
  takeKey(s2);
  s2.startFinale();
  const E2 = s2.fm(s2.realFloor).elevator;
  s2.monster.x = s2.monster.z = -999;
  for (const P of s2.players) Object.assign(P, { floor: s2.realFloor, x: E2.x, z: E2.z });
  s2.step({}, { 2: { pick: true } });
  assert.ok(s2.liftT > 0, "un invité peut appuyer sur le bouton");
  run(s2, LIFT_CLOSE_T + 0.1);
  assert.ok(s2.players.every((p) => p.status === 'elevator'));
});

test("à plusieurs : plus il y a de monde à l'abri, plus l'entité est rapide et voit loin", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }];
  const speed = (inside) => {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 5, players, localId: 1 });
    sim.cassettes = 6;
    takeKey(sim);
    for (let i = 0; i < inside; i++) sim.players[i].status = 'elevator';
    const P = sim.players[2];
    sim.monster.mode = 'chase';
    sim.monster.x = P.x + 5;
    sim.monster.z = P.z;
    sim.updateMonster();
    return sim.monster.speed;
  };
  assert.ok(speed(2) > speed(1) && speed(1) > speed(0));
});

test("à plusieurs : un joueur attrapé devient spectateur, la partie continue ; il revient à l'étage suivant", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 33, players, localId: 1 });
  const [a, b] = sim.players;
  sim.monster.x = a.x + 0.4;
  sim.monster.z = a.z;
  b.x = a.x + 30; // loin
  a.grabs = 1; // déjà agrippé une fois : cette prise-ci est mortelle
  sim.step();
  assert.equal(a.status, 'dead');
  assert.equal(sim.state, 'playing', 'B joue encore');
  assert.equal(sim.viewPlayer(0).id, b.id, 'A regarde B');
  sim.cassettes = 6;
  takeKey(sim);
  sim.startFinale();
  sim.realFloor = 0; // (le test choisit lui-même le vrai ascenseur)
  sim.unlockLevel0();
  b.x = sim.map.elevator.x;
  b.z = sim.map.elevator.z;
  sim.monster.x = sim.monster.z = -999;
  sim.step({}, { 2: { pick: true } });
  run(sim, LIFT_CLOSE_T + 0.1);
  assert.ok(sim.departT > 0, "B, seul vivant, entre et appuie : l'ascenseur part");
  run(sim, DEPART_T + 0.2);
  assert.equal(sim.level, 1);
  assert.equal(sim.players[0].status, 'alive', 'A revient au Level 1');
});

test("réseau : l'invité reçoit l'état de l'hôte, se déplace chez lui et suit le changement d'étage", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'normal', seed: 77, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 77, players, localId: 2 });
  const wire = () => guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.deepEqual(Array.from(guest.map.grid), Array.from(host.map.grid), 'même graine : même carte');
  host.monster.x = host.monster.z = -999;
  // l'invité avance chez lui et annonce sa position ; l'hôte la reprend
  const g = guest.player;
  for (let i = 0; i < 60; i++) guest.predict({ my: 1, yaw: g.yaw });
  const hg = host.players.find((p) => p.id === 2);
  host.step({}, { 2: { pos: { x: g.x, z: g.z }, yaw: g.yaw } });
  assert.ok(Math.hypot(hg.x - g.x, hg.z - g.z) < 0.01, "l'hôte a repris la position de l'invité");
  // une position impossible (téléportation) est refusée
  host.step({}, { 2: { pos: { x: hg.x + 20, z: hg.z } } });
  assert.ok(Math.hypot(hg.x - g.x, hg.z - g.z) < 3, 'téléportation refusée');
  // l'hôte ramasse une cassette : l'invité la voit disparaître et le compteur monte
  const c = host.map.cassettes.find((q) => !q.high);
  host.player.x = c.x;
  host.player.z = c.z;
  host.step({ pick: true });
  wire();
  assert.equal(guest.cassettes, 1);
  assert.equal(guest.allCassettes.find((q) => q.id === c.id).collected, true);
  // tout le monde dans l'ascenseur : l'invité passe au Level 1 avec la même carte
  host.cassettes = 6;
  takeKey(host);
  host.startFinale();
  host.realFloor = 0; // (le test choisit lui-même le vrai ascenseur)
  host.unlockLevel0();
  for (const P of host.players) {
    P.x = host.map.elevator.x;
    P.z = host.map.elevator.z;
  }
  host.step({ pick: true });
  run(host, LIFT_CLOSE_T + 0.1);
  run(host, DEPART_T + 0.2);
  wire();
  assert.equal(guest.level, 1);
  assert.deepEqual(Array.from(guest.map.grid), Array.from(host.map.grid), 'même entrepôt');
  assert.equal(guest.player.status, 'alive');
  // coupure de courant et entité : l'invité les reçoit
  host.blackout = 12;
  host.monster.x = host.players[1].x + 6;
  host.monster.z = host.players[1].z;
  host.monster.dormantT = 0; // (passé le calme de l'arrivée, où elle se tait)
  host.monster.silent = false;
  wire();
  assert.ok(guest.blackout > 0);
  assert.ok(guest.monster.danger > 0.3, "l'invité entend l'entité approcher");
  // un joueur quitte la partie : il disparaît chez l'invité
  host.removePlayer(1);
  wire();
  assert.equal(guest.players.length, 1);
});

test('départ : pas de table, chacun a déjà sa lampe dans la case 1, éteinte', () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }];
  for (const sd of [3, 14, 15, 92, 653]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd, players, localId: 1 });
    assert.ok(!sim.table, `graine ${sd} : pas de table au départ`);
    assert.ok(sim.players.every((p) => p.hasLamp && !p.flashlight), 'tout le monde part équipé, lampe éteinte');
    // la touche 1 allume et éteint sa lampe
    sim.step({ toggleFlashlight: true });
    assert.equal(sim.player.flashlight, true);
    assert.ok(!sim.drainEvents().some((e) => e.type === 'noLamp'));
    sim.step({ toggleFlashlight: true });
    assert.equal(sim.player.flashlight, false);
  }
});

test("course infinie, chez l'hôte comme chez l'invité ; accroupi, on ne court pas", () => {
  for (const guest of [false, true]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 3 });
    const P = sim.player;
    const go = (inp) => (guest ? sim.predict({ my: 1, yaw: P.yaw, ...inp }) : sim.step({ my: 1, yaw: P.yaw, ...inp }));
    let ran = 0;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      P.yaw += i % 120 === 0 ? Math.PI / 2 : 0; // tourner de temps en temps pour ne pas rester collé à un mur
      go({ run: true });
      if (P.running) ran++;
    }
    assert.ok(ran > 0.9 * Math.round(20 / DT), `${guest ? 'invité' : 'hôte'} : on court sans s'arrêter (${ran})`);
    go({ run: true, crouch: true });
    assert.equal(P.running, false);
  }
});

test('départ à plusieurs : chacun dans son coin, à portée de sifflet, et pareil chez tout le monde', () => {
  const players = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: 'P' + id }));
  for (const sd of [3, 14, 42, 92, 653]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd, players, localId: 1 });
    const guest = new BackroomsSim({ difficulty: 'peaceful', seed: sd, players, localId: 4 });
    const ps = sim.players;
    assert.equal(new Set(ps.map((p) => `${p.x},${p.z}`)).size, ps.length, `graine ${sd} : personne au même endroit`);
    for (const [i, p] of ps.entries()) {
      assert.equal(p.x, guest.players[i].x, 'même départ chez un invité');
      assert.equal(p.z, guest.players[i].z);
      assert.ok(!sim.isColliding(p.x, p.z, 0.3, 0), `graine ${sd} : ${p.name} pas dans un mur ni un meuble`);
      for (const q of ps) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 45, 'assez près pour entendre siffler');
    }
  }
  // seul : au départ habituel
  const solo = new BackroomsSim({ difficulty: 'peaceful', seed: 3 });
  assert.equal(solo.player.x, solo.map.spawn.x);
});

test("un joueur tombé au Level 0 repart au Level 1 avec une lampe (éteinte, comme au départ)", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 1 });
  const [a, b] = sim.players;
  a.status = 'dead'; // attrapé avant d'avoir pris sa lampe
  sim.cassettes = 6;
  takeKey(sim);
  sim.startFinale();
  sim.realFloor = 0; // (le test choisit lui-même le vrai ascenseur)
  sim.unlockLevel0();
  b.x = sim.map.elevator.x;
  b.z = sim.map.elevator.z;
  sim.step({}, { 2: { pick: true } });
  run(sim, LIFT_CLOSE_T + 0.1);
  run(sim, DEPART_T + 0.2);
  assert.equal(sim.level, 1);
  const a1 = sim.players.find((p) => p.id === 1);
  assert.equal(a1.status, 'alive');
  assert.ok(a1.hasLamp && !a1.flashlight);
  assert.ok(!sim.table, "plus de table à l'étage suivant");
});

// hasard reproductible pour les tests d'équilibre
const withSeed = (seed, fn) => {
  const orig = Math.random;
  let s = seed;
  Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  try {
    return fn();
  } finally {
    Math.random = orig;
  }
};
// un joueur posé sur l'arête entre les deux premiers trous du couloir, face à la suite
const onBeam = (sd) => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd });
  const [p0, p1] = sim.map.pits;
  const P = sim.player;
  // deux trous voisins : l'arête est sur leur bord commun
  P.x = p0.gx === p1.gx ? Math.round(p0.x / CELL_SIZE) * CELL_SIZE : (p0.x + p1.x) / 2;
  P.z = p0.gz === p1.gz ? Math.round(p0.z / CELL_SIZE) * CELL_SIZE : (p0.z + p1.z) / 2;
  return { sim, P };
};

test("couloir piégé : il tourne, impossible de le traverser tout droit", () => {
  for (const sd of [1, 4, 8, 15, 23, 42, 77]) {
    const m = createBackroomsMap(sd);
    const xs = new Set(m.pits.map((p) => p.gx));
    const zs = new Set(m.pits.map((p) => p.gz));
    assert.ok(xs.size > 2 && zs.size > 2, `graine ${sd} : au moins un virage`);
  }
});

test("barre d'équilibre : sans rien faire on bascule dans le trou du côté où l'on penche ; avec Q / D on tient", () => {
  for (const sd of [1, 4, 8]) {
    const { sim, P } = onBeam(sd);
    sim.step();
    assert.ok(P.onBeam, `graine ${sd} : sur l'arête`);
    assert.equal(P.floor, 0);
    // sans rien faire : on tombe en quelques secondes
    let t = 0;
    withSeed(sd, () => {
      while (P.floor === 0 && t < 20) {
        sim.step();
        t += DT;
      }
    });
    assert.ok(P.floor === 1 && t > 0.5 && t < 15, `graine ${sd} : tombé à l'étage du dessous au bout de ${t.toFixed(1)} s`);
    assert.ok(sim.drainEvents().some((e) => e.type === 'fall' && e.balance));
    // en corrigeant : on tient
    const b = onBeam(sd);
    withSeed(sd + 7, () => {
      for (let i = 0; i < 60 * 20; i++) b.sim.step({ mx: Math.abs(b.P.tilt) > 0.12 ? -Math.sign(b.P.tilt) : 0 });
    });
    assert.equal(b.P.floor, 0, `graine ${sd} : tenu 20 s en corrigeant`);
  }
  // pas trop sensible : un joueur qui ne réagit qu'au bout de 0,4 s (et d'un coup) traverse une arête de trois cases
  // en marchant, presque à chaque fois
  let held = 0;
  for (let sd = 1; sd <= 24; sd++) {
    const b = onBeam(1 + (sd % 3) * 3);
    const seen = [];
    let mx = 0;
    b.P.moving = true; // les à-coups de la marche
    withSeed(100 + sd, () => {
      for (let i = 0; i < 60 * 5.5 && b.P.floor === 0; i++) {
        seen.push(b.P.tilt);
        const t = seen[Math.max(0, seen.length - 1 - 24)];
        if (Math.abs(t) > 0.3) mx = -Math.sign(t);
        else if (Math.abs(t) < 0.12) mx = 0;
        b.sim.balance(b.P, mx); // seulement l'équilibre : on reste sur l'arête (le pas en avant n'y change rien)
        if (Math.abs(b.P.tilt) >= 1) b.P.floor = -1;
      }
    });
    if (b.P.floor === 0) held++;
  }
  assert.ok(held >= 21, `réflexes de 0,4 s : ${held} traversées sur 24`);
});

test("barre d'équilibre : on n'y avance que tout droit et lentement, Q / D ne font pas de pas de côté", () => {
  const { sim, P } = onBeam(4);
  sim.step();
  const x0 = P.x;
  const z0 = P.z;
  P.tilt = 0;
  withSeed(3, () => sim.step({ mx: 1 }));
  assert.ok(Math.hypot(P.x - x0, P.z - z0) < 1e-6, 'Q / D : pas de déplacement');
  assert.ok(P.tiltV > 0, 'D penche à droite');
  // pas de course sur l'arête
  P.tilt = 0;
  P.tiltV = 0;
  withSeed(5, () => sim.step({ my: 1, run: true }));
  assert.equal(P.running, false);
});

test("réseau : un invité qui perd l'équilibre chez lui tombe chez l'hôte, et l'inclinaison se voit", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 1 });
  const [p0, p1] = host.map.pits;
  const g = host.players[1];
  g.x = p0.gx === p1.gx ? Math.round(p0.x / CELL_SIZE) * CELL_SIZE : (p0.x + p1.x) / 2;
  g.z = p0.gz === p1.gz ? Math.round(p0.z / CELL_SIZE) * CELL_SIZE : (p0.z + p1.z) / 2;
  host.step({}, { 2: { remote: true, pos: { x: g.x, z: g.z }, tilt: 0.7 } });
  assert.equal(g.tilt, 0.7);
  assert.ok(g.onBeam);
  host.step({}, { 2: { remote: true, beamFall: 1 } });
  assert.equal(g.floor, 1, "l'invité est tombé à l'étage du dessous");
});

test("Level 0 : aucune cassette du bas sous un trou du haut (on la verrait au fond du puits sans pouvoir la prendre)", () => {
  for (let sd = 1; sd <= 60; sd++) {
    const [up, down] = createLevel0(sd).floors;
    for (const c of down.cassettes) assert.ok(up.pits.every((p) => Math.hypot(p.x - c.x, p.z - c.z) >= 6), `graine ${sd} : cassette ${c.id} sous un trou`);
  }
});

test("Level 0 sur deux étages : les trous mènent en bas, deux escaliers loin des trous, les cassettes réparties", () => {
  for (const sd of [1, 7, 19, 33, 64]) {
    const L = createLevel0(sd);
    const [up, down] = L.floors;
    assert.equal(L.stairs.length, 2, `graine ${sd} : deux escaliers`);
    for (const st of L.stairs) {
      assert.ok(up.pits.every((p) => Math.abs(p.gx - st.gx) + Math.abs(p.gz - st.gz) >= 6), 'loin des trous');
      assert.ok(up.dist[st.gz * up.W + st.gx] >= 0 && down.dist[st.gz * down.W + st.gx] >= 0, 'accessible aux deux étages');
    }
    for (const p of up.pits) assert.ok(down.dist[p.gz * down.W + p.gx] >= 0, 'on atterrit sur du sol accessible');
    assert.ok(down.cassettes.length >= 1 && up.cassettes.length >= 1, 'des cassettes aux deux étages');
    assert.deepEqual([...up.cassettes, ...down.cassettes].map((c) => c.id).sort(), [0, 1, 2, 3, 4, 5]);
    assert.equal(up.cassettes.length, 4, "4 cassettes en haut");
    assert.equal(down.cassettes.length, 2, "2 cassettes en bas");
    assert.ok(up.elevator && down.elevator, 'un ascenseur à chaque étage');
  }
});

test("Level 0 : des puits sans fond à l'étage du bas, en grille au milieu d'une salle, jamais sur un passage obligé", () => {
  for (let sd = 1; sd <= 40; sd++) {
    const L = createLevel0(sd);
    const [up, down] = L.floors;
    const deep = down.pits.filter((p) => p.deep);
    assert.ok(deep.length >= 6, `graine ${sd} : des puits (${deep.length})`);
    assert.ok(up.pits.every((p) => !p.deep), 'en haut, les trous mènent en bas');
    const W = down.W;
    const set = new Set(deep.map((p) => p.gz * W + p.gx));
    // sans traverser les puits, on rejoint les escaliers, les cassettes et les cases où l'on atterrit en tombant du haut
    const g = down.grid.map((v, i) => (set.has(i) ? T.WALL : v));
    const st = L.stairs[0];
    const d = bfs(g, W, down.H, Math.floor(st.down.x / CELL_SIZE), Math.floor(st.down.z / CELL_SIZE));
    const must = [...L.stairs.map((q) => [Math.floor(q.down.x / CELL_SIZE), Math.floor(q.down.z / CELL_SIZE)]), ...down.cassettes.map((c) => [c.gx, c.gz]), ...up.pits.map((p) => [p.gx, p.gz])];
    for (const [x, z] of must) assert.ok(d[z * W + x] >= 0, `graine ${sd} : (${x}, ${z}) joignable sans les puits`);
    // rien posé dedans ; loin des cases d'atterrissage
    for (const it of down.items) assert.ok(down.pitAt(it.gx, it.gz) < 0, `graine ${sd} : objet dans un puits`);
    for (const p of deep) assert.ok(up.pits.every((q) => Math.max(Math.abs(q.gx - p.gx), Math.abs(q.gz - p.gz)) >= 4), `graine ${sd} : puits sous un trou du haut`);
  }
});

test('puits sans fond : chaque arête entre deux puits débouche, à ses deux bouts, sur du sol libre (jamais sur un mur ni un meuble)', () => {
  for (let sd = 1; sd <= 30; sd++) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd });
    const down = sim.floors[1];
    const W = down.W;
    const set = new Set(down.pits.filter((p) => p.deep).map((p) => p.gz * W + p.gx));
    const has = (x, z) => set.has(z * W + x);
    let ends = 0;
    for (const k of set) {
      const gx = k % W;
      const gz = (k - gx) / W;
      for (const lineX of [true, false]) {
        // deux puits voisins : l'arête est la ligne qui les sépare ; on la suit jusqu'au bout, dans les deux sens
        if (lineX ? !has(gx + 1, gz) : !has(gx, gz + 1)) continue;
        for (const s of [-1, 1]) {
          let n = 1;
          while (lineX ? has(gx, gz + s * n) && has(gx + 1, gz + s * n) : has(gx + s * n, gz) && has(gx + s * n, gz + 1)) n++;
          const x = lineX ? (gx + 1) * CELL_SIZE : (s > 0 ? gx + n : gx - n + 1) * CELL_SIZE + s * 0.6;
          const z = lineX ? (s > 0 ? gz + n : gz - n + 1) * CELL_SIZE + s * 0.6 : (gz + 1) * CELL_SIZE;
          if (lineX ? has(gx, gz + s * n) || has(gx + 1, gz + s * n) : has(gx + s * n, gz) || has(gx + s * n, gz + 1)) continue; // le bord du champ
          ends++;
          assert.ok(!sim.isColliding(x, z, PLAYER_RADIUS, 1), `graine ${sd} : l'arête finit contre un obstacle en (${(x / CELL_SIZE).toFixed(1)}, ${(z / CELL_SIZE).toFixed(1)})`);
          assert.ok(sim.pitUnder(x, z, 1) < 0, `graine ${sd} : l'arête finit dans le vide`);
        }
      }
    }
    assert.ok(ends > 0, `graine ${sd} : des arêtes`);
  }
});

// un joueur à l'étage du bas, sur l'arête entre deux puits voisins
const onDeepBeam = (sd) => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd });
  const down = sim.floors[1];
  const deep = down.pits.filter((p) => p.deep);
  const p0 = deep[0];
  const p1 = deep.find((q) => Math.abs(q.gx - p0.gx) + Math.abs(q.gz - p0.gz) === 1);
  const P = sim.player;
  P.floor = 1;
  P.x = p0.gx === p1.gx ? p0.x : (p0.x + p1.x) / 2;
  P.z = p0.gz === p1.gz ? p0.z : (p0.z + p1.z) / 2;
  P.yaw = p0.gx === p1.gx ? Math.PI / 2 : 0; // le long de l'arête
  sim.monster.floor = 0;
  return { sim, P, p0 };
};

test("puits sans fond : y entrer tue, sans entité qui surgit ; ce qu'on portait reste au bord", () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 11 });
  const P = sim.player;
  const pit = sim.floors[1].pits.find((p) => p.deep);
  P.floor = 1;
  P.x = pit.x + 0.3;
  P.z = pit.z;
  P.inv[0] = 'battery';
  sim.monster.floor = 0;
  sim.step();
  assert.equal(P.status, 'dead', 'mort');
  assert.equal(P.floor, 1, "pas d'étage en dessous");
  const ev = sim.drainEvents();
  assert.ok(ev.some((e) => e.type === 'abyss' && e.id === P.id && e.x === pit.x && e.z === pit.z));
  assert.ok(ev.some((e) => e.type === 'dead' && e.abyss));
  assert.ok(!ev.some((e) => e.type === 'jumpscare'), "pas d'entité qui surgit");
  const bat = sim.floors[1].items.find((i) => i.kind === 'battery' && !i.taken && Math.hypot(i.x - pit.x, i.z - pit.z) < 6);
  assert.ok(bat, 'la pile est tombée au bord');
  assert.ok(sim.floors[1].pitAt(bat.gx, bat.gz) < 0, 'pas dans le puits');
});

test("puits sans fond : l'arête tient comme en haut, mais perdre l'équilibre est mortel (chez l'invité aussi)", () => {
  for (const sd of [3, 9]) {
    const { sim, P } = onDeepBeam(sd);
    sim.step();
    assert.ok(P.onBeam, `graine ${sd} : sur l'arête`);
    let t = 0;
    withSeed(sd, () => {
      while (P.status === 'alive' && t < 20) {
        sim.step();
        t += DT;
      }
    });
    assert.equal(P.status, 'dead', `graine ${sd} : tombé au bout de ${t.toFixed(1)} s`);
    assert.ok(sim.drainEvents().some((e) => e.type === 'abyss' && e.balance));
    // en corrigeant : on tient
    const b = onDeepBeam(sd);
    withSeed(sd + 7, () => {
      for (let i = 0; i < 60 * 10; i++) b.sim.step({ mx: Math.abs(b.P.tilt) > 0.12 ? -Math.sign(b.P.tilt) : 0 });
    });
    assert.equal(b.P.status, 'alive', `graine ${sd} : tenu 10 s en corrigeant`);
  }
  // un invité qui bascule chez lui meurt chez l'hôte, et l'invité le voit
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 3, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 3, players, localId: 2 });
  const deep = host.floors[1].pits.filter((p) => p.deep);
  const p0 = deep[0];
  const p1 = deep.find((q) => Math.abs(q.gx - p0.gx) + Math.abs(q.gz - p0.gz) === 1);
  const g = host.players[1];
  g.floor = 1;
  g.x = p0.gx === p1.gx ? p0.x : (p0.x + p1.x) / 2;
  g.z = p0.gz === p1.gz ? p0.z : (p0.z + p1.z) / 2;
  host.monster.floor = 0;
  host.step({}, { 2: { remote: true, pos: { x: g.x, z: g.z }, tilt: 0.7 } });
  assert.ok(g.onBeam);
  host.step({}, { 2: { remote: true, beamFall: 1 } });
  assert.equal(g.status, 'dead', "l'invité est tombé dans le puits");
  assert.equal(host.players[0].status, 'alive');
  guest.applySnapshot(host.snapshot());
  assert.equal(guest.player.status, 'dead', "l'invité se voit mort");
});

test("chute : par un trou, on atterrit à l'étage du dessous, juste en dessous ; l'escalier fait remonter", () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 7 });
  const P = sim.player;
  const pit = sim.map.pits[0];
  P.x = pit.x + 0.2;
  P.z = pit.z;
  sim.step();
  assert.equal(P.floor, 1, "en bas");
  assert.ok(Math.hypot(P.x - pit.x, P.z - pit.z) < 0.01, 'juste sous le trou');
  assert.ok(sim.drainEvents().some((e) => e.type === 'fall'));
  // sonné un instant : pas de pas tout de suite
  const x0 = P.x;
  sim.step({ my: 1 });
  assert.equal(P.x, x0);
  // l'escalier coudé : de l'étage du bas on remonte en marchant, marche après marche, demi-tour sur le palier,
  // sans être téléporté
  const st = sim.stairs[0];
  const C = CELL_SIZE;
  const W = (u, v) => ({ x: st.ox + st.dx * u + st.px * v, z: st.oz + st.dz * u + st.pz * v });
  const walk = (pts, check) => {
    for (const w of pts) {
      for (let i = 0; i < 400 && Math.hypot(P.x - w.x, P.z - w.z) > 0.25; i++) {
        P.yaw = Math.atan2(-(w.x - P.x), -(w.z - P.z));
        const before = { x: P.x, z: P.z, y: feetY(sim.stairs, P.x, P.z, P.floor) };
        sim.step({ my: 1, yaw: P.yaw });
        check(before);
      }
      assert.ok(Math.hypot(P.x - w.x, P.z - w.z) <= 0.25, `atteint ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`);
    }
  };
  run(sim, 2.5);
  P.x = st.down.x;
  P.z = st.down.z;
  // la porte du bas est cadenassée elle aussi : il faut d'abord trouver la clé de cet étage
  for (let i = 0; i < 60; i++) {
    const w = W(0.3, C / 2);
    sim.step({ my: 1, yaw: Math.atan2(-(w.x - P.x), -(w.z - P.z)) });
  }
  assert.ok(!stairAt(sim.stairs, P.x, P.z), 'tombé sans clé : la porte du bas ne cède pas');
  sim.floors[1].key.taken = true;
  sim.floors[0].key.taken = true;
  P.x = st.down.x;
  P.z = st.down.z;
  let climbed = false;
  let top = -Infinity;
  walk([W(0.3, C / 2), W(2.5 * C, C / 2), W(2.5 * C, 1.5 * C), W(0.3, 1.5 * C), st.up], (b) => {
    const y = feetY(sim.stairs, P.x, P.z, P.floor);
    assert.ok(Math.hypot(P.x - b.x, P.z - b.z) < 0.2, 'pas de téléportation');
    assert.ok(y >= b.y - 1e-9 && y - b.y < 0.2, 'les pieds montent peu à peu');
    if (Math.abs(y + FLOOR_DY / 2) < 0.01) climbed = true;
    top = Math.max(top, y);
  });
  assert.ok(climbed, 'on est passé par le palier, à mi-hauteur');
  assert.equal(P.floor, 0, "remonté par l'escalier");
  assert.ok(FLOOR_DY > 6, 'les étages sont loin l\'un de l\'autre');
  // et on redescend par le même chemin
  walk([W(0.3, 1.5 * C), W(2.5 * C, 1.5 * C), W(2.5 * C, C / 2), W(0.3, C / 2), st.down], () => {});
  assert.equal(P.floor, 1, 'redescendu');
  // pas de raccourci d'une volée à l'autre par-dessus la rampe du milieu
  P.x = W(1.0 * C, C / 2).x;
  P.z = W(1.0 * C, C / 2).z;
  P.floor = 1;
  const goal = W(1.0 * C, 1.5 * C);
  for (let i = 0; i < 120; i++) sim.step({ my: 1, yaw: Math.atan2(-(goal.x - P.x), -(goal.z - P.z)) });
  assert.equal(stairAt(sim.stairs, P.x, P.z).lane, 'A', 'resté sur la première volée');
  // on ne monte pas sur les marches par le côté, et on ne tombe pas dans la trémie depuis l'étage du haut
  for (const side of [W(1.5 * C, -0.5 * C), W(1.5 * C, 2.5 * C), W(3.5 * C, C), W(-0.5 * C, 1.5 * C), W(-0.5 * C, 0.5 * C)]) {
    for (const floor of [0, 1]) {
      if (sim.isColliding(side.x, side.z, 0.38, floor)) continue;
      P.floor = floor;
      P.x = side.x;
      P.z = side.z;
      // les deux entrées permises : en bas de la première volée (étage du bas), en haut de la seconde (étage du haut)
      const lA = stairLocal(st, side.x, side.z);
      if ((lA.u < 0 && lA.v < C && floor === 1) || (lA.u < 0 && lA.v > C && floor === 0)) continue;
      for (let i = 0; i < 180; i++) sim.step({ my: 1, yaw: Math.atan2(-(st.cx - P.x), -(st.cz - P.z)) });
      assert.ok(!stairAt(sim.stairs, P.x, P.z), `étage ${floor} : bloqué au bord de l'escalier`);
      assert.equal(P.floor, floor);
    }
  }
});

test("Level 0 : la cage d'escalier ne coupe aucun étage, et le couloir piégé a son point de départ", () => {
  for (const sd of [1, 7, 19, 33, 64, 101]) {
    const L = createLevel0(sd);
    const [up, down] = L.floors;
    for (const st of L.stairs) assert.equal(st.cells.length, 6, 'deux volées et un palier');
    for (const [m, entry] of [[up, 'up'], [down, 'down']]) {
      const blocked = new Set(L.stairs.flatMap((st) => st.cells.map((c) => c.gz * m.W + c.gx)));
      const g = m.grid.map((v, i) => (blocked.has(i) ? 2 : v));
      const st = L.stairs[0];
      const d = bfs(g, m.W, m.H, Math.floor(st[entry].x / CELL_SIZE), Math.floor(st[entry].z / CELL_SIZE));
      for (let i = 0; i < g.length; i++) if (m.dist[i] >= 0 && !blocked.has(i)) assert.ok(d[i] >= 0, `graine ${sd} : tout l'étage reste accessible`);
    }
    if (up.trap) assert.ok(!up.isWall(Math.floor(up.trap.x / CELL_SIZE), Math.floor(up.trap.z / CELL_SIZE)), 'départ du parcours sur le sol');
  }
});

test("le faux ascenseur est toujours le plus proche de l'équipe (le coéquipier le plus près compte)", () => {
  for (const seed of [11, 23, 57]) {
    for (const near of [0, 1]) {
      const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
      const sim = new BackroomsSim({ difficulty: 'peaceful', seed, players, localId: 1 });
      const [a, b] = sim.players;
      // A attend devant l'ascenseur de l'étage « near » ; B est quelque part à l'autre étage, loin de l'ascenseur
      const X = sim.fm(near).exit;
      Object.assign(a, { floor: near, x: X.x, z: X.z });
      const other = sim.fm(1 - near);
      const spot = other.walkable.reduce((best, c) => (Math.hypot(c.x * CELL_SIZE - other.exit.x, c.z * CELL_SIZE - other.exit.z) > Math.hypot(best.x * CELL_SIZE - other.exit.x, best.z * CELL_SIZE - other.exit.z) ? c : best));
      Object.assign(b, { floor: 1 - near, x: (spot.x + 0.5) * CELL_SIZE, z: (spot.z + 0.5) * CELL_SIZE });
      sim.cassettes = 6;
      takeKey(sim);
      sim.startFinale();
      assert.equal(sim.realFloor, 1 - near, `graine ${seed} : celui devant lequel attend A se referme`);
      assert.ok(sim.fm(near).elevator.fake);
    }
  }
});

test("portes de la cabine : elles poussent celui qui reste entre les vantaux, et refermées on ne les traverse plus", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 1 });
  const [a, b] = sim.players;
  sim.cassettes = 6;
  takeKey(sim);
  sim.startFinale();
  sim.realFloor = 0;
  sim.unlockLevel0();
  sim.monster.x = sim.monster.z = -999;
  const E = sim.map.elevator;
  const fx = E.x - E.dx * (CELL_SIZE / 2);
  const fz = E.z - E.dz * (CELL_SIZE / 2);
  const lz = (P) => (P.x - fx) * E.dx + (P.z - fz) * E.dz;
  // A entre à peine (dans le plan des portes), B se tient sur le seuil, côté couloir
  Object.assign(a, { x: fx + E.dx * 0.06, z: fz + E.dz * 0.06 });
  Object.assign(b, { x: fx - E.dx * 0.1, z: fz - E.dz * 0.1 });
  assert.ok(sim.inCabin(a) && !sim.inCabin(b));
  sim.step({ pick: true }, {});
  sim.step({ pick: true }, {}); // à plusieurs : second appui, on part sans B
  assert.ok(sim.liftT > 0, 'les portes se ferment');
  run(sim, LIFT_SHUT_T - 0.05);
  assert.ok(lz(a) >= LIFT_FACE + PLAYER_RADIUS - 0.01, 'A a été poussé au fond de la cabine');
  assert.ok(lz(b) <= -PLAYER_RADIUS + 0.01, 'B a été repoussé dans le couloir');
  // portes jointes : la baie est un mur, des deux côtés
  run(sim, (LIFT_CLOSE_T - LIFT_SHUT_T) / 2);
  assert.ok(sim.liftT > 0);
  assert.ok(sim.isColliding(fx + E.dx * 0.1, fz + E.dz * 0.1, 0.3, 0), 'plus de passage entre les vantaux');
  assert.ok(sim.isColliding(fx - E.dx * 0.15, fz - E.dz * 0.15, 0.3, 0), 'ni depuis le couloir');
});

test("ascenseurs : un en haut, un en bas ; les 6 cassettes trouvées, le faux devient un mur et seul le vrai emmène", () => {
  for (const real of [0, 1]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 11 });
    sim.realFloor = real;
    const fake = 1 - real;
    // fermés tous les deux, impossibles à distinguer
    for (const f of sim.floors) assert.ok(sim.isColliding(f.elevator.x, f.elevator.z, 0.3, sim.floors.indexOf(f)));
    takeKey(sim);
    for (const c of sim.allCassettes) {
      putOn(sim, sim.player, c);
      sim.step();
      sim.step({ pick: true });
    }
    assert.equal(sim.cassettes, 6);
    assert.ok(!sim.fm(fake).elevator.fake, 'pendant la pause, rien ne bouge encore');
    // le faux est toujours celui qui est le plus près de l'équipe : on attend devant celui de l'étage « fake »
    Object.assign(sim.player, { floor: fake, x: sim.fm(fake).exit.x, z: sim.fm(fake).exit.z });
    run(sim, FINALE_WAIT + 0.1);
    assert.equal(sim.realFloor, real, 'le vrai est le plus loin');
    assert.ok(sim.fm(fake).elevator.fake, 'le faux est démasqué');
    assert.ok(!sim.fm(real).elevator.fake);
    assert.ok(sim.isColliding(sim.fm(fake).elevator.x, sim.fm(fake).elevator.z, 0.3, fake), "le faux n'est plus qu'un mur");
    assert.ok(!sim.isColliding(sim.fm(real).elevator.x, sim.fm(real).elevator.z, 0.3, real), 'le vrai est ouvert');
    // le caméscope mène au vrai ascenseur, de partout : à l'étage du faux, vers l'escalier (ou d'abord la clé de la
    // porte du haut) ; jamais sans signal
    const P = sim.player;
    P.floor = fake;
    P.x = sim.fm(fake).exit.x;
    P.z = sim.fm(fake).exit.z;
    sim.step();
    assert.ok(P.sigTo === 'stairs' || P.sigTo === 'key', `à l'étage du faux : ${P.sigTo}`);
    assert.ok(P.signal >= 0.2, 'jamais sans signal');
    assert.equal(P.status, 'alive', 'devant le faux, rien ne se passe');
    if (P.sigTo === 'key') {
      sim.floors[fake].key.taken = true;
      sim.step();
      assert.equal(P.sigTo, 'stairs', 'la porte ouverte : vers l\'escalier');
    }
    P.floor = real;
    P.x = sim.fm(real).exit.x;
    P.z = sim.fm(real).exit.z;
    sim.step();
    assert.equal(P.sigTo, 'exit', 'à son étage : droit sur le vrai');
    assert.ok(P.signal > 0.9);
    P.floor = real;
    P.x = sim.fm(real).elevator.x;
    P.z = sim.fm(real).elevator.z;
    sim.step({ pick: true });
    run(sim, LIFT_CLOSE_T + 0.1);
    assert.equal(P.status, 'elevator', 'le vrai emmène');
  }
});

test("Level 0 : une seule panne de courant, au milieu de la partie (25 à 35 s de noir, ni signal ni refuge), que l'invité voit aussi", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  for (const seed of [3, 8]) {
    const host = new BackroomsSim({ difficulty: 'normal', seed, players, localId: 1 });
    const guest = new BackroomsSim({ difficulty: 'normal', seed, players, localId: 2 });
    const M = host.monster;
    const P = host.player;
    const hold = () => {
      // l'entité reste loin (on ne teste que la panne) ; le joueur, sous un néon fort s'il y en a
      M.dormantT = 999;
      M.away = true;
      M.mode = 'patrol';
    };
    hold();
    const lit = host.map.lights.find((l) => l.bright && l.state === 'on');
    if (lit) {
      P.x = lit.x;
      P.z = lit.z;
    }
    // avant la moitié des cassettes : jamais de panne
    let evs = [];
    for (let i = 0; i < 60 * 90; i++) {
      hold();
      host.step();
      evs.push(...host.drainEvents());
    }
    assert.ok(!evs.some((e) => e.type === 'blackout'), `graine ${seed} : pas de panne avant la moitié des cassettes`);
    // la moitié des cassettes : elle tombe dans les 80 s
    const half = host.allCassettes.slice(0, 3);
    for (const c of half) c.collected = true;
    host.cassettes = 3;
    let t = 0;
    evs = [];
    while (!(host.blackout > 0) && t < 80) {
      hold();
      host.step();
      evs.push(...host.drainEvents());
      t += DT;
    }
    const ev = evs.find((e) => e.type === 'blackout');
    assert.ok(ev && ev.level === 0, `graine ${seed} : la panne tombe (${t.toFixed(0)} s)`);
    assert.ok(ev.len >= 25 && ev.len <= 35, 'quelques dizaines de secondes');
    host.step();
    assert.equal(P.signal, 0, 'plus de signal');
    assert.ok(!host.shelteredAt(P), 'plus de refuge sous les néons');
    guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
    assert.ok(guest.blackout > 0 && guest.midBlackout, "l'invité est dans le noir lui aussi");
    // la lumière revient, et c'est la seule panne de la partie
    evs = [];
    for (let i = 0; i < 60 * 150; i++) {
      hold();
      host.step();
      evs.push(...host.drainEvents());
    }
    assert.ok(evs.some((e) => e.type === 'power'), 'le courant revient');
    assert.equal(host.blackout, 0);
    assert.ok(!evs.some((e) => e.type === 'blackout'), 'une seule panne');
  }
});

test("clés : les deux portes de l'escalier sont cadenassées ; une clé par étage, la première trouvée ouvre tout pour tous", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed, players, localId: 1 });
    const K = sim.floors[0].key;
    assert.ok(K, `graine ${seed} : une clé`);
    const top = sim.floors[0];
    assert.ok(!top.isWall(K.gx, K.gz) && !(top.pitAt && top.pitAt(K.gx, K.gz) >= 0), 'posée par terre, pas dans un trou');
    assert.ok(Math.hypot(K.x - top.spawn.x, K.z - top.spawn.z) >= 30, 'loin du départ');
    assert.ok(sim.stairs.every((st) => Math.hypot(st.x - K.x, st.z - K.z) >= 18), "loin de l'escalier");
    assert.ok(!sim.litCell(top, K.x, K.z), 'dans le noir');
    // les invités la posent au même endroit
    const g = new BackroomsSim({ difficulty: 'peaceful', seed, players, localId: 2 });
    assert.deepEqual([g.floors[0].key.x, g.floors[0].key.z], [K.x, K.z]);
    // fermée : on bute contre la porte, en entendant le cadenas
    const P = sim.player;
    const st = sim.stairs[0];
    const C = CELL_SIZE;
    const W = (u, v) => ({ x: st.ox + st.dx * u + st.px * v, z: st.oz + st.dz * u + st.pz * v });
    const go = () => {
      const a = W(-0.6, 1.5 * C);
      P.x = a.x;
      P.z = a.z;
      P.floor = 0;
      const b = W(1.0, 1.5 * C);
      const evs = [];
      for (let i = 0; i < 90; i++) {
        sim.step({ my: 1, yaw: Math.atan2(-(b.x - P.x), -(b.z - P.z)) });
        evs.push(...sim.drainEvents());
      }
      return evs;
    };
    assert.ok(sim.stairsLocked);
    assert.ok(sim.lockedDoorNear(P, 99), 'la porte est repérée');
    const evs = go();
    assert.ok(!stairAt(sim.stairs, P.x, P.z), 'la porte ne cède pas');
    assert.ok(evs.some((e) => e.type === 'locked' && e.id === P.id), 'le cadenas claque');
    // F à côté de la clé : elle est à nous, la porte s'ouvre pour tout le monde
    P.x = K.x + 0.5;
    P.z = K.z;
    sim.step({ pick: true });
    const got = sim.drainEvents().find((e) => e.type === 'key');
    assert.ok(got && got.by === P.id && K.taken, 'la clé ramassée');
    assert.ok(!sim.stairsLocked);
    g.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
    assert.ok(g.floors[0].key.taken && !g.stairsLocked, "l'invité le sait aussi");
    assert.ok(sim.floors[1].key.taken, "l'autre clé disparaît");
    go();
    assert.ok(stairAt(sim.stairs, P.x, P.z), "on entre dans l'escalier");
  }
});

test("clés : tombé à l'étage du bas, la porte du bas est fermée aussi ; sa clé l'ouvre (et celle du haut disparaît)", () => {
  for (let seed = 1; seed <= 8; seed++) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed });
    const P = sim.player;
    const K = sim.floors[1].key;
    assert.ok(K, `graine ${seed} : une clé en bas aussi`);
    const low = sim.floors[1];
    assert.ok(!low.isWall(K.gx, K.gz) && !(low.pitAt && low.pitAt(K.gx, K.gz) >= 0), 'posée par terre');
    assert.ok(!sim.litCell(low, K.x, K.z), 'dans le noir');
    const st = sim.stairs[0];
    const C = CELL_SIZE;
    const W = (u, v) => ({ x: st.ox + st.dx * u + st.px * v, z: st.oz + st.dz * u + st.pz * v });
    sim.monster.x = sim.monster.z = -999;
    const go = () => {
      const a = W(-0.6, 0.5 * C);
      Object.assign(P, { x: a.x, z: a.z, floor: 1 });
      const b = W(1.0, 0.5 * C);
      const evs = [];
      for (let i = 0; i < 90; i++) {
        sim.step({ my: 1, yaw: Math.atan2(-(b.x - P.x), -(b.z - P.z)) });
        evs.push(...sim.drainEvents());
      }
      return evs;
    };
    assert.ok(sim.lockedDoorNear(Object.assign(P, { floor: 1, ...W(-0.6, 0.5 * C) }), 99), 'la porte du bas est repérée');
    const evs = go();
    assert.ok(!stairAt(sim.stairs, P.x, P.z), 'la porte du bas ne cède pas');
    assert.ok(evs.some((e) => e.type === 'locked'), 'le cadenas claque');
    Object.assign(P, { x: K.x + 0.5, z: K.z, floor: 1 });
    sim.step({ pick: true });
    assert.ok(K.taken && sim.floors[0].key.taken, 'la clé du bas ramassée ; celle du haut disparaît');
    assert.ok(!sim.stairsLocked);
    go();
    assert.ok(stairAt(sim.stairs, P.x, P.z), "on entre dans l'escalier par le bas");
  }
});

test("voix : parler fait du bruit, le talkie grésille chez les autres, et le vacarme la rend agressive", () => {
  const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 5, players, localId: 1 });
  const [A, B, C] = sim.players;
  // un murmure de rien ne compte pas ; une voix normale fait plus de bruit que marcher ; un cri, plus que courir
  sim.step({ voice: 0.08 });
  assert.ok(!(A.noise > NOISE.walk), 'le souffle du micro ne compte pas');
  sim.step({ voice: 0.6 });
  assert.ok(A.noise > NOISE.walk && A.noise < NOISE.run, `une voix normale (${A.noise.toFixed(2)})`);
  sim.step({ voice: 1 });
  assert.ok(A.noise > NOISE.run, 'un cri');
  for (let i = 0; i < 40; i++) sim.step({});
  // au talkie : chez les autres aussi (leur haut-parleur), même loin
  sim.step({ voice: 0.6, radio: true });
  assert.ok(A.radio);
  assert.ok(B.noise > NOISE.walk && C.noise > NOISE.walk, 'le talkie grésille chez chacun');
  // coupure (les néons qui meurent) : le talkie ne passe plus, ni chez les autres, ni chez l'invité (instantané)
  for (let i = 0; i < 40; i++) sim.step({});
  sim.lightsOut = { list: [], t: 0, n: 0, id: 1, floor: 0 };
  assert.ok(sim.radioDead);
  sim.step({ voice: 0.6, radio: true });
  assert.ok(!A.radio && !(B.noise > NOISE.walk), 'en coupure, le talkie est mort');
  const g = new BackroomsSim({ difficulty: 'peaceful', seed: 5, players, localId: 2 });
  sim.lightsOut = { list: [], t: 0, n: 0, id: 1, floor: 0 }; // (la séquence vide s'est déjà terminée au pas précédent)
  g.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(g.radioDead, "l'invité le sait");
  sim.lightsOut = null;
  g.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(!sim.radioDead && !g.radioDead, 'le courant revient, le talkie aussi');
  // un invité : son niveau arrive avec ses commandes
  for (let i = 0; i < 40; i++) sim.step({});
  sim.step({}, { 2: { remote: true, voice: 0.7 } });
  assert.ok(B.noise > NOISE.walk && !(C.noise > NOISE.walk), "la voix de l'invité, de vive voix : chez lui seulement");
  // les morts ne font plus de bruit
  C.status = 'dead';
  sim.step({}, { 3: { remote: true, voice: 1 } });
  assert.equal(C.voice, 0);
  // le vacarme : à force de parler, elle devient plus agressive, et on est prévenu ; puis il retombe
  const a0 = sim.aggro;
  const evs = [];
  for (let i = 0; i < 60 * 40; i++) {
    sim.step({ voice: 0.7 });
    evs.push(...sim.drainEvents().filter((e) => e.type === 'din'));
  }
  assert.ok(sim.din > 0.8, `le vacarme monte (${sim.din.toFixed(2)})`);
  assert.ok(sim.aggro > a0 + 0.3, 'elle est plus agressive');
  assert.deepEqual(evs.map((e) => e.level), [1, 2], 'deux paliers, chacun une fois');
  for (let i = 0; i < 60 * 100; i++) sim.step({});
  assert.ok(sim.din < 0.5, `il retombe dans le silence (${sim.din.toFixed(2)})`);
});

test("signal : sans cassette à son étage, le caméscope guide vers l'escalier", () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 19 });
  const P = sim.player;
  for (const c of sim.map.cassettes) c.collected = true;
  sim.step();
  assert.equal(P.sigTo, 'key', "d'abord la clé de la porte du haut");
  sim.floors[0].key.taken = true;
  sim.step();
  assert.equal(P.sigTo, 'stairs');
  P.floor = 1;
  P.x = sim.fm(1).cassettes[0].x + 3;
  P.z = sim.fm(1).cassettes[0].z;
  sim.step();
  assert.equal(P.sigTo, 'goal');
});

test("l'entité prend l'escalier pour suivre un joueur à l'autre étage, et on l'entend étouffée à travers le plancher", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 7 });
  const P = sim.player;
  const M = sim.monster;
  const st = sim.stairs[0];
  P.floor = 1;
  P.x = st.down.x;
  P.z = st.down.z;
  M.floor = 0;
  M.x = st.x + 0.8;
  M.z = st.z;
  sim.senseMonster();
  const muffled = P.danger;
  assert.ok(muffled < 0.3, "à l'autre étage, son bourdonnement est étouffé");
  M.mode = 'search';
  let t = 0;
  while (M.floor === 0 && t < 20) {
    sim.step();
    t += DT;
  }
  assert.equal(M.floor, 1, "elle est descendue");
  assert.ok(sim.drainEvents().some((e) => e.type === 'monsterStairs'));
});

test("réseau : l'étage, la chute et le faux ascenseur arrivent chez l'invité", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 12, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 12, players, localId: 2 });
  const wire = () => guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.deepEqual(Array.from(guest.fm(1).grid), Array.from(host.fm(1).grid), "même étage du bas");
  const g = host.players[1];
  const pit = host.map.pits[0];
  g.x = pit.x;
  g.z = pit.z;
  host.step();
  wire();
  assert.equal(guest.player.floor, 1, "l'invité est en bas chez lui aussi");
  assert.ok(Math.hypot(guest.player.x - pit.x, guest.player.z - pit.z) < 0.01);
  // le vrai ascenseur ne se dévoile qu'une fois les cassettes trouvées
  assert.equal(host.snapshot().rf, -1);
  takeKey(host);
  for (const c of host.allCassettes) {
    putOn(host, host.player, c);
    host.step();
    host.step({ pick: true });
  }
  wire();
  assert.ok(!guest.open && guest.finaleT > 0, "l'invité attend lui aussi, rien ne s'ouvre encore");
  run(host, FINALE_WAIT + 0.1);
  wire();
  assert.ok(guest.open);
  assert.equal(guest.realFloor, host.realFloor);
  assert.ok(guest.fm(1 - host.realFloor).elevator.fake);
  // objets posés aux deux étages
  const h = host.player;
  h.floor = 1;
  const [b0, b1, b2] = host.fm(1).items.filter((i) => i.kind !== 'ladder');
  for (const b of [b0, b1, b2]) {
    h.x = b.x;
    h.z = b.z;
    host.step({ pick: true });
  }
  wire();
  assert.equal(guest.fm(1).items.length, host.fm(1).items.length, "l'objet posé en bas apparaît chez l'invité");
  assert.equal(guest.fm(1).items[1].taken, host.fm(1).items[1].taken);
});

test("l'entité qui perd sa proie de vue va là où elle l'a vue, fouille autour, puis reprend sa ronde", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 5 });
  const P = sim.player;
  const M = sim.monster;
  const cells = sim.map.walkable;
  const at = (c) => ({ x: (c.x + 0.5) * CELL_SIZE, z: (c.z + 0.5) * CELL_SIZE });
  // le joueur loin, hors de vue et à l'arrêt ; l'entité en chasse vient de le perdre
  // (ni sous un néon franc ni dans un recoin calme : là, elle renoncerait exprès)
  const open = cells.filter((c) => !sim.brightCell(sim.map, at(c).x, at(c).z) && !sim.calmAt({ ...P, ...at(c) }));
  const far = open.reduce((b, c) => (Math.hypot(at(c).x - M.x, at(c).z - M.z) > Math.hypot(at(b).x - M.x, at(b).z - M.z) ? c : b));
  P.x = at(far).x;
  P.z = at(far).z;
  const last = cells.find((c) => {
    const d = Math.hypot(at(c).x - M.x, at(c).z - M.z);
    return d > 6 && d < 10;
  });
  M.mode = 'chase';
  M.unseenT = 0.1;
  M.lastSeenX = at(last).x;
  M.lastSeenZ = at(last).z;
  M.repathT = 0;
  sim.step();
  assert.ok(Math.hypot(M.goal.x - M.lastSeenX, M.goal.z - M.lastSeenZ) < 0.01, 'elle vise le dernier endroit vu, pas le joueur');
  const modes = new Set();
  for (let i = 0; i < 60 * 40 && M.mode !== 'patrol'; i++) {
    sim.step();
    modes.add(M.mode);
  }
  assert.ok(modes.has('search'), 'elle fouille');
  assert.equal(M.mode, 'patrol', 'puis reprend sa ronde');
});

test("réseau : l'eau d'amande bue par un invité le désaltère chez lui aussi, et l'escalier ne le ramène pas en arrière", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 7, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 7, players, localId: 2 });
  const G = guest.player;
  const HG = host.players[1];
  HG.inv = ['bottle', null];
  HG.water = 30; // la soif se tient chez l'hôte
  G.water = 99;
  host.step({}, { 2: { remote: true, useSel: true, sel: 1 } });
  assert.deepEqual(HG.inv, [null, null], 'la bouteille est bue');
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.ok(Math.abs(G.water - (30 + ALMOND_WATER)) < 0.2, `l'invité reçoit sa gourde de l'hôte (${G.water})`);
  // le bruit de chacun aussi (la barre de bruit des invités)
  HG.noise = 0.8;
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.ok(Math.abs(G.noise - 0.8) < 0.02 || G.noise >= 0.79, 'le bruit voyage dans l\'instantané');
  // l'invité monte l'escalier chez lui (une clé a été trouvée) ; l'hôte a un quart de seconde de retard dans chaque sens
  for (const f of host.floors) if (f.key) f.key.taken = true;
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.ok(!guest.stairsLocked, "l'invité sait les portes ouvertes");
  const st = host.stairs[0];
  const C = CELL_SIZE;
  const Wp = (u, v) => ({ x: st.ox + st.dx * u + st.px * v, z: st.oz + st.dz * u + st.pz * v });
  for (const P of [G, HG]) {
    P.x = st.down.x;
    P.z = st.down.z;
    P.floor = 1;
  }
  const path = [Wp(0.3, C / 2), Wp(2.5 * C, C / 2), Wp(2.5 * C, 1.5 * C), Wp(0.3, 1.5 * C), st.up];
  const toHost = [];
  const toGuest = [];
  let wi = 0;
  let last = null;
  for (let t = 0; t < 60 * 40 && wi < path.length; t++) {
    const w = path[wi];
    if (Math.hypot(G.x - w.x, G.z - w.z) < 0.25) {
      wi++;
      continue;
    }
    G.yaw = Math.atan2(-(w.x - G.x), -(w.z - G.z));
    guest.predict({ my: 1, yaw: G.yaw });
    toHost.push({ at: t + 15, i: { my: 1, yaw: G.yaw, pos: { x: G.x, z: G.z } } });
    let inp = null;
    while (toHost.length && toHost[0].at <= t) inp = toHost.shift().i;
    if (inp) last = inp;
    host.step({}, { 2: { remote: true, ...(last || {}), pos: inp ? inp.pos : null } });
    if (t % 3 === 0) toGuest.push({ at: t + 15, s: JSON.parse(JSON.stringify(host.snapshot())) });
    while (toGuest.length && toGuest[0].at <= t) {
      const bx = G.x;
      const bz = G.z;
      guest.applySnapshot(toGuest.shift().s);
      assert.ok(Math.hypot(G.x - bx, G.z - bz) < 0.05, 'pas ramené en arrière');
    }
  }
  assert.equal(wi, path.length, "l'invité arrive en haut");
  for (let t = 0; t < 40; t++) host.step({}, { 2: { remote: true, pos: { x: G.x, z: G.z } } });
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.equal(G.floor, 0);
  assert.equal(HG.floor, 0, "l'hôte le voit en haut lui aussi");
  assert.ok(Math.hypot(HG.x - G.x, HG.z - G.z) < 0.3, 'au même endroit');
});

test("l'entité se tapit dans le noir pour observer (sans jamais rester plantée sous ses yeux), sursaute une fois devant la lampe (de loin), et s'énerve à chaque cassette", () => {
  let watched = 0;
  let fled = 0;
  let darker = 0;
  for (const sd of [2, 6, 11, 19, 23, 31]) {
    withSeed(sd, () => {
      const sim = new BackroomsSim({ difficulty: 'normal', seed: sd });
      const P = sim.player;
      const M = sim.monster;
      P.flashlight = false;
      sim.glimpseAt = Infinity;
      if (sim.director) Object.assign(sim.director, { phase: 'build', huntT: 1e9, fakeT: 1e9 });
      // l'entité à une vingtaine de mètres, hors de vue : elle part se tapir dans un coin sombre d'où elle le voit
      const c = sim.map.walkable.find((q) => {
        const d = Math.hypot((q.x + 0.5) * CELL_SIZE - P.x, (q.z + 0.5) * CELL_SIZE - P.z);
        return d > 18 && d < 24 && !hasLineOfSight(sim.map, (q.x + 0.5) * CELL_SIZE, (q.z + 0.5) * CELL_SIZE, P.x, P.z);
      });
      if (!c) return;
      M.x = (c.x + 0.5) * CELL_SIZE;
      M.z = (c.z + 0.5) * CELL_SIZE;
      M.dormantT = 0; // passé la première minute de calme
      M.warpT = 1e9; // ici, elle ne triche pas : on regarde comment elle se tapit
      M.stalkT = 99;
      const spot = sim.darkSpot(sim.map, P, M, 8, 20, true);
      if (!spot) return;
      Object.assign(M, { mode: 'stalk', watch: spot, silent: true, repathT: 0 });
      // il regarde ailleurs (dos à l'endroit où elle va)
      const away = Math.atan2(spot.x - P.x, spot.z - P.z);
      for (let i = 0; i < 60 * 25 && M.mode !== 'watch'; i++) {
        sim.step({ yaw: away });
        if (M.mode === 'chase') return;
      }
      if (M.mode !== 'watch') return;
      watched++;
      sim.darkCellsOf(sim.map);
      const darkAt = (x, z) => sim.map.darkCells[Math.floor(z / CELL_SIZE) * sim.map.W + Math.floor(x / CELL_SIZE)];
      if (darkAt(M.x, M.z) < darkAt(P.x, P.z)) darker++;
      const d = Math.hypot(M.x - P.x, M.z - P.z);
      assert.ok(d > 6 && d < 22, `à distance (${d.toFixed(1)} m)`);
      // il ne la voit pas : elle reste là à l'observer, sans charger
      for (let i = 0; i < 60; i++) sim.step({ yaw: away });
      assert.notEqual(M.mode, 'chase', 'elle observe sans charger');
      // la lampe braquée sur elle, de loin et tout au début : un seul sursaut, elle s'enfuit (de près, elle chargerait)
      P.flashlight = true;
      const yaw = Math.atan2(-(M.x - P.x), -(M.z - P.z));
      if (M.mode === 'watch' && hasLineOfSight(sim.map, P.x, P.z, M.x, M.z)) {
        sim.step({ yaw });
        if (M.mode === 'flee') fled++;
      }
    });
  }
  assert.ok(watched >= 4, `${watched} fois tapie sur 6`);
  assert.ok(fled >= 1, 'elle sursaute devant la lampe');
  assert.ok(darker >= 3, `${darker} fois dans un coin plus sombre que le joueur`);
  // plus agressive à chaque cassette : vitesse de charge
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 4 });
  const speedAt = (n) => {
    sim.cassettes = n;
    sim.monster.mode = 'chase';
    sim.monster.x = sim.player.x + 5;
    sim.monster.z = sim.player.z;
    sim.updateMonster();
    return sim.monster.speed;
  };
  assert.equal(sim.aggro, 0);
  const s0 = speedAt(0);
  const s3 = speedAt(3);
  const s5 = speedAt(7);
  assert.ok(s0 < s3 && s3 < s5, `la charge s'accélère : ${s0.toFixed(2)} < ${s3.toFixed(2)} < ${s5.toFixed(2)}`);
  assert.ok(Math.abs(sim.aggro - 0.8) < 1e-9, `au plus 0,8 au Level 0 (${sim.aggro})`);
});

test("Level 37 (Poolrooms) : salles et bassins reliés, rien à ramasser, 3 toboggans accessibles, l'eau ralentit", () => {
  for (const sd of [1, 2, 3, 37, 99, 123, 500, 777]) {
    const m = createPoolMap(sd);
    assert.equal(m.level, 2);
    assert.equal(m.fuses.length, 0, `graine ${sd} : rien à ramasser`);
    // 3 toboggans de couleurs différentes, dans un mur, devant une case accessible, au sec ou presque
    assert.deepEqual(m.slides.map((x) => x.color), ['red', 'yellow', 'blue'], `graine ${sd} : 3 toboggans`);
    for (const x of m.slides) {
      assert.ok(m.dist[x.gz * m.W + x.gx] > 10, `graine ${sd} : toboggan accessible, loin du départ`);
      assert.ok(m.isWall(x.nx, x.nz), "le toboggan sort d'un mur");
      assert.ok(m.depthAt(x.x - x.dx * 0.6, x.z - x.dz * 0.6) <= 0.21, 'on y entre au sec ou presque');
      assert.ok(!m.collide(x.x - x.dx * 0.6, x.z - x.dz * 0.6, 0.38), 'rien devant la bouche');
    }
    // toboggans bien écartés les uns des autres
    const pts = m.slides;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > 7, `graine ${sd} : deux objectifs trop proches`);
    assert.ok(m.walkable.some((c) => m.depth[c.z * m.W + c.x] >= 0.5), `graine ${sd} : des bassins`);
    for (const it of m.items) assert.equal(m.depthAt(it.x, it.z), 0, 'les objets sont au sec');
    // des salles préfabriquées : lagon, voûtes, couloirs… séparées par des cloisons percées de portes
    assert.ok(m.rooms.length >= 12, `graine ${sd} : ${m.rooms.length} salles`);
    assert.equal(m.rooms.filter((r) => r.type === 'tech').length >= 3, true, `graine ${sd} : 3 locaux techniques`);
    for (const sg of m.segs) assert.ok(m.collide((sg.x0 + sg.x1) / 2, (sg.z0 + sg.z1) / 2, 0.38), 'une cloison arrête le joueur');
    for (const d of m.doors) assert.ok(!m.collide(d.px, d.pz, 0.38), 'on passe par une porte');
  }
  // dans l'eau, on avance moins vite
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 5, level: 2 });
  const P = sim.player;
  const dry = sim.map.walkable.find((c) => sim.map.depth[c.z * sim.map.W + c.x] === 0);
  const deep = sim.map.walkable.find((c) => sim.map.depth[c.z * sim.map.W + c.x] >= 0.5);
  const walk = (c) => {
    P.x = (c.x + 0.5) * CELL_SIZE;
    P.z = (c.z + 0.5) * CELL_SIZE;
    const x0 = P.x;
    const z0 = P.z;
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      P.x = x0;
      P.z = z0;
      sim.step({ my: 1, yaw });
      const d = Math.hypot(P.x - x0, P.z - z0);
      if (d > 0.001) return d;
    }
    return 0;
  };
  const a = walk(dry);
  const b = walk(deep);
  assert.ok(b < a * 0.8, `plus lent dans l'eau (${b.toFixed(4)} contre ${a.toFixed(4)})`);
  // l'entité du Level 1 y chasse aussi : elle part loin, au sec, et ses chemins ne passent que par les portes
  const m = sim.map;
  const ms = m.monsterSpawn;
  assert.ok(m.dist[ms.gz * m.W + ms.gx] > 15, "l'entité part loin du départ");
  assert.equal(m.depthAt(ms.x, ms.z), 0, "l'entité part au sec");
  for (const sd of [3, 37, 99]) {
    const pm = createPoolMap(sd);
    const a = pm.monsterSpawn;
    for (const r of pm.rooms.filter((q) => q.type === 'tech')) {
      const path = findPath(pm, a.x, a.z, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
      assert.ok(path && path.length, `graine ${sd} : l'entité trouve un chemin`);
      let prev = a;
      for (const w of path) {
        const crossed = pm.segs.some((sg) => {
          const d1x = w.x - prev.x, d1z = w.z - prev.z, d2x = sg.x1 - sg.x0, d2z = sg.z1 - sg.z0;
          const den = d1x * d2z - d1z * d2x;
          if (Math.abs(den) < 1e-9) return false;
          const t = ((sg.x0 - prev.x) * d2z - (sg.z0 - prev.z) * d2x) / den;
          const u = ((sg.x0 - prev.x) * d1z - (sg.z0 - prev.z) * d1x) / den;
          return t > 0 && t < 1 && u >= 0 && u <= 1;
        });
        assert.ok(!crossed, `graine ${sd} : l'entité traverse une cloison`);
        prev = w;
      }
    }
  }
  run(sim, 3);
  assert.ok(sim.monster.x !== ms.x || sim.monster.z !== ms.z, "l'entité bouge aux Poolrooms");
});

test("Level 37 : sans objet à ramasser, l'entité s'enhardit avec le temps passé à errer", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 9, level: 2 });
  const a0 = sim.aggro;
  assert.ok(a0 >= 0.25 && a0 < 0.4, `calme à l'arrivée (${a0})`);
  sim.time = 150;
  const a1 = sim.aggro;
  sim.time = 600;
  const a2 = sim.aggro;
  assert.ok(a0 < a1 && a1 < a2, `elle monte : ${a0} < ${a1} < ${a2}`);
  assert.ok(a2 >= 0.8 && a2 < 1, `sans aller jusqu'au maximum (${a2})`);
});

test('Level 37 : le premier qui prend un toboggan choisit la couleur, les autres se referment', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 12, level: 2, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], localId: 'a' });
  assert.equal(sim.open, true);
  const [red, , blue] = sim.map.slides;
  const [A, B] = sim.players;
  A.x = red.x - red.dx * 0.6;
  A.z = red.z - red.dz * 0.6;
  sim.step();
  assert.equal(A.status, 'elevator');
  assert.equal(sim.slide, 0);
  B.x = blue.x - blue.dx * 0.6;
  B.z = blue.z - blue.dz * 0.6;
  sim.step();
  assert.equal(B.status, 'alive', 'le toboggan bleu est fermé');
  // l'invité reçoit le toboggan choisi
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 12, level: 2, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], localId: 'b' });
  guest.applySnapshot(sim.snapshot());
  assert.equal(guest.slide, 0);
  B.x = red.x - red.dx * 0.6;
  B.z = red.z - red.dz * 0.6;
  sim.step();
  assert.equal(B.status, 'elevator');
  run(sim, SLIDE_T + 0.2);
  assert.equal(sim.state, 'playing');
  assert.equal(sim.level, HOTEL_LEVEL, 'le toboggan rouge mène au Level 5, le Terror Hotel');
  assert.ok(sim.players.every((p) => p.status === 'alive'), "tout le monde arrive à l'hôtel");
});

test('Level 37 : le toboggan jaune descend aux Tuyauteries (Level 2), le dernier niveau', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 12, level: 2 });
  const yellow = sim.map.slides.find((x) => x.color === 'yellow');
  assert.equal(yellow.to, PIPES_LEVEL);
  sim.player.x = yellow.x - yellow.dx * 0.6;
  sim.player.z = yellow.z - yellow.dz * 0.6;
  sim.step();
  assert.equal(sim.player.status, 'elevator');
  sim.drainEvents();
  run(sim, SLIDE_T + 0.2);
  assert.equal(sim.state, 'playing', 'pas encore gagné : il reste les Tuyauteries');
  assert.equal(sim.level, PIPES_LEVEL);
  assert.ok(sim.drainEvents().some((e) => e.type === 'level' && e.level === PIPES_LEVEL));
  assert.equal(sim.map.valves.length, 4, 'les 4 vannes des galeries');
  assert.equal(sim.slide, -1, "plus de toboggan : l'ascenseur de service est la sortie");
});

test('objectifs écartés : cassettes et fusibles loin les uns des autres (en marche)', () => {
  const minPath = (m, pts) => {
    let mn = Infinity;
    for (const a of pts) {
      const d = bfs(m.grid, m.W, m.H, a.gx, a.gz);
      for (const b of pts) if (b !== a && d[b.gz * m.W + b.gx] >= 0) mn = Math.min(mn, d[b.gz * m.W + b.gx]);
    }
    return mn;
  };
  for (const sd of [1, 5, 9, 42, 77]) {
    const up = createLevel0(sd).floors[0];
    assert.ok(minPath(up, up.cassettes) >= 12, `graine ${sd} : cassettes trop proches (${minPath(up, up.cassettes)} cases)`);
    const w = createWarehouseMap(sd * 7 + 13);
    assert.ok(minPath(w, w.fuses) >= 12, `graine ${sd} : fusibles trop proches (${minPath(w, w.fuses)} cases)`);
  }
});

test('Level 37 : on traverse chaque porte en marchant, les cloisons arrêtent le joueur', () => {
  let crossed = 0;
  for (const sd of [1, 2, 3, 4, 5, 6]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd, level: 2 });
    for (const d of sim.map.doors) {
      const nx = d.along === 'z' ? 1 : 0;
      const nz = d.along === 'x' ? 1 : 0;
      let x = d.px - nx * 1.2;
      let z = d.pz - nz * 1.2;
      if (sim.isColliding(x, z, 0.38, 0)) {
        x = d.px + nx * 1.2;
        z = d.pz + nz * 1.2;
      }
      const dir = Math.sign(d.px - x + (d.pz - z));
      for (let i = 0; i < 80; i++) {
        const p = sim.moveWithCollisions(x, z, nx * dir * 0.05, nz * dir * 0.05, 0.38, 0);
        x = p.x;
        z = p.z;
      }
      assert.ok((x - d.px) * nx * dir + (z - d.pz) * nz * dir > 1, `graine ${sd} : porte franchie`);
      crossed++;
    }
  }
  assert.ok(crossed > 60);
});


// --- Level 17, le Mall ---
test('Level 17 : deux étages reliés par cinq escaliers, des vides bordés, tout ce qui est ouvert est accessible', () => {
  for (const sd of [1, 3, 17, 42, 99, 1234]) {
    const { floors, stairs } = createMallMap(sd);
    const [up, dn] = floors;
    assert.equal(up.level, MALL_LEVEL);
    assert.equal(floors.length, 2);
    assert.equal(stairs.length, 5); // trois dans les cours, deux dans la galerie de l'annexe
    assert.ok(up.voids.length >= 7 && !dn.voids.length, 'les vides sont à l\'étage du haut');
    for (const st of stairs) {
      // les six cases de l'escalier sont libres aux deux étages, ses deux entrées aussi, et hors des vides
      for (const c of st.cells) for (const f of floors) assert.equal(f.grid[c.gz * f.W + c.gx], T.FLOOR, `graine ${sd} : escalier ${st.id}`);
      assert.ok(up.dist[Math.floor(st.up.z / CELL_SIZE) * up.W + Math.floor(st.up.x / CELL_SIZE)] >= 0, `graine ${sd} : haut de l'escalier ${st.id} atteint`);
      assert.ok(dn.dist[Math.floor(st.down.z / CELL_SIZE) * dn.W + Math.floor(st.down.x / CELL_SIZE)] >= 0);
      for (const v of up.voids) for (const c of st.cells) assert.ok(mallPolyDist(v.pts, (c.gx + 0.5) * CELL_SIZE, (c.gz + 0.5) * CELL_SIZE) > 1.2, 'pas d\'escalier dans un vide');
    }
    // aucun pilier, objet, départ ni lumière au sol dans un vide ; on ne peut pas y entrer
    for (const v of up.voids) {
      for (const k in up.pillars) assert.ok(mallPolyDist(v.pts, up.pillars[k].x, up.pillars[k].z) > 1, 'pilier hors du vide');
      for (const it of up.items) assert.ok(mallPolyDist(v.pts, it.x, it.z) > 0.7, 'objet hors du vide');
      const c = v.pts.reduce((a, p) => [a[0] + p[0] / v.pts.length, a[1] + p[1] / v.pts.length], [0, 0]);
      assert.ok(up.collide(c[0], c[1], 0.38), 'le vide arrête les joueurs');
    }
    assert.ok(!up.collide(up.spawn.x, up.spawn.z, 0.38) && up.dist[up.spawn.gz * up.W + up.spawn.gx] === 0);
    // toutes les salles sont atteintes (le grand magasin fermé par sa porte de réserve), sauf les boutiques fermées sans
    // porte de service et celles dont le rideau est baissé pour la nuit (porte de réserve verrouillée)
    for (const f of floors)
      for (const r of f.rooms) {
        let ok = false;
        for (let z = r.z0; z <= r.z1 && !ok; z++) for (let x = r.x0; x <= r.x1 && !ok; x++) ok = f.dist[z * f.W + x] >= 0;
        const sh = r.kind === 'shop' ? f.shops[r.shop] : null;
        const shut = sh && (sh.state === 'shut' || ((sh.state === 'grille' || sh.state === 'glass') && !sh.back));
        assert.equal(ok, !shut, `graine ${sd}, étage ${f.floor} : ${r.kind} ${r.name}`);
      }
    // les objets sont sur des cases parcourues, loin les uns des autres ; les escalators de la cour centrale montent
    // jusqu'au bord de son vide
    for (const f of floors) for (const it of f.items) assert.ok(f.dist[it.gz * f.W + it.gx] > 0 && !f.collide(it.x, it.z, 0.4));
    for (const e of dn.escalators) {
      const edge = mallPolyDist(up.voids.find((v) => v.court === 'center').pts, e.x + e.dir * (e.land + e.run), e.z);
      assert.ok(edge < 0.2, `escalator ${e.id} : arrive au bord du vide (${edge.toFixed(2)})`);
    }
    // les deux monte-charges ont une case libre devant eux
    for (const f of floors) assert.ok(f.dist[f.exit.gz * f.W + f.exit.gx] >= 0, `graine ${sd} : monte-charge de l'étage ${f.floor} atteint`);
  }
});

test('Level 17 : fermé pour la nuit — peu de boutiques ouvertes, rien derrière un rideau baissé, plus de mobilier sans modèle, un éclairage de veille régulier', () => {
  const GONE = ['kiosk', 'fountain', 'counter', 'concession', 'rack', 'mannequin', 'arcade', 'claw', 'partition', 'booth'];
  for (const sd of [1, 3, 17, 42, 99, 1234]) {
    const { floors } = createMallMap(sd);
    let flick = 0;
    for (const f of floors) {
      // une à trois boutiques ouvertes par étage ; les autres boutiques ouvertes ou vidées ont le rideau baissé
      const open = f.shops.filter((sh) => sh.state === 'open');
      assert.ok(open.length >= 1 && open.length <= 3, `graine ${sd} : ${open.length} boutiques ouvertes`);
      assert.ok(!f.shops.some((sh) => sh.state === 'gutted'), 'plus de boutique vidée ouverte à tous les vents');
      const shut = new Set(f.shops.filter((sh) => sh.state === 'shut').map((sh) => sh.room));
      assert.ok(shut.size >= 3, 'des rideaux baissés');
      const roomOf = (x, z) => f.zone[Math.floor(z / CELL_SIZE) * f.W + Math.floor(x / CELL_SIZE)];
      // derrière un rideau baissé : ni meuble, ni objet, ni bobine, ni lampe allumée ; on n'y entre pas
      for (const it of f.furn) {
        assert.ok(!GONE.includes(it.kind), `${it.kind} : plus posé`);
        assert.ok(!shut.has(roomOf(it.x, it.z)), `${it.kind} dans une boutique fermée`);
      }
      for (const it of [...f.items, ...f.cassettes]) assert.ok(!shut.has(roomOf(it.x, it.z)), 'un objet dans une boutique fermée');
      for (const l of f.lights) if (shut.has(l.room)) assert.equal(l.state, 'off');
      for (const sh of f.shops) {
        if (sh.state !== 'shut') continue;
        const r = f.rooms[sh.room];
        for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) assert.ok(!(f.dist[z * f.W + x] >= 0), `${sh.name} : fermée, on n'y entre pas`);
      }
      // l'éclairage de veille : au moins quatre lampes sur dix restent allumées, presque aucune ne grésille
      const on = f.lights.filter((l) => l.state === 'on').length;
      assert.ok(on / f.lights.length > 0.4, `graine ${sd} : ${on}/${f.lights.length} lampes allumées`);
      flick += f.lights.filter((l) => l.state === 'flicker').length;
    }
    assert.ok(flick <= 2, `graine ${sd} : ${flick} lampes grésillent`);
  }
});

test('Level 17 : des pièces aux proportions d\'un vrai lieu — salle 1 plus profonde que large, écran large, hublot au-dessus des têtes, toilettes en deux blocs derrière un sas, bureaux en couloirs', () => {
  for (const sd of [1, 3, 17, 42, 99]) {
    const { floors } = createMallMap(sd);
    const up = floors[0];
    const C = CELL_SIZE;
    // les salles : plus profondes que larges, plus de fauteuils modelés ; l'écran en 2,39:1, dans l'axe de la cabine
    for (const r of up.rooms.filter((o) => o.kind === 'screen')) assert.ok(r.x1 - r.x0 > r.z1 - r.z0, `${r.name} : plus profonde que large`);
    assert.ok(!up.furn.some((it) => it.kind === 'seats'), 'plus de fauteuils');
    const b = up.booth;
    const S = b.screen;
    assert.ok(Math.abs((S.z1 - S.z0) / (S.y1 - S.y0) - 2.39) < 0.01, 'un écran large');
    assert.ok(Math.abs((S.z0 + S.z1) / 2 - b.port.z) < 0.01 && b.port.y >= 2.3, 'le hublot dans l\'axe, au-dessus des têtes');
    assert.ok(S.y1 < up.rooms[S.room].ceilH, 'l\'écran tient sous le plafond');
    // la cabine : on y tient debout à la table de montage, l'armoire du projecteur laisse le passage
    assert.ok(!up.collide(b.use.x, b.use.z, 0.3) && up.roomAt(b.use.x, b.use.z).kind === 'booth');
    assert.ok(up.collide((b.closet.x0 + b.closet.x1) / 2, b.port.z, 0.1) && !up.collide(b.x0 + 0.5, b.port.z, 0.3), 'on contourne l\'armoire');
    for (const f of floors) {
      // les toilettes : deux blocs de 60 à 80 m², chacun avec ses cabines et ses lavabos, au bout d'un sas
      const wc = f.rooms.find((o) => o.kind === 'wc');
      assert.equal(wc.blocks.length, 2);
      for (const k of wc.blocks) {
        const area = (k.x1 - k.x0 + 1) * (k.z1 - k.z0 + 1) * C * C;
        assert.ok(area >= 60 && area <= 80, `un bloc de ${area} m²`);
        const inBlock = (it) => it.x > k.x0 * C && it.x < (k.x1 + 1) * C && it.z > k.z0 * C && it.z < (k.z1 + 1) * C;
        assert.ok(f.furn.filter((it) => it.kind === 'stall' && inBlock(it)).length >= 3 && f.furn.some((it) => it.kind === 'sinks' && inBlock(it)), 'cabines et lavabos');
        assert.ok(f.dist[(k.z0 + 1) * f.W + k.x0 + 1] >= 0, 'on y entre');
      }
      // aucune lampe ni aucun meuble dans un mur
      for (const l of f.lights) assert.ok(!f.isWall(l.gx, l.gz) || f.pillarAt(l.gx, l.gz), 'une lampe dans un mur');
      for (const it of f.furn) assert.ok(!f.isWall(Math.floor(it.x / C), Math.floor(it.z / C)), `${it.kind} dans un mur`);
      for (const d of f.fakeDoors) assert.ok(f.isWall(Math.floor((d.x - d.nx * 0.5) / C), Math.floor((d.z - d.nz * 0.5) / C)) && !f.isWall(Math.floor((d.x + d.nx * 0.5) / C), Math.floor((d.z + d.nz * 0.5) / C)), 'une porte fermée sur un mur, face au passage');
    }
    // les bureaux : plus de plateau ouvert (nulle part un carré libre de 10 m de côté), surtout des pièces fermées
    for (const r of up.rooms.filter((o) => o.kind === 'office' && /management|Administration/.test(o.name))) {
      let free = 0;
      let reach = 0;
      for (let z = r.z0; z <= r.z1; z++)
        for (let x = r.x0; x <= r.x1; x++) {
          if (up.isWall(x, z)) continue;
          free++;
          if (up.dist[z * up.W + x] >= 0) reach++;
          let open = true;
          for (let dz = 0; dz < 4 && open; dz++) for (let dx = 0; dx < 4 && open; dx++) if (up.isWall(x + dx, z + dz)) open = false;
          assert.ok(!open, `${r.name} : un plateau ouvert en (${x}, ${z})`);
        }
      assert.ok(free < 0.5 * (r.x1 - r.x0 + 1) * (r.z1 - r.z0 + 1), `${r.name} : surtout des pièces fermées`);
      assert.equal(reach, free, `${r.name} : couloirs et pièces ouvertes tous accessibles`);
      assert.ok(up.fakeDoors.filter((d) => d.style === 'office').length >= 8, 'des portes fermées à clé le long des couloirs');
    }
    // les pans coupés : dans l'angle de deux murs, une case que personne ne traverse en coin, sans meuble ni objet
    for (const f of floors) {
      assert.ok(f.cutCorners.length >= 4, 'des pans coupés dans les grands lieux');
      for (const c of f.cutCorners) {
        const cx = (c.x + 0.5) * C;
        const cz = (c.z + 0.5) * C;
        assert.ok(f.isWall(c.x + c.dx, c.z) && f.isWall(c.x, c.z + c.dz), 'dans un angle rentrant');
        assert.ok(f.collide(cx + c.dx * 0.6, cz + c.dz * 0.6, 0.1), 'le coin est plein');
        assert.ok(Math.abs(c.ax - c.bx) === C && Math.abs(c.az - c.bz) === C, 'le pan va d\'un coin de la case à l\'autre');
        assert.ok(f.navBlock.has(c.z * f.W + c.x) && !(f.dist[c.z * f.W + c.x] >= 0), 'l\'entité l\'évite, rien n\'y est posé');
        for (const it of [...f.furn, ...f.items, ...f.cassettes]) assert.ok(Math.floor(it.x / C) !== c.x || Math.floor(it.z / C) !== c.z, 'rien dans la case d\'un pan coupé');
      }
    }
    // les escalators : un coffrage à chaque bout, qu'on ne traverse pas
    for (const e of up.allEscalators) assert.ok(floors[e.fi].collide(e.x - e.dir * 0.5, e.z, 0.1), 'le pied de l\'escalator est coffré');
  }
});

test('Level 17 : on monte et on descend l\'escalier monumental, on bute sur le garde-corps du vide', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 4, level: MALL_LEVEL });
  const P = sim.players[0];
  assert.equal(sim.floors.length, 2);
  const st = sim.stairs[0];
  // en haut, devant la seconde volée : on la descend jusqu'au palier, demi-tour, la première volée, l'étage du bas
  P.x = st.up.x;
  P.z = st.up.z;
  P.floor = 0;
  const walk = (tx, tz, n = 400) => {
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(tx - P.x, tz - P.z);
      if (d < 0.15) return true;
      const k = Math.min(0.08, d) / d;
      const q = sim.stairStep(P, P.x + (tx - P.x) * k, P.z + (tz - P.z) * k);
      if (Math.hypot(q.x - P.x, q.z - P.z) < 1e-6) return false;
      P.x = q.x;
      P.z = q.z;
    }
    return false;
  };
  const C = CELL_SIZE;
  const L = (u, v) => ({ x: st.ox + st.dx * u + st.px * v, z: st.oz + st.dz * u + st.pz * v });
  let q = L(0.3, 1.5 * C);
  assert.ok(walk(q.x, q.z), 'on entre dans la seconde volée');
  q = L(2.5 * C, 1.5 * C);
  assert.ok(walk(q.x, q.z), 'on descend jusqu\'au palier');
  q = L(2.5 * C, 0.5 * C);
  assert.ok(walk(q.x, q.z), 'demi-tour sur le palier');
  q = L(-0.5, 0.5 * C);
  assert.ok(walk(q.x, q.z), 'on descend la première volée');
  assert.equal(P.floor, 1, 'on est à l\'étage du bas');
  // en haut : au bord du vide de la cour centrale, le garde-corps arrête
  const v = sim.floors[0].voids.find((o) => o.court === 'center');
  const xs = v.pts.map((p) => p[0]);
  assert.ok(sim.isColliding(Math.max(...xs) - 0.1, sim.floors[0].mailZ, 0.38, 0), 'le vide arrête en haut');
  assert.ok(!sim.isColliding(Math.max(...xs) - 0.1, sim.floors[0].mailZ, 0.38, 1), 'en bas, on passe dessous');
});

// Level 17 : ce qu'un joueur atteint à pied (un quadrillage de 50 cm, ses vraies collisions), depuis l'arrivée en haut
// et depuis le pied des escaliers en bas
const mallWalked = (sim) => {
  const S = 0.5;
  const R = 0.38;
  return sim.floors.map((f, fi) => {
    const NX = Math.ceil((f.W * CELL_SIZE) / S);
    const NZ = Math.ceil((f.H * CELL_SIZE) / S);
    const seen = new Uint8Array(NX * NZ);
    const q = [];
    const push = (x, z) => {
      const i = Math.round(x / S);
      const j = Math.round(z / S);
      if (i < 0 || j < 0 || i >= NX || j >= NZ || seen[j * NX + i] || sim.isColliding(i * S, j * S, R, fi)) return;
      seen[j * NX + i] = 1;
      q.push(i, j);
    };
    const starts = fi === 0 ? [f.spawn] : sim.stairs.map((st) => st.down);
    for (const p of starts) for (const [dx, dz] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) push(p.x + dx, p.z + dz);
    for (let h = 0; h < q.length; h += 2) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) push((q[h] + di) * S, (q[h + 1] + dj) * S);
    // un point est atteint si l'on peut se tenir à moins de r de lui
    return (x, z, r) => {
      const n = Math.ceil(r / S);
      const ci = Math.round(x / S);
      const cj = Math.round(z / S);
      for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) if (i >= 0 && j >= 0 && i < NX && j < NZ && seen[j * NX + i] && Math.hypot(i * S - x, j * S - z) <= r) return true;
      return false;
    };
  });
};

test('Level 17 : cinq bobines sur les deux étages et aux quatre coins, toutes à portée de main ; la cabine et la sortie aussi', () => {
  for (const sd of [1, 3, 17, 42, 99, 1234, 2026]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd, level: MALL_LEVEL });
    const reels = sim.allCassettes;
    assert.equal(reels.length, REELS, `graine ${sd} : cinq bobines`);
    assert.deepEqual(reels.map((c) => c.id), [0, 1, 2, 3, 4]);
    for (const fi of [0, 1]) assert.ok(reels.filter((c) => c.fi === fi).length >= 2, `graine ${sd} : au moins deux bobines à l'étage ${fi}`);
    // les quatre coins : au nord et au sud du mail, à l'ouest et à l'est de la cour centrale
    const mz = sim.floors[0].mailZ;
    const mx = (sim.floors[0].W * CELL_SIZE) / 2;
    for (const [name, ok] of [['nord', (c) => c.z < mz], ['sud', (c) => c.z > mz + 60], ['ouest', (c) => c.x < mx - 40], ['est', (c) => c.x > mx + 20]]) assert.ok(reels.some(ok), `graine ${sd} : une bobine au ${name}`);
    const at = mallWalked(sim);
    for (const c of reels) {
      assert.ok(c.where && c.reel, 'une bobine dit où elle est (le journal du projectionniste)');
      assert.ok(at[c.fi](c.x, c.z, PICK_R - 0.25), `graine ${sd} : la bobine ${c.id + 1} (${c.where}, étage ${c.fi}) est à portée`);
      for (const o of reels) if (o !== c && o.fi === c.fi) assert.ok(Math.hypot(o.x - c.x, o.z - c.z) > 20, 'les bobines sont loin les unes des autres');
    }
    const b = sim.map.booth;
    assert.ok(at[0](b.use.x, b.use.z, USE_R - 0.3), `graine ${sd} : on atteint la table de montage`);
    const E = sim.map.elevator;
    assert.ok(at[0](sim.map.exit.x, sim.map.exit.z, 0.6), `graine ${sd} : on atteint le monte-charge, derrière l'écran`);
    // … derrière l'écran de la salle 1 : dans le couloir qui longe son mur est, à la hauteur de l'écran
    assert.ok(E.x > b.screen.x && E.z > b.screen.z0 && E.z < b.screen.z1 && !E.dead, 'la sortie est derrière l\'écran');
    assert.ok(sim.floors[1].elevator.dead, 'le monte-charge du quai est hors service');
  }
});

test('Level 17 : la sortie reste fermée tant que le film ne passe pas ; les cinq bobines montées, l\'amorce défile, puis elle s\'ouvre', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 9, level: MALL_LEVEL });
  const P = sim.players[0];
  const b = sim.map.booth;
  const E = sim.map.elevator;
  const types = () => sim.drainEvents().map((e) => e.type);
  const toLift = () => {
    P.floor = 0;
    P.x = E.x;
    P.z = E.z;
  };
  assert.equal(sim.realFloor, 0);
  assert.ok(!sim.open, 'fermée à l\'arrivée');
  toLift();
  assert.ok(!sim.inCabin(P), 'portes fermées : personne dans la cabine');
  // devant la table sans bobine : le journal dit où elles sont
  P.x = b.use.x;
  P.z = b.use.z;
  sim.step({ pick: true });
  const log = sim.drainEvents().find((e) => e.type === 'benchEmpty');
  assert.ok(log && log.left.length === REELS, 'le journal liste les cinq bobines');
  // trois bobines : on les monte, le film ne démarre pas
  const reels = sim.allCassettes;
  const take = (c) => {
    P.floor = c.fi;
    P.x = c.x + 0.4;
    P.z = c.z;
    sim.step({});
    assert.ok(P.signal > 0.9, 'le caméscope capte la bobine toute proche');
    sim.step({ pick: true });
    assert.ok(c.collected);
  };
  for (const c of reels.slice(0, 3)) take(c);
  assert.equal(sim.cassettes, 3);
  assert.ok(types().filter((t) => t === 'reel').length === 3);
  P.floor = 0;
  P.x = b.use.x;
  P.z = b.use.z;
  sim.step({ pick: true });
  assert.equal(sim.delivered, 3);
  assert.ok(types().includes('reelMount'));
  assert.ok(!(sim.film > 0) && !sim.open, 'trois bobines sur cinq : rien ne démarre');
  // les deux dernières : à la cinquième, le projecteur démarre ; la sortie attend la fin de l'amorce
  for (const c of reels.slice(3)) take(c);
  P.floor = 0;
  P.x = b.use.x;
  P.z = b.use.z;
  sim.step({});
  assert.equal(P.sigTo, 'booth', 'tout est trouvé : le caméscope montre la cabine');
  sim.step({ pick: true });
  assert.equal(sim.delivered, REELS);
  assert.ok(sim.film > 0 && !sim.open);
  assert.ok(types().includes('filmStart'));
  for (let i = 0; i < (FILM_LEAD_T - 1) * 60; i++) sim.step({});
  assert.ok(!sim.open, 'pendant l\'amorce, la sortie est encore fermée');
  for (let i = 0; i < 70; i++) sim.step({});
  assert.ok(sim.open, 'le film passe : la sortie est ouverte');
  assert.ok(types().includes('exitUnlocked'));
  assert.equal(P.sigTo, 'exit');
  toLift();
  assert.ok(sim.inCabin(P), 'on entre dans le monte-charge');
  sim.step({ pick: true });
  for (let i = 0; i < (LIFT_CLOSE_T + DEPART_T) * 60 + 30 && sim.state === 'playing' && sim.level === MALL_LEVEL; i++) sim.step({});
  assert.equal(sim.state, 'won', 'le monte-charge emmène l\'équipe : la partie est gagnée');
});

test('Level 17 : les bobines, leur montage et le film arrivent chez un invité', () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 21, level: MALL_LEVEL, players, localId: 'a' });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 21, level: MALL_LEVEL, players, localId: 'b' });
  assert.equal(guest.fp, host.fp, 'la même carte des deux côtés (les bobines aux mêmes endroits)');
  const A = host.players[0];
  const reels = host.allCassettes;
  for (const c of reels.slice(0, 2)) {
    A.floor = c.fi;
    A.x = c.x + 0.3;
    A.z = c.z;
    host.step({ pick: true });
  }
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())), 0);
  assert.equal(guest.cassettes, 2);
  assert.deepEqual(guest.allCassettes.map((c) => c.collected), [true, true, false, false, false]);
  assert.ok(!guest.open);
  for (const c of reels.slice(2)) {
    A.floor = c.fi;
    A.x = c.x + 0.3;
    A.z = c.z;
    host.step({ pick: true });
  }
  A.floor = 0;
  A.x = host.map.booth.use.x;
  A.z = host.map.booth.use.z;
  host.step({ pick: true });
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())), 0.1);
  assert.equal(guest.delivered, REELS);
  assert.ok(guest.film > 0 && !guest.open, 'chez l\'invité aussi, l\'amorce défile');
  for (let i = 0; i < FILM_LEAD_T * 60 + 5; i++) host.step({});
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())), 0.2);
  assert.ok(guest.open && guest.realFloor === 0, 'la sortie est ouverte chez l\'invité');
});

// --- Level 17 : la grande poupée ---
// un témoin indépendant du moteur : la poupée (son axe) est-elle dans le cadre d'un joueur (un cadre plus étroit que
// celui du moteur), sans mur plein ni pilier entre eux ?
const dollInFrame = (sim, Q, floor, x, z) => {
  if (Q.status !== 'alive' || (Q.floor || 0) !== floor) return false;
  const d = Math.hypot(Q.x - x, Q.z - z);
  if (d > 60 || d < 0.6) return false;
  let a = Math.atan2(-(x - Q.x), -(z - Q.z)) - Q.yaw;
  a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  return a < 1.1 && hasLineOfSight(dollTerrain(sim.fm(floor)).see, Q.x, Q.z, x, z);
};
const mallDollSim = (seed, opts = {}) => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed, level: MALL_LEVEL, ...opts });
  sim.monster.dormantT = 0;
  return sim;
};

test('Level 17 : la poupée attend sous la coupole, immobile ; elle ne s\'éveille qu\'au bout d\'un moment, à la première bobine ou si l\'on s\'approche', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 5, level: MALL_LEVEL });
  const M = sim.monster;
  const P = sim.players[0];
  assert.ok(sim.doll && M.doll && M.floor === 0 && M.dormantT > 60);
  assert.ok(dollCanStand(sim.floors[0], M.x, M.z), 'elle est sur son terrain');
  assert.equal(sim.floors[0].roomAt(M.x, M.z).name, 'Center Court');
  assert.ok(Math.hypot(M.x - sim.map.spawn.x, M.z - sim.map.spawn.z) > 60, 'loin de l\'arrivée');
  // dos tourné, au loin : elle ne bouge pas tant qu'elle dort
  P.x = M.x - 30;
  P.z = M.z;
  P.yaw = Math.PI / 2;
  const at = [M.x, M.z];
  for (let i = 0; i < 20 * 60; i++) sim.step({});
  assert.deepEqual([M.x, M.z], at);
  // la première bobine la réveille
  sim.takeCassette(P, sim.allCassettes[0]);
  for (let i = 0; i < 4 * 60; i++) sim.step({});
  assert.ok(M.dormantT === 0 && Math.hypot(M.x - at[0], M.z - at[1]) > 2, 'réveillée, elle roule');
  // sans entité (mode paisible) : pas de poupée
  assert.ok(!new BackroomsSim({ difficulty: 'peaceful', seed: 5, level: MALL_LEVEL }).doll);
});

test('Level 17 : la poupée ne bouge jamais sous un regard, n\'entre jamais dans un champ de vision, ne quitte jamais son terrain', () => {
  let moves = 0;
  let frozen = 0;
  for (const sd of [2, 11, 23]) {
    const sim = mallDollSim(sd);
    sim.dollCatch = () => {}; // (on la laisse venir : ce test ne regarde que ses déplacements)
    const M = sim.monster;
    const P = sim.players[0];
    const map = sim.floors[0];
    const t = dollTerrain(map);
    const cells = [];
    for (let k = 0; k < t.ok.length; k++) if (t.ok[k] && t.comp[k] === 0) cells.push(k);
    let rs = sd * 7919;
    const rnd = () => ((rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296);
    P.x = M.x - 25;
    P.z = M.z + 3;
    let goal = null;
    let look = 0;
    let lookT = 0;
    for (let i = 0; i < 150 * 60; i++) {
      // le joueur se promène dans le mail et les cours, et regarde derrière lui de temps en temps
      if (!goal || Math.hypot(goal.x - P.x, goal.z - P.z) < 0.5) {
        let k = cells[Math.floor(rnd() * cells.length)];
        for (let n = 0; n < 30 && Math.hypot(((k % t.W) + 0.5) * CELL_SIZE - P.x, (Math.floor(k / t.W) + 0.5) * CELL_SIZE - P.z) > 30; n++) k = cells[Math.floor(rnd() * cells.length)];
        goal = { x: ((k % t.W) + 0.5) * CELL_SIZE, z: (Math.floor(k / t.W) + 0.5) * CELL_SIZE };
      }
      const d = Math.hypot(goal.x - P.x, goal.z - P.z);
      P.x += ((goal.x - P.x) / d) * 0.035;
      P.z += ((goal.z - P.z) / d) * 0.035;
      lookT -= 1 / 60;
      if (lookT <= 0) {
        look = rnd() < 0.4 ? Math.PI * (0.6 + rnd() * 0.8) : (rnd() - 0.5) * 1.2;
        lookT = 0.6 + rnd() * 3;
      }
      P.yaw = Math.atan2(-(goal.x - P.x), -(goal.z - P.z)) + look;
      const was = [M.x, M.z, M.floor];
      sim.step({});
      const moved = M.x !== was[0] || M.z !== was[1] || M.floor !== was[2];
      if (dollInFrame(sim, P, was[2], was[0], was[1])) {
        frozen++;
        assert.ok(!moved, `graine ${sd}, pas ${i} : elle a bougé sous le regard`);
      }
      if (moved) {
        moves++;
        assert.ok(!dollInFrame(sim, P, M.floor, M.x, M.z), `graine ${sd}, pas ${i} : elle est entrée dans le champ de vision`);
        assert.ok(dollCanStand(sim.fm(M.floor), M.x, M.z), `graine ${sd}, pas ${i} : hors de son terrain (${sim.fm(M.floor).roomAt(M.x, M.z)?.name})`);
        assert.ok(!sim.fm(M.floor).collide(M.x, M.z, DOLL_R - 0.05), 'son socle ne traverse rien');
      }
    }
  }
  assert.ok(moves > 3000 && frozen > 3000, `elle a roulé (${moves} pas) et s'est figée (${frozen} pas)`);
});

test('Level 17 : regardée, la poupée reste figée ; on lui tourne le dos, elle arrive, agrippe, et la seconde fois c\'est la fin', () => {
  for (const sd of [4, 31]) {
    const sim = mallDollSim(sd);
    const M = sim.monster;
    const P = sim.players[0];
    // face à elle, à 25 m dans le mail : rien ne bouge
    P.x = M.x - 25;
    P.z = M.z;
    P.yaw = Math.atan2(-(M.x - P.x), -(M.z - P.z));
    const at = [M.x, M.z];
    for (let i = 0; i < 30 * 60; i++) sim.step({});
    assert.deepEqual([M.x, M.z], at, 'figée sous le regard');
    assert.equal(M.mode, 'still');
    // dos tourné : elle roule, de plus en plus vite, et agrippe
    P.yaw += Math.PI;
    let top = 0;
    let t = 0;
    for (; t < 20 * 60 && !(P.grabT > 0); t++) {
      const was = [M.x, M.z];
      sim.step({});
      top = Math.max(top, Math.hypot(M.x - was[0], M.z - was[1]) * 60);
    }
    assert.ok(P.grabT > 0 && M.mode === 'grab', `graine ${sd} : elle l'a rejoint (en ${(t / 60).toFixed(1)} s)`);
    assert.ok(top > SPRINT_SPEED && top < DOLL_VMAX + 0.1, `lancée, elle va plus vite qu'un sprint (${top.toFixed(1)} m/s)`);
    assert.ok(sim.drainEvents().some((e) => e.type === 'grab'));
    // on se débat : elle lâche, sonnée un instant ; la seconde prise est mortelle
    for (let i = 0; i < 200 && P.grabT > 0; i++) sim.step({ struggle: true, mx: i % 2 ? 1 : -1 });
    if (P.grabT > 0) for (let i = 0; i < 40 && P.grabT > 0; i++) { P.struggle = 99; sim.step({}); }
    assert.ok(!(P.grabT > 0) && P.status === 'alive', 'dégagé');
    P.yaw = Math.atan2(-(M.x - P.x), -(M.z - P.z)) + Math.PI;
    for (let i = 0; i < 30 * 60 && P.status === 'alive'; i++) sim.step({});
    assert.equal(P.status, 'dead', 'la seconde fois, c\'est la fin');
  }
});

test('Level 17 : un plafond bas est un refuge ; plantée devant trop longtemps, la poupée va attendre ailleurs ; à l\'autre étage, elle se replace hors champ', () => {
  const sim = mallDollSim(8);
  const M = sim.monster;
  const P = sim.players[0];
  const up = sim.floors[0];
  // dans une boutique ouverte du mail (3,60 m sous plafond), dos à la devanture
  const sh = up.shops.find((q) => q.state === 'open' && q.z1 < 60);
  P.x = ((sh.x0 + sh.x1 + 1) / 2) * CELL_SIZE;
  P.z = (sh.side === 'N' ? sh.z0 + 1 : sh.z1) * CELL_SIZE;
  P.yaw = sh.side === 'N' ? 0 : Math.PI; // vers le fond
  assert.ok(!dollCanStand(up, P.x, P.z), 'la boutique n\'est pas son terrain');
  let jumped = false;
  let nearest = Infinity;
  for (let i = 0; i < (DOLL_BORED_T + 60) * 60 && !jumped; i++) {
    const was = [M.x, M.z];
    sim.step({});
    assert.ok(P.status === 'alive' && !(P.grabT > 0), 'à l\'abri sous le plafond bas');
    assert.ok(dollCanStand(up, M.x, M.z), 'elle reste sur son terrain');
    nearest = Math.min(nearest, Math.hypot(M.x - P.x, M.z - P.z));
    jumped = Math.hypot(M.x - was[0], M.z - was[1]) > 5;
  }
  assert.ok(nearest < 12, `elle est venue se planter devant la boutique (${nearest.toFixed(1)} m)`);
  assert.ok(jumped, 'au bout d\'un moment, elle va attendre ailleurs');
  assert.ok(Math.hypot(M.x - P.x, M.z - P.z) >= 14 && !dollInFrame(sim, P, M.floor, M.x, M.z));
  assert.ok(sim.drainEvents().some((e) => e.type === 'dollMoved'));
  // le joueur descend : elle le retrouve en bas, sans jamais apparaître dans son champ de vision
  const dn = sim.floors[1];
  const t1 = dollTerrain(dn);
  const k = t1.comp.findIndex((c, i) => c >= 0 && t1.sizes[c] > 500 && dn.roomAt(((i % t1.W) + 0.5) * CELL_SIZE, (Math.floor(i / t1.W) + 0.5) * CELL_SIZE)?.name === 'Center Court');
  P.floor = 1;
  P.x = ((k % t1.W) + 0.5) * CELL_SIZE;
  P.z = (Math.floor(k / t1.W) + 0.5) * CELL_SIZE;
  P.yaw = 0;
  let down = -1;
  sim.drainEvents();
  const evs = [];
  for (let i = 0; i < (DOLL_RELOC_T + DOLL_LIFT_T + 30) * 60 && down < 0; i++) {
    sim.step({});
    evs.push(...sim.drainEvents());
    if (M.floor === 1) down = i / 60;
  }
  // elle a pris le monte-charge : on l'entend partir (d'un étage à l'autre), puis ses portes à l'arrivée ; pas de boîte à
  // musique ; elle ressort de son côté, plus près de lui que ne l'est le joueur
  assert.ok(down >= DOLL_RELOC_T + DOLL_LIFT_T - 1, `elle a mis le temps du trajet à le rejoindre en bas (${down.toFixed(1)} s)`);
  const lifts = evs.filter((e) => e.type === 'dollLift');
  assert.ok(lifts.length === 2 && lifts[0].from === 0 && lifts[0].to === 1 && lifts[1].out && lifts[1].floor === 1, 'le départ, puis la sortie du monte-charge');
  assert.ok(!evs.some((e) => e.type === 'dollMoved'), 'pas de replacement silencieux');
  const el = dn.elevator;
  assert.ok(Math.hypot(M.x - el.x, M.z - el.z) < Math.hypot(P.x - el.x, P.z - el.z), 'elle ressort du côté du monte-charge');
  assert.ok(dollCanStand(dn, M.x, M.z) && Math.hypot(M.x - P.x, M.z - P.z) >= 14 && !dollInFrame(sim, P, 1, M.x, M.z), 'hors champ, à distance');
  // (le joueur regarde toujours le mur du nord : elle contourne son champ de vision et arrive dans son dos)
  for (let i = 0; i < 90 * 60 && !(P.grabT > 0); i++) sim.step({});
  assert.ok(P.grabT > 0, 'et elle le rejoint');
});

test('Level 17 : quand le film démarre, la poupée vient attendre devant l\'écran de la salle 1 ; on ne la traverse pas ; un invité la voit au même endroit', () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const sim = mallDollSim(6, { players, localId: 'a' });
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 6, level: MALL_LEVEL, players, localId: 'b' });
  const M = sim.monster;
  const [A, B] = sim.players;
  const b = sim.map.booth;
  // les deux joueurs dans la cabine, tournés vers la table de montage (pas vers la salle)
  for (const Q of [A, B]) {
    Q.x = b.use.x + (Q === B ? 0.8 : 0);
    Q.z = b.use.z;
    Q.yaw = Math.PI;
  }
  for (const c of sim.allCassettes) sim.takeCassette(A, c);
  sim.step({ pick: true });
  assert.ok(sim.film > 0);
  for (let i = 0; i < 6 * 60; i++) sim.step({});
  assert.equal(sim.floors[0].roomAt(M.x, M.z).name, 'Screen 1', 'elle est dans la salle 1');
  assert.ok(M.x > b.screen.x - 4, 'devant l\'écran');
  assert.ok(sim.isColliding(M.x - 0.5, M.z, 0.38, 0) && !sim.isColliding(M.x - 1.2, M.z, 0.38, 0), 'on bute sur elle, on la frôle');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())), 0);
  assert.ok(guest.doll && Math.hypot(guest.monster.x - M.x, guest.monster.z - M.z) < 0.02 && guest.monster.floor === 0);
  assert.ok(guest.isColliding(M.x - 0.5, M.z, 0.38, 0));
});

// --- Level 5, le Terror Hotel ---
const goTo = (sim, P, x, z) => {
  P.x = x;
  P.z = z;
};
const hotelSim = (opts = {}) => new BackroomsSim({ difficulty: 'peaceful', seed: 7, level: HOTEL_LEVEL, ...opts });

test('Level 5 : un hôtel de 21 chambres (201 à 221), 6 lettres, des cachettes, tout accessible', () => {
  for (const sd of [1, 5, 9, 42, 77, 123]) {
    const m = createHotelMap(sd);
    assert.equal(m.level, HOTEL_LEVEL);
    assert.equal(m.rooms.length, 21);
    assert.deepEqual(m.rooms.map((r) => r.num), Array.from({ length: 21 }, (_, i) => 201 + i));
    assert.equal(m.letters.length, 6);
    assert.equal(new Set(m.letters.map((L) => L.room)).size, 6, 'une lettre par chambre');
    for (const L of m.letters) assert.ok(m.dist[L.gz * m.W + L.gx] > 0 || m.collide(L.x, L.z, 0.01), `graine ${sd} : lettre accessible`);
    // dans l'ordre des chambres, les boîtes aux lettres épellent le mot
    assert.deepEqual(m.letters.map((L) => L.num), [...m.letters.map((L) => L.num)].sort((a, b) => a - b));
    assert.equal(m.mailbox.boxes.length, 21);
    assert.match(m.code, /^\d{4}$/);
    assert.ok(m.spots.filter((s) => s.kind === 'bed').length === 21, 'un lit par chambre');
    assert.ok(m.spots.some((s) => s.kind === 'wardrobe'), 'des armoires');
    for (const s of m.spots) {
      assert.ok(!m.collide(s.out.x, s.out.z, 0.38), 'on sort de sa cachette sans être coincé');
      assert.ok(!m.isWall(Math.floor(s.out.x / CELL_SIZE), Math.floor(s.out.z / CELL_SIZE)));
    }
    // chaque chambre est reliée au hall ; l'entité part loin du hall
    for (const r of m.rooms) assert.ok(m.dist[r.door.z * m.W + r.door.x] > 0, `graine ${sd} : chambre ${r.num} reliée`);
    assert.ok(m.dist[m.monsterSpawn.gz * m.W + m.monsterSpawn.gx] > 12);
  }
  assert.deepEqual(parseWords('search, Shadow\nabc\nmirrors\nÉCLAIR'), ['SEARCH', 'SHADOW', 'ECLAIR']);
});

test("Level 5 : un code faux s'entend — l'entité à portée vient au clavier, sauf pendant le répit de l'arrivée", () => {
  const sim = hotelSim({ difficulty: 'normal' });
  const P = sim.player;
  const m = sim.map;
  const M = sim.monster;
  const bad = '0000' === m.code ? '1111' : '0000';
  P.x = m.keypad.x;
  P.z = m.keypad.z - 0.6;
  Object.assign(M, { mode: 'patrol', x: m.keypad.x, z: m.keypad.z - 12, floor: 0 });
  assert.ok(M.dormantT > 0, "le répit de l'arrivée");
  sim.enterCode(P, bad);
  assert.ok(sim.drainEvents().some((e) => e.type === 'codeWrong') && M.mode === 'patrol', 'pendant le répit, elle ne vient pas');
  M.dormantT = 0;
  sim.enterCode(P, bad);
  assert.ok(M.mode === 'search' && Math.hypot(M.lastSeenX - m.keypad.x, M.lastSeenZ - m.keypad.z) < 0.1, 'ensuite, elle vient voir au clavier');
});

test('Level 5 : lettres ramassées, postées dans les boîtes, code au plafond, porte de secours', () => {
  const sim = hotelSim();
  const P = sim.player;
  const m = sim.map;
  assert.ok(WORDS.includes(sim.word), 'un mot de la liste standard');
  assert.equal(sim.open, false);
  // le clavier ne s'ouvre pas sans le bon code
  goTo(sim, P, m.keypad.x, m.keypad.z - 0.6);
  sim.step({ useSel: true });
  assert.ok(sim.drainEvents().some((e) => e.type === 'keypad'));
  sim.step({ code: '0000' === m.code ? '1111' : '0000' });
  assert.ok(sim.drainEvents().some((e) => e.type === 'codeWrong'));
  // les 6 lettres
  for (const L of m.letters) {
    goTo(sim, P, L.x, L.z);
    sim.step();
  }
  assert.equal(P.letters.length, 6);
  const got = sim.drainEvents().filter((e) => e.type === 'letter');
  assert.equal(got.map((e) => e.char).join(''), sim.word, 'les lettres, dans l\'ordre des chambres, forment le mot');
  // les poster
  goTo(sim, P, m.mailbox.x + 0.7, (m.mailbox.z0 + m.mailbox.z1) / 2);
  sim.step({ useSel: true });
  assert.equal(sim.posted, 6);
  assert.equal(sim.codeShown, true);
  assert.equal(P.letters.length, 0);
  assert.ok(sim.drainEvents().some((e) => e.type === 'codeShown'));
  // le bon code, tapé loin du clavier : rien ; devant lui, il ouvre la porte ; on la passe : l'escalier de secours
  // descend jusqu'au Level 17, le Mall
  sim.step({ code: m.code });
  assert.equal(sim.open, false, 'loin du clavier, le code ne compte pas');
  goTo(sim, P, m.keypad.x, m.keypad.z - 0.6);
  sim.step({ code: m.code });
  assert.equal(sim.open, true);
  const E = m.elevator;
  goTo(sim, P, E.x, E.z);
  P.inv[0] = 'battery';
  sim.drainEvents();
  sim.step();
  assert.equal(P.status, 'elevator');
  const dep = sim.drainEvents().find((e) => e.type === 'depart');
  assert.ok(dep && dep.level === HOTEL_LEVEL && dep.t === STAIRS_T, 'la descente de l\'escalier dure plus qu\'un ascenseur');
  run(sim, DEPART_T + 0.2);
  assert.equal(sim.level, HOTEL_LEVEL, 'on dévale encore l\'escalier');
  run(sim, STAIRS_T - DEPART_T);
  assert.equal(sim.state, 'playing');
  assert.equal(sim.level, MALL_LEVEL, 'la porte de secours de l\'hôtel mène au Level 17');
  assert.ok(sim.drainEvents().some((e) => e.type === 'level' && e.level === MALL_LEVEL));
  // on arrive debout dans la cour ouest, devant la porte coupe-feu, tourné vers la cour ; la poupée est loin, endormie
  const Q = sim.players[0];
  const up = sim.floors[0];
  assert.equal(Q.status, 'alive');
  assert.equal(Q.inv[0], 'battery', 'on garde ce qu\'on avait en poche');
  assert.equal(up.roomAt(Q.x, Q.z).name, 'West Court');
  assert.ok(up.doors.some((d) => d.kind === 'fire' && Math.hypot((d.x + 0.5) * CELL_SIZE - Q.x, (d.z + 0.5) * CELL_SIZE - Q.z) < 8), 'la porte coupe-feu par où l\'on arrive est juste derrière');
  assert.ok(Math.cos(Q.yaw) < -0.5, 'tourné vers la cour (le sud)');
  assert.ok(!sim.open && sim.cassettes === 0 && sim.allCassettes.length === REELS);
});

test('Level 5 → Level 17 : avec la poupée, on arrive loin d\'elle et elle dort ; un invité suit ; la sortie du mall finit la partie', () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const host = new BackroomsSim({ difficulty: 'normal', seed: 12, level: HOTEL_LEVEL, players, localId: 'a' });
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 12, level: HOTEL_LEVEL, players, localId: 'b' });
  host.powered = true; // (la porte de secours déverrouillée)
  const E = host.map.elevator;
  for (const P of host.players) goTo(host, P, E.x, E.z);
  host.step();
  assert.ok(host.departT > 0);
  for (let i = 0; i < STAIRS_T * 60 + 5 && host.level === HOTEL_LEVEL; i++) host.step();
  assert.equal(host.level, MALL_LEVEL);
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())), 0);
  assert.equal(guest.level, MALL_LEVEL, 'l\'invité change de niveau avec l\'hôte');
  assert.equal(guest.fp, host.fp);
  const M = host.monster;
  assert.ok(host.doll && M.dormantT > 60);
  for (const P of host.players) assert.ok(P.status === 'alive' && Math.hypot(P.x - M.x, P.z - M.z) > 60, 'loin de la poupée');
  assert.ok(Math.hypot(guest.monster.x - M.x, guest.monster.z - M.z) < 0.02);
  // la sortie du Level 17 : ce que faisait jusqu'ici celle du Level 5 (la partie est gagnée)
  host.film = FILM_LEAD_T + 1;
  const L = host.map.elevator;
  for (const P of host.players) goTo(host, P, L.x, L.z);
  host.step({ pick: true });
  for (let i = 0; i < (LIFT_CLOSE_T + DEPART_T) * 60 + 30 && host.state === 'playing'; i++) host.step({});
  assert.equal(host.state, 'won');
  assert.equal(host.level, MALL_LEVEL);
});

test('Level 5 : caché sous un lit, l\'entité perd sa trace ; elle tue si elle l\'a vu s\'y glisser', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 7, level: HOTEL_LEVEL });
  sim.monster.dormantT = 0; // (en pleine partie : passé le calme de l'arrivée)
  const P = sim.player;
  const M = sim.monster;
  const m = sim.map;
  const sp = m.spots.find((s) => s.kind === 'bed');
  // se cacher puis ressortir
  goTo(sim, P, sp.out.x, sp.out.z);
  sim.step({ useSel: true });
  assert.equal(P.hidden, sp.id);
  sim.step({ my: 1, yaw: 0 });
  assert.equal(P.x, sp.x, 'caché : on ne bouge pas');
  sim.step({ useSel: true });
  assert.equal(P.hidden, -1);
  // l'entité le traque mais il se cache loin d'elle : elle le perd
  sim.step({ useSel: true });
  Object.assign(M, { x: sp.out.x + 9, z: sp.out.z, mode: 'chase', unseenT: 2, path: [], lastSeenX: sp.out.x, lastSeenZ: sp.out.z });
  if (sim.map.isWall(Math.floor(M.x / CELL_SIZE), Math.floor(M.z / CELL_SIZE))) Object.assign(M, { x: m.monsterSpawn.x, z: m.monsterSpawn.z });
  let lost = false;
  for (let i = 0; i < 60 * 8; i++) {
    sim.step();
    if (sim.drainEvents().some((e) => e.type === 'lost')) lost = true;
  }
  assert.equal(P.status, 'alive', 'caché, il survit');
  assert.ok(lost || M.mode !== 'chase', 'elle a perdu sa trace');
  // elle est tout près et le voit se cacher : elle le sort de là
  sim.step({ useSel: true });
  assert.equal(P.hidden, -1);
  Object.assign(M, { x: sp.out.x + 0.9, z: sp.out.z, mode: 'chase', unseenT: 0, path: [], dormantT: 0 });
  M.yaw = Math.atan2(sp.x - M.x, sp.z - M.z); // elle regarde la cachette
  sim.step({ useSel: true });
  assert.equal(M.sawHide, sp.id, "elle l'a vu s'y glisser");
  run(sim, 3);
  assert.equal(P.status, 'dead');
});

test('Level 5 : la course s\'entend, accroupi on passe en silence ; les lettres d\'un mort reviennent', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 7, level: HOTEL_LEVEL });
  sim.monster.dormantT = 0; // (en pleine partie : passé le calme de l'arrivée)
  const P = sim.player;
  const M = sim.monster;
  const m = sim.map;
  // dans le couloir, l'entité à 8 m, sans le voir (de dos, derrière un coin : on coupe la vue)
  const c = m.corridorCells.find((k) => k.z === m.ring.z0 && k.x === m.ring.x0 + 2);
  P.x = (c.x + 0.5) * CELL_SIZE;
  P.z = (c.z + 0.5) * CELL_SIZE;
  const far = { x: P.x + 10, z: P.z };
  const reset = () => Object.assign(M, { x: far.x, z: far.z, mode: 'patrol', path: [], targetWander: { x: far.x, z: far.z } });
  reset();
  P.detect = 0;
  sim.step({ my: 1, yaw: Math.PI / 2, crouch: true });
  assert.notEqual(M.mode, 'search', 'accroupi, elle n\'entend rien');
  reset();
  sim.step({ my: 1, yaw: Math.PI / 2, run: true });
  assert.ok(M.mode === 'search' || M.mode === 'chase', 'la course attire l\'entité');
  // un joueur attrapé avec des lettres en poche : elles retournent à leur place
  const L = m.letters[0];
  P.x = L.x;
  P.z = L.z;
  sim.step();
  assert.equal(L.taken, true);
  sim.dropLetters(P);
  assert.equal(L.taken, false);
});

test('Level 5 : l\'invité reçoit le mot, les lettres, la cachette et le code affiché', () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 11, level: HOTEL_LEVEL, players, localId: 'a', words: ['MYWORD'] });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 11, level: HOTEL_LEVEL, players, localId: 'b' });
  assert.equal(host.word, 'MYWORD', 'liste VIP');
  const B = host.players[1];
  const sp = host.map.spots[0];
  B.x = sp.out.x;
  B.z = sp.out.z;
  host.step({}, { b: { useSel: true } });
  const L = host.map.letters[2];
  host.players[0].x = L.x;
  host.players[0].z = L.z;
  host.step();
  guest.applySnapshot(host.snapshot());
  assert.equal(guest.word, 'MYWORD');
  assert.equal(guest.map.letters[2].taken, true);
  assert.equal(guest.player.hidden, sp.id, 'l\'invité se voit caché');
  assert.equal(guest.player.x, sp.x);
  assert.deepEqual(guest.players[0].letters, [2]);
});


test("Level 5 : on entre dans chaque chambre par sa porte en marchant, les meubles arrêtent le joueur", () => {
  const sim = hotelSim();
  const P = sim.player;
  const m = sim.map;
  for (const r of m.rooms) {
    const [dx, dz] = r.dir;
    P.x = (r.door.x + dx + 0.5) * CELL_SIZE;
    P.z = (r.door.z + dz + 0.5) * CELL_SIZE;
    P.hidden = -1;
    const yaw = Math.atan2(dx, dz); // vers la chambre
    run(sim, 2.6, { my: 1, yaw });
    const gx = Math.floor(P.x / CELL_SIZE);
    const gz = Math.floor(P.z / CELL_SIZE);
    assert.ok(gx >= r.x0 && gx <= r.x1 && gz >= r.z0 && gz <= r.z1, `chambre ${r.num} : on y entre`);
  }
  for (const f of m.furniture) assert.ok(sim.isColliding(f.x, f.z, 0.38), `${f.kind} : on ne le traverse pas`);
});


test("Level 5 : caché, l'entité quitte la pièce et reprend sa ronde ; un autre joueur qui court l'attire", () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 7, level: HOTEL_LEVEL, players, localId: 'a' });
  sim.monster.dormantT = 0; // (en pleine partie : passé le calme de l'arrivée)
  const [A, B] = sim.players;
  const M = sim.monster;
  const m = sim.map;
  const sp = m.spots.find((s) => s.kind === 'bed');
  A.x = sp.out.x;
  A.z = sp.out.z;
  sim.step({ useSel: true });
  assert.equal(A.hidden, sp.id);
  // B attend sans bruit au bout du couloir
  const far = m.corridorCells.reduce((b, c) => (Math.hypot((c.x + 0.5) * CELL_SIZE - A.x, (c.z + 0.5) * CELL_SIZE - A.z) > Math.hypot((b.x + 0.5) * CELL_SIZE - A.x, (b.z + 0.5) * CELL_SIZE - A.z) ? c : b));
  B.x = (far.x + 0.5) * CELL_SIZE;
  B.z = (far.z + 0.5) * CELL_SIZE;
  // l'entité traquait A, qui s'est caché hors de sa vue
  Object.assign(M, { x: sp.out.x, z: sp.out.z, mode: 'chase', unseenT: 0.6, path: [], lastSeenX: sp.out.x, lastSeenZ: sp.out.z, target: 'a' });
  M.x += (sp.out.x - sp.x) * 0.8;
  M.z += (sp.out.z - sp.z) * 0.8;
  // A retient son souffle (Maj) : elle ne l'entend pas respirer
  run(sim, 0.1, { run: true });
  assert.equal(M.mode, 'patrol', 'elle renonce');
  run(sim, 6, { run: true });
  assert.equal(A.status, 'alive');
  assert.ok(Math.hypot(M.x - A.x, M.z - A.z) > 5, "elle s'éloigne de la cachette");
  // B se met à courir près d'elle : elle va voir
  B.x = M.x + 6;
  B.z = M.z;
  if (sim.isColliding(B.x, B.z, 0.38, 0)) { B.x = M.x; B.z = M.z + 6; }
  sim.step({}, { b: { my: 1, run: true, yaw: 0 } });
  assert.ok(M.mode === 'search' || M.mode === 'chase', "le bruit de B l'attire");
  assert.equal(M.target, 'b', 'elle part vers B');
});

// --- Level 2 : les galeries, les halles et le troupeau ---
import { createPipesMap, Z as Z2, PIPES_LEVEL } from '../backrooms/engine/level2.js';
import { GOAT_MODES, ALPHA_RAGE, ALPHA_TAME, isLit as isLitL2 } from '../backrooms/engine/goats.js';
import { BREAKER_T, BLOW_DELAY, VALVE_T, WALK_SPEED, CHASE_MIN, DOOR_GAP } from '../backrooms/engine/sim.js';

// un bout de galerie droite de n cases, sans grille, jet, renfoncement ni objet : { x0, z } (le long de x) ou null
const straightRun = (m, n) => {
  const free = (x, z) => m.grid[z * m.W + x] === T.FLOOR && m.zone[z * m.W + x] !== Z2.HALL && !(m.jetAt && m.jetAt(x, z)) && !m.props.some((p) => !p.walk && Math.hypot(p.x - (x + 0.5) * CELL_SIZE, p.z - (z + 0.5) * CELL_SIZE) < 1.6);
  for (let z = 2; z < m.H - 2; z++) {
    for (let x = 2; x + n < m.W - 2; x++) {
      let ok = true;
      for (let k = 0; k < n && ok; k++) ok = free(x + k, z) && m.isWall(x + k, z - 1) && m.isWall(x + k, z + 1);
      if (ok && m.isWall(x - 1, z) === false) return { x0: x, z };
    }
  }
  return null;
};
const level2 = (opts = {}) => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 31, level: PIPES_LEVEL, ...opts });
  sim.map.goatLit = new Uint8Array(sim.map.W * sim.map.H); // tout dans le noir (les tests allument ce qu'il faut)
  return sim;
};
const cellC = (v) => (v + 0.5) * CELL_SIZE;

test('Level 2 : grandes halles à piliers, cuves, bergerie, renfoncements ; tout est relié', () => {
  for (const seed of [13603, 106, 491, 5, 77, 1000, 31337, 2024]) {
    const m = createPipesMap(seed);
    assert.ok(m.halls.length >= 1, 'au moins une grande halle');
    const big = m.halls.reduce((b, h) => ((h.x1 - h.x0 + 1) * (h.z1 - h.z0 + 1) > (b.x1 - b.x0 + 1) * (b.z1 - b.z0 + 1) ? h : b));
    assert.ok((big.x1 - big.x0 + 1) * (big.z1 - big.z0 + 1) >= 60, `une halle d'au moins 60 cases (${seed})`);
    assert.ok(m.den, 'une bergerie');
    let pillars = 0;
    for (let z = 0; z < m.H; z++) for (let x = 0; x < m.W; x++) if (m.pillarAt(x, z)) pillars++;
    assert.ok(pillars >= 4, 'des piliers de béton');
    for (const t of m.tanks) assert.equal(m.grid[t.gz * m.W + t.gx], T.MACHINE, 'une cuve occupe ses cases');
    assert.ok(m.niches.length >= 8, 'des renfoncements le long des galeries');
    for (const n of m.niches) assert.equal([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => !m.isWall(n.gx + dx, n.gz + dz)).length, 1, 'un renfoncement est un cul-de-sac');
    const d = bfs(m.grid, m.W, m.H, m.spawn.gx, m.spawn.gz);
    for (const c of m.walkable) assert.ok(d[c.z * m.W + c.x] >= 0, `case (${c.x}, ${c.z}) isolée (${seed})`);
    for (const v of m.valves) assert.ok(d[v.gz * m.W + v.gx] >= 0, 'vanne atteignable');
    assert.ok(m.goatSpawn.every((g) => g.gx >= m.den.x0 && g.gx <= m.den.x1 && g.gz >= m.den.z0 && g.gz <= m.den.z1), 'le troupeau part de la bergerie');
  }
});

test('Level 2 : le troupeau remplace l\'entité (pas de chèvres en mode paisible)', () => {
  const sim = level2({ players: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }] });
  assert.equal(sim.goats.length, 4, '2 de plus que de joueurs');
  assert.equal(new BackroomsSim({ difficulty: 'hard', seed: 31, level: PIPES_LEVEL }).goats.length, 4, 'au moins 3, une de plus en difficile');
  assert.equal(new BackroomsSim({ difficulty: 'peaceful', seed: 31, level: PIPES_LEVEL }).goats, null);
  assert.equal(new BackroomsSim({ difficulty: 'normal', seed: 31, level: 1 }).goats, null, "l'entrepôt garde son entité");
});

test('Level 2 : une chèvre repère un joueur dans le noir, gratte le sol, fonce et le percute', () => {
  const sim = level2();
  const r = straightRun(sim.map, 9);
  assert.ok(r, 'une galerie droite');
  const P = sim.player;
  P.x = cellC(r.x0);
  P.z = cellC(r.z);
  P.flashlight = false;
  const g = sim.goats[0];
  sim.goats = [g];
  g.x = cellC(r.x0 + 4);
  g.z = cellC(r.z);
  g.cool = 0;
  const acts = [];
  for (let i = 0; i < 60 * 5 && P.status === 'alive' && !(P.hurt > 0); i++) {
    sim.step();
    for (const e of sim.drainEvents()) if (e.type === 'goat' || e.type === 'jumpscare' || e.type === 'hurt') acts.push(e.act || e.type);
  }
  assert.ok(acts.includes('windup') && acts.includes('charge'), `elle prévient avant de charger (${acts.join(', ')})`);
  assert.ok(acts.indexOf('windup') < acts.indexOf('charge'));
  assert.equal(P.status, 'alive', 'la première charge renverse');
  assert.equal(P.hurt, 1);
  assert.ok(acts.includes('hurt'));
  // la seconde tue
  P.hurtT = 0;
  P.lockT = 0;
  P.x = cellC(r.x0);
  P.z = cellC(r.z);
  g.x = cellC(r.x0 + 4);
  g.z = cellC(r.z);
  g.mode = 'roam';
  g.cool = 0;
  for (let i = 0; i < 60 * 8 && P.status === 'alive'; i++) {
    sim.step();
    for (const e of sim.drainEvents()) if (e.type === 'jumpscare') acts.push(e.type);
    P.x = cellC(r.x0);
    P.z = cellC(r.z);
  }
  assert.equal(P.status, 'dead', 'la seconde charge tue');
  assert.ok(acts.includes('jumpscare'));
});

test('Level 2 : la lampe braquée sur une chèvre la fait détaler, même en pleine charge', () => {
  for (const charging of [false, true]) {
    const sim = level2();
    const r = straightRun(sim.map, 9);
    const P = sim.player;
    P.x = cellC(r.x0);
    P.z = cellC(r.z);
    const g = sim.goats[0];
    sim.goats = [g];
    g.x = cellC(r.x0 + 5);
    g.z = cellC(r.z);
    P.yaw = Math.atan2(-(g.x - P.x), -(g.z - P.z)); // on la regarde
    P.flashlight = true;
    if (charging) {
      g.mode = 'charge';
      g.dirX = -1;
      g.dirZ = 0;
      g.speed = 6;
      g.maxRun = 20;
    }
    const d0 = Math.hypot(g.x - P.x, g.z - P.z);
    let fled = false;
    for (let i = 0; i < 60 * 2; i++) {
      sim.step();
      if (sim.drainEvents().some((e) => e.type === 'goat' && e.act === 'flee')) fled = true;
    }
    assert.ok(fled, 'elle fuit la lumière');
    assert.equal(P.status, 'alive');
    assert.ok(Math.hypot(g.x - P.x, g.z - P.z) > d0, 'elle s\'éloigne');
  }
});

test("Level 2 : sous une lampe allumée, on est à l'abri ; une charge manquée finit contre un mur", () => {
  const sim = level2();
  const r = straightRun(sim.map, 9);
  const P = sim.player;
  P.flashlight = false;
  P.x = cellC(r.x0);
  P.z = cellC(r.z);
  // la case du joueur est éclairée : la chèvre s'arrête au bord de l'ombre et attend
  const W = sim.map.W;
  sim.map.goatLit[r.z * W + r.x0] = 1;
  sim.map.goatLit[r.z * W + r.x0 + 1] = 1;
  const g = sim.goats[0];
  sim.goats = [g];
  g.x = cellC(r.x0 + 6);
  g.z = cellC(r.z);
  g.cool = 0;
  run(sim, 6);
  assert.equal(P.status, 'alive', 'à l\'abri sous la lampe');
  assert.ok(g.x > (r.x0 + 2) * CELL_SIZE - 0.01, 'elle n\'entre pas dans la lumière');
  assert.ok(['lurk', 'stalk'].includes(g.mode), `elle attend au bord de l'ombre (${g.mode})`);
  // lancée droit sur un mur : elle s'assomme
  sim.map.goatLit.fill(0);
  P.x = P.z = -50;
  g.mode = 'charge';
  g.x = cellC(r.x0 + 4);
  g.dirX = 0;
  g.dirZ = 1; // en travers de la galerie : le mur est à un mètre
  g.speed = 6;
  g.maxRun = 30;
  g.target = null;
  let crash = false;
  for (let i = 0; i < 60 && !crash; i++) {
    sim.step();
    crash = sim.drainEvents().some((e) => e.type === 'goat' && e.act === 'crash');
  }
  assert.ok(crash, 'contre le mur');
  assert.equal(g.mode, 'stun');
});

test('Level 2 : un disjoncteur par secteur, atteignable ; le départ et l\'ascenseur sur leur propre circuit', () => {
  for (const seed of [13603, 106, 491, 5, 77, 1000, 31337, 2024]) {
    const m = createPipesMap(seed);
    assert.equal(m.breakers.length, 4, `4 disjoncteurs (${seed})`);
    assert.deepEqual(m.breakers.map((b) => b.sector).sort(), [0, 1, 2, 3], 'un par secteur');
    const d = bfs(m.grid, m.W, m.H, m.spawn.gx, m.spawn.gz);
    for (const b of m.breakers) {
      assert.ok(d[b.gz * m.W + b.gx] >= 0, 'disjoncteur atteignable');
      assert.ok(m.isWall(b.gx + b.dx, b.gz + b.dz), 'fixé à un mur');
    }
    for (const l of m.lights) {
      assert.ok(l.sector >= -1 && l.sector < 4);
      if (Math.abs(l.gx - m.spawn.gx) + Math.abs(l.gz - m.spawn.gz) <= 2) assert.equal(l.sector, -1, 'le départ ne s\'éteint jamais');
    }
    for (let i = 0; i < 4; i++) assert.ok(m.lights.some((l) => l.sector === i && l.state === 'on'), `des néons allumés dans le secteur ${i}`);
  }
});

test('Level 2 : une vanne fermée fait sauter les néons de son secteur ; le disjoncteur les rallume', () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 31, players, localId: 1, level: PIPES_LEVEL });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 31, players, localId: 2, level: PIPES_LEVEL });
  const P = sim.player;
  const v = sim.map.valves[1];
  const mine = sim.map.lights.filter((l) => l.sector === 1 && l.base === 'on');
  const others = sim.map.lights.filter((l) => l.sector !== 1);
  const before = others.map((l) => l.state);
  assert.ok(mine.length > 2);
  P.x = v.sx;
  P.z = v.sz;
  const ev = [];
  const go = (sec) => {
    for (let i = 0; i < sec * 60; i++) {
      sim.step();
      ev.push(...sim.drainEvents().map((e) => e.type));
    }
  };
  go(VALVE_T + 0.2);
  assert.ok(v.closed && sim.valves === 1, 'vanne fermée');
  assert.ok(mine.every((l) => l.state === 'flicker'), 'les néons grésillent');
  const gen = sim.map.lightGen;
  go(BLOW_DELAY + 0.1);
  assert.ok(ev.includes('blowout'));
  assert.ok(mine.every((l) => l.state === 'off'), 'puis sautent');
  assert.ok(sim.map.lightGen > gen, "l'image relit l'éclairage");
  assert.deepEqual(others.map((l) => l.state), before, 'les autres secteurs ne bougent pas');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(guest.map.lights.filter((l) => l.sector === 1 && l.base === 'on').every((l) => l.state === 'off'), "chez l'invité aussi");
  // le disjoncteur d'un autre secteur ne sert à rien
  const b0 = sim.map.breakers.find((b) => b.sector === 0);
  P.x = b0.sx;
  P.z = b0.sz;
  go(BREAKER_T + 0.5);
  assert.ok(!b0.done, 'rien à réarmer');
  const b = sim.map.breakers.find((q) => q.sector === 1);
  P.x = b.sx;
  P.z = b.sz;
  go(BREAKER_T + 0.2);
  assert.ok(b.done && ev.includes('breaker'), 'réarmé');
  assert.ok(mine.every((l) => l.state === 'on'), 'le secteur se rallume');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(guest.map.lights.filter((l) => l.sector === 1 && l.base === 'on').every((l) => l.state === 'on'));
  assert.ok(guest.map.breakers.find((q) => q.sector === 1).done);
});

test('Level 2 : le bouc alpha ignore la lumière en fin de partie ; ébouillanté, il file à la bergerie', () => {
  const sim = level2();
  const r = straightRun(sim.map, 9);
  const P = sim.player;
  const g = sim.goats[0];
  assert.ok(g.alpha && !sim.goats[1].alpha, 'un seul bouc');
  sim.goats = [g];
  P.flashlight = false;
  P.x = cellC(r.x0);
  P.z = cellC(r.z);
  const W = sim.map.W;
  sim.map.goatLit[r.z * W + r.x0] = 1;
  sim.map.goatLit[r.z * W + r.x0 + 1] = 1;
  sim.valves = ALPHA_RAGE;
  P.hurt = 1; // déjà renversé une fois : ce coup-ci est mortel
  g.x = cellC(r.x0 + 6);
  g.z = cellC(r.z);
  g.cool = 0;
  const acts = [];
  for (let i = 0; i < 60 * 6 && P.status === 'alive'; i++) {
    sim.step();
    for (const e of sim.drainEvents()) if (e.type === 'goat') acts.push(e.act);
  }
  assert.ok(acts.includes('rage'), 'il se fâche');
  assert.equal(P.status, 'dead', 'la lumière ne le retient plus');
  // ébouillanté par un jet qui crache, en pleine charge (le joueur revient, loin)
  P.status = 'alive';
  sim.state = 'playing';
  P.x = P.z = -50;
  const j = sim.map.jets[0];
  sim.jetOn = (q) => (q === j ? 2 : 0);
  const [ax, az] = j.axis === 'x' ? [1, 0] : [0, 1];
  g.mode = 'charge';
  g.x = j.x - ax * 2.2;
  g.z = j.z - az * 2.2;
  g.dirX = ax;
  g.dirZ = az;
  g.speed = 6;
  g.maxRun = 30;
  g.target = null;
  let scald = false;
  for (let i = 0; i < 60 && !scald; i++) {
    sim.step();
    scald = sim.drainEvents().some((e) => e.type === 'goat' && e.act === 'scald');
  }
  assert.ok(scald, 'ébouillanté');
  assert.equal(g.mode, 'flee');
  assert.ok(g.tameT > ALPHA_TAME - 1 && !g.rage, 'il craint de nouveau la lumière');
  const den = sim.map.goatSpawn[0];
  assert.ok(Math.hypot(g.goal.x - den.x, g.goal.z - den.z) < 0.1, 'il file à la bergerie');
});

test('Level 2 : tout le courant saute de temps en temps ; plus rien ne protège, le troupeau attaque', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 31, level: PIPES_LEVEL });
  assert.ok(sim.nextBlackout > 40 && sim.nextBlackout < 200, 'une coupure viendra');
  assert.equal(new BackroomsSim({ difficulty: 'peaceful', seed: 31, level: PIPES_LEVEL }).nextBlackout, Infinity, 'pas en mode paisible');
  const P = sim.player;
  const lamp = sim.map.lights.find((l) => l.state === 'on' && l.sector === -1);
  P.x = (lamp.gx + 0.5) * CELL_SIZE;
  P.z = (lamp.gz + 0.5) * CELL_SIZE;
  P.flashlight = false;
  const g = sim.goats[1];
  sim.goats = [g];
  g.x = sim.map.goatSpawn[0].x;
  g.z = sim.map.goatSpawn[0].z;
  run(sim, 1);
  assert.ok(isLitL2(sim.map, P.x, P.z), 'sous la lampe');
  sim.director.calmT = 99; // un vrai moment de calme : la coupure peut tomber
  sim.nextBlackout = 0;
  sim.step();
  assert.ok(sim.blackout > 0 && sim.map.dark, 'le noir total');
  assert.ok(!isLitL2(sim.map, P.x, P.z), 'plus aucune lampe ne protège');
  run(sim, 0.5);
  assert.equal(g.mode, 'stalk');
  assert.equal(g.target, P.id, 'elle vient droit sur le joueur, même sans le voir');
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 31, level: PIPES_LEVEL, players: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], localId: 2 });
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(guest.blackout > 0 && guest.map.dark, "chez l'invité aussi");
  sim.blackout = DT / 2;
  sim.step();
  assert.ok(!sim.map.dark && isLitL2(sim.map, P.x, P.z), 'le courant revient');
});

test("réseau : l'invité voit le troupeau et l'entend approcher", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'normal', seed: 31, players, localId: 1, level: PIPES_LEVEL });
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 31, players, localId: 2, level: PIPES_LEVEL });
  run(host, 2);
  const g = host.goats[1];
  const me = host.players.find((p) => p.id === 2);
  g.x = me.x + 3;
  g.z = me.z;
  g.mode = 'windup';
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.equal(guest.goats.length, host.goats.length);
  assert.deepEqual(guest.goats.map((q) => [q.x, q.z]), host.goats.map((q) => [Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]));
  assert.equal(guest.goats[1].mode, 'windup');
  assert.ok(GOAT_MODES.includes(guest.goats[0].mode));
  assert.ok(guest.monster.danger > 0.5, "l'invité l'entend tout près");
  assert.equal(guest.monster.mode, 'chase', 'la musique de poursuite');
});

test("saut : un petit bond qui s'entend à la réception et ne franchit pas un trou", () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players: [{ id: 1, name: 'A' }], localId: 1 });
  const P = sim.player;
  sim.step({ jump: true });
  assert.ok(P.jy > 0, 'en l\'air');
  let air = 0;
  let top = 0;
  let landNoise = 0;
  for (let i = 0; i < 120; i++) {
    sim.step({});
    if (P.jy > 0) air++;
    top = Math.max(top, P.jy);
    landNoise = Math.max(landNoise, P.noise);
    sim.monster.x = sim.monster.z = -999;
  }
  assert.equal(P.jy, 0, 'retombé');
  assert.ok(top > 0.25 && top < 0.5, `hauteur ${top.toFixed(2)} m`);
  assert.ok(landNoise >= NOISE.land, 'la réception fait du bruit');
  // au mieux, en courant : moins de 2 m parcourus en l'air (un trou en fait 2)
  assert.ok(((air + 1) / 60) * 4.4 < 2 * PIT_HALF, `${(((air + 1) / 60) * 4.4).toFixed(2)} m en l'air`);
  // accroupi au sol, on ne saute pas sur une arête
  P.onBeam = true;
  sim.step({ jump: true });
  assert.equal(P.jy, 0, 'pas de saut sur une arête');
});

test("saut : en courant, on garde son élan en l'air (touches lâchées), chez l'hôte comme chez l'invité ; un mur l'arrête", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 2 });
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  // une direction dégagée sur 6 m, sans trou
  const clear = (sim, P) => {
    for (let a = 0; a < 6.28; a += 0.1) {
      let ok = true;
      for (let d = 0.25; d < 6 && ok; d += 0.25) ok = !sim.isColliding(P.x - Math.sin(a) * d, P.z - Math.cos(a) * d, PLAYER_RADIUS + 0.05, P.floor) && sim.pitUnder(P.x - Math.sin(a) * d, P.z - Math.cos(a) * d, P.floor) < 0;
      if (ok) return a;
    }
    return null;
  };
  for (const [who, sim, P, step] of [
    ['hôte', host, host.player, (i) => host.step(i)],
    ['invité', guest, guest.player, (i) => guest.predict({ yaw: guest.player.yaw, ...i })],
  ]) {
    P.yaw = clear(sim, P);
    assert.ok(P.yaw !== null, `${who} : de la place`);
    for (let i = 0; i < 20; i++) step({ my: 1, run: true });
    const x0 = P.x;
    const z0 = P.z;
    step({ my: 1, run: true, jump: true });
    let n = 1;
    while (P.jy > 0 && n < 60) {
      step({});
      n++;
    }
    const d = Math.hypot(P.x - x0, P.z - z0);
    assert.ok(d > 0.9 * 4.4 * n * DT && d < 2 * PIT_HALF, `${who} : ${d.toFixed(2)} m en ${(n * DT).toFixed(2)} s, touches lâchées`);
  }
  // sur place, puis la marche en l'air : à peine un pas (on n'a pas d'élan)
  const P = host.player;
  const x0 = P.x;
  const z0 = P.z;
  host.step({ jump: true });
  while (P.jy > 0) host.step({ my: 1 });
  assert.ok(Math.hypot(P.x - x0, P.z - z0) < 0.5, "sans élan, on n'avance presque pas en l'air");
  // élancé contre un mur : il arrête l'élan (on ne repart pas de plus belle une fois le mur dépassé)
  P.jy = 0.2;
  P.jvy = 0;
  P.takeoff = false;
  P.avx = 4;
  P.avz = 0;
  host.bumpAir(P, { x: P.x, z: P.z });
  assert.equal(P.avx, 0, 'le mur arrête l\'élan');
});

test("réseau : le caméscope (V) tire sur la pile, et l'on voit qui filme et qui saute", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 2 });
  const b0 = host.players[1].battery;
  for (let i = 0; i < 60; i++) host.step({ jump: i === 0 }, { 2: { remote: true, cam: true } });
  assert.ok(host.players[1].cam, "l'hôte sait que l'invité filme");
  assert.ok(host.players[1].battery < b0, 'le caméscope tire sur la pile');
  host.step({ jump: true }, { 2: { remote: true, cam: true } });
  host.step({}, { 2: { remote: true, cam: true } });
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.ok(guest.players[0].jy > 0, "l'invité voit l'hôte sauter");
  guest.player.cam = false;
  guest.predict({ cam: true });
  assert.ok(guest.player.cam, "l'invité sort son caméscope sans attendre l'hôte");
  guest.applySnapshot(JSON.parse(JSON.stringify({ ...host.snapshot() })));
  assert.ok(guest.player.cam, "l'instantané ne le lui range pas");
});


test("fin d'équipe aux Poolrooms : le toboggan attend les autres BOARD_T secondes, puis se ferme sur les retardataires", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 11, players, localId: 1, level: 2 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 11, players, localId: 2, level: 2 });
  host.players[0].status = 'elevator';
  host.step({}, { 2: { remote: true } });
  assert.ok(host.boardT > BOARD_T - 0.1, 'le compte à rebours démarre');
  assert.ok(host.drainEvents().some((e) => e.type === 'boardCount' && e.start), 'il est annoncé');
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.ok(Math.abs(guest.boardT - host.boardT) < 0.05, "l'invité voit le même compte à rebours");
  // le retardataire arrive à temps : le compte à rebours s'arrête et l'ascenseur part
  const h2 = new BackroomsSim({ difficulty: 'peaceful', seed: 11, players, localId: 1, level: 2 });
  h2.players[0].status = 'elevator';
  run(h2, 10, {}, { 2: { remote: true } });
  h2.players[1].status = 'elevator';
  h2.step({}, { 2: { remote: true } });
  assert.equal(h2.boardT, 0);
  assert.ok(h2.departT > 0, "tout le monde est dedans : l'ascenseur part");
  // personne ne vient : les portes se ferment, l'autre est perdu, l'ascenseur part quand même
  host.monster.x = host.monster.z = -999;
  for (let i = 0; i < Math.ceil((BOARD_T + 0.5) / DT) && host.departT <= 0; i++) host.step({}, { 2: { remote: true } });
  assert.equal(host.players[1].status, 'dead', 'le retardataire est resté dehors');
  const ev = host.drainEvents();
  assert.ok(ev.some((e) => e.type === 'leftBehind' && e.id === 2), 'on le sait');
  assert.ok(ev.some((e) => e.type === 'depart'), "l'ascenseur part avec ceux qui sont dedans");
});


test("poursuite : plus rapide qu'un joueur qui marche, droit sur lui, sans tourner sur place", () => {
  const map = createBackroomsMap(3);
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  // un couloir droit et sombre de 12 cases
  const start = map.walkable.find((c) => {
    for (let i = 0; i < 12; i++) if (sim.blocked(c.x + i, c.z, 0) || sim.brightCell(map, (c.x + i + 0.5) * CELL_SIZE, (c.z + 0.5) * CELL_SIZE)) return false;
    return true;
  });
  assert.ok(start, 'un couloir droit');
  M.dormantT = 0;
  M.floor = 0;
  if (sim.director) sim.director.phase = 'build';
  M.x = (start.x + 0.5) * CELL_SIZE;
  M.z = (start.z + 0.5) * CELL_SIZE + 0.3; // pas pile au milieu de la case
  P.x = M.x + 7;
  P.z = (start.z + 0.5) * CELL_SIZE;
  P.yaw = -Math.PI / 2;
  P.flashlight = false;
  M.mode = 'chase';
  M.unseenT = 0;
  M.path = [];
  M.repathT = 0;
  M.yaw = Math.PI / 2;
  let reversals = 0;
  let last = 0;
  const d0 = Math.hypot(P.x - M.x, P.z - M.z);
  for (let i = 0; i < 60 * 5; i++) {
    const y0 = M.yaw;
    sim.step({ my: 1, yaw: P.yaw });
    const d = Math.atan2(Math.sin(M.yaw - y0), Math.cos(M.yaw - y0));
    if (Math.abs(d) > 0.01) {
      if (last && Math.sign(d) !== Math.sign(last)) reversals++;
      last = d;
    }
  }
  const d1 = Math.hypot(P.x - M.x, P.z - M.z);
  assert.equal(M.mode, 'chase');
  assert.ok(M.speed >= WALK_SPEED * CHASE_MIN - 1e-6, `vitesse ${M.speed.toFixed(2)} m/s`);
  assert.ok(d0 - d1 > 3.5, `elle gagne du terrain sur un joueur qui marche (${d0.toFixed(1)} → ${d1.toFixed(1)} m)`);
  assert.ok(reversals <= 1, `elle ne zigzague pas (${reversals} changements de sens)`);
});


test("cage d'escalier : on bute à DOOR_GAP de la porte cadenassée et de ses murs (plus de vue à travers)", () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 5 });
  const P = sim.player;
  assert.ok(sim.stairsLocked, 'la porte est cadenassée');
  const st = sim.stairs[0];
  const C = CELL_SIZE;
  const W = (u, v) => ({ x: st.ox + st.dx * u + st.px * v, z: st.oz + st.dz * u + st.pz * v });
  const p = W(-1.5, 1.5 * C);
  P.x = p.x;
  P.z = p.z;
  P.floor = 0;
  sim.drainEvents();
  const door = W(0, 1.5 * C);
  P.yaw = Math.atan2(-(door.x - P.x), -(door.z - P.z));
  run(sim, 2, { my: 1, yaw: P.yaw });
  const u = stairLocal(st, P.x, P.z).u;
  assert.ok(u <= -DOOR_GAP + 1e-6, `arrêté à ${(-u).toFixed(2)} m du battant`);
  assert.ok(sim.drainEvents().some((e) => e.type === 'locked'), 'la chaîne cogne');
  // pareil pour les autres murs de la cage, à chaque étage, en arrivant de biais : on glisse le long, sans s'y coller
  const box = (q) => Math.hypot(q.u - Math.max(0, Math.min(3 * C, q.u)), q.v - Math.max(0, Math.min(2 * C, q.v)));
  let tried = 0;
  for (const [fl, u0, v0, tu, tv] of [[0, 1.5 * C, -1.2, 2 * C, 0], [1, 1.5 * C, -1.2, 2 * C, 0], [0, 1.5 * C, 2 * C + 1.2, C, 2 * C], [1, 3 * C + 1.2, C, 3 * C, 0.5 * C]]) {
    const a = W(u0, v0);
    if (sim.isColliding(a.x, a.z, 0.3, fl)) continue;
    tried++;
    P.x = a.x;
    P.z = a.z;
    P.floor = fl;
    const t = W(tu, tv);
    let closest = Infinity;
    for (let i = 0; i < 120; i++) {
      P.yaw = Math.atan2(-(t.x - P.x), -(t.z - P.z));
      sim.step({ my: 1, yaw: P.yaw });
      if (!stairAt(sim.stairs, P.x, P.z)) closest = Math.min(closest, box(stairLocal(st, P.x, P.z)));
    }
    assert.equal(stairAt(sim.stairs, P.x, P.z), null, `étage ${fl} : on n'est pas entré par le mur`);
    assert.ok(closest >= DOOR_GAP - 1e-6, `étage ${fl} : au plus près ${closest.toFixed(2)} m du mur`);
  }
  assert.ok(tried > 0, 'au moins un mur de cage essayé');
});

test("réseau : chez l'invité, les autres et l'entité avancent à vitesse régulière malgré des paquets irréguliers ; un saut reste net", () => {
  const players = [{ id: 1, name: 'Hôte' }, { id: 2, name: 'Invité' }];
  const host = new BackroomsSim({ difficulty: 'normal', seed: 5, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 5, players, localId: 2 });
  const H = host.player;
  const M = host.monster;
  M.away = false;
  let rnd = 12345;
  const rand = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648);
  const x0 = H.x;
  const mx0 = M.x;
  const inbox = [];
  let tick = 0;
  let frames = [];
  const V = 4; // m/s
  for (let f = 0; f < 144 * 4; f++) {
    const now = f / 144;
    // l'hôte : 60 pas par seconde, un instantané tous les 3 pas, qui met de 40 à 90 ms à arriver
    while (tick * DT <= now) {
      host.time = tick * DT;
      H.x = x0 + V * tick * DT;
      H.yaw = 3 * tick * DT; // il tourne la tête de 3 radians par seconde
      M.x = mx0 + V * 1.5 * tick * DT;
      if (tick % 3 === 0) inbox.push({ at: tick * DT + 0.04 + rand() * 0.05, s: JSON.parse(JSON.stringify(host.snapshot())) });
      tick++;
    }
    inbox.sort((a, b) => a.at - b.at);
    while (inbox.length && inbox[0].at <= now) guest.applySnapshot(inbox.shift().s, now);
    guest.interpolate(now);
    const Q = guest.players.find((q) => q.id === 1);
    frames.push({ x: Q.x, yaw: Q.yaw, mx: guest.monster.x });
  }
  frames = frames.slice(144); // une seconde pour s'installer
  for (let i = 1; i < frames.length; i++) {
    const v = (frames[i].x - frames[i - 1].x) * 144;
    const mv = (frames[i].mx - frames[i - 1].mx) * 144;
    const w = (frames[i].yaw - frames[i - 1].yaw) * 144;
    assert.ok(Math.abs(v - V) < V * 0.15, `vitesse affichée régulière (${v.toFixed(2)} m/s au lieu de ${V})`);
    assert.ok(Math.abs(mv - V * 1.5) < V * 1.5 * 0.15, `l'entité aussi (${mv.toFixed(2)} m/s)`);
    assert.ok(Math.abs(w - 3) < 0.45, `le regard tourne sans à-coups (${w.toFixed(2)} rad/s)`);
  }
  // affiché un peu dans le passé, pas trop : moins de 0,2 s de retard sur la position réelle
  const lag = (x0 + V * (tick - 1) * DT - frames[frames.length - 1].x) / V;
  assert.ok(lag > 0 && lag < 0.2, `retard d'affichage ${lag.toFixed(3)} s`);
  // un saut (chute, téléportation) : affiché tel quel dès son instantané, sans glisser
  H.x += 20;
  host.time = tick * DT;
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())), 4.1);
  guest.interpolate(4.1);
  assert.ok(Math.abs(guest.players.find((q) => q.id === 1).x - H.x) < 0.006, 'le saut est net');
});

test("l'échelle ne se perd jamais : mort ou départ, elle tombe là où était son porteur (et l'invité la voit)", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }, { id: 3, name: 'B' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 42, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 42, players, localId: 2 });
  const wire = () => guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  const items = host.fm(0).items;
  const ladder = items.find((o) => o.kind === 'ladder');
  assert.ok(ladder, 'une échelle');
  const B = host.players.find((q) => q.id === 2);
  B.floor = 0;
  B.x = ladder.x;
  B.z = ladder.z;
  host.pickUp(B);
  assert.ok(B.inv.includes('ladder') && ladder.taken, 'B porte l’échelle');
  // B meurt plus loin : l'échelle tombe à ses pieds
  B.x += 1;
  host.killPlayer(B);
  const back = items.find((o) => o.kind === 'ladder' && !o.taken);
  assert.ok(back && Math.hypot(back.x - B.x, back.z - B.z) < 0.6, "l'échelle est par terre, là où il est mort");
  assert.ok(!B.inv.includes('ladder'));
  wire();
  const g = guest.fm(0).items.find((o) => o.kind === 'ladder' && !o.taken);
  assert.ok(g && Math.hypot(g.x - back.x, g.z - back.z) < 0.02, "l'invité la voit au même endroit");
  // C la ramasse… et quitte la partie : elle reste
  const C = host.players.find((q) => q.id === 3);
  C.floor = 0;
  C.x = back.x;
  C.z = back.z;
  host.pickUp(C);
  assert.ok(C.inv.includes('ladder'));
  host.removePlayer(3);
  assert.ok(items.some((o) => o.kind === 'ladder' && !o.taken), "partie du joueur : l'échelle reste au sol");
});

test("Level 1 : les fusibles en poche survivent au changement d'hôte et au départ du porteur", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 1 });
  host.loadLevel(1);
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 8, players, localId: 2 });
  guest.loadLevel(1);
  const G = host.players.find((q) => q.id === 2);
  G.carry = [0, 1];
  for (const id of G.carry) host.map.fuses[id].taken = true;
  host.fuses = 2;
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  const g = guest.players.find((q) => q.id === 2);
  assert.deepEqual(g.carry, [0, 1], "l'invité sait quels fusibles il porte (s'il devient l'hôte, ils ne se perdent pas)");
  // le porteur s'en va : ses fusibles tombent par terre, on peut aller les rechercher
  host.removePlayer(2);
  assert.ok(host.map.fuses[0].taken === false && host.map.fuses[1].taken === false, 'les fusibles sont au sol');
});

test("le toboggan : celui qui attendait dedans s'en va, le compte à rebours s'arrête (personne ne meurt pour lui)", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 3, players, localId: 1 });
  sim.loadLevel(2);
  const G = sim.players.find((q) => q.id === 2);
  G.status = 'elevator';
  sim.checkElevator();
  assert.ok(sim.boardT > 0, 'le compte à rebours part');
  sim.removePlayer(2);
  assert.equal(sim.boardT, 0, 'il est annulé');
  run(sim, 2);
  assert.equal(sim.player.status, 'alive');
});

test("l'ascenseur : celui qui a appuyé s'en va pendant que les portes se ferment ; elles se rouvrent, personne ne meurt", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 3, players, localId: 1 });
  sim.cassettes = 6;
  takeKey(sim);
  sim.startFinale();
  const E = sim.fm(sim.realFloor).elevator;
  const G = sim.players.find((q) => q.id === 2);
  Object.assign(G, { floor: sim.realFloor, x: E.x, z: E.z });
  sim.step({}, { 2: { pick: true } });
  assert.ok(sim.drainEvents().some((e) => e.type === 'liftWait' && e.names.includes('H')), "on lui dit qui est encore dehors");
  sim.step({}, { 2: { pick: true } });
  assert.ok(sim.liftT > 0, 'deuxième appui : on part sans H');
  sim.removePlayer(2);
  run(sim, LIFT_CLOSE_T + 0.2);
  assert.ok(sim.drainEvents().some((e) => e.type === 'liftOpen'), 'personne dedans : les portes se rouvrent');
  assert.equal(sim.player.status, 'alive');
  assert.equal(sim.departT, 0);
});

test("à plusieurs : les néons de tous les niveaux, et ceux qu'on a éteints un instant, sont les mêmes chez l'invité", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 21, players, localId: 1 });
  host.loadLevel(1);
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 21, players, localId: 2 });
  guest.loadLevel(1);
  const l = host.map.lights.find((q) => q.state === 'on');
  host.director.drops.push({ l, t: 3, back: 'on', map: host.map });
  l.state = 'off';
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  const i = host.map.lights.indexOf(l);
  assert.equal(guest.map.lights[i].state, 'off', 'éteint aussi chez l’invité (Level 1)');
  assert.equal(guest.director.drops.length, 1, "l'invité sait qu'il doit revenir (s'il devient l'hôte)");
  // l'invité devient l'hôte : 3 s plus tard, le néon est revenu
  run(guest, 3.2);
  assert.equal(guest.map.lights[i].state, 'on', 'le néon revient');
});

test("à plusieurs : ceux qui sont partis quittent aussi la liste de l'invité (pas de fantôme à l'étage suivant)", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }, { id: 3, name: 'L' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 4, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 4, players, localId: 2 });
  host.removePlayer(3);
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.deepEqual(guest.roster.map((r) => r.id).sort(), [1, 2]);
  guest.loadLevel(1);
  assert.ok(!guest.players.some((q) => q.id === 3), 'pas de fantôme au Level 1');
});

test('Level 0 : on ne part jamais dans une cage d’escalier, et une chute ne finit jamais dans un meuble', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed, players: [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: 'p' + id })), localId: 1 });
    for (const P of sim.players) assert.ok(!stairAt(sim.stairs, P.x, P.z) && !(sim.stairs || []).some((st) => st.cells.some((k) => Math.abs(k.gx - Math.floor(P.x / CELL_SIZE)) <= 1 && Math.abs(k.gz - Math.floor(P.z / CELL_SIZE)) <= 1)), `graine ${seed} : départ hors des cages`);
    if (sim.floors.length < 2) continue;
    const P = sim.player;
    for (let id = 0; id < (sim.fm(0).pits || []).length; id++) {
      P.floor = 0;
      sim.fallThrough(P, id);
      assert.ok(!sim.isColliding(P.x, P.z, 0.37, 1), `graine ${seed}, trou ${id} : on retombe sur ses pieds, pas dans un meuble`);
    }
  }
});

// ------------------------------------------------------------------ Level 1 : quais, alarmes, poste de garde, gaines

// les cases atteignables du départ, rideaux des quais baissés (ou relevés)
const reachL1 = (m, open) => {
  const g = m.grid.slice();
  if (!open) for (const d of m.docks) for (const [gx, gz] of d.cells) g[gz * m.W + gx] = T.WALL;
  return bfs(g, m.W, m.H, m.spawn.gx, m.spawn.gz);
};

test('Level 1 : un mur coupe-feu sépare le départ du monte-charge ; ses quais sont un raccourci, rien ne bouche le grand détour', () => {
  let shorter = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const m = createWarehouseMap(seed * 7 + 13);
    assert.ok(m.docks.length >= 1, `graine ${seed} : au moins un quai`);
    const shut = reachL1(m, false);
    const open = reachL1(m, true);
    const ek = m.exit.gz * m.W + m.exit.gx;
    assert.ok(shut[ek] > 0, `graine ${seed} : le monte-charge s'atteint rideaux baissés (le grand détour)`);
    for (const c of m.walkable) {
      if (m.dockAt(c.x, c.z)) continue;
      assert.ok(shut[c.z * m.W + c.x] >= 0, `graine ${seed} : la case ${c.x},${c.z} reste atteignable rideaux baissés`);
    }
    if (open[ek] < shut[ek]) shorter++;
    // rien de posé sur un quai ni juste devant (caisses, objets, fusibles, alarmes, poste, bouches)
    const near = (x, z) => m.docks.some((d) => Math.hypot(d.x - x, d.z - z) < 2.6);
    for (const o of [...m.props, ...m.items, ...m.fuses, ...m.alarms, ...m.ducts.vents]) assert.ok(!near(o.x, o.z), `graine ${seed} : rien devant un quai`);
    assert.ok(m.post && !near(m.post.x, m.post.z), `graine ${seed} : un poste de garde, à l'écart des quais`);
    assert.ok(m.alarms.length >= 4 && m.cams.length >= 4, `graine ${seed} : des alarmes et des caméras`);
    for (const v of m.ducts.vents) assert.ok(!m.isWall(v.gx, v.gz), `graine ${seed} : une bouche au-dessus d'une allée`);
  }
  assert.ok(shorter >= 50, `les quais raccourcissent le chemin du monte-charge (${shorter} graines sur 60)`);
});

test('Level 1 : le boîtier relève le rideau du quai (lentement), le rebaisse ; il ne retombe pas sur quelqu\'un ; l\'invité le voit', () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 4, players, localId: 1, level: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 4, players, localId: 2, level: 1 });
  const d = sim.map.docks[0];
  const P = sim.player;
  const b = d.btn[0];
  P.x = b.x + b.nx * 0.5;
  P.z = b.z + b.nz * 0.5;
  const G = sim.players.find((q) => q.id === 2);
  const o = d.btn[1];
  G.x = o.x + o.nx * 0.5;
  G.z = o.z + o.nz * 0.5;
  const [gx, gz] = d.cells[0];
  assert.ok(sim.map.isWall(gx, gz) && !hasLineOfSight(sim.map, P.x, P.z, G.x, G.z), 'rideau baissé : il arrête le passage et la vue');
  assert.ok(sim.isColliding(d.x, d.z, PLAYER_RADIUS), 'on ne passe pas au travers');
  assert.ok(!sim.isColliding(P.x, P.z, PLAYER_RADIUS), 'mais on se tient devant, dans la baie');
  sim.step({ pick: true });
  assert.equal(d.dir, 1, 'F au boîtier : il monte');
  run(sim, DOCK_OPEN_T * 0.5);
  assert.ok(d.o > 0.3 && d.o < 0.7 && sim.map.isWall(gx, gz), 'à mi-course, on ne passe pas encore dessous');
  run(sim, DOCK_OPEN_T * 0.55);
  assert.equal(d.o, 1);
  assert.ok(!sim.map.isWall(gx, gz) && !sim.isColliding(d.x, d.z, PLAYER_RADIUS) && hasLineOfSight(sim.map, P.x, P.z, G.x, G.z), 'relevé : on passe, on se voit');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(!guest.map.isWall(gx, gz) && !guest.isColliding(d.x, d.z, PLAYER_RADIUS), "chez l'invité aussi");
  // quelqu'un dessous : il s'arrête au-dessus de lui
  G.x = d.x;
  G.z = d.z;
  sim.step({ pick: true });
  assert.equal(d.dir, -1, 'F encore : il redescend');
  run(sim, DOCK_CLOSE_T * 1.2);
  assert.ok(d.o >= DOCK_PASS, "il ne descend pas sur le coéquipier qui passe dessous");
  G.x = o.x + o.nx * 0.5;
  G.z = o.z + o.nz * 0.5;
  run(sim, DOCK_CLOSE_T);
  assert.equal(d.o, 0, 'le passage libre, il finit de descendre');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(guest.map.isWall(gx, gz) && guest.isColliding(d.x, d.z, PLAYER_RADIUS), "baissé chez l'invité");
  // de l'autre côté, l'invité a son propre boîtier
  sim.step({}, { 2: { pick: true } });
  assert.equal(d.dir, 1, "le boîtier de l'autre côté le relève aussi");
});

test("Level 1 : l'entité bute sur un rideau baissé, cogne, l'arrache et passe ; elle n'attrape personne au travers", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 4, level: 1 });
  const d = sim.map.docks[0];
  const M = sim.monster;
  const P = sim.player;
  M.dormantT = 0;
  // l'entité d'un côté, le joueur de l'autre, collé au rideau ; elle le cherche là
  const ax = d.vert ? 1 : 0;
  const side = (s) => ({ x: d.x + (ax ? s * 1.6 : 0), z: d.z + (ax ? 0 : s * 1.6) });
  Object.assign(M, side(-1.6), { mode: 'search', floor: 0, path: [], repathT: 0, ductCD: 999 });
  const near = side(0.3);
  P.x = near.x;
  P.z = near.z;
  P.crouch = true;
  const bangs = [];
  let crossedShut = false;
  const axis = (q) => (ax ? q.x - d.x : q.z - d.z);
  for (let i = 0; i < Math.round((DOCK_FORCE_T + 6) / DT) && !d.broken; i++) {
    M.mode = 'search';
    M.lastSeenX = P.x;
    M.lastSeenZ = P.z;
    M.lastSeenF = 0;
    const before = axis(M);
    sim.step({ crouch: true });
    for (const e of sim.events.splice(0)) if (e.type === 'dockBang') bangs.push(e);
    if (d.o < DOCK_PASS && Math.sign(before) !== Math.sign(axis(M)) && before !== 0) crossedShut = true;
    assert.ok(d.broken || (!(P.grabT > 0) && P.status === 'alive'), `pas attrapé au travers du rideau (o ${d.o.toFixed(2)}, force ${d.force.toFixed(2)}, elle à ${axis(M).toFixed(2)} m, lui à ${axis(P).toFixed(2)})`);
  }
  assert.ok(!crossedShut, 'elle ne passe pas au travers de la tôle');
  assert.ok(bangs.length >= 3, `elle cogne (${bangs.length} coups)`);
  assert.ok(d.broken && d.o >= DOCK_PASS, 'le rideau a cédé');
  sim.step({ pick: true });
  // (le boîtier ne le redescend plus)
  run(sim, 1);
  assert.ok(d.o >= DOCK_PASS, 'arraché, il reste ouvert');
});

test("Level 1 : l'alarme incendie attire l'entité (même en chasse, de loin), elle frappe la cloche ; chacune ne sert qu'une fois", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 9, players, localId: 1, level: 1 });
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 9, players, localId: 2, level: 1 });
  const a = sim.map.alarms[0];
  const P = sim.player;
  P.x = a.x + a.nx * 0.6;
  P.z = a.z + a.nz * 0.6;
  const G = sim.players.find((q) => q.id === 2);
  const M = sim.monster;
  M.dormantT = 0;
  // l'entité poursuit le coéquipier, à une trentaine de mètres de l'alarme
  const c = sim.map.walkable.find((q) => {
    const x = (q.x + 0.5) * CELL_SIZE;
    const z = (q.z + 0.5) * CELL_SIZE;
    const dd = Math.hypot(x - a.x, z - a.z);
    if (!(dd > 26 && dd < 36) || sim.map.dockAt(q.x, q.z)) return false;
    // (à moins de 45 m de marche de la cloche, quel que soit le plan de l'entrepôt)
    const path = findPath(sim.map, x, z, a.x + a.nx, a.z + a.nz);
    return path && path.length * CELL_SIZE < 45;
  });
  G.x = (c.x + 0.5) * CELL_SIZE;
  G.z = (c.z + 0.5) * CELL_SIZE;
  // (il est à une quinzaine de mètres d'elle : elle ne le tient pas de près)
  for (const [dx, dz] of [[15, 0], [-15, 0], [0, 15], [0, -15], [11, 11], [-11, -11]]) {
    Object.assign(M, { x: G.x + dx, z: G.z + dz, floor: 0, mode: 'chase', target: 2, ductCD: 999 });
    if (!sim.isColliding(M.x, M.z, 0.4) && !sim.map.isWall(Math.floor(M.x / CELL_SIZE), Math.floor(M.z / CELL_SIZE))) break;
  }
  sim.step({ pick: true });
  assert.ok(a.used && a.ringT > ALARM_T - 0.1, 'F au déclencheur : la cloche sonne');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(guest.map.alarms[0].used && guest.map.alarms[0].ringT > 0, "l'invité l'entend sonner");
  run(sim, 0.5);
  assert.equal(M.mode, 'search', 'elle lâche sa proie pour la cloche');
  assert.ok(Math.hypot(M.lastSeenX - a.x, M.lastSeenZ - a.z) < 1.5, 'elle va à la cloche');
  P.x = a.x + a.nx * 12; // (le joueur qui l'a déclenchée s'éloigne)
  P.z = a.z + a.nz * 12;
  if (sim.isColliding(P.x, P.z, 0.4)) {
    P.x = G.x;
    P.z = G.z + 3;
  }
  let smash = false;
  for (let i = 0; i < Math.round((ALARM_T - 1) / DT) && !smash; i++) {
    sim.step({});
    if (sim.events.splice(0).some((e) => e.type === 'alarmSmash')) smash = true;
  }
  assert.ok(smash, 'elle arrive devant et frappe la cloche');
  run(sim, 1);
  assert.equal(a.ringT, 0, 'la cloche se tait');
  P.x = a.x + a.nx * 0.6;
  P.z = a.z + a.nz * 0.6;
  assert.ok(!sim.nearControl(P), 'brisé, le déclencheur ne sert plus');
});

test('Level 1 : le poste de garde — assis, on ne bouge plus, on change de caméra ; ce que montre l\'écran compte comme vu', () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 5, players, localId: 1, level: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 5, players, localId: 2, level: 1 });
  const S = sim.map.post;
  const G = sim.players.find((q) => q.id === 2);
  G.x = S.front.x;
  G.z = S.front.z;
  sim.step({}, { 2: { pick: true } });
  assert.ok(G.desk && S.by === 2, 'F devant le fauteuil : on s\'assoit');
  assert.ok(Math.hypot(G.x - S.seat.x, G.z - S.seat.z) < 0.01);
  const x0 = G.x;
  run(sim, 1, {}, { 2: { my: 1, mx: 1, run: true, camSel: 3 } });
  assert.equal(G.x, x0, 'assis : on ne bouge pas');
  assert.equal(G.camSel, 3, 'la caméra choisie');
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  const g = guest.players.find((q) => q.id === 2);
  assert.ok(g.desk && Math.hypot(g.x - S.seat.x, g.z - S.seat.z) < 0.01, "l'invité est au fauteuil chez lui");
  assert.equal(guest.map.post.by, 2);
  assert.equal(guest.predict({ my: 1 }), 0);
  assert.ok(Math.hypot(g.x - S.seat.x, g.z - S.seat.z) < 0.01, 'il ne bouge pas chez lui non plus');
  // ce que la caméra 3 filme : devant elle, dans l'allée
  const c = sim.map.cams[3];
  const fx = -Math.sin(c.yaw);
  const fz = -Math.cos(c.yaw);
  const spot = { x: c.x + fx * 8, z: c.z + fz * 8 };
  sim.player.x = spot.x - fx * 30; // (le joueur de l'hôte regarde ailleurs, loin)
  sim.player.yaw = c.yaw + Math.PI;
  const watched = sim.inSomeView(0, spot.x, spot.z);
  assert.ok(watched, "ce qu'il y a devant la caméra choisie est à l'écran du gardien");
  run(sim, 0.1, {}, { 2: { camSel: 0 } });
  assert.ok(!sim.onScreen(G, 0, spot.x, spot.z) || sim.map.cams[0] === c, "une autre caméra : plus à l'écran");
  sim.step({}, { 2: { pick: true } });
  assert.ok(!G.desk && S.by === -1 && Math.hypot(G.x - S.front.x, G.z - S.front.z) < 0.01, 'F : on se lève, devant le bureau');
});

test('Level 1 : le poste de garde est une pièce fermée — on y entre par la porte, qui s\'ouvre devant qui arrive ; les cloisons arrêtent, cachent et ne coupent aucune allée', () => {
  for (const seed of [1, 5, 6, 11, 23]) {
    const sim = new BackroomsSim({ difficulty: 'normal', seed, players: [{ id: 1, name: 'H' }], localId: 1, level: 1 });
    const m = sim.map;
    const S = m.post;
    const gd = m.guardDoor;
    assert.ok(S && S.room && gd && m.segs.length >= 3, `graine ${seed} : une pièce, sa porte, ses cloisons`);
    const R = S.room;
    const inside = (x, z) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1;
    assert.ok(inside(S.seat.x, S.seat.z) && inside(S.front.x, S.front.z), 'le fauteuil et le bureau sont dedans');
    // les cloisons arrêtent le joueur ; la baie de la porte le laisse passer
    for (const sg of m.segs) assert.ok(sim.isColliding((sg.x0 + sg.x1) / 2, (sg.z0 + sg.z1) / 2, PLAYER_RADIUS), 'une cloison arrête');
    assert.ok(!sim.isColliding(gd.x, gd.z, PLAYER_RADIUS), 'on passe par la porte');
    // en marchant du dehors vers le fauteuil, on entre par la porte
    const P = sim.player;
    P.x = gd.x + gd.nx * 1.4;
    P.z = gd.z + gd.nz * 1.4;
    sim.step({});
    assert.ok(gd.open, 'devant la porte, elle s\'ouvre');
    for (let i = 0; i < 90; i++) {
      const tx = i < 40 ? gd.x - gd.nx * 0.8 : S.front.x;
      const tz = i < 40 ? gd.z - gd.nz * 0.8 : S.front.z;
      const p = sim.moveWithCollisions(P.x, P.z, Math.sign(tx - P.x) * Math.min(Math.abs(tx - P.x), 0.08), Math.sign(tz - P.z) * Math.min(Math.abs(tz - P.z), 0.08), PLAYER_RADIUS, 0);
      P.x = p.x;
      P.z = p.z;
    }
    assert.ok(inside(P.x, P.z), 'on est entré');
    // personne devant : elle se referme, et cache comme une cloison
    P.x = m.spawn.x;
    P.z = m.spawn.z;
    sim.monster.x = m.monsterSpawn.x;
    sim.monster.z = m.monsterSpawn.z;
    sim.step({});
    assert.ok(!gd.open, 'personne devant : fermée');
    const cx = (R.x0 + R.x1) / 2;
    const cz = (R.z0 + R.z1) / 2;
    assert.ok(!hasLineOfSight(m, cx, cz, gd.x + gd.nx * 2, gd.z + gd.nz * 2), 'porte fermée : on ne voit pas au travers');
    gd.open = true;
    assert.ok(hasLineOfSight(m, gd.x - gd.nx * 0.8, gd.z - gd.nz * 0.8, gd.x + gd.nx * 2, gd.z + gd.nz * 2), 'ouverte : on voit par la baie');
    gd.open = false;
    for (const sg of m.segs) {
      const mx = (sg.x0 + sg.x1) / 2;
      const mz = (sg.z0 + sg.z1) / 2;
      const ox = sg.x0 === sg.x1 ? 1.2 : 0;
      const oz = sg.x0 === sg.x1 ? 0 : 1.2;
      assert.ok(!hasLineOfSight(m, mx - ox, mz - oz, mx + ox, mz + oz), 'une cloison cache');
    }
    // l'entité n'entre que par la porte
    const path = findPath(m, m.monsterSpawn.x, m.monsterSpawn.z, S.seat.x, S.seat.z);
    assert.ok(path && path.length, 'elle trouve le chemin du fauteuil');
    const gin = Math.floor((gd.x - gd.nx * 0.5) / CELL_SIZE) + Math.floor((gd.z - gd.nz * 0.5) / CELL_SIZE) * m.W;
    const gout = Math.floor((gd.x + gd.nx * 0.5) / CELL_SIZE) + Math.floor((gd.z + gd.nz * 0.5) / CELL_SIZE) * m.W;
    let entered = -1;
    path.forEach((q, i) => {
      if (entered < 0 && inside(q.x, q.z)) entered = i;
    });
    assert.ok(entered > 0 && path[entered].gz * m.W + path[entered].gx === gin && path[entered - 1].gz * m.W + path[entered - 1].gx === gout, 'par la porte');
  }
});

test("Level 1 : l'entité passe par les gaines — on l'entend cogner au-dessus, la grille tombe, elle ressort près de sa proie", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 10, level: 1 });
  const m = sim.map;
  const M = sim.monster;
  const P = sim.player;
  M.dormantT = 0;
  // le joueur près d'une bouche, l'entité loin, près d'une autre
  const v0 = m.ducts.vents.find((v) => m.ducts.vents.some((w) => Math.hypot(w.x - v.x, w.z - v.z) > 36 && Math.hypot(w.x - v.x, w.z - v.z) < 44));
  P.x = v0.x + 10;
  P.z = v0.z;
  if (sim.isColliding(P.x, P.z, 0.4)) P.x = v0.x - 10;
  if (sim.isColliding(P.x, P.z, 0.4)) {
    P.x = v0.x;
    P.z = v0.z + 10;
  }
  const far = m.ducts.vents.find((w) => Math.hypot(w.x - P.x, w.z - P.z) > 32 && Math.hypot(w.x - P.x, w.z - P.z) < 45);
  Object.assign(M, { x: far.x, z: far.z + 0.3, floor: 0, mode: 'patrol', ductCD: 0, path: [], repathT: 0 });
  P.yaw = Math.atan2(P.x - M.x, P.z - M.z); // (il lui tourne le dos)
  const seen = { in: 0, bang: 0, out: null };
  let hidden = false;
  for (let i = 0; i < Math.round(60 / DT) && !(seen.out && !M.duct); i++) {
    sim.step({});
    for (const e of sim.events.splice(0)) {
      if (e.type === 'ductIn') seen.in++;
      if (e.type === 'ductBang') seen.bang++;
      if (e.type === 'ductOut') seen.out = e;
    }
    if (M.inDuct) {
      hidden = true;
      const snap = sim.snapshot();
      assert.equal(snap.m[12], 1, "l'invité sait qu'elle est dans la gaine (on ne la dessine pas)");
    }
    if (seen.out && M.duct) assert.equal(M.v, 0, 'elle tombe : rien d\'autre');
  }
  assert.ok(seen.in === 1 && hidden, 'elle entre dans une gaine');
  assert.ok(seen.bang >= 5, `on l'entend cogner (${seen.bang} coups)`);
  assert.ok(seen.out, 'elle ressort par une bouche');
  const v = m.ducts.vents[seen.out.vent];
  const d = Math.hypot(v.x - P.x, v.z - P.z);
  assert.ok(v.open && d > 6.5 && d < 16.5, `près de sa proie (${d.toFixed(1)} m), la grille tombée`);
  assert.equal(M.mode === 'search' || M.mode === 'chase', true, 'puis elle la cherche');
});

// ------------------------------------------------------------------ les failles relevées par l'audit (5.25)
test("cage d'escalier : immobile sur une volée ou sur le palier, on n'est plus à l'abri — elle prend l'escalier et attrape", () => {
  const C = CELL_SIZE;
  for (const seed of [7, 1]) {
    for (const [where, u, v, floor] of [['bas de la 1re volée', 1.8, 0.5, 1], ['palier', 2.5, 1.0, 1], ['seconde volée', 1.0, 1.5, 0]]) {
      const sim = new BackroomsSim({ difficulty: 'normal', seed });
      for (const f of sim.floors) {
        if (f.key) f.key.taken = true;
        f.brightCells = new Uint8Array(f.W * f.H);
      }
      const st = sim.stairs[0];
      const P = sim.player;
      const M = sim.monster;
      P.x = st.ox + st.dx * u * C + st.px * v * C;
      P.z = st.oz + st.dz * u * C + st.pz * v * C;
      P.floor = floor;
      // elle part de l'étage du bas, à une douzaine de mètres, déjà lancée sur lui
      const m = sim.fm(1);
      let best = null;
      for (const c of m.walkable) {
        const x = (c.x + 0.5) * C;
        const z = (c.z + 0.5) * C;
        const d = Math.hypot(x - P.x, z - P.z);
        if (d < 10 || d > 14 || !roamable(sim, 1, x, z) || m.pitAt(c.x, c.z) >= 0) continue;
        if (!best || Math.abs(d - 12) < Math.abs(best.d - 12)) best = { x, z, d };
      }
      assert.ok(best, `graine ${seed} : une case de départ pour elle`);
      M.x = best.x;
      M.z = best.z;
      M.floor = 1;
      sim.placed(M);
      M.dormantT = 0;
      M.away = false;
      M.mode = 'chase';
      M.unseenT = 0;
      M.lastSeenX = P.x;
      M.lastSeenZ = P.z;
      M.lastSeenF = P.floor;
      M.target = P.id;
      M.warpT = 1e9;
      let caught = -1;
      let turned = 0;
      let yaw = M.yaw;
      for (let i = 0; i < 40 / DT && caught < 0; i++) {
        P.sawM = sim.time; // il la regarde venir : elle a le droit de charger
        sim.step({ mx: 0, mz: 0, pitch: 0, yaw: Math.atan2(-(M.x - P.x), -(M.z - P.z)) });
        turned += Math.abs(Math.atan2(Math.sin(M.yaw - yaw), Math.cos(M.yaw - yaw)));
        yaw = M.yaw;
        if (P.grabT > 0 || P.status !== 'alive') caught = sim.time;
      }
      assert.ok(caught >= 0, `graine ${seed}, ${where} : attrapé en moins de 40 s`);
      assert.ok(turned < Math.PI * 8, `graine ${seed}, ${where} : sans tourner sur place (${(turned / (2 * Math.PI)).toFixed(1)} tours)`);
    }
  }
});

test("dos tourné : postée devant quelqu'un qui ne se retourne pas, elle s'efface une fois ; la deuxième, elle crie puis charge", () => {
  const sim = new BackroomsSim({ map, difficulty: 'normal' });
  const P = sim.player;
  const M = sim.monster;
  sim.map.brightCells = new Uint8Array(sim.map.W * sim.map.H);
  P.flashlight = false;
  // une case à 9-12 m de lui, en vue directe, où elle peut se tenir ; il lui tourne le dos
  let spot = null;
  for (const c of sim.map.walkable) {
    const x = (c.x + 0.5) * CELL_SIZE;
    const z = (c.z + 0.5) * CELL_SIZE;
    const d = Math.hypot(x - P.x, z - P.z);
    if (d < 9 || d > 12 || !roamable(sim, 0, x, z) || !hasLineOfSight(sim.map, x, z, P.x, P.z)) continue;
    spot = { x, z };
    break;
  }
  assert.ok(spot, 'une case en vue du joueur');
  P.yaw = Math.atan2(-(spot.x - P.x), -(spot.z - P.z)) + Math.PI;
  const post = (lurk) => {
    M.x = spot.x;
    M.z = spot.z;
    M.floor = 0;
    sim.placed(M);
    M.dormantT = 0;
    M.away = false;
    M.vanish = false;
    M.warpT = 999;
    M.stalkT = 99;
    M.ambushT = 99;
    M.mode = 'watch';
    M.lurk = lurk;
    M.silent = true;
    M.waitT = 0.2;
    P.sawM = -1e9;
    M.chasedAt = -1e9;
    sim.drainEvents();
    for (let i = 0; i < 30 && M.mode === 'watch'; i++) sim.step({ mx: 0, mz: 0, pitch: 0, yaw: P.yaw });
  };
  assert.ok(!sim.shelteredAt(P), "le joueur n'est pas à l'abri");
  post(true);
  assert.equal(M.mode, 'patrol', 'la première fois, elle renonce');
  assert.equal(M.snubs, 1, 'et elle le retient');
  assert.ok(!sim.drainEvents().some((e) => e.type === 'rush'), 'sans un cri');
  // la deuxième fois de suite (même en simple guet, à découvert) : le cri d'abord, sur place, puis la course
  post(false);
  assert.equal(M.mode, 'chase', 'la deuxième fois, elle se lance');
  assert.ok(sim.drainEvents().some((e) => e.type === 'rush' && e.id === P.id), 'son cri le prévient');
  assert.ok(M.windT > 0 && M.speed === 0, 'elle crie sur place avant de courir');
  assert.equal(M.snubs, 0, 'le compte repart de zéro');
  // il la voit entre-temps : le compte repart de zéro aussi
  M.snubs = 1;
  P.sawM = sim.time;
  assert.ok(sim.mayChase(M, P, false));
  assert.equal(M.snubs, 0, "vue, elle n'a plus rien à lui reprocher");
  // à l'abri (recoin calme, zone claire, casier), rien ne compte
  M.mode = 'patrol';
  M.windT = 0;
  M.rushT = 0;
  const cx = Math.floor(P.x / CELL_SIZE);
  const cz = Math.floor(P.z / CELL_SIZE);
  sim.map.brightCells[cz * sim.map.W + cx] = 1;
  assert.ok(sim.shelteredAt(P), 'dans la lumière franche');
  post(true);
  post(true);
  assert.notEqual(M.mode, 'chase', "à l'abri, elle ne charge pas");
  assert.equal(M.snubs || 0, 0);
  sim.map.brightCells = null;
});

test("puits sans fond : l'entité ne marche plus au-dessus, elle les contourne ; le reste de l'étage lui reste ouvert", () => {
  for (const seed of [1, 7, 42, 101]) {
    const sim = new BackroomsSim({ difficulty: 'normal', seed });
    for (let f = 0; f < sim.floors.length; f++) {
      const m = sim.fm(f);
      const N = navOf(sim, f);
      for (const p of m.pits) assert.equal(N.clear(p.x, p.z, 1), 0, `graine ${seed}, étage ${f} : le centre d'un trou lui est fermé`);
    }
    // en bas, les cassettes et le pied des escaliers restent dans la partie de l'étage où elle circule
    const down = sim.fm(1);
    for (const st of sim.stairs) assert.ok(roamable(sim, 1, st.down.x, st.down.z), `graine ${seed} : le pied de l'escalier`);
    let reach = 0;
    for (const c of down.walkable) if (roamable(sim, 1, (c.x + 0.5) * CELL_SIZE, (c.z + 0.5) * CELL_SIZE)) reach++;
    assert.ok(reach > down.walkable.length * 0.8, `graine ${seed} : elle circule presque partout (${reach} cases sur ${down.walkable.length})`);
    // sa proie de l'autre côté d'une rangée de puits : elle fait le tour, sans jamais passer au-dessus du vide
    const deep = down.pits.filter((p) => p.deep);
    const line = deep.filter((p) => p.gz === deep[0].gz).sort((a, b) => a.gx - b.gx);
    const row = line.filter((p, i) => p.gx - line[0].gx === i); // la première rangée d'un seul tenant
    const a = { x: (row[0].gx - 0.5) * CELL_SIZE, z: row[0].z };
    const b = { x: (row[row.length - 1].gx + 1.5) * CELL_SIZE, z: row[0].z };
    assert.ok(roamable(sim, 1, a.x, a.z) && roamable(sim, 1, b.x, b.z), `graine ${seed} : du sol aux deux bouts de la rangée`);
    // (ni zone claire ni recoin calme : rien ne la retient)
    for (const f of sim.floors) {
      f.brightCells = new Uint8Array(f.W * f.H);
      for (const n of f.calm || []) n.wear = 1;
    }
    const P = sim.player;
    const M = sim.monster;
    P.floor = 1;
    P.x = b.x;
    P.z = b.z;
    M.floor = 1;
    M.x = a.x;
    M.z = a.z;
    sim.placed(M);
    M.dormantT = 0;
    M.away = false;
    M.mode = 'chase';
    M.unseenT = 0;
    M.lastSeenX = P.x;
    M.lastSeenZ = P.z;
    M.lastSeenF = 1;
    M.target = P.id;
    M.warpT = 1e9;
    let caught = false;
    for (let i = 0; i < 40 / DT && !caught; i++) {
      P.sawM = sim.time;
      sim.step({ mx: 0, mz: 0, pitch: 0, yaw: Math.atan2(-(M.x - P.x), -(M.z - P.z)) });
      if ((M.floor || 0) === 1) assert.ok(sim.pitUnder(M.x, M.z, 1) < 0, `graine ${seed} : elle marche au-dessus d'un puits`);
      caught = P.grabT > 0 || P.status !== 'alive';
    }
    assert.ok(caught, `graine ${seed} : elle le rejoint en contournant`);
  }
});

// ------------------------------------------------------------------ les bugs relevés par l'audit (5.25)
import { autoRes, RES_MIN, AUTO_MIN } from '../backrooms/view/autores.js';
import { runBlur, RADIAL, TURN_MAX } from '../backrooms/view/runblur.js';
import { KICK, LAG_MAX, STRIDE, camLife, stridePhase } from '../backrooms/view/camlife.js';
import { TICK, isWeak, tickTube, tubeState } from '../backrooms/view/neons.js';
import { ROOMS, bigPart, impulse } from '../backrooms/view/acoustics.js';
import { SYSTEMS, cut, life, setLife } from '../backrooms/view/life.js';
import { PRESETS, LEVELS, PRESET_LEVELS, presetOf, LOOKS, RELIEF, detailTex, gfxKey, litBy } from '../backrooms/view/gfx.js';

test("à plusieurs : chaque action qu'un invité envoie est acceptée par l'hôte, et il en fait quelque chose (le saut était jeté)", () => {
  const src = fs.readFileSync(new URL('../backrooms/app.js', import.meta.url), 'utf8');
  const acts = new Set(JSON.parse(/const GUEST_ACTS = (\[[^\]]*\]);/.exec(src)[1].replace(/'/g, '"')));
  const sent = new Set();
  for (const m of src.matchAll(/send\('host', \{ t: 'a', k: '(\w+)'/g)) sent.add(m[1]);
  // (les actions envoyées en boucle : [['e', act.use], ['d', input.drop], …])
  for (const m of src.matchAll(/for \(const \[k, on\] of \[(.*?)\]\) if \(on\) send\('host', \{ t: 'a', k,/g)) for (const q of m[1].matchAll(/\['(\w+)',/g)) sent.add(q[1]);
  assert.ok(sent.size >= 9 && sent.has('j'), `les envois sont bien relevés (${[...sent].join(' ')})`);
  for (const k of sent) assert.ok(acts.has(k), `l'action « ${k} » est acceptée par l'hôte`);
  const line = src.split('\n').find((l) => l.includes('out[id] = { remote: true'));
  for (const k of acts) assert.ok(line.includes(`a.k === '${k}'`), `l'action « ${k} » arrive jusqu'à la partie`);
});

test("à plusieurs : les portes de la cabine qui se ferment arrivent chez l'invité, et ne se mélangent plus avec les lettres du Level 5", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 3, players, localId: 1 });
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 3, players, localId: 2 });
  host.cassettes = 6;
  takeKey(host);
  host.startFinale();
  const E = host.fm(host.realFloor).elevator;
  for (const P of host.players) Object.assign(P, { floor: host.realFloor, x: E.x, z: E.z });
  host.step({ pick: true });
  assert.ok(host.liftT > 0, 'tout le monde dedans : les portes se ferment');
  const snap = JSON.parse(JSON.stringify(host.snapshot()));
  guest.applySnapshot(snap);
  assert.ok(Math.abs(guest.liftT - host.liftT) < 0.02, `l'invité voit les portes se fermer (${guest.liftT})`);
  // Level 5 : les lettres voyagent sous leur propre clé
  const h5 = new BackroomsSim({ difficulty: 'peaceful', seed: 11, level: HOTEL_LEVEL, players, localId: 1 });
  const g5 = new BackroomsSim({ difficulty: 'peaceful', seed: 11, level: HOTEL_LEVEL, players, localId: 2 });
  assert.ok(h5.map.letters.length > 0, 'il y a des lettres au Level 5');
  h5.map.letters[0].taken = true;
  const s5 = JSON.parse(JSON.stringify(h5.snapshot()));
  assert.equal(typeof s5.lt, 'string');
  assert.equal(typeof s5.lc, 'number');
  g5.applySnapshot(s5);
  assert.equal(g5.liftT, 0, "pas de portes qui se ferment à cause d'une lettre ramassée");
  assert.ok(g5.map.letters[0].taken, "la lettre ramassée l'est aussi chez l'invité");
});

test("Level 1 : celui qui s'en va assis au poste de garde rend le fauteuil", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 5, players, localId: 1, level: 1 });
  const S = sim.map.post;
  const G = sim.players.find((q) => q.id === 2);
  G.x = S.front.x;
  G.z = S.front.z;
  sim.step({}, { 2: { pick: true } });
  assert.ok(G.desk && S.by === 2, 'il est assis');
  sim.removePlayer(2);
  assert.equal(S.by, -1, 'le fauteuil est libre');
  const P = sim.player;
  P.x = S.front.x;
  P.z = S.front.z;
  sim.step({ pick: true });
  assert.ok(P.desk && S.by === 1, "quelqu'un d'autre peut s'y asseoir");
});

test("d'un niveau à l'autre : le vacarme de l'étage d'avant ne suit pas l'équipe", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 5 });
  sim.din = 0.9;
  sim.dinLv = 3;
  sim.loadLevel(1);
  assert.equal(sim.din, 0);
  assert.equal(sim.dinLv, 0);
});

test("la cabine : l'entité n'attrape qu'à travers la baie ouverte — ni à travers la tôle, ni derrière les portes closes", () => {
  const setup = () => {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 3 });
    sim.cassettes = 6;
    takeKey(sim);
    sim.startFinale();
    sim.huntT = 1e9;
    const P = sim.player;
    const M = sim.monster;
    const E = sim.fm(sim.realFloor).elevator;
    const fx = E.x - E.dx * (CELL_SIZE / 2);
    const fz = E.z - E.dz * (CELL_SIZE / 2);
    // un point dans le repère de la façade : lz le long de l'entrée (négatif : dehors), off en travers
    const at = (lz, off) => ({ x: fx + E.dx * lz + E.dz * off, z: fz + E.dz * lz - E.dx * off });
    const put = (pl, pm) => {
      Object.assign(P, { floor: sim.realFloor, ...pl });
      Object.assign(M, { floor: sim.realFloor, ...pm, mode: 'chase', dormantT: 0, away: false, unseenT: 0, target: P.id, lastSeenX: pl.x, lastSeenZ: pl.z, lastSeenF: sim.realFloor, warpT: 1e9, path: [], v: 0, speed: 0 });
      sim.placed(M);
      P.sawM = sim.time;
    };
    return { sim, P, M, E, at, put };
  };
  const inside = LIFT_FACE + PLAYER_RADIUS + 0.05;
  {
    // à travers la tôle : lui contre la façade, dedans, elle dehors, à côté de la baie (à un mètre l'un de l'autre)
    const { sim, P, M, at, put } = setup();
    put(at(inside, 0.85), at(-0.42, 0.85));
    assert.ok(sim.inCabin(P), 'il est dans la cabine');
    assert.ok(Math.hypot(M.x - P.x, M.z - P.z) < 1.1, 'à portée de bras');
    assert.ok(sim.liftBetween(sim.realFloor, M.x, M.z, P.x, P.z), 'la tôle les sépare');
    sim.step({});
    assert.ok(!(P.grabT > 0) && P.status === 'alive', 'pas de prise à travers la façade');
  }
  {
    // par la baie grande ouverte : là, elle l'attrape
    const { sim, P, M, at, put } = setup();
    put(at(inside, 0), at(-0.42, 0));
    assert.ok(!sim.liftBetween(sim.realFloor, M.x, M.z, P.x, P.z), 'rien entre eux');
    sim.step({});
    assert.ok(P.grabT > 0 && M.mode === 'grab', 'la baie ouverte ne protège pas');
  }
  {
    // les portes presque jointes (le bouton vient d'être pressé) : elle ne passe plus le bras
    const { sim, P, M, at, put } = setup();
    put(at(inside, 0), at(-0.42, 0));
    sim.liftT = LIFT_CLOSE_T - LIFT_SHUT_T + 0.2; // il reste 7 cm d'ouverture de chaque côté
    assert.ok(sim.liftBetween(sim.realFloor, M.x, M.z, P.x, P.z), 'les vantaux les séparent');
    sim.step({});
    assert.ok(!(P.grabT > 0) && P.status === 'alive', 'pas de prise derrière les portes');
  }
  {
    // dans la cabine d'arrivée du Level 1, portes encore fermées
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 5, level: 1 });
    const A = sim.map.arrival;
    assert.ok(A, "la cabine d'arrivée");
    sim.arriveT = 2;
    assert.ok(sim.liftBetween(0, A.x, A.z, A.x - A.dx * CELL_SIZE, A.z - A.dz * CELL_SIZE), "fermée : rien ne passe");
    sim.arriveT = 0;
    assert.ok(!sim.liftBetween(0, A.x, A.z, A.x - A.dx * CELL_SIZE, A.z - A.dz * CELL_SIZE), 'ouverte : la baie est libre');
  }
});

test("la cabine : tenu à travers la baie quand les portes se ferment, on est arraché à elle et on part ; si elle est dedans, les portes se rouvrent", () => {
  const players = [{ id: 1, name: 'H' }, { id: 2, name: 'G' }];
  const setup = (mLz, mOff = 0) => {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 3, players, localId: 1 });
    sim.cassettes = 6;
    takeKey(sim);
    sim.startFinale();
    sim.huntT = 1e9;
    const P = sim.player;
    const G = sim.players.find((q) => q.id === 2);
    const M = sim.monster;
    const E = sim.fm(sim.realFloor).elevator;
    const fx = E.x - E.dx * (CELL_SIZE / 2);
    const fz = E.z - E.dz * (CELL_SIZE / 2);
    const at = (lz, off) => ({ x: fx + E.dx * lz + E.dz * off, z: fz + E.dz * lz - E.dx * off });
    const pl = at(LIFT_FACE + PLAYER_RADIUS + 0.05, 0);
    Object.assign(P, { floor: sim.realFloor, ...pl });
    Object.assign(G, { floor: sim.realFloor, ...at(2.1, 0.9), flashlight: false }); // le coéquipier, au fond de la cabine
    Object.assign(M, { floor: sim.realFloor, ...at(mLz, mOff), mode: 'chase', dormantT: 0, away: false, unseenT: 0, target: P.id, lastSeenX: pl.x, lastSeenZ: pl.z, lastSeenF: sim.realFloor, warpT: 1e9, path: [], v: 0, speed: 0 });
    sim.placed(M);
    P.sawM = sim.time;
    sim.step({});
    assert.ok(P.grabT > 0 && M.mode === 'grab', 'elle le tient');
    sim.drainEvents();
    return { sim, P, G, M };
  };
  {
    const { sim, P, G, M } = setup(-0.42);
    // son coéquipier, au fond de la cabine, presse le bouton (tout le monde est dedans)
    sim.step({}, { 2: { pick: true } });
    assert.ok(sim.liftT > 0, 'les portes se ferment');
    run(sim, LIFT_CLOSE_T + 0.1, {}, { 2: {} });
    const ev = sim.drainEvents();
    assert.ok(ev.some((e) => e.type === 'release' && e.id === 1 && e.doors), 'les portes lui font lâcher prise');
    assert.ok(!ev.some((e) => e.type === 'leftBehind'), 'personne ne reste dehors');
    assert.equal(P.status, 'elevator', 'il part avec la cabine');
    assert.equal(G.status, 'elevator');
    assert.equal(M.mode, 'stun', 'elle recule, sonnée');
    assert.equal(M.grabbing, null);
  }
  {
    // elle est entrée dans la cabine avec lui : on ne part pas avec elle
    const { sim, P, G } = setup(LIFT_FACE + PLAYER_RADIUS + 0.85, -0.3);
    sim.liftT = 0.05;
    for (let i = 0; i < 6; i++) sim.step({}, { 2: {} });
    const ev = sim.drainEvents();
    assert.ok(ev.some((e) => e.type === 'liftOpen'), 'les portes se rouvrent');
    assert.ok(!ev.some((e) => e.type === 'board' || e.type === 'leftBehind'), 'personne ne part, personne ne meurt');
    assert.equal(P.status, 'alive');
    assert.equal(G.status, 'alive');
    assert.equal(sim.departT, 0);
  }
});

test("définition automatique : à 60 Hz, elle remonte après un passage chargé ; elle ne descend pas sous le plancher, ne fait pas le yoyo, et garde son budget quand le caméscope est levé", () => {
  const F = 1000 / 60;
  // une machine qui tient `hold` lignes à 60 Hz : au-delà, une image sur deux arrive un balayage en retard
  const play = (res, sec, top, cost, t0) => {
    let t = t0;
    let n = 0;
    let out = 0;
    while (t < t0 + sec) {
      const ms = cost(out || res.lines, n++);
      t += ms / 1000;
      out = res.step(ms, t, top);
    }
    return { t, out };
  };
  const steady = (hold) => (lines, n) => (lines > hold && n % 2 ? F * 2 : F);
  {
    const res = autoRes();
    // un passage chargé : 40 ms par image pendant 3 s, à n'importe quelle définition
    let r = play(res, 3, 1080, () => 40, 0);
    const low = r.out;
    assert.ok(low < 700, `elle a baissé (${low})`);
    assert.ok(low >= RES_MIN, 'jamais sous le plancher');
    // puis la machine tient tout à 16,7 ms : avec l'ancien seuil (15 ms), elle ne remontait jamais
    r = play(res, 40, 1080, () => F, r.t);
    assert.equal(r.out, 1080, `revenue à la pleine définition (${r.out})`);
  }
  {
    const res = autoRes();
    let r = play(res, 4, 1080, () => 60, 0);
    assert.equal(r.out, RES_MIN, 'au plancher, pas plus bas');
    // la machine ne tient que 800 lignes : elle s'en approche et s'y tient, sans yoyo
    r = play(res, 60, 1080, steady(800), r.t);
    assert.ok(r.out >= 700 && r.out <= 800, `au plus près de ce qu'elle tient (${r.out})`);
    let changes = 0;
    let last = r.out;
    let t = r.t;
    let n = 0;
    while (t < r.t + 120) {
      const ms = steady(800)(last, n++);
      t += ms / 1000;
      const out = res.step(ms, t, 1080);
      if (out !== last) changes++;
      last = out;
    }
    assert.ok(changes <= 8, `pas de yoyo : ${changes} changements en 2 minutes`);
  }
  {
    // le caméscope (une image plus petite) ne mange pas le budget : rangé, on retrouve la définition d'avant
    const res = autoRes();
    let r = play(res, 5, 1080, () => F, 0);
    assert.equal(r.out, 1080);
    r = play(res, 20, 480, () => F, r.t);
    assert.equal(r.out, 480, 'bornée par la vue');
    r = play(res, 0.05, 1080, () => F, r.t);
    assert.equal(r.out, 1080, 'la pleine définition revient tout de suite');
  }
  {
    // un écran à 120 Hz : « à l'aise » se mesure à sa cadence, pas à 60 Hz
    const res = autoRes();
    let r = play(res, 4, 1080, () => 40, 0);
    r = play(res, 40, 1080, () => 1000 / 120, r.t);
    assert.equal(r.out, 1080);
    assert.ok(res.screen < 10, `la cadence de l'écran est reconnue (${res.screen.toFixed(1)} ms)`);
  }
});

test("le code : aucune méthode définie deux fois dans une même classe (la seconde écrasait la première en silence)", () => {
  const root = new URL('../backrooms/', import.meta.url);
  for (const dir of ['engine/', 'view/', '']) {
    for (const f of fs.readdirSync(new URL(dir, root))) {
      if (!f.endsWith('.js')) continue;
      const seen = new Map();
      let cls = '';
      for (const l of fs.readFileSync(new URL(dir + f, root), 'utf8').split('\n')) {
        const c = /^(?:export )?class (\w+)/.exec(l);
        if (c) cls = c[1];
        const m = cls && /^  ((?:static |async |get |set )*)([A-Za-z_$][\w$]*)\([^)]*\) \{$/.exec(l);
        if (!m) continue;
        const key = `${cls}.${/get |set /.test(m[1]) ? m[1].trim() + ' ' : ''}${m[2]}`;
        assert.ok(!seen.has(key), `${dir}${f} : ${key} est défini deux fois`);
        seen.set(key, true);
      }
    }
  }
});

test("Level 1 : l'arrivée est calme — elle reste au loin, pas de coupure avant deux minutes", () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 6, level: 1 });
  assert.ok(sim.monster.dormantT >= L1_CALM - 0.1, 'elle ne chasse pas encore');
  assert.ok(sim.nextBlackout >= L1_FIRST_BLACKOUT[0], 'la première coupure attend');
});

test("Level 1 : le calme de l'arrivée vaut aussi pour l'imposteur — déguisé, il reste au loin, se tait et n'approche qu'ensuite", () => {
  const was = BackroomsSim.DISGUISE;
  BackroomsSim.DISGUISE = true;
  try {
    for (const seed of [2, 6, 11]) {
      const sim = new BackroomsSim({ difficulty: 'normal', seed, level: 1 });
      const M = sim.monster;
      const P = sim.player;
      assert.ok(M.mimic != null, `déguisé dès le départ (graine ${seed})`);
      const d0 = Math.hypot(M.x - P.x, M.z - P.z);
      let calls = 0;
      let closest = Infinity;
      for (let i = 0; i < Math.round((L1_CALM - 1) / DT); i++) {
        sim.step({});
        closest = Math.min(closest, Math.hypot(M.x - P.x, M.z - P.z));
        for (const ev of sim.drainEvents()) if (ev.type === 'mimicCall' || ev.type === 'unmask' || ev.type === 'dockBang') calls++;
      }
      assert.equal(calls, 0, `ni appel, ni rideau forcé, ni démasquage pendant le calme (graine ${seed})`);
      assert.ok(closest >= Math.min(d0, CALM_KEEP) - 1, `il reste au loin : ${closest.toFixed(1)} m au plus près, parti de ${d0.toFixed(1)} m (graine ${seed})`);
      // le calme passé, il vient
      const d1 = Math.hypot(M.x - P.x, M.z - P.z);
      let best = d1; // (à vol d'oiseau : un mur à contourner l'éloigne d'abord)
      for (let i = 0; i < Math.round(45 / DT) && M.mimic != null; i++) {
        sim.step({});
        best = Math.min(best, Math.hypot(M.x - P.x, M.z - P.z));
      }
      assert.ok(M.mimic == null || best < d1 - 5, `ensuite il approche : ${d1.toFixed(1)} → ${best.toFixed(1)} m (graine ${seed})`);
    }
    // … et il s'écarte de qui vient vers lui
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 6, level: 1 });
    const M = sim.monster;
    const P = sim.player;
    const cell = sim.map.walkable.map((c) => ({ x: (c.x + 0.5) * CELL_SIZE, z: (c.z + 0.5) * CELL_SIZE }))
      .filter((q) => !sim.isColliding(q.x, q.z, 0.38, 0) && Math.hypot(q.x - M.x, q.z - M.z) > 10 && Math.hypot(q.x - M.x, q.z - M.z) < 16)[0];
    assert.ok(cell, 'une case à une quinzaine de mètres de lui');
    sim.arriveT = 0;
    P.x = cell.x;
    P.z = cell.z;
    const near = Math.hypot(M.x - P.x, M.z - P.z);
    for (let i = 0; i < Math.round(15 / DT); i++) sim.step({});
    assert.ok(M.mimic != null, 'il ne se démasque pas');
    assert.ok(Math.hypot(M.x - P.x, M.z - P.z) > near + 5, `il s'éloigne : ${near.toFixed(1)} → ${Math.hypot(M.x - P.x, M.z - P.z).toFixed(1)} m`);
  } finally {
    BackroomsSim.DISGUISE = was;
  }
});

test("Level 5 : l'arrivée est calme — l'entité ne repère personne pendant la première demi-minute", () => {
  for (const seed of [1, 3, 4, 9]) {
    const sim = new BackroomsSim({ difficulty: 'normal', seed, level: HOTEL_LEVEL });
    assert.ok(sim.monster.dormantT >= ARRIVAL_CALM - 0.1, 'elle ne chasse pas encore');
    const input = { mx: 0, my: 1, yaw: 0, pitch: 0 };
    for (let i = 0; i < Math.round((ARRIVAL_CALM - 2) / DT); i++) {
      if (i % 90 === 0) input.yaw += 1.3; // on tourne en rond dans le couloir, debout, sans se cacher
      sim.step(input);
      assert.notEqual(sim.monster.mode, 'chase', `pas de traque à ${sim.time.toFixed(1)} s (graine ${seed})`);
      assert.equal(sim.player.status, 'alive', `en vie à ${sim.time.toFixed(1)} s (graine ${seed})`);
    }
  }
  assert.ok(new BackroomsSim({ difficulty: 'hard', seed: 1, level: HOTEL_LEVEL }).monster.dormantT < ARRIVAL_CALM, 'plus court en difficile');
});

test("Level 1 à plusieurs : la porte du poste de garde arrive par l'instantané (un invité arrivé en route la voit comme l'hôte)", () => {
  const players = [{ id: 0, name: 'A' }, { id: 1, name: 'B' }];
  const host = new BackroomsSim({ difficulty: 'peaceful', seed: 6, level: 1, players: players.map((p) => ({ ...p })), localId: 0 });
  const gd = host.map.guardDoor;
  assert.ok(gd, 'un poste de garde, avec sa porte');
  const P = host.player;
  host.arriveT = 0;
  P.x = gd.x;
  P.z = gd.z;
  for (let i = 0; i < 30; i++) host.step({});
  assert.equal(gd.open, true, "ouverte devant l'hôte");
  // l'invité n'a reçu aucun événement : il vient d'arriver
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 6, level: 1, players: players.map((p) => ({ ...p })), localId: 1 });
  assert.equal(guest.map.guardDoor.open, false);
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.equal(guest.map.guardDoor.open, true, "ouverte chez l'invité");
  host.players[0].x = host.map.spawn.x;
  host.players[0].z = host.map.spawn.z;
  for (let i = 0; i < 120; i++) host.step({});
  if (!gd.open) {
    guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
    assert.equal(guest.map.guardDoor.open, false, "refermée chez l'invité");
  }
});

test('Level 1 : coupures variées — jamais deux fois de suite le même genre ; le délestage éteint un tiers après l\'autre', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 3, level: 1 });
  const kinds = [];
  for (let i = 0; i < 12; i++) {
    sim.blackout = 0;
    sim.cut = null;
    sim.restoreLights();
    sim.startCut();
    kinds.push(sim.lastCut);
  }
  assert.equal(kinds[0], 'full', 'la première est un vrai noir');
  for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
  assert.ok(new Set(kinds).size >= 3, `plusieurs genres : ${kinds.join(', ')}`);
  // un délestage, du début à la fin
  sim.cut = null;
  sim.blackout = 0;
  sim.restoreLights();
  sim.lastCut = 'full';
  let n = 0;
  while (sim.lastCut !== 'sector' && n++ < 50) {
    sim.cut = null;
    sim.blackout = 0;
    sim.restoreLights();
    sim.lastCut = 'brown';
    sim.startCut();
  }
  assert.equal(sim.cut.kind, 'sector');
  const on0 = sim.map.lights.filter((l) => l.s0 !== 'off').length;
  // (sans les néons que le metteur en scène éteint un instant de lui-même : ils reviennent à leur heure)
  const off = () => sim.map.lights.filter((l) => l.s0 !== 'off' && l.state === 'off' && !(sim.director ? sim.director.drops : []).some((d) => d.l === l)).length;
  const a = off();
  assert.ok(a > on0 * 0.15 && a < on0 * 0.6, `un tiers de l'entrepôt dans le noir (${a} néons sur ${on0})`);
  assert.equal(sim.blackout, 0, 'ailleurs, le courant tient (le caméscope capte)');
  const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 3, level: 1, players: [{ id: 'g', name: 'G' }], localId: 'g' });
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.equal(guest.cut && guest.cut.kind, 'sector', "l'invité sait qu'un délestage est en cours");
  assert.equal(guest.map.lights.filter((l) => l.s0 !== 'off' && l.state === 'off').length, a, 'et voit les mêmes néons éteints');
  run(sim, SECTOR_STEP + 0.1);
  assert.ok(off() > 0 && off() !== a, 'le tiers suivant');
  run(sim, SECTOR_STEP * 2);
  assert.equal(sim.cut, null);
  assert.equal(off(), 0, 'tout revient comme avant');
});

test('Level 1 : disjoncteurs généraux — à deux, deux postes tenus ensemble ; seul, ils tiennent le temps de courir', () => {
  const two = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 9, players: two, localId: 1, level: 1 });
  assert.equal(sim.relayNeed, 2);
  const need = sim.relaysNeeded();
  assert.equal(need.length, 2);
  assert.ok(need[0].desk, 'la console du poste de garde en est un');
  assert.ok(Math.hypot(need[0].x - need[1].x, need[0].z - need[1].z) > 20, 'les postes sont loin l\'un de l\'autre');
  const [A, B] = sim.players;
  const box = need[1];
  B.x = box.x + box.nx * 0.9;
  B.z = box.z + box.nz * 0.9;
  stepAs(sim, B, { pick: true });
  assert.ok(Math.abs(box.on - RELAY_SYNC) < 0.1, 'à deux, une armoire ne tient que quelques secondes');
  run(sim, RELAY_SYNC + 0.2);
  assert.equal(box.on, 0, 'seule, elle retombe');
  assert.ok(sim.drainEvents().some((e) => e.type === 'relayOff'));
  // A s'assoit au poste : la console s'arme, et tient tant qu'il reste assis
  const S = sim.map.post;
  A.x = S.front.x;
  A.z = S.front.z;
  sim.step({ pick: true });
  assert.ok(A.desk);
  run(sim, RELAY_ARM + 0.2);
  assert.ok(need[0].on > 0, 'la console tient');
  stepAs(sim, B, { pick: true });
  assert.equal(sim.mains, true, 'les deux en même temps : le courant arrive au panneau');
  // à trois, trois postes
  const three = [...two, { id: 3, name: 'C' }];
  const s3 = new BackroomsSim({ difficulty: 'peaceful', seed: 9, players: three, localId: 1, level: 1 });
  assert.equal(s3.relayNeed, Math.min(3, s3.map.relays.length));
  // seul : bien plus longtemps (de quoi courir d'un poste à l'autre)
  const s1 = new BackroomsSim({ difficulty: 'peaceful', seed: 9, level: 1 });
  assert.ok(s1.relayLatch() > 20, `seul, une armoire tient ${s1.relayLatch().toFixed(0)} s`);
  // à deux, si l'un meurt, la tâche s'adapte
  B.status = 'dead';
  assert.ok(sim.relayLatch() > 20);
});

test('Level 1 : le courant revenu, le monte-charge descend (plus longtemps à plusieurs) ; les rideaux retombent, elle traque', () => {
  const four = [1, 2, 3, 4].map((id) => ({ id, name: 'P' + id }));
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 2, players: four, localId: 1, level: 1 });
  const d = sim.map.docks[0];
  d.o = 1;
  sim.delivered = FUSES;
  sim.mains = true;
  sim.players[0].x = sim.map.exit.x;
  sim.players[0].z = sim.map.exit.z;
  run(sim, PANEL_T + 0.2);
  assert.equal(sim.panelHands(), 3, 'à quatre, trois paires de mains au panneau');
  assert.ok(sim.powered === false && sim.panel < 0.3, 'seul au panneau, ça avance à peine');
  for (const Q of sim.players.slice(1, 3)) {
    Q.x = sim.map.exit.x;
    Q.z = sim.map.exit.z;
  }
  run(sim, PANEL_T + 0.2);
  assert.equal(sim.powered, true);
  assert.ok(sim.liftCallT > LIFT_CALL_T + 10, `à quatre, ${sim.liftCallT.toFixed(0)} s d'attente`);
  assert.equal(sim.open, false);
  assert.ok(sim.hunt, 'la traque');
  assert.equal(sim.monster.dormantT, 0);
  assert.ok(d.dir < 0 || d.o < 1, 'la surtension fait retomber les rideaux');
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 2, players: four, localId: 2, level: 1 });
  guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())));
  assert.ok(Math.abs(guest.liftCallT - sim.liftCallT) < 0.05, "l'invité voit le monte-charge descendre");
  assert.equal(guest.open, false);
  sim.liftCallT = 0.01;
  sim.step();
  assert.equal(sim.open, true);
  assert.ok(sim.drainEvents().some((e) => e.type === 'liftArrive'));
});

test("Level 1 : le plan de l'entrepôt change avec la graine (travées, chambres froides, grande halle, allées serrées) ; tout reste atteignable", () => {
  const plans = new Set();
  for (let sd = 1; sd <= 12; sd++) {
    const m = createWarehouseMap(sd * 7 + 13);
    plans.add(m.plan);
    const d = bfs(m.grid, m.W, m.H, m.spawn.gx, m.spawn.gz);
    const reach = (o) => d[o.gz * m.W + o.gx] >= 0;
    assert.ok(reach(m.exit), `graine ${sd} (${m.plan}) : le monte-charge`);
    for (const f of m.fuses) assert.ok(reach(f), `graine ${sd} (${m.plan}) : un fusible`);
    for (const r of m.relays) if (!r.desk) assert.ok(d[r.gz * m.W + r.gx] >= 0, `graine ${sd} (${m.plan}) : une armoire`);
    assert.ok(m.relays.length >= 2, `graine ${sd} : au moins deux postes de disjoncteurs`);
  }
  assert.equal(plans.size, 4, [...plans].join(', '));
});

test('à plusieurs : départs vraiment séparés (hors de vue les uns des autres), pression et réserves selon le nombre', () => {
  const six = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: 'P' + id }));
  for (const sd of [3, 14, 42]) {
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: sd, players: six, localId: 1 });
    const ps = sim.players;
    for (const p of ps) {
      for (const q of ps) {
        if (p === q) continue;
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 9, `graine ${sd} : ${p.name} et ${q.name} pas côte à côte`);
        assert.ok(!hasLineOfSight(sim.map, p.x, p.z, q.x, q.z), `graine ${sd} : ${p.name} ne voit pas ${q.name} au départ`);
      }
    }
  }
  // la pression : seulement à partir du Level 1, et plus forte à plusieurs
  const crowd = (n, level) => new BackroomsSim({ difficulty: 'peaceful', seed: 4, level, players: six.slice(0, n), localId: 1 }).crowd;
  assert.equal(crowd(4, 0), 0, 'le Level 0 ne change pas');
  assert.equal(crowd(1, 1), 0);
  assert.ok(crowd(2, 1) > 0 && crowd(2, 1) < crowd(4, 1));
  assert.equal(crowd(6, 1), 1);
  // les réserves (piles, eau d'amande) : un peu plus à six qu'à quatre
  const kept = (n) => new BackroomsSim({ difficulty: 'peaceful', seed: 4, level: 1, players: six.slice(0, n), localId: 1 }).map.items.filter((it) => !it.taken).length;
  assert.ok(kept(6) > kept(4), `${kept(6)} objets à six, ${kept(4)} à quatre`);
});

import { iceServers, mulawEncode, mulawDecode, down8k, toB64, fromB64 } from '../backrooms/view/voice.js';
test('voix : serveurs ICE réglables, et la voix par le relais (8 kHz, loi µ) reste fidèle et légère', () => {
  // un TURN ajouté dans l'adresse passe devant les STUN publics ; un réglage illisible est ignoré
  const turn = [{ urls: 'turn:turn.example.com:3478', username: 'u', credential: 'p' }];
  const a = iceServers('?ice=' + encodeURIComponent(JSON.stringify(turn)));
  assert.equal(a[0].urls, 'turn:turn.example.com:3478');
  assert.ok(a.some((s) => String(s.urls).startsWith('stun:')));
  const store = { getItem: (k) => (k === 'backrooms.ice' ? JSON.stringify(turn) : null) };
  assert.equal(iceServers('', store)[0].urls, 'turn:turn.example.com:3478');
  assert.ok(iceServers('?ice=pas-du-json').every((s) => String(s.urls).startsWith('stun:')));
  // 100 ms de voix à 48 kHz : 800 octets à 8 kHz, moins de 1,1 ko en base64 (10 paquets par seconde quand on parle)
  const x = new Float32Array(4800).map((_, i) => 0.5 * Math.sin((2 * Math.PI * 300 * i) / 48000));
  const d = down8k(x, 48000);
  assert.equal(d.length, 800);
  const b64 = toB64(mulawEncode(d));
  assert.ok(b64.length < 1100, `${b64.length} caractères`);
  const y = mulawDecode(fromB64(b64));
  let err = 0;
  for (let i = 0; i < d.length; i++) err = Math.max(err, Math.abs(d[i] - y[i]));
  assert.ok(err < 0.02, `erreur ${err}`);
  // le silence reste le silence (pas de souffle ajouté)
  assert.ok(mulawDecode(mulawEncode(new Float32Array(10))).every((v) => Math.abs(v) < 1e-3));
});

test('Level 1 : le monte-charge qui descend dit d’où il vient (son de la gaine)', () => {
  const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 3, level: 1, players: [{ id: 1, name: 'A' }], localId: 1 });
  const evs = [];
  const emit = sim.emit.bind(sim);
  sim.emit = (e) => (evs.push(e), emit(e));
  sim.startLiftCall();
  const ev = evs.find((e) => e.type === 'liftCall');
  assert.ok(ev && ev.t >= 40 && Number.isFinite(ev.x) && Number.isFinite(ev.z));
  assert.equal(ev.x, sim.map.exit.x);
});

// --------------------------------------------------------------------------- Level 1 : salles de sécurité, imposteur
const L1_SAFE = await import('../backrooms/engine/level1.js');
const SIMX = await import('../backrooms/engine/sim.js');

// met le joueur P au milieu de la salle S (contre le levier), porte fermée ou non
function intoSafe(sim, P, S, shut) {
  P.x = S.lever.x;
  P.z = S.lever.z;
  P.floor = 0;
  if (shut) {
    const c = sim.nearControl(P);
    assert.ok(c && c.kind === 'safe' && c.obj === S, 'le levier du verrou est à portée, dedans');
    sim.useControl(P, c);
    assert.ok(S.shut, 'la porte est verrouillée');
  }
}

test('Level 1 : les salles de sécurité — assez mais pas trop (selon la taille de l\'entrepôt), une porte blindée qu\'on verrouille de l\'intérieur, qui arrête tout', () => {
  for (const seed of [1, 4, 6, 11, 23]) {
    const sim = new BackroomsSim({ difficulty: 'normal', seed, players: [{ id: 1, name: 'H' }], localId: 1, level: 1 });
    sim.arriveT = 0;
    const m = sim.map;
    assert.ok(m.safes.length >= 2 && m.safes.length <= 4, `graine ${seed} : ${m.safes.length} salles`);
    for (const S of m.safes) {
      for (const T2 of m.safes) if (T2 !== S) assert.ok(Math.hypot(S.x - T2.x, S.z - T2.z) > 16, 'loin les unes des autres');
      assert.ok(Math.hypot(S.x - m.spawn.x, S.z - m.spawn.z) > 10, 'pas au départ');
      assert.ok(L1_SAFE.inSafe(S, S.cx, S.cz) && m.safeAt(S.cx, S.cz) === S, 'son milieu est dedans');
      assert.ok(!(m.hides || []).some((h) => L1_SAFE.inSafe(S, h.x, h.z)), 'pas de casier dedans');
      // ouverte : on passe, on voit, l'entité trouve son chemin par la porte
      assert.ok(!sim.isColliding(S.x, S.z, PLAYER_RADIUS), 'ouverte : on passe');
      const out = sim.safeFront(S, 2);
      assert.ok(hasLineOfSight(m, S.cx, S.cz, S.x + S.nx * 1.5, S.z + S.nz * 1.5), 'ouverte : on voit par la baie');
      assert.ok((findPath(m, m.monsterSpawn.x, m.monsterSpawn.z, S.cx, S.cz) || []).length, 'ouverte : elle sait y entrer');
      // dehors, pas de levier
      const P = sim.player;
      P.x = out.x;
      P.z = out.z;
      const c0 = sim.nearControl(P);
      assert.ok(!c0 || c0.kind !== 'safe', 'le verrou ne se manie que de l\'intérieur');
      // fermée : elle arrête le joueur, la vue et les chemins de l'entité
      intoSafe(sim, P, S, true);
      assert.ok(sim.isColliding(S.x, S.z, PLAYER_RADIUS), 'fermée : on ne passe plus');
      assert.ok(!hasLineOfSight(m, S.cx, S.cz, S.x + S.nx * 1.5, S.z + S.nz * 1.5), 'fermée : on ne voit plus au travers');
      const path = findPath(m, m.monsterSpawn.x, m.monsterSpawn.z, S.cx, S.cz);
      assert.ok(!path || !path.length || !L1_SAFE.inSafe(S, path[path.length - 1].x, path[path.length - 1].z), 'fermée : aucun chemin n\'y entre');
      assert.ok(sim.lockedIn(P) === S, 'enfermé');
      // on rouvre ; personne dedans : une porte fermée se rouvre d'elle-même
      sim.useControl(P, sim.nearControl(P));
      assert.ok(!S.shut, 'rouverte');
      sim.useControl(P, sim.nearControl(P));
      P.x = m.spawn.x;
      P.z = m.spawn.z;
      sim.updateSafes();
      assert.ok(!S.shut, 'personne dedans : elle se rouvre');
    }
    // elle ne se ferme pas avec l'entité dans la baie
    const S = m.safes[0];
    const P = sim.player;
    intoSafe(sim, P, S, false);
    sim.monster.x = S.x;
    sim.monster.z = S.z;
    sim.useControl(P, sim.nearControl(P));
    assert.ok(!S.shut, 'l\'entité dans la baie : la porte bute');
    // l'invité reçoit l'état des portes
    sim.monster.x = m.monsterSpawn.x;
    sim.monster.z = m.monsterSpawn.z;
    sim.useControl(P, sim.nearControl(P));
    const guest = new BackroomsSim({ difficulty: 'normal', seed, players: [{ id: 1, name: 'H' }], localId: 1, level: 1 });
    guest.applySnapshot(sim.snapshot(), 0);
    assert.ok(guest.map.safes[0].shut && !guest.map.safes.slice(1).some((q) => q.shut), 'l\'instantané porte les portes');
  }
});

test('Level 1 : enfermé dans une salle de sécurité, l\'entité frappe à la porte 8 à 12 s, hurle de rage et va rôder à plus de 45 m', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 6, players: [{ id: 1, name: 'H' }], localId: 1, level: 1 });
  sim.arriveT = 0;
  const m = sim.map;
  const P = sim.player;
  const M = sim.monster;
  M.dormantT = 0;
  const S = m.safes[0];
  intoSafe(sim, P, S, true);
  const F = sim.safeFront(S, 3);
  Object.assign(M, { x: F.x, z: F.z, mode: 'chase', unseenT: 0, lastSeenX: P.x, lastSeenZ: P.z, lastSeenF: 0, path: [], repathT: 0 });
  const seen = { bang: 0, rage: 0, t0: -1, t1: -1 };
  for (let i = 0; i < 60 * 25 && !seen.rage; i++) {
    sim.step({});
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'safeBang') {
        seen.bang++;
        if (seen.t0 < 0) seen.t0 = sim.time;
      }
      if (ev.type === 'frustrated') {
        seen.rage++;
        seen.t1 = sim.time;
      }
    }
    assert.equal(P.status, 'alive', 'à l\'abri derrière la porte');
    assert.ok(S.shut, 'la porte tient');
  }
  assert.ok(seen.bang >= 8, `elle frappe (${seen.bang} coups)`);
  const dur = seen.t1 - seen.t0;
  assert.ok(seen.rage === 1 && dur > 7.5 && dur < 12.6, `puis elle renonce (${dur.toFixed(1)} s de coups)`);
  assert.ok(M.mode === 'flee' && M.watch && Math.hypot(M.watch.x - S.x, M.watch.z - S.z) >= 45, 'et part loin de la salle');
  // elle s'éloigne vraiment : le danger retombe pour celui qui est dedans
  const d0 = Math.hypot(M.x - S.x, M.z - S.z);
  for (let i = 0; i < 60 * 8; i++) sim.step({});
  assert.ok(Math.hypot(M.x - S.x, M.z - S.z) > d0 + 8, 'ses pas s\'éloignent');
});

test('Level 1 : l\'imposteur — après une victime, l\'entité prend son apparence et sa voix, marche comme un joueur, et ne se démasque que de près (pas dans la lampe)', () => {
  const players = [{ id: 0, name: 'A' }, { id: 1, name: 'B' }];
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players, localId: 0, level: 1 });
  sim.arriveT = 0;
  const m = sim.map;
  const [A, B] = sim.players;
  const M = sim.monster;
  M.dormantT = 0;
  // B tombe entre ses griffes (deuxième prise : mortelle)
  B.grabs = 1;
  const c = m.walkable.find((q) => Math.hypot((q.x + 0.5) * CELL_SIZE - m.spawn.x, (q.z + 0.5) * CELL_SIZE - m.spawn.z) > 30 && !m.safeAt((q.x + 0.5) * CELL_SIZE, (q.z + 0.5) * CELL_SIZE));
  B.x = (c.x + 0.5) * CELL_SIZE;
  B.z = (c.z + 0.5) * CELL_SIZE;
  Object.assign(M, { x: B.x + 0.3, z: B.z, mode: 'chase', unseenT: 0, path: [] });
  A.x = m.spawn.x;
  A.z = m.spawn.z;
  let evs = [];
  for (let i = 0; i < 30 && B.status === 'alive'; i++) {
    sim.step({});
    evs.push(...sim.drainEvents());
  }
  assert.equal(B.status, 'dead', 'B est tué');
  const dead = evs.find((e) => e.type === 'dead');
  assert.ok(dead && dead.quiet, 'sa mort reste secrète pour les vivants');
  assert.ok(evs.some((e) => e.type === 'mimic' && e.id === 1), 'elle prend son apparence');
  assert.equal(M.mimic, 1);
  // l'invité le sait aussi (le corps de B, à la place de l'entité)
  const guest = new BackroomsSim({ difficulty: 'normal', seed: 11, players, localId: 1, level: 1 });
  guest.applySnapshot(sim.snapshot(), 0);
  assert.equal(guest.monster.mimic, 1, 'l\'instantané porte l\'apparence volée');
  // elle vient vers A en marchant (pas plus vite qu'un joueur), sans bourdonnement, et l'appelle
  const calls = [];
  let vmax = 0;
  const d0 = Math.hypot(M.x - A.x, M.z - A.z);
  for (let i = 0; i < 60 * 20 && M.mimic != null; i++) {
    sim.step({});
    vmax = Math.max(vmax, M.v || 0);
    assert.equal(A.danger, 0, 'rien ne trahit qu\'elle approche');
    for (const e of sim.drainEvents()) if (e.type === 'mimicCall') calls.push(e);
  }
  assert.ok(vmax <= SIMX.WALK_SPEED + 0.05, `elle marche comme un joueur (${vmax.toFixed(2)} m/s)`);
  assert.ok(Math.hypot(M.x - A.x, M.z - A.z) < d0 - 10 || M.mimic == null, 'elle se rapproche de A');
  assert.ok(calls.length >= 1 && calls.every((e) => e.id === 1 && e.to === 0), `elle l'appelle avec la voix de B (${calls.length} appels)`);
  // tout près : elle se démasque et fonce sur A
  if (M.mimic != null) {
    M.x = A.x + 1.6;
    M.z = A.z;
    if (sim.isColliding(M.x, M.z, 0.3)) M.x = A.x - 1.6;
    sim.step({});
  }
  const un = sim.drainEvents().find((e) => e.type === 'unmask');
  assert.ok(M.mimic == null && M.mode === 'chase' && M.target === 0, 'démasquée, elle charge');
  assert.ok(un ? un.id === 1 : true, 'démasquage annoncé');
  // une autre fois : la lampe de A a beau la tenir dans son faisceau, elle ne se démasque que de près
  sim.startMimic(M, B);
  const away = m.walkable.map((q) => ({ x: (q.x + 0.5) * CELL_SIZE, z: (q.z + 0.5) * CELL_SIZE })).find((q) => {
    const d = Math.hypot(q.x - A.x, q.z - A.z);
    return d > 6 && d < 10 && hasLineOfSight(m, A.x, A.z, q.x, q.z);
  });
  Object.assign(M, { x: away.x, z: away.z, path: [], hesT: 99, restT: 99, away0: { x: away.x, z: away.z } }); // (elle reste là)
  A.flashlight = true;
  A.battery = 100;
  let why = null;
  for (let i = 0; i < 60 * 3 && !why; i++) {
    A.yaw = Math.atan2(-(M.x - A.x), -(M.z - A.z)); // (le regard va vers -sin, -cos)
    sim.step({});
    for (const e of sim.drainEvents()) if (e.type === 'unmask') why = e.why;
  }
  assert.ok(!why && M.mimic === 1, 'dans la lampe, de loin, elle garde son déguisement');
});

test("Level 1 : devant le casier de sa proie, l'imposteur attend, appelle, puis renonce et s'éloigne (il ne campe plus là sans fin)", () => {
  BackroomsSim.DISGUISE = true;
  try {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players: [{ id: 0, name: 'A' }], localId: 0, level: 1 });
    sim.arriveT = 0;
    const M = sim.monster;
    const A = sim.players[0];
    assert.ok(M.mimic != null, 'déguisée');
    const h = sim.map.hides.find((q) => !sim.map.safeAt(q.x, q.z));
    M.dormantT = 0;
    sim.enterHide(A, h);
    M.sawHide = -1;
    Object.assign(M, { x: h.x + h.dx * 1.2, z: h.z + h.dz * 1.2, path: [], repathT: 0 });
    let gone = false;
    for (let i = 0; i < 60 * (SIMX.KNOCK_T[1] + 2) && !gone; i++) {
      sim.step({});
      gone = M.restT > 0;
    }
    assert.ok(gone && M.mimic != null && A.status === 'alive', 'il renonce sans se démasquer, le joueur est toujours en vie');
    for (let i = 0; i < 60 * 12; i++) sim.step({});
    assert.ok(Math.hypot(M.x - A.x, M.z - A.z) > 8, `il s'est éloigné du casier (${Math.hypot(M.x - A.x, M.z - A.z).toFixed(1)} m)`);
  } finally {
    BackroomsSim.DISGUISE = false;
  }
});

test("Level 1 : pendant le répit qui suit une poursuite, l'imposteur ne revient pas — il s'écarte et se tait", () => {
  BackroomsSim.DISGUISE = true;
  try {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players: [{ id: 0, name: 'A' }], localId: 0, level: 1 });
    sim.arriveT = 0;
    const M = sim.monster;
    const A = sim.players[0];
    const m = sim.map;
    M.dormantT = 0;
    const near = m.walkable.map((q) => ({ x: (q.x + 0.5) * CELL_SIZE, z: (q.z + 0.5) * CELL_SIZE })).find((q) => { const d = Math.hypot(q.x - A.x, q.z - A.z); return d > 10 && d < 15 && !m.safeAt(q.x, q.z); });
    Object.assign(M, { x: near.x, z: near.z, path: [], repathT: 0 });
    Object.assign(sim.director, { phase: 'relax', relaxT: 60 });
    // (son chemin de repli peut d'abord longer le joueur : on vérifie où il va, pas sa distance à mi-parcours)
    const x0 = M.x;
    const z0 = M.z;
    let calls = 0;
    for (let i = 0; i < 60 * 6; i++) {
      sim.step({});
      calls += sim.drainEvents().filter((e) => e.type === 'mimicCall').length;
    }
    const to = M.calmTo;
    assert.ok(!calls, "il n'appelle pas");
    assert.ok(to && Math.hypot(to.x - A.x, to.z - A.z) > 25 && Math.hypot(M.x - x0, M.z - z0) > 3, 'il part vers un endroit loin du joueur');
  } finally {
    BackroomsSim.DISGUISE = false;
  }
});

test("Level 1 : l'imposteur se fige une seconde quand on siffle près de lui, pas quand on siffle de loin", () => {
  BackroomsSim.DISGUISE = true;
  try {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players: [{ id: 0, name: 'A' }], localId: 0, level: 1 });
    sim.arriveT = 0;
    const M = sim.monster;
    const A = sim.players[0];
    const m = sim.map;
    const cells = m.walkable.map((q) => ({ x: (q.x + 0.5) * CELL_SIZE, z: (q.z + 0.5) * CELL_SIZE })).filter((q) => !m.safeAt(q.x, q.z));
    const walked = (dMin, dMax) => {
      const q = cells.find((c) => { const d = Math.hypot(c.x - A.x, c.z - A.z); return d > dMin && d < dMax; });
      Object.assign(M, { x: q.x, z: q.z, path: [], repathT: 0, dormantT: 0, hesT: 20, restT: 0 });
      Object.assign(sim.director, { phase: 'build' });
      for (let i = 0; i < 60 * 2; i++) sim.step({}); // il est en marche
      sim.step({ whistle: true });
      A.whistleCd = 0;
      const x0 = M.x;
      const z0 = M.z;
      for (let i = 0; i < 60; i++) sim.step({});
      return Math.hypot(M.x - x0, M.z - z0);
    };
    const near = walked(9, 13);
    assert.ok(M.mimic != null && near < 0.4, `sifflé de près, il se fige (${near.toFixed(2)} m en une seconde)`);
    const far = walked(SIMX.WHISTLE_FREEZE_R + 8, SIMX.WHISTLE_FREEZE_R + 16);
    assert.ok(far > 1, `sifflé de loin, il continue (${far.toFixed(2)} m en une seconde)`);
  } finally {
    BackroomsSim.DISGUISE = false;
  }
});

import { voicedSpan, pickUtterance, senseOf, ticOf } from '../backrooms/view/voice.js';
import { linesFor, sayable, LINES } from '../backrooms/view/clone.js';
import { cleanText } from '../backrooms/view/hear.js';
test('voix volée : répliques, sens des phrases, tics, prénoms et phrases de circonstance', () => {
  const bank = [
    { n: 1, d: 0.7, l: 0.5, r: 0, f: 0, x: 'Ouais ouais.' },
    { n: 2, d: 2.5, l: 0.5, r: 0, f: 1.2, x: 'Cours, le monstre est là !' },
    { n: 3, d: 1.5, l: 0.6, r: 0, f: 0, x: "Viens voir, j'ai trouvé un truc." },
    { n: 4, d: 3.0, l: 0.4, r: 0, f: 0, x: 'Je sais pas trop, on verra bien.' },
    { n: 5, d: 1.2, l: 0.5, r: 0, f: 0, x: "Ouvre, c'est moi." },
  ];
  for (let seed = 0; seed < 30; seed++) {
    assert.equal(pickUtterance(bank, 'call', seed * 4).n, 3, 'pour appeler : la phrase qui appelle');
    assert.equal(pickUtterance(bank, 'door', seed * 4).n, 5, 'devant une porte : celle qui demande d\'ouvrir');
    assert.notEqual(pickUtterance(bank, 'chat', seed).n, 2, 'jamais la phrase qui la trahirait');
    assert.ok([1, 5].includes(pickUtterance(bank, 'reply', seed).n), 'une réplique est courte');
  }
  assert.equal(pickUtterance(bank, 'reply', 0).n, 1, 'et de préférence un « ouais »');
  assert.equal(pickUtterance([bank[1]], 'chat', 0), null, 'que des phrases qui la trahiraient : elle se tait');
  assert.equal(pickUtterance([bank[3]], 'reply', 0), null, 'pas de phrase courte : pas de réplique');
  assert.ok(senseOf('It is here, run!', 'chat') < 0 && senseOf('come over here', 'call') > 0 && senseOf('', 'call') === 0);
  assert.equal(ticOf(['Wesh viens', 'wesh t\'es où', 'bah wesh alors', 'bah non']), 'wesh');
  assert.equal(ticOf(['wesh', 'bah', 'bon']), '', 'dit moins de trois fois : pas un tic');
  // les phrases à fabriquer : un prénom par coéquipier qui se prononce, le tic devant les appels
  assert.ok(sayable('Lucas') && sayable('ÉLODIE') && !sayable('xX_Dark_Xx') && !sayable('Jo') && !sayable('Player 2'));
  const ls = linesFor('fr', [{ id: 2, name: 'LUCAS' }, { id: 3, name: 'xX_Dark_Xx' }], 'wesh');
  assert.ok(ls.some((l) => l.to === 2 && l.text === 'Lucas, viens voir !' && l.kind === 'call'), 'le prénom, écrit comme un prénom');
  assert.ok(!ls.some((l) => l.to === 3) && !ls.some((l) => l.text.includes('{n}')), 'un pseudo imprononçable n\'est pas dit');
  assert.ok(ls.some((l) => l.text === 'Wesh, hé, viens voir !') && ls.some((l) => l.text === 'Ouais.' && l.kind === 'reply'), 'le tic devant un appel, pas devant une réplique');
  assert.equal(new Set(ls.map((l) => l.i)).size, ls.length, 'une clé par phrase');
  for (const lang of ['fr', 'en']) for (const ctx of ['dark', 'lift', 'last', 'fuse']) assert.ok(LINES[lang].some((l) => l[2] === ctx), `une phrase pour « ${ctx} » (${lang})`);
  assert.equal(LINES.fr.length, LINES.en.length);
  assert.equal(cleanText("  Sous-titres réalisés par la communauté d'Amara.org "), '');
  assert.equal(cleanText(' Viens  voir ! '), 'Viens voir !');
  assert.equal(cleanText('...'), '');
});

test("Level 1 : l'imposteur répond quand on lui parle, et sait ce qui se passe (coupure, fusibles)", () => {
  BackroomsSim.DISGUISE = true;
  try {
    const players = [{ id: 0, name: 'A' }, { id: 1, name: 'B' }];
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players, localId: 0, level: 1 });
    sim.arriveT = 0;
    const m = sim.map;
    const M = sim.monster;
    const [A, B] = sim.players;
    M.dormantT = 0;
    Object.assign(sim.director, { phase: 'build', relaxT: 0 });
    const cells = m.walkable.map((q) => ({ x: (q.x + 0.5) * CELL_SIZE, z: (q.z + 0.5) * CELL_SIZE })).filter((q) => !m.safeAt(q.x, q.z) && !sim.isColliding(q.x, q.z, 0.4));
    const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const b0 = cells.find((q) => cells.some((r) => D(q, r) > 60));
    const a0 = cells.find((q) => D(q, b0) > 60);
    const spot = cells.find((q) => D(q, b0) > 5 && D(q, b0) < 9);
    Object.assign(B, b0); Object.assign(A, a0);
    M.mimic = A.id;
    sim.fuses = 2;
    const calls = [];
    const run = (n, voice) => {
      for (let i = 0; i < n && M.mimic != null; i++) {
        Object.assign(M, { x: spot.x, z: spot.z, mode: 'mimic', hesT: 99, restT: 0, coverT: 99, callT: Math.max(M.callT, 30) });
        sim.step({}, { 1: { remote: true, voice, mx: 0, my: 0, yaw: 0, pitch: 0 } });
        Object.assign(B, b0); Object.assign(A, a0);
        calls.push(...sim.drainEvents().filter((e) => e.type === 'mimicCall'));
      }
    };
    run(60, 0); // personne ne parle : pas de réplique
    assert.equal(calls.length, 0);
    run(60, 0.8); // B lui parle une seconde…
    assert.equal(calls.length, 0, 'elle ne coupe pas la parole');
    run(100, 0); // … puis se tait : elle répond
    assert.ok(calls.length === 1 && calls[0].kind === 'reply' && !calls[0].radio && calls[0].id === A.id && calls[0].to === B.id, `une réplique, de vive voix (${JSON.stringify(calls.map((c) => c.kind))})`);
    assert.equal(calls[0].ctx, 'last', 'il manque un fusible : elle le sait');
    run(60, 0.8); run(100, 0);
    assert.equal(calls.length, 1, 'pas deux répliques coup sur coup');
  } finally {
    BackroomsSim.DISGUISE = false;
  }
});


test('voix volée : la phrase est taillée du premier mot au silence, et tous choisissent la même', () => {
  // une fenêtre : la fin d'une phrase d'avant, un silence, la phrase (1,4 s, avec une courte pause), un silence
  const sr = 48000;
  const w = new Float32Array(sr * 4);
  const tone = (a, b, amp) => { for (let i = Math.round(a * sr); i < Math.round(b * sr); i++) w[i] = Math.sin(i * 0.05) * amp; };
  tone(0, 0.3, 0.2);
  tone(1.0, 1.6, 0.25);
  tone(1.85, 2.4, 0.2);
  for (let i = 0; i < w.length; i++) w[i] += (Math.random() - 0.5) * 0.002; // le souffle
  const span = voicedSpan(w, sr, 1.4);
  assert.ok(span && Math.abs(span[0] / sr - 0.94) < 0.05 && Math.abs(span[1] / sr - 2.53) < 0.06, `la phrase entière, avec sa marge (${span && span.map((x) => (x / sr).toFixed(2))})`);
  assert.equal(voicedSpan(new Float32Array(sr), sr, 1), null, 'du silence : rien');
  // le choix : pour bavarder, une phrase qui a fait réagir ; pour appeler, courte et dite fort ; au talkie, dite au talkie
  const bank = [
    { n: 1, d: 0.8, l: 0.9, r: 0, f: 0 },
    { n: 2, d: 2.5, l: 0.5, r: 0, f: 1.2 },
    { n: 3, d: 1.5, l: 0.6, r: 1, f: 0 },
    { n: 4, d: 3.5, l: 0.4, r: 0, f: 0 },
    { n: 5, d: 1.8, l: 0.5, r: 0, f: 0.9 },
    { n: 6, d: 3.8, l: 0.95, r: 0, f: 0 },
  ];
  for (let seed = 0; seed < 40; seed++) {
    assert.ok([2, 5, 4, 6].includes(pickUtterance(bank, 'chat', seed).n) && pickUtterance(bank, 'chat', seed * 4).n === 5, 'bavarder : la plus récente qui a fait réagir passe devant');
    assert.ok(pickUtterance(bank, 'call', seed * 4).n === 1, 'appeler : la courte dite fort');
    assert.ok(pickUtterance(bank, 'radio', seed * 4).n === 3, 'au talkie : celle dite au talkie');
    assert.equal(pickUtterance(bank, 'chat', seed).n, pickUtterance(bank.slice(), 'chat', seed).n, 'même tirage, même phrase');
  }
  assert.notEqual(pickUtterance(bank, 'call', 0, [1]).n, 1, 'pas deux fois de suite la même');
  assert.equal(pickUtterance([], 'chat', 3), null);
});

test("Level 1 : la voix volée ne trahit pas l'imposteur — il prend l'apparence d'un joueur loin de sa proie, se tait si celui qu'il imite est à portée d'oreille, bavarde de près", () => {
  BackroomsSim.DISGUISE = true;
  try {
    const players = [{ id: 0, name: 'A' }, { id: 1, name: 'B' }, { id: 2, name: 'C' }];
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players, localId: 0, level: 1 });
    sim.arriveT = 0;
    const m = sim.map;
    const M = sim.monster;
    const [A, B, C] = sim.players;
    M.dormantT = 0;
    Object.assign(sim.director, { phase: 'build', relaxT: 0 });
    const cells = m.walkable.map((q) => ({ x: (q.x + 0.5) * CELL_SIZE, z: (q.z + 0.5) * CELL_SIZE })).filter((q) => !m.safeAt(q.x, q.z) && !sim.isColliding(q.x, q.z, 0.4));
    const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const put = (Q, q) => { Q.x = q.x; Q.z = q.z; };
    // B et C côte à côte, A très loin : devant B, la seule apparence qui tient est celle de A
    const b0 = cells.find((q) => cells.some((r) => D(q, r) > 60));
    const c0 = cells.find((q) => D(q, b0) > 3 && D(q, b0) < 7);
    const a0 = cells.find((q) => D(q, b0) > 60);
    put(B, b0); put(C, c0); put(A, a0);
    for (let i = 0; i < 30; i++) {
      const V = sim.bestFace(M, B);
      assert.ok(V.ok && V.who === A, 'celle du joueur loin de la proie');
    }
    // elle imite C, à côté de B : à portée de voix de B, elle se tait ; hors de vue, elle change pour A
    const spot = cells.find((q) => D(q, b0) > 12 && D(q, b0) < 18 && D(q, c0) > 10 && !hasLineOfSight(m, q.x, q.z, b0.x, b0.z) && !hasLineOfSight(m, q.x, q.z, c0.x, c0.z)) || cells.find((q) => D(q, b0) > 12 && D(q, b0) < 18);
    M.mimic = C.id;
    Object.assign(M, { x: spot.x, z: spot.z, mode: 'mimic', callT: 0.1, hesT: 99, restT: 0, coverT: 99, path: [], repathT: 0, silent: true });
    let calls = [];
    for (let i = 0; i < 60 * 3 && M.mimic != null; i++) {
      Object.assign(M, { x: spot.x, z: spot.z });
      sim.step({});
      calls.push(...sim.drainEvents().filter((e) => e.type === 'mimicCall'));
    }
    assert.equal(calls.length, 0, 'la voix de C, alors que C est à côté de B : elle se tait');
    assert.ok(!sim.mimicCover(M, B) && sim.mimicCover({ mimic: A.id }, B), 'C la trahirait, A non');
    // avec la voix de A (loin, seul, muet) : elle parle ; jamais quand A est au talkie
    M.mimic = A.id;
    M.callT = 0.1;
    calls = [];
    for (let i = 0; i < 60 * 12 && M.mimic != null && !calls.length; i++) {
      Object.assign(M, { x: spot.x, z: spot.z });
      sim.step({});
      calls.push(...sim.drainEvents().filter((e) => e.type === 'mimicCall'));
    }
    assert.ok(calls.length && calls[0].id === A.id && ['call', 'chat', 'radio'].includes(calls[0].kind) && Number.isInteger(calls[0].seed), `elle parle avec la voix de A (${calls[0] && calls[0].kind})`);
    // tout près de B, en vue : elle bavarde
    const close = cells.filter((q) => D(q, b0) > 5 && D(q, b0) < 9 && hasLineOfSight(m, q.x, q.z, b0.x, b0.z)).sort((p, q) => D(q, c0) - D(p, c0))[0];
    if (close) {
      M.callT = 0.05;
      calls = [];
      for (let i = 0; i < 20 && !calls.length && M.mimic != null; i++) {
        Object.assign(M, { x: close.x, z: close.z });
        sim.step({});
        calls.push(...sim.drainEvents().filter((e) => e.type === 'mimicCall'));
      }
      assert.ok(calls.length && calls[0].kind === 'chat' && !calls[0].radio, 'près d\'un joueur, de vive voix : une phrase ordinaire');
    }
    // au talkie : pas si A a quelqu'un près de lui (on le verrait se taire)
    const farM = cells.find((q) => D(q, b0) > 40 && D(q, a0) > 40 && D(q, c0) > 40);
    put(C, cells.find((q) => D(q, a0) > 3 && D(q, a0) < 8));
    M.mimic = A.id;
    M.callT = 0.1;
    calls = [];
    for (let i = 0; i < 60 * 3 && M.mimic != null; i++) {
      Object.assign(M, { x: farM.x, z: farM.z, coverT: 99 });
      sim.step({});
      calls.push(...sim.drainEvents().filter((e) => e.type === 'mimicCall'));
    }
    assert.equal(calls.length, 0, 'A a C près de lui : pas de fausse voix de A au talkie');
    // la préférence va à quelqu'un qu'on a entendu parler
    put(C, cells.find((q) => D(q, b0) > 60 && D(q, a0) > 20));
    sim.voiceBank = { [C.id]: 6 };
    let nC = 0;
    for (let i = 0; i < 40; i++) if (sim.bestFace(M, B).who === C) nC++;
    assert.ok(nC >= 30, `celui dont on a des phrases est préféré (${nC}/40)`);
  } finally {
    BackroomsSim.DISGUISE = false;
  }
});

test("Poolrooms : des poissons dans l'eau profonde ; trop de bruit au bord et l'un d'eux saute sur le joueur, qui s'en défait en tapant les flèches dans l'ordre", () => {
  BackroomsSim.FISH = true;
  const rnd = Math.random;
  try {
    for (const sd of [5, 9, 12]) {
      const m = new BackroomsSim({ difficulty: 'peaceful', seed: sd, level: 2 }).map;
      assert.ok(m.fish.length >= 2, `graine ${sd} : des poissons (${m.fish.length})`);
      for (const f of m.fish) assert.ok(m.depthAt(f.x, f.z) >= 0.7, `graine ${sd} : un poisson en eau profonde`);
    }
    const players = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
    const sim = new BackroomsSim({ difficulty: 'peaceful', seed: 11, players, localId: 1, level: 2 });
    sim.arriveT = 0;
    const P = sim.player;
    const f = sim.map.fish[0];
    Math.random = () => 0; // (le poisson saute dès qu'il le peut)
    // sans bruit, au bord : rien
    P.x = f.x + 2;
    P.z = f.z;
    for (let i = 0; i < 60 * 5; i++) sim.step({});
    assert.ok(!P.fishQ, "immobile et silencieux, le poisson reste dans l'eau");
    // au bord, du bruit : il saute
    sim.makeNoise(P, 1, 3);
    sim.drainEvents();
    for (let i = 0; i < 10 && !P.fishQ; i++) sim.step({});
    assert.ok(/^[0-3]{4}$/.test(P.fishQ), `le poisson a sauté, quatre flèches à taper (${P.fishQ})`);
    assert.ok(sim.drainEvents().some((e) => e.type === 'fishOn' && e.id === 1));
    // on ne bouge plus, et ça fait du vacarme
    const x0 = P.x;
    sim.step({ my: 1, run: true });
    assert.ok(P.x === x0 && P.noise === SIMX.NOISE.run, 'tenu par le poisson : immobile, et bruyant');
    // une mauvaise flèche : on recommence ; il mord toutes les FISH_BITE_T secondes
    const q = P.fishQ;
    sim.step({ qte: +q[0] });
    assert.equal(P.fishI, 1);
    sim.step({ qte: (+q[1] + 1) % 4 });
    assert.equal(P.fishI, 0, 'une erreur : tout est à refaire');
    const w0 = P.water;
    for (let i = 0; i < Math.round(SIMX.FISH_BITE_T * 60) + 2; i++) sim.step({});
    assert.ok(P.water < w0 - SIMX.FISH_BITE + 1, "il a mordu (de l'eau en moins)");
    // l'instantané le dit à l'invité
    const guest = new BackroomsSim({ difficulty: 'peaceful', seed: 11, players, localId: 2, level: 2 });
    guest.applySnapshot(JSON.parse(JSON.stringify(sim.snapshot())), 0);
    assert.equal(guest.players.find((g) => g.id === 1).fishQ, q, "la suite de flèches arrive chez l'invité");
    // les quatre bonnes flèches : libéré, et tranquille un moment
    for (const k of q) sim.step({ qte: +k });
    assert.ok(!P.fishQ && P.fishCd > 20, "les quatre flèches dans l'ordre : le poisson lâche prise");
    assert.ok(sim.drainEvents().some((e) => e.type === 'fishOff'));
    sim.makeNoise(P, 1, 3);
    for (let i = 0; i < 60; i++) sim.step({});
    assert.ok(!P.fishQ, 'pas de second poisson tout de suite');
  } finally {
    Math.random = rnd;
    BackroomsSim.FISH = false;
  }
});

test("Level 1 : dès le départ, l'entité a l'apparence d'un joueur et marche à sa vitesse ; tout près, elle se transforme une seconde sur place, puis court un peu plus vite qu'un sprint ; loin de tous, elle reprend une apparence", () => {
  BackroomsSim.DISGUISE = true;
  try {
    const players = [{ id: 0, name: 'A' }, { id: 1, name: 'B' }];
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 11, players, localId: 0, level: 1 });
    sim.arriveT = 0;
    const m = sim.map;
    const M = sim.monster;
    const [A, B] = sim.players;
    M.dormantT = 0;
    assert.ok(M.mimic === 0 || M.mimic === 1, 'au départ, déguisée en un des joueurs');
    assert.equal(M.mode, 'mimic');
    const ev0 = sim.drainEvents().find((e) => e.type === 'mimic');
    assert.ok(!ev0 || !ev0.kill, 'personne n\'est mort');
    // elle vient vers A (posé dans une allée dégagée), à la vitesse de marche d'un joueur
    const open = m.walkable.find((q) => [-1, 0, 1].every((dx) => [-1, 0, 1].every((dz) => m.grid[(q.z + dz) * m.W + q.x + dx] === m.grid[q.z * m.W + q.x])) && !m.safeAt((q.x + 0.5) * CELL_SIZE, (q.z + 0.5) * CELL_SIZE) && Math.hypot((q.x + 0.5) * CELL_SIZE - M.x, (q.z + 0.5) * CELL_SIZE - M.z) > 25);
    A.x = (open.x + 0.5) * CELL_SIZE;
    A.z = (open.z + 0.5) * CELL_SIZE;
    B.x = m.spawn.x;
    B.z = m.spawn.z;
    let vmax = 0;
    for (let i = 0; i < 60 * 8 && M.mimic != null; i++) {
      sim.step({});
      vmax = Math.max(vmax, M.v || 0);
    }
    assert.ok(vmax > SIMX.WALK_SPEED * 0.9 && vmax <= SIMX.WALK_SPEED + 0.05, `à la vitesse d'un joueur qui marche (${vmax.toFixed(2)} m/s)`);
    // à deux pas de A : la transformation, une seconde sur place
    if (M.mimic != null) {
      // (à 2 m de A, dans une direction libre)
      const c = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: A.x + Math.cos(k * 0.785) * 2, z: A.z + Math.sin(k * 0.785) * 2 })).find((q) => hasLineOfSight(m, A.x, A.z, q.x, q.z) && !sim.isColliding(q.x, q.z, 0.4));
      Object.assign(M, { x: c.x, z: c.z });
    }
    sim.step({});
    const un = sim.drainEvents().find((e) => e.type === 'unmask');
    assert.ok(un && M.mimic == null && M.mode === 'chase', 'tout près : démasquée');
    const x0 = M.x;
    const z0 = M.z;
    for (let i = 0; i < Math.round((SIMX.UNMASK_T - 0.1) / DT); i++) {
      A.x = x0 + 2.2;
      A.z = z0;
      sim.step({});
    }
    assert.ok(Math.hypot(M.x - x0, M.z - z0) < 0.05, 'elle se transforme sur place, une seconde');
    // puis elle court, un peu plus vite qu'un sprint droit devant
    let v = 0;
    for (let i = 0; i < 60 * 2; i++) {
      sim.step({});
      v = Math.max(v, M.speed || 0);
    }
    assert.ok(v > SIMX.SPRINT_SPEED && v < SIMX.SPRINT_SPEED * 1.15, `en chasse, un peu plus vite qu'un sprint (${v.toFixed(2)} m/s)`);
    // en ronde, loin de tous et hors de vue : elle reprend une apparence
    const far = m.walkable.map((q) => ({ x: (q.x + 0.5) * CELL_SIZE, z: (q.z + 0.5) * CELL_SIZE })).find((q) => Math.hypot(q.x - A.x, q.z - A.z) > 40 && Math.hypot(q.x - B.x, q.z - B.z) > 40);
    Object.assign(M, { x: far.x, z: far.z, mode: 'patrol', lastMode: 'patrol', modeT: SIMX.REDISGUISE_T + 1, rushT: 0, windT: 0, path: [] });
    sim.step({});
    assert.ok(M.mimic != null, 'loin de tous, elle a repris l\'apparence d\'un joueur');
  } finally {
    BackroomsSim.DISGUISE = false;
  }
});

test('le sprint dépend du sens : toute la vitesse droit devant, moins de côté, encore moins en arrière', () => {
  const sim = new BackroomsSim({ difficulty: 'normal', seed: 3, players: [{ id: 1, name: 'H' }], localId: 1, level: 1 });
  const P = sim.player;
  P.running = true;
  P.yaw = 0.7;
  const sp = (mx, my) => Math.hypot(...Object.values(sim.wishVel(P, mx, my, SIMX.SPRINT_SPEED)));
  const fwd = sp(0, 1);
  const side = sp(1, 0);
  const back = sp(0, -1);
  const diag = sp(1, 1);
  assert.ok(Math.abs(fwd - SIMX.SPRINT_SPEED) < 1e-6, 'droit devant : le sprint entier');
  assert.ok(Math.abs(side - SIMX.SPRINT_SPEED * SIMX.SPRINT_SIDE) < 1e-6 && Math.abs(back - SIMX.SPRINT_SPEED * SIMX.SPRINT_BACK) < 1e-6, `de côté ${side.toFixed(2)}, en arrière ${back.toFixed(2)} m/s`);
  assert.ok(diag < fwd && diag > side, 'en diagonale vers l\'avant : entre les deux');
  assert.ok(back > SIMX.WALK_SPEED && side > back, 'toujours plus vite qu\'en marchant');
  P.running = false;
  assert.ok(Math.abs(sp(0, -1) - SIMX.SPRINT_SPEED) < 1e-6, 'sans courir, rien ne change');
});


// Le coffre du mode VIP (view/vault.js) : AES-GCM, clé tirée d'une phrase secrète (PBKDF2). Un coffre de test en
// mémoire, chiffré avec une phrase de test ; puis le vrai coffre du dépôt, qui doit refuser une mauvaise phrase (et
// s'ouvrir avec la bonne si on la donne : BACKROOMS_VIP='…' node tools/test-backrooms.mjs).
{
  const V = await import('../backrooms/view/vault.js');
  const { resolveObjectURL } = await import('node:buffer');
  const { execFileSync } = await import('node:child_process');
  const atest = async (name, fn) => {
    try {
      await fn();
      count++;
      console.log('✓', name);
    } catch (err) {
      console.error('✗', name);
      throw err;
    }
  };
  const bytes = (b) => Buffer.from(b);

  await atest('coffre VIP : déchiffrement correct, mauvaise phrase refusée, repli sans phrase', async () => {
    const key = await V.deriveKey('  une phrase de test  ');
    const files = new Map([[V.CHECK, await V.seal(key, new TextEncoder().encode(V.CHECK_TEXT))]]);
    const orig = {};
    for (const [name, [file]] of Object.entries(V.VAULT_FILES)) {
      orig[name] = crypto.getRandomValues(new Uint8Array(2000 + name.length));
      files.set(file, await V.seal(key, orig[name]));
    }
    const load = async (f) => {
      if (!files.has(f)) throw new Error(`${f} absent`);
      return files.get(f);
    };
    // chiffré : l'en-tête, un IV neuf à chaque fois, rien du contenu d'origine
    const sealed = files.get(V.VAULT_FILES.entite[0]);
    assert.ok(V.isSealed(sealed) && !V.isSealed(orig.entite), 'en-tête du coffre');
    const again = await V.seal(key, orig.entite);
    assert.notDeepEqual(bytes(again.subarray(4, 16)), bytes(sealed.subarray(4, 16)), 'IV tiré à chaque chiffrement');
    assert.equal(bytes(sealed).indexOf(bytes(orig.entite.subarray(0, 16))), -1, 'pas le contenu en clair');
    // déchiffrement correct, avec la phrase (espaces autour et forme Unicode ne comptent pas)
    assert.deepEqual(bytes(await V.unseal(key, sealed)), bytes(orig.entite));
    const k = await V.keyFromPhrase('une phrase de test', load);
    assert.ok(typeof k === 'string' && k.length === 44, 'la clé, en base64');
    assert.equal(await V.exportKey(await V.deriveKey('été'.normalize('NFD'))), await V.exportKey(await V.deriveKey('été')), 'même phrase, autre forme Unicode');
    // mauvaise phrase, fichier abîmé : refusés
    const bad = await V.deriveKey('pas la bonne phrase');
    assert.equal(await V.keyFromPhrase('pas la bonne phrase', load), '', 'mauvaise phrase refusée');
    assert.equal(await V.keyFromPhrase('   ', load), '', 'phrase vide');
    await assert.rejects(V.unseal(bad, sealed), 'mauvaise clé : le déchiffrement échoue');
    const torn = sealed.slice();
    torn[40] ^= 1;
    await assert.rejects(V.unseal(key, torn), 'un octet changé : refusé');
    await assert.rejects(V.unseal(key, orig.entite), "un fichier qui n'est pas du coffre");
    // repli : sans phrase (ou avec une mauvaise clé), le coffre reste fermé et le jeu garde les monstres classiques
    assert.equal(V.vaultOpen(), false);
    assert.equal(await V.openVault('', load), 'wrong');
    assert.equal(await V.openVault(null, load), 'wrong');
    assert.equal(await V.openVault('pas-du-base64!', load), 'wrong');
    assert.equal(await V.openVault(await V.exportKey(bad), load), 'wrong');
    assert.equal(await V.openVault(k, async () => { throw new Error('réseau'); }), 'error', 'coffre introuvable');
    assert.equal(await V.keyFromPhrase('une phrase de test', async () => { throw new Error('réseau'); }), null);
    assert.equal(V.vaultOpen(), false);
    assert.deepEqual(Object.keys(V.vault), [], 'aucun média sans la bonne clé');
    // la bonne clé (celle que l'hôte envoie à ses invités) : tout s'ouvre, chaque média à son type
    assert.equal(await V.openVault(k, load), 'ok');
    assert.ok(V.vaultOpen() && V.vaultKey === k);
    for (const [name, [, type]] of Object.entries(V.VAULT_FILES)) {
      const blob = resolveObjectURL(V.vault[name]);
      assert.ok(blob && blob.type === type, `${name} : ${type}`);
      assert.deepEqual(bytes(await blob.arrayBuffer()), bytes(orig[name]), `${name} déchiffré à l'identique`);
    }
    assert.equal(await V.openVault(k, async () => { throw new Error('déjà ouvert'); }), 'ok', 'déjà ouvert : rien à recharger');
    V.closeVault();
    assert.ok(!V.vaultOpen() && Object.keys(V.vault).length === 0);
  });

  await atest('coffre VIP : aucun média du mode VIP en clair dans le dépôt, le vrai coffre refuse une mauvaise phrase', async () => {
    const dir = new URL('../backrooms/', import.meta.url);
    const real = async (f) => fs.readFileSync(new URL(`data/${f}.bin`, dir));
    // chaque fichier du coffre est chiffré
    for (const f of [V.CHECK, ...Object.values(V.VAULT_FILES).map(([file]) => file)]) assert.ok(V.isSealed(await real(f)), `data/${f}.bin chiffré`);
    // à côté, seulement les sons et l'intro du mode normal
    assert.ok(!fs.existsSync(new URL('monster', dir)), 'plus de voix en clair hors du coffre');
    assert.deepEqual(fs.readdirSync(new URL('video', dir)).filter((f) => !f.startsWith('.')).sort(), ['LICENSE.txt', 'intro.mp4']);
    for (const f of fs.readdirSync(new URL('sfx/level1', dir))) assert.match(f, /^chase_\d+\.mp3$/, `sfx/level1/${f}`);
    // une mauvaise phrase n'ouvre ni le témoin ni l'outil
    assert.equal(await V.keyFromPhrase('pas la bonne phrase', real), '');
    assert.throws(() => execFileSync(process.execPath, [new URL('backrooms-vault.mjs', import.meta.url).pathname, 'verifier'], { env: { ...process.env, BACKROOMS_VIP: 'pas la bonne phrase' }, stdio: 'pipe' }), "l'outil refuse une mauvaise phrase");
    // avec la vraie phrase (si on la donne), tout s'ouvre et chaque média a la signature de son format
    const phrase = process.env.BACKROOMS_VIP;
    if (phrase) {
      const k = await V.keyFromPhrase(phrase, real);
      assert.ok(k, 'BACKROOMS_VIP ouvre le témoin');
      assert.equal(await V.openVault(k, real), 'ok');
      const head = async (name, n = 12) => bytes(await resolveObjectURL(V.vault[name]).arrayBuffer()).subarray(0, n);
      assert.equal((await head('entite')).subarray(1, 4).toString(), 'PNG');
      assert.deepEqual([...(await head('bouc')).subarray(0, 3)], [0xff, 0xd8, 0xff]);
      assert.equal((await head('level1')).subarray(8, 12).toString(), 'WEBP');
      for (const n of ['voix', 'appel']) {
        const h = await head(n);
        assert.ok(h.subarray(0, 3).toString() === 'ID3' || (h[0] === 0xff && (h[1] & 0xe0) === 0xe0), `${n} : mp3`);
      }
      assert.equal((await head('intro')).subarray(4, 8).toString(), 'ftyp');
      V.closeVault();
    } else console.log('  (BACKROOMS_VIP absent : le vrai coffre n\'est vérifié qu\'avec une mauvaise phrase)');
  });
}

// ------------------------------------------------------------------ ⭐ le niveau de départ d'un VIP (5.38)
import vm from 'node:vm';
import nodeCrypto from 'node:crypto';
import { START_LEVELS, startLevel } from '../backrooms/engine/sim.js';
import { SLIDES } from '../backrooms/engine/poolrooms.js';
import { levelName } from '../backrooms/view/hud.js';

test('⭐ niveau de départ : chaque level du moteur est au choix, sous son nom affiché en jeu', () => {
  // les levels que le moteur sait construire (makeLevelMap : « level === X », et le Level 0 par défaut)
  const src = fs.readFileSync(new URL('../backrooms/engine/sim.js', import.meta.url), 'utf8');
  const body = /export function makeLevelMap\(level, seed\) \{([\s\S]*?)\n\}/.exec(src)[1];
  const consts = { HOTEL_LEVEL, PIPES_LEVEL, MALL_LEVEL, OCEAN_LEVEL };
  const built = new Set([0, ...[...body.matchAll(/level === (\w+)/g)].map((m) => (m[1] in consts ? consts[m[1]] : +m[1]))]);
  assert.ok(built.size >= 5 && [...built].every(Number.isInteger), `levels du moteur : ${[...built]}`);
  const levels = Object.values(START_LEVELS);
  for (const lv of built) assert.ok(levels.includes(lv), `le level ${levelName(lv)} (moteur : ${lv}) est au choix`);
  assert.equal(new Set(levels).size, levels.length, 'un nom par level');
  for (const [name, lv] of Object.entries(START_LEVELS)) assert.equal(levelName(lv), +name, `« Level ${name} » est bien le level ${levelName(lv)} en jeu`);
  // chaque départ donne une partie jouable, avec son arrivée : la cabine qui descend au Level 1, le toboggan de la
  // bonne couleur aux Tuyauteries et au Terror Hotel
  for (const [name, lv] of Object.entries(START_LEVELS)) {
    const sim = new BackroomsSim({ difficulty: 'normal', seed: 77, level: lv, players: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], localId: 1 });
    assert.equal(sim.level, lv);
    assert.ok(sim.players.length === 2 && sim.players.every((P) => P.status === 'alive'), `Level ${name} : tout le monde au départ`);
    if (lv === 1) assert.ok(sim.arriveT > 0, 'Level 1 : on arrive dans la cabine qui descend');
    if (lv === PIPES_LEVEL || lv === HOTEL_LEVEL || lv === OCEAN_LEVEL) assert.equal(SLIDES.filter((sl) => sl.to === lv).length, 1, `Level ${name} : un toboggan des Poolrooms y mène`);
  }
});

test("⭐ niveau de départ : seul un VIP qui a le coffre ouvert choisit (ni l'adresse ni un réglage glissé n'y suffisent)", () => {
  const ok = { vip: true, vault: true };
  assert.equal(startLevel(5, ok), HOTEL_LEVEL);
  assert.equal(startLevel('2', ok), PIPES_LEVEL, "le nom tel qu'il vient de l'adresse (?level2)");
  assert.equal(startLevel(37, ok), 2);
  assert.equal(startLevel(1, ok), 1);
  assert.equal(startLevel(0, ok), 0);
  for (const who of [{ vip: false, vault: true }, { vip: true, vault: false }, { vip: false, vault: false }, {}, undefined, { vip: 'true', vault: 1 }]) {
    for (const n of [1, 2, 5, 37]) assert.equal(startLevel(n, who), 0, `${JSON.stringify(who)} : le Level 0, pas le ${n}`);
  }
  for (const n of [undefined, null, '', 3, 4, -1, 99, '5 ', '__proto__', 'constructor', 'toString', [5], { 5: 5 }]) assert.equal(startLevel(n, ok), 0, `nom inconnu (${String(n)}) : le Level 0`);
  // dans le jeu : l'hôte (ou seul) ne part ailleurs qu'avec ce test-là, celui du coffre VIP, et le grade du compte ;
  // l'invité ne lit aucun réglage (il suit le « go » de l'hôte), et ne peut rien envoyer qui change de level
  const app = fs.readFileSync(new URL('../backrooms/app.js', import.meta.url), 'utf8');
  const init = /function initGame\([\s\S]*?\n\}/.exec(app)[0];
  assert.match(init, /const vipHere = !\(H && H\.embedded\) \|\| H\.info\.vip === true;/);
  assert.match(init, /const lv = forceLevel != null \? forceLevel : startLevel\(asked, \{ vip: vipHere, vault: vaultOpen\(\) \}\);/);
  assert.ok(init.indexOf("if (NET.role === 'guest') return;") < init.indexOf('const asked'), "l'invité s'arrête avant le niveau de départ");
  assert.ok(!/level\(1\|2\|37\|5\)[\s\S]*?\{ 1: 1, 37: 2/.test(app), "plus d'adresse ?levelN qui saute le test");
  assert.equal((app.match(/startLevel\(/g) || []).length, 2, 'un seul chemin vers un level de départ (initGame)');
});

test('⭐ niveau de départ : le sélecteur est dans le salon pour un VIP, et caché à tous les autres', () => {
  const games = fs.readFileSync(new URL('../hub/games.js', import.meta.url), 'utf8');
  const vipSrc = fs.readFileSync(new URL('../hub/vip.js', import.meta.url), 'utf8')
    .replace(/    \/\/ empreintes des identifiants VIP \(tools\/vip-add\.mjs\)\r?\n/, (m) => m + `    '${nodeCrypto.createHash('sha256').update('arcadia-vip:testvip').digest('hex')}',\n`);
  const hub = (user) => {
    const w = { HubAccount: { session: () => (user ? { user } : null) } };
    vm.runInNewContext(games, { window: w });
    vm.runInNewContext(vipSrc, { window: w, TextEncoder, localStorage: { removeItem() {} } });
    return w;
  };
  const startOf = (w) => (w.HUB_GAMES.find((g) => g.id === 'backrooms').settings || []).find((s) => s.key === 'start');
  const v = hub('testvip');
  assert.ok(v.HubVIP.is());
  const s = startOf(v);
  assert.ok(s && s.vip === true && s.def === 0, 'le VIP a le réglage, réservé, Level 0 par défaut');
  assert.deepEqual([...s.options].map(([n]) => n).sort((a, b) => a - b), Object.keys(START_LEVELS).map(Number).sort((a, b) => a - b), 'chaque level du moteur, et rien de plus');
  for (const who of ['nico', null]) {
    const n = hub(who);
    assert.ok(!n.HubVIP.is());
    assert.equal(startOf(n), undefined, `${who || 'sans compte'} : pas de sélecteur`);
    assert.ok(n.HUB_GAMES.find((g) => g.id === 'backrooms').settings.some((x) => x.key === 'difficulty'), 'les autres réglages restent');
  }
});

test("Level 0 : l'hôte part entre l'ouverture de l'ascenseur et la traque — le nouvel hôte la lance quand même", () => {
  const two = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const host = new BackroomsSim({ seed: 4, difficulty: 'normal', level: 0, players: two, localId: 1 });
  takeKey(host);
  host.cassettes = 6;
  host.startFinale();
  run(host, 1);
  assert.ok(host.huntT > 0 && !host.hunt, 'entre les deux');
  const guest = new BackroomsSim({ seed: 4, difficulty: 'normal', level: 0, players: two, localId: 2 });
  guest.applySnapshot(JSON.parse(JSON.stringify(host.snapshot())));
  assert.ok(Math.abs(guest.huntT - host.huntT) < 0.02, "l'invité connaît le temps qui reste");
  run(guest, HUNT_DELAY);
  assert.ok(guest.hunt, 'devenu hôte, il lance la traque');
});

const FULL = { bob: 1, sway: 1, breath: 1, kick: 1 };
const NONE = { bob: 0, sway: 0, breath: 0, kick: 0 };
const gaze = (o) => ({ who: 'a', yaw: 0, pitch: 0, moving: false, running: false, air: false, steps: null, tired: 0, ...o });

test('les pas : un seul compteur pour le bruit, la tête et les jambes ; la tête est au plus bas quand un pied se pose', () => {
  for (const [running, speed] of [[false, 2.1], [true, 4.4]]) {
    const st = stridePhase();
    const cam = camLife();
    const ys = [];
    const hits = [];
    for (let i = 0; i < 600; i++) {
      if (st.add(speed / 60, running)) hits.push(i);
      ys.push(cam.step(1 / 60, gaze({ moving: true, running, steps: st.at() }), { ...NONE, bob: 1 }).y);
    }
    const want = (speed * 10) / (running ? STRIDE.run : STRIDE.walk);
    assert.ok(Math.abs(hits.length - want) <= 1, `${hits.length} pas en 10 s pour ${want.toFixed(1)}`);
    // à une image près, chaque pas tombe sur un creux de la tête
    for (const i of hits.filter((h) => h > 60 && h < 590)) {
      const lo = Math.min(...ys.slice(i - 6, i + 7));
      assert.ok(ys.slice(i - 1, i + 2).includes(lo), `pas ${i} : la tête n'est pas au plus bas`);
    }
  }
  // changer d'allure au milieu d'un pas ne fait ni saut de la tête ni double pas
  const st = stridePhase();
  st.add(0.8, false);
  assert.equal(st.add(0.01, true), false);
  st.land();
  assert.equal(st.at() % 1, 0, 'retombé d\'un saut : les pieds au sol');
});

test("la caméra vivante : la tête s'arrête en douceur, les bras traînent sans jamais se perdre, tout à zéro ne bouge rien", () => {
  const dt = 1 / 60;
  const cam = camLife();
  for (let i = 0; i < 100; i++) cam.step(dt, gaze({ moving: true }), FULL);
  let y = cam.step(dt, gaze({ moving: true }), FULL).y;
  for (let i = 0; i < 60; i++) {
    const v = cam.step(dt, gaze(), FULL).y;
    assert.ok(Math.abs(v - y) < 0.006, 'pas de saut de la tête à l\'arrêt');
    y = v;
  }
  assert.ok(Math.abs(y) < 0.005, 'au repos, il ne reste que la respiration');
  // tourner : les bras restent derrière, d'un écart borné, puis rattrapent (à 30 comme à 144 images par seconde)
  const lags = [30, 144].map((hz) => {
    const c = camLife();
    let L;
    c.step(1 / hz, gaze(), FULL);
    for (let i = 1; i <= hz / 2; i++) L = c.step(1 / hz, gaze({ yaw: (i / hz) * 0.6 }), FULL).lagYaw;
    for (let i = 0; i < hz; i++) assert.ok(Math.abs(c.step(1 / hz, gaze({ yaw: 40 }), FULL).lagYaw) <= LAG_MAX + 1e-9);
    assert.ok(Math.abs(c.step(1 / hz, gaze({ yaw: 40 }), FULL).lagYaw) < 0.002, 'une seconde après, ils ont rattrapé');
    return L;
  });
  assert.ok(lags[0] < -0.03, 'vers la gauche, la main est encore à droite');
  assert.ok(Math.abs(lags[0] - lags[1]) < 0.003, `le même retard à toute cadence (${lags})`);
  // passer de π à -π, ou changer de joueur regardé : pas d'élan
  const w = camLife();
  w.step(dt, gaze({ yaw: Math.PI - 0.01 }), FULL);
  assert.ok(Math.abs(w.step(dt, gaze({ yaw: -Math.PI + 0.01 }), FULL).lagYaw) < 0.03);
  assert.equal(w.step(dt, gaze({ who: 'b', yaw: 2 }), FULL).lagYaw, 0);
  // l'élan
  for (let i = 0; i < 60; i++) y = w.step(dt, gaze({ who: 'b', moving: true, running: true }), FULL).fov;
  assert.equal(y, KICK);
  // tout coupé : rien ne bouge
  const z = w.step(dt, gaze({ who: 'b', yaw: 3, moving: true, running: true, tired: 1 }), NONE);
  for (const k in z) if (k !== 'handY') assert.ok(Math.abs(z[k]) < 1e-12, k);
});

test('les réglages de la vie du lieu : une valeur abîmée vaut 1, un interrupteur de debug coupe sans rien changer', () => {
  setLife({ bob: 0.4, sway: 'beaucoup', kick: -2, echo: 9 });
  assert.deepEqual([life('bob'), life('sway'), life('kick'), life('echo')], [0.4, 1, 1, 1.5]);
  cut('bob');
  assert.equal(life('bob'), 0);
  cut('bob', true);
  assert.equal(life('bob'), 0.4);
  setLife(null);
  assert.ok(Object.keys(SYSTEMS).every((k) => life(k) === 1));
});

test('les néons fatigués : quelques-uns, 5 à 15 % de tremblement, une micro-coupure de temps en temps ; doux si on réduit les flashs', () => {
  const lights = createLevel0(7).floors ? createLevel0(7).floors[0].lights : createLevel0(7)[0].lights;
  const on = lights.filter((l) => l.state === 'on');
  const part = on.filter(isWeak).length / on.length;
  assert.ok(part > 0.05 && part < 0.2, `${Math.round(part * 100)} % des néons allumés`);
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const life10 = (weak, o) => {
    const f = tubeState(weak, rnd);
    return Array.from({ length: Math.round(600 / TICK) }, () => (f.k = tickTube(f, { rnd, ...o })));
  };
  const w = life10(true, {});
  const dips = w.filter((k) => k < 1 && k > 0.5);
  assert.ok(Math.min(...dips) >= 0.85 - 1e-9 && dips.length / w.length > 0.05 && dips.length / w.length < 0.4, `il tremble ${Math.round((dips.length / w.length) * 100)} % du temps`);
  const cuts = w.filter((k, i) => k < 0.5 && !(w[i - 1] < 0.5)).length;
  assert.ok(cuts >= 5 && cuts <= 40, `${cuts} micro-coupures en 10 minutes`);
  assert.ok(Math.min(...life10(true, { soft: true })) >= 0.95 - 1e-9 && Math.min(...life10(false, { soft: true })) >= 0.7, 'flashs réduits : plus rien ne s\'éteint');
  assert.ok(life10(true, { amount: 0 }).every((k) => k === 1), 'réglage à zéro : il tient');
  const f = life10(false, {});
  assert.ok(f.includes(0) && f.filter((k) => k === 1).length / f.length > 0.6, 'le tube mourant claque comme avant');
});

test('acoustique : la moquette étouffe, le carrelage des Poolrooms traîne ; un couloir sonne plus court qu\'une halle', () => {
  const sr = 12000;
  let s = 9;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  // la durée de réverbération : l'énergie qui reste (Schroeder), de -5 à -25 dB, prolongée à -60
  const rt = (room) => {
    const d = impulse(sr, room, rnd)[0];
    const e = new Float64Array(d.length + 1);
    for (let i = d.length - 1; i >= 0; i--) e[i] = e[i + 1] + d[i] * d[i];
    const at = (db) => e.findIndex((v) => v <= e[0] * Math.pow(10, db / 10)) / sr;
    return (at(-25) - at(-5)) * 3;
  };
  const T = ROOMS.map((R) => [rt(R.small), rt(R.big)]);
  T.forEach(([a, b], i) => assert.ok(a < b * 0.75, `niveau ${i} : petite salle ${a.toFixed(2)} s, grande ${b.toFixed(2)} s`));
  assert.ok(T[0][1] < 1 && T.every((r, i) => !i || r[1] > T[0][1] * 1.5), `Level 0 le plus sec (${T[0][1].toFixed(2)} s)`);
  assert.ok(T.every((r, i) => i === 2 || r[1] < T[2][1]), `Poolrooms le plus long (${T[2][1].toFixed(2)} s)`);
  for (let l = 0; l < ROOMS.length; l++) {
    let was = -1;
    for (let sp = 0; sp <= 1.001; sp += 0.05) {
      const p = bigPart(l, sp);
      assert.ok(p >= was && p >= 0 && p <= 1, 'plus grand, plus long');
      was = p;
    }
  }
  assert.equal(bigPart(4, 0.1, true), 1, 'le hall de marbre de l\'hôtel');
  assert.ok(bigPart(4, 0.1) < 0.05, 'ses couloirs de moquette');
});

test('Flou de course : il monte en courant, s\'éteint au pas, reste borné, et se coupe net', () => {
  const dt = 1 / 60;
  const b = runBlur();
  const go = (n, on, yaw = () => 0, amount = 1) => {
    let v;
    for (let i = 0; i < n; i++) v = b.step(dt, on, false, yaw(i), 0, amount);
    return [...v];
  };
  assert.deepEqual(go(30, false, (i) => i * 0.2), [0, 0, 0], 'au pas, même en tournant : rien');
  assert.ok(Math.abs(go(30, true)[2] - RADIAL) < 1e-9, 'à plein régime après une demi-seconde');
  assert.ok(Math.abs(go(30, true, () => 0, 0.5)[2] - RADIAL / 2) < 1e-9, 'réglé à moitié');
  const spin = go(60, true, (i) => i * 0.5);
  assert.ok(spin[0] > 0 && Math.hypot(spin[0], spin[1]) <= TURN_MAX + 1e-9, 'un coup de souris reste borné');
  assert.ok(go(60, true, (i) => -i * 0.5)[0] < 0, 'dans l\'autre sens, il file de l\'autre côté');
  go(60, true, () => Math.PI - 0.01);
  assert.ok(Math.abs(b.step(dt, true, false, -Math.PI + 0.01, 0, 1)[0]) < 0.01, 'passer de π à -π n\'est pas un tour complet');
  assert.deepEqual([...b.step(dt, true, true, 0, 0, 1)], [0, 0, 0], 'coupé : tout de suite');
  assert.deepEqual([...b.step(dt, true, false, 2, 0, 0)], [0, 0, 0], 'réglage à zéro');
  go(30, true);
  assert.equal(go(30, false)[2], 0, 'on s\'arrête : il s\'en va');
});

test("réglages graphiques : quatre niveaux par paramètre, chaque qualité les remplit tous, un choix abîmé reprend la haute, le menu les montre tous", () => {
  const keys = Object.keys(LEVELS).sort();
  for (const k of keys) assert.equal(LEVELS[k].length, 4, `« ${k} » a quatre niveaux`);
  for (const name in PRESET_LEVELS) {
    assert.deepEqual(Object.keys(PRESET_LEVELS[name]).sort(), keys, `« ${name} » règle tout`);
    assert.deepEqual(presetOf(PRESET_LEVELS[name]), PRESETS[name]);
  }
  for (const bad of [undefined, {}, { ao: 9, tex: 'x', shadow: -1, lines: 480 }]) assert.deepEqual(presetOf(bad), PRESETS.high, 'repli sur la haute');
  assert.equal(presetOf({ ...PRESET_LEVELS.high, shadow: 0 }).shadow, 0);
  const app = fs.readFileSync(new URL('../backrooms/app.js', import.meta.url), 'utf8');
  const shown = [...app.matchAll(/gfxItem\('(\w+)', '[^[]*\[([^\]]*)\]\)/g)].filter((m) => m[1] !== 'lines');
  assert.deepEqual(shown.map((m) => m[1]).sort(), keys, 'une ligne du menu par paramètre');
  for (const m of shown) assert.equal(m[2].split(',').length, 4, `« ${m[1]} » : un bouton par niveau`);
});

test("image : la qualité basse coupe tout, chaque lieu a son réglage, chaque relief demandé existe, le relief ne penche pas", () => {
  assert.ok(Object.entries(PRESETS.low).every(([k, v]) => k === 'grain' || v === 0), 'basse : aucun des effets ajoutés');
  for (const k in PRESETS.low) assert.ok(PRESETS.medium[k] <= PRESETS.high[k] && PRESETS.high[k] <= PRESETS.ultra[k], `« ${k} » monte avec la qualité`);
  const read = (f) => fs.readFileSync(new URL(`../backrooms/${f}`, import.meta.url), 'utf8');
  const scene = read('view/scene.js');
  const zone = /const GRADES = \{([\s\S]*?)\n\};/.exec(scene)[1];
  assert.deepEqual([...zone.matchAll(/^  (\w+): /gm)].map((m) => m[1]).sort(), Object.keys(LOOKS).sort(), 'un réglage par lieu étalonné');
  for (const f of ['scene', 'water', 'mall', 'hotelLobby']) for (const m of read(`view/${f}.js`).matchAll(/\brel: '(\w+)'/g)) assert.ok(RELIEF[m[1]], `le relief « ${m[1]} » (${f}.js) existe`);
  for (const f of ['mirror', 'air', 'motes', 'gfx']) assert.ok(read('index.html').includes(`'view/${f}.js'`), `${f}.js est préchargé`);
  const [side, drop] = JSON.parse(/const LAMP_AT = (\[[^\]]*\]);/.exec(scene)[1]);
  assert.ok(side < PLAYER_RADIUS, 'la lampe reste dans le rayon du joueur : dans un mur, ses ombres noirciraient tout');
  assert.ok(side * side + drop * drop < Number(/dot\(lv, lv\) > ([\d.]+)\)/.exec(scene)[1]), 'les murs ne la prennent pas pour celle d\'un coéquipier');
  assert.notEqual(gfxKey({ rel: 'paper' }), gfxKey({ rel: 'paper', mir: 1 }), 'deux nuanceurs différents, deux clés');
  // la pente moyenne est nulle : sinon toute la surface s'éclairerait de travers, et s'éteindrait au loin
  const { data } = detailTex().image;
  for (const c of [0, 1]) {
    let sum = 0;
    for (let i = c; i < data.length; i += 4) sum += data[i];
    assert.ok(Math.abs(sum / (data.length / 4) - 127.5) < 3, 'pente moyenne nulle');
  }
});

import * as THREE from '../shared/vendor/three/three.module.min.js';
test('image : ce qui bouge prend la lumière du lieu et rien d\'autre (dans le noir, il est noir)', () => {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff' });
  litBy(m, new THREE.Color(0, 0, 0), 1);
  assert.equal(m.emissive.getHex(), 0, 'aucune lumière : aucune lueur');
  litBy(m, new THREE.Color(0.4, 0.2, 0.1), 0.5);
  assert.ok(Math.abs(m.emissive.r - 0.2) < 1e-6 && Math.abs(m.emissive.b - 0.05) < 1e-6, 'la couleur du lieu, à la part demandée');
});

test("image « Auto » : la définition s'arrête à 600 lignes tant que les effets ne sont pas allégés, puis peut descendre", () => {
  const r = autoRes(1080);
  let t = 0;
  for (let i = 0; i < 300; i++) r.step(40, (t += 0.04), 1080, AUTO_MIN);
  assert.equal(r.step(40, t, 1080, AUTO_MIN), AUTO_MIN, 'pas plus bas avant');
  for (let i = 0; i < 300; i++) r.step(40, (t += 0.04), 1080);
  assert.equal(r.step(40, t, 1080), RES_MIN, 'jusqu\'au vrai plancher ensuite');
});

console.log(`\n${count} tests réussis pour The Backrooms !`);
