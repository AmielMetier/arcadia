// Lance les tests du dépôt les uns après les autres, résume, et sort en erreur si l'un échoue.
//   node tools/test-suite-runner.mjs            tous (sauf ceux qui ouvrent un vrai navigateur)
//   node tools/test-suite-runner.mjs 2/4        le deuxième quart (pour GitHub Actions, .github/workflows/tests.yml)
//   node tools/test-suite-runner.mjs golf       ceux dont le nom contient « golf »
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const NAVIGATEUR = ['test-odyssee-ecrans.mjs', 'test-odyssee-arenes-jeu.mjs'];   // Playwright : à lancer à la main
const arg = process.argv[2] || '', part = /^(\d+)\/(\d+)$/.exec(arg);
// les plus longs d'abord, répartis à tour de rôle : les parts durent à peu près autant
const LONGS = ['royale', 'golf', 'minigolf', 'bastion', 'backrooms', 'outbreak', 'net', 'odyssee-donjons', 'pokemon-net', 'calcul', 'odyssee-story', 'rules'].map((n) => `test-${n}.mjs`);
const rang = (f) => (LONGS.includes(f) ? LONGS.indexOf(f) : LONGS.length);
let files = fs.readdirSync('tools').filter((f) => /^(test|check)-.*\.mjs$/.test(f) && f !== 'test-suite-runner.mjs' && !NAVIGATEUR.includes(f))
  .sort((a, b) => rang(a) - rang(b) || a.localeCompare(b));
if (part) files = files.filter((_, i) => i % +part[2] === +part[1] - 1);
else if (arg) files = files.filter((f) => f.includes(arg));

const rates = [];
for (const f of files) {
  const t = Date.now();
  const r = spawnSync(process.execPath, ['--experimental-detect-module', '--import', './tools/hasard-fixe.mjs', 'tools/' + f], { encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  console.log(`${r.status === 0 ? 'ok   ' : 'ÉCHEC'} ${f} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  if (r.status !== 0) rates.push([f, ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-25).join('\n')]);
}
for (const [f, txt] of rates) console.error(`\n===== ${f}\n${txt}`);
console.log(`\n${files.length - rates.length} suites sur ${files.length} au vert`);
process.exit(rates.length || !files.length ? 1 : 0);
