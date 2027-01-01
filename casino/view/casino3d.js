// Arcadia Casino : la salle en 3D (Three.js) et la marche à la première personne.
// Plan (x vers l'est, z vers le sud) :
//   - le hall d'entrée au sud (marbre, colonnes, tapis rouge, cordons de velours, caisse), on y arrive ;
//   - la grande salle (48 × 36 m, 7 m sous plafond) : la grande roue au centre, les machines à sous au nord-ouest,
//     le bar et le restaurant au sud-ouest, l'arène de la roulette au nord-est et celle des cartes au sud-est
//     (des rangées de fauteuils face à un écran géant), le tableau des scores et les caisses au nord.
// Meubles : modèles Poly Haven (CC0, casino/models et backrooms/models) ; machines, tables, roue et gradins faits ici,
// habillés de vraies matières (marbre, noyer, velours) et de motifs dessinés au canvas.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { RoomEnvironment } from '../../shared/vendor/three/RoomEnvironment.js';
import { gltfLoader } from '../../shared/vendor/three/gltf-draco.js';
import { EffectComposer } from '../../shared/vendor/three/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from '../../shared/vendor/three/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../shared/vendor/three/jsm/postprocessing/OutputPass.js';
import { SallePass, RunBlur, MIRROR_HEAD, mirrorEnd } from './rendu.js';
import { life, PRESETS, valuesOf } from './vie-lieu.js';
import { stridePhase, camLife } from '../../backrooms/view/camlife.js';
import { runBlur, RADIAL } from '../../backrooms/view/runblur.js';
import { toCreasedNormals } from '../../shared/vendor/three/BufferGeometryUtils.js';
import { createBake } from './bake.js';
import { LUMIERE } from './bake-data.js';
import { LUMIERE as LUMIERE_VIP } from './bake-data-vip.js';
import { createDefile } from './defile.js';
import { WHEEL_K, PERSONNEL } from '../engine/vip.js';
import { createCrowd, mergeStatic } from './group.js';
import { createCabaret, PLACES } from './cabaret.js';
import { createGens } from './gens.js';
import { createCards, plainCards, toChips, CHIP_H } from './cartes3d.js';
import { SYMBOLS, MACHINES, gridAt, spin as spinSlots } from '../engine/games/slots.js';
import { guestsBlackjack, roundBlackjack, roundHoldem, settleBlackjack, settleHoldem } from '../engine/guests.js';
import { RANKS, SUITS } from '../engine/cards.js';
import { MACHINE as MINE } from '../engine/games/mine.js';
import { createMineScreen, setSymbolArt } from './mine-screen.js';
import { SLICES, SLICE_COLOR } from '../engine/games/wheel.js';
import { fmt, fmtPct, STATUS_LABEL } from '../engine/economy.js';
import { WHEEL_ORDER, colorOf, PHASES } from '../engine/games/roulette.js';

const EYE = 1.65, R = 0.3, WALK = 3.4, RUN = 6.2;
const HALL_H = 7, LOBBY_H = 6;
const BR = '../backrooms/';
const TAU = Math.PI * 2;
// lettres des enseignes et des écrans : une antique dorée de grand hôtel
const SERIF = '"Bodoni Moda", "Playfair Display", Georgia, "Times New Roman", serif';
const STEP = TAU / SLICES.length;
// rouleaux sur l'écran des bornes : durée de chaque rouleau, symboles qui défilent avant l'arrêt, taille d'une case (px)
const REEL_DUR = [0.9, 1.2, 1.5, 1.8, 2.1], REEL_FILL = [14, 20, 26, 32, 38], RC = 128;
// ombre du haut et du bas d'un rouleau (effet de cylindre), dessinée une fois
let shadeCanvas = null;
function reelShade() {
  if (shadeCanvas) return shadeCanvas;
  const c = document.createElement('canvas'); c.width = 4; c.height = RC * 3;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, c.height);
  gr.addColorStop(0, 'rgba(20,10,4,.72)'); gr.addColorStop(0.14, 'rgba(20,10,4,.26)'); gr.addColorStop(0.32, 'rgba(20,10,4,0)'); gr.addColorStop(0.68, 'rgba(20,10,4,0)'); gr.addColorStop(0.86, 'rgba(20,10,4,.26)'); gr.addColorStop(1, 'rgba(20,10,4,.72)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, c.height);
  return (shadeCanvas = c);
}
export const LINE_COLORS = ['#c8932e', '#a3182a', '#1f5f8a', '#2c7a4b', '#b8622a', '#6b4a94', '#3a2f28'];

// images 3D des symboles Fruit Royal (rendues au démarrage par makeFruitArt) ; avant, un dessin simple les remplace
const fruitArt = {}, fruitUrl = {};
export const symbolUrl = (key) => (fruitArt[key] ? (fruitUrl[key] ||= fruitArt[key].toDataURL()) : '');
// dessine un symbole de machine dans un canvas (écran des bornes)
export function drawSymbol(g, key, x, y, size) {
  if (fruitArt[key]) { g.drawImage(fruitArt[key], x - size * 0.56, y - size * 0.56, size * 1.12, size * 1.12); return; }
  const s = SYMBOLS[key];
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (key === 'bar') {
    g.fillStyle = '#1b1b1b'; g.fillRect(x - size * 0.42, y - size * 0.2, size * 0.84, size * 0.4);
    g.fillStyle = '#ffd34d'; g.font = `700 ${size * 0.3}px ${SERIF}`; g.fillText('BAR', x, y + size * 0.02);
  } else if (key === 'seven') {
    g.font = `700 ${size * 0.8}px ${SERIF}`; g.fillStyle = '#e8173a'; g.strokeStyle = '#ffd34d'; g.lineWidth = size * 0.05;
    g.strokeText('7', x, y + size * 0.05); g.fillText('7', x, y + size * 0.05);
  } else {
    g.font = `${size * 0.7}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`; g.fillText(s.icon, x, y + size * 0.05);
  }
  g.restore();
}

// grouped : false garde chaque objet séparé (tools/casino-lumiere.html)
// Un seul point « pas un nombre » suffit à noircir tout l'écran : il entre dans la photo des reflets et dans le halo, qui l'étalent.
// Sur certaines cartes graphiques, le relief en produisait (vecteur nul normalisé) : on garde la normale d'origine, et toute matière est filtrée.
THREE.ShaderChunk.bumpmap_pars_fragment = THREE.ShaderChunk.bumpmap_pars_fragment.replace(/return normalize\(([^;]*vGrad)\s*\);/, 'vec3 bumped = $1; return dot( bumped, bumped ) > 0.0 ? normalize( bumped ) : surf_norm;');
THREE.ShaderChunk.opaque_fragment += '\nif ( any( isnan( gl_FragColor.rgb ) ) || any( isinf( gl_FragColor.rgb ) ) ) gl_FragColor.rgb = vec3( 0.0 );\n';

