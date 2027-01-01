// Arcadia Casino : démarrage, marche dans la salle, machines à sous, porte-monnaie et classement du salon.
// Chaque joueur tient son porte-monnaie chez lui ; l'hôte rassemble les comptes de tous et renvoie le classement.
import * as E from './engine/economy.js';
import { MACHINES, spin, totalBet, validBet, gridAt, evaluate } from './engine/games/slots.js';
import { spinWheel } from './engine/games/wheel.js';
import { randInt, seeded } from './engine/rng.js';
import * as MI from './engine/games/mine.js';
import { mountMine } from './view/mine-ui.js';
import { createCasino } from './view/casino3d.js';
import { LIEU, setLife, PRESETS, cleanGfx, valuesOf, marble } from './view/vie-lieu.js';
import { mountSlots } from './view/slots-ui.js';
import { mountRoulette } from './view/roulette-ui.js';
import * as RL from './engine/games/roulette.js';
import * as CA from './engine/games/cases.js';
import { isCard } from './engine/cards.js';
import { playBlackjack } from './play/blackjack.js';
import { playBaccara } from './play/baccara.js';
import { playHoldem } from './play/holdem.js';
import { playCabaret, DEFILE } from './play/cabaret.js';
import { playCases } from './play/cases.js';
import { Sfx } from './view/sfx.js';
import * as RA from './engine/radio.js';
import * as VP from './engine/vip.js';
import { loadTracks, RadioPlayer, mountRadio } from './view/radio.js';
import { HUD, welcomeHtml, brokeHtml, teleportHtml, statsHtml, defisHtml, boardHtml, vipHtml, countdown } from './view/hud.js';
import { createParoles } from './view/paroles.js';

const H = window.HubBridge;
const QS = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
// shortcut: porte-monnaie dans localStorage (modifiable par le joueur, partagé entre onglets) ; à passer sur la sauvegarde en ligne du compte Hub
// ?essai, sur une page servie en local seulement : un porte-monnaie à part, avec 1 000 €, remis à neuf à chaque visite
const TRIAL = QS.has('essai') && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const SAVE_KEY = TRIAL ? 'casino_wallet_essai' : 'casino_wallet_v1';
// mode sans souris (comme les Backrooms) : ZQSD pour marcher, les flèches tournent la vue
const TURN = 2.2, TILT = 1.4; // vitesse de la vue aux flèches (rad/s)
const KB_KEY = 'casino_kb';
const PALETTE = ['#ffd34d', '#ff3fa4', '#33e6ff', '#5dff9a', '#ff8a3d', '#b98bff'];

const QUALITY = ['haute', 'moyenne', 'basse'];
const stored = (k) => { try { return localStorage.getItem(k) !== '0'; } catch (e) { return true; } }; // réglage allumé par défaut
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* non retenu */ } };
const S = {
  role: 'solo', myId: 0, level: 'hall', // étage : la grande salle, ou 'vip'
  mode: 'walk', alive: true, sort: 'net',
  wallet: null, disp: 0, ui: null, spotId: null, lastLines: 10, lastCoin: 1,
  kb: (() => { try { return localStorage.getItem(KB_KEY) === '1'; } catch (e) { return false; } })(),
  q: (() => { try { return Math.max(0, QUALITY.indexOf(localStorage.getItem('casino_qualite'))); } catch (e) { return 0; } })(), // 0 haute, 1 moyenne, 2 basse (3 : allègement automatique)
  qSet: (() => { try { return QUALITY.includes(localStorage.getItem('casino_qualite')); } catch (e) { return false; } })(), // choisie par le joueur : elle ne change plus toute seule
  voice: stored('casino_voix'), subs: stored('casino_soustitres'),
  bloom: stored('casino_bloom'), // ancien réglage du halo, respecté tant qu'on ne touche pas aux graphismes
  gfx: (() => { const g = read('casino_gfx'); return g && cleanGfx(g); })(), // réglages un par un (« Perso ») ; null : une qualité toute faite
  life: read('casino_vie') || {}, // caméra et sons du lieu, de 0 à 1,5
  rows: new Map(), board: [], sendT: 0, dirty: true, seats: new Map(),
  keys: new Set(), look: { dx: 0, dy: 0 }, touch: { move: null, look: null }, near: null,
};

// ------------------------------------------------------------------ porte-monnaie
function loadWallet() {
  if (TRIAL) return Object.assign(E.newWallet(), { capital: 100000, totalClaimed: 100000 });
  try { return E.load(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')); } catch (e) { return E.newWallet(); }
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S.wallet)); } catch (e) { hud.toast('Sauvegarde impossible dans ce navigateur', 4); }
  S.dirty = true;
}

// ------------------------------------------------------------------ montage
const hud = new HUD();
const sfx = new Sfx();
S.wallet = loadWallet();
const claimed = E.claimDaily(S.wallet);
save();
S.disp = S.wallet.capital;
let casino = null;
const gfxNow = () => S.gfx || (S.bloom ? PRESETS[S.q] : { ...PRESETS[S.q], halo: 'coupe' });
setLife(S.life);
// force d'un son du salon VIP selon la distance : 1 à moins de 2 m, plus rien au-delà de 12 m (dans la grande salle, les sons sont placés dans l'espace)
const hear = (x, z) => Math.max(0, Math.min(1, 1 - (Math.hypot(casino.pos.x - x, casino.pos.z - z) - 2.7) / 10)) ** 2;
let paroles = null; // les gens de la salle parlent
const ici = (id) => (S.level === 'vip' ? VP.PERSONNEL[id] : id); // au sous-sol, d'autres tiennent les mêmes places
const say = (id, key, o) => paroles && paroles.say(ici(id), key, o);
function build(level) {
  const hall = level === 'hall';
  const c = createCasino($('#stage'), { level, gfx: valuesOf(gfxNow()), onFoot: (ground, run) => sfx.footstep(ground, run), onLost: () => hud.toast('Affichage 3D interrompu : recharge la page', 8), onTick: () => sfx.play('peg', hall ? { x: 0, z: 2 } : {}),
    onSound: (n, x, z, vol = 1) => sfx.play(n, hall ? { x, z, vol, game: true } : { vol: hear(x, z) }), onReact: (id, won) => paroles && paroles.react(id, won) });
  sfx.floor(level);
  if (paroles) paroles.dispose();
  paroles = createParoles({ sfx, hud, gens: c.gens, pos: c.pos, opts: S, dir: hall ? 'voix' : 'voix/vip' });
  return c;
}
try { casino = build(S.level); }
catch (e) { console.error(e); hud.toast('Ton navigateur n\'affiche pas la 3D.', 10); }

const keep = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* non retenu */ } };
// un effet de l'image à la fois : en toucher un passe en « Perso », les autres gardant ce qu'ils montraient
const gfxItem = (k, label, options) => ({ label, options, get: () => gfxNow()[k], set: (v) => { if (gfxNow()[k] !== v) useGfx({ ...gfxNow(), [k]: v }); } });
// caméra et sons du lieu (view/vie-lieu.js) : de 0 (coupé) à 150 %
const lifeItem = (k, label) => ({ label, get: () => S.life[k] ?? 1, set: (v) => { S.life = { ...S.life, [k]: +v }; write('casino_vie', S.life); setLife(S.life); sfx.setLevels(); },
  range: [0, 1.5, 0.1], format: (v) => (+v === 0 ? 'coupé' : `${Math.round(v * 100)} %`) });
