// Les effets de l'image, en un seul endroit : leurs réglages, partagés par toutes les matières (baked de scene.js) et
// par les passes plein écran, et de quoi en couper un pour voir ce qu'il apporte (gfxdebug.js, tools/bench-backrooms-image.mjs).
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { mirrorU } from './mirror.js';

// les vues de diagnostic (uDbg) : dans l'ordre de la touche F10
// La lumière d'un lieu (THREE.Color, lue par lightColorAt de scene.js, ou un gris de 0 à 1) sur une matière animée, qui ne
// peut pas lire la carte cuite point par point : k, la part qu'elle en prend. Rien d'autre : dans le noir, elle est noire
export function litBy(m, light, k) {
  if (light && light.isColor) m.emissive.copy(light);
  else m.emissive.setScalar((light || 0) * 0.6);
  m.emissive.multiply(m.color).multiplyScalar(k);
  m.emissiveIntensity = 1;
}

// Le feuillage d'une plante en pot se fait de l'ombre : ses feuilles du bas et du cœur, sous les autres, reçoivent moins de
// lumière (une couleur par sommet, calculée une fois). leaves faux : le pot, tout clair (la matière lit la même couleur)
export function leafShade(geo, leaves) {
  if (geo.getAttribute('color')) return;
  const p = geo.getAttribute('position');
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const cx = (min.x + max.x) / 2;
  const cz = (min.z + max.z) / 2;
  const R = Math.max(max.x - min.x, max.z - min.z) / 2 || 1;
  const col = new Float32Array(p.count * 3).fill(1);
  if (leaves)
    for (let i = 0; i < p.count; i++) {
      const out = Math.min(1, Math.hypot(p.getX(i) - cx, p.getZ(i) - cz) / R);
      const up = (p.getY(i) - min.y) / (max.y - min.y || 1);
      col.fill(0.32 + 0.68 * THREE.MathUtils.smoothstep(out * 0.5 + up * 0.6, 0.1, 0.85), i * 3, i * 3 + 3);
    }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

export const VIEWS = ['image', 'normales', 'ombres de contact', 'brillance', 'lumière cuite', 'matières', 'miroir à 100 %'];

export const gfxU = {
  uDbg: { value: 0 },
  uGfx: { value: 1 }, // le relief des matières et leur brillance variable (0 : le rendu d'avant, au calcul près)
  uPar: { value: 1 }, // la parallaxe des joints
  uPud: { value: 1 }, // les flaques
  uWalls: { value: 1 }, // les lampes du jeu arrêtées par les murs
  uFin: { value: 1 }, // la finition : reflets selon la rugosité, rebond de la lumière, usure sans répétition
  uDetail: { value: null }, // la texture de détail (detailTex)
  ...mirrorU,
};

// Les réglages de l'image un par un (menu ⚙ Graphismes) : pour chacun ses quatre niveaux, du coupé au plus fort.
//   tex : mip (0 : pleine finesse, 1 : moitié, 2 : quart) et aniso (netteté vue en biais ; 0 : celle prévue par la matière)
//   rel, par : relief et brillance variable, parallaxe ; shadow : côté de la carte d'ombre de la torche ; ao : échantillons
//   d'occlusion ; mirror, water : lignes du miroir des sols mouillés et de l'eau ; haze : poussière éclairée et faisceau ;
//   motes : grains de poussière ; halo, grain : passe finale (vhs.js)
export const LEVELS = {
  tex: [{ mip: 2, aniso: 1 }, { mip: 1, aniso: 4 }, { mip: 0, aniso: 0 }, { mip: 0, aniso: 16 }],
  relief: [{ rel: 0, par: 0 }, { rel: 0.5, par: 0 }, { rel: 1, par: 0 }, { rel: 1, par: 1 }],
  shadow: [{ shadow: 0 }, { shadow: 512 }, { shadow: 1024 }, { shadow: 2048 }],
  ao: [{ ao: 0 }, { ao: 8 }, { ao: 12 }, { ao: 20 }],
  mirror: [{ mirror: 0, water: 0 }, { mirror: 0, water: 360 }, { mirror: 288, water: 360 }, { mirror: 720, water: 720 }],
  haze: [{ haze: 0 }, { haze: 0.5 }, { haze: 1 }, { haze: 1.6 }],
  motes: [{ motes: 0 }, { motes: 0.4 }, { motes: 0.7 }, { motes: 1 }],
  halo: [{ halo: 0 }, { halo: 0.5 }, { halo: 1 }, { halo: 1.6 }],
  grain: [{ grain: 0 }, { grain: 1 }, { grain: 2 }, { grain: 3 }], // (1 : à peine à l'œil nu, net au caméscope)
};
// le niveau de chaque réglage dans chaque qualité (« auto » part de high et descend si la machine peine)
export const PRESET_LEVELS = {
  low: { tex: 2, relief: 0, shadow: 0, ao: 0, mirror: 0, haze: 0, motes: 0, halo: 0, grain: 1 },
  medium: { tex: 2, relief: 2, shadow: 1, ao: 1, mirror: 1, haze: 2, motes: 1, halo: 2, grain: 1 },
  high: { tex: 2, relief: 3, shadow: 2, ao: 2, mirror: 2, haze: 2, motes: 2, halo: 2, grain: 1 },
  ultra: { tex: 3, relief: 3, shadow: 3, ao: 3, mirror: 3, haze: 2, motes: 3, halo: 2, grain: 1 },
};
// des niveaux aux valeurs ; un niveau absent ou abîmé (sauvegarde du navigateur) reprend celui de « haute »
export const presetOf = (levels) => Object.assign({}, ...Object.keys(LEVELS).map((k) => LEVELS[k][levels?.[k]] || LEVELS[k][PRESET_LEVELS.high[k]]));
export const PRESETS = Object.fromEntries(Object.entries(PRESET_LEVELS).map(([name, levels]) => [name, presetOf(levels)]));

// Ce que chaque lieu demande : haze (lumière renvoyée par la poussière, par mètre), beam (le faisceau de la lampe), ao et
// aoR (force et portée de l'occlusion), motes (éclat des grains). Level 1 et Poolrooms : la brume en volume fait déjà
// la poussière et le faisceau (scene.js, groundFog)
export const LOOKS = {
  l0: { haze: 0.0005, beam: 0.004, ao: 1, motes: 0.8 },
  l1: { haze: 0, beam: 0, ao: 1.15, motes: 1 },
  pool: { haze: 0, beam: 0, ao: 0.8, motes: 0 },
  pipes: { haze: 0.009, beam: 0.004, ao: 1.25, motes: 1.2 },
  hotel: { haze: 0.003, beam: 0.004, ao: 1.1, motes: 1 },
  mall: { haze: 0.004, beam: 0.004, ao: 1, aoR: 0.7, motes: 0.8 },
  ocean: { haze: 0, beam: 0.003, ao: 1, motes: 0 },
};

// Le relief fin de chaque matière : pente du grain, répétitions par mètre, prise de la lumière des néons, creux assombris
export const RELIEF = {
  carpet: [0.2, 3.1, 1, 0.9],
  paper: [0.05, 2.3, 1, 0.22],
  tiles: [0.24, 2.6, 1, 0.45], // les dalles du faux plafond
  concrete: [0.26, 1.3, 1, 0.5],
  screed: [0.055, 0.9, 1, 0.3], // un béton lissé qui brille : une pente forte y ferait des paillettes
  block: [0.24, 1.9, 1.1, 0.8], // les parpaings peints
  brick: [0.34, 2.6, 1.1, 1.0],
  glaze: [0.045, 0.9, 1, 0.9], // le carrelage émaillé : à peine bombé, chaque carreau ondule un peu
  polish: [0.02, 0.7, 0.6, 0.15], // les sols polis
};

// La texture de détail, qui se répète sans couture : la pente d'un béton fin (rouge, vert), sa hauteur (bleu : grain et
// pores, un bruit de Worley), et des plages plus ou moins lustrées (alpha). Ses étages réduits s'aplanissent d'eux-mêmes :
// au loin, plus de relief, donc pas de moiré
export function detailTex() {
  if (gfxU.uDetail.value) return gfxU.uDetail.value;
  const S = 256;
  const noise = (per) => {
    const g = Float32Array.from({ length: per * per }, Math.random);
    return (x, y) => {
      const fx = (x / S) * per;
      const fy = (y / S) * per;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const u = (fx - i) ** 2 * (3 - 2 * (fx - i));
      const v = (fy - j) ** 2 * (3 - 2 * (fy - j));
      const at = (a, b) => g[(b % per) * per + (a % per)];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
  };
  const oct = [[8, 0.3], [21, 0.27], [47, 0.24], [96, 0.19]].map(([p, k]) => [noise(p), k]);
  const lust = [[3, 0.55], [7, 0.3], [17, 0.15]].map(([p, k]) => [noise(p), k]);
  // les pores : un par case de 1/20, de taille et de profondeur variables ; une case sur trois n'en a pas
  const P = 20;
  const pore = Array.from({ length: P * P }, () => [Math.random(), Math.random(), Math.random() < 0.34 ? 0 : 0.08 + Math.random() ** 3 * 0.3]);
  const h = new Float32Array(S * S);
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const [f, k] of oct) v += f(x, y) * k;
    const cx = (x / S) * P;
    const cy = (y / S) * P;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const i = Math.floor(cx) + a;
      const j = Math.floor(cy) + b;
      const [ox, oy, r] = pore[((j + P) % P) * P + ((i + P) % P)];
      const d = Math.hypot(i + ox - cx, j + oy - cy);
      if (d < r) v -= (1 - (d / r) ** 2) * 0.4;
    }
    h[y * S + x] = v;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const at = (a, b) => h[((b + S) % S) * S + ((a + S) % S)];
    const i = (y * S + x) * 4;
    const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
    data[i] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * 1.6);
    data[i + 1] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 1.6);
    data[i + 2] = byte(h[y * S + x]);
    let l = 0;
    for (const [f, k] of lust) l += f(x, y) * k;
    data[i + 3] = byte((l - 0.25) * 2);
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return (gfxU.uDetail.value = t);
}

