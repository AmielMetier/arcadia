// tools/survie/archipel.mjs — fabrique l'archipel d'Arcadia Survival : relief, érosion par la pluie, lacs, biomes.
// node tools/survie/archipel.mjs [carte.ppm]  ->  survival/data/archipel.bin.gz (1024 × 1024, une case = 3 m)
import { writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
import { mulberry, fbm, ridge, noise2, clamp, smooth, lerp } from '../../survival/engine/rng.js';
import { NB as N, PASB as PAS, BIOMES as B, ILES, LACS } from '../../survival/engine/archipel.js';
const H = new Float32Array(N * N), I = new Uint8Array(N * N), D = new Float32Array(N * N), M = (N - 1) / 2 * PAS, t0 = Date.now();
const terr = (h, p, k) => { const q = h / p, f = Math.floor(q), r = q - f; return (f + lerp(r, smooth(.35, .8, r), k)) * p; };
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * PAS - M, z = j * PAS - M, k = j * N + i, wx = x + fbm(x / 300, z / 300, 2, 5) * 150 + fbm(x / 95, z / 95, 4, 6) * 46, wz = z + fbm(x / 300, z / 300, 2, 55) * 150 + fbm(x / 95, z / 95, 4, 56) * 46;
  let h = -46 + fbm(x / 420, z / 420, 4, 9) * 14, best = 9, id = 0;
  for (let n = 0; n < ILES.length; n++) {
    const L = ILES[n], d = Math.hypot((wx - L.x) / (L.ex || 1), (wz - L.z)) / L.r; if (d < best) { best = d; id = n; } if (d > 1.75) continue;
    const s = 1 - d, cote = s > 0 ? 0 : 1; let e = s > 0 ? Math.min(1.2, s * L.r * .085) + smooth(0, .1, s) * 3.2 : lerp(0, -50, smooth(0, .75, -s)) - Math.min(4, -s * L.r * .06); const u = smooth(.05, .5, s), m = smooth(.28, .8, s);
    if (s > 0) {
      if (L.t === 'jungle') { const mx = (x + 330) / 250, mz = (z + 130) / 210, mo = Math.exp(-(mx * mx + mz * mz)); e += u * (9 + 15 * fbm(x / 150, z / 150, 5, 21)) + mo * (190 * ridge(x / 250, z / 250, 6, 31) + 30) * smooth(.06, .3, s); const fa = smooth(.02, .09, noise2(x / 190, z / 190, 77)) * u; e += fa * 13 * (1 - mo); }
      if (L.t === 'volcan') { const r = Math.hypot(x - L.x - 10, z - L.z + 10); e += 255 * Math.pow(clamp(1 - r / (L.r * .92)), 1.45) * (1 + .22 * (ridge(x / 90, z / 90, 5, 41) - .5)); if (r < 62) e = Math.min(e, 168 + r * .9 + noise2(x / 9, z / 9, 3) * 2); e += u * 6 * ridge(x / 70, z / 70, 4, 43); }
      if (L.t === 'neige') e += m * 205 * ridge(x / 230, z / 230, 7, 51) * (.55 + .45 * m) + u * (10 + 12 * fbm(x / 110, z / 110, 5, 52));
      if (L.t === 'savane') { const a = fbm(x / 130, z / 130, 5, 61) * .5 + .5; e += u * (5 + 9 * a); e += terr(smooth(.52, .78, a) * 62 * smooth(.14, .34, s), 15, .92); }
      if (L.t === 'marais') e = Math.min(.5, s * L.r * .07) + smooth(.03, .16, s) * 2.7 * (fbm(x / 52, z / 52, 4, 71) * 1.7 + .02) - smooth(.12, .02, Math.abs(noise2(x / 120, z / 120, 73))) * 1.8 * smooth(.05, .2, s) + smooth(.1, .0, s) * 1.2 + m * 5 * smooth(.25, .6, fbm(x / 120, z / 120, 3, 72));
      if (L.t === 'sequoia') e += u * (16 + 30 * (fbm(x / 170, z / 170, 5, 81) * .5 + .5)) + m * 48 * ridge(x / 240, z / 240, 5, 82);
      if (L.t === 'ilot') e += smooth(.1, .7, s) * (L.r * .13) * (1 + .6 * fbm(x / 40, z / 40, 4, 91));
      if (L.t === 'atoll') e = s < .42 ? Math.min(1, s * L.r * .085) + 3.6 * Math.sin(clamp(s / .42) * Math.PI) : -7 * smooth(.42, .6, s) + fbm(x / 20, z / 20, 3, 93) * 1.5;
    }
    h = s > 0 ? Math.max(h, e) : Math.max(h, e + fbm(x / 60, z / 60, 4, 95) * 3 * smooth(0, .2, -s));
  }
  H[k] = h; I[k] = id; D[k] = 1 - best;
}
console.log('relief', Date.now() - t0, 'ms');
// érosion : des gouttes ruissellent, creusent les pentes et déposent plus bas
{ const R = mulberry(77), G = 260000, br = []; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.hypot(a, b); if (d < 3) br.push([a, b, 3 - d]); } const s = br.reduce((t, q) => t + q[2], 0); br.forEach((q) => { q[2] /= s; });
  for (let g = 0; g < G; g++) {
    let x = 4 + R() * (N - 9), y = 4 + R() * (N - 9); if (H[(y | 0) * N + (x | 0)] < 3) continue; let dx = 0, dy = 0, v = 1, w = 1, c = 0;
    for (let n = 0; n < 48; n++) {
      const i = x | 0, j = y | 0, u = x - i, q = y - j, k = j * N + i, a = H[k], b = H[k + 1], e = H[k + N], f = H[k + N + 1], gx = (b - a) * (1 - q) + (f - e) * q, gy = (e - a) * (1 - u) + (f - b) * u, h0 = a * (1 - u) * (1 - q) + b * u * (1 - q) + e * (1 - u) * q + f * u * q;
      dx = dx * .08 - gx * .92; dy = dy * .08 - gy * .92; const l = Math.hypot(dx, dy); if (l < 1e-5) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 4 || y < 4 || x > N - 5 || y > N - 5) break;
      const i2 = x | 0, j2 = y | 0, u2 = x - i2, q2 = y - j2, k2 = j2 * N + i2, h1 = H[k2] * (1 - u2) * (1 - q2) + H[k2 + 1] * u2 * (1 - q2) + H[k2 + N] * (1 - u2) * q2 + H[k2 + N + 1] * u2 * q2, dh = h1 - h0; if (h1 < .6) break;
      const cap = Math.max(-dh, .02) * v * w * 3.2; if (c > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, c) : (c - cap) * .28; c -= dep; H[k] += dep * (1 - u) * (1 - q); H[k + 1] += dep * u * (1 - q); H[k + N] += dep * (1 - u) * q; H[k + N + 1] += dep * u * q; } else { const er = Math.min((cap - c) * .24, -dh); for (const [ax, by, p] of br) H[(j + by) * N + i + ax] -= er * p; c += er; }
      v = Math.sqrt(Math.max(.01, v * v - dh * .55)); w *= .985;
    } } console.log('érosion', Date.now() - t0, 'ms'); }
