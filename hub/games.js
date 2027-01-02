/* Registre des jeux du Hub. Ajouter un jeu = ajouter une entrée ici et un dossier avec son index.html. */
window.HUB_GAMES = [
  {
    id: 'dogfight',
    title: 'Dogfight 3D',
    pitch: 'Combats aériens au ras des îles, six chasseurs au choix.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Bataille aérienne',
    desc: 'Choisis ton chasseur parmi six, vise au canon et au missile, et combats au ras de vrais reliefs (îles Éoliennes, Tenerife, Kauai, Lofoten) : chacun pour soi, en équipes, en tenant des zones, en duel ou autour d\'un gros transport.',
    url: 'dogfight/',
    minPlayers: 1, maxPlayers: 6, maxWithBots: 6,
    accent: '#2563eb',
    icon: '✈️', score: 'Éliminations',
    settings: [
      { key: 'mode', label: 'Mode', options: [['chacun', 'Chacun pour soi'], ['equipes', 'Équipes'], ['domination', 'Domination (zones à tenir)'], ['duel', 'Duel (le gagnant reste)'], ['escorte', 'Escorte (protège le transport)']], def: 'chacun' },
      { key: 'map', label: 'Carte', options: [['eoliennes', 'Îles Éoliennes'], ['teno', 'Tenerife (Teno)'], ['kauai', 'Kauai (Nā Pali)'], ['lofoten', 'Lofoten']], def: 'eoliennes' },
      { key: 'kills', label: 'Objectif à atteindre', options: [[5, '5'], [8, '8'], [15, '15']], def: 8 },
      { key: 'time', label: 'Durée', options: [[300, '5 min'], [480, '8 min'], [600, '10 min']], def: 300 },
      { key: 'bots', label: 'Pilotes IA (Bots)', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], def: 3 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'As du ciel (Difficile)']], def: 'normal' },
    ],
    cover: 'dogfight/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'drift',
    pc: true, // clavier, souris ou manette, aucune commande tactile : désactivé sur mobile, voir HUB_MOBILE en bas
    title: 'Duo Drift',
    pitch: 'Courses vues du ciel, batailles et foot en voiture.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Course & bataille',
    desc: 'Courses vues du ciel, batailles et foot en voiture : drifte, percute et décroche le Grand Prix.',
    url: 'drift/',
    minPlayers: 1, maxPlayers: 5,
    accent: '#ff4b2b',
    icon: '🏎️', score: 'Meilleurs points', // classement : émoji des dernières parties, libellé et unité du meilleur score
    cover: 'drift/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'david',
    title: 'DavidSimulator',
    pitch: "Le Monopoly de Nice : achète la Prom' et ruine tes potes.", // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Édition Nice',
    desc: 'Le Monopoly de Nice : achète la Prom\', construis à Saint-Roch et ruine tes potes.',
    url: 'david/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#1C5FB4',
    icon: '🎲', score: 'Meilleur patrimoine', scoreUnit: ' €',
    settings: [
      { key: 'mode', label: 'Mode', options: [['classic', 'Classique'], ['express', 'Express · 40 min']], def: 'classic' },
      { key: 'teams', label: 'Équipes', options: [['solo', 'Chacun pour soi'], ['2v2', '2 contre 2']], def: 'solo' },
      { key: 'bots', label: 'Bots', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3']], def: 1 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'cash', label: 'Argent de départ', group: 'Règles maison', options: [[1000, '1 000 €'], [1500, '1 500 €'], [2000, '2 000 €'], [2500, '2 500 €']], def: 1500 },
      { key: 'jackpot', label: 'Cagnotte au Parc gratuit', options: [[0, 'Non'], [1, 'Oui']], def: 0 },
      { key: 'doubleGo', label: 'Salaire doublé pile sur Départ', options: [[0, 'Non'], [1, 'Oui']], def: 0 },
      { key: 'auctions', label: 'Enchères', options: [[1, 'Oui'], [0, 'Non']], def: 1 },
    ],
    cover: 'david/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'calcul',
    title: 'Tête de Calcul',
    pitch: "Le duel de calcul mental où l'on peut saboter les autres.", // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Duel de calcul mental',
    desc: 'Le duel de calcul mental où le plus rapide gagne… et peut saboter les autres.',
    url: 'calcul/',
    minPlayers: 1, maxPlayers: 6, maxWithBots: 8, // 6 joueurs au plus, et jusqu'à 8 avec les bots
    accent: '#ff5fa2',
    icon: '🧮', score: 'Meilleur score',
    settings: [
      { key: 'mode', label: 'Mode', options: [['classic', 'Classique'], ['chartier', 'The Candidate'], ['peril', 'Péril'], ['eclair', 'Éclair']], def: 'classic' },
      { key: 'theme', label: 'Questions', options: [['mix', 'Mélangé'], ['base', '4 opérations'], ['malin', 'Astuces'], ['frac', 'Fractions'], ['logique', 'Logique'], ['flash', 'Vrai/Faux'], ['algebre', 'Équations'], ['geo', 'Géométrie'], ['vite', 'Vitesse'], ['compte', 'Compte est bon']], def: 'mix' },
      { key: 'len', label: 'Longueur', options: [[10, '10 questions'], [15, '15 questions'], [20, '20 questions'], [30, '30 questions']], def: 10 },
      { key: 'diff', label: 'Difficulté', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'bots', label: 'Bots', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], def: 1 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'sabotage', label: 'Sabotage', group: 'Règles maison', options: [[1, 'Oui'], [0, 'Non']], def: 1, notMode: 'chartier' },
      { key: 'finale', label: 'Dernière question quitte ou double', options: [[1, 'Oui'], [0, 'Non']], def: 1 },
      // règles de The Candidate (affichées seulement dans ce mode)
      { key: 'module', label: 'Poste à pourvoir', group: 'The Candidate', options: [['gen', 'Généraliste'], ['trading', 'Trading'], ['ma', 'M&A'], ['quant', 'Quant'], ['risk', 'Risques']], def: 'gen', onlyMode: 'chartier' },
      { key: 'interview', label: 'Mode entretien (questions d\'embauche)', options: [[0, 'Non'], [1, 'Oui']], def: 0, onlyMode: 'chartier' },
      { key: 'lives', label: 'Vies par candidat', options: [[2, '2'], [3, '3'], [5, '5']], def: 3, onlyMode: 'chartier' },
      { key: 'jokers', label: 'Jokers (50/50, ami)', options: [[1, 'Oui'], [0, 'Non']], def: 1, onlyMode: 'chartier' },
      { key: 'code', label: 'Épreuve de code Python', options: [[1, 'Oui'], [0, 'Non']], def: 1, onlyMode: 'chartier' },
      { key: 'sql', label: 'Épreuve SQL', options: [[1, 'Oui'], [0, 'Non']], def: 1, onlyMode: 'chartier' },
      { key: 'cut', label: 'Le dernier coupé à chaque tour', options: [[1, 'Oui'], [0, 'Non']], def: 1, onlyMode: 'chartier' },
      { key: 'duel', label: 'Face-à-face final', options: [[1, 'Oui'], [0, 'Non']], def: 1, onlyMode: 'chartier' },
      { key: 'chsab', label: 'Sabotage', options: [[0, 'Non'], [1, 'Oui']], def: 0, onlyMode: 'chartier' },
    ],
    cover: 'calcul/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'bastion',
    pc: true, // clavier, souris ou manette, aucune commande tactile : désactivé sur mobile, voir HUB_MOBILE en bas
    title: 'Bastion Clash',
    pitch: 'Récolte, bâtis ta base et lance ton armée sur celle des autres.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Stratégie en temps réel',
    desc: 'Récolte, bâtis ta base et lance ton armée à l\'assaut des bastions adverses.',
    url: 'bastion/',
    minPlayers: 1, maxPlayers: 4,
    accent: '#2fbf71',
    icon: '🏰', score: 'Meilleur score',
    settings: [
      { key: 'map', label: 'Champ de bataille', options: [['vallee', '🌲 Vallée Tempérée (Classique)'], ['magma', '🌋 Fissures de Magma (+Gaz & Chokepoints)'], ['glace', '❄️ Glacier Boréal (+Vitesse & Forage Rapide)'], ['desert', '🏜️ Canyon de Cuivre (Oasis & Récolte Rapide)'], ['ruines', '🌃 Ruines Néon (Nuit & Avant-postes Riches)']], def: 'vallee' },
      { key: 'mode', label: 'Format & Équipes', options: [
        ['ffa', 'Chacun pour soi (FFA)'],
        ['1v1', 'Duel 1 contre 1 (carte dédiée)'],
        ['waves', 'Coop : Défense contre des vagues'],
        ['2v2_coop', '2v2 Coop : Humains ensemble vs Bots'],
        ['2v2_duel', '2v2 Duel : Humain + Bot vs Humain + Bot'],
        ['2v2_pvp', '2v2 PvP : Joueurs 1 & 2 vs Joueurs 3 & 4'],
      ], def: 'ffa' },
      { key: 'factions', label: 'Factions', options: [['libre', 'Au choix de chacun'], ['terran', '🛡️ Tous Terriens'], ['synth', '💠 Tous Synthèse'], ['random', '🎲 Au hasard']], def: 'libre' },
      { key: 'pace', label: 'Rythme', options: [['standard', 'Standard'], ['blitz', 'Blitz (plus rapide)']], def: 'standard' },
      { key: 'bots', label: 'Bots', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3']], def: 1 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
    ],
    cover: 'bastion/img/affiche.jpg?v=5', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'outbreak',
    title: 'Outbreak : Secteur Zéro',
    pitch: "Survie zombie en équipe : choisis ta classe et tenez jusqu'au boss.", // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Secteur Zéro',
    desc: 'Survie zombie en équipe : choisis ta classe et tenez jusqu\'au boss, jusque dans les rues de Nice.',
    url: 'outbreak/',
    minPlayers: 1, maxPlayers: 5,
    accent: '#f43f5e',
    icon: '🧟', score: 'Meilleur score',
    settings: [
      { key: 'mode', label: 'Mode', options: [['campaign', 'Campagne · 7 salles'], ['survival', 'Survie · vagues infinies'], ['defense', 'Défense · tenir le fort']], def: 'campaign' },
      { key: 'difficulty', label: 'Difficulté', options: [['arcade', 'Arcade'], ['normal', 'Normale'], ['hardcore', 'Cauchemar']], def: 'normal' },
      { key: 'bots', label: 'Équipiers IA', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3']], def: 1 },
      { key: 'startWeapon', label: 'Arme de départ', options: [['pistol', 'Pistolet'], ['shotgun', 'Fusil à pompe'], ['smg', 'Mitraillette']], def: 'pistol' },
      { key: 'sector', label: 'Secteur', options: [['random', 'Au hasard'], ['lab', 'Labo'], ['sewers', 'Égouts'], ['hospital', 'Hôpital'], ['metro', 'Métro'], ['nice', 'Rues de Nice']], def: 'random' },
    ],
    cover: 'outbreak/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'filrouge',
    title: 'Fil Rouge',
    pitch: "L'un voit la bombe, l'autre a le manuel. Parlez-vous vite.", // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Désamorçage à deux',
    desc: 'L\'un voit la bombe, l\'autre a le manuel : parlez-vous pour couper le bon fil à temps.',
    url: 'filrouge/',
    minPlayers: 2, maxPlayers: 6,
    accent: '#c8102e',
    icon: '💣', score: 'Secondes restantes',
    settings: [
      { key: 'mode', label: 'Mode', options: [['coop', '🤝 Coopération'], ['versus', '⚔️ Duel · 2 contre 2']], def: 'coop' },
      { key: 'diff', label: 'Bombe', options: [['initiation', 'Initiation · 2 modules'], ['facile', 'Facile · 3'], ['normal', 'Moyen · 5'], ['expert', 'Difficile · 7']], def: 'facile' },
      { key: 'strikes', label: 'Fautes permises', options: [[1, '1'], [3, '3'], [5, '5']], def: 3 },
      { key: 'sabotage', label: 'Sabotages en duel', group: 'Règles maison', options: [[1, 'Oui'], [0, 'Non']], def: 1 },
    ],
    cover: 'filrouge/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'kart',
    pc: true, // clavier, souris ou manette, aucune commande tactile : désactivé sur mobile, voir HUB_MOBILE en bas
    title: 'Cyber Kart GP',
    pitch: 'Tournois de kart en 3D, avec un T-Rex qui traverse la piste.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Grand Prix',
    desc: 'Du kart en 3D sur sept circuits vivants : un T-Rex traverse la jungle, un dragon crache son feu sur le château, un kraken frappe les abysses. Coupes avec podium et médailles, élimination ou course libre, 12 pilotes.',
    url: 'kart/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#5ff3ff',
    icon: '🏎️', score: 'Meilleurs points',
    cover: 'kart/img/affiche.jpg?v=6', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'convoy',
    title: 'Convoy Storm',
    pitch: 'Garde la chaudière du train en vie et traverse le blizzard.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Survie dans le blizzard',
    desc: 'Gardez la chaudière du train en vie et traversez le blizzard jusqu\'à Fort-Givre.',
    url: 'convoy/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#9fd3ff',
    icon: '🚂', score: 'Meilleure distance (m)',
    settings: [
      { key: 'mode', label: 'Mode', options: [['expedition', 'Expédition'], ['endless', 'Sans fin']], def: 'expedition' },
      { key: 'difficulty', label: 'Difficulté', options: [['facile', 'Facile'], ['normal', 'Normale'], ['blizzard', 'Blizzard']], def: 'normal' },
    ],
    cover: 'convoy/img/affiche.jpg?v=5', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'fief',
    title: 'Fief Maudit',
    pitch: 'Bûcherons le jour, survivants la nuit : tenez dix nuits.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Survie médiévale en coop, jusqu\'à 6',
    desc: 'Les derniers habitants d\'un village en ruine. Le jour, abats les arbres et rentre le bois ; la nuit, garde les braseros allumés pendant que les morts sortent de la brume. Relevez les maisons, la forge, le moulin et la chapelle, gardez des vivres, tenez dix nuits, dont deux sièges du chevalier noir, puis descendez dans la crypte abattre le Roi-Squelette.',
    url: 'fief/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#e08a3a',
    icon: '🪓', score: 'Nuits tenues et squelettes abattus',
    settings: [
      { key: 'mode', label: 'Mode', options: [['expedition', 'Expédition (10 nuits)'], ['sansfin', 'Sans fin']], def: 'expedition' },
      { key: 'diff', label: 'Difficulté', options: [['paisible', 'Paisible'], ['normale', 'Normale'], ['peste', 'Peste noire']], def: 'normale' },
      { key: 'bots', label: 'Équipiers IA', options: [[0, 'Aucun'], [1, '1 chevalier'], [2, '2 chevaliers']], def: 1 },
    ],
    cover: 'fief/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'golf',
    title: 'Birdie Party',
    pitch: 'Du golf en 3D sur 48 trous, du parcours de campagne au désert.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Golf 3D entre potes',
    desc: 'Du golf en 3D sur 48 trous, de la campagne au désert, dont 18 géants de plus d\'un demi-kilomètre : joue avec le vent, seul ou en équipes.',
    url: 'golf/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#5cc425',
    icon: '⛳', score: 'Meilleur Stableford',
    // parcours, équipes, bots, vent et moment se choisissent sur l'écran d'accueil du jeu (golf/view/home.js)
    bots: true,
    cover: 'golf/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'pokemon',
    title: 'Poké Duel',
    pitch: 'Compose ton équipe et bats tes potes en tournoi.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Tournoi 3v3',
    desc: "Draft tes Pokémon parmi des centaines (générations 1 à 6, Méga-Évolutions comprises), donne-leur un objet et affronte tes potes en tournoi jusqu'à la finale : en 3 contre 3, en double façon VGC ou à 2 joueurs contre 2.",
    url: 'pokemon/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#ffcb05',
    icon: '🏟️', score: 'Record de matchs gagnés',
    settings: [
      { key: 'timer', label: 'Chrono par tour', options: [[15, '15 s (Blitz)'], [25, '25 s (Normal)'], [40, '40 s (Stratégique)']], def: 25 },
      { key: 'format', label: 'Format', options: [['single', '1 contre 1 (équipe de 3)'], ['vgc', 'VGC (2 Pokémon chacun)'], ['multi', '2 joueurs contre 2']], def: 'single' },
      { key: 'gen', label: 'Génération', options: [['all', 'Gens 1 à 6 (tous)'], ['classiques', 'Les iconiques'], ['kanto', 'Gen 1 (Kanto)'], ['hoenn', 'Gen 2 & 3 (Johto & Hoenn)'], ['sinnoh', 'Gen 4 (Sinnoh)'], ['unys', 'Gen 5 (Unys)'], ['kalos', 'Gen 6 (Kalos)']], def: 'all' },
      { key: 'final', label: 'Finale', options: [[3, '2 manches gagnantes'], [1, 'Une seule manche']], def: 3 },
      { key: 'bots', label: 'Places libres', options: [[1, 'Remplies par des bots'], [0, 'Qualifié d\'office']], def: 1 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
    ],
    cover: 'pokemon/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'odyssee',
    title: 'Odyssée',
    pitch: 'Une vraie aventure Pokémon façon DS, à croiser avec tes potes.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Aventure façon DS',
    desc: 'Une grande aventure Pokémon en fausse 3D, comme sur DS : 8 arènes, la Team Éclipse, Lugia Obscur, le Conseil 4 et la Ligue. Chacun mène son aventure, sauvegardée en ligne sur son compte, et on se croise dans la région pour échanger et se défier.',
    url: 'odyssee/',
    minPlayers: 1, maxPlayers: 6,
    big: true, // « Gros jeux » : un jeu beaucoup plus complet, rangé à part à l'accueil et dans le salon
    accent: '#5a88c8',
    cover: 'odyssee/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'minigolf',
    title: 'Mini-Golf Party',
    pitch: '72 trous délirants : loopings, lave, glace et plafonds aimantés.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Parcours déjantés',
    desc: 'Du mini-golf en 3D à la souris ou au doigt : 72 trous sur dix parcours, dont le Marathon et ses 18 trous géants, avec loopings, plafonds aimantés, glace, boue et lave.',
    url: 'minigolf/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#2e8b57',
    icon: '🕳️',
    cover: 'minigolf/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'royale',
    pc: true, // clavier, souris ou manette, aucune commande tactile : désactivé sur mobile, voir HUB_MOBILE en bas
    title: 'Island Rush',
    pitch: 'Battle royale sur une île : saute, fouille, construis, survis.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Battle royale sur une île',
    desc: 'Saute de la montgolfière sur une île d\'un kilomètre carré, fouille maisons et coffres, casse et construis, et sois le dernier debout quand la tempête se referme. Les places libres sont prises par des bots. Au clavier et à la souris, ou à la manette.',
    url: 'royale/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#3d9fd9',
    icon: '🏝️',
    settings: [
      { key: 'mode', label: 'Mode', options: [['partie', 'Battle royale'], ['exploration', 'Exploration · sans combat']], def: 'partie' },
      { key: 'places', label: 'Joueurs sur l\'île', options: [[30, '30'], [45, '45'], [60, '60']], def: 45 },
      { key: 'teams', label: 'Équipes', options: [[1, 'Solo'], [2, 'Duos'], [3, 'Trios']], def: 1, notMode: 'exploration' },
      { key: 'level', label: 'Niveau des bots', options: [['auto', 'Auto (selon vos parties)'], ['facile', 'Facile'], ['normal', 'Moyen'], ['difficile', 'Difficile']], def: 'auto' },
      { key: 'time', label: 'Moment', options: [['jour', 'Jour'], ['crepuscule', 'Crépuscule'], ['soir', 'Soir']], def: 'jour' },
    ],
    cover: 'royale/img/affiche.jpg?v=5', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'mollo',
    title: 'Mollo !',
    pitch: 'Des pantins tout mous se bagarrent au-dessus du vide.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Le dernier debout gagne',
    desc: 'Bagarre de pantins tout mous au-dessus du vide : cogne, assomme, attrape, soulève et jette tes potes depuis six arènes, des toits à l\'incinérateur. Ramasse une poêle ou un pétard, rattrape-toi au rebord, hisse-toi, et méfie-toi des rouleaux à pointes.',
    url: 'mollo/',
    minPlayers: 1, maxPlayers: 6, maxWithBots: 8, // 6 joueurs au plus, et jusqu'à 8 pantins avec les bots
    accent: '#ffc531',
    icon: '🥊', score: 'Record de manches gagnées',
    settings: [
      { key: 'goal', label: 'Manches à gagner', options: [[2, '2'], [3, '3'], [5, '5']], def: 3 },
      { key: 'bots', label: 'Bots', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7']], def: 2 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'hazards', label: 'Pièges du décor', group: 'Règles maison', options: [[1, 'Oui'], [0, 'Non']], def: 1 },
      { key: 'items', label: 'Objets', group: 'Règles maison', options: [[1, 'Oui'], [0, 'Non']], def: 1 },
    ],
    cover: 'mollo/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'sitenoir',
    title: 'Site Noir',
    pitch: "Des enquêteurs, une lampe, et l'un de vous peut jouer le monstre.", // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Un monstre contre l\'équipe',
    desc: 'Horreur à la première personne : trois ou quatre enquêteurs entrent dans un complexe abandonné avec une lampe et une batterie. Trouvez le badge, la clé, les fusibles, relancez le générateur et remontez avec une preuve. L\'un de vous peut jouer le monstre : il voit dans le noir, coupe les lumières et bloque les portes.',
    url: 'sitenoir/',
    minPlayers: 1, maxPlayers: 6,
    accent: '#e8a53a',
    icon: '🔦', score: 'Record de points',
    settings: [
      { key: 'monster', label: 'Le monstre', options: [['random', 'Au hasard'], ['host', 'L\'hôte'], ['bot', 'Un bot']], def: 'random' },
      { key: 'places', label: 'Enquêteurs', options: [[3, '3'], [4, '4']], def: 4 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'duree', label: 'Durée', options: [[10, '10 min'], [15, '15 min'], [20, '20 min']], def: 15 },
    ],
    cover: 'sitenoir/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'mystery',
    title: 'Mystère Mystère',
    pitch: 'Un manoir, un meurtrier caché parmi les invités, un shérif armé.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Un meurtrier parmi les invités',
    desc: 'Murder mystery à la première personne dans un manoir à trois étages : un meurtrier caché au couteau, un shérif au revolver, et des innocents qui ramassent l\'or. Passages secrets, coupures de courant, revolver qui tombe : trouve qui c\'est avant qu\'il ne soit trop tard.',
    url: 'mystery/',
    minPlayers: 1, maxPlayers: 6, maxWithBots: 12,
    accent: '#ff4d5e',
    icon: '🔪', score: 'Record de points',
    settings: [
      { key: 'mode', label: 'Mode', options: [['classic', 'Manches'], ['explore', 'Découverte (sans rôles)']], def: 'classic' },
      { key: 'bots', label: 'Bots en plus', options: [[0, 'Aucun'], [2, '2'], [4, '4'], [6, '6'], [8, '8']], def: 4 },
      { key: 'level', label: 'Niveau des bots', options: [['facile', 'Facile'], ['normal', 'Moyen'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'time', label: 'Durée d\'une manche', options: [[120, '2 min'], [180, '3 min'], [240, '4 min']], def: 180 },
    ],
    cover: 'mystery/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'backrooms',
    pc: 'lourd', // il a un joystick tactile, mais plus de 300 Mo de textures : un téléphone cale. Désactivé sur mobile, voir HUB_MOBILE en bas
    title: 'The Backrooms',
    pitch: 'Perds-toi dans un endroit étrange et immense, et trouve la sortie.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Survie & Horreur',
    // volontairement vague : ce qu'on y trouve se découvre en jouant
    desc: 'Seul ou à plusieurs, perds-toi dans un endroit étrange et immense… et trouve comment en sortir.',
    url: 'backrooms/',
    minPlayers: 1, maxPlayers: 6, maxWithBots: 6,
    big: true, // « Gros jeux » : un jeu beaucoup plus complet, rangé à part à l'accueil et dans le salon
    accent: '#eab308',
    icon: '🚪', score: 'Cassettes trouvées',
    settings: [
      { key: 'difficulty', label: 'Difficulté de l\'entité', options: [['normal', 'Normale'], ['hard', 'Rapide & Agressive'], ['peaceful', 'Exploration (Sans monstre)']], def: 'normal' },
      { key: 'monsters', label: 'Monstres', options: [['normal', 'Normal'], ['vip', '⭐ VIP mode', { vip: true }]], def: 'normal' },
      // VIP seulement (caché aux autres par hub/vip.js) : toute l'équipe part du level choisi par l'hôte
      // (START_LEVELS dans backrooms/engine/sim.js : chaque level du moteur doit y être)
      { key: 'start', label: '⭐ Niveau de départ', vip: true, options: [[0, 'Level 0'], [1, 'Level 1'], [37, 'Level 37 · Poolrooms'], [2, 'Level 2 · Tuyauteries'], [5, 'Level 5 · Terror Hotel'], [7, 'Level 7 · Thalassophobia'], [17, 'Level 17 · Mall']], def: 0 },
      { key: 'map', label: 'Carte', options: [['random', 'Au hasard'], ['daily', '🗓️ Carte du jour (la même pour tous)']], def: 'random' },
    ],
    cover: 'backrooms/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'survival',
    pc: true, // clavier et souris, aucune commande tactile : désactivé sur mobile, voir HUB_MOBILE en bas
    title: 'Arcadia Survival',
    pitch: 'Échoue sur une plage, apprivoise un dinosaure, explore sept îles et leurs grottes.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Survie et dinosaures, jusqu\'à 6',
    desc: 'Tu t\'échoues sans rien sur un archipel peuplé de dinosaures. Ramasse, fabrique, construis un abri, tiens face au froid et aux prédateurs. Vingt-sept créatures y vivent, en troupeaux, en meutes ou en solitaire. Endors un Tricératops ou un Carnotaurus, apprivoise-le, selle-le et pars en radeau vers les autres îles : jungle, savane, neige, volcan, marais et récif. Puis viennent le fer, la forge, les armures et le voilier. Le monde est gardé d\'une partie à l\'autre.',
    url: 'survival/',
    minPlayers: 1, maxPlayers: 6,
    big: true, // « Gros jeux » : un jeu beaucoup plus complet, rangé à part à l'accueil et dans le salon
    accent: '#e6a84c',
    icon: '🦖',
    settings: [
      { key: 'mode', label: 'Entre joueurs', options: [['coop', 'Coopération'], ['pvp', 'Combats permis']], def: 'coop' },
      { key: 'diff', label: 'Difficulté', options: [['paisible', 'Paisible'], ['normale', 'Normale'], ['sauvage', 'Sauvage']], def: 'normale' },
    ],
    cover: 'survival/img/affiche.jpg?v=2', // affiche 960 × 540 : image du jeu (tools/survie/film.mjs)
  },
  {
    id: 'casino',
    title: 'Arcadia Casino',
    pitch: 'Machines à sous, roulette, blackjack et baccara, avec de l\'argent pour de faux.',
    tag: 'Casino 3D, argent fictif',
    desc: 'Entre dans un grand casino en 3D avec tes 5 € fictifs du jour : machines à sous, roulette sur grand écran avec tout le salon, blackjack, Casino Hold\'em, baccara, caisses à ouvrir, trois défis par jour, grande roue gratuite toutes les 3 h, et un classement du gain net entre potes.',
    url: 'casino/',
    minPlayers: 1, maxPlayers: 6,
    big: true, // « Gros jeux » : un jeu beaucoup plus complet, rangé à part à l'accueil et dans le salon
    accent: '#ffd34d',
    icon: '🎰',
    settings: [],
    cover: 'casino/img/affiche.jpg?v=2', // affiche 960 × 540 : cartes et jetons devant la salle du jeu (tools/casino-affiche.py)
  },
  {
    id: 'synapse',
    title: 'Synapse',
    pitch: 'Six épreuves de réflexes et de rythme, cinq minutes par jour.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Réflexes & rythme',
    desc: 'Six épreuves de réflexes et de rythme et une session de 5 minutes par jour : la difficulté suit ton niveau, et un tableau de bord garde tes progrès.',
    url: 'synapse/',
    minPlayers: 1, maxPlayers: 6, // chacun joue de son côté ; les résultats restent dans le navigateur (pas de classement)
    accent: '#38bdf8',
    cover: 'synapse/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'cordon',
    title: 'CRS vs Manifs',
    pitch: 'Assomme les casseurs et lance-les dans le fourgon, façon basket.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Baston burlesque, à 4',
    desc: 'Tu mènes une section de CRS face à une manif de clowns : fonce dans le tas, attrape les casseurs et marque des paniers dans le fourgon. Neuf missions, trois quartiers, trois boss (dont un canard géant) et des améliorations à choisir.',
    url: 'cordon/',
    minPlayers: 1, maxPlayers: 4,
    accent: '#ffcf33',
    icon: '🛡️', score: 'Meilleur score',
    settings: [
      { key: 'mode', label: 'Partie', options: [['campagne', 'Campagne (9 missions)'], ['infini', 'Sans fin']], def: 'campagne' },
      { key: 'level', label: 'Difficulté', options: [['facile', 'Facile'], ['normal', 'Normale'], ['expert', 'Difficile']], def: 'normal' },
      { key: 'bots', label: 'Chefs IA (Bots)', options: [[0, 'Aucun'], [1, '1'], [2, '2'], [3, '3']], def: 1 },
    ],
    cover: 'cordon/img/affiche.jpg?v=5', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
  {
    id: 'crue',
    title: 'Crue',
    pitch: 'Tower defense : la rivière lâche ses créatures sur le village.', // une phrase courte : vignette et vitrine (la fiche montre desc)
    tag: 'Tower defense contre la crue',
    desc: 'La crue lâche ses créatures vers le village : sept tours, dix niveaux à étoiles, en coop jusqu\'à quatre, ou en duel, un camp défend pendant que l\'autre attaque.',
    url: 'crue/',
    minPlayers: 1, maxPlayers: 4,
    accent: '#2fd4c4',
    icon: '🌊', score: 'Vagues tenues',
    settings: [
      { key: 'mode', label: 'Mode', options: [['campagne', 'Campagne (coop)'], ['infini', 'Sans fin (coop)'], ['duel', 'Duel : attaque contre défense']], def: 'campagne' },
      { key: 'diff', label: 'Difficulté', options: [['facile', 'Facile'], ['normal', 'Normale'], ['difficile', 'Difficile']], def: 'normal' },
    ],
    cover: 'crue/img/affiche.jpg?v=4', // affiche 960 × 540 : scène Blender (tools/affiches/)
  },
];

/* Fiche de présentation de chaque jeu : catégorie, durée d'une partie, commandes et astuces.
   Affichée sur l'écran de chargement commun, dans le menu Arcadia en jeu et pour les filtres de l'accueil. */
window.HUB_GAME_INFO = {
  survival: { genre: 'action', time: 'Plusieurs heures',
    keys: [['ZQSD + souris', 'Se déplacer, regarder'], ['Clic', 'Frapper, tirer, poser'], ['Clic droit', 'Manger, boire, parer au bouclier'], ['E', 'Ramasser, ouvrir, monter · tenir pour donner un ordre'], ['Tab · K · M', 'Sac et fabrication · savoirs · carte'], ['1 à 8', 'Choisir un objet'], ['Espace · Maj · C', 'Sauter · courir · s\'accroupir'], ['V', 'Vue de dos sur une monture'], ['J', 'Carnet : espèces, prises, grottes'], ['L', 'Tribu'], ['Entrée', 'Écrire aux autres']],
    tips: ['Ramasse des galets et des branches sur la plage : la pioche vient avec.', 'Un feu réchauffe, éclaire et cuit la viande.', 'Pour apprivoiser : endors la bête au gourdin ou à la flèche somnifère, puis mets à manger dans son sac.', 'Les mares d\'eau douce sont marquées d\'une goutte sur la carte.', 'Pose un couchage : c\'est là que tu te réveilles si tu meurs.', 'Le radeau porte ta tribu et son bagage d\'île en île.', 'Une tribu partage ses bêtes et ses coffres : touche L pour en fonder une.', 'Chaque grande île cache une grotte : prends une torche et de quoi te battre.', 'À la pêche, relâche le clic dès que la ligne force.', 'Le fer se trouve dans les rochers veinés de rouille, en montagne et sur le volcan.'] },
  casino: { genre: 'party', time: '10–30 min',
    keys: [['ZQSD + souris', 'Se déplacer, regarder'], ['E', 'Jouer devant toi, ou parler à quelqu\'un'], ['Tab', 'Aller directement à un jeu'], ['L', 'Classement'], ['C', 'Tes statistiques'], ['Échap', 'Quitter la table']],
    tips: ['Tu reçois 5 € fictifs chaque jour : rien ne s\'achète, rien ne se gagne pour de vrai.', 'La grande roue est gratuite toutes les 3 heures.', 'Touche J : les trois défis du jour rapportent jusqu\'à quelques euros fictifs.', 'Tab ouvre la liste des jeux : pas besoin de traverser la salle.', 'Les gens de la salle ont tous quelque chose à raconter : E pour leur parler.'] },
  backrooms: { genre: 'action', time: 'Plusieurs heures', // un niveau après l'autre : il y en a pour des heures
    keys: [['ZQSD / Flèches', 'Se déplacer'], ['Souris', 'Regarder autour de soi'], ['Maj (Shift)', 'Courir (bruyant, et ça donne soif)'], ['1', 'Allumer / Éteindre la lampe torche'], ['2 3 puis E', 'Choisir une case, utiliser son objet'], ['F', 'Ramasser, actionner, se cacher (échange si l\'inventaire est plein)'], ['T', 'Siffler (trop, et l\'entité arrive)'], ['G', "Poser l'objet de la case choisie"], ['Espace', 'Sauter'], ['C', "S'accroupir / se relever : plus lent, mais silencieux"], ['V', 'Sortir / ranger le caméscope (molette : zoom)'], ['R (maintenu)', 'Radio : parler à ceux qui sont loin (à plusieurs)'], ['Échap', 'Pause'], ['⚙ Réglages', 'Mode Sans souris : les flèches tournent la vue'], ['🎮 Manette', 'Stick gauche : bouger · stick droit : regarder · A : ramasser · X : utiliser · Y : lampe · RB : objet · B : siffler · LB : courir · Menu : pause']],
    // astuces sans rien dévoiler de ce qui attend plus loin : la surprise fait partie du jeu
    tips: ['Rien n\'annonce ce qui rôde ici : jette souvent un œil derrière toi.', "Casse sa ligne de vue : derrière quelques murs, ce qui te suit finit par te perdre.", 'Suis les barres de SIGNAL du caméscope : elles mènent à ce que tu cherches.', 'Ta lampe vide sa pile : éteins-la dans les zones éclairées et ramasse les piles que tu croises.', 'Courir s\'entend de loin et donne soif : garde un œil sur ta réserve d\'eau.', 'Accroupi, tu avances lentement, mais sans un bruit.', 'Siffle pour retrouver tes potes, mais pas trop : tu n\'es pas le seul à entendre.', 'Restez groupés : ici, on se perd très vite.'] },
  dogfight: { genre: 'action', time: '5–10 min',
    keys: [['Souris', 'Viser, l\'avion suit'], ['ZQSD / flèches', 'Piloter soi-même'], ['Espace / clic', 'Canon'], ['E / clic droit', 'Missile'], ['F', 'Leurres'], ['Maj', 'Postcombustion'], ['C', 'Aérofrein'], ['🎮 Manette', 'Sticks pour piloter, gâchettes pour tirer']],
    tips: ['Place le réticule blanc sur le cercle vert : c\'est là que les balles rencontrent la cible.', 'Monter et serrer les virages coûte de la vitesse : garde de l\'énergie.', 'Un nuage te cache des missiles et des bots.', 'En Domination, vole bas : au-dessus du plafond de la zone, tu ne captures rien.', 'En Escorte, le transport est fragile face à plusieurs attaquants : reste près de lui.'] },
  drift: { genre: 'course', time: '5–15 min',
    keys: [['Flèches / ZQSD', 'Conduire'], ['Espace', 'Nitro / objet'], ['Maj', 'Frein à main'], ['Échap', 'Pause'], ['🎮 Manette', 'Stick pour conduire, gâchettes pour accélérer et freiner']],
    tips: ['Le nitro se recharge en driftant.', 'Les raccourcis des villes valent le détour.', 'Le fantôme de ton meilleur tour se partage avec tes potes.'] },
  david: { genre: 'plateau', time: '40–90 min',
    keys: [['Clic', 'Lancer les dés, acheter'], ['Clic-glisser', 'Tourner le plateau'], ['Molette', 'Zoom'], ['🎮 Manette', 'Stick : curseur · A : cliquer · stick droit : tourner']],
    tips: ['Les gares rapportent vite en début de partie.', 'Trois maisons sur un groupe : c\'est là que les loyers explosent.', 'Le mode Express tient en 40 minutes.'] },
  calcul: { genre: 'party', time: '5–10 min',
    keys: [['Clavier', 'Taper la réponse'], ['Entrée', 'Valider'], ['Clic', 'Choisir une réponse'], ['🎮 Manette', 'Stick : curseur · A : choisir la réponse']],
    tips: ['47 × 53 = 50² − 3² = 2 491.', 'Trois bonnes réponses d\'affilée donnent un pouvoir de sabotage.', 'En mode Péril, une erreur coûte des points.'] },
  bastion: { genre: 'strategie', time: '15–30 min',
    keys: [['Clic gauche', 'Sélectionner'], ['Clic droit', 'Déplacer / attaquer'], ['ZQSD / flèches', 'Caméra'], ['F1 · F2', 'Ouvriers · armée'], ['🎮 Manette', 'Stick : curseur · A : sélectionner · X : ordre · stick droit : caméra · LB / RB : ouvriers / armée']],
    tips: ['Garde toujours des ouvriers sur les cristaux.', 'Une expansion tôt fait la différence.', 'Clic droit sur la minicarte pour envoyer tes troupes loin.'] },
  outbreak: { genre: 'action', time: '15–30 min',
    keys: [['ZQSD', 'Se déplacer'], ['Souris', 'Viser · clic pour tirer'], ['1 2 3 · molette', 'Changer d\'arme'], ['Clic droit / G', 'Capacité'], ['🎮 Manette', 'Stick gauche : bouger · stick droit : viser · gâchette : tirer']],
    tips: ['Restez groupés : le Médecin soigne autour de lui.', 'Les barils explosent… sur les zombies aussi.', 'Fouillez les salles pour trouver les 20 dossiers.'] },
  filrouge: { genre: 'party', time: '5–15 min',
    keys: [['Glisser', 'Tourner la bombe'], ['Molette', 'Zoom'], ['Z/S · Q/D · A/E', 'Pivoter au clavier'], ['Clic', 'Couper, tourner, appuyer'], ['🎮 Manette', 'Stick : curseur · A : couper, appuyer · stick droit : tourner la bombe']],
    tips: ['Décrivez exactement ce que vous voyez, sans interpréter.', 'Les règles du manuel changent à chaque partie.', 'Regardez aussi l\'extérieur de la bombe : lot, tampons, vis.'] },
  kart: { genre: 'course', time: '5–15 min',
    keys: [['Flèches / ZQSD', 'Conduire'], ['Maj en tournant', 'Drift (mini-turbo)'], ['E', 'Utiliser l\'objet'], ['↓ + E', 'Lancer vers l\'arrière'], ['🎮 Manette', 'Stick pour conduire, gâchettes pour accélérer et freiner']],
    tips: ['Alterne Q et D pendant un drift : le mini-turbo charge deux fois plus vite.', 'Colle-toi derrière un kart pour profiter de l\'aspiration.', 'Une figure en sautant donne un petit turbo à l\'atterrissage.', 'Retombe dans le sens de la pente : tu gardes ta vitesse.', 'Un bandeau rouge annonce la créature qui arrive : elle traverse toujours au même endroit.'] },
  fief: { genre: 'action', time: '10–20 min',
    keys: [['ZQSD + souris', 'Se déplacer, tourner la caméra'], ['Clic', 'Coup de hache'], ['E', 'Ramasser, ranger, charger un brasero · tenir pour relever'], ['F', 'Capacité du métier'], ['Espace · Ctrl', 'Sauter · marcher'], ['Molette', 'Zoom'], ['Échap', 'Pause'], ['🎮 Manette', 'Stick gauche : bouger · stick droit : caméra · RT : hache · X : utiliser · Y : capacité · A : sauter']],
    tips: ['Un bûcheron abat un arbre en trois coups de hache.', 'Chaque arbre donne deux bûches : on n\'en porte qu\'une à la fois.', 'Charge les braseros avant la nuit : un squelette tombé dans leur lumière ne se relève pas.', 'Le guerrier pare de face avec son bouclier : prends-le de côté ou de dos.', 'E devant l\'entrepôt reprend une bûche du stock pour un brasero.', 'Tiens E près d\'un équipier à terre pour le relever.', 'Les chênes donnent des poutres : prends un bout avec E, un équipier prend l\'autre.', 'Le prêtre soigne tous ceux qui restent près de lui : groupez-vous la nuit.', 'F lance la capacité de ton métier : la fusée de la chasseuse éclaire assez pour que les morts restent à terre.', 'Dans la crypte, les deux leviers se tiennent ensemble : il faut être deux.', 'Quand le Roi souffle les torches, rallume-les avec E : leur lumière soigne.', 'Les lueurs dorées dans les bois sont des coffres : bois, vivres, huile ou élixir, mais des morts dorment autour.', 'On porte trois bûches à la fois : E près d\'une autre pour l\'empiler.', 'Prêts avant l\'heure ? Sonnez la cloche du feu de camp pour faire tomber la nuit.'] },
  convoy: { genre: 'action', time: '15–30 min',
    keys: [['ZQSD', 'Se déplacer'], ['E', 'Interagir'], ['Souris', 'Viser · tirer'], ['🎮 Manette', 'Stick : se déplacer · X / RT : interagir, tirer']],
    tips: ['Le convoi ralentit en gare : profitez-en pour réparer.', 'Surveillez la pression de la chaudière.'] },
  golf: { genre: 'sport', time: '20–45 min',
    keys: [['Clic maintenu', 'Armer : tirer vers le bas'], ['Relâcher', 'Frapper'], ['← →', 'Viser'], ['Espace', 'Swing au clavier'], ['🎮 Manette', 'Stick : viser · A : swing']],
    tips: ['Tirer de travers donne un hook ou un slice.', 'Regarde le vent avant chaque coup long.', 'Les repères 1/3 et 2/3 de la jauge s\'affichent sur la mini-carte.'] },
  pokemon: { genre: 'strategie', time: '15–40 min',
    keys: [['Clic', 'Choisir un Pokémon, une attaque, une cible'], ['Survol', 'Détails d\'une attaque, d\'un talent, d\'un objet'], ['🎮 Manette', 'Croix : choisir · A : valider · B : retour']],
    tips: ['Les types comptent : l\'eau bat le feu, le feu bat la plante.', 'Pense à soigner ton équipe avant le tournoi.'] },
  odyssee: { genre: 'aventure', time: 'Plusieurs heures',
    keys: [['Flèches / ZQSD', 'Marcher'], ['Maj', 'Courir'], ['Espace', 'Parler, valider'], ['U', 'Afficher / replier le HUD'], ['Échap', 'Menu'], ['🎮 Manette', 'Croix : marcher · A : parler · B : annuler · X : courir · Y : menu']],
    tips: ['Ta partie est sauvegardée en ligne avec ton compte.', 'Parle aux autres joueurs pour échanger ou combattre.', 'Les CS ouvrent des recoins cachés le long des routes.'] },
  minigolf: { genre: 'sport', time: '10–20 min',
    keys: [['Souris', 'Tourner la caméra, viser'], ['Clic maintenu + reculer', 'Doser la puissance'], ['Molette', 'Zoom'], ['V', 'Vue du trou'], ['🎮 Manette', 'Stick : curseur · A maintenu : armer et tirer · gâchettes : zoom · Y : vue du trou']],
    tips: ['Sur la glace, un tout petit coup suffit.', 'Les accélérateurs comptent dans ta puissance : dose moins.', 'V montre le trou avant de jouer.'] },
  royale: { genre: 'action', time: '10–20 min',
    keys: [['ZQSD', 'Se déplacer'], ['Souris', 'Viser · clic pour tirer'], ['Espace', 'Sauter'], ['1–5 · molette', 'Objets'], ['B / clic molette', 'Repère d\'équipe'], ['🎮 Manette', 'Stick gauche : bouger · stick droit : viser · gâchette : tirer']],
    tips: ['Ouvre le planeur assez tôt pour choisir où te poser.', 'Construis un mur avant de soigner.', 'La tempête se referme : garde un œil sur la carte.'] },
  mystery: { genre: 'party', time: '3–5 min la manche',
    keys: [['ZQSD + souris', 'Se déplacer, regarder'], ['Maj · Espace', 'Courir, sauter'], ['1 / 2 · molette', 'Ranger, sortir l\'arme'], ['Clic', 'Frapper · tirer'], ['Clic droit', 'Lancer le couteau'], ['E', 'Passage secret'], ['F', 'Couper le courant (meurtrier)'], ['Tab', 'Invités'], ['🎮 Manette', 'Stick gauche : bouger · stick droit : regarder · gâchette : frapper, tirer']],
    tips: ['Le meurtrier garde son couteau caché : regarde les mains de tout le monde.', 'Le shérif qui tire sur un innocent est sonné et lâche son revolver : le premier innocent qui le ramasse devient le héros.', 'Le revolver tombé brille d\'un faisceau doré qu\'on voit à travers les murs.', 'La bibliothèque pivote, l\'armoire et le miroir aussi : E pour passer.', 'Un couteau lancé se plante dans le décor : va le reprendre, ou attends qu\'il revienne.', 'Pendant une coupure de courant, on ne voit qu\'à quelques mètres.'] },
  sitenoir: { genre: 'action', time: '15 min',
    keys: [['ZQSD + souris', 'Se déplacer, regarder'], ['Maj · C', 'Courir, s\'accroupir'], ['E (maintenir)', 'Ouvrir, fouiller, réparer, relever'], ['Clic', 'Objet tenu · griffes du monstre'], ['F · R', 'Lampe, changer la pile · hurlement du monstre'], ['T', 'Écrans des caméras'], ['1 2 3', 'Cases · pouvoirs du monstre'], ['Tab', 'Plan'], ['Échap', 'Menu'], ['🎮 Manette', 'Stick gauche : bouger · stick droit : regarder']],
    tips: ['Courir fait du bruit : le monstre l\'entend. Accroupi, tu es presque muet.', 'Une photo prise de près l\'aveugle un instant, et compte comme preuve.', 'Sans preuve, l\'extraction ne sert à rien : passe le capteur EMF sur les traces vertes.', 'La première mise à terre pardonne : la seconde, non.'] },
  mollo: { genre: 'party', time: '5–10 min',
    keys: [['ZQSD', 'Marcher'], ['Espace', 'Sauter · se hisser · soulever'], ['F / clic gauche', 'Frapper · maintiens : gros coup'], ['Maj / C', 'Se protéger'], ['E / clic droit', 'Saisir (maintenu) · lâcher : jeter · ramasser ou lancer un objet'], ['Échap', 'Menu'], ['🎮 Manette', 'A : sauter · X / RT : frapper · B / LT : saisir · Y, LB, RB : se protéger']],
    tips: ['La garde arrête les poings, le gros coup la brise, la saisie passe à travers.', 'Attrape celui qui arme un gros coup : son coup part en fumée.', 'Trois poings d\'affilée éjectent.', 'La barre sous un nom vire au rouge : il est assez sonné pour être soulevé. Saisis-le, saute, lâche au bord.', 'En tenant quelqu\'un, F donne un coup de tête.', 'En tombant, garde E : tes mains attrapent le rebord.', 'Accroché, maintiens Espace pour te hisser. Tes bras lâchent au bout de 7 secondes.', 'En pleine course, saute et frappe : coup de pied sauté.', 'Marteler réveille plus vite.', 'Un pétard ramassé s\'allume aussitôt : lance-le vite.', 'Avec le parapluie, on plane au-dessus du vide.', 'Quand l\'alarme sonne à l\'incinérateur, quitte les trappes.'] },
  cordon: { genre: 'action', time: '10 min',
    keys: [['ZQSD + souris', 'Marcher, viser'], ['Clic gauche', 'Coup de bouclier · lancer · arroser'], ['Clic droit · E', 'Attraper un casseur assommé · monter dans le camion'], ['Espace', 'Percée'], ['C', 'Charge de ta section'], ['F', 'Fumigène'], ['R · 1 2 3', 'Tenir ou suivre · ligne, coin, cercle'], ['🎮 Manette', 'Sticks : bouger, viser · RT : taper · A : attraper · B : percée · Y : charge · LB : fumigène']],
    tips: ['Un casseur assommé se relève au bout de quelques secondes : attrape-le vite.', 'De loin, un panier dans le fourgon rapporte plus.', 'Lance un casseur dans la foule : strike.', 'La percée traverse tout, même les cailloux.', 'Le rugbyman gratte le sol avant de foncer : écarte-toi, il finit sonné. Ou tape-le en face au bon moment.', 'Le meneur au mégaphone excite les autres : lui d\'abord.', 'Ne touche jamais à Mamie.', 'Les bottes de foin du tracteur roulent quand on tape dedans.', 'Un coup de bouclier au bon moment arrête l\'onde de la sono.', 'Une série sans trou multiplie tes points jusqu\'à cinq.'] },
  synapse: { genre: 'reflexion', time: '5 min',
    keys: [['Espace', 'Frapper sur le temps'], ['← →', 'Trier'], ['Souris ou doigt', 'Toucher les cibles, suivre les formes'], ['1 à 9', 'Choisir une pastille'], ['Micro', 'Épreuve Voix'], ['Échap', 'Pause']],
    tips: ['La Session du jour enchaîne les six épreuves en 5 minutes.', 'Sur une tablette, tout se joue au doigt.', 'Besoin de plus de temps ? Active « Temps large » dans les réglages.', 'La difficulté monte quand tu réussis plus de 85 % des essais, et redescend sous 75 %.', 'Avec un casque sans fil, fais le « Calage du son » dans les réglages.'] },
  crue: { genre: 'strategie', time: '10–25 min',
    keys: [['1 à 7', 'Choisir une tour'], ['Clic', 'Poser (glisser : une rangée de barrages)'], ['Clic droit · Échap', 'Annuler'], ['U · V', 'Améliorer · vendre la tour choisie'], ['F · G · R', 'Boule de feu · Gel · Reflux'], ['Espace', 'Lancer la vague tout de suite'], ['Duel, en attaque', '1 à 6 : envoyer · Tab : chemin · E : revenus · D : Déluge']],
    tips: ['Le barrage se pose sur le lit : les créatures au sol doivent le casser, pendant que tes tours tirent.', 'Les méduses volent : seuls la pompe, le givre, le harpon et l\'éclair les touchent.', 'Le harpon perce la carapace des crabes et du kraken.', 'Le givre ralentit tout un groupe : place-le juste avant tes brasiers.', 'Chaque niveau gagné ouvre le suivant ; 3 étoiles si le village ne perd presque aucune vie.', 'En duel, l\'attaquant gagne à investir tôt dans ses revenus, puis à tout envoyer d\'un coup sur le même chemin.'] },
};
window.HUB_GENRES = [['all', 'Tous'], ['course', 'Course'], ['action', 'Action'], ['strategie', 'Stratégie'], ['party', 'Party'], ['sport', 'Sport'], ['plateau', 'Plateau'], ['aventure', 'Aventure'], ['reflexion', 'Réflexion']];
// Téléphone ou tablette sans souris : les jeux marqués `pc` (true : pas de commandes tactiles ; 'lourd' : trop gourmand) y sont désactivés (accueil, fiche et salon).
// Une tablette avec clavier et pavé tactile compte comme un ordinateur.
window.HUB_MOBILE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && (!matchMedia('(any-pointer: fine)').matches || Math.min(screen.width, screen.height) < 600);
// un jeu ajouté sans affiche prend celle d'Arcadia, plutôt qu'une image cassée
for (const g of window.HUB_GAMES) if (!g.cover) g.cover = 'assets/brand/og.jpg';
