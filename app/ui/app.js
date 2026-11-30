'use strict';
/* global FONDS, fenSiteOuvert, fenSiteFerme, fenReinit, ouvrirExplorateurDepuis, changementNiveau */
const F = window.flocon;
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (d, coul, taille) => `<svg width="${taille || 26}" height="${taille || 26}" viewBox="0 0 24 24" fill="none" stroke="${coul || '#fff'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

let D = null; // données d'initialisation
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const isoJour = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function lundiDe(date) { const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const idSemaine = (date) => isoJour(lundiDe(date));
const jourIdx = (date) => (date.getDay() + 6) % 7;
const niveau = () => (S.config && S.config.niveau) || 1;
// Le niveau du permis qu'il faut pour un outil : celui de sa tuile du catalogue, ou celui du logiciel (Impress n'a pas
// de tuile). LibreOffice (Writer, Impress) : niveau 3 ; avant, on écrit dans « Mon cahier ».
function niveauOutil(type, ref) {
  const t = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).find((x) => x.type === type && x.ref === ref);
  return (t && t.niveau) || (type === 'logiciel' && (D.catalogue.NIVEAUX_LOGICIELS || {})[ref]) || 1;
}
const outilOuvert = (type, ref) => niveauOutil(type, ref) <= niveau();
// Un bouton d'outil (exposés, projets) : grisé avec « Niveau N » tant que le permis ne l'ouvre pas.
function boutonOutil(type, ref, nom, classe) {
  const n = niveauOutil(type, ref);
  if (n > niveau()) return `<button class="btn doux petit outil-niveau" disabled aria-disabled="true" data-type="${type}" data-ref="${esc(ref)}" title="Au niveau ${n} de ton permis">${esc(nom)} <span class="niv">Niveau ${n}</span></button>`;
  return `<button class="${classe || 'btn doux petit'}" data-a="outilExpose" data-type="${type}" data-ref="${esc(ref)}" data-nom="${esc(nom)}">${esc(nom)}</button>`;
}
const S = {
  ecran: 'chargement', etape: 0, profil: null, config: null, etat: null,
  accueil: { etape: 'tirelire', jetons: 1, aDeuxPin: null, intention: null, libre: '' },
  seance: null, rubrique: null, vue: null, bulle: null, conseil: 0, toast: null, voile: null,
  averti2: false, docs: {}, minuteur: null
};

// Les compagnons : deux familles (pensées CE2-CM1 et CM1-6e), présentées sans étiquette d'âge.
const COMPAGNONS = {
  pingouin: { nom: 'Pingouin', idee: 'Flocon', famille: 'doux' }, renardpolaire: { nom: 'Renard polaire', idee: 'Givre', famille: 'doux' },
  phoque: { nom: 'Phoque', idee: 'Galet', famille: 'doux' }, loutre: { nom: 'Loutre', idee: 'Ricochet', famille: 'doux' },
  hibou: { nom: 'Hibou', idee: 'Pépin', famille: 'doux' }, axolotl: { nom: 'Axolotl', idee: 'Bulle', famille: 'doux' },
  dragon: { nom: 'Petit dragon', idee: 'Braise', famille: 'doux' },
  pandaroux: { nom: 'Panda roux', idee: 'Kumo', famille: 'grands' }, renard: { nom: 'Renard', idee: 'Roussette', famille: 'grands' },
  raton: { nom: 'Raton laveur', idee: 'Bandit', famille: 'grands' }, lynx: { nom: 'Lynx', idee: 'Pinceau', famille: 'grands' },
  corbeau: { nom: 'Corbeau', idee: 'Corvo', famille: 'grands' }, cameleon: { nom: 'Caméléon', idee: 'Kaméo', famille: 'grands' },
  capybara: { nom: 'Capybara', idee: 'Pacha', famille: 'grands' }
};
const nomEspece = (id) => (COMPAGNONS[id] || {}).nom || id;
const ENVIES = [
  { id: 'films', texte: 'Faire des films', rub: 'creer' }, { id: 'dessin', texte: 'Dessiner', rub: 'creer' },
  { id: 'scratch', texte: 'Inventer des jeux', rub: 'creer' }, { id: 'musique', texte: 'Faire de la musique', rub: 'creer' },
  { id: 'lire', texte: 'Lire et écrire', rub: 'lire' }, { id: 'decouvrir', texte: 'Découvrir le monde', rub: 'decouvrir' },
  { id: 'exposes', texte: 'Préparer mes exposés', rub: 'apprendre' }, { id: 'jouer', texte: 'Jouer', rub: 'jeux' },
  { id: 'photos', texte: 'Mes photos et ma musique', rub: 'medias' }
];
const ETAPES_ATELIER = ['bienvenue', 'prenom', 'compagnon', 'monde', 'portrait', 'envies', 'pacte'];

function profilParDefaut() {
  return { prenom: (D.config.enfant && D.config.enfant.prenom) || '', compagnon: { id: 'pingouin', nom: 'Flocon' }, theme: 'saisons', photoFond: null, avatar: null, envies: [], signatures: {}, floconVisible: true, atelierFait: false };
}
function sauverProfil() { return F.profil(S.profil); }
// Sur le bureau, le compagnon est celui de Personnaliser (bureau.js) ; pendant l'atelier, celui qu'elle est en train de choisir.
function nomCompa() { if (S.ecran !== 'atelier' && typeof nomCompagnonBureau === 'function' && S.profil) return nomCompagnonBureau(); return (S.profil && S.profil.compagnon && S.profil.compagnon.nom) || 'Flocon'; }
function prenom() { return (S.profil && S.profil.prenom) || ''; }

function imgCompa(pose, id, repli) {
  // Hors atelier, le compagnon dessiné pour le bureau (s'il en a un) remplace l'ancien partout.
  if (!id && S.ecran !== 'atelier' && S.profil && typeof compagnonBureau === 'function' && compagnonBureau().neuf) return imgCompagnonBureau(pose === 'reflechir' ? 'reflechit' : pose === 'lire' ? 'lit' : pose);
  const cid = id || (S.profil && S.profil.compagnon.id) || 'pingouin';
  const c = D.compagnons.find((x) => x.id === cid) || D.compagnons.find((x) => x.id === 'pingouin') || D.compagnons[0];
  if (!c) return '';
  const p = c.poses.includes(pose) ? pose : c.poses.includes(repli) ? repli : (c.poses.includes('salut') ? 'salut' : c.poses[0]);
  return `img/compagnons/${c.id}/${p}${c.ext}`;
}

// ---------- fond et thème ----------
function appliquerFond() {
  const t = FONDS.resoudre(S.profil ? S.profil.theme : 'saisons');
  document.documentElement.style.setProperty('--accent', t.accent);
  const f = $('#fond');
  if (S.profil && S.profil.photoFond) f.innerHTML = `<img src="${esc(S.profil.photoFond)}" alt="">`;
  else f.innerHTML = t.svg;
  document.body.classList.toggle('clair', !!t.clair && !(S.profil && S.profil.photoFond));
}

// ---------- code parent ----------
async function empreinte(pin, sel) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(sel) + ':' + String(pin)));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function pinOk(pin) {
  if (!S.config.pinHash) return D.dev; // sans code configuré, seul le mode test laisse passer
  return (await empreinte(pin, S.config.pinSel)) === S.config.pinHash;
}
function demanderPin(titre, suite, options) { S.voile = Object.assign({ type: 'pin', titre, saisie: '', suite, erreur: false }, options || {}); render(); }

// ---------- code secret du journal (choisi par l'enfant) ----------
// Il cache le journal dans Flocon à qui passe devant l'écran ; le fichier lui-même n'est pas chiffré.
function demanderCodeJournal(suite) {
  demanderPin('Le code secret de ton journal', suite, {
    verifier: async (c) => (await empreinte(c, S.profil.codeJournal.sel)) === S.profil.codeJournal.hash,
    oubli: true
  });
}
function choisirCodeJournal() {
  demanderPin('Choisis ton code secret (4 chiffres)', (premier) => {
    demanderPin('Tape-le encore une fois', async () => {
      const sel = Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => b.toString(16).padStart(2, '0')).join('');
      S.profil.codeJournal = { sel, hash: await empreinte(premier, sel) }; S.journalOuvert = true;
      await sauverProfil(); await ouvrirVue('journal');
      toast('Ton journal a maintenant un code secret. Ne le note nulle part !', 6000);
    }, { verifier: async (c) => c === premier });
  }, { verifier: async () => true });
}

// ---------- temps ----------
function resteMinutes() {
  if (!S.seance) return null;
  const e = S.etat;
  if (e && e.session && e.session.id === S.seance.id) return e.session.fermee ? 0 : e.resteMinutes;
  const ecoule = Math.floor((Date.now() - S.seance.debut) / 60000);
  return Math.max(0, S.seance.prevu - ecoule);
}
function jetonsRestants() {
  const e = S.etat;
  if (e && e.semaine) return e.jetonsRestants;
  return S.config.jetonsSemaine;
}
// Jetons qu'elle peut prendre aujourd'hui : la tirelire, et le temps par jour s'il y en a un (calculé par main.js
// avec la même règle que le gardien, qui fait foi).
function jetonsAujourdhui() {
  const r = jetonsRestants(); const j = S.config.resteJour;
  return typeof j === 'number' ? Math.max(0, Math.min(r, j)) : r;
}

async function sonder() {
  try {
    const r = await F.etat();
    const ancien = niveau(); const anciensJeux = JSON.stringify((S.config && S.config.jeux) || []);
    S.etat = r.etat; S.config = r.config;
    // Le parent a changé le niveau ou les jeux : on redessine (bouton de fermeture, tuile Internet, Mes jeux).
    // Un niveau qui baisse range d'abord les fenêtres en trop (permis-bureau.js) : rien n'est fermé ni perdu.
    if (niveau() !== ancien && typeof changementNiveau === 'function') await changementNiveau(ancien, niveau());
    if (S.ecran === 'bureau' && !S.voile && (niveau() !== ancien || JSON.stringify(S.config.jeux || []) !== anciensJeux)) render();
    // Plage horaire qui ouvre ou ferme pendant qu'elle est sur l'accueil.
    if (S.ecran === 'accueil' && !S.voile && S.accueil.etape === 'tirelire' && JSON.stringify(S.config.plage && S.config.plage.ouverte) !== S.plageVue) { S.plageVue = JSON.stringify(S.config.plage && S.config.plage.ouverte); render(); }
    if (S.ecran === 'bureau') {
      const pl = S.config.plage;
      if (pl && pl.finDans !== null && pl.finDans <= 10 && pl.finDans > 2 && S.seance && !S.seance.aDeux && !S.avertiPlage) { S.avertiPlage = true; toast('Dans ' + pl.finDans + ' minutes (à ' + heureFermeture(pl.finDans) + '), l’ordinateur se met en pause pour aujourd’hui. Pense à enregistrer ton travail.', 10000); }
      if (S.etat && S.etat.dernierMessage && S.seance && S.etat.dernierMessage.session === S.seance.id && S.etat.dernierMessage.code === 'hors-plage') { allerFin(true); return; }
      const reste = resteMinutes();
      if (reste !== null && reste <= (niveau() >= 3 ? 5 : 2) && reste > 0 && !S.averti2) { S.averti2 = true; toast('Plus que ' + reste + ' minute' + (reste > 1 ? 's' : '') + ' : pense à enregistrer ton travail.', 9000); }
      if (reste === 0 && !(S.seance && S.seance.aDeux && !S.etat)) { allerFin(true); return; }
      if (S.etat && S.etat.dernierMessage && S.seance && S.etat.dernierMessage.session === S.seance.id && S.etat.dernierMessage.code === 'pin-refuse' && !S.seance.pinSignale) { S.seance.pinSignale = true; toast('Le code n’a pas été accepté : ta séance compte sur tes jetons.', 7000); }
      majPied();
    }
  } catch (e) { /* rien */ }
}

function toast(texte, duree) {
  S.toast = texte; dessinerToast();
  clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = null; dessinerToast(); }, duree || 4000);
}
function dessinerToast() { $('#toast').innerHTML = S.toast ? `<div class="toast verre" role="status">${esc(S.toast)}</div>` : ''; }

// ======================================================================
// RENDU
// ======================================================================
function render() {
  const r = $('#racine');
  // Fondu d'arrivée seulement quand on change d'écran ou d'outil (pas à chaque clic).
  const cle = S.ecran + '|' + (S.vue ? S.vue.ref || '' : S.rubrique || '');
  if (cle !== render.cle) { render.cle = cle; r.classList.add('arrivee'); clearTimeout(render.t); render.t = setTimeout(() => r.classList.remove('arrivee'), 400); }
  if (S.ecran === 'atelier') r.innerHTML = vueAtelier();
  else if (S.ecran === 'accueil') r.innerHTML = vueAccueil();
  else if (S.ecran === 'bureau') r.innerHTML = vueBureauFlocon();
  else if (S.ecran === 'fin') r.innerHTML = vueFin();
  else r.innerHTML = '';
  $('#voile').innerHTML = S.voile ? vueVoile() : vueOuverture();
  $('#mascotte').innerHTML = vueMascotte();
  apresRendu();
}

// ---------- ATELIER (première connexion) ----------
function vueAtelier() {
  const nom = ETAPES_ATELIER[S.etape];
  const barre = `<div class="etapes">${ETAPES_ATELIER.map((_, i) => `<span class="${i <= S.etape ? 'on' : ''}"></span>`).join('')}</div>`;
  const nav = (suivantOk, texte) => `<div class="rang entre">${S.etape > 0 ? '<button class="btn doux" data-a="atelierPrec">Retour</button>' : '<span></span>'}<button class="btn grand" data-a="atelierSuiv" ${suivantOk ? '' : 'disabled'}>${texte || 'Suivant'}</button></div>`;
  const p = S.profil;
  let corps = '';
  if (nom === 'bienvenue') {
    corps = `<div class="bulle-intro"><div class="compagnon"><img src="${imgCompa('salut')}" alt=""></div><div class="section"><h1>Bonjour !</h1><p>Moi, c’est ${esc(nomCompa())}. Cet ordinateur est presque prêt : il ne manque plus que toi. On le termine ensemble ? Ça prend une dizaine de minutes, et tout ce que tu choisis pourra être changé plus tard.</p></div></div>${nav(true, 'On y va')}`;
  } else if (nom === 'prenom') {
    corps = `<h1>Comment tu t’appelles ?</h1><p class="chapo">C’est comme ça que ton ordinateur te dira bonjour.</p><input class="champ" id="in-prenom" data-in="prenom" maxlength="24" value="${esc(p.prenom)}" placeholder="Ton prénom" autofocus>${nav(!!p.prenom.trim())}`;
  } else if (nom === 'compagnon') {
    const carte = (c) => `<button class="choix compa ${p.compagnon.id === c.id ? 'on' : ''}" data-a="choisirCompa" data-id="${esc(c.id)}"><img src="${imgCompa('portrait', c.id, 'salut')}" alt=""><span class="nom">${esc(nomEspece(c.id))}</span></button>`;
    const ordre = Object.keys(COMPAGNONS); const rang = (c) => { const i = ordre.indexOf(c.id); return i < 0 ? 99 : i; };
    const fam = (f) => D.compagnons.slice().sort((x, y) => rang(x) - rang(y)).filter((c) => ((COMPAGNONS[c.id] || {}).famille || 'doux') === f).map(carte).join('');
    const dispo = `<h3>Tout doux</h3><div class="grille" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">${fam('doux')}</div><h3>Les aventuriers</h3><div class="grille" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">${fam('grands')}</div>`;
    corps = `<h1>Choisis ton compagnon</h1><p class="chapo">Il t’aide quand tu te perds, et il sait se taire quand tu veux être tranquille.</p>${dispo}<label class="section"><span>Comment s’appelle-t-il ?</span><input class="champ" data-in="nomCompa" maxlength="20" value="${esc(p.compagnon.nom)}"></label>${nav(!!p.compagnon.nom.trim())}`;
  } else if (nom === 'monde') {
    corps = `<h1>Choisis ton monde</h1><p class="chapo">Regarde derrière : ton fond d’écran change tout de suite. « Au fil des saisons » change tout seul avec la saison.</p>${grilleThemes()}<div class="rang"><button class="btn doux" data-a="photoFond">Mettre une de mes photos</button>${p.photoFond ? '<button class="btn doux" data-a="sansPhoto">Enlever ma photo</button>' : ''}</div>${nav(true)}`;
  } else if (nom === 'portrait') {
    corps = `<h1>Dessine ton portrait</h1><p class="chapo">Il apparaîtra quand tu allumes l’ordinateur. Tu peux aussi passer : ${esc(nomCompa())} prendra ta place.</p><div class="rang" style="align-items:flex-start;gap:20px"><canvas class="toile" id="toile-avatar" width="320" height="320"></canvas><div class="section">${paletteHtml()}<button class="btn doux petit" data-a="effacerToile" data-id="toile-avatar">Tout effacer</button></div></div>${nav(true, p.avatar ? 'Suivant' : 'Suivant')}`;
  } else if (nom === 'envies') {
    const ordre = categoriesMenu().slice(1, 5).map((c) => c[1]).join(', ');
    corps = `<h1>Qu’est-ce qui te donne le plus envie ?</h1><p class="chapo">Choisis autant que tu veux. Ton ordinateur rangera ces choses en premier.</p><div class="rang">${ENVIES.map((e) => `<button class="puce ${p.envies.includes(e.id) ? 'on' : ''}" data-a="basculerEnvie" data-id="${e.id}">${esc(e.texte)}</button>`).join('')}</div><div class="astuce"><b>Ton ordinateur commencera par</b><span>${esc(ordre)}</span></div>${nav(true)}`;
  } else if (nom === 'pacte') {
    const c = S.config; const pa = S.pacte || (S.pacte = { coches: [false, false, false] });
    const eng = ['Je dis « J’ai fini » quand j’ai fini, même s’il me reste des jetons.', 'Si quelque chose me met mal à l’aise, je viens en parler.', 'Mes jetons ne se gagnent pas et ne se perdent pas : c’est mon temps à moi, je le gère.'];
    const tout = pa.coches.every(Boolean);
    corps = `<h1>Le pacte, avec un adulte</h1><p class="chapo">Cette dernière étape se fait à deux. Lisez-la ensemble.</p>
      <div class="panneau"><div class="rang">${Array.from({ length: Math.min(c.jetonsSemaine, 16) }, () => '<span class="jeton">15</span>').join('')}</div>
      <ul class="pacte" style="margin:0;padding-left:20px"><li>Chaque semaine, ta tirelire reçoit <b>${c.jetonsSemaine} jetons</b>. Un jeton, c’est un quart d’heure.</li><li>Tu peux en prendre <b>${c.maxParSeance} au maximum</b> par séance. Ceux que tu ne prends pas restent dans la tirelire jusqu’à dimanche soir.</li><li>Si tu finis plus tôt, les jetons que tu n’as pas commencés reviennent dans la tirelire.</li><li>Le temps passé <b>à deux avec un adulte</b> ne coûte rien.</li></ul></div>
      <div class="section">${eng.map((t, i) => `<button class="coche ${pa.coches[i] ? 'on' : ''}" data-a="cocher" data-i="${i}"><span class="case">${pa.coches[i] ? '✓' : ''}</span>${esc(t)}</button>`).join('')}</div>
      <div class="rang" style="gap:20px"><div class="section"><span>Moi, ${esc(prenom())}</span><canvas class="toile" id="toile-sig1" width="300" height="120"></canvas></div><div class="section"><span>L’adulte</span><canvas class="toile" id="toile-sig2" width="300" height="120"></canvas></div></div>
      <div class="rang entre"><button class="btn doux" data-a="atelierPrec">Retour</button><button class="btn grand" data-a="signerPacte" ${tout ? '' : 'disabled'}>Signer et commencer</button></div>`;
  }
  return `<div class="plein"><div class="carte verre">${barre}${corps}</div></div>`;
}

function grilleThemes() {
  return `<div class="grille" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${FONDS.THEMES.map((t) => `<button class="choix ${S.profil.theme === t.id && !S.profil.photoFond ? 'on' : ''}" data-a="choisirTheme" data-id="${t.id}"><span class="apercu" style="background:${FONDS.apercu(t)}"></span><span class="nom">${esc(t.nom)}</span></button>`).join('')}</div>`;
}

const COULEURS = ['var(--encre)', '#E0457B', '#FF7A45', '#F2B33D', 'var(--vert)', '#13A39F', '#2B7BD6', '#7C5CFA', '#8B5A2B', '#F3C6A5', '#FFFFFF'];
function paletteHtml() {
  S.crayon = S.crayon || { couleur: 'var(--encre)', taille: 8 };
  return `<div class="couleurs" style="flex-wrap:wrap;max-width:240px">${COULEURS.map((c) => `<button style="background:${c}" class="${S.crayon.couleur === c ? 'on' : ''}" data-a="couleur" data-c="${c}" aria-label="couleur"></button>`).join('')}</div><div class="rang">${[4, 8, 16].map((t) => `<button class="puce ${S.crayon.taille === t ? 'on' : ''}" data-a="taille" data-t="${t}">${t === 4 ? 'Fin' : t === 8 ? 'Moyen' : 'Gros'}</button>`).join('')}</div>`;
}

function ordreRubriques() {
  const envies = (S.profil && S.profil.envies) || [];
  const prio = [];
  envies.forEach((e) => { const r = (ENVIES.find((x) => x.id === e) || {}).rub; if (r && !prio.includes(r)) prio.push(r); });
  const rubs = D.catalogue.RUBRIQUES.filter((r) => r.id !== 'style');
  const tri = prio.map((id) => rubs.find((r) => r.id === id)).filter(Boolean).concat(rubs.filter((r) => !prio.includes(r.id)));
  return tri.concat(D.catalogue.RUBRIQUES.filter((r) => r.id === 'style'));
}

// ---------- ACCUEIL (chaque séance) ----------
const HUMEURS = ['En forme', 'Tranquille', 'Envie de dormir', 'Pas de bonne humeur'];
function rappelsAccueil() {
  const out = []; const auj = new Date();
  const plan = S.profil.plan;
  if (plan && plan.semaine === idSemaine(auj) && plan.jours) out.push('Ce que tu avais prévu aujourd’hui : <b>' + plan.jours[jourIdx(auj)] + ' jeton' + (plan.jours[jourIdx(auj)] > 1 ? 's' : '') + '</b>.');
  if (auj.getDay() === 0) out.push('C’est dimanche : pense à faire le bilan de ta semaine avec un adulte (Mes outils, « Ma semaine »).');
  const ev = ((S.docs.agenda && S.docs.agenda.evenements) || []).filter((e) => { const d = new Date(e.date + 'T12:00'); const diff = (d - new Date(isoJour(auj) + 'T12:00')) / 86400000; return diff >= 0 && diff <= 7; }).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 2);
  ev.forEach((e) => out.push('Bientôt : <b>' + esc(e.titre) + '</b>, ' + esc(new Date(e.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })) + '.'));
  return out.length ? `<div class="astuce" style="flex-direction:column;gap:4px">${out.map((t) => `<span>${t}</span>`).join('')}</div>` : '';
}

// Plages horaires : « demain à 8 h », « samedi à 9 h 30 »…
function quandRouvre(iso) {
  if (!iso) return 'plus tard';
  const d = new Date(iso); const auj = new Date(); const h = d.getHours() + ' h' + (d.getMinutes() ? ' ' + String(d.getMinutes()).padStart(2, '0') : '');
  const jours = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(auj.getFullYear(), auj.getMonth(), auj.getDate())) / 86400000);
  return (jours === 0 ? 'aujourd’hui' : jours === 1 ? 'demain' : d.toLocaleDateString('fr-FR', { weekday: 'long' })) + ' à ' + h;
}
function heureFermeture(finDans) { const d = new Date(Date.now() + finDans * 60000); return d.getHours() + ' h' + (d.getMinutes() ? ' ' + String(d.getMinutes()).padStart(2, '0') : ''); }
function vueAccueil() {
  const a = S.accueil; const restants = jetonsRestants(); const max = Math.max(0, Math.min(S.config.maxParSeance, jetonsAujourdhui()));
  // Temps par jour atteint, mais des jetons restent pour la semaine : ce sera pour demain.
  const finJour = restants > 0 && max === 0;
  const choisi = typeof portraitSrc === 'function' ? portraitSrc() : S.profil.avatar;
  const portrait = choisi && (S.profil.avatar || (S.profil.bureau && S.profil.bureau.portrait)) ? `<img src="${esc(choisi)}" alt="">` : `<img src="${imgCompa(restants === 0 ? 'attend' : 'portrait', null, 'salut')}" alt="">`;
  const h = new Date(); const heure = String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0');
  let corps;
  const rappels = rappelsAccueil();
  if (a.etape === 'tirelire') {
    if (a.jetons > max) a.jetons = max;
    if (a.jetons < 1 && max >= 1) a.jetons = 1;
    const pieces = Array.from({ length: restants }, (_, i) => `<span class="jeton ${i < a.jetons && !a.aDeuxPin ? 'pris' : ''}">15</span>`).join('');
    const vide = restants === 0 || finJour;
    const pl = S.config.plage;
    if (pl && !pl.ouverte) {
      corps = `<h1>Bonjour ${esc(prenom())} !</h1>
      <p class="chapo">Ce n’est pas l’heure de l’ordinateur. Il se réveille <b>${esc(quandRouvre(pl.rouvre))}</b>.</p>
      <p class="muet" style="margin:0">En attendant : un livre, des feutres, une construction, un jeu dehors… ou une séance avec un adulte.</p>
      <div class="rang">${pieces || ''}</div>
      <div class="rang entre"><button class="btn doux" data-a="aDeux">À deux avec un adulte</button><button class="btn" data-a="eteindre">Éteindre</button></div>`;
    } else {
    corps = `<h1>Bonjour ${esc(prenom())} !</h1>
      <p class="chapo">Il reste <b>${restants} jeton${restants > 1 ? 's' : ''}</b> dans ta tirelire cette semaine.</p>
      <div class="rang">${pieces || '<span class="muet">Ta tirelire est vide jusqu’à lundi.</span>'}</div>
      ${finJour ? '<p class="muet temps-jour-fini" style="margin:0">Pour aujourd’hui, c’est fini : tes jetons t’attendent demain. En attendant : un livre, des feutres, une construction, un jeu dehors… ou une séance avec un adulte.</p>' : ''}
      ${rappels}
      ${vide ? '' : `<div class="rang entre"><div class="compteur"><button class="rond" data-a="jetonsMoins" aria-label="un de moins">−</button><span class="val">${a.jetons}</span><button class="rond" data-a="jetonsPlus" aria-label="un de plus">+</button></div><span class="titre" style="font-size:22px">${a.jetons * 15} minutes</span></div><p class="muet" style="margin:0">Au maximum ${S.config.maxParSeance} jetons par séance${typeof S.config.resteJour === 'number' && S.config.resteJour < S.config.maxParSeance ? `, et encore ${S.config.resteJour} aujourd’hui` : ''}. Ceux que tu ne commences pas reviennent dans ta tirelire.</p>`}
      ${pl && pl.finDans !== null && pl.finDans < a.jetons * 15 && !vide ? `<p class="muet" style="margin:0">L’ordinateur se met en pause à ${esc(heureFermeture(pl.finDans))} : il te reste ${pl.finDans} minutes.</p>` : ''}
      <div class="rang entre"><button class="btn doux" data-a="aDeux">À deux avec un adulte (gratuit)</button>${vide ? '<button class="btn" data-a="eteindre">Éteindre</button>' : '<button class="btn grand" data-a="versIntention">Suivant</button>'}</div>`;
    }
  } else {
    corps = `<h1>Aujourd’hui, je viens pour…</h1><p class="chapo">${a.aDeuxPin ? 'Séance à deux : profitez-en !' : a.jetons * 15 + ' minutes à toi.'} Choisis ce que tu veux faire, ça t’aidera à ne pas te perdre.</p>
      <div class="rang">${D.catalogue.INTENTIONS.map((x) => `<button class="puce ${a.intention === x.id ? 'on' : ''}" data-a="intention" data-id="${x.id}">${esc(x.texte)}</button>`).join('')}</div>
      <input class="champ" data-in="libre" maxlength="80" value="${esc(a.libre)}" placeholder="Ou écris-le avec tes mots">
      <div class="rang"><span class="muet">Et comment tu te sens ? (si tu veux)</span>${HUMEURS.map((h) => `<button class="puce ${a.humeur === h ? 'on' : ''}" data-a="humeur" data-h="${h}">${h}</button>`).join('')}</div>
      <div class="rang entre"><button class="btn doux" data-a="versTirelire">Retour</button><button class="btn grand" data-a="commencer" ${a.intention || a.libre.trim() ? '' : 'disabled'}>C’est parti</button></div>`;
  }
  return `<div class="plein"><div class="rang" style="gap:48px;align-items:center;flex-wrap:nowrap"><div class="section" style="align-items:center"><span class="heure">${heure}</span><div class="compagnon" style="width:200px;height:200px">${portrait}</div></div><div class="carte verre" style="width:min(640px,60vw)">${corps}</div></div></div>`;
}

// ---------- BUREAU : voir bureau.js (bureau, barre des tâches, menu Flocon, Personnaliser) ----------
function majPied() { const p = $('#pied'); if (p) p.innerHTML = piedHtml(); }

// ---------- Badges : un logiciel ou un site utilisé des jours différents (pas le temps passé, pas les clics) ----------
const PALIERS = [{ jours: 1, nom: 'Je découvre' }, { jours: 4, nom: 'Je me débrouille' }, { jours: 10, nom: 'Je maîtrise' }];
const cleBadge = (t) => t.type + ':' + t.ref;
function palier(t) {
  return 0; // pas de paliers affichés à l'enfant (principe : pas de badges)
  // eslint-disable-next-line no-unreachable
  const b = (S.profil.badges || {})[cleBadge(t)]; const n = b ? b.jours.length : 0;
  let p = 0; PALIERS.forEach((x, i) => { if (n >= x.jours) p = i + 1; });
  return p;
}
function noterBadge(t) {
  if (t.type !== 'logiciel' && t.type !== 'site') return;
  const jour = new Date().toISOString().slice(0, 10);
  S.profil.badges = S.profil.badges || {};
  const b = S.profil.badges[cleBadge(t)] = S.profil.badges[cleBadge(t)] || { jours: [] };
  if (b.jours.includes(jour)) return;
  const avant = palier(t);
  b.jours = b.jours.concat([jour]).slice(-PALIERS[PALIERS.length - 1].jours);
  const apres = palier(t);
  sauverProfil();
  // Plus de « Nouveau badge » ni d'étoiles (principe de Flocon : pas de badges). Les jours restent notés pour le parent.
}
// « Nouveau » : les tuiles arrivées avec une mise à jour, tant qu'elle ne les a pas ouvertes.
const NOUVEAUTES = ['interne:quadrillage', 'interne:revisions', 'interne:clavier', 'interne:animation', 'interne:mains', 'interne:histoires', 'interne:bd', 'interne:coloriages', 'interne:cubes', 'site:arcade', 'interne:ecole', 'interne:fiches', 'interne:ecrans'];
function tuilesConnues() {
  if (!S.profil.tuilesConnues) {
    const toutes = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).map(cleBadge);
    S.profil.tuilesConnues = S.profil.atelierFait ? toutes.filter((k) => !NOUVEAUTES.includes(k)) : toutes; sauverProfil();
  }
  return S.profil.tuilesConnues;
}
function noterTuileVue(t) { const k = cleBadge(t); const l = tuilesConnues(); if (!l.includes(k)) { l.push(k); sauverProfil(); } }
function vueBadges() {
  const toutes = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles);
  const vus = toutes.filter((t, i) => palier(t) && toutes.findIndex((x) => cleBadge(x) === cleBadge(t)) === i);
  if (!vus.length) return '<div class="panneau"><h3>Mes badges</h3><span class="muet">Chaque logiciel ou site que tu utilises des jours différents te donne un badge : « Je découvre », puis « Je me débrouille » au bout de 4 jours, et « Je maîtrise » au bout de 10.</span></div>';
  return `<div class="panneau"><h3>Mes badges</h3><div class="badges">${vus.map((t) => { const p = palier(t); const n = S.profil.badges[cleBadge(t)].jours.length; const suite = PALIERS[p]; return `<div class="badge"><span class="etoiles">${'★'.repeat(p)}${'☆'.repeat(PALIERS.length - p)}</span><b>${esc(t.nom)}</b><span>${esc(PALIERS[p - 1].nom)}</span><span class="muet">${suite ? `Encore ${suite.jours - n} jour${suite.jours - n > 1 ? 's' : ''} pour « ${esc(suite.nom)} »` : 'Badge complet'}</span></div>`; }).join('')}</div></div>`;
}

function tuilesRubrique(r) {
  if (r.id === 'jeux') {
    const jeux = jeuxChoisis().map((j) => ({ type: 'jeu', ref: j.id, nom: j.nom, sous: 'Choisi avec un adulte', icone: D.catalogue.ICONES.manette, couleur: '#5B3FD6' }));
    return [{ type: 'logiciel', ref: 'minecraft', nom: 'Minecraft', sous: 'Édition Java, en solo', icone: D.catalogue.ICONES.cube, couleur: 'var(--vert)' }].concat(jeux);
  }
  // Les tuiles regroupées (la porte « Dessiner », remplacée dans le menu par la section « Dessiner » ; Mon livre dans
  // « Mon cahier ») ne sont pas dans le menu : la recherche les trouve encore (tuilesRegroupees, bureau.js).
  return r.tuiles.filter((t) => !t.regroupe && tuileOuverte(t));
}
const tuileOuverte = (t) => (!t.niveau || t.niveau <= niveau()) && !(t.type === 'logiciel' && (D.absents || []).includes(t.ref));
function tuilesRegroupees() { return D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).filter((t) => t.regroupe && tuileOuverte(t)); }
// Les jeux choisis par l'adulte, toujours avec un nom : un jeu enregistré sans son nom (ancien format, liste Steam
// relue autrement : « name », « appid », ou l'identifiant seul) prend le nom lu dans Steam, sinon « Jeu ».
function jeuxChoisis() {
  return (S.config.jeux || []).map((j) => {
    const o = j && typeof j === 'object' ? j : { id: j };
    const id = String(o.id || o.appid || o.ref || '');
    const nom = String(o.nom || o.name || (S.nomsSteam && S.nomsSteam[id]) || '').trim();
    if (!nom && id && !S.nomsSteam && F.jeuxSteam) { S.nomsSteam = {}; Promise.resolve(F.jeuxSteam()).then((l) => { (l || []).forEach((x) => { S.nomsSteam[String(x.id)] = x.nom; }); if (S.ecran === 'bureau') render(); }).catch(() => {}); }
    return { id, nom: nom || 'Jeu' };
  }).filter((j) => j.id);
}

// ---------- Aujourd'hui : une bande sobre en haut du menu Flocon, catégorie « Tout » (niveaux 1 et 2) ----------
// Au plus trois choses utiles : une idée, sa dernière création, ce qui l'attend (des cartes à revoir,
// une dictée de l'adulte). Pas de compteur ni de points : rien qui pousse à rester sur l'écran.
function aujourdhuiHtml() {
  const a = S.auj || {};
  const el = [`<button class="auj-el" data-a="aujIdee"><span class="auj-ic">💡</span><span><b>Une idée d’activité</b><br><span class="muet">Si tu ne sais pas quoi faire</span></span></button>`];
  if (a.creation) el.push(`<button class="auj-el" data-a="aujGalerie">${a.creation.type === 'image' ? `<img src="${esc(a.creation.url)}" alt="">` : `<span class="auj-ic">${a.creation.type === 'video' ? '🎬' : '🎵'}</span>`}<span><b>Ta dernière création</b><br><span class="muet">${esc(a.creation.nom)}</span></span></button>`);
  if (a.revoir) el.push(`<button class="auj-el" data-a="aujReviser"><span class="auj-ic">🗂</span><span><b>${a.revoir === 'dictee' ? 'Ta dictée t’attend' : 'Des cartes à revoir'}</b><br><span class="muet">Dans « Je révise »</span></span></button>`);
  return `<div class="aujourdhui"><span class="auj-titre">Aujourd’hui</span>${el.join('')}</div>`;
}
async function chargerAujourdhui() {
  if (S.auj && Date.now() - S.auj.le < 60000) return;
  S.auj = Object.assign({}, S.auj, { le: Date.now() });
  const n = { le: S.auj.le, creation: null, revoir: null };
  try { const l = await F.creations(); n.creation = (l || []).find((f) => f.type === 'image' || f.type === 'video') || null; } catch (e) { /* rien */ }
  try {
    if (typeof revCharger === 'function' && typeof revTousLesPaquets === 'function') {
      await revCharger();
      const p = revProfil();
      if (!(p.jour && p.jour.date === revAujourdhui() && p.jour.fini)) {
        const actifs = revTousLesPaquets().filter(revActif);
        if (actifs.some((pq) => pq.parAdulte && pq.cartes.some((c) => !p.cartes[revCle(pq, c)]))) n.revoir = 'dictee';
        else if (actifs.some((pq) => revDues(pq).length)) n.revoir = 'cartes';
      }
    }
  } catch (e) { /* rien */ }
  S.auj = n;
  const z = document.getElementById('aujourdhui'); if (z) z.innerHTML = aujourdhuiHtml();
}

// ---------- vues internes ----------
// Dans une fenêtre du bureau, la barre de titre a déjà « Fermer » : l'outil n'ajoute son « ‹ » que pour revenir
// en arrière à l'intérieur (un texte → la liste du cahier). Seulement pour les outils simples, dont tout l'état
// est dans S.vue (ceux qui ont leurs propres étapes, comme la BD ou les coloriages, gardent toujours leur « ‹ »).
const OUTILS_SIMPLES = ['dessiner', 'permis', 'semaine', 'agenda', 'idee', 'projet', 'exposes', 'cahier', 'fiches', 'ecrans', 'pourquoi', 'carnetLecture', 'journal', 'photos', 'musique', 'livresAudio', 'films', 'minuteur', 'dossiers', 'perso'];
function retourFermerait() {
  const v = S.vue; if (S.ecran !== 'bureau' || !v || !OUTILS_SIMPLES.includes(v.ref)) return false;
  return !((v.fichier && (v.ref === 'cahier' || v.ref === 'exposes')) || (v.id && (v.ref === 'fiches' || v.ref === 'ecrans')));
}
function entete(titre, extra) { return `<div class="entete">${retourFermerait() ? '' : '<button class="retour" data-a="fermerVue" aria-label="Retour">‹</button>'}<h2>${esc(titre)}</h2>${extra || ''}</div>`; }

function vueInterne() {
  const v = S.vue;
  const fn = { dessiner: () => vueDessiner(), permis: vuePermis, semaine: vueSemaine, agenda: vueAgenda, idee: vueIdee, projet: vueProjet, exposes: vueExposes, cahier: vueCahier, fiches: vueFiches, revisions: () => vueRevisions(), ecrans: vueEcrans, pourquoi: vuePourquoi, carnetLecture: vueLectures, journal: vueJournal, photos: vuePhotos, musique: () => vueMusique('Ma musique', 'musique', 'Pas encore de musique. Un adulte peut en ajouter dans le dossier Musique.'), livresAudio: () => vueMusique('Mes livres audio', 'livresAudio', 'Pas encore de livre audio. Un adulte peut en déposer dans Musique, « Mes livres audio ».'), films: vueFilms, animation: () => vueAnimation(), mains: () => vueMains(), histoires: () => vueHistoires(), bd: () => vueBD(), coloriages: () => vueColoriages(), ecole: () => vueEcole(), clavier: () => vueClavier(), quadrillage: () => vueQuadrillage(), cubes: () => (window.vueCubes ? window.vueCubes() : ''), minuteur: vueMinuteur, dossiers: vueDossiers, perso: () => vuePerso() }[v.ref];
  return fn ? fn() : entete('Bientôt');
}

// ---------- Fiches de révision et Écrans malins : une leçon courte, puis un petit quiz corrigé ----------
// Résultats dans le profil (meilleur score par fiche), jamais envoyés ailleurs.
function lecon(liste, id) { return liste.find((x) => x.id === id); }
function vueQuiz(x, nomListe) {
  const v = S.vue; const etoiles = (n, t) => '★'.repeat(n) + '☆'.repeat(t - n);
  if (v.q === undefined) {
    return `<div class="section quiz">${entete(x.titre, x.niveau ? `<span class="etiquette">${esc(x.niveau)}</span>` : '')}
      <div class="panneau"><h3>À retenir</h3><ul class="retenir">${x.retenir.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>${x.exemple ? `<div class="astuce"><b>Exemple</b><span>${esc(x.exemple)}</span></div>` : ''}</div>
      <div class="rang fin"><button class="btn" data-a="quizCommencer">Je m’entraîne (${x.questions.length} questions)</button></div></div>`;
  }
  if (v.q >= x.questions.length) {
    const bons = v.reponses.filter((r, i) => r === x.questions[i].bonne).length;
    const parfait = bons === x.questions.length;
    return `<div class="section quiz">${entete(x.titre)}<div class="panneau ${parfait ? 'fete' : ''}" style="align-items:center;text-align:center">${parfait ? pluieDeFlocons(28) + '<span class="tampon">Sans faute !</span>' : ''}<span class="etoiles-quiz">${etoiles(bons, x.questions.length)}</span><h3>${bons} sur ${x.questions.length}</h3>
      <p class="muet">${bons === x.questions.length ? 'Tout juste ! Tu peux passer à une autre fiche.' : 'Relis « À retenir », puis réessaie : c’est comme ça qu’on apprend.'}</p>
      <div class="rang"><button class="btn doux" data-a="quizRelire">Relire la leçon</button><button class="btn" data-a="quizCommencer">Recommencer</button><button class="btn doux" data-a="fermerVue">${nomListe}</button></div></div></div>`;
  }
  const q = x.questions[v.q]; const rep = v.reponses[v.q];
  const ordre = (v.ordres && v.ordres[v.q]) || q.choix.map((_, i) => i);
  const bouton = (i) => { const c = q.choix[i]; const etat = rep === undefined ? '' : i === q.bonne ? 'juste' : i === rep ? 'faux' : 'eteint'; return `<button class="choix ${etat}" data-a="quizRepondre" data-i="${i}" ${rep === undefined ? '' : 'disabled'}>${esc(c)}</button>`; };
  return `<div class="section quiz">${entete(x.titre, `<span class="etiquette">Question ${v.q + 1} sur ${x.questions.length}</span>`)}
    <div class="panneau"><h3>${esc(q.q)}</h3><div class="choix-quiz">${ordre.map(bouton).join('')}</div>${v.pluie ? pluieDeFlocons(v.pluie) : ''}
    ${rep === undefined ? '' : `<div class="astuce ${rep === q.bonne ? 'ok' : 'non'}"><b>${rep === q.bonne ? 'C’est juste.' : 'Pas tout à fait.'}</b><span>${esc(q.pourquoi)}</span></div><div class="rang fin"><button class="btn" data-a="quizSuivant">${v.q + 1 < x.questions.length ? 'Question suivante' : 'Voir mon résultat'}</button></div>`}</div></div>`;
}
// Une pluie de flocons, en CSS : n flocons qui tombent une fois, à des places et vitesses différentes.
function pluieDeFlocons(n) {
  let h = '<div class="pluie" aria-hidden="true">';
  for (let i = 0; i < n; i++) h += `<span style="left:${Math.round(Math.random() * 96)}%;animation-delay:${(Math.random() * 0.6).toFixed(2)}s;animation-duration:${(1.4 + Math.random() * 1.2).toFixed(2)}s;font-size:${14 + Math.round(Math.random() * 16)}px">❄</span>`;
  return h + '</div>';
}
const MOTS_BRAVO = ['Exactement.', 'C’est juste.', 'Bien vu.'];
const MOTS_COURAGE = ['Presque ! Lis bien la correction.', 'Pas grave : c’est en se trompant qu’on retient.', 'On réessaiera tout à l’heure, tu vas l’avoir.'];
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
function melanger(n) { const l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }

function scoreDe(cle) { return ((S.profil.quiz || {})[cle] || {}).meilleur; }
function vueFiches() {
  const v = S.vue; const F_ = D.catalogue.FICHES;
  if (v.id) return vueQuiz(lecon(F_, v.id), 'Mes fiches');
  const m = v.matiere || 'maths';
  const onglets = D.catalogue.MATIERES.map((x) => `<button class="${x.id === m ? 'on' : ''}" data-a="fichesMatiere" data-m="${x.id}">${esc(x.nom)}</button>`).join('');
  const reussie = (f) => scoreDe(f.id) === f.questions.length;
  const medailles = D.catalogue.MATIERES.filter((x) => F_.filter((f) => f.matiere === x.id).every(reussie)).map((x) => `<span class="medaille">🏅 Médaille de ${esc(x.nom)}</span>`).join('');
  const faites = F_.filter((f) => f.matiere === m && reussie(f)).length; const total = F_.filter((f) => f.matiere === m).length;
  const liste = F_.filter((f) => f.matiere === m).map((f) => { const s = scoreDe(f.id); return `<button class="ligne" data-a="ouvrirFiche" data-id="${f.id}"><span class="grow"><b>${esc(f.titre)}</b><br><span class="muet">${esc(f.niveau)}</span></span><span class="etoiles-ligne">${s === undefined ? '' : '★'.repeat(s) + '☆'.repeat(f.questions.length - s)}</span></button>`; }).join('');
  return `<div class="section">${entete('Mes fiches', '<span class="etiquette">sans Internet</span>')}${typeof revCarteFiches === 'function' ? revCarteFiches() : ''}${vueDefi()}${medailles ? `<div class="rang">${medailles}</div>` : ''}
    <div class="etapes-expose onglets-fiches">${onglets}</div>
    <div class="progression"><span style="width:${Math.round(100 * faites / total)}%"></span></div><span class="muet">${faites} fiche${faites > 1 ? 's' : ''} sur ${total} en sans-faute : toutes pour la médaille.</span>
    <div class="liste">${liste}</div></div>`;
}

// Défi du jour : une question tirée des fiches, la même toute la journée. Réussie, elle rapporte un flocon
// pour la collection. Une seule par jour : on revient le lendemain, pas de course.
function questionDuJour() {
  const toutes = D.catalogue.FICHES.flatMap((f) => f.questions.map((q) => ({ f, q })));
  const jour = new Date().toISOString().slice(0, 10);
  let h = 0; for (const c of jour + (S.profil.prenom || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { jour, ...toutes[h % toutes.length] };
}
function vueDefi() {
  const { jour, f, q } = questionDuJour(); const d = S.profil.defi || {}; const fait = d.jour === jour;
  const flocons = S.profil.flocons || 0;
  const collection = `<span class="muet">Ma collection : ${flocons} flocon${flocons > 1 ? 's' : ''} ${'❄'.repeat(Math.min(flocons, 20))}${flocons > 20 ? '…' : ''}</span>`;
  if (fait) return `<div class="panneau defi">${S.vue && S.vue.pluieDefi ? pluieDeFlocons(16) : ''}<h3>Défi du jour</h3><span>${d.juste ? 'Réussi ! Un flocon de plus dans ta collection.' : 'Raté de peu. ' + esc(q.pourquoi)} Reviens demain pour un nouveau défi.</span>${collection}</div>`;
  return `<div class="panneau defi"><h3>Défi du jour <span class="muet">· ${esc(f.titre)}</span></h3><b>${esc(q.q)}</b>
    <div class="choix-quiz">${q.choix.map((c, i) => `<button class="choix" data-a="defiRepondre" data-i="${i}">${esc(c)}</button>`).join('')}</div>${collection}</div>`;
}
function vueEcrans() {
  const v = S.vue; const L = D.catalogue.ECRANS;
  if (v.id) return vueQuiz(lecon(L, v.id), 'Internet sans piège');
  const faites = L.filter((x) => scoreDe(x.id) === x.questions.length).length;
  return `<div class="section">${entete('Internet sans piège', `<span class="etiquette">${faites} sur ${L.length}</span>`)}
    <p class="muet" style="margin:0">Six petites leçons pour bien utiliser Internet et les écrans. À la fin, tu sais protéger tes infos et repérer les pièges.</p>
    ${faites === L.length ? '<div class="panneau"><b>Les six leçons sont faites.</b> <span class="muet">Tu sais protéger tes infos, repérer les pièges et t’arrêter. Tu peux les relire quand tu veux.</span></div>' : ''}
    <div class="liste">${L.map((x) => { const s = scoreDe(x.id); return `<button class="ligne" data-a="ouvrirFiche" data-id="${x.id}"><span class="grow"><b>${esc(x.titre)}</b></span><span class="etoiles-ligne">${s === undefined ? '' : '★'.repeat(s) + '☆'.repeat(x.questions.length - s)}</span></button>`; }).join('')}</div></div>`;
}

// ---------- Mon cahier : écrire sans se perdre dans un traitement de texte ----------
function vueCahier() {
  const v = S.vue; const liste = (S.docs.textes || []).slice().sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
  if (v.fichier) {
    const x = liste.find((e) => e.fichier === v.fichier); if (!x) return entete('Mon cahier');
    const mots = String(x.texte || '').trim().split(/\s+/).filter(Boolean).length;
    return `<div class="section cahier">${entete('Mon cahier', `<span class="etiquette">${mots} mot${mots > 1 ? 's' : ''}</span>`)}
      <input class="champ titre-texte" data-in="texteTitre" value="${esc(x.titre || '')}" placeholder="Le titre de mon texte">
      <textarea class="champ page-texte" data-in="texteCorps" placeholder="Il était une fois…">${esc(x.texte || '')}</textarea>
      <div class="rang entre"><span class="muet">Tout est enregistré au fur et à mesure, dans Documents, Mes textes.</span>
      <span class="rang"><button class="btn doux" data-a="ouvrirLivre" title="Écrire, illustrer, imprimer en petit livre">En faire un livre</button><button class="btn doux" data-a="texteImprimer">Imprimer</button>${outilOuvert('logiciel', 'writer') ? '<button class="btn doux" data-a="texteWriter">Mettre en page dans Writer</button>' : ''}</span></div></div>`;
  }
  return `<div class="section">${entete('Mon cahier')}
    <div class="panneau"><div class="rang"><input class="champ" data-in="nouveauTexte" placeholder="Le titre de ton nouveau texte" value="${esc(v.titre || '')}"><button class="btn" data-a="creerTexte">Commencer</button></div></div>
    <div class="rang entre cahier-livre"><span class="muet">Une histoire finie ? Illustre-la et imprime-la en vrai petit livre.</span><button class="btn doux petit" data-a="ouvrirLivre">En faire un livre</button></div>
    <div class="liste">${liste.map((x) => `<button class="ligne" data-a="ouvrirTexte" data-f="${esc(x.fichier)}"><span class="grow"><b>${esc(x.titre || 'Sans titre')}</b><br><span class="muet">${esc(String(x.texte || '').slice(0, 90))}</span></span><span class="muet">${x.modifie ? esc(new Date(x.modifie).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })) : ''}</span></button>`).join('') || '<p class="muet">Ton cahier est vide pour l’instant. Une histoire, une lettre, une liste de choses que tu aimes : tout commence par un titre.</p>'}</div></div>`;
}
function sauverTexte() {
  const x = (S.docs.textes || []).find((e) => e.fichier === S.vue.fichier); if (!x) return;
  x.modifie = new Date().toISOString();
  const { fichier, ...c } = x; sauverPlusTard(() => F.ecrireDoc('textes', fichier, c), 'textes:' + fichier);
}

// Mes exposés : vueExposes() et ses actions sont dans exposes.js.

function vuePermis() {
  const n = niveau(); const P = D.catalogue.PERMIS; const suivant = P.find((x) => x.n === n + 1);
  const m = S.profil.missions || {};
  // Chaque niveau : ce qu'il ouvre, et ce qu'il change sur le bureau (en mots simples).
  const niveaux = P.map((x) => `<div class="ligne permis-niveau" data-n="${x.n}" style="${x.n === n ? 'box-shadow:0 0 0 3px var(--bleu)' : ''}${x.n > n ? ';opacity:.6' : ''}"><span class="etiquette" style="${x.n <= n ? 'background:var(--bleu);color:#fff' : ''}">Niveau ${x.n}</span><span class="grow"><b>${esc(x.nom)}</b><br><span class="muet">${esc(x.ouvre)}</span>${(x.bureau || []).length ? `<span class="permis-bureau"><b>Sur ton bureau :</b> ${x.bureau.map(esc).join(' ')}</span>` : ''}${x.n === n && n >= 2 ? '<button class="btn doux petit" data-a="revoirVisiteNiveau">Revoir la visite de mon bureau</button>' : ''}</span>${x.n < n ? '<b style="color:var(--vert)">✓</b>' : x.n === n ? '<b style="color:var(--bleu)">Tu es ici</b>' : ''}</div>`).join('');
  let missions = '';
  if (suivant) {
    const mb = suivant.missionsBureau || [];
    const total = suivant.missions.length + mb.length;
    const faites = suivant.missions.filter((_, i) => m[suivant.n + '-' + i]).length + mb.filter((x) => m[suivant.n + '-b-' + x.id]).length;
    // La mission du bureau en cours : la première pas encore faite.
    const enCours = mb.find((x) => !m[suivant.n + '-b-' + x.id]);
    const ligneBureau = (x) => { const k = suivant.n + '-b-' + x.id; return `<div class="mission-ligne ${enCours === x ? 'mission-encours' : ''}"><button class="coche grow ${m[k] ? 'on' : ''}" data-a="mission" data-k="${k}"><span class="case">${m[k] ? '✓' : ''}</span>${esc(x.texte)}</button><button class="btn doux petit" data-a="montrerMission" data-k="${k}">👀 Montre-moi</button></div>`; };
    const bureau = mb.length ? `<h3 style="margin-top:6px">Sur le vrai bureau</h3><p class="muet" style="margin:0">Fais-le pour de vrai sur ton bureau : je le vois tout seul, et je le coche.</p>
      ${enCours ? `<div class="encours-bureau"><span class="etiquette">Ta mission en cours</span>${esc(enCours.texte)}</div>` : '<div class="encours-bureau"><b>Toutes les missions du bureau sont faites.</b></div>'}
      <div class="section" style="gap:8px">${mb.map(ligneBureau).join('')}</div>` : '';
    missions = `<div class="panneau"><h3>Pour passer au niveau ${suivant.n} : ${esc(suivant.nom)}</h3><p class="muet" style="margin:0">Coche ce que tu sais faire, puis montre-le à un adulte. C’est lui qui valide le passage avec son code.</p>
      <div class="section" style="gap:8px">${suivant.missions.map((t, i) => { const k = suivant.n + '-' + i; const g = (suivant.guides || [])[i]; const ouvert = S.vue && S.vue.guide === k;
        return `<div class="mission-ligne"><button class="coche grow ${m[k] ? 'on' : ''}" data-a="mission" data-k="${k}"><span class="case">${m[k] ? '✓' : ''}</span>${esc(t)}</button>${g ? `<button class="btn doux petit" data-a="guideMission" data-k="${k}">${ouvert ? 'Fermer' : '👀 Montre-moi'}</button>` : ''}</div>
        ${g && ouvert ? `<div class="guide-mission"><ol class="etapes-pause">${g.etapes.map((e, j) => `<li class="on"><span class="num">${j + 1}</span><span>${esc(e)}</span></li>`).join('')}</ol><p class="pouce">💡 ${esc(g.astuce)}</p>${g.entrainement ? '<div class="rang"><button class="btn" style="background:var(--vert)" data-a="entrainement">📂 Ouvrir mon dossier d’entraînement</button><span class="muet">Tu peux tout y essayer : rien de grave ne peut arriver.</span></div>' : ''}</div>` : ''}`; }).join('')}</div>
      ${bureau}
      <div class="rang entre"><span class="etiquette">${faites} sur ${total}</span><button class="btn" data-a="passerNiveau" ${faites === total ? '' : 'disabled'}>Je le montre à un adulte</button></div></div>`;
  } else missions = '<div class="panneau"><b>Tu as ton permis complet.</b><span class="muet">Tu sais te servir d’un ordinateur, et t’arrêter quand tu as fini.</span></div>';
  const ne = typeof nbEcole === 'function' ? nbEcole() : 0; const te = typeof ECOLE !== 'undefined' ? ECOLE.length : 10;
  // Sans étoiles ni total : la liste des jeux de l'école, chacun « Déjà fait » ou « À découvrir » (ecole.js).
  const ecole = `<div class="panneau affiche-ecole"><div class="grow"><h3>🖱️ L’école de l’ordinateur</h3><p class="muet" style="margin:4px 0 0">${ne === te ? 'Tous tes premiers pas sont faits.' : 'Les premiers pas : la souris, le clavier, les fenêtres, en petits jeux.'}</p>${typeof ecoleListeCourte === 'function' ? ecoleListeCourte() : ''}</div><button class="btn" style="background:var(--vert)" data-a="ouvrirEcole">${ne ? (ne === te ? 'Rejouer' : 'Continuer') : 'Commencer'}</button></div>`;
  return `<div class="section">${entete('Mon permis')}${n === 1 || ne < te ? ecole : ''}<div class="liste">${niveaux}</div>${missions}${n > 1 && ne === te ? ecole : ''}</div>`; // « Mes badges » retiré : pas de badges dans Flocon
}

function seancesDeLaSemaine(sem) {
  const j = ((S.etat && S.etat.journal) || []).filter((x) => x.debut && idSemaine(new Date(x.debut)) === sem);
  const f = ((S.docs.seances && S.docs.seances.seances) || []).filter((x) => x.date && idSemaine(new Date(x.date)) === sem);
  return { j, f };
}

function vueSemaine() {
  const auj = new Date(); const sem = S.vue.semaine || idSemaine(auj);
  const { j, f } = seancesDeLaSemaine(sem);
  const parJour = [0, 0, 0, 0, 0, 0, 0]; j.forEach((x) => { parJour[jourIdx(new Date(x.debut))] += x.minutes || 0; });
  const total = parJour.reduce((a, b) => a + b, 0); const maxJ = Math.max(30, ...parJour);
  const jetons = j.filter((x) => !x.aDeux).reduce((a, x) => a + (x.pris || 0) - (x.rendus || 0), 0);
  const fini = j.filter((x) => x.raison === 'fini').length;
  const fiertes = ['J’ai créé quelque chose', 'J’ai appris un truc', 'J’ai avancé mon exposé', 'J’ai joué', 'J’ai lu'];
  const barres = parJour.map((mn, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><div style="height:110px;width:100%;display:flex;align-items:flex-end;justify-content:center"><div style="width:60%;height:${Math.round(mn / maxJ * 100)}%;min-height:${mn ? 4 : 0}px;background:var(--vert);border-radius:var(--r-s) var(--r-s) 4px 4px"></div></div><span class="muet" style="font-size:12px">${JOURS[i].slice(0, 3)}</span><b style="font-size:12px">${mn ? mn + ' min' : ''}</b></div>`).join('');
  const sv = idSemaine(new Date(lundiDe(auj).getTime() + 7 * 86400000));
  const plan = S.vue.plan || ((S.profil.plan && S.profil.plan.semaine === sv) ? S.profil.plan.jours.slice() : [1, 1, 1, 1, 1, 2, 1]);
  S.vue.plan = plan; const somme = plan.reduce((a, b) => a + b, 0); const dispo = S.config.jetonsSemaine;
  return `<div class="section">${entete('Ma semaine', '<span class="etiquette">à faire avec un adulte</span>')}
    <div class="rang" style="gap:12px">${[['Temps d’écran', total + ' min'], ['Jetons dépensés', jetons + ' sur ' + S.config.jetonsSemaine], ['Séances', j.length], ['« J’ai fini » avant la fin', fini + ' sur ' + j.length]].map(([t, v]) => `<div class="panneau" style="flex:1;min-width:150px;gap:2px"><span class="muet" style="font-size:13px">${t}</span><b class="titre" style="font-size:24px">${v}</b></div>`).join('')}</div>
    <div class="panneau"><h3>Jour par jour</h3><div style="display:flex;gap:6px">${barres}</div></div>
    <div class="panneau"><h3>Ce dont j’ai été fière ou fier</h3>${f.length ? f.map((x) => `<div class="ligne"><span class="muet" style="width:90px">${esc(new Date(x.date).toLocaleDateString('fr-FR', { weekday: 'long' }))}</span><span class="grow">${(x.fierte || []).map((k) => esc(fiertes[k])).join(', ')}${x.texte ? ' : « ' + esc(x.texte) + ' »' : ''}${x.humeur ? ' <span class="etiquette">' + esc(x.humeur) + '</span>' : ''}</span></div>`).join('') : '<span class="muet">Rien de noté cette semaine.</span>'}</div>
    <div class="astuce"><b>À se demander ensemble</b><span>Qu’est-ce que tu as préféré ? Est-ce que le temps t’a semblé long ou court ? Qu’est-ce que tu aurais fait sans écran ?</span></div>
    <div class="panneau"><h3>Ma semaine prochaine</h3><p class="muet" style="margin:0">Répartis tes ${dispo} jetons. C’est un plan, pas une obligation : on le regardera dimanche prochain.</p>
      <div style="display:flex;gap:6px">${plan.map((v, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px"><span class="muet" style="font-size:12px">${JOURS[i].slice(0, 3)}</span><button class="rond" style="width:36px;height:36px;font-size:18px" data-a="planPlus" data-i="${i}">+</button><b class="titre" style="font-size:22px">${v}</b><button class="rond" style="width:36px;height:36px;font-size:18px" data-a="planMoins" data-i="${i}">−</button></div>`).join('')}</div>
      <div class="rang entre"><span class="etiquette" style="${somme > dispo ? 'background:var(--rouge-pale);color:var(--rouge)' : ''}">${somme} jeton${somme > 1 ? 's' : ''} sur ${dispo}</span><button class="btn" data-a="garderPlan" ${somme > dispo ? 'disabled' : ''}>Garder mon plan</button></div></div></div>`;
}

const TYPES_EV = { École: '#1F5FA8', Anniversaire: '#E0457B', Sport: 'var(--vert)', Sortie: '#E8892A', Autre: '#7C5CFA' };
function vueAgenda() {
  const ag = S.docs.agenda || { evenements: [] }; const v = S.vue;
  const mois = v.mois ? new Date(v.mois + '-01T12:00') : new Date(new Date().getFullYear(), new Date().getMonth(), 1, 12);
  const debut = lundiDe(new Date(mois.getFullYear(), mois.getMonth(), 1));
  const auj = isoJour(new Date());
  const cases = Array.from({ length: 42 }, (_, i) => { const d = new Date(debut.getTime() + i * 86400000); const iso = isoJour(d); const evs = ag.evenements.filter((e) => e.date === iso);
    return `<button data-a="choisirJour" data-d="${iso}" style="min-height:62px;border-radius:10px;padding:4px;text-align:left;background:${iso === v.date ? 'var(--bleu-pale)' : 'var(--surface-pleine)'};box-shadow:${iso === auj ? 'inset 0 0 0 2px #1F5FA8' : 'inset 0 0 0 1px rgba(20,24,60,.08)'};opacity:${d.getMonth() === mois.getMonth() ? 1 : .4};display:flex;flex-direction:column;gap:2px"><b style="font-size:12px">${d.getDate()}</b>${evs.slice(0, 2).map((e) => `<span style="font-size:10px;font-weight:800;color:#fff;background:${TYPES_EV[e.type] || '#7C5CFA'};border-radius:5px;padding:1px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.titre)}</span>`).join('')}</button>`; }).join('');
  const avenir = ag.evenements.filter((e) => e.date >= auj).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  const titreMois = mois.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return `<div class="section">${entete('Mon agenda')}
    <div class="rang" style="align-items:flex-start;gap:16px;flex-wrap:nowrap">
      <div class="panneau" style="flex:3"><div class="rang entre"><button class="btn doux petit" data-a="moisPrec">‹</button><h3 style="text-transform:capitalize">${esc(titreMois)}</h3><button class="btn doux petit" data-a="moisSuiv">›</button></div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${JOURS.map((j) => `<span class="muet" style="font-size:11px;text-align:center">${j.slice(0, 3)}</span>`).join('')}${cases}</div></div>
      <div class="section" style="flex:2">
        <div class="panneau"><h3>Ajouter</h3><input class="champ" type="date" data-in="evDate" value="${esc(v.date || auj)}"><input class="champ" data-in="evTitre" maxlength="60" placeholder="Quoi ?" value="${esc(v.titre || '')}">
          <div class="rang">${Object.keys(TYPES_EV).map((t) => `<button class="puce ${v.type === t ? 'on' : ''}" data-a="evType" data-t="${t}">${t}</button>`).join('')}</div><button class="btn" data-a="ajouterEv">Noter</button></div>
        <div class="panneau"><h3>À venir</h3>${avenir.length ? avenir.map((e) => `<div class="ligne"><span style="width:10px;height:10px;border-radius:50%;background:${TYPES_EV[e.type] || '#7C5CFA'}"></span><span class="grow"><b>${esc(e.titre)}</b><br><span class="muet">${esc(new Date(e.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</span></span><button class="btn doux petit" data-a="supprimerEv" data-id="${esc(e.id)}">Effacer</button></div>`).join('') : '<span class="muet">Rien pour l’instant.</span>'}</div>
      </div></div></div>`;
}

function vueIdee() {
  const reste = 3 - ((S.seance && S.seance.tirages) || 0);
  return `<div class="section">${entete('Une idée d’activité')}
    <div class="idee">${esc(S.idee || '')}</div>
    <div class="rang" style="justify-content:center">
      <button class="btn" data-a="prendreIdee">Je prends celle-ci</button>
      ${reste > 0 ? `<button class="btn doux" data-a="autreIdee">Une autre (encore ${reste})</button>` : '<span class="muet">C’était la dernière pour aujourd’hui : souvent, la bonne idée est déjà là.</span>'}
    </div>
    <p class="muet" style="text-align:center;margin:0">Tu peux aussi la transformer : une idée, c’est juste un point de départ.</p>
    ${S.ideeOutils && S.ideeOutils.idee === S.idee ? `<div class="panneau idee-outils"><h3>Avec quoi tu commences ?</h3>
      <div class="tuiles">${S.ideeOutils.l.map((t, k) => `<button class="tuile" data-a="ideeOutil" data-k="${k}"><span class="ic" style="background:${t.couleur}">${ic(t.icone)}</span><span><span class="n">${esc(t.nom)}</span><br><span class="s">${esc(t.sous || '')}</span></span></button>`).join('')}</div>
      <p class="muet" style="margin:8px 0 0">Ou sur une feuille, avec tes crayons : l’écran peut attendre.</p></div>` : ''}</div>`;
}
// Les outils qui vont avec une idée (devinés d'après ses mots).
const OUTILS_IDEES = [
  [/film|journal t[ée]l[ée]vis/i, ['interne:animation']],
  [/enregistre|interview|bruitage|à voix haute|journal t[ée]l/i, ['logiciel:magneto', 'logiciel:audacity']],
  [/musique|chanson/i, ['site:songmaker', 'site:incredibox']],
  [/\bBD\b|case/i, ['interne:bd']],
  [/histoire|suite de ton livre|raconte/i, ['interne:histoires', 'interne:cahier']],
  [/lettre|recette|écris|pays/i, ['interne:cahier', 'logiciel:writer']],
  [/Scratch/i, ['logiciel:scratch']],
  [/dessine|portrait|monstre|affiche|carte|drapeau|r[êe]ve/i, ['logiciel:tuxpaint', 'logiciel:mypaint']],
  [/photographie|portrait/i, ['logiciel:camera']],
  [/Lego|construis|machine|ville/i, ['interne:cubes', 'interne:mains']],
  [/exposé|animal préféré/i, ['interne:exposes']],
  [/quiz/i, ['interne:fiches']]
];
function outilsPourIdee(idee) {
  const toutes = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles); const cles = [];
  OUTILS_IDEES.forEach(([re, l]) => { if (re.test(idee)) l.forEach((k) => { if (!cles.includes(k)) cles.push(k); }); });
  if (!cles.length) cles.push('logiciel:tuxpaint', 'interne:cahier');
  return cles.map((k) => toutes.find((t) => t.type + ':' + t.ref === k)).filter((t) => t && tuileOuverte(t)).slice(0, 4);
}

function vueProjet() {
  const p = D.catalogue.PROJETS[S.vue.id];
  // Writer avant le niveau 3 : « Mon cahier » à sa place (s'il n'y est pas déjà), sinon le bouton grisé « Niveau 3 ».
  const aCahier = p.outils.some(([type, ref]) => type === 'interne' && ref === 'cahier');
  const outils = p.outils.map(([type, ref, nom]) => (type === 'logiciel' && ref === 'writer' && !outilOuvert(type, ref) && !aCahier) ? ['interne', 'cahier', nom] : [type, ref, nom])
    .map(([type, ref, nom]) => boutonOutil(type, ref, nom, 'btn petit')).join('');
  return `<div class="section">${entete(p.titre)}<p class="chapo" style="margin:0">${esc(p.chapo)}</p>
    <div class="panneau"><div class="etapes-projet">${p.etapes.map(([t, d]) => `<div><span><b>${esc(t)}</b><br><span class="muet">${esc(d)}</span></span></div>`).join('')}</div>
    <div class="rang">${outils}<button class="btn doux petit" data-a="ouvrirDossier" data-d="creations">Mes créations</button></div></div></div>`;
}

function vuePourquoi() {
  const d = S.docs.pourquoi || { questions: [] };
  return `<div class="section">${entete('Mon carnet du Grand Pourquoi')}
    <div class="panneau"><div class="rang"><input class="champ" style="flex:1" data-in="nouvelleQuestion" placeholder="Une question qui te trotte dans la tête…" value="${esc(S.vue.q || '')}"><button class="btn" data-a="ajouterQuestion">Noter</button></div></div>
    <div class="liste">${d.questions.map((q, i) => `<div class="panneau"><div class="rang entre"><b style="font-size:17px">${esc(q.q)}</b><button class="btn doux petit" data-a="chercherVikidia" data-i="${i}">Chercher dans Vikidia</button></div><textarea class="champ" style="min-height:70px" data-in="reponse" data-i="${i}" placeholder="Ce que j’ai trouvé…">${esc(q.r || '')}</textarea></div>`).join('') || '<p class="muet">Aucune question pour l’instant.</p>'}</div></div>`;
}

function vueLectures() {
  const d = S.docs.lectures || { livres: [] }; const n = S.vue.n || {};
  return `<div class="section">${entete('Mon carnet de lecture')}
    <div class="panneau"><h3>J’ai lu…</h3><div class="rang"><input class="champ" style="flex:2" data-in="livreTitre" placeholder="Le titre" value="${esc(n.titre || '')}"><input class="champ" style="flex:1" data-in="livreAuteur" placeholder="L’auteur ou l’autrice" value="${esc(n.auteur || '')}"></div>
    <textarea class="champ" style="min-height:70px" data-in="livreAvis" placeholder="Ce que j’en ai pensé, mon passage préféré…">${esc(n.avis || '')}</textarea>
    <div class="rang entre"><div class="rang">${[1, 2, 3, 4, 5].map((k) => `<button class="puce ${n.note >= k ? 'on' : ''}" data-a="noteLivre" data-k="${k}">${k}</button>`).join('')}</div><button class="btn" data-a="ajouterLivre">Ranger dans mon carnet</button></div></div>
    <div class="liste">${d.livres.slice().reverse().map((l) => `<div class="ligne">${ic(D.catalogue.ICONES.livre, '#B0471B', 22)}<span class="grow"><b>${esc(l.titre)}</b> <span class="muet">${esc(l.auteur || '')}</span><br><span class="muet">${esc(l.avis || '')}</span></span><span class="etiquette">${'★'.repeat(l.note || 0)}</span></div>`).join('')}</div>
    <p class="muet">${d.livres.length} livre${d.livres.length > 1 ? 's' : ''} dans ton carnet.</p></div>`;
}

function vueJournal() {
  const d = S.docs.journal || { pages: [] };
  const code = S.profil.codeJournal ? '<button class="btn doux petit" data-a="enleverCodeJournal">Enlever mon code secret</button>' : '<button class="btn doux petit" data-a="mettreCodeJournal">Mettre un code secret</button>';
  return `<div class="section">${entete('Mon journal', '<span class="etiquette">rien que pour moi</span> ' + code)}
    <div class="panneau"><textarea class="champ" style="min-height:160px" data-in="pageJournal" placeholder="Aujourd’hui…">${esc(S.vue.texte || '')}</textarea><div class="rang fin"><button class="btn" data-a="ajouterPage">Ranger cette page</button></div></div>
    <div class="liste">${d.pages.slice().reverse().map((p) => `<div class="panneau"><span class="muet">${esc(new Date(p.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</span><span style="white-space:pre-wrap;line-height:1.5">${esc(p.texte)}</span></div>`).join('')}</div></div>`;
}

function vuePhotos() {
  const l = S.docs.photos || [];
  return `<div class="section">${entete('Mes photos', '<button class="btn petit" data-a="importerPhotos">Importer depuis mon appareil photo</button><button class="btn doux petit" data-a="ouvrirDossier" data-d="photos">Ouvrir le dossier</button>')}
    <p class="muet" style="margin:0">Branche ton appareil photo avec son câble, allume-le, puis clique sur « Importer ».</p>
    <div class="galerie">${l.map((p) => `<img src="${esc(p.url)}" alt="${esc(p.nom)}" loading="lazy">`).join('') || '<p class="muet">Pas encore de photo.</p>'}</div></div>`;
}

function vueMusique(titre, dossier, vide) {
  const l = S.docs.musique || []; const sel = S.vue.sel || {};
  return `<div class="section">${entete(titre, `<button class="btn petit" data-a="copierCasque" ${Object.values(sel).some(Boolean) ? '' : 'disabled'}>Copier sur mon casque</button><button class="btn doux petit" data-a="ouvrirDossier" data-d="${dossier}">Ouvrir le dossier</button>`)}
    <audio id="lecteur" controls ${S.vue.joue ? `src="${esc(S.vue.joue)}" autoplay` : ''}></audio>
    <div class="liste">${l.map((m, i) => `<div class="ligne"><button class="coche ${sel[i] ? 'on' : ''}" style="padding:0;background:none" data-a="choisirMorceau" data-i="${i}" aria-label="choisir"><span class="case">${sel[i] ? '✓' : ''}</span></button><button class="grow" style="text-align:left" data-a="jouer" data-i="${i}">${esc(m.nom)}</button></div>`).join('') || `<p class="muet">${esc(vide)}</p>`}</div></div>`;
}

function vueFilms() {
  const l = S.docs.films || [];
  return `<div class="section">${entete('Mes films')}
    ${S.vue.joue ? `<video controls autoplay src="${esc(S.vue.joue)}"></video><p class="muet" style="margin:0">Rien ne s’enchaîne après : quand c’est fini, c’est fini.</p>` : ''}
    <div class="liste">${l.map((m, i) => `<button class="ligne" data-a="jouerFilm" data-i="${i}">${ic(D.catalogue.ICONES.film, '#E0457B', 22)}<span class="grow">${esc(m.nom)}</span></button>`).join('') || '<p class="muet">Les films choisis avec un adulte apparaîtront ici (dossier Vidéos, « Mes films »).</p>'}</div></div>`;
}

function vueMinuteur() {
  const m = S.minuteur; const reste = m ? Math.max(0, Math.round((m.fin - Date.now()) / 1000)) : 0;
  const aff = m ? String(Math.floor(reste / 60)).padStart(2, '0') + ':' + String(reste % 60).padStart(2, '0') : '00:00';
  return `<div class="section">${entete('Minuteur')}<div class="panneau" style="align-items:center"><span class="titre" id="aff-minuteur" style="font-size:84px">${aff}</span>
    <div class="rang">${[1, 3, 5, 10, 15, 20].map((k) => `<button class="puce" data-a="minuteur" data-k="${k}">${k} min</button>`).join('')}<button class="btn doux petit" data-a="minuteurStop">Arrêter</button></div></div></div>`;
}

function vueDossiers() {
  const d = [['creations', 'Mes créations'], ['exposes', 'Mes exposés'], ['carnets', 'Mes carnets'], ['photos', 'Mes photos'], ['musique', 'Ma musique'], ['livresAudio', 'Mes livres audio'], ['films', 'Mes films']];
  return `<div class="section">${entete('Mes dossiers')}<p class="muet" style="margin:0">C’est le vrai explorateur de Windows : tu peux y ranger, renommer et créer des dossiers.</p><div class="tuiles">${d.map(([id, n]) => `<button class="tuile" data-a="ouvrirDossier" data-d="${id}"><span class="ic" style="background:var(--jaune)">${ic(D.catalogue.ICONES.dossier)}</span><span class="n">${n}</span></button>`).join('')}</div></div>`;
}

// ---------- FIN ----------
function vueFin() {
  const f = S.fin || (S.fin = { choix: [], texte: '' });
  const ch = ['J’ai créé quelque chose', 'J’ai appris un truc', 'J’ai avancé mon exposé', 'J’ai joué', 'J’ai lu'];
  const temps = f.temps ? `<p class="chapo">Ton temps est terminé pour aujourd’hui.</p>` : `<p class="chapo">Les jetons que tu n’as pas commencés retournent dans ta tirelire.</p>`;
  return `<div class="plein"><div class="carte verre" style="width:min(640px,92vw)"><div class="bulle-intro"><div class="compagnon" style="width:120px;height:120px"><img src="${imgCompa('aurevoir', null, 'baille')}" alt=""></div><div class="section"><h1>À bientôt ${esc(prenom())} !</h1>${temps}</div></div>
    <h3>De quoi es-tu fière ou fier aujourd’hui ?</h3><div class="rang">${ch.map((c, i) => `<button class="puce ${f.choix.includes(i) ? 'on' : ''}" data-a="fierte" data-i="${i}">${esc(c)}</button>`).join('')}</div>
    <input class="champ" data-in="fierteTexte" maxlength="120" value="${esc(f.texte)}" placeholder="Avec tes mots, si tu veux">
    <div class="rang fin"><button class="btn grand" data-a="auRevoir">Au revoir</button></div></div></div>`;
}

// ---------- voile (code, parent) ----------
function vueVoile() {
  const v = S.voile;
  if (v.type === 'pin') {
    const cases = Array.from({ length: 4 }, (_, i) => `<span>${v.saisie[i] ? '•' : ''}</span>`).join('');
    return `<div class="voile"><div class="carte verre" style="width:380px;align-items:center"><h2 style="text-align:center">${esc(v.titre)}</h2><div class="code">${cases}</div>${v.erreur ? '<p style="color:var(--rouge);margin:0">Ce n’est pas le bon code.</p>' : ''}<div class="pave">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button data-a="pin" data-k="${k}">${k}</button>`).join('')}<button data-a="pinAnnuler" style="font-size:14px">Annuler</button><button data-a="pin" data-k="0">0</button><button data-a="pinEffacer">⌫</button></div>${v.oubli ? '<button class="btn doux petit" data-a="codeJournalOublie">J’ai oublié mon code</button>' : ''}</div></div>`;
  }
  if (v.type === 'premiersPas') {
    const pas = D.catalogue.PREMIERS_PAS[v.t.ref] || [];
    return `<div class="voile"><div class="carte verre" style="width:min(560px,92vw)"><div class="bulle-intro"><div class="compagnon" style="width:96px;height:96px"><img src="${imgCompa('montre')}" alt=""></div><h2>Premiers pas avec ${esc(v.t.nom)}</h2></div>
      <ul class="pas-liste">${pas.map((p, i) => `<li><b>${i + 1}</b><span>${esc(p)}</span></li>`).join('')}</ul>
      <p class="muet" style="margin:0">Pour le reste, essaie, cherche, trompe-toi : c’est comme ça qu’on apprend un logiciel. Et si tu bloques vraiment, demande.</p>
      <div class="rang entre"><button class="btn doux" data-a="pasDebrouille">Je me débrouille</button><button class="btn" data-a="pasOuvrir">Ouvrir ${esc(v.t.nom)}</button></div></div></div>`;
  }
  if (v.type === 'parent') {
    const c = S.config; const jeuxOn = new Set((v.jeux || []).map((j) => j.id));
    const steam = v.steam || [];
    const sites = v.sites;
    return `<div class="voile"><div class="carte verre" style="width:min(760px,94vw)"><div class="entete"><h2>Espace parent</h2><button class="btn doux petit" data-a="fermerVoile">Fermer</button></div>
      ${typeof montrerPanneauParent === 'function' ? montrerPanneauParent() : ''}
      <div class="panneau"><h3>Tirelire</h3><div class="rang"><label>Jetons par semaine <input class="champ" style="width:90px" type="number" min="0" max="40" data-in="pJetons" value="${v.jetonsSemaine}"></label><label>Maximum par séance <input class="champ" style="width:90px" type="number" min="1" max="8" data-in="pMax" value="${v.maxParSeance}"></label><label>Ajouter tout de suite <input class="champ" style="width:90px" type="number" min="0" max="20" data-in="pAjout" value="${v.ajouter || 0}"></label></div><p class="muet" style="margin:0">Il reste ${jetonsRestants()} jetons cette semaine. Un jeton = 15 minutes.</p></div>
      ${panneauTempsJour(v)}
      ${panneauPlages(v)}
      <div class="panneau"><h3>Ses jeux</h3>${steam.length ? `<div class="rang">${steam.map((j) => `<button class="puce ${jeuxOn.has(j.id) ? 'on' : ''}" data-a="pJeu" data-id="${esc(j.id)}" data-nom="${esc(j.nom)}">${esc(j.nom)}</button>`).join('')}</div>` : '<p class="muet" style="margin:0">Aucun jeu Steam trouvé sur cet ordinateur. Installez-les depuis Steam (Steam Families), puis revenez ici.</p>'}</div>
      <div class="panneau"><h3>Sites en plus</h3><p class="muet" style="margin:0">Les sites des tuiles de Flocon sont toujours permis. Ajoutez ici d’autres sites, un domaine par ligne (par exemple « monecole.fr »). Rien d’autre ne s’ouvre, et les autres navigateurs sont bloqués sur sa session.</p><textarea class="champ" data-in="pSites" rows="4" placeholder="monecole.fr">${esc(sites)}</textarea></div>
      <div class="panneau"><h3>Permis</h3><div class="rang">${D.catalogue.PERMIS.map((x) => `<button class="puce ${Number(v.niveau) === x.n ? 'on' : ''}" data-a="pNiveau" data-n="${x.n}">${x.n}. ${esc(x.nom)}</button>`).join('')}</div><p class="muet" style="margin:0">Au niveau 3, Edge s’ouvre sur sa session, limité aux sites autorisés. Au niveau 4, elle peut fermer Flocon et la fin de séance laisse cinq minutes.</p></div>
      <div class="panneau"><h3>Sur votre téléphone</h3><p class="muet" style="margin:0">Voir la semaine, ajouter des jetons, changer le niveau ou terminer une séance depuis votre téléphone, connecté au Wi-Fi de la maison. Ouvrez cette adresse dans son navigateur, puis tapez votre code :</p><b class="adresse-parent">${(v.adresses || []).map(esc).join('<br>') || 'Cet ordinateur n’est pas connecté à un réseau.'}</b><span class="muet">Si la page ne s’ouvre pas : dans les paramètres Wi-Fi de cet ordinateur, réglez le réseau de la maison sur « Privé ».</span></div>
      <div class="panneau"><h3>Aides de Windows</h3><label class="rang aides-windows" style="flex-wrap:nowrap;align-items:flex-start;gap:10px"><input type="checkbox" data-in="pAides" ${v.aidesWindows ? 'checked' : ''} style="width:22px;height:22px;flex:none;margin-top:2px"><span>Aides de Windows pour lire et voir (Narrateur, Loupe, sous-titres)</span></label><p class="muet" style="margin:0">Cochée, la session de ${esc(prenom() || 'votre enfant')} peut ouvrir le Narrateur (Windows + Ctrl + Entrée), la Loupe (Windows + « + ») et les Sous-titres en direct (Windows + Ctrl + L, sur Windows 11). Non cochée, Flocon ne les autorise pas aux niveaux 1 à 3 (Windows peut quand même lancer certaines aides par ses raccourcis : à vérifier sur votre ordinateur). Au niveau 4, elles sont toujours permises. Attention : le Narrateur propose des liens d’aide qui peuvent ouvrir Internet.</p></div>
      <div class="panneau"><h3>Programmes interdits</h3><p class="muet" style="margin:0">Les navigateurs et l’invite de commandes le sont déjà. Ajoutez ici, un par ligne, le nom des programmes à bloquer sur sa session (par exemple les logiciels professionnels de la famille). Pour trouver un nom : clic droit sur le raccourci, Propriétés, la cible se termine par « nom.exe ».</p><textarea class="champ" data-in="pInterdits" rows="3" placeholder="exemple.exe">${esc(v.interdits || '')}</textarea></div>
      ${typeof revPanneauParent === 'function' ? revPanneauParent() : ''}
      <div class="panneau"><h3>Atelier de première connexion</h3><div class="rang entre"><span class="muet">Pour que ${esc(prenom() || 'votre enfant')} choisisse elle-même ou lui-même son compagnon, son monde et son portrait. Ses créations et sa tirelire ne bougent pas.</span><button class="btn doux petit" data-a="pRefaireAtelier">Refaire l’atelier</button></div></div>
      <div class="panneau"><h3>Changer le code</h3><input class="champ" style="max-width:200px" data-in="pNouveauPin" inputmode="numeric" maxlength="8" placeholder="Nouveau code" value="${esc(v.nouveauPin || '')}"></div>
      <div class="rang entre"><span class="muet">Les changements sont appliqués dans la minute.</span><button class="btn" data-a="pEnregistrer">Enregistrer</button></div></div></div>`;
  }
  return '';
}

