// Tracé : suivre d'un grand geste l'anneau qui parcourt une grande forme. Une étoile se gagne si l'on est dans l'anneau quand il passe dessus.
import { tracePoint, traceLap } from '../engine/trials.js';
import { rgba } from './shapes.js';
import { fmtPct, ind, pickTip } from './run.js';

const OK = '#34D399', WAIT = 1.4; // arrêt au départ de chaque tour (s)
const star = (g, x, y, r) => {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
};
const STAR_ICO = '<svg class="shape" width="40" height="40" viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true"><path d="M0-1 .26-.36.95-.31.42.12.59.81 0 .44-.59.81-.42.12-.95-.31-.26-.36Z" fill="#F8FAFC"/></svg>';

export const Trace = {
  id: 'trace', title: 'Tracé', color: '#FB923C',
  blurb: 'Suivre d\'un grand geste la lumière qui parcourt la forme.',
  setup: () => ({}),
  steps: () => [
    ['<span class="ico-ring"></span>', 'Suivre l\'anneau', 'Au doigt sur une tablette, ou à la souris : rester dans l\'anneau qui parcourt la grande forme.'],
    [STAR_ICO + STAR_ICO, 'Gagner les étoiles', 'Une étoile se gagne quand l\'anneau passe dessus avec le doigt ou la souris dedans.'],
    ['<span class="ico-big"></span>', 'De grands gestes', 'Les formes occupent tout l\'écran : bouger tout le bras, épaule détendue. Chaque tour commence par un court arrêt.'],
  ],

  create(api) {
    const L = api.layer;
    let pos = null, lap = null, p = null, t0 = api.t0, stars = [], last = null, won = 0, total = 0;
    const trail = [];
    const geo = { cx: 0, cy: 0, X: 1, Y: 1, tol: 40 };
    const at = (u) => { const [x, y] = tracePoint(lap.shape, lap.dir > 0 ? u : 1 - u); return [geo.cx + x * geo.X, geo.cy + y * geo.Y]; };
    function newLap(now) {
      lap = traceLap(api.rng); p = api.p(); t0 = now;
      stars = Array.from({ length: p.stars }, (_, k) => ({ u: (k + 0.5) / p.stars, res: null }));
    }
    newLap(api.t0);

    // Position du doigt ou de la souris, dans le repère du canvas (l'interface peut être agrandie).
    function point(e) {
      const b = L.getBoundingClientRect(), z = b.width / L.clientWidth || 1;
      return [(e.clientX - b.left) / z, (e.clientY - b.top) / z];
    }
    const onMove = (e) => { if (e.pointerType === 'mouse' || e.buttons) { pos = point(e); e.preventDefault(); } };
    const onUp = (e) => { if (e.pointerType !== 'mouse') pos = null; };
    const onLeave = () => { pos = null; };
    L.addEventListener('pointerdown', onMove);
    L.addEventListener('pointermove', onMove);
    L.addEventListener('pointerup', onUp);
    L.addEventListener('pointercancel', onLeave);
    L.addEventListener('pointerleave', onLeave);

    return {
      key() {},
      stop() { for (const [k, f] of [['pointerdown', onMove], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onLeave], ['pointerleave', onLeave]]) L.removeEventListener(k, f); },
      extra: () => ({ won, total }),
      debug: (now) => ({ shape: lap.shape, dir: lap.dir, u: Math.max(0, Math.min(1, (now - t0 - WAIT) / p.lap)), guide: at(Math.max(0, Math.min(1, (now - t0 - WAIT) / p.lap))), tol: geo.tol, pos, stars: stars.map((s) => s.res) }),
      frame(now, g, w, h, live) {
        Object.assign(geo, { cx: w / 2, cy: h * 0.54, X: w * 0.38, Y: h * 0.34 });
        geo.tol = Math.max(34, p.tol * 2 * geo.Y);
        api.place(34);
        const u = Math.max(0, Math.min(1, (now - t0 - WAIT) / p.lap)), moving = now >= t0 + WAIT && u < 1;
        const [gx, gy] = at(u), inside = !!pos && Math.hypot(pos[0] - gx, pos[1] - gy) <= geo.tol;
        if (live) {
          const dt = last == null ? 0 : Math.max(0, Math.min(0.1, now - last));
          if (moving) { api.m.trackAll += dt; if (inside) api.m.trackOn += dt; }
          for (const s of stars) {
            if (s.res || u < s.u) continue;
            s.res = inside ? 'ok' : 'miss'; total++;
            if (inside) { won++; api.trial('star'); } else api.trial('lost');
          }
          if (u >= 1) newLap(now);
          if (pos) trail.push([pos[0], pos[1], now]);
        }
        last = now;
        while (trail.length && (trail[0][2] < now - 0.6 || trail.length > 90)) trail.shift();
        const col = api.color;

        // la forme : une large bande (la marge permise) et son tracé au milieu
        const N = 240, pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
        g.lineCap = 'round'; g.lineJoin = 'round';
        const path = (from, to) => { g.beginPath(); for (let i = from; i <= to; i++) (i === from ? g.moveTo : g.lineTo).call(g, ...pts[i]); g.stroke(); };
        g.strokeStyle = rgba(col, 0.07); g.lineWidth = geo.tol * 2; path(0, N);
        g.strokeStyle = 'rgba(226,232,240,0.28)'; g.lineWidth = 3; path(0, N);
        if (u > 0) { g.strokeStyle = rgba(col, 0.55); g.lineWidth = 6; path(0, Math.round(u * N)); }
        for (const s of stars) {
          const [x, y] = at(s.u);
          g.fillStyle = s.res === 'ok' ? OK : s.res === 'miss' ? 'rgba(148,163,184,0.3)' : 'rgba(248,250,252,0.9)';
          star(g, x, y, s.res === 'ok' ? 17 : 13); g.fill();
        }
        // traînée du geste
        if (trail.length > 1) {
          g.lineWidth = 8;
          for (let i = 1; i < trail.length; i++) {
            g.strokeStyle = `rgba(248,250,252,${(0.35 * (1 - (now - trail[i][2]) / 0.6)).toFixed(3)})`;
            g.beginPath(); g.moveTo(trail[i - 1][0], trail[i - 1][1]); g.lineTo(trail[i][0], trail[i][1]); g.stroke();
          }
        }
        // l'anneau à suivre : vert quand on est dedans
        const waitK = moving ? 0 : 0.5 + 0.5 * Math.sin(now * 6);
        g.fillStyle = rgba(inside ? OK : col, inside ? 0.22 : 0.12);
        g.beginPath(); g.arc(gx, gy, geo.tol, 0, 6.283); g.fill();
        g.strokeStyle = inside ? OK : rgba(col, 0.75 + 0.25 * waitK); g.lineWidth = 5;
        g.beginPath(); g.arc(gx, gy, geo.tol + (api.calm ? 0 : waitK * 6), 0, 6.283); g.stroke();
        g.fillStyle = '#F8FAFC'; g.beginPath(); g.arc(gx, gy, 9, 0, 6.283); g.fill();
        if (pos) { g.fillStyle = '#F8FAFC'; g.strokeStyle = '#0F172A'; g.lineWidth = 3; g.beginPath(); g.arc(pos[0], pos[1], 8, 0, 6.283); g.fill(); g.stroke(); }
        if (!moving) {
          g.fillStyle = '#E2E8F0'; g.font = '650 19px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(pos ? 'Prêt : ça part' : 'Placer le doigt dans l\'anneau', gx, gy - geo.tol - 26);
        }
      },
    };
  },

  summary: (m, x) => [['Précision du tracé', fmtPct(ind(m).track)], ['Étoiles gagnées', x.total ? `${x.won} / ${x.total}` : '—']],
  tip: (errs) => pickTip(errs, {
    lost: 'Suivre l\'anneau de tout le bras plutôt que du poignet : il est large, la précision vient d\'elle-même.',
    none: 'Garder des gestes amples et réguliers, épaule détendue : la forme occupe tout l\'écran.',
  }),
};
