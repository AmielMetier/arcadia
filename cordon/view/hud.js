// CRS vs Manifs — interface par-dessus la 3D : jauge de tension, vague et crédits, barre de section (formations, ordre, charge, grenades),
// noms des chefs, annonces, fil des événements, armurerie entre les vagues ; et les écrans (accueil, pause, fin) en HTML.
import { FORMS, SHOP, SHOP_KEYS, PF, shopCost } from '../engine/sim.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s) => document.querySelector(s);
const FORM_ICON = ['▬', '▲', '●', '┃'];
const FORM_NAME = ['Ligne', 'Coin', 'Cercle', 'Colonne'];
const SHOP_ICON = { agent: '👮', casque: '⛑️', bouclier: '🛡️', lacry: '💨', citerne: '🚒', renfort: '🕊️' };

export class HUD {
  constructor(h) {
    this.h = h; // { form(f), hold(b), buy(k), ready(b) }
    this.root = $('#hud'); this.top = $('#top'); this.labels = $('#labels'); this.squad = $('#squadbar');
    this.bannerEl = $('#banner'); this.feedEl = $('#feed'); this.promptEl = $('#prompt'); this.toastEl = $('#toast'); this.shopEl = $('#shop'); this.stickEl = $('#stick');
    this.bubbleEl = $('#bubbles'); this.bubbles = new Map();
    this.cineEl = $('#cine'); this.capEl = $('#cineCap'); this.capT = 0;
    this.tags = new Map(); this.bannerT = 0; this.toastT = 0; this.sigTop = ''; this.sigSq = ''; this.sigShop = '';
    this.squad.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.f !== undefined) this.h.form(+b.dataset.f);
      else if (b.dataset.o === 'hold') this.h.hold();
    });
    this.shopEl.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.k) this.h.buy(b.dataset.k); else if (b.id === 'btnReady') this.h.ready();
    });
  }
  show(on) { this.root.hidden = !on; }
  banner(html, dur = 1.8, cls = '') {
    const b = this.bannerEl; b.innerHTML = html; b.className = 'banner ' + cls; b.hidden = false;
    void b.offsetWidth; b.classList.add('in'); this.bannerT = dur;
  }
  toast(msg, dur = 2.5) { this.toastEl.textContent = msg; this.toastEl.hidden = false; this.toastT = dur; }
  feed(html) {
    const d = document.createElement('div'); d.className = 'fi'; d.innerHTML = html;
    this.feedEl.prepend(d);
    while (this.feedEl.children.length > 5) this.feedEl.lastChild.remove();
    setTimeout(() => d.classList.add('out'), 4200); setTimeout(() => d.remove(), 5000);
  }

  // bulle au-dessus d'un manifestant (key 'c<id>') ou d'un chef (key 'p<id>')
  say(key, text, kind = '', dur = 2.2) {
    let b = this.bubbles.get(key);
    if (!b) {
      if (this.bubbles.size >= 9) { const [k0, b0] = this.bubbles.entries().next().value; b0.el.remove(); this.bubbles.delete(k0); }
      b = { el: document.createElement('div') }; this.bubbleEl.appendChild(b.el); this.bubbles.set(key, b);
    }
    b.el.className = 'bub ' + kind; b.el.textContent = text; b.t = dur; b.el.style.opacity = '';
  }
  // onomatopée de bande dessinée posée dans le décor (x, y, z), qui grossit puis s'envole
  pop(x, y, z, text, cls = '') {
    if (!this.pops) this.pops = [];
    if (this.pops.length > 14) { const o = this.pops.shift(); o.el.remove(); }
    const el = document.createElement('div'); el.className = 'pow ' + cls; el.textContent = text;
    el.style.setProperty('--r', ((Math.random() - 0.5) * 24).toFixed(0) + 'deg');
    this.bubbleEl.appendChild(el);
    this.pops.push({ el, x, y, z, t: 0 });
  }
  drawBubbles(v, dt, toScreen) {
    if (this.pops) this.pops = this.pops.filter((o) => {
      o.t += dt; if (o.t > 0.9) { o.el.remove(); return false; }
      const s = toScreen(o.x, o.y + o.t * 1.2, o.z), k = o.t < 0.12 ? 0.4 + o.t / 0.12 * 0.8 : 1.2 - (o.t - 0.12) * 0.25;
      o.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%) rotate(var(--r)) scale(${k.toFixed(2)})`;
      o.el.style.opacity = o.t > 0.6 ? String(1 - (o.t - 0.6) / 0.3) : '1';
      return true;
    });
    for (const [key, b] of this.bubbles) {
      b.t -= dt;
      const id = +key.slice(1), o = key[0] === 'c' ? v.crowd.find((c) => c.id === id) : v.players.find((p) => p.id === id);
      if (b.t <= 0 || !o) { b.el.remove(); this.bubbles.delete(key); continue; }
      const s = toScreen(o.x, (o.y || 0) + (key[0] === 'p' && o.fl & PF.TRUCK ? 5 : 2.9), o.z);
      b.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -100%) scale(${b.t < 0.25 ? b.t / 0.25 : 1})`;
      b.el.hidden = s.behind;
    }
  }

  // cinématique : bandes noires, sous-titres (who : qui parle ; radio : grésille)
  cine(on) { this.cineEl.hidden = !on; document.body.classList.toggle('intro', !!on); if (!on) { this.capEl.innerHTML = ''; this.capT = 0; } }
  caption(who, text, radio = false, dur = 2.2) { this.capEl.className = 'cap' + (radio ? ' radio' : ''); this.capEl.innerHTML = `<b>${esc(who)}</b>${esc(text)}`; this.capT = dur; }

  update(v, dt, { toScreen, input, myId, mine }) {
    if ((this.capT -= dt) <= 0 && this.capEl.innerHTML) this.capEl.innerHTML = '';
    this.drawBubbles(v, dt, toScreen);
    if ((this.bannerT -= dt) <= 0 && !this.bannerEl.hidden) { this.bannerEl.classList.remove('in'); if (this.bannerT < -0.4) this.bannerEl.hidden = true; }
    if ((this.toastT -= dt) <= 0) this.toastEl.hidden = true;
    const me = v.me;
    // haut : tension, vague, crédits
    const ten = Math.round(v.ten), hot = ten >= 75 ? 'hot' : ten >= 45 ? 'warm' : '';
    const ph = v.ph === 'break' ? `<span class="ph">Armurerie · ${Math.ceil(v.pt)} s</span>` : v.ph === 'wave' ? `<span class="ph">${v.left} manifestant${v.left > 1 ? 's' : ''}</span>` : '';
    const sigTop = `${ten}|${v.w}|${v.cr}|${ph}`;
    if (sigTop !== this.sigTop) {
      this.sigTop = sigTop;
      this.top.innerHTML = `<div class="ten ${hot}"><b>Tension</b><span class="bar"><i style="width:${ten}%"></i></span><em>${ten}%</em></div>
        <div class="wv"><b>Vague ${Math.max(1, v.w)}</b>${ph}</div><div class="cr" title="Crédits de l'armurerie">💶 <b>${v.cr}</b></div>`;
    }
    // barre de section
    if (me) {
      const truck = me.fl & PF.TRUCK, hold = me.fl & PF.HOLD;
      const sig = `${me.form}|${hold}|${me.ccd}|${me.gas}|${truck}|${input.mode}`;
      if (sig !== this.sigSq) {
        this.sigSq = sig;
        const kb = (k) => (input.mode === 'touch' ? '' : `<kbd>${k}</kbd>`);
        this.squad.innerHTML = `<div class="forms">${FORMS.map((f, i) => `<button data-f="${i}" class="${me.form === i ? 'sel' : ''}" title="${FORM_NAME[i]} (${i + 1})">${kb(i + 1)}<span>${FORM_ICON[i]}</span><small>${FORM_NAME[i]}</small></button>`).join('')}</div>
          <button data-o="hold" class="ord ${hold ? 'sel' : ''}" title="Tenir la position / suivre (R)">${kb('R')}<span>${hold ? '⚓' : '👣'}</span><small>${hold ? 'Tenir' : 'Suivre'}</small></button>
          <div class="cd ${me.ccd > 0 ? 'off' : ''}" title="Charger (C)">${kb('C')}<span>⚡</span><small>${me.ccd > 0 ? me.ccd + ' s' : 'Charge'}</small></div>
          <div class="cd ${me.gas > 0 ? '' : 'off'}" title="Grenade fumigène (G)">${kb('G')}<span>💨</span><small>× ${me.gas}</small></div>`;
      }
      this.squad.hidden = false;
    } else this.squad.hidden = true;
    // noms des chefs
    const seen = new Set();
    for (const p of v.players) {
      seen.add(p.id);
      let t = this.tags.get(p.id);
      if (!t) { t = document.createElement('div'); t.className = 'tag'; this.labels.appendChild(t); this.tags.set(p.id, t); }
      const s = toScreen(p.x, p.fl & PF.TRUCK ? 4.8 : 2.35, p.z);
      const html = `${p.id === myId ? '▼ ' : ''}${esc(p.name)}${p.fl & PF.CARRY ? ' 🔗' : ''}${p.fl & PF.STUN ? ' 💫' : ''}`;
      if (t._h !== html) { t.innerHTML = html; t._h = html; }
      t.style.setProperty('--c', p.color);
      t.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -100%)`;
      t.classList.toggle('me', p.id === myId);
      t.hidden = s.behind;
    }
    for (const [id, t] of this.tags) if (!seen.has(id)) { t.remove(); this.tags.delete(id); }
    // armurerie
    if (v.ph === 'break') this.drawShop(v, myId); else if (!this.shopEl.hidden) { this.shopEl.hidden = true; this.sigShop = ''; }
    this.promptEl.innerHTML = v.ph === 'break' ? '' : promptFor(v, me, input.mode, mine);
    this.promptEl.hidden = !this.promptEl.innerHTML;
    const st = input.stick();
    if (st) {
      this.stickEl.hidden = false;
      const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy), k = d > 55 ? 55 / d : 1;
      this.stickEl.style.left = st.ox + 'px'; this.stickEl.style.top = st.oy + 'px';
      this.stickEl.firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    } else this.stickEl.hidden = true;
  }

  drawShop(v, myId) {
    const me = v.players.find((p) => p.id === myId), ready = me && me.fl & PF.READY;
    const nReady = v.players.filter((p) => p.fl & PF.READY).length;
    const sim = { lv: v.lv, renforts: v.rf };
    const sig = `${v.cr}|${JSON.stringify(v.lv)}|${v.rf}|${ready}|${nReady}|${Math.ceil(v.pt)}`;
    if (sig === this.sigShop) return;
    this.sigShop = sig;
    this.shopEl.hidden = false;
    this.shopEl.innerHTML = `<div class="sh"><h2>Armurerie</h2><span>Crédits de toute l'équipe : <b>💶 ${v.cr}</b></span><span class="t">Vague ${v.w + 1} dans <b>${Math.ceil(v.pt)} s</b></span></div>
      <div class="cards">${SHOP_KEYS.map((k) => {
        const c = shopCost(sim, k), lv = k === 'renfort' ? 0 : v.lv[k] || 0, max = SHOP[k].cost ? SHOP[k].cost.length : 0;
        const dots = max ? `<span class="lv">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>` : '';
        return `<button data-k="${k}" ${c == null || c > v.cr ? 'disabled' : ''}><span class="ic">${SHOP_ICON[k]}</span><b>${SHOP[k].name}</b><small>${SHOP[k].desc}</small>${dots}<em>${c == null ? 'Au maximum' : `💶 ${c}`}</em></button>`;
      }).join('')}</div>
      <div class="sf"><button id="btnReady" class="btn ${ready ? 'ghost' : 'go'}">${ready ? 'Pas encore' : 'Prêts !'}</button><span>${nReady} / ${v.players.length} prêt${nReady > 1 ? 's' : ''} · la vague part quand tout le monde l'est</span></div>`;
  }

  clearTags() { if (this.pops) { for (const o of this.pops) o.el.remove(); this.pops = []; } for (const b of this.bubbles.values()) b.el.remove(); this.bubbles.clear(); for (const t of this.tags.values()) t.remove(); this.tags.clear(); this.sigTop = this.sigSq = this.sigShop = ''; }
}

