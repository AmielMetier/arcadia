// Le défilé du sous-sol VIP : podium, fond de scène, premier rang, et les modèles qui défilent en boucle.
// Chacune sort des coulisses, descend le podium, s'arrête au bout, puis remonte de l'autre côté ; après les passages, le final :
// toutes ensemble, en file, un arrêt face au public, puis retour. Leur horloge avance toute seule :
// ni les bouquets, ni les applaudissements, ni le départ d'un joueur ne la touchent.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { catwalk } from './vie.js';
import { LIGHT, stageLit, skirtMat, fuse, PLUME } from './danse.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, PACE = 1.214 * 1.06; // pas de la marche filmée, un peu pressé
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const GAP = 7.6; // secondes entre deux sorties

// ------------------------------------------------------------------ la collection
// r : rayon de la jupe selon la hauteur (0 à la taille, 1 à l'ourlet) ; long : longueur ; folds : plis ; train : traîne derrière
// open : ouverture devant (surjupe portée sur un pantalon)
const CUTS = {
  fendue: { long: 0.88, folds: 12, deep: 0.024, r: (k) => 0.16 + 0.07 * ease(k / 0.16) + 0.2 * Math.pow(k, 1.15), train: 0.62, open: 1.56 },
  voile: { long: 0.92, folds: 14, deep: 0.026, r: (k) => 0.162 + 0.075 * ease(k / 0.16) + 0.24 * Math.pow(k, 1.1), train: 0.82, open: 1.62 },
};
// dix tenues cousues : rien n'est peint sur le tissu ; sewn : couleur des galons, matter : dentelle (paillettes sinon)
const LOOKS = [
  { code: 'd04', color: '#9e0d28', rough: 0.34, sequin: 1, wings: '#f7dce2', choker: '#ffe2a8', jewel: '#ffe2a8', couture: { shine: 2, sewn: '#e8bf72', boot: '#4f0815', tone: [1.04, 1.0, 0.98], hair: [1.14, 1.12, 1.08] }, gait: { sway: 1.52, hand: 1, chin: 0.03, first: 1, shift: 0.55, pace: 1.0 } }, // 1. Rubis & ailes rose poudré : haut court et short pailletés, galons d'or, bottes bordeaux
  { code: 'd03', cut: 'fendue', color: '#14111a', rough: 0.34, sequin: 1, hem: true, choker: '#f2d085', jewel: '#f2d085', couture: { shine: 2, sewn: '#d9b056', glove: '#100d14', tone: [0.96, 0.9, 0.86], hair: [0.58, 0.55, 0.58] }, gait: { sway: 1.56, hand: -1, chin: 0.03, first: -1, shift: 0.6, pace: 1.02 } }, // 2. Noir & or : haut court et mini-jupe pailletés, longue traîne ouverte, gants longs
  { code: 'd04', color: '#d4a64a', rough: 0.32, sequin: 1, stole: '#f7ead0', belt: '#ffe28a', jewel: '#fff2cf', couture: { shine: 2, sewn: '#fff0c4', boot: '#efe2c9', tone: [1.02, 0.92, 0.82], hair: [1.06, 0.92, 0.72] }, gait: { sway: 1.48, hand: 0, chin: 0.02, first: 1, shift: 0.58, pace: 0.99 } }, // 3. Or : haut court et short pailletés, chaîne de taille, bottes et boa ivoire
  { code: 'd03', color: '#142d75', rough: 0.34, sequin: 1, choker: '#dce8ff', jewel: '#dce8ff', couture: { shine: 2, sewn: '#cfdcf2', glove: '#0c1c4a', tone: [1.04, 0.98, 0.95], hair: [1.22, 0.84, 0.64] }, gait: { sway: 1.54, hand: -1, chin: 0.04, first: -1, shift: 0.52, pace: 1.03 } }, // 4. Saphir : haut court et mini-jupe pailletés, galons d'argent, gants longs
  { code: 'd04', color: '#0c5944', rough: 0.34, sequin: 1, hat: true, jewel: '#e0fff5', couture: { shine: 2, sewn: '#e2c27a', boot: '#111015', glove: '#073025', tone: [1.03, 0.97, 0.93], hair: [1.22, 0.68, 0.46] }, gait: { sway: 1.5, hand: 1, chin: 0.02, first: 1, shift: 0.62, pace: 1.01 } }, // 5. Émeraude : haut court et short pailletés, bottes noires vernies, gants longs & capeline
  { code: 'd03', cut: 'voile', color: '#ebd9c2', rough: 0.32, sequin: 1, hem: true, wings: '#fff4e6', tiara: '#f0c86e', choker: '#fff2d2', jewel: '#fff2d2', couture: { shine: 2, sewn: '#e2b866', boot: '#ebd9c2', tone: [1.0, 0.96, 0.92], hair: [0.85, 0.78, 0.74] }, gait: { sway: 1.55, hand: 0, chin: 0.03, first: -1, shift: 0.6, pace: 0.98 } }, // 6. Final : haut court et mini-jupe cousus, pailletés blanc perle, galons d'or, traîne ouverte, ailes ivoire & diadème
  { code: 'd04', color: '#e68aa8', rough: 0.32, sequin: 1, wings: '#fff0f5', belt: '#ffe2a8', choker: '#ffe2a8', jewel: '#ffe2a8', couture: { shine: 2, sewn: '#f0cf96', boot: '#f2e6dc', tone: [1.05, 1.01, 0.99], hair: [1.16, 1.12, 1.06] }, gait: { sway: 1.56, hand: 1, chin: 0.02, first: 1, shift: 0.54, pace: 1.0 } }, // 7. Haut court et short taille haute cousus, pailletés rose poudré, galons d'or, chaîne de taille, bottes ivoire & ailes blanc rosé
  { code: 'd03', color: '#100d14', rough: 0.32, sequin: 1, choker: '#f0c86e', jewel: '#f0c86e', couture: { shine: 2, sewn: '#f0c86e', matter: 'dentelle', glove: '#0d0a10', tone: [0.95, 0.89, 0.84], hair: [0.52, 0.5, 0.54] }, gait: { sway: 1.58, hand: -1, chin: 0.03, first: -1, shift: 0.58, pace: 1.02 } }, // 8. Noir & or : haut court et mini-jupe en dentelle brodée doublée, gants longs
  { code: 'd04', color: '#b80f2e', rough: 0.32, sequin: 1, stole: '#ffdbe2', jewel: '#ffe0a8', couture: { shine: 2, sewn: '#f2cf90', matter: 'dentelle', boot: '#111015', tone: [1.03, 0.96, 0.91], hair: [1.26, 0.66, 0.42] }, gait: { sway: 1.54, hand: 1, chin: 0.02, first: 1, shift: 0.56, pace: 1.01 } }, // 9. Rouge : haut court et short en dentelle brodée doublée, boa & bottes noires vernies
  { code: 'd03', cut: 'voile', color: '#e6cfa8', rough: 0.3, sequin: 1, hem: true, belt: '#ffe28a', tiara: '#f0c86e', jewel: '#fff2cf', couture: { shine: 2, sewn: '#fff0d0', matter: 'dentelle', tone: [1.02, 0.93, 0.84], hair: [1.12, 0.88, 0.66] }, gait: { sway: 1.56, hand: 0, chin: 0.03, first: -1, shift: 0.6, pace: 0.99 } }, // 10. Champagne : haut court et mini-jupe en dentelle brodée doublée, chaîne de taille, traîne ouverte & diadème
];
for (const K of LOOKS) {
  if (K.code === 'd01' || K.code === 'd03') K.top = 0.05;
  K.fit = { choker: [0.03, 0.032, 0.25], tiara: [0.132, 0.05, -0.08], jewel: [0.04, 0.026, 0] };
}

