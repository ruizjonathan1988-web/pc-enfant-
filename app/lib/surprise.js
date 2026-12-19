'use strict';
// « Lettre surprise » : un courrier qu'un parent dépose pour son enfant (une lettre, une pièce jointe vidéo qui
// « se débloque » quand la lettre part à l'imprimante ; ou, avec "liberation": false, une simple lettre avec sa
// pièce jointe, photo ou vidéo, qui s'ouvre toute seule et s'imprime si elle le veut). Rien de propre à une fête ici : tout le contenu vient du
// dossier déposé par le parent, en lecture seule pour l'enfant :
//   C:\ProgramData\Flocon\surprise\<prénom de l'enfant>\  (ou \tous\ pour tous les enfants)
//     surprise.json  et, facultatifs, video.mp4 et image.jpg (ou .jpeg, .png, .webp)
// Ce module est pur (pas d'Electron) : il est testé dans tests/surprise.test.js.

const path = require('path');
const fs = require('fs');

const TEXTES = ['expediteur', 'destinataires', 'objet', 'pieceJointe', 'buee', 'messageFin', 'messageEchec', 'ps'];
const DEFAUTS = {
  titreNotification: 'Nouveau courrier !',
  pieceJointe: 'Pièce jointe',
  messageFin: 'Envoyé ! Va voir l’imprimante.',
  messageEchec: 'L’imprimante dort : demande à un grand de l’allumer.',
  boutonImprimer: 'Imprimer'
};

const jourValide = (j) => typeof j === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(j);
// Date du jour, heure locale du PC, au format AAAA-MM-JJ.
function jourLocal(d) {
  const x = d || new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}
const texte = (v, max) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : '');

// Lit et nettoie surprise.json. Renvoie null si le fichier est inutilisable (dates absentes, pas de lettre).
function normaliser(brut) {
  if (!brut || typeof brut !== 'object') return null;
  if (!jourValide(brut.debut) || !jourValide(brut.fin) || brut.fin < brut.debut) return null;
  const lettre = (Array.isArray(brut.lettre) ? brut.lettre : [brut.lettre]).map((p) => texte(p, 2000)).filter(Boolean).slice(0, 40);
  if (!lettre.length) return null;
  const s = {
    id: texte(brut.id, 80) || ('surprise-' + brut.debut),
    debut: brut.debut,
    fin: brut.fin,
    titreNotification: texte(brut.titreNotification, 60) || DEFAUTS.titreNotification,
    boutonImprimer: texte(brut.boutonImprimer, 40) || DEFAUTS.boutonImprimer,
    lettre,
    signature: (Array.isArray(brut.signature) ? brut.signature : [brut.signature]).map((p) => texte(p, 200)).filter(Boolean).slice(0, 6),
    panneaux: (Array.isArray(brut.panneaux) ? brut.panneaux : []).map((p) => texte(p, 60)).filter(Boolean).slice(0, 4),
    // Vrai : la pièce jointe se débloque au clic sur Imprimer même sans imprimante (le parent a déjà posé la lettre
    // imprimée à côté de l'imprimante). La lettre part quand même si une vraie imprimante répond.
    libererSansImprimante: brut.libererSansImprimante === true,
    // Faux : pas de jeu « coincés / libérés ». La pièce jointe se charge jusqu'à 100 % et s'ouvre (photo ou vidéo),
    // le bouton Imprimer est là si elle veut la lettre sur papier (avec la photo dessous), rien n'en dépend.
    liberation: brut.liberation !== false,
    // Ce que les personnages crient en boucle tant qu'ils sont coincés (voix française du PC), sauf si le parent a
    // déposé son propre enregistrement (son.mp3, son.m4a ou son.wav à côté de la vidéo).
    cri: texte(brut.cri, 80),
    // Un bout du nom de l'imprimante à utiliser (par exemple « HP ENVY ») : utile quand le compte de l'enfant a
    // « Microsoft Print to PDF » par défaut, ou plusieurs imprimantes installées.
    imprimante: texte(brut.imprimante, 80),
    // Une « mise à jour » montrée une fois à l'arrivée au bureau : les lettres de la lettre surprise apparaissent
    // mélangées, puis se remettent en place une à une (pour rattraper une lettre dont les accents étaient abîmés).
    reparation: brut.reparation && typeof brut.reparation === 'object' && texte(brut.reparation.id, 60)
      ? { id: texte(brut.reparation.id, 60), titre: texte(brut.reparation.titre, 80) || 'Mise à jour', texte: texte(brut.reparation.texte, 600), fin: texte(brut.reparation.fin, 600) }
      : null,
    // Durée de la sortie après l'impression, en secondes (2 à 90) : le temps que la feuille sorte vraiment.
    dureeSortie: Number.isFinite(Number(brut.dureeSortie)) && brut.dureeSortie !== null && brut.dureeSortie !== '' ? Math.max(2, Math.min(90, Math.round(Number(brut.dureeSortie)))) : 4,
    // Secondes entre l'arrivée sur le bureau et la notification (pour laisser le temps de s'installer) : 0 à 600.
    attente: Number.isFinite(Number(brut.attente)) && brut.attente !== null && brut.attente !== '' ? Math.max(0, Math.min(600, Math.round(Number(brut.attente)))) : 1
  };
  TEXTES.forEach((k) => { s[k] = texte(brut[k], k === 'buee' ? 400 : 300) || DEFAUTS[k] || ''; });
  return s;
}

