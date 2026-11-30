// Le menu en paragraphes : chaque appli du catalogue est rangée dans une section de sa rubrique, une seule fois.
//   node tests/sections.test.js
const assert = require('assert');
const { RUBRIQUES, SECTIONS_MENU } = require('../app/lib/catalogue');

const cles = new Set(); RUBRIQUES.forEach((r) => r.tuiles.forEach((t) => cles.add(t.type + ':' + t.ref)));
// Celles qui ne sont pas des tuiles du catalogue : Minecraft (rubrique des jeux) et les tuiles du bureau (bureau.js).
['logiciel:minecraft', 'bureau:perso', 'bureau:pensebete', 'bureau:corbeille'].forEach((k) => cles.add(k));
const rangees = new Map();
Object.entries(SECTIONS_MENU).forEach(([cat, l]) => l.forEach((s) => s.tuiles.forEach((k) => {
  assert.ok(cles.has(k), `${k} (section « ${s.titre} ») existe dans le catalogue`);
  assert.ok(!rangees.has(k), `${k} rangée deux fois (${rangees.get(k)} et ${cat})`);
  rangees.set(k, cat);
})));
// Toutes les tuiles du menu sont rangées (sauf les regroupées, hors du menu : la porte « Dessiner », Mon livre).
RUBRIQUES.forEach((r) => r.tuiles.filter((t) => !t.regroupe).forEach((t) => { const k = t.type + ':' + t.ref; if (r.id !== 'lire') assert.ok(rangees.has(k), `${t.nom} est dans une section`); }));
// La décision de Jon : ce qui est dans chaque section de « Je crée », et les déplacements.
const sec = (cat, titre) => (SECTIONS_MENU[cat].find((s) => s.titre === titre) || { tuiles: [] }).tuiles;
assert.deepStrictEqual(SECTIONS_MENU.creer[0].tuiles, ['interne:idee'], '« Une idée d’activité » en haut de « Je crée »');
['interne:coloriages', 'logiciel:tuxpaint', 'logiciel:mypaint', 'logiciel:krita', 'interne:quadrillage', 'interne:galerie'].forEach((k) => assert.ok(sec('creer', 'Dessiner').includes(k), k + ' dans Dessiner'));
assert.ok(!rangees.has('interne:dessiner'), 'la porte « Dessiner » n’est plus dans le menu');
assert.deepStrictEqual(sec('creer', 'Coder'), ['site:blockly', 'logiciel:scratch', 'site:arcade']);
assert.strictEqual(SECTIONS_MENU.creer.find((s) => s.titre === 'Coder').sous, 'Inventer des jeux et des animations');
const tuile = (k) => RUBRIQUES.flatMap((r) => r.tuiles.map((t) => [r.id, t])).find(([, t]) => t.type + ':' + t.ref === k);
assert.strictEqual(tuile('site:blockly')[0], 'creer', 'Blockly quitte « J’apprends »'); assert.strictEqual(tuile('site:blockly')[1].nom, 'Apprendre pas à pas');
assert.strictEqual(tuile('logiciel:tuxpaint')[1].nom, 'Dessin libre');
assert.strictEqual(tuile('interne:journal')[0], 'ecrire', 'Mon journal dans « J’écris »');
assert.strictEqual(tuile('interne:ecole')[0], 'apprendre', 'L’école de l’ordi dans « J’apprends »');
assert.ok(sec('apprendre', 'Apprendre l’ordinateur').includes('interne:ecole'));
assert.ok(sec('jeux', 'Photos et musique').includes('interne:photos') && !sec('creer', 'Faire un film').includes('interne:photos'), 'Mes photos dans « Photos et musique »');
console.log('Sections du menu : ' + rangees.size + ' applis rangées, chacune une fois.');
