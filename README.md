# WÔYÔ, le jeu du faux PNJ

Jeu multijoueur 3D dans le navigateur. Prototype : une map (le musée), jusqu'à 16 joueurs, bots inclus.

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

## Autres commandes
`npm run build:solo` produit la version d'essai sans serveur dans `dist/solo`.

La conception est décrite dans `docs/CONCEPTION.md`.
