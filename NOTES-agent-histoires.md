# Notes agent-histoires (Histoire à choix)

Fait :
- Barre commune barreOutil() : titre, Annuler/Rétablir, Imprimer (livret), état d'enregistrement, « Je bloque » (4 pistes).
- Éditeur : étapes numérotées 1-2-3, chaque choix dit « Ce choix mène à : [liste] ou [+ Une nouvelle page] », alerte quand un choix ne mène nulle part.
- Plan : pastille numérotée par page, bouton « + Ajouter une page », sommaire « Toutes mes pages » avec les liens.
- Retour vers les pages qui mènent ici ; alerte si aucune page n'y mène.
- Livret : « Si tu choisis « X », va à la page N ».
- 🏆 remplacé par 🌟 (pas de trophée).

Vérifié (banc Linux, Xvfb) :
- Les deux étapes « Histoire à choix » de tests/windows/interface.js passent sans modification.
- Parcours complet : créer, choix, nouvelle page, fins, annuler/rétablir, ajouter/effacer une page, jouer, revenir, imprimer, liste. Aucune erreur de page.
- PDF (pypdfium2) : couverture, règle, pages numérotées « Si tu choisis « X », va à la page N ».
- Tests unitaires tests/*.test.js : verts.

Reste à faire :
- Testeur Windows (vrai Windows) non lancé.
- La poussée (git push) a été refusée par le système de permissions : à faire par Jon ou le coordinateur.
- Idée non faite : renommer une histoire après sa création.
