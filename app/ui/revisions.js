'use strict';
// ======================================================================
// JE RÉVISE : la répétition espacée (boîtes de Leitner), sans Internet et sans lien avec les jetons.
// Chaque carte revient juste avant qu'on l'oublie : réussie, elle passe dans la boîte suivante et revient
// plus tard (1, 3, 7, 15 puis 30 jours) ; ratée, elle revient dès demain, dans la première boîte.
// Une révision courte par jour (20 cartes ou 10 minutes au plus), puis « C'est fini pour aujourd'hui ».
// Pas de points ni de classement. Les paquets préparés par un adulte (mots de dictée…) se créent dans
// l'espace parent et sont rangés dans « Mes carnets » (revisions-paquets.json).
// ======================================================================

const REV_INTERVALLES = [1, 3, 7, 15, 30]; // jours, selon la boîte (1 à 5)
const REV_MAX_CARTES = 20, REV_MAX_NOUVELLES = 8, REV_MAX_MINUTES = 10;
const REV_FICHIER = 'revisions-paquets.json';
const REV = { parent: null, charge: false, chargement: null, saisie: '', session: null, voix: null };

// ---------- Les paquets de départ (programme de CE2-CM1) ----------
function revTables() {
  const l = [];
  for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) l.push({ id: `${a}x${b}`, q: `${a} × ${b} = ?`, r: String(a * b) });
  return l;
}
const REV_HOMOPHONES = {
  'a/à': { aide: '« a » : on peut dire « avait ». « à » : on ne peut pas.', l: [
    ['Léa ___ un vélo rouge.', 'a'], ['Je vais ___ la piscine.', 'à'], ['Il ___ faim.', 'a'], ['Nous partons ___ Paris.', 'à'],
    ['Mon frère ___ neuf ans.', 'a'], ['C’est une tarte ___ la fraise.', 'à'], ['Elle ___ perdu son gant.', 'a'], ['Il joue ___ cache-cache.', 'à'],
    ['Tom ___ fini ses devoirs.', 'a'], ['Je rentre ___ la maison.', 'à']] },
  'et/est': { aide: '« est » : on peut dire « était ». « et » : on peut dire « et puis ».', l: [
    ['Le ciel ___ bleu.', 'est'], ['J’aime les pommes ___ les poires.', 'et'], ['Elle ___ partie à l’école.', 'est'], ['Paul ___ Zoé jouent au ballon.', 'et'],
    ['Ce gâteau ___ délicieux.', 'est'], ['Il prend son sac ___ son manteau.', 'et'], ['La porte ___ fermée.', 'est'], ['Il pleut ___ il fait froid.', 'et'],
    ['Où ___ ma trousse ?', 'est'], ['J’ai un chien ___ un chat.', 'et']] },
  'son/sont': { aide: '« sont » : on peut dire « étaient ». « son » : on peut dire « mon ».', l: [
    ['Les enfants ___ dans la cour.', 'sont'], ['Il a perdu ___ cahier.', 'son'], ['Mes amis ___ gentils.', 'sont'], ['Elle range ___ cartable.', 'son'],
    ['Les fleurs ___ fanées.', 'sont'], ['Léo promène ___ chien.', 'son'], ['Où ___ mes chaussures ?', 'sont'], ['Elle mange ___ goûter.', 'son']] },
  'on/ont': { aide: '« ont » : on peut dire « avaient ». « on » : on peut dire « il ».', l: [
    ['___ va au parc cet après-midi.', 'on'], ['Ils ___ gagné le match.', 'ont'], ['Les oiseaux ___ construit un nid.', 'ont'], ['Le soir, ___ lit une histoire.', 'on'],
    ['Mes parents ___ une voiture bleue.', 'ont'], ['Ce soir, ___ mange des crêpes.', 'on'], ['Elles ___ froid.', 'ont'], ['Dans la forêt, ___ entend les oiseaux.', 'on']] }
};
function revHomophones() {
  const l = [];
  Object.entries(REV_HOMOPHONES).forEach(([paire, x]) => x.l.forEach(([phrase, rep], i) => l.push({ id: paire.replace('/', '-') + '-' + i, q: phrase, r: rep, choix: paire.split('/'), aide: x.aide })));
  return l;
}
// Le présent : « nous avons ». On accepte aussi la réponse avec le pronom (« nous avons », « j’ai »).
const REV_PRONOMS = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];
const REV_VERBES1 = { être: 'suis es est sommes êtes sont', avoir: 'ai as a avons avez ont', aller: 'vais vas va allons allez vont', faire: 'fais fais fait faisons faites font' };
const REV_VERBES2 = {
  dire: 'dis dis dit disons dites disent', venir: 'viens viens vient venons venez viennent', pouvoir: 'peux peux peut pouvons pouvez peuvent',
  voir: 'vois vois voit voyons voyez voient', prendre: 'prends prends prend prenons prenez prennent', chanter: 'chante chantes chante chantons chantez chantent',
  finir: 'finis finis finit finissons finissez finissent'
};
function revVerbes(table) {
  const l = [];
  Object.entries(table).forEach(([v, formes]) => formes.split(' ').forEach((f, i) => {
    const p = REV_PRONOMS[i]; const elision = p === 'je' && /^[aeiouéèêh]/i.test(f);
    const avec = elision ? 'j’' + f : p + ' ' + f;
    const alt = [avec];
    if (p === 'il') alt.push('elle ' + f, 'on ' + f);
    if (p === 'ils') alt.push('elles ' + f);
    l.push({ id: v + '-' + i, q: `${v.charAt(0).toUpperCase() + v.slice(1)}, au présent : ${elision ? 'j’' : p + ' '}…`, r: f, alt, montrer: avec });
  }));
  return l;
}
const REV_CAPITALES = [
  ['la France', 'Paris'], ['l’Allemagne', 'Berlin'], ['l’Espagne', 'Madrid'], ['l’Italie', 'Rome'], ['le Portugal', 'Lisbonne'], ['la Belgique', 'Bruxelles'],
  ['la Suisse', 'Berne'], ['le Royaume-Uni', 'Londres'], ['l’Irlande', 'Dublin'], ['les Pays-Bas', 'Amsterdam'], ['le Luxembourg', 'Luxembourg'], ['l’Autriche', 'Vienne'],
  ['la Grèce', 'Athènes'], ['la Pologne', 'Varsovie'], ['la Suède', 'Stockholm'], ['la Norvège', 'Oslo'], ['le Danemark', 'Copenhague'], ['la Finlande', 'Helsinki'],
  ['la Hongrie', 'Budapest'], ['la République tchèque', 'Prague'], ['la Croatie', 'Zagreb'], ['la Roumanie', 'Bucarest']
];
const REV_DATES = [
  ['La bataille d’Alésia : Vercingétorix se rend à Jules César.', '52 av. J.-C.', ['52 av. J.-C.', '496', '800']],
  ['Charlemagne est couronné empereur.', '800', ['800', '1515', '52 av. J.-C.']],
  ['Christophe Colomb arrive en Amérique.', '1492', ['1492', '1789', '1515']],
  ['François Ier gagne la bataille de Marignan.', '1515', ['1515', '1492', '1804']],
  ['La prise de la Bastille, au début de la Révolution française.', '1789', ['1789', '1848', '1804']],
  ['Napoléon Ier est sacré empereur.', '1804', ['1804', '1789', '1914']],
  ['L’esclavage est aboli en France.', '1848', ['1848', '1882', '1789']],
  ['L’école devient obligatoire, gratuite et laïque (lois de Jules Ferry).', '1882', ['1882', '1848', '1945']],
  ['Le début de la Première Guerre mondiale.', '1914', ['1914', '1939', '1882']],
  ['La fin de la Seconde Guerre mondiale.', '1945', ['1945', '1918', '1969']],
  ['Les premiers pas d’un homme sur la Lune.', '1969', ['1969', '1945', '1989']]
];
const REV_PAQUETS = [
  { id: 'tables', titre: 'Tables de multiplication', matiere: 'Maths', cartes: revTables() },
  { id: 'homophones', titre: 'Homophones : a/à, et/est, son/sont, on/ont', matiere: 'Français', cartes: revHomophones() },
  { id: 'present1', titre: 'Le présent : être, avoir, aller, faire', matiere: 'Français', cartes: revVerbes(REV_VERBES1) },
  { id: 'present2', titre: 'Le présent : d’autres verbes courants', matiere: 'Français', cartes: revVerbes(REV_VERBES2) },
  { id: 'capitales', titre: 'Capitales d’Europe', matiere: 'Géographie', cartes: REV_CAPITALES.map(([p, c], i) => ({ id: 'c' + i, q: `Quelle est la capitale de ${p} ?`, r: c, alt: c === 'Luxembourg' ? ['Luxembourg', 'Luxembourg-Ville'] : null })) },
  { id: 'dates', titre: 'Grandes dates de l’histoire', matiere: 'Histoire', cartes: REV_DATES.map(([q, r, choix], i) => ({ id: 'd' + i, q, r, choix })) }
];

