'use strict';
/* « Lettre surprise » : un courrier déposé par un parent (app/lib/surprise.js lit le dossier, main.js l'imprime).
   1. À l'ouverture du bureau, une notification en bas à droite, une seule fois (S.profil.surprises[id].notifiee).
   2. Un clic ouvre la fenêtre « Courrier » : la lettre, puis la pièce jointe qui se charge jusqu'à 99 % et bloque.
      La vidéo joue en boucle derrière une vitre embuée ; le message s'écrit dans la buée, lettre par lettre.
   3. Un seul bouton : Imprimer. La lettre part directement sur l'imprimante par défaut (sans fenêtre Windows).
      Seulement si l'impression a réussi : la vidéo descend et disparaît par le bas, la barre passe à 100 %,
      et le message de fin reste affiché. Sinon : le message d'échec, et le bouton reste là.
   Fermée sans imprimer : un raccourci « Courrier » reste sur le bureau jusqu'à la date de fin.
   Avec "liberation": false (surprise.json) : pas de jeu. La pièce jointe se charge jusqu'à 100 % et s'ouvre (photo
   ou vidéo) ; le bouton Imprimer reste facultatif (la lettre, avec la photo dessous).
   Aucune note, aucun score, rien n'est envoyé : l'état tient dans son profil, sur le PC. */
/* global S, D, F, A, SAISIES, COURRIER, esc, render, ouvrirEntree, sauverProfil, entete, prenom, toast, sauverPlusTard */

const COUR = { video: null, minuteurs: [], notifVue: false, son: null, cri: null };

const surprise = () => (D && D.surprise && D.surprise.actif ? D.surprise : null);
function suiviSurprise() {
  const s = surprise(); if (!s) return {};
  if (!S.profil.surprises) S.profil.surprises = {};
  if (!S.profil.surprises[s.id]) S.profil.surprises[s.id] = {};
  return S.profil.surprises[s.id];
}
// Le raccourci du bureau : après la notification, tant que la lettre n'est pas imprimée (et pendant les dates).
function courrierSurBureau() {
  const s = surprise(); const x = suiviSurprise();
  if (s && x.notifiee && !x.imprimee) return true;
  // Elle peut toujours écrire à ses parents ; sans adulte choisi, l'icône vient avec la première lettre.
  return parentsCourrier().length > 0 || !!(BAL.d && BAL.d.lettres.length);
}
// À qui elle peut toujours écrire (Espace parent) : « Papa » et « Maman » si rien n'a été choisi.
function parentsCourrier() { const p = S.profil && S.profil.courrierParents; return COURRIER.nomsParents(p === undefined ? ['Papa', 'Maman'] : p); }

