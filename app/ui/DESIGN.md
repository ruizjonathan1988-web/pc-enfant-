# Le système de design de Flocon

But : que tous les outils (studio, BD, histoire, coloriages, 3D, clavier, révisions, quadrillage…) aient l'air de venir du même endroit.
Gros boutons, couleurs franches, peu de texte : c'est voulu (une enfant de 8 à 12 ans qui débute). « Cohérent et vivant », pas « sobre ».

## Variables (dans `style.css`, bloc « Système de design »)

| Rôle | Variables |
|---|---|
| Couleurs de marque | `--rose --orange --violet --bleu --vert --jaune --rouge`, et leur version pâle `--rose-pale`… |
| Accent de l'outil ouvert | `--accent`, `--accent-pale` (fixés par `.section.<outil>`) |
| Texte | `--encre` (texte), `--douce` (texte secondaire) |
| Surfaces | `--surface` (panneau), `--surface-pleine` (blanc), `--surface-2` (fond doux), `--trait` (bordure fine), `--damier` (fond transparent) |
| Rayons | `--r-s` 10, `--r-m` 14, `--r-l` 20, `--r-xl` 28, `--r-rond` |
| Ombres | `--ombre-s`, `--ombre-m`, `--ombre-l` |
| Espaces | `--e-1` 4 · `--e-2` 8 · `--e-3` 12 · `--e-4` 16 · `--e-5` 24 |
| Texte | `--t-xs` 12 · `--t-s` 13 · `--t-m` 15 · `--t-l` 18 · `--t-xl` 24 |
| Mouvement | `--duree`, `--courbe` |

Accents par outil : studio et BD rose, histoire violet, coloriages orange, 3D et quadrillage bleu, Mes mains, clavier, révisions, école vert.

## Composants à réutiliser (au lieu d'en recréer)

- `.btn` (principal, couleur de l'accent), `.btn.doux` (secondaire), `.btn.discret`, `.btn.danger`, tailles `.petit` / `.grand`.
- `.puce` / `.puce.on` : un choix parmi plusieurs (l'actif prend l'accent).
- `.onglets-outil > button(.on)` : onglets dans un outil (`.onglets` est la barre des rubriques, ne pas y toucher).
- `.panneau` (carte blanche), `.panneau.accent` (carte teintée de l'accent).
- `.bandeau-info` : conseil, message doux, état.
- `.tuiles-choix > button(.on)` : grille d'images à choisir.
- `.reglage` (libellé + contrôle), `.pastille` (couleur), `.choix-photos`.

## Règles

1. Pas de couleur, rayon, ombre ou taille de police en dur dans le CSS d'un outil : une variable ou un composant.
   Exceptions : les couleurs qui sont du *contenu* (palette de dessin, couleurs de perles, de briques Lego, couleurs d'un coloriage, rendu PDF imprimé).
2. Le bouton principal d'un écran : `.btn` (accent de l'outil). Un seul par zone. Les autres : `.btn.doux`.
3. Un choix actif : la couleur d'accent (pas une couleur propre à l'outil).
4. Ne pas changer les `data-a`, `data-in`, `id` ni les classes utilisées par le robot de test : on change l'apparence, pas les crochets.
5. Le CSS d'un outil reste injecté depuis son fichier JS, mais n'utilise que les variables.
6. Lisible à 1024×768 sans défilement pour la zone de travail principale.
