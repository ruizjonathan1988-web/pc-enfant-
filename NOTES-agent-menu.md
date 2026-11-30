# Notes de l'agent « menu » (branche agent-menu)

Mission : ergonomie générale (regrouper, renommer, harmoniser), sans changer le bureau ni les fenêtres.

## Fait
- Catalogue : tuile « Dessiner » (Dessin / Peinture / Atelier de peinture regroupés, `regroupe: 'dessiner'`) ; « Mon livre » regroupé dans « Mon cahier » (`regroupe: 'cahier'`, bouton « En faire un livre ») ; renommages (Une idée d'activité, Bricolage, Animer mes dessins, Internet sans piège, Dessin au quadrillage, Créer un jeu).
- Recherche : mots-clés des anciens noms, ANCIENS_NOMS (un ancien nom tapé en entier remet l'appli en tête), nom actuel en entier en tête ; tests ajoutés.
- Jeux Steam : `jeuxChoisis()` (app.js) donne toujours un nom.

## Reste à faire
- vueDessiner (bureau.js) et tuilesRegroupees dans la recherche du menu.
- Rangée « Mes applications » dans le menu.
- Épingler au bureau / à la barre / Retirer (clic droit).
- Protection à la fermeture (fenetres.js).
- Adapter tests/windows/interface.js aux nouveaux noms.
- Captures du banc d'interface.

Note : l'envoi (git push) a été refusé par le système de permissions ; les commits restent locaux sur agent-menu.
