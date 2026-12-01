'use strict';
/* Les fenêtres du bureau, comme sur Windows 11 : barre de titre (icône, nom, Réduire, Agrandir, Fermer, chacun avec
   son mot écrit dessous), déplacement par la barre de titre, coin pour changer la taille, double-clic = agrandir,
   icône de la barre des tâches = réduire, restaurer, mettre au premier plan.

   Les règles suivent le permis :
   - niveau 1 : une seule fenêtre, toujours en grand, ni déplacée ni redimensionnée (le compagnon le dit doucement) ;
   - niveau 2 : une seule fenêtre à la fois, déplaçable et redimensionnable ; en ouvrir une autre range la précédente
     dans la barre du bas, sans rien perdre ;
   - niveau 3 et plus : plusieurs fenêtres.

   Un seul outil de Flocon est « vivant » à la fois (S.vue, comme avant). Un outil qu'on range ou qu'on laisse
   derrière une autre appli est « garé » : sa fenêtre garde son aperçu figé, et il revient tel quel d'un clic.
   - Les outils dont tout l'état est dans S.vue et dans leur module (BD, textes, histoires, 3D, coloriages, film…)
     sont mis en pause : on coupe la caméra, le micro et la lecture, on garde S.vue, on le remet en revenant.
   - Les autres (Mes mains et sa pause, clavier, révisions, école) sont fermés par leur propre retour (qui enregistre
     et coupe tout), puis rouverts au même endroit.
   Caméra et micro ne tournent jamais dans une fenêtre réduite ou cachée : c'est le choix le plus sûr. Le studio de
   film rallume sa caméra tout seul en revenant (il le fait à chaque affichage) ; les autres outils la laissent
   éteinte jusqu'à ce qu'elle reclique sur « Photo ».
   L'explorateur (« Mes dessins », explorateur.js) et le site web (#site, une webview qui ne doit jamais être
   recréée) sont des fenêtres vivantes à part, qui peuvent rester ouvertes à côté d'un outil.

   PROTECTION À LA FERMETURE : « Tu veux garder ton travail ? »
   Un outil qui peut perdre du travail le déclare, d'une de ces deux façons (toutes deux facultatives) :
   1. window.PROTECTIONS[ref] = { aSauver: () => true si du travail n'est pas enregistré,
                                  enregistrer: async () => l'enregistre (rendre false si ça a échoué) }
      ref est celui de S.vue.ref (par exemple PROTECTIONS.bd = { … } dans bd.js) ;
   2. ou le drapeau S.travailNonEnregistre : true dès que l'enfant a fait quelque chose de non enregistré (ou un objet
      { enregistrer: async () => … }), remis à null quand c'est enregistré.
   Quand elle clique sur la croix (Fermer) d'une fenêtre dont l'outil a du travail non enregistré, Flocon demande
   « Tu veux garder ton travail ? » : Enregistrer (enregistre puis ferme ; si l'enregistrement échoue, ou si l'outil
   n'a pas donné de fonction pour enregistrer, la fenêtre reste ouverte et le compagnon dit quoi faire),
   Ne pas enregistrer (ferme sans enregistrer), Annuler (rien ne change). Échap = Annuler.
   Une fenêtre rangée (garée) garde son drapeau avec elle ; la fermer pose la même question (Enregistrer la fait
   revenir d'abord). Le drapeau est effacé quand la fenêtre se ferme. Rien n'est demandé si l'outil ne déclare rien. */
/* global S, D, A, $, esc, ic, render, niveau, dire, vueMascotte, entree, iconeTuile, imgIcone, cleOuverte, vueInterne, fermerOutil,
   ouvrirVue, fermerSite, fermerMenu, signalerBureau, fenetresCoteACote, HAUT_BARRE, sauverToutDeSuite, tachesCentreHtml, vueExplo, nomExplo, ICONES_DESSINEES, toast,
   arreterTout, couperCamBD, coldCouperCam, histCouperCam, qdCamCouper, couperCamMains, pxArreterApercu, FILM, BD, COLD, HIST, QD, MAINS */

