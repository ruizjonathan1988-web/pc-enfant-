'use strict';
// ======================================================================
// MA BD : le papier d'abord.
// On imprime des planches vides (cases + bulles) pour dessiner au crayon,
// on photographie ses planches finies pour les ranger dans l'album,
// ou on compose à l'écran avec ses photos, ses dessins et ses images de films.
// L'album s'imprime en livret. Rangé dans Documents, « Mes BD ».
// ======================================================================
/* global S, F, A, SAISIES, esc, entete, toast, render */

const GABARITS = {
  g1: { nom: 'Une grande case', zones: ['a'] },
  g2: { nom: '2 bandes', zones: ['a', 'b'] },
  g3: { nom: '3 bandes', zones: ['a', 'b', 'c'] },
  g3b: { nom: '1 grande + 2', zones: ['a a', 'b c'] },
  g4: { nom: '4 cases', zones: ['a b', 'c d'] },
  g5: { nom: '1 grande + 4', zones: ['a a', 'b c', 'd e'] },
  g6: { nom: '6 cases (classique)', zones: ['a b', 'c d', 'e f'] }
};
const TYPES_BULLES = { parole: 'Parole', pensee: 'Pensée', cri: 'Cri !', recit: 'Récit' };
const BD_POINTES = [['hg', '↖'], ['hd', '↗'], ['g', '←'], ['d', '→'], ['bg', '↙'], ['bd', '↘']];
const BD_TAILLES = [['p', 'Petit'], ['m', 'Moyen'], ['g', 'Grand']];
const BD_EFFETS = [['BOUM !', '#E53935'], ['PAF !', '#FF9800'], ['ZZZ…', '#5C6BC0'], ['SPLASH !', '#1E88E5'], ['VROUM !', '#43A047'], ['AÏE !', '#D81B60'], ['WOUAH !', '#8E24AA'], ['CRAC !', '#6D4C41'], ['SNIF…', '#039BE5'], ['HI HI !', '#F4511E']];
// Valeurs par défaut : les albums déjà enregistrés n'ont ni cadrage, ni pointe, ni taille.
const bdCadrage = (c) => Object.assign({ z: 1, x: 50, y: 50 }, (c && c.cadrage) || {});
function bdStyleImage(c) { const k = bdCadrage(c); return `object-position:${k.x}% ${k.y}%;transform:scale(${k.z});transform-origin:${k.x}% ${k.y}%`; }
const METHODE_BD = [
  'Raconte ton histoire en 3 phrases : le début, le problème, la fin.',
  'Découpe-la en cases : une action par case.',
  'Dessine au crayon sur des planches imprimées… ou utilise tes photos et tes dessins.',
  'Ajoute les bulles : des phrases courtes, c’est plus drôle.',
  'Imprime ton album et fais-le lire !'
];
const BD = { cam: null, picker: null, glisse: null, cadre: null, effets: false, aSupprimer: null, banque: null, banqueMsg: false, nouveau: null, feuille: null, persoGlisse: null };
const nbCases = (g) => new Set(GABARITS[g].zones.join(' ').split(' ')).size;
const lettres = (g) => [...new Set(GABARITS[g].zones.join(' ').split(' '))];
const versUrlFichier = (p) => 'file:///' + String(p).replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
function album() { return (S.docs.bd || []).find((x) => x.fichier === S.vue.fichier); }
function planche() { const a = album(); return a && a.planches[S.vue.planche]; }
// Annuler / Rétablir : les états successifs des planches de l'album ouvert, gardés le temps de la séance.
// « fusion » regroupe les petites modifications d'affilée (les lettres d'une bulle) en une seule étape.
const BD_HISTO = { fichier: null, avant: [], apres: [], dernier: null, temps: 0, fusion: null, etat: 'enregistre' };
function bdHistoPret(a) { if (a && BD_HISTO.fichier !== a.fichier) Object.assign(BD_HISTO, { fichier: a.fichier, avant: [], apres: [], dernier: JSON.stringify(a.planches), temps: 0, fusion: null, etat: 'enregistre' }); }
const BD_ETATS = { enregistre: '✓ Enregistré', modifie: '● Pas encore enregistré', enregistrement: 'Enregistrement…' };
function bdEtat(e) { BD_HISTO.etat = e; const el = document.querySelector('.section.bd .barre-outil-etat'); if (el) { el.className = 'barre-outil-etat ' + e; el.textContent = BD_ETATS[e]; } }
function bdEcrire() {
  const a = album(); if (!a) return; a.modifie = new Date().toISOString(); const { fichier, ...c } = a; clearTimeout(BD.minuterie); bdEtat('modifie');
  BD.minuterie = setTimeout(async () => { bdEtat('enregistrement'); let ok = true; try { ok = (await F.ecrireDoc('bd', fichier, c)) !== false; } catch (e) { ok = false; }
    if (album() && album().fichier === fichier) bdEtat(ok ? 'enregistre' : 'modifie'); if (!ok) toast('Je n’ai pas pu enregistrer ta BD. Réessaie dans un moment.'); }, 500);
}
function sauverAlbum(fusion) {
  const a = album(); if (!a) return; bdHistoPret(a); const H = BD_HISTO; const j = JSON.stringify(a.planches); const t = Date.now();
  if (j !== H.dernier) {
    if (!(fusion && H.fusion === fusion && t - H.temps < 1500)) { H.avant.push(H.dernier); if (H.avant.length > 60) H.avant.shift(); }
    H.apres = []; H.dernier = j; H.temps = t; H.fusion = fusion || null;
  }
  bdEcrire();
}
async function sauverAlbumMaintenant() { clearTimeout(BD.minuterie); const a = album(); if (a) { const { fichier, ...c } = a; await F.ecrireDoc('bd', fichier, c); bdEtat('enregistre'); } }
// Après Annuler / Rétablir : la planche ou la case choisie peut ne plus exister.
function bdApresHisto(a) {
  const v = S.vue; if (v.planche !== undefined && !a.planches[v.planche]) { delete v.planche; v.casesel = undefined; }
  const p = planche(); const c = p && p.cases && v.casesel !== undefined ? p.cases[v.casesel] : null;
  if (p && p.cases && !c) v.casesel = undefined;
  if (!c || !(c.bulles || [])[v.bullesel]) v.bullesel = undefined;
  if (!c || !(c.persos || [])[v.persosel]) v.persosel = undefined;
  BD.aSupprimer = null; bdEcrire(); render();
}
// Taille réelle d'une case sur la feuille A4 imprimée (186×273 mm utiles, 6 mm entre les cases).
function bdCaseMm(g, l) {
  const z = GABARITS[g].zones.map((r) => r.split(' ')); const R = z.length, C = z[0].length;
  const cw = (186 - 6 * (C - 1)) / C, ch = (273 - 6 * (R - 1)) / R;
  const nr = z.filter((r) => r.includes(l)).length; const nc = Math.max(...z.map((r) => r.filter((x) => x === l).length));
  return { w: nc * cw + (nc - 1) * 6, h: nr * ch + (nr - 1) * 6 };
}
// La taille simple qui va avec un découpage : 6 cases → Petit, 4 cases → Moyen, une grande case → Grand.
const bdTailleDuGabarit = (g) => ({ g1: 'g', g2: 'm', g3b: 'm', g4: 'm' }[g] || 'p');
const planchePapier = (g) => ({ type: 'cases', gabarit: g, cases: lettres(g).map(() => ({ img: null, bulles: [] })) });

// Une planche en HTML : utilisée à l'écran et pour le PDF (mêmes règles CSS).
function plancheHtml(p, opts) {
  const o = opts || {};
  if (p.type === 'photo') return `<div class="planche photo"><img src="${esc(versUrlFichier(p.chemin))}" alt=""></div>`;
  const g = GABARITS[p.gabarit]; const ls = lettres(p.gabarit);
  const areas = g.zones.map((z) => `'${z}'`).join(' ');
  const rangs = g.zones.length, cols = g.zones[0].split(' ').length;
  return `<div class="planche" style="grid-template-areas:${areas};grid-template-rows:repeat(${rangs},minmax(0,1fr));grid-template-columns:repeat(${cols},minmax(0,1fr))">${ls.map((l, i) => { const c = p.cases[i] || { bulles: [] };
    return `<div class="vignette-bd ${o.edition && S.vue.casesel === i ? 'on' : ''}" style="grid-area:${l}" ${o.edition ? `data-a="bdCase" data-i="${i}"` : ''}>${c.img ? `<img src="${esc(versUrlFichier(c.img))}" alt="" style="${bdStyleImage(c)}" ${o.edition && S.vue.casesel === i ? `data-cadrer="${i}" draggable="false"` : ''}>` : ''}
      ${(c.persos || []).map((q, k) => `<img class="perso-bd ${o.edition && S.vue.casesel === i && S.vue.persosel === k ? 'on' : ''}" src="${esc(versUrlFichier(q.img))}" alt="" style="left:${q.x}%;top:${q.y}%;width:${q.l}%${q.flip ? ';transform:scaleX(-1)' : ''}" ${o.edition ? `data-perso="${i}-${k}" draggable="false"` : ''}>`).join('')}
      ${(c.bulles || []).map((b, k) => `<div class="bulle t-${b.type} q-${b.queue || 'bg'} s-${b.taille || 'm'} ${o.vide ? 'a-remplir' : ''} ${o.edition && S.vue.casesel === i && S.vue.bullesel === k ? 'on' : ''}" style="left:${b.x}%;top:${b.y}%${b.type === 'effet' ? `;color:${b.couleur || '#E53935'};transform:rotate(${Number(b.angle) || -6}deg)` : ''}" ${o.edition ? `data-bulle="${i}-${k}" data-a="bdSelBulle"` : ''}>${esc(b.texte || '') || (o.vide ? '&nbsp;' : o.edition ? '<span class="muet">…</span>' : '')}</div>`).join('')}</div>`; }).join('')}</div>`;
}
const CSS_PLANCHE = `.planche{display:grid;gap:3.5%;padding:4%;background:#fff;aspect-ratio:210/297;box-sizing:border-box;grid-auto-rows:1fr;grid-auto-columns:1fr;container-type:inline-size}
.planche .vignette-bd{position:relative;border:3px solid #1b1b1b;border-radius:2px;overflow:hidden;background:#fff;min-height:0}
.planche .vignette-bd img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.planche .vignette-bd img.perso-bd{inset:auto;height:auto;object-fit:contain;max-width:none}
.planche.photo{padding:0;display:block}.planche.photo img{width:100%;height:100%;object-fit:contain}
.bulle{position:absolute;max-width:62%;min-width:16%;min-height:1.6em;padding:.45em .75em;background:#fff;border:2px solid #1b1b1b;font:700 2.5cqw/1.25 'Comic Sans MS','Comic Neue','Outfit',sans-serif;color:#111;box-sizing:border-box;text-align:center}
.bulle.t-parole{border-radius:50%/40%}
.bulle.t-parole::after{content:'';position:absolute;left:22%;bottom:-12px;border:7px solid transparent;border-top:12px solid #1b1b1b;border-bottom:0}
.bulle.t-parole.q-bd::after{left:auto;right:22%}
.bulle.t-parole.q-hg::after,.bulle.t-parole.q-hd::after{bottom:auto;top:-12px;border-top:0;border-bottom:12px solid #1b1b1b}
.bulle.t-parole.q-hd::after{left:auto;right:22%}
.bulle.t-parole.q-g::after{bottom:auto;top:calc(50% - 7px);left:-12px;border:7px solid transparent;border-right:12px solid #1b1b1b;border-left:0}
.bulle.t-parole.q-d::after{bottom:auto;top:calc(50% - 7px);left:auto;right:-12px;border:7px solid transparent;border-left:12px solid #1b1b1b;border-right:0}
.bulle.t-pensee{border-radius:40px;border-style:dotted;border-width:3px}
.bulle.t-pensee::after{content:'';position:absolute;left:18%;bottom:-14px;width:9px;height:9px;border:2px solid #1b1b1b;border-radius:50%;background:#fff}
.bulle.t-pensee.q-bd::after{left:auto;right:18%}
.bulle.t-pensee.q-hg::after,.bulle.t-pensee.q-hd::after{bottom:auto;top:-14px}.bulle.t-pensee.q-hd::after{left:auto;right:18%}
.bulle.t-pensee.q-g::after{bottom:auto;top:calc(50% - 6px);left:-14px}.bulle.t-pensee.q-d::after{bottom:auto;top:calc(50% - 6px);left:auto;right:-14px}
.bulle.s-p{font-size:2cqw}.bulle.s-g{font-size:3.3cqw}
.bulle.t-effet{background:none;border:0;min-width:0;max-width:none;padding:0;font:900 5.8cqw/1 Impact,'Arial Black','Outfit',sans-serif;letter-spacing:1px;white-space:nowrap;-webkit-text-stroke:1.5px #1b1b1b;text-shadow:3px 3px 0 #1b1b1b}
.bulle.t-effet.s-p{font-size:3.8cqw}.bulle.t-effet.s-g{font-size:8.5cqw}
.bulle.t-cri{border-radius:4px;border-width:3px;font-size:2.9cqw;text-transform:uppercase;transform:rotate(-4deg);background:#FFF36B}
.bulle.t-cri.s-p{font-size:2.3cqw}.bulle.t-cri.s-g{font-size:3.8cqw}
.bulle.a-remplir{min-width:46%;min-height:22%}
.bulle.t-recit{border-radius:0;background:#FFF4C2;text-align:left;font-style:italic;font-weight:600}`;

