'use strict';
/* Le bureau de Flocon : un vrai bureau à la Windows 11, à la taille d'une enfant de 8 à 12 ans.
   Fond d'écran, icônes sur une grille, barre des tâches centrée, menu Flocon, compagnon, pense-bêtes.
   Les outils ne changent pas : chaque icône ou entrée du menu ouvre l'outil existant (S.vue, logiciels, sites),
   dans une vraie fenêtre (fenetres.js) ; « Mes dessins » et la corbeille ouvrent l'explorateur (explorateur.js).
   Ses choix (compagnon, fond, couleur, autocollants, taille et place des icônes, pense-bêtes) sont gardés
   dans son profil, sous S.profil.bureau, enregistré comme le reste par F.profil. */
/* global S, D, F, A, SAISIES, $, esc, ic, render, niveau, prenom, resteMinutes, jetonsRestants, ouvrirVue, lancer, tuilesRubrique,
   sauverProfil, dire, toast, tuilesConnues, cleBadge, ENVIES, fermerSite, COMPAGNONS, aujourdhuiHtml, chargerAujourdhui,
   paletteHtml, vueMascotte, fenetresHtml, fenEtat, fenDeCle, fenMontrer, fenReduire, fenFermer, fenActive, fenTrouver, fairePlace, cleFen,
   infoCle, reouvrir, ouvrirExplorateur, fenExplo, toutReduire, apresRenduFenetres, signalerBureau, annonceHtml, tuilesRegroupees, entete, cleBadge */

const IMG_BUREAU = 'img/bureau/';
const HAUT_BARRE = 76; // hauteur de la barre des tâches (le fond d'écran s'arrête au-dessus)

// ---------- icônes dessinées ----------
// Clé de tuile (type:ref) → icône dessinée (img/bureau/icones). Les autres tuiles gardent leur icône actuelle.
const ICONES_DESSINEES = {
  'interne:dessiner': 'dessiner', 'site:incredibox': 'beats', 'interne:bd': 'bd', 'interne:animation': 'film', 'interne:coloriages': 'colo', 'interne:cubes': 'cubes', 'interne:mains': 'mains',
  'interne:quadrillage': 'quadri', 'site:songmaker': 'melo', 'interne:histoires': 'histoire', 'interne:cahier': 'cahier',
  'interne:journal': 'journal', 'interne:carnetLecture': 'lecture', 'site:vikidia': 'vikidia', 'interne:clavier': 'clavier',
  'interne:revisions': 'revise', 'interne:agenda': 'historique', 'bureau:corbeille': 'corbeille', 'interne:permis': 'permis',
  'interne:courrier': 'courrier', 'bureau:perso': 'perso', 'bureau:pensebete': 'pensebete', 'bureau:dessins': 'dossier', 'interne:dossiers': 'dossier', 'interne:galerie': 'dossier',
  // les 33 icônes harmonisées (192 px, même trait, même lumière)
  'interne:idee': 'idee', 'logiciel:camera': 'camera', 'logiciel:magneto': 'magneto', 'projet:radio': 'radio', 'projet:livre': 'livre',
  'projet:papier': 'papier', 'interne:livresAudio': 'livresAudio', 'site:wikimini': 'wikimini', 'site:unjour': 'unjour', 'site:terre': 'terre',
  'site:etoiles': 'etoiles', 'site:vinz': 'vinz', 'interne:exposes': 'exposes', 'interne:pourquoi': 'pourquoi', 'interne:fiches': 'fiches',
  'projet:ia': 'ia', 'site:fondamentaux': 'fondamentaux', 'site:calcul': 'calcul', 'interne:photos': 'photos', 'interne:musique': 'musique',
  'interne:films': 'films', 'interne:ecrans': 'ecrans', 'logiciel:calculatrice': 'calculatrice', 'interne:minuteur': 'minuteur',
  'site:dicoado': 'dicoado', 'interne:semaine': 'semaine', 'interne:ecole': 'ecole', 'logiciel:explorateur': 'explorateur', 'site:lama': 'lama',
  'site:lumni': 'lumni', 'site:khan': 'khan', 'site:arcade': 'arcade', 'site:blockly': 'blockly'
};
// Les vrais logiciels installés n'ont pas d'icône dessinée : on montre la leur, lue dans l'exécutable (main.js,
// canal « iconeLogiciel »). En attendant (ou si l'exe manque, ou hors Windows), l'icône actuelle.
const ICONES_LOGICIELS = {};
const LOGICIELS_A_ICONE = ['scratch', 'tuxpaint', 'mypaint', 'krita', 'audacity', 'writer', 'gcompris', 'edge', 'incredibox'];
function chargerIconesLogiciels() {
  if (chargerIconesLogiciels.fait || !F.iconeLogiciel) return; chargerIconesLogiciels.fait = true;
  Promise.all(LOGICIELS_A_ICONE.map(async (ref) => { try { const u = await F.iconeLogiciel(ref); if (typeof u === 'string' && u.startsWith('data:image/')) ICONES_LOGICIELS[ref] = u; } catch (e) { /* l'icône actuelle reste */ } }))
    .then(() => { if (Object.keys(ICONES_LOGICIELS).length && S.ecran === 'bureau') { const c = document.getElementById('taches-centre'); if (c) c.innerHTML = tachesCentreHtml(); if (S.menu) menuListe(); } });
}
const imgIcone = (nom, t) => `<img class="icd" src="${IMG_BUREAU}icones/${nom}.webp" width="${t}" height="${t}" alt="" draggable="false">`;
function iconeTuile(t, taille) {
  const d = ICONES_DESSINEES[t.type + ':' + t.ref];
  if (d) return imgIcone(d, taille);
  const vraie = (t.type === 'logiciel' || t.type === 'site') && ICONES_LOGICIELS[t.ref];
  if (vraie) return `<img class="icd ic-logiciel" src="${esc(vraie)}" width="${taille}" height="${taille}" alt="" draggable="false">`;
  return `<span class="ic-carre" style="width:${taille}px;height:${taille}px;background:${t.couleur || 'var(--accent)'}">${ic(t.icone || '', '#fff', Math.round(taille * 0.5))}</span>`;
}
const FLOCON_SVG = (t) => `<svg viewBox="0 0 96 96" width="${t}" height="${t}" aria-hidden="true"><g stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"><path d="M48 14v68M18 31l60 34M18 65l60-34"/><path d="M48 14l-8 8M48 14l8 8M48 82l-8-8M48 82l8-8M18 31l11 3M18 31l3 11M78 65l-11-3M78 65l-3-11M18 65l3-11M18 65l11-3M78 31l-3 11M78 31l-11 3"/></g></svg>`;
// Petits pictogrammes au trait (menus, boutons).
const TR = {
  ouvrir: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1M3 7v10a2 2 0 0 0 2 2h12l4-8H7l-4 8', deplacer: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  epingle: 'M9 4h6l-1 6 4 3H6l4-3zM12 13v8', perso: 'M4 20c3 0 5-1 5-4a3 3 0 0 1 3-3l7-8a2 2 0 0 0-3-3l-8 7a3 3 0 0 1-3 3', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 13h4',
  ranger: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', poubelle: 'M4 7h16M10 3h4M6 7l1 13h10l1-13M10 11v6M14 11v6', permis: 'M3 6h18v12H3zM7 10h4M7 14h6M15 10h2',
  tourner: 'M20 12a8 8 0 1 1-3-6.3M20 4v5h-5', eteindre: 'M12 3v8M7 6a8 8 0 1 0 10 0', reprendre: 'M5 12a7 7 0 1 0 2-5M5 4v4h4', loupe: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21'
};
const L = (n, t) => `<svg class="li" viewBox="0 0 24 24" width="${t || 20}" height="${t || 20}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TR[n]}"/></svg>`;

// ---------- le compagnon du bureau ----------
// Quatorze compagnons dessinés, huit poses chacun (le pingouin en a six), et un portrait rond chacun (img/bureau/portraits).
const COMPAGNONS_BUREAU = {
  panda: 'Panda roux', renard: 'Renard blanc', phoque: 'Phoque', pingouin: 'Pingouin',
  corbeau: 'Corbeau', axolotl: 'Axolotl', chouette: 'Chouette', capybara: 'Capybara', renardroux: 'Renard roux',
  loutre: 'Loutre', raton: 'Raton laveur', lynx: 'Lynx', dragon: 'Dragon', cameleon: 'Caméléon'
};
const POSES_BUREAU = { salut: 1, portrait: 1, lit: 2, lire: 2, reflechit: 3, reflechir: 3, bravo: 4, baille: 5, montre: 6, attend: 7, aurevoir: 8 };
// Le compagnon choisi pendant l'atelier devient celui du bureau (avec son nom).
const DEPUIS_ATELIER = {
  pandaroux: 'panda', renardpolaire: 'renard', phoque: 'phoque', pingouin: 'pingouin', corbeau: 'corbeau', axolotl: 'axolotl',
  hibou: 'chouette', capybara: 'capybara', renard: 'renardroux', loutre: 'loutre', raton: 'raton', lynx: 'lynx', dragon: 'dragon', cameleon: 'cameleon'
};

function prefs() {
  const p = S.profil;
  if (!p.bureau || typeof p.bureau !== 'object') p.bureau = {};
  const b = p.bureau;
  if (!b.icones || typeof b.icones !== 'object') b.icones = {};
  if (!Array.isArray(b.autos)) b.autos = [];
  if (!Array.isArray(b.postits)) b.postits = [];
  if (!b.noms || typeof b.noms !== 'object') b.noms = {};
  return b;
}
// Sa propre clé dans la minuterie de l'app (sauverPlusTard) : elle n'écrase pas celle des outils, et
// sauverToutDeSuite (changement de fenêtre, « J'ai fini ») l'enregistre tout de suite.
function sauverBureau(tout) {
  const x = enAttente.get('bureau'); if (x) { clearTimeout(x.t); enAttente.delete('bureau'); }
  if (tout) return sauverProfil();
  sauverPlusTard(() => sauverProfil(), 'bureau'); return null;
}

// { neuf: true, id: 'panda' } (dessiné pour le bureau) ou { neuf: false, id: 'loutre' } (compagnon de l'atelier, gardé tel quel).
function compagnonBureau() {
  const b = (S.profil && S.profil.bureau) || {};
  if (b.compagnon && COMPAGNONS_BUREAU[b.compagnon]) return { neuf: true, id: b.compagnon };
  const atelier = S.profil && S.profil.compagnon && S.profil.compagnon.id;
  if (DEPUIS_ATELIER[atelier]) return { neuf: true, id: DEPUIS_ATELIER[atelier], atelier: true };
  return { neuf: false, id: atelier || 'pingouin' };
}
function imgCompagnonBureau(pose, id) {
  const c = id ? { neuf: true, id } : compagnonBureau();
  if (!c.neuf) return null;
  let n = POSES_BUREAU[pose] || 1;
  if (c.id === 'pingouin' && n > 6) n = n === 8 ? 1 : 3;
  return `${IMG_BUREAU}compagnons/${c.id}-${n}.webp`;
}
function nomCompagnonBureau() {
  const c = compagnonBureau(); const b = (S.profil && S.profil.bureau) || {};
  if (b.noms && b.noms[c.id]) return b.noms[c.id];
  if (!c.neuf || c.atelier) return (S.profil && S.profil.compagnon && S.profil.compagnon.nom) || COMPAGNONS_BUREAU[c.id] || 'Flocon';
  return COMPAGNONS_BUREAU[c.id];
}
// Son portrait (menu, accueil) : celui qu'elle a choisi dans Personnaliser, sinon son portrait dessiné,
// sinon le portrait de son compagnon. Garder un nouveau dessin le remet en premier (garderPortrait).
const imgPortrait = (id) => `${IMG_BUREAU}portraits/${id}.webp`;
function portraitChoisi() {
  const b = (S.profil && S.profil.bureau) || {};
  if (b.portrait === 'dessin' && S.profil.avatar) return 'dessin';
  if (b.portrait && COMPAGNONS_BUREAU[b.portrait]) return b.portrait;
  if (S.profil && S.profil.avatar) return 'dessin';
  const c = compagnonBureau(); return c.neuf ? c.id : null;
}
function portraitSrc() { const p = portraitChoisi(); return p === 'dessin' ? S.profil.avatar : p ? imgPortrait(p) : null; }

