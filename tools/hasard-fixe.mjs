// Chargé avant chaque test par tools/test-suite-runner.mjs : Math.random suit toujours la même suite de nombres, pour qu'un
// test rouge vienne d'un changement et pas d'un tirage malchanceux. Autre suite : HASARD=2 node tools/test-suite-runner.mjs
let a = (Number(process.env.HASARD) || 1) * 0x9e3779b9 >>> 0;
Math.random = () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
