// Lumière précalculée de la salle : le sol, les murs et les plafonds sont éclairés dans Blender, rebonds compris
// (tools/casino-lumiere.py), et rangés dans trois images (tex/lumiere_*.webp). Le jeu les relit d'après la place du point
// dans la salle : ni attente à l'entrée, ni ombre à calculer. Où est chaque surface dans les images : bake-data.js.
import * as THREE from '../../shared/vendor/three/three.module.min.js';

// data : la table des images (bake-data.js, ou celle du sous-sol)
// mood : { image ou surface: [force, contraste, niveau qui ne bouge pas] }, retouche faite à la lecture (sans : images telles quelles)
export function createBake(LUMIERE, mood = {}) {
  const mix = { value: 0 }; // 0 : images pas encore là (lampes du jeu seules), 1 : lumière en place
  const surfaces = [], maps = {}, waits = [];
  const loader = new THREE.TextureLoader();
  for (const [name, m] of Object.entries(LUMIERE.maps)) {
    waits.push(new Promise((ok) => {
      maps[name] = loader.load(`tex/lumiere_${LUMIERE.pre || ''}${name}.webp?v=${LUMIERE.v}`, () => ok(true), undefined, () => ok(false));
    }));
    maps[name].colorSpace = THREE.SRGBColorSpace; maps[name].userData.gain = m.gain; maps[name].generateMipmaps = false; maps[name].minFilter = THREE.LinearFilter;
  }
  // toutes les images ou aucune : à moitié éclairée, la salle serait incohérente
  const loaded = Promise.all(waits).then((r) => { if (r.length && r.every(Boolean)) mix.value = 1; });

  // une surface plane : origine o, axes u et v (vecteurs, longueur comprise), normale n
  function surface(name, o, u, v, n) {
    const at = LUMIERE.rects[name], map = at && maps[at[0]];
    const s = { name, o, u, v, n, uniforms: {
      bakeMap: { value: map || null }, bakeMix: map ? mix : { value: 0 }, bakeGain: { value: map ? map.userData.gain : 1 },
      bakeMood: { value: new THREE.Vector3(...(mood[name] || (at && mood[at[0]]) || [1, 1, 1])) },
      bakeRect: { value: new THREE.Vector4(...(at ? at.slice(1) : [0, 0, 1, 1])) }, bakeO: { value: o },
      bakeU: { value: u.clone().divideScalar(u.lengthSq()) }, bakeV: { value: v.clone().divideScalar(v.lengthSq()) },
    } };
    surfaces.push(s);
    return s;
  }
  // fait lire la lumière d'une surface à une matière : elle remplace celle des lampes du jeu
  const baked = (mat, s) => light(mat, s, false);
  // la même chose pour des objets réunis (group.js), qui appartiennent à plusieurs surfaces : chaque sommet sait où lire (uvOf)
  const merged = (mat, s) => light(mat, s, true);
  const place = (s) => (LUMIERE.rects[s.name] || [''])[0]; // image où est rangée une surface
  const at = new THREE.Vector3();
  function uvOf(p, s) {
    const { bakeU, bakeV, bakeRect: { value: q } } = s.uniforms, k = (n) => Math.max(0, Math.min(1, n)); at.copy(p).sub(s.o);
    return [q.x + k(at.dot(bakeU.value)) * q.z, q.y + k(at.dot(bakeV.value)) * q.w];
  }
  function light(mat, s, byVertex) {
    mat.userData.bake = s;
    mat.onBeforeCompile = mat.userData.bakeHook = (sh) => {
      Object.assign(sh.uniforms, s.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vBakeP; ${byVertex ? 'attribute vec2 bakeUv; varying vec2 vBakeUv;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvBakeP = (modelMatrix * vec4(position, 1.0)).xyz; ${byVertex ? 'vBakeUv = bakeUv;' : ''}`);
      // lumière déjà là : inutile de calculer les lampes ponctuelles du jeu sur cette surface (la moitié de l'écran)
      if (mix.value === 1) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('NUM_POINT_LIGHTS', '0'));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vBakeP; uniform sampler2D bakeMap; uniform float bakeMix, bakeGain; uniform vec3 bakeO, bakeU, bakeV, bakeMood; uniform vec4 bakeRect; ${byVertex ? 'varying vec2 vBakeUv;' : ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
vec2 bakeAt = ${byVertex ? 'vBakeUv' : 'bakeRect.xy + clamp(vec2(dot(vBakeP - bakeO, bakeU), dot(vBakeP - bakeO, bakeV)), 0.0, 1.0) * bakeRect.zw'};
vec3 bakeL = texture2D(bakeMap, bakeAt).rgb * bakeGain;
if (bakeMood.y != 1.0) bakeL *= pow(max(dot(bakeL, vec3(0.3333)), 1e-4) / bakeMood.z, bakeMood.y - 1.0);
bakeL *= bakeMood.x;
float bakeRelief = pow(clamp(dot(normal, nonPerturbedNormal), 0.0, 1.0), 3.0); // le tissage reste visible
reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, bakeL * bakeRelief * diffuseColor.rgb * (1.0 - metalnessFactor), bakeMix);
reflectedLight.indirectDiffuse *= 1.0 - bakeMix;
reflectedLight.indirectSpecular *= mix(1.0, clamp(0.25 + dot(bakeL, vec3(0.5)), 0.0, 1.0), bakeMix); // pas de reflet clair au fond d'une ombre
// le reflet des lampes ponctuelles ferait une boule blanche : les reflets viennent de la salle photographiée
reflectedLight.directSpecular *= 0.06;`);
    };
    mat.customProgramCacheKey = () => 'bake' + mix.value + byVertex;
    return mat;
  }
  return { surface, baked, merged, place, uvOf, surfaces, loaded, get ready() { return mix.value === 1; }, dispose: () => Object.values(maps).forEach((t) => t.dispose()) };
}
