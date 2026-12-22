// Arcadia Casino : les clients qui jouent aux cartes (décor). Une donne entière est décidée d'avance avec les vraies règles
// et rendue sous forme d'événements datés, que la table rejoue : { t (ms), k: 'card' | 'flip' | 'chips', … }.
// Places : g<client>.<carte> pour les clients, d<carte> pour la banque, c<carte> pour les cartes communes, comme dans les vraies parties.
import { handValue, cardValue, isBlackjack } from './games/blackjack.js';
import { best, compare, qualifies } from './games/holdem.js';
import { shoe } from './cards.js';

const CARD = 260;
// un client prudent : il tire jusqu'à 17, mais s'arrête à 13 quand la banque montre une petite carte
const wants = (cards, up) => { const { total } = handValue(cards); return total < 13 || (total < 17 && cardValue(up) > 6); };

export const settleBlackjack = (cards, dealer) => {
  const a = handValue(cards).total, b = handValue(dealer).total;
  if (a > 21) return 0;
  if (isBlackjack(cards) !== isBlackjack(dealer)) return isBlackjack(cards) ? 2.5 : 0;
  return b > 21 || a > b ? 2 : a === b ? 1 : 0; // ce que devient la mise
};
export const settleHoldem = (hole, dealer, board) => {
  const d = best([...dealer, ...board]).rank, c = compare(best([...hole, ...board]).rank, d);
  return !qualifies(d) || c > 0 ? 2 : c === 0 ? 1 : 0;
};

// les mains de n clients face à la carte visible `up` de la banque (pendant la donne d'un joueur)
export function guestsBlackjack(n, up, randInt, deck = shoe(randInt, 6), t = 0) {
  const evs = [], hands = Array.from({ length: n }, () => []), bets = hands.map(() => 1 + randInt(4));
  bets.forEach((b, g) => evs.push({ t, k: 'chips', g, n: b }));
  const give = (g) => { const c = deck.pop(); evs.push({ t, k: 'card', s: `g${g}.${hands[g].length}`, c }); hands[g].push(c); t += CARD; };
  for (let r = 0; r < 2; r++) for (let g = 0; g < n; g++) give(g);
  t += 700;
  hands.forEach((h, g) => { while (wants(h, up)) { give(g); t += 650; } if (handValue(h).total > 21) evs.push({ t, k: 'chips', g, n: 0 }); t += 350; });
  return { evs, hands, bets, end: t, deck };
}
// une donne complète, banque comprise, quand aucun joueur n'est à la table
export function roundBlackjack(n, randInt) {
  const deck = shoe(randInt, 6), dealer = [deck.pop(), deck.pop()];
  const evs = [{ t: 0, k: 'card', s: 'd0', c: dealer[0] }, { t: CARD, k: 'card', s: 'd1', c: 'XX' }];
  const p = guestsBlackjack(n, dealer[0], randInt, deck, CARD * 2); let t = p.end + 400;
  evs.push(...p.evs, { t, k: 'flip', s: 'd1', c: dealer[1] }); t += 800;
  if (p.hands.some((h) => handValue(h).total <= 21)) while (handValue(dealer).total < 17) { const c = deck.pop(); evs.push({ t, k: 'card', s: 'd' + dealer.length, c }); dealer.push(c); t += 700; }
  p.hands.forEach((h, g) => evs.push({ t: t + 300, k: 'chips', g, n: p.bets[g] * settleBlackjack(h, dealer) }));
  return { evs, hands: p.hands, dealer, end: t + 300 };
}
export function roundHoldem(n, randInt) {
  const deck = shoe(randInt, 1), hands = Array.from({ length: n }, () => [deck.pop(), deck.pop()]), dealer = [deck.pop(), deck.pop()], board = deck.splice(-5);
  const evs = [], bets = hands.map(() => 1 + randInt(3)); let t = 0;
  const push = (ms, e) => { evs.push({ t, ...e }); t += ms; };
  bets.forEach((b, g) => push(0, { k: 'chips', g, n: b }));
  for (let r = 0; r < 2; r++) { for (let g = 0; g < n; g++) push(CARD, { k: 'card', s: `g${g}.${r}`, c: 'XX' }); push(CARD, { k: 'card', s: 'd' + r, c: 'XX' }); }
  for (let k = 0; k < 3; k++) push(CARD, { k: 'card', s: 'c' + k, c: board[k] });
  t += 1800; bets.forEach((b, g) => push(350, { k: 'chips', g, n: b * 3 })); // ils suivent : deux fois l'ante de plus
  for (const k of [3, 4]) push(900, { k: 'card', s: 'c' + k, c: board[k] });
  dealer.forEach((c, r) => push(350, { k: 'flip', s: 'd' + r, c }));
  hands.forEach((h, g) => h.forEach((c, r) => push(250, { k: 'flip', s: `g${g}.${r}`, c })));
  t += 500; hands.forEach((h, g) => push(0, { k: 'chips', g, n: bets[g] * 3 * settleHoldem(h, dealer, board) }));
  return { evs, hands, dealer, board, end: t };
}
