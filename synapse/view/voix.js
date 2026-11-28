// Voix : tenir un son assez fort, au-dessus de la ligne, jusqu'à remplir le cercle. Le micro ne mesure que la force du son.
import { holdStep, VOWELS } from '../engine/trials.js';
import { openMic } from './mic.js';
import { rgba } from './shapes.js';
import { fmtDb, ind, pickTip } from './run.js';

const CALM = 1.8, REST = 2.4, RANGE = 45, OK = '#34D399'; // RANGE : dB montrés au-dessus du calme
const MIC_ICO = '<svg class="shape" width="44" height="44" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2" width="7" height="13" rx="3.5" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8.5 22h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const GAUGE_ICO = '<svg class="shape" width="44" height="52" viewBox="0 0 22 26" aria-hidden="true"><rect x="6" y="1" width="10" height="24" rx="3" fill="#0B1222" stroke="#475569"/><rect x="7.5" y="7" width="7" height="16.5" rx="2" fill="currentColor"/><path d="M2 10h18" stroke="#F8FAFC" stroke-width="1.6" stroke-dasharray="2 2"/></svg>';

export const Voix = {
  id: 'voix', title: 'Voix', color: '#E879F9',
  blurb: 'Tenir un son d\'une voix forte jusqu\'à remplir le cercle.',
  setup: () => ({}),
  // Ouvre le micro pendant la consigne : null s'il est prêt, sinon un message.
  prepare: (setup) => openMic().then((mic) => { setup.mic = mic; return null; }, (e) => e.message),
  release: (setup) => { if (setup.mic) { setup.mic.close(); setup.mic = null; } },
  steps: () => [
    [MIC_ICO, 'Autoriser le micro', 'Il sert seulement à mesurer la force du son : rien n\'est enregistré ni envoyé.'],
    [GAUGE_ICO, 'Passer la ligne et tenir', 'Dire le son affiché (« Aaaah », « Ooooh »…) d\'une voix forte et pleine, au-dessus de la ligne, jusqu\'à remplir le cercle.'],
    ['<span class="ico-ring off"></span>', 'Respirer entre deux', 'Un court repos après chaque son. Au début, quelques secondes de silence règlent le micro.'],
  ],
  hint: () => '<span>Dire le son affiché, au-dessus de la ligne</span><i class="sep"></i><span>tenir jusqu\'à remplir le cercle</span>',

  create(api, setup) {
    const mic = setup.mic;
    let phase = 'calm', until = api.t0 + CALM, p = api.p(), floor = -60, thr = -45, db = -90, shown = -90;
    let h = { held: 0, gap: 0 }, best = 0, sum = 0, cnt = 0, vowel = VOWELS[0], last = null, done = -9, tries = 0, held = 0;
    const calm = [];
    function call(now) {
      p = api.p(); thr = floor + p.margin; vowel = api.rng.pick(VOWELS);
      h = { held: 0, gap: 0 }; best = 0; sum = 0; cnt = 0;
      phase = 'call'; until = now + p.window;
    }
    function rest(now) { phase = 'rest'; until = now + REST; }

    return {
      key() {},
      stop() { Voix.release(setup); },
      extra: () => ({ held, tries }),
      debug: () => ({ phase, db: Math.round(db), floor: Math.round(floor), thr: Math.round(thr), held: Math.round(h.held * 100) / 100, hold: p.hold }),
      frame(now, g, w, h2, live) {
        if (live) {
          const dt = last == null ? 0 : Math.max(0, Math.min(0.1, now - last));
          db = mic ? mic.level() : -90;
          shown += (db - shown) * Math.min(1, dt * (db > shown ? 25 : 8)); // monte vite, redescend en douceur
          if (phase === 'calm' && now >= api.t0) {
            calm.push(db);
            if (now >= until) {
              const s = [...calm].sort((a, b) => a - b);
              floor = Math.max(-85, Math.min(-25, s.length ? s[Math.floor(s.length * 0.2)] : -60)); // calme : le bas des mesures, une voix qui démarre trop tôt ne le fausse pas
              call(now);
            }
          } else if (phase === 'call') {
            const above = db >= thr;
            h = holdStep(h, above, dt);
            best = Math.max(best, h.held);
            if (above) { sum += db - floor; cnt++; }
            if (h.held >= p.hold) {
              tries++; held++; api.m.voice.push(Math.round(10 * sum / Math.max(1, cnt)) / 10);
              api.trial('held'); done = now; rest(now);
            } else if (now >= until) {
              tries++; api.trial(best >= p.hold / 2 ? 'short' : 'soft'); rest(now);
            }
          } else if (phase === 'rest' && now >= until) call(now);
        }
        last = now;

        const col = api.color, cx = w / 2, top = h2 * 0.16, bot = h2 * 0.84, GW = 104;
        const y = (v) => bot - Math.max(0, Math.min(1, (v - floor) / RANGE)) * (bot - top);
        api.place(h2 - 44);
        // jauge : la force du son, la ligne à passer
        g.fillStyle = '#0B1222'; g.strokeStyle = '#475569'; g.lineWidth = 2;
        g.beginPath(); g.roundRect(cx - GW / 2, top, GW, bot - top, 18); g.fill(); g.stroke();
        const ly = y(thr), lit = phase === 'call' && db >= thr;
        g.fillStyle = rgba(col, 0.1); g.fillRect(cx - GW / 2 + 2, top + 2, GW - 4, Math.max(0, ly - top - 2));
        const fy = y(shown);
        if (fy < bot - 1) { g.fillStyle = lit ? col : '#64748B'; g.beginPath(); g.roundRect(cx - GW / 2 + 8, fy, GW - 16, bot - fy - 8, 10); g.fill(); }
        g.strokeStyle = '#F8FAFC'; g.lineWidth = 3; g.setLineDash([10, 8]);
        g.beginPath(); g.moveTo(cx - GW / 2 - 18, ly); g.lineTo(cx + GW / 2 + 18, ly); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#E2E8F0'; g.font = '650 16px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('assez fort', cx + GW / 2 + 26, ly);

        // cercle à remplir en tenant le son
        const rx = cx + 260, ry = h2 * 0.5, R = 84, k = Math.exp(-(now - done) * 3);
        g.lineCap = 'round'; g.lineWidth = 14; g.strokeStyle = 'rgba(51,65,85,0.8)';
        g.beginPath(); g.arc(rx, ry, R, 0, 6.283); g.stroke();
        const f = phase === 'call' ? Math.min(1, h.held / p.hold) : k > 0.05 ? 1 : 0;
        if (f > 0) { g.strokeStyle = k > 0.05 && phase !== 'call' ? OK : col; g.beginPath(); g.arc(rx, ry, R, -Math.PI / 2, -Math.PI / 2 + f * 6.283); g.stroke(); }
        g.fillStyle = k > 0.05 ? rgba(OK, 0.15 + k * 0.2) : rgba(col, 0.06); g.beginPath(); g.arc(rx, ry, R - 16, 0, 6.283); g.fill();
        g.fillStyle = '#F8FAFC'; g.textAlign = 'center'; g.font = '800 30px system-ui, sans-serif';
        g.fillText(phase === 'call' ? `${(Math.min(h.held, p.hold)).toFixed(1).replace('.', ',')} s` : k > 0.05 ? '✓' : '', rx, ry - 4);
        g.font = '500 15px system-ui, sans-serif'; g.fillStyle = '#CBD5E1';
        if (phase === 'call') g.fillText(`sur ${p.hold.toFixed(1).replace('.', ',')} s`, rx, ry + 26);

        // consigne du moment, à gauche
        const tx = cx - 270;
        g.textAlign = 'center';
        if (phase === 'calm') {
          g.fillStyle = '#E2E8F0'; g.font = '700 30px system-ui, sans-serif'; g.fillText('Silence', tx, ry - 20);
          g.font = '500 17px system-ui, sans-serif'; g.fillStyle = '#CBD5E1'; g.fillText('réglage du micro', tx, ry + 14);
        } else if (phase === 'call') {
          g.fillStyle = col; g.font = '800 56px system-ui, sans-serif'; g.fillText(`« ${vowel} »`, tx, ry - 24);
          g.font = '600 18px system-ui, sans-serif'; g.fillStyle = '#E2E8F0'; g.fillText('d\'une voix forte, et tenir', tx, ry + 22);
          const left = Math.max(0, (until - now) / p.window);
          g.fillStyle = 'rgba(51,65,85,0.8)'; g.fillRect(tx - 110, ry + 52, 220, 8);
          g.fillStyle = rgba(col, 0.8); g.fillRect(tx - 110, ry + 52, 220 * left, 8);
        } else {
          g.fillStyle = '#E2E8F0'; g.font = '700 30px system-ui, sans-serif'; g.fillText('Respirer', tx, ry - 20);
          g.font = '500 17px system-ui, sans-serif'; g.fillStyle = '#CBD5E1'; g.fillText('le prochain son arrive', tx, ry + 14);
        }
      },
    };
  },

  summary: (m, x) => [['Force de la voix', fmtDb(ind(m).voice)], ['Sons tenus', x.tries ? `${x.held} / ${x.tries}` : '—']],
  tip: (errs) => pickTip(errs, {
    soft: 'Prendre une grande inspiration et parler comme pour se faire entendre au fond d\'une grande pièce.',
    short: 'Garder le souffle jusqu\'au bout : inspirer à fond avant de lancer le son.',
    none: 'Une voix forte et pleine, sans crier : la gorge reste détendue, c\'est le souffle qui pousse.',
  }),
};
