'use strict';
// Joue le téléphone du parent contre le vrai serveur installé (tâche « Flocon Parent »).
//   node telephone.js <compte> <code>
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const B = 'http://localhost:4747';
const [, , compte, code] = process.argv;
const EXE = path.join(process.env.ProgramFiles, 'Flocon', 'Flocon.exe');
const GARDIEN = path.join(process.env.ProgramFiles, 'Flocon', 'resources', 'app', 'gardien.js');
const ETAT = path.join(process.env.ProgramData, 'Flocon', 'enfants', compte.toLowerCase(), 'etat.json');
const lire = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const post = (u, corps, jeton) => fetch(B + u, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, jeton ? { Authorization: 'Bearer ' + jeton } : {}), body: JSON.stringify(corps) });

(async () => {
  let page;
  for (let i = 0; i < 30; i++) { try { page = await fetch(B + '/'); break; } catch (e) { await new Promise((r) => setTimeout(r, 2000)); } }
  assert.ok(page && page.ok, 'le serveur répond');
  assert.ok((await page.text()).includes('Flocon · Parent'), 'la page du téléphone');
  assert.strictEqual((await fetch(B + '/api/etat')).status, 401, 'rien sans connexion');
  const faux = await post('/api/connexion', { pin: '0000' });
  assert.strictEqual(faux.status, 401, 'code faux refusé');
  const ok = await (await post('/api/connexion', { pin: code })).json();
  assert.ok(ok.jeton, 'connexion avec le bon code');
  const etat = await (await fetch(B + '/api/etat', { headers: { Authorization: 'Bearer ' + ok.jeton } })).json();
  const e = etat.enfants.find((x) => x.compte === compte);
  assert.ok(e && typeof e.jetonsRestants === 'number', 'la tirelire de ' + compte + ' est visible');
  const avant = lire(ETAT).jetonsRestants;
  assert.ok((await post('/api/action', { compte, action: 'ajouter', valeur: 2 }, ok.jeton)).ok, 'ajout de jetons accepté');
  execFileSync(EXE, [GARDIEN], { env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }) });
  assert.strictEqual(lire(ETAT).jetonsRestants, avant + 2, 'le gardien a ajouté les 2 jetons');
  // Le courrier : une lettre qu'elle a écrite (copie dans sa boîte), la réponse du téléphone déposée là où elle ne peut que lire.
  const DOSSIER = path.join(process.env.ProgramData, 'Flocon');
  const COPIE = path.join(DOSSIER, 'boite', compte.toLowerCase(), 'courrier.json');
  const REPONSES = path.join(DOSSIER, 'enfants', compte.toLowerCase(), 'reponses.json');
  fs.writeFileSync(COPIE, JSON.stringify({ version: 1, le: new Date().toISOString(), lettres: [{ id: 'lettre-robot', de: compte, a: 'Père Noël, Pôle Nord', objet: 'Ma liste', texte: ['Cher Père Noël,', 'Un vélo rouge.'], le: new Date().toISOString(), reponse: null }] }));
  const courrier = await (await fetch(B + '/api/courrier', { headers: { Authorization: 'Bearer ' + ok.jeton } })).json();
  const ses = courrier.enfants.find((x) => x.compte === compte);
  assert.ok(ses && ses.lettres.length === 1 && ses.lettres[0].texte.includes('Un vélo rouge.'), 'ses lettres sont lisibles au téléphone');
  assert.strictEqual((await post('/api/courrier', { compte, id: 'inconnue', texte: 'x', signe: 'y' }, ok.jeton)).status, 404, 'pas de réponse à une lettre inconnue');
  assert.ok((await (await post('/api/courrier', { compte, id: 'lettre-robot', texte: 'Chère ' + compte + ',\n\nC’est noté !', signe: 'Père Noël' }, ok.jeton)).json()).ok, 'réponse acceptée');
  const dep = lire(REPONSES);
  assert.ok(dep.length >= 1 && dep[dep.length - 1].repondA === 'lettre-robot' && dep[dep.length - 1].de === 'Père Noël', 'réponse déposée pour sa prochaine session');
  const att = (await (await fetch(B + '/api/courrier', { headers: { Authorization: 'Bearer ' + ok.jeton } })).json()).enfants.find((x) => x.compte === compte).lettres[0].reponse;
  assert.ok(att && att.arrivee === false, 'le téléphone montre la réponse en attente');
  fs.rmSync(REPONSES, { force: true }); fs.rmSync(COPIE, { force: true });
  // « Montrer à Papa » par le téléphone.
  const MCOPIE = path.join(DOSSIER, 'boite', compte.toLowerCase(), 'montrer.json');
  const MREP = path.join(DOSSIER, 'enfants', compte.toLowerCase(), 'montrer-reponses.json');
  fs.writeFileSync(MCOPIE, JSON.stringify({ version: 1, signature: 'Papa', montrees: [{ cle: 'creations:robot', titre: 'Mon robot', genre: 'Dessin', le: new Date().toISOString(), mot: 'Il marche tout seul', vignette: 'data:image/jpeg;base64,AAAA', reponse: null }] }));
  const vu = (await (await fetch(B + '/api/montrer', { headers: { Authorization: 'Bearer ' + ok.jeton } })).json()).enfants.find((x) => x.compte === compte);
  assert.ok(vu && vu.montrees[0].mot === 'Il marche tout seul' && vu.montrees[0].vignette, 'sa création et son mot au téléphone');
  assert.strictEqual((await post('/api/montrer', { compte, cle: 'autre', texte: 'x' }, ok.jeton)).status, 404, 'pas de réponse à une création inconnue');
  assert.ok((await (await post('/api/montrer', { compte, cle: 'creations:robot', texte: 'Il va où ?' }, ok.jeton)).json()).ok, 'réponse acceptée');
  const mdep = lire(MREP); assert.ok(mdep.pop().signe === 'Papa', 'signée comme dans l’Espace parent');
  fs.rmSync(MCOPIE, { force: true }); fs.rmSync(MREP, { force: true });
  for (let i = 0; i < 5; i++) await post('/api/connexion', { pin: '9999' });
  assert.strictEqual((await post('/api/connexion', { pin: code })).status, 429, 'bloqué après cinq codes faux, même avec le bon');
  console.log('téléphone : ok');
})().catch((e) => { console.error('ÉCHEC téléphone : ' + e.message); process.exit(1); });
