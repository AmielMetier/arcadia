// Crue — dessin de la vallée en Canvas 2D, vue de dessus, en gros pixels : relief ombré, eau qui scintille et écume
// là où elle court, glace, digues, tours, village, sources, projectiles et petites particules. Rien n'est chargé :
// tout est dessiné dans le code.
import { W, H, N, idx, STATS, TOWERS } from '../engine/sim.js';

const SP = 4; // sous-pixels par case (le relief et l'eau sont lissés à cette résolution)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

// couleurs du relief, du plus bas au plus haut
const RAMP = [[0, [218, 200, 140]], [0.9, [132, 186, 80]], [2.5, [92, 164, 66]], [4.2, [62, 132, 58]], [5.6, [100, 120, 72]], [6.8, [140, 134, 118]], [8, [226, 228, 232]]];
function ramp(h) {
  for (let k = 1; k < RAMP.length; k++) if (h <= RAMP[k][0]) {
    const [h0, c0] = RAMP[k - 1], [h1, c1] = RAMP[k], t = clamp((h - h0) / (h1 - h0), 0, 1);
    return [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)];
  }
  return RAMP[RAMP.length - 1][1];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const terr = document.createElement('canvas'); terr.width = W * SP; terr.height = H * SP;
  const tctx = terr.getContext('2d'), timg = tctx.createImageData(W * SP, H * SP);
  const wat = document.createElement('canvas'); wat.width = W * SP; wat.height = H * SP;
  const wctx = wat.getContext('2d'), wimg = wctx.createImageData(W * SP, H * SP);
  const L = { cs: 16, ox: 0, oy: 0 };
  let terrVer = -1, terrT = 0, parts = [], shake = 0, hitFlash = 0;
  const hb = new Float32Array(N); // hauteur du sol (+ digue) servant au dessin

  function layout(top, bottom) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = innerWidth, ch = innerHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    const cs = Math.max(6, Math.min((cw - 16) / W, (ch - top - bottom - 8) / H));
    L.cs = cs; L.ox = Math.round((cw - cs * W) / 2); L.oy = Math.round(top + (ch - top - bottom - cs * H) / 2); L.dpr = dpr;
    return L;
  }

  // valeur lissée d'un tableau par case en un point (u, v) exprimé en cases
  const bil = (a, u, v) => {
    u = clamp(u - 0.5, 0, W - 1.001); v = clamp(v - 0.5, 0, H - 1.001);
    const x = u | 0, y = v | 0, fx = u - x, fy = v - y, i = y * W + x;
    const x1 = x < W - 1 ? 1 : 0, y1 = y < H - 1 ? W : 0;
    return (a[i] * (1 - fx) + a[i + x1] * fx) * (1 - fy) + (a[i + y1] * (1 - fx) + a[i + y1 + x1] * fx) * fy;
  };

  function paintTerrain(sim) {
    for (let i = 0; i < N; i++) hb[i] = sim.g[i];
    const D = timg.data, g0 = sim.map.g;
    for (let py = 0; py < H * SP; py++) for (let px = 0; px < W * SP; px++) {
      const u = (px + 0.5) / SP, v = (py + 0.5) / SP;
      const h = bil(hb, u, v), hx = bil(hb, u + 0.35, v) - bil(hb, u - 0.35, v), hy = bil(hb, u, v + 0.35) - bil(hb, u, v - 0.35);
      const shade = clamp(1 + (-hx * 0.8 - hy * 1.1) * 0.75, 0.5, 1.45);
      let [r, g, b] = ramp(h);
      // terre à nu là où l'eau a creusé
      const cut = clamp((bil(g0, u, v) - h) * 1.6, 0, 1);
      if (cut > 0) { r = lerp(r, 128, cut); g = lerp(g, 96, cut); b = lerp(b, 64, cut); }
      // courbes de niveau discrètes
      const fr = (h * 2) % 1; const iso = fr < 0.06 ? 0.9 : 1;
      const hsh = Math.imul(px * 374761393 + py * 668265263, 1274126177) >>> 0, dither = ((hsh >>> 24) / 255 - 0.5) * 16;
      const o = (py * W * SP + px) * 4;
      D[o] = clamp(r * shade * iso + dither, 0, 255); D[o + 1] = clamp(g * shade * iso + dither, 0, 255); D[o + 2] = clamp(b * shade * iso + dither, 0, 255); D[o + 3] = 255;
    }
    tctx.putImageData(timg, 0, 0);
  }

  function paintWater(sim, t) {
    const D = wimg.data, { d, ice, fl, fr, fu, fdn } = sim;
    const sp = paintWater.sp || (paintWater.sp = new Float32Array(N));
    for (let i = 0; i < N; i++) sp[i] = Math.min(4, (fl[i] + fr[i] + fu[i] + fdn[i]) / Math.max(d[i], 0.15));
    for (let py = 0; py < H * SP; py++) for (let px = 0; px < W * SP; px++) {
      const u = (px + 0.5) / SP, v = (py + 0.5) / SP, o = (py * W * SP + px) * 4;
      const dep = bil(d, u, v), ic = bil(ice, u, v);
      if (dep < 0.025 && ic < 0.05) { D[o + 3] = 0; continue; }
      let r, g, b, a;
      if (ic >= 0.05) {
        const k = clamp(ic, 0, 1), sp2 = ((px * 3 + py * 5) % 7 === 0) ? 18 : 0;
        r = 200 + sp2; g = 232 + sp2 * 0.5; b = 250; a = 0.55 + 0.4 * k;
      } else {
        const k = clamp(dep / 1.6, 0, 1), sh = Math.sin(t * 2.6 + px * 0.45 + py * 0.3) * Math.sin(t * 1.7 - px * 0.2 + py * 0.55);
        r = lerp(90, 16, k); g = lerp(196, 70, k); b = lerp(226, 150, k);
        const foam = clamp((bil(sp, u, v) - 1.3) * 0.5, 0, 0.75) * (0.6 + 0.4 * sh);
        r = lerp(r, 240, foam); g = lerp(g, 250, foam); b = lerp(b, 255, foam);
        r += sh * 10; g += sh * 12; b += sh * 8;
        a = clamp(0.35 + dep * 1.4, 0.35, 0.92);
        if (dep < 0.08) a *= (dep - 0.025) / 0.055;
      }
      D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = a * 255;
    }
    wctx.putImageData(wimg, 0, 0);
  }

  // ------------------------------------------------------------------ particules (bruitages visuels des événements)
  function fx(e, sim) {
    const P = (x, y, o) => parts.push({ x: x + 0.5, y: y + 0.5, vx: 0, vy: 0, life: 1, max: 1, ...o });
    if (e.k === 'steam') for (let k = 0; k < 7; k++) P(e.x, e.y, { kind: 'puff', vx: (Math.random() - 0.5) * 1.2, vy: -0.6 - Math.random(), life: 1.1, max: 1.1, s: 0.3 + Math.random() * 0.3 });
    else if (e.k === 'boom') { shake = 0.35; for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, sp = 1 + Math.random() * 4; P(e.x, e.y, { kind: k % 3 ? 'puff' : 'ember', vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4, max: 1.4, s: 0.4 + Math.random() * 0.5 }); } }
    else if (e.k === 'frost') for (let k = 0; k < 10 + e.r * 6; k++) { const a = Math.random() * 6.28, rr = Math.random() * e.r; P(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, { kind: 'spark', vy: -0.3, life: 0.8, max: 0.8 }); }
    else if (e.k === 'lost') { shake = 0.25; for (let k = 0; k < 16; k++) { const a = Math.random() * 6.28; P(e.x, e.y, { kind: 'debris', vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, life: 1, max: 1, s: 0.15 + Math.random() * 0.15 }); } }
    else if (e.k === 'build' || e.k === 'up') for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; P(e.x, e.y, { kind: 'dust', vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, life: 0.5, max: 0.5, s: 0.2 }); }
    else if (e.k === 'hit') { hitFlash = Math.min(1, hitFlash + e.v * 0.4); shake = Math.max(shake, Math.min(0.3, e.v * 0.1)); }
  }

  // ------------------------------------------------------------------ tours
  function drawTower(c, t, x, y, cs, now) {
    const S = STATS[t.type][t.lvl - 1];
    c.save(); c.translate(x, y);
    const r = cs * 0.42;
    if (t.type === 'digue') {
      c.fillStyle = '#7d7466'; c.fillRect(-cs / 2, -cs / 2, cs, cs);
      c.fillStyle = '#958b7a';
      const rows = 3; for (let k = 0; k < rows; k++) { const yy = -cs / 2 + k * cs / rows, off = k % 2 ? cs / 4 : 0; for (let j = -1; j < 2; j++) c.fillRect(-cs / 2 + off + j * cs / 2 + 1, yy + 1, cs / 2 - 2, cs / rows - 2); }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-cs / 2, cs / 2 - 2, cs, 2);
    } else {
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(1, r * 0.35, r, r * 0.55, 0, 0, 6.28); c.fill();
      if (t.type === 'pompe') {
        c.fillStyle = '#5b6672'; c.beginPath(); c.arc(0, 0, r, 0, 6.28); c.fill();
        c.fillStyle = '#8e9aa6'; c.beginPath(); c.arc(0, 0, r * 0.75, 0, 6.28); c.fill();
        c.rotate(t.ang || 0); c.fillStyle = '#e8eef3';
        for (let k = 0; k < 3; k++) { c.rotate(2.094); c.beginPath(); c.ellipse(r * 0.35, 0, r * 0.38, r * 0.13, 0, 0, 6.28); c.fill(); }
        c.fillStyle = t.on ? '#4fd1ff' : '#33404d'; c.beginPath(); c.arc(0, 0, r * 0.18, 0, 6.28); c.fill();
      } else if (t.type === 'brasier') {
        c.fillStyle = '#3b2c24'; c.beginPath(); c.arc(0, 0, r, 0, 6.28); c.fill();
        c.fillStyle = '#6b4a32'; c.beginPath(); c.arc(0, 0, r * 0.72, 0, 6.28); c.fill();
        const fl = 0.75 + 0.25 * Math.sin(now * 13 + t.id);
        c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(0, -r * 0.1, r * 0.55 * fl, 0, 6.28); c.fill();
        c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(0, -r * 0.15, r * 0.3 * fl, 0, 6.28); c.fill();
      } else {
        c.fillStyle = '#2a4a66'; c.beginPath(); c.arc(0, 0, r, 0, 6.28); c.fill();
        c.rotate(now * 0.6);
        c.fillStyle = '#9fe6ff'; c.beginPath();
        for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, rr = k % 2 ? r * 0.45 : r * 0.82; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        c.closePath(); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, r * 0.18, 0, 6.28); c.fill();
      }
      if (t.sub > 0.5) { c.globalAlpha = Math.min(1, t.sub / 4); c.fillStyle = '#ff4d4d'; c.fillRect(-r, -r - 5, 2 * r * Math.min(1, t.sub / 4), 3); c.globalAlpha = 1; }
    }
    c.restore();
    // niveau : petites pastilles
    c.fillStyle = '#ffe27a';
    for (let k = 1; k < t.lvl; k++) c.fillRect(x - cs / 2 + 2 + (k - 1) * 4, y + cs / 2 - 4, 3, 3);
    return S;
  }

  // ------------------------------------------------------------------ image
  function draw(sim, ui, dt) {
    const now = performance.now() / 1000;
    const { cs, ox, oy, dpr } = L;
    if (sim.groundVer !== terrVer && now - terrT > 0.35) { terrVer = sim.groundVer; terrT = now; paintTerrain(sim); }
    paintWater(sim, now);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0d1b24'; ctx.fillRect(0, 0, innerWidth, innerHeight);
    shake = Math.max(0, shake - dt); hitFlash = Math.max(0, hitFlash - dt * 1.5);
    const sx = shake ? (Math.random() - 0.5) * shake * 14 : 0, sy = shake ? (Math.random() - 0.5) * shake * 14 : 0;
    ctx.save(); ctx.translate(ox + sx, oy + sy);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(terr, 0, 0, W * cs, H * cs);
    // sources : rochers et bouillons
    for (const i of sim.map.sources) {
      const x = (i % W + 0.5) * cs, y = ((i / W | 0) + 0.5) * cs;
      ctx.fillStyle = '#5d5a55'; ctx.beginPath(); ctx.arc(x, y - cs * 0.3, cs * 0.9, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#2e5e7a'; ctx.beginPath(); ctx.arc(x, y - cs * 0.2, cs * 0.45, Math.PI, 0); ctx.fill();
      if (sim.ph === 'wave') for (let k = 0; k < 3; k++) { ctx.fillStyle = 'rgba(230,248,255,.8)'; ctx.beginPath(); ctx.arc(x + Math.sin(now * 7 + k * 2) * cs * 0.4, y + Math.cos(now * 5 + k) * cs * 0.2, cs * 0.12, 0, 6.28); ctx.fill(); }
    }
    ctx.drawImage(wat, 0, 0, W * cs, H * cs);
    // village
    for (let i = 0; i < N; i++) if (sim.map.base[i]) {
      const x = (i % W) * cs, y = ((i / W) | 0) * cs, k = (i * 2654435761) >>> 28;
      ctx.fillStyle = hitFlash > 0.05 ? `rgb(${lerp(150, 230, hitFlash)},${lerp(130, 60, hitFlash)},90)` : '#9c8a5c'; ctx.fillRect(x, y, cs, cs);
      if (k % 3 !== 0) {
        ctx.fillStyle = ['#e9dcc0', '#f1e6d2', '#d9c7a3'][k % 3]; ctx.fillRect(x + cs * 0.18, y + cs * 0.38, cs * 0.64, cs * 0.5);
        ctx.fillStyle = ['#b5452e', '#8d3a2a', '#c4672e'][k % 3]; ctx.beginPath(); ctx.moveTo(x + cs * 0.08, y + cs * 0.42); ctx.lineTo(x + cs * 0.5, y + cs * 0.08); ctx.lineTo(x + cs * 0.92, y + cs * 0.42); ctx.fill();
        ctx.fillStyle = '#3a2a1c'; ctx.fillRect(x + cs * 0.44, y + cs * 0.62, cs * 0.14, cs * 0.26);
      } else { ctx.fillStyle = '#4f8a3c'; ctx.beginPath(); ctx.arc(x + cs / 2, y + cs / 2, cs * 0.32, 0, 6.28); ctx.fill(); }
    }
    // tours
    for (const t of sim.towers) drawTower(ctx, t, (t.x + 0.5) * cs, (t.y + 0.5) * cs, cs, now);
    // projectiles : une cloche entre la tour et la cible
    for (const p of sim.proj) {
      const f = clamp(p.t / p.tt, 0, 1), x = lerp(p.x, p.tx, f) + 0.5, y = lerp(p.y, p.ty, f) + 0.5 - Math.sin(f * Math.PI) * 1.2;
      ctx.fillStyle = p.kind === 'brasier' ? '#ff9a2a' : '#c8f4ff';
      ctx.beginPath(); ctx.arc(x * cs, y * cs, cs * 0.28, 0, 6.28); ctx.fill();
      ctx.fillStyle = p.kind === 'brasier' ? '#fff0a0' : '#ffffff'; ctx.beginPath(); ctx.arc(x * cs, y * cs, cs * 0.13, 0, 6.28); ctx.fill();
    }
    // particules
    parts = parts.filter((p) => (p.life -= dt) > 0);
    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94;
      const a = p.life / p.max;
      if (p.kind === 'puff') { ctx.fillStyle = `rgba(235,240,245,${a * 0.6})`; ctx.beginPath(); ctx.arc(p.x * cs, p.y * cs, (p.s + (1 - a) * 0.5) * cs, 0, 6.28); ctx.fill(); }
      else if (p.kind === 'ember') { ctx.fillStyle = `rgba(255,${120 + a * 100 | 0},40,${a})`; ctx.fillRect(p.x * cs, p.y * cs, cs * p.s * 0.5, cs * p.s * 0.5); }
      else if (p.kind === 'spark') { ctx.fillStyle = `rgba(220,248,255,${a})`; ctx.fillRect(p.x * cs - 1, p.y * cs - 1, 3, 3); }
      else if (p.kind === 'debris') { ctx.fillStyle = `rgba(110,90,70,${a})`; ctx.fillRect(p.x * cs, p.y * cs, cs * p.s, cs * p.s); }
      else { ctx.fillStyle = `rgba(200,180,140,${a * 0.7})`; ctx.beginPath(); ctx.arc(p.x * cs, p.y * cs, cs * p.s, 0, 6.28); ctx.fill(); }
    }
    // reflux : voile violet qui ondule
    if (sim.refluxT > 0) { ctx.fillStyle = `rgba(150,110,255,${0.1 + 0.05 * Math.sin(now * 6)})`; ctx.fillRect(0, 0, W * cs, H * cs); }

    // aides : case survolée, fantôme de la tour à poser, portée
    const ring = (x, y, r, col) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc((x + 0.5) * cs, (y + 0.5) * cs, r * cs, 0, 6.28); ctx.stroke(); ctx.setLineDash([]); };
    const rangeOf = (type, lvl) => { const S = STATS[type][lvl - 1]; return S.range || S.r || 0; };
    if (ui.sel) { const t = sim.towers.find((o) => o.id === ui.sel); if (t) { ring(t.x, t.y, rangeOf(t.type, t.lvl) || 0.7, '#ffe27a'); } }
    if (ui.hover) {
      const { x, y } = ui.hover;
      if (ui.tool && TOWERS[ui.tool]) {
        const okc = ui.canBuild ? 'rgba(120,255,160,.9)' : 'rgba(255,90,90,.9)';
        ctx.fillStyle = ui.canBuild ? 'rgba(120,255,160,.25)' : 'rgba(255,90,90,.25)'; ctx.fillRect(x * cs, y * cs, cs, cs);
        ctx.globalAlpha = 0.65; drawTower(ctx, { type: ui.tool, lvl: 1, id: 0, ang: now * 3 }, (x + 0.5) * cs, (y + 0.5) * cs, cs, now); ctx.globalAlpha = 1;
        const r = rangeOf(ui.tool, 1); if (r) ring(x, y, r, okc);
      } else if (ui.ability) {
        const r = ui.ability === 'feu' ? 3 : 2.5;
        ctx.fillStyle = ui.ability === 'feu' ? 'rgba(255,140,40,.22)' : 'rgba(170,230,255,.25)';
        ctx.beginPath(); ctx.arc((x + 0.5) * cs, (y + 0.5) * cs, r * cs, 0, 6.28); ctx.fill(); ring(x, y, r, '#fff');
      } else { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.strokeRect(x * cs + 0.5, y * cs + 0.5, cs - 1, cs - 1); }
    }
    // curseurs des coéquipiers
    for (const c of ui.cursors || []) {
      ctx.strokeStyle = c.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc((c.x + 0.5) * cs, (c.y + 0.5) * cs, cs * 0.6, 0, 6.28); ctx.stroke();
      ctx.font = `700 ${Math.max(10, cs * 0.6)}px Nunito, sans-serif`; ctx.fillStyle = c.color; ctx.textAlign = 'center';
      ctx.fillText(c.name, (c.x + 0.5) * cs, (c.y - 0.4) * cs);
    }
    ctx.restore();
  }

  function cellAt(px, py) {
    const x = Math.floor((px - L.ox) / L.cs), y = Math.floor((py - L.oy) / L.cs);
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
  }
  const toScreen = (x, y) => ({ x: L.ox + (x + 0.5) * L.cs, y: L.oy + (y + 0.5) * L.cs });

  return { layout, draw, fx, cellAt, toScreen, L, idx };
}
