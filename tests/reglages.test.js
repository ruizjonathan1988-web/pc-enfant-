// Réglages parent de décembre : temps par jour, aides de Windows, transparence (« Papa a regardé tes créations »).
const assert = require('assert');
const T = require('../app/lib/tirelire');
const E = require('../app/lib/enfants');
const R = require('../app/lib/regard');

const base = Object.assign(T.configParDefaut(), { pinSel: 'abc', jetonsSemaine: 34, maxParSeance: 8 });
base.pinHash = T.hacherPin('1234', 'abc');
const avecJour = Object.assign({}, base, { tempsJour: T.TEMPS_JOUR_DEFAUT });
const lundi = new Date(2026, 10, 30, 16, 0);     // lundi 30/11/2026
const mercredi = new Date(2026, 11, 2, 14, 0);   // mercredi 2/12
const samedi = new Date(2026, 11, 5, 10, 0);
const dimanche = new Date(2026, 11, 6, 10, 0);
const mardi = new Date(2026, 11, 1, 16, 0);
const min = (d, n) => new Date(d.getTime() + n * 60000);

// ---------- Temps par jour : les valeurs par défaut ----------
assert.deepStrictEqual(T.TEMPS_JOUR_DEFAUT, { semaine: 60, mercredi: 90, weekend: 90 }, '1 h en semaine, 1 h 30 mercredi et week-end');
assert.strictEqual(T.configParDefaut().tempsJour, undefined, 'la configuration de base n’a pas de temps par jour (installations existantes inchangées)');
assert.strictEqual(T.resteJour(base, null, lundi), null, 'sans tempsJour : aucune limite par jour');
assert.strictEqual(T.resteJour(avecJour, null, lundi), 4, 'lundi : 4 jetons (1 h)');
assert.strictEqual(T.resteJour(avecJour, null, mardi), 4, 'mardi : 1 h');
assert.strictEqual(T.resteJour(avecJour, null, mercredi), 6, 'mercredi : 6 jetons (1 h 30)');
assert.strictEqual(T.resteJour(avecJour, null, samedi), 6, 'samedi : 1 h 30');
assert.strictEqual(T.resteJour(avecJour, null, dimanche), 6, 'dimanche : 1 h 30');
assert.strictEqual(T.resteJour(avecJour, null, new Date(2026, 11, 4, 9)), 4, 'vendredi : 1 h');
// Le jeu de valeurs installé (installer.ps1) est bien le même : 34 jetons = 4 × 4 + 3 × 6.
assert.strictEqual(4 * T.TEMPS_JOUR_DEFAUT.semaine / 15 + T.TEMPS_JOUR_DEFAUT.mercredi / 15 + 2 * T.TEMPS_JOUR_DEFAUT.weekend / 15, 34);
console.log('temps par jour, valeurs par défaut : ok');

// ---------- Normalisation : ce que le parent envoie ----------
assert.strictEqual(T.normaliserTempsJour(null), null);
assert.strictEqual(T.normaliserTempsJour({}), null, 'rien de fixé : pas de limite');
assert.deepStrictEqual(T.normaliserTempsJour({ semaine: '50', mercredi: null, weekend: 0 }), { semaine: 45, mercredi: null, weekend: 0 }, 'arrondi au quart d’heure en dessous, 0 = pas d’ordinateur');
assert.deepStrictEqual(T.normaliserTempsJour({ semaine: -5, mercredi: 'abc', weekend: 9999 }), { semaine: null, mercredi: null, weekend: 1440 }, 'valeurs absurdes écartées ou bornées');
console.log('temps par jour, normalisation : ok');

