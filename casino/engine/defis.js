// Arcadia Casino : les défis du jour. Trois par jour, les mêmes pour tout le monde, tirés de la date ; chacun rapporte un petit
// lot, et les trois réunis un de plus. Gardés dans le porte-monnaie (w.defis). Moteur pur : pas de DOM.
import { seeded } from './rng.js';

const CARDS = ['blackjack', 'poker', 'baccara'];
// on : ce qui compte ('bet' une mise, 'win' une manche gagnée, 'big' un gain d'au moins `x` fois la mise, 'who' une personne, 'do' un geste)
export const DEFIS = [
  { id: 'bj', text: 'Gagne 3 mains au blackjack', on: 'win', games: ['blackjack'], n: 3, prize: 200 },
  { id: 'he', text: "Gagne 2 mains au Hold'em", on: 'win', games: ['poker', 'holdem'], n: 2, prize: 200 },
  { id: 'ba', text: 'Gagne 3 donnes au baccara', on: 'win', games: ['baccara'], n: 3, prize: 200 },
  { id: 'rl', text: 'Gagne 2 fois à la roulette', on: 'win', games: ['roulette'], n: 2, prize: 200 },
  { id: 'sl', text: 'Lance 15 fois une machine à sous', on: 'bet', games: ['slots'], n: 15, prize: 150 },
  { id: 'ca', text: 'Ouvre 2 caisses', on: 'bet', games: ['cases'], n: 2, prize: 150 },
  { id: 'x5', text: 'Gagne au moins 5 fois ta mise', on: 'big', x: 5, n: 1, prize: 300 },
  { id: 'to', text: 'Joue à 3 jeux différents', on: 'kind', n: 3, prize: 200 },
  { id: 'ct', text: 'Joue 8 mains aux tables de cartes', on: 'bet', games: CARDS, n: 8, prize: 200 },
  { id: 'wh', text: 'Tourne la grande roue', on: 'do', what: 'wheel', n: 1, prize: 100 },
  { id: 'dr', text: 'Commande un verre au bar', on: 'do', what: 'drink', n: 1, prize: 100 },
  { id: 'pa', text: 'Parle à 4 personnes dans la salle', on: 'who', n: 4, prize: 150 },
  { id: 'ap', text: 'Applaudis devant la scène', on: 'do', what: 'clap', n: 1, prize: 100 },
];
export const BONUS = 200; // les trois réussis
const EASY = ['wh', 'dr', 'pa', 'ap'];
const byId = (id) => DEFIS.find((d) => d.id === id);

// un geste facile et deux défis de jeu, toujours les mêmes pour une date donnée
export function pick(day) {
  let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = seeded(h), games = DEFIS.filter((d) => !EASY.includes(d.id)).map((d) => d.id);
  const a = games.splice(r(games.length), 1)[0], b = games.splice(r(games.length), 1)[0];
  return [EASY[r(EASY.length)], a, b];
}
const fresh = (day) => ({ day, n: [0, 0, 0], paid: [false, false, false], all: false, seen: [] });

// les défis d'aujourd'hui, remis à zéro quand le jour change
export function today(w, day) {
  if (!w.defis || w.defis.day !== day) w.defis = fresh(day);
  return pick(day).map((id, i) => ({ ...byId(id), have: w.defis.n[i], done: w.defis.n[i] >= byId(id).n, paid: w.defis.paid[i] }));
}

// note ce que le joueur vient de faire : { on, game, mult, what, who }
export function note(w, day, ev) {
  today(w, day).forEach((d, i) => {
    if (d.done) return;
    const s = w.defis;
    if (d.on === 'kind') { if (ev.on === 'bet') once(s, 'g:' + ev.game) && s.n[i]++; return; }
    if (d.on === 'who') { if (ev.on === 'who' && ev.who) once(s, 'p:' + ev.who) && s.n[i]++; return; }
    if (d.on === 'big') { if (ev.on === 'win' && ev.mult >= d.x) s.n[i]++; return; }
    if (d.on !== ev.on || (d.games && !d.games.includes(ev.game)) || (d.what && d.what !== ev.what)) return;
    s.n[i]++;
  });
}
const once = (s, k) => !s.seen.includes(k) && s.seen.length < 40 && !!s.seen.push(k);

// les lots gagnés et pas encore versés : [{ text, prize }] (à créditer par l'appelant)
export function collect(w, day) {
  const out = [];
  today(w, day).forEach((d, i) => { if (d.done && !d.paid) { w.defis.paid[i] = true; out.push({ text: d.text, prize: d.prize }); } });
  if (!w.defis.all && w.defis.paid.every(Boolean)) { w.defis.all = true; out.push({ text: 'Les trois défis du jour', prize: BONUS }); }
  return out;
}

// relit une sauvegarde
export function loadDefis(raw) {
  if (!raw || typeof raw !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(raw.day) || !Array.isArray(raw.n) || !Array.isArray(raw.paid)) return null;
  const s = fresh(raw.day);
  s.n = s.n.map((_, i) => (Number.isInteger(raw.n[i]) && raw.n[i] >= 0 && raw.n[i] < 1000 ? raw.n[i] : 0));
  s.paid = s.paid.map((_, i) => raw.paid[i] === true); s.all = raw.all === true;
  s.seen = Array.isArray(raw.seen) ? raw.seen.filter((k) => typeof k === 'string' && k.length < 40).slice(0, 40) : [];
  return s;
}
