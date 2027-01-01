// Flou de mouvement pendant la course : ce que l'image file pendant la pose d'une caméra (1/48 s). Sans DOM ni three :
// testé par tools/test-backrooms.mjs. Le dessin se fait dans la passe finale (uMotion, vhs.js).
//
// Longueurs en hauteurs d'image. Dans un couloir, un point au bord de l'image est tout près et file ; au centre, il est
// loin et ne bouge pas : la vitesse à l'écran croît comme le carré de la distance au centre. RADIAL vient de là :
// 2 tan(fov/2) × vitesse de course × pose / demi-largeur du couloir = 1,45 × 4,4 × (1/48) / 1,6.
const SHUTTER = 1 / 48;
export const RADIAL = 0.083;
const TURN = SHUTTER / 1.45; // un radian par seconde de rotation, en hauteurs d'image par pose
export const TURN_MAX = 0.03; // un coup de souris ne noie jamais l'image
const UP = 5; // le flou monte en 0,2 s…
const DOWN = 8; // … et s'en va un peu plus vite

export function runBlur() {
  const out = [0, 0, 0]; // x, y : le glissement du regard ; z : la fuite vers les bords
  let k = 0;
  let yaw = null;
  let pitch = 0;
  let vx = 0;
  let vy = 0;
  return {
    // on : le joueur court ; off : pas de flou du tout, tout de suite (caméra coupée, mort, réglage) ; amount : 0 à 1
    step(dt, on, off, newYaw, newPitch, amount) {
      if (off || !(amount > 0)) {
        k = 0;
        yaw = null;
        out[0] = out[1] = out[2] = 0;
        return out;
      }
      if (!(dt > 0)) return out; // la même image, redessinée
      if (yaw === null) {
        yaw = newYaw;
        pitch = newPitch;
        vx = vy = 0;
      }
      const dy = Math.atan2(Math.sin(newYaw - yaw), Math.cos(newYaw - yaw)); // (le tour complet ne compte pas)
      const s = Math.min(1, dt * 20);
      vx += (dy / dt - vx) * s;
      vy += (-(newPitch - pitch) / dt - vy) * s;
      yaw = newYaw;
      pitch = newPitch;
      k = on ? Math.min(1, k + dt * UP) : Math.max(0, k - dt * DOWN);
      const a = k * Math.min(1, amount);
      const len = Math.hypot(vx, vy) * TURN;
      const c = len > TURN_MAX ? TURN_MAX / len : 1;
      out[0] = vx * TURN * c * a;
      out[1] = vy * TURN * c * a;
      out[2] = RADIAL * a;
      return out;
    },
  };
}
