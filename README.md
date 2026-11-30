Mes dépenses : app web pour iPhone et ordinateur

Contenu
  index.html, style.css      structure et styles
  app.js                     écrans, saisie, animations
  data.js                    catégories, calculs, enregistrement
  gl.js                      dégradé animé
  sw.js, manifest.webmanifest, icônes   installation et mode hors connexion
  fonts/                     Allo (licence OFL jointe)

Mise en ligne
  Déposer ce dossier tel quel sur un hébergeur statique en HTTPS
  (Netlify, Vercel, GitHub Pages...). Aucun serveur ni compilation.

Installation sur iPhone
  Ouvrir l'adresse dans Safari, Partager, "Sur l'écran d'accueil".

Données
  Elles sont enregistrées sur l'appareil, dans le navigateur. Elles sont liées
  à l'adresse du site : en changer repart de zéro. Utiliser Réglages >
  Sauvegarder de temps en temps. Chaque appareil garde ses propres données :
  Réglages > Importer > Fusionner réunit celles d'un fichier de sauvegarde.

Test en local
  python3 -m http.server dans ce dossier, puis http://localhost:8000

Après une modification, changer le nom du cache dans sw.js n'est pas obligatoire :
la version en ligne est toujours chargée en priorité.
