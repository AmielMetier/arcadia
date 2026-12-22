// CRS vs Manifs : démarrage, rôle (solo, hôte, invité), boucle de jeu, réseau via le Hub.
// L'hôte fait tourner le moteur à 60 Hz et diffuse un instantané compact 15 fois par seconde (et l'état complet toutes les 3 s,
// pour qu'un nouvel hôte puisse reprendre) ; les invités envoient leurs commandes (30 Hz) et affichent tout ~120 ms en retard, interpolé.
// ?lag=150 simule 150 ms d'aller-retour · ?debug expose __cordon · ?autostart · ?seed · ?bots=0..3 · ?wave=n (commencer plus loin).
import { Sim, DT, CK, CS, PF, VAN, INTRO_T } from './engine/sim.js';
import { makeBot, botInput } from './engine/bots.js';
import { createScene } from './view/scene.js';
import { Input } from './input.js';
import { Sfx } from './view/sfx.js';
import { HUD, briefingHtml, menuHtml, endHtml } from './view/hud.js';
import { CHANTS, TAUNTS, COP, FLY, BREACH } from './view/textes.js';

const H = window.HubBridge;
const QS = new URLSearchParams(location.search);
const LAG = Math.max(0, Math.min(1000, +QS.get('lag') || 0));
const $ = (s) => document.querySelector(s);
const screenEl = $('#screen');
const INTERP = 0.12, HOST_SILENCE = 2.5, HOST_GIVEUP = 15, MAX_CHEFS = 4;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const S = {
  role: 'solo', myId: 0, cfg: null, sim: null, bots: [], runId: 0, lobby: true, menu: false, alive: true,
  snaps: [], evq: [], last: null, lastDump: null, off: null, endShown: false, reported: false, netEv: [], tick: 0, lastSend: 0, dumpT: 0, sentOver: false,
  acc: 0, inp: null, sendT: 0, gotHost: false, hiT: 0, snapAt: 0, view: null, prevPh: '', overT: 0, warned: false, count: 0,
};
const send = (to, m, o) => { if (LAG) setTimeout(() => H.send(to, m, o), LAG / 2); else H.send(to, m, o); };

// ------------------------------------------------------------------ montage
const sfx = new Sfx();
const hud = new HUD({
  form: (f) => { input.setForm(f); },
  hold: () => { input.setHold(!input.hold); },
  buy: (k) => { sfx.unlock(); buy(k); },
  ready: () => { const me = S.view && S.view.me; setReady(!(me && me.fl & PF.READY)); },
});
let scene = null;
try { scene = createScene($('#stage'), { onLost: () => hud.toast('Affichage 3D interrompu : recharge la page', 6) }); }
catch (e) { console.error(e); }
const input = new Input(document.body, {
  menu: () => (S.inIntro ? skipIntro() : toggleMenu()), mute: () => { sfx.unlock(); DDVolume.toggle(); }, unlock: () => sfx.unlock(),
  enter: () => { if (S.inIntro) { skipIntro(); return; } const b = $('#btnGo') || $('#btnAgain'); if (b) b.click(); },
  order: () => sfx.play('order'),
});
input.bindTouchButtons($('#tbtns'));
const QUALITY = (() => { try { return localStorage.getItem('cordon_q') || 'haute'; } catch (e) { return 'haute'; } })();
if (scene && QUALITY === 'basse') scene.setQuality('basse');
const SETTINGS = {
  accent: '#f3c623',
  hint: 'Touche <kbd>M</kbd> : couper ou remettre le son. Molette : zoom.',
  test: () => sfx.play('shove'),
  sections: [
    { title: 'Graphismes', items: [{ label: 'Qualité', options: [['haute', 'Haute'], ['basse', 'Basse (ombres coupées)']], get: () => (scene ? scene.quality : 'haute'), set: (v) => { if (scene) scene.setQuality(v); try { localStorage.setItem('cordon_q', v); } catch (e) {} } }] },
    { title: 'Commandes', items: [{ keys: [
      ['Marcher', '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches', 'stick gauche'],
      ['Viser', 'souris', 'stick droit'],
      ['Pousser au bouclier · arroser (camion)', 'clic gauche ou <kbd>Espace</kbd>', 'RT'],
      ['Matraque', 'clic droit ou <kbd>F</kbd>', 'X'],
      ['Interpeller · déposer au fourgon · monter dans le camion', '<kbd>E</kbd>', 'A'],
      ['Formations : ligne, coin, cercle, colonne', '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd>', 'croix'],
      ['Tenir la position / suivre', '<kbd>R</kbd>', 'RB'],
      ['Charger', '<kbd>C</kbd>', 'Y'],
      ['Grenade fumigène (là où tu vises)', '<kbd>G</kbd> ou clic molette', 'LB'],
      ['Pause', '<kbd>Échap</kbd>', 'Start'],
    ] }] },
  ],
};
$('#btnSet').innerHTML = DDVolume.ICON;
DDVolume.panel($('#btnSet'), SETTINGS);
input.listen($('#btnMenu'), 'click', () => toggleMenu());
input.listen($('#btnSkip'), 'click', () => skipIntro());
input.listen(document, 'visibilitychange', () => { if (document.hidden && S.role === 'solo' && S.sim && !S.menu && !S.endShown && !S.lobby && !QS.has('debug')) toggleMenu(); });

