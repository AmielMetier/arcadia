// Image de la grande salle en qualité haute, à la place d'un simple dessin :
//   1. la salle vue de sous le sol, en miroir, que le marbre et le parquet relisent (reflets) ;
//   2. la salle, bords lissés (4 échantillons par pixel) ;
//   3. les ombres de contact, sous les pieds, les meubles et dans les angles, tirées de la seule profondeur de l'image.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { Pass, FullScreenQuad } from '../../shared/vendor/three/jsm/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const DEPTH = `
uniform sampler2D tDepth; uniform mat4 proj, projInv;
vec3 at(vec2 uv) { vec4 p = projInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
const quad = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));

export class SallePass extends Pass {
  constructor(scene, camera) {
    super(); this.needsSwap = false; this.scene = scene; this.camera = camera;
    const half = { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.ao2 = this.ao.clone();
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { ...half, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.under = new THREE.PerspectiveCamera(); this.under.rotation.order = 'YXZ';
    // lus par la matière du sol (casino3d.js)
    this.floor = { mirrorMap: { value: this.mirror.texture }, mirrorAt: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 } };
    const cam = { tDepth: { value: this.main.depthTexture }, proj: { value: camera.projectionMatrix }, projInv: { value: camera.projectionMatrixInverse } };
    this.calc = quad(`varying vec2 vUv; uniform vec2 px; ${DEPTH}
      void main() {
        vec3 p = at(vUv);
        if (-p.z > 45.0) { gl_FragColor = vec4(1.0); return; }
        vec3 l = p - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - p, d = p - at(vUv - vec2(0.0, px.y)), u = at(vUv + vec2(0.0, px.y)) - p;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
        float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0;
        const float R = 0.55; float reach = min(proj[1][1] * R / -p.z * 0.5, 0.22), aspect = px.x / px.y;
        for (int i = 0; i < 14; i++) {
          float k = (float(i) + 0.5) / 14.0, a = turn + float(i) * 2.39996;
          vec3 v = at(vUv + vec2(cos(a) * aspect, sin(a)) * reach * k * k) - p; float q = dot(v, v), f = max(1.0 - q / (R * R), 0.0);
          sum += f * f * max(dot(v, n) - 0.012 + p.z * 0.0015, 0.0) / sqrt(q + 1e-4);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - sum / 14.0 * 3.4, 0.0, 1.0)), 1.0);
      }`, { ...cam, px: { value: new THREE.Vector2() } });
    this.blur = quad(`varying vec2 vUv; uniform vec2 dir; uniform sampler2D tAo; ${DEPTH}
      void main() {
        float z = at(vUv).z, s = 0.0, w = 0.0;
        for (int i = -4; i <= 4; i++) { vec2 q = vUv + dir * float(i); float k = exp(-float(i * i) * 0.09 - abs(at(q).z - z) * 9.0); s += texture2D(tAo, q).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / w), 1.0);
      }`, { ...cam, tAo: { value: null }, dir: { value: new THREE.Vector2() } });
    // l'ombre ne ternit pas ce qui brille (écrans, lampes) et reste un peu chaude, comme dans une salle aux murs clairs
    this.mix = quad(`varying vec2 vUv; uniform sampler2D tMain, tAo;
      void main() {
        vec4 c = texture2D(tMain, vUv); float a = mix(texture2D(tAo, vUv).r, 1.0, smoothstep(0.9, 2.2, max(c.r, max(c.g, c.b))));
        gl_FragColor = vec4(c.rgb * pow(vec3(a), vec3(1.0, 1.08, 1.16)), 1.0);
      }`, { tMain: { value: this.main.texture }, tAo: { value: this.ao.texture } });
  }
  setSize(w, h) {
    this.main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2);
    this.ao.setSize(a, b); this.ao2.setSize(a, b); this.mirror.setSize(a, b);
    this.calc.material.uniforms.px.value.set(1 / a, 1 / b);
  }
  render(renderer, writeBuffer, readBuffer) {
    const { camera, under, scene } = this, auto = renderer.autoClear; renderer.autoClear = true;
    under.position.set(camera.position.x, -camera.position.y, camera.position.z); under.rotation.set(-camera.rotation.x, camera.rotation.y, 0);
    under.fov = Math.min(100, camera.fov * 1.08); under.aspect = camera.aspect; under.near = camera.near; under.far = 60; under.updateProjectionMatrix(); under.updateMatrixWorld();
    this.floor.mirrorOn.value = 0; // pas de lecture de l'image pendant qu'on la dessine
    this.floor.mirrorMap.value = null;
    renderer.setRenderTarget(this.mirror); renderer.render(scene, under);
    this.floor.mirrorMap.value = this.mirror.texture; this.floor.mirrorOn.value = 1;
    this.floor.mirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    renderer.setRenderTarget(this.main); renderer.render(scene, camera);
    const draw = (q, to) => { renderer.setRenderTarget(to); q.render(renderer); }, b = this.blur.material.uniforms, px = this.calc.material.uniforms.px.value;
    draw(this.calc, this.ao);
    b.tAo.value = this.ao.texture; b.dir.value.set(px.x, 0); draw(this.blur, this.ao2);
    b.tAo.value = this.ao2.texture; b.dir.value.set(0, px.y); draw(this.blur, this.ao);
    draw(this.mix, readBuffer);
    renderer.autoClear = auto;
  }
  off() { this.floor.mirrorOn.value = 0; }
  dispose() { for (const t of [this.main, this.ao, this.ao2, this.mirror]) t.dispose(); for (const q of [this.calc, this.blur, this.mix]) { q.material.dispose(); q.dispose(); } }
}

// à mettre à la fin d'une matière de sol : `hard` (0 à 1) dit où le sol est poli, `wood` où c'est du parquet ; vBakeP : point du sol
export const MIRROR_HEAD = '\nuniform sampler2D mirrorMap; uniform mat4 mirrorAt; uniform float mirrorOn;';
export const mirrorEnd = (hard, wood) => `if (mirrorOn > 0.5 && ${hard} > 0.01) {
  vec4 mq = mirrorAt * vec4(vBakeP, 1.0); vec2 mu = mq.xy / mq.w; float lod = mix(1.0, 2.4, ${wood});
  vec2 mt = exp2(lod) / vec2(textureSize(mirrorMap, 0)) * 0.6; vec3 seen = vec3(0.0);
  seen += textureLod(mirrorMap, mu + mt * vec2(0.5, 1.0), lod).rgb + textureLod(mirrorMap, mu + mt * vec2(-1.0, 0.5), lod).rgb + textureLod(mirrorMap, mu + mt * vec2(-0.5, -1.0), lod).rgb + textureLod(mirrorMap, mu + mt * vec2(1.0, -0.5), lod).rgb;
  seen = min(seen * 0.25, vec3(6.0));
  float graze = 1.0 - clamp(normalize(vViewPosition).y * viewMatrix[1].y + dot(normalize(vViewPosition), vec3(viewMatrix[1].x, 0.0, viewMatrix[1].z)), 0.0, 1.0);
  float shine = mix(0.2 + 0.7 * pow(graze, 2.5), 0.07 + 0.5 * pow(graze, 3.0), ${wood}) * ${hard};
  outgoingLight = (outgoingLight - totalSpecular * ${hard}) * (1.0 - shine * 0.6) + seen * shine;
}
#include <opaque_fragment>`;