const SETTINGS = {
  accent: '#ffd34d', tabs: true,
  hint: 'Touche <kbd>M</kbd> : couper ou remettre le son.',
  test: () => { sfx.unlock(); sfx.play('win'); },
  sections: [{ title: 'Jeu', items: [
    { label: 'Voix des gens', get: () => S.voice, set: (v) => { S.voice = v; keep('casino_voix', v); } },
    { label: 'Sous-titres', get: () => S.subs, set: (v) => { S.subs = v; keep('casino_soustitres', v); } },
    { label: 'Commandes', get: () => (S.kb ? 'kb' : 'mouse'), set: (v) => setKb(v === 'kb'), options: [['mouse', 'Souris'], ['kb', 'Sans souris']] },
  ] }, { title: 'Graphismes', items: [
    { label: 'Qualité', get: () => (S.gfx ? 'perso' : QUALITY[Math.min(2, S.q)]), set: (v) => (v === 'perso' ? useGfx(gfxNow()) : setQuality(v)), options: [['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute'], ['perso', 'Perso']] },
    gfxItem('def', 'Finesse de l\'image', [['basse', 'Basse'], ['moyenne', 'Moyenne'], ['haute', 'Haute'], ['ultra', 'Ultra']]),
    gfxItem('edges', 'Bords lissés', [['coupe', 'Non'], ['moyen', 'Moyens'], ['fin', 'Fins']]),
    gfxItem('mirror', 'Reflets au sol', [['coupe', 'Non'], ['moyen', 'Moyens'], ['fin', 'Fins']]),
    gfxItem('shade', 'Ombres de contact', [['coupe', 'Non'], ['simple', 'Simples'], ['fine', 'Fines']]),
    gfxItem('halo', 'Halo lumineux', [['coupe', 'Non'], ['doux', 'Doux'], ['plein', 'Plein']]),
    gfxItem('people', 'Gens et tenues', [['mini', 'Minimum'], ['basse', 'Simples'], ['moyenne', 'Détaillés'], ['haute', 'Fins']]),
  ], hint: 'Les reflets au sol et les ombres de contact concernent la grande salle ; le salon VIP garde son éclairage tamisé.' }, { title: 'Mouvement', items: [
    lifeItem('bob', 'Balancement des pas'), lifeItem('breath', 'Respiration'), lifeItem('kick', 'Élan en course'), lifeItem('blur', 'Flou de course'),
  ], hint: 'Tout à zéro : une image parfaitement stable. Assis à un jeu, rien ne bouge.' }, { title: 'Ambiance', items: [
    lifeItem('echo', 'Écho des lieux'), lifeItem('crowd', 'Brouhaha'), lifeItem('steps', 'Vos pas'),
  ] }, { title: 'Commandes', hidden: () => S.kb, items: [{ keys: [
    ['Marcher', '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches'],
    ['Courir', '<kbd>Maj</kbd>'],
    ['Regarder', 'souris (clic)'],
    ['Jouer, tourner la roue, parler', '<kbd>E</kbd> ou clic'],
    ['Lancer · auto · mise · lignes', '<kbd>Espace</kbd> · <kbd>A</kbd> · <kbd>←</kbd><kbd>→</kbd> · <kbd>↑</kbd><kbd>↓</kbd>'],
    ['Roulette : rouge, noir, pair, impair, manque, passe', '<kbd>R</kbd> <kbd>N</kbd> <kbd>P</kbd> <kbd>I</kbd> <kbd>M</kbd> <kbd>S</kbd>'],
    ['Roulette : plein · jeton · annuler', 'chiffres puis <kbd>Entrée</kbd> · <kbd>←</kbd><kbd>→</kbd> · <kbd>⌫</kbd>'],
    ['Se lever', '<kbd>Échap</kbd>'],
    ['Aller à un jeu', '<kbd>Tab</kbd>'],
    ['Classement · comptes', '<kbd>L</kbd> · <kbd>C</kbd>'],
    ['Radio du casino', '<kbd>R</kbd>'],
  ] }] }, { title: 'Sans souris', hidden: () => !S.kb, items: [{ keys: [
    ['Marcher', '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd>'],
    ['Tourner la vue', '<kbd>←</kbd><kbd>→</kbd>'],
    ['Lever, baisser la tête', '<kbd>↑</kbd><kbd>↓</kbd>'],
    ['Courir', '<kbd>Maj</kbd>'],
    ['Jouer, tourner la roue, parler', '<kbd>E</kbd> ou <kbd>Entrée</kbd>'],
    ['Lancer · auto · mise · lignes', '<kbd>Espace</kbd> · <kbd>A</kbd> · <kbd>←</kbd><kbd>→</kbd> · <kbd>↑</kbd><kbd>↓</kbd>'],
    ['Roulette : rouge, noir, pair, impair, manque, passe', '<kbd>R</kbd> <kbd>N</kbd> <kbd>P</kbd> <kbd>I</kbd> <kbd>M</kbd> <kbd>S</kbd>'],
    ['Roulette : plein · jeton · annuler', 'chiffres puis <kbd>Entrée</kbd> · <kbd>←</kbd><kbd>→</kbd> · <kbd>⌫</kbd>'],
    ['Se lever', '<kbd>Échap</kbd>'],
    ['Aller à un jeu', '<kbd>Tab</kbd>'],
    ['Classement · comptes', '<kbd>L</kbd> · <kbd>C</kbd>'],
    ['Radio du casino', '<kbd>R</kbd>'],
  ] }] }],
};
function setQuality(v) {
  S.q = QUALITY.indexOf(v); write('casino_qualite', v); useGfx(null);
}
function useGfx(g) { // g : chaque effet choisi, ou null pour une qualité toute faite
  S.gfx = g; S.bloom = S.qSet = true; FPS.bad = 0;
  write('casino_gfx', g); keep('casino_bloom', true);
  if (casino) casino.setGfx(valuesOf(gfxNow()));
}
function setKb(on) {
  S.kb = on;
  try { localStorage.setItem(KB_KEY, on ? '1' : '0'); } catch (e) { /* le choix ne sera pas retenu */ }
  if (on && document.pointerLockElement) document.exitPointerLock();
  S.keys.clear();
}
$('#btnSet').innerHTML = DDVolume.ICON;
DDVolume.panel($('#btnSet'), SETTINGS);

// ------------------------------------------------------------------ radio du casino : un seul poste pour toute la salle, tenu par l'hôte
const RD = { r: RA.newRadio(), tracks: [], by: '', last: new Map(), volT: 0, vol: null };
if (casino) sfx.speakers = casino.speakers;
const radio = new RadioPlayer(sfx, (id) => {
  hud.toast(`Radio : « ${esc(RA.titleOf(id))} » est illisible.`, 5);
  if (S.role !== 'guest' && RD.r.id === id) radioApply({ ...RD.r, id: null, t0: 0 }, S.myId);
});
const radioUi = mountRadio($('#radio'), {
  get: () => ({ r: RD.r, tracks: RD.tracks, dur: radio.dur, by: RD.by, state: radio.state }),
  onPick: (id) => radioAsk({ id }),
  onVol: (vol) => { RD.vol = vol; }, // envoyé par radioTick, pas à chaque pixel du curseur
});
loadTracks().then((l) => { RD.tracks = l; radioUi.render(); });
function radioAsk(m) {
  if (S.role === 'guest') { H.send('host', { t: 'rq', ...m }); return; }
  const r = RA.request(RD.r, m, RD.tracks, performance.now()); if (r) radioApply(r, S.myId);
}
// l'hôte change le poste et le dit à tous
function radioApply(r, by) {
  const song = r.id !== RD.r.id || r.t0 !== RD.r.t0;
  RD.r = r;
  if (song) radioSays(by);
  if (H.embedded) H.send('all', { ...RA.toWire(r, performance.now()), by: RD.byId });
  radio.step(r, performance.now()); radioUi.render();
}
function radioSays(by) {
  RD.byId = by; RD.by = RD.r.id && by != null ? (H.embedded ? playerName(by) : 'toi') : '';
  if (RD.r.id) hud.toast(`♪ <b>${esc(RA.titleOf(RD.r.id))}</b>${H.embedded && by != null ? ` · lancé par ${esc(RD.by)}` : ''}`, 4);
}
function radioTick() {
  if (!S.alive) return;
  const now = performance.now();
  if (RD.vol != null) { const v = RD.vol; RD.vol = null; radioAsk({ vol: v }); }
  if (S.role !== 'guest' && RD.r.id && radio.id === RD.r.id && radio.dur && RA.posOf(RD.r, now) > radio.dur + 0.4) radioApply(RA.play(RD.r, RA.nextOf(RD.tracks, RD.r.id) || RD.r.id, now), null); // morceau fini : le suivant
  radio.step(RD.r, now); radioUi.render();
}
const radioTimer = setInterval(radioTick, 250); // pas dans la boucle d'image : la radio continue quand l'onglet est caché
function showRadio() {
  if (radioUi.open) { radioUi.close(); return; }
  if (document.pointerLockElement) document.exitPointerLock();
  S.keys.clear(); radioUi.show();
}
$('#btnRadio').addEventListener('click', (e) => { sfx.unlock(); sfx.play('ui'); showRadio(); e.currentTarget.blur(); });

// ------------------------------------------------------------------ fenêtres
function openPanel(html, cls) {
  if (document.pointerLockElement) document.exitPointerLock();
  closeSlots(); closeRoulette(); closeTable();
  S.mode = 'panel';
  hud.open(html, cls);
}
function closePanel() { hud.close(); S.mode = 'walk'; }

function showBroke() { openPanel(brokeHtml(E.nextClaimAt(), E.canWheel(S.wallet) ? 0 : E.wheelReadyAt(S.wallet)), 'dim'); }
function showStats() { openPanel(statsHtml(S.wallet)); }
function showDefis() { openPanel(defisHtml(E.defis(S.wallet), E.nextClaimAt())); }
function showBoard() { openPanel(boardHtml(sortedRows(), S.sort, S.myId)); }
function showTeleport() { if (casino) openPanel(teleportHtml(casino.spots.filter((s) => s.tp !== false))); }

