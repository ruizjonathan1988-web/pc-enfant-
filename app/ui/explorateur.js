'use strict';
/* L'explorateur de fichiers de Flocon (« Mes dessins », autrefois « Ma galerie »), comme celui de Windows :
   ses dossiers à gauche, le fil d'adresse « Prénom › Dossier », ses créations en vignettes (de la plus récente à la
   plus ancienne), « Ouvrir » et « Mettre à la corbeille ».
   Il lit ce que Flocon range déjà : Documents\Mes créations (dessins, vidéos, sons), Mes BD, Mes animations,
   Mes textes, Mes histoires, Mes créations 3D. La corbeille est un vrai dossier (main.js) : jeter DÉPLACE le
   fichier, « Remettre » le ramène à sa place. Rien ne s'efface définitivement depuis la session de l'enfant.
   C'est une fenêtre à part (fenetres.js) : elle reste ouverte à côté d'un outil. */
/* global S, F, A, esc, render, prenom, dire, toast, vueMascotte, $, imgIcone, ilYa, prefs, sauverBureau, chargerRecents, fenExplo, fenNouvelle,
   fenAuDessus, fenEtat, ouvrirDoc, entree, signalerBureau */

const LIEUX_EXPLO = [
  ['dessins', 'Mes dessins', '#F4C76B'], ['bd', 'Mes BD', '#EE9C86'], ['films', 'Mes films', '#F2B27A'], ['textes', 'Mes textes', '#9CC3E6'],
  ['histoires', 'Mes histoires', '#B9A3E3'], ['cubes', 'Mes créations 3D', '#E59A9A'], ['sons', 'Mes sons', '#9FD3B8'], ['corbeille', 'Corbeille']
];
// L'outil qui ouvre chaque dossier : un dossier dont l'outil est encore caché (niveau) n'apparaît que s'il n'est pas vide.
const OUTIL_LIEU = { bd: 'interne:bd', films: 'interne:animation', textes: 'interne:cahier', histoires: 'interne:histoires', cubes: 'interne:cubes' };
const ICONE_ORIGINE = { creations: 'dossier', bd: 'bd', textes: 'cahier', histoires: 'histoire', cubes: 'cubes', animations: 'film' };
const DOSSIER_SVG = (c, t) => `<svg viewBox="0 0 32 32" width="${t}" height="${t}" aria-hidden="true"><path d="M3 9a3 3 0 0 1 3-3h6l3 3h11a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="${c}"/><path d="M3 13h26v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="${c}" style="filter:brightness(1.08)"/><path d="M3 13h26" stroke="rgba(0,0,0,.12)" stroke-width="1.5"/></svg>`;
const POUBELLE = '<svg class="li" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 3h4M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';
const REMETTRE = '<svg class="li" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/></svg>';

// Le dossier de l'explorateur où revient un élément de la corbeille (« Mes créations » : selon le type de fichier).
function lieuDOrigine(origine, nom) {
  if (origine === 'animations') return 'films';
  if (origine === 'creations') return /\.(mp4|webm|mov|avi|mkv)$/i.test(nom || '') ? 'films' : /\.(mp3|wav|ogg|m4a|flac)$/i.test(nom || '') ? 'sons' : 'dessins';
  return LIEUX_EXPLO.some((l) => l[0] === origine) ? origine : 'dessins';
}
const nomLieu = (d) => (LIEUX_EXPLO.find((l) => l[0] === d) || LIEUX_EXPLO[0])[1];
function nomExplo() { return nomLieu(S.explo ? S.explo.dossier : 'dessins'); }
function lieuxVisibles() {
  const l = (S.explo && S.explo.l) || {};
  return LIEUX_EXPLO.filter(([d]) => d === 'dessins' || d === 'corbeille' || (l[d] && l[d].length) || (OUTIL_LIEU[d] && entree(OUTIL_LIEU[d])));
}

