// Crue — dessin de la vallée (Canvas 2D), vue de dessus légèrement penchée. Les vallées, tours, créatures, arbres et
// maisons sont modelés et éclairés dans Blender (tools/crue/), puis posés ici image par image, avec leur ombre.
// L'eau qui file, les tirs, les flammes et les éclats sont dessinés à chaque image. Une case fait L.cs pixels d'écran.
import { W, H, N, STATS, TOWERS, ENEMIES, rangeOf } from '../engine/sim.js';
import { PLANCHES, CARTES, MX, MY, CASE } from './planches.js';

const PX = 16;                // unité des petits détails : un seizième de case
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const UCOL = { goutte: '#4fb8f8', anguille: '#3fca90', crabe: '#ff6a4a', meduse: '#ff9ae0', golem: '#9a7a54', kraken: '#a86af0' };
const UH = { goutte: 0.75, anguille: 0.55, crabe: 0.75, meduse: 1.0, golem: 1.15, kraken: 1.7 };   // hauteur de la barre de vie, en cases
// arbres, rochers et fleurs de chaque décor
const FLORE = {
  pre:    { arbres: ['rond0', 'rond1', 'pin0'], hauts: ['pin0', 'pin1'], rocs: ['roc0', 'roc1'], bas: ['buisson'], sol: ['fleur0', 'fleur1', 'fleur2', 'fleur3'] },
  marais: { arbres: ['saule', 'saule', 'pin0'], hauts: ['pin1', 'saule'], rocs: ['roc1', 'roc0'], bas: ['roseaux', 'buisson'], sol: ['roseaux', 'fleur3'] },
  roche:  { arbres: ['automne', 'pin0', 'rond1'], hauts: ['pin0', 'pin1'], rocs: ['rocr0', 'rocr1'], bas: ['buissonr'], sol: ['buissonr', 'fleur0'] },
  neige:  { arbres: ['pinn0', 'pinn1'], hauts: ['pinn1', 'pinn0'], rocs: ['rocn0', 'rocn1'], bas: ['rocn1'], sol: [] },
};
const AMB = {
  pre: ['rgba(255,226,160,.10)', 'rgba(20,34,70,.14)'], marais: ['rgba(200,240,190,.10)', 'rgba(12,40,50,.20)'],
  roche: ['rgba(255,200,130,.13)', 'rgba(60,20,40,.14)'], neige: ['rgba(255,240,220,.08)', 'rgba(30,60,120,.12)'],
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const L = { cs: 16, ox: 0, oy: 0, dpr: 1 };
  let terrMap = null, parts = [], zaps = [], texts = [], pops = new Map(), shake = 0, hitFlash = 0, decor = [], seen = new Map();

  // ---------------------------------------------------------------- images
  const IMG = {}, terrains = new Map();
  let glace = null;                               // les mêmes créatures, prises dans la glace
  const charger = (f) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.error('Crue : image absente', f); ok(null); }; i.src = new URL('../img/' + f, import.meta.url).href; });
  const ready = Promise.all(Object.keys(PLANCHES).map(async (k) => { IMG[k] = await charger(PLANCHES[k].f); })).then(() => {
    const i = IMG.creatures; if (!i) return;
    glace = document.createElement('canvas'); glace.width = i.width; glace.height = i.height; const g = glace.getContext('2d');
    g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(170,228,255,.62)'; g.fillRect(0, 0, i.width, i.height);
  });
  function terrain(m) {
    let t = terrains.get(m.level);
    if (!t) { t = { img: null, a: 0 }; terrains.set(m.level, t); charger(CARTES[m.level]).then((i) => (t.img = i)); if (terrains.size > 3) terrains.delete(terrains.keys().next().value); }
    return t;
  }
  // pose l'image « nom » d'une planche, son point au sol en (x, y) ; k : grossissement
  function pose(c, sheet, nom, x, y, cs, k = 1, src = IMG[sheet]) {
    const r = PLANCHES[sheet].i[nom]; if (!r || !src) return;
    const s = cs / CASE * k; c.drawImage(src, r[0], r[1], r[2], r[3], x - r[4] * s, y - r[5] * s, r[2] * s, r[3] * s);
  }
  // halos doux, préparés une fois par couleur
  const halos = new Map();
  function halo(c, x, y, r, col, a = 1) {
    let h = halos.get(col);
    if (!h) { h = document.createElement('canvas'); h.width = h.height = 64; const g = h.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(0.35, `rgba(${col},.55)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); halos.set(col, h); }
    c.globalAlpha = clamp(a, 0, 1); c.drawImage(h, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
  }

  function layout(top, bottom) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = innerWidth, ch = innerHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    const cs = Math.max(8, Math.min((cw - 16) / W, (ch - top - bottom - 8) / H));
    L.cs = cs; L.ox = Math.round((cw - cs * W) / 2); L.oy = Math.round(top + (ch - top - bottom - cs * H) / 2); L.dpr = dpr;
    return L;
  }

  function buildDecor(m) {
    decor = []; const F = FLORE[m.theme] || FLORE.pre, pick = (a, r) => a[Math.floor(r * a.length) % a.length];
    for (let i = 0; i < N; i++) {
      if (m.base[i] || m.path[i] || m.near[i] < 1.5) continue;
      const x = i % W, y = (i / W) | 0, r = hash(x * 3 + 11, y * 7 + 5 + m.level * 31), q = hash(x * 13 + 3, y * 5 + m.level), h = m.g[i];
      const ox = (hash(x, y * 3) - 0.5) * 0.4, oy = (hash(x * 5, y) - 0.5) * 0.3;
      let s = null, flat = false;
      if (h > 5.4) s = r < 0.13 ? pick(F.rocs, q) : r < 0.23 ? pick(F.hauts, q) : null;
      else if (r < 0.15) s = pick(h > 3.8 ? F.hauts : F.arbres, q);
      else if (r < 0.19) s = pick(F.bas, q);
      else if (r < 0.225) s = pick(F.rocs, q);
      else if (r < 0.30 && F.sol.length) { s = pick(F.sol, q); flat = true; }
      if (s) decor.push({ i, x: x + 0.5 + ox, y: y + 0.62 + oy, s, k: 0.88 + hash(x * 7, y * 11) * 0.26, flat });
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
    else if (e.k === 'build' || e.k === 'up') { pops.set(e.x + ',' + e.y, 0.3); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28; P(c(e.x), c(e.y) + 0.3, { kind: 'dust', vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 0.8, life: 0.5, max: 0.5, s: 2 }); } }
    else if (e.k === 'hit') { hitFlash = Math.min(1, hitFlash + e.v * 0.15); shake = Math.max(shake, Math.min(0.3, e.v * 0.05)); }
  }

  // ---------------------------------------------------------------- tours
  const TOURNE = { pompe: 1, harpon: 1, mortier: 1 };
  const barre = (c, x, y, w, h, f, col) => { c.fillStyle = 'rgba(12,10,16,.78)'; c.beginPath(); c.roundRect(x - w / 2 - 1, y - 1, w + 2, h + 2, h); c.fill(); if (f <= 0) return; c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y, Math.max(h, w * clamp(f, 0, 1)), h, h / 2); c.fill(); };
  // (x, y) : centre de la case ; cs : taille d'une case à l'écran ; lit : le lit file d'ouest en est (barrage)
  function drawTower(c, t, x, y, cs, now, lit) {
    const lv = t.lvl - 1, pop = pops.get(t.x + ',' + t.y) || 0, k = 1 + Math.sin(pop / 0.3 * Math.PI) * 0.18;
    if (t.type === 'barrage') {
      pose(c, 'tours', `barrage${lv}_${lit ? 1 : 0}`, x, y, cs, k);
      if (t.max && t.hp < t.max) barre(c, x, y - cs * 0.85, cs * 0.8, Math.max(3, cs * 0.09), t.hp / t.max, '#ffb02e');
      return;
    }
    const a = t.ang || 0, n = TOURNE[t.type] ? ((Math.round(a / TAU * 16) % 16) + 16) % 16 : 0, base = y + cs * 0.12;
    const cd = STATS[t.type][lv].cd, rec = t.cd > cd - 0.12 ? (t.cd - cd + 0.12) / 0.12 * 0.06 * cs : 0;
    pose(c, 'tours', `${t.type}${lv}_${n}`, x - Math.cos(a) * rec * (TOURNE[t.type] || 0), base - Math.sin(a) * rec * 0.6 * (TOURNE[t.type] || 0), cs, k);
    if (t.type === 'brasier') {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7 + lv * 2; i++) { const f = (now * 1.5 + i * 0.37 + t.id * 0.21) % 1, w = Math.sin(now * 5 + i * 2.4) * 0.05; halo(c, x + ((i % 3 - 1) * 0.1 * (1 - f) + w) * cs, base - (0.66 + f * (0.42 + lv * 0.08)) * cs, (0.19 - f * 0.13) * cs, f < 0.35 ? '255,190,70' : '255,96,24', 0.85 * (1 - f)); }
      halo(c, x, base - 0.7 * cs, cs * 0.75, '255,130,40', 0.2 + 0.05 * Math.sin(now * 13 + t.id)); c.globalCompositeOperation = 'source-over';
    } else if (t.type === 'givre') { for (let i = 0; i < 4; i++) { const f = (now * 0.35 + i * 0.27 + t.id * 0.13) % 1, q = i * 1.9 + now * 0.6; halo(c, x + Math.cos(q) * 0.34 * cs, base - (0.2 + f * 0.7) * cs, cs * 0.05, '235,250,255', Math.sin(f * Math.PI)); } }
    else if (t.type === 'eclair') {
      c.globalCompositeOperation = 'lighter'; halo(c, x, base - 0.78 * cs, cs * (0.42 + 0.05 * Math.sin(now * 17 + t.id)), '130,200,255', 0.4); c.globalCompositeOperation = 'source-over';
      if (((now * 9 + t.id * 3) | 0) % 4 === 0) { const q = ((now * 9) | 0) * 2.4; c.strokeStyle = '#eaf7ff'; c.lineWidth = Math.max(1, cs * 0.03); c.beginPath(); c.moveTo(x, base - 0.78 * cs); c.lineTo(x + Math.cos(q) * 0.16 * cs, base - (0.8 + Math.sin(q) * 0.1) * cs); c.lineTo(x + Math.cos(q + 0.3) * 0.32 * cs, base - (0.76 + Math.sin(q) * 0.24) * cs); c.stroke(); }
    }
  }

  function drawUnit(c, u, v, x, y, cs, now) {
    const e = ENEMIES[u.type], big = u.type === 'kraken', fig = u.frozen > 0, pas = fig ? 0 : ((now * (big ? 5 : u.type === 'golem' ? 6 : 9) + u.id * 1.7) | 0) % 6;
    const lift = e.air ? (0.1 + Math.sin(now * 3 + u.id) * 0.06) * cs : 0, hy = y - lift - UH[u.type] * cs;
    if (!e.air && !fig) { const f = (now * 1.3 + u.id * 0.3) % 1; c.strokeStyle = `rgba(255,255,255,${0.4 * (1 - f)})`; c.lineWidth = Math.max(1, cs * 0.04); c.beginPath(); c.ellipse(x, y + cs * 0.06, (big ? 0.7 : 0.26) * (0.7 + f * 0.7) * cs, (big ? 0.5 : 0.18) * (0.7 + f * 0.7) * cs, 0, 0, TAU); c.stroke(); }
    pose(c, 'creatures', `${u.type}_${v.dir}_${pas}`, x, y - lift, cs, 1.18, fig && glace ? glace : IMG.creatures);
    if (!fig && u.slowT > 0) for (let k = 0; k < 4; k++) { const f = (now * 0.9 + k * 0.25) % 1; halo(c, x + Math.sin(now * 2 + k * 1.7) * 0.3 * cs, y - lift - f * UH[u.type] * cs, cs * 0.07, '210,244,255', 0.9 * (1 - f)); }
    if (u.burnT > 0) { c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 4; k++) { const f = (now * 2.2 + k * 0.25) % 1; halo(c, x + Math.sin(k * 2.1 + now * 3) * 0.16 * cs, y - lift - (0.2 + f * 0.6) * cs, cs * 0.17 * (1 - f * 0.6), f < 0.4 ? '255,190,70' : '255,96,24', 1 - f); } c.globalCompositeOperation = 'source-over'; }
    if (u.hp < u.max) { const f = u.hp / u.max; barre(c, x, hy, cs * (big ? 1.7 : u.type === 'golem' ? 0.95 : 0.66), Math.max(3, cs * (big ? 0.12 : 0.085)), f, f > 0.5 ? '#5fe08a' : f > 0.25 ? '#ffd34d' : '#ff5a4a'); }
  }

  // ---------------------------------------------------------------- image
  function draw(sim, ui, dt) {
    const now = performance.now() / 1000;
    const { cs, ox, oy, dpr } = L, s = cs / PX, m = sim.map;
    if (terrMap !== m) { terrMap = m; buildDecor(m); seen.clear(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#0c1613'; ctx.fillRect(0, 0, innerWidth, innerHeight);
    shake = Math.max(0, shake - dt); hitFlash = Math.max(0, hitFlash - dt * 1.5); for (const [k, t] of pops) t > dt ? pops.set(k, t - dt) : pops.delete(k);
    const sx = shake ? Math.round((Math.random() - 0.5) * shake * 14) : 0, sy = shake ? Math.round((Math.random() - 0.5) * shake * 14) : 0;
    ctx.save(); ctx.translate(ox + sx, oy + sy);
    const T = terrain(m);
    if (T.img) {
      T.a = Math.min(1, T.a + dt * 3); ctx.globalAlpha = T.a; ctx.drawImage(T.img, -MX * cs, -MY * cs, (W + 2 * MX) * cs, (H + 2 * MY) * cs); ctx.globalAlpha = 1;
      // hors du terrain de jeu : dans l'ombre, en bord fondu
      ctx.fillStyle = 'rgba(8,18,16,.052)';
      for (let k = 0; k < 8; k++) { const e = k * 0.14 * cs; ctx.beginPath(); ctx.rect(-MX * cs, -MY * cs, (W + 2 * MX) * cs, (H + 2 * MY) * cs); ctx.roundRect(-e, -e, W * cs + 2 * e, H * cs + 2 * e, cs * 0.3 + e); ctx.fill('evenodd'); }
    }
    // l'eau file dans le lit : traits de lumière et écume à la source
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, cs * 0.045);
    m.paths.forEach((P, pi) => {
      const at = (k) => { k = clamp(k, 0, P.len); let q = 1; while (q < P.acc.length - 1 && P.acc[q] < k) q++; const a = P.pts[q - 1], b = P.pts[q], f = (k - P.acc[q - 1]) / Math.max(1e-6, P.acc[q] - P.acc[q - 1]), n = Math.max(1e-6, P.acc[q] - P.acc[q - 1]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / n, (b[1] - a[1]) / n]; };
      for (let n = 0, k = ((now * 1.1) % 0.62); k < P.len - 1.6; k += 0.62, n++) {   // des reflets sinueux, plus vifs par endroits
        const id = Math.round((k - now * 1.1) / 0.62), o = (hash(id, pi * 7 + 1) - 0.5) * 0.52, l = 0.14 + hash(id, 3) * 0.24, a = at(k), b = at(k + l);
        if (a[2] !== b[2]) continue;
        if (hash(id, 9) < 0.35) continue;
        const w = o + Math.sin(k * 2 + id) * 0.03, w2 = w + (hash(id, 11) - 0.5) * 0.1, wm = (w + w2) / 2 + (hash(id, 13) - 0.5) * 0.14, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, f = Math.sin(((now * 0.7 + hash(id, 17)) % 1) * Math.PI);
        ctx.strokeStyle = `rgba(225,246,255,${(0.1 + hash(id, 19) * 0.32) * f})`; ctx.beginPath(); ctx.moveTo((a[0] - a[3] * w) * cs, (a[1] + a[2] * w) * cs); ctx.quadraticCurveTo((mx - a[3] * wm) * cs, (my + a[2] * wm) * cs, (b[0] - b[3] * w2) * cs, (b[1] + b[2] * w2) * cs); ctx.stroke();
      }
      const s0 = at(0); for (let k = 0; k < 7; k++) { const f = (now * 0.8 + k / 7) % 1, o = (hash(k, pi + 2) - 0.5) * 0.7; halo(ctx, (s0[0] + s0[2] * (f * 1.3 - 0.5) - s0[3] * o) * cs, (s0[1] + s0[3] * (f * 1.3 - 0.5) + s0[2] * o) * cs, cs * (0.12 + f * 0.16), '255,255,255', 0.5 * (1 - f)); }
    });
    // position affichée des créatures : rattrape en douceur l'état reçu
    const alive = new Set();
    for (const u of sim.units) {
      alive.add(u.id);
      let v = seen.get(u.id);
      if (!v) { v = { x: u.x, y: u.y, dir: 1 }; seen.set(u.id, v); }
      const k = Math.min(1, dt * 14), nx = lerp(v.x, u.x, k);
      const ny = lerp(v.y, u.y, k), ax = nx - v.x, ay = ny - v.y;
      if (Math.abs(ax) + Math.abs(ay) > 0.002 && Math.abs(Math.abs(ax) - Math.abs(ay)) > 0.001) v.dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 0 : 2) : ay > 0 ? 1 : 3;   // 0 est, 1 sud, 2 ouest, 3 nord
      v.x = nx; v.y = ny;
    }
    for (const id of seen.keys()) if (!alive.has(id)) seen.delete(id);

    const items = [];
    for (const o of decor) if (!sim.tw[o.i]) items.push([o.flat ? -1 : o.y, 0, o]);
    for (const t of sim.towers) items.push([t.y + 0.62, 1, t]);
    for (let i = 0; i < N; i++) if (m.base[i]) { const x = i % W, y = (i / W) | 0; items.push([y + 0.9, 2, { x, y, k: hash(x, y * 13) }]); }
    for (const u of sim.units) { const v = seen.get(u.id); items.push([v.y + (ENEMIES[u.type].air ? 0.6 : 0.3), 3, { u, v }]); }
    items.sort((a, b) => a[0] - b[0]);
    for (const [, kind, o] of items) {
      if (kind === 0) pose(ctx, 'decor', o.s, o.x * cs, o.y * cs, cs, o.k);
      else if (kind === 1) { const i = o.y * W + o.x; drawTower(ctx, o, (o.x + 0.5) * cs, (o.y + 0.5) * cs, cs, now, o.type === 'barrage' && ((o.x > 0 && m.path[i - 1]) || (o.x < W - 1 && m.path[i + 1])) && !((o.y > 0 && m.path[i - W]) && (o.y < H - 1 && m.path[i + W]))); }
      else if (kind === 2) {
        const mid = o.x === m.bx && o.y === m.by; if (!mid && o.y > m.by && o.x === m.bx) { pose(ctx, 'decor', 'puits', (o.x + 0.5) * cs, (o.y + 0.6) * cs, cs, 0.8); continue; }
        pose(ctx, 'decor', mid ? 'eglise' : 'maison' + ((o.k * 97 | 0) % 4), (o.x + 0.5 + (o.x - m.bx) * 0.14) * cs, (o.y + (mid ? 0.6 : 0.62) + (o.y - m.by) * 0.16) * cs, cs, mid ? 1.05 : 0.8);
        const f = (now * 0.25 + o.k) % 1; if (!mid && o.k > 0.35) for (let q = 0; q < 3; q++) { const g = (f + q / 3) % 1; halo(ctx, (o.x + 0.7 + g * 0.22) * cs, (o.y - 0.02 - g * 0.6) * cs, cs * (0.06 + g * 0.13), '240,240,245', 0.35 * (1 - g)); }
      } else { const { u, v } = o; drawUnit(ctx, u, v, v.x * cs, v.y * cs, cs, now); }
    }
    if (hitFlash > 0.03) halo(ctx, (m.bx + 0.5) * cs, (m.by + 0.3) * cs, cs * 3, '255,50,30', hitFlash * 0.6);

    // projectiles
    for (const p of sim.proj) {
      const f = clamp(p.t / p.tt, 0, 1), arc = p.kind === 'mortier' ? 2.2 : p.kind === 'brasier' ? 0.8 : p.kind === 'givre' ? 0.5 : 0;
      const at = (g) => [lerp(p.sx, p.tx, g), lerp(p.sy, p.ty, g) - Math.sin(g * Math.PI) * arc];
      const [x, y] = at(f), [x0, y0] = at(Math.max(0, f - 0.12)), an = Math.atan2(y - y0, x - x0);
      if (p.kind === 'harpon') { ctx.save(); ctx.translate(x * cs, (y - 0.3) * cs); ctx.rotate(an); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-cs * 1.1, -cs * 0.02, cs, cs * 0.04); ctx.fillStyle = '#b58a56'; ctx.fillRect(-cs * 0.38, -cs * 0.025, cs * 0.5, cs * 0.05); ctx.fillStyle = '#f2f6fa'; ctx.beginPath(); ctx.moveTo(cs * 0.3, 0); ctx.lineTo(cs * 0.08, -cs * 0.09); ctx.lineTo(cs * 0.08, cs * 0.09); ctx.fill(); ctx.restore(); continue; }
      if (p.kind === 'mortier') { const g = [lerp(p.sx, p.tx, f), lerp(p.sy, p.ty, f)]; ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(g[0] * cs, g[1] * cs, cs * 0.16, cs * 0.1, 0, 0, TAU); ctx.fill(); for (let k = 5; k > 0; k--) { const [tx, ty] = at(Math.max(0, f - k * 0.045)); halo(ctx, tx * cs, ty * cs, cs * (0.1 + k * 0.03), '210,205,200', 0.4 - k * 0.06); } const q = ctx.createRadialGradient((x - 0.06) * cs, (y - 0.07) * cs, 0, x * cs, y * cs, cs * 0.19); q.addColorStop(0, '#8a94a4'); q.addColorStop(1, '#15181e'); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x * cs, y * cs, cs * 0.17, 0, TAU); ctx.fill(); continue; }
      const C = { brasier: ['255,230,140', '255,110,30', 0.2], givre: ['255,255,255', '110,190,255', 0.17], pompe: ['255,255,255', '90,200,255', 0.13] }[p.kind] || ['255,255,255', '255,255,255', 0.12], dy = p.kind === 'pompe' ? 0.35 * (1 - f) : 0;
      if (p.kind === 'brasier') ctx.globalCompositeOperation = 'lighter';
      for (let k = 6; k >= 0; k--) { const [tx, ty] = at(Math.max(0, f - k * 0.045)); halo(ctx, tx * cs, (ty - dy) * cs, cs * C[2] * (1.7 - k * 0.16), C[1], 0.8 - k * 0.1); }
      halo(ctx, x * cs, (y - dy) * cs, cs * C[2], C[0], 1); halo(ctx, x * cs, (y - dy) * cs, cs * C[2] * 0.6, C[0], 1); ctx.globalCompositeOperation = 'source-over';
    }
    // éclairs
    zaps = zaps.filter((z) => (z.t -= dt) > 0);
    for (const z of zaps) {
      ctx.lineJoin = 'round'; ctx.beginPath();
      z.pts.forEach(([x, y], k) => {
        if (!k) { ctx.moveTo(x * cs, (y - 0.7) * cs); return; }
        const [ax, ay] = z.pts[k - 1], h0 = k === 1 ? 0.7 : 0.3;
        for (let q = 1; q <= 5; q++) { const f = q / 5, j = q < 5 ? 0.26 : 0; ctx.lineTo((lerp(ax, x, f) + (Math.random() - 0.5) * j) * cs, (lerp(ay - h0, y - 0.3, f) + (Math.random() - 0.5) * j) * cs); }
      });
      ctx.strokeStyle = 'rgba(110,180,255,.35)'; ctx.lineWidth = cs * 0.24; ctx.stroke(); ctx.strokeStyle = 'rgba(160,215,255,.8)'; ctx.lineWidth = cs * 0.1; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, cs * 0.04); ctx.stroke();
      for (const [x, y] of z.pts.slice(1)) halo(ctx, x * cs, (y - 0.3) * cs, cs * 0.45, '160,215,255', 0.8);
    }
    // particules
    parts = parts.filter((p) => (p.life -= dt) > 0);
    for (const p of parts) {
      const a = p.life / p.max;
      if (p.kind === 'ring') { ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = Math.max(2, s * 1.5); ctx.beginPath(); ctx.arc(p.x * cs, p.y * cs, p.r * cs * (1.2 - a * 0.6), 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; if (p.kind === 'drop') p.vy += 6 * dt;
      const z = (p.s || 1) * s * 0.75, x = p.x * cs, y = p.y * cs;
      if (p.kind === 'drop' || p.kind === 'debris') { ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = p.kind === 'drop' ? p.col : '#8a6a48'; ctx.beginPath(); ctx.arc(x, y, z, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(x - z * 0.3, y - z * 0.35, z * 0.3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      else if (p.kind === 'ember') { ctx.globalCompositeOperation = 'lighter'; halo(ctx, x, y, z * 3 * (0.5 + a * 0.5), a > 0.6 ? '255,200,90' : '255,96,24', a); ctx.globalCompositeOperation = 'source-over'; }
      else if (p.kind === 'spark') halo(ctx, x, y, s * 2.4, '225,248,255', a);
      else halo(ctx, x, y, z * (3.2 - a * 1.2), p.kind === 'puff' ? '200,200,205' : '214,196,156', a * 0.6);
    }
    texts = texts.filter((t) => (t.t -= dt) > 0);
    ctx.font = `800 ${Math.max(11, cs * 0.34)}px Nunito, sans-serif`; ctx.textAlign = 'center';
    for (const t of texts) { const y = (t.y - (0.9 - t.t) * 0.8) * cs; ctx.globalAlpha = Math.min(1, t.t * 3); ctx.fillStyle = '#3a2a00'; ctx.fillText(t.s, t.x * cs + 1, y + 1); ctx.fillStyle = '#ffd34d'; ctx.fillText(t.s, t.x * cs, y); ctx.globalAlpha = 1; }

    // ombres de nuages et lumière du lieu
    for (let k = 0; k < 3; k++) halo(ctx, ((now * 0.35 + k * 14) % (W + 16) - 8) * cs, (4 + k * 6) * cs, 5.5 * cs, '10,24,40', 0.2);
    const amb = AMB[m.theme] || AMB.pre, lg = ctx.createLinearGradient(0, 0, W * cs, H * cs); lg.addColorStop(0, amb[0]); lg.addColorStop(1, amb[1]); ctx.fillStyle = lg; ctx.fillRect(-MX * cs, -MY * cs, (W + 2 * MX) * cs, (H + 2 * MY) * cs);
    if (m.theme === 'neige') { ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 90; k++) { const q = hash(k, 5), x = ((hash(k, 1) * (W + 8) + now * (0.3 + q * 0.5) + Math.sin(now + k) * 0.3) % (W + 8) - 4) * cs, y = ((hash(k, 2) * (H + 6) + now * (0.6 + q)) % (H + 6) - 3) * cs; ctx.beginPath(); ctx.arc(x, y, (0.6 + q * 1.4) * s, 0, TAU); ctx.fill(); } }
    if (m.theme === 'marais') for (let k = 0; k < 16; k++) { const f = 0.5 + 0.5 * Math.sin(now * (0.8 + hash(k, 4)) + k * 2); halo(ctx, (hash(k, 1) * W + Math.sin(now * 0.3 + k) * 1.2) * cs, (hash(k, 2) * H + Math.cos(now * 0.24 + k * 2) * 0.8) * cs, 3 * s, '220,255,130', f * 0.8); }
    if (sim.delugeT > 0) { ctx.fillStyle = `rgba(60,110,200,${0.12 + 0.05 * Math.sin(now * 8)})`; ctx.fillRect(-MX * cs, -MY * cs, (W + 2 * MX) * cs, (H + 2 * MY) * cs); }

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
        ctx.globalAlpha = 0.7; drawTower(ctx, { type: ui.tool, lvl: 1, id: 0, ang: -1.2 }, (x + 0.5) * cs, (y + 0.5) * cs, cs, now, ((x > 0 && m.path[y * W + x - 1]) || (x < W - 1 && m.path[y * W + x + 1])) && !(y > 0 && y < H - 1 && m.path[(y - 1) * W + x] && m.path[(y + 1) * W + x])); ctx.globalAlpha = 1;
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
    const n = 112, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const [sheet, nom] = TOWERS[kind] ? ['tours', `${kind}0_${kind === 'pompe' || kind === 'harpon' || kind === 'mortier' ? 3 : 0}`] : ENEMIES[kind] ? ['creatures', `${kind}_1_0`] : ['decor', 'i_' + kind], r = PLANCHES[sheet].i[nom];
    if (r && IMG[sheet]) {   // cadré sur la figurine, sans la longueur de son ombre
      const [l, haut, bas] = kind === 'kraken' ? [1.3, 1.75, 1.1] : kind === 'barrage' ? [0.66, 0.75, 0.45] : TOWERS[kind] ? [0.56, 1.02, 0.44] : sheet === 'decor' ? [0.55, 0.95, 0.15] : [0.62, 0.95, 0.42];
      const k = n / Math.max(2 * l, haut + bas) / CASE; g.drawImage(IMG[sheet], r[0], r[1], r[2], r[3], n / 2 - r[4] * k, n / 2 + (haut - bas) / 2 * CASE * k - r[5] * k, r[2] * k, r[3] * k);
    }
    return c.toDataURL();
  }

  function cellAt(px, py) {
    const x = Math.floor((px - L.ox) / L.cs), y = Math.floor((py - L.oy) / L.cs);
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
  }
  const toScreen = (x, y) => ({ x: L.ox + (x + 0.5) * L.cs, y: L.oy + (y + 0.5) * L.cs });

  return { ready, layout, draw, fx, cellAt, toScreen, icon, L };
}