// ---------- Le gardien applique le temps par jour ----------
{
  // Lundi : elle demande 8 jetons, n'en reçoit que 4 (1 h).
  let r = T.tic(null, avecJour, { sessionId: 'a', jetons: 8 }, lundi, true);
  assert.strictEqual(r.etat.session.pris, 4, 'plafonné à 1 h le lundi');
  assert.strictEqual(r.etat.jetonsRestants, 30);
  assert.strictEqual(T.resteJour(avecJour, r.etat, lundi), 0, 'plus rien pour aujourd’hui');
  // « J'ai fini » après 20 minutes : 2 jetons entamés, 2 rendus ; il en reste 2 pour aujourd'hui.
  let e = r.etat;
  for (let i = 1; i < 20; i++) e = T.tic(e, avecJour, { sessionId: 'a', jetons: 8 }, min(lundi, i), true).etat;
  r = T.tic(e, avecJour, { sessionId: 'a', jetons: 8, fini: true }, min(lundi, 20), true);
  assert.strictEqual(r.etat.session.rendus, 2);
  assert.strictEqual(T.resteJour(avecJour, r.etat, min(lundi, 21)), 2, 'les jetons rendus redeviennent disponibles aujourd’hui');
  // Nouvelle séance le même jour : au plus 2.
  r = T.tic(r.etat, avecJour, { sessionId: 'b', jetons: 8 }, min(lundi, 60), true);
  assert.strictEqual(r.etat.session.pris, 2, 'deuxième séance : le reste de l’heure');
  e = r.etat;
  for (let i = 1; i <= 30; i++) e = T.tic(e, avecJour, { sessionId: 'b', jetons: 8 }, min(lundi, 60 + i), true).etat;
  assert.ok(e.session.fermee && e.session.raison === 'temps', 'séance terminée');
  // Encore une demande le même jour : 0 jeton, la séance se ferme aussitôt (comme une tirelire vide).
  r = T.tic(e, avecJour, { sessionId: 'c', jetons: 3 }, min(lundi, 120), true);
  assert.strictEqual(r.etat.session.pris, 0, 'temps du jour épuisé');
  assert.ok(r.etat.session.fermee, 'aucune minute de plus');
  // « À deux » reste possible et ne compte pas.
  r = T.tic(r.etat, avecJour, { sessionId: 'd', jetons: 0, aDeuxPin: '1234' }, min(lundi, 130), true);
  assert.ok(r.etat.session.aDeux && !r.etat.session.fermee, 'à deux : ouverte');
  e = r.etat;
  for (let i = 1; i <= 40; i++) e = T.tic(e, avecJour, { sessionId: 'd', jetons: 0 }, min(lundi, 130 + i), true).etat;
  assert.strictEqual(T.jetonsPrisLeJour(e, min(lundi, 175)), 4, 'le temps à deux ne compte pas dans la journée');
  // Le lendemain, tout recommence : 1 h le mardi.
  r = T.tic(e, avecJour, { sessionId: 'e', jetons: 8 }, mardi, true);
  assert.strictEqual(r.etat.session.pris, 4, 'mardi : de nouveau 1 h');
  // Mercredi : 1 h 30.
  r = T.tic(r.etat, avecJour, { sessionId: 'f', jetons: 8 }, mercredi, true);
  assert.strictEqual(r.etat.session.pris, 6, 'mercredi : 1 h 30');
  console.log('temps par jour, gardien : ok');
}
{
  // Une installation existante (pas de tempsJour) : exactement comme avant.
  const r = T.tic(null, base, { sessionId: 'a', jetons: 8 }, lundi, true);
  assert.strictEqual(r.etat.session.pris, 8, 'sans temps par jour, seul le maximum par séance compte');
  // « Sans limite » un jour précis.
  const c = Object.assign({}, base, { tempsJour: { semaine: 60, mercredi: null, weekend: 90 } });
  assert.strictEqual(T.tic(null, c, { sessionId: 'a', jetons: 8 }, mercredi, true).etat.session.pris, 8, 'mercredi sans limite');
  // La tirelire de la semaine reste plus forte que le temps du jour.
  const vide = T.tic(null, Object.assign({}, avecJour, { jetonsSemaine: 2 }), { sessionId: 'a', jetons: 8 }, mercredi, true);
  assert.strictEqual(vide.etat.session.pris, 2, 'jamais plus que la tirelire');
  console.log('temps par jour, installations existantes : ok');
}