// ---------- ce qu'il y a dans ses dossiers ----------
async function chargerExplo() {
  const temps = (x) => (typeof x === 'number' ? x : new Date(x || 0).getTime()) || 0;
  const lire = async (fn) => { try { const r = await fn(); return Array.isArray(r) ? r : []; } catch (e) { return []; } };
  const l = {}; LIEUX_EXPLO.forEach(([d]) => { l[d] = []; });
  const crea = await lire(() => F.creations());
  S.docs.creations = crea; // « Première en famille » projette ces créations-là
  crea.forEach((c) => {
    const x = { titre: c.nom, date: temps(c.date), url: c.url, chemin: c.chemin, jeter: { origine: 'creations', ref: c.chemin } };
    if (c.type === 'image') l.dessins.push(Object.assign(x, { img: c.url, voir: 'image' }));
    else if (c.type === 'video') l.films.push(Object.assign(x, { video: c.url, voir: 'video' }));
    else l.sons.push(Object.assign(x, { ic: 'melo', voir: 'son' }));
  });
  (await lire(() => F.animListe())).forEach((a) => l.films.push({ titre: a.titre || 'Mon film', date: temps(a.modifie), img: a.vignette, ic: 'film', ouvrir: { ref: 'animation', id: a.id }, jeter: { origine: 'animations', ref: a.id } }));
  for (const [d, ref, icone] of [['bd', 'bd', 'bd'], ['textes', 'cahier', 'cahier'], ['histoires', 'histoires', 'histoire'], ['cubes', 'cubes', 'cubes']]) {
    (await lire(() => F.listerDocs(d))).forEach((x) => l[d].push({ titre: x.titre || 'Sans titre', date: temps(x.modifie || x.cree), ic: icone, ouvrir: { ref, fichier: x.fichier }, jeter: { origine: d, ref: x.fichier } }));
  }
  (await lire(() => F.corbeilleListe())).forEach((x) => l.corbeille.push({ titre: x.titre, date: temps(x.le), img: x.url, video: x.video, id: x.id, ic: ICONE_ORIGINE[x.origine] || 'dossier' }));
  Object.values(l).forEach((a) => a.sort((p, q) => q.date - p.date));
  if (S.explo) { S.explo.l = l; S.explo.charge = true; }
}

