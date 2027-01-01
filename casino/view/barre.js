// Arcadia Casino : les pièces communes aux barres de jeu (jetons, compteurs, boutons ronds), sur le modèle des casinos en ligne :
// à gauche ce qu'on a et ce qu'on mise, au milieu le jeu, à droite le gros bouton.
import { fmt } from '../engine/economy.js';

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICO = {
  play: svg('<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>'),
  spin: svg('<path d="M19.500 9A8 8 0 0 0 5 8.200M4.500 15A8 8 0 0 0 19 15.800"/><path d="M4.600 3.800V8.600H9.400M19.400 20.200V15.400H14.600"/>'),
  auto: svg('<path d="M6.500 7.500a4.500 4.500 0 1 0 0 9c4 0 7-9 11-9a4.500 4.500 0 1 1 0 9c-4 0-7-9-11-9z"/>'),
  stop: svg('<rect x="7" y="7" width="10" height="10" rx="1.500" fill="currentColor"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'), cross: svg('<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>'),
  hand: svg('<path d="M8 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8c0 4-2.500 6.500-6 6.500-2.700 0-4-1.200-5.300-3.500L4 13.800c-.700-1.300 1-2.500 2-1.400z"/>'),
  split: svg('<path d="M12 4v16M8.500 8 4.500 12l4 4M15.500 8l4 4-4 4"/>'), shield: svg('<path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.200 7 9 4.100-1.800 7-4.700 7-9V6z"/>'), check: svg('<path d="m5 12.500 4.800 4.800L19.500 7.500"/>'),
  info: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 11.200v5M12 7.800v.1"/>'), door: svg('<path d="M14 4H6v16h8M11 12h9M17 9l3 3-3 3"/>'),
  undo: svg('<path d="M8.500 5 4 9.500 8.500 14M4.500 9.500H14a5 5 0 0 1 0 10H9"/>'), trash: svg('<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 12.500h8L17 7"/>'),
  two: '<em>×2</em>', j: '<em>J</em>', b: '<em>B</em>', egal: '<em>=</em>',
};
// jetons : la couleur suit le rang du jeton dans la barre ; au salon VIP les montants sont plus gros, pas les jetons
const CHIP = ['#7d8794', '#e0243f', '#2467e0', '#0f9a53', '#23202b', '#8a35c9'];
export const jeton = (v, attr, i = 0) => `<button role="radio" class="jeton" ${attr}="${v}" style="--c:${CHIP[i % CHIP.length]}" aria-label="${fmt(v)}"><span>${v < 100 ? `${v}<small>c</small>` : `${v / 100}<small>€</small>`}</span></button>`;
export const jetons = (list, attr, label = 'Mise') => `<div class="bets" role="radiogroup" aria-label="${label}">${list.map((v, i) => jeton(v, attr, i)).join('')}</div>`;

// compteurs : le solde (data-cap) est tenu à jour par le HUD
export const meter = (name, attr, value = '') => `<div class="meter ${attr}"><span>${name}</span><b data-${attr}>${value}</b></div>`;
export const solde = () => meter('Solde', 'cap', document.querySelector('#cap').textContent);
export const stepper = (name, k, keys) => `<div class="stepper"><span>${name}</span><div><button data-step="${k}:-1" aria-label="${name} : moins" title="${keys[0]}">${ICO.minus}</button><b data-v="${k}"></b><button data-step="${k}:1" aria-label="${name} : plus" title="${keys[1]}">${ICO.plus}</button></div></div>`;
export const outils = (help = 'Règles') => `<div class="tools"><button data-help aria-label="${help}" title="${help} (G)">${ICO.info}</button><button data-close aria-label="Se lever" title="Se lever (Échap)">${ICO.door}</button></div>`;
export const rond = ({ attr, tone, icon, label, hint = '', cls = '' }) => `<button class="rond ${tone} ${cls}" ${attr}><i>${ICO[icon]}</i><span>${label}</span>${hint ? `<kbd>${hint}</kbd>` : ''}</button>`;