// ------------------------------------------------------------------ l'ascenseur et le salon VIP
// Un seul étage existe à la fois : les portes se ferment sur l'image, l'ancien étage est jeté, l'autre construit derrière elles.
// Ceux qui restent en haut n'y perdent donc rien. Mises, places et roulette sont tenues par l'hôte pour les deux étages.
const isVip = () => S.level === 'vip';
function useLift() {
  if (isVip()) return goLevel('hall');
  if (S.wallet.vip) return goLevel('vip');
  openPanel(vipHtml(S.wallet, VP.CARD, VP.VIP_MIN)); sfx.play('ui');
}
function buyCard() {
  if (S.wallet.vip || !E.canBet(S.wallet, VP.CARD)) { sfx.play('deny'); return; }
  E.buyVip(S.wallet, VP.CARD); S.disp = S.wallet.capital; save(); sfx.play('chime');
  closePanel(); hud.toast('Ta carte VIP est prête. Bienvenue au salon.', 5); goLevel('vip');
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function goLevel(level) {
  if (!casino || S.mode === 'lift' || level === S.level || S.wheelSpin) return;
  if (document.pointerLockElement) document.exitPointerLock();
  closeSlots(); closeRoulette(); closeTable(); hud.close(); if (radioUi.open) radioUi.close();
  if (RLC.phase === 'bets' && RLC.bets.size) { RLC.bets.clear(); RLC.stack = []; } // des jetons posés à l'autre étage : repris
  RLC.last = new Map(); S.mode = 'lift'; S.keys.clear(); S.near = null;
  const el = $('#lift'); el.querySelector('b').textContent = level === 'vip' ? 'Salon VIP' : 'Grand casino'; el.dataset.to = level; el.classList.remove('open'); el.hidden = false;
  sfx.play('ui'); void el.offsetWidth; el.classList.add('shut'); await pause(900);
  if (!S.alive) return;
  const t0 = performance.now();
  try {
    const old = casino; casino = null; old.dispose(); S.level = level; await pause(60); casino = build(level);
    sfx.speakers = casino.speakers; // l'arrivée en jeu : derrière les portes
    while (S.alive && casino && !casino.ready && performance.now() - t0 < 45000) await pause(80);
    if (!S.alive) return;
    casino.setRoulette({ phase: RLC.phase || 'bets', endsAt: RLC.endsAt, history: RLC.history, players: [...RLR.players.values()], result: RLC.phase === 'result' ? RLC.result : null });
    if (RLC.phase === 'spin' && RLC.result != null) casino.rouletteSpin(RLC.result, Math.max(300, RLC.endsAt - Date.now()), () => sfx.play('ball', { vol: rlHear() }));
    showSeats(); redrawBoard();
  } catch (e) { console.error(e); hud.toast('L\'ascenseur est bloqué : recharge la page.', 10); }
  FPS.t = 0; S.mode = 'walk'; S.dirty = true; sfx.play('chime');
  el.classList.remove('shut'); el.classList.add('open'); await pause(1000); if (S.mode !== 'lift') el.hidden = true;
}

hud.panel.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  sfx.unlock(); sfx.play('ui');
  if (b.dataset.act === 'close') closePanel();
  else if (b.dataset.act === 'vip') buyCard();
  else if (b.dataset.sort) { S.sort = b.dataset.sort; S.dirty = true; showBoard(); }
  else if (b.dataset.tp) {
    const s = casino.spots.find((x) => x.id === b.dataset.tp);
    closePanel(); casino.teleport(s);
    if (s.ready) interact(s);
  }
});
$('#btnBoard').addEventListener('click', () => { sfx.unlock(); showBoard(); });
$('#btnStats').addEventListener('click', () => { sfx.unlock(); showStats(); });
$('#btnGo').addEventListener('click', () => { sfx.unlock(); showTeleport(); });
hud.wheel.addEventListener('click', () => { sfx.unlock(); if (S.mode === 'walk' && casino) { const s = casino.spots.find((x) => x.id === 'wheel'); casino.teleport(s); if (E.canWheel(S.wallet)) interact(s); } });
hud.defi.addEventListener('click', () => { sfx.unlock(); showDefis(); });
$('#btnExit').addEventListener('click', () => exit());
$('#prompt').addEventListener('click', () => { sfx.unlock(); act(); });

// ------------------------------------------------------------------ jeux
const act = () => { if (!S.who) return interact(S.near); E.did(S.wallet, { on: 'who', who: S.who }); save(); paroles.talkTo(S.who); }; // touche E : la personne qu'on regarde, sinon le lieu de jeu
function interact(s) {
  if (!s) return;
  if (s.kind === 'board') return showBoard();
  if (s.kind === 'place') return;
  if (s.kind === 'lift') return useLift();
  if (isVip() && ['slots', 'roulette', 'blackjack', 'poker', 'cases'].includes(s.kind) && !E.isBroke(S.wallet) && S.wallet.capital < VP.VIP_MIN) { hud.toast(`Ici, on joue à partir de <b>${E.fmt(VP.VIP_MIN)}</b>. L'ascenseur te ramène au grand casino.`, 5); sfx.play('deny'); return; }
  if (s.kind === 'wheel') return spinBigWheel();
  if (s.kind === 'bar') { E.did(S.wallet, { on: 'do', what: 'drink' }); save(); sfx.play('verre'); say('gaspard', S.served === S.level ? ['b0', 'b1', 'b2', 'b3', '1', '2', '3'] : 'bonjour'); S.served = S.level; return; }
  if (s.kind === 'cabaret') return openCabaret(s);
  if (!s.ready) { hud.toast(`<b>${s.title}</b> ouvre bientôt !`); sfx.play('deny'); return; }
  if (s.kind === 'slots') openSlots(s);
  if (s.kind === 'roulette') openRoulette();
  if (PLAY[s.kind === 'poker' ? 'poker' : s.kind]) openTable(s);
}

function openSlots(s) {
  if (E.isBroke(S.wallet)) return showBroke();
  const owner = S.seats.get(s.id);
  if (owner != null && owner !== S.myId) { hud.toast(`Machine occupée par <b>${esc(playerName(owner))}</b>`, 3); sfx.play('deny'); return; }
  if (document.pointerLockElement) document.exitPointerLock();
  hud.close();
  S.mode = 'slots'; S.spotId = s.id; S.dirty = true;
  document.body.classList.add('seated');
  casino && casino.sit(s.id); sfx.play('sit');
  takeSeat(s.id);
  const root = $('#game'); root.hidden = false;
  if (s.machine === 'mine') return openMine(s, root);
  const machine = MACHINES[s.machine];
  S.ui = mountSlots(root, {
    machine, title: s.title, sfx, lines: S.lastLines, coin: S.lastCoin,
    capital: () => S.wallet.capital,
    onClose: () => closeSlots(),
    onSpin: ({ lines, coin }) => {
      const bet = totalBet(lines, coin);
      if (!validBet(machine, lines, coin) || !E.canBet(S.wallet, bet)) return null;
      E.wager(S.wallet, bet, 'slots');
      const res = spin(machine, lines, coin, randInt);
      // le gain est crédité tout de suite (rien ne se perd si la page se ferme pendant que les rouleaux tournent) ;
      // le solde affiché, lui, attend l'arrêt des rouleaux
      E.credit(S.wallet, res.total, 'slots', { bet, label: machine.name });
      S.disp = S.wallet.capital - res.total;
      S.lastLines = lines; S.lastCoin = coin;
      save();
      // les rouleaux tournent sur la borne ; le salon voit le même lancer (les arrêts suffisent pour le rejouer)
      const ui = S.ui;
      casino.spinMachine(s.id, res, { onTick: () => sfx.play('tick', G), onStop: () => sfx.play('stop', G), onDone: () => ui.finish(res) });
      netSend({ t: 'sp', m: s.id, stops: res.stops, lines, coin });
      return res;
    },
  });
  S.ui.onEnd((res) => {
    S.disp = S.wallet.capital; S.dirty = true;
    if (res.total > res.bet) hud.gain(res.total, res.total >= res.bet * 10);
    if (E.isBroke(S.wallet)) setTimeout(() => { if (S.mode === 'slots' && !S.ui.busy) showBroke(); }, 1400);
  });
}

// la grande borne « Ruée vers l'or » : le lancer entier (bonus compris) sort d'une graine tirée au hasard ;
// le salon reçoit la mise et la graine, et rejoue exactement le même lancer sur l'écran de la borne
const G = { game: true }; // sons d'une partie : ils s'arrêtent quand on se lève
const MINE_SFX = { win: 'win', big: 'big', feature: 'chime', peg: 'peg', land: 'land', up: 'up', empty: 'empty', tease: 'tease', bigwin: 'bigwin', huff: 'huff' };
function openMine(s, root) {
  S.ui = mountMine(root, {
    title: s.title, sfx, bet: S.lastMineBet, bets: isVip() ? MI.VIP_BETS : MI.BETS,
    onBet: (b) => casino && casino.setMineBet(s.id, b),
    capital: () => S.wallet.capital,
    onClose: () => closeSlots(),
    onSpin: (bet) => {
      if (!(isVip() ? MI.VIP_BETS : MI.BETS).includes(bet) || !E.canBet(S.wallet, bet)) return false;
      E.wager(S.wallet, bet, 'slots');
      const seed = randInt(0x100000000), res = MI.spin(bet, seeded(seed));
      // crédité tout de suite (rien ne se perd si la page se ferme pendant le bonus), montré à la fin de l'écran
      E.credit(S.wallet, res.total, 'slots', { bet, label: MI.MACHINE.name });
      S.disp = S.wallet.capital - res.total; S.lastMineBet = bet;
      save();
      const ui = S.ui;
      casino.spinMachine(s.id, res, { onTick: () => sfx.play('tick', G), onStop: () => sfx.play('stop', G), onEvent: (k) => MINE_SFX[k] && sfx.play(MINE_SFX[k], G), onDone: () => ui.finish(res) });
      netSend({ t: 'sp', m: s.id, bet, seed });
      return true;
    },
  });
  S.ui.onEnd((res) => {
    S.disp = S.wallet.capital; S.dirty = true;
    if (res.total > res.bet) hud.gain(res.total, res.total >= res.bet * 20);
    if (E.isBroke(S.wallet)) setTimeout(() => { if (S.mode === 'slots' && !S.ui.busy) showBroke(); }, 1400);
  });
}

