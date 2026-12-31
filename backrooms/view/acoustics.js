// L'acoustique des lieux : deux salles par niveau, une petite (couloir, réduit) et une grande (hall, halle), fondues l'une
// dans l'autre selon l'espace autour de l'oreille. Sans DOM ni AudioContext : testé par tools/test-backrooms.mjs.
//  len, curve : durée et chute de la queue ; pre : le silence avant les murs ; taps : les premiers échos [ms, force] ;
//  modes : le métal qui sonne [Hz, force, durée] ; lp : ce que la salle garde des aigus ; wet : la part d'écho du niveau ;
//  from, to : l'espace (spaceAt d'app.js) où l'on quitte la petite salle, et où l'on n'entend plus que la grande.
const FAR = [[23, 0.9], [41, 0.6], [67, 0.45], [97, 0.35], [131, 0.25], [173, 0.18]];
const NEAR = [[5, 0.8], [9, 0.65], [14, 0.5], [21, 0.36], [30, 0.24], [43, 0.15]];
const soft = (taps, k) => taps.map(([ms, a]) => [ms, a * k]);
const BELL = [[183, 0.05, 2.6], [266, 0.04, 2.2], [412, 0.035, 1.8], [589, 0.03, 1.4], [913, 0.02, 1.0], [1342, 0.014, 0.7], [2210, 0.008, 0.45]];
export const ROOMS = [
  // Level 0 : la moquette, le papier peint et le faux plafond boivent tout. Presque rien ne revient, et sourd
  { wet: 0.3, from: 0.15, to: 0.75, small: { len: 0.4, curve: 3, pre: 4, taps: soft(NEAR, 0.4), lp: 2200 }, big: { len: 0.7, curve: 3, pre: 12, taps: soft(FAR, 0.35), lp: 2700 } },
  // Level 1 : le béton ; un poste de garde sonne creux, la halle traîne
  { wet: 0.5, from: 0.15, to: 0.6, small: { len: 1.1, curve: 2.6, pre: 5, taps: NEAR, lp: 5600 }, big: { len: 3.4, curve: 2.6, pre: 18, taps: FAR, lp: 5200 } },
  // Poolrooms : le carrelage et l'eau, long et diffus partout, même dans un tunnel
  { wet: 0.62, from: 0, to: 0.45, small: { len: 2.2, curve: 2.2, pre: 7, taps: soft(NEAR, 0.7), lp: 7600 }, big: { len: 4.5, curve: 2.2, pre: 18, taps: FAR, lp: 7000 } },
  // Tuyauteries : une galerie étroite sous du métal ; les chaufferies sonnent comme une cloche
  {
    wet: 0.55, from: 0.12, to: 0.6,
    small: { len: 1.7, curve: 2.4, pre: 4, taps: [...NEAR, [58, 0.3], [89, 0.22], [143, 0.14]], modes: BELL.map(([f, a, d]) => [f * 1.31, a * 0.9, d * 0.45]), lp: 6200 },
    big: { len: 3.5, curve: 2.4, pre: 18, taps: [[19, 0.8], [31, 0.75], [58, 0.6], [89, 0.5], [143, 0.42], [211, 0.33], [307, 0.26], [420, 0.18], [560, 0.12]], modes: BELL, lp: 6000 },
  },
  // l'hôtel : tapis et tentures ; seul le hall de marbre renvoie (sa part vient d'app.js)
  { wet: 0.38, from: 0.3, to: 1, small: { len: 0.5, curve: 3, pre: 4, taps: soft(NEAR, 0.5), lp: 2600 }, big: { len: 2.3, curve: 2.8, pre: 16, taps: FAR, lp: 4800 } },
  // le mall : une boutique, ou les grands volumes carrelés (la part d'écho de chaque salle : view/mallAudio.js)
  { wet: 0.46, from: 0.15, to: 0.6, small: { len: 1, curve: 2.6, pre: 6, taps: NEAR, lp: 4600 }, big: { len: 3.9, curve: 2.5, pre: 18, taps: FAR, lp: 5200 } },
];

// la part de la grande salle, de 0 à 1 ; hard : un sol de pierre sous les pieds (le hall de l'hôtel)
export function bigPart(level, space, hard = false) {
  const R = ROOMS[level] || ROOMS[0];
  if (level === 4 && hard) return 1;
  const p = Math.max(0, Math.min(1, (space - R.from) / (R.to - R.from)));
  return p * p * (3 - 2 * p);
}

// la réponse d'une salle, à gauche et à droite
export function impulse(sr, R, rnd = Math.random) {
  const n = Math.floor(sr * R.len);
  const pre = Math.floor((sr * R.pre) / 1000);
  return [0, 1].map((ch) => {
    const d = new Float32Array(n);
    for (let i = pre; i < n; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - (i - pre) / (n - pre), R.curve) * 0.6;
    for (const [ms, a] of R.taps) {
      const i = Math.floor((sr * (ms + (ch ? ms * 0.1 + 2 : 0))) / 1000);
      if (i < n) d[i] += (rnd() < 0.5 ? -1 : 1) * a;
    }
    for (const [f, a, dec] of R.modes || []) {
      const w = (TAU * f * (1 + (ch ? 0.004 : 0))) / sr;
      const ph = rnd() * TAU;
      for (let i = pre, m = Math.min(n, Math.floor(sr * dec * 2.2)); i < m; i++) d[i] += Math.sin(w * i + ph) * a * Math.exp(-(i - pre) / (sr * dec * 0.45));
    }
    return d;
  });
}
const TAU = Math.PI * 2;
