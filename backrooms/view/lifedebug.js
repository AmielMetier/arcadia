// ?debug, touche F8 : la vie du lieu, système par système (view/life.js). Les chiffres 1 à 0 coupent ou remettent chacun,
// sans toucher aux réglages gardés ; à droite, ce que le système fait à cet instant. En haut, le temps d'une image.
import { LIEU } from './life.js';

// state : ce que fait chaque système à cet instant ; lieu : la liste des systèmes (celle des Backrooms par défaut)
export function createLifeDebug(state, { SYSTEMS, cut, isCut, life } = LIEU) {
  const keys = Object.keys(SYSTEMS);
  let box = null;
  let raf = 0;
  let last = 0;
  let ms = 16.7; // d'une image à l'autre
  let shown = 0;
  const draw = (now) => {
    raf = requestAnimationFrame(draw);
    ms += (Math.min(200, now - last) - ms) * 0.05;
    last = now;
    if (now - shown < 200) return;
    shown = now;
    const S = state();
    box.textContent = [`VIE DU LIEU · ${ms.toFixed(1)} ms · ${Math.round(1000 / ms)} images/s`, ...keys.map((k, i) => `${(i + 1) % 10} ${isCut(k) ? '✗' : life(k) > 0 ? '✓' : '·'} ${SYSTEMS[k].padEnd(34)} ${S[k] ?? ''}`), 'F8 fermer · 1 à 0 couper ou remettre'].join('\n');
  };
  const api = {
    // vrai si la touche est prise
    key(code) {
      if (code === 'F8') {
        if (box) {
          cancelAnimationFrame(raf);
          box.remove();
          box = null;
        } else {
          box = document.createElement('pre');
          box.style.cssText = 'position:fixed;left:12px;top:12px;z-index:9999;margin:0;padding:10px 12px;background:rgba(0,0,0,.78);color:#ffe9a8;font:12px/1.5 ui-monospace,Menlo,monospace;pointer-events:none';
          document.body.append(box);
          last = performance.now();
          raf = requestAnimationFrame(draw);
        }
        return true;
      }
      const d = /^(?:Digit|Numpad)(\d)$/.exec(code);
      const k = box && d && keys[(+d[1] + 9) % 10];
      if (!k) return false;
      cut(k, isCut(k));
      return true;
    },
  };
  return api;
}
