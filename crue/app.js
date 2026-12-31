// Crue : démarrage, rôle (solo, hôte, invité), boucle, interface et réseau via le Hub.
// Les commandes d'un tower defense sont rares (poser, améliorer, vendre, pouvoir, envoyer une créature) : chacun fait
// tourner le même moteur chez lui. L'hôte fait autorité : il juge chaque commande et la renvoie à tous, et diffuse
// l'état complet deux fois par seconde, que les invités adoptent (les créatures glissent vers leur vraie place).
// Cet état sert aussi au nouvel hôte si l'hôte part. Trois modes : campagne (niveaux à étoiles, seul ou en coop),
// sans fin, et duel (un camp défend, l'autre envoie les créatures ; seul, contre l'ordinateur).
// ?debug expose __crue · ?autostart · ?level=0..9 · ?diff=facile|normal|difficile · ?mode=infini|duel · ?side=att
import { Sim, DT, W, H, TOWERS, TOWER_IDS, ABILITIES, ENEMIES, ENEMY_IDS, LEVELS, DIFF, ECO_COST, ECO_GAIN, upCost, sellValue } from './engine/sim.js';
import { createRenderer } from './view/render.js';
import { Sfx } from './view/sfx.js';

const H_ = window.HubBridge;
const QS = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const screenEl = $('#screen'), canvas = $('#game');
const TOP = 56, BOTTOM = 92, DUMP_EVERY = 0.5, MAX_PLAYERS = 4;
const DEF_AB = ['feu', 'glace', 'reflux'];
const SHORT = { feu: 'Feu', glace: 'Gel', reflux: 'Reflux', deluge: 'Déluge' };
const ABKEY = { feu: 'F', glace: 'G', reflux: 'R', deluge: 'D' };
const PALETTE = ['#2b8cff', '#f3c623', '#ef4a5a', '#2fbf71', '#b45cff', '#ff8a2a'];
const MODES = [['campagne', 'Campagne'], ['infini', 'Sans fin'], ['duel', 'Duel']];
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

const S = {
  role: 'solo', myId: 0, cfg: null, sim: null, preview: null, runId: 0, lobby: true, menu: false, alive: true,
  reported: false, endShown: false, acc: 0, speed: 1, dumpT: 0, curT: 0, cursors: new Map(), myCur: null, sentCur: '',
  ui: { tool: null, ability: null, sel: null, hover: null, canBuild: false, cursors: [], lane: null }, shown: false, panelKey: '', barKey: '',
};
const R = createRenderer(canvas);
const sfx = new Sfx();
addEventListener('pointerdown', () => sfx.unlock());
addEventListener('keydown', () => sfx.unlock());

// ------------------------------------------------------------------ progression (étoiles, par joueur et par navigateur)
function progress() { try { const p = JSON.parse(localStorage.getItem('crue_prog') || '{}'); return Array.isArray(p.stars) ? p.stars : []; } catch (e) { return []; } }
function saveStars(level, n) {
  const st = progress(); if ((st[level] || 0) >= n) return;
  st[level] = n; try { localStorage.setItem('crue_prog', JSON.stringify({ stars: st })); } catch (e) {}
}
const isOpen = (level, st = progress()) => level === 0 || (st[level - 1] || 0) > 0 || QS.has('debug');

