// CRS vs Manifs — la scène : lumière et ciel, caméra, personnages (gens.js), quartiers (decor.js), objets (objets.js), effets, cinématique.
// Elle ne décide de rien : elle dessine l'état lu par engine/etat.js. La caméra regarde vers le nord (-z).
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { EffectComposer } from '../../shared/vendor/three/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../../shared/vendor/three/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../shared/vendor/three/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../shared/vendor/three/jsm/postprocessing/OutputPass.js';
import { Gens, MOD } from './gens.js';
import { CIELS, loadPacks } from './modeles.js';
import { AIRS, buildQuartier, canvasTex, nz, SHAPES } from './decor.js';
import { wardrobe, makeVan, makeTruck, makeVip, makeStand, makeBoss } from './objets.js';
import { PLACARDS } from './textes.js';
import { MAP, VAN, STAND, CK } from '../engine/missions.js';
import { CS, PF, INTRO_T, landing } from '../engine/sim.js';

const { sin, cos, PI, abs, min, max, hypot } = Math;
const SKIN = ['#ffd3b0', '#e8b088', '#c98a5e', '#9c6642', '#6f452c', '#ffdfc4'], HAIR = ['#2a1a12', '#5a3a22', '#8a5a2c', '#d9a441', '#1c1c22', '#a03c22', '#e8d7b0'];
const TOPS = ['#ef5b4c', '#f7b538', '#3f8fdc', '#4fb56a', '#9b6bd8', '#f285b2', '#f6f1e6', '#f08a3c', '#2fb5aa', '#d6cf4a', '#5a6cd0', '#c94f7c'], PANTS = ['#34466e', '#4b4f5c', '#7a6448', '#2f5546', '#23305a', '#8a5a4a'], HATS = ['#d3343f', '#2b4a9b', '#2f8a4a', '#f0b43c', '#7a3fb0', '#25262e', '#ff7ab8'], WIG = ['#ff4b4b', '#ffd23b', '#3bc7ff', '#ff7ab8', '#7aff6a'];
const lerp = (a, b, f) => a + (b - a) * f, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function createScene(stage, { onLost } = {}) {
  const R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.domElement.classList.add('gl'); stage.appendChild(R.domElement);
  const lost = (e) => { e.preventDefault(); onLost && onLost(); }; R.domElement.addEventListener('webglcontextlost', lost);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.3, 260);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1), sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog('#fff', 40, 120);
  const pmrem = new THREE.PMREMGenerator(R), envs = {};
  const lampL = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight('#ffb866', 0, 20, 1.8); scene.add(l); return l; });

  // ---------------------------------------------------------------- quartier courant
  let Q = -1, D = null; const built = {};
  function setQuartier(q) {
    if (q === Q) return; if (D) D.group.visible = false; Q = q; const A = AIRS[q];
    if (!built[q]) { built[q] = buildQuartier(q); scene.add(built[q].group); } D = built[q]; D.group.visible = true;
    scene.background = CIELS[q]; scene.backgroundIntensity = A.fond; scene.backgroundRotation.set(0, A.rot, 0); scene.environmentRotation.set(0, A.rot, 0);
    scene.fog.color.set(A.fog[0]); scene.fog.near = A.fog[1]; scene.fog.far = A.fog[2]; hemi.color.set(A.hemi[0]); hemi.groundColor.set(A.hemi[1]); hemi.intensity = A.hemi[2]; sun.color.set(A.sun[0]); sun.intensity = A.sun[1]; R.toneMappingExposure = A.expo;
    envs[q] ??= pmrem.fromEquirectangular(CIELS[q]).texture; scene.environment = envs[q]; scene.environmentIntensity = A.env;
    const near = D.lamps.filter(([, , z]) => z > -14 && z < 12); lampL.forEach((l, i) => { const p = near[i]; l.intensity = A.nuit && p ? 60 : 0; if (p) l.position.set(p[0] * 0.8, 6.2, p[2]); });
    rain.visible = !!A.nuit; if (bloom) { bloom.strength = A.nuit ? 0.42 : 0.12; bloom.threshold = A.nuit ? 0.82 : 0.97; }
  }

  // ---------------------------------------------------------------- objets
  let van, truck, vip, stand; // faits quand les modèles sont là
  const vehicules = () => { van = makeVan(); van.group.position.set(VAN.x, 0, VAN.z); truck = makeTruck(); vip = makeVip(); stand = makeStand(); stand.position.set(STAND.x, 0, STAND.z); vip.visible = stand.visible = false; scene.add(van.group, truck.group, vip, stand); };
  let bossM = null, bossK = '';
  const basic = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
  const ringTex = canvasTex((g, w) => { g.translate(w / 2, w / 2); g.strokeStyle = '#fff'; g.lineWidth = w * 0.07; g.beginPath(); g.arc(0, 0, w * 0.44, 0, 7); g.stroke(); const l = g.createRadialGradient(0, 0, w * 0.1, 0, 0, w * 0.44); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(255,255,255,.38)'); g.fillStyle = l; g.fill(); }, 256);
  const dangerTex = canvasTex((g, w) => { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(w * 0.5, i * 128 + 100); g.lineTo(w, i * 128 + 36); g.lineTo(w, i * 128); g.lineTo(w * 0.5, i * 128 + 64); g.lineTo(0, i * 128); g.lineTo(0, i * 128 + 36); g.fill(); } }, 256, 256, true);
  const flatM = (tex, color, order = 2) => { const m = new THREE.Mesh(SHAPES.plane, basic({ map: tex, color, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -PI / 2; m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const vanMark = flatM(ringTex, '#ffcf33'), dropMark = flatM(ringTex, '#ffffff', 4), duckMark = flatM(ringTex, '#ff4433'), waveMarks = [0, 1, 2].map(() => flatM(ringTex, '#ff6aa8')), lane = flatM(dangerTex, '#ff4433'), lanes = [0, 1, 2, 3].map(() => flatM(dangerTex, '#ff5533'));
  const rings = new Map();
  const arrowG = new THREE.Shape([[-0.32, 0], [0, 0.62], [0.32, 0], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y))), arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowG), basic({ color: '#fff', opacity: 0.9 })); arrow.rotation.order = 'YXZ'; arrow.renderOrder = 4; scene.add(arrow);
  const arcDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), basic({ color: '#fff', opacity: 0.95 }), 18); arcDots.frustumCulled = false; scene.add(arcDots);

  // ---------------------------------------------------------------- effets : étincelles, fumées, ondes au sol, traînées
  const soft = canvasTex((g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, 64);
  const NP = 1400, P = { x: new Float32Array(NP), y: new Float32Array(NP).fill(-9), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), l: new Float32Array(NP), L: new Float32Array(NP), s: new Float32Array(NP), g: new Float32Array(NP) }, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), ps = new Float32Array(NP);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('col', new THREE.BufferAttribute(pc, 4)); pg.setAttribute('size', new THREE.BufferAttribute(ps, 1));
  const pu = { map: { value: soft }, k: { value: 700 } }, pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pu, vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; uniform float k; void main(){ c = col; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * k / -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ gl_FragColor = vec4(c.rgb, c.a * texture2D(map, gl_PointCoord).a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  let pn = 0; const col = new THREE.Color();
  const emit = (x, y, z, vx, vy, vz, life, size, c, grav = 9, a = 1) => { const i = pn = (pn + 1) % NP; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.l[i] = P.L[i] = life; P.s[i] = size; P.g[i] = grav; col.set(c); pc[i * 4] = col.r; pc[i * 4 + 1] = col.g; pc[i * 4 + 2] = col.b; pc[i * 4 + 3] = a; };
  const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
  const burst = (x, y, z, cs, n, sp, life = 0.5, size = 0.28, grav = 12) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.sqrt(Math.random()); emit(x, y, z, cos(a) * sp * u, sp * (0.3 + Math.random() * 0.8), sin(a) * sp * u, life * (0.6 + Math.random() * 0.7), size * (0.6 + Math.random() * 0.8), cs[i % cs.length], grav); } };
  const dust = (x, z, n = 6, sp = 2.5, c = null) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; emit(x + cos(a) * 0.3, 0.2, z + sin(a) * 0.3, cos(a) * sp, 0.5 + Math.random(), sin(a) * sp, 0.55 + Math.random() * 0.3, 0.9, c || ['#d9cdb8', '#d8a888', '#8088a4'][max(0, Q)], -0.4, 0.42); } };
  const waves = Array.from({ length: 14 }, () => { const m = flatM(ringTex, '#ffffff', 5); m.userData.t = 9; return m; });
  const wave = (x, z, r, c, t = 0.4) => { const m = waves.reduce((a, b) => (b.userData.t / b.userData.T > a.userData.t / a.userData.T || !b.visible ? b : a)); m.userData = { t: 0, T: t, r }; m.position.set(x, 0.05, z); m.material.color.set(c); m.visible = true; };
  const swipeG = new THREE.RingGeometry(0.62, 1, 26, 1, -0.95, 1.9), swipes = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(swipeG, basic({ color: '#fff', side: THREE.DoubleSide })); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.visible = false; m.userData.t = 1; m.renderOrder = 5; scene.add(m); return m; }); let swn = 0;
  const NR = 700, rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(NR * 6), 3)), basic({ color: '#a9c1ff', opacity: 0.32 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const conf = { shake: 0 };

  // ---------------------------------------------------------------- image finale
  let composer = null, bloom = null, quality = 'haute', G = null, W = 1, Hh = 1;
  function resize() { W = stage.clientWidth || innerWidth; Hh = stage.clientHeight || innerHeight; const r = { haute: min(devicePixelRatio || 1, 1.75), moyenne: min(devicePixelRatio || 1, 1.25), basse: 0.85 }[quality]; R.setPixelRatio(r); R.setSize(W, Hh, false); camera.aspect = W / Hh; camera.updateProjectionMatrix(); pu.k.value = Hh * r * 1.45; if (composer) { composer.setPixelRatio(r); composer.setSize(W, Hh); } }
  function setQuality(q) {
    quality = q; R.shadowMap.enabled = q !== 'basse'; sun.castShadow = q !== 'basse';
    if (q === 'haute' && !composer) { composer = new EffectComposer(R, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.12, 0.5, 0.97); composer.addPass(bloom); composer.addPass(new OutputPass()); }
    if (Q >= 0) { const q0 = Q; Q = -1; setQuartier(q0); } resize();
  }
  addEventListener('resize', resize); setQuality('haute');
  const ready = Promise.all([Gens.load(new URL('../models/perso/', import.meta.url).href), loadPacks()]).then(([b]) => { G = new Gens(scene, b); wardrobe(G); vehicules(); setQuartier(0); R.compile(scene, camera); });

  // ---------------------------------------------------------------- caméra et visée
  const cam = { x: 0, z: 3, zoom: 1, lead: new THREE.Vector2(), foc: 0 };
  const onWheel = (e) => { cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 1.07 : 0.935), 0.72, 1.4); }; addEventListener('wheel', onWheel, { passive: true });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), gp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), tmp = new THREE.Vector3();
  const groundAt = (sx, sy) => { const r = R.domElement.getBoundingClientRect(); ndc.set((sx - r.left) / r.width * 2 - 1, 1 - (sy - r.top) / r.height * 2); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(gp, hit) ? { x: hit.x, z: hit.z } : null; };
  const toScreen = (x, y, z) => { tmp.set(x, y, z).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * Hh, behind: tmp.z > 1 }; };

  // ---------------------------------------------------------------- cinématique : le fourgon déboule, la section saute, la foule, le casseur
  const FAKE = Array.from({ length: 44 }, (_, i) => ({ id: 900000 + i, k: i % 9 === 4 ? CK.MEGA : CK.PAC, st: CS.WALK, v: (nz(i * 9.3) * 32) | 0, x: (nz(i * 3.1) - 0.5) * 21, z0: -37 + nz(i * 5.7) * 12, y: 0, yaw: 0 })), TROLL = { id: 900999, k: CK.CAS, st: CS.WALK, v: 3, x: 0, z: -18, y: 0, yaw: 0 };
  const cp = new THREE.Vector3(), cl = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), gpos = new THREE.Vector3(), glook = new THREE.Vector3(), lp = new THREE.Vector3(), ll = new THREE.Vector3(); let blend = 0;
  const vanPath = (t) => { const f = min(1, t / 5.9), e = 1 - (1 - f) * (1 - f); return { z: -64 + (VAN.z + 64) * e, x: VAN.x * ease((f - 0.35) / 0.6), v: 1 - f }; };
  function cine(t) {
    const p = vanPath(t), L = MAP.LINE_Z, seg = (a, b, A, B, C, E) => { const f = ease((t - a) / (b - a)); cp.lerpVectors(v1.set(...A), v2.set(...B), f); cl.lerpVectors(v1.set(...C), v2.set(...E), f); };
    if (t < 2.3) { cp.set(p.x + 3, 2.4, p.z + 9); cl.set(p.x, 1.6, p.z); }
    else if (t < 5.9) { cp.set(p.x + 8.5, 3, p.z + 4.5 - (t - 2.3)); cl.set(p.x, 1.6, p.z + 0.4); }
    else if (t < 8.7) seg(5.9, 8.7, [-1, 2.6, L - 7], [1.5, 3.8, L - 9], [VAN.x + 2, 1.6, L + 3], [-2, 1.3, L]);
    else if (t < 11.3) seg(8.7, 11.3, [0, 3.6, -3], [0, 4.6, -11], [0, 1.5, -14], [0, 1.6, -28]);
    else if (t < 13.2) { const f = ease((t - 11.3) / 0.35); cp.lerpVectors(v1.set(0, 4.6, -11), v2.set(0.5, 1.75, TROLL.z + 2.7), f); cl.lerpVectors(v1.set(0, 1.6, -28), v2.set(0, 1.45, TROLL.z), f); }
    else { const f = ease((t - 13.2) / 1.8); cp.lerpVectors(v1.set(0.5, 1.75, TROLL.z + 2.7), gpos, f); cl.lerpVectors(v1.set(0, 1.45, TROLL.z), glook, f); }
  }
  const hop = (i, x, z, t) => { if (t > 8.5) return { x, z, y: 0 }; const t0 = 6.2 + i * 0.07; if (t < t0) return null; const f = min(1, (t - t0) / 0.6); return { x: lerp(VAN.x, x, f), z: lerp(VAN.z - 2.8, z, f), y: sin(PI * f) * 1.4 }; };

  // ---------------------------------------------------------------- personnages
  const anim = new Map(); let clock = 0;
  const track = (key, x, z, dt) => { let a = anim.get(key); if (!a) anim.set(key, a = { x, z, w: nz(key.length ? key.length : key) * 9, sp: 0, spin: 0, seen: 0 }); const d = hypot(x - a.x, z - a.z); if (dt > 0) { const s = d > 3 ? 0 : d / dt; a.sp += (s - a.sp) * min(1, dt * 12); } a.w += d < 3 ? d * (a.sp > 3.4 ? 0.3 : 0.6) : 0; a.x = x; a.z = z; a.seen = clock; return a; };
  const Mx = new THREE.Matrix4(), M2 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), vs = new THREE.Vector3(), vp = new THREE.Vector3();
  const mat = (x, y, z, k = 1, rx = 0, ry = 0, rz = 0, o = 'YXZ') => Mx.compose(vp.set(x, y, z), qt.setFromEuler(eu.set(rx, ry, rz, o)), typeof k === 'number' ? vs.set(k, k, k) : vs.set(...k));
  const stars = (x, y, z, r = 0.45) => { for (let i = 0; i < 4; i++) { const a = clock * 5 + i * 1.57; G.put('etoile', mat(x + cos(a) * r, y + sin(clock * 7 + i) * 0.06, z + sin(a) * r, 1, clock * 4, a)); } };
  function crs(o, color, chef, shield = true) {
    if (o.clip === 'guardWalk' && o.fast) o.clip = 'guardRun';
    G.add({ m: 0, skin: o.skin || SKIN[1], top: '#4a63a6', pant: '#28314e', hair: '#2a1a12', ...o });
    G.wear('lisere', null, color); G.wear('dos');
    if (shield) { const m = M2.compose(vp.set(0.02, 0.1, 0.16), qt.setFromEuler(eu.set(-0.06, 0.12, 0)), vs.set(1, 1, 1)); G.wear('bouclier', m); G.wear('cadre', m); G.wear('bande', m); }
    if (!o.bare) G.wear('matraque');
  }
  // qui a quelle silhouette : les manifestants tranquilles se mélangent, chaque rôle a la sienne
  const FOULE = ['m-casual', 'w-a', 'm-hoodie', 'w-b', 'm-punk', 'm-beach', 'w-worker', 'm-farmer', 'w-punk', 'm-casual', 'w-a', 'm-suit', 'w-b', 'm-hoodie', 'w-suit', 'm-beach'].map((n) => MOD[n]), COIFFE = new Set([MOD['m-casual'], MOD['m-beach'], MOD['m-hoodie']]);
  function manif(c, dt, still) {
    const a = track(c.id, c.x, c.z, dt), h = (n) => nz(c.id * n), bad = c.k !== CK.PAC && c.k !== CK.MAMIE, seed = c.id;
    const o = { m: FOULE[(h(12.7) * 16) | 0], x: c.x, y: c.y, z: c.z, yaw: c.yaw, clip: 'walk', t: a.w, skin: SKIN[(h(1.3) * 6) | 0], top: TOPS[(h(2.7) * 12) | 0], pant: PANTS[(h(3.1) * 6) | 0], hair: HAIR[(h(4.9) * 7) | 0], k: 0.97 + h(5.3) * 0.1, flash: 0 };
    const board = c.k === CK.PAC && c.v % 3 === 0, slow = a.sp < 0.6; let hat = c.k === CK.PAC && COIFFE.has(o.m) ? (h(6.1) < 0.45 ? 0 : 1 + ((h(7.7) * 4) | 0)) : 0;
    if (c.k === CK.CAS) Object.assign(o, { m: MOD['m-hoodie'], top: '#22242c', pant: '#2b2e3a', hair: '#15161b' }); else if (c.k === CK.BRUTE) Object.assign(o, { m: MOD['m-beach'], k: 1.42, top: c.v % 2 ? '#c8323c' : '#1f6b4a', pant: '#f4f1e8' }); else if (c.k === CK.MEGA) Object.assign(o, { m: c.v % 2 ? MOD['m-worker'] : MOD['w-worker'], k: 1.04 }); else if (c.k === CK.MAMIE) Object.assign(o, { m: MOD['w-b'], k: 0.88, top: '#8a5fb0', pant: '#5a3f78', hair: '#e6e3ee', skin: SKIN[0] }); else if (c.k === CK.VOL) Object.assign(o, { m: MOD['m-casual'], top: '#f4f1e8', pant: '#25262e' }); else if (c.k === CK.TROT) Object.assign(o, { m: c.v % 2 ? MOD['m-suit'] : MOD['w-suit'] });
    if (c.k === CK.TROT && c.y <= 0 && c.st === CS.WALK) { o.clip = 'ride'; o.t = clock; o.y = 0.2; }
    else if (c.y > 0.05) { a.spin += dt * (c.thrown ? 13 : 9); o.clip = 'fly'; o.t = clock * 2 + seed; o.tilt = -a.spin; o.pivot = 0.95; o.y = c.y + 0.95; }
    else {
      a.spin = 0;
      if (c.st === CS.DOWN) { o.clip = 'fly'; o.t = clock * 0.6 + seed; o.tilt = -PI / 2; o.y = 0.24; }
      else if (c.st === CS.HELD) { o.clip = 'fly'; o.t = clock * 2.2 + seed; o.roll = PI / 2; o.pivot = 0.9; o.y = c.low ? 0.5 : 2.2; }
      else if (c.st === CS.TELL) { o.clip = 'crouch'; o.t = clock * 2; o.x += rnd(0.04); o.flash = 0.12 + 0.12 * sin(clock * 30); if (Math.random() < dt * 14) dust(c.x - sin(c.yaw) * 0.5, c.z - cos(c.yaw) * 0.5, 1, 1.5); }
      else if (c.st === CS.RUSH) { o.tilt = 0.4; o.clip = 'run'; o.t = a.w; if (Math.random() < dt * 25) dust(c.x, c.z, 1, 1); }
      else if (c.st === CS.DIZZY) { o.clip = 'hit'; o.t = clock * 0.5 + seed; o.roll = sin(clock * 5 + seed) * 0.16; }
      else if (c.st === CS.STEAL) { o.clip = 'punch'; o.t = clock * 2; }
      else if (c.gas) { o.clip = slow ? 'crouch' : 'walk'; o.tilt = 0.3; if (Math.random() < dt * 3) emit(c.x, 1.7, c.z, rnd(0.5), 1.4, rnd(0.5), 0.5, 0.3, '#bfe4ff', 2, 0.8); }
      else if (board) o.clip = slow ? 'sign' : 'signWalk'; else if (c.k === CK.MEGA) o.clip = slow ? 'mega' : 'megaWalk';
      else if (slow) { o.clip = bad ? 'cheer' : h(8.8) < 0.65 ? 'shout' : 'idle'; o.t = clock * (0.8 + h(9.1) * 0.5) + seed; } else if (a.sp > 3.4) { o.clip = 'run'; }
      if ((o.clip === 'sign' || o.clip === 'mega' || o.clip === 'crouch') && c.st !== CS.TELL) o.t = clock + seed;
    }
    if (c.k === CK.MAMIE && c.y <= 0) o.tilt = 0.16;
    if (c.soak && Math.random() < dt * 6) emit(c.x, c.y + 1.4, c.z, rnd(0.8), 1, rnd(0.8), 0.4, 0.16, '#aee4ff');
    o.bald = c.k === CK.CAS || c.k === CK.VOL || (hat > 0 && hat < 4) ? 1 : 0;
    G.add(o); if (o.bald && c.k !== CK.CAS) G.wear('coupe', null, o.hair); const hc = HATS[(h(10.3) * 7) | 0];
    if (c.k === CK.CAS) { G.wear('capuche'); G.wear('foulard', null, ['#d3343f', '#2b4a9b', '#e0a52c'][c.v % 3]); } else if (c.k === CK.BRUTE) G.wear('scrum', null, '#ffffff'); else if (c.k === CK.MAMIE) { G.wear('chignon', null, '#e6e3ee'); G.wear('sac'); } else if (c.k === CK.VOL) { G.wear('beret', null, '#25262e'); G.wear('bandeau', mat(0, 0.02, 0, [1, 1, 1])); } else if (c.k === CK.MEGA) G.wear('porteVoix', mat(0, 0, 0, 1, -0.1)); else if (c.k === CK.TROT) { /* costume, cravate et trottinette */ }
    else if (hat === 1) G.wear('beret', null, hc); else if (hat === 2) G.wear('bonnet', null, hc); else if (hat === 3) G.wear('casquette', null, hc); else if (hat === 4) { G.wear('clown', null, WIG[c.v % 5]); G.wear('nez', mat(0, -0.12, 1.02, 0.34)); }
    if (board && c.y <= 0.05 && (c.st === CS.WALK || c.st === CS.LEAVE)) { G.wear('manche'); G.wear('panneau' + (c.id % PLACARDS.length)); }
    if (c.k === CK.TROT && c.st !== CS.HELD) G.put('trot', c.y > 0.05 || c.st === CS.DOWN ? mat(c.x + 0.7, 0.1 + c.y * 0.4, c.z, 1, 0, c.yaw + 0.5, c.y > 0.05 ? clock * 8 : 1.4) : mat(c.x, 0, c.z, 1, 0, c.yaw));
    if (c.loot) G.put('croissant', mat(c.x, c.y + 2.35 + sin(clock * 6) * 0.08, c.z, 1.25, 0, clock * 2));
    if (c.st === CS.DOWN && c.y <= 0 && bad) { stars(c.x, 0.75, c.z); }
    if (c.st === CS.DIZZY) stars(c.x, 2.15 * o.k, c.z);
    if (c.buff && Math.random() < dt * 4) emit(c.x + rnd(0.3), 1.9, c.z, 0, 1.2, 0, 0.5, 0.22, '#ff9a3c', 0, 0.8);
  }

  // ---------------------------------------------------------------- une image
  let rainT = 0, flash = 0;
  const danger = (m, x, z, yaw, len, w, a) => { m.visible = true; m.rotation.set(-PI / 2, 0, yaw + PI, 'YXZ'); m.rotation.order = 'YXZ'; m.rotation.set(-PI / 2, yaw + PI, 0); m.position.set(x + sin(yaw) * len / 2, 0.05, z + cos(yaw) * len / 2); m.scale.set(w, len, 1); m.material.opacity = a; };
  dangerTex.repeat.set(1, 3);
  function frame(v, dt, ui = {}) {
    if (!G) return; clock += dt; const me = v.me, intro = v.ph === 'intro', tau = intro ? ui.tau || 0 : INTRO_T, T = v.tr, b = v.boss;
    setQuartier(v.q || 0); D.update(dt); dangerTex.offset.y = -clock * 1.6;
    // caméra : mon chef, un peu en avant de là où je vise ; elle cadre le boss quand il arrive
    let fx = me ? me.x : 0, fz = me ? me.z : 4; const lx = me && ui.aim ? clamp(ui.aim.x - me.x, -9, 9) * 0.16 : 0, lz = me && ui.aim ? clamp(ui.aim.z - me.z, -9, 9) * 0.16 : 0;
    if (me && me.fl & PF.CARRY) { fx = lerp(fx, VAN.x, 0.28); fz = lerp(fz, VAN.z, 0.28); } // on porte quelqu'un : le fourgon reste dans le cadre
    const wantF = b && (b.st === 'enter' || b.st === 'dead') ? 0.75 : 0; cam.foc += (wantF - cam.foc) * min(1, dt * 3); if (b) { fx = lerp(fx, b.x, cam.foc); fz = lerp(fz, b.z + 2, cam.foc); }
    const k = min(1, dt * 5); cam.x += (clamp(fx * 0.88, -9.5, 9.5) + lx - cam.x) * k; cam.z += (clamp(fz, -14, 9) + lz - cam.z) * k; cam.big = lerp(cam.big || 1, me && me.fl & PF.TRUCK ? 1.22 : b ? 1.14 : 1, min(1, dt * 2));
    const Z = cam.zoom * cam.big * (W < Hh ? 1.5 : 1); conf.shake = max(0, conf.shake - dt * 2.6); const s = conf.shake * conf.shake * 0.55;
    gpos.set(cam.x + rnd(s), 18.2 * Z + rnd(s), cam.z + 14.6 * Z); glook.set(cam.x, 0.4, cam.z - 2.6);
    if (intro) { cine(tau); lp.copy(cp); ll.copy(cl); blend = 1; } else if (blend > 0) { blend = max(0, blend - dt * 1.5); const f = blend * blend; cp.lerpVectors(gpos, lp, f); cl.lerpVectors(glook, ll, f); } else { cp.copy(gpos); cl.copy(glook); }
    if (ui.shot) { cp.set(...ui.shot[0]); cl.set(...ui.shot[1]); } camera.position.copy(cp); camera.lookAt(cl);
    const A = D.A, sx = intro ? cl.x : cam.x, sz = intro ? cl.z : cam.z - 3; sun.position.set(sx + A.sun[2][0], A.sun[2][1], sz + A.sun[2][2]); sun.target.position.set(sx, 0, sz);
    // véhicules
    const bl = sin(clock * 11) > 0; const vp0 = vanPath(tau), rolling = intro && tau < 5.9; van.group.position.set(rolling ? vp0.x : VAN.x, 0, rolling ? vp0.z : VAN.z); van.group.rotation.set(intro && tau > 5.9 && tau < 6.6 ? sin((tau - 5.9) * 18) * 0.06 * (6.6 - tau) : 0, rolling ? -0.14 * ease((tau - 2) / 1.5) * ease((5.6 - tau) / 1) : 0, 0);
    van.gyro.forEach((m, i) => m.material.color.set((intro || (v.ph === 'wave' && ui.carrying)) && (bl === !!i) ? '#7fb0ff' : '#2450c0')); if (rolling && Math.random() < 0.7) dust(vp0.x, vp0.z - 2.6, 1, 2);
    conf.net = max(0, (conf.net || 0) - dt * 2.5); van.net.scale.set(1 - conf.net * 0.15, 1 + sin(conf.net * 14) * conf.net * 0.35, 1 - conf.net * 0.15); van.hoop.rotation.x = sin(conf.net * 16) * conf.net * 0.12;
    truck.group.position.set(T.x, 0, T.z); truck.group.rotation.y = T.yaw; truck.lance.rotation.y = T.aim - T.yaw; truck.gyro.material.color.set(T.driver != null && bl ? '#9cc4ff' : '#2450c0');
    if (T.spray) { const ax = sin(T.aim), az = cos(T.aim), ox = T.x + sin(T.yaw) * 0.9 + ax * 1.3, oz = T.z + cos(T.yaw) * 0.9 + az * 1.3; for (let i = 0; i < 12; i++) { const a = T.aim + rnd(0.11), p = 15 + Math.random() * 4; emit(ox, 3.1, oz, sin(a) * p, 1.6 + Math.random() * 1.6, cos(a) * p, 0.68, 0.34 + Math.random() * 0.3, i % 3 ? '#bfe9ff' : '#ffffff', 11, 0.85); } const d = 9 + Math.random() * 3; burst(T.x + ax * d, 0.2, T.z + az * d, ['#e6f7ff', '#bfe9ff'], 2, 2.5, 0.35, 0.3); }
    vip.visible = !!v.obj && v.obj.k === 'vip' && !v.obj.done; if (vip.visible) { vip.position.set(v.obj.x, 0, v.obj.z); vip.rotation.y = PI; }
    stand.visible = !!v.obj && v.obj.k === 'vol'; G.begin();
    if (stand.visible) for (let i = 0; i < v.obj.stock; i++) G.put('croissant', mat(STAND.x - 0.95 + (i % 5) * 0.48, 1.28, STAND.z - 0.35 + (i > 4 ? 0.65 : 0), 0.62, -0.4, 0.4));
    // boss
    if (b ? b.k !== bossK : bossK) { if (bossM) { scene.remove(bossM); bossM.traverse((o) => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); } bossM = null; bossK = b ? b.k : ''; if (b) { bossM = makeBoss(b.k); scene.add(bossM); } }
    lane.visible = duckMark.visible = false; for (const m of waveMarks) m.visible = false;
    if (b && bossM) {
      const p = bossM.userData.parts, dead = b.st === 'dead', u = dead ? 3 - b.t : 0; bossM.visible = !dead || u < 2.6; bossM.position.set(b.x, b.y, b.z); bossM.rotation.set(0, b.yaw, 0); bossM.scale.setScalar(1);
      const hitF = b.hit ? 0.35 : 0; bossM.traverse((o) => { if (o.material && o.material.emissive) { if (b.k === 'canard') o.material.emissive.setRGB(0.05 + hitF * 0.7, 0.035 + hitF * 0.6, hitF * 0.3); else o.material.emissive.setScalar(hitF); } });
      if (b.k === 'tracteur') { const go = b.st === 'rush' || b.st === 'enter' ? 1 : b.st === 'back' ? -0.6 : 0; p.wheels.forEach((w) => { w.rotation.x += go * 13 * dt / w.userData.r; }); p.body.position.y = abs(sin(clock * 26)) * (b.st === 'tell' ? 0.09 : 0.03); p.body.rotation.x = b.st === 'tell' ? -0.05 : 0; if (Math.random() < dt * (b.st === 'tell' || go ? 26 : 7)) emit(b.x + cos(b.yaw) * 0.42 + sin(b.yaw) * 1.5, 3.4, b.z - sin(b.yaw) * 0.42 + cos(b.yaw) * 1.5, rnd(0.4), 2, rnd(0.4), 0.9, 0.7, '#5a5a62', -0.6, 0.6); if (b.st === 'tell') danger(lane, b.x, b.z, Math.atan2(b.tx - b.x, b.tz - b.z), hypot(b.tx - b.x, b.tz - b.z), 4.4, 0.5 + 0.25 * sin(clock * 20)); if (go > 0 && Math.random() < 0.8) dust(b.x - sin(b.yaw) * 1.6, b.z - cos(b.yaw) * 1.6, 2, 2); if (b.st === 'stuck') stars(b.x, 4, b.z, 1.1); }
      else if (b.k === 'sono') { const beat = abs(sin(clock * (b.st === 'tell' ? 16 : 6.6))); p.sp.forEach((m, i) => { m.scale.setScalar(1 + beat * (b.st === 'tell' ? 0.2 : 0.07)); m.position.y = m.userData.p[1] + (i > 1 ? beat * 0.12 : 0); }); p.disco.rotation.y = clock * 1.6; if (b.st === 'wave') { const r = (1.35 - b.t) * 11; waveMarks.forEach((m, i) => { const q = max(0.1, r - i * 0.8); m.visible = true; m.position.set(b.x, 0.06, b.z); m.scale.setScalar(q * 2.27); m.material.opacity = (1 - i * 0.3) * clamp(b.t * 3, 0, 1); }); } if (b.st === 'stuck') stars(b.x, 6.4, b.z, 1.2); if (Math.random() < dt * 5) emit(b.x + rnd(1.5), 4.2, b.z + 1.5, rnd(1), 2.5, 1, 1, 0.4, ['#ff4f8b', '#3ff0d0', '#ffe14d'][(Math.random() * 3) | 0], 1); }
      else { const sq = b.y > 0.1 ? 1.08 : b.st === 'tell' ? 0.82 + 0.05 * sin(clock * 30) : 1 + 0.03 * sin(clock * 4); bossM.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); p.head.rotation.set(sin(clock * 3) * 0.06, sin(clock * 1.7) * 0.25, 0); if ((b.st === 'tell' || b.st === 'jump')) { duckMark.visible = true; duckMark.position.set(b.tx, 0.06, b.tz); const r = 3.9 * (b.st === 'tell' ? 0.75 + 0.05 * sin(clock * 22) : 1); duckMark.scale.setScalar(r * 2.27); duckMark.material.opacity = 0.9; } if (b.st === 'stuck') stars(b.x, 5.8, b.z, 1.2); if (dead) { const q = u * 1.2; bossM.position.set(b.x + sin(u * 9) * q * 4, 1 + u * 4.5 + sin(u * 13), b.z + cos(u * 7) * q * 3); bossM.rotation.set(u * 11, u * 7, u * 5); bossM.scale.setScalar(max(0.15, 1 - u * 0.33)); for (let i = 0; i < 3; i++) emit(bossM.position.x, bossM.position.y, bossM.position.z, rnd(3), rnd(3), rnd(3), 0.6, 0.7, '#ffffff', 0, 0.6); } }
      if (dead && b.k !== 'canard') { bossM.position.y = -max(0, u - 1.6) * 3; bossM.rotation.z = sin(u * 30) * 0.05 * (3 - u); if (Math.random() < dt * 9) { boom(b.x + rnd(1.8), 1 + Math.random() * 2.5, b.z + rnd(1.8)); } }
    }
    // tout le monde
    let li = 0, hi = 0; for (const m of lanes) m.visible = false;
    if (!intro || tau > 8.4) for (const c of v.crowd) { if (c.st === CS.HELD) c.low = !v.players.some((p) => p.carry === c.id); manif(c, dt); if ((c.st === CS.TELL) && li < 4) danger(lanes[li++], c.x, c.z, c.yaw, 10, 1.7, 0.55); }
    const byId = new Map(v.players.map((p) => [p.id, p])), seen = new Set();
    for (const p of v.players) {
      if (p.fl & PF.TRUCK) continue; const h = intro ? hop(hi++, p.x, p.z, tau) : { x: p.x, z: p.z, y: 0 }; if (!h) continue; seen.add(p.id);
      const a = track('p' + p.id, h.x, h.z, dt), st = p.fl & PF.STUN, mv = a.sp > 0.7, carry = p.fl & PF.CARRY, bashing = p.fl & PF.BASH; if (bashing && !a.b) a.b0 = clock; a.b = bashing;
      const o = { x: h.x, y: h.y, z: h.z, yaw: intro ? PI : p.yaw, clip: mv ? 'guardWalk' : 'guard', fast: a.sp > 3.4, t: mv ? a.w : clock, k: 1.08 };
      if (h.y > 0) { o.clip = 'fly'; o.t = clock * 1.5; } else if (st) { o.clip = 'hit'; o.t = clock * 0.6; o.roll = sin(clock * 9) * 0.25; o.tilt = -0.35; stars(p.x, 2.3, p.z); } else if (p.fl & PF.DASH) { o.clip = 'bash'; o.t = 0.16; o.tilt = 0.62; dust(p.x, p.z, 1, 1.5); } else if (carry) { o.clip = mv ? 'liftWalk' : 'lift'; o.bare = 1; } else if (bashing) { o.clip = 'bash'; o.t = (clock - a.b0) * 1.5; o.once = 1; o.tilt = 0.16; }
      crs(o, p.color, true, !carry);
      let r = rings.get(p.id); if (!r) { r = flatM(ringTex, p.color, 3); rings.set(p.id, r); } r.visible = !intro; r.material.color.set(p.color); r.position.set(p.x, 0.04, p.z); r.scale.setScalar(p.me ? 1.95 : 1.7);
    }
    for (const [id, r] of rings) if (!seen.has(id)) r.visible = false;
    for (const g of v.agents) { const h = intro ? hop(hi++, g.x, g.z, tau) : { x: g.x, z: g.z, y: 0 }; if (!h) continue; const p = byId.get(g.owner), a = track(g.id, h.x, h.z, dt), st = g.st & 1, mv = a.sp > 0.8, o = { x: h.x, y: h.y, z: h.z, yaw: intro ? PI : g.yaw, clip: mv ? 'guardWalk' : 'guard', fast: a.sp > 3.4, t: mv ? a.w : clock + g.id, k: 1, skin: SKIN[g.id % 5] }; if (h.y > 0) { o.clip = 'fly'; o.t = clock * 1.5 + g.id; } else if (st) { o.clip = 'fly'; o.t = clock * 0.5; o.tilt = -PI / 2; o.y = 0.3; stars(g.x, 0.9, g.z, 0.35); } else if (g.st & 2) { o.clip = 'bash'; o.t = 0.16; o.tilt = 0.45; } else if (g.st & 4) { o.clip = 'bash'; o.t = 0.14; } crs(o, p ? p.color : '#888', false, true); }
    if (intro && tau > 8.3) { for (const f of FAKE) { f.z = f.z0 + tau * 0.6; manif(f, dt); } manif({ ...TROLL, yaw: sin(clock * 6) * 0.3 }, dt); }
    for (const d of v.dogs) { const a = track('d' + d.id + 'xxxxx', d.x, d.z, dt); const m = mat(d.x, 0, d.z, 1.05, 0, d.yaw), f = a.sp > 0.6 ? Math.floor(a.w * 6 % 10) : 10; G.put('chien' + f, m); G.put('gilet', f < 10 ? mat(d.x, sin(f / 10 * PI * 2) * 0.04, d.z, 1.05, 0, d.yaw) : m); }
    for (const o of v.bananas) G.put('banane', mat(o.x, 0, o.z, 1.1, 0, o.id)); for (const o of v.bales) G.put('foin', mat(o.x, 0.8, o.z, 1, o.roll, o.dir));
    for (const o of v.shots) { if (o.k === 1) G.put('tarte', mat(o.x, o.y, o.z, 1, clock * 6)); else G.put('caillou', mat(o.x, o.y, o.z, 1.15, clock * 11, clock * 7)); if (o.k !== 1 && Math.random() < dt * 40) emit(o.x, o.y, o.z, 0, 0, 0, 0.22, 0.2, o.k ? '#ffe14d' : '#ffffff', 0, 0.6); }
    for (const g of v.gas) { if (g.t < 0) { const f = 1 + g.t / 0.55; G.put('grenade', mat(lerp(g.ox, g.x, f), 1.5 + sin(f * PI) * 2.6, lerp(g.oz, g.z, f), 1.3, clock * 14)); } else if (Math.random() < dt * 60) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 3.2, f = min(1, g.t); emit(g.x + cos(a) * r, 0.4 + Math.random(), g.z + sin(a) * r, cos(a) * 0.5, 0.35, sin(a) * 0.5, 1.5, 3.1, Math.random() < 0.5 ? '#f3f7f2' : '#cfdccd', -0.1, 0.34 * f); } }
    G.end(); for (const [key, a] of anim) if (a.seen !== clock && dt > 0) anim.delete(key);
    // visée : flèche au sol, ou courbe du lancer avec le fourgon qui s'allume quand on est dessus
    const aimOn = me && !(me.fl & (PF.TRUCK | PF.STUN)) && !intro && v.ph !== 'over'; arrow.visible = !!aimOn; arcDots.visible = dropMark.visible = false;
    if (aimOn) { arrow.position.set(me.x + sin(me.yaw) * 1.25, 0.06, me.z + cos(me.yaw) * 1.25); arrow.rotation.set(-PI / 2, me.yaw + PI, 0); arrow.material.color.set(me.color); }
    const carrying = aimOn && me.fl & PF.CARRY;
    if (carrying) { const L = landing(me, me.yaw, ui.ad), d = hypot(L.x - me.x, L.z - me.z); arcDots.visible = dropMark.visible = true; const h = 0.42 + d / 21, vy = 22 * h / 2 - 1.7 / h; for (let i = 0; i < 18; i++) { const f = (i + (clock * 3 % 1)) / 18, t = f * h; arcDots.setMatrixAt(i, mat(lerp(me.x, L.x, f), max(0.1, 1.7 + vy * t - 11 * t * t), lerp(me.z, L.z, f), 0.7 + 0.5 * sin(f * PI))); } arcDots.instanceMatrix.needsUpdate = true; arcDots.material.color.set(L.van ? '#7dff8a' : '#ffffff'); dropMark.position.set(L.x, 0.07, L.z); dropMark.scale.setScalar((L.van ? 4.6 : 3.6) + sin(clock * 10) * 0.2); dropMark.material.color.set(L.van ? '#7dff8a' : '#ffffff'); }
    vanMark.visible = !!carrying; if (carrying) { vanMark.position.set(VAN.x, 0.05, VAN.z); vanMark.scale.setScalar(6.4 + sin(clock * 6) * 0.3); vanMark.material.opacity = 0.75; }
    // effets
    for (let i = 0; i < NP; i++) { if (P.l[i] <= 0) { ps[i] = 0; continue; } P.l[i] -= dt; P.vy[i] -= P.g[i] * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; if (P.y[i] < 0.05 && P.g[i] > 0) { P.y[i] = 0.05; P.vy[i] *= -0.3; P.vx[i] *= 0.6; P.vz[i] *= 0.6; } const f = P.l[i] / P.L[i]; pp[i * 3] = P.x[i]; pp[i * 3 + 1] = P.y[i]; pp[i * 3 + 2] = P.z[i]; ps[i] = P.s[i] * (P.g[i] <= 0 ? 1.3 - f * 0.6 : 0.3 + f * 0.7) * min(1, f * 4); }
    pg.attributes.position.needsUpdate = pg.attributes.col.needsUpdate = pg.attributes.size.needsUpdate = true;
    for (const m of waves) if (m.visible) { const q = m.userData; q.t += dt; const f = q.t / q.T; if (f >= 1) { m.visible = false; continue; } m.scale.setScalar(max(0.01, q.r * 2.27 * (1 - (1 - f) ** 3))); m.material.opacity = 1 - f; }
    for (const m of swipes) if (m.visible) { m.userData.t += dt / 0.2; const f = m.userData.t; if (f >= 1) m.visible = false; else { m.scale.setScalar(m.userData.r * (0.6 + 0.5 * ease(f))); m.material.opacity = (1 - f) * 0.85; } }
    if (rain.visible) { rainT += dt; const a = rain.geometry.attributes.position.array; for (let i = 0; i < NR; i++) { const x = cam.x + (nz(i) - 0.5) * 44, z = cam.z + (nz(i * 3.3) - 0.6) * 44, y = 16 - ((rainT * 26 + nz(i * 7.7) * 16) % 16); a.set([x, y, z, x + 0.06, y + 0.75, z], i * 6); } rain.geometry.attributes.position.needsUpdate = true; if (Math.random() < 0.6) emit(cam.x + rnd(16), 0.06, cam.z + rnd(11), 0, 1.4, 0, 0.18, 0.13, '#cfe0ff', 6, 0.7); }
    if (composer && quality === 'haute') composer.render(dt); else R.render(scene, camera);
  }
  function boom(x, y, z) { burst(x, y, z, ['#ffe14d', '#ff8a2a', '#ff4b2b', '#ffffff'], 22, 6, 0.6, 0.55, 6); for (let i = 0; i < 6; i++) emit(x, y, z, rnd(2), 1.5 + rnd(1), rnd(2), 1, 1.7, '#55565e', -0.8, 0.6); conf.shake = max(conf.shake, 0.6); }

  const fx = {
    boom, shake: (k) => { conf.shake = max(conf.shake, k); },
    swipe(x, z, yaw, c, r = 2.5) { const m = swipes[swn = (swn + 1) % 6]; m.visible = true; m.userData = { t: 0, r }; m.position.set(x, 0.95, z); m.rotation.set(-PI / 2, yaw + PI, PI / 2); m.material.color.set(c); },
    hit(x, z, k = 1) { burst(x, 1.2, z, ['#fff6cf', '#ffd23b', '#ffffff'], 7 + 5 * k, 5, 0.32, 0.3, 4); emit(x, 1.3, z, 0, 0, 0, 0.12, 1.9 * k, '#ffffff', 0, 0.9); },
    ko(x, z) { burst(x, 1.2, z, ['#ffe14d', '#ff8a2a', '#ffffff'], 20, 6.5, 0.55, 0.34); wave(x, z, 1.7, '#ffe14d'); },
    ring: (x, z, r, c, t) => wave(x, z, r, c, t), dust, land: (x, z) => dust(x, z, 7, 3),
    arrest(far) { conf.net = 1; burst(VAN.x, 3.6, VAN.z - 0.6, ['#ffcf33', '#ffffff', '#ff5a6a', '#5ab4ff', '#7dff8a'], far ? 60 : 26, far ? 8 : 5.5, 1, 0.3, 8); wave(VAN.x, VAN.z, far ? 5 : 3, '#7dff8a', 0.5); },
    pop(x, z) { burst(x, 0.5, z, ['#ffffff', '#dfe9dc'], 14, 4, 0.6, 0.9, 1); wave(x, z, 3.6, '#ffffff'); }, splat: (x, z) => burst(x, 1.2, z, ['#fffaf0', '#fff0d8', '#e0304a'], 16, 4, 0.5, 0.34), block: (x, z) => burst(x, 1.4, z, ['#dff3ff', '#ffffff'], 8, 4, 0.25, 0.22, 3),
    breach: (x, z) => { burst(x, 1, z, ['#ff5a6a', '#ffb03b'], 14, 4, 0.5); wave(x, z, 2.6, '#ff4433', 0.5); }, foin: (x, z) => burst(x, 1.4, z, ['#e6bf55', '#c1963a'], 26, 5, 0.9, 0.24, 8), confetti() { for (let i = 0; i < 160; i++) emit(cam.x + rnd(11), 9 + Math.random() * 5, cam.z + rnd(8), rnd(1.5), -1, rnd(1.5), 3, 0.26, ['#ffcf33', '#ff5a6a', '#5ab4ff', '#7dff8a', '#ffffff'][i % 5], 1.6); },
  };
  function dispose() { removeEventListener('resize', resize); removeEventListener('wheel', onWheel); R.domElement.removeEventListener('webglcontextlost', lost); scene.traverse((o) => { o.geometry && o.geometry.dispose(); for (const m of [].concat(o.material || [])) { m.map && m.map.dispose(); m.dispose(); } }); for (const t of CIELS) t.dispose(); composer && composer.dispose(); pmrem.dispose(); R.dispose(); R.forceContextLoss && R.forceContextLoss(); R.domElement.remove(); }
  return { frame, fx, toScreen, groundAt, dispose, setQuality, get quality() { return quality; }, get info() { return R.info.render; }, ready };
}
