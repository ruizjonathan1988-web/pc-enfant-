'use strict';
const assert = require('assert');
const H = require('../app/lib/histoires-pretes');

// Les trois histoires prêtes : sept pages, deux choix par page qui mènent quelque part, quatre fins, des textes écrits.
assert.strictEqual(H.PRETES.length, 3);
H.PRETES.forEach((x) => {
  const h = x.h; const ids = h.pages.map((p) => p.id);
  assert.deepStrictEqual(ids, H.IDS, x.id);
  h.pages.forEach((p) => {
    assert.ok(p.texte.trim().length > 40, x.id + '/' + p.id + ' écrite');
    if (p.fin) { assert.strictEqual(p.choix.length, 0); assert.ok(['bonne', 'drole', 'mauvaise'].includes(p.fin)); }
    else { assert.strictEqual(p.choix.length, 2); p.choix.forEach((c) => { assert.ok(c.texte.trim()); assert.ok(ids.includes(c.vers)); }); }
  });
  assert.strictEqual(h.pages.filter((p) => p.fin).length, 4, x.id + ' : quatre fins');
  assert.ok(new Set(h.pages.filter((p) => p.fin).map((p) => p.fin)).size >= 2, x.id + ' : des fins différentes');
  assert.strictEqual(h.pages.find((p) => p.id === 'a').titre, h.pages[0].choix[0].texte, 'le titre d’une page : le choix qui y mène');
});
console.log('histoires prêtes : ok');

// Le guide : une histoire neuve, des questions qui reprennent ses choix, des étapes faites ou non.
let h = H.nouvelle('');
assert.strictEqual(h.guide.etape, 0); assert.strictEqual(h.pages.length, 7);
assert.ok(!H.faite(h, H.ETAPES[0]));
h.pages[0].texte = 'Il était une fois.';
h.pages[0].choix[0].texte = 'Ouvrir la porte'; h.pages[0].choix[1].texte = 'Appeler à l’aide';
assert.ok(H.faite(h, H.ETAPES[0]) && H.faite(h, H.ETAPES[1]));
assert.strictEqual(H.question(h, H.ETAPES[2]), 'Si on choisit « Ouvrir la porte », que se passe-t-il ?');
assert.strictEqual(H.question(h, H.ETAPES[4]), 'Fin n°1 : si on choisit « … »…', 'un choix pas encore écrit');
H.majTitres(h); assert.strictEqual(h.pages.find((p) => p.id === 'b').titre, 'Appeler à l’aide');
assert.strictEqual(H.ETAPES.length, 10);
assert.deepStrictEqual([...new Set(H.ETAPES.map((e) => e.page))].sort(), H.IDS.slice().sort(), 'chaque page a sa question');
// Une copie d'une histoire prête : guidée, sans toucher l'original.
const c = H.nouvelle('Ma version', H.PRETES[0].h); c.pages[0].texte = 'changé';
assert.notStrictEqual(H.PRETES[0].h.pages[0].texte, 'changé'); assert.strictEqual(c.guide.etape, 0); assert.ok(H.faite(c, H.ETAPES[9]));
console.log('guide : ok');
