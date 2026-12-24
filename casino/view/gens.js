// Les gens du casino : croupiers, barman et clients (avatars Microsoft Rocketbox allégés par tools/casino-personnages.py).
// Une personne = 20 os, une texture, une version de près et une de loin. L'animation ne tourne que pour ceux qu'on voit,
// au ralenti à mi-distance, et s'arrête au fond de la salle : les petites cartes graphiques suivent.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { clone } from '../../shared/vendor/three/SkeletonUtils.js';

const DIR = 'models/gens/', NEAR = 5.5, HALF = 9, STILL = 20;
const PACE = { m: 1.012, f: 1.214 }; // vitesse de la marche filmée, m/s

export function createGens(scene, loadModel, aniso = 4) {
  const files = { m: loadModel(DIR + 'hommes.glb'), f: loadModel(DIR + 'femmes.glb') };
  const mats = new Map(), people = [], loader = new THREE.TextureLoader();
  let frame = 0;
  // suit : couleur donnée aux tissus sombres du corps (r, g, b multiplicateurs), pour que deux clients du même modèle ne soient pas jumeaux
  function skin(code, suit) {
    const key = code + (suit || '');
    if (!mats.has(key)) {
      const map = mats.has(code) ? mats.get(code).map : loader.load(`${DIR}${code}.webp`); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = aniso;
      const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.78 });
      if (suit) {
        m.onBeforeCompile = (sh) => {
          sh.uniforms.suit = { value: new THREE.Vector3(...suit) };
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 suit;')
            .replace('#include <map_fragment>', `#include <map_fragment>
if (vMapUv.x < 0.406) diffuseColor.rgb *= mix(suit, vec3(1.0), smoothstep(0.03, 0.12, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));`);
        };
        m.customProgramCacheKey = () => 'costume';
      }
      mats.set(key, m);
    }
    return mats.get(key);
  }
  const blobGeo = new THREE.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })() });

  // p : { code, clips (joués l'un après l'autre), x, y, z, ry (cap du visage), suit (teinte du costume), path (promeneur), at (mètres parcourus au départ), body (obstacle qui le suit) }
  async function add(p) {
    const src = await files[p.code[0]]; if (!src) return;
    const root = clone(src), kill = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name !== p.code && o.name !== p.code + '_loin') { kill.push(o); return; }
      o.material = skin(p.code, p.suit); o.userData.noCast = !!p.path || o.name === p.code; // l'ombre se calcule sur la version de loin
      p[o.name === p.code ? 'near' : 'far'] = o;
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3); // assis, debout ou en marche : la même
    });
    for (const o of kill) o.removeFromParent();
    p.near.visible = false;
    root.position.set(p.x || 0, p.y || 0, p.z || 0); root.rotation.y = p.ry || 0; root.scale.setScalar(p.size || 1);
    p.root = root; p.mixer = new THREE.AnimationMixer(root); p.wait = 0; p.i = people.length;
    p.acts = p.clips.map((n) => p.mixer.clipAction(src.animations.find((a) => a.name === n)));
    p.k = 0; p.acts[0].play(); p.acts[0].time = (p.i * 2.3) % p.acts[0].getClip().duration; p.left = 8 + (p.i % 5) * 3;
    if (p.path) { p.len = p.path.getLength(); p.d = p.at || 0; const b = new THREE.Mesh(blobGeo, blobMat); b.position.y = 0.025; b.userData.noCast = b.userData.glow = true; root.add(b); }
    p.mixer.update(0); scene.add(root); people.push(p);
  }

  const a = new THREE.Vector3(), b = new THREE.Vector3();
  function walk(p, dt, P) {
    p.path.getPointAt((p.d / p.len) % 1, a); p.path.getPointAt(((p.d + 0.4) / p.len) % 1, b);
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n;
    // il s'arrête devant un joueur ou un autre promeneur, et repart quand la voie est libre
    const blocked = (x, z) => { const ox = x - p.root.position.x, oz = z - p.root.position.z; return Math.hypot(ox, oz) < 1.3 && ox * fx + oz * fz > 0.1; };
    const stop = blocked(P.x, P.z) || people.some((q) => q !== p && q.path && blocked(q.root.position.x, q.root.position.z));
    p.go = Math.max(0, Math.min(1, (p.go ?? 1) + (stop ? -dt : dt) * 3));
    p.d += PACE[p.code[0]] * p.go * dt;
    p.root.position.set(a.x + fz * p.side, 0, a.z - fx * p.side); // chacun sa file dans l'allée
    p.root.rotation.y = Math.atan2(fx, fz);
    if (p.body) { p.body.cx = p.root.position.x; p.body.cz = p.root.position.z; }
    p.acts[0].setEffectiveWeight(p.go); p.acts[1].setEffectiveWeight(1 - p.go); if (!p.acts[1].isRunning()) p.acts[1].play();
  }
  function step(dt, P, camera) {
    frame++;
    const cx = camera.position.x, cz = camera.position.z, e = camera.matrixWorld.elements, vx = -e[8], vz = -e[10];
    for (const p of people) {
      if (p.path) walk(p, dt, P);
      const dx = p.root.position.x - cx, dz = p.root.position.z - cz, d = Math.hypot(dx, dz);
      p.near.visible = d < NEAR; p.far.visible = !p.near.visible;
      p.wait += dt;
      if (d > STILL && !p.path) continue;
      if (d > 2 && dx * vx + dz * vz < 0) continue; // derrière la caméra
      if (d > HALF && (frame + p.i) % 4) continue;
      const t = Math.min(p.wait, 0.25); p.wait = 0;
      if (p.acts.length > 1 && !p.path && (p.left -= t) < 0) { // de temps en temps, un autre geste
        const from = p.acts[p.k]; p.k = (p.k + 1) % p.acts.length; const to = p.acts[p.k];
        to.reset().play(); from.crossFadeTo(to, 0.8); p.left = 7 + Math.random() * 9;
      }
      p.mixer.update(t);
    }
  }
  return { add, step, people };
}