let raf = 0;
function teardown() {
  if (!S.alive) return;
  S.alive = false;
  cancelAnimationFrame(raf);
  input.dispose(); scene && scene.dispose(); sfx.dispose();
  removeEventListener('pagehide', teardown);
}
addEventListener('pagehide', teardown);
function exitToLobby() { if (!H.embedded) { location.reload(); return; } teardown(); H.exit(); }

// ------------------------------------------------------------------ réglages et joueurs
const LEVELS = ['facile', 'normal', 'expert'];
function readCfg(settings = {}) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('cordon_cfg') || '{}'); } catch (e) {}
  const src = H.embedded ? settings : { ...saved, ...Object.fromEntries(QS) };
  const num = (v, d) => (v === undefined || v === '' || !Number.isFinite(+v) ? d : +v);
  return { bots: clamp(num(src.bots, H.embedded ? 0 : 1) | 0, 0, 3), level: LEVELS.includes(src.level) ? src.level : 'normal' };
}
function localProfile() {
  const g = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  return { name: String(g('dd_name', '') || 'Chef').slice(0, 12) || 'Chef', color: g('dd_color', '#2b8cff') };
}
const PALETTE = ['#2b8cff', '#f3c623', '#ef4a5a', '#2fbf71', '#b45cff', '#ff8a2a'];
const BOT_NAMES = ['Brigadier Lune', 'Major Pivert', 'Lieutenant Gaufre'];
function humanPlayers() {
  if (!H.embedded) { const p = localProfile(); return [{ id: 0, name: p.name, color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : PALETTE[0] }]; }
  return H.players.map((p, i) => ({ id: p.id, name: p.name, color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : PALETTE[i % PALETTE.length] }));
}
const isReady = (id) => id === S.myId || !H.embedded || H.readyMap[id] === 'cordon';
const squad = () => humanPlayers().map((p) => ({ ...p, me: p.id === S.myId, ready: isReady(p.id) }));
const botCount = () => Math.max(0, Math.min(S.cfg.bots, MAX_CHEFS - squad().filter((p) => p.ready).length));

// ------------------------------------------------------------------ démarrage
function boot(info) {
  S.role = H.embedded ? info.role : 'solo';
  S.myId = H.embedded ? info.myId : 0;
  S.cfg = readCfg(info.settings || {});
  H.on('msg', (from, m) => { if (LAG) setTimeout(() => onMsg(from, m), LAG / 2); else onMsg(from, m); });
  H.on('roster', onRoster);
  if (H.embedded) H.signalReady();
  if (!scene) { showNoGL(); if (H.shown) H.shown(); return; }
  showBriefing();
  if (H.shown) scene.ready.then(() => H.shown());
  if (S.role === 'guest') send('host', { t: 'hi' });
  raf = requestAnimationFrame(loop);
  if (QS.has('debug')) window.__cordon = { S, scene, input, hud, sfx, teardown, run: (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) step(1 / 60); } };
  if (QS.has('autostart') && S.role !== 'guest') setTimeout(startRun, 300);
}
if (H.embedded) H.on('init', boot); else boot({});

function showNoGL() {
  screenEl.hidden = false; screenEl.className = 'screen dim';
  screenEl.innerHTML = `<div class="nogl"><p>Ton navigateur n'arrive pas à afficher la 3D (WebGL).</p>${H.embedded ? '<button class="btn" id="btnExit">Retour au salon</button>' : ''}</div>`;
  const b = $('#btnExit'); if (b) b.onclick = exitToLobby;
}
function showBriefing() {
  if (!S.lobby) return;
  screenEl.className = 'screen'; screenEl.hidden = false;
  screenEl.innerHTML = briefingHtml({ role: S.role, squad: squad(), cfg: S.cfg, embedded: H.embedded, bots: botCount() });
  hud.show(false);
  const go = $('#btnGo'); if (go) { go.onclick = () => { sfx.unlock(); startRun(); }; go.focus({ preventScroll: true }); }
  const ex = $('#btnExit'); if (ex) ex.onclick = exitToLobby;
  for (const b of screenEl.querySelectorAll('.seg button')) b.onclick = () => {
    const k = b.dataset.k, v = b.dataset.v;
    S.cfg[k] = k === 'level' ? v : +v;
    try { localStorage.setItem('cordon_cfg', JSON.stringify(S.cfg)); } catch (e) {}
    sfx.unlock(); sfx.play('click'); showBriefing();
  };
}
function hideScreen() { screenEl.hidden = true; screenEl.innerHTML = ''; S.menu = false; hud.show(true); }

// ------------------------------------------------------------------ hôte
function startRun() {
  if (S.role === 'guest') return;
  const dbg = QS.has('debug'), seed = dbg && QS.get('seed') ? +QS.get('seed') : (Math.random() * 2 ** 31) | 0;
  const sim = new Sim({ seed });
  for (const p of squad()) if (p.ready) sim.addPlayer({ id: p.id, name: p.name, color: p.color });
  S.bots = [];
  for (let i = 0; i < botCount(); i++) {
    const p = sim.addPlayer({ id: -1 - i, name: BOT_NAMES[i], color: PALETTE[(sim.players.size) % PALETTE.length] });
    p.bot = true; S.bots.push(makeBot(sim, p, S.cfg.level));
  }
  sim.start({ intro: !QS.has('nointro') });
  if (dbg && +QS.get('wave') > 1) { sim.wave = +QS.get('wave') - 1; sim.credits = 100 * sim.wave; }
  S.sim = sim; S.runId = Date.now(); S.lobby = false; S.endShown = false; S.reported = false; S.netEv = []; S.acc = 0; S.tick = 0; S.sentOver = false; S.dumpT = 0;
  hud.clearTags(); hideScreen(); sfx.play('whistle');
  if (H.embedded) send('all', { t: 'go', run: S.runId });
}
const hasGuests = () => H.embedded && H.players.length > 1;

