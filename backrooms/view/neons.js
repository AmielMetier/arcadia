// Les néons qui vivent : l'éclat d'un tube au fil du temps, par pas de 1/15 s. Sans DOM ni three (tools/test-backrooms.mjs).
// La même valeur k (0 éteint, 1 plein) fait la lumière sur les murs, la couleur du tube et son grésillement (sfx.tube).
//  - 'flicker' : le tube mourant de la carte, de longs calmes coupés de rafales de claquements ;
//  - weak : un tube allumé mais fatigué. Il tient, frémit de 5 à 15 % par épisodes, et coupe net une fraction de seconde
//    de temps en temps. Quelques-uns seulement (isWeak), toujours les mêmes pour une carte donnée.
export const TICK = 1 / 15;
export const WEAK_R = 18; // plus loin, un tube fatigué ne bouge pas : personne ne le verrait
const WEAK_PART = 0.12;

export const isWeak = (l) => {
  const h = Math.sin(l.x * 12.9898 + l.z * 78.233) * 43758.5453;
  return l.state === 'on' && !l.safe && h - Math.floor(h) < WEAK_PART;
};
export const tubeState = (weak, rnd = Math.random) => ({ k: 1, weak, calm: rnd() * (weak ? 8 : 4), burst: 0, deep: 0.05 + rnd() * 0.1, cut: 0 });

// un pas : rend le nouvel éclat ; f.lit est vrai quand une rafale commence (les étincelles des Tuyauteries).
// soft : « Réduire les flashs », plus rien ne s'éteint d'un coup ; amount : la force du tremblement d'un tube fatigué
export function tickTube(f, { soft = false, amount = 1, rnd = Math.random } = {}) {
  f.lit = false;
  if (f.weak) {
    if (!(amount > 0)) return 1;
    if (f.cut > 0) {
      f.cut--;
      return f.cut ? 0.06 : 1;
    }
    if (f.burst > 0) {
      f.burst -= TICK;
      if (f.burst <= 0) f.calm = 2.5 + rnd() * 9;
      // (l'éclat saute d'un palier à l'autre, il ne glisse pas : c'est le ballast qui décroche)
      return rnd() < 0.45 ? f.k : Math.max(0.5, 1 - (soft ? 0.05 : f.deep) * (0.35 + 0.65 * rnd()) * amount);
    }
    if ((f.calm -= TICK) > 0) return 1;
    if (!soft && rnd() < 0.22) {
      f.cut = 1 + Math.ceil(rnd() * 2); // une micro-coupure : une ou deux images de la lampe
      f.calm = 3 + rnd() * 9;
      return 0.06;
    }
    f.burst = 0.6 + rnd() * 2.4;
    f.lit = true;
    return f.k;
  }
  // un tube mourant : allumé longtemps, puis une rafale de claquements (0,2 à 0,9 s), parfois éteint un moment
  const low = soft ? 0.7 : 0;
  if (f.burst > 0) {
    f.burst -= TICK;
    if (f.burst > 0) return rnd() < 0.5 ? low : Math.max(low, 0.55 + rnd() * 0.45);
    f.calm = 1.2 + rnd() * 5;
    return rnd() < 0.18 ? low : 1; // parfois il reste éteint jusqu'à la prochaine rafale
  }
  if ((f.calm -= TICK) <= 0) {
    f.burst = 0.2 + rnd() * 0.7;
    f.lit = true;
  }
  return f.k;
}
