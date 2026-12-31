// CRS vs Manifs — les objets modélisés dans le code : accessoires des personnages, fourgon-panier, boss (tracteur, sono, canard), chien, foin…
// fuse() réunit des volumes simples en une seule géométrie colorée au sommet : un objet = un appel de dessin.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { canvasTex, SHAPES } from './decor.js';
import { PLACARDS } from './textes.js';
import { CHIEN, painted, monter, PIECES } from './modeles.js';

const { box, cyl, cone, ball } = SHAPES;
const tor = (r, t, arc = Math.PI * 2, n = 24) => new THREE.TorusGeometry(r, t, 8, n, arc);
export function fuse(parts) {
  const P = [], N = [], C = [], m = new THREE.Matrix4(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), c = new THREE.Color();
  for (const [geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo; m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); n3.getNormalMatrix(m); c.set(color);
    const flip = sx * sy * sz < 0, A = g.attributes, L = A.position.count;
    for (let i = 0; i < L; i++) { const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i; v.fromBufferAttribute(A.position, j).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(A.normal, j).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
// plusieurs matières d'un modèle en une seule géométrie colorée (accessoires dessinés en série)
function reunir(L) {
  let n = 0, t = 0; for (const { geo } of L) { n += geo.attributes.position.count; t += geo.index.count; }
  const g = new THREE.BufferGeometry(), I = new Uint32Array(t); for (const k of ['position', 'normal', 'color']) { const A = new Float32Array(n * 3); let o = 0; for (const { geo } of L) { const a = geo.attributes[k]; for (let i = 0; i < a.count; i++, o += 3) { A[o] = a.getX(i); A[o + 1] = a.getY(i); A[o + 2] = a.getZ(i); } } g.setAttribute(k, new THREE.BufferAttribute(A, 3)); }
  let o = 0, b = 0; for (const { geo } of L) { for (let i = 0; i < geo.index.count; i++) I[o++] = geo.index.getX(i) + b; b += geo.attributes.position.count; } g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export const vmat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, ...o });
const TXT = '"Lilita One", "Arial Black", sans-serif';
const label = (t, w, h, bg, fg, s) => canvasTex((g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `${s}px ${TXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + s * 0.05); }, w, h);

// accessoires portés. Repère 'head' : centre de la tête, rayon 1. Repère des mains : l'origine est le poing, +z devant.
export function wardrobe(G) {
  const dark = vmat({ roughness: 0.4 }), cloth = new THREE.MeshStandardMaterial({ roughness: 0.9 }), plastic = new THREE.MeshStandardMaterial({ roughness: 0.35 });
  const cap = (a, b = Math.PI * 2, s = 0) => new THREE.SphereGeometry(1, 22, 12, s, b, 0, a);
  // CRS (le casque et la tenue sont dans le modèle) : bande à la couleur du chef autour du casque, « CRS » dans le dos, bouclier, matraque
  G.kit('lisere', tor(0.9, 0.12, Math.PI * 2, 30).rotateX(Math.PI / 2).scale(1, 1.5, 1.08).translate(0, 0.42, -0.08), new THREE.MeshStandardMaterial({ roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.04 }), 'head', { max: 60, shadow: false });
  { const g = new THREE.PlaneGeometry(0.86, 0.34).rotateY(Math.PI).translate(0, 0.16, -0.53), c = canvasTex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `112px ${TXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CRS', w / 2, h * 0.54); }, 256, 128); G.kit('dos', g, new THREE.MeshStandardMaterial({ map: c, alphaTest: 0.4, roughness: 0.7 }), 'torso', { max: 60, shadow: false }); }
  const sh = new THREE.CylinderGeometry(0.62, 0.62, 1.12, 14, 1, true, -0.72, 1.44); { const q = sh.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.abs(Math.atan2(q.getX(i), q.getZ(i))), c = Math.max(0, (a - 0.44) / 0.28); q.setY(i, q.getY(i) * (1 - 0.27 * c * c)); } } sh.translate(0, 0, -0.62);
  G.kit('bouclier', sh, new THREE.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.36, side: THREE.DoubleSide, envMapIntensity: 2.2, depthWrite: false }), 'L', { max: 60, shadow: false, order: 3 });
  const arc = (y) => new THREE.TorusGeometry(0.62, 0.022, 6, 16, 1.44).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.72).translate(0, y, -0.62), sx = Math.sin(0.72) * 0.62, sz = Math.cos(0.72) * 0.62 - 0.62, band = new THREE.CylinderGeometry(0.626, 0.626, 0.24, 14, 1, true, -0.6, 1.2).translate(0, 0.24, -0.62);
  const vrai = (n) => PIECES[n] && PIECES[n].length ? reunir(PIECES[n]) : null;   // la version de Blender, si elle est là
  G.kit('cadre', vrai('bouclier') || fuse([[arc(0.56), '#10172b'], [arc(-0.56), '#10172b'], [box, '#10172b', sx, 0, sz, 0.045, 1.12, 0.045], [box, '#10172b', -sx, 0, sz, 0.045, 1.12, 0.045]]), dark, 'L', { max: 60 });
  { const t = label('CRS', 256, 64, '#22356e', '#ffffff', 54); const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }); G.kit('bande', band, m, 'L', { max: 60, shadow: false }); }
  G.kit('matraque', vrai('matraque') || fuse([[cyl, '#0e1018', 0, 0, 0.3, 0.075, 0.85, 0.075, Math.PI / 2], [cyl, '#0e1018', 0, 0.08, 0.02, 0.06, 0.2, 0.06], [cyl, '#ffcf33', 0, 0, 0.62, 0.08, 0.07, 0.08, Math.PI / 2]]), dark, 'R', { max: 60 });
  // manifestants ; 'coupe' : les cheveux qui dépassent sous un chapeau
  G.kit('coupe', new THREE.SphereGeometry(1.09, 20, 10, Math.PI * 0.86, Math.PI * 1.28, 0, Math.PI * 0.66), new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), 'head');
  G.kit('beret', fuse([[ball, '#ffffff', 0.12, 0.82, -0.05, 2.35, 0.62, 2.3, 0, 0, -0.16], [cyl, '#ffffff', 0.16, 1.2, -0.05, 0.12, 0.26, 0.12]]), vmat({ roughness: 0.95 }), 'head');
  G.kit('bonnet', fuse([[cap(Math.PI * 0.5), '#ffffff', 0, 0.12, -0.03, 1.14, 1.2, 1.14], [tor(1.1, 0.16), '#e9e9e9', 0, 0.2, -0.03, 1, 1, 1, Math.PI / 2], [ball, '#ffffff', 0, 1.42, -0.03, 0.55]]), vmat({ roughness: 0.95 }), 'head');
  G.kit('casquette', fuse([[cap(Math.PI * 0.46), '#ffffff', 0, 0.14, -0.03, 1.14, 1.05, 1.14], [cyl, '#dddddd', 0, 0.32, 1.12, 1.5, 0.08, 1.1, 0.12]]), vmat({ roughness: 0.9 }), 'head');
  G.kit('clown', fuse([[SHAPES.leaf, '#ffffff', 0.95, 0.35, -0.15, 1.35], [SHAPES.leaf, '#ffffff', -0.95, 0.35, -0.15, 1.35], [SHAPES.leaf, '#ffffff', 0, 0.95, -0.2, 1.7, 1.2, 1.6], [SHAPES.leaf, '#ffffff', 0, 0.2, -0.9, 1.7]]), vmat({ roughness: 1 }), 'head');
  G.kit('nez', ball, new THREE.MeshStandardMaterial({ color: '#ff2d2d', roughness: 0.3 }), 'head', { shadow: false });
  G.kit('capuche', new THREE.SphereGeometry(1.15, 22, 16, Math.PI * 0.72, Math.PI * 1.56), new THREE.MeshStandardMaterial({ color: '#15161b', roughness: 0.95, side: THREE.DoubleSide }), 'head');
  G.kit('foulard', new THREE.SphereGeometry(1.19, 20, 10, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.53, Math.PI * 0.36), cloth, 'head', { shadow: false });
  G.kit('bandeau', new THREE.CylinderGeometry(1.1, 1.1, 0.42, 22, 1, true).translate(0, 0.06, 0), new THREE.MeshStandardMaterial({ color: '#15161b', roughness: 0.9, side: THREE.DoubleSide }), 'head', { shadow: false });
  G.kit('scrum', fuse([[tor(1.2, 0.17), '#ffffff', 0, 0.42, -0.02, 1, 1, 1, Math.PI / 2], [tor(1.24, 0.13, Math.PI), '#ffffff', 0, 0.3, -0.05], [cyl, '#ffffff', 1.22, 0.05, 0, 0.62, 0.24, 0.62, 0, 0, Math.PI / 2], [cyl, '#ffffff', -1.22, 0.05, 0, 0.62, 0.24, 0.62, 0, 0, Math.PI / 2]]), vmat({ roughness: 0.8 }), 'head');
  G.kit('chignon', fuse([[ball, '#ffffff', 0, 1.02, -0.45, 1.05], [tor(0.46, 0.05), '#d3343f', 0, 0.78, -0.36, 1, 1, 1, 1.2]]), vmat({ roughness: 0.9 }), 'head');
  G.kit('sac', fuse([[box, '#8a2f4a', 0, -0.42, 0.05, 0.16, 0.34, 0.46], [box, '#e2b84a', 0.01, -0.3, 0.05, 0.18, 0.06, 0.12], [tor(0.17, 0.025, Math.PI), '#6b2238', 0, -0.26, 0.05, 1, 1, 1, 0, Math.PI / 2]]), vmat(), 'R');
  G.kit('porteVoix', vrai('porteVoix') || fuse([[new THREE.CylinderGeometry(0.28, 0.07, 0.55, 18, 1, true).rotateX(Math.PI / 2), '#f4f4f4', 0, 0.02, 0.42], [new THREE.CylinderGeometry(0.29, 0.28, 0.06, 18, 1, true).rotateX(Math.PI / 2), '#e0382f', 0, 0.02, 0.72], [cyl, '#e0382f', 0, 0.02, 0.08, 0.16, 0.2, 0.16, Math.PI / 2], [box, '#333333', 0, -0.12, 0.15, 0.06, 0.22, 0.08]]), vmat({ side: THREE.DoubleSide, roughness: 0.4 }), 'R', { max: 60 });
  G.kit('trot', vrai('trottinette') || fuse([[box, '#2b2f3c', 0, 0.16, 0, 0.24, 0.07, 1.05], [box, '#ffffff', 0, 0.21, 0, 0.2, 0.03, 0.9], [cyl, '#c9ced8', 0, 0.62, 0.55, 0.06, 1, 0.06, -0.16], [cyl, '#2b2f3c', 0, 1.1, 0.47, 0.07, 0.62, 0.07, 0, 0, Math.PI / 2], ...[0.6, -0.5].flatMap((z) => [[cyl, '#15161b', 0, 0.12, z, 0.24, 0.08, 0.24, 0, 0, Math.PI / 2], [cyl, '#e9e9ee', 0, 0.12, z, 0.12, 0.09, 0.12, 0, 0, Math.PI / 2]])]), vmat({ roughness: 0.4 }), 'root', { max: 40 });
  G.kit('croissant', vrai('croissant') || fuse([0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i - 3) * 0.42, s = 0.42 - Math.abs(i - 3) * 0.075; return [ball, i % 2 ? '#d98a2e' : '#eba845', Math.sin(a) * 0.42, 0.3 - Math.cos(a) * 0.42, 0, s, s * 1.05, s, 0, 0, a]; })), vmat({ roughness: 0.55 }), 'root', { max: 60 });
  G.kit('manche', new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6).translate(0, 0.35, 0), new THREE.MeshStandardMaterial({ color: '#b98a55', roughness: 0.8 }), 'R');
  PLACARDS.forEach(([a, c, bg, fg], k) => G.kit('panneau' + k, new THREE.BoxGeometry(1, 0.66, 0.05).translate(0, 1.2, 0), [0, 0, 0, 0, 1, 1].map((f) => new THREE.MeshStandardMaterial(f ? { roughness: 0.85, map: canvasTex((g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = c ? [a, c] : [a]; L.forEach((t, i) => { let s = c ? 96 : 118; do g.font = `${s}px ${TXT}`; while (g.measureText(t).width > w - 36 && (s -= 3)); g.save(); g.translate(w / 2, h * (c ? 0.3 + 0.42 * i : 0.52)); g.rotate((k % 3 - 1) * 0.02); g.fillText(t, 0, 0); g.restore(); }); }, 384, 256) } : { color: '#e8dcc4', roughness: 0.9 })), 'R', { max: 24 }));
  G.kit('etoile', new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#ffe14d' }), 'root', { max: 160, shadow: false });
{ const m = vmat({ roughness: 0.85 }), gilet = fuse([[box, '#22356e', 0, 0.72, 0.02, 0.36, 0.34, 0.42], [box, '#ffffff', 0, 0.74, 0.02, 0.365, 0.07, 0.425]]); CHIEN.forEach((g, i) => G.kit('chien' + i, g, m, 'root', { max: 8 })); G.kit('gilet', gilet, m, 'root', { max: 8 }); }
  G.kit('banane', fuse([0, 1, 2, 3].map((i) => [ball, '#ffd83d', Math.cos(i * 1.57) * 0.2, 0.07, Math.sin(i * 1.57) * 0.2, 0.5, 0.09, 0.17, 0, -i * 1.57, -0.12]).concat([[ball, '#f7ecb0', 0, 0.12, 0, 0.22], [cyl, '#7a5a1d', 0, 0.24, 0, 0.06, 0.14, 0.06]])), vmat({ roughness: 0.5 }), 'root', { max: 40 });
  G.kit('foin', vrai('foin') || fuse([[cyl, '#e6bf55', 0, 0, 0, 1.6, 1.3, 1.6, 0, 0, Math.PI / 2], ...[-0.66, 0.66].flatMap((x) => [0.62, 0.42, 0.2].map((r) => [tor(r, 0.03), '#c1963a', x, 0, 0, 1, 1, 1, 0, Math.PI / 2])), ...[-0.35, 0.35].map((x) => [tor(0.805, 0.03), '#a3472f', x, 0, 0, 1, 1, 1, 0, Math.PI / 2])]), vmat({ roughness: 1 }), 'root', { max: 10 });
  G.kit('caillou', new THREE.DodecahedronGeometry(0.17), new THREE.MeshStandardMaterial({ color: '#d9d3c6', roughness: 0.9 }), 'root', { max: 60 });
  G.kit('tarte', vrai('tarte') || fuse([[cyl, '#d98a2e', 0, 0, 0, 0.7, 0.12, 0.7], [ball, '#fffaf0', 0, 0.1, 0, 0.62, 0.36, 0.62], [ball, '#e0304a', 0, 0.3, 0, 0.16]]), vmat(), 'root', { max: 20 });
  G.kit('grenade', fuse([[cyl, '#4b5a3a', 0, 0, 0, 0.16, 0.34, 0.16], [cyl, '#cfd6c4', 0, 0.2, 0, 0.1, 0.08, 0.1]]), vmat(), 'root', { max: 12 });
}

