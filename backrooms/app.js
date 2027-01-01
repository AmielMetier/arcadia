// The Backrooms - Logique applicative principale, entrées clavier/souris et boucle de jeu
import { BackroomsSim, DT, DEPART_T, PIPES_LEVEL, OCEAN_LEVEL, ARRIVE_T, INV_SIZE, HOTEL_LEVEL, MALL_LEVEL, DOCK_OPEN_T, DOCK_CLOSE_T, ALARM_T, DUCT_LAND, startLevel } from './engine/sim.js';
import { createStairRide } from './view/stairwell.js';
import { installMallSfx } from './view/mallAudio.js';
import { floorKey as mallFloorKey } from './view/mall.js';
import { hasLineOfSight } from './engine/nav.js';
import { bfs, CELL_SIZE, cellsOnSeg, T } from './engine/map.js';
import { createBackroomsScene, setMonsterMode, setSceneOptions, onGlContext, sceneGl, wetField } from './view/scene.js';
import { PRESET_LEVELS } from './view/gfx.js';
import { stridePhase } from './view/camlife.js';
import { setLife } from './view/life.js';
import { createSlideRide } from './view/slide.js';
import { MOUTH, SLIDES } from './engine/poolrooms.js';
import { BackroomsSfx } from './view/sfx.js';
import { hotelUi } from './view/hotelExit.js';
import { createVoice } from './view/voice.js';
import { createCloner } from './view/clone.js';
import { createHearer } from './view/hear.js';
import { BackroomsHUD, levelName, levelSub, LORE, loreOf, hearTape, tapesHeard, store, NOTES, readNote, loreComplete, FINAL_LORE } from './view/hud.js';
import { parseWords } from './engine/hotel.js';
import { vault, vaultOpen, vaultKey, openVault, storedKey, rememberKey, keyFromPhrase } from './view/vault.js';

// Level 5, version VIP : les mots du fichier backrooms/password_level5/mots.txt (6 lettres, un par ligne) ; sans
// fichier (ou sans mot valide), la liste standard
let vipWords = null;
fetch('password_level5/mots.txt', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.text() : ''))
  .then((t) => {
    const w = parseWords(t);
    vipWords = w.length ? w : null;
    if (sim && monstersVip && vipWords) sim.words = vipWords;
  })
  .catch(() => {});

const H = window.HubBridge;
const stageEl = document.getElementById('stage');
const hudEl = document.getElementById('hud');

let sim = null;
let scene = null;
// la descente en toboggan des Poolrooms (slide.js) : avant l'écran de chargement, puis après ; rideDelay : le temps
// de s'asseoir au bord et de s'y glisser (dans la scène) avant que le tube prenne l'image
let ride = null;
let rideDelay = 0;
let boardedAt = -1; // quand ce joueur-ci s'est glissé dans un toboggan (temps de la partie)
const ENTRY_T = 1.1;
let sfx = null;
let hud = null;
const stride = stridePhase(); // la phase de ses pas : le bruit, le balancement de la tête et les jambes la partagent
const roomEar = { t: 0, space: 0.3 }; // l'espace autour de l'oreille, pour l'écho (quelques fois par seconde)
let stalkCryT = 12; // Level 1 : le prochain cri lointain de l'entité qui rôde
let callT = 6; // prochaine fois que la voix qui appelle se fait entendre (Level 1, mode VIP)
let letterN = 0; // lettres ramassées à l'hôtel (pour le registre)
let monsterStepT = 0; // sans entité animée (mode VIP du Level 1) : le prochain pas, à la minuterie
// l'entité entendue comme un joueur : ce qui la sépare de l'oreille (occ, détour par les couloirs) et l'espace autour
// des deux (space, pour l'écho), recalculés quelques fois par seconde
const entEar = { t: 0, occ: 0, space: 0.3, spaceS: 0.3 };
// la dernière image de traque : { danger, occl } (null hors traque) ; ses pas, eux, viennent de son animation
let entChase = null;
const onMonsterStep = (foot) => {
  if (sfx && entChase && sim && sim.hasMonster) sfx.monsterStep(entChase.danger, sim.monster, entChase.occl, foot);
};
// l'espace autour d'un point : la longueur libre moyenne de 12 rayons (jusqu'à 18 m), de 0 (couloir étroit) à 1
// (grande salle)
function spaceAt(m, x, z) {
  if (!m || !m.isWalkableWorld) return 0.3;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    let r = 0.6;
    while (r < 18 && m.isWalkableWorld(x + dx * r, z + dz * r)) r += 0.6;
    sum += r;
  }
  return Math.max(0, Math.min(1, (sum / 12 - 3.5) / 9));
}
// le détour qu'un son doit faire par les couloirs pour aller de a à b, de 0 (presque tout droit) à 1 (6 m de plus
// qu'en ligne droite, ou pas de passage)
function detourOf(m, ax, az, bx, bz) {
  if (!m || !m.grid || !m.W) return 1;
  const W = m.W;
  const H = m.H || m.W;
  const cl = (v, n) => Math.max(0, Math.min(n - 1, v));
  const ax0 = cl(Math.floor(ax / CELL_SIZE), W);
  const az0 = cl(Math.floor(az / CELL_SIZE), H);
  const bx0 = cl(Math.floor(bx / CELL_SIZE), W);
  const bz0 = cl(Math.floor(bz / CELL_SIZE), H);
  const d = bfs(m.grid, W, H, ax0, az0);
  // l'entité peut se tenir dans une case qui bloque (une cloison fine) : on passe par une case voisine
  let best = d[bz0 * W + bx0];
  if (best < 0) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = bx0 + dx;
      const z = bz0 + dz;
      if (x < 0 || z < 0 || x >= W || z >= H) continue;
      const v = d[z * W + x];
      if (v >= 0 && (best < 0 || v + 1 < best)) best = v + 1;
    }
  }
  if (best < 0) return 1;
  const extra = (best - (Math.abs(bx0 - ax0) + Math.abs(bz0 - az0))) * CELL_SIZE;
  return Math.max(0, Math.min(1, extra / 6));
}
const goatHoofT = []; // Level 2 : le prochain coup de sabot de chaque chèvre
let goatBellT = 0; // la cloche du bouc alpha
let goatHint = false; // le conseil « elles craignent la lumière », une fois par partie
const goatHoofN = [];
let deathNear = false; // le son de la mort a été joué (il revient quand l'entité s'est éloignée)
// le bilan de la bande (ce qu'elle a vu de toi), tenu sur cet écran
let runStats = { seen: 0, rushes: 0, escapes: 0, closest: Infinity, haunts: 0 };
let lastAbyss = false; // le dernier mort est tombé dans un puits sans fond (texte et délai de l'écran de fin)
let lastThirst = false; // … ou s'est effondré, mort de soif
let runT = 0; // secondes de course d'affilée (le souffle qui s'emballe)
let neonWakeAt = 0; // le dernier grésillement de néon entendu sur son passage (pas plus d'un tous les 90 ms)
let echoT = 0; // fausse alerte : quelqu'un marche derrière toi, à ton rythme
let hauntAt = 0; // spectateur : quand on pourra de nouveau faire un signe (sur cet écran)
// Carte du jour : la même graine pour tout le monde, ce jour-là
const dailyOf = (d = new Date()) => {
  const k = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return { seed: (Math.imul(k, 2654435761) >>> 0) % 100000, key: String(k), label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) };
};
let dailyLabel = null;
// difficulté adaptative (hôte ou seul) : 0 à 1, 0,5 au départ
const SKILL_KEY = 'backrooms_skill';
const nudgeSkill = (d) => store.set(SKILL_KEY, Math.max(0, Math.min(1, (+store.get(SKILL_KEY, 0.5) || 0.5) + d)));
const otherStepT = new Map(); // prochain pas de chaque autre joueur
let heartShown = 0; // battements par minute du cœur (0 : on ne l'entend pas)
let valveSound = false; // une vanne grince sous nos mains
let crouchShown = false;

// Réseau : l'hôte fait tourner la partie et envoie un instantané ~20 fois par seconde ; un invité se déplace chez lui
// (pour que ça réponde tout de suite), envoie ses commandes et reçoit tout le reste de l'hôte.
const NET = {
  role: 'solo', // 'solo' | 'host' | 'guest'
  myId: 0,
  run: 0,
  tick: 0,
  inputs: {}, // hôte : dernières commandes de chaque invité
  actions: {}, // hôte : lampe et objets demandés par chaque invité, en attente du prochain pas
  events: [], // hôte : événements à envoyer aux invités
  lastHost: 0, // invité : dernier message de l'hôte
  goneAt: {}, // hôte : depuis quand chaque joueur manque au salon (parti, en reconnexion, retourné au salon)
  seenReady: new Set(), // les joueurs qu'on a vus dans le jeu
  quit: new Set(), // ceux qui en sont ressortis (retour au salon) : pas dans la prochaine partie (« Rejouer »)
};
const multi = () => NET.role !== 'solo' && sim && sim.players.length > 1;
const send = (to, m, vol) => H && H.embedded && H.send(to, m, vol ? { volatile: true } : undefined);

// Gestion des touches du clavier
// Mode sans souris (comme Mystère Mystère) : ZQSD pour marcher, les flèches tournent la vue, Échap ou P met en pause.
const TURN = 2.2; // vitesse de la vue aux flèches (rad/s)
const TILT = 1.4;
const keys = {};
let mouseDx = 0;
let mouseDy = 0;
let isPointerLocked = false;
// la page n'a pas droit au verrouillage de la souris (aperçu intégré, iframe sans permission) : on regarde autour de soi
// en glissant, bouton enfoncé
let noLock = false;
let toggleFlashlightRequested = false; // touche 1 : la lampe
let useRequested = null; // (tests) une case d'objet précise à utiliser
// actions du prochain pas : E utilise la case choisie, F ramasse, T siffle
const act = { use: false, pick: false, drop: false, whistle: false, jump: false, struggle: 0, qte: undefined };
// Poolrooms : un poisson accroché, les quatre flèches du mini-jeu (0 gauche, 1 haut, 2 droite, 3 bas)
const QTE_KEYS = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3 };
let crouchOn = false; // C : s'accroupir / se relever (bascule)
let camOn = false; // V : sortir / ranger le caméscope
let tapeShown = false; // « tout au caméscope » : ce qui a été dit à la scène
let airborne = false; // en plein saut (pour le bruit de la réception)
let selRequested = 0; // touches 2 et 3 : choisir la case d'objet (1 à INV_SIZE)
let codeRequested = null; // Level 5 : le code tapé sur le clavier de la porte de secours
let kbMode = false;
let paused = true; // la partie attend qu'on prenne le contrôle
let started = false; // la première prise en main (avant : l'écran titre)
let padCrouch = false; // accroupi à la manette (stick droit enfoncé : bascule)
// L'image perdue (le contexte WebGL repris par le système ou le pilote) : le navigateur la rend en général en quelques
// secondes. En attendant, on le dit au lieu de laisser une image figée, et seul, le monde attend (voir la boucle)
let glLost = 0; // l'heure de la perte (ms) ; 0 : l'image est là
let glWarned = false; // « recharge la page » déjà dit (l'image ne revient pas)
onGlContext((ok) => {
  glLost = ok ? 0 : performance.now();
  glWarned = false;
  if (hud) hud.toast(ok ? 'VIDEO SIGNAL RESTORED' : 'VIDEO SIGNAL LOST · RECOVERING', ok ? 2.5 : 600);
});

// Réglages du joueur (sur cet appareil) : souris, image, accessibilité
// (tape : « tout au caméscope », l'image entière en 4:3 avec la seule incrustation du caméscope : 'auto' = au Level 17
// seulement, 'on' = partout, 'off' = jamais)
const OPT_DEFAULT = { sens: 1, invertY: false, fov: 72, motion: 1, blur: 1, bright: 1, reduceFlashes: false, subs: false, layout: 'auto', quality: 'auto', gfx: {}, life: {}, mic: 'on', voiceVol: 1, clone: 'off', cloneAsked: false, tape: 'auto' };
const OPTS = { ...OPT_DEFAULT, ...store.get('backrooms_opts', {}) };
// anciens réglages : « appuyer pour parler » et « micro ouvert » ne font plus qu'un (la voix de proximité est toujours ouverte)
if (OPTS.mic !== 'off') OPTS.mic = 'on';
let detectedQwerty = false;
const qwerty = () => OPTS.layout === 'qwerty' || (OPTS.layout === 'auto' && detectedQwerty);
const tapeOn = () => OPTS.tape === 'on' || (OPTS.tape === 'auto' && !!sim && sim.level === MALL_LEVEL);
function applyOpts() {
  setLife(OPTS.life);
  setSceneOptions({ fov: OPTS.fov, motion: OPTS.motion, blur: OPTS.blur, brightness: OPTS.bright, reduceFlashes: OPTS.reduceFlashes, quality: OPTS.quality, gfx: OPTS.gfx, tape: tapeOn() });
  if (hud) {
    hud.qwerty = qwerty();
    hud.reduceFlashes = OPTS.reduceFlashes;
    hud.calibrate(OPTS.bright, true);
    if (paused) hud.showPause(true, kbMode, !started, resumeLevel());
  }
  if (sfx) sfx.onCaption = OPTS.subs ? (text, dir) => hud && hud.caption(text, dir) : null;
  if (voice) voice.setVolume(OPTS.voiceVol);
}

// Voix de proximité (toujours ouverte, sans touche) et talkie-walkie (R maintenu) : WebRTC entre joueurs, signalisation par le salon (view/voice.js)
let voice = null;
let micWarned = false;
const sfxRef = { get ctx() { return sfx && sfx.ctx; }, get verb() { return sfx && sfx.verb; }, get level() { return sfx ? sfx.roomLevel || 0 : 0; }, moveTo: (...a) => sfx && sfx.moveTo(...a), caption: (...a) => sfx && sfx.caption(...a) };
// Les règles qu'on apprend en jouant : la première fois (et encore une seconde fois) qu'une règle joue contre ou pour
// le joueur, une ligne la dit, juste après. Gardé d'une partie à l'autre.
const LEARN = {
  stare: 'It charged because you stared at it · look away and keep moving',
  light: "It won't step into the bright light · until the power goes out",
};
function learn(k) {
  if (!LEARN[k] || !hud) return;
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem('backrooms.learned') || '{}') || {};
  } catch (e) {
    seen = {};
  }
  if ((seen[k] || 0) >= 2) return;
  seen[k] = (seen[k] || 0) + 1;
  try {
    localStorage.setItem('backrooms.learned', JSON.stringify(seen));
  } catch (e) {
    /* stockage plein ou interdit : on le redira */
  }
  setTimeout(() => hud && hud.toast(LEARN[k], 5.5), 1200);
}

// la voix qui ne passe pas en direct avec quelqu'un : on le dit (une fois par joueur et par état)
const voiceSaid = new Map();
function voiceTrouble(id, kind) {
  if (voiceSaid.get(id) === kind || (kind === 'direct' && !voiceSaid.has(id))) return;
  voiceSaid.set(id, kind);
  const p = sim && sim.players.find((q) => q.id === id);
  const name = ((p && p.name) || 'a player').toUpperCase();
  if (!hud) return;
  if (kind === 'relay') hud.toast(`Voice · no direct link with ${name} · going through the server (lower quality)`);
  else if (kind === 'failed') hud.toast(`Voice · can't reach ${name} · this browser can't send through the server`);
  else hud.toast(`Voice · direct link with ${name} restored`);
}
// Level 1 : on ne sait pas toujours quoi faire dans l'entrepôt. Sans progrès de l'équipe pendant un moment, le
// bandeau d'objectif revient et le caméscope souffle une indication, de plus en plus précise (une seule à la fois)
const L1_HINT_T = [70, 140, 210, 300]; // s sans progrès avant chaque indication
let l1Hint = { key: '', t: 0, n: 0 };
// Level 0 : toute l'équipe en bas, l'escalier cadenassé : on le dit une fois (le caméscope montre la clé du bas)
let belowTold = false;
function belowStep() {
  if (!sim || !hud || sim.level !== 0) return void (belowTold = false);
  if (belowTold || sim.state !== 'playing' || !sim.stuckBelow(sim.player)) return;
  belowTold = true;
  hud.toast(multi() ? 'Everyone is downstairs and the stairwell is padlocked · this floor has its own key · follow the camcorder arrow (V)' : 'The stairwell is padlocked · this floor has its own key · follow the camcorder arrow (V)', 7);
}
function l1HintStep(dt) {
  if (sim && sim.level !== 1) l1Hint.told = false;
  if (!sim || !hud || sim.level !== 1 || sim.state !== 'playing' || sim.player.status !== 'alive') return;
  // à l'arrivée : où en est la voix clonée (sinon on ne sait pas pourquoi l'entité ne fait que répéter)
  if (!l1Hint.told && multi() && sim.time > 8) {
    l1Hint.told = true;
    const mates = sim.players.filter((q) => q.id !== sim.player.id);
    if (OPTS.clone !== 'on') hud.toast('Voice cloning is off on your side · the entity can only replay real phrases · turn it on in Settings ⚙ (every player must agree)', 7);
    else if (voice) {
      const ready = mates.map((q) => `${q.name}: ${voice.fakeCount(q.id)}`).join(' · ');
      hud.toast(cloner && cloner.state === 'error' ? 'Voice cloning failed to load in this browser · the entity only replays real phrases' : `Invented phrases ready · ${ready}${mates.some((q) => !voice.fakeCount(q.id)) ? ' (0: that player did not agree, or not enough of their voice was heard on Level 0)' : ''}`, 7);
    }
  }
  const carry = (sim.fuses || 0) > (sim.delivered || 0);
  const key = `${sim.fuses}:${sim.delivered}:${sim.mains}:${sim.powered}`;
  if (key !== l1Hint.key) l1Hint = { key, t: 0, n: 0, told: l1Hint.told };
  l1Hint.t += dt;
  if (l1Hint.n >= L1_HINT_T.length || l1Hint.t < L1_HINT_T[l1Hint.n] || sim.liftCallT > 0 || sim.powered) return;
  const k = l1Hint.n++;
  let tips;
  if ((sim.delivered || 0) >= 3 && !sim.mains)
    tips = ['The camcorder (V) now points to the main breakers · the signal says BREAKER', 'Several breakers must be on at the same time · split up and count down out loud', 'A breaker only holds a few seconds · the guard post console can hold one for you while someone sits there', 'Use the walkie-talkie (R) to sync: "3, 2, 1, now"'];
  else if (carry)
    tips = ['A fuse is in a pocket · bring it to the panel next to the freight elevator', 'Follow the camcorder signal (V): it reads FREIGHT ELEVATOR', 'Put the fuse in the panel with F', 'If it chases you, lock yourself in a safe room: pull the lever from inside'];
  else
    tips = ['Take out the camcorder (V) · the more bars, the closer the fuse', 'The last fuse is hidden in a staff locker · press F in front of lockers to search them', 'The guard post (the room with screens) shows the cameras · tell the others where the fuses are', `Something may wear a teammate's face · if "they" call you from afar on the radio, check before you go`];
  hud.toast(`Hint · ${tips[k % tips.length]}`, 6);
  hud.lastCount = null; // (le bandeau d'objectif revient)
}
function ensureVoice() {
  if (!voice) {
    voice = createVoice({ send: (to, m, vol) => send(to, m, vol), myId: NET.myId, sfx: sfxRef, onTrouble: voiceTrouble });
    voice.setVolume(OPTS.voiceVol);
    voice.setClone(OPTS.clone === 'on');
  }
  return voice;
}
// La voix clonée (view/clone.js) : seulement si le joueur l'a autorisée dans les réglages. Le modèle se charge dès le
// début de la partie (tout le Level 0 pour télécharger et préparer les voix), à plusieurs seulement
let cloner = null;
let clonerT = 0;
let hearer = null; // la transcription de ses propres phrases (view/hear.js)
let cloneAsking = false;
const cloneLang = () => (/^fr/i.test(navigator.language || '') ? 'fr' : 'en');
function cloneStep(dt) {
  // la question, une seule fois, à la première partie à plusieurs (sur l'écran titre si on y est encore)
  if (multi() && !OPTS.cloneAsked && !cloneAsking && hud && hud.askClone && OPTS.mic !== 'off') {
    cloneAsking = true;
    if (document.pointerLockElement) document.exitPointerLock();
    hud.askClone(cloneLang()).then((ok) => {
      cloneAsking = false;
      setOpt('cloneAsked', true);
      setOpt('clone', ok ? 'on' : 'off');
      if (voice) voice.setClone(ok);
    });
  }
  const on = OPTS.clone === 'on' && multi() && started;
  if (!on) {
    if (cloner) { cloner.dispose(); cloner = null; }
    if (hearer) { hearer.dispose(); hearer = null; voice.setOnSaid(null); }
    return;
  }
  clonerT -= dt;
  if (clonerT > 0) return;
  clonerT = 1;
  if (!cloner) cloner = createCloner({ voice, lang: cloneLang(), names: () => (sim ? sim.players.map((q) => ({ id: q.id, name: q.name })) : []) });
  if (!hearer) {
    hearer = createHearer({ lang: cloneLang(), onText: (n, text) => voice && voice.sendText(n, text) });
    voice.setOnSaid((n, audio) => hearer && hearer.push(n, audio));
  }
  cloner.tick();
}
// le micro : demandé au lancement, même seul (la voix fait du bruit : l'entité l'entend), sinon à la première touche R
function askMic(force = false) {
  if (OPTS.mic === 'off') return;
  const v = ensureVoice();
  if (v.micState === 'on' || v.micState === 'asking') return;
  v.enableMic().then((ok) => {
    if (!ok && !micWarned && hud) {
      micWarned = true;
      hud.toast('Microphone blocked · no voice chat, no radio');
    }
  });
}
// Les graphismes un par un : tant qu'on suit une qualité toute faite, chaque ligne montre son niveau dans celle-ci ; en
// toucher une passe en « Perso », les autres gardant ce qu'elles montraient
const LINES_OF = { auto: 'auto', low: 480, medium: 600, high: 2880, ultra: 2880 };
const gfxLevels = () => (OPTS.quality === 'custom' ? { ...PRESET_LEVELS.high, lines: 'auto', ...OPTS.gfx } : { ...(PRESET_LEVELS[OPTS.quality] || PRESET_LEVELS.high), lines: LINES_OF[OPTS.quality] || 'auto' });
// la vie du lieu (view/life.js) : un curseur par système, de 0 (coupé) à 150 %
const lifeItem = (k, label) => ({
  label,
  get: () => OPTS.life[k] ?? 1,
  set: (v) => setOpt('life', { ...OPTS.life, [k]: +v }),
  range: [0, 1.5, 0.1],
  format: (v) => (+v === 0 ? 'coupé' : `${Math.round(v * 100)} %`),
});
const gfxItem = (k, label, options) => ({
  label,
  get: () => gfxLevels()[k],
  set: (v) => {
    if (gfxLevels()[k] === v) return;
    OPTS.gfx = { ...gfxLevels(), [k]: v };
    setOpt('quality', 'custom');
  },
  options: options.map((o, i) => (Array.isArray(o) ? o : [i, o])),
});
function setOpt(k, v) {
  OPTS[k] = v;
  store.set('backrooms_opts', OPTS);
  applyOpts();
  if (k === 'bright' && hud && hud.calibrate) hud.calibrate(v);
}
// la disposition du clavier, quand le navigateur la donne (pour afficher ZQSD ou WASD)
try {
  navigator.keyboard?.getLayoutMap?.().then((m) => {
    detectedQwerty = m.get('KeyQ') === 'q';
    applyOpts();
  }).catch(() => {});
} catch (e) {}
// seul, on peut reprendre au dernier niveau atteint
const resumeLevel = () => (NET.role === 'solo' && sim && sim.level === 0 && !started ? store.get('backrooms_resume', 0) || null : null);
try {
  kbMode = localStorage.getItem('backrooms_kb') === '1';
} catch (e) {}