// Temps par jour (espace parent) : par défaut, sur une nouvelle installation, 1 h en semaine, 1 h 30 le mercredi
// et le week-end (installer.ps1) ; une installation plus ancienne n'en a pas. Le gardien fait foi (tirelire.js, resteJour).
const TEMPS_JOUR_MODELE = { semaine: 60, mercredi: 90, weekend: 90 };
const dureeTexte = (m) => (m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''));
function panneauTempsJour(v) {
  const t = v.tempsJour;
  if (!t) return `<div class="panneau"><h3>Temps par jour</h3><div class="rang entre"><span class="muet">Aucune limite par jour : seulement les jetons de la semaine.</span><button class="btn doux petit" data-a="pTempsJourOn">Fixer un temps par jour</button></div></div>`;
  const choix = (j) => `<select class="champ" style="width:160px" data-in="pTempsJour" data-j="${j}"><option value="" ${t[j] === null ? 'selected' : ''}>Sans limite</option>${Array.from({ length: 17 }, (_, i) => i * 15).map((m) => `<option value="${m}" ${t[j] === m ? 'selected' : ''}>${m ? dureeTexte(m) : 'Pas d’ordinateur'}</option>`).join('')}</select>`;
  return `<div class="panneau temps-jour"><h3>Temps par jour</h3><p class="muet" style="margin:0">Le plus qu’elle ou il peut prendre de jetons dans une journée. Le temps « à deux » ne compte pas.</p>
    ${JOURS_PARENT.map(([j, nom]) => `<label class="rang entre" style="gap:6px 10px"><b>${nom}</b>${choix(j)}</label>`).join('')}
    <div class="rang fin"><button class="btn doux petit" data-a="pTempsJourOff">Retirer le temps par jour</button></div></div>`;
}

