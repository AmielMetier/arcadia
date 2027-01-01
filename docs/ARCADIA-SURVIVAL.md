# Arcadia Survival — plan du jeu

Survie, apprivoisement et construction dans un archipel peuplé de dinosaures, en 3D, de 1 à 6 joueurs. Dossier : `survival/`.
État : **étape 1 faite**. C'est un jeu original : il reprend les plaisirs du genre, mais sa carte, ses modèles, ses textes, son interface et ses règles sont à nous.

Choix d'Amiel : vrais noms de dinosaures, archipel neuf (rien d'Island Rush), vrais biomes, bateaux et bêtes marines, équipement qui va de la
préhistoire au Moyen Âge puis à l'époque moderne, **jamais futuriste** ; coop avec combats entre joueurs en option ; réaliste stylisé ; longue progression.

## Ce qui est jouable (étape 1)

- **L'archipel** : 3 km de côté, sept îles (Grande Île, Mont Braise, Île Blanche, Terre Rouge, Les Mangroves, Île des Géants, Atoll) et neuf îlots ;
  onze milieux : océan, récif, plage, jungle, prairie, montagne, volcan, neige, savane, marais, forêt de géants.
- **Dix créatures** : Compsognathus, Parasaurolophus, Tricératops, Utahraptor, Brachiosaure, Tyrannosaure, Ptéranodon, Plésiosaure, Mégalodon, Cœlacanthe.
  Huit se montent, dont une vole et deux nagent.
- **Apprivoiser** : endormir au gourdin ou à la flèche somnifère, garder endormie, nourrir dans son sac. Le Compsognathus se gagne à la main.
  Une bête à soi suit, garde, porte, se bat.
- **Survie** : faim, soif, froid et chaleur, souffle, charge, nourriture qui se gâte, jour et nuit, pluie et orage.
- **Progression** : 50 niveaux, points de force et de savoir, 57 objets, 43 recettes, deux tenues, outils de pierre et de silex.
- **Construire** : chaume puis bois (fondation, mur, porte, fenêtre, toit), palissade, feu, torchère, coffre, mortier, couchage.
- **Naviguer** : un radeau à voile de six places, avec sa cale.
- **À plusieurs** : un seul monde tenu par l'hôte, arrivées et départs à tout moment, relève si l'hôte s'en va, sauvegarde automatique.

## Étapes suivantes

| N° | Étape | On y gagne | C'est fini quand |
|---|---|---|---|
| 2 | La vie sauvage | dix espèces de plus, troupeaux et meutes, nids, grottes, pêche | une heure sur chaque île sans s'ennuyer |
| 3 | Le Moyen Âge | fer et forge, épée, arbalète, armure, maison de pierre, voilier, moulin | on passe du bois à l'acier en une quinzaine d'heures |
| 4 | Le long cours | élevage, petits, lignées, métiers des bêtes, sauvegarde en ligne | un monde gardé des semaines sans perte |
| 5 | L'époque moderne | armes à feu, poudre, moteurs, bateau à moteur, électricité simple, béton | chaque âge garde son utilité |
| 6 | Les géants | un maître par grande île, ses reliques, une fin | chacun battu à 1, à 3 et à 6 |
| 7 | Tribus rivales et finition | combats de tribus encadrés, équilibrage, musique, voix | une soirée à 6 sans accroc |

Chaque étape finit par quelque chose de jouable, testé, mis en ligne après l'accord d'Amiel.

## Technique

- Moteur sans DOM dans `survival/engine/`, testé par `node tools/test-survival.mjs`. L'hôte fait autorité ; chacun est maître de ses propres pas, de sa monture et du radeau qu'il barre, l'hôte refusant les bonds.
- Carte calculée d'avance (`tools/survie/archipel.mjs`) ; on ne sauvegarde que les différences.
- Tout le jeu pèse environ 23 Mo, pour un budget de 60.
- Mesuré à l'étape 1 sur un portable à puce graphique intégrée, en 1600 × 900 : 55 à 60 images par seconde. Objectif : ne jamais passer sous 30.
- Clavier et souris seulement : désactivé sur téléphone (`pc: true`).

## Limites connues

- Le monde vit dans le navigateur de l'hôte : il n'avance que quand l'hôte joue, et il se perd si l'hôte vide ses données de site. D'où la sauvegarde en ligne de l'étape 4, qui demandera une route de plus sur le relais et un redéploiement.
- Une seule sauvegarde par navigateur pour l'instant.
