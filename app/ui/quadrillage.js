'use strict';
/* global S, A, SAISIES, F, render, toast, esc, entete */
// DESSINER AU QUADRILLAGE : la technique des cours de dessin. On pose une grille sur un modèle, la même grille
// (vide) sur sa feuille, puis on reproduit case par case. Flocon prépare le modèle quadrillé et la grille vide
// à imprimer, aide à se concentrer sur une case à la fois, puis range la photo du dessin à côté du modèle.
// Flocon ne dessine rien à sa place.

// ---------- Fonctions d'impression réutilisables (aussi par Ma BD) ----------
// Une grille en SVG, à la taille physique demandée (mm). Le cadre (largeurMm × hauteurMm) comprend les repères
// (lettres en haut, chiffres à gauche) ; les cases sont carrées et centrées dedans.
const QD_MARGE = 5; // mm réservés aux repères
const qdLettre = (i) => (i < 26 ? String.fromCharCode(65 + i) : 'A' + String.fromCharCode(65 + i - 26));
function qdGeometrie(o) {
  const cols = Math.max(1, Math.round(o.colonnes || 4)), rows = Math.max(1, Math.round(o.lignes || 4));
  const L = Math.max(20, Number(o.largeurMm) || 180), H = Math.max(20, Number(o.hauteurMm) || 180);
  const cell = Math.min((L - QD_MARGE) / cols, (H - QD_MARGE) / rows);
  const gw = cell * cols, gh = cell * rows;
  return { cols, rows, L, H, cell, gw, gh, x0: QD_MARGE + (L - QD_MARGE - gw) / 2, y0: QD_MARGE + (H - QD_MARGE - gh) / 2 };
}
function qdSvg(g, interieur, trait) {
  const f = (n) => Math.round(n * 1000) / 1000;
  const taille = f(Math.min(g.cell * 0.42, 4));
  let l = '';
  for (let c = 0; c <= g.cols; c++) l += `<line x1="${f(g.x0 + c * g.cell)}" y1="${f(g.y0)}" x2="${f(g.x0 + c * g.cell)}" y2="${f(g.y0 + g.gh)}"/>`;
  for (let r = 0; r <= g.rows; r++) l += `<line x1="${f(g.x0)}" y1="${f(g.y0 + r * g.cell)}" x2="${f(g.x0 + g.gw)}" y2="${f(g.y0 + r * g.cell)}"/>`;
  let rep = '';
  for (let c = 0; c < g.cols; c++) rep += `<text x="${f(g.x0 + (c + 0.5) * g.cell)}" y="${f(g.y0 - 1.2)}" text-anchor="middle">${qdLettre(c)}</text>`;
  for (let r = 0; r < g.rows; r++) rep += `<text x="${f(g.x0 - 1.2)}" y="${f(g.y0 + (r + 0.5) * g.cell + taille * 0.35)}" text-anchor="end">${r + 1}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(g.L)}mm" height="${f(g.H)}mm" viewBox="0 0 ${f(g.L)} ${f(g.H)}" style="display:block">
    ${interieur}<g fill="none" stroke="${trait.couleur}" stroke-width="${trait.epaisseur}" stroke-linecap="square">${l}</g>
    <g fill="${trait.reperes}" font-family="Arial,sans-serif" font-weight="700" font-size="${taille}">${rep}</g></svg>`;
}
// Le modèle (image src, contenu sans déformation dans la grille), sa grille et ses repères.
function qdModeleHtml(src, o) {
  const g = qdGeometrie(o || {});
  const filtre = o && o.noirEtBlanc ? `<filter id="qd-nb"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.35" intercept="-0.12"/><feFuncG type="linear" slope="1.35" intercept="-0.12"/><feFuncB type="linear" slope="1.35" intercept="-0.12"/></feComponentTransfer></filter>` : '';
  const img = `<defs>${filtre}</defs><rect x="${g.x0}" y="${g.y0}" width="${g.gw}" height="${g.gh}" fill="#fff"/><image href="${esc(src)}" x="${g.x0}" y="${g.y0}" width="${g.gw}" height="${g.gh}" preserveAspectRatio="xMidYMid meet" ${filtre ? 'filter="url(#qd-nb)"' : ''}/>`;
  return `<div class="qd-impr" style="width:${g.L}mm;height:${g.H}mm;break-inside:avoid">${qdSvg(g, img, { couleur: 'rgba(20,40,120,.75)', epaisseur: 0.35, reperes: '#14287a' })}</div>`;
}
// La grille vide, au trait léger pour être gommée après.
function qdGrilleVideHtml(o) {
  const g = qdGeometrie(o || {});
  return `<div class="qd-impr" style="width:${g.L}mm;height:${g.H}mm;break-inside:avoid">${qdSvg(g, '', { couleur: '#b9b9b9', epaisseur: 0.2, reperes: '#9a9a9a' })}</div>`;
}
// Le bon nombre de colonnes et de lignes pour une image (largeur × hauteur en pixels) : le côté le plus long a « n » cases.
function qdDimensions(largeur, hauteur, n) { const r = largeur / hauteur; return r >= 1 ? { colonnes: n, lignes: Math.max(2, Math.round(n / r)) } : { lignes: n, colonnes: Math.max(2, Math.round(n * r)) }; }
window.qdDimensions = qdDimensions;
window.qdModeleHtml = qdModeleHtml;
window.qdGrilleVideHtml = qdGrilleVideHtml;