// Plages horaires (espace parent) : par défaut aucune ; « Activer » propose un modèle à ajuster.
const JOURS_PARENT = [['semaine', 'Lundi, mardi, jeudi, vendredi'], ['mercredi', 'Mercredi'], ['weekend', 'Samedi et dimanche']];
const PLAGES_MODELE = { semaine: { de: '08:00', a: '19:30' }, mercredi: { de: '09:00', a: '19:30' }, weekend: { de: '09:00', a: '20:00' }, vacances: false };
function panneauPlages(v) {
  const p = v.plages;
  if (!p) return `<div class="panneau"><h3>Plages horaires</h3><div class="rang entre"><span class="muet">Aucune : l’ordinateur s’ouvre à toute heure, dans la limite des jetons.</span><button class="btn doux petit" data-a="pPlagesOn">Fixer des horaires</button></div></div>`;
  return `<div class="panneau"><h3>Plages horaires</h3><p class="muet" style="margin:0">En dehors de ces heures, pas de séance (sauf « à deux » avec votre code). Une séance en cours est prévenue 10 minutes avant, puis se termine ; les jetons non commencés reviennent dans la tirelire.</p>
    ${JOURS_PARENT.map(([j, nom]) => { const x = p[j]; return `<div class="rang plage-jour" style="gap:6px 10px"><b style="flex-basis:100%;margin-top:4px">${nom}</b>${x ? `<label>de <input class="champ" style="width:140px" type="time" data-in="pPlage" data-j="${j}" data-k="de" value="${esc(x.de)}"></label><label>à <input class="champ" style="width:140px" type="time" data-in="pPlage" data-j="${j}" data-k="a" value="${esc(x.a)}"></label><button class="btn doux petit" data-a="pPlageLibre" data-j="${j}">Sans limite ce jour-là</button>` : `<span class="muet">Sans limite</span><button class="btn doux petit" data-a="pPlageLibre" data-j="${j}">Fixer des heures</button>`}</div>`; }).join('')}
    <div class="rang entre"><button class="puce ${p.vacances ? 'on' : ''}" data-a="pVacances">🏖 Vacances scolaires : tous les jours comme le week-end</button><button class="btn doux petit" data-a="pPlagesOff">Retirer les horaires</button></div></div>`;
}

