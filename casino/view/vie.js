// Ce qui rend les gens vivants, ajouté par-dessus les animations filmées : le regard (la tête suit quelqu'un, puis se lasse),
// la respiration, les petits balancements, et la démarche des modèles du défilé. Rien n'est commun à deux personnes : chacune a
// son rythme et ses envies (`p.me`). Les os touchés sont remis comme l'animation les avait laissés avant l'image suivante.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { turnRoot, reach } from './danse.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, TAU = Math.PI * 2;
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const clamp = (v, m) => Math.max(-m, Math.min(m, v)), wrap = (a) => a - Math.round(a / TAU) * TAU;
// va-et-vient irrégulier, entre -1 et 1 : jamais deux fois le même
export const drift = (t, s) => (Math.sin(t * 0.61 + s) + Math.sin(t * 1.07 + s * 2.3) * 0.6 + Math.sin(t * 0.27 + s * 4.1) * 0.8) / 2.4;

const gaits = {}; // instant du pas dans la marche filmée, par squelette
export function prepare(p) {
  p.bones = p.bones || {}; p.root.traverse((o) => { if (o.isBone) p.bones[o.name] = o; });
  p.rootQ = new Q(); p.kept = Object.values(p.bones).map((b) => [b, b.quaternion.clone(), b.position.clone()]);
  p.vif = p.kept.filter(([b]) => ['Spine1', 'Spine2', 'Neck', 'Head'].includes(b.name)); // les seuls os que `live` touche
  p.root.updateMatrixWorld(true); p.eye = p.root.worldToLocal(new V3().setFromMatrixPosition(p.bones.Head.matrixWorld)).y;
  const up = []; for (let o = p.bones.Pelvis.parent; o && o !== p.root; o = o.parent) up.unshift(o); // au-dessus du bassin : fixe
  p.chain = [{ b: p.bones.Pelvis, getParent: (q) => { q.identity(); for (const o of up) q.multiply(o.quaternion); } }, { b: p.bones.Spine }];
  const r = (k) => { const v = Math.sin((p.i + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; // le tempérament de chacun
  p.me = { t: r(1) * 60, seed: r(2) * 20, rate: 0.9 + r(3) * 0.2, breath: 1.35 + r(4) * 0.5, curious: 0.35 + r(5) * 0.5 };
  p.gaze = { yaw: 0, pitch: 0, vy: 0, vp: 0, left: r(6) * 3, who: null, ox: 0, oy: 0 };
  if (p.clips[0] === 'marche') {
    const g = p.code[0], act = p.acts[0], L = act.getClip().duration;
    if (gaits[g] === undefined) { // première harmonique de l'écart entre les deux pieds
      let c = 0, s = 0; const a = new V3(), b = new V3(), t0 = act.time;
      for (let i = 0; i < 24; i++) { act.time = i / 24 * L; p.mixer.update(0); p.root.updateMatrixWorld(true); const z = p.root.worldToLocal(a.setFromMatrixPosition(p.bones.L_Foot.matrixWorld)).z - p.root.worldToLocal(b.setFromMatrixPosition(p.bones.R_Foot.matrixWorld)).z; c += z * Math.cos(i / 24 * TAU); s += z * Math.sin(i / 24 * TAU); }
      gaits[g] = Math.atan2(s, c); act.time = t0; p.mixer.update(0);
    }
  }
}
export function restore(p) { for (const [b, q, v] of p.drive ? p.kept : p.vif) { b.quaternion.copy(q); b.position.copy(v); } }
function save(list) { for (const k of list) { k[1].copy(k[0].quaternion); k[2].copy(k[0].position); } }
export function keep(p) { save(p.kept); p.root.updateMatrixWorld(true); p.root.getWorldQuaternion(p.rootQ); }

// ressort amorti : la tête part vite, dépasse à peine et se pose
function spring(g, k, v, to, dt, f = 7) { for (let n = Math.ceil(dt / 0.03), h = dt / n; n > 0; n--) { g[v] += (f * f * (to - g[k]) - 1.7 * f * g[v]) * h; g[k] += g[v] * h; } }

const at = new V3(), head = new V3();
// où regarde cette personne : le spectacle, un voisin, le joueur qui s'approche, ou un point au hasard
function look(p, dt, P, people) {
  const g = p.gaze, me = p.me, R = p.root.position, yaw = p.root.rotation.y, H = head.set(R.x, R.y + p.eye, R.z);
  const seen = (x, z, far) => { const dx = x - R.x, dz = z - R.z, d = Math.hypot(dx, dz); return d < far && d > 0.4 && Math.abs(wrap(Math.atan2(dx, dz) - yaw)) < 1.25; };
  if ((g.left -= dt) < 0) {
    const r = Math.random(), near = people.filter((q) => q !== p && q.root && q.root.visible && seen(q.root.position.x, q.root.position.z, 3.2));
    g.ox = (Math.random() - 0.5) * 0.5; g.oy = (Math.random() - 0.6) * 0.22;
    if (seen(P.x, P.z, 3.6) && r < me.curious) { g.who = 'moi'; g.left = 1.2 + Math.random() * 2.2; }
    else if (p.focus && r < 0.86) { g.who = 'focus'; g.left = 3 + Math.random() * 5; g.ox *= 0.3; g.oy *= 0.3; }
    else if (near.length && r < 0.8) { g.who = near[Math.floor(Math.random() * near.length)]; g.left = 1.5 + Math.random() * 3.5; }
    else { g.who = null; g.left = 1.2 + Math.random() * 3.5; if (Math.random() < 0.4) g.ox = g.oy = 0; }
  }
  let ty = g.ox, tp = g.oy, ok = false;
  if (g.who === 'moi') { at.set(P.x, 1.62, P.z); ok = true; } else if (g.who === 'focus') ok = !!p.focus(at, p); else if (g.who) { at.copy(g.who.root.position); at.y += g.who.eye || 1.55; ok = true; }
  if (ok) {
    const dx = at.x - H.x, dz = at.z - H.z, rel = wrap(Math.atan2(dx, dz) - yaw);
    if (Math.abs(rel) > 1.75) { g.left = Math.min(g.left, 0.25); } else { ty = clamp(rel, 1.15) * 0.86 + g.ox * 0.15; tp = clamp(-Math.atan2(at.y - H.y, Math.hypot(dx, dz)), 0.4) * 0.8 + g.oy * 0.3; }
  }
  spring(g, 'yaw', 'vy', ty, dt, 5 + me.curious * 3); spring(g, 'pitch', 'vp', tp, dt, 6);
}
// tourne un os dans le repère de la personne ; par : rotation de son parent, qui devient la sienne pour l'os suivant
const par = new Q(), rot = new Q(), inv = new Q(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
function tip(b, x, y, z) { if (x || y || z) { rot.setFromEuler(eu.set(x, y, z)).multiply(par); inv.copy(par).invert(); b.quaternion.premultiply(rot).premultiply(inv); } par.multiply(b.quaternion); }
// clients, croupiers, promeneurs
export function live(p, dt, P, people) {
  save(p.vif); look(p, dt, P, people);
  const me = p.me, g = p.gaze, t = me.t += dt, b = Math.sin(t * me.breath), sit = p.clips[0][1] === 's' || p.clips[0].startsWith('attable');
  // le buste accompagne un grand coup d'œil ; la respiration soulève la poitrine et les épaules
  const C = p.chain; C[0].getParent(par); // on descend la colonne en ne suivant que les rotations : bien moins cher que de recalculer tout le squelette
  tip(C[0].b, 0, 0, 0); tip(C[1].b, 0, 0, 0);
  tip(p.bones.Spine1, drift(t * 0.7, me.seed) * 0.018, g.yaw * (sit ? 0.12 : 0.08), drift(t * 0.8, me.seed + 3) * (sit ? 0.022 : 0.016));
  tip(p.bones.Spine2, -b * 0.011, g.yaw * 0.08, 0);
  tip(p.bones.Neck, g.pitch * 0.4 + b * 0.005, g.yaw * 0.32, drift(t, me.seed + 7) * 0.02); tip(p.bones.Head, g.pitch * 0.6, g.yaw * 0.48, -g.yaw * 0.07 + drift(t * 1.2, me.seed + 9) * 0.03);
}

// ------------------------------------------------------------------ la démarche du défilé
// m : { go (1 marche, 0 arrêt), phase, h (temps de pose), hold (durée), look: { gait } } ; gait : sway (hanches), hand (main à la taille), chin
const w = new V3(), foot = [new V3(), new V3()], footQ = [new Q(), new Q()], hand = new V3(), pole = new V3(), q = new Q();
export function catwalk(p, m, dt) {
  keep(p);
  const B = p.bones, root = p.root, G = m.look.gait, me = p.me, t = me.t += dt, act = p.acts[0], go = ease(m.go), sL = p.sideL || (p.sideL = Math.sign(root.worldToLocal(w.setFromMatrixPosition(B.L_UpperArm.matrixWorld)).x) || 1);
  const ph = act.time / act.getClip().duration * TAU - gaits[p.code[0]], a = Math.cos(ph) * go, v = -Math.sin(ph) * go, loose = 1 + drift(t, me.seed) * 0.22;
  const dir = (x, y, z) => pole.set(x, y, z).applyQuaternion(p.rootQ);
  // la pose, au bout : le poids sur une hanche, puis sur l'autre
  const hold = m.phase === 'hold' ? ease(m.h / 0.75) * ease((m.hold - m.h) / 0.6) : 0, first = G.first || 1;
  m.lean = (m.lean ?? 0) + ((m.phase === 'hold' ? (m.h < m.hold * (G.shift || 0.55) ? first : -first) : 0) - (m.lean ?? 0)) * Math.min(1, dt * 3.2);
  const W = m.lean * hold;
  ['L_Foot', 'R_Foot'].forEach((n, i) => { root.worldToLocal(foot[i].setFromMatrixPosition(B[n].matrixWorld)); B[n].getWorldQuaternion(footQ[i]); });
  // bassin : la hanche porteuse sort et monte, l'autre avance avec sa jambe
  const roll = -v * sL * 0.085 * G.sway * loose + W * 0.12, yaw = -a * sL * 0.17 * G.sway, sx = -v * sL * 0.034 * G.sway + W * 0.06;
  root.worldToLocal(w.setFromMatrixPosition(B.Pelvis.matrixWorld)); w.x += sx; w.y -= 0.012 + hold * 0.012; B.Pelvis.position.copy(B.Pelvis.parent.worldToLocal(root.localToWorld(w))); B.Pelvis.updateWorldMatrix(false, true);
  turnRoot(p, 'Pelvis', 0.02 * go, yaw, roll);
  // le buste contrebalance, épaules basses et en arrière ; il incline un peu dans les virages
  const breath = Math.sin(t * me.breath) * 0.012, bank = clamp(m.turn || 0, 0.8) * 0.05 * go, tw = -yaw * 1.75 + drift(t * 0.6, me.seed + 5) * 0.03, rr = -roll * 0.92 - bank + W * -0.035;
  turnRoot(p, 'Spine', -0.012, tw * 0.3, rr * 0.4); turnRoot(p, 'Spine1', -0.018, tw * 0.35, rr * 0.35); turnRoot(p, 'Spine2', -0.03 - breath, tw * 0.35, rr * 0.25);
  // le regard reste au loin ; en virage, la tête part après le corps ; à la pose, il va d'un photographe à l'autre
  const aim = m.phase === 'hold' ? m.lean * -0.32 : drift(t * 0.45, me.seed + 8) * 0.1, face = m.yaw + aim;
  m.gz = m.gz === undefined ? face : m.gz + wrap(face - m.gz) * Math.min(1, dt * 3.4);
  const hy = clamp(wrap(m.gz - m.yaw), 0.85) - (yaw + tw) * 0.8, tilt = -(roll + rr) * 0.7 + W * 0.07;
  turnRoot(p, 'Neck', -0.02 - G.chin * 0.5, hy * 0.42, tilt * 0.5); turnRoot(p, 'Head', 0.015 - G.chin * 0.5 + hold * 0.03, hy * 0.58, tilt * 0.5);
  // jambes : les pieds se posent presque l'un devant l'autre ; à l'arrêt, la jambe libre s'avance
  ['L', 'R'].forEach((n, i) => {
    const d = i ? -sL : sL, f = foot[i], free = Math.max(0, -W * d); f.x = f.x * (1 - 0.68 * go) + d * free * 0.05; f.z += free * 0.15;
    reach(B[n + '_Thigh'], B[n + '_Calf'], B[n + '_Foot'], root.localToWorld(f), dir(d * (0.06 + free * 0.3), 0, 1));
    const b = B[n + '_Foot']; b.parent.getWorldQuaternion(q); b.quaternion.copy(q.invert().multiply(footQ[i])); b.updateWorldMatrix(false, true);
  });
  // bras : une main à la taille à la pose (ou tout du long, selon la modèle) ; l'autre pend, le coude souple
  ['L', 'R'].forEach((n, i) => {
    const d = i ? -sL : sL, k = G.hand === d ? Math.max(G.always || 0, hold) : 0, b = B[n + '_Hand'];
    root.worldToLocal(hand.setFromMatrixPosition(b.matrixWorld));
    if (k > 0) { root.worldToLocal(w.setFromMatrixPosition(B.Pelvis.matrixWorld)); w.x += d * 0.185; w.y += 0.1; w.z += 0.035; hand.lerp(w, k); hand.x += d * Math.sin(k * Math.PI) * 0.09; }
    else { hand.x += d * 0.012; hand.z -= a * (i ? -1 : 1) * 0.045; } // le bras opposé à la jambe balance un peu plus loin
    reach(B[n + '_UpperArm'], B[n + '_Forearm'], b, root.localToWorld(hand), dir(d * (0.35 + k * 0.75), -0.1, -1 + k * 0.45));
    turnRoot(p, n + '_Hand', k * 0.25 + a * (i ? -1 : 1) * 0.12, 0, d * k * 0.35);
  });
}
