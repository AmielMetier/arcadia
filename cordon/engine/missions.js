// CRS vs Manifs — les données du jeu, sans règle : terrain, quartiers, personnages, missions de la campagne, améliorations.
// Repère : x vers la droite, z vers le sud ; la manif vient du nord (z négatif), la ligne est à LINE_Z, la grille à GATE_Z.
export const MAP = { W: 15.5, NORTH: -30, SOUTH: 18, SPAWN: -27, LINE_Z: 6, GATE_Z: 15.5 };
export const VAN = { x: -8.5, z: 11.4, r: 1.7, basket: 2.5 };         // le fourgon ouvert : on y lance les casseurs
export const TRUCK = { x: 9.5, z: 11.4, r: 1.75, speed: 5.4, range: 12, cone: 0.3, cap: 100 };
export const STAND = { x: 10.2, z: -2, r: 1.7 };                      // l'étal de la boulangerie (mission 4)

// personnages de la foule. hp 0 : il ne se bat pas (il se lasse, `pat`) ; bad : à embarquer au fourgon
export const CK = { PAC: 0, CAS: 1, BRUTE: 2, MEGA: 3, TROT: 4, MAMIE: 5, VOL: 6 };
export const KINDS = [
  { nom: 'Manifestant', hp: 0, r: 0.38, m: 1, sp: [2.1, 2.6], breach: 3, pts: 5 },
  { nom: 'Casseur', hp: 3, r: 0.38, m: 1, sp: [3, 3.4], breach: 7, pts: 25, bad: true },
  { nom: 'Troisième ligne', hp: 6, r: 0.62, m: 4, sp: [2.2, 2.4], breach: 12, pts: 60, bad: true },
  { nom: 'Meneur', hp: 3, r: 0.4, m: 1, sp: [2.2, 2.4], breach: 8, pts: 50, bad: true },
  { nom: 'Trottinette', hp: 1, r: 0.42, m: 1.2, sp: [6, 6.8], breach: 6, pts: 30, bad: true },
  { nom: 'Mamie', hp: 0, r: 0.38, m: 1.5, sp: [1.35, 1.45], breach: 0, pts: 0 },
  { nom: 'Voleur de croissants', hp: 2, r: 0.38, m: 1, sp: [3.8, 4.2], breach: 6, pts: 40, bad: true },
];

export const BOSSES = {
  tracteur: { nom: 'Le Tracteur', sous: 'Il a du foin, et il est très en colère', hp: 42, r: 1.9 },
  sono: { nom: 'La Sono', sous: 'Quarante enceintes, zéro voisin content', hp: 54, r: 2.2 },
  canard: { nom: 'Le Canard', sous: 'Gonflable, géant, incontrôlable', hp: 70, r: 2.1 },
};

// Trois quartiers. `obs` : obstacles ronds (k : ce que la vue y dessine). Le milieu reste dégagé : c'est là qu'on se bat.
export const QUARTIERS = [
  { key: 'avenue', nom: 'Avenue des Croissants', heure: '9 h, grand soleil', obs: [
    { k: 'arbre', x: -13.4, z: -20, r: 0.8 }, { k: 'arbre', x: 13.4, z: -20, r: 0.8 }, { k: 'arbre', x: -13.4, z: -9, r: 0.8 }, { k: 'arbre', x: 13.4, z: -9, r: 0.8 },
    { k: 'arbre', x: -13.4, z: 2, r: 0.8 }, { k: 'arbre', x: 13.4, z: 2, r: 0.8 }, { k: 'kiosque', x: -8, z: -13, r: 1.5 }, { k: 'colonne', x: 7.5, z: -11, r: 1 } ] },
  { key: 'marche', nom: 'Place du Marché', heure: '19 h, fin de service', obs: [
    { k: 'fontaine', x: 0, z: -13, r: 2.5 }, { k: 'etal', x: -11, z: -16, r: 1.7 }, { k: 'etal', x: -11.5, z: -7, r: 1.7 }, { k: 'etal', x: 11, z: -14, r: 1.7 },
    { k: 'caisses', x: -7, z: -4, r: 0.8 }, { k: 'caisses', x: 6.4, z: -7, r: 0.8 }, { k: 'arbre', x: -13.4, z: 3, r: 0.8 }, { k: 'arbre', x: 13.4, z: 4, r: 0.8 } ] },
  { key: 'quais', nom: 'Les Quais', heure: 'Minuit, sous la pluie', obs: [
    { k: 'plot', x: -6, z: -10, r: 0.9 }, { k: 'plot', x: 6, z: -10, r: 0.9 }, { k: 'plot', x: -11, z: -3, r: 0.9 }, { k: 'plot', x: 11, z: -3, r: 0.9 },
    { k: 'conteneur', x: -11.5, z: -17, r: 1.9 }, { k: 'conteneur', x: 11.5, z: -19, r: 1.9 } ] },
];