// L'intro, au premier lancement d'une partie au Level 0 : le vlog d'urbex au caméscope où l'exploratrice tombe dans une trappe,
// et le groupe saute le rejoindre. La partie reste en pause derrière ; Espace ou Entrée la passe.
let intro = null; // { el, video, pending } pendant qu'elle passe
let introRun = -1; // la partie dont on a déjà vu l'intro
function playIntro() {
  introRun = NET.run;
  const el = document.createElement('div');
  el.id = 'intro';
  // le mode VIP a la version sous-titrée (déchiffrée du coffre) ; le mode normal, l'image seule
  el.innerHTML = `<video src="${monstersVip && vault.intro ? vault.intro : 'video/intro.mp4'}" playsinline preload="auto"></video><div class="skip">SPACE · SKIP</div>`;
  document.body.appendChild(el);
  const video = el.querySelector('video');
  intro = { el, video, pending: false };
  const end = () => {
    if (!intro || intro.el !== el) return;
    const go = intro.pending;
    intro = null;
    removeEventListener('keydown', onKey, true);
    el.classList.add('out'); // le noir de la chute s'efface sur la moquette du Level 0
    setTimeout(() => el.remove(), 1600);
    if (go) setPaused(false);
  };
  const onKey = (e) => {
    if ((e.code === 'Space' || e.code === 'Enter') && video.currentTime > 1) {
      e.preventDefault();
      e.stopPropagation();
      end();
    }
  };
  addEventListener('keydown', onKey, true);
  video.addEventListener('ended', end);
  video.addEventListener('error', end);
  video.play().catch(end);
}

function setPaused(on) {
  // l'intro passe : le jeu reprendra à la fin
  if (intro && !on) {
    intro.pending = true;
    if (hud) hud.showPause(false, kbMode, false, null);
    return;
  }
  if (intro) intro.pending = false; // la souris lâchée pendant l'intro : on retrouvera l'écran de pause
  paused = on;
  if (!on && !started) {
    started = true;
    if (entry) enterLevel(); // la première prise en main d'une partie qui commence plus loin : son arrivée
  }
  if (on) for (const k in keys) keys[k] = false;
  if (hud) hud.showPause(on, kbMode, !started, resumeLevel());
  // seul, la pause fige l'image comme un magnétoscope
  if (scene && scene.freeze) scene.freeze(on && started && !multi() && sim && sim.state === 'playing');
  if (sfx && started && on && !multi() && sim && sim.state === 'playing') sfx.tapeStop();
}

function play() {
  if (sfx) sfx.unlock();
  askMic();
  if (!started && !intro && sim && sim.level === 0 && introRun !== NET.run && !/[?&](parkour|nointro)(&|=|$)/.test(location.search)) playIntro();
  const tactile = document.body.classList.contains('touch') || matchMedia('(pointer: coarse)').matches;
  if (tactile) document.body.classList.add('touch');
  if (kbMode || tactile) setPaused(false);
  else {
    // en mode « glisser », on retente quand même de verrouiller la souris à chaque clic : si ça passe, on en sort
    if (noLock) setPaused(false);
    try {
      const p = stageEl.requestPointerLock?.();
      if (p && p.catch) p.catch(lockRefused);
    } catch (e) {
      lockRefused();
    }
  }
}

// Le navigateur refuse de reverrouiller la souris pendant ~1 s après Échap : ce refus-là est passager (on reste en
// pause, un nouveau clic suffit). On ne passe à « cliquer-glisser pour regarder » que si le verrou est vraiment
// impossible (refusé deux fois hors de ce délai).
let lockExitAt = 0;
let lockFails = 0;
function lockRefused() {
  if (noLock) return;
  if (performance.now() - lockExitAt < 1800) {
    if (hud) hud.toast('Click again to look around');
    return;
  }
  if (++lockFails < 2) {
    if (hud) hud.toast('Click again to look around');
    return;
  }
  noLock = true;
  setPaused(false);
  if (hud) hud.toast('Mouse look: hold the click and drag · Esc to pause');
}
document.addEventListener('pointerlockerror', lockRefused);

function setKbMode(on) {
  kbMode = on;
  for (const k in keys) keys[k] = false;
  try {
    localStorage.setItem('backrooms_kb', on ? '1' : '0');
  } catch (e) {}
  if (on && document.pointerLockElement) document.exitPointerLock();
  if (hud) hud.showPause(paused, kbMode);
}

// V : sortir ou ranger le caméscope (image 4:3, signal des objectifs, mode nuit)
function toggleCam() {
  if (!sim || sim.player.status !== 'alive') return;
  camOn = !camOn;
  if (sfx) sfx.camcorder(camOn);
  // on ressort le caméscope au zoom de base
  camZoom = CAM_ZOOM_MIN;
  if (scene && scene.setCamZoom) scene.setCamZoom(camZoom);
}

