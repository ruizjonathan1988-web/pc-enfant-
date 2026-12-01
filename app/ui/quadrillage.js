'use strict';
/* global S, A, F, render, toast, esc, barreOutil */
// DESSINER AU QUADRILLAGE : la technique des cours de dessin. On pose une grille sur un modèle, la même grille
// (vide) sur sa feuille, puis on reproduit case par case. Flocon ne dessine rien à sa place : il prépare le modèle
// quadrillé et la grille vide à imprimer, aide à regarder une case à la fois, puis range la photo du dessin
// à côté du modèle.
// Parcours en 3 étapes : 1. je choisis (un modèle, ou une grille vide) · 2. je règle · 3. j'imprime.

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
  // Un liseré blanc sous les traits du modèle : la grille reste visible même sur une photo sombre.
  const liser = trait.liser ? `<g fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="${trait.epaisseur * 2.4}" stroke-linecap="square">${l}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(g.L)}mm" height="${f(g.H)}mm" viewBox="0 0 ${f(g.L)} ${f(g.H)}" style="display:block">
    ${interieur}${liser}<g fill="none" stroke="${trait.couleur}" stroke-width="${trait.epaisseur}" stroke-linecap="square">${l}</g>
    <g fill="${trait.reperes}" font-family="Arial,sans-serif" font-weight="700" font-size="${taille}">${rep}</g></svg>`;
}
// Le modèle (image src, contenu sans déformation dans la grille), sa grille et ses repères.
function qdModeleHtml(src, o) {
  const g = qdGeometrie(o || {});
  const filtre = o && o.noirEtBlanc ? `<filter id="qd-nb"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.35" intercept="-0.12"/><feFuncG type="linear" slope="1.35" intercept="-0.12"/><feFuncB type="linear" slope="1.35" intercept="-0.12"/></feComponentTransfer></filter>` : '';
  const img = `<defs>${filtre}</defs><rect x="${g.x0}" y="${g.y0}" width="${g.gw}" height="${g.gh}" fill="#fff"/><image href="${esc(src)}" x="${g.x0}" y="${g.y0}" width="${g.gw}" height="${g.gh}" preserveAspectRatio="xMidYMid meet" ${filtre ? 'filter="url(#qd-nb)"' : ''}/>`;
  return `<div class="qd-impr" style="width:${g.L}mm;height:${g.H}mm;break-inside:avoid">${qdSvg(g, img, { couleur: 'rgba(20,40,120,.7)', epaisseur: 0.3, reperes: '#14287a', liser: true })}</div>`;
}
// La grille vide, au trait léger pour être gommée après ; les repères restent bien lisibles.
function qdGrilleVideHtml(o) {
  const g = qdGeometrie(o || {});
  return `<div class="qd-impr" style="width:${g.L}mm;height:${g.H}mm;break-inside:avoid">${qdSvg(g, '', { couleur: '#b4b4b4', epaisseur: 0.22, reperes: '#6f6f6f' })}</div>`;
}
// Le bon nombre de colonnes et de lignes pour une image (largeur × hauteur en pixels) : le côté le plus long a « n » cases.
function qdDimensions(largeur, hauteur, n) { const r = largeur / hauteur; return r >= 1 ? { colonnes: n, lignes: Math.max(2, Math.round(n / r)) } : { lignes: n, colonnes: Math.max(2, Math.round(n * r)) }; }
window.qdDimensions = qdDimensions;
window.qdModeleHtml = qdModeleHtml;
window.qdGrilleVideHtml = qdGrilleVideHtml;

