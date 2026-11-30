// Les logiciels extérieurs : menu Démarrer lu une fois, reconnaissance de leur fenêtre, attente bornée.
//   node tests/logiciels-ouverts.test.js
const assert = require('assert');
const { EventEmitter } = require('events');
const LO = require('../app/lib/logiciels-ouverts');

const PF = 'C:\\Program Files', PF86 = 'C:\\Program Files (x86)', LAD = 'C:\\Users\\Brune\\AppData\\Local';
const RACINES = [PF, PF86, LAD + '\\Programs', 'C:\\Games'];

// ---------- Menu Démarrer : même règle qu'avant (nom exact, sinon le plus court qui le contient) ----------
const menu = LO.lireMenu(JSON.stringify([
  { Name: 'GCompris Teachers', AppID: '{6D809377-6AF0-444B-8957-A3773F02200E}\\KDE\\gcompris-teachers.exe' },
  { Name: 'GCompris', AppID: '{6D809377-6AF0-444B-8957-A3773F02200E}\\GCompris-Qt\\bin\\gcompris-qt.exe' },
  { Name: 'Minecraft Launcher', AppID: 'Microsoft.4297127D64EC6_8wekyb3d8bbwe!Minecraft' },
  { Name: 'Minecraft pour Windows', AppID: 'Microsoft.MinecraftUWP_8wekyb3d8bbwe!App' },
  { Name: 'Magnétophone', AppID: 'Microsoft.WindowsSoundRecorder_8wekyb3d8bbwe!App' },
  { Name: 'Scratch 3', AppID: 'C:\\Program Files\\Scratch 3\\Scratch 3.exe' },
  { Name: 'Incredibox', AppID: 'SoFunnyLLC.Incredibox_7xvh3h1h4h2s4!App' }
]));
assert.strictEqual(menu.length, 7, 'liste lue');
assert.strictEqual(LO.choisirEntreeMenu(menu, 'GCompris', true), '{6D809377-6AF0-444B-8957-A3773F02200E}\\GCompris-Qt\\bin\\gcompris-qt.exe', 'GCompris exact, pas Teachers');
assert.strictEqual(LO.choisirEntreeMenu(menu, 'Scratch'), 'C:\\Program Files\\Scratch 3\\Scratch 3.exe', 'le plus court qui contient');
assert.strictEqual(LO.choisirEntreeMenu(menu, 'Scratch', true), null, 'exact demandé : rien');
assert.strictEqual(LO.choisirEntreeMenu(menu, 'minecraft POUR windows'), 'Microsoft.MinecraftUWP_8wekyb3d8bbwe!App', 'sans tenir compte des majuscules');
assert.strictEqual(LO.choisirEntreeMenu(menu, 'Magnétophone'), 'Microsoft.WindowsSoundRecorder_8wekyb3d8bbwe!App', 'accents gardés');
assert.strictEqual(LO.choisirEntreeMenu(menu, 'Minecraft Bedrock'), null, 'absent : rien');
assert.strictEqual(LO.choisirEntreeMenu(menu, ''), null, 'nom vide : rien');
// PowerShell rend un objet seul, ou rien, ou n'importe quoi.
assert.deepStrictEqual(LO.lireMenu('{"Name":"Krita","AppID":"x"}'), [{ Name: 'Krita', AppID: 'x' }], 'une seule entrée');
assert.deepStrictEqual(LO.lireMenu(''), [], 'menu vide');
assert.strictEqual(LO.lireMenu('Get-StartApps : erreur'), null, 'sortie illisible : null (on retombe sur la recherche une par une)');
assert.deepStrictEqual(LO.lireMenu('{"value":[{"Name":"A","AppID":"b"}],"Count":1}'), [{ Name: 'A', AppID: 'b' }], 'forme {value, Count} de PowerShell 5.1');

