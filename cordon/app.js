// CRS vs Manifs : démarrage, rôle (solo, hôte, invité), boucle de jeu, réseau par le Hub, réactions aux événements du moteur.
// L'hôte fait tourner le moteur à 60 Hz et diffuse un instantané 15 fois par seconde (et l'état complet toutes les 3 s, pour la reprise) ;
// les invités envoient leurs commandes et affichent tout ~120 ms en retard, sauf leur chef, prédit chez eux (predictMe).
// ?debug expose __cordon · ?autostart · ?nointro · ?seed · ?bots=0..3 · ?wave=n · ?level · ?mode=infini · ?q=basse · ?lag=150
import { Sim, DT, CS, PF, INTRO_T, DASH, SPEED, CARRY_SPEED } from './engine/sim.js';
import { VAN, CK, KINDS, MAP } from './engine/missions.js';
import { decode } from './engine/etat.js';
import { makeBot, botInput } from './engine/bots.js';
import { createScene } from './view/scene.js';
import { Input } from './input.js';
import { Sfx } from './view/sfx.js';
import { HUD, briefingHtml, menuHtml, endHtml } from './view/hud.js';
import { KEYMOUSE } from './view/icones.js';
import { CHANTS, TAUNTS, COP, FLY, PREFET, BOSS_CRIS } from './view/textes.js';

const H = window.HubBridge, QS = new URLSearchParams(location.search), LAG = Math.max(0, Math.min(1000, +QS.get('lag') || 0)), $ = (s) => document.querySelector(s), screenEl = $('#screen');
const INTERP = 0.12, HOST_SILENCE = 2.5, HOST_GIVEUP = 15, MAX_CHEFS = 4, LEVELS = ['facile', 'normal', 'expert'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), pick = (a) => a[(Math.random() * a.length) | 0], store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
const S = { role: 'solo', myId: 0, cfg: null, sim: null, bots: [], runId: 0, lobby: true, menu: false, alive: true, snaps: [], evq: [], last: null, lastDump: null, off: null, endShown: false, reported: false, netEv: [], tick: 0, lastSend: 0, dumpT: 0, sentOver: false, acc: 0, inp: null, sendT: 0, gotHost: false, hiT: 0, snapAt: 0, view: null, prev: null, overT: 0, tau: 0, slow: 0 };
const send = (to, m, o) => { if (LAG) setTimeout(() => H.send(to, m, o), LAG / 2); else H.send(to, m, o); };

// ------------------------------------------------------------------ montage : la police d'abord, elle sert aussi aux panneaux du décor
await Promise.race([Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('600 20px "Barlow Semi Condensed"')]).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
const sfx = new Sfx();
const hud = new HUD({ hold: () => input.toggleHold(), choose: (k) => choose(k) });
let scene = null; try { scene = createScene($('#stage'), { onLost: () => hud.toast('L\'affichage 3D s\'est interrompu : recharge la page', 6) }); } catch (e) { console.error(e); }
const input = new Input(document.body, {
  menu: () => (S.inIntro ? skipIntro() : toggleMenu()), mute: () => { sfx.unlock(); DDVolume.toggle(); }, unlock: () => sfx.unlock(), order: () => sfx.play('order'),
  enter: () => { if (S.inIntro) return skipIntro(); const b = $('#btnGo') || $('#btnAgain'); if (b) b.click(); },
  digit: (n) => { const v = S.view; if (v && v.ph === 'break' && v.me) { const k = v.me.offer[n]; if (k) choose(k); return true; } return false; },
});
input.bindTouchButtons($('#tbtns'));
if (scene) { const q = QS.get('q') || store('cordon_q'); if (q && q !== 'haute') scene.setQuality(['moyenne', 'basse'].includes(q) ? q : 'haute'); }
const SETTINGS = { accent: '#ffcf33', hint: 'Touche <kbd>M</kbd> : couper ou remettre le son. Molette : zoom.', test: () => sfx.play('boing'), sections: [
  { title: 'Graphismes', items: [{ label: 'Qualité', options: [['haute', 'Haute'], ['moyenne', 'Moyenne'], ['basse', 'Basse']], get: () => (scene ? scene.quality : 'haute'), set: (v) => { if (scene) scene.setQuality(v); store('cordon_q', v); S.autoQ = false; } }] },
  { title: 'Commandes', items: [{ keys: [['Marcher', '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches', 'stick gauche'], ['Viser', 'souris', 'stick droit'], ['Coup de bouclier · lancer · arroser', 'clic gauche', 'RT'], ['Attraper · lancer · monter dans le camion', 'clic droit ou <kbd>E</kbd>', 'A'], ['Percée', '<kbd>Espace</kbd>', 'B'], ['Charge de la section', '<kbd>C</kbd>', 'Y'], ['Fumigène', '<kbd>F</kbd>', 'LB'], ['Tenir la position / suivre', '<kbd>R</kbd>', 'RB'], ['Formations : ligne, coin, cercle', '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>', 'croix'], ['Pause', '<kbd>Échap</kbd>', 'Start']] }] },
] };
$('#btnSet').innerHTML = DDVolume.ICON; DDVolume.panel($('#btnSet'), SETTINGS);
input.listen($('#btnMenu'), 'click', () => toggleMenu()); input.listen($('#btnSkip'), 'click', () => skipIntro());
input.listen(document, 'visibilitychange', () => { if (document.hidden && S.role === 'solo' && S.sim && !S.menu && !S.endShown && !S.lobby && !QS.has('debug')) toggleMenu(); });
let raf = 0;
function teardown() { if (!S.alive) return; S.alive = false; cancelAnimationFrame(raf); input.dispose(); scene && scene.dispose(); sfx.dispose(); removeEventListener('pagehide', teardown); }
addEventListener('pagehide', teardown);
function exitToLobby() { if (!H.embedded) { location.reload(); return; } teardown(); H.exit(); }

