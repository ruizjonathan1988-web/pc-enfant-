'use strict';
/* global S, A, SAISIES, F, D, render, toast, esc, ic, dire, barreOutil, outilOuvert, boutonOutil, sauverPlusTard, ouvrirSite, ouvrirVue, prenom */
// MES EXPOSÉS : préparer un exposé de classe en six étapes, de la question au jour de l'oral.
// Flocon guide et met en page ; l'élève cherche, écrit avec ses mots et présente. Le but : une affiche ou des
// fiches imprimées, et des fiches pour l'oral à tenir en main. Tout reste dans Documents, « Mes exposés ».
// Les données gardent la forme d'avant (etapes[0..5].notes / .fait) : les anciens exposés s'ouvrent tels quels,
// et le document Word (lib/docx.js) continue de lire questions, sources, notes et plan.

const EX = { etat: 'enregistre', bloque: false, choix: null, cam: null };

// Les six étapes, avec des consignes courtes et numérotées (niveau CM1).
const EX_ETAPES = [
  { nom: 'Mon sujet', titre: 'Choisir mon sujet et mes questions',
    faire: ['Écris ton sujet en quelques mots.', 'Note pour quand c’est.', 'Écris 3 questions auxquelles ton exposé va répondre, une par ligne.'],
    astuce: 'Un sujet trop grand déborde. Pas « Les animaux », mais « Comment vivent les loups ? ».',
    zone: 'Mes 3 questions', exemple: 'Comment vivent les loups ?\nQue mangent-ils ?\nPourquoi en a-t-on peur ?',
    bloque: ['Pense à ce que tu aimerais savoir, toi, sur ce sujet.', 'Commence tes questions par : Comment… ? Pourquoi… ? Où… ? Que… ?', 'Sujet trop grand ? Garde-en un seul morceau.', 'Demande à quelqu’un de ta famille ce qui l’intéresserait.'] },
  { nom: 'Chercher', titre: 'Chercher des informations',
    faire: ['Cherche ton sujet sur Vikidia.', 'Lis une deuxième source : Wikimini, 1jour1actu ou un livre.', 'Note ici le nom de chaque site ou livre lu.'],
    astuce: 'Si deux sources disent la même chose, l’info est solide. Si elles ne sont pas d’accord, demande à un adulte.',
    zone: 'Mes sources', exemple: 'Vikidia : page « Loup »\nLivre : « Le loup », bibliothèque de l’école',
    bloque: ['Tape un seul mot dans la recherche, par exemple « loup ».', 'Pas de résultat ? Essaie un mot plus simple, ou au singulier.', 'Regarde aussi les livres de la maison ou de la bibliothèque.', 'Note le nom du site tout de suite : après, on l’oublie.'] },
  { nom: 'Mes notes', titre: 'Prendre des notes avec mes mots',
    faire: ['Lis un morceau, puis ferme la page.', 'Écris ce que tu as compris, avec tes mots.', 'Une idée par ligne. Commence la ligne par le numéro de la question : 1, 2 ou 3.'],
    astuce: 'Si tu n’arrives pas à l’écrire avec tes mots, c’est que ce n’est pas encore compris : relis.',
    zone: 'Mes notes', exemple: '1 - vivent en meute, 6 à 10 loups\n2 - mangent des cerfs, des sangliers\n3 - les contes font peur, mais ils évitent l’homme',
    bloque: ['Lis un paragraphe, cache-le, dis à voix haute ce que tu as retenu, puis écris-le.', 'Pas besoin de belles phrases : quelques mots suffisent.', 'Un mot difficile ? Cherche-le dans le dictionnaire ou demande.', 'Range chaque idée sous la question à laquelle elle répond.'] },
  { nom: 'Mon plan', titre: 'Faire mon plan',
    faire: ['Introduction : dis de quoi tu vas parler.', 'Parties : une partie par question (2 ou 3), avec un titre et tes idées.', 'Conclusion : ce que tu as préféré apprendre.'],
    astuce: 'Pour bien commencer : une devinette, un bruit ou une image surprenante.',
    bloque: ['Chaque partie répond à une de tes questions : reprends-les comme titres.', 'Relis tes notes et recopie les idées sous la bonne partie.', 'L’introduction peut être une seule phrase.', 'La conclusion peut être une question qui te reste.'] },
  { nom: 'Images et page', titre: 'Ajouter des images et imprimer',
    faire: ['Ajoute tes dessins ou des photos (une par partie suffit).', 'Écris une légende sous chaque image.', 'Choisis : une affiche, ou des fiches (une page par partie).', 'Imprime, regarde, corrige si besoin.'],
    astuce: 'Peu de mots sur la page, de grandes images. Le reste, tu le diras à l’oral.',
    bloque: ['Pas d’image ? Fais un dessin sur papier, puis prends-le en photo avec « Photographier un dessin ».', 'Une image par partie suffit.', 'Imprime une fois pour voir, puis corrige ce qui ne va pas.', 'Tu peux aussi coller des images découpées sur la feuille imprimée.'] },
  { nom: 'L’oral', titre: 'Préparer l’oral',
    faire: ['Pour chaque partie, écris 2 ou 3 mots-clés (pas des phrases).', 'Imprime tes fiches pour l’oral et découpe-les.', 'Entraîne-toi avec le minuteur, puis enregistre-toi.', 'Présente ton exposé à la maison, devant quelqu’un.'],
    astuce: '5 minutes, c’est plus court qu’on ne croit : chronomètre-toi.',
    bloque: ['Sur tes fiches, des mots-clés seulement : tu les regardes, puis tu parles.', 'Entraîne-toi debout, en regardant quelqu’un.', 'Parle lentement. Avoir le trac, c’est normal.', 'Trop long ? Enlève une idée par partie.'] }
];
const EX_BLOQUE_LISTE = ['Prends le sujet donné en classe, ou un sujet que tu aimes.', 'Regarde autour de toi : un animal, un pays, un métier, une invention…', 'Un sujet précis vaut mieux qu’un grand sujet.'];

