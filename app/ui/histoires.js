'use strict';
// ======================================================================
// MON HISTOIRE À CHOIX (« dont tu es l'héroïne »)
// Des pages, des choix qui mènent à d'autres pages, plusieurs fins.
// Un plan visuel pour ne pas se perdre, un mode « faire jouer »,
// et un livret imprimable où les pages sont mélangées comme dans un vrai livre-jeu.
// Rangé dans Documents, « Mes histoires » (un fichier .json par histoire).
// ======================================================================
/* global S, F, A, SAISIES, esc, entete, toast, render, pluieDeFlocons */

const FINS = { bonne: { e: '🌟', nom: 'Belle fin' }, drole: { e: '😂', nom: 'Fin rigolote' }, mauvaise: { e: '💀', nom: 'Mauvaise fin' } };
const DEBUTS_HISTOIRE = [
  'Dans le grenier, tu découvres une petite porte que tu n’avais jamais vue…',
  'Ce matin, ton chat se met à parler. Il dit : « Vite, on n’a pas beaucoup de temps ! »',
  'Le bus scolaire ne s’arrête pas devant l’école. Il continue… vers la forêt.',
  'Tu trouves une carte au trésor dans un livre de la bibliothèque.',
  'Une fusée atterrit dans le jardin. La porte s’ouvre lentement.',
  'Tu te réveilles et tu mesures… trois centimètres.'
];
const METHODE_HISTOIRE = [
  'Le début : présente ton héroïne, l’endroit, et ce qu’elle veut.',
  'Le premier choix : deux chemins vraiment différents (pas « gauche ou droite » qui mènent au même endroit).',
  'Écris chaque chemin jusqu’à une fin : une belle, une rigolote, une mauvaise…',
  'Relis en jouant : chaque choix doit donner envie de cliquer.',
  'Fais jouer quelqu’un, et regarde quelles fins il trouve.'
];
const HIST = { cle: null, aSupprimer: null, cam: null, picker: null, passe: [], futur: [], dernier: null, aide: false };
const EMOJIS_OBJETS = ['🔑', '🗝️', '🗡️', '🪄', '💎', '🔦', '🗺️', '🍎', '🪙', '📜', '🧪', '🪶'];
const histUrl = (p) => 'file:///' + String(p).replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
// Tous les objets qu'on peut trouver dans l'histoire (nom → emoji).
function histObjets(h) { const m = {}; h.pages.forEach((p) => { if (p.objet && p.objet.nom) m[p.objet.nom] = p.objet.e || '🎒'; }); return m; }
const histNomObjet = (o, nom) => (o[nom] || '🎒') + ' ' + nom;
const pageNeuve = (titre) => ({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36), titre: titre || '', texte: '', choix: [], fin: '' });
// « pret:… » : une histoire toute prête (lib/histoires-pretes.js), qu'on joue sans l'écrire sur le disque.
function histoire() {
  const f = String(S.vue.fichier || '');
  if (f.startsWith('pret:') && window.HISTOIRES_PRETES) { const x = window.HISTOIRES_PRETES.trouver(f.slice(5)); return x ? Object.assign({ fichier: f }, x.h) : null; }
  return (S.docs.histoires || []).find((h) => h.fichier === S.vue.fichier);
}
const pageDe = (h, id) => h.pages.find((p) => p.id === id);
// Annuler / Rétablir : on garde des photos de l'histoire (titre, début, pages) avant chaque changement.
// Les lettres tapées à la suite comptent pour un seul changement (pause de plus d'une seconde et demie = nouveau).
const histPhoto = (h) => JSON.stringify({ titre: h.titre, debut: h.debut, pages: h.pages });
function histMemoire(h, frappe) {
  const now = Date.now(); const photo = histPhoto(h);
  if (HIST.dernier === null) { HIST.dernier = photo; return; }
  if (photo === HIST.dernier) return;
  if (!(frappe && HIST.frappe && now - HIST.frappe < 1500)) { HIST.passe.push(HIST.dernier); if (HIST.passe.length > 60) HIST.passe.shift(); }
  HIST.futur = []; HIST.dernier = photo; HIST.frappe = frappe ? now : 0;
}
function histNouvelleMemoire() { const h = histoire(); HIST.passe = []; HIST.futur = []; HIST.frappe = 0; HIST.dernier = h ? histPhoto(h) : null; HIST.fichierMem = S.vue.fichier; }
// L'état d'enregistrement de la barre change sans tout redessiner (on ne perd pas la saisie en cours).
function histEtat(e) { const el = document.querySelector('.histoires .barre-outil-etat'); if (el) { el.className = 'barre-outil-etat ' + e; el.textContent = e === 'modifie' ? '● Pas encore enregistré' : '✓ Enregistré'; } }
function histBoutonsMemoire() {
  // Annuler / Rétablir apparaissent dès qu'ils servent ; on redessine seulement si leur présence change.
  const a = !!document.querySelector('.histoires [data-a="hAnnuler"]'), b = !!document.querySelector('.histoires [data-a="hRetablir"]');
  return a !== !!HIST.passe.length || b !== !!HIST.futur.length;
}
function sauverHistoire(frappe) {
  const h = histoire(); if (!h) return; h.modifie = new Date().toISOString(); histMemoire(h, frappe);
  const { fichier, ...c } = h; clearTimeout(HIST.minuterie); HIST.enAttente = true; histEtat('modifie');
  HIST.minuterie = setTimeout(async () => { await F.ecrireDoc('histoires', fichier, c); HIST.enAttente = false; histEtat('enregistre'); }, 500);
  if (frappe && histBoutonsMemoire()) { const el = document.activeElement; const sel = el && el.dataset && el.dataset.in ? `[data-in="${el.dataset.in}"]${el.dataset.i !== undefined ? `[data-i="${el.dataset.i}"]` : ''}` : null; const pos = el && el.selectionStart; render(); const n = sel && document.querySelector(sel); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* rien */ } } }
}
async function sauverHistoireMaintenant() { clearTimeout(HIST.minuterie); const h = histoire(); if (h) { const { fichier, ...c } = h; await F.ecrireDoc('histoires', fichier, c); HIST.enAttente = false; histEtat('enregistre'); } }
function histRemettre(photo) { const h = histoire(); const o = JSON.parse(photo); h.titre = o.titre; h.debut = o.debut; h.pages = o.pages; HIST.dernier = photo; HIST.frappe = 0; HIST.pageASupprimer = null; }

