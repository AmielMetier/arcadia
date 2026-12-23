// odyssee/js/ui/screens/options.js — options
import { el } from '../ui.js';
import { screen } from './common.js';
import { storeGet, storeSet } from '../../core/safe.js';
import { SOLS_CHOIX, SPRITES_CHOIX, CREDITS, solChoix, spritesChoix, choisirSol, choisirSprites, marquerGfxChoisi } from '../../gfx.js';

/* ================= OPTIONS ================= */
// les lignes gardent leur numéro (rows, applyRow) ; ici, dans quel ordre et sous quelle rubrique on les montre
const RETOUR = 12;
const RUBRIQUES = [['Jeu', [0, 1, 4, 6, 7]], ['Son', [2, 3, 5]], ['Affichage', [8, 9, 10, 11]]];
const ORDRE = [...RUBRIQUES.flatMap(([, L]) => L), RETOUR];
const AIDES = [
  'À quelle allure les dialogues s\'écrivent. Une touche les affiche toujours d\'un coup.',
  'Ton allure quand tu cours. La touche <kbd>R</kbd> la change aussi en pleine partie.',
  'Le volume de la musique et des bruitages.',
  'Coupe ou remet tous les sons du jeu.',
  'Le premier Pokémon de ton équipe marche derrière toi.',
  'La musique d\'aujourd\'hui, ou les mêmes airs en 8 bits comme sur Game Boy.',
  'Les Pokémon qui vivent dans la zone où tu es, et ceux que tu as déjà attrapés.',
  'Les informations affichées pendant que tu te promènes. La touche <kbd>U</kbd> fait la même chose.',
  'Le style des villes, des routes et des personnages.',
  'Les dessins des Pokémon en combat et dans les menus.',
  'Classique garde de gros pixels. Net trace les bâtiments et le relief à la résolution de ton écran.',
  'Les auteurs des images du jeu.',
  'Tes réglages sont déjà enregistrés.',
];
const TOUCHES = [
  [['Flèches', 'ZQSD'], 'Se déplacer'], [['Espace', 'Entrée'], 'Valider, parler'], [['Échap'], 'Annuler, menu'],
  [['Maj'], 'Courir'], [['R'], 'Changer d\'allure'], [['C'], 'Carte'], [['U'], 'HUD'],
];

