// Interface de Bastion Clash (navigateur uniquement).
// Modèles faits dans Blender (tools/jeux3d/bastion.py → bastion/models/pieces.bin). Tant qu'ils ne sont pas chargés, ou si le
// fichier manque, les formes simples de three3d.js et synth3d.js restent en place.
'use strict';

let PIECES3D = null;
let reflets3D = null;
const matPieces3D = new Map();

// Petit studio (ciel clair, sol sombre, deux panneaux de lumière) photographié une fois : ce que reflètent le métal et les cristaux
function studioReflets() {
  if (reflets3D || !threeRenderer) return reflets3D;
  const sc = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  const p = dome.geometry.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = clamp(p.getY(i) / 50 * 0.5 + 0.5, 0, 1), a = k > 0.5 ? 0.55 + (k - 0.5) * 0.7 : 0.16 + k * 0.3; col.set([a * 0.94, a, a * 1.1], i * 3); }
  dome.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); sc.add(dome);
  for (const [x, y, z, l] of [[-22, 26, -16, 3.4], [24, 18, 14, 1.4]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(l, l * 0.96, l * 0.88), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); }
  const g = new THREE.PMREMGenerator(threeRenderer);
  reflets3D = g.fromScene(sc, 0.02).texture;
  g.dispose(); dome.geometry.dispose(); dome.material.dispose();
  return reflets3D;
}

function matPiece3D(nom, color, op = 1, teinte = null) {
  const c = nom === 'equipe' ? color : (nom === 'teinte' || nom === 'accent' || nom === 'cx') ? (teinte || '#ffffff') : '#ffffff';
  const key = `${nom}|${c}|${op}`;
  let m = matPieces3D.get(key);
  if (m) return m;
  const envMap = studioReflets();
  if (nom === 'lueur') m = new THREE.MeshBasicMaterial({ vertexColors: true });
  else if (nom === 'cristal' || nom === 'cx') m = new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: 0.12, metalness: 0.1, envMap, envMapIntensity: 1.1, emissive: nom === 'cx' ? c : SYNTH_CRYSTAL, emissiveIntensity: 0.34, flatShading: false });
  else if (nom === 'accent') m = new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: 0.3, metalness: 0.1, emissive: c, emissiveIntensity: 0.75 });
  else {
    const [rough, metal, env] = { equipe: [0.36, 0.1, 0.3], metal: [0.36, 0.62, 0.9], verre: [0.1, 0.2, 1] }[nom] || [0.82, 0.02, 0.1];
    m = new THREE.MeshStandardMaterial({ vertexColors: true, color: c, roughness: rough, metalness: metal, envMap, envMapIntensity: env });
  }
  if (op < 1) { m.transparent = true; m.opacity = op; }
  m.userData.shared = true;
  matPieces3D.set(key, m);
  return m;
}

// Un modèle prêt à poser, ou null s'il n'existe pas. mats : matières déjà faites (Spectre camouflé)
function piece3D(nom, color, { op = 1, teinte = null, mats = null } = {}) {
  const L = PIECES3D && PIECES3D[nom];
  if (!L) return null;
  return Pieces.build(THREE, L, (m) => (mats ? mats(m) : matPiece3D(m, color, op, teinte)), op === 1);
}

function batiment3D(kind, grp, body, color, op) {
  const P = piece3D(kind, color, { op });
  if (!P) return false;
  body.add(P.grp);
  const u = grp.userData, p = P.parts;
  if (p.tour) u.turret = p.tour;
  if (p.tourne) u.rotPart = p.tourne;
  if (p.piston) u.piston = p.piston;
  if (p.balise) u.beacon = p.balise;
  return true;
}

function unite3D(kind, grp, color) {
  let mats = null;
  if (kind === 'spectre') {   // matières à lui : il devient translucide quand il est camouflé
    const M = {};
    mats = (n) => { if (!M[n]) { M[n] = matPiece3D(n, color).clone(); M[n].transparent = true; M[n].userData = {}; } return M[n]; };
    grp.userData.cloakMats = M;
  }
  const P = piece3D(kind, color, { mats });
  if (!P) { delete grp.userData.cloakMats; return false; }
  if (grp.userData.cloakMats) grp.userData.cloakMats = Object.values(grp.userData.cloakMats);
  const u = grp.userData, p = P.parts;
  if (p.tour) u.turret = p.tour;
  if (p.pieds) { u.stabilizers = p.pieds; p.pieds.visible = false; }
  if (p.charge) { p.charge.visible = false; u.cargoMin = p.charge; u.cargoGas = p.gaz || p.charge; }
  if (p.gaz) p.gaz.visible = false;
  if (p.soudure) { p.soudure.visible = false; u.weldGlow = p.soudure; }
  grp.add(P.grp);
  if (!UNITS[kind].mech) u.walkBody = P.grp;
  return true;
}

if (window.Pieces && window.THREE) {
  Pieces.load(THREE, `models/pieces.bin?v=${document.currentScript ? new URL(document.currentScript.src).searchParams.get('v') || 1 : 1}`).then((L) => {
    PIECES3D = L;
    for (const M of [bldMeshes3D, unitMeshes3D]) { for (const o of M.values()) disposeObject3D(o); M.clear(); }   // refaits à l'image suivante
    if (threeReady) setupThreeMapScenery(activeMapId);
  }).catch((e) => console.warn('Modèles 3D :', e.message));
}
