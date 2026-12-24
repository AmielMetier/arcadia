// CRS vs Manifs — tout le monde à l'écran, animé, en quelques appels de dessin. Les personnages (Quaternius, CC0) sont joués une fois au
// chargement, os par os et image par image, dans une texture ; ensuite la carte graphique plie elle-même chaque copie (InstancedMesh).
// Les accessoires (casque, bouclier, pancarte, chapeau…) suivent la tête ou les mains, dont les positions sont gardées à part.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { gltfLoader } from '../../shared/vendor/three/gltf-draco.js';

// 13 silhouettes : le premier est le CRS. Pour chacune, ce qui se teint : matière (ou 'Morceau:matière') → 1 haut, 2 bas, 5 cheveux.
const LOOKS = {
  'm-swat': { Swat: 1, Swat_Black: 2 },
  'm-casual': { 'Body:White': 1, LightBlue: 2, Hair: 5 }, 'm-beach': { 'Body:White': 1, 'Legs:Red_Dark': 2, Hair: 5 }, 'm-hoodie': { 'Body:Purple': 1, LightBlue: 2, Hair: 5 },
  'm-punk': { 'Body:White': 1, LightBlue: 2, 'Head:Red': 5, 'Head:Red_Dark': 5 }, 'm-suit': { Hair: 5 }, 'm-worker': {}, 'm-farmer': {},
  'w-a': { 'Body:White': 1, 'Legs:Orange': 2, Hair_Blond: 5, Hair_Brown: 5 }, 'w-b': { LimeGreen: 1, 'Head:Red': 5 }, 'w-punk': { 'Body:Pink': 1, 'Head:Pink': 5 }, 'w-suit': { Hair_Blond: 5, Hair_Brown: 5 }, 'w-worker': {},
};
export const MODELS = Object.keys(LOOKS), MOD = Object.fromEntries(MODELS.map((n, i) => [n, i]));
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const S = Math.sin;

