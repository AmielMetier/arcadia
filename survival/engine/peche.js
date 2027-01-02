// survival/engine/peche.js — le bras de fer avec un poisson : on garde le clic pour ramener, on relâche quand la ligne force. Sans écran, pour être testé.
import { clamp } from './rng.js';
/** f : force du poisson (1 à 5) */
export const ferre = (f, g = Math.random() * 99) => ({ f, g, t: 0, pr: .3, te: .3, mou: 0, tire: 0 });
/** avance de dt ; tient : le joueur ramène. Rend 'pris', 'perdu' ou '' */
export function combat(c, tient, dt) {
  c.t += dt; const s = Math.sin(c.t * (1.5 + c.f * .16) + c.g) + .7 * Math.sin(c.t * 2.9 + c.g * 2.3); c.tire = clamp((s - .35) * 1.6) * Math.min(1, c.t * 1.5); // le poisson tire par à-coups
  if (tient) { c.te += dt * (.27 + .035 * c.f + (.16 + .09 * c.f) * c.tire); c.pr += dt * .4 / (.72 + .36 * c.f) * (1 - .65 * c.tire); c.mou = 0; } else { c.te -= dt * (.95 - .1 * c.f * c.tire); c.pr -= dt * (.012 + .016 * c.f) * (.4 + c.tire); }
  if (c.te <= 0) { c.te = 0; c.mou += dt; } if (c.te >= 1 || c.pr <= 0 || c.mou > 2.6) return 'perdu'; return c.pr >= 1 ? 'pris' : '';
}
