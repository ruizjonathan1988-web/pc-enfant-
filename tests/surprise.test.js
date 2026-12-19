'use strict';
// Lettre surprise (app/lib/surprise.js) : lecture du dossier du parent, dates, lettre A4.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const S = require('../app/lib/surprise');

const base = {
  id: 'essai', debut: '2026-12-01', fin: '2026-12-25', expediteur: 'La Fée des Dents', destinataires: 'Zoé',
  objet: 'Une petite <surprise>', lettre: ['Chère Zoé,', 'Ligne 1\nLigne 2'], signature: ['Bises,', 'La Fée'],
  ps: 'P.-S. Brosse-toi les dents.', pieceJointe: '1 dent', buee: 'Libère-moi !', panneaux: ['AIDE'],
  messageFin: 'Libérée !', messageEchec: 'Imprimante éteinte.'
};

// 1. Nettoyage : ce qui manque ou est faux rend la lettre inutilisable, les textes ont des valeurs par défaut.
{
  const s = S.normaliser(base);
  assert.ok(s, 'lettre valide');
  assert.deepStrictEqual(s.lettre, ['Chère Zoé,', 'Ligne 1\nLigne 2']);
  assert.strictEqual(s.titreNotification, 'Nouveau courrier !');
  assert.strictEqual(s.boutonImprimer, 'Imprimer');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { debut: '1er décembre' })), null, 'date illisible');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { fin: '2026-11-30' })), null, 'fin avant le début');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { lettre: [] })), null, 'pas de lettre');
  assert.strictEqual(S.normaliser(null), null);
  const sans = S.normaliser({ debut: '2026-12-01', fin: '2026-12-02', lettre: 'Bonjour' });
  assert.strictEqual(sans.messageEchec, S.DEFAUTS.messageEchec);
  assert.strictEqual(sans.id, 'surprise-2026-12-01');
  assert.strictEqual(sans.attente, 1, 'notification presque tout de suite par défaut');
  assert.strictEqual(sans.libererSansImprimante, false, 'par défaut, il faut une vraie impression');
  assert.strictEqual(sans.dureeSortie, 4); assert.strictEqual(sans.cri, '');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { dureeSortie: 25, cri: 'Au secours !' })).dureeSortie, 25);
  assert.strictEqual(S.normaliser(Object.assign({}, base, { dureeSortie: 500 })).dureeSortie, 90, 'au plus 90 s');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { libererSansImprimante: true })).libererSansImprimante, true);
  assert.strictEqual(S.normaliser(Object.assign({}, base, { libererSansImprimante: 'oui' })).libererSansImprimante, false, 'seulement true');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { attente: 30 })).attente, 30);
  assert.strictEqual(S.normaliser(Object.assign({}, base, { attente: 99999 })).attente, 600, 'au plus 10 minutes');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { attente: 'n’importe quoi' })).attente, 1);
  assert.strictEqual(sans.reparation, null, 'pas de réparation par défaut');
  assert.strictEqual(sans.liberation, true, 'par défaut, le jeu des personnages coincés');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { liberation: false })).liberation, false, 'lettre simple');
  assert.strictEqual(S.normaliser(Object.assign({}, base, { liberation: 'non' })).liberation, true, 'seulement false coupe le jeu');
  const rep = S.normaliser(Object.assign({}, base, { reparation: { id: 'accents', titre: 'Mise à jour', texte: 'Je remets les lettres.', fin: 'Réparé !' } })).reparation;
  assert.deepStrictEqual(rep, { id: 'accents', titre: 'Mise à jour', texte: 'Je remets les lettres.', fin: 'Réparé !' });
  assert.strictEqual(S.normaliser(Object.assign({}, base, { reparation: { titre: 'sans id' } })).reparation, null, 'une réparation a besoin d’un id');
  console.log('nettoyage : ok');
}

// 2. Dates : bornes comprises, heure locale ; rien avant, rien après.
{
  const s = S.normaliser(base);
  assert.strictEqual(S.active(s, new Date(2026, 10, 30, 23, 59)), false, 'la veille');
  assert.strictEqual(S.active(s, new Date(2026, 11, 1, 0, 1)), true, 'le premier jour');
  assert.strictEqual(S.active(s, new Date(2026, 11, 25, 23, 59)), true, 'le dernier jour');
  assert.strictEqual(S.active(s, new Date(2026, 11, 26, 0, 0)), false, 'le lendemain');
  assert.strictEqual(S.active(null, new Date()), false);
  console.log('dates : ok');
}

// 3. Dossier : celui du prénom d'abord, puis du compte, puis « tous » ; noms dangereux ignorés.
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'surprise-'));
  const ecrire = (n, o) => { fs.mkdirSync(path.join(d, n), { recursive: true }); fs.writeFileSync(path.join(d, n, 'surprise.json'), JSON.stringify(o)); };
  const lire = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return def; } };
  assert.strictEqual(S.charger(d, 'Zoé', 'zoe', lire), null, 'rien de déposé');
  ecrire('tous', Object.assign({}, base, { objet: 'Pour tous' }));
  assert.strictEqual(S.charger(d, 'Zoé', 'zoe', lire).objet, 'Pour tous');
  ecrire('zoe', Object.assign({}, base, { objet: 'Par le compte' }));
  assert.strictEqual(S.charger(d, 'Zoé', 'zoe', lire).objet, 'Par le compte');
  ecrire('Zoé', Object.assign({}, base, { objet: 'Par le prénom' }));
  const s = S.charger(d, 'Zoé', 'zoe', lire);
  assert.strictEqual(s.objet, 'Par le prénom');
  assert.strictEqual(s.video, null, 'pas de vidéo');
  fs.writeFileSync(path.join(d, 'Zoé', 'video.mp4'), 'x');
  assert.strictEqual(S.charger(d, 'Zoé', 'zoe', lire).video, path.join(d, 'Zoé', 'video.mp4'));
  assert.strictEqual(S.dossierPour(d, '..', '../tous'), path.join(d, 'tous'), 'un nom avec « .. » ne sort pas du dossier');
  fs.writeFileSync(path.join(d, 'Zoé', 'surprise.json'), '{ cassé');
  assert.strictEqual(S.charger(d, 'Zoé', 'zoe', lire), null, 'json cassé : rien, sans planter');
  fs.rmSync(d, { recursive: true, force: true });
  console.log('dossier : ok');
}

