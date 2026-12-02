// « Montrer à Papa » : l'enfant choisit ce qu'elle montre, le parent répond, la note revient sur le bureau.
//   node tests/montrer.test.js
const assert = require('assert');
const M = require('../app/lib/montrer');

const T0 = Date.parse('2026-11-30T10:00:00Z');
const dessin = { cle: M.cle('creations', 'C:\\Users\\brune\\Documents\\Mes créations\\renard.png'), titre: 'Le renard', genre: 'Dessin', img: 'file:///C:/Users/brune/Documents/Mes%20cr%C3%A9ations/renard.png' };
const bd = { cle: M.cle('bd', 'bd-1.json'), titre: 'Ma BD', genre: 'BD', ic: 'bd' };

// Rien n'est montré tout seul : un fichier absent ou abîmé donne une liste vide.
assert.deepStrictEqual(M.normaliser(null).montrees, []);
assert.deepStrictEqual(M.normaliser({ montrees: 'n’importe quoi' }).montrees, []);
assert.deepStrictEqual(M.normaliser({ montrees: [null, { titre: 'sans clé' }] }).montrees, []);

// Montrer, une seule fois par création.
let d = M.montrer(M.vide(), dessin, T0);
assert.strictEqual(d.montrees.length, 1);
assert.ok(M.estMontree(d, dessin.cle));
assert.strictEqual(d.montrees[0].le, new Date(T0).toISOString());
assert.strictEqual(M.montrer(d, dessin, T0 + 1000).montrees.length, 1, 'montrer deux fois ne la double pas');
d = M.montrer(d, bd, T0 + 2000);
assert.strictEqual(d.montrees[0].cle, bd.cle, 'la dernière montrée en haut');

// Pas d'adresse étrangère dans les aperçus (seulement des fichiers du PC ou des images intégrées).
assert.strictEqual(M.montrer(M.vide(), { cle: 'x:1', titre: 'x', img: 'https://exemple.com/a.png' }).montrees[0].img, '');
assert.strictEqual(M.montrer(M.vide(), { cle: 'x:1', titre: 'x', img: 'data:image/png;base64,AAA' }).montrees[0].img, 'data:image/png;base64,AAA');

// Aucun compteur, aucune note, aucun « j'aime » : les seules données sont la création, la date et les mots du parent.
const champs = new Set();
M.repondre(d, dessin.cle, 'J’aime ses grandes oreilles.', 'Papa', T0).montrees.forEach((x) => { Object.keys(x).forEach((k) => champs.add(k)); if (x.reponse) Object.keys(x.reponse).forEach((k) => champs.add('reponse.' + k)); });
assert.deepStrictEqual([...champs].sort(), ['cle', 'genre', 'ic', 'img', 'le', 'reponse', 'reponse.le', 'reponse.rangee', 'reponse.signe', 'reponse.texte', 'titre', 'video']);
['score', 'note', 'like', 'likes', 'etoiles', 'serie', 'badge', 'points', 'vues'].forEach((k) => assert.ok(!champs.has(k), 'pas de champ ' + k));

// Le parent répond : la note arrive sur le bureau, signée.
assert.deepStrictEqual(M.notesBureau(d), [], 'pas de note sans réponse');
d = M.repondre(d, dessin.cle, '  Ton renard a l’air de courir vite.\n Il va où ?  ', 'Papa', T0 + 5000);
let notes = M.notesBureau(d);
assert.strictEqual(notes.length, 1);
assert.strictEqual(notes[0].reponse.texte, 'Ton renard a l’air de courir vite. Il va où ?');
assert.strictEqual(notes[0].reponse.signe, 'Papa');
assert.strictEqual(notes[0].titre, 'Le renard');

// Pour le parent : celles qui attendent une réponse d'abord.
assert.deepStrictEqual(M.pourParent(d).map((x) => x.cle), [bd.cle, dessin.cle]);

// Elle range la note : elle quitte le bureau, la réponse reste attachée à la création.
d = M.ranger(d, dessin.cle);
assert.deepStrictEqual(M.notesBureau(d), []);
assert.strictEqual(M.trouver(d, dessin.cle).reponse.texte, 'Ton renard a l’air de courir vite. Il va où ?');
// Une nouvelle réponse revient sur le bureau.
d = M.repondre(d, dessin.cle, 'On l’imprime pour le frigo ?', 'Papa', T0 + 9000);
assert.strictEqual(M.notesBureau(d).length, 1);
// Une réponse vide efface la réponse.
assert.ok(!M.trouver(M.repondre(d, dessin.cle, '   ', 'Papa'), dessin.cle).reponse);
// Répondre à une création qui n'est pas (ou plus) montrée ne fait rien.
assert.deepStrictEqual(M.repondre(d, 'inconnue:1', 'Bonjour', 'Papa'), M.normaliser(d));