// --- Les morceaux de shader des matières cuites (baked de scene.js) ---
// déclarations : BK_REL (relief), BK_PAR (parallaxe : uParD, profondeur des joints en mètres), BK_MIR (miroir)
export const GFX_PARS = `
uniform float uGfx;
uniform float uPud;
uniform float uFin;
uniform float uWalls;
#ifdef BK_REL
uniform sampler2D uDetail;
uniform vec4 uRel;
#endif
#ifdef BK_PAR
uniform float uPar;
uniform float uParD;
vec2 bkPar = vec2(0.0);
#endif
#ifdef BK_MIR
uniform sampler2D uRefl;
uniform float uReflOn;
uniform mat4 uReflM;
uniform float uReflY;
// la pièce vue dans le sol en ce point : off déplace le reflet (ondulations, carreau de travers), lod le brouille, et
// l'étire dans la hauteur (une surface rugueuse vue en rasant) ; a : 0 quand il n'y a pas de miroir ici
vec4 bkMir(vec3 p, vec2 off, float lod) {
  if (uReflOn < 0.5 || abs(p.y - uReflY) > 0.08) return vec4(0.0);
  vec4 r = uReflM * vec4(p, 1.0);
  vec2 uv = r.xy / r.w + off;
  float e = 0.006 * lod * lod;
  vec3 c = textureLod(uRefl, clamp(uv, 0.003, 0.997), lod).rgb * 0.34;
  c += (textureLod(uRefl, clamp(uv + vec2(0.0, e), 0.003, 0.997), lod).rgb + textureLod(uRefl, clamp(uv - vec2(0.0, e), 0.003, 0.997), lod).rgb) * 0.23;
  c += (textureLod(uRefl, clamp(uv + vec2(0.0, e * 2.0), 0.003, 0.997), lod).rgb + textureLod(uRefl, clamp(uv - vec2(0.0, e * 2.0), 0.003, 0.997), lod).rgb) * 0.1;
  return vec4(c, 1.0);
}
#else
vec4 bkMir(vec3 p, vec2 off, float lod) { return vec4(0.0); }
#endif
`;