// ---------- Outils ----------
const revAujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function revPlusJours(n) { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function revHash(t) { let h = 0; for (const c of String(t)) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); }
// Majuscules, espaces et apostrophes tolérés ; les accents, non (c'est de l'orthographe).
const revNormal = (t) => String(t || '').toLowerCase().replace(/[’`]/g, '\'').replace(/\s+/g, ' ').replace(/\s*([?!.,;:])\s*$/, '').trim();
const revSansAccents = (t) => revNormal(t).normalize('NFD').replace(/[̀-ͯ]/g, '');
function revProfil() {
  const p = S.profil.revisions = S.profil.revisions || {};
  p.cartes = p.cartes || {}; p.actifs = p.actifs || {}; p.erreurs = p.erreurs || []; p.jour = p.jour || {};
  return p;
}

// Tous les paquets : ceux de Flocon, ceux de l'adulte, et « Mes erreurs » (les questions ratées des fiches).
function revTousLesPaquets() {
  const p = revProfil();
  const parent = ((REV.parent && REV.parent.paquets) || []).map((x) => ({ id: 'p-' + x.id, titre: x.titre, matiere: x.dictee ? 'Dictée' : 'De la maison', parAdulte: true, dictee: !!x.dictee,
    cartes: x.cartes.map((c) => ({ id: revHash(c.q + '|' + c.r), q: c.q, r: c.r, dicte: !!x.dictee })) }));
  const erreurs = p.erreurs.length ? [{ id: 'erreurs', titre: 'Mes erreurs des fiches', matiere: 'Fiches', cartes: p.erreurs.map((e) => ({ id: e.id, q: e.q, r: e.r, choix: e.choix })) }] : [];
  return parent.concat(erreurs, REV_PAQUETS);
}
// Actifs par défaut : ceux de l'adulte et « Mes erreurs ». Elle ajoute les autres elle-même.
function revActif(pq) { const a = revProfil().actifs[pq.id]; return a === undefined ? !!(pq.parAdulte || pq.id === 'erreurs') : a; }
const revCle = (pq, c) => pq.id + ':' + c.id;
function revBoites(pq) {
  const cs = revProfil().cartes; const n = { revoir: 0, vient: 0, sait: 0, nouvelles: 0 };
  pq.cartes.forEach((c) => { const e = cs[revCle(pq, c)]; if (!e) n.nouvelles++; else if (e.b <= 1) n.revoir++; else if (e.b <= 3) n.vient++; else n.sait++; });
  return n;
}
function revDues(pq) { const cs = revProfil().cartes; const auj = revAujourdhui(); return pq.cartes.filter((c) => { const e = cs[revCle(pq, c)]; return e && e.due <= auj; }); }

// La révision du jour : d'abord les cartes dues, puis quelques nouvelles, chacun son tour par paquet.
function revPreparer() {
  const p = revProfil(); const auj = revAujourdhui();
  if (p.jour.date !== auj) p.jour = { date: auj, vues: 0, nouvelles: 0 };
  const actifs = revTousLesPaquets().filter(revActif);
  const dues = []; actifs.forEach((pq) => revDues(pq).forEach((c) => dues.push({ pq, c })));
  dues.sort(() => Math.random() - 0.5);
  const reste = Math.max(0, REV_MAX_CARTES - p.jour.vues);
  const file = dues.slice(0, reste);
  let nouvellesPossibles = Math.min(REV_MAX_NOUVELLES - p.jour.nouvelles, reste - file.length);
  const parPaquet = actifs.map((pq) => pq.cartes.filter((c) => !p.cartes[revCle(pq, c)]).map((c) => ({ pq, c, nouvelle: true })));
  for (let k = 0; nouvellesPossibles > 0 && parPaquet.some((l) => k < l.length); k++) {
    for (const l of parPaquet) { if (nouvellesPossibles > 0 && l[k]) { file.push(l[k]); nouvellesPossibles--; } }
  }
  return file;
}
function revCompteDuJour() { const p = revProfil(); if (p.jour.date === revAujourdhui() && p.jour.fini) return 0; return revPreparer().length; }
function revProchaine() {
  const cs = revProfil().cartes; const auj = revAujourdhui(); let min = null;
  revTousLesPaquets().filter(revActif).forEach((pq) => pq.cartes.forEach((c) => { const e = cs[revCle(pq, c)]; if (e && e.due > auj && (!min || e.due < min)) min = e.due; }));
  return min;
}
function revQuand(date) {
  if (!date) return '';
  const j = Math.round((new Date(date + 'T12:00') - new Date(revAujourdhui() + 'T12:00')) / 86400000);
  return j <= 1 ? 'demain' : `dans ${j} jours`;
}

async function revCharger() {
  if (REV.charge) return;
  if (!REV.chargement) REV.chargement = F.lireDoc('carnets', REV_FICHIER).then((d) => { REV.parent = d && Array.isArray(d.paquets) ? d : { paquets: [] }; REV.charge = true; }).catch(() => { REV.parent = { paquets: [] }; REV.charge = true; });
  await REV.chargement;
}
async function revSauverParent() { await F.ecrireDoc('carnets', REV_FICHIER, REV.parent); }

// ---------- La voix (dictée) ----------
function revDire(mot) {
  if (!('speechSynthesis' in window)) return false;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(mot); u.lang = 'fr-FR'; u.rate = 0.8;
    const v = speechSynthesis.getVoices().find((x) => /^fr/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.speak(u); return true;
  } catch (e) { return false; }
}

// ---------- Les écrans ----------
function revBadges(n) {
  return `<span class="rev-boite b1" title="À revoir">À revoir <b>${n.revoir}</b></span><span class="rev-boite b2" title="Ça vient">Ça vient <b>${n.vient}</b></span><span class="rev-boite b3" title="Je sais">Je sais <b>${n.sait}</b></span>${n.nouvelles ? `<span class="rev-boite b0">Pas encore vues <b>${n.nouvelles}</b></span>` : ''}`;
}
function vueRevisions() {
  if (!REV.charge) { revCharger().then(() => { if (S.vue && S.vue.ref === 'revisions') render(); }); return `<div class="section">${entete('Je révise')}<div class="panneau"><span class="muet">Je prépare tes cartes…</span></div></div>`; }
  if (REV.session) return revVueCarte();
  const p = revProfil(); const tous = revTousLesPaquets(); const auj = revAujourdhui();
  const finiAuj = p.jour.date === auj && p.jour.fini;
  const n = finiAuj ? 0 : revPreparer().length; const actifs = tous.filter(revActif);
  const total = { revoir: 0, vient: 0, sait: 0, nouvelles: 0 }; actifs.forEach((pq) => { const b = revBoites(pq); Object.keys(total).forEach((k) => { total[k] += b[k]; }); });
  const prochaine = revProchaine();
  let haut;
  if (!actifs.length) haut = `<h3>Choisis ce que tu veux réviser</h3><p class="muet" style="margin:0">Coche « Dans ma révision » sur un ou plusieurs paquets, plus bas. Ensuite, quelques minutes par jour suffisent.</p>`;
  else if (finiAuj || !n) haut = `<h3>C’est fini pour aujourd’hui ✓</h3><p class="muet" style="margin:0">${prochaine ? `Tes prochaines cartes reviennent ${revQuand(prochaine)}.` : 'Reviens demain : de nouvelles cartes t’attendent.'} Le reste de la révision, c’est ton cerveau qui le fait en dormant !</p>`;
  else haut = `<h3>Aujourd’hui : ${n} carte${n > 1 ? 's' : ''}</h3><p class="muet" style="margin:0 0 10px">Quelques minutes, pas plus. Chaque carte revient juste avant que tu l’oublies : c’est comme ça qu’on retient pour longtemps.</p><button class="btn" data-a="revCommencer">Commencer ma révision</button>`;
  const lignes = tous.map((pq) => { const b = revBoites(pq); const on = revActif(pq);
    return `<div class="ligne rev-paquet ${on ? 'actif' : ''}"><span class="grow"><b>${esc(pq.titre)}</b>${pq.parAdulte ? ' <span class="etiquette">préparé par un adulte</span>' : ''}<br><span class="muet">${esc(pq.matiere)} · ${pq.cartes.length} carte${pq.cartes.length > 1 ? 's' : ''}</span><span class="rev-boites">${revBadges(b)}</span></span>
      <button class="puce ${on ? 'on' : ''}" data-a="revBasculer" data-id="${esc(pq.id)}" aria-pressed="${on}">${on ? '✓ Dans ma révision' : 'Ajouter à ma révision'}</button></div>`; }).join('');
  return `<div class="section revisions">${entete('Je révise', '<span class="etiquette">sans Internet</span>')}
    <div class="panneau rev-haut">${haut}${actifs.length ? `<div class="rev-boites grandes">${revBadges(total)}</div>` : ''}</div>
    <div class="panneau"><h3>Mes paquets</h3><div class="liste">${lignes}</div></div>
    <p class="muet" style="margin:0">Une carte réussie revient plus tard (1, 3, 7, 15 puis 30 jours) ; une carte ratée revient dès demain. Ce n’est pas une note : juste ce qui t’aide à retenir.</p></div>`;
}
function revVueCarte() {
  const s = REV.session; const it = s.file[s.i];
  if (!it) return revVueFin();
  const c = it.c; const r = s.reponse;
  const question = c.dicte ? '<span class="rev-dicte">🔊 Écoute bien, puis écris le mot.</span>' : esc(c.q);
  let corps;
  if (c.choix) {
    corps = `<div class="choix-quiz">${c.choix.map((x) => { const etat = !r ? '' : x === c.r ? 'juste' : x === r.donne ? 'faux' : 'eteint'; return `<button class="choix ${etat}" data-a="revChoix" data-v="${esc(x)}" ${r ? 'disabled' : ''}>${esc(x)}</button>`; }).join('')}</div>`;
  } else {
    corps = `<div class="rang"><input class="champ rev-champ" id="rev-reponse" data-in="revSaisie" autocomplete="off" spellcheck="false" value="${esc(r ? r.donne : REV.saisie)}" ${r ? 'disabled' : ''} placeholder="Ta réponse">
      ${r ? '' : '<button class="btn" data-a="revValider">Valider</button>'}${c.dicte ? '<button class="btn doux" data-a="revEcouter">🔊 Réécouter</button>' : ''}</div>
      ${r ? '' : '<p class="muet petit-texte" style="margin:0">Les majuscules et les espaces en trop ne comptent pas. Les accents, si !</p>'}`;
  }
  let correction = '';
  if (r) {
    const bonne = c.montrer || c.r;
    const msg = r.juste ? `<b>${esc(auHasard(MOTS_BRAVO))}</b><span>${c.dicte ? `« ${esc(c.r)} » : bien écrit.` : 'Cette carte reviendra ' + esc(revQuand(r.due)) + '.'}</span>`
      : r.accents ? `<b>Presque !</b><span>C’est le bon mot, mais attention aux accents : en orthographe, un accent compte. Il fallait écrire « ${esc(bonne)} ». Cette carte revient demain.</span>`
        : `<b>Pas tout à fait.</b><span>La bonne réponse : « ${esc(bonne)} ».${c.aide ? ' ' + esc(c.aide) : ''} Elle revient demain : tu vas l’avoir.</span>`;
    correction = `<div class="astuce ${r.juste ? 'ok' : 'non'}">${msg}</div><div class="rang fin"><button class="btn" data-a="revSuivante" id="rev-suivante">${s.i + 1 < s.file.length ? 'Carte suivante' : 'Terminer'}</button></div>`;
  }
  setTimeout(revFocus, 0);
  return `<div class="section revisions">${entete('Ma révision du jour', `<span class="etiquette">Carte ${s.i + 1} sur ${s.file.length}</span>`)}
    <div class="panneau rev-carte"><span class="muet">${esc(it.pq.titre)}${it.nouvelle ? ' · nouvelle carte' : ''}</span><h3>${question}</h3>${corps}${correction}</div>
    <div class="rang"><button class="btn doux petit" data-a="revArreter">J’arrête pour aujourd’hui</button></div></div>`;
}
function revVueFin() {
  const s = REV.session; const justes = s.resultats.filter(Boolean).length;
  const prochaine = revProchaine();
  return `<div class="section revisions">${entete('Ma révision du jour')}
    <div class="panneau" style="align-items:center;text-align:center">${s.resultats.length && justes === s.resultats.length ? pluieDeFlocons(20) : ''}<h3>C’est fini pour aujourd’hui !</h3>
      <p class="muet" style="margin:0">${s.resultats.length} carte${s.resultats.length > 1 ? 's' : ''} révisée${s.resultats.length > 1 ? 's' : ''}${s.coupe ? ', et ça suffit pour aujourd’hui : une révision courte, c’est mieux qu’une longue' : ''}. ${prochaine ? 'Les prochaines reviennent ' + revQuand(prochaine) + '.' : ''}</p>
      <p class="muet" style="margin:0">Les cartes ratées reviennent demain : c’est normal, c’est comme ça qu’on apprend.</p>
      <div class="rang"><button class="btn" data-a="revRetour">Voir mes boîtes</button></div></div></div>`;
}
function revFocus() {
  const r = document.getElementById('rev-reponse');
  if (r && !r.disabled) { if (document.activeElement !== r) r.focus(); return; }
  const b = document.getElementById('rev-suivante'); if (b && document.activeElement !== b) b.focus();
}

// Une réponse : la carte change de boîte et reçoit sa prochaine date.
function revRepondre(donne) {
  const s = REV.session; const it = s.file[s.i]; if (!it || s.reponse) return;
  const c = it.c; const attendues = [c.r].concat(c.alt || []);
  const juste = attendues.some((a) => revNormal(a) === revNormal(donne));
  const accents = !juste && attendues.some((a) => revSansAccents(a) === revSansAccents(donne));
  const p = revProfil(); const cle = revCle(it.pq, c); const e = p.cartes[cle];
  const b = juste ? (e ? Math.min(5, e.b + 1) : 1) : 1;
  const due = revPlusJours(juste ? REV_INTERVALLES[b - 1] : 1);
  p.cartes[cle] = { b, due };
  p.jour.vues = (p.jour.vues || 0) + 1; if (it.nouvelle) p.jour.nouvelles = (p.jour.nouvelles || 0) + 1;
  // Une carte des « Mes erreurs » qu'elle sait vraiment (boîte 4) quitte le paquet.
  if (it.pq.id === 'erreurs' && juste && b >= 4) p.erreurs = p.erreurs.filter((x) => x.id !== c.id);
  s.reponse = { donne, juste, accents, due }; s.resultats.push(juste);
  sauverProfil(); dire(juste ? auHasard(MOTS_BRAVO) : auHasard(MOTS_COURAGE)); render();
}

Object.assign(A, {
  ouvrirRevisions: () => { REV.session = null; S.vue = { ref: 'revisions' }; render(); },
  revBasculer: (d) => { const p = revProfil(); const pq = revTousLesPaquets().find((x) => x.id === d.id); if (!pq) return; p.actifs[pq.id] = !revActif(pq); sauverProfil(); render(); },
  revCommencer: () => {
    const file = revPreparer(); if (!file.length) { render(); return; }
    REV.session = { file, i: 0, reponse: null, resultats: [], debut: Date.now() }; REV.saisie = ''; render();
    const c = file[0].c; if (c.dicte) setTimeout(() => revDire(c.r), 300);
  },
  revValider: () => { const v = (document.getElementById('rev-reponse') || {}).value || REV.saisie; if (!String(v).trim()) return; revRepondre(v); },
  revChoix: (d) => revRepondre(d.v),
  revEcouter: () => { const s = REV.session; const it = s && s.file[s.i]; if (it && !revDire(it.c.r)) toast('Je n’arrive pas à parler sur cet ordinateur : demande à un adulte de te dicter le mot.', 6000); },
  revSuivante: () => {
    const s = REV.session; if (!s) return; s.i++; s.reponse = null; REV.saisie = '';
    // Pas plus de 10 minutes : on s'arrête là, la suite reviendra demain.
    if (s.i < s.file.length && Date.now() - s.debut > REV_MAX_MINUTES * 60000) { s.file = s.file.slice(0, s.i); s.coupe = true; }
    if (s.i >= s.file.length) { revProfil().jour.fini = true; sauverProfil(); }
    render();
    const it = s.file[s.i]; if (it && it.c.dicte) setTimeout(() => revDire(it.c.r), 300);
  },
  revArreter: () => { const s = REV.session; if (s) { s.file = s.file.slice(0, s.i + (s.reponse ? 1 : 0)); s.i = s.file.length; revProfil().jour.fini = true; sauverProfil(); } render(); },
  revRetour: () => { REV.session = null; render(); },
  // Espace parent : créer et effacer des paquets.
  revPType: (d) => { S.voile.revDictee = d.t === 'dictee'; render(); },
  revPCreer: async () => {
    const v = S.voile; const titre = String(v.revTitre || '').trim(); const texte = String(v.revTexte || '');
    const dictee = v.revDictee !== false;
    const cartes = []; let ignorees = 0;
    texte.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l) => {
      const m = l.split(/\s*=\s*/);
      if (m.length >= 2 && m[0] && m[1]) cartes.push({ q: m[0], r: m.slice(1).join(' = ') });
      else if (dictee) cartes.push({ q: l, r: l });
      else ignorees++;
    });
    if (!titre || !cartes.length) { toast(dictee ? 'Donnez un titre et au moins un mot.' : 'Donnez un titre et au moins une ligne « question = réponse ».', 6000); return; }
    await revCharger();
    REV.parent.paquets.push({ id: Date.now().toString(36), titre, dictee: dictee && cartes.every((c) => c.q === c.r), cartes, cree: new Date().toISOString() });
    await revSauverParent();
    v.revTitre = ''; v.revTexte = ''; render();
    toast(`Paquet « ${titre} » créé : ${cartes.length} carte${cartes.length > 1 ? 's' : ''}${ignorees ? ` (${ignorees} ligne${ignorees > 1 ? 's' : ''} sans « = » ignorée${ignorees > 1 ? 's' : ''})` : ''}. Il est déjà dans sa révision.`, 7000);
  },
  revPSupprimer: async (d) => {
    const v = S.voile; if (v.revASupprimer !== d.id) { v.revASupprimer = d.id; render(); return; }
    v.revASupprimer = null; await revCharger(); REV.parent.paquets = REV.parent.paquets.filter((x) => x.id !== d.id); await revSauverParent(); render();
  }
});
Object.assign(SAISIES, {
  revSaisie: (val) => { REV.saisie = val; },
  revPTitre: (val) => { S.voile.revTitre = val; },
  revPTexte: (val) => { S.voile.revTexte = val; }
});
// Entrée : valider, puis passer à la carte suivante.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !REV.session || !S.vue || S.vue.ref !== 'revisions') return;
  if (e.target && e.target.id === 'rev-reponse') { e.preventDefault(); A.revValider(); return; }
  if (REV.session.reponse && (!e.target || e.target.tagName !== 'TEXTAREA')) { e.preventDefault(); A.revSuivante(); }
});

// Les questions ratées dans les fiches (et Écrans malins) rejoignent « Mes erreurs ».
(() => {
  const avant = A.quizRepondre;
  A.quizRepondre = (d) => {
    let q = null; let id = null;
    try {
      if (S.vue && S.vue.reponses && S.vue.reponses[S.vue.q] === undefined) {
        const liste = S.vue.ref === 'fiches' ? D.catalogue.FICHES : D.catalogue.ECRANS; const x = lecon(liste, S.vue.id);
        q = x.questions[S.vue.q]; id = x.id + '-' + S.vue.q;
      }
    } catch (e) { q = null; }
    avant(d);
    if (q && Number(d.i) !== q.bonne && Array.isArray(q.choix)) {
      const p = revProfil();
      if (!p.erreurs.some((x) => x.id === id)) { p.erreurs.push({ id, q: q.q, r: q.choix[q.bonne], choix: q.choix.slice() }); if (p.erreurs.length > 60) p.erreurs.shift(); sauverProfil(); }
    }
  };
})();

// La carte en haut de « Mes fiches ».
function revCarteFiches() {
  if (!REV.charge) revCharger().then(() => { if (S.vue && S.vue.ref === 'fiches' && !S.vue.id) render(); });
  const n = REV.charge ? revCompteDuJour() : 0;
  return `<button class="panneau rev-entree" data-a="ouvrirRevisions"><span class="rev-icone">🗂</span><span class="grow"><b>Je révise</b><br><span class="muet">${n ? `${n} carte${n > 1 ? 's' : ''} à revoir aujourd’hui, quelques minutes` : 'Les cartes qui reviennent juste avant que tu oublies'}</span></span><span class="btn petit">Ouvrir</span></button>`;
}

// Le panneau de l'espace parent.
function revPanneauParent() {
  const v = S.voile; if (!v) return '';
  if (!REV.charge) { revCharger().then(() => { if (S.voile && S.voile.type === 'parent') render(); }); return ''; }
  const dictee = v.revDictee !== false;
  const l = REV.parent.paquets.map((x) => `<div class="ligne"><span class="grow"><b>${esc(x.titre)}</b> <span class="muet">· ${x.cartes.length} carte${x.cartes.length > 1 ? 's' : ''}${x.dictee ? ' · dictée' : ''}</span></span><button class="btn doux petit" data-a="revPSupprimer" data-id="${esc(x.id)}">${v.revASupprimer === x.id ? 'Sûr ? Cliquer encore' : 'Effacer'}</button></div>`).join('');
  return `<div class="panneau"><h3>Révisions : ses paquets de cartes</h3>
    <p class="muet" style="margin:0">Ses mots de dictée de la semaine, ses leçons… Chaque carte revient dans sa révision du jour juste avant qu’elle l’oublie (1, 3, 7, 15 puis 30 jours). Sans lien avec les jetons.</p>
    ${l ? `<div class="liste">${l}</div>` : ''}
    <div class="rang"><button class="puce ${dictee ? 'on' : ''}" data-a="revPType" data-t="dictee">Mots de dictée (elle les écoute et les écrit)</button><button class="puce ${dictee ? '' : 'on'}" data-a="revPType" data-t="questions">Questions et réponses</button></div>
    <input class="champ" data-in="revPTitre" maxlength="60" placeholder="Titre (par exemple : Dictée du 2 décembre)" value="${esc(v.revTitre || '')}">
    <textarea class="champ" data-in="revPTexte" rows="5" placeholder="${dictee ? 'Un mot par ligne :\nhabiter\nla montagne\naujourd’hui' : 'Une carte par ligne, « question = réponse » :\nLe pluriel de cheval = chevaux\n9 × 7 = 63'}">${esc(v.revTexte || '')}</textarea>
    <div class="rang fin"><button class="btn" data-a="revPCreer">Créer le paquet</button></div></div>`;
}

(() => { const st = document.createElement('style'); st.textContent = `
  .rev-boites{display:flex;flex-wrap:wrap;gap:var(--e-2);margin-top:6px}
  .rev-boites.grandes{margin-top:12px}.rev-boites.grandes .rev-boite{font-size:var(--t-m);padding:6px 12px}
  .rev-boite{font-size:var(--t-xs);padding:3px 9px;border-radius:var(--r-rond);background:var(--surface-2);color:var(--encre);white-space:nowrap}
  .rev-boite b{margin-left:4px}
  .rev-boite.b1{background:var(--rouge-pale);color:var(--rouge)}.rev-boite.b2{background:var(--jaune-pale);color:#8A5A00}.rev-boite.b3{background:var(--vert-pale);color:var(--vert)}.rev-boite.b0{background:var(--surface-2);color:var(--douce)}
  .rev-paquet{align-items:center;gap:var(--e-3)}.rev-paquet.actif{background:var(--accent-pale)}
  .rev-carte h3{font-size:28px;line-height:1.3;margin:6px 0 12px}
  .rev-champ{font-size:24px;max-width:420px;flex:1}
  .rev-dicte{color:var(--accent)}
  .petit-texte{font-size:var(--t-s)}
  .rev-entree{display:flex;align-items:center;gap:14px;width:100%;text-align:left;cursor:pointer;border:2px solid var(--accent)}
  .rev-entree .rev-icone{font-size:34px}`; document.head.appendChild(st); })();