// molette : la case d'objet suivante ou précédente ; caméscope sorti, le zoom de l'objectif (de ×1,5 à ×12), avec
// son petit moteur et la barre W–T de l'écran. Une molette crantée avance d'environ ×1,14 par cran, un pavé tactile
// en continu.
const CAM_ZOOM_MIN = 1.5;
const CAM_ZOOM_MAX = 12;
let camZoom = CAM_ZOOM_MIN;
// Pavé tactile quand la souris n'est pas verrouillée (mode « sans souris », iPad, où le verrou n'existe pas) : le
// défilement à deux doigts sert à regarder. Une molette crantée (lignes, ou grands pas entiers sans défilement de côté)
// garde le choix des cases, sauf en mode sans souris où tout défilement vient du pavé.
const PAD_K = 1.4;
function padLook(e) {
  if (isPointerLocked) return false;
  if (kbMode) return true;
  if (e.deltaMode !== 0) return false;
  if (!document.body.classList.contains('touch')) return false;
  return !(e.deltaX === 0 && Math.abs(e.deltaY) >= 100 && Number.isInteger(e.deltaY));
}
// Safari (macOS, iPad) : le pincement au pavé ne zoome pas la page
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
let wheelAcc = 0; // molette sans caméscope : le défilement accumulé vers la case suivante
let wheelT = 0; // et le dernier changement de case (un lancer de pavé tactile ne fait pas défiler toutes les cases)
// Level 1, assis au poste de garde : la caméra choisie (gauche / droite, la molette, les chiffres) et le sens du
// dernier appui (une poussée du stick ou du doigt change d'une seule caméra)
let deskCam = 0;
let deskEdge = 0;
function switchCam(i) {
  const n = sim && sim.map.cams ? sim.map.cams.length : 0;
  if (!n) return;
  const k = ((i % n) + n) % n;
  if (k === deskCam) return;
  deskCam = k;
  if (sfx) sfx.camSwitch();
}
window.addEventListener(
  'wheel',
  (e) => {
    if (paused || !sim || sim.player.status !== 'alive') return;
    e.preventDefault();
    // pavé tactile sans souris verrouillée (mode sans souris, iPad) : glisser à deux doigts tourne la vue comme on
    // déplacerait la souris (doigts vers la gauche, vue vers la gauche) ; pincer (ctrlKey) zoome le caméscope. Assis au
    // poste de garde, le glissé change de caméra, comme la molette
    if (padLook(e) && !e.ctrlKey && !sim.player.desk) {
      const k = PAD_K * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
      mouseDx -= e.deltaX * k;
      mouseDy -= e.deltaY * k;
      return;
    }
    if (e.ctrlKey && !camOn) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 4 : 1);
    // caméscope rangé : la molette passe d'une case d'objet à l'autre (un cran, ou 60 px de pavé tactile, par case) ;
    // au poste de garde, d'une caméra à l'autre
    if (!camOn) {
      const desk = sim.player.desk;
      wheelAcc = Math.sign(d) !== Math.sign(wheelAcc) ? d : wheelAcc + d;
      if ((Math.abs(wheelAcc) < 60 && Math.abs(d) < 50) || performance.now() - wheelT < 90) return;
      if (desk) switchCam(deskCam + (wheelAcc > 0 ? 1 : -1));
      else cycleSlot(wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
      wheelT = performance.now();
      return;
    }
    const z = Math.min(CAM_ZOOM_MAX, Math.max(CAM_ZOOM_MIN, camZoom * Math.exp(Math.max(-0.3, Math.min(0.3, -d * 0.0013)))));
    if (Math.abs(z - camZoom) < 1e-3) return;
    const dir = z > camZoom ? 1 : -1;
    camZoom = z;
    if (scene && scene.setCamZoom) scene.setCamZoom(camZoom);
    if (hud && hud.camZoom) hud.camZoom(camZoom, CAM_ZOOM_MIN, CAM_ZOOM_MAX);
    if (sfx) sfx.camZoom(dir);
  },
  { passive: false }
);
// zoomé, la visée ralentit d'autant : au plus fort du zoom, un geste de la souris ne fait plus valser l'image
const camAimK = () => (camOn ? Math.pow(CAM_ZOOM_MIN / camZoom, 0.9) : 1);

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (sfx) sfx.unlock();
  // spectateur : Espace ou les flèches changent le joueur regardé
  if (!paused && sim && sim.player.status !== 'alive' && ['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !e.repeat) {
    sim.spectate = (sim.spectate || 0) + (e.code === 'ArrowLeft' ? -1 : 1);
  }
  if (paused) {
    if (kbMode && (e.code === 'Enter' || e.code === 'Space')) play();
    return;
  }
  if (hud && hud.keypadOpen) {
    e.preventDefault();
    hud.keypadKey(e);
    return;
  }
  // un poisson accroché : les flèches servent au mini-jeu (et ne tournent pas la vue)
  if (sim && sim.player.fishQ && e.code in QTE_KEYS) {
    e.preventDefault();
    if (!e.repeat) act.qte = QTE_KEYS[e.code];
    return;
  }
  keys[e.code] = true;
  // agrippé : n'importe quelle touche sert à se débattre
  if (sim && sim.player.grabT > 0 && !e.repeat) {
    act.struggle++;
    return;
  }
  // 1 : allumer / éteindre la lampe ; 2 et 3 : choisir une case d'objet ; E : l'utiliser ; G : la poser par terre ;
  // F : ramasser, ou se cacher dans un casier ; T : siffler ; C : s'accroupir (bascule) ; Espace : sauter (accroupi :
  // se relever)
  const slot = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  // au poste de garde : les chiffres choisissent la caméra
  if (slot && !e.repeat && sim && sim.player.desk) switchCam(+slot[2] - 1);
  else if (slot && +slot[2] <= INV_SIZE + 1 && !e.repeat) useSlot(+slot[2] - 1);
  if (!e.repeat) {
    if (e.code === 'KeyE') act.use = true;
    else if (e.code === 'KeyG') act.drop = true;
    else if (e.code === 'KeyF') act.pick = true;
    else if (e.code === 'KeyT') act.whistle = true;
    else if (e.code === 'KeyC' && sim && sim.player.status === 'alive') crouchOn = !crouchOn;
    else if (e.code === 'KeyV') toggleCam();
    else if (e.code === 'Space' && sim && sim.player.status === 'alive') {
      if (crouchOn) crouchOn = false;
      else act.jump = true;
    }
    else if (e.code === 'KeyR') {
      askMic(true);
      if (!multi() && hud) hud.toast('The radio only hisses · no one else is out there');
    }
  }
  if ((kbMode || noLock) && (e.code === 'Escape' || e.code === 'KeyP')) setPaused(true);
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

// Tactile : glisser à gauche pour marcher (joystick), à droite pour regarder ; boutons Courir et Lampe
const touch = { move: null, look: null, run: false, crouch: false };
const touchBtns = document.createElement('div');
touchBtns.className = 'touch-btns';
touchBtns.innerHTML = '<button data-t="run">🏃<small>Run</small></button><button data-t="crouch">⤓<small>Crouch</small></button><button data-t="pick">✋<small>Pick up</small></button><button data-t="use">⚙<small>Use</small></button><button data-t="whistle">📣<small>Whistle</small></button><button data-t="jump">⤒<small>Jump</small></button><button data-t="cam">📹<small>Camera</small></button>';
document.body.appendChild(touchBtns);
const stick = document.createElement('div');
stick.className = 'touch-stick';
stick.hidden = true;
stick.innerHTML = '<i></i>';
document.body.appendChild(stick);
for (const b of touchBtns.querySelectorAll('button')) {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (sim && sim.player.grabT > 0) act.struggle++;
    else if (b.dataset.t === 'run') touch.run = true;
    else if (b.dataset.t === 'crouch') touch.crouch = !touch.crouch;
    else if (b.dataset.t === 'cam') toggleCam();
    else act[b.dataset.t] = true;
    b.classList.add('on');
  });
  const up = () => {
    if (b.dataset.t === 'run') touch.run = false;
    if (b.dataset.t !== 'crouch' || !touch.crouch) b.classList.remove('on');
  };
  b.addEventListener('pointerup', up);
  b.addEventListener('pointerleave', up);
  b.addEventListener('pointercancel', up);
}
// sans verrou (mode sans souris, iPad avec pavé tactile ou souris, aperçu sans permission) : cliquer-glisser regarde
let lookDrag = null;
stageEl.addEventListener('pointerdown', (e) => {
  if (sim && sim.player.grabT > 0 && !paused) act.struggle++;
  if (e.pointerType !== 'touch') {
    lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    // sur tablette, un clic au pavé tactile reprend la partie comme un toucher
    if (paused && document.body.classList.contains('touch')) play();
    return;
  }
  document.body.classList.add('touch');
  if (sfx) sfx.unlock();
  if (paused) setPaused(false);
  if (e.clientX < innerWidth * 0.45 && !touch.move) {
    touch.move = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    stick.hidden = false;
    stick.style.left = e.clientX + 'px';
    stick.style.top = e.clientY + 'px';
  } else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { stageEl.setPointerCapture(e.pointerId); } catch (err) {}
});
stageEl.addEventListener('pointermove', (e) => {
  const m = touch.move;
  const l = touch.look;
  if (m && m.id === e.pointerId) {
    m.x = e.clientX;
    m.y = e.clientY;
    const dx = m.x - m.ox;
    const dy = m.y - m.oy;
    const d = Math.min(1, Math.hypot(dx, dy) / 60) * 60;
    const a = Math.atan2(dy, dx);
    stick.firstChild.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px)`;
  }
  if (l && l.id === e.pointerId) {
    mouseDx += (e.clientX - l.x) * 2.2;
    mouseDy += (e.clientY - l.y) * 2.2;
    l.x = e.clientX;
    l.y = e.clientY;
  }
});
window.addEventListener('pointermove', (e) => {
  const g = lookDrag;
  if (!g || g.id !== e.pointerId) return;
  if (!paused && !isPointerLocked && !touch.look && e.buttons & 1) {
    mouseDx += e.clientX - g.x;
    mouseDy += e.clientY - g.y;
  }
  g.x = e.clientX;
  g.y = e.clientY;
});
const touchEnd = (e) => {
  if (lookDrag && lookDrag.id === e.pointerId) lookDrag = null;
  if (touch.move && touch.move.id === e.pointerId) {
    touch.move = null;
    stick.hidden = true;
    stick.firstChild.style.transform = '';
  }
  if (touch.look && touch.look.id === e.pointerId) touch.look = null;
};
window.addEventListener('pointerup', touchEnd);
window.addEventListener('pointercancel', touchEnd);

// Pointer Lock pour la visée à la souris
stageEl.addEventListener('click', () => {
  if (sim && !paused && sim.player.status !== 'alive') sim.spectate = (sim.spectate || 0) + 1;
  if (!document.body.classList.contains('touch')) play();
});

document.addEventListener('pointerlockchange', () => {
  isPointerLocked = document.pointerLockElement === stageEl;
  if (isPointerLocked) {
    // le verrou a fini par passer : plus besoin de garder le clic enfoncé
    noLock = false;
    lockFails = 0;
  } else lockExitAt = performance.now();
  if (!kbMode && !noLock) setPaused(!isPointerLocked);
});

document.addEventListener('mousemove', (e) => {
  if (isPointerLocked && !kbMode && !touch.look) {
    mouseDx += e.movementX || 0;
    mouseDy += e.movementY || 0;
  }
});

// Une case de l'inventaire : la 1re allume ou éteint la lampe ; les autres se choisissent (au doigt, toucher la case
// déjà choisie l'utilise)
function useSlot(i, tap = false) {
  if (i === 0) {
    toggleFlashlightRequested = true;
    // le clic de l'interrupteur, tout de suite (même sans pile : on l'entend cliquer dans le vide)
    if (sfx && sim && sim.player.status === 'alive' && sim.player.hasLamp) sfx.lampClick(!sim.player.flashlight);
    return;
  }
  if (tap && sim && sim.player.sel === i) act.use = true;
  selRequested = i;
  if (sim) sim.player.sel = i; // tout de suite à l'écran, l'hôte suit
}

// la case d'objet suivante (d = 1) ou précédente (d = -1), sans passer par la lampe : molette, manette
function cycleSlot(d) {
  if (!sim || sim.player.status !== 'alive') return;
  useSlot(((sim.player.sel - 1 + d + INV_SIZE) % INV_SIZE) + 1);
}

// poser par terre l'objet d'une case (au doigt : appui long sur la case)
function dropSlot(i) {
  if (!sim || sim.player.status !== 'alive' || i < 1) return;
  useSlot(i);
  act.drop = true;
}

// le bruit d'un pas selon le sol : béton et carrelage (Level 1, Level 37 au sec), eau (Level 37), moquette (Level 0)
// l'annonce de la phase rouge : le courant qui tombe, puis chaque néon qui s'éteint près de soi
// Poolrooms : un poisson sort de l'eau ou y retombe, pas trop loin de nous
function onFishSplash(pos) {
  if (!sfx || !sim || paused) return;
  const V = sim.viewPlayer(sim.spectate || 0);
  if (Math.hypot(pos.x - V.x, pos.z - V.z) < 22) sfx.splashFar(pos, 0.45);
}
let fishHint = false;
function onCascade(pos) {
  if (sfx) pos ? sfx.lightOff(pos) : sfx.powerDown();
}
// les feux rouges s'allument : le fracas électronique, la première fois seulement dans la partie
function onRedStart() {
  if (!sfx || !sim || sim.redStung) return;
  sim.redStung = true;
  sfx.redStart();
}

// Poolrooms : un carreau gravé dans chaque local technique, lu en y entrant (rien d'obligatoire : la sortie, ce sont
// les toboggans)
const techRead = new Set();
function poolNotes() {
  const P = sim.player;
  const r = P && P.status === 'alive' && sim.map.roomAt ? sim.map.roomAt(P.x, P.z) : null;
  if (!r || r.type !== 'tech') return;
  const k = `${sim.seed}:${r.id}`;
  if (techRead.has(k)) return;
  techRead.add(k);
  showNote(2, [...techRead].filter((x) => x.startsWith(`${sim.seed}:`)).length - 1);
}

// Poolrooms : le bord d'eau le plus proche du joueur (quatre fois par seconde) ; les gouttelettes y tombent
let lapT = 0;
function poolLap(dt) {
  if ((lapT -= dt) > 0 || !sim || !sim.player) return;
  lapT = 0.25;
  const P = sim.player;
  const m = sim.fm(P.floor || 0);
  if (!m.depthAt) return;
  let best = m.depthAt(P.x, P.z) > 0 ? { x: P.x, z: P.z, r: 0 } : null;
  for (const r of [0.7, 1.5, 2.6, 4, 5.5]) {
    if (best) break;
    for (let k = 0; k < 8 && !best; k++) {
      const x = P.x + Math.cos((k * Math.PI) / 4) * r;
      const z = P.z + Math.sin((k * Math.PI) / 4) * r;
      if (m.depthAt(x, z) > 0) best = { x, z, r };
    }
  }
  sfx.setLap(best || { x: P.x, z: P.z }, best ? 1 - best.r / 6.5 : 0);
}

function stepKind(P) {
  if (!sim || !P) return false;
  if (sim.level === 2) {
    const m = sim.fm(P.floor || 0);
    return m.depthAt && m.depthAt(P.x, P.z) > 0 ? 'water' : 'tile';
  }
  // Level 0 : dans la pellicule d'eau des grosses taches de la moquette, des pas mouillés
  if (sim.level === 0 && scene && scene.filmAt && scene.filmAt(P.x, P.z) > 0.35) return 'soak';
  // Level 17 : le grès poli des mails qui sonne, la moquette du cinéma et des bureaux, le béton et le lino des coulisses
  if (sim.level === MALL_LEVEL) {
    const m = sim.fm(P.floor || 0);
    const k = mallFloorKey(m.roomAt(P.x, P.z), P.floor || 0, m.shops, Math.floor(P.x / CELL_SIZE), Math.floor(P.z / CELL_SIZE));
    return k === 'cine' ? 'hotelCarpet' : /carpet/.test(k) ? false : /terrazzo|checker|quarry|annexTile|faience/.test(k) ? 'marble' : true;
  }
  // Level 1 et Tuyauteries : le béton, ses flaques (là où le sol les dessine), et la fonte des plaques d'égout
  if (sim.level === 1 || sim.level === PIPES_LEVEL) {
    if (scene && scene.metalAt && scene.metalAt(P.x, P.z)) return 'metal';
    return wetField(P.x, P.z) > (sim.level === 1 ? 0.72 : 0.68) ? 'puddle' : 'concrete';
  }
  // Level 7 : les planches des maisons et des pontons ; ailleurs, le sable
  if (sim.level === OCEAN_LEVEL) {
    const on = (r) => P.x > r[0] && P.z > r[1] && P.x < r[2] && P.z < r[3];
    return (sim.fm(0).houses || []).some((h) => h.rooms.some(on) || (h.porch && on([h.porch.x0, h.porch.z0, h.porch.x1, h.porch.z1]))) ? 'wood' : false;
  }
  // Level 5 : le marbre du hall, la moquette épaisse partout ailleurs
  if (sim.level === HOTEL_LEVEL) {
    const L = sim.fm(0).lobby;
    const cx = Math.floor(P.x / CELL_SIZE);
    const cz = Math.floor(P.z / CELL_SIZE);
    return L && cx >= L.x0 && cx <= L.x1 && cz >= L.z0 && cz <= L.z1 ? 'marble' : 'hotelCarpet';
  }
  return false;
}

// Tuyauteries : les six machines les plus proches de l'oreille (à moins de 24 m), pour sfx.machines. Un brûleur se tait
// quand la vanne de sa chaufferie est fermée ; une pompe ou une armoire, quand son secteur n'a plus de courant. Un mur
// entre elle et l'oreille étouffe le son (occ). La liste des machines de la carte est faite une fois.
const NO_MACHINES = [];
let machineList = null;
function pipeMachines(V) {
  const m = sim.map;
  if (!machineList || machineList.map !== m) {
    const valves = m.valves || [];
    const nearest = (x, z) => {
      let best = -1;
      let bd = 20;
      valves.forEach((v, i) => {
        const d = Math.hypot(v.x - x, v.z - z);
        if (d < bd) [best, bd] = [i, d];
      });
      return best;
    };
    const L = [];
    (m.boilers || []).forEach((b, i) => L.push({ key: 'b' + i, kind: 'burner', x: b.x, z: b.z, valve: b.valve }));
    (m.plant || []).forEach((p, i) => p.kind !== 'lockers' && p.kind !== 'bench' && L.push({ key: 'p' + i, kind: p.kind, x: p.x, z: p.z, valve: nearest(p.x, p.z) }));
    machineList = { map: m, L };
  }
  const out = [];
  for (const q of machineList.L) {
    const d = Math.hypot(q.x - V.x, q.z - V.z);
    if (d > 24) continue;
    const v = m.valves && m.valves[q.valve];
    const on = q.kind === 'burner' ? !(v && v.closed) : !(v && v.power === 2);
    // un mur sur le trajet (on s'arrête 1,4 m avant la machine : une chaudière occupe sa case)
    let occ = false;
    const n = Math.floor((d - 1.4) / 0.6);
    for (let k = 1; k <= n && !occ; k++) {
      const f = (k * 0.6) / d;
      if (!m.isWalkableWorld(V.x + (q.x - V.x) * f, V.z + (q.z - V.z) * f)) occ = true;
    }
    out.push({ key: q.key, kind: q.kind, x: q.x, z: q.z, on, occ, d });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 6);
}

// Level 5 : l'endroit d'un bruit d'ambiance de l'hôtel, choisi sur la carte à partir du joueur tiré par l'hôte et de ses
// tirages (tout le monde choisit le même) : slot 'a', un radiateur à moins de 22 m ; slot 'b', le téléphone d'une chambre
// à 8-26 m (w < 0.35) ou la sonnette de la réception (w < 0.6)
function hotelSpot(ev) {
  const m = sim.fm(0);
  const solids = m.solids || [];
  const pick = (list) => (list.length ? list[Math.min(list.length - 1, Math.floor(ev.u * list.length))] : null);
  const d = (s) => Math.hypot(s.x - ev.x, s.z - ev.z);
  if (ev.s === 'a') {
    const r = pick(solids.filter((s) => s.radiator && d(s) < 22));
    return r && { x: r.x, z: r.z };
  }
  if (ev.s !== 'b') return null;
  if (ev.w < 0.35) {
    const n = pick(solids.filter((s) => s.phone && d(s) > 8 && d(s) < 26));
    if (!n) return null;
    const room = (m.rooms || []).find((r) => n.x >= r.x0 * CELL_SIZE && n.x <= (r.x1 + 1) * CELL_SIZE && n.z >= r.z0 * CELL_SIZE && n.z <= (r.z1 + 1) * CELL_SIZE);
    const door = room && { x: (room.door.x + 0.5) * CELL_SIZE, z: (room.door.z + 0.5) * CELL_SIZE };
    return { x: n.x, z: n.z, phone: true, door };
  }
  if (ev.w < 0.6) {
    const desk = solids.find((s) => s.reception);
    return desk && { x: desk.x, z: desk.z, bell: true };
  }
  return null;
}

let lastSettings = {};
// Mode VIP : les monstres d'origine sont dans un coffre chiffré (view/vault.js). Avant la première partie VIP, l'hôte
// l'ouvre sans rien taper : avec la clé gardée par son navigateur, sinon avec celle que le relais donne à son compte
// Arcadia s'il est VIP (HubAccount.vipKey du Hub). Si le relais ne l'a pas encore, la phrase secrète est demandée :
// tapée une fois (par Amiel), elle ouvre le coffre et le navigateur apprend la clé au relais (HubAccount.vipSeed, qui
// ne l'accepte que si elle ouvre le coffre) ; ensuite, tous les comptes VIP l'ont sans rien taper. Un navigateur qui a
// la clé la réapprend aussi au relais s'il l'a perdue. Une seule fois par page ; sans clé (ou « PLAY CLASSIC »), les
// parties gardent les monstres, la voix et l'intro classiques.
let vipGate = null; // null : pas encore essayé ; une promesse pendant l'ouverture ; true une fois tranché
async function hubVipKey() {
  try {
    const A = window.parent !== window ? window.parent.HubAccount : null;
    if (!A || !A.vipKey) return null;
    return await Promise.race([A.vipKey(), new Promise((r) => setTimeout(() => r(null), 50000))]);
  } catch (e) {
    return null; // pas dans le Hub (ou pas le même site)
  }
}
function hubVipSeed(key) {
  try {
    const A = window.parent !== window ? window.parent.HubAccount : null;
    if (A && A.vipSeed) A.vipSeed(key).catch(() => {});
  } catch (e) {}
}
async function unlockVip(ask = {}) {
  const kept = storedKey();
  if (kept) {
    const r = await openVault(kept);
    if (r === 'ok') {
      hubVipSeed(kept);
      return true;
    }
    if (r === 'wrong') rememberKey(''); // une clé qui n'ouvre plus le coffre (il a été rechiffré)
  }
  if (hud) hud.toast('OPENING THE VIP VAULT…', 4);
  const k = await hubVipKey();
  if (k && (await openVault(k)) === 'ok') {
    rememberKey(k);
    return true;
  }
  // le relais n'a pas (encore) la clé : la phrase, une fois, et le relais l'apprend pour tous les VIP
  if (!hud) return false;
  if (document.pointerLockElement) document.exitPointerLock?.();
  return hud.askPhrase(async (phrase) => {
    const key = await keyFromPhrase(phrase);
    if (!key) return key === '' ? false : null; // '' : pas la bonne phrase ; null : coffre introuvable
    const r = await openVault(key);
    if (r !== 'ok') return r === 'wrong' ? false : null;
    rememberKey(key);
    hubVipSeed(key);
    return true;
  }, ask);
}
// Nouvelle partie (solo ou hôte) : l'hôte l'annonce aux invités, qui construisent la même carte avec la même graine
function initGame(settings = lastSettings, forceLevel = null) {
  lastSettings = settings;
  endRide();
  if (NET.role === 'guest') return; // l'invité attend le « go » de l'hôte
  // ?vip (seul) : le mode VIP sans passer par le salon (la clé gardée par ce navigateur, sinon la phrase est demandée)
  if (NET.role === 'solo' && /[?&]vip(&|=|$)/.test(location.search)) settings = { ...settings, monsters: 'vip' };
  // ⭐ le niveau de départ : choisi au salon par un hôte VIP (réglage caché aux autres), ou ?level1, ?level37, ?level2,
  // ?level5, ?level17 (seul). Il ne compte que pour un compte VIP (hors du Hub : celui qui a la clé) qui a le coffre VIP ouvert :
  // le même test que le mode VIP. Sinon (réglage glissé par un autre joueur, adresse tapée par un non-VIP), le Level 0
  const lvm = NET.role === 'solo' && location.search.match(/[?&]level(17|1|2|37|5|7)(&|=|$)/);
  const asked = forceLevel == null ? (lvm ? lvm[1] : settings.start) : null;
  const vipHere = !(H && H.embedded) || H.info.vip === true;
  const wants = !!startLevel(asked, { vip: vipHere, vault: true });
  if ((settings.monsters === 'vip' || wants) && !vaultOpen() && vipGate !== true) {
    if (!vipGate) {
      // (le niveau de départ seul : la phrase le dit, et sans elle on part du Level 0)
      const ask = settings.monsters === 'vip' ? (wants ? { sub: 'ENTER THE PASSPHRASE TO UNLOCK THE ORIGINAL MONSTERS AND YOUR STARTING LEVEL' } : {}) : { sub: 'ENTER THE PASSPHRASE TO START AT THE LEVEL YOU PICKED', skip: 'START AT LEVEL 0' };
      vipGate = unlockVip(ask)
        .catch(() => false)
        .then((ok) => {
          vipGate = true;
          if (!ok && hud && settings.monsters === 'vip') hud.toast('VIP MODE LOCKED · CLASSIC MONSTERS', 6);
          if (NET.role !== 'guest') initGame(lastSettings, forceLevel);
        });
    }
    return;
  }
  // ?seed=1234 (seul) : toujours la même carte, pour comparer deux réglages
  const sm = NET.role === 'solo' && location.search.match(/[?&]seed=(\d+)/);
  const daily = settings.map === 'daily' && !sm ? dailyOf() : null;
  dailyLabel = daily ? daily.label : null;
  const seed = sm ? +sm[1] : daily ? daily.seed : Math.floor(Math.random() * 100000);
  const difficulty = settings.difficulty || 'normal';
  // tout le salon, sauf ceux revenus au salon pendant la partie d'avant (ceux qui chargent encore arrivent vivants)
  const players = NET.role === 'host' ? H.players.filter((p) => p.id === NET.myId || !NET.quit.has(p.id)).map((p) => ({ id: p.id, name: p.name || 'Player' })) : [{ id: 0, name: 'Player' }];
  NET.run = Date.now();
  // (forceLevel : « continuer » depuis l'écran titre, au dernier niveau atteint seul : pour tout le monde)
  const lv = forceLevel != null ? forceLevel : startLevel(asked, { vip: vipHere, vault: vaultOpen() });
  if (wants && !lv && hud) hud.toast(settings.monsters === 'vip' && !vaultOpen() ? 'VIP MODE LOCKED · CLASSIC MONSTERS · LEVEL 0' : 'LEVEL SELECT LOCKED (VIP ONLY) · LEVEL 0', 6);
  else if (asked && String(asked) !== '0' && !vipHere && hud) hud.toast('LEVEL SELECT IS FOR VIP ACCOUNTS · LEVEL 0', 6);
  startRun({ seed, difficulty, players, run: NET.run, level: lv, vip: settings.monsters === 'vip' });
  // ?parkour (seul) : on commence devant le couloir piégé, tourné vers les trous
  const trap = sim.map.trap;
  if (NET.role === 'solo' && trap && /[?&]parkour(&|=|$)/.test(location.search)) {
    const P = sim.player;
    P.x = trap.x;
    P.z = trap.z;
    P.yaw = trap.yaw;
    P.pitch = -0.3;
  }
  if (NET.role === 'host') send('all', goMessage());
}

// Invité : la carte de l'hôte a-t-elle la même empreinte que la nôtre ? Sinon, les murs, les escaliers et les cassettes
// ne sont pas aux mêmes endroits chez nous : la partie est injouable. Celui qui a tort se répare tout seul : le Hub
// reprend ses fichiers (et ceux du jeu) à la version la plus récente des deux, recharge, revient dans le salon puis
// dans la partie. Un invité plus ancien (ou à la même version, fichiers abîmés en cache) se répare chez lui ; si
// l'hôte est le plus ancien, ou si l'invité s'est déjà réparé sans succès, c'est l'hôte (la partie continue chez les
// autres : l'un d'eux prend le relais).
const GAME_V = new URLSearchParams(location.search).get('v') || ''; // la version du Hub qui a lancé le jeu
let hostV = '';
let printWarnT = -Infinity;
let printBad = 0;
const verLabel = (v) => (v ? `V${v}` : 'AN OLD VERSION');
// 4.100 vient après 4.99 (on ne compare pas des nombres à virgule)
const verNum = (v) => {
  const m = /^(\d+)\.(\d+)$/.exec(String(v || ''));
  return m ? +m[1] * 10000 + +m[2] : 0;
};
// les fichiers du jeu, tels que chargés (à la version du Hub)
const gameFiles = () => (window.BACKROOMS_FILES || []).concat('backrooms.css').map((f) => new URL(f, location.href).href + (GAME_V ? '?v=' + encodeURIComponent(GAME_V) : ''));
// on vient déjà de recharger pour cette version (sans succès) ?
function triedUpdate(v) {
  try {
    const last = JSON.parse(sessionStorage.getItem('hub_update') || 'null');
    return !!(last && last.v === v && Date.now() - last.t < 120000);
  } catch (e) {
    return false;
  }
}
function selfUpdate(v) {
  if (!H.embedded || !H.outdated || triedUpdate(v)) return false;
  if (hud) hud.toast(`MAPS DON'T MATCH · UPDATING YOUR GAME TO ${verLabel(v)}…`, 8);
  H.outdated(v, gameFiles());
  return true;
}
function checkPrint(fp) {
  if (typeof fp !== 'string' || !sim) return;
  if (fp === sim.fp) {
    printBad = 0;
    return;
  }
  // trois instantanés de suite (un changement d'étage peut croiser un instantané de l'étage d'avant)
  if (++printBad < 3) return;
  const hv = verNum(hostV);
  const gv = verNum(GAME_V);
  if (!(hv && gv && hv < gv)) {
    if (selfUpdate(hv > gv ? hostV : GAME_V)) return;
  }
  const now = performance.now();
  if (now - printWarnT < 40000) return;
  printWarnT = now;
  const older = hv && gv && hv !== gv ? (hv > gv ? 'you' : 'host') : '';
  const msg = older === 'host'
    ? `MAPS DON'T MATCH · THE HOST HAS ${verLabel(hostV)}, YOU HAVE ${verLabel(GAME_V)} · THE HOST IS UPDATING`
    : older === 'you'
      ? `MAPS DON'T MATCH · YOU HAVE ${verLabel(GAME_V)}, THE HOST HAS ${verLabel(hostV)} · RELOAD THE PAGE (CTRL+SHIFT+R)`
      : "MAPS DON'T MATCH · THE HOST IS UPDATING";
  if (hud) hud.toast(msg, 14);
  send(H.info.hostId, { t: 'fp', v: GAME_V, tried: triedUpdate(GAME_V) ? 1 : 0 });
}

// en mode VIP, la clé du coffre part avec la partie : les invités l'ouvrent avant de la commencer
const goMessage = () => ({ t: 'go', v: GAME_V, run: NET.run, seed: sim.seed, diff: sim.difficulty, players: sim.roster, lv: sim.level, l0: runFrom, vip: monstersVip, k: monstersVip ? vaultKey : undefined, dy: dailyLabel });

let monstersVip = false;
let runFrom = 0; // le niveau où la partie a commencé (l'écran de fin ne compte que les niveaux traversés)
const TEST_BOT = 99;
let testBot = false;
// le bot de test : posé à 20-30 m du joueur, l'entité tout près de lui et déjà lancée sur lui (il ne se débat pas)
function placeTestBot() {
  const B = sim.players.find((p) => p.id === TEST_BOT);
  const P = sim.player;
  const m = sim.map;
  const C = 2.5; // CELL_SIZE
  const cells = m.walkable.map((c) => ({ x: (c.x + 0.5) * C, z: (c.z + 0.5) * C })).filter((q) => !(m.safeAt && m.safeAt(q.x, q.z)));
  const spot = cells.find((q) => { const d = Math.hypot(q.x - P.x, q.z - P.z); return d > 20 && d < 30; }) || cells[cells.length - 1];
  B.x = spot.x;
  B.z = spot.z;
  B.grabs = 1; // (la première prise est mortelle)
  const M = sim.monster;
  if (!M || sim.goats) return;
  const near = cells.find((q) => { const d = Math.hypot(q.x - B.x, q.z - B.z); return d > 2 && d < 4; }) || spot;
  Object.assign(M, { x: near.x, z: near.z, dormantT: 0, mode: 'chase', target: TEST_BOT, unseenT: 0, lastSeenX: B.x, lastSeenZ: B.z, lastSeenF: 0, path: [], repathT: 0, away: false });
}

function startRun({ seed, difficulty, players, run, level, vip = false, from = level }) {
  NET.run = run;
  runFrom = from || 0;
  camPrev.ok = false;
  trackSeq.clear();
  monstersVip = !!vip && vaultOpen(); // sans coffre ouvert, les monstres classiques
  setMonsterMode(monstersVip); // les monstres VIP pour toute la partie si l'hôte les a choisis
  if (hud) hud.applyMonsters();
  if (sfx) sfx.setVoiceMode(monstersVip);
  NET.inputs = {};
  NET.actions = {};
  NET.events = [];
  if (!players.some((p) => p.id === NET.myId)) players = [...players, { id: NET.myId, name: 'Player' }];
  // ?bot (seul) : un coéquipier immobile, pour voir l'entité prendre l'apparence de sa victime (Level 1)
  testBot = NET.role === 'solo' && /[?&]bot(&|=|$)/.test(location.search);
  if (testBot) players = [...players, { id: TEST_BOT, name: 'Bot' }];
  // la difficulté adaptative ne compte que chez l'hôte (c'est lui qui fait tourner l'entité)
  const skill = NET.role === 'guest' ? 0.5 : +store.get(SKILL_KEY, 0.5);
  sim = new BackroomsSim({ difficulty, seed, players, localId: NET.myId, level, skill, words: monstersVip ? vipWords : null }); // les étages sortent de la graine
  if (NET.role !== 'solo') {
    ensureVoice().sync(players.map((p) => p.id));
  }
  runStats = { seen: 0, rushes: 0, escapes: 0, closest: Infinity, haunts: 0 };
  lastAbyss = false;
  lastThirst = false;
  echoT = 0;
  hauntAt = 0;
  if (level && sim.level !== level) sim.loadLevel(level);
  if (testBot) placeTestBot();
  // une partie qui commence plus loin : son arrivée, quand on prend la main (tout de suite si on joue déjà)
  entry = level ? { run, level } : null;
  // un invité qui arrive en cours de partie regarde les autres jusqu'au prochain étage (l'hôte le dira)
  if (scene) {
    scene.dispose();
    stageEl.innerHTML = '';
  }
  scene = createBackroomsScene(stageEl, sim.floors, lampsFor());
  scene.onDrip = (pos) => sfx && sfx.drip(pos);
  scene.onFishSplash = onFishSplash;
  scene.onRedCut = (on) => sfx && sfx.finCut(on);
  scene.onRedFlick = (pos, on) => sfx && sfx.redFlick(pos, on);
  scene.onCascade = onCascade;
  scene.onRedStart = onRedStart;
  scene.onMonsterStep = onMonsterStep;
  if (hud) {
    // l'écran de fin d'une partie précédente, encore programmé, ne vient pas couvrir celle-ci ; l'image du bouc non plus
    clearTimeout(hud.endT);
    hud.$('#endScreen').hidden = true;
    hud.lastCount = -1;
    hud.endPending = null;
    if (hud.hideGoatDeath) hud.hideGoatDeath();
  }

  if (!sfx) {
    sfx = new BackroomsSfx();
  }
  sfx.stopDeath();
  // les sons restés accrochés à la partie d'avant : la lutte d'une prise mortelle, le souffle retenu, le noir d'une
  // coupure (le bourdonnement des néons revient), la vanne
  if (sfx.stopGrab) sfx.stopGrab();
  if (sfx.breathHeld && sfx.holdBreath) sfx.holdBreath(false);
  sfx.breathHeld = false;
  sfx.dark = false;
  if (valveSound && sfx.valveTurn) sfx.valveTurn(-1);
  valveSound = false;
  deathNear = false;
  if (!hud) {
    hud = new BackroomsHUD(hudEl, hudActions);
  }
  sfx.setVoiceMode(monstersVip);
  applyOpts();

  letterN = 0;
  otState.level = -1;
  otState.last = false;
  setPaused(kbMode ? paused : !isPointerLocked);
  if (started && entry) enterLevel(); // une nouvelle partie, alors qu'on joue déjà
}

// l'écran titre : reprendre au dernier niveau atteint (seul)
function resumeRun() {
  const lv = store.get('backrooms_resume', 0);
  if (!lv) return;
  initGame(lastSettings, lv);
  play();
}
const hudActions = { play, setKbMode, use: (i) => useSlot(i, true), drop: dropSlot, resume: resumeRun, qte: (i) => { act.qte = i; } };

// Hôte : les commandes des invités pour ce pas (la lampe et les objets ne servent qu'une fois)
function guestInputs() {
  const out = {};
  const now = performance.now();
  for (const id in NET.inputs) {
    const i = NET.inputs[id];
    // plus rien reçu de lui depuis une demi-seconde (coupure, onglet fermé, retour au salon) : son avatar s'arrête et
    // se tait, au lieu de rejouer sans fin sa dernière commande (courir, parler… et attirer l'entité sur tout le monde)
    if (now - (i.at || 0) > 500) {
      i.mx = 0;
      i.my = 0;
      i.run = false;
      i.vo = 0;
      i.ra = false;
      i.cm = false;
    }
    const q = NET.actions[id] || (NET.actions[id] = []);
    // une action par pas, dans l'ordre où l'invité les a faites (avec la case qu'il avait choisie)
    const a = q.shift() || {};
    out[id] = { remote: true, mx: i.mx, my: i.my, run: i.run, crouch: i.c, cam: !!i.cm, yaw: i.yaw, pitch: i.pitch, pos: i.pos, tilt: i.tilt, sel: a.sel || i.sel, toggleFlashlight: a.k === 'f', useSel: a.k === 'e', drop: a.k === 'd', pick: a.k === 'p', whistle: a.k === 't', jump: a.k === 'j', beamFall: a.k === 'b' ? a.side : 0, burn: a.k === 'h', struggle: a.k === 'g' ? a.n : 0, qte: a.k === 'q' ? a.n - 1 : undefined, view: i.v, voice: i.vo, radio: i.ra, seq: i.seq, camSel: i.cs, code: a.k === 'c' ? a.v : undefined };
    i.pos = null; // une position annoncée ne sert qu'une fois
  }
  return out;
}

const num = (v, a, b) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : 0);
// les actions qu'un invité envoie à l'hôte (t: 'a') : lampe, utiliser, poser, ramasser, siffler, sauter, tomber de la
// barre, brûlure, se débattre, code. Une action absente d'ici est jetée par l'hôte (le saut l'a été jusqu'en 5.24 :
// l'hôte voyait l'invité marcher dans le trou qu'il venait de sauter)
const GUEST_ACTS = ['f', 'e', 'd', 'p', 't', 'j', 'b', 'h', 'g', 'c', 'q'];
const slotOf = (s) => (Number.isInteger(s) && s >= 1 && s <= INV_SIZE ? s : 1); // une case d'objet annoncée par un invité