// Les pages atteignables depuis le début, rangées par « étage » pour le plan.
function etages(h) {
  const niv = {}; const file = [h.debut]; niv[h.debut] = 0;
  while (file.length) { const id = file.shift(); const p = pageDe(h, id); if (!p || p.fin) continue; for (const c of p.choix) if (c.vers && niv[c.vers] === undefined && pageDe(h, c.vers)) { niv[c.vers] = niv[id] + 1; file.push(c.vers); } }
  return niv;
}
function problemes(h) {
  const niv = etages(h); const l = [];
  for (const p of h.pages) {
    const nom = p.titre || 'Sans titre';
    if (!String(p.texte || '').trim()) l.push({ id: p.id, txt: `« ${nom} » : la page est encore vide.` });
    if (niv[p.id] === undefined) l.push({ id: p.id, txt: `« ${nom} » : aucun choix ne mène à cette page.` });
    if (!p.fin && !p.choix.length) l.push({ id: p.id, txt: `« ${nom} » : pas de choix et pas de fin. Le lecteur est coincé !` });
    if (!p.fin) p.choix.forEach((c, i) => { if (c.requis && !histObjets(h)[c.requis]) l.push({ id: p.id, txt: `« ${nom} » : le choix ${i + 1} demande « ${c.requis} », mais aucune page ne le fait trouver.` }); });
    if (!p.fin) p.choix.forEach((c, i) => { if (!c.vers) l.push({ id: p.id, txt: `« ${nom} » : le choix ${i + 1} ne mène nulle part.` }); else if (!String(c.texte || '').trim()) l.push({ id: p.id, txt: `« ${nom} » : le choix ${i + 1} n’a pas de texte.` }); });
  }
  return l;
}
function planSvg(h, actuelle) {
  const niv = etages(h); const rangs = [];
  h.pages.forEach((p) => { const n = niv[p.id] === undefined ? -1 : niv[p.id]; (rangs[n + 1] = rangs[n + 1] || []).push(p); });
  // ligne 0 : pages perdues (en bas) ; on les met à la fin
  const lignes = rangs.slice(1).filter(Boolean).concat(rangs[0] ? [rangs[0]] : []);
  const L = 150, H = 92, larg = Math.max(...lignes.map((r) => r.length), 1) * L, haut = lignes.length * H;
  const pos = {};
  lignes.forEach((r, y) => r.forEach((p, x) => { pos[p.id] = { x: (larg - r.length * L) / 2 + x * L + L / 2, y: y * H + 40 }; }));
  let traits = '';
  h.pages.forEach((p) => { if (p.fin) return; p.choix.forEach((c) => { const a = pos[p.id], b = pos[c.vers]; if (a && b) traits += `<line x1="${a.x}" y1="${a.y + 22}" x2="${b.x}" y2="${b.y - 24}" marker-end="url(#fleche)"/>`; }); });
  const noeuds = h.pages.map((p) => {
    const q = pos[p.id]; const debut = p.id === h.debut; const perdue = niv[p.id] === undefined;
    const coince = !p.fin && (!p.choix.length || p.choix.some((c) => !c.vers));
    const cls = [debut ? 'debut' : '', p.fin ? 'fin' : '', perdue ? 'perdue' : '', coince ? 'coince' : '', p.id === actuelle ? 'on' : ''].join(' ');
    const lab = (p.fin ? FINS[p.fin].e + ' ' : debut ? '★ ' : '') + (p.titre || 'Sans titre');
    return `<g class="noeud ${cls}" data-a="hPage" data-id="${p.id}" transform="translate(${q.x},${q.y})"><rect x="-66" y="-22" width="132" height="44" rx="12"/><circle class="pastille" cx="-60" cy="-20" r="11"/><text class="numero" x="-60" y="-16">${numPage(h, p.id)}</text><text y="5">${esc(lab.length > 17 ? lab.slice(0, 16) + '…' : lab)}</text></g>`;
  }).join('');
  return `<svg class="plan-histoire" viewBox="0 0 ${larg} ${haut}" style="max-height:${Math.min(520, haut + 20)}px"><defs><marker id="fleche" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs><g class="traits">${traits}</g>${noeuds}</svg>`;
}

