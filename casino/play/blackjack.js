// Arcadia Casino : une partie de blackjack à la table (le moteur est dans engine/games/blackjack.js).
// Les mises sont débitées au moment où on les pose (donne, doubler, séparer, assurance) ; ce que rapporte la donne est
// crédité dès qu'elle est jouée, mais le solde affiché attend que les cartes soient posées sur le tapis.
import * as BJ from '../engine/games/blackjack.js';
import { mountTable } from '../view/table-ui.js';

const OUT = { blackjack: 'Blackjack !', win: 'gagné', push: 'égalité', lose: 'perdu', bust: 'sauté' };
const ACTIONS = [
  { id: 'deal', label: 'Distribuer', key: 'Space', hint: 'Espace', main: true },
  { id: 'hit', label: 'Tirer', key: 'Space', hint: 'Espace', main: true },
  { id: 'stand', label: 'Rester', key: 'Enter', hint: 'Entrée' },
  { id: 'double', label: 'Doubler', key: 'KeyD', hint: 'D' },
  { id: 'split', label: 'Séparer', key: 'KeyS', hint: 'S' },
  { id: 'insure', label: 'Assurance', key: 'KeyA', hint: 'A' },
  { id: 'noinsure', label: 'Refuser', key: 'KeyN', hint: 'N' },
];
const HELP = `<p>Approche-toi de 21 sans le dépasser. Les figures valent 10, l'as 1 ou 11.</p>
<p><b>Blackjack</b> (as + figure ou 10 d'entrée) : payé <b>3 pour 2</b>. Main gagnante : 1 pour 1. Égalité : mise rendue.</p>
<p>La banque tire jusqu'à 17 et <b>reste sur 17</b>. Sabot de 6 jeux.</p>
<p><b>Doubler</b> : la mise double, une seule carte de plus. <b>Séparer</b> deux cartes de même rang : deux mains (une fois). <b>Assurance</b> quand la banque montre un as : moitié de la mise, payée 2 pour 1 si elle a blackjack.</p>
<p class="rtp">Retour au joueur : environ 99 % avec une bonne stratégie.</p>`;

