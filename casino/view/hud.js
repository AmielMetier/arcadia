// Arcadia Casino : l'interface par-dessus la salle (solde, bonus du jour, invite, fenêtres).
import { fmt, fmtPct, stats, STATUS_LABEL, DAILY } from '../engine/economy.js';
import { BONUS } from '../engine/defis.js';

const $ = (s) => document.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GAME_NAME = { slots: 'Machine à sous', bonus: 'Bonus du jour', wheel: 'Grande roue', blackjack: 'Blackjack', baccara: 'Baccara', defi: 'Défi du jour', poker: 'Hold\'em', holdem: 'Hold\'em', roulette: 'Roulette', cases: 'Caisses', cabaret: 'Cabaret', defile: 'Défilé', vip: 'Carte VIP' };

const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  door: ico('<path d="M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15M3 20h18M14.5 12v1"/>'),
  wheel: ico('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5V10M12 14v6.5M3.5 12H10M14 12h6.5M6 6l4.600 4.600M13.400 13.400 18 18M18 6l-4.600 4.600M10.600 13.400 6 18"/>'),
  gift: ico('<path d="M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.5 7 6.5 7 5s3-2.5 5 2.500C14 2.5 17 3.5 17 5s-2 2.500-5 2.500"/>'),
  slots: ico('<rect x="4" y="4" width="16" height="16" rx="2.500"/><path d="M9.300 4v16M14.700 4v16M4 12h1.500M18.5 12H20"/>'),
  cards: ico('<rect x="3.5" y="6" width="10" height="14" rx="1.800" transform="rotate(-9 8.5 13)"/><path d="m14 5 4.700.800a1.800 1.800 0 0 1 1.5 2.100l-1.700 9.800a1.800 1.800 0 0 1-2.100 1.500l-1-.200"/>'),
  roulette: ico('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="16.200" cy="7" r="1.100" fill="currentColor"/>'),
  cases: ico('<path d="M4 9h16v10H4zM4 9l1.500-4h13L20 9M12 9v4M10 13h4"/>'),
  stage: ico('<path d="M4 4h16M5 4c0 7-.500 11-1 16 3-1 5-5 5.500-16M19 4c0 7 .500 11 1 16-3-1-5-5-5.500-16M8.500 20h7"/>'), lift: ico('<rect x="5" y="3.500" width="14" height="17" rx="1.500"/><path d="M9 10.500 12 7l3 3.500M9 13.500l3 3.500 3-3.500"/>'),
  bar: ico('<path d="M5 5h14l-7 8zM12 13v6M8.5 19h7M8 8.400h8"/>'),
  defi: ico('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  board: ico('<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v4M8.5 20h7M10 18h4"/>'),
};
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v) => String(v).padStart(2, '0')).join(':');
}

const put = (el, html) => { if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };
export class HUD {
  constructor() {
    this.cap = $('#cap'); this.next = $('#next'); this.wheel = $('#wheel'); this.defi = $('#defis'); this.prompt = $('#prompt'); this.toastEl = $('#toast'); this.saysEl = $('#says'); this.panel = $('#panel');
    this.toastT = 0; this.shown = null;
  }

  wallet(capital, nextAt, now = Date.now(), wheelAt = 0) {
    this.cap.textContent = fmt(capital);
    for (const e of document.querySelectorAll('#game [data-cap]')) e.textContent = this.cap.textContent;
    put(this.next, `${ICON.gift}${fmt(DAILY)} dans ${countdown(nextAt - now)}`);
    const ready = wheelAt <= now;
    this.wheel.classList.toggle('ready', ready);
    put(this.wheel, `${ICON.wheel}${ready ? 'Tourne la roue' : countdown(wheelAt - now)}`);
  }

  defis(list) { put(this.defi, `${ICON.defi}Défis ${list.filter((d) => d.paid).length}/${list.length}`); }

  hint(html) {
    if (html === this.shown) return;
    this.shown = html;
    this.prompt.hidden = !html;
    if (html) this.prompt.innerHTML = html;
  }

  // sous-titre de quelqu'un qui parle
  says(name, text, sec) {
    this.saysEl.innerHTML = `<b>${esc(name)}</b>${esc(text)}`; this.saysEl.hidden = false;
    const bar = document.querySelector('#game > [class*="-bar"]'); // assis : juste au-dessus de la barre
    if (bar) document.body.style.setProperty('--bar', `${innerHeight - bar.getBoundingClientRect().top + 14}px`);
    clearTimeout(this.saysT); this.saysT = setTimeout(() => { this.saysEl.hidden = true; }, sec * 1000 + 500);
  }
  // un gain s'affiche en grand au milieu
  gain(amount, big = false) {
    if (amount <= 0) return;
    const e = document.createElement('div'); e.className = 'gain' + (big ? ' big' : ''); e.textContent = `+${fmt(amount)}`;
    document.querySelectorAll('.gain').forEach((o) => o.remove());
    this.saysEl.parentNode.append(e); setTimeout(() => e.remove(), big ? 3000 : 1700);
  }

