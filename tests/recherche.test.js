// La recherche du menu Flocon : une enfant de 8-9 ans doit trouver son appli même très mal écrite.
//   node tests/recherche.test.js
const assert = require('assert');
const R = require('../app/lib/recherche');
const { RUBRIQUES } = require('../app/lib/catalogue');

// Les entrées du menu, comme dans l'interface : toutes les tuiles des rubriques, Minecraft, et celles du bureau.
const entrees = [];
const vues = new Set();
RUBRIQUES.forEach((r) => r.tuiles.forEach((t) => { const cle = t.type + ':' + t.ref; if (!vues.has(cle)) { vues.add(cle); entrees.push({ cle, nom: t.nom, sous: t.sous }); } }));
entrees.push({ cle: 'logiciel:minecraft', nom: 'Minecraft', sous: 'Édition Java, en solo' });
entrees.push({ cle: 'bureau:perso', nom: 'Personnaliser', sous: 'Compagnon, fond d’écran, couleur, autocollants' });
entrees.push({ cle: 'bureau:pensebete', nom: 'Pense-bête', sous: 'Une petite note sur mon bureau' });
entrees.push({ cle: 'bureau:corbeille', nom: 'Corbeille', sous: 'Ce que j’ai jeté' });
entrees.push({ cle: 'bureau:dessins', nom: 'Mes dessins', sous: 'Mes dessins et mes créations', prio: -1 });

const nomDe = (cle) => entrees.find((e) => e.cle === cle).nom;
const echecs = [];
function premier(requete, cle) {
  const r = R.chercher(requete, entrees);
  const obtenu = r.apps[0] ? r.apps[0].cle : '(rien)';
  if (obtenu !== cle) echecs.push(`« ${requete} » : attendu ${nomDe(cle)}, obtenu ${r.apps.slice(0, 3).map((e) => e.nom).join(', ')}`);
  else assert.ok(r.trouve, `« ${requete} » : trouvé`);
}

// Normalisation et phonétique
assert.strictEqual(R.normaliser('Colorriage'), 'coloriage', 'lettres doublées réduites');
assert.strictEqual(R.normaliser('L’été-là'), 'l ete la', 'accents, apostrophes, tirets');
assert.strictEqual(R.phonetique('kolorillage'), R.phonetique('coloriages'), 'kolorillage = coloriages');
assert.strictEqual(R.phonetique('jurnal'), R.phonetique('journal'), 'jurnal = journal');
assert.strictEqual(R.phonetique('clavie'), R.phonetique('clavier'), 'clavié = clavier');
assert.strictEqual(R.phonetique('muzike'), R.phonetique('musique'), 'muzike = musique');
assert.strictEqual(R.phonetique('photo'), 'foto', 'ph → f');

// Les exemples du père
premier('kolorillage', 'interne:coloriages');
premier('coloriaj', 'interne:coloriages');
premier('colorriage', 'interne:coloriages');
premier('col', 'interne:coloriages');
premier('bédé', 'interne:bd'); premier('bede', 'interne:bd'); premier('bd', 'interne:bd');
premier('mincraf', 'logiciel:minecraft'); premier('maincraft', 'logiciel:minecraft');
premier('dessain', 'bureau:dessins'); premier('desin', 'bureau:dessins');
premier('muzike', 'site:songmaker'); premier('musik', 'site:songmaker');
premier('clavié', 'interne:clavier');
premier('jurnal', 'interne:journal'); premier('journale', 'interne:journal');
premier('poubel', 'bureau:corbeille');
premier('lego', 'interne:cubes'); premier('brik', 'interne:cubes');
premier('film', 'interne:animation'); premier('filme', 'interne:animation'); premier('vidéo', 'interne:animation');
premier('vikipedia', 'site:vikidia'); premier('wikipedia', 'site:vikidia');
// Et quelques autres, avec les mots d'une enfant
premier('manga', 'interne:bd');
premier('bande dessinée', 'interne:bd');
premier('ma bd', 'interne:bd');
premier('piano', 'site:songmaker');
premier('mandala', 'interne:coloriages');
premier('secret', 'interne:journal');
premier('encyclopedi', 'site:vikidia');
premier('tapé au clavié', 'interne:clavier');
premier('calculète', 'logiciel:calculatrice');

// Jamais « rien »
const rien = R.chercher('xqzwv', entrees);
assert.strictEqual(rien.trouve, false); assert.strictEqual(rien.apps.length, 4, 'les quatre plus proches'); assert.strictEqual(rien.titre, 'Tu cherchais peut-être :');
// Une faute : « Tu cherchais peut-être », un mot juste : « Résultats »
assert.strictEqual(R.chercher('kolorillage', entrees).titre, 'Tu cherchais peut-être :');
assert.strictEqual(R.chercher('Coloriages', entrees).titre, 'Résultats');

// Ses créations, à part
const creations = [{ titre: 'Les aventures de Moka' }, { titre: 'Le robot facteur' }, { titre: 'Lila heureuse' }];
const rc = R.chercher('avanture moka', entrees, creations);
assert.strictEqual(rc.creations[0].titre, 'Les aventures de Moka', 'création trouvée malgré la faute');
assert.strictEqual(R.chercher('robo', entrees, creations).creations[0].titre, 'Le robot facteur');
assert.strictEqual(R.chercher('kolorillage', entrees, creations).creations.length, 0, 'pas de création hors sujet');

if (echecs.length) { console.error(echecs.join('\n')); process.exit(1); }
console.log('Recherche : tous les exemples passent.');
