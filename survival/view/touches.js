// survival/view/touches.js — les commandes et leurs touches. Le jeu ne connaît que le code d'origine de chaque action ; « traduit » y ramène la touche choisie par le joueur.
export const ACTIONS = [
  ['Se déplacer', [['KeyW', 'Avancer'], ['KeyS', 'Reculer'], ['KeyA', 'Aller à gauche'], ['KeyD', 'Aller à droite'], ['ShiftLeft', 'Courir'], ['Space', 'Sauter, remonter dans l’eau'], ['KeyC', 'S’accroupir, plonger']]],
  ['Agir', [['KeyE', 'Ramasser, ouvrir, monter'], ['KeyF', 'Boire à la gourde, sac d’une bête'], ['KeyR', 'Tourner une construction'], ['KeyT', 'Appeler la bête la plus proche'], ['KeyV', 'Vue de dos sur une monture'], ['AltLeft', 'Tirer une flèche somnifère']]],
  ['Écrans', [['Tab', 'Sac et fabrication'], ['KeyK', 'Savoirs'], ['KeyM', 'Carte'], ['KeyB', 'Créatures'], ['KeyJ', 'Carnet'], ['KeyL', 'Tribu'], ['Enter', 'Écrire aux autres']]],
];
const TOUS = ACTIONS.flatMap(([, l]) => l.map(([k]) => k)), FR = { KeyW: 'Z', KeyZ: 'W', KeyA: 'Q', KeyQ: 'A', Semicolon: 'M', KeyM: ',' }, MOTS = { ShiftLeft: 'Maj', ShiftRight: 'Maj droite', Space: 'Espace', Tab: 'Tab', AltLeft: 'Alt', AltRight: 'Alt Gr', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', Enter: 'Entrée', Backspace: 'Retour', CapsLock: 'Verr. maj', ArrowUp: 'Haut', ArrowDown: 'Bas', ArrowLeft: 'Gauche', ArrowRight: 'Droite', Backquote: '²', Escape: 'Échap' };
let plan = null; const fr = /^fr/i.test(navigator.language || 'fr');
export const planClavier = async () => { try { plan = await navigator.keyboard.getLayoutMap(); } catch { plan = null; } };
// Windows rend parfois un accent à la place d'une lettre : on ne croit le clavier que si la réponse est plausible
const lu = (c) => { const k = plan?.get(c); return k && (!/^Key[^M]$/.test(c) || /^[a-zà-ÿ]$/i.test(k)) ? k : ''; };
/** ce qui est écrit sur la touche, selon le clavier du joueur */
export const nomCode = (c) => MOTS[c] || (lu(c) || (fr && FR[c]) || c.replace(/^(Key|Digit|Numpad)/, '')).toUpperCase();
let T0 = null; const CLE = { E: 'KeyE', F: 'KeyF', K: 'KeyK', M: 'KeyM', B: 'KeyB', C: 'KeyC', R: 'KeyR', T: 'KeyT', V: 'KeyV', L: 'KeyL', J: 'KeyJ', Tab: 'Tab' };
/** remplace {E}, {Tab}… par la touche du joueur */
export const tx = (s) => s.replace(/\{(\w+)\}/g, (m, k) => CLE[k] && T0 ? T0.nom(CLE[k]) : k);
/** C : { action: code choisi } */
export function creerTouches(C) {
  // sur un clavier français, la lettre M n'est pas à la place du M américain
  const defaut = (a) => a === 'KeyM' && nomCode('Semicolon') === 'M' ? 'Semicolon' : a, de = (a) => C[a] || defaut(a);
  return T0 = { de, nom: (a) => nomCode(de(a)), modifiees: () => TOUS.some((a) => C[a] && C[a] !== defaut(a)),
    /** touche appuyée → action ; '' si cette touche n'a plus de rôle */
    traduit(c) { for (const a of TOUS) if (de(a) === c) return a; return TOUS.includes(c) ? '' : c; },
    /** donne une touche à une action ; si elle servait déjà, les deux s'échangent. Rend l'action dérangée */
    donne(a, c) { const autre = TOUS.find((b) => b !== a && de(b) === c), av = de(a); C[a] = c; if (autre) C[autre] = av; return autre; }, remet() { for (const k in C) delete C[k]; } };
}
export const nomAction = (a) => { for (const [, l] of ACTIONS) for (const [k, n] of l) if (k === a) return n; return a; };
