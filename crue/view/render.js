// Crue — dessin de la vallée en pixel art (Canvas 2D), vue de dessus légèrement penchée : 16 pixels d'image par case.
// Le relief est taillé en terrasses (falaise sombre côté sud, liseré clair au bord du plateau) ; les lits asséchés que
// suivent les créatures sont du sable mouillé, un filet d'eau au milieu. Arbres, rochers, tours, créatures, village et
// sources sont de petits sprites peints dans le code (contour sombre), agrandis sans lissage. Rien n'est chargé.
import { W, H, N, idx, STATS, TOWERS, ENEMIES, rangeOf } from '../engine/sim.js';

const PX = 16;                // pixels d'image par case
const BAND = 0.8;             // hauteur d'une terrasse
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

// palettes : [sombre, base, clair]
const PAL = {
  grass: [[52, 116, 50], [76, 148, 62], [110, 178, 80]],
  grass2: [[60, 126, 54], [86, 158, 68], [124, 188, 86]],
  sand: [[186, 164, 112], [212, 192, 138], [232, 216, 168]],
  rock: [[94, 92, 88], [124, 120, 110], [156, 150, 136]],
  dirt: [[108, 78, 54], [136, 100, 68], [160, 122, 84]],
  mud: [[92, 76, 58], [116, 96, 72], [138, 116, 86]],
};

// ------------------------------------------------------------------ sprites peints au pixel
// paint(w, h, f) : f(x, y) renvoie une couleur '#rrggbb' ou null ; un contour sombre entoure la forme
function paint(w, h, f, outline = '#1d2a22') {
  const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d'), m = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const col = f(x, y); if (col) { m[y * w + x] = 1; g.fillStyle = col; g.fillRect(x + 1, y + 1, 1, 1); } }
  if (outline) {
    g.fillStyle = outline;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      const on = (a, b) => a >= 0 && b >= 0 && a < w && b < h && m[b * w + a];
      if (!on(x, y) && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1))) g.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  return c;
}
const disc = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function makeSprites() {
  const S = {};
  // sapin : trois étages de branches, ombré à droite
  S.pine = [0, 1].map((v) => paint(11, 17, (x, y) => {
    if (y >= 14) return x >= 4 && x <= 6 ? (x === 6 ? '#4a301e' : '#6b4429') : null;
    const tier = y < 5 ? 0 : y < 10 ? 1 : 2, ty = y - [0, 4, 8][tier], half = [2, 3.6, 5][tier] * (ty + 1) / [5, 6, 6][tier];
    if (Math.abs(x - 5) > half) return null;
    const lit = x < 5 - half * 0.2 ? 2 : x > 5 + half * 0.35 ? 0 : 1, gr = v ? [['#245a34'], ['#33774a'], ['#4f9a5c']] : [['#1f5230'], ['#2d6d40'], ['#468e52']];
    return gr[lit][0];
  }));
  // feuillu : couronne ronde, reflets
  S.oak = [0, 1].map((v) => paint(13, 14, (x, y) => {
    if (y >= 10) return x >= 5 && x <= 7 ? (x === 7 ? '#4a301e' : '#6e472b') : null;
    if (!disc(x, y, 6, 5, 6.2, 5.2) && !disc(x, y, 3, 6.5, 3.3, 3.3) && !disc(x, y, 9.5, 6.5, 3.3, 3.3)) return null;
    const l = (6 - x) * 0.6 + (5 - y) * 0.8 + hash(x + v * 7, y) * 2;
    return l > 5 ? (v ? '#9cc95a' : '#8cc05a') : l > 1 ? (v ? '#5f9e40' : '#4e9440') : (v ? '#3f7a32' : '#357030');
  }));
  S.rock = [0, 1].map((v) => paint(8, 6, (x, y) => {
    if (!disc(x, y, 3.5, 3.2, 3.8 - v * 0.6, 2.8)) return null;
    return y < 2 && x < 5 ? '#b8b2a4' : x + y > 7 ? '#6c6860' : '#8f8a80';
  }));
  S.reeds = paint(9, 9, (x, y) => (x % 2 === 0 && y >= (x * 7) % 4 ? (y < 2 + (x % 3) ? '#8a6a3a' : x % 4 === 0 ? '#5a8a3a' : '#6fa048') : null));
  S.bush = paint(8, 5, (x, y) => (disc(x, y, 3.5, 2.8, 3.9, 2.6) ? (y < 2 && x < 5 ? '#6fae4c' : '#3f8037') : null));
  S.flowers = ['#f4e16a', '#f08bb0', '#ffffff', '#b99cf2'].map((c) => paint(7, 4, (x, y) => ((x * 3 + y * 5) % 7 === 0 && y % 2 === 0 ? c : (x * 5 + y) % 9 === 1 ? '#4e9440' : null), null));
  // maisons du village (vue de trois quarts : toit puis façade)
  S.houses = [['#c4553a', '#e9dcc0'], ['#8d3f2c', '#f1e6d2'], ['#3f6c9a', '#e3d2b0'], ['#b07a34', '#efe3cb']].map(([roof, wall]) => paint(14, 13, (x, y) => {
    if (y < 7) { const ins = Math.abs(x - 6.5) <= 6.5 - Math.max(0, 3 - y) * 0.6; if (!ins) return null; return y === 6 ? '#3a2418' : (x + y) % 4 === 0 ? shade(roof, -18) : x > 7 ? shade(roof, -22) : roof; }
    if (x < 1 || x > 12) return null;
    if (y >= 9 && y <= 12 && x >= 6 && x <= 7) return '#4a2e1c';
    if (y >= 8 && y <= 9 && (x === 3 || x === 10)) return '#4f7fa8';
    return x > 9 ? shade(wall, -20) : wall;
  }));
  S.church = paint(14, 20, (x, y) => {
    if (y < 8) { if (x < 5 || x > 8) return null; if (y < 3) return x === 6 || x === 7 ? '#5b6b78' : null; if (y === 4 && (x === 6 || x === 7)) return '#d8b24a'; return x > 6 ? '#bfb4a0' : '#e0d6c2'; }
    if (y < 13) { const ins = Math.abs(x - 6.5) <= 6.5 - Math.max(0, 11 - y) * 1.2; if (!ins) return null; return x > 7 ? '#5b6b78' : '#74889a'; }
    if (x < 1 || x > 12) return null;
    if (y >= 16 && x >= 6 && x <= 7) return '#4a2e1c';
    if (y === 15 && (x === 3 || x === 10)) return '#d8c06a';
    return x > 9 ? '#c8bea8' : '#ece4d2';
  });
  // source : un rocher creusé d'une grotte
  S.spring = paint(22, 12, (x, y) => {
    if (!disc(x, y, 10.5, 8, 11, 8.5)) return null;
    if (disc(x, y, 10.5, 9.5, 4.2, 4.2)) return y > 9 ? '#1b3446' : '#14212c';
    const l = (10 - x) * 0.25 + (6 - y) * 0.6 + hash(x, y) * 2;
    return l > 3 ? '#b3ad9f' : l > 0 ? '#8a857a' : '#66625a';
  });
  return S;
}
function shade(c, k) { const [r, g, b] = hex(c); const f = (v) => clamp(v + k, 0, 255).toString(16).padStart(2, '0'); return '#' + f(r) + f(g) + f(b); }

