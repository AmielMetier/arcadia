// survival/view/peche.js — la pêche à l'écran : le fil de chaque pêcheur, le bouchon qui flotte, plonge et file, et la jauge de tension.
import * as THREE from '../../shared/vendor/three/three.module.min.js'; import { brancher } from './matieres.js'; import { objet } from './outils.js'; import { vague } from './eau.js'; import { ferre, combat } from '../engine/peche.js'; import { lerp } from '../engine/rng.js';
const N = 28, V = () => new THREE.Vector3();
/** x : { moi() id, fx, son, w, pris(), perdu() } */
export function creerPeche(scene, x) {
  const L = new Map(), m = brancher(new THREE.LineBasicMaterial({ color: 0xe9e4d4, transparent: true, opacity: .8, fog: true }), { cle: 'fil' }); let lutte = null;
  const ote = (j) => { const l = L.get(j); if (!l) return; scene.remove(l.fil, l.b); l.fil.geometry.dispose(); L.delete(j); if (j === x.moi()) lutte = null; };
  return {
    get lutte() { return lutte; }, get moi() { return L.get(x.moi()); }, ote,
    lance(j, X, Y, Z) { ote(j); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const fil = new THREE.Line(g, m), b = objet('bouchon'); fil.frustumCulled = false; scene.add(fil, b); L.set(j, { fil, b, x: X, y: Y, z: Z, t: 0, mord: 0, p: V(), o: null, a: 0 }); },
    mord(j, f) { const l = L.get(j); if (!l) return; l.mord = 1.5; l.f = f; x.fx.eclabousse(l.p.x, l.y + .05, l.p.z, .8 + f * .25); x.son.joue('plouf', { x: l.p.x, y: l.y, z: l.p.z, vol: .35 + f * .1 }); }, rate(j) { const l = L.get(j); if (l) l.mord = 0; },
    ferre(f) { const l = L.get(x.moi()); if (!l) return; l.mord = 0; lutte = ferre(f); x.fx.eclabousse(l.p.x, l.y + .05, l.p.z, 1 + f * .4); },
    /** pointe(j, v) : bout de la canne du joueur j dans v, ou faux ; tient : clic gardé */
    maj(dt, t, pointe, tient) {
      if (lutte) { const r = combat(lutte, tient, dt); if (r) { lutte = null; r === 'pris' ? x.pris() : x.perdu(); } }
      for (const [j, l] of L) {
        const a = V(); if (!pointe(j, a)) { l.fil.visible = l.b.visible = false; continue; } l.fil.visible = l.b.visible = true; l.t += dt; l.o ??= a.clone(); const u = Math.min(1, l.t / .75), p = l.p, n = vague(x.w.c, l.x, l.z, t);
        if (u < 1) p.set(lerp(l.o.x, l.x, u), lerp(l.o.y, n, u) + Math.sin(u * Math.PI) * 2.6, lerp(l.o.z, l.z, u)); else { if (!l.sol) { l.sol = 1; x.fx.eclabousse(l.x, n, l.z, .5); x.son.joue('plouf', { x: l.x, y: n, z: l.z, vol: .2 }); } p.set(l.x, n, l.z); }
        l.mord = Math.max(0, l.mord - dt); if (l.mord) p.y -= .1 + .09 * Math.abs(Math.sin(t * 13)); else if (u >= 1 && !(j === x.moi() && lutte)) p.y += .012 * Math.sin(t * 2.1);
        if (j === x.moi() && lutte) { const c = lutte, k = Math.max(0, (c.pr - .3) / .7) * .82, e = Math.hypot(a.x - l.x, a.z - l.z) || 1, d = Math.sin(c.t * 1.3 + c.g) * (1 + c.f * .5) * (1 - k); p.x = lerp(l.x, a.x, k) - (a.z - l.z) / e * d; p.z = lerp(l.z, a.z, k) + (a.x - l.x) / e * d; p.y = n - .12 - .14 * c.tire; if (Math.random() < dt * (1.2 + 5 * c.tire)) x.fx.eclabousse(p.x, n, p.z, .35 + c.tire * .12 * c.f); }
        l.b.position.copy(p); l.b.rotation.z = Math.sin(t * 1.7) * .14 + (l.mord ? .5 : 0); const ten = j === x.moi() && lutte ? lutte.te : l.mord ? .5 : 0, P = l.fil.geometry.attributes.position, D = a.distanceTo(p), s = D * .16 * (1 - ten); l.tens = lerp(l.tens ?? s, s, 1 - Math.exp(-8 * dt)); for (let i = 0; i < N; i++) { const q = i / (N - 1); P.setXYZ(i, lerp(a.x, p.x, q), lerp(a.y, p.y + .24, q) - Math.sin(q * Math.PI) * l.tens + (ten > .8 ? Math.sin(t * 70 + i) * .006 : 0), lerp(a.z, p.z, q)); } P.needsUpdate = true;
      }
    },
  };
}
