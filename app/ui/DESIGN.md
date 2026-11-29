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

## Le bureau (`bureau.js`, section « Le bureau » de `style.css`)

Depuis la version « vrai bureau », Flocon ressemble à Windows 11, en plus grand et plus vivant (maquette validée par le père).

- **Police** : Nunito (700, 800, 900) pour tout le bureau (icônes, barre des tâches, menu, bulle du compagnon) ;
  Patrick Hand pour les pense-bêtes. Les outils gardent Jakarta et Outfit.
- **Accent** : `--accent` est posé sur `.bureau-flocon` à partir du choix de l'enfant (Personnaliser → Couleur,
  six teintes `TEINTES`) ; par défaut `#C9573A`, et `#28415C` (plus sobre) à partir du niveau 3 du permis.
  `--accent-pale` en est dérivé (`color-mix`). Les outils l'utilisent comme avant, sauf ceux qui ont leur propre accent.
- **Variables propres au bureau** : `--barre` (76 px, hauteur de la barre des tâches), `--verre-bureau`,
  `--encre-bureau`, `--ligne`, `--ivoire`, `--creme` (couleurs « papier » de la maquette).
- **Fond d'écran** : `img/bureau/fonds/*.jpg`, posé en `center top/auto calc(100% - 76px)` sur `#F8F3E8`
  (le fond s'arrête au-dessus de la barre). Un dessin de « Mes créations » peut aussi servir de fond.
- **Icônes dessinées** : `img/bureau/icones/*.webp` (192 px, sans carré autour), associées aux tuiles par
  `ICONES_DESSINEES` (clé `type:ref`). Les autres tuiles gardent leur carré coloré et leur pictogramme au trait.
- **Compagnons du bureau** : `img/bureau/compagnons/<id>-<n>.webp`, poses 1 salut, 2 lit, 3 réfléchit, 4 bravo,
  5 bâille, 6 montre, 7 attend, 8 au revoir (le pingouin n'a que les six premières).

### Composants

- `.bureau-icones .ico` (icône + étiquette en pilule ; `.sel` prend l'accent), `.case-libre`, `.actions-ico`, `.menu-ctx`.
- `.taches` (barre des tâches en grille : compagnon à gauche, `.taches-centre` au milieu, `.taches-zone` à droite), `.tb`.
- `.menu` (menu Flocon : `.mcote`, `.mcentre`, `.mdroite`) et `.menu.compact` (niveau 3, comme le menu Démarrer).
- `.menu .app` : grande carte d'appli (le premier résultat d'une recherche a `.premier`).
- `#fenetres` > `.fen` (`.max`, `.active`, `.cache` = réduite, `.ouvre`) + `.fen-titre` (`[data-barre]`) + `.fen-ctl`
  (Réduire / Agrandir / Fermer, le mot écrit sous le symbole) + `.contenu` + `.poignee` (coin pour la taille) :
  les fenêtres (`fenetres.js`). `.contenu.garee` + `.apercu` + `.reprendre-fen` : fenêtre laissée derrière (aperçu figé).
- `#site.fen-site` : le site web est une fenêtre ; `#site` (la webview, jamais recréée) est posé à sa place quand
  elle est au premier plan, sinon un aperçu (capture) la remplace.
- `.explo` (`nav`, `.explo-adresse`, `.explo-grille` > `.fic`, `.explo-voir`, `.explo-vide`) : l'explorateur
  « Mes dessins » et la corbeille (`explorateur.js`).
- `.reprendre`, `.postit`, `.auto` (autocollant), `.bulle-compa`.

### Les fenêtres (`fenetres.js`)

- **Règles du permis** : niveau 1, une seule fenêtre, toujours agrandie (pas de déplacement ni de taille : le compagnon
  le dit doucement) ; niveau 2, une seule fenêtre à la fois, déplaçable et redimensionnable (en ouvrir une autre range
  la précédente dans la barre, rien n'est perdu) ; niveau 3 et plus, plusieurs fenêtres.
- **Un seul outil vivant** (`S.vue`) : un outil laissé derrière ou réduit est « garé ». Les outils de `OUTILS_EN_PAUSE`
  gardent leur `S.vue` (repris tel quel) ; les autres (Mes mains, clavier, révisions, école) passent par leur propre
  retour (qui enregistre) et sont rouverts au même document.
- **Caméra et micro** ne tournent jamais dans une fenêtre réduite ou derrière : coupés en la rangeant. Le studio de
  film rallume sa caméra en revenant ; les autres attendent qu'elle reclique sur « Photo ».
- **Plein écran supposé** (`OUTILS_EN_GRAND` : film, 3D, BD, coloriages, quadrillage, histoires, mains, clavier,
  école) : ils s'ouvrent agrandis d'office ; elle peut les réduire en fenêtre si elle veut.
- L'explorateur et le site sont des fenêtres vivantes à part : elles restent ouvertes à côté d'un outil.
- **Corbeille** : « Mettre à la corbeille » déplace le fichier dans `AppData\Roaming\Flocon\Corbeille\<id>` (main.js,
  chemins vérifiés), « Remettre » le ramène à sa place. Rien ne s'efface définitivement depuis la session de l'enfant.

### Crochets utilisés par le robot (ne pas renommer)

`#demarrer`, `#loupe`, `#menu`, `#menu.compact`, `#q`, `#m-titre`, `#m-apps`, `#m-tous`, `#m-compa`, `#pied`,
`#bureau-zone`, `#bureau-icones`, `#bureau-droite`, `#ecran-bureau`, `#taches-centre`, `.bureau-flocon`,
`[data-a="menuCat"]`, `[data-a="tuile"][data-k]` (+ `.n`), `[data-ico]`, `[data-ouvrir]`, `[data-deplacer]`, `.case-libre`,
`[data-ctx]`, `[data-a="fermerOutil"]` (aussi le Fermer de chaque fenêtre, avec `data-id`), `.fen[data-k]`, `.fen[data-type="explo"]`,
`[data-a="fenReduire|fenAgrandir"]`, `.poignee`, `.contenu.garee`, `[data-a="exploLieu|exploOuvrir|exploJeter|exploRemettre|exploRetour"]`, `.explo-adresse`, `[data-a="jaiFini"]`, `[data-a="bComp|bFond|bTeinte|bTaille|bAuto"]`,
`[data-in="nomCompaBureau"]`, `.bulle-compa`, `.chut`.

### Recherche

La recherche du menu est dans `app/lib/recherche.js` (sans interface, testée par `tests/recherche.test.js`) :
normalisation, phonétique française simplifiée, distance tolérante, mots-clés par appli (`MOTS_CLES`), jamais « rien ».
Pour qu'une appli se trouve avec les mots d'une enfant, ajouter des mots à `MOTS_CLES` et un exemple au test.