// tours : socle de pierre, puis le corps (teinte du niveau) ; les pièces qui bougent sont ajoutées au dessin
const LV = { pompe: ['#6c7f92', '#3f8f9a', '#c9a24a'], brasier: ['#7a6a5c', '#8a5a4a', '#c9a24a'], givre: ['#5a7fa8', '#4f6fc0', '#c9a24a'] };
function makeTowers() {
  const T = {};
  const plinth = (x, y) => (y >= 12 && disc(x, y, 7.5, 13.5, 7.5, 2.6) ? (y > 14 ? '#6b665c' : x < 6 ? '#b0aa9c' : '#8e897d') : null);
  for (let lv = 0; lv < 3; lv++) {
    const trim = LV.pompe[lv];
    T['pompe' + lv] = paint(16, 16, (x, y) => {
      const p = plinth(x, y); if (p) return p;
      if (y >= 4 && y < 13 && x >= 3 && x <= 12) { // carter de la pompe
        if (y === 4 || y === 12) return shade(trim, -30);
        if ((x === 4 || x === 11) && (y === 6 || y === 10)) return '#e6e0c8';
        return x > 9 ? shade(trim, -25) : trim;
      }
      if (y >= 9 && y <= 12 && x >= 13 && x <= 14) return '#3d4a56'; // tuyau
      return null;
    });
    const stone = ['#9d9486', '#a08a7a', '#b0a38a'][lv];
    T['brasier' + lv] = paint(16, 18, (x, y) => {
      const p = plinth(x, y); if (p) return p;
      if (y >= 6 && y < 13 && x >= 5 && x <= 10) return (y + (x > 7 ? 1 : 0)) % 3 === 0 ? shade(stone, -28) : x > 8 ? shade(stone, -18) : stone; // fût
      if (y >= 3 && y < 6 && x >= 2 && x <= 13) return y === 5 ? '#2d2622' : x % 3 === 0 ? (lv === 2 ? '#c9a24a' : '#4a3f38') : '#3a312b'; // corbeille
      return null;
    });
    const ice = ['#8fd8f2', '#86c0ff', '#bfefff'][lv];
    T['givre' + lv] = paint(16, 18, (x, y) => {
      const p = plinth(x, y); if (p && y >= 12) return p;
      const half = y < 7 ? (y + 1) * 0.55 : (13 - y) * 0.6 + 1;
      if (y >= 0 && y < 13 && Math.abs(x - 7.5) <= half) return x < 6 ? shade(ice, 30) : x < 8 ? ice : shade(ice, -40);
      return null;
    }, '#173040');
  }
  // digue : dalle de pierres (dessus) et sa face avant, plus haute à chaque niveau
  for (let lv = 0; lv < 3; lv++) {
    const face = 2 + lv;
    T['digue' + lv] = paint(8, 8 + face, (x, y) => {
      if (y < 8) { const r = (y >> 1) & 1, b = ((x + r * 2) & 3) === 0 || (y & 1) === 1 && (y & 2) === 2; return b ? '#8c8474' : hash(x, y) > 0.5 ? '#c2b9a5' : '#b2a994'; }
      return (x + (y & 1) * 2) % 4 === 0 ? '#5a544a' : '#77705f';
    }, '#2c2820');
  }
  return T;
}


// thèmes : herbe (deux tons de terrasse), lit, et teinte d'ensemble
const THEMES = {
  pre:    { grass: PAL.grass, grass2: PAL.grass2, bed: PAL.sand, wet: [150, 128, 88] },
  marais: { grass: [[44, 94, 52], [62, 120, 64], [92, 146, 80]], grass2: [[50, 102, 58], [70, 128, 70], [100, 154, 86]], bed: [[124, 104, 72], [150, 128, 92], [172, 150, 110]], wet: [84, 96, 70] },
  roche:  { grass: [[110, 120, 64], [136, 146, 80], [164, 170, 104]], grass2: [[118, 126, 70], [146, 152, 88], [174, 178, 112]], bed: [[170, 140, 104], [196, 166, 124], [216, 190, 150]], wet: [140, 108, 76] },
  neige:  { grass: [[196, 210, 222], [222, 232, 240], [246, 250, 252]], grass2: [[188, 204, 218], [214, 226, 236], [240, 246, 250]], bed: [[132, 160, 182], [160, 186, 206], [186, 208, 224]], wet: [104, 140, 172] },
};