function hostFrame(dt) {
  const sim = S.sim;
  const paused = S.menu && S.role === 'solo';
  if (!paused) S.acc += Math.min(0.1, dt);
  const frameEv = [];
  while (S.acc >= DT) {
    S.acc -= DT;
    if (S.inp) sim.setInput(S.myId, S.inp);
    for (const b of S.bots) sim.setInput(b.p.id, botInput(sim, b, DT));
    if (sim.ph === 'break') for (const b of S.bots) sim.setReady(b.p.id, true);
    sim.step(DT);
    const ev = sim.drainEvents();
    frameEv.push(...ev);
    if (hasGuests()) S.netEv.push(...ev);
    S.tick++;
  }
  const snap = sim.snapshot(); snap.run = S.runId;
  if (hasGuests() && (S.tick - S.lastSend >= 4 || (sim.ph === 'over' && !S.sentOver))) {
    const final = sim.ph === 'over' && !S.sentOver;
    S.lastSend = S.tick; if (final) S.sentOver = true;
    send('all', { t: 's', s: snap }, { volatile: !final });
    if (S.netEv.length) send('all', { t: 'e', run: snap.run, ts: snap.t, e: S.netEv });
    S.netEv = [];
    if ((S.dumpT -= dt) <= 0) { S.dumpT = 3; send('all', { t: 'k', run: S.runId, d: sim.dump() }); }
  }
  S.last = snap;
  const view = decode(snap, snap, 0);
  for (const e of frameEv) fxEvent(e, view);
  if (sim.ph === 'over') report(sim);
  return view;
}

function onRoster() {
  if (!S.alive) return;
  if (S.role === 'guest' && H.info.role === 'host') becomeHost();
  if (S.role !== 'host') { if (S.lobby) showBriefing(); return; }
  if (S.lobby) { showBriefing(); return; }
  const sim = S.sim; if (!sim) return;
  const ids = new Set(H.players.map((p) => p.id));
  for (const p of [...sim.players.values()]) if (!p.bot && p.id !== S.myId && (!ids.has(p.id) || !isReady(p.id))) sim.removePlayer(p.id);
  for (const p of squad()) if (p.ready && !sim.players.has(p.id) && [...sim.players.values()].filter((q) => !q.bot).length < MAX_CHEFS) { sim.addPlayer({ id: p.id, name: p.name, color: p.color }); send(p.id, { t: 'go', run: S.runId }); }
}

// le Hub a désigné ce joueur comme nouvel hôte : la partie repart du dernier état complet reçu
function becomeHost() {
  S.role = 'host'; S.snaps = []; S.evq = [];
  const d = S.lastDump;
  if (d && d.ph !== 'over' && !S.lobby) {
    try {
      const sim = Sim.restore(d);
      const ids = new Set(H.players.map((p) => p.id));
      S.bots = [];
      for (const p of [...sim.players.values()]) {
        if (p.id < 0) { p.bot = true; S.bots.push(makeBot(sim, p, S.cfg.level)); }
        else if (!ids.has(p.id)) sim.removePlayer(p.id);
      }
      sim.drainEvents();
      S.sim = sim; S.acc = 0; S.tick = 0; S.lastSend = -99; S.dumpT = 0;
      hud.toast('Tu deviens l\'hôte : la partie continue', 3);
      return;
    } catch (e) { console.error(e); }
  }
  S.sim = null; S.lobby = true; S.endShown = false; showBriefing();
}

function report(sim) {
  if (S.reported || !H.embedded || S.role === 'guest') return;
  S.reported = true;
  const ranked = sim.ranking(), held = Math.max(0, sim.wave - 1);
  H.report({
    id: `cordon-${S.runId}-${ranked.filter((p) => !p.bot).map((p) => p.id).join('.')}`,
    mode: `${held} vague${held > 1 ? 's' : ''} tenue${held > 1 ? 's' : ''}`,
    players: ranked.map((p, k) => ({ id: p.bot ? null : p.id, name: p.name, color: p.color, bot: !!p.bot, rank: k + 1, score: held })),
  });
}

function buy(k) { if (S.role === 'guest') send('host', { t: 'buy', k }); else if (S.sim && !S.sim.buy(S.myId, k)) sfx.play('click'); }
function setReady(on) { sfx.play('click'); if (S.role === 'guest') send('host', { t: 'rdy', on }); else if (S.sim) S.sim.setReady(S.myId, on); }

