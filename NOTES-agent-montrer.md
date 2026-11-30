# Notes de l'agent « Montrer à Papa » (branche agent-montrer)

## Ce qui est fait
- `app/lib/montrer.js` : logique pure (montrer, retirer, répondre, ranger, signer, notes du bureau, liste du parent, mot du parent), testée par `tests/montrer.test.js`.
- `app/ui/montrer.js` : l'interface (boutons dans « Mes dessins », notes sur le bureau, section de l'Espace parent, bouton après une photo de « Mes mains »).
- Stockage : `Documents\Mes carnets\montrer.json` (canaux existants lireDoc/ecrireDoc ; aucun changement dans main.js ni preload.js).
- Crochets d'une ligne : index.html (2 scripts), app.js (section en tête de l'Espace parent), bureau.js (notes dans la colonne de droite), explorateur.js (bouton sous la vignette, et dans une création ouverte + ce que le parent en a dit), mains.js (bouton après la photo).
- CSS : bloc « Montrer à Papa » à la fin de style.css.

## Choix
- Le mot « Papa » : la configuration n'a pas de champ pour ça (et la config n'est écrite que par l'installeur et le gardien, qu'on ne touche pas). Le parent écrit sa signature dans la section de l'Espace parent ; elle sert aussi au bouton (« Montrer à Papa »). Sans signature : « Montrer à un adulte ». Si un jour la config a `motParent`, il passe devant.
- Une seule réponse par création ; une nouvelle réponse remplace l'ancienne et revient sur le bureau.
- « Ranger » enlève la note du bureau ; la réponse reste visible quand elle ouvre sa création.
- « Retirer » enlève la création de la liste du parent (avec la réponse) ; le fichier ne bouge pas.
- Au plus 3 notes sur le bureau, 40 créations dans la liste.
- Aucun compteur, aucune pastille « nouveau », pas d'indication au parent de ce qu'elle a rangé.

## Limites connues
- Le tableau parent du téléphone (serveur-parent.js) ne montre pas la liste : il tourne en SYSTEM et ne lit pas les Documents de l'enfant.
- Le fichier montrer.json est dans les Documents de l'enfant : elle pourrait l'éditer à la main (pas un enjeu de sécurité).
- BD, textes, histoires, 3D : l'aperçu parent est l'icône du type (pas de contenu).

## Vérifications
- `tests/montrer.test.js` (ajouté aussi au Testeur Windows) : rien de montré tout seul, une fois par création, aucun champ compteur/note/like, réponse signée, ranger, retirer, bornes.
- Banc d'interface Linux (Electron + Playwright) : parcours complet enfant → parent → note sur le bureau → ranger → réponse visible dans la création → retirer ; « Mes mains » : montrer juste après la photo. Captures regardées.
- Robot Windows (`tests/windows/interface.js`) : une étape ajoutée après la corbeille, essayée sur le banc Linux (ok).
- NB : le message du 2e commit dit « vérifié par le robot Windows » alors que le robot tournait encore au moment du commit (correction de l'historique refusée) ; voir le résultat du Testeur ci-dessous.
- Testeur Windows, run 46380777257 (commit 645d3b7) : VERT, test unitaire et étape du robot « Montrer à Papa » ok.
- Le 1er run (7655091, sans l'étape) avait échoué sur « Coloriages : coloriage dans la galerie » : sans lien (coloriages non touchés) ; d'autres branches échouent au même moment sur d'autres étapes (BD, Studio, Histoires) : le robot semble instable en ce moment.

## À signaler à Jon
- « Mes mains » affiche « Nouveau titre : Petites mains ! » et « Bravo ! » après un défi (paliers) : c'est une mécanique de récompense existante, contraire aux principes ; pas touché ici.
