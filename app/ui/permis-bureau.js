'use strict';
/* Le permis sur le bureau.
   1. Les missions du bureau (catalogue.js, MISSIONS_BUREAU) : bureau.js, fenetres.js et explorateur.js signalent
      quelques gestes (« icône rangée », « fenêtre réduite »…) par signalerBureau(). Seule la mission du niveau
      suivant qui correspond est cochée, « fait » et rien d'autre : ni l'heure, ni le nombre de fois, ni ce qu'elle
      ouvre. Elle est gardée avec les autres missions (S.profil.missions, « 2-b-icone »).
   2. Le passage de niveau : au premier retour au bureau (aucune fenêtre ouverte), le compagnon dit ce qui change,
      et propose une courte visite qui montre les vrais éléments (« Passer » toujours visible).
      S.profil.permisVu garde le dernier niveau annoncé : l'annonce ne revient pas à chaque séance.
   3. « Montre-moi » d'une mission du bureau : ouvre le bon endroit, puis une bulle montre où cliquer.
   4. Un niveau qui baisse (le parent le change) : les fenêtres en trop sont rangées dans la barre, rien n'est fermé
      (au niveau 1 aussi, fairePlace les y laisse). */
/* global S, D, A, $, esc, render, niveau, prenom, dire, sauverProfil, vueMascotte, fenEtat, fenActive, fenMax, garer, siteSon,
   toutReduire, ouvrirMenu, fermerMenu, ouvrirExplorateurDepuis, imgPoseMenu, grilleBureau, iconesVisibles, HAUT_BARRE, X0 */

// ---------- 1. les missions du bureau ----------
// Un geste du bureau → la mission qu'il accomplit.
const GESTES_PERMIS = {
  'icone-rangee': 'icone', 'dessin-ouvert': 'explo', 'corbeille-remis': 'corbeille', 'recherche-ouverte': 'loupe',
  'fenetre-deplacee-et-taille': 'fenetre', 'fenetre-retrouvee': 'reduire', epingle: 'epingle',
  'fenetres-cote': 'cote', 'toutes-applis': 'tous', 'clic-droit': 'clicdroit'
};
// Les gestes en deux temps (déplacer ET changer la taille) : en mémoire, pour la séance et le niveau en cours seulement.
let gestesEnCours = { n: 0 };
const NOTE_PERMIS = 'C’est une mission de ton permis : je l’ai cochée.';
const cleMissionBureau = (n, id) => n + '-b-' + id;

function signalerBureau(geste) {
  try {
    if (!S.profil || !D || S.ecran !== 'bureau') return;
    if (gestesEnCours.n !== niveau()) gestesEnCours = { n: niveau() };
    if (geste === 'fenetre-deplacee' || geste === 'fenetre-taille') {
      gestesEnCours[geste] = true;
      if (!(gestesEnCours['fenetre-deplacee'] && gestesEnCours['fenetre-taille'])) return;
      geste = 'fenetre-deplacee-et-taille';
    }
    const id = GESTES_PERMIS[geste]; if (!id) return;
    const suivant = D.catalogue.PERMIS.find((p) => p.n === niveau() + 1);
    if (!suivant || !(suivant.missionsBureau || []).some((m) => m.id === id)) return;
    const k = cleMissionBureau(suivant.n, id); const m = S.profil.missions || {};
    if (m[k]) return;
    S.profil.missions = Object.assign({}, m, { [k]: true });
    sauverProfil();
    // Après le geste lui-même (qui a peut-être fait parler le compagnon) : une ligne sous ce qu'il dit.
    setTimeout(() => {
      // « Mon permis » ouvert à l'écran : la coche suffit, le compagnon ne parle pas par-dessus la liste.
      if (S.vue && S.vue.ref === 'permis' && !S.voile) { S.bulle = null; S.notePermis = null; const ma = $('#mascotte'); if (ma) ma.innerHTML = vueMascotte(); render(); return; }
      if (S.bulle) { S.notePermis = NOTE_PERMIS; clearTimeout(signalerBureau.t); signalerBureau.t = setTimeout(() => { S.notePermis = null; }, 8000); } else dire(NOTE_PERMIS);
      const ma = $('#mascotte'); if (ma) ma.innerHTML = vueMascotte();
      // « Mon permis » ouvert à l'écran : la coche apparaît.
      if (S.vue && S.vue.ref === 'permis' && !S.voile) render();
    }, 0);
  } catch (e) { /* un geste non noté ne doit jamais gêner le bureau */ }
}
// Deux fenêtres visibles, chacune presque entière à l'écran, qui ne se cachent (presque) pas l'une l'autre.
function fenetresCoteACote() {
  const W = window.innerWidth, H = window.innerHeight - HAUT_BARRE;
  const l = fenEtat().l.filter((f) => !f.red && !fenMax(f)).map((f) => ({ x: f.x, y: f.y, w: f.w, h: Math.min(f.h, H - f.y) }));
  const dedans = (r) => (Math.max(0, Math.min(r.x + r.w, W) - Math.max(r.x, 0)) * Math.max(0, Math.min(r.y + r.h, H) - Math.max(r.y, 0))) / (r.w * r.h);
  const commun = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (dedans(a) >= 0.8 && dedans(b) >= 0.8 && commun(a, b) <= 0.1 * Math.min(a.w * a.h, b.w * b.h)) return true;
  }
  return false;
}

