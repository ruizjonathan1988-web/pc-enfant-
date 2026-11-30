# Notes de l'agent « quadrillage » (pour reprendre le travail)

Branche : agent-quadrillage (commits locaux, pas poussés : l'envoi a été refusé par le système de permissions).

## Fait
- Parcours en 3 étapes (fil « Je choisis · Je règle · J'imprime ») dans app/ui/quadrillage.js
- « Grille vide » = une tuile du choix du modèle (action qdGrilleVide, data-n facultatif)
- Réglages : nombre de cases (4/6/8/10), feuille A4 ou case de BD, noir et blanc (modèle seulement) ; « plus grand × 1,5 » et la méthode en double supprimés
- Impression : les deux / modèle seul / grille seule (F.fairePdf(nom, html, { imprimer: true })) ; modèle et grille A4 à la même taille de case, cadre ajusté, en haut de page
- Barre commune barreOutil() : titre, Imprimer, « Je bloque » (4 pistes)
- CSS déplacée dans style.css, bloc « Quadrillage »
- Test d'interface : étape quadrillage complétée (Je bloque, grille vide imprimée) ; rien retiré
- Vérifié au banc (captures 1366×768) et PDF regardés en image

## Reste à faire
- Faire tourner le Testeur Windows complet (seule l'étape quadrillage a été jouée au banc)
- Vérifier la feuille « à reproduire au quadrillage » de Ma BD (bd.js utilise qdModeleHtml : traits un peu plus fins + liseré blanc)
- Pousser la branche (à faire par Jon ou avec son accord)