// Ces outils supposent le plein écran (caméra, grande toile, 3D) : au niveau 2 et plus, ils s'ouvrent agrandis d'office.
const OUTILS_EN_GRAND = ['animation', 'cubes', 'bd', 'coloriages', 'quadrillage', 'histoires', 'mains', 'clavier', 'ecole'];
// Mis en pause (S.vue gardé) plutôt que fermés quand on les range : tout leur état est dans S.vue et dans leur module.
const OUTILS_EN_PAUSE = ['courrier', 'dessiner', 'bd', 'cahier', 'histoires', 'cubes', 'coloriages', 'quadrillage', 'animation', 'journal', 'carnetLecture', 'pourquoi', 'agenda', 'exposes', 'perso', 'permis', 'semaine', 'idee', 'projet', 'photos', 'musique', 'livresAudio', 'films', 'minuteur', 'dossiers', 'fiches', 'ecrans'];
const HAUT_TITRE = 54;

function fenEtat() { if (!S.fen) S.fen = { l: [], n: 0 }; return S.fen; }
function fenReinit() { S.fen = { l: [], n: 0 }; S.explo = null; S.travailNonEnregistre = null; const s = document.getElementById('site'); if (s) s.classList.remove('fen-site', 'cache-fen', 'max'); }
const fenTrouver = (id) => fenEtat().l.find((f) => f.id === id);
const fenVivante = () => fenEtat().l.find((f) => f.type === 'outil' && f.vivant);
const fenSite = () => fenTrouver('site');
const fenExplo = () => fenTrouver('explo');
// La fenêtre active : la plus haute qui n'est pas réduite (la liste est rangée du fond vers le premier plan).
function fenActive() { const l = fenEtat().l.filter((f) => !f.red); return l[l.length - 1] || null; }
function fenAuDessus(f) { const l = fenEtat().l; const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); l.push(f); }
function fenRetirer(f) { const l = fenEtat().l; const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }
const fenMax = (f) => niveau() === 1 || !!f.max;
const cleFen = (f) => f.type === 'explo' ? 'bureau:dessins' : f.k;
const fenDeCle = (k) => fenEtat().l.find((f) => cleFen(f) === k) || null;

// Le nom et l'icône d'une clé (menu, catalogue, projet, site).
function infoCle(k, f) {
  if (f && f.type === 'explo') return { nom: nomExplo(), icone: (t) => imgIcone(S.explo && S.explo.dossier === 'corbeille' ? 'corbeille' : 'dossier', t) };
  const e = k && entree(k);
  if (e) return { nom: e.t.nom, icone: (t) => iconeTuile(e.t, t), couleur: e.t.couleur };
  const [type, ref] = String(k || '').split(':');
  if (type === 'projet' && D.catalogue.PROJETS[ref]) return { nom: D.catalogue.PROJETS[ref].titre, icone: (t) => imgIcone('dossier', t) };
  const t = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).find((x) => x.type === type && x.ref === ref);
  if (t) return { nom: t.nom, icone: (n) => iconeTuile(t, n), couleur: t.couleur };
  if (type === 'site') return { nom: (f && f.nom) || 'Site', icone: (n) => iconeTuile({ couleur: '#2B7BD6', icone: D.catalogue.ICONES.globe || D.catalogue.ICONES.livre }, n) };
  return { nom: ref || 'Flocon', icone: (n) => imgIcone('dossier', n) };
}

// Une nouvelle fenêtre, en cascade (au niveau 1 elle sera de toute façon en grand).
function fenNouvelle(type, k, id) {
  const e = fenEtat(); const W = window.innerWidth, H = window.innerHeight - HAUT_BARRE;
  const n = e.l.filter((f) => !f.red).length;
  const taille = type === 'site' ? [Math.min(1200, W - 80), H - 40] : type === 'explo' ? [Math.min(920, W - 140), Math.min(620, H - 70)] : [Math.min(1000, W - 120), Math.min(700, H - 60)];
  const w = Math.max(420, taille[0]), h = Math.max(300, taille[1]);
  const f = { id: id || ('f' + (++e.n)), type, k, w, h, x: Math.max(0, Math.round((W - w) / 2) + (n % 5) * 34 - 34), y: Math.max(0, 18 + (n % 5) * 30), max: type === 'outil' && OUTILS_EN_GRAND.includes(String(k).split(':')[1]), red: false, neuve: true };
  e.l.push(f); return f;
}