// ---------- 2. le passage de niveau ----------
const ANNONCES_NIVEAU = {
  2: ['Maintenant tu peux déplacer tes fenêtres et changer leur taille.', 'Et de nouvelles applis arrivent : l’Atelier 3D, la Peinture, la Mise en page et l’Explorateur.'],
  3: ['Tu as le vrai menu, comme sur tous les ordinateurs.', 'Tu peux ouvrir plusieurs fenêtres en même temps, et Internet sur tes sites.'],
  4: ['Tu peux fermer Flocon toi-même, quand tu as fini.', 'Quand ton temps est fini, tu as cinq minutes pour terminer tranquillement.']
};
// Le bureau est visible : ni outil, ni fenêtre, ni voile.
function bureauLibre() { return S.ecran === 'bureau' && !S.voile && !S.vue && !S.premiere && fenEtat().l.every((f) => f.red); }
// Appelé à chaque rendu du bureau (vueBureauFlocon).
function annonceHtml() {
  if (!S.profil || !D) return '';
  const n = niveau(); const p = S.profil;
  // Première fois (profil d'avant cette version, ou tout neuf) : rien à annoncer, on part du niveau actuel.
  if (typeof p.permisVu !== 'number') { p.permisVu = n; setTimeout(sauverProfil, 0); }
  // Le parent a baissé le niveau : rien à fêter.
  if (n < p.permisVu) { p.permisVu = n; setTimeout(sauverProfil, 0); }
  if (S.annonce && S.annonce.n !== n) S.annonce = null;
  if (!S.annonce && n > p.permisVu && ANNONCES_NIVEAU[n] && bureauLibre()) { S.annonce = { n }; p.permisVu = n; S.bulle = null; S.notePermis = null; setTimeout(sauverProfil, 0); } // le compagnon parle dans l'annonce
  if (!S.annonce || !bureauLibre()) return '';
  const niv = D.catalogue.PERMIS.find((x) => x.n === n) || { nom: '' };
  // À côté des icônes, sans passer sous les pense-bêtes si l'écran est assez large.
  const W = window.innerWidth; const g = grilleBureau(); const vis = iconesVisibles();
  const finIcones = X0 + (vis.length ? Math.max(...vis.map((i) => i.c)) + 1 : 0) * g.pas;
  const w = Math.min(540, W - 32); let x = Math.max(Math.round((W - w) / 2), finIcones + 8);
  if (x + w > W - 16) x = Math.max(16, W - 16 - w);
  return `<div id="annonce-niveau" class="annonce-niveau verre" role="dialog" aria-label="Ton nouveau niveau du permis" style="left:${x}px;width:${w}px">
    <img src="${esc(imgPoseMenu('montre'))}" alt="">
    <div class="an-corps"><small>Ton permis · niveau ${n} · ${esc(niv.nom)}</small>
      <h3>${esc(prenom())}, ton permis passe au niveau ${n} : voici ce qui change.</h3>
      <ul>${ANNONCES_NIVEAU[n].map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="rang"><button class="btn" data-a="annonceVisite">Fais-moi visiter</button><button class="btn doux" data-a="annoncePlusTard">Plus tard</button></div>
      <span class="an-note">Tu pourras revoir la visite dans « Mon permis ».</span></div></div>`;
}
function retirerAnnonce() { S.annonce = null; const a = document.getElementById('annonce-niveau'); if (a) a.remove(); }