// La surprise est-elle à montrer aujourd'hui ? (bornes comprises)
function active(s, d) { if (!s) return false; const j = jourLocal(d); return j >= s.debut && j <= s.fin; }

// Le dossier à lire : celui de l'enfant (par son prénom, puis son compte), sinon « tous ».
function dossierPour(base, prenom, compte) {
  const noms = [prenom, compte, 'tous'].filter((n) => typeof n === 'string' && n.trim() && !/[\\/:*?"<>|]|\.\./.test(n));
  for (const n of noms) {
    const d = path.join(base, n.trim());
    if (fs.existsSync(path.join(d, 'surprise.json'))) return d;
  }
  return null;
}

// Tout ce que l'interface reçoit : la surprise nettoyée, et le chemin de la vidéo s'il y en a une.
function charger(base, prenom, compte, lireJson) {
  const d = dossierPour(base, prenom, compte); if (!d) return null;
  const s = normaliser(lireJson(path.join(d, 'surprise.json'), null)); if (!s) return null;
  const v = path.join(d, 'video.mp4');
  s.video = fs.existsSync(v) ? v : null;
  s.son = ['son.mp3', 'son.m4a', 'son.wav'].map((n) => path.join(d, n)).find((f) => fs.existsSync(f)) || null;
  s.image = ['image.jpg', 'image.jpeg', 'image.png', 'image.webp'].map((n) => path.join(d, n)).find((f) => fs.existsSync(f)) || null;
  return s;
}

const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Un paragraphe peut avoir des retours à la ligne : ils sont gardés.
const para = (p, cls) => `<p${cls ? ` class="${cls}"` : ''}>${esc(p).replace(/\n/g, '<br>')}</p>`;

// Le corps de la lettre, identique à l'écran et sur papier.
function corpsLettre(s) {
  return s.lettre.map((p) => para(p)).join('')
    + (s.signature.length ? `<p class="signature">${s.signature.map(esc).join('<br>')}</p>` : '')
    + (s.ps ? para(s.ps, 'ps') : '');
}
function enTete(s) {
  return `<div class="entete-lettre"><b>De :</b> ${esc(s.expediteur)}${s.destinataires ? ` &nbsp;·&nbsp; <b>À :</b> ${esc(s.destinataires)}` : ''}<br><b>Objet :</b> ${esc(s.objet)}</div>`;
}

// La page A4 imprimée : la lettre complète, sans la pièce jointe. policeUrl : la police cursive, de préférence en
// data URL (une police en file:// n'est pas toujours posée au moment d'imprimer). imageUrl (data URL) : seulement
// pour une lettre sans jeu de libération, la photo jointe est imprimée sous la lettre.
function lettreA4(s, policeUrl, imageUrl) {
  const photo = !s.liberation && imageUrl && /^data:image\/(jpeg|png|webp);base64,/.test(imageUrl) ? `<div class="photo"><img src="${esc(imageUrl)}" alt=""></div>` : '';
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(s.objet)}</title><style>
@font-face{font-family:"Lettre Cursive";src:url("${esc(policeUrl)}") format("woff2");font-weight:100 400}
@page{size:A4;margin:18mm 20mm}
html,body{margin:0}
body{font-family:"Lettre Cursive","Segoe Script",cursive;font-weight:300;color:#1F2A5A;font-size:14pt;line-height:2.05}
.entete-lettre{font-family:"Segoe UI",Arial,sans-serif;font-size:10.5pt;color:#6A5F55;border-bottom:1px dashed #cfc3b6;padding-bottom:3mm;margin-bottom:7mm}
.entete-lettre b{color:#3A2E25}
p{margin:0 0 4mm}
.signature{margin-top:7mm}
.ps{font-size:12pt;color:#4A5584;margin-top:6mm}
.photo{margin-top:8mm;text-align:center;break-inside:avoid;page-break-inside:avoid}
.photo img{max-width:100%;max-height:150mm;border-radius:3mm}
</style></head><body>${enTete(s)}${corpsLettre(s)}${photo}</body></html>`;
}

// Une « imprimante » qui ne sort pas de papier (fichier PDF, OneNote, fax…) : avec elle, l'impression « réussit »
// sans feuille, et les personnages seraient libérés pour rien. On la traite comme une imprimante absente.
const VIRTUELLES = /(print to pdf|adobe pdf|foxit|nitro pdf|imprimer au format pdf|microsoft xps|xps document|onenote|\bfax\b|pdf ?creator|pdf24|cutepdf|bullzip|send to|envoyer vers)/i;
function imprimanteVirtuelle(nom) { return !nom || VIRTUELLES.test(String(nom)); }
// L'imprimante à utiliser : celle par défaut si c'est une vraie, sinon la première vraie imprimante de la liste.
// (Sous Windows, l'imprimante par défaut se règle compte par compte : dans la session de l'enfant, c'est souvent
// encore « Microsoft Print to PDF », même quand la vraie imprimante est installée.)
// voulue : un bout du nom choisi par le parent dans surprise.json (« imprimante »), prioritaire s'il existe.
// Sinon : la vraie imprimante par défaut, puis une imprimante d'une marque connue (une vieille imprimante sur LPT1
// restée installée ne passe pas devant), puis la première vraie.
const MARQUES = /\b(hp|canon|epson|brother|samsung|lexmark|xerox|kyocera|ricoh|oki|dell|konica|sharp|pantum)\b/i;
function choisirImprimante(liste, voulue) {
  const l = (Array.isArray(liste) ? liste : []).filter((p) => p && p.name && !imprimanteVirtuelle(p.name) && !imprimanteVirtuelle(p.displayName || p.name));
  const v = String(voulue || '').trim().toLowerCase();
  const nom = (p) => (p.name + ' ' + (p.displayName || '')).toLowerCase();
  return (v && l.find((p) => nom(p).includes(v))) || l.find((p) => p.isDefault) || l.find((p) => MARQUES.test(nom(p))) || l[0] || null;
}

module.exports = { imprimanteVirtuelle, choisirImprimante, normaliser, active, jourLocal, dossierPour, charger, corpsLettre, enTete, lettreA4, DEFAUTS };
