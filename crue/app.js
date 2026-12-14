// Crue : démarrage, rôle (solo, hôte, invité), boucle, interface et réseau via le Hub.
// Les commandes d'un tower defense sont rares (poser, améliorer, vendre, pouvoir) : chacun fait tourner le même moteur chez lui.
// L'hôte fait autorité : il juge chaque commande et la renvoie à tous, et diffuse l'état complet toutes les 2 s, que les invités
// adoptent tel quel (l'eau ne dérive donc jamais longtemps). Cet état sert aussi au nouvel hôte si l'hôte part.
// ?debug expose __crue · ?autostart · ?map=vallee|delta|canyon · ?diff=facile|normal|difficile · ?mode=infini
import { Sim, DT, W, H, TOWERS, TOWER_IDS, ABILITIES, ABILITY_IDS, MAPS, DIFF, WAVES, BASE_HP, idx, upCost, sellValue } from './engine/sim.js';
import { createRenderer } from './view/render.js';
import { Sfx } from './view/sfx.js';

const H_ = window.HubBridge;
const QS = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const screenEl = $('#screen'), canvas = $('#game');
const TOP = 56, BOTTOM = 92, DUMP_EVERY = 2, MAX_PLAYERS = 4;
const ICON = { digue: '🧱', pompe: '🌀', brasier: '🔥', givre: '❄️', feu: '☄️', glace: '🧊', reflux: '↩️' };
const SHORT = { feu: 'Feu', glace: 'Glace', reflux: 'Reflux' };
const KEY = { digue: '1', pompe: '2', brasier: '3', givre: '4', feu: 'F', glace: 'G', reflux: 'R' };
const WHY = { berge: 'la berge s\'est effondrée', 'noyée': 'elle a été noyée', 'usée': 'le courant l\'a usée' };
const PALETTE = ['#2b8cff', '#f3c623', '#ef4a5a', '#2fbf71', '#b45cff', '#ff8a2a'];

const S = {
  role: 'solo', myId: 0, cfg: null, sim: null, preview: null, runId: 0, lobby: true, menu: false, alive: true,
  reported: false, endShown: false, acc: 0, speed: 1, dumpT: 0, curT: 0, cursors: new Map(), myCur: null, sentCur: '',
  ui: { tool: null, ability: null, sel: null, hover: null, canBuild: false, cursors: [] }, shown: false, panelKey: '',
};
const R = createRenderer(canvas);
const sfx = new Sfx();
addEventListener('pointerdown', () => sfx.unlock());
addEventListener('keydown', () => sfx.unlock());

// ------------------------------------------------------------------ réglages et joueurs
function readCfg(settings = {}) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('crue_cfg') || '{}'); } catch (e) {}
  const src = H_.embedded ? settings : { ...saved, ...Object.fromEntries(QS) };
  return { map: MAPS[src.map] ? src.map : 'vallee', diff: DIFF[src.diff] ? src.diff : 'normal', mode: src.mode === 'infini' ? 'infini' : 'campagne' };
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

// ------------------------------------------------------------------ démarrage
let raf = 0;
function boot(info) {
  S.role = H_.embedded ? info.role : 'solo';
  S.myId = H_.embedded ? info.myId : 0;
  S.cfg = readCfg(info.settings || {});
  H_.on('msg', onMsg);
  H_.on('roster', onRoster);
  if (H_.embedded) H_.signalReady();
  showBriefing();
  if (S.role === 'guest') H_.send('host', { t: 'hi' });
  raf = requestAnimationFrame(loop);
  if (QS.has('debug')) window.__crue = { S, R, sfx, run: (sec) => { for (let i = 0; i < Math.round(sec / DT); i++) S.sim.step(DT); } };
  if (QS.has('autostart') && S.role !== 'guest') setTimeout(startRun, 200);
}

function teardown() {
  if (!S.alive) return;
  S.alive = false; cancelAnimationFrame(raf); sfx.dispose();
}
addEventListener('pagehide', teardown);
function exitToLobby() { if (!H_.embedded) { location.reload(); return; } teardown(); H_.exit(); }