// ------------------------------------------------------------------ messages
function onMsg(from, m) {
  if (!S.alive || !m || typeof m !== 'object') return;
  if (S.role === 'host' || S.role === 'solo') {
    if (m.t === 'hi') { if (!S.lobby && S.sim) send(from, { t: 'go', run: S.runId }); }
    else if (m.t === 'i' && S.sim) S.sim.setInput(from, cleanInput(m)); // `from` vient du Hub : seule identité fiable
    else if (m.t === 'buy' && S.sim && typeof m.k === 'string') S.sim.buy(from, m.k);
    else if (m.t === 'rdy' && S.sim) S.sim.setReady(from, !!m.on);
    else if (m.t === 'skip' && S.sim) S.sim.skipIntro();
    return;
  }
  if (from !== H.info.hostId) return;
  S.gotHost = true; S.snapAt = performance.now();
  if (m.t === 'go') { S.lobby = false; S.endShown = false; hud.clearTags(); hideScreen(); }
  else if (m.t === 's' && m.s) receiveSnap(m.s);
  else if (m.t === 'e' && Array.isArray(m.e)) { if (!S.lobby && S.last && m.run === S.last.run) for (const e of m.e) S.evq.push({ t: m.ts, e }); }
  else if (m.t === 'k' && m.d) S.lastDump = m.d;
}
function cleanInput(m) {
  const n = (v, a, b) => (Number.isFinite(+v) ? clamp(+v, a, b) : 0);
  const o = { mx: n(m.mx, -1, 1), mz: n(m.mz, -1, 1), sc: m.sc | 0, bc: m.bc | 0, ec: m.ec | 0, gc: m.gc | 0, cc: m.cc | 0, form: clamp(m.form | 0, 0, 3), hold: !!m.hold, fire: !!m.fire };
  if (Number.isFinite(+m.ay) && m.ay !== null) o.ay = +m.ay;
  if (Number.isFinite(+m.ad)) o.ad = n(m.ad, 0, 12);
  return o;
}

// ------------------------------------------------------------------ invité
function receiveSnap(s) {
  const now = performance.now() / 1000;
  if (S.lobby || (S.last && s.run !== S.last.run)) { S.lobby = false; S.endShown = false; S.snaps = []; S.evq = []; S.off = null; hud.clearTags(); hideScreen(); }
  const o = now - s.t;
  if (S.off == null || o < S.off || Math.abs(o - S.off) > 1) S.off = o; else S.off += (o - S.off) * 0.02;
  S.snaps.push(s); if (S.snaps.length > 12) S.snaps.shift();
  S.last = s;
}
// Prédiction : l'invité déplace son chef tout de suite (même vitesse que chez l'hôte), puis le recale en douceur
// sur la dernière position reçue. Sans ça, chaque pas arrive avec l'aller-retour réseau et l'interpolation de retard.
const WALL = 15.5 - 0.45;
function predictMe(view) {
  const me = view.me, last = S.last && S.last.P.find((r) => r[0] === S.myId);
  if (!me || !last || view.ph === 'intro' || me.fl & (PF.TRUCK | PF.STUN)) { S.pred = null; return; }
  const sx = last[1] / 100, sz = last[2] / 100, dt = S.predDt || 0;
  if (!S.pred || Math.hypot(S.pred.x - sx, S.pred.z - sz) > 3) S.pred = { x: sx, z: sz, vx: 0, vz: 0 };
  const P = S.pred, inp = S.inp || {}, sp = me.fl & PF.CARRY ? 2.4 : 4.2, k = Math.min(1, dt * 12);
  P.vx += ((+inp.mx || 0) * sp - P.vx) * k; P.vz += ((+inp.mz || 0) * sp - P.vz) * k;
  P.x += P.vx * dt; P.z += P.vz * dt;
  // recalage : la position de l'hôte a un aller-retour de retard, on la rattrape sans à-coup
  const lead = 0.12, ex = sx + P.vx * lead - P.x, ez = sz + P.vz * lead - P.z, err = Math.hypot(ex, ez);
  if (err > 0.25) { const c = Math.min(1, dt * (err > 1.2 ? 6 : 2.5)); P.x += ex * c; P.z += ez * c; }
  P.x = clamp(P.x, -WALL, WALL); P.z = clamp(P.z, -78, 22 - 0.45);
  me.x = P.x; me.z = P.z;
  if (Number.isFinite(inp.ay)) me.yaw = inp.ay;
}

function guestFrame() {
  if (!S.snaps.length) return null;
  const now = performance.now() / 1000, rt = now - S.off - INTERP;
  let a = S.snaps[0], b = S.snaps[S.snaps.length - 1];
  for (let i = 0; i < S.snaps.length - 1; i++) if (S.snaps[i].t <= rt && S.snaps[i + 1].t >= rt) { a = S.snaps[i]; b = S.snaps[i + 1]; break; }
  if (rt >= b.t) a = b;
  const f = a === b ? 0 : clamp((rt - a.t) / (b.t - a.t), 0, 1);
  const view = decode(a, b, f);
  predictMe(view);
  const due = []; S.evq = S.evq.filter((x) => (x.t <= rt + 0.001 ? (due.push(x.e), false) : true));
  for (const e of due) fxEvent(e, view);
  return view;
}

