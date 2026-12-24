// CRS vs Manifs — l'interface : patience du préfet (il téléphone), mission et boss, points et série, capacités, équipiers,
// bulles et onomatopées posées dans le décor, carton de mission, choix d'une amélioration ; et les écrans en HTML.
import { PF, comboMult } from '../engine/sim.js';
import { PERKS, QUARTIERS, MISSIONS, BOSSES, missionOf } from '../engine/missions.js';
import { ICON, KEYMOUSE, prefet } from './icones.js';
import { CONSEILS } from './textes.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), $ = (s) => document.querySelector(s);
const nb = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, ' ');
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
// n'écrit dans la page que ce qui a changé
const put = (n, html) => { if (n._h !== html) { n._h = html; n.innerHTML = html; } };

export class HUD {
  constructor(h) {
    this.h = h; this.root = $('#hud'); this.world = $('#world'); this.tags = new Map(); this.bubbles = new Map(); this.pops = []; this.capT = this.toastT = this.sayT = 0; this.shown = 0; this.bump = 0;
    $('#abil').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-o]'); if (b) { e.preventDefault(); e.stopPropagation(); this.h.hold(); } });
    $('#perks').addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) this.h.choose(b.dataset.k); });
  }
  show(on) { this.root.hidden = !on; }
  toast(msg, dur = 2.4) { const t = $('#toast'); t.textContent = msg; t.hidden = false; this.toastT = dur; }
  // le préfet parle dans sa bulle
  prefet(text, dur = 2.8) { const b = $('#phone'); b.textContent = text; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in'); this.sayT = dur; }
  hurt() { const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  // carton de mission ; moved : on change de quartier (volet noir)
  title(n, q, moved) {
    const m = missionOf(n), Q = QUARTIERS[q], c = $('#card');
    c.className = 'card' + (moved ? ' wipe' : '') + (m.boss ? ' boss' : '');
    c.innerHTML = `<div class="cw"><p class="where">${esc(Q.nom)}<i></i>${esc(Q.heure)}</p><h2>${esc(m.titre)}</h2><p class="goal">${esc(m.but)}</p><p class="tip">${esc(m.astuce)}</p><span class="num">${m.lap ? `Tour ${m.lap + 1}, ` : ''}mission ${m.i + 1} sur ${MISSIONS.length}</span></div>`;
    c.hidden = false; void c.offsetWidth; c.classList.add('in'); clearTimeout(this.cT); this.cT = setTimeout(() => { c.classList.remove('in'); this.cT = setTimeout(() => { c.hidden = true; }, 350); }, 3000);
  }
  bossCard(k) { const B = BOSSES[k], c = $('#card'); c.className = 'card boss name'; c.innerHTML = `<div class="cw"><h2>${esc(B.nom)}</h2><p class="goal">${esc(B.sous)}</p></div>`; c.hidden = false; void c.offsetWidth; c.classList.add('in'); clearTimeout(this.cT); this.cT = setTimeout(() => { c.classList.remove('in'); this.cT = setTimeout(() => { c.hidden = true; }, 350); }, 2100); }
  big(text, cls = '', dur = 1.3) { const b = $('#big'); b.className = 'big ' + cls; b.textContent = text; b.hidden = false; void b.offsetWidth; b.classList.add('in'); clearTimeout(this.bT); this.bT = setTimeout(() => { b.hidden = true; }, dur * 1000); }

  // bulle au-dessus de quelqu'un : 'c<n°>' dans la foule, 'p<n°>' un chef, 'b' le boss
  say(key, text, kind = '', dur = 2) {
    let b = this.bubbles.get(key);
    if (!b) { if (this.bubbles.size >= 6) { const [k, o] = this.bubbles.entries().next().value; o.el.remove(); this.bubbles.delete(k); } b = { el: el('') }; this.world.append(b.el); this.bubbles.set(key, b); }
    b.el.className = 'bub ' + kind; b.el.textContent = text; b.t = dur; b.a = 0;
  }
  pop(x, y, z, text, cls = '') { if (this.pops.length > 16) this.pops.shift().el.remove(); const n = el('pow ' + cls); n.textContent = text; this.world.append(n); this.pops.push({ el: n, x, y, z, t: 0, r: (Math.random() - 0.5) * 16, d: /pts/.test(cls) ? 1.1 : 0.7 }); }
  drawWorld(v, dt, at) {
    this.pops = this.pops.filter((o) => { o.t += dt; if (o.t > o.d) { o.el.remove(); return false; } const s = at(o.x, o.y + o.t * 1.4, o.z), k = o.t < 0.09 ? 0.5 + o.t / 0.09 * 0.75 : Math.max(1, 1.25 - (o.t - 0.09) * 2.4); o.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-50%) rotate(${o.r.toFixed(1)}deg) scale(${k.toFixed(2)})`; o.el.style.opacity = Math.min(1, (o.d - o.t) * 5).toFixed(2); return true; });
    for (const [key, b] of this.bubbles) { b.t -= dt; b.a += dt; const id = +key.slice(1), o = key === 'b' ? v.boss : key[0] === 'c' ? v.crowd.find((c) => c.id === id) : v.players.find((p) => p.id === id); if (b.t <= 0 || !o) { b.el.remove(); this.bubbles.delete(key); continue; } const s = at(o.x, (o.y || 0) + (key === 'b' ? 6.6 : key[0] === 'p' && o.fl & PF.TRUCK ? 4.8 : 2.75), o.z), k = Math.min(1, b.a * 9, b.t * 7); b.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%) scale(${k.toFixed(2)})`; }
    const seen = new Set(); for (const p of v.players) { if (p.me) continue; seen.add(p.id); let t = this.tags.get(p.id); if (!t) { t = el('tag'); this.world.append(t); this.tags.set(p.id, t); } put(t, esc(p.name)); t.style.setProperty('--c', p.color); const s = at(p.x, p.fl & PF.TRUCK ? 4.4 : 2.5, p.z); t.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`; } for (const [id, t] of this.tags) if (!seen.has(id)) { t.remove(); this.tags.delete(id); }
  }

  cine(on) { $('#cine').hidden = !on; document.body.classList.toggle('intro', !!on); if (!on) $('#cineCap').innerHTML = ''; }
  caption(who, text, radio = false, dur = 2.2) { const c = $('#cineCap'); c.className = 'cap' + (radio ? ' radio' : ''); c.innerHTML = `<b>${esc(who)}</b>${esc(text)}`; this.capT = dur; }

  update(v, dt, { at, input, hints }) {
    if ((this.capT -= dt) <= 0 && this.capT > -1) $('#cineCap').innerHTML = ''; if ((this.toastT -= dt) <= 0) $('#toast').hidden = true; if ((this.sayT -= dt) <= 0) $('#phone').classList.remove('in');
    this.drawWorld(v, dt, at); const me = v.me, pat = Math.round(v.pat), mood = pat > 60 ? 0 : pat > 28 ? 1 : 2, m = missionOf(Math.max(1, v.w));
    put($('#face'), prefet(mood)); $('#pref').className = 'pref m' + mood; $('#patBar').style.width = pat + '%'; put($('#patTxt'), String(pat));
    // mission : but, avancement ; ou la vie du boss
    const boss = v.boss && v.ph === 'wave' ? v.boss : null, obj = v.obj && v.obj.k === 'vol' && v.ph === 'wave' ? `${v.obj.stock} croissant${v.obj.stock > 1 ? 's' : ''} sur ${v.obj.max}` : v.obj && v.obj.k === 'vip' && v.obj.block && v.ph === 'wave' ? 'La voiture est bloquée !' : '';
    $('#mis').className = 'mis' + (boss ? ' boss' : ''); put($('#misT'), boss ? esc(BOSSES[boss.k].nom) : esc(m.but)); put($('#misS'), boss ? '' : obj || `Mission ${m.i + 1} sur ${MISSIONS.length}`); $('#misB').style.width = (boss ? boss.hp / boss.max * 100 : v.pg * 100).toFixed(1) + '%';
    // points (le compteur rattrape), série
    if (me) {
      this.shown += (me.score - this.shown) * Math.min(1, dt * 9); if (Math.abs(me.score - this.shown) < 1) this.shown = me.score; put($('#pts'), nb(this.shown)); const mu = comboMult(me.combo), c = $('#combo');
      c.hidden = mu < 2; put(c, `<b>×${mu}</b><span>${me.combo} d'affilée</span><i style="width:${Math.min(100, me.comboT / 4.5 * 100).toFixed(0)}%"></i>`); c.className = 'combo x' + mu; if (me.combo > this.lastC) { c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; } this.lastC = me.combo;
    }
    put($('#team'), v.players.length > 1 ? [...v.players].sort((a, b) => b.score - a.score).map((p) => `<li style="--c:${esc(p.color)}"${p.me ? ' class="me"' : ''}><i></i><span>${esc(p.name)}</span><b>${nb(p.score)}</b></li>`).join('') : '');
    // capacités
    const ab = $('#abil'); ab.hidden = !me || v.ph === 'break' || v.ph === 'over';
    if (me && !ab.hidden) {
      const tr = me.fl & PF.TRUCK, ca = me.fl & PF.CARRY, pad = input.mode === 'pad', key = (k, p) => (input.mode === 'touch' ? '' : `<kbd>${pad ? p : k}</kbd>`), one = (id, ic, name, k, p, cd = 0, o = {}) => `<div class="ab ${cd > 0.01 ? 'cool' : ''} ${o.cls || ''}" ${o.attr || ''} style="--p:${(cd * 100).toFixed(0)}%">${ICON[ic]}${o.n !== undefined ? `<em>${o.n}</em>` : ''}${key(k, p)}<small>${name}</small></div>`;
      put(ab, tr ? one('w', 'truck', 'Arroser', KEYMOUSE.l, 'RT', 0, { n: v.tr.water }) + one('e', 'follow', 'Descendre', 'E', 'A') : one('b', ca ? 'throw' : 'bash', ca ? 'Lancer' : 'Bouclier', KEYMOUSE.l, 'RT', 0, { cls: ca ? 'hot' : '' }) + one('d', 'dash', 'Percée', 'Espace', 'B', me.dashCd) + one('g', 'grab', 'Attraper', KEYMOUSE.r, 'A', 0, { cls: hints.grab ? 'hot' : ca ? 'off' : '' }) + one('c', 'charge', 'Charge', 'C', 'Y', me.chargeCd) + one('f', 'gas', 'Fumigène', 'F', 'LB', 0, { n: me.gas, cls: me.gas ? '' : 'off' }) + one('h', me.fl & PF.HOLD ? 'hold' : 'follow', me.fl & PF.HOLD ? 'Tenir' : 'Suivre', 'R', 'RB', 0, { attr: 'data-o="1"', cls: me.fl & PF.HOLD ? 'on' : '' }));
    }
    put($('#hint'), v.ph === 'wave' && hints.text ? hints.text : ''); this.drawPerks(v, me, input);
    const st = input.stick(), S = $('#stick'); S.hidden = !st; if (st) { const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy), k = d > 55 ? 55 / d : 1; S.style.left = st.ox + 'px'; S.style.top = st.oy + 'px'; S.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`; }
  }
  drawPerks(v, me, input) {
    const P = $('#perks'); if (v.ph !== 'break' || !me) { P.hidden = true; P._k = ''; return; } P.hidden = false;
    const ready = me.fl & PF.READY, next = missionOf(v.w + 1), sig = v.w + me.offer.join() + ready + v.players.map((p) => p.fl & PF.READY).join() + (P._pick || '');
    if (P._k !== sig) {
      P._k = sig; P.innerHTML = `<div class="ph"><h2>Mission accomplie</h2><p>Choisis une amélioration</p></div><div class="cards">${me.offer.map((k, i) => { const p = PERKS[k], lv = me.perks[k] || 0; return `<button data-k="${k}" ${ready ? 'disabled' : ''} class="${P._pick === k && ready ? 'got' : ''}" style="--i:${i}"><span class="pi">${ICON[k]}</span><b>${esc(p.nom)}</b><p>${esc(p.desc)}</p>${p.max > 1 && p.max < 9 ? `<span class="lv">${Array.from({ length: p.max }, (_, j) => `<i class="${j < lv ? 'on' : ''}"></i>`).join('')}</span>` : ''}${input.mode === 'touch' ? '' : `<kbd>${i + 1}</kbd>`}</button>`; }).join('')}</div>
        <div class="pf"><span class="who">${v.players.map((p) => `<i style="--c:${esc(p.color)}" class="${p.fl & PF.READY ? 'on' : ''}" title="${esc(p.name)}"></i>`).join('')}</span><span>Ensuite : <b>${esc(next.titre)}</b>, ${esc(QUARTIERS[next.q].nom)}</span><span class="cd"><i></i></span></div>`;
    }
    const c = P.querySelector('.cd i'); if (c) c.style.width = Math.min(100, v.pt / 18 * 100) + '%';
  }
  pick(k) { $('#perks')._pick = k; }
  clear() { for (const o of this.pops) o.el.remove(); this.pops = []; for (const b of this.bubbles.values()) b.el.remove(); this.bubbles.clear(); for (const t of this.tags.values()) t.remove(); this.tags.clear(); this.shown = 0; $('#card').hidden = true; }
}

// ------------------------------------------------------------------ écrans
const LEVEL = { facile: 'Facile', normal: 'Normal', expert: 'Difficile' }, SEGS = [['mode', 'Partie', [['campagne', 'Campagne'], ['infini', 'Sans fin']]], ['level', 'Difficulté', [['facile', 'Facile'], ['normal', 'Normal'], ['expert', 'Difficile']]], ['bots', 'Chefs IA', [[0, '0'], [1, '1'], [2, '2'], [3, '3']]]];
const GESTES = [['bash', 'Coup de bouclier', 'repousse, et assomme les casseurs', KEYMOUSE.l], ['grab', 'Attraper', 'un casseur assommé', KEYMOUSE.r], ['throw', 'Lancer', 'dans le panier du fourgon', KEYMOUSE.l], ['dash', 'Percée', 'traverse tout le monde', 'Espace'], ['charge', 'Charge', 'ta section fonce', 'C'], ['gas', 'Fumigène', 'disperse un groupe', 'F']];
export function briefingHtml({ role, squad, cfg, embedded, bots, best }) {
  const host = role !== 'guest';
  return `<div class="brief"><header><h1 class="logo"><span>CRS</span><em>vs</em><span>MANIFS</span></h1><p>Ils veulent la sieste pour tous et la fin du lundi. Toi, tu as un bouclier, une section et un fourgon avec un panier de basket.</p></header>
    <ul class="gestes">${GESTES.map(([i, n, d, k]) => `<li>${ICON[i]}<b>${n}</b><span>${d}</span><kbd>${k}</kbd></li>`).join('')}</ul>
    <div class="cols"><div><h3>L'équipe</h3><ul class="squad">${squad.map((p) => `<li style="--c:${esc(p.color)}"><i></i>${esc(p.name)}${p.me ? '<small>toi</small>' : p.ready ? '' : '<small>arrive…</small>'}</li>`).join('')}${bots ? `<li class="bot"><i></i>${bots} chef${bots > 1 ? 's' : ''} IA</li>` : ''}</ul>${best ? `<p class="best">Ton record : <b>${nb(best)}</b> points</p>` : ''}</div>
    <div>${!embedded && host ? SEGS.map(([k, l, o]) => `<div class="seg"><span>${l}</span><div>${o.map(([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(cfg[k]) === String(v) ? 'sel' : ''}">${t}</button>`).join('')}</div></div>`).join('') : `<h3>La partie</h3><p class="rules">${cfg.mode === 'infini' ? 'Sans fin : on tient le plus longtemps possible.' : 'Campagne : neuf missions, trois quartiers, trois boss.'} Difficulté : ${LEVEL[cfg.level].toLowerCase()}.</p>`}</div></div>
    <footer>${host ? '<button class="btn go" id="btnGo">En position</button>' : '<p class="wait">L\'hôte va lancer la partie…</p>'}${embedded ? '<button class="btn ghost" id="btnExit">Retour au salon</button>' : ''}</footer></div>`;
}
export function endHtml({ v, win, canReplay, embedded, reason, record }) {
  const R = v ? [...v.players].sort((a, b) => b.score - a.score) : [], s = v ? v.st : {}, S = [['Embarqués', s.arrests], ['Paniers de loin', s.far], ['Rentrés chez eux', s.home], ['Percées', s.breaches], ['Bavures', s.bavures]];
  return `<div class="end ${win ? 'win' : ''}"><h1>${reason === 'host' ? 'Partie interrompue' : win ? 'Ordre rétabli !' : 'Le préfet a craqué'}</h1><p class="sub">${reason === 'host' ? 'La liaison avec l\'hôte est perdue.' : win ? 'Trois quartiers tenus. Le préfet parle d\'une médaille, puis d\'une sieste.' : `Vous avez tenu jusqu'à la mission ${v ? v.w : 1}. ${esc(CONSEILS[((v ? v.score : 0) | 0) % CONSEILS.length])}`}</p>
    ${v ? `<div class="total"><span>Points de l'équipe</span><b>${nb(v.score)}</b>${record ? '<em>Nouveau record</em>' : ''}</div><ol class="rank">${R.map((p) => `<li class="${p.me ? 'me' : ''}" style="--c:${esc(p.color)}"><i></i><span>${esc(p.name)}</span><small>${p.arrests} embarqué${p.arrests > 1 ? 's' : ''}, série de ${p.best}</small><b>${nb(p.score)}</b></li>`).join('')}</ol><dl class="nums">${S.map(([k, n]) => `<div><dt>${k}</dt><dd>${n || 0}</dd></div>`).join('')}</dl>` : ''}
    <footer>${canReplay ? '<button class="btn go" id="btnAgain">Rejouer</button>' : '<p class="wait">L\'hôte peut relancer une partie.</p>'}${embedded ? '<button class="btn ghost" id="btnExit">Retour au salon</button>' : ''}</footer></div>`;
}
export const menuHtml = ({ solo, embedded }) => `<div class="menu"><h2>${solo ? 'Pause' : 'Menu'}</h2><button class="btn go" id="btnResume">Reprendre</button><button class="btn" id="btnSettings">Réglages</button><button class="btn ghost" id="btnQuit">${embedded ? 'Retour au salon' : 'Quitter la partie'}</button></div>`;