// 4. Lettre A4 : la lettre complète, échappée, sans la pièce jointe ni la buée.
{
  const s = S.normaliser(base);
  const h = S.lettreA4(s, 'data:font/woff2;base64,AAAA');
  assert.ok(h.includes('size:A4'));
  assert.ok(h.includes('Une petite &lt;surprise&gt;') && !h.includes('<surprise>'), 'texte échappé');
  assert.ok(h.includes('Ligne 1<br>Ligne 2'), 'retours à la ligne gardés');
  assert.ok(h.includes('La Fée') && h.includes('P.-S. Brosse-toi les dents.'));
  assert.ok(!h.includes('Libère-moi') && !h.includes('AIDE') && !h.includes('1 dent'), 'ni buée, ni pancartes, ni pièce jointe');
  assert.ok(h.includes('"Lettre Cursive"'), 'police nommée entre guillemets (pas le mot-clé cursive)');
  console.log('lettre A4 : ok');
}

// 5. Imprimantes sans papier : traitées comme une imprimante absente.
{
  ['Microsoft Print to PDF', 'Microsoft XPS Document Writer', 'OneNote (Desktop)', 'Fax', 'PDF24', '', null].forEach((n) => assert.ok(S.imprimanteVirtuelle(n), 'virtuelle : ' + n));
  ['HP DeskJet 2700 series', 'Canon TS5100 series', 'EPSON ET-2810 Series', 'Brother HL-L2350DW'].forEach((n) => assert.ok(!S.imprimanteVirtuelle(n), 'vraie : ' + n));
  const pdf = { name: 'Microsoft Print to PDF', isDefault: true }, hp = { name: 'HP DeskJet 2700 series', isDefault: false }, canon = { name: 'Canon TS5100', isDefault: false };
  assert.strictEqual(S.choisirImprimante([pdf, hp, canon]), hp, 'défaut virtuelle : la première vraie');
  assert.strictEqual(S.choisirImprimante([pdf, hp, Object.assign({}, canon, { isDefault: true })]).name, 'Canon TS5100', 'la vraie par défaut d’abord');
  assert.strictEqual(S.choisirImprimante([pdf, { name: 'OneNote (Desktop)' }]), null, 'que des virtuelles : aucune');
  assert.strictEqual(S.choisirImprimante([]), null);
  // Le PC de Jon : Adobe PDF, une vieille D810 sur LPT1, la HP en Wi-Fi, Print to PDF (par défaut), OneNote.
  const pc = [{ name: 'Adobe PDF' }, { name: 'D810' }, { name: 'HP6FCD96 (HP ENVY 4500 series)' }, { name: 'Microsoft Print to PDF', isDefault: true }, { name: 'OneNote (Desktop)' }];
  assert.ok(S.imprimanteVirtuelle('Adobe PDF'));
  assert.strictEqual(S.choisirImprimante(pc).name, 'HP6FCD96 (HP ENVY 4500 series)', 'la marque connue passe devant la D810');
  assert.strictEqual(S.choisirImprimante(pc, 'HP ENVY').name, 'HP6FCD96 (HP ENVY 4500 series)', 'imprimante choisie par le parent');
  assert.strictEqual(S.choisirImprimante(pc, 'D810').name, 'D810');
  assert.strictEqual(S.choisirImprimante(pc, 'introuvable').name, 'HP6FCD96 (HP ENVY 4500 series)', 'nom inconnu : on retombe sur le choix automatique');
  console.log('imprimantes : ok');
}

// Lettre simple (liberation: false) : la photo du dossier est trouvée, et imprimée sous la lettre (jamais avec le jeu).
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'flocon-surprise-simple-'));
  fs.mkdirSync(path.join(d, 'Zoé'));
  fs.writeFileSync(path.join(d, 'Zoé', 'surprise.json'), JSON.stringify(Object.assign({}, base, { liberation: false })));
  const lire = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.strictEqual(S.charger(d, 'Zoé', 'zoe', lire).image, null, 'pas de photo déposée');
  fs.writeFileSync(path.join(d, 'Zoé', 'image.png'), 'x');
  const s = S.charger(d, 'Zoé', 'zoe', lire);
  assert.ok(s.image && s.image.endsWith('image.png'), 'la photo est trouvée');
  assert.strictEqual(s.liberation, false);
  const img = 'data:image/png;base64,AAAA';
  assert.ok(S.lettreA4(s, 'data:font/woff2;base64,', img).includes('<img src="' + img), 'photo imprimée sous la lettre');
  assert.ok(!S.lettreA4(S.normaliser(base), 'data:font/woff2;base64,', img).includes('<img'), 'jamais avec le jeu de libération');
  assert.ok(!S.lettreA4(s, 'data:font/woff2;base64,', 'file:///C:/x.png').includes('<img'), 'seulement une image en data URL');
  fs.rmSync(d, { recursive: true, force: true });
}
console.log('surprise (lettre simple) : ok');
