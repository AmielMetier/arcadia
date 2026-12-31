// CRS vs Manifs — les modèles et textures chargés (tous CC0, voir models/LISEZMOI.md). PK[nom] = morceaux { geo, mat } d'une pièce ;
// sol(nom) = les trois textures d'un sol ; ciel(nom) = un ciel panoramique.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { gltfLoader } from '../../shared/vendor/three/gltf-draco.js';

export const PK = {}, SOLS = {}, CIELS = [], CHIEN = []; // CHIEN : dix images de galop puis l'attente, prêtes à dessiner
const url = (p) => new URL('../' + p, import.meta.url).href;
// modèles faits dans Blender (tools/jeux3d/cordon.py) : PIECES.fourgon = [{ p: partie, at: pivot, m: matière, geo }] ; vide si le fichier manque, les anciennes formes servent alors
export const PIECES = {};
const REGLAGES = { equipe: [0.28, 0.05], vernis: [0.3, 0.05], mat: [0.82, 0], chrome: [0.28, 0.75], verre: [0.08, 0.2], gonfle: [0.16, 0.03] };
export const matPiece = (m) => { const [roughness, metalness] = REGLAGES[m] || REGLAGES.mat, x = m === 'lueur' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: m === 'mat' ? THREE.DoubleSide : THREE.FrontSide }); x.name = m === 'equipe' ? 'equipe' : 'piece_' + m; x.userData.piece = true; return x; };
// un modèle entier : un groupe par partie mobile, posé sur son pivot
export function monter(nom, { teinte = null } = {}) {
  if (!PIECES[nom]) return null; const M = {}, parts = {}, group = new THREE.Group();
  for (const d of PIECES[nom]) { let g = parts[d.p]; if (!g) { g = parts[d.p] = new THREE.Group(); g.position.fromArray(d.at); group.add(g); } const mat = M[d.m] ??= matPiece(d.m); if (teinte && d.m === 'equipe') mat.color.set(teinte); const m = new THREE.Mesh(d.geo, mat); m.castShadow = d.m !== 'lueur'; m.receiveShadow = true; g.add(m); }
  return { group, parts };
}
export async function loadPacks() {
  const gl = gltfLoader(), tl = new THREE.TextureLoader();
  const tex = (n, srgb) => tl.loadAsync(url(`tex/${n}.webp`)).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  await Promise.all([
    window.Pieces ? window.Pieces.load(THREE, url('models/pieces.bin?v=1')).then((L) => { const M = {}; for (const [n, D] of Object.entries(L)) { PIECES[n] = D; if (D.every((d) => d.p === 'corps')) PK['b_' + n] = D.map((d) => ({ geo: d.geo, mat: M[d.m] ??= matPiece(d.m) })); } }).catch(() => {}) : null,
    ...['ville', 'rue', 'arbres', 'vehicules'].map(async (f) => { const g = await gl.loadAsync(url(`models/${f}.glb`)); g.scene.updateMatrixWorld(true); for (const n of g.scene.children) { const L = PK[n.name] = []; n.traverse((o) => { if (o.isMesh) { if (o.material.map) o.material.map.anisotropy = 8; L.push({ geo: o.geometry.applyMatrix4(o.matrixWorld), mat: o.material }); } }); } }),
    gl.loadAsync(url('models/chien.glb')).then(chien),
    ...['bitume', 'trottoir', 'paves', 'quai', 'place', 'enduit'].map(async (n) => { const [d, no, a] = await Promise.all([tex(n + '_d', true), tex(n + '_n'), tex(n + '_a')]); SOLS[n] = { d, n: no, a }; }),
    ...['jour', 'soir', 'nuit'].map(async (n, i) => { const t = await tl.loadAsync(url(`tex/ciel_${n}.webp`)); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; CIELS[i] = t; }),
  ]);
}
// une pièce entière en un seul maillage coloré (véhicules) ; paint : nom de matière → couleur
export function painted(name, paint = {}, fallback = null) {
  const g = new THREE.Group(); for (const { geo, mat } of PK[name]) { const c = paint[mat.name], glass = mat.name === 'windows', m = new THREE.MeshStandardMaterial({ color: c || (glass ? '#1d2a38' : fallback && /^body/.test(mat.name) ? fallback : mat.color), roughness: glass ? 0.06 : /tire/.test(mat.name) ? 0.9 : 0.3, metalness: glass ? 0.2 : /wheel/.test(mat.name) ? 0.7 : 0.1, envMapIntensity: glass ? 2 : 1.2 }); if (/headlight/.test(mat.name)) { m.emissive.set('#fff2c8'); m.emissiveIntensity = 0.5; } if (/rear/.test(mat.name)) { m.color.set('#c01818'); m.emissive.set('#7a0808'); } const o = new THREE.Mesh(geo, m); o.name = mat.name; o.castShadow = o.receiveShadow = true; g.add(o); }
  return g;
}
const POIL = { Material: '#2c211b', 'Material.006': '#17120f', 'Material.001': '#c98a4c', 'Material.002': '#0c0c0c', 'Material.003': '#e3b27c' };
function chien(g) {
  const mix = new THREE.AnimationMixer(g.scene), v = new THREE.Vector3(), c = new THREE.Color();
  const pose = (clip, u) => { mix.stopAllAction(); const a = g.animations.find((x) => x.name === clip); mix.clipAction(a).play(); mix.setTime(a.duration * u); g.scene.updateMatrixWorld(true); const pos = [], col = [], idx = []; g.scene.traverse((o) => { if (!o.isMesh) return; const P = o.geometry.attributes.position, off = pos.length / 3; c.set(POIL[o.material.name] || POIL[o.material.name.replace(/(\d{3})$/, '.$1')] || '#c98a4c'); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } for (let i = 0; i < o.geometry.index.count; i++) idx.push(off + o.geometry.index.getX(i)); }); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(idx); G.computeVertexNormals(); return G; };
  const L = []; for (let i = 0; i < 10; i++) L.push(pose('Gallop', i / 10)); L.push(pose('Idle', 0.2)); L[10].computeBoundingBox(); const b = L[10].boundingBox, k = 1.15 / (b.max.y - b.min.y); for (const G of L) G.scale(k, k, k).translate(0, -b.min.y * k, 0); CHIEN.push(...L);
}
