'use strict';
/* « Lettre surprise » : un courrier déposé par un parent (app/lib/surprise.js lit le dossier, main.js l'imprime).
   1. À l'ouverture du bureau, une notification en bas à droite, une seule fois (S.profil.surprises[id].notifiee).
   2. Un clic ouvre la fenêtre « Courrier » : la lettre, puis la pièce jointe qui se charge jusqu'à 99 % et bloque.
      La vidéo joue en boucle derrière une vitre embuée ; le message s'écrit dans la buée, lettre par lettre.
   3. Un seul bouton : Imprimer. La lettre part directement sur l'imprimante par défaut (sans fenêtre Windows).
      Seulement si l'impression a réussi : la vidéo descend et disparaît par le bas, la barre passe à 100 %,
      et le message de fin reste affiché. Sinon : le message d'échec, et le bouton reste là.
   Fermée sans imprimer : un raccourci « Courrier » reste sur le bureau jusqu'à la date de fin.
   Aucune note, aucun score, rien n'est envoyé : l'état tient dans son profil, sur le PC. */
/* global S, D, F, A, esc, render, ouvrirEntree, sauverProfil, entete */

const COUR = { video: null, minuteurs: [], notifVue: false, son: null, cri: null };

const surprise = () => (D && D.surprise && D.surprise.actif ? D.surprise : null);
function suiviSurprise() {
  const s = surprise(); if (!s) return {};
  if (!S.profil.surprises) S.profil.surprises = {};
  if (!S.profil.surprises[s.id]) S.profil.surprises[s.id] = {};
  return S.profil.surprises[s.id];
}
// Le raccourci du bureau : après la notification, tant que la lettre n'est pas imprimée (et pendant les dates).
function courrierSurBureau() { const s = surprise(); const x = suiviSurprise(); return !!(s && x.notifiee && !x.imprimee); }

// ---------- la notification (une seule fois) ----------
function verifierSurprise() {
  const s = surprise(); if (!s || S.ecran !== 'bureau' || COUR.notifVue) return;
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
function ouvrirCourrier() { const n = document.getElementById('notif-surprise'); if (n) n.remove(); ouvrirEntree('interne:courrier'); }

// ---------- la fenêtre Courrier ----------
function vueCourrier() {
  const s = surprise();
  if (!s) return `<div class="section courrier">${entete('Courrier')}<p class="muet">Pas de courrier pour l’instant.</p></div>`;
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
      <div class="rang" style="justify-content:center">${bouton}</div>
    </div>
  </div>`;
}

// Après chaque rendu : la vidéo (un seul élément, déplacé, pour ne pas la relancer à chaque clic) et les animations.
function courrierApresRendu() {
  const v = S.vue; const s = surprise();
  if (!v || v.ref !== 'courrier' || !s) { arreterCourrier(); return; }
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
    if (COUR.phase !== v.phase && v.phase !== 'charge') pj.scrollIntoView({ block: 'start' });
    else if (typeof v.defil === 'number') zone.scrollTop = v.defil;
    zone.onscroll = () => { if (S.vue && S.vue.ref === 'courrier') S.vue.defil = zone.scrollTop; };
  }
  COUR.phase = v.phase;
  // Les cris : seulement tant qu'ils sont coincés et que la fenêtre est au premier plan.
  if (v.phase === 'bloquee' || v.phase === 'impression') crier(s); else taire();
  if (v.phase === 'charge' && !COUR.charge) {
    COUR.charge = setInterval(() => {
      if (!S.vue || S.vue.ref !== 'courrier') return arreterCourrier();
      S.vue.pc = Math.min(99, (S.vue.pc || 0) + 3);
      const b = document.querySelector('#courrier-pj .pj-barre i'); const t = document.querySelector('#courrier-pj .pj-pc');
      if (b) b.style.width = S.vue.pc + '%'; if (t) t.textContent = S.vue.pc + ' %';
      if (S.vue.pc >= 99) { clearInterval(COUR.charge); COUR.charge = null; S.vue.phase = 'bloquee'; render(); }
    }, 70);
  }
  if ((v.phase === 'bloquee' || v.phase === 'impression') && (v.n || 0) < s.buee.length && !COUR.ecrit) {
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
  const v = S.vue; if (!v || v.phase === 'impression' || v.phase === 'libere') return;
  v.phase = 'impression'; v.echec = false; render();
  let r = null;
  try { r = await F.imprimerSurprise(); } catch (e) { r = { ok: false }; }
  if (!S.vue || S.vue.ref !== 'courrier') return;
  if (r && r.ok) {
    // Les personnages « sortent par l'imprimante » : la vidéo descend et disparaît par le bas, puis le message reste.
    S.vue.phase = 'sortie'; render();
    const x = suiviSurprise(); x.imprimee = new Date().toISOString(); sauverProfil();
    setTimeout(() => { if (S.vue && S.vue.ref === 'courrier') { S.vue.phase = 'libere'; S.vue.pc = 100; S.vue.n = surprise().buee.length; render(); } }, surprise().dureeSortie * 1000 + 150);
  } else {
    S.vue.phase = 'bloquee'; S.vue.echec = true; S.vue.raison = (r && r.raison) || ''; render();
  }
}

Object.assign(A, { courrierImprimer: () => imprimerCourrier(), ouvrirCourrier: () => ouvrirCourrier() });