// ------------------------------------------------------------------ réglages et joueurs
function readCfg(settings = {}) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('crue_cfg') || '{}'); } catch (e) {}
  const src = H_.embedded ? { ...saved, ...settings } : { ...saved, ...Object.fromEntries(QS) };
  const mode = MODES.some(([k]) => k === src.mode) ? src.mode : 'campagne';
  return { level: clamp(parseInt(src.level, 10) || 0, 0, LEVELS.length - 1), diff: DIFF[src.diff] ? src.diff : 'normal', mode, side: src.side === 'att' ? 'att' : 'def', swap: !!+src.swap };
}
function localProfile() {
  const g = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  return { name: String(g('dd_name', '') || 'Joueur').slice(0, 12) || 'Joueur', color: g('dd_color', '#2b8cff') };
}
const okColor = (c, i) => (/^#[0-9a-f]{6}$/i.test(c) ? c : PALETTE[i % PALETTE.length]);
function humanPlayers() {
  if (!H_.embedded) { const p = localProfile(); return [{ id: 0, name: p.name, color: okColor(p.color, 0) }]; }
  return H_.players.map((p, i) => ({ id: p.id, name: p.name, color: okColor(p.color, i) }));
}
const isReady = (id) => id === S.myId || !H_.embedded || H_.readyMap[id] === 'crue';
const squad = () => humanPlayers().map((p) => ({ ...p, me: p.id === S.myId, ready: isReady(p.id) }));
const hasGuests = () => H_.embedded && H_.players.length > 1;
const authority = () => S.role !== 'guest';
// camp de chaque joueur en duel : à tour de rôle dans l'ordre du salon ; seul, le joueur choisit
function sideOf(k, n) { if (n === 1) return S.cfg.side; return ((k + (S.cfg.swap ? 1 : 0)) % 2) ? 'att' : 'def'; }

// ------------------------------------------------------------------ démarrage
let raf = 0;
function boot(info) {
  S.role = H_.embedded ? info.role : 'solo';
  S.myId = H_.embedded ? info.myId : 0;
  S.cfg = readCfg(info.settings || {});
  if (S.cfg.mode === 'campagne' && !isOpen(S.cfg.level)) S.cfg.level = 0;
  H_.on('msg', onMsg);
  H_.on('roster', onRoster);
  if (H_.embedded) H_.signalReady();
  showBriefing();
  if (S.role === 'guest') H_.send('host', { t: 'hi' });
  raf = requestAnimationFrame(loop);
  if (QS.has('debug')) window.__crue = { S, R, sfx, run: (sec) => { for (let i = 0; i < Math.round(sec / DT); i++) S.sim.step(DT); } };
  if (QS.has('autostart') && S.role !== 'guest') setTimeout(startRun, 200);
}
function teardown() { if (!S.alive) return; S.alive = false; cancelAnimationFrame(raf); sfx.dispose(); }
addEventListener('pagehide', teardown);
function exitToLobby() { if (!H_.embedded) { location.reload(); return; } teardown(); H_.exit(); }
function saveCfg() { try { localStorage.setItem('crue_cfg', JSON.stringify(S.cfg)); } catch (e) {} }

// ------------------------------------------------------------------ écrans
const HOW = {
  campagne: 'Dix niveaux, de plus en plus retors : de 1 à 3 étoiles selon les vies du village. Chaque niveau gagné ouvre le suivant et, parfois, une nouvelle tour.',
  infini: 'Des vagues sans fin, toutes les tours ouvertes : jusqu\'où tiendras-tu ?',
  duel: 'Un camp défend le village, l\'autre envoie les créatures de la crue avec sa propre caisse. Le défenseur gagne s\'il tient 7 minutes.',
};
function showBriefing() {
  if (!S.lobby) return;
  const host = S.role !== 'guest', c = S.cfg, st = progress(), sq = squad();
  S.preview = new Sim({ level: c.level, mode: c.mode });
  screenEl.hidden = false;
  const levels = LEVELS.map((L, k) => {
    const open = c.mode !== 'campagne' || isOpen(k, st), stars = st[k] || 0;
    const news = TOWER_IDS.filter((t) => TOWERS[t].unlock === k && k > 0).map((t) => TOWERS[t].name);
    return `<button class="lvl ${c.level === k ? 'on' : ''}" data-l="${k}" ${open && host ? '' : 'disabled'} title="${esc(L.name)}${news.length ? ' · nouvelle tour : ' + news.join(', ') : ''}">
      <b>${k + 1}</b><span>${esc(L.name)}</span><i>${open ? (c.mode === 'campagne' ? '★★★'.slice(0, stars).padEnd(3, '☆') : '') : '🔒'}</i>${news.length && open && c.mode === 'campagne' ? '<em>+1 tour</em>' : ''}</button>`;
  }).join('');
  const sides = c.mode === 'duel' ? (sq.length === 1
    ? `<div class="seg"><label>Ton camp (l'ordinateur prend l'autre)</label><div>${[['def', 'Je défends'], ['att', 'J\'attaque']].map(([v, t]) => `<button data-k="side" data-v="${v}" class="${c.side === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>`
    : `<div class="seg"><label>Camps</label><div class="teams">${['def', 'att'].map((sd) => `<div><small>${sd === 'def' ? '🛡️ Défense' : '🌊 Attaque'}</small>${sq.filter((p, k) => sideOf(k, sq.length) === sd).map((p) => `<span style="--c:${p.color}">${esc(p.name)}</span>`).join('') || '<span class="wait">IA</span>'}</div>`).join('')}</div>${host ? '<button class="btn small ghost" id="btnSwap">Échanger les camps</button>' : ''}</div>`) : '';
  screenEl.innerHTML = `<div class="card wide">
    <h1>CRU<em>E</em></h1>
    <p class="sub">La crue lâche ses créatures dans les lits asséchés de la vallée. Tiens-les loin du village !</p>
    <div class="squad">${sq.map((p) => `<span style="--c:${p.color}" class="${p.ready ? '' : 'wait'}">${esc(p.name)}${p.me ? ' (toi)' : ''}${p.ready ? '' : ' · arrive…'}</span>`).join('')}</div>
    <div class="seg"><label>Mode</label><div>${MODES.map(([v, t]) => `<button data-k="mode" data-v="${v}" class="${c.mode === v ? 'on' : ''}" ${host ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>
    <p class="how1">${HOW[c.mode]}</p>
    ${sides}
    <div class="seg"><label>${c.mode === 'campagne' ? 'Niveau' : 'Carte'}</label><div class="levels">${levels}</div></div>
    ${c.mode !== 'duel' ? `<div class="seg"><label>Difficulté</label><div>${[['facile', 'Facile'], ['normal', 'Normale'], ['difficile', 'Difficile']].map(([v, t]) => `<button data-k="diff" data-v="${v}" class="${c.diff === v ? 'on' : ''}" ${host ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>` : ''}
    <div class="acts">${host ? '<button class="btn" id="btnGo">Lancer la partie</button>' : '<span class="sub">En attente de l\'hôte…</span>'}${H_.embedded ? '<button class="btn ghost" id="btnExit">Retour au salon</button>' : ''}</div>
  </div>`;
  $('#hud').hidden = true;
  const go = $('#btnGo'); if (go) go.onclick = () => { sfx.unlock(); startRun(); };
  const ex = $('#btnExit'); if (ex) ex.onclick = exitToLobby;
  const sw = $('#btnSwap'); if (sw) sw.onclick = () => { S.cfg.swap = !S.cfg.swap; changed(); };
  for (const b of screenEl.querySelectorAll('[data-k]')) b.onclick = () => {
    if (b.dataset.k === 'side' || host) { S.cfg[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'mode' && S.cfg.mode === 'campagne' && !isOpen(S.cfg.level)) S.cfg.level = 0; changed(); }
  };
  for (const b of screenEl.querySelectorAll('[data-l]')) b.onclick = () => { S.cfg.level = +b.dataset.l; changed(); };
}
function changed() { saveCfg(); sfx.play('click'); showBriefing(); if (hasGuests() && authority()) H_.send('all', { t: 'cfg', cfg: S.cfg }); }
function hideScreen() { screenEl.hidden = true; screenEl.innerHTML = ''; S.menu = false; $('#hud').hidden = false; S.barKey = ''; }

function toggleMenu() {
  if (S.lobby || S.endShown) return;
  if (S.menu) { hideScreen(); return; }
  S.menu = true; screenEl.hidden = false;
  screenEl.innerHTML = `<div class="card"><h2>Pause</h2>
    <p class="sub">${S.role === 'solo' ? 'La crue attend.' : 'La partie continue pour les autres !'}</p>
    <div class="acts"><button class="btn" id="mRes">Reprendre</button>${authority() ? '<button class="btn ghost" id="mAgain">Changer de niveau</button>' : ''}<button class="btn ghost" id="mExit">${H_.embedded ? 'Retour au salon' : 'Quitter'}</button></div></div>`;
  $('#mRes').onclick = () => hideScreen();
  const a = $('#mAgain'); if (a) a.onclick = () => backToLobby();
  $('#mExit').onclick = exitToLobby;
}

function showEnd() {
  if (S.endShown) return;
  S.endShown = true; S.menu = false;
  const sim = S.sim, me = sim.player(S.myId), duel = sim.duel;
  const won = duel ? !!me && sim.winner === me.side : sim.ph === 'won';
  const held = sim.ph === 'won' ? sim.wave : Math.max(0, sim.wave - 1);
  if (!duel && sim.cfg.mode === 'campagne' && sim.ph === 'won') saveStars(sim.cfg.level, sim.stars);
  sfx.play(won ? 'won' : 'defeat');
  const next = sim.cfg.mode === 'campagne' && sim.ph === 'won' && sim.cfg.level < LEVELS.length - 1;
  const title = duel ? (sim.winner === 'def' ? 'Le village a tenu !' : 'La crue a tout emporté !') : sim.ph === 'won' ? 'Le village est sauvé !' : 'Le village est englouti…';
  const stars = !duel && sim.cfg.mode === 'campagne' ? `<div class="stars">${[1, 2, 3].map((k) => `<span class="${k <= (sim.stars || 0) ? 'on' : ''}">★</span>`).join('')}</div>` : '';
  screenEl.hidden = false;
  screenEl.innerHTML = `<div class="card"><h2>${title}</h2>${stars}
    <p class="sub">${esc(LEVELS[sim.cfg.level].name)} · ${duel ? (won ? 'Victoire' : 'Défaite') + ` en ${fmt(sim.t)}` : `${held} vague${held > 1 ? 's' : ''} tenue${held > 1 ? 's' : ''}`}</p>
    <div class="stats"><div><b>${sim.stats.kills}</b>créatures arrêtées</div><div><b>${Math.max(0, sim.lives)}</b>vies restantes</div><div><b>${duel ? sim.stats.sent : sim.stats.leaked}</b>${duel ? 'envoyées' : 'passées'}</div></div>
    <ul class="board">${sim.ranking().map((p) => `<li style="--c:${p.color}"><span>${esc(p.name)}${duel ? (p.side === 'att' ? ' · attaque' : ' · défense') : ''}</span><span>${p.side === 'att' ? p.sent + ' envoyées' : Math.round(p.dmg) + ' dégâts'}</span></li>`).join('')}</ul>
    <div class="acts">${authority() ? `${next ? '<button class="btn" id="eNext">Niveau suivant</button>' : ''}${duel ? '<button class="btn" id="eSwap">Revanche (on échange)</button>' : ''}<button class="btn ${next || duel ? 'ghost' : ''}" id="eAgain">Rejouer</button><button class="btn ghost" id="eLobby">Choisir un niveau</button>` : '<span class="sub">L\'hôte peut relancer une partie.</span>'}${H_.embedded ? '<button class="btn ghost" id="eExit">Retour au salon</button>' : ''}</div></div>`;
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on('#eNext', () => { S.cfg.level++; saveCfg(); startRun(); });
  on('#eSwap', () => { if (squad().length === 1) S.cfg.side = S.cfg.side === 'att' ? 'def' : 'att'; else S.cfg.swap = !S.cfg.swap; saveCfg(); startRun(); });
  on('#eAgain', () => startRun());
  on('#eLobby', () => backToLobby());
  on('#eExit', exitToLobby);
}

function backToLobby() {
  S.sim = null; S.lobby = true; S.endShown = false; S.menu = false; clearTools();
  if (hasGuests() && authority()) H_.send('all', { t: 'lobby', cfg: S.cfg });
  showBriefing();
}

// ------------------------------------------------------------------ hôte
function startRun() {
  if (S.role === 'guest') return;
  const c = S.cfg, sim = new Sim({ level: c.level, diff: c.diff, mode: c.mode });
  const sq = squad().filter((p) => p.ready).slice(0, MAX_PLAYERS);
  sq.forEach((p, k) => sim.addPlayer({ ...p, side: sideOf(k, sq.length) }));
  if (sim.duel) for (const sd of ['def', 'att']) if (!sim.players.some((p) => p.side === sd)) sim.addPlayer({ id: sd === 'def' ? -1 : -2, name: 'Ordinateur', color: '#9aa4ad', side: sd, bot: true });
  S.sim = sim; S.runId = Date.now(); S.lobby = false; S.endShown = false; S.reported = false; S.acc = 0; S.dumpT = 0; S.speed = 1; clearTools();
  hideScreen(); sfx.play('cleared');
  if (H_.embedded) { H_.send('all', { t: 'go', run: S.runId }); sendDump(); }
}
// l'état périodique part en « volatil » (le relais peut le sauter si la file déborde : le suivant le remplace) ; le premier, non
function sendDump(to = 'all', vol = false) { if (S.sim && hasGuests()) H_.send(to, { t: 'k', run: S.runId, d: S.sim.dump() }, vol ? { volatile: true } : undefined); S.dumpT = DUMP_EVERY; }

function report() {
  if (S.reported || !H_.embedded || S.role === 'guest') return;
  S.reported = true;
  const sim = S.sim, held = sim.ph === 'won' ? sim.wave : Math.max(0, sim.wave - 1), ranked = sim.ranking();
  H_.report({
    id: `crue-${S.runId}-${ranked.map((p) => p.id).join('.')}`,
    mode: sim.duel ? `Duel · ${LEVELS[sim.cfg.level].name}` : `${LEVELS[sim.cfg.level].name} · ${held} vague${held > 1 ? 's' : ''}`,
    players: ranked.map((p, k) => ({ id: p.id, name: p.name, color: p.color, bot: false, rank: k + 1, score: sim.duel ? (p.side === sim.winner ? 1 : 0) : held })),
  });
}

function onRoster() {
  if (!S.alive) return;
  if (S.role === 'guest' && H_.info.role === 'host') {
    S.role = 'host';
    if (S.sim) { S.sim.auth = true; toast('Tu deviens l\'hôte : la partie continue'); }
  }
  if (S.lobby) { showBriefing(); return; }
  if (S.role !== 'host' || !S.sim) return;
  const ids = new Set(H_.players.map((p) => p.id)), sim = S.sim;
  for (const p of [...sim.players]) if (!p.bot && p.id !== S.myId && !ids.has(p.id)) sim.removePlayer(p.id);
  for (const p of squad()) if (p.ready && !sim.player(p.id) && sim.players.filter((o) => !o.bot).length < MAX_PLAYERS) {
    // un nouveau venu rejoint le camp le moins garni ; en duel, il remplace l'IA de ce camp
    let side = 'def';
    if (sim.duel) {
      const n = (sd) => sim.players.filter((o) => o.side === sd && !o.bot).length;
      side = n('att') < n('def') ? 'att' : 'def';
      sim.players = sim.players.filter((o) => !(o.bot && o.side === side));
    }
    sim.addPlayer({ ...p, side }); H_.send(p.id, { t: 'go', run: S.runId }); sendDump();
  }
}

// ------------------------------------------------------------------ commandes
const KINDS = new Set(['build', 'up', 'sell', 'ab', 'skip', 'send', 'eco']);
function cleanCmd(c) {
  if (!c || typeof c !== 'object' || !KINDS.has(c.k)) return null;
  return { k: c.k, type: TOWERS[c.type] ? c.type : undefined, a: ABILITIES[c.a] ? c.a : undefined, u: ENEMIES[c.u] ? c.u : undefined,
    p: Number.isInteger(c.p) ? clamp(c.p, 0, 3) : undefined, x: clamp(c.x | 0, -1, W), y: clamp(c.y | 0, -1, H) };
}
function cmd(c) {
  if (!S.sim || S.endShown) return;
  if (S.role === 'guest') { H_.send('host', { t: 'c', c }); return; }
  const err = S.sim.command(S.myId, c);
  if (err) { refuse(err); return; }
  if (hasGuests()) H_.send('all', { t: 'x', id: S.myId, c });
}
function refuse(err) { sfx.play('err'); if (err.length > 8) toast(err); }

function onMsg(from, m) {
  if (!S.alive || !m || typeof m !== 'object') return;
  if (S.role !== 'guest') {
    if (m.t === 'hi') { if (!S.lobby && S.sim) { H_.send(from, { t: 'go', run: S.runId }); sendDump(from); } else H_.send(from, { t: 'cfg', cfg: S.cfg }); }
    else if (m.t === 'c' && S.sim) {
      const c = cleanCmd(m.c); if (!c) return;
      const err = S.sim.command(from, c); // `from` vient du Hub : seule identité fiable
      if (err) H_.send(from, { t: 'err', m: err }); else H_.send('all', { t: 'x', id: from, c });
    } else if (m.t === 'cur' && S.sim) S.cursors.set(from, { x: clamp(m.x | 0, 0, W - 1), y: clamp(m.y | 0, 0, H - 1), at: performance.now() });
    return;
  }
  if (from !== H_.info.hostId) return;
  if (m.t === 'go') { S.lobby = false; S.endShown = false; S.runId = m.run; if (!S.sim || S.simRun !== m.run) { S.sim = null; screenEl.hidden = false; screenEl.innerHTML = '<div class="card"><h2>La crue arrive…</h2></div>'; } }
  else if (m.t === 'k' && m.d) {
    if (S.lobby) return;
    if (!S.sim || m.run !== S.simRun) { S.sim = Sim.restore(m.d, { auth: false }); S.simRun = m.run; S.endShown = false; clearTools(); hideScreen(); }
    else S.sim.load(m.d);
  } else if (m.t === 'x' && S.sim && m.c) S.sim.command(m.id, m.c);
  else if (m.t === 'err' && typeof m.m === 'string') refuse(m.m);
  else if (m.t === 'end' && m.d && S.sim) { S.sim.load(m.d); showEnd(); }
  else if (m.t === 'lobby') { S.sim = null; S.lobby = true; S.endShown = false; if (m.cfg) S.cfg = readCfg(m.cfg); showBriefing(); }
  else if (m.t === 'cfg' && m.cfg && S.lobby) { S.cfg = readCfg(m.cfg); showBriefing(); }
  else if (m.t === 'curs' && Array.isArray(m.a)) S.ui.cursors = m.a.filter((c) => c[0] !== S.myId).map(([id, x, y]) => { const p = S.sim && S.sim.player(id); return p ? { x, y, name: p.name, color: p.color, side: p.side } : null; }).filter(Boolean);
}

// ------------------------------------------------------------------ interface
let toastT = 0;
function toast(msg, sec = 2.4) { const t = $('#toast'); t.textContent = msg; t.hidden = false; toastT = sec; }
function banner(big, small) { const b = $('#banner'); b.hidden = true; b.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`; void b.offsetWidth; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => (b.hidden = true), 2600); }
const ICONS = {}; const iconOf = (k) => ICONS[k] || (ICONS[k] = R.icon(k));
const mySide = () => { const p = S.sim && S.sim.player(S.myId); return p ? p.side : 'def'; };
const myTowers = () => TOWER_IDS.filter((t) => S.sim.unlocked(t));
function clearTools() { S.ui.tool = S.ui.ability = S.ui.sel = null; S.ui.lane = null; $('#panel').hidden = true; }

function buildBar() {
  const bar = $('#bar'), att = mySide() === 'att';
  const btn = (attrs, key, ic, name, sub, cd) => `<button class="tool" ${attrs}><span class="key">${key}</span><img class="ic" src="${iconOf(ic)}" alt=""><small>${name}</small>${sub != null ? `<small class="cost">${sub}</small>` : ''}${cd ? '<i class="cd"></i>' : ''}</button>`;
  if (att) {
    S.ui.lane = S.ui.lane ?? 0;
    bar.innerHTML = ENEMY_IDS.map((u, k) => btn(`data-u="${u}" title="${esc(ENEMIES[u].name)} : ${ENEMIES[u].hp} PV${ENEMIES[u].armor ? ', carapace' : ''}${ENEMIES[u].air ? ', vole' : ''}"`, k + 1, u, ENEMIES[u].name.split(' ')[0], ENEMIES[u].cost)).join('')
      + '<span class="sep"></span>'
      + btn('data-eco="1" title="Augmente tes revenus"', 'E', 'eco', 'Revenus', '', false)
      + btn('data-a="deluge" title="' + esc(ABILITIES.deluge.desc) + '"', 'D', 'deluge', 'Déluge', null, true)
      + (S.sim.map.paths.length > 1 ? `<button class="tool lane" data-lane="1" title="Chemin d'envoi (Tab)"><span class="key">⇥</span><b>${S.ui.lane + 1}</b><small>Chemin</small></button>` : '');
    for (const b of bar.querySelectorAll('[data-u]')) b.onclick = () => cmd({ k: 'send', u: b.dataset.u, p: S.ui.lane });
    bar.querySelector('[data-eco]').onclick = () => cmd({ k: 'eco' });
    const l = bar.querySelector('[data-lane]'); if (l) l.onclick = nextLane;
  } else {
    bar.innerHTML = myTowers().map((k, i) => btn(`data-t="${k}" title="${esc(TOWERS[k].name)} : ${esc(TOWERS[k].desc)}"`, i + 1, k, TOWERS[k].name, TOWERS[k].cost)).join('')
      + '<span class="sep"></span>'
      + DEF_AB.map((k) => btn(`data-a="${k}" title="${esc(ABILITIES[k].name)} : ${esc(ABILITIES[k].desc)}"`, ABKEY[k], k, SHORT[k], null, true)).join('');
    for (const b of bar.querySelectorAll('[data-t]')) b.onclick = () => pickTool(b.dataset.t);
  }
  for (const b of bar.querySelectorAll('[data-a]')) b.onclick = () => pickAbility(b.dataset.a);
  $('#btnSpeed').hidden = S.role !== 'solo';
  $('#btnSkip').hidden = S.sim.duel;
}
function nextLane() { S.ui.lane = ((S.ui.lane ?? 0) + 1) % S.sim.map.paths.length; S.barKey = ''; S.laneT = 1.2; sfx.play('click'); }
function pickTool(t) { S.ui.ability = null; S.ui.sel = null; $('#panel').hidden = true; S.ui.tool = S.ui.tool === t ? null : t; sfx.play('click'); }
function pickAbility(a) {
  S.ui.tool = null; S.ui.sel = null; $('#panel').hidden = true;
  if (a === 'reflux' || a === 'deluge') { cmd({ k: 'ab', a }); S.ui.ability = null; return; }
  S.ui.ability = S.ui.ability === a ? null : a; sfx.play('click');
}
const canBuild = (x, y, type) => { const s = S.sim; return !!s && s.canBuild(x, y, type) && s.unlocked(type) && s.money >= TOWERS[type].cost; };

function updateHud(dt) {
  const s = S.sim, att = mySide() === 'att', key = `${att}.${s.cfg.level}.${s.map.paths.length}.${S.ui.lane}`;
  if (key !== S.barKey) { S.barKey = key; buildBar(); }
  $('#wave').textContent = s.duel ? (att ? '🌊 Attaque' : '🛡️ Défense') : s.waves ? `Vague ${s.wave}/${s.waves}` : `Vague ${s.wave}`;
  const tm = $('#timer');
  tm.textContent = s.duel ? (att ? `Fais tomber le village : ${fmt(Math.max(0, s.phT))}` : `Tiens encore ${fmt(Math.max(0, s.phT))}`)
    : s.ph === 'build' ? `Prochaine vague dans ${Math.ceil(s.phT)} s` : s.ph === 'wave' ? `${s.units.length + s.queue.length} créatures en route` : '';
  const hp = clamp(s.lives / s.maxLives, 0, 1);
  $('#hpBar').style.width = hp * 100 + '%'; $('#hpTxt').textContent = Math.max(0, s.lives); $('.hp').classList.toggle('low', hp < 0.35);
  $('#money').textContent = att ? `${Math.floor(s.amoney)}  +${s.ainc.toFixed(1)}/s` : Math.floor(s.money);
  $('#btnSkip').disabled = s.ph !== 'build';
  const me = s.player(S.myId), cash = att ? s.amoney : s.money;
  for (const b of document.querySelectorAll('#bar [data-t]')) { b.classList.toggle('on', S.ui.tool === b.dataset.t); b.classList.toggle('poor', cash < TOWERS[b.dataset.t].cost); }
  for (const b of document.querySelectorAll('#bar [data-u]')) {
    const e = ENEMIES[b.dataset.u], wait = e.after && s.t < e.after;
    b.classList.toggle('poor', cash < e.cost || wait);
    b.querySelector('.cost').textContent = wait ? fmt(e.after - s.t) : e.cost;
  }
  const eco = document.querySelector('#bar [data-eco]');
  if (eco) { const c = Math.round(ECO_COST * (1 + s.eco * 0.5)); eco.classList.toggle('poor', cash < c); eco.querySelector('.cost').textContent = `${c} · +${ECO_GAIN}/s`; }
  for (const b of document.querySelectorAll('#bar [data-a]')) {
    const a = b.dataset.a, cd = me ? me.cd[a] / ABILITIES[a].cd : 0;
    b.classList.toggle('on', S.ui.ability === a); b.style.setProperty('--cd', cd.toFixed(3));
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').hidden = true;
  // en attaque : le chemin choisi s'allume un instant, et tant que la souris est sur la barre
  S.laneShow = att && s.map.paths.length > 1 && ((S.laneT = (S.laneT || 0) - dt) > 0 || S.ui.hoverBar);
  // fiche de la tour choisie
  const t = S.ui.sel && s.towers.find((o) => o.id === S.ui.sel), panel = $('#panel');
  if (!t) { if (S.ui.sel) S.ui.sel = null; panel.hidden = true; S.panelKey = ''; return; }
  const p = R.toScreen(t.x, t.y - 0.5); panel.style.left = p.x + 'px'; panel.style.top = p.y + 'px'; panel.hidden = false;
  const cost = upCost(t), pk = `${t.id}.${t.lvl}.${s.money >= cost}.${att}`;
  if (pk === S.panelKey) return;
  S.panelKey = pk;
  const owner = s.player(t.owner);
  panel.innerHTML = `<b><img src="${iconOf(t.type)}" alt=""> ${TOWERS[t.type].name} · niv. ${t.lvl}</b><p>${esc(TOWERS[t.type].desc)}${owner && owner.id !== S.myId ? ` <i>(posée par ${esc(owner.name)})</i>` : ''}</p>
    ${att ? '' : `<div class="row">${t.lvl < 3 ? `<button class="btn small" id="pUp" ${s.money >= cost ? '' : 'disabled'}>Améliorer · ${cost} <kbd>U</kbd></button>` : '<button class="btn small" disabled>Niveau max</button>'}<button class="btn small ghost" id="pSell">Vendre +${sellValue(t)} <kbd>V</kbd></button></div>`}`;
  const u = $('#pUp'); if (u) u.onclick = () => cmd({ k: 'up', x: t.x, y: t.y });
  const v = $('#pSell'); if (v) v.onclick = () => { cmd({ k: 'sell', x: t.x, y: t.y }); S.ui.sel = null; };
}

function onEvent(e) {
  R.fx(e, S.sim);
  const mine = e.pid === S.myId, att = mySide() === 'att';
  switch (e.k) {
    case 'wave': banner(`Vague ${e.n}`, e.boss ? `${e.boss} en approche !` : ''); sfx.play('wave'); break;
    case 'cleared': toast(`Vague repoussée : +${e.bonus} pièces`); sfx.play('cleared'); break;
    case 'skip': toast(`Vague avancée : +${e.bonus} pièces`); break;
    case 'build': if (mine) sfx.play('build'); break;
    case 'up': if (mine) sfx.play('up'); break;
    case 'sell': if (mine) sfx.play('sell'); break;
    case 'shot': sfx.play(e.type === 'mortier' ? 'boomlite' : e.type === 'harpon' ? 'twang' : 'shot'); break;
    case 'zap': sfx.play('zap'); break;
    case 'kill': sfx.play(e.boss ? 'boom' : 'pop'); if (e.boss) banner(`${ENEMIES[e.type].name} vaincu !`); break;
    case 'frost': sfx.play('frost'); break;
    case 'boom': sfx.play('boom'); break;
    case 'broke': sfx.play('lost'); toast('Un barrage a cédé !'); break;
    case 'reflux': sfx.play('reflux'); banner('Reflux !', 'Les créatures reculent'); break;
    case 'deluge': sfx.play('reflux'); banner('Déluge !', att ? 'Tes créatures foncent' : 'Les créatures accélèrent'); break;
    case 'send': if (mine) sfx.play('send'); break;
    case 'eco': if (mine) { sfx.play('up'); toast(`Revenus : +${ECO_GAIN} pièces par seconde`); } break;
    case 'hit': sfx.play('hit'); break;
  }
}

// ------------------------------------------------------------------ entrées
function hoverAt(e) { const c = R.cellAt(e.clientX, e.clientY); S.ui.hover = c; if (c) S.myCur = c; }
function distSeg(x, y, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, f = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1); return Math.hypot(x - a[0] - dx * f, y - a[1] - dy * f); }
canvas.addEventListener('pointermove', hoverAt);
canvas.addEventListener('pointerleave', () => (S.ui.hover = null));
canvas.addEventListener('pointerdown', (e) => {
  if (!S.sim || S.lobby || S.menu || S.endShown) return;
  hoverAt(e);
  const c = S.ui.hover;
  if (e.button === 2) { clearTools(); return; }
  if (!c) return;
  if (mySide() === 'att') {
    // clic sur un lit : choisit le chemin d'envoi
    const P = S.sim.map.paths, k = P.findIndex((p) => p.pts.some((a, j) => j && distSeg(c.x + 0.5, c.y + 0.5, p.pts[j - 1], a) < 0.7));
    if (k >= 0 && P.length > 1) { S.ui.lane = k; S.barKey = ''; S.laneT = 1.2; sfx.play('click'); }
    return;
  }
  if (S.ui.tool) { S.lastDrag = c.x + ',' + c.y; cmd({ k: 'build', type: S.ui.tool, x: c.x, y: c.y }); if (e.pointerType === 'touch' && S.ui.tool !== 'barrage') S.ui.tool = null; return; }
  if (S.ui.ability) { cmd({ k: 'ab', a: S.ui.ability, x: c.x, y: c.y }); S.ui.ability = null; return; }
  const t = S.sim.towerAt(c.x, c.y); S.ui.sel = t ? t.id : null; S.panelKey = '';
  if (t) sfx.play('click');
});
canvas.addEventListener('pointermove', (e) => {
  if (!(e.buttons & 1) || S.ui.tool !== 'barrage' || !S.ui.hover || !S.sim) return;
  const c = S.ui.hover, key = c.x + ',' + c.y;
  if (key !== S.lastDrag && canBuild(c.x, c.y, 'barrage')) { S.lastDrag = key; cmd({ k: 'build', type: 'barrage', x: c.x, y: c.y }); }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (!S.sim || S.lobby) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (S.ui.tool || S.ui.ability || S.ui.sel) clearTools(); else toggleMenu(); return; }
  if (S.menu || S.endShown) return;
  if (k === 'm') { DDVolume.toggle(['fx']); return; }
  const n = parseInt(k, 10);
  if (mySide() === 'att') {
    if (n >= 1 && n <= ENEMY_IDS.length) cmd({ k: 'send', u: ENEMY_IDS[n - 1], p: S.ui.lane });
    else if (k === 'e') cmd({ k: 'eco' });
    else if (k === 'd') pickAbility('deluge');
    else if (k === 'tab') { e.preventDefault(); if (S.sim.map.paths.length > 1) nextLane(); }
    return;
  }
  if (n >= 1 && n <= myTowers().length) { pickTool(myTowers()[n - 1]); return; }
  if (k === 'f') pickAbility('feu'); else if (k === 'g') pickAbility('glace'); else if (k === 'r') pickAbility('reflux');
  else if (k === ' ') { e.preventDefault(); cmd({ k: 'skip' }); }
  else if ((k === 'u' || k === 'v' || k === 'delete' || k === 'backspace') && S.ui.sel) {
    const t = S.sim.towers.find((o) => o.id === S.ui.sel); if (!t) return;
    if (k === 'u') cmd({ k: 'up', x: t.x, y: t.y }); else { cmd({ k: 'sell', x: t.x, y: t.y }); S.ui.sel = null; }
  }
});
$('#btnSkip').onclick = () => cmd({ k: 'skip' });
$('#btnMenu').onclick = () => toggleMenu();
$('#btnSpeed').onclick = () => { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 3 : 1; $('#btnSpeed').textContent = '×' + S.speed; };
$('#bar').addEventListener('pointerenter', () => (S.ui.hoverBar = true));
$('#bar').addEventListener('pointerleave', () => (S.ui.hoverBar = false));
$('#btnSet').innerHTML = DDVolume.ICON;
DDVolume.panel($('#btnSet'), {
  kinds: ['fx'], accent: '#2fd4c4', hint: 'Touche <kbd>M</kbd> : couper ou remettre le son.', test: () => sfx.play('build'),
  sections: [{ title: 'Défense', items: [{ keys: [
    ['Choisir une tour', '<kbd>1</kbd> à <kbd>7</kbd>'],
    ['Poser (glisser pour une rangée de barrages)', 'clic gauche'],
    ['Annuler', 'clic droit ou <kbd>Échap</kbd>'],
    ['Améliorer · vendre la tour choisie', '<kbd>U</kbd> · <kbd>V</kbd>'],
    ['Boule de feu · Gel · Reflux', '<kbd>F</kbd> <kbd>G</kbd> <kbd>R</kbd>'],
    ['Lancer la vague tout de suite', '<kbd>Espace</kbd>'],
  ] }] }, { title: 'Attaque (duel)', items: [{ keys: [
    ['Envoyer une créature', '<kbd>1</kbd> à <kbd>6</kbd>'],
    ['Changer de chemin', '<kbd>Tab</kbd> ou clic sur un lit'],
    ['Revenus · Déluge', '<kbd>E</kbd> · <kbd>D</kbd>'],
  ] }] }],
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S.role === 'solo' && S.sim && !S.menu && !S.endShown && !QS.has('debug')) toggleMenu(); });

// ------------------------------------------------------------------ boucle
let lastTs = 0;
function loop(ts) {
  if (!S.alive) return;
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.25, lastTs ? (ts - lastTs) / 1000 : 0); lastTs = ts;
  R.layout(S.lobby ? 0 : TOP, S.lobby ? 0 : BOTTOM);
  const sim = S.sim;
  if (!sim || S.lobby) {
    if (S.preview) R.draw(S.preview, { cursors: [] }, dt);
    if (!S.shown && H_.shown) { S.shown = true; H_.shown(); }
    return;
  }
  const paused = S.menu && S.role === 'solo';
  if (!paused && !S.endShown) { S.acc = Math.min(S.acc + dt * S.speed, DT * 15); while (S.acc >= DT) { S.acc -= DT; sim.step(DT); } }
  for (const e of sim.drainEvents()) onEvent(e);
  if (authority()) {
    if (hasGuests() && (S.dumpT -= dt) <= 0) sendDump('all', true);
    if ((sim.ph === 'won' || sim.ph === 'lost') && !S.endShown) { report(); if (hasGuests()) H_.send('all', { t: 'end', d: sim.dump() }); showEnd(); }
  } else if ((sim.ph === 'won' || sim.ph === 'lost') && !S.endShown) showEnd();
  // curseurs partagés : l'invité envoie le sien à l'hôte, l'hôte les renvoie tous 6 fois par seconde
  if ((S.curT -= dt) <= 0 && H_.embedded) {
    S.curT = 1 / 6;
    if (S.role === 'guest') { const k = S.myCur ? `${S.myCur.x},${S.myCur.y}` : ''; if (k && k !== S.sentCur) { S.sentCur = k; H_.send('host', { t: 'cur', x: S.myCur.x, y: S.myCur.y }); } }
    else if (hasGuests()) {
      if (S.myCur) S.cursors.set(S.myId, { ...S.myCur, at: performance.now() });
      const a = [...S.cursors].filter(([, c]) => performance.now() - c.at < 8000).map(([id, c]) => [id, c.x, c.y]);
      H_.send('all', { t: 'curs', a });
      S.ui.cursors = a.filter((c) => c[0] !== S.myId).map(([id, x, y]) => { const p = sim.player(id); return p ? { x, y, name: p.name, color: p.color, side: p.side } : null; }).filter(Boolean);
    }
  }
  // en duel, on ne voit que les curseurs de son camp
  const ui = { ...S.ui, lane: S.laneShow ? S.ui.lane : null, cursors: sim.duel ? S.ui.cursors.filter((c) => c.side === mySide()) : S.ui.cursors };
  const h = S.ui.hover;
  ui.canBuild = !!(h && S.ui.tool && canBuild(h.x, h.y, S.ui.tool));
  updateHud(dt);
  R.draw(sim, ui, dt);
}

// démarrage une fois tout le module lu
const debut = (info) => R.ready.then(() => boot(info));   // les images d'abord
if (H_.embedded) H_.on('init', debut); else debut({});