// ---------- Espace parent : le parent peut tout changer (avec son code) ----------
{
  let r = T.appliquerParent(avecJour, null, { pin: '1234', changements: { tempsJour: { semaine: 45, mercredi: 120, weekend: null } } });
  assert.ok(r.ok); assert.deepStrictEqual(r.config.tempsJour, { semaine: 45, mercredi: 120, weekend: null });
  r = T.appliquerParent(avecJour, null, { pin: '1234', changements: { tempsJour: null } });
  assert.strictEqual(r.config.tempsJour, null, 'retirer le temps par jour');
  r = T.appliquerParent(avecJour, null, { pin: '0000', changements: { tempsJour: null, aidesWindows: true } });
  assert.ok(!r.ok); assert.deepStrictEqual(r.config.tempsJour, T.TEMPS_JOUR_DEFAUT, 'mauvais code : rien ne change');
  assert.strictEqual(r.config.aidesWindows, undefined);
  // Aides de Windows : seulement un vrai oui.
  assert.strictEqual(T.appliquerParent(base, null, { pin: '1234', changements: { aidesWindows: true } }).config.aidesWindows, true);
  assert.strictEqual(T.appliquerParent(base, null, { pin: '1234', changements: { aidesWindows: 'true' } }).config.aidesWindows, false, 'une chaîne ne suffit pas');
  assert.strictEqual(T.appliquerParent(base, null, { pin: '1234', changements: { aidesWindows: false } }).config.aidesWindows, false);
  // Plusieurs enfants : le réglage reste propre à chacun.
  const c2 = { version: 2, pinSel: 'abc', pinHash: base.pinHash, enfants: [{ compte: 'Brune', niveau: 1, jetonsSemaine: 8, maxParSeance: 5 }, { compte: 'Test', niveau: 1, jetonsSemaine: 34, maxParSeance: 5, tempsJour: T.TEMPS_JOUR_DEFAUT }] };
  const v = E.vue(c2, E.trouver(c2, 'Test'));
  assert.deepStrictEqual(v.tempsJour, T.TEMPS_JOUR_DEFAUT, 'la vue de Test a son temps par jour');
  const rr = T.appliquerParent(v, null, { pin: '1234', changements: { aidesWindows: true, tempsJour: { semaine: 30 } } });
  const c3 = E.integrer(c2, 'Test', rr.config);
  assert.strictEqual(E.trouver(c3, 'Test').aidesWindows, true);
  assert.deepStrictEqual(E.trouver(c3, 'Test').tempsJour, { semaine: 30, mercredi: null, weekend: null });
  assert.strictEqual(E.trouver(c3, 'Brune').aidesWindows, undefined, 'Brune non touchée');
  assert.strictEqual(E.trouver(c3, 'Brune').tempsJour, undefined, 'Brune non touchée');
  console.log('espace parent, temps par jour et aides : ok');
}

// ---------- Aides de Windows dans la liste blanche du gardien ----------
{
  const G = require('../app/gardien');
  const tout = () => true; const rien = () => false;
  const noms = (l) => l.map((x) => x.toLowerCase());
  assert.deepStrictEqual(G.AIDES_WINDOWS, ['Narrator.exe', 'Magnify.exe', 'LiveCaptions.exe'], 'noms exacts des exécutables');
  for (const n of [1, 2, 3]) {
    const sans = noms(G.listeAutorises(n, { niveau: n }, tout));
    assert.ok(!sans.includes('narrator.exe') && !sans.includes('magnify.exe') && !sans.includes('livecaptions.exe'), 'niveau ' + n + ' : pas d’aides sans la case cochée');
    assert.ok(!noms(G.listeAutorises(n, { niveau: n, aidesWindows: 'oui' }, tout)).includes('narrator.exe'), 'seulement un vrai « true »');
    const avec = noms(G.listeAutorises(n, { niveau: n, aidesWindows: true }, tout));
    for (const x of ['narrator.exe', 'magnify.exe', 'livecaptions.exe']) assert.ok(avec.includes(x), x + ' permis au niveau ' + n + ' avec la case cochée');
    // Le reste de la liste ne bouge pas : rien n'est retiré, rien d'autre n'est ajouté.
    assert.deepStrictEqual(avec.filter((x) => !['narrator.exe', 'magnify.exe', 'livecaptions.exe'].includes(x)), sans);
  }
  // Seulement les programmes vraiment présents dans System32 (Sous-titres en direct : Windows 11).
  const vus = [];
  const l = noms(G.listeAutorises(1, { aidesWindows: true }, (p) => { vus.push(p); return /narrator\.exe$/i.test(p); }));
  assert.ok(l.includes('narrator.exe') && !l.includes('magnify.exe') && !l.includes('livecaptions.exe'), 'absents : pas ajoutés');
  assert.ok(vus.length === 3 && vus.every((p) => /[\\/]System32[\\/](Narrator|Magnify|LiveCaptions)\.exe$/.test(p)), 'cherchés dans System32 : ' + vus.join(', '));
  assert.ok(!noms(G.listeAutorises(1, { aidesWindows: true }, rien)).includes('narrator.exe'));
  // Les interdits ne changent pas avec l'option.
  assert.deepStrictEqual(G.listeInterdits({ niveau: 1, aidesWindows: true }), G.listeInterdits({ niveau: 1 }), 'interdits identiques');
  // Sans config (ancien appel) : comme avant, sans les aides.
  assert.ok(!noms(G.listeAutorises(1)).includes('narrator.exe'));
  console.log('aides de Windows, liste blanche : ok');
}