// ---------- la notification (une seule fois) ----------
function verifierSurprise() {
  const s = surprise(); if (!s || S.ecran !== 'bureau' || COUR.notifVue || document.getElementById('reparation')) return;
  const x = suiviSurprise(); if (x.notifiee) return;
  COUR.notifVue = true;
  setTimeout(() => {
    // Toujours au bureau (un outil ouvert entre-temps ne change rien) ; sinon, ce sera à la prochaine arrivée au bureau.
    if (S.ecran !== 'bureau') { COUR.notifVue = false; return; }
    let n = document.getElementById('notif-surprise');
    if (!n) { n = document.createElement('button'); n.id = 'notif-surprise'; document.body.appendChild(n); }
    n.className = 'notif-surprise';
    n.innerHTML = `<span class="enveloppe" aria-hidden="true"></span><span><b>${esc(s.titreNotification)}</b><span>De : ${esc(s.expediteur)}</span></span>`;
    n.onclick = () => { n.remove(); ouvrirCourrier(); };
    requestAnimationFrame(() => n.classList.add('montree'));
    tinter();
    x.notifiee = new Date().toISOString(); try { sauverProfil(); } catch (e) { /* le profil sera enregistré au prochain geste */ }
    balCharger().then(() => balChanger(COURRIER.garderSurprise(BAL.d, s))).catch(() => {}); // elle pourra la relire plus tard
    render(); // le raccourci apparaît sur le bureau
  }, Math.max(1, s.attente) * 1000);
}
// Un « ding » doux, une seule fois, avec la notification (deux notes, très court, volume bas).
function tinter() {
  try {
    const ctx = new AudioContext();
    [[880, 0], [1320, 0.16]].forEach(([f, t]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.6);
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.65);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch (e) { /* pas de son : tant pis */ }
}
function ouvrirCourrier(lettreId) { const n = document.getElementById('notif-surprise'); if (n) n.remove(); BAL.ouvrir = lettreId || null; ouvrirEntree('interne:courrier'); }

// ---------- la fenêtre Courrier ----------
// À l'ouverture : la lettre surprise si elle attend encore d'être imprimée, sinon sa boîte aux lettres.
function vueCourrier() {
  const s = surprise(); const v = S.vue;
  if (!v.boite) {
    if (BAL.ouvrir) { v.boite = 'lire'; v.lettreId = BAL.ouvrir; BAL.ouvrir = null; }
    else v.boite = s && !suiviSurprise().imprimee ? 'surprise' : 'liste';
  }
  if (v.boite === 'surprise' && s) return vueSurprise(s);
  return vueBoite();
}
function vueSurprise(s) {
  if (!s.liberation) return vueLettreSimple(s);
  const v = S.vue; const x = suiviSurprise();
  if (x.imprimee && !v.phase) { v.phase = 'libere'; v.pc = 100; v.n = s.buee.length; }
  if (!v.phase) v.phase = 'charge';
  const fini = v.phase === 'libere' || v.phase === 'sortie';
  const pc = fini ? 100 : Math.min(99, v.pc || 0);
  const etat = fini ? 'téléchargée' : pc >= 99 ? 'bloquée' : 'chargement…';
  const n = v.n || 0;
  const buee = [...s.buee].map((c, i) => `<span class="${i < n ? 'vu' : ''}">${esc(c)}</span>`).join('');
  const panneaux = !s.video && s.panneaux.length ? `<div class="panneaux-pj">${s.panneaux.map((p) => `<span>${esc(p)}</span>`).join('')}</div>` : '';
  const pj = pc >= 99 || v.phase === 'libere'
    ? `<div class="vitre ${v.phase === 'libere' ? 'libere' : ''} ${v.phase === 'sortie' ? 'sortie' : ''}" style="--sortie:${s.dureeSortie}s">
        <div class="vitre-lutins"><div id="courrier-video-place"></div>${panneaux}</div>
        <div class="vitre-buee" aria-hidden="true"></div>
        <p class="vitre-message" aria-label="${esc(s.buee)}">${buee}</p>
        ${v.phase === 'libere' ? `<p class="vitre-fin" role="status">${esc(s.messageFin)}</p>` : ''}
      </div>`
    : '<div class="pj-attente"></div>';
  const bouton = fini
    ? '<button class="btn imprimer-courrier fait" disabled>🖨 Impression lancée</button>'
    : pc >= 99 ? `<button class="btn imprimer-courrier" data-a="courrierImprimer" ${v.phase === 'impression' ? 'disabled' : ''}>🖨 ${v.phase === 'impression' ? 'Impression…' : esc(s.boutonImprimer)}</button>` : '';
  return `<div class="section courrier">
    <div class="feuille-courrier">
      <div class="entete-lettre"><b>De :</b> ${esc(s.expediteur)}${s.destinataires ? ` · <b>À :</b> ${esc(s.destinataires)}` : ''}<br><b>Objet :</b> ${esc(s.objet)}</div>
      <div class="lettre-manuscrite">${s.lettre.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}${s.signature.length ? `<p class="signature">${s.signature.map(esc).join('<br>')}</p>` : ''}${s.ps ? `<p class="ps">${esc(s.ps)}</p>` : ''}</div>
    </div>
    <div class="piece-jointe" id="courrier-pj">
      <div class="pj-tete"><b>📎 Pièce jointe : ${esc(s.pieceJointe)}</b><span class="muet pj-etat">${etat}</span>
        <span class="pj-barre ${fini ? 'ok' : ''}"><i style="width:${pc}%"></i></span><b class="pj-pc">${pc} %</b></div>
      ${pj}
      ${v.echec && v.phase !== 'libere' ? `<p class="pj-echec" role="alert">${esc(s.messageEchec)}</p>${v.raison ? `<p class="muet" style="margin:0;text-align:center;font-size:12px">Pour l’adulte : ${esc(v.raison)}</p>` : ''}` : ''}
      <div class="rang" style="justify-content:center">${bouton}${v.phase === 'libere' ? `<button class="btn doux" data-a="balRepondre" data-id="${esc('surprise:' + s.id)}">✏️ Répondre</button><button class="btn doux" data-a="balListe">📬 Ma boîte aux lettres</button>` : ''}</div>
    </div>
  </div>`;
}

// Une lettre sans jeu de libération : la pièce jointe se charge jusqu'à 100 %, puis la photo (ou la vidéo) s'affiche.
function vueLettreSimple(s) {
  const v = S.vue; const x = suiviSurprise();
  if (!v.phase) v.phase = x.ouverte ? 'ouverte' : 'charge';
  const ouverte = v.phase !== 'charge';
  const pc = ouverte ? 100 : Math.min(99, v.pc || 0);
  const contenu = !ouverte ? '<div class="pj-attente"></div>'
    : s.image ? `<div class="pj-photo"><img src="${esc(s.image)}" alt="${esc(s.pieceJointe)}"></div>`
    : s.video ? '<div class="pj-photo"><div id="courrier-video-place"></div></div>' : '';
  const imprime = v.imprime || x.imprimee;
  const bouton = !ouverte ? '' : imprime ? '<button class="btn imprimer-courrier fait" disabled>🖨 Impression lancée</button>'
    : `<button class="btn imprimer-courrier" data-a="courrierImprimer" ${v.phase === 'impression' ? 'disabled' : ''}>🖨 ${v.phase === 'impression' ? 'Impression…' : esc(s.boutonImprimer)}</button>`;
  return `<div class="section courrier">
    <div class="feuille-courrier">
      <div class="entete-lettre"><b>De :</b> ${esc(s.expediteur)}${s.destinataires ? ` · <b>À :</b> ${esc(s.destinataires)}` : ''}<br><b>Objet :</b> ${esc(s.objet)}</div>
      <div class="lettre-manuscrite">${s.lettre.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}${s.signature.length ? `<p class="signature">${s.signature.map(esc).join('<br>')}</p>` : ''}${s.ps ? `<p class="ps">${esc(s.ps)}</p>` : ''}</div>
    </div>
    <div class="piece-jointe" id="courrier-pj">
      <div class="pj-tete"><b>📎 Pièce jointe : ${esc(s.pieceJointe)}</b><span class="muet pj-etat">${ouverte ? 'téléchargée' : 'chargement…'}</span>
        <span class="pj-barre ${ouverte ? 'ok' : ''}"><i style="width:${pc}%"></i></span><b class="pj-pc">${pc} %</b></div>
      ${contenu}
      ${v.echec ? `<p class="pj-echec" role="alert">${esc(s.messageEchec)}</p>${v.raison ? `<p class="muet" style="margin:0;text-align:center;font-size:12px">Pour l’adulte : ${esc(v.raison)}</p>` : ''}` : ''}
      <div class="rang" style="justify-content:center">${bouton}${ouverte ? `<button class="btn doux" data-a="balRepondre" data-id="${esc('surprise:' + s.id)}">✏️ Répondre</button><button class="btn doux" data-a="balListe">📬 Ma boîte aux lettres</button>` : ''}</div>
    </div>
  </div>`;
}

// Après chaque rendu : la vidéo (un seul élément, déplacé, pour ne pas la relancer à chaque clic) et les animations.
function courrierApresRendu() {
  const v = S.vue; const s = surprise();
  if (!v || v.ref !== 'courrier' || !s || v.boite !== 'surprise') { arreterCourrier(); return; }
  const place = document.getElementById('courrier-video-place');
  if (place && s.video) {
    if (!COUR.video) { const e = document.createElement('video'); e.src = s.video; e.muted = true; e.loop = true; e.autoplay = true; e.playsInline = true; e.className = 'video-lutins'; COUR.video = e; }
    place.appendChild(COUR.video); if (COUR.video.paused) COUR.video.play().catch(() => {});
  }
  // Le défilement : chaque rendu reconstruit la fenêtre. Quand la pièce jointe se débloque (et à chaque changement
  // d'étape), on l'amène en haut pour qu'elle voie la vitre et le bouton ; sinon on garde l'endroit où elle lisait.
  const pj = document.getElementById('courrier-pj');
  const zone = pj && defilant(pj);
  if (zone) {
    if (COUR.phase !== v.phase && v.phase !== 'charge') {
      const amener = () => { pj.scrollIntoView({ block: 'start' }); if (S.vue) S.vue.defil = zone.scrollTop; };
      amener();
      // La photo jointe n'a pas encore sa hauteur : on recommence quand elle est chargée.
      const img = pj.querySelector('.pj-photo img'); if (img && !img.complete) img.addEventListener('load', amener, { once: true });
    }
    else if (typeof v.defil === 'number') zone.scrollTop = v.defil;
    zone.onscroll = () => { if (S.vue && S.vue.ref === 'courrier') S.vue.defil = zone.scrollTop; };
  }
  COUR.phase = v.phase;
  // Les cris : seulement tant qu'ils sont coincés et que la fenêtre est au premier plan.
  if (s.liberation && (v.phase === 'bloquee' || v.phase === 'impression')) crier(s); else taire();
  if (v.phase === 'charge' && !COUR.charge) {
    COUR.charge = setInterval(() => {
      if (!S.vue || S.vue.ref !== 'courrier') return arreterCourrier();
      S.vue.pc = Math.min(99, (S.vue.pc || 0) + 3);
      const b = document.querySelector('#courrier-pj .pj-barre i'); const t = document.querySelector('#courrier-pj .pj-pc');
      if (b) b.style.width = S.vue.pc + '%'; if (t) t.textContent = S.vue.pc + ' %';
      if (S.vue.pc >= 99) {
        clearInterval(COUR.charge); COUR.charge = null;
        if (s.liberation) S.vue.phase = 'bloquee';
        else { S.vue.phase = 'ouverte'; S.vue.pc = 100; const x = suiviSurprise(); if (!x.ouverte) { x.ouverte = new Date().toISOString(); sauverProfil(); } }
        render();
      }
    }, 70);
  }
  if (s.liberation && (v.phase === 'bloquee' || v.phase === 'impression') && (v.n || 0) < s.buee.length && !COUR.ecrit) {
    COUR.ecrit = setTimeout(function lettre() {
      COUR.ecrit = null;
      if (!S.vue || S.vue.ref !== 'courrier') return;
      S.vue.n = (S.vue.n || 0) + 1;
      const sp = document.querySelectorAll('.vitre-message span')[S.vue.n - 1]; if (sp) sp.classList.add('vu');
      if (S.vue.n < s.buee.length) COUR.ecrit = setTimeout(lettre, s.buee[S.vue.n - 1] === ' ' ? 40 : 75);
    }, (v.n || 0) ? 75 : 900);
  }
}
// ---------- les cris en boucle ----------
function crier(s) {
  if (s.son) {
    if (!COUR.son) { COUR.son = new Audio(s.son); COUR.son.loop = true; COUR.son.volume = 0.8; }
    if (COUR.son.paused) COUR.son.play().catch(() => {});
    return;
  }
  if (!s.cri || COUR.cri || !window.speechSynthesis) return;
  let k = 0;
  const un = () => {
    const sy = window.speechSynthesis; if (!sy) return;
    const u = new SpeechSynthesisUtterance(s.cri);
    const fr = sy.getVoices().filter((x) => /^fr/i.test(x.lang));
    if (fr.length) u.voice = fr[k % fr.length];
    u.lang = 'fr-FR'; u.pitch = k % 2 ? 1.4 : 1.9; u.rate = 1.1; u.volume = 0.9; k++; // deux petites voix aiguës, l'une après l'autre
    sy.speak(u);
  };
  un(); COUR.cri = setInterval(un, 3200);
}
function taire() {
  if (COUR.cri) { clearInterval(COUR.cri); COUR.cri = null; try { window.speechSynthesis.cancel(); } catch (e) { /* rien */ } }
  if (COUR.son && !COUR.son.paused) COUR.son.pause();
}
function defilant(el) { for (let e = el.parentElement; e; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) return e; } return null; }
function arreterCourrier() {
  COUR.phase = null; taire();
  if (COUR.charge) { clearInterval(COUR.charge); COUR.charge = null; }
  if (COUR.ecrit) { clearTimeout(COUR.ecrit); COUR.ecrit = null; }
  if (COUR.video && !document.getElementById('courrier-video-place')) { COUR.video.pause(); }
}

