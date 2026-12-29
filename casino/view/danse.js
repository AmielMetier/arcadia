// La revue du Cabaret Le Velours : chorégraphie et costumes des danseuses.
// Une chorégraphie = des mouvements de 8 temps (MOVES) qui rendent des positions de pieds, de mains et de bassin ; bras et jambes
// sont calculés à partir de là (deux os, coude et genou placés), si bien que les pieds restent posés au sol. Tout dépend du seul
// numéro de temps `beat` : les trois danseuses sont à l'unisson, et en rythme avec la musique quand on l'entend.
import * as THREE from '../../shared/vendor/three/three.module.min.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, TAU = Math.PI * 2;
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const wave = (b, period = 2, shift = 0) => Math.sin((b / period + shift) * TAU);

// ------------------------------------------------------------------ lumière de scène
// Les projecteurs n'éclairent que la scène : ajoutés à la matière de ce qui s'y trouve plutôt qu'en vraies lampes, que toute la salle
// paierait à chaque pixel. dir : du décor vers la salle ; power monte pendant les applaudissements.
export const LIGHT = { dir: { value: new V3(0, 0.45, 0.9).normalize() }, power: { value: 1 } };
export function stageLit(m, key = 1, rim = 0.5, before = null) {
  const name = `scene${key}/${rim}` + (before ? before.key : '');
  m.onBeforeCompile = (sh) => {
    if (before) before(sh);
    sh.uniforms.sDir = LIGHT.dir; sh.uniforms.sPow = LIGHT.power;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sDir; uniform float sPow;')
      .replace('#include <opaque_fragment>', `{
  vec3 wn = inverseTransformDirection( normal, viewMatrix ); float face = dot( wn, sDir );
  float edge = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.0 );
  outgoingLight += diffuseColor.rgb * sPow * ( vec3( 1.0, 0.86, 0.68 ) * ${(key * 0.62).toFixed(3)} * pow( clamp( face * 0.6 + 0.4, 0.0, 1.0 ), 1.6 ) + vec3( 1.0, 0.62, 0.55 ) * ${rim.toFixed(3)} * edge * clamp( wn.y * 0.5 + 0.5, 0.0, 1.0 ) );
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => name;
  return m;
}

// ------------------------------------------------------------------ chorégraphie
// Une pose : pieds (x vers l'extérieur, hauteur, avant), bassin, buste, tête, mains (extérieur, haut, avant, depuis l'épaule), cap.
const pose = (o) => ({ fl: [0.09, 0, 0], fr: [0.09, 0, 0], hip: [0, -0.03, 0], hipYaw: 0, hipRoll: 0, bend: 0, lean: 0, turn: 0, look: 0, nod: 0, hl: [0.3, 0, 0.2], hr: [0.3, 0, 0.2], yaw: 0, ...o });
const bounce = (b) => -0.035 + 0.02 * Math.cos(b * TAU);
// pas chassé : à droite sur deux temps, à gauche sur deux temps ; un pied avance pendant que l'autre porte
function sideStep(b, w = 0.2) {
  const c = b % 4, k = Math.floor(c), t = ease((c - k) * 1.5), lift = Math.sin(Math.min(1, (c - k) * 1.5) * Math.PI) * 0.06;
  const L = [[0, 0], [0, -w], [-w, 0], [0, 0]], R = [[0, -w], [-w, -w], [-w, -w], [-w, 0]]; // x (vers la gauche) au début et à la fin de chaque temps
  L[1] = [0, -w]; L[2] = [-w, 0]; L[3] = [0, 0];
  const l = L[k][0] + (L[k][1] - L[k][0]) * t, r = R[k][0] + (R[k][1] - R[k][0]) * t;
  return { fl: [0.09 + l, k === 1 || k === 2 ? lift : 0, 0], fr: [0.09 - r, k === 0 || k === 3 ? lift : 0, 0], x: (l + r) / 2 };
}
const MOVES = [
  // pas chassé, les éventails se balancent d'un côté à l'autre
  (b) => { const s = sideStep(b), a = wave(b, 4, 0.02); return pose({ fl: s.fl, fr: s.fr, hip: [s.x, bounce(b), 0], hipRoll: a * 0.05, lean: a * 0.07, turn: a * 0.18, look: a * 0.25, hl: [0.34, 0.02 + a * 0.24, 0.18], hr: [0.34, 0.02 - a * 0.24, 0.18] }); },
  // grande ouverture : les bras montent croisés puis s'ouvrent en V, l'une après l'autre
  (b, i) => { const u = b - (i + 1) * 0.5, k = ease(u / 3), o = ease((u - 2.4) / 2), s = wave(b, 4); return pose({ fl: [0.11, 0, 0.03], fr: [0.1, 0, -0.05], hip: [s * 0.03, bounce(b), 0], hipRoll: s * 0.04, bend: -0.05 * k, nod: -0.12 * k, hl: [0.02 + o * 0.3, -0.3 + k * 0.6, 0.26 - o * 0.16], hr: [0.02 + o * 0.3, -0.3 + k * 0.6, 0.26 - o * 0.16] }); },
  // tour sur soi, éventails à l'horizontale, puis salut à la salle
  (b) => { const t = ease(b / 5), st = (o) => Math.max(0, Math.sin((b + o) * Math.PI)) * 0.05 * (b < 5 ? 1 : 0), e = Math.sin(Math.min(1, b / 5) * Math.PI); return pose({ fl: [0.08, st(0), 0.02], fr: [0.08, st(1), -0.02], hip: [0, bounce(b), 0], look: (t < 1 ? 1 : 0) * -0.3 * e, hl: [0.4, 0.02 + 0.1 * e, 0.12], hr: [0.4, 0.02 + 0.1 * e, 0.12], yaw: t < 1 ? t * TAU : 0 }); },
  // éventails refermés devant soi, puis ouverts d'un geste, par-dessus une pointe de pied
  (b) => { const c = b % 4, o = ease((c - 1.5) / 1.1) * (1 - ease((c - 3.3) / 0.7)), side = b < 4 ? 1 : -1, tap = ease((c - 1.4) / 0.6) * (1 - ease((c - 3.2) / 0.8)); return pose({ fl: [0.09 + (side > 0 ? tap * 0.12 : 0), 0, side > 0 ? tap * 0.17 : 0], fr: [0.09 + (side < 0 ? tap * 0.12 : 0), 0, side < 0 ? tap * 0.17 : 0], hip: [-side * tap * 0.05, bounce(b) - tap * 0.015, 0], turn: side * o * 0.2, lean: -side * o * 0.06, look: side * o * 0.3, nod: 0.1 - o * 0.15, hl: [0.08 + o * 0.32, -0.12 + o * (side > 0 ? 0.42 : 0.05), 0.3 - o * 0.14], hr: [0.08 + o * 0.32, -0.12 + o * (side < 0 ? 0.42 : 0.05), 0.3 - o * 0.14] }); },
  // marche sur place, genoux légers, un bras en couronne et l'autre à la taille
  (b) => { const k = (o) => Math.max(0, Math.sin((b + o) * Math.PI)), s = Math.sin(b * Math.PI), up = b < 4 ? 1 : 0, m = ease(b < 4 ? b : 1 - (b - 4)); return pose({ fl: [0.08, k(0) * 0.12, k(0) * 0.1], fr: [0.08, k(1) * 0.12, k(1) * 0.1], hip: [-s * 0.035, -0.025, 0], hipRoll: s * 0.04, turn: -s * 0.1, look: (up - 0.5) * 0.3, hl: [0.3 - m * 0.06, -0.14 + m * 0.44, 0.16], hr: [0.24 + m * 0.06, 0.3 - m * 0.44, 0.16] }); },
  // vague : les trois éventails montent et descendent en canon
  (b, i) => { const a = wave(b, 4, -i * 0.14), s = sideStep(b, 0.12); return pose({ fl: s.fl, fr: s.fr, hip: [s.x, bounce(b), 0], lean: a * 0.04, nod: -a * 0.08, hl: [0.33, 0.04 + a * 0.28, 0.2], hr: [0.33, 0.04 + a * 0.28, 0.2] }); },
  // la révérence, à la fin du tour
  (b) => { const k = ease(b / 2.5) * (1 - ease((b - 5) / 2.5)); return pose({ fl: [0.09 - k * 0.04, 0, k * 0.1], fr: [0.09 - k * 0.02, 0, -k * 0.14], hip: [0, bounce(b) * (1 - k) - 0.09 * k, -0.06 * k], bend: 0.75 * k, nod: 0.12 * k, hl: [0.3 + k * 0.1, -0.1 * k, 0.2 - k * 0.08], hr: [0.3 + k * 0.1, -0.1 * k, 0.2 - k * 0.08] }); },
];
const SHOW = [0, 1, 0, 2, 5, 3, 4, 1, 5, 2, 6]; // l'ordre des mouvements, en boucle
export const SHOW_BEATS = SHOW.length * 8;
function mix(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const o = {}; for (const n in a) o[n] = Array.isArray(a[n]) ? a[n].map((v, i) => v + (b[n][i] - v) * k) : a[n] + (b[n] - a[n]) * k;
  return o;
}
export function poseAt(beat, i) {
  const b = ((beat % SHOW_BEATS) + SHOW_BEATS) % SHOW_BEATS, k = Math.floor(b / 8), t = b - k * 8;
  let p = MOVES[SHOW[k]](t, i);
  if (t > 7) p = mix(p, MOVES[SHOW[(k + 1) % SHOW.length]](0, i), ease(t - 7)); // le dernier temps glisse vers le mouvement suivant
  return p;
}

// Le corps ne bouge pas d'un bloc : le bassin mène, puis le buste, la tête, les bras, et les poignets en dernier. Chaque partie lit
// donc la chorégraphie un peu plus tard, et dépasse légèrement avant de se poser (`late`). Tout dépend encore du seul temps `beat`.
const late = (beat, i, lag, over) => { const a = poseAt(beat - lag, i); return over ? mix2(poseAt(beat - lag - 0.38, i), a, 1 + over) : a; };
function mix2(a, b, k) { const o = {}; for (const n in a) if (n !== 'yaw') o[n] = Array.isArray(a[n]) ? a[n].map((v, i) => v + (b[n][i] - v) * k) : a[n] + (b[n] - a[n]) * k; return o; }
const slow = (b, s) => (Math.sin(b * 0.31 + s) + Math.sin(b * 0.53 + s * 2.7) * 0.7) / 1.7; // variation lente, propre à chacune
const HER = [{ off: 0.05, big: 0.95, hip: 1.15, s: 1 }, { off: 0, big: 1.06, hip: 1, s: 4 }, { off: -0.045, big: 1, hip: 1.3, s: 8 }]; // retard, ampleur, déhanché
export function moveAt(beat, i) {
  const me = HER[i + 1], b = beat - me.off - slow(beat, me.s) * 0.035, f = poseAt(b, i), t = late(b, i, 0.13, 0.12), h = late(b, i, 0.24, 0.1), a = late(b, i, 0.2, 0.2), wr = late(b, i, 0.42, 0);
  const sway = wave(b, 2, 0.06) * 0.022 * me.hip, br = Math.sin(b * 0.9 + me.s), big = (v, k) => [v[0] * (0.97 + me.big * 0.03), v[1] * me.big + Math.sin(b * 0.8 + me.s + k) * 0.014, v[2] + Math.cos(b * 0.6 + me.s + k * 2) * 0.018];
  const dip = -0.02 * Math.pow(Math.max(0, Math.cos((b - 0.12) * TAU)), 3); // le poids tombe sur le temps
  return { ...f, hip: [f.hip[0] + sway, f.hip[1] + dip, f.hip[2] + wave(b, 4, 0.2) * 0.012], hipRoll: f.hipRoll * me.hip + sway * 1.7, hipYaw: f.hipYaw + wave(b, 4, 0.12) * 0.09 * me.hip,
    bend: t.bend, lean: t.lean - sway * 0.6, turn: t.turn * 1.1 - wave(b, 4, 0.12) * 0.05, look: h.look + slow(b, me.s + 2) * 0.16, nod: h.nod + slow(b * 1.3, me.s + 5) * 0.05, tilt: h.lean * 0.9 + slow(b * 0.8, me.s + 7) * 0.07, breath: br * 0.014,
    hl: big(a.hl, 0), hr: big(a.hr, 1.7), dl: [a.hl[0] - wr.hl[0], a.hl[1] - wr.hl[1]], dr: [a.hr[0] - wr.hr[0], a.hr[1] - wr.hr[1]] };
}

// ------------------------------------------------------------------ squelette
const A = new V3(), B = new V3(), C = new V3(), T = new V3(), D = new V3(), E = new V3(), PO = new V3();
const q1 = new Q(), q2 = new Q(), q3 = new Q(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
// tourne un os de q, exprimé dans le repère du monde
function spin(bone, q) { bone.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(q).multiply(q2); bone.quaternion.premultiply(q3); bone.updateWorldMatrix(false, true); }
export function turnRoot(p, name, x, y, z) { eu.set(x, y, z); q1.copy(p.rootQ).multiply(q3.setFromEuler(eu)).multiply(q2.copy(p.rootQ).invert()); const q = q1.clone(); spin(p.bones[name], q); }
function aim(bone, child, to) { A.setFromMatrixPosition(bone.matrixWorld); B.setFromMatrixPosition(child.matrixWorld).sub(A).normalize(); C.copy(to).sub(A).normalize(); q1.setFromUnitVectors(B, C); spin(bone, q1.clone()); }
// membre à deux os : l'extrémité va en `to`, l'articulation part du côté de `pole`
export function reach(up, low, end, to, pole) {
  A.setFromMatrixPosition(up.matrixWorld); B.setFromMatrixPosition(low.matrixWorld); C.setFromMatrixPosition(end.matrixWorld);
  const l1 = A.distanceTo(B), l2 = B.distanceTo(C); D.copy(to).sub(A);
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.004, D.length())); D.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  PO.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  E.copy(A).addScaledVector(D, a).addScaledVector(PO, h); T.copy(A).addScaledVector(D, d);
  const goal = T.clone(); aim(up, low, E.clone()); aim(low, end, goal);
}

// ------------------------------------------------------------------ costumes
export const PLUME = (() => { let t = null; return () => {
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); g.scale(2, 2);
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let i = 0; i < 1300; i++) { // barbes : fines, souples, qui retombent
    const y = 250 - r() * 236, k = (250 - y) / 236, w = 58 * Math.pow(Math.sin(Math.min(1, k * 0.86 + 0.12) * Math.PI), 0.6) * (0.55 + r() * 0.5), d = r() < 0.5 ? -1 : 1, v = 130 + 80 * k + r() * 45;
    g.strokeStyle = `rgba(${v},${v - 6},${v - 16},.85)`; g.lineWidth = 0.7 + r() * 0.5; g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + d * w * 0.6, y - 20, 64 + d * w, y - 8 + r() * 14); g.stroke();
  }
  g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(64, 256); g.lineTo(64, 24); g.stroke();
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}; })();
// plusieurs morceaux { geo, m } réunis en une géométrie
export function fuse(parts) {
  const pos = [], nor = [], uv = [], v = new V3(), n = new THREE.Matrix3();
  for (const { geo, m } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; n.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n).normalize(); nor.push(v.x, v.y, v.z); uv.push(U.getX(i), U.getY(i)); }
  }
  const o = new THREE.BufferGeometry();
  for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) o.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  return o;
}
// plumes en éventail autour de l'origine : [angle, longueur, largeur, recul], courbées vers l'avant
function plumes(list, curl) {
  return fuse(list.map(([a, len, w, z]) => {
    const g = new THREE.PlaneGeometry(w, len, 2, 6); g.translate(0, len / 2, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / len; p.setZ(i, curl * k * k - Math.abs(p.getX(i)) * 0.25); } g.computeVertexNormals();
    return { geo: g, m: new THREE.Matrix4().makeRotationZ(-a).setPosition(0, 0, z) };
  }));
}
const arc = (n, span, len, w, dip = 0) => Array.from({ length: n }, (_, i) => { const k = n > 1 ? i / (n - 1) * 2 - 1 : 0; return [k * span, len * (1 - dip * k * k), w, -Math.abs(k) * 0.012 + (i % 2) * 0.006]; });
let KIT = null;
const TOP = 0.13, LONG = 0.86; // la jupe : de la taille à mi-mollet
function kit() {
  if (KIT) return KIT;
  // jupe longue à trois volants, froncée ; couleur des sommets : creux des plis et galon doré
  const na = 84, nt = 45, pos = [], col = [], uv = [], idx = [];
  for (let t = 0; t <= nt; t++) for (let a = 0; a <= na; a++) {
    const k = t / nt, an = a / na * TAU, tier = (k * 3) % 1 || (k ? 1 : 0), fold = Math.cos(an * 14 + Math.floor(k * 2.999) * 1.7);
    const r = 0.15 + 0.075 * ease(k / 0.16) + 0.25 * Math.pow(k, 1.25) + 0.028 * tier * (k > 0.05 ? 1 : 0) + fold * 0.024 * tier * ease(k * 5);
    pos.push(Math.sin(an) * r, TOP - k * LONG, Math.cos(an) * r * (0.84 + 0.16 * k)); uv.push(a / na * 6, k * 3);
    const gold = (k > 0.1 && tier > 0.93) || k < 0.045, sh = (0.45 + 0.6 * (fold * 0.5 + 0.5)) * (0.72 + 0.28 * tier);
    col.push(...(gold ? [0.62 * sh, 0.36 * sh, 0.1 * sh] : [0.15 * sh, 0.007 * sh, 0.02 * sh]));
  }
  for (let t = 0; t < nt; t++) for (let a = 0; a < na; a++) { const i = t * (na + 1) + a, j = i + na + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
  const skirt = new THREE.BufferGeometry(); skirt.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); skirt.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); skirt.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); skirt.setIndex(idx); skirt.computeVertexNormals();
  const plume = (color, rim) => stageLit(new THREE.MeshStandardMaterial({ map: PLUME(), color, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 }), 0.8, rim);
  const band = new THREE.TorusGeometry(0.092, 0.011, 8, 28, Math.PI * 1.25); band.rotateZ(-Math.PI * 0.125); band.rotateX(-Math.PI / 2 + 0.25); band.scale(1, 1, 1.12); // diadème, ouvert derrière
  const gem = new THREE.OctahedronGeometry(0.021); gem.translate(0, 0.022, 0.1);
  KIT = {
    skirt, fan: plumes([...arc(9, 1.25, 0.4, 0.17, 0.12), ...arc(6, 0.95, 0.27, 0.13).map(([a, l, w, z]) => [a, l, w, z + 0.02])], 0.07), handle: new THREE.SphereGeometry(0.024, 10, 8),
    crest: plumes([...arc(7, 0.95, 0.36, 0.15, 0.25), ...arc(4, 0.6, 0.22, 0.12).map(([a, l, w, z]) => [a, l, w, z + 0.02])], -0.1), band: fuse([{ geo: band, m: new THREE.Matrix4() }, { geo: gem, m: new THREE.Matrix4() }]),
    ivory: plume('#dcc094', 0.35), wine: plume('#6d0f22', 0.4), gold: stageLit(new THREE.MeshStandardMaterial({ color: '#c99a4e', metalness: 0.9, roughness: 0.3 }), 0.5, 0.5),
  };
  return KIT;
}
// jupe qui suit les jambes ; points : genoux (et chevilles pour une robe longue) qui poussent le tissu
// paillettes : de petits disques inclinés au hasard, qui s'allument un à un quand on bouge ; de loin, un éclat moyen (sinon ça grésille)
export const SEQUIN = `float paillette( vec2 p, vec3 v ) {
  vec2 c = floor( p ), f = fract( p ) - 0.5; float h = fract( sin( dot( c, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), w = max( fwidth( p.x ), fwidth( p.y ) );
  float s = pow( 0.5 + 0.5 * sin( h * 80.0 + dot( v, vec3( 37.0, 53.0, 11.0 ) ) * 2.0 ), 44.0 ) * ( 0.25 + 1.5 * fract( h * 57.0 ) ) * ( 1.0 - smoothstep( 0.3, 0.48, length( f ) ) );
  return mix( s * 1.3 + 0.1 * h, 0.09, smoothstep( 0.45, 1.3, w ) );
}`;
export function skirtMat(u, { long = LONG, top = TOP, points = 2, color = '#ffffff', roughness = 0.42, sequin = 0, sewn = false } = {}) {
  const bend = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uKnee[${Math.max(1, points)}]; varying vec2 vCloth; uniform vec2 uSway; uniform float uTwist;${u.uFlare ? ' uniform float uFlare; uniform mat3 uHip;' : ''}${sewn ? ' uniform mat4 uSew[2]; attribute float sew;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vCloth = vec2( atan( position.x, position.z ), position.y - length( position.xz ) );
float drop = clamp( ( ${top.toFixed(2)} - position.y ) / ${long.toFixed(2)}, 0.0, 1.0 ), tw = uTwist * drop * drop, cw = cos( tw ), sw = sin( tw );
transformed.xz = vec2( transformed.x * cw + transformed.z * sw, transformed.z * cw - transformed.x * sw ) + uSway * drop * drop;
${u.uFlare ? 'transformed.xz *= 1.0 + uFlare * smoothstep( 0.0, 0.35, drop );\ntransformed = mix( ' + (sewn ? '( ( uSew[ 0 ] * ( 1.0 - sew ) + uSew[ 1 ] * sew ) * vec4( position, 1.0 )' : 'uHip * transformed') + `${sewn ? ' ).xyz' : ''}, transformed, smoothstep( 0.08, 0.6, drop ) );` : ''} // la ceinture suit le bassin (cousue : exactement comme la peau), l'ourlet reste d'aplomb
for ( int i = 0; i < ${points}; i ++ ) { // le genou pousse le tissu, qui retombe droit dessous
  vec3 k = uKnee[ i ]; float kr = max( length( k.xz ), 0.001 ); vec2 kd = k.xz / kr; float al = dot( normalize( transformed.xz ), kd );
  transformed.xz += kd * max( 0.0, ( kr + 0.12 ) * smoothstep( 0.35, 0.95, al ) - length( transformed.xz ) ) * smoothstep( k.y + 0.4, k.y + 0.05, position.y );
}`);
    if (sequin) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCloth;\n${SEQUIN}`).replace('#include <opaque_fragment>', `{
  outgoingLight += ( diffuseColor.rgb * 3.0 + 0.05 ) * paillette( vec2( vCloth.x * 95.0, vCloth.y * 420.0 ), normalize( vViewPosition ) );
}
#include <opaque_fragment>`);
  };
  bend.key = `jupe${long}/${top}/${points}/${sequin}/${!!u.uFlare}/${sewn}`;
  return stageLit(new THREE.MeshStandardMaterial({ vertexColors: true, color, roughness, side: THREE.DoubleSide }), sequin ? 0.3 : 1, sequin ? 0.25 : 0.6, bend);
}

// prépare une danseuse (gens.js) : pose de repos, costume. p.i3 : -1, 0 ou 1, sa place dans le trio
export function dress(p) {
  const root = p.root, K = kit(); p.bones = {}; p.rootQ = new Q();
  root.traverse((o) => { if (o.isBone) p.bones[o.name] = o; });
  root.updateMatrixWorld(true); root.getWorldQuaternion(p.rootQ);
  p.rest = Object.values(p.bones).map((b) => [b, b.quaternion.clone(), b.position.clone()]);
  const at = (n) => root.worldToLocal(new V3().setFromMatrixPosition(p.bones[n].matrixWorld));
  p.ground = Math.min(at('L_Foot').y, at('R_Foot').y); p.sideL = Math.sign(at('L_UpperArm').x) || 1;
  p.footQ = ['L_Foot', 'R_Foot'].map((n) => p.rootQ.clone().invert().multiply(p.bones[n].getWorldQuaternion(new Q())));
  const mesh = (geo, mat, parent = root) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };
  p.u = { uKnee: { value: [new V3(), new V3()] }, uSway: { value: new THREE.Vector2() }, uTwist: { value: 0 } };
  p.skirt = mesh(K.skirt, skirtMat(p.u));
  p.fans = [0, 1].map(() => { const f = mesh(K.fan, K.ivory); mesh(K.handle, K.gold, f); return f; });
  // coiffe : posée dans le repère de la personne, puis accrochée à la tête
  const head = p.bones.Head, h = at('Head'), hat = new THREE.Group(); mesh(K.band, K.gold, hat); const crest = mesh(K.crest, K.wine, hat); crest.position.set(0, 0.03, -0.02); crest.rotation.x = -0.12;
  hat.matrix.copy(head.matrixWorld).invert().multiply(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(h.x, h.y + (p.hat || 0.145), h.z + 0.012)); hat.matrix.decompose(hat.position, hat.quaternion, hat.scale); head.add(hat);
  p.sway = [0, 0]; p.twist = 0; p.lastHip = null;
}