// tours ajoutées : harpon, éclair, mortier, barrage
function makeTowers2(T) {
  const plinth = (x, y) => (y >= 12 && disc(x, y, 7.5, 13.5, 7.5, 2.6) ? (y > 14 ? '#6b665c' : x < 6 ? '#b0aa9c' : '#8e897d') : null);
  for (let lv = 0; lv < 3; lv++) {
    const wood = ['#8a5a32', '#7a4a2a', '#5a4a3a'][lv], trim = ['#9aa4ad', '#c9a24a', '#e0c060'][lv];
    T['harpon' + lv] = paint(16, 16, (x, y) => { const p = plinth(x, y); if (p) return p; if (y >= 8 && y < 13 && x >= 5 && x <= 10) return x > 8 ? shade(wood, -25) : wood; if (y >= 6 && y < 8 && x >= 3 && x <= 12) return trim; return null; });
    const cu = ['#b87333', '#c98a40', '#e0b050'][lv];
    T['eclair' + lv] = paint(16, 18, (x, y) => { const p = plinth(x, y); if (p && y >= 12) return p; if (y >= 4 && y < 13 && x >= 6 && x <= 9) return (y % 2) ? shade(cu, -40) : x > 7 ? shade(cu, -15) : cu; if (y < 4 && disc(x, y, 7.5, 2, 2.6, 2.2)) return x < 7 ? '#d8f4ff' : '#8fc8ee'; return null; });
    const iron = ['#4a5058', '#3e4a5a', '#2e3440'][lv];
    T['mortier' + lv] = paint(16, 16, (x, y) => { const p = plinth(x, y); if (p) return p; if (y >= 7 && y < 13 && disc(x, y, 7.5, 10, 5.5, 3.5)) return x > 9 ? shade(iron, -18) : x < 5 ? shade(iron, 22) : iron; if (y >= 9 && y < 11 && (x === 2 || x === 13)) return trim; return null; });
    T['barrage' + lv] = paint(16, 12, (x, y) => {
      if (lv === 0) return y < 8 ? ((x % 4 === 0 || y === 0) ? '#5a3a20' : '#8a5a32') : x % 4 === 0 ? '#3e2814' : '#6a4422';
      const r = (y >> 1) & 1, joint = ((x + r * 2) & 3) === 0 || (y & 1) === 1 && (y & 2) === 2;
      return y < 8 ? (joint ? '#7e7668' : lv === 2 ? '#c8c0ae' : '#aaa290') : (x + (y & 1) * 2) % 4 === 0 ? '#4a443a' : '#67604f';
    }, '#2c2820');
  }
}

