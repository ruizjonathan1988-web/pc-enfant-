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
  six teintes `TEINTES`) ; par défaut `#AD4A30` (terracotta), et `#28415C` (plus sobre) à partir du niveau 3 du permis.
  Chaque teinte donne au moins 4,5:1 en texte blanc sur l'accent ET en accent sur la crème/l'ivoire du bureau
  (`tests/contrastes.test.js`, qui vérifie aussi l'étiquette des icônes, le badge « Nouveau » et le pense-bête).
  Les anciennes teintes trop claires d'un profil sont remplacées à la lecture (`TEINTES_ANCIENNES`).
- **Tailles de texte** : rien sous 14 px sur le bureau (`--t-xs` et `--t-s` valent 14 px dans `.bureau-flocon`) ;
  les outils, dans leur fenêtre, gardent leurs tailles d'avant. Cibles : boutons d'au moins 44 px (croix du
  pense-bête 40 px, « Toutes les applis » 40 px de haut).
  `--accent-pale` en est dérivé (`color-mix`). Les outils l'utilisent comme avant, sauf ceux qui ont leur propre accent.
- **Variables propres au bureau** : `--barre` (76 px, hauteur de la barre des tâches), `--verre-bureau`,
  `--encre-bureau`, `--ligne`, `--ivoire`, `--creme` (couleurs « papier » de la maquette).
- **Fond d'écran** (`prefs().fond`) : un paysage `img/bureau/fonds/<id>.jpg` (1376 px de large, JPEG qualité 88,
  bande claire du bas retirée), rangé dans `FONDS_BUREAU` par compagnon et par saison (`id → [compagnon, saison]`),
  posé en `center top/auto calc(100% - 76px)` sur `#F8F3E8`. Par défaut (aucun fond choisi) : `panda` (le panda roux
  qui dessine en forêt d'automne, `FOND_DEFAUT`). Personnaliser ne charge que les miniatures `fonds/mini/<id>.jpg`
  (320 px, `loading="lazy"`), en groupes `.fonds-perso` (compagnon choisi en premier), étiquette de saison sur chaque
  vignette `.paysage` ; l'image en grand n'est chargée que pour le fond posé. Aucun logo dans les fonds (la pomme de
  l'ordinateur de `pandabureau` a été effacée). Ou encore : un monde de l'atelier (`t:<id>`, dessiné par `fonds.js` en SVG) ;
  sa photo (`photo`, choisie par « Mettre une de mes photos ») ; un dessin de « Mes créations » (`d:<url>`).
  Le monde choisi à l'étape « Choisis ton monde » de l'atelier devient le fond du bureau.
- **Icônes dessinées** : `img/bureau/icones/*.webp` (192 px, sans carré autour, WebP qualité 88), associées aux tuiles
  par `ICONES_DESSINEES` (clé `type:ref`). Les vrais logiciels installés (Scratch, Tux Paint, MyPaint, Krita, Audacity,
  Writer, GCompris, Edge, Incredibox) montrent leur vraie icône, lue dans l'exécutable par main.js (canal
  `iconeLogiciel`, seulement les chemins du catalogue) ; à défaut, leur carré coloré et leur pictogramme au trait.
- **Compagnons du bureau** : `img/bureau/compagnons/<id>-<n>.webp`, poses 1 salut, 2 lit, 3 réfléchit, 4 bravo,
  5 bâille, 6 montre, 7 attend, 8 au revoir (le pingouin n'a que les six premières).
  Quatorze compagnons (`COMPAGNONS_BUREAU`) : panda roux, renard blanc, phoque, pingouin, corbeau, axolotl, chouette,
  capybara, renard roux, loutre, raton laveur, lynx, dragon, caméléon. Découpés dans des planches 1408×768 (2 rangées
  de 4 poses), fond blanc rendu transparent seulement depuis le bord (ventre et yeux restent opaques), blanc retiré de
  la frange (pas de halo), 360 px de haut au plus, WebP qualité 86. Le compagnon choisi dans l'atelier devient celui
  du bureau (`DEPUIS_ATELIER` : `hibou` → `chouette`, `renard` → `renardroux`, `renardpolaire` → `renard`…).
- **Portraits** : `img/bureau/portraits/<id>.webp`, un par compagnon, ronds (256 px, fond crème `#F6ECD6`, WebP).
  Choix dans Personnaliser, « Mon portrait » (`.portraits-choix`, `[data-a="bPortrait"]`, `prefs().portrait`).
  Ordre : le portrait choisi, sinon son portrait dessiné (toujours prioritaire sur le portrait par défaut, et remis en
  premier quand elle garde un nouveau dessin), sinon le portrait de son compagnon (`portraitSrc()`).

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
- `.reprendre`, `.postit` (quatre au plus : le cinquième est refusé par le compagnon, sauf s'il en remplace un vide ;
  la croix laisse « Annuler » 6 secondes, `.postit-annuler`), `.auto` (autocollant), `.bulle-compa` (elle se pousse
  à droite des icônes du bas pour ne pas les cacher).
- **Menu Flocon** : il s'ajoute au bureau sans `render()` (`majMenu`) : l'outil ouvert garde son dessin, son
  défilement et son focus. L'intention d'accueil (« Je viens créer, jouer… ») l'ouvre sur la catégorie qui va avec.
  Catégories : Mes photos dans « Je crée » (on les prend soi-même), Ma musique et Mes films dans « Je joue » (les
  loisirs) ; l'envie « Mes photos et ma musique » fait passer les deux devant.
- **Barre des tâches** : les épinglées prennent la place qui reste au centre (`placesBarre`), les applis ouvertes
  ont toujours leur icône ; sous 1100 px, « Il te reste » disparaît (reste « 45 min »).
- **Un seul retour** : dans une fenêtre, un outil simple (`OUTILS_SIMPLES`, app.js) n'affiche pas son « ‹ » quand il
  fermerait l'outil (la barre de titre a « Fermer ») ; il le garde pour revenir en arrière à l'intérieur.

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

### Le permis sur le bureau (`permis-bureau.js`)

- **Missions du bureau** (`MISSIONS_BUREAU`, catalogue.js) : vers le niveau 2, ranger une icône, ouvrir un dessin dans
  « Mes dessins », jeter puis remettre un fichier, trouver une appli avec la loupe ; vers le niveau 3, déplacer ET
  redimensionner une fenêtre, réduire une fenêtre puis la retrouver par la barre, épingler une appli ; vers le niveau 4,
  deux fenêtres côte à côte, une appli ouverte depuis « Toutes les applis », le clic droit sur le bureau.
  Les fichiers du bureau appellent `signalerBureau('geste')` ; seule la mission du niveau suivant est cochée
  (`S.profil.missions['3-b-reduire'] = true`), rien d'autre n'est gardé. Elles comptent avec les autres missions pour
  « Je le montre à un adulte » ; elle peut aussi les cocher elle-même. Le compagnon ajoute une ligne
  (`.note-permis`) sous ce qu'il dit.
- **Passage de niveau** : `#annonce-niveau` (`.annonce-niveau`, dans `#bureau-zone`, sous les fenêtres, caché quand le
  menu est ouvert) au premier bureau dégagé après le changement ; compagnon en pose « bravo », deux phrases sur ce qui
  change, « Fais-moi visiter » / « Plus tard ». `S.profil.permisVu` = dernier niveau annoncé (pas de répétition d'une
  séance à l'autre ; un niveau qui baisse ne s'annonce pas).
- **Visites du bureau** : `#visite-bureau` (mêmes `.visite-trou` / `.visite-bulle` que les visites des outils, avec le
  compagnon qui montre), `[data-v="passer"]` toujours visible, `[data-v="suivant"]`. Elles s'ouvrent après la fin du
  clic (sinon le clic referme le menu qu'elles montrent). « Montre-moi » d'une mission du bureau ouvre le bon endroit
  (explorateur, menu, bureau dégagé) puis lance une visite d'une ou deux bulles.
- **Rien n'est perdu** : un niveau qui baisse (`changementNiveau`, appelé par `sonder`) range les fenêtres en trop dans
  la barre, sans en fermer aucune ; icônes, épingles et pense-bêtes ne dépendent pas du niveau.
- **Mon permis** : chaque niveau dit ce qu'il change sur le bureau (`.permis-niveau[data-n] .permis-bureau`), la
  mission du bureau en cours (`.encours-bureau`, `.mission-encours`), « Revoir la visite de mon bureau ».

### Crochets utilisés par le robot (ne pas renommer)

`#demarrer`, `#loupe`, `#menu`, `#menu.compact`, `#q`, `#m-titre`, `#m-apps`, `#m-tous`, `#m-compa`, `#pied`,
`#bureau-zone`, `#bureau-icones`, `#bureau-droite`, `#ecran-bureau`, `#taches-centre`, `.bureau-flocon`,
`[data-a="menuCat"]`, `[data-a="tuile"][data-k]` (+ `.n`), `[data-ico]`, `[data-ouvrir]`, `[data-deplacer]`, `.case-libre`,
`[data-ctx]`, `[data-a="fermerOutil"]` (aussi le Fermer de chaque fenêtre, avec `data-id`), `.fen[data-k]`, `.fen[data-type="explo"]`,
`[data-a="fenReduire|fenAgrandir"]`, `.poignee`, `.contenu.garee`, `[data-a="exploLieu|exploOuvrir|exploJeter|exploRemettre|exploRetour"]`, `.explo-adresse`, `[data-a="jaiFini"]`, `[data-a="bComp|bFond|bTeinte|bTaille|bAuto"]`,
`[data-in="nomCompaBureau"]`, `.bulle-compa`, `.chut`, `.postit [data-pdel]`, `[data-pannuler]`, `[data-a="photoFond"]`,
`[data-k="cat:jeux"]`,
`#annonce-niveau`, `[data-a="annonceVisite|annoncePlusTard|montrerMission|revoirVisiteNiveau"]`, `#visite-bureau`, `[data-v="passer|suivant"]`,
`.permis-niveau[data-n]`, `.permis-bureau`, `.encours-bureau`, `.mission-encours`, `[data-a="mission"][data-k="3-b-reduire"]`.

### Recherche

La recherche du menu est dans `app/lib/recherche.js` (sans interface, testée par `tests/recherche.test.js`) :
normalisation, phonétique française simplifiée, distance tolérante, mots-clés par appli (`MOTS_CLES`), jamais « rien ».
Classement : un mot du nom passe devant un mot-clé (+0,15), qui passe devant la description (+0,3) ; un mot entier
devant un début de mot. Les finales muettes ne sont ôtées qu'une fois et jamais sous 3 lettres. Seuls les résultats
proches du premier sont montrés (12 au plus). Sans résultat « trouvé », Entrée n'ouvre rien. « Mes jeux » (`cat:jeux`)
ouvre la catégorie « Je joue ».
Pour qu'une appli se trouve avec les mots d'une enfant, ajouter des mots à `MOTS_CLES` et un exemple au test.
