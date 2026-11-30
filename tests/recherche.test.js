// La recherche du menu Flocon : une enfant de 8-9 ans doit trouver son appli même très mal écrite.
//   node tests/recherche.test.js
const assert = require('assert');
const R = require('../app/lib/recherche');
const { RUBRIQUES } = require('../app/lib/catalogue');

// Les entrées du menu, comme dans l'interface : toutes les tuiles des rubriques, Minecraft, et celles du bureau.
const entrees = [];
const vues = new Set();
// « Mes dessins » (interne:galerie) passe devant à égalité, comme dans l'interface (bureau.js, rechercher).
RUBRIQUES.forEach((r) => r.tuiles.forEach((t) => { const cle = t.type + ':' + t.ref; if (!vues.has(cle)) { vues.add(cle); entrees.push({ cle, nom: t.nom, sous: t.sous, prio: cle === 'interne:galerie' ? -1 : 0 }); } }));
entrees.push({ cle: 'logiciel:minecraft', nom: 'Minecraft', sous: 'Édition Java, en solo' });
// « Mes jeux » : la catégorie « Je joue » elle-même (le menu s'ouvre dessus), devant une appli qui a « jeux » dans son nom.
entrees.push({ cle: 'cat:jeux', nom: 'Mes jeux', sous: 'Tous mes jeux', prio: -1 });
entrees.push({ cle: 'bureau:perso', nom: 'Personnaliser', sous: 'Compagnon, fond d’écran, couleur, autocollants' });
entrees.push({ cle: 'bureau:pensebete', nom: 'Pense-bête', sous: 'Une petite note sur mon bureau' });
entrees.push({ cle: 'bureau:corbeille', nom: 'Corbeille', sous: 'Ce que j’ai jeté' });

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
premier('dessain', 'interne:galerie'); premier('desin', 'interne:galerie'); premier('galerie', 'interne:galerie');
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

// Relecture : chacune doit donner le bon PREMIER résultat.
['revizion', 'révisions', 'revision', 'réviser', 'table de multiplication', 'leçon'].forEach((q) => premier(q, 'interne:revisions'));
['exposé', 'expozé'].forEach((q) => premier(q, 'interne:exposes'));
['ecrire', 'écrir', 'lettre'].forEach((q) => premier(q, 'interne:cahier'));
['jeu', 'jeux', 'jouer'].forEach((q) => premier(q, 'cat:jeux'));
['photo', 'foto', 'fotos'].forEach((q) => premier(q, 'interne:photos'));
['animasion', 'animation', 'dessin animé'].forEach((q) => premier(q, 'interne:animation'));
['tuxpeint', 'tuxpaint', 'tux'].forEach((q) => premier(q, 'logiciel:tuxpaint'));
['note', 'musique'].forEach((q) => premier(q, 'site:songmaker'));
// « écouté » : Mes livres audio (on y écoute) ; Ma radio sert à FABRIQUER une émission, Ma musique passe derrière.
premier('écouté', 'interne:livresAudio');
['3 d', '3d', 'troi d', 'trois d'].forEach((q) => premier(q, 'interne:cubes'));
['matématik', 'mathématiques', 'calcul mental'].forEach((q) => premier(q, 'site:calcul'));
['1 jour 1 actu', 'actu', 'actualité', 'info'].forEach((q) => premier(q, 'site:unjour'));
['stiker', 'sticker', 'autocollant'].forEach((q) => premier(q, 'bureau:perso'));
['word', 'traitement de texte'].forEach((q) => premier(q, 'logiciel:writer'));
premier('internet expliqué', 'site:vinz');
// Relecture : l'orthographe, imprimer, les livres audio, la clé USB.
['ortograf', 'ortografe', 'orthographe'].forEach((q) => {
  const r = R.chercher(q, entrees); const cles = r.apps.map((e) => e.cle);
  assert.ok(r.trouve, `« ${q} » : trouvé`);
  assert.ok(['site:dicoado', 'interne:fiches', 'interne:revisions'].includes(cles[0]), `« ${q} » : ${r.apps.slice(0, 3).map((e) => e.nom).join(', ')}`);
  ['site:dicoado', 'interne:fiches', 'interne:revisions'].forEach((k) => assert.ok(cles.includes(k), `« ${q} » propose ${nomDe(k)}`));
});
['imprimé', 'imprimer'].forEach((q) => { const r = R.chercher(q, entrees); assert.ok(r.apps.length && r.apps[0].cle !== 'interne:cubes', `« ${q} » : pas l’Atelier 3D en premier (${r.apps.slice(0, 3).map((e) => e.nom).join(', ')})`); });
premier('livraudio', 'interne:livresAudio');
['cle usb', 'clé usb'].forEach((q) => premier(q, 'interne:dossiers'));