// ---------- Données ----------
function exDoc() { return (S.docs.exposes || []).find((e) => e.fichier === (S.vue && S.vue.fichier)); }
function exPrepare(x) {
  x.etapes = Array.isArray(x.etapes) ? x.etapes : [];
  for (let k = 0; k < 6; k++) x.etapes[k] = x.etapes[k] || {};
  const q = exQuestions(x);
  if (!x.plan) {
    x.plan = { intro: '', parties: Array.from({ length: Math.max(2, Math.min(3, q.length)) }, () => ({ titre: '', texte: '' })), conclusion: '' };
    // Exposé d'avant (1.7.1) : son plan était un texte libre dans l'étape 4. On le reprend dans la 1re partie pour ne rien perdre.
    const ancien = String(x.etapes[3].notes || '').trim();
    if (ancien) x.plan.parties[0].texte = ancien;
  }
  if (!Array.isArray(x.plan.parties) || !x.plan.parties.length) x.plan.parties = [{ titre: '', texte: '' }, { titre: '', texte: '' }];
  x.images = Array.isArray(x.images) ? x.images : [];
  x.forme = x.forme === 'fiches' ? 'fiches' : 'affiche';
  x.oral = x.oral || {};
  return x;
}
const exLignes = (t) => String(t || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const exQuestions = (x) => exLignes(((x.etapes || [])[0] || {}).notes).slice(0, 3);
const exUrl = (p) => 'file:///' + String(p).replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
// Le plan en texte : c'est ce que lit le document Word (étape 4 = « Mon plan »).
function exPlanTexte(x) {
  const p = x.plan; const l = [];
  if (p.intro.trim()) l.push('Introduction : ' + p.intro.trim());
  p.parties.forEach((z, k) => { if (z.titre.trim() || z.texte.trim()) { l.push('Partie ' + (k + 1) + ' : ' + (z.titre.trim() || '…')); exLignes(z.texte).forEach((t) => l.push('  ' + t)); } });
  if (p.conclusion.trim()) l.push('Conclusion : ' + p.conclusion.trim());
  return l.join('\n');
}
function exDate(q) {
  if (!q) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(q)) return 'Pour : ' + q;
  const d = new Date(q + 'T12:00'); const auj = new Date(); auj.setHours(12, 0, 0, 0);
  const n = Math.round((d - auj) / 86400000);
  const quand = n === 0 ? ' (aujourd’hui)' : n === 1 ? ' (demain)' : n > 1 ? ` (dans ${n} jours)` : '';
  return 'Pour le ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + quand;
}

// ---------- Enregistrement (et son état dans la barre commune) ----------
const EX_ETATS = { enregistre: '✓ Enregistré', modifie: '● Pas encore enregistré', enregistrement: 'Enregistrement…' };
function exMajEtat(e) { EX.etat = e; const el = document.querySelector('.exposes .barre-outil-etat'); if (el) { el.className = 'barre-outil-etat ' + e; el.textContent = EX_ETATS[e]; } }
async function exEcrire(x) { exMajEtat('enregistrement'); const { fichier, ...c } = x; await F.ecrireDoc('exposes', fichier, c); exMajEtat('enregistre'); }
function exSauver() { const x = exDoc(); if (!x) return; x.etapes[3].notes = exPlanTexte(x); exMajEtat('modifie'); sauverPlusTard(() => exEcrire(x), 'exposes:' + x.fichier); }
async function exSauverMaintenant() { const x = exDoc(); if (!x) return; x.etapes[3].notes = exPlanTexte(x); sauverPlusTard(() => null, 'exposes:' + x.fichier); await exEcrire(x); }