// grande salle : la courbe AgX, plus contrastée et plus saturée (des noirs, de l'or, du rouge) ; le sous-sol garde AgX telle quelle
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color = AgXToneMapping( color * vec3( 0.96, 1.0, 1.1 ) ); // balance des blancs : les lampes chaudes ne teintent plus tout
  color = pow( max( color, 0.0 ), vec3( 1.42 ) ) * 1.14;
  return clamp( mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.2 ), 0.0, 1.0 );
}`);
// fichiers demandés et arrivés (tous les chargeurs de la page passent par ce gestionnaire, images et modèles)
const LOADS = { done: 0, total: 0 };
THREE.DefaultLoadingManager.onStart = THREE.DefaultLoadingManager.onProgress = (url, done, total) => { LOADS.done = done; LOADS.total = total; };
export function createCasino(stage, { onLost, onTick, onSound = () => {}, onReact = () => {}, onFoot = () => {}, grouped = true, level = 'hall', gfx = valuesOf(PRESETS[0]) } = {}) {
  // deux étages, un seul à la fois : la grande salle ('hall') et le sous-sol VIP ('vip'), mêmes jeux sur un autre plan ; au sous-sol, les places portent un « v » devant leur nom
  const VIP = level === 'vip', ID = VIP ? 'v' : '';
  const SPAWN = VIP ? { x: 0, z: 13.6, yaw: 0 } : { x: 0, z: 24.5, yaw: 0 };
  const WHEEL = VIP ? { x: -14.47, z: -13.84, y: 3.1, r: 2.4, ry: 0.4825, base: 2.7, away: 4.4 } : { x: 0, z: 2, y: 3.1, r: 2.4, ry: 0, base: 4.6, away: 6.5 };
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = /[?&]debug/.test(location.search); // relire le journal de chaque matière bloque le démarrage
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, gfx.def));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping; // couleurs d'appareil photo : les lampes blanchissent, rien ne devient fluo
  renderer.toneMappingExposure = VIP ? 1.55 : 1.56;
  if (!VIP) renderer.toneMapping = THREE.CustomToneMapping;
  stage.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); alive && onLost && onLost(); });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120910');
  scene.fog = new THREE.Fog('#120910', 30, 70);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = pmrem.fromScene(new RoomEnvironment(), 0.04); // en attendant la vraie salle (tex/salle.jpg)
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.5; // reflets du marbre, de l'or et du chrome ; la lumière vient surtout des lampes
  pmrem.dispose();
  const studio = new Promise((ok) => { new THREE.TextureLoader().load('tex/salle.jpg', (t) => {
    if (!alive) return;
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t);
    envRT.dispose(); envRT = rt; scene.environment = rt.texture; pm.dispose(); t.dispose();
    makeSymbolArt().then(ok);
  }, undefined, () => { makeSymbolArt().then(ok); }); }); // les symboles des bornes sont éclairés par elle, avant la photo de la salle
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 120);
  camera.rotation.order = 'YXZ';
  let alive = true;
  // halo lumineux autour de ce qui brille (lustres, LED, néons, écrans), comme sur une photo de casino ; réglable
  const composer = new EffectComposer(renderer);
  const salle = new SallePass(scene, camera); // reflets au sol, bords lissés, ombres de contact (rendu.js)
  composer.addPass(salle);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), VIP ? 0.26 : 0.24, VIP ? 0.5 : 0.62, 1);
  composer.addPass(bloom);
  const filed = new RunBlur(camera, salle.main.depthTexture); composer.addPass(filed); // flou de course, avant la courbe de l'image
  const output = new OutputPass(); composer.addPass(output);
  if (!VIP) output.material.fragmentShader = output.material.fragmentShader.replace('// color space', 'gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );\n// color space');
  const HALO = bloom.strength;

  // ---------- outils
  const redraws = [];
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    const paint = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; };
    paint(); redraws.push(paint); t.userData.paint = paint;
    return t;
  }
  const repaint = (t) => t.userData.paint();
  // les polices du site arrivent après le premier dessin : on repeint les enseignes quand elles sont là
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (alive) redraws.forEach((f) => f()); });
  const loader = new THREE.TextureLoader(), first = { ...LOADS };
  const photos = {};
  function photo(name, rx = 1, ry = 1) {
    if (!photos[name]) { const t = loader.load(BR + 'tex/' + name); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; photos[name] = t; }
    const t = photos[name].clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
    return t;
  }
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const basic = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const geoBox = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  function add(geo, mat, x, y, z, parent = scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  // boîte aux arêtes arrondies (coussins, accoudoirs, cadres d'écran) : rien n'a d'arête vive dans une vraie salle
  function rbox(w, h, d, r, seg = 3) {
    const n = seg * 2 + 1, geo = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = geo.attributes.position, nn = geo.attributes.normal;
    const v = new THREE.Vector3(), q = new THREE.Vector3(), half = 0.5 / n, b = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.set(v.x - Math.sign(v.x) * half, v.y - Math.sign(v.y) * half, v.z - Math.sign(v.z) * half).normalize();
      p.setXYZ(i, b[0] * Math.sign(v.x) + q.x * r, b[1] * Math.sign(v.y) + q.y * r, b[2] * Math.sign(v.z) + q.z * r); nn.setXYZ(i, q.x, q.y, q.z);
    }
    return geo;
  }
  const box = (w, h, d, mat, x, y, z, parent) => add(geoBox(w, h, d), mat, x, y, z, parent);
  const colliders = [];
  const solid = (cx, cz, hw, hd, ry = 0) => colliders.push({ cx, cz, hw, hd, c: Math.cos(ry), s: Math.sin(ry) });
  const round = (cx, cz, r) => colliders.push({ cx, cz, r });
  // repère local : (u, v) posé en (x0, z0) et tourné de ry, comme un groupe 3D
  const local = (x0, z0, ry) => (u, v) => [x0 + u * Math.cos(ry) + v * Math.sin(ry), z0 - u * Math.sin(ry) + v * Math.cos(ry)];

  // ---------- matières
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bake = createBake(VIP ? LUMIERE_VIP : LUMIERE, VIP ? {} : { sol: [1.1, 2.1, 0.42], murs: [1.9, 1.15, 0.5], plafond: [1.9, 1.35, 0.25], nuages: [3.1, 1.15, 0.2] });
  // rien n'est montré avant que tout soit là (`lit`, plus bas) ; l'écran de chargement (#loading, app.js) suit `progress` et `ready`
  let lit = false, ready = false;
  const floorBake = bake.surface('sol', V(-24, 0, 26), V(48, 0, 0), V(0, 0, -46), V(0, 1, 0));
  // matières propres au casino (casino/tex) ; repeat : par unité de coordonnée (souvent le mètre)
  const own = (name, rx, ry = rx, srgb = false) => { const t = loader.load('tex/' + name); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(rx, ry); return t; };
  const rosewood = own('bois.webp', 1, 1, true); // placage de palissandre verni, 2,4 m de côté, fil dans la longueur
  const wood = (rx, ry, color = '#9c9494', turn = false) => { const map = rosewood.clone(); map.repeat.set(rx, ry); if (turn) map.rotation = Math.PI / 2; return { map, color, roughness: 0.32 }; }; // turn : fil vertical
  // boiserie peinte du palace (grande salle) : ivoire satiné, un grain d'enduit à peine visible
  const ivory = (rx, ry, color = '#efe4cf') => ({ map: photo('l17_enduit.jpg', rx, ry), color, roughness: 0.42 });
  const GOLD = VIP ? { color: '#b98d45', roughness: 0.32 } : { color: '#d9a94f', roughness: 0.24 };
  const patina = own('laiton_lisse.webp', 1.6); // traces de doigts et de chiffon sur le laiton poli
  const M = {
    gold: std({ ...GOLD, metalness: 1 }), // laiton patiné
    brass: std({ color: GOLD.color, metalness: 1, roughness: VIP ? 1 : 0.8, roughnessMap: patina }), // le même, avec ses traces : pour les formes aux coordonnées en mètres
    chrome: std({ color: '#b9bcc2', metalness: 1, roughness: 0.36 }),
    marbleW: std({ map: photo('l5_marbre_blanc.jpg', 1, 2), color: '#f1e6d6', roughness: 0.16 }),
    marbleB: std({ map: photo('l5_marbre_noir.jpg', 1, 1), roughness: 0.12 }),
    walnut: std(wood(1, 1)),
    velvet: std({ map: photo('l5_velours.jpg', 1, 1), color: '#8d5a5e', roughness: 0.82 }),
    felt: std({ map: photo('moquette_rase.jpg', 14, 14), color: '#17794a', roughness: 1 }),
    black: std({ color: '#0d0c0f', roughness: 0.35 }),
    neonGold: basic('#c9a066'), // gorges et filets : une lumière chaude et douce, pas un néon d'arcade
    neonPink: basic('#ff3fa4'), neonCyan: basic('#d8c08a'),
  };

  // ---------- plan de la salle. Comme dans un vrai casino, rien n'est aligné : des murs qui ondulent, des allées de marbre
  // qui serpentent entre les îlots de machines, un bar rond, un cercle de tables, des plafonds suspendus aux bords courbes.
  const EAST = [[11, -20], [21.5, -14.5], [23.5, -8.5], [21.8, -2], [23.6, 4], [22, 10], [17, 14.8], [10, 16], [6, 16]];
  const OUTLINE = VIP ? [...EAST.map(([x, z]) => [-x, z]).reverse(), ...EAST] : [[-6, 16], [-10, 16], [-17.5, 15], [-23, 10.5], [-24, 4], [-21, -1.5], [-22.5, -7.5], [-19.5, -14], [-13, -18.5], [-5, -20], ...EAST];
  const BAR = VIP ? { x: -15.4, z: 4.4 } : { x: -13, z: 7.5 }, PIT = { x: 15.4, z: 4.4, r: 3.7 };
  const RUN_WAY = { x: 0, z0: -16.2, z1: 3.6, half: 1.3, y: 0.5 }; // le podium du défilé, dans l'axe de l'ascenseur
  const STAGE = { x: -17, z: -11.9, y: 0.34, r: 2.32, ry: 0.872 }, stAt = local(STAGE.x, STAGE.z, STAGE.ry); // Cabaret Le Velours : son propre coin, dans l'angle nord-ouest, rideau contre les murs
  const RL = { x: 16.05, z: -16.85, ry: Math.atan2(-5.5, 10.5) }, rlAt = local(RL.x, RL.z, RL.ry); // écran de la roulette, sur le pan nord-est
  // îlots de bornes : [x, z, cap de la façade] ; les places 12 à 14 sont les trois grandes bornes, près de l'entrée
  const ring = (x, z, n, r, a0) => Array.from({ length: n }, (_, k) => { const a = a0 + k * TAU / n; return [x + Math.sin(a) * r, z + Math.cos(a) * r, a]; });
  const twin = (x, z, n, ry) => { const at = local(x, z, ry); return [0, 1].flatMap((side) => Array.from({ length: n }, (_, k) => [...at((k - (n - 1) / 2) * 1.02, side ? -0.4 : 0.4), ry + side * Math.PI])); };
  const row = (x, z, n, ry) => { const at = local(x, z, ry); return Array.from({ length: n }, (_, k) => [...at((k - (n - 1) / 2) * 1.02, 0), ry]); }; // le long d'un mur
  const HUBS = VIP ? [[-9.8, -5.6, 5, 1.2, 0.2], [8.6, 11, 3, 0.86, 0.5]] : [[-13.6, -3.6, 6, 1.38, 0.35], [8.6, 11.6, 5, 1.2, 0.2], [-6.6, 12, 3, 0.86, 0.5]]; // carrousels : x, z, bornes, rayon, premier cap
  const CABINETS = VIP ? [...ring(...HUBS[0]), ...row(-21.85, -5.46, 4, 1.826), ...row(13.37, 14.6, 3, -2.97), ...ring(...HUBS[1]), ...row(21.85, -5.46, 4, -1.826)] : [...ring(...HUBS[0]), ...twin(-6.3, -6.9, 2, -0.4), ...twin(-5.6, -12.6, 1, -0.4), ...ring(...HUBS[2]), ...ring(...HUBS[1]), ...twin(-4.62, -12.17, 1, -0.4),
    ...twin(-2.9, -5.5, 2, -0.4), ...row(-20.95, -4.7, 4, 1.81), ...row(13.37, 14.6, 3, -2.97), ...row(21.85, -5.46, 4, -1.826), ...twin(0.6, -9.4, 3, 0.25)];
  // allées : tracé (centre) et largeur ; le contour du bar et du restaurant est en parquet
  const loopWalk = (s) => [[[0, 14], [s * 2.4, 9.4], [s * 5.4, 6.6], [s * 5.9, 0], [s * 5.7, -7], [s * 5.9, -12.5], [s * 7.4, -16.4]], 2.2];
  const WALKS = VIP ? [[[[0, 16], [0, 12.6], [0, 8.4]], 4.4], loopWalk(1), loopWalk(-1), [[[5.9, 0.6], [8.6, -1.4], [13, -2.6], [19.6, -3.4], [20.8, 3], [19.4, 9.4], [13.6, 11.2], [8.6, 7.4], [4.6, 7.6]], 2],
    [[[-5.8, -1.2], [-10, -1.4], [-15, -1], [-19.4, -2]], 2], [[[-5.8, -10], [-9.4, -9.8], [-12.4, -10.2], [-19.6, -9.6]], 2], [[[-4.6, 7.6], [-9.6, 7.6], [-12.4, 9], [-15.6, 10.4]], 2]] : [[[[0, 17], [0.6, 13], [-0.4, 9]], 4.6], [[[-3, 7], [-8, 3.4], [-9, -2], [-9.6, -8], [-9, -14], [-3, -16.6], [4, -15.4]], 2.5],
    [[[4, 7], [8.4, 5.6], [8.6, 0], [8.2, -5], [5.4, -10], [4, -15.4]], 2.5], [[[8.6, 0], [13, -2.6], [19.6, -3.4], [20.8, 3], [19.4, 9.4], [13.6, 11.4], [8.8, 7.4], [6, 6]], 2],
    [[[-9, -2], [-13, 0.4], [-17.6, -0.2], [-18.9, -2.4], [-18.7, -5.2]], 2], [[[-9.5, -7.2], [-11.2, -7.6], [-12.8, -8.4], [-14.4, -9.7]], 2.2]];

  // ---------- lumières : peu nombreuses et sans ombres en direct (les ombres du sol et des murs sont précalculées : bake.js)
  const hemi = new THREE.HemisphereLight('#ffe6c8', VIP ? '#3a2018' : '#8f7a5e', VIP ? 0.55 : 0.8); scene.add(hemi);
  for (const [x, y, z, c, i] of VIP ? [
    [0, 4.6, 1.5, '#fff0dc', 34], [0, 4.6, -9, '#fff0dc', 34], [-13, 4.4, -9, '#ffdcae', 26],
    [-15.4, 3.9, 4.4, '#ffcf9c', 24], [12.6, 4.6, -10, '#ffdcae', 28], [15.4, 4.3, 4.4, '#ffdcae', 14],
  ] : [
    [0, 5.2, 21, '#ffe2bd', 34], [0, 4.4, 10, '#ffdcae', 34], [-12, 4.2, -9, '#ffdcae', 26],
    [-15.5, 4, 9, '#ffcf9c', 24], [13, 4.6, -8, '#ffdcae', 30], [15.4, 4.3, 4.4, '#ffdcae', 24],
  ]) { const l = new THREE.PointLight(c, VIP ? i : i * 1.35, 24, 1.4); l.position.set(x, y, z); scene.add(l); }

  // ---------- sols et plafonds
  // moquette de casino : fond bordeaux, treillis en ogives et palmettes ton sur ton, laine chinée
  const carpet = canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#331216'; g.fillRect(0, 0, w, w);
    const c = w / 4; // motif de 512 px, en quinconce
    const leaf = (len, wd, a, col) => { g.save(); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wd, -len * 0.3, wd * 0.8, -len * 0.75, 0, -len); g.bezierCurveTo(-wd * 0.8, -len * 0.75, -wd, -len * 0.3, 0, 0); g.fill(); g.restore(); };
    for (let iy = -1; iy <= 4; iy++) for (let ix = -1; ix <= 4; ix++) {
      if ((ix + iy) & 1) continue;
      g.save(); g.translate(ix * c, iy * c);
      for (const [lw, col] of [[15, '#451b1c'], [5, '#6e5030']]) { // ogive autour du motif
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(0, -c);
        g.bezierCurveTo(c * 0.2, -c * 0.62, c * 0.95, -c * 0.45, c, 0); g.bezierCurveTo(c * 0.95, c * 0.45, c * 0.2, c * 0.62, 0, c);
        g.bezierCurveTo(-c * 0.2, c * 0.62, -c * 0.95, c * 0.45, -c, 0); g.bezierCurveTo(-c * 0.95, -c * 0.45, -c * 0.2, -c * 0.62, 0, -c); g.stroke();
      }
      for (const s of [1, -1]) { // palmette, en miroir haut et bas
        g.save(); g.scale(1, s);
        for (const a of [-1.25, -0.85, -0.42, 0.42, 0.85, 1.25]) leaf(118 - Math.abs(a) * 26, 26, a, '#501f20');
        leaf(168, 30, 0, '#5f4029'); leaf(120, 15, 0, '#331216'); leaf(84, 8, 0, '#7d6038');
        for (const a of [-0.64, 0.64]) leaf(92, 9, a, '#6a4c2e');
        g.restore();
      }
      g.fillStyle = '#7d6038'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.fillStyle = '#3b141a'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
      g.restore();
    }
    // laine : chaque point du tissage a sa nuance
    const d = g.getImageData(0, 0, w, w), px = d.data;
    for (let k = 0, r = 1; k < px.length; k += 4) { r = (r * 16807) % 2147483647; const f = 0.74 + (r % 1000) / 1000 * 0.5; px[k] *= f; px[k + 1] *= f; px[k + 2] *= f; }
    // au sous-sol, le bordeaux devient bleu nuit ; l'or reste
    if (VIP) for (let k = 0; k < px.length; k += 4) if (px[k] > px[k + 1] * 1.9) { const v = px[k]; px[k] = v * 0.24; px[k + 1] = v * 0.34; px[k + 2] = v * 0.78; }
    g.putImageData(d, 0, 0);
  }, [30, 22.5]);
  // le tissage d'un vrai jacquard (Poly Haven) pour le relief
  const weave = new THREE.TextureLoader().load('tex/moquette_relief.jpg'); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(70, 52);
  const floor = (geo, mat, x, y, z) => { const m = add(geo, bake.baked(mat, floorBake), x, y, z); m.rotation.x = -Math.PI / 2; return m; };
  const polish = (m) => { // marbre poli du hall : le même miroir
    m.userData.live = true; const mat = m.material, hook = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (sh) => { hook(sh); Object.assign(sh.uniforms, salle.floor); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + MIRROR_HEAD).replace('#include <opaque_fragment>', mirrorEnd('1.0', '0.0')); };
    mat.customProgramCacheKey = () => 'poli' + key + bake.ready;
  };
  if (!VIP) {
  polish(floor(new THREE.PlaneGeometry(20, 10), std({ map: photo('l5_marbre_blanc.jpg', 5, 2.5), color: '#b5a898', roughness: 0.1 }), 0, 0, 21));
  // bandes de marbre noir et tapis rouge du hall
  for (const x of [-9.4, 9.4]) polish(floor(new THREE.PlaneGeometry(1.2, 10), std({ map: photo('l5_marbre_noir.jpg', 0.6, 5), roughness: 0.1 }), x, 0.006, 21));
  const runner = box(3, 0.02, 10, bake.baked(std({ map: photo('l5_velours.jpg', 4, 13), bumpMap: weave, bumpScale: 0.5, color: '#6f343a', roughness: 1 }), floorBake), 0, 0.01, 21);
  for (const x of [-1.56, 1.56]) box(0.06, 0.016, 10, M.gold, x, 0.008, 21);
  // joints de laiton entre les dalles de marbre
  for (let k = -8; k <= 8; k += 2) if (Math.abs(k) > 1) box(0.012, 0.004, 10, M.gold, k, 0.002, 21);
  for (let z = 17; z < 26; z += 2) box(17.6, 0.004, 0.012, M.gold, 0, 0.002, z);
  }
  // parquet du bar-restaurant : de longues lames décalées, chacune sa veine et sa teinte
  const parquet = canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#5a3420'; g.fillRect(0, 0, w, w);
    for (let r = 0; r < 16; r++) for (let k = -1; k < 2; k++) {
      const x = k * w + (r * 389) % w, y = r * 64, v = ((r * 71 + k * 137) % 40 + 40) % 40;
      g.fillStyle = `rgb(${92 + v},${54 + v * 0.7},${32 + v * 0.45})`; g.fillRect(x, y, w, 64);
      for (let n = 0; n < 26; n++) { const yy = y + (n * 37 + r * 13) % 64, a = 0.05 + (n % 5) * 0.03; g.strokeStyle = `rgba(35,14,6,${a})`; g.lineWidth = 1 + n % 2; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + w * 0.3, yy + (n % 7) - 3, x + w * 0.6, yy - (n % 5) + 2, x + w, yy + (n % 3)); g.stroke(); }
      g.fillStyle = 'rgba(18,6,2,.85)'; g.fillRect(x, y, 2, 64); g.fillRect(x, y, w, 2);
    }
  }, [1, 1]);
  parquet.repeat.set(1, 1);
  // le plan des sols, vu de dessus (rouge : allée de marbre, vert : filet de laiton, bleu : parquet)
  const smooth = (g, pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z))); g.beginPath(); for (const p of c.getPoints(60)) g.lineTo(p.x, p.z); };
  const plan = canvasTex(2048, 1536, (g, w, h) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.setTransform(w / 48, 0, 0, h / 36, w / 2, h * 20 / 36); g.lineCap = g.lineJoin = 'round';
    const wood2 = () => { g.beginPath(); g.ellipse(BAR.x - 2.6, BAR.z + 0.6, 7.6, 6.2, -0.35, 0, TAU); if (!VIP) { g.moveTo(STAGE.x + 5.6, STAGE.z); g.arc(STAGE.x, STAGE.z, 5.6, 0, TAU); } };
    const walks = (extra, col) => { g.strokeStyle = g.fillStyle = col; for (const [pts, lw] of WALKS) { smooth(g, pts); g.lineWidth = lw + extra; g.stroke(); } g.beginPath(); g.arc(WHEEL.x, WHEEL.z, (VIP ? 4 : 6.5) + extra / 2, 0, TAU); g.fill(); };
    g.strokeStyle = '#0f0'; g.fillStyle = '#00f'; wood2(); g.fill(); g.lineWidth = 0.1; g.stroke();
    walks(0.12, '#0f0'); walks(0, '#f00');
  });
  plan.colorSpace = THREE.NoColorSpace;
  // ce qu'on a sous les pieds, lu sur ce plan réduit (bruits de pas)
  const small = document.createElement('canvas'); small.width = 384; small.height = 288;
  const sg = small.getContext('2d', { willReadFrequently: true }); sg.drawImage(plan.image, 0, 0, 384, 288); const soil = sg.getImageData(0, 0, 384, 288).data;
  const ground = (x, z) => { const i = (Math.max(0, Math.min(287, Math.floor((z + 20) * 8))) * 384 + Math.max(0, Math.min(383, Math.floor((x + 24) * 8)))) * 4; return soil[i] > 120 ? 'marbre' : soil[i + 2] > 120 ? 'bois' : 'tapis'; };
  const slab = photo(VIP ? 'l5_marbre_noir.jpg' : 'l5_marbre_blanc.jpg');
  const slabDark = photo('l5_marbre_noir.jpg');
  const hallFloor = floor(new THREE.PlaneGeometry(48, 36), std({ map: carpet, bumpMap: weave, bumpScale: 0.8, roughness: 1, envMapIntensity: 0.6 }), 0, 0, -2).material;
  const bakedFloor = hallFloor.onBeforeCompile;
  hallFloor.onBeforeCompile = (sh) => {
    bakedFloor(sh);
    Object.assign(sh.uniforms, { planMap: { value: plan }, slabMap: { value: slab }, woodMap: { value: parquet }, darkMap: { value: slabDark } }, VIP ? {} : salle.floor);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D planMap, slabMap, woodMap, darkMap;' + MIRROR_HEAD)
      .replace('#include <opaque_fragment>', !VIP ? mirrorEnd('hard * (1.0 - zone.g * 0.5)', 'zone.b') : '#include <opaque_fragment>')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 zone = smoothstep(0.35, 0.65, texture2D(planMap, vec2((vBakeP.x + 24.0) / 48.0, (16.0 - vBakeP.z) / 36.0)).rgb);
        vec2 tile = abs(fract(vBakeP.xz / 1.2) - 0.5); // dalles de 1,20 m et leurs joints
        vec3 stone = texture2D(slabMap, vBakeP.xz / 3.6 + floor(vBakeP.xz / 1.2) * 0.37).rgb * ${VIP ? 'vec3(1.5, 1.35, 1.15)' : 'vec3(0.74, 0.64, 0.52)'} * (1.0 - 0.45 * smoothstep(0.494, 0.498, max(tile.x, tile.y)));
        ${VIP ? '' : `float cabo = 1.0 - (tile.x + tile.y); // cabochon noir à chaque angle de dalle, cerné d'un filet
        stone = mix(stone * vec3(0.43, 0.41, 0.4), texture2D(darkMap, vBakeP.xz / 1.7).rgb * 0.62, 1.0 - smoothstep(0.128, 0.133, cabo));
        stone = mix(stone, vec3(0.42, 0.28, 0.12), smoothstep(0.126, 0.13, cabo) * (1.0 - smoothstep(0.138, 0.142, cabo)));`}
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(woodMap, vBakeP.xz / 2.7).rgb, zone.b);
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, stone, zone.r), vec3(0.5, 0.3, 0.1), zone.g);
        float hard = max(max(zone.r, zone.b), zone.g);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, zone.b > 0.5 ? 0.3 : 0.16, hard);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = zone.g;')
      .replace('#include <normal_fragment_maps>', 'vec3 flatN = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, flatN, hard));');
  };
  hallFloor.customProgramCacheKey = () => 'sol' + bake.ready + VIP;

  // plafond à caissons : panneaux de plâtre éclairés par une gorge cachée, poutres moulurées, spots encastrés
  const cofferTex = canvasTex(256, 256, (g, w) => {
    g.fillStyle = VIP ? '#6d5a47' : '#e3d5bc'; g.fillRect(0, 0, w, w);
    const c = w / 2, gr = g.createRadialGradient(c, c, 20, c, c, c * 1.25); // la lumière vient des bords
    gr.addColorStop(0, VIP ? 'rgba(40,28,20,.55)' : 'rgba(150,120,86,.4)'); gr.addColorStop(0.65, VIP ? 'rgba(110,80,50,.1)' : 'rgba(200,170,130,.1)'); gr.addColorStop(1, 'rgba(255,206,140,.75)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(30,18,10,.55)'; g.lineWidth = 3; g.strokeRect(46, 46, w - 92, w - 92); g.strokeStyle = 'rgba(255,226,180,.35)'; g.lineWidth = 2; g.strokeRect(49, 49, w - 98, w - 98);
  });
  const lampMat = basic('#ffe9c8');
  const DOWN = []; // spots encastrés : ce sont eux que la lumière précalculée allume
  const beamMat = std({ map: photo('l17_enduit.jpg', 6, 0.3), color: VIP ? '#a08a70' : '#e8dcc6', roughness: 0.8 });
  function ceiling(x0, x1, z0, z1, h, cell) {
    const nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell), cw = (x1 - x0) / nx, cd = (z1 - z0) / nz;
    const t = cofferTex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(nx, nz); t.needsUpdate = true;
    const p = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), std({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.32, roughness: 0.9 }), (x0 + x1) / 2, h, (z0 + z1) / 2);
    p.rotation.x = Math.PI / 2;
    const beam = (w, d, x, z) => { // poutre et sa moulure de laiton
      for (const [k, hh, y, mat] of [[1, 0.34, 0.17, beamMat], [1.5, 0.1, 0.05, beamMat], [1.12, 0.02, 0.35, M.gold]])
        (mat === M.gold ? strips : beams).push([x, h - y, z, w > d ? w : w * k, hh, w > d ? d * k : d]);
    };
    const beams = [], strips = [];
    for (let i = 1; i < nx; i++) beam(0.28, z1 - z0, x0 + i * cw, (z0 + z1) / 2);
    for (let i = 1; i < nz; i++) beam(x1 - x0, 0.27, (x0 + x1) / 2, z0 + i * cd);
    for (const [list, mat] of [[beams, beamMat], [strips, M.gold]]) {
      const im = new THREE.InstancedMesh(geoBox(1, 1, 1), mat, list.length), o = new THREE.Object3D();
      list.forEach(([x, y, z, w, hh, d], i) => { o.position.set(x, y, z); o.scale.set(w, hh, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.frustumCulled = false; scene.add(im);
    }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if ((i + k) % 2 === 0) DOWN.push([x0 + (i + 0.5) * cw, h - 0.06, z0 + (k + 0.5) * cd]);
  }
  // plafonds suspendus : [contour, hauteur, trou, spots] ; la gorge de lumière cachée derrière leur bord éclaire le plafond au-dessus
  const oval = (x, z, a, b, rot = 0, n = 28) => Array.from({ length: n }, (_, k) => { const t = k * TAU / n, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot)]; });
  const around = (x, z, r, n, a0 = 0) => Array.from({ length: n }, (_, k) => [x + Math.cos(a0 + k * TAU / n) * r, z + Math.sin(a0 + k * TAU / n) * r]);
  const rlC = rlAt(0, 9.4);
  const slabOut = (hx, z0, z1, n = 9) => { const r = [], arcAt = (cz, s) => { for (let k = 0; k <= n; k++) { const a = k / n * Math.PI; r.push([Math.cos(a) * hx * s, cz + Math.sin(a) * hx * s]); } }; for (let k = 1; k < 8; k++) r.push([hx, z0 + (z1 - z0) * k / 8]); arcAt(z1, 1); for (let k = 1; k < 8; k++) r.push([-hx, z1 + (z0 - z1) * k / 8]); arcAt(z0, -1); return r; };
  const CLOUDS = VIP ? [
    { out: slabOut(4.6, -14, 3.4), hole: slabOut(2.2, -14, 3.4), y: 5.5, spots: [-1, 1].flatMap((s) => [-14.5, -11, -7.5, -4, -0.5, 3].map((z) => [s * 3.4, z])) },
    { out: oval(PIT.x, PIT.z, 5.7, 5.4), y: 4.7, spots: around(PIT.x, PIT.z, PIT.r + 0.3, 5, Math.PI) },
    { out: oval(BAR.x, BAR.z, 4.5, 4.5), y: 4.5, spots: around(BAR.x, BAR.z, 3.1, 6) },
    { out: oval(HUBS[0][0], HUBS[0][1], 3.4, 3.2), y: 4.8, spots: around(HUBS[0][0], HUBS[0][1], 2.2, 4, 0.6) },
    { out: oval(HUBS[1][0], HUBS[1][1], 3, 2.8), y: 4.8, spots: around(HUBS[1][0], HUBS[1][1], 1.9, 3, 0.2) },
    { out: oval(-9.4, 11.4, 3.6, 2.9), y: 4.8, spots: around(-9.4, 11.4, 1.8, 3, 0.9) },
    { out: oval(rlC[0], rlC[1], 6, 3.4, -RL.ry), y: 5.7, spots: [[-3.6, 8.6], [0, 8], [3.6, 8.6], [-2.2, 11], [2.2, 11]].map(([u, v]) => rlAt(u, v)) },
  ] : [
    { out: oval(WHEEL.x, WHEEL.z, 8.4, 8.4), hole: oval(WHEEL.x, WHEEL.z, 5.4, 5.4), y: 5.7, spots: around(WHEEL.x, WHEEL.z, 6.9, 10, 0.3) },
    { out: oval(PIT.x, PIT.z, 5.7, 5.4), y: 4.7, spots: around(PIT.x, PIT.z, PIT.r + 0.3, 5, Math.PI) },
    { out: oval(BAR.x, BAR.z, 4.5, 4.5), y: 4.5, spots: around(BAR.x, BAR.z, 3.1, 6) },
    { out: [[-19, -4], [-17.4, -0.6], [-13, -0.8], [-9.8, -4], [-8.4, -8.4], [-3, -8.2], [-0.8, -11.4], [-3.4, -15], [-8.6, -15.4], [-11, -13.6], [-11.8, -10.6], [-13.6, -7.8], [-16.8, -6.6]], y: 4.9,
      spots: [[-13.6, -2.4], [-16.2, -5.6], [-11, -6.2], [-10.6, -9.6], [-6.6, -10.8], [-4.4, -13.4]] },
    { out: oval(STAGE.x, STAGE.z, 2.95, 2.95), y: 4.9, spots: [] },
    { out: oval(HUBS[1][0], HUBS[1][1], 3.5, 3.2), y: 4.8, spots: around(HUBS[1][0], HUBS[1][1], 2.2, 4, 0.6) },
    { out: oval(HUBS[2][0], HUBS[2][1], 3, 2.8), y: 4.8, spots: around(HUBS[2][0], HUBS[2][1], 1.9, 3, 0.2) },
    { out: oval(rlC[0], rlC[1], 6, 3.4, -RL.ry), y: 5.7, spots: [[-3.6, 8.6], [0, 8], [3.6, 8.6], [-2.2, 11], [2.2, 11]].map(([u, v]) => rlAt(u, v)) },
  ];
  {
    const shape = (pts, C = THREE.Shape) => { const c = new C(); new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, z, 0)), true).getPoints(72).forEach((p, k) => (k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); return c; };
    // le plafond du fond : plâtre uni, éclairé par les gorges des plafonds suspendus (lumière précalculée)
    const top = canvasTex(2048, 1536, (g, w, h) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = VIP ? '#8f7a63' : '#e2d5bf'; g.fillRect(0, 0, w, h);
      if (VIP) return;
      const sx = w / 48;
      // rosace au-dessus de la grande roue
      g.translate((WHEEL.x + 24) * sx, (WHEEL.z + 20) * sx); g.strokeStyle = 'rgba(168,122,52,.85)';
      for (const r of [1.6, 3.4, 5]) { g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r * sx, 0, TAU); g.stroke(); }
      for (let k = 0; k < 16; k++) { g.rotate(TAU / 16); g.lineWidth = 5; g.beginPath(); g.moveTo(1.6 * sx, 0); g.lineTo(5 * sx, 0); g.stroke(); }
    });
    const p = add(new THREE.PlaneGeometry(48, 36), bake.baked(std({ map: top, roughness: 0.95 }), bake.surface('plafond', V(-24, HALL_H, 16), V(48, 0, 0), V(0, 0, -36), V(0, -1, 0))), 0, HALL_H, -2);
    p.rotation.x = Math.PI / 2; p.scale.y = -1; p.material.side = THREE.DoubleSide;
    const plaster = bake.baked(std({ map: photo('l17_enduit.jpg', 0.25, 0.25), color: VIP ? '#a58d72' : '#f3e6cb', roughness: 0.85 }), bake.surface('nuages', V(-24, 4.5, 16), V(48, 0, 0), V(0, 0, -36), V(0, -1, 0)));
    for (const c of CLOUDS) {
      const sh = shape(c.out); if (c.hole) sh.holes.push(shape(c.hole, THREE.Path));
      const m = add(new THREE.ExtrudeGeometry(sh, { depth: 0.38, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), plaster, 0, c.y + 0.38, 0);
      m.rotation.x = Math.PI / 2;
      if (!VIP && !c.hole) { // deux filets d'or suivent le bord, sous le plafond
        const mx = c.out.reduce((q, p) => q + p[0], 0) / c.out.length, mz = c.out.reduce((q, p) => q + p[1], 0) / c.out.length;
        for (const [q, w] of [[0.86, 0.026], [0.82, 0.011]]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c.out.map(([x, z]) => V(mx + (x - mx) * q, c.y - 0.052, mz + (z - mz) * q)), true), 110, w, 6, true), M.gold, 0, 0, 0);
      }
      for (const l of [c.out, c.hole]) if (l) {
        const cv = (y) => new THREE.CatmullRomCurve3(l.map(([x, z]) => V(x, y, z)), true);
        add(new THREE.TubeGeometry(cv(c.y + 0.02), 110, 0.028, 6, true), M.gold, 0, 0, 0);
        add(new THREE.TubeGeometry(cv(c.y + 0.46), 110, 0.03, 5, true), M.neonGold, 0, 0, 0);
      }
      for (const [x, z] of c.spots) DOWN.push([x, c.y - 0.11, z, Math.pow(c.y / HALL_H, 1.6)]);
    }
    // entre les plafonds suspendus : les allées
    for (const [x, z] of VIP ? [[-2.2, 12.6], [2.2, 12.6], [0, 9.6], [-7.2, 1.4], [7.4, 1.6], [-7, -11], [7, -11.4], [-12.8, -9.9], [-17.4, -10.6], [-19.6, -4.4], [-14.4, -1.2], [-20.6, 7.6], [-16.8, 12], [-21, 1], [9.4, -2], [18.6, -5.4], [21.4, 0.6], [20.4, 9.6], [14, 12.6], [-8.4, -16.4], [8.6, -17], [12.6, -14.6], [17.6, -12.4], [5, 13.4], [-5, 13.4]] : [[-1.8, 13], [2.6, 13], [-10, 1], [-20.5, 2.6], [-20.4, 8.6], [-16.4, 13], [-20, -6], [-14.4, -13.6], [-15.2, -8.2], [-4.6, -6.2], [-1.6, -17.6], [3, -13], [7, -17], [9.6, -1.4], [18.6, -5.4], [21.4, 0.6], [20.4, 9.6], [14, 12.6], [2, -8.6], [12.6, -14.6], [17.6, -12.4]]) DOWN.push([x, HALL_H - 0.06, z]);
  }
  if (!VIP) ceiling(-10, 10, 16, 26, LOBBY_H, 3.33);
  {
    const ring = new THREE.InstancedMesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24), M.gold, DOWN.length), lamp = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 20), lampMat, DOWN.length);
    const o = new THREE.Object3D(); o.rotation.x = Math.PI / 2;
    DOWN.forEach(([x, y, z], i) => { o.position.set(x, y + 0.035, z); o.updateMatrix(); ring.setMatrixAt(i, o.matrix); lamp.setMatrixAt(i, o.matrix); });
    ring.frustumCulled = lamp.frustumCulled = false; scene.add(ring, lamp);
  }
  // ---------- murs : tissu tendu dans des cadres de laiton, pilastres et lambris d'acajou, plinthe de marbre, appliques
  const sconces = [], artLamps = [], panels = []; // panneaux de mur où accrocher un tableau
  // moulure droite : un profil [distance à l'axe du mur, hauteur], le même des deux côtés du mur, tiré sur `len` mètres
  function profile(pts, len) {
    const s = new THREE.Shape([...pts.map(([d, y]) => new THREE.Vector2(d, y)), ...[...pts].reverse().map(([d, y]) => new THREE.Vector2(-d, y))]);
    const g = toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }), 0.75), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i), p.getX(i) + p.getY(i)); // en mètres, le fil du bois dans la longueur
    g.translate(0, 0, -len / 2); g.rotateY(Math.PI / 2); return g;
  }
  // cadre mouluré d'un panneau w × h : profil [retrait depuis le bord, saillie], coins à l'onglet ; fill : le milieu est plein
  function frameGeo(w, h, prof, fill = false) {
    const pos = [], at = ([d, z], k) => [(k % 3 ? 1 : -1) * (w / 2 - d), (k > 1 ? 1 : -1) * (h / 2 - d), z], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < 4; k++) quad(at(prof[i], k), at(prof[i], (k + 1) % 4), at(prof[i + 1], (k + 1) % 4), at(prof[i + 1], k));
    if (fill) quad(...[0, 1, 2, 3].map((k) => at(prof.at(-1), k)));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 3 < 2), 2)); return toCreasedNormals(g, 0.75);
  }
  // base et chapiteau tournés des colonnes
  const turned = (pts, k = 1) => { const g = new THREE.LatheGeometry(pts.map(([q, y]) => new THREE.Vector2(q * k, y)), 32), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3 * k, uv.getY(i) * 0.6); return g; };
  const BASE = [[0.5, 0], [0.5, 0.06], [0.49, 0.08], [0.46, 0.09], [0.46, 0.13], [0.485, 0.15], [0.495, 0.18], [0.485, 0.21], [0.45, 0.225], [0.4, 0.24], [0.385, 0.27], [0.39, 0.285], [0.37, 0.3], [0.33, 0.3]];
  const CAPITAL = [[0.33, 0], [0.385, 0.01], [0.39, 0.03], [0.37, 0.045], [0.375, 0.12], [0.4, 0.2], [0.45, 0.27], [0.5, 0.3], [0.52, 0.32], [0.52, 0.38], [0.3, 0.38]];
  let walls = 0;
  // pas d'applique derrière le classement ni les écrans
  const hidden = (x, z) => (VIP ? [[0, -20, 5.4], [RL.x, RL.z, 5.6], [22.7, 1, 2.9], [-22.7, 1, 2.9]] : [[0, -20, 4.4], [RL.x, RL.z, 5.6], [22.7, 1, 2.9]]).some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
  function wall(x0, z0, x1, z1, h, y0 = 0) {
    const len = Math.hypot(x1 - x0, z1 - z0), rot = -Math.atan2(z1 - z0, x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // face vue par les joueurs : du côté du milieu de la salle (ou du hall)
    let nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
    if (nx * -cx + nz * ((cz > 16.5 ? 21 : -2) - cz) < 0) { nx = -nx; nz = -nz; }
    const o = V(x0 + nx * 0.2, 0, z0 + nz * 0.2), u = V(x1 - x0, 0, z1 - z0);
    const sf = bake.surface('mur' + walls++, o, u, V(0, h, 0), V(nx, 0, nz));
    const mat = (m) => bake.baked(std(m), sf);
    const put1 = (w, hh, d, m, y) => { const b = box(w, hh, d, m, cx, y, cz); b.rotation.y = rot; return b; };
    put1(VIP ? len : len - 0.03, h - y0, 0.3, mat({ map: photo('l17_enduit.jpg', len / 3, (h - y0) / 3), color: VIP ? '#50659a' : '#6f9480', bumpMap: weave, bumpScale: 0.4, roughness: 0.9 }), y0 + (h - y0) / 2);
    const run = (prof, m) => { const g = add(profile(prof, len), m, cx, 0, cz); g.rotation.y = rot; return g; }, plank = mat(VIP ? wood(1 / 2.4, 1 / 2.4) : ivory(1 / 2.4, 1 / 2.4)), dark = mat(VIP ? wood(1 / 2.4, 1 / 2.4, '#8a8383') : ivory(1 / 2.4, 1 / 2.4, '#fbf3e2'));
    if (y0 === 0) {
      put1(len, 1.25, 0.4, mat(VIP ? wood(len / 2.4, 0.5) : ivory(len / 2.4, 0.5, '#e2d5bb')), 0.72);
      run([[0.2, 1.3], [0.212, 1.305], [0.216, 1.32], [0.23, 1.335], [0.24, 1.345], [0.25, 1.356], [0.252, 1.37], [0.245, 1.382], [0.232, 1.388], [0.15, 1.39]], dark); // cimaise
      run([[0.236, 0], [0.236, 0.145], [0.231, 0.158], [0.216, 0.168], [0.209, 0.182], [0.2, 0.186]], mat({ map: photo('l5_marbre_noir.jpg', 1 / 1.5, 1 / 1.5), roughness: 0.12 })); // plinthe
      put1(len, 0.012, 0.418, M.gold, 1.292);
      solid(cx, cz, len / 2, 0.25, rot);
    }
    // corniche : une doucine entre deux filets, soulignée de laiton
    run([[0.15, -0.52], [0.165, -0.515], [0.17, -0.49], [0.18, -0.47], [0.2, -0.445], [0.2, -0.42], [0.203, -0.36], [0.214, -0.28], [0.235, -0.21], [0.256, -0.17], [0.262, -0.145], [0.268, -0.135], [0.268, -0.075], [0.28, -0.055], [0.285, -0.025], [0.285, 0]].map(([d, y]) => [d, h + y]), plank);
    put1(len, 0.016, 0.424, M.gold, h - 0.432);
    // pilastres tous les 4 m environ, et entre eux un cadre de laiton
    const n = Math.max(1, Math.round(len / 4)), st = len / n, dir = V(x1 - x0, 0, z1 - z0).normalize(), pm = mat(VIP ? wood((h - 1.88) / 2.4, 0.18, '#8d8686', true) : ivory(0.18, (h - 1.88) / 2.4, '#fbf3e2'));
    for (let i = 0; i <= n; i++) {
      const px = x0 + dir.x * st * i, pz = z0 + dir.z * st * i;
      if (y0 === 0) {
        for (const [w, a, b, d] of [[0.42, 1.38, h - 0.5, 0.54], [0.48, 1.38, 1.5, 0.57], [0.45, 1.5, 1.54, 0.555], [0.45, h - 0.6, h - 0.56, 0.555], [0.49, h - 0.56, h - 0.48, 0.57], [0.46, 0.18, 1.3, 0.45]].slice(0, i && i < n ? 6 : 1)) box(w, b - a, d, b - a > 2 ? pm : dark, px, (a + b) / 2, pz).rotation.y = rot;
        if (i && i < n && !hidden(px, pz)) sconces.push([px + nx * 0.3, 3.1, pz + nz * 0.3, Math.atan2(nx, nz)]);
      }
      if (i === n) break;
      const mx = px + dir.x * st / 2, mz = pz + dir.z * st / 2, a = y0 ? y0 + 0.3 : 1.65, b = h - 0.62, w = st - 0.95;
      const cap = Math.atan2(nx, nz), hang = (geo, m, y, d, back) => { const f = add(geo, m, mx + nx * d * (back ? -1 : 1), y, mz + nz * d * (back ? -1 : 1)); f.rotation.y = cap + (back ? Math.PI : 0); };
      for (const back of y0 ? [false, true] : [false]) { // panneau du haut : moulure de bois et filet de laiton
        hang(frameGeo(w, b - a, [[0, 0], [0.004, 0.012], [0.016, 0.022], [0.032, 0.022], [0.044, 0.012], [0.05, 0.01], [0.056, 0]]), dark, (a + b) / 2, 0.15, back);
        hang(frameGeo(w - 0.1, b - a - 0.1, [[0, 0], [0.003, 0.011], [0.01, 0.014], [0.017, 0.011], [0.02, 0]]), M.brass, (a + b) / 2, 0.15, back);
      }
      if (!VIP && !y0 && w > 2 && !hidden(mx, mz)) panels.push({ x: mx + nx * 0.156, z: mz + nz * 0.156, cap, sf });
      if (y0 === 0) { // panneau du bas : table saillante aux bords inclinés, cernée d'un filet
        hang(frameGeo(w, 0.79, [[0, 0], [0.003, 0.009], [0.009, 0.012], [0.015, 0.009], [0.018, 0]]), M.brass, 0.74, 0.2);
        hang(frameGeo(w - 0.07, 0.72, [[0, 0], [0.004, 0.006], [0.075, 0.022], [0.08, 0.026]], true), plank, 0.74, 0.2);
      }
    }
  }
  for (let i = 0; i < OUTLINE.length - 1; i++) wall(...OUTLINE[i], ...OUTLINE[i + 1], HALL_H);
  wall(-6, 16, 6, 16, HALL_H, VIP ? 0 : 5);
  { // une colonne de marbre à chaque angle, sur base et chapiteau de laiton
    const at = OUTLINE.slice(1, -1), o = new THREE.Object3D();
    for (const [geo, mat, y] of [[new THREE.CylinderGeometry(0.34, 0.36, HALL_H, 28), M.marbleW, HALL_H / 2], [turned(BASE), M.brass, 0], [turned(CAPITAL), M.brass, HALL_H - 0.62]]) {
      const im = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, z], i) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; scene.add(im);
    }
    for (const [x, z] of at) round(x, z, 0.45);
  }
  if (!VIP) { wall(-10, 16, -10, 26, LOBBY_H); wall(10, 16, 10, 26, LOBBY_H); wall(-10, 26, 10, 26, LOBBY_H); }
  {
    const o = new THREE.Object3D();
    const shade = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.055, 0.3, 16), basic('#ffd9a0'), sconces.length), cup = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 14, 8, 0, TAU, Math.PI / 2, Math.PI / 2), M.gold, sconces.length);
    const haloTex = canvasTex(128, 256, (g) => { g.scale(1, 2); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); for (let k = 0; k <= 10; k++) gr.addColorStop(k / 10, `rgb(${[190, 128, 70].map((v) => Math.round(v * Math.pow(1 - k / 10, 1.3))).join(',')})`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.setTransform(1, 0, 0, 1, 0, 0); });
    const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 5), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), sconces.length);
    o.scale.set(1, 1, 1);
    sconces.forEach(([x, y, z, ry], i) => {
      o.rotation.y = ry; o.position.set(x + Math.sin(ry) * 0.06, y, z + Math.cos(ry) * 0.06); o.updateMatrix(); shade.setMatrixAt(i, o.matrix);
      o.position.y = y - 0.15; o.updateMatrix(); cup.setMatrixAt(i, o.matrix);
      o.position.set(x - Math.sin(ry) * 0.015, y, z - Math.cos(ry) * 0.015); o.updateMatrix(); halo.setMatrixAt(i, o.matrix);
    });
    halo.userData.glow = halo.userData.live = true;
    bake.loaded.then(() => { halo.visible = !bake.ready; }); // la lumière précalculée éclaire vraiment le mur autour des appliques
    for (const m of VIP ? [shade, cup, halo] : [halo]) { // grande salle : appliques sculptées, posées plus bas
      m.frustumCulled = false; scene.add(m); }
  }

  // ---------- enseignes
  // lettres dorées sur un panneau laqué cerclé de laiton ; { hang } : tringles jusqu'au plafond ; { bare } : lettres seules, au mur
  function sign(text, sub, color, w = 6, h = 1.4, { hang = 0, bare = false } = {}) {
    const t = canvasTex(1024, Math.round(1024 * h / w), (g, Wd, Hd) => {
      g.clearRect(0, 0, Wd, Hd);
      if (!bare) {
        const bg = g.createLinearGradient(0, 0, 0, Hd); bg.addColorStop(0, '#1d1416'); bg.addColorStop(0.5, '#0c0809'); bg.addColorStop(1, '#171012');
        g.fillStyle = bg; g.fillRect(0, 0, Wd, Hd);
        g.strokeStyle = '#a98143'; g.lineWidth = Hd * 0.03; g.strokeRect(Hd * 0.05, Hd * 0.05, Wd - Hd * 0.1, Hd * 0.9);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = Hd * (sub ? 0.5 : 0.62); const font = () => { g.font = `700 ${size}px ${SERIF}`; }; font();
      if ('letterSpacing' in g) g.letterSpacing = Math.round(Hd * 0.05) + 'px';
      while (g.measureText(text).width > Wd * 0.88 && size > 10) { size -= 4; font(); }
      const y = sub ? Hd * 0.4 : Hd * 0.53, gr = g.createLinearGradient(0, y - size / 2, 0, y + size / 2);
      gr.addColorStop(0, '#fff0cf'); gr.addColorStop(0.5, '#e2b872'); gr.addColorStop(1, '#a87436');
      g.shadowColor = 'rgba(255,190,110,.55)'; g.shadowBlur = bare ? 26 : 12; g.fillStyle = gr; g.fillText(text, Wd / 2, y);
      g.shadowBlur = 0;
      if (sub) { if ('letterSpacing' in g) g.letterSpacing = '2px'; g.fillStyle = '#d9c3a0'; g.font = `600 ${Hd * 0.15}px ${SERIF}`; g.fillText(sub, Wd / 2, Hd * 0.79); }
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: bare, depthWrite: !bare }));
    m.userData.glow = bare;
    if (!bare) box(w + 0.06, h + 0.06, 0.08, M.gold, 0, 0, -0.045, m);
    if (hang) for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.012, 0.012, hang, 6), M.gold, sx * w * 0.4, h / 2 + hang / 2, -0.04, m);
    return m;
  }
  const place = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };

  // ---------- modèles (Poly Haven) : chargés en arrière-plan, posés quand ils arrivent
  const gl = gltfLoader(), cache = new Map();
  const model = (url) => {
    if (!cache.has(url)) cache.set(url, new Promise((ok) => gl.load(url, (g) => ok(Object.assign(g.scene, { animations: g.animations })), undefined, (e) => { console.warn('modèle absent', url, e); ok(null); })));
    return cache.get(url);
  };
  // les cartes de rugosité et de métal ont été retirées des fichiers : sans elles, glTF suppose du métal pur, et les meubles
  // sortaient noirs. On rend à chacun sa vraie matière.
  function fixMats(src, url) {
    const brass = /Chandelier|CashRegister/.test(url);
    src.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (!m.isMeshStandardMaterial || m.metalnessMap || m.metalness < 1) continue;
        const glassy = /glass/i.test(m.name), tint = /bottles.*glass_(green|orange|yellow)/.exec(m.name);
        if (tint) m.color.set({ green: '#23452a', orange: '#5e2c10', yellow: '#9a7a34' }[tint[1]]);
        m.metalness = brass && !glassy ? 0.75 : 0; m.roughness = brass ? 0.35 : glassy ? 0.08 : 0.55;
      }
    });
  }
  // version de loin d'un meuble : les sommets d'une même maille de `cell` mètres n'en font plus qu'un, les triangles écrasés
  // disparaissent (mêmes sommets en mémoire, seul l'index change). Une chaise passe de 22 000 à 2 000 triangles environ.
  function farCopy(src, cell) {
    const far = src.clone(true), k = new THREE.Vector3(); far.updateMatrixWorld(true);
    far.traverse((o) => {
      if (!o.isMesh || !o.geometry.index) return;
      const g = o.geometry, p = g.attributes.position, uv = g.attributes.uv, ix = g.index, c = cell / o.getWorldScale(k).x, first = new Map(), map = new Uint32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const key = `${Math.round(p.getX(i) / c)},${Math.round(p.getY(i) / c)},${Math.round(p.getZ(i) / c)}` + (uv ? `,${Math.round(uv.getX(i) * 6)},${Math.round(uv.getY(i) * 6)}` : '');
        if (!first.has(key)) first.set(key, i); map[i] = first.get(key);
      }
      const out = [];
      for (let t = 0; t < ix.count; t += 3) { const a = map[ix.getX(t)], b = map[ix.getX(t + 1)], d = map[ix.getX(t + 2)]; if (a !== b && b !== d && a !== d) out.push(a, b, d); }
      const ng = new THREE.BufferGeometry(); for (const n in g.attributes) ng.setAttribute(n, g.attributes[n]); ng.setIndex(out);
      o.geometry = ng;
    });
    return far;
  }
  const crowd = createCrowd(scene);
  const pending = [], hung = []; // meubles en cours de chargement ; lustres posés (x, y du bas, z)
  function put(url, list, { hang = 0 } = {}) {
    pending.push(model(url).then((src) => {
      if (!src || !alive) return;
      if (!src.userData.fixed) { src.userData.fixed = true; fixMats(src, url); src.userData.far = farCopy(src, 0.035); }
      const bb = new THREE.Box3().setFromObject(src), places = [];
      for (const [x, y, z, ry = 0, s = 1] of list) {
        const o = new THREE.LOD(); if (!grouped) { o.addLevel(src.clone(true), 0); o.addLevel(src.userData.far.clone(true), 6, 0.05); } o.scale.setScalar(s); o.rotation.y = ry;
        o.position.set(x, hang ? hang - bb.max.y * s : y, z);
        if (grouped) { o.updateMatrix(); places.push(o.matrix); if (hang) hung.push([x, hang - (bb.max.y - bb.min.y) * s, z]); continue; }
        if (hang) hung.push([x, hang - (bb.max.y - bb.min.y) * s, z]);
        scene.add(o);
      }
      if (grouped) crowd.add(src, src.userData.far, places, { far: 6 });
    }));
  }
  // mobilier modelé dans Blender (tools/casino-modeles.py) : un seul fichier, une pièce par nom, coordonnées de texture en mètres.
  // Le fichier ne donne que des noms de matières ; l'ombre de contact est dans la couleur des sommets.
  const PIECES = {
    acajou: wood(1 / 2.4, 1 / 2.4), marbre: { map: photo('l5_marbre_noir.jpg', 1 / 1.5, 1 / 1.5), roughness: 0.12 }, feutre: { map: photo('moquette_rase.jpg', 5, 5), color: '#17794a', roughness: 1 },
    cuir: { color: '#2f170e', roughness: 0.72, roughnessMap: own('cuir_lisse.webp', 2.5), normalMap: own('cuir_normale.webp', 2.5), normalScale: new THREE.Vector2(1.2, 1.2) }, laiton: { color: GOLD.color, metalness: 1, roughness: VIP ? 1 : 0.8, roughnessMap: patina }, chrome: { color: '#b9bcc2', metalness: 1, roughness: 0.36 },
    velours: { color: '#1c6148', roughness: 0.7, normalMap: own('cuir_normale.webp', 6), normalScale: new THREE.Vector2(0.35, 0.35) }, ivoire: { color: '#e9dcc2', roughness: 0.4 }, petale: { roughness: 0.75, side: THREE.DoubleSide }, dore: { color: '#c9973f', metalness: 1, roughness: 0.38 }, lueur: { color: '#ffe9c4', emissive: '#ffd9a0', emissiveIntensity: 2.2 }, abat: { color: '#ffe2b8', emissive: '#ffc983', emissiveIntensity: 1.15, roughness: 0.9 },
    cristal: { color: '#eef3f7', roughness: 0.05, metalness: 0.3 }, platre: { color: '#f0e4cc', roughness: 0.85 }, tenture: { color: '#8a1f26', roughness: 0.78, side: THREE.DoubleSide, map: photo('l5_velours.jpg', 1.6, 1.6) }, feuille: { color: '#2f5a2c', roughness: 0.6, side: THREE.DoubleSide },
    noir: { color: '#0d0c0f', roughness: 0.35 }, laque: { metalness: VIP ? 0.35 : 0.1, roughness: VIP ? 0.18 : 0.34 }, jeton: { roughness: 0.45 },
    touche: { color: '#e9dcc0', emissive: '#ffdca0', emissiveIntensity: 0.35, roughness: 0.3 }, lancer: { color: '#a01c24', emissive: '#c03030', emissiveIntensity: 0.4, roughness: 0.25 },
  };
  for (const k in PIECES) PIECES[k] = Object.assign(std({ ...PIECES[k], vertexColors: true }), { name: k });
  let furnished = null; // les pièces sont là : la salle peut se montrer
  // pose une pièce aux places [x, y, z, cap] ; tints : couleur de laque de chacune ; max : pas dessinée au-delà
  function piece(name, list, { tints = null, max, far = 7 } = {}) {
    furnished = model(VIP ? 'models/salle.glb' : 'models/palace.glb'); // la grande salle a ses propres versions, plus ornées
    pending.push(furnished.then((all) => {
      if (!all || !alive) return;
      const get = (n) => { const o = all.getObjectByName(n); if (o) o.traverse((q) => { if (q.isMesh && PIECES[q.material.name]) q.material = PIECES[q.material.name]; }); return o; };
      const near = get(name), light = get(name + '_loin'), o = new THREE.Object3D(); if (!near) return;
      const places = list.map(([x, y, z, ry = 0]) => { o.position.set(x, y, z); o.rotation.y = ry; o.updateMatrix(); return o.matrix.clone(); });
      if (grouped) { crowd.add(near, light, places, { far, max, tints }); return; }
      places.forEach((m, i) => { const c = near.clone(true); m.decompose(c.position, c.quaternion, c.scale); if (tints) c.traverse((q) => { if (q.isMesh && q.material.name === 'laque') { q.material = q.material.clone(); q.material.color.copy(tints[i]); } }); scene.add(c); });
    }));
  }
  if (!VIP) { // ---------- décor modelé dans Blender (tools/casino-modeles.py) : tableaux, appliques, rosaces, tentures
    piece('applique', sconces.map(([x, y, z, ry]) => [x - Math.sin(ry) * 0.025, y - 0.05, z - Math.cos(ry) * 0.025, ry]), { far: 9 });
    // douze toiles du Metropolitan Museum (casino/tex/toiles.webp) : 8 en largeur, 4 en hauteur
    const art = loader.load('tex/toiles.webp'); art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8;
    const free = panels.filter((p) => Math.hypot(p.x - STAGE.x, p.z - STAGE.z) > 5.4), at = { cadre_l: [], cadre_p: [] }, ORDER = [0, 8, 1, 6, 9, 2, 3, 10, 7, 4, 11, 5];
    free.forEach((p, i) => {
      const n = ORDER[i % 12], tall = n > 7, [w, h] = tall ? [1.2, 1.6] : [1.6, 1.2], y = tall ? 3.55 : 3.5, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
      const [u0, v0, du, dv] = tall ? [(n - 8) * 0.1875, 0, 0.1875, 0.4] : [(n % 4) * 0.25, n < 4 ? 0.7 : 0.4, 0.25, 0.3];
      for (let q = 0; q < 4; q++) uv.setXY(q, u0 + uv.getX(q) * du, v0 + uv.getY(q) * dv);
      const m = add(g, bake.baked(std({ map: art, roughness: 0.55, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.16 }), p.sf), p.x + Math.sin(p.cap) * 0.014, y, p.z + Math.cos(p.cap) * 0.014); m.rotation.y = p.cap;
      artLamps.push([p.x + Math.sin(p.cap) * 0.3, y + h / 2 + 0.36, p.z + Math.cos(p.cap) * 0.3]);
      at[tall ? 'cadre_p' : 'cadre_l'].push([p.x, y, p.z, p.cap]);
    });
    for (const n in at) if (at[n].length) piece(n, at[n], { far: 8 });
    piece('rosace', [[PIT.x, 4.62, PIT.z, 0], [BAR.x, 4.42, BAR.z, 0], [rlC[0], 5.62, rlC[1], 0], [WHEEL.x, HALL_H - 0.03, WHEEL.z, 0], [0, 4.85, 0, 0]].slice(0, 4), { far: 9 });
    // l'arche de l'entrée : rideaux noués des deux côtés, festons au-dessus
    piece('feston', [-5, -3, -1, 1, 3, 5].flatMap((x) => [[x, 5.05, 16.16, 0], [x, 5.05, 15.84, Math.PI]]), { far: 12 });
  }
  const MD = 'models/', HOTEL = BR + 'models/hotel/', MALL = BR + 'models/mall/';

  const STOOL = 0.76, SEAT_H = 0.47; // hauteur d'assise du tabouret (modèle) et celle des poses assises
  const spots = [];
  const spot = (o) => { spots.push(o); return o; };

  // =============================================================== hall d'entrée
  if (!VIP) {
  for (const [x, z] of [[-6.6, 16.7], [6.6, 16.7], [-4.5, 19.5], [4.5, 19.5], [-4.5, 23.5], [4.5, 23.5]]) {
    add(new THREE.CylinderGeometry(0.42, 0.42, LOBBY_H, 24), M.marbleW, x, LOBBY_H / 2, z);
    add(turned(BASE, 1.22), M.brass, x, 0, z); add(turned(CAPITAL, 1.22), M.brass, x, LOBBY_H - 0.38, z);
    solid(x, z, 0.5, 0.5);
  }
  // cordons de velours le long du tapis rouge
  const rope = std({ map: photo('l5_velours.jpg', 8, 0.3), color: '#7d3a42', roughness: 0.85 });
  for (const side of [-1, 1]) {
    const xs = side * 1.9, posts = [17.5, 19.5, 21.5, 23.5];
    for (const z of posts) {
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 12), M.gold, xs, 0.5, z);
      add(new THREE.CylinderGeometry(0.18, 0.2, 0.05, 20), M.gold, xs, 0.03, z);
      add(new THREE.SphereGeometry(0.07, 14, 10), M.gold, xs, 1.0, z);
    }
    for (let i = 0; i < posts.length - 1; i++) {
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(xs, 0.92, posts[i]), new THREE.Vector3(xs, 0.7, (posts[i] + posts[i + 1]) / 2), new THREE.Vector3(xs, 0.92, posts[i + 1])]);
      add(new THREE.TubeGeometry(c, 16, 0.03, 8), rope, 0, 0, 0);
    }
  }
  // portes vitrées de l'entrée (la nuit dehors)
  const nightTex = canvasTex(256, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1430'); gr.addColorStop(0.7, '#1c2a52'); gr.addColorStop(1, '#3a2a40');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(255,${180 + (k * 7) % 70},120,${0.3 + (k % 5) * 0.1})`; g.beginPath(); g.arc((k * 53) % w, h * 0.6 + ((k * 37) % 120), 2 + (k % 3), 0, TAU); g.fill(); }
  });
  const glass = std({ map: nightTex, emissive: '#ffffff', emissiveMap: nightTex, emissiveIntensity: 0.6, roughness: 0.03, metalness: 0.4 });
  for (const x of [-4, 0, 4]) {
    box(3.2, 4.2, 0.1, M.gold, x, 2.1, 25.8);
    box(1.45, 3.9, 0.05, glass, x - 0.77, 2.0, 25.72); box(1.45, 3.9, 0.05, glass, x + 0.77, 2.0, 25.72);
    box(0.06, 0.6, 0.12, M.chrome, x - 0.12, 1.1, 25.65); box(0.06, 0.6, 0.12, M.chrome, x + 0.12, 1.1, 25.65);
  }
  place(sign('ENTRÉE', null, '#ffcc55', 2.4, 0.5), 0, 4.75, 25.6, Math.PI);
  // grande enseigne au-dessus de l'arche, côté hall
  place(sign('ARCADIA CASINO', null, '#ffcc55', 9, 0.95, { bare: true }), 0, 5.42, 16.3);
  // caisse (accueil) à l'ouest, salon d'attente à l'est
  box(1.0, 1.1, 4, M.walnut, -8.3, 0.55, 21);
  box(1.2, 0.06, 4.2, M.marbleB, -8.3, 1.13, 21);
  box(1.02, 0.08, 4.02, M.gold, -8.3, 0.95, 21);
  solid(-8.3, 21, 0.65, 2.1);
  place(sign('CAISSE', null, '#33e6ff', 2, 0.45), -9.82, 3.1, 21, Math.PI / 2);
  put(MD + 'CashRegister_01.glb', [[-8.3, 1.16, 20.2, Math.PI / 2]]);
  put(HOTEL + 'sofa_02.glb', [[8.6, 0, 19.6, -Math.PI / 2], [8.6, 0, 22.6, -Math.PI / 2]]);
  solid(8.6, 21.1, 0.6, 2.6);
  piece('bouquet', [[-9.2, 0, 17], [9.2, 0, 17], [-9.2, 0, 25.2], [9.2, 0, 25.2]]);
  put(MD + 'Chandelier_01.glb', [[0, 0, 19.5, 0, 1.4], [0, 0, 23, 0, 1.4]], { hang: LOBBY_H });
  // bustes sur colonnes de marbre noir, devant l'arche
  for (const x of [-8, 8]) { box(0.6, 1.2, 0.6, M.marbleB, x, 0.6, 17.2); solid(x, 17.2, 0.35, 0.35); }
  put(MD + 'marble_bust_01.glb', [[-8, 1.2, 17.2, 0], [8, 1.2, 17.2, 0]]);
  spot({ id: 'entree', kind: 'place', title: 'Entrée', x: 0, z: 24, reach: 0, stand: { x: 0, z: 24.5, yaw: 0 }, ready: true });
  }
  // tabourets : au sous-sol le modèle en bois ; dans la grande salle, une assise ronde capitonnée de velours sur un pied de laiton
  function seats(list) {
    if (VIP) { put(MD + 'bar_chair_round_01.glb', list); return; }
    const lathe = (pts) => new THREE.LatheGeometry(pts.map(([q, y]) => new THREE.Vector2(q, y)), 32), H = STOOL, o = new THREE.Object3D();
    const pad = std({ map: photo('l5_velours.jpg', 2, 1), color: '#8c1f2b', roughness: 0.78 });
    for (const [geo, mat] of [
      [lathe([[0.001, H - 0.004], [0.1, H - 0.008], [0.165, H - 0.018], [0.2, H - 0.04], [0.207, H - 0.066], [0.196, H - 0.09], [0.001, H - 0.09]]), pad],
      [lathe([[0.001, H - 0.088], [0.202, H - 0.088], [0.206, H - 0.1], [0.2, H - 0.112], [0.06, H - 0.125], [0.032, H - 0.17], [0.027, 0.3], [0.034, 0.12], [0.06, 0.06], [0.17, 0.034], [0.215, 0.022], [0.22, 0], [0.001, 0]]), M.gold],
      [new THREE.TorusGeometry(0.155, 0.011, 8, 40).rotateX(Math.PI / 2).translate(0, 0.27, 0), M.gold],
      [new THREE.CylinderGeometry(0.007, 0.007, 0.31, 8).rotateZ(Math.PI / 2).translate(0, 0.27, 0), M.gold],
    ]) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, ry = 0, k = 1], i) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(k); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.frustumCulled = false; scene.add(im);
    }
  }
  // lustres de cristal du palace : trois couronnes de laiton, leurs bougies et des rangs de pampilles ; [x, z, taille, longueur de la tige en plus]
  function lustres(list) {
    const TIERS = [[0.95, -1.5, 16], [0.66, -1.12, 12], [0.36, -0.8, 8]], o = new THREE.Object3D(), many = (geo, mat, at) => { const im = new THREE.InstancedMesh(geo, mat, at.length); at.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; scene.add(im); return im; };
    const cristal = std({ color: '#fff6e6', roughness: 0.04, metalness: 0.55, emissive: '#ffd9a0', emissiveIntensity: 0.5, flatShading: true }), rings = [[], [], []], drops = [], candles = [], flames = [], rods = [];
    const m = (x, y, z, sx, sy = sx, ry = 0) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(sx, sy, sx); o.updateMatrix(); return o.matrix.clone(); };
    for (const [x, z, k, low] of list) {
      const top = HALL_H - low; hung.push([x, top - 1.95 * k, z, 1 + 2 * k]); rods.push(m(x, top - 0.9 * k, z, k)); if (low) rods.push(m(x, HALL_H - low / 2, z, k * 0.5, low / 1.8));
      TIERS.forEach(([r, y, n], t) => {
        rings[t].push(m(x, top + y * k, z, k));
        for (let i = 0; i < n; i++) { const a = i * TAU / n + t * 0.2, cx = x + Math.cos(a) * r * k, cz = z + Math.sin(a) * r * k; candles.push(m(cx, top + (y + 0.075) * k, cz, k)); flames.push(m(cx, top + (y + 0.185) * k, cz, k)); }
        for (let i = 0; i < n * 3; i++) for (let j = 0; j < 3; j++) { const a = (i + j * 0.5) * TAU / (n * 3), q = r * (1 - j * 0.09); drops.push(m(x + Math.cos(a) * q * k, top + (y - 0.06 - j * 0.085) * k, z + Math.sin(a) * q * k, k * (1 - j * 0.12), k * (1.7 - j * 0.1), a)); }
        for (let i = 0; i < 18; i++) for (let j = 1; j < 7; j++) if (t < 2) { const [r2, y2] = TIERS[t + 1], f = j / 7, a = i * TAU / 18, q = r + (r2 - r) * f; drops.push(m(x + Math.cos(a) * q * k, top + (y + (y2 - y) * f - Math.sin(f * Math.PI) * 0.1) * k, z + Math.sin(a) * q * k, k * 0.62, k * 0.62, a)); } // guirlandes d'une couronne à l'autre
      });
      drops.push(m(x, top - 1.86 * k, z, k * 3.4, k * 3.6));
    }
    many(new THREE.OctahedronGeometry(0.034), cristal, drops);
    TIERS.forEach(([r], t) => many(new THREE.TorusGeometry(r, 0.018, 8, 56).rotateX(Math.PI / 2), M.gold, rings[t]));
    many(new THREE.CylinderGeometry(0.02, 0.05, 1.8, 12), M.gold, rods);
    many(new THREE.CylinderGeometry(0.012, 0.016, 0.13, 10), std({ color: '#fff3dc', roughness: 0.6 }), candles);
    many(new THREE.SphereGeometry(0.02, 8, 8).scale(1, 1.9, 1), basic('#ffe2ac'), flames);
  }
  // =============================================================== la grande roue (centre)
  const wheelG = new THREE.Group(); wheelG.position.set(WHEEL.x, 0, WHEEL.z); wheelG.rotation.y = WHEEL.ry; const wlAt = local(WHEEL.x, WHEEL.z, WHEEL.ry); scene.add(wheelG);
  add(new THREE.CylinderGeometry(WHEEL.base, WHEEL.base + 0.2, 0.22, 64), M.marbleB, 0, 0.11, 0, wheelG);
  add(new THREE.TorusGeometry(WHEEL.base + 0.1, 0.05, 8, 96), M.gold, 0, 0.23, 0, wheelG).rotation.x = Math.PI / 2;
  box(1.8, 0.9, 1.2, M.gold, 0, 0.67, 0, wheelG);
  box(0.5, 1.6, 0.6, M.gold, 0, 1.8, 0, wheelG);
  const wheelFace = canvasTex(1024, 1024, (g, Wd) => {
    const c = Wd / 2, r = Wd / 2 - 4;
    SLICES.forEach((amt, i) => {
      const a0 = -Math.PI / 2 + i * STEP, a1 = a0 + STEP;
      g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a0, a1); g.closePath();
      g.fillStyle = SLICE_COLOR[amt]; g.fill();
      g.strokeStyle = '#f7d77a'; g.lineWidth = 6; g.stroke();
      g.save(); g.translate(c, c); g.rotate(a0 + STEP / 2);
      g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillStyle = amt === 2000 ? '#3a1a00' : '#fff'; g.font = `700 ${VIP ? 46 : amt >= 1000 ? 52 : 60}px ${SERIF}`;
      g.fillText(`${amt * (VIP ? WHEEL_K : 1) / 100} €`, r - 30, 0);
      g.restore();
    });
    g.fillStyle = '#1a0b12'; g.beginPath(); g.arc(c, c, r * 0.3, 0, TAU); g.fill();
    g.strokeStyle = '#f7d77a'; g.lineWidth = 12; g.beginPath(); g.arc(c, c, r * 0.3, 0, TAU); g.stroke();
    g.fillStyle = '#ffd34d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 54px ' + SERIF; g.fillText('ARCADIA', c, c - 8);
    g.font = '800 34px Nunito, sans-serif'; g.fillStyle = '#f7ead2'; g.fillText('toutes les 3 h', c, c + 46);
  });
  const spinner = new THREE.Group(); spinner.position.set(0, WHEEL.y, 0.45); wheelG.add(spinner); spinner.userData.live = true;
  add(new THREE.CylinderGeometry(WHEEL.r + 0.12, WHEEL.r + 0.12, 0.3, 72), M.walnut, 0, 0, 0, spinner).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(WHEEL.r, 96), std({ map: wheelFace, roughness: 0.7, emissive: '#ffffff', emissiveMap: wheelFace, emissiveIntensity: 0.12 }), 0, 0, 0.16, spinner);
  for (let i = 0; i < SLICES.length; i++) { // tétons dorés entre les cases
    const a = Math.PI / 2 - i * STEP;
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), M.gold, Math.cos(a) * (WHEEL.r - 0.08), Math.sin(a) * (WHEEL.r - 0.08), 0.24, spinner).rotation.x = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 24), M.gold, 0, 0, 0.26, spinner).rotation.x = Math.PI / 2;
  // le dos de la roue : un disque laqué au nom du casino
  const backTex = canvasTex(512, 512, (g, w) => {
    const c = w / 2; g.fillStyle = '#1c0b0e'; g.fillRect(0, 0, w, w); g.strokeStyle = '#a98143';
    for (const [r, lw] of [[246, 8], [214, 3], [92, 3]]) { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); }
    for (let k = 0; k < 24; k++) { const a = k * TAU / 24; g.beginPath(); g.moveTo(c + Math.cos(a) * 92, c + Math.sin(a) * 92); g.lineTo(c + Math.cos(a) * 214, c + Math.sin(a) * 214); g.stroke(); }
    g.fillStyle = '#e2b872'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 34px ${SERIF}`; g.fillText('ARCADIA', c, c);
  });
  add(new THREE.CircleGeometry(WHEEL.r + 0.05, 72), std({ map: backTex, roughness: 0.5 }), 0, WHEEL.y, 0.27, wheelG).rotation.y = Math.PI;
  // couronne d'ampoules (fixe) et pointeur
  const bulbOn = basic('#fff3c4'), bulbOff = std({ color: '#7a5a20', roughness: 0.4 });
  const bulbs = [bulbOff, bulbOn].map((mat, odd) => { // une ampoule sur deux, allumées tour à tour
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), mat, 18), m = new THREE.Matrix4();
    for (let k = 0; k < 18; k++) { const a = ((k * 2 + odd) / 36) * TAU; im.setMatrixAt(k, m.makeTranslation(Math.cos(a) * (WHEEL.r + 0.32), WHEEL.y + Math.sin(a) * (WHEEL.r + 0.32), 0.5)); }
    wheelG.add(im); return im;
  });
  add(new THREE.TorusGeometry(WHEEL.r + 0.32, 0.09, 10, 96), M.gold, 0, WHEEL.y, 0.42, wheelG);
  // pointeur : un triangle rouge cerclé d'or, pointe vers le bas, posé devant la roue
  const tri = (w, h) => new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, h), new THREE.Vector2(w / 2, h), new THREE.Vector2(0, 0)]));
  add(tri(0.56, 0.62), M.gold, 0, WHEEL.y + WHEEL.r - 0.2, 0.7, wheelG);
  add(tri(0.42, 0.5), std({ color: '#e8173a', metalness: 0.3, roughness: 0.3 }), 0, WHEEL.y + WHEEL.r - 0.13, 0.71, wheelG);
  add(new THREE.SphereGeometry(0.1, 14, 10), M.gold, 0, WHEEL.y + WHEEL.r + 0.4, 0.66, wheelG);
  place(sign('GRANDE ROUE', null, '#ffcc55', 3.4, 0.55, { hang: 0.4 }), ...((p) => [p[0], HALL_H - 0.72, p[1], WHEEL.ry])(wlAt(0, 0.5)));
  place(sign('GRATUITE', VIP ? 'toutes les 3 h · de 30 € à 200 €' : 'toutes les 3 h · de 3 € à 20 €', '#ffcc55', 1.7, 0.6), ...((p) => [p[0], 0.75, p[1], WHEEL.ry])(wlAt(0, 0.62)));
  if (VIP) round(WHEEL.x, WHEEL.z, WHEEL.base + 0.1); else solid(WHEEL.x, WHEEL.z, 1.3, 0.8);
  spot({ id: 'wheel', kind: 'wheel', title: 'Grande roue', x: WHEEL.x, z: WHEEL.z, reach: 6.5, stand: { x: wlAt(0, WHEEL.away)[0], z: wlAt(0, WHEEL.away)[1], yaw: WHEEL.ry }, ready: true });
  if (VIP) put(MD + 'Chandelier_02.glb', [[0, 0, 11, 0, 1.3]], { hang: HALL_H }); else lustres([[-3.5, 3.4, 0.8, 0.45], [3.5, 3.4, 0.8, 0.45], [0, 12.6, 1.5, 0]]);

  const W = { angle: 0, from: 0, to: 0, t: 0, dur: 0, done: null, lastSlice: 0, blink: 0, ph: -1 };
  function spinWheelTo(index, done, dur = 6.5) {
    // la case i a son centre à (i + ½) × pas, dans le sens des aiguilles d'une montre depuis le haut ;
    // tourner la roue de +φ (sens inverse) l'amène sous le pointeur quand φ = (i + ½) × pas (modulo un tour)
    const target = (index + 0.5) * STEP;
    let to = W.angle - (W.angle % TAU) + target;
    while (to - W.angle < TAU * 4) to += TAU;
    Object.assign(W, { from: W.angle, to, t: 0, dur, done });
  }

  // =============================================================== machines à sous (nord-ouest)
  const screens = new Map();
  const machineMats = ['#2a0a10', '#0b1526', '#0a1f16', '#1a0f22', '#24140a', '#141417'].map((c) => std({ color: c, metalness: 0.35, roughness: 0.18 })) // laques sombres;
  const marquee = canvasTex(512, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a0b14'); gr.addColorStop(1, '#100408');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffcc55'; g.shadowBlur = 18;
    g.fillStyle = '#ffd34d'; g.font = '700 66px ' + SERIF; g.fillText('FRUIT ROYAL', w / 2, h / 2 + 4);
  });
  const marqueeMat = new THREE.MeshBasicMaterial({ map: marquee, toneMapped: false });
  const glassMat = std({ color: '#ffffff', transparent: true, opacity: 0.05, roughness: 0.4, metalness: 1 }); glassMat.userData.merge = true;
  // ---- symboles de la grande borne Huff N' More Puff, rendus une fois en vraie 3D (vernis, chrome, reflets de la salle)
  // dans une petite scène à part, puis copiés en images pour l'écran de la borne (view/mine-screen.js : setSymbolArt).
  const SYM_PX = 256;
  let fruitMode = false;
  // les symboles Fruit Royal : fruits vernis, cloche et étoile d'or, 7 d'émail rouge cerclé d'or, plaque BAR laquée
  function fruitObject(key) {
    const o = new THREE.Group(), v2 = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
    const phys = (p) => new THREE.MeshPhysicalMaterial(p), mesh = (geo, mat, x = 0, y = 0, z = 0) => add(geo, mat, x, y, z, o);
    const gold = phys({ color: '#ffc85e', metalness: 0.85, roughness: 0.24, emissive: '#6b3f08', emissiveIntensity: 0.35 });
    const leaf = (x, y, z, rz, len) => { // feuille cambrée, pliée sur sa nervure
      const g = new THREE.PlaneGeometry(1, 1, 8, 16), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i) + 0.5, w = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9) * 0.24; p.setXYZ(i, u * w * len, t * len, Math.abs(u) * w * 0.5 * len - t * t * 0.25 * len); }
      g.computeVertexNormals(); const m = mesh(g, phys({ color: '#2f6b22', roughness: 0.42, clearcoat: 0.4, side: THREE.DoubleSide }), x, y, z); m.rotation.z = rz; m.rotation.x = 0.25;
    };
    const stem = (pts, r = 0.028) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 8), std({ color: '#5d6b2a', roughness: 0.6 }));
    if (key === 'cherry') {
      const skin = phys({ color: '#8f0a18', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
      const c = new THREE.SphereGeometry(0.42, 48, 32), p = c.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z); if (y > 0) p.setY(i, y - 0.13 * Math.exp(-d * d * 40)); } // creux de la queue
      c.computeVertexNormals();
      mesh(c, skin, -0.4, -0.42, 0.05); mesh(c, skin, 0.42, -0.5, -0.05).rotation.z = -0.15;
      stem([[-0.4, -0.12, 0.05], [-0.3, 0.3, 0.05], [0.1, 0.75, 0]]); stem([[0.42, -0.2, -0.05], [0.4, 0.3, 0], [0.1, 0.75, 0]]);
      leaf(0.1, 0.74, 0.02, -1.25, 0.75); leaf(0.08, 0.74, 0.0, 1.5, 0.5);
    } else if (key === 'lemon') {
      const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = Math.PI * t; pts.push([Math.max(0.001, Math.sin(a) ** 0.85 * 0.46), -Math.cos(a) * 0.62 - 0.14 * Math.exp(-((t / 0.07) ** 2)) + 0.16 * Math.exp(-(((1 - t) / 0.07) ** 2))]); }
      const pores = canvasTex(256, 256, (g) => { g.fillStyle = '#999'; g.fillRect(0, 0, 256, 256); for (let k = 0; k < 900; k++) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc((k * 7919) % 256, (k * 104729 / 7) % 256, 1.4 + k % 2, 0, TAU); g.fill(); } });
      const m = mesh(new THREE.LatheGeometry(v2(pts), 64), phys({ color: '#f0b90c', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, bumpMap: pores, bumpScale: 1.5 }));
      m.rotation.z = -0.95; m.rotation.x = 0.2; leaf(0.55, 0.36, 0, 0.35, 0.55);
    } else if (key === 'bell') {
      const pr = [[0.001, 0.62], [0.12, 0.61], [0.24, 0.52], [0.31, 0.34], [0.35, 0.08], [0.42, -0.2], [0.55, -0.42], [0.64, -0.5], [0.64, -0.56], [0.58, -0.57], [0.5, -0.5]];
      mesh(new THREE.LatheGeometry(new THREE.SplineCurve(v2(pr)).getPoints(70), 64), gold);
      mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 48), gold, 0, 0.06).rotation.x = Math.PI / 2; mesh(new THREE.TorusGeometry(0.1, 0.035, 10, 28), gold, 0, 0.7);
      mesh(new THREE.SphereGeometry(0.13, 24, 16), phys({ color: '#8a5a1c', metalness: 1, roughness: 0.25 }), 0, -0.6);
      o.rotation.set(0.18, 0, 0.12);
    } else if (key === 'bar') {
      const face = canvasTex(512, 224, (g, w, h) => {
        g.clearRect(0, 0, w, h); const gr = g.createLinearGradient(0, 40, 0, 190); gr.addColorStop(0, '#fff3c8'); gr.addColorStop(0.5, '#e0a94a'); gr.addColorStop(1, '#8a5518');
        g.fillStyle = gr; g.font = `900 190px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAR', w / 2, h / 2 + 10, w * 0.88);
      });
      mesh(rbox(1.5, 0.74, 0.2, 0.08), gold); mesh(rbox(1.36, 0.6, 0.2, 0.06), phys({ color: '#0b0a0d', roughness: 0.15, clearcoat: 1 }), 0, 0, 0.03);
      mesh(new THREE.PlaneGeometry(1.24, 0.54), std({ map: face, transparent: true, roughness: 0.4, emissive: '#ffb84a', emissiveMap: face, emissiveIntensity: 0.3 }), 0, 0, 0.135);
      o.rotation.set(-0.12, 0.16, 0);
    } else {
      const sh = (l) => new THREE.Shape(v2(l)), ext = (shape, d, b) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 20 });
      if (key === 'seven') {
        const seven = new THREE.Shape(); seven.moveTo(-0.46, 0.66); seven.lineTo(0.48, 0.66); seven.lineTo(0.48, 0.42); seven.quadraticCurveTo(0.12, 0, 0.06, -0.66); seven.lineTo(-0.26, -0.66); seven.quadraticCurveTo(-0.2, -0.05, 0.14, 0.36); seven.lineTo(-0.28, 0.36); seven.lineTo(-0.3, 0.22); seven.lineTo(-0.46, 0.22);
        mesh(ext(seven, 0.14, 0.075), gold, 0, 0, -0.1); mesh(ext(seven, 0.16, 0.015), phys({ color: '#a80a18', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }), 0, 0, 0.03);
        o.rotation.set(-0.05, 0.24, 0);
      } else { // étoile à facettes : chaque branche a deux pans
        const pos = [], R1 = 0.72, R2 = 0.31, zc = 0.26;
        for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, b = a + Math.PI / 5, ra = k % 2 ? R2 : R1, rb = k % 2 ? R1 : R2; for (const z of [1, -1]) { const A = [Math.cos(a) * ra, Math.sin(a) * ra, 0], B = [Math.cos(b) * rb, Math.sin(b) * rb, 0], C = [0, 0, z * zc]; pos.push(...C, ...(z > 0 ? [...A, ...B] : [...B, ...A])); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); mesh(g, gold);
        mesh(new THREE.OctahedronGeometry(0.17, 1), phys({ color: '#8a0716', roughness: 0.05, clearcoat: 1 }), 0, 0, 0.2);
        mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 32), gold, 0, 0, 0.22);
        o.rotation.set(-0.12, 0.25, 0.08);
      }
    }
    return o;
  }
  function symbolObject(key) {
    if (SYMBOLS[key] && fruitMode) return fruitObject(key); // « wild » existe dans les deux jeux
    const o = new THREE.Group();
    const gold = new THREE.MeshPhysicalMaterial({ color: '#f2b53a', metalness: 1, roughness: 0.22, clearcoat: 0.4 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.16 });
    const pigBase = () => {
      const skin = new THREE.MeshPhysicalMaterial({ color: '#ffa8c4', roughness: 0.45, clearcoat: 0.25 });
      const snoutMat = new THREE.MeshPhysicalMaterial({ color: '#ff709a', roughness: 0.4 });
      const dark = new THREE.MeshStandardMaterial({ color: '#1e100c', roughness: 0.3 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 36, 24), skin); head.position.y = 0.08; o.add(head);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.16, 28), snoutMat);
      snout.rotation.x = Math.PI / 2; snout.scale.set(1.25, 1, 0.9); snout.position.set(0, -0.02, 0.43); o.add(snout);
      for (const sx of [-0.09, 0.09]) {
        const nos = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 14), dark);
        nos.rotation.x = Math.PI / 2; nos.position.set(sx, -0.02, 0.51); o.add(nos);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), dark);
        eye.position.set(sx * 2.1, 0.16, 0.41); o.add(eye);
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 16), skin);
        ear.position.set(sx * 3.5, 0.46, 0.04); ear.rotation.z = -sx * 0.55; o.add(ear);
      }
    };
    if (key === 'pepite') { // casque de chantier jaune avec médaillon rouge & or du cochon devant
      const yellow = new THREE.MeshPhysicalMaterial({ color: '#ffd018', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
      o.add(new THREE.Mesh(new THREE.SphereGeometry(0.56, 40, 20, 0, TAU, 0, Math.PI / 2), yellow));
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.06, 40), yellow);
      brim.position.set(0, 0.02, 0.08); brim.scale.set(0.95, 1, 1.15); o.add(brim);
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 10, 32, Math.PI), yellow);
      ridge.rotation.y = Math.PI / 2; ridge.position.y = 0.2; o.add(ridge);
      // écusson rond du cochon sur le devant du casque
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#991b1b'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill();
      g.strokeStyle = '#ffd34d'; g.lineWidth = 10; g.stroke();
      g.fillStyle = '#ffa8c4'; g.beginPath(); g.arc(64, 68, 34, 0, TAU); g.fill();
      g.fillStyle = '#ff6b9a'; g.beginPath(); g.ellipse(64, 76, 16, 11, 0, 0, TAU); g.fill();
      g.fillStyle = '#2a120a'; g.beginPath(); g.arc(52, 58, 5, 0, TAU); g.arc(76, 58, 5, 0, TAU); g.fill();
      const badge = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
      badge.position.set(0, 0.25, 0.52); badge.rotation.x = -0.35; o.add(badge);
      o.rotation.set(0.3, -0.32, 0); o.position.y = -0.15;
    } else if (key === 'mineur') { // cochon en salopette bleue, chemise rouge et casquette bleue
      pigBase();
      const blue = new THREE.MeshPhysicalMaterial({ color: '#1d4ed8', roughness: 0.35, clearcoat: 0.9 });
      const red = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16, 0, TAU, 0, Math.PI / 2), blue); dome.position.y = 0.28; o.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.05, 32), blue); brim.position.set(0, 0.28, 0.14); brim.scale.set(1, 1, 1.2); o.add(brim);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.42, 24), blue); body.position.y = -0.45; o.add(body);
      const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.2, 0.42), red); shirt.position.y = -0.3; o.add(shirt);
      o.rotation.set(0.1, -0.25, 0);
    } else if (key === 'chariot') { // cochon notable en costume violet/bleu et cravate rouge (photo 4)
      pigBase();
      const suit = new THREE.MeshStandardMaterial({ color: '#4338ca', roughness: 0.5 });
      const white = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
      const tieMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 });
      const hair = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.7 });
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), hair); tuft.scale.set(1.4, 0.6, 1); tuft.position.set(0, 0.53, 0.12); o.add(tuft);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.44, 24), suit); body.position.y = -0.44; o.add(body);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.36), white); collar.position.set(0, -0.35, 0.15); o.add(collar);
      const tie = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 4), tieMat); tie.position.set(0, -0.42, 0.34); tie.rotation.z = Math.PI; o.add(tie);
      o.rotation.set(0.1, 0.2, 0);
    } else if (key === 'lanterne') { // caisse en bois ouverte remplie d'outils (photo 4)
      const wood = new THREE.MeshStandardMaterial({ color: '#c4813d', roughness: 0.75 });
      const darkWood = new THREE.MeshStandardMaterial({ color: '#78441a', roughness: 0.85 });
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.66), wood); crate.position.y = -0.18; o.add(crate);
      for (const sy of [-0.34, -0.18, -0.02]) { const slat = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 0.7), darkWood); slat.position.y = sy; o.add(slat); }
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.15, 12), darkWood); handle.rotation.z = Math.PI / 2; handle.position.y = 0.48; o.add(handle);
      for (const sx of [-0.52, 0.52]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.12), wood); post.position.set(sx, 0.25, 0); o.add(post); }
      // scie et marteau qui dépassent
      const saw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.03), chrome); saw.position.set(-0.2, 0.25, -0.05); saw.rotation.z = 0.22; o.add(saw);
      const ham = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.12), chrome); ham.position.set(0.22, 0.34, 0.1); ham.rotation.z = -0.35; o.add(ham);
      o.rotation.set(0.25, -0.35, 0);
    } else if (key === 'dynamite') { // mètre ruban carré arrondi orange/jaune (photos 1 & 5)
      const orange = new THREE.MeshPhysicalMaterial({ color: '#f97316', roughness: 0.28, clearcoat: 0.8 });
      const rubber = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.8 });
      const yellow = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.38, 28), orange);
      body.rotation.x = Math.PI / 2; body.scale.set(1.05, 1, 1); o.add(body);
      const side = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 24), rubber); side.rotation.x = Math.PI / 2; o.add(side);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.38), orange); base.position.y = -0.28; o.add(base);
      const tape = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.22), yellow); tape.position.set(0.55, -0.36, 0); o.add(tape);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.24), chrome); tip.position.set(0.83, -0.38, 0); o.add(tip);
      o.rotation.set(0.2, -0.4, 0);
    } else if (key === 'wild') { // Grand Méchant Loup 3D + plaque WILD
      const fur = new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.7 });
      const muzzleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
      const dark = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.3 });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 24), fur); head.scale.set(1.05, 0.95, 1); head.position.y = 0.15; o.add(head);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 20), muzzleMat); snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.06, 0.45); o.add(snout);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), dark); nose.position.set(0, 0.08, 0.72); o.add(nose);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.46, 16), fur); ear.position.set(sx * 0.32, 0.62, 0); ear.rotation.z = -sx * 0.25; o.add(ear);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), eyeMat); eye.position.set(sx * 0.2, 0.24, 0.44); o.add(eye);
      }
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.font = '700 72px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WILD', 128, 70);
      const t = new THREE.CanvasTexture(c);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.22), gold); bar.position.set(0, -0.4, 0.28); o.add(bar);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.32), new THREE.MeshPhysicalMaterial({ color: '#f2b53a', metalness: 1, roughness: 0.18, bumpMap: t, bumpScale: -6 }));
      top.position.set(0, -0.4, 0.395); o.add(top);
      o.rotation.set(0.15, -0.25, 0);
    } else if (key === 'roue') { // scie circulaire jaune & noire avec lame chromée (photo 1)
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.05, 48), chrome); blade.rotation.x = Math.PI / 2; o.add(blade);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), chrome);
        tooth.position.set(Math.cos(a) * 0.64, Math.sin(a) * 0.64, 0); tooth.rotation.z = a - Math.PI / 2 - 0.35; o.add(tooth);
      }
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.18, 12, 24, Math.PI * 1.1), new THREE.MeshPhysicalMaterial({ color: '#facc15', roughness: 0.25, clearcoat: 0.8 }));
      guard.rotation.z = 0.3; guard.position.z = 0.04; o.add(guard);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 }));
      grip.position.set(-0.25, 0.48, 0.06); grip.rotation.z = 0.4; o.add(grip);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 24), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 }));
      hub.rotation.x = Math.PI / 2; o.add(hub);
      o.rotation.set(-0.1, 0.28, 0);
    }
    return o;
  }
  // rend chaque symbole dans une cible hors écran et le recopie dans un canvas (fond transparent)
  function renderSymbols(keys) {
    const rt = new THREE.WebGLRenderTarget(SYM_PX, SYM_PX, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.environment = scene.environment; sc.environmentIntensity = fruitMode ? 1.1 : 1.8;
    const key = new THREE.DirectionalLight('#fff2dc', fruitMode ? 2.4 : 4.2); key.position.set(-2, 3, 3); sc.add(key);
    sc.add(new THREE.AmbientLight('#ffffff', fruitMode ? 0.35 : 0.8));
    const rim = new THREE.DirectionalLight('#ffb070', 2.2); rim.position.set(2.5, 1, -2); sc.add(rim);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 20); cam.position.set(0, 0, 4.2); cam.lookAt(0, 0, 0);
    const buf = new Uint8Array(SYM_PX * SYM_PX * 4), out = {};
    const prevColor = renderer.getClearColor(new THREE.Color()), prevAlpha = renderer.getClearAlpha();
    for (const k of keys) {
      const obj = symbolObject(k); if (!obj.children.length) continue;
      const bb = new THREE.Box3().setFromObject(obj), size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
      const holder = new THREE.Group(); holder.add(obj); obj.position.sub(mid); holder.scale.setScalar(2.15 / Math.max(size.x, size.y, size.z * 0.8)); sc.add(holder);
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, SYM_PX, SYM_PX, buf);
      const c = document.createElement('canvas'); c.width = c.height = SYM_PX;
      const g = c.getContext('2d'), img = g.createImageData(SYM_PX, SYM_PX);
      for (let y = 0; y < SYM_PX; y++) img.data.set(buf.subarray((SYM_PX - 1 - y) * SYM_PX * 4, (SYM_PX - y) * SYM_PX * 4), y * SYM_PX * 4); // la cible est à l'envers
      if (fruitMode) { // la cible est en lumière linéaire, bords déjà mêlés au noir : on revient aux couleurs d'écran
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a) for (let j = 0; j < 3; j++) d[i + j] = 255 * Math.pow(Math.min(1, d[i + j] / a), 1 / 2.2); }
      }
      g.putImageData(img, 0, 0);
      out[k] = c;
      sc.remove(holder);
      holder.traverse((o2) => { if (o2.geometry) o2.geometry.dispose(); });
    }
    renderer.setRenderTarget(null); renderer.setClearColor(prevColor, prevAlpha);
    rt.dispose();
    return out;
  }
  function makeFruitArt() {
    if (!alive) return;
    fruitMode = true; const art = renderSymbols(Object.keys(SYMBOLS)); fruitMode = false;
    for (const k in art) { // une ombre portée douce sous chaque symbole, une fois pour toutes
      const c = document.createElement('canvas'); c.width = c.height = SYM_PX;
      const g = c.getContext('2d'); g.shadowColor = 'rgba(40,16,4,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 7; g.drawImage(art[k], 8, 6, SYM_PX - 16, SYM_PX - 16);
      fruitArt[k] = c; delete fruitUrl[k];
    }
    for (const m of screens.values()) if (!m.mine && !m.anim) paintScreen(m);
  }
  async function makeSymbolArt() {
    if (!alive) return;
    makeFruitArt();
    const font = document.fonts && document.fonts.ready ? document.fonts.load('900 40px "Bodoni Moda"').then(makeFruitArt, () => {}) : null; // la plaque BAR attend sa police
    setSymbolArt(renderSymbols(['pepite', 'mineur', 'chariot', 'lanterne', 'dynamite', 'wild', 'roue']));
    await font;
  }

  // ---- les grandes bornes « Huff N' More Puff », comme les grandes machines de casino d'aujourd'hui :
  // une carrosserie sculptée d'une seule pièce (profil extrudé, arêtes arrondies : socle, pupitre qui avance,
  // colonne d'écran légèrement penchée, chapeau arrondi), un écran vertical concave, des LED qui courent le long
  // du profil, un fronton à ampoules, des boutons éclairés, un monnayeur, un halo de lumière au sol.
  // Les gros gains font jaillir des pièces en 3D et mettent les LED en fête (effets vus par tout le salon).
  const MINE_SEATS = [12, 13, 14]; // la rangée la plus proche de l'allée
  const SCR_W = 0.8, SCR_H = 1.36, SCR_Y = 1.74, BEND = 0.08;
  const bent = (w, h, bend) => {
    const geo = new THREE.PlaneGeometry(w, h, 1, 24), pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) { const t = pos.getY(k) / (h / 2); pos.setZ(k, bend * t * t); }
    geo.computeVertexNormals();
    return geo;
  };
  // profil de la carrosserie (u : vers le joueur, v : hauteur), extrudé sur la largeur de la borne
  const BODY_W = 0.92;
  const bodyGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.36, 0); s.lineTo(0.3, 0); s.lineTo(0.34, 0.08); s.lineTo(0.36, 0.76);
    s.quadraticCurveTo(0.47, 0.82, 0.45, 0.9); s.lineTo(0.17, 1.02);
    s.lineTo(0.1, 1.04); s.quadraticCurveTo(0.02, 1.8, 0.02, 2.4); // colonne d'écran creusée : l'écran se pose devant
    s.quadraticCurveTo(-0.02, 2.5, -0.18, 2.5); s.quadraticCurveTo(-0.36, 2.48, -0.36, 2.3); s.lineTo(-0.36, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: BODY_W - 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 16 });
    geo.translate(0, 0, -(BODY_W - 0.04) / 2);
    geo.rotateY(-Math.PI / 2); // u → +z (vers le joueur), épaisseur → x
    return geo;
  })();
  // bord avant du profil, suivi par les LED (côtés gauche et droit)
  const ledPath = (x) => new THREE.CatmullRomCurve3([[0.31, 0.04], [0.37, 0.7], [0.46, 0.86], [0.18, 1.0], [0.11, 1.12], [0.08, 1.8], [0.03, 2.38], [-0.06, 2.49]].map(([u, v]) => new THREE.Vector3(x, v, u)));
  // texture des LED : des taches de lumière espacées, qu'on fait défiler pour les faire courir
  const chase = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 4;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(255,255,255,.15)'); gr.addColorStop(0.35, '#ffffff'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.65, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,.15)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 4);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(10, 1); return t;
  })();
  const mineBody = std({ color: '#111216', metalness: 0.78, roughness: 0.24 });
  const mineTrim = std({ color: '#d8dee9', metalness: 1, roughness: 0.18 });
  const deckTex = canvasTex(512, 160, (g, w) => {
    g.fillStyle = '#0c1c0f'; g.fillRect(0, 0, w, 160);
    g.fillStyle = '#4ade80'; g.font = '800 24px Nunito, sans-serif'; g.textAlign = 'center'; g.fillText('CHOISIS TA MISE', w / 2, 36);
    ['0,20', '0,50', '1', '2', '5'].forEach((t, k) => {
      const x = 52 + k * 102; g.fillStyle = '#14381b'; g.beginPath(); g.arc(x, 100, 36, 0, TAU); g.fill();
      g.strokeStyle = '#4ade80'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff'; g.font = '900 22px Nunito, sans-serif'; g.fillText(t + ' €', x, 108);
    });
  });
  const panelTex = canvasTex(512, 384, (g, w, h) => { // façade du socle noir laqué, grille et plaque
    g.fillStyle = '#0e0f14'; g.fillRect(0, 0, w, h);
    for (const cx of [110, 402]) { g.fillStyle = '#050608'; g.beginPath(); g.arc(cx, 150, 70, 0, TAU); g.fill(); g.fillStyle = '#252834'; for (let y = -60; y <= 60; y += 12) for (let x = -60; x <= 60; x += 12) if (x * x + y * y < 3400) { g.beginPath(); g.arc(cx + x, 150 + y, 3, 0, TAU); g.fill(); } }
    g.fillStyle = '#d8dee9'; g.fillRect(150, 300, 212, 46); g.fillStyle = '#0e0f14'; g.font = '700 28px ' + SERIF; g.textAlign = 'center'; g.fillText('ARCADIA', w / 2, 334);
  });
  const topTex = canvasTex(512, 160, (g, w, h) => { // fronton ciel bleu et nuages avec le vrai logo HUFF N' MORE PUFF
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1874dc'); gr.addColorStop(0.7, '#76ccff'); gr.addColorStop(1, '#d8f4ff');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.92)';
    for (const [cx, cy, r] of [[40, 128, 42], [95, 134, 46], [420, 130, 45], [472, 124, 40], [180, 32, 24], [340, 28, 22]]) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // HUFF (jaune bloc) + N'
    g.font = '400 54px Bungee, Impact, sans-serif'; g.lineWidth = 10; g.strokeStyle = '#180c04'; g.strokeText('HUFF', 165, 50);
    const yg = g.createLinearGradient(0, 20, 0, 80); yg.addColorStop(0, '#fff799'); yg.addColorStop(0.5, '#facc15'); yg.addColorStop(1, '#ca8a04');
    g.fillStyle = yg; g.fillText('HUFF', 165, 50);
    g.font = '400 24px Bungee, Impact, sans-serif'; g.lineWidth = 6; g.strokeText("N'", 272, 54); g.fillStyle = '#fff'; g.fillText("N'", 272, 54);
    // MORE (rouge vif)
    g.font = '400 32px Bungee, Impact, sans-serif'; g.lineWidth = 8; g.strokeText('MORE', 155, 112);
    g.fillStyle = '#ef4444'; g.fillText('MORE', 155, 112);
    // PUFF (bleu glacier nuage)
    g.font = '400 56px Bungee, Impact, sans-serif'; g.lineWidth = 10; g.strokeStyle = '#1e3a8a'; g.strokeText('PUFF', 345, 102);
    const pg = g.createLinearGradient(0, 72, 0, 132); pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.55, '#bae6fd'); pg.addColorStop(1, '#38bdf8');
    g.fillStyle = pg; g.fillText('PUFF', 345, 102);
  });
  const glowTex = (() => { // halo de lumière posé au sol devant la borne
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const bulbGeo = new THREE.SphereGeometry(0.018, 8, 6), btnGeo = new THREE.BoxGeometry(0.08, 0.02, 0.05);
  function buildMine(g, i) {
    add(bodyGeo, mineBody, 0, 0, 0, g);
    // façade du socle, plaque et haut-parleurs ; monnayeur à voyant vert
    add(new THREE.PlaneGeometry(0.62, 0.46), std({ map: panelTex, roughness: 0.5, metalness: 0.3 }), 0, 0.42, 0.361, g);
    box(0.12, 0.05, 0.03, M.black, 0.3, 0.68, 0.37, g);
    add(new THREE.PlaneGeometry(0.06, 0.008), basic('#5dff9a'), 0.3, 0.68, 0.386, g);
    // pupitre : écran tactile des mises, boutons éclairés, gros bouton de lancer
    const deck = new THREE.Group(); deck.position.set(0, 0.95, 0.3); deck.rotation.x = -0.42; g.add(deck);
    add(new THREE.PlaneGeometry(0.42, 0.13), new THREE.MeshBasicMaterial({ map: deckTex, toneMapped: false }), -0.14, 0.012, 0.0, deck).rotation.x = -Math.PI / 2;
    const btnMats = ['#ff5a4a', '#5dd6ff', '#5dff9a', '#ffd34d'].map((c) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.userData.base = c; return m; });
    btnMats.forEach((m, k) => add(btnGeo, m, -0.3 + k * 0.1, 0.012, 0.1, deck));
    const spinBtn = add(new THREE.CylinderGeometry(0.07, 0.075, 0.03, 28), new THREE.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false }), 0.29, 0.02, 0.02, deck);
    add(new THREE.TorusGeometry(0.075, 0.008, 8, 28), mineTrim, 0.29, 0.03, 0.02, deck).rotation.x = Math.PI / 2;
    // écran vertical concave, légèrement penché comme la colonne, et sa vitre
    const scr = createMineScreen(MINE_STOPS(i));
    const tex = new THREE.CanvasTexture(scr.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const sg = new THREE.Group(); sg.position.set(0, SCR_Y, 0.1); sg.rotation.x = -0.055; g.add(sg);
    add(bent(SCR_W, SCR_H, BEND), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0, 0, sg);
    add(bent(SCR_W + 0.02, SCR_H + 0.02, BEND), std({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.03, metalness: 1 }), 0, 0, 0.004, sg);
    for (const sx of [-1, 1]) add(bent(0.025, SCR_H + 0.04, BEND), mineTrim, sx * (SCR_W / 2 + 0.012), 0, 0.002, sg);
    // LED qui courent le long des deux arêtes avant, et sous le pupitre
    const led = new THREE.MeshBasicMaterial({ map: chase.clone(), color: '#ffb02e', toneMapped: false });
    led.map.needsUpdate = true;
    for (const sx of [-1, 1]) add(new THREE.TubeGeometry(ledPath(sx * (BODY_W / 2 + 0.005)), 90, 0.013, 6), led, 0, 0, 0, g);
    box(0.84, 0.018, 0.02, led, 0, 0.8, 0.44, g);
    // fronton : enseigne et ampoules qui clignotent (deux groupes allumés tour à tour)
    const tg = new THREE.Group(); tg.position.set(0, 2.66, -0.12); g.add(tg);
    box(0.94, 0.3, 0.1, mineBody, 0, 0, 0, tg);
    add(new THREE.PlaneGeometry(0.86, 0.24), new THREE.MeshBasicMaterial({ map: topTex, toneMapped: false }), 0, 0, 0.052, tg);
    const pts = [];
    for (let k = 0; k < 14; k++) pts.push([-0.45 + k * (0.9 / 13), 0.14], [-0.45 + k * (0.9 / 13), -0.14]);
    for (let k = 1; k < 4; k++) pts.push([-0.47, -0.14 + k * 0.07], [0.47, -0.14 + k * 0.07]);
    const bulbs = [0, 1].map((h) => {
      const mesh = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: '#fff1c0', toneMapped: false }), pts.length);
      const o = new THREE.Object3D(); let n2 = 0;
      pts.forEach(([x, y], k) => { if (k % 2 === h) { o.position.set(x, y, 0.06); o.updateMatrix(); mesh.setMatrixAt(n2++, o.matrix); } });
      mesh.count = n2; tg.add(mesh); return mesh;
    });
    // halo au sol, de la couleur des LED
    const glow = add(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffb02e', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 0, 0.012, 0.75, g);
    glow.rotation.x = -Math.PI / 2;
    return { scr, tex, led, spinBtn, btnMats, bulbs, glow };
  }
  const MINE_STOPS = (i) => MINE.reels.map((r, k) => (i * 7 + k * 11) % r.length);

  // pièces en 3D qui jaillissent d'une borne sur un gros gain (un seul jeu d'instances pour tout le casino)
  const COINS = 90;
  const coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16), std({ color: '#e8b84a', metalness: 1, roughness: 0.25 }), COINS);
  coinMesh.count = 0; coinMesh.frustumCulled = false; scene.add(coinMesh);
  const coins = [];
  function coinBurst(m, n) {
    for (let k = 0; k < n && coins.length < COINS; k++) {
      const a = Math.random() * TAU, sp = 1 + Math.random() * 2.2;
      coins.push({ x: m.x + (Math.random() - 0.5) * 0.5, y: 2.5, z: m.z + 0.2, ...(([vx, vz]) => ({ vx, vz }))(local(0, 0, m.ry)(Math.cos(a) * sp * 0.6, 0.8 + Math.random() * 1.8)), vy: 2 + Math.random() * 3, rx: Math.random() * 6, ry: Math.random() * 6, life: 3.2 + Math.random() * 1.2, age: -k * 0.03 });
    }
  }
  const coinObj = new THREE.Object3D();
  function stepCoins(dt) {
    for (const c of coins) {
      c.age += dt; if (c.age < 0) continue;
      c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += dt * 9; c.ry += dt * 6;
      if (c.y < 0.01) { c.y = 0.01; c.vy = -c.vy * 0.35; c.vx *= 0.6; c.vz *= 0.6; c.rx *= 0.5; }
    }
    for (let k = coins.length - 1; k >= 0; k--) if (coins[k].age > coins[k].life) coins.splice(k, 1);
    let n2 = 0;
    for (const c of coins) {
      if (c.age < 0) continue;
      const fade = Math.min(1, (c.life - c.age) * 2);
      coinObj.position.set(c.x, c.y, c.z); coinObj.rotation.set(c.rx, c.ry, 0); coinObj.scale.setScalar(fade); coinObj.updateMatrix();
      coinMesh.setMatrixAt(n2++, coinObj.matrix);
    }
    coinMesh.count = n2; coinMesh.instanceMatrix.needsUpdate = true;
  }
  // ce qui se passe sur l'écran d'une borne se voit sur la borne : LED en fête, pièces, boutons
  function mineEffect(m, kind, tier) {
    const now = performance.now();
    if (kind === 'bigwin') { m.party = now + (tier === 'EPIC WIN' ? 7000 : tier === 'MEGA WIN' ? 5500 : 4200); coinBurst(m, tier === 'EPIC WIN' ? 90 : tier === 'MEGA WIN' ? 60 : 35); }
    else if (kind === 'feature') m.party = Math.max(m.party || 0, now + 2500);
    else if (kind === 'win' || kind === 'up' || kind === 'land') m.flash = now + 500;
  }


  // écran des bornes : la courbe AgX du rendu final blanchit les images claires, on compense (plus sombre, plus saturé)
  const screenMat = (map, lum = 0.62) => {
    const m = new THREE.MeshBasicMaterial({ map });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.35)) * ${lum.toFixed(2)};
        diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, 1.45));`);
    };
    m.customProgramCacheKey = () => 'ecran' + lum;
    return m;
  };
  const GUESTS = VIP ? [1, 6, 10, 17] : [2, 5, 16, 24, 38, 8, 19, 31, 35]; // bornes prises par des clients : elles tournent toutes seules, on ne peut pas s'y asseoir
  const cabs = [], cabTints = []; // carrosseries des bornes ordinaires
  const stools = [];
  CABINETS.forEach(([x, z, ry], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const front = (d) => ({ x: x + Math.sin(ry) * d, z: z + Math.cos(ry) * d }); // un point à d mètres devant la borne
    if (MINE_SEATS.includes(i)) {
      g.userData.live = true; // les grandes bornes s'animent de partout : elles restent telles quelles
      const id = ID + 'slot' + i, b = buildMine(g, i);
      screens.set(id, { id, x, z, mine: b.scr, tex: b.tex, led: b.led, spinBtn: b.spinBtn, btnMats: b.btnMats, bulbs: b.bulbs, glow: b.glow, tag: null, lastPaint: 0,
        party: 0, flash: 0, ry, stand: front(1.4), seatPose: { ...front(1.62), y: 1.6, yaw: ry, pitch: -0.07, low: 0.73, wide: 0.62 } });
      b.scr.paint(); b.tex.needsUpdate = true;
      solid(x, z, 0.5, 0.42, ry);
      stools.push([front(1).x, 0, front(1).z, ry, 0.85]);
      spot({ id, kind: 'slots', machine: 'mine', title: `Huff N' More Puff n° ${MINE_SEATS.indexOf(i) + 1}`, x, z, reach: 1.9, stand: { ...front(1.4), yaw: ry }, ready: true, tp: i === MINE_SEATS[0] });
      return;
    }
    const cab = machineMats[(i + Math.floor(i / 6)) % machineMats.length];
    cabs.push([x, 0, z, ry]); cabTints.push(VIP ? cab.color.clone().multiplyScalar(1.7) : new THREE.Color(['#c8b080', '#5a1018'][Math.floor(i / 2) % 2]));
    const scr = document.createElement('canvas'); scr.width = RC * 5; scr.height = RC * 3;
    const tex = new THREE.CanvasTexture(scr); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    add(new THREE.PlaneGeometry(0.75, 0.45), screenMat(tex), 0, 1.6, 0.155, g);
    add(new THREE.PlaneGeometry(0.77, 0.47), glassMat, 0, 1.6, 0.16, g);
    add(new THREE.PlaneGeometry(0.74, 0.2), marqueeMat, 0, 2.03, 0.127, g);
    const id = ID + 'slot' + i;
    // grille de départ propre à chaque borne (tirée de sa place, la même chez tous les joueurs)
    const def = VIP ? MACHINES.prestige : MACHINES.fruits;
    screens.set(id, { id, canvas: scr, ctx: scr.getContext('2d'), tex, x, z, machine: def, grid: gridAt(def, def.reels.map((r, k) => (i * 5 + k * 7) % r.length)), anim: null, wins: [], banner: '', tag: null, ry, stand: front(1.35), seatPose: { ...front(1.12), y: 1.55, yaw: ry, pitch: 0.074, low: 0.68, wide: 0.95 } });
    paintScreen(screens.get(id));
    solid(x, z, 0.5, 0.42, ry);
    stools.push([front(0.85).x, 0, front(0.85).z, ry, 0.85]);
    if (!GUESTS.includes(i)) spot({ id, kind: 'slots', machine: VIP ? 'prestige' : 'fruits', title: i === 0 ? 'Machines à sous' : `Machine n° ${i + 1}`, x, z, reach: 1.8, stand: { ...front(1.35), yaw: ry }, ready: true, tp: i === 0 });
  });
  piece('borne', cabs, { tints: cabTints }); piece('borne_detail', cabs, { max: 11 }); // boutons, lecteur de billets : seulement de près
  seats(stools);
  // au cœur de chaque carrousel : une colonne laquée jusqu'au plafond suspendu et, au-dessus des bornes, un bandeau lumineux rond
  const bandTex = canvasTex(2048, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a0d12'); gr.addColorStop(0.5, '#14060a'); gr.addColorStop(1, '#2a0d12'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffb866'; g.shadowBlur = 14; g.fillStyle = '#e9c07a';
    for (let k = 0; k < 4; k++) { g.font = `700 68px ${SERIF}`; g.fillText(k % 2 ? 'ARCADIA' : 'JACKPOT', w * (k + 0.5) / 4, h / 2 + 4); g.beginPath(); g.arc(w * k / 4, h / 2, 9, 0, TAU); g.fill(); }
  });
  for (const [x, z, , r] of HUBS) {
    const top = r < 1 ? 3.25 : 2.75;
    add(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 4.95, 32), machineMats[0], x, 2.47, z);
    add(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.5, 48, 1, true), new THREE.MeshBasicMaterial({ map: bandTex }), x, top, z);
    for (const dy of [-0.27, 0.27]) { const t = add(new THREE.TorusGeometry(r * 0.96, 0.03, 8, 56), M.gold, x, top + dy, z); t.rotation.x = Math.PI / 2; }
    const lid = add(new THREE.CircleGeometry(r * 0.95, 40), M.black, x, top - 0.25, z); lid.rotation.x = Math.PI / 2;
    round(x, z, r * 0.8);
  }

  // l'écran d'une borne : 5 rouleaux de 3 cases ; pendant un lancer, chaque rouleau fait défiler sa bande et ralentit
  // jusqu'à son arrêt ; à l'arrêt, les lignes gagnantes et le gain s'affichent dessus. Les autres joueurs voient la même chose.
  function paintScreen(m, now = performance.now()) {
    const g = m.ctx, Wd = RC * 5, Hd = RC * 3, a = m.anim;
    g.fillStyle = '#1b0f26'; g.fillRect(0, 0, Wd, Hd);
    for (let r = 0; r < 5; r++) {
      const x0 = r * RC;
      g.save(); g.beginPath(); g.rect(x0 + 3, 0, RC - 6, Hd); g.clip();
      g.fillStyle = '#f3ead8'; g.fillRect(x0, 0, RC, Hd);
      if (a) {
        const p = Math.min(1, (now - a.t0) / 1000 / REEL_DUR[r]), seq = a.seq[r], e = VIP ? 1 - Math.pow(1 - p, 3) : reelAt(p);
        const off = e * (REEL_FILL[r] + 3) * RC, first = Math.floor(off / RC);
        // grande salle : à pleine vitesse, chaque symbole s'étire en traînée vers le bas et vers le haut, comme sur un vrai rouleau
        const blur = VIP ? 0 : Math.min(1, (reelAt(Math.min(1, p + 0.01)) - reelAt(p)) * 100 / 1.5) * (p < 0.86 ? 1 : 0), n = blur > 0.12 ? 7 : 1;
        for (let k = first; k <= first + 3 && k < seq.length; k++) for (let q = 0; q < n; q++) {
          g.globalAlpha = 1 / (q + 1); // moyenne des copies décalées
          drawSymbol(g, seq[k], x0 + RC / 2, k * RC - off + RC / 2 + (n > 1 ? (q / (n - 1) - 0.5) * blur * RC * 0.8 : 0), RC * 0.86);
        }
        g.globalAlpha = 1;
        if (first !== a.last[r]) { a.last[r] = first; if (!a.stopped[r] && a.cb.onTick && first % 2 === 0) a.cb.onTick(r); }
        if (p >= 1 && !a.stopped[r]) { a.stopped[r] = true; a.cb.onStop && a.cb.onStop(r); }
      } else for (let row = 0; row < 3; row++) drawSymbol(g, m.grid[r][row], x0 + RC / 2, row * RC + RC / 2, RC * 0.86);
      g.drawImage(reelShade(), x0, 0, RC, Hd);
      g.restore();
    }
    for (let r = 1; r < 5; r++) { g.fillStyle = '#1a120c'; g.fillRect(r * RC - 5, 0, 10, Hd); g.fillStyle = '#9a7a45'; g.fillRect(r * RC - 1, 0, 2, Hd); }
    if (!a && m.wins.length) {
      g.lineCap = g.lineJoin = 'round';
      m.wins.forEach((w, k) => {
        g.strokeStyle = LINE_COLORS[k % LINE_COLORS.length]; g.lineWidth = 9; g.shadowColor = '#000'; g.shadowBlur = 6;
        g.beginPath();
        m.machine.lines[w.line].slice(0, w.count).forEach((row, reel) => { const x = reel * RC + RC / 2, y = row * RC + RC / 2; if (reel) g.lineTo(x, y); else g.moveTo(x, y); });
        g.stroke();
      });
      g.shadowBlur = 0;
    }
    if (!a && m.banner) {
      g.fillStyle = 'rgba(20,6,16,.85)'; g.fillRect(0, Hd - 86, Wd, 86);
      g.fillStyle = '#ffd34d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px ' + SERIF;
      g.fillText(m.banner, Wd / 2, Hd - 42);
    }
    m.tex.needsUpdate = true;
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (alive) for (const m of screens.values()) if (!m.mine && !m.anim) paintScreen(m); });

  // course d'un rouleau (0 à 1) : pleine vitesse, freinage, puis un petit rebond à l'arrêt
  function reelAt(p) {
    if (p >= 0.9) return 1 + Math.sin((p - 0.9) * 10 * Math.PI) * 0.006;
    p /= 0.9; const A = 0.68, v = 2 / (1 + A);
    return p < A ? p * v : 1 - (1 - p) ** 2 * v / 2 / (1 - A);
  }
  // lance les rouleaux d'une borne : res = { stops, grid, wins, total } ; cb = { onTick, onStop, onDone }
  function spinMachine(id, res, cb = {}) {
    const m = screens.get(id); if (!m) return;
    if (m.mine) { m.mine.start(res, { ...cb, onEvent: (k, x) => { mineEffect(m, k, x); cb.onEvent && cb.onEvent(k, x); } }); return; }
    if (m.anim) finishSpin(m); // un nouveau lancer avant la fin du précédent : on termine celui-ci d'un coup
    const seq = res.grid.map((col, i) => {
      const reel = m.machine.reels[i], F = REEL_FILL[i];
      const filler = Array.from({ length: F }, (_, k) => reel[(res.stops[i] + reel.length * 4 - F + k) % reel.length]);
      return [...m.grid[i], ...filler, ...col, ...(VIP ? [] : [reel[(res.stops[i] + 3) % reel.length]])]; // un symbole de plus : le rouleau dépasse un peu, puis se cale
    });
    m.anim = { t0: performance.now(), seq, last: [], stopped: [], cb, res };
    m.wins = []; m.banner = '';
  }
  function finishSpin(m) {
    const { res, cb } = m.anim;
    m.anim = null;
    m.grid = res.grid; m.wins = res.wins || [];
    m.banner = res.total > 0 ? `GAGNÉ ${fmt(res.total)}` : '';
    m.bannerUntil = performance.now() + 2500; // le bandeau s'efface pour laisser voir la rangée du bas
    paintScreen(m);
    cb.onDone && cb.onDone(res);
  }
  function stepScreens(now) {
    // grandes bornes : l'écran se redessine pendant un lancer, et quatre fois par seconde au repos ; les LED respirent
    const dt = Math.min(0.05, (now - (stepScreens.last || now)) / 1000); stepScreens.last = now;
    for (const m of screens.values()) if (m.mine) {
      // au repos, l'écran ne se redessine que 8 fois par seconde de près (une fois par seconde de loin) : les petites cartes graphiques suivent
      const near = Math.hypot(P.x - m.x, P.z - m.z) < 5;
      if (m.mine.busy || now - m.lastPaint > (near ? 125 : 1000)) { m.lastPaint = now; m.mine.paint(now); m.tex.needsUpdate = true; }
      const party = now < m.party, busy = m.mine.busy, flash = now < m.flash;
      m.led.map.offset.x -= dt * (party ? 3.2 : busy ? 1.4 : 0.25);
      if (party) m.led.color.setHSL((now / 900) % 1, 1, 0.55);
      else { const k = flash ? 1.0 : busy ? 0.85 : 0.62 + 0.14 * Math.sin(now / 900 + m.x); if (VIP) m.led.color.setRGB(0.14 * k, k, 0.32 * k); else m.led.color.setRGB(k, 0.66 * k, 0.24 * k); }
      m.glow.material.color.copy(m.led.color); m.glow.material.opacity = party ? 0.6 : busy ? 0.45 : 0.34;
      const blink = Math.floor(now / (party ? 110 : busy ? 260 : 700)) % 2;
      m.bulbs[0].visible = !!blink; m.bulbs[1].visible = !blink;
      const pulse = busy ? 0.45 : 0.65 + 0.35 * Math.abs(Math.sin(now / 500));
      if (VIP) m.spinBtn.material.color.setRGB(0.16 * pulse, pulse, 0.36 * pulse); else m.spinBtn.material.color.setRGB(pulse, 0.7 * pulse, 0.28 * pulse);
      m.btnMats.forEach((b, k) => { if (party) b.color.setHSL(((now / 300) + k / 4) % 1, 1, 0.55); else b.color.set(b.userData.base); });
    }
    stepCoins(dt);
    for (const m of screens.values()) if (!m.mine && !m.anim && m.banner && now > m.bannerUntil) { m.banner = ''; paintScreen(m, now); }
    for (const m of screens.values()) if (!m.mine && m.anim) {
      paintScreen(m, now);
      if (m.anim.stopped.length === 5 && m.anim.stopped.every(Boolean)) finishSpin(m);
    }
  }
  // nom du joueur assis à une borne (null : libre)
  function setOccupant(id, name, color = '#ffd34d') {
    const m = screens.get(id) || seatSpots.get(ID && id[0] === ID ? id.slice(1) : id); if (!m) return;
    if (m.tag) { scene.remove(m.tag); m.tag.material.map.dispose(); m.tag.material.dispose(); m.tag = null; }
    if (!name) return;
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(13,6,18,.8)'; g.beginPath(); g.roundRect(4, 8, 504, 80, 40); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(52, 48, 18, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.font = '800 44px Nunito, sans-serif'; g.textBaseline = 'middle'; g.fillText(String(name).slice(0, 16), 84, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    m.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    m.tag.scale.set(1.1, 0.2, 1); m.tag.position.set(m.x, m.tagY || (m.mine ? 3.0 : 2.36), m.z);
    scene.add(m.tag);
  }

  // =============================================================== bar et restaurant (sud-ouest)
  // un bar rond au milieu de la salle : comptoir de marbre, tour de bouteilles au centre, casquette de laiton au-dessus
  {
    const at = (geo, mat, y) => add(geo, mat, BAR.x, y, BAR.z);
    piece('bar', [[BAR.x, 0, BAR.z]]); // comptoir à panneaux, dalle de marbre, boudin de cuir, repose-pieds, meuble central
    const hoop = (r, tube, mat, y) => { const t = at(new THREE.TorusGeometry(r, tube, 8, 90), mat, y); t.rotation.x = Math.PI / 2; return t; };
    hoop(2.7, 0.012, M.neonGold, 1.068); // lumière sous le plateau
    at(new THREE.CylinderGeometry(0.62, 0.7, 4.6, 40), M.walnut, 2.3);
    at(new THREE.CylinderGeometry(0.66, 0.66, 1.9, 40, 1, true), std({ color: '#c9b79c', metalness: 1, roughness: 0.08 }), 2.15);
    const bottles = [];
    for (const y of [1.05, 1.7, 2.35]) {
      if (y > 1.1) { at(new THREE.CylinderGeometry(1.0, 1.0, 0.035, 40), M.walnut, y - 0.02); hoop(1.0, 0.012, M.neonGold, y - 0.03); }
      for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + y; bottles.push([BAR.x + Math.sin(a) * 0.82, y, BAR.z + Math.cos(a) * 0.82, a]); }
    }
    put(MD + 'wine_bottles_01.glb', bottles);
    // casquette suspendue, avec le nom du bar tout autour
    const nameTex = canvasTex(2048, 96, (g, w, h) => {
      g.fillStyle = '#1a0f0c'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e2b872'; g.font = `700 54px ${SERIF}`;
      for (let k = 0; k < 4; k++) { if (VIP) g.font = `700 ${Math.round(h * 0.5)}px ${SERIF}`; g.fillText(VIP ? 'BAR LE DIAMANT' : 'BAR LE JACKPOT', w * (k + 0.5) / 4, h / 2 + 3); g.beginPath(); g.arc(w * k / 4, h / 2, 6, 0, TAU); g.fill(); }
    });
    at(new THREE.CylinderGeometry(2.5, 2.5, 0.42, 72, 1, true), new THREE.MeshBasicMaterial({ map: nameTex }), 3.35);
    at(new THREE.CylinderGeometry(2.48, 2.48, 0.42, 72, 1, true), Object.assign(M.walnut.clone(), { side: THREE.BackSide }), 3.35);
    hoop(2.5, 0.035, M.gold, 3.57); hoop(2.5, 0.035, M.gold, 3.13); hoop(2.42, 0.02, M.neonGold, 3.12);
    for (const [x, z] of around(BAR.x, BAR.z, 2.45, 8)) add(new THREE.CylinderGeometry(0.014, 0.014, 1.0, 6), M.gold, x, 4.05, z);
    round(BAR.x, BAR.z, 2.9);
    seats(around(BAR.x, BAR.z, 3.3, 11, 0.15).map(([x, z]) => [x, 0, z, 0, 0.9]));
    put(MD + 'CashRegister_01.glb', [[BAR.x + 1.6, 1.16, BAR.z + 1.75, 0.75 + Math.PI]]);
    spot({ id: 'bar', kind: 'bar', title: 'Bar', x: BAR.x, z: BAR.z, reach: 5, stand: { x: BAR.x + 4.1, z: BAR.z + 0.4, yaw: Math.PI / 2 }, ready: true });
  }
  // restaurant : tables rondes nappées et leurs chaises
  const tables = [], chairs = [];
  const cloth = std({ color: '#d9cfbe', roughness: 0.95, side: THREE.DoubleSide });
  // nappe : plateau plat puis tissu qui tombe en plis
  const clothGeo = new THREE.LatheGeometry([[0, 0.8], [0.6, 0.8], [0.69, 0.797], [0.715, 0.78], [0.72, 0.7], [0.735, 0.5], [0.75, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 96);
  { const p = clothGeo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), f = 1 + Math.max(0, 0.78 - y) * 0.16 * (Math.sin(a * 12) + 0.4 * Math.sin(a * 19 + 1)); p.setXYZ(k, x * f, y, z * f); }
    clothGeo.computeVertexNormals(); }
  const candleGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.07, 16), flameGeo = new THREE.SphereGeometry(0.03, 10, 8);
  for (const [x, z, a0] of VIP ? [[-20.7, 8.2, 0.3], [-16.8, 12.2, 0.9]] : [[-20.9, 3.2, 0.3], [-20.6, 7.1, 0.9], [-18.7, 10.9, 0.1], [-15.2, 13.2, 0.6]]) {
    tables.push([x, 0, z, 0, 0.77]); // le modèle fait 1 m de haut : ramené à une table de repas
    for (let c = 0; c < 4; c++) { const a = c * Math.PI / 2 + a0; chairs.push([x + Math.sin(a) * 0.95, 0, z + Math.cos(a) * 0.95, a + Math.PI]); }
    round(x, z, 1.05);
    add(clothGeo, cloth, x, 0, z);
    add(candleGeo, M.gold, x, 0.835, z); const fl = add(flameGeo, basic('#ffc27a'), x, 0.875, z); // photophore
  }
  put(MALL + 'round_wooden_table_01.glb', tables);
  if (VIP) put(MD + 'dining_chair_02.glb', chairs); else piece('chaise', chairs);

  // =============================================================== Cabaret Le Velours (view/cabaret.js ; danseuses dans view/danse.js)
  const cabaret = VIP ? createDefile({ scene, W: RUN_WAY, M, std, basic, box, rbox, photo, canvasTex, put, round, solid, spot, add, place, SERIF, CHAIR: MD + 'dining_chair_02.glb', wall: V }) : createCabaret({ scene, STAGE, stAt, M, std, photo, wood, weave, canvasTex, put, round, spot, add, SERIF, HALL_H: 4.95, ARMCHAIR: HOTEL + 'ArmChair_01.glb' });
  // le temps de la musique : celui du morceau quand on l'entend (setBeat), sinon une horloge au même tempo
  let beat = 0, heardBeat = null, shift = null, showLap = 0;
  function stepCabaret(dt) {
    // la musique arrive en cours de route : on garde le mouvement en cours, à moins d'une mesure près
    if (heardBeat != null) { shift ??= Math.round((beat - heardBeat) / 4) * 4; heardBeat += shift; } else shift = null;
    if (VIP) { if (cabaret.step(dt, camera.position) && onSound) onSound('applause', RUN_WAY.x, RUN_WAY.z1); return; } // le final est applaudi
    beat = heardBeat ?? beat + dt / 0.75; heardBeat = null;
    cabaret.step(dt, beat);
    const lap = Math.floor((beat + 6.5) / cabaret.SHOW_BEATS); // au moment de la révérence
    if (lap !== showLap) { if (lap === showLap + 1) { cabaret.cheer(); onSound && onSound('applause', STAGE.x, STAGE.z); } showLap = lap; }
  }
  function cheer(tip) { if (tip) cabaret.tip(); else cabaret.cheer(); } // la salle réagit, la danse continue

  // =============================================================== gradins face aux écrans géants
  // fauteuil de théâtre : assise et dossier rembourrés, accoudoirs d'acajou, flancs sombres
  const seatGeo = rbox(0.5, 0.17, 0.52, 0.07, 2), backGeo = rbox(0.52, 0.74, 0.17, 0.075, 2), armGeo = rbox(0.075, 0.055, 0.5, 0.025, 1), sideGeo = geoBox(0.05, 0.56, 0.42);
  backGeo.rotateX(0.16); // dossier un peu incliné
  const stepTex = carpet.clone(); stepTex.repeat.set(0.62, 0.62); stepTex.needsUpdate = true;
  const stepMat = std({ map: stepTex, bumpMap: weave, bumpScale: 0.8, color: '#b0a09a', roughness: 1 });
  // chaque fauteuil : place (x, z), hauteur de la marche y, cap (sens où l'on regarde)
  function seating(all) {
    const seat = new THREE.InstancedMesh(seatGeo, M.velvet, all.length);
    const back = new THREE.InstancedMesh(backGeo, M.velvet, all.length);
    const arm = new THREE.InstancedMesh(armGeo, M.walnut, all.length * 2), flank = new THREE.InstancedMesh(sideGeo, M.black, all.length * 2);
    const o = new THREE.Object3D();
    all.forEach((s, i) => {
      const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); // devant le fauteuil
      o.rotation.set(0, s.yaw, 0);
      o.position.set(s.x, s.y + 0.45, s.z); o.updateMatrix(); seat.setMatrixAt(i, o.matrix);
      o.position.set(s.x - fx * 0.27, s.y + 0.8, s.z - fz * 0.27); o.updateMatrix(); back.setMatrixAt(i, o.matrix);
      for (const side of [0, 1]) {
        const sx = side ? 1 : -1; // accoudoirs sur les côtés : perpendiculaire au regard
        o.position.set(s.x - fz * sx * 0.29, s.y + 0.64, s.z + fx * sx * 0.29); o.updateMatrix(); arm.setMatrixAt(i * 2 + side, o.matrix);
        o.position.y = s.y + 0.33; o.updateMatrix(); flank.setMatrixAt(i * 2 + side, o.matrix);
      }
    });
    scene.add(seat, back, arm, flank);
  }
  function bigScreen(x, y, z, ry, w, h, draw, px = 1024) {
    const t = canvasTex(px, Math.round(px * h / w), draw);
    box(w + 0.3, h + 0.3, 0.2, M.black, x, y, z).rotation.y = ry;
    // l'écran : 11 cm devant le cadre, du côté où il regarde
    place(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })), x + Math.sin(ry) * 0.11, y, z + Math.cos(ry) * 0.11, ry);
    for (const dy of [h / 2 + 0.2, -h / 2 - 0.2]) box(w + 0.5, 0.06, 0.3, M.neonGold, x, y + dy, z).rotation.y = ry;
    return t;
  }
  const cardsPaint = (g, Wd, Hd) => {
    const gr = g.createRadialGradient(Wd / 2, Hd / 2, 20, Wd / 2, Hd / 2, Wd * 0.7); gr.addColorStop(0, VIP ? '#3a1030' : '#17493a'); gr.addColorStop(1, VIP ? '#0d0410' : '#071610');
    g.fillStyle = gr; g.fillRect(0, 0, Wd, Hd);
    [['A', '♠', '#111'], ['K', '♥', '#c0142e'], ['Q', '♦', '#c0142e'], ['J', '♣', '#111']].forEach(([v, s, col], i) => {
      g.save(); g.translate(Wd * 0.2 + i * 70, Hd * 0.52); g.rotate((i - 1.5) * 0.18);
      g.fillStyle = '#fffaf0'; g.fillRect(-60, -85, 120, 170); g.strokeStyle = '#c99a2e'; g.lineWidth = 4; g.strokeRect(-60, -85, 120, 170);
      g.fillStyle = col; g.font = '700 46px ' + SERIF; g.textAlign = 'center'; g.fillText(v, 0, -30); g.font = '60px serif'; g.fillText(s, 0, 40);
      g.restore();
    });
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffd34d'; g.shadowColor = '#ffcc55'; g.shadowBlur = 20;
    g.font = `700 ${Hd * 0.12}px ${SERIF}`; g.fillText('BLACKJACK', Wd * 0.52, Hd * 0.32); g.fillText("HOLD'EM", Wd * 0.52, Hd * 0.5);
    g.shadowBlur = 0; g.fillStyle = '#f7ead2'; g.font = `800 ${Hd * 0.07}px Nunito, sans-serif`; g.fillText('Prenez place à une table', Wd * 0.52, Hd * 0.7);
  };
  // ---- la roulette sur grand écran : le cylindre tourne toujours un peu ; pendant un lancer il accélère puis ralentit,
  // la bille court en sens inverse sur le bord, puis descend se caler dans la case tirée (qui tourne avec le cylindre).
  // Tout est calculé à partir de l'instant du lancer : chaque joueur voit la même course.
  const RL_POCKET = TAU / 37, RL_IDLE = 0.35, RL_FAST = 2.4, RL_TAU = 2.6, RL_UP = 1 / (1 / 2.6 + 1 / 0.45); // RL_UP : le cylindre prend son élan au lieu de partir d'un coup
  const RLS = {
    phase: 'bets', endsAt: 0, history: [], players: [], result: null, mine: 0,
    wheelA: 0, spin: null, painted: '', ball: null, onTick: null,
  };
  const COLORS = { vert: '#0a8f3c', rouge: '#a60d22', noir: '#121212' };
  // le disque qui tourne : anneau des numéros, cases, cône de bois et tourelle de laiton ; dessiné une seule fois
  function drawWheel(g, w) {
    const r = w / 2, ringOf = (r0, r1, i) => { const a0 = (i - 0.5) * RL_POCKET - Math.PI / 2; g.beginPath(); g.arc(0, 0, r1, a0, a0 + RL_POCKET); g.arc(0, 0, r0, a0 + RL_POCKET, a0, true); g.closePath(); };
    const rad = (r0, r1, ...c) => { const q = g.createRadialGradient(0, 0, r0, 0, 0, r1); c.forEach(([t, k]) => q.addColorStop(t, k)); return q; };
    g.clearRect(0, 0, w, w); g.save(); g.translate(r, r);
    for (let i = 0; i < 37; i++) {
      const c = COLORS[colorOf(WHEEL_ORDER[i])];
      ringOf(r * 0.83, r * 0.985, i); g.fillStyle = c; g.fill();
      ringOf(r * 0.64, r * 0.83, i); g.fillStyle = c; g.fill();
    }
    g.fillStyle = rad(r * 0.64, r * 0.83, [0, 'rgba(0,0,0,.62)'], [0.55, 'rgba(0,0,0,.28)'], [1, 'rgba(0,0,0,.5)']); // les cases sont creuses
    g.beginPath(); g.arc(0, 0, r * 0.83, 0, TAU); g.arc(0, 0, r * 0.64, 0, TAU, true); g.fill();
    for (let i = 0; i < 37; i++) {
      g.save(); g.rotate((i - 0.5) * RL_POCKET);
      const q = g.createLinearGradient(-r * 0.006, 0, r * 0.006, 0); q.addColorStop(0, '#8a6420'); q.addColorStop(0.5, '#ffe9ae'); q.addColorStop(1, '#8a6420');
      g.fillStyle = q; g.fillRect(-r * 0.005, -r * 0.985, r * 0.01, r * 0.345); g.restore();
      g.save(); g.rotate(i * RL_POCKET); g.fillStyle = '#fff8e8'; g.font = `700 ${Math.round(r * 0.098)}px ${SERIF}`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(WHEEL_ORDER[i]), 0, -r * 0.905); g.restore();
    }
    for (const [q, e] of [[0.985, 0.022], [0.83, 0.012], [0.64, 0.02]]) { g.strokeStyle = '#d8ae55'; g.lineWidth = r * e; g.beginPath(); g.arc(0, 0, r * q, 0, TAU); g.stroke(); }
    g.fillStyle = rad(0, r * 0.63, [0, '#8a5228'], [0.6, '#5e3216'], [1, '#2c1508']); g.beginPath(); g.arc(0, 0, r * 0.63, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,205,140,.09)'; g.lineWidth = r * 0.006; for (let k = 0; k < 24; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(k * TAU / 24) * r * 0.62, Math.sin(k * TAU / 24) * r * 0.62); g.stroke(); }
    for (let k = 0; k < 4; k++) { // les quatre bras de la tourelle
      g.save(); g.rotate(k * Math.PI / 2); const q = g.createLinearGradient(-r * 0.03, 0, r * 0.03, 0); q.addColorStop(0, '#7d5a1c'); q.addColorStop(0.45, '#ffedb8'); q.addColorStop(1, '#8d6824');
      g.fillStyle = q; g.fillRect(-r * 0.022, -r * 0.4, r * 0.044, r * 0.4); g.beginPath(); g.arc(0, -r * 0.42, r * 0.045, 0, TAU); g.fill(); g.restore();
    }
    g.fillStyle = rad(0, r * 0.2, [0, '#fff3cc'], [0.35, '#e0b558'], [0.75, '#9a7026'], [1, '#5b3f12']); g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill();
    g.fillStyle = rad(0, r * 0.09, [0, '#ffffff'], [0.5, '#f0cd7c'], [1, '#9a7026']); g.beginPath(); g.arc(0, 0, r * 0.09, 0, TAU); g.fill();
    g.restore();
  }
  // angle du cylindre t secondes après le début d'un lancer (vitesse qui retombe de RL_FAST à RL_IDLE)
  const wheelAt = (sp, t) => sp.w0 + RL_IDLE * t + (RL_FAST - RL_IDLE) * (RL_TAU * (1 - Math.exp(-t / RL_TAU)) - RL_UP * (1 - Math.exp(-t / RL_UP)));
  function rouletteSpin(result, durMs, onTick) {
    const i = WHEEL_ORDER.indexOf(result);
    RLS.spin = { t0: performance.now(), dur: durMs / 1000, w0: RLS.wheelA, pocket: i, laps: 8 + (result % 3), lastP: null };
    RLS.result = null; RLS.onTick = onTick || null;
  }
  function stepRoulette(dt) {
    const sp = RLS.spin;
    if (sp) {
      const t = Math.min(sp.dur, (performance.now() - sp.t0) / 1000), u = t / sp.dur;
      RLS.wheelA = wheelAt(sp, t);
      // la bille par rapport au cylindre : beaucoup de tours en sens inverse, puis elle descend, rebondit et se cale dans la case tirée
      const v = Math.min(1, u / 0.92), rel = sp.pocket * RL_POCKET - sp.laps * TAU * (1 - v) * (1 - v);
      const drop = Math.max(0, (v - 0.6) / 0.4), fall = Math.min(1, drop / 0.55), e = fall * fall * (3 - 2 * fall);
      const bounce = drop > 0.4 && drop < 1 ? Math.abs(Math.sin((drop - 0.4) * 15.7)) * (1 - drop) * 0.16 : 0, a = RLS.wheelA + rel;
      RLS.ball = { a, r: 1.055 - 0.315 * e + bounce, v: RLS.ball && dt > 0 && RLS.ballT ? (a - RLS.ball.a) / Math.max(0.004, t - RLS.ballT) : 0 }; RLS.ballT = t;
      const p = Math.floor(rel / RL_POCKET);
      if (drop > 0 && p !== sp.lastP) { sp.lastP = p; RLS.onTick && RLS.onTick(); }
      if (u >= 1) { RLS.spin = null; RLS.ballT = 0; RLS.ballRel = sp.pocket * RL_POCKET; }
    } else {
      RLS.wheelA += RL_IDLE * dt;
      if (RLS.ballRel != null) RLS.ball = { a: RLS.wheelA + RLS.ballRel, r: 0.74, v: 0 };
    }
    showRoulette();
  }
  // Écran en couches : le fond n'est repeint que quand la manche change ; le cylindre, la bille, sa traînée et la barre du temps
  // sont des objets que la carte graphique déplace à chaque image. Rien n'est donc redessiné pendant un lancer.
  const RLV = {};
  function buildRoulette() {
    const G = new THREE.Group(); G.position.set(RL.x, 4.2, RL.z); G.rotation.y = RL.ry; G.translateZ(0.11); G.userData.live = true; scene.add(G);
    const flat = (geo, o, x, y, z) => { const m = new THREE.Mesh(geo, o.isMaterial ? o : new THREE.MeshBasicMaterial({ toneMapped: false, ...o })); m.position.set(x, y, z); m.userData.live = true; G.add(m); return m; };
    RLV.disc = flat(new THREE.CircleGeometry(RLV.R, 96), { map: RLV.tex }, RLV.x, 0, 0.012);
    const glow = canvasTex(256, 256, (g, w) => { // reflet du vernis : il ne tourne pas avec le cylindre
      g.clearRect(0, 0, w, w); let q = g.createLinearGradient(0, 0, w * 0.7, w); q.addColorStop(0, 'rgba(255,240,210,.26)'); q.addColorStop(0.42, 'rgba(255,240,210,0)'); q.addColorStop(1, 'rgba(0,0,0,.34)');
      g.fillStyle = q; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, TAU); g.fill();
    });
    flat(new THREE.PlaneGeometry(RLV.R * 2, RLV.R * 2), { map: glow, transparent: true, depthWrite: false }, RLV.x, 0, 0.02).renderOrder = 1;
    RLV.trail = flat(new THREE.PlaneGeometry(1, 1, 40, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 }, len: { value: 0 }, r: { value: 1 }, w: { value: RLV.R * 0.036 } },
      vertexShader: 'uniform float a, len, r, w; varying vec2 q; void main() { q = uv; float t = a - len * uv.x, d = r + ( uv.y - 0.5 ) * 2.0 * w * ( 1.0 - 0.6 * uv.x ); gl_Position = projectionMatrix * modelViewMatrix * vec4( sin( t ) * d, cos( t ) * d, 0.0, 1.0 ); }',
      fragmentShader: 'varying vec2 q; void main() { float s = 1.0 - abs( q.y * 2.0 - 1.0 ); gl_FragColor = vec4( 1.0, 0.97, 0.9, ( 1.0 - q.x ) * ( 1.0 - q.x ) * s * 0.6 ); }',
    }), RLV.x, 0, 0.026); RLV.trail.frustumCulled = false; RLV.trail.renderOrder = 2;
    const pearl = canvasTex(128, 128, (g, w) => {
      g.clearRect(0, 0, w, w); const q = g.createRadialGradient(w * 0.55, w * 0.58, w * 0.2, w * 0.55, w * 0.58, w * 0.44); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w);
      const b = g.createRadialGradient(w * 0.4, w * 0.37, w * 0.03, w * 0.47, w * 0.47, w * 0.33); b.addColorStop(0, '#ffffff'); b.addColorStop(0.55, '#f1ece0'); b.addColorStop(1, '#a39a86'); g.fillStyle = b; g.beginPath(); g.arc(w * 0.47, w * 0.47, w * 0.32, 0, TAU); g.fill();
    });
    RLV.ball = flat(new THREE.PlaneGeometry(RLV.R * 0.15, RLV.R * 0.15), { map: pearl, transparent: true, depthWrite: false }, 0, 0, 0.032); RLV.ball.renderOrder = 3;
    RLV.clock = canvasTex(384, 160, (g, w, h) => { g.clearRect(0, 0, w, h); const n = RLV.left || 0; g.fillStyle = n <= 5 ? '#ff8a7a' : '#f3cf7c'; g.font = `700 140px ${SERIF}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`0:${String(n).padStart(2, '0')}`, 6, h * 0.54); });
    RLV.time = flat(new THREE.PlaneGeometry(1.62, 0.675), { map: RLV.clock, transparent: true, depthWrite: false }, 0.96, 0.62, 0.012);
    RLV.bar = flat(new THREE.PlaneGeometry(1, 0.05).translate(0.5, 0, 0), { color: '#e2b75c' }, RLV.px, 0.2, 0.014);
    RLV.ready = true;
  }
  function showRoulette() {
    if (!RLV.ready) return;
    const b = RLS.ball, left = Math.max(0, (RLS.endsAt - Date.now()) / 1000), bets = RLS.phase === 'bets';
    RLV.disc.rotation.z = -RLS.wheelA; RLV.ball.visible = !!b;
    if (b) RLV.ball.position.set(RLV.x + Math.sin(b.a) * RLV.R * b.r, Math.cos(b.a) * RLV.R * b.r, 0.032);
    const len = b ? Math.max(-1.5, Math.min(1.5, b.v * 0.11)) : 0; RLV.trail.visible = Math.abs(len) > 0.05;
    if (b) { const u = RLV.trail.material.uniforms; u.a.value = b.a % TAU; u.len.value = len; u.r.value = RLV.R * b.r; }
    RLV.time.visible = RLV.bar.visible = bets; RLV.bar.scale.x = Math.max(0.001, 4.05 * Math.min(1, left / (PHASES.bets / 1000)));
    if (bets && Math.ceil(left) !== RLV.left) { RLV.left = Math.ceil(left); repaint(RLV.clock); }
    const key = JSON.stringify([RLS.phase, RLS.result, RLS.history, RLS.players]);
    if (key !== RLS.painted) { RLS.painted = key; repaint(rlTex); }
  }
  // état de la manche, tenu par l'hôte : phase, fin de la phase (horloge locale), derniers numéros, mises des joueurs
  function setRoulette(st) {
    if (st.phase && st.phase !== RLS.phase) rouletteGuests(st.phase);
    Object.assign(RLS, st);
    if (st.result != null) keepWinners(st.result);
    if (st.phase === 'bets') { RLS.ballRel = null; RLS.ball = null; }
  }
  Object.assign(RLV, { x: -2.3, R: 1.76, px: 0.05 }); // centre et rayon du cylindre, bord gauche du panneau, en mètres sur un écran de 9 × 4,2
  function paintRoulette(g, Wd, Hd) {
    const k = Hd / 4.2, cx = (4.5 + RLV.x) * k, cy = Hd / 2, r = RLV.R * k, x0 = (4.5 + RLV.px) * k, X1 = Wd - 0.4 * k, sans = 'Nunito, sans-serif';
    const text = (t, x, y, size, color, font = SERIF, weight = 700, align = 'left') => { g.font = `${weight} ${size * k}px ${font}`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y * k); };
    g.textBaseline = 'middle';
    let q = g.createRadialGradient(cx, cy, r * 0.4, Wd / 2, Hd / 2, Wd * 0.7); q.addColorStop(0, '#17452f'); q.addColorStop(0.55, '#0b2a1c'); q.addColorStop(1, '#04120b'); g.fillStyle = q; g.fillRect(0, 0, Wd, Hd);
    g.strokeStyle = 'rgba(216,174,85,.55)'; g.lineWidth = 0.02 * k; g.strokeRect(0.1 * k, 0.1 * k, Wd - 0.2 * k, Hd - 0.2 * k);
    // cuvette : ombre, bois verni, piste de la bille et ses losanges de laiton
    g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 0.22 * k; g.fillStyle = '#2a1408'; g.beginPath(); g.arc(cx, cy, r * 1.12, 0, TAU); g.fill(); g.restore();
    q = g.createRadialGradient(cx, cy, r * 0.98, cx, cy, r * 1.12); q.addColorStop(0, '#1d0d05'); q.addColorStop(0.3, '#4a2611'); q.addColorStop(0.72, '#7a4320'); q.addColorStop(1, '#3a1d0c'); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r * 1.12, 0, TAU); g.fill();
    g.strokeStyle = '#d8ae55'; g.lineWidth = 0.03 * k; g.beginPath(); g.arc(cx, cy, r * 1.12, 0, TAU); g.stroke();
    for (let i = 0; i < 8; i++) { g.save(); g.translate(cx, cy); g.rotate((i + 0.5) * TAU / 8); g.translate(0, -r * 1.06); g.fillStyle = '#e8c878'; const [a, b] = i % 2 ? [0.016, 0.034] : [0.034, 0.016]; g.beginPath(); g.moveTo(0, -b * r); g.lineTo(a * r, 0); g.lineTo(0, b * r); g.lineTo(-a * r, 0); g.closePath(); g.fill(); g.restore(); }
    // panneau de droite
    text('ROULETTE', x0, 0.5, 0.4, '#f3cf7c'); g.fillStyle = 'rgba(216,174,85,.5)'; g.fillRect(x0, 0.8 * k, X1 - x0, 0.012 * k);
    if (RLS.phase === 'bets') { text('Faites vos jeux', x0 + 1.9 * k, 1.5, 0.26, '#f7ead2'); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x0, (2.1 - 0.2 - 0.025) * k, 4.05 * k, 0.05 * k); }
    else if (RLS.phase === 'spin') { text('Rien ne va plus', x0, 1.32, 0.46, '#f3cf7c'); text('La bille est lancée', x0, 1.78, 0.2, 'rgba(247,234,210,.75)', sans, 700); }
    else if (RLS.result != null) {
      const n = RLS.result, c = colorOf(n);
      g.fillStyle = COLORS[c]; g.beginPath(); g.roundRect(x0, 0.95 * k, 1 * k, 1 * k, 0.08 * k); g.fill(); g.strokeStyle = '#e8c878'; g.lineWidth = 0.03 * k; g.stroke();
      text(String(n), x0 + 0.5 * k, 1.48, 0.66, '#fff', SERIF, 700, 'center'); text(c[0].toUpperCase() + c.slice(1), x0 + 1.25 * k, 1.27, 0.36, '#f7ead2');
      if (n) text(`${n % 2 ? 'Impair' : 'Pair'} · ${n > 18 ? 'Passe' : 'Manque'}`, x0 + 1.25 * k, 1.68, 0.22, 'rgba(247,234,210,.8)', sans, 700);
    }
    // derniers numéros, le plus récent à gauche
    RLS.history.slice(0, 10).forEach((n, i) => {
      const x = x0 + (0.18 + i * 0.41) * k, y = 2.42 * k; g.globalAlpha = 1 - i * 0.055;
      g.fillStyle = COLORS[colorOf(n)]; g.beginPath(); g.arc(x, y, 0.17 * k, 0, TAU); g.fill(); g.strokeStyle = i ? 'rgba(216,174,85,.6)' : '#ffe2a0'; g.lineWidth = (i ? 0.012 : 0.028) * k; g.stroke();
      text(String(n), x, 2.43, 0.18, '#fff', sans, 800, 'center'); g.globalAlpha = 1;
    });
    // mises des joueurs de la manche
    if (!RLS.players.length) text("Personne n'a misé pour l'instant", x0, 2.98, 0.19, 'rgba(247,234,210,.6)', sans, 700);
    RLS.players.slice(0, 5).forEach((pl, i) => {
      const y = 2.86 + i * 0.25; g.fillStyle = pl.color || '#f3cf7c'; g.beginPath(); g.arc(x0 + 0.07 * k, y * k, 0.06 * k, 0, TAU); g.fill();
      text(String(pl.name).slice(0, 12), x0 + 0.24 * k, y, 0.19, '#f7ead2', sans, 800); text(fmt(pl.total), x0 + 2.7 * k, y, 0.19, '#f7ead2', sans, 700, 'right');
      if (pl.won != null) text(pl.won > 0 ? `+${fmt(pl.won)}` : 'perdu', X1, y, 0.19, pl.won > 0 ? '#8fe3ab' : 'rgba(247,234,210,.5)', sans, 800, 'right');
    });
  }

  // ---- arène de la roulette (nord-est) : écran au mur nord, table sur une estrade, gradins face à l'écran
  const rlTex = bigScreen(RL.x, 4.2, RL.z, RL.ry, 9, 4.2, (g, Wd, Hd) => paintRoulette(g, Wd, Hd), 1536);
  RLV.tex = canvasTex(1024, 1024, drawWheel); buildRoulette();
  const rlG = new THREE.Group(); rlG.position.set(RL.x, 0, RL.z); rlG.rotation.y = RL.ry; scene.add(rlG);
  add(new THREE.CylinderGeometry(3.3, 3.4, 0.25, 72), M.marbleB, 0, 0.125, 3.4, rlG); // estrade ronde
  add(new THREE.TorusGeometry(3.34, 0.025, 6, 90), M.gold, 0, 0.23, 3.4, rlG).rotation.x = Math.PI / 2;
  const rt = new THREE.Group(); rt.position.set(0, 0.25, 3.4); rlG.add(rt);
  { const [x, z] = rlAt(0, 3.4); piece('table_roulette', [[x, 0.25, z, RL.ry]]); }
  const layoutTex = canvasTex(512, 240, (g, w) => {
    g.fillStyle = '#0f6a3a'; g.fillRect(0, 0, w, 240);
    g.strokeStyle = '#f5e9c8'; g.lineWidth = 2; g.font = '800 20px Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    for (let k = 1; k <= 36; k++) {
      const c = Math.floor((k - 1) / 3), r = 2 - ((k - 1) % 3), x = 50 + c * 37, y = 20 + r * 52;
      g.fillStyle = RED.has(k) ? '#c0142e' : '#151515'; g.fillRect(x, y, 35, 50); g.strokeRect(x, y, 35, 50);
      g.fillStyle = '#fff'; g.fillText(k, x + 17, y + 25);
    }
    g.fillStyle = '#0a8f3c'; g.fillRect(8, 20, 40, 156); g.strokeRect(8, 20, 40, 156); g.fillStyle = '#fff'; g.fillText('0', 28, 98);
  });
  add(new THREE.PlaneGeometry(2.3, 1.3), std({ map: layoutTex, roughness: 0.9 }), 0.5, 0.935, 0, rt).rotation.x = -Math.PI / 2;
  const rwheel = add(new THREE.CircleGeometry(0.52, 37), std({ map: RLV.tex, roughness: 0.3 }), -1.2, 1.115, 0, rt); rwheel.rotation.x = -Math.PI / 2; rwheel.userData.live = true;
  const rball = add(new THREE.SphereGeometry(0.013, 12, 8), std({ color: '#f6f1e6', roughness: 0.2 }), 0, 1.13, 0, rt); rball.userData.live = true; rball.visible = false; // la même bille, sur la table
  // les clients posent des jetons sur les numéros ; à l'arrêt de la bille, seuls restent ceux du numéro sorti
  const matChips = []; // { o, n, at }
  function rouletteGuests(phase) {
    if (phase !== 'bets') return;
    for (const c of matChips) rt.remove(c.o);
    matChips.length = 0;
    for (let k = 0; k < 14; k++) {
      const n = 1 + rint(36), c = Math.floor((n - 1) / 3), r = 2 - ((n - 1) % 3), o = new THREE.Mesh(chipGeo, chipMats[k % 4]);
      const same = matChips.filter((m) => m.n === n).length;
      o.scale.setScalar(1.5); o.position.set(0.5 + (50 + c * 37 + 17) / 512 * 2.3 - 1.15, 0.942 + same * 0.011, (20 + r * 52 + 25) / 240 * 1.3 - 0.65);
      o.visible = false; rt.add(o); matChips.push({ o, n, at: performance.now() + 1500 + Math.random() * 11000 });
    }
  }
  function keepWinners(n) { for (const m of matChips) if (m.n !== n) { m.at = Infinity; m.o.visible = false; } }
  round(...rlAt(0, 3.4), 3.45);
  spot({ id: 'roulette', kind: 'roulette', title: 'Roulette', x: rlAt(0, 7.6)[0], z: rlAt(0, 7.6)[1], reach: 7.5, stand: { x: rlAt(0, 13.6)[0], z: rlAt(0, 13.6)[1], yaw: RL.ry },
    pose: { x: rlAt(0, 11.3)[0], y: 1.95, z: rlAt(0, 11.3)[1], yaw: RL.ry, pitch: VIP ? 0.09 : -0.055, low: 0.48, wide: 1.1 }, ready: true });
  // gradins en arc de cercle autour de l'écran : 3 rangées qui montent, une allée au milieu
  const arc = (r0, r1, a0, a1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); return s; };
  const RC0 = 4; // centre des arcs, derrière l'écran
  const rSeats = [];
  for (let r = 0; r < 3; r++) for (const side of [-1, 1]) {
    const rad = RC0 + 8.6 + r * 1.45, y = r * 0.3, a0 = 0.95 / rad, a1 = a0 + 7 * 0.64 / rad;
    const mid = Math.PI / 2, lo = side < 0 ? mid - a1 : mid + a0, hi = side < 0 ? mid - a0 : mid + a1;
    if (r) {
      const st = add(new THREE.ExtrudeGeometry(arc(rad - 0.72, rad + 0.73, lo, hi), { depth: y, bevelEnabled: false, curveSegments: 14 }), stepMat, 0, y, -RC0, rlG); st.rotation.x = Math.PI / 2;
      for (const [w, mat, dy] of [[0.02, M.gold, 0], [0.012, M.neonGold, -0.05]]) { const e = add(new THREE.TorusGeometry(rad - 0.73, w, 5, 24, hi - lo), mat, 0, y + dy, -RC0, rlG); e.rotation.set(Math.PI / 2, 0, lo); }
    }
    for (let k = 0; k < 7; k++) {
      const a = side * (a0 + (k + 0.5) * 0.64 / rad), [x, z] = rlAt(Math.sin(a) * rad, Math.cos(a) * rad - RC0);
      rSeats.push({ x, z, y, yaw: RL.ry + a });
      if (r === 0 || k === 0 || k === 6 || r === 2) solid(x, z, 0.36, 0.7, RL.ry + a);
    }
  }
  seating(rSeats);
  put(MD + 'Chandelier_02.glb', [[...rlAt(0, 9.6)].flatMap((v, i) => (i ? [0, v] : [v])).concat(0, 1)], { hang: 5.7 });

  // ---- arène des cartes (sud-est) : écran au mur est, blackjack et hold'em devant, gradins face à l'est
  // cinq tables en cercle, joueurs dehors et croupiers dedans, comme dans une vraie salle ; trois sont fermées ce soir
  bigScreen(22.45, 3.1, 1.1, Math.atan2(-6, 1.8), 4.6, 2.15, cardsPaint);
  // `out` : cap vers les joueurs (0 = ouest) ; dans le repère de la table, u va vers la banque et v de côté
  const pitTable = (k) => { const a = k * TAU / 5, x = PIT.x - Math.cos(a) * PIT.r, z = PIT.z + Math.sin(a) * PIT.r; return { x, z, ry: a, at: local(x, z, a) }; };
  const pose = (T, u, y, pitch) => { const [x, z] = T.at(u, 0); return { x, y, z, yaw: T.ry - Math.PI / 2, pitch, low: 0.6, wide: 0.85 }; };
  const BJ = pitTable(0), HE = pitTable(1), chairsAt = [], halves = [], ovals = [], shoes = [];
  const cards = VIP ? plainCards(std) : createCards({ std, screenMat, canvasTex, aniso: 8 }); // le sous-sol garde ses cartes à lui
  // une table avec son sabot et ses chaises ; demi-lune : le côté rond vers les joueurs, le croupier derrière le côté droit
  function pitPlace(T, half) {
    T.chairs = [];
    (half ? halves : ovals).push([T.x, 0, T.z, T.ry + (half ? -1 : 1) * Math.PI / 2]);
    const [sx, sz] = T.at(...(half ? [-0.2, -0.75] : [0.4, -0.65])); shoes.push([sx, 0.937, sz, T.ry + Math.PI / 2]);
    const [cx, cz] = T.at(half ? -0.6 : 0, 0); solid(cx, cz, half ? 0.7 : 1.05, half ? 1.3 : 1.6, T.ry);
    for (const a of half ? [-1, -0.36, 0.36, 1] : [-0.85, 0.85]) { const u = -Math.cos(a) * (half ? 1.75 : 1.5), v = Math.sin(a) * (half ? 1.75 : 1.75), [x, z] = T.at(u, v); T.chairs.push([x, 0, z, T.ry + Math.PI / 2 + (half ? a : a * 0.7)]); }
  }
  pitPlace(BJ, true); pitPlace(HE, false);
  const FULL = pitTable(3), BA = VIP ? null : pitTable(2); // baccara : grande salle seulement
  for (const k of [2, 3, 4]) {
    const T = k === 3 ? FULL : pitTable(k); pitPlace(T, true); chairsAt.push(...T.chairs);
    if (BA && k === 2) { BA.chairs = T.chairs; continue; }
    const [x, z] = T.at(...(T === FULL ? [-0.2, 0.8] : [-0.55, 0])); place(sign(T === FULL ? 'TABLE COMPLÈTE' : 'TABLE FERMÉE', null, '', 0.5, 0.13), x, 1.02, z, T.ry - Math.PI / 2); // pancarte posée sur le tapis
  }
  piece('table_demi', halves); piece('table_ovale', ovals); piece('sabot', shoes, { max: 14 });
  { const all = [...BJ.chairs, ...HE.chairs, ...chairsAt]; if (VIP) put(MD + 'dining_chair_02.glb', all); else piece('chaise', all); }
  // le pupitre du chef de table, au centre
  piece('pupitre', [[PIT.x, 0, PIT.z]]);
  round(PIT.x, PIT.z, 0.75);
  put(MD + 'Chandelier_02.glb', [[PIT.x, 0, PIT.z, 0, 0.95]], { hang: 4.7 });
  spot({ id: ID + 'blackjack', kind: 'blackjack', title: 'Blackjack', x: BJ.x, z: BJ.z, reach: 3.2, stand: { x: BJ.at(-2.7, 0)[0], z: BJ.at(-2.7, 0)[1], yaw: BJ.ry - Math.PI / 2 }, pose: VIP ? pose(BJ, -1.45, 1.5, -0.78) : pose(BJ, -1.74, 1.72, -0.6), ready: true });
  if (BA) spot({ id: 'baccara', kind: 'baccara', title: 'Baccara', x: BA.x, z: BA.z, reach: 3.2, stand: { x: BA.at(-2.7, 0)[0], z: BA.at(-2.7, 0)[1], yaw: BA.ry - Math.PI / 2 }, pose: pose(BA, -1.74, 1.78, -0.6), ready: true });
  spot({ id: ID + 'poker', kind: 'poker', title: "Casino Hold'em", x: HE.x, z: HE.z, reach: 3.2, stand: { x: HE.at(-2.6, 0)[0], z: HE.at(-2.6, 0)[1], yaw: HE.ry - Math.PI / 2 }, pose: VIP ? pose(HE, -1.25, 1.5, -0.72) : pose(HE, -1.46, 1.76, -0.62), ready: true });

  // ---- cartes en 3D sur les tables : chaque carte part du sabot, glisse jusqu'à sa place sur le tapis et se retourne.
  // Une table reçoit des événements (tableEvents) : 'card' (place, carte ou 'XX' face cachée), 'flip', 'split', 'bet', 'clear'.
  // Les autres joueurs reçoivent les mêmes événements : ils voient la même donne.
  const FELT_Y = 0.94;
  const chipGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.007, 20); // jetons du tapis de la roulette
  const chipMats = ['#c0142e', '#1f4fb8', '#128a4c', '#121014'].map((c) => std({ color: c, roughness: 0.4 }));
  // tables : centre, sabot, et place de chaque carte (u : vers la banque, v : de côté), à partir du nom de la place
  const TABLES = {
    blackjack: { ...BJ, shoe: [-0.2, -0.75], bet: VIP ? [-0.95, -0.3] : [-1.07, -0.36], tray: [-0.06, 0], guests: [-1, 1], ring: [1, 1], slot(s, st) {
      if (s[0] === 'd') { const n = +s.slice(1); return VIP ? [-0.3, -0.12 + n * 0.17] : [-0.29, -0.11 + n * 0.215]; }
      const [h, n] = s.slice(1).split('.').map(Number);
      const k = VIP ? 0.34 : 0.3, base = st.split ? (h ? k : -k) : 0;
      if (VIP) return [-0.8 + n * 0.035, base - 0.04 + n * 0.08];
      return [-0.87 + n * 0.035, base - 0.045 + n * 0.075];
    } },
    poker: { ...HE, shoe: [0.4, -0.65], bet: VIP ? [-0.72, -0.35] : [-0.6, -0.4], tray: [0.74, 0], guests: [-0.85, 0.85], ring: [0.72, 1.05], slot(s) {
      const n = +s.slice(1);
      if (VIP) return s[0] === 'd' ? [0.42, -0.09 + n * 0.18] : s[0] === 'p' ? [-0.5, -0.09 + n * 0.18] : [0, -0.4 + n * 0.2];
      if (s[0] === 'd') return [0.45, -0.11 + n * 0.22];
      if (s[0] === 'p') return [-0.56, -0.11 + n * 0.22];
      return [0.02, -0.44 + n * 0.22];
    } },
  };
  if (BA) TABLES.baccara = { ...BA, shoe: [-0.2, -0.75], bet: [-0.97, -0.5], zones: { j: [-0.9, -0.44], e: [-0.99, 0], b: [-0.9, 0.44] }, tray: [-0.06, 0], guests: [], ring: [1, 1], slot(s) {
    const d = s[0] === 'd', n = +(d ? s.slice(1) : s.split('.')[1]);
    return [-0.47, d ? 0.19 + n * 0.205 : -0.6 + n * 0.205];
  } };
  TABLES.complet = { ...TABLES.blackjack, ...FULL, guests: [-1, -0.36, 0.36] };
  if (!VIP) { const mise = (T) => T.guests.map((a) => [-Math.cos(a) * T.ring[0] * 0.66, Math.sin(a) * T.ring[1] * 0.66]);
    scene.add(cards.printBlackjack(BJ, 0.9365, [TABLES.blackjack.bet, ...mise(TABLES.blackjack)]), cards.printBlackjack(FULL, 0.9365, mise(TABLES.complet)));
    scene.add(cards.printBaccara(BA, 0.9365, TABLES.baccara.zones, ['p0.0', 'p0.1', 'p0.2', 'd0', 'd1', 'd2'].map((s) => TABLES.baccara.slot(s))));
    for (const k of [4]) scene.add(cards.printBlackjack(pitTable(k), 0.9365, [-1, -0.36, 0.36, 1].map((a) => [-Math.cos(a), Math.sin(a)])));
    const he = TABLES.poker; scene.add(cards.printHoldem(HE, 0.9365, he.bet, ['c0', 'c1', 'c2', 'c3', 'c4', 'd0', 'd1', 'p0', 'p1'].map((s) => he.slot(s)))); }
  // la place g<client>.<carte> : devant sa chaise, tournée vers lui ; `r` rapproche du centre (les jetons)
  const guestAt = (T, g, n = 0, r = 1) => { const a = T.guests[g], d = (n - 0.5) * 0.11; return [-Math.cos(a) * T.ring[0] * r - Math.sin(a) * d, Math.sin(a) * T.ring[1] * r - Math.cos(a) * d]; };
  const tableState = new Map(Object.keys(TABLES).map((id) => [id, { cards: new Map(), chips: [], guestChips: new Map(), codes: new Map(), shown: new Map(), split: false, busyUntil: 0, tweens: [], next: 0, hands: null }]));
  const tablePos = (id, u, v, y) => { const [x, z] = TABLES[id].at(u, v); return new THREE.Vector3(x, y, z); };
  function tableEvents(id, events) {
    const T = TABLES[id], st = tableState.get(id);
    if (!T || !st) return 0;
    const now = performance.now();
    for (const ev of events) {
      if (ev.k === 'clear') {
        for (const tw of st.tweens) if (tw.gone) scene.remove(tw.grp);
        for (const c of st.cards.values()) scene.remove(c);
        for (const c of st.chips) scene.remove(c);
        for (let g = 0; g < T.guests.length; g++) guestChips(id, g, 0);
        st.codes.clear(); st.shown.clear(); st.hands = null; st.next = Infinity; // la donne des clients s'efface devant celle d'un joueur
        st.cards.clear(); st.chips = []; st.split = false; st.tweens = []; st.busyUntil = now;
      } else if (ev.k === 'card') {
        const t0 = Math.max(now, st.busyUntil); st.busyUntil = t0 + 260;
        layCard(id, ev, t0);
      } else if (ev.k === 'flip') {
        if (!st.cards.has(ev.s)) continue;
        const t0 = Math.max(now, st.busyUntil); st.busyUntil = t0 + 320;
        flipCard(st, ev, t0);
      } else if (ev.k === 'split') {
        st.split = true;
        const moved = st.cards.get('p0.1'); st.cards.delete('p0.1'); if (moved) st.cards.set('p1.0', moved);
        st.shown.set('p1.0', st.shown.get('p0.1')); st.shown.delete('p0.1'); st.codes.set('p1.0', st.codes.get('p0.1')); st.codes.delete('p0.1');
        for (const [s, grp] of st.cards) if (s[0] === 'p') { const [u, v] = T.slot(s, st); grp.position.copy(tablePos(id, u, v, grp.position.y)); }
      } else if (ev.k === 'bet') {
        for (const c of st.chips) scene.remove(c);
        if (T.zones && Object.hasOwn(T.zones, ev.z)) T.bet = [T.zones[ev.z][0] - 0.03, T.zones[ev.z][1]]; // baccara : le camp choisi
        st.chips = VIP ? plainStack(id, Math.max(1, Math.min(12, Math.round(ev.a / 2500))), T.bet[0], T.bet[1], (i) => Math.floor(i / 3)) : stack(id, toChips(ev.a), T.bet[0], T.bet[1]);
        onSound(VIP ? 'chip' : 'jetons', T.x, T.z);
      }
    }
    const wait = Math.max(0, st.busyUntil - now);
    withGuests(id, st, events);
    return wait;
  }
  // une pile de jetons (deux au-delà de six) ; settleBet : les jetons perdus filent dans la rampe, le gain en sort
  function stack(id, vals, u, v) {
    return vals.map((val, i) => { const c = cards.chip(val); c.position.copy(tablePos(id, u + (i % 3 - 1) * 0.0012, v + Math.floor(i / 6) * 0.07, FELT_Y + 0.004 + (i % 6) * CHIP_H)); c.rotation.y = i * 1.7; scene.add(c); return c; });
  }
  const plainStack = (id, n, u, v, tint) => Array.from({ length: n }, (_, i) => { const c = new THREE.Mesh(chipGeo, chipMats[tint(i) % chipMats.length]); c.position.copy(tablePos(id, u, v + Math.floor(i / 6) * 0.06, FELT_Y + 0.004 + (i % 6) * 0.0075)); scene.add(c); return c; });
  function tableScreen(id, u, v) { const p = tablePos(VIP ? id.slice(1) : id, u, v, FELT_Y).project(camera); return { x: (p.x + 1) / 2 * renderer.domElement.clientWidth, y: (1 - p.y) / 2 * renderer.domElement.clientHeight }; }
  function settleBet(id, staked, back) {
    const T = TABLES[id], st = tableState.get(id), now = performance.now(), rack = tablePos(id, T.tray[0], T.tray[1], FELT_Y + 0.03);
    if (back === staked) return;
    onSound(back > staked ? 'gain' : 'ramasse', T.x, T.z);
    if (!back) { for (const c of st.chips) st.tweens.push({ grp: c, from: c.position.clone(), to: rack, t0: now, dur: 550, gone: true }); st.chips = []; return; }
    const won = stack(id, toChips(back - staked), T.bet[0] + 0.02, T.bet[1] - 0.09);
    won.forEach((c, i) => { const to = c.position.clone(); c.visible = false; st.tweens.push({ grp: c, from: rack, to, t0: now + i * 40, dur: 420 }); });
    st.chips.push(...won);
  }
  function layCard(id, ev, t0) {
    const T = TABLES[id], st = tableState.get(id), grp = cards.card(ev.c); grp.rotation.y = T.ry - Math.PI / 2;
    let uv;
    if (ev.s[0] === 'g') { const [g, n] = ev.s.slice(1).split('.').map(Number); uv = guestAt(T, g, n); if (!VIP) grp.scale.setScalar(0.72); grp.rotation.y += T.guests[g] * (id === 'poker' ? 0.7 : 1); } else uv = T.slot(ev.s, st);
    const from = tablePos(id, T.shoe[0], T.shoe[1], FELT_Y + 0.08), to = tablePos(id, uv[0], uv[1], FELT_Y + st.cards.size * (VIP ? 0.0008 : 0.0014));
    grp.position.copy(from); grp.visible = false; scene.add(grp);
    st.cards.set(ev.s, grp); st.codes.set(ev.s, ev.c);
    st.tweens.push({ grp, from, to, t0, dur: 300, s: ev.s, c: ev.c, k0: grp.scale.x });
  }
  function flipCard(st, ev, t0) { st.codes.set(ev.s, ev.c); st.tweens.push({ grp: st.cards.get(ev.s), flip: ev.c, t0, dur: 300, s: ev.s, k0: st.cards.get(ev.s).scale.x }); }
  // ---- les clients assis jouent aussi : une donne à eux quand la table est libre, sinon en même temps que le joueur.
  // Rien ne passe par le réseau et l'attente du joueur n'est pas allongée.
  const rint = (n) => Math.floor(Math.random() * n);
  function guestChips(id, g, n) {
    const T = TABLES[id], st = tableState.get(id);
    for (const c of st.guestChips.get(g) || []) scene.remove(c);
    const [u, v] = guestAt(T, g, 0.5, VIP ? 0.72 : 0.66);
    st.guestChips.set(g, VIP ? plainStack(id, Math.min(12, Math.round(n)), u, v, (i) => g + Math.floor(i / 4)) : stack(id, Array.from({ length: Math.min(12, Math.round(n)) }, (_, i) => [50, 100, 10, 200][(g + Math.floor(i / 4)) % 4]), u, v));
    if (n || VIP) onSound(VIP ? 'chip' : 'jetons', T.x, T.z, VIP ? 1 : 0.5);
  }
  function playGuests(id, evs, start) {
    const st = tableState.get(id);
    for (const ev of evs) {
      if (ev.k === 'card') layCard(id, ev, start + ev.t);
      else if (ev.k === 'flip') flipCard(st, ev, start + ev.t);
      else st.tweens.push({ t0: start + ev.t, run: () => guestChips(id, ev.g, ev.n) });
    }
  }
  // un joueur est à la table : les clients reçoivent leurs cartes après lui, et sont réglés quand la banque retourne les siennes
  function withGuests(id, st, events) {
    if (!TABLES[id].guests.length) return;
    const T = TABLES[id], n = T.guests.length, has = (k, s) => events.some((e) => e.k === k && (!s || (e.s && e.s[0] === s)));
    const list = (s) => [...st.codes].filter(([k]) => k[0] === s).map(([, c]) => c);
    if (has('clear') && has('card', 'd')) {
      if (id === 'poker') {
        const used = new Set(st.codes.values()), free = RANKS.split('').flatMap((r) => SUITS.split('').map((x) => r + x)).filter((c) => !used.has(c));
        const p = roundHoldem(n, rint); st.hands = p.hands.map(() => null); st.bets = p.hands.map(() => 1 + rint(3)); st.free = free;
        playGuests(id, [...st.bets.map((b, g) => ({ t: 0, k: 'chips', g, n: b })), ...Array.from({ length: n * 2 }, (_, k) => ({ t: k * 260, k: 'card', s: `g${k % n}.${Math.floor(k / n)}`, c: 'XX' }))], st.busyUntil);
      } else {
        const p = guestsBlackjack(n, st.codes.get('d0'), rint); st.hands = p.hands; st.bets = p.bets;
        playGuests(id, p.evs, st.busyUntil);
      }
    }
    if (!st.hands || !has('flip', 'd')) return;
    const dealer = list('d'), end = Math.max(st.busyUntil, ...st.tweens.map((tw) => tw.t0)) + 300;
    if (dealer.includes('XX')) return;
    if (id === 'poker') {
      const board = list('c'), known = new Set(st.codes.values()), free = st.free.filter((c) => !known.has(c)), evs = [];
      st.hands = st.hands.map((_, g) => [0, 1].map((r) => { const c = free.splice(rint(free.length), 1)[0]; evs.push({ t: (g * 2 + r) * 200, k: 'flip', s: `g${g}.${r}`, c }); return c; }));
      if (board.length === 5) st.hands.forEach((h, g) => evs.push({ t: n * 400 + 400, k: 'chips', g, n: st.bets[g] * 3 * settleHoldem(h, dealer, board) }));
      playGuests(id, evs, end);
    } else playGuests(id, st.hands.map((h, g) => ({ t: 0, k: 'chips', g, n: st.bets[g] * settleBlackjack(h, dealer) })), end);
    st.hands = null;
  }
  // la table est libre (ni joueur assis, ni donne en cours) et quelqu'un la regarde : les clients jouent entre eux
  function idleTables(now) {
    for (const [id, st] of tableState) {
      if (!TABLES[id].guests.length) continue;
      const T = TABLES[id], place = seatSpots.get(id), busy = place && (place.tag || (seat.id && seat.to === spots.find((o) => o.id === ID + id).pose));
      if (busy) { st.next = now + 5000; continue; }
      if (st.next === Infinity) st.next = now + 5000; // le joueur vient de se lever
      if (now < st.next || Math.hypot(P.x - T.x, P.z - T.z) > 13) continue;
      tableEvents(id, [{ k: 'clear' }]);
      const r = (id === 'poker' ? roundHoldem : roundBlackjack)(T.guests.length, rint);
      playGuests(id, r.evs, now + 900);
      st.next = now + 900 + r.end + 5000;
    }
  }
  function stepTables(now) {
    idleTables(now);
    for (const [id, st] of tableState) {
      st.tweens = st.tweens.filter((tw) => {
        if (now < tw.t0) return true;
        if (tw.run) { tw.run(); return false; }
        const fresh = !tw.on; tw.on = true;
        if (fresh && tw.s) { if (VIP) onSound(tw.flip ? 'flip' : 'card', TABLES[id].x, TABLES[id].z); else onSound(tw.flip ? 'retourne' : 'carte', tw.grp.position.x, tw.grp.position.z, tw.s[0] === 'g' ? 0.5 : 1); }
        const k = Math.min(1, (now - tw.t0) / tw.dur), e = k * k * (3 - 2 * k);
        if (tw.flip) {
          const mesh = tw.grp.children[0];
          tw.grp.scale.x = tw.k0 * Math.abs(Math.cos(k * Math.PI)) || 0.01; // la carte se retourne sur sa longueur
          if (k >= 0.5 && !tw.done) { tw.done = true; cards.show(mesh, tw.flip); st.shown.set(tw.s, tw.flip); }
        } else {
          tw.grp.visible = true;
          tw.grp.position.lerpVectors(tw.from, tw.to, e);
          tw.grp.position.y += Math.sin(k * Math.PI) * 0.06;
        }
        if (k >= 1) { if (tw.k0) tw.grp.scale.x = tw.k0; if (tw.gone) scene.remove(tw.grp); if (tw.c) st.shown.set(tw.s, tw.c); return false; }
        return true;
      });
    }
  }
  // les places des tables et de la borne des caisses, pour les noms au-dessus
  const seatSpots = new Map([...(BA ? [['baccara', { x: BA.x, z: BA.z, tag: null, tagY: 2.1 }]] : []), ['blackjack', { x: BJ.x, z: BJ.z, tag: null, tagY: 2.1 }], ['poker', { x: HE.x, z: HE.z, tag: null, tagY: 2.1 }], ['cases', { x: VIP ? -8.3 : 6, z: -17.5, tag: null, tagY: 3.0 }]]);

  // =============================================================== nord : tableau des scores et caisses
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 1024; boardCanvas.height = 480;
  const boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 8;
  const bg = new THREE.Group(); scene.add(bg); // au sous-sol : plus petit, sur le mur ouest, en face de celui des cartes
  if (VIP) { bg.scale.setScalar(0.62); bg.rotation.y = Math.atan2(6, 1.8); bg.position.set(-22.45, 0.3, 1.1); bg.translateZ(19.75 * 0.62); }
  box(7.4, 3.6, 0.2, M.black, 0, 4.4, -19.75, bg);
  add(new THREE.PlaneGeometry(7, 3.28), new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false }), 0, 4.4, -19.63, bg);
  box(7.6, 0.08, 0.3, M.gold, 0, 6.24, -19.7, bg); box(7.6, 0.08, 0.3, M.gold, 0, 2.56, -19.7, bg);
  spot({ id: 'board', kind: 'board', title: 'Classement', ...(VIP ? { x: -22.45, z: 1.1, reach: 3.6, stand: { x: -19.6, z: 0.2, yaw: Math.atan2(6, 1.8) } } : { x: 0, z: -19.7, reach: 9, stand: { x: 0, z: -13, yaw: 0 } }), ready: true });
  // cabine des caisses (vitrée, néons cyan)
  const KX = VIP ? -8.3 : 6, kg = new THREE.Group(); kg.position.set(KX, 0, -17.5); scene.add(kg);
  box(3, 0.2, 2.4, M.marbleB, 0, 0.1, 0, kg);
  const kGlass = std({ color: '#e6f0ee', transparent: true, opacity: 0.12, roughness: 0.02, metalness: 0.6 });
  for (const [x, z, w, d] of [[0, -1.15, 3, 0.06], [-1.47, 0, 0.06, 2.4], [1.47, 0, 0.06, 2.4]]) box(w, 2.6, d, kGlass, x, 1.5, z, kg);
  for (const [x, z] of [[-1.47, -1.15], [1.47, -1.15], [-1.47, 1.15], [1.47, 1.15]]) box(0.06, 2.6, 0.06, M.neonCyan, x, 1.5, z, kg);
  const crate = std(wood(0.6, 0.6));
  for (const [dx, dz, s] of [[-0.6, -0.3, 0.55], [0.3, -0.4, 0.7], [0.8, 0.4, 0.45], [-0.3, 0.5, 0.4]]) {
    box(s, s, s, crate, dx, 0.2 + s / 2, dz, kg).rotation.y = dx * 2;
    box(s + 0.02, 0.06, s + 0.02, M.gold, dx, 0.2 + s * 0.7, dz, kg).rotation.y = dx * 2;
  }
  place(sign('CAISSES', VIP ? '25 € · 100 € · 500 €' : '0,50 € · 2 € · 10 €', '#33e6ff', 2.4, 0.62), KX, 3.25, -16.3);
  solid(KX, -17.5, 1.6, 1.3);
  spot({ id: ID + 'cases', kind: 'cases', title: 'Caisses', x: KX, z: -17.5, reach: 3, stand: { x: KX, z: -15, yaw: 0 }, pose: { x: KX, y: 1.65, z: -15.4, yaw: 0, pitch: 0.02 }, ready: true });
  put(HOTEL + 'ArmChair_01.glb', VIP ? [[7.4, 0, -18, 0.3], [9.4, 0, -18, -0.3]] : [[-4.5, 0, -16.5, Math.PI / 6], [-6.5, 0, -16.5, -Math.PI / 6]]);
  put(HOTEL + 'potted_plant_02.glb', (VIP ? [2, 4, 6, 9, 11, 13, 15] : [2, 8, 12, 16]).map((i) => { const [x, z] = OUTLINE[i], d = Math.hypot(x, z + 2); return [x - x / d * 1.05, 0, z - (z + 2) / d * 1.05]; }));
  if (!VIP) piece('bouquet', [4, 10, 14].map((i) => { const [x, z] = OUTLINE[i], d = Math.hypot(x, z + 2); return [x - x / d * 1.05, 0, z - (z + 2) / d * 1.05]; }));

  function setBoard(rows, sortLabel) {
    const g = boardCanvas.getContext('2d'), Wd = 1024, Hd = 480;
    g.fillStyle = '#0b0610'; g.fillRect(0, 0, Wd, Hd);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd34d'; g.font = '700 40px ' + SERIF; g.textAlign = 'left'; g.fillText('CLASSEMENT', 28, 38);
    g.fillStyle = '#c9b6e0'; g.font = '800 22px Nunito, sans-serif'; g.textAlign = 'right'; g.fillText('trié par ' + sortLabel, Wd - 28, 40);
    const cols = [[28, 'left', '#'], [70, 'left', 'Joueur'], [440, 'right', 'Capital'], [575, 'right', 'Misé'], [725, 'right', 'Gain net'], [845, 'right', 'ROI'], [996, 'right', 'Statut']];
    g.font = '800 20px Nunito, sans-serif'; g.fillStyle = '#8f7aa8';
    for (const [x, a, t] of cols) { g.textAlign = a; g.fillText(t, x, 88); }
    rows.slice(0, 8).forEach((r, i) => {
      const y = 130 + i * 44;
      if (i % 2 === 0) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(16, y - 21, Wd - 32, 42); }
      g.font = '900 24px Nunito, sans-serif';
      g.textAlign = 'left'; g.fillStyle = i === 0 ? '#ffd34d' : '#fff'; g.fillText(String(i + 1), 28, y);
      g.fillStyle = r.color || '#fff'; g.beginPath(); g.arc(84, y, 9, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.fillText(r.name.slice(0, 18), 102, y);
      g.textAlign = 'right';
      g.fillText(fmt(r.capital), 440, y);
      g.fillStyle = '#c9b6e0'; g.fillText(fmt(r.wagered), 575, y);
      g.fillStyle = r.net > 0 ? '#5dff9a' : r.net < 0 ? '#ff6b7f' : '#fff'; g.fillText(fmt(r.net), 725, y); g.fillText(fmtPct(r.roi), 845, y);
      g.fillStyle = r.status === 'fortune' ? '#ffd34d' : r.status === 'sec' ? '#ff6b7f' : '#c9b6e0'; g.font = '800 20px Nunito, sans-serif';
      g.fillText(STATUS_LABEL[r.status] || '', 996, y);
    });
    if (!rows.length) { g.textAlign = 'center'; g.fillStyle = '#8f7aa8'; g.font = '800 26px Nunito, sans-serif'; g.fillText('Personne pour l\'instant', Wd / 2, 240); }
    boardTex.needsUpdate = true;
  }

  // =============================================================== l'ascenseur entre les deux étages
  // portes de laiton gravées dans un cadre de marbre noir, un étage lumineux au-dessus, un lecteur de carte à droite
  {
    const [x, z, ry] = VIP ? [0, 15.8, Math.PI] : [9, -19.8, 0], g = new THREE.Group(), at = local(x, z, ry); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const doorTex = canvasTex(512, 1024, (q, w, h) => {
      const gr = q.createLinearGradient(0, 0, w, 0); for (const [k, c] of [[0, '#6d4d22'], [0.3, '#b48a47'], [0.55, '#8a6530'], [0.8, '#c39a55'], [1, '#6d4d22']]) gr.addColorStop(k, c);
      q.fillStyle = gr; q.fillRect(0, 0, w, h); q.strokeStyle = 'rgba(45,26,8,.75)'; q.lineWidth = 5; q.strokeRect(26, 26, w - 52, h - 52);
      for (let k = 0; k < 9; k++) { q.beginPath(); q.arc(w, h * 0.46, 60 + k * 46, Math.PI / 2, Math.PI * 1.5); q.stroke(); } // éventail art déco, complet quand les deux portes se touchent
      for (let k = -4; k <= 4; k++) { const a = Math.PI + k * 0.33; q.beginPath(); q.moveTo(w + Math.cos(a) * 60, h * 0.46 + Math.sin(a) * 60); q.lineTo(w + Math.cos(a) * 428, h * 0.46 + Math.sin(a) * 428); q.stroke(); }
    });
    for (const s of [-1, 1]) { const d = add(new THREE.PlaneGeometry(0.98, 2.5), std({ map: doorTex, metalness: 0.7, roughness: 0.34 }), s * 0.495, 1.27, 0.17, g); if (s > 0) { d.scale.x = -1; d.material.side = THREE.DoubleSide; } }
    box(0.012, 2.5, 0.02, M.black, 0, 1.27, 0.172, g);
    for (const s of [-1, 1]) { box(0.28, 2.86, 0.34, M.marbleB, s * 1.14, 1.43, 0.13, g); box(0.03, 2.56, 0.36, M.gold, s * 0.995, 1.28, 0.14, g); }
    box(2.56, 0.5, 0.36, M.marbleB, 0, 2.79, 0.13, g); box(2.62, 0.05, 0.42, M.gold, 0, 3.06, 0.14, g);
    const s = sign(VIP ? 'RETOUR AU CASINO' : 'SALON VIP', VIP ? 'niveau 0' : 'niveau −1 · sur présentation de la carte', '', 1.7, 0.38); s.position.set(0, 2.79, 0.33); g.add(s);
    box(0.12, 0.26, 0.05, M.black, 1.14, 1.25, 0.32, g); box(0.07, 0.015, 0.02, basic(VIP ? '#ffe2ae' : '#8fd0a0'), 1.14, 1.31, 0.348, g); box(0.075, 0.07, 0.02, M.gold, 1.14, 1.2, 0.348, g);
    solid(...at(0, 0.1), 1.3, 0.25, ry);
    const [sx, sz] = at(0, 2.2);
    spot({ id: 'lift', kind: 'lift', title: VIP ? 'Remonter au casino' : 'Salon VIP (sous-sol)', x, z, reach: 3.2, stand: { x: sx, z: sz, yaw: ry }, ready: true });
  }
  if (VIP) { // coin salon au sud-ouest : deux canapés face à face autour d'une table basse
    put(HOTEL + 'sofa_02.glb', [[-9.4, 0, 9.7, 0], [-9.4, 0, 13.1, Math.PI]]); solid(-9.4, 9.7, 1.1, 0.5); solid(-9.4, 13.1, 1.1, 0.5);
    add(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 48), M.marbleB, -9.4, 0.44, 11.4); add(new THREE.TorusGeometry(0.62, 0.02, 8, 60), M.gold, -9.4, 0.44, 11.4).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.1, 0.3, 0.42, 32), M.brass, -9.4, 0.21, 11.4); put(MD + 'wine_bottles_01.glb', [[-9.4, 0.465, 11.4, 0.6]]); round(-9.4, 11.4, 0.62);
  }

  // =============================================================== les gens : croupiers, barman, clients
  const gens = createGens(scene, model, Math.min(4, renderer.capabilities.getMaxAnisotropy()), gfx.people);
  {
    const nom = (id) => (VIP ? PERSONNEL[id] || null : id);
    const who = (id, code, clips, x, z, ry, o = {}) => pending.push(gens.add({ id: nom(id), code, clips, x, z, ry, ...o }));
    const look = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const NAVY = [1.6, 2.4, 5], GREY = [5, 5, 5.4], BROWN = VIP ? [5, 3.4, 2.2] : [2.4, 1.1, 1.5], WINE = [2.6, 0.85, 1];
    const TALK = ['parle', 'ecoute'], IDLE = ['attend', 'patiente', 'regarde'], SEAT = ['assis', 'attable2'], TABLE = ['attable', 'attable2'];
    // croupiers derrière leur table, face aux joueurs
    const dealer = (id, code, T, u) => { const [x, z] = T.at(u, 0), [tx, tz] = T.at(-2, 0); who(id, code, ['attend', 'patiente'], x, z, look(x, z, tx, tz)); round(x, z, 0.25); };
    dealer('edouard', 'm005', BJ, 0.5); dealer('victoria', 'f014', HE, 1.0); dealer('marcel', 'm020', FULL, 0.5); if (BA) dealer('eugenie', 'f016', BA, 0.5);
    { const [x, z] = rlAt(0.3, 2.2); who('anselme', 'm016', IDLE, x, z, RL.ry, { y: 0.25 }); }
    { const [x, z] = [BAR.x + 1.5, BAR.z + 0.15]; who('gaspard', 'm025', IDLE, x, z, look(x, z, BAR.x + 9, BAR.z + 0.4)); }
    // clients assis
    FULL.chairs.slice(0, 3).forEach(([x, , z, ry], k) => who(['josiane', 'raymond', 'sylvie'][k], ['f010', 'm008', 'f016'][k], TABLE, x, z, ry));
    [['nadia', BJ.chairs[0], 'f020', NAVY], ['karim', BJ.chairs[3], 'm015'], ['bernard', HE.chairs[0], 'm008', WINE], ['chloe', HE.chairs[1], 'f022']].forEach(([id, [x, , z, ry], code, suit]) => who(id, code, TABLE, x, z, ry, { suit }));
    for (const [id, u, v, code, suit] of [['apolline', 2.1, 3.5, 'f016', NAVY], ['hubert', 0.9, 4.7, 'm005', GREY]]) { const [x, z] = rlAt(u, v), [tx, tz] = rlAt(0.3, 3.4); who(id, code, IDLE, x, z, look(x, z, tx, tz), { y: 0.25, suit }); }
    const bar = around(BAR.x, BAR.z, 3.3, 11, 0.15);
    for (const [id, k, code] of [['manon', 2, 'f022'], ['thierry', 3, 'm015'], ['lucien', 8, 'm008']]) { const [x, z] = bar[k]; who(id, code, SEAT, x, z, look(x, z, BAR.x, BAR.z), { y: STOOL * 0.9 - SEAT_H }); }
    GUESTS.forEach((i, k) => { const m = screens.get(ID + 'slot' + i), d = 0.85; const id = ['ginette', 'patrick', 'solange', 'mehdi', 'oceane', 'robert', 'monique', 'jeanregis', 'clara'][k]; m.who = nom(id); who(id, ['f015', 'm016', 'f020', 'm015', 'f010', 'm020', 'f016', 'm008', 'f014'][k], TABLE, m.x + Math.sin(m.ry) * d, m.z + Math.cos(m.ry) * d, m.ry + Math.PI, { y: STOOL * 0.85 - SEAT_H, suit: [null, GREY, null, null, null, BROWN, null, GREY, NAVY][k] }); });
    for (const [id, k, code] of [['helene', 5, 'f020'], ['fabrice', 7, 'm020']]) { const [x, , z, ry] = chairs[k]; who(id, code, k === 5 ? TABLE : SEAT, x, z, ry, { suit: k === 5 ? WINE : BROWN }); }
    for (const [id, k, code] of [['constance', 15, 'f016'], ['philippe', 16, 'm005']]) { const s = rSeats[k]; who(id, code, SEAT, s.x, s.z, s.yaw + Math.PI, { y: s.y, suit: code === 'm005' ? NAVY : null }); }
    if (VIP) {
      cabaret.people((...a) => who(null, ...a), look, { NAVY, GREY, BROWN, WINE, TALK, IDLE, SEAT, TABLE });
    } else {
    // deux couples qui discutent debout
    for (const [x, z, a, id1, one, id2, two] of [[-4.2, 9.6, 0.5, 'jade', 'f022', 'bruno', 'm015'], [2.6, -12.5, 2.2, 'diane', 'f015', 'olivier', 'm008']]) {
      const dx = Math.sin(a) * 0.45, dz = Math.cos(a) * 0.45;
      who(id1, one, TALK, x - dx, z - dz, a); who(id2, two, [...TALK].reverse(), x + dx, z + dz, a + Math.PI, { suit: BROWN }); round(x, z, 0.6);
    }
    // Cabaret Le Velours : le trio de la revue, et deux spectateurs (le troisième fauteuil est celui du joueur)
    ['f015', 'f022', 'f020'].forEach((code, k) => { const [x, z] = stAt(...PLACES[k]); who(null, code, ['attend'], x, z, STAGE.ry, { y: STAGE.y, dance: true, i3: k - 1 }); });
    [[0, 'm008', NAVY], [3, 'm015', GREY]].forEach(([k, code, suit]) => { const [x, , z, ry] = cabaret.chairs[k]; who(null, code, SEAT, x, z, ry, { suit, focus: (v) => v.set(STAGE.x, STAGE.y + 1.45, STAGE.z) }); });
    // deux vrais joueurs du salon, avec leur accord : Nicolas, qui chante ses morceaux, et Didier, qui ne rentre jamais
    for (const [id, code, x, z, tx, tz] of [['nicolas', 'm030', -3.5, 13.3, -0.6, 15], ['didier', 'm031', 3.7, 12.9, 0.8, 15.2]]) { who(id, code, IDLE, x, z, look(x, z, tx, tz), { solo: true, greets: 4, free: true }); round(x, z, 0.28); }
    // l'hôtesse et la sécurité à l'entrée, deux copains devant la grande roue, une habituée devant le classement
    for (const [id, code, x, z, tx, tz, suit, greets] of [['ines', 'f015', 1.05, 19.4, 0, 24, WINE, 5.5], ['moussa', 'm016', -2.5, 17.2, 0, 22, [0.7, 0.7, 0.8], 3],
      ['nico', 'm015', 2.9, 6.1, 1.2, 2, null, 0], ['samir', 'm020', 3.75, 5.5, 1.2, 2, NAVY, 0], ['rose', 'f010', -1.7, -18, 0, -19.7, null, 2.6]]) { who(id, code, IDLE, x, z, look(x, z, tx, tz), { suit, greets, free: true }); round(x, z, 0.28); }
    // les promeneurs et la serveuse sur la boucle des allées
    const loop = new THREE.CatmullRomCurve3([[-2.6, 7.9], [-6.2, 5.6], [-9, 2], [-9.2, -2], [-9.7, -8], [-8.6, -13.6], [-3, -16.4], [3.6, -15], [4.7, -10.4], [6.8, -5.6], [8.4, 0], [8.2, 5], [4, 7.8]].map(([x, z]) => V(x, 0, z)), true);
    loop.arcLengthDivisions = 600;
    for (const [id, code, at, side, suit] of [['margaux', 'f014', 0, 0.45, WINE], ['antoine', 'm016', 26, -0.45, NAVY], ['yasmine', 'f020', 45, 0.45, GREY], ['lea', 'f014', 13, -0.45, [0.6, 0.6, 0.7]]]) { const body = { cx: 0, cz: 99, r: 0.25 }; colliders.push(body); pending.push(gens.add({ id, greets: id === 'lea' ? 2.6 : 0, code, clips: ['marche', 'attend'], path: loop, at, side, body, suit })); }
    }
  }
  // les bornes des clients : un lancer de temps en temps, quand on est assez près pour le voir
  let guestSpin = 0;
  function stepGuests(now) {
    if (now < guestSpin) return;
    guestSpin = now + 1100;
    const near = GUESTS.map((i) => screens.get(ID + 'slot' + i)).filter((o) => !o.anim && now > (o.rest || 0) && Math.hypot(P.x - o.x, P.z - o.z) < 12), m = near[rint(near.length)];
    if (!m) return;
    m.rest = now + 4500 + Math.random() * 3000; // le temps de voir le résultat
    const res = spinSlots(m.machine, 10, m.machine.coins[0], rint);
    spinMachine(m.id, res, { onDone: () => { if (m.who && Math.random() < (res.total > 10 ? 0.6 : 0.1)) onReact(m.who, res.total > 10); } });
  }

  // ---------- moins de dessins : le décor fixe est réuni, les détails des bornes et les meubles sont posés en série
  if (grouped) {
    scene.updateMatrixWorld(true);
    mergeStatic(scene, bake);
    if (!VIP) { M.neonGold.color.multiplyScalar(2.4); lampMat.color.multiplyScalar(3); } // gorges et spots brillent vraiment (halo) ; pas pendant le calcul de la lumière, qui a ses propres puissances
  }

  // ---------- reflets : la salle éclairée et meublée est photographiée en son centre et sert d'environnement
  const posed = Promise.all(pending);
  let settled = false;
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  // les matières se compilent toutes à la fois, sur plusieurs fils, dès que la salle est montée et pendant que les fichiers arrivent ;
  // laissées au premier dessin, elles passeraient une par une en bloquant tout (près de 10 s). Vers une image, comme au vrai dessin :
  // c'est une autre version de chaque matière que vers l'écran
  const compile = async () => {
    if (!alive) return;
    const old = renderer.getRenderTarget(), t0 = performance.now(); renderer.setRenderTarget(cubeRT);
    try { renderer.compile(scene, camera); } finally { renderer.setRenderTarget(old); }
    while (alive && performance.now() - t0 < 15000 && renderer.info.programs.some((p) => !p.isReady())) await new Promise((ok) => setTimeout(ok, 25));
  };
  studio.then(compile);
  Promise.all([posed, bake.loaded, studio]).then(compile).then(() => {
    if (!alive) { cubeRT.dispose(); return; }
    const eye = new THREE.CubeCamera(0.1, 60, cubeRT); eye.position.set(-6, 2.4, 6); scene.add(eye); if (grouped) crowd.update(eye, true); eye.update(renderer, scene); scene.remove(eye);
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(cubeRT.texture);
    envRT.dispose(); envRT = env; scene.environment = env.texture; scene.environmentIntensity = 1; pm.dispose(); cubeRT.dispose();
    settled = true;
  });
  // la salle est prête quand ses images et ses modèles sont arrivés, envoyés à la carte graphique et ses matières compilées ;
  // 40 s au plus : sur une connexion très lente, on entre avec ce qu'on a
  const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), born = performance.now(), late = () => performance.now() - born > 40000;
  (async () => {
    for (let calm = 0; alive && calm < 3 && !late(); await nap(60)) calm = settled && LOADS.done >= LOADS.total ? calm + 1 : 0;
    if (!alive) return;
    const seen = new Set(); let t0 = performance.now();
    scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) for (const k in m) if (m[k] && m[k].isTexture && !m[k].isRenderTargetTexture && m[k].image && (m[k].image.complete ?? true) && m[k].image.width) seen.add(m[k]); });
    for (const t of seen) { renderer.initTexture(t); if (performance.now() - t0 > 30) { await nap(0); if (!alive) return; t0 = performance.now(); } }
    await compile();
    if (!alive) return;
    lit = true; step(0, null, null);
    filed.aim(0, 0, 1e-9); composer.render(); filed.aim(0, 0, 0); // le flou est prêt avant la première course
    ready = true;
    setTimeout(() => { if (alive) gens.refine(); }, 1500);
  })();

  // ---------- caméra et marche
  const P = { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: 0 };
  function collide() {
    for (let pass = 0; pass < 2; pass++) for (const c of colliders) {
      const wx = P.x - c.cx, wz = P.z - c.cz;
      if (c.r) { const d = Math.hypot(wx, wz) || 1e-4, m = c.r + R; if (d < m) { P.x = c.cx + wx / d * m; P.z = c.cz + wz / d * m; } continue; }
      let u = wx * c.c - wz * c.s, v = wx * c.s + wz * c.c; // dans le repère de la boîte
      const du = u - Math.max(-c.hw, Math.min(c.hw, u)), dv = v - Math.max(-c.hd, Math.min(c.hd, v)), d2 = du * du + dv * dv;
      if (d2 >= R * R) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; u += du * k; v += dv * k; }
      else if (c.hw - Math.abs(u) < c.hd - Math.abs(v)) u = (u < 0 ? -1 : 1) * (c.hw + R); // centre dans la boîte : par le côté le plus proche
      else v = (v < 0 ? -1 : 1) * (c.hd + R);
      P.x = c.cx + u * c.c + v * c.s; P.z = c.cz - u * c.s + v * c.c;
    }
  }
  const fwd = () => ({ x: -Math.sin(P.yaw), z: -Math.cos(P.yaw) });
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);

  // la marche (les mêmes briques que les Backrooms) : une seule phase décide du bruit des pas et du balancement de la tête
  const stride = stridePhase({ walk: 1.7, run: 2.1 }), head = camLife(), streak = runBlur(); // environ deux pas par seconde, trois en courant
  let still = 0, kick = 0;
  function step(dt, move, look) {
    const x0 = P.x, z0 = P.z;
    if (look) { P.yaw -= look.dx; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - look.dy)); }
    if (move && (move.f || move.s)) {
      const f = fwd(), len = Math.hypot(move.f, move.s) || 1, sp = (move.run ? RUN : WALK) * dt / Math.max(1, len);
      P.x += (f.x * move.f - f.z * move.s) * sp;
      P.z += (f.z * move.f + f.x * move.s) * sp;
      collide();
    }
    const gone = Math.hypot(P.x - x0, P.z - z0), running = gone > 4.5 * dt;
    if (gone && stride.add(gone, running)) onFoot(ground(P.x, P.z), running);
    if (gone) still = 0; else if (still < 0.5 && (still += dt) >= 0.5) { stride.land(); stride.add(1.1); } // arrêté : le prochain pas viendra vite
    const h = head.step(dt, { who: level, yaw: P.yaw, pitch: P.pitch, moving: gone > 0, running, air: false, steps: stride.at(), tired: 0 }, { bob: life('bob'), sway: 0, breath: life('breath'), kick: life('kick') });
    kick = h.fov;
    const f = streak.step(dt, running, !move, P.yaw, P.pitch, life('blur'));
    filed.aim(f[0], f[1], f[2] / RADIAL * RUN / 48 / 2); // pose de 1/48 s ; la profondeur de l'image fait le reste
    stepRoulette(dt);
    stepCabaret(dt);
    rwheel.rotation.z = -RLS.wheelA; rball.visible = !!RLS.ball; if (RLS.ball) rball.position.set(-1.2 + Math.sin(RLS.ball.a) * 0.52 * RLS.ball.r, 1.13 + 0.012 * Math.max(0, RLS.ball.r - 0.74) / 0.3, -Math.cos(RLS.ball.a) * 0.52 * RLS.ball.r);
    if (RLS.phase === 'bets') { const t = performance.now(); for (const m of matChips) if (!m.o.visible && t > m.at) m.o.visible = true; }
    // la grande roue : elle ralentit jusqu'à la case tirée, un téton claque à chaque case
    if (W.dur) {
      W.t = Math.min(1, W.t + dt / W.dur);
      W.angle = W.from + (W.to - W.from) * easeOut(W.t);
      const slice = Math.floor(W.angle / STEP);
      if (slice !== W.lastSlice) { W.lastSlice = slice; onTick && onTick(); }
      W.blink += dt;
      if (W.t >= 1) { W.dur = 0; const d = W.done; W.done = null; d && d(); }
    } else W.blink += dt * 0.25;
    spinner.rotation.z = W.angle;
    const ph = Math.floor(W.blink * 6) % 2;
    if (ph !== W.ph) { W.ph = ph; bulbs.forEach((b, i) => { b.material = (i + ph) % 2 ? bulbOn : bulbOff; }); }
    stepScreens(performance.now());
    stepTables(performance.now());
    stepGuests(performance.now());
    // assis à une borne : la caméra glisse jusque devant l'écran (et revient quand on se lève)
    if (seat.id || seat.k > 0) {
      const real = Math.min(0.4, (performance.now() - (seat.last || 0)) / 1000); // vrai temps écoulé : même durée sur un PC lent
      seat.k = Math.max(0, Math.min(1, seat.k + (seat.id ? real : -real) / 0.45));
      if (!seat.id && seat.k === 0) seat.to = null;
    }
    seat.last = performance.now();
    if (seat.to && seat.k > 0) {
      const k = seat.k * seat.k * (3 - 2 * seat.k), T = seat.to, mix = (a, b) => a + (b - a) * k;
      camera.position.set(mix(P.x, T.x), mix(EYE + h.y, T.y), mix(P.z, T.z));
      camera.rotation.set(mix(P.pitch, T.pitch), mix(P.yaw, T.yaw), 0);
    } else {
      camera.position.set(P.x + Math.cos(P.yaw) * h.x, EYE + h.y, P.z - Math.sin(P.yaw) * h.x);
      camera.rotation.set(P.pitch + h.pitch, P.yaw, h.roll);
    }
    lens();
    if (grouped) crowd.update(camera);
    gens.step(dt, P, camera, beat);
    if (!lit) return;
    bloom.strength = HALO * gfx.halo; bloom.enabled = gfx.halo > 0 && life('halo') > 0;
    composer.render();
  }
  // assis, la barre de commandes couvre le bas de l'image (`inset`, en pixels) : si elle mord sur ce qu'il faut voir (les `low`
  // premiers dixièmes de l'image, sur `wide` fois sa hauteur), on élargit le champ et on remonte l'image, au lieu de cacher les cartes
  const FOV = 70;
  let inset = 0, lensKey = '';
  function lens() {
    const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight, T = seat.to, k = T ? seat.k * seat.k * (3 - 2 * seat.k) : 0;
    let s = 1, up = 0;
    if (k && T.low) {
      const free = Math.max(0.2, 1 - inset / h);
      s = Math.max(0.3, Math.min(1, free / T.low, w / h / T.wide));
      up = (1 - s) / 2 - Math.max(0, free - T.low * s) / 2 * Math.min(1, (1 - s) * 5);
      s = 1 + (s - 1) * k; up *= k;
    }
    const key = `${w} ${h} ${s.toFixed(4)} ${up.toFixed(4)} ${kick.toFixed(2)}`;
    if (key === lensKey) return;
    lensKey = key; camera.aspect = w / h; camera.fov = 2 * Math.atan(Math.tan((FOV + kick) * Math.PI / 360) / s) * 180 / Math.PI;
    if (up) camera.setViewOffset(w, h, 0, up * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  // s'asseoir face à l'écran d'une borne : à 70 cm, les yeux un peu sous l'écran
  const seat = { id: null, k: 0, to: null };
  function sit(id) {
    const m = screens.get(id); if (!m) return;
    P.x = m.stand.x; P.z = m.stand.z; P.yaw = m.ry; P.pitch = -0.1;
    seat.id = id; seat.to = m.seatPose;
  }
  function stand() { seat.id = null; }
  // s'asseoir ailleurs qu'à une borne (gradins de la roulette) : P reste debout dans l'allée, la caméra monte à sa place
  function sitAt(pose, standAt) {
    if (standAt) { P.x = standAt.x; P.z = standAt.z; P.yaw = standAt.yaw || 0; P.pitch = 0; }
    seat.id = 'pose'; seat.to = pose;
  }

  // le lieu de jeu le plus proche dans le regard
  function nearest() {
    const f = fwd();
    let best = null, bd = Infinity;
    for (const s of spots) {
      const dx = s.x - P.x, dz = s.z - P.z, d = Math.hypot(dx, dz);
      if (d > s.reach || (d > 0.01 && (dx * f.x + dz * f.z) / d < 0.35)) continue;
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  // la personne qu'on regarde, à portée de voix ; aim : à quel point on la vise (1 = en plein dessus)
  function nearestPerson() {
    const f = fwd(); let best = null, bs = 0.9;
    for (const p of gens.people) {
      if (!p.id) continue;
      const dx = p.root.position.x - P.x, dz = p.root.position.z - P.z, d = Math.hypot(dx, dz); if (d > 2.9 || d < 0.1) continue;
      const aim = (dx * f.x + dz * f.z) / d - d * 0.012; if (aim > bs) { bs = aim; best = p; }
    }
    return best && { id: best.id, aim: bs };
  }
  function teleport(s) {
    P.x = s.stand.x; P.z = s.stand.z; P.yaw = s.stand.yaw;
    P.pitch = s.kind === 'board' ? 0.32 : s.kind === 'wheel' ? 0.22 : s.kind === 'slots' ? -0.1 : 0;
    collide();
  }

  function resize() {
    const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();
  function fit() {
    const pr = Math.min(devicePixelRatio || 1, gfx.def);
    gens.setQuality(gfx.people); if (cabaret.setQuality) cabaret.setQuality(gfx.people);
    salle.set({ mirror: VIP ? 0 : gfx.mirror, shade: VIP ? 0 : gfx.shade, edges: gfx.edges }); // le salon VIP garde son image d'origine
    renderer.setPixelRatio(pr); composer.setPixelRatio(pr); resize();
  }
  fit();

  function dispose() {
    alive = false;
    removeEventListener('resize', resize);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose(); }
    });
    envRT.dispose(); composer.dispose(); salle.dispose(); filed.dispose(); bake.dispose();
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
  }

  return {
    spots, step, nearest, nearestPerson, camera, teleport, setInset: (px) => { inset = px; }, near: { bar: BAR, stage: VIP ? { x: 0, z: (RUN_WAY.z0 + RUN_WAY.z1) / 2, half: 9 } : STAGE, slots: CABINETS }, level, ground, speakers: VIP ? [[0, 2], [0, -12], [BAR.x, BAR.z], [PIT.x, PIT.z], [RL.x - 2, RL.z + 4], [-13, -11], [0, 13]] : [[STAGE.x, STAGE.z], [WHEEL.x, WHEEL.z], [BAR.x, BAR.z], [PIT.x, PIT.z], [RL.x - 2, RL.z + 4], [-3, -13], [0, 15]], cheer, setBeat: (b) => { heardBeat = b; }, setBoard, dispose, canvas: renderer.domElement, pos: P,
    setMineBet: (id, bet) => { const m = screens.get(id); if (m && m.mine) { m.mine.setBet(bet); m.lastPaint = 0; } },
    spinMachine, machineKind: (id) => (screens.get(id) && screens.get(id).mine ? 'mine' : 'fruits'), setOccupant, sit, sitAt, stand, tableEvents: (id, evs) => ((id[0] === 'v') === VIP ? tableEvents(VIP ? id.slice(1) : id, evs) : 0), settleBet: (id, a, b) => { if (!VIP) settleBet(id, a, b); }, shownCards: (id) => tableState.get(VIP ? id.slice(1) : id).shown,
    // où tombe à l'écran un point du tapis (u, v) d'une table, en pixels ; slotAt : la place d'une carte
    tableScreen, slotAt: (id, s) => { const k = VIP ? id.slice(1) : id; return TABLES[k].slot(s, tableState.get(k)); },
    machineIds: () => [...screens.keys()], seatIds: () => [...screens.keys(), ...[...seatSpots.keys()].map((k) => ID + k)],
    bake, gens, scene, posed, get settled() { return settled; }, get ready() { return ready; }, get progress() { return 0.8 * (LOADS.done - first.done) / Math.max(110, LOADS.total - first.total) + (settled ? 0.15 : 0); }, // 110 : à peu près ce que demande la grande salle lamps: { down: DOWN, sconces, art: artLamps, hung, clouds: CLOUDS }, // lu par tools/casino-lumiere.html
    info: renderer.info, get move() { return { kick, x: camera.position.x - P.x, y: camera.position.y - EYE, roll: camera.rotation.z, blur: filed.enabled ? filed.motion.z : 0, steps: stride.at() }; },
    // les réglages de l'image (valeurs de vie-lieu.js), changés en cours de jeu : seules les matières des gens se recompilent
    setGfx(v) { gfx = v; fit(); }, setRoulette, rouletteSpin, show: cabaret, get rouletteBusy() { return !!RLS.spin; },
    spinWheelTo, get wheelBusy() { return !!W.dur; },
  };
}
