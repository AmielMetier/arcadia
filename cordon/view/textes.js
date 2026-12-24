// CRS vs Manifs — tous les textes pour rire. Le moteur ne tire que des numéros : chacun lit la même chose chez soi.
// Pancartes : [ligne 1, ligne 2, fond, encre]. Ajouter une ligne suffit, la vue fabrique le panneau.
export const PLACARDS = [
  ['NON AU', 'LUNDI', '#ffffff', '#d3343f'], ['SIESTE', 'POUR TOUS', '#ffe14d', '#1f2a4a'], ['RENDEZ LES', 'CROISSANTS', '#ffffff', '#b5651d'], ['PLUS DE', 'FROMAGE', '#ffcf33', '#8f2430'],
  ['À BAS LES', 'RÉVEILS', '#2b4a9b', '#ffffff'], ['WIFI', 'GRATUIT', '#ffffff', '#23563c'], ['ICI POUR', 'LE KEBAB', '#e0382f', '#ffffff'], ['MOINS DE', 'RÉUNIONS', '#ffffff', '#1f2a4a'],
  ['OUI AU', 'NON', '#1f2a4a', '#ffe14d'], ['J\'AI', 'PISCINE', '#7fd0ff', '#1f2a4a'],
];
export const CHANTS = ['On lâche rien !', 'Sies-te ! Sies-te !', 'Et un, et deux, et trois croissants !', 'Le lundi, on n\'en veut pas !', 'Du fromage ! Du fromage !', 'Tous ensemble, ouais !', 'Le wifi, il est à nous !', 'Ce qu\'on veut ? Des vacances !', 'On veut du rab !', 'Café gratuit !'];
export const TAUNTS = {
  1: ['Même pas mal !', 'Trop lent !', 'Raté !', 'Nananère !', 'Attrape-moi !'], 2: ['MÊLÉE !', 'Ça va plaquer !', 'Je vais marquer !'], 3: ['PLUS FORT !', 'Avec moi !', 'On n\'entend rien !'],
  4: ['Pardon, pardon !', 'Je suis pressé !', 'Ding ding !'], 5: ['De mon temps…', 'Laissez passer, jeune homme.', 'Et on dit bonjour ?'], 6: ['À moi les croissants !', 'Miam !', 'Tout doit disparaître !'],
};
export const COP = {
  bash: ['Circulez !', 'Reculez !', 'Rien à voir !', 'Dispersion !', 'Allez, allez !'], dash: ['Chaud devant !', 'Poussez-vous !', 'J\'arriiive !'], charge: ['CHARGEZ !', 'En avant !'],
  grab: ['Toi, tu viens là.', 'Hop là !', 'Je te tiens !'], throw: ['Et zou !', 'Bon voyage !', 'Au panier !'], bavure: ['Oups.', 'Il a glissé.', 'C\'est pas moi.'], stun: ['Aïe aïe aïe.', 'Mon casque !'],
};
export const FLY = ['Aaaaah !', 'Wouhouuu !', 'Ma pancarte !', 'Mamaaan !', 'Je vooole !', 'Pourquoi moi ?', 'Ouille !'];
// le préfet, au téléphone : ce qu'il dit selon ce qui vient de se passer, et selon son humeur
export const PREFET = {
  percee: ['Ils sont passés ! Vous dormez ?', 'C\'est une ligne ou une passoire ?', 'Je les vois de ma fenêtre !'], mamie: ['Vous avez touché une MAMIE ?!', 'C\'était ma tante.'], arrestation: ['Il n\'avait rien fait, celui-là !', 'Relâchez-moi ça.'],
  vol: ['Mes croissants !', 'Et mon petit-déjeuner ?'], boss: ['Mais c\'est quoi, ce truc ?', 'Mes géraniums !'], bien: ['Pas mal.', 'Je n\'ai rien vu, mais bravo.', 'Continuez.'], panier: ['Quel panier !', 'Signez-le, celui-là !'], bas: ['Je vais craquer…', 'Encore une et je mute tout le monde.'],
};
export const BOSS_CRIS = { tracteur: ['Rendez-moi mes subventions !', 'Il est où, le préfet ?', 'Du foin pour tout le monde !'], sono: ['PLUS DE BASSES !', 'Paris, vous êtes chauds ?', 'On monte le son !'], canard: ['COIN.', 'COIN COIN.', 'COIIIIN !'] };
export const CONSEILS = ['Un casseur qu\'on ne ramasse pas se relève : ne le laisse pas traîner.', 'Lance un casseur dans le tas : c\'est la boule, et la foule, les quilles.', 'La percée traverse tout, même les cailloux.', 'Face à un caillou, ton bouclier suffit.', 'De loin, un panier rapporte plus.', 'Une série sans trou multiplie tes points jusqu\'à cinq.', 'Ta section tient la ligne toute seule : va chercher les casseurs.', 'Le camion à eau couche les trottinettes.'];