// ---------- compagnon ----------
const CONSEILS = [
  () => 'Coucou ! Si tu te perds, clique sur moi.',
  () => 'Le flocon, en bas au milieu, ouvre ton menu : toutes tes applis sont dedans.',
  () => 'Clic droit sur le bureau, puis « Personnaliser » : tu peux changer de compagnon, de fond d’écran et de couleur.',
  () => 'Tu peux déplacer les icônes de ton bureau : glisse-les, ou clique dessus puis « Déplacer ».',
  () => 'Une question te trotte dans la tête ? Note-la dans le Grand Pourquoi, dans « J’apprends ».',
  () => 'Tes yeux ont besoin d’une pause de temps en temps : regarde loin par la fenêtre.',
  () => 'Un livre t’a plu ? Range-le dans ton carnet de lecture.',
  () => 'Pas d’idée ? Regarde « L’idée du jour » dans ton menu.',
  () => 'Tes créations enregistrées dans « Mes créations » apparaissent dans ta galerie.'
];
// La bulle du compagnon, en bas à gauche au-dessus de la barre des tâches. Rien ne reste collé à l'écran :
// un message part au bout de 8 s, un conseil (quand elle clique sur le compagnon) au bout de 12 s.
function vueMascotte() {
  if (S.ecran !== 'bureau' || !S.profil || !S.profil.floconVisible) return '';
  if (S.bulle) return bulleBureauHtml(S.bulle, poseBureau(S.bulle));
  if (!S.conseilDemande) return '';
  if (S.conseilAffiche !== S.conseil) { S.conseilAffiche = S.conseil; S.conseilDepuis = Date.now(); clearTimeout(vueMascotte.t); vueMascotte.t = setTimeout(() => { const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte(); }, 12500); }
  if (Date.now() - (S.conseilDepuis || 0) > 12000) return '';
  const texte = CONSEILS[S.conseil % CONSEILS.length]();
  return bulleBureauHtml(texte, poseBureau(texte));
}
function dire(t) { S.bulle = t; S.notePermis = null; clearTimeout(dire.t); dire.t = setTimeout(() => { S.bulle = null; if (S.ecran === 'bureau') $('#mascotte').innerHTML = vueMascotte(); }, 8000); }

