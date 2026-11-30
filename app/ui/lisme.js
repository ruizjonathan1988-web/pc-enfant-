/* Flocon — « Lis-moi » : lire à voix haute les textes de Flocon, avec les voix françaises installées dans Windows.
   Pourquoi, et comment (recherche : Wood 2018 ; étude néerlandaise ; enquête danoise) :
   - à la demande seulement, jamais automatique ; le même bouton pour tous (pas de « mode spécial ») ; un clic suffit ;
   - le mot lu est surligné (événements « boundary » de la voix), sinon la phrase entière ;
   - vitesse « Lent » ou « Normal », gardée sur ce PC ;
   - seulement des voix installées sur l'ordinateur (voice.localService) : aucun texte ne sort du PC.
   Branchement générique, sans toucher aux outils :
   - tout élément avec l'attribut data-lisme reçoit un petit bouton haut-parleur (data-lisme="non" : jamais) ;
   - quelques textes longs connus aussi (LISME_CIBLES : bulle du compagnon, consignes, pages de lecture, leçons) ;
   - la barre commune barreOutil({ lisme: true }) affiche « Lis-moi » : lit le texte sélectionné, sinon le champ
     où l'on écrit, sinon les textes lisibles de l'outil (lisme: '<sélecteur>' pour choisir la zone) ;
   - Ctrl+L lit la sélection (ou le texte le plus proche) ; Ctrl+L ou Échap arrête.
   Le découpage en phrases et en mots est pur et testé sous Node (tests/lisme.test.js). */
