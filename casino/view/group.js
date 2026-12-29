// Moins de dessins par image : la salle compte plus de deux mille petits objets, et chacun coûte un appel à la carte graphique.
// mergeStatic réunit ce qui ne bouge jamais, par matière et par quartier de la salle (ce qui est hors champ n'est pas dessiné).
// createCrowd pose les objets répétés (chaises, tabourets, plantes, détails des bornes) en un seul appel par matière, chacun
// en version de près ou de loin selon la distance.
import * as THREE from '../../shared/vendor/three/three.module.min.js';

const ZONE = 16; // mètres
const v = new THREE.Vector3(), nm = new THREE.Matrix3();

// réunit des morceaux { geo, matrix, uvMatrix } en une géométrie ; raw : garde aussi les coordonnées d'origine (uv1), pour le relief
function join(parts, { bakeUv = null, raw = false } = {}) {
  let nv = 0, ni = 0;
  for (const p of parts) { // seulement les sommets utilisés (les versions de loin en laissent beaucoup de côté)
    const n = p.geo.attributes.position.count, ix = p.geo.index, map = new Int32Array(n).fill(-1), order = [], idx = new Uint32Array(ix ? ix.count : n);
    for (let i = 0; i < idx.length; i++) { const a = ix ? ix.getX(i) : i; if (map[a] < 0) { map[a] = order.length; order.push(a); } idx[i] = map[a]; }
    p.order = order; p.idx = idx; nv += order.length; ni += idx.length;
  }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), uv1 = raw ? new Float32Array(nv * 2) : null, bk = bakeUv ? new Float32Array(nv * 2) : null, col = parts[0].geo.attributes.color ? new Uint8Array(nv * 4).fill(255) : null;
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let o = 0, k = 0;
  for (const p of parts) {
    const { position, normal, uv: tex, color } = p.geo.attributes; nm.getNormalMatrix(p.matrix);
    p.order.forEach((a, j) => {
      const at = o + j;
      v.fromBufferAttribute(position, a).applyMatrix4(p.matrix).toArray(pos, at * 3);
      if (bk) bakeUv(v, p.bake).forEach((q, n) => { bk[at * 2 + n] = q; });
      v.fromBufferAttribute(normal, a).applyMatrix3(nm).normalize().toArray(nor, at * 3);
      if (col && color) for (let n = 0; n < 3; n++) col[at * 4 + n] = Math.round(color.getComponent(a, n) * 255);
      if (!tex) return;
      v.set(tex.getX(a), tex.getY(a), 1); if (raw) { uv1[at * 2] = v.x; uv1[at * 2 + 1] = v.y; }
      if (p.uvMatrix) v.applyMatrix3(p.uvMatrix); uv[at * 2] = v.x; uv[at * 2 + 1] = v.y;
    });
    for (let i = 0; i < p.idx.length; i++) index[k++] = p.idx[i] + o;
    o += p.order.length; p.order = p.idx = null;
  }
  const g = new THREE.BufferGeometry(), set = (n, a, s) => a && g.setAttribute(n, new THREE.BufferAttribute(a, s));
  set('position', pos, 3); set('normal', nor, 3); set('uv', uv, 2); set('uv1', uv1, 2); set('bakeUv', bk, 2);
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere();
  return g;
}

const plain = new THREE.Material().onBeforeCompile;
// deux matières de même signature donnent la même image, à la répétition de leur texture près (reportée dans les coordonnées)
function signature(m, bake) {
  const s = m.userData.bake;
  if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.emissiveMap || m.normalMap || (m.map && m.roughnessMap) || (s ? m.onBeforeCompile !== m.userData.bakeHook || !bake.place(s) : m.onBeforeCompile !== plain)) return m.uuid;
  const t = m.map;
  return [s ? 'bake-' + bake.place(s) : '', t ? t.source.uuid + t.wrapS + t.wrapT : '', m.color.getHex(), m.roughness, m.metalness, m.emissive.getHex(), m.emissiveIntensity, m.side, m.envMapIntensity,
    m.bumpMap ? m.bumpMap.uuid + m.bumpScale : '', m.roughnessMap ? m.roughnessMap.source.uuid : '', m.transparent, m.opacity].join('|');
}