// ======================================================================
// APRÈS RENDU : toiles de dessin
// ======================================================================
function apresRendu() {
  ['toile-avatar', 'toile-sig1', 'toile-sig2'].forEach((id) => {
    const c = document.getElementById(id); if (!c) return;
    const ctx = c.getContext('2d');
    if (id === 'toile-avatar') {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      if (S.profil.avatar) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, c.width, c.height); im.src = S.profil.avatar; }
    } else if (S.profil.signatures && S.profil.signatures[id]) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0); im.src = S.profil.signatures[id]; }
    let dessine = false, dernier = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = (e) => { dessine = true; dernier = pos(e); c.setPointerCapture(e.pointerId); trait(e); };
    c.onpointermove = (e) => { if (dessine) trait(e); };
    c.onpointerup = () => { dessine = false; sauverToile(id); };
    function trait(e) {
      const p = pos(e); ctx.strokeStyle = id === 'toile-avatar' ? S.crayon.couleur : 'var(--encre)'; ctx.lineWidth = id === 'toile-avatar' ? S.crayon.taille : 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(dernier[0], dernier[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); dernier = p;
    }
  });
  const m = document.getElementById('lecteur');
  if (m) m.onended = () => {};
  if (typeof filmApresRendu === 'function') filmApresRendu();
  if (typeof mainsApresRendu === 'function') mainsApresRendu();
  if (typeof bdApresRendu === 'function') bdApresRendu();
  if (typeof ecoleApresRendu === 'function') ecoleApresRendu();
  if (window.cubesApresRendu) window.cubesApresRendu();
  if (typeof clavApresRendu === 'function') clavApresRendu();
  if (typeof visitesApresRendu === 'function') visitesApresRendu();
  if (typeof apresRenduBureau === 'function') apresRenduBureau();
}
function sauverToile(id) {
  const c = document.getElementById(id); if (!c) return;
  if (id === 'toile-avatar') { if (S.ecran === 'atelier') { S.profil.avatar = c.toDataURL('image/png'); sauverProfil(); } else S.portraitBrouillon = c.toDataURL('image/png'); }
  else { S.profil.signatures = S.profil.signatures || {}; S.profil.signatures[id] = c.toDataURL('image/png'); }
}