// ---------- fonds d'écran et couleurs ----------
// Les paysages dessinés, rangés par compagnon et par saison : id → [compagnon, saison]. L'image en grand
// (img/bureau/fonds/<id>.jpg) n'est chargée que pour le fond choisi ; Personnaliser ne montre que les
// miniatures (fonds/mini/<id>.jpg, 320 px). FOND_DEFAUT est celui d'un profil qui n'en a pas encore choisi.
const SAISONS = { printemps: 'printemps', ete: 'été', automne: 'automne', hiver: 'hiver' };
const FONDS_BUREAU = {
  panda: ['panda', 'automne'], pandabureau: ['panda', 'automne'], 'panda-hiver': ['panda', 'hiver'],
  'renard-printemps': ['renard', 'printemps'], 'renard-ete': ['renard', 'ete'], 'renard-automne': ['renard', 'automne'], renard: ['renard', 'hiver'],
  phoque: ['phoque', 'hiver'],
  'pingouin-printemps': ['pingouin', 'printemps'], 'pingouin-ete': ['pingouin', 'ete'], 'pingouin-automne': ['pingouin', 'automne'], pingouin: ['pingouin', 'hiver'], 'pingouin-hiver': ['pingouin', 'hiver'],
  'corbeau-printemps': ['corbeau', 'printemps'], 'corbeau-ete': ['corbeau', 'ete'], 'corbeau-automne': ['corbeau', 'automne'], 'corbeau-hiver': ['corbeau', 'hiver'],
  'axolotl-ete': ['axolotl', 'ete'], 'axolotl-automne': ['axolotl', 'automne'], 'axolotl-hiver': ['axolotl', 'hiver'],
  'chouette-printemps': ['chouette', 'printemps'], 'chouette-ete': ['chouette', 'ete'], 'chouette-hiver': ['chouette', 'hiver'],
  'capybara-printemps': ['capybara', 'printemps'], 'capybara-ete': ['capybara', 'ete'], 'capybara-automne': ['capybara', 'automne'],
  'renardroux-printemps': ['renardroux', 'printemps'], 'renardroux-ete': ['renardroux', 'ete'], 'renardroux-automne': ['renardroux', 'automne'],
  'loutre-ete': ['loutre', 'ete'], 'loutre-automne': ['loutre', 'automne'], 'loutre-hiver': ['loutre', 'hiver'],
  'raton-printemps': ['raton', 'printemps'], 'raton-ete': ['raton', 'ete'], 'raton-automne': ['raton', 'automne'], 'raton-hiver': ['raton', 'hiver'],
  'lynx-ete': ['lynx', 'ete'], 'lynx-hiver': ['lynx', 'hiver'],
  'dragon-printemps': ['dragon', 'printemps'], 'dragon-printemps2': ['dragon', 'printemps'], 'dragon-automne': ['dragon', 'automne'],
  'cameleon-printemps': ['cameleon', 'printemps'], 'cameleon-ete': ['cameleon', 'ete'], 'cameleon-automne': ['cameleon', 'automne'], 'cameleon-hiver': ['cameleon', 'hiver'], 'cameleon-hiver2': ['cameleon', 'hiver']
};
const FOND_DEFAUT = 'panda';
const nomFond = (f) => `${COMPAGNONS_BUREAU[FONDS_BUREAU[f][0]]}, ${SAISONS[FONDS_BUREAU[f][1]]}`;
// Les fonds de chaque compagnon, du printemps à l'hiver ; ceux du compagnon choisi en premier.
function fondsParCompagnon() {
  const ordre = Object.keys(SAISONS); const c = compagnonBureau();
  const persos = Object.keys(COMPAGNONS_BUREAU).sort((a, b) => (b === c.id) - (a === c.id));
  return persos.map((id) => [id, Object.keys(FONDS_BUREAU).filter((f) => FONDS_BUREAU[f][0] === id).sort((a, b) => ordre.indexOf(FONDS_BUREAU[a][1]) - ordre.indexOf(FONDS_BUREAU[b][1]))]).filter((g) => g[1].length);
}
// Teintes d'accent : texte blanc sur l'accent ET accent sur la crème du bureau, toujours ≥ 4,5:1
// (tests/contrastes.test.js). Terracotta, bleu, sauge, nuit, ocre, lilas, assez foncés pour être lus.
const TEINTES = ['#AD4A30', '#2867A8', '#2E7461', '#28415C', '#8F5B1A', '#7558A6'];
// Les anciennes teintes, trop claires, enregistrées dans un profil : remplacées par leur version foncée.
const TEINTES_ANCIENNES = { '#C9573A': '#AD4A30', '#3F8C74': '#2E7461', '#C9852F': '#8F5B1A', '#8566B5': '#7558A6' };
const TAILLES = { p: [60, 112, 116], m: [76, 128, 136], g: [96, 150, 160] }; // [image, largeur de l'icône, pas de la grille]
const AUTOCOLLANTS = ['lila-06', 'moka-03', 'boulon-04', 'pistache-06', 'plume-05', 'zigo-05', 'tom-08', 'mamie-rose-02'];
// Les fonds possibles : un des paysages, un de ses dessins (« d:url »), un monde de l'atelier (« t:aurore »,
// dessiné par fonds.js) ou sa photo (« photo », choisie dans l'atelier ou dans Personnaliser).
const CACHE_MONDES = {};
function mondeCss(id) {
  if (!CACHE_MONDES[id] || CACHE_MONDES[id].saison !== (window.FONDS && FONDS.saisonActuelle())) {
    const t = FONDS.resoudre(id);
    CACHE_MONDES[id] = { saison: FONDS.saisonActuelle(), css: `#F8F3E8 url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(t.svg)}") center/cover no-repeat` };
  }
  return CACHE_MONDES[id].css;
}
function fondCss(f) {
  if (typeof f === 'string' && f.startsWith('d:')) return `url("${f.slice(2)}") center 42%/auto 58% no-repeat, radial-gradient(circle at 50% 40%,#FFFDF6,#F3E7CF)`;
  if (typeof f === 'string' && f.startsWith('t:') && window.FONDS && FONDS.THEMES.some((t) => t.id === f.slice(2))) return mondeCss(f.slice(2));
  if (f === 'photo' && S.profil && S.profil.photoFond) return `#28415C url("${String(S.profil.photoFond).replace(/"/g, '%22')}") center/cover no-repeat`;
  const id = Object.hasOwn(FONDS_BUREAU, String(f)) ? f : FOND_DEFAUT;
  return `#F8F3E8 url("${IMG_BUREAU}fonds/${id}.jpg") center top/auto calc(100% - ${HAUT_BARRE}px) no-repeat`;
}
const grandBureau = () => niveau() >= 3;
const accentBureau = () => { const a = prefs().accent; return TEINTES_ANCIENNES[a] || a || (grandBureau() ? '#28415C' : TEINTES[0]); };
const tailleBureau = () => TAILLES[prefs().taille] ? prefs().taille : (grandBureau() ? 'm' : 'g');

// ---------- ce que contient le menu : toutes les tuiles des rubriques ----------
const CATS_MENU = [['tout', 'Tout', 'dossier'], ['creer', 'Je crée', 'colo'], ['ecrire', 'J’écris', 'cahier'], ['lire', 'Je lis', 'lecture'], ['decouvrir', 'Je découvre', 'vikidia'], ['apprendre', 'J’apprends', 'revise'], ['jeux', 'Je joue', 'cubes'], ['medias', 'Je regarde et j’écoute', 'photos'], ['outils', 'Mes outils', 'perso']];
// Rubrique d'une envie → catégories du menu. « Mes photos et ma musique » : la rubrique « Je regarde et j'écoute ».
const ENVIE_VERS_CAT = { creer: ['creer'], lire: ['lire'], decouvrir: ['decouvrir'], apprendre: ['apprendre'], jeux: ['jeux'], medias: ['medias'] };
// L'intention d'accueil (« Je viens… ») → la catégorie sur laquelle le menu s'ouvre en arrivant.
const INTENTION_VERS_CAT = { creer: 'creer', devoirs: 'apprendre', jouer: 'jeux', ecouter: 'medias', expose: 'apprendre', question: 'apprendre' };
// Les tuiles propres au bureau (rangées dans « Mes outils »).
const TUILES_BUREAU = [
  { type: 'bureau', ref: 'dessins', nom: 'Mes dossiers', sous: 'Mes dessins, mes BD, mes films, tout ce que je crée', couleur: '#C9962E' },
  { type: 'bureau', ref: 'perso', nom: 'Personnaliser', sous: 'Compagnon, fond d’écran, couleur, autocollants', couleur: '#C96F86' },
  { type: 'bureau', ref: 'pensebete', nom: 'Pense-bête', sous: 'Une petite note sur mon bureau', couleur: '#C9962E' },
  { type: 'bureau', ref: 'corbeille', nom: 'Corbeille', sous: 'Ce que j’ai jeté', couleur: '#978F83' },
  // La lettre surprise (courrier.js) : jamais dans le menu, seulement par sa notification ou son raccourci sur le bureau.
  { type: 'interne', ref: 'courrier', nom: 'Courrier', sous: 'Une lettre pour moi', couleur: '#C8102E' }
];
function categorieDe(rub, t) {
  if (t.ref === 'journal') return 'ecrire'; // le journal intime : on l'écrit
  // Mes photos, Ma musique, Mes films : leur propre rubrique, « Je regarde et j'écoute » (id medias).
  return rub === 'style' ? 'outils' : rub;
}
// « Mes dessins » est la tuile du catalogue (interne:galerie, dans « Je crée ») : l'icône du bureau (bureau:dessins)
// ouvre la même chose, sans faire un doublon dans le menu.
const HORS_MENU = ['bureau:dessins', 'interne:courrier'];
// En cache : la liste ne change qu'avec le niveau, les logiciels absents et les jeux choisis par l'adulte.
let cacheMenu = null;
function entreesMenu() {
  const cle = niveau() + '|' + (D.absents || []).join(',') + '|' + ((S.config && S.config.jeux) || []).map((j) => JSON.stringify(j)).join(',') + '|' + Object.keys(S.nomsSteam || {}).length;
  if (cacheMenu && cacheMenu.cle === cle) return cacheMenu.l;
  const out = []; const vues = new Set();
  D.catalogue.RUBRIQUES.filter((r) => r.id !== 'style').forEach((r) => {
    tuilesRubrique(r).forEach((t) => { const k = t.type + ':' + t.ref; if (vues.has(k)) return; vues.add(k); out.push({ t, k, cat: categorieDe(r.id, t) }); });
  });
  TUILES_BUREAU.forEach((t) => { const k = t.type + ':' + t.ref; if (!HORS_MENU.includes(k)) out.push({ t, k, cat: 'outils' }); });
  // Les tuiles regroupées (la porte « Dessiner », Mon livre) : pas dans la liste du menu, mais la recherche les
  // trouve, et une icône épinglée ou une fenêtre ouverte garde leur nom.
  const cachees = (typeof tuilesRegroupees === 'function' ? tuilesRegroupees() : []).map((t) => ({ t, k: t.type + ':' + t.ref, cat: 'creer' })).filter((e) => !vues.has(e.k));
  cacheMenu = { cle, l: out, cachees, index: new Map(out.concat(cachees).map((e) => [e.k, e])) };
  return out;
}
function entree(k) {
  entreesMenu();
  if (cacheMenu.index.has(k)) return cacheMenu.index.get(k);
  const t = HORS_MENU.includes(k) && TUILES_BUREAU.find((x) => x.type + ':' + x.ref === k);
  return t ? { t, k, cat: 'outils' } : null;
}
// « Mes jeux » dans la recherche : la catégorie « Je joue » elle-même.
const ENTREE_JEUX = { t: { type: 'cat', ref: 'jeux', nom: 'Mes jeux', sous: 'Tous mes jeux, dans « Je joue »', couleur: '#5B3FD6' }, k: 'cat:jeux', cat: 'jeux' };
function categoriesMenu() {
  const prio = [];
  ((S.profil && S.profil.envies) || []).forEach((e) => { (ENVIE_VERS_CAT[(ENVIES.find((x) => x.id === e) || {}).rub] || []).forEach((c) => { if (!prio.includes(c)) prio.push(c); }); });
  const reste = CATS_MENU.slice(1).filter((c) => !prio.includes(c[0]));
  return [CATS_MENU[0]].concat(prio.map((id) => CATS_MENU.find((c) => c[0] === id)), reste);
}