// ---------- Réglages ----------
const QD_NIVEAUX = [['facile', 'Facile', 4], ['moyen', 'Moyen', 6], ['difficile', 'Difficile', 8], ['champion', 'Champion', 10]];
// Tailles d'arrivée : la feuille entière (A4), ou une case de ses planches de BD (A4, marges 12 mm, espaces 6 mm).
// 6 cases : 2 × 3 → 90 × 87 mm ; 4 cases : 2 × 2 → 90 × 133,5 mm ; 1 grande case : 186 × 273 mm. On garde 2 mm pour le trait de la case.
const QD_TAILLES = {
  feuille: { nom: 'Ma feuille A4', L: 186, H: 250 },
  petit: { nom: 'Case de BD : petite (6 cases)', L: 88, H: 85 },
  moyen: { nom: 'Case de BD : moyenne (4 cases)', L: 88, H: 131.5 },
  grand: { nom: 'Case de BD : la grande case', L: 184, H: 271 }
};
const QD_METHODE = [
  ['Prépare ta feuille', 'Trace la grille au crayon léger (ou imprime la grille vide). Même nombre de cases que le modèle.'],
  ['Une case facile d’abord', 'Choisis une case avec un trait bien visible. Regarde où le trait entre et où il sort de la case.'],
  ['Case par case', 'Dessine seulement ce que tu vois dans la case. Oublie le reste du dessin, c’est le secret !'],
  ['Gomme et colorie', 'Quand tout est là, gomme la grille, repasse tes traits et ajoute tes couleurs.']
];

const QD = { sources: null, charge: false, modele: null, modeleNom: '', cam: null, photo: null, comparaison: null };

function qdDims() { // colonnes et lignes d'après la forme du modèle : le côté le plus long a « n » cases
  const n = (QD_NIVEAUX.find((x) => x[0] === (S.vue.niveau || 'moyen')) || QD_NIVEAUX[1])[2];
  const m = QD.modele; if (!m) return { cols: n, rows: n };
  const d = qdDimensions(m.width, m.height, n); return { cols: d.colonnes, rows: d.lignes };
}
// Le modèle recadré pile au format de la grille (des cases carrées), éventuellement en noir et blanc aux contours renforcés.
function qdModeleTraite() {
  const { cols, rows } = qdDims(); const m = QD.modele;
  const cle = [cols, rows, !!S.vue.nb, QD.modeleNom].join('|'); if (QD.cacheCle === cle) return QD.cache;
  const r = cols / rows; let sw = m.width, sh = m.height;
  if (sw / sh > r) sw = sh * r; else sh = sw / r;
  const W = Math.round(Math.min(1400, sw)), H = Math.round(W / r);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(m, (m.width - sw) / 2, (m.height - sh) / 2, sw, sh, 0, 0, W, H);
  if (S.vue.nb) {
    const im = x.getImageData(0, 0, W, H); const d = im.data; const L = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    for (let y = 0; y < H; y++) for (let k = 0; k < W; k++) {
      const i = y * W + k; let g = 0;
      if (k > 0 && k < W - 1 && y > 0 && y < H - 1) {
        const gx = -L[i - W - 1] - 2 * L[i - 1] - L[i + W - 1] + L[i - W + 1] + 2 * L[i + 1] + L[i + W + 1];
        const gy = -L[i - W - 1] - 2 * L[i - W] - L[i - W + 1] + L[i + W - 1] + 2 * L[i + W] + L[i + W + 1];
        g = Math.sqrt(gx * gx + gy * gy);
      }
      const v = Math.max(0, Math.min(255, (L[i] - 128) * 1.15 + 140 - g * 0.9));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
    }
    x.putImageData(im, 0, 0);
  }
  QD.cacheCle = cle; QD.cache = c; return c;
}

