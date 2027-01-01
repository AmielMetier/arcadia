// La vie de la caméra : les pas, l'inertie des mains, la respiration, le champ qui s'ouvre en course. Sans DOM ni three :
// testé par tools/test-backrooms.mjs. La scène pose ce que step() rend ; les forces viennent de life.js.
export const STRIDE = { walk: 0.85, run: 1.25 }; // la longueur d'un pas, en mètres
export const LAG_MAX = 0.075; // les mains ne s'écartent jamais du regard de plus de 4,3°
export const KICK = 6; // degrés de champ en plus à pleine course
const W = 17; // la raideur des bras (rad/s) et leur amortissement : ils rattrapent le regard en un quart de seconde,
const Z = 0.72; // en le dépassant à peine
const SUB = 1 / 120;
const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// La phase des pas du joueur de cet écran : un entier, et un pied se pose. Elle seule décide du bruit, du balancement de
// la tête et des jambes : ils ne peuvent pas se désaccorder. add() rend vrai quand un pied se pose.
export function stridePhase({ walk, run } = STRIDE) {
  let n = 0;
  let was = 0;
  return {
    add(dist, running) {
      was = n;
      n += dist / (running ? run : walk);
      return Math.floor(n) > Math.floor(was);
    },
    land: () => (was = n = Math.ceil(n)), // retombé d'un saut : les deux pieds sont au sol
    at: (a = 1) => was + (n - was) * a, // entre deux pas du moteur, comme la position (a de 0 à 1)
  };
}

export function camLife() {
  const out = { x: 0, y: 0, roll: 0, pitch: 0, handX: 0, handY: 0, lagYaw: 0, lagPitch: 0, lagRoll: 0, beamYaw: 0, beamPitch: 0, fov: 0 };
  let who = null;
  let g = 0; // l'ampleur du pas (0 à l'arrêt), qui monte et redescend : la tête ne retombe pas d'un coup
  let run = 0;
  let own = 0; // les pas d'un joueur qu'on regarde : on ne connaît que son allure
  let br = 0;
  let kick = 0;
  let cy = 0;
  let cp = 0;
  const hy = { p: 0, v: 0 };
  const hp = { p: 0, v: 0 };
  const pull = (h, to, dt) => {
    h.v += (W * W * (to - h.p) - 2 * Z * W * h.v) * dt;
    h.p += h.v * dt;
    if (Math.abs(to - h.p) > LAG_MAX * 3) h.p = to - Math.sign(to - h.p) * LAG_MAX * 3; // un demi-tour ne laisse pas les bras derrière
  };
  const soft = (e) => LAG_MAX * Math.tanh(e / LAG_MAX);
  return {
    // q : { who, yaw, pitch, moving, running, air, steps (null : pas connus), tired (0 à 1) } ; k : la force de chacun
    step(dt, q, k) {
      if (q.who !== who) {
        // un autre joueur, un autre étage : pas d'élan pris sur le saut du regard
        who = q.who;
        cy = hy.p = q.yaw;
        cp = hp.p = q.pitch;
        hy.v = hp.v = g = run = kick = 0;
      }
      const go = q.moving && !q.air ? 1 : 0;
      g += (go - g) * Math.min(1, dt * 9);
      run += ((q.running ? 1 : 0) - run) * Math.min(1, dt * 5);
      if (go) own += dt * (q.running ? 3.5 : 2.5);
      const s = q.steps ?? own;
      // la tête : au plus bas quand un pied se pose, penchée vers le pied d'appui entre deux
      const b = g * k.bob;
      out.y = -Math.cos(TAU * s) * (0.018 + 0.023 * run) * b;
      out.x = Math.sin(Math.PI * s) * (0.008 + 0.008 * run) * b;
      out.roll = -Math.sin(Math.PI * s) * (0.006 + 0.003 * run) * b;
      // la respiration : quatorze par minute au repos, haletante et ample après une longue course
      br = (br + dt * TAU * (0.23 + 0.5 * q.tired)) % (TAU * 1000);
      const r = k.breath * (1 + 2.2 * q.tired) * (1 - 0.5 * g);
      out.y += Math.sin(br) * 0.0035 * r;
      out.pitch = Math.sin(br + 0.6) * 0.002 * r;
      // les mains suivent le regard comme au bout d'un ressort, et le pas avec un temps de retard sur la tête
      const dy = wrap(q.yaw - cy);
      const dp = q.pitch - cp;
      const n = Math.max(1, Math.ceil(dt / SUB - 1e-6));
      for (let i = 1; i <= n; i++) {
        pull(hy, cy + (dy * i) / n, dt / n);
        pull(hp, cp + (dp * i) / n, dt / n);
      }
      cy += dy;
      cp = q.pitch;
      out.lagYaw = soft(hy.p - cy) * k.sway;
      out.lagPitch = soft(hp.p - cp) * k.sway;
      out.lagRoll = -out.lagYaw * 0.5;
      const hs = Math.PI * s - 0.5;
      out.handX = Math.sin(hs) * (0.007 + 0.004 * run) * b;
      out.handY = -Math.cos(2 * hs) * (0.006 + 0.004 * run) * b - 0.02 * run * g + Math.sin(br - 0.5) * 0.003 * r;
      // le faisceau part de la main : il a son retard, et chaque pas le secoue un peu
      out.beamYaw = out.lagYaw - Math.sin(hs) * (0.006 + 0.012 * run) * b;
      out.beamPitch = out.lagPitch - Math.cos(2 * hs) * (0.004 + 0.009 * run) * b;
      // le champ s'ouvre en une demi-seconde quand on s'élance
      kick = q.running && q.moving ? Math.min(1, kick + dt * 2.2) : Math.max(0, kick - dt * 3);
      out.fov = kick * kick * (3 - 2 * kick) * KICK * k.kick;
      return out;
    },
  };
}