// ------------------------------------------------------------------ réglages et joueurs
function readCfg(settings = {}) {
  let saved = {}; try { saved = JSON.parse(store('cordon_cfg') || '{}'); } catch (e) {}
  const s = H.embedded ? { ...settings, ...Object.fromEntries(QS) } : { ...saved, ...Object.fromEntries(QS) };
  return { bots: clamp(Number.isFinite(+s.bots) && s.bots !== undefined ? +s.bots | 0 : H.embedded ? 0 : 1, 0, 3), level: LEVELS.includes(s.level) ? s.level : 'normal', mode: s.mode === 'infini' ? 'infini' : 'campagne' };
}
const PALETTE = ['#2b8cff', '#ffb52e', '#ef4a5a', '#2fbf71', '#b45cff', '#ff8a2a'], BOT_NAMES = ['Brigadier Lune', 'Major Pivert', 'Lieutenant Gaufre'], okC = (c) => /^#[0-9a-f]{6}$/i.test(c);
const localProfile = () => { const g = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }; return { name: String(g('dd_name', '') || 'Chef').slice(0, 12), color: g('dd_color', PALETTE[0]) }; };
const humans = () => (!H.embedded ? [localProfile()].map((p) => ({ id: 0, name: p.name, color: okC(p.color) ? p.color : PALETTE[0] })) : H.players.map((p, i) => ({ id: p.id, name: p.name, color: okC(p.color) ? p.color : PALETTE[i % 6] })));
const isReady = (id) => id === S.myId || !H.embedded || H.readyMap[id] === 'cordon', squad = () => humans().map((p) => ({ ...p, me: p.id === S.myId, ready: isReady(p.id) })), botCount = () => Math.max(0, Math.min(S.cfg.bots, MAX_CHEFS - squad().filter((p) => p.ready).length));
const hasGuests = () => H.embedded && H.players.length > 1, bestKey = () => `cordon_best_${S.cfg.mode}_${S.cfg.level}`;

function boot(info) {
  S.role = H.embedded ? info.role : 'solo'; S.myId = H.embedded ? info.myId : 0; S.cfg = readCfg(info.settings || {});
  H.on('msg', (from, m) => { if (LAG) setTimeout(() => onMsg(from, m), LAG / 2); else onMsg(from, m); }); H.on('roster', onRoster); if (H.embedded) H.signalReady();
  if (!scene) { showNoGL(); H.shown && H.shown(); return; }
  showBriefing(); if (S.role === 'guest') send('host', { t: 'hi' });
  scene.ready.then(() => { S.loaded = true; H.shown && H.shown(); if (QS.has('autostart') && S.role !== 'guest') startRun(); else showBriefing(); }).catch((e) => { console.error(e); showNoGL(); H.shown && H.shown(); });
  raf = requestAnimationFrame(loop);
  if (QS.has('debug')) window.__cordon = { S, scene, input, hud, sfx, teardown, run: (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) step(1 / 60); } };
}
if (H.embedded) H.on('init', boot); else boot({});

function showNoGL() { screenEl.hidden = false; screenEl.className = 'screen dim'; screenEl.innerHTML = `<div class="nogl"><p>Ton navigateur n'arrive pas à afficher la 3D de ce jeu.</p>${H.embedded ? '<button class="btn" id="btnExit">Retour au salon</button>' : ''}</div>`; const b = $('#btnExit'); if (b) b.onclick = exitToLobby; }
function showBriefing() {
  if (!S.lobby) return; screenEl.className = 'screen'; screenEl.hidden = false; hud.show(false);
  screenEl.innerHTML = briefingHtml({ role: S.role, squad: squad(), cfg: S.cfg, embedded: H.embedded, bots: botCount(), best: +store(bestKey()) || 0 });
  const go = $('#btnGo'); if (go) { if (!S.loaded) { go.disabled = true; go.textContent = 'Chargement…'; } go.onclick = () => { sfx.unlock(); startRun(); }; go.focus({ preventScroll: true }); }
  const ex = $('#btnExit'); if (ex) ex.onclick = exitToLobby;
  for (const b of screenEl.querySelectorAll('.seg button')) b.onclick = () => { const { k, v } = b.dataset; S.cfg[k] = k === 'bots' ? +v : v; store('cordon_cfg', JSON.stringify(S.cfg)); sfx.unlock(); sfx.play('click'); showBriefing(); };
}
function hideScreen() { screenEl.hidden = true; screenEl.innerHTML = ''; S.menu = false; hud.show(true); }
function freshRun() { S.lobby = false; S.endShown = false; S.prev = null; S.overT = 0; S.stop = 0; S.slow = 0; S.record = false; hud.clear(); hideScreen(); }