// ======================================================================
// ACTIONS
// ======================================================================
async function chargerDoc(nom, fichier, defaut) { const d = await F.lireDoc('carnets', fichier); S.docs[nom] = d || defaut; }
async function ecrireCarnet(nom, fichier) { await F.ecrireDoc('carnets', fichier, S.docs[nom]); }
// Une minuterie par document (clé « textes:t1.json », « profil »…) : passer d'un texte ou d'un outil à l'autre
// n'annule jamais l'enregistrement du premier. sauverToutDeSuite() les vide toutes (changement de fenêtre).
const enAttente = new Map();
function sauverPlusTard(fn, cle) {
  const k = cle || 'autre'; const x = enAttente.get(k); if (x) clearTimeout(x.t);
  enAttente.set(k, { fn, t: setTimeout(() => { enAttente.delete(k); fn(); }, 600) });
}
function sauverToutDeSuite() {
  const l = [...enAttente.values()]; enAttente.clear();
  return Promise.all(l.map((x) => { clearTimeout(x.t); try { return Promise.resolve(x.fn()).catch(() => null); } catch (e) { return null; } }));
}
// Avant d'imprimer : on n'attend pas la minuterie, on enregistre tout de suite.
async function sauverTexteMaintenant() {
  const x0 = (S.docs.textes || []).find((e) => e.fichier === S.vue.fichier); if (x0) { const a = enAttente.get('textes:' + x0.fichier); if (a) { clearTimeout(a.t); enAttente.delete('textes:' + x0.fichier); } }
  const x = (S.docs.textes || []).find((e) => e.fichier === S.vue.fichier); if (!x) return;
  const { fichier, ...c } = x; await F.ecrireDoc('textes', fichier, c);
}

async function ouvrirVue(ref, dossier) {
  if (S.menu && typeof fermerMenu === 'function') fermerMenu();
  // « Ma galerie » et la corbeille sont l'explorateur de fichiers du bureau (explorateur.js), une fenêtre à part.
  if (ref === 'galerie' || ref === 'corbeille') return ouvrirExplorateurDepuis(dossier || (ref === 'corbeille' ? 'corbeille' : 'dessins'));
  if (ref === 'journal' && S.profil.codeJournal && !S.journalOuvert) return demanderCodeJournal(() => { S.journalOuvert = true; ouvrirVue('journal'); });
  S.vue = { ref };
  if (ref === 'exposes') S.docs.exposes = await F.listerDocs('exposes');
  if (ref === 'cahier') S.docs.textes = await F.listerDocs('textes');
  if (ref === 'animation') S.docs.animations = await F.animListe();
  if (ref === 'histoires') S.docs.histoires = await F.listerDocs('histoires');
  if (ref === 'bd') S.docs.bd = await F.listerDocs('bd');
  if (ref === 'cubes') S.docs.cubes = await F.listerDocs('cubes');
  if (ref === 'pourquoi') await chargerDoc('pourquoi', 'grand-pourquoi.json', { questions: [] });
  if (ref === 'carnetLecture') await chargerDoc('lectures', 'lectures.json', { livres: [] });
  if (ref === 'journal') await chargerDoc('journal', 'journal.json', { pages: [] });
  if (ref === 'photos') S.docs.photos = await F.photos();
  if (ref === 'perso') S.docs.creations = await F.creations();
  if (ref === 'agenda') { await chargerDoc('agenda', 'agenda.json', { evenements: [] }); S.vue.date = isoJour(new Date()); S.vue.type = 'École'; }
  if (ref === 'semaine') { await chargerDoc('seances', 'mes-seances.json', { seances: [] }); try { const r2 = await F.etat(); S.etat = r2.etat; } catch (e) { /* rien */ } }
  if (ref === 'idee') { S.idee = tirerIdee(); }
  if (ref === 'musique') S.docs.musique = await F.musique();
  if (ref === 'livresAudio') S.docs.musique = await F.livresAudio();
  if (ref === 'films') S.docs.films = await F.films();
  render();
}

async function lancer(t, sansPas) {
  noterTuileVue(t);
  if (t.type === 'projet') { S.vue = { ref: 'projet', id: t.ref }; render(); return; }
  if (t.type === 'logiciel' && !sansPas && D.catalogue.PREMIERS_PAS[t.ref] && !((S.profil.vus || {})[t.ref])) { S.voile = { type: 'premiersPas', t }; render(); return; }
  if (t.type === 'site') {
    noterBadge(t);
    if (D.catalogue.SITES[t.ref].appli) { const r = await F.appliSite(t.ref); if (r && r.ok) { S.ouverture = { nom: t.nom, ref: t.ref, depuis: Date.now() }; render(); clearTimeout(S.minuteOuverture); S.minuteOuverture = setTimeout(finOuverture, 90000); return; } }
    return ouvrirSite(D.catalogue.SITES[t.ref].url, D.catalogue.SITES[t.ref].nom);
  }
  if (t.type === 'interne') return ouvrirVue(t.ref);
  if (S.ouverture) return; // un seul lancement à la fois : un double clic ouvrirait le logiciel deux fois
  const r = await F.lancer({ type: t.type, ref: t.ref });
  if (r && r.ok) {
    noterBadge(t);
    dire('C’est parti pour ' + t.nom + ' ! Il s’ouvre dans sa propre fenêtre.');
    // Certains logiciels (Scratch, Minecraft) mettent longtemps à apparaître : on le dit, au lieu de laisser croire que rien ne se passe.
    S.ouverture = { nom: t.nom, ref: t.ref, depuis: Date.now() }; render();
    clearTimeout(S.minuteOuverture); S.minuteOuverture = setTimeout(finOuverture, 90000);
  }
  else dire((r && r.nom ? r.nom : t.nom) + ' n’est pas encore installé sur cet ordinateur. Demande à un adulte.');
  if (!S.profil.floconVisible) toast(r && r.ok ? 'Ouverture de ' + t.nom + '…' : t.nom + ' n’est pas encore installé.');
  $('#mascotte').innerHTML = vueMascotte();
}

// Mode découverte : chaque outil montre d'abord l'essentiel ; ses options avancées restent repliées derrière
// « Plus d'outils », qu'elle peut ouvrir quand elle veut (rien n'est interdit). Le choix est gardé dans son profil.
function outilsPlus(cle) { return !!((S.profil.outilsPlus || {})[cle]); }
function boutonPlus(cle, libre) {
  const o = outilsPlus(cle); const vu = (S.profil.outilsVus || {})[cle];
  return `<button class="puce plus-outils ${o ? 'on' : ''}" data-a="outilsPlus" data-k="${cle}" aria-expanded="${o}">${o ? '▴ ' + (libre ? libre : 'Moins d’outils') : '▾ ' + (libre ? libre : 'Plus d’outils')}${vu ? '' : ' <span class="nouveau">Nouveau !</span>'}</button>`;
}

function finOuverture() { if (!S.ouverture) return; S.ouverture = null; clearTimeout(S.minuteOuverture); render(); }
function vueOuverture() {
  if (!S.ouverture) return '';
  const o = S.ouverture;
  // La fenêtre est guettée par Flocon (main.js) : ce message part tout seul quand elle apparaît.
  const texte = o.lent
    ? `<p style="margin:0">Il met plus longtemps que d’habitude.</p><p class="muet" style="margin:0">Regarde dans la barre en bas de l’écran : s’il y est, clique dessus. Sinon, demande à un adulte.</p>`
    : `<p style="margin:0">Ça peut prendre un moment, surtout la première fois. Ne clique pas plusieurs fois : ce message partira tout seul quand il sera là.</p>`;
  return `<div class="voile"><div class="carte verre" style="width:min(460px,92vw);align-items:center;text-align:center"><div class="compagnon" style="width:96px;height:96px"><img src="${imgCompa('attend')}" alt=""></div>${o.lent ? '' : '<div class="tourne"></div>'}<h2>${esc(o.nom)} s’ouvre…</h2>
    ${texte}
    <p class="muet" style="margin:0">Pour revenir ensuite à Flocon : clique sur son icône dans la barre en bas de l’écran.</p>
    <button class="btn doux" data-a="finOuverture">D’accord</button></div></div>`;
}

async function ouvrirSite(url, nom, recherche) {
  if (!(await F.urlAutorisee(url))) { toast('Ce site n’est pas dans la liste autorisée.'); return; }
  // Un site qui a une recherche (Vikidia) : un champ dans la barre de Flocon, plus parlant que celui caché dans la page.
  recherche = recherche || (Object.values(D.catalogue.SITES).find((x) => x.recherche && url.startsWith(x.url)) || {}).recherche;
  const s = $('#site');
  // Sur le bureau, le site est une fenêtre (fenetres.js) : sa barre de titre vient d'abord.
  const cle = 'site:' + ((Object.entries(D.catalogue.SITES).find(([, x]) => x.url && url.startsWith(x.url)) || [])[0] || 'web');
  const titre = typeof fenSiteOuvert === 'function' ? fenSiteOuvert(nom, cle) : '';
  s.innerHTML = titre + `<div class="outils"><button class="btn doux petit" id="site-retour">‹ Page précédente</button><button class="btn doux petit" id="site-accueil">Accueil</button>${recherche ? `<form id="site-cherche" class="cherche"><input class="champ" id="site-q" placeholder="Que cherches-tu ? Par exemple : les loups" autocomplete="off"><button class="btn petit">Chercher</button></form>` : ''}<span class="adresse" id="site-adresse">${esc(nom)}</span><button class="btn petit" id="site-fermer">Fermer ${esc(nom)}</button></div><webview id="vue-site" src="${esc(url)}" partition="persist:sites" allowpopups="false"></webview>`;
  s.classList.add('ouvert');
  const w = $('#vue-site');
  $('#site-retour').onclick = () => { if (w.canGoBack()) w.goBack(); };
  $('#site-accueil').onclick = () => w.loadURL(url);
  $('#site-fermer').onclick = fermerSite;
  if (recherche) $('#site-cherche').onsubmit = (e) => { e.preventDefault(); const q = $('#site-q').value.trim(); if (q) w.loadURL(recherche + encodeURIComponent(q)); };
  w.addEventListener('did-navigate', (e) => { try { $('#site-adresse').textContent = nom + ' · ' + new URL(e.url).hostname; } catch (x) { /* rien */ } });
  // Un site qui ne répond pas : un message clair plutôt qu'une page blanche.
  w.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3) return; // -3 : navigation interrompue (une redirection), pas une panne
    toast(nom + ' ne répond pas en ce moment (pas d’Internet, ou le site est en panne). Réessaie plus tard avec « Accueil ».', 8000);
  });
}

function fermerSite() { const s = $('#site'); s.classList.remove('ouvert'); s.innerHTML = ''; if (typeof fenSiteFerme === 'function') fenSiteFerme(); }

async function commencer() {
  const a = S.accueil;
  const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const prevu = a.aDeuxPin ? (S.config.aDeuxMaxMinutes || 120) : a.jetons * 15;
  S.seance = { id, debut: Date.now(), jetons: a.aDeuxPin ? 0 : a.jetons, aDeux: !!a.aDeuxPin, prevu, intention: a.intention, libre: a.libre, humeur: a.humeur || null };
  S.averti2 = false; S.avertiPlage = false;
  F.seance(id);
  await F.demande({ sessionId: id, jetons: a.aDeuxPin ? 0 : a.jetons, aDeuxPin: a.aDeuxPin || null, fini: false, intention: a.intention, libre: a.libre });
  const vers = { creer: ['creer'], expose: ['apprendre', 'exposes'], devoirs: ['apprendre'], question: ['apprendre', 'pourquoi'], jouer: ['jeux'], ecouter: ['medias', 'musique'] }[a.intention] || [ordreRubriques()[0].id];
  S.rubrique = vers[0]; S.vue = null; S.menu = null; S.sel = null; fenReinit();
  S.ecran = 'bureau';
  await F.mode(false);
  S.bulle = null; S.conseil = 0;
  if (vers[1]) await ouvrirVue(vers[1]); else render();
  // « Je viens jouer », « créer »… : le menu s'ouvre sur la catégorie qui correspond.
  if (!vers[1] && a.intention && typeof INTENTION_VERS_CAT !== 'undefined' && INTENTION_VERS_CAT[a.intention]) ouvrirMenu(INTENTION_VERS_CAT[a.intention]);
  dire(a.libre.trim() ? 'Aujourd’hui, tu viens pour : ' + a.libre.trim() + '. Bonne séance !' : 'Bienvenue ! Bonne séance, ' + prenom() + '.');
  $('#mascotte').innerHTML = vueMascotte();
  regardAuBureau();
}

// Transparence (lib/regard.js) : un adulte a ouvert l'Espace parent depuis sa dernière phrase ? Une petite phrase
// neutre sur son bureau (colonne de droite), une fois par jour au plus, sans dire ce qui a été regardé.
async function regardAuBureau() {
  const avant = S.regardPhrase;
  S.regardPhrase = null; // celle d'une séance précédente ne reste pas
  if (window.REGARD && S.profil) {
    try { if (typeof montrerCharger === 'function') await montrerCharger(); } catch (e) { /* signature inconnue : « Un adulte » */ }
    const qui = typeof motMontrer === 'function' ? motMontrer() : '';
    const t = REGARD.phrase(S.profil.regardParent, new Date(), qui);
    if (t) {
      S.regardPhrase = t;
      S.profil.regardParent = REGARD.marquerDit(S.profil.regardParent, new Date());
      await sauverProfil();
    }
  }
  if ((avant || S.regardPhrase) && S.ecran === 'bureau' && typeof majDroite === 'function') majDroite(true);
}
function regardHtml() { return S.regardPhrase ? `<p class="regard-parent verre" role="status">${esc(S.regardPhrase)}</p>` : ''; }

async function allerFin(temps) {
  // Ce qui attendait d'être enregistré (pense-bêtes, textes) part tout de suite.
  try { await sauverToutDeSuite(); } catch (e) { /* on part quand même */ }
  fermerSite();
  S.fin = { choix: [], texte: '', temps: !!temps }; S.regardPhrase = null;
  S.ecran = 'fin'; S.vue = null; fenReinit();
  await F.mode(true);
  render();
}

function tirerIdee() { const l = D.catalogue.IDEES; let i; do { i = Math.floor(Math.random() * l.length); } while (l.length > 1 && l[i] === S.idee); return l[i]; }

