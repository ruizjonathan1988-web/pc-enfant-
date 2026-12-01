'use strict';
/* Histoires à choix : l'accueil en trois portes, les histoires toutes prêtes, et « Ma première histoire » guidée.
   Jouer d'abord (comprendre le principe en lecteur), puis écrire en remplissant la même forme case par case
   (un début, deux choix, deux choix encore, quatre fins), puis seulement le mode libre (histoires.js).
   La forme et les histoires prêtes : lib/histoires-pretes.js (testé). */
/* global S, F, A, SAISIES, esc, render, toast, histoire, histBarre, vueJouerHistoire, vueEditeurHistoire, sauverHistoire,
   sauverHistoireMaintenant, histNouvelleMemoire, FINS, DEBUTS_HISTOIRE, pluriel, HIST */

const HP = () => window.HISTOIRES_PRETES;

// ---------- l'accueil : trois portes ----------
function vueAccueilHistoires() {
  const v = S.vue;
  const l = (S.docs.histoires || []).slice().sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
  const pretes = HP().PRETES.map((x) => `<button class="h-pret" data-a="hPret" data-id="${x.id}"><span class="h-pret-e">${x.emoji}</span><b>${esc(x.h.titre)}</b><span class="muet">${esc(x.resume)}</span><span class="btn petit">▶ Jouer</span></button>`).join('');
  return `<div class="section histoires">${histBarre('Mes histoires à choix')}
    <div class="panneau h-porte"><h3>📖 Jouer une histoire</h3><p class="muet" style="margin:0">Tu lis une page, puis c’est toi qui choisis la suite. Il y a plusieurs fins : essaie de toutes les trouver !</p>
      <div class="h-pretes">${pretes}</div></div>
    <div class="panneau h-porte h-porte-guide"><div class="grow"><h3>🧩 Inventer ma première histoire</h3><p class="muet" style="margin:0">Je te pose les questions une par une : le début, deux choix, ce qui arrive après… jusqu’à quatre fins. Tu n’as qu’à répondre.</p></div>
      <button class="btn" data-a="hGuideCreer">Commencer</button></div>
    <details class="panneau h-porte h-libre" ${v.libreOuvert ? 'open' : ''}><summary><b>🗺️ Mode libre</b> <span class="muet">: autant de pages et de choix que tu veux, avec un plan (pour quand tu as compris le principe)</span></summary>
      <div class="rang" style="margin-top:10px"><input class="champ" data-in="hNouveau" maxlength="60" placeholder="Le titre de ton histoire" value="${esc(v.titre || '')}"><button class="btn doux" data-a="hCreer">Commencer une histoire</button></div></details>
    ${l.length ? `<h3>Mes histoires</h3><div class="liste">${l.map((h) => { const fins = h.pages.filter((p) => p.fin).length; const g = h.guide && !h.guide.libre; return `<div class="ligne-histoire"><button class="ligne grow" data-a="hOuvrir" data-f="${esc(h.fichier)}"><span class="grow"><b>${esc(h.titre || 'Sans titre')}</b><br><span class="muet">${g ? `Histoire guidée · ${guideAvance(h)} sur ${HP().ETAPES.length} réponses` : pluriel(h.pages.length, 'page') + ' · ' + pluriel(fins, 'fin')}</span></span><span class="btn doux petit">✏️ Écrire</span></button><button class="btn doux petit" data-a="hJouerDirect" data-f="${esc(h.fichier)}">▶ Jouer</button><button class="btn doux petit" data-a="hSupprimer" data-f="${esc(h.fichier)}">${HIST.aSupprimer === h.fichier ? 'Sûr ? Elle sera effacée' : '🗑 Effacer'}</button></div>`; }).join('')}</div>` : ''}</div>`;
}
const guideAvance = (h) => HP().ETAPES.filter((e) => HP().faite(h, e)).length;

