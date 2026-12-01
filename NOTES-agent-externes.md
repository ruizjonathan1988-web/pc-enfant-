# Notes de l'agent « logiciels extérieurs » (branche agent-externes)

Mission : les logiciels lancés depuis Flocon (Scratch, Krita, LibreOffice, Minecraft, Incredibox…).
Retours du papa testeur : « ils mettent vraiment longtemps à s'ouvrir » et « je voudrais qu'ils soient dans la barre de Flocon ».

## 1. Ce qui ralentissait (côté Flocon)

- **Le menu Démarrer relu à chaque clic.** Pour chaque nom cherché, Flocon lançait un PowerShell `Get-StartApps`
  (1 à 3 s sur un PC modeste). Minecraft en cherche 3 avant le lanceur (« Minecraft pour Windows », « Minecraft for
  Windows », « Minecraft Bedrock »), le Magnétophone jusqu'à 4. Et un nom absent n'était jamais retenu : la même
  attente revenait à chaque clic.
  → Maintenant : le menu est lu **une seule fois**, en arrière-plan, 4 s après le démarrage de Flocon
  (`lireMenuDemarrer`), puis cherché en JavaScript (`choisirEntreeMenu`, même règle qu'avant). Relu seulement si un
  nom est introuvable dans une liste de plus de 10 minutes (le parent vient peut-être d'installer le logiciel).
  Si la liste est illisible, l'ancienne recherche nom par nom sert de secours.
- **Incredibox du Store** : `Get-AppxPackage` + manifeste par PowerShell à chaque clic (plusieurs secondes).
  → D'abord la liste du menu Démarrer déjà lue ; l'ancienne commande reste en secours.
- Le reste (chemins connus, `fs.existsSync`, lecture du .cmd d'Incredibox) est immédiat.
- Ce que Flocon **ne peut pas** accélérer : le démarrage du logiciel lui-même (Scratch et Minecraft sont lourds,
  la première ouverture est plus longue : antivirus, disque). D'où le message d'attente.

## 2. Mesure : le journal `%APPDATA%\Flocon\lancements.log`

Lignes ajoutées (en plus des anciennes) :

```
menu Démarrer lu en 1840 ms (212 entrées)
Scratch : C:\Program Files\Scratch 3\Scratch 3.exe
Scratch : lancé 12 ms après le clic
Scratch : fenêtre apparue 9.4 s après le lancement (9412 ms après le clic) — Scratch 3 « Scratch 3.29.1 »
Minecraft : toujours pas de fenêtre après 45 s
Minecraft : surveillance arrêtée sans fenêtre vue (120 s)
```

« après le clic » = depuis l'arrivée de la demande dans main.js (le trajet interface → main.js est négligeable).

**Comment la fenêtre est guettée** (`app/lib/logiciels-ouverts.js`, `attendreFenetre`) : un seul PowerShell par
lancement, qui relève toutes les 0,8 s les processus **de la session de l'enfant** ayant une fenêtre
(`Get-Process`, `MainWindowHandle`, `MainWindowTitle`). Borné : 120 s au plus, s'arrête dès que la fenêtre est vue,
s'arrête si Flocon disparaît, arrêté si le logiciel se ferme en erreur ou à la fermeture de Flocon.
Pas de module natif.

**Comment une fenêtre est reconnue** (`correspond`) :
- même processus que celui lancé ;
- ou un programme du même dossier d'installation (ex. `soffice.bin`, que `swriter.exe` lance avant de se fermer) —
  jamais tout `C:\Windows` ;
- ou une application du Store du même paquet (`…\WindowsApps\Microsoft.MinecraftUWP_…`) ;
- ou un nom de processus connu (`PROCESSUS` : CalculatorApp, Minecraft.Windows, msedge…) ;
- ou, pour `ApplicationFrameHost` (qui montre les fenêtres du Store), un titre connu (`TITRES` : « Calculatrice »…).

## 3. Le message d'attente (app.js, `vueOuverture`)

- Le compagnon en pose « attend » (le pingouin n'a que 6 poses de bureau : il prend « réfléchit », règle existante
  de bureau.js), un indicateur qui tourne, « Scratch s'ouvre… Ça peut prendre un moment, surtout la première fois.
  Ne clique pas plusieurs fois : ce message partira tout seul quand il sera là. »
- Il part **dès que la fenêtre apparaît** (évènement `logiciel-ouvert`), ou quand Flocon perd le premier plan
  (comme avant), ou avec « D'accord ».
- Au bout de 45 s sans fenêtre (évènement `logiciel-lent`) : « Il met plus longtemps que d'habitude. Regarde dans
  la barre en bas de l'écran : s'il y est, clique dessus. Sinon, demande à un adulte. » Le message reste alors
  jusqu'à « D'accord » (ou 2 minutes), et part quand même si la fenêtre finit par arriver.
- Hors Windows (ou si PowerShell échoue) : aucun évènement, le comportement d'avant reste (90 s, perte du premier plan).

## 4. API pour la barre de Flocon (à brancher dans fenetres.js / bureau.js)

Exposée par le preload (`window.flocon`, `F` dans l'interface). **Rien n'est encore affiché.**

### `await F.fenetresLogiciels()`
Rend la liste des fenêtres ouvertes des logiciels **lancés par Flocon pendant cette séance** :

```js
[{ ref: 'scratch', nom: 'Scratch', titre: 'Scratch 3.29.1', pid: 4242, processus: 'Scratch 3' },
 { ref: 'writer',  nom: 'LibreOffice Writer', titre: 'Mon exposé.docx - LibreOffice Writer', pid: 5120, processus: 'soffice.bin' }]
```

- `ref` : clé du catalogue (`CAT.LOGICIELS` ou `CAT.SITES` pour Incredibox) → pour l'icône (`F.iconeLogiciel(ref)`
  ou l'icône dessinée). `nom` : nom à montrer. `titre` : titre réel de la fenêtre (info-bulle). `pid` : à rendre à
  `premierPlanLogiciel`.
- Une entrée par processus (limite de `Get-Process` : un seul titre par processus ; LibreOffice avec deux documents
  ouverts n'en montre qu'un). Writer et Impress partagent `soffice.bin` : le lancement le plus récent donne le nom.
- Un relevé PowerShell (≈ 0,3 à 1 s), gardé 1,5 s : appeler **toutes les 3 à 5 s** au plus (ou quand Flocon reprend
  le premier plan), pas à chaque image. Liste vide hors Windows ou si rien n'a été lancé.

### `await F.premierPlanLogiciel(pid)`
Remet la fenêtre devant (et la restaure si elle est réduite). Rend `{ ok: true }` ou `{ ok: false, raison }` :
- `'invalide'` : pid non entier ;
- `'absente'` : ce pid n'est pas (ou plus) une fenêtre d'un logiciel lancé par Flocon — refusé, l'interface ne peut
  pas faire passer devant n'importe quel programme. → retirer l'entrée de la barre ;
- `'plein-ecran'` : Flocon est en plein écran, toujours devant (kiosque) : **ne proposer ce geste qu'en mode
  bureau** ;
- `'refuse'` / autre : Windows a refusé (règle du premier plan).

### Évènements
- `F.surLogicielOuvert((r) => …)` — `r = { ref, nom, titre, ms }` : la fenêtre vient d'apparaître (bon moment
  pour rafraîchir la barre).
- `F.surLogicielLent((r) => …)` — `r = { ref, nom, ms }` : toujours rien après 45 s.
- (déjà là) `F.surLogicielEchec`, `F.surAppliFermee`.

### Branchement proposé (pour l'agent de la barre)
Dans la barre du bas, après les fenêtres internes : une icône par entrée de `fenetresLogiciels()`, clic →
`premierPlanLogiciel(pid)` ; si `raison === 'absente'`, l'enlever. Rafraîchir sur `surLogicielOuvert`, quand
Flocon reprend le premier plan, et toutes les 5 s tant que la liste n'est pas vide.

## 5. Banc d'essai hors Windows

`FLOCON_LOGICIEL_FACTICE=<ms>` (jamais en usage normal) : sous Linux, les logiciels du catalogue « se lancent »
sans rien démarrer, leur fenêtre « apparaît » au bout de `<ms>`, `fenetresLogiciels` rend une entrée simulée par
lancement, `premierPlanLogiciel` répond `{ ok: true, simule: true }`. `FLOCON_LOGICIEL_FACTICE=lent` : annonce un
logiciel trop long.

## 6. Premières mesures sur une vraie machine Windows (serveur de test GitHub, 30/11/2026)

Testeur des logiciels (run 46380952992) — temps entre le lancement et l'apparition de la fenêtre, guettée comme Flocon :

| Logiciel | Fenêtre vue après |
|---|---|
| Scratch | 2,5 s (« Scratch 3.32.1 ») |
| Tux Paint | 11,7 s |
| MyPaint | 2,0 s (processus python3w, reconnu par le dossier) |
| Krita | 1,0 s |
| Audacity | 1,0 s |
| LibreOffice Writer | 0,5 s (soffice.bin, titre vide : l'écran de démarrage) |
| Internet (Edge) | 0,9 s |
| Minecraft (lanceur) | 0,5 s (« Minecraft Updater ») |
| Calculatrice | pas de fenêtre vue en 20 s (serveur sans Calculatrice de Windows 11 : à vérifier sur un vrai PC) |

Testeur Windows (run 46380952963, au vert) : menu Démarrer lu en 959 ms (175 entrées, accents corrects) ;
Calculatrice lancée 418 ms après le clic, dont ≈ 370 ms pour la création du processus par Windows (antivirus).
Sur un serveur rapide, les logiciels s'ouvrent vite : la lenteur ressentie sur le PC familial vient surtout du
PC lui-même (première ouverture, disque, antivirus) et, avant ce changement, des PowerShell du menu Démarrer.
Le journal du vrai PC dira la part de chacun.

## 7. Vérifié / à vérifier

Vérifié (Linux) : `tests/logiciels-ouverts.test.js` (menu, reconnaissance, relevé, scripts bornés, attente simulée
avec un faux PowerShell) ; tous les tests ; banc d'interface (message affiché, parti tout seul à l'arrivée de la
fenêtre simulée, message « lent », D'accord, API de la barre, refus en plein écran / pid inconnu / pid invalide).
Ajouté au Testeur Windows : le nouveau test, et l'affichage (pour information) des lignes du journal de l'étape
Calculatrice.

À vérifier sur un vrai Windows :
- dans la **session de l'enfant** (compte limité, verrous en place) : le relevé voit les fenêtres et note les temps
  (vérifié seulement sur le serveur de test, compte administrateur) ;
- la Calculatrice, le Magnétophone, la Caméra et Minecraft Bedrock (applications du Store, absentes du serveur) :
  reconnus par CalculatorApp / ApplicationFrameHost + titre ?
- `premierPlanLogiciel` : Add-Type autorisé dans la session de l'enfant, fenêtre réduite bien restaurée ;
- le coût du relevé toutes les 0,8 s sur un PC modeste pendant qu'un gros logiciel démarre ;
- la lecture du menu Démarrer en UTF-8 (accents : « Magnétophone »).