// ---------- la première en famille ----------
function dessinerPremiere() {
  const p = S.premiere; const el = $('#premiere');
  clearTimeout(dessinerPremiere.t);
  if (!p) { el.classList.remove('ouvert'); el.innerHTML = ''; return; }
  const l = S.docs.creations; const o = l[p.i];
  let scene;
  if (o.type === 'image') { scene = `<img src="${esc(o.url)}" alt="">`; dessinerPremiere.t = setTimeout(() => A.premiereSuiv(), 7000); }
  else if (o.type === 'video') scene = `<video src="${esc(o.url)}" autoplay controls></video>`;
  else scene = `<div class="section" style="align-items:center"><div class="compagnon"><img src="${imgCompa('lire')}" alt=""></div><audio src="${esc(o.url)}" autoplay controls style="width:420px"></audio></div>`;
  el.innerHTML = `<div class="scene">${scene}</div><div class="barre"><button class="btn doux petit" data-a="premierePrec">‹</button><span class="grow">${esc(o.nom)} <span style="opacity:.6;font-size:14px">${p.i + 1} / ${l.length}</span></span><button class="btn doux petit" data-a="premiereSuiv">›</button><button class="btn petit" data-a="premiereFin">Fin de la projection</button></div>`;
  el.classList.add('ouvert');
  const m = el.querySelector('video,audio'); if (m) m.onended = () => A.premiereSuiv();
}

const A = {
  // atelier
  atelierSuiv: async () => {
    if (ETAPES_ATELIER[S.etape] === 'portrait') sauverToile('toile-avatar');
    if (S.etape < ETAPES_ATELIER.length - 1) S.etape++;
    await sauverProfil(); render();
  },
  atelierPrec: () => { if (S.etape > 0) S.etape--; render(); },
  choisirCompa: (d) => {
    const ancien = COMPAGNONS[S.profil.compagnon.id] || {};
    if (!S.profil.compagnon.nom || S.profil.compagnon.nom === ancien.idee) S.profil.compagnon.nom = (COMPAGNONS[d.id] || {}).idee || S.profil.compagnon.nom;
    S.profil.compagnon.id = d.id; sauverProfil(); render();
  },
  choisirTheme: (d) => { S.profil.theme = d.id; S.profil.photoFond = null; if (typeof prefs === 'function') prefs().fond = 't:' + d.id; appliquerFond(); sauverProfil(); render(); if (S.ecran === 'bureau') dire('Bienvenue dans le monde ' + (FONDS.THEMES.find((t) => t.id === d.id) || {}).nom + ' !'); },
  // Sa photo : fond de l'atelier et du bureau (« photo », bureau.js).
  photoFond: async () => { const u = await F.choisirFond(); if (typeof u === 'string' && u) { S.profil.photoFond = u; if (typeof prefs === 'function') prefs().fond = 'photo'; appliquerFond(); await sauverProfil(); render(); if (S.ecran === 'bureau') { dire('Ta photo est en fond d’écran !'); $('#mascotte').innerHTML = vueMascotte(); } } },
  sansPhoto: async () => { S.profil.photoFond = null; if (typeof prefs === 'function' && prefs().fond === 'photo') prefs().fond = 't:' + (S.profil.theme || 'saisons'); appliquerFond(); await sauverProfil(); render(); },
  couleur: (d) => { S.crayon.couleur = d.c; document.querySelectorAll('.couleurs button').forEach((b) => b.classList.toggle('on', b.dataset.c === d.c)); },
  taille: (d) => { S.crayon.taille = Number(d.t); render(); },
  effacerToile: (d) => { const c = document.getElementById(d.id); const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); if (S.ecran === 'atelier') { S.profil.avatar = null; sauverProfil(); } else S.portraitBrouillon = null; },
  garderPortrait: async () => { if (S.portraitBrouillon) { S.profil.avatar = S.portraitBrouillon; if (typeof prefs === 'function') delete prefs().portrait; await sauverProfil(); dire('Ton portrait est enregistré. Tu le verras en allumant l’ordinateur.'); render(); } },
  basculerEnvie: async (d) => { const e = S.profil.envies; const i = e.indexOf(d.id); if (i >= 0) e.splice(i, 1); else e.push(d.id); await sauverProfil(); render(); },
  cocher: (d) => { S.pacte.coches[d.i] = !S.pacte.coches[d.i]; render(); },
  signerPacte: () => {
    sauverToile('toile-sig1'); sauverToile('toile-sig2');
    demanderPin('Code de l’adulte', async () => {
      S.profil.atelierFait = true; S.profil.pacteLe = new Date().toISOString();
      await sauverProfil();
      S.ecran = 'accueil'; S.accueil = { etape: 'tirelire', jetons: 1, aDeuxPin: null, intention: null, libre: '' };
      render();
    });
  },
  // accueil
  jetonsMoins: () => { S.accueil.jetons = Math.max(1, S.accueil.jetons - 1); render(); },
  jetonsPlus: () => { S.accueil.jetons = Math.min(Math.min(S.config.maxParSeance, jetonsAujourdhui()), S.accueil.jetons + 1); render(); },
  aDeux: () => demanderPin('À deux : code de l’adulte', (pin) => { S.accueil.aDeuxPin = pin; S.accueil.etape = 'intention'; render(); }),
  versIntention: () => { if (S.config.plage && !S.config.plage.ouverte) { render(); return; } S.accueil.aDeuxPin = null; S.accueil.etape = 'intention'; render(); },
  versTirelire: () => { S.accueil.etape = 'tirelire'; render(); },
  intention: (d) => { S.accueil.intention = S.accueil.intention === d.id ? null : d.id; render(); },
  commencer: () => commencer(),
  eteindre: () => F.finir(),
  // bureau
  reduire: () => F.reduire(),
  ouvrirEcole: () => ouvrirVue('ecole'),
  guideMission: (d) => { S.vue.guide = S.vue.guide === d.k ? null : d.k; render(); },
  entrainement: async () => { const r = await F.entrainement(); toast(r && r.ok ? 'Ton dossier d’entraînement s’ouvre : essaie tout ce que tu veux !' : 'Je n’ai pas pu ouvrir le dossier.'); },
  finOuverture: () => finOuverture(),
  outilsPlus: async (d) => { S.profil.outilsPlus = Object.assign({}, S.profil.outilsPlus, { [d.k]: !outilsPlus(d.k) }); S.profil.outilsVus = Object.assign({}, S.profil.outilsVus, { [d.k]: true }); render(); await sauverProfil(); },
  pasOuvrir: async () => { const t = S.voile.t; S.profil.vus = Object.assign({}, S.profil.vus, { [t.ref]: true }); await sauverProfil(); S.voile = null; render(); lancer(t, true); },
  pasDebrouille: async () => { const t = S.voile.t; S.profil.vus = Object.assign({}, S.profil.vus, { [t.ref]: true }); await sauverProfil(); S.voile = null; render(); dire('D’accord ! Si tu bloques, clique sur moi.'); lancer(t, true); },
  autreIdee: () => { if (!S.seance) S.seance = { id: 'x', debut: Date.now(), prevu: 30 }; S.seance.tirages = (S.seance.tirages || 0) + 1; if (S.seance.tirages <= 3) S.idee = tirerIdee(); render(); },
  aujIdee: () => { const t = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).find((x) => x.type === 'interne' && x.ref === 'idee'); if (t) lancer(t); },
  aujGalerie: () => { const t = D.catalogue.RUBRIQUES.flatMap((r) => r.tuiles).find((x) => x.type === 'interne' && x.ref === 'galerie'); if (t) lancer(t); },
  aujReviser: () => { S.auj = null; if (A.ouvrirRevisions) A.ouvrirRevisions(); },
  prendreIdee: () => { S.ideeOutils = { idee: S.idee, l: outilsPourIdee(S.idee || '') }; render(); const p = document.querySelector('.idee-outils'); if (p) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  ideeOutil: (d) => { const t = S.ideeOutils && S.ideeOutils.l[Number(d.k)]; if (t) { dire('Ton idée : « ' + S.idee + ' »'); lancer(t); } },
  premiere: async () => { if (!(S.docs.creations || []).length) return; S.premiere = { i: 0 }; await F.mode(true); dessinerPremiere(); },
  premiereSuiv: () => { if (!S.premiere) return; const n = S.docs.creations.length; if (S.premiere.i < n - 1) { S.premiere.i++; dessinerPremiere(); } else A.premiereFin(); },
  premierePrec: () => { if (!S.premiere) return; S.premiere.i = Math.max(0, S.premiere.i - 1); dessinerPremiere(); },
  premiereFin: async () => { S.premiere = null; dessinerPremiere(); await F.mode(false); dire('Ta première est finie. Qu’est-ce que ta famille en a pensé ?'); render(); },
  // Dans un texte, un exposé ou une fiche, le retour ramène à la liste ; sinon il ferme la vue.
  fermerVue: () => { const v = S.vue; S.vue = v && ((v.fichier && (v.ref === 'cahier' || v.ref === 'exposes')) || (v.id && (v.ref === 'fiches' || v.ref === 'ecrans'))) ? { ref: v.ref, matiere: v.matiere } : null; render(); },
  basculerFlocon: async () => { S.profil.floconVisible = !S.profil.floconVisible; await sauverProfil(); render(); },
  taire: async () => { S.profil.floconVisible = false; await sauverProfil(); render(); },
  conseilSuivant: () => { S.bulle = null; if (S.conseilDemande) S.conseil++; S.conseilDemande = true; $('#mascotte').innerHTML = vueMascotte(); },
  jaiFini: () => allerFin(false),
  // exposés
  // creerExpose, ouvrirExpose, etapeExpose, etapeFaite, documentWord : dans exposes.js.
  outilExpose: (d) => { if (!outilOuvert(d.type, d.ref)) { dire('Ça, ce sera au niveau ' + niveauOutil(d.type, d.ref) + ' de ton permis.'); return; } if (d.type === 'site') lancer({ type: 'site', ref: d.ref }); else if (d.type === 'interne') ouvrirVue(d.ref); else lancer({ type: 'logiciel', ref: d.ref, nom: d.nom || ({ writer: 'Writer', impress: 'Impress', krita: 'Krita', audacity: 'Audacity', stopmotion: 'Stop Motion Studio' })[d.ref] || d.ref }); },
  dossierExposes: () => F.ouvrirDossier('exposes'),
  // carnets
  ajouterQuestion: async () => { const q = (S.vue.q || '').trim(); if (!q) return; S.docs.pourquoi.questions.unshift({ q, r: '', date: new Date().toISOString() }); S.vue.q = ''; await ecrireCarnet('pourquoi', 'grand-pourquoi.json'); render(); },
  chercherVikidia: (d) => { const q = S.docs.pourquoi.questions[Number(d.i)].q; ouvrirSite('https://fr.vikidia.org/w/index.php?search=' + encodeURIComponent(q), 'Vikidia', 'https://fr.vikidia.org/w/index.php?search='); },
  noteLivre: (d) => { S.vue.n = Object.assign({}, S.vue.n, { note: Number(d.k) }); render(); },
  ajouterLivre: async () => { const n = S.vue.n || {}; if (!(n.titre || '').trim()) return toast('Écris au moins le titre.'); S.docs.lectures.livres.push(Object.assign({ date: new Date().toISOString() }, n)); S.vue.n = {}; await ecrireCarnet('lectures', 'lectures.json'); dire('Un livre de plus dans ton carnet.'); render(); },
  ajouterPage: async () => { const t = (S.vue.texte || '').trim(); if (!t) return; S.docs.journal.pages.push({ date: new Date().toISOString(), texte: t }); S.vue.texte = ''; await ecrireCarnet('journal', 'journal.json'); render(); },
  // médias
  importerPhotos: async () => { toast('Je regarde si ton appareil photo est branché…'); const r = await F.importerPhotos(); if (!r.trouve) toast('Je ne trouve pas d’appareil photo. Vérifie qu’il est branché et allumé.', 6000); else { toast(r.copies ? r.copies + ' nouvelle' + (r.copies > 1 ? 's' : '') + ' photo' + (r.copies > 1 ? 's' : '') + ' rangée' + (r.copies > 1 ? 's' : '') + ' !' : 'Toutes tes photos sont déjà là.', 6000); S.docs.photos = await F.photos(); render(); } },
  ouvrirDossier: (d) => F.ouvrirDossier(d.d),
  jouer: (d) => { S.vue.joue = S.docs.musique[Number(d.i)].url; render(); },
  choisirMorceau: (d) => { S.vue.sel = Object.assign({}, S.vue.sel); S.vue.sel[d.i] = !S.vue.sel[d.i]; render(); },
  copierCasque: async () => { const c = await F.casque(); if (!c.dossier) return toast('Je ne trouve pas ton casque. Branche-le avec son câble et allume-le.', 6000); const chemins = Object.keys(S.vue.sel).filter((k) => S.vue.sel[k]).map((k) => S.docs.musique[Number(k)].chemin); const r = await F.copierCasque(chemins); toast(r.ok ? r.n + ' morceau' + (r.n > 1 ? 'x' : '') + ' copié' + (r.n > 1 ? 's' : '') + ' sur ton casque.' : 'La copie n’a pas marché.', 6000); },
  jouerFilm: (d) => { S.vue.joue = S.docs.films[Number(d.i)].url; render(); },
  minuteur: (d) => { S.minuteur = { fin: Date.now() + Number(d.k) * 60000 }; render(); },
  minuteurStop: () => { S.minuteur = null; render(); },
  // fin
  fierte: (d) => { const i = Number(d.i); const c = S.fin.choix; const k = c.indexOf(i); if (k >= 0) c.splice(k, 1); else c.push(i); render(); },
  auRevoir: async () => {
    try { await chargerDoc('seances', 'mes-seances.json', { seances: [] }); S.docs.seances.seances.push({ date: new Date().toISOString(), intention: S.seance && (S.seance.libre || S.seance.intention), fierte: S.fin.choix, texte: S.fin.texte, humeur: S.seance && S.seance.humeur }); await ecrireCarnet('seances', 'mes-seances.json'); } catch (e) { /* rien */ }
    if (S.seance) await F.demande({ sessionId: S.seance.id, fini: true });
    await F.finir();
  },
  // code
  pin: async (d) => {
    const v = S.voile; if (v.saisie.length >= 4) return;
    v.saisie += d.k; v.erreur = false;
    if (v.saisie.length === 4) {
      if (await (v.verifier ? v.verifier(v.saisie) : pinOk(v.saisie))) { const suite = v.suite; const pin = v.saisie; S.voile = null; render(); suite(pin); }
      else { v.saisie = ''; v.erreur = true; render(); }
    } else render();
  },
  fichesMatiere: (d) => { S.vue = { ref: 'fiches', matiere: d.m }; render(); },
  ouvrirFiche: (d) => { S.vue = { ref: S.vue.ref, matiere: S.vue.matiere, id: d.id }; render(); },
  defiRepondre: (d) => {
    const { jour, q } = questionDuJour(); if ((S.profil.defi || {}).jour === jour) return;
    const juste = Number(d.i) === q.bonne;
    S.profil.defi = { jour, juste };
    if (juste) S.profil.flocons = (S.profil.flocons || 0) + 1;
    sauverProfil();
    dire(juste ? 'Défi réussi ! Un flocon de plus.' : 'Pas cette fois. On se retrouve demain pour un autre défi.');
    if (S.vue) S.vue.pluieDefi = juste;
    render();
  },
  quizCommencer: () => {
    const liste = S.vue.ref === 'fiches' ? D.catalogue.FICHES : D.catalogue.ECRANS; const x = lecon(liste, S.vue.id);
    S.vue.q = 0; S.vue.reponses = []; S.vue.pluie = 0; S.vue.ordres = x.questions.map((q) => melanger(q.choix.length)); render();
  },
  quizRelire: () => { delete S.vue.q; render(); },
  quizRepondre: (d) => {
    if (S.vue.reponses[S.vue.q] !== undefined) return;
    const liste = S.vue.ref === 'fiches' ? D.catalogue.FICHES : D.catalogue.ECRANS; const q = lecon(liste, S.vue.id).questions[S.vue.q];
    S.vue.reponses[S.vue.q] = Number(d.i);
    const juste = Number(d.i) === q.bonne;
    S.vue.pluie = juste ? 10 : 0;
    dire(juste ? auHasard(MOTS_BRAVO) : auHasard(MOTS_COURAGE));
    render();
  },
  quizSuivant: () => {
    S.vue.q++; S.vue.pluie = 0;
    const liste = S.vue.ref === 'fiches' ? D.catalogue.FICHES : D.catalogue.ECRANS; const x = lecon(liste, S.vue.id);
    if (S.vue.q >= x.questions.length) {
      const bons = S.vue.reponses.filter((r, i) => r === x.questions[i].bonne).length;
      S.profil.quiz = S.profil.quiz || {}; const p = S.profil.quiz[x.id] || {};
      S.profil.quiz[x.id] = { meilleur: Math.max(p.meilleur || 0, bons), le: new Date().toISOString() };
      const L = D.catalogue.ECRANS;
      if (bons === x.questions.length) dire(`Sans faute : les ${x.questions.length} réponses sont justes.`);
      if (S.vue.ref === 'ecrans' && L.every((y) => scoreDe(y.id) === y.questions.length) && !S.profil.badgeEcrans) { S.profil.badgeEcrans = new Date().toISOString(); toast('Les six leçons sont faites : tu peux les relire quand tu veux.', 6000); }
      sauverProfil();
    }
    render();
  },
  creerTexte: async () => {
    const titre = String(S.vue.titre || '').trim() || 'Mon texte';
    const fichier = titre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) + '-' + Date.now().toString(36) + '.json';
    const x = { titre, texte: '', cree: new Date().toISOString(), modifie: new Date().toISOString() };
    await F.ecrireDoc('textes', fichier, x);
    S.docs.textes = (S.docs.textes || []).concat([Object.assign({ fichier }, x)]);
    S.vue = { ref: 'cahier', fichier }; render(); const z = document.querySelector('[data-in="texteCorps"]'); if (z) z.focus();
  },
  ouvrirTexte: (d) => { S.vue = { ref: 'cahier', fichier: d.f }; render(); },
  // « En faire un livre » (Mon cahier) : le projet guidé « Mon livre », dans la même fenêtre ; le texte est enregistré avant.
  ouvrirLivre: async () => { await sauverToutDeSuite(); S.vue = { ref: 'projet', id: 'livre' }; render(); },
  texteImprimer: async () => { await sauverTexteMaintenant(); const r = await F.documentTexte(S.vue.fichier, 'imprimer'); toast(r && r.ok ? 'Ton texte part à l’imprimante.' : 'L’impression n’a pas marché.', 5000); },
  texteWriter: async () => { if (!outilOuvert('logiciel', 'writer')) return; await sauverTexteMaintenant(); const r = await F.documentTexte(S.vue.fichier, 'ouvrir'); toast(!(r && r.ok) ? 'Le document n’a pas pu être créé.' : r.garde ? 'Ton document a été retouché dans Writer : je l’ouvre tel quel.' : 'Ton texte s’ouvre dans Writer, pour la mise en page.', 6000); },
  mettreCodeJournal: () => choisirCodeJournal(),
  enleverCodeJournal: async () => { delete S.profil.codeJournal; await sauverProfil(); render(); toast('Ton journal n’a plus de code secret.'); },
  // Code oublié : un adulte l'efface avec son code, sans lire le journal.
  codeJournalOublie: () => demanderPin('Code de l’adulte : effacer le code du journal', async () => { delete S.profil.codeJournal; S.journalOuvert = false; await sauverProfil(); toast('Le code du journal est effacé. Tu peux en choisir un nouveau.', 6000); }),
  pinEffacer: () => { S.voile.saisie = S.voile.saisie.slice(0, -1); render(); },
  pinAnnuler: () => { S.voile = null; render(); },
  fermerVoile: () => { S.voile = null; render(); },
  espaceParent: () => demanderPin('Espace parent', async (pin) => {
    // Transparence : à sa prochaine séance, elle verra qu'un adulte est passé ici (lib/regard.js). Rien d'autre n'est noté.
    if (window.REGARD) {
      try { if (typeof montrerCharger === 'function') await montrerCharger(); } catch (e) { /* rien */ }
      const montrees = typeof MO !== 'undefined' && MO.d && window.MONTRER ? MONTRER.pourParent(MO.d).length : 0;
      S.profil.regardParent = REGARD.noter(S.profil.regardParent, new Date(), montrees > 0);
      sauverProfil();
    }
    const steam = await F.jeuxSteam();
    // Le panneau ne montre que les sites ajoutés : ceux de Flocon sont toujours permis.
    const cat = new Set(Object.values(D.catalogue.SITES).flatMap((s) => s.domaines));
    const sitesActuels = (S.config.sites || []).map((d) => String(d).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '')).filter((d) => d && !cat.has(d));
    S.voile = { type: 'parent', pin, steam: Array.isArray(steam) ? steam : [], jeux: (S.config.jeux || []).slice(), jetonsSemaine: S.config.jetonsSemaine, maxParSeance: S.config.maxParSeance, niveau: niveau(), ajouter: 0, sites: sitesActuels.join('\n'), interdits: (S.config.interdits || []).join('\n'), nouveauPin: '', plages: S.config.plages ? JSON.parse(JSON.stringify(S.config.plages)) : null, tempsJour: S.config.tempsJour ? Object.assign({}, S.config.tempsJour) : null, aidesWindows: S.config.aidesWindows === true };
    { const v = S.voile; const sitesL = String(v.sites).split(/\s+/).map((x) => x.trim()).filter(Boolean); v.depart = { niveau: Number(v.niveau), jetonsSemaine: Number(v.jetonsSemaine), maxParSeance: Number(v.maxParSeance), jeux: v.jeux.slice(), sites: sitesL, interdits: (S.config.interdits || []).slice(), plages: v.plages ? JSON.parse(JSON.stringify(v.plages)) : null, tempsJour: v.tempsJour ? Object.assign({}, v.tempsJour) : null, aidesWindows: v.aidesWindows }; }
    F.adresseParent().then((r) => { if (S.voile && S.voile.type === 'parent') { S.voile.adresses = r.adresses; render(); } }).catch(() => {});
    render();
  }),
  pRefaireAtelier: async () => {
    S.profil.atelierFait = false; S.profil.signatures = {}; S.pacte = null; S.etape = 0;
    await sauverProfil();
    S.voile = null; S.ecran = 'atelier'; fermerSite();
    await F.mode(true); render();
  },
  pNiveau: (d) => { S.voile.niveau = Number(d.n); render(); },
  pPlagesOn: () => { S.voile.plages = JSON.parse(JSON.stringify(PLAGES_MODELE)); render(); },
  pPlagesOff: () => { S.voile.plages = null; render(); },
  pPlageLibre: (d) => { const p = S.voile.plages; p[d.j] = p[d.j] ? null : Object.assign({}, PLAGES_MODELE[d.j]); render(); },
  pVacances: () => { S.voile.plages.vacances = !S.voile.plages.vacances; render(); },
  pTempsJourOn: () => { S.voile.tempsJour = Object.assign({}, TEMPS_JOUR_MODELE); render(); },
  pTempsJourOff: () => { S.voile.tempsJour = null; render(); },
  humeur: (d) => { S.accueil.humeur = S.accueil.humeur === d.h ? null : d.h; render(); },
  fermerFlocon: () => F.fermer(),
  mission: async (d) => { S.profil.missions = Object.assign({}, S.profil.missions, { [d.k]: !(S.profil.missions || {})[d.k] }); await sauverProfil(); render(); },
  passerNiveau: () => demanderPin('Valider le niveau ' + (niveau() + 1), async (pin) => { await F.parent({ pin, changements: { niveau: niveau() + 1 } }); dire('C’est validé : ton nouveau niveau arrive dans la minute.'); toast('Le nouveau niveau s’applique dans la minute.', 6000); }),
  planPlus: (d) => { S.vue.plan[Number(d.i)] = Math.min(S.config.maxParSeance, S.vue.plan[Number(d.i)] + 1); render(); },
  planMoins: (d) => { S.vue.plan[Number(d.i)] = Math.max(0, S.vue.plan[Number(d.i)] - 1); render(); },
  garderPlan: async () => { const sv = idSemaine(new Date(lundiDe(new Date()).getTime() + 7 * 86400000)); S.profil.plan = { semaine: sv, jours: S.vue.plan.slice() }; await sauverProfil(); toast('Ton plan est gardé : tu le verras chaque jour en allumant l’ordinateur.', 5000); },
  choisirJour: (d) => { S.vue.date = d.d; render(); },
  moisPrec: () => { const m = S.vue.mois ? new Date(S.vue.mois + '-01T12:00') : new Date(); m.setDate(1); m.setMonth(m.getMonth() - 1); S.vue.mois = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0'); render(); },
  moisSuiv: () => { const m = S.vue.mois ? new Date(S.vue.mois + '-01T12:00') : new Date(); m.setDate(1); m.setMonth(m.getMonth() + 1); S.vue.mois = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0'); render(); },
  evType: (d) => { S.vue.type = d.t; render(); },
  ajouterEv: async () => { const t = (S.vue.titre || '').trim(); if (!t || !S.vue.date) return toast('Écris ce qui se passe et choisis la date.'); S.docs.agenda.evenements.push({ id: 'e' + Date.now().toString(36), date: S.vue.date, titre: t, type: S.vue.type || 'Autre' }); S.vue.titre = ''; await ecrireCarnet('agenda', 'agenda.json'); render(); },
  supprimerEv: async (d) => { S.docs.agenda.evenements = S.docs.agenda.evenements.filter((e) => e.id !== d.id); await ecrireCarnet('agenda', 'agenda.json'); render(); },
  imprimerOeuvre: async (d) => { const o = S.docs.creations[Number(d.i)]; const r2 = await F.imprimer(o.chemin); toast(r2 && r2.ok ? 'La fenêtre d’impression s’ouvre.' : 'Impossible d’imprimer ce fichier.'); },
  pJeu: (d) => { const j = S.voile.jeux; const k = j.findIndex((x) => x.id === d.id); if (k >= 0) j.splice(k, 1); else j.push({ id: d.id, nom: d.nom }); render(); },
  pEnregistrer: async () => {
    const v = S.voile;
    const ch = { niveau: Number(v.niveau), jetonsSemaine: Number(v.jetonsSemaine), maxParSeance: Number(v.maxParSeance), jeux: v.jeux, sites: String(v.sites).split(/\s+/).map((x) => x.trim()).filter(Boolean), interdits: String(v.interdits || '').split(/\r?\n/).map((x) => x.trim().replace(/^.*[\\/]/, '')).filter((x) => /\.exe$/i.test(x)) };
    ch.plages = v.plages || null;
    if ('tempsJour' in v) ch.tempsJour = v.tempsJour || null;
    if ('aidesWindows' in v) ch.aidesWindows = v.aidesWindows === true;
    if (v.plages && ['semaine', 'mercredi', 'weekend'].some((j) => v.plages[j] && !(v.plages[j].de < v.plages[j].a))) { toast('Plages horaires : l’heure de fin doit être après l’heure de début.', 6000); return; }
    if (Number(v.ajouter) > 0) ch.ajouterJetons = Number(v.ajouter);
    if (v.nouveauPin && String(v.nouveauPin).length >= 4) ch.nouveauPin = String(v.nouveauPin);
    // N'envoyer que ce qui a changé : si le panneau a été rouvert avant que le gardien ait appliqué
    // un premier enregistrement, des valeurs encore anciennes ne doivent pas l'annuler.
    const depart = v.depart || {};
    ['niveau', 'jetonsSemaine', 'maxParSeance', 'jeux', 'sites', 'interdits', 'plages', 'tempsJour', 'aidesWindows'].forEach((k) => { if (k in depart && JSON.stringify(depart[k]) === JSON.stringify(ch[k])) delete ch[k]; });
    await F.parent({ pin: v.pin, changements: ch });
    // En attendant le gardien, l'interface montre déjà les nouvelles valeurs. Sauf le niveau : c'est sonder() qui le
    // voit changer quand le gardien l'a appliqué, et applique alors les règles du permis (changementNiveau) une seule
    // fois, sans aller-retour entre l'ancien et le nouveau niveau.
    ['jetonsSemaine', 'maxParSeance', 'jeux', 'interdits', 'plages', 'tempsJour', 'aidesWindows'].forEach((k) => { if (k in ch) S.config[k] = ch[k]; });
    if ('sites' in ch) S.config.sites = Array.from(new Set((S.config.sites || []).filter((d) => D.catalogue && Object.values(D.catalogue.SITES).some((x) => x.domaines.includes(d))).concat(ch.sites)));
    S.voile = null; render(); toast('C’est noté : les réglages s’appliquent dans la minute.', 6000);
  }
};

// saisies (sans re-rendu pour garder le curseur)
const SAISIES = {
  prenom: (v) => { S.profil.prenom = v; majBouton(!!v.trim()); },
  nomCompa: (v) => { S.profil.compagnon.nom = v; majBouton(!!v.trim()); },
  nomCompaStyle: (v) => { S.profil.compagnon.nom = v; sauverPlusTard(sauverProfil, 'profil'); },
  libre: (v) => { S.accueil.libre = v; majBouton(!!(S.accueil.intention || v.trim())); },
  nouveauTexte: (v) => { S.vue.titre = v; },
  texteTitre: (v) => { const x = S.docs.textes.find((e) => e.fichier === S.vue.fichier); x.titre = v; sauverTexte(); },
  texteCorps: (v) => { const x = S.docs.textes.find((e) => e.fichier === S.vue.fichier); x.texte = v; sauverTexte(); const n = String(v).trim().split(/\s+/).filter(Boolean).length; const et = document.querySelector('.cahier .entete .etiquette'); if (et) et.textContent = n + ' mot' + (n > 1 ? 's' : ''); },
  nouvelleQuestion: (v) => { S.vue.q = v; },
  reponse: (v, el) => { S.docs.pourquoi.questions[Number(el.dataset.i)].r = v; sauverPlusTard(() => ecrireCarnet('pourquoi', 'grand-pourquoi.json'), 'pourquoi'); },
  livreTitre: (v) => { S.vue.n = Object.assign({}, S.vue.n, { titre: v }); }, livreAuteur: (v) => { S.vue.n = Object.assign({}, S.vue.n, { auteur: v }); }, livreAvis: (v) => { S.vue.n = Object.assign({}, S.vue.n, { avis: v }); },
  pageJournal: (v) => { S.vue.texte = v; },
  fierteTexte: (v) => { S.fin.texte = v; },
  pPlage: (v, el) => { const p = S.voile.plages; if (p && p[el.dataset.j]) p[el.dataset.j][el.dataset.k] = v; },
  pTempsJour: (v, el) => { const t = S.voile.tempsJour; if (t) t[el.dataset.j] = v === '' ? null : Number(v); },
  pAides: (v, el) => { S.voile.aidesWindows = !!el.checked; },
  pJetons: (v) => { S.voile.jetonsSemaine = v; }, pMax: (v) => { S.voile.maxParSeance = v; }, pAjout: (v) => { S.voile.ajouter = v; }, pSites: (v) => { S.voile.sites = v; }, pInterdits: (v) => { S.voile.interdits = v; }, evDate: (v) => { S.vue.date = v; }, evTitre: (v) => { S.vue.titre = v; }, pNouveauPin: (v) => { S.voile.nouveauPin = v.replace(/\D/g, ''); }
};
function majBouton(ok) { const b = document.querySelector('[data-a="atelierSuiv"],[data-a="commencer"]'); if (b) b.disabled = !ok; }

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el.dataset); }
});
document.addEventListener('input', (e) => { const el = e.target.closest('[data-in]'); if (el && SAISIES[el.dataset.in]) SAISIES[el.dataset.in](el.value, el); });
document.addEventListener('keydown', (e) => {
  if (S.premiere) { if (e.key === 'ArrowRight') A.premiereSuiv(); else if (e.key === 'ArrowLeft') A.premierePrec(); else if (e.key === 'Escape') A.premiereFin(); return; }
  if (S.voile && S.voile.type === 'pin') { if (/^\d$/.test(e.key)) A.pin({ k: e.key }); else if (e.key === 'Backspace') A.pinEffacer(); else if (e.key === 'Escape') A.pinAnnuler(); return; }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('input[data-in="prenom"],input[data-in="nomCompa"]')) { const b = document.querySelector('[data-a="atelierSuiv"]'); if (b && !b.disabled) b.click(); }
});

