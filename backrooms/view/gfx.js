// Les effets de l'image, en un seul endroit : leurs réglages, partagés par toutes les matières (baked de scene.js) et
// par les passes plein écran, et de quoi en couper un pour voir ce qu'il apporte (gfxdebug.js, tools/bench-backrooms-image.mjs).
import * as THREE from '../../shared/vendor/three/three.module.min.js';

// les vues de diagnostic (uDbg) : dans l'ordre de la touche F10
export const VIEWS = ['image', 'normales', 'ombres de contact', 'brillance', 'lumière cuite', 'matières', 'miroir à 100 %'];

export const gfxU = {
  uDbg: { value: 0 },
};

// ce que chaque matière cuite montre quand uDbg n'est pas nul (à la toute fin de son shader)
export const DBG_GLSL = `
          if (uDbg > 0.5) {
            vec3 dbgC = vec3(0.0);
            if (uDbg < 1.5) dbgC = normalize((vec4(normal, 0.0) * viewMatrix).xyz) * 0.5 + 0.5;
            else if (uDbg < 2.5) dbgC = vec3(shape);
            else if (uDbg < 3.5) dbgC = vec3(bkDbgGloss);
            else if (uDbg < 4.5) dbgC = (uBakeTint * bk.r + uBakeTint2 * bk.b) * 2.0;
            else if (uDbg < 5.5) dbgC = 0.5 + 0.5 * cos(uDbgId * vec3(2.4, 3.7, 5.1) + vec3(0.0, 2.0, 4.0));
            gl_FragColor = vec4(dbgC, 1.0);
          }`;

// S : { vhs, scene, renderer, grade, floors(), reflect(), water() } ; rend de quoi couper, montrer et énumérer les effets
export function createGfx(S) {
  const U = S.vhs.uniforms;
  // pose v dans un uniforme et rend de quoi le remettre
  const swap = (u, v) => {
    const old = u.value;
    u.value = v;
    return () => (u.value = old);
  };
  const eachMat = (fn) => {
    const seen = new Set();
    S.scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) if (!seen.has(m)) seen.add(m), fn(m);
    });
  };
  // chaque effet : on(), est-il en service ici ; cut(), le coupe et rend de quoi le remettre
  const FX = {
    'étalonnage': { on: () => true, cut: () => (S.vhs.setGrade(), () => S.vhs.setGrade(S.grade)) },
    'halo': { on: () => U.uBloomOn.value > 0, cut: () => swap(U.uBloomOn, 0) },
    'flou de course': { on: () => U.uMotion.value.z > 0, cut: () => swap(U.uMotion, new THREE.Vector3()) },
    'air': { on: () => S.vhs.fogOn, cut: () => ((S.vhs.fogOn = false), () => (S.vhs.fogOn = true)) },
    'miroir d\'eau': { on: () => !!S.mirror() && S.mirror().value > 0, cut: () => (S.mirror() ? swap(S.mirror(), 0) : () => {}) },
    'relief': {
      on: () => true,
      cut() {
        const was = [];
        eachMat((m) => {
          if (m.bumpMap) was.push([m, m.bumpScale]), (m.bumpScale = 0);
          if (m.normalMap) was.push([m.normalScale, m.normalScale.x]), m.normalScale.set(0, 0);
        });
        return () => was.forEach(([m, k]) => (m.isVector2 ? m.set(k, k) : (m.bumpScale = k)));
      },
    },
    'reflets de lampes': {
      on: () => true,
      cut() {
        const was = [];
        eachMat((m) => {
          if (m.userData.specK) was.push([m.userData.specK, m.userData.specK.value]), (m.userData.specK.value = 0);
        });
        return () => was.forEach(([u, k]) => (u.value = k));
      },
    },
  };
  return {
    names: Object.keys(FX),
    active: (n) => FX[n].on(),
    cut: (n) => FX[n].cut(),
    reflect: S.reflect,
    // une vue de diagnostic : l'image brute des matières, sans brume, ni halo, ni courbe, ni grain
    view(v) {
      gfxU.uDbg.value = v;
      U.uRaw.value = v ? 1 : 0;
      S.vhs.raw = !!v;
    },
    passes: () => ['scène HDR 4x', S.mirror() && S.mirror().value > 0 && 'miroir', S.vhs.fogOn && 'air', U.uBloomOn.value > 0 && 'halo', U.uMotion.value.z > 0 && 'flou', 'ACES + étalonnage + bande'].filter(Boolean),
  };
}