// ---------- Réglages ----------
// Nombre de cases sur le grand côté : moins de cases = des cases plus grandes, plus faciles.
const QD_NIVEAUX = [['facile', 'Facile', 4], ['moyen', 'Moyen', 6], ['difficile', 'Difficile', 8], ['fin', 'Très fin', 10]];
// Tailles d'arrivée : la feuille entière (A4), ou une case de ses planches de BD (A4, marges 12 mm, espaces 6 mm).
// 6 cases : 2 × 3 → 90 × 87 mm ; 4 cases : 2 × 2 → 90 × 133,5 mm ; 1 grande case : 186 × 273 mm. On garde 2 mm pour le trait de la case.
const QD_TAILLES = {
  feuille: { nom: 'Feuille A4', L: 186, H: 245 },
  petit: { nom: 'Petite case de BD', L: 88, H: 85 },
  moyen: { nom: 'Moyenne case de BD', L: 88, H: 131.5 },
  grand: { nom: 'Grande case de BD', L: 184, H: 271 }
};
// « Je bloque » : des pistes, pas des réponses.
const QD_PISTES = [
  ['Commence par une case facile', 'Une case avec un trait bien net. Les cases vides ou presque, fais-les tout de suite.'],
  ['Compte les cases', 'Lettre en haut, chiffre à gauche : vérifie que tu es dans la même case sur le modèle et sur ta feuille.'],
  ['Regarde les bords de la case', 'Où le trait entre ? Où il sort ? Pose ces deux points, puis relie-les.'],
  ['Dessine léger', 'Au crayon, sans appuyer : tu pourras gommer et recommencer une case sans abîmer le reste.']
];

const QD = { sources: null, charge: false, modele: null, modeleNom: '', vide: false, cam: null, comparaison: null };