// ---------- Vues ----------
function vueQuadrillage() {
  const v = S.vue;
  if (QD.comparaison) return vueQdComparaison();
  if (QD.cam) return vueQdCamera();
  if (!QD.modele) return vueQdAccueil();
  if (v.qdCase !== undefined) return vueQdCase();
  return vueQdReglages();
}
function qdMethodeHtml() {
  return `<ol class="qd-methode">${QD_METHODE.map(([t, d], i) => `<li><b>${i + 1}. ${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol>`;
}
function vueQdAccueil() {
  const s = QD.sources; const onglet = S.vue.qdSource || 'creations';
  const groupes = s ? [['creations', 'Mes dessins', s.creations], ['photos', 'Mes photos', s.photos], ['decors', 'Les décors de Flocon', s.decors], ['personnages', 'Les personnages de Flocon', s.personnages]].filter((g) => g[0] !== 'personnages' || g[2].length) : [];
  const liste = (groupes.find((g) => g[0] === onglet) || groupes[0] || [null, '', []])[2];
  return `<div class="section qd" id="qd-accueil">${entete('Dessiner au quadrillage')}
    <div class="panneau qd-intro"><div><h3>La technique des grands dessinateurs</h3>
      <p class="muet" style="margin:4px 0 0">On pose une grille sur un modèle, la même sur ta feuille, et on reproduit case par case. C’est toi qui dessines : Flocon prépare juste les grilles.</p></div>${qdMethodeHtml()}</div>
    <div class="panneau"><h3>1. Choisis ton modèle</h3>
      ${s ? `<div class="onglets-outil">${groupes.map(([k, nom, l]) => `<button class="${k === onglet ? 'on' : ''}" data-a="qdSource" data-s="${k}">${esc(nom)} (${l.length})</button>`).join('')}</div>
      <div class="choix-photos qd-choix">${liste.map((f) => `<button data-a="qdChoisir" data-c="${esc(f.chemin || '')}" data-u="${esc(f.url)}" data-n="${esc(f.nom || '')}" title="${esc(f.nom || '')}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('') || '<p class="muet">Rien ici pour l’instant.</p>'}</div>` : '<p class="muet">Je cherche tes images…</p>'}
    </div></div>
    <div class="panneau"><h3>Ou juste une grille vide</h3>
      <p class="muet" style="margin:4px 0 8px">Pour dessiner ce que tu veux, d’après un livre, une carte ou un objet posé devant toi.</p>
      <div class="rang wrap">${QD_NIVEAUX.map(([k, nom, n]) => `<button class="btn doux" data-a="qdGrilleVide" data-n="${n}">🖨 ${nom} · ${n} cases</button>`).join('')}</div></div>`;
}
function vueQdReglages() {
  const v = S.vue; const { cols, rows } = qdDims(); const t = QD_TAILLES[v.taille || 'feuille'];
  return `<div class="section qd">${entete('Dessiner au quadrillage', `<button class="btn doux petit" data-a="qdAutre">Changer de modèle</button>`)}
    <div class="qd-grand">
      <div class="panneau qd-apercu"><canvas id="qd-apercu" title="Touche une case pour la voir en grand"></canvas>
        <p class="muet" style="margin:6px 0 0;font-size:var(--t-s)">${cols} × ${rows} cases, de A1 à ${qdLettre(cols - 1)}${rows}. Touche une case pour la voir en grand.</p></div>
      <div class="panneau qd-reglages">
        <b>Combien de cases ?</b>
        <div class="rang wrap">${QD_NIVEAUX.map(([k, nom, n]) => `<button class="puce ${(v.niveau || 'moyen') === k ? 'on' : ''}" data-a="qdNiveau" data-n="${k}">${nom} · ${n}</button>`).join('')}</div>
        <button class="puce ${v.nb ? 'on' : ''}" data-a="qdNb">Modèle en noir et blanc (les contours ressortent)</button>
        <b>Ma feuille d’arrivée</b>
        <div class="rang wrap"><button class="puce ${!v.grand ? 'on' : ''}" data-a="qdGrand" data-g="0">Même taille que le modèle</button><button class="puce ${v.grand ? 'on' : ''}" data-a="qdGrand" data-g="1">Plus grand (× 1,5)</button></div>
        <b>Où je dessine ?</b>
        <div class="rang wrap">${Object.entries(QD_TAILLES).map(([k, x]) => `<button class="puce ${(v.taille || 'feuille') === k ? 'on' : ''}" data-a="qdTaille" data-t="${k}">${esc(x.nom)}</button>`).join('')}</div>
        <p class="muet" style="margin:0;font-size:var(--t-s)">${v.taille && v.taille !== 'feuille' ? `La grille vide tiendra pile dans une case de tes planches de BD imprimées (${String(t.L).replace('.', ',')} × ${String(t.H).replace('.', ',')} mm).` : 'Page 1 : le modèle quadrillé. Page 2 : la grille vide, au trait léger pour la gommer après.'}</p>
        <div class="rang wrap"><button class="btn" data-a="qdImprimer">🖨 Imprimer le modèle et la grille</button><button class="btn doux" data-a="qdCase" data-i="0">🔍 Une case à la fois</button></div>
        <button class="btn doux" data-a="qdCam">📷 J’ai fini : je prends mon dessin en photo</button>
        <details class="qd-rappel"><summary>La méthode</summary>${qdMethodeHtml()}</details>
      </div></div></div>`;
}
function vueQdCase() {
  const { cols, rows } = qdDims(); const i = Math.max(0, Math.min(cols * rows - 1, S.vue.qdCase));
  const nom = qdLettre(i % cols) + (Math.floor(i / cols) + 1);
  return `<div class="section qd">${entete('Une case à la fois')}
    <div class="qd-grand">
      <div class="panneau qd-zoom"><div class="qd-nomcase">Case ${nom}</div><canvas id="qd-zoom"></canvas>
        <p class="muet" style="margin:6px 0 0">Dessine seulement ce que tu vois ici : où le trait entre, où il sort, s’il coupe le milieu.</p></div>
      <div class="panneau qd-reglages"><canvas id="qd-carte" title="Touche une autre case"></canvas>
        <div class="rang"><button class="btn doux" data-a="qdCase" data-i="${i - 1}" ${i === 0 ? 'disabled' : ''}>‹ Case précédente</button><button class="btn" data-a="qdCase" data-i="${i + 1}" ${i === cols * rows - 1 ? 'disabled' : ''}>Case suivante ›</button></div>
        <p class="muet" style="margin:0;font-size:var(--t-s)">Les flèches du clavier marchent aussi. Case ${i + 1} sur ${cols * rows}.</p>
        <button class="btn doux" data-a="qdFinCase">Revoir tout le modèle</button></div></div></div>`;
}
function vueQdCamera() {
  return `<div class="section qd">${entete('Mon dessin en photo')}
    <div class="panneau" style="align-items:center;text-align:center"><p class="muet" style="margin:0 0 8px">Pose ton dessin bien à plat, sous la lumière, et remplis le cadre avec ta feuille.</p>
      <div class="qd-camera"><video id="qd-video" muted playsinline></video><div class="qd-compte" id="qd-compte"></div></div>
      <div class="rang" style="justify-content:center;margin-top:10px"><button class="btn" data-a="qdClic">📷 Prendre la photo</button><button class="btn doux" data-a="qdCamFermer">Annuler</button></div></div></div>`;
}
function vueQdComparaison() {
  return `<div class="section qd">${entete('Le modèle et mon dessin')}
    <div class="panneau" style="align-items:center;text-align:center"><img class="qd-compare" src="${QD.comparaison.url}" alt="Le modèle à gauche, mon dessin à droite">
      <p style="margin:10px 0 0"><b>Les voilà côte à côte, dans ta galerie.</b></p>
      <p class="muet" style="margin:4px 0 0">Qu’est-ce qui te plaît le plus dans ton dessin ? Ce que tu as changé, c’est ta patte à toi.</p>
      <div class="rang" style="justify-content:center;margin-top:10px"><button class="btn doux" data-a="qdApresPhoto">Revenir au modèle</button><button class="btn" data-a="qdAutre">Un autre modèle</button></div></div></div>`;
}

// ---------- Dessins sur les toiles (après chaque rendu) ----------
function qdDessinerGrille(x, W, H, cols, rows, surligne) {
  const cw = W / cols, ch = H / rows;
  x.strokeStyle = 'rgba(20,40,120,.75)'; x.lineWidth = Math.max(1, W / 600);
  for (let c = 0; c <= cols; c++) { x.beginPath(); x.moveTo(c * cw, 0); x.lineTo(c * cw, H); x.stroke(); }
  for (let r = 0; r <= rows; r++) { x.beginPath(); x.moveTo(0, r * ch); x.lineTo(W, r * ch); x.stroke(); }
  if (surligne !== undefined) { x.strokeStyle = '#E0457B'; x.lineWidth = Math.max(3, W / 150); x.strokeRect((surligne % cols) * cw, Math.floor(surligne / cols) * ch, cw, ch); }
}
function qdToileAvecReperes(id, largeur, surligne) {
  const t = document.getElementById(id); if (!t || !QD.modele) return;
  const m = qdModeleTraite(); const { cols, rows } = qdDims(); const marge = Math.round(largeur * 0.06);
  const k = (largeur - marge) / m.width; const W = largeur, H = Math.round(m.height * k) + marge;
  const cle = [W, H, surligne, QD.cacheCle].join('|'); if (t.dataset.cle === cle) return; t.dataset.cle = cle;
  t.width = W; t.height = H; const x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.save(); x.translate(marge, marge); x.drawImage(m, 0, 0, W - marge, H - marge); qdDessinerGrille(x, W - marge, H - marge, cols, rows, surligne); x.restore();
  x.fillStyle = '#14287a'; x.font = `700 ${Math.round(marge * 0.55)}px Outfit, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const cw = (W - marge) / cols, ch = (H - marge) / rows;
  for (let c = 0; c < cols; c++) x.fillText(qdLettre(c), marge + (c + 0.5) * cw, marge / 2);
  for (let r = 0; r < rows; r++) x.fillText(String(r + 1), marge / 2, marge + (r + 0.5) * ch);
  t.qdGeo = { marge, cw, ch, cols, rows };
}
function qdDessiner() {
  if (!(S.vue && S.vue.ref === 'quadrillage') || !QD.modele) return;
  qdToileAvecReperes('qd-apercu', 900);
  if (S.vue.qdCase !== undefined) qdToileAvecReperes('qd-carte', 480, S.vue.qdCase);
  const z = document.getElementById('qd-zoom');
  if (z) {
    const m = qdModeleTraite(); const { cols, rows } = qdDims(); const i = S.vue.qdCase; const cle = [i, QD.cacheCle].join('|');
    if (z.dataset.cle !== cle) {
      z.dataset.cle = cle; const cw = m.width / cols, ch = m.height / rows; const T = 720; z.width = T; z.height = Math.round(T * ch / cw);
      const x = z.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, z.width, z.height);
      x.drawImage(m, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch, 0, 0, z.width, z.height);
      x.strokeStyle = 'rgba(20,40,120,.8)'; x.lineWidth = 6; x.strokeRect(3, 3, z.width - 6, z.height - 6);
      // Repères au milieu de chaque bord : aide à voir où le trait entre et sort.
      x.fillStyle = 'rgba(20,40,120,.5)'; [[z.width / 2, 3], [z.width / 2, z.height - 3], [3, z.height / 2], [z.width - 3, z.height / 2]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 7, 0, Math.PI * 2); x.fill(); });
    }
  }
}
function qdCaseCliquee(e, id) {
  const t = e.target.closest && e.target.closest('#' + id); if (!t || !t.qdGeo) return false;
  const r = t.getBoundingClientRect(); const g = t.qdGeo; const k = t.width / r.width;
  const px = (e.clientX - r.left) * k - g.marge, py = (e.clientY - r.top) * k - g.marge; if (px < 0 || py < 0) return true;
  const c = Math.floor(px / g.cw), l = Math.floor(py / g.ch); if (c >= g.cols || l >= g.rows) return true;
  S.vue.qdCase = l * g.cols + c; render(); return true;
}
document.addEventListener('click', (e) => { if (S && S.vue && S.vue.ref === 'quadrillage') { if (!qdCaseCliquee(e, 'qd-apercu')) qdCaseCliquee(e, 'qd-carte'); } });
document.addEventListener('keydown', (e) => {
  if (!(S && S.vue && S.vue.ref === 'quadrillage' && S.vue.qdCase !== undefined) || e.ctrlKey || e.altKey) return;
  const { cols, rows } = qdDims(); const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (!d) return;
  const n = S.vue.qdCase + d; if (n < 0 || n >= cols * rows) return; e.preventDefault(); S.vue.qdCase = n; render();
});

