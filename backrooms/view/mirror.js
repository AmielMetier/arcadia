// La pièce vue dans une surface plane et mouillée (l'eau des Poolrooms, une flaque, un sol poli) : une caméra en miroir
// sous ce plan, dont le plan proche est ce plan (rien de ce qui est dessous n'y entre). Une seule image par vue, que l'eau
// et les sols lisent à l'endroit de chaque pixel ; ses étages flous (mipmaps) servent aux surfaces moins lisses.
import * as THREE from '../../shared/vendor/three/three.module.min.js';

// partagés par l'eau (water.js) et par les sols (baked de scene.js) : l'image, en service ou non, le point du monde ->
// sa place dans l'image, la hauteur du plan
export const mirrorU = {
  uRefl: { value: null },
  uReflOn: { value: 0 },
  uReflM: { value: new THREE.Matrix4() },
  uReflY: { value: 0 },
};

const N = new THREE.Vector3(0, 1, 0);
const cam = new THREE.PerspectiveCamera();
const size = new THREE.Vector2();
const eye = new THREE.Vector3();
const O = new THREE.Vector3();
const look = new THREE.Vector3();
const tgt = new THREE.Vector3();
const rot = new THREE.Matrix4();
const plane = new THREE.Plane();
const cl = new THREE.Vector4();
const q = new THREE.Vector4();
let rt = null;

// y : la hauteur du plan ; hide : ce qui ne s'y voit pas ; lines : la hauteur de l'image, en pixels
export function renderMirror(renderer, scene, camera, y, hide, lines) {
  mirrorU.uReflOn.value = 0;
  camera.updateMatrixWorld();
  eye.setFromMatrixPosition(camera.matrixWorld);
  if (!lines || eye.y < y + 0.05) return false;
  renderer.getDrawingBufferSize(size);
  const w = Math.max(64, Math.round((lines * size.x) / Math.max(1, size.y)));
  if (!rt || rt.width !== w || rt.height !== lines) {
    if (rt) rt.dispose();
    rt = new THREE.WebGLRenderTarget(w, lines, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  }
  O.set(eye.x, y, eye.z);
  // (la méthode de Reflector.js de three.js : position et visée réfléchies, le haut aussi)
  cam.position.subVectors(O, eye).reflect(N).negate().add(O);
  rot.extractRotation(camera.matrixWorld);
  look.set(0, 0, -1).applyMatrix4(rot).add(eye);
  tgt.subVectors(O, look).reflect(N).negate().add(O);
  cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(N);
  cam.lookAt(tgt);
  cam.near = camera.near;
  cam.far = camera.far;
  cam.updateMatrixWorld();
  cam.projectionMatrix.copy(camera.projectionMatrix);
  mirrorU.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  // plan proche oblique (Lengyel) : le plan de la surface
  plane.setFromNormalAndCoplanarPoint(N, O).applyMatrix4(cam.matrixWorldInverse);
  cl.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const e = cam.projectionMatrix.elements;
  q.set((Math.sign(cl.x) + e[8]) / e[0], (Math.sign(cl.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  cl.multiplyScalar(2 / cl.dot(q));
  e[2] = cl.x;
  e[6] = cl.y;
  e[10] = cl.z + 1 - 0.003;
  e[14] = cl.w;
  const was = hide.map((o) => o.visible);
  for (const o of hide) o.visible = false;
  const old = renderer.getRenderTarget();
  mirrorU.uRefl.value = null; // (les sols la lisent : pas pendant qu'on la dessine)
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.setRenderTarget(old);
  hide.forEach((o, i) => (o.visible = was[i]));
  mirrorU.uRefl.value = rt.texture;
  mirrorU.uReflY.value = y;
  mirrorU.uReflOn.value = 1;
  return true;
}