// ------------------------------------------------------------------ hôte
function startRun() {
  if (S.role === 'guest' || !S.loaded) return;
  const sim = new Sim({ seed: QS.has('seed') ? +QS.get('seed') : (Math.random() * 2 ** 31) | 0, level: S.cfg.level, endless: S.cfg.mode === 'infini' });
  for (const p of squad()) if (p.ready && sim.players.size < MAX_CHEFS) sim.addPlayer(p);
  S.bots = []; for (let i = 0, n = botCount(); i < n; i++) S.bots.push(makeBot(sim, sim.addPlayer({ id: -1 - i, name: BOT_NAMES[i], color: PALETTE.find((c) => ![...sim.players.values()].some((p) => p.color.toLowerCase() === c)) || PALETTE[i + 1] }), S.cfg.level));
  const at = Math.max(1, +QS.get('wave') || 1), intro = !QS.has('nointro') && at === 1 && !(S.played && S.role === 'solo');
  Object.assign(S, { sim, runId: Date.now(), reported: false, netEv: [], acc: 0, tick: 0, lastSend: -9, sentOver: false, dumpT: 0, played: true }); freshRun(); sim.start({ intro, at });
  if (H.embedded) send('all', { t: 'go', run: S.runId });
}
function hostFrame(dt) {
  const sim = S.sim, frameEv = []; if (!(S.menu && S.role === 'solo')) S.acc += Math.min(0.1, dt) * (S.slow > 0 && !hasGuests() ? 0.3 : 1);
  while (S.acc >= DT) {
    S.acc -= DT; if (S.inp) sim.setInput(S.myId, S.inp);
    for (const b of S.bots) { sim.setInput(b.p.id, botInput(sim, b, DT)); if (sim.ph === 'break' && !b.p.ready && sim.pt < 16.5) sim.choose(b.p.id, b.p.offer[0]); }
    sim.step(DT); const ev = sim.drainEvents(); frameEv.push(...ev); if (hasGuests()) S.netEv.push(...ev); S.tick++;
  }
  const snap = sim.snapshot(); snap.run = S.runId; const final = sim.ph === 'over' && !S.sentOver;
  if (hasGuests() && (S.tick - S.lastSend >= 4 || final)) {
    S.lastSend = S.tick; if (final) S.sentOver = true; send('all', { t: 's', s: snap }, { volatile: !final });
    if (S.netEv.length) send('all', { t: 'e', run: snap.run, ts: snap.t, e: S.netEv }); S.netEv = [];
    if ((S.dumpT -= 4 * DT) <= 0) { S.dumpT = 3; send('all', { t: 'k', run: S.runId, d: sim.dump() }); }
  }
  S.last = snap; const view = decode(snap, snap, 0, S.myId); for (const e of frameEv) react(e, view); if (sim.ph === 'over') report(sim); return view;
}
function onRoster() {
  if (!S.alive) return; if (S.role === 'guest' && H.info.role === 'host') becomeHost(); if (S.lobby) { showBriefing(); return; } if (S.role !== 'host' || !S.sim) return;
  const sim = S.sim, ids = new Set(H.players.map((p) => p.id));
  for (const p of [...sim.players.values()]) if (!p.bot && p.id !== S.myId && (!ids.has(p.id) || !isReady(p.id))) sim.removePlayer(p.id);
  for (const p of squad()) if (p.ready && !sim.players.has(p.id) && sim.players.size < MAX_CHEFS) { sim.addPlayer(p); send(p.id, { t: 'go', run: S.runId }); }
}
// le Hub a désigné ce joueur comme nouvel hôte : la partie repart du dernier état complet reçu
function becomeHost() {
  S.role = 'host'; S.snaps = []; S.evq = []; const d = S.lastDump;
  if (d && d.ph !== 'over' && !S.lobby) try {
    const sim = Sim.restore(d), ids = new Set(H.players.map((p) => p.id)); S.bots = [];
    for (const p of [...sim.players.values()]) { if (p.id < 0) S.bots.push(makeBot(sim, p, S.cfg.level)); else if (!ids.has(p.id)) sim.removePlayer(p.id); }
    Object.assign(S, { sim, acc: 0, tick: 0, lastSend: -99, dumpT: 0 }); hud.toast('Tu deviens l\'hôte : la partie continue', 3); return;
  } catch (e) { console.error(e); }
  S.sim = null; S.lobby = true; S.endShown = false; showBriefing();
}
function report(sim) {
  if (S.reported || S.role === 'guest') return; S.reported = true; if (!H.embedded) return; const R = sim.ranking();
  H.report({ id: `cordon-${S.runId}-${R.filter((p) => !p.bot).map((p) => p.id).join('.')}`, mode: sim.win ? 'Campagne terminée' : `Mission ${sim.wave}`, players: R.map((p, k) => ({ id: p.bot ? null : p.id, name: p.name, color: p.color, bot: !!p.bot, rank: k + 1, score: p.score })) });
}
function choose(k) { const me = S.view && S.view.me; if (!me || me.fl & PF.READY) return; hud.pick(k); sfx.play('buy'); if (S.role === 'guest') send('host', { t: 'pk', k }); else if (S.sim) S.sim.choose(S.myId, k); }