// Messages du réseau (from : l'identifiant donné par le salon, la seule identité fiable)
function onMsg(from, m) {
  if (!m || typeof m !== 'object') return;
  // la voix : d'un joueur à l'autre, sans passer par l'hôte (rtc, vx, va ; et pour la voix volée : vc l'accord de
  // clonage, vu les phrases annoncées, vt leur texte. Sans ces trois-là, l'entité n'avait jamais de vraie phrase ni de clone)
  if (m.t === 'rtc' || m.t === 'vx' || m.t === 'va' || m.t === 'vc' || m.t === 'vu' || m.t === 'vt') {
    ensureVoice().onMessage(from, m);
    return;
  }
  if (NET.role === 'host') {
    if (m.t === 'hi' && sim) {
      // arrivée en cours de partie : spectateur jusqu'au prochain étage
      const p = H.players.find((q) => q.id === from);
      sim.addPlayer(from, (p && p.name) || 'Player');
      send(from, goMessage());
    } else if ((m.t === 'i' || m.t === 'a') && m.run === NET.run && sim && !sim.players.some((P) => P.id === from)) {
      // revenu après être sorti de la partie : spectateur jusqu'au prochain étage
      const p = H.players.find((q) => q.id === from);
      sim.addPlayer(from, (p && p.name) || 'Player');
      send(from, goMessage());
    } else if (m.t === 'i' && m.run === NET.run) {
      NET.inputs[from] = { at: performance.now(), seq: Number.isFinite(+m.n) ? +m.n : undefined, vo: num(m.vo, 0, 1), ra: !!m.ra, mx: num(m.mx, -1, 1), my: num(m.my, -1, 1), run: !!m.r, c: !!m.c, cm: !!m.cm, yaw: num(m.yaw, -1e4, 1e4), pitch: num(m.pitch, -1.4, 1.4), sel: slotOf(m.s), tilt: num(m.tl, -1, 1), st: num(m.st, 0, 200), pos: { x: num(m.x, 0, 1e3), z: num(m.z, 0, 1e3) }, v: m.v, cs: Number.isInteger(m.cs) ? Math.max(0, Math.min(99, m.cs)) : undefined };
    } else if (m.t === 'fp' && hud) {
      // un invité n'a pas la même carte que nous : s'il a une version plus récente, ou la même et qu'il s'est déjà
      // réparé sans succès, c'est nous qui avons tort (la partie continue chez les autres pendant qu'on se répare)
      const p = H.players.find((q) => q.id === from);
      const who = ((p && p.name) || 'A player').toUpperCase();
      const gv = typeof m.v === 'string' ? m.v.slice(0, 8) : '';
      const a = verNum(gv);
      const b = verNum(GAME_V);
      if ((a > b || (a && a === b && m.tried)) && selfUpdate(a > b ? gv : GAME_V)) return;
      if (performance.now() - printWarnT > 20000) {
        printWarnT = performance.now();
        hud.toast(a > b
          ? `MAPS DON'T MATCH · ${who} HAS ${verLabel(gv)}, YOU HAVE ${verLabel(GAME_V)} · RELOAD THE PAGE (CTRL+SHIFT+R)`
          : `MAPS DON'T MATCH · ${who} HAS ${verLabel(gv)} · ${who} IS UPDATING`, 14);
      }
    } else if (m.t === 'a' && m.run === NET.run && GUEST_ACTS.includes(m.k)) {
      const q = NET.actions[from] || (NET.actions[from] = []);
      if (q.length < 8) q.push({ k: m.k, sel: slotOf(m.s), side: m.side > 0 ? 1 : -1, n: Math.max(1, Math.min(4, m.n | 0)), v: String(m.v || '').replace(/\D/g, '').slice(0, 4) });
    }
    return;
  }
  if (NET.role !== 'guest' || from !== H.info.hostId) return; // invité : seul l'hôte fait foi
  NET.lastHost = performance.now();
  if (m.t === 'go') {
    hostV = typeof m.v === 'string' ? m.v.slice(0, 8) : '';
    if ((m.run !== NET.run || !sim) && !(NET.goWait && NET.goRun === m.run)) {
      // en mode VIP, on ouvre d'abord le coffre avec la clé de l'hôte (sans elle, ou si elle n'ouvre rien : les monstres
      // classiques) ; les « go » répétés de la même partie attendent pendant ce temps
      NET.goRun = m.run;
      const go = (vip) => {
        if (NET.goRun !== m.run) return; // une autre partie est arrivée entre-temps
        NET.goWait = false;
        if (m.run === NET.run && sim) return;
        dailyLabel = typeof m.dy === 'string' ? m.dy.slice(0, 12) : null;
        startRun({ seed: m.seed, difficulty: m.diff, players: m.players || [], run: m.run, level: m.lv || 0, vip, from: Number.isInteger(m.l0) ? m.l0 : m.lv || 0 });
      };
      if (!m.vip) go(false);
      else {
        NET.goWait = true;
        openVault(typeof m.k === 'string' ? m.k.slice(0, 64) : '').then((r) => go(r === 'ok'), () => go(false));
      }
    }
  } else if (m.t === 's' && m.run !== NET.run) {
    // une partie que l'on n'a pas (le « go » de l'hôte s'est perdu, une nouvelle partie a commencé sans nous) : on la
    // redemande, au plus toutes les 1,5 s, au lieu de rester sur l'ancienne carte
    const t = performance.now();
    if (!(t - (NET.askT || -1e9) < 1500)) {
      NET.askT = t;
      send('host', { t: 'hi' });
    }
  } else if (m.t === 's' && sim && m.run === NET.run) {
    const lv = sim.level;
    sim.applySnapshot(m.s, performance.now() / 1000);
    if (sim.level !== lv) handleEvent({ type: 'level', level: sim.level, rebuild: true }, NET.myId);
    checkPrint(m.s.mp);
  } else if (m.t === 'e' && sim && m.run === NET.run) {
    for (const ev of m.e) {
      // l'étage a déjà été chargé par l'instantané : on refait seulement la scène si besoin
      if (ev.type === 'level' && sim.level === ev.level && scene && scene.level === ev.level) continue;
      if (ev.type === 'level' && sim.level !== ev.level) sim.loadLevel(ev.level);
      handleEvent(ev, NET.myId);
    }
  }
}

// Le salon a changé : un joueur part (il quitte la partie), ou l'hôte est parti et c'est moi qui prends le relais
function onRoster() {
  // qui est sorti du jeu pour revenir au salon (il était prêt pour ce jeu, il ne l'est plus)
  const game = H.info && H.info.game;
  if (game) {
    const ready = H.readyMap || {};
    for (const p of H.players) {
      if (ready[p.id] === game) NET.seenReady.add(p.id), NET.quit.delete(p.id);
      else if (NET.seenReady.has(p.id)) NET.quit.add(p.id);
    }
  }
  // l'hôte est parti et c'est moi qui prends le relais, même si sa partie ne m'était pas encore arrivée
  if (NET.role === 'guest' && H.info.role === 'host') {
    NET.role = 'host';
    NET.inputs = {};
    NET.actions = {};
    NET.goneAt = {};
    if (!sim) {
      // promu avant le « go » : on lance la partie nous-mêmes, le temps que les autres nous rejoignent
      setTimeout(() => {
        if (NET.role === 'host' && !sim) initGame(lastSettings);
      }, 2500);
      return;
    }
    if (hud) hud.toast("You're the host now: the game goes on");
  }
  if (!sim) return;
  if (voice && NET.role !== 'solo') voice.sync(H.players.map((p) => p.id));
  prunePlayers();
}

// Hôte : un joueur qui manque au salon (parti, en reconnexion, retourné au salon) garde sa place 20 s, le temps de
// revenir ; après un changement d'hôte, les autres reviennent un par un dans le nouveau salon : on ne les sort pas
// de la partie pour autant. Au-delà, il la quitte (ce qu'il portait reste par terre)
// les lampes d'explorateurs à poser d'avance dans la scène (chacune coûte un peu à chaque image, même éteinte ; en
// ajouter une en cours de partie fige l'image le temps de recompiler) : une par joueur du salon, et une de réserve à
// plusieurs pour un retardataire
function lampsFor() {
  if (NET.role === 'solo') return 1;
  const n = Math.max(sim ? sim.players.length : 1, H && H.players ? H.players.length : 1);
  return Math.min(7, n + 1);
}

function prunePlayers() {
  if (NET.role !== 'host' || !sim) return;
  const game = H.info && H.info.game;
  const ready = H.readyMap || {};
  const here = new Set(H.players.filter((p) => !p.away && (!game || !Object.keys(ready).length || ready[p.id] === game)).map((p) => p.id));
  const now = performance.now();
  for (const P of [...sim.players]) {
    if (P.id === NET.myId || here.has(P.id)) {
      delete NET.goneAt[P.id];
      continue;
    }
    const t = NET.goneAt[P.id] ?? (NET.goneAt[P.id] = now);
    if (now - t < 20000) continue;
    sim.removePlayer(P.id);
    delete NET.goneAt[P.id];
    delete NET.inputs[P.id];
    delete NET.actions[P.id];
  }
}

const ITEM_NAME = { bottle: 'Almond water', battery: 'Batteries', ladder: 'Ladder' };
let dropTip = 0; // au doigt : le premier objet ramassé rappelle qu'un appui long sur sa case le pose par terre

// Un écrit du niveau, lu par celui qui a ramassé l'objet (k : la clé dans NOTES, i : le rang de l'objet)
function showNote(k, i) {
  if (!hud || !sim) return;
  const { n, isNew } = readNote(k, sim.seed, i);
  const text = NOTES[k].list[n].replace('{name}', (sim.player && sim.player.name) || 'You');
  setTimeout(() => hud && hud.showLore(n, text, isNew, NOTES[k].tag), 1200);
  if (sfx) setTimeout(() => sfx && sfx.loreTape && sfx.loreTape(4 + text.length / 16), 1000);
}

// « The Old Timer » : une voix sur le talkie, là depuis toujours. Il parle à tout le monde en même temps (le moment
// et la phrase se tirent de la graine et du temps de la partie, pareils chez chacun), jamais pendant une poursuite.
const OLD_TIMER = {
  0: [
    "Hello? Hello… ah. You can hear me. Good. Don't look behind you yet. I'll tell you when.",
    "Count the lights in your hallway. Now count them again. …Yeah. It does that.",
    "The last group found every tape. I helped them. They're still here. They just don't talk anymore.",
    "She hums when she's close. If you catch yourself humming along… stop. Stop right now.",
  ],
  1: [
    "Basement. Fuses in the side rooms. Whatever you do, don't take the stairs back up. Nothing is up there anymore.",
    "There's a woman down there. She keeps the lights off. If she whispers that it's safe… it isn't. It never is.",
    "Someone's been clocking in at three seventeen every night. Every night. Nobody works here.",
  ],
  2: [
    "Smell the chlorine? That's him. He's in the water. He's in the numbers. He's been watching you solve things.",
    "Don't swim. Don't put your face under. You'll see the floor, and the floor isn't empty.",
    "Three slides. I took one, a long time ago. I'll let you guess which.",
  ],
  pipes: [
    "Hear the bell? That's Teo. He's not lost. He's counting you. He likes to count.",
    "If a goat stops and stares at you… don't stare back. That's how he picks the next one.",
    "The warm pipes breathe at night. I can hear it from here. I can hear you from here too.",
  ],
  hotel: [
    "Welcome to the hotel. Don't sign the register. …Oh. You already did. Before you got here.",
    "Room thirteen is yours. It's been yours for a long time. They kept it clean for you.",
    "If someone knocks on your door and says room service… there is no room service.",
  ],
  ocean: [
    "Water as far as the light goes, and a ceiling over all of it. Don't ask what holds it up. Don't ask what's under it.",
    "The engine is loud. Down there, loud is a dinner bell. When the sonar starts counting down… let go of the throttle.",
    "There's a door out there. Just a door, standing in the water. I've seen it. I never had enough fuel.",
  ],
  mall: [
    // (il ne dit plus la règle : il se souvient mal, il met mal à l'aise ; le reste se comprend en jouant)
    "A shopping mall. Closed for the night… it's been that night for a long time. There was a film they never got to show. Five reels.",
    "I walked that place once. Kept feeling like something had just been moved. Never once saw it move.",
    "They had a mascot. For the parades. Tall thing, big smile. I didn't like having my back to it. I couldn't tell you why.",
    "When it went quiet I used to duck into the little shops. Felt better with a ceiling close over my head. Silly, isn't it.",
  ],
  rare: [
    "…sorry. Wrong channel. I wasn't talking to you. …Who were you talking to?",
    "How long have you been down there? …No. No, that's not possible. Check your watch again.",
    "I don't remember the way out. I just remember the screaming of the people who found it.",
    "Hello? Is anybody… oh. Oh, it's you again. You always come back.",
    "Stop for a second. Listen. …Hear that? That's not me breathing.",
    "Why are there five of you? You came in with four.",
  ],
  last: "Just you now. That's okay. It's always just one, in the end. …I'll stay on the line. Until it finds you.",
};
const otState = { level: -1, t0: 0, said: 0, next: 0, last: false };
// un tirage déterministe (graine, niveau, rang) : le même chez tous les joueurs
const otRand = (a, b, c) => {
  let x = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
function oldTimerSay(text) {
  if (!text) return;
  const sec = 1.5 + text.length / 13;
  if (sfx && sfx.radioIn) sfx.radioIn(sec);
  if (hud) setTimeout(() => hud && hud.showLore(null, text, false, '📻 CHANNEL 9 · ???'), 350);
  try {
    if (window.speechSynthesis) {
      // toujours la voix chuchotée : la liste des voix arrive après coup (vide au premier appel) ; on l'attend un peu
      // plutôt que de parler avec la voix par défaut
      const speak = () => {
        const u = new SpeechSynthesisUtterance(text);
        const v = oldTimerVoice();
        u.voice = v;
        u.lang = (v && v.lang) || 'en-US';
        // la voix chuchotée garde sa hauteur (grave, elle deviendrait un grognement) ; à défaut, une voix grave et lente
        u.pitch = v && WHISPER.test(v.name) ? 0.8 : 0.1;
        u.rate = 0.78;
        u.volume = 0.85;
        speechSynthesis.speak(u);
      };
      if (speechSynthesis.getVoices().length) setTimeout(speak, 400);
      else {
        let done = false;
        const go = () => { if (!done) { done = true; speak(); } };
        speechSynthesis.addEventListener('voiceschanged', go, { once: true });
        setTimeout(go, 1500);
      }
    }
  } catch (e) {}
}
// la voix du Old Timer : la voix chuchotée du système (« Whisper » sur Mac, une voix anglaise dont le nom est traduit
// dans la langue du système : « Murmure » en français…) ; sinon, une voix d'homme anglaise
const WHISPER = /whisper|murmure|fl[üu]ster|susurr|sussurr|fluister|viskning|hvisken|kuiskaus|szept|šepot|шёпот|шепот|ささやき|耳语|耳語|속삭임/i;
function oldTimerVoice() {
  const en = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  return en.find((x) => WHISPER.test(x.name) || WHISPER.test(x.voiceURI || '')) || en.find((x) => /male|daniel|fred|george|david/i.test(x.name)) || en[0] || null;
}
if (window.speechSynthesis) try { speechSynthesis.getVoices(); } catch (e) {} // lance le chargement de la liste
function oldTimerTick() {
  if (!sim || sim.state !== 'playing' || paused) return;
  const key = sim.level === PIPES_LEVEL ? 'pipes' : sim.level === OCEAN_LEVEL ? 'ocean' : sim.level === HOTEL_LEVEL ? 'hotel' : sim.level === MALL_LEVEL ? 'mall' : sim.level;
  if (otState.level !== sim.level) {
    Object.assign(otState, { level: sim.level, t0: sim.time, said: 0, last: otState.last });
    otState.next = 25 + otRand(sim.seed, sim.level, 0) * 20;
  }
  // le dernier vivant d'une équipe : il ne parle plus qu'à lui
  const alive = sim.players.filter((p) => p.status === 'alive');
  if (multi() && sim.players.length > 1 && alive.length === 1 && alive[0] === sim.player && !otState.last) {
    otState.last = true;
    return oldTimerSay(OLD_TIMER.last);
  }
  const M = sim.hasMonster ? sim.monster : null;
  if (M && (M.mode === 'chase' || M.mode === 'grab')) return;
  const pool = OLD_TIMER[key];
  if (!pool || otState.said >= 3 || sim.time - otState.t0 < otState.next) return;
  const r = otRand(sim.seed, sim.level, otState.said + 1);
  const line = r < 0.25 ? OLD_TIMER.rare[Math.floor(otRand(sim.seed, sim.level, otState.said + 50) * OLD_TIMER.rare.length)] : pool[(Math.floor(r * 1000) + otState.said) % pool.length];
  otState.said++;
  otState.next += 70 + otRand(sim.seed, sim.level, otState.said + 9) * 80;
  oldTimerSay(line);
}

// Poolrooms : la descente dans le toboggan sl. Celui qui vient d'y entrer s'assoit au bord et s'y laisse glisser
// (dans la scène), puis le tube prend l'image ; les autres (qui regardaient, ou y attendaient) y sont déjà
function startRide(sl) {
  endRide();
  const entering = sim.player.status === 'elevator' && boardedAt >= 0 && sim.time - boardedAt < 0.5;
  ride = createSlideRide({ gl: sceneGl(), hex: sl.hex, side: sl.id % 2 ? -1 : 1, sfx });
  if (entering && scene && scene.slideIn) {
    scene.slideIn(sl, MOUTH.y);
    rideDelay = ENTRY_T;
  } else {
    rideDelay = 0;
    ride.start();
  }
  document.body.classList.add('riding');
}

function endRide() {
  if (ride) ride.dispose();
  ride = null;
  rideDelay = 0;
  document.body.classList.remove('riding');
}

// Construit la scène d'un nouvel étage derrière l'écran de chargement (levelTok : seul le dernier demandé compte)
let levelTok = 0;
function buildLevel(level) {
  const tok = ++levelTok;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (tok !== levelTok || !sim || sim.level !== level) return;
    if (scene) scene.dispose();
    stageEl.innerHTML = '';
    const sc = createBackroomsScene(stageEl, sim.floors, lampsFor());
    sc.onDrip = (pos) => sfx && sfx.drip(pos);
    sc.onFishSplash = onFishSplash;
    sc.onRedCut = (on) => sfx && sfx.finCut(on);
    sc.onRedFlick = (pos, on) => sfx && sfx.redFlick(pos, on);
    sc.onCascade = onCascade;
    sc.onRedStart = onRedStart;
    sc.onMonsterStep = onMonsterStep;
    scene = sc;
    whenReady(sc, () => tok === levelTok, () => arrive(level, sc));
  }));
}

// au plus 8 s d'attente : une texture qui ne vient pas ne doit pas bloquer la partie (still : la demande compte encore)
// puis les matériaux compilés (sc.compiled, qui se borne lui-même) : le niveau ne se montre que prêt à être dessiné
function whenReady(sc, still, fn) {
  Promise.all([Promise.race([sc.ready, new Promise((r) => setTimeout(r, 8000))]), sc.compiled]).then(() => {
    if (!still() || scene !== sc) return;
    requestAnimationFrame(() => {
      if (still() && scene === sc) fn();
    });
  });
}

// L'arrivée dans un étage dont la scène est prête : au bout du toboggan (tenu pendant le chargement), la fin de la
// descente et la chute dedans ; sinon, après l'ascenseur, le titre sur la bande qui saute, et au Level 1 la cabine qui
// finit de descendre
function arrive(level, sc) {
  if (ride && ride.held) {
    // arrivé par un toboggan : la fin de la descente (dans le noir, puis la lumière du bout), et on tombe dedans
    if (hud) {
      hud.loading(false);
      hud.unfade();
    }
    // (Level 17 : arrivé par l'escalier de secours ; sa dernière porte s'ouvre sur la cour ouest du mall, où l'on est
    // déjà debout : pas de chute)
    const stairs = ride.kind === 'stairs';
    ride.finish(stairs ? 'mall' : level === HOTEL_LEVEL ? 'hotel' : 'pipes', () => {
      endRide();
      if (scene === sc && !stairs) sc.dropIn(level === HOTEL_LEVEL ? 2.3 : 1.4); // (le hall de l'hôtel est haut de plafond)
      if (hud) hud.fade(`LEVEL ${levelName(level)}`, levelSub(level), 2.4, false, true);
    });
    return;
  }
  if (hud) {
    hud.loading(false);
    hud.fade(`LEVEL ${levelName(level)}`, levelSub(level), 2.2);
  }
  sc.tape('bars', 0.8);
  sc.tape('splice', 1.2);
  if (sfx) sfx.tapeSplice();
  // on arrive dans la cabine qui finit de descendre (portes fermées)
  if (sfx && sim.arriveT > 0) sfx.elevator(ARRIVE_T + 0.4, true);
}

// Une partie qui commence plus loin que le Level 0 (niveau de départ d'un VIP, « continuer », ?levelN) : quand on prend
// la main, on y arrive comme en jouant, par la fin du passage qui y mène. Les Tuyauteries et le Terror Hotel : la fin
// de la descente dans le toboggan des Poolrooms qui y mène (de sa couleur) ; le Level 1 et les Poolrooms : le titre
// sur la bande qui saute, et au Level 1 la cabine qui finit de descendre. (Le Level 0 a son intro.) Pas pour celui qui
// arrive en cours de partie : il regarde les autres jusqu'au prochain étage.
let entry = null; // { run, level } : l'arrivée qui attend la prise en main
function enterLevel() {
  const e = entry;
  entry = null;
  if (!e || !sim || !scene || e.run !== NET.run || sim.level !== e.level || sim.player.status !== 'alive') return;
  const sc = scene;
  const i = SLIDES.findIndex((s) => s.to === e.level);
  if (i >= 0 || e.level === MALL_LEVEL) {
    endRide();
    // (le Mall : la fin de la descente de l'escalier de secours du Terror Hotel)
    ride = i >= 0 ? createSlideRide({ gl: sceneGl(), hex: SLIDES[i].hex, side: i % 2 ? -1 : 1, sfx }) : createStairRide({ gl: sceneGl(), sfx });
    ride.hold(); // le noir, le temps que le niveau finisse de se charger
    document.body.classList.add('riding');
    if (hud) hud.blackNow();
  }
  whenReady(sc, () => NET.run === e.run && sim.level === e.level, () => arrive(e.level, sc));
}

// le son du Level 17 (view/mallAudio.js), posé une fois sur le son du jeu
const mallAudio = () => sfx.mallAudio || (sfx.mallAudio = installMallSfx(sfx));