// ---------- le guide ----------
// Le petit arbre : où elle en est, ce qui est écrit (vert), ce qui reste (gris). On peut toucher une case pour y aller.
function arbreGuide(h, page) {
  const pos = { debut: [200, 34], a: [100, 104], b: [300, 104], aa: [50, 174], ab: [150, 174], ba: [250, 174], bb: [350, 174] };
  const etapeDe = (id) => HP().ETAPES.findIndex((e) => e.page === id);
  const ecrit = (id) => { const p = h.pages.find((x) => x.id === id); return p && String(p.texte || '').trim(); };
  const traits = Object.entries(HP().SUITE).map(([de, l]) => l.map((v) => `<line x1="${pos[de][0]}" y1="${pos[de][1] + 18}" x2="${pos[v][0]}" y2="${pos[v][1] - 18}" />`).join('')).join('');
  const noeuds = HP().IDS.map((id) => {
    const p = h.pages.find((x) => x.id === id); const [x, y] = pos[id];
    const fin = p && p.fin ? FINS[p.fin].e : (id === 'debut' ? '★' : '');
    const cls = id === page ? 'ici' : ecrit(id) ? 'fait' : '';
    const court = (t) => { t = String(t || '').trim(); return t.length > 11 ? t.slice(0, 10) + '…' : t; };
    const nom = id === 'debut' ? '★ Début' : p && p.fin ? fin + ' Fin' : (court(p && p.titre) || '?');
    return `<g class="h-g-noeud ${cls}" data-a="hGuideAller" data-e="${etapeDe(id)}"><title>${esc((p && p.titre) || '')}</title><rect x="${x - 44}" y="${y - 18}" width="88" height="36" rx="12"/><text x="${x}" y="${y + 5}">${esc(nom)}</text></g>`;
  }).join('');
  return `<svg class="h-arbre" viewBox="0 0 400 200" role="img" aria-label="Le plan de ton histoire">${traits}${noeuds}</svg>`;
}

function vueGuide(h) {
  const v = S.vue; const E = HP().ETAPES; const n = Math.max(0, Math.min(E.length, (h.guide && h.guide.etape) || 0));
  if (n >= E.length) return vueGuideFini(h);
  const e = E[n]; const p = h.pages.find((x) => x.id === e.page);
  let champ;
  if (e.quoi === 'texte') champ = `<textarea class="champ h-g-texte" data-in="hgTexte" rows="6" maxlength="1500" placeholder="Écris ici…">${esc(p.texte)}</textarea>
      ${e.page === 'debut' ? '<button class="btn doux petit" data-a="hGuideIdee">💡 Donne-moi une idée de début</button>' : ''}`;
  else if (e.quoi === 'choix') champ = `<div class="h-g-choix">${[0, 1].map((i) => `<label><span class="num">${i + 1}</span><input class="champ" data-in="hgChoix" data-i="${i}" maxlength="80" value="${esc(p.choix[i].texte)}" placeholder="${i ? 'Ou bien… (ex. : Appeler à l’aide)' : 'Elle peut… (ex. : Ouvrir la porte)'}"></label>`).join('')}</div>`;
  else champ = `<textarea class="champ h-g-texte" data-in="hgTexte" rows="5" maxlength="1500" placeholder="Raconte comment ça finit…">${esc(p.texte)}</textarea>
      <div class="rang h-g-fins"><span class="muet">C’est :</span>${Object.entries(FINS).map(([k, f]) => `<button class="puce ${p.fin === k ? 'on' : ''}" data-a="hGuideFin" data-f="${k}">${f.e} ${esc(f.nom)}</button>`).join('')}</div>`;
  return `<div class="section histoires">${histBarre(h.titre || 'Ma première histoire', { annuler: HIST.passe.length ? 'hAnnuler' : '', retablir: HIST.futur.length ? 'hRetablir' : '', extra: `<button class="btn doux petit" data-a="hGuideJouer">▶ Essayer</button>` })}
    <div class="h-guide">
      <div class="panneau h-g-cote"><b>Le plan de ton histoire</b>${arbreGuide(h, e.page)}<p class="muet" style="margin:0">Chaque case est une page. Touche une case pour y revenir.</p></div>
      <div class="panneau h-g-etape">
        <span class="etiquette">Question ${n + 1} sur ${E.length}</span>
        ${n === 0 ? `<label class="h-g-titre">Le titre <input class="champ" data-in="hgTitre" maxlength="60" value="${esc(h.titre)}" placeholder="Le titre de ton histoire"></label>` : ''}
        <h3>${esc(HP().question(h, e))}</h3>${e.aide ? `<p class="muet" style="margin:0">${esc(e.aide)}</p>` : ''}
        ${champ}
        <div class="rang entre"><button class="btn doux" data-a="hGuidePrec" ${n ? '' : 'disabled'}>← Avant</button><button class="btn" data-a="hGuideSuivant">${n === E.length - 1 ? 'J’ai fini !' : 'Suivant →'}</button></div>
      </div></div></div>`;
}
function vueGuideFini(h) {
  const manque = HP().ETAPES.map((e, i) => [e, i]).filter(([e]) => !HP().faite(h, e));
  return `<div class="section histoires">${histBarre(h.titre || 'Ma première histoire')}
    <div class="panneau h-g-bravo"><span class="grande-e">📖</span><h3>${manque.length ? 'Presque fini !' : 'Ton histoire est prête : quatre chemins, quatre fins.'}</h3>
      ${manque.length ? `<p>Il reste ${pluriel(manque.length, 'case')} à remplir :</p><div class="rang">${manque.map(([e, i]) => `<button class="btn doux petit" data-a="hGuideAller" data-e="${i}">Question ${i + 1}</button>`).join('')}</div>` : '<p>Fais-la jouer à quelqu’un, et regarde quelle fin il trouve.</p>'}
      ${arbreGuide(h, '')}
      <div class="rang" style="justify-content:center"><button class="btn" data-a="hGuideJouer">▶ Jouer mon histoire</button><button class="btn doux" data-a="hImprimer">🖨 Imprimer le livret</button><button class="btn doux" data-a="hGuideAller" data-e="0">✏️ Relire depuis le début</button></div>
      <p class="muet" style="margin:0">Envie d’ajouter des pages, d’autres choix, des objets à trouver ? <button class="lien" data-a="hGuideLibre">Continuer en mode libre</button></p></div></div>`;
}