// ---------- 3. les visites du bureau (2 à 4 bulles qui montrent les vrais éléments) ----------
const VISITES_NIVEAU = {
  2: [
    { sel: '#demarrer', texte: 'Ton menu a de nouvelles applis : l’Atelier 3D, la Peinture, la Mise en page et l’Explorateur de fichiers.' },
    { sel: '#bureau-icones [data-ico="cubes"]', texte: 'L’Atelier 3D est aussi sur ton bureau.' },
    { sel: '#taches-centre', texte: 'Tes fenêtres se déplacent par leur barre du haut, et leur coin change leur taille. Une à la fois : les autres t’attendent ici, dans la barre des tâches.' }
  ],
  3: [
    { avant: () => { if (!S.menu) ouvrirMenu(); }, sel: '#menu.compact .qbox', texte: 'Voici le vrai menu, comme sur tous les ordinateurs. En haut, tu tapes le nom de ce que tu cherches.' },
    { avant: () => { if (!S.menu) ouvrirMenu(); }, sel: '#menu.compact #m-apps', texte: 'Tes applis préférées sont épinglées ici.' },
    { avant: () => { if (!S.menu) ouvrirMenu(); }, sel: '#menu.compact #m-tous', texte: '« Toutes les applis » : la liste complète, de A à Z.' },
    { avant: () => { if (!S.menu) ouvrirMenu(); }, sel: '#menu.compact .mpied2', texte: 'En bas : ton prénom pour personnaliser, ton permis, et « J’ai fini ». Tu peux aussi ouvrir plusieurs fenêtres à la fois.' }
  ],
  4: [
    { sel: '[data-a="fermerFlocon"]', texte: 'Cette croix ferme Flocon : tu t’arrêtes quand tu as fini.' },
    { sel: '#pied', texte: 'Quand ton temps est fini, tu as encore cinq minutes pour terminer tranquillement.' }
  ]
};
const VB = { etapes: null, i: 0, fin: null };
function ciblePresente(e) { const el = document.querySelector(e.sel); if (!el) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? el : null; }
async function visiteBureau(etapes, fin) {
  fermerVisiteBureau(true);
  VB.etapes = etapes.filter((e) => e.avant || ciblePresente(e)); VB.i = 0; VB.fin = fin || null;
  await etapeVisiteBureau();
}
async function etapeVisiteBureau() {
  while (VB.etapes && VB.i < VB.etapes.length) {
    const e = VB.etapes[VB.i];
    if (e.avant) { await e.avant(); await new Promise((r) => setTimeout(r, 150)); }
    if (!VB.etapes) return;
    if (ciblePresente(e)) break;
    VB.etapes.splice(VB.i, 1);
  }
  if (!VB.etapes || VB.i >= VB.etapes.length) { fermerVisiteBureau(); return; }
  dessinerVisiteBureau();
}
function dessinerVisiteBureau() {
  const e = VB.etapes[VB.i]; const el = ciblePresente(e); if (!el) { fermerVisiteBureau(); return; }
  const r = el.getBoundingClientRect(); const m = 8; const dernier = VB.i === VB.etapes.length - 1;
  let z = document.getElementById('visite-bureau');
  if (!z) { z = document.createElement('div'); z.id = 'visite-bureau'; document.body.appendChild(z); z.addEventListener('click', clicVisiteBureau); }
  const lb = Math.min(400, window.innerWidth - 32);
  const bx = Math.max(16, Math.min(window.innerWidth - lb - 16, r.left + r.width / 2 - lb / 2));
  const place = r.bottom + 220 < window.innerHeight ? `top:${r.bottom + 16}px` : r.top > 236 ? `top:${r.top - 220}px` : `top:${Math.max(16, Math.round(window.innerHeight / 2 - 100))}px`;
  z.innerHTML = `<div class="visite-trou" style="left:${r.left - m}px;top:${r.top - m}px;width:${r.width + 2 * m}px;height:${r.height + 2 * m}px"></div>
    <div class="visite-bulle" style="left:${bx}px;width:${lb}px;${place}"><div class="rang vb-haut"><img src="${esc(imgPoseMenu('montre'))}" alt=""><p>${esc(e.texte)}</p></div>
    <div class="rang entre"><span class="muet">${VB.i + 1} sur ${VB.etapes.length}</span><span class="rang"><button class="btn doux petit" data-v="passer">Passer</button><button class="btn petit" data-v="suivant">${dernier ? 'J’ai compris !' : 'Suivant →'}</button></span></div></div>`;
}
function clicVisiteBureau(ev) {
  const b = ev.target.closest('[data-v]'); if (!b || !VB.etapes) return;
  if (b.dataset.v === 'passer' || VB.i === VB.etapes.length - 1) { fermerVisiteBureau(); return; }
  VB.i++; etapeVisiteBureau();
}
function fermerVisiteBureau(sansFin) {
  const z = document.getElementById('visite-bureau'); if (z) z.remove();
  const fin = VB.fin; VB.etapes = null; VB.fin = null;
  if (!sansFin && fin) fin();
}
// Le bureau doit se voir : les fenêtres sont rangées dans la barre (rien n'est perdu), le menu fermé.
async function bureauDegage() { if (S.menu) fermerMenu(); if (fenEtat().l.some((f) => !f.red)) await toutReduire(); }
async function visiteDuNiveau(n) {
  retirerAnnonce();
  if (!VISITES_NIVEAU[n]) return;
  await bureauDegage();
  await visiteBureau(VISITES_NIVEAU[n], () => { if (S.menu) fermerMenu(); });
}
window.addEventListener('resize', () => { if (VB.etapes) dessinerVisiteBureau(); });
document.addEventListener('keydown', (e) => { if (VB.etapes && e.key === 'Escape') { e.stopPropagation(); fermerVisiteBureau(); } }, true);

