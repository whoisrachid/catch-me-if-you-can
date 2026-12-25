# Ivory Guys (mode Cache-cache) : document de conception

## L'idée en une phrase
Dans un lieu plein de visiteurs, des joueurs se font passer pour des gens ordinaires pendant que des Limiers cherchent celui qui imite mal.

## Déroulement d'une manche
1. **Mise en place (14 s)** : les Caméléons se mêlent à la foule, les Limiers attendent au poste.
2. **Partie (5 min)** : observation, contrôles, arrestations, évasions, événements.
3. **Dernière ligne droite (100 s)** : la cage est scellée, plus d'évasion possible. Tout le monde est prévenu 30 s avant.
4. **Résultats**, puis retour au salon.

## Qui gagne ?
| Équipe | Victoire |
|---|---|
| Limiers | Tous les Caméléons sont en cage, ou moins de la moitié sont libres une fois la cage scellée |
| Caméléons | Au moins la moitié sont libres à la fin (arrondi au-dessus), ou les Limiers commettent trop de gaffes |

## Équité
- **Une seule règle de victoire**, la moitié, quelle que soit la taille du salon.
- **Chacun son tour** : ceux qui ont le moins joué Limier passent en premier.
- **Kpakpato adaptés** : plus chaque Limier a d'arrestations à faire, plus ils sont fréquents (`clueGap`).
- **Points d'activité plafonnés** : 6 s minimum, 12 activités par manche.
- **Contrôle automatique** : `npm test` échoue si une équipe de bots sort de la fourchette de 22 à 72 % de victoires. L'équilibre entre humains reste à observer.

## Caméléons
- **E** : faire une activité (regarder une toile, lire, manger, causer, prendre une photo).
- **F** : imiter le voisin.
- **Jauge « Niveau de drap »** : monte quand on court, saute, reste planté ou fixe la même œuvre trop longtemps. Pleine, un visiteur te montre du doigt.
- **Question piège** : une question sur ta visite, trois réponses, six secondes.
- **Vestiaires** : changer de tenue. Chaque tenue a des sosies parmi les visiteurs.
- **Diversions** : couper le courant au café, déclencher l'alarme de la salle des Masques.

## Limiers
- **E** : questionner. Un vrai visiteur se trompe dans 8 % des cas : une réponse louche est un indice, pas une preuve.
- **F** : attraper. Un innocent attrapé coûte une gaffe, 5 s d'immobilité et 12 s de temps.
- **Kpakpato** : une salle ou une allure de temps en temps, jamais un nom.
- **Réserve** : rester plus de 22 s près de la cage bloque contrôles et arrestations.

## Cage et évasion
Seul un complice libre ouvre la cage : 2,5 s avec la clé dorée, 10 s en crochetant, deux fois plus vite pendant une panne. Tous les cageniers peuvent alors sortir pendant 10 s, puis la serrure se bloque 40 s.

## Événements
Danse générale et panne partout, puis des événements propres à chaque map : alloco gratuit, heure du conte, crabe échappé, lancer de bouquet.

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

**Serveur autoritaire.** Le client envoie ses intentions, jamais sa position. Le serveur envoie 15 instantanés par seconde. Les rôles des Caméléons ne partent jamais chez les Limiers, et les numéros de personnages sont mélangés.

## Petits appareils
- **Quatre niveaux** : éco, basse, moyenne, haute (`src/client/core/quality.ts`). En automatique, le jeu part d'une estimation, puis suit la fluidité mesurée.
- **Salles cachées** : seules les salles visibles à travers les portes sont dessinées et animées.
- **Personnages** : deux niveaux de détail, préparés un par image pour éviter les saccades.
- **Éco** : 30 images par seconde, image réduite, ombres rondes, textures quatre fois plus légères.
- **Réseau** : seules les différences circulent (`src/shared/codec.ts`), environ 0,6 Mo par manche à 16 participants.
- **Panneaux des salles** : toujours en pleine définition, quel que soit le niveau, car ils servent à se repérer.
- **Équité** : les règles, la distance de vue et le temps de réponse sont les mêmes à tous les niveaux.

## Interface
- **Tout est dans le flux** : en jeu, chaque bloc a sa rangée. Rien n'est posé par-dessus autre chose (`src/client/ui/Hud.tsx`).
- **Un seul message à la fois**, sous le chrono. La consigne s'efface après quelques secondes.
- **Au téléphone** : manette flottante, trois boutons ronds, plan à la demande. La question piège et les émotes remplacent les commandes.
- **Contrôle automatique** : `npm run test:ui` ouvre 10 tailles d'écran et échoue si deux blocs se touchent, sortent de l'écran ou coupent leur texte.

## Chat vocal d'équipe
- **Parler** : maintenir C sur ordinateur, toucher le bouton micro sur téléphone. Le micro est toujours coupé au départ.
- **Équipes séparées** : le serveur relaie la voix aux seuls joueurs de la même équipe, pendant la manche uniquement. Rien n'est enregistré.
- **Légèreté** : `src/shared/voice.ts` compresse à 8 Ko par seconde de parole et n'envoie rien pendant les silences. Trois personnes au plus parlent en même temps.
- **Pourquoi passer par le serveur** : les joueurs ne voient pas l'adresse internet des autres, et cela marche sur les réseaux mobiles qui bloquent les liaisons directes.
- **Sécurité** : écoute coupée par défaut en salon public, et chacun peut couper une personne depuis Pause ou la liste des joueurs.
- Le micro exige une adresse en `https` (ou `localhost`).

## Maps
| Map | Particularité |
|---|---|
| Grand Musée | Visite guidée, neuf salles en grille |
| Bibliothèque | Calme, grande salle de lecture, on dort dans les fauteuils |
| Supermarché | Des gondoles qui bouchent la vue, files aux caisses |
| Grand Mariage | Piste de danse, cérémonie en plein air, buffet |

## Ajouter une map
1. Créer `src/shared/maps/ma_map.ts` avec la boîte à outils `kit` : salles, portes, objets, activités, événements. Les murs sont déduits des salles.
2. L'inscrire dans `src/shared/maps/index.ts` et dans la liste de `src/client/core/store.ts`.
3. Dessiner les nouveaux objets dans `src/client/render/props.ts` et les affiches dans `textures.ts`.
4. Ajouter une vignette `src/client/assets/map-ma_map.webp`.
5. Lancer `npm test` : accès à chaque lieu et équilibre des équipes sont vérifiés.

## Suite prévue
1. Équilibrer après de vraies parties.
2. L'aéroport et d'autres lieux.
3. XP, défis, éléments cosmétiques et comptes joueurs.