// créatures : deux poses chacune (la seconde pour le pas)
function makeUnits() {
  const U = {};
  const eye = (x, y, ex, ey) => (x === ex && y === ey) || (x === ex + 3 && y === ey);
  U.goutte = [0, 1].map((f) => paint(10, 11, (x, y) => {
    const w = y < 4 ? (y + 1) * 0.6 : 4.6 - Math.max(0, y - 7) * 0.9 - f * 0.3;
    if (Math.abs(x - 4.5) > w) return null;
    if (eye(x, y, 3, 6)) return '#10202c';
    return x < 4 && y < 7 ? '#a8e4ff' : x > 6 ? '#2f7fc4' : '#4fa8e8';
  }, '#123050'));
  U.anguille = [0, 1].map((f) => paint(16, 7, (x, y) => {
    const cy = 3 + Math.sin(x * 0.8 + f * 2) * 1.4, th = x < 3 ? 1.8 : x > 12 ? 0.6 : 1.3;
    if (Math.abs(y - cy) > th) return null;
    if (x === 2 && Math.abs(y - cy) < 0.5) return '#10202c';
    return y < cy ? '#7fe0b0' : '#2f9a70';
  }, '#0f3a2a'));
  U.crabe = [0, 1].map((f) => paint(14, 9, (x, y) => {
    if (disc(x, y, 6.5, 5, 4.6, 3.2)) return eye(x, y, 5, 4) ? '#10101a' : y < 4 ? '#ff8a6a' : '#d0402a';
    if (disc(x, y, 1.5, 2 + f, 1.6, 1.5) || disc(x, y, 11.5, 2 + (1 - f), 1.6, 1.5)) return '#e85a3a';
    if (y >= 7 && (x === 3 + f || x === 6 || x === 9 - f || x === 11)) return '#a02a1a';
    return null;
  }, '#3a0a08'));
  U.meduse = [0, 1].map((f) => paint(11, 13, (x, y) => {
    if (y < 6 && disc(x, y, 5, 5, 5, 5)) return y < 3 && x < 5 ? '#ffd8f4' : '#f08ad0';
    if (y >= 6 && x % 2 === (f ^ (y & 1) ? 1 : 0) && x >= 1 && x <= 9 && y < 12 - (x % 3)) return '#c860b0';
    return null;
  }, '#4a1040'));
  U.golem = [0, 1].map((f) => paint(18, 17, (x, y) => {
    if (!disc(x, y, 8.5, 9 + f * 0.4, 8.2, 7.4) && !disc(x, y, 8.5, 4, 5, 4)) return null;
    if ((x === 6 || x === 11) && y === 6) return '#ffe680';
    const n = hash(x, y);
    return n > 0.85 ? '#5a4030' : x + y < 14 ? '#9a7a54' : x > 12 || y > 13 ? '#5e4630' : '#7a5e40';
  }, '#241608'));
  U.kraken = [0, 1].map((f) => paint(30, 26, (x, y) => {
    if (disc(x, y, 15, 9, 10, 9)) {
      if ((x === 11 || x === 19) && (y === 9 || y === 10)) return '#fff2a0';
      return x + y < 18 ? '#b07ae0' : x > 20 || y > 14 ? '#5a2e8a' : '#8a50c0';
    }
    for (let k = 0; k < 6; k++) { const bx = 4 + k * 4.4, cx = bx + Math.sin(y * 0.5 + k + f * 1.5) * 1.6; if (y >= 14 && y < 25 - (k % 2) * 2 && Math.abs(x - cx) < 1.3) return y > 21 ? '#d8a0ff' : '#7a40b0'; }
    return null;
  }, '#1e0a30'));
  return U;
}
const UCOL = { goutte: '#4fa8e8', anguille: '#2f9a70', crabe: '#d0402a', meduse: '#f08ad0', golem: '#7a5e40', kraken: '#8a50c0' };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const terr = document.createElement('canvas'); terr.width = W * PX; terr.height = H * PX;
  const tctx = terr.getContext('2d'), timg = tctx.createImageData(W * PX, H * PX);
  const hi = new Float32Array(W * PX * H * PX);
  const L = { cs: 16, ox: 0, oy: 0, dpr: 1 };
  const SPR = makeSprites(), TWR = makeTowers(), UNI = makeUnits();
  makeTowers2(TWR);
  let terrMap = null, parts = [], zaps = [], texts = [], shake = 0, hitFlash = 0, decor = [], seen = new Map();

  function layout(top, bottom) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = innerWidth, ch = innerHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    const cs = Math.max(8, Math.min((cw - 16) / W, (ch - top - bottom - 8) / H));
    L.cs = cs; L.ox = Math.round((cw - cs * W) / 2); L.oy = Math.round(top + (ch - top - bottom - cs * H) / 2); L.dpr = dpr;
    return L;
  }

  const bil = (a, u, v) => {
    u = clamp(u - 0.5, 0, W - 1.001); v = clamp(v - 0.5, 0, H - 1.001);
    const x = u | 0, y = v | 0, fx = u - x, fy = v - y, i = y * W + x;
    const x1 = x < W - 1 ? 1 : 0, y1 = y < H - 1 ? W : 0;
    return (a[i] * (1 - fx) + a[i + x1] * fx) * (1 - fy) + (a[i + y1] * (1 - fx) + a[i + y1 + x1] * fx) * fy;
  };
  // distance d'un point au plus proche segment des chemins
  function pathDist(m, u, v) {
    let best = 9;
    for (const P of m.paths) for (let k = 1; k < P.pts.length; k++) {
      const [ax, ay] = P.pts[k - 1], [bx, by] = P.pts[k], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const f = clamp(((u - ax) * dx + (v - ay) * dy) / l2, 0, 1), d = Math.hypot(u - ax - dx * f, v - ay - dy * f);
      if (d < best) best = d;
    }
    return best;
  }

  // ---------------------------------------------------------------- relief
  function paintTerrain(m) {
    const TW = W * PX, TH = H * PX, D = timg.data, th = THEMES[m.theme] || THEMES.pre;
    const pd = new Float32Array(TW * TH);
    for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
      const u = (px + 0.5) / PX, v = (py + 0.5) / PX, o = py * TW + px;
      pd[o] = pathDist(m, u, v);
      hi[o] = pd[o] < 0.5 ? 0.5 : pd[o] < 1.0 ? lerp(0.5, Math.max(0.5, bil(m.g, u, v)), (pd[o] - 0.5) * 2) : bil(m.g, u, v);
    }
    const band = (px, py) => Math.floor(hi[clamp(py, 0, TH - 1) * TW + clamp(px, 0, TW - 1)] / BAND);
    for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
      const o = py * TW + px, h = hi[o], b = Math.floor(h / BAND), d = pd[o];
      const bed = d < 0.5, pal = bed ? th.bed : h > 5.4 ? PAL.rock : (b & 1 ? th.grass2 : th.grass);
      const n = hash(px, py), n2 = vnoise(px / 9, py / 9) * 0.7 + vnoise(px / 4, py / 4) * 0.3;
      let k = n2 > 0.68 ? 2 : n2 < 0.3 ? 0 : 1;
      if (n > 0.96) k = 2; else if (n < 0.04) k = 0;
      if (!bed && pal !== PAL.rock) { if (hash(px >> 1, py) > 0.985) k = 2; if (hash(px, py + 1) > 0.985) k = 0; }
      let [r, g, bl] = pal[k];
      if (bed) {
        if (d < 0.11 + 0.03 * Math.sin(px * 0.4 + py * 0.3)) { [r, g, bl] = th.wet; if (hash(px, py >> 1) > 0.9) { r += 30; g += 40; bl += 50; } }
        else if (d > 0.42) { r *= 0.82; g *= 0.82; bl *= 0.82; }  // rebord du lit
        else if (hash(px >> 1, py >> 1) > 0.94) { r -= 24; g -= 24; bl -= 20; } // galets
      } else {
        const up = Math.max(band(px, py - 1), band(px, py - 2), band(px, py - 3), band(px, py - 4));
        if (up > b) { const f = (py + (px >> 2)) % 3 === 0 ? 0.5 : 0.62; const rk = m.theme === 'neige' ? [150, 160, 176] : [110, 92, 70]; r = rk[0] * f; g = rk[1] * f; bl = rk[2] * f; }
        else if (band(px, py + 1) < b) { r += 30; g += 30; bl += 22; }
        else if (band(px - 1, py) < b || band(px + 1, py) < b) { r *= 0.8; g *= 0.8; bl *= 0.8; }
      }
      D[o * 4] = clamp(r, 0, 255); D[o * 4 + 1] = clamp(g, 0, 255); D[o * 4 + 2] = clamp(bl, 0, 255); D[o * 4 + 3] = 255;
    }
    tctx.putImageData(timg, 0, 0);
  }

  function buildDecor(m) {
    decor = [];
    for (let i = 0; i < N; i++) {
      if (m.base[i] || m.path[i] || m.near[i] < 1.5) continue;
      const x = i % W, y = (i / W) | 0, r = hash(x * 3 + 11, y * 7 + 5 + m.level * 31), h = m.g[i];
      const ox = (hash(x, y * 3) - 0.5) * 0.5, oy = (hash(x * 5, y) - 0.5) * 0.4;
      let s = null;
      const snow = m.theme === 'neige', marsh = m.theme === 'marais';
      if (h > 5.4) s = r < 0.12 ? SPR.rock[r < 0.06 ? 0 : 1] : r < 0.2 ? SPR.pine[1] : null;
      else if (r < 0.13) s = snow || h > 3.6 ? SPR.pine[(x + y) & 1] : SPR.oak[(x * y) & 1];
      else if (r < 0.17) s = snow ? SPR.pine[0] : SPR.oak[(x + y) & 1];
      else if (r < 0.21) s = marsh ? SPR.reeds : snow ? SPR.rock[0] : SPR.bush;
      else if (r < 0.25) s = SPR.rock[1];
      else if (r < 0.32 && !snow) s = marsh ? SPR.reeds : SPR.flowers[(x + y * 3) & 3];
      if (s) decor.push({ i, x: x + 0.5 + ox, y: y + 0.85 + oy, s, flat: SPR.flowers.includes(s) });
    }
  }

  // ---------------------------------------------------------------- effets
  function fx(e, sim) {
    const P = (x, y, o) => parts.push({ x, y, vx: 0, vy: 0, life: 1, max: 1, ...o });
    const c = (x) => x + 0.5;
    if (e.k === 'kill') {
      for (let k = 0; k < (e.boss ? 40 : 10); k++) { const a = Math.random() * 6.28, sp = 0.8 + Math.random() * 2.4; P(e.x, e.y, { kind: 'drop', col: UCOL[e.type], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, life: 0.6, max: 0.6, s: 2 + Math.random() * 2 }); }
      if (sim && !sim.duel) texts.push({ x: e.x, y: e.y - 0.3, t: 0.9, s: '+' + Math.round(ENEMIES[e.type].gold * (1 + 0.06 * sim.cfg.level)) });
      if (e.boss) shake = 0.6;
    } else if (e.k === 'splash') {
      const col = e.type === 'brasier' ? 'ember' : e.type === 'givre' ? 'spark' : 'dust';
      parts.push({ kind: 'ring', x: e.x, y: e.y, r: e.r, life: 0.35, max: 0.35, col: e.type === 'brasier' ? '#ffb02e' : e.type === 'givre' ? '#c8f4ff' : '#e0d0b0' });
      for (let k = 0; k < 10; k++) { const a = Math.random() * 6.28, sp = Math.random() * 2.5; P(e.x, e.y, { kind: col, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, max: 0.5, s: 2 }); }
      if (e.type === 'mortier') shake = Math.max(shake, 0.12);
    } else if (e.k === 'impact') { for (let k = 0; k < 4; k++) P(e.x, e.y, { kind: e.type === 'harpon' ? 'dust' : 'spark', vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, life: 0.25, max: 0.25, s: 1.5 }); }
    else if (e.k === 'zap') zaps.push({ pts: e.pts, t: 0.18 });
    else if (e.k === 'boom') { shake = 0.35; for (let k = 0; k < 46; k++) { const a = Math.random() * 6.28, sp = 1 + Math.random() * 4; P(c(e.x), c(e.y), { kind: k % 3 ? 'puff' : 'ember', vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.2, max: 1.2, s: 2 + Math.random() * 3 }); } }
    else if (e.k === 'frost') for (let k = 0; k < 30; k++) { const a = Math.random() * 6.28, rr = Math.random() * e.r; P(c(e.x) + Math.cos(a) * rr, c(e.y) + Math.sin(a) * rr, { kind: 'spark', vy: -0.4, life: 0.9, max: 0.9 }); }
    else if (e.k === 'broke') { shake = 0.2; for (let k = 0; k < 18; k++) { const a = Math.random() * 6.28; P(c(e.x), c(e.y), { kind: 'debris', vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2 - 1, life: 1, max: 1, s: 1 + Math.random() * 2 }); } }
    else if (e.k === 'build' || e.k === 'up') for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; P(c(e.x), c(e.y) + 0.3, { kind: 'dust', vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 0.8, life: 0.5, max: 0.5, s: 2 }); }
    else if (e.k === 'hit') { hitFlash = Math.min(1, hitFlash + e.v * 0.15); shake = Math.max(shake, Math.min(0.3, e.v * 0.05)); }
  }

  // ---------------------------------------------------------------- tours
  // (x, y) : centre de la case en pixels d'écran ; s : taille d'un pixel d'image
  function drawTower(c, t, x, y, s, now) {
    const lv = t.lvl - 1;
    if (t.type === 'barrage') {
      const img = TWR['barrage' + lv]; c.drawImage(img, x - 9 * s, y - 7 * s, img.width * s, img.height * s);
      if (t.max && t.hp < t.max) { c.fillStyle = '#2b0d0d'; c.fillRect(x - 7 * s, y - 10 * s, 14 * s, 2 * s); c.fillStyle = '#ffb02e'; c.fillRect(x - 7 * s, y - 10 * s, 14 * s * clamp(t.hp / t.max, 0, 1), 2 * s); }
      return;
    }
    c.fillStyle = 'rgba(10,20,10,.32)'; c.fillRect(x - 6 * s, y + 4 * s, 12 * s, 2 * s); c.fillRect(x - 7 * s, y + 5 * s, 14 * s, s);
    const img = TWR[t.type + lv], bx = x - 9 * s, by = y - (img.height - 6) * s;
    c.drawImage(img, bx, by, img.width * s, img.height * s);
    const R = (px, py, w, h, col) => { c.fillStyle = col; c.fillRect(bx + (px + 1) * s, by + (py + 1) * s, w * s, h * s); };
    const a = t.ang || 0;
    if (t.type === 'pompe') {
      const cx = 7.5, cy = 8, spin = now * (t.cd > 0 ? 9 : 2);
      R(cx - 2, cy - 2, 5, 5, '#2b3640');
      for (let k = 0; k < 4; k++) { const an = spin + k * Math.PI / 2; R(Math.round(cx + Math.cos(an) * 2), Math.round(cy + Math.sin(an) * 2), 1, 1, '#e8eef3'); }
      // buse orientée vers la cible
      for (let k = 2; k <= 6; k++) R(Math.round(cx + Math.cos(a) * k), Math.round(cy - 3 + Math.sin(a) * k * 0.6), 1, 1, k === 6 ? '#7fe3ff' : '#3d4a56');
    } else if (t.type === 'brasier') {
      for (let k = 0; k < 9; k++) { const fx = 3 + k, hgt = 2 + Math.round(2.5 * (0.5 + 0.5 * Math.sin(now * 11 + k * 1.7 + t.id))) + (k > 2 && k < 7 ? 1 + lv : 0); R(fx, 3 - hgt, 1, hgt, k % 2 ? '#ff7a1a' : '#ffb02e'); if (hgt > 3) R(fx, 3 - hgt, 1, 1, '#fff0a0'); }
    } else if (t.type === 'givre') {
      const k = ((now * 3 + t.id) | 0) % 6; R(5 + k % 4, 2 + k, 1, 1, '#ffffff');
    } else if (t.type === 'harpon') {
      // arbalète qui pivote : arc et trait
      const cx = 7.5, cy = 6.5, ux = Math.cos(a), uy = Math.sin(a) * 0.7;
      for (let k = -4; k <= 4; k++) R(Math.round(cx - uy * k * 1.2 + ux * (1 - Math.abs(k) * 0.3)), Math.round(cy + ux * k * 0.8 + uy), 1, 1, '#5a3a20');
      for (let k = -2; k <= 5; k++) R(Math.round(cx + ux * k), Math.round(cy + uy * k), 1, 1, k === 5 ? '#e8eef3' : '#9a7a54');
    } else if (t.type === 'eclair') {
      if (((now * 8 + t.id) | 0) % 5 === 0) { R(3 + ((now * 31) | 0) % 9, 1 + ((now * 17) | 0) % 3, 1, 1, '#ffffff'); }
    } else if (t.type === 'mortier') {
      const ux = Math.cos(a), uy = Math.sin(a) * 0.5;
      for (let k = 0; k <= 4; k++) R(Math.round(7.5 + ux * k * 0.8) - 1, Math.round(8 + uy * k - k * 0.8) - 1, 3, 3, k === 4 ? '#1a1e24' : '#3a404a');
    }
    for (let k = 0; k < lv; k++) R(1 + k * 3, 16 - (img.height - 16), 2, 2, '#ffd34d');
  }

  function drawUnit(c, u, x, y, s, now) {
    const e = ENEMIES[u.type], fr = UNI[u.type][((now * (u.frozen > 0 ? 0 : 6) + u.id) | 0) & 1];
    const lift = e.air ? (6 + Math.sin(now * 3 + u.id) * 2) * s : 0;
    c.fillStyle = 'rgba(10,20,20,.35)'; const sw = fr.width * 0.4 * s; c.fillRect(x - sw, y + 2 * s, sw * 2, 2 * s);
    const flip = u.dx < 0;
    c.save(); c.translate(x, y - lift);
    if (flip) c.scale(-1, 1);
    c.drawImage(fr, -fr.width / 2 * s, -(fr.height - 2) * s, fr.width * s, fr.height * s);
    c.restore();
    if (u.frozen > 0) { c.fillStyle = 'rgba(190,240,255,.55)'; c.fillRect(x - fr.width / 2 * s, y - lift - (fr.height - 2) * s, fr.width * s, fr.height * s); }
    else if (u.slowT > 0) { c.fillStyle = '#c8f4ff'; for (let k = 0; k < 3; k++) c.fillRect(x + Math.sin(now * 4 + k * 2) * 5 * s, y - lift - (fr.height - 2 - k * 3) * s, s, s); }
    if (u.burnT > 0) { c.fillStyle = (now * 10 | 0) & 1 ? '#ff7a1a' : '#ffb02e'; c.fillRect(x - s, y - lift - fr.height * s, 2 * s, 2 * s); }
    if (u.hp < u.max) {
      const bw = Math.max(10, fr.width) * s, by = y - lift - (fr.height + 1) * s;
      c.fillStyle = '#1a0a0a'; c.fillRect(x - bw / 2, by, bw, 2 * s);
      c.fillStyle = u.hp / u.max > 0.5 ? '#5fe08a' : u.hp / u.max > 0.25 ? '#ffd34d' : '#ff5a4a'; c.fillRect(x - bw / 2, by, bw * clamp(u.hp / u.max, 0, 1), 2 * s);
    }
  }

  // ---------------------------------------------------------------- image
  function draw(sim, ui, dt) {
    const now = performance.now() / 1000;
    const { cs, ox, oy, dpr } = L, s = cs / PX, m = sim.map;
    if (terrMap !== m) { terrMap = m; paintTerrain(m); buildDecor(m); seen.clear(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const bg = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, 50, innerWidth / 2, innerHeight / 2, Math.max(innerWidth, innerHeight) * 0.7);
    bg.addColorStop(0, '#1f3a2a'); bg.addColorStop(1, '#0b1712'); ctx.fillStyle = bg; ctx.fillRect(0, 0, innerWidth, innerHeight);
    shake = Math.max(0, shake - dt); hitFlash = Math.max(0, hitFlash - dt * 1.5);
    const sx = shake ? Math.round((Math.random() - 0.5) * shake * 14) : 0, sy = shake ? Math.round((Math.random() - 0.5) * shake * 14) : 0;
    ctx.save(); ctx.translate(ox + sx, oy + sy);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(4, 6, W * cs, H * cs);
    ctx.drawImage(terr, 0, 0, W * cs, H * cs);
    // le filet d'eau du lit scintille
    ctx.fillStyle = 'rgba(220,245,255,.55)';
    for (const P of m.paths) for (let k = ((now * 1.5) % 1.2); k < P.len; k += 1.2) {
      let kk = 1; while (kk < P.acc.length - 1 && P.acc[kk] < k) kk++;
      const a = P.pts[kk - 1], b = P.pts[kk], f = (k - P.acc[kk - 1]) / Math.max(1e-6, P.acc[kk] - P.acc[kk - 1]);
      ctx.fillRect(Math.round((a[0] + (b[0] - a[0]) * f) * cs - s), Math.round((a[1] + (b[1] - a[1]) * f) * cs - s / 2), 2 * s, s);
    }
    // sources
    for (const i of m.sources) {
      const x = (i % W + 0.5) * cs, y = ((i / W | 0) + 0.5) * cs;
      ctx.drawImage(SPR.spring, x - 12 * s, y - 12 * s, SPR.spring.width * s, SPR.spring.height * s);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#e8f8ff' : '#9fdcf0'; ctx.fillRect(x + Math.round(Math.sin(now * 9 + k * 2) * 3) * s, y + ((now * 10 + k * 3) % 6 - 3) * s, s * 2, s * 2); }
    }
    // position affichée des créatures : rattrape en douceur l'état reçu
    const alive = new Set();
    for (const u of sim.units) {
      alive.add(u.id);
      let v = seen.get(u.id);
      if (!v) { v = { x: u.x, y: u.y, dx: 1 }; seen.set(u.id, v); }
      const k = Math.min(1, dt * 14), nx = lerp(v.x, u.x, k);
      if (Math.abs(nx - v.x) > 0.002) v.dx = nx - v.x;
      v.x = nx; v.y = lerp(v.y, u.y, k);
    }
    for (const id of seen.keys()) if (!alive.has(id)) seen.delete(id);

    const items = [];
    for (const o of decor) if (!sim.tw[o.i]) items.push([o.y, 0, o]);
    for (const t of sim.towers) items.push([t.y + 0.8, 1, t]);
    for (let i = 0; i < N; i++) if (m.base[i]) { const x = i % W, y = (i / W) | 0; items.push([y + 0.9, 2, { x, y, k: hash(x, y * 13) }]); }
    for (const u of sim.units) { const v = seen.get(u.id); items.push([v.y + (ENEMIES[u.type].air ? 0.6 : 0.3), 3, { u, v }]); }
    items.sort((a, b) => a[0] - b[0]);
    for (const [, kind, o] of items) {
      if (kind === 0) {
        if (!o.flat) { ctx.fillStyle = 'rgba(10,25,10,.28)'; ctx.fillRect((o.x - 0.3) * cs, (o.y - 0.08) * cs, 0.6 * cs, 0.16 * cs); }
        ctx.drawImage(o.s, o.x * cs - (o.s.width / 2) * s, o.y * cs - (o.s.height - 1) * s, o.s.width * s, o.s.height * s);
      } else if (kind === 1) drawTower(ctx, o, (o.x + 0.5) * cs, (o.y + 0.5) * cs, s, now);
      else if (kind === 2) {
        const x = o.x * cs, y = o.y * cs;
        ctx.fillStyle = '#a89468'; ctx.fillRect(x, y, cs, cs);
        if (o.k > 0.6) { ctx.fillStyle = '#b8a47a'; ctx.fillRect(x + 3 * s, y + 5 * s, 5 * s, s); }
        const img = o.x === m.bx && o.y === m.by ? SPR.church : SPR.houses[(o.k * 97 | 0) % 4];
        ctx.drawImage(img, x + cs / 2 - (img.width / 2) * s, y + cs - (img.height - 1) * s, img.width * s, img.height * s);
      } else { const { u, v } = o; drawUnit(ctx, { ...u, dx: v.dx }, v.x * cs, v.y * cs, s, now); }
    }
    if (hitFlash > 0.03) { ctx.fillStyle = `rgba(255,60,40,${hitFlash * 0.35})`; for (let i = 0; i < N; i++) if (m.base[i]) ctx.fillRect((i % W) * cs, ((i / W) | 0) * cs - cs, cs, cs * 2); }

    // projectiles
    for (const p of sim.proj) {
      const f = clamp(p.t / p.tt, 0, 1), arc = p.kind === 'mortier' ? 2.2 : p.kind === 'brasier' ? 0.8 : p.kind === 'givre' ? 0.5 : 0;
      const at = (g) => [lerp(p.sx, p.tx, g), lerp(p.sy, p.ty, g) - Math.sin(g * Math.PI) * arc];
      const pal = { brasier: ['#fff0a0', '#ffb02e', '#ff7a1a', '#a0401a'], givre: ['#ffffff', '#c8f4ff', '#86c0ff', '#4f6fc0'], pompe: ['#ffffff', '#c8f4ff', '#7fe3ff', '#3f8fc0'], harpon: ['#e8eef3', '#9a7a54', '#7a5a34', '#5a3a20'], mortier: ['#1a1e24', '#3a404a', '#6a6a6a', '#9a9a9a'] }[p.kind];
      for (let k = 3; k >= 0; k--) { const [tx, ty] = at(Math.max(0, f - k * 0.07)); ctx.fillStyle = pal[k]; const r = (p.kind === 'mortier' ? 3.5 : p.kind === 'harpon' ? 1.5 : 2.5) * s * (1 - k * 0.15); ctx.fillRect(Math.round(tx * cs - r), Math.round(ty * cs - r), 2 * r, 2 * r); }
    }
    // éclairs
    zaps = zaps.filter((z) => (z.t -= dt) > 0);
    for (const z of zaps) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, s * 1.5); ctx.beginPath();
      z.pts.forEach(([x, y], k) => { const jx = k ? (Math.random() - 0.5) * 0.3 : 0, jy = k ? (Math.random() - 0.5) * 0.3 : 0; k ? ctx.lineTo((x + jx) * cs, (y + jy - 0.3) * cs) : ctx.moveTo(x * cs, y * cs); });
      ctx.stroke(); ctx.strokeStyle = 'rgba(130,200,255,.6)'; ctx.lineWidth = Math.max(4, s * 4); ctx.stroke();
    }
    // particules (carrées, comme le reste)
    parts = parts.filter((p) => (p.life -= dt) > 0);
    for (const p of parts) {
      const a = p.life / p.max;
      if (p.kind === 'ring') { ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = Math.max(2, s * 1.5); ctx.beginPath(); ctx.arc(p.x * cs, p.y * cs, p.r * cs * (1.2 - a * 0.6), 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; if (p.kind === 'drop') p.vy += 6 * dt;
      const z = (p.s || 1) * s;
      ctx.fillStyle = p.kind === 'drop' ? p.col : p.kind === 'puff' ? `rgba(236,242,246,${a * 0.75})` : p.kind === 'ember' ? `rgba(255,${120 + a * 110 | 0},40,${a})` : p.kind === 'spark' ? `rgba(230,250,255,${a})` : p.kind === 'debris' ? `rgba(120,96,70,${a})` : `rgba(206,186,140,${a * 0.8})`;
      const w = p.kind === 'puff' ? z * (1 + (1 - a)) : p.kind === 'spark' ? s * 1.5 : z;
      if (p.kind === 'drop') ctx.globalAlpha = a;
      ctx.fillRect(Math.round(p.x * cs - w / 2), Math.round(p.y * cs - w / 2), Math.ceil(w), Math.ceil(w));
      ctx.globalAlpha = 1;
    }
    texts = texts.filter((t) => (t.t -= dt) > 0);
    ctx.font = `800 ${Math.max(11, cs * 0.34)}px Nunito, sans-serif`; ctx.textAlign = 'center';
    for (const t of texts) { const y = (t.y - (0.9 - t.t) * 0.8) * cs; ctx.globalAlpha = Math.min(1, t.t * 3); ctx.fillStyle = '#3a2a00'; ctx.fillText(t.s, t.x * cs + 1, y + 1); ctx.fillStyle = '#ffd34d'; ctx.fillText(t.s, t.x * cs, y); ctx.globalAlpha = 1; }

    // ombres de nuages et lumière d'après-midi
    ctx.fillStyle = 'rgba(20,40,60,.10)';
    for (let k = 0; k < 3; k++) { const cxk = ((now * 0.4 + k * 12) % (W + 10) - 5) * cs, cyk = (4 + k * 6) * cs; ctx.beginPath(); ctx.ellipse(cxk, cyk, 4 * cs, 2 * cs, 0, 0, 6.28); ctx.fill(); }
    const lg = ctx.createLinearGradient(0, 0, W * cs, H * cs); lg.addColorStop(0, 'rgba(255,230,170,.10)'); lg.addColorStop(1, 'rgba(20,30,60,.16)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W * cs, H * cs);
    if (sim.delugeT > 0) { ctx.fillStyle = `rgba(60,110,200,${0.12 + 0.05 * Math.sin(now * 8)})`; ctx.fillRect(0, 0, W * cs, H * cs); }

    // aides : case survolée, fantôme de la tour, portée
    const ring = (x, y, r, col) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc((x + 0.5) * cs, (y + 0.5) * cs, r * cs, 0, 6.28); ctx.stroke(); ctx.setLineDash([]); };
    if (ui.sel) { const t = sim.towers.find((o) => o.id === ui.sel); if (t) { const r = rangeOf(t.type, t.lvl) || 0.7; ctx.fillStyle = 'rgba(255,226,122,.12)'; ctx.beginPath(); ctx.arc((t.x + 0.5) * cs, (t.y + 0.5) * cs, r * cs, 0, 6.28); ctx.fill(); ring(t.x, t.y, r, '#ffe27a'); } }
    if (ui.lane != null && m.paths[ui.lane]) { const P = m.paths[ui.lane]; ctx.strokeStyle = 'rgba(255,120,90,.8)'; ctx.lineWidth = Math.max(3, s * 2); ctx.setLineDash([8, 8]); ctx.lineDashOffset = -now * 30; ctx.beginPath(); P.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * cs, y * cs) : ctx.moveTo(x * cs, y * cs))); ctx.stroke(); ctx.setLineDash([]); }
    if (ui.hover) {
      const { x, y } = ui.hover;
      const corners = (col) => { ctx.fillStyle = col; const q = Math.max(3, s * 4), e = Math.max(2, s * 1.5); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { ctx.fillRect(x * cs + a * (cs - q), y * cs + b * (cs - e), q, e); ctx.fillRect(x * cs + a * (cs - e), y * cs + b * (cs - q), e, q); } };
      if (ui.tool && TOWERS[ui.tool]) {
        const okc = ui.canBuild ? 'rgba(140,255,170,.95)' : 'rgba(255,100,90,.95)';
        ctx.fillStyle = ui.canBuild ? 'rgba(140,255,170,.22)' : 'rgba(255,100,90,.25)'; ctx.fillRect(x * cs, y * cs, cs, cs);
        ctx.globalAlpha = 0.7; drawTower(ctx, { type: ui.tool, lvl: 1, id: 0, ang: -1.2 }, (x + 0.5) * cs, (y + 0.5) * cs, s, now); ctx.globalAlpha = 1;
        const r = rangeOf(ui.tool, 1); if (r) ring(x, y, r, okc);
        corners(okc);
      } else if (ui.ability) {
        const r = ui.ability === 'feu' ? 1.8 : 2.2;
        ctx.fillStyle = ui.ability === 'feu' ? 'rgba(255,140,40,.25)' : 'rgba(170,230,255,.28)';
        ctx.beginPath(); ctx.arc((x + 0.5) * cs, (y + 0.5) * cs, r * cs, 0, 6.28); ctx.fill(); ring(x, y, r, '#fff');
      } else corners('rgba(255,255,255,.85)');
    }
    for (const c of ui.cursors || []) {
      ctx.strokeStyle = c.color; ctx.lineWidth = 3; ctx.strokeRect(c.x * cs + 1, c.y * cs + 1, cs - 2, cs - 2);
      ctx.font = `800 ${Math.max(11, cs * 0.4)}px Nunito, sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = '#0b1620'; ctx.fillText(c.name, (c.x + 0.5) * cs + 1, (c.y - 0.2) * cs + 1); ctx.fillStyle = c.color; ctx.fillText(c.name, (c.x + 0.5) * cs, (c.y - 0.2) * cs);
    }
    ctx.restore();
    const vg = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, Math.min(innerWidth, innerHeight) * 0.45, innerWidth / 2, innerHeight / 2, Math.max(innerWidth, innerHeight) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, innerWidth, innerHeight);
  }

  // icône d'une tour, d'une créature ou d'un pouvoir pour les boutons (image PNG en data URL)
  function icon(kind) {
    const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    if (TOWERS[kind]) { drawTower(g, { type: kind, lvl: 1, id: 1, ang: -0.6, cd: 1 }, 24, kind === 'barrage' ? 30 : 30, 2.4, 0.3); return c.toDataURL(); }
    if (UNI[kind]) { const f = UNI[kind][0], k = Math.min(40 / f.width, 40 / f.height); g.drawImage(f, 24 - f.width * k / 2, 24 - f.height * k / 2, f.width * k, f.height * k); return c.toDataURL(); }
    const P = { feu: (x, y) => (disc(x, y, 7, 9, 5, 5) ? (disc(x, y, 6, 8, 2.5, 2.5) ? '#fff0a0' : '#ff8a1f') : (y < 6 && Math.abs(x - 7 - (y % 2)) < 3 - y * 0.3 ? '#ffb02e' : null)),
      glace: (x, y) => (x >= 2 && x <= 13 && y >= 3 && y <= 13 ? (x < 5 || y < 5 ? '#ffffff' : (x + y) % 5 === 0 ? '#bfefff' : '#86c0ff') : null),
      reflux: (x, y) => { const r = Math.hypot(x - 8, y - 8); if (r > 3.5 && r < 6.5 && !(x > 8 && y < 8)) return '#b99cf2'; if (y >= 1 && y <= 5 && x >= 8 && x <= 13 && x - 8 <= 5 - Math.abs(y - 3) * 1.4) return '#d8c8ff'; return null; },
      deluge: (x, y) => (disc(x, y, 8, 5, 6, 3.5) ? (y < 4 ? '#c8d4e0' : '#8a9aaa') : y > 9 && (x + y * 2) % 4 === 0 && x > 2 && x < 14 ? '#4fa8e8' : null),
      eco: (x, y) => (disc(x, y, 8, 8, 6, 6) ? (disc(x, y, 8, 8, 4, 4) ? (x === 8 && y > 5 && y < 11 ? '#8a6a10' : '#ffd34d') : '#c9a24a') : null) };
    const img = paint(16, 16, P[kind], '#14102a'); g.drawImage(img, 3, 3, 42, 42); return c.toDataURL();
  }

  function cellAt(px, py) {
    const x = Math.floor((px - L.ox) / L.cs), y = Math.floor((py - L.oy) / L.cs);
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
  }
  const toScreen = (x, y) => ({ x: L.ox + (x + 0.5) * L.cs, y: L.oy + (y + 0.5) * L.cs });

  return { layout, draw, fx, cellAt, toScreen, icon, L, idx };
}