// Animations : [clip d'origine, images par seconde, retouche (bras, jambes) selon le temps u de 0 à 1]
const guard = (P) => { P('UpperArm.L', 'LowerArm.L', V(0.35, -0.75, 0.6)); P('LowerArm.L', 'Wrist.L', V(-0.35, 0.12, 0.95)); P('UpperArm.R', 'LowerArm.R', V(-0.45, -0.85, 0.05)); P('LowerArm.R', 'Wrist.R', V(0.05, 0.25, 0.95)); };
const sign = (P) => { P('UpperArm.R', 'LowerArm.R', V(-0.35, 0.1, 0.75)); P('LowerArm.R', 'Wrist.R', V(0.1, 0.95, 0.25)); };
const mega = (P) => { P('UpperArm.R', 'LowerArm.R', V(-0.55, -0.15, 0.7)); P('LowerArm.R', 'Wrist.R', V(0.55, 0.75, 0.2)); };
const arms = (P, a) => { P('UpperArm.L', 'LowerArm.L', V(0.55 + a, 0.8, 0.1)); P('LowerArm.L', 'Wrist.L', V(0.1 - a, 1, 0.1)); P('UpperArm.R', 'LowerArm.R', V(-0.55 + a, 0.8, 0.1)); P('LowerArm.R', 'Wrist.R', V(-0.1 - a, 1, 0.1)); };
const CLIPS = {
  idle: ['Idle', 12], walk: ['Walk', 30], run: ['Run', 30], punch: ['Punch', 30], hit: ['Hit', 30], cheer: ['Wave', 24],
  guard: ['Idle', 12, guard], guardWalk: ['Walk', 30, guard], guardRun: ['Run', 30, guard],
  bash: ['Idle', 30, (P, u) => { const k = S(Math.min(1, u * 1.6) * Math.PI); guard(P); P('UpperArm.L', 'LowerArm.L', V(0.3, -0.35 + 0.3 * k, 0.5 + 1.4 * k)); P('LowerArm.L', 'Wrist.L', V(-0.3 + 0.2 * k, 0.1, 1)); P('Abdomen', 'Torso', V(0, 1, 0.12 + 0.35 * k)); P('UpperLeg.L', 'LowerLeg.L', V(0.05, -1, 0.15 + 0.6 * k)); P('UpperLeg.R', 'LowerLeg.R', V(-0.05, -1, -0.1 - 0.35 * k)); }, 0.4],
  sign: ['Idle', 12, sign], signWalk: ['Walk', 30, sign], mega: ['Idle', 12, mega], megaWalk: ['Walk', 30, mega],
  shout: ['Idle', 16, (P, u) => { const a = S(u * Math.PI * 4); P('UpperArm.R', 'LowerArm.R', V(-0.35, 0.75 + 0.35 * a, 0.35)); P('LowerArm.R', 'Wrist.R', V(0.1, 1, 0.15)); }, 1.2],
  lift: ['Idle', 12, (P) => arms(P, 0)], liftWalk: ['Walk', 30, (P) => arms(P, 0)],
  fly: ['Idle', 24, (P, u) => { const a = S(u * Math.PI * 4) * 0.5, b = S(u * Math.PI * 4 + 1.4) * 0.7; arms(P, a); P('UpperLeg.L', 'LowerLeg.L', V(0.25, -0.8, 0.5 + b)); P('UpperLeg.R', 'LowerLeg.R', V(-0.25, -0.8, 0.5 - b)); P('LowerLeg.L', 'Foot.L', V(0.1, -1, -0.5)); P('LowerLeg.R', 'Foot.R', V(-0.1, -1, -0.5)); }, 1],
  ride: ['Idle', 12, (P) => { for (const [s, x] of [['L', 0.3], ['R', -0.3]]) { P('UpperArm.' + s, 'LowerArm.' + s, V(x, -0.75, 0.6)); P('LowerArm.' + s, 'Wrist.' + s, V(-x * 0.4, 0.05, 1)); } P('UpperLeg.L', 'LowerLeg.L', V(0, -1, 0.3)); P('LowerLeg.L', 'Foot.L', V(0, -1, -0.25)); P('UpperLeg.R', 'LowerLeg.R', V(0, -1, -0.15)); }, 1],
  crouch: ['Idle', 16, (P, u) => { const k = 0.08 * S(u * Math.PI * 6); P('Abdomen', 'Torso', V(0, 0.75, 0.7 + k)); P('UpperLeg.L', 'LowerLeg.L', V(0.2, -0.8, 0.6)); P('LowerLeg.L', 'Foot.L', V(0, -0.9, -0.5)); P('UpperLeg.R', 'LowerLeg.R', V(-0.2, -0.9, -0.35)); P('UpperArm.L', 'LowerArm.L', V(0.5, -0.8, 0.3)); P('UpperArm.R', 'LowerArm.R', V(-0.5, -0.8, 0.3)); }, 1],
};

const VERT = `
uniform highp sampler2D boneTex; attribute vec4 bIdx; attribute vec4 bWgt; attribute vec4 vc; attribute vec4 iAnim; attribute vec3 iSkin; attribute vec3 iTop; attribute vec3 iPant; attribute vec3 iHair; varying vec3 vCol; varying float vFlash; 
mat4 boneAt(float b, float f) { int x = int(b) * 3, y = int(f); vec4 a = texelFetch(boneTex, ivec2(x, y), 0), c = texelFetch(boneTex, ivec2(x + 1, y), 0), d = texelFetch(boneTex, ivec2(x + 2, y), 0); return mat4(a.x, c.x, d.x, 0., a.y, c.y, d.y, 0., a.z, c.z, d.z, 0., a.w, c.w, d.w, 1.); }
mat4 boneMix(float b) { return boneAt(b, iAnim.x) * (1. - iAnim.z) + boneAt(b, iAnim.y) * iAnim.z; }
mat4 poseMat() { mat4 m = boneMix(bIdx.x) * bWgt.x; if (bWgt.y > .01) m += boneMix(bIdx.y) * bWgt.y; if (bWgt.z > .01) m += boneMix(bIdx.z) * bWgt.z; if (bWgt.w > .01) m += boneMix(bIdx.w) * bWgt.w; return m; }
`;
function patch(mat, tex, color) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.boneTex = { value: tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <begin_vertex>', 'vec3 transformed = (poseMat() * vec4(position, 1.)).xyz; if (vc.w > 4.5 && vc.w < 5.5 && iHair.x < 0.) transformed = vec3(0., 1.2, 0.);' + (color ? '\nvCol = vc.w < .5 ? iSkin * vc.rgb : vc.w < 1.5 ? iTop : vc.w < 2.5 ? iPant : vc.w < 5.5 ? iHair : vc.rgb; vFlash = iAnim.w;' : ''));
    if (color) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(poseMat()) * normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying float vFlash;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vCol;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(vFlash);');
    }
  };
  mat.customProgramCacheKey = () => 'gens' + (color ? 1 : 0);
  return mat;
}

