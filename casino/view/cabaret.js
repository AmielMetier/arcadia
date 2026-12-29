// Cabaret Le Velours : scène ronde, rideau plissé, couronne à enseigne, rampe et projecteurs, petites tables ; et ce qui s'y passe
// (projecteurs qui suivent, billets lancés, applaudissements). Les danseuses sont dans danse.js.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { LIGHT, stageLit, SHOW_BEATS } from './danse.js';

const TAU = Math.PI * 2, CROWN = 3.42; // hauteur du bas de la couronne
export const PLACES = [[-1.32, -0.02], [0, 0.62], [1.32, -0.02]]; // danseuses : jardin, centre, cour

export function createCabaret(k) {
  const { scene, STAGE, stAt, M, std, photo, wood, weave, canvasTex, put, round, spot, add, SERIF, HALL_H, ARMCHAIR } = k;
  const st = { t: 0, ex: 0, beams: [], bills: [] }, G = new THREE.Group(); G.position.set(STAGE.x, 0, STAGE.z); G.rotation.y = STAGE.ry; scene.add(G);
  LIGHT.dir.value.set(Math.sin(STAGE.ry) * 0.88, 0.47, Math.cos(STAGE.ry) * 0.88).normalize();
  const hoop = (r, tube, mat, y, parent = G, seg = 80) => { const t = add(new THREE.TorusGeometry(r, tube, 8, seg), mat, 0, y, 0, parent); t.rotation.x = Math.PI / 2; return t; };

  // ---------- la scène : une marche de marbre noir, un tambour de palissandre, un parquet rayonnant à filets de laiton
  add(new THREE.CylinderGeometry(2.68, 2.74, 0.17, 72), M.marbleB, 0, 0.085, 0, G);
  hoop(2.7, 0.018, M.gold, 0.168);
  add(new THREE.CylinderGeometry(STAGE.r, STAGE.r + 0.03, 0.17, 72, 1, true), M.walnut, 0, 0.255, 0, G);
  const planks = [std({ ...wood(1, 1, '#8a7f7c'), roughness: 0.6 }), std({ ...wood(1, 1, '#5d5350'), roughness: 0.6 })];
  const wedge = (r0, r1, a, da, y, mat) => { // secteur de parquet, le fil du bois dans le sens du rayon
    const g = new THREE.RingGeometry(r0, r1, 3, 1, Math.PI / 2 - a - da, da), p = g.attributes.position, uv = g.attributes.uv, m = a + da / 2;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y0 = p.getY(i); uv.setXY(i, (x * Math.sin(m) + y0 * Math.cos(m)) / 2.4 + a, (x * Math.cos(m) - y0 * Math.sin(m)) / 2.4 + a * 3); }
    add(g, mat, 0, y, 0, G).rotation.x = -Math.PI / 2;
  };
  const N = 24;
  for (let i = 0; i < N; i++) { wedge(0.6, 1.62, i * TAU / N, TAU / N, STAGE.y, planks[i % 2]); wedge(1.62, STAGE.r, (i + 0.5) * TAU / N, TAU / N, STAGE.y, planks[(i + 1) % 2]); }
  const med = add(new THREE.CircleGeometry(0.6, 48), M.marbleB, 0, STAGE.y, 0, G); med.rotation.x = -Math.PI / 2;
  const star = new THREE.Shape(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 0.17 : i % 4 ? 0.36 : 0.52, a = i * TAU / 16; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  add(new THREE.ShapeGeometry(star), M.gold, 0, STAGE.y + 0.004, 0, G).rotation.x = -Math.PI / 2;
  for (const r of [0.6, 1.62]) hoop(r, 0.009, M.gold, STAGE.y);
  hoop(STAGE.r, 0.026, M.gold, STAGE.y - 0.01);
  const glow = std({ color: '#ffcf88', emissive: '#e8a45c', emissiveIntensity: 0.9, roughness: 0.4 });
  hoop(STAGE.r + 0.03, 0.012, glow, 0.182).userData.live = true;
  // rampe : des coquilles de laiton le long du bord, la lumière tournée vers la scène
  const shell = new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI, 0, Math.PI / 2), disc = new THREE.CircleGeometry(0.05, 14), dark = M.gold.clone(); dark.side = THREE.DoubleSide;
  for (let i = 0; i < 13; i++) {
    const a = (i / 12 - 0.5) * 2.3, g = new THREE.Group(); g.position.set(Math.sin(a) * 2.19, STAGE.y, Math.cos(a) * 2.19); g.rotation.y = a; G.add(g);
    add(shell.clone(), dark, 0, 0, 0, g); const d = add(disc.clone(), M.neonGold, 0, 0.034, -0.012, g); d.rotation.set(-0.5, Math.PI, 0);
  }

  // ---------- rideau : velours froncé en demi-cercle, ouvert en deux pans relevés sur un fond plus sombre, lambrequin à franges
  const cloth = (r, a0, a1, y0, y1, folds, depth, dark, edge = null) => {
    const na = Math.ceil((a1 - a0) * 74), nh = 14, pos = [], col = [], uv = [], idx = [];
    for (let j = 0; j <= nh; j++) for (let i = 0; i <= na; i++) {
      const u = i / na, v = j / nh, [aa, yy] = edge ? edge(u, v) : [a0 + (a1 - a0) * u, y0 + (y1 - y0) * v], f = Math.cos(u * folds * TAU + Math.sin(u * 23) * 0.8), rr = r + f * depth * (0.65 + 0.35 * (1 - v));
      pos.push(Math.sin(aa) * rr, yy, Math.cos(aa) * rr); uv.push(u * (a1 - a0) * r * 0.7, yy * 0.7);
      const sh = dark * (0.42 + 0.58 * Math.pow(0.5 - f * 0.5, 0.8)) * (0.72 + 0.5 * Math.pow(1 - v, 2)); col.push(sh, sh, sh); // creux sombres ; la rampe éclaire le bas
    }
    for (let j = 0; j < nh; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i, q = p + na + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.length, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const velvet = stageLit(std({ map: photo('l5_velours.jpg', 1, 1), color: '#8a2436', roughness: 0.85, side: THREE.DoubleSide, vertexColors: true }), 0.75, 0.12);
  const gold = stageLit(std({ color: '#b98a45', roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide, vertexColors: true }), 0.6, 0.1);
  const drape = (g, m = velvet) => { const o = add(g, m, 0, 0, 0, G); o.userData.live = true; return o; }; // sa propre lumière : hors du calcul de la salle
  const B0 = 1.72, B1 = TAU - B0; // d'une colonne à l'autre, par le fond
  drape(cloth(2.2, B0, B1, STAGE.y, CROWN + 0.02, 26, 0.045, 0.62));
  for (const s of [1, -1]) { // pans relevés par une embrasse
    drape(cloth(2.1, 0, 1, 0, 1, 7, 0.05, 1.05, (u, v) => { const y = STAGE.y + (CROWN + 0.02 - STAGE.y) * v, w = 0.2 + 0.72 * Math.pow(Math.abs(v - 0.36) / (v > 0.36 ? 0.64 : 0.9), v > 0.36 ? 1.5 : 1.1), a = B0 - 0.04 + w * (s > 0 ? u : 1 - u); return [s > 0 ? a : TAU - a, y]; }));
    const tie = add(new THREE.TorusGeometry(0.2, 0.022, 8, 28), M.gold, s * Math.sin(B0 + 0.07) * 2.1, STAGE.y + (CROWN - STAGE.y) * 0.36, Math.cos(B0 + 0.07) * 2.1, G); tie.scale.z = 0.5; tie.rotation.set(Math.PI / 2, 0, s * -(B0 + 0.07));
  }
  const scallop = (u) => 0.2 * Math.abs(Math.sin(u * 9 * Math.PI)), low = (u) => CROWN - 0.26 - scallop(u);
  drape(cloth(2.06, 0, 1, 0, 1, 27, 0.022, 1.1, (u, v) => [B0 - 0.05 + (B1 - B0 + 0.1) * u, low(u) + (CROWN + 0.02 - low(u)) * v]));
  drape(cloth(2.065, 0, 1, 0, 1, 90, 0.008, 1.2, (u, v) => [B0 - 0.05 + (B1 - B0 + 0.1) * u, low(u) - 0.075 * (1 - v) + 0.01]), gold);
  // les barres de laiton portent maintenant la couronne, de part et d'autre du rideau
  for (const a of [B0 - 0.06, -(B0 - 0.06)]) {
    const x = Math.sin(a) * 2.14, z = Math.cos(a) * 2.14, h = CROWN - STAGE.y;
    add(new THREE.CylinderGeometry(0.032, 0.032, h, 18), M.gold, x, STAGE.y + h / 2, z, G);
    for (const [y, r, e] of [[0.03, 0.1, 0.06], [0.09, 0.065, 0.06], [h - 0.05, 0.085, 0.1], [h * 0.5, 0.045, 0.05]]) add(new THREE.CylinderGeometry(r * 0.85, r, e, 20), M.gold, x, STAGE.y + y, z, G);
  }

  // ---------- couronne : l'enseigne face à la salle, deux rangs d'ampoules
  const C = new THREE.Group(); C.position.y = CROWN; G.add(C);
  const sign = canvasTex(2048, 100, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2a0b13'); bg.addColorStop(1, '#16060a'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2cd88';
    for (const x of [w / 2, 0, w]) { g.font = `italic 700 58px ${SERIF}`; g.fillText('Le Velours', x, h / 2 + 2); g.font = `700 26px ${SERIF}`; g.fillText('CABARET', x - 260, h / 2 + 3); g.fillText('REVUE', x + 250, h / 2 + 3); }
    for (let i = 0; i < 2; i++) for (const d of [-1, 1]) { const x = w * (0.25 + i * 0.5) + d * 60; g.save(); g.translate(x, h / 2); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); }
  });
  add(new THREE.CylinderGeometry(2.55, 2.55, 0.4, 80, 1, true, Math.PI), new THREE.MeshBasicMaterial({ map: sign }), 0, 0.2, 0, C); // couture du dessin au fond
  add(new THREE.CylinderGeometry(2.5, 2.5, 0.4, 80, 1, true), Object.assign(M.walnut.clone(), { side: THREE.BackSide }), 0, 0.2, 0, C);
  hoop(2.55, 0.035, M.gold, 0.4, C); hoop(2.55, 0.035, M.gold, 0, C); hoop(2.42, 0.018, M.neonGold, 0, C);
  const nb = 64, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), nb * 2), mx = new THREE.Matrix4(), tint = new THREE.Color();
  for (let i = 0; i < nb * 2; i++) { const a = (i % nb + 0.5) * TAU / nb; bulbs.setMatrixAt(i, mx.makeTranslation(Math.sin(a) * 2.585, i < nb ? 0.055 : 0.345, Math.cos(a) * 2.585)); bulbs.setColorAt(i, tint.set('#c9a066')); }
  bulbs.userData.live = bulbs.userData.glow = true; bulbs.frustumCulled = false; C.add(bulbs);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6, h = HALL_H - CROWN - 0.4; add(new THREE.CylinderGeometry(0.013, 0.013, h, 6), M.gold, Math.sin(a) * 2.48, 0.4 + h / 2, Math.cos(a) * 2.48, C); }

  // ---------- projecteurs : un par danseuse, pendus à l'avant de la couronne, faisceaux à peine visibles
  const beam = (col) => new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(col) }, uOp: { value: 0.1 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main() { vY = uv.y; vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uOp; varying float vY; varying vec3 vN, vV; void main() { float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(uCol, e * smoothstep(0.02, 0.95, vY) * uOp); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const poolTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.62)'); r.addColorStop(0.62, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const UP = new THREE.Vector3(0, 1, 0), from = new THREE.Vector3(), to = new THREE.Vector3();
  PLACES.forEach(([px, pz], i) => {
    const col = ['#ff9a5c', '#ffb25e', '#ff9a5c'][i], x = px * 0.95, z = 2.05 - Math.abs(px) * 0.5, len = Math.hypot(px - x, CROWN - 0.1 - STAGE.y, pz - z);
    const geo = new THREE.CylinderGeometry(0.06, 0.72, len, 28, 1, true); geo.translate(0, -len / 2, 0);
    const c = new THREE.Mesh(geo, beam(col)); c.position.set(x, CROWN - 0.1, z); c.userData.live = c.userData.glow = true; G.add(c);
    const can = add(new THREE.CylinderGeometry(0.075, 0.095, 0.22, 16), M.black, x, CROWN - 0.04, z, G); can.quaternion.setFromUnitVectors(UP, from.set(x - px, CROWN - STAGE.y, z - pz).normalize());
    const pool = add(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ color: col, map: poolTex, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }), px, STAGE.y + 0.012, pz, G); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 1; pool.userData.live = pool.userData.glow = true;
    st.beams.push({ c, pool, x, z, px, pz, ph: i * 2.1 });
  });

  // ---------- la salle : quatre fauteuils, trois guéridons nappés avec leur lampe et deux coupes
  round(STAGE.x, STAGE.z, STAGE.r + 0.36);
  const chairs = [-0.98, -0.33, 0.33, 0.98].map((a) => { const [x, z] = stAt(Math.sin(a) * 4.15, Math.cos(a) * 4.15); round(x, z, 0.46); return [x, 0, z, Math.atan2(STAGE.x - x, STAGE.z - z)]; });
  put(ARMCHAIR, chairs);
  const linen = std({ color: '#3a0d16', roughness: 0.95 }), shade = std({ color: '#f0c890', emissive: '#d98a48', emissiveIntensity: 0.85, roughness: 0.8, side: THREE.DoubleSide }), glass = std({ color: '#f4e3b8', transparent: true, opacity: 0.45, roughness: 0.05 });
  for (const a of [-0.655, 0.655, 1.32]) {
    const [x, z] = stAt(Math.sin(a) * 4.05, Math.cos(a) * 4.05), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = a * 3; scene.add(g); round(x, z, 0.3);
    const skirt = new THREE.CylinderGeometry(0.3, 0.36, 0.7, 48, 3, true), p = skirt.attributes.position; for (let i = 0; i < p.count; i++) { const an = Math.atan2(p.getX(i), p.getZ(i)), f = 1 + 0.07 * Math.cos(an * 9) * (0.36 - p.getY(i)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } skirt.computeVertexNormals();
    add(skirt, linen, 0, 0.36, 0, g); add(new THREE.CylinderGeometry(0.302, 0.302, 0.012, 40), linen, 0, 0.714, 0, g);
    add(new THREE.CylinderGeometry(0.05, 0.065, 0.018, 20), M.gold, 0, 0.73, 0, g); add(new THREE.CylinderGeometry(0.009, 0.012, 0.2, 10), M.gold, 0, 0.83, 0, g);
    add(new THREE.CylinderGeometry(0.045, 0.095, 0.11, 24, 1, true), shade, 0, 0.965, 0, g);
    for (const [gx, gz] of [[0.17, 0.09], [-0.15, 0.13]]) { add(new THREE.CylinderGeometry(0.028, 0.03, 0.004, 14), glass, gx, 0.724, gz, g); add(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), glass, gx, 0.77, gz, g); add(new THREE.CylinderGeometry(0.026, 0.008, 0.1, 14), glass, gx, 0.865, gz, g); }
  }
  // cordons de velours autour du coin, ouverts face à l'allée
  const post = [new THREE.CylinderGeometry(0.03, 0.03, 0.92, 12), new THREE.CylinderGeometry(0.15, 0.17, 0.04, 22), new THREE.SphereGeometry(0.052, 14, 10)], cord = std({ map: photo('l5_velours.jpg', 8, 0.3), color: '#7d3a42', roughness: 0.85 });
  for (const s of [-1, 1]) {
    const p = [0.4, 0.68, 0.96, 1.22].map((a) => stAt(Math.sin(s * a) * 5.25, Math.cos(s * a) * 5.25));
    p.forEach(([x, z], i) => {
      [0.48, 0.02, 0.96].forEach((y, n) => add(post[n].clone(), M.gold, x, y, z)); round(x, z, 0.12);
      if (!i) return;
      const [u, v] = p[i - 1]; add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[u, 0.88, v], [(u + x) / 2, 0.64, (v + z) / 2], [x, 0.88, z]].map((q) => new THREE.Vector3(...q))), 16, 0.026, 8), cord, 0, 0, 0);
      for (const k of [0.25, 0.5, 0.75]) round(u + (x - u) * k, v + (z - v) * k, 0.1);
    });
  }
  // la place du joueur : le fauteuil de droite, au premier rang
  const [cx, , cz] = chairs[2], [sx, sz] = stAt(0, 3.45), eye = [cx + (STAGE.x - cx) * 0.02, cz + (STAGE.z - cz) * 0.02];
  spot({ id: 'cabaret', kind: 'cabaret', title: 'Cabaret Le Velours', x: STAGE.x, z: STAGE.z, reach: 6, stand: { x: sx, z: sz, yaw: STAGE.ry },
    pose: { x: eye[0], y: 1.3, z: eye[1], yaw: Math.atan2(eye[0] - STAGE.x, eye[1] - STAGE.z), pitch: 0.09, low: 0.8, wide: 1.05 }, ready: true });

  // ---------- billets lancés sur la scène
  const note = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#cdbb86'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d5426'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#5d4520'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 34px ${SERIF}`; g.fillText('1 €', w / 2, h / 2 + 2); });
  const bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.075), stageLit(std({ map: note, roughness: 0.7, side: THREE.DoubleSide }), 0.7, 0.1), 40), bo = new THREE.Object3D();
  bills.count = 0; bills.frustumCulled = false; bills.userData.live = true; scene.add(bills);

  function tip() {
    const [x, z] = stAt(0.5, 3.3);
    st.ex = 1;
    for (let i = 0; i < 20 && st.bills.length < 40; i++) {
      const a = STAGE.ry + (Math.random() - 0.5) * 1.1, sp = 1.8 + Math.random() * 2.2;
      st.bills.push({ x: x + (Math.random() - 0.5) * 0.5, y: 1.1 + Math.random() * 0.3, z: z + (Math.random() - 0.5) * 0.5, vx: -Math.sin(a) * sp, vy: 1.8 + Math.random() * 1.7, vz: -Math.cos(a) * sp, r: [Math.random() * 6, Math.random() * 6, 0], spin: (Math.random() - 0.5) * 7, age: 0, life: 4.5 + Math.random() * 2 });
    }
  }
  const cheer = () => { st.ex = Math.max(st.ex, 0.6); };

  let chase = -1;
  // rend true au moment des applaudissements (fin d'un tour de revue)
  function step(dt, beat) {
    st.t += dt; st.ex = Math.max(0, st.ex - dt / 6);
    const t = st.t, ex = st.ex, pulse = Math.pow(1 - (beat % 1 + 1) % 1, 2);
    LIGHT.power.value = 1 + ex * 0.45 + pulse * 0.05;
    glow.emissiveIntensity = 0.8 + ex * 0.7 + pulse * 0.25;
    for (const b of st.beams) { // les faisceaux suivent, en se croisant un peu
      const x = b.px + Math.sin(t * 0.5 + b.ph) * 0.12, z = b.pz + Math.cos(t * 0.4 + b.ph) * 0.1;
      b.c.quaternion.setFromUnitVectors(UP, from.set(b.x, CROWN - 0.1, b.z).sub(to.set(x, STAGE.y, z)).normalize());
      b.c.material.uniforms.uOp.value = 0.085 + ex * 0.07; b.pool.position.x = x; b.pool.position.z = z; b.pool.material.opacity = 0.13 + ex * 0.1;
    }
    const c = Math.floor(beat * 2);
    if (c !== chase) { chase = c; for (let i = 0; i < nb * 2; i++) bulbs.setColorAt(i, tint.set((i % nb + c + (i < nb ? 0 : 2)) % 4 ? '#b98a4c' : '#fff0cc')); bulbs.instanceColor.needsUpdate = true; }
    if (!st.bills.length && !bills.count) return;
    let n = 0;
    st.bills = st.bills.filter((b) => {
      b.age += dt; if (b.age > b.life) return false;
      const d = Math.hypot(b.x - STAGE.x, b.z - STAGE.z), floor = (d < STAGE.r ? STAGE.y : d < 2.7 ? 0.17 : 0) + 0.012, drag = Math.pow(0.3, dt);
      if (b.y > floor + 0.01) {
        b.vx *= drag; b.vz *= drag; b.vy = Math.max(-0.6, b.vy - 3.6 * dt);
        b.x += (b.vx + Math.sin(b.age * 6 + b.spin) * 0.25) * dt; b.z += (b.vz + Math.cos(b.age * 5 + b.spin) * 0.2) * dt; b.y += b.vy * dt; b.r[0] += dt * b.spin; b.r[1] += dt * 2;
      } else { b.y = floor; b.r[0] = -Math.PI / 2; b.r[2] = b.spin; } // posé à plat
      bo.position.set(b.x, Math.max(b.y, floor), b.z); bo.rotation.set(b.r[0], b.y > floor ? b.r[1] : 0, b.r[2]); bo.scale.setScalar(Math.min(1, (b.life - b.age) / 0.5)); bo.updateMatrix(); bills.setMatrixAt(n++, bo.matrix); return true;
    });
    bills.count = n; bills.instanceMatrix.needsUpdate = true;
  }
  return { step, tip, cheer, chairs, SHOW_BEATS };
}
