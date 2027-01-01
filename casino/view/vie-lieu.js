// Ce que le joueur règle et ce que ?debug (F8) coupe au casino : la caméra, le son du lieu, et chaque effet de l'image.
// Sans DOM ni three (tools/test-casino.mjs). Même mécanique que les Backrooms (backrooms/view/life.js).
import { makeLife } from '../../backrooms/view/life.js';

export const LIEU = makeLife({
  bob: 'Balancement des pas',
  breath: 'Respiration',
  kick: 'Champ élargi en course',
  blur: 'Flou de course',
  mirror: 'Reflets au sol',
  shade: 'Ombres de contact',
  halo: 'Halo lumineux',
  echo: 'Écho de la salle',
  crowd: 'Brouhaha',
  steps: 'Bruits de pas',
});
export const { life, setLife } = LIEU;

// Les réglages de l'image, du plus léger au plus beau (reflets et ombres : grande salle seulement). def : finesse (pixels par point, au plus) ; mirror : taille du
// miroir du sol (0 : aucun) ; shade : échantillons des ombres de contact ; edges : échantillons par pixel sur les bords ;
// halo : sa force ; people : la qualité des gens et des tenues (0 la plus fine, celle de gens.js)
export const LEVELS = {
  def: { basse: 0.75, moyenne: 1, haute: 1.25, ultra: 1.5 },
  mirror: { coupe: 0, moyen: 0.35, fin: 0.5 },
  shade: { coupe: 0, simple: 7, fine: 14 },
  edges: { coupe: 0, moyen: 2, fin: 4 },
  halo: { coupe: 0, doux: 0.6, plein: 1 },
  people: { mini: 3, basse: 2, moyenne: 1, haute: 0 },
};
// les qualités toutes faites (0 haute, 1 moyenne, 2 basse, 3 : allègement automatique seulement)
export const PRESETS = [
  { def: 'ultra', mirror: 'fin', shade: 'fine', edges: 'fin', halo: 'plein', people: 'haute' },
  { def: 'haute', mirror: 'coupe', shade: 'coupe', edges: 'fin', halo: 'coupe', people: 'moyenne' },
  { def: 'moyenne', mirror: 'coupe', shade: 'coupe', edges: 'fin', halo: 'coupe', people: 'basse' },
  { def: 'basse', mirror: 'coupe', shade: 'coupe', edges: 'moyen', halo: 'coupe', people: 'mini' },
];
// un choix gardé par le navigateur : ce qui manque ou n'existe plus reprend la qualité haute
export const cleanGfx = (o) => Object.fromEntries(Object.keys(LEVELS).map((k) => [k, o && Object.hasOwn(LEVELS[k], o[k]) ? o[k] : PRESETS[0][k]]));
export const valuesOf = (g) => Object.fromEntries(Object.keys(LEVELS).map((k) => [k, LEVELS[k][g[k]]]));

// La part du hall d'entrée dans l'écho, de 0 (la salle, moquette et rideaux) à 1 (marbre et colonnes), selon z ; il est
// ouvert sur la salle par l'arche, à z = 16
export const marble = (z) => { const k = Math.max(0, Math.min(1, (z - 14.5) / 4)); return k * k * (3 - 2 * k); };
