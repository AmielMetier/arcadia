// CRS vs Manifs — la 3D (Three.js) : une grande avenue bordée d'immeubles en pierre, la ligne à tenir, la grille, le fourgon et le camion à eau,
// et tout le monde en personnages simples (boîtes et sphères) dessinés par lots (InstancedMesh). Rien n'est chargé : tout est fait dans le code.
// La caméra plonge depuis le sud (le haut de l'écran est -z) et suit son chef.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { gltfLoader } from '../../shared/vendor/three/gltf-draco.js';
import { MAP, VAN, TRUCK, PLANTERS, CK, CS, INTRO_T } from '../engine/sim.js';
import { PLACARDS } from './textes.js';

const nz = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
function canvasTex(draw, w = 256, h = w, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function speckle(g, w, h, n, a, seed = 1) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${nz(i + seed) > 0.5 ? '255,255,255' : '0,0,0'},${a * nz(i * 3 + seed)})`; g.fillRect(nz(i * 5 + seed) * w, nz(i * 7 + seed) * h, 1 + nz(i) * 3, 1 + nz(i * 2) * 3); } }

// façade d'immeuble en pierre : 6 niveaux, balcons filants, boutiques au rez-de-chaussée
function facade(g, w, h, seed) {
  const stone = ['#e6dcc6', '#ddd2bb', '#e9e1cf'][seed % 3];
  g.fillStyle = stone; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, 0.06, seed);
  const floors = 6, fh = h / floors, cols = 4, cw = w / cols;
  for (let f = 0; f < floors; f++) {
    const y0 = h - (f + 1) * fh;
    g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, y0 + fh - 3, w, 3);
    for (let c = 0; c < cols; c++) {
      const x0 = c * cw + cw * 0.28, ww = cw * 0.44;
      if (f === 0) {
        g.fillStyle = '#2b2f36'; g.fillRect(c * cw + 6, y0 + fh * 0.25, cw - 12, fh * 0.75);
        g.fillStyle = nz(seed * 9 + c) > 0.5 ? '#ffe2a6' : '#9fb4c4'; g.globalAlpha = 0.45; g.fillRect(c * cw + 10, y0 + fh * 0.32, cw - 20, fh * 0.6); g.globalAlpha = 1;
        const aw = ['#a8323a', '#2f5e3a', '#24406e', '#b07a2a'][(seed + c) % 4];
        g.fillStyle = aw; g.fillRect(c * cw + 4, y0 + fh * 0.12, cw - 8, fh * 0.16);
        for (let s = 0; s < 6; s++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(c * cw + 4 + s * (cw - 8) / 6, y0 + fh * 0.12, (cw - 8) / 12, fh * 0.16); }
        continue;
      }
      const lit = nz(seed * 31 + f * 7 + c) > 0.78;
      g.fillStyle = lit ? '#f3d896' : '#3c4552'; g.fillRect(x0, y0 + fh * 0.18, ww, fh * 0.66);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x0 + ww / 2 - 1, y0 + fh * 0.18, 2, fh * 0.66);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x0 - 3, y0 + fh * 0.14, ww + 6, 4);
      if (f === 1 || f === 4) { g.fillStyle = '#2a2a2e'; g.fillRect(c * cw, y0 + fh * 0.8, cw, 3); for (let b = 0; b < 10; b++) g.fillRect(c * cw + b * cw / 10, y0 + fh * 0.64, 1.5, fh * 0.17); g.fillRect(c * cw, y0 + fh * 0.64, cw, 2); }
      else { g.fillStyle = '#2a2a2e'; g.fillRect(x0 - 2, y0 + fh * 0.8, ww + 4, 2); for (let b = 0; b < 5; b++) g.fillRect(x0 + b * ww / 4, y0 + fh * 0.68, 1.5, fh * 0.12); }
    }
  }
}

export function createScene(stage, { onLost } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.classList.add('gl');
  stage.appendChild(renderer.domElement);
  const lost = (e) => { e.preventDefault(); onLost && onLost(); };
  renderer.domElement.addEventListener('webglcontextlost', lost);

  const scene = new THREE.Scene();
  scene.background = canvasTex((g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#6f9ed6'); l.addColorStop(0.6, '#d6c6b4'); l.addColorStop(1, '#f2c79a'); g.fillStyle = l; g.fillRect(0, 0, w, h); }, 4, 128, false);
  scene.fog = new THREE.Fog(0xc9d3e0, 50, 130);
  // textures photo (Poly Haven, CC0) : ciel, goudron, trottoirs, pavés ; voir tex/LISEZMOI.md
  const texL = new THREE.TextureLoader();
  const photo = (name, rx, ry, srgb = true) => { const t = texL.load('tex/' + name); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  texL.load('tex/ciel.jpg', (t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.background = t; });
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x5b5560, 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2c0, 2.3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const L = (c) => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, mat, x, y, z, parent = scene, shadow = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };

  // ---------------------------------------------------------------- l'avenue
  const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 120), new THREE.MeshLambertMaterial({ map: photo('route.jpg', 4, 20), normalMap: photo('route_n.jpg', 4, 20, false), color: 0xb8b8bc }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -30); road.receiveShadow = true; scene.add(road);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(5, 0.14, 120), new THREE.MeshLambertMaterial({ map: photo('trottoir.jpg', 2.5, 60), normalMap: photo('trottoir_n.jpg', 2.5, 60, false) }));
    side.position.set(s * 14.5, 0.07, -30); side.receiveShadow = true; scene.add(side);
    box(0.2, 0.16, 120, L(0xd8d2c6), s * 12.05, 0.08, -30, scene, false);
  }
  // marquages : bandes de voies, la ligne à tenir (pointillés jaunes), un passage piéton
  const marks = new THREE.Group(); scene.add(marks);
  const white = new THREE.MeshBasicMaterial({ color: 0xe8e6df }), yellow = new THREE.MeshBasicMaterial({ color: 0xf3c623 });
  const flat = (w, d, mat, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); marks.add(m); };
  for (let z = -85; z < MAP.LINE_Z - 2; z += 6) for (const x of [-4, 4]) flat(0.18, 3, white, x, z);
  // la place pavée derrière la ligne, jusqu'à la grille
  { const d = MAP.GATE_Z + 7 - MAP.LINE_Z, pl = new THREE.Mesh(new THREE.PlaneGeometry(24, d), new THREE.MeshLambertMaterial({ map: photo('paves.jpg', 8, d / 3), normalMap: photo('paves_n.jpg', 8, d / 3, false) }));
    pl.rotation.x = -Math.PI / 2; pl.position.set(0, 0.006, MAP.LINE_Z + d / 2); pl.receiveShadow = true; scene.add(pl); }
  for (let x = -11.5; x < 12; x += 1.4) flat(0.8, 0.22, yellow, x, MAP.LINE_Z);
  for (let x = -11; x < 11.5; x += 1.3) flat(0.65, 3.2, white, x, -12);

  // immeubles
  const facMats = [0, 1, 2, 3].map((k) => { const t = canvasTex((g, w, h) => facade(g, w, h, k + 1), 256, 384); t.repeat.set(1, 1); return new THREE.MeshLambertMaterial({ map: t }); });
  const roofMat = L(0x5b6573), corniceMat = L(0xcfc4ad);
  for (const s of [-1, 1]) {
    let z = 26, k = s > 0 ? 1 : 0;
    while (z > -96) {
      const len = 11 + nz(z * 3 + s) * 5, h = 16 + nz(z * 5 + s * 7) * 3.5, x = s * (MAP.WALL + 5.5);
      const mat = facMats[k++ % facMats.length];
      const b = new THREE.Mesh(new THREE.BoxGeometry(11, h, len - 0.2), [L(0xd8cdb6), L(0xd8cdb6), roofMat, roofMat, L(0xd8cdb6), L(0xd8cdb6)]);
      // la façade côté rue reçoit l'image (face ±x)
      b.material[s > 0 ? 1 : 0] = mat; mat.map.repeat.set(len / 12, 1);
      b.position.set(x, h / 2, z - len / 2); b.castShadow = true; b.receiveShadow = true; scene.add(b);
      box(0.6, 0.4, len - 0.2, corniceMat, s * (MAP.WALL + 0.2), h - 2.6, z - len / 2, scene, false);
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 5.6, 2.6, 4, 1), roofMat); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, len / 7.6); roof.position.set(x, h + 1.3, z - len / 2); roof.castShadow = true; scene.add(roof);
      z -= len;
    }
  }
  const flags = [];
  // au fond, derrière la grille : un grand bâtiment officiel à colonnes
  {
    const g = new THREE.Group(); g.position.set(0, 0, 33); scene.add(g);
    box(36, 14, 8, L(0xe7dfcc), 0, 7, 0, g); box(38, 1.2, 9, L(0xd3c8b1), 0, 14.6, 0, g);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 9, 4, 3, 1), L(0xd8ceb8)); ped.rotation.set(0, Math.PI / 2, Math.PI / 2); ped.scale.set(1, 1.1, 0.45); ped.position.set(0, 17, -3.6); g.add(ped);
    for (let i = -5; i <= 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 11, 14), L(0xf1eadb)); c.position.set(i * 2.2, 6.5, -4.6); c.castShadow = true; g.add(c); }
    box(26, 0.8, 3, L(0xcfc5ae), 0, 0.4, -5.6, g);
    for (const x of [-12, 12]) { box(0.12, 6, 0.12, L(0x333333), x, 17.5, -2, g); flags.push(box(2.2, 1.4, 0.05, L(0x2e5aa8), x + 1.15, 19.6, -2, g, false)); }
  }
  // la grille : barrières métalliques en rang serré
  const barMat = new THREE.MeshLambertMaterial({ color: 0x9aa0a6 });
  for (let x = -11.2; x <= 11.3; x += 2.1) {
    const b = new THREE.Group(); b.position.set(x, 0, MAP.GATE_Z + 0.6); scene.add(b);
    box(2, 0.06, 0.06, barMat, 0, 1.05, 0, b); box(2, 0.06, 0.06, barMat, 0, 0.25, 0, b);
    for (let i = 0; i < 9; i++) box(0.03, 0.8, 0.03, barMat, -0.9 + i * 0.225, 0.65, 0, b, false);
    box(0.06, 1.1, 0.06, barMat, -1, 0.55, 0, b); box(0.06, 1.1, 0.06, barMat, 1, 0.55, 0, b);
    box(0.5, 0.05, 0.06, barMat, -1, 0.02, 0, b, false); box(0.5, 0.05, 0.06, barMat, 1, 0.02, 0, b, false);
  }
  // jardinières et arbres, lampadaires
  const trunk = L(0x5b4330), leaf = [L(0x5d8a3a), L(0x6f9a44), L(0x4f7d35)], planterMat = L(0x8a8378);
  for (const q of PLANTERS) {
    const g = new THREE.Group(); g.position.set(q.x, 0, q.z); scene.add(g);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(q.r, q.r * 0.9, 0.6, 12), planterMat); p.position.y = 0.3; p.castShadow = p.receiveShadow = true; g.add(p);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4, 7), trunk); t.position.y = 2.4; t.castShadow = true; g.add(t);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + nz(q.z + i) * 0.6, 0), leaf[i]); s.position.set((nz(q.z * 3 + i) - 0.5) * 1.4, 4.6 + i * 0.7, (nz(q.z * 5 + i) - 0.5) * 1.4); s.castShadow = true; g.add(s); }
  }
  const lampMat = L(0x2a2d33), bulb = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
  for (let z = -58; z < 20; z += 16) for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 12.8, 0, z + 8); scene.add(g);
    box(0.14, 5.2, 0.14, lampMat, 0, 2.6, 0, g); box(0.9, 0.08, 0.08, lampMat, -s * 0.4, 5.2, 0, g, false);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bulb); b.position.set(-s * 0.8, 5.05, 0); g.add(b);
  }

  // ---------------------------------------------------------------- véhicules
  const white2 = L(0xf1f2f4), blue = L(0x24407e), dark = L(0x1c2230), glass = new THREE.MeshLambertMaterial({ color: 0x223040 }), tyre = L(0x16171a), red = new THREE.MeshBasicMaterial({ color: 0xff3b3b }), blueL = new THREE.MeshBasicMaterial({ color: 0x3b7bff });
  function wheels(g, w, d, r = 0.42) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 14), tyre); c.rotation.z = Math.PI / 2; c.position.set(sx * w / 2, r, sz * d * 0.32); g.add(c); } }
  const van = new THREE.Group(); van.position.set(VAN.x, 0, VAN.z); scene.add(van);
  box(VAN.w, 2.1, VAN.d, white2, 0, 1.45, 0, van); box(VAN.w + 0.02, 0.35, VAN.d * 0.98, blue, 0, 1.2, 0, van, false);
  box(VAN.w * 0.92, 0.7, 0.05, glass, 0, 2, -VAN.d / 2 - 0.01, van, false);
  for (const sx of [-1, 1]) box(0.05, 0.6, 1.2, glass, sx * (VAN.w / 2 + 0.01), 2, -VAN.d / 2 + 0.9, van, false);
  const vanBar = box(1.2, 0.14, 0.3, blueL, 0, 2.58, -VAN.d / 2 + 0.6, van, false);
  box(0.9, 1.6, 0.05, dark, 0.45, 1.3, VAN.d / 2 + 0.01, van, false); box(0.9, 1.6, 0.05, dark, -0.45, 1.3, VAN.d / 2 + 0.01, van, false);
  wheels(van, VAN.w, VAN.d);
  const vanRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.85, 40), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.0, depthWrite: false }));
  vanRing.rotation.x = -Math.PI / 2; vanRing.position.set(VAN.x, 0.03, VAN.z); vanRing.scale.set(1, 1.6, 1); scene.add(vanRing);

  const truck = new THREE.Group(); scene.add(truck);
  const tbody = new THREE.Group(); truck.add(tbody);
  box(TRUCK.w, 1.9, 2.0, white2, 0, 1.5, TRUCK.d / 2 - 1.0, tbody); box(TRUCK.w * 0.9, 0.7, 0.05, glass, 0, 1.95, TRUCK.d / 2 + 0.01, tbody, false);
  box(TRUCK.w, 0.5, TRUCK.d, dark, 0, 0.75, 0, tbody);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, TRUCK.d - 2.3, 16), L(0xd9dde3)); tank.rotation.x = Math.PI / 2; tank.position.set(0, 2.05, -1.1); tank.castShadow = true; tbody.add(tank);
  box(TRUCK.w + 0.02, 0.3, TRUCK.d - 2.3, blue, 0, 1.55, -1.1, tbody, false);
  const lightbar = box(1.4, 0.14, 0.3, blueL, 0, 2.5, TRUCK.d / 2 - 0.6, tbody, false);
  wheels(tbody, TRUCK.w, TRUCK.d, 0.5);
  const turret = new THREE.Group(); turret.position.set(0, 2.55, TRUCK.d / 2 - 1.6); truck.add(turret);
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.35, 12), L(0x4b5260)); base.castShadow = true; turret.add(base);
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.3, 10), L(0x30343c)); n.rotation.x = Math.PI / 2; n.position.set(0, 0.2, 0.6); n.castShadow = true; turret.add(n); }
  // la jauge d'eau, au-dessus du camion, toujours face à la caméra
  // ---------------------------------------------------------------- véhicules et décor en modèles (Kenney Car Kit, CC0 ; voir models/LISEZMOI.md)
  // les boîtes dessinées plus haut restent en secours tant que les modèles ne sont pas chargés
  const gl = gltfLoader();
  const model = (name) => gl.loadAsync('models/' + name + '.glb').then((g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g.scene; });
  const decor = new THREE.Group(); scene.add(decor);
  const flashers = [];
  const place = (m, x, z, yaw, k = 1.8) => { m.scale.setScalar(k); m.position.set(x, 0, z); m.rotation.y = yaw; decor.add(m); return m; };
  const modelsReady = Promise.all([
    model('van').then((m) => { for (const c of [...van.children]) if (c !== vanBar) c.visible = false; m.scale.set(1.75, 1.75, 2.15); m.rotation.y = Math.PI; van.add(m); vanBar.position.set(0, 2.42, -0.5); }),
    model('truck-flat').then((m) => { for (const c of [...tbody.children]) if (c !== tank && c !== lightbar) c.visible = false; m.scale.set(1.75, 1.75, 2.3); tbody.add(m); tank.position.y = 2.0; tank.scale.set(0.85, 0.75, 0.85); tank.position.z = -1.2; lightbar.position.set(0, 2.3, 1.9); turret.position.set(0, 2.95, 0.2); }),
    model('police').then((m) => { // deux voitures de police garées devant le grand bâtiment, gyrophares allumés
      const a = place(m, -6, 25.5, 0.5), b = place(m.clone(), 6.5, 26, -0.6);
      for (const car of [a, b]) { const bar = box(0.9, 0.12, 0.25, blueL, 0, 1.32, 0, car, false); flashers.push(bar); }
    }),
    model('cone').then((m) => { for (const [x, z] of [[-12.4, 8], [-12.4, 10], [12.4, 8], [12.4, 10], [-3, 19], [3, 19], [0, 19.5]]) place(m.clone(), x, z, 0, 1.6); }),
    Promise.all(['sedan', 'taxi', 'hatchback-sports', 'suv'].map(model)).then((cars) => { // voitures garées au bout de l'avenue
      let i = 0;
      for (let z = -62; z > -90; z -= 6.5) for (const sx of [-1, 1]) { const m = cars[i++ % cars.length].clone(); place(m, sx * 13.6, z + (sx > 0 ? 2 : 0), sx > 0 ? Math.PI : 0, 1.7); }
    }),
  ]).catch((e) => { console.error('modèles', e); });

  const waterG = new THREE.Group(); scene.add(waterG);
  const wbGeo = new THREE.PlaneGeometry(2.4, 0.22); wbGeo.translate(1.2, 0, 0);
  const waterBar = new THREE.Mesh(wbGeo, new THREE.MeshBasicMaterial({ color: 0x4fc3ff, depthTest: false })); waterBar.renderOrder = 5; waterBar.position.x = -1.2;
  const waterBg = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.32), new THREE.MeshBasicMaterial({ color: 0x0c1824, transparent: true, opacity: 0.7, depthTest: false })); waterBg.renderOrder = 4;
  waterG.add(waterBg, waterBar);

  // ---------------------------------------------------------------- personnages, par lots
  const MAXP = 320;
  const parts = {};
  const mk = (name, geo, mat, max = MAXP, shadow = true) => { const m = new THREE.InstancedMesh(geo, mat, max); m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false; m.count = 0; scene.add(m); parts[name] = { m, n: 0 }; return m; };
  const legGeo = new THREE.BoxGeometry(0.17, 0.82, 0.2); legGeo.translate(0, -0.41, 0);
  const armGeo = new THREE.BoxGeometry(0.13, 0.62, 0.14); armGeo.translate(0, -0.3, 0);
  const torsoGeo = new THREE.BoxGeometry(0.52, 0.64, 0.3);
  const headGeo = new THREE.SphereGeometry(0.16, 12, 9);
  const helmGeo = new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const visorGeo = new THREE.BoxGeometry(0.3, 0.12, 0.06);
  const bandGeo = new THREE.BoxGeometry(0.54, 0.1, 0.32);
  const shieldGeo = new THREE.BoxGeometry(0.66, 1.0, 0.05);
  const stickGeo = new THREE.BoxGeometry(0.04, 1.1, 0.04); stickGeo.translate(0, 0.55, 0);
  const boardGeo = new THREE.BoxGeometry(0.72, 0.46, 0.03);
  const batonGeo = new THREE.BoxGeometry(0.05, 0.05, 0.62); batonGeo.translate(0, 0, 0.31);
  const std = (o = {}) => new THREE.MeshLambertMaterial({ color: 0xffffff, ...o });
  mk('leg', legGeo, std()); mk('arm', armGeo, std()); mk('torso', torsoGeo, std()); mk('head', headGeo, std());
  mk('helm', helmGeo, std(), 120); mk('visor', visorGeo, new THREE.MeshLambertMaterial({ color: 0x6f8aa6, transparent: true, opacity: 0.75 }), 120, false);
  mk('band', bandGeo, std(), 120, false);
  mk('shield', shieldGeo, new THREE.MeshLambertMaterial({ color: 0xcfe0ee, transparent: true, opacity: 0.55, depthWrite: false }), 120, false);
  // pancartes : un slogan par lot (une texture chacune), au feutre
  const boardMats = PLACARDS.map(([l1, l2], k) => new THREE.MeshLambertMaterial({ map: canvasTex((g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
    const ink = ['#c2262e', '#1d3f8a', '#1f1f24', '#0f7a3a'][k % 4];
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fit = (t, y, max) => { let sz = max; g.font = `900 ${sz}px "Comic Sans MS", "Chalkboard SE", Nunito, sans-serif`; while (g.measureText(t).width > w - 24 && sz > 20) { sz -= 2; g.font = `900 ${sz}px "Comic Sans MS", "Chalkboard SE", Nunito, sans-serif`; } g.save(); g.translate(w / 2, y); g.rotate((nz(k * 5 + y) - 0.5) * 0.08); g.fillText(t, 0, 0); g.restore(); };
    fit(l1, h * 0.32, 58); fit(l2, h * 0.7, 66);
  }, 256, 160, false) }));
  const side = std({ color: 0xf2efe6 });
  PLACARDS.forEach((_, k) => mk('board' + k, boardGeo, [side, side, side, side, boardMats[k], boardMats[k]], 60));
  mk('stick', stickGeo, std({ color: 0x8a6a45 }), 160); mk('baton', batonGeo, std({ color: 0x15171b }), 40, false);
  // costumes : béret, bonnet à pompon, casquette, perruque de clown, mégaphone ; yeux blancs des casseurs cagoulés ; dos « CRS »
  mk('beret', new THREE.CylinderGeometry(0.2, 0.17, 0.07, 14), std(), 120);
  mk('bonnet', new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(), 120);
  mk('pompon', new THREE.SphereGeometry(0.06, 8, 6), std(), 120, false);
  mk('cap', new THREE.SphereGeometry(0.172, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), std(), 120);
  mk('visorCap', new THREE.BoxGeometry(0.22, 0.03, 0.16), std(), 120, false);
  mk('afro', new THREE.IcosahedronGeometry(0.27, 1), std(), 80);
  mk('nose', new THREE.SphereGeometry(0.05, 8, 6), std({ color: 0xff2a2a }), 80, false);
  const megaGeo = new THREE.CylinderGeometry(0.13, 0.04, 0.34, 12, 1, true); megaGeo.rotateX(Math.PI / 2);
  mk('mega', megaGeo, new THREE.MeshLambertMaterial({ color: 0xf0f0f0, side: THREE.DoubleSide }), 60, false);
  mk('eyes', new THREE.BoxGeometry(0.2, 0.045, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }), 80, false);
  const crsTex = canvasTex((g, w, h) => { g.fillStyle = '#26314d'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = '900 64px Bungee, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CRS', w / 2, h / 2 + 4); }, 128, 80, false);
  mk('crs', new THREE.PlaneGeometry(0.46, 0.26), new THREE.MeshBasicMaterial({ map: crsTex }), 140, false);
  const M = new THREE.Matrix4(), Mb = new THREE.Matrix4(), Ml = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), pv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  function put(name, lx, ly, lz, rx = 0, ry = 0, rz = 0, color = null, sx = 1, sy = 1, sz = 1) {
    const P = parts[name]; if (P.n >= P.m.instanceMatrix.count) return;
    e.set(rx, ry, rz); q.setFromEuler(e); v3.set(sx, sy, sz);
    Ml.compose(pv.set(lx, ly, lz), q, v3);
    M.multiplyMatrices(Mb, Ml);
    P.m.setMatrixAt(P.n, M);
    if (color != null) P.m.setColorAt(P.n, col.set(color));
    P.n++;
  }
  const SKIN = ['#f1c7a3', '#d9a27a', '#a8714d', '#7a4b2e', '#f5d6bc'];
  const TOPS = ['#e2574c', '#f0b43c', '#4f9bd8', '#5cb85c', '#9b6bd1', '#f08ab4', '#ffffff', '#e8833a', '#3dbdb0', '#d9d24a'];
  const PANTS = ['#2f3b55', '#4b4b4b', '#6b5a43', '#2e4a3a', '#1f2a44'];
  const BOARDS = ['#ffffff', '#fff3a8', '#ffd1dc', '#c8f0ff', '#d8ffc8'];
  const HATC = ['#c2262e', '#1d3f8a', '#2f8a3a', '#f0b43c', '#7a3fb0', '#1f1f24', '#ff7ab8'];
  const AFRO = ['#ff3b3b', '#ffd23b', '#3bd1ff', '#ff7ab8', '#7aff6a'];
  const POL = { top: '#26314d', pants: '#1c2438', helm: '#1d2538', skin: '#e9c09c' };
  // une silhouette : pose = { walk (phase), sp (0..1), tilt (couché / sonné), lift (porté), act (bras levé), shield, baton, helmet, board }
  function figure(x, z, yaw, o) {
    e.set(o.tilt || 0, yaw, 0, 'YXZ'); q.setFromEuler(e);
    Mb.compose(v3.set(x, o.y || 0, z), q, one);
    const s = Math.sin(o.walk || 0) * 0.55 * Math.min(1, o.sp || 0);
    put('leg', -0.12, 0.82, 0, s, 0, 0, o.pants); put('leg', 0.12, 0.82, 0, -s, 0, 0, o.pants);
    put('torso', 0, 1.14, 0, 0, 0, 0, o.top);
    put('head', 0, 1.62, 0, 0, 0, 0, o.skin);
    const armUp = o.act || 0;
    if (!o.flail) {
      put('arm', -0.33, 1.42, 0, -s * 0.8 - armUp * 0.3 - (o.shield ? 1.1 : 0), 0, o.shield ? 0.25 : 0, o.top);
      put('arm', 0.33, 1.42, 0, s * 0.8 - armUp * 2.6, 0, 0, o.top);
    } else { put('arm', -0.33, 1.42, 0, -2.6 + Math.sin(clock * 30) * 0.5, 0, -0.4, o.top); put('arm', 0.33, 1.42, 0, -2.6 - Math.sin(clock * 30) * 0.5, 0, 0.4, o.top); }
    if (o.helmet) { put('helm', 0, 1.66, 0, 0, 0, 0, o.helmet); put('visor', 0, 1.6, 0.15); put('crs', 0, 1.2, -0.158, 0, Math.PI, 0); }
    if (o.hat === 1) put('beret', 0.03, 1.77, 0, 0, 0, 0.25, o.hatc);
    else if (o.hat === 2) { put('bonnet', 0, 1.65, 0, 0, 0, 0, o.hatc); put('pompon', 0, 1.84, 0, 0, 0, 0, '#ffffff'); }
    else if (o.hat === 3) { put('cap', 0, 1.65, 0, 0, 0, 0, o.hatc); put('visorCap', 0, 1.67, 0.2, 0, 0, 0, o.hatc); }
    else if (o.hat === 4) { put('afro', 0, 1.72, -0.02, 0, 0, 0, o.hatc); put('nose', 0, 1.6, 0.16); }
    if (o.mask) put('eyes', 0, 1.65, 0.15);
    if (o.mega) put('mega', 0.33, 1.62, 0.32, -0.2, 0, 0);
    if (o.band) put('band', 0, 1.3, 0, 0, 0, 0, o.band);
    if (o.shield) put('shield', -0.12, 1.02, 0.42, -0.05 - (o.push || 0) * 0.3, 0.12, 0);
    if (o.baton) put('baton', 0.36, 1.05 + armUp * 0.5, 0.1, -0.6 - armUp * 1.2, 0, 0);
    if (o.board) { put('stick', 0.33, 1.0, 0.2, -0.05, 0, 0); put('board' + o.slogan, 0.33, 2.25, 0.2, 0, 0, Math.sin(o.walk * 0.5) * 0.08, o.board); }
  }
  function flushParts() {
    for (const P of Object.values(parts)) { P.m.count = P.n; P.m.instanceMatrix.needsUpdate = true; if (P.m.instanceColor) P.m.instanceColor.needsUpdate = true; P.n = 0; }
  }

  // ---------------------------------------------------------------- anneaux, viseur, effets
  const ringGeo = new THREE.RingGeometry(0.55, 0.7, 28);
  const rings = new Map();
  function ringFor(id, color) {
    let r = rings.get(id);
    if (!r) { r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false })); r.rotation.x = -Math.PI / 2; scene.add(r); rings.set(id, r); }
    r.material.color.set(color); return r;
  }
  const smallRing = new THREE.InstancedMesh(new THREE.RingGeometry(0.42, 0.52, 20), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), 120);
  smallRing.frustumCulled = false; scene.add(smallRing);
  const aimCone = new THREE.Mesh(new THREE.RingGeometry(0.8, 2.2, 24, 1, -0.75, 1.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  aimCone.rotation.x = -Math.PI / 2; scene.add(aimCone);
  const reticle = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.3, 40), new THREE.MeshBasicMaterial({ color: 0xc8f5a0, transparent: true, opacity: 0.16, depthWrite: false }));
  reticle.rotation.x = -Math.PI / 2; scene.add(reticle);
  const downMark = new THREE.InstancedMesh(new THREE.RingGeometry(0.5, 0.65, 20), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, depthWrite: false }), 60);
  downMark.frustumCulled = false; scene.add(downMark);

  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.13, 0), L(0x8b8580), 60); stones.frustumCulled = false; stones.castShadow = true; scene.add(stones);
  const nade = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8), L(0x3b4a2a), 20); nade.frustumCulled = false; scene.add(nade);
  const softTex = canvasTex((g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }, 64, 64, false);
  // nuages de fumée : des sprites doux par grappes
  const smoke = []; const SM = 160;
  for (let i = 0; i < SM; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xe8eef0, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); smoke.push(s); }
  // gerbes d'eau et étincelles : un nuage de points recyclé
  const NP = 900, pPos = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP), pCol = new Float32Array(NP * 3);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.28, map: softTex, vertexColors: true, transparent: true, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  let pNext = 0;
  function emit(x, y, z, vx, vy, vz, life, c) { const i = pNext; pNext = (pNext + 1) % NP; pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz; pLife[i] = life; col.set(c); pCol[i * 3] = col.r; pCol[i * 3 + 1] = col.g; pCol[i * 3 + 2] = col.b; }
  function burst(x, y, z, c, n = 10, sp = 3, life = 0.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); emit(x, y, z, Math.cos(a) * sp * u, sp * (0.4 + Math.random()), Math.sin(a) * sp * u, life * (0.5 + Math.random() * 0.6), c); } }
  function stepParticles(dt) {
    for (let i = 0; i < NP; i++) {
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -50; continue; }
      pLife[i] -= dt; pVel[i * 3 + 1] -= 9 * dt;
      pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      if (pPos[i * 3 + 1] < 0.03) { pPos[i * 3 + 1] = 0.03; pVel[i * 3] *= 0.5; pVel[i * 3 + 2] *= 0.5; pVel[i * 3 + 1] = 0; }
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }
  const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.07, 0), new THREE.MeshBasicMaterial({ color: 0xffe14d }), 120); stars.frustumCulled = false; scene.add(stars);
  const puddles = [];

  // ---------------------------------------------------------------- caméra
  const cam = { x: 0, z: MAP.LINE_Z, zoom: 1, shake: 0 };
  function resize() { const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  const onWheel = (e) => { cam.zoom = Math.max(0.65, Math.min(1.5, cam.zoom * (e.deltaY > 0 ? 1.08 : 0.93))); };
  addEventListener('wheel', onWheel, { passive: true });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function groundAt(sx, sy) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null;
  }
  const tmp = new THREE.Vector3();
  function toScreen(x, y, z) { tmp.set(x, y, z).project(camera); const r = renderer.domElement.getBoundingClientRect(); return { x: (tmp.x + 1) / 2 * r.width + r.left, y: (1 - tmp.y) / 2 * r.height + r.top, behind: tmp.z > 1 }; }

  // ---------------------------------------------------------------- image
  const anim = new Map(); // id → { x, z, phase }
  let clock = 0, quality = 'haute';
  function phaseOf(key, x, z, dt) {
    let a = anim.get(key);
    if (!a) { a = { x, z, ph: nz(typeof key === 'number' ? key : key.length) * 6, sp: 0, seen: 0 }; anim.set(key, a); }
    const d = Math.hypot(x - a.x, z - a.z);
    a.sp += ((dt > 0 ? Math.min(1, d / dt / 2.4) : 0) - a.sp) * Math.min(1, dt * 10);
    a.ph += d * 4.2; a.x = x; a.z = z; a.seen = clock;
    return a;
  }

  // costume d'un manifestant : couleurs, chapeau, pancarte, mégaphone (tiré de son numéro : pareil chez tous)
  function dress(c, an) {
    const cas = c.k === CK.CAS;
    const o = { walk: an.ph, sp: an.sp, top: cas ? '#17181c' : TOPS[c.v % TOPS.length], pants: cas ? '#22242a' : PANTS[c.v % PANTS.length], skin: cas ? '#202126' : SKIN[(c.v >> 1) % SKIN.length], y: c.y || 0 };
    const look = nz(c.id * 7.13);
    if (cas) o.mask = true;
    else {
      if (c.v % 3 === 0) { o.board = BOARDS[(c.v >> 2) % BOARDS.length]; o.slogan = c.id % PLACARDS.length; }
      o.hat = look < 0.3 ? 0 : look < 0.48 ? 1 : look < 0.66 ? 2 : look < 0.86 ? 3 : 4;
      o.hatc = o.hat === 4 ? AFRO[c.id % AFRO.length] : HATC[(c.id >> 1) % HATC.length];
      if (!o.board && nz(c.id * 3.7) < 0.18) o.mega = true;
    }
    return o;
  }

  // ---------------------------------------------------------------- cinématique du début (le temps tau vient de l'application)
  const CINE_VAN_Z = 10.5, DOOR = { x: 0, z: CINE_VAN_Z - VAN.d / 2 - 0.4 };
  const FAKE = Array.from({ length: 46 }, (_, i) => ({ id: 900000 + i, k: CK.PAC, v: (nz(i * 9.3) * 16) | 0, x: (nz(i * 3.1) - 0.5) * 21, z0: -39 + nz(i * 5.7) * 12 }));
  const TROLL = { id: 900999, k: CK.CAS, v: 3, z: -18 };
  const gpPos = new THREE.Vector3(), gpLook = new THREE.Vector3(), cPos = new THREE.Vector3(), cLook = new THREE.Vector3(), lastCine = new THREE.Vector3(), lastLook = new THREE.Vector3();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C2 = new THREE.Vector3(), D = new THREE.Vector3();
  let blend = 0;
  const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  function cineCam(tau, gp, gl) {
    const vz = -62 + (CINE_VAN_Z + 62) * (1 - (1 - Math.min(1, tau / 5.9)) ** 2), L0 = MAP.LINE_Z;
    if (tau < 2.4) { cPos.set(2.2, 2.0, vz - 7.5); cLook.set(0, 1.3, vz + 3); }
    else if (tau < 5.9) { cPos.set(-10, 3.4, vz + 3 - (tau - 2.4) * 0.5); cLook.set(0, 1.3, vz - 1); }
    else if (tau < 8.7) { const f = ease((tau - 5.9) / 2.8); cPos.lerpVectors(A.set(3.5, 3.4, L0 - 9), B.set(0, 4.8, L0 - 10.5), f); cLook.set(0, 1.2, L0 + 2); }
    else if (tau < 11.3) { const f = ease((tau - 8.7) / 2.6); cPos.lerpVectors(A.set(0, 4.8, L0 - 10.5), B.set(0, 5, -10), f); cLook.lerpVectors(C2.set(0, 1.2, L0 + 2), D.set(0, 1.5, -26), f); }
    else if (tau < 13.2) { const f = ease((tau - 11.3) / 0.45); cPos.lerpVectors(A.set(0, 5, -10), B.set(0.5, 1.9, TROLL.z + 3.4), f); cLook.lerpVectors(C2.set(0, 1.5, -26), D.set(0, 1.55, TROLL.z), f); }
    else { const f = ease((tau - 13.2) / 1.8); cPos.lerpVectors(A.set(0.5, 1.9, TROLL.z + 3.4), gp, f); cLook.lerpVectors(C2.set(0, 1.55, TROLL.z), gl, f); }
  }
  // les CRS sautent du fourgon un par un ; null tant que ce n'est pas leur tour
  function hop(i, x, z, tau) {
    if (tau >= INTRO_T || tau > 8.6) return { x, z, y: 0 };
    const t0 = 6.2 + i * 0.06;
    if (tau < t0) return null;
    const f = Math.min(1, (tau - t0) / 0.55);
    return { x: DOOR.x + (x - DOOR.x) * f, z: DOOR.z + (z - DOOR.z) * f, y: Math.sin(Math.PI * f) * 1.1 };
  }

  function frame(v, dt, ui = {}) {
    clock += dt;
    // caméra : sur mon chef (ou le camion), cadrée sur la largeur de l'avenue
    const me = v.me;
    let fx = cam.x, fz = cam.z;
    if (me) { fx = me.x; fz = me.z; } else if (v.players && v.players.length) { fx = 0; fz = MAP.LINE_Z; }
    const k = Math.min(1, dt * 4);
    cam.x += (Math.max(-6, Math.min(6, fx * 0.7)) - cam.x) * k; cam.z += (fz + 0.5 - cam.z) * k;
    const Z = cam.zoom * (me && me.fl & 2 ? 1.25 : 1);
    cam.shake = Math.max(0, cam.shake - dt * 3);
    const sh = cam.shake * cam.shake * 0.4;
    const intro = v.ph === 'intro', tau = intro ? ui.tau || 0 : INTRO_T;
    gpPos.set(cam.x + (Math.random() - 0.5) * sh, 15.5 * Z, cam.z + 15 * Z + (Math.random() - 0.5) * sh); gpLook.set(cam.x, 0, cam.z - 8);
    if (intro) { cineCam(tau, gpPos, gpLook); camera.position.copy(cPos); camera.lookAt(cLook); lastCine.copy(cPos); lastLook.copy(cLook); blend = 1; }
    else if (blend > 0) { blend = Math.max(0, blend - dt * 1.6); const f = blend * blend; camera.position.lerpVectors(gpPos, lastCine, f); cLook.lerpVectors(gpLook, lastLook, f); camera.lookAt(cLook); }
    else { camera.position.copy(gpPos); camera.lookAt(gpLook); }
    const sx = intro ? cLook.x : cam.x, sz = intro ? cLook.z + 4 : cam.z;
    sun.position.set(sx - 14, 30, sz + 10); sun.target.position.set(sx, 0, sz - 6);

    // véhicules
    const T = v.tr;
    truck.position.set(T.x, 0, T.z); truck.rotation.y = T.yaw;
    turret.rotation.y = T.aim - T.yaw;
    lightbar.material = (T.driver != null && Math.sin(clock * 10) > 0) ? red : blueL;
    waterG.position.set(T.x, 4.2, T.z); waterG.quaternion.copy(camera.quaternion);
    waterBar.scale.x = Math.max(0.001, T.water / T.cap);
    waterG.visible = T.driver != null || T.water < T.cap - 1;
    if (T.spray) {
      const ox = T.x + Math.sin(T.yaw) * (TRUCK.d / 2 - 1.6) + Math.sin(T.aim) * 1.2, oz = T.z + Math.cos(T.yaw) * (TRUCK.d / 2 - 1.6) + Math.cos(T.aim) * 1.2;
      for (let i = 0; i < 14; i++) { const a = T.aim + (Math.random() - 0.5) * 0.16, s = 13 + Math.random() * 4; emit(ox, 2.75, oz, Math.sin(a) * s, 2.5 + Math.random() * 1.5, Math.cos(a) * s, 0.75, Math.random() < 0.5 ? '#bfe9ff' : '#ffffff'); }
    }
    vanRing.material.opacity = ui.carrying ? 0.6 + 0.3 * Math.sin(clock * 6) : 0;
    // le fourgon de la cinématique : il descend l'avenue sirène hurlante, pile derrière la ligne, puis retourne à sa place
    if (intro && tau < 8.6) {
      const f = Math.min(1, tau / 5.9), z = -62 + (CINE_VAN_Z + 62) * (1 - (1 - f) * (1 - f));
      van.position.set(0, 0, z); van.rotation.set(tau > 5.9 && tau < 6.5 ? Math.sin((tau - 5.9) * 16) * 0.05 * (6.5 - tau) : 0, Math.PI, 0);
      vanBar.material = Math.sin(clock * 14) > 0 ? red : blueL;
      if (tau < 5.9 && Math.random() < 0.6) emit(Math.random() - 0.5, 0.25, z - VAN.d / 2, (Math.random() - 0.5) * 2, 0.6, -3, 0.5, '#9a958e');
    } else { van.position.set(VAN.x, 0, VAN.z); van.rotation.set(0, 0, 0); vanBar.material = blueL; }

    // les chefs
    const byId = new Map();
    for (const p of v.players) byId.set(p.id, p);
    const seenR = new Set();
    let hopI = 0;
    for (const p of v.players) {
      const inTruck = p.fl & 2;
      const r = ringFor(p.id, p.color); seenR.add(p.id);
      r.visible = !inTruck; r.position.set(p.x, 0.03, p.z); r.scale.setScalar(p.me ? 1.15 + 0.06 * Math.sin(clock * 4) : 1);
      if (inTruck) continue;
      const h = hop(hopI++, p.x, p.z, tau); if (!h) { r.visible = false; continue; } if (h.y > 0) r.visible = false;
      const a = phaseOf('p' + p.id, h.x, h.z, dt), stun = p.fl & 1;
      figure(h.x, h.z, intro ? Math.PI : p.yaw, { y: h.y, walk: a.ph, sp: a.sp, top: POL.top, pants: POL.pants, skin: POL.skin, helmet: p.color, band: p.color, shield: true, baton: true,
        act: p.fl & 64 ? 1 : 0, push: p.fl & 32 ? 1 : 0, tilt: stun ? 0.5 : 0 });
      if (stun) for (let i = 0; i < 3; i++) starAt(p.x, 2.05, p.z, i);
    }
    for (const [id, r] of rings) if (!seenR.has(id)) { scene.remove(r); rings.delete(id); }
    // les agents : un petit anneau à la couleur de leur chef
    let sr = 0;
    for (const a of v.agents) {
      const p = byId.get(a.owner), color = p ? p.color : '#888888';
      const h = hop(hopI++, a.x, a.z, tau); if (!h) continue;
      const an = phaseOf(a.id, h.x, h.z, dt), stun = a.st & 1;
      figure(h.x, h.z, intro ? Math.PI : a.yaw, { walk: an.ph, sp: an.sp, top: POL.top, pants: POL.pants, skin: POL.skin, helmet: POL.helm, band: color, shield: !stun, tilt: stun ? 1.2 : a.st & 2 ? 0.25 : 0, y: stun ? 0.12 : h.y, push: a.st & 2 ? 1 : 0 });
      if (stun) for (let i = 0; i < 3; i++) starAt(a.x, 0.9, a.z + 0.4, i);
      if (sr < 120) { M.makeRotationX(-Math.PI / 2).setPosition(a.x, 0.025, a.z); smallRing.setMatrixAt(sr, M); smallRing.setColorAt(sr, col.set(color)); sr++; }
    }
    smallRing.count = sr; smallRing.instanceMatrix.needsUpdate = true; if (smallRing.instanceColor) smallRing.instanceColor.needsUpdate = true;
    // la foule
    let dm = 0;
    for (const c of v.crowd) {
      const an = phaseOf(c.id, c.x, c.z, dt), cas = c.k === CK.CAS;
      const o = dress(c, an);
      // en l'air : ça tourne, ça gigote
      if (o.y > 0.05) { an.spin = (an.spin || 0) + dt * 11; o.tilt = -an.spin; o.flail = true; o.sp = 1; o.walk = clock * 25; o.board = null; } else an.spin = 0;
      if (c.st === CS.DOWN && o.y <= 0.05) { o.tilt = -1.45; o.y = 0.18; o.sp = 0; o.board = null; if (dm < 60) { M.makeRotationX(-Math.PI / 2).setPosition(c.x, 0.03, c.z); M.scale(v3.set(1 + 0.12 * Math.sin(clock * 6), 1 + 0.12 * Math.sin(clock * 6), 1)); downMark.setMatrixAt(dm++, M); } }
      else if (c.st === CS.CARRIED) { o.tilt = 0.4; o.y = 0.15; o.sp = 0.3; o.board = null; }
      else if (c.st === CS.FLEE || c.st === CS.LEAVE) { o.act = c.gas ? 0.6 : 0; }
      else if (cas && an.sp < 0.3) o.act = 0.5 + 0.5 * Math.sin(clock * 3 + c.id);
      if (c.gas && !cas) o.act = 0.7;
      figure(c.x, c.z, c.yaw, o);
      if (c.gas && Math.random() < dt * 3) emit(c.x, 1.7, c.z, 0, 1, 0, 0.5, '#9fd7ff');
    }
    // la foule de la cinématique (du décor, pas du moteur) et son casseur qui nargue la caméra
    if (intro && tau > 8.4) {
      for (const f of FAKE) {
        const z = f.z0 + tau * 0.55, an = phaseOf(f.id, f.x, z, dt), o = dress(f, an);
        if (tau > 8.7 && f.id % 4 === 0) o.act = 0.6 + 0.4 * Math.sin(clock * 6 + f.id);
        figure(f.x, z, 0, o);
      }
      const an = phaseOf(TROLL.id, 0, TROLL.z, dt), o = dress(TROLL, an);
      o.flail = tau > 11.3; o.y = tau > 11.3 ? Math.abs(Math.sin(clock * 9)) * 0.25 : 0;
      figure(0, TROLL.z, Math.sin(clock * 5) * 0.3, o);
    }
    downMark.count = dm; downMark.instanceMatrix.needsUpdate = true;
    flushParts();
    stars.count = starN; stars.instanceMatrix.needsUpdate = true; starN = 0;
    for (const [key, a] of anim) if (a.seen !== clock) anim.delete(key);

    // projectiles et grenades
    let n = 0;
    for (const s of v.shots) { if (n >= 60) break; M.makeRotationFromEuler(e.set(clock * 9 + s.id, clock * 7, 0)).setPosition(s.x, Math.max(0.1, s.y), s.z); stones.setMatrixAt(n++, M); }
    stones.count = n; stones.instanceMatrix.needsUpdate = true;
    let gn = 0, si = 0;
    for (const g of v.gas) {
      if (g.t < 0) {
        const f = 1 - (-g.t) / 0.6, x = g.ox + (g.x - g.ox) * f, z = g.oz + (g.z - g.oz) * f, y = 1.4 + Math.sin(f * Math.PI) * 3;
        if (gn < 20) { M.makeRotationFromEuler(e.set(clock * 8, 0, clock * 5)).setPosition(x, y, z); nade.setMatrixAt(gn++, M); }
        continue;
      }
      const life = Math.min(1, g.t / 2), grow = Math.min(1, 0.6 + (7 - g.t) * 0.4);
      for (let i = 0; i < 14 && si < SM; i++, si++) {
        const s = smoke[si], a = i * 2.39996 + g.id, rr = Math.sqrt(i / 14) * 3.1 * grow;
        s.visible = true; s.position.set(g.x + Math.cos(a + clock * 0.2) * rr, 0.9 + (i % 4) * 0.45 + Math.sin(clock + i) * 0.15, g.z + Math.sin(a + clock * 0.2) * rr);
        s.scale.setScalar(2.6 + (i % 3) * 0.7); s.material.opacity = 0.5 * life;
      }
      if (Math.random() < dt * 6) emit(g.x + (Math.random() - 0.5) * 2, 0.3, g.z + (Math.random() - 0.5) * 2, 0, 0.8, 0, 0.6, '#e9f2f2');
    }
    for (; si < SM; si++) smoke[si].visible = false;
    nade.count = gn; nade.instanceMatrix.needsUpdate = true;
    stepParticles(dt);

    // viseur : le cône de poussée devant moi, le cercle de la grenade à la souris
    if (me && !(me.fl & 2)) { aimCone.visible = true; aimCone.position.set(me.x, 0.04, me.z); aimCone.rotation.z = me.yaw - Math.PI / 2; aimCone.material.opacity = me.fl & 32 ? 0.4 : 0.14; }
    else aimCone.visible = false;
    if (!intro && ui.reticle && me && !(me.fl & 2) && me.gas > 0) { reticle.visible = true; reticle.position.set(ui.reticle.x, 0.05, ui.reticle.z); }
    else reticle.visible = false;
    for (const f of flags) f.rotation.y = Math.sin(clock * 2) * 0.1;
    for (let i = 0; i < flashers.length; i++) flashers[i].material = Math.sin(clock * 9 + i * 1.7) > 0 ? red : blueL;
    renderer.render(scene, camera);
  }
  let starN = 0;
  function starAt(x, y, z, i) {
    if (starN >= 120) return;
    const a = clock * 4 + i * 2.094;
    M.makeRotationY(clock * 6).setPosition(x + Math.cos(a) * 0.3, y + Math.sin(clock * 5 + i) * 0.05, z + Math.sin(a) * 0.3);
    stars.setMatrixAt(starN++, M);
  }

  const fx = {
    hit: (x, z) => burst(x, 1.3, z, '#ffe08a', 10, 3, 0.4),
    block: (x, z) => burst(x, 1.3, z, '#dff3ff', 8, 2.5, 0.3),
    land: (x, z) => burst(x, 0.1, z, '#a49d94', 6, 1.5, 0.35),
    bavure: (x, z) => burst(x, 1.4, z, '#ff6a6a', 14, 3, 0.5),
    pop: (x, z) => { burst(x, 0.4, z, '#f4f8f8', 30, 3, 0.8); cam.shake = Math.max(cam.shake, 0.6); },
    shake: (k) => { cam.shake = Math.max(cam.shake, k); },
    breach: (x, z) => burst(x, 1, z, '#ff9b42', 12, 3, 0.5),
    arrest: () => burst(VAN.x, 2.6, VAN.z, '#7fb8ff', 20, 3, 0.6),
  };

  function setQuality(qv) {
    quality = qv;
    renderer.setPixelRatio(qv === 'basse' ? 1 : Math.min(devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = qv !== 'basse';
    scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } });
    resize();
  }

  function dispose() {
    removeEventListener('resize', resize); removeEventListener('wheel', onWheel);
    renderer.domElement.removeEventListener('webglcontextlost', lost);
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } } });
    renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
    renderer.domElement.remove();
  }

  return { frame, fx, toScreen, groundAt, dispose, setQuality, get quality() { return quality; }, ready: modelsReady.then(() => {}) };
}
