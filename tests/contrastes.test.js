// Contrastes du bureau (WCAG, texte normal : au moins 4,5:1). Les valeurs sont lues dans le code lui-même.
//   node tests/contrastes.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const bureau = fs.readFileSync(path.join(__dirname, '..', 'app', 'ui', 'bureau.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'ui', 'style.css'), 'utf8');

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Une couleur semi-transparente posée sur un fond.
const sur = (c, alpha, fond) => c.map((v, i) => Math.round(v * alpha + fond[i] * (1 - alpha)));
const BLANC = [255, 255, 255];
const echecs = [];
function verifier(nom, a, b) { const r = ratio(a, b); if (r < 4.5) echecs.push(`${nom} : ${r.toFixed(2)}:1`); return r; }
const trouver = (re, quoi) => { const m = css.match(re) || bureau.match(re); assert.ok(m, quoi + ' introuvable'); return m; };

// 1. Les teintes d'accent de Personnaliser : texte blanc sur l'accent, et accent sur la crème (et l'ivoire) du bureau.
const teintes = JSON.parse(trouver(/const TEINTES = (\[[^\]]+\])/, 'TEINTES')[1].replace(/'/g, '"'));
const creme = rgb(trouver(/--creme:(#[0-9A-Fa-f]{6})/, '--creme')[1]);
const ivoire = rgb(trouver(/--ivoire:(#[0-9A-Fa-f]{6})/, '--ivoire')[1]);
teintes.forEach((t) => { verifier(`blanc sur ${t}`, BLANC, rgb(t)); verifier(`${t} sur la crème`, rgb(t), creme); verifier(`${t} sur l’ivoire`, rgb(t), ivoire); });

// 2. L'étiquette des icônes (niveaux 1 et 2) : texte blanc sur sa pastille, même posée sur le blanc le plus clair.
const [, r, g, b, a] = trouver(/\.bureau-icones \.ico \.nom\{background:rgba\((\d+),(\d+),(\d+),([.\d]+)\)/, 'pastille des icônes').map(Number);
verifier('étiquette des icônes', BLANC, sur([r, g, b], a, BLANC));

// 3. Le badge « Nouveau » (menu et tuiles).
[...css.matchAll(/badge-nouveau\{[^}]*color:#fff;background:(#[0-9A-Fa-f]{6})/g)].forEach((m) => verifier('badge « Nouveau »', BLANC, rgb(m[1])));
assert.ok(/badge-nouveau\{[^}]*color:#fff;background:#/.test(css), 'badge « Nouveau » sur une couleur opaque');

// 4. Le pense-bête : son titre et sa croix, sur les trois couleurs de papier.
const titre = rgb(trouver(/\.postit h5\{[^}]*color:(#[0-9A-Fa-f]{6})/, 'titre du pense-bête')[1]);
const croix = rgb(trouver(/\.postit h5 button\{[^}]*color:(#[0-9A-Fa-f]{6})/, 'croix du pense-bête')[1]);
const papiers = [trouver(/\.postit\{[^}]*background:(#[0-9A-Fa-f]{6})/, 'papier jaune')[1], trouver(/\.postit\.rose\{background:(#[0-9A-Fa-f]{6})/, 'papier rose')[1], trouver(/\.postit\.vert\{background:(#[0-9A-Fa-f]{6})/, 'papier vert')[1]];
papiers.forEach((p) => { verifier(`titre du pense-bête sur ${p}`, titre, rgb(p)); verifier(`croix du pense-bête sur ${p}`, croix, rgb(p)); });
// La croix : une vraie cible pour un doigt ou une souris d'enfant.
const [, lc, hc] = trouver(/\.postit h5 button\{[^}]*width:(\d+)px;height:(\d+)px/, 'taille de la croix').map(Number);
assert.ok(lc >= 40 && hc >= 40, `croix du pense-bête ≥ 40 px (${lc}×${hc})`);

// 5. Les titres des sections du menu en paragraphes : la couleur de chaque rubrique, sur le fond du menu et sur la crème.
const fondMenu = trouver(/\.menu\{[^}]*background:rgba\((\d+),(\d+),(\d+),([.\d]+)\)/, 'fond du menu').slice(1).map(Number);
const couleursCats = Object.values(JSON.parse(trouver(/const COULEURS_CATS = (\{[^}]+\})/, 'COULEURS_CATS')[1].replace(/'/g, '"').replace(/(\w+):/g, '"$1":')));
assert.ok(couleursCats.length >= 7, 'une couleur par rubrique');
couleursCats.forEach((c) => { verifier(`titre de section ${c} sur le menu`, rgb(c), sur(fondMenu.slice(0, 3), fondMenu[3], creme)); verifier(`titre de section ${c} sur la crème`, rgb(c), creme); });

if (echecs.length) { console.error('Contrastes insuffisants (≥ 4,5:1 demandé) :\n' + echecs.join('\n')); process.exit(1); }
console.log('Contrastes : ' + (teintes.length * 3 + 1 + 6 + 1 + couleursCats.length * 2) + ' vérifications, toutes ≥ 4,5:1.');