// glissements : aucune pente plus raide que la roche ne le permet
for (let it = 0; it < 6; it++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, lim = ILES[I[k]].t === 'savane' ? 9 : 5.6; for (const q of [1, N]) { const d = H[k] - H[k + q]; if (Math.abs(d) > lim) { const e = (Math.abs(d) - lim) * .24 * Math.sign(d); H[k] -= e; H[k + q] += e; } } }
// lacs : une cuvette au niveau voulu
const at = (x, z) => H[Math.round((z + M) / PAS) * N + Math.round((x + M) / PAS)], lacs = LACS.map((L) => { let y = 1e9; for (let a = 0; a < 24; a++) y = Math.min(y, at(L.x + Math.cos(a / 24 * 6.283) * L.r * 1.06, L.z + Math.sin(a / 24 * 6.283) * L.r * 1.06)); return { ...L, y: Math.round((Math.max(y, 1.2) - .25) * 10) / 10 }; });
for (const L of lacs) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * PAS - M, z = j * PAS - M, d = Math.hypot(x - L.x, z - L.z) / (L.r * (1 + .16 * noise2(x / 22, z / 22, 7))); if (d > 1.7) continue; const k = j * N + i; if (d < 1) H[k] = Math.min(H[k], L.y - L.p * Math.pow(1 - d * d, .7)); else H[k] = lerp(Math.max(L.y + .5 + (d - 1) * 3, Math.min(H[k], L.y + 2 + (d - 1) * 26)), H[k], smooth(1.1, 1.7, d)); }
// biomes
const bi = new Uint8Array(N * N), compte = {};
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const k = j * N + i, x = i * PAS - M, z = j * PAS - M, h = H[k], L = ILES[I[k]], n = fbm(x / 90, z / 90, 4, 111), p = i && j && i < N - 1 && j < N - 1 ? Math.hypot(H[k + 1] - H[k - 1], H[k + N] - H[k - N]) / (2 * PAS) : 0; let b;
  if (h < -.4) b = h > -16 && (L.t === 'atoll' || L.t === 'ilot' || noise2(x / 60, z / 60, 113) > .25) ? B.recif : B.ocean;
  else if (L.t === 'marais') b = B.marais; else if (L.t === 'neige') b = h < 3.2 + n * 2 ? B.plage : B.neige; else if (L.t === 'volcan') b = h < 2.6 + n ? B.plage : h < 26 + n * 26 ? B.jungle : B.volcan;
  else if (h < 3.1 + n * 1.8) b = B.plage; else if (L.t === 'savane') b = B.savane; else if (L.t === 'sequoia') b = B.sequoia; else if (L.t === 'ilot' || L.t === 'atoll') b = B.jungle;
  else b = h > 88 + n * 30 ? B.montagne : (n + noise2(x / 260, z / 260, 117) * .7 + (x > 60 ? .1 : -.2) > .2 && p < .42 ? B.prairie : B.jungle);
  bi[k] = b; compte[b] = (compte[b] || 0) + 1;
}
const tete = Buffer.from(JSON.stringify({ v: 1, lacs })), b16 = new Uint16Array(N * N); let mx = -99; for (let k = 0; k < N * N; k++) { mx = Math.max(mx, H[k]); b16[k] = clamp(Math.round((H[k] + 80) * 160), 0, 65535); }
// différences d'une case à l'autre : se compresse deux fois mieux
const d16 = new Uint16Array(N * N); for (let k = 0; k < N * N; k++) d16[k] = b16[k] - (k % N ? b16[k - 1] : k ? b16[k - N] : 0); const o = Buffer.alloc(N * N * 2); for (let k = 0; k < N * N; k++) { o[k] = d16[k] & 255; o[k + N * N] = d16[k] >> 8; }
const len = Buffer.alloc(4); len.writeUInt32LE(tete.length); const gz = gzipSync(Buffer.concat([len, tete, o, Buffer.from(bi)]), { level: 9 }); writeFileSync(new URL('../../survival/data/archipel.bin', import.meta.url), gz);
console.log('sommet', mx.toFixed(0), 'm ; lacs', lacs.map((l) => l.y).join(' '), ';', (gz.length / 1024 | 0) + ' Ko ;', Date.now() - t0, 'ms', compte);
if (process.argv[2]) { const C = { [B.ocean]: [18, 62, 84], [B.recif]: [44, 128, 132], [B.plage]: [214, 194, 150], [B.jungle]: [44, 88, 38], [B.prairie]: [122, 146, 66], [B.montagne]: [120, 116, 108], [B.volcan]: [62, 52, 50], [B.neige]: [232, 238, 244], [B.savane]: [190, 140, 84], [B.marais]: [74, 80, 46], [B.sequoia]: [70, 96, 52] }, px = Buffer.alloc(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = i * PAS - M, z = j * PAS - M, a = H[Math.min(N * N - 1, k + 1)] - H[Math.max(0, k - 1)], c = H[Math.min(N * N - 1, k + N)] - H[Math.max(0, k - N)]; let s = clamp(1 + (-a - c) * .13 * (H[k] < 0 ? .3 : 1), .25, 1.7), q = C[bi[k]]; if (H[k] < 0) s *= clamp(1 + H[k] / 60, .35, 1); for (const L of lacs) if (Math.hypot(x - L.x, z - L.z) < L.r * 1.3 && H[k] < L.y) { q = [50, 130, 150]; s = 1; } for (let e = 0; e < 3; e++) px[k * 3 + e] = clamp(q[e] * s, 0, 255); }
  writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`), px])); }
