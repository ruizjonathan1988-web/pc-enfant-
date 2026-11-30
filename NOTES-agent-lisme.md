# Notes de l'agent « Lis-moi » (branche agent-lisme)

## Fait
- app/ui/lisme.js : bouton « Lis-moi » (voix Windows locales en français, mot surligné, Lent/Normal, Ctrl+L, Échap).
- Branchement générique : `data-lisme` sur n'importe quel élément ; textes longs connus (LISME_CIBLES) ; `barreOutil({ lisme: true })`.
- tests/lisme.test.js (phrases, mots, choix de voix), ajouté au Testeur Windows.

## Reste à faire
- Vérifier sur un vrai Windows (voix Hortense/Paul/Julie) : son, surlignage du mot (événements boundary), vitesse.
- Les outils (bd, histoires, quadrillage, exposés…) : ajouter `lisme: true` à leur barreOutil() et `data-lisme` sur leurs textes, quand les autres agents auront fini.