  toast(html, sec = 3) {
    this.toastEl.innerHTML = html; this.toastEl.hidden = false;
    clearTimeout(this.toastT); this.toastT = setTimeout(() => { this.toastEl.hidden = true; }, sec * 1000);
  }

  open(html, cls = '') {
    this.panel.className = 'panel ' + cls;
    this.panel.innerHTML = html;
    this.panel.hidden = false;
    return this.panel;
  }
  close() { this.panel.hidden = true; this.panel.innerHTML = ''; this.panel.className = 'panel'; }
  get isOpen() { return !this.panel.hidden; }
}

export function welcomeHtml(claimed, w, kb = false) {
  return `<div class="card center">
    <h1>Arcadia Casino</h1>
    ${claimed ? `<p class="big">+ ${fmt(claimed)}</p><p>Ton bonus du jour est arrivé. Solde : <b>${fmt(w.capital)}</b></p>`
    : `<p>Solde : <b>${fmt(w.capital)}</b></p>`}
    <dl class="keys">
      <dt><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>marcher, ${kb ? '<kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> pour regarder' : 'et la souris pour regarder'}</dd>
      <dt><kbd>E</kbd></dt><dd>jouer, ou parler à quelqu'un</dd>
      <dt><kbd>Tab</kbd></dt><dd>aller directement à un jeu</dd>
      <dt><kbd>Échap</kbd></dt><dd>se lever d'une table</dd>
    </dl>
    <p class="fake">Argent fictif : ${fmt(DAILY)} offerts chaque jour, et la grande roue toutes les 3 h.${kb ? '' : '<br>Pas de souris ? Réglages, puis « Sans souris ».'}</p>
    <button class="primary" data-act="close">Entrer</button>
  </div>`;
}

// l'ascenseur, sans carte : ce qu'il y a en bas, et son prix
export function vipHtml(w, price, min) {
  const miss = price - w.capital;
  return `<div class="card center vip">
    <h1>Salon <em>VIP</em></h1>
    <p>Au sous-sol : un défilé de mode au milieu de la salle, un bar, un coin salon, et tous les jeux du casino. On y joue à partir de <b>${fmt(min)}</b>.</p>
    <p class="big">${fmt(price)}</p>
    <p>La carte s'achète une seule fois. ${miss > 0 ? `Il te manque <b>${fmt(miss)}</b>.` : `Il te restera <b>${fmt(-miss)}</b>.`}</p>
    <button class="primary" data-act="vip" ${miss > 0 ? 'disabled' : ''}>Acheter la carte</button>
    <button data-act="close">Plus tard</button>
    <p class="fake">Argent fictif, comme tout le reste du casino.</p>
  </div>`;
}

export function brokeHtml(nextAt, wheelAt = 0) {
  return `<div class="card center broke">
    <h1>À sec pour aujourd'hui !</h1>
    <p>Plus de quoi miser. Ton prochain bonus de <b>${fmt(DAILY)}</b> arrive dans</p>
    <p class="big" data-countdown="${nextAt}">${countdown(nextAt - Date.now())}</p>
    ${wheelAt ? `<p>La grande roue revient dans <b>${countdown(wheelAt - Date.now())}</b>.</p>` : '<p class="big" style="font-size:24px">La grande roue est prête : elle t&rsquo;offre de 3 à 20 € !</p>'}
    <p>En attendant, tu peux te promener dans la salle et regarder les autres jouer.</p>
    <button class="primary" data-act="close">Visiter en spectateur</button>
  </div>`;
}