function vueBD() {
  const v = S.vue;
  if (v.fichier && album()) { bdHistoPret(album()); return v.planche !== undefined && planche() ? vuePlancheBD(album(), planche()) : vueAlbumBD(album()); }
  const l = (S.docs.bd || []).slice().sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
  if (v.vides) return `<div class="section bd">${entete('Ma BD')}${vuePlanchesVides()}</div>`;
  return `<div class="section bd">${entete('Ma BD')}
    <div class="panneau affiche-bd"><div class="grow"><h3>Une BD, au crayon d’abord</h3><p class="muet" style="margin:4px 0 10px">Imprime des planches vides, dessine sur papier, puis photographie tes planches pour faire ton album. Tu peux aussi composer à l’écran avec tes photos et tes dessins.</p>
      <div class="rang"><input class="champ" data-in="bdNouveau" maxlength="60" placeholder="Le titre de ta BD" value="${esc(v.titre || '')}"><button class="btn" data-a="bdCreer">Nouvel album</button><button class="btn doux" data-a="bdVidesDirect">🖨 Juste des planches vides</button></div></div><div class="grande-e">💬</div></div>
    ${l.length ? `<div class="grille-albums">${l.map((a) => `<div class="carte-album"><button data-a="bdOuvrir" data-f="${esc(a.fichier)}"><div class="mini">${a.planches[0] ? plancheHtml(a.planches[0]) : '<div class="planche vide"></div>'}</div><b>${esc(a.titre)}</b><span class="muet">${a.planches.length} planche${a.planches.length > 1 ? 's' : ''}</span></button><button class="film-jeter" data-a="bdSupprimer" data-f="${esc(a.fichier)}">${BD.aSupprimer === a.fichier ? 'Sûr ?' : '🗑'}</button></div>`).join('')}</div>` : ''}
    </div>`;
}
// Planches vides : on prépare chaque page (son découpage, des bulles ou non), on voit exactement
// ce qui sortira de l'imprimante, puis on imprime.
function pagesVides() { const v = S.vue; if (!v.vp) v.vp = [{ g: v.videG || 'g6', bulles: false }]; if (v.vsel === undefined || v.vsel >= v.vp.length) v.vsel = 0; return v.vp; }
function planchesVides() {
  return pagesVides().map((x) => { const p = planchePapier(x.g); if (x.bulles) p.cases.forEach((c, i) => c.bulles.push({ type: 'parole', texte: '', x: i % 2 ? 40 : 8, y: 6 })); return p; });
}
function vuePlanchesVides() {
  const v = S.vue; if (!v.vides) return '';
  const l = pagesVides(); const k = v.vsel; const cur = l[k]; const pl = planchesVides();
  return `<div class="panneau atelier-vides" id="atelier-vides"><div class="rang entre"><h3>Mes planches à imprimer</h3><button class="btn doux petit" data-a="bdVides">Fermer</button></div>
    <p class="muet" style="margin:0 0 10px">Prépare chaque page : choisis ses cases. Ce que tu vois ici, c’est exactement ce qui sortira de l’imprimante.</p>
    <div class="vides-grand">
      <div class="vides-pages">${pl.map((p, i) => `<button class="${i === k ? 'on' : ''}" data-a="bdVpSel" data-k="${i}"><div class="mini">${plancheHtml(p, { vide: true })}</div><span>Page ${i + 1}</span></button>`).join('')}
        ${l.length < 8 ? '<button class="ajout-page" data-a="bdVpAjout">+ Une page</button>' : ''}</div>
      <div class="vides-apercu">${plancheHtml(pl[k], { vide: true })}</div>
      <div class="vides-outils">
        <b>Page ${k + 1} : les cases</b>
        <div class="gabarits">${Object.entries(GABARITS).map(([g, x]) => `<button class="${cur.g === g ? 'on' : ''}" data-a="bdVideG" data-g="${g}"><div class="mini">${plancheHtml(planchePapier(g))}</div><span>${esc(x.nom)}</span></button>`).join('')}</div>
        <div class="rang wrap"><button class="puce ${cur.bulles ? 'on' : ''}" data-a="bdVideBulles">💬 Des bulles vides sur cette page</button>
          ${l.length > 1 ? `<button class="puce" data-a="bdVpPartout">Ces cases sur toutes les pages</button><button class="puce" data-a="bdVpSuppr">🗑 Enlever cette page</button>` : ''}</div>
        <button class="btn" data-a="bdImprimerVides">🖨 Imprimer ${l.length > 1 ? 'mes ' + l.length + ' pages' : 'ma page'}</button>
        <p class="muet" style="margin:0;font-size:var(--t-s)">La fenêtre de l’imprimante s’ouvre. Tes planches restent aussi dans ta galerie, en PDF.</p>
      </div></div></div>`;
}
(() => { const st = document.createElement('style'); st.textContent = `
  .atelier-vides .vides-grand{display:grid;grid-template-columns:110px minmax(220px,340px) 1fr;gap:var(--e-4);align-items:start}
  .atelier-vides .vides-pages{display:flex;flex-direction:column;gap:var(--e-2);max-height:480px;overflow:auto;padding:3px}
  .atelier-vides .vides-pages button{background:var(--surface-pleine);border-radius:var(--r-s);padding:5px;font-size:var(--t-xs);display:flex;flex-direction:column;align-items:center;gap:3px;box-shadow:var(--ombre-s)}
  .atelier-vides .vides-pages button.on{outline:3px solid var(--accent)}
  .atelier-vides .vides-pages .mini{width:80px}
  .atelier-vides .ajout-page{border:2px dashed var(--accent) !important;color:var(--accent);font-weight:700;min-height:60px;justify-content:center}
  .atelier-vides .vides-apercu .planche{box-shadow:var(--ombre-l);border-radius:4px}
  .atelier-vides .vides-outils{display:flex;flex-direction:column;gap:var(--e-3)}
  @media (max-width:900px){.atelier-vides .vides-grand{grid-template-columns:90px 1fr}.atelier-vides .vides-outils{grid-column:1/-1}}`; document.head.appendChild(st); })();