async function imprimerCourrier() {
  const v = S.vue; if (!v || v.phase === 'impression' || v.phase === 'libere' || v.phase === 'charge') return;
  v.phase = 'impression'; v.echec = false; render();
  let r = null;
  try { r = await F.imprimerSurprise(); } catch (e) { r = { ok: false }; }
  if (!S.vue || S.vue.ref !== 'courrier') return;
  if (!surprise().liberation) {
    // Lettre simple : rien ne bouge, la lettre (et la photo) part sur papier, ou un message dit pourquoi pas.
    if (r && r.ok) { S.vue.imprime = true; S.vue.phase = 'ouverte'; const x = suiviSurprise(); x.imprimee = new Date().toISOString(); sauverProfil(); }
    else { S.vue.phase = 'ouverte'; S.vue.echec = true; S.vue.raison = (r && r.raison) || ''; }
    render(); return;
  }
  if (r && r.ok) {
    // Les personnages « sortent par l'imprimante » : la vidéo descend et disparaît par le bas, puis le message reste.
    S.vue.phase = 'sortie'; render();
    const x = suiviSurprise(); x.imprimee = new Date().toISOString(); sauverProfil();
    balCharger().then(() => balChanger(COURRIER.marquerLu(COURRIER.marquerLibere(COURRIER.garderSurprise(BAL.d, surprise()), surprise().id), 'surprise:' + surprise().id))).catch(() => {});
    setTimeout(() => { if (S.vue && S.vue.ref === 'courrier') { S.vue.phase = 'libere'; S.vue.pc = 100; S.vue.n = surprise().buee.length; render(); } }, surprise().dureeSortie * 1000 + 150);
  } else {
    S.vue.phase = 'bloquee'; S.vue.echec = true; S.vue.raison = (r && r.raison) || ''; render();
  }
}