// Regroupements et nouveaux noms : le nouveau nom, l'ancien et ses fautes retrouvent la même appli.
['dessiner', 'dessiné', 'desiner', 'peindre', 'pinceau'].forEach((q) => premier(q, 'interne:dessiner'));
['krita'].forEach((q) => premier(q, 'logiciel:krita'));
['mypaint', 'my paint'].forEach((q) => premier(q, 'logiciel:mypaint'));
['une idée d’activité', 'une idée', 'idée', 'idé', 'je m’ennuie', 'quoi faire'].forEach((q) => premier(q, 'interne:idee'));
['bricolage', 'bricolag', 'brikolage', 'mes mains', 'mé main'].forEach((q) => premier(q, 'interne:mains'));
['animer mes dessins', 'animer mes dessin', 'du papier à l’écran', 'du papié a lécran', 'papier'].forEach((q) => premier(q, 'projet:papier'));
['internet sans piège', 'internet sans piege', 'écrans malins', 'ecran malin', 'piège'].forEach((q) => premier(q, 'interne:ecrans'));
['dessin au quadrillage', 'au quadrillage', 'quadrillage', 'cadrillage', 'quadriage'].forEach((q) => premier(q, 'interne:quadrillage'));
// Coloriages et Dessin au quadrillage sont rangés dans « Dessiner » (regroupe: 'dessiner') : la recherche les ouvre
// toujours directement, fautes comprises.
['coloriage', 'coloriages', 'colorillage', 'coloriaje', 'kolorier', 'colorier', 'mandala'].forEach((q) => premier(q, 'interne:coloriages'));
['quadrillage', 'quadrilage', 'cadriage', 'kadrillage', 'quadriller', 'recopier un modèle'].forEach((q) => premier(q, 'interne:quadrillage'));
['coloriages', 'quadrillage'].forEach((q) => assert.ok(R.chercher(q, entrees).trouve, `« ${q} » : trouvé, pas seulement proposé`));
['créer un jeu', 'creer un jeu', 'mes jeux vidéo', 'jeu vidéo', 'makecode', 'arcade'].forEach((q) => premier(q, 'site:arcade'));
['mon livre', 'livret', 'en faire un livre'].forEach((q) => premier(q, 'projet:livre'));
['mon cahier', 'cahier', 'cahié'].forEach((q) => premier(q, 'interne:cahier'));
// Le menu en paragraphes : la section « Coder » de « Je crée » (Blockly Games devient « Apprendre pas à pas »).
['coder', 'codé', 'programmer', 'programé', 'scratch', 'scrach'].forEach((q) => premier(q, 'logiciel:scratch'));
['coder', 'codé', 'programmer'].forEach((q) => { const cles = R.chercher(q, entrees).apps.map((e) => e.cle); ['site:blockly', 'logiciel:scratch'].forEach((k) => assert.ok(cles.includes(k), `« ${q} » propose ${nomDe(k)}`)); });
['blockly', 'blocly', 'blockli', 'blockly games', 'apprendre pas à pas', 'aprendre pas a pas'].forEach((q) => premier(q, 'site:blockly'));
// « Dessin » (Tux Paint) devient « Dessin libre » : le nouveau nom, Tux Paint et leurs fautes le trouvent.
['dessin libre', 'desin libre', 'dessin libr', 'tux paint', 'tuxpaint'].forEach((q) => premier(q, 'logiciel:tuxpaint'));
assert.ok(R.chercher('dessin', entrees).apps.some((e) => e.cle === 'logiciel:tuxpaint'), '« dessin » propose Dessin libre');
// Les applis déplacées se trouvent toujours directement.
['journal', 'mon journal'].forEach((q) => premier(q, 'interne:journal'));
['école de l’ordi', 'ecole de lordi', 'souris'].forEach((q) => premier(q, 'interne:ecole'));
// La rubrique « Je regarde et j'écoute » : « photo », « musique », « film », « écouter », « regarder » trouvent ses applis.
const propose = (q, k) => { const r = R.chercher(q, entrees); assert.ok(r.trouve && r.apps.some((e) => e.cle === k), `« ${q} » propose ${nomDe(k)} : ${r.apps.slice(0, 5).map((e) => e.nom).join(', ')}`); };
['photo', 'photos', 'foto'].forEach((q) => premier(q, 'interne:photos'));
['musique', 'muzik', 'chanson', 'écouter', 'ecouté'].forEach((q) => propose(q, 'interne:musique'));
['film', 'films', 'filme', 'regarder'].forEach((q) => propose(q, 'interne:films'));
['regarder', 'regardé', 'regardé un film'].forEach((q) => premier(q, 'interne:films'));
['ma musique'].forEach((q) => propose(q, 'interne:musique'));
['mes films'].forEach((q) => propose(q, 'interne:films'));
// Toutes les applis du catalogue sont trouvées par leur nom exact, parmi les trois premières (Ma musique et Mes films
// passent volontairement derrière Mélodies et Mon film, voir RECULS).
RUBRIQUES.forEach((r) => r.tuiles.forEach((t) => { const r3 = R.chercher(t.nom, entrees); assert.ok(r3.trouve && r3.apps.slice(0, 3).some((e) => e.cle === t.type + ':' + t.ref), `« ${t.nom} » : ${r3.apps.slice(0, 3).map((e) => e.nom).join(', ')}`); }));

// Faux positifs : rien de « trouvé », seulement « Tu cherchais peut-être ».
['youtube', 'caca', 'fortnite'].forEach((q) => { const r = R.chercher(q, entrees); assert.strictEqual(r.trouve, false, `« ${q} » ne trouve rien`); assert.strictEqual(r.titre, 'Tu cherchais peut-être :'); assert.ok(r.apps.length <= 4); });
// Une requête courte ou une petite faute ne remonte pas tout le menu.
['bede', 'jouer', 'paint', 'note', 'co', 'jo', 'b', 'd'].forEach((q) => { const n = R.chercher(q, entrees).apps.length; assert.ok(n <= 12, `« ${q} » : ${n} résultats, c’est trop`); });
assert.ok(R.chercher('bede', entrees).apps.length <= 3, '« bede » : seulement la BD et ce qui en est très proche');
// La phonétique ne réduit jamais un mot sous trois lettres, en une seule passe des finales.
assert.strictEqual(R.phonetique('bede'), 'bed'); assert.strictEqual(R.phonetique('jouer'), 'jue'); assert.strictEqual(R.phonetique('note'), 'not');
assert.strictEqual(R.phonetique('journales'), 'jurnal');
// Classement : le nom passe devant un mot-clé, qui passe devant la description.
assert.strictEqual(R.chercher('réviser', entrees).apps[0].cle, 'interne:revisions', 'nom (Je révise) avant description (Mes fiches)');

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