// instantané (ou deux, interpolés) → ce que dessinent la scène et l'interface
const faceOf = new Map();
function decode(a, b, f) {
  const L = (x, y) => x + (y - x) * f;
  const LA = (x, y) => { let d = y - x; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return x + d * f; };
  const names = new Map(b.N.map(([id, n, c]) => [id, [n, c]]));
  const pa = new Map(a.P.map((r) => [r[0], r]));
  const players = b.P.map((r) => {
    const q = pa.get(r[0]) || r, [name, color] = names.get(r[0]) || ['?', '#888888'];
    return { id: r[0], name, color, bot: r[0] < 0, me: r[0] === S.myId, x: L(q[1], r[1]) / 100, z: L(q[2], r[2]) / 100, yaw: LA(q[3] / 100, r[3] / 100), fl: r[4], form: r[5], gas: r[6], arrests: r[7], bav: r[8], ccd: r[9], carry: r[10] };
  });
  const agA = new Map(); for (let i = 0; i < a.A.length; i += 6) agA.set(a.A[i + 5], i);
  const agents = [];
  for (let i = 0; i < b.A.length; i += 6) {
    const j = agA.get(b.A[i + 5]), A = j === undefined ? b.A : a.A, k = j === undefined ? i : j;
    agents.push({ owner: b.A[i], id: b.A[i + 5], x: L(A[k + 1], b.A[i + 1]) / 10, z: L(A[k + 2], b.A[i + 2]) / 10, yaw: LA(A[k + 3] / 10, b.A[i + 3] / 10), st: b.A[i + 4] });
  }
  const crA = new Map(); for (let i = 0; i < a.C.length; i += 4) crA.set(a.C[i], i);
  const crowd = [], seen = new Set();
  for (let i = 0; i < b.C.length; i += 4) {
    const id = b.C[i], j = crA.get(id), A = j === undefined ? b.C : a.C, k = j === undefined ? i : j, bits = b.C[i + 1];
    const x = L(A[k + 2], b.C[i + 2]) / 10, z = L(A[k + 3], b.C[i + 3]) / 10, ya = (A[k + 1] >> 10) & 63, yb = (bits >> 10) & 63;
    // le cap se déduit du mouvement (on garde le dernier quand il est à l'arrêt)
    let m = faceOf.get(id); if (!m) { m = { x, z, yaw: 0 }; faceOf.set(id, m); }
    const dx = x - m.x, dz = z - m.z;
    if (dx * dx + dz * dz > 0.0004) { const t = Math.atan2(dx, dz); let d = t - m.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; m.yaw += d * 0.25; m.x = x; m.z = z; }
    seen.add(id);
    crowd.push({ id, k: bits & 1, st: (bits >> 1) & 7, v: (bits >> 4) & 31, gas: !!(bits & 512), x, z, yaw: m.yaw, y: L(ya, yb) / 10 });
  }
  if (faceOf.size > crowd.length + 60) for (const id of faceOf.keys()) if (!seen.has(id)) faceOf.delete(id);
  const shA = new Map(); for (let i = 0; i < a.X.length; i += 4) shA.set(a.X[i], i);
  const shots = [];
  for (let i = 0; i < b.X.length; i += 4) { const j = shA.get(b.X[i]), A = j === undefined ? b.X : a.X, k = j === undefined ? i : j; shots.push({ id: b.X[i], x: L(A[k + 1], b.X[i + 1]) / 10, y: L(A[k + 2], b.X[i + 2]) / 10, z: L(A[k + 3], b.X[i + 3]) / 10 }); }
  const gas = [];
  for (let i = 0; i < b.G.length; i += 6) gas.push({ id: b.G[i], x: b.G[i + 1] / 10, z: b.G[i + 2] / 10, t: b.G[i + 3] / 10, ox: b.G[i + 4] / 10, oz: b.G[i + 5] / 10 });
  const ta = a.tr, tb = b.tr;
  const tr = { x: L(ta[0], tb[0]) / 100, z: L(ta[1], tb[1]) / 100, yaw: LA(ta[2] / 100, tb[2] / 100), driver: tb[3], water: tb[4], spray: tb[5], aim: LA(ta[6] / 100, tb[6] / 100), cap: tb[7] };
  return { ph: b.ph, pt: b.pt / 10, w: b.w, ten: b.ten / 10, cr: b.cr, lv: b.lv, rf: b.rf, left: b.left, st: b.st, tr, players, agents, crowd, shots, gas, me: players.find((p) => p.me) || null };
}

