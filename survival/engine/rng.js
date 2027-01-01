// survival/engine/rng.js — hasard reproductible et bruits
export function mulberry(a) { return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash2 = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise2(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10), p = hash2(i, j, s), q = hash2(i + 1, j, s), r = hash2(i, j + 1, s), t = hash2(i + 1, j + 1, s); return (p + (q - p) * a + (r - p + (p - q - r + t) * a) * b) * 2 - 1; }
export function fbm(x, y, o = 5, s = 0, g = .5) { let a = 1, t = 0, r = 0; for (let k = 0; k < o; k++) { r += noise2(x, y, s + k * 17) * a; t += a; a *= g; const X = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = X; } return r / t; }
export function ridge(x, y, o = 5, s = 0) { let a = 1, t = 0, r = 0, w = 1; for (let k = 0; k < o; k++) { let n = 1 - Math.abs(noise2(x, y, s + k * 17)); n = n * n * w; w = Math.min(1, n * 1.6); r += n * a; t += a; a *= .5; const X = x * 1.6 + y * 1.2; y = y * 1.6 - x * 1.2; x = X; } return r / t; }
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