// la grande roue : le lot est tiré et versé tout de suite (sauvegardé), le solde affiché attend l'arrêt de la roue
function spinBigWheel() {
  if (!casino || casino.wheelBusy || S.wheelSpin) return;
  const now = Date.now();
  if (!E.canWheel(S.wallet, now)) { hud.toast(`La grande roue revient dans <b>${countdown(E.wheelReadyAt(S.wallet) - now)}</b>`, 3); sfx.play('deny'); return; }
  const res = spinWheel(randInt), k = isVip() ? VP.WHEEL_K : 1; res.amount *= k;
  E.claimWheel(S.wallet, res.amount, now); E.did(S.wallet, { on: 'do', what: 'wheel' }, now);
  S.disp = S.wallet.capital - res.amount; S.wheelSpin = true;
  save();
  sfx.play('lever');
  hud.toast('La roue tourne…', 3);
  casino.spinWheelTo(res.index, () => {
    S.wheelSpin = false; S.disp = S.wallet.capital; S.dirty = true;
    hud.gain(res.amount, true); hud.toast(`La grande roue t'offre <b>${E.fmt(res.amount)}</b> !`, 5);
    say(['nico', 'samir'][randInt(2)], 'bravo');
    sfx.play(res.amount >= 1000 * k ? 'big' : 'win');
    if (S.mode === 'panel' && hud.panel.querySelector('.broke')) closePanel();
  });
}

function closeSlots() {
  if (!S.ui) return;
  S.ui.dispose(); S.ui = null; sfx.hush();
  $('#game').hidden = true; $('#game').onclick = null;
  document.body.classList.remove('seated');
  casino && casino.stand(); sfx.play('stand');
  takeSeat(null);
  S.disp = S.wallet.capital;
  S.mode = 'walk'; S.spotId = null; S.dirty = true;
}

// ------------------------------------------------------------------ bornes partagées avec le salon
// Un invité n'écrit qu'à l'hôte : il lui envoie ses lancers et sa place, l'hôte les renvoie à tous.
// Le lancer voyage sous forme d'arrêts des rouleaux : chacun recalcule la grille et les lignes gagnantes pour l'afficher.
// Rien de tout ça ne touche aux porte-monnaie : c'est du spectacle.
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const playerName = (id) => (H.embedded ? H.playerName(id) : 'Toi');
function netSend(m) {
  if (!H.embedded || S.role === 'solo') return;
  if (S.role === 'host') H.send('all', { ...m, from: S.myId });
  else H.send('host', m);
}
function takeSeat(id) {
  if (!H.embedded || S.role === 'solo') return;
  if (S.role === 'host') { seatFor(S.myId, id); broadcastSeats(); } else H.send('host', { t: 'seat', m: id });
}
function seatFor(pid, id) {
  for (const [k, v] of S.seats) if (v === pid) S.seats.delete(k);
  if (id && VP.isSeat(id) && !S.seats.has(id)) // l'hôte place aussi les joueurs de l'autre étage
    S.seats.set(id, pid);
}
function broadcastSeats() {
  if (S.role !== 'host' || !H.embedded) return;
  const ids = new Set(H.players.map((p) => p.id));
  for (const [k, v] of S.seats) if (!ids.has(v)) S.seats.delete(k);
  H.send('all', { t: 'seats', s: [...S.seats] });
  showSeats();
}
// les noms au-dessus des bornes occupées par les autres ; si quelqu'un a pris ma place avant moi, je me lève
function showSeats() {
  if (!casino) return;
  for (const id of casino.seatIds()) {
    const pid = S.seats.get(id);
    const p = pid != null && pid !== S.myId && H.players.find((q) => q.id === pid);
    casino.setOccupant(id, p ? p.name : null, p && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : undefined);
  }
  if (S.mode === 'slots' && S.spotId && S.seats.has(S.spotId) && S.seats.get(S.spotId) !== S.myId && !(S.ui && S.ui.busy)) {
    closeSlots(); hud.toast('Quelqu\'un s\'est assis à cette machine juste avant toi.', 4);
  }
  if (S.mode === 'table' && S.tableId && S.seats.has(S.tableId) && S.seats.get(S.tableId) !== S.myId) {
    closeTable(); hud.toast('Quelqu\'un s\'est assis à cette table juste avant toi.', 4);
  }
}
// un lancer peut venir de l'autre étage : l'hôte le vérifie et le fait suivre, seul l'étage concerné le montre
const here = (id) => !!casino && VP.isVipId(id) === isVip();
const validMine = (m) => VP.isMine(m.m)
  && (VP.isVipId(m.m) ? MI.VIP_BETS : MI.BETS).includes(m.bet) && Number.isInteger(m.seed) && m.seed >= 0 && m.seed < 0x100000000;
const validSpin = (m) => {
  if (!VP.isMachine(m.m)) return false;
  if (VP.isMine(m.m)) return validMine(m);
  const def = VP.isVipId(m.m) ? MACHINES.prestige : MACHINES.fruits;
  return validBet(def, m.lines, m.coin)
    && Array.isArray(m.stops) && m.stops.length === def.reels.length && m.stops.every((v, i) => Number.isInteger(v) && v >= 0 && v < def.reels[i].length);
};
function playRemoteSpin(m) {
  if (!here(m.m) || !casino.machineIds().includes(m.m)) return;
  if (VP.isMine(m.m)) { casino.spinMachine(m.m, MI.spin(m.bet, seeded(m.seed)), {}); return; }
  const def = isVip() ? MACHINES.prestige : MACHINES.fruits, grid = gridAt(def, m.stops);
  casino.spinMachine(m.m, { stops: m.stops, grid, ...evaluate(def, grid, m.lines, m.coin) }, {});
}

// ------------------------------------------------------------------ roulette : des manches partagées par le salon
// L'hôte (ou le joueur seul) mène les manches : mises (20 s), bille lancée (9 s), résultat (6 s), et tire le numéro.
// Chacun mise avec son propre porte-monnaie : au « rien ne va plus », ses mises sont débitées et ce qu'elles rapportent
// est crédité tout de suite (rien ne se perd si la page se ferme), le solde affiché attendant l'arrêt de la bille.
const RLR = { n: 0, phase: 'bets', endsAt: 0, result: null, history: [], players: new Map() }; // état mené par l'hôte
const RLC = { n: -1, phase: '', endsAt: 0, result: null, history: [], bets: new Map(), stack: [], last: new Map(), staked: 0, back: 0, msg: '' };
const rlChips = () => VP.scale(RL.CHIPS, isVip()), rlMax = () => RL.MAX_TABLE * (isVip() ? VP.K : 1); // une seule bille pour les deux étages, mais pas les mêmes jetons
const rlHear = () => { if (S.mode === 'roulette') return 1; if (!casino) return 0; const s = casino.spots.find((q) => q.id === 'roulette'); return hear(s.x, s.z) * 0.7; };
const isLeader = () => !H.embedded || S.role === 'host';
const rlTotal = () => [...RLC.bets.values()].reduce((a, b) => a + b, 0);

function rlLead(now = Date.now()) {
  if (!isLeader()) return;
  if (!RLR.endsAt) { RLR.endsAt = now + RL.PHASES.bets; rlBroadcast(); return; }
  if (now < RLR.endsAt) return;
  if (RLR.phase === 'bets') { RLR.phase = 'spin'; RLR.result = RL.draw(randInt); RLR.endsAt = now + RL.PHASES.spin; }
  else if (RLR.phase === 'spin') { RLR.phase = 'result'; RLR.history = [RLR.result, ...RLR.history].slice(0, 12); RLR.endsAt = now + RL.PHASES.result; }
  else { RLR.phase = 'bets'; RLR.n++; RLR.result = null; RLR.players.clear(); RLR.endsAt = now + RL.PHASES.bets; }
  rlBroadcast();
}
function rlState() {
  return { t: 'rl', n: RLR.n, phase: RLR.phase, left: Math.max(0, RLR.endsAt - Date.now()), result: RLR.phase === 'bets' ? null : RLR.result, history: RLR.history, players: [...RLR.players.values()] };
}
function rlBroadcast() {
  const st = rlState();
  if (H.embedded) H.send('all', st);
  rlApply(st);
}
// un nouvel hôte reprend la manche là où il l'a vue
function rlTakeOver() {
  Object.assign(RLR, { n: Math.max(0, RLC.n), phase: RLC.phase || 'bets', endsAt: RLC.endsAt || 0, result: RLC.result, history: RLC.history });
  if (RLR.phase !== 'bets' && RLR.result == null) RLR.phase = 'result';
}