// ---------- 4. « Montre-moi » d'une mission du bureau ----------
const FEN_ACTIVE = '#fenetres .fen.active';
const EXPLO = '.fen[data-type="explo"]';
const MONTRER_BUREAU = {
  icone: { prep: bureauDegage, etapes: [['#bureau-icones .ico[data-ico="bd"], #bureau-icones .ico', 'Clique sur une icône, puis sur « Déplacer » : les places libres apparaissent. Tu peux aussi la glisser avec la souris.']] },
  explo: { prep: () => ouvrirExplorateurDepuis('dessins'), etapes: [[EXPLO + ' .explo-grille, ' + EXPLO + ' .explo-vide', 'Tes dessins sont rangés ici. Clique sur « Ouvrir » sous un dessin pour le voir en grand.']] },
  corbeille: { prep: () => ouvrirExplorateurDepuis('dessins'), etapes: [[EXPLO + ' [data-a="exploJeter"]', 'La petite poubelle met un fichier à la corbeille. Essaie avec un dessin dont tu n’as plus besoin.'], [EXPLO + ' nav [data-d="corbeille"]', 'Ensuite, ouvre la Corbeille ici et clique sur « Remettre » : il retourne à sa place.']] },
  loupe: { prep: bureauDegage, etapes: [['#loupe', 'Clique sur la loupe, puis tape le nom d’une appli, même avec des fautes. Choisis-la dans la liste.']] },
  fenetre: { etapes: [[FEN_ACTIVE + ' .fen-titre', 'Attrape la fenêtre par sa barre du haut, et glisse-la où tu veux.'], [FEN_ACTIVE + ' .poignee', 'Tire ce coin pour changer sa taille.']] },
  reduire: { etapes: [[FEN_ACTIVE + ' [data-a="fenReduire"]', 'Clique sur « Réduire » : la fenêtre se cache dans la barre du bas, sans se fermer.'], ['#taches-centre', 'Pour la retrouver, clique sur son icône ici, dans la barre des tâches.']] },
  epingle: { prep: bureauDegage, etapes: [['#bureau-icones .ico[data-ico="bd"], #bureau-icones .ico[data-ico="journal"]', 'Fais un clic droit sur cette icône, puis choisis « Épingler à la barre des tâches ».'], ['#taches-centre', 'Elle arrive ici, dans la barre des tâches.']] },
  cote: { etapes: [[FEN_ACTIVE + ' .poignee', 'Rends cette fenêtre plus petite avec son coin, puis glisse-la d’un côté de l’écran.'], ['#demarrer', 'Ensuite, ouvre une autre appli et pose-la de l’autre côté : les deux restent visibles.']] },
  tous: { prep: async () => { await bureauDegage(); ouvrirMenu(); }, etapes: [['#menu #m-tous', 'Clique sur « Toutes les applis », puis choisis une appli dans la liste.']] },
  clicdroit: { prep: bureauDegage, etapes: [['#bureau-zone', 'Fais un clic droit dans un endroit vide du bureau : un petit menu s’ouvre. Choisis « Ranger mes icônes » ou « Nouveau pense-bête ».']] }
};
async function montrerMissionBureau(k) {
  const id = String(k || '').split('-b-')[1]; const x = MONTRER_BUREAU[id]; if (!x) return;
  if (x.prep) await x.prep();
  await new Promise((r) => setTimeout(r, 120));
  // Une fenêtre qui vient de s'ouvrir grandit encore : la bulle attend qu'elle soit à sa place.
  await Promise.race([Promise.all([...document.querySelectorAll('.fen')].flatMap((e) => e.getAnimations()).map((a) => a.finished.catch(() => null))), new Promise((r) => setTimeout(r, 800))]);
  await visiteBureau(x.etapes.map(([sel, texte]) => ({ sel, texte })));
}