// À chaque rendu : la fenêtre de l'outil vivant suit S.vue (ouverte, renommée, fermée), d'où qu'il ait été ouvert
// (menu, « Aujourd'hui », « Reprendre », lien d'un autre outil).
function syncFenetres() {
  const e = fenEtat(); let f = fenVivante();
  if (e.rangement) return;
  if (S.vue) {
    const k = cleOuverte();
    if (!f) {
      f = fenNouvelle('outil', k); f.vivant = true;
      // Ouverte sans passer par le menu : les règles du permis s'appliquent quand même.
      e.l.filter((x) => x !== f && !x.red).forEach((x) => {
        if (niveau() === 1) { if (x.type === 'site') fermerSite(); else fenRetirer(x); } else if (niveau() === 2) { x.red = true; if (x.type === 'site') siteSon(false); }
      });
    }
    if (f.k !== k) { f.k = k; e.l.filter((x) => x !== f && x.type === 'outil' && x.k === k).forEach(fenRetirer); }
  } else if (f) fenRetirer(f);
}

// ---------- rendu ----------
function fenetresHtml() {
  syncFenetres();
  const act = fenActive();
  const h = fenEtat().l.map((f, i) => fenHtml(f, i, f === act)).join('');
  return `<div id="fenetres">${h}</div>`;
}
const BTN_TITRE = {
  reduire: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  agrandir: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  retrecir: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="4" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 8V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
  fermer: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
};
function titreFenHtml(f) {
  const info = infoCle(cleFen(f), f); const max = fenMax(f);
  return `<div class="fen-titre" data-barre="${esc(f.id)}">${info.icone(30)}<b>${esc(info.nom)}</b><span class="fen-ctl">
    <button data-a="fenReduire" data-id="${esc(f.id)}" title="Réduire : la cacher dans la barre du bas">${BTN_TITRE.reduire}<small>Réduire</small></button>
    <button data-a="fenAgrandir" data-id="${esc(f.id)}" ${niveau() === 1 ? 'disabled title="Au niveau 1, les fenêtres restent en grand"' : `title="${max ? 'La remettre plus petite' : 'L’agrandir'}"`}>${max ? BTN_TITRE.retrecir : BTN_TITRE.agrandir}<small>${max ? 'Plus petit' : 'Agrandir'}</small></button>
    <button class="x" data-a="fermerOutil" data-id="${esc(f.id)}" title="Fermer">${BTN_TITRE.fermer}<small>Fermer</small></button></span></div>`;
}
function fenHtml(f, i, actif) {
  if (f.type === 'site' && actif) return ''; // le site lui-même (#site) est au premier plan
  const max = fenMax(f);
  let corps, classe = '';
  if (f.type === 'outil') {
    if (f.vivant) corps = S.vue ? vueInterne() : '';
    else { classe = 'garee'; corps = `<div class="apercu" inert>${f.apercu || ''}</div><div class="reprendre-fen"><span>${esc(infoCle(f.k).nom)}</span>Clique pour continuer</div>`; }
  } else if (f.type === 'explo') { classe = 'sans-marge'; corps = vueExplo(); } else { classe = 'garee'; corps = `<div class="apercu site-apercu" inert>${f.capture ? `<img src="${esc(f.capture)}" alt="">` : ''}</div><div class="reprendre-fen"><span>${esc(f.nom || 'Site')}</span>Clique pour continuer</div>`; }
  const st = max ? `z-index:${i + 1}` : `left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px;z-index:${i + 1}`;
  const cls = `fen ${max ? 'max' : ''} ${f.red ? 'cache' : ''} ${actif ? 'active' : ''} ${f.neuve ? 'ouvre' : ''}`;
  f.neuve = false;
  return `<section class="${cls}" data-fen="${esc(f.id)}" data-type="${f.type}" data-k="${esc(cleFen(f))}" style="${st}" aria-label="${esc(infoCle(cleFen(f), f).nom)}">${titreFenHtml(f)}<div class="contenu ${classe}">${corps}</div>${niveau() >= 2 && !max ? `<div class="poignee" data-poignee="${esc(f.id)}" title="Tirer pour changer la taille"></div>` : ''}</section>`;
}
// Sans tout redessiner (un outil vivant garde sa toile) : l'ordre des fenêtres et la barre des tâches.
function majOrdre() {
  const act = fenActive();
  fenEtat().l.forEach((f, i) => { const el = document.querySelector(`.fen[data-fen="${f.id}"]`); if (el) { el.style.zIndex = i + 1; el.classList.toggle('active', f === act); el.classList.toggle('cache', !!f.red); } });
  majBarre(); placerSite();
}
function majBarre() { const c = document.getElementById('taches-centre'); if (c) c.innerHTML = tachesCentreHtml(); }
function apresRenduFenetres() { placerSite(); majTitreSite(); }