// ---------- Sources ----------
async function qdPersonnages() { // facultatif : img/personnages/index.json, [{ id, nom, poses: [{ fichier, nom }] }]
  try {
    const r = await fetch('img/personnages/index.json'); if (!r.ok) return [];
    const l = await r.json(); if (!Array.isArray(l)) return [];
    return l.flatMap((p) => (p.poses || []).flatMap((x) => (x.contour ? [x, Object.assign({}, x, { fichier: x.contour, nom: (x.nom || '') + ' (contour)' })] : [x])).map((x) => ({ url: 'img/personnages/' + x.fichier, nom: (p.nom || '') + (x.nom ? ' · ' + x.nom : ''), interne: true })));
  } catch (e) { return []; }
}
async function qdChargerSources() {
  if (QD.charge) return; QD.charge = true;
  const [cr, ph, de, pe] = await Promise.all([F.creations().catch(() => []), F.photos().catch(() => []), F.animDecors().catch(() => []), qdPersonnages()]);
  QD.sources = { creations: (cr || []).filter((f) => f.type === 'image'), photos: ph || [], decors: (de || []).filter((f) => f.origine === 'flocon'), personnages: pe };
  if (S.vue && S.vue.ref === 'quadrillage' && !S.vue.qdSource) S.vue.qdSource = QD.sources.creations.length ? 'creations' : 'decors';
  render();
}
async function qdOuvrirImage(chemin, url) {
  let bmp = null;
  try {
    if (chemin) { const r = await F.lireOctets(chemin); if (r) bmp = await createImageBitmap(new Blob([r instanceof Uint8Array ? r : new Uint8Array(r)])); }
    if (!bmp && url) { const im = new Image(); im.src = url; await im.decode(); bmp = im; }
  } catch (e) { bmp = null; }
  return bmp;
}