// ---------- 5. un niveau qui baisse : ranger les fenêtres en trop ----------
async function changementNiveau(ancien, n) {
  if (VB.etapes) fermerVisiteBureau();
  if (S.annonce && S.annonce.n !== n) S.annonce = null;
  if (n >= ancien || n >= 3 || S.ecran !== 'bureau') return;
  // Niveaux 1 et 2 : une seule fenêtre à l'écran. La plus en avant reste, les autres vont dans la barre, ouvertes.
  const act = fenActive();
  for (const f of fenEtat().l.slice()) {
    if (f === act || f.red) continue;
    if (f.type === 'outil' && f.vivant) await garer(f, true); else { f.red = true; if (f.type === 'site') siteSon(false); }
  }
}

// Après la fin du clic : le clic qui l'a lancée fermerait le menu que la visite vient d'ouvrir (bureau.js).
const apresLeClic = (fn) => setTimeout(fn, 0);
Object.assign(A, {
  annonceVisite: () => { const n = S.annonce ? S.annonce.n : niveau(); retirerAnnonce(); apresLeClic(() => visiteDuNiveau(n)); },
  annoncePlusTard: () => { retirerAnnonce(); dire('D’accord. La visite t’attend dans « Mon permis », quand tu veux.'); const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte(); },
  montrerMission: (d) => apresLeClic(() => montrerMissionBureau(d.k)),
  revoirVisiteNiveau: () => apresLeClic(() => visiteDuNiveau(niveau()))
});
