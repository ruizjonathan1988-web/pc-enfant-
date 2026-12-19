'use strict';
// Le robot : pilote la vraie fenêtre de Flocon comme le ferait un enfant, et vérifie à chaque geste
// ce que le gardien en a fait. Lancé sur la machine de test Windows, après l'installation de Nina et de Test.
//   node interface.js <dossier des captures>
const { _electron: electron } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');
const { execFileSync } = require('child_process');

const EXE = path.join(process.env.ProgramFiles, 'Flocon', 'Flocon.exe');
const GARDIEN = path.join(process.env.ProgramFiles, 'Flocon', 'resources', 'app', 'gardien.js');
const BASE = path.join(process.env.ProgramData, 'Flocon');
const CAPTURES = process.argv[2] || path.join(__dirname, 'captures');
const COMPTE = 'Test';
fs.mkdirSync(CAPTURES, { recursive: true });

const lire = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const config = () => lire(path.join(BASE, 'config.json'));
const enfant = (compte) => config().enfants.find((e) => e.compte.toLowerCase() === compte.toLowerCase());
const etat = () => lire(path.join(BASE, 'enfants', 'test', 'etat.json'));
const demande = () => lire(path.join(BASE, 'boite', 'test', 'demande.json'));
const boiteTest = () => lire(path.join(os.homedir(), 'Documents', 'Mes carnets', 'courrier.json'));
// Le texte du document Word (word/document.xml) d'un .docx fabriqué par Flocon.
function texteDocx(f) {
  const b = fs.readFileSync(f); let i = 0;
  while (b.readUInt32LE(i) === 0x04034b50) {
    const methode = b.readUInt16LE(i + 8), taille = b.readUInt32LE(i + 18), n = b.readUInt16LE(i + 26), x = b.readUInt16LE(i + 28);
    const nom = b.slice(i + 30, i + 30 + n).toString(); const debut = i + 30 + n + x; const donnees = b.slice(debut, debut + taille);
    if (nom === 'word/document.xml') return (methode === 8 ? require('zlib').inflateRawSync(donnees) : donnees).toString();
    i = debut + taille;
  }
  throw new Error('word/document.xml introuvable');
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Un tic du gardien, tout de suite (le vrai tourne chaque minute sous SYSTEM).
function tic() { execFileSync(EXE, [GARDIEN], { env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }), windowsHide: true }); }