// ------------------------------------------------------------------ effets, sons, annonces
const nameOf = (id, v) => { const p = v && v.players.find((q) => q.id === id); return p ? `<b style="--c:${esc(p.color)}">${esc(p.name)}</b>` : '?'; };
const pick = (a) => a[(Math.random() * a.length) | 0];
let copT = 0, flyT = 0, stopT = 0, stopCd = 0;
// arrêt sur image au moment du choc (l'affichage seulement : la partie continue)
function hitStop(t) { if (stopCd > 0) return; stopT = Math.max(stopT, t); stopCd = 0.25; }
// un CRS qui aboie (pas trop souvent, sinon c'est du bruit)
function cop(id, list, chance = 1, force = false) {
  if (!force && (copT > 0 || Math.random() > chance)) return;
  copT = 1.1;
  const line = pick(list);
  hud.say('p' + id, line, 'cop', 1.8);
  sfx.voice(line, { pitch: id === S.myId ? 105 : 125, rate: 0.1, vol: id === S.myId ? 0.45 : 0.25 });
}
function fxEvent(e, v) {
  const fx = scene && scene.fx, mine = e.id === S.myId || e.by === S.myId;
  const near = (x, z) => { const me = v.me; return me ? clamp(1 - Math.hypot(x - me.x, z - me.z) / 30, 0.15, 1) : 0.6; };
  switch (e.e) {
    case 'start': break;
    case 'wave': hud.banner(`Vague ${e.n}<small>${e.pac + e.cas} manifestants, dont ${e.cas} casseur${e.cas > 1 ? 's' : ''}</small>`, 2.6); sfx.play('wave'); break;
    case 'cleared': hud.banner(`Vague ${e.n} tenue !<small>+${e.bonus} 💶 · l'armurerie est ouverte</small>`, 2.6, 'win'); sfx.play('cleared'); break;
    case 'shove': {
      sfx.play('boing', { vol: mine ? 1 : 0.45 }); cop(e.id, COP.shove, mine ? 0.3 : 0.08);
      if (e.n > 0) { const p = v.players.find((q) => q.id === e.id); if (p) hud.pop(p.x + Math.sin(p.yaw) * 1.6, 1.6, p.z + Math.cos(p.yaw) * 1.6, pick(['BOING !', 'PAF !', 'POUF !', 'BAM !']), e.n >= 3 ? 'big' : ''); if (mine) { fx && fx.shake(0.15 + Math.min(0.35, e.n * 0.08)); hitStop(0.04); } }
      break;
    }
    case 'swing': if (e.id === S.myId) sfx.play('whoosh'); break;
    case 'hit': fx && fx.hit(e.x, e.z); sfx.play('bonk', { vol: near(e.x, e.z) }); hud.pop(e.x, 2, e.z, pick(['BONK !', 'TOC !', 'PAN !'])); if (mine) { fx && fx.shake(0.25); hitStop(0.06); } break;
    case 'down': fx && fx.hit(e.x, e.z); sfx.play('down'); hud.pop(e.x, 2.2, e.z, 'K.O. !', 'big'); if (mine) hitStop(0.1); if (e.by === S.myId) hud.toast('Casseur au tapis ! E pour l\'interpeller', 2); break;
    case 'bavure': hud.pop(e.x, 2, e.z, 'OUPS…', 'red'); fx && fx.bavure(e.x, e.z); sfx.play('bonk'); sfx.play('bavure'); cop(e.by, COP.bavure, 1, true); hud.feed(`🤦 Bavure de ${nameOf(e.by, v)} : la tension monte`); if (e.by === S.myId) hud.toast('C\'était un pacifique ! La matraque, c\'est pour les casseurs', 2.5); break;
    case 'block': if (near(e.x, e.z) > 0.5) hud.pop(e.x, 1.6, e.z, 'TCHAK !', 'small'); fx && fx.block(e.x, e.z); sfx.play('block', { vol: near(e.x, e.z) }); break;
    case 'land': fx && fx.land(e.x, e.z); sfx.play('stone', { vol: near(e.x, e.z) * 0.6 }); break;
    case 'throw': if (Math.random() < 0.5) sfx.play('throw', { vol: near(e.x, e.z) }); break;
    case 'agentDown': hud.pop(e.x, 1.8, e.z, 'AÏE !', 'red'); fx && fx.hit(e.x, e.z); sfx.play('agentDown', { vol: near(e.x, e.z) }); if (e.owner === S.myId) { fx && fx.shake(0.3); } break;
    case 'chefDown': fx && fx.hit(e.x, e.z); sfx.play('agentDown'); if (e.id === S.myId) { fx && fx.shake(0.6); hud.toast('Bing ! Un projectile en plein casque', 1.5); } break;
    case 'cuff': sfx.play('cuff'); cop(e.id, COP.cuff, 0.7); if (e.id === S.myId) hud.toast('Ramène-le au fourgon (E)', 2); break;
    case 'escape': hud.feed('🏃 Un interpellé file en douce'); break;
    case 'arrest': hud.pop(VAN.x, 3, VAN.z, '+30 💶', 'green'); fx && fx.arrest(); sfx.play('arrest'); cop(e.id, COP.arrest, 1, true); hud.feed(`🚐 ${nameOf(e.id, v)} embarque un casseur · +30 💶`); break;
    case 'gasThrow': sfx.play('gasThrow'); cop(e.id, COP.gas, 0.6); break;
    case 'gasPop': fx && fx.pop(e.x, e.z); sfx.play('gasPop'); setTimeout(() => sfx.play('cough', { vol: near(e.x, e.z) }), 500); break;
    case 'charge': sfx.play('charge'); cop(e.id, COP.charge, 1, true); if (e.id !== S.myId) hud.feed(`⚡ ${nameOf(e.id, v)} charge`); break;
    case 'board': sfx.play('board'); if (e.id !== S.myId) hud.feed(`🚒 ${nameOf(e.id, v)} prend le camion à eau`); break;
    case 'breach': fx && fx.breach(e.x, e.z); sfx.play('breach'); hud.feed(e.k === CK.CAS ? '💥 Un casseur a franchi la grille' : `🚶 Un manifestant passe la grille : « ${pick(BREACH)} »`); break;
    case 'buy': sfx.play('buy'); hud.feed(`🛒 ${nameOf(e.id, v)} achète : ${esc(({ agent: 'un agent par section', casque: 'casques lourds', bouclier: 'boucliers larges', lacry: 'grenades', citerne: 'grande citerne', renfort: 'médiateurs' })[e.k] || e.k)}`); break;
    case 'over': sfx.play('over'); hud.banner('La ligne a cédé', 3, 'warn'); break;
    case 'fly': {
      const n = near(e.x, e.z);
      sfx.play('fly', { vol: n });
      if (flyT <= 0 && n > 0.4) { flyT = 0.5; const line = pick(FLY); hud.say('c' + e.cid, line, 'fly', 1.4); sfx.voice(line, { pitch: 260 + Math.random() * 160, rate: 0.09, vol: 0.25 * n }); }
      if (e.why === 'water') { sfx.play('splash', { vol: n }); if (Math.random() < 0.5) hud.pop(e.x, 1.8, e.z, 'SPLASH !', 'blue'); }
      else if (e.why === 'charge' && Math.random() < 0.6) hud.pop(e.x, 2, e.z, pick(['WHAM !', 'VLAN !', 'BADABOUM !']), 'big');
      break;
    }
    case 'plop': sfx.play('plop', { vol: near(e.x, e.z) }); fx && fx.land(e.x, e.z); if (near(e.x, e.z) > 0.6 && Math.random() < 0.35) hud.pop(e.x, 0.8, e.z, 'PLOF !', 'small'); break;
    case 'chant': { const line = CHANTS[e.s] || CHANTS[0]; hud.say('c' + e.cid, line, 'chant', 2.6); sfx.chant(line, e.n || 10, near(e.x ?? 0, e.z ?? -10)); break; }
    case 'taunt': { const line = TAUNTS[e.s] || TAUNTS[0]; hud.say('c' + e.cid, line, 'taunt', 1.8); sfx.voice(line, { pitch: 300 + Math.random() * 80, rate: 0.08, vol: 0.2 }); break; }
    case 'form': case 'order': break;
  }
}