// Ouvrir une entrée (menu, icône, barre des tâches) : l'outil existant, tel quel, dans sa fenêtre.
// Déjà ouverte : on la remet au premier plan. Sinon les règles du permis font de la place (fenetres.js).
const CLES_EXPLO = ['bureau:dessins', 'interne:galerie', 'interne:dossiers', 'bureau:corbeille'];
async function ouvrirEntree(k) {
  // « Mes jeux » (recherche) : le menu s'ouvre sur « Je joue », après la fin du clic (qui ferme le menu).
  if (k === 'cat:jeux') { setTimeout(() => montrerCategorie('jeux'), 0); return; }
  const e = entree(k); if (!e) return;
  fermerMenu(); S.sel = null;
  const t = e.t;
  if (t.type === 'bureau' && t.ref === 'pensebete') { nouveauPostit(); return; }
  if (CLES_EXPLO.includes(k)) { await ouvrirExplorateurDepuis(k === 'bureau:corbeille' ? 'corbeille' : 'dessins'); return; }
  const deja = fenDeCle(k);
  if (deja) { await fenMontrer(deja); return; }
  if (t.type === 'logiciel' || t.type === 'jeu') { await lancer(t); return; } // ils ont leur propre fenêtre, hors de Flocon
  await fairePlace(null, t.type === 'site' ? 'site' : 'outil');
  if (t.type === 'bureau') { await ouvrirVue(t.ref); return; }
  await lancer(t);
}
// Le permis (permis-bureau.js) : une appli ouverte depuis la recherche, ou depuis « Toutes les applis » du vrai menu.
function gesteMenu() {
  const m = S.menu; if (!m || typeof signalerBureau !== 'function') return;
  if (m.q.trim()) signalerBureau('recherche-ouverte'); else if (grandBureau() && (m.tous || m.filtre)) signalerBureau('toutes-applis');
}
// L'explorateur, d'où qu'on l'ouvre (icône, menu, « Aujourd'hui », « Le regarder » du studio).
async function ouvrirExplorateurDepuis(dossier) {
  const f = fenExplo();
  if (f) { if (S.explo) { S.explo.dossier = dossier; S.explo.voir = null; } await fenMontrer(f); await ouvrirExplorateur(dossier); return; }
  await fairePlace(null, 'explo');
  await ouvrirExplorateur(dossier);
}
// Un document dans son outil (explorateur, « Reprendre ») : dans la fenêtre de l'outil s'il est déjà ouvert.
async function ouvrirDoc(o) {
  const k = o.ref === 'projet' ? 'projet:' + o.id : 'interne:' + o.ref;
  const f = fenEtat().l.find((x) => x.type === 'outil' && x.k === k);
  if (f && !f.vivant) await fenMontrer(f);
  else if (!f) await fairePlace(null, 'outil');
  await reouvrir(o);
}

// ---------- recherche tolérante aux fautes (app/lib/recherche.js, testée par tests/recherche.test.js) ----------
// Les entrées (et leurs mots préparés) et les titres de ses créations sont gardés d'une frappe à l'autre.
const ENTREES_RECHERCHE = new Map();
let cacheCrea = null;
function rechercher(q) {
  if (!ENTREE_JEUX.t.icone && D) ENTREE_JEUX.t.icone = D.catalogue.ICONES.manette || D.catalogue.ICONES.cube;
  const l = entreesMenu().concat(cacheMenu.cachees, [ENTREE_JEUX]).map((e) => {
    let x = ENTREES_RECHERCHE.get(e.k);
    if (!x || x.nom !== e.t.nom) { x = { cle: e.k, nom: e.t.nom, sous: e.t.sous || '', prio: e.k === 'interne:galerie' || e.k === 'cat:jeux' ? -1 : 0 }; ENTREES_RECHERCHE.set(e.k, x); }
    x.e = e; return x;
  });
  const tous = (S.recents && S.recents.tous) || [];
  if (!cacheCrea || cacheCrea.de !== tous) cacheCrea = { de: tous, l: tous.map((c, i) => ({ titre: c.titre, i })) };
  const r = window.RECHERCHE.chercher(q, l, cacheCrea.l);
  return { titre: r.titre, trouve: r.trouve, l: r.apps.map((x) => x.e), creations: r.creations.map((c) => c.i) };
}

