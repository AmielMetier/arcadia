// CRS vs Manifs — les trois quartiers : façades de pierre et toits d'ardoise montés avec les pièces du kit de ville (modeles.js), mobilier et sols
// photographiés, plus ce qui est fait dans le code (balcons, enseignes, kiosque, marché, quais). Tout ce qui se ressemble part en lots (Batch → InstancedMesh) : une rue entière, quelques dizaines d'appels.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { QUARTIERS, MAP } from '../engine/missions.js';
import { PK, SOLS } from './modeles.js';

export const nz = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
export function canvasTex(draw, w = 256, h = w, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// ambiance de chaque quartier : ciel (haut, milieu, horizon), brouillard, soleil (couleur, force, direction), lumière du ciel, exposition
export const AIRS = [
  { fog: ['#c9dcec', 48, 130], sun: ['#fff1d6', 3.6, [-13, 26, 13]], hemi: ['#e4eeff', '#d8c8ae', 1.5], expo: 1.0, env: 0.75, rot: 0.6, fond: 1.05 },
  { fog: ['#e3a684', 42, 120], sun: ['#ffae66', 4.2, [-22, 15, 9]], hemi: ['#ecd0ea', '#c49a80', 1.35], expo: 1.0, env: 0.85, rot: 2.2, fond: 1, soir: true },
  { fog: ['#1a2142', 30, 95], sun: ['#b4c8ff', 2.1, [12, 24, 10]], hemi: ['#8ea6ea', '#4a4a6a', 1.5], expo: 1.15, env: 0.6, rot: 0, fond: 0.6, nuit: true },
];

const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 26), cone = new THREE.ConeGeometry(0.5, 1, 24), ball = new THREE.SphereGeometry(0.5, 22, 14), plane = new THREE.PlaneGeometry(1, 1);
// feuillage : une boule cabossée
const leaf = (() => { const g = new THREE.IcosahedronGeometry(0.5, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 11 + y * 7) * Math.cos(z * 9 - y * 5); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
export class Batch {
  constructor() { this.L = new Map(); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(geo, mat, x, y, z, sx, sy, sz, color = '#ffffff', rx = 0, ry = 0, rz = 0) {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(sx, sy, sz)).premultiply(this.base);
    const k = geo.uuid + mat.uuid; let l = this.L.get(k); if (!l) this.L.set(k, l = { geo, mat, a: [] }); l.a.push(this.m.clone(), color); return this;
  }
  box(mat, x, y, z, sx, sy, sz, c, rx, ry, rz) { return this.add(box, mat, x, y, z, sx, sy, sz, c, rx, ry, rz); }
  // une pièce chargée : M.v[matière] la remplace, tint(matière) la teinte
  put(M, name, x, y, z, { ry = 0, sx = 1, sy = sx, sz = sx, tint = null, swap = null } = {}) { for (const { geo, mat } of PK[name]) this.add(geo, (swap && swap[mat.name]) || M.v[mat.name] || (M.v[mat.name] = prep(mat)), x, y, z, sx, sy, sz, (tint && tint[mat.name]) || '#ffffff', 0, ry); return this; }
  build(group) { const c = new THREE.Color(); for (const { geo, mat, a } of this.L.values()) { const I = new THREE.InstancedMesh(geo, mat, a.length / 2); for (let i = 0; i < a.length; i += 2) { I.setMatrixAt(i / 2, a[i]); I.setColorAt(i / 2, c.set(a[i + 1])); } I.castShadow = !mat.userData.noShadow && !mat.userData.noCast; I.receiveShadow = !mat.userData.noShadow; I.frustumCulled = false; group.add(I); } }
}

// matière d'une pièce chargée, réglée une fois pour toutes
function prep(mat) { if (mat.userData.piece) return mat; const m = mat.clone(); m.vertexColors = false; if (/^Leaves/.test(m.name)) { m.alphaTest = 0.45; m.transparent = false; m.side = THREE.DoubleSide; m.roughness = 0.9; } if (m.name === 'Flowers') { m.alphaTest = 0.4; m.transparent = false; m.side = THREE.DoubleSide; } return m; }
const SHOPS = ['BOULANGERIE', 'BAR DU LUNDI', 'FROMAGERIE', 'TABAC', 'LIBRAIRIE', 'COIFFEUR', 'SIESTE & CO', 'KEBAB ROYAL', 'FLEURISTE', 'CAVE À VIN', 'PRESSING', 'CHEZ GISÈLE'];
const POSTERS = [['LE CASQUE', 'ET LA PANCARTE', '#c8323c'], ['SIESTE', 'le musical', '#2a4f9e'], ['CROISSANT', 'une vie de beurre', '#d98a1f'], ['LUNDI', 'le film d\'horreur', '#2b2b33']];
const TXT = '"Lilita One", "Arial Black", sans-serif';
function signTex() { return canvasTex((g, w, h) => { const rh = h / SHOPS.length; SHOPS.forEach((t, i) => { g.fillStyle = ['#8f2430', '#1f3f6b', '#23563c', '#3a3a44', '#6b2f5c', '#a5661c'][i % 6]; g.fillRect(0, i * rh, w, rh); g.strokeStyle = 'rgba(255,226,160,.75)'; g.lineWidth = 3; g.strokeRect(7, i * rh + 7, w - 14, rh - 14); g.fillStyle = '#ffe9bd'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 44; g.font = `${s}px ${TXT}`; while (g.measureText(t).width > w - 60) g.font = `${--s}px ${TXT}`; g.fillText(t, w / 2, i * rh + rh / 2 + 3); }); }, 512, 64 * SHOPS.length); }

function mats(A) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o }), M = {
    mur: std(), bois: std({ roughness: 0.7 }), toit: std({ roughness: 0.6 }), metal: std({ roughness: 0.45, metalness: 0.35 }), feuille: std({ flatShading: true }), pierre: std({ roughness: 1 }),
    vitre: std({ roughness: 0.12, metalness: 0.4, envMapIntensity: 1.6 }), allume: new THREE.MeshBasicMaterial({ color: '#ffcf7d' }), lampe: new THREE.MeshBasicMaterial({ color: '#fff0c0' }), eau: std({ roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.9 }),
    grille: std({ map: canvasTex((g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#22242c'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 6); g.lineTo(w, 6); g.moveTo(0, h - 6); g.lineTo(w, h - 6); g.stroke(); g.lineWidth = 6; for (let i = 0; i < 6; i++) { const x = (i + 0.5) * w / 6; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.arc(x, h * 0.45, 13, 0, 7); g.stroke(); } }, 256, 128), alphaTest: 0.4, side: THREE.DoubleSide }),
    store: std({ map: canvasTex((g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#cfcfcf'; g.fillRect(i * w / 8, 0, w / 8 + 1, h); if (!(i % 2)) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(i * w / 8, 0, w / 8 + 1, h); } } }, 256, 32), side: THREE.DoubleSide }),
  };
  M.allume.userData.noShadow = M.lampe.userData.noShadow = true;
  // le kit de ville : pierre éclaircie, enduit à la place de la brique, vitres qui reflètent le ciel ; l'ombre des immeubles vient d'une seule boîte
  const V = M.v = {}, src = {}; for (const n of ['Brick_Window_Trim', 'Trim_FirstFloor_Window_001', 'Roof_SlateCornice_Window_1', 'Prop_ManholeCover', 'Door_1']) for (const { mat } of PK[n]) src[mat.name] ??= mat;
  for (const [n, m] of Object.entries(src)) { V[n] = prep(m); V[n].userData.noCast = true; }
  for (const n of ['MI_Trim', 'MI_Trim_Green']) V[n].color.setRGB(1.7, 1.62, 2.05); V.MI_Trim_Green.roughness = 0.55; V.MI_Roof_Slate.color.setRGB(1.7, 1.85, 2.15); V.MI_Trim_MetalConcrete.color.setRGB(1, 1, 1);
  const e = SOLS.enduit; V.MI_RedBrick = std({ map: e.d, normalMap: e.n, roughness: 0.95, color: new THREE.Color(2.1, 2.08, 2.12) }); V.MI_RedBrick.userData.noCast = true;
  V.MI_Glass = std({ color: A.nuit ? '#141d33' : '#4b6478', roughness: 0.06, metalness: 0.25, envMapIntensity: 1.8 }); V.MI_Glass.userData.noCast = true;
  M.vitrine = new THREE.MeshBasicMaterial({ map: canvasTex((g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#ffe9b4'); l.addColorStop(0.55, '#d99a52'); l.addColorStop(1, '#5a3420'); g.fillStyle = l; g.fillRect(0, 0, w, h); for (let k = 0; k < 3; k++) { const y = h * (0.42 + k * 0.2); g.fillStyle = 'rgba(60,30,18,.9)'; g.fillRect(0, y, w, 6); for (let i = 0; i < 11; i++) { const r = nz(i * 7 + k * 31), hh = 16 + r * 24; g.fillStyle = ['#7a2f2a', '#e8c27a', '#3f5f4a', '#f1e2c4', '#a5552c', '#31445f'][(r * 60 | 0) % 6]; g.beginPath(); g.roundRect(8 + i * w / 11, y - hh, w / 15, hh, 4); g.fill(); } } g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.4, 0); g.lineTo(w * 0.12, h); g.lineTo(-w * 0.18, h); g.fill(); }, 256, 256), color: A.nuit ? '#ffffff' : '#c9c2b8' }); M.vitrine.userData.noShadow = true;
  if (V.street_lamp_01_glass === undefined) { V.street_lamp_01_glass = new THREE.MeshBasicMaterial({ color: A.nuit ? '#ffe2a0' : '#dfe8ee' }); V.street_lamp_01_glass.userData.noShadow = true; V.street_lamp_01_bulb = V.street_lamp_01_glass; }
  return M;
}

// un immeuble de n travées de 2 m, façade vers +x, de z = 0 à z = 2n
function immeuble(b, M, n, seed, A, signs, group) {
  const wall = ['#fff6e6', '#f6e6cc', '#ffffff', '#efe0cc', '#f8ead6'][seed % 5], pierre = ['#ffffff', '#fbf1e0', '#f3ead9'][seed % 3], fer = '#ffffff', len = n * 2, floors = 4 + (seed % 2), gh = 3.45, h0 = 3.9, H = h0 + floors * 3, Q = Math.PI / 2;
  const tint = { MI_RedBrick: wall, MI_Trim: pierre }, P = (name, y, z, o = {}) => b.put(M, name, o.x || 0, y, z, { ry: Q, tint, ...o }), lit = { MI_Glass: M.allume };
  b.box(M.mur, -4.32, (H + 1) / 2, len / 2, 8, H + 1, len - 0.04, '#d9cdb8');
  // rez-de-chaussée : une porte cochère, puis des boutiques de deux travées
  const door = seed % 2 ? 0 : n - 1; P('DoorFrame_Trim', 0, door * 2 + 1, { sy: 1.15 }); b.box(M.bois, -0.18, 1.45, door * 2 + 1, 0.12, 2.9, 1.5, ['#27463a', '#4a2620', '#233650'][seed % 3]).box(M.metal, -0.1, 1.2, door * 2 + 1.06, 0.06, 0.1, 0.06, '#e2b84a').box(M.bois, -0.11, 1.45, door * 2 + 1, 0.03, 2.9, 0.04, '#141414');
  for (let i = door ? 0 : 1, sh = 0; i < (door ? n - 1 : n); sh++) {
    const w = Math.min(2, (door ? n - 1 : n) - i), z = i * 2 + w, k = (seed * 5 + sh * 7) % SHOPS.length, col = ['#c2404c', '#3a6aa8', '#3f8a62', '#6a6a78', '#9a4a86', '#cf8630'][k % 6], glow = A.nuit || k % 3 !== 1;
    for (let j = 0; j < w; j++) { const zz = (i + j) * 2 + 1; P('Trim_FirstFloor_Window_001', 0, zz, { sy: 1.15, tint: { ...tint, MI_Trim_Green: col }, swap: glow ? { MI_Glass: M.vide } : null }); if (glow) b.add(plane, M.vitrine, -0.14, 1.95, zz, 1.66, 2.2, 1, '#ffffff', 0, Q); }
    const g = plane.clone(), uv = g.attributes.uv; for (let u = 0; u < 4; u++) uv.setY(u, 1 - (k + 1 - uv.getY(u)) / SHOPS.length);
    const sg = new THREE.Mesh(g, signs); sg.scale.set(w * 2 - 0.5, 0.5, 1); sg.rotation.y = Q; sg.position.set(0.14, 3.22, z); sg.applyMatrix4(b.base); group.add(sg); b.box(M.bois, 0.05, 3.22, z, 0.16, 0.58, w * 2 - 0.4, col);
    if (k % 2) { b.box(M.store, 0.78, 2.72, z, 1.5, 0.05, w * 2 - 0.5, ['#e2574c', '#3f8f5f', '#3d6fc0', '#e6a53a'][k % 4], 0, 0, -0.36).box(M.store, 1.48, 2.36, z, 0.03, 0.24, w * 2 - 0.5, ['#e2574c', '#3f8f5f', '#3d6fc0', '#e6a53a'][k % 4]); }
    i += w;
  }
  for (let i = 0; i < n; i++) {
    const z = i * 2 + 1; P('Cornice_Trim_Center', gh, z, { sy: 0.45, sz: 0.62 }); P('Cornice_Trim_Center', H, z);
    for (let f = 0; f < floors; f++) {
      const y = h0 + f * 3, r = nz(seed * 17 + f * 5 + i * 3), on = r > (A.nuit ? 0.5 : A.soir ? 0.72 : 2), bal = f === 1 || f === floors - 1;
      P(f === floors - 1 ? 'Brick_Window_Trim_Single' : 'Brick_Window_Trim', y, z, on ? { swap: lit } : {});
      if (bal) { b.box(M.mur, 0.42, y + 0.02, z, 0.86, 0.16, 2, '#efe5d2').add(plane, M.grille, 0.8, y + 0.56, z, 2, 0.95, 1, fer, 0, Q); for (const s of [-0.7, 0.7]) b.box(M.mur, 0.25, y - 0.18, z + s, 0.5, 0.28, 0.16, '#e6dac4'); }
      else b.add(plane, M.grille, 0.16, y + 0.86, z, 1.3, 0.62, 1, fer, 0, Q);
      if (r > 0.72 && !on) { const c = ['#e0506a', '#ff9a3c', '#f3d6ea'][(i + f) % 3]; b.box(M.mur, 0.3, y + (bal ? 0.2 : 0.62), z, 0.26, 0.2, 1, '#a9583a'); for (let k = -2; k <= 2; k++) b.add(leaf, M.feuille, 0.3, y + (bal ? 0.42 : 0.84), z + k * 0.2, 0.34, 0.34, 0.34, k % 2 ? '#5f9a48' : c); }
    }
    P((i + seed) % 2 ? 'Roof_SlateCornice_Window_1' : 'Roof_SlateCornice_Center', H + 0.95, z, nz(seed + i * 9) > 0.55 && A.nuit ? { swap: lit } : {});
  }
  for (const z of [0.02, len - 0.02]) for (let f = 0; f < floors; f++) P(f ? 'Trim_Column_Center' : 'Trim_Column_Bottom', h0 + f * 3, z, { x: -0.12, sx: 0.8, sy: 1, sz: 0.8 });
  b.box(M.toit, -5.2, H + 2.4, len / 2, 6.4, 3.2, len - 0.02, '#4d5866');
  for (let i = 0; i < 2; i++) { const z = len * (0.2 + 0.6 * i); b.box(M.mur, -4.2, H + 4.6, z, 1.5, 1.7, 0.9, '#d8b494'); for (let k = 0; k < 3; k++) b.add(cyl, M.mur, -4.7 + k * 0.5, H + 5.75, z, 0.28, 0.65, 0.28, '#b56a48'); }
  return H;
}

function arbre(b, M, x, z, s = 1, pal = 0) {
  const f = ['CommonTree_1', 'CommonTree_2', 'CommonTree_5'][Math.abs(Math.round(x * 3 + z)) % 3], t = ['#ffffff', '#ffe0b0', '#8fa6c8'][pal]; b.at(x, 0, z).box(M.mur, 0, 0.1, 0, 1.5, 0.2, 1.5, '#4a3526').put(M, 'Sidewalk_Planter', 0, 0, 0, { sx: 0.92, sy: 0.92, sz: 1 }); b.put(M, f, 0, 0.1, 0, { ry: x + z * 2, sx: 0.86 * s, sy: 0.78 * s, tint: { Leaves_NormalTree: t } });
}
function lampadaire(b, M, x, z) { b.at(x, 0, z).put(M, 'street_lamp_01', 0, 0, 0, { sx: 1.3 }); }
function etal(b, M, x, z, k, A) {
  b.at(x, 0, z, k * 0.6); const c = ['#e2574c', '#3f8f5f', '#3d6fc0'][k % 3];
  if (PK.b_etal) return void b.put(M, 'b_etal', 0, 0, 0, { tint: { equipe: c } });
  for (const [i, j] of [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]]) b.box(M.bois, i, 1.25, j, 0.1, 2.5, 0.1, '#e9d6b2');
  b.box(M.bois, 0, 0.8, 0, 2.7, 0.12, 1.9, '#c79a62').box(M.bois, 0, 0.4, 0, 2.5, 0.7, 1.7, '#a87a48');
  b.box(M.store, 0, 2.72, -0.52, 1.25, 0.06, 3.1, c, 0, Math.PI / 2, 0.42).box(M.store, 0, 2.72, 0.52, 1.25, 0.06, 3.1, c, 0, Math.PI / 2, -0.42);
  for (let i = 0; i < 6; i++) { const px = -0.9 + (i % 3) * 0.9, pz = i < 3 ? -0.45 : 0.45; b.put(M, 'plastic_crate_02', px, 0.88, pz, { sx: 1.55, sy: 0.95, sz: 1.7 }); for (let j = 0; j < 7; j++) b.add(ball, M.mur, px + (nz(i * 9 + j) - 0.5) * 0.55, 1.16, pz + (nz(i * 5 + j * 3) - 0.5) * 0.5, 0.22, 0.22, 0.22, ['#e0483c', '#f0a02c', '#7fb83c', '#f2d13c', '#8a4fae', '#e9e0c8'][i]); }
}

// construit un quartier ; renvoie { group, update(dt, clock), lamps (positions des lampes), dispose }
// carrosseries des voitures garées : blanches, chacune prend sa teinte
const AUTO = (c) => (PK['b_' + c] ? 'b_' + c : c), TEINTE = /^(body (dark|grey)|equipe)/;
const carMats = (M) => { if (!M.cars) { M.cars = {}; for (const c of ['citadine', 'berline', 'suv']) for (const { mat } of PK[AUTO(c)]) M.cars[mat.name] ??= mat.userData.piece ? mat : new THREE.MeshStandardMaterial({ color: /^body (dark|grey)/.test(mat.name) ? '#ffffff' : mat.name === 'windows' ? '#1d2a38' : mat.name === 'rear lights' ? '#c01818' : mat.color, roughness: mat.name === 'tires' ? 0.9 : 0.25, metalness: 0.1 }); } return M.cars; };
export function buildQuartier(q) {
  const group = new THREE.Group(), A = AIRS[q], M = mats(A), b = new Batch(), signs = new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.6, ...(A.nuit ? { emissive: '#ffffff', emissiveIntensity: 0.35 } : {}) }); if (A.nuit) signs.emissiveMap = signs.map;
  M.vide = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1, color: '#dff0ff', depthWrite: false }); M.vide.userData.noShadow = true;
  const lamps = [], tick = [];
  // ---- sols
  const sol = (n, w, d, x, z, y, m, tint = '#ffffff', gain = 1, o = {}) => { const T = SOLS[n], c = new THREE.Color(tint).multiplyScalar(gain), g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / m, uv.getY(i) * d / m); const me = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.d, normalMap: T.n, roughnessMap: T.a, aoMap: T.a, color: c, roughness: 1, ...o })); me.rotation.x = -Math.PI / 2; me.position.set(x, y, z); me.receiveShadow = true; group.add(me); return me; };
  const wet = A.nuit ? { roughness: 0.42, metalness: 0.15 } : {};
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.8, transparent: true, opacity: 0.92, ...wet }); paint.userData.noShadow = true;
  const line = (x, z, w, d, c = '#f4f1e8') => b.at().add(plane, paint, x, 0.016, z, w, d, 1, c, -Math.PI / 2);
  if (q === 0) {
    sol('bitume', 24, 100, 0, -28, 0, 7, '#c9cfdc', 0.72);
    for (const s of [-1, 1]) { sol('trottoir', 5.2, 100, s * 14.6, -28, 0.05, 3.2, '#fff4e2', 1.7); b.at().box(M.pierre, s * 12.05, 0.045, -28, 0.26, 0.15, 100, '#d9d2c4'); }
    for (let z = -74; z < 2; z += 5) for (const x of [-4, 4]) line(x, z, 0.16, 2.6);
    for (let x = -10.8; x < 11; x += 1.35) line(x, -8, 0.72, 3);
    for (const [x, z] of [[-2.5, -3], [5.5, -17], [-6, -24]]) b.at().put(M, 'Prop_ManholeCover', x, 0.005, z); for (let z = -26; z < 6; z += 9) for (const s of [-1, 1]) b.at().put(M, 'Prop_Drain', s * 11.5, -0.015, z);
    for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, c = AUTO(['citadine', 'berline', 'suv'][(nz(i * 5) * 3) | 0]), p = ['#d8453c', '#e9e7e0', '#3f6ea8', '#4a4d55', '#e3b23c', '#5f8f6a'][(nz(i * 9) * 6) | 0], t = {}; for (const { mat } of PK[c]) if (TEINTE.test(mat.name)) t[mat.name] = p; b.at().put({ v: carMats(M) }, c, s * 10.6, 0, -42 - (i >> 1) * 5.6 - nz(i) * 0.8, { ry: s > 0 ? Math.PI : 0, tint: t }); }
  } else if (q === 1) sol('paves', 33, 100, 0, -28, 0, 3.4, '#ffeeda', 1.75);
  else {
    sol('quai', 33, 100, 0, -28, 0, 3.6, '#c9d4f2', 1.15, wet);
    for (let z = -60; z < 14; z += 7) line(-13, z, 0.2, 4, '#c9b45a');
  }
  // la place derrière la ligne, et la ligne elle-même
  sol('place', 33, 14, 0, MAP.LINE_Z + 7.2, 0.012, 4, ['#fff2de', '#ffe2c4', '#b9c6ea'][q], [1.75, 1.6, 2.6][q], wet);
  for (let x = -15; x <= 15; x += 1.5) line(x, MAP.LINE_Z, 0.95, 0.24, '#ffcf33');
  // ---- immeubles : deux côtés (un seul sur les quais), et le fond
  const side = (s, z0, z1, seed) => { let z = z1, k = seed; while (z > z0) { const n = 5 + ((nz(k * 3.7) * 3) | 0), len = n * 2; if (s < 0) b.at(-16.2, 0, z - len); else b.at(16.2, 0, z, Math.PI); immeuble(b, M, n, k, A, signs, group); z -= len + 0.02; k++; } };
  side(-1, -70, 24, 3 + q * 4); if (q !== 2) side(1, -70, 24, 11 + q * 5);
  if (q === 1) { b.at(-14, 0, -44, -Math.PI / 2); immeuble(b, M, 7, 31, A, signs, group); b.at(0.2, 0, -44, -Math.PI / 2); immeuble(b, M, 7, 34, A, signs, group); }
  if (q === 0) { // au bout de l'avenue, une porte monumentale
    b.at(0, 0, -72); const c = '#efe0c2', d = '#fff6e2'; for (const s of [-1, 1]) b.box(M.mur, s * 6, 6, 0, 4.4, 12, 5, c).box(M.mur, s * 6, 0.6, 0, 5, 1.2, 5.6, d); b.box(M.mur, 0, 13, 0, 16.4, 3.4, 5, c).box(M.mur, 0, 11.4, 0, 17, 0.5, 5.5, d).box(M.mur, 0, 14.9, 0, 17.4, 0.6, 5.8, d).box(M.mur, 0, 16.2, 0, 12, 2, 4, c); b.add(cyl, M.mur, 0, 10.6, 0, 7.8, 5.02, 3.2, c, Math.PI / 2);
  }
  // la préfecture, derrière la grille
  { b.at(0, 0, 32); const c = ['#f0e4cd', '#e8c9a4', '#5f6784'][q], d = ['#fff8ea', '#f6dfc0', '#7b84a3'][q]; b.box(M.mur, 0, 6, 0, 34, 12, 8, c).box(M.mur, 0, 12.4, -0.2, 35, 0.9, 9, d).box(M.mur, 0, 0.35, -5.6, 26, 0.7, 3.4, d).box(M.mur, 0, 10.6, -5.2, 24, 1.1, 2.6, d); for (let i = -5; i <= 5; i++) b.add(cyl, M.mur, i * 2.2, 5.4, -5.2, 0.95, 9.6, 0.95, d); for (let i = -4; i <= 4; i++) b.box(A.nuit ? M.allume : M.vitre, i * 3.4, 6.4, -4.05, 1.5, 3, 0.1, A.nuit ? '#ffcf80' : '#5b7d9c');
    for (const x of [-12, 0, 12]) { b.add(cyl, M.metal, x, 15.5, -3.8, 0.1, 5.6, 0.1, '#e9e9ee'); ['#2b4fa8', '#ffffff', '#d3343f'].forEach((f, i) => b.box(M.mur, x + 0.35 + i * 0.6, 17.3, -3.8, 0.6, 1.2, 0.05, f)); } }
  // barrières de la grille
  for (let x = -15; x < 15; x += 2.06) { b.at(x + 1, 0, MAP.GATE_Z + 0.7).box(M.metal, 0, 1.08, 0, 2, 0.07, 0.07, '#dfe5ec').box(M.metal, 0, 0.28, 0, 2, 0.06, 0.06, '#dfe5ec'); for (const s of [-0.97, 0.97]) b.box(M.metal, s, 0.56, 0, 0.07, 1.12, 0.07, '#dfe5ec').box(M.metal, s, 0.04, 0, 0.1, 0.07, 0.8, '#dfe5ec'); for (let i = -4; i <= 4; i++) b.box(M.metal, i * 0.21, 0.68, 0, 0.035, 0.8, 0.035, '#dfe5ec'); }
  // ---- décor qui arrête (les obstacles du moteur) et décor qui habille
  for (const o of QUARTIERS[q].obs) {
    if (o.k === 'arbre') arbre(b, M, o.x, o.z, 1, q);
    else if (o.k === 'etal') etal(b, M, o.x, o.z, Math.abs(Math.round(o.z)), A);
    else if (o.k === 'caisses') b.at(o.x, 0, o.z, 0.4).put(M, 'wooden_crate_02', -0.32, 0, 0, { sx: 1.15 }).put(M, 'wooden_crate_02', 0.34, 0, 0.1, { sx: 1.15, ry: -0.15 }).put(M, 'plastic_crate_02', 0, 0.52, 0.2, { sx: 1.4, ry: 0.5 }).put(M, 'wine_barrel_01', 0.05, 0, -0.85, { sx: 0.95 });
    else if (o.k === 'conteneur' && PK.b_conteneur) b.at(o.x, 0, o.z).put(M, 'b_conteneur', 0, 0, 0, { tint: { equipe: o.x < 0 ? '#c4553a' : '#3a83a8' } });
    else if (o.k === 'conteneur') { const c = o.x < 0 ? '#b5452f' : '#2f6f8f'; b.at(o.x, 0, o.z).box(M.metal, 0, 1.35, 0, 2.5, 2.5, 3.4, c).box(M.metal, 0, 0.1, 0, 2.6, 0.2, 3.5, '#20242e').box(M.metal, 0, 2.62, 0, 2.62, 0.12, 3.52, c); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) b.box(M.metal, s * 1.27, 1.35, -1.5 + i * 0.272, 0.09, 2.3, 0.13, c); for (const s of [-1, 1]) for (const k of [-0.75, -0.25, 0.25, 0.75]) b.box(M.metal, k, 1.35, s * 1.74, 0.06, 2.3, 0.06, '#cfd4de'); for (const [x, z] of [[-1.25, -1.7], [1.25, -1.7], [-1.25, 1.7], [1.25, 1.7]]) b.box(M.metal, x, 1.35, z, 0.16, 2.6, 0.16, c); }
    else if (o.k === 'kiosque' && PK.b_kiosque) b.at(o.x, 0, o.z).put(M, 'b_kiosque', 0, 0, 0);
    else if (o.k === 'kiosque') { b.at(o.x, 0, o.z).add(cyl, M.bois, 0, 1.35, 0, 2.6, 2.7, 2.6, '#1f5c46').add(cyl, M.metal, 0, 2.8, 0, 3.3, 0.22, 3.3, '#17442f').add(ball, M.metal, 0, 2.9, 0, 2.6, 1.7, 2.6, '#1f5c46').add(cone, M.metal, 0, 4, 0, 0.3, 0.7, 0.3, '#e2b84a').box(M.allume, 0, 1.6, 1.24, 1.5, 0.9, 0.12, '#ffe6b0').box(M.bois, 0, 1.05, 1.42, 1.7, 0.1, 0.5, '#e9d6b2'); for (let i = 0; i < 8; i++) b.box(M.mur, -0.7 + (i % 4) * 0.46, i < 4 ? 0.8 : 0.4, 1.36, 0.36, 0.34, 0.04, ['#e0483c', '#3d6fc0', '#f2d13c', '#ffffff', '#7fb83c'][i % 5], -0.2); }
    else if (o.k === 'colonne') { if (PK.b_colonne) b.at(o.x, 0, o.z).put(M, 'b_colonne', 0, 0, 0); else b.at(o.x, 0, o.z).add(cyl, M.bois, 0, 0.3, 0, 1.95, 0.6, 1.95, '#1f5c46').add(cyl, M.bois, 0, 3.5, 0, 2, 0.5, 2, '#1f5c46').add(ball, M.metal, 0, 3.75, 0, 1.75, 1.3, 1.75, '#1f5c46').add(cone, M.metal, 0, 4.7, 0, 0.3, 0.8, 0.3, '#e2b84a'); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 2.8, 24, 1, true), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex((g, w, h) => POSTERS.forEach(([t, s, c], i) => { const x = i * w / 4, W = w / 4; g.fillStyle = c; g.fillRect(x, 0, W, h); g.strokeStyle = '#fff3d6'; g.lineWidth = 8; g.strokeRect(x + 12, 12, W - 24, h - 24); g.fillStyle = '#fff3d6'; g.textAlign = 'center'; let z = 60; g.font = `${z}px ${TXT}`; while (g.measureText(t).width > W - 50) g.font = `${--z}px ${TXT}`; g.fillText(t, x + W / 2, h * 0.36); g.font = `600 24px "Barlow Semi Condensed", sans-serif`; g.fillText(s, x + W / 2, h * 0.48); g.beginPath(); g.arc(x + W / 2, h * 0.72, 44, 0, 7); g.fill(); }), 1024, 512) })); m.position.set(o.x, 1.95, o.z); m.castShadow = true; group.add(m); tick.push((dt) => { m.rotation.y += dt * 0.12; }); }
    else if (o.k === 'fontaine' && PK.b_fontaine) b.at(o.x, 0, o.z).put(M, 'b_fontaine', 0, 0, 0).add(cyl, M.eau, 0, 0.56, 0, 4.42, 0.1, 4.42, '#5fc6e8').add(cyl, M.eau, 0, 1.96, 0, 1.95, 0.06, 1.95, '#8fdcf2');
    else if (o.k === 'fontaine') { b.at(o.x, 0, o.z).add(cyl, M.pierre, 0, 0.35, 0, 5, 0.7, 5, '#e9d3b4').add(cyl, M.eau, 0, 0.66, 0, 4.4, 0.12, 4.4, '#5fc6e8').add(cyl, M.pierre, 0, 1.1, 0, 0.7, 1.5, 0.7, '#e9d3b4').add(cyl, M.pierre, 0, 1.9, 0, 2.1, 0.22, 2.1, '#f4e3c8').add(cyl, M.eau, 0, 2, 0, 1.8, 0.1, 1.8, '#5fc6e8').add(cyl, M.pierre, 0, 2.4, 0, 0.4, 0.9, 0.4, '#e9d3b4'); b.add(ball, M.metal, 0, 3.1, 0, 0.75, 0.75, 0.75, '#e2b84a'); }
    else if (o.k === 'plot' && PK.b_plot) b.at(o.x, 0, o.z).put(M, 'b_plot', 0, 0, 0);
    else if (o.k === 'plot') { b.at(o.x, 0, o.z).add(cyl, M.pierre, 0, 0.12, 0, 1.75, 0.24, 1.75, '#8890a5').add(cyl, M.metal, 0, 0.55, 0, 0.75, 0.9, 0.75, '#3a4157').add(cyl, M.metal, 0, 1, 0, 1.15, 0.24, 1.15, '#4a5270').add(cyl, M.metal, 0, 0.62, 0, 0.78, 0.16, 0.78, '#ffcf33'); }
  }
  const lx = q === 2 ? [-14.6, 14.6] : [-11.4, 11.4];
  for (let z = -46; z < 16; z += 11) for (const x of lx) { lampadaire(b, M, x, z + (q === 0 ? 3 : 0)); lamps.push([x, 4.6, z + (q === 0 ? 3 : 0)]); }
  if (q === 0) for (const [x, z] of [[-14.6, -14], [14.6, -3], [-14.6, 6], [14.6, 8]]) b.at(x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2).put(M, 'modular_street_seating', 1.35, 0.05, 0, { sx: 1 });
  if (q !== 2) for (const [x, z, c] of [[-14.7, -2, '#e2574c'], [14.7, -14.5, '#3d6fc0'], [14.7, 11, '#3f8f5f'], [-14.7, -17.5, '#e6a53a']]) b.at(x, 0.05, z).put(M, 'outdoor_table_chair_set_01', 0, 0, 0, { sx: 1.1 }).add(cyl, M.metal, 0.6, 1.3, 0, 0.06, 2.6, 0.06, '#e9d6b2').add(cone, M.store, 0.6, 2.75, 0, 2.5, 0.55, 2.5, c);
  for (const [x, z] of [[-15.6, -6], [15.6, 1], [-15.6, -24], [15.6, -23]]) if (q !== 2 || x < 0) b.at(x, 0.02, z, x < 0 ? Math.PI / 2 : -Math.PI / 2).put(M, 'metal_trash_can', 0, 0, 0).put(M, 'trashbag', 1.2, 0, 0, { sx: 1.3 }).put(M, 'trashbag', 1.7, 0, 0.1, { sx: 1.1, ry: 2 });
  if (q === 2) for (const [x, z, r] of [[-14.8, 1, 1.5], [-14.8, -8, 1.6], [14.4, -9, 1.5], [14.4, 3, 1.4]]) b.at(x, 0, z).put(M, 'concrete_road_barrier', 0, 0, 0, { ry: r, sx: 1.15 });
  if (q !== 0) for (const [x, z] of [[-15.3, 4], [15.2, -9], [-15.3, -12]]) b.at(x, 0, z).put(M, 'planter_box_02', 0, 0, 0, { ry: Math.PI / 2, sx: 1.3 }).put(M, 'Bush_Common_Flowers', 0, 0.55, 0, { sx: 0.42, sy: 0.4, sz: 0.62 });
  if (q === 1) { // guirlandes au-dessus de la place, elles se balancent
    const cols = ['#ffd35c', '#ff7a5c', '#7fe0c0', '#ffffff'], g = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial(), 5 * 26), m = new THREE.Matrix4(), c = new THREE.Color(); let i = 0; const pts = [];
    for (let k = 0; k < 5; k++) for (let j = 0; j < 26; j++) { const u = j / 25, x = -16 + 32 * u, z = -24 + k * 6.5 + Math.sin(u * 3 + k) * 1.5, y = 7.2 - Math.sin(u * Math.PI) * 1.9; pts.push([x, y, z, k]); g.setColorAt(i, c.set(cols[(j + k) % 4])); m.makeScale(0.24, 0.24, 0.24).setPosition(x, y, z); g.setMatrixAt(i++, m); }
    g.frustumCulled = false; group.add(g); const wire = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.flatMap((p, n) => (n % 26 ? [new THREE.Vector3(...pts[n - 1]), new THREE.Vector3(...p)] : []))), new THREE.LineBasicMaterial({ color: '#4a3440' })); group.add(wire);
  }
  if (q === 2) { // le fleuve, le parapet, une péniche, l'autre rive
    b.at(); for (let z = -70; z < 24; z += 3) b.box(M.pierre, 16.2, 0.55, z, 0.7, 1.1, 2.98, nz(z) > 0.5 ? '#6d7690' : '#65708a').box(M.pierre, 16.2, 1.14, z, 0.95, 0.16, 3, '#8790aa');
    const w = new THREE.Mesh(new THREE.PlaneGeometry(70, 130, 1, 1), new THREE.MeshStandardMaterial({ color: '#16264d', roughness: 0.18, metalness: 0.6 })); w.rotation.x = -Math.PI / 2; w.position.set(52, -2.4, -28); group.add(w);
    const gl = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 90), m = new THREE.Matrix4(), c = new THREE.Color(); for (let i = 0; i < 90; i++) gl.setColorAt(i, c.set(nz(i) > 0.4 ? '#ffb95c' : '#7fa4ff')); gl.frustumCulled = false; group.add(gl); const e = new THREE.Euler(-Math.PI / 2, 0, 0), qq = new THREE.Quaternion().setFromEuler(e); let T = 0;
    tick.push((dt) => { T += dt; for (let i = 0; i < 90; i++) { const x = 19 + nz(i * 3) * 34, z = -78 + nz(i * 7) * 95; m.compose(new THREE.Vector3(x + Math.sin(T + i) * 0.3, -2.36, z), qq, new THREE.Vector3(1.5 + nz(i * 11) * 3 + Math.sin(T * 2 + i * 3) * 0.7, 0.13, 1)); gl.setMatrixAt(i, m); } gl.instanceMatrix.needsUpdate = true; });
    b.at(22, -2.4, -12).box(M.bois, 0, 0.8, 0, 4.4, 1.7, 17, '#6b2430').box(M.bois, 0, 1.7, 0, 4.7, 0.18, 17.4, '#e9d6b2').box(M.bois, 0, 2.5, 2, 3.2, 1.5, 8, '#efe3cc'); for (let i = 0; i < 5; i++) b.box(M.allume, -1.63, 2.55, -1 + i * 1.5, 0.05, 0.6, 0.8, '#ffc56b');
    for (let i = 0; i < 22; i++) { const h = 9 + nz(i * 5) * 10; b.at(58 + nz(i) * 6, -2, -74 + i * 4.6).box(M.mur, 0, h / 2, 0, 8, h, 4.4, '#1b2546'); for (let k = 0; k < 8; k++) if (nz(i * 13 + k) > 0.45) b.box(M.allume, -4.05, 2 + (k % 4) * 2.2, k < 4 ? -1 : 1, 0.05, 0.9, 0.8, '#ffc56b'); }
  }
  b.build(group);
  // la nuit : flaques de lumière sous les lampes
  if (A.nuit || q === 1) { const t = canvasTex((g, w) => { const l = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); l.addColorStop(0, 'rgba(255,205,120,.75)'); l.addColorStop(0.45, 'rgba(255,180,90,.25)'); l.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = l; g.fillRect(0, 0, w, w); }, 128), pm = new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: A.nuit ? 0.42 : 0.25 }), I = new THREE.InstancedMesh(plane, pm, lamps.length), m = new THREE.Matrix4(); lamps.forEach(([x, , z], i) => I.setMatrixAt(i, m.makeRotationX(-Math.PI / 2).scale(new THREE.Vector3(11, 11, 1)).setPosition(x * 0.9, 0.03, z))); I.frustumCulled = false; I.renderOrder = 1; group.add(I); }
  return { group, A, lamps, update(dt) { for (const f of tick) f(dt); }, dispose() { group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && ![box, cyl, cone, ball, plane, leaf].includes(o.geometry)) o.geometry.dispose(); if (o.material) { for (const m of [].concat(o.material)) { m.map && m.map.dispose(); m.dispose(); } } }); } };
}
export const SHAPES = { box, cyl, cone, ball, plane, leaf };
