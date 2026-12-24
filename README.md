# Catch Me if you can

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