// Elle peut retirer ce qu'elle a montré (la réponse part avec).
d = M.retirer(d, dessin.cle);
assert.ok(!M.estMontree(d, dessin.cle));
assert.deepStrictEqual(M.notesBureau(d), []);
assert.ok(M.estMontree(d, bd.cle));

// Le bureau reste lisible : trois notes au plus, les plus récentes.
let e = M.vide();
for (let i = 0; i < 5; i++) { e = M.montrer(e, { cle: 'creations:' + i, titre: 'n' + i }, T0 + i); e = M.repondre(e, 'creations:' + i, 'Réponse ' + i, 'Maman', T0 + 100 + i); }
assert.deepStrictEqual(M.notesBureau(e).map((x) => x.titre), ['n4', 'n3', 'n2']);
// Et la liste ne grossit pas sans fin.
for (let i = 0; i < M.MAX_MONTREES + 10; i++) e = M.montrer(e, { cle: 'creations:b' + i, titre: 'b' + i }, T0 + 1000 + i);
assert.strictEqual(e.montrees.length, M.MAX_MONTREES);

// Les textes sont bornés.
const long = M.repondre(M.montrer(M.vide(), dessin), dessin.cle, 'a'.repeat(2000), 'P'.repeat(100));
assert.strictEqual(M.trouver(long, dessin.cle).reponse.texte.length, M.MAX_TEXTE);
assert.ok(M.trouver(long, dessin.cle).reponse.signe.length <= 30);

// Le mot pour le parent : la configuration d'abord, puis la signature choisie, sinon « un adulte ».
assert.strictEqual(M.motParent({}, M.vide()), 'un adulte');
assert.strictEqual(M.libelle(M.motParent({}, M.vide())), 'Montrer à un adulte');
assert.strictEqual(M.motParent({}, M.signer(M.vide(), ' Papa ')), 'Papa');
assert.strictEqual(M.libelle(M.motParent({}, M.signer(M.vide(), 'Papa'))), 'Montrer à Papa');
assert.strictEqual(M.motParent({ motParent: 'Maman' }, M.signer(M.vide(), 'Papa')), 'Maman');
assert.strictEqual(M.motParent(null, null), 'un adulte');

console.log('montrer : tout est bon');

// Son mot, et la réponse par le téléphone.
{
  let d = M.montrer(M.vide(), { cle: 'creations:C:\\x\\chat.png', titre: 'Mon chat', img: 'file:///C:/x/chat.png', mot: '  Regarde, il a des ailes !  ' });
  assert.strictEqual(M.trouver(d, 'creations:C:\\x\\chat.png').mot, 'Regarde, il a des ailes !', 'son mot est gardé');
  const p = M.partage(M.signer(d, 'Papa'));
  assert.strictEqual(p.signature, 'Papa'); assert.strictEqual(p.montrees[0].mot, 'Regarde, il a des ailes !'); assert.strictEqual(p.montrees[0].reponse, null);
  assert.strictEqual(M.ajouterReponse([], { cle: 'creations:C:\\x\\chat.png', texte: ' ' }), null, 'pas de réponse vide');
  assert.ok(!JSON.stringify(p).includes('chat.png') || p.montrees[0].img, 'la clé ne part pas');
  assert.strictEqual(p.montrees[0].ref, M.ref('creations:C:\\x\\chat.png'));
  const l = M.ajouterReponse([], { cle: p.montrees[0].ref, texte: 'Un chat-dragon ! Il s’appelle comment ?', signe: 'Papa' }, Date.parse('2026-12-02T10:00:00Z'));
  let r = M.importer(d, l); assert.strictEqual(r.n, 1);
  assert.strictEqual(M.notesBureau(r.d)[0].reponse.texte, 'Un chat-dragon ! Il s’appelle comment ?', 'la note arrive sur son bureau');
  assert.strictEqual(M.importer(r.d, l).n, 0, 'une seule fois');
  const rangee = M.ranger(r.d, 'creations:C:\\x\\chat.png');
  assert.strictEqual(M.importer(rangee, l).n, 0, 'une note rangée ne revient pas');
  const surPc = M.repondre(d, 'creations:C:\\x\\chat.png', 'Réponse plus récente sur le PC', 'Papa', Date.parse('2026-12-03T10:00:00Z'));
  assert.strictEqual(M.importer(surPc, l).n, 0, 'jamais par-dessus une réponse plus récente');
  console.log('téléphone : ok');
}