// ---------- branchement sur histoires.js ----------
const vueHistoiresAvantGuide = vueHistoires; // eslint-disable-line no-use-before-define
// eslint-disable-next-line no-global-assign
vueHistoires = function () {
  const v = S.vue; const h = v.fichier ? histoire() : null;
  if (h && v.jouer) return vueJouerHistoire(h);
  if (h && h.guide && !h.guide.libre) return vueGuide(h);
  if (h) return vueEditeurHistoire(h);
  return vueAccueilHistoires();
};
const pageGuide = () => { const h = histoire(); return h && h.pages.find((x) => x.id === HP().ETAPES[(h.guide && h.guide.etape) || 0].page); };
function allerEtape(n) {
  const h = histoire(); if (!h) return;
  HP().majTitres(h); h.guide.etape = Math.max(0, Math.min(HP().ETAPES.length, n)); sauverHistoire(); render(); window.scrollTo(0, 0);
  const t = document.querySelector('.h-g-etape textarea, .h-g-etape input[data-in="hgChoix"]'); if (t) t.focus();
}
async function creerHistoireGuidee(titre, depuis) {
  const h = HP().nouvelle(titre, depuis); const fichier = 'h-' + Date.now().toString(36) + '.json';
  h.cree = h.modifie = new Date().toISOString();
  await F.ecrireDoc('histoires', fichier, h); S.docs.histoires = await F.listerDocs('histoires');
  S.vue = { ref: 'histoires', fichier }; histNouvelleMemoire(); render();
}
Object.assign(A, {
  // Une histoire toute prête : elle se joue comme les siennes (fichier « pret:… », jamais écrit sur le disque).
  hPret: (d) => { S.vue = { ref: 'histoires', fichier: 'pret:' + d.id, jouer: true, chemin: [], finsTrouvees: [], sac: [] }; render(); window.scrollTo(0, 0); },
  hPretCopier: async () => { const x = HP().trouver(String(S.vue.fichier).slice(5)); if (x) await creerHistoireGuidee('Ma version de « ' + x.h.titre + ' »', x.h); toast('C’est ta copie : change ce que tu veux, question par question.', 6000); },
  hPretAutre: () => { S.vue = { ref: 'histoires' }; render(); },
  hGuideCreer: () => creerHistoireGuidee(''),
  hGuideSuivant: () => {
    const h = histoire(); const e = HP().ETAPES[h.guide.etape];
    if (e && !HP().faite(h, e)) toast(e.quoi === 'choix' ? 'Écris les deux choix (tu pourras les changer plus tard).' : 'Écris quelques mots (tu pourras les changer plus tard).', 5000);
    else allerEtape(h.guide.etape + 1);
  },
  hGuidePrec: () => allerEtape(histoire().guide.etape - 1),
  hGuideAller: (d) => { if (S.vue.jouer) S.vue.jouer = false; allerEtape(Number(d.e)); },
  hGuideFin: (d) => { const p = pageGuide(); if (p) { p.fin = d.f; sauverHistoire(); render(); } },
  hGuideIdee: () => { const p = pageGuide(); p.texte = DEBUTS_HISTOIRE[Math.floor(Math.random() * DEBUTS_HISTOIRE.length)] + '\n'; sauverHistoire(); render(); },
  hGuideJouer: async () => { const h = histoire(); HP().majTitres(h); await sauverHistoireMaintenant(); Object.assign(S.vue, { jouer: true, lecture: null, chemin: [], sac: [], finsTrouvees: S.vue.finsTrouvees || [] }); render(); },
  hGuideLibre: () => { const h = histoire(); HP().majTitres(h); h.guide.libre = true; S.vue.page = h.debut; sauverHistoire(); render(); toast('Mode libre : touche une page sur le plan pour l’écrire, ajoute des pages et des choix.', 6000); }
});
Object.assign(SAISIES, {
  hgTitre: (v) => { histoire().titre = v; sauverHistoire(true); },
  hgTexte: (v) => { const p = pageGuide(); if (p) { p.texte = v; sauverHistoire(true); } },
  hgChoix: (v, el) => { const p = pageGuide(); if (p) { p.choix[Number(el.dataset.i)].texte = v; sauverHistoire(true); } }
});
// Les histoires prêtes ne s'écrivent pas : quitter la partie ramène à l'accueil.
const fermerVueAvantGuide = A.fermerVue;
A.fermerVue = async (d) => {
  if (S.vue && S.vue.ref === 'histoires' && String(S.vue.fichier || '').startsWith('pret:')) { S.vue = { ref: 'histoires' }; render(); return; }
  return fermerVueAvantGuide(d);
};

