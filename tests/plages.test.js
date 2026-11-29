const assert = require('assert');
const T = require('../app/lib/tirelire');

const cfg = Object.assign(T.configParDefaut(), { pinSel: 'abc' });
cfg.pinHash = T.hacherPin('1234', 'abc');
const min = (d, n) => new Date(d.getTime() + n * 60000);
const plages = { semaine: { de: '8:00', a: '19:30' }, mercredi: { de: '09:00', a: '20:00' }, weekend: { de: '9:30', a: '20:30' } };
const c = Object.assign({}, cfg, { plages });

// Normalisation : heures écrites proprement, jours invalides ignorés, rien de valide = pas de plage.
assert.deepStrictEqual(T.normaliserPlages(plages).semaine, { de: '08:00', a: '19:30' });
assert.strictEqual(T.normaliserPlages({ semaine: { de: '20:00', a: '08:00' } }), null, 'début après la fin : refusé');
assert.strictEqual(T.normaliserPlages(null), null);
assert.strictEqual(T.normaliserPlages({ semaine: { de: 'abc', a: '19:00' }, weekend: { de: '10:00', a: '12:00' } }).semaine, null);

// Jours : lundi 23/11/2026, mercredi 25, samedi 28, dimanche 29.
const lundi = (h, m) => new Date(2026, 10, 23, h, m || 0);
assert.ok(!T.dansPlage(plages, lundi(7, 59)));
assert.ok(T.dansPlage(plages, lundi(8, 0)));
assert.ok(T.dansPlage(plages, lundi(19, 29)));
assert.ok(!T.dansPlage(plages, lundi(19, 30)), 'la fin est exclue');
assert.ok(!T.dansPlage(plages, new Date(2026, 10, 25, 8, 30)), 'mercredi : 9 h');
assert.ok(T.dansPlage(plages, new Date(2026, 10, 25, 19, 45)), 'mercredi : jusqu’à 20 h');
assert.ok(!T.dansPlage(plages, new Date(2026, 10, 28, 9, 0)), 'samedi : 9 h 30');
assert.ok(T.dansPlage(plages, new Date(2026, 10, 29, 20, 15)), 'dimanche : jusqu’à 20 h 30');
// Vacances : tous les jours comme le week-end.
const vac = Object.assign({}, plages, { vacances: true });
assert.ok(!T.dansPlage(vac, lundi(9, 0)));
assert.ok(T.dansPlage(vac, lundi(20, 0)));
// Un jour sans plage : pas de limite ce jour-là.
assert.ok(T.dansPlage({ semaine: { de: '08:00', a: '19:00' }, weekend: null }, new Date(2026, 10, 28, 23, 0)));
assert.ok(T.dansPlage(null, lundi(3, 0)), 'aucune plage : toujours ouvert');

// Fin et réouverture, y compris par-dessus minuit et le week-end.
assert.strictEqual(T.minutesAvantFin(plages, lundi(19, 20)), 10);
assert.strictEqual(T.minutesAvantFin(plages, lundi(7, 0)), null, 'fermé : pas de fin');
assert.strictEqual(T.prochaineOuverture(plages, lundi(21, 0)).getTime(), new Date(2026, 10, 24, 8, 0).getTime(), 'lundi soir : rouvre mardi 8 h');
assert.strictEqual(T.prochaineOuverture(plages, new Date(2026, 10, 27, 23, 50)).getTime(), new Date(2026, 10, 28, 9, 30).getTime(), 'vendredi soir : samedi 9 h 30');
assert.strictEqual(T.prochaineOuverture(plages, lundi(10, 0)), null, 'ouvert : pas de réouverture');
// Jour sans limite suivi d'un jour limité : la fin tombe à minuit pile.
const p2 = { semaine: { de: '08:00', a: '19:00' }, weekend: null };
assert.strictEqual(T.minutesAvantFin(p2, new Date(2026, 10, 29, 23, 0)), 60, 'dimanche sans limite, lundi 8 h : ferme à minuit');