// ---------- Caméra ----------
async function qdCamDemarrer() {
  if (!QD.cam || QD.cam.flux || QD.cam.demarre) return; QD.cam.demarre = true;
  try { QD.cam.flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 } } }); } catch (e) { toast('Je ne trouve pas de caméra.'); QD.cam = null; render(); return; }
  if (!QD.cam) return;
  const v = document.getElementById('qd-video'); if (v) { v.srcObject = QD.cam.flux; v.play().catch(() => {}); }
}
function qdCamCouper() { if (QD.cam && QD.cam.flux) QD.cam.flux.getTracks().forEach((t) => t.stop()); QD.cam = null; }
// Pas de crochet après rendu dans app.js : on surveille le DOM (toiles, caméra, sources).
new MutationObserver(() => {
  if (!(S && S.vue && S.vue.ref === 'quadrillage')) { if (QD.cam) qdCamCouper(); return; }
  if (document.getElementById('qd-accueil') && !QD.charge) qdChargerSources();
  const v = document.getElementById('qd-video');
  if (v && QD.cam) { if (QD.cam.flux && v.srcObject !== QD.cam.flux) { v.srcObject = QD.cam.flux; v.play().catch(() => {}); } else if (!QD.cam.flux) qdCamDemarrer(); }
  else if (!v && QD.cam && QD.cam.flux) qdCamCouper();
  qdDessiner();
}).observe(document.documentElement, { childList: true, subtree: true });