// tout le monde (l'hôte compris) applique l'état reçu
function rlApply(st) {
  const fresh = st.n !== RLC.n || st.phase !== RLC.phase;
  RLC.endsAt = Date.now() + Math.max(0, Math.min(60000, st.left | 0));
  if (Array.isArray(st.history)) RLC.history = st.history.filter((v) => Number.isInteger(v) && v >= 0 && v <= 36).slice(0, 12);
  const players = Array.isArray(st.players) ? st.players.slice(0, 8) : [];
  casino && casino.setRoulette({ phase: st.phase, endsAt: RLC.endsAt, history: RLC.history, players });
  if (!fresh) { rlRender(); return; }
  const prev = RLC.phase;
  RLC.n = st.n; RLC.phase = st.phase;
  if (st.phase === 'bets') {
    RLC.result = null; RLC.staked = 0; RLC.back = 0; RLC.bets.clear(); RLC.stack = [];
    RLC.msg = 'Clique sur le tapis pour miser.';
    if (prev) croupier(['mises', 'mises2']);
  } else if (st.phase === 'spin' && Number.isInteger(st.result) && st.result >= 0 && st.result <= 36) {
    RLC.result = st.result;
    rlSettle();
    casino && casino.rouletteSpin(st.result, RLC.endsAt - Date.now(), () => { sfx.play('ball', { vol: rlHear() }); });
    sfx.play('roll', { vol: rlHear(), dur: (RLC.endsAt - Date.now()) / 1000 * 0.72, game: true });
    croupier(['rien', 'rien2']);
  } else if (st.phase === 'result') {
    if (prev === 'spin' || RLC.result == null) RLC.result = Number.isInteger(st.result) ? st.result : RLC.result;
    casino && casino.setRoulette({ result: RLC.result });
    rlReveal();
    croupier(`r${RLC.result}`);
  }
  rlRender();
}

// Anselme annonce la manche à ceux qui sont assis à la roulette ou juste à côté
function croupier(key) {
  if (!casino) return;
  const a = casino.gens.people.find((p) => p.id === ici('anselme'));
  if (S.mode === 'roulette') say('anselme', key); else if (S.mode === 'walk' && a && Math.hypot(a.root.position.x - casino.pos.x, a.root.position.z - casino.pos.z) < 9) say('anselme', key, { mine: false });
}

