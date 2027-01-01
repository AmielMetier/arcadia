// Le sous-sol VIP, sans DOM : prix de la carte, échelle des mises, et à quel étage appartient une place.
export const CARD = 25000;   // 250 € : la carte VIP, achetée une fois pour toutes
export const K = 50;         // tout s'y joue 50 fois plus cher qu'en haut
export const VIP_MIN = 500;  // plus petite mise du sous-sol (5 €)
export const WHEEL_K = 10;   // la grande roue du sous-sol offre 10 fois plus (le même tour toutes les 3 h)
export const TIP = 1000;     // un bouquet lancé au défilé : 10 €

// places de jeu, les mêmes noms aux deux étages ; celles du sous-sol commencent par « v »
export const isVipId = (id) => typeof id === 'string' && id[0] === 'v';
export const isSeat = (id) => typeof id === 'string' && /^(v?(slot\d{1,2}|blackjack|poker|cases)|baccara)$/.test(id);
export const isMachine = (id) => typeof id === 'string' && /^v?slot\d{1,2}$/.test(id);
export const isTable = (id) => typeof id === 'string' && /^(v?(blackjack|poker)|baccara)$/.test(id);
export const isMine = (id) => /^v?slot1[2-4]$/.test(id); // les trois grandes bornes de chaque étage
export const scale = (list, vip) => (vip ? list.map((c) => c * K) : list);

// qui tient au sous-sol la place d'une personne de la grande salle (voix/textes.json → voix/vip/textes.json) ; absent : personne n'y parle
export const PERSONNEL = { edouard: 'auguste', victoria: 'eleonore', marcel: 'octave', anselme: 'leopold', gaspard: 'cyprien', josiane: 'beatrice', raymond: 'armand',
  nadia: 'salome', karim: 'maxence', bernard: 'roland', chloe: 'agathe', apolline: 'capucine', hubert: 'ferdinand', manon: 'livia', thierry: 'aurelien',
  ginette: 'odette', patrick: 'gonzague', helene: 'mathilde', fabrice: 'charles', constance: 'solene', philippe: 'victor' };
