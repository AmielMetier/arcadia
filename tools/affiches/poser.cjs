// Pose les titres sur les images de Blender et écrit <jeu>/img/affiche.jpg (960 × 540). node tools/affiches/poser.cjs <dossier des images> [jeu…]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..', '..'), dir = path.resolve(process.argv[2]), only = process.argv.slice(3);
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.route(/^http:\/\/affiche\.local\//, (r) => { const u = decodeURIComponent(new URL(r.request().url()).pathname); const f = u.startsWith('/rendu/') ? path.join(dir, u.slice(7)) : path.join(ROOT, u); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 }); });
  await p.goto('http://affiche.local/tools/affiches/titres.html');
  for (const j of await p.evaluate(() => window.jeux)) { if ((only.length && !only.includes(j)) || !fs.existsSync(path.join(dir, j + '.png'))) continue; await p.evaluate((j) => window.affiche(j, '/rendu/' + j + '.png'), j); await p.screenshot({ path: path.join(ROOT, j, 'img', 'affiche.jpg'), type: 'jpeg', quality: 88 }); console.log(j); }
  await b.close();
})();