// ---------------------------------------------------------------- véhicules et boss
const roue = (x, y, z, r, w = 0.35) => [[cyl, '#17181d', x, y, z, r * 2, w, r * 2, 0, 0, Math.PI / 2], [cyl, '#d8dbe2', x * 1.02, y, z, r * 1.05, w * 1.04, r * 1.05, 0, 0, Math.PI / 2], [cyl, '#8b909c', x * 1.03, y, z, r * 0.4, w * 1.1, r * 0.4, 0, 0, Math.PI / 2]];
const crampons = (x, y, z, r, n = 14) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [box, '#17181d', x, y + Math.sin(a) * r, z + Math.cos(a) * r, 0.62, 0.16, 0.2, -a]; });
const mesh = (parts, o) => { const m = new THREE.Mesh(fuse(parts), vmat(o)); m.castShadow = m.receiveShadow = true; return m; };

// le fourgon : on lance par le panier fixé au toit (l'avant regarde vers +z)
export function makeVan() {
  const g = new THREE.Group(), B = '#2b4a9b', W = '#f4f6fa', V = monter('fourgon'), hoop = new THREE.Group(); hoop.position.set(0, 2.3, -0.6);
  if (V) g.add(V.group); else
  g.add(painted('fourgon', { 'body dark blue': W, 'body black': '#20283c' }), mesh([[box, B, 0, 1.16, -0.75, 2.17, 0.36, 3.5], [box, '#d3343f', 0, 0.94, -0.75, 2.175, 0.08, 3.5]], { roughness: 0.35 }));
  const t = new THREE.MeshStandardMaterial({ map: label('POLICE', 256, 64, B, '#ffffff', 50), roughness: 0.4 }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.34), t); p.position.set(s * 1.106, 1.18, -0.78); p.rotation.y = s * Math.PI / 2; g.add(p); }
  const gyro = [0, 1].map((i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: '#2f6bff' })); m.position.set(i ? 0.42 : -0.42, 2.44, 0.75); g.add(m); return m; });
  g.add(hoop);
  if (V) { const { panier, filet } = V.parts; hoop.add(panier, filet); filet.position.sub(panier.position); panier.position.set(0, 0, 0); return { group: g, gyro, hoop, net: filet }; }
  // le panier : planche, cercle, filet
  hoop.add(mesh([[box, '#39425c', 0, 0.9, 1.35, 0.14, 1.8, 0.14], ...[[0, 2.4, 2.2, 0.1], [0, 1.12, 2.2, 0.1], [1.05, 1.76, 0.1, 1.36], [-1.05, 1.76, 0.1, 1.36]].map(([x, y, w, h]) => [box, '#ffffff', x, y, 1.28, w, h, 0.1]), ...[[0, 1.62, 0.9, 0.07], [0, 2.02, 0.9, 0.07], [-0.42, 1.82, 0.07, 0.46], [0.42, 1.82, 0.07, 0.46]].map(([x, y, w, h]) => [box, '#e0382f', x, y, 1.28, w, h, 0.06]), [tor(1.05, 0.075), '#ff6a2b', 0, 1.1, 0.1, 1, 1, 1, Math.PI / 2]], { roughness: 0.4 }));
  { const v = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.25), new THREE.MeshBasicMaterial({ color: '#dff1ff', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); v.position.set(0, 1.76, 1.28); hoop.add(v); }
  const net = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 0.72, 1.05, 16, 4, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.65 })); net.position.set(0, 0.58, 0.1); hoop.add(net);
  return { group: g, gyro, hoop, net };
}
// le camion à eau (l'avant vers +z), sa lance orientable
export function makeTruck() {
  const g = new THREE.Group(), W = '#f4f6fa', B = '#2b4a9b', V = monter('canon');
  if (V) g.add(V.group); else g.add(painted('pompier', { 'body red': W, 'body white': B, 'body dark yellow': B, 'body grey': '#9aa6b8', 'flashers siren blue': '#2f6bff' }));
  const gyro = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: '#2f6bff' })); gyro.position.set(0, 2.36, 2.7); g.add(gyro);
  if (V) return { group: g, gyro, lance: V.parts.lance };
  const lance = new THREE.Group(); lance.position.set(0, 2.95, 0.9); lance.add(mesh([[cyl, '#39425c', 0, -0.1, 0, 0.9, 0.35, 0.9], [ball, '#4d5878', 0, 0.12, 0, 0.7], [cyl, '#39425c', 0, 0.18, 0.75, 0.24, 1.3, 0.24, Math.PI / 2], [cyl, '#ffcf33', 0, 0.18, 1.38, 0.32, 0.12, 0.32, Math.PI / 2]], { roughness: 0.35 })); g.add(lance);
  return { group: g, gyro, lance };
}
export function makeVip() { const V = monter('limousine', { teinte: '#14161f' }); if (V) { const g = new THREE.Group(); V.group.scale.set(1.04, 1.05, 0.74); V.group.position.z = -0.27; g.add(V.group); return g; } const g = new THREE.Group(), c = painted('limousine', { 'body black': '#0d0f16' }); c.scale.set(1.02, 1.05, 0.72); c.position.z = -0.27; g.add(c); g.add(mesh([[cyl, '#e9e9ee', 0.8, 1.15, 1.6, 0.03, 0.7, 0.03], [box, '#2b4fa8', 0.8, 1.4, 1.72, 0.02, 0.22, 0.11], [box, '#ffffff', 0.8, 1.4, 1.83, 0.02, 0.22, 0.11], [box, '#d3343f', 0.8, 1.4, 1.94, 0.02, 0.22, 0.11]])); return g; }
export function makeStand() { const g = new THREE.Group(), V = monter('boulangerie'); if (V) g.add(V.group); else g.add(mesh([[box, '#f4e3c0', 0, 0.55, 0, 2.5, 1.1, 1.7], [box, '#8f2430', 0, 1.13, 0, 2.7, 0.12, 1.9], [box, '#8f2430', -1.2, 1.7, 0.75, 0.1, 1.9, 0.1], [box, '#8f2430', -1.2, 1.7, -0.75, 0.1, 1.9, 0.1], [box, '#8f2430', 1.2, 1.7, 0.75, 0.1, 1.9, 0.1], [box, '#8f2430', 1.2, 1.7, -0.75, 0.1, 1.9, 0.1], ...Array.from({ length: 7 }, (_, i) => [box, i % 2 ? '#ffffff' : '#d8404a', 0, 2.72, -1.02 + i * 0.34, 3, 0.1, 0.34, 0, 0, 0])])); const p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.6), new THREE.MeshStandardMaterial({ map: label('CROISSANTS', 512, 128, '#8f2430', '#ffe9bd', 84) })); p.position.set(-1.27, 0.6, 0); p.rotation.y = -Math.PI / 2; p.scale.set(0.7, 1, 1); g.add(p); return g; }