// ---------- Vues ----------
function exPistes(l) { return EX.bloque ? `<div class="astuce ex-pistes"><b>Des pistes</b><ul>${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''; }

function vueExposes() {
  const v = S.vue; const liste = S.docs.exposes || [];
  if (v.fichier) {
    const x = liste.find((e) => e.fichier === v.fichier); if (!x) return entete('Exposé');
    exPrepare(x);
    const i = Math.max(0, Math.min(5, v.etape || 0)); const et = EX_ETAPES[i]; const st = x.etapes[i];
    const fait = x.etapes.filter((e) => e && e.fait).length;
    const barre = barreOutil({ lisme: true, titre: 'Mon exposé : ' + x.sujet, imprimer: 'exImprimer', etat: EX.etat, bloque: 'exBloque',
      extra: `<span class="etiquette">${fait} étape${fait > 1 ? 's' : ''} sur 6</span>` });
    const onglets = `<div class="etapes-expose">${EX_ETAPES.map((e, k) => `<button class="${k === i ? 'on' : (x.etapes[k].fait ? 'fait' : '')}" data-a="etapeExpose" data-i="${k}">${x.etapes[k].fait ? '✓ ' : ''}${k + 1}<b>${esc(e.nom)}</b></button>`).join('')}</div>`;
    const consigne = `<h3>Étape ${i + 1} · ${esc(et.titre)}</h3><ol class="ex-faire">${et.faire.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>${exPistes(et.bloque)}<div class="astuce"><b>Astuce</b><span>${esc(et.astuce)}</span></div>`;
    const zone = () => `<label class="ex-label">${esc(et.zone)}</label><textarea class="champ" data-in="noteExpose" rows="7" placeholder="${esc(et.exemple)}">${esc(st.notes || '')}</textarea>`;
    const corps = [exEtapeSujet, exEtapeChercher, exEtapeNotes, exEtapePlan, exEtapeImages, exEtapeOral][i](x, zone);
    const bas = `<div class="rang ex-bas">${i > 0 ? `<button class="btn doux petit" data-a="etapeExpose" data-i="${i - 1}">‹ Étape ${i}</button>` : ''}${outilOuvert('logiciel', 'writer') ? '<button class="btn petit" style="background:var(--bleu)" data-a="documentWord" title="Tout ton exposé dans un document Word, à retoucher dans Writer">Mon document Word</button>' : '<button class="btn doux petit outil-niveau" data-k="documentWord" disabled aria-disabled="true" title="Au niveau 3 de ton permis. En attendant, imprime ton affiche ou tes fiches à l’étape 5.">Mon document Word <span class="niv">Niveau 3</span></button>'}<span style="flex:1"></span><button class="btn petit" style="background:${st.fait ? 'var(--vert)' : 'var(--encre)'}" data-a="etapeFaite">${st.fait ? '✓ Étape faite' : 'J’ai fini cette étape'}</button>${i < 5 ? `<button class="btn doux petit" data-a="etapeExpose" data-i="${i + 1}">Étape ${i + 2} ›</button>` : ''}</div>`;
    return `<div class="section exposes">${barre}<p class="muet" style="margin:0">${esc(exDate(x.pourQuand))}</p>${onglets}
      <div class="panneau">${consigne}${corps}${bas}</div>${exVoileCam()}</div>`;
  }
  return `<div class="section exposes">${barreOutil({ titre: 'Mes exposés', bloque: 'exBloque' })}${exPistes(EX_BLOQUE_LISTE)}
    <div class="panneau"><h3>Un nouvel exposé</h3><div class="rang"><input class="champ" style="flex:2" data-in="nouveauSujet" placeholder="Le sujet, par exemple : les loups" value="${esc(v.sujet || '')}"><label class="ex-quand">Pour quand ?<input class="champ" type="date" data-in="nouveauQuand" value="${esc(v.quand || '')}"></label><button class="btn" data-a="creerExpose">Commencer</button></div></div>
    <div class="liste">${liste.length ? liste.map((e) => `<button class="ligne" data-a="ouvrirExpose" data-f="${esc(e.fichier)}">${ic(D.catalogue.ICONES.diapo, '#1F5FA8', 22)}<span class="grow"><b>${esc(e.sujet)}</b> <span class="muet">${e.pourQuand ? '· ' + esc(exDate(e.pourQuand)) : ''}</span></span><span class="etiquette">${(e.etapes || []).filter((z) => z && z.fait).length} / 6</span></button>`).join('') : '<p class="muet">Pas encore d’exposé. Écris un sujet au-dessus pour commencer.</p>'}</div></div>`;
}

function exEtapeSujet(x, zone) {
  return `<div class="rang"><label class="ex-label grow">Mon sujet<input class="champ" data-in="exSujet" value="${esc(x.sujet)}"></label><label class="ex-label">Pour quand ?<input class="champ" type="date" data-in="exQuand" value="${esc(/^\d{4}-\d{2}-\d{2}$/.test(x.pourQuand || '') ? x.pourQuand : '')}"></label></div>${zone()}`;
}
function exEtapeChercher(x, zone) {
  return `<div class="rang"><button class="btn petit" data-a="exVikidia">Chercher « ${esc(x.sujet)} » sur Vikidia</button><button class="btn doux petit" data-a="outilExpose" data-type="site" data-ref="wikimini">Wikimini</button><button class="btn doux petit" data-a="outilExpose" data-type="site" data-ref="unjour">1jour1actu</button></div>${zone()}`;
}
function exEtapeNotes(x, zone) {
  const q = exQuestions(x);
  return `${q.length ? `<div class="ex-rappel"><b>Mes questions</b>${q.map((t, k) => `<span>${k + 1}. ${esc(t)}</span>`).join('')}</div>` : '<p class="muet">Tes questions de l’étape 1 apparaîtront ici.</p>'}${zone()}`;
}
function exEtapePlan(x) {
  const p = x.plan; const q = exQuestions(x);
  const vide = p.parties.every((z) => !z.titre.trim());
  return `${q.length && vide ? `<button class="btn doux petit" data-a="exQuestionsTitres">Prendre mes questions comme titres des parties</button>` : ''}
    <div class="ex-plan">
      <label class="ex-label">Introduction<textarea class="champ" rows="2" data-in="exIntro" placeholder="Aujourd’hui, je vais vous parler des loups…">${esc(p.intro)}</textarea></label>
      ${p.parties.map((z, k) => `<div class="ex-partie"><label class="ex-label">Partie ${k + 1} : son titre<input class="champ" data-in="exPartieTitre" data-k="${k}" value="${esc(z.titre)}" placeholder="${esc(q[k] || 'Le titre de la partie')}"></label>
        <textarea class="champ" rows="3" data-in="exPartieTexte" data-k="${k}" placeholder="Mes idées pour cette partie, une par ligne">${esc(z.texte)}</textarea></div>`).join('')}
      <div class="rang">${p.parties.length < 3 ? '<button class="btn doux petit" data-a="exPartiePlus">+ Une 3e partie</button>' : '<button class="btn doux petit" data-a="exPartieMoins">Enlever la 3e partie</button>'}</div>
      <label class="ex-label">Conclusion<textarea class="champ" rows="2" data-in="exConclusion" placeholder="Ce que j’ai préféré apprendre…">${esc(p.conclusion)}</textarea></label>
    </div>`;
}
function exEtapeImages(x) {
  const parties = x.plan.parties;
  const images = x.images.map((m, k) => `<div class="ex-image"><img src="${esc(exUrl(m.chemin))}" alt=""><input class="champ" data-in="exLegende" data-k="${k}" value="${esc(m.legende || '')}" placeholder="Sa légende"><span class="muet">${x.forme === 'fiches' ? (k < parties.length ? 'Avec la partie ' + (k + 1) : 'Sur la dernière page') : 'Sur l’affiche'}</span><button class="btn doux petit" data-a="exImageEnlever" data-k="${k}">Enlever</button></div>`).join('');
  const choix = EX.choix ? `<div class="ex-choix">${EX.choix.length ? EX.choix.map((f) => `<button data-a="exImageChoisir" data-c="${esc(f.chemin)}" title="${esc(f.nom)}"><img src="${esc(f.url || exUrl(f.chemin))}" alt=""></button>`).join('') : '<p class="muet">Aucune image dans Mes créations ni dans Mes photos. Photographie un dessin, ou demande à un adulte d’ajouter des photos.</p>'}</div>` : '';
  return `<label class="ex-label">Mes images</label>
    <div class="rang"><button class="btn petit" data-a="exImages">${EX.choix ? 'Fermer le choix' : 'Choisir une image'}</button><button class="btn doux petit" data-a="exCam">📷 Photographier un dessin</button></div>${choix}
    <div class="ex-images">${images || '<p class="muet">Pas encore d’image.</p>'}</div>
    <label class="ex-label">Ma mise en page</label>
    <div class="rang"><button class="puce ${x.forme === 'affiche' ? 'on' : ''}" data-a="exForme" data-f="affiche">Une affiche (1 grande page)</button><button class="puce ${x.forme === 'fiches' ? 'on' : ''}" data-a="exForme" data-f="fiches">Des fiches (1 page par partie)</button></div>
    <div class="rang"><button class="btn imprimer" data-a="exImprimer">🖨 Imprimer ${x.forme === 'fiches' ? 'mes fiches' : 'mon affiche'}</button><span class="muet">Le PDF est aussi rangé dans Mes créations.</span></div>
    <details class="ex-plus"><summary>Aller plus loin avec un logiciel</summary><div class="rang">
      ${boutonOutil('logiciel', 'impress', 'Diaporama')}${boutonOutil('logiciel', 'krita', 'Peinture')}${boutonOutil('logiciel', 'writer', 'Affiche ou texte')}
      <button class="btn doux petit" data-a="dossierExposes">Mon dossier d’exposés</button></div></details>`;
}
function exEtapeOral(x) {
  const s = exSections(x);
  return `<div class="ex-plan">${s.map((z) => `<label class="ex-label">${esc(z.nom)}${z.titre ? ' : ' + esc(z.titre) : ''}<input class="champ" data-in="exMots" data-k="${z.k}" value="${esc(x.oral[z.k] || '')}" placeholder="2 ou 3 mots-clés"></label>`).join('')}</div>
    <div class="rang"><button class="btn imprimer" data-a="exImprimerOral">🖨 Imprimer mes fiches pour l’oral</button><button class="btn doux petit" data-a="outilExpose" data-type="interne" data-ref="minuteur">Minuteur</button><button class="btn doux petit" data-a="outilExpose" data-type="logiciel" data-ref="audacity">M’enregistrer</button></div>`;
}
// Introduction, parties, conclusion : ce qui fait une fiche pour l'oral.
function exSections(x) {
  return [{ k: 'i', nom: 'Introduction', titre: '' }].concat(x.plan.parties.map((z, k) => ({ k: String(k), nom: 'Partie ' + (k + 1), titre: z.titre.trim() })), [{ k: 'c', nom: 'Conclusion', titre: '' }]);
}
function exVoileCam() {
  return EX.cam ? `<div class="voile-bd"><div class="panneau cam-bd"><h3>📷 Photographie ton dessin</h3><p class="muet" style="margin:0">Pose ton dessin bien à plat, éclairé, et remplis l’écran avec lui.</p><div class="ecran-photo"><video id="ex-video" autoplay muted playsinline></video><div class="compte" id="ex-compte"></div></div><div class="rang"><button class="btn grand" data-a="exClic">Clic !</button><button class="btn doux" data-a="exCamFermer">Annuler</button></div></div></div>` : '';
}

// ---------- Impression ----------
const EX_PAGE_CSS = `@page{margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#1E2A4A}
.pg{width:210mm;height:297mm;padding:14mm;display:flex;flex-direction:column;gap:5mm;overflow:hidden;page-break-after:always}
h1{font-size:30pt;margin:0;text-align:center;color:#1F5FA8}h2{font-size:17pt;margin:0 0 2mm;color:#AD4A30}.par{text-align:center;font-size:11pt;color:#56607A;margin:0}
p{margin:0 0 1.5mm;font-size:12.5pt;line-height:1.35}.bloc{border:1.2mm solid #E8DCC4;border-radius:5mm;padding:4mm 5mm}
.grille{display:grid;grid-template-columns:1fr 1fr;gap:5mm;flex:1;min-height:0}.grille.n3 .bloc:first-child{grid-column:1/3}
.imgs{display:flex;gap:5mm;justify-content:center;max-height:70mm}.imgs figure{margin:0;display:flex;flex-direction:column;align-items:center;min-width:0}
figure{align-self:center}figure img{max-height:60mm;max-width:100%;object-fit:contain;border-radius:2mm}figcaption{font-size:10pt;font-style:italic;text-align:center;margin-top:1mm}
.grande img{max-height:120mm}.sources{font-size:9pt;color:#56607A;margin-top:auto}
.cartes{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:88mm;gap:0}.carte{border:0.4mm dashed #888;padding:6mm;display:flex;flex-direction:column;gap:3mm}
.carte .n{font-size:24pt;font-weight:bold;color:#1F5FA8}.carte .mots{font-size:20pt;line-height:1.4}`;
function exParas(t) { return exLignes(t).map((l) => `<p>${esc(l)}</p>`).join(''); }
function exFigure(m, grande) { return m ? `<figure class="${grande ? 'grande' : ''}"><img src="${esc(exUrl(m.chemin))}">${m.legende ? `<figcaption>${esc(m.legende)}</figcaption>` : ''}</figure>` : ''; }
function exSources(x) { const s = exLignes(x.etapes[1].notes); return s.length ? `<div class="sources"><b>Mes sources :</b> ${s.map(esc).join(' · ')}</div>` : ''; }
function exPageHtml(x) {
  const p = x.plan; const par = prenom() ? `<p class="par">Un exposé de ${esc(prenom())}</p>` : '';
  const parties = p.parties.filter((z) => z.titre.trim() || z.texte.trim());
  let corps;
  if (x.forme === 'fiches') {
    const pages = [`<section class="pg"><h1>${esc(x.sujet)}</h1>${par}${p.intro.trim() ? `<div class="bloc"><h2>Introduction</h2>${exParas(p.intro)}</div>` : ''}</section>`];
    parties.forEach((z, k) => pages.push(`<section class="pg"><h2>${k + 1}. ${esc(z.titre || '')}</h2>${exParas(z.texte)}${exFigure(x.images[k], true)}</section>`));
    const reste = x.images.slice(parties.length);
    pages.push(`<section class="pg">${p.conclusion.trim() ? `<div class="bloc"><h2>Conclusion</h2>${exParas(p.conclusion)}</div>` : ''}${reste.length ? `<div class="imgs">${reste.map((m) => exFigure(m)).join('')}</div>` : ''}${exSources(x)}</section>`);
    corps = pages.join('');
  } else {
    corps = `<section class="pg"><h1>${esc(x.sujet)}</h1>${par}${p.intro.trim() ? `<div class="bloc">${exParas(p.intro)}</div>` : ''}
      ${x.images.length ? `<div class="imgs">${x.images.slice(0, 4).map((m) => exFigure(m)).join('')}</div>` : ''}
      <div class="grille n${parties.length}">${parties.map((z, k) => `<div class="bloc"><h2>${k + 1}. ${esc(z.titre || '')}</h2>${exParas(z.texte)}</div>`).join('')}</div>
      ${p.conclusion.trim() ? `<div class="bloc"><h2>Conclusion</h2>${exParas(p.conclusion)}</div>` : ''}${exSources(x)}</section>`;
  }
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>${EX_PAGE_CSS}</style></head><body>${corps}</body></html>`;
}
function exOralHtml(x) {
  const cartes = exSections(x).map((z, k) => `<div class="carte"><span class="n">${k + 1}</span><b>${esc(z.nom)}${z.titre ? ' : ' + esc(z.titre) : ''}</b><div class="mots">${esc(x.oral[z.k] || '')}</div></div>`).join('');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>${EX_PAGE_CSS}</style></head><body><section class="pg" style="padding:10mm"><p class="par">Fiches pour l’oral · ${esc(x.sujet)} · à découper sur les pointillés</p><div class="cartes">${cartes}</div></section></body></html>`;
}

// ---------- Caméra (même principe que Mes histoires) ----------
async function exCamDemarrer() {
  if (!EX.cam || EX.cam.flux || EX.cam.demarre) return; EX.cam.demarre = true;
  try { EX.cam.flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 } } }); } catch (e) { toast('Je ne trouve pas de caméra.'); EX.cam = null; render(); return; }
  const v = document.getElementById('ex-video'); if (v) { v.srcObject = EX.cam.flux; v.play().catch(() => {}); }
}
function exCamCouper() { if (EX.cam && EX.cam.flux) EX.cam.flux.getTracks().forEach((t) => t.stop()); EX.cam = null; }
new MutationObserver(() => {
  const v = document.getElementById('ex-video');
  if (v && EX.cam) { if (EX.cam.flux && v.srcObject !== EX.cam.flux) { v.srcObject = EX.cam.flux; v.play().catch(() => {}); } else if (!EX.cam.flux) exCamDemarrer(); }
  else if (!v && EX.cam && EX.cam.flux) exCamCouper();
}).observe(document.documentElement, { childList: true, subtree: true });

// ---------- Actions ----------
Object.assign(A, {
  creerExpose: async () => {
    const sujet = (S.vue.sujet || '').trim(); if (!sujet) return toast('Écris d’abord ton sujet.');
    const f = (sujet.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'expose') + '-' + Date.now().toString(36) + '.json';
    const doc = { sujet, pourQuand: (S.vue.quand || '').trim(), cree: new Date().toISOString(), etapes: [] };
    await F.ecrireDoc('exposes', f, doc);
    S.docs.exposes = await F.listerDocs('exposes');
    EX.bloque = false; EX.choix = null; EX.etat = 'enregistre';
    S.vue = { ref: 'exposes', fichier: f, etape: 0 }; render();
  },
  ouvrirExpose: (d) => {
    S.vue = { ref: 'exposes', fichier: d.f, etape: 0 }; EX.bloque = false; EX.choix = null; EX.etat = 'enregistre';
    const x = S.docs.exposes.find((e) => e.fichier === d.f);
    if (x && x.etapes) { const k = [0, 1, 2, 3, 4, 5].findIndex((n) => !(x.etapes[n] && x.etapes[n].fait)); S.vue.etape = k < 0 ? 5 : k; }
    render();
  },
  etapeExpose: (d) => { S.vue.etape = Number(d.i); EX.choix = null; render(); },
  etapeFaite: async () => {
    const x = exDoc(); if (!x) return; const i = S.vue.etape || 0;
    x.etapes[i] = Object.assign({}, x.etapes[i], { fait: !(x.etapes[i] && x.etapes[i].fait) });
    await exSauverMaintenant();
    if (x.etapes[i].fait) { dire('Une étape de faite pour ton exposé.'); if (i < 5) S.vue.etape = i + 1; }
    EX.choix = null; render();
  },
  exBloque: () => { EX.bloque = !EX.bloque; render(); },
  exVikidia: () => { const x = exDoc(); ouvrirSite('https://fr.vikidia.org/w/index.php?search=' + encodeURIComponent(x ? x.sujet : ''), 'Vikidia', 'https://fr.vikidia.org/w/index.php?search='); },
  exQuestionsTitres: () => {
    const x = exDoc(); const q = exQuestions(x); if (!q.length) return;
    while (x.plan.parties.length < Math.min(3, q.length)) x.plan.parties.push({ titre: '', texte: '' });
    q.forEach((t, k) => { if (x.plan.parties[k] && !x.plan.parties[k].titre.trim()) x.plan.parties[k].titre = t; });
    exSauver(); render();
  },
  exPartiePlus: () => { const x = exDoc(); if (x.plan.parties.length < 3) x.plan.parties.push({ titre: '', texte: '' }); exSauver(); render(); },
  exPartieMoins: () => {
    const x = exDoc(); const z = x.plan.parties[2];
    if (z && (z.titre.trim() || z.texte.trim()) && !EX.confirmeMoins) { EX.confirmeMoins = true; toast('La 3e partie contient du texte. Clique encore une fois pour l’enlever.', 5000); setTimeout(() => { EX.confirmeMoins = false; }, 5000); return; }
    EX.confirmeMoins = false; x.plan.parties.splice(2); delete x.oral['2']; exSauver(); render();
  },
  exImages: async () => {
    if (EX.choix) { EX.choix = null; render(); return; }
    const [cr, ph] = await Promise.all([F.creations().catch(() => []), F.photos().catch(() => [])]);
    EX.choix = (cr || []).filter((f) => f.type === 'image').concat(ph || []); render();
  },
  exImageChoisir: (d) => { const x = exDoc(); if (!x.images.some((m) => m.chemin === d.c)) x.images.push({ chemin: d.c, legende: '' }); EX.choix = null; exSauver(); render(); },
  exImageEnlever: (d) => { const x = exDoc(); x.images.splice(Number(d.k), 1); exSauver(); render(); },
  exForme: (d) => { const x = exDoc(); x.forme = d.f === 'fiches' ? 'fiches' : 'affiche'; exSauver(); render(); },
  exCam: () => { EX.cam = {}; EX.choix = null; render(); },
  exCamFermer: () => { exCamCouper(); render(); },
  exClic: async () => {
    const v = document.getElementById('ex-video'); if (!v || v.readyState < 2) return;
    for (let i = 3; i > 0; i--) { const el = document.getElementById('ex-compte'); if (el) { el.textContent = i; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat'); } await new Promise((ok) => setTimeout(ok, 800)); }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    const x = exDoc(); const r = await F.creationPhoto('Exposé ' + (x ? x.sujet : ''), new Uint8Array(await blob.arrayBuffer()), 'jpg');
    exCamCouper(); if (r && r.ok && x) { x.images.push({ chemin: r.chemin, legende: '' }); exSauver(); } render();
  },
  exImprimer: async () => {
    const x = exDoc(); if (!x) return; exPrepare(x);
    if (!x.plan.parties.some((z) => z.titre.trim() || z.texte.trim()) && !x.plan.intro.trim()) toast('Ton plan (étape 4) est encore vide : la page n’aura que le titre.', 6000);
    await exSauverMaintenant();
    const r = await F.fairePdf((x.forme === 'fiches' ? 'Fiches ' : 'Affiche ') + x.sujet, exPageHtml(x), { imprimer: true });
    toast(r && r.ok ? 'C’est prêt : la fenêtre d’impression s’ouvre. Le PDF est aussi dans Mes créations.' : 'Je n’ai pas pu préparer l’impression.', 6000);
  },
  exImprimerOral: async () => {
    const x = exDoc(); if (!x) return; exPrepare(x); await exSauverMaintenant();
    const r = await F.fairePdf('Fiches pour l’oral ' + x.sujet, exOralHtml(x), { imprimer: true });
    toast(r && r.ok ? 'Tes fiches pour l’oral partent à l’impression. Découpe-les sur les pointillés.' : 'Je n’ai pas pu préparer l’impression.', 6000);
  },
  documentWord: async () => {
    if (!outilOuvert('logiciel', 'writer')) return; // Writer : niveau 3 (le bouton est grisé avant)
    await exSauverMaintenant();
    const r2 = await F.documentExpose(S.vue.fichier);
    toast(!(r2 && r2.ok) ? 'Le document n’a pas pu être créé.' : r2.garde ? 'Ton document a été retouché dans Writer : je l’ouvre tel quel, sans l’écraser.' : 'Ton document s’ouvre dans Writer, avec tes dernières notes. Il est rangé dans « Mes exposés ».', 6000);
  }
});
// Retour depuis un exposé : on enregistre tout de suite, on coupe la caméra, on revient à la liste.
const fermerVueAvantExposes = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'exposes' && S.vue.fichier) {
    exCamCouper(); EX.choix = null; EX.bloque = false;
    await exSauverMaintenant(); S.vue = { ref: 'exposes' }; S.docs.exposes = await F.listerDocs('exposes'); render(); return;
  }
  if (S.vue && S.vue.ref === 'exposes') EX.bloque = false;
  fermerVueAvantExposes(d);
};

// ---------- Saisies (sans re-rendu, pour garder le curseur) ----------
Object.assign(SAISIES, {
  nouveauSujet: (v) => { S.vue.sujet = v; }, nouveauQuand: (v) => { S.vue.quand = v; },
  noteExpose: (v) => { const x = exDoc(); if (!x) return; exPrepare(x); x.etapes[S.vue.etape || 0].notes = v; exSauver(); },
  exSujet: (v) => { const x = exDoc(); if (!v.trim()) return; x.sujet = v.trim(); const h = document.querySelector('.exposes .barre-outil h2'); if (h) h.textContent = 'Mon exposé : ' + x.sujet; exSauver(); },
  exQuand: (v) => { const x = exDoc(); x.pourQuand = v; const p = document.querySelector('.exposes > p.muet'); if (p) p.textContent = exDate(v); exSauver(); },
  exIntro: (v) => { exDoc().plan.intro = v; exSauver(); },
  exConclusion: (v) => { exDoc().plan.conclusion = v; exSauver(); },
  exPartieTitre: (v, el) => { exDoc().plan.parties[Number(el.dataset.k)].titre = v; exSauver(); },
  exPartieTexte: (v, el) => { exDoc().plan.parties[Number(el.dataset.k)].texte = v; exSauver(); },
  exLegende: (v, el) => { exDoc().images[Number(el.dataset.k)].legende = v; exSauver(); },
  exMots: (v, el) => { exDoc().oral[el.dataset.k] = v; exSauver(); }
});

/* ---------- Mes exposés : styles ---------- */
(() => { const st = document.createElement('style'); st.textContent = `
/* Mes exposés */
.exposes .ex-faire{margin:0;padding-left:22px;line-height:1.6;font-size:var(--t-m, 16px)}
.exposes .ex-pistes ul{margin:0;padding-left:18px;line-height:1.5}
.exposes .ex-label{display:flex;flex-direction:column;gap:4px;font-weight:800;font-size:14px}
.exposes .ex-label .champ{font-weight:400}
.exposes .ex-quand{display:flex;flex-direction:column;font-size:13px;font-weight:700;gap:2px}
.exposes .ex-rappel{display:flex;flex-direction:column;gap:2px;background:#EEF4FB;border-radius:var(--r-m, 12px);padding:8px 14px}
.exposes .ex-plan{display:flex;flex-direction:column;gap:10px}
.exposes .ex-partie{display:flex;flex-direction:column;gap:6px;border-left:4px solid var(--bleu);padding-left:10px}
.exposes .ex-images{display:flex;flex-wrap:wrap;gap:12px}
.exposes .ex-image{display:flex;flex-direction:column;gap:6px;width:180px}
.exposes .ex-image img{width:180px;height:130px;object-fit:contain;background:#fff;border-radius:8px;box-shadow:inset 0 0 0 1px var(--trait)}
.exposes .ex-choix{display:flex;flex-wrap:wrap;gap:8px;max-height:260px;overflow:auto;background:rgba(255,255,255,.7);border-radius:12px;padding:8px}
.exposes .ex-choix button{width:110px;height:84px;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px var(--trait);background:#fff;padding:0}
.exposes .ex-choix img{width:100%;height:100%;object-fit:cover}
.exposes .puce.on{background:var(--bleu);color:#fff}
.exposes .ex-plus summary{cursor:pointer;font-weight:700;margin:6px 0}
.exposes .ex-bas{margin-top:6px}
`; document.head.appendChild(st); })();