// ---------- le site : #site est posé à la place de sa fenêtre quand c'est elle qui est au premier plan ----------
function placerSite() {
  const s = document.getElementById('site'); if (!s) return;
  const f = fenSite();
  if (!f || S.ecran !== 'bureau') { s.classList.remove('fen-site', 'cache-fen', 'max'); s.style.left = s.style.top = s.style.width = s.style.height = ''; return; }
  s.classList.add('fen-site');
  s.classList.toggle('cache-fen', f.red || fenActive() !== f);
  const max = fenMax(f); const H = window.innerHeight - HAUT_BARRE;
  s.classList.toggle('max', max);
  if (max) Object.assign(s.style, { left: '0px', top: '0px', width: window.innerWidth + 'px', height: H + 'px' });
  else Object.assign(s.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: Math.max(HAUT_TITRE + 60, Math.min(f.h, H - f.y)) + 'px' });
}
// Sa barre de titre (le bouton Agrandir change avec le niveau et la taille).
function majTitreSite() { const f = fenSite(); const t = document.querySelector('#site .fen-titre'); if (f && t) t.outerHTML = titreFenHtml(f); }
// Un site réduit ou caché se tait (une musique de Song Maker ne continue pas toute seule).
function siteSon(on) { const w = document.getElementById('vue-site'); try { if (w) w.setAudioMuted(!on); } catch (e) { /* pas encore prêt */ } }
async function capturerSite() {
  const f = fenSite(); const w = document.getElementById('vue-site'); if (!f || !w) return;
  try { const im = await w.capturePage(); f.capture = im.toDataURL(); } catch (e) { /* pas d'aperçu : la fenêtre reste lisible */ }
}
// Appelé par ouvrirSite (app.js) : la fenêtre du site, au premier plan.
function fenSiteOuvert(nom, cle) {
  if (S.ecran !== 'bureau') return '';
  let f = fenSite();
  if (!f) { f = fenNouvelle('site', cle, 'site'); if (niveau() === 1) f.max = true; }
  f.k = cle; f.nom = nom; f.red = false; f.capture = null; fenAuDessus(f);
  setTimeout(() => { majOrdre(); siteSon(true); const el = document.querySelector('.fen[data-fen="site"]'); if (el) el.remove(); }, 0);
  return titreFenHtml(f);
}
// Appelé par fermerSite (app.js).
function fenSiteFerme() {
  const f = fenSite(); if (!f) return;
  fenRetirer(f); const el = document.querySelector('.fen[data-fen="site"]'); if (el) el.remove();
  majOrdre();
}

