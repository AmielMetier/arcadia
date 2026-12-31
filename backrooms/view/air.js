// L'air d'une pièce, calculé d'après la profondeur de l'image et posé par-dessus la scène (vhs.setAir), au même format
// que la brume : dans l'alpha, l'ombre des coins, des plinthes et du dessous des tuyaux (occlusion ambiante, la lumière
// des néons vient de partout sauf de là) ; dans la couleur, la poussière qui renvoie la lumière cuite de l'endroit
// (rien là où il fait noir : les noirs restent noirs) et le faisceau de la lampe torche.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { gfxU } from './gfx.js';

const MAX = 20; // échantillons d'occlusion en Ultra
export function createAir() {
  const u = {
    tDepth: { value: null },
    uBake: { value: null },
    uBakeScale: { value: new THREE.Vector2() },
    uBakeTint: { value: new THREE.Color() },
    uBakeTint2: { value: new THREE.Color() },
    uInvProj: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uCam: { value: new THREE.Vector3() },
    uPx: { value: new THREE.Vector2() }, // hauteur et largeur d'un mètre à un mètre de l'œil, en part d'image
    uAoN: { value: 0 },
    uAoK: { value: 1 },
    uAoR: { value: 0.55 },
    uEdge: { value: 0.45 }, // la lumière qu'accroche le chanfrein des arêtes vives
    uHaze: { value: 0 },
    uBeam: { value: 0 },
    uLampPos: { value: new THREE.Vector3() },
    uLampDir: { value: new THREE.Vector3(0, 0, -1) },
    uLamp: { value: 0 },
    uFogDensity: { value: 0 },
    uFloorY: { value: 0 },
    uCeil: { value: 3 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
    fragmentShader: `uniform sampler2D tDepth;
uniform sampler2D uBake;
uniform vec2 uBakeScale;
uniform vec3 uBakeTint;
uniform vec3 uBakeTint2;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCam;
uniform vec2 uPx;
uniform float uAoN;
uniform float uAoK;
uniform float uAoR;
uniform float uEdge;
uniform float uHaze;
uniform float uBeam;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform float uLamp;
uniform float uFogDensity;
uniform float uFloorY;
uniform float uCeil;
varying vec2 vUv;
vec3 viewAt(vec2 uv) {
  vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0);
  return v.xyz / v.w;
}
void main() {
  vec3 p = viewAt(vUv);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // 1. l'occlusion (McGuire, « Scalable Ambient Obscurance ») : ce qui dépasse du plan de la surface, tout près
  float ao = 0.0;
  float fade = 1.0 - smoothstep(18.0, 30.0, -p.z);
  if (uAoN > 0.5 && fade > 0.0) {
    // la normale : de chaque côté, le voisin le plus proche en profondeur (pas de faux relief au bord d'un objet)
    vec2 tx = 1.0 / vec2(textureSize(tDepth, 0));
    vec3 r = viewAt(vUv + vec2(tx.x, 0.0)) - p;
    vec3 l = p - viewAt(vUv - vec2(tx.x, 0.0));
    vec3 t = viewAt(vUv + vec2(0.0, tx.y)) - p;
    vec3 b = p - viewAt(vUv - vec2(0.0, tx.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
    vec2 rad = min(uPx * uAoR / -p.z, vec2(0.2) * uPx / uPx.y);
    // (le rayon plafonné à l'écran : de tout près, on compare à ce qu'il couvre vraiment)
    float R = rad.y * -p.z / uPx.y;
    float R2 = R * R;
    float acc = 0.0;
    for (int i = 0; i < ${MAX}; i++) {
      if (float(i) >= uAoN) break;
      float k = (float(i) + 0.5) / uAoN;
      float a = float(i) * 2.39996 + j * 6.2832;
      vec3 v = viewAt(vUv + vec2(cos(a), sin(a)) * rad * sqrt(k)) - p;
      float vv = dot(v, v);
      float f = max(1.0 - vv / R2, 0.0);
      acc += f * f * max((dot(v, n) - 0.012 + p.z * 0.0012) / sqrt(vv + 0.0004), 0.0);
    }
    ao = 1.0 - exp(-acc / uAoN * 6.5 * uAoK);
    ao = min(ao, 0.85) * fade;
    // une arête vraie est toujours un peu cassée : sur un centimètre, elle prend la lumière. On la reconnaît à ses deux
    // voisins, tous deux en retrait du plan de la surface, mais tout proches (le vide derrière un objet ne compte pas)
    float eO = 0.012;
    vec2 eP = uPx * eO / -p.z;
    float eF = smoothstep(0.7, 1.6, eP.y / tx.y); // plus fine qu'un pixel : rien, pas de liseré qui scintille
    if (eF > 0.0 && uEdge > 0.0) {
      float e = 0.0;
      for (int i = 0; i < 2; i++) {
        vec2 o = i == 0 ? vec2(eP.x, 0.0) : vec2(0.0, eP.y);
        vec3 e1 = viewAt(vUv + o) - p;
        vec3 e2 = viewAt(vUv - o) - p;
        if (max(dot(e1, e1), dot(e2, e2)) < eO * eO * 16.0) e = max(e, -(dot(e1, n) + dot(e2, n)) / eO);
      }
      ao -= uEdge * smoothstep(0.25, 0.8, e) * eF * fade;
    }
  }
  // 2. la poussière en suspension, éclairée par les lampes de l'endroit
  vec3 hz = vec3(0.0);
  vec3 rd = (uCamWorld * vec4(p, 0.0)).xyz;
  float tS = length(rd);
  rd /= tS;
  if (uHaze > 0.0) {
    float tE = min(tS, 26.0);
    for (int i = 0; i < 9; i++) {
      float a = (float(i) + j) / 9.0;
      float t = tE * a * a;
      vec3 w = uCam + rd * t;
      vec2 L = max(texture2D(uBake, w.xz * uBakeScale).rb - 0.1, 0.0); // (la pénombre reste transparente)
      // plus vive sous les lampes que près du sol ; au loin, le noir la mange comme le reste
      float h = clamp((w.y - uFloorY) / uCeil, 0.0, 1.0);
      hz += (uBakeTint * L.x + uBakeTint2 * L.y) * mix(0.45, 1.25, h * h) * exp(-uFogDensity * uFogDensity * t * t) * a * 2.0;
    }
    hz *= uHaze * tE / 9.0;
  }
  // 3. la lampe torche : son faisceau dans cette poussière (échantillons serrés là où le regard la frôle)
  if (uLamp > 0.01 && uBeam > 0.0) {
    vec3 oc = uLampPos - uCam;
    float tc = dot(oc, rd);
    float hh = sqrt(max(dot(oc, oc) - tc * tc, 0.0) + 0.01);
    float a0 = atan(-tc, hh);
    float a1 = atan(min(tS, 24.0) - tc, hh);
    float acc = 0.0;
    for (int m = 0; m < 4; m++) {
      vec3 lv = uCam + rd * (tc + hh * tan(mix(a0, a1, (float(m) + j) / 4.0))) - uLampPos;
      lv /= max(length(lv), 0.001);
      acc += smoothstep(0.89, 0.978, dot(lv, uLampDir)) * 0.8775 / pow(1.1225 + 0.7 * dot(lv, rd), 1.5);
    }
    hz += vec3(1.0, 0.93, 0.8) * uLamp * uBeam * acc * (a1 - a0) / (hh * 4.0);
  }
  gl_FragColor = vec4(hz, ao);
}`,
    depthTest: false,
    depthWrite: false,
  });
  const lampT = new THREE.Vector3();
  return {
    u,
    // look : les réglages du lieu (LOOKS) ; q : ceux de la qualité (PRESETS) ; bake : la lumière cuite de l'étage
    update(cam, depth, { look, q, bake, floorY, ceil, fog, lamp, hazeOn }) {
      const dbg = gfxU.uDbg.value > 0;
      u.uAoN.value = q.ao;
      u.uHaze.value = hazeOn && q.haze && !dbg ? look.haze : 0;
      u.uBeam.value = hazeOn && q.haze && !dbg ? look.beam : 0;
      if (!u.uAoN.value && !u.uHaze.value && !u.uBeam.value) return null;
      u.uAoK.value = look.ao;
      u.uAoR.value = look.aoR || 0.55;
      u.tDepth.value = depth;
      for (const k of ['uBake', 'uBakeScale', 'uBakeTint', 'uBakeTint2']) u[k].value = bake[k].value;
      u.uInvProj.value.copy(cam.projectionMatrixInverse);
      u.uCamWorld.value.copy(cam.matrixWorld);
      u.uCam.value.setFromMatrixPosition(cam.matrixWorld);
      u.uPx.value.set(cam.projectionMatrix.elements[0] / 2, cam.projectionMatrix.elements[5] / 2);
      u.uFogDensity.value = fog;
      u.uFloorY.value = floorY;
      u.uCeil.value = ceil;
      lamp.getWorldPosition(u.uLampPos.value);
      lamp.target.getWorldPosition(lampT);
      u.uLampDir.value.subVectors(lampT, u.uLampPos.value).normalize();
      u.uLamp.value = Math.min(1.2, lamp.intensity / 17);
      return mat;
    },
  };
}