// avant la lecture de la texture : le regard entre dans le joint, le carreau de devant le cache un peu (de près seulement)
export const PAR_GLSL = `
#ifdef BK_PAR
{
  vec3 pV = cameraPosition - vBakeP;
  float pD = length(pV);
  float pK = uPar * uGfx * (1.0 - smoothstep(2.4, 4.2, pD));
  if (pK > 0.0) {
    vec3 pN = normalize(vBakeN);
    pV /= pD;
    float pC = max(dot(pV, pN), 0.22);
    vec3 pT = -(pV - pN * dot(pV, pN)) / pC * uParD * pK; // en mètres, au fond d'un joint
    vec3 dx = dFdx(vBakeP);
    vec3 dy = dFdy(vBakeP);
    vec3 r1 = cross(dy, pN);
    float det = dot(dx, r1);
    if (abs(det) > 1e-12) {
      vec2 pU = (dot(pT, r1) * dFdx(vMapUv) + dot(pT, cross(pN, dx)) * dFdy(vMapUv)) / det;
      float h0 = 1.0 - texture2D(bumpMap, vBumpMapUv).r;
      bkPar = pU * (1.0 - textureLod(bumpMap, vBumpMapUv + pU * h0, 0.0).r);
    }
  }
}
#endif
`;

// après l'usure des matières, avant la lumière cuite : la surface n'est plus plane pour les néons. La carte de lumière
// dit d'où elle vient (sa pente), les néons sont en haut ; bkRel module la lumière cuite, la normale penchée sert aussi à
// la lampe torche et aux reflets
export const REL_GLSL = `
#ifdef BK_REL
if (uGfx > 0.0) {
  bool rF = abs(ny) > 0.5;
  vec3 rT = rF ? vec3(1.0, 0.0, 0.0) : normalize(vec3(vBakeN.z, 0.0, -vBakeN.x));
  vec3 rB = rF ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec2 rq = rF ? vBakeP.xz : vec2(dot(vBakeP.xz, rT.xz), by);
  vec4 d1 = texture2D(uDetail, rq * uRel.y);
  vec4 d2 = texture2D(uDetail, mat2(0.8, 0.6, -0.6, 0.8) * rq * uRel.y * 0.173 + 0.37); // (tournée, sans rapport simple : rien ne se répète)
  vec2 rs = ((d1.xy - 0.5) * 2.0 + (d2.xy - 0.5)) * uRel.x;
  vec3 rD = (rT * rs.x + rB * rs.y) * uGfx;
  normal = normalize(normal - (viewMatrix * vec4(rD, 0.0)).xyz);
  bkNW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  float rl = bk.r + bk.b;
  vec4 rx = texture2D(uBake, bkUv + vec2(uBakeScale.x * 0.6, 0.0));
  vec4 rz = texture2D(uBake, bkUv + vec2(0.0, uBakeScale.y * 0.6));
  vec2 rg = clamp((vec2(rx.r + rx.b, rz.r + rz.b) - rl) / (rl + 0.05) * 1.6, -1.2, 1.2);
  rg -= vBakeN.xz * dot(rg, vBakeN.xz); // le long du mur seulement (la carte est noire dans son épaisseur)
  vec3 rL = normalize(vec3(rg.x, ny < -0.5 ? -0.75 : 0.8, rg.y) + vBakeN * (rF ? 0.1 : 0.65));
  float rr = max(dot(bkNW, rL), 0.0) / max(dot(vBakeN, rL), 0.2);
  rr = mix(1.0, clamp(rr, 0.3, 1.75), uRel.z);
  float rh = 0.0;
  #ifdef USE_BUMPMAP
  // le creux d'un joint ou d'une fibre, par rapport à la hauteur moyenne alentour (au loin, les deux se confondent)
  rh += (texture2D(bumpMap, vBumpMapUv).r - textureLod(bumpMap, vBumpMapUv, 6.0).r) * 0.8;
  #endif
  rr *= clamp(1.0 + rh * uRel.w + ((d1.b - 0.5) * 2.0 + (d2.b - 0.5) * 0.6) * uRel.x, 0.45, 1.35);
  bkRel = mix(bkRel, rr, uGfx);
  bkGloss *= mix(1.0, 0.5 + d2.a * 0.8, uGfx);
}
#endif
`;

