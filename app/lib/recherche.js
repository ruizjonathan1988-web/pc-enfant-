// La recherche du menu Flocon : trouver ce qu'elle veut, même avec une très mauvaise orthographe.
// Module sans interface, chargé par Node (tests/recherche.test.js) et par l'interface (window.RECHERCHE).
//  1. normalisation : minuscules, sans accents, sans apostrophes ni tirets, lettres doublées réduites ;
//  2. phonétique française simplifiée, appliquée à la requête et aux noms (« kolorillage » = « coloriages ») ;
//  3. distance de Levenshtein tolérante (selon la longueur du mot), sur les mots du nom, de la description
//     et d'une liste de mots-clés par appli ;
//  4. un début de mot suffit (« col » trouve Coloriages) ;
//  5. jamais « rien » : sans correspondance, les quatre plus proches (« Tu cherchais peut-être : ») ;
//  6. ses créations (titres de ses dessins, BD, textes…) sont cherchées à part.
(function (racine, fabrique) {
  const m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.RECHERCHE = m;
})(this, function () {
  'use strict';

  // Mots-clés et synonymes par appli (clé de tuile « type:ref »). Ce sont les mots d'une enfant, pas d'un catalogue.
  const MOTS_CLES = {
    'interne:bd': ['bd', 'bédé', 'bande dessinée', 'manga', 'bulle', 'comics', 'planche'],
    'interne:animation': ['film', 'vidéo', 'cinéma', 'stop motion', 'animation', 'dessin animé', 'tourner'],
    'interne:coloriages': ['colorier', 'coloriage', 'mandala', 'peindre', 'pixel', 'perles', 'feutres'],
    'interne:cubes': ['lego', 'brique', 'cube', 'construire', 'construction', '3d', 'trois d', 'imprimante'],
    // Anciens noms gardés en mots-clés : « Mes mains » (Bricolage), « Au quadrillage », « Une idée ? », « Écrans malins »,
    // « Du papier à l'écran » (Animer mes dessins), « Mes jeux vidéo » (Créer un jeu).
    'interne:mains': ['bricolage', 'bricoler', 'ciseaux', 'défi', 'fabriquer', 'carton', 'mes mains', 'mains'],
    'interne:quadrillage': ['quadrillage', 'au quadrillage', 'modèle', 'recopier', 'carreaux', 'dessin'],
    // « Dessiner » regroupe Dessin (Tux Paint), Peinture (MyPaint) et Atelier de peinture (Krita), qui restent cherchables.
    'interne:dessiner': ['dessiner', 'dessin', 'peindre', 'pinceau', 'crayon', 'gribouiller'],
    'interne:idee': ['idée', 'une idée', 'quoi faire', 'ennui', 'ennuie', 'activité', 'inspiration'],
    'interne:ecrans': ['écrans malins', 'écran', 'écrans', 'piège', 'pièges', 'sécurité', 'danger', 'arnaque', 'publicité'],
    'projet:papier': ['du papier à l’écran', 'papier', 'animer', 'animer un dessin'],
    'projet:livre': ['mon livre', 'livret', 'illustrer', 'brochure', 'en faire un livre'],
    'site:arcade': ['mes jeux vidéo', 'jeu vidéo', 'jeux vidéo', 'makecode', 'arcade', 'coder', 'programmer'],
    // « Apprendre pas à pas » : Blockly Games (son ancien nom), dans la section « Coder » de « Je crée ».
    'site:blockly': ['blockly', 'blockly games', 'coder', 'code', 'programmer', 'programmation', 'blocs', 'labyrinthe'],
    'site:songmaker': ['musique', 'chanson', 'son', 'piano', 'note', 'notes', 'mélodie', 'composer'],
    'site:incredibox': ['beat', 'rythme', 'rap', 'chanter'],
    'interne:histoires': ['histoire', 'livre jeu', 'aventure', 'conte', 'choix'],
    'interne:cahier': ['écrire', 'texte', 'lettre', 'histoire', 'poème', 'rédaction'],
    'interne:journal': ['journal', 'secret', 'intime', 'cadenas', 'mon jour'],
    'interne:carnetLecture': ['livre', 'lecture', 'lire', 'roman'],
    // « écouter » : Mes livres audio plutôt que Ma radio (on y FABRIQUE une émission) ou Ma musique (rangée
    // derrière les applis où l'on crée, voir RECULS).
    'interne:livresAudio': ['écouter', 'histoire audio', 'livre audio', 'casque', 'audio'],
    'site:vikidia': ['chercher', 'encyclopédie', 'savoir', 'wikipédia', 'recherche'],
    'site:wikimini': ['encyclopédie', 'wiki'],
    'site:unjour': ['1 jour 1 actu', 'un jour une actu', 'actu', 'actualité', 'actualités', 'info', 'infos', 'journal des enfants'],
    'site:vinz': ['dessin animé', 'internet', 'écrans'],
    'site:calcul': ['maths', 'math', 'mathématiques', 'calcul', 'calculer', 'compter'],
    'interne:clavier': ['clavier', 'taper', 'dactylo', 'doigts', 'touches'],
    'interne:revisions': ['orthographe', 'réviser', 'révision', 'révisions', 'cartes', 'leçon', 'leçons', 'mémoriser', 'dictée', 'table', 'tables', 'multiplication'],
    'interne:fiches': ['orthographe', 'maths', 'français', 'sciences', 'exercice', 'quiz', 'conjugaison'],
    'interne:exposes': ['exposé', 'présentation', 'oral'],
    'interne:pourquoi': ['question', 'pourquoi', 'curieux'],
    'bureau:corbeille': ['poubelle', 'jeter', 'effacer', 'supprimer'],
    // « Mes dessins » : la tuile du catalogue (interne:galerie) et l'icône du bureau (bureau:dessins) sont la même chose.
    'bureau:dessins': ['dessin', 'image', 'galerie', 'mes créations'],
    'interne:galerie': ['dessin', 'image', 'créations', 'galerie', 'mes créations'],
    'bureau:perso': ['fond d’écran', 'couleur', 'autocollant', 'autocollants', 'sticker', 'stickers', 'compagnon', 'décorer', 'thème', 'changer'],
    'bureau:pensebete': ['post it', 'mémo', 'rappel'],
    'cat:jeux': ['jeu', 'jeux', 'jouer', 'jouet', 'game', 'games'],
    'logiciel:minecraft': ['minecraft', 'mine', 'blocs'],
    'logiciel:scratch': ['programmer', 'code', 'coder', 'inventer un jeu', 'chat'],
    'logiciel:tuxpaint': ['dessin', 'dessiner', 'peinture', 'tux', 'tuxpaint', 'tux paint'],
    'logiciel:writer': ['word', 'traitement de texte', 'libreoffice', 'mise en page'],
    'logiciel:calculatrice': ['calcul', 'calculette', 'compter'],
    'logiciel:camera': ['photo', 'selfie', 'caméra'],
    'logiciel:magneto': ['enregistrer', 'micro', 'voix'],
    'interne:agenda': ['calendrier', 'date', 'anniversaire', 'rendez-vous'],
    'interne:minuteur': ['chrono', 'chronomètre', 'sablier', 'temps'],
    'interne:permis': ['permis', 'niveau', 'autonomie'],
    'interne:photos': ['photo', 'foto', 'appareil photo', 'image'],
    // Rubrique « Je regarde et j'écoute » : Mes photos, Ma musique, Mes films.
    'interne:musique': ['musique', 'chanson', 'écouter'],
    'interne:films': ['film', 'regarder', 'regardé'],
    'interne:ecole': ['souris', 'apprendre l’ordinateur', 'clic'],
    // « imprimer » : on imprime ses fichiers depuis ses dossiers (pas l'imprimante 3D de l'Atelier 3D).
    'interne:dossiers': ['dossier', 'fichier', 'ranger', 'imprimer', 'impression', 'clé usb', 'usb', 'clé'],
    'site:dicoado': ['dictionnaire', 'dico', 'mot', 'définition', 'orthographe'],
    'site:terre': ['terre', 'carte', 'pays', 'globe'],
    'site:etoiles': ['ciel', 'planète', 'espace', 'astronomie']
  };
  // Les anciens noms des applis (renommées dans la 1.8) : tapé en entier, même mal écrit, un ancien nom remet
  // l'appli en tête (« mes mains » → Bricolage, alors que « mains » ressemble aussi à « Minuteur »).
  const ANCIENS_NOMS = {
    'interne:mains': ['Mes mains'], 'interne:quadrillage': ['Au quadrillage'], 'interne:idee': ['Une idée', 'Je m’ennuie'],
    'interne:ecrans': ['Écrans malins'], 'projet:papier': ['Du papier à l’écran'], 'site:arcade': ['Mes jeux vidéo'],
    'interne:dessiner': ['Dessin et peinture'], 'site:blockly': ['Blockly Games']
  };
  // Les applis où l'on regarde ou écoute passent derrière celles où l'on crée, à égalité de mot
  // (« musique » : Mélodies avant Ma musique ; « film » : Mon film avant Mes films), et MakeCode Arcade, qui vient
  // après Scratch, passe derrière Mon film pour « vidéo ».
  // « Animer mes dessins » passe derrière Mon film pour « dessin animé », et Bricolage derrière l'Atelier 3D pour « brik ».
  const RECULS = { 'interne:musique': 0.2, 'interne:films': 0.2, 'site:arcade': 0.2, 'projet:papier': 0.35, 'interne:mains': 0.16 };
  // Écart ajouté selon l'endroit où le mot est trouvé : le nom passe devant un mot-clé, qui passe devant la description.
  const PENALITE = { nom: 0, cle: 0.15, sous: 0.3 };
  // Petits mots qu'on ignore dans la requête (« ma bd », « le journal »).
  const VIDES = new Set(['ma', 'mon', 'mes', 'me', 'm', 'le', 'la', 'les', 'l', 'de', 'des', 'du', 'd', 'un', 'une', 'je', 'j', 'veux', 'a', 'au', 'et', 'pour']);
  // La forme « sonore » d'une phrase sans ses petits mots (pour comparer une requête à un ancien nom).
  const sonPhrase = (t) => { const m = mots(t).filter(([w]) => !VIDES.has(w)); return (m.length ? m : mots(t)).map(([, p]) => p).join(' '); };
  let ANCIENS_SONS = null; // préparé à la première recherche
  function anciensPour(requete) {
    if (!ANCIENS_SONS) { ANCIENS_SONS = new Map(); Object.keys(ANCIENS_NOMS).forEach((k) => ANCIENS_NOMS[k].forEach((n) => { const s = sonPhrase(n); if (!ANCIENS_SONS.has(s)) ANCIENS_SONS.set(s, []); ANCIENS_SONS.get(s).push(k); })); }
    return ANCIENS_SONS.get(sonPhrase(requete)) || [];
  }
  // Au-delà de cet écart (par mot tapé) derrière le premier, un résultat n'est plus « proche » : on ne le montre pas.
  const PROCHE = 0.6;
  const MAX_RESULTATS = 12;

  // 1. Normalisation : minuscules, sans accents, apostrophes et tirets en espaces, lettres doublées réduites.
  //    « 3 d », « trois d », « troi d » deviennent « 3d » (sinon le « d » isolé serait un petit mot ignoré).
  function brut(t) {
    return String(t == null ? '' : t).toLowerCase().replace(/ç/g, 's').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/(^| )(3|trois|troi|troa|trwa) ?d( |$)/g, '$13d$3');
  }
  const reduire = (w) => w.replace(/([a-z])\1+/g, '$1');
  function normaliser(t) { return reduire(brut(t)); }
  // [forme normalisée, forme phonétique] de chaque mot (la phonétique part du mot non réduit : « ill » compte).
  const mots = (t) => brut(t).split(' ').filter(Boolean).map((w) => [reduire(w), phonetique(w)]);

  // 2. Phonétique française simplifiée d'un mot déjà normalisé.
  function phonetique(w) {
    if (!/[a-z]/.test(w)) return w;
    let s = w;
    s = s.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 's');
    s = s.replace(/sc(?=[eiy])/g, 's').replace(/tion/g, 'sion');
    s = s.replace(/qu/g, 'k').replace(/ck/g, 'k').replace(/ch/g, '§').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k');
    s = s.replace(/gn/g, 'ni').replace(/gu(?=[eiy])/g, 'g').replace(/g(?=[eiy])/g, 'j');
    s = s.replace(/h/g, '').replace(/§/g, 'ch');
    s = s.replace(/ill/g, 'i').replace(/y/g, 'i');
    s = s.replace(/eau/g, 'o').replace(/au/g, 'o').replace(/ou/g, 'u');
    s = s.replace(/(ain|ein|aim|eim)(?![aeiou])/g, 'in').replace(/(un|um|im)(?![aeiou])/g, 'in');
    s = s.replace(/(an|en|am|em)(?![aeiou])/g, 'an');
    s = s.replace(/(ai|ei)/g, 'e').replace(/(er|ez|et)$/g, 'e');
    // Finales muettes, une seule passe : une consonne s, x, t ou d, puis un e (« journales » → « jurnal »).
    // Jamais sous trois lettres : « bede » reste « bed », « jouer » reste « jue ».
    const ote = (x, re) => { const y = x.replace(re, ''); return y.length >= 3 ? y : x; };
    s = ote(ote(s, /[sxtd]$/), /e$/);
    const r = reduire(s);
    return r.length >= 3 || r.length >= w.length ? r : reduire(w);
  }

  function distance(a, b) {
    if (a === b) return 0;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // 3. Tolérance proportionnelle à la longueur du mot tapé.
  const tolerance = (n) => n <= 2 ? 0 : n <= 4 ? 1 : n <= 7 ? 2 : 3;

  // Écart entre un mot tapé (q, sa phonétique qp) et un mot d'une appli (w, wp). 0 = parfait.
  function ecartMot(q, qp, w, wp) {
    // 4. un début de mot suffit (un mot entier passe un tout petit peu devant : « photo » → Mes photos avant Photomaton)
    const reste = (a, b) => Math.min(0.04, 0.005 * (a.length - b.length));
    if (w === q) return 0;
    if (q.length >= 2 && w.startsWith(q)) return reste(w, q);
    if (wp === qp) return 0.05; // même son : presque parfait
    if (qp.length >= 3 && wp.startsWith(qp)) return 0.05 + reste(wp, qp);
    let best = Math.min(distance(q, w), distance(qp, wp));
    // début de mot tapé avec des fautes (« kolor » pour « coloriages »)
    if (q.length >= 3) for (const lg of [qp.length - 1, qp.length, qp.length + 1]) if (lg >= 3 && lg < wp.length) best = Math.min(best, distance(qp, wp.slice(0, lg)) + 0.5);
    return best;
  }

  // Les mots d'une entrée, préparés une fois et rangés par endroit : nom, mots-clés, description.
  const preparer = mots;
  function motsEntree(e) {
    if (!e._mots) {
      const cles = (MOTS_CLES[e.cle] || []).concat(e.mots || []);
      // Les mots-clés en plusieurs mots comptent aussi collés (« post it » → « postit », « tux paint » → « tuxpaint »).
      const colles = cles.filter((c) => /\s/.test(c)).map((c) => brut(c).replace(/ /g, ''));
      e._mots = { nom: preparer(e.nom), cle: preparer(cles.concat(colles).join(' ')), sous: preparer(e.sous || '') };
    }
    return e._mots;
  }
  // Score d'une entrée pour la requête (somme des écarts de chaque mot tapé, avec la pénalité de l'endroit),
  // et si chaque mot est dans sa tolérance (l'écart brut, sans pénalité).
  function noter(motsQ, groupes, recul) {
    let total = recul || 0; let ok = true;
    for (const [q, qp] of motsQ) {
      let brutMin = 99, note = 99;
      for (const g of Object.keys(groupes)) {
        for (const [w, wp] of groupes[g]) {
          const x = ecartMot(q, qp, w, wp);
          if (x < brutMin) brutMin = x;
          if (x + (PENALITE[g] || 0) < note) note = x + (PENALITE[g] || 0);
        }
      }
      if (brutMin > tolerance(Math.max(q.length, qp.length)) + 0.09) ok = false; // un début de mot passe toujours
      total += note;
    }
    return { total, ok };
  }

  // entrees : [{ cle, nom, sous, mots?, prio? }] ; creations : [{ titre, ... }].
  // Rend { trouve, exact, titre, apps, creations }.
  function chercher(requete, entrees, creations) {
    let motsQ = mots(requete).filter(([w]) => !VIDES.has(w));
    if (!motsQ.length) motsQ = mots(requete);
    if (!motsQ.length) return { trouve: false, exact: false, titre: '', apps: [], creations: [] };
    // prio (négatif = devant) départage deux résultats presque à égalité (« desin » : Mes dessins avant Dessin).
    // Un ancien nom, ou le nom actuel en deux mots ou plus (« animer mes dessins »), tapé en entier : l'appli passe en tête.
    const son = sonPhrase(requete);
    const anciens = anciensPour(requete).concat(son.includes(' ') ? (entrees || []).filter((e) => (e._son || (e._son = sonPhrase(e.nom))) === son).map((e) => e.cle) : []);
    const notes = (entrees || []).map((e, i) => { const n = noter(motsQ, motsEntree(e), RECULS[e.cle]); return { e, i, total: n.total + 0.01 * (e.prio || 0) - (anciens.includes(e.cle) ? 1 : 0), ok: n.ok || anciens.includes(e.cle) }; })
      .sort((a, b) => a.total - b.total || a.i - b.i);
    const bons = notes.filter((x) => x.ok);
    const crea = (creations || []).map((c, i) => { if (!c._mots) c._mots = { nom: preparer(c.titre) }; const n = noter(motsQ, c._mots, 0); return { c, i, total: n.total, ok: n.ok }; })
      .filter((x) => x.ok).sort((a, b) => a.total - b.total || a.i - b.i).slice(0, 4).map((x) => x.c);
    if (bons.length) {
      // Seulement ceux qui sont vraiment proches du premier (une requête courte ne remonte pas tout le menu).
      const seuil = bons[0].total + PROCHE * motsQ.length;
      const proches = bons.filter((x) => x.total <= seuil).slice(0, MAX_RESULTATS);
      const exact = bons[0].total < 0.045; // un mot juste, ou le début d'un mot
      return { trouve: true, exact, titre: exact ? 'Résultats' : 'Tu cherchais peut-être :', apps: proches.map((x) => x.e), creations: crea };
    }
    // 5. Jamais « rien » : les quatre plus proches.
    return { trouve: false, exact: false, titre: 'Tu cherchais peut-être :', apps: notes.slice(0, 4).map((x) => x.e), creations: crea };
  }

  return { chercher, normaliser, phonetique, distance, MOTS_CLES, ANCIENS_NOMS };
});