// ------------------------------------------------------------------ messages
function onMsg(from, m) {
  if (!S.alive || !m || typeof m !== 'object') return;
  if (S.role !== 'guest') { // `from` vient du Hub : c'est la seule identité fiable
    if (m.t === 'hi') { if (!S.lobby && S.sim) send(from, { t: 'go', run: S.runId }); } else if (!S.sim) return; else if (m.t === 'i') S.sim.setInput(from, cleanInput(m)); else if (m.t === 'pk' && typeof m.k === 'string') S.sim.choose(from, m.k); else if (m.t === 'skip') S.sim.skipIntro(); return;
  }
  if (from !== H.info.hostId) return; S.gotHost = true; S.snapAt = performance.now();
  if (m.t === 'go') { if (S.lobby || S.endShown) freshRun(); } else if (m.t === 's' && m.s) receiveSnap(m.s); else if (m.t === 'e' && Array.isArray(m.e)) { if (!S.lobby && S.last && m.run === S.last.run) for (const e of m.e) S.evq.push({ t: m.ts, e }); } else if (m.t === 'k' && m.d) S.lastDump = m.d;
}
function cleanInput(m) {
  const n = (v, a, b) => (Number.isFinite(+v) ? clamp(+v, a, b) : 0), o = { mx: n(m.mx, -1, 1), mz: n(m.mz, -1, 1), form: clamp(m.form | 0, 0, 2), hold: !!m.hold, fire: !!m.fire }; for (const k of ['sc', 'dc', 'ec', 'gc', 'cc']) o[k] = m[k] | 0;
  if (Number.isFinite(m.ay)) o.ay = m.ay; if (Number.isFinite(m.ad)) o.ad = clamp(m.ad, 0, 30); return o;
}

// ------------------------------------------------------------------ invité
function receiveSnap(s) {
  const now = performance.now() / 1000; if (S.lobby || (S.last && s.run !== S.last.run)) { freshRun(); S.snaps = []; S.evq = []; S.off = null; }
  const o = now - s.t; if (S.off == null || o < S.off || Math.abs(o - S.off) > 1) S.off = o; else S.off += (o - S.off) * 0.02;
  S.snaps.push(s); if (S.snaps.length > 12) S.snaps.shift(); S.last = s;
}
// L'invité déplace son chef tout de suite (mêmes vitesses que le moteur, percée comprise), puis le recale en douceur sur l'hôte.
function predictMe(view, dt) {
  const me = view.me, last = S.last && S.last.P.find((r) => r[0] === S.myId), inp = S.inp || {};
  if (!me || !last || (view.ph !== 'wave' && view.ph !== 'title') || me.fl & (PF.TRUCK | PF.STUN)) { S.pred = null; return; }
  const sx = last[1] / 100, sz = last[2] / 100; if (!S.pred || Math.hypot(S.pred.x - sx, S.pred.z - sz) > 6) S.pred = { x: sx, z: sz, vx: 0, vz: 0, dc: inp.dc | 0, d: 0, cd: 0 };
  const P = S.pred, mx = +inp.mx || 0, mz = +inp.mz || 0, l = Math.hypot(mx, mz), sp = (me.fl & PF.CARRY ? CARRY_SPEED : SPEED) * (1 + 0.14 * (me.perks.rollers || 0)); P.cd -= dt;
  if ((inp.dc | 0) > P.dc) { P.dc = inp.dc | 0; if (P.cd <= 0 && me.dashCd < 0.05) { P.d = DASH.t * (1 + 0.25 * (me.perks.rollers || 0)); P.cd = 1.5; const yaw = inp.ay ?? me.yaw; P.dx = l > 0.15 ? mx / l : Math.sin(yaw); P.dz = l > 0.15 ? mz / l : Math.cos(yaw); } }
  if (P.d > 0) { P.d -= dt; P.vx = P.dx * DASH.v; P.vz = P.dz * DASH.v; me.fl |= PF.DASH; if (P.d <= 0) { P.vx *= 0.35; P.vz *= 0.35; } } else { const k = Math.min(1, dt * 14); P.vx += (mx * sp - P.vx) * k; P.vz += (mz * sp - P.vz) * k; }
  P.x += P.vx * dt; P.z += P.vz * dt; const ex = sx + P.vx * 0.1 - P.x, ez = sz + P.vz * 0.1 - P.z, err = Math.hypot(ex, ez); if (err > 0.2 && P.cd < 1.1) { const c = Math.min(1, dt * (err > 1.5 ? 7 : 3)); P.x += ex * c; P.z += ez * c; }
  me.x = P.x = clamp(P.x, -MAP.W + 0.45, MAP.W - 0.45); me.z = P.z = clamp(P.z, -23, MAP.SOUTH - 0.45); if (Number.isFinite(inp.ay)) me.yaw = inp.ay;
}
function guestFrame(dt) {
  if (!S.snaps.length) return null; const rt = performance.now() / 1000 - S.off - INTERP; let a = S.snaps[0], b = S.snaps[S.snaps.length - 1];
  for (let i = 0; i < S.snaps.length - 1; i++) if (S.snaps[i].t <= rt && S.snaps[i + 1].t >= rt) { a = S.snaps[i]; b = S.snaps[i + 1]; break; } if (rt >= b.t) a = b;
  const view = decode(a, b, a === b ? 0 : clamp((rt - a.t) / (b.t - a.t), 0, 1), S.myId); predictMe(view, dt);
  const due = S.evq.filter((x) => x.t <= rt + 0.001); S.evq = S.evq.filter((x) => x.t > rt + 0.001); for (const x of due) react(x.e, view); return view;
}