// Événements de la partie : sons, messages, changement d'étage, fin
function handleEvent(ev, me) {
  const mine = ev.by !== undefined ? ev.by === me : ev.id === undefined || ev.id === me;
  const who = (id) => (sim.players.find((p) => p.id === id) || {}).name || 'Someone';
  switch (ev.type) {
    case 'cassette': {
      if (sfx) sfx.cassette('tape');
      if (hud && ev.by !== me) hud.toast(`${who(ev.by)} found a tape (${ev.count}/${ev.total})`);
      // la cassette se lit dans le caméscope : un enregistrement de l'histoire (gardé dans la collection)
      const n = loreOf(sim.seed, ev.id);
      const isNew = !tapesHeard().includes(n);
      hearTape(n);
      if (hud) setTimeout(() => hud && hud.showLore(n, LORE[n], isNew), 900);
      if (sfx) setTimeout(() => sfx && sfx.loreTape(4 + LORE[n].length / 16), 700);
      break;
    }
    // Level 17 : une bobine du film trouvée ; les bobines montées sur le projecteur ; le journal du projectionniste (où
    // sont celles qui manquent) ; le film qui démarre
    // Level 7 : les bidons, le radeau, la chose sous l'eau (engine/ocean.js)
    case 'can':
      if (sfx) sfx.cassette('valve');
      if (hud) hud.toast(ev.by === me ? `Fuel can ${ev.count}/${ev.total} · poured into the raft's tank` : `${who(ev.by)} found a fuel can (${ev.count}/${ev.total})`, 4);
      break;
    case 'raftBoard':
      if (hud && ev.id === me) hud.toast(ev.helm ? 'You take the helm · Z / S for the engine, Q / D to steer' : 'You climb aboard');
      break;
    case 'raftNoLand':
      if (hud && ev.id === me) hud.toast('Too far from land · bring the raft alongside an island first');
      break;
    case 'raftFull':
      if (hud && ev.id === me) hud.toast('The raft is full');
      break;
    case 'raftDry':
      if (hud) hud.toast('The engine coughs and dies · no fuel left');
      break;
    case 'raftBump':
      if (sfx) sfx.distant('door', { x: ev.x, z: ev.z }, 0.6);
      break;
    case 'leviHunt':
      if (sfx) sfx.splashFar({ x: ev.x, z: ev.z }, 1);
      if (hud) hud.toast('The sonar picked something up · it is coming toward the engine', 4);
      break;
    case 'leviLost':
      if (hud) hud.toast('The sonar trace drifts away…', 3);
      break;
    case 'leviTake':
      if (ev.id !== me && hud) hud.toast(ev.how === 'shore' ? `${ev.name} was dragged off the edge of the island…` : `${ev.name} was pulled off the raft…`, 4);
      break;
    case 'reel':
      if (sfx) mallAudio().reel();
      // (ce que dit l'étiquette de la boîte, pas une consigne : le reste est dans le journal du projectionniste)
      if (hud) hud.toast(ev.by === me ? `Film reel ${ev.count}/${ev.total} · the label reads “Stardust 8 · Screen 1 · return to projection”` : `${who(ev.by)} found a film reel (${ev.count}/${ev.total})`, 4);
      break;
    case 'reelMount':
      if (sfx) mallAudio().thread(ev.count >= ev.total);
      if (hud) hud.toast(ev.count >= ev.total ? 'The last reel is threaded: the projector rattles to life' : `${ev.by === me ? 'You thread' : `${who(ev.by)} threads`} ${ev.n > 1 ? `${ev.n} reels` : 'a reel'} on the projector (${ev.count}/${ev.total})`, 4);
      break;
    // la poupée s'est replacée ailleurs : quelques notes de boîte à musique, de là où elle est
    case 'dollMoved':
      if (sfx) mallAudio().chime(ev, sim.viewPlayer(sim.spectate || 0));
      break;
    // … ou elle a changé d'étage : on entend le monte-charge (son moteur, puis ses portes)
    case 'dollLift': {
      const ear = sim.viewPlayer(sim.spectate || 0);
      if (sfx && ear) mallAudio().lift(ev, ear, sim.fm(ear.floor || 0).elevator);
      break;
    }
    case 'benchEmpty':
      if (ev.id === me && sfx) mallAudio().paper();
      if (ev.id === me && hud) hud.toast(ev.left.length ? `Projectionist's log · “bring all five back to this bench” · lent to: ${ev.left.map(([, fi, where]) => `${where} (${fi ? 'lower' : 'upper'} level)`).join(' · ')}` : 'Every reel is on the projector', 7);
      break;
    case 'filmStart':
      if (hud && sim.player.status === 'alive') setTimeout(() => hud && hud.toast('The feature is starting in Screen 1…', 4), 1500);
      break;
    case 'letter':
      if (sfx) sfx.cassette();
      if (ev.by === me) showNote('hotel', (letterN = (letterN || 0) + 1) - 1);
      if (hud) hud.toast(ev.by === me ? `Letter « ${ev.char} » from room ${ev.num} · post it in the lobby mailboxes` : `${who(ev.by)} found a letter (room ${ev.num})`);
      break;
    case 'posted':
      if (hud) hud.toast(`Mailbox ${ev.num}: « ${ev.char} » (${ev.count}/${ev.total})`);
      break;
    case 'mailEmpty':
      if (mine && hud) hud.toast('No letter to post: they are hidden in the rooms');
      break;
    case 'codeShown':
      if (sfx) sfx.exitUnlocked();
      if (hud) hud.toast('All six letters are in… a code glows on the lobby ceiling');
      break;
    case 'keypad':
      if (ev.id === me && hud) {
        for (const k in keys) keys[k] = false;
        hud.openKeypad(
          (code) => {
            codeRequested = code;
          },
          () => sfx && sfx.beep(),
        );
      }
      break;
    case 'codeWrong':
      if (ev.id === me && hud) {
        hud.keypadWrong();
        if (sfx) sfx.buzz();
      }
      break;
    case 'fuse': {
      if (sfx) sfx.cassette('fuse');
      if (hud) hud.toast(ev.by === me ? (ev.locker ? 'A fuse, at the back of the locker · bring it to the freight elevator panel' : 'Fuse in your pocket · bring it to the freight elevator panel') : `${who(ev.by)} picked up a fuse`);
      if (ev.by === me && sim.level === 1) showNote(1, (ev.count || 1) - 1);
      break;
    }
    case 'fuseIn':
      if (sfx) sfx.cassette('fuse');
      if (hud) hud.toast(ev.count >= ev.total ? (sim.mains ? 'All 3 fuses are in · now restart the freight elevator: stay at the panel' : 'All 3 fuses are in · but the main breakers are off') : `${ev.id === me ? 'Fuse' : `${who(ev.id)}'s fuse`} in the panel · ${ev.count}/${ev.total}`);
      break;
    case 'fuseDrop':
      if (hud) hud.toast(`${ev.name} dropped ${ev.n > 1 ? `${ev.n} fuses` : 'a fuse'} where they fell…`);
      break;
    case 'panelStart':
      if (hud) hud.toast('The motor coughs and screams… it can hear that. Hold on');
      break;
    case 'panelNoise':
      if (sfx) sfx.distant('hammer', { x: ev.x, z: ev.z }, 0.6 + ev.p * 0.6);
      break;
    case 'grab':
      if (ev.id === me) {
        if (sfx) sfx.grab();
        if (scene) scene.tape('grab', 1.2);
      } else {
        if (sfx) sfx.caption(`${ev.name} screaming`, { x: ev.x, z: ev.z });
        if (hud) hud.toast(`It has ${ev.name}! Shine your flashlight on it`);
      }
      break;
    case 'release':
      if (ev.id === me) {
        if (sfx) sfx.release(true);
        if (hud) hud.toast(ev.doors ? 'The doors tore you free' : ev.blinded ? 'The light blinded it · RUN' : 'You broke free · RUN · it will not let go twice');
      } else if (hud) hud.toast(ev.doors ? `The doors tore ${who(ev.id)} free` : ev.blinded ? 'Your light blinded it!' : `${who(ev.id)} broke free`);
      break;
    case 'hurt':
      if (ev.id === me) {
        if (sfx) sfx.fall(true);
        if (scene) scene.tape('grab', 0.6);
        if (hud) hud.toast('Knocked down! Another hit will be fatal');
      } else if (hud) hud.toast(`${ev.name} got rammed`);
      break;
    case 'hide':
      if (sfx) sfx.hide(ev.id === me ? null : { x: ev.x, z: ev.z });
      if (sfx && ev.id === me && !ev.on && sfx.breathHeld) sfx.holdBreath(false);
      if (ev.id === me && ev.on && hud) hud.toast(sim.map.spots ? 'Hidden · [E] to come out · hold [Shift] to hold your breath when it comes close' : 'Hidden · hold [Shift] to hold your breath when it comes close');
      break;
    case 'breath':
      if (ev.id === me && sfx) sfx.holdBreath(ev.on);
      break;
    case 'gasp':
      if (sfx) {
        if (ev.id === me) sfx.holdBreath(false);
        if (ev.id !== me) sfx.caption('gasping', { x: ev.x, z: ev.z });
      }
      if (ev.id === me && hud) hud.toast("You couldn't hold it…");
      break;
    case 'flashlight': {
      // le clic de la lampe d'un coéquipier, entendu de près (le sien sonne déjà à l'appui)
      if (mine || !sfx) break;
      const Q = sim.players.find((p) => p.id === ev.id);
      if (Q && (Q.floor || 0) === (sim.player.floor || 0) && Math.hypot(Q.x - sim.player.x, Q.z - sim.player.z) < 14) sfx.lampClick(ev.on, { x: Q.x, z: Q.z });
      break;
    }
    case 'phantom':
      // une fausse alerte : un son sans rien derrière (ou un néon qui claque vraiment)
      if (!sfx) break;
      if (ev.kind === 'neon') sfx.neonClick({ x: ev.x, z: ev.z }, ev.quiet ? 0.7 : 1);
      else if (ev.kind === 'row') {
        if ((ev.floor || 0) === (sim.player.floor || 0)) sfx.neonRow({ x: ev.x, z: ev.z }, ev.n);
      } else if (ev.kind === 'surge') {
        if ((ev.floor || 0) === (sim.player.floor || 0)) sfx.neonSurge({ x: ev.x, z: ev.z });
      }
      else if (ev.kind === 'whistle') {
        // l'entité imite le sifflet d'un coéquipier… qui est ailleurs ; seul celui qui est visé l'entend
        if (ev.id !== me) break;
        sfx.whistle({ x: ev.x, z: ev.z, muffled: true });
        if (hud) hud.toast(`${ev.name} whistles`);
      } else if (ev.kind === 'echo') {
        // des pas derrière toi, qui suivent les tiens
        if (ev.id === me) echoT = ev.len || 8;
      } else sfx.distant(ev.kind, { x: ev.x, z: ev.z }, 0.9);
      break;
    case 'rare':
      if (ev.kind === 'ding' && sfx) sfx.distant('ding', { x: ev.x, z: ev.z }, 1);
      else if (ev.kind === 'figure' && ev.id === me && scene && scene.figure) scene.figure(ev.x, ev.z);
      else if (ev.kind === 'lightsOut' && sfx) sfx.silence(3);
      break;
    case 'relief':
      if (sfx) sfx.silence(4);
      break;
    case 'powered':
      if (hud) hud.toast(sim.level === HOTEL_LEVEL ? 'The keypad beeps: the fire escape door is unlocked' : 'The motor catches: the freight elevator is starting up');
      if (sfx && sim.level === HOTEL_LEVEL && sim.map.elevator) sfx.maglock({ x: sim.map.elevator.x - sim.map.elevator.dx * 1.25, z: sim.map.elevator.z - sim.map.elevator.dz * 1.25 });
      break;
    case 'exitUnlocked': {
      const X = sim.map.exit;
      const pos = X ? { x: X.x, z: X.z } : null;
      if (sfx) { sfx.exitUnlocked(pos); setTimeout(() => sfx && sfx.ding(pos), 900); }
      break;
    }
    case 'pickup':
      if (!mine) break;
      if (sfx) sfx.battery();
      if (hud) hud.toast(`${ITEM_NAME[ev.kind]} in your inventory${ev.dropped ? ` · ${ITEM_NAME[ev.dropped].toLowerCase()} dropped on the floor` : ''}${document.body.classList.contains('touch') && !dropTip++ ? ' · hold a slot to drop it' : ''}`);
      break;
    case 'nothing':
      if (mine && hud) hud.toast('Nothing to pick up here');
      break;
    case 'din':
      // le vacarme des voix : elle a entendu
      if (hud) hud.toast(ev.level >= 2 ? 'Too loud. It knows exactly where you are' : 'Something in the walls is listening to your voices…');
      if (sfx && sfx.ear) sfx.tell('corner', { x: sfx.ear.x + Math.sin(sfx.ear.yaw) * 9, z: sfx.ear.z + Math.cos(sfx.ear.yaw) * 9 }); // un grattement, quelque part derrière
      break;
    case 'locked':
      // la porte du haut de l'escalier, cadenassée
      if (sfx) sfx.lockedDoor(mine ? null : { x: ev.x, z: ev.z, muffled: (ev.floor || 0) !== (sim.viewPlayer(sim.spectate || 0).floor || 0) });
      if (mine && hud) hud.toast("Locked. A chain and a padlock hold the door shut · find the stairwell key on this floor");
      break;
    case 'needKey':
      if (hud) hud.toast('All tapes found · the elevator will not move until someone finds the stairwell key. Follow the arrow', 6);
      break;
    case 'key':
      if (ev.by === me) {
        if (sfx) sfx.keyJingle();
        if (hud) hud.toast('Stairwell key · the stairwell doors are open, upstairs and downstairs');
      } else {
        if (sfx) sfx.unlockFar();
        if (hud) hud.toast(`${ev.name} found the stairwell key · the stairwell doors are open`);
      }
      break;
    case 'emptySlot':
      if (mine && hud) hud.toast(`Empty slot · choose an item with 2–${INV_SIZE + 1} or the mouse wheel`);
      break;
    case 'drop':
      // on l'entend tomber (de l'autre étage, étouffé)
      if (sfx) sfx.drop(ev.kind, { x: ev.x, z: ev.z, muffled: (ev.floor || 0) !== (sim.viewPlayer(sim.spectate || 0).floor || 0) });
      if (mine && hud) hud.toast(`${ITEM_NAME[ev.kind]} left on the floor`);
      break;
    case 'noDrop':
      if (mine && hud) hud.toast('Nowhere to put it down here');
      break;
    case 'ladderFar':
      if (mine && hud) hud.toast('Place the ladder right under the alcove with the tape');
      break;
    case 'ladderDrop':
      if (hud && ev.id !== me) hud.toast(`${ev.name} lost the ladder · follow the signal to find it`);
      break;
    case 'ladderPlaced':
      if (sfx) sfx.battery();
      if (hud) hud.toast(mine ? 'Ladder placed: get closer to climb' : 'The ladder is under the tape');
      break;
    case 'fall':
      if (sfx) sfx.fall(ev.id === me, ev.x !== undefined ? { x: ev.x, z: ev.z } : null);
      if (hud) hud.toast(ev.id === me ? 'You fell to the floor below! Find a staircase to get back up' : `${ev.name} fell to the floor below`);
      break;
    case 'stairs':
      if (ev.id !== me) break;
      if (sfx) sfx.step(stepKind(sim.player));
      break;
    case 'whistle':
      {
        // placé là où siffle le joueur ; d'un autre étage, étouffé à travers le plancher
        const V = sim.viewPlayer(sim.spectate || 0);
        if (sfx) sfx.whistle(ev.id === me ? null : { x: ev.x, z: ev.z, muffled: (ev.floor || 0) !== (V.floor || 0) });
      }
      if (hud && ev.id !== me) hud.toast(`${ev.name} whistles`);
      break;
    case 'heard':
      if (mine && hud) hud.toast('Shh… the entity heard the whistle');
      break;
    case 'useless':
      if (mine && hud) hud.toast(ev.kind === 'bottle' ? "You're not thirsty" : 'The flashlight is already charged');
      break;
    case 'bottle':
      if (!mine) break;
      if (sfx) sfx.bottle();
      if (hud) hud.toast('Almond water: your thirst fades, your eyes clear');
      break;
    case 'battery':
      if (!mine) break;
      if (sfx) sfx.battery();
      if (hud) hud.toast('Battery replaced: flashlight recharged');
      break;
    case 'batteryEmpty':
      if (!mine) break;
      if (sfx) sfx.battery(true);
      if (hud) hud.toast('Out of battery… find some in the dark');
      break;
    case 'blackout':
      if (sfx) sfx.blackout();
      if (ev.level === PIPES_LEVEL) {
        // le noir total : un silence, puis tout le troupeau répond, de partout à la fois
        if (hud) hud.toast("Everything went dark… they're coming. Keep your flashlight on them");
        if (sfx && sim.goats) {
          sim.goats.forEach((g, i) => setTimeout(() => sfx.goatBleat({ x: g.x, z: g.z }, g.alpha ? 'bellow' : 'spot'), 1400 + i * 260 + Math.random() * 300));
        }
      } else if (hud) hud.toast(ev.level === 0 ? "Power outage… the lights won't protect you now" : 'Power outage…');
      break;
    case 'power':
      if (sfx) sfx.power();
      break;
    // Level 1 : la baisse de tension (tout grésille) et le délestage (un tiers de l'entrepôt après l'autre)
    case 'cut':
      if (ev.kind === 'brown') {
        if (sfx) sfx.neonSurge({ x: sim.player.x, z: sim.player.z }, 5);
        if (sfx) sfx.brownSag(Math.min(9, ev.len || 5));
        if (hud) hud.toast('The lights sag and buzz… the power is failing');
      } else if (hud) hud.toast('Somewhere, the breakers are shedding the load…');
      break;
    case 'sectorOut':
      if (sfx) sfx.sectorThunk({ x: ev.x, z: ev.z });
      break;
    // Level 1 : les disjoncteurs généraux, le monte-charge qui descend
    case 'relay':
      if (sfx) sfx.relayTimer(ev.id, { x: ev.x, z: ev.z }, ev.desk ? 0 : ev.t || 0);
      if (hud && ev.by === me) hud.toast(ev.desk ? 'The console is armed · stay seated, it holds while you do' : `Main breaker on · it holds ${Math.round(ev.t || 0)} s${(ev.t || 0) > 10 ? ' · run to the next one' : ' · the others must be on now'}`);
      else if (hud) hud.toast(`${who(ev.by)} threw a main breaker`);
      break;
    case 'relayOff':
      if (sfx) sfx.relayStop(ev.id);
      if (sfx) sfx.breakerTrip({ x: ev.x, z: ev.z });
      if (hud) hud.toast('A main breaker tripped back off…');
      break;
    case 'mains':
      if (sfx) for (let i = 0; i < 3; i++) sfx.relayStop(i);
      if (sfx) sfx.neonSurge({ x: ev.x, z: ev.z }, 4.5);
      if (hud) hud.toast('Power reaches the freight elevator panel · go restart it');
      break;
    case 'liftCall':
      if (sfx) sfx.elevator(4, false);
      if (sfx && ev.x != null) sfx.liftDescend({ x: ev.x, z: ev.z }, ev.t || 40);
      break;
    case 'liftArrive':
      if (sfx) sfx.liftDescend(null);
      if (hud) hud.toast('The freight elevator is here · everyone get in');
      break;
    case 'spotted':
      if (sfx) sfx.spotted();
      if (ev.id === me) runStats.seen++;
      break;
    case 'tell': {
      // le signe avant qu'elle surgisse : seulement à cet étage
      const V = sim.viewPlayer(sim.spectate || 0);
      if (sfx && (ev.floor || 0) === (V.floor || 0)) sfx.tell(ev.kind, { x: ev.x, z: ev.z });
      break;
    }
    case 'amb': {
      // un bruit d'ambiance tiré par l'hôte : tout le monde l'entend en même temps, au même endroit
      if (!sfx || paused || !sim) break;
      const V = sim.viewPlayer(sim.spectate || 0);
      if (ev.s !== 'rec' && (ev.floor || 0) !== (V.floor || 0)) break; // à un autre étage : la dalle l'étouffe
      sfx.ambCue(ev.s, { x: ev.x, z: ev.z }, ev.a, ev.u, ev.v, ev.w, sim.level === HOTEL_LEVEL ? hotelSpot(ev) : null);
      break;
    }
    case 'lampCut': {
      // elle apparaît (ou disparaît) tout près : la lampe hoquette et meurt un instant
      const V = sim.viewPlayer(sim.spectate || 0);
      if ((V.floor || 0) !== (ev.floor || 0) || Math.hypot(V.x - ev.x, V.z - ev.z) > (ev.r || 30)) break;
      if (scene && scene.lampCut) scene.lampCut(ev.t);
      if (sfx && V.flashlight) sfx.neonClick(null, 0.3);
      break;
    }
    case 'neonWake': {
      // en poursuite, les néons qu'elle frôle grésillent : on l'entend venir de néon en néon
      const V = sim.viewPlayer(sim.spectate || 0);
      const now = performance.now();
      if (!sfx || now - (neonWakeAt || 0) < 90 || Math.hypot(V.x - ev.x, V.z - ev.z) > 30) break;
      neonWakeAt = now;
      sfx.neonClick({ x: ev.x, z: ev.z, muffled: (ev.floor || 0) !== (V.floor || 0) }, 0.55);
      break;
    }
    case 'monsterDoor': {
      // la porte du haut de l'escalier : elle la passe d'un coup d'épaule
      const V = sim.viewPlayer(sim.spectate || 0);
      if (sfx) sfx.distant('door', { x: ev.x, z: ev.z, muffled: (V.floor || 0) !== 0, rolloff: 0.3, ref: 5 }, 1.4);
      break;
    }
    case 'monsterDrop': {
      // au bord d'un trou, ses griffes raclent le rebord… puis plus rien
      const V = sim.viewPlayer(sim.spectate || 0);
      if (sfx && Math.hypot(V.x - ev.x, V.z - ev.z) < 35) sfx.distant('drag', { x: ev.x, z: ev.z, muffled: (V.floor || 0) !== (ev.floor || 0), rolloff: 0.4, ref: 4 }, 0.9);
      break;
    }
    case 'monsterLand': {
      // … et le choc, à l'étage du dessous
      const V = sim.viewPlayer(sim.spectate || 0);
      if (sfx && Math.hypot(V.x - ev.x, V.z - ev.z) < 45) sfx.heavyThud({ x: ev.x, z: ev.z, muffled: (V.floor || 0) !== (ev.floor || 0) });
      if (scene && (V.floor || 0) === (ev.floor || 0) && Math.hypot(V.x - ev.x, V.z - ev.z) < 14) scene.tape('grab', 0.25);
      break;
    }
    // Level 1 : les rideaux des quais, les alarmes incendie, le poste de garde, l'entité dans les gaines
    case 'dock': {
      const d = (sim.map.docks || [])[ev.id];
      if (sfx && d) sfx.shutter(ev.id, { x: ev.x, z: ev.z }, ev.dir, ev.dir > 0 ? DOCK_OPEN_T * (1 - d.o) : DOCK_CLOSE_T * d.o);
      if (ev.by === me && hud) hud.toast(ev.dir > 0 ? 'The motor screams… the whole warehouse can hear it' : 'The shutter rolls down');
      break;
    }
    case 'dockStop':
      if (sfx) sfx.shutterStop(ev.id, { x: ev.x, z: ev.z }, ev.open);
      break;
    case 'dockJam':
      if (ev.by === me && hud) hud.toast('Torn off its rails · this shutter will never close again');
      break;
    case 'dockBang':
      if (sfx) sfx.dockBang({ x: ev.x, z: ev.z }, ev.k || 0);
      if (scene) scene.gearEvent(ev);
      break;
    case 'dockBreak':
      if (sfx) {
        sfx.shutterStop(ev.id, null);
        sfx.dockBreak({ x: ev.x, z: ev.z });
      }
      if (hud) hud.toast('Something tore a dock shutter open!');
      break;
    case 'alarm':
      if (sfx) {
        sfx.glassBreak(ev.by === me ? null : { x: ev.x, z: ev.z });
        sfx.alarmBell(ev.id, { x: ev.x, z: ev.z }, ALARM_T);
      }
      if (hud) hud.toast(ev.by === me ? 'The bell is ringing · it will come running · get away from here' : `${ev.name} pulled a fire alarm`);
      break;
    case 'alarmSmash':
      if (sfx) sfx.alarmStop(ev.id, { x: ev.x, z: ev.z }, true);
      if (scene) scene.gearEvent(ev);
      break;
    case 'alarmEnd':
      if (sfx) sfx.alarmStop(ev.id);
      break;
    // Level 1 : les salles de sécurité (la porte blindée, les coups de l'entité, sa rage) et l'imposteur
    case 'safe': {
      const S = (sim.map.safes || [])[ev.id];
      if (S) S.shut = !!ev.shut; // (chez un invité aussi : fermée, elle arrête tout)
      if (sfx) sfx.safeDoor({ x: ev.x, z: ev.z }, !!ev.shut);
      if (ev.by === me && hud) hud.toast(ev.shut ? 'Bolted shut · it cannot get in · it will try' : 'The bolt slides back · the door is open');
      break;
    }
    case 'safeJam':
      if (ev.by === me && hud) hud.toast('Something is in the doorway · the door will not close');
      break;
    case 'safeBang':
      if (sfx) sfx.dockBang({ x: ev.x, z: ev.z }, ev.k || 0);
      if (scene && scene.gearEvent) scene.gearEvent(ev);
      break;
    case 'safeKnock':
      if (sfx) sfx.knock({ x: ev.x, z: ev.z });
      break;
    case 'frustrated':
      // elle renonce à la porte : un cri de rage, puis ses pas lourds qui s'éloignent
      if (sfx) sfx.rush({ x: ev.x, z: ev.z });
      break;
    case 'mimic':
      // (rien pour les vivants : ils ne savent pas encore que ce n'est plus lui)
      if (ev.kill && ev.id === me && hud) setTimeout(() => hud && hud.toast('It is wearing your face now. It speaks with your voice'), 2600);
      break;
    case 'mimicCall':
      // l'imposteur appelle avec la voix volée (de vive voix, là où il est, ou au talkie) ; chacun la rejoue chez soi
      // (au talkie : pas pendant une coupure, le talkie est mort)
      // (celui qu'elle imite ne l'entend pas : il est loin, et au talkie il se reconnaîtrait)
      if (voice && sim.player.status === 'alive' && !(ev.radio && sim.radioDead) && (ev.id !== me || sim.players.length < 2)) voice.mimic(ev.id, { x: ev.x, z: ev.z }, !!ev.radio, who(ev.id), ev.kind, ev.seed, ev.to, ev.ctx);
      break;
    case 'unmask':
      if (sfx) sfx.rush({ x: ev.x, z: ev.z });
      if (scene && Math.hypot(sim.player.x - ev.x, sim.player.z - ev.z) < 14) scene.tape('grab', 0.6);
      if (hud) hud.toast(`That was not ${who(ev.id)}!`);
      if (voice) voice.mimicStop();
      break;
    case 'guardDoor':
      // (chez un invité aussi : fermée, elle cache comme une cloison)
      if (sim.map.guardDoor) sim.map.guardDoor.open = !!ev.open;
      if (sfx) sfx.guardDoor({ x: ev.x, z: ev.z }, !!ev.open);
      break;
    case 'desk':
      if (sfx) sfx.creak({ x: ev.x, z: ev.z }, 0.6, '[chair creaks]');
      if (ev.id === me && ev.on && hud) {
        const k = hud.keyNames(hud.qwerty);
        hud.toast(document.body.classList.contains('touch') ? 'Guard post · slide left or right to switch cameras · tell the others what you see' : `Guard post · ${k.l} / ${k.r} to switch cameras · tell the others what you see`);
      }
      if (ev.id === me) deskCam = sim.player.camSel || 0;
      break;
    case 'ductIn':
      if (sfx) sfx.ductBang({ x: ev.x, z: ev.z }, 0.2);
      break;
    case 'ductBang':
      if (sfx) sfx.ductBang({ x: ev.x, z: ev.z }, ev.k);
      break;
    case 'ductOut': {
      if (sfx) {
        sfx.grilleDrop({ x: ev.x, z: ev.z });
        setTimeout(() => sfx && sfx.heavyThud({ x: ev.x, z: ev.z }), DUCT_LAND * 1000);
      }
      if (scene) scene.gearEvent(ev);
      const V = sim.viewPlayer(sim.spectate || 0);
      if (scene && Math.hypot(V.x - ev.x, V.z - ev.z) < 12) setTimeout(() => scene && scene.tape('grab', 0.25), DUCT_LAND * 1000);
      break;
    }
    case 'glimpse':
      // la première rencontre : rien… puis le néon au-dessus d'elle qui claque
      if (ev.phase === 'show' && sfx && ev.id === me) sfx.silence(2.5);
      if (ev.phase === 'gone' && sfx) sfx.neonClick({ x: ev.x, z: ev.z }, 1.2);
      if (ev.phase === 'gone' && ev.seen && ev.id === me) runStats.seen++;
      break;
    case 'hunt':
      // les néons sont revenus… elle est lâchée, là-bas au fond
      if (sfx && (ev.floor || 0) === (sim.viewPlayer(sim.spectate || 0).floor || 0)) sfx.distant('drag', { x: ev.x, z: ev.z }, 1.1);
      break;
    case 'haunt':
      if (sfx) {
        if (ev.kind === 'flicker') sfx.neonClick({ x: ev.x, z: ev.z }, 0.9);
        else sfx.distant('knock', { x: ev.x, z: ev.z }, 1.1);
      }
      if (hud && ev.by === me) hud.toast(ev.kind === 'flicker' ? `The light above ${who(ev.id)} flickers` : `Something knocks ahead of ${who(ev.id)}… it heard`);
      break;
    case 'calmWorn':
      if (sfx) sfx.neonClick({ x: ev.x, z: ev.z }, 0.8);
      break;
    case 'rush':
      // découverte nez à nez : elle hurle et fonce
      if (sfx && (ev.floor === undefined || ev.floor === (sim.player.floor || 0))) sfx.rush({ x: ev.x, z: ev.z });
      if (scene && ev.id === me) scene.tape('grab', 0.5);
      if (ev.id === me) {
        runStats.rushes++;
        runStats.seen++;
        if (ev.why === 'stare') learn('stare');
      }
      break;
    case 'spared':
      if (ev.id === me) learn(ev.why);
      break;
    case 'lost':
      if (sfx) sfx.heartbeat(0);
      if (ev.id === me) runStats.escapes++;
      break;
    case 'board': {
      // (dans un ascenseur, on monte à bord quand ses portes se ferment : le son est celui des portes)
      const sl = ev.slide !== undefined && sim.map.slides ? sim.map.slides[ev.slide] : null;
      if (!sl) {
        if (hud && ev.id !== me && sim.level === HOTEL_LEVEL) hud.toast(`${ev.name} reached the fire escape`);
        break;
      }
      if (sfx) sfx.splashDown();
      if (ev.id === me) boardedAt = sim.time;
      if (hud && ev.id !== me) hud.toast(`${ev.name} slid into the ${sl.name.toLowerCase()} slide`);
      break;
    }
    case 'liftWait':
      if (mine && hud) hud.toast(`${ev.names.join(', ')} ${ev.n > 1 ? 'are' : 'is'} still outside · press F again to leave without ${ev.n > 1 ? 'them' : 'them'}`, 4);
      if (mine && sfx) sfx.liftButton(null, false);
      break;
    case 'liftClose': {
      const E = sim.fm(sim.realFloor).elevator;
      const pos = E ? { x: E.x, z: E.z } : null;
      if (sfx) {
        sfx.liftButton(ev.id === me ? null : pos, true);
        sfx.liftDoors(pos, true);
      }
      if (hud && ev.id !== me && sim.player.status === 'alive') hud.toast(`${ev.name} pressed the button · the doors are closing`);
      break;
    }
    case 'liftOpen': {
      const E = sim.fm(sim.realFloor).elevator;
      if (sfx) sfx.liftDoors(E ? { x: E.x, z: E.z } : null, false);
      break;
    }
    case 'arrived': {
      const A = sim.map.arrival;
      const pos = A ? { x: A.x, z: A.z } : null;
      if (sfx) {
        sfx.ding(pos);
        setTimeout(() => sfx && sfx.liftDoors(pos, false), 350);
      }
      break;
    }
    case 'arrivalShut': {
      const A = sim.map.arrival;
      if (sfx && A) sfx.liftDoors({ x: A.x, z: A.z }, true);
      break;
    }
    case 'thirsty':
      if (!mine) break;
      if (hud) hud.toast(ev.level >= 2 ? "You're about to pass out · drink, now" : "You're dehydrated · your vision blurs · find almond water", 4);
      break;
    case 'finalHunt':
      // la phase finale : elle sait où l'on est. Un cri, au loin, puis plus rien que l'alarme
      if (sfx && (ev.floor || 0) === (sim.viewPlayer(sim.spectate || 0).floor || 0)) sfx.distant('drag', { x: ev.x, z: ev.z }, 1.2);
      if (hud && sim.player.status === 'alive') hud.toast(sim.level === 1 ? 'It knows where you are. Keep moving until the freight elevator comes' : 'It knows where you are. RUN to the elevator', 4);
      break;
    case 'boardCount':
      // les portes vont se fermer : la cabine sonne, et à 10 s un second coup plus pressant
      if (sfx && ev.t <= 10) sfx.ding();
      if (hud && ev.start && sim.player.status === 'alive') hud.toast(`The doors close in ${ev.t}s… get in, it's coming`);
      break;
    case 'leftBehind':
      if (hud) hud.toast(ev.id === me ? 'The doors closed without you' : `${ev.name} was left behind`);
      break;
    case 'depart':
      // Poolrooms : la descente dans le toboggan (celui qui vient d'y entrer s'y glisse d'abord, sous nos yeux)
      if (ev.level === 2 && sim.map.slides && sim.slide >= 0 && scene) {
        startRide(sim.map.slides[sim.slide]);
        break;
      }
      // Level 5 : la porte coupe-feu passée, on dévale l'escalier de secours (view/stairwell.js) jusqu'au Level 17
      if (ev.level === HOTEL_LEVEL && scene) {
        endRide();
        ride = createStairRide({ gl: sceneGl(), sfx });
        ride.start();
        document.body.classList.add('riding');
        break;
      }
      if (sfx && ev.level === 2) sfx.splashDown();
      else if (sfx && ev.level !== HOTEL_LEVEL && ev.level !== OCEAN_LEVEL) { sfx.ding(); setTimeout(() => sfx && sfx.elevator(DEPART_T + 1.5), 400); }
      if (hud) setTimeout(() => hud && sim.departT > 0 && hud.fade(ev.level === 0 ? 'THE ELEVATOR IS GOING DOWN…' : ev.level === 1 ? 'THE FREIGHT ELEVATOR IS GOING DOWN… THE AIR SMELLS OF CHLORINE' : ev.level === MALL_LEVEL ? 'THE STAGE FREIGHT ELEVATOR IS GOING DOWN… THE FILM KEEPS PLAYING ABOVE YOU' : ev.level === HOTEL_LEVEL ? 'YOU RUN DOWN THE FIRE ESCAPE, FLOOR AFTER FLOOR…' : ev.level === PIPES_LEVEL ? 'THE SERVICE ELEVATOR IS CLIMBING… AND CLIMBING…' : ev.level === OCEAN_LEVEL ? 'YOU CLIMB DOWN THE LADDER AND PULL THE HATCH SHUT ABOVE YOU…' : 'YOU SLIDE DOWN INTO THE DARK, FASTER AND FASTER…', '', 0, true), 700);
      break;
    case 'level':
      if (hud) hud.closeKeypad();
      // la descente s'interrompt le temps du chargement (elle reprend une fois le niveau prêt) : le noir d'un coup,
      // sinon le nouveau niveau se voyait un instant à travers le fondu
      if (ride) {
        ride.hold();
        if (hud) hud.blackNow();
      }
      // un nouvel étage s'allume : le bourdonnement des néons revient (même si on est parti pendant une coupure)
      if (sfx) sfx.dark = false;
      // un étage de plus : elle s'enhardit un peu pour la prochaine partie
      if (NET.role !== 'guest' && ev.level && !ev.rebuild) nudgeSkill(0.05);
      // nouvel étage : nouvelle scène
      if (scene && scene.level === ev.level && scene.map === sim.map) break;
      // l'ancien étage disparaît tout de suite, un écran de chargement le remplace (l'image ne fige plus) ; le nouveau
      // se construit à l'image suivante, et ne se montre qu'une fois ses textures prêtes
      if (scene) scene.dispose();
      scene = null;
      stageEl.innerHTML = '';
      sim.spectate = 0;
      if (hud) {
        // (au milieu d'un toboggan : pas de titre, le seul est celui de l'arrivée ; « LOADING » seulement si ça dure)
        hud.fade(ride ? '' : `LEVEL ${levelName(ev.level)}`, 'LOADING THE TAPE…', 0);
        hud.loading(true, !!ride);
      }
      buildLevel(ev.level);
      // seul, on pourra reprendre à ce niveau-ci
      if (NET.role === 'solo') store.set('backrooms_resume', ev.level);
      break;
    case 'jumpscare':
      if (ev.id !== me) break;
      if (sfx && sfx.stopGrab) sfx.stopGrab(); // agrippé jusqu'à la mort : la lutte se tait
      if (ev.goat) {
        // Level 2 : une chèvre t'a percuté
        if (sfx) sfx.goatJumpscare();
        if (hud) hud.showJumpscare(sim.level, true);
        if (scene && scene.goatScare) scene.goatScare();
        // puis l'image du bouc qui monte du noir, et le son qui va avec
        if (hud) hud.showGoatDeath(0.85);
        if (sfx) setTimeout(() => sfx.goatDeath(), 850);
        break;
      }
      // elle surgit devant l'objectif (dans la scène), puis l'image se perd
      // aux Poolrooms, le même screamer qu'au Level 1 (la même entité) ; au Level 5, l'entité de l'hôtel se jette sur la caméra
      const look = sim.level === 2 ? 1 : sim.level;
      if (sfx) sfx.jumpscare(look);
      if (scene) sim.level === HOTEL_LEVEL ? scene.scare() : scene.jumpscare();
      if (hud) hud.showJumpscare(look);
      {
        const sc = scene;
        setTimeout(() => {
          if (scene !== sc) return;
          if (scene) scene.tape('loss', 2.6);
          if (sfx) sfx.noSignal(true);
          setTimeout(() => sfx && sfx.noSignal(false), 2400);
        }, 1400);
      }
      break;
    case 'valve':
      if (sfx) sfx.cassette('valve');
      if (hud) hud.toast(ev.by === me ? `Valve closed · ${ev.count}/${ev.total}` : `A valve slammed shut somewhere · ${ev.count}/${ev.total}`);
      if (ev.by === me) showNote('pipes', (ev.count || 1) - 1);
      break;
    case 'valveStart':
      if (ev.by === me && hud) hud.toast('Turning the valve… stay in front of it');
      break;
    case 'blowout':
      // la vanne fermée a fait sauter les néons de son secteur
      if (sfx) sfx.blowout({ x: ev.x, z: ev.z });
      if (hud) hud.toast('The lights blew out around that valve… a breaker panel can bring them back');
      break;
    case 'breakerStart':
      if (ev.by === me && hud) hud.toast('Resetting the breaker… stay in front of it');
      break;
    case 'breaker':
      if (sfx) sfx.breakerClunk({ x: ev.x, z: ev.z });
      if (hud) hud.toast(ev.by === me ? 'Breaker reset: the lights are back on' : `${who(ev.by)} reset a breaker: lights back on`);
      break;
    case 'fishOn':
      // Poolrooms : un poisson a sauté sur un joueur
      if (sfx) sfx.splashFar({ x: ev.x, z: ev.z }, 1);
      if (scene && scene.fishLeap) scene.fishLeap(ev);
      if (hud && ev.id === me) {
        for (const k in keys) keys[k] = false;
        if (!fishHint) hud.toast('A fish! Press the arrows in order to shake it off');
        fishHint = true;
      } else if (hud) hud.toast(`A fish jumped on ${who(ev.id)}`);
      break;
    case 'fishMiss':
      if (ev.id === me && sfx) sfx.buzz();
      break;
    case 'fishBite':
      if (sfx) sfx.struggle();
      if (ev.id === me && hud) hud.fishBite();
      break;
    case 'fishOff':
      if (sfx) sfx.splashFar({ x: ev.px, z: ev.pz }, 0.8);
      break;
    case 'burn':
      if (sfx) sfx.steamBurn({ x: ev.x, z: ev.z });
      if (ev.id === me && hud) hud.toast('Burned by the steam!');
      break;
    case 'goat': {
      // le troupeau : chaque bruit vient de la chèvre qui l'a fait ; la première fois, un conseil
      if (ev.act === 'spot' && !goatHint && hud) {
        goatHint = true;
        hud.toast('Something bleats in the dark… they fear the light');
      }
      if (ev.act === 'rage' && hud) hud.toast('A bell rings in the pipes… the billy goat no longer fears the light. Lure it into the steam');
      if (ev.act === 'scald' && hud) hud.toast('The billy goat got scalded! It runs back to its pen');
      if (!sfx) break;
      const pos = { x: ev.x, z: ev.z };
      if (ev.act === 'bleat') sfx.goatBleat(pos, 'bleat');
      else if (ev.act === 'spot') sfx.goatBleat(pos, 'spot');
      else if (ev.act === 'windup') sfx.goatSnort(pos);
      else if (ev.act === 'flee') sfx.goatBleat(pos, 'flee');
      else if (ev.act === 'crash') sfx.goatCrash(pos);
      else if (ev.act === 'vent') sfx.goatVent(pos);
      else if (ev.act === 'rage') {
        sfx.goatBleat(pos, 'bellow');
        sfx.goatBell(pos, 2);
      } else if (ev.act === 'scald') {
        sfx.goatBleat(pos, 'scream');
        sfx.steamBurn(pos);
      }
      break;
    }
    case 'dead':
      // (quiet : l'entité va prendre sa place, les vivants ne l'apprennent pas ; les spectateurs, si)
      if (ev.id !== me && hud && !ev.abyss && !(ev.quiet && sim.player.status === 'alive')) hud.toast(ev.thirst ? `${ev.name} collapsed, dehydrated…` : `${ev.name} got caught…`);
      lastAbyss = !!ev.abyss;
      lastThirst = !!ev.thirst;
      // mort de soif : la vue part, la bande se perd
      if (ev.thirst && ev.id === me && scene) {
        scene.tape('loss', 2.6);
        if (sfx) {
          sfx.noSignal(true);
          setTimeout(() => sfx && sfx.noSignal(false), 2400);
        }
      }
      break;
    case 'abyss':
      // un puits sans fond : sa chute s'entend de loin ; pour soi, la caméra tombe jusqu'au noir, puis la bande se perd
      if (sfx) sfx.abyss(ev.id === me, { x: ev.x, z: ev.z, muffled: (ev.floor || 0) !== (sim.viewPlayer(sim.spectate || 0).floor || 0) });
      if (ev.id === me) {
        if (scene) scene.abyss(ev.x, ev.z, ev.floor || 0, sim.player.yaw, sim.player.pitch);
        const sc = scene;
        setTimeout(() => {
          if (scene !== sc) return;
          scene.tape('loss', 2.6);
          if (sfx) sfx.noSignal(true);
          setTimeout(() => sfx && sfx.noSignal(false), 2400);
        }, 3000);
      } else if (hud && !ev.sea) hud.toast(`${ev.name} fell into a bottomless pit…`);
      break;
    case 'gameover':
    case 'win':
      // le toboggan bleu sort des Poolrooms : la fin de la descente, les néons du Level 0 au bout, puis l'écran de fin
      if (ev.type === 'win' && ride && !ev.rode) {
        const done = { ...ev, rode: true };
        ride.finish('out', () => {
          endRide();
          handleEvent(done, me);
        });
        break;
      }
      // rendre le curseur pour le bouton Rejouer (Entrée marche aussi)
      if (document.pointerLockElement) document.exitPointerLock();
      if (ev.type === 'win' && sfx) sfx.win();
      // la fin cachée : toutes les cassettes et tous les écrits trouvés, un dernier mot
      if (ev.type === 'win' && loreComplete() && hud) setTimeout(() => hud && hud.showLore(null, FINAL_LORE, false, 'THE LAST TAPE'), 1500);
      // (tombé dans un puits : la bande ne s'arrête qu'au bout de la chute)
      if (ev.type === 'gameover' && sfx) {
        if (lastAbyss) setTimeout(() => sfx && sfx.tapeStop(), 3000);
        else sfx.tapeStop();
      }
      // une sortie (vraie ou fausse) efface la reprise : on recommence au Level 0
      if (ev.type === 'win' && NET.role === 'solo') store.set('backrooms_resume', 0);
      // difficulté adaptative : mort vite au Level 0, elle triche moins la prochaine fois ; une sortie l'enhardit
      if (NET.role !== 'guest') nudgeSkill(ev.type === 'win' ? 0.12 : sim.level === 0 ? (sim.time < 180 ? -0.15 : -0.05) : -0.03);
      // Carte du jour : ton meilleur temps de survie, ce jour-là
      let best = null;
      if (dailyLabel) {
        const key = dailyOf().key;
        const rec = store.get('backrooms_daily', {});
        best = Math.max(rec.key === key ? rec.best || 0 : 0, sim.time);
        store.set('backrooms_daily', { key, best });
      }
      if (hud) hud.showEnd(sim, NET.role === 'guest' ? null : () => initGame(), { stats: runStats, from: runFrom, daily: dailyLabel, best, abyss: lastAbyss && ev.type === 'gameover', thirst: lastThirst && ev.type === 'gameover' });
      if (H && H.embedded && NET.role !== 'guest') {
        const won = ev.type === 'win';
        // la vraie fin vaut bien plus qu'une fausse sortie, qui vaut plus que de mourir loin (Level 2 compris)
        const trueEnd = won && (sim.level === PIPES_LEVEL || sim.level === OCEAN_LEVEL || sim.level === HOTEL_LEVEL || sim.level === MALL_LEVEL); // sortir par les Tuyauteries, l'hôtel ou le mall
        const depth = { 0: 0, 1: 1, 2: 2, [PIPES_LEVEL]: 3, [OCEAN_LEVEL]: 3, [HOTEL_LEVEL]: 3, [MALL_LEVEL]: 4 }[sim.level] || 0;
        H.report({
          id: `backrooms-${Date.now()}`,
          mode: dailyLabel ? 'Carte du jour' : 'Survie',
          players: sim.players.map((p) => ({ id: p.id, name: p.name, score: p.found + (won ? (trueEnd ? 40 : 20) : depth * 4), rank: won ? 1 : 2 })),
        });
      }
      break;
  }
}

// Boucle principale d'animation et de simulation
let lastTime = performance.now();
let accumulator = 0;
const trackSeq = new Map(); // hôte : dernière position d'invité entrée dans sa piste d'affichage
const camPrev = { x: 0, z: 0, f: 0, ok: false }; // sa position avant le dernier pas (la caméra interpole jusqu'à la suivante)
const lookIn = { yaw: NaN, pitch: NaN }; // le dernier regard donné à la simulation

// Clavier ou souris utilisés : les touches affichées redeviennent celles du clavier
addEventListener('keydown', () => hud && hud.pad && hud.setPad(false), true);
addEventListener('mousedown', () => hud && hud.pad && hud.setPad(false), true);
addEventListener('mousemove', (e) => hud && hud.pad && Math.abs(e.movementX) + Math.abs(e.movementY) > 6 && hud.setPad(false), true);

// Manette (disposition standard) : A ramasser, X utiliser l'objet, Y lampe, RB (ou croix gauche / droite) changer
// d'objet, croix bas le poser par terre, B siffler, RT maintenu le talkie, LB / LT / stick gauche enfoncé courir, Menu pause ; A relance la
// partie en pause
let padPrev = [];
let padRadio = false; // RT maintenu : le talkie, comme R au clavier
function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = [...pads].find((x) => x && x.connected);
  if (!p) { padPrev = []; padRadio = false; return null; }
  const b = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
  const edge = (i) => b(i) && !padPrev[i];
  let hubMenu = false;
  try { hubMenu = window.parent !== window && !!window.parent.document.querySelector('.amenu, .gload.on'); } catch (e) {}
  const endShown = hud && !hud.$('#endScreen').hidden;
  if (!hubMenu && !endShown) {
    if (paused) {
      if (edge(0) || edge(9)) { if (sfx) sfx.unlock(); setPaused(false); }
    } else if (sim && sim.player.grabT > 0) {
      // agrippé : tous les boutons servent à se débattre
      for (let i = 0; i < p.buttons.length; i++) if (i !== 9 && edge(i)) act.struggle++;
    } else {
      if (edge(11)) padCrouch = !padCrouch;
      if (edge(10)) toggleCam();
      if (edge(12)) act.jump = true;
      if (sim && sim.player.status !== 'alive' && (edge(0) || edge(15))) sim.spectate = (sim.spectate || 0) + 1;
      else if (edge(0)) act.pick = true;
      if (edge(2)) act.use = true;
      if (edge(3)) useSlot(0);
      if (edge(5) || edge(15)) cycleSlot(1);
      if (edge(14)) cycleSlot(-1);
      if (edge(13)) act.drop = true;
      if (edge(1)) act.whistle = true;
      if (edge(9)) setPaused(true);
      // RT : le talkie (maintenir)
      if (edge(7)) {
        askMic(true);
        if (!multi() && hud) hud.toast('The radio only hisses · no one else is out there');
      }
    }
  }
  // on joue à la manette : les touches affichées deviennent ses boutons (le clavier ou la souris les rendent)
  if (hud && !hud.pad && (p.buttons.some((_, i) => b(i)) || p.axes.some((a) => Math.abs(a) > 0.45))) hud.setPad(true);
  padRadio = !hubMenu && !paused && b(7);
  padPrev = p.buttons.map((_, i) => b(i));
  if (hubMenu || paused) return null;
  return { lx: p.axes[0] || 0, ly: p.axes[1] || 0, rx: p.axes[2] || 0, ry: p.axes[3] || 0, run: b(4) || b(6) || b(10) };
}

