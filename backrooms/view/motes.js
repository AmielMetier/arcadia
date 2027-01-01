// La poussière en suspension : des grains autour de l'œil, dans une boîte qui se referme sur elle-même (le nuanceur les
// ramène du côté opposé quand on avance : rien à calculer ici), éclairés par la lumière cuite de l'endroit et par la lampe
// torche. Et les étincelles des Tuyauteries : une gerbe qui tombe d'une lampe qui grésille.
import * as THREE from '../../shared/vendor/three/three.module.min.js';

const BOX = new THREE.Vector3(9, 3, 9);
const SPARKS = 26;

export function createMotes(n) {
  const rnd = (k) => Float32Array.from({ length: n * k }, Math.random);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(rnd(3), 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(rnd(4), 4));
  const u = {
    uBake: { value: null },
    uBakeScale: { value: new THREE.Vector2() },
    uBakeTint: { value: new THREE.Color() },
    uBakeTint2: { value: new THREE.Color() },
    uCam: { value: new THREE.Vector3() },
    uBox: { value: BOX.clone() },
    uFloorY: { value: 0 },
    uTime: { value: 0 },
    uH: { value: 720 },
    uK: { value: 1 },
    uLampPos: { value: new THREE.Vector3() },
    uLampDir: { value: new THREE.Vector3(0, 0, -1) },
    uLamp: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute vec4 aR;
uniform sampler2D uBake;
uniform vec2 uBakeScale;
uniform vec3 uBakeTint;
uniform vec3 uBakeTint2;
uniform vec3 uCam;
uniform vec3 uBox;
uniform float uFloorY;
uniform float uTime;
uniform float uH;
uniform float uK;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform float uLamp;
varying vec3 vC;
void main() {
  // chaque grain dérive lentement, à son pas
  vec3 q = position * uBox + vec3(sin(uTime * 0.11 + aR.x * 6.28), sin(uTime * 0.17 + aR.y * 6.28) * 0.5 - uTime * 0.015 * aR.z, cos(uTime * 0.13 + aR.y * 6.28)) * 0.35;
  vec3 o = vec3(uCam.x, uFloorY + uBox.y * 0.5, uCam.z);
  vec3 w = mod(q - o + uBox * 0.5, uBox) - uBox * 0.5 + o;
  vec2 L = texture2D(uBake, w.xz * uBakeScale).rb;
  vec3 lv = w - uLampPos;
  float ld = length(lv);
  float cone = smoothstep(0.9, 0.98, dot(lv / ld, uLampDir)) * uLamp / (1.0 + ld * ld * 0.12);
  vec4 mv = viewMatrix * vec4(w, 1.0);
  float d = -mv.z;
  // ni collé à l'œil, ni au loin (où il n'aurait plus qu'un pixel qui scintille)
  float a = smoothstep(0.35, 0.9, d) * (1.0 - smoothstep(2.6, 4.4, d)) * (0.35 + 0.65 * aR.w);
  float s = 0.0042 * (0.5 + aR.z) * uH * projectionMatrix[1][1] * 0.5 / max(d, 0.1);
  // (plus petit qu'un pixel et demi : il pâlit au lieu de rétrécir)
  gl_PointSize = max(s, 1.5);
  vC = ((uBakeTint * L.x + uBakeTint2 * L.y) * 0.22 + vec3(1.0, 0.93, 0.8) * cone * 1.6) * a * uK * min(1.0, s * s / 2.25);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `varying vec3 vC;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vC * (1.0 - smoothstep(0.2, 1.0, r)), 1.0);
}`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  // la gerbe : chaque étincelle suit sa parabole, rebondit une fois au sol et s'éteint
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: SPARKS * 3 }, () => Math.random() * 2 - 1), 3));
  const su = { uAt: { value: new THREE.Vector3() }, uT: { value: 9 }, uDrop: { value: 2.2 }, uH: u.uH };
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: su,
    vertexShader: `uniform vec3 uAt;
uniform float uT;
uniform float uDrop;
uniform float uH;
varying vec3 vC;
void main() {
  float r = fract(position.x * 7.3 + position.z * 3.1);
  float t = max(uT - r * 0.18, 0.0);
  vec3 v = vec3(position.x * 1.1, 0.4 + position.y * 0.9, position.z * 1.1);
  float y = v.y * t - 4.9 * t * t;
  if (y < -uDrop) y = -uDrop + abs(sin((t - 0.6) * 9.0)) * 0.12 * r;
  vec4 mv = viewMatrix * vec4(uAt + vec3(v.x * t, y, v.z * t), 1.0);
  float life = 1.0 - smoothstep(0.45 + r * 0.4, 0.7 + r * 0.5, t);
  vC = mix(vec3(3.0, 0.9, 0.2), vec3(6.0, 4.6, 2.8), exp(-t * 4.0)) * life * step(0.001, t);
  gl_PointSize = clamp(0.022 * uH * projectionMatrix[1][1] * 0.5 / max(-mv.z, 0.2), 2.5, 13.0);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: mat.fragmentShader,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }));
  sparks.frustumCulled = false;
  sparks.visible = false;

  return {
    points,
    sparks,
    // une gerbe en (x, y, z), qui tombe de drop mètres
    burst(x, y, z, drop) {
      su.uAt.value.set(x, y, z);
      su.uDrop.value = drop;
      su.uT.value = 0;
      sparks.visible = true;
    },
    get glow() {
      return su.uT.value < 0.35 ? 1 - su.uT.value / 0.35 : 0; // l'éclair au départ de la gerbe
    },
    at: su.uAt.value,
    update(dt, time, lines, k, cam, bake, floorY, ceil, air) {
      points.visible = k > 0;
      if (sparks.visible && (su.uT.value += dt) > 1.5) sparks.visible = false;
      u.uH.value = lines;
      if (!points.visible) return;
      geo.setDrawRange(0, Math.round(n * Math.min(1, k)));
      u.uTime.value = time;
      cam.getWorldPosition(u.uCam.value);
      u.uFloorY.value = floorY;
      u.uBox.value.y = ceil;
      for (const key of ['uBake', 'uBakeScale', 'uBakeTint', 'uBakeTint2']) u[key].value = bake[key].value;
      u.uLampPos.value.copy(air.uLampPos.value);
      u.uLampDir.value.copy(air.uLampDir.value);
      u.uLamp.value = air.uLamp.value;
    },
  };
}
