// Lumière précalculée de la salle : au chargement, chaque spot du plafond est allumé seul, avec ses ombres, et ce qu'il
// éclaire du sol et des murs s'additionne dans des textures. Ensuite ces textures teintent les matières (baked) : de vraies
// ombres douces et des flaques de lumière, sans aucun calcul d'ombre pendant le jeu (les petites cartes graphiques suivent).
import * as THREE from '../../shared/vendor/three/three.module.min.js';

export function createBake(renderer, scene) {
  const surfaces = [];
  const mix = { value: 0 }; // 0 : pas encore calculé, 1 : lumière en place

  // une surface plane : origine o, axes u et v (vecteurs, longueur comprise), normale n ; w × h pixels ;
  // gain : ramène la lumière autour de 1 ; base : part de lumière indirecte ;
  // lift : distance de la caméra à la surface (ce qui dépasse est ignoré)
  function surface(o, u, v, n, w, h, { gain = 1, base = 0.1, lift = 0.3 } = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    const lu = u.length(), lv = v.length();
    const cam = new THREE.OrthographicCamera(-lu / 2, lu / 2, lv / 2, -lv / 2, 0, 0.6);
    const up = v.clone().normalize();
    cam.up.copy(up);
    cam.position.copy(o).addScaledVector(u, 0.5).addScaledVector(v, 0.5).addScaledVector(n, lift);
    cam.lookAt(cam.position.clone().sub(n));
    // lookAt fixe la droite de la caméra : u peut être à l'envers, on lit alors la texture dans l'autre sens
    const right = new THREE.Vector3().crossVectors(up, n).normalize();
    const flip = right.dot(u) < 0;
    const s = { rt, cam, uniforms: {
      bakeMap: { value: rt.texture }, bakeMix: mix, bakeGain: { value: gain }, bakeBase: { value: base },
      bakeO: { value: flip ? o.clone().add(u) : o.clone() },
      bakeU: { value: (flip ? u.clone().negate() : u.clone()).divideScalar(lu * lu) },
      bakeV: { value: v.clone().divideScalar(lv * lv) },
    } };
    surfaces.push(s);
    return s;
  }
  // fait lire la lumière d'une surface à une matière (d'après la place du point dans la salle)
  function baked(mat, s) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, s.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBakeP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBakeP = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBakeP; uniform sampler2D bakeMap; uniform float bakeMix, bakeGain, bakeBase; uniform vec3 bakeO, bakeU, bakeV;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
vec3 bakeL = texture2D(bakeMap, vec2(dot(vBakeP - bakeO, bakeU), dot(vBakeP - bakeO, bakeV))).rgb * bakeGain;
bakeL = bakeBase + (1.0 - bakeBase) * pow(bakeL, vec3(2.0)); // le carré marque les ombres
diffuseColor.rgb *= mix(vec3(1.0), bakeL, bakeMix);`)
        // le reflet des lampes ponctuelles ferait une boule blanche au sol : les reflets viennent de la salle photographiée
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.06;');
    };
    mat.customProgramCacheKey = () => 'bake';
    return mat;
  }

  // lights : [x, y, z, force] ; un spot par appel de step(), pour ne pas figer l'image
  let job = null;
  function start(lights, done) {
    const spot = new THREE.SpotLight('#ffffff', 60, 0, 1.0, 1, 1.6);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.radius = 5; spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02;
    spot.shadow.camera.near = 0.6; spot.shadow.camera.far = 14; spot.visible = false;
    scene.add(spot, spot.target);
    const casts = [];
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true; // sans lampe à ombres pendant le jeu, ça ne coûte rien
      if (o.userData.noCast) return;
      const m = [].concat(o.material)[0];
      if (!m.isMeshStandardMaterial || (m.transparent && m.opacity < 0.9)) return;
      casts.push(o);
    });
    job = { i: -1, lights, spot, casts, done, mat: new THREE.MeshLambertMaterial({ color: '#ffffff', blending: THREE.AdditiveBlending, side: THREE.DoubleSide }) };
  }
  function step() {
    if (!job) { if (mix.value > 0 && mix.value < 1) mix.value = Math.min(1, mix.value + 0.03); return; }
    const { spot, mat, casts, lights } = job, first = job.i < 0;
    const old = { bg: scene.background, env: scene.environment, fog: scene.fog, auto: renderer.autoClear, shadows: renderer.shadowMap.enabled, type: renderer.shadowMap.type };
    const lit = []; // les lampes du jeu et ce qui n'est que lumière (halos, néons) s'effacent pendant le calcul
    scene.traverse((o) => { if (o.visible && (o.isLight || o.isSprite || (o.isMesh && o.userData.glow)) && o !== spot) { lit.push(o); o.visible = false; } });
    scene.background = scene.environment = scene.fog = null; scene.overrideMaterial = mat; renderer.autoClear = false;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    for (const o of casts) o.castShadow = true;
    if (first) { // profondeur seule : ensuite, seule la surface visible reçoit chaque spot
      mat.colorWrite = false;
      renderer.setClearColor(0x000000, 1);
      for (const s of surfaces) { renderer.setRenderTarget(s.rt); renderer.clear(); renderer.render(scene, s.cam); }
      mat.colorWrite = true;
    } else {
      const [x, y, z, k = 1] = lights[job.i];
      spot.visible = true; spot.intensity = 60 * k; spot.position.set(x, y, z); spot.target.position.set(x, 0, z + 0.001); spot.target.updateMatrixWorld();
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // une carte d'ombre pour toutes les surfaces
      for (const s of surfaces) { renderer.setRenderTarget(s.rt); renderer.render(scene, s.cam); }
      renderer.shadowMap.autoUpdate = true;
    }
    renderer.setRenderTarget(null);
    for (const o of casts) o.castShadow = false;
    for (const o of lit) o.visible = true;
    spot.visible = false; scene.overrideMaterial = null;
    scene.background = old.bg; scene.environment = old.env; scene.fog = old.fog; renderer.autoClear = old.auto;
    renderer.shadowMap.enabled = old.shadows; renderer.shadowMap.type = old.type;
    if (++job.i >= lights.length) {
      const done = job.done;
      scene.remove(spot, spot.target); spot.dispose(); mat.dispose(); job = null;
      mix.value = 0.01; done && done();
    }
  }
  // une surface en image, pour la mise au point : document.body.append(__casino.casino.bake.view(0))
  const view = (k = 0) => {
    const { rt } = surfaces[k], { width: w, height: h } = rt, a = new Uint16Array(w * h * 4), c = document.createElement('canvas'); c.width = w; c.height = h;
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, a);
    const g = c.getContext('2d'), d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4, v = THREE.DataUtils.fromHalfFloat(a[(y * w + x) * 4]) * surfaces[k].uniforms.bakeGain.value * 127; d.data[o] = d.data[o + 1] = d.data[o + 2] = v; d.data[o + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  };
  return { view, surface, baked, start, step, get ready() { return mix.value === 1; }, finishFade: () => { mix.value = 1; }, dispose: () => surfaces.forEach((s) => s.rt.dispose()) };
}