// ---------- Ma boîte aux lettres (lib/courrier.js) ----------
// Les lettres reçues restent, et elle peut répondre à leur expéditeur. Ses lettres « partent » vers l'Espace parent :
// l'adulte peut y répondre en signant comme il veut ; la réponse arrive dans sa boîte, annoncée une fois sur le bureau.
// Tout reste sur le PC : Documents\Mes carnets\courrier.json.
const BAL = { d: null, chargement: null, ouvrir: null, notifVue: false };
function balCharger() {
  if (!BAL.chargement) {
    BAL.chargement = Promise.resolve().then(() => F.lireDoc('carnets', COURRIER.FICHIER))
      .then((d) => { BAL.d = COURRIER.normaliser(d && !d.erreur ? d : null); })
      .catch(() => { BAL.d = COURRIER.vide(); });
  }
  return BAL.chargement;
}
// « Père Noël, Pôle Nord » se signe « Père Noël » : l'adresse ne fait pas partie de la signature.
const signeDe = (nom) => String(nom || '').split(',')[0].trim();
function balSauver() {
  const d = BAL.d || COURRIER.vide();
  // La copie pour le téléphone du parent (seulement ses lettres à elle), dans sa boîte de ProgramData.
  try { Promise.resolve(F.courrierPartager(COURRIER.partage(d))).catch(() => {}); } catch (e) { /* rien */ }
  return F.ecrireDoc('carnets', COURRIER.FICHIER, d);
}
// Les réponses écrites au téléphone : rangées dans sa boîte, puis annoncées sur son bureau comme les autres.
async function balImporter() {
  if (!BAL.d) return;
  let l = []; try { l = await F.courrierReponses(); } catch (e) { return; }
  if (!Array.isArray(l) || !l.length) return;
  const d = COURRIER.importer(BAL.d, l);
  if (d.lettres.length !== BAL.d.lettres.length) { await balChanger(d); BAL.notifVue = false; render(); }
}
function balChanger(d) { BAL.d = d; return balSauver(); }
const quandLettre = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); };
const parasHtml = (l) => l.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