const TOP = 0.13;
// taille : contour du corps à la ceinture et aux hanches (angle, hauteur), mesuré sur le modèle ; la jupe en part, au lieu de flotter autour
const NA = 36, NY = 8, DY = 0.035;
function waistOf(p, top = TOP) {
  const R = new Float32Array(NA * NY), v = new V3(), hip = p.root.worldToLocal(new V3().setFromMatrixPosition(p.bones.Pelvis.matrixWorld)), mine = /Pelvis|Spine|Thigh/;
  p.near.traverse((o) => {
    if (!o.isSkinnedMesh) return; const n = o.geometry.attributes, names = o.skeleton.bones.map((b) => mine.test(b.name));
    for (let i = 0; i < n.position.count; i++) {
      let best = 0, bone = 0; for (let q = 0; q < 4; q++) { const w = n.skinWeight.getComponent(i, q); if (w > best) { best = w; bone = n.skinIndex.getComponent(i, q); } } if (!names[bone]) continue;
      o.getVertexPosition(i, v); o.localToWorld(v); p.root.worldToLocal(v).sub(hip);
      const y = Math.round((top - v.y) / DY); if (y < -1 || y > NY) continue;
      const a = Math.round((Math.atan2(v.x, v.z) / TAU + 1) * NA) % NA, r = Math.hypot(v.x, v.z);
      for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const yy = y + e; if (yy < 0 || yy >= NY) continue; const k = yy * NA + (a + f + NA) % NA; if (r > R[k]) R[k] = r; }
    }
  });
  return (an, y) => { const u = (an / TAU + 1) * NA % NA, a = Math.floor(u), f = u - a, yy = Math.min(NY - 1, Math.max(0, y / DY)), b = Math.floor(yy), g = yy - b, at = (q, s) => R[Math.min(NY - 1, q) * NA + (s % NA)]; return (at(b, a) * (1 - f) + at(b, a + 1) * f) * (1 - g) + (at(b + 1, a) * (1 - f) + at(b + 1, a + 1) * f) * g; };
}
// couture (modèles à vraie peau) : tour de taille et part de la colonne lus sur le modèle au repos ; la ceinture bouge alors exactement comme la peau
const SEW = ['Pelvis', 'Spine'];
function sewOf(p, top) {
  const o = p.near, B = o.skeleton.bones, inv = SEW.map((n) => o.skeleton.boneInverses[B.findIndex((b) => b.name === n)]), hip = new V3().setFromMatrixPosition(inv[0].clone().invert());
  const nx = 48, ny = 26, dy = 0.0125, at = B.map((b) => ['Pelvis', 'L_Thigh', 'R_Thigh', 'Spine'].indexOf(b.name)), n = o.geometry.attributes, v = new V3(); let R = new Float32Array(nx * ny); const up = new Float32Array(ny), many = new Float32Array(ny);
  for (let i = 0; i < n.position.count; i++) {
    v.fromBufferAttribute(n.position, i).applyMatrix4(o.bindMatrix).sub(hip); const y = (top - v.y) / dy; if (y < -1.5 || y > ny) continue;
    let sum = 0, back = 0; for (let q = 0; q < 4; q++) { const b = at[n.skinIndex.getComponent(i, q)], w = n.skinWeight.getComponent(i, q); if (b >= 0) sum += w; if (b === 3) back += w; } if (sum < 0.9) continue;
    const a = (Math.atan2(v.x, v.z) / TAU + 1) * nx, r = Math.hypot(v.x, v.z);
    for (let e = Math.max(0, Math.ceil(y - 1.2)); e <= Math.min(ny - 1, y + 1.2); e++) { const g = 1 / (0.1 + (e - y) ** 2); up[e] += back / sum * g; many[e] += g; if (Math.abs(e - y) < 0.75) for (let f = Math.ceil(a - 0.8); f <= a + 0.8; f++) { const k = e * nx + f % nx; if (r > R[k]) R[k] = r; } }
  }
  for (let t = 0; t < 12; t++) R = R.map((r, k) => { if (r) return r; const y = Math.floor(k / nx), a = k % nx; let sum = 0, c = 0; for (const [e, f] of [[y, a - 1], [y, a + 1], [y - 1, a], [y + 1, a]]) { const q = e < 0 || e >= ny ? 0 : R[e * nx + (f + nx) % nx]; if (q) { sum += q; c++; } } return c ? sum / c : 0; }); // cases sans point du modèle : la moyenne des voisines
  for (let t = 0; t < 6; t++) R = R.map((r, k) => { const y = Math.floor(k / nx), a = k % nx, g = (e, f) => R[Math.max(0, Math.min(ny - 1, e)) * nx + (f + nx) % nx], m = (2 * r + g(y, a - 1) + g(y, a + 1) + g(y - 1, a) + g(y + 1, a)) / 6; return Math.max(m, r - 0.0015); }); // tissu tendu : les creux sont lissés, il ne rentre jamais dans le corps
  const waist = (an, fall) => { const u = (an / TAU + 1) * nx % nx, a = Math.floor(u), f = u - a, yy = Math.min(ny - 1.001, Math.max(0, fall / dy)), b = Math.floor(yy), g = yy - b, k = (e, s) => R[e * nx + s % nx]; return (k(b, a) * (1 - f) + k(b, a + 1) * f) * (1 - g) + (k(b + 1, a) * (1 - f) + k(b + 1, a + 1) * f) * g; };
  waist.sew = (fall) => { const y = Math.min(ny - 1.001, Math.max(0, fall / dy)), b = Math.floor(y), g = y - b; return up[b] / (many[b] || 1) * (1 - g) + up[b + 1] / (many[b + 1] || 1) * g; };
  waist.bind = inv.map((m) => m.clone().multiply(new THREE.Matrix4().makeTranslation(hip.x, hip.y, hip.z))); return waist;
}
// ceinture cousue : un galon plat, fermé tout autour de la taille, bords repliés ; la jupe en sort
const BAND = [[-0.003, -0.003], [-0.004, 0.006], [-0.003, 0.0075], [0.013, 0.008], [0.028, 0.0085], [0.029, 0.007], [0.028, 0]];
function skirtGeo(c, hem, waist, top = TOP) {
  const na = 72, nt = 26, pos = [], col = [], uv = [], idx = [], sew = [], own = !!waist.sew;
  for (let t = 0; t <= nt; t++) for (let a = 0; a <= na; a++) {
    const k = t / nt, o = (c.open || 0) * (0.75 + 0.35 * k), an = o + a / na * (TAU - 2 * o), fold = Math.cos(an * c.folds + Math.sin(an * 3) * 0.6), back = Math.max(0, -Math.cos(an));
    const len = c.asym ? c.long * (0.28 + 0.72 * (0.5 - 0.5 * Math.sin(an - 0.4))) : c.long;
    const r = c.r(k) + fold * c.deep * ease(k * 2.2) + c.train * back * back * Math.pow(k, 3.5);
    const sx = Math.sin(an) * r, sz = Math.cos(an) * r * (0.84 + 0.16 * k), fall = k * len, on = waist(Math.atan2(sx, sz), fall) + (own ? 0.003 + 0.016 * ease((fall - 0.02) / 0.1) : 0.007 + 0.012 * ease(fall / 0.1)), free = Math.hypot(sx, sz);
    const fit = ease(fall / 0.2), q = Math.max(on, on + (free - on) * fit) / free; // cousue à la taille, puis elle s'évase
    pos.push(sx * q, top - fall, sz * q); uv.push(a / na * 6, k * 3);
    const sh = 0.5 + 0.5 * (fold * 0.5 + 0.5) + 0.1 * (1 - k), g = (hem && k > 0.965) || (k < 0.04 && !own); if (own) sew.push(waist.sew(fall));
    col.push(...(g ? (hem ? [2.2, 1.5, 0.7] : [0.6, 0.6, 0.6]) : [sh, sh, sh]));
  }
  for (let t = 0; t < nt; t++) for (let a = 0; a < na; a++) { const i = t * (na + 1) + a, j = i + na + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
  if (own) {
    const i0 = pos.length / 3, nb = BAND.length;
    BAND.forEach(([fall, out], t) => { for (let a = 0; a <= na; a++) { const an = a / na * TAU, r = waist(an, fall) + out, sh = t < 2 || t > 4 ? 0.7 : 1; pos.push(Math.sin(an) * r, top - fall, Math.cos(an) * r); uv.push(a / na * 6, t * 0.01); sew.push(waist.sew(fall)); col.push(...(hem ? [2.2, 1.5, 0.7] : [0.6, 0.6, 0.6]).map((x) => x * sh)); } });
    for (let t = 0; t < nb - 1; t++) for (let a = 0; a < na; a++) { const i = i0 + t * (na + 1) + a, j = i + na + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
  }
  const g = geoOf(pos, col, uv, idx); if (own) g.setAttribute('sew', new THREE.Float32BufferAttribute(sew, 1)); return g;
}
function geoOf(pos, col, uv, idx) {
  const g = new THREE.BufferGeometry();
  for (const [n, a, s] of [['position', pos, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  g.setIndex(idx); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new V3(0, -0.4, 0), 1.3);
  return g;
}
// cape : accrochée aux épaules, ouverte devant, elle tombe jusqu'au mollet
function capeGeo() {
  const na = 40, nt = 16, pos = [], col = [], uv = [], idx = [];
  for (let t = 0; t <= nt; t++) for (let a = 0; a <= na; a++) {
    const k = t / nt, an = Math.PI + (a / na - 0.5) * 3.5, fold = Math.cos(a / na * TAU * 7);
    const r = 0.13 + 0.1 * ease(k / 0.12) + 0.19 * k + fold * 0.02 * ease(k * 3);
    pos.push(Math.sin(an) * r * 1.12, -k * 1.12, Math.cos(an) * r * 0.9 - 0.02); uv.push(a / na * 4, k * 3);
    const sh = 0.5 + 0.25 * (fold + 1); col.push(sh, sh, sh);
  }
  for (let t = 0; t < nt; t++) for (let a = 0; a < na; a++) { const i = t * (na + 1) + a, j = i + na + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
  return geoOf(pos, col, uv, idx);
}
// étole de plumes : posée sur les épaules, elle retombe devant de chaque côté
function stoleGeo() {
  const parts = [], q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 96; i++) {
    const u = (i + r()) / 96 * 2 - 1, fall = Math.max(0, Math.abs(u) - 0.8) / 0.2, an = Math.PI + Math.min(1, Math.abs(u) / 0.8) * Math.sign(u) * 2.35; // tour des épaules, puis les pans
    const len = 0.13 + r() * 0.05, g = new THREE.PlaneGeometry(0.075, len, 1, 3); g.translate(0, -len / 2, 0); g.scale(1, -1, 1); g.translate(0, -len, 0);
    const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const d = -p.getY(k) / len; p.setZ(k, 0.035 * Math.sin(d * 2.6)); } g.computeVertexNormals();
    e.set(-0.5 - r() * 0.5, an + (r() - 0.5) * 1.1, (r() - 0.5) * 0.9);
    parts.push({ geo: g, m: new THREE.Matrix4().compose(new V3(Math.sin(an) * (0.185 - fall * 0.03), 0.02 - 0.05 * Math.abs(u) - fall * 0.07 + (i % 3) * 0.022, Math.cos(an) * 0.12 + fall * 0.015), q.setFromEuler(e), new V3(1, 1, 1)) });
  }
  const g = fuse(parts); g.boundingSphere = new THREE.Sphere(new V3(), 0.7); return g;
}
// plume de vol : une vraie forme de plume (bout arrondi, tige fine, barbes serrées en biais, quelques fentes, duvet à la base)
const QUILL = (() => { let t = null; return () => {
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), H = 512, cx = (y) => 128 + 14 * Math.sin((1 - y / H) * 1.7);
  let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.lineCap = 'round';
  const wide = (k, d) => (d < 0 ? 74 : 96) * Math.pow(Math.min(1, k / 0.22), 0.7) * Math.pow(Math.max(0, 1 - Math.pow(k, 5.5)), 0.6); // k : 0 à la base, 1 au bout
  for (const d of [-1, 1]) { const cut = [0.35 + r() * 0.1, 0.6 + r() * 0.12, 0.8 + r() * 0.06]; for (let i = 0; i < 620; i++) {
    const k = i / 620 * 0.97, y = H - 6 - k * (H - 34), w = wide(k, d); if (cut.some((q) => k > q && k < q + 0.012)) continue; // fentes
    const v = 176 + 52 * k + (r() - 0.5) * 34, down = k < 0.16; g.strokeStyle = `rgba(${v},${v - 3},${v - 9},${down ? 0.6 : 1})`; g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(cx(y), y); g.quadraticCurveTo(cx(y) + d * w * 0.5, y - w * (down ? 0.05 : 0.22), cx(y) + d * w * (0.95 + r() * 0.06), y - w * (down ? r() * 0.5 - 0.3 : 0.42)); g.stroke();
  } }
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f2ead8'); q.addColorStop(1, '#fffdf6'); g.strokeStyle = q; g.lineWidth = 4; g.beginPath(); for (let y = H; y > 30; y -= 8) g.lineTo(cx(y), y); g.stroke();
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}; })();
// grandes ailes de plumes de défilé : trois rangs (longues plumes de vol, moyennes, duvet) qui se recouvrent, chaque plume creusée et courbée
function wingsGeo() {
  const parts = [], q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647 - 0.5;
  for (const side of [-1, 1]) {
    for (const [n, span, len, w, zOff, yOff] of [[19, 1.05, 0.56, 0.135, -0.06, 0.08], [16, 0.98, 0.38, 0.115, -0.04, 0.05], [13, 0.9, 0.23, 0.095, -0.022, 0.02]]) {
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), a = -0.35 + u * 2.15, L = len * (0.68 + 0.52 * Math.sin(u * Math.PI * 0.85)) * (1 + r() * 0.07);
        const g = new THREE.PlaneGeometry(w, L, 2, 5); g.translate(0, L / 2, 0); 
        const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const d = p.getY(k) / L, x = p.getX(k) / w * 2; p.setZ(k, -0.13 * d * d - 0.012 * x * x); p.setX(k, p.getX(k) + side * 0.05 * d * d * L); } g.computeVertexNormals();
        e.set(-0.24 - u * 0.12 + r() * 0.05, side * (0.36 + u * 0.18) + r() * 0.08, -side * (0.45 + a * span * 0.65) + r() * 0.05);
        parts.push({ geo: g, m: new THREE.Matrix4().compose(new V3(side * (0.09 + u * 0.04), yOff + (0.5 - u) * 0.12, zOff - u * 0.03 + (i % 2) * 0.006), q.setFromEuler(e), new V3(1, 1, 1)) });
      }
    }
  }
  const g = fuse(parts); g.boundingSphere = new THREE.Sphere(new V3(0, 0.1, -0.2), 1.0); return g;
}
// collier ras-du-cou bijou, chaîne de taille dorée, diadème du final
const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const stone = (w, h, d = w) => { const g = new THREE.OctahedronGeometry(1); g.scale(w, h, d); return g; }; // pierre taillée : des facettes franches
const chokerGeo = () => { // deux fils fins, une rivière de pierres devant, une goutte au centre
  const parts = [0.0065, -0.0065].map((y) => { const g = new THREE.TorusGeometry(0.058, 0.0022, 6, 40); g.rotateX(Math.PI / 2); return { geo: g, m: at(0, y, 0) }; });
  for (let i = -8; i <= 8; i++) { const a = i * 0.17, k = 1 - Math.abs(i) * 0.05; parts.push({ geo: stone(0.0046 * k, 0.0058 * k, 0.0035), m: at(Math.sin(a) * 0.06, 0, Math.cos(a) * 0.06, a) }); }
  parts.push({ geo: stone(0.0065, 0.0125, 0.0045), m: at(0, -0.022, 0.061) }); return fuse(parts);
};
const beltGeo = () => {
  const ring = new THREE.TorusGeometry(0.164, 0.0045, 8, 40); ring.rotateX(Math.PI / 2); ring.scale(1, 1, 0.84);
  const drop = new THREE.TorusGeometry(0.168, 0.0035, 6, 36, Math.PI * 0.85); drop.rotateX(Math.PI / 2); drop.rotateZ(Math.PI * 0.075); drop.scale(1, 1, 0.86);
  return fuse([{ geo: ring, m: new THREE.Matrix4() }, { geo: drop, m: new THREE.Matrix4().makeRotationX(0.16).setPosition(0, -0.025, 0.01) }]);
};
// chaîne de taille posée sur le vêtement : un rang au bord de la ceinture, un second qui retombe devant
function chainGeo(waist) {
  const ring = (r, drop, a0, a1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const an = a0 + (a1 - a0) * Math.min(i, a1 - a0 > 6 ? 48 : i) / 48, y = drop(an), d = waist(an, 0.13 - y) + r * 0.7; return new V3(Math.sin(an) * d, y, Math.cos(an) * d); })), 72, r, 5);
  return fuse([{ geo: ring(0.004, () => 0.046, 0, TAU), m: new THREE.Matrix4() }, { geo: ring(0.0032, (an) => 0.046 - 0.03 * Math.cos(an / 1.25 * Math.PI / 2) ** 2, -1.25, 1.25), m: new THREE.Matrix4() }]);
}
const tiaraGeo = () => { // un bandeau fin perlé, des volutes et des pierres de plus en plus hautes vers le centre
  const bend = (g) => { g.rotateZ(-Math.PI * 0.125); g.rotateX(-Math.PI / 2 + 0.2); g.scale(1, 1, 1.1); return g; };
  const parts = [bend(new THREE.TorusGeometry(0.092, 0.0038, 6, 44, Math.PI * 1.25)), bend(new THREE.TorusGeometry(0.0935, 0.002, 5, 44, Math.PI * 1.25)).translate(0, 0.009, 0)].map((geo) => ({ geo, m: new THREE.Matrix4() }));
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.17, h = 0.04 * Math.pow(Math.cos(a * 1.15), 1.6) + 0.006, x = Math.sin(a) * 0.094, z = Math.cos(a) * 0.102, big = i % 2 === 0;
    parts.push({ geo: new THREE.CylinderGeometry(0.0011, 0.0016, h, 5), m: at(x, h / 2 + 0.004, z) }, { geo: stone(big ? 0.0055 : 0.0035, big ? 0.0095 : 0.005, 0.0035), m: at(x, h + 0.007, z, a) });
    if (i < 5) { const b = a + 0.085, g = new THREE.TorusGeometry(0.0085, 0.0012, 5, 12, Math.PI); parts.push({ geo: g, m: at(Math.sin(b) * 0.095, 0.008, Math.cos(b) * 0.103, b) }, { geo: stone(0.0026, 0.0032), m: at(Math.sin(b) * 0.095, 0.011, Math.cos(b) * 0.103, b) }); }
  }
  return fuse(parts);
};
// boucles d'oreilles : une goutte sous une perle
const dropGeo = () => fuse([-1, 1].flatMap((s) => [ // un clou, un fil, une pierre en goutte entourée de deux petites
  { geo: stone(0.0048, 0.0048), m: at(s * 0.077, 0, 0) }, { geo: new THREE.CylinderGeometry(0.0009, 0.0009, 0.018, 5), m: at(s * 0.077, -0.011, 0) },
  { geo: stone(0.0068, 0.0135, 0.0055), m: at(s * 0.077, -0.032, 0) }, { geo: stone(0.0026, 0.0036), m: at(s * 0.077, -0.017, 0.004) }, { geo: stone(0.0024, 0.0042), m: at(s * 0.077, -0.049, 0) }]));