// ------------------------------------------------------------------ fin, menu
function showEnd(reason) {
  if (S.endShown) return;
  S.endShown = true;
  const v = S.view;
  const ranking = v ? [...v.players].sort((a, b) => b.arrests - a.arrests || a.bav - b.bav) : [];
  screenEl.className = 'screen dim'; screenEl.hidden = false;
  screenEl.innerHTML = endHtml({ wave: v ? v.w : 0, stats: v ? v.st : {}, ranking, canReplay: S.role !== 'guest' && reason !== 'host', embedded: H.embedded, reason });
  hud.show(false);
  const again = $('#btnAgain'); if (again) { again.onclick = () => startRun(); again.focus({ preventScroll: true }); }
  const ex = $('#btnExit'); if (ex) ex.onclick = exitToLobby;
}
// ------------------------------------------------------------------ cinématique du début
// L'hôte tient la phase 'intro' (même durée chez tous) ; chacun déroule sa mise en scène sur une horloge lissée (S.tau).
function skipIntro() { if (!S.inIntro) return; if (S.role === 'guest') send('host', { t: 'skip' }); else if (S.sim) S.sim.skipIntro(); }
const chefName = () => (S.view && S.view.me ? S.view.me.name : 'Chef');
const CUES = [
  [0.05, () => { sfx.play('engine'); }],
  [0.5, () => { hud.caption('PC Opérationnel', 'PC à toutes les sections, vous me recevez ?', true, 1.9); sfx.voice('PC à toutes les sections, vous me recevez', { pitch: 140, rate: 0.085, vol: 0.5, radio: true }); }],
  [2.4, () => { hud.caption(chefName(), 'Cinq sur cinq ! C\'est quoi le problème ?', true, 1.6); sfx.voice('Cinq sur cinq, c\'est quoi le problème', { pitch: 110, rate: 0.085, vol: 0.5, radio: true }); }],
  [4.0, () => { hud.caption('PC Opérationnel', 'Une manif sur l\'avenue… Ils réclament… la sieste ?!', true, 2); sfx.voice('Une manif sur l\'avenue, ils réclament la sieste', { pitch: 150, rate: 0.085, vol: 0.5, radio: true }); }],
  [5.55, () => sfx.play('screech')],
  [6.15, () => { sfx.play('slam'); hud.caption(chefName(), 'Allez, allez ! Tout le monde dehors !', false, 2); sfx.voice('Allez allez, tout le monde dehors', { pitch: 105, rate: 0.09, vol: 0.55 }); }],
  [6.5, () => sfx.play('hopBoing')], [6.8, () => sfx.play('hopBoing')], [7.1, () => sfx.play('hopBoing')], [7.4, () => sfx.play('hopBoing')], [7.7, () => sfx.play('squeak')],
  [8.1, () => { hud.caption(chefName(), 'En position !', false, 1.2); sfx.voice('En position', { pitch: 100, rate: 0.1, vol: 0.6 }); sfx.play('whistle'); }],
  [8.9, () => { hud.caption('La foule', 'SIES-TE ! SIES-TE ! SIES-TE !', false, 2); sfx.chant('SIES-TE ! SIES-TE ! SIES-TE !', 40, 1); }],
  [10.3, () => { hud.caption('La foule', 'ET UN, ET DEUX, ET TROIS CROISSANTS !', false, 1.6); sfx.chant('ET UN, ET DEUX, ET TROIS CROISSANTS', 40, 1); sfx.play('vuvu'); }],
  [11.45, () => { hud.caption('Le casseur', 'Nananère ! Même pas peur !', false, 1.7); sfx.voice('Na na nè re, même pas peur', { pitch: 330, rate: 0.09, vol: 0.55 }); sfx.kazoo(523, sfx.t + 0.05, 0.12, 0.12); sfx.kazoo(440, sfx.t + 0.2, 0.25, 0.12); }],
  [13.1, () => { hud.banner('CRS VS MANIFS<small>Tenez la ligne !</small>', 1.8, 'stamp'); sfx.play('stampHorn'); scene && scene.fx.shake(0.8); }],
];
function cineStep(view, dt) {
  if (view.ph === 'intro') {
    const target = INTRO_T - view.pt;
    if (!S.inIntro) { S.inIntro = true; S.tau = target; S.cue = 0; hud.cine(true); while (S.cue < CUES.length && CUES[S.cue][0] < S.tau - 0.3) S.cue++; }
    S.tau += dt;
    if (Math.abs(S.tau - target) > 0.35) S.tau = target;
    while (S.cue < CUES.length && CUES[S.cue][0] <= S.tau) { try { CUES[S.cue][1](); } catch (e) { console.error(e); } S.cue++; }
  } else if (S.inIntro) { S.inIntro = false; hud.cine(false); }
}

