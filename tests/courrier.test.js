'use strict';
// « Ma boîte aux lettres » (app/lib/courrier.js) : garder les lettres surprises, écrire, la réponse du parent.
//   node tests/courrier.test.js
const assert = require('assert');
const C = require('../app/lib/courrier');

const T0 = Date.parse('2026-12-01T18:00:00Z');
const surprise = { id: 'fee-2026', expediteur: 'La Fée des Dents', destinataires: 'Zoé', objet: 'Ta dent', lettre: ['Chère Zoé,', 'Merci pour ta dent.'], signature: ['La Fée'], ps: 'P.-S. Brosse-les bien.', pieceJointe: '1 souris', messageFin: 'Libérée !' };

// Fichier absent ou abîmé : une boîte vide, sans planter.
assert.deepStrictEqual(C.normaliser(null).lettres, []);
assert.deepStrictEqual(C.normaliser({ lettres: [null, { id: 'x' }, 'n’importe quoi'] }).lettres, [], 'une lettre sans texte est ignorée');

// La lettre surprise est gardée une seule fois, avec tout son texte.
let d = C.garderSurprise(C.vide(), surprise, T0);
assert.strictEqual(d.lettres.length, 1);
assert.strictEqual(d.lettres[0].id, 'surprise:fee-2026');
assert.deepStrictEqual(d.lettres[0].texte, ['Chère Zoé,', 'Merci pour ta dent.']);
assert.strictEqual(d.lettres[0].ps, 'P.-S. Brosse-les bien.');
assert.strictEqual(d.lettres[0].notifiee, true, 'déjà annoncée par la notification de la surprise');
assert.strictEqual(C.garderSurprise(d, surprise, T0 + 5000).lettres.length, 1, 'pas de doublon');
assert.ok(!d.lettres[0].libere);
d = C.marquerLibere(d, 'fee-2026');
assert.strictEqual(C.trouver(d, 'surprise:fee-2026').libere, true, 'libérée : elle la relira dans cet état');
assert.strictEqual(C.nonLues(d), 1);
d = C.marquerLu(d, 'surprise:fee-2026');
assert.strictEqual(C.nonLues(d), 0);
assert.deepStrictEqual(C.correspondants(d), ['La Fée des Dents']);
console.log('lettres surprises gardées : ok');

// Elle écrit : rangée dans les envoyées ; sans destinataire, rien ne part.
d = C.envoyer(d, { de: 'Zoé', a: 'La Fée des Dents', objet: 'Ma réponse', texte: ['Chère Fée,\nMerci !'], signature: ['Zoé'] }, T0 + 60000);
assert.strictEqual(C.envoyees(d).length, 1);
const lettre = C.envoyees(d)[0];
assert.deepStrictEqual(lettre.texte, ['Chère Fée,\nMerci !'], 'retours à la ligne gardés');
assert.strictEqual(C.envoyer(d, { a: '', texte: ['x'] }).lettres.length, d.lettres.length, 'sans destinataire : rien');
assert.strictEqual(C.envoyer(d, { a: 'La Fée', texte: ['   '] }).lettres.length, d.lettres.length, 'lettre vide : rien');
assert.strictEqual(C.aNotifier(d).length, 0);
console.log('écrire : ok');

// Le parent répond en signant : la réponse arrive comme une lettre reçue, à annoncer sur le bureau.
d = C.repondre(d, lettre.id, 'Chère Zoé,\n\nTa lettre m’a fait très plaisir.', 'La Fée des Dents', T0 + 3600000);
const rep = C.reponseA(d, lettre.id);
assert.ok(rep, 'la réponse est liée à sa lettre');
assert.strictEqual(rep.sens, 'recu');
assert.strictEqual(rep.de, 'La Fée des Dents');
assert.strictEqual(rep.objet, 'Re : Ma réponse');
assert.deepStrictEqual(rep.texte, ['Chère Zoé,', 'Ta lettre m’a fait très plaisir.']);
assert.strictEqual(C.aNotifier(d).length, 1, 'la réponse sera annoncée');
d = C.marquerNotifiee(d, rep.id);
assert.strictEqual(C.aNotifier(d).length, 0, 'une seule fois');
assert.strictEqual(C.repondre(d, 'inconnue', 'x', 'y').lettres.length, d.lettres.length, 'répondre à une lettre inconnue : rien');
console.log('réponse du parent : ok');

// Relu depuis le disque : identique.
assert.deepStrictEqual(C.normaliser(JSON.parse(JSON.stringify(d))), d);
console.log('relecture : ok');

// Par le téléphone : elle publie ses lettres, le tableau parent dépose une réponse, son Flocon la range une fois.
{
  let b = C.envoyer(C.vide(), { de: 'Zoé', a: 'Père Noël', objet: 'Ma liste', texte: ['Cher Père Noël,', 'Un vélo.'] });
  const env = C.envoyees(b)[0];
  const copie = C.partage(b);
  assert.strictEqual(copie.lettres.length, 1, 'seulement ses lettres');
  assert.strictEqual(copie.lettres[0].reponse, null);
  assert.strictEqual(C.ajouterReponse([], { repondA: env.id, texte: '', signe: 'Père Noël' }), null, 'une réponse vide ne part pas');
  const liste = C.ajouterReponse([], { repondA: env.id, texte: 'Chère Zoé,\n\nC’est noté !', signe: 'Père Noël' });
  assert.strictEqual(liste.length, 1);
  b = C.importer(b, liste);
  const rep = C.reponseA(b, env.id);
  assert.ok(rep && rep.de === 'Père Noël' && rep.id === liste[0].id && !rep.notifiee, 'rangée et à annoncer');
  assert.deepStrictEqual(rep.texte, ['Chère Zoé,', 'C’est noté !']);
  assert.strictEqual(C.importer(b, liste).lettres.length, b.lettres.length, 'une seule fois');
  assert.strictEqual(C.importer(b, [{ id: 'tel-x', repondA: 'inconnue', de: 'X', texte: 'y' }]).lettres.length, b.lettres.length, 'pas de réponse sans sa lettre');
  assert.strictEqual(C.partage(b).lettres[0].reponse.de, 'Père Noël', 'le téléphone voit qu’elle a sa réponse');
  console.log('téléphone : ok');
}

// « Papa » : toujours dans la liste, en premier, même sans lettre reçue.
assert.deepStrictEqual(C.correspondants(C.vide(), ['Papa']), ['Papa']);
assert.deepStrictEqual(C.nomsParents('Papa, Maman ,,'), ['Papa', 'Maman']);
{ const d = C.garderSurprise(C.vide(), { id: 's', expediteur: 'Père Noël', lettre: ['Bonjour'] });
  assert.deepStrictEqual(C.correspondants(d, ['Papa']), ['Papa', 'Père Noël']);
  assert.deepStrictEqual(C.correspondants(d, []), ['Père Noël'], 'sans adulte choisi'); }
console.log('papa : ok');