// pose le relief, la parallaxe et le miroir demandés par opts sur le shader d'une matière
export function gfxShader(sh, opts, mat) {
  const D = (sh.defines = { ...(sh.defines || {}) });
  if (opts.rel) {
    D.BK_REL = 1;
    sh.uniforms.uRel = { value: new THREE.Vector4(...RELIEF[opts.rel]) };
  }
  if (opts.par && mat.bumpMap) {
    D.BK_PAR = 1;
    sh.uniforms.uParD = { value: opts.par };
  }
  if (opts.mir) D.BK_MIR = 1;
}
// après l'assemblage : la texture et le relief lus là où la parallaxe les déplace
export function gfxPatch(sh) {
  if (!sh.defines.BK_PAR) return;
  const chunk = (n) => sh.fragmentShader.replace(`#include <${n}>`, THREE.ShaderChunk[n]);
  sh.fragmentShader = chunk('bumpmap_pars_fragment').replace(/texture2D\( ?bumpMap, vBumpMapUv/g, (m) => m.replace('vBumpMapUv', 'bkPar + vBumpMapUv'));
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', PAR_GLSL + THREE.ShaderChunk.map_fragment.replace(/vMapUv/g, '( vMapUv + bkPar )'));
}
export const gfxKey = (o) => (o.rel ? '-rel' : '') + (o.par ? '-par' : '') + (o.mir ? '-mir' : '');

// ce que chaque matière cuite montre quand uDbg n'est pas nul (à la toute fin de son shader)
export const DBG_GLSL = `
          if (uDbg > 0.5) {
            vec3 dbgC = vec3(0.0);
            if (uDbg < 1.5) dbgC = normalize((vec4(normal, 0.0) * viewMatrix).xyz) * 0.5 + 0.5;
            else if (uDbg < 2.5) dbgC = vec3(shape);
            else if (uDbg < 3.5) dbgC = vec3(bkDbgGloss);
            else if (uDbg < 4.5) dbgC = (uBakeTint * bk.r + uBakeTint2 * bk.b) * 2.0;
            else if (uDbg < 5.5) dbgC = 0.5 + 0.5 * cos(uDbgId * vec3(2.4, 3.7, 5.1) + vec3(0.0, 2.0, 4.0));
            else {
              // le miroir seul, à pleine force et sans flou : ce que le sol peut refléter (magenta : pas de miroir ici)
              dbgC = gl_FragColor.rgb * 0.15;
              #ifdef BK_MIR
              if (ny > 0.5) {
                vec4 dbgM = bkMir(vBakeP, vec2(0.0), 0.0);
                dbgC = dbgM.a > 0.5 ? dbgM.rgb : vec3(0.35, 0.0, 0.35);
              }
              #endif
            }
            gl_FragColor = vec4(dbgC, 1.0);
          }`;

// S : { vhs, scene, grade, air, motes, preset(), reflect(coupé) } ; rend de quoi couper, montrer et énumérer les effets
export function createGfx(S) {
  const U = S.vhs.uniforms;
  const A = S.air.u;
  // pose v dans un uniforme et rend de quoi le remettre
  const swap = (u, v) => {
    const old = u.value;
    u.value = v;
    return () => (u.value = old);
  };
  const all = (...f) => {
    const back = f.map((c) => c());
    return () => back.reverse().forEach((b) => b());
  };
  let mirrorOff = false;
  // un réglage de la qualité ou du lieu, le temps d'une image
  const without = (o, k) => () => {
    const old = o()[k];
    o()[k] = 0;
    return () => (o()[k] = old);
  };
  const eachMat = (fn) => {
    const seen = new Set();
    S.scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) if (!seen.has(m)) seen.add(m), fn(m);
    });
  };
  // chaque effet : on(), est-il en service ici ; cut(), le coupe et rend de quoi le remettre
  const FX = {
    'étalonnage': { on: () => true, cut: () => (S.vhs.setGrade(), () => S.vhs.setGrade(S.grade)) },
    'halo': { on: () => U.uBloomOn.value > 0, cut: () => swap(U.uBloomOn, 0) },
    'flou de course': { on: () => U.uMotion.value.z > 0, cut: () => swap(U.uMotion, new THREE.Vector3()) },
    'brume': { on: () => S.vhs.fogOn, cut: () => ((S.vhs.fogOn = false), () => (S.vhs.fogOn = true)) },
    'relief des matières': { on: () => gfxU.uGfx.value > 0, cut: () => swap(gfxU.uGfx, 0) },
    'parallaxe': { on: () => gfxU.uPar.value * gfxU.uGfx.value > 0, cut: () => swap(gfxU.uPar, 0) },
    'occlusion': { on: () => A.uAoN.value > 0, cut: without(S.preset, 'ao') },
    'poussière éclairée': { on: () => A.uHaze.value + A.uBeam.value > 0, cut: without(S.preset, 'haze') },
    'grains': { on: () => S.motes.points.visible, cut: () => { const v = S.motes.points.visible; S.motes.points.visible = false; return () => (S.motes.points.visible = v); } },
    'miroir': { on: () => mirrorU.uReflOn.value > 0, cut: () => ((mirrorOff = true), () => (mirrorOff = false)) },
    'flaques': { on: () => gfxU.uPud.value > 0, cut: () => swap(gfxU.uPud, 0) },
    'horizon': { on: () => !!S.scene.userData.fog0, cut: () => { const f = S.scene.fog.color; const v = f.clone(); if (S.scene.userData.fog0) f.copy(S.scene.userData.fog0); return () => f.copy(v); } },
    // la finition des matières et des lampes : reflets, rebond, halo, hautes lumières, arêtes, taches
    'finition': { on: () => gfxU.uFin.value > 0, cut: () => all(() => swap(gfxU.uFin, 0), () => swap(U.uFin, 0), () => swap(A.uEdge, 0)) },
    'murs': { on: () => gfxU.uWalls.value > 0, cut: () => swap(gfxU.uWalls, 0) }, // les lampes des autres, arrêtées par les murs
    // (l'ombre seule : la lampe garde sa place ; le calcul reste dans les matières, son coût se mesure contre l'ancien code)
    'ombres de la lampe': { on: () => S.lamp.castShadow && S.lamp.shadow.intensity > 0, cut: () => { const s = S.lamp.shadow, k = s.intensity; s.intensity = 0; return () => (s.intensity = k); } },
    'gain de nuit': { on: () => U.uNight.value > 0, cut: () => swap(U.uNightGain, 0) },
    // tout ce que cette refonte ajoute, d'un coup : l'image d'avant
    'refonte': { on: () => gfxU.uGfx.value > 0, cut: () => all(FX['relief des matières'].cut, FX.occlusion.cut, FX['poussière éclairée'].cut, FX.grains.cut, FX.flaques.cut, FX.horizon.cut, FX['gain de nuit'].cut, () => (S.water ? () => {} : FX.miroir.cut()), FX['étalonnage'].cut) },
    'relief des photos': {
      on: () => true,
      cut() {
        const was = [];
        eachMat((m) => {
          if (m.bumpMap) was.push([m, m.bumpScale]), (m.bumpScale = 0);
          if (m.normalMap) was.push([m.normalScale, m.normalScale.x]), m.normalScale.set(0, 0);
        });
        return () => was.forEach(([m, k]) => (m.isVector2 ? m.set(k, k) : (m.bumpScale = k)));
      },
    },
    'reflets de lampes': {
      on: () => true,
      cut() {
        const was = [];
        eachMat((m) => {
          if (m.userData.specK) was.push([m.userData.specK, m.userData.specK.value]), (m.userData.specK.value = 0);
        });
        return () => was.forEach(([u, k]) => (u.value = k));
      },
    },
  };
  return {
    names: Object.keys(FX).filter((n) => n !== 'refonte'),
    active: (n) => FX[n].on(),
    cut: (n) => FX[n].cut(),
    reflect: () => S.reflect(mirrorOff),
    motes: S.motes, // (essais : __br.scene.gfx.motes.burst(x, y, z, hauteur))
    // une vue de diagnostic : l'image brute des matières, sans brume, ni halo, ni courbe, ni grain
    view(v) {
      gfxU.uDbg.value = v;
      U.uRaw.value = v ? 1 : 0;
      S.vhs.raw = v === 2 ? 'air' : !!v;
    },
    passes: () => ['scène HDR 4x', FX.miroir.on() && 'miroir', FX.occlusion.on() && 'air', S.vhs.fogOn && 'brume', U.uBloomOn.value > 0 && 'halo', U.uMotion.value.z > 0 && 'flou', 'ACES + étalonnage + bande'].filter(Boolean),
  };
}
