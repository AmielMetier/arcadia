// Radio du casino : lecture d'un morceau de casino/radio dans les haut-parleurs de la salle, et le poste (touche R). Règles : engine/radio.js.
import { titleOf, cleanList, nextOf, posOf } from '../engine/radio.js';
import { esc } from './hud.js';
const DIR = 'radio/';

// la liste publiée (liste.json) ; sur ce PC, le contenu du dossier lui-même : un fichier qu'on vient d'y poser est là tout de suite
export async function loadTracks() {
  let list = [];
  try { list = cleanList(await (await fetch(DIR + 'liste.json', { cache: 'no-cache' })).json()); } catch (e) { console.warn('radio : liste illisible', e); }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    try {
      const doc = new DOMParser().parseFromString(await (await fetch(DIR, { cache: 'no-cache' })).text(), 'text/html');
      const here = cleanList([...doc.querySelectorAll('a')].map((a) => decodeURIComponent(a.getAttribute('href') || '')));
      if (here.length) list = here;
    } catch (e) { /* ce serveur ne montre pas le dossier : liste.json suffit */ }
  }
  return list;
}

// un lecteur par joueur, calé sur l'horloge de l'hôte
export class RadioPlayer {
  constructor(sfx, onFail) { this.sfx = sfx; this.onFail = onFail; this.el = new Audio(); this.el.preservesPitch = false; this.id = null; this.state = 'off'; this.url = null; this.seekAt = 0; }
  get dur() { return this.state === 'ready' && Number.isFinite(this.el.duration) ? this.el.duration : 0; }

  async load(id) {
    this.id = id; this.state = 'load'; this.el.pause();
    try {
      const r = await fetch(DIR + encodeURIComponent(id)); if (!r.ok) throw new Error(`${r.status}`);
      const blob = await r.blob(); if (this.id !== id) return;
      if (this.url) URL.revokeObjectURL(this.url);
      this.el.src = this.url = URL.createObjectURL(blob); // le fichier entier : on peut le reprendre à n'importe quelle seconde
      await new Promise((ok, no) => { this.el.onloadedmetadata = ok; this.el.onerror = () => no(new Error('format')); });
      if (this.id === id) this.state = 'ready';
    } catch (e) { if (this.id === id) { this.state = 'fail'; console.warn('radio', id, e); this.onFail(id); } }
  }

  step(r, now) {
    const on = !!r.id && this.id === r.id && this.state === 'ready';
    if (!r.id) { if (this.id) { this.id = null; this.state = 'off'; this.el.pause(); } this.sfx.radio(0); return; }
    if (this.id !== r.id) this.load(r.id);
    if (!on || !this.sfx.radioIn(this.el)) { this.sfx.radio(0); return; } // le fond de la salle reste jusqu'à la première note
    const want = posOf(r, now), el = this.el;
    if (want < 0 || want >= this.dur) { if (!el.paused) el.pause(); if (want < 0) this.sfx.radio(0); return; }
    this.sfx.radio(r.vol, true);
    if (el.paused) { el.currentTime = want; this.seekAt = now; const p = el.play(); if (p) p.catch(() => { /* pas encore de clic sur la page : on réessaie au prochain passage */ }); return; }
    // on se recale en douceur (un demi pour cent plus vite ou moins vite), d'un coup si l'écart est grand
    const gap = want - el.currentTime;
    if (Math.abs(gap) > 0.35 && now - this.seekAt > 1500) { el.currentTime = want; this.seekAt = now; }
    el.playbackRate = Math.abs(gap) < 0.03 ? 1 : 1 + Math.max(-0.005, Math.min(0.005, gap * 0.15));
  }
  dispose() { this.id = null; this.el.pause(); if (this.url) URL.revokeObjectURL(this.url); }
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function mountRadio(root, { get, onPick, onVol }) {
  let sig = '';
  root.innerHTML = `<div class="rd-head"><b>Radio du casino</b><button class="rd-x" data-rd="close" aria-label="Fermer">✕</button></div>
    <div class="rd-now"><b></b><small></small><i><u></u></i></div>
    <div class="rd-ctl"><button data-rd="prev" aria-label="Morceau précédent">⏮</button><button data-rd="stop">Arrêter</button><button data-rd="next" aria-label="Morceau suivant">⏭</button>
    <label>Volume <input type="range" min="0" max="100" step="1" aria-label="Volume de la radio"><output></output></label></div>
    <div class="rd-list"></div>
    <p>Tout le casino entend la même chose. Ton volume à toi : Réglages, « Musique ».</p>`;
  const q = (s) => root.querySelector(s), range = q('input'), list = q('.rd-list');
  let dragT = 0;
  range.addEventListener('input', () => { dragT = performance.now(); q('output').textContent = range.value + ' %'; onVol(range.value / 100); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const { r, tracks } = get(), k = b.dataset.rd;
    if (k === 'close') ui.close(); else if (k === 'stop') onPick(null);
    else if (k === 'prev' || k === 'next') { const n = nextOf(tracks, r.id, k === 'next' ? 1 : r.id ? -1 : 0); if (n) onPick(n); }
    else if (b.dataset.i) onPick(tracks[+b.dataset.i]);
    b.blur();
  });
  const ui = {
    get open() { return !root.hidden; },
    close() { root.hidden = true; },
    show() { root.hidden = false; sig = ''; ui.render(); },
    render() {
      if (root.hidden) return;
      const { r, tracks, dur, by, state } = get(), pos = Math.max(0, posOf(r, performance.now()));
      const s = r.id + '|' + tracks.join('|');
      if (s !== sig) {
        sig = s;
        list.innerHTML = tracks.length ? tracks.map((t, i) => `<button data-i="${i}" class="${t === r.id ? 'on' : ''}">${esc(titleOf(t))}</button>`).join('')
          : '<p class="rd-empty">Aucun morceau pour l\'instant. Pose des fichiers mp3 dans le dossier <b>casino/radio</b>, puis recharge la page.</p>';
        const on = list.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
      }
      q('.rd-now b').textContent = r.id ? titleOf(r.id) : 'Musique de fond de la salle';
      q('.rd-now small').textContent = !r.id ? 'Aucun morceau lancé' : state === 'load' ? 'Chargement…' : `${by ? 'Lancé par ' + by + ' · ' : ''}${dur ? `${mmss(Math.min(pos, dur))} / ${mmss(dur)}` : ''}`;
      q('u').style.width = r.id && dur ? Math.min(100, pos / dur * 100) + '%' : '0';
      q('[data-rd=stop]').disabled = !r.id; for (const k of ['prev', 'next']) q(`[data-rd=${k}]`).disabled = !tracks.length;
      if (performance.now() - dragT > 900) { range.value = Math.round(r.vol * 100); q('output').textContent = range.value + ' %'; }
    },
  };
  return ui;
}
