// Arcadia Casino : la barre de commandes de la machine à sous quand on est assis devant (les rouleaux tournent sur l'écran
// de la borne, en 3D, et les autres joueurs les voient). Le joueur choisit le nombre de lignes jouées (10, 20, 30, 50)
// et sa mise par ligne ; la table des gains s'ouvre à la demande.
import { SYMBOLS, rtp, hitRate, totalBet } from '../engine/games/slots.js';
import { symbolUrl } from './casino3d.js';
import { fmt } from '../engine/economy.js';
import { ICO, meter, solde, stepper, outils, rond } from './barre.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icon = (k) => { const u = symbolUrl(k); return u ? `<img src="${u}" alt="${SYMBOLS[k].name}">` : k === 'bar' ? 'BAR' : k === 'seven' ? '7' : SYMBOLS[k].icon; };

// onSpin({ lines, coin }) → résultat (ou null si refusé) ; l'appelant fait tourner la borne puis appelle finish(res)
export function mountSlots(root, { machine, title, sfx, capital, onSpin, onClose, lines: lines0, coin: coin0 }) {
  let lines = machine.lineOptions.includes(lines0) ? lines0 : machine.lineOptions[0];
  let coin = machine.coins.includes(coin0) ? coin0 : machine.coins[0];
  let busy = false, auto = false, autoTimer = 0, onSpinEnd = null;
  const order = ['wild', 'seven', 'bar', 'bell', 'lemon', 'cherry'];
  const payRows = order.map((k) => `<tr><td><span class="mini s-${k}">${icon(k)}</span></td>${machine.pays[k].map((x) => `<td>× ${x}</td>`).join('')}</tr>`).join('');
  const pct = (x) => (x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 });

  root.innerHTML = `
  <aside class="paytable" hidden>
    <h3>Gains <button class="x" data-pay aria-label="Fermer la table des gains">✕</button></h3>
    <table><thead><tr><th></th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>${payRows}</tbody></table>
    <p>Multiplicateur de ta <b>mise par ligne</b>, pour 3, 4 ou 5 symboles alignés sur une ligne jouée, <b>en partant du rouleau de gauche</b>. L'étoile remplace n'importe quel symbole.</p>
    <p>Plus de lignes : plus de chances de gagner à chaque lancer, mais une mise totale plus grosse.</p>
    <p class="rtp">Taux de retour : <b>${pct(rtp(machine))} %</b><br><span data-hit></span></p>
    <p class="fake">Argent fictif, pour jouer entre potes.</p>
  </aside>
  <div class="slot-bar">
    <p class="slot-msg" aria-live="polite">Choisis tes lignes et ta mise, puis lance !</p>
    <div class="b-left">${outils('Gains')}${solde()}</div>
    <div class="b-mid">${stepper('Lignes', 'lines', ['↓', '↑'])}${stepper('Mise par ligne', 'coin', ['←', '→'])}${meter('Mise', 'total')}${meter('Gain', 'win', fmt(0))}</div>
    <div class="b-right">${rond({ attr: 'data-auto aria-pressed="false"', tone: 'or', icon: 'auto', label: 'Auto', hint: 'A', cls: 'petit' })}${rond({ attr: 'data-spin', tone: 'go', icon: 'spin', label: 'Lancer', hint: 'Espace', cls: 'gros' })}</div>
  </div>`;

  const $ = (s) => root.querySelector(s);
  const msg = $('.slot-msg'), spinBtn = $('[data-spin]'), autoBtn = $('[data-auto]'), pay = $('.paytable');

  function refresh() {
    const cap = capital();
    $('[data-v=lines]').textContent = lines; $('[data-v=coin]').textContent = fmt(coin);
    for (const b of root.querySelectorAll('[data-step]')) { const [k, d] = b.dataset.step.split(':'), list = k === 'lines' ? machine.lineOptions : machine.coins; b.disabled = busy || !list[list.indexOf(k === 'lines' ? lines : coin) + +d]; }
    const tot = totalBet(lines, coin);
    $('[data-total]').textContent = fmt(tot);
    $('[data-total]').classList.toggle('neg', tot > cap);
    $('[data-hit]').textContent = `Avec ${lines} lignes, un lancer sur ${(1 / hitRate(machine, lines)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} rapporte quelque chose.`;
    spinBtn.disabled = busy || tot > cap;
    autoBtn.setAttribute('aria-pressed', String(auto));
    autoBtn.querySelector('i').innerHTML = auto ? ICO.stop : ICO.auto; autoBtn.querySelector('span').textContent = auto ? 'Stop' : 'Auto';
    autoBtn.disabled = !auto && tot > cap;
  }
  function setLines(v) { if (busy || !machine.lineOptions.includes(v)) return; lines = v; sfx.play('ui'); refresh(); }
  function setCoin(v) { if (busy || !machine.coins.includes(v)) return; coin = v; sfx.play('ui'); refresh(); }
  function toggleAuto() {
    if (!auto && totalBet(lines, coin) > capital()) { sfx.play('deny'); return; }
    auto = !auto; sfx.play('ui');
    if (!auto) clearTimeout(autoTimer);
    refresh();
    if (auto && !busy) spin();
  }

  function spin() {
    if (busy) return;
    clearTimeout(autoTimer);
    if (totalBet(lines, coin) > capital()) { auto = false; refresh(); sfx.play('deny'); msg.textContent = 'Pas assez pour cette mise : baisse les lignes ou la mise par ligne.'; return; }
    const res = onSpin({ lines, coin });
    if (!res) { auto = false; refresh(); sfx.play('deny'); return; }
    busy = true; refresh(); $('[data-win]').textContent = fmt(0);
    root.classList.remove('won', 'bigwon');
    msg.textContent = 'Ça tourne…';
    sfx.play('lever');
  }
  // les rouleaux de la borne se sont arrêtés
  let gone = false;
  function finish(res) {
    if (gone) return; // levé pendant que les rouleaux tournaient : le gain est déjà au porte-monnaie
    busy = false; $('[data-win]').textContent = fmt(res.total);
    const big = res.total >= res.bet * 10;
    if (res.total > 0) {
      root.classList.add(big ? 'bigwon' : 'won');
      const best = res.wins.reduce((a, w) => (w.amount > a.amount ? w : a));
      msg.innerHTML = `${big ? '<b>Gros gain !</b> ' : ''}Gagné <b>${fmt(res.total)}</b> sur ${res.wins.length} ligne${res.wins.length > 1 ? 's' : ''}`
        + ` <small>· meilleure : ${best.count} × <span class="mini s-${best.sym}">${icon(best.sym)}</span> ligne ${best.line + 1}</small>`;
      sfx.play(big ? 'big' : res.total > res.bet ? 'win' : 'petit');
    } else msg.textContent = 'Perdu… on retente ?';
    if (auto && totalBet(lines, coin) > capital()) auto = false;
    refresh();
    onSpinEnd && onSpinEnd(res);
    if (auto) autoTimer = setTimeout(() => { if (auto && !busy) spin(); }, res.total > 0 ? 750 : 400);
  }

  root.onclick = (e) => { // un seul à la fois : celui du jeu d'avant ne doit plus répondre
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.step) { const [k, d] = b.dataset.step.split(':'); if (k === 'lines') setLines(stepIn(machine.lineOptions, lines, +d)); else setCoin(stepIn(machine.coins, coin, +d)); }
    else if (b.hasAttribute('data-spin')) spin();
    else if (b.hasAttribute('data-auto')) toggleAuto();
    else if (b.hasAttribute('data-pay') || b.hasAttribute('data-help')) { pay.hidden = !pay.hidden; sfx.play('ui'); }
    else if (b.hasAttribute('data-close')) onClose();
  };
  refresh();

  const stepIn = (list, v, d) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(v) + d))];
  return {
    get busy() { return busy; },
    get lines() { return lines; },
    get coin() { return coin; },
    onEnd(fn) { onSpinEnd = fn; },
    finish,
    key(code) {
      if (code === 'Space' || code === 'Enter') { spin(); return true; }
      if (code === 'KeyA') { toggleAuto(); return true; }
      if (code === 'ArrowRight') { setCoin(stepIn(machine.coins, coin, 1)); return true; }
      if (code === 'ArrowLeft') { setCoin(stepIn(machine.coins, coin, -1)); return true; }
      if (code === 'ArrowUp') { setLines(stepIn(machine.lineOptions, lines, 1)); return true; }
      if (code === 'ArrowDown') { setLines(stepIn(machine.lineOptions, lines, -1)); return true; }
      if (code === 'KeyG') { pay.hidden = !pay.hidden; return true; }
      return false;
    },
    refresh,
    dispose() { gone = true; clearTimeout(autoTimer); auto = false; root.innerHTML = ''; root.classList.remove('won', 'bigwon'); },
  };
}
