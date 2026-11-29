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
    'interne:cubes': ['lego', 'brique', 'cube', 'construire', 'construction', '3d', 'imprimante'],
    'interne:mains': ['bricolage', 'bricoler', 'ciseaux', 'défi', 'fabriquer', 'carton'],
    'interne:quadrillage': ['quadrillage', 'modèle', 'recopier', 'carreaux', 'dessin'],
    'site:songmaker': ['musique', 'chanson', 'son', 'piano', 'note', 'mélodie', 'composer'],
    'site:incredibox': ['beat', 'rythme', 'rap', 'chanter'],
    'interne:histoires': ['histoire', 'livre jeu', 'aventure', 'conte', 'choix'],
    'interne:cahier': ['écrire', 'texte', 'lettre', 'poème', 'rédaction'],
    'interne:journal': ['journal', 'secret', 'intime', 'cadenas', 'mon jour'],
    'interne:carnetLecture': ['livre', 'lecture', 'lire', 'roman'],
    'interne:livresAudio': ['écouter', 'histoire audio', 'casque'],
    'site:vikidia': ['chercher', 'encyclopédie', 'savoir', 'wikipédia', 'recherche', 'exposé'],
    'site:wikimini': ['encyclopédie', 'wiki'],
    'interne:clavier': ['clavier', 'taper', 'dactylo', 'doigts', 'touches'],
    'interne:revisions': ['réviser', 'cartes', 'leçon', 'mémoriser', 'dictée', 'tables'],
    'interne:fiches': ['maths', 'français', 'sciences', 'exercice', 'quiz', 'conjugaison'],
    'interne:exposes': ['exposé', 'présentation', 'oral'],
    'interne:pourquoi': ['question', 'pourquoi', 'curieux'],
    'bureau:corbeille': ['poubelle', 'jeter', 'effacer', 'supprimer'],
    'bureau:dessins': ['dessin', 'image', 'photo', 'galerie', 'mes créations'],
    'interne:galerie': ['dessin', 'image', 'créations', 'galerie'],
    'bureau:perso': ['fond d’écran', 'couleur', 'autocollant', 'compagnon', 'décorer', 'thème', 'changer'],
    'bureau:pensebete': ['note', 'post it', 'mémo', 'rappel'],
    'logiciel:minecraft': ['minecraft', 'mine', 'jeu', 'blocs'],
    'logiciel:scratch': ['programmer', 'code', 'coder', 'inventer un jeu', 'chat'],
    'logiciel:tuxpaint': ['dessiner', 'peinture', 'tux'],
    'logiciel:calculatrice': ['calcul', 'calculette', 'compter'],
    'logiciel:camera': ['photo', 'selfie', 'caméra'],
    'logiciel:magneto': ['enregistrer', 'micro', 'voix'],
    'interne:agenda': ['calendrier', 'date', 'anniversaire', 'rendez-vous'],
    'interne:minuteur': ['chrono', 'chronomètre', 'sablier', 'temps'],
    'interne:permis': ['permis', 'niveau', 'autonomie'],
    'interne:photos': ['photo', 'appareil photo', 'image'],
    'interne:musique': ['musique', 'chanson', 'écouter'],
    'interne:films': ['film', 'dessin animé', 'regarder'],
    'interne:ecole': ['souris', 'apprendre l’ordinateur', 'clic'],
    'interne:dossiers': ['dossier', 'fichier', 'ranger'],
    'site:dicoado': ['dictionnaire', 'dico', 'mot', 'définition'],
    'site:terre': ['terre', 'carte', 'pays', 'globe'],
    'site:etoiles': ['ciel', 'planète', 'espace', 'astronomie']
  };
  // Petits mots qu'on ignore dans la requête (« ma bd », « le journal »).
  const VIDES = new Set(['ma', 'mon', 'mes', 'le', 'la', 'les', 'l', 'de', 'des', 'du', 'd', 'un', 'une', 'je', 'j', 'veux', 'a', 'au', 'et', 'pour']);

  // 1. Normalisation : minuscules, sans accents, apostrophes et tirets en espaces, lettres doublées réduites.
  function brut(t) {
    return String(t == null ? '' : t).toLowerCase().replace(/ç/g, 's').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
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
    s = s.replace(/sc(?=[eiy])/g, 's');
    s = s.replace(/qu/g, 'k').replace(/ck/g, 'k').replace(/ch/g, '§').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k');
    s = s.replace(/gn/g, 'ni').replace(/gu(?=[eiy])/g, 'g').replace(/g(?=[eiy])/g, 'j');
    s = s.replace(/h/g, '').replace(/§/g, 'ch');
    s = s.replace(/ill/g, 'i').replace(/y/g, 'i');
    s = s.replace(/eau/g, 'o').replace(/au/g, 'o').replace(/ou/g, 'u');
    s = s.replace(/(ain|ein|aim|eim)(?![aeiou])/g, 'in').replace(/(un|um|im)(?![aeiou])/g, 'in');
    s = s.replace(/(an|en|am|em)(?![aeiou])/g, 'an');
    s = s.replace(/(ai|ei)/g, 'e').replace(/(er|ez|et)$/g, 'e');
    // finales muettes : s, x, t, d, e (plusieurs fois : « journales » → « jurnal »)
    for (let k = 0; k < 3 && s.length > 2; k++) s = s.replace(/[sxtd]$/, '').replace(/e$/, '');
    return reduire(s) || reduire(w);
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
    if (w === q || (q.length >= 2 && w.startsWith(q))) return 0; // 4. un début de mot suffit
    if (wp === qp || (qp.length >= 2 && wp.startsWith(qp))) return 0.05; // même son : presque parfait
    let best = Math.min(distance(q, w), distance(qp, wp));
    // début de mot tapé avec des fautes (« kolor » pour « coloriages »)
    if (q.length >= 3) for (const lg of [qp.length - 1, qp.length, qp.length + 1]) if (lg >= 3 && lg < wp.length) best = Math.min(best, distance(qp, wp.slice(0, lg)) + 0.5);
    return best;
  }

  // Les mots d'une entrée (nom, description, mots-clés), préparés une fois.
  const preparer = mots;
  function motsEntree(e) {
    if (!e._mots) {
      const cles = (MOTS_CLES[e.cle] || []).concat(e.mots || []);
      // Les mots-clés en plusieurs mots comptent aussi collés (« bande dessinée » → « bandedessinee » n'aide pas,
      // mais « post it » → « postit » oui).
      const colles = cles.filter((c) => /\s/.test(c)).map((c) => brut(c).replace(/ /g, ''));
      e._mots = preparer([e.nom, e.sous || ''].concat(cles, colles).join(' '));
      e._nom = preparer(e.nom);
    }
    return e._mots;
  }
  // Score d'une entrée pour la requête (somme des écarts de chaque mot tapé), et si chaque mot est dans sa tolérance.
  function noter(motsQ, liste, nom) {
    let total = 0; let ok = true;
    for (const [q, qp] of motsQ) {
      let best = 99;
      for (const [w, wp] of liste) best = Math.min(best, ecartMot(q, qp, w, wp));
      // un mot du nom lui-même passe un tout petit peu devant un mot-clé
      if (nom && best >= 0.5 && nom.some(([w, wp]) => ecartMot(q, qp, w, wp) === best)) best -= 0.1;
      if (best > tolerance(Math.max(q.length, qp.length))) ok = false;
      total += best;
    }
    return { total, ok };
  }

  // entrees : [{ cle, nom, sous, mots?, prio? }] ; creations : [{ titre, ... }].
  // Rend { trouve, exact, titre, apps, creations }.
  function chercher(requete, entrees, creations) {
    let motsQ = mots(requete).filter(([w]) => !VIDES.has(w));
    if (!motsQ.length) motsQ = mots(requete);
    if (!motsQ.length) return { trouve: false, exact: false, titre: '', apps: [], creations: [] };
    const notes = (entrees || []).map((e, i) => { const n = noter(motsQ, motsEntree(e), e._nom); return { e, i, total: n.total, ok: n.ok }; })
      .sort((a, b) => a.total - b.total || (a.e.prio || 0) - (b.e.prio || 0) || a.i - b.i);
    const bons = notes.filter((x) => x.ok);
    const crea = (creations || []).map((c, i) => { const n = noter(motsQ, preparer(c.titre), null); return { c, i, total: n.total, ok: n.ok }; })
      .filter((x) => x.ok).sort((a, b) => a.total - b.total || a.i - b.i).slice(0, 4).map((x) => x.c);
    if (bons.length) {
      const exact = bons[0].total < 0.01;
      return { trouve: true, exact, titre: exact ? 'Résultats' : 'Tu cherchais peut-être :', apps: bons.map((x) => x.e), creations: crea };
    }
    // 5. Jamais « rien » : les quatre plus proches.
    return { trouve: false, exact: false, titre: 'Tu cherchais peut-être :', apps: notes.slice(0, 4).map((x) => x.e), creations: crea };
  }

  return { chercher, normaliser, phonetique, distance, MOTS_CLES };
});
