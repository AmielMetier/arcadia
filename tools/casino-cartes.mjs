// Jeu de cartes du casino : node tools/casino-cartes.mjs <dossier des figures .svg>  -> casino/img/cartes.webp
// Une planche de 13 × 5 cartes : une rangée par couleur (pique, cœur, carreau, trèfle), du 2 à l'as, puis le dos.
// Figures : « English pattern » de Dmitry Fomin (Wikimedia Commons, CC0) : jack_spades.svg, queen_hearts.svg… ; index à la française (V, D, R).
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dir = process.argv[2];
const b64 = (f) => readFileSync(f).toString('base64');
const figs = {};
for (const [r, n] of [['J', 'jack'], ['Q', 'queen'], ['K', 'king']]) for (const [s, m] of [['S', 'spades'], ['H', 'hearts'], ['D', 'diamonds'], ['C', 'clubs']]) figs[r + s] = 'data:image/svg+xml;base64,' + b64(join(dir, `${n}_${m}.svg`));
const font = b64(join(root, 'shared/fonts/jost-600.woff2'));
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const url = await page.evaluate(async ({ figs, font }) => {
  document.fonts.add(await new FontFace('J', `url(data:font/woff2;base64,${font})`).load());
  const W = 240, H = 360, RANKS = '23456789TJQKA', SUITS = 'SHDC', INK = { S: '#15161a', C: '#15161a', H: '#c5162c', D: '#c5162c' };
  // couleurs dessinées dans un carré de -50 à 50
  const P = {
    H: 'M0 46C-14 26-46 6-46-18C-46-36-33-46-21-46C-11-46-3-40 0-30C3-40 11-46 21-46C33-46 46-36 46-18C46 6 14 26 0 46Z',
    D: 'M0-50C10-30 24-12 38 0C24 12 10 30 0 50C-10 30-24 12-38 0C-24-12-10-30 0-50Z',
    S: 'M0-48C14-28 46-10 46 14C46 30 34 38 23 38C14 38 7 34 4 27C5 38 9 46 16 50H-16C-9 46-5 38-4 27C-7 34-14 38-23 38C-34 38-46 30-46 14C-46-10-14-28 0-48Z',
    C: 'M0-48C14-48 24-38 24-25C24-18 21-12 16-8C20-10 24-11 28-11C40-11 48-1 48 11C48 23 39 33 27 33C16 33 8 27 4 19C5 34 9 45 16 50H-16C-9 45-5 34-4 19C-8 27-16 33-27 33C-39 33-48 23-48 11C-48-1-40-11-28-11C-24-11-20-10-16-8C-21-12-24-18-24-25C-24-38-14-48 0-48Z',
  };
  const paths = Object.fromEntries(Object.entries(P).map(([k, d]) => [k, new Path2D(d)]));
  const L = 0.27, C = 0.5, R = 0.73, T = 0.17, B = 0.83;
  const col = (x, n) => Array.from({ length: n }, (_, i) => [x, T + (B - T) * i / (n - 1)]);
  const PIPS = { 2: col(C, 2), 3: col(C, 3), 4: [...col(L, 2), ...col(R, 2)], 5: [...col(L, 2), ...col(R, 2), [C, 0.5]], 6: [...col(L, 3), ...col(R, 3)], 7: [...col(L, 3), ...col(R, 3), [C, 0.335]],
    8: [...col(L, 3), ...col(R, 3), [C, 0.335], [C, 0.665]], 9: [...col(L, 4), ...col(R, 4), [C, 0.5]], 10: [...col(L, 4), ...col(R, 4), [C, 0.28], [C, 0.72]] };
  const c = document.createElement('canvas'); c.width = W * 13; c.height = H * 5; const g = c.getContext('2d');
  const pip = (s, x, y, size, flip) => { g.save(); g.translate(x, y); g.scale(size / 100 * (flip ? -1 : 1), size / 100 * (flip ? -1 : 1)); g.fillStyle = INK[s]; g.fill(paths[s]); g.restore(); };
  const base = (x, y) => { g.fillStyle = '#fdfbf5'; g.beginPath(); g.roundRect(x + 1, y + 1, W - 2, H - 2, 17); g.fill(); g.strokeStyle = 'rgba(60,45,30,.35)'; g.lineWidth = 2; g.stroke(); };
  for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) {
    const s = SUITS[j], r = RANKS[i], x = i * W, y = j * H; base(x, y);
    if (figs[r + s]) {
      const im = new Image(); im.src = figs[r + s]; await im.decode();
      g.save(); g.beginPath(); g.rect(x + 17, y + 17, W - 34, H - 34); g.clip(); g.drawImage(im, x, y, W, H); g.restore();
      g.fillStyle = '#fdfbf5'; g.fillRect(x + 8, y + 8, 36, 96); g.fillRect(x + W - 44, y + H - 104, 36, 96);
    } else if (r === 'A') pip(s, x + W / 2, y + H / 2, s === 'S' ? 130 : 100);
    else for (const [u, v] of PIPS[r === 'T' ? 10 : r]) pip(s, x + W * (0.5 + (u - 0.5) * 0.92), y + H * v, 50, v > 0.51);
    for (const f of [0, 1]) {
      g.save(); g.translate(x + (f ? W : 0), y + (f ? H : 0)); if (f) g.rotate(Math.PI);
      g.fillStyle = INK[s]; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '600 50px J';
      const txt = { T: '10', J: 'V', Q: 'D', K: 'R' }[r] || r; g.save(); g.translate(27, 50); if (txt === '10') g.scale(0.72, 1); g.fillText(txt, 0, 0); g.restore();
      pip(s, 27, 76, 30); g.restore();
    }
  }
  { // le dos : bordeaux et or, losanges et monogramme
    const x = 0, y = 4 * H; base(x, y); g.save(); g.beginPath(); g.roundRect(x + 13, y + 13, W - 26, H - 26, 9); g.fillStyle = '#7d1022'; g.fill(); g.clip();
    g.strokeStyle = 'rgba(232,200,130,.55)'; g.lineWidth = 1.6;
    for (let k = -H; k < W + H; k += 20) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + H, y + H); g.moveTo(x + k, y + H); g.lineTo(x + k + H, y); g.stroke(); }
    g.fillStyle = 'rgba(232,200,130,.8)'; for (let a = 0; a < W; a += 20) for (let b = 0; b < H; b += 20) { g.beginPath(); g.arc(x + a + (b / 20 % 2 ? 10 : 0), y + b + 10, 1.8, 0, 7); g.fill(); }
    g.fillStyle = '#7d1022'; g.strokeStyle = '#e8c882'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, y + H / 2, 48, 0, 7); g.fill(); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.arc(W / 2, y + H / 2, 42, 0, 7); g.stroke();
    g.fillStyle = '#e8c882'; g.font = '600 58px J'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A', W / 2, y + H / 2 + 3); g.restore();
    g.strokeStyle = '#e8c882'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 19, y + 19, W - 38, H - 38, 6); g.stroke();
  }
  return c.toDataURL('image/webp', 0.86);
}, { figs, font });
const out = Buffer.from(url.split(',')[1], 'base64');
writeFileSync(join(root, 'casino/img/cartes.webp'), out);
await browser.close();
console.log('casino/img/cartes.webp', Math.round(out.length / 1024), 'Ko');