const resultats = [];
let page, appli, numero = 0, erreursPage = [];
async function etape(nom, fn) {
  process.stdout.write('  ' + nom + ' … ');
  try {
    await fn();
    resultats.push({ nom, ok: true }); console.log('ok');
  } catch (e) {
    resultats.push({ nom, ok: false, detail: e.message.split('\n')[0] }); console.log('ÉCHEC : ' + e.message.split('\n')[0]);
    try { await page.screenshot({ path: path.join(CAPTURES, String(++numero).padStart(2, '0') + ' ÉCHEC ' + nom.replace(/[^\p{L}\p{N} '-]/gu, '') + '.png') }); } catch (e2) { /* rien */ }
    // Revenir au bureau pour que l'échec d'une étape ne fasse pas échouer les suivantes.
    try { await page.evaluate(() => { document.querySelectorAll('#film-dessin').forEach((z) => z.remove()); if (typeof fermerMenu === 'function') fermerMenu(); for (let k = 0; k < 6 && S.vue; k++) A.fermerVue(); }); await pause(300); } catch (e2) { /* rien */ }
    return;
  }
  try { await page.screenshot({ path: path.join(CAPTURES, String(++numero).padStart(2, '0') + ' ' + nom.replace(/[^\p{L}\p{N} '-]/gu, '') + '.png') }); } catch (e) { /* rien */ }
}
const docs = (d) => path.join(os.homedir(), 'Documents', d);
const creationsAvec = (re) => fs.readdirSync(docs('Mes créations')).filter((f) => re.test(f));
const clic = (sel) => page.locator(sel).first().click();
// Le bureau : les outils s'ouvrent par le menu Flocon (bouton flocon de la barre des tâches), rangés en catégories.
// « rubrique » choisit la catégorie (au niveau 3, le menu compact montre « Toutes les applis »), « tuile » clique
// sur la première appli dont le nom commence par ce texte (et la cherche dans « Tout » si elle est ailleurs).
const ouvrirMenuFlocon = async () => { if (!(await page.locator('#menu').count())) await clic('#demarrer'); await page.waitForSelector('#menu'); };
const CATEGORIES = { 'Tout': 'tout', 'Je crée': 'creer', 'J’écris': 'ecrire', 'Mes lectures': 'lire', 'Je lis': 'lire', 'Je découvre': 'decouvrir', 'J’apprends': 'apprendre', 'Mes jeux': 'jeux', 'Je joue': 'jeux', 'Je regarde et j’écoute': 'medias', 'Mes outils': 'outils' };
const carte = (texte) => page.locator('#m-apps [data-a="tuile"]').filter({ has: page.locator('.n', { hasText: new RegExp('^' + texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }) }).first();
// Le menu peut changer de forme entre le coup d'œil du robot et son clic : juste après un enregistrement de l'Espace
// parent qui change le niveau, sonder() (toutes les 15 s) voit le niveau appliqué par le gardien et redessine le menu
// ouvert ; au niveau 3 il devient compact et montre de lui-même « Toutes les applis » (menuHtml, bureau.js). Lire la
// forme du menu puis cliquer sur la catégorie « Tout » du niveau 2 attendait donc 30 s un bouton disparu (« Plages
// horaires »). Ici, le bouton est choisi dans le menu tel qu'il est au moment du clic : la catégorie (niveaux 1 et 2)
// ou « Toutes les applis » (menu compact) ; rien à cliquer si « fait » est déjà là.
async function montrerDansMenu(cat, fait) {
  const bouton = page.locator(`#menu:not(.compact) [data-a="menuCat"][data-id="${cat}"], #menu.compact #m-tous:not(.on)`).first();
  for (let essai = 1; ; essai++) {
    if (fait && (await fait.count())) return;
    await (fait ? bouton.or(fait).first() : bouton).waitFor();
    if (fait && (await fait.count())) return;
    try { await bouton.click({ timeout: 5000 }); return; } catch (e) { if (essai >= 3) throw e; } // redessiné pendant le clic : on regarde de nouveau
  }
}
async function tuile(texte) {
  await ouvrirMenuFlocon();
  await montrerDansMenu('tout', carte(texte));
  await carte(texte).click();
}
// « J'ai fini » : dans la barre des tâches au niveau 1, sinon dans le menu Flocon.
async function jaiFini() { if (!(await page.locator('[data-a="jaiFini"]:visible').count())) await ouvrirMenuFlocon(); await clic('[data-a="jaiFini"]:visible'); }
const profil = () => lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json'));
// Les fenêtres du bureau : celle d'un outil (data-k="interne:agenda"), l'explorateur (data-type="explo").
const fen = (k) => k === 'explo' ? '.fen[data-type="explo"]' : `.fen[data-k="${k}"]`;
async function fermerFenetre(k) { await clic(`${fen(k)} .fen-ctl [data-a="fermerOutil"]`); await page.waitForSelector(fen(k), { state: 'detached' }); }
const fenetresVisibles = () => page.locator('.fen:not(.cache)').count();
// Ce que le compagnon vient de dire (même s'il se tait : S.bulle est rempli quand même).
const bulle = (texte) => page.waitForFunction((t) => String(S.bulle || '').includes(t), texte, { timeout: 10000 });
const CORBEILLE = path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'Corbeille');
// Glisser à la souris (barre de titre, coin de la fenêtre).
async function glisser(sel, dx, dy, ox, oy) {
  // Une fenêtre qui vient de s'ouvrir grandit encore (animation) : on attend qu'elle soit à sa vraie taille.
  await page.waitForFunction(() => [...document.querySelectorAll('.fen')].every((e) => !e.getAnimations().length));
  const b = await page.locator(sel).first().boundingBox();
  const x = b.x + (ox === undefined ? 30 : ox), y = b.y + (oy === undefined ? b.height / 2 : oy);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 10 }); await page.mouse.up(); await pause(200);
}
// Mode découverte : les options avancées sont repliées derrière « Plus d'outils » ; le robot l'ouvre avant de s'en servir.
const plusOutils = async (cle) => { const b = page.locator(`[data-a="outilsPlus"][data-k="${cle}"]`).first(); await b.waitFor(); if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click(); await page.waitForSelector(`[data-a="outilsPlus"][data-k="${cle}"][aria-expanded="true"]`); };
// « Dessiner » est la porte du dessin : Colorier (Coloriages) et Reproduire un modèle (Dessin au quadrillage)
// s'ouvrent par sa carte, et la fenêtre « Dessiner » laisse la place à l'outil. Le menu montre ses outils à plat (section
// « Dessiner » de « Je crée ») : la porte s'ouvre par la recherche, comme une enfant qui tape « dessiner ».
async function porteDessiner() {
  await ouvrirMenuFlocon(); await page.fill('#q', 'dessiner');
  await clic('#m-apps .app.premier[data-k="interne:dessiner"]');
  await page.waitForSelector('.dessiner .dessiner-cartes');
}
async function parDessiner(carte, ref) {
  await porteDessiner();
  await clic(`.dessiner [data-a="dessinerOuvrir"][data-carte="${carte}"]`);
  await page.waitForFunction((r) => S.vue && S.vue.ref === r, ref);
  assert.strictEqual(await page.locator('.fen[data-k="interne:dessiner"]').count(), 0, '« Dessiner » s’efface devant l’outil choisi');
}
async function rubrique(texte) {
  if (texte === 'Mon style') { await tuile('Personnaliser'); await page.waitForSelector('[data-a="espaceParent"]'); return; } // l'ancien « Mon style » est dans Personnaliser
  await ouvrirMenuFlocon();
  await montrerDansMenu(CATEGORIES[texte], page.locator('#menu.compact #m-tous.on'));
}
// Une erreur JavaScript de la page, avec le début de sa pile (fichier et ligne) pour la retrouver.
function noterErreur(e) { erreursPage.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 4).map((l) => l.trim()).join(' < ')); }
// Revenir en arrière dans un outil, ou le fermer : dans une fenêtre, un outil simple n'a plus son « ‹ » quand il
// fermerait l'outil (la barre de titre a déjà « Fermer », un seul retour) ; on clique alors sur « Fermer ».
async function retour() {
  const b = page.locator('[data-a="fermerVue"]:visible').first();
  if (await b.count()) { await b.click(); return; }
  await clic('.fen.active .fen-ctl [data-a="fermerOutil"]');
}
async function code(pin) { for (const k of pin) await clic(`[data-a="pin"][data-k="${k}"]`); }
async function dessiner(sel) {
  const b = await page.locator(sel).boundingBox();
  await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + 20 + i * (b.width - 40) / 10, b.y + b.height / 2 + (i % 2 ? 15 : -15));
  await page.mouse.up();
}
// Flocon n'accepte qu'une copie par compte : avant de relancer, plus aucune ne doit tourner (ni ses processus enfants).
async function toutFermer() {
  try { execFileSync('taskkill', ['/F', '/T', '/IM', 'Flocon.exe', '/FI', 'USERNAME eq ' + os.userInfo().username], { stdio: 'ignore' }); } catch (e) { /* aucune */ }
  for (let i = 0; i < 20; i++) {
    const l = execFileSync('tasklist', ['/FI', 'IMAGENAME eq Flocon.exe', '/FI', 'USERNAME eq ' + os.userInfo().username, '/NH'], { encoding: 'utf8' });
    if (!/Flocon\.exe/i.test(l)) return;
    await pause(500);
  }
}
async function lancer() {
  await toutFermer();
  appli = await electron.launch({ executablePath: EXE, env: Object.assign({}, process.env, { FLOCON_COMPTE: COMPTE, FLOCON_CAMERA_FACTICE: '1' }), timeout: 60000 });
  page = await appli.firstWindow();
  erreursPage = [];
  page.on('pageerror', noterErreur);
  await page.waitForSelector('.carte, .bureau-flocon', { timeout: 30000 });
}
async function fermer() { await toutFermer(); }
// kiosk : le plein écran verrouillé de Flocon (atelier, au revoir) = plein écran ET toujours au premier plan.
// (Sous Windows, isKiosk() vaut isFullScreen() : depuis que le bureau des niveaux 1 à 3 est en plein écran simple pour
// cacher la barre des tâches de Windows, c'est « toujours au premier plan » qui distingue le mode verrouillé.)
// plein : plein écran (barre des tâches de Windows rangée derrière) ; dessus : toujours au premier plan.
const fenetre = () => appli.evaluate(({ BrowserWindow, screen }) => { const w = BrowserWindow.getAllWindows()[0]; return { kiosk: w.isKiosk() && w.isAlwaysOnTop(), plein: w.isFullScreen(), dessus: w.isAlwaysOnTop(), b: w.getBounds(), zone: screen.getPrimaryDisplay().workArea, ecran: screen.getPrimaryDisplay().bounds }; });
// La fenêtre au bureau suit le niveau : niveaux 1 à 3, tout l'écran (barre de Windows cachée derrière Flocon) ;
// niveau 4, la zone de travail (barre de Windows visible). Jamais « toujours au premier plan » au bureau.
const couvreEcran = (f) => !f.kiosk && !f.dessus && f.plein && f.b.width >= f.ecran.width && f.b.height >= f.ecran.height;
const zoneDeTravail = (f) => !f.kiosk && !f.dessus && !f.plein && JSON.stringify(f.b) === JSON.stringify(f.zone);
async function attendreFenetre(ok, quoi) { let f; for (let i = 0; i < 60; i++) { f = await fenetre(); if (ok(f)) return f; await pause(500); } throw new Error(quoi + ' : ' + JSON.stringify(f)); }

(async () => {
  // Point de départ : Test n'a jamais ouvert Flocon.
  try { fs.rmSync(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon'), { recursive: true, force: true }); } catch (e) { /* rien */ }
  tic();
  const jetonsAvant = etat().jetonsRestants;
  await lancer();

  await etape('Atelier : bienvenue', async () => { await page.waitForSelector('text=Bonjour'); const f = await fenetre(); assert.ok(f.kiosk, 'plein écran pendant l’atelier'); assert.ok(f.b.width >= f.ecran.width && f.b.height >= f.ecran.height, `la fenêtre doit couvrir l’écran : ${JSON.stringify(f.b)} pour ${JSON.stringify(f.ecran)}`); await clic('[data-a="atelierSuiv"]'); });
  await etape('Atelier : prénom', async () => { await page.fill('#in-prenom', 'Testine'); await clic('[data-a="atelierSuiv"]'); });
  await etape('Atelier : compagnon', async () => {
    const n = await page.locator('[data-a="choisirCompa"]').count();
    assert.strictEqual(n, 14, '14 compagnons proposés (' + n + ')');
    await clic('[data-a="choisirCompa"][data-id="renardpolaire"]');
    assert.strictEqual(await page.inputValue('[data-in="nomCompa"]'), 'Givre', 'le renard polaire propose « Givre »');
    await clic('[data-a="atelierSuiv"]');
  });
  await etape('Atelier : monde', async () => { await page.locator('[data-a="choisirTheme"]').nth(1).click(); await clic('[data-a="atelierSuiv"]'); });
  await etape('Atelier : portrait', async () => { await dessiner('#toile-avatar'); await clic('[data-a="atelierSuiv"]'); });
  await etape('Atelier : envies', async () => { await clic('[data-a="basculerEnvie"][data-id="lire"]'); await clic('[data-a="atelierSuiv"]'); });
  await etape('Atelier : le pacte se signe avec le code', async () => {
    assert.ok(await page.locator('[data-a="signerPacte"]').isDisabled(), 'pas de signature avant les trois engagements');
    for (let i = 0; i < 3; i++) await clic(`[data-a="cocher"][data-i="${i}"]`);
    await dessiner('#toile-sig1'); await dessiner('#toile-sig2');
    await clic('[data-a="signerPacte"]');
    await code('0000'); await page.waitForSelector('text=Ce n’est pas le bon code');
    await code('1234');
    await page.waitForSelector('text=Bonjour Testine');
  });
  await etape('Accueil : la tirelire de Test', async () => {
    assert.strictEqual(await page.locator('.jeton').count(), jetonsAvant, 'autant de jetons affichés que dans la tirelire');
    await clic('[data-a="jetonsPlus"]'); await clic('[data-a="jetonsPlus"]'); await clic('[data-a="jetonsPlus"]');
    assert.strictEqual(await page.textContent('.compteur .val'), '2', 'plafonné à 2 jetons par séance');
    await clic('[data-a="versIntention"]');
    assert.ok(await page.locator('[data-a="commencer"]').isDisabled(), 'il faut une intention');
    await clic('[data-a="intention"][data-id="creer"]');
    await clic('[data-a="commencer"]');
    await page.waitForSelector('.bureau-flocon');
  });
  await etape('Accueil : « Créer quelque chose » ouvre le menu sur « Je crée », le monde de l’atelier est le fond du bureau', async () => {
    await page.waitForSelector('#menu [data-a="menuCat"][data-id="creer"].on');
    assert.ok(await page.locator('#m-apps [data-k="interne:coloriages"]').count(), 'les applis de « Je crée »');
    const p = profil();
    assert.ok(p.theme && p.bureau && p.bureau.fond === 't:' + p.theme, 'le monde choisi est le fond du bureau : ' + JSON.stringify([p.theme, p.bureau && p.bureau.fond]));
    assert.ok((await page.getAttribute('#ecran-bureau', 'style')).includes('data:image/svg+xml'), 'le monde est dessiné en fond');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
  });
  await etape('Le gardien ouvre la séance et prend les jetons', async () => {
    tic();
    const e = etat();
    assert.ok(e.session && !e.session.fermee, 'séance ouverte'); assert.strictEqual(e.session.pris, 2);
    assert.strictEqual(e.jetonsRestants, jetonsAvant - 2);
    assert.strictEqual(enfant('Nina').jetonsSemaine, 8, 'Nina non touchée');
  });
  await etape('Bureau (niveau 1) : la fenêtre couvre tout l’écran, barre des tâches de Windows comprise, sans être verrouillée devant', async () => {
    await new Promise((r) => setTimeout(r, 800));
    const f = await attendreFenetre(couvreEcran, 'au niveau 1, le bureau doit couvrir l’écran (barre de Windows derrière), sans « toujours au premier plan »');
    assert.ok(!f.kiosk, 'plus en mode verrouillé');
    assert.ok(!f.dessus, 'ses logiciels peuvent passer devant Flocon');
    // « J'ai fini » reste à portée : dans la barre de Flocon, en bas de l'écran.
    const b = await page.locator('.taches [data-a="jaiFini"]').boundingBox();
    assert.ok(b && b.y + b.height <= f.ecran.height + 1 && b.y >= 0, '« J’ai fini » visible dans la barre de Flocon : ' + JSON.stringify(b));
  });
  await etape('Menu Flocon : les catégories s’ouvrent, ses envies d’abord', async () => {
    await ouvrirMenuFlocon();
    const n = await page.locator('#menu [data-a="menuCat"]').count();
    assert.strictEqual(n, 9, '« Tout » et huit catégories');
    for (let i = 0; i < n; i++) { await page.locator('#menu [data-a="menuCat"]').nth(i).click(); assert.ok(await page.locator('#m-apps [data-a="tuile"]').count() > 0, 'des applis dans chaque catégorie'); }
    const ids = await page.$$eval('#menu [data-a="menuCat"]', (l) => l.map((b) => b.dataset.id));
    assert.strictEqual(ids[0], 'tout');
    assert.strictEqual(ids[1], 'lire', 'son envie « lire » passe en premier');
    assert.strictEqual((await page.textContent('#menu [data-a="menuCat"][data-id="lire"]')).trim(), 'Je lis');
  });
  await etape('Menu Flocon : « Je regarde et j’écoute » après « Je joue », avec Mes photos, Ma musique et Mes films', async () => {
    const ids = await page.$$eval('#menu [data-a="menuCat"]', (l) => l.map((b) => b.dataset.id));
    assert.strictEqual(ids.indexOf('medias'), ids.indexOf('jeux') + 1, 'juste après « Je joue » : ' + ids.join(', '));
    const b = page.locator('#menu [data-a="menuCat"][data-id="medias"]');
    assert.strictEqual((await b.textContent()).trim(), 'Je regarde et j’écoute');
    // Son nom tient sur une ligne dans la liste de gauche, comme les autres rubriques.
    const h = await page.$$eval('#menu [data-a="menuCat"]', (l) => l.map((x) => Math.round(x.getBoundingClientRect().height)));
    assert.ok(h.every((x) => x === h[0]), 'toutes les rubriques sur une ligne (même hauteur) : ' + h.join(', '));
    assert.ok(await b.evaluate((e) => e.scrollWidth <= e.clientWidth), 'le nom n’est pas coupé');
    await b.click(); await page.waitForSelector('#menu [data-a="menuCat"][data-id="medias"].on');
    assert.strictEqual(await page.textContent('#m-titre'), 'Je regarde et j’écoute');
    assert.deepStrictEqual(await page.$$eval('#m-apps [data-a="tuile"]', (l) => l.map((x) => x.dataset.k)), ['interne:photos', 'interne:musique', 'interne:films'], 'Mes photos, Ma musique, Mes films');
    await clic('#menu [data-a="menuCat"][data-id="jeux"]');
    const jeux = await page.$$eval('#m-apps [data-a="tuile"]', (l) => l.map((x) => x.dataset.k));
    assert.ok(jeux.includes('logiciel:minecraft'), '« Je joue » garde ses jeux');
    ['interne:photos', 'interne:musique', 'interne:films'].forEach((k) => assert.ok(!jeux.includes(k), k + ' n’est plus dans « Je joue »'));
    assert.strictEqual(await page.locator('#m-apps .m-sec-titre:has-text("Photos et musique")').count(), 0, 'plus de section « Photos et musique »');
    // Le bouton de l'idée du jour tient sur une ligne.
    const pb = await page.locator('[data-a="ideePenseBete"]').evaluate((e) => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).lineHeight) || 20, sw: e.scrollWidth, cw: e.clientWidth }));
    assert.ok(pb.sw <= pb.cw && pb.h < 2 * pb.lh + 8, '« En pense-bête » sur une ligne : ' + JSON.stringify(pb));
  });
  await etape('Menu Flocon : « Je crée » en paragraphes, titres de sections et applis grisées du permis', async () => {
    await clic('#menu [data-a="menuCat"][data-id="creer"]');
    const titres = await page.$$eval('#m-apps .m-section .m-sec-titre', (l) => l.map((h) => h.childNodes[0].textContent.trim()));
    assert.deepStrictEqual(titres, ['Dessiner', 'Musique et sons', 'Faire un film', 'Coder', 'Construire et bricoler'], 'les titres des sections : ' + titres.join(', '));
    assert.ok(await page.locator('#m-apps .m-section:first-child [data-k="interne:idee"]').count(), '« Une idée d’activité » en haut');
    assert.ok((await page.textContent('#m-apps .m-sec-titre:has-text("Coder") small')).includes('Inventer des jeux et des animations'), 'le sous-titre de « Coder »');
    assert.strictEqual(await page.locator('#m-apps [data-k="interne:dessiner"]').count(), 0, 'plus de porte « Dessiner » dans la rubrique');
    const dessiner = await page.$$eval('#m-apps .m-section:has(.m-sec-titre:has-text("Dessiner")) .app', (l) => l.map((b) => b.dataset.k));
    ['interne:coloriages', 'interne:quadrillage', 'interne:galerie'].forEach((k) => assert.ok(dessiner.includes(k), k + ' dans la section Dessiner'));
    assert.ok(await page.locator('#m-apps [data-a="tuile"][data-k="site:blockly"] .n:text-is("Apprendre pas à pas")').count(), 'Blockly dans « Coder »');
    if (await page.evaluate(() => niveau() < 3 && !(D.absents || []).includes('krita'))) {
      assert.ok(await page.locator('#m-apps .app.grise[data-k="logiciel:krita"][title="Au niveau 3 de ton permis"]:has-text("Niveau 3")').count(), 'l’Atelier de peinture visible, grisé');
      assert.strictEqual(await page.locator('#m-apps [data-a="tuile"][data-k="logiciel:krita"]').count(), 0, 'et pas cliquable');
    }
    await clic('#menu [data-a="menuCat"][data-id="apprendre"]');
    assert.strictEqual(await page.locator('#m-apps [data-k="site:blockly"]').count(), 0, 'Blockly a quitté « J’apprends »');
  });
  await etape('Menu Flocon : toutes les tuiles des rubriques y sont, les masquées restent masquées', async () => {
    await clic('#menu [data-a="menuCat"][data-id="tout"]');
    const r = await page.evaluate(() => {
      const cles = new Set([...document.querySelectorAll('#m-apps [data-a="tuile"]')].map((b) => b.dataset.k));
      const attendues = D.catalogue.RUBRIQUES.filter((x) => x.id !== 'style').flatMap((x) => tuilesRubrique(x)).map((t) => t.type + ':' + t.ref);
      return { manquent: attendues.filter((k) => !cles.has(k)), krita: cles.has('logiciel:krita'), cubes: cles.has('interne:cubes'), mc: cles.has('logiciel:minecraft') };
    });
    assert.deepStrictEqual(r.manquent, [], 'aucune tuile inaccessible');
    assert.ok(!r.krita && !r.cubes, 'les tuiles des niveaux suivants restent cachées au niveau 1');
    assert.ok(r.mc, 'Minecraft dans « Je joue »');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
  });
  await etape('Bureau : icônes, sélection, « Ouvrir », double-clic, retour au bureau', async () => {
    await page.waitForSelector('#bureau-icones [data-ico="bd"]');
    assert.strictEqual(await page.locator('#bureau-icones [data-ico]').count(), 7, 'sept icônes, dont le Courrier (l’Atelier 3D arrive au niveau 2)');
    assert.strictEqual(await page.locator('#bureau-icones [data-ico="courrier"]').count(), 1, 'le Courrier : elle peut écrire à Papa');
    assert.strictEqual(await page.locator('#bureau-icones [data-ico="cubes"]').count(), 0, 'pas encore l’Atelier 3D');
    await clic('[data-ico="bd"]'); await page.waitForSelector('[data-ico="bd"].sel');
    await clic('[data-ouvrir="bd"]'); await page.waitForFunction(() => S.vue && S.vue.ref === 'bd');
    await page.waitForSelector('#taches-centre .tb.actif[data-k="interne:bd"]');
    await clic('[data-a="fermerOutil"]'); await page.waitForFunction(() => !S.vue);
    await page.dblclick('[data-ico="colo"]'); await page.waitForFunction(() => S.vue && S.vue.ref === 'coloriages');
    await clic('[data-a="fermerOutil"]'); await page.waitForFunction(() => !S.vue);
    await clic('#taches-centre [data-k="interne:animation"]'); await page.waitForFunction(() => S.vue && S.vue.ref === 'animation');
    await clic('[data-a="fermerOutil"]'); await page.waitForFunction(() => !S.vue);
  });
  await etape('Bureau : déplacer une icône (bouton « Déplacer » puis glisser), gardé dans son profil', async () => {
    await clic('[data-ico="mains"]'); await clic('[data-deplacer="mains"]'); await page.waitForSelector('.case-libre');
    const c = await page.getAttribute('.case-libre >> nth=0', 'data-case');
    await clic(`.case-libre[data-case="${c}"]`); await pause(1000);
    assert.deepStrictEqual(profil().bureau.icones.mains, c.split(',').map(Number), 'nouvelle place enregistrée');
    // Glisser Ma BD sur une case libre de la grille (calculée par le bureau, selon la taille de l'écran).
    const cible = await page.evaluate(() => { const g = grilleBureau(); for (let c = 0; c < g.colonnes; c++) for (let r = 0; r < g.lignes; r++) if (caseLibre(c, r, 'bd')) return { c, r, x: 16 + c * g.pas + g.iw / 2, y: 16 + r * g.pas + g.iw / 2 }; return null; });
    assert.ok(cible, 'une case libre sur le bureau');
    const b = await page.locator('[data-ico="bd"]').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + 40); await page.mouse.down();
    await page.mouse.move(cible.x, cible.y, { steps: 10 }); await page.mouse.up(); await pause(1000);
    assert.deepStrictEqual(profil().bureau.icones.bd, [cible.c, cible.r], 'Ma BD glissée sur la case libre');
  });
  await etape('Bureau : clic droit, pense-bête écrit et gardé, icônes rangées', async () => {
    await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } });
    await page.waitForSelector('.menu-ctx [data-ctx="perso"]'); await page.waitForSelector('.menu-ctx [data-ctx="ranger"]');
    await clic('.menu-ctx [data-ctx="postit"]');
    await page.waitForSelector('#bureau-droite textarea'); await page.locator('#bureau-droite textarea').last().fill('Ranger mes feutres'); await pause(1200);
    assert.ok(profil().bureau.postits.some((x) => x.libre === 'Ranger mes feutres'), 'pense-bête enregistré');
    await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } }); await clic('.menu-ctx [data-ctx="ranger"]'); await pause(1000);
    const ic = profil().bureau.icones; assert.deepStrictEqual(ic.dessins, [0, 0], 'rangées en colonnes depuis le coin');
  });
  await etape('Menu Flocon (niveau 1) : « Bonjour » avec son prénom, l’idée du jour en pense-bête', async () => {
    await ouvrirMenuFlocon();
    await page.waitForSelector('#menu h2:has-text("Bonjour Testine")');
    assert.ok(!(await page.textContent('#menu')).includes('Nina'), 'jamais « Nina » en dur');
    assert.strictEqual(await page.locator('#menu.compact').count(), 0, 'pas le menu compact au niveau 1');
    assert.ok(await page.locator('#menu .mbas [data-a="jaiFini"]').count() && await page.locator('.taches [data-a="jaiFini"]').count(), '« J’ai fini » dans le menu et dans la barre au niveau 1');
    await clic('[data-a="ideePenseBete"]'); await page.waitForSelector('#menu', { state: 'detached' });
    await page.waitForSelector('.postit:has-text("L’idée du jour")');
  });
  await etape('Recherche : une faute d’orthographe, le premier résultat, Entrée l’ouvre', async () => {
    await clic('#loupe'); await page.waitForSelector('#q');
    await page.fill('#q', 'kolorillage');
    await page.waitForSelector('#m-apps .app.premier .n:has-text("Coloriages")');
    assert.strictEqual(await page.textContent('#m-titre'), 'Tu cherchais peut-être :');
    await page.press('#q', 'Enter'); await page.waitForFunction(() => S.vue && S.vue.ref === 'coloriages');
    await clic('[data-a="fermerOutil"]'); await page.waitForFunction(() => !S.vue);
    // Coloriages est rangé dans « Dessiner », mais la recherche « coloriage » l'ouvre directement.
    await clic('#loupe'); await page.fill('#q', 'coloriage');
    await page.waitForSelector('#m-apps .app.premier .n:has-text("Coloriages")');
    assert.strictEqual(await page.textContent('#m-titre'), 'Résultats');
    await clic('#m-apps .app.premier'); await page.waitForFunction(() => S.vue && S.vue.ref === 'coloriages');
    await clic('[data-a="fermerOutil"]'); await page.waitForFunction(() => !S.vue);
    await clic('#loupe'); await page.fill('#q', 'xqzwv');
    await page.waitForFunction(() => document.querySelectorAll('#m-apps [data-a="tuile"]').length === 4);
    assert.strictEqual(await page.textContent('#m-titre'), 'Tu cherchais peut-être :', 'jamais « rien »');
    assert.match(await page.getAttribute('#m-compa', 'src'), /-3\.webp$/, 'le compagnon réfléchit');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
  });
  await etape('Recherche : « youtube » ne trouve rien, et Entrée n’ouvre rien au hasard', async () => {
    await clic('#loupe'); await page.waitForSelector('#q');
    await page.fill('#q', 'youtube');
    await page.waitForFunction(() => document.getElementById('m-titre').textContent === 'Tu cherchais peut-être :' && document.querySelectorAll('#m-apps [data-a="tuile"]').length);
    assert.strictEqual(await page.locator('#m-apps .app.premier').count(), 0, 'aucune appli mise en avant');
    await page.press('#q', 'Enter'); await pause(800);
    assert.ok(await page.evaluate(() => !S.vue && !!S.menu), 'rien ne s’ouvre, le menu reste là');
    await bulle('Je n’ai pas trouvé exactement');
    await page.fill('#q', 'jouer');
    await page.waitForSelector('#m-apps .app.premier[data-k="cat:jeux"]');
    await page.press('#q', 'Enter'); await page.waitForSelector('#menu [data-a="menuCat"][data-id="jeux"].on');
    await page.waitForSelector('#m-apps [data-k="logiciel:minecraft"]');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
  });
  await etape('Pense-bêtes : quatre au plus, rien d’effacé sans elle, « Annuler » après la croix', async () => {
    for (let k = await page.locator('#bureau-droite .postit').count(); k < 4; k++) {
      await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } }); await clic('.menu-ctx [data-ctx="postit"]');
      await page.waitForFunction((n) => document.querySelectorAll('#bureau-droite .postit').length === n, k + 1);
      await page.locator('#bureau-droite textarea').last().fill('Note ' + k);
    }
    await pause(1200);
    const avant = JSON.stringify(profil().bureau.postits); assert.strictEqual(JSON.parse(avant).length, 4);
    await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } }); await clic('.menu-ctx [data-ctx="postit"]');
    await bulle('Tu as déjà quatre pense-bêtes');
    await pause(800);
    assert.strictEqual(await page.locator('#bureau-droite .postit').count(), 4, 'pas de cinquième');
    assert.strictEqual(JSON.stringify(profil().bureau.postits), avant, 'aucun pense-bête rempli n’a été effacé');
    const x = await page.locator('#bureau-droite .postit [data-pdel]').first().boundingBox();
    assert.ok(x.width >= 40 && x.height >= 40, 'la croix est une vraie cible (' + x.width + '×' + x.height + ')');
    await clic('#bureau-droite .postit [data-pdel]'); await page.waitForSelector('[data-pannuler]');
    assert.strictEqual(await page.locator('#bureau-droite .postit').count(), 3);
    await clic('[data-pannuler]'); await page.waitForFunction(() => document.querySelectorAll('#bureau-droite .postit').length === 4);
    await pause(800);
    assert.strictEqual(JSON.stringify(profil().bureau.postits), avant, '« Annuler » l’a remis à sa place');
    // La croix, puis tout de suite un nouveau pense-bête : « Annuler » disparaît (il ne pourrait plus le remettre).
    const premier = JSON.parse(avant)[0];
    await clic('#bureau-droite .postit [data-pdel]'); await page.waitForSelector('[data-pannuler]');
    await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } }); await clic('.menu-ctx [data-ctx="postit"]');
    await page.waitForFunction(() => document.querySelectorAll('#bureau-droite .postit').length === 4);
    await bulle('Écris ce que tu veux sur ton pense-bête');
    assert.strictEqual(await page.locator('[data-pannuler]').count(), 0, '« Annuler » n’est plus proposé');
    assert.ok(!/revenu|remis/i.test(await page.evaluate(() => String(S.bulle || ''))), 'aucune remise annoncée');
    // Elle réécrit ce qu'elle avait enlevé (le bureau reste celui des étapes suivantes).
    if (premier.libre !== undefined) await page.locator('#bureau-droite textarea').last().fill(premier.libre);
    await pause(1200);
    assert.strictEqual(profil().bureau.postits.length, 4, 'quatre pense-bêtes enregistrés');
  });
  await etape('Personnaliser : compagnon, nom, fond, couleur, taille, autocollant, relus après redémarrage', async () => {
    await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } }); await clic('.menu-ctx [data-ctx="perso"]');
    await page.waitForSelector('[data-a="bComp"][data-id="phoque"]');
    assert.strictEqual(await page.locator('[data-a="bComp"]').count(), 14, 'les quatorze compagnons dessinés');
    assert.ok(await page.locator('[data-a="bComp"][data-id="renard"].on').count(), 'le renard polaire de l’atelier devient le renard blanc');
    await clic('[data-a="bComp"][data-id="phoque"]');
    await page.fill('[data-in="nomCompaBureau"]', 'Galet');
    await clic('[data-a="bFond"][data-f="pingouin"]'); await clic('[data-a="bTeinte"][data-t="#2867A8"]'); await clic('[data-a="bTaille"][data-t="m"]'); await clic('[data-a="bAuto"][data-img="moka-03"]');
    await pause(1200);
    const b = profil().bureau;
    assert.strictEqual(b.compagnon, 'phoque'); assert.strictEqual(b.noms.phoque, 'Galet'); assert.strictEqual(b.fond, 'pingouin');
    assert.strictEqual(b.accent, '#2867A8'); assert.strictEqual(b.taille, 'm'); assert.strictEqual(b.autos.length, 1);
    // La vue redémarre : le profil est relu depuis le disque.
    await page.evaluate(async () => { await fermerOutil(); S.profil = Object.assign(profilParDefaut(), await F.profil()); render(); });
    assert.ok((await page.textContent('#pied')).includes('Galet'), 'son nom dans la barre des tâches');
    assert.match(await page.getAttribute('#pied img', 'src'), /phoque-\d\.webp$/);
    const st = await page.getAttribute('#ecran-bureau', 'style');
    assert.ok(st.includes('pingouin.jpg') && st.includes('#2867A8'), 'fond et couleur relus : ' + st);
    assert.strictEqual(await page.locator('#bureau-icones .auto').count(), 1, 'autocollant collé');
  });
  await etape('Menu Flocon par-dessus un outil : le portrait dessiné, le défilement et l’outil ne bougent pas', async () => {
    await tuile('Personnaliser'); await page.waitForSelector('#toile-avatar');
    assert.ok(await page.locator('[data-a="photoFond"]').count(), '« Mettre une de mes photos » en fond d’écran');
    assert.ok(await page.locator('[data-a="bFond"][data-f^="t:"]').count() >= 8, 'les mondes de l’atelier sont des fonds possibles');
    await dessiner('#toile-avatar');
    const avant = await page.evaluate(() => {
      window.toileAvant = document.getElementById('toile-avatar');
      const d = window.toileAvant.getContext('2d').getImageData(0, 0, window.toileAvant.width, window.toileAvant.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      const z = document.querySelector('.fen.active .contenu'); z.scrollTop = 150; return { n, haut: z.scrollTop };
    });
    assert.ok(avant.n > 0 && avant.haut > 0, 'un portrait dessiné, la fenêtre défilée : ' + JSON.stringify(avant));
    const pareil = () => page.evaluate(() => ({ meme: document.getElementById('toile-avatar') === window.toileAvant, haut: document.querySelector('.fen.active .contenu').scrollTop }));
    await clic('#demarrer'); await page.waitForSelector('#menu');
    await clic('#menu [data-a="menuCat"][data-id="creer"]'); await clic('#menu [data-a="menuCat"][data-id="tout"]');
    assert.deepStrictEqual(await pareil(), { meme: true, haut: avant.haut }, 'menu ouvert : rien n’est redessiné');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
    assert.deepStrictEqual(await pareil(), { meme: true, haut: avant.haut }, 'menu fermé : le portrait est toujours là');
    await fermerFenetre('bureau:perso');
  });
  await etape('Compagnon : sa bulle avec sa pose, « Chut » le fait taire', async () => {
    await clic('#pied'); await page.waitForSelector('.bulle-compa');
    assert.match(await page.getAttribute('.bulle-compa img', 'src'), /phoque-\d\.webp$/);
    assert.ok((await page.textContent('.bulle-compa')).includes('Galet'));
    await clic('.bulle-compa .chut'); await page.waitForSelector('.bulle-compa', { state: 'detached' });
    await page.waitForFunction(() => S.profil.floconVisible === false);
    for (let k = 0; k < 25 && profil().floconVisible !== false; k++) await pause(200);
    assert.strictEqual(profil().floconVisible, false, 'il se tait (gardé dans le profil)');
    await clic('#pied'); await page.waitForSelector('.bulle-compa');
    for (let k = 0; k < 25 && profil().floconVisible !== true; k++) await pause(200);
    assert.strictEqual(profil().floconVisible, true, 'il reparle quand elle clique dessus');
  });
  await etape('Personnaliser : un des nouveaux compagnons (le lynx), sa bulle, son portrait, relus depuis le disque', async () => {
    await page.click('#bureau-zone', { button: 'right', position: { x: 560, y: 420 } }); await clic('.menu-ctx [data-ctx="perso"]');
    await page.waitForSelector('[data-a="bComp"][data-id="lynx"]');
    const tuiles = await page.evaluate(() => [...document.querySelectorAll('[data-a="bComp"] img')].map((i) => [i.getAttribute('src'), i.complete && i.naturalWidth]));
    assert.strictEqual(tuiles.length, 14); assert.ok(tuiles.every((t) => t[1] > 0), 'toutes les images des compagnons chargées : ' + JSON.stringify(tuiles.filter((t) => !t[1])));
    await clic('[data-a="bComp"][data-id="lynx"]');
    await page.fill('[data-in="nomCompaBureau"]', 'Pinceau');
    await pause(1200);
    assert.strictEqual(profil().bureau.compagnon, 'lynx'); assert.strictEqual(profil().bureau.noms.lynx, 'Pinceau');
    // Son portrait dessiné (atelier) reste prioritaire ; elle choisit ensuite celui du lynx.
    assert.ok(await page.locator('[data-a="bPortrait"][data-id="dessin"].on').count(), 'son dessin est son portrait');
    await clic('[data-a="bPortrait"][data-id="lynx"]');
    for (let k = 0; k < 25 && profil().bureau.portrait !== 'lynx'; k++) await pause(200);
    assert.strictEqual(profil().bureau.portrait, 'lynx', 'portrait choisi enregistré');
    await fermerFenetre('bureau:perso');
    // La vue redémarre : le profil est relu depuis le disque.
    await page.evaluate(async () => { await fermerOutil(); S.profil = Object.assign(profilParDefaut(), await F.profil()); render(); });
    assert.ok((await page.textContent('#pied')).includes('Pinceau'), 'son nom dans la barre des tâches');
    await clic('#pied'); await page.waitForSelector('.bulle-compa img');
    await page.waitForFunction(() => { const i = document.querySelector('.bulle-compa img'); return i && i.complete; }, null, { timeout: 10000 });
    const im = await page.evaluate(() => { const i = document.querySelector('.bulle-compa img'); return { src: i.getAttribute('src'), w: i.naturalWidth }; });
    assert.match(im.src, /lynx-\d\.webp$/, 'le lynx dans sa bulle'); assert.ok(im.w > 0, 'image du lynx chargée : ' + JSON.stringify(im));
    assert.ok((await page.textContent('.bulle-compa')).includes('Pinceau'));
    await clic('#demarrer'); await page.waitForSelector('#menu');
    await page.waitForFunction(() => { const i = document.querySelector('#menu .mprof img, #menu .mava img'); return i && i.complete && i.naturalWidth > 0 && /portraits\/lynx\.webp$/.test(i.getAttribute('src')); }, null, { timeout: 10000 });
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
  });
  await etape('Exposé : créer, écrire, cocher, document Word', async () => {
    await rubrique('J’apprends'); await tuile('Mes exposés');
    await page.fill('[data-in="nouveauSujet"]', 'Les loups'); await clic('[data-a="creerExpose"]');
    await page.fill('[data-in="noteExpose"]', 'Comment vivent les loups ?'); await pause(1200);
    await clic('[data-a="etapeFaite"]');
    await page.waitForSelector('text=1 étape sur 6');
    // Writer (LibreOffice) : à partir du niveau 3. Avant, « Mon document Word » est grisé et les logiciels
    // LibreOffice de l'étape 5 aussi ; le document Word est vérifié au niveau 3 (« Exposé au niveau 3 »).
    assert.strictEqual(await page.locator('[data-a="documentWord"]').count(), 0, 'pas de document Word au niveau 1');
    assert.ok(await page.locator('.outil-niveau[data-k="documentWord"][disabled]:has-text("Niveau 3")').count(), '« Mon document Word » grisé, « Niveau 3 »');
    const d = path.join(os.homedir(), 'Documents', 'Mes exposés');
    assert.strictEqual(fs.readdirSync(d).filter((f) => f.endsWith('.docx')).length, 0, 'aucun .docx créé au niveau 1');
    const json = fs.readdirSync(d).find((f) => f.endsWith('.json'));
    assert.strictEqual(lire(path.join(d, json)).etapes[0].notes, 'Comment vivent les loups ?', 'les notes sont enregistrées');
    await clic('[data-a="etapeExpose"][data-i="4"]'); await page.evaluate(() => document.querySelectorAll('details.ex-plus').forEach((x) => { x.open = true; }));
    for (const ref of ['writer', 'impress']) assert.ok(await page.locator(`.ex-plus .outil-niveau[disabled][data-ref="${ref}"]:has-text("Niveau 3")`).count(), ref + ' grisé au niveau 1');
    assert.strictEqual(await page.locator('.ex-plus [data-a="outilExpose"][data-ref="writer"], .ex-plus [data-a="outilExpose"][data-ref="impress"]').count(), 0, 'LibreOffice pas cliquable avant le niveau 3');
    await retour(); await page.waitForSelector('[data-in="nouveauSujet"]'); await retour();
  });
  // ---------- (Les étapes du document Word de l'exposé sont au niveau 3, plus bas.) ----------
  await etape('Carnets : lecture, journal, Grand Pourquoi', async () => {
    await rubrique('Mes lectures'); await tuile('Mon carnet de lecture');
    await page.fill('[data-in="livreTitre"]', 'Le Petit Prince'); await clic('[data-a="noteLivre"][data-k="5"]'); await clic('[data-a="ajouterLivre"]');
    await retour(); await tuile('Mon journal');
    await page.fill('[data-in="pageJournal"]', 'Aujourd’hui, un test.'); await clic('[data-a="ajouterPage"]'); await retour();
    await rubrique('J’apprends'); await tuile('Grand Pourquoi');
    await page.fill('[data-in="nouvelleQuestion"]', 'Pourquoi le ciel est bleu ?'); await clic('[data-a="ajouterQuestion"]'); await retour();
    const c = path.join(os.homedir(), 'Documents', 'Mes carnets');
    assert.strictEqual(lire(path.join(c, 'lectures.json')).livres[0].titre, 'Le Petit Prince');
    assert.strictEqual(lire(path.join(c, 'journal.json')).pages.length, 1);
    assert.strictEqual(lire(path.join(c, 'grand-pourquoi.json')).questions[0].q, 'Pourquoi le ciel est bleu ?');
  });
  await etape('Outils : agenda, minuteur, semaine, permis', async () => {
    await rubrique('Mes outils'); await tuile('Mon agenda');
    await page.fill('[data-in="evTitre"]', 'Piscine'); await clic('[data-a="ajouterEv"]');
    assert.strictEqual(lire(path.join(os.homedir(), 'Documents', 'Mes carnets', 'agenda.json')).evenements[0].titre, 'Piscine');
    await retour(); await tuile('Minuteur'); await clic('[data-a="minuteur"][data-k="1"]'); await pause(1500);
    assert.match(await page.textContent('#aff-minuteur'), /^00:5\d$/, 'le minuteur décompte');
    await clic('[data-a="minuteurStop"]'); await retour();
    await tuile('Ma semaine'); await page.waitForSelector('text=Jour par jour'); await retour();
    await tuile('Mon permis'); await page.waitForSelector('text=Tu es ici'); await retour();
  });
  await etape('Une idée : trois tirages, pas plus', async () => {
    await rubrique('Je crée'); await tuile('Une idée');
    for (let i = 0; i < 3; i++) await clic('[data-a="autreIdee"]');
    await page.waitForSelector('text=C’était la dernière');
    await retour();
  });
  await etape('Aujourd’hui : une idée, la dernière création et les cartes à revoir, en haut du menu Flocon', async () => {
    await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 120; c.height = 90; c.getContext('2d').fillRect(0, 0, 60, 45); const b = await new Promise((ok) => c.toBlob(ok)); await F.creationPhoto('Mon carré', new Uint8Array(await b.arrayBuffer()), 'png'); });
    await page.evaluate(() => { S.vue = null; S.auj = null; ouvrirMenu('tout'); });
    await page.waitForSelector('#aujourdhui [data-a="aujGalerie"]', { timeout: 10000 });
    assert.ok(await page.locator('#aujourdhui [data-a="aujIdee"]').count(), 'une idée proposée');
    assert.ok(await page.locator('#aujourdhui [data-a="aujGalerie"] img').count(), 'miniature de sa dernière création');
    assert.strictEqual(await page.locator('#aujourdhui .auj-el').count() <= 3, true, 'trois éléments au plus');
    const z = await page.locator('#aujourdhui').boundingBox(); assert.ok(z.height < 80, 'une seule ligne compacte (' + z.height + ' px)');
    await clic('#aujourdhui [data-a="aujIdee"]'); await page.waitForFunction(() => S.vue && S.vue.ref === 'idee'); await retour();
    await page.evaluate(() => ouvrirMenu('tout'));
    await clic('#aujourdhui [data-a="aujGalerie"]'); await page.waitForSelector('.fen[data-type="explo"] .explo .fic'); await fermerFenetre('explo');
    await page.evaluate(() => ouvrirMenu('creer'));
    assert.strictEqual(await page.locator('#aujourdhui').count(), 0, 'seulement dans « Tout », la première catégorie du menu');
    // Une carte due aujourd'hui : « Des cartes à revoir »
    await page.evaluate(async () => { await revCharger(); const p = revProfil(); const pq = revTousLesPaquets().find((x) => x.id === 'tables'); p.actifs.tables = true; p.cartes[revCle(pq, pq.cartes[0])] = { b: 2, due: revAujourdhui() }; p.jour = {}; S.vue = null; S.auj = null; fermerMenu(); ouvrirMenu('tout'); });
    await page.waitForSelector('#aujourdhui [data-a="aujReviser"]', { timeout: 10000 });
    await clic('#aujourdhui [data-a="aujReviser"]'); await page.waitForSelector('.revisions');
    await retour();
  });
  await etape('Logiciel absent : premiers pas puis message clair', async () => {
    // « Dessiner » regroupe Dessin (Tux Paint), Peinture et Atelier de peinture : on choisit Dessin dedans.
    await porteDessiner();
    await page.waitForSelector('.dessiner [data-a="dessinerChoix"][data-ref="tuxpaint"]');
    for (const c of ['colorier', 'modele']) assert.ok(await page.locator(`.dessiner [data-carte="${c}"]`).count(), `la carte « ${c} » de Dessiner`);
    assert.strictEqual(await page.locator('.dessiner .dessiner-cartes > .dessiner-carte').count(), 5, 'un seul écran, cinq cartes, sans sous-liste');
    assert.ok(await page.locator('.dessiner [data-a="menuOuvrir"][data-k="interne:galerie"]').count(), 'le lien « Mes dessins »');
    if (await page.evaluate(() => niveau()) < 3) assert.ok(await page.locator('.dessiner [data-a="dessinerChoix"][data-ref="krita"][disabled]').count(), 'l’Atelier de peinture attend le niveau 3');
    await clic('.dessiner [data-a="dessinerChoix"][data-ref="tuxpaint"]');
    await page.waitForSelector('text=Premiers pas avec');
    await clic('[data-a="pasOuvrir"]');
    await page.waitForSelector('text=pas encore installé');
  });
  await etape('Logiciel présent : message d’attente, puis retour à Flocon', async () => {
    await rubrique('Mes outils'); await tuile('Calculatrice');
    if (await page.locator('[data-a="pasOuvrir"]').count()) await clic('[data-a="pasOuvrir"]');
    await page.waitForSelector('text=Calculatrice s’ouvre');
    // La calculatrice prend le premier plan (le message part seul) ; sinon le bouton D’accord le ferme.
    await page.waitForFunction(() => !document.body.innerText.includes('Calculatrice s’ouvre'), null, { timeout: 30000 }).catch(async () => { await clic('[data-a="finOuverture"]'); });
    assert.ok(!(await page.locator('text=Calculatrice s’ouvre').count()), 'message d’attente resté affiché');
    // Pour information : ce que Flocon a noté (temps entre le clic et l'apparition de la fenêtre).
    try { const j = path.join(process.env.APPDATA, 'Flocon', 'lancements.log'); console.log('   journal : ' + fs.readFileSync(j, 'utf8').split(/\r?\n/).filter((l) => /Calculatrice|menu Démarrer lu/.test(l)).slice(-6).join('\n   journal : ')); } catch (e) { console.log('   journal illisible : ' + e.message); }
    try { execFileSync('taskkill', ['/F', '/IM', 'CalculatorApp.exe', '/IM', 'calc.exe'], { stdio: 'ignore' }); } catch (e) { /* déjà fermée */ }
    await appli.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].focus());
  });
  await etape('Site autorisé : Vikidia s’ouvre', async () => {
    await rubrique('Je découvre'); await tuile('Vikidia');
    await page.waitForFunction(() => { const w = document.querySelector('#vue-site'); try { return w && /vikidia\.org/.test(w.getURL()) && !w.isLoading(); } catch (e) { return false; } }, null, { timeout: 45000 });
  });
  await etape('Site interdit : un lien vers Google est bloqué', async () => {
    await page.evaluate(() => document.querySelector('#vue-site').executeJavaScript("location.href = 'https://www.google.com/'"));
    await page.waitForSelector('text=pas dans la liste autorisée', { timeout: 15000 });
    await pause(2000);
    assert.match(await page.evaluate(() => document.querySelector('#vue-site').getURL()), /vikidia\.org/, 'toujours sur Vikidia');
  });
  await etape('Site interdit : une fenêtre surgissante est bloquée', async () => {
    await page.evaluate(() => document.querySelector('#vue-site').executeJavaScript("window.open('https://www.youtube.com/')", true));
    await page.waitForSelector('text=pas dans la liste autorisée', { timeout: 15000 });
    const n = await appli.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    assert.strictEqual(n, 1, 'aucune nouvelle fenêtre');
    await clic('#site-fermer');
  });
  await etape('Vikidia : chercher depuis la barre de Flocon', async () => {
    await rubrique('Je découvre'); await tuile('Vikidia');
    await page.waitForSelector('#site-q');
    await page.fill('#site-q', 'loup'); await page.press('#site-q', 'Enter');
    await page.waitForFunction(() => { const w = document.querySelector('#vue-site'); try { return /vikidia\.org/.test(w.getURL()) && /loup/i.test(decodeURIComponent(w.getURL()) + w.getTitle()) && !w.isLoading(); } catch (e) { return false; } }, null, { timeout: 45000 });
  });
  await etape('Téléchargement : une musique est rangée dans Mes créations', async () => {
    const f = path.join(os.homedir(), 'Documents', 'Mes créations', 'ma-melodie.mid');
    try { fs.unlinkSync(f); } catch (e) { /* rien */ }
    await page.evaluate(() => document.querySelector('#vue-site').executeJavaScript("{ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['MThd'], { type: 'audio/midi' })); a.download = 'ma-melodie.mid'; document.body.appendChild(a); a.click(); }", true));
    await page.waitForSelector('text=est rangé dans Mes créations', { timeout: 15000 });
    assert.ok(fs.existsSync(f), 'fichier dans Mes créations');
  });
  await etape('Téléchargement : un programme est refusé', async () => {
    try {
    await page.evaluate(() => document.querySelector('#vue-site').executeJavaScript("{ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['MZ'])); a.download = 'jeu-gratuit.exe'; document.body.appendChild(a); a.click(); }", true));
    await page.waitForSelector('text=ne peut pas être enregistré', { timeout: 15000 });
    assert.ok(!fs.existsSync(path.join(os.homedir(), 'Documents', 'Mes créations', 'jeu-gratuit.exe')), 'aucun .exe enregistré');
    } finally { if (await page.locator('#site-fermer').count()) await clic('#site-fermer'); }
  });
  for (const [nomTuile, domaine] of [['Les étoiles', /stellarium/], ['Les Fondamentaux', /reseau-canope\.fr/]]) {
    await etape(nomTuile + ' : le site s’ouvre (adresse suivie jusqu’au bout)', async () => {
      await rubrique(nomTuile === 'Les étoiles' ? 'Je découvre' : 'J’apprends');
      const refusAvant = await page.locator('text=pas dans la liste autorisée').count();
      await tuile(nomTuile);
      await page.waitForFunction((d) => { const w = document.querySelector('#vue-site'); try { return new RegExp(d).test(w.getURL()) && !w.isLoading(); } catch (e) { return false; } }, domaine.source, { timeout: 45000 });
      await pause(3000);
      assert.strictEqual(await page.locator('text=pas dans la liste autorisée').count(), refusAvant, 'aucune page refusée en chemin');
      await clic('#site-fermer');
    });
  }
  await etape('Journal : un code secret choisi par l’enfant', async () => {
    await rubrique('Mes lectures'); await tuile('Mon journal');
    await clic('[data-a="mettreCodeJournal"]'); await code('1357'); await code('1357');
    await page.waitForSelector('[data-a="enleverCodeJournal"]');
    assert.ok(lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json')).codeJournal.hash, 'code enregistré (empreinte seulement)');
    await retour();
  });
  await etape('Mon cahier : écrire un texte, enregistré tout seul', async () => {
    await rubrique('J’écris'); await tuile('Mon cahier');
    await page.fill('[data-in="nouveauTexte"]', 'Le renard des neiges'); await clic('[data-a="creerTexte"]');
    await page.fill('[data-in="texteCorps"]', 'Il était une fois un renard tout blanc.\nIl aimait la neige.'); await pause(1200);
    assert.strictEqual(await page.textContent('.cahier .entete .etiquette'), '12 mots');
    const d = path.join(os.homedir(), 'Documents', 'Mes textes');
    const f = fs.readdirSync(d).find((x) => x.endsWith('.json'));
    const x = lire(path.join(d, f));
    assert.strictEqual(x.titre, 'Le renard des neiges'); assert.ok(x.texte.includes('renard tout blanc'), 'texte enregistré');
    assert.strictEqual(await page.locator('[data-a="texteWriter"]').count(), 0, 'Writer seulement à partir du niveau 3');
  });
  await etape('Mon cahier : imprimer prépare un vrai document', async () => {
    await clic('[data-a="texteImprimer"]'); await page.waitForSelector('text=part à l’imprimante');
    const d = path.join(os.homedir(), 'Documents', 'Mes textes');
    const f = path.join(d, fs.readdirSync(d).find((x) => x.endsWith('.docx')));
    const xml = texteDocx(f);
    assert.ok(xml.includes('Le renard des neiges') && xml.includes('Il aimait la neige'), 'titre et texte dans le document');
    await retour(); await retour();
  });
  await etape('Bureau : « Reprendre » montre ses vraies dernières créations, et la recherche les trouve', async () => {
    await page.evaluate(() => chargerRecents(true));
    await page.waitForSelector('#bureau-droite .reprendre .rep:has-text("Le renard des neiges")', { timeout: 10000 });
    assert.ok(await page.locator('#bureau-droite .reprendre .rep').count() <= 2, 'ses deux dernières créations');
    await clic('#loupe'); await page.fill('#q', 'renar neije');
    await page.waitForSelector('#m-apps .m-crea :text("Le renard des neiges")');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
    await clic('#bureau-droite .reprendre .rep:has-text("Le renard des neiges")');
    await page.waitForFunction(() => S.vue && S.vue.ref === 'cahier' && S.vue.fichier);
    await page.waitForSelector('[data-in="texteCorps"]');
    await clic('[data-a="fermerOutil"]'); await page.waitForFunction(() => !S.vue);
  });
  // ---------- Les fenêtres et l'explorateur (niveau 1) ----------
  await etape('Fenêtres (niveau 1) : toujours en grand, ni déplacée ni agrandie, réduire, restaurer, fermer', async () => {
    await rubrique('Mes outils'); await tuile('Mon agenda');
    await page.waitForSelector(fen('interne:agenda') + '.max.active');
    assert.strictEqual(await page.locator(fen('interne:agenda') + ' .poignee').count(), 0, 'pas de coin pour la taille au niveau 1');
    assert.ok(await page.locator(fen('interne:agenda') + ' [data-a="fenAgrandir"]').isDisabled(), '« Agrandir » grisé au niveau 1');
    assert.ok((await page.textContent(fen('interne:agenda') + ' .fen-ctl')).includes('Réduire'), 'le mot écrit sous le symbole');
    await page.waitForFunction((sel) => { const el = document.querySelector(sel); return el && !el.getAnimations().length; }, fen('interne:agenda')); const avant = await page.locator(fen('interne:agenda')).boundingBox();
    await glisser(fen('interne:agenda') + ' .fen-titre b', 160, 90);
    await bulle('Au niveau 1, les fenêtres restent en grand');
    assert.deepStrictEqual(await page.locator(fen('interne:agenda')).boundingBox(), avant, 'elle n’a pas bougé');
    await clic(fen('interne:agenda') + ' [data-a="fenReduire"]');
    await page.waitForSelector(fen('interne:agenda') + '.cache', { state: 'attached' });
    await page.waitForSelector('#taches-centre .tb.ouvert[data-k="interne:agenda"]:not(.actif)');
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForSelector(fen('interne:agenda') + '.active:not(.cache)');
    assert.ok(await page.evaluate(() => S.vue && S.vue.ref === 'agenda'), 'l’agenda est revenu');
    await page.waitForSelector('#taches-centre .tb.ouvert.actif[data-k="interne:agenda"]');
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForSelector(fen('interne:agenda') + '.cache', { state: 'attached' }); // l'icône de la fenêtre active la réduit
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForSelector(fen('interne:agenda') + ':not(.cache)');
    // Une autre appli au niveau 1 : une seule fenêtre, toujours en grand.
    await rubrique('Mes lectures'); await tuile('Mon carnet de lecture');
    await page.waitForSelector(fen('interne:carnetLecture') + '.max');
    assert.strictEqual(await page.locator('.fen').count(), 1, 'une seule fenêtre au niveau 1');
    await fermerFenetre('interne:carnetLecture'); await page.waitForFunction(() => !S.vue);
    assert.strictEqual(await page.locator('#taches-centre .tb.ouvert').count(), 0, 'plus rien d’ouvert dans la barre');
  });
  await etape('Explorateur : ses dossiers, « Testine › Mes dessins », du plus récent au plus ancien, ouvrir', async () => {
    const image = async (nom) => page.evaluate(async (nom) => { const c = document.createElement('canvas'); c.width = 160; c.height = 120; const x = c.getContext('2d'); x.fillStyle = '#E0457B'; x.fillRect(20, 20, 90, 70); const b = await new Promise((ok) => c.toBlob(ok)); return F.creationPhoto(nom, new Uint8Array(await b.arrayBuffer()), 'png'); }, nom);
    await image('Explo ancien'); await pause(1200); await image('Explo récent');
    await page.dblclick('[data-ico="dessins"]');
    await page.waitForSelector(fen('explo') + ' .fic');
    assert.strictEqual((await page.textContent(fen('explo') + ' .explo-adresse')).replace(/\s+/g, ' ').trim(), 'Testine › Mes dessins');
    const dossiers = await page.$$eval(fen('explo') + ' nav [data-a="exploLieu"]', (l) => l.map((b) => b.dataset.d));
    for (const d of ['dessins', 'bd', 'films', 'textes', 'corbeille']) assert.ok(dossiers.includes(d), 'dossier ' + d + ' : ' + dossiers.join(', '));
    const titres = await page.$$eval(fen('explo') + ' .fic b', (l) => l.map((x) => x.textContent));
    assert.ok(titres.indexOf('Explo récent') >= 0 && titres.indexOf('Explo récent') < titres.indexOf('Explo ancien'), 'le plus récent d’abord : ' + titres.join(', '));
    await clic(fen('explo') + ' .fic:has-text("Explo récent") [data-a="exploOuvrir"]'); await page.waitForSelector(fen('explo') + ' .explo-media img');
    await clic(fen('explo') + ' [data-a="exploRetour"]'); await page.waitForSelector(fen('explo') + ' .fic');
    // Un texte s'ouvre dans son outil (au niveau 1, à la place de l'explorateur).
    await clic(fen('explo') + ' [data-a="exploLieu"][data-d="textes"]');
    await clic(fen('explo') + ' .fic:has-text("Le renard des neiges") [data-a="exploOuvrir"]');
    await page.waitForFunction(() => S.vue && S.vue.ref === 'cahier' && S.vue.fichier); await page.waitForSelector('[data-in="texteCorps"]');
    assert.strictEqual(await page.locator(fen('explo')).count(), 0, 'une seule fenêtre au niveau 1');
    await fermerFenetre('interne:cahier'); await page.waitForFunction(() => !S.vue);
  });
  await etape('Corbeille : mettre à la corbeille déplace le fichier, « Remettre » le ramène, sur le disque', async () => {
    const f = path.join(docs('Mes créations'), 'Explo ancien.png');
    assert.ok(fs.existsSync(f), 'le dessin est dans Mes créations');
    await page.dblclick('[data-ico="dessins"]'); await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo ancien")');
    await clic(fen('explo') + ' .fic:has-text("Explo ancien") [data-a="exploJeter"]');
    await bulle('Il est dans la corbeille');
    assert.ok(!fs.existsSync(f), 'plus dans Mes créations');
    const index = lire(path.join(CORBEILLE, 'corbeille.json')); const x = index.find((e) => e.titre === 'Explo ancien');
    assert.ok(x && fs.existsSync(path.join(CORBEILLE, x.id, 'Explo ancien.png')), 'déplacé dans sa corbeille, pas effacé');
    assert.strictEqual(x.origine, 'creations');
    assert.strictEqual(await page.locator(fen('explo') + ' [data-a="viderCorbeille"]').count(), 0, 'pas de « Vider la corbeille » pour elle');
    await fermerFenetre('explo');
    // L'icône Corbeille du bureau ouvre l'explorateur sur la corbeille.
    await page.dblclick('[data-ico="corbeille"]'); await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo ancien") [data-a="exploRemettre"]');
    assert.ok((await page.textContent(fen('explo') + ' .fen-titre')).includes('Corbeille'));
    await clic(fen('explo') + ' .fic:has-text("Explo ancien") [data-a="exploRemettre"]');
    await bulle('Il est de retour dans « Mes dessins »');
    assert.ok(fs.existsSync(f), 'revenu dans Mes créations');
    assert.ok(!fs.existsSync(path.join(CORBEILLE, x.id, 'Explo ancien.png')), 'plus dans la corbeille');
    assert.ok(!lire(path.join(CORBEILLE, 'corbeille.json')).some((e) => e.id === x.id), 'retiré de la liste de la corbeille');
    // Hors de ses dossiers : refusé par Flocon (main.js), quoi qu'on lui envoie.
    const dehors = path.join(os.tmpdir(), 'flocon-hors-de-ses-dossiers.png'); fs.writeFileSync(dehors, 'x');
    const refus = await page.evaluate(async (dehors) => [await F.corbeilleMettre('creations', dehors), await F.corbeilleMettre('creations', dehors.replace(/[^\\]+$/, '') + '..\\' + 'x.png'), await F.corbeilleMettre('bd', '..\\..\\profil.json'), await F.corbeilleMettre('systeme', 'x'), await F.corbeilleRemettre('../../x')], dehors);
    assert.ok(refus.every((r) => !r || !r.ok), 'chemins refusés : ' + JSON.stringify(refus));
    assert.ok(fs.existsSync(dehors), 'rien n’a bougé hors de ses dossiers'); fs.unlinkSync(dehors);
    await fermerFenetre('explo');
  });
  await etape('Montrer à Papa : elle montre un dessin, le parent répond, la note arrive sur son bureau, elle la range', async () => {
    const carnet = () => { try { return lire(path.join(docs('Mes carnets'), 'montrer.json')); } catch (e) { return null; } };
    await page.dblclick('[data-ico="dessins"]'); await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo récent") [data-a="montrerExplo"]');
    assert.ok(!(carnet() || { montrees: [] }).montrees.length, 'rien n’est montré tout seul');
    assert.ok(/Montrer à un adulte/.test(await page.textContent(fen('explo') + ' .fic:has-text("Explo récent") [data-a="montrerExplo"]')), 'sans signature : « un adulte »');
    await clic(fen('explo') + ' .fic:has-text("Explo récent") [data-a="montrerExplo"]');
    // Une petite fenêtre lui propose d'écrire un mot ; « Annuler » ne montre rien.
    await page.waitForSelector('#montrer-mot textarea'); await clic('#montrer-mot [data-mot="non"]');
    await pause(500); assert.ok(!(carnet() || { montrees: [] }).montrees.length, 'annulé : rien de montré');
    await clic(fen('explo') + ' .fic:has-text("Explo récent") [data-a="montrerExplo"]');
    await page.fill('#montrer-mot textarea', 'Regarde mon rose !'); await clic('#montrer-mot [data-mot="oui"]');
    await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo récent") .montrer-etat');
    assert.deepStrictEqual(carnet().montrees.map((x) => x.titre), ['Explo récent'], 'seulement celui qu’elle a choisi');
    assert.strictEqual(carnet().montrees[0].mot, 'Regarde mon rose !', 'avec son mot');
    await fermerFenetre('explo');
    // L'Espace parent : la création montrée, avec son aperçu et sa date, et un champ pour répondre.
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('.montrer-p .montrer-p-item:has-text("Explo récent") .montrer-p-apercu img');
    await page.waitForSelector('.montrer-p .montrer-son-mot:has-text("Regarde mon rose")');
    assert.ok(/montré le/.test(await page.textContent('.montrer-p .montrer-p-item')), 'la date');
    assert.ok(/évitez les « Bravo » vides/.test(await page.textContent('.montrer-p .montrer-aide')), 'l’aide pour répondre');
    await page.fill('[data-in="montrerSigne"]', 'Papa');
    await page.fill('[data-in="montrerBrouillon"]', 'Ce rose est tout vif ! C’est une fenêtre ?');
    await clic('[data-a="montrerRepondre"]'); await page.waitForSelector('.montrer-p-rep');
    const r = carnet().montrees[0].reponse; assert.strictEqual(r.signe, 'Papa'); assert.strictEqual(r.texte, 'Ce rose est tout vif ! C’est une fenêtre ?');
    await clic('[data-a="fermerVoile"]'); await fermerFenetre('bureau:perso');
    // La note signée sur son bureau ; « Ranger » l'enlève, la réponse reste avec le dessin.
    await page.waitForSelector('#bureau-droite .montrer-note:has-text("Papa a regardé")');
    assert.ok(/C’est une fenêtre/.test(await page.textContent('#bureau-droite .montrer-note')));
    await clic('#bureau-droite [data-a="montrerRanger"]'); await page.waitForSelector('#bureau-droite .montrer-note', { state: 'detached' });
    assert.strictEqual(carnet().montrees[0].reponse.rangee, true);
    // Le bouton prend le mot du parent ; elle peut retirer ce qu'elle a montré.
    await page.dblclick('[data-ico="dessins"]'); await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo récent") .montrer-etat:has-text("Montré à Papa")');
    await clic(fen('explo') + ' .fic:has-text("Explo récent") [data-a="exploOuvrir"]'); await page.waitForSelector(fen('explo') + ' .montrer-rappel:has-text("Papa en a dit")');
    await clic(fen('explo') + ' .explo-outils [data-a="montrerRetirer"]'); await page.waitForSelector(fen('explo') + ' .explo-outils [data-a="montrerExplo"]:has-text("Montrer à Papa")');
    assert.strictEqual(carnet().montrees.length, 0, 'retiré de la liste');
    assert.ok(fs.existsSync(path.join(docs('Mes créations'), 'Explo récent.png')), 'le dessin lui-même ne bouge pas');
    await fermerFenetre('explo');
  });
  await etape('Montrer par le téléphone : la création est publiée avec une vignette et son mot, la réponse du téléphone devient une note', async () => {
    const copie = () => lire(path.join(BASE, 'boite', 'test', 'montrer.json'));
    await page.dblclick('[data-ico="dessins"]'); await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo récent") [data-a="montrerExplo"]');
    await clic(fen('explo') + ' .fic:has-text("Explo récent") [data-a="montrerExplo"]');
    await page.fill('#montrer-mot textarea', 'Pour toi, Papa'); await clic('#montrer-mot [data-mot="oui"]');
    await page.waitForSelector(fen('explo') + ' .fic:has-text("Explo récent") .montrer-etat');
    await fermerFenetre('explo'); await pause(1500);
    const m = copie().montrees.find((x) => x.titre === 'Explo récent');
    assert.ok(m && m.mot === 'Pour toi, Papa' && /^data:image\/jpeg;base64,/.test(m.vignette || ''), 'publiée avec son mot et une vignette');
    assert.ok(!JSON.stringify(copie()).includes('Mes créations'), 'le chemin de ses fichiers ne part pas');
    fs.writeFileSync(path.join(BASE, 'enfants', 'test', 'montrer-reponses.json'), JSON.stringify([{ id: 'tel-robot-m', cle: m.ref, texte: 'Je l’accroche dans mon bureau !', signe: 'Papa', le: new Date(Date.now() + 1000).toISOString() }]));
    // Ce que son Flocon fait à l'ouverture de sa session et toutes les 30 secondes (sans relancer : la séance continue).
    await page.evaluate(() => montrerImporter());
    await page.waitForSelector('#bureau-droite .montrer-note:has-text("Je l’accroche")', { timeout: 20000 });
    await clic('#bureau-droite [data-a="montrerRanger"]'); await page.waitForSelector('#bureau-droite .montrer-note', { state: 'detached' });
    await page.evaluate(() => montrerImporter()); await pause(1500);
    assert.strictEqual(await page.locator('#bureau-droite .montrer-note').count(), 0, 'rangée, elle ne revient pas');
    fs.rmSync(path.join(BASE, 'enfants', 'test', 'montrer-reponses.json'), { force: true });
    await page.evaluate(async () => { await montrerChanger(MON().retirer(MO.d, MO.d.montrees[0].cle)); });
  });
  await etape('Transparence : le parent est passé dans l’Espace parent, une petite phrase à la séance suivante, une fois par jour', async () => {
    const rp = profil().regardParent;
    assert.ok(rp && rp.le && rp.creations === true, 'le passage du parent est noté, avec des créations à regarder : ' + JSON.stringify(rp));
    assert.deepStrictEqual(Object.keys(rp).sort(), ['creations', 'ditLe', 'ditPour', 'le'], 'rien d’autre n’est noté (pas ce qui a été regardé)');
    assert.strictEqual(await page.locator('#bureau-droite .regard-parent').count(), 0, 'rien pendant la séance où le parent est passé');
    // Ce que fait le début de la séance suivante : la phrase arrive dans la colonne de droite, signée comme « Montrer à Papa ».
    await page.evaluate(() => regardAuBureau());
    await page.waitForSelector('#bureau-droite .regard-parent');
    assert.strictEqual((await page.textContent('#bureau-droite .regard-parent')).trim(), 'Papa a regardé tes créations aujourd’hui.');
    assert.strictEqual(await page.locator('#bureau-droite .regard-parent button, #bureau-droite .regard-parent img').count(), 0, 'discrète : ni bouton ni image');
    await page.waitForFunction(() => S.profil.regardParent && S.profil.regardParent.ditLe);
    await pause(300); assert.ok(profil().regardParent.ditLe, 'la phrase dite est notée dans son profil');
    // Une fois par jour au plus : même si le parent repasse, plus de phrase aujourd'hui.
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234'); await page.waitForSelector('[data-in="pJetons"]');
    await clic('[data-a="fermerVoile"]'); await fermerFenetre('bureau:perso');
    await page.evaluate(() => regardAuBureau());
    assert.strictEqual(await page.locator('#bureau-droite .regard-parent').count(), 0, 'pas deux phrases le même jour');
  });
  // ---------- Le permis sur le bureau : les missions faites pour de vrai (niveau 1, vers le niveau 2) ----------
  await etape('Permis : les missions du bureau faites pour de vrai sont cochées toutes seules', async () => {
    // Plus haut, elle a rangé une icône, trouvé « kolorillage » avec la loupe, ouvert un dessin dans « Mes dessins »,
    // jeté puis remis un dessin : personne n'a rien coché.
    const m = profil().missions || {};
    for (const id of ['icone', 'loupe', 'explo', 'corbeille']) assert.strictEqual(m['2-b-' + id], true, 'mission du bureau « ' + id + ' » vue toute seule : ' + JSON.stringify(m));
    // Rien pour un niveau plus loin, même si elle a déjà réduit une fenêtre et fait un clic droit sur le bureau.
    assert.ok(!Object.keys(m).some((k) => /^[34]-b-/.test(k)), 'seulement les missions du niveau suivant : ' + JSON.stringify(m));
    assert.ok(Object.keys(m).filter((k) => k.includes('-b-')).every((k) => m[k] === true), 'seulement « fait » : rien d’autre n’est gardé');
    await tuile('Mon permis'); await page.waitForSelector('.permis-niveau[data-n="2"] .permis-bureau');
    for (const id of ['icone', 'loupe', 'explo', 'corbeille']) await page.waitForSelector(`[data-a="mission"][data-k="2-b-${id}"].on`);
    assert.ok((await page.textContent('.permis-niveau[data-n="2"] .permis-bureau')).includes('Tu déplaces tes fenêtres'), 'ce que le niveau 2 change sur le bureau');
    await page.waitForSelector('.encours-bureau:has-text("Toutes les missions du bureau sont faites")');
    await retour(); await page.waitForFunction(() => !S.vue);
  });
  // ---------- Mon studio de films ----------
  const dossierFilm = () => { const d = path.join(os.homedir(), 'Documents', 'Mes animations'); return path.join(d, fs.readdirSync(d).find((x) => fs.existsSync(path.join(d, x, 'film.json')))); };
  const nbImages = () => page.evaluate(() => FILM.p.images.length);
  await etape('Mon film : le studio s’ouvre avec la caméra', async () => {
    await rubrique('Je crée'); await tuile('Mon film');
    await page.fill('[data-in="filmTitre"]', 'La grande évasion'); await clic('[data-a="filmNouveau"]');
    await page.waitForFunction(() => FILM.flux && document.getElementById('anim-video').readyState >= 2, null, { timeout: 15000 });
    assert.strictEqual(lire(path.join(dossierFilm(), 'film.json')).titre, 'La grande évasion');
  });
  await etape('Mon film : le gros bouton et la barre d’espace prennent les photos', async () => {
    for (let i = 0; i < 3; i++) await clic('.declencheur');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => FILM.p.images.length === 4, null, { timeout: 10000 });
    await pause(800);
    assert.strictEqual(fs.readdirSync(dossierFilm()).filter((x) => x.endsWith('.jpg')).length, 4, '4 photos sur le disque');
    assert.strictEqual(await page.locator('.frise-film .vignette').count(), 4);
    assert.ok(await page.evaluate(() => getComputedStyle(document.getElementById('anim-oignon')).display === 'block'), 'image fantôme visible');
  });
  await etape('Mon film : copier, jeter, annuler dans la frise', async () => {
    await clic('[data-a="filmChoisir"][data-i="1"]'); await clic('[data-a="filmDupliquer"]');
    assert.strictEqual(await nbImages(), 5);
    await clic('[data-a="filmEffacer"]'); assert.strictEqual(await nbImages(), 4);
    await clic('.actions-frise [data-a="filmChoisir"]'); await clic('[data-a="filmAnnuler"]');
    assert.strictEqual(await nbImages(), 3); await pause(800);
    assert.strictEqual(lire(path.join(dossierFilm(), 'film.json')).images.length, 3, 'frise enregistrée');
  });
  await etape('Mon film : les photos de son appareil photo', async () => {
    const jpg = path.join(dossierFilm(), fs.readdirSync(dossierFilm()).find((x) => x.endsWith('.jpg')));
    const mesPhotos = path.join(os.homedir(), 'Pictures', 'Mes photos', '2026-11-28'); fs.mkdirSync(mesPhotos, { recursive: true });
    fs.copyFileSync(jpg, path.join(mesPhotos, 'PICT0001.JPG')); fs.copyFileSync(jpg, path.join(mesPhotos, 'PICT0002.JPG'));
    await clic('[data-a="filmPhotos"]'); await clic('[data-a="filmToutPrendre"][data-k="0"]');
    await clic('[data-a="filmAjouterPhotos"]');
    await page.waitForFunction(() => FILM.p.images.length === 5, null, { timeout: 15000 });
  });
  await etape('Mon film : fond vert avec un décor à elle, filtre, musique', async () => {
    const decors = path.join(os.homedir(), 'Pictures', 'Mes décors'); fs.mkdirSync(decors, { recursive: true });
    fs.copyFileSync(path.join(os.homedir(), 'Pictures', 'Mes photos', '2026-11-28', 'PICT0001.JPG'), path.join(decors, 'chateau.jpg'));
    await clic('[data-a="filmOnglet"][data-o="vert"]'); await clic('[data-a="filmVert"]');
    await clic('[data-a="filmDecor"][data-r="mer"]');
    await page.waitForSelector('[data-a="filmDecor"][data-r$="chateau.jpg"]', { timeout: 10000 });
    await clic('[data-a="filmDecor"][data-r$="chateau.jpg"]');
    await page.waitForFunction(() => FILM.decor && FILM.decor.bmp, null, { timeout: 10000 });
    // la caméra simulée filme sur fond vert : le vert doit disparaître
    const transparent = await page.evaluate(() => { const v = document.getElementById('anim-video'); const c = document.createElement('canvas'); c.width = 64; c.height = 48; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 48); const im = x.getImageData(0, 0, 64, 48); detourer(im, FILM.p.vert.couleur, FILM.p.vert.tolerance); let z = 0; for (let i = 3; i < im.data.length; i += 4) if (im.data[i] < 128) z++; return z / (64 * 48); });
    assert.ok(transparent > 0.2, 'une bonne partie de l’image est détourée (' + Math.round(transparent * 100) + ' %)');
    await clic('[data-a="filmOnglet"][data-o="filtre"]'); await clic('[data-a="filmFiltre"][data-f="vieux"]');
    await clic('[data-a="filmOnglet"][data-o="musique"]'); await clic('[data-a="filmMusique"][data-m="aventure"]');
    await pause(800);
    const f = lire(path.join(dossierFilm(), 'film.json'));
    assert.ok(f.vert.actif && f.vert.decor.type === 'fichier' && f.filtre === 'vieux' && f.musique === 'aventure', 'réglages enregistrés');
  });
  await etape('Mon film : lecture, puis sa voix enregistrée sur le film', async () => {
    await clic('[data-a="filmLecture"]'); await pause(1500);
    assert.ok(await page.evaluate(() => !!FILM.lecture), 'le film se joue'); await clic('[data-a="filmLecture"]');
    await clic('[data-a="filmOnglet"][data-o="voix"]'); await clic('[data-a="filmVoix"]');
    await page.waitForFunction(() => FILM.p.voix, null, { timeout: 30000 });
    assert.ok(fs.statSync(path.join(dossierFilm(), await page.evaluate(() => FILM.p.voix))).size > 1000, 'voix sur le disque');
  });
  await etape('Mon film : « Faire mon film » le range dans la galerie', async () => {
    await clic('[data-a="filmFaire"]');
    await page.waitForSelector('.bravo-film', { timeout: 60000 });
    const nomF = creationsAvec(/^La grande évasion\.(mp4|webm)$/)[0];
    assert.ok(nomF, 'vidéo dans Mes créations : ' + fs.readdirSync(docs('Mes créations')).join(', '));
    const f = path.join(docs('Mes créations'), nomF);
    assert.ok(fs.statSync(f).size > 20000, 'vidéo non vide (' + nomF + ')');
    await clic('[data-a="filmGalerie"]'); await page.waitForSelector('.fen[data-type="explo"] .explo video');
    assert.ok(await page.evaluate(() => !FILM.flux), 'caméra éteinte en quittant le studio');
    await fermerFenetre('explo');
  });
  await etape('Mon film : réduire la fenêtre éteint la caméra, la rouvrir la rallume', async () => {
    await rubrique('Je crée'); await tuile('Mon film'); await clic('[data-a="filmOuvrir"] >> nth=0');
    await page.waitForFunction(() => FILM.flux && document.getElementById('anim-video').readyState >= 2, null, { timeout: 15000 });
    await clic(fen('interne:animation') + ' [data-a="fenReduire"]');
    await page.waitForFunction(() => !FILM.flux && !document.getElementById('anim-video'));
    await bulle('éteint la caméra');
    await clic('#taches-centre [data-k="interne:animation"]');
    await page.waitForFunction(() => FILM.flux && FILM.p && FILM.p.titre === 'La grande évasion' && document.getElementById('anim-video').readyState >= 2, null, { timeout: 15000 });
    await fermerFenetre('interne:animation'); await page.waitForFunction(() => !S.vue && !FILM.flux);
  });
  await etape('Mon film : « Réduire » pendant le 3-2-1 de « Ma voix » coupe le micro', async () => {
    // Chaque flux du micro est noté, pour vérifier qu'il est bien coupé (toutes ses pistes « ended »).
    await page.evaluate(() => { if (window.fluxMicro) return; window.fluxMicro = []; const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const f = await gum(c); if (c && c.audio) window.fluxMicro.push(f); return f; }; });
    await rubrique('Je crée'); await tuile('Mon film'); await clic('[data-a="filmOuvrir"] >> nth=0');
    await page.waitForFunction(() => FILM.flux && FILM.p && document.getElementById('anim-video').readyState >= 2, null, { timeout: 15000 });
    const voixAvant = await page.evaluate(() => FILM.p.voix);
    await clic('[data-a="filmOnglet"][data-o="voix"]'); await clic('[data-a="filmVoix"]');
    await page.waitForFunction(() => FILM.voix && FILM.voix.etat === 'compte' && window.fluxMicro.length);
    await clic(fen('interne:animation') + ' [data-a="fenReduire"]');
    await page.waitForFunction(() => !document.getElementById('anim-video'));
    await pause(4500); // le 3-2-1 est passé
    const r = await page.evaluate(() => ({ voix: FILM.voix, lecture: !!FILM.lecture, actives: window.fluxMicro.flatMap((f) => f.getTracks()).filter((t) => t.readyState !== 'ended').length }));
    assert.deepStrictEqual(r, { voix: null, lecture: false, actives: 0 }, 'micro coupé, rien n’enregistre fenêtre cachée');
    await clic('#taches-centre [data-k="interne:animation"]');
    await page.waitForFunction(() => FILM.flux && FILM.p && document.getElementById('anim-video'), null, { timeout: 15000 });
    assert.strictEqual(await page.evaluate(() => FILM.p.voix), voixAvant, 'sa voix d’avant est gardée');
    await fermerFenetre('interne:animation'); await page.waitForFunction(() => !S.vue && !FILM.flux);
  });
  // ---------- Mes mains ----------
  await etape('Mes mains : ce que j’ai à la maison filtre les défis', async () => {
    await rubrique('Je crée'); await tuile('Bricolage'); // anciennement « Mes mains »
    assert.ok(await page.locator('.carte-defi').count() >= 30, 'au moins 30 défis');
    await clic('[data-a="mainsPlacard"]');
    for (const id of ['papier', 'scotch', 'regle', 'spaghettis', 'chamallows', 'ficelle', 'ciseaux']) await clic(`[data-a="mainsPlacardCocher"][data-id="${id}"]`);
    await clic('[data-a="mainsPlacardFini"]');
    const titres = await page.$$eval('.carte-defi b', (l) => l.map((x) => x.textContent));
    assert.ok(titres.includes('La tour spaghettis-chamallow') && !titres.includes('Sauvez l’œuf !'), 'seulement les défis faisables : ' + titres.join(', '));
  });
  await etape('Mes mains : la pause bricolage arrête le temps d’écran', async () => {
    await clic('[data-a="mainsOuvrir"][data-id="tour-spaghettis"]');
    await clic('[data-a="mainsAide"]'); assert.strictEqual(await page.locator('.indices li').count(), 1, 'un indice à la fois');
    await clic('[data-a="mainsPartir"]'); await page.waitForSelector('.pause-mains');
    const d = demande(); assert.ok(d.pause && d.pause.sessionId === d.sessionId, 'pause transmise au gardien');
    const avant = lire(path.join(BASE, 'enfants', 'test', 'etat.json')).session.minutes;
    tic(); tic();
    const e = lire(path.join(BASE, 'enfants', 'test', 'etat.json'));
    assert.strictEqual(e.session.minutes, avant, 'le temps d’écran ne bouge pas pendant la pause');
    // (le décompte précis des minutes de pause est vérifié par les tests de la tirelire)
    await clic('[data-a="mainsEtape"]'); await clic('[data-a="mainsBloquee"]');
    assert.strictEqual(await page.locator('.etapes-pause li.on').count(), 1, 'une étape en cours');
    assert.ok((await page.textContent('#mains-pouce')).length > 10, 'un coup de pouce sous forme de question');
  });
  await etape('Mes mains : photo de la création, mesure et réussite', async () => {
    await clic('[data-a="mainsFini"]');
    assert.ok(!demande().pause, 'pause terminée');
    await page.waitForFunction(() => { const v = document.getElementById('mains-video'); return v && v.readyState >= 2; }, null, { timeout: 15000 });
    await clic('[data-a="mainsClic"]'); await page.waitForSelector('.ecran-photo img', { timeout: 10000 });
    await page.fill('[data-in="mainsMesure"]', '54'); await page.fill('[data-in="mainsAmeliore"]', 'Une base en triangle'); await clic('[data-a="mainsHumeur"][data-h="reussi"]');
    await clic('[data-a="mainsEnregistrer"]'); await page.waitForSelector('.bravo-mains');
    assert.ok(fs.existsSync(path.join(os.homedir(), 'Documents', 'Mes créations', 'Défi La tour spaghettis-chamallow.jpg')), 'photo dans la galerie');
    const p = lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json'));
    assert.strictEqual(p.defisMains['tour-spaghettis'][0].mesure, '54');
    assert.strictEqual(p.defisMains['tour-spaghettis'][0].ameliore, 'Une base en triangle');
    await retour(); await retour();
  });
  // ---------- Écrire, dessiner, construire : et sortir de l'écran ----------
  await etape('Histoire à choix : jouer une histoire prête, puis « Ma première histoire » question par question', async () => {
    await rubrique('J’écris'); await tuile('Histoire à choix');
    assert.strictEqual(await page.locator('[data-a="hPret"]').count(), 3, 'trois histoires prêtes');
    await clic('[data-a="hPret"][data-id="chat"]'); await page.waitForSelector('.page-jeu:has-text("Moustache")');
    await clic('.choix-jeu button >> nth=0'); await clic('.choix-jeu button >> nth=0'); await page.waitForSelector('.fin-jeu');
    await clic('.fin-jeu [data-a="hGuideCreer"]'); await page.waitForSelector('[data-in="hgTexte"]');
    await page.fill('[data-in="hgTitre"]', 'La cabane'); await page.fill('[data-in="hgTexte"]', 'Au fond du bois, il y a une cabane.');
    await clic('[data-a="hGuideSuivant"]'); await page.waitForSelector('[data-in="hgChoix"]');
    await clic('[data-a="hGuideSuivant"]'); await page.waitForSelector('.toast:has-text("Écris les deux choix")');
    await page.fill('[data-in="hgChoix"][data-i="0"]', 'Entrer dans la cabane'); await page.fill('[data-in="hgChoix"][data-i="1"]', 'Faire le tour');
    await clic('[data-a="hGuideSuivant"]'); await page.waitForSelector('h3:has-text("Si on choisit « Entrer dans la cabane »")');
    await pause(1200);
    const h = fs.readdirSync(docs('Mes histoires')).filter((f) => f.endsWith('.json')).map((f) => lire(path.join(docs('Mes histoires'), f))).find((x) => x.titre === 'La cabane');
    assert.ok(h && h.guide && h.guide.etape === 2 && h.pages.length === 7, 'histoire guidée enregistrée : sept pages, question 3');
    assert.strictEqual(h.pages.find((p) => p.id === 'a').titre, 'Entrer dans la cabane');
    await retour(); await page.waitForSelector('[data-a="hPret"]');
    fs.readdirSync(docs('Mes histoires')).forEach((f) => fs.rmSync(path.join(docs('Mes histoires'), f), { force: true }));
    await retour();
  });
  await etape('Histoire à choix : pages reliées, partie jouée, livret imprimé', async () => {
    await rubrique('J’écris'); await tuile('Histoire à choix');
    await clic('.h-libre summary'); await page.fill('[data-in="hNouveau"]', 'Le grenier secret'); await clic('[data-a="hCreer"]');
    await page.fill('[data-in="hTexte"]', 'Dans le grenier, une petite porte.');
    await clic('[data-a="hAjouterChoix"]'); await page.fill('[data-in="hChoixTexte"][data-i="0"]', 'Ouvrir la porte');
    await clic('[data-a="hAjouterChoix"]'); await page.fill('[data-in="hChoixTexte"][data-i="1"]', 'Appeler maman');
    await clic('[data-a="hCreerSuite"][data-i="0"]'); await clic('[data-a="hCreerSuite"][data-i="1"]');
    await clic('.noeud:has-text("Ouvrir la porte")'); await page.fill('[data-in="hTexte"]', 'Un escalier descend dans le noir.'); await clic('[data-a="hFin"][data-f="bonne"]');
    await clic('.noeud:has-text("Appeler maman")'); await page.fill('[data-in="hTexte"]', 'La porte a disparu.'); await clic('[data-a="hFin"][data-f="drole"]');
    await page.waitForSelector('.bien');
    await clic('[data-a="hJouer"]'); await clic('.choix-jeu button >> nth=0'); await page.waitForSelector('.fin-jeu');
    await clic('[data-a="hEcrire"]'); await clic('[data-a="hImprimer"]');
    for (let t = 0; t < 40 && !creationsAvec(/^Le grenier secret\.pdf$/).length; t++) await pause(500);
    assert.ok(creationsAvec(/^Le grenier secret\.pdf$/).length, 'livret PDF dans Mes créations');
    const h = lire(path.join(docs('Mes histoires'), fs.readdirSync(docs('Mes histoires')).find((f) => f.endsWith('.json'))));
    assert.strictEqual(h.pages.length, 3); assert.strictEqual(h.pages.filter((x) => x.fin).length, 2);
    await retour(); await retour();
  });
  await etape('Ma BD : planches vides imprimées, planche dessinée photographiée, bulles, album', async () => {
    await rubrique('J’écris'); await tuile('Ma BD');
    await clic('[data-a="bdVidesDirect"]'); await clic('[data-a="bdImprimerVides"]'); await pause(3000);
    assert.ok(creationsAvec(/^Planches de BD vides\.pdf$/).length, 'planches vides');
    await clic('#atelier-vides [data-a="bdVides"]');
    await page.fill('[data-in="bdNouveau"]', 'Les aventures de Givre'); await clic('[data-a="bdCreer"]');
    await clic('[data-a="bdPhotoPlanche"]'); await page.waitForFunction(() => { const v = document.getElementById('bd-video'); return v && v.readyState >= 2; }, null, { timeout: 15000 });
    await clic('[data-a="bdClic"]'); await page.waitForSelector('.carte-album:has-text("dessinée sur papier")', { timeout: 15000 });
    await clic('[data-a="bdAjouter"][data-g="g4"]'); await clic('[data-a="bdBulle"][data-t="parole"]'); await page.fill('[data-in="bdTexteBulle"]', 'On part !');
    await retour(); await clic('[data-a="bdImprimerAlbum"]'); await pause(4000);
    assert.ok(creationsAvec(/^Les aventures de Givre\.pdf$/).length, 'album PDF');
    const a = lire(path.join(docs('Mes BD'), fs.readdirSync(docs('Mes BD')).find((f) => f.endsWith('.json'))));
    assert.strictEqual(a.planches.length, 2); assert.strictEqual(a.planches[1].cases[0].bulles[0].texte, 'On part !');
    await retour(); await retour();
  });
  await etape('Ma BD : recadrer une image, orienter une bulle, taille du texte, bruitage', async () => {
    await rubrique('J’écris'); await tuile('Ma BD');
    await page.fill('[data-in="bdNouveau"]', 'Robot BD'); await clic('[data-a="bdCreer"]'); await pause(400);
    await clic('[data-a="bdAjouter"][data-g="g4"]'); await pause(300);
    await clic('[data-a="bdImages"]'); await pause(800); await clic('[data-a="bdChoisirImage"] >> nth=0'); await pause(300);
    await plusOutils('bd'); await clic('[data-a="bdZoom"][data-d="1"]'); await clic('[data-a="bdZoom"][data-d="1"]');
    const im = await page.locator('[data-cadrer="0"]').boundingBox();
    await page.mouse.move(im.x + im.width / 2, im.y + im.height / 2); await page.mouse.down();
    await page.mouse.move(im.x + im.width / 2 + 50, im.y + im.height / 2 + 30, { steps: 5 }); await page.mouse.up(); await pause(300);
    await clic('[data-a="bdCase"][data-i="0"]');
    await clic('[data-a="bdBulle"][data-t="parole"]'); await page.fill('[data-in="bdTexteBulle"]', 'Salut');
    await clic('[data-a="bdPointe"][data-q="hd"]'); await clic('[data-a="bdTaille"][data-t="g"]');
    await clic('[data-a="bdEffets"]'); await clic('[data-a="bdEffet"][data-k="0"]');
    const c0 = await page.evaluate(() => album().planches[0].cases[0]);
    assert.ok(c0.cadrage && c0.cadrage.z === 1.5, 'cadrage enregistré : ' + JSON.stringify(c0.cadrage));
    assert.strictEqual(c0.bulles[0].queue, 'hd'); assert.strictEqual(c0.bulles[0].taille, 'g'); assert.strictEqual(c0.bulles[1].type, 'effet');
    await clic('[data-a="bdRecentrer"]');
    assert.strictEqual(await page.evaluate(() => album().planches[0].cases[0].cadrage.z), 1, 'recentrer');
    await retour(); await clic('[data-a="bdImprimerAlbum"]'); await pause(4000);
    assert.ok(creationsAvec(/^Robot BD\.pdf$/).length, 'album PDF avec cadrage et bruitage');
    await retour(); await retour();
  });
  await etape('Ma BD : dessiner dans une case, décor de Flocon, mon personnage détouré, feuille de personnages', async () => {
    await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 600; c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#efece4'; x.fillRect(0, 0, 600, 800);
      x.lineWidth = 8; x.strokeStyle = '#111'; x.beginPath(); x.arc(300, 220, 110, 0, Math.PI * 2); x.stroke(); x.fillStyle = '#2E7D32'; x.fillRect(220, 340, 160, 260); x.strokeRect(220, 340, 160, 260);
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); await F.creationPhoto('Dessin de Lila', new Uint8Array(await b.arrayBuffer()), 'jpg');
    });
    await rubrique('J’écris'); await tuile('Ma BD');
    await page.fill('[data-in="bdNouveau"]', 'BD des personnages'); await clic('[data-a="bdCreer"]'); await pause(400);
    await clic('[data-a="bdAjouter"][data-g="g4"]'); await pause(300);
    await clic('[data-a="bdImages"]'); await pause(800);
    assert.ok(await page.locator('.bd-choix [data-f="1"]').count() >= 20, 'les décors de Flocon sont proposés');
    await clic('.bd-choix [data-f="1"] >> nth=0'); await pause(300);
    await clic('#bd-planche .vignette-bd >> nth=1'); await clic('[data-a="bdDessiner"]'); await page.waitForSelector('#bdd-trait'); await pause(400);
    const b = await page.locator('#bdd-trait').boundingBox();
    await page.mouse.move(b.x + 40, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 160, b.y + 140, { steps: 8 }); await page.mouse.up();
    await clic('#bd-dessin [data-bdd="garder"]'); await page.waitForFunction(() => !document.getElementById('bd-dessin'), null, { timeout: 10000 });
    assert.ok(await page.evaluate(() => /\.png$/.test(planche().cases[1].img) && planche().cases[1].imgFlocon === false), 'dessin enregistré dans la case');
    await clic('[data-a="bdBanque"]'); await page.waitForSelector('.bd-msg-crea');
    await clic('.bd-msg-crea [data-a="bdPersoNouveau"]'); await clic('[data-a="bdNouveauImages"]'); await pause(500);
    const k = await page.evaluate(() => [...document.querySelectorAll('[data-a="bdNouveauImage"]')].findIndex((e) => /Dessin de Lila/.test(e.dataset.c)));
    await clic(`[data-a="bdNouveauImage"] >> nth=${k}`); await page.waitForSelector('#bd-detoure');
    await page.fill('[data-in="bdPersoNom"]', 'Lila'); await clic('[data-a="bdPersoGarder"]');
    await page.waitForFunction(() => { const c = planche().cases[S.vue.casesel]; return c.persos && c.persos.length === 1; }, null, { timeout: 10000 });
    assert.ok(fs.existsSync(path.join(docs('Mes personnages'), 'Lila.png')), 'Lila rangée dans Mes personnages');
    // La taille de départ dépend maintenant du découpage de la planche (Petit/Moyen/Grand) : on compare avant/après.
    const l0 = await page.evaluate(() => planche().cases[S.vue.casesel].persos[0].l);
    await clic('[data-a="bdPersoTaille"][data-d="1"]'); await clic('[data-a="bdPersoRetourner"]');
    const q = await page.evaluate(() => planche().cases[S.vue.casesel].persos[0]);
    assert.ok(q.l === Math.max(8, Math.min(150, Math.round(l0 + 4))) && q.l > l0 && q.flip === true, 'personnage agrandi et retourné (' + l0 + ' → ' + q.l + ')');
    await clic('[data-a="bdPersoTailleFixe"][data-k="p"]');
    await page.waitForFunction(() => planche().cases[S.vue.casesel].persos[0].t === 'p', null, { timeout: 10000 }); // taille « Petit » choisie
    await clic('[data-a="bdFeuille"]'); await clic('[data-a="bdFeuilleChoix"] >> nth=0'); await clic('[data-a="bdFeuilleMode"][data-k="quadrillage"]');
    await clic('[data-a="bdFeuilleImprimer"]'); await pause(3500);
    assert.ok(creationsAvec(/^Mes personnages à reproduire\.pdf$/).length, 'feuille au quadrillage');
    await retour(); await clic('[data-a="bdImprimerAlbum"]'); await pause(4000);
    assert.ok(creationsAvec(/^BD des personnages\.pdf$/).length, 'album avec personnage');
    await retour(); await retour();
  });
  await etape('Coloriages : mandala imprimé, coloriage magique vérifié', async () => {
    await parDessiner('colorier', 'coloriages');
    await clic('[data-a="colMode"][data-m="mandala"]'); await clic('#col-svg path >> nth=0'); await clic('[data-a="colImprimer"]'); await pause(3000);
    assert.ok(creationsAvec(/^Mandala\.pdf$/).length, 'mandala PDF');
    await retour(); await clic('[data-a="colMode"][data-m="magique"]'); await clic('[data-a="colMagie"][data-t="tables69"]');
    await page.evaluate(() => { const v = S.vue; const k = Object.keys(SPRITES); const sp = SPRITES[v.sprite || k[v.graine % k.length]]; const p = preparerMagie(sp, 'tables69', v.graine); p.r.liste.forEach((z, i) => { COL.peint['z' + i] = sp.couleurs[z.ch]; }); });
    await clic('[data-a="colVerifier"]'); await page.waitForSelector('.bravo-col');
    await clic('[data-a="colGarder"]');
    for (let i = 0; i < 20 && !creationsAvec(/^Coloriage .*\.png$/).length; i++) await pause(500); // l'écriture du fichier peut prendre plus d'1 s sur la machine de test
    assert.ok(creationsAvec(/^Coloriage .*\.png$/).length, 'coloriage dans la galerie');
    await retour(); await retour();
  });
  await etape('Histoire à choix : image de page, objet à trouver, choix sous condition', async () => {
    await rubrique('J’écris'); await tuile('Histoire à choix');
    await clic('.h-libre summary'); await page.fill('[data-in="hNouveau"]', 'La clé du phare'); await clic('[data-a="hCreer"]');
    await page.fill('[data-in="hTexte"]', 'Le phare est fermé. Il y a une barque sur la plage.');
    await clic('[data-a="hImages"]'); await clic('[data-a="hChoisirImage"] >> nth=0'); await page.waitForSelector('.h-image');
    await clic('[data-a="hAjouterChoix"]'); await page.fill('[data-in="hChoixTexte"][data-i="0"]', 'La barque');
    await clic('[data-a="hAjouterChoix"]'); await page.fill('[data-in="hChoixTexte"][data-i="1"]', 'Le phare');
    await clic('[data-a="hCreerSuite"][data-i="0"]'); await clic('[data-a="hCreerSuite"][data-i="1"]');
    await clic('.noeud:has-text("La barque")'); await page.fill('[data-in="hTexte"]', 'Dans la barque, une clé !');
    await plusOutils('histoires'); await clic('[data-a="hObjet"]'); await clic('[data-a="hObjetEmoji"][data-e="🔑"]'); await page.fill('[data-in="hObjetNom"]', 'la clé');
    await clic('[data-a="hCam"]'); await page.waitForFunction(() => { const v = document.getElementById('h-video'); return v && v.readyState >= 2; }, null, { timeout: 15000 });
    await clic('[data-a="hClic"]'); await page.waitForSelector('.h-image', { timeout: 15000 });
    await clic('[data-a="hAjouterChoix"]'); await page.fill('[data-in="hChoixTexte"][data-i="0"]', 'Aller au phare');
    await page.selectOption('[data-in="hChoixVers"][data-i="0"]', { label: 'Le phare' });
    await clic('.noeud:has-text("Le phare")'); await page.fill('[data-in="hTexte"]', 'Tout en haut, la lumière brille.'); await clic('[data-a="hFin"][data-f="bonne"]');
    await clic('.noeud >> nth=0'); await page.selectOption('[data-in="hChoixRequis"][data-i="1"]', 'la clé'); await page.waitForSelector('.bien');
    await clic('[data-a="hJouer"]'); await page.waitForSelector('.choix-jeu button.bloque');
    await clic('.choix-jeu button >> nth=0'); await page.waitForSelector('.trouve-jeu'); await page.waitForSelector('.sac-jeu:has-text("la clé")');
    await clic('.choix-jeu button >> nth=0'); await page.waitForSelector('.fin-jeu');
    await clic('[data-a="hEcrire"]'); await clic('[data-a="hImprimer"]');
    // Le livret s'écrit en quelques secondes, plus sur une machine lente : on attend le fichier lui-même (20 s au plus).
    for (let t = 0; t < 40 && !creationsAvec(/^La clé du phare\.pdf$/).length; t++) await pause(500);
    assert.ok(creationsAvec(/^La clé du phare\.pdf$/).length, 'livret PDF avec objets');
    assert.ok(creationsAvec(/^Histoire La clé du phare.*\.jpg$/).length, 'photo du dessin de la page');
    const h = fs.readdirSync(docs('Mes histoires')).filter((f) => f.endsWith('.json')).map((f) => lire(path.join(docs('Mes histoires'), f))).find((x) => x.titre === 'La clé du phare');
    assert.ok(h.pages[0].image && h.pages[1].image, 'images des pages');
    assert.strictEqual(h.pages[1].objet.nom, 'la clé'); assert.strictEqual(h.pages[0].choix[1].requis, 'la clé');
    await retour(); await retour();
  });
  await etape('Coloriages : nouveaux dessins en pixels, mon dessin au feutre devient un coloriage', async () => {
    await parDessiner('colorier', 'coloriages');
    await clic('[data-a="colMode"][data-m="pixel"]');
    for (const k of ['chouette', 'baleine', 'cactus', 'papillon', 'robot', 'voiture', 'pingouin', 'fraise', 'chateau']) { await clic(`[data-a="colSprite"][data-s="${k}"]`); await page.waitForSelector('#col-svg rect.px'); }
    await retour(); await clic('[data-a="colMode"][data-m="dessin"]');
    await clic('[data-a="coldCam"]'); await page.waitForFunction(() => { const v = document.getElementById('cold-video'); return v && v.readyState >= 2; }, null, { timeout: 15000 });
    await clic('[data-a="coldClic"]'); await page.waitForSelector('#cold-toile', { timeout: 15000 });
    assert.ok(await page.evaluate(() => COLD.cam === null), 'caméra coupée');
    const b = await page.locator('#cold-toile').boundingBox(); await clic('[data-a="colPinceau"][data-i="2"]'); await page.mouse.click(b.x + 10, b.y + 10);
    await clic('[data-a="coldSensib"][data-s="5"]'); await clic('[data-a="coldImprimer"]'); await pause(3000);
    assert.ok(creationsAvec(/^Mon dessin en coloriage\.pdf$/).length, 'mon dessin en PDF');
    await clic('[data-a="colGarder"]'); await pause(1000);
    assert.ok(creationsAvec(/^Mon coloriage .*\.png$/).length, 'mon coloriage dans la galerie');
    await retour(); await retour();
  });
  await etape('Mes pixels et mes perles : dessin au pot et au miroir, animation, plan de perles à l’échelle', async () => {
    await parDessiner('colorier', 'coloriages');
    await clic('[data-a="colMode"][data-m="mespixels"]'); await clic('[data-a="pxNouveau"][data-n="16"]');
    await page.waitForSelector('#px-toile');
    const b = await page.locator('#px-toile').boundingBox(); const t = b.width / 16;
    await clic('[data-a="pxCouleur"][data-i="11"]'); await clic('[data-a="pxOutil"][data-o="pot"]'); await page.mouse.click(b.x + 3, b.y + 3);
    assert.ok(await page.evaluate(() => /^l+$/.test(pxCourant().images[0])), 'le pot remplit tout le dessin');
    if (!(await page.evaluate(() => outilsPlus('pixels')))) await clic('[data-a="outilsPlus"][data-k="pixels"]');
    await clic('[data-a="pxMiroir"]'); await clic('[data-a="pxOutil"][data-o="crayon"]'); await clic('[data-a="pxCouleur"][data-i="4"]');
    await page.mouse.click(b.x + 1.5 * t, b.y + 4.5 * t);
    assert.deepStrictEqual(await page.evaluate(() => { const s = pxCourant().images[0]; return [s[4 * 16 + 1], s[4 * 16 + 14]]; }), ['e', 'e'], 'le miroir dessine des deux côtés');
    await clic('[data-a="pxAjoutImage"]'); await clic('[data-a="pxAnnuler"]');
    assert.strictEqual(await page.evaluate(() => pxCourant().images.length), 2, 'deux images pour l’animation');
    await clic('[data-a="pxVideo"]'); await pause(1500);
    const anime = creationsAvec(/^Mon héros animé\.png$/);
    assert.ok(anime.length, 'animation (PNG animé) dans la galerie');
    assert.ok(fs.readFileSync(path.join(docs('Mes créations'), anime[0])).includes(Buffer.from('acTL')), 'le PNG est bien animé');
    await clic('[data-a="pxPerles"]'); await pause(3000);
    assert.ok(creationsAvec(/^Plan de perles Mon héros\.pdf$/).length, 'plan de perles en PDF');
    await retour(); await page.waitForSelector('[data-a="pxOuvrir"]');
    await retour(); await clic('[data-a="colMode"][data-m="pixel"]'); await clic('[data-a="pxPerlesSprite"]'); await pause(3000);
    assert.ok(creationsAvec(/^Plan de perles /).length >= 2, 'plan de perles d’un dessin de Flocon');
    await retour(); await retour();
  });
  await etape('Atelier 3D : des cubes, le plan de montage et le fichier pour l’imprimante 3D', async () => {
    await page.evaluate(() => ouvrirVue('cubes'));
    await page.fill('[data-in="cNouveau"]', 'Ma tour'); await clic('[data-a="cCreer"]');
    await page.waitForFunction(() => window.C3 && window.C3.rendu, null, { timeout: 15000 });
    const z = await page.locator('#cubes-zone').boundingBox();
    for (let i = 0; i < 3; i++) { await page.mouse.click(z.x + z.width / 2, z.y + z.height / 2 + 40); await pause(250); }
    const n = await page.evaluate(() => window.C3.cubes.size); assert.ok(n >= 1, 'des cubes posés (' + n + ')');
    await clic('[data-a="cPlan"]'); await pause(4000); await clic('[data-a="cStl"]'); await pause(1500);
    assert.ok(creationsAvec(/^Plan de montage Ma tour\.pdf$/).length, 'plan de montage');
    const stl = path.join(docs('Mes créations 3D'), 'Ma tour.stl'); assert.ok(fs.existsSync(stl), 'fichier STL');
    const b = fs.readFileSync(stl); assert.strictEqual(b.length, 84 + 50 * b.readUInt32LE(80), 'STL binaire valide');
    await retour(); await retour();
  });
  await etape('Atelier 3D : rectangle, étage par étage, annuler et plan en vraies briques', async () => {
    await page.evaluate(() => ouvrirVue('cubes'));
    await page.fill('[data-in="cNouveau"]', 'Mon mur'); await clic('[data-a="cCreer"]');
    await page.waitForFunction(() => window.C3 && window.C3.rendu, null, { timeout: 15000 });
    const z = await page.locator('#cubes-zone').boundingBox(); const cx = z.x + z.width / 2, cy = z.y + z.height / 2;
    await plusOutils('cubes'); await clic('[data-a="cMode"][data-m="rectangle"]');
    await page.mouse.click(cx - 60, cy + 30); await pause(250); await page.mouse.click(cx + 50, cy + 90); await pause(400);
    const apresRect = await page.evaluate(() => C3.cubes.size);
    assert.ok(apresRect > 1, 'le rectangle a posé plusieurs cubes (' + apresRect + ')');
    await page.keyboard.press('Control+z'); await pause(250);
    assert.strictEqual(await page.evaluate(() => C3.cubes.size), 0, 'Ctrl+Z annule tout le rectangle');
    await clic('[data-a="cMode"][data-m="poser"]'); await clic('[data-a="cVue2d"]');
    await page.waitForSelector('#cubes-2d'); await pause(600); await page.locator('#cubes-2d').scrollIntoViewIfNeeded();
    let g = await page.locator('#cubes-2d').boundingBox(); const t = g.width / 20;
    await page.mouse.move(g.x + 2.5 * t, g.y + 2.5 * t); await page.mouse.down();
    for (let i = 3; i <= 8; i++) { await page.mouse.move(g.x + i * t + t / 2, g.y + 2.5 * t); await pause(40); }
    await page.mouse.up(); await pause(300);
    const n2d = await page.evaluate(() => C3.cubes.size);
    assert.ok(n2d >= 3, 'le glisser en 2D a posé une rangée (' + n2d + ' cubes)');
    await clic('[data-a="cEtage"][data-d="1"]');
    assert.ok(await page.locator('text=Étage 2').count(), 'on peut monter d’un étage');
    await clic('[data-a="cAnnuler"]'); await pause(250);
    assert.strictEqual(await page.evaluate(() => C3.cubes.size), 0, 'Annuler enlève tout le geste');
    const br = await page.evaluate(() => { const c = []; for (let x = 0; x < 4; x++) for (let z = 0; z < 2; z++) c.push([x + ',' + z, 10]); return briquesEtage(c).map((b) => b.nom); });
    assert.deepStrictEqual(br, ['2×4'], 'un bloc 4×2 devient une brique 2×4');
    await page.locator('#cubes-2d').scrollIntoViewIfNeeded(); await pause(300); const g2 = await page.locator('#cubes-2d').boundingBox(); g.x = g2.x; g.y = g2.y;
    await page.mouse.move(g.x + 2.5 * t, g.y + 2.5 * t); await page.mouse.down();
    for (let i = 3; i <= 6; i++) { await page.mouse.move(g.x + i * t + t / 2, g.y + 2.5 * t); await pause(40); }
    await page.mouse.up(); await pause(300);
    assert.ok(await page.evaluate(() => C3.cubes.size) > 0, 'une rangée pour le plan');
    await clic('[data-a="cVue2d"]'); await clic('[data-a="cPlan"]'); await pause(3000);
    assert.ok(creationsAvec(/^Plan de montage Mon mur\.pdf$/).length, 'le plan en briques est dans Mes créations');
    await retour(); await retour();
  });
  await etape('Atelier 3D : formes toutes faites, symétrie sur deux axes, ma boîte de Lego et plan solide', async () => {
    await page.evaluate(() => ouvrirVue('cubes'));
    await page.fill('[data-in="cNouveau"]', 'Mon donjon'); await clic('[data-a="cCreer"]');
    await page.waitForFunction(() => window.C3 && window.C3.rendu, null, { timeout: 15000 });
    await plusOutils('cubes');
    await clic('[data-a="cMode"][data-m="forme"]'); await clic('[data-a="cForme"][data-f="pyramide"]'); await clic('[data-a="cTaille"][data-d="1"]');
    const z = await page.locator('#cubes-zone').boundingBox(); const cx = z.x + z.width / 2, cy = z.y + z.height / 2;
    await page.mouse.click(cx, cy + 40); await pause(400);
    assert.strictEqual(await page.evaluate(() => C3.cubes.size), 35, 'pyramide de taille 5 : 25 + 9 + 1 cubes');
    await page.keyboard.press('Control+z'); await pause(250);
    assert.strictEqual(await page.evaluate(() => C3.cubes.size), 0, 'Annuler enlève toute la forme');
    await clic('[data-a="cMiroir"]'); await clic('[data-a="cMiroirZ"]');
    assert.deepStrictEqual(await page.evaluate(() => avecSymetrie([[1, 0, 2]]).map((p) => p.join(','))), ['1,0,2', '18,0,2', '1,0,17', '18,0,17'], 'symétrie sur deux axes');
    await clic('[data-a="cMiroir"]'); await clic('[data-a="cMiroirZ"]');
    const alignes = await page.evaluate(() => { const rang = []; for (let x = 0; x < 8; x++) rang.push([x + ',0', 10]); let d = null, n = 0; for (let y = 0; y < 4; y++) { const br = briquesEtagePlan(rang, d, null); n += noteSolidite(br, d).alignes; d = br; } return n; });
    assert.strictEqual(alignes, 0, 'joints décalés d’un étage à l’autre');
    await clic('[data-a="cBoite"]'); await page.waitForSelector('.boite-lego');
    await clic('[data-a="cBoiteCi"][data-i="10"]'); for (let i = 0; i < 2; i++) await clic('[data-a="cBoiteN"][data-t="1×2"][data-d="1"]');
    assert.strictEqual(await page.evaluate(() => S.profil.boiteLego['1×2|10']), 2, 'boîte enregistrée dans son profil');
    await clic('.boite-lego [data-a="cBoite"]');
    await page.evaluate(() => { const c = (S.docs.cubes || []).find((x) => x.fichier === S.vue.fichier); const l = []; for (let x = 2; x < 10; x++) l.push([x, 0, 2, 10]); l.push([15, 5, 15, 13]); c.cubes = l; C3.charge = null; render(); });
    await pause(500);
    const plan = await page.evaluate(() => planDeMontage((S.docs.cubes || []).find((x) => x.fichier === S.vue.fichier), null));
    assert.ok(/Il te manque/.test(plan), 'ce qui manque dans sa boîte est listé');
    assert.ok(/ne touche rien dessous ni dessus/.test(plan), 'la brique en l’air est signalée');
    await clic('[data-a="cPlan"]'); await pause(3000);
    assert.ok(creationsAvec(/^Plan de montage Mon donjon\.pdf$/).length, 'plan imprimé');
    await page.evaluate(() => { S.profil.boiteLego = {}; sauverProfil(); });
    await retour(); await retour();
  });
  await etape('Studio : dessiner un dessin animé image par image', async () => {
    await rubrique('Je crée'); await tuile('Mon film');
    await page.fill('[data-in="filmTitre"]', 'Le bonhomme'); await clic('[data-a="filmNouveau"]');
    await clic('[data-a="filmDessiner"]');
    for (let i = 0; i < 2; i++) { const b = await page.locator('#fd-trait').boundingBox(); await page.mouse.move(b.x + 100 + i * 30, b.y + 120); await page.mouse.down(); await page.mouse.move(b.x + 200 + i * 30, b.y + 220, { steps: 6 }); await page.mouse.up(); await clic('#film-dessin [data-d="ajouter"]'); if (i === 0) await page.waitForFunction(() => FILM.p.images.length === 1, null, { timeout: 10000 }); } // la 2e : Fermer tout de suite, comme une enfant pressée
    await clic('#film-dessin [data-d="fermer"]');
    await page.waitForSelector('#film-dessin', { state: 'detached', timeout: 10000 });
    assert.strictEqual(await page.evaluate(() => FILM.p.images.length), 2, 'deux images dessinées dans la frise');
    await retour(); await retour();
  });
  await etape('Studio : glisser une image dans la frise, pot de peinture, aperçu, film en MP4 ou WebM', async () => {
    await rubrique('Je crée'); await tuile('Mon film');
    await page.fill('[data-in="filmTitre"]', 'Le saut'); await clic('[data-a="filmNouveau"]');
    await page.waitForFunction(() => FILM.flux && document.getElementById('anim-video').readyState >= 2, null, { timeout: 15000 });
    for (let i = 0; i < 3; i++) await clic('.declencheur');
    await page.waitForFunction(() => FILM.p.images.length === 3, null, { timeout: 10000 });
    const avant = await page.evaluate(() => FILM.p.images[0]);
    await page.locator('#anim-frise').scrollIntoViewIfNeeded(); await pause(300);
    const a = await page.locator('#anim-frise .vignette >> nth=0').boundingBox(); const b = await page.locator('#anim-frise .vignette >> nth=2').boundingBox();
    await page.mouse.move(a.x + 20, a.y + 20); await page.mouse.down(); await page.mouse.move(b.x + b.width - 5, b.y + 20, { steps: 10 }); await page.mouse.up(); await pause(300);
    assert.notStrictEqual(await page.evaluate(() => FILM.p.images[0]), avant, 'image déplacée dans la frise');
    await clic('[data-a="filmDessiner"]'); const t = await page.locator('#fd-trait').boundingBox();
    await clic('#film-dessin [data-d="pot"]'); await page.mouse.click(t.x + 50, t.y + 50); await pause(300);
    assert.ok(await page.evaluate(() => document.getElementById('fd-trait').getContext('2d').getImageData(10, 10, 1, 1).data[3] === 255), 'zone remplie');
    await clic('#film-dessin [data-d="apercu"]'); await pause(500);
    assert.ok(await page.evaluate(() => !document.getElementById('fd-apercu').hidden), 'aperçu animé');
    await clic('#film-dessin [data-d="apercu"]'); await clic('#film-dessin [data-d="fermer"]');
    await clic('[data-a="filmOnglet"][data-o="musique"]'); await clic('[data-a="filmMusique"][data-m="joyeuse"]');
    await clic('[data-a="filmFaire"]'); await page.waitForSelector('.bravo-film', { timeout: 60000 });
    const f = fs.readdirSync(path.join(os.homedir(), 'Documents', 'Mes créations')).find((x) => /^Le saut\.(mp4|webm)$/.test(x));
    assert.ok(f, 'film enregistré en MP4 ou WebM');
    assert.ok(fs.statSync(path.join(os.homedir(), 'Documents', 'Mes créations', f)).size > 20000, 'vidéo non vide (' + f + ')');
    await clic('[data-a="filmContinuer"]'); await retour(); await retour();
  });
  // ---------- Apprendre à se servir de l'ordinateur ----------
  await etape('Studio : mon décor fixe, fantômes avant/après, durée d’une image', async () => {
    await rubrique('Je crée'); await tuile('Mon film');
    await page.fill('[data-in="filmTitre"]', 'Le vol'); await clic('[data-a="filmNouveau"]');
    await clic('[data-a="filmDessiner"]'); await page.evaluate(() => { DES.pot = false; DES.gomme = false; }); await clic('#film-dessin [data-d="modeDecor"]');
    let b = await page.locator('#fd-trait').boundingBox();
    await clic('#film-dessin [data-d="couleur"][data-v="#43A047"]'); await clic('#film-dessin [data-d="taille"][data-v="14"]');
    for (let y = 0; y < 5; y++) { await page.mouse.move(b.x + 10, b.y + b.height - 20 - y * 8); await page.mouse.down(); await page.mouse.move(b.x + b.width - 10, b.y + b.height - 20 - y * 8, { steps: 6 }); await page.mouse.up(); }
    await clic('#film-dessin [data-d="garderDecor"]'); await page.waitForFunction(() => FILM.p.decorDessin && DES.fond === 'decor' && !DES.modeDecor, null, { timeout: 10000 });
    assert.ok(creationsAvec(/^Décor Le vol( \(\d+\))?\.jpg$/).length, 'décor réutilisable dans Mes créations');
    for (let i = 0; i < 2; i++) { b = await page.locator('#fd-trait').boundingBox(); await clic('#film-dessin [data-d="couleur"][data-v="#E53935"]'); await page.mouse.move(b.x + 100 + i * 40, b.y + 100); await page.mouse.down(); await page.mouse.move(b.x + 160 + i * 40, b.y + 180, { steps: 6 }); await page.mouse.up(); await clic('#film-dessin [data-d="ajouter"]'); await pause(800); }
    await page.waitForFunction(() => FILM.p.images.length >= 2 && FILM.imgs[FILM.p.images[1]] && FILM.imgs[FILM.p.images[1]].bmp, null, { timeout: 15000 });
    const sol = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 960; c.height = 720; const x = c.getContext('2d'); x.drawImage(FILM.imgs[FILM.p.images[1]].bmp, 0, 0); return Array.from(x.getImageData(480, 690, 1, 1).data); });
    assert.ok(sol[1] > 120 && sol[0] < 120, 'le décor est sous le personnage : ' + sol);
    await clic('#film-dessin [data-d="fermer"]');
    await clic('[data-a="filmChoisir"][data-i="0"]'); await clic('[data-a="filmDessiner"]');
    assert.ok(await page.locator('#film-dessin [data-d="fantApres"]').count(), 'fantôme de l’image d’après entre deux images');
    await clic('#film-dessin [data-d="fermer"]');
    if (!(await page.evaluate(() => FILM.sel === 0))) await clic('[data-a="filmChoisir"][data-i="0"]');
    const avant = await page.evaluate(() => segments(FILM.p).duree);
    await clic('[data-a="filmDuree"][data-k="3"]');
    const fps = await page.evaluate(() => FILM.p.fps);
    assert.ok(Math.abs(await page.evaluate(() => segments(FILM.p).duree) - avant - 2 / fps) < 0.001, 'image ×3 : deux temps de plus');
    assert.strictEqual(await page.locator('.film-duree-badge').count(), 1, 'badge ×3 sur la vignette');
    await retour(); await retour();
  });
  await etape('Retours de Papa : photo automatique qu’on arrête, idée qui ouvre ses outils, planches vides préparées page par page', async () => {
    await rubrique('Je crée'); await tuile('Mon film');
    await page.fill('[data-in="filmTitre"]', 'Le chrono'); await clic('[data-a="filmNouveau"]');
    await page.waitForFunction(() => FILM.flux && document.getElementById('anim-video').readyState >= 2, null, { timeout: 15000 });
    await page.evaluate(() => A.filmAuto({ s: '2' }));
    await page.waitForSelector('#anim-auto-bandeau:not([hidden])');
    assert.strictEqual(await page.evaluate(() => FILM.p.images.length), 0, 'pas de photo avant le compte à rebours');
    await clic('#anim-auto-bandeau [data-a="filmAuto"]');
    assert.ok(await page.evaluate(() => FILM.auto === null), 'photo automatique arrêtée par le bandeau');
    await page.evaluate(() => A.filmAuto({ s: '2' })); await clic('.declencheur');
    assert.ok(await page.evaluate(() => FILM.auto === null), 'le bouton rouge arrête aussi la photo automatique');
    await retour(); await retour();
    await page.evaluate(async () => { await ouvrirVue('idee'); S.idee = 'Un film de 10 secondes avec un objet de la cuisine.'; render(); });
    await clic('[data-a="prendreIdee"]'); await page.waitForSelector('.idee-outils [data-a="ideeOutil"]');
    await clic('.idee-outils [data-a="ideeOutil"] >> nth=0');
    await page.waitForFunction(() => S.vue && S.vue.ref === 'animation', null, { timeout: 5000 });
    await retour();
    await rubrique('J’écris'); await tuile('Ma BD');
    await clic('[data-a="bdVidesDirect"]'); await page.waitForSelector('#atelier-vides');
    await clic('[data-a="bdVideG"][data-g="g4"]'); await clic('[data-a="bdVpAjout"]'); await clic('[data-a="bdVideG"][data-g="g3"]'); await clic('[data-a="bdVideBulles"]');
    assert.deepStrictEqual(await page.evaluate(() => S.vue.vp.map((x) => x.g + (x.bulles ? '+b' : ''))), ['g4', 'g3+b'], 'deux pages préparées différemment');
    assert.strictEqual(await page.locator('.vides-apercu .vignette-bd').count(), 3, 'aperçu de la page 2 (3 bandes)');
    await clic('[data-a="bdImprimerVides"]'); await pause(3000);
    assert.ok(creationsAvec(/^Planches de BD vides( \(\d+\))?\.pdf$/).length, 'planches vides en PDF');
    await retour();
  });
  await etape('Taper au clavier : une leçon tapée avec une faute, temps et lettres à revoir (ni étoiles ni record), leçon suivante ouverte, touche morte', async () => {
    await rubrique('J’apprends'); await tuile('Taper au clavier');
    await clic('[data-a="clavLecon"][data-i="0"]'); await page.waitForSelector('#clav-saisie');
    const texte = await page.evaluate(() => CLAV.texte);
    await page.keyboard.type('x');
    assert.strictEqual(await page.evaluate(() => CLAV.pos), 0, 'une faute ne fait pas avancer');
    for (const c of texte) await page.keyboard.type(c);
    await page.waitForSelector('.clav-resultat');
    const p = await page.evaluate(() => S.profil.clavier.lecons['repos-g']);
    assert.ok(p && p.reussie === true && p.ms > 0, 'leçon réussie et temps enregistrés : ' + JSON.stringify(p));
    assert.ok(await page.locator('.clav-resultat [data-a="clavLecon"][data-i="1"]').count(), 'leçon suivante ouverte');
    const fin = await page.locator('.clav-resultat').innerText();
    assert.ok(/Tu as tapé ce texte en \d/.test(fin), 'le temps est dit : ' + fin);
    assert.ok(/hésites le plus : .*\bf\b/.test(fin), 'la lettre ratée (f) est signalée : ' + fin);
    assert.ok(await page.locator('.clav-piste').count(), 'une piste pour progresser');
    const sansCompet = (t) => !/★|⭐|étoile|record|bravo|super|parfait|mots par minute/i.test(t);
    assert.ok(sansCompet(fin), 'ni étoile, ni record, ni « Bravo » à la fin : ' + fin);
    await clic('.clav-resultat [data-a="clavRecommencer"]'); await page.waitForSelector('#clav-saisie');
    for (const c of texte) await page.keyboard.type(c);
    await page.waitForSelector('.clav-resultat');
    assert.ok(/La dernière fois : \d/.test(await page.locator('.clav-resultat').innerText()), 'la deuxième fois, le temps de la dernière fois est rappelé');
    await clic('.clav-resultat [data-a="clavAccueil"]'); await page.waitForSelector('.clav-lecons');
    const liste = await page.locator('.section.clav').innerText();
    assert.ok(sansCompet(liste) && !(await page.locator('[data-a="clavCourse"]').count()), 'ni étoile ni record dans la liste des leçons : ' + liste.slice(0, 200));
    await page.evaluate(() => clavCommencer(CLAV_LECONS.find((l) => l.id === 'mortes')));
    await page.waitForSelector('#clav-saisie'); await page.keyboard.insertText('ê');
    assert.strictEqual(await page.evaluate(() => [CLAV.pos, CLAV.erreurs].join()), '1,0', 'ê accepté');
    await retour(); await retour();
  });
  await etape('Je révise : boîtes, faute d’accent, fin du jour, erreur de fiche, dictée de l’adulte', async () => {
    await rubrique('J’apprends'); await tuile('Mes fiches');
    await clic('[data-a="ouvrirRevisions"]'); await page.waitForSelector('.revisions');
    await clic('[data-a="revBasculer"][data-id="tables"]'); await clic('[data-a="revBasculer"][data-id="capitales"]'); await clic('[data-a="revBasculer"][data-id="homophones"]');
    await clic('[data-a="revCommencer"]'); await page.waitForSelector('.rev-carte');
    assert.strictEqual(await page.evaluate(() => REV.session.file.length), 8, '8 nouvelles cartes au plus');
    for (let k = 0; await page.evaluate(() => REV.session.i < REV.session.file.length); k++) {
      const c = await page.evaluate(() => { const c = REV.session.file[REV.session.i].c; return { r: c.r, choix: !!c.choix }; });
      if (c.choix) await clic(`[data-a="revChoix"][data-v="${c.r}"]`);
      else { await page.fill('#rev-reponse', k === 0 ? 'faux' : c.r.toUpperCase() + '  '); await page.keyboard.press('Enter'); }
      await page.waitForSelector('.rev-carte .astuce'); await page.keyboard.press('Enter'); await pause(150);
    }
    const p = await page.evaluate(() => S.profil.revisions);
    assert.ok(Object.values(p.cartes).some((e) => e.b === 1), 'une carte ratée revient demain, boîte 1');
    assert.ok(p.jour.fini, 'fini pour aujourd’hui');
    await clic('[data-a="revRetour"]'); assert.ok(await page.locator('text=C’est fini pour aujourd’hui').count(), 'message de fin');
    assert.strictEqual(await page.evaluate(() => [revSansAccents('Athenes') === revSansAccents('Athènes'), revNormal('Athenes') === revNormal('Athènes')].join()), 'true,false', 'les accents comptent');
    await retour(); await tuile('Mes fiches');
    await clic('[data-a="ouvrirFiche"] >> nth=0'); await clic('[data-a="quizCommencer"]');
    const mauvaise = await page.evaluate(() => { const q = lecon(D.catalogue.FICHES, S.vue.id).questions[0]; return q.choix.findIndex((_, i) => i !== q.bonne); });
    await clic(`[data-a="quizRepondre"][data-i="${mauvaise}"]`);
    assert.strictEqual(await page.evaluate(() => S.profil.revisions.erreurs.length), 1, 'erreur de fiche gardée');
    await retour(); await retour();
    await page.evaluate(() => { S.voile = { type: 'parent', pin: '0000', steam: [], jeux: [], jetonsSemaine: S.config.jetonsSemaine, maxParSeance: S.config.maxParSeance, niveau: niveau(), ajouter: 0, sites: '', interdits: '' }; render(); });
    await page.locator('[data-in="revPTitre"]').scrollIntoViewIfNeeded();
    await page.fill('[data-in="revPTitre"]', 'Dictée du lundi'); await page.fill('[data-in="revPTexte"]', 'aujourd’hui\nla forêt\nun éléphant');
    await clic('[data-a="revPCreer"]'); await pause(800);
    assert.ok(fs.existsSync(path.join(docs('Mes carnets'), 'revisions-paquets.json')), 'paquet de l’adulte enregistré');
    await page.evaluate(() => { S.voile = null; S.profil.revisions.jour = {}; A.ouvrirRevisions(); });
    await clic('[data-a="revCommencer"]'); await page.waitForSelector('.rev-carte');
    const d = await page.evaluate(() => REV.session.file[0].c); assert.ok(d.dicte, 'la dictée de l’adulte arrive en premier');
    await page.fill('#rev-reponse', d.r); await page.keyboard.press('Enter'); await page.waitForSelector('.rev-carte .astuce.ok');
    await clic('[data-a="revArreter"]'); await retour();
  });
  await etape('Les personnages de Flocon : dans la banque de la BD, à colorier, et au quadrillage', async () => {
    const idx = lire(path.join(__dirname, '..', '..', 'app', 'ui', 'img', 'personnages', 'index.json'));
    assert.strictEqual(idx.length, 8, 'huit personnages'); assert.ok(idx.every((p) => p.poses.length >= 6 && p.poses.every((x) => x.contour)), 'des poses, chacune avec son contour');
    await parDessiner('colorier', 'coloriages'); await clic('[data-a="colPersos"]');
    await page.waitForSelector('[data-a="coldChoisirPerso"]');
    await clic('[data-a="coldChoisirPerso"] >> nth=0'); await page.waitForSelector('#cold-place canvas', { timeout: 15000 });
    assert.ok(await page.locator('text=Colorie Lila').count(), 'le coloriage porte le nom du personnage');
    await retour();
  });
  await etape('Dessiner au quadrillage : grille vide, modèle quadrillé, une case à la fois, impression, photo à côté du modèle', async () => {
    await parDessiner('modele', 'quadrillage');
    await page.waitForSelector('#qd-accueil [data-a="qdSource"]');
    await clic('[data-a="qdBloque"]'); await page.waitForSelector('#qd-aide'); await clic('[data-a="qdBloque"]');
    await clic('[data-a="qdGrilleVide"]'); await page.waitForSelector('#qd-apercu'); await clic('[data-a="qdImprimer"][data-q="grille"]'); await pause(3000);
    assert.ok(creationsAvec(/^Grille vide .*\.pdf$/).length, 'grille vide en PDF');
    await clic('[data-a="qdAutre"]'); await page.waitForSelector('#qd-accueil [data-a="qdSource"]');
    await clic('[data-a="qdSource"][data-s="decors"]'); await clic('[data-a="qdChoisir"] >> nth=0'); await page.waitForSelector('#qd-apercu');
    await clic('[data-a="qdNiveau"][data-n="facile"]');
    assert.strictEqual(await page.evaluate(() => Math.max(qdDims().cols, qdDims().rows)), 4, '4 cases sur le grand côté');
    await clic('[data-a="qdCase"][data-i="0"]'); await page.waitForSelector('#qd-zoom');
    await page.keyboard.press('ArrowRight'); assert.strictEqual(await page.evaluate(() => S.vue.qdCase), 1, 'case suivante au clavier');
    await clic('[data-a="qdFinCase"]'); await clic('[data-a="qdNb"]'); await clic('[data-a="qdImprimer"]'); await pause(3000);
    assert.ok(creationsAvec(/^Quadrillage .*\.pdf$/).length, 'modèle et grille en PDF');
    await clic('[data-a="qdCam"]'); await page.waitForFunction(() => { const v = document.getElementById('qd-video'); return v && v.readyState >= 2; }, null, { timeout: 15000 });
    await clic('[data-a="qdClic"]'); await page.waitForSelector('.qd-compare', { timeout: 15000 });
    assert.ok(creationsAvec(/^Modèle et mon dessin .*\.jpg$/).length, 'le modèle et le dessin côte à côte dans la galerie');
    await retour(); await retour(); await retour();
    assert.ok(await page.evaluate(() => !S.vue), 'retour au bureau');
  });
  await etape('L’école de l’ordinateur : clic, double-clic, glisser, clic droit, accents, Ctrl+Z', async () => {
    await rubrique('J’apprends'); assert.strictEqual(await page.locator('[data-a="tuile"]', { hasText: 'L’école de l’ordi' }).count(), 1, 'tuile de l’école'); // déplacée depuis « Mes outils »
    await page.evaluate(() => ouvrirVue('ecole'));
    let jeu = 'liste';
    try {
    jeu = 'clic'; await page.evaluate((i) => A.ecoleJeu({ id: i }), 'clic'); await pause(200); for (let i = 0; i < 10; i++) { await page.click('#eco-flocon', { force: true }); await pause(60); }
    await page.waitForSelector('.bravo-ecole');
    jeu = 'double'; await page.evaluate((i) => A.ecoleJeu({ id: i }), 'double'); await pause(200); for (let k = 0; k < 5; k++) await page.dblclick(`.cadeau[data-k="${k}"]`); await page.waitForSelector('.bravo-ecole');
    jeu = 'glisser'; await page.evaluate((i) => A.ecoleJeu({ id: i }), 'glisser'); await pause(200);
    for (let k = 0; k < 6; k++) { const b = await page.getAttribute(`.objet[data-k="${k}"]`, 'data-b'); const o = await page.locator(`.objet[data-k="${k}"]`).boundingBox(); const c = await page.locator(`.boite[data-b="${b}"]`).boundingBox();
      await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2); await page.mouse.down(); await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 6 }); await page.mouse.up(); await pause(80); }
    await page.waitForSelector('.bravo-ecole');
    jeu = 'droit'; await page.evaluate((i) => A.ecoleJeu({ id: i }), 'droit'); await pause(200); await page.click('.fichier.cible', { button: 'right' }); await clic('#eco-menu [data-m="renommer"]'); await page.fill('#eco-saisie', 'mon chat'); await page.press('#eco-saisie', 'Enter'); await page.waitForSelector('.bravo-ecole');
    jeu = 'accents'; await page.evaluate((i) => A.ecoleJeu({ id: i }), 'accents'); await pause(200); for (const m of ['été', 'très', 'garçon', 'là']) { await page.fill('#eco-saisie', m); await pause(150); } await page.waitForSelector('.bravo-ecole');
    jeu = 'annuler'; await page.evaluate((i) => A.ecoleJeu({ id: i }), 'annuler'); await pause(200); await page.type('#eco-saisie', 'flocon'); await clic('#eco-oups'); await page.keyboard.press('Control+z'); await page.waitForSelector('.bravo-ecole');
    } catch (e) { await page.screenshot({ path: path.join(CAPTURES, 'ecole-' + jeu + '.png') }).catch(() => {}); throw new Error('jeu « ' + jeu + ' » : ' + e.message.split('\n')[0] + ' ' + (e.message.match(/<[^>]+> (from|subtree)[^\n]*/) || [''])[0]); }
    const p = lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json'));
    assert.strictEqual(Object.keys(p.ecole || {}).length, 6, 'six jeux faits');
    // Ni étoiles ni total ni « Bravo » : la liste dit seulement « Déjà fait » ou « À découvrir ».
    await page.evaluate(() => A.ecoleListe()); await page.waitForSelector('.grille-ecole');
    const liste = await page.textContent('.section.ecole');
    assert.ok(!/★|⭐|étoile|bravo|sur 10/i.test(liste), 'ni étoile ni total dans l’école : ' + liste.slice(0, 200));
    assert.strictEqual(await page.locator('.carte-ecole.fait .etat:text-is("Déjà fait")').count(), 6, 'six jeux « Déjà fait »');
    assert.strictEqual(await page.locator('.carte-ecole:not(.fait) .etat:text-is("À découvrir")').count(), 4, 'quatre « À découvrir »');
    await clic('.carte-ecole[data-id="clic"]'); await page.waitForSelector('#eco-flocon'); // les leçons s'ouvrent toujours
    await retour(); await retour();
  });
  await etape('Permis : « Montre-moi » et le dossier d’entraînement', async () => {
    await page.evaluate(() => ouvrirVue('permis'));
    const ecole = await page.textContent('.affiche-ecole');
    assert.ok(!/★|étoile|sur 10/.test(ecole), 'ni étoile ni total de l’école sur le permis : ' + ecole);
    assert.strictEqual(await page.locator('.affiche-ecole .ecole-courte li.fait .etat:text-is("Déjà fait")').count(), 6, 'les six jeux faits de l’école sur le permis');
    assert.strictEqual(await page.locator('.affiche-ecole .ecole-courte li:not(.fait) .etat:text-is("À découvrir")').count(), 4, 'et les quatre à découvrir');
    await clic('[data-a="guideMission"][data-k="2-1"]'); await page.waitForSelector('.guide-mission');
    await clic('[data-a="entrainement"]'); await pause(1500);
    const d = path.join(os.homedir(), 'Documents', 'Entraînement'); assert.ok(fs.existsSync(path.join(d, 'dessin à renommer.jpg')), 'fichiers d’entraînement');
    await retour();
  });
  await etape('Visite guidée : Givre montre les boutons du studio, et « ? » la relance', async () => {
    await rubrique('Je crée'); await tuile('Mon film'); await clic('[data-a="filmOuvrir"] >> nth=0');
    await clic('[data-a="revoirVisite"]'); await page.waitForSelector('#visite .visite-bulle');
    let n = 0; while (await page.locator('#visite').count() && n < 10) { await page.click('#visite [data-v="suivant"]'); n++; await pause(150); }
    assert.ok(n >= 4, 'plusieurs étapes (' + n + ')');
    await retour(); await retour();
  });
  await etape('Pas de badges : un site utilisé est noté (pour le parent), sans étoile ni badge pour l’enfant', async () => {
    const p = lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json'));
    assert.ok(p.badges && p.badges['site:vikidia'] && p.badges['site:vikidia'].jours.length === 1, 'jour noté pour Vikidia');
    await rubrique('Je découvre');
    await page.waitForSelector('[data-a="tuile"]:has-text("Vikidia")');
    assert.strictEqual(await page.locator('[data-a="tuile"]:has-text("Vikidia") .badge-tuile').count(), 0, 'pas d’étoile sur la tuile');
    await rubrique('Mes outils'); await tuile('Mon permis');
    await page.waitForSelector('text=Mon permis');
    assert.strictEqual(await page.locator('text=Mes badges').count(), 0, 'pas de « Mes badges » dans le permis');
    await retour();
  });
  await etape('Mes fiches : une leçon, un quiz corrigé, le score gardé', async () => {
    const { FICHES } = require('../../app/lib/fiches');
    const f = FICHES.find((x) => x.id === 'f-a');
    await rubrique('J’apprends'); await tuile('Mes fiches');
    await clic('[data-a="fichesMatiere"][data-m="francais"]'); await clic('[data-a="ouvrirFiche"][data-id="f-a"]');
    await page.waitForSelector('text=À retenir'); await clic('[data-a="quizCommencer"]');
    // Première question : une erreur volontaire, la correction doit s'afficher.
    await clic(`[data-a="quizRepondre"][data-i="${1 - f.questions[0].bonne}"]`); await page.waitForSelector('text=Pas tout à fait.'); await clic('[data-a="quizSuivant"]');
    for (let i = 1; i < f.questions.length; i++) { await clic(`[data-a="quizRepondre"][data-i="${f.questions[i].bonne}"]`); await page.waitForSelector('text=C’est juste.'); await clic('[data-a="quizSuivant"]'); }
    await page.waitForSelector(`text=${f.questions.length - 1} sur ${f.questions.length}`);
    await pause(800);
    assert.strictEqual(lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json')).quiz['f-a'].meilleur, f.questions.length - 1, 'score gardé');
    await retour(); await page.waitForSelector('[data-a="ouvrirFiche"][data-id="f-a"] .etoiles-ligne'); await retour();
  });
  // Lis-moi : la vraie voix de Windows. Avec une voix française installée : la leçon est lue, la phrase surlignée.
  // Sans voix française sur la machine de test : le message pour l'adulte, et aucune erreur.
  await etape('Lis-moi : une leçon lue à voix haute (voix française du PC), ou le message pour l’adulte', async () => {
    await rubrique('J’apprends'); await tuile('Mes fiches');
    await clic('[data-a="fichesMatiere"][data-m="francais"]'); await clic('[data-a="ouvrirFiche"][data-id="f-a"]');
    await page.waitForSelector('.quiz .panneau > .lisme-btn');
    const voix = await page.evaluate(async () => { let v = speechSynthesis.getVoices(); for (let k = 0; k < 20 && !v.length; k++) { await new Promise((r) => setTimeout(r, 100)); v = speechSynthesis.getVoices(); } return v.map((x) => `${x.name} (${x.lang}${x.localService ? ', locale' : ', en ligne'})`); });
    console.log('\n    voix de la machine : ' + (voix.join(' · ') || 'aucune'));
    const fr = await page.evaluate(() => !!LISME_TEXTE.choisirVoix(speechSynthesis.getVoices()));
    await clic('.quiz .panneau > .lisme-btn');
    if (fr) {
      await page.waitForSelector('#lisme-lecteur');
      await page.waitForFunction(() => CSS.highlights.has('lisme-phrase'), null, { timeout: 8000 });
      const mot = await page.waitForFunction(() => CSS.highlights.has('lisme-mot') && [...CSS.highlights.get('lisme-mot')][0].toString(), null, { timeout: 6000 }).then((h) => h.jsonValue()).catch(() => null);
      console.log('    mot surligné : ' + (mot || 'aucun (la voix n’envoie pas les mots : la phrase reste surlignée)'));
      await page.keyboard.press('Escape');
      await page.waitForSelector('#lisme-lecteur', { state: 'detached' });
    } else {
      await page.waitForFunction(() => /voix française/.test(S.toast || ''), null, { timeout: 5000 });
    }
    await retour(); await retour();
  });
  await etape('Défi du jour : un flocon pour la collection, une seule fois par jour', async () => {
    await rubrique('J’apprends'); await tuile('Mes fiches');
    const bonne = await page.evaluate(() => questionDuJour().q.bonne);
    await clic(`[data-a="defiRepondre"][data-i="${bonne}"]`);
    await page.waitForSelector('text=Reviens demain');
    assert.strictEqual(await page.locator('[data-a="defiRepondre"]').count(), 0, 'plus de défi aujourd’hui');
    await pause(800);
    assert.strictEqual(lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json')).flocons, 1, 'un flocon');
    await retour();
  });
  await etape('Internet sans piège : six leçons réussies, sans badge', async () => {
    const { ECRANS } = require('../../app/lib/fiches');
    await rubrique('Mes outils'); await tuile('Internet sans piège');
    for (const x of ECRANS) {
      await clic(`[data-a="ouvrirFiche"][data-id="${x.id}"]`); await clic('[data-a="quizCommencer"]');
      for (const q of x.questions) { await clic(`[data-a="quizRepondre"][data-i="${q.bonne}"]`); await clic('[data-a="quizSuivant"]'); }
      await page.waitForSelector(`text=${x.questions.length} sur ${x.questions.length}`);
      await retour();
    }
    await page.waitForSelector('text=Les six leçons sont faites');
    assert.strictEqual(await page.locator('text=Badge').count(), 0, 'aucun badge affiché');
    await pause(800);
    assert.ok(lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json')).badgeEcrans, 'badge enregistré');
    await retour();
  });
  let bureauAvantNiveau3 = null; // le bureau d'avant le niveau 3 (icônes, épingles, pense-bêtes), comparé après
  // ---------- Niveau 2 : une fenêtre à la fois, qu'on déplace (validé par l'adulte, comme en vrai) ----------
  await etape('Niveau 2 : une fenêtre à la fois, qu’elle déplace, agrandit et redimensionne', async () => {
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('[data-in="pJetons"]'); await clic('[data-a="pNiveau"][data-n="2"]'); await clic('[data-a="pEnregistrer"]');
    tic(); assert.strictEqual(enfant('Test').niveau, 2);
    await page.waitForFunction(() => niveau() === 2, null, { timeout: 25000 });
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); }); // Personnaliser, ouvert pour l'espace parent
    const geo = (k) => page.evaluate((k) => { const f = fenDeCle(k); return { x: f.x, y: f.y, w: f.w, h: f.h, max: !!f.max }; }, k);
    await rubrique('Mes outils'); await tuile('Mon agenda');
    await page.waitForSelector(fen('interne:agenda') + ':not(.max) .poignee');
    await page.fill('[data-in="evTitre"]', 'Judo');
    const a0 = await geo('interne:agenda');
    await page.waitForFunction(() => [...document.querySelectorAll('.fen')].every((e) => !e.getAnimations().length));
    const coin = await page.locator(fen('interne:agenda') + ' .poignee').boundingBox();
    const dessous = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + '.' + e.className + '#' + e.id : 'rien'; }, [coin.x + 12, coin.y + 12]);
    await glisser(fen('interne:agenda') + ' .poignee', -160, -100, 12, 12);
    const a1 = await geo('interne:agenda');
    assert.ok(a1.w < a0.w && a1.h < a0.h, 'plus petite par le coin : ' + JSON.stringify([a0, a1, coin, dessous]));
    await glisser(fen('interne:agenda') + ' .fen-titre b', 120, 70);
    const a2 = await geo('interne:agenda');
    assert.ok(Math.abs(a2.x - a1.x - 120) <= 2 && Math.abs(a2.y - a1.y - 70) <= 2, 'déplacée par sa barre de titre : ' + JSON.stringify([a1, a2]));
    const b2 = await page.locator(fen('interne:agenda')).boundingBox();
    assert.ok(Math.abs(b2.x - a2.x) <= 2 && Math.abs(b2.width - a2.w) <= 2, 'à l’écran aussi');
    await page.dblclick(fen('interne:agenda') + ' .fen-titre b'); await page.waitForSelector(fen('interne:agenda') + '.max');
    await page.dblclick(fen('interne:agenda') + ' .fen-titre b'); await page.waitForSelector(fen('interne:agenda') + ':not(.max)');
    assert.deepStrictEqual(await geo('interne:agenda'), a2, 'double-clic : agrandie, puis revenue à sa place');
    // Une autre appli : l'agenda est rangé dans la barre, rien n'est perdu.
    await rubrique('Mes lectures'); await tuile('Mon carnet de lecture');
    await page.waitForSelector(fen('interne:carnetLecture') + '.active');
    await page.waitForSelector(fen('interne:agenda') + '.cache', { state: 'attached' });
    assert.strictEqual(await fenetresVisibles(), 1, 'une seule fenêtre à la fois au niveau 2');
    await bulle('Une fenêtre à la fois');
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForSelector(fen('interne:agenda') + '.active:not(.cache)');
    assert.strictEqual(await fenetresVisibles(), 1, 'le carnet est rangé à son tour');
    assert.deepStrictEqual(await geo('interne:agenda'), a2, 'revenue à sa place');
    assert.strictEqual(await page.inputValue('[data-in="evTitre"]'), 'Judo', 'ce qu’elle avait écrit est encore là');
    await fermerFenetre('interne:agenda');
    await clic('#taches-centre [data-k="interne:carnetLecture"]'); await fermerFenetre('interne:carnetLecture');
    await page.waitForFunction(() => !S.vue);
  });
  await etape('Niveau 2 : le compagnon annonce ce qui change sur le bureau, « Plus tard » ne la fait pas revenir', async () => {
    await page.waitForSelector('#annonce-niveau:has-text("déplacer tes fenêtres")');
    assert.match(await page.getAttribute('#annonce-niveau img', 'src'), /-6\.webp$/, 'le compagnon dans sa pose « montre »');
    assert.ok((await page.textContent('#annonce-niveau h3')).includes('ton permis passe au niveau 2 : voici ce qui change'), 'le niveau est dit, sans « Bravo »');
    await pause(800); assert.strictEqual(profil().permisVu, 2, 'annonce notée : elle ne revient pas à chaque séance');
    await clic('[data-a="annoncePlusTard"]'); await page.waitForSelector('#annonce-niveau', { state: 'detached' });
    await bulle('La visite t’attend dans « Mon permis »');
    await page.evaluate(() => render()); assert.strictEqual(await page.locator('#annonce-niveau').count(), 0, 'elle ne revient pas');
    bureauAvantNiveau3 = profil().bureau;
  });
  await etape('Niveau 2 : « Mon permis » montre ce que change le bureau, la mission en cours et « Montre-moi »', async () => {
    // À l'étape « Niveau 2 », elle a déplacé l'agenda et changé sa taille pour de vrai : vu tout seul.
    assert.strictEqual((profil().missions || {})['3-b-fenetre'], true, 'déplacer et redimensionner une fenêtre : ' + JSON.stringify(profil().missions));
    await tuile('Mon permis'); await page.waitForSelector(fen('interne:permis') + '.active');
    assert.ok((await page.textContent('.permis-niveau[data-n="3"] .permis-bureau')).includes('Plusieurs fenêtres'), 'ce que débloque le niveau 3');
    assert.ok((await page.textContent('.permis-niveau[data-n="4"] .permis-bureau')).includes('Tu fermes Flocon toi-même'), 'ce que débloque le niveau 4');
    await page.waitForSelector('[data-a="mission"][data-k="3-b-fenetre"].on');
    await page.waitForSelector('.mission-encours [data-a="montrerMission"][data-k="3-b-reduire"]');
    assert.ok((await page.textContent('.encours-bureau')).includes('Je réduis une fenêtre'), 'la mission en cours');
    // « Montre-moi » : une bulle montre le vrai bouton « Réduire » de la fenêtre, puis la barre des tâches.
    await clic('.mission-encours [data-a="montrerMission"]');
    await page.waitForSelector('#visite-bureau .visite-bulle:has-text("Réduire")');
    const trou = await page.locator('#visite-bureau .visite-trou').boundingBox(); const bouton = await page.locator(fen('interne:permis') + ' [data-a="fenReduire"]').boundingBox();
    assert.ok(Math.abs(trou.x + 8 - bouton.x) <= 3 && Math.abs(trou.y + 8 - bouton.y) <= 3, 'la bulle montre le bouton Réduire : ' + JSON.stringify([trou, bouton]));
    assert.ok(await page.locator('#visite-bureau [data-v="passer"]').isVisible(), '« Passer » visible');
    await clic('#visite-bureau [data-v="suivant"]'); await page.waitForSelector('#visite-bureau .visite-bulle:has-text("barre des tâches")');
    await clic('#visite-bureau [data-v="suivant"]'); await page.waitForSelector('#visite-bureau', { state: 'detached' });
    // Elle le fait pour de vrai : la mission se coche toute seule.
    await clic(fen('interne:permis') + ' [data-a="fenReduire"]'); await page.waitForSelector(fen('interne:permis') + '.cache', { state: 'attached' });
    await clic('#taches-centre [data-k="interne:permis"]'); await page.waitForSelector(fen('interne:permis') + '.active:not(.cache)');
    await page.waitForSelector('[data-a="mission"][data-k="3-b-reduire"].on');
    assert.strictEqual((profil().missions || {})['3-b-reduire'], true, 'réduire puis retrouver : vu tout seul');
    await page.waitForSelector('.mission-encours [data-k="3-b-epingle"]');
    await fermerFenetre('interne:permis'); await page.waitForFunction(() => !S.vue);
  });
  await etape('Niveau 2 : LibreOffice attend le niveau 3, on écrit dans Mon cahier', async () => {
    await rubrique('J’écris');
    assert.strictEqual(await page.locator('#m-apps [data-a="tuile"][data-k="logiciel:writer"]').count(), 0, 'Mise en page pas cliquable au niveau 2');
    if (!(await page.evaluate(() => (D.absents || []).includes('writer')))) assert.ok(await page.locator('#m-apps .app.grise[data-k="logiciel:writer"]:has-text("Niveau 3")').count(), 'Mise en page grisée, « Niveau 3 »');
    await carte('Mon cahier').click(); await clic('[data-a="ouvrirTexte"]'); await page.waitForSelector('[data-a="texteImprimer"]');
    assert.strictEqual(await page.locator('[data-a="texteWriter"]').count(), 0, 'pas de Writer dans Mon cahier au niveau 2');
    await fermerFenetre('interne:cahier'); await page.waitForFunction(() => !S.vue);
  });
  await etape('Espace parent : mauvais code refusé', async () => {
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]');
    await code('9999'); await page.waitForSelector('text=Ce n’est pas le bon code');
  });
  await etape('Espace parent : jetons, niveau 3 et un site', async () => {
    await code('1234'); await page.waitForSelector('[data-in="pJetons"]');
    await page.waitForSelector('.adresse-parent:has-text(":4747")', { timeout: 10000 });
    await page.fill('[data-in="pJetons"]', '6');
    await clic('[data-a="pNiveau"][data-n="3"]');
    const sites = await page.inputValue('[data-in="pSites"]');
    await page.fill('[data-in="pSites"]', sites + '\nexample.org');
    await page.fill('[data-in="pInterdits"]', 'C:\\Program Files\\Ameli\\AmeliPro.exe\nn’importe quoi');
    await clic('[data-a="pEnregistrer"]');
    tic();
    const t = enfant('Test');
    assert.deepStrictEqual(t.interdits, ['AmeliPro.exe'], 'programme interdit enregistré, sans son chemin');
    assert.strictEqual(t.jetonsSemaine, 6); assert.strictEqual(t.niveau, 3); assert.ok(t.sites.includes('example.org'), 'site ajouté');
    const b = enfant('Nina'); assert.strictEqual(b.jetonsSemaine, 8, 'jetons de Nina inchangés'); assert.deepStrictEqual(b.sites, ['vikidia.org'], 'sites de Nina inchangés');
  });
  await etape('Plages horaires : réglées dans l’espace parent, accueil fermé hors plage, « à deux » toujours possible', async () => {
    // La plage reste ouverte maintenant (00:00 → 23:59) pour ne pas fermer la séance du robot ; la fermeture
    // elle-même est vérifiée par les tests du gardien (tests/plages.test.js).
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]');
    await code('1234'); await page.waitForSelector('[data-a="pPlagesOn"]');
    await clic('[data-a="pPlagesOn"]');
    for (const j of ['semaine', 'mercredi', 'weekend']) { await page.fill(`[data-in="pPlage"][data-j="${j}"][data-k="de"]`, '00:00'); await page.fill(`[data-in="pPlage"][data-j="${j}"][data-k="a"]`, '23:59'); }
    await clic('[data-a="pVacances"]');
    await clic('[data-a="pEnregistrer"]');
    tic();
    const t = enfant('Test');
    assert.deepStrictEqual(t.plages.weekend, { de: '00:00', a: '23:59' }); assert.strictEqual(t.plages.vacances, true);
    assert.strictEqual(t.jetonsSemaine, 6, 'les autres réglages ne bougent pas'); assert.deepStrictEqual(t.interdits, ['AmeliPro.exe'], 'programme interdit gardé');
    assert.strictEqual(enfant('Nina').plages, undefined, 'plages de Nina inchangées');
    assert.ok(etat().plage && etat().plage.ouverte, 'le gardien voit la plage ouverte');
    // L'accueil tel qu'elle le verrait hors plage (sans toucher à la vraie séance).
    const ecran = await page.evaluate(() => { const sauve = { ecran: S.ecran, accueil: S.accueil, plage: S.config.plage }; S.config.plage = { ouverte: false, rouvre: new Date(Date.now() + 36e5).toISOString() }; S.ecran = 'accueil'; S.accueil = { etape: 'tirelire', jetons: 1, aDeuxPin: null, intention: null, libre: '' }; render(); const html = document.body.innerText; const suivant = !!document.querySelector('[data-a="versIntention"]'); const aDeux = !!document.querySelector('[data-a="aDeux"]'); Object.assign(S, { ecran: sauve.ecran, accueil: sauve.accueil }); S.config.plage = sauve.plage; render(); return { ferme: /pas l’heure de l’ordinateur/.test(html), suivant, aDeux }; });
    assert.ok(ecran.ferme, 'message « pas l’heure »'); assert.ok(!ecran.suivant, 'pas de « Suivant » hors plage'); assert.ok(ecran.aDeux, '« À deux » reste possible');
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await clic('[data-a="pPlagesOff"]'); await clic('[data-a="pEnregistrer"]'); tic();
    assert.strictEqual(enfant('Test').plages, null, 'horaires retirés');
  });

  await etape('Temps par jour et aides de Windows : réglés dans l’Espace parent, appliqués par le gardien, puis remis', async () => {
    const t0 = enfant('Test');
    assert.deepStrictEqual(t0.tempsJour, { semaine: 60, mercredi: 90, weekend: 90 }, 'nouvelle installation : 1 h en semaine, 1 h 30 mercredi et week-end');
    assert.ok(!t0.aidesWindows, 'aides de Windows non cochées par défaut');
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234'); await page.waitForSelector('.temps-jour');
    assert.deepStrictEqual([await page.inputValue('[data-in="pTempsJour"][data-j="semaine"]'), await page.inputValue('[data-in="pTempsJour"][data-j="mercredi"]'), await page.inputValue('[data-in="pTempsJour"][data-j="weekend"]')], ['60', '90', '90'], 'le panneau montre les réglages');
    assert.ok(!(await page.isChecked('[data-in="pAides"]')), 'case des aides décochée');
    assert.ok(/Narrateur, Loupe, sous-titres/.test(await page.textContent('.aides-windows')), 'le libellé de l’option');
    await page.selectOption('[data-in="pTempsJour"][data-j="semaine"]', '45');
    await page.selectOption('[data-in="pTempsJour"][data-j="mercredi"]', '');
    await page.check('[data-in="pAides"]');
    await clic('[data-a="pEnregistrer"]'); tic();
    let t = enfant('Test');
    assert.deepStrictEqual(t.tempsJour, { semaine: 45, mercredi: null, weekend: 90 }, 'temps par jour changé');
    assert.strictEqual(t.aidesWindows, true, 'aides cochées');
    assert.strictEqual(t.jetonsSemaine, 6, 'les autres réglages ne bougent pas'); assert.strictEqual(enfant('Nina').aidesWindows, undefined, 'Nina non touchée');
    // L'accueil tel qu'elle le verrait si le temps du jour était épuisé (sans toucher à la vraie séance).
    const ecran = await page.evaluate(() => { const sauve = { ecran: S.ecran, accueil: S.accueil, rj: S.config.resteJour }; S.config.resteJour = 0; S.ecran = 'accueil'; S.accueil = { etape: 'tirelire', jetons: 1, aDeuxPin: null, intention: null, libre: '' }; render(); const html = document.body.innerText; const r = { fini: /Pour aujourd’hui, c’est fini/.test(html), suivant: !!document.querySelector('[data-a="versIntention"]'), aDeux: !!document.querySelector('[data-a="aDeux"]') }; Object.assign(S, { ecran: sauve.ecran, accueil: sauve.accueil }); S.config.resteJour = sauve.rj; render(); return r; });
    assert.ok(ecran.fini, 'message « pour aujourd’hui, c’est fini »'); assert.ok(!ecran.suivant, 'pas de « Suivant »'); assert.ok(ecran.aDeux, '« À deux » reste possible');
    // Remis comme avant (la suite du robot garde les réglages d'installation).
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234'); await page.waitForSelector('.temps-jour');
    assert.ok(await page.isChecked('[data-in="pAides"]'), 'la case est relue cochée');
    await page.selectOption('[data-in="pTempsJour"][data-j="semaine"]', '60'); await page.selectOption('[data-in="pTempsJour"][data-j="mercredi"]', '90');
    await page.uncheck('[data-in="pAides"]');
    await clic('[data-a="pEnregistrer"]'); tic();
    t = enfant('Test');
    assert.deepStrictEqual(t.tempsJour, { semaine: 60, mercredi: 90, weekend: 90 }); assert.strictEqual(t.aidesWindows, false, 'aides décochées');
  });

  await etape('Niveau 3 : la tuile Internet apparaît', async () => {
    await rubrique('Je découvre');
    // Sans aucun clic : l'interface relit l'état toutes les 15 secondes et se redessine d'elle-même.
    await page.waitForSelector('[data-a="tuile"]:has-text("Internet")', { timeout: 25000 });
  });
  await etape('Menu Flocon au niveau 3 : comme le menu Démarrer de Windows 11', async () => {
    await page.evaluate(() => fermerMenu()); await ouvrirMenuFlocon();
    await page.waitForSelector('#menu.compact');
    assert.strictEqual(await page.textContent('#m-titre'), 'Épinglées');
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector('#m-apps')).gridTemplateColumns.split(' ').length);
    assert.strictEqual(cols, 6, 'épinglées sur six colonnes');
    assert.strictEqual(await page.locator('#menu [data-a="menuCat"]').count(), 0, 'pas de catégories au niveau 3');
    await page.waitForSelector('#menu :text("Recommandé")');
    assert.ok(await page.locator('#menu .mpied2 [data-a="jaiFini"]').count(), '« J’ai fini » dans le pied du menu, comme Éteindre');
    assert.ok(await page.locator('#menu .mpied2 .mprof:has-text("Testine")').count(), 'son prénom dans le pied du menu');
    assert.strictEqual(await page.locator('.taches [data-a="jaiFini"]').count(), 0, 'plus de « J’ai fini » dans la barre au niveau 3');
    await clic('#m-tous'); assert.strictEqual(await page.textContent('#m-titre'), 'Toutes les applis');
    const noms = await page.$$eval('#m-apps [data-a="tuile"] .n', (l) => l.map((x) => x.textContent));
    assert.deepStrictEqual(noms, noms.slice().sort((a, b) => a.localeCompare(b, 'fr')), 'ordre alphabétique');
    await page.fill('#q', 'vikipedia'); await page.waitForSelector('#m-apps .app.premier .n:has-text("Vikidia")');
    await page.keyboard.press('Escape'); await page.waitForSelector('#menu', { state: 'detached' });
  });
  // Writer (LibreOffice) arrive au niveau 3 : le document Word de l'exposé commencé au niveau 1 (mêmes vérifications
  // qu'avant, sur ses notes du niveau 1), et « Mettre en page dans Writer » dans Mon cahier.
  await etape('Exposé au niveau 3 : document Word, avec ses notes du niveau 1', async () => {
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); });
    await tuile('Mes exposés'); await clic('[data-a="ouvrirExpose"]'); await clic('[data-a="etapeExpose"][data-i="0"]');
    await page.waitForSelector('[data-in="noteExpose"]');
    await clic('[data-a="documentWord"]'); await pause(1500);
    const d = path.join(os.homedir(), 'Documents', 'Mes exposés');
    const docx = fs.readdirSync(d).filter((f) => f.endsWith('.docx'));
    assert.ok(docx.length, 'un .docx dans Mes exposés');
    const b = fs.readFileSync(path.join(d, docx[0])); assert.strictEqual(b.readUInt32LE(0), 0x04034b50, 'archive Word valide');
    assert.ok(texteDocx(path.join(d, docx[0])).includes('Comment vivent les loups'), 'les notes du niveau 1 sont dans le document Word');
    await clic('[data-a="etapeExpose"][data-i="4"]'); await page.evaluate(() => document.querySelectorAll('details.ex-plus').forEach((x) => { x.open = true; }));
    for (const ref of ['writer', 'impress']) assert.ok(await page.locator(`.ex-plus [data-a="outilExpose"][data-ref="${ref}"]:not([disabled])`).count(), ref + ' cliquable au niveau 3');
    assert.strictEqual(await page.locator('.ex-plus .outil-niveau').count(), 0, 'plus rien de grisé au niveau 3');
    await clic('[data-a="etapeExpose"][data-i="0"]'); await page.waitForSelector('[data-in="noteExpose"]');
  });
  await etape('Exposé : le document Word suit ses nouvelles notes', async () => {
    await page.fill('[data-in="noteExpose"]', 'Ils vivent en meute.'); await pause(1200);
    await clic('[data-a="documentWord"]'); await page.waitForSelector('text=avec tes dernières notes'); await pause(800);
    const d = path.join(os.homedir(), 'Documents', 'Mes exposés'); const f = path.join(d, fs.readdirSync(d).find((x) => x.endsWith('.docx')));
    assert.ok(texteDocx(f).includes('Ils vivent en meute'), 'document régénéré avec les nouvelles notes');
  });
  await etape('Exposé : un document retouché dans Writer n’est jamais écrasé', async () => {
    const d = path.join(os.homedir(), 'Documents', 'Mes exposés'); const f = path.join(d, fs.readdirSync(d).find((x) => x.endsWith('.docx')));
    const plusTard = new Date(Date.now() + 120000); fs.utimesSync(f, plusTard, plusTard); // comme si elle l'avait enregistré dans Writer
    await page.fill('[data-in="noteExpose"]', 'Changement à ne pas écrire.'); await pause(1200);
    await clic('[data-a="documentWord"]'); await page.waitForSelector('text=retouché dans Writer');
    assert.ok(!texteDocx(f).includes('Changement'), 'son travail dans Writer est gardé');
    await retour(); await page.waitForSelector('[data-in="nouveauSujet"]'); await retour();
  });
  await etape('Mon cahier au niveau 3 : « Mettre en page dans Writer »', async () => {
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); });
    await tuile('Mon cahier'); await clic('[data-a="ouvrirTexte"]');
    await page.waitForSelector('[data-a="texteWriter"]');
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); });
  });
  await etape('Niveau 3 : plusieurs fenêtres en même temps, celle de derrière revient d’un clic', async () => {
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); }); // Personnaliser, ouvert pour l'espace parent
    await tuile('Mon agenda'); await page.waitForSelector(fen('interne:agenda') + '.active');
    await page.fill('[data-in="evTitre"]', 'Piscine du samedi');
    await tuile('Mes dessins'); await page.waitForSelector(fen('explo') + '.active .fic');
    assert.strictEqual(await fenetresVisibles(), 2, 'deux fenêtres ouvertes en même temps : ' + JSON.stringify(await page.evaluate(() => fenEtat().l.map((f) => f.id + ':' + cleFen(f) + (f.red ? ' réduite' : '')))));
    assert.ok(await page.evaluate(() => S.vue && S.vue.ref === 'agenda'), 'l’agenda reste ouvert à côté de l’explorateur');
    await tuile('Mon carnet de lecture'); await page.waitForSelector(fen('interne:carnetLecture') + '.active');
    assert.strictEqual(await fenetresVisibles(), 3, 'trois fenêtres');
    await page.waitForSelector(fen('interne:agenda') + ' .contenu.garee'); // l'agenda attend derrière, figé
    for (const k of ['interne:agenda', 'bureau:dessins', 'interne:carnetLecture']) await page.waitForSelector(`#taches-centre .tb.ouvert[data-k="${k}"]`);
    await page.waitForSelector('#taches-centre .tb.actif[data-k="interne:carnetLecture"]');
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForFunction(() => S.vue && S.vue.ref === 'agenda');
    await page.waitForSelector(fen('interne:agenda') + '.active');
    assert.strictEqual(await page.inputValue('[data-in="evTitre"]'), 'Piscine du samedi', 'rien n’est perdu');
    await page.waitForSelector(fen('interne:carnetLecture') + ' .contenu.garee');
    assert.strictEqual(await fenetresVisibles(), 3, 'les trois sont encore là');
    await fermerFenetre('interne:agenda'); await fermerFenetre('explo'); await fermerFenetre('interne:carnetLecture');
    assert.strictEqual(await page.locator('.fen').count(), 0);
  });
  await etape('Niveau 3 : l’annonce du vrai menu, la visite qui le montre, puis « Passer »', async () => {
    await page.waitForSelector('#annonce-niveau:has-text("le vrai menu")');
    assert.match(await page.getAttribute('#annonce-niveau img', 'src'), /-6\.webp$/, 'le compagnon dans sa pose « montre »');
    await clic('[data-a="annonceVisite"]');
    await page.waitForSelector('#menu.compact'); await page.waitForSelector('#visite-bureau .visite-bulle:has-text("le vrai menu")');
    assert.ok(await page.locator('#visite-bureau [data-v="passer"]').isVisible(), '« Passer » toujours visible');
    await clic('#visite-bureau [data-v="suivant"]'); await page.waitForSelector('#visite-bureau .visite-bulle:has-text("épinglées")');
    assert.ok(await page.locator('#menu.compact').count(), 'le menu reste ouvert pendant la visite');
    assert.ok(await page.locator('#visite-bureau [data-v="passer"]').isVisible(), '« Passer » toujours visible');
    await clic('#visite-bureau [data-v="passer"]');
    await page.waitForSelector('#visite-bureau', { state: 'detached' }); await page.waitForSelector('#menu', { state: 'detached' });
    assert.strictEqual(await page.locator('#annonce-niveau').count(), 0, 'l’annonce est partie');
    await pause(800); assert.strictEqual(profil().permisVu, 3, 'annonce du niveau 3 notée');
    // Rien n'est perdu au changement de niveau : icônes, épingles, pense-bêtes.
    const b = profil().bureau;
    assert.deepStrictEqual([b.icones, b.epingles, b.postits], [bureauAvantNiveau3.icones, bureauAvantNiveau3.epingles, bureauAvantNiveau3.postits], 'le bureau est resté le sien');
    // La visite se revoit plus tard, depuis « Mon permis » (sa fenêtre est rangée dans la barre, pas fermée).
    await tuile('Mon permis'); await clic('[data-a="revoirVisiteNiveau"]');
    await page.waitForSelector('#visite-bureau .visite-bulle:has-text("le vrai menu")');
    await page.waitForSelector(fen('interne:permis') + '.cache', { state: 'attached' });
    await clic('#visite-bureau [data-v="passer"]'); await page.waitForSelector('#visite-bureau', { state: 'detached' });
    await clic('#taches-centre [data-k="interne:permis"]'); await page.waitForSelector(fen('interne:permis') + '.active:not(.cache)');
    await fermerFenetre('interne:permis'); await page.waitForFunction(() => !S.vue);
  });
  await etape('Niveau 3 → 2 : pas de croix pour fermer Flocon, une seule fenêtre ensuite, rien n’est perdu', async () => {
    assert.strictEqual(await page.locator('[data-a="fermerFlocon"]').count(), 0, 'pas de croix pour fermer Flocon au niveau 3');
    const bureauAvant = profil().bureau;
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); });
    await tuile('Mon agenda'); await page.waitForSelector(fen('interne:agenda') + '.active');
    await page.fill('[data-in="evTitre"]', 'Goûter chez Lou');
    await tuile('Mon carnet de lecture'); await page.waitForSelector(fen('interne:carnetLecture') + '.active');
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('[data-in="pJetons"]'); await clic('[data-a="pNiveau"][data-n="2"]'); await clic('[data-a="pEnregistrer"]');
    tic(); assert.strictEqual(enfant('Test').niveau, 2);
    await page.waitForFunction(() => niveau() === 2, null, { timeout: 25000 });
    await page.waitForFunction(() => document.querySelectorAll('.fen:not(.cache)').length === 1);
    for (const k of ['interne:agenda', 'interne:carnetLecture']) await page.waitForSelector(`#taches-centre .tb.ouvert[data-k="${k}"]`);
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForSelector(fen('interne:agenda') + '.active:not(.cache)');
    assert.strictEqual(await fenetresVisibles(), 1, 'une seule fenêtre visible au niveau 2');
    assert.strictEqual(await page.inputValue('[data-in="evTitre"]'), 'Goûter chez Lou', 'ce qu’elle avait écrit est encore là');
    await page.waitForSelector('#taches-centre .tb.ouvert[data-k="interne:carnetLecture"]');
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); }); await page.waitForFunction(() => !S.vue);
    assert.strictEqual(await page.locator('#annonce-niveau').count(), 0, 'pas d’annonce pour un niveau qui baisse');
    const b = profil().bureau;
    assert.deepStrictEqual([b.icones, b.epingles, b.postits], [bureauAvant.icones, bureauAvant.epingles, bureauAvant.postits], 'le bureau est resté le sien');
  });
  await etape('Espace parent : code faux envoyé en douce, refusé par le gardien', async () => {
    fs.writeFileSync(path.join(BASE, 'boite', 'test', 'parent.json'), JSON.stringify({ pin: '0000', changements: { jetonsSemaine: 40 } }));
    tic();
    assert.strictEqual(enfant('Test').jetonsSemaine, 6, 'réglage inchangé');
    assert.ok(!fs.existsSync(path.join(BASE, 'boite', 'test', 'parent.json')), 'demande effacée');
  });
  await etape('Fin du temps : l’écran d’au revoir arrive tout seul', async () => {
    // Le gardien a fermé la séance (temps écoulé) : l'interface doit le voir à sa prochaine lecture.
    const f = path.join(BASE, 'enfants', 'test', 'etat.json'); const e = lire(f);
    e.session.fermee = true; e.session.raison = 'temps'; e.resteMinutes = 0;
    fs.writeFileSync(f, JSON.stringify(e));
    await page.waitForSelector('text=Ton temps est terminé', { timeout: 25000 });
    assert.ok((await fenetre()).kiosk, 'plein écran pour l’au revoir');
  });
  await etape('Aucune erreur JavaScript pendant la séance', async () => { assert.deepStrictEqual(erreursPage, [], 'Erreurs : ' + erreursPage.join(' ¦ ')); });
  await fermer();

  // Deuxième séance : « à deux », gratuite.
  await lancer();
  await etape('Deuxième séance : l’atelier ne revient pas', async () => { await page.waitForSelector('text=Bonjour Testine'); });
  await etape('À deux : gratuit, et le code ne reste pas dans la boîte', async () => {
    await clic('[data-a="aDeux"]'); await code('1234');
    await clic('[data-a="intention"][data-id="jouer"]'); await clic('[data-a="commencer"]');
    await page.waitForSelector('.bureau-flocon');
    tic();
    const e = etat();
    assert.ok(e.session.aDeux, 'séance à deux'); assert.strictEqual(e.session.pris, 0, 'aucun jeton pris');
    assert.strictEqual(demande().aDeuxPin, null, 'code effacé de la boîte');
    await page.waitForSelector('text=Séance à deux');
  });
  await etape('J’ai fini : bilan et jetons non commencés', async () => {
    await jaiFini();
    await page.waitForSelector('text=Les jetons que tu n’as pas commencés');
    assert.ok((await fenetre()).kiosk, 'plein écran pour l’au revoir');
    await clic('[data-a="fierte"][data-i="0"]');
    assert.ok(await page.locator('[data-a="fierte"][data-i="0"].on').count(), 'fierté cochée');
  });
  await fermer();
  await lancer();
  await etape('Arrêt brutal puis relance : la séance reprend, sans nouveaux jetons', async () => {
    // Flocon a été tué avant « Au revoir » : la séance à deux est encore ouverte côté gardien.
    const avant = etat();
    await page.waitForSelector('.bureau-flocon'); await page.waitForSelector('text=Séance à deux');
    assert.ok(!(await fenetre()).kiosk, 'au bureau, pas en plein écran');
    if (await page.evaluate(() => niveau()) <= 3) await attendreFenetre(couvreEcran, 'reprise au niveau ' + (await page.evaluate(() => niveau())) + ' : barre de Windows cachée');
    tic();
    assert.strictEqual(etat().session.id, avant.session.id, 'même séance'); assert.strictEqual(etat().jetonsRestants, avant.jetonsRestants, 'aucun jeton pris');
  });
  await etape('Niveau 4 : elle ferme Flocon elle-même', async () => {
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('[data-in="pJetons"]'); await clic('[data-a="pNiveau"][data-n="4"]'); await clic('[data-a="pEnregistrer"]');
    tic(); assert.strictEqual(enfant('Test').niveau, 4);
    await page.waitForSelector('[data-a="fermerFlocon"]', { timeout: 25000 });
    // Passage au niveau 4 pendant la séance : la barre des tâches de Windows revient (zone de travail).
    await attendreFenetre(zoneDeTravail, 'niveau 4 : la fenêtre doit reprendre la zone de travail, barre de Windows visible');
    // L'annonce du niveau 4, au retour au bureau, et sa visite.
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); }); // Personnaliser, ouvert pour l'espace parent
    await page.evaluate(() => render());
    await page.waitForSelector('#annonce-niveau:has-text("fermer Flocon toi-même")');
    assert.ok((await page.textContent('#annonce-niveau h3')).includes('ton permis passe au niveau 4 : voici ce qui change'), 'le niveau 4 est dit');
    assert.match(await page.getAttribute('#annonce-niveau img', 'src'), /-6\.webp$/, 'le compagnon dans sa pose « montre »');
    await clic('[data-a="annonceVisite"]');
    await page.waitForSelector('#visite-bureau .visite-bulle:has-text("Cette croix ferme Flocon")');
    const trou = await page.locator('#visite-bureau .visite-trou').boundingBox(); const croix = await page.locator('[data-a="fermerFlocon"]').boundingBox();
    assert.ok(Math.abs(trou.x + 8 - croix.x) <= 3 && Math.abs(trou.y + 8 - croix.y) <= 3, 'la bulle montre la croix : ' + JSON.stringify([trou, croix]));
    await clic('#visite-bureau [data-v="suivant"]'); await page.waitForSelector('#visite-bureau .visite-bulle:has-text("cinq minutes")');
    await clic('#visite-bureau [data-v="suivant"]'); await page.waitForSelector('#visite-bureau', { state: 'detached' });
    await pause(800); assert.strictEqual(profil().permisVu, 4, 'annonce du niveau 4 notée');
    const proc = appli.process(); const fin = new Promise((r) => proc.once('exit', r));
    await clic('[data-a="fermerFlocon"]');
    await Promise.race([fin, pause(15000).then(() => { throw new Error('Flocon ne s’est pas fermé'); })]);
  });
  await etape('Niveau 4 : la relance automatique ne le rouvre pas', async () => {
    await toutFermer();
    const p = require('child_process').spawn(EXE, [], { env: Object.assign({}, process.env, { FLOCON_COMPTE: COMPTE }), stdio: 'ignore' });
    const code = await Promise.race([new Promise((r) => p.once('exit', r)), pause(20000).then(() => 'toujours ouvert')]);
    if (code === 'toujours ouvert') { try { p.kill(); } catch (e) { /* rien */ } }
    assert.notStrictEqual(code, 'toujours ouvert', 'Flocon s’est rouvert tout seul');
  });
  await etape('Niveau 4 : rouvert par le menu Démarrer, il reprend la séance', async () => {
    appli = await electron.launch({ executablePath: EXE, args: ['--ouvrir'], env: Object.assign({}, process.env, { FLOCON_COMPTE: COMPTE, FLOCON_CAMERA_FACTICE: '1' }), timeout: 60000 });
    page = await appli.firstWindow(); page.on('pageerror', noterErreur);
    await page.waitForSelector('.bureau-flocon', { timeout: 30000 });
    await page.waitForSelector('text=Séance à deux');
    assert.ok(!(await fenetre()).kiosk, 'au bureau, pas en plein écran');
    await attendreFenetre(zoneDeTravail, 'niveau 4 rouvert : barre des tâches de Windows visible');
    const avant = etat().session.id; tic();
    assert.strictEqual(etat().session.id, avant, 'même séance, aucune nouvelle prise de jetons');
  });
  await etape('Journal : après une relance, le code secret est demandé', async () => {
    await rubrique('Mes lectures'); await tuile('Mon journal');
    await page.waitForSelector('text=Le code secret de ton journal');
    await code('0000'); await page.waitForSelector('text=Ce n’est pas le bon code');
    await code('1357'); await page.waitForSelector('[data-in="pageJournal"]');
    await retour();
  });
  await etape('Niveau 4 → 1 : une seule fenêtre visible, les autres restent dans la barre, rien n’est perdu', async () => {
    const bureauAvant = profil().bureau;
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); });
    await tuile('Mon agenda'); await page.waitForSelector(fen('interne:agenda') + '.active');
    await page.fill('[data-in="evTitre"]', 'Atelier poterie');
    await tuile('Mon carnet de lecture'); await page.waitForSelector(fen('interne:carnetLecture') + '.active');
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('[data-in="pJetons"]'); await clic('[data-a="pNiveau"][data-n="1"]'); await clic('[data-a="pEnregistrer"]');
    tic(); assert.strictEqual(enfant('Test').niveau, 1);
    await page.waitForFunction(() => niveau() === 1, null, { timeout: 25000 });
    await page.waitForSelector('[data-a="fermerFlocon"]', { state: 'detached' });
    await attendreFenetre(couvreEcran, 'retour au niveau 1 : la barre de Windows est de nouveau cachée');
    await page.waitForFunction(() => document.querySelectorAll('.fen:not(.cache)').length === 1);
    for (const k of ['interne:agenda', 'interne:carnetLecture']) await page.waitForSelector(`#taches-centre .tb.ouvert[data-k="${k}"]`);
    // Au niveau 1, la fenêtre visible se ferme quand une autre s'ouvre ; celles rangées dans la barre y restent.
    await clic('#taches-centre [data-k="interne:carnetLecture"]'); await page.waitForSelector(fen('interne:carnetLecture') + '.active:not(.cache)');
    assert.strictEqual(await fenetresVisibles(), 1, 'une seule fenêtre visible au niveau 1');
    await page.waitForSelector('#taches-centre .tb.ouvert[data-k="interne:agenda"]');
    await clic('#taches-centre [data-k="interne:agenda"]'); await page.waitForSelector(fen('interne:agenda') + '.active:not(.cache)');
    assert.strictEqual(await page.inputValue('[data-in="evTitre"]'), 'Atelier poterie', 'ce qu’elle avait écrit est encore là');
    assert.strictEqual(await fenetresVisibles(), 1, 'toujours une seule fenêtre visible');
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); }); await page.waitForFunction(() => !S.vue);
    const b = profil().bureau;
    assert.deepStrictEqual([b.icones, b.epingles, b.postits], [bureauAvant.icones, bureauAvant.epingles, bureauAvant.postits], 'le bureau est resté le sien');
    // Retour au niveau 4 : la suite du scénario (verrous) vérifie les réglages de Test au niveau 4.
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('[data-in="pJetons"]'); await clic('[data-a="pNiveau"][data-n="4"]'); await clic('[data-a="pEnregistrer"]');
    tic(); assert.strictEqual(enfant('Test').niveau, 4);
    await page.waitForSelector('[data-a="fermerFlocon"]', { timeout: 25000 });
    await attendreFenetre(zoneDeTravail, 'de nouveau au niveau 4 : barre de Windows visible');
    await page.evaluate(async () => { for (const f of fenEtat().l.slice()) await fenFermer(f); });
    await page.evaluate(() => render());
    if (await page.locator('#annonce-niveau').count()) { await clic('[data-a="annoncePlusTard"]'); await page.waitForSelector('#annonce-niveau', { state: 'detached' }); }
  });
  // ---------- Lettre surprise (courrier.js) : contenu fictif, déposé comme le ferait un parent ----------
  const SURPRISE = path.join(BASE, 'surprise', 'tous');
  const jour = (dj) => { const d = new Date(); d.setDate(d.getDate() + dj); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const deposer = (debut, fin, attente, plus) => {
    fs.mkdirSync(SURPRISE, { recursive: true });
    fs.writeFileSync(path.join(SURPRISE, 'surprise.json'), JSON.stringify(Object.assign({ id: 'robot-' + debut, debut, fin, attente, expediteur: 'La Fée des Dents, Pays des Rêves', destinataires: 'Testine', objet: 'Une dent pas comme les autres',
      lettre: ['Chère Testine,', 'Ma petite souris est restée coincée dans ce courrier.\nToi seule peux l’aider.'], signature: ['À bientôt,', 'La Fée des Dents'], ps: 'P.-S. Brosse-toi bien les dents.',
      pieceJointe: '1 souris', panneaux: ['AU SECOURS !'], cri: 'Au secours !', buee: 'Fais-moi sortir par la machine à papier !', messageFin: 'Libérée ! Va voir l’imprimante.', messageEchec: 'L’imprimante dort : demande à un grand de l’allumer.' }, plus || {})), 'utf8');
    fs.copyFileSync(path.join(__dirname, 'surprise-essai.mp4'), path.join(SURPRISE, 'video.mp4'));
  };
  const idSurprise = () => 'robot-' + jour(-1);
  const suivi = () => ((profil().surprises || {})[idSurprise()] || {});
  // Le film de ces étapes, pris sur cette machine : une image dès que possible (assemblée ensuite en vidéo).
  let filmEnCours = null;
  function filmer(nom) {
    const d = path.join(CAPTURES, nom); fs.mkdirSync(d, { recursive: true });
    const t0 = Date.now(); const temps = []; let i = 0; const etat = { actif: true };
    (async () => { while (etat.actif) { try { const b = await page.screenshot({ type: 'jpeg', quality: 72 }); fs.writeFileSync(path.join(d, String(i++).padStart(4, '0') + '.jpg'), b); temps.push(Date.now() - t0); } catch (e) { await pause(100); } } })();
    return () => { etat.actif = false; fs.writeFileSync(path.join(d, 'temps.json'), JSON.stringify(temps)); };
  }
  await etape('Courrier : « Papa » et « Maman » par défaut, elle peut toujours lui écrire, l’icône est sur son bureau', async () => {
    fs.rmSync(path.join(BASE, 'surprise'), { recursive: true, force: true });
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await page.waitForSelector('[data-ico="courrier"]');
    await page.locator('[data-ico="courrier"]').dblclick();
    await clic(fen('interne:courrier') + ' [data-a="balEcrire"]');
    assert.deepStrictEqual(await page.locator('[data-in="balA"] option').allInnerTexts(), ['Papa', 'Maman'], 'elle écrit à Papa ou à Maman');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
    // Les étapes de la lettre surprise qui suivent se jouent sans adulte choisi : l'icône ne vient alors que de la surprise.
    await page.evaluate(() => { S.profil.courrierParents = []; sauverProfil(); }); await pause(800);
  });
  await etape('Lettre surprise : rien hors des dates', async () => {
    deposer('2000-01-01', '2000-01-31');
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await pause(3500);
    assert.strictEqual(await page.locator('#notif-surprise').count(), 0, 'pas de notification hors des dates');
    assert.strictEqual(await page.locator('[data-ico="courrier"]').count(), 0, 'pas de raccourci hors des dates');
    assert.strictEqual(await page.evaluate(() => typeof courrierSurBureau === 'function' && courrierSurBureau()), false);
  });
  await etape('Lettre surprise : la notification, puis la fenêtre Courrier avec la lettre', async () => {
    deposer(jour(-1), jour(1), 6);
    await lancer(); await page.waitForSelector('.bureau-flocon');
    filmEnCours = filmer('film-lettre-surprise');
    await pause(2000); assert.strictEqual(await page.locator('#notif-surprise').count(), 0, 'le courrier attend le délai demandé (6 s)');
    await page.waitForSelector('#notif-surprise.montree', { timeout: 15000 });
    assert.ok(await page.locator('#notif-surprise').innerText().then((t) => /Nouveau courrier/.test(t) && /La Fée des Dents/.test(t)), 'texte de la notification');
    await pause(1500); assert.ok(suivi().notifiee, 'notification notée dans le profil');
    await clic('#notif-surprise');
    await page.waitForSelector(fen('interne:courrier') + ' .lettre-manuscrite');
    const t = await page.locator('.lettre-manuscrite').innerText();
    assert.ok(t.includes('Chère Testine') && t.includes('La Fée des Dents'), 'la lettre est affichée');
    assert.strictEqual(await page.locator('#notif-surprise').count(), 0, 'la notification part quand on clique');
  });
  await etape('Lettre surprise : la pièce jointe bloque à 99 %, la vidéo joue, la buée s’écrit', async () => {
    await page.waitForSelector('.pj-pc:has-text("99 %")', { timeout: 15000 });
    await page.waitForSelector('[data-a="courrierImprimer"]');
    await page.waitForFunction(() => COUR.video && COUR.video.readyState >= 2 && !COUR.video.paused, null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelectorAll('.vitre-message span.vu').length >= 20, null, { timeout: 15000 });
    assert.strictEqual(await page.locator('.vitre.sortie, .vitre.libere').count(), 0, 'les personnages sont encore coincés');
    assert.ok(await page.evaluate(() => !!COUR.cri), 'ils crient en boucle tant qu’ils sont coincés');
    await pause(2500);
  });
  await etape('Lettre surprise : fermée sans imprimer, un raccourci Courrier reste ; pas de deuxième notification', async () => {
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
    await page.waitForSelector('[data-ico="courrier"]');
    filmEnCours(); filmEnCours = null;
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await pause(3500);
    assert.strictEqual(await page.locator('#notif-surprise').count(), 0, 'la notification ne revient pas');
    await page.waitForSelector('[data-ico="courrier"]');
    filmEnCours = filmer('film-impression');
    await page.locator('[data-ico="courrier"]').dblclick();
    await page.waitForSelector('[data-a="courrierImprimer"]', { timeout: 15000 });
  });
  await etape('Lettre surprise : imprimante en panne, les personnages restent coincés', async () => {
    await appli.evaluate(() => { global.__floconImpression = 'echec'; global.__floconDerniereImpression = null; });
    await clic('[data-a="courrierImprimer"]');
    await page.waitForSelector('.pj-echec:has-text("L’imprimante dort")');
    assert.strictEqual(await page.locator('.vitre.sortie, .vitre.libere').count(), 0, 'pas de sortie sans impression réussie');
    assert.ok(await page.locator('[data-a="courrierImprimer"]').isEnabled(), 'le bouton reste disponible');
    assert.ok(!suivi().imprimee, 'rien de noté comme imprimé');
    await pause(1500);
  });
  await etape('Lettre surprise : impression réussie, les personnages sortent, 100 %, message de fin', async () => {
    await appli.evaluate(() => { global.__floconImpression = 'ok'; });
    await clic('[data-a="courrierImprimer"]');
    await page.waitForSelector('.vitre.sortie, .vitre.libere');
    await page.waitForSelector('.vitre-fin:has-text("Libérée")', { timeout: 10000 });
    await page.waitForSelector('.pj-pc:has-text("100 %")');
    const html = await appli.evaluate(() => global.__floconDerniereImpression);
    assert.ok(html && html.includes('size:A4') && html.includes('Chère Testine') && html.includes('P.-S. Brosse-toi bien les dents.'), 'la lettre complète part à l’imprimante');
    assert.ok(!html.includes('Fais-moi sortir') && !html.includes('<video'), 'sans la pièce jointe');
    await pause(1500); assert.ok(suivi().imprimee, 'impression notée');
    await pause(3000);
    assert.ok(await page.locator('.vitre-fin').isVisible(), 'le message de fin reste affiché');
    assert.ok(await page.evaluate(() => !COUR.cri), 'plus de cris une fois libérés');
    filmEnCours(); filmEnCours = null;
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
  });
  await etape('Boîte aux lettres : la lettre reste (libérée), elle y répond, l’adulte répond en signant, la réponse est annoncée', async () => {
    const boite = () => { try { return lire(path.join(docs('Mes carnets'), 'courrier.json')); } catch (e) { return null; } };
    // L'icône reste après l'impression : elle ouvre sa boîte, avec la lettre gardée telle qu'elle l'a laissée.
    await page.waitForSelector('[data-ico="courrier"]');
    await page.locator('[data-ico="courrier"]').dblclick();
    await page.waitForSelector(fen('interne:courrier') + ' .bal-ligne:has-text("La Fée des Dents")');
    const l0 = (boite() || { lettres: [] }).lettres.find((x) => x.id === 'surprise:' + idSurprise());
    assert.ok(l0 && l0.libere && l0.texte.join(' ').includes('Chère Testine'), 'la lettre est gardée, libérée');
    await clic(fen('interne:courrier') + ' .bal-ligne:has-text("La Fée des Dents")');
    await page.waitForSelector('.bal-libere:has-text("Libérée")');
    assert.strictEqual(await page.locator('.vitre, video').count(), 0, 'relue sans la vidéo ni les cris');
    // Elle répond.
    await clic('[data-a="balRepondre"]');
    await page.waitForSelector('[data-in="balTexte"]');
    assert.strictEqual(await page.inputValue('[data-in="balObjet"]'), 'Re : Une dent pas comme les autres');
    await clic('[data-a="balEnvoyer"]'); await page.waitForSelector('.toast:has-text("Écris d’abord")', { timeout: 5000 }).catch(() => {});
    assert.strictEqual(((boite() || {}).lettres || []).filter((x) => x.sens === 'envoye').length, 0, 'une lettre vide ne part pas');
    await page.fill('[data-in="balTexte"]', 'Chère Fée,\n\nMerci, la souris est bien arrivée !');
    await clic('[data-a="balEnvoyer"]');
    await page.waitForSelector(fen('interne:courrier') + ' .bal-ligne:has-text("À La Fée des Dents")');
    const env = boite().lettres.find((x) => x.sens === 'envoye');
    assert.ok(env && env.a === 'La Fée des Dents, Pays des Rêves' && env.texte.join(' ').includes('la souris est bien arrivée'), 'la lettre est rangée dans les envoyées');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
    // L'adulte la lit dans l'Espace parent et répond en signant comme l'expéditeur.
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('.bal-p .bal-p-item:has-text("la souris est bien arrivée")');
    assert.strictEqual(await page.inputValue('[data-in="balPSigne"]'), 'La Fée des Dents', 'signature proposée : l’expéditeur');
    await page.fill('[data-in="balPReponse"]', 'Chère Testine,\n\nLa souris te dit merci !');
    await clic('[data-a="balPRepondre"]'); await page.waitForSelector('.bal-p-item:has-text("Répondu le")');
    await clic('[data-a="fermerVoile"]'); await fermerFenetre('bureau:perso');
    // La réponse est annoncée une fois sur son bureau, et se lit dans sa boîte.
    await page.waitForSelector('#notif-surprise.montree:has-text("La Fée des Dents")', { timeout: 15000 });
    await clic('#notif-surprise');
    await page.waitForSelector(fen('interne:courrier') + ' .lettre-manuscrite:has-text("La souris te dit merci")');
    const rep = boite().lettres.find((x) => x.repondA === env.id);
    assert.ok(rep && rep.de === 'La Fée des Dents' && rep.notifiee && rep.lu, 'réponse reçue, annoncée, lue');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
  });
  await etape('Courrier par le téléphone : ses lettres sont publiées pour le tableau parent, la réponse déposée arrive dans sa boîte', async () => {
    const copie = lire(path.join(BASE, 'boite', 'test', 'courrier.json'));
    const sienne = copie.lettres.find((x) => x.texte.join(' ').includes('la souris est bien arrivée'));
    assert.ok(sienne && sienne.reponse && sienne.reponse.de === 'La Fée des Dents', 'sa lettre et la réponse du PC sont dans la copie');
    assert.ok(!copie.lettres.some((x) => /Chère Testine/.test(x.texte.join(' '))), 'seulement les lettres qu’elle a écrites');
    // Elle écrit une deuxième lettre, sa session est fermée, le parent répond au téléphone.
    await page.locator('[data-ico="courrier"]').dblclick();
    await clic(fen('interne:courrier') + ' [data-a="balEcrire"]');
    await page.fill('[data-in="balTexte"]', 'Chère Fée,\n\nEst-ce que tu gardes toutes les dents ?');
    await clic('[data-a="balEnvoyer"]'); await page.waitForSelector('.toast:has-text("Ta lettre est partie")');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
    await pause(1000);
    const deux = lire(path.join(BASE, 'boite', 'test', 'courrier.json')).lettres.find((x) => x.texte.join(' ').includes('toutes les dents'));
    assert.ok(deux && !deux.reponse, 'la nouvelle lettre est publiée');
    fs.writeFileSync(path.join(BASE, 'enfants', 'test', 'reponses.json'), JSON.stringify([{ id: 'tel-robot', repondA: deux.id, de: 'La Fée des Dents', texte: 'Chère Testine,\n\nOui, j’en fais un château.', le: new Date().toISOString() }]));
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await page.waitForSelector('#notif-surprise.montree:has-text("La Fée des Dents")', { timeout: 20000 });
    await clic('#notif-surprise');
    await page.waitForSelector(fen('interne:courrier') + ' .lettre-manuscrite:has-text("j’en fais un château")');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
    await lancer(); await page.waitForSelector('.bureau-flocon'); await pause(5000);
    assert.strictEqual(boiteTest().lettres.filter((x) => x.id === 'tel-robot').length, 1, 'rangée une seule fois');
    assert.ok(lire(path.join(BASE, 'boite', 'test', 'courrier.json')).lettres.find((x) => x.id === deux.id).reponse, 'le téléphone voit qu’elle l’a reçue');
    fs.rmSync(path.join(BASE, 'enfants', 'test', 'reponses.json'), { force: true });
  });
  await etape('Lettre surprise : option « libérer sans imprimante », les personnages sortent même si l’imprimante ne répond pas', async () => {
    deposer(jour(-1), jour(1), 1, { id: 'robot-sans-imprimante', libererSansImprimante: true });
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await page.waitForSelector('#notif-surprise.montree', { timeout: 15000 }); await clic('#notif-surprise');
    await page.waitForSelector('[data-a="courrierImprimer"]', { timeout: 15000 });
    assert.strictEqual(await page.locator('.vitre.sortie, .vitre.libere').count(), 0, 'rien ne bouge avant le clic');
    await appli.evaluate(() => { global.__floconImpression = 'echec'; });
    await clic('[data-a="courrierImprimer"]');
    await page.waitForSelector('.vitre.sortie, .vitre.libere');
    await page.waitForSelector('.vitre-fin', { timeout: 10000 });
    assert.strictEqual(await page.locator('.pj-echec').count(), 0, 'pas de message d’échec avec cette option');
    await appli.evaluate(() => { global.__floconImpression = 'ok'; });
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
  });
  await etape('Lettre surprise : la « mise à jour » remet les lettres en place, une seule fois, puis ouvre la boîte', async () => {
    deposer(jour(-1), jour(1), 1, { id: 'robot-sans-imprimante', libererSansImprimante: true, reparation: { id: 'robot-accents', titre: 'Mise à jour de ton ordinateur', texte: 'Les personnages ont mélangé les lettres.', fin: 'Tout est réparé !' } });
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await page.waitForSelector('#reparation .rep-lettre span.casse', { timeout: 15000 });
    assert.ok(/Ã/.test(await page.textContent('#reparation .rep-lettre')), 'les accents apparaissent d’abord abîmés');
    await page.waitForSelector('#reparation .rep-etat:has-text("Réparation terminée")', { timeout: 20000 });
    assert.ok(!/Ã/.test(await page.textContent('#reparation .rep-lettre')) && /Chère Testine/.test(await page.textContent('#reparation .rep-lettre')), 'puis remis en place');
    assert.ok(profil().reparations && profil().reparations['robot-accents'], 'notée dans son profil');
    await clic('#rep-ouvrir');
    await page.waitForSelector(fen('interne:courrier') + ' .lettre-manuscrite:has-text("Chère Testine")');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
    await lancer(); await page.waitForSelector('.bureau-flocon'); await pause(4000);
    assert.strictEqual(await page.locator('#reparation').count(), 0, 'une seule fois');
  });
  await etape('Lettre surprise sans libération : la photo jointe s’ouvre à 100 %, l’impression est facultative', async () => {
    deposer(jour(-1), jour(1), 1, { id: 'robot-simple', liberation: false, objet: 'On est en grève !', pieceJointe: 'notre pancarte' });
    fs.rmSync(path.join(SURPRISE, 'video.mp4'), { force: true });
    fs.copyFileSync(path.join(__dirname, '..', '..', 'app', 'ui', 'img', 'bureau', 'icones', 'dessiner.webp'), path.join(SURPRISE, 'image.webp'));
    await lancer(); await page.waitForSelector('.bureau-flocon');
    await page.waitForSelector('#notif-surprise.montree', { timeout: 15000 }); await clic('#notif-surprise');
    await page.waitForSelector(fen('interne:courrier') + ' .lettre-manuscrite:has-text("Chère Testine")');
    await page.waitForSelector('#courrier-pj .pj-photo img', { timeout: 15000 });
    assert.strictEqual((await page.textContent('#courrier-pj .pj-pc')).trim(), '100 %', 'la pièce jointe va jusqu’au bout');
    assert.ok(await page.locator('#courrier-pj .pj-photo img').evaluate((i) => i.complete && i.naturalWidth > 0), 'la photo se charge vraiment');
    assert.strictEqual(await page.locator('.vitre, .vitre-buee, .vitre-fin').count(), 0, 'ni vitre, ni buée, ni « libérés »');
    assert.strictEqual(await page.locator('.pj-echec').count(), 0);
    await appli.evaluate(() => { global.__floconImpression = 'echec'; });
    await clic('[data-a="courrierImprimer"]');
    await page.waitForSelector('.pj-echec', { timeout: 10000 });
    assert.strictEqual(await page.locator('#courrier-pj .pj-photo img').count(), 1, 'un échec ne change rien à la photo');
    await appli.evaluate(() => { global.__floconImpression = 'ok'; global.__floconDerniereImpression = ''; });
    await clic('[data-a="courrierImprimer"]');
    await page.waitForSelector('.imprimer-courrier.fait', { timeout: 10000 });
    const html = await appli.evaluate(() => global.__floconDerniereImpression || '');
    assert.ok(/<img src="data:image\/webp;base64,/.test(html) && /Chère Testine/.test(html), 'la lettre part avec la photo dessous');
    assert.strictEqual(await page.locator('.vitre-fin').count(), 0, 'pas de message de libération');
    await clic(fen('interne:courrier') + ' [data-a="fermerOutil"]');
  });
  fs.rmSync(path.join(BASE, 'surprise'), { recursive: true, force: true });
  if (filmEnCours) filmEnCours();
  await etape('Espace parent : refaire l’atelier', async () => {
    await rubrique('Mon style'); await clic('[data-a="espaceParent"]'); await code('1234');
    await page.waitForSelector('[data-a="pRefaireAtelier"]'); await clic('[data-a="pRefaireAtelier"]');
    await page.waitForSelector('text=Cet ordinateur est presque prêt');
    assert.ok((await fenetre()).kiosk, 'plein écran');
    const p = lire(path.join(os.homedir(), 'AppData', 'Roaming', 'Flocon', 'profil.json'));
    assert.strictEqual(p.atelierFait, false); assert.strictEqual(p.prenom, 'Testine', 'le reste du profil est gardé');
  });
  await etape('Aucune erreur JavaScript pendant la deuxième séance', async () => { assert.deepStrictEqual(erreursPage, [], 'Erreurs : ' + erreursPage.join(' ¦ ')); });
  await fermer();

  const lignes = resultats.map((r) => `| Interface : ${r.nom} | ${r.ok ? 'ok' : 'ÉCHEC : ' + String(r.detail).replace(/\|/g, '/')} |`);
  fs.writeFileSync(path.join(CAPTURES, 'interface.md'), lignes.join('\n') + '\n');
  process.exit(resultats.every((r) => r.ok) ? 0 : 1);
})().catch(async (e) => { console.error('Le robot s’est arrêté : ' + e.stack); try { await page.screenshot({ path: path.join(CAPTURES, 'arret.png') }); } catch (x) { /* rien */ } await fermer(); process.exit(1); });