// les sommets de ces modèles sont couchés et au centième (Z vers le haut, armature × 100) : on les redresse une fois pour toutes
const UP = new THREE.Matrix4().makeScale(100, 100, 100).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), DOWN = UP.clone().invert();
const clean = (n) => n.replace(/[._]/g, ''), RIGS = {};
// le squelette et ses animations, communs à tous les hommes (et à toutes les femmes) : une texture par gabarit
function bakeRig(gltf) {
  const root = gltf.scene, bones = [], inv = [], seen = {}; root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.bones.forEach((b, i) => { const n = clean(b.name); if (!seen[n] && !/^(Index|Middle|Ring|Pinky|Thumb)\d/.test(n)) { seen[n] = 1; bones.push(b); inv.push(o.skeleton.boneInverses[i].clone().multiply(DOWN)); } }); });
  const all = {}; root.traverse((o) => { all[clean(o.name)] ??= o; }); const B = (n) => all[clean(n)], at = (n) => bones.indexOf(B(n));
  // les pieds ne sont pas accrochés aux jambes dans ce squelette : quand on plie une jambe, on les ramène au bout
  const m4 = new THREE.Matrix4(), foot = {}; for (const s of 'LR') foot[s] = new THREE.Matrix4().multiplyMatrices(inv[at('LowerLeg.' + s)], m4.copy(inv[at('Foot.' + s)]).invert());
  const follow = (s) => { const f = B('Foot.' + s); m4.multiplyMatrices(B('LowerLeg.' + s).matrixWorld, foot[s]); f.parent.updateWorldMatrix(true, false); m4.premultiply(new THREE.Matrix4().copy(f.parent.matrixWorld).invert()).decompose(f.position, f.quaternion, f.scale); f.updateWorldMatrix(false, true); };
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const aim = (bn, cn, dir) => { // plier un os pour que le suivant soit dans la direction voulue
    const b = B(bn), c = B(cn); b.updateWorldMatrix(true, true); pa.setFromMatrixPosition(b.matrixWorld); pb.setFromMatrixPosition(c.matrixWorld).sub(pa).normalize();
    q0.setFromUnitVectors(pb, dir); b.parent.getWorldQuaternion(q1); b.quaternion.premultiply(q1.clone().invert().multiply(q0).multiply(q1)); b.updateWorldMatrix(false, true);
    if (/Leg/.test(bn)) follow(bn.slice(-1));
  };
  const frames = [], joints = [], clips = {}, mixer = new THREE.AnimationMixer(root), hi = at('Head'), ti = at('Torso'), rest = bones.map((b) => [b, b.position.clone(), b.quaternion.clone()]);
  for (const [name, [src, fps, post, len]] of Object.entries(CLIPS)) {
    const clip = gltf.animations.find((a) => a.name === src); if (!clip) continue;
    mixer.stopAllAction(); mixer.clipAction(clip).play(); const dur = len || clip.duration, n = Math.max(2, Math.round(dur * fps)), start = frames.length;
    for (let f = 0; f < n; f++) {
      const u = f / n; for (const [b, p, q] of rest) { b.position.copy(p); b.quaternion.copy(q); } mixer.setTime(len ? u * Math.min(0.6, clip.duration) : u * dur); root.updateMatrixWorld(true); if (src === 'Run') for (const s of 'LR') { const ft = B('Foot.' + s), q = ft.quaternion.clone(); follow(s); ft.quaternion.slerp(q, 0.45); root.updateMatrixWorld(true); } if (post) { post(aim, u); root.updateMatrixWorld(true); }
      const row = new Float32Array(bones.length * 12), J = {};
      bones.forEach((b, i) => { m4.multiplyMatrices(b.matrixWorld, inv[i]); const e = m4.elements; row.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], i * 12); if (i === hi) J.head = m4.clone(); if (i === ti) J.torso = m4.clone(); });
      for (const s of 'LR') J[s] = new THREE.Vector3().setFromMatrixPosition(B('Middle1.' + s).matrixWorld); frames.push(row); joints.push(J);
    }
    clips[name] = { at: start, n, dur };
  }
  const W = bones.length * 3, data = new Float32Array(W * 4 * frames.length); frames.forEach((r, i) => data.set(r, i * W * 4));
  const tex = new THREE.DataTexture(data, W, frames.length, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  return { tex, clips, joints, index: Object.fromEntries(bones.map((b, i) => [clean(b.name), i])) };
}
function bake(gltf, name) {
  const rig = RIGS[name[0]] ??= bakeRig(gltf), look = LOOKS[name], pos = [], nor = [], idx = [], bi = [], bw = [], vc = [], v = new THREE.Vector3(), head = new THREE.Box3(), torso = new THREE.Box3();
  gltf.scene.traverse((m) => {
    if (!m.isSkinnedMesh) return; const g = m.geometry, off = pos.length / 3, A = g.attributes, mat = (m.material.name || '').replace(/\.\d+$/, ''), piece = /(Head|Body|Legs|Feet)/.exec(m.name + ' ' + m.parent.name)?.[1] || '';
    const map = m.skeleton.bones.map((b) => rig.index[clean(b.name)] ?? 0), pt = /^Skin/.test(mat) ? 0 : look[piece + ':' + mat] ?? look[mat] ?? 6, c = pt ? m.material.color : new THREE.Color(mat === 'Skin_Darker' ? 0.8 : 1, 1, 1).setScalar(mat === 'Skin_Darker' ? 0.8 : 1);
    for (let i = 0; i < A.position.count; i++) {
      v.fromBufferAttribute(A.position, i).applyMatrix4(m.bindMatrix).applyMatrix4(UP); pos.push(v.x, v.y, v.z); const w = [A.skinWeight.getX(i), A.skinWeight.getY(i), A.skinWeight.getZ(i), A.skinWeight.getW(i)], j = [A.skinIndex.getX(i), A.skinIndex.getY(i), A.skinIndex.getZ(i), A.skinIndex.getW(i)].map((x) => map[x]), s = w[0] + w[1] + w[2] + w[3] || 1;
      let h = 0; for (let k = 0; k < 4; k++) if (j[k] === rig.index.Head) h += w[k]; if (h > 0.6 && (pt === 0 || name === 'm-swat')) head.expandByPoint(v); if (piece === 'Body' && h === 0 && Math.abs(v.x) < 0.17) torso.expandByPoint(v);
      v.fromBufferAttribute(A.normal, i).transformDirection(UP); nor.push(v.x, v.y, v.z); bi.push(...j); bw.push(...w.map((q) => q / s)); vc.push(c.r, c.g, c.b, pt);
    }
    for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off);
  });
  const zone = (b) => ({ c: b.getCenter(new THREE.Vector3()), s: b.getSize(new THREE.Vector3()) }), geo = new THREE.BufferGeometry();
  geo.setIndex(idx); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['bIdx', bi, 4], ['bWgt', bw, 4], ['vc', vc, 4]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  return { geo, tex: rig.tex, clips: rig.clips, joints: rig.joints, head: zone(head), torso: zone(torso) };
}