// (onglet en arrière-plan : shared/bridge.js fait passer requestAnimationFrame par une minuterie, la partie continue)
function loop(currentTime) {
  requestAnimationFrame(loop);
  frame(currentTime);
}

function frame(currentTime) {

  const delta = Math.max(0, Math.min(0.1, (currentTime - lastTime) / 1000));
  lastTime = currentTime;
  accumulator += delta;

  if (!sim) return;
  if (NET.role === 'guest') watchHost();
  // en pause, le monde est figé (seul) ; à plusieurs, il continue sans toi. Le trajet en ascenseur, lui, va
  // toujours jusqu'au bout : sinon une pause pendant la descente laissait l'écran noir pour toujours
  if ((paused || glLost) && !multi() && !(sim.departT > 0)) accumulator = 0;
  // l'image ne revient pas : le navigateur ne rendra plus le contexte, il n'y a plus qu'à recharger
  if (glLost && !glWarned && currentTime - glLost > 8000) {
    glWarned = true;
    if (hud) hud.toast('VIDEO SIGNAL LOST · RELOAD THE PAGE', 600);
  }

  // Lecture des entrées utilisateur (en mode sans souris, les flèches tournent la vue)
  const arrows = !kbMode;
  let mx = 0;
  let my = 0;
  if (keys['KeyW'] || keys['KeyZ'] || (arrows && keys['ArrowUp'])) my += 1;
  if (keys['KeyS'] || (arrows && keys['ArrowDown'])) my -= 1;
  if (keys['KeyA'] || keys['KeyQ'] || (arrows && keys['ArrowLeft'])) mx -= 1;
  if (keys['KeyD'] || (arrows && keys['ArrowRight'])) mx += 1;

  if (touch.move && !paused) {
    const dx = touch.move.x - touch.move.ox;
    const dy = touch.move.y - touch.move.oy;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      const k = Math.min(1, d / 60);
      mx = (dx / d) * k;
      my = (-dy / d) * k;
    }
  }
  // manette : stick gauche pour marcher, stick droit pour regarder
  const gp = readPad();
  if (gp) {
    if (Math.hypot(gp.lx, gp.ly) > 0.15) { mx = gp.lx; my = -gp.ly; }
  }
  const run = !!keys['ShiftLeft'] || !!keys['ShiftRight'] || touch.run || !!(gp && gp.run);
  // courir relève (on ne court pas accroupi)
  if (crouchOn && run && (mx || my)) crouchOn = false;
  if (camOn && (sim.player.status !== 'alive' || sim.player.desk)) camOn = false;
  // au poste de garde : gauche / droite (clavier, flèches, stick, doigt) passent à la caméra voisine, un appui à la fois
  if (sim.player.desk && !paused) {
    const side = mx || (keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0);
    const dir = side > 0.6 ? 1 : side < -0.6 ? -1 : 0;
    if (dir && dir !== deskEdge) switchCam(deskCam + dir);
    deskEdge = dir;
  } else deskEdge = 0;
  const crouch = crouchOn || touch.crouch || padCrouch;

  // Sensibilité de rotation de la souris (réglage), axe vertical inversé au choix
  // (au caméscope zoomé, plus lente d'autant : camAimK)
  const aimK = camAimK();
  const sens = 0.0022 * OPTS.sens * aimK;
  const inv = OPTS.invertY ? -1 : 1;
  let newYaw = sim.player.yaw - mouseDx * sens;
  let newPitch = Math.max(-1.3, Math.min(1.3, sim.player.pitch - mouseDy * sens * inv));
  if (kbMode && !paused) {
    newYaw -= ((keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0)) * TURN * delta * OPTS.sens * aimK;
    newPitch = Math.max(-1.3, Math.min(1.3, newPitch + ((keys['ArrowUp'] ? 1 : 0) - (keys['ArrowDown'] ? 1 : 0)) * TILT * delta * inv * aimK));
  }
  if (gp && !paused) {
    const k = (v) => (Math.abs(v) < 0.12 ? 0 : Math.sign(v) * v * v);
    newYaw -= k(gp.rx) * TURN * 1.3 * delta * OPTS.sens * aimK;
    newPitch = Math.max(-1.3, Math.min(1.3, newPitch - k(gp.ry) * TILT * delta * inv * aimK));
  }
  mouseDx = 0;
  mouseDy = 0;

  // Simulation à pas fixe 60 Hz
  while (accumulator >= DT) {
    const oldX = sim.player.x;
    const oldZ = sim.player.z;
    camPrev.x = oldX;
    camPrev.z = oldZ;
    camPrev.f = sim.player.floor || 0;
    camPrev.ok = true;

    const live = !paused && !ride; // (pendant la descente en toboggan, on ne se dirige pas)
    const input = {
      mx: live ? mx : 0,
      my: live ? my : 0,
      yaw: newYaw,
      pitch: newPitch,
      run: live && run,
      crouch: live && crouch,
      code: codeRequested || undefined,
      jump: live && act.jump,
      cam: camOn && sim.player.status === 'alive',
      struggle: act.struggle,
      qte: act.qte,
      toggleFlashlight: toggleFlashlightRequested,
      use: useRequested,
      sel: selRequested || undefined,
      useSel: act.use,
      drop: live && act.drop && sim.player.status === 'alive',
      pick: act.pick,
      whistle: act.whistle,
      view: sim.player.status !== 'alive' ? sim.viewPlayer(sim.spectate || 0).id : undefined,
      voice: voice ? voice.raw || 0 : 0, // la voix au micro compte dans le bruit qu'on fait (même seul)
      radio: !!voice && voice.mode === 2,
      camSel: sim.player.desk ? deskCam : undefined,
    };
    // spectateur : un signe aux vivants (E ou T), puis il faut attendre
    if (sim.player.status !== 'alive' && (act.use || act.whistle)) {
      if (performance.now() < hauntAt) {
        input.useSel = false;
        input.whistle = false;
        act.use = act.whistle = false;
      } else if (sim.state === 'playing' && sim.hasMonster && !sim.goats && sim.players.some((p) => p.status === 'alive')) {
        hauntAt = performance.now() + 12000;
        runStats.haunts++;
      }
    }
    if (NET.role === 'guest') {
      // l'invité se déplace chez lui ; lampe et objets partent tout de suite à l'hôte
      // l'invité tient son équilibre chez lui ; s'il le perd, l'hôte le fait tomber
      const fell = sim.predict(input);
      if (fell) send('host', { t: 'a', k: 'b', side: fell, run: NET.run });
      // brûlé par un jet de vapeur chez lui : l'hôte fait crier (et prévient l'entité)
      if (sim.burned) {
        sim.burned = false;
        send('host', { t: 'a', k: 'h', run: NET.run });
      }
      const sel = sim.player.sel;
      if (toggleFlashlightRequested) send('host', { t: 'a', k: 'f', s: sel, run: NET.run });
      if (codeRequested) send('host', { t: 'a', k: 'c', v: codeRequested, s: sel, run: NET.run });
      for (const [k, on] of [['e', act.use], ['d', input.drop], ['p', act.pick], ['t', act.whistle], ['j', input.jump]]) if (on) send('host', { t: 'a', k, s: sel, run: NET.run });
      if (act.struggle) send('host', { t: 'a', k: 'g', n: act.struggle, run: NET.run });
      if (act.qte !== undefined) send('host', { t: 'a', k: 'q', n: act.qte + 1, run: NET.run }); // (n de 1 à 4 : l'hôte borne n à partir de 1)
      if (NET.tick % 3 === 0) {
        const P = sim.player;
        send('host', { t: 'i', run: NET.run, n: NET.tick, s: P.sel, mx: input.mx, my: input.my, r: input.run ? 1 : 0, c: input.crouch ? 1 : 0, cm: input.cam ? 1 : 0, yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), x: +P.x.toFixed(2), z: +P.z.toFixed(2), tl: +P.tilt.toFixed(2), v: P.status !== 'alive' ? sim.viewPlayer(sim.spectate || 0).id : undefined, vo: input.voice ? +input.voice.toFixed(2) : undefined, ra: input.radio ? 1 : undefined, cs: P.desk ? deskCam : undefined }, true);
      }
    } else {
      sim.step(input, NET.role === 'host' ? guestInputs() : null);
      // hôte : chaque position annoncée par un invité (et acceptée) entre dans sa piste d'affichage, à l'heure de
      // l'invité : son avatar est interpolé à l'écran au lieu d'avancer par sauts de 50 ms
      if (NET.role === 'host') {
        const now = performance.now() / 1000;
        for (const Q of sim.players) {
          if (Q === sim.player || !Number.isFinite(Q.posSeq) || trackSeq.get(Q.id) === Q.posSeq) continue;
          trackSeq.set(Q.id, Q.posSeq);
          sim.netPush(Q.id, Q.posSeq * DT, now, Q.x, Q.z, Q.yaw, Q.floor || 0, Q.status === 'alive');
        }
      }
    }
    NET.tick++;
    lookIn.yaw = newYaw;
    lookIn.pitch = newPitch;
    toggleFlashlightRequested = false;
    useRequested = null;
    selRequested = 0;
    if (act.struggle && sfx) sfx.struggle();
    act.use = act.pick = act.drop = act.whistle = act.jump = false;
    codeRequested = null;
    act.struggle = 0;
    act.qte = undefined;

    // Les pas : le bruit part au moment où le pied se pose (view/camlife.js)
    if (sim.state === 'playing') {
      const moved = Math.hypot(sim.player.x - oldX, sim.player.z - oldZ);
      // un saut : pas de pas en l'air, un choc sourd à la réception
      const up = (sim.player.jy || 0) > 0;
      if (airborne && !up && sfx) {
        sfx.step(stepKind(sim.player));
        setTimeout(() => sfx && sfx.step(stepKind(sim.player)), 45);
        stride.land();
      }
      airborne = up;
      if (stride.add(up || moved > 1 ? 0 : moved, sim.player.running)) { // (plus d'un mètre en un pas : un saut de position)
        if (sfx) sfx.step(stepKind(sim.player));
        // l'écho : un pas derrière toi, une fraction de seconde après le tien (il s'arrête quand tu t'arrêtes)
        if (sfx && echoT > 0) {
          const P = sim.player;
          const d = 9 + Math.random() * 3;
          const pos = { x: P.x + Math.sin(P.yaw) * d, z: P.z + Math.cos(P.yaw) * d };
          setTimeout(() => sfx && sfx.step(stepKind(P), pos, 0.55), 180 + Math.random() * 60);
        }
      }
    }

    // Gestion des événements de la simulation (l'hôte les fait suivre aux invités)
    const me = sim.localId;
    for (const ev of sim.drainEvents()) {
      if (NET.role === 'host') NET.events.push(ev);
      handleEvent(ev, me);
    }
    if (NET.role === 'host' && NET.tick % 60 === 0) prunePlayers();
    if (NET.role === 'host' && NET.tick % 3 === 0 && H.players.length > 1) {
      // d'abord l'état, ensuite les événements : un événement ne précède jamais ce qu'il annonce
      send('all', { t: 's', run: NET.run, s: sim.snapshot() }, true);
      if (NET.events.length) {
        send('all', { t: 'e', run: NET.run, e: NET.events });
        NET.events = [];
      }
    }

    accumulator -= DT;
  }
  // invité : les autres joueurs et l'entité à leur position interpolée, pour cette image
  if (NET.role === 'guest') sim.interpolate(performance.now() / 1000);
  // une image sans pas de simulation (écran à plus de 60 images par seconde) : le regard suit quand même la souris
  // (avant, ce mouvement-là était perdu), sauf si le jeu tient le regard (prise, casier)
  const Pl = sim.player;
  if (Pl.yaw === lookIn.yaw && Pl.pitch === lookIn.pitch) {
    Pl.yaw = lookIn.yaw = newYaw;
    Pl.pitch = lookIn.pitch = newPitch;
  }

  // Mise à jour du son continu de l'entité ; quand elle te traque : ses cris et, par-dessus, ses pas lourds, de plus en
  // plus forts et rapprochés ; tout près : le son de la mort ; le reste du temps, des ambiances au hasard
  if (sfx && sim.hasMonster && sim.state === 'playing') {
    const M = sim.monster;
    const V0 = sim.viewPlayer(sim.spectate || 0);
    const chasing = !paused && (M.mode === 'chase' || M.mode === 'grab') && M.danger > 0.05;
    // un mur (ou un plancher) entre elle et nous : on l'entend étouffée
    const floors = (M.floor || 0) !== (V0.floor || 0);
    const occl = floors || !hasLineOfSight(sim.fm(M.floor || 0), V0.x, V0.z, M.x, M.z);
    // entendue comme un joueur : plus elle doit contourner de murs pour arriver jusqu'à nous, plus elle est étouffée ;
    // l'écho suit l'espace autour d'elle et de nous (quelques fois par seconde : un parcours de la carte)
    entEar.t -= delta;
    if (entEar.t <= 0) {
      entEar.t = 0.25;
      const fm = sim.fm(V0.floor || 0);
      entEar.occ = floors ? 1 : occl ? Math.max(0.35, detourOf(fm, V0.x, V0.z, M.x, M.z)) : 0;
      // à travers une cloison fine (12 cm de plâtre) ou des piliers, on l'entend mieux qu'à travers un mur plein
      if (entEar.occ > 0.6 && !floors && fm && fm.grid) {
        const thick = cellsOnSeg(V0.x, V0.z, M.x, M.z, (gx, gz) => {
          const v = gx < 0 || gz < 0 || gx >= fm.W || gz >= fm.H ? T.WALL : fm.grid[gz * fm.W + gx];
          return v === T.WALL || v === T.EXIT || v === T.SHELF || v === T.MACHINE;
        });
        if (!thick) entEar.occ = 0.6;
      }
      entEar.space = (spaceAt(fm, V0.x, V0.z) + spaceAt(sim.fm(M.floor || 0), M.x, M.z)) / 2;
    }
    entEar.spaceS += (entEar.space - entEar.spaceS) * Math.min(1, delta * 2);
    sfx.entUpdate(M, entEar.occ, floors, entEar.spaceS);
    entChase = chasing && !M.away && !sim.goats ? { danger: M.danger, occl } : null;
    // Level 2 : pas de bourdonnement d'entité, les sabots du troupeau
    sfx.updateMonsterSound(sim.goats || M.away ? 0 : M.danger, M, sim.level === 1 || sim.level === 2, occl); // Poolrooms : la voix de l'entité du Level 1
    sfx.updateChase(chasing, M.danger, M, occl);
    // Level 1 et Poolrooms : elle rôde à portée sans nous chasser encore ; de temps en temps, un cri au loin (plus
    // souvent quand elle se rapproche). Pas sous l'apparence d'un joueur (l'imposteur se tait), ni dans le prélude
    if ((sim.level === 1 || sim.level === 2) && !chasing && !M.away && M.mimic == null && !sim.goats && !paused && !monstersVip) {
      const dM = (M.floor || 0) === (V0.floor || 0) ? Math.hypot(M.x - V0.x, M.z - V0.z) : 99;
      stalkCryT -= delta;
      if (dM > 30 || dM < 6) stalkCryT = Math.max(stalkCryT, 3);
      else if (stalkCryT <= 0) {
        sfx.stalkCry({ x: M.x, z: M.z }, 1 - dM / 32);
        stalkCryT = 8 + (dM / 30) * 10 + Math.random() * 5;
      }
    }
    // Level 1, mode VIP : la voix qui appelle se fait entendre quand l'entité est proche (de temps en temps) et pendant
    // la poursuite (plus souvent)
    if (sim.level === 1 && monstersVip && !M.away && !paused) {
      callT -= delta;
      if (callT <= 0 && (chasing || M.danger > 0.35)) {
        sfx.level1Voice();
        callT = chasing ? 7 + Math.random() * 6 : 18 + Math.random() * 20;
      } else if (callT <= 0) callT = 2;
    }
    // la musique de tension suit le directeur (la peur de l'équipe) et ce que fait l'entité
    const D = sim.director;
    const me0 = sim.player;
    const charging = sim.goats ? sim.goats.some((g) => g.mode === 'charge' || g.mode === 'windup') : false;
    const mode = D && D.phase === 'relax' ? 'relief' : chasing || charging ? 'chase' : M.mode === 'search' ? 'search' : M.mode === 'stalk' || M.mode === 'watch' || M.mode === 'ambush' ? 'stalk' : 'calm';
    // ce qu'on perçoit d'elle : derrière des murs (un long détour), sa présence ne se devine plus. La musique et le cœur
    // suivent ce qu'on entend, pas sa distance à vol d'oiseau (ils trahissaient où elle était, à travers les murs)
    const heard = chasing || me0.grabT > 0 ? M.danger : M.danger * (1 - 0.7 * entEar.occ);
    sfx.setTension(paused ? 0 : Math.max(heard, D ? D.stress : 0), mode);
    if (sim.goats) sfx.setChase(charging && !paused);
    // le cœur : la peur, la prise, et l'entité qui passe devant le casier
    const me = me0;
    const near = me.status === 'alive' ? Math.max(heard, me.grabT > 0 ? 1 : 0) : 0;
    const bpm = paused || near < 0.4 ? 0 : Math.round((70 + near * 75 + (me.hidden >= 0 ? 15 : 0)) / 5) * 5;
    if (bpm !== heartShown) {
      heartShown = bpm;
      sfx.heartbeat(bpm);
    }
    if (sim.goats) {
      const L = sim.viewPlayer(sim.spectate || 0);
      sim.goats.forEach((g, i) => {
        const every = { charge: 0.12, flee: 0.17, stalk: 0.3 }[g.mode];
        const d = Math.hypot(g.x - L.x, g.z - L.z);
        if (!every || d > 28 || paused) return;
        goatHoofT[i] = (goatHoofT[i] || 0) - delta;
        if (goatHoofT[i] > 0) return;
        // le galop : trois coups rapprochés, puis un temps
        goatHoofN[i] = ((goatHoofN[i] || 0) + 1) % 4;
        goatHoofT[i] = g.mode === 'charge' && goatHoofN[i] === 0 ? every * 2 : every;
        if (g.mode !== 'charge' || goatHoofN[i] !== 0) sfx.goatHoof({ x: g.x, z: g.z }, g.mode === 'charge' ? 1 : 0.5, !hasLineOfSight(sim.map, L.x, L.z, g.x, g.z));
      });
      // la cloche du bouc : on l'entend de loin, plus vite quand il trotte ou charge
      const A = sim.goats.find((g) => g.alpha);
      if (A && !paused) {
        goatBellT -= delta;
        if (goatBellT <= 0 && Math.hypot(A.x - L.x, A.z - L.z) < 48) {
          const gap = { charge: 0.18, flee: 0.28, stalk: 0.55, roam: 1.1, stun: 0.12 }[A.mode] || 2.4;
          goatBellT = gap * (0.8 + Math.random() * 0.5);
          sfx.goatBell({ x: A.x, z: A.z }, A.mode === 'charge' ? 1.3 : 1);
        }
      }
    } else if (chasing && !(scene && scene.hasBeast)) {
      // pas d'entité animée (mode VIP du Level 1) : ses pas à la minuterie
      monsterStepT -= delta;
      if (monsterStepT <= 0) {
        monsterStepT = 0.5 - Math.min(1, M.danger) * 0.18;
        sfx.monsterStep(M.danger, M, occl);
      }
    }
    if (M.danger > 0.85 && !deathNear) {
      deathNear = true;
      sfx.death();
    } else if (M.danger < 0.5) deathNear = false;
    if (M.danger < 0.25 && sim.player.status === 'alive') sfx.stopDeath(); // échappé : la mort s'éloigne
    sfx.ambience(delta, !paused && !chasing && M.danger < 0.4);
    sfx.drips(paused ? 0 : delta);
    if (sim.level === 2) {
      poolLap(paused ? 0 : delta);
      if (!paused) poolNotes();
    }
  } else if (sfx) {
    sfx.updateMonsterSound(0, 0); // partie finie : l'entité se tait
    sfx.updateChase(false, 0, null);
    entChase = null;
    sfx.setTension(0, 'calm');
    if (heartShown) {
      heartShown = 0;
      sfx.heartbeat(0);
    }
    sfx.ambience(delta, !paused && sim.state === 'playing');
  }
  if (sfx && sim.state !== 'playing' && valveSound) {
    sfx.valveTurn(-1);
    valveSound = false;
  }
  if (sfx && sim.state === 'playing') {
    // la vanne qu'on tourne grince de plus en plus
    const me = sim.player;
    const v = sim.level === PIPES_LEVEL && me.status === 'alive' ? (sim.map.valves || []).find((x) => !x.closed && x.turn > 0 && Math.hypot(x.sx - me.x, x.sz - me.z) < 1.6) : null;
    if (v) {
      sfx.valveTurn(v.turn, { x: v.x, z: v.z });
      valveSound = true;
    } else if (valveSound) {
      sfx.valveTurn(-1);
      valveSound = false;
    }
    if (!!me.crouch !== crouchShown) {
      crouchShown = !!me.crouch;
      sfx.crouch(crouchShown);
    }
  }

  // la bande : l'appel le plus serré, l'air des recoins calmes
  if (sim.hasMonster && !sim.goats && sim.state === 'playing') {
    const P = sim.player;
    const M = sim.monster;
    if (P.status === 'alive' && !(P.grabT > 0) && M.mode === 'chase' && (M.floor || 0) === (P.floor || 0)) runStats.closest = Math.min(runStats.closest, Math.hypot(M.x - P.x, M.z - P.z));
  }
  echoT = Math.max(0, echoT - delta);
  if (hud) hud.hauntWait = Math.max(0, (hauntAt - performance.now()) / 1000);
  if (sfx && sim.level === 0) {
    const V = sim.viewPlayer(sim.spectate || 0);
    let calm = 0;
    let wear = 0;
    let radio = null;
    for (const n of sim.fm(V.floor || 0).calm || []) {
      const v = Math.max(0, 1 - Math.hypot(n.x - V.x, n.z - V.z) / 14) * (n.wear >= 1 ? 0.3 : 1);
      if (v > calm) {
        calm = v;
        wear = n.wear || 0;
        // la radio, par terre au pied du lampadaire (voir la scène)
        radio = { x: n.x + n.dx * 0.75 - n.dz * 0.3, z: n.z + n.dz * 0.75 + n.dx * 0.3 };
      }
    }
    // à la fin du Level 0 (le courant lâche, puis la phase rouge), la radio se tait
    sfx.setCalm(paused || sim.state !== 'playing' || sim.open ? 0 : calm, wear, radio);
  } else if (sfx && sfx.calm) sfx.setCalm(0);

  // la descente en toboggan démarre une fois glissé dans la bouche
  if (ride && rideDelay > 0 && (rideDelay -= delta) <= 0) ride.start();

  // Rendu graphique et HUD
  if (scene) {
    if (!document.hidden) {
      // entre deux pas de simulation (60 par seconde), la caméra prend la position intermédiaire : le déplacement est
      // fluide quelle que soit la fréquence de l'écran (un vrai saut, lui, reste net)
      const a = Math.min(1, accumulator / DT);
      const Pl = sim.player;
      const cx = Pl.x;
      const cz = Pl.z;
      const lerp = camPrev.ok && Pl.status === 'alive' && (Pl.floor || 0) === camPrev.f && Math.hypot(cx - camPrev.x, cz - camPrev.z) < 1;
      if (lerp) {
        Pl.x = camPrev.x + (cx - camPrev.x) * a;
        Pl.z = camPrev.z + (cz - camPrev.z) * a;
      }
      try {
        // la descente en toboggan prend l'image (le moteur est le même) ; sinon, la scène du niveau
        if (ride && ride.active) ride.render(delta, currentTime / 1000, sim.departT > 0 ? sim.departT : null);
        else {
          scene.setGait(stride.at(a), Math.min(1, runT / 30));
          scene.render(sim, currentTime / 1000); // en arrière-plan : la partie tourne, sans image
        }
      } finally {
        if (lerp) {
          Pl.x = cx;
          Pl.z = cz;
        }
      }
    }
    if (sfx) {
      sfx.setHum(scene.lightHere); // le grésillement des néons autour de soi
      sfx.tube(paused || (ride && ride.active) ? null : scene.tube); // et le tube abîmé d'à côté, avec l'éclat qu'on lui voit
    }
    // le clavier de la porte de secours montre ce qu'on tape (view/hotelExit.js)
    if (hud && sim.level === HOTEL_LEVEL) {
      hotelUi.code = hud.keypadOpen ? hud.keypadCode : null;
      hotelUi.wrongAt = hud.keypadWrongAt || 0;
    }
    if (sfx) {
      // l'oreille suit la caméra (le joueur, ou celui qu'on regarde) ; l'écho change avec le niveau
      const V = sim.viewPlayer(sim.spectate || 0);
      sfx.setListener(V.x, V.z, V.yaw);
      sfx.setRoom(sim.level);
      sfx.setLevels();
      if ((roomEar.t -= delta) <= 0) {
        roomEar.t = 0.25;
        roomEar.space = spaceAt(sim.fm(V.floor || 0), V.x, V.z);
        sfx.setSpace(roomEar.space, sim.level === HOTEL_LEVEL && stepKind(V) === 'marble');
      }
      // Level 17 : les roulettes de la poupée, le projecteur et la bande-son du film, l'écho de la salle où l'on est
      // (installé dès que le son existe : la descente de l'escalier de secours s'en sert depuis le Level 5)
      mallAudio().update(sim.level === MALL_LEVEL ? sim : null, V, delta, { occ: entEar.occ, paused });
      // Tuyauteries : les machines qui tournent autour de toi (brûleurs, pompes, armoires électriques)
      // (Level 7 : le moteur du radeau, qui tourne quand on tient la barre)
      sfx.machines(sim.level === PIPES_LEVEL ? pipeMachines(V) : sim.raft ? [{ key: 'raft', kind: 'outboard', x: sim.raft.x, z: sim.raft.z, on: !!sim.raft.motor, occ: false }] : NO_MACHINES);
      // le final du Level 0 : toutes les cassettes trouvées, une alarme au loin jusqu'à l'ascenseur
      sfx.finale(sim.level === 0 && !!sim.open && sim.state === 'playing' && (!scene || scene.redOn));
      // les pas des autres joueurs, là où ils marchent (plus rapprochés quand ils courent)
      for (const O of sim.players) {
        if (O === V || O.status !== 'alive' || !O.moving || paused) {
          otherStepT.delete(O.id);
          continue;
        }
        const left = (otherStepT.get(O.id) ?? Math.random() * 0.3) - delta;
        if (left <= 0) sfx.step(stepKind(O), { x: O.x, z: O.z, muffled: (O.floor || 0) !== (V.floor || 0) }, O.running ? 1 : 0.7);
        otherStepT.set(O.id, left <= 0 ? (O.running ? 0.32 : 0.5) : left);
      }
      // l'imposteur, lui, marche sans un bruit : un indice pour qui tend l'oreille (ni ses pas lourds, ni ceux d'un joueur)
    }
    if (sfx) {
      // le souffle : sprint, puis halètement le temps de récupérer, et la peur quand l'entité est là
      const P = sim.player;
      // la course est sans fin, mais le souffle s'emballe à la longue ; à l'arrêt, on récupère peu à peu
      runT = P.running && P.moving ? Math.min(40, runT + delta) : Math.max(0, runT - delta * 2);
      const tired = Math.min(1, runT / 30);
      // discret : on l'entend surtout en courant ; à l'arrêt, juste un reste de halètement après une longue course ;
      // assoiffé, la respiration se fait sèche
      const run = P.running && P.moving ? 0.3 + tired * 0.4 : 0;
      const pant = tired > 0.4 ? ((tired - 0.4) / 0.6) * 0.3 : (P.water ?? 100) < 15 ? 0.12 : 0;
      const fear = sim.hasMonster && sim.monster.danger > 0.6 ? (sim.monster.danger - 0.6) * 0.3 : 0;
      const grab = P.grabT > 0 ? 1 : 0;
      sfx.setBreath(P.status === 'alive' && sim.state === 'playing' && !paused && !P.holding ? Math.max(run, pant, fear, grab) : 0);
      oldTimerTick();
    }
  }
  if (voice) {
    // V : parler autour de soi ; R : dans le talkie (à plusieurs) ; micro ouvert : la voix passe sans touche
    const me = sim.player;
    // la voix part toute seule dès qu'on parle (proximité) ; le talkie, seulement en maintenant R
    const want = OPTS.mic !== 'off' && (keys['KeyR'] || padRadio) && multi() ? 2 : 0;
    // le talkie grésille tout seul de temps en temps (plus souvent quand elle rôde) ; en coupure, il est mort
    const radioOk = !sim.radioDead;
    voice.update(sim, sim.viewPlayer(sim.spectate || 0), delta, want, OPTS.mic !== 'off' && !paused, me.status === 'alive', { ok: radioOk, danger: me.danger || 0, live: !paused && sim.state === 'playing' && !sim.prelude });
    if (NET.role !== 'guest') sim.voiceBank = voice.bank(); // (l'entité imite de préférence quelqu'un dont on a des phrases)
    cloneStep(delta);
    if (hud) hud.voice(voice, sim, multi(), !!(keys['KeyR'] || padRadio) && !radioOk && multi());
  }
  l1HintStep(delta);
  belowStep();
  if (hud) {
    hud.update(sim, sim.time, delta);
    if (scene && scene.cam) hud.camera(scene.cam, sim, delta);
  }
  // « tout au caméscope » : selon le réglage et le niveau où l'on est (il change en cours de partie)
  if (tapeOn() !== tapeShown) {
    tapeShown = tapeOn();
    setSceneOptions({ tape: tapeShown });
  }
}