export function optionsScreen(game) {
  const ui = game.ui, snd = game.sound;
  return new Promise((resolve) => {
    const s = screen(ui, 'opt-scr');
    const bar = el('div', 'scr-bar', '<div class="scr-bar-left"><img class="scr-bar-ico" src="img/hud/options.png" alt=""><span class="scr-bar-title">OPTIONS</span></div><div class="scr-bar-right"><button class="scr-btn-close" type="button" title="Fermer (Échap)">✕</button></div>');
    s.appendChild(bar);
    const box = el('div', 'opt-body'); s.appendChild(box);
    const speeds = ['Lente', 'Normale', 'Rapide', 'Instantanée'];
    const runSpeeds = ['Normale (1×)', 'Rapide (1.7×)', 'Turbo (2.5×)'];
    const solInitial = solChoix();
    let i = 0, solChange = false;
    const natif = () => storeGet('odyssee-natif') === '1';
    const nom = (liste, id) => liste.find((c) => c.id === id)?.nom || id;
    const rows = () => [
      ['Vitesse du texte', speeds[ui.textSpeed]],
      ['Vitesse de course', runSpeeds[game.runSpeed ?? 1]],
      ['Volume', `<i class="opt-vol">${Array.from({ length: 10 }, (_, k) => `<u${k < Math.round(snd.vol * 10) ? ' class="on"' : ''}></u>`).join('')}</i>`],
      ['Son', snd.muted ? 'Coupé' : 'Activé'],
      ['Pokémon qui suit', game.followOff ? 'Non' : 'Oui'],
      ['Style musical', snd.style === 'retro' ? 'Rétro (8 bits)' : 'Moderne'],
      ['Barre Habitat (DexNav)', game.hud?.dexnavHidden ? 'Masquée' : 'Affichée'],
      ['HUD (touche U)', game.hud?.reglage?.() || 'Masqué'],
      ['Graphismes', nom(SOLS_CHOIX, solChoix())],
      ['Sprites des Pokémon', nom(SPRITES_CHOIX, spritesChoix())],
      ['Rendu', natif() ? 'Net (écrans 4K)' : 'Classique'],
      ['Crédits graphismes', ''],
      ['Retour', ''],
    ];
    const applyRow = (rowIdx, d) => {
      if (rowIdx === 0) { ui.textSpeed = (ui.textSpeed + d + 4) % 4; storeSet('odyssee-textspeed', ui.textSpeed); }
      else if (rowIdx === 1) {
        game.runSpeed = ((game.runSpeed ?? 1) + d + 3) % 3;
        storeSet('odyssee-runspeed', game.runSpeed);
        game.hud?.update(true);
        game.ui.updateRunKeyHint?.(game.autoRun, game.runSpeed);
      } else if (rowIdx === 2) snd.setVolume(Math.max(0, Math.min(1, Math.round(snd.vol * 10 + d) / 10)));
      else if (rowIdx === 3) snd.setMuted?.(!snd.muted);
      else if (rowIdx === 4) { game.followOff = !game.followOff; storeSet('odyssee-suiveur', game.followOff ? '0' : '1'); }
      else if (rowIdx === 5) snd.setStyle?.(snd.style === 'retro' ? 'moderne' : 'retro');
      else if (rowIdx === 6) game.hud?.setDexnavHidden?.(!game.hud.dexnavHidden);
      else if (rowIdx === 7) game.hud?.changerReglage?.(d);
      else if (rowIdx === 8) { const L = SOLS_CHOIX, j = (L.findIndex((c) => c.id === solChoix()) + d + L.length) % L.length; choisirSol(L[j].id); marquerGfxChoisi(); solChange = solChoix() !== solInitial; }
      else if (rowIdx === 9) { const L = SPRITES_CHOIX, j = (L.findIndex((c) => c.id === spritesChoix()) + d + L.length) % L.length; choisirSprites(L[j].id); }
      // rendu net : la géométrie (bâtiments, relief) est tracée à la résolution de l'écran ; appliqué tout de suite
      else if (rowIdx === 10) { storeSet('odyssee-natif', natif() ? '0' : '1'); dispatchEvent(new Event('resize')); }
    };
    const draw = () => {
      const msgReload = solChange
        ? (game?.state ? 'Graphismes modifiés : tu pourras les appliquer en fermant les options.' : 'Les graphismes s\'appliquent à la fermeture des options.')
        : '';
      const R = rows(), ligne = (k) => `<div class="list-row ${k === i ? 'on' : ''}" data-opt="${k}"><span class="cur">▶</span><span class="lbl">${R[k][0]}</span>${R[k][1] ? `<span class="rgt"><b>◀</b><span>${R[k][1]}</span><b>▶</b></span>` : ''}</div>`;
      box.innerHTML = `<div class="opt-list">${RUBRIQUES.map(([t, L]) => `<section><h4>${t}</h4>${L.map(ligne).join('')}</section>`).join('')}${ligne(RETOUR)}</div>
        <aside class="opt-aide"><h4>${R[i][0]}</h4><p>${AIDES[i]}</p>${msgReload ? `<p class="opt-note">${msgReload}</p>` : ''}
          <h4>Commandes</h4><dl>${TOUCHES.map(([t, d]) => `<dt>${t.map((x) => `<kbd>${x}</kbd>`).join('')}</dt><dd>${d}</dd>`).join('')}</dl></aside>`;
    };
    // survol : on garde les mêmes éléments (les redessiner entre l'appui et le relâchement perdrait le clic)
    const survol = () => {
      box.querySelectorAll('.list-row').forEach((r) => r.classList.toggle('on', +r.dataset.opt === i));
      const aide = box.querySelector('.opt-aide'); if (!aide) return;
      aide.querySelector('h4').textContent = rows()[i][0]; aide.querySelector('p').innerHTML = AIDES[i];
    };
    const close = () => { pop(); s.remove(); ui.sound.sfx('cancel'); resolve({ reload: solChange }); };
    draw();
    bar.addEventListener('click', (e) => { if (e.target.closest('.scr-btn-close')) close(); });
    box.addEventListener('pointerover', (e) => {
      const row = e.target.closest('.list-row'); if (!row) return;
      const k = +row.dataset.opt;
      if (!Number.isNaN(k) && k !== i) { i = k; survol(); }
    });
    box.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = e.target.closest('.list-row'); if (!row) return;
      const k = +row.dataset.opt; if (Number.isNaN(k)) return;
      i = k;
      if (k === 11) { ui.sound.sfx('select'); creditsScreen(ui, draw); return; }
      if (k === RETOUR) { close(); return; }
      const rgt = row.querySelector('.rgt');
      let d = 1;
      if (rgt && e.clientX >= rgt.getBoundingClientRect().left) {
        const rr = rgt.getBoundingClientRect();
        d = e.clientX < rr.left + rr.width / 2 ? -1 : 1;
      } else if (k === 2) {
        d = Math.round(snd.vol * 10) >= 10 ? -10 : 1;
      }
      applyRow(k, d);
      ui.sound.sfx('blip'); draw();
    });
    const pop = ui.input.push((k) => {
      const n = ORDRE.length, o = ORDRE.indexOf(i);
      if (k === 'up') i = ORDRE[(o + n - 1) % n]; else if (k === 'down') i = ORDRE[(o + 1) % n];
      else if ((k === 'left' || k === 'right' || k === 'a') && i <= 10) {
        const d = k === 'left' ? -1 : (k === 'a' && i === 2 && Math.round(snd.vol * 10) >= 10 ? -10 : 1);
        applyRow(i, d);
      } else if (k === 'a' && i === 11) { creditsScreen(ui, draw); return; }
      else if (k === 'b' || (k === 'a' && i === RETOUR)) { close(); return; }
      else return;
      ui.sound.sfx('blip'); draw();
    });
  });
}

/** crédits des graphismes : touche ou clic ferme */
function creditsScreen(ui, apres) {
  const s = screen(ui, 'opt-scr');
  s.appendChild(el('div', 'scr-bar', '<div class="scr-bar-left"><img class="scr-bar-ico" src="img/hud/options.png" alt=""><span class="scr-bar-title">CRÉDITS GRAPHISMES</span></div><div class="scr-bar-right"><button class="scr-btn-close" type="button" title="Retour (Échap)">✕</button></div>'));
  s.appendChild(el('div', 'opt-credits', CREDITS.map(([a, b]) => `<section><h4>${a}</h4><p>${b}</p></section>`).join('')));
  let closed = false;
  const close = () => { if (closed) return; closed = true; pop(); s.remove(); ui.sound.sfx('cancel'); apres(); };
  s.addEventListener('click', close);
  const pop = ui.input.push(() => close());
}