// ------------------------------------------------------------------ réactions : effets, sons, bulles
const cool = {}; const every = (k, t) => { const n = performance.now() / 1000; if (n < (cool[k] || 0)) return false; cool[k] = n + t; return true; };
function hitStop(t) { if (every('stop', 0.14)) S.stop = Math.max(S.stop || 0, t); }
function cop(id, k, ch = 1) { if (Math.random() < ch && every('cop', 2.2)) { const l = pick(COP[k]); hud.say('p' + id, l, 'cop', 1.5); sfx.voice(l, { pitch: id === S.myId ? 105 : 128, rate: 0.09, vol: id === S.myId ? 0.32 : 0.15 }); } }
function phone(k, force) { if (force ? every('tel', 1.5) : every('tel', 7)) { const l = pick(PREFET[k]); hud.prefet(l); sfx.voice(l, { pitch: 165, rate: 0.075, vol: 0.22, radio: true, max: 10 }); } }
function react(e, v) {
  if (!scene) return; const fx = scene.fx, me = v.me, mine = e.id === S.myId || e.by === S.myId, near = (x, z) => (me ? clamp(1.1 - Math.hypot(x - me.x, z - me.z) / 24, 0.12, 1) : 0.6), n = e.x !== undefined ? near(e.x, e.z) : 1, who = v.players.find((p) => p.id === (e.id ?? e.by));
  switch (e.e) {
    case 'title': hud.title(e.n, e.q, e.moved); sfx.play('stampHorn'); break;
    case 'wave': sfx.play('whistle'); break;
    case 'boss': hud.bossCard(e.k); sfx.play('airraid'); break;
    case 'cleared': hud.big('Mission accomplie !', 'vert'); sfx.play('cleared'); fx.confetti(); phone('bien', true); break;
    case 'perk': if (e.id !== S.myId) sfx.play('click'); break;
    case 'bash': { if (who) fx.swipe(who.x, who.z, who.yaw, who.color, 2.7 + 0.5 * (who.perks.mousse || 0)); sfx.play('whoosh', { vol: mine ? 1 : 0.3 }); if (e.n) { sfx.play('boing', { vol: mine ? 0.9 : 0.3 }); fx.hit(e.x, e.z, Math.min(2, 0.6 + e.n * 0.25)); if (mine) { fx.shake(0.22 + Math.min(0.3, e.n * 0.06)); hitStop(e.n > 2 ? 0.055 : 0.03); if (e.n >= 3) hud.pop(e.x, 1.8, e.z, pick(['BAM !', 'PAF !', 'VLAN !'])); cop(e.id, 'bash', 0.12); } } break; }
    case 'dash': sfx.play('dash', { vol: mine ? 1 : 0.35 }); fx.dust(e.x, e.z, 10, 4); cop(e.id, 'dash', 0.2); break;
    case 'charge': sfx.play('charge'); cop(e.id, 'charge'); fx.ring(e.x, e.z, 4, '#ffffff'); break;
    case 'tap': sfx.play('tap', { vol: n * 0.5 }); fx.hit(e.x, e.z, 0.4); break;
    case 'hit': sfx.play('bonk', { vol: n * (e.by === S.myId ? 0.9 : 0.4) }); fx.hit(e.x, e.z, e.k === CK.BRUTE ? 1.5 : 1); break;
    case 'down': fx.ko(e.x, e.z); sfx.play('down', { vol: n }); if (mine) { hitStop(0.09); fx.shake(0.45); hud.pop(e.x, 2.2, e.z, 'K.O.', 'xl'); } break;
    case 'megaOut': hud.pop(e.x, 3, e.z, 'Meneur à terre !', 'vert'); break;
    case 'dizzy': hud.pop(e.x, 2.8, e.z, 'Sonné !'); sfx.play('tweet'); break;
    case 'tell': sfx.play('growl', { vol: n }); if (every('melee', 3)) hud.say('c' + e.cid, pick(TAUNTS[2]), 'bad', 1); break;
    case 'grab': sfx.play('grab'); cop(e.id, 'grab', 0.35); break;
    case 'escape': if (mine) hud.toast('Il s\'est débattu : lance-le plus vite !'); break;
    case 'throw': sfx.play('throwP', { vol: mine ? 1 : 0.4 }); cop(e.id, 'throw', 0.3); break;
    case 'impact': fx.ring(e.x, e.z, 2.8, '#ffffff'); fx.dust(e.x, e.z, 12, 4); fx.shake(0.4 * n); sfx.play('impact', { vol: n }); break;
    case 'pts': if (mine) { const big = /STRIKE|TROIS|BOSS|CONTRE|PARADE|MINISTRE/.test(e.label); if (e.label !== 'K.O.') hud.pop(e.x, big ? 3.4 : 2.8, e.z, `${e.label} +${e.n}`, big ? 'xl pts' : 'pts vert'); if (e.label === 'STRIKE') { sfx.play('strike'); hitStop(0.08); fx.shake(0.5); } } break;
    case 'arrest': fx.arrest(e.far); sfx.play(e.far ? 'swish' : 'arrest'); if (e.far) { if (mine) { hud.big('Panier !', 'vert', 0.9); S.slow = 0.35; } phone('panier'); } break;
    case 'comboEnd': if (mine && e.n >= 12) hud.toast(`Belle série : ${e.n} d'affilée`); break;
    case 'anger': hud.hurt(); sfx.play(e.why === 'percee' ? 'breach' : 'bavure', { vol: 0.8 }); if (e.x !== undefined) { fx.breach(e.x, e.z); hud.pop(e.x, 2.4, Math.min(e.z, 13), `−${Math.round(e.n)}`, 'rouge'); } phone(PREFET[e.why] ? e.why : 'percee', true); break;
    case 'mamie': hud.pop(e.x, 2.6, 13, 'Mamie est passée +150', 'vert'); sfx.play('cleared'); phone('bien', true); break;
    case 'sac': hud.say('c' + e.cid, 'Malotru !', '', 1.8); sfx.play('bonk'); hud.pop(e.x, 2.2, e.z, 'COUP DE SAC !', 'rouge'); break;
    case 'chefDown': fx.hit(e.x, e.z, 1.5); sfx.play('agentDown', { vol: n }); if (e.id === S.myId) { fx.shake(0.8); hud.hurt(); cop(e.id, 'stun'); } break;
    case 'agentDown': fx.hit(e.x, e.z); if (every('ag', 0.12)) sfx.play('agentDown', { vol: n * 0.5 }); break;
    case 'block': fx.block(e.x, e.z); sfx.play('block', { vol: n * 0.7 }); break;
    case 'stone': sfx.play('throw', { vol: n }); break; case 'land': fx.dust(e.x, e.z, 3, 1.5); sfx.play('stone', { vol: n * 0.4 }); break; case 'splat': fx.splat(e.x, e.z); sfx.play('splat', { vol: n }); break;
    case 'fly': if (e.why === 'water') { if (every('spl', 0.1)) sfx.play('splash', { vol: n * 0.6 }); } else if (every('fly', 0.09)) sfx.play('fly', { vol: n * 0.5 }); if (n > 0.5 && every('cri', 1.6)) { const l = pick(FLY); hud.say('c' + e.cid, l, '', 1); sfx.voice(l, { pitch: 240 + Math.random() * 160, rate: 0.085, vol: 0.2 * n }); } break;
    case 'plop': fx.land(e.x, e.z); if (every('plop', 0.08)) sfx.play('plop', { vol: n * 0.5 }); break;
    case 'gasThrow': sfx.play('gasThrow'); break; case 'gasPop': fx.pop(e.x, e.z); sfx.play('gasPop'); setTimeout(() => sfx.play('cough', { vol: n }), 600); break;
    case 'board': sfx.play('board'); break; case 'woof': sfx.play('woof', { vol: n }); break; case 'vole': hud.pop(e.x, 2.4, e.z, 'Au voleur !', 'rouge'); sfx.play('squeak'); break; case 'klaxon': sfx.play('klaxon'); hud.pop(e.x, 2.8, e.z, 'TUT TUT !'); break; case 'vip': hud.big('Le ministre est passé !', 'vert'); sfx.play('cleared'); break;
    case 'bossTell': sfx.play(e.k === 'tracteur' ? 'rev' : e.k === 'sono' ? 'charge2' : 'squash'); if (every('bcri', 6)) { const l = pick(BOSS_CRIS[e.k]); hud.say('b', l, 'boss', 1.8); sfx.voice(l, { pitch: e.k === 'canard' ? 300 : 82, rate: 0.11, vol: 0.5 }); } break;
    case 'bossGo': sfx.play(e.k === 'sono' ? 'drop' : e.k === 'canard' ? 'boing2' : 'engine2'); if (e.k === 'sono') fx.shake(0.9); break;
    case 'bossLand': fx.shake(1); fx.ring(e.x, e.z, 4.4, '#ffe14d', 0.5); fx.dust(e.x, e.z, 26, 7); sfx.play('squeakBig'); sfx.play('impact'); break;
    case 'bossStuck': hud.pop(e.x, 4.6, e.z, 'Il a calé : tapez !', 'vert'); sfx.play('stall'); fx.shake(0.7); break; case 'foin': fx.foin(e.x, e.z); break;
    case 'bossHit': if (every('bh', 0.05)) { fx.hit(e.x, e.z + 1.6, e.n > 3 ? 2.4 : 1.3); sfx.play(v.boss && v.boss.k === 'canard' ? 'squeak' : 'clang', { vol: 0.7 }); if (mine && e.n >= 4) { fx.shake(0.6); hud.pop(e.x, 3.6, e.z, e.weak ? 'CRITIQUE !' : 'BOUM !', 'xl'); } } break;
    case 'bossDown': S.slow = 1.1; fx.shake(1); fx.boom(e.x, 2, e.z); sfx.play('boom'); sfx.play(e.k === 'canard' ? 'deflate' : 'stall'); hud.big('Boss vaincu !', '', 2); break;
    case 'chant': { const l = CHANTS[e.s % CHANTS.length]; hud.say('c' + e.cid, l, 'chant', 2.4); sfx.chant(l, e.n, 0.42 * n); break; }
    case 'taunt': { const L = TAUNTS[e.k] || TAUNTS[1], l = L[e.s % L.length]; hud.say('c' + e.cid, l, e.k === CK.MAMIE ? '' : 'bad', 1.8); sfx.voice(l, { pitch: e.k === CK.BRUTE ? 90 : e.k === CK.MAMIE ? 330 : 270, rate: 0.08, vol: 0.16 * n }); break; }
    case 'over': sfx.play(e.win ? 'win' : 'over'); if (e.win) { fx.confetti(); S.slow = 1; } else hud.big('C\'est fini…', 'rouge', 2); break;
  }
}

