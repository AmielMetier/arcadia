// Arcadia Casino : la barre de la borne « Huff N' More Puff » (tout le jeu, bonus compris, se joue sur l'écran de la borne).
// Une mise par lancer, la table des gains et les règles des bonus à la demande.
import { BETS as HALL_BETS, PAYS, JACKPOTS, JP_NAME } from '../engine/games/mine.js';
import { fmt } from '../engine/economy.js';
import { ICO, meter, solde, stepper, outils, rond } from './barre.js';

const NAMES = { wild: 'Grand Loup (WILD)', mineur: 'Cochon bâtisseur', chariot: 'Cochon notable', lanterne: 'Caisse à outils', dynamite: 'Mètre ruban', A: 'A', K: 'K', Q: 'Q', J: 'J' };

export function mountMine(root, { title, sfx, capital, onSpin, onClose, onBet, bet: bet0, bets: BETS = HALL_BETS }) {
  let bet = BETS.includes(bet0) ? bet0 : BETS[2], busy = false, auto = false, autoTimer = 0, onSpinEnd = null;
  const rows = Object.keys(NAMES).map((k) => `<tr><td>${NAMES[k]}</td>${PAYS[k].map((x) => `<td>× ${x}</td>`).join('')}</tr>`).join('');
  root.innerHTML = `
  <aside class="paytable" hidden>
    <h3>Règles <button class="x" data-pay aria-label="Fermer les règles">✕</button></h3>
    <p><b>Roue bonus</b> : 3 scies circulaires (rouleaux 2, 3 et 4) lancent la roue : de 5 à 50 fois la mise, ou un jackpot.</p>
    <p><b>Maisons &amp; relance</b> : 6 casques jaunes ou plus. Chaque casque pose une maison de paille ; un casque qui retombe dessus l'améliore : paille ×1, bois ×2, brique ×5, manoir ×15. Chaque arrivée remet les relances à 3. À la fin, le Loup souffle pour révéler les gains ! Les 15 maisons construites : <b>GRAND</b> en plus.</p>
    <p>Jackpots : ${Object.keys(JACKPOTS).map((k) => `${JP_NAME[k]} ${JACKPOTS[k]} × la mise`).join(' · ')}.</p>
    <table><thead><tr><th>50 lignes</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>${rows}</tbody></table>
    <p>Gains des lignes en multiples de la mise ÷ 50, depuis le rouleau de gauche ; le Grand Loup (WILD) remplace tout sauf la scie et le casque.</p>
    <p class="rtp">Retour au joueur : environ 96 % (mesuré sur un million de lancers).</p>
  </aside>
  <div class="slot-bar mine-bar">
    <p class="slot-msg" aria-live="polite">Choisis ta mise et lance !</p>
    <div class="b-left">${outils()}${solde()}</div>
    <div class="b-mid">${stepper('Mise par lancer', 'bet', ['←', '→'])}${meter('Gain', 'win', fmt(0))}</div>
    <div class="b-right">${rond({ attr: 'data-auto aria-pressed="false"', tone: 'or', icon: 'auto', label: 'Auto', hint: 'A', cls: 'petit' })}${rond({ attr: 'data-spin', tone: 'go', icon: 'spin', label: 'Lancer', hint: 'Espace', cls: 'gros' })}</div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const msg = $('.slot-msg'), pay = $('.paytable'), autoBtn = $('[data-auto]');
  function refresh() {
    const cap = capital();
    $('[data-v=bet]').textContent = fmt(bet);
    for (const b of root.querySelectorAll('[data-step]')) b.disabled = busy || !BETS[BETS.indexOf(bet) + +b.dataset.step.split(':')[1]];
    $('[data-spin]').disabled = busy || bet > cap;
    autoBtn.setAttribute('aria-pressed', String(auto));
    autoBtn.querySelector('i').innerHTML = auto ? ICO.stop : ICO.auto; autoBtn.querySelector('span').textContent = auto ? 'Stop' : 'Auto';
    autoBtn.disabled = !auto && bet > cap;
  }
  function setBet(v) { if (busy || !BETS.includes(v)) return; bet = v; sfx.play('ui'); refresh(); onBet && onBet(bet); }
  function toggleAuto() {
    if (!auto && bet > capital()) { sfx.play('deny'); return; }
    auto = !auto; sfx.play('ui');
    if (!auto) clearTimeout(autoTimer);
    refresh();
    if (auto && !busy) spin();
  }
  function spin() {
    if (busy) return;
    clearTimeout(autoTimer);
    if (bet > capital()) { auto = false; refresh(); sfx.play('deny'); msg.textContent = 'Pas assez pour cette mise.'; return; }
    if (!onSpin(bet)) { auto = false; refresh(); sfx.play('deny'); return; }
    busy = true; refresh(); $('[data-win]').textContent = fmt(0); root.classList.remove('won', 'bigwon');
    msg.textContent = 'Ça tourne…'; sfx.play('lever');
  }
  let gone = false;
  function finish(res) {
    if (gone) return; // levé pendant que les rouleaux tournaient : le gain est déjà au porte-monnaie
    busy = false; $('[data-win]').textContent = fmt(res.total);
    const big = res.total >= res.bet * 20;
    if (res.total > 0) {
      root.classList.add(big ? 'bigwon' : 'won');
      const what = [res.wheel && 'roue bonus', res.hold && 'garde et relance'].filter(Boolean).join(' + ');
      msg.innerHTML = `${big ? '<b>Gros gain !</b> ' : ''}Gagné <b>${fmt(res.total)}</b>${what ? ` <small>· ${what}</small>` : ''}`;
    } else msg.textContent = 'Perdu… on retente ?';
    if (auto && bet > capital()) auto = false;
    refresh();
    onSpinEnd && onSpinEnd(res);
    if (auto) autoTimer = setTimeout(() => { if (auto && !busy) spin(); }, res.total > 0 ? 750 : 400);
  }
  root.onclick = (e) => { // un seul à la fois : celui du jeu d'avant ne doit plus répondre
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.step) setBet(BETS[Math.max(0, Math.min(BETS.length - 1, BETS.indexOf(bet) + +b.dataset.step.split(':')[1]))]);
    else if (b.hasAttribute('data-spin')) spin();
    else if (b.hasAttribute('data-auto')) toggleAuto();
    else if (b.hasAttribute('data-pay') || b.hasAttribute('data-help')) { pay.hidden = !pay.hidden; sfx.play('ui'); }
    else if (b.hasAttribute('data-close')) onClose();
  };
  refresh(); onBet && onBet(bet);
  const i = () => BETS.indexOf(bet);
  return {
    get busy() { return busy; },
    get bet() { return bet; },
    onEnd(fn) { onSpinEnd = fn; },
    finish, refresh,
    key(code) {
      if (code === 'Space' || code === 'Enter') { spin(); return true; }
      if (code === 'KeyA') { toggleAuto(); return true; }
      if (code === 'ArrowRight' || code === 'ArrowUp') { setBet(BETS[Math.min(BETS.length - 1, i() + 1)]); return true; }
      if (code === 'ArrowLeft' || code === 'ArrowDown') { setBet(BETS[Math.max(0, i() - 1)]); return true; }
      if (code === 'KeyG') { pay.hidden = !pay.hidden; return true; }
      return false;
    },
    dispose() { gone = true; clearTimeout(autoTimer); auto = false; root.innerHTML = ''; root.classList.remove('won', 'bigwon'); },
  };
}