// La photo de son dessin, puis le modèle et le dessin côte à côte, rangés dans sa galerie. Pas de note.
async function qdComposer(photo) {
  const m = qdModeleTraite(); const H = 900; const k1 = H / m.height, k2 = H / photo.height;
  const w1 = Math.round(m.width * k1), w2 = Math.round(photo.width * k2), g = 40, haut = 70;
  const c = document.createElement('canvas'); c.width = w1 + w2 + g * 3; c.height = H + haut + g; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(m, g, haut, w1, H); x.drawImage(photo, g * 2 + w1, haut, w2, H);
  x.fillStyle = '#1b2a4a'; x.font = '700 34px Outfit, Arial, sans-serif'; x.textAlign = 'center';
  x.fillText('Le modèle', g + w1 / 2, 48); x.fillText('Mon dessin', g * 2 + w1 + w2 / 2, 48);
  return c;
}

// ---------- Actions ----------
const qdJour = () => new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
Object.assign(A, {
  qdSource: (d) => { S.vue.qdSource = d.s; render(); },
  qdChoisir: async (d) => {
    const bmp = await qdOuvrirImage(d.c, d.u); if (!bmp) { toast('Je n’arrive pas à ouvrir cette image.'); return; }
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    QD.modele = c; QD.modeleNom = d.n || 'Mon modèle'; QD.cacheCle = null; delete S.vue.qdCase; render();
  },
  qdAutre: () => { QD.modele = null; QD.comparaison = null; QD.cacheCle = null; delete S.vue.qdCase; render(); },
  qdNiveau: (d) => { S.vue.niveau = d.n; render(); },
  qdNb: () => { S.vue.nb = !S.vue.nb; render(); },
  qdGrand: (d) => { S.vue.grand = d.g === '1'; render(); },
  qdTaille: (d) => { S.vue.taille = d.t; render(); },
  qdCase: (d) => { const { cols, rows } = qdDims(); S.vue.qdCase = Math.max(0, Math.min(cols * rows - 1, Number(d.i))); render(); },
  qdFinCase: () => { delete S.vue.qdCase; render(); },
  qdImprimer: async () => {
    const { cols, rows } = qdDims(); const v = S.vue; const t = QD_TAILLES[v.taille || 'feuille'];
    // Taille d'arrivée (page 2) ; le modèle (page 1) est 1,5 fois plus petit si « plus grand » est choisi.
    const k = v.grand ? 1 / 1.5 : 1;
    const src = qdModeleTraite().toDataURL('image/jpeg', 0.92);
    const titre = (QD.modeleNom || 'Mon modèle').replace(/\.[a-z0-9]+$/i, '');
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0;font-family:Arial,sans-serif;color:#1b2a4a}
      .page{width:210mm;height:297mm;box-sizing:border-box;padding:12mm;page-break-after:always;display:flex;flex-direction:column;align-items:center;gap:4mm}
      h1{font-size:14pt;margin:0}.pied{font-size:10pt;color:#777;margin-top:auto}</style></head><body>
      <div class="page"><h1>Mon modèle : ${esc(titre)} · ${cols} × ${rows} cases</h1>${qdModeleHtml(src, { colonnes: cols, lignes: rows, largeurMm: t.L * k, hauteurMm: Math.min(t.H, 255) * k })}
        <div class="pied">Reproduis case par case sur la grille vide. Commence par une case facile !</div></div>
      <div class="page"><h1>Ma grille · ${cols} × ${rows} cases</h1>${qdGrilleVideHtml({ colonnes: cols, lignes: rows, largeurMm: t.L, hauteurMm: Math.min(t.H, 255) })}
        <div class="pied">Traits légers : gomme-les quand ton dessin est fini. Dessiné par : ______________________</div></div></body></html>`;
    const r = await F.fairePdf('Quadrillage ' + titre, html, { imprimer: true });
    toast(r && r.ok ? 'La fenêtre de l’imprimante s’ouvre. Le modèle et la grille sont aussi dans ta galerie, en PDF.' : 'Je n’ai pas pu préparer l’impression.', 6000);
  },
  qdGrilleVide: async (d) => {
    const t = QD_TAILLES.feuille; const n = Math.max(2, Number(d.n) || 8);
    const H = Math.min(t.H, 255); const lignes = Math.max(2, Math.round(n * H / t.L));
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0;font-family:Arial,sans-serif;color:#1b2a4a}
      .page{width:210mm;height:297mm;box-sizing:border-box;padding:12mm;display:flex;flex-direction:column;align-items:center;gap:4mm}
      h1{font-size:14pt;margin:0}.pied{font-size:10pt;color:#777;margin-top:auto}</style></head><body>
      <div class="page"><h1>Ma grille · ${n} × ${lignes} cases</h1>${qdGrilleVideHtml({ colonnes: n, lignes, largeurMm: t.L, hauteurMm: H })}
        <div class="pied">Traits légers : gomme-les quand ton dessin est fini. Dessiné par : ______________________</div></div></body></html>`;
    const r = await F.fairePdf('Grille vide ' + n + ' cases', html, { imprimer: true });
    toast(r && r.ok ? 'La fenêtre de l’imprimante s’ouvre. La grille est aussi dans ta galerie, en PDF.' : 'Je n’ai pas pu préparer l’impression.', 6000);
  },
  qdCam: () => { QD.cam = {}; render(); },
  qdCamFermer: () => { qdCamCouper(); render(); },
  qdClic: async () => {
    const v = document.getElementById('qd-video'); if (!v || v.readyState < 2) return;
    for (let i = 3; i > 0; i--) { const el = document.getElementById('qd-compte'); if (el) { el.textContent = i; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat'); } await new Promise((ok) => setTimeout(ok, 800)); }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    qdCamCouper();
    const b1 = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
    await F.creationPhoto('Mon dessin au quadrillage ' + qdJour(), new Uint8Array(await b1.arrayBuffer()), 'jpg');
    const comp = await qdComposer(c);
    const b2 = await new Promise((ok) => comp.toBlob(ok, 'image/jpeg', 0.9));
    const r = await F.creationPhoto('Modèle et mon dessin ' + qdJour(), new Uint8Array(await b2.arrayBuffer()), 'jpg');
    QD.comparaison = { url: comp.toDataURL('image/jpeg', 0.85), ok: !!(r && r.ok) }; render();
  },
  qdApresPhoto: () => { QD.comparaison = null; render(); }
});
// Retour : on remonte d'un cran (case → réglages → modèles) avant de quitter l'outil.
const qdFermerVueAvant = A.fermerVue;
A.fermerVue = (d) => {
  if (S.vue && S.vue.ref === 'quadrillage') {
    if (QD.cam) { qdCamCouper(); render(); return; }
    if (QD.comparaison) { QD.comparaison = null; render(); return; }
    if (S.vue.qdCase !== undefined) { delete S.vue.qdCase; render(); return; }
    if (QD.modele) { A.qdAutre(); return; }
    QD.charge = false; QD.sources = null;
  }
  return qdFermerVueAvant(d);
};

(() => { const st = document.createElement('style'); st.textContent = `
.qd .qd-intro{display:grid;grid-template-columns:1fr 1.4fr;gap:var(--e-4);align-items:start}
.qd-methode{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:var(--e-2)}
.qd-methode li{background:var(--accent-pale);border-radius:var(--r-m);padding:var(--e-2) var(--e-3);display:flex;flex-direction:column;gap:2px;font-size:var(--t-s)}
.qd-methode li b{color:var(--accent);font-size:var(--t-m)}
.qd-choix{max-height:340px}
.qd-grand{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,1fr);gap:var(--e-4);align-items:start}
.qd-apercu canvas,.qd-reglages canvas{width:100%;height:auto;display:block;border-radius:var(--r-s);cursor:pointer;background:var(--surface-pleine)}
.qd-reglages{display:flex;flex-direction:column;gap:var(--e-3)}
.qd-zoom{align-items:center;text-align:center}
.qd-zoom canvas{width:min(100%,460px);height:auto;max-height:44vh;object-fit:contain;display:block;margin:0 auto;border-radius:var(--r-s);background:var(--surface-pleine)}
.qd-nomcase{font:800 30px Outfit,sans-serif;color:var(--accent);margin-bottom:var(--e-2)}
.qd-rappel summary{cursor:pointer;font-weight:700}.qd-rappel .qd-methode{margin-top:var(--e-2)}
.qd-camera{position:relative;width:min(100%,640px);aspect-ratio:4/3;background:#111;border-radius:var(--r-m);overflow:hidden}
.qd-camera video{width:100%;height:100%;object-fit:cover}
.qd-compte{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 120px Outfit,sans-serif;color:#fff;text-shadow:0 4px 20px rgba(0,0,0,.5);pointer-events:none}
.qd-compare{max-width:100%;max-height:56vh;border-radius:var(--r-m);box-shadow:var(--ombre-l)}
@media (max-width:900px){.qd-grand,.qd .qd-intro{grid-template-columns:1fr}}`; document.head.appendChild(st); })();