const w = new V3(), pole = new V3();
export function dance(p, beat, dt) {
  const o = moveAt(beat, p.i3), B0 = p.bones, root = p.root, s = p.sideL;
  for (const [b, q, v] of p.rest) { b.quaternion.copy(q); b.position.copy(v); }
  root.rotation.y = p.ry + o.yaw; root.updateMatrixWorld(true); root.getWorldQuaternion(p.rootQ);
  const world = (x, y, z, out) => root.localToWorld(out.set(x, y, z)), dir = (x, y, z, out) => out.set(x, y, z).applyQuaternion(p.rootQ);
  // bassin, buste, tête
  world(o.hip[0], B0.Pelvis.position.y + o.hip[1], o.hip[2], w); B0.Pelvis.parent.worldToLocal(w); B0.Pelvis.position.copy(w); B0.Pelvis.updateWorldMatrix(false, true);
  turnRoot(p, 'Pelvis', o.bend * 0.35, o.hipYaw, o.hipRoll);
  for (const n of ['Spine', 'Spine1', 'Spine2']) turnRoot(p, n, o.bend * 0.25 - (n === 'Spine2' ? o.breath : 0), (o.turn - o.hipYaw * 0.8) / 3, (-o.lean - o.hipRoll) / 3);
  turnRoot(p, 'Neck', o.nod * 0.5 - o.bend * 0.2, (o.look - o.turn) * 0.5, o.lean * 0.4 - o.tilt * 0.4); turnRoot(p, 'Head', o.nod * 0.5, (o.look - o.turn) * 0.5, o.lean * 0.3 - o.tilt * 0.6);
  // jambes ; le talon décolle quand le pied se lève ou reste derrière, et la pointe se tend
  [['L', o.fl, s], ['R', o.fr, -s]].forEach(([n, f, d], i) => {
    reach(B0[n + '_Thigh'], B0[n + '_Calf'], B0[n + '_Foot'], world(d * f[0], p.ground + f[1] + Math.max(0, -f[2] - 0.03) * 0.3, f[2], w).clone(), dir(d * 0.12, 0, 1, pole));
    const foot = B0[n + '_Foot'], tip = Math.min(0.75, f[1] * 7 + Math.max(0, -f[2] - 0.03) * 2.6); q1.copy(p.rootQ).multiply(q3.setFromEuler(eu.set(tip, d * 0.16, 0))).multiply(p.footQ[i]); foot.parent.getWorldQuaternion(q2); foot.quaternion.copy(q2.invert().multiply(q1)); foot.updateWorldMatrix(false, true);
  });
  // bras ; la clavicule suit un peu quand la main monte
  [['L', o.hl, s], ['R', o.hr, -s]].forEach(([n, h, d], i) => {
    turnRoot(p, n + '_Clavicle', 0, 0, d * (Math.max(0, h[1]) * 0.45 + o.breath * 0.6));
    w.setFromMatrixPosition(B0[n + '_UpperArm'].matrixWorld); root.worldToLocal(w); const x = w.x, y = w.y, z = w.z;
    reach(B0[n + '_UpperArm'], B0[n + '_Forearm'], B0[n + '_Hand'], world(x + d * h[0], y + h[1], z + h[2], w).clone(), dir(d * (0.62 + Math.max(0, h[1]) * 0.9), -0.75 + Math.max(0, h[1]) * 0.7, -0.42, pole)); // coude bas main basse, coude ouvert main haute
    const lag = i ? o.dr : o.dl, drag = Math.max(-0.6, Math.min(0.6, lag[1] * 2.2)), flick = Math.max(-0.4, Math.min(0.4, lag[0] * 1.8)) + Math.sin(beat * 2.3 + i * 2 + p.i3) * 0.035;
    turnRoot(p, n + '_Hand', drag * 0.3, 0, -d * drag * 0.8); // le poignet traîne derrière le bras
    // l'éventail prolonge l'avant-bras, sa face vers la salle
    const f = p.fans[i]; w.setFromMatrixPosition(B0[n + '_Hand'].matrixWorld); root.worldToLocal(w); const hx = w.x, hy = w.y, hz = w.z;
    w.setFromMatrixPosition(B0[n + '_Forearm'].matrixWorld); root.worldToLocal(w); const dx = hx - w.x, dy = hy - w.y, l = Math.hypot(dx, dy) || 1;
    f.position.set(hx + dx / l * 0.075, hy + dy / l * 0.075, hz + 0.035); f.rotation.set(0.12 + drag * 0.35, d * 0.25 + flick * 0.5, Math.atan2(-dx, dy + 0.12) * 0.9 - d * (drag * 0.75 - flick * 0.4));
  });
  // jupe : accrochée au bassin, elle traîne derrière le mouvement
  w.setFromMatrixPosition(B0.Pelvis.matrixWorld); root.worldToLocal(w); p.skirt.position.copy(w); p.skirt.rotation.set(o.bend * 0.12, o.hipYaw, o.hipRoll * 0.6);
  for (const [i, n] of [[0, 'L_Calf'], [1, 'R_Calf']]) { const k = p.u.uKnee.value[i].setFromMatrixPosition(B0[n].matrixWorld); p.skirt.updateWorldMatrix(false, false); p.skirt.worldToLocal(k); }
  const hip = [o.hip[0], o.hip[2], o.yaw], L = p.lastHip || hip, k = Math.min(1, dt * 6), dy = Math.abs(hip[2] - L[2]) > 3 ? 0 : hip[2] - L[2]; p.lastHip = hip;
  if (dt > 0) { p.sway[0] += (-(hip[0] - L[0]) / dt * 0.16 - p.sway[0]) * k; p.sway[1] += (-(hip[1] - L[1]) / dt * 0.16 - p.sway[1]) * k; p.twist += (-dy / dt * 0.22 - p.twist) * k; }
  p.u.uSway.value.set(p.sway[0], p.sway[1]); p.u.uTwist.value = Math.max(-0.9, Math.min(0.9, p.twist));
}
