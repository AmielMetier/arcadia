// Circuits vivants : créatures géantes, animaux, spectateurs et objets qu'on percute (modèles de tools/jeux3d/kart_creatures.py).
// Tout ce qui peut toucher un kart ne dépend que du temps de course reçu par update(t) : chaque joueur voit la même chose au même moment,
// sans rien envoyer. Les spectateurs et les objets qui valsent sont décoratifs et propres à chaque écran.
// Un événement = une ligne dans VIE[circuit] : [type, réglages] ; les types sont dans TYPES.
const VIF = ['#ff3b4e', '#2f7bff', '#ffc928', '#24c46b', '#ff7a1a', '#b04dff', '#ff5fa8', '#16c8e0'];
const GENS = ['gens1', 'gens2', 'gens3'];
export const VIE = {
  gc: [
    ['troupeau', { n: 'mouton', sec: ['country'], nb: 8, s: 1.5, v: 7, pause: 9, r: 1.3, saut: 2.2, msg: 'Un troupeau traverse !' }],
    ['troupeau', { n: 'mouton', sec: ['country', 'cliff'], nb: 6, s: 1.5, v: 8, pause: 13, r: 1.3, saut: 2.2, dt: 9 }],
    ['public', { sec: ['country', 'cliff', 'dirt'], tous: 42, c: VIF }], ['objets', { n: 'cone', sec: ['country', 'cliff'], nb: 26, r: 0.6, c: VIF }], ['objets', { n: 'pneu1', sec: ['dirt', 'country'], nb: 16, r: 0.65, h: 0.25, c: VIF }],
  ],
  whisky: [
    ['yeti', { sec: ['winding', 'curve', 'climb', 'descent'], s: 3.6, msg: 'Le yéti lance des boules de neige !' }],
    ['troupeau', { n: 'pingouin', sec: ['ice', 'winding', 'curve', 'descent'], nb: 9, s: 1.6, v: 8, pause: 8, r: 1.1, saut: 1.8, glisse: true, c: VIF, msg: 'Des pingouins sur la piste !' }],
    ['public', { sec: ['ice', 'curve', 'climb', 'winding', 'descent'], tous: 55, c: VIF, avec: 'pingouin' }], ['objets', { n: 'boule', sec: ['ice', 'winding', 'curve', 'descent'], nb: 20, r: 0.7, h: 0.6 }],
  ],
  rainbow: [
    ['soucoupe', { sec: ['main'], s: 2.3, long: 130, msg: 'Évite le rayon de la soucoupe !' }], ['saut', { n: 'baleine', sec: ['main'], s: 6, haut: 46, bas: -50, loin: 70, T: 17, dur: 6, c: 'shock', msg: 'Une baleine de l’espace !' }], ['objets', { n: 'balle', sec: ['main', 'helix'], nb: 16, r: 0.8, h: 0.75, c: VIF }],
  ],
  jungle: [
    ['trex', { sec: ['forest', 'climb', 'court'], s: 4.4, v: 9, msg: 'Le T-Rex traverse la piste !' }], ['brachio', { sec: ['forest', 'climb'] }], ['volants', { n: 'ptero', nb: 5, sec: ['forest', 'climb', 'cliff'], s: 2.2, r: 60, haut: 26 }],
    ['plongeon', { sec: ['cliff', 'climb', 'forest'], s: 2.6, msg: 'Attention, un ptérodactyle plonge !' }], ['objets', { n: 'caisse', sec: ['forest', 'climb', 'court'], nb: 18, r: 0.75, h: 0.5 }], ['public', { sec: ['court', 'forest'], tous: 80, c: VIF }],
  ],
  castle: [
    ['dragon', { sec: ['garden', 'lava', 'bridge'], s: 3.3, long: 110, msg: 'Le dragon crache le feu !' }], ['fantomes', { sec: ['garden'], nb: 5, s: 1.5, msg: 'Des fantômes sur la piste !' }], ['fantomes', { sec: ['lava', 'garden'], nb: 4, s: 1.5, dt: 40 }], ['objets', { n: 'citrouille', sec: ['garden'], nb: 18, r: 0.7, s: 0.8 }],
  ],
  beach: [
    ['crabe', { sec: ['sand', 'prom', 'top'], s: 3.4, v: 6.5, msg: 'Le crabe géant arrive !' }], ['saut', { n: 'baleine', sec: ['sand', 'prom', 'board'], s: 5.2, haut: 26, bas: -18, loin: 78, large: true, T: 15, dur: 4.5, c: 'spray', msg: 'Une baleine saute au large !' }],
    ['public', { sec: ['prom', 'sand', 'top'], tous: 36, c: VIF }], ['objets', { n: 'balle', sec: ['sand', 'prom', 'top'], nb: 24, r: 0.8, h: 0.75, c: VIF }], ['objets', { n: 'cone', sec: ['top'], nb: 10, r: 0.6 }],
  ],
  abyss: [
    ['kraken', { sec: ['seabed', 'lagoon'], nb: 5, msg: 'Le kraken frappe !' }], ['survol', { n: 'baleine', sec: ['seabed'], s: 4.5, haut: 19, r: 48 }], ['volants', { n: 'poisson', nb: 26, sec: ['seabed'], s: 1.6, r: 18, haut: 5, c: VIF }], ['volants', { n: 'poisson', nb: 20, sec: ['seabed'], s: 1.3, r: 14, haut: 4, c: VIF, dt: 300 }],
    ['objets', { n: 'balle', sec: ['lagoon', 'seabed', 'surf'], nb: 14, r: 0.8, h: 0.75, c: VIF }],
  ],
};
const PARENT = { machoire: 'tete', queue2: 'queue1', cou2: 'cou1' };   // membre → celui qui le porte
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mod = (a, n) => ((a % n) + n) % n;