// ---------- Empreinte d'un lancement ----------
assert.strictEqual(LO.paquetDepuisAppId('Microsoft.MinecraftUWP_8wekyb3d8bbwe!App'), 'Microsoft.MinecraftUWP');
assert.strictEqual(LO.paquetDepuisAppId('{6D809377-6AF0-444B-8957-A3773F02200E}\\KDE\\x.exe'), null, 'logiciel de bureau : pas de paquet');
assert.strictEqual(LO.racineInstallation(PF + '\\LibreOffice\\program\\swriter.exe', RACINES), PF + '\\LibreOffice', 'LibreOffice : tout son dossier');
assert.strictEqual(LO.racineInstallation(PF + '\\Krita (x64)\\bin\\krita.exe', RACINES), PF + '\\Krita (x64)');
assert.strictEqual(LO.racineInstallation(LAD + '\\Programs\\Scratch 3\\Scratch 3.exe', RACINES), LAD + '\\Programs\\Scratch 3', 'la racine la plus longue gagne');
assert.strictEqual(LO.racineInstallation('C:\\Games\\Incredibox v1.2\\app\\Incredibox.exe', RACINES), 'C:\\Games\\Incredibox v1.2', 'copie locale d’Incredibox');
assert.strictEqual(LO.racineInstallation('C:\\Windows\\System32\\calc.exe', RACINES), null, 'jamais tout Windows');
assert.strictEqual(LO.racineInstallation(PF + '\\outil.exe', RACINES), null, 'exe posé à même Program Files : pas de racine');
assert.strictEqual(LO.racineInstallation('D:\\Jeux\\Truc\\truc.exe', RACINES), 'D:\\Jeux\\Truc', 'ailleurs : son dossier');

const writer = LO.empreinte({ ref: 'writer', nom: 'LibreOffice Writer', pid: 100, exe: PF + '\\LibreOffice\\program\\swriter.exe', depuis: 1 }, RACINES);
const impress = LO.empreinte({ ref: 'impress', nom: 'LibreOffice Impress', pid: 200, exe: PF + '\\LibreOffice\\program\\simpress.exe', depuis: 2 }, RACINES);
const calc = LO.empreinte({ ref: 'calculatrice', nom: 'Calculatrice', pid: 300, exe: 'C:\\Windows\\System32\\calc.exe', depuis: 3 }, RACINES);
const mc = LO.empreinte({ ref: 'minecraft', nom: 'Minecraft', appId: 'Microsoft.MinecraftUWP_8wekyb3d8bbwe!App', depuis: 4 }, RACINES);
const scratch = LO.empreinte({ ref: 'scratch', nom: 'Scratch', pid: 400, exe: PF + '\\Scratch 3\\Scratch 3.exe', depuis: 5 }, RACINES);
assert.strictEqual(calc.racine, null); assert.ok(calc.noms.includes('calculatorapp'), 'Calculatrice : reconnue par son nom de processus');
assert.ok(scratch.noms.includes('scratch 3'), 'le nom de l’exe lancé compte aussi');

// ---------- Lecture du relevé PowerShell ----------
const releve = [
  '\uFEFF4242|soffice.bin|' + PF + '\\LibreOffice\\program\\soffice.bin|Sans nom 1 - LibreOffice Writer',
  '5000|CalculatorApp|C:\\Program Files\\WindowsApps\\Microsoft.WindowsCalculator_11.2_x64__8wekyb3d8bbwe\\CalculatorApp.exe|Calculatrice',
  '6000|Minecraft.Windows|C:\\Program Files\\WindowsApps\\Microsoft.MinecraftUWP_1.21.0.3_x64__8wekyb3d8bbwe\\Minecraft.Windows.exe|Minecraft',
  '7000|explorer|C:\\Windows\\explorer.exe|Documents',
  '7100|Flocon|C:\\Program Files\\Flocon\\Flocon.exe|Flocon',
  '400|Scratch 3|' + PF + '\\Scratch 3\\Scratch 3.exe|Scratch 3.29 | mon jeu',
  '8000|ApplicationFrameHost|C:\\Windows\\System32\\ApplicationFrameHost.exe|Calculatrice',
  '8100|ApplicationFrameHost|C:\\Windows\\System32\\ApplicationFrameHost.exe|Paramètres',
  '--',
  'n’importe quoi',
  'abc|x|y|z',
  ''
].join('\r\n');
const fenetres = LO.lireLignes(releve);
assert.strictEqual(fenetres.length, 8, 'huit fenêtres lues, le reste ignoré');
assert.strictEqual(fenetres[0].pid, 4242, 'marque BOM ignorée');
assert.strictEqual(fenetres[5].titre, 'Scratch 3.29 | mon jeu', 'un « | » dans le titre est gardé');