// « rien ne va plus » : les mises partent, le gain est calculé et crédité, mais affiché à l'arrêt de la bille
function rlSettle() {
  const total = rlTotal();
  if (!total) return;
  if (!E.canBet(S.wallet, total)) { RLC.bets.clear(); RLC.msg = 'Mises annulées : ton solde ne suffit plus.'; return; }
  E.wager(S.wallet, total, 'roulette');
  const bets = Object.fromEntries(RLC.bets);
  const back = RL.settle(bets, RLC.result);
  E.credit(S.wallet, back, 'roulette', { bet: total, label: 'Roulette' });
  RLC.staked = total; RLC.back = back; RLC.last = new Map(RLC.bets);
  S.disp = S.wallet.capital - back;
  save();
  rlTell({ t: 'rb', n: RLC.n, total });
}
function rlReveal() {
  if (!RLC.staked) { RLC.msg = RLC.result == null ? '' : `Le ${RLC.result} ${RL.colorOf(RLC.result)}.`; return; }
  S.disp = S.wallet.capital; S.dirty = true;
  const net = RLC.back - RLC.staked;
  RLC.msg = RLC.back ? `Le ${RLC.result} ! Tu récupères <b>${E.fmt(RLC.back)}</b> (${net >= 0 ? '+' : '−'}${E.fmt(Math.abs(net))})` : `Le ${RLC.result} ${RL.colorOf(RLC.result)}… perdu.`;
  if (S.mode === 'roulette') sfx.play(RLC.back >= RLC.staked * 10 ? 'big' : net > 0 ? 'win' : RLC.back ? 'petit' : 'perdu', G);
  if (net > 0) hud.gain(net, RLC.back >= RLC.staked * 10);
  rlTell({ t: 'rw', n: RLC.n, won: RLC.back });
  RLC.staked = 0;
}
// mises et gains annoncés au salon (affichés sur le grand écran) ; l'hôte les range lui-même
function rlTell(m) {
  if (S.role !== 'guest') rlNote(S.myId, m); else H.send('host', m);
}
function rlNote(pid, m) {
  if (m.n !== RLR.n) return;
  const p = H.embedded ? H.players.find((q) => q.id === pid) : null;
  const e = RLR.players.get(pid) || { name: p ? p.name : 'Toi', color: p && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#ffd34d', total: 0, won: null };
  if (m.t === 'rb') e.total = Math.max(0, Math.min(RL.MAX_TABLE * VP.K, m.total | 0));
  if (m.t === 'rw') e.won = Math.max(0, Math.min(RL.MAX_TABLE * VP.K * 36, m.won | 0));
  RLR.players.set(pid, e);
  const st = rlState();
  if (H.embedded) H.send('all', { t: 'rlp', n: RLR.n, players: st.players });
  casino && casino.setRoulette({ players: st.players });
}

// mises du joueur pendant les « faites vos jeux »
function rlBet(key, chip) {
  if (!key) return rlRender();
  if (RLC.phase !== 'bets' || RLC.endsAt - Date.now() < 300) { sfx.play('deny'); RLC.msg = 'Les jeux sont faits : attends la prochaine manche.'; return rlRender(); }
  if (!RL.betNums(key) || !rlChips().includes(chip)) return;
  const total = rlTotal() + chip;
  if (total > S.wallet.capital) { sfx.play('deny'); RLC.msg = 'Pas assez pour ce jeton.'; return rlRender(); }
  if (total > rlMax()) { sfx.play('deny'); RLC.msg = `Pas plus de ${E.fmt(rlMax())} de mises par manche.`; return rlRender(); }
  RLC.bets.set(key, (RLC.bets.get(key) || 0) + chip); RLC.stack.push([key, chip]);
  RLC.msg = `${RL.labelOf(key)} : ${E.fmt(RLC.bets.get(key))} (paie ${RL.payoutOf(key)} pour 1)`;
  sfx.play('chip'); rlRender();
}
function rlUndo() {
  if (RLC.phase !== 'bets' || !RLC.stack.length) return;
  const [k, c] = RLC.stack.pop(), v = RLC.bets.get(k) - c;
  if (v > 0) RLC.bets.set(k, v); else RLC.bets.delete(k);
  sfx.play('chip'); RLC.msg = 'Dernier jeton repris.'; rlRender();
}
function rlClear() { if (RLC.phase !== 'bets') return; RLC.bets.clear(); RLC.stack = []; sfx.play('rake'); RLC.msg = 'Tapis vidé.'; rlRender(); }
function rlRepeat() {
  if (RLC.phase !== 'bets' || !RLC.last.size) return;
  const sum = [...RLC.last.values()].reduce((a, b) => a + b, 0);
  if (sum > S.wallet.capital) { sfx.play('deny'); RLC.msg = 'Pas assez pour rejouer la même mise.'; return rlRender(); }
  RLC.bets = new Map(RLC.last); RLC.stack = [...RLC.last].map(([k, v]) => [k, v]);
  sfx.play('chips'); RLC.msg = 'Mêmes mises qu\'à la manche d\'avant.'; rlRender();
}
function rlRender() {
  if (!S.rlui) return;
  S.rlui.render({ phase: RLC.phase, endsAt: RLC.endsAt, bets: RLC.bets, total: RLC.staked || rlTotal(), last: RLC.phase === 'result' ? RLC.result : RLC.history[0] ?? null, msg: RLC.msg });
}

function openRoulette() {
  if (document.pointerLockElement) document.exitPointerLock();
  hud.close(); closeSlots();
  S.mode = 'roulette'; S.dirty = true;
  document.body.classList.add('seated');
  // une place au milieu des gradins, face au grand écran
  if (casino) { const s = casino.spots.find((x) => x.id === 'roulette'); casino.sitAt(s.pose, s.stand); sfx.play('sit'); }
  const root = $('#game'); root.hidden = false;
  S.rlui = mountRoulette(root, { sfx, chips: rlChips(), onBet: rlBet, onUndo: rlUndo, onClear: rlClear, onRepeat: rlRepeat, onClose: () => closeRoulette() });
  if (!RLC.msg) RLC.msg = 'Clique sur le tapis pour miser.';
  rlRender();
}
function closeRoulette() {
  if (!S.rlui) return;
  S.rlui.dispose(); S.rlui = null; sfx.hush();
  $('#game').hidden = true; $('#game').onclick = null;
  document.body.classList.remove('seated');
  casino && casino.stand(); sfx.play('stand');
  S.mode = 'walk'; S.dirty = true;
  if (RLC.bets.size && RLC.phase === 'bets') hud.toast('Tes mises restent sur le tapis pour cette manche.', 3);
}

// le cabaret : un fauteuil au premier rang, que chacun peut prendre chez soi (rien ne passe par le réseau)
function openCabaret(s) {
  if (!casino) return;
  if (document.pointerLockElement) document.exitPointerLock();
  hud.close(); closeSlots(); closeRoulette();
  S.mode = 'table'; S.tableId = null; S.dirty = true;
  document.body.classList.add('seated');
  casino.sitAt(s.pose, s.stand); sfx.play('sit');
  const root = $('#game'); root.hidden = false;
  const cost = isVip() ? VP.TIP : 100;
  S.tbl = playCabaret({
    root, sfx, ...(isVip() ? { show: DEFILE } : {}), can: () => E.canBet(S.wallet, cost),
    tip: () => { E.wager(S.wallet, cost, isVip() ? 'defile' : 'cabaret'); S.disp -= cost; S.dirty = true; save(); if (isVip() && paroles && randInt(3) === 0) paroles.say('garance', 'bouquet', { mine: false, micro: true }); },
    cheer: (tip) => { casino.cheer(tip); E.did(S.wallet, { on: 'do', what: 'clap' }); save(); }, onClose: () => closeTable(),
  });
}

// ------------------------------------------------------------------ tables de cartes et caisses
// Blackjack et Hold'em : une place par table, les cartes posées sur le tapis 3D partent au salon (message `tv`, relayé
// par l'hôte si l'envoyeur est bien assis à cette table). Caisses : un gros lot (rouge ou or) est annoncé à tous (`drop`).
const PLAY = { blackjack: playBlackjack, baccara: playBaccara, poker: playHoldem, cases: playCases, cabaret: playCabaret };
let tablePend = 0; // gains déjà crédités mais pas encore montrés (cartes ou carrousel en cours)
function openTable(s) {
  if (!casino) return;
  const owner = S.seats.get(s.id);
  if (owner != null && owner !== S.myId) { hud.toast(`<b>${esc(playerName(owner))}</b> est déjà à cette table`, 3); sfx.play('deny'); return; }
  if (E.isBroke(S.wallet)) return showBroke();
  if (document.pointerLockElement) document.exitPointerLock();
  hud.close(); closeSlots(); closeRoulette();
  S.mode = 'table'; S.tableId = s.id; S.dirty = true;
  document.body.classList.add('seated');
  casino.sitAt(s.pose, s.stand); if (s.kind !== 'cases') sfx.play('sit');
  takeSeat(s.id);
  const root = $('#game'); root.hidden = false;
  const id = s.id;
  S.tbl = PLAY[s.kind]({
    vip: isVip(), chips: (list) => VP.scale(list, isVip()),
    root, sfx, hud, randInt, fmt: E.fmt, chip: S.lastChip, caseId: S.lastCase,
    bank: {
      can: (a) => E.canBet(S.wallet, a),
      wager: (a, game) => { E.wager(S.wallet, a, game); S.disp -= a; save(); },
      credit: (a, game, bet) => { E.credit(S.wallet, a, game, { bet, label: s.title }); tablePend += a; save(); },
      hold: () => {},
      show: () => { S.disp += tablePend; tablePend = 0; S.dirty = true; if (E.isBroke(S.wallet)) setTimeout(() => { if (S.mode === 'table') showBroke(); }, 1500); },
    },
    table: (evs) => { netSend({ t: 'tv', m: id, evs }); return casino.tableEvents(id, evs); },
    // la table 3D : pastilles, cartes déjà visibles, jetons gagnés ou ramassés ; le croupier et les voisins parlent
    where: (u, v) => casino.tableScreen(id, u, v), at: (s) => casino.slotAt(id, s), shown: () => casino.shownCards(id), settle: (staked, back) => casino.settleBet(id, staked, back),
    gain: (net) => hud.gain(net, net >= 2000 * (isVip() ? VP.K : 1)),
    say: (key) => say(s.kind === 'poker' ? 'victoria' : s.kind === 'baccara' ? 'eugenie' : 'edouard', key),
    table2: (key) => { const who = (s.kind === 'poker' ? ['bernard', 'chloe'] : ['nadia', 'karim'])[randInt(2)]; setTimeout(() => { if (S.tableId === id) say(who, key); }, 1900); },
    announce: (c, it) => netSend({ t: 'drop', c: c.id, i: c.items.indexOf(it) }),
    onClose: () => closeTable(),
  });
}
function closeTable() {
  if (!S.tbl) return;
  if (S.tbl.caseId) S.lastCase = S.tbl.caseId;
  S.tbl.close(); S.tbl = null; sfx.hush();
  if (tablePend) { S.disp += tablePend; tablePend = 0; }
  $('#game').hidden = true; $('#game').onclick = null;
  document.body.classList.remove('seated');
  casino && casino.stand(); sfx.play('stand');
  takeSeat(null);
  S.mode = 'walk'; S.tableId = null; S.dirty = true;
}
const TV_SLOT = /^(d\d{1,2}|p[01](\.\d{1,2})?|c[0-4])$/;
const validTv = (m) => VP.isTable(m.m) && Array.isArray(m.evs) && m.evs.length <= 24 && m.evs.every((e) => e && (
  e.k === 'clear' || e.k === 'split' || (e.k === 'bet' && Number.isInteger(e.a) && e.a >= 0 && e.a < 1e7 && (e.z === undefined || ['j', 'b', 'e'].includes(e.z)))
  || ((e.k === 'card' || e.k === 'flip') && typeof e.s === 'string' && TV_SLOT.test(e.s) && (e.c === 'XX' || isCard(e.c)))));
function dropToast(pid, m) {
  const c = CA.CASES[m.c], it = c && c.items[m.i];
  if (!it || (it.rarity !== 'or' && it.rarity !== 'rouge')) return false;
  hud.toast(`<b>${esc(playerName(pid))}</b> a sorti ${it.icon} <b>${esc(it.name)}</b> (${E.fmt(it.value)}) d'une ${esc(c.name)} !`, 5);
  return true;
}

// ------------------------------------------------------------------ classement du salon
const me = () => {
  const p = H.embedded && H.players.find((q) => q.id === S.myId);
  return { name: p ? p.name : 'Toi', color: p && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : PALETTE[0] };
};
const int = (v) => (Number.isInteger(v) && v >= 0 && v < 1e12 ? v : 0);
function rowOf(id, name, color, r) {
  const capital = int(r.capital), claimedSum = int(r.claimed), net = capital - claimedSum;
  return { id, name, color, capital, wagered: int(r.wagered), net, roi: claimedSum ? (net / claimedSum) * 100 : 0, status: E.STATUS_LABEL[r.status] ? r.status : 'salle' };
}
function myReport() {
  const w = S.wallet;
  // le solde affiché : un gain n'apparaît au classement qu'à l'arrêt des rouleaux
  return { capital: Math.min(S.disp, w.capital), wagered: w.totalWagered, claimed: w.totalClaimed, status: E.status(w, S.mode === 'slots' || S.mode === 'roulette' || S.mode === 'table') };
}
function sortedRows() {
  const rows = [...S.rows.values()];
  const k = S.sort === 'capital' ? 'capital' : 'net';
  return rows.sort((a, b) => b[k] - a[k] || b.capital - a.capital);
}
function publish() {
  const m = me();
  if (S.role === 'guest') { H.send('host', { t: 'me', r: myReport() }); return; }
  S.rows.set(S.myId, rowOf(S.myId, m.name, m.color, myReport()));
  if (H.embedded) {
    const ids = new Set(H.players.map((p) => p.id));
    for (const id of S.rows.keys()) if (!ids.has(id)) S.rows.delete(id);
    H.send('all', { t: 'board', rows: [...S.rows.values()] });
    H.send('all', { t: 'seats', s: [...S.seats] });
    H.send('all', rlState()); // un joueur qui arrive voit la manche en cours
    H.send('all', { ...RA.toWire(RD.r, performance.now()), by: RD.byId }); // et entend la radio là où elle en est
  }
  redrawBoard();
}
function redrawBoard() {
  casino && casino.setBoard(sortedRows(), S.sort === 'capital' ? 'capital' : 'gain net');
}

function onMsg(from, m) {
  if (!m || typeof m !== 'object') return;
  if (from === S.myId) return; // le Hub renvoie à l'hôte ses propres messages : les rejouer relançait la donne et les rouleaux en boucle
  if (m.t === 'sp') {
    // un lancer : l'hôte le reçoit d'un invité et le renvoie à tous ; un invité le reçoit de l'hôte
    if (S.role === 'host') {
      if (!validSpin(m) || S.seats.get(m.m) !== from) return; // seul celui qui est assis fait tourner sa borne
      playRemoteSpin(m);
      H.send('all', { t: 'sp', m: m.m, stops: m.stops, lines: m.lines, coin: m.coin, bet: m.bet, seed: m.seed, from });
    } else if (m.from !== S.myId && validSpin(m)) playRemoteSpin(m);
    return;
  }
  if (m.t === 'radio' && S.role === 'guest') {
    const old = RD.r; RD.r = RA.fromWire(old, m, performance.now());
    if (RD.r.id !== old.id || RD.r.t0 - old.t0 > 1000) radioSays(Number.isInteger(m.by) ? m.by : null);
    radioUi.render(); return;
  }
  if (m.t === 'rq' && S.role === 'host' && H.players.some((q) => q.id === from)) {
    const now = performance.now(), song = m.vol === undefined;
    if (song && now - (RD.last.get(from) || -1e9) < 700) return; // pas de rafale de changements
    const r = RA.request(RD.r, m, RD.tracks, now);
    if (r) { if (song) RD.last.set(from, now); radioApply(r, song ? from : RD.byId); }
    return;
  }
  if (m.t === 'rl' && S.role === 'guest') { rlApply(m); return; }
  if (m.t === 'rlp' && S.role === 'guest' && Array.isArray(m.players)) { if (m.n === RLC.n) casino && casino.setRoulette({ players: m.players.slice(0, 8) }); return; }
  if ((m.t === 'rb' || m.t === 'rw') && S.role === 'host' && H.players.some((q) => q.id === from)) { rlNote(from, m); return; }
  if (m.t === 'tv') {
    if (S.role === 'host') { if (validTv(m) && S.seats.get(m.m) === from) { casino && casino.tableEvents(m.m, m.evs); H.send('all', { t: 'tv', m: m.m, evs: m.evs, from }); } }
    else if (m.from !== S.myId && validTv(m)) casino && casino.tableEvents(m.m, m.evs);
    return;
  }
  if (m.t === 'drop') {
    if (S.role === 'host') { if (H.players.some((q) => q.id === from) && dropToast(from, m)) H.send('all', { t: 'drop', c: m.c, i: m.i, from }); }
    else if (m.from !== S.myId) dropToast(m.from, m);
    return;
  }
  if (m.t === 'seat' && S.role === 'host') { seatFor(from, typeof m.m === 'string' ? m.m : null); broadcastSeats(); return; }
  if (m.t === 'seats' && S.role === 'guest' && Array.isArray(m.s)) {
    S.seats = new Map(m.s.filter((e) => Array.isArray(e) && typeof e[0] === 'string' && Number.isInteger(e[1])));
    showSeats();
    return;
  }
  if (m.t === 'me' && S.role === 'host' && m.r && typeof m.r === 'object') {
    // l'identité vient du salon (from), jamais du message
    const p = H.players.find((q) => q.id === from);
    if (!p) return;
    S.rows.set(from, rowOf(from, p.name, /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : PALETTE[H.players.indexOf(p) % PALETTE.length], m.r));
    S.dirty = true;
  } else if (m.t === 'board' && S.role === 'guest' && Array.isArray(m.rows)) {
    S.rows = new Map(m.rows.slice(0, 6).filter((r) => r && typeof r.name === 'string').map((r) => [r.id, rowOf(r.id, r.name.slice(0, 24), String(r.color).slice(0, 7), { capital: r.capital, wagered: r.wagered, claimed: r.capital - r.net, status: r.status })]));
    redrawBoard();
    if (S.mode === 'panel' && hud.panel.querySelector('.board')) showBoard();
  }
}

// ------------------------------------------------------------------ commandes
const stage = $('#stage'); // et non l'image elle-même : elle change avec l'étage
const locked = () => !!casino && document.pointerLockElement === casino.canvas;
addEventListener('keydown', (e) => {
  sfx.unlock();
  if (DDVolume.isOpen()) return;
  if (radioUi.open) {
    if (e.code === 'Escape' || e.code === 'KeyR') { e.preventDefault(); radioUi.close(); } else if (e.code === 'KeyM') DDVolume.toggle();
    return;
  }
  if (e.code === 'KeyR' && S.mode !== 'roulette' && S.mode !== 'panel' && S.mode !== 'lift') { e.preventDefault(); showRadio(); return; } // à la roulette, R mise sur rouge : on passe par le bouton
  if (S.mode === 'lift') { e.preventDefault(); return; }
  if (S.mode === 'table') {
    if (e.code === 'Escape') { e.preventDefault(); closeTable(); return; }
    if (S.tbl && S.tbl.key(e.code)) e.preventDefault();
    else if (e.code === 'KeyM') DDVolume.toggle();
    return;
  }
  if (S.mode === 'roulette') {
    if (e.code === 'Escape') { e.preventDefault(); closeRoulette(); return; }
    if (S.rlui && S.rlui.key(e.code)) { e.preventDefault(); return; } // M y veut dire « manque », pas « couper le son »
  }
  if (e.code === 'KeyM') { DDVolume.toggle(); return; }
  if (S.mode === 'slots') {
    if (e.code === 'Escape') { e.preventDefault(); closeSlots(); return; }
    if (S.ui && S.ui.key(e.code)) e.preventDefault();
    return;
  }
  if (S.mode === 'roulette') return;
  if (S.mode === 'panel') {
    if (e.code === 'Escape' || (e.code === 'Tab' && hud.panel.querySelector('.tp'))) { e.preventDefault(); closePanel(); }
    return;
  }
  if (e.code === 'Tab') { e.preventDefault(); showTeleport(); return; }
  if (e.code === 'KeyE' || e.code === 'Enter') { act(); return; }
  if (e.code === 'KeyL') { showBoard(); return; }
  if (e.code === 'KeyC') { showStats(); return; }
  if (e.code === 'KeyJ') { showDefis(); return; }
  S.keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => S.keys.delete(e.code));
addEventListener('blur', () => S.keys.clear());

stage.addEventListener('click', () => {
  sfx.unlock();
  if (radioUi.open) { radioUi.close(); return; }
  if (S.mode !== 'walk' || S.touchUsed) return;
  if (locked() || S.kb) { act(); return; }
  try { const r = casino.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* pas de verrou (iframe sans droit) : on regarde au glisser */ }
});
addEventListener('mousemove', (e) => {
  if (locked()) { S.look.dx += e.movementX * 0.0022; S.look.dy += e.movementY * 0.0022; }
});

// tactile : moitié gauche = se déplacer, moitié droite = regarder
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || S.mode !== 'walk') return;
  S.touchUsed = true; sfx.unlock();
  const left = e.clientX < innerWidth / 2;
  S.touch[left ? 'move' : 'look'] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  const t = S.touch;
  if (t.move && t.move.id === e.pointerId) { t.move.x = e.clientX; t.move.y = e.clientY; }
  if (t.look && t.look.id === e.pointerId) { S.look.dx += (e.clientX - t.look.x) * 0.005; S.look.dy += (e.clientY - t.look.y) * 0.005; t.look.x = e.clientX; t.look.y = e.clientY; }
});
const endTouch = (e) => { for (const k of ['move', 'look']) if (S.touch[k] && S.touch[k].id === e.pointerId) S.touch[k] = null; };
addEventListener('pointerup', endTouch); addEventListener('pointercancel', endTouch);