const qdNombre = () => (QD_NIVEAUX.find((x) => x[0] === (S.vue.niveau || 'moyen')) || QD_NIVEAUX[1])[2];
const qdTaille = () => QD_TAILLES[S.vue.taille || 'feuille'] || QD_TAILLES.feuille;
function qdDims() { // colonnes et lignes : le côté le plus long a « n » cases (forme du modèle, ou de la feuille d'arrivée pour une grille vide)
  const n = qdNombre(); const m = QD.modele;
  const d = m ? qdDimensions(m.width, m.height, n) : (QD.vide ? qdDimensions(qdTaille().L, qdTaille().H, n) : { colonnes: n, lignes: n });
  return { cols: d.colonnes, rows: d.lignes };
}
window.qdDims = qdDims;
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
  if (QD.comparaison) return vueQdComparaison();
  if (QD.cam) return vueQdCamera();
  if (!QD.modele && !QD.vide) return vueQdAccueil();
  if (QD.modele && S.vue.qdCase !== undefined) return vueQdCase();
  return vueQdReglages();
}
// La barre commune (titre, Imprimer, Je bloque) et, sous elle, les pistes quand l'enfant les a demandées.
function qdBarre(imprimer) {
  const aide = S.vue.qdAide ? `<div class="panneau qd-aide" id="qd-aide"><div class="qd-aide-tete"><h3>Des pistes pour avancer</h3><button class="btn doux petit" data-a="qdBloque">Fermer</button></div>
    <ol>${QD_PISTES.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol></div>` : '';
  return barreOutil({ lisme: true, titre: 'Dessiner au quadrillage', imprimer: imprimer ? 'qdImprimer' : null, bloque: 'qdBloque' }) + aide;
}
// Le fil des 3 étapes, toujours visible en haut.
function qdEtapes(actives) {
  const e = [['1', 'Je choisis'], ['2', 'Je règle'], ['3', 'J’imprime']];
  return `<ol class="qd-etapes">${e.map(([n, t]) => `<li class="${actives.includes(n) ? 'on' : ''}"><span>${n}</span>${t}</li>`).join('')}</ol>`;
}
function vueQdAccueil() {
  const s = QD.sources; const onglet = S.vue.qdSource || 'creations';
  const groupes = s ? [['creations', 'Mes dessins', s.creations], ['photos', 'Mes photos', s.photos], ['decors', 'Les décors de Flocon', s.decors], ['personnages', 'Les personnages de Flocon', s.personnages]].filter((g) => g[0] !== 'personnages' || g[2].length) : [];
  const liste = (groupes.find((g) => g[0] === onglet) || groupes[0] || [null, '', []])[2];
  const vide = '<button class="qd-tuile-vide" data-a="qdGrilleVide" title="Une grille vide, sans modèle"><i class="qd-mini-grille"></i><b>Grille vide</b></button>';
  return `<div class="section qd" id="qd-accueil">${qdBarre(false)}${qdEtapes(['1'])}
    <div class="panneau"><h3>1. Choisis ton modèle</h3>
      <p class="muet" style="margin:0 0 var(--e-2)">Flocon pose une grille dessus. Tu reproduis le modèle case par case, sur papier, avec ton crayon. La grille vide sert à dessiner d’après un livre ou un objet posé devant toi.</p>
      ${s ? `<div class="onglets-outil">${groupes.map(([k, nom, l]) => `<button class="${k === onglet ? 'on' : ''}" data-a="qdSource" data-s="${k}">${esc(nom)} (${l.length})</button>`).join('')}</div>
      <div class="choix-photos qd-choix">${vide}${liste.map((f) => `<button data-a="qdChoisir" data-c="${esc(f.chemin || '')}" data-u="${esc(f.url)}" data-n="${esc(f.nom || '')}" title="${esc(f.nom || '')}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('')}</div>
      ${liste.length ? '' : '<p class="muet" style="margin:var(--e-2) 0 0">Rien ici pour l’instant : regarde dans un autre onglet.</p>'}` : `<div class="choix-photos qd-choix">${vide}</div><p class="muet">Je cherche tes images…</p>`}
    </div></div>`;
}
function vueQdReglages() {
  const v = S.vue; const { cols, rows } = qdDims(); const t = qdTaille(); const vide = !QD.modele;
  const nomT = (v.taille || 'feuille') === 'feuille' ? 'ta feuille A4' : 'une case de tes planches de BD';
  const imprimer = vide
    ? `<button class="btn" data-a="qdImprimer" data-q="grille">🖨 Imprimer la grille</button>`
    : `<button class="btn" data-a="qdImprimer" data-q="tout">🖨 Le modèle et la grille</button><button class="btn doux" data-a="qdImprimer" data-q="modele">Le modèle seul</button><button class="btn doux" data-a="qdImprimer" data-q="grille">La grille seule</button>`;
  return `<div class="section qd">${qdBarre(true)}${qdEtapes(['1', '2', '3'])}
    <div class="qd-grand">
      <div class="panneau qd-apercu"><canvas id="qd-apercu" ${vide ? '' : 'title="Touche une case pour la voir en grand"'}></canvas>
        <p class="muet" style="margin:6px 0 0;font-size:var(--t-s)">${cols} × ${rows} cases, de A1 à ${qdLettre(cols - 1)}${rows}.${vide ? '' : ' Touche une case pour la voir en grand.'}</p></div>
      <div class="qd-reglages">
        <div class="panneau qd-bloc qd-choisi"><h3>1. ${vide ? 'Une grille vide' : 'Mon modèle'}</h3>${vide ? '' : `<span class="qd-nom">${esc((QD.modeleNom || '').replace(/\.[a-z0-9]+$/i, ''))}</span>`}<button class="btn doux petit" data-a="qdAutre">Changer</button></div>
        <div class="panneau qd-bloc"><h3>2. Règle</h3>
          <b>Combien de cases sur le grand côté ? <span class="muet qd-note">(moins de cases = plus facile)</span></b>
          <div class="rang wrap">${QD_NIVEAUX.map(([k, nom, n]) => `<button class="puce ${(v.niveau || 'moyen') === k ? 'on' : ''}" data-a="qdNiveau" data-n="${k}">${nom} · ${n}</button>`).join('')}</div>
          <b>Où vas-tu dessiner ?</b>
          <div class="rang wrap">${Object.entries(QD_TAILLES).map(([k, x]) => `<button class="puce ${(v.taille || 'feuille') === k ? 'on' : ''}" data-a="qdTaille" data-t="${k}">${esc(x.nom)}</button>`).join('')}</div>
          ${vide ? '' : `<button class="puce qd-puce-nb ${v.nb ? 'on' : ''}" data-a="qdNb">Modèle en noir et blanc (les contours ressortent)</button>`}
        </div>
        <div class="panneau qd-bloc"><h3>3. Imprime</h3>
          <div class="rang wrap">${imprimer}</div>
          <p class="muet qd-note">${vide ? '' : 'Le modèle quadrillé sur une page, la grille vide sur l’autre. '}La grille vide tient dans ${nomT} (${String(t.L).replace('.', ',')} × ${String(t.H).replace('.', ',')} mm), au trait léger pour la gommer après.</p>
          ${vide ? '' : `<div class="rang wrap qd-options"><button class="btn doux" data-a="qdCase" data-i="0">🔍 Une case à la fois, à l’écran</button><button class="btn doux" data-a="qdCam">📷 J’ai fini : je prends mon dessin en photo</button></div>`}
        </div>
      </div></div></div>`;
}
function vueQdCase() {
  const { cols, rows } = qdDims(); const i = Math.max(0, Math.min(cols * rows - 1, S.vue.qdCase));
  const nom = qdLettre(i % cols) + (Math.floor(i / cols) + 1);
  return `<div class="section qd">${qdBarre(true)}
    <div class="qd-grand">
      <div class="panneau qd-zoom"><div class="qd-nomcase">Case ${nom}</div><canvas id="qd-zoom"></canvas>
        <p class="muet" style="margin:6px 0 0">Dessine seulement ce que tu vois ici : où le trait entre, où il sort, s’il coupe le milieu.</p></div>
      <div class="panneau qd-reglages"><canvas id="qd-carte" title="Touche une autre case"></canvas>
        <div class="rang"><button class="btn doux" data-a="qdCase" data-i="${i - 1}" ${i === 0 ? 'disabled' : ''}>‹ Case précédente</button><button class="btn" data-a="qdCase" data-i="${i + 1}" ${i === cols * rows - 1 ? 'disabled' : ''}>Case suivante ›</button></div>
        <p class="muet" style="margin:0;font-size:var(--t-s)">Les flèches du clavier marchent aussi. Case ${i + 1} sur ${cols * rows}.</p>
        <button class="btn doux" data-a="qdFinCase">Revoir tout le modèle</button></div></div></div>`;
}
function vueQdCamera() {
  return `<div class="section qd">${barreOutil({ titre: 'Mon dessin en photo' })}
    <div class="panneau" style="align-items:center;text-align:center"><p class="muet" style="margin:0 0 8px">Pose ton dessin bien à plat, sous la lumière, et remplis le cadre avec ta feuille.</p>
      <div class="qd-camera"><video id="qd-video" muted playsinline></video><div class="qd-compte" id="qd-compte"></div></div>
      <div class="rang" style="justify-content:center;margin-top:10px"><button class="btn" data-a="qdClic">📷 Prendre la photo</button><button class="btn doux" data-a="qdCamFermer">Annuler</button></div></div></div>`;
}
function vueQdComparaison() {
  return `<div class="section qd">${barreOutil({ titre: 'Le modèle et mon dessin' })}
    <div class="panneau" style="align-items:center;text-align:center"><img class="qd-compare" src="${QD.comparaison.url}" alt="Le modèle à gauche, mon dessin à droite">
      <p style="margin:10px 0 0"><b>Les voilà côte à côte, dans ta galerie.</b></p>
      <p class="muet" style="margin:4px 0 0">Qu’est-ce qui te plaît le plus dans ton dessin ? Ce que tu as changé, c’est ta patte à toi.</p>
      <div class="rang" style="justify-content:center;margin-top:10px"><button class="btn doux" data-a="qdApresPhoto">Revenir au modèle</button><button class="btn" data-a="qdAutre">Un autre modèle</button></div></div></div>`;
}

// ---------- Dessins sur les toiles (après chaque rendu) ----------
function qdDessinerGrille(x, W, H, cols, rows, surligne, couleur) {
  const cw = W / cols, ch = H / rows;
  x.strokeStyle = couleur || 'rgba(20,40,120,.75)'; x.lineWidth = Math.max(1, W / 600);
  const e = x.lineWidth / 2; const bx = (v) => Math.min(Math.max(v, e), W - e), by = (v) => Math.min(Math.max(v, e), H - e); // les bords restent entiers
  for (let c = 0; c <= cols; c++) { x.beginPath(); x.moveTo(bx(c * cw), 0); x.lineTo(bx(c * cw), H); x.stroke(); }
  for (let r = 0; r <= rows; r++) { x.beginPath(); x.moveTo(0, by(r * ch)); x.lineTo(W, by(r * ch)); x.stroke(); }
  if (surligne !== undefined) { x.strokeStyle = '#E0457B'; x.lineWidth = Math.max(3, W / 150); x.strokeRect((surligne % cols) * cw, Math.floor(surligne / cols) * ch, cw, ch); }
}
// L'aperçu : le modèle quadrillé, ou la grille vide seule ; repères A, B, C… en haut et 1, 2, 3… à gauche.
function qdToileAvecReperes(id, largeur, surligne) {
  const t = document.getElementById(id); if (!t || (!QD.modele && !QD.vide)) return;
  const { cols, rows } = qdDims(); const marge = Math.round(largeur * 0.06);
  const m = QD.modele ? qdModeleTraite() : null;
  const k = (largeur - marge) / cols; const W = largeur, H = Math.round(k * rows) + marge;
  const cle = [W, H, surligne, m ? QD.cacheCle : 'vide'].join('|'); if (t.dataset.cle === cle) return; t.dataset.cle = cle;
  t.width = W; t.height = H; const x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.save(); x.translate(marge, marge); if (m) x.drawImage(m, 0, 0, W - marge, H - marge);
  qdDessinerGrille(x, W - marge, H - marge, cols, rows, surligne, m ? null : '#a9a9a9'); x.restore();
  x.fillStyle = m ? '#14287a' : '#6f6f6f'; x.font = `700 ${Math.round(marge * 0.55)}px Outfit, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const cw = (W - marge) / cols, ch = (H - marge) / rows;
  for (let c = 0; c < cols; c++) x.fillText(qdLettre(c), marge + (c + 0.5) * cw, marge / 2);
  for (let r = 0; r < rows; r++) x.fillText(String(r + 1), marge / 2, marge + (r + 0.5) * ch);
  t.qdGeo = m ? { marge, cw, ch, cols, rows } : null; // une grille vide n'a pas de case à agrandir
}
function qdDessiner() {
  if (!(S.vue && S.vue.ref === 'quadrillage') || (!QD.modele && !QD.vide)) return;
  qdToileAvecReperes('qd-apercu', 900);
  if (!QD.modele) return;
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
  const t = e.target.closest && e.target.closest('#' + id); if (!t || !t.qdGeo || !QD.modele) return false;
  const r = t.getBoundingClientRect(); const g = t.qdGeo; const k = t.width / r.width;
  const px = (e.clientX - r.left) * k - g.marge, py = (e.clientY - r.top) * k - g.marge; if (px < 0 || py < 0) return true;
  const c = Math.floor(px / g.cw), l = Math.floor(py / g.ch); if (c >= g.cols || l >= g.rows) return true;
  S.vue.qdCase = l * g.cols + c; render(); return true;
}
document.addEventListener('click', (e) => { if (S && S.vue && S.vue.ref === 'quadrillage') { if (!qdCaseCliquee(e, 'qd-apercu')) qdCaseCliquee(e, 'qd-carte'); } });
document.addEventListener('keydown', (e) => {
  if (!(S && S.vue && S.vue.ref === 'quadrillage' && S.vue.qdCase !== undefined && QD.modele) || e.ctrlKey || e.altKey) return;
  const { cols, rows } = qdDims(); const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (!d) return;
  const n = S.vue.qdCase + d; if (n < 0 || n >= cols * rows) return; e.preventDefault(); S.vue.qdCase = n; render();
});

// ---------- Impression ----------
// Une page A4 (marges 12 mm). Le titre et la phrase du bas ne sont mis que s'il reste la place (la grande case de BD prend toute la page).
function qdPage(titre, contenu, hauteurMm, pied) {
  const place = 273 - hauteurMm >= 22;
  return `<div class="page">${place ? `<h1>${esc(titre)}</h1>` : ''}${contenu}${place && pied ? `<div class="pied">${pied}</div>` : ''}</div>`;
}
function qdDocument(pages) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}body{font-family:Arial,sans-serif;color:#1b2a4a}
    .page{width:210mm;height:297mm;box-sizing:border-box;padding:12mm;display:flex;flex-direction:column;align-items:center;gap:4mm;overflow:hidden}
    .page+.page{break-before:page}h1{font-size:13pt;margin:0;line-height:1.2}.pied{font-size:10pt;color:#666;margin-top:auto}</style></head><body>${pages.join('')}</body></html>`;
}
// quoi : 'tout' (le modèle puis la grille), 'modele' ou 'grille'. Une grille vide n'a que la grille.
// Le cadre ajusté à la grille (pas de blanc autour) : le modèle et la grille A4 ont exactement la même taille de case.
function qdCadreSerre(cols, rows, L, H) { const g = qdGeometrie({ colonnes: cols, lignes: rows, largeurMm: L, hauteurMm: H }); return { L: g.gw + QD_MARGE + 0.5, H: g.gh + QD_MARGE + 0.5 }; }
async function qdImprimer(quoi) {
  const { cols, rows } = qdDims(); const t = qdCadreSerre(cols, rows, qdTaille().L, qdTaille().H); const pages = [];
  const grille = qdGrilleVideHtml({ colonnes: cols, lignes: rows, largeurMm: t.L, hauteurMm: t.H });
  const piedGrille = 'Traits légers : gomme-les quand ton dessin est fini. Dessiné par : ______________________';
  let nom;
  if (!QD.modele) {
    pages.push(qdPage(`Ma grille · ${cols} × ${rows} cases`, grille, t.H, piedGrille));
    nom = `Grille vide ${cols} x ${rows} cases`;
  } else {
    const titre = (QD.modeleNom || 'Mon modèle').replace(/\.[a-z0-9]+$/i, '');
    const F4 = qdCadreSerre(cols, rows, QD_TAILLES.feuille.L, QD_TAILLES.feuille.H); // le modèle est toujours imprimé en grand, pour bien le voir
    if (quoi !== 'grille') pages.push(qdPage(`Mon modèle : ${titre} · ${cols} × ${rows} cases`, qdModeleHtml(qdModeleTraite().toDataURL('image/jpeg', 0.92), { colonnes: cols, lignes: rows, largeurMm: F4.L, hauteurMm: F4.H }), F4.H, 'Reproduis case par case sur la grille vide. Commence par une case facile.'));
    if (quoi !== 'modele') pages.push(qdPage(`Ma grille · ${cols} × ${rows} cases`, grille, t.H, piedGrille));
    nom = 'Quadrillage ' + titre + (quoi === 'modele' ? ' (modèle)' : quoi === 'grille' ? ' (grille)' : '');
  }
  const r = await F.fairePdf(nom, qdDocument(pages), { imprimer: true });
  toast(r && r.ok ? 'La fenêtre de l’imprimante s’ouvre. C’est aussi dans ta galerie, en PDF.' : 'Je n’ai pas pu préparer l’impression.', 6000);
  return r;
}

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
    QD.modele = c; QD.vide = false; QD.modeleNom = d.n || 'Mon modèle'; QD.cacheCle = null; delete S.vue.qdCase; render();
  },
  // Étape 1 sans modèle : une grille vide (data-n : nombre de cases sur le grand côté, facultatif).
  qdGrilleVide: (d) => {
    QD.modele = null; QD.vide = true; QD.cacheCle = null; delete S.vue.qdCase;
    const n = d && Number(d.n); const niv = n && QD_NIVEAUX.find((x) => x[2] === n); if (niv) S.vue.niveau = niv[0];
    render();
  },
  qdAutre: () => { QD.modele = null; QD.vide = false; QD.comparaison = null; QD.cacheCle = null; delete S.vue.qdCase; render(); },
  qdNiveau: (d) => { S.vue.niveau = d.n; render(); },
  qdNb: () => { S.vue.nb = !S.vue.nb; render(); },
  qdTaille: (d) => { S.vue.taille = d.t; render(); },
  qdBloque: () => { S.vue.qdAide = !S.vue.qdAide; render(); },
  qdCase: (d) => { if (!QD.modele) return; const { cols, rows } = qdDims(); S.vue.qdCase = Math.max(0, Math.min(cols * rows - 1, Number(d.i))); render(); },
  qdFinCase: () => { delete S.vue.qdCase; render(); },
  qdImprimer: (d) => qdImprimer((d && d.q) || 'tout'),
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
// Retour : on remonte d'un cran (photo → case → réglages → choix du modèle) avant de quitter l'outil.
const qdFermerVueAvant = A.fermerVue;
A.fermerVue = (d) => {
  if (S.vue && S.vue.ref === 'quadrillage') {
    if (QD.cam) { qdCamCouper(); render(); return; }
    if (QD.comparaison) { QD.comparaison = null; render(); return; }
    if (S.vue.qdCase !== undefined) { delete S.vue.qdCase; render(); return; }
    if (QD.modele || QD.vide) { A.qdAutre(); return; }
    QD.charge = false; QD.sources = null;
  }
  return qdFermerVueAvant(d);
};
