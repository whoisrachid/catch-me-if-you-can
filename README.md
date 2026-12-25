# Ivory Guys

Jeu multijoueur 3D dans le navigateur. Quatre maps, jusqu'à 16 joueurs, bots inclus.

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
- La liste des minijeux est dans `src/shared/minis.ts`.

## Écran et son
- **Paysage** : `src/client/core/view.ts` tourne toute la scène si le téléphone est tenu debout. Mesurer l'écran avec `view`, jamais avec `innerWidth`. Le CSS utilise les classes `flat`, `h340`, `w640`… posées par ce fichier.
- **HUD commun** : `src/client/ui/hudkit.tsx` (bandeau du haut et boutons ronds).
- **Musique** : `python3 tools/musique.py` la régénère.