const TP = { place: ['door', 'Le hall, sous les lustres'], slots: ['slots', 'Fruit Royal, 5 rouleaux'], mine: ['slots', 'Le loup, les cochons et la roue'], wheel: ['wheel', 'Gratuite toutes les 3 h'], blackjack: ['cards', 'Table de cartes'], poker: ['cards', 'Table de cartes'], baccara: ['cards', 'Joueur, Banque ou Égalité'], roulette: ['roulette', 'Manches de 35 secondes'], cases: ['cases', 'Un lot à chaque fois'], bar: ['bar', 'Boire un verre'], board: ['board', 'Les joueurs du salon'], cabaret: ['stage', 'La revue du Velours'], defile: ['stage', 'Dix tenues sur le podium'], lift: ['lift', 'Prendre l\'ascenseur'] };
const tpOf = (s) => TP[s.machine] || TP[s.kind] || ['', ''];
export function teleportHtml(spots) {
  return `<div class="card wide">
    <h2>Où veux-tu aller ?</h2>
    <div class="tp">${spots.map((s) => `<button data-tp="${s.id}" ${s.ready ? '' : 'class="soon"'}>${ICON[tpOf(s)[0]] || ''}<span>${esc(s.title)}<small>${s.ready ? tpOf(s)[1] : 'bientôt'}</small></span></button>`).join('')}</div>
    <button data-act="close">Fermer</button>
  </div>`;
}

export function defisHtml(list, nextAt) {
  return `<div class="card defis">
    <h2>Défis du jour</h2>
    <ul>${list.map((d) => `<li class="${d.paid ? 'ok' : ''}"><div><b>${esc(d.text)}</b><p><i style="width:${Math.min(100, d.have / d.n * 100)}%"></i></p></div><span>${d.paid ? 'Réussi' : `${Math.min(d.have, d.n)}/${d.n}`}</span><em>+${fmt(d.prize)}</em></li>`).join('')}</ul>
    <p>Les trois réussis : <b>+${fmt(BONUS)}</b> de plus. Nouveaux défis dans ${countdown(nextAt - Date.now())}.</p>
    <button class="primary" data-act="close">Fermer</button>
  </div>`;
}

export function statsHtml(w) {
  const s = stats(w);
  const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
  const big = w.bigWins.map((b) => `<li><b>${fmt(b.amount)}</b> pour ${fmt(b.bet)} · ${esc(GAME_NAME[b.game] || b.game)} · ${new Date(b.t).toLocaleDateString('fr-FR')}</li>`).join('') || '<li class="dim">Pas encore de gros gain (10 × la mise).</li>';
  const hist = w.history.slice(0, 25).map((h) => `<tr><td>${new Date(h.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</td><td>${esc(GAME_NAME[h.game] || h.game)}</td><td class="${tone(h.amount)}">${h.amount > 0 ? '+' : ''}${fmt(h.amount)}</td><td>${fmt(h.cap)}</td></tr>`).join('');
  return `<div class="card wide">
    <h2>Mes comptes</h2>
    <div class="kpis">
      <div><span>Capital</span><b>${fmt(s.capital)}</b></div>
      <div><span>Total reçu</span><b>${fmt(s.totalClaimed)}</b></div>
      <div><span>Total misé</span><b>${fmt(s.totalWagered)}</b></div>
      <div><span>Gain net</span><b class="${tone(s.netProfit)}">${fmt(s.netProfit)}</b></div>
      <div><span>ROI</span><b class="${tone(s.roi)}">${fmtPct(s.roi)}</b></div>
    </div>
    <div class="cols">
      <div><h3>Plus gros gains</h3><ul class="bigwins">${big}</ul></div>
      <div><h3>Dernières opérations</h3><table class="hist"><tbody>${hist || '<tr><td class="dim">Rien encore.</td></tr>'}</tbody></table></div>
    </div>
    <button data-act="close">Fermer</button>
  </div>`;
}

export function boardHtml(rows, sort, myId) {
  return `<div class="card wide">
    <h2>Classement</h2>
    <div class="seg"><button data-sort="net" aria-pressed="${sort === 'net'}">Par gain net</button><button data-sort="capital" aria-pressed="${sort === 'capital'}">Par capital</button></div>
    <table class="board"><thead><tr><th>#</th><th>Joueur</th><th>Capital</th><th>Misé</th><th>Gain net</th><th>ROI</th><th>Statut</th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr${r.id === myId ? ' class="me"' : ''}><td>${i + 1}</td><td><i style="background:${esc(r.color)}"></i>${esc(r.name)}</td><td>${fmt(r.capital)}</td><td>${fmt(r.wagered)}</td>
      <td class="${r.net > 0 ? 'pos' : r.net < 0 ? 'neg' : ''}">${fmt(r.net)}</td><td>${fmtPct(r.roi)}</td><td>${esc(STATUS_LABEL[r.status] || '')}</td></tr>`).join('')}
    </tbody></table>
    <p class="dim">Les joueurs du salon. Gain net = capital − total des bonus reçus.</p>
    <button data-act="close">Fermer</button>
  </div>`;
}
