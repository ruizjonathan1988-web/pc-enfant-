# Notes agent « Mes exposés » (branche agent-exposes)

Fait :
- Outil extrait dans app/ui/exposes.js (chargé dans index.html après barre-outil.js) ; retiré de app.js
  (outilExpose et dossierExposes restent dans app.js : servis aussi par les projets).
- 6 étapes numérotées avec consignes 1-2-3 : sujet + date + 3 questions ; chercher (Vikidia avec le sujet,
  Wikimini, 1jour1actu) + sources ; notes (rappel des questions) ; plan structuré (intro, 2-3 parties, conclusion) ;
  images (Mes créations / Mes photos / photographier un dessin) + légende + affiche ou fiches + impression ;
  oral (mots-clés par partie, fiches à découper imprimées, minuteur, Audacity).
- Barre commune barreOutil : titre, Imprimer, état d'enregistrement, Je bloque (pistes par étape).
- Impression par F.fairePdf(..., { imprimer: true }).
- Données compatibles : etapes[0..5].notes/fait ; le plan est recopié en texte dans etapes[3].notes (document Word).

- Document Word : la date (choisie au calendrier) est écrite en toutes lettres (lib/docx.js).
- « Mon document Word » reste visible à chaque étape (le Testeur Windows le clique dès l'étape 2).

Vérifié (Linux, banc Electron + Xvfb) : tests unitaires ; parcours complet (création, 6 étapes, plan, image,
affiche, fiches, fiches de l'oral, document Word) ; scénario exposé de tests/windows/interface.js rejoué ; PDF regardés.

Reste à faire / à vérifier :
- Testeur Windows (interface.js) sur vrai Windows : non lancé ici.
- Impression réelle (fenêtre d'impression Windows) et caméra réelle : non testées (caméra factice dans le banc).
- Champ date : affiché selon la langue du système (jj/mm/aaaa attendu sur Windows français), vu en anglais dans le banc.
- Envoi (push) de la branche refusé par le système de permissions : à faire par Jon ou le coordinateur.