// ------------------------------------------------------------------ cinématique : l'hôte tient la phase, chacun déroule la sienne sur S.tau
function skipIntro() { if (!S.inIntro) return; if (S.role === 'guest') send('host', { t: 'skip' }); else if (S.sim) S.sim.skipIntro(); }
const chef = () => (S.view && S.view.me ? S.view.me.name : 'Chef'), radio = (w, l, t, d) => { hud.caption(w, l, true, d); sfx.voice(l, { pitch: t, rate: 0.082, vol: 0.45, radio: true, max: 22 }); };
const CUES = [
  [0.05, () => sfx.play('engine')], [0.4, () => radio('Central', 'Central à toutes les sections, vous me recevez ?', 140, 1.9)], [2.4, () => radio(chef(), 'Cinq sur cinq. C\'est quoi, le problème ?', 110, 1.6)], [4, () => radio('Central', 'Une manif sur l\'avenue. Ils réclament… la sieste ?', 150, 2.1)],
  [5.5, () => sfx.play('screech')], [6.15, () => { sfx.play('slam'); hud.caption(chef(), 'Tout le monde dehors !', false, 1.8); sfx.voice('Tout le monde dehors', { pitch: 105, rate: 0.09, vol: 0.5 }); }], ...[6.4, 6.65, 6.9, 7.15, 7.4].map((t) => [t, () => sfx.play('hopBoing')]),
  [8.1, () => { hud.caption(chef(), 'En position !', false, 1); sfx.voice('En position', { pitch: 100, rate: 0.1, vol: 0.55 }); sfx.play('whistle'); }], [8.9, () => { hud.caption('La foule', 'Sies-te ! Sies-te ! Sies-te !', false, 1.6); sfx.chant('Sies-te ! Sies-te ! Sies-te !', 40, 1); }], [10.5, () => sfx.play('vuvu')],
  [11.4, () => { hud.caption('Un casseur', 'Nananère ! Même pas peur !', false, 1.7); sfx.voice('Na na nère, même pas peur', { pitch: 320, rate: 0.09, vol: 0.5 }); }],
];
function cineStep(v, dt) {
  if (v.ph === 'intro') { const target = INTRO_T - v.pt; if (!S.inIntro) { S.inIntro = true; S.tau = target; S.cue = CUES.filter((c) => c[0] < target - 0.3).length; hud.cine(true); } S.tau += dt; if (Math.abs(S.tau - target) > 0.35) S.tau = target; while (S.cue < CUES.length && CUES[S.cue][0] <= S.tau) CUES[S.cue++][1](); }
  else if (S.inIntro) { S.inIntro = false; hud.cine(false); }
}

