'use strict';
/* « Montrer à Papa » (étape 4, point 3).
   L'enfant choisit une création à montrer (dans ses dossiers, ou juste après une photo de « Mes mains ») ;
   le parent la voit dans l'Espace parent, avec un aperçu, la date et un champ pour répondre ; sa réponse revient
   sur le bureau comme une petite note signée, que l'enfant range quand elle veut.
   Reconnaissance qui informe, pas qui contrôle : ni compteur, ni « j'aime », ni note, ni série, ni badge.
   Rien n'est montré tout seul ; elle peut retirer ce qu'elle a montré.
   Tout reste sur le PC : Documents\Mes carnets\montrer.json (logique pure dans lib/montrer.js, testée).
   Branché par de petits crochets : explorateur.js (boutons), bureau.js (notes), app.js (section de l'Espace parent),
   mains.js (après la photo). */
/* global S, F, A, SAISIES, esc, render, prenom, dire, toast, vueMascotte, $, imgIcone, ilYa, majDroite, majExplo, nomLieu, sauverPlusTard */

const MO = { d: null, chargement: null };
const MON = () => window.MONTRER;
function montrerDonnees() { return MO.d || MON().vide(); }
function montrerCharger() {
  if (!MO.chargement) {
    MO.chargement = Promise.resolve().then(() => F.lireDoc('carnets', MON().FICHIER))
      .then((d) => { MO.d = MON().normaliser(d && !d.erreur ? d : null); })
      .catch(() => { MO.d = MON().vide(); });
  }
  return MO.chargement;
}
function montrerSauver() {
  montrerPublier();
  return F.ecrireDoc('carnets', MON().FICHIER, montrerDonnees());
}
// Pour le téléphone du parent (tableau parent) : ce qu'elle a montré, avec une vignette faite par main.js.
function montrerPublier() { try { if (MO.d && F.montrerPartager) Promise.resolve(F.montrerPartager(MON().partage(MO.d))).catch(() => {}); } catch (e) { /* rien */ } }
// Les réponses écrites au téléphone : posées sur ses créations, elles arrivent en note sur son bureau.
async function montrerImporter() {
  if (!MO.d || !F.montrerReponses) return;
  let l = []; try { l = await F.montrerReponses(); } catch (e) { return; }
  if (!Array.isArray(l) || !l.length) return;
  const r = MON().importer(MO.d, l);
  if (r.n) { await montrerChanger(r.d); if (typeof majDroite === 'function') majDroite(true); }
}
function montrerChanger(d) { MO.d = d; return montrerSauver(); }