// ---------- Reconnaissance ----------
const f = (pid) => fenetres.find((x) => x.pid === pid);
assert.ok(LO.correspond(f(4242), writer), 'soffice.bin lancé par swriter.exe : reconnu par le dossier');
assert.ok(LO.correspond(f(5000), calc), 'CalculatorApp : reconnu par le nom');
assert.ok(LO.correspond(f(6000), mc), 'Minecraft du Store : reconnu par le paquet');
assert.ok(LO.correspond(f(400), scratch), 'Scratch : reconnu par le pid');
assert.ok(!LO.correspond(f(7000), calc) && !LO.correspond(f(7000), writer), 'l’Explorateur n’est à personne');
assert.ok(![writer, impress, calc, mc, scratch].some((l) => LO.correspond(f(7100), l)), 'Flocon lui-même n’est jamais compté');
assert.ok(!LO.correspond(f(6000), calc), 'pas de confusion entre logiciels');
assert.ok(LO.correspond(f(8000), calc), 'Calculatrice montrée par ApplicationFrameHost : reconnue par son titre');
assert.ok(!LO.correspond(f(8100), calc) && !LO.correspond(f(8000), writer) && !LO.correspond(f(8000), scratch), 'les autres fenêtres d’ApplicationFrameHost ne sont à personne');

const liste = LO.fenetresDesLancements(fenetres, [writer, impress, calc, mc, scratch]);
assert.deepStrictEqual(liste.map((x) => x.pid).sort((a, b) => a - b), [400, 4242, 5000, 6000, 8000], 'cinq fenêtres de logiciels lancés');
assert.strictEqual(liste.find((x) => x.pid === 4242).ref, 'impress', 'soffice.bin partagé : le lancement le plus récent l’emporte');
assert.deepStrictEqual(Object.keys(liste[0]).sort(), ['nom', 'pid', 'processus', 'ref', 'titre'], 'forme de la liste pour la barre');
assert.deepStrictEqual(LO.fenetresDesLancements(fenetres, []), [], 'rien de lancé : rien');
assert.deepStrictEqual(LO.fenetresDesLancements(fenetres.concat([fenetres[0]]), [writer]).length, 1, 'une seule entrée par processus');

// ---------- Scripts PowerShell : bornés, sans boucle infinie ----------
const s1 = LO.scriptFenetres();
assert.ok(!/while/.test(s1), 'un relevé simple ne boucle pas');
assert.ok(/SessionId -eq \$s/.test(s1) && /MainWindowHandle -ne 0/.test(s1), 'seulement les fenêtres de sa session');
const s2 = LO.scriptFenetres({ boucle: true, dureeS: 99999, pauseMs: 1, pidFlocon: 1234 });
assert.ok(/AddSeconds\(300\)/.test(s2), 'durée plafonnée à 5 minutes');
assert.ok(/Milliseconds 200\b/.test(s2), 'pause d’au moins 200 ms');
assert.ok(/Get-Process -Id 1234 -ErrorAction SilentlyContinue/.test(s2), 's’arrête si Flocon disparaît');
assert.ok(/AddSeconds\(60\)/.test(LO.scriptFenetres({ boucle: true })), 'durée par défaut : 60 s');
assert.ok(!/Get-Process -Id undefined/.test(LO.scriptFenetres({ boucle: true, pidFlocon: 'x; rm' })), 'pid de Flocon invalide : ignoré');
assert.ok(/Get-Process -Id 4242 /.test(LO.scriptPremierPlan(4242)), 'premier plan : le bon processus');
for (const mauvais of [0, -1, 1.5, '12; Stop-Computer', null, undefined, 'abc']) assert.throws(() => LO.scriptPremierPlan(mauvais), 'refusé : ' + mauvais);

