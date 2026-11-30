# Notes de l'agent « Lis-moi » (branche agent-lisme)

## Fait
- app/ui/lisme.js : bouton « Lis-moi » (voix Windows locales en français seulement, mot surligné, sinon la phrase,
  Lent/Normal gardé sur le PC, Ctrl+L pour lire/arrêter, Échap pour arrêter, sélection lue si elle existe).
- Branchement générique, sans toucher aux outils :
  - `data-lisme` sur n'importe quel élément → petit bouton haut-parleur (`data-lisme="non"` : jamais) ;
  - textes longs déjà connus (LISME_CIBLES dans lisme.js) : bulle du compagnon, consignes de l'école, défis,
    pages de lecture des histoires (.page-jeu), leçons et questions des fiches, astuces, chapeaux, annonce du permis,
    bulles des visites ;
  - `barreOutil({ lisme: true })` (ou `lisme: '.ma-zone'`) : bouton « Lis-moi » dans la barre commune.
- Les boutons d'action (« Suivant », « Plus tard ») et le nom du compagnon ne sont pas lus ; les choix d'un quiz, si.
- Champ de texte (son histoire) : Ctrl+L ou le bouton de la barre le relit ; la phrase lue s'affiche dans le lecteur.
- tests/lisme.test.js (phrases, mots, choix de la voix), ajouté au Testeur Windows.
- Robot Windows (tests/windows/interface.js) : nouvelle étape « Lis-moi » après « Mes fiches » (voix réelle,
  ou message pour l'adulte si la machine de test n'a pas de voix française).

## Reste à faire
- Vérifier sur un vrai Windows avec Hortense/Paul/Julie : le son, le surlignage du mot (événements boundary de SAPI),
  la vitesse « Lent », la coupure entre les phrases (un énoncé par phrase).
- Testeur Windows au vert (commit 6ac83ee). Mais sa machine n'a que des voix anglaises (David, Mark, Zira) :
  il vérifie le message pour l'adulte, pas la lecture réelle en français.
- Dans les outils (bd, histoires, quadrillage, exposés…) : ajouter `lisme: true` à leur barreOutil() et `data-lisme`
  sur leurs textes, quand les autres agents auront fini (aucun outil n'utilise encore barreOutil()).