function moveInput() {
  const k = S.keys;
  const ar = !S.kb; // sans souris, les flèches tournent la vue au lieu de marcher
  let f = (k.has('KeyW') || (ar && k.has('ArrowUp')) ? 1 : 0) - (k.has('KeyS') || (ar && k.has('ArrowDown')) ? 1 : 0);
  let s = (k.has('KeyD') || (ar && k.has('ArrowRight')) ? 1 : 0) - (k.has('KeyA') || (ar && k.has('ArrowLeft')) ? 1 : 0);
  const tm = S.touch.move;
  if (tm) { const dx = tm.x - tm.x0, dy = tm.y - tm.y0, d = Math.hypot(dx, dy); if (d > 12) { s = dx / Math.max(d, 60); f = -dy / Math.max(d, 60); } }
  return { f, s, run: k.has('ShiftLeft') || k.has('ShiftRight') };
}

// ------------------------------------------------------------------ boucle
let raf = 0, last = performance.now(), slow = 0;
function frame(now) {
  if (!S.alive) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const walking = S.mode === 'walk';
  if (walking && S.kb) {
    const k = S.keys;
    S.look.dx += ((k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0)) * TURN * dt;
    S.look.dy += ((k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0)) * TILT * dt;
  }
  if (casino) casino.setBeat(sfx.beat());
  if (casino) casino.step(dt, walking ? moveInput() : null, walking ? S.look : null);
  if (casino) sfx.listen(casino.pos.x, casino.pos.z, casino.pos.yaw);
  if (paroles) paroles.follow();
  S.look.dx = S.look.dy = 0;
  S.near = walking && casino ? casino.nearest() : null;
  // une personne qu'on regarde bien passe devant un lieu de jeu (la grande roue se tourne de loin : on y préfère les gens)
  const one = walking && paroles && casino ? casino.nearestPerson() : null, bar = S.near && S.near.kind === 'bar';
  S.who = one && paroles.info(one.id) && !(bar && one.id === ici('gaspard')) && (!S.near || S.near.reach > 3 || one.aim > 0.965) ? one.id : null;
  const g = S.who && paroles.info(S.who);
  hud.hint(g ? `<kbd>E</kbd> Parler à ${esc(g.nom)} <small>${esc(g.role)}</small>` : S.near ? `<kbd>E</kbd> ${hintOf(S.near)}` : '');
  watchFps(now);
  slow += dt;
  if (slow >= 0.25) { slow = 0; tick(); }
}
// l'image s'allège toute seule si le PC ne suit pas (moins de 24 images par seconde pendant 3 s), sans jamais remonter
const FPS = { t: 0, n: 0, bad: 0 };
function watchFps(now) {
  if (!casino || !casino.ready || document.hidden || now - FPS.t > 3000) { FPS.t = now; FPS.n = FPS.bad = 0; return; } // chargement, onglet caché ou longue pause : on repart
  FPS.n++;
  if (now - FPS.t < 1000) return;
  const fps = FPS.n * 1000 / (now - FPS.t);
  FPS.t = now; FPS.n = 0; FPS.bad = fps < 24 ? FPS.bad + 1 : 0;
  if (FPS.bad < 3 || S.q >= 3 || S.qSet || S.gfx) return;
  FPS.bad = 0; S.q++; casino.setGfx(valuesOf(gfxNow()));
  if (S.q === 1) hud.toast('Affichage allégé pour que le jeu reste fluide sur ton PC.', 4);
}
// la présentatrice du défilé : une tenue sur deux à chaque tour, le final et le salut ; elle se tait pour ceux qui jouent
function annonce() {
  const st = casino && isVip() && casino.show.st, c = st && st.cue; if (!c) return;
  st.cue = null;
  if (!paroles || !(S.mode === 'walk' || (S.mode === 'table' && !S.tableId)) || (c.i !== undefined && (c.i + c.lap) % 2)) return;
  paroles.say('garance', c.final ? 'final' : c.salut ? 'salut' : `p${c.i}`, { mine: false, micro: true });
}
function hintOf(s) {
  if (s.kind === 'board') return 'Voir le classement';
  if (s.kind === 'cases') return 'Ouvrir des caisses';
  if (s.kind === 'roulette') return `S'asseoir à la roulette · ${RLC.phase === 'bets' ? `mises encore ${Math.max(0, Math.ceil((RLC.endsAt - Date.now()) / 1000))} s` : 'la bille tourne'}`;
  if (s.kind === 'bar') return 'Commander au bar';
  if (s.kind === 'lift') return isVip() ? 'Ascenseur · remonter au grand casino' : S.wallet.vip ? 'Ascenseur · descendre au salon VIP' : `Salon VIP · carte à ${E.fmt(VP.CARD)}`;
  if (s.kind === 'cabaret' && isVip()) return 'S\'asseoir au premier rang · Défilé Maison Arcadia';
  if (s.kind === 'cabaret') return 'S\'asseoir devant la revue · Cabaret Le Velours';
  if (s.kind === 'wheel') return S.wheelSpin ? 'La roue tourne…' : E.canWheel(S.wallet) ? 'Tourner la grande roue' : `Grande roue dans ${countdown(E.wheelReadyAt(S.wallet) - Date.now())}`;
  return s.ready ? `Jouer · ${s.title}` : `${s.title} · bientôt`;
}
function tick() {
  const now = Date.now();
  rlLead(now);
  if (casino) {
    // ce que la barre du jeu recouvre, pour recadrer l'image au-dessus ; et ce qu'on entend d'ici
    const bar = $('#game').hidden ? null : $('#game').querySelector('.slot-bar, .rl-bar');
    casino.setInset(bar ? Math.max(0, innerHeight - bar.getBoundingClientRect().top + 6) : 0);
    const near = (x, z, r) => Math.max(0, 1 - Math.hypot(casino.pos.x - x, casino.pos.z - z) / r);
    sfx.place(near(casino.near.bar.x, casino.near.bar.z, 16), Math.max(...casino.near.slots.map(([x, z]) => near(x, z, 9))), casino.near.stage ? near(casino.near.stage.x, casino.near.stage.z + Math.max(-(casino.near.stage.half || 0), Math.min(casino.near.stage.half || 0, casino.pos.z - casino.near.stage.z)), 13) : 0, isVip() ? 0 : marble(casino.pos.z));
  }
  annonce();
  paroles && paroles.step(S.mode === 'walk');
  if (S.rlui && RLC.phase === 'bets') rlRender();
  // minuit passé pendant qu'on joue : le bonus tombe tout seul
  const got = E.claimDaily(S.wallet, now);
  if (got) {
    save(); if (!(S.ui && S.ui.busy)) S.disp = S.wallet.capital;
    hud.toast(`Nouveau jour : <b>+${E.fmt(got)}</b>`, 5); sfx.play('chime');
    if (S.mode === 'panel' && hud.panel.querySelector('.broke')) closePanel();
    S.ui && S.ui.refresh();
  }
  // un défi réussi est payé quand le solde affiché a rattrapé le vrai : jamais avant la fin d'une carte ou d'un rouleau
  if (S.disp === S.wallet.capital && !S.wheelSpin && !(S.ui && S.ui.busy)) {
    const won = E.payDefis(S.wallet, now);
    if (won.length) { S.disp = S.wallet.capital; S.dirty = true; save(); sfx.play('chime'); hud.toast(won.map((d) => `Défi réussi : ${esc(d.text)} <b>+${E.fmt(d.prize)}</b>`).join('<br>'), 6); S.ui && S.ui.refresh(); }
  }
  hud.defis(E.defis(S.wallet, now));
  hud.wallet(S.disp, E.nextClaimAt(now), now, E.wheelReadyAt(S.wallet));
  const cd = hud.panel.querySelector('[data-countdown]');
  if (cd) cd.textContent = countdown(+cd.dataset.countdown - now);
  if (S.dirty || now - S.sendT > 4000) { S.dirty = false; S.sendT = now; publish(); }
}

