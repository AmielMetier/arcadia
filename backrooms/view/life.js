// Ce qui rend le lieu vivant : un curseur et un interrupteur par système. Sans DOM ni three.
//  - le joueur règle les forces dans ⚙ (OPTS.life d'app.js, de 0 à 1,5) ;
//  - ?debug puis F8 (view/lifedebug.js) coupe un système à la fois, sans toucher aux réglages gardés.
// Qui s'en sert lit life('nom') : 0 = coupé. Le casino a sa propre liste (casino/view/vie-lieu.js), sur le même modèle.
export function makeLife(SYSTEMS) {
  const force = Object.fromEntries(Object.keys(SYSTEMS).map((k) => [k, 1]));
  const off = new Set();
  return {
    SYSTEMS,
    life: (k) => (off.has(k) ? 0 : force[k]),
    // les forces choisies ; une valeur abîmée ou absente vaut 1
    setLife(o) {
      for (const k in force) {
        const v = o ? o[k] : undefined;
        force[k] = typeof v === 'number' && v >= 0 ? Math.min(1.5, v) : 1;
      }
    },
    cut: (k, on = false) => (on ? off.delete(k) : off.add(k)),
    isCut: (k) => off.has(k),
  };
}

export const LIEU = makeLife({
  bob: 'Balancement des pas',
  sway: 'Inertie des bras et de la lampe',
  breath: 'Respiration',
  kick: 'Champ élargi en course',
  neons: 'Néons fatigués',
  low: 'Vapeur au ras du sol',
  tubes: 'Grésillement des néons',
  echo: 'Écho des lieux',
  amb: 'Ambiances',
  steps: 'Bruits de pas',
});
export const { SYSTEMS, life, setLife, cut, isCut } = LIEU;