export function makeBoss(k) {
  const g = new THREE.Group(), parts = {}, V = monter(k);
  if (V) {
    const p = V.parts; g.add(V.group); parts.body = p.corps;
    if (k === 'tracteur') { parts.wheels = [0, 1, 2, 3].map((i) => { const w = p['roue' + i]; w.userData.r = i < 2 ? 1 : 0.58; return w; }); parts.fork = p.fourche; }
    else if (k === 'sono') { parts.sp = [0, 1, 2, 3].map((i) => { const m = p['sp' + i]; m.userData.p = m.position.toArray(); return m; }); parts.disco = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 3), new THREE.MeshStandardMaterial({ color: '#dfe8ff', metalness: 1, roughness: 0.12, flatShading: true, envMapIntensity: 3 })); parts.disco.position.set(0, 5.05, 0.6); parts.disco.castShadow = true; g.add(parts.disco); }
    else parts.head = p.tete;
  } else if (k === 'tracteur') {
    const R = '#d8402f', D = '#8f261c';
    parts.body = mesh([[box, R, 0, 1.45, 1.15, 1.25, 0.95, 2.3], [box, D, 0, 1.45, 2.32, 1.1, 0.8, 0.08], ...[0, 1, 2, 3].map((i) => [box, '#20222b', 0, 1.18 + i * 0.18, 2.37, 0.9, 0.07, 0.04]), [box, R, 0, 1.25, -0.65, 1.7, 0.7, 1.7], [box, '#20222b', 0, 0.85, 0.3, 0.9, 0.5, 3.6], [cyl, '#20222b', 0.42, 2.5, 1.5, 0.16, 1.4, 0.16], [cyl, '#8b909c', 0.42, 3.2, 1.5, 0.22, 0.2, 0.22], [box, '#ffe9a8', 0.4, 1.75, 2.35, 0.26, 0.22, 0.06], [box, '#ffe9a8', -0.4, 1.75, 2.35, 0.26, 0.22, 0.06], ...[[0.72, 0.1], [-0.72, 0.1], [0.72, -1.4], [-0.72, -1.4]].map(([x, z]) => [box, '#20222b', x, 2.5, z, 0.09, 1.9, 0.09]), [box, R, 0, 3.5, -0.65, 1.9, 0.14, 1.95], [box, '#20222b', 0, 1.75, -1.05, 0.7, 0.2, 0.6], [box, R, 1.12, 1.95, -0.95, 0.55, 0.12, 1.9], [box, R, -1.12, 1.95, -0.95, 0.55, 0.12, 1.9], [cyl, '#20222b', 0, 2.05, 0.15, 0.55, 0.06, 0.55, 0.9]], { roughness: 0.4 }); g.add(parts.body);
    parts.wheels = [[1.12, 1.0, -0.95, 1.0, 0.6], [-1.12, 1.0, -0.95, 1.0, 0.6], [0.8, 0.58, 1.75, 0.58, 0.4], [-0.8, 0.58, 1.75, 0.58, 0.4]].map(([x, y, z, r, w]) => { const m = mesh([...roue(0, 0, 0, r * 0.95, w), [cyl, '#ffcf33', 0, 0, 0, r * 1.05, w * 1.06, r * 1.05, 0, 0, Math.PI / 2], ...crampons(0, 0, 0, r * 0.95).map((p) => { p[5] = w; return p; })]); m.position.set(x, y, z); m.userData.r = r; g.add(m); return m; });
    parts.fork = mesh([[box, '#8b909c', 0, 0.75, 2.9, 1.9, 0.14, 0.14], ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => [cone, '#c9ced8', x, 0.68, 3.4, 0.12, 1, 0.12, Math.PI / 2])]); g.add(parts.fork);
  } else if (k === 'sono') {
    parts.body = mesh([[box, '#2c2f45', 0, 0.85, 0, 3.4, 0.5, 4.6], [box, '#ff4f8b', 0, 1.13, 0, 3.5, 0.1, 4.7], [box, '#454a6b', 0, 1.5, -2.6, 2.6, 1.9, 1.3], [box, '#9fd0ff', 0, 1.8, -3.27, 2.2, 0.7, 0.06], ...[-1.3, 1.3].flatMap((x) => [roue(x, 0.5, 1.4, 0.5), roue(x, 0.5, -1.6, 0.5)]).flat(), [box, '#20222b', 0, 1.75, 0.6, 1.9, 1.1, 0.8], [box, '#3ff0d0', 0, 2.32, 0.6, 1.7, 0.05, 0.6]], { roughness: 0.4 }); g.add(parts.body);
    parts.sp = [[-1.05, 2, 1.7], [1.05, 2, 1.7], [-1.05, 3.55, 1.7], [1.05, 3.55, 1.7]].map(([x, y, z], i) => { const m = mesh([[box, '#1a1c28', 0, 0, 0, 1.5, 1.5, 1.1], [cyl, '#0c0d13', 0, -0.12, 0.56, 1.15, 0.06, 1.15, Math.PI / 2], [cone, '#4a4f70', 0, -0.12, 0.56, 0.9, 0.2, 0.9, -Math.PI / 2], [ball, '#ff4f8b', 0, -0.12, 0.6, 0.35], [cyl, '#4a4f70', 0.45, 0.56, 0.56, 0.3, 0.06, 0.3, Math.PI / 2], [cyl, '#4a4f70', -0.45, 0.56, 0.56, 0.3, 0.06, 0.3, Math.PI / 2]], { roughness: 0.5 }); m.position.set(x, y, z); m.userData.p = [x, y, z]; g.add(m); return m; });
    parts.disco = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: '#dfe8ff', metalness: 1, roughness: 0.12, flatShading: true, envMapIntensity: 3 })); parts.disco.position.set(0, 5.1, 0.6); parts.disco.castShadow = true; g.add(parts.disco); g.add(mesh([[box, '#454a6b', -1.6, 3.3, 0.3, 0.12, 4.2, 0.12], [box, '#454a6b', 1.6, 3.3, 0.3, 0.12, 4.2, 0.12], [box, '#454a6b', 0, 5.9, 0.3, 3.4, 0.14, 0.14], [cyl, '#8b909c', 0, 5.75, 0.55, 0.04, 0.3, 0.04]]));
  } else {
    const Y = '#ffd62e', O = '#ff8a1f', gl = { roughness: 0.18, metalness: 0.05 };
    parts.body = mesh([[ball, Y, 0, 1.75, -0.1, 4.4, 3.3, 5], [ball, Y, 0, 2.6, -2.2, 1.7, 1.6, 1.8, 0.6], [ball, '#ffc814', 1.95, 1.95, -0.3, 1.1, 1.9, 2.9, 0.15], [ball, '#ffc814', -1.95, 1.95, -0.3, 1.1, 1.9, 2.9, 0.15], [cyl, '#e9a50c', 0, 0.35, -0.1, 3.4, 0.12, 3.8]], gl); g.add(parts.body);
    parts.head = new THREE.Group(); parts.head.position.set(0, 3.1, 1.35); parts.head.add(mesh([[ball, Y, 0, 0.8, 0.1, 2.7, 2.6, 2.7], [ball, O, 0, 0.55, 1.5, 1.5, 0.5, 1.3, -0.08], [ball, '#e06a0c', 0, 0.3, 1.4, 1.25, 0.34, 1.1, 0.1], ...[-1, 1].flatMap((s) => [[ball, '#ffffff', s * 0.62, 1.15, 1.05, 0.72, 0.8, 0.5], [ball, '#15161b', s * 0.62, 1.12, 1.28, 0.36, 0.42, 0.24], [ball, '#ffffff', s * 0.55, 1.24, 1.4, 0.12], [box, '#15161b', s * 0.62, 1.64, 1.1, 0.75, 0.13, 0.16, 0, 0, s * 0.42]]), [cone, Y, 0, 2.15, -0.1, 0.4, 0.7, 0.4, -0.35]], gl)); g.add(parts.head);
  }
  g.userData.parts = parts; return g;
}
