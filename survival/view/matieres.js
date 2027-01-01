// survival/view/matieres.js — ce que toutes les matières partagent : lumière du ciel, brume, ombre des sous-bois, vue sous l'eau, vent.
// Les morceaux de three.js « fog » et « aomap » sont remplacés ici une fois pour toutes : toute matière qui prend la brume prend le reste avec.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { N, PAS, M } from '../engine/archipel.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C3 = (h) => new THREE.Color(h);
export const U = { uT: { value: 0 }, uSol: { value: V3(0, 1, 0) }, uSolC: { value: C3(0xffffff) }, uCielH: { value: C3(0xbcd4e6) }, uCielZ: { value: C3(0x3f78b8) }, uBrume: { value: .0011 }, uSous: { value: 0 }, uEauC: { value: C3(0x0c5566) }, uNuit: { value: 0 }, uVueInv: { value: new THREE.Matrix4() }, uVent: { value: .5 }, uPluie: { value: 0 }, uH: { value: null }, uHN: { value: null }, uTeinte: { value: null }, uBiome: { value: null }, uBruit: { value: null }, uJ: { value: V3() }, uNuage: { value: .4 }, tCop: { value: null }, uVP: { value: new THREE.Matrix4() }, uRefl: { value: 0 } };
export const ENTETE = /* glsl */`
uniform float uT, uBrume, uSous, uNuit, uVent, uPluie, uNuage; uniform vec3 uSol, uSolC, uCielH, uCielZ, uEauC, uJ; uniform mat4 uVueInv; uniform sampler2D uHN, uTeinte, uBruit; uniform highp sampler2D uH; uniform highp usampler2D uBiome;
const float CN = ${N.toFixed(2)}, CP = ${PAS.toFixed(2)}, CM = ${M.toFixed(2)};
vec2 uvC(vec2 p) { return ((p + CM) / CP + .5) / CN; }
float solH(vec2 p) { vec2 g = clamp((p + CM) / CP, vec2(0.), vec2(CN - 1.001)); ivec2 i = ivec2(g); vec2 f = g - vec2(i); float b = texelFetch(uH, i + ivec2(1, 0), 0).r, c = texelFetch(uH, i + ivec2(0, 1), 0).r; float a = texelFetch(uH, i, 0).r, d = texelFetch(uH, i + ivec2(1), 0).r; return f.x + f.y < 1. ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1. - f.x) + (b - d) * (1. - f.y); }
vec3 cielC(vec3 d) { float h = clamp(d.y, 0., 1.), s = max(dot(d, uSol), 0.); vec3 c = mix(uCielH, uCielZ, pow(h, .5)); c += uSolC * (pow(s, 6.) * .09 + pow(s, 48.) * .16) * (1. - .55 * h) * (1. - uNuit * .7); return c; }
vec3 brumeC(vec3 r) { return cielC(vec3(r.x, .03, r.z)); }
`;
const Ch = THREE.ShaderChunk;
Ch.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vW;\n#ifndef ENTETE\n#define ENTETE\n${ENTETE}\n#endif\n#endif`;
Ch.fog_vertex = `#ifdef USE_FOG\nvW = (uVueInv * mvPosition).xyz;\n#endif`;
Ch.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vW;\n#ifndef ENTETE\n#define ENTETE\n${ENTETE}\n#endif
vec3 voile(vec3 c, vec3 w) { vec3 r = w - cameraPosition; float d = length(r); r /= d; if (uSous > .5) { float j = exp(min(mix(cameraPosition.y, w.y, .3 * exp(-d * .03)), 0.) * .05); vec3 k = exp(-d * vec3(.13, .042, .036)); return c * k + uEauC * (1. - k) * j * (1. + .8 * max(r.y, 0.)); } float f = 1. - exp(-pow(d * uBrume, 1.4) * mix(.55, 1., exp(-max(w.y, 0.) * .008))); return mix(c, brumeC(r), f); }
#endif`;
Ch.fog_fragment = `#ifdef USE_FOG\ngl_FragColor.rgb = voile(gl_FragColor.rgb, vW);\n#endif`;
// ce que le joueur tient sous ses yeux ne prend pas l'ombre de son propre corps : on la lit un peu plus haut vers le soleil
Ch.shadowmap_vertex = Ch.shadowmap_vertex.replace('shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );', 'shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );\n#ifdef USE_FOG\nshadowWorldPosition.xyz += uSol * .9 * smoothstep( 1.5, 1.1, distance( worldPosition.xyz, cameraPosition ) );\n#endif');
// ombre des sous-bois sur la lumière du ciel, caustiques et lumière qui baisse sous l'eau
Ch.aomap_fragment = `#ifdef USE_FOG\n{ float ic = texture2D(uHN, uvC(vW.xz)).b;
#ifndef SANS_CANOPEE
reflectedLight.indirectDiffuse *= mix(1., .6, ic); reflectedLight.directDiffuse *= mix(1., mix(1., .5, ic), smoothstep(45., 75., distance(vW, cameraPosition)));
#endif
if (vW.y < -.05) { float pr = -vW.y; vec2 q = vW.xz * .16 + uT * vec2(.03, .021); float a = texture2D(uBruit, q).r, b = texture2D(uBruit, q * 1.13 + vec2(.37, -uT * .027)).r, k = pow(1. - abs(a - b) * 2.2, 9.); reflectedLight.directDiffuse *= exp(-pr * vec3(.1, .035, .03)) * (.75 + k * 1.5 * exp(-pr * .12)); reflectedLight.indirectDiffuse *= exp(-pr * vec3(.07, .02, .015)); reflectedLight.directSpecular *= .2; } }\n#endif`;
/** matière standard reliée à tout cela. p : { cle, vs(code), fs(code), u } */
export function matiere(o, p = {}) { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }); brancher(m, p); return m; }
export function brancher(m, p = {}) { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, p.u); if (p.vs) s.vertexShader = p.vs(s.vertexShader); if (p.fs) s.fragmentShader = p.fs(s.fragmentShader); }; m.customProgramCacheKey = () => 'sv' + (p.cle || ''); return m; }
/** pour les shaders écrits à la main : three.js remplace « uniforms » par référence, on y met les nôtres */
export const avecU = (u = {}) => Object.assign({ fogColor: { value: new THREE.Color() }, fogDensity: { value: 1 } }, U, u);
// ---- images
const CH = new THREE.ImageLoader(); export const avance = { n: 0, t: 0, f: null };
export function image(a) { avance.t++; return new Promise((ok, non) => CH.load(a, (i) => { avance.n++; avance.f?.(avance.n / avance.t); ok(i); }, undefined, () => non(new Error('image ' + a)))); }
export const TEX = new URL('../tex/', import.meta.url).href, MODS = new URL('../models/', import.meta.url).href;
export async function texture(a, { srgb = false, rep = true, flip = false, an = 4 } = {}) { const t = new THREE.Texture(await image(a)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.flipY = flip; t.anisotropy = an; t.needsUpdate = true; return t; }
/** plusieurs images de même taille en couches */
export async function couches(L, t, srgb) { const d = new Uint8Array(t * t * 4 * L.length), c = document.createElement('canvas'); c.width = c.height = t; const x = c.getContext('2d', { willReadFrequently: true }); const I = await Promise.all(L.map((a) => image(a))); I.forEach((im, i) => { x.drawImage(im, 0, 0, t, t); d.set(x.getImageData(0, 0, t, t).data, i * t * t * 4); }); const T = new THREE.DataArrayTexture(d, t, t, L.length); T.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T; }
/** bruit doux qui se répète : nuages, écume, caustiques, mélanges */
export function bruit() { const n = 256, d = new Uint8Array(n * n * 4); let g = 7; const r = () => (g = Math.imul(g ^ g >>> 15, 2246822519) + 0x9e3779b9 | 0, (g >>> 0) / 4294967296); for (let c = 0; c < 4; c++) { const A = new Float32Array(n * n); let amp = 1, tot = 0; for (let f = 4 << (c & 1); f <= 128; f *= 2) { const G = Array.from({ length: f * f }, r); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (i + 1) % f, j1 = (j + 1) % f; A[y * n + x] += amp * ((G[j * f + i] * (1 - a) + G[j * f + i1] * a) * (1 - b) + (G[j1 * f + i] * (1 - a) + G[j1 * f + i1] * a) * b); } tot += amp; amp *= .55; } let lo = 9, hi = 0; for (const v of A) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let k = 0; k < n * n; k++) d[k * 4 + c] = (A[k] - lo) / (hi - lo) * 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
export const remplace = (s, a, b) => { if (!s.includes(a)) throw new Error('morceau introuvable : ' + a); return s.replace(a, b); };
