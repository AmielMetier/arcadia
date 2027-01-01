// L'image du casino, aux deux étages et dans toutes les qualités (toujours le même chemin : en changer ferait recompiler
// chaque matière et figerait le jeu). Chaque effet se règle (set : valeurs de vie-lieu.js) et se coupe (life) :
//   1. la salle vue de sous le sol, en miroir, que le marbre et le parquet relisent (reflets ; grande salle) ;
//   2. la salle, bords lissés (jusqu'à 4 échantillons par pixel) ;
//   3. les ombres de contact, sous les pieds, les meubles et dans les angles, tirées de la seule
//      profondeur de l'image (grande salle) ;
//   4. en courant, le flou de course (RunBlur, le même calcul que les Backrooms).
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { Pass, FullScreenQuad } from '../../shared/vendor/three/jsm/postprocessing/Pass.js';
import { life } from './vie-lieu.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const DEPTH = `
uniform sampler2D tDepth; uniform mat4 proj, projInv;
vec3 at(vec2 uv) { vec4 p = projInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
const quad = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));

export class SallePass extends Pass {
  constructor(scene, camera) {
    super(); this.needsSwap = false; this.scene = scene; this.camera = camera; this.opt = { mirror: 0.5, shade: 14, edges: 4 };
    const half = { type: THREE.HalfFloatType };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.ao2 = this.ao.clone();
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { ...half, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.under = new THREE.PerspectiveCamera(); this.under.rotation.order = 'YXZ';
    // lus par la matière du sol (casino3d.js)
    this.floor = { mirrorMap: { value: this.mirror.texture }, mirrorAt: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 } };
    const cam = { tDepth: { value: this.main.depthTexture }, proj: { value: camera.projectionMatrix }, projInv: { value: camera.projectionMatrixInverse } };
    this.calc = quad(`varying vec2 vUv; uniform vec2 px; uniform float taps; ${DEPTH}
      void main() {
        vec3 p = at(vUv);
        if (-p.z > 45.0) { gl_FragColor = vec4(1.0); return; }
        vec3 l = p - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - p, d = p - at(vUv - vec2(0.0, px.y)), u = at(vUv + vec2(0.0, px.y)) - p;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
        float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0;
        const float R = 0.55; float reach = min(proj[1][1] * R / -p.z * 0.5, 0.22), aspect = px.x / px.y;
        for (int i = 0; i < 14; i++) {
          if (float(i) >= taps) break;
          float k = (float(i) + 0.5) / taps, a = turn + float(i) * 2.39996;
          vec3 v = at(vUv + vec2(cos(a) * aspect, sin(a)) * reach * k * k) - p; float q = dot(v, v), f = max(1.0 - q / (R * R), 0.0);
          sum += f * f * max(dot(v, n) - 0.012 + p.z * 0.0015, 0.0) / sqrt(q + 1e-4);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - sum / taps * 3.4, 0.0, 1.0)), 1.0);
      }`, { ...cam, px: { value: new THREE.Vector2() }, taps: { value: 14 } });
    this.blur = quad(`varying vec2 vUv; uniform vec2 dir; uniform sampler2D tAo; ${DEPTH}
      void main() {
        float z = at(vUv).z, s = 0.0, w = 0.0;
        for (int i = -4; i <= 4; i++) { vec2 q = vUv + dir * float(i); float k = exp(-float(i * i) * 0.09 - abs(at(q).z - z) * 9.0); s += texture2D(tAo, q).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / w), 1.0);
      }`, { ...cam, tAo: { value: null }, dir: { value: new THREE.Vector2() } });
    // l'ombre ne ternit pas ce qui brille (écrans, lampes) et reste un peu chaude, comme dans une salle aux murs clairs
    this.mix = quad(`varying vec2 vUv; uniform sampler2D tMain, tAo; uniform float shade;
      void main() {
        vec4 c = texture2D(tMain, vUv); float a = mix(mix(1.0, texture2D(tAo, vUv).r, shade), 1.0, smoothstep(0.9, 2.2, max(c.r, max(c.g, c.b))));
        gl_FragColor = vec4(c.rgb * pow(vec3(a), vec3(1.0, 1.08, 1.16)), 1.0);
      }`, { tMain: { value: this.main.texture }, tAo: { value: this.ao.texture }, shade: { value: 1 } });
  }
  // mirror, shade, edges : voir LEVELS de vie-lieu.js
  set(o) {
    const edges = this.opt.edges; Object.assign(this.opt, o);
    if (this.opt.edges !== edges) { this.main.samples = this.opt.edges; this.main.dispose(); } // refaite au prochain dessin
    if (this.w) this.setSize(this.w, this.h);
  }
  setSize(w, h) {
    this.w = w; this.h = h; this.main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2), m = this.opt.mirror || 0.01;
    this.ao.setSize(a, b); this.ao2.setSize(a, b); this.mirror.setSize(Math.ceil(w * m), Math.ceil(h * m));
    this.calc.material.uniforms.px.value.set(1 / a, 1 / b);
  }
  render(renderer, writeBuffer, readBuffer) {
    const { camera, under, scene } = this, auto = renderer.autoClear; renderer.autoClear = true;
    under.position.set(camera.position.x, -camera.position.y, camera.position.z); under.rotation.set(-camera.rotation.x, camera.rotation.y, 0);
    under.fov = Math.min(100, camera.fov * 1.08); under.aspect = camera.aspect; under.near = camera.near; under.far = 60; under.updateProjectionMatrix(); under.updateMatrixWorld();
    this.floor.mirrorOn.value = 0; // pas de lecture de l'image pendant qu'on la dessine
    this.floor.mirrorMap.value = null;
    const seen = this.opt.mirror > 0 && life('mirror') > 0;
    if (seen) { renderer.setRenderTarget(this.mirror); renderer.render(scene, under); }
    this.floor.mirrorMap.value = this.mirror.texture; this.floor.mirrorOn.value = seen ? 1 : 0;
    this.floor.mirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    renderer.setRenderTarget(this.main); renderer.render(scene, camera);
    const draw = (q, to) => { renderer.setRenderTarget(to); q.render(renderer); }, b = this.blur.material.uniforms, px = this.calc.material.uniforms.px.value;
    const taps = this.opt.shade * (life('shade') > 0 ? 1 : 0); this.calc.material.uniforms.taps.value = taps; this.mix.material.uniforms.shade.value = taps ? 1 : 0;
    if (taps) {
      draw(this.calc, this.ao);
      b.tAo.value = this.ao.texture; b.dir.value.set(px.x, 0); draw(this.blur, this.ao2);
      b.tAo.value = this.ao2.texture; b.dir.value.set(0, px.y); draw(this.blur, this.ao);
    }
    draw(this.mix, readBuffer);
    renderer.autoClear = auto;
  }
  dispose() { for (const t of [this.main, this.ao, this.ao2, this.mirror]) t.dispose(); for (const q of [this.calc, this.blur, this.mix]) { q.material.dispose(); q.dispose(); } }
}

