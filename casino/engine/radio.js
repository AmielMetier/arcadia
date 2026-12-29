// Radio du casino, sans DOM : un seul poste pour toute la salle, tenu par l'hôte. État : { id : fichier de casino/radio (null : pas de
// radio, la musique de fond de la salle), t0 : instant (horloge de ce navigateur, en ms) où le morceau commence, vol : 0 à 1 }.
// Sur le réseau, t0 devient `at`, la seconde du morceau où l'on en est : chacun la rapporte à sa propre horloge.
export const LEAD = 1.5; // s entre le choix et la première note : le temps que chacun charge le fichier
const NAME = /^[^\/\\\x00-\x1f]{1,120}\.(mp3|m4a|ogg|wav)$/i;
export const isTrack = (n) => typeof n === 'string' && NAME.test(n);
export const titleOf = (n) => n.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim() || n;
export const cleanList = (l) => (Array.isArray(l) ? [...new Set(l.filter(isTrack))].slice(0, 300).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })) : []);
export const newRadio = () => ({ id: null, t0: 0, vol: 0.5 });
export const posOf = (r, now) => (now - r.t0) / 1000;
export const play = (r, id, now) => ({ ...r, id, t0: now + LEAD * 1000 });
export const nextOf = (list, id, step = 1) => (list.length ? list[(list.indexOf(id) + step + list.length) % list.length] : null);
const vol01 = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

export const toWire = (r, now) => ({ t: 'radio', id: r.id, at: r.id ? Math.round(posOf(r, now) * 1000) / 1000 : 0, vol: r.vol });
// état reçu de l'hôte. Un petit écart vient du trajet du message : on garde alors son horloge, pour ne pas faire sauter le son
export function fromWire(r, m, now) {
  const id = m.id === null ? null : isTrack(m.id) ? m.id : r.id, vol = vol01(m.vol, r.vol);
  if (id === null) return { id, t0: 0, vol };
  const t0 = Number.isFinite(m.at) ? now - m.at * 1000 : r.t0;
  return { id, vol, t0: id === r.id && Math.abs(t0 - r.t0) < 250 ? Math.min(t0, r.t0) : t0 };
}
// demande d'un joueur, jugée par l'hôte : le nouvel état, ou null si elle ne vaut rien
export function request(r, m, list, now) {
  if (Number.isFinite(m.vol)) return { ...r, vol: vol01(m.vol, r.vol) };
  if (m.id === null) return r.id === null ? null : { ...r, id: null, t0: 0 };
  return list.includes(m.id) ? play(r, m.id, now) : null;
}