// « Je bloque » : quelques pistes courtes, selon l'endroit où elle en est. Elles ne font pas la BD à sa place.
function bdPistes() {
  const v = S.vue; const p = planche();
  if (!p) return ['Raconte ton histoire à voix haute en trois phrases : le début, le problème, la fin.', 'Pars d’un personnage que tu connais bien, et mets-le face à un petit problème.', 'Imprime une planche vide et commence au crayon : on peut toujours gommer.', 'Regarde une BD que tu aimes : combien de cases sur une page ? Que se passe-t-il dans la première ?'];
  if (p.type === 'photo') return ['Relis ta planche : chaque case montre-t-elle une seule action ?', 'Il manque une suite ? Imprime une planche vide et dessine ce qui arrive après.', 'Fais lire ta planche à quelqu’un sans rien expliquer : comprend-il ?'];
  const c = v.casesel !== undefined ? p.cases[v.casesel] : null;
  if (!c) return ['Commence par la première case : où est ton personnage, que fait-il ?', 'Une case, une action. Si tout ne tient pas, garde la suite pour la case d’après.', 'Tu peux laisser une case pour plus tard et passer à la suivante.'];
  if (!c.img && !(c.persos || []).length) return ['Choisis d’abord le décor : dehors, dedans, de jour, de nuit ?', 'Dessine des bonshommes bâtons : les détails viendront après.', 'Prends en photo une figurine, un Lego ou ton dessin sur papier.', 'Rien ne vient ? Mets une bulle « Récit » qui dit où l’on est, et le dessin suivra.'];
  return ['Que dit ou que pense ton personnage à ce moment-là ? Une phrase courte suffit.', 'Lis tes bulles à voix haute : si c’est long, coupe.', 'Un bruit peut remplacer une phrase : un « PAF ! » en dit beaucoup.', 'Que doit-il arriver dans la case suivante pour que l’on ait envie de tourner la page ?'];
}
function bdBloqueHtml() { return BD.bloque ? `<div class="panneau bd-bloque"><div class="rang entre"><h3>Des pistes pour avancer</h3><button class="btn doux petit" data-a="bdBloque">Fermer</button></div><ul>${bdPistes().map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''; }
function bdBarre(titre, imprimer, extra) {
  return barreOutil({ lisme: true, titre, annuler: 'bdAnnuler', retablir: 'bdRetablir', imprimer, etat: BD_HISTO.etat, bloque: 'bdBloque', extra }) + bdBloqueHtml();
}
function vueAlbumBD(a) {
  return `<div class="section bd">${bdBarre(a.titre, 'bdImprimerAlbum', `<button class="btn doux petit" data-a="bdVides">Planches vides</button><button class="btn doux petit" data-a="bdFeuille">Mes personnages à imprimer</button>`)}
    ${S.vue.vides ? vuePlanchesVides() : ''}
    <div class="panneau bd-titre-album"><label><b>Le titre de ta BD</b> <input class="champ" data-in="bdTitre" maxlength="60" value="${esc(a.titre)}"></label></div>
    <div class="panneau"><h3>Ta méthode</h3><ol class="methode methode-ligne">${METHODE_BD.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>
    <div class="grille-albums planches">${a.planches.map((p, i) => `<div class="carte-album"><button data-a="bdPlanche" data-i="${i}"><div class="mini">${plancheHtml(p)}</div><b>Planche ${i + 1}</b><span class="muet">${p.type === 'photo' ? 'dessinée sur papier' : 'composée à l’écran'}</span></button><span class="ordre"><button class="btn doux petit" data-a="bdBougerPlanche" data-i="${i}" data-d="-1">◀</button><button class="btn doux petit" data-a="bdBougerPlanche" data-i="${i}" data-d="1">▶</button></span></div>`).join('')}
      <div class="ajout-planche"><b>Ajouter une planche</b><button class="btn" data-a="bdPhotoPlanche">📷 Photographier ma planche dessinée</button><span class="muet">ou composer à l’écran :</span><div class="gabarits petits">${Object.entries(GABARITS).map(([k, x]) => `<button data-a="bdAjouter" data-g="${k}" title="${esc(x.nom)}"><div class="mini">${plancheHtml(planchePapier(k))}</div></button>`).join('')}</div></div>
    </div>
    ${BD.cam && BD.cam.planche ? vueCamBD('Pose ta planche bien à plat, éclairée, et remplis l’écran avec elle.') : ''}${BD.feuille ? bdFeuilleHtml() : ''}</div>`;
}
function vueCamBD(conseil) {
  return `<div class="voile-bd"><div class="panneau cam-bd"><h3>📷 Photo</h3><p class="muet" style="margin:0">${esc(conseil)}</p>
    <div class="ecran-photo"><video id="bd-video" autoplay muted playsinline></video><div class="compte" id="bd-compte"></div></div>
    <div class="rang"><button class="btn grand" data-a="bdClic">Clic !</button><button class="btn doux" data-a="bdCamFermer">Annuler</button></div></div></div>`;
}
function vuePlancheBD(a, p) {
  const v = S.vue; const i = v.planche; const n = a.planches.length;
  const extra = `<span class="bd-nav"><button class="btn doux petit" data-a="bdPlancheNav" data-d="-1" ${i > 0 ? '' : 'disabled'} aria-label="Planche précédente">◀</button><span class="muet">Planche ${i + 1} sur ${n}</span><button class="btn doux petit" data-a="bdPlancheNav" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="Planche suivante">▶</button></span>
    <button class="btn doux petit" data-a="bdImprimerAlbum">Imprimer tout l’album</button>
    <button class="btn doux petit" data-a="bdEffacerPlanche">${BD.aSupprimer === 'p' + i ? 'Sûr ? Touche encore' : '🗑 Enlever la planche'}</button>`;
  const barre = bdBarre(a.titre + ' · planche ' + (i + 1), 'bdImprimerPlanche', extra);
  if (p.type === 'photo') return `<div class="section bd">${barre}<div class="zone-planche seule">${plancheHtml(p)}</div></div>`;
  const cs = v.casesel; const c = cs !== undefined ? p.cases[cs] : null; const b = c && v.bullesel !== undefined ? c.bulles[v.bullesel] : null;
  const images = BD.picker || [];
  const q = c && c.persos ? c.persos[v.persosel] : null;
  const cm = q && q.ar ? Math.round(((q.l / 100) * bdCaseMm(p.gabarit, lettres(p.gabarit)[cs]).w / q.ar) / 10 * 2) / 2 : null;
  return `<div class="section bd">${barre}
    <div class="atelier-bd"><div class="zone-planche" id="bd-planche">${plancheHtml(p, { edition: true })}</div>
      <div class="panneau outils-bd">${c ? `<h3>Case ${cs + 1}</h3>
        <div class="rang wrap"><button class="btn doux" data-a="bdCamCase">📷 Photo</button><button class="btn doux" data-a="bdImages">🖼 Images et décors</button><button class="btn doux" data-a="bdDessiner">✏️ Dessiner</button>${c.img ? '<button class="btn doux petit" data-a="bdSansImage">Enlever l’image</button>' : ''}</div>
        ${BD.picker ? bdPickerHtml(images) : ''}
        <h3>Personnages</h3><div class="rang wrap"><button class="btn doux ${BD.banque ? 'on' : ''}" data-a="bdBanque">🧍 Mes personnages</button><button class="btn doux petit" data-a="bdFeuille">🖨 Les imprimer</button></div>
        ${q ? `<div class="bd-perso-reglages"><div class="rang wrap"><b>Taille</b>${Object.entries(BD_TAILLES_PERSO).map(([k, t]) => `<button class="puce ${q.t === k ? 'on' : ''}" data-a="bdPersoTailleFixe" data-k="${k}" title="${esc(t.sous)}">${t.nom}</button>`).join('')}
            <button class="btn doux petit" data-a="bdPersoTaille" data-d="-1" aria-label="Un peu plus petit">−</button><button class="btn doux petit" data-a="bdPersoTaille" data-d="1" aria-label="Un peu plus grand">+</button></div>
          <p class="muet" style="margin:0;font-size:var(--t-s)">Petit va avec les planches de 6 cases, Moyen avec 4 cases, Grand avec une grande case.${cm ? ` Sur la feuille imprimée : environ ${String(cm).replace('.', ',')} cm de haut.` : ''}</p>
          <div class="rang wrap"><button class="btn doux petit" data-a="bdPersoRetourner">⇆ Retourner</button><button class="btn doux petit" data-a="bdPersoDevant">Devant</button><button class="btn doux petit" data-a="bdPersoEnlever">Enlever</button></div><p class="muet" style="margin:0">Glisse le personnage avec la souris.</p></div>` : ''}
        ${BD.banque ? bdBanqueHtml() : ''}
        ${c.img && outilsPlus('bd') ? `<div class="rang"><b>Cadrage</b><button class="btn doux petit" data-a="bdZoom" data-d="-1" aria-label="Dézoomer">−</button><span class="muet" id="bd-zoom">${Math.round(bdCadrage(c).z * 100)} %</span><button class="btn doux petit" data-a="bdZoom" data-d="1" aria-label="Zoomer">+</button><button class="btn doux petit" data-a="bdRecentrer">Recentrer</button></div><p class="muet" style="margin:0">Zoome, puis glisse l’image dans la case pour choisir ce qu’on voit.</p>` : ''}
        <h3>Bulles</h3><div class="rang wrap">${Object.entries(TYPES_BULLES).map(([k, n]) => `<button class="puce" data-a="bdBulle" data-t="${k}">+ ${n}</button>`).join('')}${outilsPlus('bd') ? `<button class="puce ${BD.effets ? 'on' : ''}" data-a="bdEffets">+ Bruitage</button>` : ''}${boutonPlus('bd')}</div>
        ${BD.effets ? `<div class="rang wrap">${BD_EFFETS.map(([t, col], k) => `<button class="puce bd-effet-choix" style="color:${col}" data-a="bdEffet" data-k="${k}">${esc(t)}</button>`).join('')}</div>` : ''}
        ${b ? `<input class="champ" data-in="bdTexteBulle" maxlength="90" value="${esc(b.texte)}" placeholder="${b.type === 'effet' ? 'Le bruit' : 'Ce que dit ton personnage'}">
          ${outilsPlus('bd') ? `<div class="rang wrap"><span class="muet">Taille</span>${BD_TAILLES.map(([k, n]) => `<button class="puce ${(b.taille || 'm') === k ? 'on' : ''}" data-a="bdTaille" data-t="${k}">${n}</button>`).join('')}</div>` : ''}
          ${outilsPlus('bd') && (b.type === 'parole' || b.type === 'pensee') ? `<div class="rang wrap"><span class="muet">Pointe</span>${BD_POINTES.map(([k, f]) => `<button class="puce ${(b.queue || 'bg') === k ? 'on' : ''}" data-a="bdPointe" data-q="${k}" aria-label="Pointe ${k}">${f}</button>`).join('')}</div>` : ''}
          <div class="rang"><span class="muet">Glisse la bulle avec la souris.</span><button class="btn doux petit" data-a="bdEnleverBulle">Enlever la bulle</button></div>` : c.bulles.length ? '<p class="muet" style="margin:0">Touche une bulle pour écrire dedans.</p>' : ''}`
      : '<h3>Touche une case</h3><p class="muet" style="margin:0">Pour y mettre une photo, un de tes dessins ou une image de ton film, puis des bulles.</p><p class="muet">Astuce : dessine tes personnages sur papier et photographie-les !</p>'}</div></div>
    ${BD.cam && BD.cam.cas !== undefined ? vueCamBD('Montre ton dessin, ta figurine ou ta scène à la caméra.') : ''}
    ${BD.cam && BD.cam.perso ? vueCamBD('Pose ton personnage dessiné sur une feuille blanche, bien éclairé, et remplis l’écran avec lui.') : ''}
    ${BD.nouveau ? bdNouveauHtml() : ''}${BD.feuille ? bdFeuilleHtml() : ''}</div>`;
}

// ---------- Images et décors, personnages, dessin dans une case ----------
// Album « fait main » : toutes les images et tous les personnages viennent d'elle (dessins, photos, ses personnages).
function bdToutDeMoi(a) {
  let images = 0;
  for (const p of a.planches) {
    if (p.type === 'photo') { images++; continue; }
    for (const c of p.cases || []) {
      if (c.img) { if (c.imgFlocon) return false; images++; }
      for (const q of c.persos || []) { if (q.flocon) return false; images++; }
    }
  }
  return images > 0;
}
function bdPickerHtml(l) {
  const g = (t, items) => (items.length ? `<b class="titre-choix">${t}</b><div class="choix-photos">${items.map((f) => `<button data-a="bdChoisirImage" data-c="${esc(f.chemin)}" data-f="${f.groupe === 'flocon' ? '1' : ''}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('')}</div>` : '');
  const h = g('Mes dessins et mes photos', l.filter((f) => f.groupe === 'moi')) + g('Les décors de Flocon', l.filter((f) => f.groupe === 'flocon')) + g('Mes décors', l.filter((f) => f.groupe === 'mes'));
  return `<div class="bd-choix">${h || '<p class="muet">Pas encore d’image.</p>'}</div>`;
}
async function bdChargerBanque() { const r = await F.persoListe(); BD.banque = { miens: (r && r.miens) || [], flocon: (r && r.flocon) || [] }; return BD.banque; }
function bdBanqueHtml() {
  const b = BD.banque;
  const msg = BD.banqueMsg ? `<div class="bd-msg-crea"><p>Ces personnages sont là pour te dépanner. Ceux que tu dessines auront ton style à toi : et si tu inventais le tien ?</p>
    <div class="rang wrap"><button class="btn petit" data-a="bdPersoNouveau">✏️ Dessiner mon personnage</button><button class="btn doux petit" data-a="bdMsgOk">D’accord</button></div></div>` : '';
  const miens = `<b class="titre-choix">Mes personnages</b><div class="choix-persos">${b.miens.map((f) => `<button data-a="bdPoserPerso" data-c="${esc(f.chemin)}" title="${esc(f.nom)}"><img src="${esc(f.url)}" alt=""><span>${esc(f.nom)}</span></button>`).join('')}<button class="nouveau-perso" data-a="bdPersoNouveau">+ Nouveau personnage</button></div>`;
  const ongletF = b.flocon.some((x) => x.id === BD.ongletFlocon) ? BD.ongletFlocon : (b.flocon[0] && b.flocon[0].id);
  const flocon = b.flocon.length ? `<b class="titre-choix">Les personnages de Flocon</b><div class="onglets-persos">${b.flocon.map((x) => `<button class="${x.id === ongletF ? 'on' : ''}" data-a="bdOngletFlocon" data-k="${esc(x.id)}"><img src="${esc(x.poses[0].url)}" alt=""><span>${esc(x.nom)}</span></button>`).join('')}</div>${b.flocon.filter((x) => x.id === ongletF).map((x) => `<div class="perso-flocon"><div class="choix-persos">${x.poses.map((q) => `<div class="pose"><button data-a="bdPoserPerso" data-c="${esc(q.chemin)}" data-f="1" title="${esc(q.nom)}"><img src="${esc(q.url)}" alt="" loading="lazy"><span>${esc(q.nom)}</span></button><button class="btn doux petit" data-a="bdPersoVariante" data-c="${esc(q.chemin)}" data-n="${esc(x.nom)}">✏️ Ma version</button></div>`).join('')}</div></div>`).join('')}` : '';
  return `<div class="bd-banque">${msg}${miens}${flocon}<button class="btn doux petit" data-a="bdFeuille">🖨 Imprimer mes personnages</button></div>`;
}

// Nouveau personnage : une photo de son dessin, une de ses images, ou dessiné à l'écran.
function bdNouveauHtml() {
  const n = BD.nouveau; let corps;
  if (n.etape === 'apercu') {
    corps = `<div class="bd-damier"><img id="bd-detoure" src="${n.url}" alt=""></div>
      <div class="rang wrap"><span class="muet">Les traits</span>${[['m', 'Moins'], ['n', 'Normal'], ['p', 'Plus']].map(([k, t]) => `<button class="puce ${n.niveau === k ? 'on' : ''}" data-a="bdDetourNiveau" data-k="${k}">${t}</button>`).join('')}</div>
      <input class="champ" data-in="bdPersoNom" maxlength="40" placeholder="Son nom (par exemple : Lila qui court)" value="${esc(n.nom || '')}">
      <div class="rang wrap"><button class="btn" data-a="bdPersoGarder">✔ Garder mon personnage</button><button class="btn doux" data-a="bdNouveauFermer">Annuler</button></div>`;
  } else if (n.etape === 'images') {
    corps = `<div class="choix-photos">${(n.images || []).map((f) => `<button data-a="bdNouveauImage" data-c="${esc(f.chemin)}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('') || '<p class="muet">Pas encore d’image.</p>'}</div><button class="btn doux" data-a="bdNouveauFermer">Annuler</button>`;
  } else {
    corps = `<p class="muet" style="margin:0">Dessine-le d’abord sur une feuille blanche, au feutre ou au crayon bien appuyé : Flocon enlève le blanc autour.</p>
      <div class="rang wrap"><button class="btn" data-a="bdNouveauPhoto">📷 Photo de mon dessin</button><button class="btn doux" data-a="bdNouveauImages">🖼 Une de mes images</button><button class="btn doux" data-a="bdNouveauDessiner">✏️ Le dessiner ici</button></div>
      <button class="btn doux" data-a="bdNouveauFermer">Annuler</button>`;
  }
  return `<div class="voile-bd"><div class="panneau cam-bd"><h3>🧍 Nouveau personnage</h3>${corps}</div></div>`;
}
async function bdCapture() {
  const v = document.getElementById('bd-video'); if (!v || v.readyState < 2) return null;
  for (let i = 3; i > 0; i--) { const el = document.getElementById('bd-compte'); if (el) { el.textContent = i; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat'); } await new Promise((ok) => setTimeout(ok, 800)); }
  const el = document.getElementById('bd-compte'); if (el) el.textContent = '';
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); return c;
}
async function bdBitmap(chemin) {
  const r = await F.lireOctets(chemin); if (!r) return null;
  try { return await createImageBitmap(new Blob([r instanceof Uint8Array ? r : new Uint8Array(r)])); } catch (e) { return null; }
}
function bdOuvrirDetourage(source) {
  const n = { etape: 'apercu', source, niveau: 'n', nom: '' }; const t = bdDetourer(source, 'n');
  if (!t) { BD.nouveau = { etape: 'choix' }; toast('Je ne trouve pas de dessin sur cette image. Un feutre bien noir sur une feuille blanche, c’est l’idéal.', 7000); render(); return; }
  n.toile = t; n.url = t.toDataURL('image/png'); BD.nouveau = n; render();
}
// Détourage : le papier relié au bord de l'image devient transparent ; ce qui est entouré par les traits reste
// (le blanc des yeux, un ventre pas colorié). La luminosité du papier est mesurée localement (lumière inégale).
function bdDetourer(src, niveau) {
  const max = 900; const k = Math.min(1, max / Math.max(src.width, src.height));
  const W = Math.max(1, Math.round(src.width * k)), H = Math.max(1, Math.round(src.height * k)); const n = W * H;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, W, H); const im = x.getImageData(0, 0, W, H); const d = im.data;
  const L = new Float32Array(n); const sat = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]; L[i] = 0.299 * r + 0.587 * g + 0.114 * b; sat[i] = Math.max(r, g, b) - Math.min(r, g, b); }
  const R = Math.max(8, Math.round(Math.max(W, H) / 24)); const W1 = W + 1; const I = new Float64Array(W1 * (H + 1));
  for (let y = 0; y < H; y++) { let lig = 0; for (let x2 = 0; x2 < W; x2++) { lig += L[y * W + x2]; I[(y + 1) * W1 + x2 + 1] = I[y * W1 + x2 + 1] + lig; } }
  const seuil = { m: 0.80, n: 0.87, p: 0.93 }[niveau] || 0.87;
  const encre = new Uint8Array(n);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    for (let x2 = 0; x2 < W; x2++) {
      const x0 = Math.max(0, x2 - R), x1 = Math.min(W, x2 + R + 1);
      const m = (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) / ((x1 - x0) * (y1 - y0));
      const i = y * W + x2; if (L[i] < m * seuil || (sat[i] > 50 && L[i] < m * 0.98)) encre[i] = 1;
    }
  }
  // Le fond : le papier qu'on atteint depuis le bord sans traverser de trait.
  const fond = new Uint8Array(n); const pile = new Int32Array(n); let p = 0;
  const pousser = (i) => { if (!fond[i] && !encre[i]) { fond[i] = 1; pile[p++] = i; } };
  for (let x2 = 0; x2 < W; x2++) { pousser(x2); pousser((H - 1) * W + x2); }
  for (let y = 0; y < H; y++) { pousser(y * W); pousser(y * W + W - 1); }
  while (p) { const i = pile[--p]; const px = i % W; if (px > 0) pousser(i - 1); if (px < W - 1) pousser(i + 1); if (i >= W) pousser(i - W); if (i < n - W) pousser(i + W); }
  // Les petites taches isolées s'en vont.
  const vu = new Uint8Array(n); const mini = Math.max(12, Math.round(n * 0.0004));
  for (let s0 = 0; s0 < n; s0++) {
    if (fond[s0] || vu[s0]) continue;
    const liste = [s0]; vu[s0] = 1;
    for (let j = 0; j < liste.length; j++) { const i = liste[j]; const px = i % W; const v = [px > 0 ? i - 1 : -1, px < W - 1 ? i + 1 : -1, i - W, i + W]; for (const q of v) if (q >= 0 && q < n && !fond[q] && !vu[q]) { vu[q] = 1; liste.push(q); } }
    if (liste.length < mini) for (const i of liste) fond[i] = 1;
  }
  const papier = (() => { const h = new Uint32Array(256); for (let i = 0; i < n; i++) h[Math.min(255, L[i] | 0)]++; let cum = 0; for (let v = 255; v >= 0; v--) { cum += h[v]; if (cum > n * 0.1) return v; } return 230; })();
  let xa = W, ya = H, xb = -1, yb = -1, plein = 0;
  for (let i = 0; i < n; i++) {
    if (fond[i]) { d[i * 4 + 3] = 0; continue; }
    plein++; const px = i % W, py = (i - px) / W; if (px < xa) xa = px; if (px > xb) xb = px; if (py < ya) ya = py; if (py > yb) yb = py;
    if (!encre[i] && L[i] >= papier * 0.9) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; }
    d[i * 4 + 3] = 255;
  }
  if (xb < 0 || plein < n * 0.002) return null;
  x.putImageData(im, 0, 0);
  const marge = 6; xa = Math.max(0, xa - marge); ya = Math.max(0, ya - marge); xb = Math.min(W - 1, xb + marge); yb = Math.min(H - 1, yb + marge);
  const o = document.createElement('canvas'); o.width = xb - xa + 1; o.height = yb - ya + 1; o.getContext('2d').drawImage(c, xa, ya, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
async function bdOctetsPng(c) { const blob = await new Promise((r) => c.toBlob(r, 'image/png')); return new Uint8Array(await blob.arrayBuffer()); }
// Le contenu non transparent d'un calque, recadré (pour un personnage dessiné à l'écran).
function bdRecadrer(c) {
  const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let xa = c.width, ya = c.height, xb = -1, yb = -1;
  for (let y = 0; y < c.height; y++) for (let x2 = 0; x2 < c.width; x2++) if (d[(y * c.width + x2) * 4 + 3] > 8) { if (x2 < xa) xa = x2; if (x2 > xb) xb = x2; if (y < ya) ya = y; if (y > yb) yb = y; }
  if (xb < 0) return null; const m = 6; xa = Math.max(0, xa - m); ya = Math.max(0, ya - m); xb = Math.min(c.width - 1, xb + m); yb = Math.min(c.height - 1, yb + m);
  const o = document.createElement('canvas'); o.width = xb - xa + 1; o.height = yb - ya + 1; o.getContext('2d').drawImage(c, xa, ya, o.width, o.height, 0, 0, o.width, o.height); return o;
}
async function bdAjouterPersoCase(chemin, flocon) {
  const p = planche(); if (!p || S.vue.casesel === undefined) return;
  const c = p.cases[S.vue.casesel]; c.persos = c.persos || [];
  const t = await bdTailleImage(versUrlFichier(chemin));
  const q = { img: chemin, x: 28 + (c.persos.length * 9) % 30, y: 18, l: 42, flip: false, flocon: !!flocon, ar: t.w / t.h };
  bdTaillePerso(q, p, S.vue.casesel, BD.taillePerso || bdTailleDuGabarit(p.gabarit));
  q.x = Math.max(0, Math.round(50 - q.l / 2 + (c.persos.length * 9) % 24 - 8));
  c.persos.push(q); S.vue.persosel = c.persos.length - 1; S.vue.bullesel = undefined; sauverAlbum();
}
// Petit / Moyen / Grand : la hauteur réelle sur la feuille (la même que pour « Imprimer mes personnages »),
// réduite si besoin pour tenir dans la case. Rend vrai si le personnage a dû être réduit.
function bdTaillePerso(q, p, i, k) {
  const T = BD_TAILLES_PERSO[k]; const cm = bdCaseMm(p.gabarit, lettres(p.gabarit)[i]); const ar = q.ar || 0.7;
  let h = T.h, w = h * ar; if (w > T.wmax) { w = T.wmax; h = w / ar; }
  let reduit = false;
  if (h > cm.h * 0.92) { h = cm.h * 0.92; w = h * ar; reduit = true; }
  if (w > cm.w * 0.92) { w = cm.w * 0.92; h = w / ar; reduit = true; }
  q.l = Math.round((w / cm.w) * 1000) / 10; q.t = k;
  // On le garde dans la case : en haut si besoin, pour que ses pieds ne sortent pas.
  const hPct = (h / cm.h) * 100; q.y = Math.max(0, Math.min(q.y === undefined ? 18 : q.y, Math.round(96 - hPct)));
  if (q.x + q.l > 100) q.x = Math.max(0, Math.round(100 - q.l));
  return reduit;
}

// ---------- Dessiner (dans une case, ou un personnage sur fond transparent) ----------
const BD_COULEURS = ['#1b1b1b', '#ffffff', '#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA', '#EC407A', '#8D6E63', '#90A4AE', '#FFCCBC'];
const BD_DES = { mode: null, outil: 'crayon', taille: 6, couleur: '#1b1b1b', pile: [] };
function bdFermerDessin() { const z = document.getElementById('bd-dessin'); if (z) z.remove(); BD_DES.mode = null; }
async function bdOuvrirDessin(mode, opts) {
  bdFermerDessin(); const o = opts || {}; let W = 900, H = 900;
  if (mode === 'case') {
    const el = document.querySelectorAll('#bd-planche .vignette-bd')[S.vue.casesel]; const r = el ? el.getBoundingClientRect() : { width: 4, height: 3 };
    H = Math.round(W * r.height / r.width); if (H > 1300) { H = 1300; W = Math.round(H * r.width / r.height); }
  } else { W = 720; H = 900; }
  Object.assign(BD_DES, { mode, W, H, pile: [], nom: o.nom || '', flocon: !!o.flocon, baseFlocon: !!o.baseFlocon, outil: 'crayon' });
  const z = document.createElement('div'); z.id = 'bd-dessin'; z.className = 'voile-bd bd-accent';
  z.innerHTML = `<div class="panneau bd-dessin-carte"><div class="rang entre"><h3>${mode === 'case' ? '✏️ Dessine dans ta case' : '✏️ Dessine ton personnage'}</h3><button class="btn doux petit" data-bdd="fermer">Fermer sans garder</button></div>
    <div class="bd-dessin-corps"><div class="bd-feuille ${mode === 'perso' ? 'bd-damier' : ''}" style="aspect-ratio:${W}/${H}"><canvas id="bdd-trait" width="${W}" height="${H}"></canvas></div>
      <div class="bd-dessin-outils">
        <div class="rang wrap">${[['crayon', '✏️ Crayon'], ['gomme', '🧽 Gomme'], ['pot', '🪣 Pot']].map(([k, t]) => `<button class="puce ${k === 'crayon' ? 'on' : ''}" data-bdd="outil" data-v="${k}">${t}</button>`).join('')}</div>
        <div class="rang wrap">${[3, 8, 18].map((t) => `<button class="puce ${t === BD_DES.taille ? 'on' : ''}" data-bdd="taille" data-v="${t}" aria-label="Taille ${t}"><span class="point" style="width:${t + 4}px;height:${t + 4}px"></span></button>`).join('')}</div>
        <div class="bd-couleurs">${BD_COULEURS.map((c) => `<button data-bdd="couleur" data-v="${c}" class="${c === BD_DES.couleur ? 'on' : ''}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')}<input type="color" id="bdd-libre" value="${BD_DES.couleur}" aria-label="Autre couleur"></div>
        <div class="rang wrap"><button class="btn doux petit" data-bdd="annuler">↶ Annuler</button><button class="btn doux petit" data-bdd="vider">Tout effacer</button></div>
        ${mode === 'perso' ? `<input class="champ" id="bdd-nom" maxlength="40" placeholder="Son nom" value="${esc(BD_DES.nom)}"><p class="muet" style="margin:0;font-size:var(--t-s)">Le fond reste transparent : seul ton dessin sera posé dans la case.</p>` : ''}
        <button class="btn" data-bdd="garder">✔ Garder</button>
      </div></div></div>`;
  document.body.appendChild(z);
  const t = document.getElementById('bdd-trait'); const x = t.getContext('2d', { willReadFrequently: true });
  if (mode === 'case') { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); }
  if (o.chemin) {
    const b = await bdBitmap(o.chemin);
    if (b && BD_DES.mode) {
      if (mode === 'case') { const s = Math.max(W / b.width, H / b.height); x.drawImage(b, (W - b.width * s) / 2, (H - b.height * s) / 2, b.width * s, b.height * s); }
      else { const s = Math.min(W * 0.9 / b.width, H * 0.9 / b.height); x.drawImage(b, (W - b.width * s) / 2, (H - b.height * s) / 2, b.width * s, b.height * s); }
    }
  }
  const pos = (e) => { const r = t.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  let dernier = null;
  const trait = (a, b) => { x.save(); x.lineCap = x.lineJoin = 'round'; x.lineWidth = BD_DES.taille * W / 600; if (BD_DES.outil === 'gomme') { if (mode === 'case') { x.strokeStyle = '#fff'; } else { x.globalCompositeOperation = 'destination-out'; x.strokeStyle = '#000'; } } else x.strokeStyle = BD_DES.couleur; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0] + 0.01, b[1]); x.stroke(); x.restore(); };
  t.addEventListener('pointerdown', (e) => {
    BD_DES.pile.push(x.getImageData(0, 0, W, H)); if (BD_DES.pile.length > 25) BD_DES.pile.shift();
    if (BD_DES.outil === 'pot') { const [a, b] = pos(e); bdRemplir(x, W, H, Math.floor(a), Math.floor(b), BD_DES.couleur); return; }
    dernier = pos(e); t.setPointerCapture(e.pointerId); trait(dernier, dernier);
  });
  t.addEventListener('pointermove', (e) => { if (!dernier) return; const p = pos(e); trait(dernier, p); dernier = p; });
  const fin = () => { dernier = null; }; t.addEventListener('pointerup', fin); t.addEventListener('pointercancel', fin);
  document.getElementById('bdd-libre').addEventListener('input', (e) => { BD_DES.couleur = e.target.value; z.querySelectorAll('[data-bdd="couleur"]').forEach((b) => b.classList.remove('on')); });
  z.addEventListener('click', (e) => {
    const el = e.target.closest('[data-bdd]'); if (!el) return; const k = el.dataset.bdd;
    if (k === 'fermer') bdFermerDessin();
    else if (k === 'outil' || k === 'taille' || k === 'couleur') { BD_DES[k] = k === 'taille' ? Number(el.dataset.v) : el.dataset.v; z.querySelectorAll(`[data-bdd="${k}"]`).forEach((b) => b.classList.toggle('on', b === el)); if (k === 'couleur' && BD_DES.outil === 'gomme') { BD_DES.outil = 'crayon'; z.querySelectorAll('[data-bdd="outil"]').forEach((b) => b.classList.toggle('on', b.dataset.v === 'crayon')); } }
    else if (k === 'annuler') { const im = BD_DES.pile.pop(); if (im) x.putImageData(im, 0, 0); }
    else if (k === 'vider') { BD_DES.pile.push(x.getImageData(0, 0, W, H)); x.clearRect(0, 0, W, H); if (mode === 'case') { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); } }
    else if (k === 'garder') bdGarderDessin(t);
  });
}
// Pot de peinture : remplit la zone de même couleur autour du clic.
function bdRemplir(x, W, H, sx, sy, couleur) {
  if (sx < 0 || sy < 0 || sx >= W || sy >= H) return;
  const im = x.getImageData(0, 0, W, H); const d = im.data; const i0 = (sy * W + sx) * 4; const cible = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
  const c = parseInt(couleur.slice(1), 16); const nv = [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255];
  if (cible.every((v, k) => Math.abs(v - nv[k]) < 4)) return;
  const proche = (i) => Math.abs(d[i + 3] - cible[3]) < 60 && (cible[3] < 20 || (Math.abs(d[i] - cible[0]) < 48 && Math.abs(d[i + 1] - cible[1]) < 48 && Math.abs(d[i + 2] - cible[2]) < 48));
  const vu = new Uint8Array(W * H); const pile = new Int32Array(W * H); let n = 0; pile[n++] = sy * W + sx; vu[sy * W + sx] = 1;
  while (n) {
    const p = pile[--n]; const i = p * 4; d[i] = nv[0]; d[i + 1] = nv[1]; d[i + 2] = nv[2]; d[i + 3] = 255; const px = p % W;
    if (px > 0 && !vu[p - 1] && proche((p - 1) * 4)) { vu[p - 1] = 1; pile[n++] = p - 1; }
    if (px < W - 1 && !vu[p + 1] && proche((p + 1) * 4)) { vu[p + 1] = 1; pile[n++] = p + 1; }
    if (p >= W && !vu[p - W] && proche((p - W) * 4)) { vu[p - W] = 1; pile[n++] = p - W; }
    if (p < W * H - W && !vu[p + W] && proche((p + W) * 4)) { vu[p + W] = 1; pile[n++] = p + W; }
  }
  x.putImageData(im, 0, 0);
}
async function bdGarderDessin(t) {
  if (BD_DES.mode === 'case') {
    const r = await F.creationPhoto('BD ' + ((album() && album().titre) || '') + ' dessin', await bdOctetsPng(t), 'png');
    if (!r || !r.ok) { toast('Je n’ai pas pu garder ton dessin.'); return; }
    const c = planche().cases[S.vue.casesel]; c.img = r.chemin; c.imgFlocon = BD_DES.baseFlocon; delete c.cadrage; bdFermerDessin(); sauverAlbum(); render(); toast('Ton dessin est dans la case. Tu pourras le reprendre avec « Dessiner ».');
    return;
  }
  const rc = bdRecadrer(t); if (!rc) { toast('Ta feuille est encore vide !'); return; }
  const nomEl = document.getElementById('bdd-nom'); const nom = (nomEl && nomEl.value.trim()) || 'Mon personnage';
  const r = await F.persoEcrire(nom, await bdOctetsPng(rc)); if (!r || !r.ok) { toast('Je n’ai pas pu garder ton personnage.'); return; }
  const flocon = BD_DES.flocon; bdFermerDessin(); await bdChargerBanque(); BD.banqueMsg = false; await bdAjouterPersoCase(r.chemin, flocon); render(); toast(`${r.nom} est dans « Mes personnages ».`);
}

// ---------- Imprimer mes personnages ----------
// Tailles pensées pour les planches vides imprimées (pageImpression : A4 210×297 mm, marges 12 mm, 6 mm entre cases,
// donc 186×273 mm utiles). Une case du gabarit « 6 cases » fait 90×87 mm, « 4 cases » 90×133,5 mm, « une grande case »
// 186×273 mm. Le personnage prend environ 80 % de la hauteur de la case, et rentre en largeur.
const BD_TAILLES_PERSO = {
  p: { nom: 'Petit', sous: 'pour 6 cases', h: 70, wmax: 76, grille: [4, 5] },
  m: { nom: 'Moyen', sous: 'pour 4 cases', h: 105, wmax: 76, grille: [5, 6] },
  g: { nom: 'Grand', sous: 'pour une grande case', h: 200, wmax: 158, grille: [6, 8] }
};
function bdFeuilleHtml() {
  const f = BD.feuille; const b = BD.banque || { miens: [], flocon: [] };
  const groupes = [{ id: 'miens', nom: 'Mes personnages', l: b.miens.map((x) => ({ chemin: x.chemin, url: x.url, nom: x.nom })) }].concat(b.flocon.map((x) => ({ id: x.id, nom: x.nom, l: x.poses.map((q) => ({ chemin: q.chemin, url: q.url, nom: q.nom })) })));
  if (!groupes.some((g) => g.id === f.onglet)) f.onglet = groupes[0].l.length ? 'miens' : (groupes[1] ? groupes[1].id : 'miens');
  const tous = groupes.find((g) => g.id === f.onglet).l;
  const onglets = groupes.length > 1 ? `<div class="onglets-persos">${groupes.map((g) => { const n = g.l.filter((x) => f.choix.includes(x.chemin)).length; return `<button class="${g.id === f.onglet ? 'on' : ''}" data-a="bdFeuilleOnglet" data-k="${esc(g.id)}">${g.l[0] ? `<img src="${esc(g.l[0].url)}" alt="">` : '<span class="e">✏️</span>'}<span>${esc(g.nom)}${n ? ` (${n})` : ''}</span></button>`; }).join('')}</div>` : '';
  return `<div class="voile-bd"><div class="panneau cam-bd bd-feuille-carte"><h3>🖨 Imprimer mes personnages</h3>
    <p class="muet" style="margin:0">Choisis tes personnages, leur taille, puis s’ils sont à découper ou à reproduire au quadrillage.</p>
    ${onglets}<div class="choix-persos">${tous.map((x) => `<button class="${f.choix.includes(x.chemin) ? 'on' : ''}" data-a="bdFeuilleChoix" data-c="${esc(x.chemin)}" title="${esc(x.nom)}"><img src="${esc(x.url)}" alt=""><span>${esc(x.nom)}</span></button>`).join('') || '<p class="muet">Crée d’abord un personnage.</p>'}</div>
    <div class="rang wrap"><b>Taille</b>${Object.entries(BD_TAILLES_PERSO).map(([k, t]) => `<button class="puce ${f.taille === k ? 'on' : ''}" data-a="bdFeuilleTaille" data-k="${k}">${t.nom} <span class="muet">${t.sous}</span></button>`).join('')}</div>
    <div class="rang wrap"><b>Pour</b><button class="puce ${f.mode === 'decoupe' ? 'on' : ''}" data-a="bdFeuilleMode" data-k="decoupe">✂️ Découper et coller</button><button class="puce ${f.mode === 'quadrillage' ? 'on' : ''}" data-a="bdFeuilleMode" data-k="quadrillage">▦ Reproduire au quadrillage</button></div>
    <div class="rang wrap"><button class="btn" data-a="bdFeuilleImprimer" ${f.choix.length ? '' : 'disabled'}>🖨 Imprimer${f.choix.length ? ' (' + f.choix.length + ')' : ''}</button><button class="btn doux" data-a="bdFeuilleFermer">Annuler</button></div></div></div>`;
}
function bdTailleImage(url) { return new Promise((ok) => { const i = new Image(); i.onload = () => ok({ w: i.naturalWidth || 1, h: i.naturalHeight || 1 }); i.onerror = () => ok({ w: 1, h: 1 }); i.src = url; }); }
// Un modèle quadrillé ou une grille vide (repères A, B, C… en haut, 1, 2, 3… à gauche).
function bdQuadrillage(url, col, lig, w, h, vide) {
  if (vide && typeof window.qdGrilleVideHtml === 'function') return window.qdGrilleVideHtml({ colonnes: col, lignes: lig, largeurMm: w, hauteurMm: h });
  if (!vide && typeof window.qdModeleHtml === 'function') return window.qdModeleHtml(url, { colonnes: col, lignes: lig, largeurMm: w, hauteurMm: h, noirEtBlanc: false });
  const traits = [...Array(col + 1)].map((_, i) => `<line x1="${(i * w / col).toFixed(2)}" y1="0" x2="${(i * w / col).toFixed(2)}" y2="${h}"/>`).join('') + [...Array(lig + 1)].map((_, j) => `<line x1="0" y1="${(j * h / lig).toFixed(2)}" x2="${w}" y2="${(j * h / lig).toFixed(2)}"/>`).join('');
  const haut = [...Array(col)].map((_, i) => `<span style="width:${(w / col).toFixed(2)}mm">${'ABCDEFGHIJKL'[i]}</span>`).join('');
  const gauche = [...Array(lig)].map((_, j) => `<span style="height:${(h / lig).toFixed(2)}mm">${j + 1}</span>`).join('');
  return `<div class="qd"><div class="qd-haut">${haut}</div><div class="qd-corps"><div class="qd-gauche">${gauche}</div><div class="qd-boite" style="width:${w}mm;height:${h}mm">${vide ? '' : `<img src="${esc(url)}" alt="">`}<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${traits}</svg></div></div></div>`;
}
async function bdFeuillePdf() {
  const f = BD.feuille; const T = BD_TAILLES_PERSO[f.taille]; const b = BD.banque || { miens: [], flocon: [] };
  const tous = b.miens.concat(b.flocon.flatMap((x) => x.poses)); const choisis = tous.filter((x) => f.choix.includes(x.chemin));
  const unites = [];
  for (const x of choisis) {
    const t = await bdTailleImage(x.url); const ar = t.w / t.h;
    let h = T.h, w = h * ar; if (w > T.wmax) { w = T.wmax; h = w / ar; }
    w = Math.round(w * 10) / 10; h = Math.round(h * 10) / 10;
    if (f.mode === 'decoupe') unites.push({ w: w + 10, h: h + 10, html: `<div class="decoupe" style="width:${w}mm;height:${h}mm"><img src="${esc(x.url)}" alt="" style="width:${w}mm;height:${h}mm"></div>` });
    else {
      // Des cases à peu près carrées : le nombre de lignes (ou de colonnes, si le personnage est couché) est fixé
      // par la taille, l'autre suit la forme du personnage.
      const base = T.grille[1]; const lig = ar > 1 ? Math.max(2, Math.round(base * h / w)) : base; const col = ar > 1 ? base : Math.max(2, Math.round(base * w / h));
      const bloc = (vide) => ({ w: w + 6, h: h + 6 + 6, html: `<div class="qd-titre">${vide ? 'À toi de dessiner' : 'Le modèle'}</div>${bdQuadrillage(x.url, col, lig, w, h, vide)}` });
      const m = bloc(false), g = bloc(true);
      if (m.w + g.w + 8 <= 190) unites.push({ w: m.w + g.w + 8, h: m.h, html: `<div class="qd-paire"><div>${m.html}</div><div>${g.html}</div></div>` });
      else { unites.push(m); unites.push(g); }
    }
  }
  // Rangement sur des pages A4 (190×277 mm utiles), ligne par ligne.
  const pages = [[]]; let x0 = 0, y0 = 0, hl = 0;
  for (const u of unites) {
    if (x0 > 0 && x0 + u.w > 190) { x0 = 0; y0 += hl + 6; hl = 0; }
    if (y0 > 0 && y0 + u.h > 277) { pages.push([]); x0 = 0; y0 = 0; hl = 0; }
    pages[pages.length - 1].push(`<div class="unite" style="left:${x0}mm;top:${y0}mm">${u.html}</div>`); x0 += u.w + 6; hl = Math.max(hl, u.h);
  }
  const css = `@page{size:A4;margin:0}body{margin:0;font-family:'Comic Sans MS','Outfit',sans-serif}
    .page{position:relative;width:210mm;height:297mm;page-break-after:always;overflow:hidden;box-sizing:border-box}
    .unite{position:absolute;margin:10mm 0 0 10mm}
    .decoupe{border:0.4mm dashed #555;padding:4.6mm;box-sizing:content-box;position:relative}.decoupe img{display:block}
    .decoupe::before{content:'✂';position:absolute;top:-3.2mm;left:3mm;font-size:4mm;background:#fff;color:#555;line-height:1}
    .qd-paire{display:flex;gap:8mm}.qd-titre{font-size:3.2mm;color:#555;margin:0 0 1mm 6mm;height:5mm}
    .qd-haut{display:flex;margin-left:6mm;height:5mm;font-size:3mm;color:#666}.qd-haut span{text-align:center}
    .qd-corps{display:flex}.qd-gauche{width:6mm;display:flex;flex-direction:column;font-size:3mm;color:#666}.qd-gauche span{display:flex;align-items:center;justify-content:center}
    .qd-boite{position:relative;box-sizing:border-box}.qd-boite img{position:absolute;inset:0;width:100%;height:100%;display:block}
    .qd-boite svg{position:absolute;inset:0;width:100%;height:100%;stroke:#4a6fa5;stroke-width:0.3;fill:none}`;
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>${pages.filter((p) => p.length).map((p) => `<div class="page">${p.join('')}</div>`).join('')}</body></html>`;
  const titre = f.mode === 'decoupe' ? 'Mes personnages à découper' : 'Mes personnages à reproduire';
  const r = await F.fairePdf(titre, html, { imprimer: true });
  toast(r && r.ok ? 'La fenêtre de l’imprimante s’ouvre. La feuille est aussi dans ta galerie, en PDF.' : 'Je n’ai pas pu préparer la feuille.', 6000);
  return r;
}

Object.assign(A, {
  bdDessiner: () => { const c = planche().cases[S.vue.casesel]; bdOuvrirDessin('case', { chemin: c.img, baseFlocon: !!(c.img && c.imgFlocon) }); },
  bdBanque: async () => { if (BD.banque) { BD.banque = null; render(); return; } await bdChargerBanque(); BD.banqueMsg = true; BD.picker = null; render(); },
  bdMsgOk: () => { BD.banqueMsg = false; render(); },
  bdPoserPerso: async (d) => { await bdAjouterPersoCase(d.c, d.f === '1'); render(); },
  bdPersoTaille: (d) => { const q = planche().cases[S.vue.casesel].persos[S.vue.persosel]; q.l = Math.max(8, Math.min(150, Math.round(q.l + Number(d.d) * 4))); delete q.t; sauverAlbum(); render(); },
  bdPersoTailleFixe: async (d) => {
    const p = planche(); const q = p.cases[S.vue.casesel].persos[S.vue.persosel];
    if (!q.ar) { const t = await bdTailleImage(versUrlFichier(q.img)); q.ar = t.w / t.h; }
    BD.taillePerso = d.k; const reduit = bdTaillePerso(q, p, S.vue.casesel, d.k); sauverAlbum(); render();
    if (reduit) toast('Cette case est trop petite pour cette taille : ton personnage est réduit pour tenir dedans.', 5000);
  },
  bdPersoRetourner: () => { const q = planche().cases[S.vue.casesel].persos[S.vue.persosel]; q.flip = !q.flip; sauverAlbum(); render(); },
  bdPersoDevant: () => { const l = planche().cases[S.vue.casesel].persos; const [q] = l.splice(S.vue.persosel, 1); l.push(q); S.vue.persosel = l.length - 1; sauverAlbum(); render(); },
  bdPersoEnlever: () => { planche().cases[S.vue.casesel].persos.splice(S.vue.persosel, 1); S.vue.persosel = undefined; sauverAlbum(); render(); },
  bdPersoNouveau: () => { BD.banqueMsg = false; BD.nouveau = { etape: 'choix' }; render(); },
  bdNouveauFermer: () => { BD.nouveau = null; couperCamBD(); render(); },
  bdNouveauPhoto: () => { BD.nouveau = null; BD.cam = { perso: true }; render(); },
  bdNouveauImages: async () => { const [cr, ph] = await Promise.all([F.creations(), F.photos()]); BD.nouveau = { etape: 'images', images: (cr || []).filter((f) => f.type === 'image').concat(ph || []) }; render(); },
  bdNouveauImage: async (d) => { const b = await bdBitmap(d.c); if (!b) { toast('Je n’arrive pas à ouvrir cette image.'); return; } bdOuvrirDetourage(b); },
  bdNouveauDessiner: () => { BD.nouveau = null; render(); bdOuvrirDessin('perso', {}); },
  bdDetourNiveau: (d) => { const n = BD.nouveau; const t = bdDetourer(n.source, d.k); n.niveau = d.k; if (t) { n.toile = t; n.url = t.toDataURL('image/png'); } else toast('Avec ce réglage, je ne vois plus ton dessin.'); render(); },
  bdPersoGarder: async () => {
    const n = BD.nouveau; const r = await F.persoEcrire((n.nom || '').trim() || 'Mon personnage', await bdOctetsPng(n.toile));
    if (!r || !r.ok) { toast('Je n’ai pas pu garder ton personnage.'); return; }
    BD.nouveau = null; await bdChargerBanque(); BD.banqueMsg = false; await bdAjouterPersoCase(r.chemin, false); render(); toast(`${r.nom} est dans « Mes personnages ».`);
  },
  bdPersoVariante: (d) => { bdOuvrirDessin('perso', { chemin: d.c, nom: d.n + ' (ma version)', flocon: true }); },
  bdFeuille: async () => { if (!BD.banque) await bdChargerBanque(); const p = planche(); BD.feuille = { choix: [], taille: BD.taillePerso || (p && p.gabarit ? bdTailleDuGabarit(p.gabarit) : 'm'), mode: 'decoupe' }; render(); },
  bdFeuilleOnglet: (d) => { BD.feuille.onglet = d.k; render(); },
  bdOngletFlocon: (d) => { BD.ongletFlocon = d.k; render(); },
  bdFeuilleChoix: (d) => { const l = BD.feuille.choix; const i = l.indexOf(d.c); if (i >= 0) l.splice(i, 1); else l.push(d.c); render(); },
  bdFeuilleTaille: (d) => { BD.feuille.taille = d.k; BD.taillePerso = d.k; render(); },
  bdFeuilleMode: (d) => { BD.feuille.mode = d.k; render(); },
  bdFeuilleFermer: () => { BD.feuille = null; render(); },
  bdFeuilleImprimer: async () => { await bdFeuillePdf(); BD.feuille = null; render(); }
});
Object.assign(SAISIES, { bdPersoNom: (v) => { if (BD.nouveau) BD.nouveau.nom = v; } });
(() => { const st = document.createElement('style'); st.textContent = `
  .bd-choix .titre-choix,.bd-banque .titre-choix{display:block;margin:var(--e-2) 0 var(--e-1);font-size:var(--t-s)}
  .bd-banque{display:flex;flex-direction:column;gap:var(--e-2)}
  .bd-msg-crea{background:var(--accent-pale);border-radius:var(--r-m);padding:var(--e-3) var(--e-4);font-size:var(--t-m)}.bd-msg-crea p{margin:0 0 var(--e-2)}
  .choix-persos{display:flex;flex-wrap:wrap;gap:var(--e-2)}
  .onglets-persos{display:flex;gap:var(--e-2);overflow-x:auto;padding:var(--e-1) 2px var(--e-2)}
  .onglets-persos button{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;background:var(--surface-pleine);border-radius:var(--r-m);padding:var(--e-1) var(--e-2);font-size:var(--t-xs);font-weight:700;box-shadow:inset 0 0 0 1px var(--trait)}
  .onglets-persos button.on{background:var(--accent-pale);box-shadow:inset 0 0 0 3px var(--accent)}
  .onglets-persos img{width:44px;height:44px;object-fit:contain}.onglets-persos .e{font-size:28px;line-height:44px}
  .bd-feuille-carte{max-height:calc(100vh - 60px);overflow:auto}
  .choix-persos button{width:84px;background:var(--surface-pleine);border-radius:var(--r-s);padding:var(--e-1);display:flex;flex-direction:column;align-items:center;gap:2px;font-size:var(--t-xs);background-image:linear-gradient(45deg,#f1f1f1 25%,transparent 25%,transparent 75%,#f1f1f1 75%),linear-gradient(45deg,#f1f1f1 25%,transparent 25%,transparent 75%,#f1f1f1 75%);background-size:12px 12px;background-position:0 0,6px 6px;box-shadow:var(--ombre-s)}
  .choix-persos button.on{outline:3px solid var(--accent)}
  .choix-persos img{width:72px;height:72px;object-fit:contain}.choix-persos span{max-width:78px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .choix-persos .nouveau-perso{border:2px dashed var(--accent);color:var(--accent);font-weight:700;justify-content:center;min-height:90px;background:var(--surface-pleine)}
  .choix-persos .pose{display:flex;flex-direction:column;gap:3px;align-items:center}
  .perso-flocon{display:flex;flex-direction:column;gap:3px}
  .zone-planche [data-perso]{cursor:move;touch-action:none;user-select:none}
  .zone-planche img.perso-bd.on{outline:2px dashed var(--accent);outline-offset:2px}
  .bd-damier{background-color:#fff;background-image:linear-gradient(45deg,#eee 25%,transparent 25%,transparent 75%,#eee 75%),linear-gradient(45deg,#eee 25%,transparent 25%,transparent 75%,#eee 75%);background-size:20px 20px;background-position:0 0,10px 10px;border-radius:var(--r-s);display:flex;justify-content:center}
  #bd-detoure{max-width:100%;max-height:46vh;display:block}
  #bd-dessin .bd-dessin-carte{width:min(1000px,96vw);max-height:94vh;overflow:auto}
  #bd-dessin .bd-dessin-corps{display:grid;grid-template-columns:minmax(0,1fr) 240px;gap:var(--e-4);align-items:start}
  #bd-dessin .bd-feuille{position:relative;max-height:74vh;max-width:100%;margin:auto;background:#fff;box-shadow:var(--ombre-l);border-radius:6px;overflow:hidden}
  #bd-dessin .bd-feuille canvas{display:block;width:100%;height:100%;touch-action:none;cursor:crosshair}
  #bd-dessin .bd-dessin-outils{display:flex;flex-direction:column;gap:var(--e-3)}
  #bd-dessin .bd-couleurs{display:grid;grid-template-columns:repeat(6,1fr);gap:var(--e-2)}
  #bd-dessin .bd-couleurs button{aspect-ratio:1;border-radius:50%;box-shadow:inset 0 0 0 2px rgba(0,0,0,.15)}#bd-dessin .bd-couleurs button.on{outline:3px solid var(--encre);outline-offset:2px}
  #bd-dessin .bd-couleurs input{grid-column:span 6;width:100%;height:30px;border:0;background:none}
  #bd-dessin .point{display:inline-block;border-radius:50%;background:var(--encre)}
  .bd-accent{--accent:var(--rose);--accent-pale:var(--rose-pale)}
  .bd-feuille-carte{width:min(760px,94vw)}
  @media (max-width:900px){#bd-dessin .bd-dessin-corps{grid-template-columns:1fr}}`; document.head.appendChild(st); })();

// ---------- Caméra ----------
async function camBD() {
  if (BD.cam.flux) return;
  try { BD.cam.flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 } } }); } catch (e) { toast('Je ne trouve pas de caméra.'); BD.cam = null; render(); return; }
  const v = document.getElementById('bd-video'); if (v) { v.srcObject = BD.cam.flux; v.play().catch(() => {}); }
}
function couperCamBD() { if (BD.cam && BD.cam.flux) BD.cam.flux.getTracks().forEach((t) => t.stop()); BD.cam = null; }
function bdApresRendu() {
  const v = document.getElementById('bd-video');
  if (v && BD.cam) { if (BD.cam.flux && v.srcObject !== BD.cam.flux) { v.srcObject = BD.cam.flux; v.play().catch(() => {}); } else if (!BD.cam.flux) camBD(); }
  else if (!v && BD.cam && BD.cam.flux) couperCamBD();
}
async function photoBD() {
  const v = document.getElementById('bd-video'); if (!v || v.readyState < 2) return null;
  for (let i = 3; i > 0; i--) { const el = document.getElementById('bd-compte'); if (el) { el.textContent = i; el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat'); } await new Promise((ok) => setTimeout(ok, 800)); }
  const el = document.getElementById('bd-compte'); if (el) el.textContent = '';
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  const r = await F.creationPhoto('BD ' + (album().titre || ''), new Uint8Array(await blob.arrayBuffer()), 'jpg');
  return r && r.ok ? r.chemin : null;
}

// ---------- Glisser les bulles ----------
document.addEventListener('pointerdown', (e) => {
  const pe = e.target.closest && e.target.closest('[data-perso]');
  if (pe) { // un personnage posé dans la case : on le déplace
    const [i, k] = pe.dataset.perso.split('-').map(Number); S.vue.casesel = i; S.vue.persosel = k; S.vue.bullesel = undefined;
    const box = pe.parentElement.getBoundingClientRect(); const r = pe.getBoundingClientRect();
    BD.persoGlisse = { el: pe, box, i, k, dx: e.clientX - r.left, dy: e.clientY - r.top, bouge: false };
    e.preventDefault(); e.stopPropagation(); return;
  }
  const im = e.target.closest && !e.target.closest('[data-bulle]') && e.target.closest('[data-cadrer]');
  if (im) { // recadrer l'image de la case sélectionnée
    const i = Number(im.dataset.cadrer); const k = bdCadrage(planche().cases[i]); const r = im.parentElement.getBoundingClientRect();
    BD.cadre = { im, i, x0: e.clientX, y0: e.clientY, kx: k.x, ky: k.y, z: k.z, w: r.width, h: r.height, bouge: false };
    e.preventDefault(); e.stopPropagation(); return;
  }
  const el = e.target.closest && e.target.closest('[data-bulle]'); if (!el) return;
  const [i, k] = el.dataset.bulle.split('-').map(Number); S.vue.casesel = i; S.vue.bullesel = k; S.vue.persosel = undefined;
  const box = el.parentElement.getBoundingClientRect(); BD.glisse = { el, box, i, k, dx: e.clientX - el.getBoundingClientRect().left, dy: e.clientY - el.getBoundingClientRect().top, bouge: false };
  e.preventDefault(); e.stopPropagation();
}, true);
document.addEventListener('pointermove', (e) => {
  const pg = BD.persoGlisse;
  if (pg) {
    pg.bouge = true;
    pg.x = Math.max(-40, Math.min(95, ((e.clientX - pg.dx - pg.box.left) / pg.box.width) * 100)); pg.y = Math.max(-40, Math.min(95, ((e.clientY - pg.dy - pg.box.top) / pg.box.height) * 100));
    pg.el.style.left = pg.x + '%'; pg.el.style.top = pg.y + '%'; return;
  }
  const q = BD.cadre;
  if (q) { // on tire l'image : glisser vers la droite montre davantage sa gauche
    const dx = e.clientX - q.x0, dy = e.clientY - q.y0; if (Math.abs(dx) + Math.abs(dy) > 3) q.bouge = true;
    q.x = Math.max(0, Math.min(100, q.kx - (dx / q.w) * 100 / q.z)); q.y = Math.max(0, Math.min(100, q.ky - (dy / q.h) * 100 / q.z));
    q.im.style.objectPosition = `${q.x}% ${q.y}%`; q.im.style.transformOrigin = `${q.x}% ${q.y}%`; return;
  }
  const g = BD.glisse; if (!g) return; g.bouge = true;
  const x = Math.max(0, Math.min(85, ((e.clientX - g.dx - g.box.left) / g.box.width) * 100)); const y = Math.max(0, Math.min(88, ((e.clientY - g.dy - g.box.top) / g.box.height) * 100));
  g.el.style.left = x + '%'; g.el.style.top = y + '%'; g.x = x; g.y = y;
});
document.addEventListener('pointerup', () => {
  const pg = BD.persoGlisse;
  if (pg) { BD.persoGlisse = null; const q = planche().cases[pg.i].persos[pg.k]; if (pg.bouge && pg.x !== undefined) { q.x = Math.round(pg.x); q.y = Math.round(pg.y); sauverAlbum(); } render(); return; }
  const q = BD.cadre;
  if (q) { BD.cadre = null; if (q.bouge && q.x !== undefined) { const c = planche().cases[q.i]; c.cadrage = Object.assign(bdCadrage(c), { x: Math.round(q.x), y: Math.round(q.y) }); sauverAlbum(); } return; }
  const g = BD.glisse; if (!g) return; BD.glisse = null;
  const b = planche().cases[g.i].bulles[g.k]; if (g.bouge && g.x !== undefined) { b.x = Math.round(g.x); b.y = Math.round(g.y); sauverAlbum(); }
  render(); const t = document.querySelector('[data-in="bdTexteBulle"]'); if (t && !g.bouge) t.focus();
});

function pageImpression(titre, planches, opts) {
  const o = opts || {};
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0}
    ${CSS_PLANCHE} .planche{width:210mm;height:297mm;aspect-ratio:auto;page-break-after:always;padding:12mm;gap:6mm}
    .couv{width:210mm;height:297mm;display:flex;flex-direction:column;align-items:center;justify-content:center;page-break-after:always;font-family:'Comic Sans MS',sans-serif}
    .couv h1{font-size:44pt;margin:0 15mm;text-align:center}.couv p{font-size:16pt}.couv .credit{font-size:13pt;margin-top:0;color:#444}</style></head><body>
    ${o.couverture ? `<div class="couv"><h1>${esc(titre)}</h1><p>une BD de ${esc((S.profil && S.profil.prenom) || '')}</p>${o.credit ? `<p class="credit">Dessins : ${esc((S.profil && S.profil.prenom) || '')}</p>` : ''}</div>` : ''}
    ${planches.map((p) => plancheHtml(p, { vide: o.vide })).join('')}</body></html>`;
}

Object.assign(A, {
  bdSelBulle: () => {},
  bdSelPerso: () => {},
  bdCreer: async () => {
    const titre = String(S.vue.titre || '').trim() || 'Ma BD'; const fichier = 'bd-' + Date.now().toString(36) + '.json';
    await F.ecrireDoc('bd', fichier, { titre, planches: [], cree: new Date().toISOString(), modifie: new Date().toISOString() });
    S.docs.bd = await F.listerDocs('bd'); S.vue = { ref: 'bd', fichier }; render();
  },
  bdOuvrir: (d) => { BD.picker = null; BD.banque = null; BD.bloque = false; BD.aSupprimer = null; S.vue = { ref: 'bd', fichier: d.f }; render(); },
  bdBloque: () => { BD.bloque = !BD.bloque; render(); },
  bdAnnuler: () => { const a = album(); if (!a) return; bdHistoPret(a); const H = BD_HISTO; if (!H.avant.length) { toast('Rien à annuler.'); return; } clearTimeout(BD.minuterie); H.apres.push(H.dernier); H.dernier = H.avant.pop(); H.fusion = null; a.planches = JSON.parse(H.dernier); bdApresHisto(a); },
  bdRetablir: () => { const a = album(); if (!a) return; bdHistoPret(a); const H = BD_HISTO; if (!H.apres.length) { toast('Rien à rétablir.'); return; } H.avant.push(H.dernier); H.dernier = H.apres.pop(); H.fusion = null; a.planches = JSON.parse(H.dernier); bdApresHisto(a); },
  bdPlancheNav: (d) => { const a = album(); const j = S.vue.planche + Number(d.d); if (j < 0 || j >= a.planches.length) return; A.bdPlanche({ i: j }); },
  bdImprimerPlanche: async () => {
    const a = album(); const p = planche(); if (!p) return; await sauverAlbumMaintenant();
    const r = await F.fairePdf((a.titre || 'Ma BD') + ' - planche ' + (S.vue.planche + 1), pageImpression(a.titre, [p], {}), { imprimer: true });
    toast(r && r.ok ? 'Ta planche part à l’imprimante. Elle est aussi dans Mes créations, en PDF.' : 'Je n’ai pas pu préparer la planche.', 6000);
  },
  bdSupprimer: async (d) => {
    if (BD.aSupprimer !== d.f) { BD.aSupprimer = d.f; render(); setTimeout(() => { if (BD.aSupprimer === d.f) { BD.aSupprimer = null; render(); } }, 4000); return; }
    BD.aSupprimer = null; await F.effacerDoc('bd', d.f); S.docs.bd = await F.listerDocs('bd'); render();
  },
  bdVidesDirect: () => { S.vue.vides = !S.vue.vides; render(); const z = document.getElementById('atelier-vides'); if (z) z.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  bdVides: () => { S.vue.vides = !S.vue.vides; render(); const z = document.getElementById('atelier-vides'); if (z) z.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
  bdVideG: (d) => { pagesVides()[S.vue.vsel].g = d.g; render(); },
  bdVideBulles: () => { const x = pagesVides()[S.vue.vsel]; x.bulles = !x.bulles; render(); },
  bdVpSel: (d) => { S.vue.vsel = Number(d.k); render(); },
  bdVpAjout: () => { const l = pagesVides(); l.push(Object.assign({}, l[S.vue.vsel])); S.vue.vsel = l.length - 1; render(); },
  bdVpSuppr: () => { const l = pagesVides(); if (l.length > 1) { l.splice(S.vue.vsel, 1); S.vue.vsel = Math.max(0, S.vue.vsel - 1); } render(); },
  bdVpPartout: () => { const l = pagesVides(); const c = l[S.vue.vsel]; l.forEach((x) => { x.g = c.g; x.bulles = c.bulles; }); toast('Toutes tes pages ont maintenant ces cases.'); render(); },
  bdImprimerVides: async () => {
    const r = await F.fairePdf('Planches de BD vides', pageImpression('', planchesVides(), { vide: true }), { imprimer: true });
    toast(r && r.ok ? 'La fenêtre de l’imprimante s’ouvre. À tes crayons !' : 'Je n’ai pas pu préparer les planches.', 6000);
  },
  bdPlanche: (d) => { BD.aSupprimer = null; S.vue.planche = Number(d.i); S.vue.casesel = undefined; S.vue.bullesel = undefined; S.vue.persosel = undefined; BD.picker = null; BD.banque = null; render(); },
  bdAjouter: (d) => { const a = album(); a.planches.push(planchePapier(d.g)); sauverAlbum(); S.vue.planche = a.planches.length - 1; S.vue.casesel = 0; S.vue.bullesel = undefined; S.vue.persosel = undefined; BD.picker = null; BD.banque = null; render(); },
  bdBougerPlanche: (d) => { const a = album(); const i = Number(d.i), j = i + Number(d.d); if (j < 0 || j >= a.planches.length) return; [a.planches[i], a.planches[j]] = [a.planches[j], a.planches[i]]; sauverAlbum(); render(); },
  bdEffacerPlanche: () => {
    const k = 'p' + S.vue.planche; if (BD.aSupprimer !== k) { BD.aSupprimer = k; render(); setTimeout(() => { if (BD.aSupprimer === k) { BD.aSupprimer = null; render(); } }, 4000); return; }
    BD.aSupprimer = null; album().planches.splice(S.vue.planche, 1); sauverAlbum(); delete S.vue.planche; S.vue.casesel = undefined; S.vue.bullesel = undefined; S.vue.persosel = undefined; render(); toast('Planche enlevée. « Annuler » la remet.');
  },
  bdPhotoPlanche: () => { BD.cam = { planche: true }; render(); },
  bdCamCase: () => { BD.cam = { cas: S.vue.casesel }; render(); },
  bdCamFermer: () => { couperCamBD(); render(); },
  bdClic: async () => {
    if (BD.cam && BD.cam.perso) { const toile = await bdCapture(); couperCamBD(); if (toile) bdOuvrirDetourage(toile); else render(); return; }
    const chemin = await photoBD(); const cam = BD.cam; couperCamBD(); if (!chemin) { render(); return; }
    const a = album();
    if (cam.planche) { a.planches.push({ type: 'photo', chemin }); toast('Ta planche est dans l’album !'); }
    else if (cam.cas !== undefined) { const c = planche().cases[cam.cas]; c.img = chemin; c.imgFlocon = false; delete c.cadrage; }
    sauverAlbum(); render();
  },
  bdCase: (d) => { if (S.vue.casesel !== Number(d.i)) { S.vue.persosel = undefined; BD.banque = null; } S.vue.casesel = Number(d.i); S.vue.bullesel = undefined; BD.picker = null; render(); },
  bdImages: async () => {
    const [cr, ph, de] = await Promise.all([F.creations(), F.photos(), F.animDecors()]);
    BD.picker = (cr || []).filter((f) => f.type === 'image').map((f) => Object.assign(f, { groupe: 'moi' })).concat((ph || []).map((f) => Object.assign(f, { groupe: 'moi' })), (de || []).filter((f) => f.origine === 'flocon').map((f) => Object.assign(f, { groupe: 'flocon' })), (de || []).filter((f) => f.origine === 'mes').map((f) => Object.assign(f, { groupe: 'mes' }))); BD.banque = null; render();
  },
  bdChoisirImage: (d) => { const c = planche().cases[S.vue.casesel]; c.img = d.c; c.imgFlocon = d.f === '1'; delete c.cadrage; BD.picker = null; sauverAlbum(); render(); },
  bdSansImage: () => { const c = planche().cases[S.vue.casesel]; c.img = null; delete c.imgFlocon; delete c.cadrage; sauverAlbum(); render(); },
  bdBulle: (d) => { const c = planche().cases[S.vue.casesel]; c.bulles.push({ type: d.t, texte: '', x: d.t === 'recit' ? 3 : 10 + (c.bulles.length * 12) % 50, y: d.t === 'recit' ? 3 : 8 + (c.bulles.length * 14) % 50 }); S.vue.bullesel = c.bulles.length - 1; sauverAlbum(); render(); const t = document.querySelector('[data-in="bdTexteBulle"]'); if (t) t.focus(); },
  bdZoom: (d) => { const c = planche().cases[S.vue.casesel]; const k = bdCadrage(c); k.z = Math.max(1, Math.min(3, Math.round((k.z + Number(d.d) * 0.25) * 100) / 100)); c.cadrage = k; sauverAlbum(); render(); },
  bdRecentrer: () => { planche().cases[S.vue.casesel].cadrage = { z: 1, x: 50, y: 50 }; sauverAlbum(); render(); },
  bdEffets: () => { BD.effets = !BD.effets; render(); },
  bdEffet: (d) => { const [t, col] = BD_EFFETS[Number(d.k)]; const c = planche().cases[S.vue.casesel]; const n = c.bulles.length;
    c.bulles.push({ type: 'effet', texte: t, couleur: col, angle: [-8, 6, -4, 9][n % 4], taille: 'm', x: 10 + (n * 17) % 50, y: 25 + (n * 13) % 45 }); S.vue.bullesel = n; BD.effets = false; sauverAlbum(); render(); },
  bdTaille: (d) => { planche().cases[S.vue.casesel].bulles[S.vue.bullesel].taille = d.t; sauverAlbum(); render(); },
  bdPointe: (d) => { planche().cases[S.vue.casesel].bulles[S.vue.bullesel].queue = d.q; sauverAlbum(); render(); },
  bdEnleverBulle: () => { planche().cases[S.vue.casesel].bulles.splice(S.vue.bullesel, 1); S.vue.bullesel = undefined; sauverAlbum(); render(); },
  bdImprimerAlbum: async () => {
    const a = album();
    if (!a.planches.length) { if (!S.vue.vides) A.bdVides(); toast('Ton album n’a pas encore de planche. Imprime des planches vides pour dessiner, ou ajoute une planche.', 7000); return; }
    await sauverAlbumMaintenant();
    const r = await F.fairePdf(a.titre || 'Ma BD', pageImpression(a.titre, a.planches, { couverture: true, credit: bdToutDeMoi(a) }), { imprimer: true });
    toast(r && r.ok ? 'Ton album part à l’imprimante, et il est aussi dans Mes créations.' : 'Je n’ai pas pu fabriquer l’album.', 6000);
  }
});
Object.assign(SAISIES, {
  bdNouveau: (v) => { S.vue.titre = v; },
  bdTitre: (v) => { const a = album(); if (a) { a.titre = v.trim() || 'Ma BD'; bdEcrire(); const h = document.querySelector('.section.bd .barre-outil h2'); if (h) h.textContent = a.titre; } },
  bdTexteBulle: (v) => { const b = planche().cases[S.vue.casesel].bulles[S.vue.bullesel]; b.texte = v; sauverAlbum('texte' + S.vue.casesel + '-' + S.vue.bullesel); const el = document.querySelector(`[data-bulle="${S.vue.casesel}-${S.vue.bullesel}"]`); if (el) el.textContent = v || '…'; }
});
// Clavier : Ctrl+Z / Ctrl+Y pour annuler et rétablir, Suppr pour enlever la bulle ou le personnage choisi
// (pas pendant qu'elle écrit dans un champ : là, le clavier garde son rôle habituel).
document.addEventListener('keydown', (e) => {
  const v = S.vue; if (!v || v.ref !== 'bd' || !v.fichier || !album() || document.getElementById('bd-dessin') || BD.nouveau || BD.feuille || BD.cam) return;
  const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); A.bdAnnuler(); }
  else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); A.bdRetablir(); }
  else if ((k === 'delete' || k === 'backspace') && planche() && v.casesel !== undefined) {
    const c = planche().cases && planche().cases[v.casesel]; if (!c) return;
    if (v.bullesel !== undefined && c.bulles[v.bullesel]) { e.preventDefault(); A.bdEnleverBulle(); }
    else if (v.persosel !== undefined && (c.persos || [])[v.persosel]) { e.preventDefault(); A.bdPersoEnlever(); }
  }
});
const fermerVueAvantBD = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'bd' && S.vue.fichier) {
    couperCamBD(); BD.picker = null; BD.banque = null; BD.nouveau = null; BD.feuille = null; BD.bloque = false; BD.aSupprimer = null; bdFermerDessin(); await sauverAlbumMaintenant();
    if (S.vue.planche !== undefined) { delete S.vue.planche; S.vue.casesel = undefined; render(); return; }
    S.vue = { ref: 'bd' }; S.docs.bd = await F.listerDocs('bd'); render(); return;
  }
  fermerVueAvantBD(d);
};
// Les règles des planches servent aussi à l'écran.
(() => { const st = document.createElement('style'); st.textContent = CSS_PLANCHE + '\n.zone-planche [data-cadrer]{cursor:move;touch-action:none;user-select:none}.bd-effet-choix{font-weight:900}.outils-bd .rang.wrap{flex-wrap:wrap}'; document.head.appendChild(st); })();
