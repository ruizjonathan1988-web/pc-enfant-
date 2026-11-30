# Notes de l'agent « quadrillage » (pour reprendre le travail)

Branche : agent-quadrillage. Mission : refaire l'outil « Dessin au quadrillage » (app/ui/quadrillage.js, CSS dans app/ui/style.css, bloc « Quadrillage »).

## Fait
- (en cours) réécriture du parcours en 3 étapes

## Reste à faire
- Parcours en 3 étapes : 1 choisir (modèle ou grille vide), 2 régler (cases, A4 ou case de BD, noir et blanc), 3 imprimer (les deux / modèle seul / grille seule), « une case à la fois » en option
- Barre commune barreOutil() avec Imprimer et « Je bloque »
- CSS déplacée de quadrillage.js vers style.css (bloc commenté « Quadrillage »)
- Vérifier les PDF (pypdfium2) : alignement, repères, traits légers, tient sur A4
- Adapter tests/windows/interface.js si besoin (sans affaiblir)
- Tests unitaires + banc d'interface (/tmp/rl/run.js)