// ---------- Transparence : « Papa a regardé tes créations hier. » ----------
{
  const lun9 = new Date(2026, 10, 30, 9, 0), lun18 = new Date(2026, 10, 30, 18, 0), mar17 = new Date(2026, 11, 1, 17, 0);
  assert.strictEqual(R.phrase(null, lun9, 'Papa'), null, 'personne n’est passé : rien');
  let r = R.noter(null, lun9, true);
  assert.strictEqual(R.phrase(r, lun18, 'Papa'), 'Papa a regardé tes créations aujourd’hui.');
  assert.strictEqual(R.phrase(r, mar17, 'Papa'), 'Papa a regardé tes créations hier.');
  assert.strictEqual(R.phrase(r, new Date(2026, 11, 2, 8), 'maman'), 'Maman a regardé tes créations avant-hier.', 'majuscule');
  assert.strictEqual(R.phrase(r, new Date(2026, 11, 4, 8), ''), 'Un adulte a regardé tes créations il y a 4 jours.', 'sans signature : « Un adulte »');
  assert.strictEqual(R.phrase(r, mar17, 'un adulte'), 'Un adulte a regardé tes créations hier.', 'le mot par défaut de « Montrer à… »');
  assert.strictEqual(R.phrase(r, new Date(2026, 11, 20, 8), 'Papa'), null, 'trop ancien : plus annoncé');
  assert.strictEqual(R.phrase(R.noter(null, lun9, false), mar17, 'Papa'), 'Papa a ouvert l’Espace parent hier.', 'rien à regarder : la phrase reste vraie');
  // Une fois dite, elle ne revient pas.
  r = R.marquerDit(r, mar17);
  assert.strictEqual(R.phrase(r, min(mar17, 60), 'Papa'), null, 'déjà dite');
  // Une fois par jour au plus : un nouveau passage le même jour attend le lendemain.
  r = R.noter(r, min(mar17, 90), true);
  assert.strictEqual(R.phrase(r, min(mar17, 120), 'Papa'), null, 'pas deux phrases le même jour');
  assert.strictEqual(R.phrase(r, new Date(2026, 11, 2, 10), 'Papa'), 'Papa a regardé tes créations hier.', 'le lendemain');
  // Plusieurs passages avant la séance suivante : une seule phrase.
  let p = R.noter(null, lun9, true); p = R.noter(p, lun18, true); p = R.noter(p, min(lun18, 30), true);
  assert.strictEqual(R.phrase(p, mar17, 'Papa'), 'Papa a regardé tes créations hier.');
  p = R.marquerDit(p, mar17); assert.strictEqual(R.phrase(p, new Date(2026, 11, 3, 10), 'Papa'), null, 'une seule phrase pour plusieurs passages');
  // Aucun détail : la donnée gardée ne contient que des dates et un oui/non.
  assert.deepStrictEqual(Object.keys(R.noter(null, lun9, true)).sort(), ['creations', 'ditLe', 'ditPour', 'le']);
  // Un profil abîmé ne casse rien.
  assert.strictEqual(R.phrase({ le: 'n’importe quoi', ditLe: 42 }, lun9, 'Papa'), null);
  assert.strictEqual(R.phrase('texte', lun9, 'Papa'), null);
  // Une signature longue ou bizarre reste courte et sur une ligne.
  assert.ok(R.phrase(R.noter(null, lun9, true), mar17, 'Papa\n'.repeat(20)).length < 80);
  console.log('transparence, une fois par jour : ok');
}