function vueBoite() {
  const v = S.vue;
  if (!BAL.d) { balCharger().then(() => { if (S.vue && S.vue.ref === 'courrier') render(); }); return `<div class="section courrier">${entete('Ma boîte aux lettres')}<p class="muet">J’ouvre ta boîte…</p></div>`; }
  if (v.boite === 'ecrire') return vueEcrire();
  if (v.boite === 'lire') { const l = COURRIER.trouver(BAL.d, v.lettreId); if (l) return vueLettre(l); v.boite = 'liste'; }
  const ligneL = (l) => `<button class="bal-ligne ${l.sens === 'recu' && !l.lu ? 'non-lue' : ''}" data-a="balLire" data-id="${esc(l.id)}">
      <span class="bal-ic" aria-hidden="true">${l.sens === 'recu' ? '✉️' : '📤'}</span>
      <span class="grow"><b>${esc(l.sens === 'recu' ? l.de : 'À ' + l.a)}</b><span>${esc(l.objet || '(sans objet)')}</span></span>
      <span class="muet">${esc(quandLettre(l.le))}</span></button>`;
  const recues = COURRIER.recues(BAL.d), envoyees = COURRIER.envoyees(BAL.d);
  const peutEcrire = COURRIER.correspondants(BAL.d, parentsCourrier()).length > 0;
  return `<div class="section courrier bal">
    <div class="rang" style="justify-content:space-between"><h2 style="margin:0">📬 Ma boîte aux lettres</h2>${peutEcrire ? '<button class="btn" data-a="balEcrire">✏️ Écrire une lettre</button>' : ''}</div>
    <h3>Reçues</h3>${recues.length ? `<div class="bal-liste">${recues.map(ligneL).join('')}</div>` : '<p class="muet">Pas encore de lettre.</p>'}
    ${envoyees.length ? `<h3>Envoyées</h3><div class="bal-liste">${envoyees.map(ligneL).join('')}</div>` : ''}
  </div>`;
}
function vueLettre(l) {
  if (l.sens === 'recu' && !l.lu) { balChanger(COURRIER.marquerLu(BAL.d, l.id)); }
  const s = surprise();
  const pj = l.pieceJointe ? `<div class="piece-jointe bal-pj"><div class="pj-tete"><b>📎 Pièce jointe : ${esc(l.pieceJointe)}</b>${l.libere ? `<span class="pj-barre ok"><i style="width:100%"></i></span><b class="pj-pc">100 %</b>` : ''}</div>
      ${l.libere ? `<p class="bal-libere">${esc(l.messageFin || 'Libérés !')}</p>` : s && l.surprise === s.id ? '<div class="rang" style="justify-content:center"><button class="btn imprimer-courrier" data-a="balSurprise">Ouvrir la pièce jointe</button></div>' : ''}</div>` : '';
  const rep = l.sens === 'envoye' ? COURRIER.reponseA(BAL.d, l.id) : null;
  return `<div class="section courrier">
    <div class="rang"><button class="btn doux petit" data-a="balListe">‹ Ma boîte</button></div>
    <div class="feuille-courrier">
      <div class="entete-lettre"><b>De :</b> ${esc(l.de)}${l.a ? ` · <b>À :</b> ${esc(l.a)}` : ''}<br><b>Objet :</b> ${esc(l.objet || '(sans objet)')} <span class="muet">· ${esc(quandLettre(l.le))}</span></div>
      <div class="lettre-manuscrite">${parasHtml(l.texte)}${l.signature.length ? `<p class="signature">${l.signature.map(esc).join('<br>')}</p>` : ''}${l.ps ? `<p class="ps">${esc(l.ps)}</p>` : ''}</div>
    </div>
    ${pj}
    <div class="rang" style="justify-content:center">${l.sens === 'recu' ? `<button class="btn" data-a="balRepondre" data-id="${esc(l.id)}">✏️ Répondre</button>` : rep ? `<button class="btn doux" data-a="balLire" data-id="${esc(rep.id)}">✉️ Lire la réponse</button>` : '<span class="muet">Ta lettre est partie. La réponse arrivera ici.</span>'}</div>
  </div>`;
}
function vueEcrire() {
  const qui = COURRIER.correspondants(BAL.d, parentsCourrier());
  const v = S.vue; const b = v.brouillon || (v.brouillon = { a: qui[0] || '', objet: '', texte: '' });
  return `<div class="section courrier">
    <div class="rang"><button class="btn doux petit" data-a="balListe">‹ Ma boîte</button></div>
    <div class="feuille-courrier bal-ecrire">
      <label class="rang"><b>À :</b> <select class="champ" data-in="balA">${qui.map((q) => `<option ${q === b.a ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select></label>
      <label class="rang"><b>Objet :</b> <input class="champ" data-in="balObjet" maxlength="120" value="${esc(b.objet)}" placeholder="De quoi parle ta lettre ?"></label>
      <textarea class="champ lettre-manuscrite bal-texte" data-in="balTexte" maxlength="${COURRIER.MAX_TEXTE}" rows="10" placeholder="Cher…">${esc(b.texte)}</textarea>
      <p class="muet" style="margin:0">Signé : ${esc(prenom() || '')}</p>
    </div>
    <div class="rang" style="justify-content:center"><button class="btn imprimer-courrier" data-a="balEnvoyer">✉️ Envoyer</button></div>
  </div>`;
}

// Les réponses de l'adulte : annoncées une fois sur le bureau, comme la lettre surprise.
function verifierReponses() {
  if (S.ecran !== 'bureau' || BAL.notifVue) return;
  balCharger().then(() => {
    const l = COURRIER.aNotifier(BAL.d)[0]; if (!l || BAL.notifVue || document.getElementById('notif-surprise')) return;
    BAL.notifVue = true;
    setTimeout(() => {
      if (S.ecran !== 'bureau') { BAL.notifVue = false; return; }
      const n = document.createElement('button'); n.id = 'notif-surprise'; n.className = 'notif-surprise'; document.body.appendChild(n);
      n.innerHTML = `<span class="enveloppe" aria-hidden="true"></span><span><b>Nouveau courrier !</b><span>De : ${esc(l.de)}</span></span>`;
      n.onclick = () => { n.remove(); ouvrirCourrier(l.id); };
      requestAnimationFrame(() => n.classList.add('montree')); tinter();
      balChanger(COURRIER.marquerNotifiee(BAL.d, l.id)); BAL.notifVue = false;
      render();
    }, 1500);
  }).catch(() => {});
}

// ---------- l'Espace parent : « Le courrier de Nina » ----------
function courrierPanneauParent() {
  const v = S.voile; if (!v || v.type !== 'parent') return '';
  if (!BAL.d) { balCharger().then(() => { if (S.voile && S.voile.type === 'parent') render(); }); return ''; }
  const l = COURRIER.envoyees(BAL.d);
  const p = v.bal || (v.bal = { brouillons: {}, signes: {} });
  const qui = prenom() || 'votre enfant';
  return `<div class="panneau bal-p"><h3>Le courrier de ${esc(qui)}</h3>
    <label class="rang">Elle peut vous écrire, à : <input class="champ" style="max-width:260px" data-in="balParents" maxlength="120" value="${esc(parentsCourrier().join(', '))}" placeholder="Papa, Maman"></label>
    <p class="muet" style="margin:0">${l.length ? 'Les lettres qu’elle a écrites dans sa boîte aux lettres. Vous pouvez répondre en signant comme vous voulez (« Papa », « Le Père Noël »…) : la réponse arrivera dans sa boîte, annoncée sur son bureau. Elles se lisent aussi sur votre téléphone, dans le tableau parent.' : 'Pas encore de lettre.'}</p>
    ${l.map((x) => { const rep = COURRIER.reponseA(BAL.d, x.id); return `<div class="bal-p-item">
      <div><b>À ${esc(x.a)} · ${esc(x.objet || '(sans objet)')}</b> <span class="muet">${esc(quandLettre(x.le))}</span></div>
      <div class="lettre-manuscrite bal-p-texte">${parasHtml(x.texte)}</div>
      ${rep ? `<p class="muet" style="margin:0">Répondu le ${esc(quandLettre(rep.le))}, signé ${esc(rep.de)}.</p>`
        : `<textarea class="champ" rows="4" data-in="balPReponse" data-id="${esc(x.id)}" placeholder="Votre réponse…">${esc(p.brouillons[x.id] || '')}</textarea>
           <div class="rang"><label class="rang">Signé <input class="champ" style="max-width:220px" data-in="balPSigne" data-id="${esc(x.id)}" maxlength="80" value="${esc(p.signes[x.id] !== undefined ? p.signes[x.id] : signeDe(x.a))}"></label><button class="btn petit" data-a="balPRepondre" data-id="${esc(x.id)}">Envoyer la réponse</button></div>`}
    </div>`; }).join('')}</div>`;
}

Object.assign(A, {
  courrierImprimer: () => imprimerCourrier(), ouvrirCourrier: () => ouvrirCourrier(),
  balListe: () => { S.vue.boite = 'liste'; S.vue.lettreId = null; render(); },
  balLire: (d) => { S.vue.boite = 'lire'; S.vue.lettreId = d.id; render(); },
  balSurprise: () => { S.vue.boite = 'surprise'; render(); },
  balEcrire: () => { S.vue.boite = 'ecrire'; S.vue.brouillon = null; render(); },
  balRepondre: async (d) => {
    await balCharger();
    let l = COURRIER.trouver(BAL.d, d.id);
    if (!l && surprise()) { await balChanger(COURRIER.garderSurprise(BAL.d, surprise())); l = COURRIER.trouver(BAL.d, d.id); }
    S.vue.boite = 'ecrire';
    S.vue.brouillon = { a: (l && l.de) || COURRIER.correspondants(BAL.d, parentsCourrier())[0] || '', objet: l && l.objet ? (/^re\s*:/i.test(l.objet) ? l.objet : 'Re : ' + l.objet) : '', texte: '', repondA: l ? l.id : '' };
    render();
  },
  balEnvoyer: async () => {
    const b = S.vue.brouillon || {}; const t = String(b.texte || '').trim();
    if (!t) { toast('Écris d’abord ta lettre.'); return; }
    if (!b.a) { toast('Choisis à qui tu écris.'); return; }
    await balChanger(COURRIER.envoyer(BAL.d, { de: prenom() || '', a: b.a, objet: b.objet, texte: t.split(/\n{2,}/), signature: [prenom() || ''], repondA: b.repondA }));
    S.vue.boite = 'liste'; S.vue.brouillon = null; render();
    toast('✉️ Ta lettre est partie !', 4000);
  },
  balPRepondre: async (d) => {
    const p = S.voile.bal; const t = String(p.brouillons[d.id] || '').trim();
    const x = COURRIER.trouver(BAL.d, d.id); if (!x) return;
    const signe = String(p.signes[d.id] !== undefined ? p.signes[d.id] : signeDe(x.a)).trim();
    if (!t) { toast('Écrivez d’abord votre réponse.'); return; }
    await balChanger(COURRIER.repondre(BAL.d, d.id, t, signe || x.a));
    delete p.brouillons[d.id]; render(); toast('La réponse l’attend : elle sera annoncée sur son bureau.', 5000);
  }
});
Object.assign(SAISIES, {
  balA: (v) => { if (S.vue && S.vue.brouillon) S.vue.brouillon.a = v; },
  balObjet: (v) => { if (S.vue && S.vue.brouillon) S.vue.brouillon.objet = v; },
  balTexte: (v) => { if (S.vue && S.vue.brouillon) S.vue.brouillon.texte = v; },
  balPReponse: (v, el) => { if (S.voile && S.voile.bal) S.voile.bal.brouillons[el.dataset.id] = v; },
  balParents: (v) => { S.profil.courrierParents = COURRIER.nomsParents(v); try { sauverProfil(); } catch (e) { /* rien */ } },
  balPSigne: (v, el) => { if (S.voile && S.voile.bal) S.voile.bal.signes[el.dataset.id] = v; }
});
// Au démarrage : la boîte est lue, pour l'icône du bureau et les réponses à annoncer. Une lettre surprise déjà
// annoncée avant la boîte aux lettres (versions 1.8) y est rangée, libérée si elle a été imprimée.
// (Appelé après chaque rendu, une fois que le profil et la boîte sont là.)
function balMigrer() {
  if (BAL.migre || !BAL.d || !S.profil || !D) return;
  BAL.migre = true;
  const s = surprise(); const x = s && S.profil.surprises && S.profil.surprises[s.id];
  if (s && x && x.notifiee && !COURRIER.trouver(BAL.d, 'surprise:' + s.id)) {
    let d = COURRIER.garderSurprise(BAL.d, s);
    if (x.imprimee) d = COURRIER.marquerLu(COURRIER.marquerLibere(d, s.id), 'surprise:' + s.id);
    balChanger(d).then(() => render()).catch(() => {});
  }
}
balCharger().then(async () => {
  try { Promise.resolve(F.courrierPartager(COURRIER.partage(BAL.d))).catch(() => {}); } catch (e) { /* rien */ }
  await balImporter();
  if (S.ecran === 'bureau') render();
}).catch(() => {});
setInterval(() => { balImporter().catch(() => {}); }, 30000);

// ---------- la « mise à jour » qui remet les lettres en place ----------
// Le texte abîmé est calculé comme une lettre UTF-8 lue de travers (« Père » → « PÃ¨re ») ; chaque caractère
// abîmé reprend sa place, un par un, pendant que la barre avance. Une seule fois par réparation (son « id »).
const abime = (c) => { try { return /[^\x00-\x7F]/.test(c) ? unescape(encodeURIComponent(c)) : c; } catch (e) { return c; } };
function verifierReparation() {
  const s = surprise(); const r = s && s.reparation; if (!r || S.ecran !== 'bureau' || COUR.repVue) return;
  const faites = (S.profil.reparations || {}); if (faites[r.id]) return;
  COUR.repVue = true;
  setTimeout(() => {
    if (S.ecran !== 'bureau') { COUR.repVue = false; return; }
    S.profil.reparations = Object.assign({}, S.profil.reparations, { [r.id]: new Date().toISOString() });
    try { sauverProfil(); } catch (e) { /* rien */ }
    const echantillon = [s.lettre[0], s.lettre[1], (s.signature || []).join(' ')].filter(Boolean).join('\n').slice(0, 420);
    const chars = [...echantillon];
    const v = document.createElement('div'); v.id = 'reparation'; v.className = 'reparation';
    v.innerHTML = `<div class="rep-carte"><div class="rep-tete"><span class="rep-roue" aria-hidden="true">⚙️</span><b>${esc(r.titre)}</b></div>
      <p class="rep-texte">${esc(r.texte)}</p>
      <div class="rep-lettre lettre-manuscrite">${chars.map((c, i) => c === '\n' ? '<br>' : `<span data-i="${i}" class="${abime(c) !== c ? 'casse' : ''}">${esc(abime(c))}</span>`).join('')}</div>
      <div class="rep-barre"><i></i></div><p class="rep-etat muet">Réparation des lettres… <b>0 %</b></p>
      <div class="rep-bas"></div></div>`;
    document.body.appendChild(v);
    const casses = [...v.querySelectorAll('.rep-lettre span.casse')];
    const total = Math.max(1, casses.length); let k = 0;
    const barre = v.querySelector('.rep-barre i'), etat = v.querySelector('.rep-etat b');
    const pas = () => {
      if (k < casses.length) { const sp = casses[k]; sp.textContent = chars[Number(sp.dataset.i)]; sp.classList.remove('casse'); sp.classList.add('repare'); k++; }
      const pc = Math.round(k / total * 100); barre.style.width = pc + '%'; etat.textContent = pc + ' %';
      if (k < casses.length) setTimeout(pas, Math.max(90, 5200 / total));
      else setTimeout(() => {
        v.querySelector('.rep-etat').innerHTML = '<b>Réparation terminée !</b>'; v.querySelector('.rep-roue').classList.add('arretee');
        v.querySelector('.rep-bas').innerHTML = `<p>${esc(r.fin)}</p><div class="rang" style="justify-content:center"><button class="btn" id="rep-ouvrir">📬 Ouvrir ma boîte aux lettres</button><button class="btn doux" id="rep-fermer">Plus tard</button></div>`;
        v.querySelector('#rep-ouvrir').onclick = () => { v.remove(); ouvrirCourrier('surprise:' + s.id); };
        v.querySelector('#rep-fermer').onclick = () => v.remove();
      }, 500);
    };
    setTimeout(pas, 1600);
  }, 1500);
}