// ?debug : accès à la partie depuis la console (tests)
if (/[?&]debug(&|=|$)/.test(location.search)) {
  window.__br = { get voice() { return voice; }, get cloner() { return cloner; }, get sim() { return sim; }, get scene() { return scene; }, get sfx() { return sfx; }, get hud() { return hud; }, keys, act, OPTS, setOpt, frame: (t) => frame(t) };
  // le diagnostic de l'image : F9 l'ouvre (view/gfxdebug.js)
  import('./view/gfxdebug.js').then(({ createGfxDebug }) => {
    const g = (window.__br.gfx = createGfxDebug(() => scene, () => sim, () => OPTS.quality));
    addEventListener('keydown', (e) => { if (g.key(e.code)) e.preventDefault(); });
  });
  // la vie du lieu, système par système : F8 (view/lifedebug.js) ; ouverte, elle prend les chiffres au jeu
  import('./view/lifedebug.js').then(({ createLifeDebug }) => {
    const g = (window.__br.life = createLifeDebug(() => {
      const L = (scene && scene.lifeNow) || {};
      const n = (v, d = 1) => (v || 0).toFixed(d);
      const T = scene && scene.tube;
      return {
        bob: `pas ${n(stride.at())}, tête ${n(L.y * 100)} cm`,
        sway: `retard ${n(L.lagYaw * 57.3)}° ; ${n(L.lagPitch * 57.3)}°`,
        breath: `essoufflement ${Math.round(Math.min(1, runT / 30) * 100)} %`,
        kick: `+${n(L.fov)}°`,
        neons: T ? `éclat ${Math.round(T.k * 100)} % à ${n(T.d)} m${T.weak ? ' (fatigué)' : ' (mourant)'}` : 'aucun tube abîmé à portée',
        echo: `espace ${n(roomEar.space, 2)}, grande salle ${Math.round((sfx && sfx.roomPart || 0) * 100)} %`,
        steps: `sol : ${stepKind(sim && sim.player) || 'moquette'}`,
      };
    }));
    addEventListener('keydown', (e) => { if (g.key(e.code)) e.preventDefault(), e.stopImmediatePropagation(); }, true);
  });
}