export function playBlackjack(ctx) {
  let shoe = null, g = null, staked = 0, busy = false;
  const ui = mountTable(ctx.root, { title: 'Blackjack', chips: ctx.chips(BJ.CHIPS), chip: ctx.chip, actions: ACTIONS, help: HELP, sfx: ctx.sfx, where: ctx.where, onAction: act, onClose: ctx.onClose });

  const val = (cards) => { const v = BJ.handValue(cards); return v.soft && v.total < 21 ? `${v.total - 10}/${v.total}` : String(v.total); };
  // totaux à côté des mains : on ne compte que les cartes déjà posées et retournées sur le tapis
  function tags() {
    const seen = ctx.shown(), out = [], pile = (k) => [...seen].filter(([s, c]) => s.startsWith(k) && c !== 'XX').map(([, c]) => c);
    const bank = pile('d');
    if (bank.length) { const [u, v] = ctx.at('d0'); out.push({ u, v: v - 0.29, html: `<i>Banque</i>${val(bank)}` }); }
    if (g) g.hands.forEach((h, i) => {
      const cards = pile(`p${i}.`); if (!cards.length) return;
      const res = !busy && g.results && g.results[i].out;
      const a = ctx.at(`p${i}.0`), b = ctx.at(`p${i}.${cards.length - 1}`);
      out.push({ u: a[0] - 0.22, v: (a[1] + b[1]) / 2, html: `${val(cards)}${h.doubled ? ' <i>×2</i>' : ''}${res ? ` <i>${OUT[res]}</i>` : ''}`,
        cls: res ? (res === 'win' || res === 'blackjack' ? 'win' : res === 'push' ? '' : 'lose') : i === g.active && g.phase === 'play' && g.hands.length > 1 ? 'cur' : '' });
    });
    return out;
  }
  function refresh(msg) {
    const en = busy ? [] : g && g.phase !== 'over' ? BJ.actions(g) : ['deal'];
    ui.set({ msg, tags, stake: g && g.phase !== 'over' ? staked : 0, enabled: en, lock: !!(g && g.phase !== 'over') });
  }
  let timer = 0; // la suite de la donne, annulée si on se lève
  function show(events, then) {
    busy = true; refresh();
    const wait = ctx.table(events);
    timer = setTimeout(() => { busy = false; then && then(); refresh(); }, wait + 80);
  }
  function over() {
    const back = g.back;
    if (back) ctx.bank.credit(back, 'blackjack', staked);
    ctx.bank.hold(back);
    show(g.events, () => {
      ctx.bank.show();
      const net = back - staked, bj = g.results.some((r) => r.out === 'blackjack'), bust = g.results.every((r) => r.out === 'bust');
      ctx.settle(staked, back); ctx.gain(net);
      ctx.sfx.play(net > 0 ? (bj ? 'big' : 'win') : net === 0 ? 'egal' : 'perdu');
      ctx.say(bj ? 'bj' : bust ? 'saute' : net > 0 ? (BJ.handValue(g.dealer).total > 21 ? 'banquesaute' : ['gagne', 'gagne2']) : net === 0 ? 'egal' : ['perd', 'perd2']);
      if (net && Math.random() < 0.45) ctx.table2(net > 0 ? 'bravo' : 'dommage');
      refresh(net > 0 ? `Gagné : tu récupères <b>${ctx.fmt(back)}</b> (+${ctx.fmt(net)})` : net === 0 ? 'Égalité : mise rendue.' : `Perdu (${ctx.fmt(-net)}).${g.insuranceBack ? ' L\'assurance a payé.' : ''}`);
    });
  }
  function act(a) {
    if (busy) return;
    if (a === 'deal') {
      const bet = ui.chip;
      if (!ctx.bank.can(bet)) { ctx.sfx.play('deny'); return refresh('Pas assez pour cette mise.'); }
      ctx.bank.wager(bet, 'blackjack'); staked = bet;
      g = BJ.deal(shoe, bet, ctx.randInt); shoe = g.shoe;
      const evs = [{ k: 'clear' }, { k: 'bet', a: bet }, ...g.events];
      if (g.reshuffled) { ctx.hud.toast('Le croupier bat un nouveau sabot.', 2); ctx.sfx.play('melange'); ctx.say('sabot'); }
      ctx.sfx.play('jetons');
      if (g.phase === 'over') { g.events = evs; return over(); }
      return show(evs, () => { ask(); refresh(g.phase === 'insurance' ? 'La banque montre un as : assurance ?' : 'Tirer ou rester ?'); });
    }
    const cost = BJ.costOf(g, a);
    if (cost && !ctx.bank.can(cost)) { ctx.sfx.play('deny'); return refresh('Pas assez pour ça.'); }
    if (cost) { ctx.bank.wager(cost, 'blackjack'); staked += cost; }
    BJ.act(g, a);
    if (a === 'double' || a === 'split') ctx.say(a === 'double' ? 'double' : 'separe');
    if (cost && a !== 'insure') g.events.unshift({ k: 'bet', a: staked });
    if (g.phase === 'over') return over();
    show(g.events, () => { ask(); refresh(g.hands.length > 1 ? `Main ${g.active + 1} : tirer ou rester ?` : 'Tirer ou rester ?'); });
  }
  // le croupier annonce la main en cours
  function ask() { ctx.say(g.phase === 'insurance' ? 'as' : `n${BJ.handValue(g.hands[g.active].cards).total}`); }
  ctx.say(['mise', 'mise2', 'bonjour', 'bonjour2']);
  refresh('Choisis ta mise et distribue.');
  return {
    key: (code) => ui.key(code),
    // se lever en pleine donne : les mains restantes s'arrêtent là (rester), la donne est réglée
    close() {
      clearTimeout(timer);
      if (g && g.phase !== 'over') {
        while (g.phase !== 'over') BJ.act(g, g.phase === 'insurance' ? 'noinsure' : 'stand');
        if (g.back) ctx.bank.credit(g.back, 'blackjack', staked);
        ctx.bank.show();
        ctx.table(g.events);
      }
      ui.dispose();
    },
  };
}
