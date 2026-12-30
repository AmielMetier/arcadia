// Arcadia Casino : une partie de Casino Hold'em à la table (le moteur est dans engine/games/holdem.js).
// L'ante est débité à la donne, la mise de suivi (2 × l'ante) quand on suit ; le gain est crédité dès que la donne
// est jouée, le solde affiché attendant que turn, river et cartes de la banque soient retournées.
import * as HO from '../engine/games/holdem.js';
import { mountTable } from '../view/table-ui.js';

const ACTIONS = [
  { id: 'deal', label: 'Distribuer', key: 'Space', hint: 'Espace', main: true },
  { id: 'call', label: 'Suivre', key: 'Space', hint: 'Espace', main: true },
  { id: 'fold', label: 'Se coucher', key: 'KeyF', hint: 'F' },
];
const HELP = `<p>Tu poses l'<b>ante</b>. Tu reçois 2 cartes, la banque 2 cartes cachées, et 3 cartes communes sont retournées (le flop).</p>
<p><b>Suivre</b> : tu mises 2 × l'ante, puis 2 cartes communes de plus. <b>Se coucher</b> : tu perds l'ante.</p>
<p>Meilleure main de 5 cartes parmi tes 2 et les 5 communes. La banque doit avoir <b>une paire de 4 ou mieux</b> pour se qualifier : sinon l'ante est payé selon la table et le suivi rendu.</p>
<table><thead><tr><th></th><th>Ante</th></tr></thead><tbody>
<tr><td>Quinte flush royale</td><td>100 pour 1</td></tr><tr><td>Quinte flush</td><td>20 pour 1</td></tr><tr><td>Carré</td><td>10 pour 1</td></tr>
<tr><td>Full</td><td>3 pour 1</td></tr><tr><td>Couleur</td><td>2 pour 1</td></tr><tr><td>Suite ou moins</td><td>1 pour 1</td></tr></tbody></table>
<p>Le suivi paie 1 pour 1 quand tu bats une banque qualifiée.</p>
<p class="rtp">Retour au joueur : environ 95 % des sommes misées.</p>`;
const OUT = { noqual: 'la banque ne se qualifie pas', win: 'tu bats la banque', push: 'égalité', lose: 'la banque gagne', fold: 'couché' };

export function playHoldem(ctx) {
  let g = null, staked = 0, busy = false;
  const ui = mountTable(ctx.root, { title: "Casino Hold'em", chips: ctx.chips(HO.CHIPS), chip: ctx.chip, actions: ACTIONS, help: HELP, sfx: ctx.sfx, where: ctx.where, onAction: act, onClose: ctx.onClose });

  // le nom des mains à côté des cartes, d'après ce qui est déjà retourné sur le tapis
  function tags() {
    const seen = ctx.shown(), pile = (k) => [...seen].filter(([s, c]) => s[0] === k && c !== 'XX').map(([, c]) => c), out = [];
    const mine = pile('p'), bank = pile('d'), board = pile('c'), over = !busy && g && g.phase === 'over';
    const cls = over ? (g.back > staked ? 'win' : g.back < staked ? 'lose' : '') : '';
    if (g && mine.length === 2 && board.length >= 3) out.push({ u: ctx.at('p1')[0], v: ctx.at('p1')[1] + 0.31, html: HO.best([...mine, ...board]).name, cls });
    if (g && bank.length === 2 && board.length === 5) out.push({ u: ctx.at('d1')[0], v: ctx.at('d1')[1] + 0.39, html: `<i>Banque</i>${g.bank.name}` });
    return out;
  }
  function refresh(msg) {
    ui.set({ msg, tags, stake: g && g.phase !== 'over' ? staked : 0, enabled: busy ? [] : g && g.phase === 'decide' ? ['call', 'fold'] : ['deal'], lock: !!(g && g.phase === 'decide') });
  }
  let timer = 0; // la suite de la donne, annulée si on se lève
  function show(events, then) {
    busy = true; refresh();
    const wait = ctx.table(events);
    timer = setTimeout(() => { busy = false; then && then(); refresh(); }, wait + 80);
  }
  function act(a) {
    if (busy) return;
    if (a === 'deal') {
      const ante = ui.chip;
      if (!ctx.bank.can(ante)) { ctx.sfx.play('deny'); return refresh('Pas assez pour cet ante.'); }
      ctx.bank.wager(ante, 'holdem'); staked = ante;
      g = HO.deal(ante, ctx.randInt);
      ctx.sfx.play('melange');
      ctx.say('mise');
      return show([{ k: 'clear' }, { k: 'bet', a: ante }, ...g.events], () => { ctx.say('flop'); refresh(`Suivre pour ${ctx.fmt(ante * 2)}, ou se coucher ?`); });
    }
    if (a === 'call' && !ctx.bank.can(g.ante * 2)) { ctx.sfx.play('deny'); return refresh('Pas assez pour suivre : tu peux te coucher.'); }
    if (a === 'call') { ctx.bank.wager(g.ante * 2, 'holdem'); staked += g.ante * 2; }
    HO.act(g, a);
    if (g.back) ctx.bank.credit(g.back, 'holdem', staked);
    ctx.bank.hold(g.back);
    ctx.say(a === 'call' ? 'suivre' : 'couche');
    show(a === 'call' ? [{ k: 'bet', a: staked }, ...g.events] : g.events, () => {
      ctx.bank.show();
      const net = g.back - staked;
      ctx.settle(staked, g.back); ctx.gain(net);
      ctx.sfx.play(net > 0 ? (g.mine.rank[0] >= 6 ? 'big' : 'win') : net === 0 ? 'egal' : 'perdu');
      if (a === 'call') ctx.say(net > 0 && g.mine.rank[0] >= 6 ? 'gros' : g.out === 'noqual' ? 'noqual' : net > 0 ? 'gagne' : net === 0 ? 'egal' : 'perd');
      if (net && Math.random() < 0.45) ctx.table2(net > 0 ? 'bravo' : 'dommage');
      refresh(`${OUT[g.out][0].toUpperCase()}${OUT[g.out].slice(1)} : ${net > 0 ? `tu récupères <b>${ctx.fmt(g.back)}</b> (+${ctx.fmt(net)})` : net === 0 ? 'mise rendue' : `perdu (${ctx.fmt(-net)})`}.`);
    });
  }
  ctx.say(['bonjour', 'bonjour2']);
  refresh("Choisis ton ante et distribue.");
  return {
    key: (code) => ui.key(code),
    // se lever en pleine donne : on se couche (l'ante est perdu)
    close() {
      clearTimeout(timer);
      if (g && g.phase === 'decide') { HO.act(g, 'fold'); ctx.bank.show(); ctx.table(g.events); }
      ui.dispose();
    },
  };
}