const hatGeo = () => new THREE.LatheGeometry([[0, 0.115], [0.06, 0.112], [0.088, 0.095], [0.1, 0.05], [0.104, 0.005], [0.16, -0.012], [0.225, -0.012], [0.27, 0.008], [0.268, 0.014], [0.225, -0.004], [0.16, -0.003], [0.108, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 40);

// métal poli et pierres : trois petites lampes s'y reflètent, facette par facette, et scintillent quand on bouge
const twinkle = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{
  vec3 rr = inverseTransformDirection( reflect( -normalize( vViewPosition ), normal ), viewMatrix );
  float gl = pow( max( 0.0, dot( rr, vec3( 0.48, 0.8, 0.36 ) ) ), 70.0 ) + pow( max( 0.0, dot( rr, vec3( -0.62, 0.66, 0.42 ) ) ), 90.0 ) + pow( max( 0.0, dot( rr, vec3( 0.1, 0.35, 0.93 ) ) ), 120.0 );
  outgoingLight += ( diffuseColor.rgb * 0.5 + 0.5 ) * gl * 1.6;
}
#include <opaque_fragment>`); };
twinkle.key = 'eclat';

export function createDefile(k) {
  const { scene, W, M, std, basic, box, photo, canvasTex, put, round, solid, spot, add, SERIF, CHAIR } = k;
  const st = { t: 0, ex: 0, flowers: [], flash: [] }, H = W.y, L = W.z1 - W.z0, mid = (W.z0 + W.z1) / 2;
  LIGHT.dir.value.set(0.12, 0.72, 0.68).normalize();

  // ---------- le podium : laque ivoire bordée de laiton, bout arrondi, un filet de lumière sous le rebord
  const tread = std({ map: photo('l5_marbre_blanc.jpg', 1, 7), color: '#e9dfd0', roughness: 0.14 }), side = std({ color: '#121016', roughness: 0.22 });
  box(W.half * 2, 0.07, L, tread, 0, H - 0.035, mid); box(W.half * 2 - 0.12, H - 0.07, L, side, 0, (H - 0.07) / 2, mid);
  const cap = new THREE.CylinderGeometry(W.half, W.half, 0.07, 48, 1, false, -Math.PI / 2, Math.PI), drum = new THREE.CylinderGeometry(W.half - 0.06, W.half - 0.06, H - 0.07, 48, 1, true, -Math.PI / 2, Math.PI);
  add(cap, tread, 0, H - 0.035, W.z1); add(drum, side, 0, (H - 0.07) / 2, W.z1);
  const strip = std({ color: '#ffdca0', emissive: '#f0b46a', emissiveIntensity: 1.1, roughness: 0.5 });
  for (const s of [-1, 1]) {
    box(0.03, 0.03, L, M.gold, s * (W.half + 0.005), H - 0.012, mid); const g = box(0.02, 0.025, L, strip, s * (W.half - 0.045), H - 0.095, mid); g.userData.live = true;
    box(0.012, 0.004, L, M.gold, s * (W.half - 0.2), H + 0.001, mid);
  }
  const bow = (r, tube, m, y) => { const o = add(new THREE.TorusGeometry(r, tube, 8, 48, Math.PI), m, 0, y, W.z1); o.rotation.x = Math.PI / 2; return o; };
  bow(W.half + 0.005, 0.016, M.gold, H - 0.012); bow(W.half - 0.2, 0.006, M.gold, H + 0.001); bow(W.half - 0.045, 0.012, strip, H - 0.095).userData.live = true;
  const mono = canvasTex(512, 512, (g, w) => {
    g.clearRect(0, 0, w, w); g.strokeStyle = g.fillStyle = '#a57c3c'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, 236, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(w / 2, w / 2, 214, 0, TAU); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 290px ${SERIF}`; g.fillText('A', w / 2, w / 2 + 14);
  });
  const seal = add(new THREE.PlaneGeometry(1.5, 1.5), std({ map: mono, transparent: true, metalness: 0.6, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }), 0, H + 0.004, W.z1 - 0.1); seal.rotation.x = -Math.PI / 2;
  solid(0, mid, W.half, L / 2); round(0, W.z1, W.half + 0.02);

  // ---------- fond de scène : deux pans de velours plissé, un portique de laiton, les coulisses derrière
  const BH = 4.2, OPEN = 0.95, BW = 3.3, BZ = W.z0, DEEP = 2.3;
  const drape = (w) => { // plis serrés en haut, plus larges et plus profonds vers le bas
    const nx = Math.round(w * 44), NJ = 7, pos = [], col = [], uv = [], idx = [];
    for (let j = 0; j <= NJ; j++) for (let i = 0; i <= nx; i++) {
      const v = j / NJ, x = i / nx * w, f = Math.cos(x * 21 + Math.sin(x * 5 + (1 - v) * 0.8) * (0.7 + (1 - v) * 0.5)), deep = 0.035 + 0.045 * (1 - v);
      pos.push(x - w / 2, v * BH, f * deep + 0.045); uv.push(x * 0.7, v * BH * 0.7); const s = (0.2 + 0.36 * Math.pow((f + 1) / 2, 1.3) * 2) * (0.72 + 0.28 * Math.sin(Math.min(1, v * 1.25) * 2.2)); col.push(s, s, s);
    }
    for (let j = 0; j < NJ; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    const g = geoOf(pos, col, uv, idx); g.computeBoundingSphere(); return g;
  };
  const velvet = stageLit(std({ map: photo('l5_velours.jpg', 1, 1), color: '#8f6a62', roughness: 0.9, side: THREE.DoubleSide, vertexColors: true }), 0.55, 0.08);
  for (const s of [-1, 1]) {
    const w = BW - OPEN, o = add(drape(w), velvet, s * (OPEN + w / 2), 0, BZ); o.userData.live = true;
    box(0.09, BH + 0.1, 0.3, M.brass, s * OPEN, (BH + 0.1) / 2, BZ + 0.02); box(0.09, BH + 0.1, 0.3, M.brass, s * BW, (BH + 0.1) / 2, BZ + 0.02);
    box(0.06, BH, DEEP, M.walnut, s * BW, BH / 2, BZ - DEEP / 2);
  }
  { // lambrequin : cinq festons de velours drapés, bordés d'une frange d'or
    const NF = 6, FW = BW * 2 / NF, pos = [], col = [], uv = [], idx = [], fp = [], fc = [], fu = [], fi = [], nx = 28, nj = 9;
    for (let n = 0; n < NF; n++) {
      const b0 = pos.length / 3, f0 = fp.length / 3, X = -BW + n * FW;
      for (let j = 0; j <= nj; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nj, sag = Math.sin(u * Math.PI), y = BH - v * (0.3 + 0.42 * Math.pow(sag, 0.8)), f = Math.sin(v * 19 + sag * 1.5); pos.push(X + u * FW, y, BZ + 0.2 + 0.05 * sag + f * 0.022 * sag); uv.push(u, v * 0.8); const s = 0.42 + 0.3 * (f + 1) * (0.4 + 0.6 * sag); col.push(s, s, s); }
      for (let j = 0; j < nj; j++) for (let i = 0; i < nx; i++) { const p = b0 + j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
      for (let j = 0; j <= 1; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, sag = Math.sin(u * Math.PI); fp.push(X + u * FW, BH - (0.3 + 0.42 * Math.pow(sag, 0.8)) + 0.012 - j * 0.1, BZ + 0.215 + 0.05 * sag); fu.push(u * 3, 1 - j); fc.push(1, 1, 1); }
      for (let i = 0; i < nx; i++) { const p = f0 + i, q = p + nx + 1; fi.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const thread = canvasTex(256, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#d9ad5a'; g.fillRect(0, 0, w, 14); for (let x = 1; x < w; x += 4) { g.fillStyle = ['#f0cd84', '#b88a3c', '#d9ad5a'][(x * 7) % 3]; g.fillRect(x, 10, 2.6, h - 12 - (x * 13) % 7); } }, [1, 1]);
    for (const [g, m] of [[geoOf(pos, col, uv, idx), velvet], [geoOf(fp, fc, fu, fi), stageLit(std({ map: thread, alphaTest: 0.4, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide }), 0.6, 0.2)]]) { g.computeBoundingSphere(); add(g, m, 0, 0, 0).userData.live = true; }
  }
  box(BW * 2 + 0.1, 0.1, 0.34, M.brass, 0, BH + 0.05, BZ + 0.02); box(BW * 2, 0.06, DEEP, M.black, 0, BH + 0.03, BZ - DEEP / 2); box(BW * 2, BH, 0.06, M.walnut, 0, BH / 2, BZ - DEEP);
  box(BW * 2 - 0.1, 0.07, DEEP - 0.1, side, 0, H - 0.035, BZ - DEEP / 2);
  // au fond de l'ouverture : un panneau de lumière douce, devant lequel les silhouettes se découpent
  const halo = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#2a1c10'; g.fillRect(0, 0, w, h); const r = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, h * 0.6); r.addColorStop(0, '#f3d5a2'); r.addColorStop(0.5, '#b98a50'); r.addColorStop(1, 'rgba(42,28,16,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const glow = add(new THREE.PlaneGeometry(BW * 2 - 0.2, BH - H), new THREE.MeshBasicMaterial({ map: halo }), 0, (BH + H) / 2, BZ - DEEP + 0.05); glow.userData.live = glow.userData.glow = true;
  const title = canvasTex(2048, 256, (g, w, h) => {
    const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#17141c'); b.addColorStop(1, '#0c0a10'); g.fillStyle = b; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8c582'; g.font = `700 132px ${SERIF}`; try { g.letterSpacing = '26px'; } catch (e) { /* vieux navigateur : lettres serrées */ } g.fillText('MAISON ARCADIA', w / 2, h / 2 + 6);
    g.strokeStyle = '#a57c3c'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
  });
  const tt = add(new THREE.PlaneGeometry(5.2, 0.65), new THREE.MeshBasicMaterial({ map: title }), 0, BH + 0.5, BZ + 0.1); box(5.3, 0.75, 0.1, M.gold, 0, BH + 0.5, BZ + 0.04); tt.userData.glow = true;
  solid(0, BZ - DEEP / 2, BW + 0.06, DEEP / 2 + 0.15);

  // ---------- rampes de projecteurs, suspendues dans l'ouverture du plafond
  const RAIL = 5.05, UP = new V3(0, 1, 0), can = new THREE.CylinderGeometry(0.075, 0.1, 0.26, 14), lens = new THREE.CircleGeometry(0.085, 14), DOWNV = new V3(0, 0, 1);
  for (const s of [-1, 1]) {
    box(0.05, 0.05, L - 1, M.black, s * 1.85, RAIL, mid + 0.3);
    for (const z of [W.z0 + 1.5, mid, W.z1 - 0.5]) add(new THREE.CylinderGeometry(0.01, 0.01, 6.95 - RAIL, 6), M.black, s * 1.85, (6.95 + RAIL) / 2, z);
    for (let i = 0; i < 8; i++) {
      const z = W.z0 + 1.6 + i * (L - 2.4) / 7, x = s * 1.85;
      const dir = new V3(x, RAIL - H - 1, 1.1).normalize(), c = add(can.clone(), M.black, x, RAIL - 0.17, z); c.quaternion.setFromUnitVectors(UP, dir);
      const l = add(lens.clone(), M.neonGold, x - dir.x * 0.135, RAIL - 0.17 - dir.y * 0.135, z - dir.z * 0.135); l.quaternion.setFromUnitVectors(DOWNV, dir.clone().negate()); l.userData.glow = true;
    }
  }

  // ---------- premier rang, et de quoi poser sa coupe derrière
  const zs = Array.from({ length: 11 }, (_, i) => W.z0 + 2.3 + i * 1.62), chairs = [];
  for (const s of [-1, 1]) for (const z of zs) { const x = s * 2.3; chairs.push([x, 0, z, -s * Math.PI / 2]); round(x, z, 0.36); }
  put(CHAIR, chairs);
  const glass = std({ color: '#f4e3b8', transparent: true, opacity: 0.45, roughness: 0.05 }), highs = [[-3.75, -11.6], [3.75, -9.4], [-3.75, -4.2], [3.75, -2.4], [-3.5, 3.4], [3.6, 4.6]];
  for (const [x, z] of highs) {
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.035, 40), M.marbleB, x, 1.08, z); add(new THREE.TorusGeometry(0.33, 0.014, 8, 48), M.gold, x, 1.08, z).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.03, 0.03, 1.04, 16), M.brass, x, 0.54, z); add(new THREE.CylinderGeometry(0.22, 0.25, 0.03, 32), M.brass, x, 0.015, z); round(x, z, 0.34);
    for (const [gx, gz] of [[0.15, 0.08], [-0.13, 0.12], [0, -0.17]]) { add(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 14), glass, x + gx, 1.1, z + gz); add(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), glass, x + gx, 1.146, z + gz); add(new THREE.CylinderGeometry(0.026, 0.008, 0.12, 14), glass, x + gx, 1.25, z + gz); }
  }
  // la place du joueur, côté est, près du bout : on voit tout le podium et l'arrêt au bout
  const SEAT = zs.length + 8, [px, , pz] = chairs[SEAT], yaw = Math.atan2(px + 0.25, 5.2);
  spot({ id: 'defile', kind: 'cabaret', title: 'Défilé Maison Arcadia', x: px, z: pz, reach: 2.6, stand: { x: px + 0.85, z: pz, yaw: Math.PI / 2 },
    pose: { x: px, y: 1.28, z: pz + 0.05, yaw, pitch: 0.06, low: 0.72, wide: 1.05 }, ready: true });

  // ---------- le parcours : sortie à droite, retour à gauche ; les deux bouts sont cachés derrière le velours
  const y = H, pt = (x, z) => new V3(x, y, z);
  const out = new THREE.CatmullRomCurve3([pt(2.2, BZ - 1.3), pt(1.2, BZ - 1.25), pt(0.55, BZ - 0.4), pt(0.6, BZ + 3), pt(0.6, mid), pt(0.64, W.z1 - 0.9), pt(0.05, W.z1 + 0.5)]);
  const back = new THREE.CatmullRomCurve3([pt(0.05, W.z1 + 0.5), pt(-0.64, W.z1 - 0.8), pt(-0.6, mid), pt(-0.6, BZ + 3), pt(-0.55, BZ - 0.4), pt(-1.2, BZ - 1.25), pt(-2.2, BZ - 1.3)]);
  out.arcLengthDivisions = back.arcLengthDivisions = 400;
  const LO = out.getLength(), LB = back.getLength(), HOLD = 3.8, FG = Math.min(2.15, 13.5 / Math.max(1, LOOKS.length - 1)), FINAL = (LOOKS.length - 1) * (GAP - FG) + (LO + LB) / (PACE * 0.96) + 7, TURN = FINAL + LOOKS.length * FG + (LO + LB) / PACE + 5, a = new V3(), b = new V3();
  const models = LOOKS.map((look, i) => ({ look, i, hold: HOLD + Math.sin(i * 2.4) * 0.5, phase: 'wait', d: 0, h: 0, go: 1, yaw: 0, lap: -1, lapF: -1 }));
  function advance(m, dt) {
    const lap = Math.floor((st.t - m.i * GAP) / TURN), lapF = Math.floor((st.t - FINAL - m.i * FG) / TURN);
    if (m.phase === 'wait') { if (lap === m.lap && lapF === m.lapF) return; m.fin = lap === m.lap; if (m.fin) m.lapF = lapF; else m.lap = lap; if (!m.fin) st.cue = { i: m.i, lap }; else if (!m.i) st.cue = { final: true }; m.phase = 'out'; m.d = 0; m.go = 1; m.mid = false; m.shown = false; }
    if (m.phase === 'hold') { m.h += dt; m.go = Math.max(0, m.go - dt * 3); if (m.h > m.hold) { if (m.mid) { m.phase = 'out'; m.mid = false; } else { m.phase = 'back'; m.d = 0; } } }
    else {
      const len = m.phase === 'out' ? LO : LB, left = len - m.d, stop = m.phase === 'out' && !(m.fin && m.shown);
      m.go = stop && left < 0.5 ? Math.max(0.35, m.go - dt * 1.6) : Math.min(1, m.go + dt * 2);
      m.d += PACE * (m.fin ? 1 : m.look.gait.pace) * m.go * dt;
      if (m.d >= len) {
        m.d = len;
        if (m.phase === 'back') m.phase = 'wait';
        else if (!stop) { m.phase = 'back'; m.d = 0; }
        else {
          m.phase = 'hold'; m.h = 0; m.flash = 0; m.hold = HOLD + Math.sin(m.i * 2.4) * 0.5;
          if (m.fin) { st.bow = true; for (const q of models) if (q.fin && q.phase === 'out' || q === m) { q.mid = q !== m; q.shown = true; q.phase = 'hold'; q.h = 0; q.flash = 0; q.hold = 4.6; } } // la première est au bout : toutes s'arrêtent face au public
        }
      }
    }
    const c = m.phase === 'back' || m.phase === 'wait' ? back : out, n = c === back ? LB : LO, u = Math.min(1, m.d / n);
    c.getPointAt(u, a); c.getPointAt(Math.min(1, u + 0.012), b); m.x = a.x; m.z = a.z;
    m.lane = u; let want = u < 0.985 ? Math.atan2(b.x - a.x, b.z - a.z) : m.yaw;
    if (m.phase === 'hold') want = 0.42 * m.look.gait.first * (m.h < m.hold * (m.look.gait.shift || 0.55) ? 1 : -0.8) + (m.mid ? (m.i % 2 ? -0.75 : 0.75) : 0); // elle se montre d'un côté, puis de l'autre ; au final, une sur deux regarde chaque rang
    let e = want - m.yaw; e -= Math.round(e / TAU) * TAU; m.turn = e; m.yaw += e * Math.min(1, dt * (m.phase === 'hold' ? 2.4 : 4.2));
  }
  for (let i = 0; i < 900; i++) { st.t += 0.05; for (const m of models) advance(m, 0.05); } // le podium est déjà peuplé quand on arrive
  st.cue = null; // ce que la présentatrice doit annoncer : { i, lap }, { final } ou { salut } ; app.js le lit et l'efface

  // ---------- les tenues
  const capes = capeGeo(), hats = hatGeo(), cuts = new Map(), stoles = stoleGeo(), wings = wingsGeo(), drops = dropGeo(), chokers = chokerGeo(), belts = beltGeo(), tiaras = tiaraGeo();
  const jewel = (color) => stageLit(std({ color, metalness: 0.92, roughness: 0.16 }), 1, 0.9, twinkle);
  function dressUp(p, m) {
    const K = m.look, c = CUTS[K.cut], root = p.root, key = K.code + K.cut + !!K.hem; p.bones = {}; root.traverse((o) => { if (o.isBone) p.bones[o.name] = o; });
    p.mixer.update(0); root.updateMatrixWorld(true);
    if (c && !cuts.has(key)) { const wa = K.fit ? sewOf(p, K.top) : waistOf(p, K.top), g = skirtGeo(c, K.hem, wa, K.top); g.userData.bind = wa.bind; cuts.set(key, g); }
    p.hip0 = p.bones.Pelvis.getWorldQuaternion(new THREE.Quaternion()).premultiply(root.getWorldQuaternion(new THREE.Quaternion()).invert()).invert();
    p.u = { uKnee: { value: [0, 1, 2, 3].map(() => new V3()) }, uSway: { value: new THREE.Vector2() }, uTwist: { value: 0 }, uFlare: { value: 0 }, uHip: { value: new THREE.Matrix3() }, uSew: { value: SEW.map(() => new THREE.Matrix4()) } };
    const cloth = { color: new THREE.Color(K.color).multiplyScalar(0.6), roughness: K.rough + 0.12, sequin: K.sequin };
    p.gems = [];
    const mesh = (geo, mat, parent = root) => { const o = new THREE.Mesh(geo, mat); parent.add(o); if (geo === chokers || geo === drops || geo === belts || geo === tiaras || geo.userData.gem) p.gems.push(o); return o; };
    if (c) p.skirt = mesh(cuts.get(key), skirtMat(p.u, { ...cloth, long: c.long, points: 4, top: K.top ?? TOP, sewn: !!K.fit }));
    if (K.cape) { p.cu = { uKnee: { value: [new V3(9, 9, 9)] }, uSway: { value: new THREE.Vector2() }, uTwist: { value: 0 }, uFlare: { value: 0 }, uHip: { value: new THREE.Matrix3() } }; p.cape = mesh(capes, skirtMat(p.cu, { ...cloth, long: 1.12, points: 0, top: 0 })); }
    // accrochés à un os, mais réglés dans le repère de la personne
    const pin = (o, bone, x, y, z, rx = 0) => { const h = root.worldToLocal(new V3().setFromMatrixPosition(bone.matrixWorld)); o.matrix.copy(bone.matrixWorld).invert().multiply(root.matrixWorld).multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(h.x + x, h.y + y, h.z + z)); o.matrix.decompose(o.position, o.quaternion, o.scale); bone.add(o); return o; };
    if (K.stole) pin(mesh(stoles, stageLit(std({ map: PLUME(), color: K.stole, alphaTest: 0.35, roughness: 0.9, side: THREE.DoubleSide }), 0.7, 0.35)), p.bones.Spine2, 0, 0.17, 0.0);
    if (K.wings) pin(mesh(wings, stageLit(std({ map: QUILL(), color: K.wings, alphaTest: 0.4, roughness: 0.75, side: THREE.DoubleSide }), 0.85, 0.45)), p.bones.Spine2, 0, 0.06, -0.07);
    if (K.choker) {
      const o = mesh(chokers, jewel(K.choker)); if (K.fit) o.scale.setScalar(K.code === 'd02' || K.code === 'd04' ? 0.7 : 0.76); // cou plus fin
      pin(o, p.bones.Neck, 0, ...(K.fit?.choker || [0.02, 0.008]));
    }
    if (K.belt) {
      const m = jewel(K.belt);
      if (K.fit) { const wa = sewOf(p, TOP), g = chainGeo(wa); g.userData.gem = true; const o = mesh(g, m, p.bones.Pelvis); wa.bind[0].decompose(o.position, o.quaternion, o.scale); }
      else pin(mesh(belts, m), p.bones.Pelvis, 0, 0.08, 0.005);
    }
    if (K.tiara) pin(mesh(tiaras, jewel(K.tiara)), p.bones.Head, 0, ...(K.fit?.tiara || [0.135, 0.01]));
    if (K.jewel) pin(mesh(drops, jewel(K.jewel)), p.bones.Head, 0, ...(K.fit?.jewel || [0.035, 0.012]));
    if (K.hat) {
      const head = p.bones.Head, h = root.worldToLocal(new V3().setFromMatrixPosition(head.matrixWorld)), g = mesh(hats, stageLit(std({ color: K.color, roughness: 0.7, side: THREE.DoubleSide }), 0.7, 0.3), root);
      const q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.12, 0, 0.14)).setPosition(h.x, h.y + 0.135, h.z - 0.005);
      g.matrix.copy(head.matrixWorld).invert().multiply(root.matrixWorld).multiply(q); g.matrix.decompose(g.position, g.quaternion, g.scale); head.add(g);
    }
  }
  const w = new V3(), hq = new THREE.Quaternion(), hr = new THREE.Quaternion(), hm = new THREE.Matrix4();
  const local = (p, n, v) => p.root.worldToLocal(v.setFromMatrixPosition(p.bones[n].matrixWorld));
  function follow(p, m, dt) { // la jupe et la cape suivent les hanches et les jambes, avec un temps de retard
    p.root.updateMatrixWorld(true);
    m.flare = (m.flare || 0) + (Math.min(0.22, Math.abs(m.turn) * m.look.gait.sway * 0.16) - (m.flare || 0)) * Math.min(1, dt * 3); // le demi-tour fait voler la robe
    if (p.skirt) {
      local(p, 'Pelvis', w); p.skirt.position.copy(w); hq.setFromRotationMatrix(hm.extractRotation(p.root.matrixWorld)).invert().multiply(hr.setFromRotationMatrix(hm.extractRotation(p.bones.Pelvis.matrixWorld))).multiply(p.hip0); p.u.uHip.value.setFromMatrix4(hm.makeRotationFromQuaternion(hq)); p.u.uFlare.value = m.flare; // la ceinture suit le bassin
      p.skirt.updateMatrixWorld(true); const B = p.skirt.geometry.userData.bind;
      if (B) { hm.copy(p.skirt.matrixWorld).invert(); SEW.forEach((n, i) => p.u.uSew.value[i].multiplyMatrices(hm, p.bones[n].matrixWorld).multiply(B[i])); }
      ['L_Calf', 'R_Calf', 'L_Foot', 'R_Foot'].forEach((n, i) => p.skirt.worldToLocal(p.u.uKnee.value[i].setFromMatrixPosition(p.bones[n].matrixWorld)));
      for (const f of [p.u.uKnee.value[2], p.u.uKnee.value[3]]) if (f.z > -0.05) f.z += 0.15; // la pointe du pied dépasse la cheville
    } else ['L_Foot', 'R_Foot'].forEach((n, i) => p.root.worldToLocal(p.u.uKnee.value[i + 2].setFromMatrixPosition(p.bones[n].matrixWorld)));
    const kx = Math.min(1, dt * 4), s = p.u.uSway.value, side1 = p.u.uKnee.value[2].z - p.u.uKnee.value[3].z;
    s.x += (side1 * 0.06 - s.x) * kx; s.y += (-0.1 * m.go - s.y) * kx; p.u.uTwist.value += (Math.max(-0.95, Math.min(0.95, -m.turn * 0.6)) - p.u.uTwist.value) * kx;
    if (p.cape) { local(p, 'Neck', w); p.cape.position.set(w.x, w.y - 0.03, w.z); p.cu.uSway.value.set(s.x * 0.8, -0.05 - 0.16 * m.go); p.cu.uTwist.value = p.u.uTwist.value * 0.7; }
  }

  let lite = false; const eyeAt = new V3();
  // ---------- les gens
  function people(who, look, S) {
    for (const m of models) who(m.look.code, ['marche', 'attend'], m.x, m.z, m.yaw, {
      y: H, gown: m.look.color, couture: m.look.couture, size: [0.95, 1.06, 0.95], pace: 1.06 * m.look.gait.pace, blob: true, onReady: (p) => dressUp(p, m),
      drive(p) {
        p.root.position.set(m.x, H, m.z); p.root.rotation.y = m.yaw; p.root.visible = m.phase !== 'wait';
        p.acts[0].setEffectiveWeight(m.go); p.acts[1].setEffectiveWeight(1 - m.go); if (!p.acts[1].isRunning()) p.acts[1].play();
      },
      after: (p, dt) => { catwalk(p, m, dt); follow(p, m, dt); const seen = Math.hypot(m.x - eyeAt.x, m.z - eyeAt.z) < (lite ? 6 : 10); for (const o of p.gems) o.visible = seen; }, // de loin, un bijou ne fait plus un pixel
    });
    // le public suit des yeux la modèle la plus proche
    const focus = (v, p) => { let best = 1e9; for (const m of models) { const d = Math.hypot(m.x - p.root.position.x, m.z - p.root.position.z); if (m.phase !== 'wait' && m.z > BZ && d < best) { best = d; v.set(m.x, H + 1.5, m.z); } } return best < 12; };
    // au premier rang
    for (const [i, code, suit, id] of [[2, 'm008', S.NAVY, 'hippolyte'], [3, 'f016', null, 'blanche'], [6, 'm015', S.GREY], [9, 'f010'], [zs.length + 1, 'f020', S.WINE], [zs.length + 4, 'm020', S.BROWN], [zs.length + 5, 'f022'], [zs.length + 9, 'm005', S.NAVY]]) { const [x, , z, ry] = chairs[i]; who(code, S.SEAT, x, z, ry, { id, suit, focus }); }
    // debout, une coupe à portée de main
    for (const [t, dx, dz, code, suit, id] of [[1, 0.55, 0.25, 'm016', S.GREY, 'theodore'], [1, 0.4, -0.5, 'f014', S.WINE, 'iris'], [2, -0.6, 0.1, 'm025', S.NAVY], [4, -0.45, 0.45, 'f015', null]]) { const [x, z] = highs[t]; who(code, S.IDLE, x + dx, z + dz, look(x + dx, z + dz, 0, z - 2), { id, suit, focus }); round(x + dx, z + dz, 0.25); }
    // deux photographes au bout du podium
    for (const [x, z, code, suit, id] of [[-1.35, 6.1, 'm015', S.BROWN, 'zephyr'], [1.45, 6, 'm008', S.GREY, 'basile']]) { who(code, ['regarde', 'attend'], x, z, look(x, z, 0, 2), { id, suit, focus }); round(x, z, 0.28); }
    // la présentatrice, au bout du podium, tournée vers ceux qui arrivent : sa voix sort des haut-parleurs (paroles.js, annonce)
    who('f015', S.IDLE, -2.45, 5.1, look(-2.45, 5.1, 0, 11), { id: 'garance', suit: S.WINE, greets: 4.5, free: true }); round(-2.45, 5.1, 0.28);
  }

  // ---------- éclats des appareils photo : doux et rares, quand une modèle s'arrête au bout
  const burst = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,240,1)'); r.addColorStop(0.25, 'rgba(255,240,214,.5)'); r.addColorStop(1, 'rgba(255,230,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const flashes = [[-1.2, 1.6, 5.75], [1.3, 1.6, 5.65], [-2.2, 1.3, 1.7], [2.2, 1.35, 0.1], [-2.15, 1.3, -3.1], [2.25, 1.3, -5.2], [-2.2, 1.35, -7.9], [-3.4, 1.65, 3.4], [3.5, 1.65, 4.5]].map(([x, fy, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: burst, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.position.set(x, fy, z); s.scale.setScalar(0.7); s.visible = false; s.userData.live = s.userData.glow = true; scene.add(s); return s; });
  // un projecteur suit chaque modèle : un faisceau tendu depuis la rampe, toujours tourné vers celui qui regarde, et un rond au sol
  const rayTex = canvasTex(64, 128, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.abs(x / (w - 1) * 2 - 1), v = y / (h - 1), n = (y * w + x) * 4; im.data[n] = im.data[n + 1] = im.data[n + 2] = 255; im.data[n + 3] = 255 * Math.pow(1 - e * e, 2.4) * Math.pow(1 - v, 1.3) * Math.min(1, v * 3.2) ** 1.5 * 0.9; } g.putImageData(im, 0, 0); });
  const rayGeo = new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, -0.5, 0), rp = rayGeo.attributes.position; for (let i = 0; i < rp.count; i++) rp.setX(i, rp.getX(i) * (0.14 - rp.getY(i) * 1.05));
  const rx = new V3(), ry = new V3(), rz = new V3();
  function beam(m) {
    const o = m.ray = add(rayGeo, new THREE.MeshBasicMaterial({ color: '#ffdcae', map: rayTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 0, 0); o.frustumCulled = false; o.renderOrder = 3; o.userData.live = o.userData.glow = true;
    o.onBeforeRender = (_, __, cam) => { // l'axe du faisceau est fixe ; le plan pivote autour pour rester de face
      const s = m.i % 2 ? 1 : -1; ry.set(s * 1.85, RAIL - 0.2, o.userData.z).sub(w.set(m.x, H, m.z)); const len = ry.length(); ry.divideScalar(len);
      rz.setFromMatrixPosition(cam.matrixWorld).sub(w); rx.crossVectors(ry, rz).normalize(); rz.crossVectors(rx, ry); o.matrixWorld.makeBasis(rx, ry.multiplyScalar(len), rz).setPosition(s * 1.85 - rz.x * 0.4, RAIL - 0.2 - rz.y * 0.4, o.userData.z - rz.z * 0.4); // un peu en retrait : il passe derrière elle, sans tracer de ligne sur sa peau
    };
  }
  // une brume basse glisse sur le podium, plus dense près du rideau
  const fogTex = canvasTex(256, 128, (g, w0, h0) => { let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const R = 14 + r() * 26, x = 44 + r() * (w0 - 88), y = h0 / 2 + (r() - 0.5) * (h0 - 2 * R - 12) * 0.8, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w0, h0); } });
  const fog = Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTex, color: '#ffe6c8', transparent: true, opacity: 0, depthWrite: false })); s.scale.set(2.5, 0.62, 1); s.renderOrder = 2; s.userData.live = s.userData.glow = true; scene.add(s); return s; });
  // un rond de lumière suit chaque modèle
  const poolTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(0.6, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  for (const m of models) {
    const o = m.pool = add(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ color: '#ffd9a4', map: poolTex, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }), 0, H + 0.008, 0);
    o.rotation.x = -Math.PI / 2; o.renderOrder = 1; o.userData.live = o.userData.glow = true; beam(m);
  }

  // rampe : de petites lampes de laiton au bord du podium ; elles s'éclairent au passage de chaque modèle, et une vague les parcourt au final
  const FL = []; for (let z = BZ + 0.7; z < W.z1 - 0.05; z += 0.82) FL.push([-W.half + 0.1, z], [W.half - 0.1, z]); for (let i = 1; i < 6; i++) { const q = Math.PI * i / 6; FL.push([Math.cos(q) * (W.half - 0.1), W.z1 + Math.sin(q) * (W.half - 0.1)]); }
  const one = new THREE.Object3D(), hue = new THREE.Color(), cup = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.046, 0.022, 14), M.brass, FL.length), bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.033, 12, 6, 0, TAU, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), FL.length), heat = new Float32Array(FL.length);
  FL.forEach(([x, z], i) => { one.position.set(x, H + 0.015, z); one.updateMatrix(); cup.setMatrixAt(i, one.matrix); one.position.y = H + 0.024; one.updateMatrix(); bulb.setMatrixAt(i, one.matrix); bulb.setColorAt(i, hue.set('#8a6a40')); });
  for (const o of [cup, bulb]) { o.frustumCulled = false; o.userData.live = o.userData.glow = true; scene.add(o); }
  // reflet de chaque modèle dans le marbre poli : une traînée de la couleur de sa tenue, tournée vers celui qui regarde
  const mirTex = canvasTex(64, 128, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.abs(x / (w - 1) * 2 - 1), v = y / (h - 1), n = (y * w + x) * 4; im.data[n] = im.data[n + 1] = im.data[n + 2] = 255; im.data[n + 3] = 255 * Math.pow(Math.max(0, 1 - e * e), 2) * Math.min(1, v * 12) * Math.pow(1 - v, 1.3); } g.putImageData(im, 0, 0); });
  const mirGeo = new THREE.PlaneGeometry(0.66, 1.5).rotateX(-Math.PI / 2).translate(0, 0, 0.66);
  const onTop = (m) => { // le reflet s'arrête au bord du marbre
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPod;').replace('#include <project_vertex>', '#include <project_vertex>\nvPod = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPod;').replace('#include <map_fragment>', `#include <map_fragment>\nif ( length( vec2( vPod.x, max( 0.0, vPod.y - ${W.z1.toFixed(2)} ) ) ) > ${(W.half - 0.03).toFixed(2)} ) discard;`); };
    m.customProgramCacheKey = () => 'reflet podium';
  };
  for (const m of models) {
    const o = m.mir = add(mirGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(m.look.color).lerp(hue.set('#6b4a38'), 0.4).multiplyScalar(0.6), map: mirTex, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 0, H + 0.007, 0); o.renderOrder = 2; onTop(o.material); o.userData.live = o.userData.glow = true;
  }
  // le final : une pluie de pétales et de paillettes d'or, qui se posent puis s'effacent
  const NP = 300, petal = new THREE.InstancedMesh(new THREE.CircleGeometry(0.036, 6).scale(0.75, 1.2, 1), std({ color: '#ffffff', roughness: 0.5, side: THREE.DoubleSide }), NP), rain = Array.from({ length: NP }, () => ({ x: 0, y: -1, z: 0, a: 0, b: 0, s: 0, t: 0 })); let raining = 0;
  petal.frustumCulled = false; petal.visible = false; petal.userData.live = true; scene.add(petal);
  for (let i = 0; i < NP; i++) petal.setColorAt(i, hue.set(['#e9c06a', '#f6ead6', '#b5243c', '#e9c06a', '#f0d9d2'][i % 5]));
  function shower() { raining = 13; petal.visible = true; for (const q of rain) Object.assign(q, { x: (Math.random() - 0.5) * 3.4, y: 4.9 + Math.random() * 5, z: BZ + 1 + Math.random() * (L + 0.8), a: Math.random() * TAU, b: Math.random() * TAU, s: 0.7 + Math.random() * 0.7, t: Math.random() * TAU }); }
  function fall(dt) {
    raining -= dt; if (raining <= 0) { petal.visible = false; return; } const size = Math.min(1, raining / 2);
    for (let i = 0; i < petal.count; i++) {
      const q = rain[i];
      const floor = (Math.abs(q.x) < W.half && q.z < W.z1 + 0.6 ? H : 0) + 0.012, air = q.y > floor; if (air) { q.t += dt; q.y -= (0.55 + 0.25 * q.s) * dt; q.x += Math.sin(q.t * 1.9 + q.a) * 0.22 * dt; q.z += Math.cos(q.t * 1.5 + q.b) * 0.18 * dt; q.a += dt * 2.6 * q.s; q.b += dt * 1.7; if (q.y <= floor) { q.y = floor; q.a = Math.PI / 2; } }
      one.position.set(q.x, q.y, q.z); one.rotation.set(q.a, q.b, 0, 'YXZ'); one.scale.setScalar(q.y > 4.95 ? 0 : q.s * size); one.updateMatrix(); petal.setMatrixAt(i, one.matrix);
    }
    petal.instanceMatrix.needsUpdate = true;
  }

  // ---------- bouquets lancés : des roses qui retombent sur le podium
  const N = 48, bloom = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.038, 1), std({ roughness: 0.7 }), N), stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 5).translate(0, -0.14, 0), std({ color: '#2f5a2c', roughness: 0.8 }), N), bo = new THREE.Object3D(), tint = new THREE.Color();
  for (const o of [bloom, stem]) { o.count = 0; o.frustumCulled = false; o.userData.live = true; scene.add(o); }
  function tip() {
    st.ex = 1;
    for (let i = 0; i < 14 && st.flowers.length < N; i++) st.flowers.push({ x: px - 0.2, y: 1.2, z: pz + (Math.random() - 0.5) * 0.4, vx: -(1.5 + Math.random() * 1.3), vy: 2 + Math.random() * 0.9, vz: -0.4 + (Math.random() - 0.5) * 1.8, rx: Math.random() * 6, ry: Math.random() * 6, sp: 4 + Math.random() * 5, age: 0, life: 9 + Math.random() * 3, c: ['#9c1328', '#c22a3e', '#e8d9cf'][i % 3] });
  }
  const cheer = () => { st.ex = Math.max(st.ex, 0.6); };

  // petits PC : moins de brume et de pétales, pas de reflets
  function setQuality(q) { lite = q >= 2; petal.count = [NP, 200, 110, 70][q]; }
  function step(dt, eye = W) {
    eyeAt.set(eye.x, 0, eye.z); st.t += dt; st.ex = Math.max(0, st.ex - dt / 6);
    LIGHT.power.value = 1 + st.ex * 0.35; strip.emissiveIntensity = 1 + st.ex * 0.8;
    for (const m of models) {
      advance(m, dt);
      m.pool.visible = m.phase !== 'wait' && m.z > BZ - 0.3; m.pool.position.x = m.x; m.pool.position.z = m.z; m.pool.material.opacity = 0.17 + st.ex * 0.12;
      // la lampe de rampe la plus proche devant elle la prend en charge, en glissant
      const on = m.pool.visible, z = Math.min(W.z1 - 0.8, m.z + 1.3); m.ray.visible = on && m.z > BZ + 0.2; m.ray.userData.z = m.ray.visible && m.ray.userData.z !== undefined ? m.ray.userData.z + (z - m.ray.userData.z) * Math.min(1, dt * 1.5) : z;
      m.ray.material.opacity = Math.min(1, (m.z - BZ) / 2) * (0.1 + st.ex * 0.06); if (on) m.pool.material.opacity += 0.08;
      m.mir.visible = on && !lite; if (m.mir.visible) { m.mir.position.x = m.x; m.mir.position.z = m.z; m.mir.rotation.y = Math.atan2(eye.x - m.x, eye.z - m.z); }
      if (m.phase === 'hold' && !m.mid && m.flash < (m.fin ? 5 : 4) && m.h > 0.6 + m.flash * 0.85) { flashes[(m.i * 2 + m.flash * 3) % flashes.length].userData.t = 0.22; m.flash++; }
    }
    for (const f of flashes) { const t = f.userData.t || 0; f.visible = t > 0; if (t > 0) { f.material.opacity = Math.min(0.75, t * 5); f.userData.t = t - dt; } }
    fog.forEach((s, i) => { if (!(s.visible = !lite || i % 2 === 0)) return; // chaque nappe avance lentement, s'élargit et s'efface
      const u = (st.t * 0.028 + i / fog.length) % 1; s.position.set(Math.sin(i * 2.4 + st.t * 0.07) * 0.55, H + 0.2, BZ + 0.5 + u * 11); s.material.opacity = Math.sin(u * Math.PI) ** 0.7 * (1 - u * 0.45) * 0.36; s.scale.x = 2 + u * 1.1;
    });
    let warm = false; FL.forEach(([x, z], i) => { // rampe
      let k = 0.16 + st.ex * 0.35 * (0.5 + 0.5 * Math.sin(z * 1.6 - st.t * 5)); for (const m of models) if (m.pool.visible) { const d = Math.hypot(m.x - x, m.z - z); if (d < 2.2) k = Math.max(k, 1 - d / 2.4); }
      const h = heat[i] + (k - heat[i]) * Math.min(1, dt * 5); if (Math.abs(h - heat[i]) > 0.002) { heat[i] = h; bulb.setColorAt(i, hue.setRGB(0.6 + h * 1.5, 0.42 + h * 1.15, 0.22 + h * 0.72)); warm = true; }
    }); if (warm) bulb.instanceColor.needsUpdate = true;
    if (raining > 0) fall(dt);
    const bow = st.bow; st.bow = false; if (bow) { st.cue = { salut: true }; st.ex = 1; shower(); flashes.forEach((f, i) => { f.userData.t = 0.2 + (i % 3) * 0.07; }); } // le final : les lumières montent, la salle applaudit
    if (!st.flowers.length && !bloom.count) return bow;
    let n = 0;
    st.flowers = st.flowers.filter((f) => {
      f.age += dt; if (f.age > f.life) return false;
      const floor = (Math.abs(f.x) < W.half && f.z < W.z1 ? H : 0) + 0.035;
      if (f.y > floor || f.vy > 0) { f.vy -= 6.5 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.rx += f.sp * dt; if (f.y <= floor) { f.y = floor; f.vy = 0; f.rx = Math.PI / 2 - 0.12; } }
      bo.position.set(f.x, f.y, f.z); bo.rotation.set(f.rx, f.ry, 0, 'YXZ'); bo.scale.setScalar(Math.min(1, (f.life - f.age) / 0.6)); bo.updateMatrix();
      bloom.setMatrixAt(n, bo.matrix); stem.setMatrixAt(n, bo.matrix); bloom.setColorAt(n++, tint.set(f.c)); return true;
    });
    bloom.count = stem.count = n; bloom.instanceMatrix.needsUpdate = stem.instanceMatrix.needsUpdate = true; if (bloom.instanceColor) bloom.instanceColor.needsUpdate = true;
    return bow;
  }
  return { step, setQuality, tip, cheer, chairs, people, models, tour: TURN, st, FINAL };
}