// ------------------------------------------------------------------ rôle et réseau
function exit() {
  if (!H.embedded) { location.reload(); return; }
  teardown(); H.exit();
}
function teardown() {
  if (!S.alive) return;
  S.alive = false;
  cancelAnimationFrame(raf); clearInterval(radioTimer); radio.dispose();
  closeSlots();
  paroles && paroles.dispose();
  casino && casino.dispose();
  sfx.dispose();
}
addEventListener('pagehide', teardown);

function boot(info) {
  S.role = H.embedded ? info.role : 'solo';
  S.myId = H.embedded ? info.myId : 0;
  if (H.embedded) {
    H.on('msg', onMsg);
    H.on('roster', () => {
      if (H.info.role === 'host' && S.role !== 'host') { S.role = 'host'; rlTakeOver(); } // l'hôte est parti : je rassemble les comptes et mène la roulette à mon tour
      S.dirty = true;
      if (S.role === 'host') broadcastSeats(); // les places des joueurs partis se libèrent
      else if (S.spotId || S.tableId) H.send('host', { t: 'seat', m: S.spotId || S.tableId }); // un nouvel hôte apprend où je suis assis
    });
    H.signalReady();
  }
  if (QS.has('debug')) import('../backrooms/view/lifedebug.js').then(({ createLifeDebug }) => { // F8 : chaque système, à couper avec les chiffres
    const n = (v, d = 1) => (v || 0).toFixed(d);
    const g = createLifeDebug(() => { const m = (casino && casino.move) || {}, v = gfxNow(); return {
      bob: `pas ${n(m.steps)}, tête ${n(m.y * 100)} cm`, kick: `+${n(m.kick)}°`, blur: m.blur ? `avance de ${n(m.blur * 200)} cm` : 'au repos', mirror: v.mirror, shade: v.shade, halo: v.halo,
      echo: `marbre ${Math.round((sfx.stone || 0) * 100)} %`, steps: casino ? `sol : ${casino.ground(casino.pos.x, casino.pos.z)}` : '' }; }, LIEU);
    addEventListener('keydown', (e) => { if (g.key(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); sfx.setLevels(); } }, true);
  });
  if (QS.has('debug')) window.__casino = { S, E, get casino() { return casino; }, goLevel, get paroles() { return paroles; }, hud, RLR, RLC, RD, radio, sfx }; // RLR.endsAt = 0 : passer à la phase suivante
  if (E.isBroke(S.wallet)) showBroke(); else openPanel(welcomeHtml(claimed, S.wallet, S.kb));
  if (claimed) sfx.play('chime');
  tick();
  raf = requestAnimationFrame(frame);
  waitRoom();
}
// écran de chargement : il ne s'en va que quand la salle est prête (le Hub garde le sien par-dessus pendant ce temps)
function waitRoom() {
  const el = $('#loading'), bar = el.querySelector('i'), t0 = performance.now(); let k = 0;
  const iv = setInterval(() => {
    if (S.alive && casino && !casino.ready && performance.now() - t0 < 60000) { k = Math.max(k, casino.progress); bar.style.transform = `scaleX(${k.toFixed(3)})`; return; }
    clearInterval(iv); bar.style.transform = 'none'; el.classList.add('gone'); setTimeout(() => el.remove(), 500);
  }, 100);
}
if (H.embedded) H.on('init', boot); else boot({ role: 'solo', myId: 0 });
