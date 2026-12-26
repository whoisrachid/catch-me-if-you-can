# Ivory Guys

Jeu crée par Rachid Jalloh (@supranegus)

## Lancer
```
npm install
npm run dev        # jeu sur http://localhost:5173, serveur sur le port 2567
```

## Mettre en ligne
```
npm run build
npm start          # sert le jeu et le multijoueur sur le même port (variable PORT)
```
Le fichier `render.yaml` décrit le déploiement sur Render.

## Vérifier
```
npm test           # règles, parties complètes, puis 16 clients réseau
```

`npm run test:ui` vérifie qu'aucun bloc de l'interface ne se chevauche.

## Autres commandes
`npm run build:solo` produit la version d'essai sans serveur dans `dist/solo`.

La conception est décrite dans `docs/CONCEPTION.md`.

## Minijeu : Boro d'enjaillement
Tout le monde est sur le toit d'un bus lancé dans la ville. Le dernier à bord gagne ; au terminus (90 s), c'est la meilleure ambiance.
- Règles et réglages : `src/shared/boro/road.ts` (route, forces, un pas de déplacement) et `src/shared/boro/sim.ts` (joueurs, poussées, bots, classement).
- Décor : `src/client/render/boro.ts`. Interface : `src/client/ui/BoroHud.tsx`.
- `npx tsx tests/boro.test.ts` mesure l'équilibre sur des centaines de manches entre bots.

C'est un jeu : dans la vraie vie, monter sur le toit d'un bus tue.

## Minijeu : Le dernier garba
Un seul plat d'attiéké thon, 60 bouchées, 2 minutes au maximum. Il faut s'arrêter pour manger ; arracher le plat donne une bouchée et un élan. Les 10 dernières comptent double.
- Règles et réglages : `src/shared/garba/`. Décor : `src/client/render/garba.ts`. Interface : `src/client/ui/GarbaHud.tsx`. Équilibre : `npx tsx tests/garba.test.ts`.

## Minijeu : Manawa Run
Les manawa (aides maçons) montent l’attiéké aux chefs maçons, tout en haut du chantier. Deux chemins en miroir : à gauche les brouettes et les planches suspendues, à droite les sacs de ciment et la grue. Un chef pour deux joueurs. Il faut une demi-bassine pour servir ; parmi ceux qui ont servi, la bassine la plus pleine gagne.
- Règles et réglages : `src/shared/manawa/site.ts` (parcours, obstacles, un pas de déplacement) et `sim.ts`. Les obstacles sont calculés à partir du tirage de la partie : rien à envoyer sur le réseau.
- Décor : `src/client/render/manawa.ts`. Interface : `src/client/ui/ManawaHud.tsx`. Équilibre : `npx tsx tests/manawa.test.ts`.

- La liste des minijeux est dans `src/shared/minis.ts`.

## La gare (salon)
On y attend en jouant : chaque cercle est un vote, la tantie donne un cornet d’alloco, le ballon ne peut pas entrer dans un cercle.
- Règles : `src/shared/gare/`. Décor : `src/client/render/gare.ts`. Test : `npx tsx tests/gare.test.ts`.
- Une coupure de réseau garde la place du joueur ; la reconnexion est automatique (`src/client/net/session.ts`).
- `/?salon=CODE` ouvre l’invitation, code déjà rempli. `POST /api/en-ligne` compte les joueurs connectés.

## Écran et son
- **Paysage** : `src/client/core/view.ts` demande de tourner le téléphone au lancement d’une partie, et bloque le zoom de Safari. Mesurer l’écran avec `view`, jamais avec `innerWidth`.
- **HUD commun** : `src/client/ui/hudkit.tsx` (bandeau du haut et boutons ronds).
- **Musique** : `python3 tools/musique.py` la régénère.

## Emotes
Huit gratuites, huit à acheter en krikas ; chacun remplit sa roulette dans Mon perso. Le serveur vérifie que le joueur la possède, et elles sont coupées au cache-cache.
- Prix et textes : `EMOS` dans `src/shared/krikas.ts`, même ordre que `EMOTES` dans `src/shared/types.ts` (toujours ajouter à la fin). Animations et objets : `src/client/render/emotes.ts`.

## Krikas, boutique et missions

La monnaie se gagne en ligne et s'enregistre dans une base Supabase. Sans base, le jeu tourne normalement et la boutique reste cachée.

1. Dans un projet Supabase réservé au jeu, coller `docs/joueurs.sql` dans SQL Editor, puis Run.
2. Dans Render, Environment, ajouter `SUPABASE_URL` (adresse du projet) et `SUPABASE_SECRET_KEY` (clé secrète `sb_secret_…`, jamais dans le code ni dans le navigateur).
3. Ouvrir `/api/health` : `"krikas":"pret"` veut dire que tout est branché, `"erreur"` que la clé ou la table ne va pas (détail dans les journaux de Render).

Règles et prix : `src/shared/krikas.ts`. Essais sans base : `KRIKAS_ESSAI=1 npm run dev` (tout s'efface à l'arrêt). Tests : `npx tsx tests/krikas.test.ts`.