// ---------- ses dernières créations (Reprendre, Recommandé) ----------
function ilYa(t) {
  if (!t) return '';
  const d = new Date(t); const mn = Math.round((Date.now() - d) / 60000);
  if (mn < 2) return 'à l’instant'; if (mn < 60) return 'il y a ' + mn + ' min';
  const auj = new Date(); const j = Math.round((new Date(auj.getFullYear(), auj.getMonth(), auj.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (j === 0) return 'il y a ' + Math.round(mn / 60) + ' h'; if (j === 1) return 'hier';
  if (j < 7) return d.toLocaleDateString('fr-FR', { weekday: 'long' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}
async function chargerRecents(force) {
  if (!force && S.recents && Date.now() - S.recents.le < 30000) return;
  S.recents = Object.assign({ l: [] }, S.recents, { le: Date.now() });
  const l = []; const temps = (x) => new Date(x || 0).getTime() || 0;
  const doc = async (dossier, ref, type) => { try { (await F.listerDocs(dossier) || []).forEach((x) => l.push({ titre: x.titre || 'Sans titre', type, ic: ICONES_DESSINEES['interne:' + ref], date: temps(x.modifie || x.cree), ref, fichier: x.fichier })); } catch (e) { /* rien */ } };
  await doc('bd', 'bd', 'BD'); await doc('textes', 'cahier', 'Texte'); await doc('histoires', 'histoires', 'Histoire'); await doc('cubes', 'cubes', 'Création 3D');
  try { (await F.animListe() || []).forEach((x) => l.push({ titre: x.titre || 'Mon film', type: 'Film', img: x.vignette, ic: 'film', date: temps(x.modifie), ref: 'animation', id: x.id })); } catch (e) { /* rien */ }
  let images = [];
  try { const c = await F.creations() || []; images = c.filter((x) => x.type === 'image'); c.forEach((x) => l.push({ titre: x.nom, type: x.type === 'image' ? 'Dessin' : x.type === 'video' ? 'Vidéo' : 'Son', img: x.type === 'image' ? x.url : '', ic: x.type === 'video' ? 'film' : x.type === 'son' ? 'melo' : 'dossier', date: x.date || 0, ref: 'galerie' })); } catch (e) { /* rien */ }
  l.sort((a, b) => b.date - a.date);
  S.recents = { le: S.recents.le, l: l.slice(0, 8), tous: l.slice(0, 80), images: images.slice(0, 3) };
  if (S.ecran === 'bureau') { majDroite(); const m = $('#menu'); if (m && !S.menu.q) { const r = document.getElementById('m-recents'); if (r) r.outerHTML = recentsMenuHtml(); } }
}
function recentHtml(x, i, classe, attr) {
  const im = x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : `<span class="vign">${imgIcone(x.ic || 'dossier', 34)}</span>`;
  return `<button class="${classe}" data-a="ouvrirRecent" data-i="${i}" ${attr || ''}>${im}<span>${esc(x.titre)}<small>${esc(x.type + ' · ' + ilYa(x.date))}</small></span></button>`;
}
async function ouvrirRecentIdx(i, tous) {
  const x = ((S.recents && (tous ? S.recents.tous : S.recents.l)) || [])[i]; if (!x) return;
  fermerMenu();
  if (x.ref === 'galerie') { await ouvrirExplorateurDepuis(x.type === 'Dessin' ? 'dessins' : x.type === 'Vidéo' ? 'films' : 'sons'); return; }
  await ouvrirDoc({ ref: x.ref, fichier: x.fichier, id: x.id });
}

// ---------- l'idée du jour (la même toute la journée) ----------
function ideeDuJour() {
  const l = D.catalogue.IDEES; const j = new Date().toISOString().slice(0, 10); let h = 7;
  for (const c of j) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return l[h % l.length];
}

// ======================================================================
// RENDU
// ======================================================================
function vueBureauFlocon() {
  const p = prefs(); const grand = grandBureau();
  chargerRecents(); chargerIconesLogiciels();
  // Les fenêtres d'abord (elles suivent S.vue) : l'annonce d'un nouveau niveau ne vient que sur un bureau dégagé.
  const fens = typeof fenetresHtml === 'function' ? fenetresHtml() : '';
  return `<div class="bureau-flocon ${grand ? 'grand' : ''}" id="ecran-bureau" style="--accent:${esc(accentBureau())};background:${esc(fondCss(p.fond))}">
    <div class="bureau-zone" id="bureau-zone">
      <div class="bureau-icones" id="bureau-icones">${iconesHtml()}</div>
      <div class="bureau-droite" id="bureau-droite">${droiteHtml()}</div>
      ${typeof annonceHtml === 'function' ? annonceHtml() : ''}
    </div>
    ${fens}
    ${S.menu ? menuHtml() : ''}
    <div class="taches verre" id="taches">
      <button class="taches-compa" id="pied" data-a="compagnonBarre" title="${esc(nomCompagnonBureau())} · ${jetonsRestants()} jeton${jetonsRestants() > 1 ? 's' : ''} dans la tirelire">${piedHtml()}</button>
      <div class="taches-centre" id="taches-centre">${tachesCentreHtml()}</div>
      <div class="taches-zone">
        <div class="heure-barre" id="heure-barre">${heureHtml()}</div>
        ${niveau() === 1 ? `<button class="btn-fini-barre" data-a="jaiFini">${L('eteindre')} J’ai fini</button>` : ''}
        <button class="taches-petit" data-a="reduire" title="Réduire Flocon" aria-label="Réduire Flocon">—</button>
        ${niveau() >= 4 ? '<button class="taches-petit" data-a="fermerFlocon" title="Fermer Flocon" aria-label="Fermer Flocon">×</button>' : ''}
      </div>
    </div>
  </div>`;
}

// Le bouton du compagnon, à gauche de la barre : son portrait, son nom, le temps qui reste.
function piedHtml() {
  const reste = resteMinutes(); const total = S.seance ? S.seance.prevu : 1;
  const pc = reste === null ? 100 : Math.max(0, Math.min(100, Math.round(reste / total * 100)));
  // Écran étroit (1024 px) : « 45 min » seulement, le début est caché (style.css) pour ne pas toucher le menu.
  const texte = S.seance && S.seance.aDeux ? 'Séance à deux' : reste === null ? '' : '<span class="long">Il te reste </span>' + reste + ' min';
  const c = compagnonBureau();
  const portrait = c.neuf ? imgCompagnonBureau('attend') : imgCompa('portrait', null, 'salut');
  return `<img src="${esc(portrait)}" alt=""><span class="tc-texte"><b>${esc(nomCompagnonBureau())}</b><small><span class="jauge ${reste !== null && reste <= 5 ? 'bas' : ''}"><i style="width:${pc}%"></i></span><span class="tc-temps">${texte}</span></small></span>`;
}
function heureHtml() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}<small class="long">${esc(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</small><small class="court">${esc(d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }))}</small>`;
}

// Barre des tâches : menu, loupe, applis épinglées, l'appli ouverte.
const EPINGLEES_DEFAUT = ['interne:bd', 'interne:animation', 'interne:coloriages', 'interne:cubes', 'interne:clavier'];
function cleOuverte() {
  if (!S.vue) return null;
  if (S.vue.ref === 'projet') return 'projet:' + S.vue.id;
  if (S.vue.ref === 'perso') return 'bureau:perso';
  return 'interne:' + S.vue.ref;
}
// Les applis épinglées, puis celles qui ont une fenêtre ; un trait sous celles qui sont ouvertes, la fenêtre active en clair.
// Combien d'icônes tiennent au centre de la barre (menu et loupe compris) sans passer sur le compagnon ni sur
// l'heure : la barre est en trois colonnes, le centre a la largeur de l'écran moins deux fois le côté le plus large.
function placesBarre() {
  const W = window.innerWidth;
  const pas = W <= 1100 ? 52 : W <= 1200 ? 60 : 68; // largeur d'une icône et de son écart (voir style.css)
  const cote = W <= 1100 ? 230 : W <= 1400 ? 270 : 300;
  return Math.max(4, Math.floor((W - 2 * cote - 24) / pas) - 2);
}
function tachesCentreHtml() {
  const ep = (Array.isArray(prefs().epingles) ? prefs().epingles : EPINGLEES_DEFAUT).filter((k) => entree(k));
  const fens = fenEtat().l; const act = fenActive();
  const ouvertes = []; fens.forEach((f) => { const k = cleFen(f); if (k && !ouvertes.includes(k)) ouvertes.push(k); });
  // Les applis ouvertes ont toujours leur icône ; les épinglées non ouvertes prennent la place qui reste.
  let libres = placesBarre() - ouvertes.length; const ids = [];
  ep.forEach((k) => { if (ouvertes.includes(k)) ids.push(k); else if (libres > 0) { ids.push(k); libres--; } });
  ouvertes.forEach((k) => { if (!ids.includes(k)) ids.push(k); });
  return `<button class="tb ${S.menu ? 'on' : ''}" id="demarrer" data-a="menuBascule" aria-label="Menu Flocon">${FLOCON_SVG(38)}<span class="bulle-tb">Menu Flocon</span></button>
    <button class="tb" id="loupe" data-a="menuChercher" aria-label="Rechercher">${L('loupe', 30)}<span class="bulle-tb">Rechercher</span></button>
    <span class="tb-sep"></span>` +
    ids.map((k) => {
      const f = fens.find((x) => cleFen(x) === k); const info = infoCle(k, f);
      const etat = f ? 'ouvert' + (f === act ? ' actif' : '') + (f.red ? ' reduite' : '') : '';
      return `<button class="tb ${etat}" data-a="tache" data-k="${esc(k)}" style="--c:${esc(info.couleur || 'var(--accent)')}">${info.icone(44)}<span class="bulle-tb">${esc(info.nom)}</span></button>`;
    }).join('');
}

// ---------- les icônes du bureau ----------
const ICONES_BUREAU = [
  { id: 'dessins', nom: 'Mes dossiers', ic: 'dossier', k: 'bureau:dessins', place: [0, 0] },
  { id: 'journal', nom: 'Mon journal', ic: 'journal', k: 'interne:journal', place: [0, 1] },
  { id: 'corbeille', nom: 'Corbeille', ic: 'corbeille', k: 'bureau:corbeille', place: [0, 3] },
  { id: 'bd', nom: 'Ma BD', ic: 'bd', k: 'interne:bd', place: [1, 0] },
  { id: 'colo', nom: 'Coloriages', ic: 'colo', k: 'interne:coloriages', place: [1, 1] },
  { id: 'cubes', nom: 'Atelier 3D', ic: 'cubes', k: 'interne:cubes', place: [1, 2] },
  { id: 'mains', nom: 'Bricolage', ic: 'mains', k: 'interne:mains', place: [1, 3] }
];
// Ses icônes : celles de départ (moins celles qu'elle a retirées) et celles qu'elle a épinglées au bureau depuis le
// menu (prefs().bureauAjouts, des clés de tuile ; leur id est la clé elle-même). La corbeille reste toujours.
function iconesBureau() {
  const p = prefs(); const ret = Array.isArray(p.iconesRetirees) ? p.iconesRetirees : [];
  const ajouts = (Array.isArray(p.bureauAjouts) ? p.bureauAjouts : []).filter((k) => !ICONES_BUREAU.some((i) => i.k === k)).map((k) => {
    const e = entree(k); return e ? { id: k, nom: e.t.nom, k, place: [-1, -1], ajout: true } : null;
  }).filter(Boolean);
  // Le raccourci « Courrier » de la lettre surprise : tant qu'elle n'est pas imprimée, jusqu'à la date de fin.
  const courrier = typeof courrierSurBureau === 'function' && courrierSurBureau() ? [{ id: 'courrier', nom: 'Courrier', ic: 'courrier', k: 'interne:courrier', place: [0, 2] }] : [];
  return ICONES_BUREAU.filter((i) => !ret.includes(i.id)).concat(courrier, ajouts);
}
const icoTrouver = (id) => iconesBureau().find((x) => x.id === id) || ICONES_BUREAU.find((x) => x.id === id);
// Épingler au bureau, à la barre, ou retirer : seulement à partir du niveau 2 du permis (au niveau 1, le bureau reste celui de départ).
const peutEpingler = () => niveau() >= 2;
const surBureau = (k) => iconesBureau().some((i) => i.k === k);
const epinglesBarre = () => (Array.isArray(prefs().epingles) ? prefs().epingles : EPINGLEES_DEFAUT).slice();
const X0 = 16, Y0 = 16;
// Les icônes visibles (une tuile masquée, par exemple l'Atelier 3D au niveau 1, n'a pas d'icône) et leur case.
function iconesVisibles() {
  const p = prefs(); const g = grilleBureau();
  const l = iconesBureau().filter((i) => entree(i.k)).map((i) => { const c = p.icones[i.id]; return Object.assign({}, i, { c: Array.isArray(c) ? c[0] : i.place[0], r: Array.isArray(c) ? c[1] : i.place[1] }); });
  // Écran moins haut (ou icônes plus grandes) : une icône hors de la grille, ou sur une case déjà prise,
  // va dans la première case libre (colonne par colonne). Rien n'est enregistré : sa place revient si l'écran grandit.
  const prises = new Set(); const aPlacer = [];
  l.forEach((i) => { const k = i.c + ',' + i.r; if (i.c < 0 || i.r < 0 || i.c >= g.colonnes || i.r >= g.lignes || prises.has(k)) aPlacer.push(i); else prises.add(k); });
  aPlacer.forEach((i) => { for (let c = 0; c < 8; c++) for (let r = 0; r < g.lignes; r++) { const k = c + ',' + r; if (!prises.has(k)) { prises.add(k); i.c = c; i.r = r; return; } } });
  return l;
}
function grilleBureau() {
  const [im, iw, pas] = TAILLES[tailleBureau()];
  const h = window.innerHeight - HAUT_BARRE, w = window.innerWidth;
  return { im, iw, pas, lignes: Math.max(1, Math.floor((h - Y0 - 20) / pas)), colonnes: Math.max(1, Math.min(8, Math.floor((w - X0 - 290) / pas))) };
}
const caseLibre = (c, r, sauf) => !iconesVisibles().some((i) => i.id !== sauf && i.c === c && i.r === r);
function iconesHtml() {
  const g = grilleBureau(); const p = prefs();
  // Des nombres, toujours (un profil modifié à la main ne doit rien glisser dans le style).
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  let h = p.autos.map((a, i) => `<div class="auto ${S.selAuto === i ? 'sel' : ''}" data-st="${i}" style="left:${n(a.x, 330)}px;top:${n(a.y, 40)}px;width:${n(a.t, 130)}px;transform:rotate(${n(a.r, 0)}deg)"><img src="img/personnages/${esc(a.img)}.png" alt=""></div>`).join('');
  if (S.selAuto != null && p.autos[S.selAuto]) { const a = p.autos[S.selAuto]; h += `<div class="outils-auto verre" style="left:${n(a.x, 330)}px;top:${Math.max(4, n(a.y, 40) - 58)}px"><button data-sa="moins" title="Plus petit">−</button><button data-sa="plus" title="Plus grand">+</button><button data-sa="tourne" title="Tourner">${L('tourner')}</button><button data-sa="retire" title="Décoller">${L('poubelle')}</button></div>`; }
  const vis = iconesVisibles();
  h += vis.map((i) => `<button class="ico ${S.sel === i.id ? 'sel' : ''}" data-ico="${i.id}" style="left:${X0 + i.c * g.pas}px;top:${Y0 + i.r * g.pas}px;--iw:${g.iw}px"><span class="pic">${i.ic ? imgIcone(i.ic, g.im) : iconeTuile(entree(i.k).t, g.im)}</span><span class="nom">${esc(i.nom)}</span></button>`).join('');
  if (S.deplace) {
    for (let c = 0; c < g.colonnes; c++) for (let r = 0; r < g.lignes; r++) if (caseLibre(c, r)) h += `<button class="case-libre" data-case="${c},${r}" style="left:${X0 + c * g.pas}px;top:${Y0 + r * g.pas}px;width:${g.iw}px;height:${g.pas - 12}px" aria-label="Poser ici"></button>`;
  } else if (S.sel) {
    const i = vis.find((x) => x.id === S.sel);
    if (i) h += `<div class="actions-ico" style="left:${X0 + i.c * g.pas + g.iw - 6}px;top:${Y0 + i.r * g.pas + 26}px"><button class="prim" data-ouvrir="${i.id}">Ouvrir</button><button data-deplacer="${i.id}">${L('deplacer', 18)} Déplacer</button></div>`;
  }
  return h;
}
function majIcones() { const b = document.getElementById('bureau-icones'); if (b) b.innerHTML = iconesHtml(); }

// ---------- à droite : Reprendre et pense-bêtes ----------
function droiteHtml() {
  const r = ((S.recents && S.recents.l) || []).slice(0, 2);
  const rep = r.length ? `<div class="reprendre verre"><h5>${L('reprendre', 16)} Reprendre</h5>${r.map((x, i) => recentHtml(x, i, 'rep')).join('')}</div>` : '';
  const an = S.postitAnnuler ? `<div class="postit-annuler verre" role="status"><span>Pense-bête enlevé.</span><button data-pannuler="1">Annuler</button></div>` : '';
  return (typeof regardHtml === 'function' ? regardHtml() : '') + rep + an + (typeof montrerNotesHtml === 'function' ? montrerNotesHtml() : '') + prefs().postits.map((p, i) => `<div class="postit ${esc(p.c || '')}" style="--r:${esc(p.r || '-1.5deg')}"><h5>${esc(p.titre || 'Mon pense-bête')}<button data-pdel="${i}" title="Enlever ce pense-bête" aria-label="Enlever ce pense-bête">✕</button></h5>${Array.isArray(p.items) ? p.items.map(([t, ok], j) => `<label class="${ok ? 'coche' : ''}"><input type="checkbox" data-pc="${i},${j}" ${ok ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('') : ''}${p.libre !== undefined ? `<textarea data-ptxt="${i}" placeholder="Écris ici…" maxlength="300">${esc(p.libre)}</textarea>` : ''}</div>`).join('');
}
// Sans écraser un pense-bête qu'elle est en train d'écrire (sauf « force » : elle vient d'en enlever un).
function majDroite(force) { const d = document.getElementById('bureau-droite'); if (d && (force || !d.contains(document.activeElement))) d.innerHTML = droiteHtml(); }
const MAX_POSTITS = 4; // quatre au plus : le bureau reste lisible
// Un pense-bête vide (rien d'écrit, rien de coché) : le seul qu'on peut remplacer sans rien perdre.
const postitVide = (p) => (p.libre !== undefined && !String(p.libre).trim()) && !(Array.isArray(p.items) && p.items.length);
function nouveauPostit(titre, items) {
  const p = prefs();
  if (p.postits.length >= MAX_POSTITS) {
    const vide = p.postits.findIndex(postitVide);
    if (vide < 0) { parlerBureau('Tu as déjà quatre pense-bêtes. Enlève-en un avec sa croix avant d’en ajouter un autre : je ne veux rien effacer à ta place.'); return; }
    p.postits.splice(vide, 1);
  }
  // Un nouveau pense-bête prend la place : « Annuler » ne pourrait plus remettre celui qui vient d'être enlevé.
  finAnnulerPostit();
  p.postits.push(items ? { c: '', r: '-1.5deg', titre, items } : { c: ['vert', 'rose', ''][p.postits.length % 3], r: (Math.random() * 4 - 2).toFixed(1) + 'deg', titre: 'Mon pense-bête', libre: '' });
  sauverBureau(true);
  // Le bureau doit se voir : les fenêtres ouvertes sont rangées dans la barre (rien n'est perdu).
  if (fenEtat().l.some((f) => !f.red)) { toutReduire().then(() => apresPostit(!items)); return; }
  apresPostit(!items);
}
function parlerBureau(t) { dire(t); const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte(); }
// Enlever un pense-bête : « Annuler » pendant 6 secondes le remet à sa place.
function enleverPostit(i) {
  const p = prefs(); const x = p.postits[i]; if (!x) return;
  p.postits.splice(i, 1); sauverBureau(true);
  clearTimeout(enleverPostit.t); S.postitAnnuler = { x, i };
  enleverPostit.t = setTimeout(() => { S.postitAnnuler = null; const b = document.querySelector('.postit-annuler'); if (b) b.remove(); }, 6000);
  majDroite(true);
}
function finAnnulerPostit() { clearTimeout(enleverPostit.t); S.postitAnnuler = null; const b = document.querySelector('.postit-annuler'); if (b) b.remove(); }
function annulerPostit() {
  const a = S.postitAnnuler; if (!a) return; finAnnulerPostit();
  const p = prefs();
  if (p.postits.length >= MAX_POSTITS) { majDroite(true); parlerBureau('Je n’ai pas pu le remettre : tu as déjà quatre pense-bêtes.'); return; }
  p.postits.splice(Math.min(a.i, p.postits.length), 0, a.x);
  sauverBureau(true); majDroite(true); parlerBureau('Il est revenu sur ton bureau.');
}
function apresPostit(ecrire) {
  render();
  if (ecrire) { const t = document.querySelectorAll('#bureau-droite textarea'); if (t.length) t[t.length - 1].focus(); dire('Écris ce que tu veux sur ton pense-bête. Il reste sur ton bureau.'); }
  else dire('C’est sur ton bureau. Tu peux l’enlever avec la croix.');
  $('#mascotte').innerHTML = vueMascotte();
}

// ---------- l'outil vivant (sa fenêtre est dans fenetres.js) ----------
// Fermer l'outil : le retour de l'outil, autant de fois qu'il faut (chaque outil range et enregistre en partant).
async function fermerOutil() {
  for (let k = 0; k < 8 && S.vue; k++) { const avant = JSON.stringify(S.vue); await A.fermerVue(); await new Promise((r) => setTimeout(r, 0)); if (S.vue && JSON.stringify(S.vue) === avant) { S.vue = null; render(); } }
}

// ---------- le menu Flocon ----------
// Le menu s'ajoute au bureau sans le redessiner : l'outil ouvert garde son dessin, son défilement et son focus
// (comme fermerMenu, qui l'enlève simplement).
function ouvrirMenu(cat, chercher) {
  if (S.voile || S.ecran !== 'bureau') return;
  S.menu = Object.assign({ cat: 'tout', q: '', tous: false }, S.menu || S.dernierMenu, { q: '', tous: false, filtre: null, voirTout: false });
  if (cat) { S.menu.cat = cat; if (grandBureau() && cat !== 'tout') S.menu.filtre = cat; }
  const icones = S.sel || S.deplace || S.selAuto != null;
  S.sel = null; S.deplace = null; S.selAuto = null;
  if (icones) majIcones();
  document.body.classList.add('menu-flocon');
  majMenu();
  chargerRecents();
  if (S.menu.cat === 'tout' && niveau() < 3) chargerAujourdhui();
  setTimeout(() => { const q = document.getElementById('q'); if (q && S.menu && (chercher || !S.vue)) q.focus(); }, 60);
}
// (Re)dessiner le menu seul, et le bouton du menu dans la barre.
function majMenu() {
  if (!S.menu) return;
  const m = document.getElementById('menu');
  if (m) m.outerHTML = menuHtml();
  else { const t = document.getElementById('taches'); if (!t) { render(); return; } t.insertAdjacentHTML('beforebegin', menuHtml()); }
  const c = document.getElementById('taches-centre'); if (c) c.innerHTML = tachesCentreHtml();
  menuListe();
}
// Montrer une catégorie (« Mes jeux » dans la recherche, l'intention d'accueil), menu ouvert ou non.
function montrerCategorie(cat) {
  if (S.ecran !== 'bureau') return;
  if (!S.menu) { ouvrirMenu(cat); return; }
  S.menu.q = ''; S.menu.cat = cat; S.menu.tous = false; S.menu.filtre = grandBureau() && cat !== 'tout' ? cat : null;
  majMenu();
}
function fermerMenu() {
  if (!S.menu) return;
  S.dernierMenu = { cat: S.menu.filtre ? 'tout' : S.menu.cat }; S.menu = null;
  document.body.classList.remove('menu-flocon');
  const m = document.getElementById('menu'); if (m) m.remove();
  const c = document.getElementById('taches-centre'); if (c) c.innerHTML = tachesCentreHtml();
}
const LOUPE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>`;
const imgPoseMenu = (pose) => compagnonBureau().neuf ? imgCompagnonBureau(pose) : imgCompa(pose === 'reflechit' ? 'reflechir' : pose, null, 'salut');
function avatarHtml() {
  const src = portraitSrc();
  return src ? `<img src="${esc(src)}" alt="">` : `<img class="ava-compa" src="${esc(imgCompa('portrait', null, 'salut'))}" alt="">`;
}
function menuHtml() {
  const m = S.menu; const nom = prenom();
  // Le niveau change pendant que le menu est ouvert (le parent vient de le valider) : au passage au menu
  // compact, on montre toutes les applis, pour que rien de ce qu'elle regardait ne disparaisse.
  if (m.compact === false && grandBureau() && !m.q) m.tous = true;
  m.compact = grandBureau();
  if (grandBureau()) {
    return `<div id="menu" class="menu compact verre" role="dialog" aria-label="Menu Flocon">
      <div class="qbox">${LOUPE}<input id="q" data-in="menuQ" placeholder="Rechercher une appli…" autocomplete="off" aria-label="Rechercher" value="${esc(m.q)}"></div>
      <div class="mtitre"><span class="mt-g"><img id="m-titre-compa" hidden alt=""><b id="m-titre"></b></span><button id="m-tous" class="ptbtn ${m.tous || m.filtre ? 'on' : ''}" data-a="menuTous">${m.tous || m.filtre ? '‹ Retour' : 'Toutes les applis ›'}</button></div>
      <div class="apps" id="m-apps"></div>
      ${recentsMenuHtml()}
      <div class="mpied2"><button class="mprof" data-a="menuOuvrir" data-k="bureau:perso" title="Personnaliser">${avatarHtml()}${esc(nom)}</button><button data-a="menuOuvrir" data-k="interne:permis" title="Mon permis" aria-label="Mon permis">${L('permis')}</button><button data-a="jaiFini" title="J’ai fini" aria-label="J’ai fini">${L('eteindre')}</button></div>
    </div>`;
  }
  const idee = ideeDuJour();
  return `<div id="menu" class="menu verre" role="dialog" aria-label="Menu Flocon">
    <aside class="mcote">
      <button class="mava" data-a="menuOuvrir" data-k="bureau:perso" title="Personnaliser">${avatarHtml()}</button>
      <b class="mnom">${esc(nom)}</b>
      <nav class="cats" id="m-cats" aria-label="Catégories">${categoriesMenu().map(([id, n, i]) => `<button class="${!m.q && m.cat === id ? 'on' : ''}" data-a="menuCat" data-id="${id}">${imgIcone(i, 30)}${esc(n)}</button>`).join('')}</nav>
      <div class="mbas"><button data-a="menuOuvrir" data-k="interne:permis">${L('permis')} Mon permis</button><button class="m-fini" data-a="jaiFini">${L('eteindre')} J’ai fini</button></div>
    </aside>
    <div class="mcentre">
      <div class="mhaut"><div><h2>Bonjour ${esc(nom)} !</h2><p>Qu’est-ce qu’on fait aujourd’hui ?</p></div><img id="m-compa" src="${esc(imgPoseMenu('salut'))}" alt=""></div>
      <div class="qbox">${LOUPE}<input id="q" data-in="menuQ" placeholder="Tape le nom d’une appli…" autocomplete="off" aria-label="Chercher une appli" value="${esc(m.q)}"></div>
      ${m.cat === 'tout' ? `<div id="aujourdhui" ${m.q ? 'hidden' : ''}>${aujourdhuiHtml()}</div>` : ''}
      <div class="mtitre"><b id="m-titre"></b><button id="m-voir" class="ptbtn" data-a="menuVoirTout" hidden></button></div>
      <div class="apps" id="m-apps"></div>
    </div>
    <aside class="mdroite">
      ${recentsMenuHtml()}
      <div class="mcarte"><h4>L’idée du jour</h4><p class="ideec">${esc(idee)}</p><button class="btn doux petit m-pb" data-a="ideePenseBete" title="Mettre cette idée en pense-bête sur mon bureau">${L('note', 16)} En pense-bête</button></div>
    </aside>
  </div>`;
}
function recentsMenuHtml() {
  const l = (S.recents && S.recents.l) || [];
  if (grandBureau()) return `<div id="m-recents"><div class="mtitre"><b>Recommandé</b></div><div class="reco">${l.slice(0, 4).map((x, i) => recentHtml(x, i, 'mrep')).join('') || '<span class="muet">Tes créations apparaîtront ici.</span>'}</div></div>`;
  const im = (S.recents && S.recents.images) || [];
  return `<div id="m-recents"><div class="mcarte"><h4>${L('reprendre', 16)} Reprendre</h4>${l.slice(0, 2).map((x, i) => recentHtml(x, i, 'mrep')).join('') || '<span class="muet">Tes créations apparaîtront ici.</span>'}</div>
    ${im.length ? `<div class="mcarte"><h4>Mes dernières créations</h4><div class="mmini">${im.map((x) => `<button data-a="menuOuvrir" data-k="interne:galerie" title="${esc(x.nom)}"><img src="${esc(x.url)}" alt="" loading="lazy"></button>`).join('')}</div></div>` : ''}</div>`;
}
function carteMenu(e, i, premier, taille) {
  const t = e.t; const grand = grandBureau();
  const interne = t.type === 'bureau' || t.type === 'cat';
  const badge = (!interne && !tuilesConnues().includes(cleBadge(t))) ? '<span class="badge-nouveau">Nouveau</span>' : '';
  return `<button class="app ${premier && i === 0 ? 'premier' : ''}" data-a="tuile" data-k="${esc(e.k)}" title="${esc(t.sous || '')}">${badge}${iconeTuile(t, taille || (grand ? 44 : 64))}<span class="n">${esc(t.nom)}</span></button>`;
}
// « Mes applications » : ses applis épinglées à la barre d'abord, puis celles qu'elle ouvre le plus souvent (le nombre de
// jours où elle les a ouvertes, jamais affiché), puis les épinglées par défaut. Rien à gagner : c'est un raccourci.
function mesApplis(n) {
  const l = [];
  const ajoute = (k) => { if (l.length < n && !l.includes(k) && entree(k) && !k.startsWith('cat:')) l.push(k); };
  epinglesBarre().forEach(ajoute);
  const jours = (k) => { const b = S.profil && S.profil.badges && S.profil.badges[k]; return b && Array.isArray(b.jours) ? b.jours.length : 0; };
  entreesMenu().map((e) => e.k).filter((k) => jours(k) > 0).sort((a, b) => jours(b) - jours(a)).forEach(ajoute);
  EPINGLEES_MENU.forEach(ajoute);
  return l.map(entree);
}
// « Dessiner » : la porte du dessin, gardée comme raccourci (le menu montre ses outils dans la section « Dessiner »).
const EPINGLEES_MENU = ['interne:bd', 'interne:animation', 'interne:dessiner', 'interne:cubes', 'site:songmaker', 'interne:cahier', 'interne:journal', 'interne:carnetLecture', 'site:vikidia', 'interne:clavier', 'interne:revisions'];
function menuListe() {
  const m = S.menu; if (!m) return;
  let l, titre, premier = false, crea = [], perdu = false, trouve = false;
  if (m.q.trim()) { const r = rechercher(m.q); l = r.l; titre = r.titre; trouve = r.trouve; premier = r.trouve; crea = r.creations; perdu = !r.trouve && !crea.length; if (!r.trouve && crea.length) { titre = 'Dans tes créations :'; premier = false; } }
  else if (grandBureau()) {
    if (m.filtre) { l = entreesMenu().filter((e) => e.cat === m.filtre); titre = (CATS_MENU.find((c) => c[0] === m.filtre) || [])[1]; } else if (m.tous) { l = entreesMenu().slice().sort((a, b) => a.t.nom.localeCompare(b.t.nom, 'fr')); titre = 'Toutes les applis'; }
    else { l = mesApplis(12); titre = 'Épinglées'; }
  } else if (m.cat === 'tout' && !m.voirTout) {
    // En ouvrant le menu : quelques applis seulement (« Mes applications »), et « Tout afficher » pour le reste.
    l = mesApplis(6); titre = 'Mes applications';
  } else {
    l = m.cat === 'tout' ? entreesMenu() : entreesMenu().filter((e) => e.cat === m.cat);
    titre = m.cat === 'tout' ? 'Toutes mes applis' : (CATS_MENU.find((c) => c[0] === m.cat) || [])[1];
  }
  // Une rubrique (ou « Tout ») : les applis en paragraphes, section après section, sur la même page.
  const cat = m.q.trim() ? null : grandBureau() ? m.filtre : m.cat === 'tout' ? (m.voirTout ? 'tout' : null) : m.cat;
  const paragraphes = cat === 'tout' ? sectionsTout() : cat ? sectionsRubrique(cat) : null;
  if (paragraphes) l = paragraphes.flatMap((x) => x.l.filter((e) => !e.grise));
  const voir = document.getElementById('m-voir');
  if (voir) { const montrer = !m.q.trim() && m.cat === 'tout'; voir.hidden = !montrer; voir.textContent = m.voirTout ? '‹ Mes applications' : 'Tout afficher ›'; }
  S.menuListe = l; S.menuTrouve = !m.q.trim() || trouve;
  const t = document.getElementById('m-titre'); if (t) t.textContent = titre;
  const tous = (S.recents && S.recents.tous) || [];
  const a = document.getElementById('m-apps');
  if (a) {
    const creaHtml = crea.length ? `<div class="m-crea"><b>Mes créations</b><div class="reco">${crea.map((i) => recentHtml(tous[i], i, 'mrep', 'data-tous="1"')).join('')}</div></div>` : '';
    const apps = paragraphes ? paragraphesHtml(paragraphes, cat) : l.map((e, i) => carteMenu(e, i, premier)).join('');
    // Rien parmi les applis mais une de ses créations : ses créations d'abord.
    a.innerHTML = titre === 'Dans tes créations :' ? creaHtml.replace('<b>Mes créations</b>', '') + `<div class="m-crea"><b>Ça peut aussi t’intéresser</b></div>` + apps : apps + creaHtml;
    a.scrollTop = 0;
    if (paragraphes) requestAnimationFrame(() => montrerSuite(a));
  }
  // Rien trouvé : le compagnon réfléchit avec elle.
  const cp = document.getElementById('m-compa'); if (cp) cp.src = imgPoseMenu(perdu ? 'reflechit' : 'salut');
  const tc = document.getElementById('m-titre-compa'); if (tc) { tc.hidden = !perdu; tc.src = imgPoseMenu('reflechit'); }
  if (a) a.classList.toggle('m-paragraphes', !!paragraphes);
  const auj = document.getElementById('aujourdhui'); if (auj) auj.hidden = !!m.q.trim();
  document.querySelectorAll('#m-cats [data-a="menuCat"]').forEach((b) => b.classList.toggle('on', !m.q.trim() && b.dataset.id === m.cat));
}

// ---------- Le menu en paragraphes : chaque rubrique rangée en petites sections (SECTIONS_MENU, catalogue.js) ----------
// Tout est visible à plat : pas de porte qui mène à une autre porte. Une appli que le permis n'ouvre pas encore reste
// visible, grisée (« Au niveau N de ton permis »), comme dans « Dessiner ». Un logiciel pas installé reste caché.
const COULEURS_CATS = { creer: '#B8501F', ecrire: '#1F5FA8', lire: '#8E3A16', decouvrir: '#0E7C79', apprendre: '#23784F', jeux: '#5B3FD6', medias: '#0B6B75', outils: '#4A5268' };
// Les applis de la rubrique que le niveau du permis n'ouvre pas encore (pas les regroupées, pas les logiciels absents).
function grisees(cat) {
  const out = []; const vues = new Set();
  D.catalogue.RUBRIQUES.filter((r) => r.id !== 'style' && r.id !== 'jeux').forEach((r) => r.tuiles.forEach((t) => {
    const k = t.type + ':' + t.ref;
    if (vues.has(k) || t.regroupe || !t.niveau || t.niveau <= niveau() || categorieDe(r.id, t) !== cat) return;
    if (t.type === 'logiciel' && (D.absents || []).includes(t.ref)) return;
    vues.add(k); out.push({ t, k, cat, grise: true });
  }));
  return out;
}
// [{ titre, sous, l: [entrées] }] : les sections de la rubrique, dans l'ordre du catalogue ; une section vide est
// retirée, et une section dont toutes les applis sont grisées aussi si elle en a plus d'une (elle encombrerait).
function sectionsRubrique(cat) {
  const ouvertes = entreesMenu().filter((e) => e.cat === cat);
  const toutes = ouvertes.concat(grisees(cat));
  const parCle = new Map(toutes.map((e) => [e.k, e]));
  const defs = ((D.catalogue.SECTIONS_MENU || {})[cat] || []);
  const rangees = new Set(defs.flatMap((d) => d.tuiles));
  const reste = toutes.filter((e) => !rangees.has(e.k));
  const l = defs.map((d) => ({ titre: d.titre, sous: d.sous, l: d.tuiles.map((k) => parCle.get(k)).filter(Boolean).concat(d.autres ? reste : []) }));
  if (!defs.some((d) => d.autres) && reste.length) l.push({ titre: null, l: reste });
  return l.filter((x) => x.l.length && (x.l.some((e) => !e.grise) || x.l.length === 1));
}
// « Tout » : les rubriques l'une après l'autre, avec leur nom pour titre ; dedans, les applis dans l'ordre des sections,
// sans leurs titres ni les applis grisées (sinon la page devient trop longue).
function sectionsTout() {
  return categoriesMenu().slice(1).map(([id, nom]) => ({ titre: nom, cat: id, l: sectionsRubrique(id).flatMap((x) => x.l.filter((e) => !e.grise)) })).filter((x) => x.l.length);
}
// Une page qui défile doit montrer qu'il y a une suite. Si le bas de la zone tombe juste entre deux sections (rien de
// coupé, la section suivante entièrement cachée), on la raccourcit pour couper la dernière rangée d'icônes visible :
// on voit qu'il y a encore quelque chose dessous (et le fondu du bas, style.css, le souligne).
function montrerSuite(a) {
  a.style.maxHeight = '';
  const H = a.clientHeight; if (!H || a.scrollHeight <= H + 4) return;
  const haut = a.getBoundingClientRect().top;
  const boites = [...a.querySelectorAll('.m-sec-titre, .app')].map((x) => { const r = x.getBoundingClientRect(); return { top: r.top - haut, bas: r.bottom - haut }; });
  if (boites.some((b) => b.top < H - 24 && b.bas > H)) return; // quelque chose dépasse déjà en bas
  const visibles = boites.filter((b) => b.bas <= H); if (!visibles.length) return;
  const der = visibles.reduce((m, b) => b.top > m.top ? b : m);
  a.style.maxHeight = Math.max(160, Math.round(der.top + (der.bas - der.top) * 0.55)) + 'px';
}
function carteGrisee(e) {
  const t = e.t;
  const phrase = `Au niveau ${t.niveau} de ton permis`;
  return `<div class="app grise" data-k="${esc(e.k)}" aria-disabled="true" title="${esc(phrase)}" aria-label="${esc(t.nom + ' : ' + phrase)}">${iconeTuile(t, grandBureau() ? 44 : 56)}<span class="n">${esc(t.nom)}</span><span class="niv" aria-hidden="true">Niveau ${t.niveau}</span></div>`;
}
function paragraphesHtml(sections, cat) {
  return sections.map((x) => {
    const c = COULEURS_CATS[x.cat || cat] || 'var(--encre)';
    const tete = x.titre ? `<h3 class="m-sec-titre" style="color:${c}">${esc(x.titre)}${x.sous ? ` <small>${esc(x.sous)}</small>` : ''}</h3>` : '';
    // Une seule appli sans titre (« Une idée d'activité ») : une bande en largeur, avec ce qu'elle fait.
    const seule = !x.titre && x.l.length === 1 && !x.l[0].grise && !grandBureau() && cat !== 'tout';
    const cartes = x.l.map((e, i) => e.grise ? carteGrisee(e) : carteMenu(e, i, false, grandBureau() ? 44 : seule ? 48 : 56)).join('');
    return `<section class="m-section${seule ? ' m-seule' : ''}" style="--sec:${c}">${tete}<div class="m-grille">${seule ? cartes.replace('<span class="n">', '<span class="m-txt"><span class="n">').replace('</span></button>', `</span><span class="sous">${esc(x.l[0].t.sous || '')}</span></span></button>`) : cartes}</div></section>`;
  }).join('');
}

// Après chaque rendu de l'app : remplir la liste du menu s'il est ouvert.
function apresRenduBureau() { if (S.ecran === 'bureau' && S.menu) menuListe(); else document.body.classList.remove('menu-flocon'); if (typeof apresRenduFenetres === 'function') apresRenduFenetres(); }

// ---------- Personnaliser ----------
function vuePerso() {
  const p = prefs(); const c = compagnonBureau();
  const dessins = (S.docs.creations || []).filter((x) => x.type === 'image').slice(0, 12);
  const tail = tailleBureau();
  return `<div class="section perso">${entete('Personnaliser')}
    <div class="panneau"><h3>Mon compagnon <small>il t’accompagne et te parle</small></h3>
      <div class="tuiles-choix comps">${Object.keys(COMPAGNONS_BUREAU).map((id) => `<button class="${c.neuf && c.id === id ? 'on' : ''}" data-a="bComp" data-id="${id}"><img src="${imgCompagnonBureau('salut', id)}" alt=""><span>${esc(p.noms[id] || (c.atelier && c.id === id ? nomCompagnonBureau() : COMPAGNONS_BUREAU[id]))}</span></button>`).join('')}</div>
      <label class="nom-compa">Son nom : <input class="champ" data-in="nomCompaBureau" maxlength="20" value="${esc(nomCompagnonBureau())}" ${c.neuf ? '' : 'disabled'}></label>
      <div class="rang"><button class="btn doux petit" data-a="basculerFlocon">${S.profil.floconVisible ? 'Le faire taire' : 'Qu’il me parle'}</button></div></div>
    <div class="panneau"><h3>Fond d’écran <small>un paysage, un monde, ta photo ou un de tes dessins</small></h3>
      <div class="fonds-groupes">${fondsParCompagnon().map(([id, l]) => `<div class="fonds-perso"><h4>${esc(COMPAGNONS_BUREAU[id])}</h4><div class="fonds-choix">${l.map((f) => `<button class="paysage ${(Object.hasOwn(FONDS_BUREAU, String(p.fond)) ? p.fond : (p.fond ? '' : FOND_DEFAUT)) === f ? 'on' : ''}" data-a="bFond" data-f="${f}" aria-label="${esc(nomFond(f))}"><img src="${IMG_BUREAU}fonds/mini/${f}.jpg" alt="" loading="lazy" decoding="async"><span>${esc(SAISONS[FONDS_BUREAU[f][1]])}</span></button>`).join('')}</div></div>`).join('')}</div>
      <div class="fonds-perso large"><h4>Les mondes, ta photo, tes dessins</h4><div class="fonds-choix">${(window.FONDS ? FONDS.THEMES : []).map((t) => `<button class="monde ${p.fond === 't:' + t.id ? 'on' : ''}" data-a="bFond" data-f="t:${esc(t.id)}" style="background:${esc(FONDS.apercu(t))}" aria-label="Le monde ${esc(t.nom)}"><span>${esc(t.nom)}</span></button>`).join('')}
      ${S.profil.photoFond ? `<button class="${p.fond === 'photo' ? 'on' : ''}" data-a="bFond" data-f="photo" style="background:${esc(fondCss('photo'))}" aria-label="Ma photo"></button>` : ''}
      ${dessins.map((d) => { const v = 'd:' + d.url; return `<button class="${p.fond === v ? 'on' : ''}" data-a="bFond" data-f="${esc(v)}" style="background:${esc(fondCss(v))}" aria-label="${esc(d.nom)}"></button>`; }).join('')}</div></div>
      <div class="rang"><button class="btn doux petit" data-a="photoFond">Mettre une de mes photos</button>${S.profil.photoFond ? '<button class="btn doux petit" data-a="sansPhoto">Enlever ma photo</button>' : ''}</div>
      ${dessins.length ? '' : '<p class="muet">Tes dessins enregistrés dans « Mes créations » apparaîtront ici : tu pourras les mettre en fond d’écran.</p>'}</div>
    <div class="panneau"><h3>Couleur <small>du menu et des boutons</small></h3>
      <div class="teintes">${TEINTES.map((t) => `<button class="${accentBureau() === t ? 'on' : ''}" data-a="bTeinte" data-t="${t}" style="background:${t}" aria-label="Couleur ${t}"></button>`).join('')}</div></div>
    <div class="panneau"><h3>Autocollants <small>clique pour en coller un sur ton bureau</small></h3>
      <div class="tuiles-choix autos-choix">${AUTOCOLLANTS.map((a) => `<button data-a="bAuto" data-img="${a}"><img src="img/personnages/${a}.png" alt=""></button>`).join('')}</div>
      ${p.autos.length ? `<div class="rang"><span class="muet">${p.autos.length} sur ton bureau. Clique dessus pour l’agrandir, le tourner ou le décoller.</span></div>` : ''}</div>
    <div class="panneau"><h3>Taille des icônes</h3>
      <div class="segm">${[['p', 'Petites'], ['m', 'Moyennes'], ['g', 'Grandes']].map(([k, n]) => `<button class="${tail === k ? 'on' : ''}" data-a="bTaille" data-t="${k}">${n}</button>`).join('')}</div></div>
    <div class="panneau"><h3>Mon portrait <small>choisis-en un, ou dessine le tien</small></h3>
      <div class="portraits-choix">${S.profil.avatar ? `<button class="${portraitChoisi() === 'dessin' ? 'on' : ''}" data-a="bPortrait" data-id="dessin" title="Mon dessin"><img src="${esc(S.profil.avatar)}" alt="Mon dessin"></button>` : ''}${Object.keys(COMPAGNONS_BUREAU).map((id) => `<button class="${portraitChoisi() === id ? 'on' : ''}" data-a="bPortrait" data-id="${id}" title="${esc(COMPAGNONS_BUREAU[id])}"><img src="${imgPortrait(id)}" alt="${esc(COMPAGNONS_BUREAU[id])}"></button>`).join('')}</div>
      <div class="rang" style="align-items:flex-start"><canvas class="toile" id="toile-avatar" width="220" height="220"></canvas><div class="section">${paletteHtml()}<div class="rang"><button class="btn doux petit" data-a="effacerToile" data-id="toile-avatar">Tout effacer</button><button class="btn petit" data-a="garderPortrait">Garder ce portrait</button></div></div></div></div>
    <div class="panneau"><h3>Mes envies <small>elles rangent les catégories du menu</small></h3><div class="rang">${ENVIES.map((e) => `<button class="puce ${S.profil.envies.includes(e.id) ? 'on' : ''}" data-a="basculerEnvie" data-id="${e.id}">${esc(e.texte)}</button>`).join('')}</div></div>
    <p class="muet">Tout est gratuit et à toi : rien à gagner, rien à acheter. Tu peux aussi faire un clic droit sur le bureau.</p>
    <div class="rang fin"><button class="btn doux petit" data-a="espaceParent">Espace parent</button></div>
  </div>`;
}

// ---------- Dessiner : la porte unique du dessin, un seul écran, tout visible d'un coup ----------
// Cinq grandes cartes côte à côte, sans sous-liste : Colorier (Coloriages), Dessin, Peinture, Atelier de peinture
// (selon le permis : ceux qui ne sont pas encore débloqués restent visibles, grisés), Reproduire un modèle (quadrillage).
// Coloriages et Dessin au quadrillage ne sont plus des tuiles du menu (regroupe: 'dessiner', catalogue.js) :
// la recherche, le bureau et la barre des tâches les ouvrent encore directement.
// [logiciel, nom, niveau du permis, ce qu'il fait]
const CHOIX_DESSINER = [
  ['tuxpaint', 'Dessin libre', 1, 'Tux Paint : des formes, des tampons et la « Magie »'],
  ['mypaint', 'Peinture', 2, 'MyPaint : de vrais pinceaux, une grande feuille'],
  ['krita', 'Atelier de peinture', 3, 'Krita : des calques, comme les illustrateurs']
];
function vueDessiner() {
  const n = niveau(); const abs = D.absents || [];
  const tuile = (ref) => D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).find((t) => t.type === 'logiciel' && t.ref === ref);
  const logiciels = CHOIX_DESSINER.map(([ref, nom, niv, quoi]) => {
    const t = tuile(ref); const ouvert = n >= niv; const absent = abs.includes(ref);
    const note = !ouvert ? `Au niveau ${niv} de ton permis` : absent ? 'Pas encore installé : demande à un adulte' : quoi;
    return `<button class="dessiner-carte dessiner-choix ${ouvert && !absent ? '' : 'ferme'}" data-a="dessinerChoix" data-ref="${ref}" ${ouvert && !absent ? '' : 'disabled'}>${t ? iconeTuile(t, 96) : ''}<b>${esc(nom)}</b><span class="muet">${esc(note)}</span></button>`;
  }).join('');
  const porte = (carte, k, icone, titre, quoi) => `<button class="dessiner-carte" data-a="dessinerOuvrir" data-k="${k}" data-carte="${carte}">${imgIcone(icone, 96)}<b>${esc(titre)}</b><span class="muet">${esc(quoi)}</span></button>`;
  return `<div class="section dessiner">${entete('Dessiner')}
    <p class="muet" style="margin:0">Qu’est-ce que tu as envie de faire ?</p>
    <div class="dessiner-cartes">
      ${porte('colorier', 'interne:coloriages', 'colo', 'Colorier', 'Coloriages magiques, mandalas, pixels')}
      ${logiciels}
      ${porte('modele', 'interne:quadrillage', 'quadri', 'Reproduire un modèle', 'Recopier une image case par case')}
    </div>
    <div class="rang"><button class="btn doux petit" data-a="menuOuvrir" data-k="interne:galerie">${L('ouvrir', 16)} Mes dessins</button></div>
    <p class="muet" style="margin:0">Ou sur une feuille, avec tes crayons : l’écran peut attendre.</p></div>`;
}
// Colorier ou Reproduire un modèle : la porte « Dessiner » se referme, l'outil s'ouvre à sa place (pas deux fenêtres).
async function dessinerOuvrir(k) {
  if (!entree(k)) return;
  const f = fenDeCle('interne:dessiner'); if (f) await fenFermer(f);
  await ouvrirEntree(k);
}

// ---------- Raccourcis : épingler au bureau, à la barre, ou retirer (clic droit, à partir du niveau 2) ----------
function retirerDuBureau(i) {
  const p = prefs();
  if (i.ajout) p.bureauAjouts = (p.bureauAjouts || []).filter((k) => k !== i.k);
  else { p.iconesRetirees = Array.isArray(p.iconesRetirees) ? p.iconesRetirees : []; if (!p.iconesRetirees.includes(i.id)) p.iconesRetirees.push(i.id); }
  delete p.icones[i.id]; S.sel = null; sauverBureau(); majIcones();
  parlerBureau('Retirée du bureau. Tu la retrouves toujours dans le menu.');
}
function epinglerCle(action, k) {
  const e = k && entree(k); if (!e) return;
  const p = prefs();
  if (action === 'ouvrirCle') { ouvrirEntree(k); return; }
  if (action === 'barre') {
    const ep = epinglesBarre(); const n = ep.indexOf(k);
    if (n >= 0) ep.splice(n, 1); else { ep.push(k); signalerBureau('epingle'); }
    p.epingles = ep; sauverBureau();
    const c = document.getElementById('taches-centre'); if (c) c.innerHTML = tachesCentreHtml();
    parlerBureau(n >= 0 ? 'Retirée de la barre des tâches.' : 'Épinglée : elle est maintenant dans la barre du bas.');
  }
  if (action === 'bureau') {
    const i = iconesBureau().find((x) => x.k === k);
    if (i) retirerDuBureau(i);
    else {
      const def = ICONES_BUREAU.find((x) => x.k === k);
      if (def) p.iconesRetirees = (p.iconesRetirees || []).filter((x) => x !== def.id);
      else { p.bureauAjouts = Array.isArray(p.bureauAjouts) ? p.bureauAjouts : []; if (!p.bureauAjouts.includes(k)) p.bureauAjouts.push(k); }
      sauverBureau(); majIcones(); parlerBureau('Épinglée sur ton bureau. Tu peux la déplacer où tu veux.');
    }
  }
  if (S.menu) menuListe();
}
// Le clic droit sur une appli du menu ou sur une icône de la barre des tâches.
document.addEventListener('contextmenu', (e) => {
  if (S.ecran !== 'bureau' || S.voile || !e.target.closest) return;
  const b = e.target.closest('#menu [data-a="tuile"], #taches [data-a="tache"]'); if (!b) return;
  e.preventDefault();
  const vieux = document.querySelector('.menu-ctx'); if (vieux) vieux.remove();
  const k = b.dataset.k; if (!k || k.startsWith('cat:') || !entree(k)) return;
  const dansBarre = !!b.closest('#taches');
  // Au niveau 1, le bureau et la barre restent ceux de départ : le clic droit ne propose rien.
  if (!peutEpingler()) return;
  const m = document.createElement('div'); m.className = 'menu-ctx verre';
  const bureauOk = !k.startsWith('bureau:') || k === 'bureau:dessins';
  m.innerHTML = (dansBarre ? '' : `<button data-ctx="ouvrirCle" data-k="${esc(k)}">${L('ouvrir')} Ouvrir</button>`) +
    (bureauOk && !dansBarre ? `<button data-ctx="bureau" data-k="${esc(k)}">${L('epingle')} ${surBureau(k) ? 'Retirer du bureau' : 'Épingler au bureau'}</button>` : '') +
    (k.startsWith('bureau:') ? '' : `<button data-ctx="barre" data-k="${esc(k)}">${L('epingle')} ${epinglesBarre().includes(k) ? 'Retirer de la barre des tâches' : 'Épingler à la barre des tâches'}</button>`);
  if (!m.innerHTML) return;
  const r = b.getBoundingClientRect();
  m.style.left = Math.min(e.clientX, window.innerWidth - 300) + 'px';
  m.style.top = (dansBarre ? Math.max(8, r.top - 12 - 60 * m.children.length) : Math.min(e.clientY, window.innerHeight - HAUT_BARRE - 160)) + 'px';
  document.getElementById('ecran-bureau').appendChild(m);
});

// ======================================================================
// LE COMPAGNON : sa bulle, en bas à gauche, au-dessus de la barre
// ======================================================================
// La bulle part du coin en bas à gauche ; si des icônes sont là (Corbeille, Bricolage…), elle se pousse à leur droite.
function gaucheBulle() {
  if (S.ecran !== 'bureau' || !S.profil) return 10;
  const g = grilleBureau(); const hautZone = window.innerHeight - HAUT_BARRE; const hautBulle = 330; // compagnon et texte
  const sous = iconesVisibles().filter((i) => Y0 + i.r * g.pas + g.pas > hautZone - hautBulle);
  if (!sous.length) return 10;
  return Math.min(window.innerWidth - 420, X0 + (Math.max(...sous.map((i) => i.c)) + 1) * g.pas + 4);
}
function bulleBureauHtml(texte, pose) {
  const c = compagnonBureau();
  const im = c.neuf ? imgCompagnonBureau(pose) : imgCompa(pose === 'reflechit' ? 'reflechir' : pose === 'lit' ? 'lire' : pose, null, 'salut');
  return `<div class="bulle-compa" style="--accent:${esc(accentBureau())};left:${gaucheBulle()}px"><img src="${esc(im)}" alt=""><div class="txt verre"><b>${esc(nomCompagnonBureau())}</b><span>${esc(texte)}</span>${S.notePermis && S.notePermis !== texte ? `<small class="note-permis">${esc(S.notePermis)}</small>` : ''}<button class="chut" data-a="taire">Chut, ${esc(nomCompagnonBureau())}</button></div></div>`;
}
function poseBureau(texte) {
  // Une vraie réussite, décrite (« Une chose de faite », « L'icône est à sa nouvelle place »…).
  if (/^(Une chose de faite|L’icône est à sa nouvelle place|Il est sur ton bureau|Il est revenu|Il est de retour|Ton dessin est en|Ta photo est en|C’est sur|Épinglée|Sans faute|Défi réussi|Une étape|Un livre de plus|Ton portrait est|Ta première est|C’est juste|Exactement|Bien vu|Bienvenue|C’est moi)/.test(texte)) return 'bravo';
  if (/^(Je n|Cette place|Pas cette fois|Presque|Pas grave)/.test(texte) || /pas encore installé|pas réussi/.test(texte)) return 'reflechit';
  if (/pause|yeux/.test(texte)) return 'baille';
  if (/^(Coucou|Salut|On reprend)/.test(texte)) return 'salut';
  if (S.vue && (S.vue.ref === 'carnetLecture' || S.vue.ref === 'journal')) return 'lit';
  return 'montre';
}

// ======================================================================
// ACTIONS
// ======================================================================
Object.assign(A, {
  menuBascule: () => { if (S.menu) { fermerMenu(); } else ouvrirMenu(); },
  menuChercher: () => { if (S.menu) { const q = document.getElementById('q'); if (q) q.focus(); } else ouvrirMenu(null, true); },
  menuCat: (d) => { S.menu.cat = d.id; S.menu.q = ''; if (d.id === 'tout') S.menu.voirTout = true; const q = document.getElementById('q'); if (q) q.value = ''; if (d.id === 'tout') { majMenu(); chargerAujourdhui(); } else { const a = document.getElementById('aujourdhui'); if (a) a.remove(); menuListe(); } },
  menuTous: () => { S.menu.tous = S.menu.filtre ? false : !S.menu.tous; S.menu.filtre = null; S.menu.q = ''; const q = document.getElementById('q'); if (q) q.value = ''; const b = document.getElementById('m-tous'); if (b) { b.textContent = S.menu.tous ? '‹ Retour' : 'Toutes les applis ›'; b.classList.toggle('on', S.menu.tous); } menuListe(); },
  menuOuvrir: (d) => ouvrirEntree(d.k),
  // « Tout afficher » / « ‹ Mes applications » : dans la catégorie « Tout » du menu.
  menuVoirTout: () => { if (!S.menu) return; S.menu.voirTout = !S.menu.voirTout; S.menu.cat = 'tout'; S.menu.q = ''; const q = document.getElementById('q'); if (q) q.value = ''; menuListe(); },
  // « Dessiner » : Colorier, Reproduire un modèle, ou Dessin, Peinture ou Atelier de peinture selon le permis.
  dessinerOuvrir: (d) => dessinerOuvrir(d.k),
  dessinerChoix: (d) => { const c = CHOIX_DESSINER.find((x) => x[0] === d.ref); if (!c || niveau() < c[2]) return; const t = entree('logiciel:' + c[0]); if (t) lancer(t.t); },
  tuile: (d) => { gesteMenu(); return ouvrirEntree(d.k); },
  // L'icône d'une appli ouverte : la fenêtre active se réduit, une autre revient au premier plan.
  tache: (d) => { const f = fenDeCle(d.k); if (!f) return ouvrirEntree(d.k); if (f === fenActive()) return fenReduire(f); if (f.red && f.reduiteParElle) { f.reduiteParElle = false; signalerBureau('fenetre-retrouvee'); } return fenMontrer(f); },
  ouvrirRecent: (d) => ouvrirRecentIdx(Number(d.i), d.tous === '1'),
  ideePenseBete: () => { fermerMenu(); nouveauPostit('L’idée du jour', [[ideeDuJour(), 0]]); },
  fermerOutil: (d) => (d && d.id ? fenFermer(fenTrouver(d.id)) : fermerOutil()),
  compagnonBarre: async () => {
    if (!S.profil.floconVisible) { S.profil.floconVisible = true; await sauverProfil(); }
    A.conseilSuivant();
  },
  bPortrait: (d) => { if (d.id !== 'dessin' && !COMPAGNONS_BUREAU[d.id]) return; prefs().portrait = d.id; sauverBureau(true); render(); dire('Ton portrait est changé.'); },
  bComp: (d) => { const b = prefs(); b.compagnon = d.id; sauverBureau(true); render(); dire('C’est moi qui t’accompagne maintenant.'); $('#mascotte').innerHTML = vueMascotte(); },
  bFond: (d) => {
    prefs().fond = d.f;
    // Un monde de l'atelier : c'est aussi son thème (le fond de l'accueil et de l'atelier).
    if (String(d.f).startsWith('t:')) { S.profil.theme = d.f.slice(2); appliquerFond(); }
    sauverBureau(true); render(); dire(String(d.f).startsWith('d:') ? 'Ton dessin est en fond d’écran.' : d.f === 'photo' ? 'Ta photo est en fond d’écran.' : 'Fond d’écran changé.'); $('#mascotte').innerHTML = vueMascotte();
  },
  bTeinte: (d) => { prefs().accent = d.t; sauverBureau(true); render(); },
  bTaille: (d) => { prefs().taille = d.t; sauverBureau(true); render(); },
  bAuto: (d) => {
    const p = prefs(); if (p.autos.length >= 12) { toast('Douze autocollants, c’est déjà beaucoup : décolles-en un avant d’en ajouter.'); return; }
    p.autos.push({ img: d.img, x: Math.round(330 + Math.random() * Math.max(40, window.innerWidth - 760)), y: Math.round(40 + Math.random() * Math.max(40, window.innerHeight - 420)), t: 130, r: Math.round(Math.random() * 16 - 8) });
    sauverBureau(true); render(); dire('Il est sur ton bureau. Tu peux le déplacer avec la souris.'); $('#mascotte').innerHTML = vueMascotte();
  }
});
const jaiFiniAvantBureau = A.jaiFini;
A.jaiFini = () => { fermerMenu(); return jaiFiniAvantBureau(); };
SAISIES.menuQ = (v) => { if (!S.menu) return; S.menu.q = v; menuListe(); };
SAISIES.nomCompaBureau = (v) => { const c = compagnonBureau(); if (!c.neuf) return; prefs().noms[c.id] = v.trim() ? v.slice(0, 20) : ''; if (!v.trim()) delete prefs().noms[c.id]; sauverBureau(); const p = document.getElementById('pied'); if (p) p.innerHTML = piedHtml(); };

// ---------- gestes sur le bureau : sélection, double-clic, glisser, autocollants ----------
let tir = null;
document.addEventListener('pointerdown', (e) => {
  const zone = e.target.closest && e.target.closest('#bureau-zone'); if (!zone) return;
  if (S.menu) fermerMenu();
  const ctx = document.querySelector('.menu-ctx'); if (ctx && !e.target.closest('.menu-ctx')) ctx.remove();
  if (e.target.closest('.reprendre,.postit,.postit-annuler,.actions-ico,.case-libre,.outils-auto')) return;
  const st = e.target.closest('[data-st]');
  if (st && e.button === 0) { S.sel = null; tir = { st: Number(st.dataset.st), x: e.clientX, y: e.clientY, el: st, bouge: false }; st.setPointerCapture(e.pointerId); return; }
  const ico = e.target.closest('[data-ico]');
  if (!ico) { if (S.sel || S.deplace || S.selAuto != null) { S.sel = null; S.deplace = null; S.selAuto = null; majIcones(); } return; }
  S.selAuto = null;
  if (e.button !== 0) return;
  tir = { id: ico.dataset.ico, x: e.clientX, y: e.clientY, el: ico, bouge: false }; ico.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (!tir) return; const dx = e.clientX - tir.x, dy = e.clientY - tir.y;
  if (!tir.bouge && Math.hypot(dx, dy) < 8) return;
  tir.bouge = true; tir.el.classList.add('glisse');
  tir.el.style.transform = `translate(${dx}px,${dy}px)` + (tir.st !== undefined ? ` rotate(${Number(prefs().autos[tir.st].r) || 0}deg)` : '');
});
document.addEventListener('pointerup', (e) => {
  if (!tir) return; const t = tir; tir = null; const p = prefs();
  if (t.st !== undefined) {
    const a = p.autos[t.st]; if (!a) return;
    if (t.bouge) { a.x = Math.round((Number(a.x) || 0) + e.clientX - t.x); a.y = Math.round((Number(a.y) || 0) + e.clientY - t.y); S.selAuto = null; sauverBureau(); } else S.selAuto = S.selAuto === t.st ? null : t.st;
    majIcones(); return;
  }
  if (t.bouge) {
    const g = grilleBureau(); const r = document.getElementById('bureau-zone').getBoundingClientRect();
    const c = Math.max(0, Math.min(g.colonnes - 1, Math.round((e.clientX - r.left - X0 - g.iw / 2) / g.pas))), ro = Math.max(0, Math.min(g.lignes - 1, Math.round((e.clientY - r.top - Y0 - g.iw / 2) / g.pas)));
    if (caseLibre(c, ro, t.id)) { p.icones[t.id] = [c, ro]; sauverBureau(); dire('L’icône est à sa nouvelle place.'); signalerBureau('icone-rangee'); } else dire('Cette place est prise : pose-la sur une place vide.');
    S.sel = null; majIcones(); $('#mascotte').innerHTML = vueMascotte(); return;
  }
  const m = Date.now();
  if (S.sel === t.id && m - (S.clicIco || 0) < 500) { S.clicIco = 0; ouvrirIcone(t.id); return; }
  S.clicIco = m; S.sel = t.id; majIcones();
});
function ouvrirIcone(id) { const i = icoTrouver(id); S.sel = null; S.deplace = null; if (i) ouvrirEntree(i.k); }
document.addEventListener('click', (e) => {
  if (!e.target.closest) return;
  const sa = e.target.closest('[data-sa]');
  if (sa) {
    const p = prefs(); const a = p.autos[S.selAuto]; if (!a) return; const k = sa.dataset.sa;
    const t0 = Number(a.t) || 130, r0 = Number(a.r) || 0;
    if (k === 'plus') a.t = Math.min(320, t0 + 24); if (k === 'moins') a.t = Math.max(70, t0 - 24); if (k === 'tourne') a.r = (r0 + 15) % 360;
    if (k === 'retire') { p.autos.splice(S.selAuto, 1); S.selAuto = null; dire('Décollé. Tu en retrouves d’autres dans Personnaliser.'); $('#mascotte').innerHTML = vueMascotte(); }
    sauverBureau(); majIcones(); return;
  }
  const o = e.target.closest('[data-ouvrir]'); if (o) { ouvrirIcone(o.dataset.ouvrir); return; }
  const dp = e.target.closest('[data-deplacer]'); if (dp) { S.deplace = dp.dataset.deplacer; majIcones(); dire('Clique sur une place en pointillés pour y poser l’icône.'); $('#mascotte').innerHTML = vueMascotte(); return; }
  const cs = e.target.closest('[data-case]');
  if (cs) { const [c, r] = cs.dataset.case.split(',').map(Number); prefs().icones[S.deplace] = [c, r]; S.deplace = null; S.sel = null; sauverBureau(); majIcones(); dire('L’icône est à sa nouvelle place.'); $('#mascotte').innerHTML = vueMascotte(); signalerBureau('icone-rangee'); return; }
  const pd = e.target.closest('[data-pdel]'); if (pd) { enleverPostit(Number(pd.dataset.pdel)); return; }
  if (e.target.closest('[data-pannuler]')) { annulerPostit(); return; }
  // Menu contextuel
  const cx = e.target.closest('[data-ctx]');
  const menu = document.querySelector('.menu-ctx');
  if (cx) { menu.remove(); actionCtx(cx.dataset.ctx, cx.dataset.id, cx.dataset.k); return; }
  if (menu && !e.target.closest('.menu-ctx')) menu.remove();
  // Un clic hors du menu Flocon le ferme ; un bouton du menu qui ouvre quelque chose aussi (« Aujourd'hui »…).
  if (S.menu && !e.target.closest('#menu,#demarrer,#loupe,#voile,.voile,#visite-bureau')) fermerMenu();
  const act = e.target.closest('#menu [data-a]');
  if (S.menu && act && !['menuCat', 'menuTous', 'menuVoirTout'].includes(act.dataset.a)) fermerMenu();
});
document.addEventListener('change', (e) => {
  const c = e.target.closest && e.target.closest('[data-pc]'); if (!c) return;
  const [i, j] = c.dataset.pc.split(',').map(Number); const p = prefs().postits[i]; if (!p || !p.items[j]) return;
  p.items[j][1] = c.checked ? 1 : 0; sauverBureau(); majDroite();
  if (c.checked) { { const reste = Array.isArray(p.items) ? p.items.filter((x) => !x[1]).length : 0; dire('Une chose de faite.' + (reste ? ` Plus que ${reste}.` : '')); } $('#mascotte').innerHTML = vueMascotte(); }
});
document.addEventListener('input', (e) => {
  const t = e.target.closest && e.target.closest('[data-ptxt]'); if (!t) return;
  const p = prefs().postits[Number(t.dataset.ptxt)]; if (p) { p.libre = t.value; sauverBureau(); }
});
document.addEventListener('contextmenu', (e) => {
  if (S.ecran !== 'bureau' || S.voile || !e.target.closest || !e.target.closest('#bureau-zone')) return;
  if (e.target.closest('textarea,input')) return;
  e.preventDefault(); if (S.menu) fermerMenu();
  const vieux = document.querySelector('.menu-ctx'); if (vieux) vieux.remove();
  const ico = e.target.closest('[data-ico]'); const m = document.createElement('div'); m.className = 'menu-ctx verre';
  if (ico) {
    const id = ico.dataset.ico; const i = icoTrouver(id); S.sel = id; majIcones();
    const ep = epinglesBarre();
    m.innerHTML = `<button data-ctx="ouvrir" data-id="${esc(id)}">${L('ouvrir')} Ouvrir</button><button data-ctx="deplacer" data-id="${esc(id)}">${L('deplacer')} Déplacer</button>${i.k.startsWith('bureau:') ? '' : `<button data-ctx="epingler" data-id="${esc(id)}">${L('epingle')} ${ep.includes(i.k) ? 'Retirer de' : 'Épingler à'} la barre des tâches</button>`}${peutEpingler() && i.k !== 'bureau:corbeille' ? `<button data-ctx="retirerBureau" data-id="${esc(id)}">${L('poubelle')} Retirer du bureau</button>` : ''}`;
  } else m.innerHTML = `<button data-ctx="perso">${L('perso')} Personnaliser</button><button data-ctx="postit">${L('note')} Nouveau pense-bête</button><button data-ctx="ranger">${L('ranger')} Ranger mes icônes</button>`;
  m.style.left = Math.min(e.clientX, window.innerWidth - 300) + 'px'; m.style.top = Math.min(e.clientY, window.innerHeight - HAUT_BARRE - 160) + 'px';
  document.getElementById('ecran-bureau').appendChild(m);
});
function actionCtx(k, id, cle) {
  const p = prefs();
  if (['barre', 'bureau', 'ouvrirCle'].includes(k)) { epinglerCle(k, cle); return; }
  signalerBureau('clic-droit');
  if (k === 'ouvrir') ouvrirIcone(id);
  if (k === 'deplacer') { S.deplace = id; majIcones(); dire('Clique sur une place en pointillés pour y poser l’icône.'); $('#mascotte').innerHTML = vueMascotte(); }
  if (k === 'epingler') {
    const i = icoTrouver(id); const ep = epinglesBarre(); const n = ep.indexOf(i.k);
    if (n >= 0) ep.splice(n, 1); else { ep.push(i.k); signalerBureau('epingle'); } p.epingles = ep; sauverBureau();
    const c = document.getElementById('taches-centre'); if (c) c.innerHTML = tachesCentreHtml();
    dire(n >= 0 ? 'Retirée de la barre des tâches.' : 'Épinglée : elle est maintenant dans la barre du bas.'); $('#mascotte').innerHTML = vueMascotte();
  }
  if (k === 'retirerBureau') { const i = icoTrouver(id); if (i) retirerDuBureau(i); }
  if (k === 'ranger') { const g = grilleBureau(); iconesVisibles().forEach((i, n) => { p.icones[i.id] = [Math.floor(n / g.lignes), n % g.lignes]; }); sauverBureau(); majIcones(); }
  if (k === 'perso') ouvrirEntree('bureau:perso');
  if (k === 'postit') nouveauPostit();
}
document.addEventListener('keydown', (e) => {
  if (S.ecran !== 'bureau' || S.voile || S.premiere) return;
  if (e.key === 'Meta' || (e.key === 'Escape' && e.ctrlKey)) { e.preventDefault(); A.menuBascule(); return; }
  if (e.key === 'Escape' && S.menu) { fermerMenu(); return; }
  if (e.key === 'Escape' && (S.deplace || S.sel)) { S.deplace = null; S.sel = null; majIcones(); return; }
  if (e.key === 'Enter' && S.menu && e.target && e.target.id === 'q') { const c = document.querySelector('#m-apps .m-crea .mrep'); if (c && document.getElementById('m-titre').textContent === 'Dans tes créations :') { c.click(); return; } const p = (S.menuListe || [])[0]; if (p && S.menuTrouve) { gesteMenu(); ouvrirEntree(p.k); } else if (p) parlerBureau('Je n’ai pas trouvé exactement. Regarde mes idées, et clique sur celle que tu veux.'); }
});
window.addEventListener('resize', () => { if (S.ecran === 'bureau') majIcones(); });
// L'heure de la barre des tâches.
setInterval(() => { const h = document.getElementById('heure-barre'); if (h) h.innerHTML = heureHtml(); }, 20000);