// Tirelire : hors plage, pas de séance (sauf à deux), et la demande ne s'ouvre pas plus tard toute seule.
let r = T.tic(null, c, { sessionId: 'tot', jetons: 2 }, lundi(7, 50), true);
assert.strictEqual(r.etat.session, null); assert.strictEqual(r.message, 'hors-plage'); assert.strictEqual(r.etat.jetonsRestants, 8);
assert.strictEqual(r.etat.plage.ouverte, false); assert.strictEqual(new Date(r.etat.plage.rouvre).getTime(), lundi(8, 0).getTime());
r = T.tic(r.etat, c, { sessionId: 'tot', jetons: 2 }, lundi(8, 5), true);
assert.strictEqual(r.etat.session, null, 'la demande refusée ne démarre pas à 8 h');
r = T.tic(r.etat, c, { sessionId: 'deux', jetons: 0, aDeuxPin: '1234' }, lundi(7, 55), true);
assert.ok(r.etat.session && r.etat.session.aDeux, 'à deux : possible hors plage');
r = T.tic(r.etat, c, { sessionId: 'deux', jetons: 0 }, lundi(7, 56), true);
assert.ok(!r.etat.session.fermee, 'à deux : pas coupée hors plage');

// Séance qui touche la fin de plage : reste limité, avertissement possible, puis fermeture « plage » et jetons rendus.
r = T.tic(null, c, { sessionId: 's', jetons: 4 }, lundi(19, 0), true);
assert.strictEqual(r.etat.session.pris, 4); assert.strictEqual(r.etat.jetonsRestants, 4);
assert.strictEqual(r.etat.resteMinutes, 30, 'il reste au plus le temps avant 19 h 30');
assert.strictEqual(r.etat.plage.finDans, 30);
let e = r.etat;
for (let i = 1; i < 30; i++) e = T.tic(e, c, { sessionId: 's', jetons: 4 }, min(lundi(19, 0), i), true).etat;
assert.ok(!e.session.fermee); assert.strictEqual(e.resteMinutes, 1);
r = T.tic(e, c, { sessionId: 's', jetons: 4 }, lundi(19, 30), true);
assert.ok(r.etat.session.fermee); assert.strictEqual(r.etat.session.raison, 'plage');
assert.strictEqual(r.etat.session.rendus, 2, '30 min utilisées sur 60 : 2 jetons rendus');
assert.strictEqual(r.etat.jetonsRestants, 6);
r = T.tic(r.etat, c, { sessionId: 's', jetons: 4 }, lundi(19, 31), true);
assert.ok(!r.deconnecter);
r = T.tic(r.etat, c, { sessionId: 's', jetons: 4 }, lundi(19, 32), true);
assert.ok(r.deconnecter, 'déconnexion juste après la fin de plage');

// Sans plage : rien ne change.
r = T.tic(null, cfg, { sessionId: 'n', jetons: 2 }, lundi(23, 0), true);
assert.strictEqual(r.etat.session.pris, 2); assert.strictEqual(r.etat.plage, null); assert.strictEqual(r.etat.resteMinutes, 29);

// Panneau parent : plages réglées avec le code, nettoyées, et retirées avec null.
let a = T.appliquerParent(cfg, null, { pin: '1234', changements: { plages: { semaine: { de: '8:00', a: '19:30' }, vacances: 1 } } });
assert.ok(a.ok); assert.deepStrictEqual(a.config.plages, { vacances: true, semaine: { de: '08:00', a: '19:30' }, mercredi: null, weekend: null });
a = T.appliquerParent(a.config, null, { pin: '1234', changements: { plages: null } });
assert.strictEqual(a.config.plages, null);
assert.ok(!T.appliquerParent(cfg, null, { pin: '0000', changements: { plages } }).ok, 'mauvais code : refusé');

console.log('plages ok');
