// Arcadia Casino : une donne de baccara à la table (moteur : engine/games/baccara.js). On choisit un jeton, puis un camp : les
// cartes tombent tout de suite. La mise est débitée à la donne ; le gain s'affiche quand la dernière carte est retournée.
import * as BA from '../engine/games/baccara.js';
import { mountTable } from '../view/table-ui.js';

const NAME = { joueur: 'Joueur', banque: 'Banque', egalite: 'Égalité' };
const ACTIONS = [
  { id: 'joueur', label: 'Joueur', key: 'KeyJ', hint: 'J', keep: true },
  { id: 'egalite', label: 'Égalité ×8', key: 'KeyE', hint: 'E', keep: true },
  { id: 'banque', label: 'Banque', key: 'KeyB', hint: 'B', keep: true },
];
const HELP = `<p>Deux mains, Joueur et Banque. Tu paries sur celle qui finira <b>le plus près de 9</b>, ou sur une égalité.</p>
<p>L'as vaut 1, les dix et les figures 0. On ne garde que le chiffre des unités : 7 + 8 = 15, donc <b>5</b>.</p>
<p><b>Joueur</b> : payé 1 pour 1. <b>Banque</b> : 1 pour 1, moins 5 % de commission. <b>Égalité</b> : 8 pour 1. En cas d'égalité, les mises Joueur et Banque sont rendues.</p>
<p>8 ou 9 en deux cartes : c'est un naturel, la donne s'arrête. Sinon une troisième carte tombe toute seule, selon les règles du casino.</p>
<p><b>Espace</b> : rejouer le même camp.</p>
<p class="rtp">Retour au joueur : 98,9 % sur la Banque, 98,8 % sur le Joueur, 85,6 % sur l'Égalité.</p>`;

export function playBaccara(ctx) {
  let shoe = null, g = null, side = null, last = null, staked = 0, busy = false, shown = true, timer = 0;
  const road = [];
  const ui = mountTable(ctx.root, { title: 'Baccara', chips: ctx.chips(BA.CHIPS), chip: ctx.chip, actions: ACTIONS, help: HELP, sfx: ctx.sfx, where: ctx.where, onAction: bet, onClose: ctx.onClose });
  const pearls = document.createElement('div'); pearls.className = 'road'; pearls.hidden = true; ctx.root.append(pearls);

  // le total de chaque main, compté sur les cartes déjà retournées
  function tags() {
    const seen = ctx.shown(), pile = (k) => [...seen].filter(([s, c]) => s.startsWith(k) && c !== 'XX').map(([, c]) => c);
    return [['p0.', 'joueur', pile('p0.')], ['d', 'banque', pile('d')]].filter(([, , c]) => c.length).map(([k, who, c]) => {
      const [u, v] = ctx.at(k + '1');
      return { u: u + 0.2, v, html: `<i>${NAME[who]}</i>${BA.total(c)}`, cls: !busy && g ? (g.out === who ? 'win' : g.out === 'egalite' ? '' : 'lose') : who === side ? 'cur' : '' };
    });
  }
  const refresh = (msg) => ui.set({ msg, tags, stake: busy ? staked : 0, enabled: busy ? [] : BA.SIDES, lock: busy });
  const after = (wait, then) => { timer = setTimeout(then, wait); };
  const pay = () => { const back = BA.payout(side, g.out, staked); if (back) ctx.bank.credit(back, 'baccara', staked); return back; };
  function done(back) {
    shown = true; busy = false; ctx.bank.show();
    const net = back - staked;
    ctx.settle(staked, back); ctx.gain(net);
    ctx.sfx.play(net > 0 ? (side === 'egalite' ? 'big' : 'win') : net === 0 ? 'egal' : 'perdu');
    ctx.say(g.out === 'egalite' ? 'egal' : g.out === 'joueur' ? 'joueur' : 'banque');
    road.push(g.out); if (road.length > 8) road.shift();
    pearls.hidden = false; pearls.innerHTML = road.map((r) => `<i class="${r}" title="${NAME[r]}">${NAME[r][0]}</i>`).join('');
    const say = g.out === 'egalite' ? 'Égalité' : `${NAME[g.out]} gagne ${Math.max(BA.total(g.p), BA.total(g.b))} à ${Math.min(BA.total(g.p), BA.total(g.b))}`;
    refresh(net > 0 ? `${say} : tu récupères <b>${ctx.fmt(back)}</b> (+${ctx.fmt(net)})` : net === 0 ? `${say} : mise rendue.` : `${say}. Perdu (${ctx.fmt(-net)}).`);
  }
  function bet(s) {
    if (busy) return;
    const a = ui.chip;
    if (!ctx.bank.can(a)) { ctx.sfx.play('deny'); return refresh('Pas assez pour cette mise.'); }
    ctx.bank.wager(a, 'baccara'); staked = a; side = last = s; busy = true; shown = false;
    g = BA.deal(shoe, ctx.randInt); shoe = g.shoe;
    const back = pay();
    ctx.sfx.play('jetons');
    if (g.reshuffled) { ctx.hud.toast('La croupière bat un nouveau sabot.', 2); ctx.sfx.play('melange'); ctx.say('sabot'); }
    refresh(`${ctx.fmt(a)} sur <b>${NAME[s]}</b>. Rien ne va plus.`);
    const first = ctx.table([{ k: 'clear' }, { k: 'bet', a, z: s[0] },
      ...[0, 1].flatMap((i) => [{ k: 'card', s: `p0.${i}`, c: 'XX' }, { k: 'card', s: `d${i}`, c: 'XX' }]),
      ...[0, 1].map((i) => ({ k: 'flip', s: `p0.${i}`, c: g.p[i] }))]);
    // la banque se retourne après un temps, puis viennent les troisièmes cartes
    after(first + 500, () => {
      const wait = ctx.table([0, 1].map((i) => ({ k: 'flip', s: `d${i}`, c: g.b[i] })));
      if (g.natural) { ctx.say('naturel'); return after(wait + 900, () => done(back)); }
      const more = [...(g.p[2] ? [[`p0.2`, g.p[2]]] : []), ...(g.b[2] ? [['d2', g.b[2]]] : [])];
      if (!more.length) return after(wait + 350, () => done(back));
      after(wait + 450, () => {
        ctx.say('tire');
        const next = () => { const c = more.shift(); if (!c) return done(back); after(ctx.table([{ k: 'card', s: c[0], c: 'XX' }, { k: 'flip', s: c[0], c: c[1] }]) + 420, next); };
        next();
      });
    });
  }
  ctx.say(['bonjour', 'bonjour2', 'mise']);
  refresh('Choisis un jeton, puis un camp : Joueur, Banque ou Égalité.');
  return {
    key(code) { if (code === 'Space') { if (last) bet(last); else refresh('Choisis d\'abord un camp.'); return true; } return ui.key(code); },
    // se lever pendant la donne : elle est déjà réglée, il reste à montrer les cartes
    close() {
      clearTimeout(timer);
      if (!shown) { ctx.bank.show(); ctx.table([...g.p.map((c, i) => ({ k: 'flip', s: `p0.${i}`, c })), ...g.b.map((c, i) => ({ k: 'flip', s: `d${i}`, c }))]); }
      ui.dispose(); pearls.remove();
    },
  };
}