// ---------- garer, reprendre, réduire, fermer ----------
const cameraAllumee = () => !!((typeof FILM !== 'undefined' && FILM.flux) || (typeof BD !== 'undefined' && BD.cam) || (typeof COLD !== 'undefined' && COLD.cam) || (typeof HIST !== 'undefined' && HIST.cam) || (typeof QD !== 'undefined' && QD.cam) || (typeof MAINS !== 'undefined' && MAINS.flux));
// Caméra, micro, lecture : tout s'arrête quand l'outil n'est plus à l'écran.
function couperAppareils() {
  const essai = (fn) => { try { fn(); } catch (e) { /* outil pas chargé */ } };
  if (S.vue && S.vue.ref === 'animation') essai(() => arreterTout());
  essai(() => filmCouperVoix());
  essai(() => couperCamBD()); essai(() => coldCouperCam()); essai(() => histCouperCam()); essai(() => qdCamCouper()); essai(() => pxArreterApercu());
}
// Un instantané figé de la fenêtre (toiles en images, sans aucun crochet : rien n'y est cliquable).
function apercuDe(f) {
  const el = document.querySelector(`.fen[data-fen="${f.id}"] .contenu`); if (!el) return '';
  const c = el.cloneNode(true);
  const toiles = el.querySelectorAll('canvas'); c.querySelectorAll('canvas').forEach((x, i) => {
    const im = document.createElement('img'); const r = toiles[i].getBoundingClientRect();
    try { im.src = toiles[i].toDataURL('image/png'); } catch (e) { /* toile protégée */ }
    im.className = x.className; im.style.width = r.width + 'px'; im.style.height = r.height + 'px'; x.replaceWith(im);
  });
  const champs = el.querySelectorAll('input,textarea'); c.querySelectorAll('input,textarea').forEach((x, i) => { if (x.tagName === 'TEXTAREA') x.textContent = champs[i].value; else x.setAttribute('value', champs[i].value); });
  c.querySelectorAll('video,audio,webview,iframe,script,object').forEach((x) => x.remove());
  c.querySelectorAll('*').forEach((x) => { [...x.attributes].forEach((a) => { if (a.name === 'id' || a.name === 'name' || a.name === 'for' || a.name.startsWith('data-') || a.name.startsWith('on')) x.removeAttribute(a.name); }); });
  return c.innerHTML;
}
function repriseDe(v) { return v ? { ref: v.ref, fichier: v.fichier, id: v.id } : null; }
// Ranger l'outil vivant (réduit, ou laissé derrière en aperçu au niveau 3).
async function garer(f, reduite) {
  if (!f || !f.vivant) return;
  // Ce qui attendait d'être enregistré (texte, notes) part tout de suite : on change de fenêtre.
  if (typeof sauverToutDeSuite === 'function') await sauverToutDeSuite();
  const v = S.vue;
  // Son travail non enregistré part avec elle (voir « Protection à la fermeture », en tête du fichier).
  f.aGarder = !!(v && OUTILS_EN_PAUSE.includes(v.ref) && travailNonEnregistre()); f.drapeau = S.travailNonEnregistre || null; S.travailNonEnregistre = null;
  f.apercu = reduite ? '' : apercuDe(f);
  f.vivant = false; f.red = !!reduite;
  if (v && OUTILS_EN_PAUSE.includes(v.ref)) { couperAppareils(); f.vue = v; f.reprise = null; S.vue = null; render(); return; }
  f.vue = null; f.reprise = repriseDe(v);
  fenEtat().rangement = true;
  try { await fermerOutil(); } finally { fenEtat().rangement = false; }
  render();
}
// Rouvrir un document dans son outil (explorateur, « Reprendre », retour d'un outil garé).
async function reouvrir(o) {
  if (!o) return;
  if (o.ref === 'projet') { S.vue = { ref: 'projet', id: o.id }; render(); return; }
  await ouvrirVue(o.ref);
  if (o.fichier && o.ref === 'bd' && A.bdOuvrir) A.bdOuvrir({ f: o.fichier });
  else if (o.fichier && o.ref === 'cahier') A.ouvrirTexte({ f: o.fichier });
  else if (o.fichier && o.ref === 'histoires' && A.hOuvrir) A.hOuvrir({ f: o.fichier });
  else if (o.fichier && o.ref === 'cubes' && A.cOuvrir) A.cOuvrir({ f: o.fichier });
  else if (o.fichier && o.ref === 'exposes' && A.ouvrirExpose) A.ouvrirExpose({ f: o.fichier });
  else if (o.id && o.ref === 'animation' && A.filmOuvrir) await A.filmOuvrir({ id: o.id });
}
// Faire de la place avant de montrer une fenêtre (ou d'en ouvrir une nouvelle, garder = null), selon le permis.
async function fairePlace(garder, type) {
  effacerBulle();
  const n = niveau(); const rangees = [];
  const l = fenEtat().l.slice().sort((a, b) => (b.vivant ? 1 : 0) - (a.vivant ? 1 : 0)); // l'outil vivant d'abord
  for (const x of l) {
    if (x === garder || !fenEtat().l.includes(x)) continue;
    if (n >= 3) { if (type === 'outil' && x.type === 'outil' && x.vivant) await garer(x, false); continue; }
    // Niveau 1 : la fenêtre visible se ferme ; celles rangées dans la barre (un niveau qui a baissé) y restent.
    if (n === 1) { if (!x.red) await fenFermer(x); continue; }
    if (x.red) continue;
    if (x.type === 'outil' && x.vivant) await garer(x, true); else { x.red = true; if (x.type === 'site') siteSon(false); }
    rangees.push(x);
  }
  if (rangees.length) parler(`Une fenêtre à la fois pour l’instant : j’ai rangé « ${infoCle(cleFen(rangees[0]), rangees[0]).nom} » dans la barre du bas. Rien n’est perdu.`);
}
// Une fenêtre s'ouvre ou passe au premier plan : la bulle d'avant ne doit pas la recouvrir (la liste des missions de « Mon permis »).
function effacerBulle() {
  if (!S.bulle && !S.notePermis) return;
  S.bulle = null; S.notePermis = null; if (typeof dire === 'function') clearTimeout(dire.t);
  const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte();
}
function parler(t) { dire(t); const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte(); }
async function fenMontrer(f) {
  if (!f) return;
  if (S.menu) fermerMenu();
  effacerBulle();
  const garee = f.type === 'outil' && !f.vivant;
  if (f.red || garee) await fairePlace(f, f.type);
  if (!fenEtat().l.includes(f)) return;
  if (fenActive() && fenActive().type === 'site' && f.type !== 'site') await capturerSite();
  f.red = false; f.reduiteParElle = false; fenAuDessus(f);
  if (f.type === 'site') siteSon(true);
  if (garee) {
    f.vivant = true; f.apercu = '';
    if (f.drapeau) S.travailNonEnregistre = f.drapeau;
    f.drapeau = null; f.aGarder = false;
    if (f.vue) { const v = f.vue; f.vue = null; S.vue = v; render(); } else { const r = f.reprise; f.reprise = null; await reouvrir(r); }
    return;
  }
  render();
}
// Réduite par elle (bouton « Réduire » ou icône de la barre) : la retrouver par la barre est une mission du permis.
async function fenReduire(f) {
  if (!f) return;
  f.reduiteParElle = true; if (typeof signalerBureau === 'function') signalerBureau('fenetre-reduite');
  const cam = f.vivant && cameraAllumee();
  if (f.type === 'outil' && f.vivant) await garer(f, true);
  else { if (f.type === 'site') siteSon(false); f.red = true; render(); }
  parler(cam ? 'Elle est cachée dans la barre du bas, et j’ai éteint la caméra. Clique sur son icône pour la retrouver.' : 'Elle est cachée dans la barre du bas. Clique sur son icône pour la retrouver.');
}
// ---------- protection à la fermeture (voir en tête du fichier) ----------
window.PROTECTIONS = window.PROTECTIONS || {};
// Ce que l'outil vivant déclare : null (rien à garder) ou { enregistrer } (la fonction peut manquer).
function travailNonEnregistre() {
  const v = S.vue; const p = v && window.PROTECTIONS[v.ref];
  try { if (p && typeof p.aSauver === 'function' && p.aSauver()) return { enregistrer: typeof p.enregistrer === 'function' ? p.enregistrer : null }; } catch (e) { /* un outil qui plante ne bloque pas la fermeture */ }
  const d = S.travailNonEnregistre;
  if (d) return { enregistrer: typeof d === 'object' && typeof d.enregistrer === 'function' ? d.enregistrer : null };
  return null;
}
// La question, dans une petite fenêtre au-dessus de tout : rend 'oui', 'non' ou 'annuler'.
function demanderGarder(nom) {
  return new Promise((fini) => {
    const vieux = document.querySelector('.dialogue-garder'); if (vieux) vieux.remove();
    const d = document.createElement('div'); d.className = 'dialogue-garder';
    d.innerHTML = `<div class="carte verre" role="alertdialog" aria-modal="true" aria-labelledby="garder-titre"><h3 id="garder-titre">Tu veux garder ton travail ?</h3>
      <p class="muet">${esc(nom)} : ce que tu as fait n’est pas encore enregistré.</p>
      <div class="rang"><button class="btn" data-garder="oui">Enregistrer</button><button class="btn doux" data-garder="non">Ne pas enregistrer</button><button class="btn doux" data-garder="annuler">Annuler</button></div></div>`;
    const fin = (r) => { document.removeEventListener('keydown', touche, true); d.remove(); fini(r); };
    const touche = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fin('annuler'); } };
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-garder]'); if (b) { e.stopPropagation(); fin(b.dataset.garder); } else if (e.target === d) fin('annuler'); });
    document.addEventListener('keydown', touche, true);
    (document.getElementById('ecran-bureau') || document.body).appendChild(d);
    const b = d.querySelector('[data-garder="oui"]'); if (b) b.focus();
  });
}
// Avant de fermer la fenêtre d'un outil : true = on peut fermer, false = elle reste ouverte.
async function accordFermeture(f) {
  if (f.type !== 'outil') return true;
  const t = f.vivant ? travailNonEnregistre() : (f.aGarder || f.drapeau ? {} : null);
  if (!t) return true;
  const r = await demanderGarder(infoCle(cleFen(f), f).nom);
  if (r === 'annuler') return false;
  if (r === 'non') { if (f.vivant) S.travailNonEnregistre = null; return true; }
  // Enregistrer : une fenêtre rangée revient d'abord, puis l'outil enregistre.
  if (!f.vivant) { await fenMontrer(f); if (!f.vivant) return false; }
  const t2 = travailNonEnregistre(); if (!t2) return true;
  if (!t2.enregistrer) { parler('Enregistre avec le bouton de ton outil, puis ferme la fenêtre.'); return false; }
  let ok;
  try { ok = await t2.enregistrer(); } catch (e) { ok = false; }
  if (ok === false) { parler('Je n’ai pas réussi à enregistrer. Ta fenêtre reste ouverte : rien n’est perdu.'); return false; }
  S.travailNonEnregistre = null;
  return true;
}
async function fenFermer(f) {
  if (!f || !fenEtat().l.includes(f)) return;
  if (!(await accordFermeture(f))) return;
  if (!fenEtat().l.includes(f)) return;
  if (f.type === 'outil' && f.vivant) { S.travailNonEnregistre = null; await fermerOutil(); return; }
  if (f.type === 'site') { fermerSite(); return; }
  fenRetirer(f);
  if (f.type === 'explo' && S.explo) S.explo.voir = null;
  render();
}
function fenAgrandir(f) {
  if (!f) return;
  if (niveau() === 1) { parler('Au niveau 1, les fenêtres restent en grand. Au niveau 2, tu pourras les déplacer.'); return; }
  f.max = !f.max; fenAuDessus(f); render(); majTitreSite();
  setTimeout(() => window.dispatchEvent(new Event('resize')), 0);
}
// Ranger toutes les fenêtres visibles (pour montrer le bureau : un pense-bête qu'on vient d'ajouter).
async function toutReduire() { for (const f of fenEtat().l.slice()) if (!f.red) { if (f.type === 'outil' && f.vivant) await garer(f, true); else { f.red = true; if (f.type === 'site') siteSon(false); } } render(); }

