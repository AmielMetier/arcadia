/* Arcadia — accueil : la vitrine des jeux en haut (un jeu à la une qui défile), les « Gros jeux » dans leur rangée à part,
   les filtres par catégorie, les étiquettes « Nouveau » / « Mis à jour » tirées du journal des versions, et les sons des boutons. */
(function () {
  const $ = (s) => document.querySelector(s);
  const GAMES = window.HUB_GAMES, INFO = window.HUB_GAME_INFO || {}, GENRES = window.HUB_GENRES || [];
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sfx = (n, v) => { try { window.DDSfx && window.DDSfx.play(n, v); } catch (e) {} };
  const UI = window.HubUI;

  /* ------------------------------------------------ vitrine */
  // ordre de la vitrine : les plus spectaculaires d'abord, puis tous les autres
  const ORDER = ['odyssee', 'mystery', 'royale', 'backrooms', 'kart', 'dogfight', 'mollo', 'minigolf', 'bastion', 'cordon', 'golf', 'outbreak', 'sitenoir', 'fief', 'david', 'crue', 'drift', 'filrouge', 'convoy', 'calcul', 'pokemon', 'synapse'];
  const feat = [...ORDER.map((id) => GAMES.find((g) => g.id === id)).filter(Boolean), ...GAMES.filter((g) => !ORDER.includes(g.id))];
  const spot = $('#spot');
  let idx = 0, timer = 0, paused = false;
  // texte lisible sur la couleur du jeu : sombre sur une couleur claire (le jaune des Backrooms), blanc sinon
  const onAcc = (hex) => {
    const m = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); if (!m) return '#fff';
    const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? 'var(--ink)' : '#fff';
  };
  const accOf = (g) => `--acc:${esc(g.accent || '#ffc531')};--on-acc:${onAcc(g.accent || '#ffc531')}`;
  const meta = (g, tout) => `<div class="meta">${UI.gameMeta(g, tout).map((x) => `<span>${esc(x)}</span>`).join('')}</div>`;
  // « Jouer seul » n'a pas de sens pour un jeu qui demande deux personnes
  const cta = (g) => `<button class="btn" data-play="${g.id}" type="button" aria-label="Jouer à ${esc(g.title)} avec mes potes">Jouer avec mes potes</button>${g.minPlayers > 1 ? '' : `<button class="btn ghost" data-solo="${g.id}" type="button" aria-label="Jouer seul à ${esc(g.title)}">Jouer seul</button>`}`;
  // la bande-annonce (ou l'affiche) reste entière ; le nom, la phrase et les boutons sont dessous, jamais par-dessus
  spot.innerHTML = `<div class="sp-slides">${feat.map((g, i) => `<article class="sp-slide${i === 0 ? ' on' : ''}" data-id="${g.id}" style="${accOf(g)}" aria-hidden="${i !== 0}">
      <div class="sp-media"><img ${i ? 'data-src' : 'src'}="${esc(g.cover)}" alt="" decoding="async"></div>
      <div class="sp-bar"><div class="sp-txt"><h2>${esc(g.title)}</h2>${meta(g)}<p>${esc(g.pitch || g.desc)}</p></div><div class="sp-cta">${cta(g)}</div></div>
    </article>`).join('')}</div>
    <button class="sp-nav prev" type="button" aria-label="Jeu précédent"></button><button class="sp-nav next" type="button" aria-label="Jeu suivant"></button>
    <div class="sp-dots">${feat.map((g, i) => `<button type="button" aria-label="${esc(g.title)}" title="${esc(g.title)}" data-i="${i}"${i === 0 ? ' class="on"' : ''}><img ${UI.vignette(g)} alt="" loading="lazy" decoding="async"></button>`).join('')}</div>`;
  const slides = [...spot.querySelectorAll('.sp-slide')], dots = [...spot.querySelectorAll('.sp-dots button')];
  function go(i, user) {
    idx = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('on', k === idx); s.setAttribute('aria-hidden', k !== idx); });
    dots.forEach((d, k) => d.classList.toggle('on', k === idx));
    $('#home').style.setProperty('--amb', feat[idx].accent || '#ffc531');   // la page prend un reflet de la couleur du jeu
    const od = dots[idx]; if (od && od.parentElement.scrollWidth > od.parentElement.clientWidth) od.parentElement.scrollTo({ left: od.offsetLeft - od.parentElement.clientWidth / 2 + od.offsetWidth / 2, behavior: 'smooth' });
    // les affiches se chargent à leur tour : celle qu'on montre et la suivante
    for (const k of [idx, (idx + 1) % slides.length]) { const im = slides[k].querySelector('img[data-src]'); if (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); } }
    if (user) { sfx('select', 0.35); restart(); }
  }
  function restart() { clearInterval(timer); timer = setInterval(() => { if (!paused && !document.hidden && $('#home').classList.contains('on')) go(idx + 1); }, 9000); }
  spot.querySelector('.prev').onclick = () => go(idx - 1, true);
  spot.querySelector('.next').onclick = () => go(idx + 1, true);
  dots.forEach((d) => { d.onclick = () => go(+d.dataset.i, true); });
  spot.addEventListener('pointerenter', () => { paused = true; }); spot.addEventListener('pointerleave', () => { paused = false; });
  // balayage au doigt
  let sx = null;
  spot.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  spot.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 45) go(idx + (dx < 0 ? 1 : -1), true); });
  spot.addEventListener('click', (e) => {
    const p = e.target.closest('[data-play],[data-solo]'); if (!p) return;
    sfx('confirm', 0.45); UI.play(p.dataset.play || p.dataset.solo, !!p.dataset.solo);
  });
  go(0); restart();

  /* ------------------------------------------------ fiche d'un jeu : bande-annonce, commandes, astuces, boutons pour jouer */
  function fiche(g) {
    const I = INFO[g.id] || {}, avant = document.activeElement;
    const ov = document.createElement('div'); ov.className = 'fiche'; ov.style.cssText = accOf(g);
    const keys = (I.keys || []).filter(([k]) => !/manette/i.test(k)), pad = (I.keys || []).find(([k]) => /manette/i.test(k));
    ov.innerHTML = `<div class="fi-box" role="dialog" aria-modal="true" aria-label="${esc(g.title)}">
      <button class="fi-x" type="button" aria-label="Fermer"></button>
      <div class="fi-media"><img src="${esc(g.cover)}" alt=""></div>
      <div class="fi-body"><h2>${esc(g.title)}</h2>${meta(g, true)}<p class="fi-ds">${esc(g.desc)}</p><div class="fi-cta">${cta(g)}</div>
        <div class="fi-cols">${keys.length ? `<section><h3>Commandes</h3><dl>${keys.map(([k, a]) => `<div><dt>${k.split(' / ').map((x) => `<kbd>${esc(x)}</kbd>`).join('<i>ou</i>')}</dt><dd>${esc(a)}</dd></div>`).join('')}</dl>${pad ? `<p class="fi-pad"><b>Manette</b> ${esc(pad[1])}</p>` : ''}</section>` : ''}
        ${(I.tips || []).length ? `<section><h3>Bon à savoir</h3><ul>${I.tips.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}</div></div></div>`;
    document.body.appendChild(ov); document.body.classList.add('fiche-open');
    const media = ov.querySelector('.fi-media'); paused = true;
    if (window.HubTrailers) window.HubTrailers.poser(media, g.id);
    const close = () => {
      if (window.HubTrailers) window.HubTrailers.oter(media);
      document.removeEventListener('keydown', onKey, true); ov.remove(); document.body.classList.remove('fiche-open'); paused = false;
      if (avant && avant.focus) avant.focus({ preventScroll: true });
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      if (e.key === 'Tab') {   // le focus reste dans la fiche
        const f = [...ov.querySelectorAll('button')], i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    ov.addEventListener('pointerdown', (e) => { if (e.target === ov) close(); });
    ov.querySelector('.fi-x').onclick = close;
    ov.addEventListener('click', (e) => { const p = e.target.closest('[data-play],[data-solo]'); if (!p) return; close(); UI.play(p.dataset.play || p.dataset.solo, !!p.dataset.solo); });
    ov.querySelector('.fi-cta .btn').focus({ preventScroll: true });
  }

  /* ------------------------------------------------ cartes : clic = la fiche du jeu, filtres */
  const shelf = $('#shelf'), bigShelf = $('#bigShelf');
  const BIG = GAMES.filter((g) => g.big);
  $('#gros').hidden = !BIG.length;
  bigShelf.innerHTML = BIG.map((g) => UI.gameCard(g, { cls: ' big', attrs: `data-g="${g.id}" style="${accOf(g)}"`, extra: `<span class="bg-cta">${cta(g)}</span>` })).join('');
  for (const box of [shelf, bigShelf]) {
    box.addEventListener('click', (e) => {
      const p = e.target.closest('[data-play],[data-solo]');
      if (p) { sfx('confirm', 0.45); UI.play(p.dataset.play || p.dataset.solo, !!p.dataset.solo); return; }
      const c = e.target.closest('[data-g]'); if (!c) return;
      sfx('select', 0.35); fiche(GAMES.find((g) => g.id === c.dataset.g));
    });
  }
  for (const c of shelf.querySelectorAll('[data-g]')) {
    c.tabIndex = 0; c.setAttribute('role', 'button'); c.classList.add('pick');
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } });
  }
  for (const c of bigShelf.querySelectorAll('[data-g]')) c.classList.add('pick');

  // filtres : seulement les catégories des jeux de la liste
  const used = new Set(GAMES.filter((g) => !g.big).map((g) => (INFO[g.id] || {}).genre));
  const fl = $('#filters');
  fl.innerHTML = GENRES.filter(([k]) => k === 'all' || used.has(k)).map(([k, l]) => `<button type="button" role="tab" data-f="${k}" aria-selected="${k === 'all'}"${k === 'all' ? ' class="on"' : ''}>${esc(l)}</button>`).join('');
  fl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    sfx('toggle', 0.35);
    for (const x of fl.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }
    let n = 0;
    for (const c of shelf.querySelectorAll('[data-g]')) { const ok = b.dataset.f === 'all' || (INFO[c.dataset.g] || {}).genre === b.dataset.f; c.hidden = !ok; n += ok; }
    $('#shelfCount').textContent = n + (n > 1 ? ' jeux' : ' jeu');
  });

  /* ------------------------------------------------ « Nouveau » / « Mis à jour » d'après le journal */
  // le début du journal suffit (le fichier entier pèse un demi-mégaoctet) ; un serveur qui ignore Range envoie tout
  fetch('CHANGELOG.md', { headers: { Range: 'bytes=0-24000' } }).then((r) => r.text()).then((md) => {
    const vers = md.split(/\n## /).slice(1, 6);   // les cinq dernières versions
    const tag = {};
    for (const v of vers) for (const g of GAMES) {
      const re = new RegExp('\\*\\*' + g.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\*\\* — (.*)', 'g');
      let m; while ((m = re.exec(v))) { if (/^Nouveau jeu/i.test(m[1])) tag[g.id] = 'new'; else if (!tag[g.id]) tag[g.id] = 'upd'; }
    }
    for (const c of document.querySelectorAll('#shelf [data-g], #bigShelf [data-g]')) {
      const t = tag[c.dataset.g]; if (!t) continue;
      c.querySelector('.cv').insertAdjacentHTML('beforeend', `<span class="flag ${t}">${t === 'new' ? 'Nouveau' : 'Mis à jour'}</span>`);
    }
  }).catch(() => {});

  /* ------------------------------------------------ liens de la barre et du pied de page */
  const click = (src, dst) => { const a = $(src), b = $(dst); if (a && b) a.onclick = () => b.click(); };
  click('#navNews', '#btnNews'); click('#footNews', '#btnNews'); click('#navBoard', '#btnBoard'); click('#footNet', '#btnNetTest');

  /* ------------------------------------------------ bouton Réglages : rangé dans la barre de l'écran affiché
     (au lieu de flotter par-dessus, où il cachait « Classement » dans le salon) */
  const setBtn = $('#hubSet');
  function placeSettings() {
    const host = $('#room').classList.contains('on') ? $('#room .topbar') : $('#home .nav');
    if (setBtn && host && setBtn.parentElement !== host) host.appendChild(setBtn);
  }
  if (new URLSearchParams(location.search).get('join')) $('.home').classList.add('invited');
  document.addEventListener('hub:screen', placeSettings); placeSettings();

  /* ------------------------------------------------ sons des boutons du Hub */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, .btn, a.linkbtn'); if (!b || b.disabled || b.closest('#spot, #filters, #bigShelf, .fi-x, .amenu, .gload')) return;
    if (b.id === 'btnHost' || b.id === 'btnSolo' || b.id === 'btnJoin' || /launch|go/i.test(b.id || '')) sfx('confirm', 0.45);
    else if (b.id === 'btnLeave') sfx('back', 0.45);
    else sfx('click', 0.5);
  }, true);
})();