// horloge du minuteur
setInterval(() => {
  if (!S.minuteur) return;
  const reste = Math.max(0, Math.round((S.minuteur.fin - Date.now()) / 1000));
  const el = document.getElementById('aff-minuteur');
  if (el) el.textContent = String(Math.floor(reste / 60)).padStart(2, '0') + ':' + String(reste % 60).padStart(2, '0');
  if (reste === 0) { S.minuteur = null; sonnerie(); toast('Le minuteur a sonné !'); }
}, 500);
function sonnerie() { try { const ctx = new AudioContext(); [0, .35, .7].forEach((t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.2, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .3); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .3); }); } catch (e) { /* rien */ } }

// ======================================================================
// DÉMARRAGE
// ======================================================================
// Une séance encore ouverte côté gardien, commencée il y a moins que sa durée prévue (plus un quart d'heure).
function seanceAReprendre() {
  const s = S.etat && S.etat.session;
  if (!s || s.fermee || !S.profil.atelierFait) return null;
  const limite = s.aDeux ? (S.config.aDeuxMaxMinutes || 120) : (s.pris || 0) * 15;
  if (!limite || Date.now() > new Date(s.debut).getTime() + (limite + 15) * 60000) return null;
  return { s, limite };
}

async function demarrer() {
  D = await F.init();
  S.config = D.config; S.etat = D.etat;
  S.profil = Object.assign(profilParDefaut(), D.profil || {});
  S.profil.compagnon = Object.assign({ id: 'pingouin', nom: 'Flocon' }, S.profil.compagnon || {});
  appliquerFond();
  try { await chargerDoc('agenda', 'agenda.json', { evenements: [] }); } catch (e) { /* rien */ }
  S.ecran = S.profil.atelierFait ? 'accueil' : 'atelier';
  if (!S.profil.atelierFait) F.demande({ atelier: true });
  F.surFenetreQuittee(() => { if (S.ouverture && Date.now() - S.ouverture.depuis > 800) finOuverture(); });
  F.surSiteRefuse(() => toast('Cette page n’est pas dans la liste autorisée : elle ne s’ouvre pas.', 5000));
  if (F.surAppliFermee) F.surAppliFermee((r) => { dire(`${r.nom} n’est pas prévu sur ton ordinateur, alors je l’ai fermé. Si tu en as besoin, demande à un adulte.`); $('#mascotte').innerHTML = vueMascotte(); });
  if (F.surLogicielOuvert) F.surLogicielOuvert((r) => { if (S.ouverture && (!S.ouverture.ref || !r || !r.ref || r.ref === S.ouverture.ref)) finOuverture(); });
  if (F.surLogicielLent) F.surLogicielLent(() => { if (!S.ouverture || S.ouverture.lent) return; S.ouverture.lent = true; clearTimeout(S.minuteOuverture); S.minuteOuverture = setTimeout(finOuverture, 120000); render(); });
  F.surLogicielEchec((r) => { finOuverture(); dire(`${r.nom} n’a pas réussi à s’ouvrir. Ce n’est pas ta faute : demande à un adulte de regarder (il trouvera des indices dans le journal de Flocon).`); });
  F.surTelechargement((r) => toast(r.ok ? `C’est enregistré : « ${r.nom} » est rangé dans Mes créations.` : `« ${r.nom} » ne peut pas être enregistré ici : seules tes créations (images, sons, musiques, projets) le peuvent.`, 7000));
  const reprise = seanceAReprendre();
  if (reprise) {
    // Flocon rouvert pendant une séance (niveau 4, plantage, relance) : on reprend au bureau, sans reprendre de jetons.
    S.seance = { id: reprise.s.id, debut: new Date(reprise.s.debut).getTime(), jetons: reprise.s.pris, aDeux: !!reprise.s.aDeux, prevu: reprise.limite, intention: null, libre: '', reprise: true };
    F.seance(S.seance.id);
    S.ecran = 'bureau'; S.rubrique = ordreRubriques()[0].id;
    await F.mode(false);
    dire('On reprend ta séance là où tu l’avais laissée.');
    regardAuBureau();
  }
  render();
  setInterval(sonder, 15000);
  setInterval(() => { if (S.ecran === 'accueil') { const h = document.querySelector('.heure'); if (h) { const d = new Date(); h.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } } }, 20000);
}
// Après le chargement de TOUS les scripts (bureau.js, fenetres.js… sont lus après app.js) : sinon, si la réponse
// d'init arrive pendant leur lecture, le premier rendu (reprise de séance au bureau) appelle des fonctions qui
// n'existent pas encore (« fenEtat is not defined », vu au robot Windows).
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => demarrer()); else demarrer();