// Le mot pour le parent : celui de la configuration s'il y en a un, sinon la signature choisie dans l'Espace parent
// (« Papa », « Maman »…), sinon « un adulte ».
function motMontrer() { return MON().motParent(S.config, montrerDonnees()); }
function libelleMontrer() { return MON().libelle(motMontrer()); }
// « Papa a répondu » / « Un adulte a répondu » (majuscule en début de phrase).
const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// Une adresse file:/// à partir d'un chemin (comme main.js, listerRecursif).
function urlFichier(p) { return 'file:///' + String(p).replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:'); }

const OEIL = '<svg class="li" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const GENRE_LIEU = { dessins: 'Dessin', films: 'Film', sons: 'Son', bd: 'BD', textes: 'Texte', histoires: 'Histoire', cubes: 'Création 3D' };

// ---------- dans ses dossiers (explorateur.js) ----------
function montrerCleExplo(f) { return f && f.jeter ? MON().cle(f.jeter.origine, f.jeter.ref) : ''; }
function montrerItemExplo(f) {
  return { cle: montrerCleExplo(f), titre: f.titre, genre: GENRE_LIEU[S.explo && S.explo.dossier] || '', img: f.img || '', video: f.img ? '' : (f.video || ''), ic: f.ic || '' };
}
// Le bouton sous une vignette (et en haut d'une création ouverte) : « Montrer à Papa », ou « Montré à Papa · Retirer ».
function montrerBoutonExplo(f, i, grand) {
  const k = montrerCleExplo(f); if (!k || !MO.d) return '';
  if (MON().estMontree(MO.d, k)) return `<span class="montrer-etat${grand ? ' grand' : ''}">${OEIL} Montré à ${esc(motMontrer())}<button data-a="montrerRetirer" data-cle="${esc(k)}" title="Ne plus le montrer">Retirer</button></span>`;
  return `<button class="montrer-b${grand ? ' btn petit' : ''}" data-a="montrerExplo" data-i="${i}">${OEIL} ${esc(libelleMontrer())}</button>`;
}
// Sous une création ouverte : ce que le parent en a dit (même si la note a été rangée).
function montrerReponseExplo(f) {
  const x = MO.d && MON().trouver(MO.d, montrerCleExplo(f));
  if (!x || !x.reponse) return '';
  return `<div class="montrer-rappel"><span class="muet">${esc(majuscule(x.reponse.signe || motMontrer()))} en a dit :</span> <span class="montrer-main">${esc(x.reponse.texte)}</span></div>`;
}

// ---------- les notes sur le bureau (bureau.js, à droite) ----------
function montrerNotesHtml() {
  if (!MO.d) return '';
  return MON().notesBureau(MO.d).map((x, i) => `<div class="postit montrer-note" style="--r:${i % 2 ? '1.2deg' : '-1deg'}">
    <h5><span class="grow">${esc(majuscule(x.reponse.signe || motMontrer()))} a regardé « ${esc(x.titre)} »</span><button class="montrer-ranger" data-a="montrerRanger" data-cle="${esc(x.cle)}" title="Ranger cette note : tu la retrouveras avec ta création">Ranger</button></h5>
    <div class="montrer-note-corps">${x.img ? `<img src="${esc(x.img)}" alt="">` : ''}<p>${esc(x.reponse.texte)}</p></div>
    ${x.reponse.signe ? `<p class="montrer-signe">${esc(x.reponse.signe)}</p>` : ''}</div>`).join('');
}

// ---------- l'Espace parent : « Ce que Brune m'a montré » (app.js, vueVoile) ----------
function montrerApercu(x) {
  if (x.img) return `<img src="${esc(x.img)}" alt="">`;
  if (x.video) return `<video src="${esc(x.video)}" muted preload="metadata" controls></video>`;
  return `<span class="vign">${typeof imgIcone === 'function' ? imgIcone(x.ic || 'dossier', 56) : ''}</span>`;
}
function montrerQuand(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
}
function montrerPanneauParent() {
  const v = S.voile; if (!v || v.type !== 'parent') return '';
  if (!MO.d) { montrerCharger().then(() => { if (S.voile && S.voile.type === 'parent') render(); }); return ''; }
  const p = v.montrer || (v.montrer = { brouillons: {}, edite: {} });
  const qui = prenom() || 'votre enfant';
  const l = MON().pourParent(MO.d);
  const signe = montrerDonnees().signature;
  const liste = l.map((x) => {
    const edite = !x.reponse || p.edite[x.cle];
    const rep = edite
      ? `<textarea class="champ" rows="2" maxlength="${MON().MAX_TEXTE}" data-in="montrerBrouillon" data-cle="${esc(x.cle)}" placeholder="Ce que vous voyez, une question…">${esc(p.brouillons[x.cle] !== undefined ? p.brouillons[x.cle] : (x.reponse ? x.reponse.texte : ''))}</textarea>
        <div class="rang">${x.reponse ? `<button class="btn doux petit" data-a="montrerPAnnuler" data-cle="${esc(x.cle)}">Annuler</button>` : ''}<button class="btn petit" data-a="montrerRepondre" data-cle="${esc(x.cle)}">Lui laisser cette note</button></div>`
      : `<p class="montrer-p-rep"><span class="montrer-main">${esc(x.reponse.texte)}</span>${x.reponse.signe ? ` <span class="muet">— ${esc(x.reponse.signe)}</span>` : ''}</p><div class="rang"><button class="btn doux petit" data-a="montrerPModifier" data-cle="${esc(x.cle)}">Modifier ma note</button></div>`;
    return `<div class="montrer-p-item"><div class="montrer-p-apercu">${montrerApercu(x)}</div><div class="montrer-p-corps"><b>${esc(x.titre)}</b><span class="muet">${esc([x.genre, 'montré le ' + montrerQuand(x.le)].filter(Boolean).join(' · '))}</span>${x.mot ? `<p class="montrer-son-mot">« ${esc(x.mot)} »</p>` : ''}${rep}</div></div>`;
  }).join('');
  return `<div class="panneau montrer-p"><h3>Ce que ${esc(qui)} m’a montré</h3>
    ${l.length ? '' : `<p class="muet" style="margin:0">Rien pour l’instant. Quand ${esc(qui)} voudra vous montrer une création, il suffira de cliquer sur « ${esc(libelleMontrer())} » dans ses dossiers. Rien n’est montré sans qu’elle le choisisse, et elle peut le retirer.</p>`}
    <details class="montrer-aide"><summary>Comment lui répondre ?</summary>
      <p>Décrivez ce que vous voyez, posez une question, évitez les « Bravo » vides : votre regard compte plus qu’une note. Par exemple :</p>
      <ul><li>« Le ciel est orange et violet, on dirait un soir d’été. Comment tu as fait les nuages ? »</li>
      <li>« Ton renard a les pattes en l’air : il court vite ! Il va où ? »</li>
      <li>« Tu as recommencé ton pont trois fois et il tient. On en construit un en Lego ce week-end ? »</li></ul>
      <p>Votre note apparaît sur son bureau ; elle la range quand elle veut. Rien ne quitte cet ordinateur.</p></details>
    <label class="rang montrer-signature">Vous signez <input class="champ" style="max-width:180px" data-in="montrerSigne" maxlength="30" placeholder="Papa, Maman…" value="${esc(signe)}"><span class="muet">C’est aussi le mot de son bouton « Montrer à… ».</span></label>
    ${l.length ? `<div class="montrer-p-liste">${liste}</div>` : ''}</div>`;
}

// ---------- actions ----------
function parlerMontrer(t) { dire(t); const m = $('#mascotte'); if (m) m.innerHTML = vueMascotte(); }
// Avant de montrer : une petite fenêtre pour écrire un mot si elle veut (« Regarde, il a des ailes ! »).
function montrerDemanderMot(item) {
  return new Promise((ok) => {
    const ancien = document.getElementById('montrer-mot'); if (ancien) ancien.remove();
    const v = document.createElement('div'); v.id = 'montrer-mot'; v.className = 'montrer-mot';
    v.innerHTML = `<div class="montrer-mot-carte"><h3>${OEIL} ${esc(libelleMontrer())} : « ${esc(item.titre || 'ta création')} »</h3>
      ${item.img ? `<img src="${esc(item.img)}" alt="">` : ''}
      <label>Tu veux lui écrire un petit mot ? <span class="muet">(si tu veux)</span></label>
      <textarea class="champ" maxlength="${MON().MAX_TEXTE}" rows="3" placeholder="Regarde, j’ai fait…"></textarea>
      <div class="rang" style="justify-content:flex-end"><button class="btn doux" data-mot="non">Annuler</button><button class="btn" data-mot="oui">${OEIL} Montrer</button></div></div>`;
    document.body.appendChild(v);
    const t = v.querySelector('textarea'); setTimeout(() => t.focus(), 50);
    const fin = (r) => { v.remove(); ok(r); };
    v.querySelector('[data-mot="oui"]').onclick = () => fin({ mot: t.value });
    v.querySelector('[data-mot="non"]').onclick = () => fin(null);
    v.addEventListener('click', (e) => { if (e.target === v) fin(null); });
  });
}
async function montrerAjouter(item) {
  await montrerCharger();
  if (MON().estMontree(MO.d, item.cle)) return false;
  const choix = await montrerDemanderMot(item); if (!choix) return false;
  await montrerChanger(MON().montrer(MO.d, Object.assign({}, item, { mot: choix.mot })));
  const mot = motMontrer();
  parlerMontrer(mot === 'un adulte'
    ? `C’est prêt : un adulte le verra dans l’Espace parent. Tu peux aussi aller lui dire !`
    : `C’est prêt : ${mot} le verra dans l’Espace parent. Tu peux aussi aller lui dire !`);
  return true;
}
Object.assign(A, {
  montrerExplo: async (d) => {
    const f = S.explo && S.explo.l && S.explo.l[S.explo.dossier][Number(d.i)]; if (!f) return;
    await montrerAjouter(montrerItemExplo(f));
    if (typeof majExplo === 'function') majExplo();
  },
  // Juste après l'enregistrement (photo de « Mes mains ») : le chemin du fichier.
  montrerFichier: async (d, el) => {
    if (!(await montrerAjouter({ cle: MON().cle('creations', d.chemin), titre: d.titre || 'Ma création', genre: 'Photo', img: urlFichier(d.chemin) }))) return;
    const b = document.querySelector(`[data-a="montrerFichier"][data-chemin="${CSS.escape(d.chemin)}"]`);
    if (b) b.outerHTML = `<span class="montrer-etat grand">${OEIL} Montré à ${esc(motMontrer())}</span>`;
  },
  montrerRetirer: async (d) => {
    await montrerCharger();
    await montrerChanger(MON().retirer(MO.d, d.cle));
    if (typeof majExplo === 'function' && document.querySelector('.fen[data-fen="explo"]')) majExplo();
    if (typeof majDroite === 'function') majDroite(true);
    parlerMontrer('C’est retiré : ta création ne bouge pas, mais elle n’est plus dans la liste.');
  },
  montrerRanger: async (d) => {
    await montrerChanger(MON().ranger(montrerDonnees(), d.cle));
    if (typeof majDroite === 'function') majDroite(true);
    parlerMontrer('Note rangée. Tu la retrouves en ouvrant ta création.');
  },
  montrerPModifier: (d) => { S.voile.montrer.edite[d.cle] = true; render(); },
  montrerPAnnuler: (d) => { delete S.voile.montrer.edite[d.cle]; delete S.voile.montrer.brouillons[d.cle]; render(); },
  montrerRepondre: async (d) => {
    const p = S.voile.montrer; const x = MON().trouver(montrerDonnees(), d.cle); if (!x) return;
    const t = String(p.brouillons[d.cle] !== undefined ? p.brouillons[d.cle] : (x.reponse ? x.reponse.texte : '')).trim();
    const signe = montrerDonnees().signature;
    if (!t) { toast('Écrivez d’abord quelques mots.'); return; }
    if (!signe) { toast('Indiquez d’abord comment vous signez (Papa, Maman…).', 5000); const s = document.querySelector('[data-in="montrerSigne"]'); if (s) s.focus(); return; }
    await montrerChanger(MON().repondre(montrerDonnees(), d.cle, t, signe));
    delete p.edite[d.cle]; delete p.brouillons[d.cle];
    render(); toast('Votre note l’attend sur son bureau.');
  }
});
Object.assign(SAISIES, {
  montrerBrouillon: (v, el) => { if (S.voile && S.voile.montrer) S.voile.montrer.brouillons[el.dataset.cle] = v; },
  montrerSigne: (v) => { MO.d = MON().signer(montrerDonnees(), v); sauverPlusTard(montrerSauver, 'montrer'); }
});

// Une création jetée ou déplacée depuis : son aperçu disparaît sans casser la note (pas d'attribut onerror : la
// politique de sécurité de la page les interdit).
document.addEventListener('error', (e) => {
  const im = e.target; if (!im || im.tagName !== 'IMG' || !im.closest('.montrer-note, .montrer-p-apercu')) return;
  if (im.closest('.montrer-p-apercu')) { const s = document.createElement('span'); s.className = 'vign muet'; s.textContent = 'Plus dans ses dossiers'; im.replaceWith(s); } else im.remove();
}, true);

// Au démarrage : les notes en attente arrivent sur le bureau dès qu'il est là.
montrerCharger().then(async () => { montrerPublier(); await montrerImporter(); if (S.ecran === 'bureau' && typeof majDroite === 'function') majDroite(); });
setInterval(() => { montrerImporter().catch(() => {}); }, 30000);