// ---------- rendu ----------
function vignetteExplo(x) {
  if (x.img) return `<img src="${esc(x.img)}" alt="" loading="lazy">`;
  if (x.video) return `<video src="${esc(x.video)}" muted preload="metadata"></video>`;
  return `<span class="vign">${imgIcone(x.ic || 'dossier', 64)}</span>`;
}
function quand(t) { const s = ilYa(t); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
function vueExplo() {
  const x = S.explo || { dossier: 'dessins' }; const l = (x.l && x.l[x.dossier]) || [];
  const nav = lieuxVisibles().map(([d, n, c]) => `<button class="${x.dossier === d ? 'on' : ''}" data-a="exploLieu" data-d="${d}">${d === 'corbeille' ? imgIcone('corbeille', 28) : DOSSIER_SVG(c, 28)}<span>${esc(n)}</span><small>${x.l ? (x.l[d] || []).length : ''}</small></button>`).join('');
  const voir = x.voir && l[x.voir.i];
  const adresse = `<div class="explo-adresse">${voir ? '<button data-a="exploRetour" title="Revenir au dossier" aria-label="Revenir au dossier">‹</button>' : DOSSIER_SVG('#C9962E', 20)}<span class="fil">${esc(prenom() || 'Moi')} ›</span> ${voir ? `<span class="fil">${esc(nomExplo())} ›</span> ${esc(voir.titre)}` : esc(nomExplo())}</div>`;
  let corps;
  if (!x.charge) corps = '<p class="explo-vide">Je regarde dans tes dossiers…</p>';
  else if (voir) corps = voirHtml(voir, x.voir.i);
  else if (x.dossier === 'corbeille') corps = l.length ? `<p class="explo-info">Ce que tu jettes reste ici. Tu peux toujours le remettre à sa place.</p><div class="explo-grille">${l.map((f) => `<div class="fic">${vignetteExplo(f)}<b>${esc(f.titre)}</b><small>Jeté ${esc(ilYa(f.date))}</small><div class="act"><button data-a="exploRemettre" data-id="${esc(f.id)}">${REMETTRE} Remettre</button></div></div>`).join('')}</div>` : `<div class="explo-vide">${imgIcone('corbeille', 96)}<b>La corbeille est vide.</b><span>Ce que tu jettes arrive ici, et tu peux toujours le remettre.</span></div>`;
  else corps = (x.dossier === 'dessins' ? `<div class="explo-outils"><button class="btn petit" data-a="premiere" ${l.length ? '' : 'disabled'}>Première en famille</button><button class="btn doux petit" data-a="ouvrirDossier" data-d="creations">Ouvrir dans Windows</button></div>` : '') +
    (l.length ? `<div class="explo-grille">${l.map((f, i) => `<div class="fic">${vignetteExplo(f)}<b>${esc(f.titre)}</b><small>${esc(quand(f.date))}</small><div class="act"><button data-a="exploOuvrir" data-i="${i}">Ouvrir</button><button data-a="exploJeter" data-i="${i}" title="Mettre à la corbeille" aria-label="Mettre « ${esc(f.titre)} » à la corbeille">${POUBELLE}</button></div>${typeof montrerBoutonExplo === 'function' ? montrerBoutonExplo(f, i) : ''}</div>`).join('')}</div>`
      : `<div class="explo-vide">${DOSSIER_SVG('#E8D9BF', 90)}<b>Ce dossier est vide.</b><span>${x.dossier === 'dessins' ? 'Quand tu enregistres un dessin, choisis le dossier Documents, puis « Mes créations » : il arrivera ici.' : 'Ce que tu crées dans Flocon arrive ici tout seul.'}</span></div>`);
  // Les vrais dossiers de Windows (ranger, renommer, créer des dossiers, copier sur une clé) : ceux de « Mes dossiers ».
  const windows = `<div class="explo-windows"><small>Dans l’explorateur de Windows</small>${[['creations', 'Mes créations'], ['exposes', 'Mes exposés'], ['carnets', 'Mes carnets'], ['photos', 'Mes photos'], ['musique', 'Ma musique'], ['livresAudio', 'Mes livres audio'], ['films', 'Mes films']].map(([id, n]) => `<button data-a="ouvrirDossier" data-d="${id}">${DOSSIER_SVG('#9FB4D6', 22)}<span>${esc(n)}</span></button>`).join('')}</div>`;
  return `<div class="explo"><nav aria-label="Mes dossiers">${nav}${windows}</nav><div class="explo-cote">${adresse}${corps}</div></div>`;
}
function voirHtml(f, i) {
  const media = f.voir === 'image' ? `<img src="${esc(f.url)}" alt="${esc(f.titre)}">` : f.voir === 'video' ? `<video src="${esc(f.url)}" controls autoplay></video>` : `<div class="explo-son">${imgIcone('melo', 120)}<audio src="${esc(f.url)}" controls autoplay></audio></div>`;
  return `<div class="explo-voir"><div class="explo-outils">${f.voir === 'image' ? `<button class="btn petit" data-a="exploImprimer" data-i="${i}">Imprimer</button><button class="btn doux petit" data-a="exploFond" data-i="${i}">Mettre en fond d’écran</button>` : ''}<button class="btn doux petit" data-a="exploJeter" data-i="${i}">${POUBELLE} Mettre à la corbeille</button>${typeof montrerBoutonExplo === 'function' ? montrerBoutonExplo(f, i, true) : ''}</div>${typeof montrerReponseExplo === 'function' ? montrerReponseExplo(f) : ''}<div class="explo-media">${media}</div></div>`;
}
// Seulement la fenêtre de l'explorateur : l'outil ouvert à côté n'est pas redessiné.
function majExplo() {
  const el = document.querySelector('.fen[data-fen="explo"]'); if (!el) { render(); return; }
  const c = el.querySelector('.contenu'); if (c) c.innerHTML = vueExplo();
  const t = el.querySelector('.fen-titre b'); if (t) t.textContent = nomExplo();
  const i = el.querySelector('.fen-titre .icd'); if (i) i.outerHTML = imgIcone(S.explo.dossier === 'corbeille' ? 'corbeille' : 'dossier', 30);
  const b = document.getElementById('taches-centre'); if (b && typeof tachesCentreHtml === 'function') b.innerHTML = tachesCentreHtml(); // eslint-disable-line no-undef
}

// Ouvrir l'explorateur sur un dossier (les règles du permis ont déjà fait de la place : ouvrirExplorateurDepuis).
async function ouvrirExplorateur(dossier) {
  S.explo = Object.assign({ dossier: 'dessins', voir: null, charge: false }, S.explo || {});
  S.explo.dossier = LIEUX_EXPLO.some((l) => l[0] === dossier) ? dossier : 'dessins'; S.explo.voir = null;
  let f = fenExplo();
  if (!f) f = fenNouvelle('explo', 'bureau:dessins', 'explo');
  f.red = false; fenAuDessus(f);
  render();
  await chargerExplo();
  majExplo();
}

// Un document ouvert dans une fenêtre (vivante ou garée) ne part pas à la corbeille : l'outil le réécrirait.
function docOuvert(j) {
  if (!j || j.origine === 'creations') return null;
  const vues = [S.vue].concat(fenEtat().l.map((f) => f.vue || f.reprise)).filter(Boolean);
  return vues.find((v) => (j.origine === 'animations' ? v.ref === 'animation' && v.id === j.ref : v.fichier === j.ref && (v.ref === j.origine || (j.origine === 'textes' && v.ref === 'cahier')))) || null;
}
function parlerExplo(t) { dire(t); const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte(); }

Object.assign(A, {
  exploLieu: (d) => { S.explo.dossier = d.d; S.explo.voir = null; majExplo(); },
  exploRetour: () => { S.explo.voir = null; majExplo(); },
  exploOuvrir: async (d) => {
    const f = S.explo.l[S.explo.dossier][Number(d.i)]; if (!f) return;
    if (f.voir) { S.explo.voir = { i: Number(d.i) }; majExplo(); if (f.voir === 'image' && S.explo.dossier === 'dessins') signalerBureau('dessin-ouvert'); return; }
    await ouvrirDoc(f.ouvrir);
  },
  exploJeter: async (d) => {
    const f = S.explo.l[S.explo.dossier][Number(d.i)]; if (!f) return;
    if (docOuvert(f.jeter)) { parlerExplo(`« ${f.titre} » est ouvert dans une fenêtre : ferme-la d’abord, puis tu pourras le jeter.`); return; }
    const r = await F.corbeilleMettre(f.jeter.origine, f.jeter.ref, f.titre);
    if (!r || !r.ok) { toast('Je n’ai pas pu le mettre à la corbeille.'); return; }
    // Le dessin jeté était son fond d'écran : on revient au paysage.
    if (f.url && prefs().fond === 'd:' + f.url) { delete prefs().fond; sauverBureau(true); }
    S.explo.voir = null; await chargerExplo(); majExplo(); chargerRecents(true);
    parlerExplo('Il est dans la corbeille. Tu peux le remettre quand tu veux.');
  },
  exploRemettre: async (d) => {
    const r = await F.corbeilleRemettre(d.id);
    if (!r || !r.ok) { toast('Je n’ai pas pu le remettre.'); return; }
    await chargerExplo(); majExplo(); chargerRecents(true);
    parlerExplo(`Il est de retour dans « ${nomLieu(lieuDOrigine(r.origine, r.nom))} ».`);
    signalerBureau('corbeille-remis');
  },
  exploImprimer: async (d) => { const f = S.explo.l[S.explo.dossier][Number(d.i)]; const r = f && await F.imprimer(f.chemin); toast(r && r.ok ? 'La fenêtre d’impression s’ouvre.' : 'Impossible d’imprimer ce fichier.'); },
  exploFond: (d) => {
    const f = S.explo.l[S.explo.dossier][Number(d.i)]; if (!f) return;
    prefs().fond = 'd:' + f.url; sauverBureau(true); render(); parlerExplo('Ton dessin est en fond d’écran.');
  }
});