(function (racine, fabrique) {
  const m = fabrique();
  if (typeof module === 'object' && module.exports) module.exports = m; else racine.LISME_TEXTE = m;
})(this, function () {
  const RE_MOT = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
  // Les émojis ne sont pas lus (« visage souriant » au milieu d'une phrase) : remplacés par des espaces de même longueur,
  // pour que les positions dans le texte restent celles de l'écran (surlignage).
  const RE_EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
  function sansEmojis(t) { return String(t || '').replace(RE_EMOJI, (c) => ' '.repeat(c.length)); }

  function mots(texte) {
    const r = []; let x; RE_MOT.lastIndex = 0;
    while ((x = RE_MOT.exec(texte))) r.push({ debut: x.index, fin: x.index + x[0].length, texte: x[0] });
    return r;
  }

  // Abréviations courantes : leur point ne finit pas la phrase.
  const ABREV = /(?:^|[\s(«])(?:M|Mme|Mlle|Dr|St|Ste|etc|cf|av|apr|J\.-C)\.$/i;
  // Phrases : jusqu'à . ! ? … (et les guillemets ou parenthèses qui suivent), ou un retour à la ligne.
  // Positions dans le texte d'origine ; les phrases sans aucun mot (ponctuation seule) sont laissées de côté.
  function phrases(texte) {
    const t = String(texte || ''); const r = []; let debut = 0;
    const pousser = (fin) => {
      let d = debut, f = fin;
      while (d < f && /\s/.test(t[d])) d++;
      while (f > d && /\s/.test(t[f - 1])) f--;
      if (f > d && /[\p{L}\p{N}]/u.test(t.slice(d, f))) r.push({ debut: d, fin: f, texte: t.slice(d, f) });
      debut = fin;
    };
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '\n') { pousser(i); continue; }
      if (!/[.!?…]/.test(c)) continue;
      let j = i; while (j + 1 < t.length && /[.!?…]/.test(t[j + 1])) j++;
      // les guillemets et parenthèses qui ferment la phrase en font partie (« Bonjour ! »)
      const avantFermant = j;
      while (j + 1 < t.length && (/[»"”’)\]]/.test(t[j + 1]) || (/[   ]/.test(t[j + 1]) && t[j + 2] === '»'))) j++;
      const apres = t[j + 1];
      // « Tu viens ? » dit-il. : une seule phrase (après le guillemet, la phrase continue en minuscule)
      if (j > avantFermant && /^\s+\p{Ll}/u.test(t.slice(j + 1, j + 4))) { i = j; continue; }
      if (apres !== undefined && !/\s/.test(apres)) { i = j; continue; } // 3.5, www.exemple, « ...? »
      if (c === '.' && j === i && ABREV.test(t.slice(Math.max(0, i - 8), i + 1))) { i = j; continue; }
      pousser(j + 1); i = j;
    }
    pousser(t.length);
    return r;
  }

  // Le mot lu à la position « index » (événement boundary : charIndex pointe le début du mot, parfois l'espace avant).
  function motA(liste, index) {
    for (const m of liste) { if (index < m.fin) return m; }
    return null;
  }

  // Seulement des voix locales (installées sur le PC) et françaises. La voix choisie d'abord, puis le français de France.
  function choisirVoix(voix, nomPrefere) {
    const fr = (voix || []).filter((v) => v && v.localService === true && /^fr(?:[-_]|$)/i.test(v.lang || ''));
    if (!fr.length) return null;
    return fr.find((v) => nomPrefere && v.name === nomPrefere) || fr.find((v) => /^fr[-_]FR$/i.test(v.lang) && v.default) || fr.find((v) => /^fr[-_]FR$/i.test(v.lang)) || fr[0];
  }

  const VITESSES = { lent: 0.75, normal: 1 };
  return { mots, phrases, motA, choisirVoix, sansEmojis, VITESSES };
});

// ======================================================================
// L'interface (seulement dans Flocon, pas sous Node)
// ======================================================================
/* global LISME_TEXTE, toast */
if (typeof document !== 'undefined') (function () {
  const T = LISME_TEXTE;
  // Les textes longs qui reçoivent un bouton sans rien changer aux outils. On peut en ajouter, ou mettre data-lisme.
  const CIBLES = ['[data-lisme]:not([data-lisme="non"])', '.bulle-compa .txt', '.consigne-ecole', '.bulle-defi', '.texte-defi', '.page-jeu', '.quiz .panneau', '.retenir', '.astuce', '.chapo', '.annonce-niveau .an-corps', '.visite-bulle > .rang:first-child'];
  const LONGUEUR_MIN = 25; // en dessous, pas de bouton automatique (data-lisme : toujours)
  // Ce qu'on ne lit pas dans un texte : les boutons d'action (« Suivant », « Plus tard » ; les choix d'un quiz, eux, sont lus), le nom du compagnon dans sa bulle, les champs, les dessins.
  const IGNORER = '.btn,.lien,.lisme-btn,.lisme-lecteur,[data-lisme-ignorer],[data-lisme="non"],script,style,svg,canvas,input,textarea,select,.chut,.retour,.bulle-compa .txt > b';
  const ICONE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M3.5 9.2h3.8L12.4 5v14l-5.1-4.2H3.5z" fill="currentColor"/><path d="M15.6 8.6a4.8 4.8 0 0 1 0 6.8M18.2 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const MSG_SANS_VOIX = 'Je ne trouve pas de voix française sur cet ordinateur. Pour l’adulte : Paramètres de Windows › Heure et langue › Voix › Ajouter des voix, puis choisir Français (France).';

  const L = window.LISME = {
    // La voix du système ; remplaçable pour les essais (banc d'interface sans voix).
    synth: () => window.speechSynthesis,
    Enonce: (t) => new SpeechSynthesisUtterance(t),
    vitesse: (() => { try { return localStorage.getItem('flocon-lisme-vitesse') === 'lent' ? 'lent' : 'normal'; } catch (e) { return 'normal'; } })(),
    lecture: null, // { phrases, i, mots, segments, bouton, jeton, voix, motsVus }
    icone: ICONE,
    CIBLES
  };

  // ---------- les voix ----------
  async function voixFrancaise() {
    const s = L.synth(); if (!s || typeof s.getVoices !== 'function') return null;
    let v = s.getVoices();
    if (!v.length) {
      await new Promise((ok) => { const t = setTimeout(ok, 1500); try { s.addEventListener('voiceschanged', () => { clearTimeout(t); ok(); }, { once: true }); } catch (e) { /* rien */ } });
      v = s.getVoices();
    }
    return T.choisirVoix(v);
  }

  // ---------- le texte à lire et sa place à l'écran ----------
  const estBloc = (el) => { const d = getComputedStyle(el).display; return d !== 'inline' && d !== 'contents'; };
  const blocDe = (el, racine) => { let e = el; while (e && e !== racine && !estBloc(e)) e = e.parentElement; return e || racine; };
  // Un Range (un élément entier ou la sélection) → { texte, segments: [{ node, debut, depart, longueur }] }.
  // Les espaces sont gardés un pour un (positions identiques) ; entre deux blocs, un point pour marquer une pause.
  function sourceRange(range) {
    let racine = range.commonAncestorContainer; if (racine.nodeType === 3) racine = racine.parentElement;
    const segments = []; let texte = ''; let blocPrec = null;
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!range.intersectsNode(n)) continue;
      const p = n.parentElement; if (!p || p.closest(IGNORER)) continue;
      if (p.checkVisibility && !p.checkVisibility()) continue;
      let depart = 0, fin = n.data.length;
      if (n === range.startContainer) depart = range.startOffset;
      if (n === range.endContainer) fin = range.endOffset;
      const morceau = n.data.slice(depart, fin).replace(/\s/g, ' ');
      if (!morceau.trim()) continue;
      const bloc = blocDe(p, racine);
      if (texte && bloc !== blocPrec) texte += /[.!?…:;]\s*$/.test(texte) ? ' ' : '. ';
      segments.push({ node: n, debut: texte.length, depart, longueur: morceau.length });
      texte += morceau; blocPrec = bloc;
    }
    return { texte, segments };
  }
  function sourceElement(el) { const r = document.createRange(); r.selectNodeContents(el); return sourceRange(r); }
  // La sélection, seulement si elle contient des mots (et, si « dans » est donné, si elle touche cet élément).
  function sourceSelection(dans) {
    const a = document.activeElement;
    if (a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|)$/.test(a.type))) && a.selectionEnd > a.selectionStart && (!dans || dans.contains(a))) {
      return { texte: a.value.slice(a.selectionStart, a.selectionEnd), segments: null };
    }
    const s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null;
    const r = s.getRangeAt(0); if (dans && !r.intersectsNode(dans)) return null;
    if (!/[\p{L}\p{N}]/u.test(s.toString())) return null;
    const src = sourceRange(r); return src.texte.trim() ? src : null;
  }
  // Le champ où l'enfant écrit (son histoire, son texte) : on le lui relit, sans surlignage dans le champ.
  function sourceChamp(dans) {
    const a = document.activeElement;
    if (a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|)$/.test(a.type))) && a.value.trim() && (!dans || dans.contains(a))) return { texte: a.value, segments: null };
    return null;
  }

  // ---------- le surlignage (CSS Custom Highlight : on ne touche pas au texte de la page) ----------
  const peutSurligner = () => typeof Highlight === 'function' && window.CSS && CSS.highlights;
  function position(segments, index, finale) {
    for (const s of segments) {
      if (finale ? index <= s.debut + s.longueur && index > s.debut : index < s.debut + s.longueur) {
        const k = Math.max(0, Math.min(s.longueur, index - s.debut));
        return { node: s.node, offset: s.depart + k };
      }
    }
    return null;
  }
  function rangeDe(segments, debut, fin) {
    if (!segments || !segments.length || !segments[0].node.isConnected) return null;
    const a = position(segments, debut, false), b = position(segments, fin, true);
    if (!a || !b || !a.node.isConnected || !b.node.isConnected) return null;
    try { const r = document.createRange(); r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); return r; } catch (e) { return null; }
  }
  function surligner(nom, r) {
    if (!peutSurligner()) return;
    if (r) CSS.highlights.set(nom, new Highlight(r)); else CSS.highlights.delete(nom);
  }
  function effacerSurlignage() { surligner('lisme-phrase', null); surligner('lisme-mot', null); }

  // ---------- le petit lecteur (en bas de l'écran pendant la lecture) ----------
  function lecteur() {
    let d = document.getElementById('lisme-lecteur');
    if (!d) {
      d = document.createElement('div'); d.id = 'lisme-lecteur'; d.className = 'lisme-lecteur verre'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Lis-moi');
      d.innerHTML = `<span class="lisme-lecteur-ic">${ICONE}</span><span class="lisme-texte" aria-live="off"></span>
        <span class="lisme-vitesses" role="group" aria-label="Vitesse"><button class="puce" data-lisme-vitesse="lent">Lent</button><button class="puce" data-lisme-vitesse="normal">Normal</button></span>
        <button class="btn petit lisme-stop" data-lisme-stop aria-label="Arrêter la lecture">■ Arrêter</button>`;
      document.body.appendChild(d);
    }
    d.querySelectorAll('[data-lisme-vitesse]').forEach((b) => { const on = b.dataset.lismeVitesse === L.vitesse; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    return d;
  }
  function cacherLecteur() { const d = document.getElementById('lisme-lecteur'); if (d) d.remove(); }

  // ---------- lire ----------
  function arreter() {
    const l = L.lecture; L.lecture = null;
    try { const s = L.synth(); if (s) s.cancel(); } catch (e) { /* rien */ }
    effacerSurlignage(); cacherLecteur();
    document.querySelectorAll('.lisme-btn.lit').forEach((b) => { b.classList.remove('lit'); b.setAttribute('aria-pressed', 'false'); });
    return !!l;
  }
  // Flocon redessine souvent l'écran (la bulle du compagnon, une fenêtre) : le texte lu est alors remplacé par une copie
  // identique. On la retrouve (même texte) pour continuer à surligner, et on rallume son bouton.
  function segmentsVivants(l) {
    if (!l.segments) return null;
    if (l.segments[0].node.isConnected) return l.segments;
    for (const el of document.querySelectorAll('.lisme-cible')) {
      const src = sourceElement(el); const k = src.texte.indexOf(l.texte);
      if (k < 0 || !src.segments.length) continue;
      l.segments = src.segments.map((s) => Object.assign({}, s, { debut: s.debut - k }));
      const b = el.querySelector(':scope > .lisme-btn');
      if (b && l.bouton && !l.bouton.isConnected) { l.bouton = b; b.classList.add('lit'); b.setAttribute('aria-pressed', 'true'); }
      return l.segments;
    }
    return null;
  }
  function direPhrase(l) {
    if (L.lecture !== l) return;
    if (l.i >= l.phrases.length) { arreter(); return; }
    const p = l.phrases[l.i]; const jeton = ++l.jeton;
    let segs = segmentsVivants(l);
    if (!segs) { // un champ : la phrase s'affiche dans le lecteur, et c'est là qu'on surligne
      const zone = lecteur().querySelector('.lisme-texte'); zone.textContent = p.texte;
      segs = [{ node: zone.firstChild, debut: p.debut, depart: 0, longueur: p.texte.length }];
    }
    l.segsPhrase = segs;
    const rPhrase = rangeDe(segs, p.debut, p.fin);
    surligner('lisme-phrase', rPhrase); surligner('lisme-mot', null);
    if (rPhrase && l.segments) { const el = rPhrase.startContainer.parentElement; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }
    const u = L.Enonce(p.texte); u.voice = l.voix; u.lang = l.voix.lang; u.rate = T.VITESSES[L.vitesse] || 1;
    const motsPhrase = l.mots.filter((m) => m.debut >= p.debut && m.fin <= p.fin);
    u.onboundary = (e) => {
      if (L.lecture !== l || l.jeton !== jeton || (e.name && e.name !== 'word')) return;
      const m = T.motA(motsPhrase, p.debut + (e.charIndex || 0)); if (!m) return;
      if (l.segments) l.segsPhrase = segmentsVivants(l) || l.segsPhrase;
      if (l.segments) surligner('lisme-phrase', rangeDe(l.segsPhrase, p.debut, p.fin));
      surligner('lisme-mot', rangeDe(l.segsPhrase, m.debut, m.fin));
    };
    const suite = () => { if (L.lecture !== l || l.jeton !== jeton) return; l.i++; direPhrase(l); };
    u.onend = suite;
    u.onerror = (e) => { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; suite(); };
    L.synth().speak(u);
  }
  async function lire(src, bouton) {
    arreter();
    if (!src || !src.texte || !/[\p{L}\p{N}]/u.test(src.texte)) { if (typeof toast === 'function') toast('Il n’y a pas de texte à lire ici. Tu peux sélectionner des mots avec la souris, puis cliquer sur Lis-moi.'); return false; }
    const voix = await voixFrancaise();
    if (!voix) { if (typeof toast === 'function') toast(MSG_SANS_VOIX, 12000); return false; }
    const propre = T.sansEmojis(src.texte);
    const l = { phrases: T.phrases(propre), i: 0, mots: T.mots(propre), segments: src.segments, texte: src.texte, bouton, jeton: 0, voix };
    if (!l.phrases.length) return false;
    L.lecture = l; lecteur();
    if (bouton) { bouton.classList.add('lit'); bouton.setAttribute('aria-pressed', 'true'); }
    try { L.synth().cancel(); } catch (e) { /* rien */ }
    direPhrase(l);
    return true;
  }
  function changerVitesse(v) {
    if (!T.VITESSES[v]) return; L.vitesse = v;
    try { localStorage.setItem('flocon-lisme-vitesse', v); } catch (e) { /* rien */ }
    lecteur();
    const l = L.lecture; if (!l) return;
    l.jeton++; try { L.synth().cancel(); } catch (e) { /* rien */ }
    setTimeout(() => direPhrase(l), 60); // on reprend la phrase en cours à la nouvelle vitesse
  }

  // ---------- les boutons ----------
  const boutonHtml = (cls) => `<button type="button" class="lisme-btn ${cls || ''}" aria-label="Lis-moi" title="Lis-moi (Ctrl+L)" aria-pressed="false">${ICONE}</button>`;
  L.boutonHtml = boutonHtml;
  function brancher() {
    const els = document.querySelectorAll(CIBLES.join(','));
    for (const el of els) {
      if (el.classList.contains('lisme-cible')) { if (!el.querySelector(':scope > .lisme-btn')) el.insertAdjacentHTML('afterbegin', boutonHtml()); continue; }
      if (el.closest('button,.lisme-lecteur,[data-lisme="non"]')) continue;
      if (el.parentElement && el.parentElement.closest('.lisme-cible')) continue; // déjà dans un texte qui a son bouton
      const explicite = el.hasAttribute('data-lisme');
      if (!explicite && el.textContent.replace(/\s+/g, ' ').trim().length < LONGUEUR_MIN) continue;
      el.classList.add('lisme-cible');
      // Texte simple : le bouton flotte à droite. Colonne (flex ou grille) : il se pose dans le coin en haut à droite.
      const st = getComputedStyle(el);
      if ((/flex/.test(st.display) && /column/.test(st.flexDirection)) || /grid/.test(st.display)) el.classList.add('lisme-coin', st.position === 'static' ? 'lisme-rel' : 'lisme-pos');
      el.insertAdjacentHTML('afterbegin', boutonHtml());
    }
  }
  L.brancher = brancher;
  let prevu = false;
  const planifier = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; brancher(); }); };
  new MutationObserver(planifier).observe(document.body, { childList: true, subtree: true });
  planifier();

  // Ce que lit le bouton de la barre commune : la sélection, le champ en cours, sinon les textes lisibles de l'outil.
  function sourceBarre(b) {
    const zone = b.closest('.fen-corps,.fen,.vue,.section,#racine') || document.body;
    const sel = sourceSelection(); if (sel) return sel;
    const champ = sourceChamp(zone); if (champ) return champ;
    let cibles = b.dataset.lismeZone ? [...zone.querySelectorAll(b.dataset.lismeZone)] : [...zone.querySelectorAll('.lisme-cible')].filter((e) => !e.closest('.barre-outil'));
    // Repli : les textes visibles de l'outil (titres, paragraphes, listes, consignes), hors boutons et barre.
    if (!cibles.length) cibles = [...zone.querySelectorAll('h3, h4, p, li, .muet, .consigne')].filter((e) => !e.closest('.barre-outil, button, .btn, label') && (e.textContent || '').trim().length > 2);
    const visibles = cibles.filter((e) => !e.checkVisibility || e.checkVisibility());
    if (!visibles.length) return null;
    const r = document.createRange(); r.setStartBefore(visibles[0]); r.setEndAfter(visibles[visibles.length - 1]);
    if (visibles.length === 1) r.selectNodeContents(visibles[0]);
    return sourceRange(r);
  }
  // Ctrl+L sans sélection : la bulle du compagnon si elle est là, sinon le premier texte lisible visible.
  function sourceRaccourci() {
    const sel = sourceSelection(); if (sel) return { src: sel };
    const champ = sourceChamp(); if (champ) return { src: champ };
    const vis = [...document.querySelectorAll('.lisme-cible')].filter((e) => (!e.checkVisibility || e.checkVisibility()) && e.getBoundingClientRect().width);
    const el = vis.find((e) => e.closest('.bulle-compa')) || vis.find((e) => e.closest('.fen.active,.fen.devant')) || vis[0];
    return el ? { src: sourceElement(el), bouton: el.querySelector(':scope > .lisme-btn') } : { src: null };
  }

  // On garde la sélection et le champ actif quand on appuie sur un bouton du lecteur ou « Lis-moi ».
  document.addEventListener('mousedown', (e) => { if (e.target.closest('.lisme-btn,.lisme-lecteur button')) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-lisme-vitesse]'); if (v) { e.preventDefault(); changerVitesse(v.dataset.lismeVitesse); return; }
    if (e.target.closest('[data-lisme-stop]')) { e.preventDefault(); arreter(); return; }
    const b = e.target.closest('.lisme-btn'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (L.lecture && (L.lecture.bouton === b || b.classList.contains('lit'))) { arreter(); return; }
    if (b.classList.contains('lisme-barre')) { lire(sourceBarre(b), b); return; }
    const cible = b.parentElement;
    lire(sourceSelection(cible) || sourceElement(cible), b);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && L.lecture) { arreter(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.code === 'KeyL' || String(e.key).toLowerCase() === 'l')) {
      e.preventDefault();
      if (arreter()) return;
      const { src, bouton } = sourceRaccourci(); lire(src, bouton);
    }
  }, true);

  L.lire = lire; L.arreter = arreter; L.changerVitesse = changerVitesse;
  L.sourceElement = sourceElement; L.sourceSelection = sourceSelection; L.voixFrancaise = voixFrancaise;
})();
