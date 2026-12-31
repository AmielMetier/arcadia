// Matières de ce que portent sur la tête les deux joueurs du salon (cheveux, lunettes), modelé par tools/casino-joueurs.py
// dans leur propre fichier (models/gens/m030.glb et m031.glb), sous le nom « <code>_coiffe ». La couleur des sommets donne mèches et ombres.
import * as THREE from '../../shared/vendor/three/three.module.min.js';

const KINDS = {
  cheveux: () => new THREE.MeshPhysicalMaterial({ color: '#241810', roughness: 0.55, vertexColors: true, sheen: 0.5, sheenRoughness: 0.4, sheenColor: '#6b4a33' }),
  court: () => new THREE.MeshStandardMaterial({ color: '#2a1f19', roughness: 0.65, vertexColors: true }),
  monture: () => new THREE.MeshStandardMaterial({ color: '#3a3029', metalness: 0.9, roughness: 0.3, vertexColors: true }),
  verre: () => new THREE.MeshStandardMaterial({ color: '#dfe8f0', transparent: true, opacity: 0.035, roughness: 0.04, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
};
const made = {};
export const coiffe = (name) => { const k = KINDS[name] ? name : 'cheveux'; return (made[k] ||= KINDS[k]()); };
