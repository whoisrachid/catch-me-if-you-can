# WÔYÔ : document de conception

## L'idée en une phrase
Dans un musée plein de visiteurs, des joueurs se font passer pour des gens ordinaires pendant que des policiers cherchent celui qui imite mal.

## Déroulement d'une manche
1. **Mise en place (14 s)** : les faux PNJ se mêlent à la foule, les policiers attendent au poste.
2. **Partie (5 min)** : observation, contrôles, arrestations, évasions, événements.
3. **Dernière ligne droite (100 s)** : la prison est scellée, plus d'évasion possible. Tout le monde est prévenu 30 s avant.
4. **Résultats**, puis retour au salon.

## Qui gagne ?
| Équipe | Victoire |
|---|---|
| Policiers | Tous les faux PNJ sont en cellule, ou moins de la moitié sont libres une fois la prison scellée |
| Faux PNJ | Au moins la moitié sont libres à la fin (arrondi au-dessus), ou la police commet trop de bavures |

## Équité
- **Une seule règle de victoire**, la moitié, quelle que soit la taille du salon.
- **Chacun son tour** : ceux qui ont le moins joué policier passent en premier.
- **Témoignages adaptés** : plus chaque policier a d'arrestations à faire, plus ils sont fréquents (`clueGap`).
- **Points d'activité plafonnés** : 6 s minimum, 12 activités par manche.
- **Contrôle automatique** : `npm test` échoue si une équipe de bots sort de la fourchette de 30 à 70 % de victoires. L'équilibre entre humains reste à observer.

## Faux PNJ
- **E** : faire une activité (regarder une toile, lire, manger, causer, prendre une photo).
- **F** : imiter le voisin.
- **Jauge « Attention de la foule »** : monte quand on court, saute, reste planté ou fixe la même œuvre trop longtemps. Pleine, un visiteur te montre du doigt.
- **Contrôle** : une question sur ta visite, trois réponses, six secondes.
- **Vestiaires** : changer de tenue. Chaque tenue a des sosies parmi les visiteurs.
- **Diversions** : couper le courant au café, déclencher l'alarme de la salle des Masques.

## Policiers
- **E** : contrôler. Un vrai visiteur se trompe dans 8 % des cas : une réponse louche est un indice, pas une preuve.
- **F** : arrêter. Un innocent arrêté coûte une bavure, 5 s d'immobilité et 12 s de temps.
- **Témoignages** : une salle ou une allure de temps en temps, jamais un nom.
- **Réserve** : rester plus de 22 s près de la cellule bloque contrôles et arrestations.

## Prison et évasion
Seul un complice libre ouvre la cellule : 2,5 s avec la clé dorée, 10 s en crochetant, deux fois plus vite pendant une panne. Tous les prisonniers peuvent alors sortir pendant 10 s, puis la serrure se bloque 40 s.

## Événements
Danse générale, alloco gratuit au café, photo de groupe, dispute sur l'art moderne, panne de courant, pigeon dans une salle.

## Architecture
| Dossier | Rôle |
|---|---|
| `src/shared/sim` | Les règles, les PNJ et les bots. Aucun affichage, aucun réseau |
| `src/shared/maps` | Une map = un fichier de description. Règles et rendu sont communs |
| `src/shared/config.ts` | Tous les réglages d'équilibrage |
| `src/server` | Salons Colyseus : lobby, codes, reconnexion |
| `src/client/render` | Personnages, décor, textures |
| `src/client/core` | Commandes, sons, état |
| `src/client/ui` | Menus et affichage en jeu |

**Serveur autoritaire.** Le client envoie ses intentions, jamais sa position. Le serveur envoie 15 instantanés par seconde. Les rôles des faux PNJ ne partent jamais chez les policiers, et les numéros de personnages sont mélangés.

## Ajouter une map
1. Copier `src/shared/maps/musee.ts` et décrire salles, murs, objets et activités.
2. L'inscrire dans `src/shared/maps/index.ts`.
3. Dessiner les nouveaux objets dans `src/client/render/props.ts`.
4. Lancer `npm test`.

Le choix de la map dans le salon et dans l'affichage est à brancher avec la deuxième map.

## Suite prévue
1. Équilibrer après de vraies parties.
2. Bibliothèque, supermarché, mariage, aéroport.
3. XP, défis, éléments cosmétiques et comptes joueurs.
