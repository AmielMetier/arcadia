// Arcadia Casino : assis devant la revue du Cabaret Le Velours, ou au premier rang du défilé du sous-sol. On applaudit, on offre
// quelque chose, ou on regarde. show : ce qui change de l'un à l'autre.
const REVUE = { title: 'Cabaret Le Velours', hello: 'Installe-toi, la revue continue.', gift: 'Pourboire · 1 €', price: 1, none: 'Plus assez pour un pourboire : applaudis !', thanks: 'Merci pour les artistes !', count: 'Pourboires offerts' };
export const DEFILE = { title: 'Défilé Maison Arcadia', hello: 'Premier rang. Les modèles passent juste devant toi.', gift: 'Lancer un bouquet · 10 €', price: 10, none: 'Plus assez pour un bouquet : applaudis !', thanks: 'Joli geste !', count: 'Bouquets lancés' };
export function playCabaret({ show = REVUE, root, sfx, can, tip, cheer, onClose }) {
  root.innerHTML = `
  <div class="slot-bar tb-bar cb-bar">
    <div class="sb-head"><b>${show.title}</b><span class="slot-msg" aria-live="polite">${show.hello}</span>
      <button class="x" data-close aria-label="Se lever (Échap)">✕</button></div>
    <div class="slot-ctl"><div class="tb-acts">
      <button class="spin tb-act" data-a="tip">${show.gift}<small>Espace</small></button>
      <button class="spin tb-act" data-a="clap">Applaudir<small>A</small></button></div></div>
  </div>`;
  const msg = root.querySelector('.slot-msg'), btn = root.querySelector('[data-a="tip"]');
  let given = 0, next = 0;
  const paint = () => { btn.disabled = !can(); };
  function act(a) {
    const now = performance.now();
    if (now < next) return; // le temps des applaudissements
    if (a === 'tip') {
      if (!can()) { sfx.play('deny'); msg.textContent = show.none; return; }
      tip(); given++; sfx.play('tip'); sfx.play('applause', { vol: 0.8 });
      msg.textContent = given > 1 ? `${show.count} : ${given * show.price} €. ${show.thanks}` : show.thanks;
    } else { sfx.play('clap'); msg.textContent = 'Bravo !'; }
    next = now + 1500; cheer(a === 'tip'); paint();
  }
  const click = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) act(b.dataset.a); else onClose(); };
  root.addEventListener('click', click);
  paint();
  return {
    key(code) { if (code === 'Space') { act('tip'); return true; } if (code === 'KeyA' || code === 'KeyQ') { act('clap'); return true; } return false; },
    close() { root.removeEventListener('click', click); root.innerHTML = ''; },
  };
}