function toggleMenu() {
  if (S.lobby || S.endShown) return;
  S.menu = !S.menu;
  if (!S.menu) { hideScreen(); return; }
  screenEl.className = 'screen dim'; screenEl.hidden = false;
  screenEl.innerHTML = menuHtml({ solo: S.role === 'solo', embedded: H.embedded });
  $('#btnResume').onclick = () => toggleMenu();
  DDVolume.panel($('#btnSettings'), SETTINGS);
  $('#btnQuit').onclick = exitToLobby;
  $('#btnResume').focus({ preventScroll: true });
}

// ------------------------------------------------------------------ boucle
let lastT = performance.now(), aimPt = null;
function loop(now) {
  if (!S.alive) return;
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  step(dt);
}
const EMPTY = { ph: 'wait', pt: 0, w: 0, ten: 0, cr: 0, lv: {}, rf: 0, left: 0, st: {}, tr: { x: 9.5, z: 13, yaw: Math.PI, driver: null, water: 100, spray: 0, aim: Math.PI, cap: 100 }, players: [], agents: [], crowd: [], shots: [], gas: [], me: null };
function aimAt(sx, sy) {
  const me = S.view && S.view.me; if (!scene || !me) return null;
  const g = scene.groundAt(sx, sy); if (!g) return null;
  aimPt = g;
  const ox = me.fl & PF.TRUCK ? S.view.tr.x : me.x, oz = me.fl & PF.TRUCK ? S.view.tr.z : me.z;
  return { yaw: Math.atan2(g.x - ox, g.z - oz), dist: Math.hypot(g.x - ox, g.z - oz) };
}
function step(dt) {
  const blocked = S.lobby || S.endShown || S.menu;
  const raw = input.sample(aimAt);
  S.inp = blocked ? { ...raw, mx: 0, mz: 0, fire: false } : raw;
  let view = null;
  if (S.role !== 'guest' && S.sim) view = hostFrame(dt);
  else if (S.role === 'guest') {
    S.hiT -= dt;
    if (!S.gotHost && S.hiT <= 0) { S.hiT = 1.5; send('host', { t: 'hi' }); }
    if (S.last && !S.lobby) {
      S.sendT += dt;
      if (S.sendT >= 1 / 30) { S.sendT = 0; send('host', { t: 'i', ...S.inp }); }
      const silent = (performance.now() - S.snapAt) / 1000;
      if (S.last.ph !== 'over' && silent > HOST_SILENCE && !S.endShown) { if (!S.warned) { S.warned = true; hud.toast('Liaison avec l\'hôte interrompue…', 4); } if (silent > HOST_GIVEUP) showEnd('host'); }
      else S.warned = false;
    }
    S.predDt = dt;
    view = guestFrame();
  }
  if (!view) { if (scene) scene.frame(EMPTY, dt); sfx.update(dt, {}); return; }
  S.view = view;
  copT -= dt; flyT -= dt; stopCd -= dt;
  // le camion se met à arroser : réplique
  if (view.tr.spray && !S.sprayOn && view.tr.driver != null) cop(view.tr.driver, COP.water, 0.6);
  S.sprayOn = !!view.tr.spray;
  if (view.ph === 'count') { const n = Math.ceil(view.pt); if (n !== S.count && n > 0 && n <= 3) { S.count = n; hud.banner(String(n), 0.8, 'big'); sfx.play('tick'); } }
  if (view.ph === 'over' && !S.endShown) { if (S.prevPh !== 'over') S.overT = 2.2; S.overT -= dt; if (S.overT <= 0) showEnd(); }
  S.prevPh = view.ph;
  // ce qui est à portée de mon chef : de quoi écrire la bonne consigne
  const me = view.me, mine = { down: false, truck: false, nearVan: false };
  if (me && !(me.fl & PF.TRUCK)) {
    mine.down = !(me.fl & PF.CARRY) && view.crowd.some((c) => c.st === CS.DOWN && Math.hypot(c.x - me.x, c.z - me.z) < 1.8);
    mine.truck = view.tr.driver == null && Math.hypot(me.x - view.tr.x, me.z - view.tr.z) < 3.6;
    const dx = Math.max(0, Math.abs(me.x - VAN.x) - VAN.w / 2), dz = Math.max(0, Math.abs(me.z - VAN.z) - VAN.d / 2);
    mine.nearVan = Math.hypot(dx, dz) < 1.8;
  }
  cineStep(view, dt);
  if (scene && stopT > 0 && S.drawn) { stopT -= dt; scene.frame(S.drawn, dt * 0.05, { tau: S.tau }); }
  else if (scene) { S.drawn = view; scene.frame(view, dt, { tau: S.tau, carrying: me && me.fl & PF.CARRY, reticle: input.mode === "keys" && aimPt && me ? aimPt : null }); }
  hud.update(view, dt, { toScreen: scene ? scene.toScreen : () => ({ x: 0, y: 0 }), input, myId: S.myId, mine });
  let near = 0; if (me) for (const c of view.crowd) if (Math.hypot(c.x - me.x, c.z - me.z) < 12) near++;
  sfx.update(dt, { crowd: view.crowd.length, near, water: view.tr.spray, gas: view.gas.filter((g) => g.t > 0).length, siren: (view.tr.driver != null && view.ph === 'wave') || (S.inIntro && S.tau < 6), sirenVol: S.inIntro ? 0.08 : 0.03, tension: view.ten, wave: view.ph === 'wave' });
}