// Numéro d'une page dans l'éditeur (ordre de création) : le même partout (plan, liste, choix).
const numPage = (h, id) => h.pages.findIndex((p) => p.id === id) + 1;
const nomPage = (h, p) => 'Page ' + numPage(h, p.id) + ' · ' + (p.titre || 'Sans titre');
// Les pages dont un choix mène à cette page (pour revenir en arrière).
const parentsDe = (h, id) => h.pages.filter((p) => !p.fin && p.choix.some((c) => c.vers === id));
const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
// Pistes courtes quand on ne sait plus quoi écrire (ton neutre, sans jugement).
const PISTES_HISTOIRE = [
  'Ton héros veut quelque chose. Qu’est-ce qui l’en empêche ?',
  'Pour un choix, propose une idée prudente et une idée courageuse.',
  'Va jusqu’à une fin, même très courte. Tu l’amélioreras après.',
  'Raconte la suite à voix haute à quelqu’un, ou dessine l’endroit sur une feuille.'
];
function histBarre(titre, o) {
  return barreOutil(Object.assign({ lisme: true, titre, bloque: 'hBloqueAide' }, o || {})) +
    (HIST.aide ? `<div class="panneau h-pistes"><div class="rang entre"><b>Des pistes pour avancer</b><button class="btn doux petit" data-a="hBloqueAide">Fermer</button></div><ul>${PISTES_HISTOIRE.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '');
}

function vueHistoires() {
  const v = S.vue;
  if (v.fichier && histoire()) return v.jouer ? vueJouerHistoire(histoire()) : vueEditeurHistoire(histoire());
  const l = (S.docs.histoires || []).slice().sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
  return `<div class="section histoires">${histBarre('Mes histoires à choix')}
    <div class="panneau affiche-histoire"><div class="grow"><h3>Une histoire où le lecteur décide</h3><p class="muet" style="margin:4px 0 10px">Tu écris des pages. À la fin de chaque page, le lecteur choisit la suite. Plusieurs chemins, plusieurs fins.</p>
      <ol class="h-etapes-accueil"><li>Donne un titre et commence.</li><li>Écris la première page, puis ajoute des choix.</li><li>Chaque choix mène à une autre page.</li><li>Fais jouer quelqu’un, ou imprime ton livret.</li></ol>
      <div class="rang"><input class="champ" data-in="hNouveau" maxlength="60" placeholder="Le titre de ton histoire" value="${esc(v.titre || '')}"><button class="btn" data-a="hCreer">Commencer une histoire</button></div></div><div class="grande-e">🗺️</div></div>
    ${l.length ? `<h3>Mes histoires</h3><div class="liste">${l.map((h) => { const fins = h.pages.filter((p) => p.fin).length; return `<div class="ligne-histoire"><button class="ligne grow" data-a="hOuvrir" data-f="${esc(h.fichier)}"><span class="grow"><b>${esc(h.titre || 'Sans titre')}</b><br><span class="muet">${pluriel(h.pages.length, 'page')} · ${pluriel(fins, 'fin')}</span></span><span class="btn doux petit">✏️ Écrire</span></button><button class="btn doux petit" data-a="hJouerDirect" data-f="${esc(h.fichier)}">▶ Jouer</button><button class="btn doux petit" data-a="hSupprimer" data-f="${esc(h.fichier)}">${HIST.aSupprimer === h.fichier ? 'Sûr ? Elle sera effacée' : '🗑 Effacer'}</button></div>`; }).join('')}</div>` : '<p class="muet">Tes histoires apparaîtront ici.</p>'}</div>`;
}
function vueEditeurHistoire(h) {
  const v = S.vue; if (HIST.fichierMem !== v.fichier) histNouvelleMemoire();
  const p = pageDe(h, v.page) || pageDe(h, h.debut); v.page = p.id;
  const probs = problemes(h); const fins = h.pages.filter((x) => x.fin).length;
  const options = (sel) => `<option value="">— choisis une page —</option>${h.pages.filter((x) => x.id !== p.id).map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc((x.fin ? FINS[x.fin].e + ' ' : '') + (x.titre || 'Sans titre'))}</option>`).join('')}`;
  const debut = p.id === h.debut; const parents = parentsDe(h, p.id); const objets = histObjets(h);
  const etat = HIST.minuterie && HIST.enAttente ? 'modifie' : 'enregistre';
  const choixHtml = (c, i) => {
    const cible = c.vers && pageDe(h, c.vers);
    return `<div class="h-choix ${cible ? '' : 'h-choix-vide'}">
      <div class="choix-edit"><span class="num">${i + 1}</span><input class="champ" data-in="hChoixTexte" data-i="${i}" maxlength="80" value="${esc(c.texte)}" placeholder="Ce que le lecteur peut faire, ex. : Ouvrir la porte"><button class="btn doux petit" data-a="hEnleverChoix" data-i="${i}" aria-label="Enlever ce choix" title="Enlever ce choix">✕ Enlever</button></div>
      <div class="h-mene"><span class="muet">Ce choix mène à :</span><select class="champ" data-in="hChoixVers" data-i="${i}" aria-label="La page où mène ce choix">${options(c.vers)}</select>
      ${cible ? `<button class="btn doux petit" data-a="hPage" data-id="${c.vers}">Aller écrire cette page →</button>` : `<span class="muet">ou</span><button class="btn petit" data-a="hCreerSuite" data-i="${i}">+ Une nouvelle page</button>`}
      ${Object.keys(objets).length && (outilsPlus('histoires') || c.requis) ? `<select class="champ h-condition" data-in="hChoixRequis" data-i="${i}" title="Condition"><option value="">pour tout le monde</option>${Object.entries(objets).map(([n, e]) => `<option value="${esc(n)}" ${c.requis === n ? 'selected' : ''}>seulement avec ${e} ${esc(n)}</option>`).join('')}</select>` : ''}</div>
      ${cible ? '' : '<p class="h-alerte">⚠ Ce choix ne mène encore nulle part. Choisis une page dans la liste, ou crée une nouvelle page.</p>'}</div>`;
  };
  return `<div class="section histoires">${histBarre(h.titre || 'Mon histoire', { annuler: HIST.passe.length ? 'hAnnuler' : '', retablir: HIST.futur.length ? 'hRetablir' : '', imprimer: 'hImprimer', etat, extra: `<span class="etiquette">${pluriel(h.pages.length, 'page')} · ${pluriel(fins, 'fin')}</span><button class="btn petit" data-a="hJouer">▶ Jouer mon histoire</button>` })}
    <div class="studio-histoire">
      <div class="panneau colonne-plan"><div class="rang entre"><h3>Le plan de mon histoire</h3><button class="btn doux petit" data-a="hNouvellePage">+ Ajouter une page</button></div><p class="muet" style="margin:0">Touche une page pour l’écrire. Les flèches sont les choix.</p>${planSvg(h, p.id)}
        <div class="legende-plan"><span><i class="l-debut"></i>Début</span><span><i class="l-fin"></i>Fin</span><span><i class="l-coince"></i>À compléter</span><span><i class="l-perdue"></i>Aucun choix n’y mène</span></div>
        <div class="h-sommaire"><b>Toutes mes pages</b>${h.pages.map((x) => { const l = x.fin ? [] : x.choix.map((c) => (c.vers && pageDe(h, c.vers) ? numPage(h, c.vers) : '?')); return `<button class="h-ligne-page ${x.id === p.id ? 'on' : ''}" data-a="hPage" data-id="${x.id}"><span class="num">${numPage(h, x.id)}</span><span class="grow">${x.id === h.debut ? '★ ' : ''}${x.fin ? FINS[x.fin].e + ' ' : ''}${esc(x.titre || 'Sans titre')}</span><span class="muet">${x.fin ? 'fin' : l.length ? '→ ' + l.map((n) => n === '?' ? '<b class="h-rouge">nulle part</b>' : 'page ' + n).join(', ') : '<b class="h-rouge">pas de choix</b>'}</span></button>`; }).join('')}</div>
        ${h.pages.length <= 2 ? `<div class="encadre-adulte"><b>Ta méthode</b><ol class="methode">${METHODE_HISTOIRE.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
        ${probs.length ? `<div class="problemes"><b>À compléter avant de faire jouer (${probs.length})</b>${probs.slice(0, 6).map((x) => `<button class="lien-probleme" data-a="hPage" data-id="${x.id}">${esc(x.txt)}</button>`).join('')}</div>` : '<p class="bien">✓ Tout est relié : ton histoire peut être jouée.</p>'}
      </div>
      <div class="panneau colonne-page">
        <div class="rang entre"><span class="etiquette">Page ${numPage(h, p.id)}${debut ? ' · ★ Première page' : p.fin ? ' · ' + FINS[p.fin].e + ' ' + FINS[p.fin].nom : ''}</span>${debut ? '' : `<button class="btn doux petit" data-a="hEffacerPage">${HIST.pageASupprimer === p.id ? 'Sûr ? Elle sera effacée' : '🗑 Effacer cette page'}</button>`}</div>
        ${debut ? '' : parents.length ? `<div class="rang wrap h-retour-page"><span class="muet">On arrive ici depuis :</span>${parents.map((x) => `<button class="btn doux petit" data-a="hPage" data-id="${x.id}">← ${esc(nomPage(h, x))}</button>`).join('')}</div>` : '<p class="h-alerte">⚠ Aucun choix ne mène encore à cette page. Va sur une autre page et, dans « Ce choix mène à », choisis celle-ci.</p>'}
        <h3 class="h-etape"><span class="num">1</span>J’écris ma page</h3>
        <input class="champ titre-texte" data-in="hTitrePage" maxlength="40" value="${esc(p.titre)}" placeholder="Le nom de la page (pour toi), ex. : La porte du grenier">
        <textarea class="champ page-histoire" data-in="hTexte" placeholder="${debut ? esc(h.idee || 'Il était une fois…') : 'Que se passe-t-il ?'}">${esc(p.texte)}</textarea>
        ${debut && !String(p.texte).trim() ? `<div class="rang"><span class="muet">Une idée pour démarrer ?</span><button class="btn doux petit" data-a="hIdee">🎲 Donne-moi un début</button></div>` : ''}
        ${histImageEdit(p)}
        ${outilsPlus('histoires') || p.objet ? histObjetEdit(p) : ''}
        <div class="rang">${boutonPlus('histoires', 'Objets à trouver et choix secrets')}</div>
        <h3 class="h-etape"><span class="num">2</span>Cette page continue ou c’est une fin ?</h3>
        <div class="rang fins-choix"><button class="puce ${!p.fin ? 'on' : ''}" data-a="hFin" data-f="">➜ Elle continue, avec des choix</button>${debut ? '' : Object.entries(FINS).map(([k, f]) => `<button class="puce ${p.fin === k ? 'on' : ''}" data-a="hFin" data-f="${k}">${f.e} ${esc(f.nom)}</button>`).join('')}</div>
        ${p.fin ? '<p class="muet" style="margin:0">C’est une fin : le lecteur pourra recommencer pour trouver les autres chemins.</p>' : `<h3 class="h-etape"><span class="num">3</span>Les choix du lecteur</h3>
        ${p.choix.length ? '' : '<p class="muet" style="margin:0">Ajoute au moins un choix : c’est ce que le lecteur pourra décider à la fin de cette page.</p>'}
        <div class="liste-choix">${p.choix.map(choixHtml).join('')}</div>
        ${p.choix.length < 4 ? '<button class="btn doux" data-a="hAjouterChoix">+ Ajouter un choix</button>' : '<p class="muet" style="margin:0">4 choix au plus par page.</p>'}`}
      </div></div>${HIST.cam ? `<div class="voile-bd"><div class="panneau cam-bd"><h3>📷 Photographie ton dessin</h3><p class="muet" style="margin:0">Pose ton dessin bien à plat, éclairé, et remplis l’écran avec lui.</p><div class="ecran-photo"><video id="h-video" autoplay muted playsinline></video><div class="compte" id="h-compte"></div></div><div class="rang"><button class="btn grand" data-a="hClic">Clic !</button><button class="btn doux" data-a="hCamFermer">Annuler</button></div></div></div>` : ''}</div>`;
}
function histImageEdit(p) {
  return `<div class="h-bloc"><div class="rang entre"><b>🖼 Une image pour cette page</b><span class="rang">${p.image ? '<button class="btn doux petit" data-a="hSansImage">Enlever</button>' : ''}<button class="btn doux petit" data-a="hImages">${HIST.picker ? 'Fermer' : 'Mes images'}</button><button class="btn doux petit" data-a="hCam">📷 Mon dessin</button></span></div>
    ${p.image ? `<img class="h-image" src="${esc(histUrl(p.image))}" alt="">` : '<span class="muet">Facultatif : un dessin à toi rend ton histoire encore plus belle.</span>'}
    ${HIST.picker ? `<div class="choix-photos">${HIST.picker.map((f) => `<button data-a="hChoisirImage" data-c="${esc(f.chemin)}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('') || '<p class="muet">Pas encore d’image.</p>'}</div>` : ''}</div>`;
}
function histObjetEdit(p) {
  if (p.fin) return '';
  const o = p.objet;
  return `<div class="h-bloc"><div class="rang entre"><b>🎒 Le lecteur trouve un objet ici ?</b>${o ? '<button class="btn doux petit" data-a="hSansObjet">Pas d’objet</button>' : '<button class="btn doux petit" data-a="hObjet">+ Un objet</button>'}</div>
    ${o ? `<div class="rang wrap">${EMOJIS_OBJETS.map((e) => `<button class="puce ${o.e === e ? 'on' : ''}" data-a="hObjetEmoji" data-e="${e}">${e}</button>`).join('')}</div><input class="champ" data-in="hObjetNom" maxlength="30" value="${esc(o.nom)}" placeholder="Son nom, ex. : la clé dorée"><span class="muet">Ensuite, sur un choix d’une autre page, tu pourras écrire « seulement avec » cet objet.</span>` : ''}</div>`;
}
function vueJouerHistoire(h) {
  const v = S.vue; const p = pageDe(h, v.lecture || h.debut) || pageDe(h, h.debut);
  const trouvees = new Set(v.finsTrouvees || []); const total = h.pages.filter((x) => x.fin).length;
  const sac = v.sac || []; const objets = histObjets(h);
  const pret = String(v.fichier || '').startsWith('pret:');
  return `<div class="section histoires">${histBarre('▶ ' + (h.titre || 'Mon histoire'), { bloque: '', extra: `<button class="btn doux petit" data-a="hRecommencer">↺ Recommencer</button>${pret ? '<button class="btn doux petit" data-a="hPretAutre">📚 Une autre histoire</button><button class="btn petit" data-a="hPretCopier">✏️ Changer cette histoire</button>' : '<button class="btn petit" data-a="hEcrire">✏️ Retour à l’écriture</button>'}` })}
    <div class="livre-jeu">
      ${sac.length ? `<div class="sac-jeu">🎒 Mon sac : ${sac.map((n) => `<span class="etiquette">${esc(histNomObjet(objets, n))}</span>`).join('')}</div>` : ''}
      ${p.image ? `<img class="h-image-jeu" src="${esc(histUrl(p.image))}" alt="">` : ''}
      <div class="page-jeu">${String(p.texte || '').trim() ? String(p.texte).split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join('') : '<p class="muet">(Cette page n’est pas encore écrite.)</p>'}</div>
      ${p.fin ? `<div class="fin-jeu"><span class="grande-e">${FINS[p.fin].e}</span><h3>${esc(FINS[p.fin].nom)}</h3>${trouvees.size >= total && total > 1 ? '<p>Toutes les fins sont trouvées.</p>' : `<p>Tu as trouvé ${trouvees.size} fin${trouvees.size > 1 ? 's' : ''} sur ${total}. D’autres t’attendent…</p>`}<div class="rang" style="justify-content:center"><button class="btn" data-a="hRecommencer">Recommencer</button>${pret ? '<button class="btn doux" data-a="hGuideCreer">🧩 Inventer la mienne</button>' : ''}</div></div>`
        : `${p.objet && p.objet.nom ? `<div class="trouve-jeu">✨ Tu as trouvé : <b>${esc(histNomObjet(objets, p.objet.nom))}</b> ! Il est dans ton sac.</div>` : ''}<div class="choix-jeu">${p.choix.filter((c) => c.vers).map((c, i) => { const ok = !c.requis || sac.includes(c.requis); return `<button data-a="${ok ? 'hChoisir' : 'hBloque'}" data-id="${c.vers}" class="${ok ? '' : 'bloque'}" ${ok ? '' : `title="Il te faut ${esc(c.requis)}"`}><span class="num">${ok ? i + 1 : '🔒'}</span><span>${esc(c.texte || '…')}${ok ? '' : `<br><small>Il te faut ${esc(histNomObjet(objets, c.requis))}</small>`}</span></button>`; }).join('') || '<p class="h-alerte">Cette page n’a pas encore de choix qui mène quelque part. Retourne à l’écriture pour la compléter.</p>'}</div>`}
      ${(v.chemin || []).length ? '<button class="lien" data-a="hRetour">↶ Revenir à la page d’avant</button>' : ''}
    </div></div>`;
}

// Livret : pages mélangées et numérotées, « si tu choisis… va à la page 12 ».
function livretHistoire(h) {
  const autres = h.pages.filter((p) => p.id !== h.debut); const r = []; for (const p of autres) r.splice(Math.floor(Math.random() * (r.length + 1)), 0, p);
  const ordre = [pageDe(h, h.debut)].concat(r); const num = {}; ordre.forEach((p, i) => { num[p.id] = i + 1; });
  const objets = histObjets(h); const noms = Object.keys(objets);
  const pages = ordre.map((p) => `<section class="pg"><div class="n">${num[p.id]}</div>${p.image ? `<img class="ill" src="${esc(histUrl(p.image))}">` : ''}${String(p.texte || '').split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join('')}
    ${p.objet && p.objet.nom && !p.fin ? `<div class="obj">🎒 Tu trouves ${esc(histNomObjet(objets, p.objet.nom))} ! Coche-le dans « Mon sac », à la page 1.</div>` : ''}
    ${num[p.id] === 1 && noms.length ? `<div class="sac"><b>🎒 Mon sac</b>${noms.map((n) => `<span>☐ ${esc(histNomObjet(objets, n))}</span>`).join('')}</div>` : ''}
    ${p.fin ? `<div class="fin">${FINS[p.fin].e} ${esc(FINS[p.fin].nom)}</div>` : `<ul>${p.choix.filter((c) => c.vers).map((c) => `<li>${c.requis ? `<i>Si tu as ${esc(histNomObjet(objets, c.requis))}</i> et si` : 'Si'} tu choisis « ${esc(c.texte || '…')} », <b>va à la page ${num[c.vers]}</b></li>`).join('')}</ul>`}</section>`).join('');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>
    @page{size:A5;margin:0} body{margin:0;font-family:Georgia,'Times New Roman',serif;color:#222}
    .couv{height:210mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:#2A1B5C;color:#fff;page-break-after:always}
    .couv h1{font-size:30pt;margin:0 12mm} .couv p{font-size:13pt;opacity:.85}
    .regle{padding:14mm;font-size:12pt;page-break-after:always} .pg{min-height:180mm;padding:14mm 14mm 10mm;page-break-after:always;font-size:12.5pt;line-height:1.5}
    .n{font-size:26pt;font-weight:bold;color:#7C5CFA;border-bottom:2px solid #7C5CFA;margin-bottom:6mm;width:20mm}
    .ill{display:block;max-width:100%;max-height:70mm;margin:0 auto 5mm;border-radius:3mm}.obj{margin-top:5mm;padding:3mm 4mm;background:#FFF4D6;border-radius:3mm}.sac{margin-top:6mm;padding:3mm 4mm;border:2px dashed #7C5CFA;border-radius:3mm;display:flex;flex-wrap:wrap;gap:3mm 6mm}.sac b{width:100%}
    ul{list-style:none;padding:0;margin-top:8mm} li{margin:3mm 0;padding:3mm 4mm;border:1.5px solid #ccc;border-radius:4mm} .fin{margin-top:10mm;font-size:16pt;font-weight:bold;text-align:center}
  </style></head><body><div class="couv"><h1>${esc(h.titre || 'Mon histoire')}</h1><p>Une histoire dont tu es le héros ou l’héroïne<br>de ${esc((S.profil && S.profil.prenom) || '')}</p></div>
  <div class="regle"><h2>Comment lire ce livre</h2><p>Ne lis pas les pages dans l’ordre ! Commence à la page 1. À la fin de chaque page, choisis ce que tu fais et va à la page indiquée.</p><p>Tu peux prendre un crayon pour noter les pages par où tu es passé.</p><p>Il y a ${pluriel(h.pages.filter((p) => p.fin).length, 'fin')} dans ce livre.</p>${noms.length ? '<p>🎒 En chemin, tu vas trouver des objets : coche-les dans « Mon sac », à la page 1. Certains choix ne sont possibles que si tu as le bon objet !</p>' : ''}</div>${pages}</body></html>`;
}

Object.assign(A, {
  hCreer: async () => {
    const titre = String(S.vue.titre || '').trim() || 'Mon histoire';
    const p = pageNeuve('Le début'); const fichier = 'h-' + Date.now().toString(36) + '.json';
    const h = { titre, debut: p.id, pages: [p], cree: new Date().toISOString(), modifie: new Date().toISOString() };
    await F.ecrireDoc('histoires', fichier, h); S.docs.histoires = await F.listerDocs('histoires');
    S.vue = { ref: 'histoires', fichier, page: p.id }; histNouvelleMemoire(); render();
  },
  hOuvrir: (d) => { S.vue = { ref: 'histoires', fichier: d.f }; histNouvelleMemoire(); render(); },
  hAnnuler: () => { const h = histoire(); if (!h || !HIST.passe.length) return; HIST.futur.push(histPhoto(h)); histRemettre(HIST.passe.pop()); sauverHistoire(); render(); },
  hRetablir: () => { const h = histoire(); if (!h || !HIST.futur.length) return; HIST.passe.push(histPhoto(h)); histRemettre(HIST.futur.pop()); sauverHistoire(); render(); },
  hBloqueAide: () => { HIST.aide = !HIST.aide; render(); },
  hNouvellePage: () => {
    const h = histoire(); const n = pageNeuve('Page ' + (h.pages.length + 1)); h.pages.push(n); S.vue.page = n.id; HIST.pageASupprimer = null;
    sauverHistoire(); toast('Nouvelle page ajoutée. Pour qu’on y arrive, relie-la depuis un choix d’une autre page.', 6000); render();
  },
  hJouerDirect: (d) => { S.vue = { ref: 'histoires', fichier: d.f, jouer: true, chemin: [], finsTrouvees: [] }; histNouvelleMemoire(); S.vue.sac = histSacDepart(); render(); },
  hSupprimer: async (d) => {
    if (HIST.aSupprimer !== d.f) { HIST.aSupprimer = d.f; render(); setTimeout(() => { if (HIST.aSupprimer === d.f) { HIST.aSupprimer = null; render(); } }, 4000); return; }
    HIST.aSupprimer = null; await F.effacerDoc('histoires', d.f); S.docs.histoires = await F.listerDocs('histoires'); render();
  },
  hPage: (d) => { S.vue.page = d.id; HIST.pageASupprimer = null; render(); const t = document.querySelector('[data-in="hTexte"]'); if (t) t.focus(); },
  hIdee: () => { const h = histoire(); h.idee = DEBUTS_HISTOIRE[Math.floor(Math.random() * DEBUTS_HISTOIRE.length)]; const p = pageDe(h, S.vue.page); p.texte = h.idee + '\n'; sauverHistoire(); render(); },
  hFin: (d) => { const p = pageDe(histoire(), S.vue.page); p.fin = d.f; sauverHistoire(); render(); },
  hAjouterChoix: () => { const p = pageDe(histoire(), S.vue.page); if (p.choix.length < 4) p.choix.push({ texte: '', vers: '' }); sauverHistoire(); render(); const l = document.querySelectorAll('[data-in="hChoixTexte"]'); if (l.length) l[l.length - 1].focus(); },
  hEnleverChoix: (d) => { const p = pageDe(histoire(), S.vue.page); p.choix.splice(Number(d.i), 1); sauverHistoire(); render(); },
  hCreerSuite: (d) => {
    const h = histoire(); const p = pageDe(h, S.vue.page); const c = p.choix[Number(d.i)];
    const n = pageNeuve(String(c.texte || '').trim().slice(0, 40) || 'Nouvelle page'); h.pages.push(n); c.vers = n.id;
    sauverHistoire(); toast('Nouvelle page créée. Pour l’écrire : « Aller écrire cette page », ou touche-la sur le plan.'); render();
  },
  hEffacerPage: () => {
    const h = histoire(); const id = S.vue.page; if (id === h.debut) return;
    if (HIST.pageASupprimer !== id) { HIST.pageASupprimer = id; render(); return; }
    h.pages = h.pages.filter((p) => p.id !== id); h.pages.forEach((p) => p.choix.forEach((c) => { if (c.vers === id) c.vers = ''; }));
    HIST.pageASupprimer = null; S.vue.page = h.debut; sauverHistoire(); render();
  },
  hJouer: async () => { await sauverHistoireMaintenant(); Object.assign(S.vue, { jouer: true, lecture: null, chemin: [], sac: histSacDepart(), finsTrouvees: S.vue.finsTrouvees || [] }); render(); },
  hEcrire: () => { S.vue.jouer = false; render(); },
  hChoisir: (d) => {
    const v = S.vue; v.chemin = (v.chemin || []).concat([{ page: v.lecture || histoire().debut, sac: (v.sac || []).slice() }]); v.lecture = d.id;
    const pg = pageDe(histoire(), d.id); if (pg && pg.objet && pg.objet.nom && !(v.sac || []).includes(pg.objet.nom)) v.sac = (v.sac || []).concat([pg.objet.nom]);
    const p = pageDe(histoire(), d.id); if (p && p.fin && !(v.finsTrouvees || []).includes(p.id)) { v.finsTrouvees = (v.finsTrouvees || []).concat([p.id]); }
    render(); window.scrollTo(0, 0);
    if (p && p.fin === 'bonne') { const z = document.querySelector('.fin-jeu'); if (z) z.insertAdjacentHTML('afterbegin', pluieDeFlocons(24)); }
  },
  hRetour: () => { const v = S.vue; const e = (v.chemin || []).pop(); if (e && typeof e === 'object') { v.lecture = e.page; v.sac = e.sac; } else v.lecture = e || null; render(); },
  hRecommencer: () => { Object.assign(S.vue, { lecture: null, chemin: [], sac: histSacDepart() }); render(); },
  hBloque: () => toast('Il te manque un objet. Cherche-le dans une autre partie de l’histoire !'),
  hObjet: () => { const p = pageDe(histoire(), S.vue.page); p.objet = { e: '🔑', nom: '' }; sauverHistoire(); render(); const t = document.querySelector('[data-in="hObjetNom"]'); if (t) t.focus(); },
  hSansObjet: () => { const p = pageDe(histoire(), S.vue.page); delete p.objet; sauverHistoire(); render(); },
  hObjetEmoji: (d) => { const p = pageDe(histoire(), S.vue.page); p.objet.e = d.e; sauverHistoire(); render(); },
  hImages: async () => {
    if (HIST.picker) { HIST.picker = null; render(); return; }
    const [cr, ph, de] = await Promise.all([F.creations(), F.photos(), F.animDecors()]);
    HIST.picker = (cr || []).filter((f) => f.type === 'image').concat(ph || [], (de || []).filter((f) => f.origine === 'flocon')); render();
  },
  hChoisirImage: (d) => { pageDe(histoire(), S.vue.page).image = d.c; HIST.picker = null; sauverHistoire(); render(); },
  hSansImage: () => { delete pageDe(histoire(), S.vue.page).image; sauverHistoire(); render(); },
  hCam: () => { HIST.cam = {}; render(); },
  hCamFermer: () => { histCouperCam(); render(); },
  hClic: async () => {
    const v = document.getElementById('h-video'); if (!v || v.readyState < 2) return;
    for (let i = 3; i > 0; i--) { const el = document.getElementById('h-compte'); if (el) { el.textContent = i; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat'); } await new Promise((ok) => setTimeout(ok, 800)); }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    const r = await F.creationPhoto('Histoire ' + (histoire().titre || ''), new Uint8Array(await blob.arrayBuffer()), 'jpg');
    histCouperCam(); if (r && r.ok) { pageDe(histoire(), S.vue.page).image = r.chemin; sauverHistoire(); } render();
  },
  hImprimer: async () => {
    const h = histoire(); const probs = problemes(h);
    if (probs.length) { toast('Il reste ' + probs.length + ' chose' + (probs.length > 1 ? 's' : '') + ' à compléter (regarde sous le plan). Je fais quand même le livret.', 6000); }
    await sauverHistoireMaintenant();
    const r = await F.fairePdf(h.titre || 'Mon histoire', livretHistoire(h), { format: 'A5', imprimer: true });
    toast(r && r.ok ? 'Ton livret est prêt : il part à l’imprimante, et il est aussi dans Mes créations. Plie les feuilles, agrafe-les, et fais-le lire à quelqu’un.' : 'Je n’ai pas pu fabriquer le livret.', 7000);
  }
});
Object.assign(SAISIES, {
  hNouveau: (v) => { S.vue.titre = v; },
  hTitrePage: (v) => { pageDe(histoire(), S.vue.page).titre = v; sauverHistoire(true); },
  hTexte: (v) => { pageDe(histoire(), S.vue.page).texte = v; sauverHistoire(true); },
  hChoixTexte: (v, el) => { pageDe(histoire(), S.vue.page).choix[Number(el.dataset.i)].texte = v; sauverHistoire(true); },
  hChoixRequis: (v, el) => { pageDe(histoire(), S.vue.page).choix[Number(el.dataset.i)].requis = v; sauverHistoire(); render(); },
  hObjetNom: (v) => {
    const h = histoire(); const o = pageDe(h, S.vue.page).objet; const avant = o.nom; o.nom = v.trim();
    // Si on renomme l'objet, les choix qui le demandaient suivent.
    if (avant && avant !== o.nom && !h.pages.some((p) => p.objet && p.objet !== o && p.objet.nom === avant)) h.pages.forEach((p) => p.choix.forEach((c) => { if (c.requis === avant) c.requis = o.nom; }));
    sauverHistoire(true);
  },
  hChoixVers: (v, el) => { pageDe(histoire(), S.vue.page).choix[Number(el.dataset.i)].vers = v; sauverHistoire(); render(); }
});
// Retour : du jeu vers l'écriture, de l'écriture vers la liste.
const fermerVueAvantHistoires = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'histoires' && S.vue.fichier) {
    histCouperCam(); HIST.picker = null;
    if (S.vue.jouer) { S.vue.jouer = false; render(); return; }
    await sauverHistoireMaintenant(); S.vue = { ref: 'histoires' }; S.docs.histoires = await F.listerDocs('histoires'); render(); return;
  }
  fermerVueAvantHistoires(d);
};

// La première page peut déjà donner un objet.
function histSacDepart() { const h = histoire(); const p = h && pageDe(h, h.debut); return p && p.objet && p.objet.nom ? [p.objet.nom] : []; }
async function histCam() {
  if (!HIST.cam || HIST.cam.flux || HIST.cam.demarre) return; HIST.cam.demarre = true;
  try { HIST.cam.flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 } } }); } catch (e) { toast('Je ne trouve pas de caméra.'); HIST.cam = null; render(); return; }
  const v = document.getElementById('h-video'); if (v) { v.srcObject = HIST.cam.flux; v.play().catch(() => {}); }
}
function histCouperCam() { if (HIST.cam && HIST.cam.flux) HIST.cam.flux.getTracks().forEach((t) => t.stop()); HIST.cam = null; }
// Pas d'accès à apresRendu : on surveille le DOM pour brancher/couper la caméra.
new MutationObserver(() => {
  const v = document.getElementById('h-video');
  if (v && HIST.cam) { if (HIST.cam.flux && v.srcObject !== HIST.cam.flux) { v.srcObject = HIST.cam.flux; v.play().catch(() => {}); } else if (!HIST.cam.flux) histCam(); }
  else if (!v && HIST.cam && HIST.cam.flux) histCouperCam();
}).observe(document.documentElement, { childList: true, subtree: true });
(() => { const st = document.createElement('style'); st.textContent = `
.h-bloc{display:flex;flex-direction:column;gap:var(--e-2);background:var(--accent-pale);border-radius:var(--r-m);padding:var(--e-3) var(--e-4)}
.h-image{max-height:160px;max-width:100%;align-self:flex-start;border-radius:var(--r-s);box-shadow:var(--ombre-s)}
.h-image-jeu{max-height:300px;max-width:100%;align-self:center;border-radius:14px;box-shadow:0 10px 24px rgba(60,40,10,.2)}
.h-condition{max-width:220px;font-size:var(--t-s)}
.choix-edit{display:flex;flex-wrap:wrap}.choix-edit>input{flex:1 1 220px}.choix-edit>select{flex:0 1 190px}
.sac-jeu{display:flex;gap:var(--e-2);align-items:center;flex-wrap:wrap;font-weight:700}
.trouve-jeu{background:var(--jaune-pale);border-radius:var(--r-m);padding:var(--e-3) var(--e-4);font-weight:600}
.choix-jeu button.bloque{opacity:.55;cursor:not-allowed;box-shadow:none;background:var(--surface-2)}
.choix-jeu button.bloque:hover{transform:none}
`; document.head.appendChild(st); })();
