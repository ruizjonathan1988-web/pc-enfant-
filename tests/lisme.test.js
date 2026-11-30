// « Lis-moi » : découpage en phrases et en mots, choix de la voix (seulement française et installée sur le PC).
//   node tests/lisme.test.js
const assert = require('assert');
const T = require('../app/ui/lisme.js');

const textes = (l) => l.map((x) => x.texte);

// Phrases : . ! ? … et retours à la ligne ; positions exactes dans le texte d'origine (pour le surlignage).
const t1 = 'Bonjour ! Il était une fois M. Renard. « Tu viens ? » dit-il.\nLe prix : 3.5 euros… Fin';
const p1 = T.phrases(t1);
assert.deepStrictEqual(textes(p1), ['Bonjour !', 'Il était une fois M. Renard.', '« Tu viens ? » dit-il.', 'Le prix : 3.5 euros…', 'Fin']);
p1.forEach((p) => assert.strictEqual(t1.slice(p.debut, p.fin), p.texte, 'position exacte de « ' + p.texte + ' »'));
assert.deepStrictEqual(textes(T.phrases('Quoi ?! Non... Si.')), ['Quoi ?!', 'Non...', 'Si.'], 'ponctuation répétée');
assert.deepStrictEqual(textes(T.phrases('  \n ... \n')), [], 'pas de phrase sans mots');
assert.deepStrictEqual(textes(T.phrases('')), []);
assert.deepStrictEqual(textes(T.phrases('il est parti. il revient')), ['il est parti.', 'il revient'], 'même sans majuscule (textes d’enfants)');
assert.deepStrictEqual(textes(T.phrases('Va sur www.exemple.fr pour voir.')), ['Va sur www.exemple.fr pour voir.'], 'un point collé ne coupe pas');

// Mots : apostrophes et traits d'union gardés dans le mot, ponctuation et émojis à part.
assert.deepStrictEqual(textes(T.mots("L'été-là, aujourd’hui 12 ans !")), ["L'été-là", 'aujourd’hui', '12', 'ans']);
const t2 = 'Le chat dort.'; const m2 = T.mots(t2);
m2.forEach((m) => assert.strictEqual(t2.slice(m.debut, m.fin), m.texte));

// Le mot lu à partir de l'index donné par la voix (début du mot, ou l'espace juste avant).
assert.strictEqual(T.motA(m2, 0).texte, 'Le');
assert.strictEqual(T.motA(m2, 3).texte, 'chat', 'espace avant « chat »');
assert.strictEqual(T.motA(m2, 4).texte, 'chat');
assert.strictEqual(T.motA(m2, 9).texte, 'dort');
assert.strictEqual(T.motA(m2, 13), null, 'après le dernier mot');

// Émojis remplacés par des espaces de même longueur : les positions ne bougent pas.
const e = 'Bravo 🎉 Léa ❄️ !';
assert.strictEqual(T.sansEmojis(e).length, e.length);
assert.ok(!/🎉|❄/u.test(T.sansEmojis(e)));
assert.deepStrictEqual(textes(T.mots(T.sansEmojis(e))), ['Bravo', 'Léa']);

// Voix : seulement françaises ET locales (rien ne sort du PC). Aucune : null (message pour l'adulte, pas d'erreur).
const v = (name, lang, local, def) => ({ name, lang, localService: local, default: !!def });
const voix = [v('Google français', 'fr-FR', false), v('Microsoft Zira', 'en-US', true, true), v('Microsoft Claude', 'fr-CA', true), v('Microsoft Hortense', 'fr-FR', true), v('Microsoft Paul', 'fr-FR', true)];
assert.strictEqual(T.choisirVoix(voix).name, 'Microsoft Hortense', 'français de France, local');
assert.strictEqual(T.choisirVoix(voix, 'Microsoft Paul').name, 'Microsoft Paul', 'voix préférée');
assert.strictEqual(T.choisirVoix(voix, 'Google français').name, 'Microsoft Hortense', 'jamais une voix en ligne, même préférée');
assert.strictEqual(T.choisirVoix([v('Microsoft Claude', 'fr-CA', true)]).name, 'Microsoft Claude', 'un autre français si pas de fr-FR');
assert.strictEqual(T.choisirVoix([v('Google français', 'fr-FR', false), v('Zira', 'en-US', true)]), null, 'pas de voix française locale');
assert.strictEqual(T.choisirVoix([]), null);
assert.strictEqual(T.choisirVoix(undefined), null);
assert.ok(T.VITESSES.lent < T.VITESSES.normal);

console.log('lisme : ok');