// La campagne : trois missions par quartier, la troisième est un boss. mix : qui vient (pour deux chefs) ; pulse : secondes entre deux groupes.
export const MISSIONS = [
  { q: 0, titre: 'Mise en jambes', but: 'Tenez la ligne', astuce: 'Assomme un casseur, attrape-le, lance-le dans le fourgon.', mix: { pac: 20, cas: 4 }, pulse: 4.2 },
  { q: 0, titre: 'Attention, trottinettes', but: 'Tenez la ligne', astuce: 'Elles foncent dans les trous. Et ne touche pas à Mamie.', mix: { pac: 20, cas: 4, trot: 7, mamie: 1 }, pulse: 3.8 },
  { q: 0, titre: 'La colère du paysan', but: 'Arrêtez le tracteur', astuce: 'Esquive quand il fonce, tape quand il cale. Les bottes de foin roulent !', boss: 'tracteur', mix: { pac: 14, cas: 3 }, pulse: 6 },
  { q: 1, titre: 'Touche pas à mon croissant', but: 'Protégez la boulangerie', astuce: 'Rattrape les voleurs avant qu\'ils remontent la place.', obj: 'vol', mix: { pac: 16, cas: 4, vol: 10, mamie: 1 }, pulse: 3.8 },
  { q: 1, titre: 'Troisième mi-temps', but: 'Tenez la ligne', astuce: 'Un rugbyman gratte le sol : écarte-toi, il finira sonné.', mix: { pac: 22, cas: 4, brute: 4, mega: 2 }, pulse: 4 },
  { q: 1, titre: 'Tapage nocturne', but: 'Débranchez la sono', astuce: 'Un coup de bouclier au bon moment arrête l\'onde de choc.', boss: 'sono', mix: { pac: 22, cas: 4, trot: 3 }, pulse: 6 },
  { q: 2, titre: 'Tous ensemble', but: 'Tenez la ligne', astuce: 'Le meneur excite les autres : lui d\'abord.', mix: { pac: 28, cas: 6, brute: 3, mega: 3, trot: 5, mamie: 1 }, pulse: 3.4 },
  { q: 2, titre: 'Le ministre est en retard', but: 'Escortez la voiture vers le nord', astuce: 'Elle n\'avance que si la voie est libre : ouvre-lui la route.', obj: 'vip', mix: { pac: 26, cas: 6, brute: 3, trot: 4 }, pulse: 3.2 },
  { q: 2, titre: 'Coin-coin', but: 'Dégonflez le canard', astuce: 'Sors de son ombre avant qu\'il retombe.', boss: 'canard', mix: { pac: 20, cas: 6, mega: 2 }, pulse: 6 },
];

// Améliorations : une à choisir entre deux missions, chacun la sienne. max : nombre de fois qu'on peut la prendre.
export const PERKS = {
  mousse: { nom: 'Bouclier XXL', desc: 'Tes coups portent plus loin et plus large.', max: 2 },
  ressort: { nom: 'Bouclier à ressort', desc: 'Tes coups envoient valser, et les projectiles repartent d\'où ils viennent.', max: 2 },
  rollers: { nom: 'Rollers de service', desc: 'Tu cours plus vite et ta percée va plus loin.', max: 2 },
  cafe: { nom: 'Café serré', desc: 'Tout se recharge 20 % plus vite.', max: 2 },
  banane: { nom: 'Peaux de banane', desc: 'Ta percée sème des peaux de banane derrière toi.', max: 1 },
  tarte: { nom: 'Tartes à la crème', desc: 'Un coup sur trois lance une tarte droit devant.', max: 2 },
  chien: { nom: 'Rex, brigade canine', desc: 'Un chien ramène au fourgon les casseurs assommés.', max: 2 },
  bras: { nom: 'Bras de déménageur', desc: 'Tu lances plus loin, et l\'atterrissage renverse tout autour.', max: 2 },
  gants: { nom: 'Main lourde', desc: 'Tes coups font plus de dégâts.', max: 2 },
  renfort: { nom: 'Renfort', desc: 'Un agent de plus dans ta section.', max: 3 },
  sifflet: { nom: 'Sifflet réglementaire', desc: 'La charge de ta section sonne tout le monde autour de toi.', max: 1 },
  fumee: { nom: 'Caisse de fumigènes', desc: 'Deux fumigènes de plus par mission.', max: 2 },
  medaille: { nom: 'Médaille du préfet', desc: 'Il est fier de toi : sa patience remonte de 30.', max: 9 },
};
export const PERK_KEYS = Object.keys(PERKS);

export const FORMS = ['ligne', 'coin', 'cercle'];
// places d'une formation, dans le repère du chef : [latéral, avant]
export function formSlots(form, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) + 1; // de part et d'autre du chef : lui est devant, au milieu de l'action
    if (form === 0) out.push([s * (0.25 + k * 1.2), 0.3]);
    else if (form === 1) out.push([s * k * 1.05, 0.2 - k * 0.8]);
    else { const r = Math.max(1.7, n * 0.36), a = (i / n) * Math.PI * 2; out.push([Math.sin(a) * r, Math.cos(a) * r]); }
  }
  return out;
}

const KEYS = { pac: CK.PAC, cas: CK.CAS, brute: CK.BRUTE, mega: CK.MEGA, trot: CK.TROT, mamie: CK.MAMIE, vol: CK.VOL };
// la mission n (à partir de 1), pour np chefs ; au-delà de la campagne, on recommence en plus corsé
export function missionOf(n) { const i = (n - 1) % MISSIONS.length; return { ...MISSIONS[i], lap: Math.floor((n - 1) / MISSIONS.length), i }; }
export function mixOf(n, np, level = 'normal') {
  const m = missionOf(n), k = (0.75 + 0.22 * Math.max(1, np)) * (1 + 0.35 * m.lap) * ({ facile: 0.75, normal: 1, expert: 1.3 }[level] || 1);
  const out = [];
  for (const [key, v] of Object.entries(m.mix)) { const c = key === 'mamie' ? v : Math.max(1, Math.round(v * k)); for (let i = 0; i < c; i++) out.push(KEYS[key]); }
  return out;
}