(() => { const st = document.createElement('style'); st.textContent = `
.h-porte{gap:var(--e-2)}
.h-porte-guide{flex-direction:row;align-items:center;gap:var(--e-4);background:var(--accent-pale)}
.h-pretes{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:var(--e-3);margin-top:var(--e-2)}
.h-pret{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;background:var(--surface);border:0;border-radius:var(--r-m);padding:var(--e-3) var(--e-4);box-shadow:var(--ombre-s);cursor:pointer;font:inherit;color:inherit}
.h-pret:hover{transform:translateY(-2px)}
.h-pret-e{font-size:40px;line-height:1}
.h-pret .btn{margin-top:auto}
.h-libre summary{cursor:pointer}
.h-guide{display:grid;grid-template-columns:minmax(240px,340px) 1fr;gap:var(--e-4);align-items:start}
@media (max-width:900px){.h-guide{grid-template-columns:1fr}}
.h-g-etape{gap:var(--e-3)}
.h-g-etape h3{font-size:22px;margin:0}
.h-g-texte{font-size:19px;line-height:1.6;min-height:150px}
.h-g-choix{display:flex;flex-direction:column;gap:var(--e-2)}
.h-g-choix label{display:flex;align-items:center;gap:var(--e-2)}.h-g-choix input{flex:1;font-size:18px}
.h-g-titre{display:flex;align-items:center;gap:var(--e-2);font-weight:700}.h-g-titre input{flex:1}
.h-g-fins .puce.on{background:var(--accent);color:#fff}
.h-arbre{width:100%;height:auto}
.h-arbre line{stroke:var(--trait,#d9cfc2);stroke-width:3}
.h-g-noeud{cursor:pointer}.h-g-noeud rect{fill:#EFE9E1;stroke:#D9CFC2;stroke-width:2}
.h-g-noeud text{font:700 14px var(--police,inherit);text-anchor:middle;fill:#6b6158}
.h-g-noeud.fait rect{fill:#DDF3E5;stroke:#2E9B57}.h-g-noeud.fait text{fill:#1f6b3d}
.h-g-noeud.ici rect{fill:var(--accent,#C8102E);stroke:var(--accent,#C8102E)}.h-g-noeud.ici text{fill:#fff}
.h-g-bravo{align-items:center;text-align:center;gap:var(--e-3)}.h-g-bravo .h-arbre{max-width:420px}
`; document.head.appendChild(st); })();