/** pose les habitants d'un circuit ; ctx : voir habillerCarte dans kart/index.html */
export function vivre(id, ctx) {
  const { THREE, PIECES, membres, mat, track, root, sol, nearest, interdit, hazards, anims, camera } = ctx, V3 = THREE.Vector3, N = track.N, L = track.length, rng = ctx.mulberry32(7331), rnd = (a, b) => a + rng() * (b - a);
  if (!VIE[id] || !PIECES || !PIECES.trex) return;
  const nomSec = (i) => track.secs[track.sec[i]].id, P = new V3(), Q = new V3(), _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _e = new THREE.Euler(), _c = new THREE.Color(), pris = [], troupes = [];
  const ecart = (d, e) => { let x = mod(d - e, L); return x > L / 2 ? x - L : x; };   // distance signée le long de la piste

  /** troupe : un modèle articulé dessiné en série (un dessin par membre), places refaites à chaque image ; au-delà de « loin », rien n'est dessiné */
  class Troupe {
    constructor(n, max, { loin = 260, ombre = true } = {}) {
      const M = membres(PIECES, n); this.M = []; this.n = 0; this.loin2 = loin * loin; this.noms = {};
      for (const k of [...M].sort((a, b) => (PARENT[a.p] ? 1 : 0) - (PARENT[b.p] ? 1 : 0) || (a.p === 'cou2' ? -1 : b.p === 'cou2' ? 1 : 0))) {
        let p = PARENT[k.p] || (k.p.startsWith('tibia') ? 'cuisse' + k.p.slice(5) : k.p === 'tete' && M.some((q) => q.p === 'cou2') ? 'cou2' : null);
        const im = new THREE.InstancedMesh(k.geo, mat, max); im.castShadow = ombre; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.setColorAt(0, _c.set('#fff')); root.add(im);
        this.M.push({ p: k.p, at: k.at, porte: p, im, m: new THREE.Matrix4() });
      }
      // l'ordre compte : le membre qui porte passe avant
      const fait = new Set(), O = []; while (O.length < this.M.length) for (const k of this.M) if (!fait.has(k.p) && (!k.porte || fait.has(k.porte))) { fait.add(k.p); O.push(k); }
      this.M = O; for (const k of O) { this.noms[k.p] = k; k.pere = k.porte ? this.noms[k.porte] : null; k.dx = k.at.map((v, i) => v - (k.pere ? k.pere.at[i] : 0)); } this.max = max; troupes.push(this);
    }
    /** place une créature : position, cap (elle regarde (dx, dz)), taille, couleur, rotations des membres { nom: [x, y, z] } */
    poser(x, y, z, cap, s, c, R = {}, rx = 0, rz = 0) {
      if (this.n >= this.max || (camera.position.x - x) ** 2 + (camera.position.z - z) ** 2 > this.loin2) return false;
      const i = this.n++; _m.makeRotationFromEuler(_e.set(rx, cap, rz, 'YZX')); _m.scale(Q.set(s, s, s)); _m.setPosition(x, y, z);
      for (const k of this.M) { const a = R[k.p]; if (a) _r.makeRotationFromEuler(_e.set(a[0], a[1], a[2], 'XYZ')); else _r.identity(); _r.setPosition(k.dx[0], k.dx[1], k.dx[2]); k.m.multiplyMatrices(k.pere ? k.pere.m : _m, _r); k.im.setMatrixAt(i, k.m); k.im.setColorAt(i, _c.set(c || '#ffffff')); }
      return true;
    }
    fini() { for (const k of this.M) { k.im.count = this.n; k.im.visible = this.n > 0; if (this.n) { k.im.instanceMatrix.needsUpdate = true; k.im.instanceColor.needsUpdate = true; } } this.n = 0; }
  }
  const capVers = (dx, dz) => Math.atan2(-dz, dx);
  /** hauteur du sol à « lat » mètres du milieu de la route */
  const solA = (i, lat, out) => { track.pointAt(i, lat, 0, out); const w = track.ww[((i % N) + N) % N], h = out.y; if (sol && Math.abs(lat) > w) { const k = clamp((Math.abs(lat) - w) / 3, 0, 1); out.y = h + (sol(out.x, out.z) - h) * k; } return out; };
  /** cherche un bon endroit : sections voulues, droit, loin des autres événements ; large : mètres de terrain plat demandés de chaque côté */
  function endroit({ sec, large = 0, long = 0, loin = 130, cote = 0, pente = 7 }) {
    let mieux = null;
    for (let i = 0; i < N; i += 5) {
      const d = i * track.step; if (d < 110 || d > L - 130 - long) continue; let note = rng() * 3, ok = true;
      for (let e = 0; e <= long && ok; e += 12) { const j = track.idxAt(d + e), S = track.secs[track.sec[j]]; if (!sec.includes(nomSec(j)) || S.cannon || S.tunnel || track.ramp[j]) ok = false; note += Math.abs(track.curv[j]) * 260 / (1 + long / 12); }
      if (!ok || pris.some((e) => Math.abs(ecart(d, e)) < loin)) continue;
      if (large && sol) for (const s of cote ? [cote] : [-1, 1]) for (const l of [4, large * 0.5, large]) {
        track.pointAt(i, s * (track.ww[i] + l), 0, P); const y = sol(P.x, P.z), e = Math.abs(y - track.py[i]); if (e > pente) ok = false; note += e; const q = nearest(P.x, P.z); if (q.i >= 0 && Math.abs(ecart(q.i * track.step, d)) > 60 && q.d < track.ww[q.i] + 4) ok = false;
      }
      if (ok && (!mieux || note < mieux.note)) mieux = { i, d, note };
    }
    if (mieux) { pris.push(mieux.d); if (long) pris.push(mieux.d + long); } return mieux;
  }
  /** garde un couloir libre de végétation en travers de la piste */
  const couloir = (i, large, r) => { for (const s of [-1, 1]) for (let l = track.ww[i]; l <= track.ww[i] + large; l += r) { track.pointAt(i, s * l, 0, P); interdit(P.x, P.z, r); } };
  /** annonce à l'écran quand l'événement est devant le joueur */
  const prevenir = (msg) => { let vu = -99; return (d, t, actif) => { const k = msg && actif && ctx.moi(); if (!k || t - vu < 9) return; const e = mod(d - k.q2.dist, L); if (e < 230 && e > 12) { vu = t; ctx.annonce(msg); } }; };
  const camD = (x, z) => Math.hypot(camera.position.x - x, camera.position.z - z);
  const touche = (k, x, y, z, r, h = 3) => Math.hypot(k.pos.x - x, k.pos.z - z) < r + 1 && k.pos.y - y < h && k.pos.y - y > -2.5;
  const marche = (ph, A = 0.6) => { const o = {}; for (const [n, p] of [['G', 0], ['D', Math.PI]]) { o['cuisse' + n] = [0, 0, Math.sin(ph + p) * A]; o['tibia' + n] = [0, 0, -Math.max(0, Math.cos(ph + p)) * A * 1.5]; } return o; };
  const disque = (couleur) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.visible = false; root.add(m); return m; };

  const TYPES = {
    /** animaux qui traversent en groupe, sautent le mur et broutent entre deux traversées */
    troupeau(R) {
      const E = endroit({ sec: R.sec, large: 16 }); if (!E) return; const { i, d } = E, T = new Troupe(R.n, R.nb), W = track.ww[i], D = W + 14, M = []; couloir(i, 20, 5);
      for (let k = 0; k < R.nb; k++) M.push({ a: rnd(-9, 9), l: (k / R.nb) * 9 + rnd(-1, 1), s: R.s * rnd(0.85, 1.15), p: rnd(0, 6), c: R.c ? R.c[k % R.c.length] : '#ffffff', x: 0, y: 0, z: 0, lat: 0, d: 0, on: false });
      const va = (2 * D + 10) / R.v, cycle = 2 * (va + R.pause), dit = prevenir(R.msg); let ob = [];
      hazards.push({
        type: 'troupeau',
        update(t) {
          const u = mod(t + (R.dt || 0), cycle), retour = u > cycle / 2, w = retour ? u - cycle / 2 : u, sens = retour ? -1 : 1; ob = [];
          for (const m of M) {
            const q = clamp((w * R.v - m.l) / (2 * D), 0, 1), bouge = q > 0 && q < 1; m.lat = sens * (-D + 2 * D * q); m.d = d + m.a; m.on = bouge && Math.abs(m.lat) < W;
            const j = track.idxAt(m.d); solA(j, m.lat, P); const mur = Math.abs(Math.abs(m.lat) - W), bond = bouge ? Math.max(0, 1 - (mur / 2.6) ** 2) * R.saut : 0, ph = t * 11 + m.p, glisse = R.glisse && m.on, dx = track.rx[j] * sens, dz = track.rz[j] * sens;
            m.x = P.x; m.z = P.z; m.y = P.y + bond + (bouge && !glisse ? Math.abs(Math.sin(ph)) * 0.16 * m.s : 0);
            const A = bouge ? Math.sin(ph) * 0.7 : 0, rot = R.n === 'mouton' ? { cuisseAG: [0, 0, A], cuisseAD: [0, 0, -A], cuisseBG: [0, 0, -A], cuisseBD: [0, 0, A], tete: [0, bouge ? 0 : Math.sin(t * 0.7 + m.p) * 0.4, bouge ? 0 : -0.55 - 0.15 * Math.sin(t * 5 + m.p)] }
              : { brasG: [glisse ? 1.2 : -0.5 - Math.abs(A), 0, 0], brasD: [glisse ? -1.2 : 0.5 + Math.abs(A), 0, 0], cuisseG: [0, 0, A], cuisseD: [0, 0, -A] };
            T.poser(m.x, m.y + (glisse ? 0.35 * m.s : 0), m.z, capVers(dx, dz) + (bouge ? 0 : Math.sin(m.p * 9) * 1.5), m.s, m.c, rot, 0, glisse ? -1.35 : bouge ? 0 : 0);
            if (Math.abs(m.lat) < W + 3 && bouge) ob.push({ d: m.d, lat: m.lat, r: 2.4, v: 0 });
          }
          dit(d, t, ob.length > 0);
        },
        hit(k) { for (const m of M) if (m.on && touche(k, m.x, m.y, m.z, R.r * 0.9, 1.8)) return 'spin'; return null; }, obstacles: () => ob,
      });
    },
    /** le T-Rex : il attend au bord, traverse, rugit au milieu ; chaque pas secoue les karts */
    trex(R) { geant(R, 'trex', 24, (t, ph, bouge, cri) => ({ ...(bouge ? marche(ph, 0.62) : {}), machoire: [0, 0, cri ? -0.62 : -0.08 - 0.06 * Math.sin(t * 1.7)], tete: [0, cri ? Math.sin(t * 7) * 0.22 : Math.sin(t * 0.8) * 0.25, cri ? 0.35 : 0], queue1: [0, Math.sin(t * 1.9) * 0.28, 0], queue2: [0, Math.sin(t * 1.9 - 0.9) * 0.4, 0] }),
      { pas: 3.1, rayon: 0.85, type: 'flip', son: (v) => (s) => { s.tone(95, 1.5, 'sawtooth', 0.5 * v, 42); s.tone(150, 1.2, 'square', 0.16 * v, 60); s.noise(1.3, 0.5 * v, 420); } }); },
    crabe(R) { geant(R, 'crabe', 20, (t, ph, bouge, cri) => ({ pattesG: [0, bouge ? Math.sin(ph) * 0.18 : 0, 0], pattesD: [0, bouge ? -Math.sin(ph) * 0.18 : 0, 0], pinceG: [0, 0, 0.25 + Math.sin(t * (cri ? 12 : 3)) * 0.3], pinceD: [0, 0, 0.25 - Math.sin(t * (cri ? 12 : 3)) * 0.3] }),
      { pas: 2.2, rayon: 1.2, type: 'flip', cote: true, son: (v) => (s) => { for (let k = 0; k < 4; k++) s.noise(0.06, 0.4 * v, 2600, k * 0.14); } }); },
    /** dinosaure long-cou : un à cheval sur la piste (on passe dessous), deux autres au bord */
    brachio(R) {
      const E = endroit({ sec: R.sec, large: 14, pente: 9 }); if (!E) return; const T = new Troupe('brachio', 3, { loin: 620 }), G = [], W = track.ww[E.i], s0 = clamp((W + 2.2) / 2.05, 4, 7.4); couloir(E.i, 14, 9);
      const pieds = []; { const e = [-2.1, 2.0].map((x) => x * s0); for (const x of e) for (const a of [-0.85, 0.85]) { const lat = x, dd = E.d + a * s0, j = track.idxAt(dd); solA(j, lat, P); pieds.push({ x: P.x, y: P.y, z: P.z, lat, d: dd, dans: Math.abs(lat) < W + 1 }); } }
      const pose = (i, lat, s, cap) => { solA(i, lat, P); G.push({ x: P.x, y: P.y, z: P.z, s, cap, p: G.length * 2.1 }); };
      pose(E.i, 0, s0, capVers(track.rx[E.i], track.rz[E.i])); G[0].y = Math.min(...pieds.map((q) => q.y));
      for (const s of [1, -1]) { const F = endroit({ sec: R.sec, large: 30, cote: s, loin: 60, pente: 12 }); if (F) { pose(F.i, s * (W + 24), 4.6, capVers(-s * track.rx[F.i], -s * track.rz[F.i]) + 0.5); interdit(P.x, P.z, 17); } }
      const ob = pieds.filter((q) => q.dans).map((q) => ({ d: q.d, lat: q.lat, r: 0.5 * s0 + 1, v: 0 }));
      hazards.push({ type: 'brachio', update(t) { for (const g of G) { const a = Math.sin(t * 0.32 + g.p), b = Math.sin(t * 0.47 + g.p * 2); T.poser(g.x, g.y, g.z, g.cap, g.s, null, { cou1: [0, a * 0.3, -0.25 + b * 0.2], cou2: [0, a * 0.35, -0.2 + b * 0.25], tete: [0, a * 0.3, -0.1 - b * 0.3], queue1: [0, Math.sin(t * 0.7 + g.p) * 0.22, 0], queue2: [0, Math.sin(t * 0.7 + g.p - 1) * 0.35, 0] }); } },
        hit(k) { for (const q of pieds) if (q.dans && touche(k, q.x, q.y, q.z, 0.5 * s0, 12)) return 'spin'; return null; }, obstacles: () => ob });
    },
    /** vol en rond (ptérodactyles, bancs de poissons) */
    volants(R) {
      const E = endroit({ sec: R.sec, loin: 40 }); if (!E) return; const T = new Troupe(R.n, R.nb, { loin: R.n === 'poisson' ? 150 : 420, ombre: R.n !== 'poisson' }), M = [], banc = R.n === 'poisson'; track.pointAt(E.i, 0, 0, P); const O = P.clone();
      for (let k = 0; k < R.nb; k++) M.push({ p: banc ? rnd(0, 1.1) : (k / R.nb) * TAU, r: R.r * rnd(0.75, 1.25), h: rnd(0, banc ? 5 : 12), s: R.s * rnd(0.7, 1.2), c: R.c ? R.c[k % R.c.length] : null });
      hazards.push({ type: 'volants', update(t) {
        const w = banc ? 0.42 : 0.2; for (const m of M) { const a = (t + (R.dt || 0)) * w + m.p, x = O.x + Math.cos(a) * m.r, z = O.z + Math.sin(a) * m.r, y = O.y + R.haut + m.h + Math.sin(t * 0.9 + m.p * 3) * (banc ? 0.8 : 3), b = Math.sin(t * (banc ? 12 : 4.5) + m.p * 5);
          T.poser(x, y, z, capVers(-Math.sin(a), Math.cos(a)), m.s, m.c, banc ? { queue1: [0, b * 0.5, 0] } : { aileG: [b * -0.45, 0, 0], aileD: [b * 0.45, 0, 0] }, banc ? 0 : 0.3, 0); }
      }, hit: () => null });
    },
    /** un ptérodactyle pique sur la piste et remonte */
    plongeon(R) {
      const E = endroit({ sec: R.sec, long: 40 }); if (!E) return; const T = new Troupe('ptero', 1, { loin: 460 }), cy = 13, dit = prevenir(R.msg); let ob = [], X = null, prec = 9;
      hazards.push({ type: 'plongeon', update(t) {
        const u = mod(t, cy), n = Math.floor(t / cy), v = clamp((u - 2) / 4.2, 0, 1), bas = Math.sin(v * Math.PI), lat0 = [-0.45, 0.4, 0, 0.6, -0.6][mod(n, 5)], j = track.idxAt(E.d + (1 - v) * 90 - 25), W = track.hw[j], ronde = t * 0.35;
        solA(j, lat0 * W, P); const x1 = P.x, y1 = P.y + 2.2, z1 = P.z; solA(E.i, 0, P); const k = v > 0 && v < 1 ? bas ** 1.5 : 0, x = P.x + Math.cos(ronde) * 40, z = P.z + Math.sin(ronde) * 40, y = P.y + 30;
        X = { x: x + (x1 - x) * k, y: y + (y1 - y) * k, z: z + (z1 - z) * k, on: k > 0.82 }; const b = Math.sin(t * (k > 0.1 ? 9 : 4)) * (k > 0.5 ? 0.15 : 0.5);
        T.poser(X.x, X.y, X.z, k > 0.3 ? capVers(-track.tx[j], -track.tz[j]) : capVers(-Math.sin(ronde), Math.cos(ronde)), R.s, null, { aileG: [-b, 0, 0], aileD: [b, 0, 0] }, 0, v > 0 && v < 1 ? (v - 0.5) * 0.9 : 0);
        ob = k > 0.3 ? [{ d: j * track.step, lat: lat0 * W, r: 4.5, v: -20 }] : []; dit(E.d, t, v > 0 && v < 0.6); if (u < prec && u < 2.2) ctx.son(camD(X.x, X.z), (s, q) => s.tone(1500, 0.6, 'sawtooth', 0.12 * q, 700)); prec = u > 2.2 ? 9 : 0;
      }, hit(k) { return X && X.on && touche(k, X.x, X.y - 1.4, X.z, 2.6, 4) ? 'spin' : null; }, obstacles: () => ob });
    },
    /** le yéti lance une boule de neige : cercle rouge là où elle tombe, puis elle roule vers les karts */
    yeti(R) {
      const s = rng() < 0.5 ? 1 : -1, E = endroit({ sec: R.sec, large: 12, cote: s, long: 0, pente: 12 }) || endroit({ sec: R.sec, large: 12, cote: -s, pente: 14 }); if (!E) return;
      let c = s; { const e = (k) => { track.pointAt(E.i, k * (track.ww[E.i] + 9), 0, P); return Math.abs(sol(P.x, P.z) - track.py[E.i]); }; if (e(-s) < e(s)) c = -s; }
      const T = new Troupe('yeti', 1, { loin: 420 }), B = new Troupe('boule', 1, { loin: 300 }), cible = disque(0xff2a3a), cy = 6.2, dit = prevenir(R.msg), W = track.ww[E.i]; solA(E.i, c * (W + 8), P); const X = P.clone(), cap = capVers(-c * track.rx[E.i], -c * track.rz[E.i]); interdit(X.x, X.z, 9);
      const b = { on: false, x: 0, y: 0, z: 0, r: 2.3 }; let ob = [], etat = 0;
      hazards.push({ type: 'yeti', update(t) {
        const u = mod(t, cy), n = Math.floor(t / cy), lat = [-0.5, 0.45, 0, -0.2, 0.65, 0.2][mod(n * 5, 6)] * track.hw[E.i], vol = (u - 1.3) / 1.25, roule = u - 2.55, d0 = E.d - 6; ob = []; b.on = false; cible.visible = false;
        const leve = lisse(0, 1, u) * (1 - lisse(1.15, 1.45, u)), frappe = lisse(1.15, 1.35, u) * (1 - lisse(1.8, 2.6, u));
        T.poser(X.x, X.y + Math.abs(Math.sin(t * 2.2)) * 0.15, X.z, cap, R.s, null, { brasG: [-0.15, 0, leve * 2.9 + frappe * 0.9], brasD: [0.15, 0, leve * 2.9 + frappe * 0.9 + Math.sin(t * 2.2) * 0.08], tete: [0, Math.sin(t * 0.9) * 0.2, leve * 0.15] }, 0, leve * 0.1 - frappe * 0.16);
        const mx = X.x + Math.cos(cap) * 1, mz = X.z - Math.sin(cap) * 1, my = X.y + R.s * 4.9;
        if (u < 1.3) { if (u > 0.35) B.poser(mx, my, mz, 0, 3.2 * lisse(0.35, 1, u)); }
        else if (vol < 1) { solA(track.idxAt(d0), lat, P); const x = mx + (P.x - mx) * vol, z = mz + (P.z - mz) * vol, y = my + (P.y + b.r - my) * vol + Math.sin(vol * Math.PI) * 7; B.poser(x, y, z, 0, 3.3, null, {}, t * 5); cible.visible = true; cible.position.set(P.x, P.y + 0.12, P.z); cible.scale.setScalar(4.2 - 1.2 * vol); ob = [{ d: d0, lat, r: 3.4, v: 0 }]; if (!etat) { etat = 1; ctx.son(camD(X.x, X.z), (s, v) => s.tone(130, 0.7, 'sawtooth', 0.35 * v, 75)); } }
        else if (roule < 3.1) { const d = d0 - roule * 15, j = track.idxAt(d); solA(j, lat, P); b.on = true; b.x = P.x; b.z = P.z; b.y = P.y; B.poser(P.x, P.y + b.r * 0.9, P.z, capVers(-track.tx[j], -track.tz[j]), 3.3, null, {}, 0, -roule * 15 / b.r); ob = [{ d, lat, r: 3.4, v: -15 }]; if (etat === 1) { etat = 2; ctx.secousse(P.x, P.z, 9, 2.6); if (camD(P.x, P.z) < 200) ctx.fumee(P.x, P.y, P.z, 16, 3, 'snow', 5); ctx.son(camD(P.x, P.z), (s, v) => s.noise(0.4, 0.6 * v, 300)); } }
        else { if (etat === 2) { etat = 0; solA(track.idxAt(d0 - 46), lat, P); if (camD(P.x, P.z) < 200) ctx.fumee(P.x, P.y + 1, P.z, 22, 3, 'snow', 6); } }
        if (u < 1) etat = 0; dit(E.d, t, true);
      }, hit(k) { return b.on && touche(k, b.x, b.y, b.z, b.r, b.r * 2) ? 'flip' : null; }, obstacles: () => ob });
    },
    /** le dragon tourne dans le ciel, puis passe au-dessus de la piste en crachant du feu : la bande brûle quelques secondes */
    dragon(R) {
      const E = endroit({ sec: R.sec, long: R.long }) || endroit({ sec: R.sec, long: R.long * 0.5 }); if (!E) return; const T = new Troupe('dragon', 1, { loin: 700 }), cy = 21, feu = [], dit = prevenir(R.msg), LG = R.long, V = 30, O = track.pointAt(track.idxAt(E.d + LG / 2), 0, 0, new V3());
      const nF = 14, geo = new THREE.ConeGeometry(1.3, 3.4, 9, 1, true).translate(0, 1.5, 0), mF = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.1, 0.2), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), im = new THREE.InstancedMesh(geo, mF, nF * 3); im.frustumCulled = false; im.count = 0; root.add(im);
      let ob = [], cri = false; const A = new V3(), B = new V3();
      const place = (t, out) => { const u = mod(t, cy), a = (t / cy) * TAU * 2, j0 = (u - 5) * V - 30; out.set(O.x + Math.cos(a) * 95, O.y + 48 + Math.sin(t * 0.6) * 5, O.z + Math.sin(a) * 95); const w = lisse(2, 5, u) * (1 - lisse(5 + (LG + 60) / V, 8 + (LG + 60) / V, u)); if (w > 0) { const d = E.d + clamp(j0, -45, LG + 45); track.frameAt(d, [-0.35, 0.35, 0][mod(Math.floor(t / cy), 3)] * track.hw[track.idxAt(d)], P); P.y += 11; out.lerp(P, w); } return out; };
      hazards.push({ type: 'dragon', update(t) {
        place(t, A); place(t + 0.12, B); const dx = B.x - A.x, dz = B.z - A.z, dy = B.y - A.y, h = Math.hypot(dx, dz) || 1, u = mod(t, cy), av = (u - 5) * V - 22, crache = av > 0 && av < LG, b = Math.sin(t * (crache ? 5 : 3.6));
        T.poser(A.x, A.y, A.z, capVers(dx, dz), R.s, null, { aileG: [-b * 0.5, 0, 0], aileD: [b * 0.5, 0, 0], tete: [0, 0, crache ? -0.55 : 0], machoire: [0, 0, crache ? -0.6 : -0.05], queue1: [0, Math.sin(t * 2) * 0.2, 0], queue2: [0, Math.sin(t * 2 - 1) * 0.3, 0] }, 0, Math.atan2(dy, h) * 0.7);
        ob = []; feu.length = 0; const n = Math.floor(t / cy), ln = [-0.35, 0.35, 0][mod(n, 3)]; let c = 0;
        for (let k = 0; k < nF; k++) { const d = k * LG / (nF - 1), age = (av - d) / V; if (age < 0.1 || age > 3.6) continue; const f = lisse(0.1, 0.4, age) * (1 - lisse(2.9, 3.6, age)), j = track.idxAt(E.d + d), lat = ln * track.hw[j]; solA(j, lat, P); feu.push({ x: P.x, y: P.y, z: P.z }); ob.push({ d: E.d + d, lat, r: 3.2, v: 0 });
          for (let q = 0; q < 3; q++) { const a = q * 2.1 + k; _m.makeRotationY(a + t * 3).scale(Q.set(1.1 * f, (0.8 + 0.35 * Math.sin(t * 17 + k * 3 + q * 2)) * f, 1.1 * f)).setPosition(P.x + Math.cos(a) * 1.5, P.y, P.z + Math.sin(a) * 1.5); im.setMatrixAt(c++, _m); } }
        im.count = c; im.visible = c > 0; if (c) im.instanceMatrix.needsUpdate = true;
        if (crache && !cri) { cri = true; ctx.son(camD(A.x, A.z), (s, v) => { s.tone(210, 1.1, 'sawtooth', 0.4 * v, 70); s.noise(3, 0.45 * v, 600, 0.3); }); } if (!crache) cri = false;
        if (crache && camD(A.x, A.z) < 220) { const a = clamp(av / V, 0, 9); track.frameAt(E.d + av, ln * track.hw[track.idxAt(E.d + av)], P); for (let k = 0; k < 3; k++) { const q = Math.random(); ctx.fumee(A.x + (P.x - A.x) * q + dx * 6 * (1 - q), A.y - 0.5 + (P.y - A.y) * q, A.z + (P.z - A.z) * q + dz * 6 * (1 - q), 1, 0.5 + q, 'flame', 1); } }
        dit(E.d, t, u > 3.5 && av < LG + 60);
      }, hit(k) { for (const f of feu) if (touche(k, f.x, f.y, f.z, 1.5, 2.4)) return 'fire'; return null; }, obstacles: () => ob });
    },
    /** fantômes qui vont et viennent en travers */
    fantomes(R) {
      const E = endroit({ sec: R.sec, long: 60 }); if (!E) return; const T = new Troupe('fantome', R.nb, { ombre: false }), M = [], dit = prevenir(R.msg); for (let k = 0; k < R.nb; k++) M.push({ d: E.d + k * (60 / R.nb) + rnd(-3, 3), p: rnd(0, 9), w: rnd(0.5, 0.8), x: 0, y: 0, z: 0, lat: 0 }); let ob = [];
      hazards.push({ type: 'fantomes', update(t) { ob = []; for (const m of M) { const a = (t + (R.dt || 0)) * m.w + m.p, j = track.idxAt(m.d), W = track.ww[j] + 3; m.lat = Math.sin(a) * W; solA(j, m.lat, P); m.x = P.x; m.y = Math.max(P.y, track.py[j] - 1) + 0.5 + Math.sin(t * 2 + m.p) * 0.3; m.z = P.z; const s = Math.cos(a) >= 0 ? 1 : -1, e = Math.abs(Math.cos(a)); T.poser(m.x, m.y, m.z, capVers(track.rx[j] * s * e - track.tx[j] * (1 - e), track.rz[j] * s * e - track.tz[j] * (1 - e)), R.s, '#dff0ff', { brasG: [0, 0, Math.sin(t * 5 + m.p) * 0.4], brasD: [0, 0, Math.cos(t * 5 + m.p) * 0.4] }, 0, 0.12); ob.push({ d: m.d, lat: m.lat, r: 2, v: 0 }); } dit(E.d, t, true); },
        hit(k) { for (const m of M) if (touche(k, m.x, m.y, m.z, 0.8, 2.4)) return 'spin'; return null; }, obstacles: () => ob });
    },
    /** la soucoupe balaie la piste avec son rayon */
    soucoupe(R) {
      const E = endroit({ sec: R.sec, long: R.long }) || endroit({ sec: R.sec, long: 60 }); if (!E) return; const T = new Troupe('soucoupe', 1, { loin: 520 }), H = 14, dit = prevenir(R.msg), X = { on: false, x: 0, y: 0, z: 0 }; let ob = [], av = false;
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 4, H, 28, 1, true).translate(0, H / 2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.5, 1.1), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), cible = disque(0x7dffd0); root.add(ray);
      hazards.push({ type: 'soucoupe', update(t) {
        const d = E.d + R.long * (0.5 - 0.5 * Math.cos(t * 0.33)), j = track.idxAt(d), lat = Math.sin(t * 0.85) * (track.hw[j] - 4), u = mod(t, 5); track.frameAt(d, lat, P); X.x = P.x; X.y = P.y; X.z = P.z; X.on = u > 1.2; T.poser(P.x, P.y + H + 1 + Math.sin(t * 2) * 0.5, P.z, t * 1.6, R.s, null, {}, Math.sin(t * 1.3) * 0.08, Math.cos(t * 1.1) * 0.08);
        ray.visible = X.on; ray.position.copy(P); ray.scale.set(1, 1, 1); ray.material.opacity = 0.28 + Math.sin(t * 20) * 0.05; cible.visible = true; cible.position.set(P.x, P.y + 0.15, P.z); cible.scale.setScalar(X.on ? 4 : 4 * lisse(0, 1.2, u)); ob = [{ d, lat, r: 4.4, v: 0 }]; if (X.on && !av) ctx.son(camD(P.x, P.z), (s, v) => s.tone(320, 1.4, 'sine', 0.3 * v, 900)); av = X.on; dit(d, t, true);
      }, hit(k) { return X.on && touche(k, X.x, X.y, X.z, 2.8, 9) ? 'flip' : null; }, obstacles: () => ob });
    },
    /** saut d'une baleine au-dessus de la piste ou au large */
    saut(R) {
      let E = null, c = 1; for (const s of [1, -1]) { if (!R.large) { E = endroit({ sec: R.sec, loin: 60 }); break; } let m = 1e9, im = -1; for (let i = 0; i < N; i += 7) if (R.sec.includes(nomSec(i))) { track.pointAt(i, s * (track.ww[i] + R.loin + 16), 0, P); const y = sol(P.x, P.z), q = nearest(P.x, P.z); if (q.i >= 0 && q.d < 30) continue; if (y < m) { m = y; im = i; } } if (im >= 0 && m < -1.6 && (!E || m < E.m)) { E = { i: im, d: im * track.step, m }; c = s; } } if (!E) return;
      if (R.large) pris.push(E.d); const T = new Troupe(R.n, 1, { loin: 800 }), dit = prevenir(R.msg); let av = -1; const i = E.i, place = (v, out) => { if (R.large) { track.pointAt(track.idxAt(E.d + (v - 0.5) * 46), c * (track.ww[i] + R.loin), 0, out); out.y = R.bas + (1 - (2 * v - 1) ** 2) * (R.haut - R.bas) - 1; } else { track.pointAt(i, (v - 0.5) * 2 * (track.ww[i] + R.loin), 0, out); out.y = track.py[i] + R.bas + (1 - (2 * v - 1) ** 2) * (R.haut - R.bas); } return out; }, A = new V3(), B = new V3();
      hazards.push({ type: 'saut', update(t) { const v = mod(t, R.T) / R.dur; if (v > 1) { av = -1; return; } place(v, A); place(v + 0.02, B); const dx = B.x - A.x, dz = B.z - A.z; T.poser(A.x, A.y, A.z, capVers(dx, dz), R.s, null, { queue1: [0, 0, Math.sin(t * 5) * 0.35], aileG: [0.3 + Math.sin(t * 4) * 0.25, 0, 0], aileD: [-0.3 - Math.sin(t * 4) * 0.25, 0, 0] }, 0, Math.atan2(B.y - A.y, Math.hypot(dx, dz)));
        const eau = R.large ? [0.14, 0.86] : [0.02]; eau.forEach((e, n) => { if (v > e && av <= e && av >= 0) { place(e, B); if (R.large) ctx.fumee(B.x, 0, B.z, 50, 8, R.c, 14); ctx.son(camD(A.x, A.z) * 0.6, (s, q) => { if (R.large) s.noise(1.2, 0.5 * q, 500); if (!n) { s.tone(420, 1.4, 'sine', 0.3 * q, 190); s.tone(200, 1.6, 'sine', 0.3 * q, 340, 0.9); } }); } }); av = v; dit(E.d, t, v < 0.5); }, hit: () => null });
    },
    /** la baleine passe lentement au-dessus des karts */
    survol(R) {
      const E = endroit({ sec: R.sec, loin: 30 }); if (!E) return; const T = new Troupe(R.n, 1, { loin: 500 }), O = track.pointAt(E.i, 0, 0, new V3()); hazards.push({ type: 'survol', update(t) { const a = t * 0.11; T.poser(O.x + Math.cos(a) * R.r, O.y + R.haut + Math.sin(t * 0.4) * 3, O.z + Math.sin(a) * R.r, capVers(-Math.sin(a), Math.cos(a)), R.s, null, { queue1: [0, 0, Math.sin(t * 1.5) * 0.3], aileG: [Math.sin(t * 1.1) * 0.3, 0, 0], aileD: [-Math.sin(t * 1.1) * 0.3, 0, 0] }, 0.1, Math.sin(t * 0.4 + 1) * 0.06); }, hit: () => null });
    },
    /** tentacules du kraken : elles sortent du bord, hésitent (zone rouge), puis s'abattent en travers */
    kraken(R) {
      const E = endroit({ sec: R.sec, long: R.nb * 24, loin: 60 }) || endroit({ sec: R.sec, long: 40, loin: 20 }); if (!E) return; const NS = 12, T = new Troupe('tentacule', NS * R.nb, { loin: 300 }), K = [], cy = 6.4, dit = prevenir(R.msg);
      for (let k = 0; k < R.nb; k++) { const d = E.d + k * 24, i = track.idxAt(d), s = k % 2 ? 1 : -1, z = new THREE.Mesh(new THREE.PlaneGeometry(1, 3.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); root.add(z); solA(i, s * (track.ww[i] + 2.6), P); const X = P.clone(), lg = (track.ww[i] + 2.6) + track.hw[i] * 0.35; track.pointAt(i, s * (track.ww[i] + 2.6 - lg / 2), 0.12, z.position); z.scale.x = lg; z.rotation.y = Math.atan2(-track.rz[i], track.rx[i]); z.rotation.order = 'YXZ'; interdit(X.x, X.z, 4); K.push({ d, i, s, X, lg, z, p: k * 1.3, on: 0, tape: false }); }
      let ob = []; const _b = new THREE.Matrix4(), _q = new THREE.Matrix4();
      hazards.push({ type: 'kraken', update(t) {
        ob = []; let actif = false; for (const k of K) {
          const u = mod(t + k.p, cy), leve = lisse(0, 1.2, u) * (1 - lisse(4.6, 5.8, u)), chute = lisse(2.5, 2.75, u) ** 2 * (1 - lisse(3.7, 4.6, u)), pret = u > 1.1 && u < 2.75; k.on = u > 2.68 && u < 3.8 ? (u < 2.95 ? 2 : 1) : 0; k.z.visible = pret; k.z.material.opacity = 0.25 + 0.2 * Math.sin(t * 16); actif = actif || pret || k.on;
          if (k.on && !k.tape) { k.tape = true; track.pointAt(k.i, 0, 0, P); ctx.secousse(P.x, P.z, 13, 3.2); if (camD(P.x, P.z) < 200) ctx.fumee(P.x, P.y, P.z, 20, 6, 'bubble', 5); ctx.son(camD(P.x, P.z), (s, v) => { s.noise(0.5, 0.6 * v, 260); s.tone(90, 0.5, 'sine', 0.5 * v, 40); }); } if (!k.on) k.tape = false;
          if (pret || k.on) for (const f of [0.1, 0.45]) ob.push({ d: k.d, lat: k.s * track.ww[k.i] * (1 - f * 2), r: 4.5, v: 0 });
          const lon = (k.lg + 4.5) / NS, cap = capVers(-k.s * track.rx[k.i], -k.s * track.rz[k.i]); _b.makeRotationY(cap).setPosition(k.X.x, k.X.y - 2 - (1 - leve) * NS * lon * 0.9, k.X.z); if (leve < 0.02) continue;
          for (let n = 0; n < NS; n++) { const r = 2.0 * (1 - (n / NS) * 0.82), ond = Math.sin(t * 2.6 + k.p + n * 0.5) * 0.13 * (1 - chute), pl = n === 2 || n === 3 || n === 4 ? -0.51 * chute : 0, arr = (1 - chute) * (u > 1.6 && u < 2.6 ? 0.1 : n > 7 ? -0.22 : 0.02); _b.multiply(_q.makeRotationZ(ond * 0.5 + pl + arr)); if (n < 8 || n >= 8) _b.multiply(_q.makeRotationX(Math.sin(t * 1.7 + n * 0.6 + k.p) * 0.06 * (1 - chute)));
            const e = T.M[0]; if (T.n < T.max && camD(k.X.x, k.X.z) < 300) { _r.copy(_b).scale(Q.set(r, lon * 1.06, r)); e.im.setMatrixAt(T.n, _r); e.im.setColorAt(T.n, _c.set('#ffffff')); T.n++; } _b.multiply(_q.makeTranslation(0, lon, 0)); }
        } dit(E.d, t, actif);
      }, hit(k) { for (const c of K) if (c.on && Math.abs(ecart(k.q2.dist, c.d)) < 2.6 && (k.q2.lateral * c.s) > track.ww[c.i] + 2.6 - c.lg && Math.abs(k.pos.y - track.py[c.i]) < 2.6) return c.on === 2 ? 'squash' : 'spin'; return null; }, obstacles: () => ob });
    },
    /** spectateurs le long de la piste : ils saluent, et sautent de joie quand les karts passent */
    public(R) {
      const A = [], pas = Math.round(R.tous / track.step); for (let i0 = Math.round(20 / track.step); i0 < N; i0 += pas) { const i = (i0 + Math.floor(rnd(0, pas * 0.5))) % N, S = track.secs[track.sec[i]]; if (!R.sec.includes(nomSec(i)) || S.tunnel || S.cannon || !sol) continue; const s = rng() < 0.5 ? 1 : -1, n = 3 + Math.floor(rng() * 4);
        for (let k = 0; k < n; k++) { const j = (i + Math.floor(k * 0.55)) % N, l = s * (track.ww[j] + rnd(1.5, 4.2)); track.pointAt(j, l, 0, P); const y = sol(P.x, P.z); if (Math.abs(y - track.py[j]) > 2.6 || !ctx.libre(P.x, P.z)) continue; const q = nearest(P.x, P.z); if (q.d < track.ww[q.i] + 1) continue; A.push({ x: P.x, y, z: P.z, cap: capVers(-s * track.rx[j], -s * track.rz[j]) + rnd(-0.4, 0.4), s: rnd(1.15, 1.4), p: rnd(0, 9), c: R.c[Math.floor(rng() * R.c.length)], m: R.avec && rng() < 0.35 ? 3 : Math.floor(rng() * 3) }); } }
      if (!A.length) return; const T = [...GENS, ...(R.avec ? [R.avec] : [])].map((n) => new Troupe(n, 26, { loin: 125 }));
      for (const a of A.filter((_, k) => k % 4 === 0)) interdit(a.x, a.z, 3);
      anims.push((dt, t) => { const K = ctx.karts(); for (const a of A) { if (camD(a.x, a.z) > 125) continue; let joie = 0; for (const k of K) if (Math.abs(k.pos.x - a.x) < 26 && Math.abs(k.pos.z - a.z) < 26) { joie = 1; break; } a.j = (a.j || 0) + (joie - (a.j || 0)) * Math.min(1, dt * 5); const b = Math.sin(t * 9 + a.p), sa = Math.sin(t * 3.2 + a.p);
        T[a.m].poser(a.x, a.y + Math.abs(b) * 0.32 * a.j, a.z, a.cap, a.s, a.c, { brasG: [-0.25 * a.j, 0, 2.5 * a.j + b * 0.35 * a.j + (a.p > 6 ? (1 - a.j) * (2.3 + sa * 0.4) : 0)], brasD: [0.25 * a.j, 0, 2.5 * a.j - b * 0.35 * a.j], tete: [0, sa * 0.25, 0.08 * a.j], cuisseG: [0, 0, b * 0.25 * a.j], cuisseD: [0, 0, -b * 0.25 * a.j] }); } });
    },
    /** objets posés sur la piste : on les percute, ils volent, roulent, rebondissent, et reviennent plus tard */
    objets(R) {
      const A = [], T = new Troupe(R.n, R.nb, { loin: 190 }), e0 = R.s || 1; for (let k = 0, g = 0; k < R.nb && g < 900; g++) { const i = Math.floor(rng() * N), S = track.secs[track.sec[i]]; if (!R.sec.includes(nomSec(i)) || S.tunnel || S.cannon || track.ramp[i] || i * track.step < 60) continue; const c = track.curv[i], s = Math.abs(c) > 0.01 ? Math.sign(c) : rng() < 0.5 ? 1 : -1;
        for (let q = 0; q < 3 && k < R.nb; q++, k++) { const j = (i + q * 2) % N, lat = s * (track.hw[j] - 0.7 - (q % 2) * 0.9); track.pointAt(j, lat, 0, P); A.push({ H: new V3(P.x, P.y + (R.h || 0) * e0, P.z), p: new V3(P.x, P.y + (R.h || 0) * e0, P.z), v: new V3(), w: new V3(), r: new V3(0, rnd(0, 6), 0), on: 0, ti: j, c: R.c ? R.c[(g + q) % R.c.length] : null }); } }
      const q = { }, tq = track.query.bind(track); let Tq = null;
      anims.push((dt) => {
        const K = ctx.karts(), h = Math.min(dt, 0.05); for (const a of A) {
          for (const k of K) { const dx = a.p.x - k.pos.x, dz = a.p.z - k.pos.z, dd = dx * dx + dz * dz; if (dd > 2.9 + R.r || Math.abs(a.p.y - k.pos.y) > 1.9 || k.out) continue; const D = Math.sqrt(dd) || 1, v = Math.hypot(k.vel.x, k.vel.z); if (v < 2) continue; if (a.on > 0 && a.v.length() > v * 0.8) continue;
            a.v.set(k.vel.x * 1.02 + dx / D * (2 + v * 0.16), 2.5 + v * 0.17 + Math.random() * 2, k.vel.z * 1.02 + dz / D * (2 + v * 0.16)); a.w.set((Math.random() - 0.5) * v * 0.7, (Math.random() - 0.5) * v * 0.5, (Math.random() - 0.5) * v * 0.7); a.on = 9; ctx.son(camD(a.p.x, a.p.z) * (k.isPlayer ? 0 : 2), (s, f) => { s.noise(0.09, 0.3 * f, R.n === 'caisse' ? 700 : 1500); s.tone(R.n === 'balle' ? 420 : 210, 0.1, 'sine', 0.2 * f, 130); }); }
          let taille = e0; if (a.on > 0) {
            a.on -= dt; a.v.y -= 24 * h; a.p.addScaledVector(a.v, h); a.r.addScaledVector(a.w, h); if (!Tq) Tq = Object.assign({}, K[0] ? K[0].q2 : q); tq(a.p.x, a.p.z, a.ti, Tq); a.ti = Tq.index; const dehors = Math.abs(Tq.lateral) > Tq.ww, g = (dehors ? (sol ? sol(a.p.x, a.p.z) : -1e9) : Tq.height) + Math.max(0.2, R.h || 0.35) * e0;
            if (a.p.y < g && a.p.y > g - 4) { a.p.y = g; if (a.v.y < 0) a.v.y = a.v.y < -3 ? -a.v.y * (R.n === 'balle' ? 0.68 : 0.38) : 0; const f = Math.exp(-(R.n === 'balle' || R.n === 'pneu1' ? 0.7 : 2) * h); a.v.x *= f; a.v.z *= f; a.w.multiplyScalar(f * 0.99); }
            if (!dehors && Math.abs(Tq.lateral) > Tq.ww - 0.6 && a.p.y < Tq.height + 1.2) { const s = Math.sign(Tq.lateral), vn = (a.v.x * Tq.rx + a.v.z * Tq.rz) * s; if (vn > 0) { a.v.x -= Tq.rx * s * vn * 1.6; a.v.z -= Tq.rz * s * vn * 1.6; } }
            taille = e0 * Math.min(1, a.on * 2); if (a.on <= 0) { a.p.copy(a.H); a.v.set(0, 0, 0); a.w.set(0, 0, 0); a.r.set(0, a.r.y, 0); a.ne = 0; }
          } else if (a.ne !== undefined) { a.ne += dt * 2; taille = e0 * Math.min(1, a.ne); if (a.ne >= 1) a.ne = undefined; }
          T.poser(a.p.x, a.p.y, a.p.z, a.r.y, Math.max(0.01, taille), a.c, {}, a.r.x, a.r.z);
        }
      });
    },
  };
  /** grosse bête qui attend au bord, traverse la piste d'un pas lourd, s'arrête au milieu pour crier, puis repart */
  function geant(R, n, cyc, membresDe, O) {
    const E = endroit({ sec: R.sec, large: 16, pente: 9 }); if (!E) return; const { i, d } = E, T = new Troupe(n, 1, { loin: 480 }), W = track.ww[i], D = W + 13, va = 2 * D / R.v, arret = 2.2, attente = 5, cy = 2 * (va + arret + attente), dit = prevenir(R.msg), X = new V3(); couloir(i, 20, 7); let ob = [], pas = 0, on = false, aCrie = false;
    hazards.push({ type: n, update(t) {
      const u = mod(t, cy), ret = u > cy / 2, w = (ret ? u - cy / 2 : u) - attente, s = ret ? -1 : 1, mi = va / 2, q = w < 0 ? 0 : w < mi ? w / va : w < mi + arret ? 0.5 : clamp((w - arret) / va, 0, 1), cri = w > mi && w < mi + arret, bouge = q > 0 && q < 1 && !cri, lat = s * (-D + 2 * D * q);
      solA(i, lat, X); const ph = (q * 2 * D / (O.pas * R.s)) * TAU, sg = Math.abs(lat) < W + 2, dx = track.rx[i] * s, dz = track.rz[i] * s, tourne = O.cote ? Math.PI / 2 * s : 0, regard = w < 0 ? lisse(0, 1, -w / attente < 0.6 ? 1 : 0) * 0 : 0;
      const demi = w < 0 && w > -attente ? Math.PI * (1 - lisse(-attente, -attente + 1.6, w)) : 0;   // au bout, elle fait demi-tour
      T.poser(X.x, X.y + (bouge ? Math.abs(Math.sin(ph)) * 0.07 * R.s : Math.sin(t * 1.5) * 0.015 * R.s), X.z, capVers(dx, dz) + tourne + demi + regard, R.s, null, membresDe(t, ph, bouge, cri), 0, bouge ? Math.sin(ph * 2) * 0.03 : 0);
      const np = Math.floor(ph / Math.PI + 0.5); if (bouge && np !== pas) { ctx.secousse(X.x, X.z, n === 'trex' ? 17 : 9, n === 'trex' ? 3 : 1.8); if (camD(X.x, X.z) < 200) ctx.fumee(X.x, X.y, X.z, 9, R.s * 0.7, 'dust', 2.5); ctx.son(camD(X.x, X.z), (z, v) => { z.tone(62, 0.35, 'sine', 0.8 * v, 32); z.noise(0.2, 0.3 * v, 180); }); } pas = np;
      if (cri && !aCrie) { aCrie = true; ctx.son(camD(X.x, X.z) * 0.7, (z, v) => O.son(v)(z)); } if (!cri) aCrie = false;
      on = Math.abs(lat) < W + 1 && q > 0 && q < 1; ob = q > 0 && q < 1 && Math.abs(lat) < W + 8 ? [{ d, lat, r: O.rayon * R.s + 1.5, v: 0 }] : []; dit(d, t, ob.length > 0 || (w > -2 && w < 0));
    }, hit(k) { return on && touche(k, X.x, X.y, X.z, O.rayon * R.s, 6) ? O.type : null; }, obstacles: () => ob });
  }
  hazards.push({ type: 'remise', update() { for (const T of troupes) T.n = 0; }, hit: () => null });
  const ou = [];
  for (const [type, R] of VIE[id]) { const n = pris.length; try { TYPES[type](R); if (pris.length > n) ou.push({ type, d: pris[n] }); else if (!['public', 'objets'].includes(type)) console.warn('vivant : pas de place pour', type, id); } catch (e) { console.warn('vivant :', type, e); } }
  // tout est placé (événements par update, public et objets par les animations) : on envoie les positions, une fois par image
  anims.push(() => { for (const T of troupes) T.fini(); });
  return ou;
}