// Réglages (bouton ⚙ commun aux jeux) : son, et choix Souris / Sans souris
const btnSet = document.getElementById('btnSet');
if (window.DDVolume && btnSet) {
  btnSet.innerHTML = window.DDVolume.ICON || '⚙️';
  btnSet.addEventListener('click', () => {
    // ouvrir les réglages met la partie en pause et rend la souris
    if (document.pointerLockElement) document.exitPointerLock();
    if (!paused) setPaused(true);
  });
  window.DDVolume.panel(btnSet, {
    accent: '#ffcf3a',
    kinds: ['fx'],
    test: () => sfx && sfx.bottle(),
    tabs: true,
    sections: [
      { title: 'Jeu', items: [
        { label: 'Commandes', get: () => (kbMode ? 'kb' : 'mouse'), set: (v) => setKbMode(v === 'kb'), options: [['mouse', 'Souris'], ['kb', 'Sans souris']] },
        { label: 'Sensibilité', get: () => OPTS.sens, set: (v) => setOpt('sens', +v), range: [0.3, 3, 0.1], format: (v) => `${(+v).toFixed(1)}×` },
        { label: 'Axe vertical', get: () => OPTS.invertY, set: (v) => setOpt('invertY', v), options: [[false, 'Normal'], [true, 'Inversé']] },
        { label: 'Clavier', get: () => OPTS.layout, set: (v) => setOpt('layout', v), options: [['auto', 'Auto'], ['azerty', 'ZQSD'], ['qwerty', 'WASD']] },
      ] },
      { title: 'Image', items: [
        { label: 'Tout au caméscope', get: () => OPTS.tape, set: (v) => setOpt('tape', v), options: [['auto', 'Level 17'], ['on', 'Partout'], ['off', 'Non']] },
        { label: 'Champ de vision', get: () => OPTS.fov, set: (v) => setOpt('fov', +v), range: [60, 100, 2], format: (v) => `${v}°` },
        { label: 'Luminosité', get: () => OPTS.bright, set: (v) => setOpt('bright', +v), range: [0.6, 1.6, 0.05], format: (v) => `${Math.round(v * 100)} %` },
      ], hint: 'Luminosité : réglez-la pour que le carré de gauche soit à peine visible. « Tout au caméscope » : toute la partie est filmée (image 4:3, champ plus serré), l\'interface s\'efface quand rien ne change ; V sort le viseur (zoom, mode nuit).' },
      { title: 'Graphismes', items: [
        { label: 'Qualité', get: () => OPTS.quality, set: (v) => { if (v === 'custom') OPTS.gfx = gfxLevels(); setOpt('quality', v); }, options: [['auto', 'Auto'], ['low', 'Basse'], ['medium', 'Moyenne'], ['high', 'Haute'], ['ultra', 'Ultra'], ['custom', 'Perso']] },
        gfxItem('lines', 'Définition', [['auto', 'Auto'], [480, '480'], [600, '600'], [720, '720'], [1080, '1080'], [2880, 'Écran']]),
        gfxItem('tex', 'Textures', ['Basses', 'Moyennes', 'Hautes', 'Ultra']),
        gfxItem('relief', 'Relief des matières', ['Non', 'Léger', 'Normal', 'Profond']),
        gfxItem('shadow', 'Ombres portées', ['Non', 'Basses', 'Hautes', 'Ultra']),
        gfxItem('ao', 'Ombres des recoins', ['Non', 'Basses', 'Hautes', 'Ultra']),
        gfxItem('mirror', 'Reflets', ['Non', 'Eau seule', 'Hauts', 'Ultra']),
        gfxItem('haze', 'Brume et faisceaux', ['Non', 'Légère', 'Normale', 'Dense']),
        gfxItem('motes', 'Poussière dans l\'air', ['Non', 'Peu', 'Normale', 'Dense']),
        gfxItem('halo', 'Halo des lampes', ['Non', 'Léger', 'Normal', 'Fort']),
        gfxItem('grain', 'Grain de l\'image', ['Non', 'Normal', 'Fort', 'Très fort']),
      ], hint: '« Auto » part de Haute et allège l\'image si l\'ordinateur peine. Toucher une ligne passe en « Perso » : vos choix restent, seule la définition « Auto » s\'adapte encore. Si l\'image saccade, baissez d\'abord la définition, puis les ombres portées et les reflets. Ombres portées : quelques secondes pour apparaître ou disparaître en pleine partie.' },
      { title: 'Mouvement', items: [
        { label: 'Caméra à l\'épaule', get: () => OPTS.motion, set: (v) => setOpt('motion', +v), range: [0, 1, 0.1], format: (v) => (+v === 0 ? 'stable' : `${Math.round(v * 100)} %`) },
        lifeItem('bob', 'Balancement des pas'),
        lifeItem('sway', 'Inertie des bras'),
        lifeItem('breath', 'Respiration'),
        lifeItem('kick', 'Élan en course'),
        { label: 'Flou de course', get: () => OPTS.blur, set: (v) => setOpt('blur', +v), range: [0, 1, 0.1], format: (v) => (+v === 0 ? 'coupé' : `${Math.round(v * 100)} %`) },
      ], hint: '« Caméra à l\'épaule » dose tout le reste : à 0, la caméra est stable. Mal au cœur ? Baissez d\'abord le balancement des pas, puis l\'élan (le champ qui s\'ouvre quand on court).' },
      { title: 'Ambiance', items: [
        lifeItem('neons', 'Néons fatigués'),
        lifeItem('low', 'Vapeur au sol'),
        lifeItem('tubes', 'Grésillement des néons'),
        lifeItem('amb', 'Bruits du lieu'),
        lifeItem('echo', 'Écho des salles'),
        lifeItem('steps', 'Vos pas'),
      ], hint: 'Les quatre derniers règlent le son, sous le volume général. L\'entité et les autres joueurs gardent toujours leur volume : on doit pouvoir les entendre venir.' },
      { title: 'Voix', items: [
        { label: 'Micro', get: () => OPTS.mic, set: (v) => { setOpt('mic', v); if (v !== 'off' && started) askMic(true); }, options: [['on', 'Activé'], ['off', 'Coupé']] },
        { label: 'Volume des voix', get: () => OPTS.voiceVol, set: (v) => setOpt('voiceVol', +v), range: [0, 2, 0.1], format: (v) => `${Math.round(v * 100)} %` },
        { label: 'Voix clonée par l\'entité (IA)', get: () => OPTS.clone, set: (v) => { setOpt('clone', v); setOpt('cloneAsked', true); if (voice) voice.setClone(v === 'on'); }, options: [['off', 'Refusée'], ['on', 'Autorisée']] },
      ], hint: "Voix clonée : au Level 1, l'entité peut dire des phrases que vous n'avez jamais dites, avec votre voix, fabriquée par une IA à partir de ce que vous dites en partie. Seulement entre joueurs qui l'ont tous autorisé. Votre voix n'est envoyée à aucun serveur : tout se calcule dans les navigateurs des joueurs, qui reçoivent aussi le texte de vos phrases, et rien n'est gardé après la partie. Premier chargement : environ 250 Mo. Votre voix porte toute seule jusqu'aux joueurs proches (on vous entend à travers les murs, mal). R maintenu : parler dans le talkie, à toute l'équipe. Attention : l'entité entend aussi, et plus vous parlez, plus elle devient agressive. Le talkie grésille aussi chez ceux qui le reçoivent." },
      { title: 'Accessibilité', items: [
        { label: 'Réduire les flashs', get: () => OPTS.reduceFlashes, set: (v) => setOpt('reduceFlashes', v), options: [[false, 'Non'], [true, 'Oui']] },
        { label: 'Sous-titres', get: () => OPTS.subs, set: (v) => setOpt('subs', v), options: [[false, 'Non'], [true, 'Oui']] },
      ], hint: 'Le jeu contient des lumières qui clignotent, des sons forts et des images brouillées. « Réduire les flashs » adoucit les éclairs et les parasites ; « Caméra à l\'épaule » à 0 rend la caméra stable et coupe le flou de course.' },
      { title: 'Commandes', items: [{ keys: [
        ['Se déplacer', '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches'],
        ['Regarder', 'souris'],
        ['Courir', '<kbd>Maj</kbd>'],
        ['S\'accroupir (lent, silencieux)', '<kbd>C</kbd>'],
        ['Se cacher dans un casier · en sortir', '<kbd>F</kbd>'],
        ['Retenir son souffle (dans un casier)', '<kbd>Maj</kbd>'],
        ['Se débattre (agrippé)', 'toutes les touches'],
        ['Lampe torche (case 1)', '<kbd>1</kbd>'],
        ['Choisir une case · utiliser', '<kbd>2</kbd> <kbd>3</kbd> · <kbd>E</kbd>'],
        ['Ramasser (échange si plein)', '<kbd>F</kbd>'],
        ['Siffler (attention à l\'entité)', '<kbd>T</kbd>'],
        ['Parler aux joueurs proches', 'micro ouvert'],
        ['Talkie-walkie (toute l\'équipe)', '<kbd>R</kbd> (maintenir)'],
        ['Pause', '<kbd>Échap</kbd>'],
      ] }] },
      { title: 'Sans souris', items: [{ keys: [
        ['Se déplacer', '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd>'],
        ['Tourner la vue', '<kbd>←</kbd><kbd>→</kbd>'],
        ['Lever, baisser les yeux', '<kbd>↑</kbd><kbd>↓</kbd>'],
        ['Courir · lampe · accroupi', '<kbd>Maj</kbd> · <kbd>1</kbd> · <kbd>C</kbd>'],
        ['Choisir · utiliser · ramasser', '<kbd>2</kbd> <kbd>3</kbd> · <kbd>E</kbd> · <kbd>F</kbd>'],
        ['Siffler', '<kbd>T</kbd>'],
        ["S'accroupir (Level 5)", '<kbd>C</kbd> maintenu'],
        ['Jouer · pause', '<kbd>Entrée</kbd> · <kbd>Échap</kbd> ou <kbd>P</kbd>'],
      ] }] },
    ],
  });
}

// Invité : chien de garde de l'hôte. Plus rien de lui depuis 5 s : on lui redemande la partie, toutes les 5 s (« hi » :
// sans effet s'il nous a déjà ; un hôte qui vient de reprendre le salon nous renvoie le « go »). Pendant une coupure de
// l'hôte, le salon garde sa place et la partie l'attend. Mais s'il n'a même pas la partie ouverte (un nouvel hôte resté
// au salon), elle ne reprendra jamais : après 15 s ainsi, retour au salon, avec un message, au lieu d'attendre seul.
const HOST_ASK_MS = 5000;
const HOST_GONE_MS = 15000;
const hostWatch = { askT: 0, goneT: 0, leaving: false };
function watchHost() {
  const now = performance.now();
  if (now - NET.lastHost < HOST_ASK_MS) {
    hostWatch.goneT = 0;
    return;
  }
  if (now - hostWatch.askT >= HOST_ASK_MS) {
    hostWatch.askT = now;
    send('host', { t: 'hi' });
  }
  const game = H.info.game;
  if (!game || (H.readyMap || {})[H.info.hostId] === game) {
    hostWatch.goneT = 0;
    return;
  }
  if (!hostWatch.goneT) hostWatch.goneT = now;
  if (now - hostWatch.goneT < HOST_GONE_MS || hostWatch.leaving) return;
  hostWatch.leaving = true;
  if (hud) hud.toast("The host doesn't have the game open · back to the lobby", 6);
  setTimeout(() => {
    hostWatch.leaving = false;
    hostWatch.goneT = 0;
    if (NET.role === 'guest' && performance.now() - NET.lastHost >= HOST_ASK_MS) H.exit();
  }, 2500);
}

// Initialisation HubBridge ou Solo
function boot(info) {
  if (!sfx) sfx = new BackroomsSfx();
  if (!hud) hud = new BackroomsHUD(hudEl, hudActions);
  applyOpts();
  if (H && H.embedded) {
    NET.role = info.role === 'host' ? 'host' : info.role === 'guest' ? 'guest' : 'solo';
    NET.myId = info.myId;
    H.on('msg', onMsg);
    H.on('roster', onRoster);
    H.signalReady(); // après on('msg') : sinon les premiers messages de l'hôte se perdent
  }
  ensureVoice(); // le talkie grésille même seul ; la voix, elle, attend le micro
  initGame(info.settings || {});
  if (NET.role === 'guest') {
    // demander la partie en cours à l'hôte (et la redemander tant qu'elle n'arrive pas)
    const ask = () => {
      if (!sim) {
        send('host', { t: 'hi' });
        setTimeout(ask, 1500);
      }
    };
    ask();
  }
  requestAnimationFrame(loop);
}

if (H && H.embedded) {
  H.on('init', boot);
} else {
  boot({ role: 'solo', settings: {} });
}
