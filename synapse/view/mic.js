// Micro de l'épreuve Voix : seulement la force du son, mesurée dans le navigateur. Rien n'est enregistré ni envoyé.
import { unlock } from './audio.js';

// ?fakemic (avec ?debug) : pas de vrai micro, la force vient de __synapse.say(dB) ; pour les essais sans son.
const FAKE = new URLSearchParams(location.search).has('fakemic');
export const fakeMic = { db: -70 };

// Renvoie une promesse de { level() → dB, close() }, ou la rejette avec un message lisible.
export async function openMic() {
  if (FAKE) return { level: () => fakeMic.db, close() {} };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('ce navigateur ne donne pas accès au micro');
  const ctx = unlock();
  if (!ctx) throw new Error('son indisponible dans ce navigateur');
  let stream;
  try {
    // sans réglage automatique du volume : sinon le navigateur égalise la voix et la force ne se mesure plus
    stream = await navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false } });
  } catch (e) {
    throw new Error(e && e.name === 'NotAllowedError' ? 'accès au micro refusé' : 'aucun micro trouvé');
  }
  const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
  an.fftSize = 2048;
  src.connect(an); // vers l'analyseur seulement : rien ne part vers les haut-parleurs
  const buf = new Float32Array(an.fftSize);
  return {
    level() {
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      return 20 * Math.log10(Math.max(1e-5, Math.sqrt(sum / buf.length)));
    },
    close() { src.disconnect(); for (const tr of stream.getTracks()) tr.stop(); },
  };
}