// réunit les objets fixes de la scène. userData.live : ce qui bouge, change ou s'efface (avec tout ce qu'il contient)
export function mergeStatic(scene, bake) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), box = new THREE.Box3();
  (function visit(o) {
    if (o.userData.live || o.userData.glow || o.isSprite || o.isLOD || !o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.children.length && !Array.isArray(o.material) && o.geometry.attributes.normal && o.matrixWorld.determinant() > 0
      && (!o.material.transparent || o.material.userData.merge)) {
      box.setFromObject(o).getCenter(v);
      const key = signature(o.material, bake) + '#' + (v.z > 16.2 ? 'hall' : Math.floor((v.x + 24) / ZONE) + ',' + Math.floor((v.z + 20) / ZONE));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    for (const c of o.children) visit(c);
  })(scene);
  const mats = new Map(); let before = 0, after = 0;
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const m = list[0].material, sig = key.slice(0, key.lastIndexOf('#')), s = m.userData.bake, own = sig === m.uuid; // own : tous ont exactement la même matière
    if (!mats.has(sig)) {
      let mat = m;
      if (!own) {
        mat = new THREE.MeshStandardMaterial().copy(m); mat.userData = {};
        if (m.map) { mat.map = m.map.clone(); mat.map.repeat.set(1, 1); mat.map.offset.set(0, 0); mat.map.needsUpdate = true; }
        if (m.roughnessMap) { mat.roughnessMap = m.roughnessMap.clone(); mat.roughnessMap.repeat.set(1, 1); mat.roughnessMap.needsUpdate = true; }
        if (m.bumpMap) { mat.bumpMap = m.bumpMap.clone(); mat.bumpMap.channel = 1; mat.bumpMap.needsUpdate = true; }
        if (s) bake.merged(mat, s);
      }
      mats.set(sig, mat);
    }
    const parts = list.map((o) => { const t = own ? null : o.material.map || o.material.roughnessMap; if (t) t.updateMatrix(); return { geo: o.geometry, matrix: o.matrixWorld, uvMatrix: t && t.matrix, bake: o.material.userData.bake }; });
    const mesh = new THREE.Mesh(join(parts, { bakeUv: s && !own ? bake.uvOf : null, raw: !own && !!m.bumpMap }), mats.get(sig));
    for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
    mesh.matrixAutoUpdate = false; scene.add(mesh); before += list.length; after++;
  }
  return { before, after };
}

// objets répétés. add(modèle de près, modèle de loin ou null, places, { far : distance de la version de loin, max : au-delà, rien,
// tints : couleur de chaque place pour la matière « laque » })
export function createCrowd(scene) {
  const kinds = [], frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sphere = new THREE.Sphere();
  function level(src, n) { // un appel par matière du modèle
    src.updateMatrixWorld(true);
    const inv = src.matrixWorld.clone().invert(), by = new Map();
    src.traverse((o) => { if (!o.isMesh) return; const m = o.material; if (!by.has(m)) by.set(m, []); by.get(m).push({ geo: o.geometry, matrix: inv.clone().multiply(o.matrixWorld) }); });
    return [...by].map(([m, parts]) => {
      const im = new THREE.InstancedMesh(join(parts), m, n); im.frustumCulled = false; im.count = 0; im.visible = false; im.matrixAutoUpdate = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im;
    });
  }
  function add(near, far, places, { far: farAt = Infinity, max = Infinity, tints = null } = {}) {
    const levels = [level(near, places.length), far ? level(far, places.length) : []], ball = new THREE.Sphere();
    new THREE.Box3().setFromObject(near).getBoundingSphere(ball); ball.applyMatrix4(near.matrixWorld.clone().invert());
    kinds.push({ levels, farAt, max, last: '', items: places.map((m, i) => ({ m, tint: tints && tints[i], at: new THREE.Vector3().setFromMatrixPosition(m), ball: ball.clone().applyMatrix4(m) })) });
  }
  // range chaque objet : hors champ, de près ou de loin. everything : sans regarder le champ (photo de la salle)
  function update(camera, everything = false) {
    camera.updateMatrixWorld(); const eye = v.setFromMatrixPosition(camera.matrixWorld);
    if (!everything) frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const k of kinds) {
      let state = '';
      for (const it of k.items) {
        const flat = k.max < Infinity ? Math.hypot(it.at.x - eye.x, it.at.z - eye.z) : 0;
        state += flat >= k.max || !(everything || frustum.intersectsSphere(sphere.copy(it.ball))) ? '0' : k.levels[1].length && it.at.distanceTo(eye) >= k.farAt ? '2' : '1';
      }
      if (state === k.last) continue; // rien n'a changé : rien à renvoyer à la carte graphique
      k.last = state;
      k.levels.forEach((list, l) => {
        const on = k.items.filter((_, i) => state[i] === String(l + 1));
        for (const im of list) { on.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.tint && im.material.name === 'laque') im.setColorAt(i, it.tint); }); if (im.instanceColor) im.instanceColor.needsUpdate = true; im.count = on.length; im.visible = on.length > 0; im.instanceMatrix.needsUpdate = true; }
      });
    }
  }
  return { add, update };
}