const K = (mode, k, pad, touch) => (mode === 'touch' ? `<kbd class="t">${touch}</kbd>` : mode === 'pad' ? `<kbd class="p">${pad}</kbd>` : `<kbd>${k}</kbd>`);
function promptFor(v, me, mode, mine) {
  if (!me || v.ph === 'over') return '';
  const E = K(mode, 'E', 'A', '✋');
  if (me.fl & PF.TRUCK) return `🚒 ${K(mode, 'ZQSD', 'stick', '🕹️')} conduire · ${K(mode, 'clic maintenu', 'RT', '💦')} arroser où tu vises · ${E} descendre`;
  if (me.fl & PF.STUN) return '💫 Touché ! Tu reprends tes esprits…';
  if (me.fl & PF.CARRY) return mine.nearVan ? `${E} <b>embarquer</b> dans le fourgon` : `🔗 Ramène-le au <b>fourgon</b> (à gauche, derrière la ligne) · ${E} pour le lâcher`;
  if (mine.down) return `${E} <b>interpeller</b> le casseur à terre`;
  if (mine.truck) return `${E} prendre le <b>camion à eau</b>`;
  if (v.ph === 'count' || (v.ph === 'wave' && v.w === 1 && v.pt < 14)) {
    return `${K(mode, 'clic', 'RT', '🛡️')} <b>pousser</b> au bouclier · ${K(mode, 'clic droit', 'X', '🥢')} <b>matraque</b> (les casseurs, en noir) · ${K(mode, '1-4', 'croix', '')} formations · ${K(mode, 'R', 'RB', '')} tenir · ${K(mode, 'C', 'Y', '⚡')} charger · ${K(mode, 'G', 'LB', '💨')} fumigène`;
  }
  return '';
}