// ---------- Attente d'une fenêtre (PowerShell simulé) ----------
function fauxPs() { const p = new EventEmitter(); p.stdout = new EventEmitter(); p.tue = false; p.kill = () => { p.tue = true; }; return p; }
let horloge = 0;
(async () => {
  // 1. La fenêtre apparaît au deuxième relevé (ligne coupée en deux morceaux).
  {
    let p, scriptRecu; const ev = [];
    LO.attendreFenetre(scratch, { lancerPs: (s) => { scriptRecu = s; p = fauxPs(); return p; }, maintenant: () => horloge, pidFlocon: 77, dureeS: 90, delaiLentMs: 50,
      surOuvert: (fen, ms) => ev.push(['ouvert', fen.pid, ms]), surLent: () => ev.push(['lent']), surFin: (r) => ev.push(['fin', r.trouve]) });
    assert.ok(/AddSeconds\(90\)/.test(scriptRecu) && /Get-Process -Id 77 /.test(scriptRecu), 'boucle bornée et liée à Flocon');
    horloge = 0; p.stdout.emit('data', Buffer.from('7000|explorer|C:\\Windows\\explorer.exe|Documents\r\n--\r\n'));
    assert.deepStrictEqual(ev, [], 'rien encore');
    horloge = 3200; p.stdout.emit('data', Buffer.from('400|Scratch 3|' + PF + '\\Scratch 3\\Scr'));
    assert.deepStrictEqual(ev, [], 'ligne incomplète : on attend la suite');
    p.stdout.emit('data', Buffer.from('atch 3.exe|Scratch 3.29\r\n--\r\n'));
    assert.deepStrictEqual(ev, [['ouvert', 400, 3200], ['fin', true]], 'apparue après 3,2 s');
    assert.ok(p.tue, 'PowerShell arrêté dès que la fenêtre est vue');
    p.stdout.emit('data', Buffer.from('400|Scratch 3|x|y\r\n')); p.emit('exit', 1);
    assert.strictEqual(ev.length, 2, 'plus rien ensuite');
    await new Promise((r) => setTimeout(r, 80));
    assert.strictEqual(ev.length, 2, 'pas d’annonce « lent » après coup');
  }
  // 2. Rien ne vient : « lent » au bout du délai, puis la fin de PowerShell arrête tout.
  {
    let p; const ev = [];
    LO.attendreFenetre(mc, { lancerPs: () => { p = fauxPs(); return p; }, delaiLentMs: 30,
      surOuvert: () => ev.push('ouvert'), surLent: () => ev.push('lent'), surFin: (r) => ev.push('fin:' + r.trouve + ':' + r.lent) });
    await new Promise((r) => setTimeout(r, 60));
    assert.deepStrictEqual(ev, ['lent'], 'annoncé lent');
    p.emit('exit', 0);
    assert.deepStrictEqual(ev, ['lent', 'fin:false:true'], 'fin sans fenêtre');
  }
  // 3. Elle arrive après l'annonce « lent » : le message part quand même.
  {
    let p; const ev = [];
    LO.attendreFenetre(calc, { lancerPs: () => { p = fauxPs(); return p; }, delaiLentMs: 10, surOuvert: (x, ms, lent) => ev.push('ouvert:' + lent), surLent: () => ev.push('lent') });
    await new Promise((r) => setTimeout(r, 30));
    p.stdout.emit('data', Buffer.from('5000|CalculatorApp|C:\\Program Files\\WindowsApps\\Microsoft.WindowsCalculator_1_x64__8wekyb3d8bbwe\\CalculatorApp.exe|Calculatrice\n'));
    assert.deepStrictEqual(ev, ['lent', 'ouvert:true']);
  }
  // 4. PowerShell absent ou en échec : on s'arrête sans annoncer « lent » (rien n'est inventé).
  {
    let p; const ev = [];
    LO.attendreFenetre(calc, { lancerPs: () => { p = fauxPs(); return p; }, delaiLentMs: 20, surLent: () => ev.push('lent'), surFin: (r) => ev.push('fin:' + r.trouve) });
    p.emit('error', new Error('ENOENT'));
    await new Promise((r) => setTimeout(r, 40));
    assert.deepStrictEqual(ev, ['fin:false'], 'échec de PowerShell : silencieux');
  }
  // 5. Arrêt demandé (relancé, ou le logiciel s'est fermé en erreur) : PowerShell tué, plus d'annonce.
  {
    let p; const ev = [];
    const a = LO.attendreFenetre(calc, { lancerPs: () => { p = fauxPs(); return p; }, delaiLentMs: 20, surLent: () => ev.push('lent'), surFin: () => ev.push('fin') });
    a.arreter(); a.arreter();
    await new Promise((r) => setTimeout(r, 40));
    assert.ok(p.tue); assert.deepStrictEqual(ev, ['fin'], 'arrêté une seule fois, sans « lent »');
  }
  console.log('Logiciels extérieurs : tous les tests passent.');
})().catch((e) => { console.error(e); process.exit(1); });
