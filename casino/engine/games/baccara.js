// Arcadia Casino : baccara (punto banco). On mise sur la main la plus proche de 9 : Joueur, Banque ou Égalité.
// As = 1, dix et figures = 0 ; on ne garde que le chiffre des unités. La troisième carte suit une règle fixe : rien à décider.
import { shoe as newShoe } from '../cards.js';

export const CHIPS = [10, 50, 100, 500, 1000];
export const SIDES = ['joueur', 'banque', 'egalite'];
const CUT = 52; // moins d'un jeu dans le sabot : on rebat

export const value = (c) => (c[0] === 'A' ? 1 : '23456789'.includes(c[0]) ? +c[0] : 0);
export const total = (cards) => cards.reduce((a, c) => a + value(c), 0) % 10;

// la banque tire-t-elle ? bank : son total ; third : valeur de la troisième carte du joueur (null s'il est resté)
export function bankDraws(bank, third) {
  if (third == null) return bank <= 5;
  if (bank <= 2) return true;
  if (bank === 3) return third !== 8;
  if (bank === 4) return third >= 2 && third <= 7;
  if (bank === 5) return third >= 4 && third <= 7;
  return bank === 6 && (third === 6 || third === 7);
}

// ce que rend une mise (mise comprise) : 1 pour 1 sur le joueur, 5 % de commission sur la banque, 8 pour 1 sur l'égalité
export function payout(side, out, bet) {
  if (side === out) return side === 'joueur' ? bet * 2 : side === 'banque' ? Math.floor(bet * 1.95) : bet * 9;
  return out === 'egalite' ? bet : 0;
}

export function deal(shoe, randInt) {
  let s = shoe, reshuffled = false;
  if (!s || s.length < CUT) { reshuffled = true; s = newShoe(randInt, 6); }
  const p = [s.pop()], b = [s.pop()]; p.push(s.pop()); b.push(s.pop());
  const natural = total(p) >= 8 || total(b) >= 8;
  if (!natural) {
    let third = null;
    if (total(p) <= 5) { p.push(s.pop()); third = value(p[2]); }
    if (bankDraws(total(b), third)) b.push(s.pop());
  }
  const a = total(p), c = total(b);
  return { shoe: s, reshuffled, p, b, natural, out: a > c ? 'joueur' : a < c ? 'banque' : 'egalite' };
}