// ------------------------------------------------------------------ écrans
const LEVEL = { facile: 'Facile', normal: 'Moyen', expert: 'Difficile' };
const SEGS = [['bots', 'Chefs IA', [[0, '0'], [1, '1'], [2, '2'], [3, '3']]], ['level', 'Niveau des chefs IA', [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']]]];
export function briefingHtml({ role, squad, cfg, embedded, bots }) {
  const host = role !== 'guest';
  const list = squad.map((p) => `<li style="--c:${esc(p.color)}"><i></i>${esc(p.name)}${p.me ? ' <small>(toi)</small>' : ''}${p.ready ? '' : ' <small>arrive…</small>'}</li>`).join('')
    + (bots > 0 ? `<li class="bot"><i></i>${bots} chef${bots > 1 ? 's' : ''} IA <small>(${LEVEL[cfg.level] || 'Moyen'})</small></li>` : '');
  const segs = !embedded && host ? `<div class="segs">${SEGS.map(([k, label, opts]) => `<div class="seg"><span>${label}</span><div>${opts.map(([v, t]) =>
    `<button data-k="${k}" data-v="${v}" class="${String(cfg[k]) === String(v) ? 'sel' : ''}">${t}</button>`).join('')}</div></div>`).join('')}</div>` : '';
  return `<div class="brief">
    <h1 class="logo">CRS <span>VS MANIFS</span></h1>
    <p class="sub">Ils veulent la sieste pour tous, des croissants gratuits et la fin du lundi. Toi, tu as un bouclier, une section de CRS et une avenue à tenir. Repousse la foule (elle vole très bien), embarque les casseurs, arrose tout le monde… mais pas de bavure : à 100 % de tension, c'est fini.</p>
    <div class="cols">
      <div><h3>Les chefs CRS</h3><ul class="squad">${list}</ul>${segs}</div>
      <div class="ctrl"><h3>Commandes</h3>
        <p><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> marcher · la <b>souris</b> vise · tes agents suivent en formation</p>
        <p><kbd>clic</kbd> ou <kbd>Espace</kbd> <b>pousser au bouclier</b> : la foule recule, sans casse</p>
        <p><kbd>clic droit</kbd> ou <kbd>F</kbd> <b>matraque</b> : trois coups mettent un casseur (en noir) à terre. Sur un pacifique, c'est une bavure</p>
        <p><kbd>E</kbd> <b>interpeller</b> un casseur à terre, puis <kbd>E</kbd> au <b>fourgon</b> · <kbd>E</kbd> près du <b>camion à eau</b> pour le conduire</p>
        <p><kbd>1</kbd>–<kbd>4</kbd> ligne, coin, cercle, colonne · <kbd>R</kbd> tenir la position / suivre · <kbd>C</kbd> charger · <kbd>G</kbd> fumigène</p>
        <p>🛡️ Un agent qui fait face à la foule arrête les projectiles avec son bouclier : gare aux casseurs qui prennent de côté</p>
        <p class="alt">Manette : stick gauche bouger, stick droit viser, RT pousser, X matraque, A agir, Y charger, LB fumigène, RB tenir, croix formations · Au doigt : joystick à gauche, boutons à droite</p>
      </div>
    </div>
    <div class="btns">${host ? '<button class="btn go" id="btnGo">En position !</button>' : '<p class="wait">L\'hôte va lancer la partie…</p>'}${embedded ? '<button class="btn ghost" id="btnExit">Retour au salon</button>' : ''}</div>
  </div>`;
}

export function endHtml({ wave, stats, ranking, canReplay, embedded, reason }) {
  const held = Math.max(0, wave - 1);
  return `<div class="end">
    <h1 class="logo small">${reason === 'host' ? 'Partie interrompue' : 'La ligne a cédé'}</h1>
    ${reason === 'host' ? '<p class="sub">La liaison avec l\'hôte a été perdue.</p>' : `<p class="sub">Vous avez tenu <b>${held} vague${held > 1 ? 's' : ''}</b> · ${stats.arrests} interpellation${stats.arrests > 1 ? 's' : ''} · ${stats.dispersed} manifestants rentrés chez eux · ${stats.breaches} percée${stats.breaches > 1 ? 's' : ''} · ${stats.bavures} bavure${stats.bavures > 1 ? 's' : ''}</p>`}
    <table class="stats"><thead><tr><th></th><th>Chef</th><th>Interpellations</th><th>Bavures</th></tr></thead><tbody>
      ${ranking.map((p, k) => `<tr class="${p.me ? 'me' : ''}"><td>${k + 1}</td><td><i style="--c:${esc(p.color)}"></i>${esc(p.name)}${p.bot ? ' <small>IA</small>' : ''}</td><td>${p.arrests}</td><td>${p.bav}</td></tr>`).join('')}
    </tbody></table>
    <div class="btns">${canReplay ? '<button class="btn go" id="btnAgain">Rejouer</button>' : '<p class="wait">L\'hôte peut relancer une partie.</p>'}${embedded ? '<button class="btn ghost" id="btnExit">Retour au salon</button>' : ''}</div>
  </div>`;
}

export function menuHtml({ solo, embedded }) {
  return `<div class="menu"><h2>${solo ? 'Pause' : 'Menu'}</h2>
    <button class="btn go" id="btnResume">Reprendre</button>
    <button class="btn" id="btnSettings">⚙️ Réglages</button>
    <button class="btn ghost" id="btnQuit">${embedded ? 'Retour au salon' : 'Quitter la partie'}</button></div>`;
}