// Le flou de course : chaque point file du chemin qu'il parcourt pendant la pose ; ce qui est proche file, ce qui est loin et le
// centre, où l'on va, restent nets. motion : x, y, le glissement du regard ; z, l'avancée pendant la pose, en demi-mètres (les deux
// en hauteurs d'image une fois à l'écran). À l'arrêt et au pas, la passe est éteinte : elle ne coûte rien.
export class RunBlur extends Pass {
  constructor(camera, tDepth) {
    super(); this.enabled = false; this.motion = new THREE.Vector3();
    this.quad = quad(`varying vec2 vUv; uniform sampler2D tMain; uniform vec3 motion; uniform float aspect; ${DEPTH}
      void main() {
        vec2 asp = vec2(aspect, 1.0), p = (vUv - 0.5) * 2.0 * asp, d = p * motion.z / -at(vUv).z + motion.xy; float len = length(d);
        d *= min(1.0, 0.035 / max(len, 1e-5)); d /= asp;
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 acc = vec3(0.0); // départ décalé d'un pixel à l'autre : pas de fantômes
        for (int i = 0; i < 8; i++) acc += texture2D(tMain, clamp(vUv + d * ((float(i) + j) / 8.0 - 0.5), 0.0, 1.0)).rgb;
        gl_FragColor = vec4(mix(texture2D(tMain, vUv).rgb, acc / 8.0, smoothstep(0.0005, 0.003, len)), 1.0);
      }`, { tMain: { value: null }, motion: { value: this.motion }, aspect: { value: 1 }, tDepth: { value: tDepth }, projInv: { value: camera.projectionMatrixInverse } });
  }
  setSize(w, h) { this.quad.material.uniforms.aspect.value = w / h; }
  aim(x, y, z) { this.motion.set(x, y, z); this.enabled = z > 0; }
  render(renderer, writeBuffer, readBuffer) {
    this.quad.material.uniforms.tMain.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
  dispose() { this.quad.material.dispose(); this.quad.dispose(); }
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
