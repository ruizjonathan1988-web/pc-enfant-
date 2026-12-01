# Notes de l'agent « menu » (branche agent-menu)

Mission : ergonomie générale (regrouper, renommer, harmoniser), sans changer le bureau ni les fenêtres.

## Fait (vérifié au banc d'interface Linux, captures dans /tmp/menu)
- Tuile « Dessiner » (vueDessiner, bureau.js) : Dessin / Peinture / Atelier de peinture selon le permis ; les trois logiciels restent dans le catalogue (`regroupe: 'dessiner'`), hors du menu, trouvés par la recherche.
- « Mon livre » regroupé dans « Mon cahier » (`regroupe: 'cahier'`, bouton « En faire un livre »).
- Noms : Une idée d'activité, Bricolage, Animer mes dessins, Internet sans piège, Dessin au quadrillage, Créer un jeu.
- Recherche : anciens noms en mots-clés + ANCIENS_NOMS (un ancien nom tapé en entier remet l'appli en tête) ; nom actuel complet (2 mots et plus) en tête ; tests ajoutés.
- Menu (niveaux 1-2) : « Mes applications » (6 : épinglées, puis les plus ouvertes) + « Tout afficher ». Niveau 3+ : « Épinglées » suit la même liste (12).
- Clic droit (niveau 2 et plus) : Épingler au bureau / à la barre / Retirer, sur les applis du menu, les icônes du bureau et de la barre.
- Protection à la fermeture (fenetres.js, documentée en tête) : window.PROTECTIONS[ref] ou S.travailNonEnregistre.
- Jeux Steam sans nom : jeuxChoisis() (app.js).

## Reste à faire
- Brancher la protection dans les outils (BD, histoires, quadrillage…) : autres agents.
- Icône dessinée pour « Dessiner » (aujourd'hui un carré orange avec un pinceau).
- Lancer le Testeur Windows (tests/windows/interface.js adapté aux nouveaux noms, non lancé ici).
- Le badge « Écrans malins » (vueEcrans) contredit le principe « pas de badges » : à décider avec Jon.

Note : l'envoi (git push) a été refusé par le système de permissions ; les commits restent locaux sur agent-menu.