// ------------------------------------------------------------------ fin, menu
function showEnd(reason) {
  if (S.endShown) return; S.endShown = true; const v = S.view, my = v && v.me ? v.me.score : 0; if (!reason && my > (+store(bestKey()) || 0)) { store(bestKey(), my); S.record = true; }
  screenEl.className = 'screen dim'; screenEl.hidden = false; hud.show(false); screenEl.innerHTML = endHtml({ v, win: v && v.win, canReplay: S.role !== 'guest' && reason !== 'host', embedded: H.embedded, reason, record: S.record });
  const a = $('#btnAgain'); if (a) { a.onclick = () => startRun(); a.focus({ preventScroll: true }); } const ex = $('#btnExit'); if (ex) ex.onclick = exitToLobby;
}
function toggleMenu() {
  if (S.lobby || S.endShown) return; S.menu = !S.menu; if (!S.menu) { hideScreen(); return; }
  screenEl.className = 'screen dim'; screenEl.hidden = false; screenEl.innerHTML = menuHtml({ solo: S.role === 'solo', embedded: H.embedded }); $('#btnResume').onclick = () => toggleMenu(); DDVolume.panel($('#btnSettings'), SETTINGS); $('#btnQuit').onclick = exitToLobby; $('#btnResume').focus({ preventScroll: true });
}