// ------------------------------------------------------------------ écrans
const SEGS = [
  ['map', 'Carte', Object.entries(MAPS).map(([k, m]) => [k, m.name])],
  ['diff', 'Difficulté', [['facile', 'Facile'], ['normal', 'Normale'], ['difficile', 'Difficile']]],
  ['mode', 'Mode', [['campagne', `Campagne · ${WAVES} vagues`], ['infini', 'Sans fin']]],
];
function showBriefing() {
  if (!S.lobby) return;
  const host = S.role !== 'guest';
  S.preview = new Sim({ map: S.cfg.map });
  screenEl.hidden = false;
  screenEl.innerHTML = `<div class="card">
    <h1>CRU<em>E</em></h1>
    <p class="sub">L'ennemi, c'est l'eau. Elle dévale la vallée, ronge les berges et cherche la moindre brèche jusqu'au village.</p>
    <ul class="how">
      <li><b>Pompes</b> et <b>brasiers</b> retirent l'eau et rapportent des pièces ; le <b>givre</b> la fige en glace, les <b>digues</b> la détournent.</li>
      <li>Le courant use le sol : une tour posée au bord d'un torrent finit par tomber avec la berge.</li>
      <li>Trois pouvoirs à recharger : Boule de feu <kbd>F</kbd>, Mur de glace <kbd>G</kbd>, Reflux <kbd>R</kbd>.</li>
    </ul>
    <div class="squad">${squad().map((p) => `<span style="--c:${p.color}" class="${p.ready ? '' : 'wait'}">${esc(p.name)}${p.me ? ' (toi)' : ''}${p.ready ? '' : ' · arrive…'}</span>`).join('')}</div>
    ${SEGS.map(([k, label, opts]) => `<div class="seg"><label>${label}</label><div>${opts.map(([v, t]) => `<button data-k="${k}" data-v="${v}" class="${S.cfg[k] === v ? 'on' : ''}" ${host ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>`).join('')}
    <div class="acts">${host ? '<button class="btn" id="btnGo">Lancer la partie</button>' : '<span class="sub">En attente de l\'hôte…</span>'}${H_.embedded ? '<button class="btn ghost" id="btnExit">Retour au salon</button>' : ''}</div>
  </div>`;
  $('#hud').hidden = true;
  const go = $('#btnGo'); if (go) go.onclick = () => { sfx.unlock(); startRun(); };
  const ex = $('#btnExit'); if (ex) ex.onclick = exitToLobby;
  for (const b of screenEl.querySelectorAll('.seg button')) b.onclick = () => {
    S.cfg[b.dataset.k] = b.dataset.v;
    try { localStorage.setItem('crue_cfg', JSON.stringify(S.cfg)); } catch (e) {}
    sfx.play('click'); showBriefing();
    if (hasGuests()) H_.send('all', { t: 'cfg', cfg: S.cfg });
  };
}
function hideScreen() { screenEl.hidden = true; screenEl.innerHTML = ''; S.menu = false; $('#hud').hidden = false; buildBar(); }

function toggleMenu() {
  if (S.lobby || S.endShown) return;
  if (S.menu) { hideScreen(); return; }
  S.menu = true; screenEl.hidden = false;
  screenEl.innerHTML = `<div class="card"><h2>Pause</h2>
    <p class="sub">${S.role === 'solo' ? 'La crue attend.' : 'La partie continue pour les autres !'}</p>
    <div class="acts"><button class="btn" id="mRes">Reprendre</button>${authority() ? '<button class="btn ghost" id="mAgain">Recommencer</button>' : ''}<button class="btn ghost" id="mExit">${H_.embedded ? 'Retour au salon' : 'Quitter'}</button></div></div>`;
  $('#mRes').onclick = () => hideScreen();
  const a = $('#mAgain'); if (a) a.onclick = () => backToLobby();
  $('#mExit').onclick = exitToLobby;
}

function showEnd() {
  if (S.endShown) return;
  S.endShown = true; S.menu = false;
  const sim = S.sim, won = sim.ph === 'won', held = won ? sim.wave : Math.max(0, sim.wave - 1);
  sfx.play(won ? 'won' : 'defeat');
  screenEl.hidden = false;
  screenEl.innerHTML = `<div class="card"><h2>${won ? 'Le village est sauvé !' : 'Le village est englouti…'}</h2>
    <p class="sub">${MAPS[sim.cfg.map].name} · ${held} vague${held > 1 ? 's' : ''} tenue${held > 1 ? 's' : ''}</p>
    <div class="stats"><div><b>${held}</b>vagues</div><div><b>${Math.round(sim.stats.removed)}</b>m³ retirés</div><div><b>${sim.stats.lost}</b>tours perdues</div></div>
    <ul class="board">${sim.ranking().map((p) => `<li style="--c:${p.color}"><span>${esc(p.name)}</span><span>${Math.round(p.removed)} m³</span></li>`).join('')}</ul>
    <div class="acts">${authority() ? '<button class="btn" id="eAgain">Rejouer</button>' : '<span class="sub">L\'hôte peut relancer une partie.</span>'}${H_.embedded ? '<button class="btn ghost" id="eExit">Retour au salon</button>' : ''}</div></div>`;
  const a = $('#eAgain'); if (a) a.onclick = () => backToLobby();
  const x = $('#eExit'); if (x) x.onclick = exitToLobby;
}

function backToLobby() {
  S.sim = null; S.lobby = true; S.endShown = false; S.menu = false; S.ui.tool = S.ui.ability = S.ui.sel = null;
  if (hasGuests() && authority()) H_.send('all', { t: 'lobby', cfg: S.cfg });
  showBriefing();
}

// ------------------------------------------------------------------ hôte
function startRun() {
  if (S.role === 'guest') return;
  const sim = new Sim({ map: S.cfg.map, diff: S.cfg.diff, endless: S.cfg.mode === 'infini' });
  for (const p of squad()) if (p.ready) sim.addPlayer(p);
  S.sim = sim; S.runId = Date.now(); S.lobby = false; S.endShown = false; S.reported = false; S.acc = 0; S.dumpT = 0; S.speed = 1;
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
    mode: `${MAPS[sim.cfg.map].name} · ${held} vague${held > 1 ? 's' : ''}`,
    players: ranked.map((p, k) => ({ id: p.id, name: p.name, color: p.color, bot: false, rank: k + 1, score: held })),
  });
}

function onRoster() {
  if (!S.alive) return;
  if (S.role === 'guest' && H_.info.role === 'host') {
    // nouvel hôte : la copie locale de la partie devient la référence
    S.role = 'host';
    if (S.sim) { S.sim.auth = true; toast('Tu deviens l\'hôte : la partie continue'); }
  }
  if (S.lobby) { showBriefing(); return; }
  if (S.role !== 'host' || !S.sim) return;
  const ids = new Set(H_.players.map((p) => p.id));
  for (const p of [...S.sim.players]) if (p.id !== S.myId && !ids.has(p.id)) S.sim.removePlayer(p.id);
  for (const p of squad()) if (p.ready && !S.sim.player(p.id) && S.sim.players.length < MAX_PLAYERS) { S.sim.addPlayer(p); H_.send(p.id, { t: 'go', run: S.runId }); sendDump(); }
}

// ------------------------------------------------------------------ commandes
const KINDS = new Set(['build', 'up', 'sell', 'ab', 'skip']);
function cleanCmd(c) {
  if (!c || typeof c !== 'object' || !KINDS.has(c.k)) return null;
  return { k: c.k, type: TOWERS[c.type] ? c.type : undefined, a: ABILITIES[c.a] ? c.a : undefined, x: clamp(c.x | 0, -1, W), y: clamp(c.y | 0, -1, H) };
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
    if (m.t === 'hi') { if (!S.lobby && S.sim) { H_.send(from, { t: 'go', run: S.runId }); sendDump(from); } }
    else if (m.t === 'c' && S.sim) {
      const c = cleanCmd(m.c); if (!c) return;
      const err = S.sim.command(from, c); // `from` vient du Hub : seule identité fiable
      if (err) H_.send(from, { t: 'err', m: err }); else H_.send('all', { t: 'x', id: from, c });
    } else if (m.t === 'cur' && S.sim) S.cursors.set(from, { x: clamp(m.x | 0, 0, W - 1), y: clamp(m.y | 0, 0, H - 1), at: performance.now() });
    return;
  }
  if (from !== H_.info.hostId) return;
  if (m.t === 'go') { S.lobby = false; S.endShown = false; S.runId = m.run; if (!S.sim) { screenEl.hidden = false; screenEl.innerHTML = '<div class="card"><h2>La crue arrive…</h2></div>'; } }
  else if (m.t === 'k' && m.d) {
    if (S.lobby) return;
    if (!S.sim || m.run !== S.simRun) { S.sim = Sim.restore(m.d, { auth: false }); S.simRun = m.run; S.endShown = false; hideScreen(); }
    else S.sim.load(m.d);
  } else if (m.t === 'x' && S.sim && m.c) S.sim.command(m.id, m.c);
  else if (m.t === 'err' && typeof m.m === 'string') refuse(m.m);
  else if (m.t === 'end' && m.d && S.sim) { S.sim.load(m.d); showEnd(); }
  else if (m.t === 'lobby') { S.sim = null; S.lobby = true; S.endShown = false; if (m.cfg) S.cfg = readCfg(m.cfg); showBriefing(); }
  else if (m.t === 'cfg' && m.cfg && S.lobby) { S.cfg = readCfg(m.cfg); showBriefing(); }
  else if (m.t === 'curs' && Array.isArray(m.a)) S.ui.cursors = m.a.filter((c) => c[0] !== S.myId).map(([id, x, y]) => { const p = S.sim && S.sim.player(id); return p ? { x, y, name: p.name, color: p.color } : null; }).filter(Boolean);
}

// ------------------------------------------------------------------ interface
let toastT = 0;
function toast(msg, sec = 2.4) { const t = $('#toast'); t.textContent = msg; t.hidden = false; toastT = sec; }
function banner(big, small) { const b = $('#banner'); b.hidden = true; b.innerHTML = `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}`; void b.offsetWidth; b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => (b.hidden = true), 2600); }

function buildBar() {
  const bar = $('#bar');
  bar.innerHTML = TOWER_IDS.map((k) => `<button class="tool" data-t="${k}" title="${esc(TOWERS[k].name)} : ${esc(TOWERS[k].desc)}"><span class="key">${KEY[k]}</span><span class="ic">${ICON[k]}</span><small>${TOWERS[k].name}</small><small class="cost">${TOWERS[k].cost}</small></button>`).join('')
    + '<span class="sep"></span>'
    + ABILITY_IDS.map((k) => `<button class="tool" data-a="${k}" title="${esc(ABILITIES[k].name)} : ${esc(ABILITIES[k].desc)}"><span class="key">${KEY[k]}</span><span class="ic">${ICON[k]}</span><small>${SHORT[k]}</small><i class="cd"></i></button>`).join('');
  for (const b of bar.querySelectorAll('[data-t]')) b.onclick = () => pickTool(b.dataset.t);
  for (const b of bar.querySelectorAll('[data-a]')) b.onclick = () => pickAbility(b.dataset.a);
  $('#btnSpeed').hidden = S.role !== 'solo';
}
function pickTool(t) { S.ui.ability = null; S.ui.sel = null; $('#panel').hidden = true; S.ui.tool = S.ui.tool === t ? null : t; sfx.play('click'); }
function pickAbility(a) {
  S.ui.tool = null; S.ui.sel = null; $('#panel').hidden = true;
  if (a === 'reflux') { cmd({ k: 'ab', a }); S.ui.ability = null; return; }
  S.ui.ability = S.ui.ability === a ? null : a; sfx.play('click');
}
function canBuild(x, y, type) {
  const s = S.sim, i = idx(x, y);
  if (!s || s.tw[i] || s.map.base[i] || s.map.src[i] || s.money < TOWERS[type].cost) return false;
  return type === 'pompe' || s.d[i] <= (type === 'digue' ? 0.3 : 0.15);
}

function updateHud(dt) {
  const s = S.sim;
  $('#wave').textContent = s.cfg.endless ? `Vague ${s.wave}` : `Vague ${s.wave}/${WAVES}`;
  const tm = $('#timer');
  tm.textContent = s.ph === 'build' ? `Prochaine vague dans ${Math.ceil(s.phT)} s` : s.ph === 'wave' ? `La crue coule encore ${Math.ceil(s.phT)} s` : s.ph === 'final' ? 'Dernière ligne droite !' : '';
  const hp = clamp(s.hp / BASE_HP, 0, 1);
  $('#hpBar').style.width = hp * 100 + '%'; $('#hpTxt').textContent = Math.ceil(Math.max(0, s.hp)); $('.hp').classList.toggle('low', hp < 0.35);
  $('#money').textContent = Math.floor(s.money);
  $('#btnSkip').disabled = s.ph !== 'build';
  const me = s.player(S.myId);
  for (const b of document.querySelectorAll('#bar [data-t]')) { b.classList.toggle('on', S.ui.tool === b.dataset.t); b.classList.toggle('poor', s.money < TOWERS[b.dataset.t].cost); }
  for (const b of document.querySelectorAll('#bar [data-a]')) {
    const a = b.dataset.a, cd = me ? me.cd[a] / ABILITIES[a].cd : 0;
    b.classList.toggle('on', S.ui.ability === a); b.style.setProperty('--cd', cd.toFixed(3));
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').hidden = true;
  // fiche de la tour choisie
  const t = S.ui.sel && s.towers.find((o) => o.id === S.ui.sel), panel = $('#panel');
  if (!t) { if (S.ui.sel) S.ui.sel = null; panel.hidden = true; S.panelKey = ''; return; }
  const p = R.toScreen(t.x, t.y - 0.5); panel.style.left = p.x + 'px'; panel.style.top = p.y + 'px'; panel.hidden = false;
  const cost = upCost(t), key = `${t.id}.${t.lvl}.${s.money >= cost}`;
  if (key === S.panelKey) return;
  S.panelKey = key;
  const owner = s.player(t.owner);
  panel.innerHTML = `<b>${ICON[t.type]} ${TOWERS[t.type].name} · niv. ${t.lvl}</b><p>${esc(TOWERS[t.type].desc)}${owner && owner.id !== S.myId ? ` <i>(posée par ${esc(owner.name)})</i>` : ''}</p>
    <div class="row">${t.lvl < 3 ? `<button class="btn small" id="pUp" ${s.money >= cost ? '' : 'disabled'}>Améliorer · ${cost} <kbd>U</kbd></button>` : '<button class="btn small" disabled>Niveau max</button>'}<button class="btn small ghost" id="pSell">Vendre +${sellValue(t)} <kbd>V</kbd></button></div>`;
  const u = $('#pUp'); if (u) u.onclick = () => cmd({ k: 'up', x: t.x, y: t.y });
  $('#pSell').onclick = () => { cmd({ k: 'sell', x: t.x, y: t.y }); S.ui.sel = null; };
}

function onEvent(e) {
  R.fx(e, S.sim);
  const mine = e.pid === S.myId;
  switch (e.k) {
    case 'wave': banner(`Vague ${e.n}`, e.surge ? 'Rupture de barrage en approche !' : e.rain ? 'Un orage éclate sur la vallée' : ''); sfx.play('wave'); break;
    case 'cleared': toast(`Les sources se taisent : +${e.bonus} pièces`); sfx.play('cleared'); break;
    case 'skip': toast(`Vague avancée : +${e.bonus} pièces`); break;
    case 'build': if (mine) sfx.play('build'); break;
    case 'up': if (mine) sfx.play('up'); break;
    case 'sell': if (mine) sfx.play('sell'); break;
    case 'shot': sfx.play('shot'); break;
    case 'steam': sfx.play('steam'); break;
    case 'frost': sfx.play('frost'); break;
    case 'boom': sfx.play('boom'); break;
    case 'reflux': sfx.play('reflux'); banner('Reflux !', 'L\'eau remonte vers les sources'); break;
    case 'lost': sfx.play('lost'); toast(`${TOWERS[e.type].name} perdue : ${WHY[e.why] || 'emportée'}`); break;
    case 'hit': sfx.play('hit'); break;
  }
}

// ------------------------------------------------------------------ entrées
function hoverAt(e) {
  const c = R.cellAt(e.clientX, e.clientY);
  S.ui.hover = c;
  if (c) S.myCur = c;
}
canvas.addEventListener('pointermove', hoverAt);
canvas.addEventListener('pointerleave', () => (S.ui.hover = null));
canvas.addEventListener('pointerdown', (e) => {
  if (!S.sim || S.lobby || S.menu || S.endShown) return;
  hoverAt(e);
  const c = S.ui.hover;
  if (e.button === 2) { S.ui.tool = S.ui.ability = S.ui.sel = null; return; }
  if (!c) return;
  if (S.ui.tool) { S.lastDrag = c.x + ',' + c.y; cmd({ k: 'build', type: S.ui.tool, x: c.x, y: c.y }); if (e.pointerType === 'touch' && S.ui.tool !== 'digue') S.ui.tool = null; return; }
  if (S.ui.ability) { cmd({ k: 'ab', a: S.ui.ability, x: c.x, y: c.y }); S.ui.ability = null; return; }
  const t = S.sim.towerAt(c.x, c.y); S.ui.sel = t ? t.id : null; S.panelKey = '';
  if (t) sfx.play('click');
});
// glisser avec une digue : un muret d'un trait
canvas.addEventListener('pointermove', (e) => {
  if (!(e.buttons & 1) || S.ui.tool !== 'digue' || !S.ui.hover || !S.sim) return;
  const c = S.ui.hover, key = c.x + ',' + c.y;
  if (key !== S.lastDrag && canBuild(c.x, c.y, 'digue')) { S.lastDrag = key; cmd({ k: 'build', type: 'digue', x: c.x, y: c.y }); }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (!S.sim || S.lobby) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (S.ui.tool || S.ui.ability || S.ui.sel) { S.ui.tool = S.ui.ability = S.ui.sel = null; } else toggleMenu(); return; }
  if (S.menu || S.endShown) return;
  if (k === 'm') { DDVolume.toggle(['fx']); return; }
  const tool = TOWER_IDS.find((t) => KEY[t] === k); if (tool) { pickTool(tool); return; }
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
$('#btnSet').innerHTML = DDVolume.ICON;
DDVolume.panel($('#btnSet'), {
  kinds: ['fx'], accent: '#2fd4c4', hint: 'Touche <kbd>M</kbd> : couper ou remettre le son.', test: () => sfx.play('build'),
  sections: [{ title: 'Commandes', items: [{ keys: [
    ['Choisir une tour : digue, pompe, brasier, givre', '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd>'],
    ['Poser (glisser pour un muret de digues)', 'clic gauche'],
    ['Annuler', 'clic droit ou <kbd>Échap</kbd>'],
    ['Améliorer · vendre la tour choisie', '<kbd>U</kbd> · <kbd>V</kbd>'],
    ['Boule de feu · Mur de glace · Reflux', '<kbd>F</kbd> <kbd>G</kbd> <kbd>R</kbd>'],
    ['Lancer la vague tout de suite', '<kbd>Espace</kbd>'],
    ['Pause', '<kbd>Échap</kbd>'],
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
  } else if ((sim.ph === 'won' || sim.ph === 'lost') && !S.endShown) showEnd(); // arrivé après la fin
  // curseurs partagés : l'invité envoie le sien à l'hôte, l'hôte les renvoie tous 6 fois par seconde
  if ((S.curT -= dt) <= 0 && H_.embedded) {
    S.curT = 1 / 6;
    if (S.role === 'guest') { const k = S.myCur ? `${S.myCur.x},${S.myCur.y}` : ''; if (k && k !== S.sentCur) { S.sentCur = k; H_.send('host', { t: 'cur', x: S.myCur.x, y: S.myCur.y }); } }
    else if (hasGuests()) {
      if (S.myCur) S.cursors.set(S.myId, { ...S.myCur, at: performance.now() });
      const a = [...S.cursors].filter(([, c]) => performance.now() - c.at < 8000).map(([id, c]) => [id, c.x, c.y]);
      H_.send('all', { t: 'curs', a });
      S.ui.cursors = a.filter((c) => c[0] !== S.myId).map(([id, x, y]) => { const p = sim.player(id); return p ? { x, y, name: p.name, color: p.color } : null; }).filter(Boolean);
    }
  }
  const h = S.ui.hover;
  S.ui.canBuild = !!(h && S.ui.tool && canBuild(h.x, h.y, S.ui.tool));
  R.draw(sim, S.ui, dt);
  updateHud(dt);
  // le bruit de l'eau suit ce qui coule
  let flowing = 0; for (let i = 0; i < W * H; i += 3) flowing += sim.fl[i] + sim.fr[i] + sim.fu[i] + sim.fdn[i];
  sfx.setWater(flowing / 60);
}

// démarrage une fois tout le module lu
if (H_.embedded) H_.on('init', boot); else boot({});