// une carte graphique n'accepte que 16 attributs : l'éclat d'un coup voyage avec l'animation (w), la partie du corps avec la couleur (w)
const ATT = [['iAnim', 4], ['iSkin', 3], ['iTop', 3], ['iPant', 3], ['iHair', 3]];
const WIDE = 1.2, TALL = 1.1; // un peu plus trapus et plus grands que nature : la caméra est haute, il faut les lire d'un coup d'œil
export class Gens {
  static async load(base = 'models/perso/') { const gl = gltfLoader(); return (await Promise.all(MODELS.map((m) => gl.loadAsync(base + m + '.glb')))).map((g, i) => bake(g, MODELS[i])); }
  constructor(scene, baked, max = 90) {
    this.scene = scene; this.kits = {}; this.cols = new Map();
    this.sets = baked.map((b, i) => {
      const cap = i === 0 ? 60 : max, geo = b.geo.clone(), attr = {};
      for (const [n, s] of ATT) { attr[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, attr[n]); }
      const mesh = new THREE.InstancedMesh(geo, patch(new THREE.MeshStandardMaterial({ roughness: i ? 0.85 : 0.62, metalness: 0 }), b.tex, true), cap);
      mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), b.tex, false);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
      return { mesh, attr, cap, n: 0, clips: b.clips, joints: b.joints, head: new THREE.Matrix4().compose(b.head.c, new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(Math.max(b.head.s.x, b.head.s.y, b.head.s.z) / 2)), torso: new THREE.Matrix4().compose(b.torso.c, new THREE.Quaternion(), b.torso.s) };
    });
    this.M = new THREE.Matrix4(); this.J = null; this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.t1 = new THREE.Matrix4(); this.t2 = new THREE.Matrix4();
  }
  color(c) { let v = this.cols.get(c); if (!v) this.cols.set(c, v = new THREE.Color(c).toArray()); return v; }
  // un accessoire : géométrie, matière, repère qu'il suit ('head', 'torso' : coordonnées du corps bras en croix ; 'L', 'R' : la main ; 'root')
  kit(name, geo, mat, on = 'root', { max = 120, shadow = true, order = 0 } = {}) { const m = new THREE.InstancedMesh(geo, mat, max); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.renderOrder = order; this.scene.add(m); this.kits[name] = { m, on, n: 0, max }; }
  begin() { for (const s of this.sets) s.n = 0; for (const k of Object.values(this.kits)) k.n = 0; }
  // o : { m (modèle), x, y, z, yaw, tilt, roll, k (taille), clip, t (secondes), once, skin, top, pant, hair, flash, pivot }
  add(o) {
    const S = this.sets[o.m], C = S.clips[o.clip] || S.clips.idle; this.J = null;
    let f = o.t / C.dur * C.n; if (o.once) f = Math.min(C.n - 1.001, Math.max(0, f)); else { f %= C.n; if (f < 0) f += C.n; }
    const a = Math.floor(f), b = o.once ? Math.min(C.n - 1, a + 1) : (a + 1) % C.n, k = o.k || 1;
    this.q.setFromEuler(this.e.set(o.tilt || 0, o.yaw, o.roll || 0)); this.M.compose(this.p.set(o.x, o.y || 0, o.z), this.q, this.s.set(k * WIDE, k * TALL, k * WIDE));
    if (o.pivot) this.M.multiply(this.t1.makeTranslation(0, -o.pivot, 0)); // tourner autour du ventre, pas des pieds
    if (S.n >= S.cap) return;
    const i = S.n++, A = S.attr; S.mesh.setMatrixAt(i, this.M);
    A.iAnim.setXYZW(i, C.at + a, C.at + b, f - a, o.flash || 0); A.iSkin.set(this.color(o.skin), i * 3); A.iTop.set(this.color(o.top), i * 3); A.iPant.set(this.color(o.pant), i * 3); if (o.bald) A.iHair.setX(i, -1); else A.iHair.set(this.color(o.hair), i * 3);
    this.S = S; this.J = S.joints[C.at + (f - a > 0.5 ? b : a)];
  }
  // pose un accessoire sur le dernier personnage ajouté ; local : matrice dans le repère de l'accessoire
  wear(name, local, color) {
    const K = this.kits[name]; if (!K || K.n >= K.max || !this.J) return;
    const m = this.t1.copy(this.M);
    if (K.on === 'head') m.multiply(this.J.head).multiply(this.S.head); else if (K.on === 'torso') m.multiply(this.J.torso).multiply(this.S.torso); else if (K.on === 'L' || K.on === 'R') m.multiply(this.t2.makeTranslation(this.J[K.on].x, this.J[K.on].y, this.J[K.on].z));
    if (local) m.multiply(local);
    K.m.setMatrixAt(K.n, m); if (color) K.m.setColorAt(K.n, this.c4(color)); K.n++;
  }
  // un accessoire posé dans le monde, sans personne
  put(name, matrix, color) { const K = this.kits[name]; if (!K || K.n >= K.max) return; K.m.setMatrixAt(K.n, matrix); if (color) K.m.setColorAt(K.n, this.c4(color)); K.n++; }
  c4(c) { this._c ??= new THREE.Color(); return this._c.fromArray(this.color(c)); }
  end() {
    for (const s of this.sets) { s.mesh.count = s.n; s.mesh.instanceMatrix.needsUpdate = true; for (const a of Object.values(s.attr)) a.needsUpdate = true; }
    for (const k of Object.values(this.kits)) { k.m.count = k.n; k.m.visible = k.n > 0; k.m.instanceMatrix.needsUpdate = true; if (k.m.instanceColor) k.m.instanceColor.needsUpdate = true; }
  }
}