Object.assign(A, {
  fenReduire: (d) => fenReduire(fenTrouver(d.id)),
  fenAgrandir: (d) => fenAgrandir(fenTrouver(d.id))
});

// ---------- gestes : premier plan, déplacer, changer la taille, double-clic ----------
let geste = null;
const elFen = (f) => f.type === 'site' && fenActive() === f ? document.getElementById('site') : document.querySelector(`.fen[data-fen="${f.id}"]`);
document.addEventListener('pointerdown', (e) => {
  if (S.ecran !== 'bureau' || !e.target.closest) return;
  const el = e.target.closest('.fen,#site.fen-site'); if (!el) return;
  const f = fenTrouver(el.id === 'site' ? 'site' : el.dataset.fen); if (!f) return;
  if (S.menu) fermerMenu();
  const surBouton = !!e.target.closest('button');
  // Une fenêtre garée (aperçu) revient au clic ; une autre passe au premier plan.
  if (f.type === 'outil' && !f.vivant) { if (!e.target.closest('[data-a]')) fenMontrer(f); return; }
  if (f.type === 'site' && fenActive() !== f) { fenMontrer(f); return; }
  if (fenActive() !== f) {
    if (fenActive() && fenActive().type === 'site') capturerSite().then(() => { fenAuDessus(f); render(); });
    else { fenAuDessus(f); majOrdre(); }
    effacerBulle();
  }
  if (e.button !== 0 || surBouton) return;
  const barre = e.target.closest('[data-barre]'), poignee = e.target.closest('[data-poignee]');
  if (barre) geste = niveau() === 1 ? { f, m: 'non', x: e.clientX, y: e.clientY } : fenMax(f) ? null : { f, m: 'b', x: e.clientX, y: e.clientY, ox: f.x, oy: f.y };
  else if (poignee && niveau() >= 2 && !fenMax(f)) geste = { f, m: 't', x: e.clientX, y: e.clientY, ow: f.w, oh: f.h };
  if (geste) { e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } }
});
document.addEventListener('pointermove', (e) => {
  if (!geste) return; const g = geste; const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (g.m === 'non') { if (!g.dit && Math.hypot(dx, dy) > 14) { g.dit = true; parler('Au niveau 1, les fenêtres restent en grand. Au niveau 2, tu pourras les déplacer.'); } return; }
  const W = window.innerWidth, H = window.innerHeight - HAUT_BARRE; const f = g.f;
  if (g.m === 'b') { f.x = Math.round(Math.min(W - 120, Math.max(-f.w + 160, g.ox + dx))); f.y = Math.round(Math.min(H - HAUT_TITRE, Math.max(0, g.oy + dy))); }
  else { f.w = Math.round(Math.max(420, Math.min(W - Math.max(0, f.x), g.ow + dx))); f.h = Math.round(Math.max(300, Math.min(H - f.y, g.oh + dy))); }
  if (f.type === 'site') { placerSite(); return; }
  const el = elFen(f); if (!el) return;
  Object.assign(el.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px' });
});
document.addEventListener('pointerup', () => {
  if (!geste) return; const g = geste; geste = null;
  if (g.m === 't') window.dispatchEvent(new Event('resize'));
  // Le permis (permis-bureau.js) : déplacée, redimensionnée, posée à côté d'une autre.
  if (typeof signalerBureau === 'function' && (g.m === 'b' || g.m === 't')) {
    const f = g.f; const bouge = g.m === 'b' ? Math.hypot(f.x - g.ox, f.y - g.oy) > 20 : Math.hypot(f.w - g.ow, f.h - g.oh) > 20;
    if (bouge) { signalerBureau(g.m === 'b' ? 'fenetre-deplacee' : 'fenetre-taille'); if (fenetresCoteACote()) signalerBureau('fenetres-cote'); }
  }
});
document.addEventListener('dblclick', (e) => {
  if (S.ecran !== 'bureau' || !e.target.closest || e.target.closest('button')) return;
  const b = e.target.closest('[data-barre]'); if (!b) return;
  fenAgrandir(fenTrouver(b.dataset.barre));
});
// L'écran change de taille : les fenêtres restent attrapables.
window.addEventListener('resize', () => {
  if (S.ecran !== 'bureau' || geste) return;
  const W = window.innerWidth, H = window.innerHeight - HAUT_BARRE;
  fenEtat().l.forEach((f) => {
    f.w = Math.min(f.w, Math.max(420, W)); f.h = Math.min(f.h, Math.max(300, H));
    f.x = Math.min(Math.max(-f.w + 160, f.x), W - 120); f.y = Math.min(Math.max(0, f.y), H - HAUT_TITRE);
    const el = document.querySelector(`.fen[data-fen="${f.id}"]`); if (el && !fenMax(f)) Object.assign(el.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px' });
  });
  placerSite();
});
