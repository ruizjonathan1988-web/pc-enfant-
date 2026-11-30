# Notes de l'agent « réglages » (branche agent-reglages)

Quatre points, avec l'accord explicite de Jon pour toucher au gardien, aux verrous et au contrôle parental sur ces
points seulement. Aucun verrou existant n'est affaibli ; rien ne sort du PC ; aucun téléchargement.

## 1. Barre des tâches de Windows : cachée aux niveaux 1 à 3, visible au niveau 4

**Choix : la fenêtre de Flocon couvre tout l'écran au bureau (plein écran « simple »), aux niveaux 1 à 3.**
Aucun réglage de Windows n'est modifié (pas de « masquer automatiquement la barre des tâches », pas de registre) :
rien à remettre au niveau 4, à la désinstallation ou après une panne. Si Flocon se ferme ou plante, la barre est là.

- `main.js`, `appliquerMode(false)` : `setFullScreen(true)` aux niveaux 1 à 3, sans le mode kiosque ni « toujours au
  premier plan ». Chromium signale alors la fenêtre comme plein écran à la barre des tâches (MarkFullscreenWindow) :
  Windows range sa barre derrière Flocon tant que Flocon est devant.
- Un logiciel lancé par Flocon (Scratch, Krita…) passe devant, comme avant ; la barre de Windows revient alors, et
  l'enfant retrouve Flocon par son icône. « J'ai fini » reste dans la barre de Flocon (en bas de l'écran).
- Niveau 4 : la fenêtre reprend la zone de travail, barre visible (comme avant). Le changement de niveau en cours de
  séance est suivi (`suivreBarre`, à chaque lecture de l'état par l'interface, toutes les 15 s).
- Pourquoi pas « masquer automatiquement » : c'est un réglage binaire de l'Explorateur (StuckRects3) qu'il faut
  relancer, qui survit à une désinstallation ratée, et la barre réapparaît de toute façon en approchant la souris.
- Effet de bord attendu : Windows peut retenir ses notifications tant que Flocon est en plein écran (mode « concentration »).

## 2. Aides de Windows (Narrateur, Loupe, Sous-titres en direct)

- Nouvelle option de l'Espace parent, non cochée par défaut : « Aides de Windows pour lire et voir (Narrateur, Loupe,
  sous-titres) » (`aidesWindows`, propre à chaque enfant, appliquée par le gardien seulement avec le bon code).
- `gardien.js` : `Narrator.exe`, `Magnify.exe`, `LiveCaptions.exe` ajoutés à la liste blanche (RestrictRun) **seulement**
  si la case est cochée **et** si le fichier existe dans `%SystemRoot%\System32`. Noms fixes, écrits dans le code.
- Limite de Windows : RestrictRun ne connaît que des noms de fichiers, pas des chemins. Un programme renommé
  « Narrator.exe » ailleurs passerait aussi — exactement comme aujourd'hui avec « soffice.exe » ou « steam.exe » déjà
  dans la liste : le risque n'augmente pas. La liste des interdits (DisallowRun) ne change pas.

## 3. Transparence : « Papa a regardé tes créations hier. »

- `lib/regard.js` (logique pure, testée) ; branché dans `app.js` (Espace parent, début de séance) et `bureau.js`.
- Quand un adulte ouvre l'Espace parent (après le code), le profil de l'enfant note la date et un oui/non « il y avait
  des créations montrées ». Rien d'autre.
- À la séance suivante, une phrase discrète en haut de la colonne de droite du bureau :
  « Papa a regardé tes créations hier. » (signature de « Montrer à… », sinon « Un adulte ») ; s'il n'y avait rien à
  regarder : « Papa a ouvert l'Espace parent hier. ». Une fois par jour au plus ; plus annoncé après 14 jours.
- Pas couvert : le tableau parent du téléphone (`serveur-parent.js`, compte SYSTEM, ne lit pas le profil de l'enfant).

## 4. Temps d'écran par défaut

- Nouveau réglage par enfant `tempsJour` : `{ semaine, mercredi, weekend }` en minutes (null = sans limite ce jour-là).
  Le gardien (`tirelire.js`, `resteJour`) ne donne pas plus de jetons dans une journée ; « à deux » ne compte pas ;
  les jetons rendus par « J'ai fini » redeviennent disponibles.
- Nouvelles installations seulement (`installer.ps1`, `DemanderEnfant`) : 1 h en semaine, 1 h 30 le mercredi, le samedi
  et le dimanche, et 34 jetons par semaine par défaut (4 × 4 + 3 × 6). Une mise à jour ne crée jamais ce réglage :
  les installations existantes gardent exactement leur fonctionnement.
- Espace parent : panneau « Temps par jour » (par quart d'heure, « Sans limite », « Pas d'ordinateur », ou retirer).
- **Lis-moi non décompté : pas fait.** Lis-moi n'est pas un outil à part mais un bouton de lecture à voix haute présent
  partout. Arrêter le compteur pendant la lecture voudrait dire : lancer la lecture d'un long texte, aller jouer
  ailleurs, et le temps ne défile plus. Trop facile à détourner pour un gain de quelques minutes.

## Vérifications

Voir le compte rendu de l'agent : tests unitaires (`tests/reglages.test.js`, ajouté au Testeur Windows), banc
d'interface Linux, étapes ajoutées au robot Windows (`tests/windows/interface.js`, `scenario.ps1`, `verifier.js`).