// ------------------------------------------------------------------ boucle
let lastT = performance.now(), aimPt = null;
const LOBBY = (() => { const s = new Sim({ seed: 3 }); s.addPlayer({ id: 0, name: '', color: PALETTE[0] }); s.start(); s.startWave(); return s; })(); // derrière l'accueil, une partie tourne toute seule
const lobbyBot = makeBot(LOBBY, LOBBY.players.get(0), 'expert');
function loop(now) { if (!S.alive) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - lastT) / 1000); watchFps((now - lastT) / 1000); lastT = now; step(dt); }
// trop lent plusieurs secondes de suite : on baisse la qualité d'un cran (sauf choix du joueur)
let slowT = 0; S.autoQ = !store('cordon_q') && !QS.has('q');
function watchFps(d) { if (!S.autoQ || !S.loaded || S.lobby || document.hidden || d > 0.5) return; slowT = Math.max(0, slowT + (d > 0.027 ? d : -d * 0.6)); if (slowT > 4) { slowT = 0; const q = scene.quality === 'haute' ? 'moyenne' : scene.quality === 'moyenne' ? 'basse' : ''; if (q) scene.setQuality(q); else S.autoQ = false; } }
function aimAt(sx, sy) { const me = S.view && S.view.me, g = me && scene && scene.groundAt(sx, sy); if (!g) return null; aimPt = g; const o = me.fl & PF.TRUCK ? S.view.tr : me; return { yaw: Math.atan2(g.x - o.x, g.z - o.z), dist: Math.hypot(g.x - o.x, g.z - o.z) }; }
function step(dt) {
  const raw = input.sample(aimAt), blocked = S.lobby || S.endShown || S.menu || (S.view && S.view.ph === 'break'); S.inp = blocked ? { ...raw, mx: 0, mz: 0, fire: false } : raw;
  if (blocked) { S.hold0 ??= { ...input.c }; for (const k in S.hold0) S.inp[k] = input.c[k] = S.hold0[k]; } else S.hold0 = null; // un clic dans un menu n'est pas un coup de bouclier
  if (S.slow > 0) S.slow -= dt; let v = null;
  if (S.role !== 'guest' && S.sim && !S.lobby) v = hostFrame(dt);
  else if (S.role === 'guest') {
    if (!S.gotHost && (S.hiT -= dt) <= 0) { S.hiT = 1.5; send('host', { t: 'hi' }); }
    if (S.last && !S.lobby) { if ((S.sendT += dt) >= 1 / 30) { S.sendT = 0; send('host', { t: 'i', ...S.inp }); } const mute = (performance.now() - S.snapAt) / 1000; if (S.last.ph !== 'over' && mute > HOST_SILENCE && !S.endShown) { if (!S.warned) { S.warned = true; hud.toast('L\'hôte ne répond plus…', 4); } if (mute > HOST_GIVEUP) showEnd('host'); } else S.warned = false; v = guestFrame(dt); }
  }
  if (!v) { if (scene && S.loaded) { LOBBY.setInput(0, botInput(LOBBY, lobbyBot, dt)); LOBBY.step(Math.min(DT * 1.5, dt)); LOBBY.pat = 100; LOBBY.drainEvents(); if (LOBBY.ph === 'break') LOBBY.title(); const s = LOBBY.snapshot(), w = decode(s, s, 0, 0); scene.frame({ ...w, me: null }, dt, { shot: [[8, 5.5, 13], [-1, 1, -3]] }); } sfx.update(dt, {}); return; }
  S.view = v; cineStep(v, dt); if (v.ph === 'over' && !S.endShown) { S.overT += dt; if (S.overT > (v.win ? 3.4 : 2.6)) showEnd(); }
  // conseils au bon moment
  const me = v.me, hints = { grab: false, text: '' }, k = (a, b) => (input.mode === 'touch' ? '' : `<kbd>${input.mode === 'pad' ? b : a}</kbd>`);
  if (me && !(me.fl & PF.TRUCK)) {
    if (me.fl & PF.CARRY) hints.text = v.w < 3 ? `${k(KEYMOUSE.l, 'RT')} Vise le fourgon et lance !` : ''; else { const d = v.crowd.find((c) => c.st === CS.DOWN && c.y < 0.3 && KINDS[c.k].bad && Math.hypot(c.x - me.x, c.z - me.z) < 2.3); hints.grab = !!d; if (d && v.w < 4) hints.text = `${k(KEYMOUSE.r, 'A')} Attrape-le !`; else if (v.tr.driver == null && Math.hypot(me.x - v.tr.x, me.z - v.tr.z) < 3.4) hints.text = `${k('E', 'A')} Prendre le camion à eau`; }
  } else if (me && v.tr.water < 6) hints.text = 'Citerne vide : attends qu\'elle se remplisse';
  if (scene) { const ui = { tau: S.tau, aim: input.mode === 'keys' ? aimPt : null, ad: S.inp.ad, carrying: me && me.fl & PF.CARRY }; if (S.stop > 0 && S.prev) { S.stop -= dt; scene.frame(S.prev, dt * 0.05, ui); } else { S.prev = v; scene.frame(v, S.slow > 0 ? dt * 0.4 : dt, ui); } hud.update(v, dt, { at: scene.toScreen, input, hints }); }
  if (v.pat < 25 && v.ph === 'wave' && every('bas', 14)) phone('bas', true); let near = 0; if (me) for (const c of v.crowd) if (Math.hypot(c.x - me.x, c.z - me.z) < 12) near++;
  sfx.update(dt, { crowd: v.crowd.length, near, water: v.tr.spray, gas: v.gas.filter((g) => g.t > 0).length, siren: S.inIntro && S.tau < 6 ? 0.07 : v.tr.driver != null && v.ph === 'wave' ? 0.02 : 0, danger: 1 - v.pat / 100, mode: S.menu && S.role === 'solo' ? '' : v.boss && v.ph === 'wave' ? 'boss' : v.ph === 'wave' ? 'jeu' : v.ph === 'break' || v.ph === 'title' ? 'calme' : '', q: v.q });
}
