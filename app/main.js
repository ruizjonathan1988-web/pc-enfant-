'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, screen, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn, execFile } = require('child_process');
const { C, lireJson, ecrireJson } = require('./lib/chemins');
const CAT = require('./lib/catalogue');
const LO = require('./lib/logiciels-ouverts');
const E = require('./lib/enfants');
const os = require('os');

app.setName('Flocon');
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
// Relancé chaque minute par le Planificateur : si une copie tourne déjà, celle-ci s'arrête sans rien faire.
app.on('second-instance', (_e, argv) => {
  // Le raccourci « Flocon » du menu Démarrer (niveau 4) rouvre la fenêtre ; les relances automatiques ne font rien.
  if (argv.includes('--ouvrir') && fen) { try { fs.unlinkSync(FICHIER_FERME); } catch (e) { /* rien */ } fen.show(); fen.restore(); fen.focus(); }
});

let fen = null;
let quitter = false;
let pleinEcran = true;

const DOSSIER_PROFIL = path.join(app.getPath('appData'), 'Flocon');
const FICHIER_PROFIL = path.join(DOSSIER_PROFIL, 'profil.json');
const FICHIER_FERME = path.join(DOSSIER_PROFIL, 'ferme.json');
// Date de chaque document Word au moment où Flocon l'a fabriqué : s'il a changé depuis, elle l'a retouché dans Writer.
const FICHIER_DOCUMENTS = path.join(DOSSIER_PROFIL, 'documents.json');
let seanceCourante = null;

function dossiers() {
  const docs = app.getPath('documents');
  return {
    exposes: path.join(docs, 'Mes exposés'),
    carnets: path.join(docs, 'Mes carnets'),
    textes: path.join(docs, 'Mes textes'),
    creations: path.join(docs, 'Mes créations'),
    photos: path.join(app.getPath('pictures'), 'Mes photos'),
    musique: app.getPath('music'),
    livresAudio: path.join(app.getPath('music'), 'Mes livres audio'),
    films: path.join(app.getPath('videos'), 'Mes films'),
    animations: path.join(docs, 'Mes animations'),
    histoires: path.join(docs, 'Mes histoires'),
    bd: path.join(docs, 'Mes BD'),
    cubes: path.join(docs, 'Mes créations 3D'),
    decors: path.join(app.getPath('pictures'), 'Mes décors'),
    personnages: path.join(docs, 'Mes personnages')
  };
}

// L'enfant de cette session : celui dont le compte Windows est ouvert.
// En test (ou depuis un compte inconnu), le premier enfant de la configuration.
const COMPTE = process.env.FLOCON_COMPTE || os.userInfo().username;
// Robot de test : une caméra et un micro simulés (jamais en usage normal).
if (process.env.FLOCON_CAMERA_FACTICE === '1') { app.commandLine.appendSwitch('use-fake-device-for-media-stream'); app.commandLine.appendSwitch('use-fake-ui-for-media-stream'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }
function configComplete() { return E.normaliser(lireJson(C.config, null) || require('./lib/tirelire').configParDefaut()); }
function enfantCourant(c) { return E.trouver(c, COMPTE) || c.enfants[0]; }
function config() { const c = configComplete(); return E.vue(c, enfantCourant(c)); }
function fichiers() { return C.pour(enfantCourant(configComplete()).compte); }

function configPublique() {
  const c = config();
  // Le sel et l'empreinte du code servent à vérifier le code à l'écran ; ce qui compte vraiment
  // (temps à deux, réglages) est revérifié par le gardien, que l'enfant ne peut pas contourner.
  const T = require('./lib/tirelire');
  return { niveau: c.niveau || 1, enfant: { prenom: c.enfant && c.enfant.prenom }, jetonsSemaine: c.jetonsSemaine, maxParSeance: c.maxParSeance, aDeuxMaxMinutes: c.aDeuxMaxMinutes, sites: c.sites, jeux: c.jeux || [], interdits: c.interdits || [], pinSel: c.pinSel, pinHash: c.pinHash, plages: c.plages || null,
    // Temps par jour (null : pas de limite par jour) et jetons encore permis aujourd'hui (le gardien fait foi).
    tempsJour: T.normaliserTempsJour(c.tempsJour), resteJour: T.resteJour(c, lireJson(fichiers().etat, null), new Date()),
    aidesWindows: c.aidesWindows === true,
    // Plage horaire vue maintenant (le gardien fait foi ; ceci sert à l'affichage, sans attendre son tic).
    plage: require('./lib/tirelire').etatPlage(c.plages, new Date()) };
}

// L'imprimante par défaut se règle compte par compte sous Windows : dans la session d'un enfant, c'est souvent
// « Microsoft Print to PDF » ou « Adobe PDF », même quand la vraie imprimante est installée pour tout le PC. Toutes les
// impressions de Flocon (dessins, livrets, BD, exposés, lettre surprise) proposeraient alors un fichier PDF au lieu
// du papier. Au démarrage, si l'imprimante par défaut de son compte ne sort pas de papier, Flocon met à sa place une
// vraie imprimante (celle de marque connue d'abord, voir app/lib/surprise.js), pour son compte seulement, et coupe
// « Laisser Windows gérer mon imprimante par défaut », qui la remettrait au hasard. Rien ne change si une vraie
// imprimante est déjà par défaut, ni s'il n'y en a aucune. Pas en test ni hors de Windows.
async function reglerImprimante() {
  if (process.platform !== 'win32' || C.DEV || process.env.FLOCON_CAMERA_FACTICE === '1' || !fen || fen.isDestroyed()) return;
  try {
    const S = require('./lib/surprise');
    const l = await fen.webContents.getPrintersAsync();
    const def = l.find((p) => p.isDefault);
    if (def && !S.imprimanteVirtuelle(def.name)) return;
    const choix = S.choisirImprimante(l); if (!choix) return;
    const cmd = "Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows' -Name LegacyDefaultPrinterMode -Value 1 -Type DWord -ErrorAction SilentlyContinue; (New-Object -ComObject WScript.Network).SetDefaultPrinter($args[0])";
    spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd, choix.name], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch (e) { /* tant pis : l'impression proposera l'imprimante actuelle */ }
}

function creerFenetre() {
  fen = new BrowserWindow({
    width: 1180, height: 760, minWidth: 640, minHeight: 480, resizable: false, maximizable: false,
    frame: false, show: false, backgroundColor: '#0F0B2E',
    closable: false, fullscreenable: true, autoHideMenuBar: true,
    title: 'Flocon',
    icon: path.join(__dirname, 'ui', 'img', 'icone.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, webviewTag: true, spellcheck: false }
  });
  fen.setMenu(null);
  // Quand un logiciel lancé apparaît, il prend le premier plan : Flocon perd le focus et retire son message d'attente.
  fen.on('blur', () => { if (fen && !fen.isDestroyed()) fen.webContents.send('fenetre-quittee'); });
  screen.on('display-metrics-changed', caler);
  fen.on('leave-full-screen', () => { if (pleinEcran) return; if (barreCachee) fen.setFullScreen(true); else caler(); });
  screen.on('display-added', caler);
  screen.on('display-removed', caler);
  fen.loadFile(path.join(__dirname, 'ui', 'index.html'));
  // Le mode demandé par l'interface avant l'affichage (reprise d'une séance) est respecté.
  fen.once('ready-to-show', () => { appliquerMode(pleinEcran); fen.show(); setTimeout(() => appliquerMode(pleinEcran), 300); setTimeout(reglerImprimante, 4000); });
  fen.on('close', (e) => {
    if (quitter) return;
    // Niveau 4 : elle peut fermer Flocon. On note la séance pour ne pas le rouvrir automatiquement.
    if ((config().niveau || 1) >= 4 && !pleinEcran) { ecrireJson(FICHIER_FERME, { seance: seanceCourante, le: new Date().toISOString() }); quitter = true; return; }
    e.preventDefault();
  });
  // Alt+F4, Ctrl+W, Ctrl+R, F5, F11, F12 et outils de développement neutralisés.
  fen.webContents.on('before-input-event', (e, input) => {
    const k = (input.key || '').toLowerCase();
    if ((input.alt && k === 'f4') || (input.control && ['w', 'r', 'q'].includes(k)) || ['f5', 'f11', 'f12'].includes(k) || (input.control && input.shift && k === 'i')) e.preventDefault();
  });
  fen.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fen.webContents.on('will-navigate', (e) => e.preventDefault());
}

// Sous Windows, le mode kiosque ne suffit pas à agrandir une fenêtre sans cadre et non redimensionnable :
// le drapeau passe à vrai mais la fenêtre garde sa taille. On pose donc aussi les dimensions nous-mêmes.
function ecran() { return screen.getDisplayMatching(fen.getBounds()) || screen.getPrimaryDisplay(); }
// Barre des tâches de Windows : cachée aux niveaux 1 à 3, visible au niveau 4.
// Choix : aucun réglage de Windows n'est touché (pas de « masquer automatiquement », rien à remettre à la
// désinstallation ni en cas de panne). Au bureau, la fenêtre de Flocon passe en plein écran « simple » (setFullScreen),
// SANS le mode kiosque ni « toujours au premier plan » : Windows range alors sa barre derrière Flocon tant que Flocon
// est devant. Dès qu'un logiciel lancé par Flocon (Scratch, Krita…) passe devant, la barre de Windows revient :
// elle peut retourner à Flocon par son icône, et « J'ai fini » reste dans la barre de Flocon. Au niveau 4,
// la fenêtre reprend la zone de travail et la barre reste visible, comme avant.
let barreCachee = false;
function cacherBarre() { return (config().niveau || 1) <= 3; }
function caler() {
  if (!fen) return;
  fen.setBounds(pleinEcran || barreCachee ? ecran().bounds : ecran().workArea);
}
function appliquerMode(plein) {
  if (!fen) return;
  pleinEcran = plein;
  if (plein) {
    fen.setResizable(true);
    fen.setKiosk(true);
    fen.setBounds(ecran().bounds);
    fen.setResizable(false);
    fen.setAlwaysOnTop(true, 'screen-saver');
  } else {
    fen.setAlwaysOnTop(false);
    fen.setKiosk(false);
    // Niveaux 1 à 3 : le bureau couvre tout l'écran, barre de Windows comprise (voir caler). Niveau 4 : tout l'écran
    // sauf la barre des tâches, qui reste visible pour retrouver ses logiciels.
    barreCachee = cacherBarre();
    fen.setResizable(true);
    fen.setFullScreen(barreCachee);
    fen.setResizable(false);
    // Windows rend à la sortie du kiosque l'ancienne taille, parfois un peu après : on recale tout de suite puis une seconde fois.
    caler();
    setTimeout(caler, 250);
  }
}
// Le niveau a changé pendant qu'elle est au bureau (le parent passe au niveau 4, ou revient au niveau 3) :
// la barre de Windows suit. Appelé à chaque lecture de l'état par l'interface (toutes les 15 secondes).
function suivreBarre() {
  if (!fen || fen.isDestroyed() || pleinEcran) return;
  if (cacherBarre() !== barreCachee) appliquerMode(false);
}

// ---------- Navigation filtrée : tout webview ne va que sur les sites autorisés ----------
function domaines() { return CAT.domainesAutorises(config().sites); }

app.on('web-contents-created', (_e, wc) => {
  if (wc.getType() !== 'webview') return;
  const garde = (e, url) => { if (!CAT.urlAutorisee(url, domaines())) { e.preventDefault(); if (fen) fen.webContents.send('site-refuse', url); } };
  wc.on('will-navigate', garde);
  wc.on('will-redirect', garde);
  wc.on('will-frame-navigate', (e) => { if (e.isMainFrame && !CAT.urlAutorisee(e.url, domaines())) { e.preventDefault(); if (fen) fen.webContents.send('site-refuse', e.url); } });
  wc.setWindowOpenHandler(({ url }) => {
    if (CAT.urlAutorisee(url, domaines())) wc.loadURL(url); else if (fen) fen.webContents.send('site-refuse', url);
    return { action: 'deny' };
  });
  // Une seule fois par session de navigation (tous les sites partagent la même).
  if (!sessionsSurveillees.has(wc.session)) { sessionsSurveillees.add(wc.session); wc.session.on('will-download', rangerTelechargement); }
});

// Téléchargements : seules ses créations passent (image, son, MIDI, projet Scratch, PDF, texte), rangées dans
// « Mes créations », d'où elles arrivent dans sa galerie. Tout le reste (programmes, archives…) est refusé.
const sessionsSurveillees = new Set();
const CREATIONS_PERMISES = /\.(png|jpe?g|gif|webp|svg|mp3|wav|ogg|m4a|mid|midi|sb3|pdf|txt)$/i;
function rangerTelechargement(e, item) {
  const nom = path.basename(item.getFilename() || 'creation').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  if (!CREATIONS_PERMISES.test(nom)) { e.preventDefault(); if (fen) fen.webContents.send('telechargement', { ok: false, nom }); return; }
  const dossier = dossiers().creations;
  try { fs.mkdirSync(dossier, { recursive: true }); } catch (x) { /* rien */ }
  const ext = path.extname(nom); const base = path.basename(nom, ext);
  let cible = path.join(dossier, nom);
  for (let i = 2; fs.existsSync(cible); i++) cible = path.join(dossier, `${base} (${i})${ext}`);
  item.setSavePath(cible);
  item.once('done', (_x, etat) => { if (fen) fen.webContents.send('telechargement', { ok: etat === 'completed', nom: path.basename(cible) }); });
}

// Permissions des sites : tout est refusé, sauf la caméra pour les sites qui en ont besoin (Teachable Machine).
function permisCamera(url) {
  let h = ''; try { h = new URL(url).hostname; } catch (e) { return false; }
  return Object.values(CAT.SITES).some((s) => s.camera && s.domaines.some((d) => h === d || h.endsWith('.' + d)));
}
app.whenReady().then(() => {
  veillerApplisStore();
  // Le menu Démarrer est lu tôt, en arrière-plan : le premier clic sur un logiciel n'attend plus PowerShell.
  setTimeout(() => { lireMenuDemarrer(); }, 4000);
  const ses = require('electron').session.fromPartition('persist:sites');
  // Certains sites (Wikimini…) renvoient une page blanche à un navigateur qui se dit « Electron » : on se présente
  // comme un Chrome ordinaire.
  ses.setUserAgent(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36`);
  ses.setPermissionRequestHandler((wc, perm, cb, details) => {
    const url = (details && (details.requestingUrl || details.securityOrigin)) || wc.getURL();
    const media = perm === 'media' && (!details || !details.mediaTypes || details.mediaTypes.every((t) => t === 'video'));
    cb(media && permisCamera(url));
  });
  ses.setPermissionCheckHandler((wc, perm, origin) => perm === 'media' && permisCamera(origin));
  // La fenêtre de Flocon elle-même : caméra et micro pour le studio d'animation, rien d'autre.
  const def = require('electron').session.defaultSession;
  const pageFlocon = (u) => String(u || '').startsWith('file:');
  def.setPermissionRequestHandler((wc, perm, cb, details) => cb(perm === 'media' && pageFlocon((details && details.requestingUrl) || wc.getURL())));
  def.setPermissionCheckHandler((wc, perm, origin) => perm === 'media' && pageFlocon(origin || (wc && wc.getURL())));
});

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.sandbox = true;
    params.partition = 'persist:sites';
    if (!CAT.urlAutorisee(params.src, domaines())) e.preventDefault();
  });
});

// ---------- Applications du Microsoft Store ----------
// Windows Famille ne sait pas interdire le Store à un seul compte, et les applications qui en viennent (WhatsApp…)
// échappent à la liste blanche. Flocon tourne dans sa session : toutes les 3 secondes, il ferme les applications
// du Store qui ont une fenêtre et ne sont pas prévues (le Store lui-même compris). Rien à faire au niveau 4.
// Seules les applications installées depuis le Store (C:\Program Files\WindowsApps) sont visées, et seulement
// dans sa session. Celles de Microsoft restent (Terminal, Bloc-notes, Photos…), sauf le Store lui-même ;
// celles des autres éditeurs (WhatsApp, TikTok, Roblox…) sont fermées, sauf celles prévues.
const APPLIS_STORE_PERMISES = /^(Microsoft\.(?!WindowsStore_)|MicrosoftWindows\.|Microsoft\.MinecraftUWP|.*Incredibox)/i;
let veilleur = null;
function veillerApplisStore() {
  // Pas sous le robot de test : PowerShell hériterait de la sortie du robot, qui attendrait sans fin qu'elle se ferme.
  if (process.platform !== 'win32' || veilleur || C.DEV || process.env.FLOCON_CAMERA_FACTICE === '1') return;
  // La boucle s'arrête d'elle-même quand Flocon n'est plus là (fermé, ou arrêté brutalement).
  const cmd = "$s = (Get-Process -Id $PID).SessionId; while (Get-Process -Id " + process.pid + " -ErrorAction SilentlyContinue) { Get-Process | Where-Object { $_.SessionId -eq $s -and $_.MainWindowHandle -ne 0 -and $_.Path -like '*:\\Program Files\\WindowsApps\\*' } | ForEach-Object { '' + $_.Id + '|' + ($_.Path -split '\\\\')[3] + '|' + $_.MainWindowTitle }; '--'; Start-Sleep -Seconds 3 }";
  veilleur = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  let reste = ''; const dejaDit = new Set();
  veilleur.stdout.on('data', (b) => {
    reste += b.toString(); const lignes = reste.split(/\r?\n/); reste = lignes.pop();
    if ((config().niveau || 1) >= 4) return;
    for (const l of lignes) {
      const [pid, paquet, titre] = l.split('|'); if (!pid || !paquet || l === '--' || APPLIS_STORE_PERMISES.test(paquet)) continue;
      const nom = paquet.split('_')[0];
      try { process.kill(Number(pid)); } catch (e) { continue; }
      const lisible = /WindowsStore/i.test(nom) ? 'Le Microsoft Store' : (titre || nom);
      if (!dejaDit.has(nom)) { dejaDit.add(nom); setTimeout(() => dejaDit.delete(nom), 60000); if (fen) fen.webContents.send('appli-fermee', { nom: lisible }); }
    }
  });
  veilleur.on('exit', () => { veilleur = null; if (!quitter) setTimeout(veillerApplisStore, 10000); });
}
app.on('will-quit', () => { if (veilleur) { veilleur.removeAllListeners('exit'); try { veilleur.kill(); } catch (e) { /* rien */ } } });

// ---------- Lancement des logiciels ----------
function developper(p) { return p.replace(/%([^%]+)%/g, (_, v) => process.env[v] || process.env[v.toUpperCase()] || ''); }
const cacheMenu = {};

// Les AppID du menu Démarrer des logiciels de bureau commencent par un dossier connu de Windows.
const DOSSIERS_CONNUS = {
  '{6D809377-6AF0-444B-8957-A3773F02200E}': '%ProgramFiles%',
  '{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}': '%ProgramFiles(x86)%',
  '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}': '%SystemRoot%\\System32',
  '{F38BF404-1D43-42F2-9305-67DE0B28FC23}': '%SystemRoot%'
};
function cheminDepuisMenu(id) {
  let c = null;
  const m = /^(\{[0-9A-F-]+\})\\(.+\.exe)$/i.exec(id);
  if (m && DOSSIERS_CONNUS[m[1].toUpperCase()]) c = developper(DOSSIERS_CONNUS[m[1].toUpperCase()] + '\\' + m[2]);
  else if (/^[A-Z]:\\.+\.exe$/i.test(id)) c = id;
  return c && fs.existsSync(c) ? c : null;
}
// Le menu Démarrer est lu une seule fois (un seul PowerShell, au démarrage de Flocon, en arrière-plan) puis gardé :
// avant, chaque clic relançait PowerShell pour chaque nom cherché (jusqu'à 3 pour Minecraft, 4 pour le Magnétophone),
// une à trois secondes chacun sur un PC modeste, même pour un logiciel absent du menu.
let menuDemarrer = null; // { liste, le } ou une promesse en cours
function lireMenuDemarrer() {
  if (process.platform !== 'win32') return Promise.resolve(null);
  if (menuDemarrer && menuDemarrer.then) return menuDemarrer;
  const t0 = Date.now();
  menuDemarrer = new Promise((ok) => {
    const cmd = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress';
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 20000, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
      const liste = LO.lireMenu(out);
      noterLancement(`menu Démarrer lu en ${Date.now() - t0} ms (${liste ? liste.length + ' entrées' : 'illisible'})`);
      menuDemarrer = liste ? { liste, le: Date.now() } : null;
      ok(menuDemarrer);
    });
  });
  return menuDemarrer;
}
async function idDemarrer(nom, exact) {
  if (cacheMenu[nom]) return cacheMenu[nom];
  if (process.platform !== 'win32') return null;
  let m = await (menuDemarrer && !menuDemarrer.then ? menuDemarrer : lireMenuDemarrer());
  let id = m && LO.choisirEntreeMenu(m.liste, nom, exact);
  // Pas trouvé dans une liste de plus de dix minutes : le parent vient peut-être d'installer le logiciel.
  if (m && !id && Date.now() - m.le > 600000) { menuDemarrer = null; m = await lireMenuDemarrer(); id = m && LO.choisirEntreeMenu(m.liste, nom, exact); }
  if (!m) id = await idDemarrerUnParUn(nom, exact); // liste illisible : l'ancienne recherche, nom par nom
  if (id) cacheMenu[nom] = id;
  return id || null;
}
function idDemarrerUnParUn(nom, exact) {
  return new Promise((ok) => {
    // Le nom exact d'abord, sinon le plus court qui le contient : « GCompris » et non « GCompris Teachers ».
    const n = nom.replace(/'/g, "''");
    const cmd = "$l = @(Get-StartApps | Where-Object { $_.Name -like '*" + n + "*' }); $e = $l | Where-Object { $_.Name -eq '" + n + "' } | Select-Object -First 1; " + (exact ? '' : "if (-not $e) { $e = $l | Sort-Object { $_.Name.Length } | Select-Object -First 1 }; ") + "if ($e) { $e.AppID }";
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, timeout: 15000 }, (err, out) => ok(String(out || '').trim() || null));
  });
}

// Journal des lancements (%APPDATA%\Flocon\lancements.log) : pour comprendre, sur le vrai PC, pourquoi un logiciel ne s'ouvre pas.
const JOURNAL_LANCEMENTS = path.join(DOSSIER_PROFIL, 'lancements.log');
function noterLancement(texte) {
  try {
    if (fs.existsSync(JOURNAL_LANCEMENTS) && fs.statSync(JOURNAL_LANCEMENTS).size > 200000) fs.renameSync(JOURNAL_LANCEMENTS, JOURNAL_LANCEMENTS + '.ancien');
    fs.appendFileSync(JOURNAL_LANCEMENTS, new Date().toISOString() + ' ' + texte + '\r\n');
  } catch (e) { /* rien */ }
}
// ---------- Fenêtres des logiciels lancés par Flocon ----------
// Chaque lancement est retenu (empreinte : processus, dossier d'installation, paquet du Store, noms de processus)
// pour reconnaître sa fenêtre : le message d'attente part quand elle apparaît, le temps est noté dans le journal,
// et la barre de Flocon peut lister ces fenêtres et en remettre une devant (fenetresLogiciels, premierPlanLogiciel).
const lances = [];
const attentes = new Map(); // ref → surveillance en cours
const RACINES_LOGICIELS = () => [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs'), 'C:\\Games'];
// Banc d'essai hors Windows (jamais en usage normal) : FLOCON_LOGICIEL_FACTICE=<ms> fait « apparaître » la fenêtre
// au bout de ce délai, FLOCON_LOGICIEL_FACTICE=lent annonce un logiciel trop long. Rien n'est lancé.
const FACTICE = process.env.FLOCON_LOGICIEL_FACTICE || '';
const DELAI_LENT = 45000;
function lancerPowershell(cmd) { return spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); }
function envoyer(canal, x) { if (fen && !fen.isDestroyed()) fen.webContents.send(canal, x); }
let pidFactice = 90000;
function suivreLancement(x, t0) {
  if (FACTICE && !x.pid) x = Object.assign({}, x, { pid: ++pidFactice });
  const l = LO.empreinte(x, RACINES_LOGICIELS());
  lances.push(l); if (lances.length > 40) lances.shift();
  noterLancement(`${l.nom} : lancé ${Date.now() - t0} ms après le clic`);
  const prec = attentes.get(l.ref); if (prec) prec.arreter();
  if (FACTICE) {
    const minuterie = setTimeout(() => {
      attentes.delete(l.ref);
      if (FACTICE === 'lent') { noterLancement(`${l.nom} : pas de fenêtre (simulé)`); envoyer('logiciel-lent', { ref: l.ref, nom: l.nom, ms: 0 }); }
      else { noterLancement(`${l.nom} : fenêtre apparue (simulé)`); envoyer('logiciel-ouvert', { ref: l.ref, nom: l.nom, titre: l.nom, ms: Number(FACTICE) || 0 }); }
    }, Number(FACTICE) || 1500);
    attentes.set(l.ref, { arreter: () => clearTimeout(minuterie) });
    return l;
  }
  if (process.platform !== 'win32' || l.ref === 'explorateur') return l;
  const a = LO.attendreFenetre(l, {
    lancerPs: lancerPowershell, pidFlocon: process.pid, dureeS: 120, pauseMs: 800, delaiLentMs: DELAI_LENT,
    surOuvert: (f, ms) => {
      noterLancement(`${l.nom} : fenêtre apparue ${(ms / 1000).toFixed(1)} s après le lancement (${Date.now() - t0} ms après le clic) — ${f.processus} « ${f.titre} »`);
      envoyer('logiciel-ouvert', { ref: l.ref, nom: l.nom, titre: f.titre, ms: Date.now() - t0 });
    },
    surLent: (ms) => { noterLancement(`${l.nom} : toujours pas de fenêtre après ${Math.round(ms / 1000)} s`); envoyer('logiciel-lent', { ref: l.ref, nom: l.nom, ms }); },
    surFin: (r) => { if (attentes.get(l.ref) === a) attentes.delete(l.ref); if (!r.trouve) noterLancement(`${l.nom} : surveillance arrêtée sans fenêtre vue (${Math.round(r.ms / 1000)} s)`); }
  });
  attentes.set(l.ref, a);
  return l;
}
app.on('will-quit', () => { for (const a of attentes.values()) a.arreter(); });

// Un logiciel qui se ferme en erreur dans les 20 secondes : l'enfant est prévenue au lieu d'attendre devant rien.
// (calc.exe rend la main aussitôt à la Calculatrice de Windows avec le code 0 : ce n'est pas une erreur.)
function surveiller(proc, nom, chemin, ref) {
  const debut = Date.now();
  proc.once('error', (e) => { noterLancement(`ÉCHEC ${nom} (${chemin}) : ${e.message}`); const a = attentes.get(ref); if (a) a.arreter(); envoyer('logiciel-echec', { nom }); });
  proc.once('exit', (code) => {
    const s = Math.round((Date.now() - debut) / 1000);
    noterLancement(`${nom} fermé après ${s} s (code ${code})`);
    if (code && s < 20) { const a = attentes.get(ref); if (a) a.arreter(); envoyer('logiciel-echec', { nom, code }); }
  });
  proc.unref();
}
// Lance un exécutable trouvé sur le disque, le surveille et attend sa fenêtre.
function demarrer(l, ref, exe, args, t0, comment) {
  noterLancement(`${l.nom} : ${comment || ''}${exe}`);
  const p = spawn(exe, args || [], { detached: true, stdio: 'ignore', cwd: path.dirname(exe) });
  surveiller(p, l.nom, exe, ref);
  suivreLancement({ ref, nom: l.nom, pid: p.pid, exe }, t0);
  return { ok: true };
}
async function lancerLogiciel(ref) {
  const t0 = Date.now();
  const l = CAT.LOGICIELS[ref] || (config().logiciels || {})[ref];
  if (!l) return { ok: false, raison: 'inconnu' };
  if (FACTICE && process.platform !== 'win32') { noterLancement(`${l.nom} : lancement simulé`); suivreLancement({ ref, nom: l.nom }, t0); return { ok: true }; }
  if (l.uri) { noterLancement(`${l.nom} : ${l.uri}`); await shell.openExternal(l.uri); suivreLancement({ ref, nom: l.nom }, t0); return { ok: true }; }
  // Certains logiciels se cherchent d'abord dans le menu Démarrer (Minecraft Bedrock avant le lanceur).
  for (const m of (l.menusAvant || [])) {
    const r = await lancerParMenu(l, m, ref, t0); if (r) return r;
  }
  for (const c of (l.chemins || []).map(developper)) {
    if (fs.existsSync(c)) return demarrer(l, ref, c, [], t0);
  }
  for (const m of (l.menus || (l.menu ? [l.menu] : []))) {
    const r = await lancerParMenu(l, m, ref, t0); if (r) return r;
  }
  noterLancement(`${l.nom} : introuvable (chemins : ${(l.chemins || []).map(developper).join(' ; ') || 'aucun'})`);
  return { ok: false, raison: 'absent', nom: l.nom };
}
async function lancerParMenu(l, m, ref, t0) {
  {
    const id = await idDemarrer(m, l.menuExact);
    // Un logiciel de bureau ({dossier connu}\chemin\x.exe) : lancé directement, comme ceux trouvés par leur chemin.
    // (Passer par l'Explorateur le soumettrait à la liste blanche des niveaux 1 et 2.)
    const direct = id && cheminDepuisMenu(id);
    if (direct) return demarrer(l, ref, direct, [], t0, 'menu Démarrer, ');
    // explorer.exe rend la main tout de suite, souvent avec le code 1 : pas de surveillance du processus ici,
    // mais sa fenêtre est attendue (paquet du Store, noms de processus connus).
    if (id) { noterLancement(`${l.nom} : menu Démarrer ${id}`); spawn('explorer.exe', ['shell:AppsFolder\\' + id], { detached: true, stdio: 'ignore' }).unref(); suivreLancement({ ref, nom: l.nom, appId: id }, t0); return { ok: true }; }
  }
  return null;
}

// ---------- Jeux Steam installés (pour le panneau parent) ----------
function jeuxSteam() {
  const racines = [developper('%ProgramFiles(x86)%\\Steam'), developper('%ProgramFiles%\\Steam')];
  const biblio = new Set();
  for (const r of racines) {
    if (!fs.existsSync(r)) continue;
    biblio.add(path.join(r, 'steamapps'));
    const vdf = path.join(r, 'steamapps', 'libraryfolders.vdf');
    try { const t = fs.readFileSync(vdf, 'utf8'); for (const m of t.matchAll(/"path"\s+"([^"]+)"/g)) biblio.add(path.join(m[1].replace(/\\\\/g, '\\'), 'steamapps')); } catch (e) { /* rien */ }
  }
  const jeux = [];
  for (const b of biblio) {
    let fichiers = [];
    try { fichiers = fs.readdirSync(b).filter((f) => /^appmanifest_\d+\.acf$/.test(f)); } catch (e) { continue; }
    for (const f of fichiers) {
      try {
        const t = fs.readFileSync(path.join(b, f), 'utf8');
        const id = (t.match(/"appid"\s+"(\d+)"/) || [])[1];
        const nom = (t.match(/"name"\s+"([^"]+)"/) || [])[1];
        if (id && nom && !/Steamworks|Redistributable|Proton|Runtime/i.test(nom)) jeux.push({ id, nom });
      } catch (e) { /* rien */ }
    }
  }
  return jeux.sort((a, b) => a.nom.localeCompare(b.nom));
}

// ---------- Fichiers de l'enfant ----------
function sur(nomDossier, fichier) {
  const d = dossiers()[nomDossier];
  if (!d) throw new Error('dossier inconnu');
  const p = path.join(d, path.basename(fichier || ''));
  return { d, p };
}

const EXT_IMG = /\.(jpe?g|png|gif|webp|bmp)$/i, EXT_SON = /\.(mp3|m4a|ogg|wav|flac|aac)$/i, EXT_VID = /\.(mp4|webm|m4v|mov)$/i;

function listerRecursif(d, filtre, max = 400) {
  const res = [];
  const pile = [d];
  while (pile.length && res.length < max) {
    const cur = pile.pop();
    let ent = [];
    try { ent = fs.readdirSync(cur, { withFileTypes: true }); } catch (e) { continue; }
    for (const x of ent) {
      const p = path.join(cur, x.name);
      if (x.isDirectory()) pile.push(p);
      else if (filtre.test(x.name)) { let t = 0; try { t = fs.statSync(p).mtimeMs; } catch (e) { /* rien */ } res.push({ nom: x.name.replace(/\.[^.]+$/, ''), chemin: p, url: 'file:///' + p.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:'), date: t }); }
    }
  }
  return res.sort((a, b) => b.date - a.date);
}

function lecteursAmovibles() {
  if (process.platform !== 'win32') return [];
  const res = [];
  for (const l of 'DEFGHIJKLMNOPQRSTUVWXYZ') { const r = l + ':\\'; try { if (fs.existsSync(r)) res.push(r); } catch (e) { /* rien */ } }
  return res;
}

function importerPhotos() {
  const dest = path.join(dossiers().photos, new Date().toISOString().slice(0, 10));
  let copies = 0, trouve = false;
  for (const r of lecteursAmovibles()) {
    // DCIM pour la plupart des appareils ; certains appareils pour enfants (KidiZoom…) rangent ailleurs.
    const dcim = ['DCIM', 'PHOTO', 'PHOTOS', 'Photo', 'PICTURE', 'PICTURES'].map((n) => path.join(r, n)).find((d) => fs.existsSync(d));
    if (!dcim) continue;
    trouve = true;
    for (const f of listerRecursif(dcim, /\.(jpe?g|png|mp4|mov|avi)$/i, 3000)) {
      const cible = path.join(dest, path.basename(f.chemin));
      if (fs.existsSync(cible)) continue;
      fs.mkdirSync(dest, { recursive: true });
      try { fs.copyFileSync(f.chemin, cible); copies++; } catch (e) { /* rien */ }
    }
  }
  return { trouve, copies };
}

function dossierCasque() {
  for (const r of lecteursAmovibles()) {
    for (const n of ['MUSIC', 'Music', 'MUSIQUE', 'Musique']) { const p = path.join(r, n); if (fs.existsSync(p)) return p; }
  }
  return null;
}

// ---------- IPC ----------
function poser(canal, fn) { ipcMain.handle(canal, async (_e, ...a) => { try { return await fn(...a); } catch (err) { return { erreur: String(err && err.message || err) }; } }); }

// ---------- Lettre surprise (app/lib/surprise.js) ----------
// Le parent dépose C:\ProgramData\Flocon\surprise\<prénom ou tous>\surprise.json (+ video.mp4), en lecture seule
// pour l'enfant. Flocon le lit au démarrage ; l'interface décide (dates, déjà vue) de ce qu'elle montre.
const SURPRISE = require('./lib/surprise');
function surpriseLue() {
  const c = configComplete(); const e = enfantCourant(c) || {};
  return SURPRISE.charger(path.join(C.base, 'surprise'), e.prenom, e.compte || COMPTE, lireJson);
}
function surprisePublique() {
  try {
    const s = surpriseLue(); if (!s) return null;
    return Object.assign({}, s, { video: s.video ? versUrl(s.video) : null, son: s.son ? versUrl(s.son) : null, image: s.image ? versUrl(s.image) : null, actif: SURPRISE.active(s, new Date()), aujourdhui: SURPRISE.jourLocal() });
  } catch (e) { return null; }
}
// Imprimer la lettre : directement sur l'imprimante par défaut, sans la fenêtre de Windows (c'est le jeu : la lettre
// « sort » de la machine). On ne dit « réussi » que si Chromium a bien remis la page à l'imprimante.
// En test (FLOCON_CAMERA_FACTICE), rien ne part : le résultat est simulé (global.__floconImpression = 'echec' pour un échec)
// et la page préparée est gardée dans global.__floconDerniereImpression pour que le robot la vérifie.
poser('imprimerSurprise', async () => {
  const s = surpriseLue(); if (!s) return { ok: false, raison: 'pas de lettre' };
  const r = await imprimerLettre(s);
  // Option du parent : la lettre est déjà prête à côté de l'imprimante, la surprise ne dépend pas de la machine.
  if (!r.ok && s.liberation && s.libererSansImprimante) return { ok: true, sansImpression: true, raison: r.raison };
  return r;
});
async function imprimerLettre(s) {
  let image = null;
  if (!s.liberation && s.image) {
    try { const ext = path.extname(s.image).toLowerCase(); image = 'data:image/' + (ext === '.png' ? 'png' : ext === '.webp' ? 'webp' : 'jpeg') + ';base64,' + fs.readFileSync(s.image).toString('base64'); } catch (e) { image = null; }
  }
  const html = SURPRISE.lettreA4(s, 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'ui', 'fonts', 'playwrite-fr-trad.woff2')).toString('base64'), image);
  if (process.env.FLOCON_CAMERA_FACTICE === '1') {
    global.__floconDerniereImpression = html;
    await new Promise((r) => setTimeout(r, 400));
    return global.__floconImpression === 'echec' ? { ok: false, raison: 'imprimante simulée en panne' } : { ok: true, simule: true };
  }
  const tmp = path.join(os.tmpdir(), 'flocon-lettre-' + process.pid + '-' + Date.now() + '.html');
  fs.writeFileSync(tmp, html, 'utf8');
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true, partition: 'flocon-pdf' } });
  try {
    w.webContents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data):/.test(d.url) }));
    await w.loadFile(tmp);
    await new Promise((r) => setTimeout(r, 300)); // la police cursive : chargée avec la page, on laisse le temps de la poser
    // Pas d'imprimante par défaut, ou une imprimante sans papier (PDF, OneNote…) : échec, les personnages restent coincés.
    const toutes = await w.webContents.getPrintersAsync();
    const def = SURPRISE.choisirImprimante(toutes, s.imprimante);
    if (!def) return { ok: false, raison: toutes.length ? 'aucune vraie imprimante pour ce compte (' + toutes.map((p) => p.name).join(', ') + ')' : 'aucune imprimante pour ce compte' };
    return await new Promise((resolve) => {
      // Sans imprimante (ou imprimante éteinte et sans file d'attente), Chromium répond ok = false.
      w.webContents.print({ silent: true, deviceName: def.name, printBackground: true, pageSize: 'A4', margins: { marginType: 'default' } }, (ok, raison) => resolve(ok ? { ok: true } : { ok: false, raison: String(raison || '') }));
    });
  } catch (e) { return { ok: false, raison: e.message }; }
  finally { setTimeout(() => { try { w.destroy(); } catch (e) { /* rien */ } try { fs.unlinkSync(tmp); } catch (e) { /* rien */ } }, 3000); }
}

poser('init', () => {
  const ds = dossiers();
  Object.values(ds).forEach((d) => { try { fs.mkdirSync(d, { recursive: true }); } catch (e) { /* rien */ } });
  const compagnons = [];
  const racine = path.join(__dirname, 'ui', 'img', 'compagnons');
  for (const d of fs.readdirSync(racine)) {
    const p = path.join(racine, d);
    if (fs.statSync(p).isDirectory()) {
      const poses = fs.readdirSync(p).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => f.replace(/\.[^.]+$/, ''));
      const ext = (fs.readdirSync(p).find((f) => /\.(png|jpe?g|webp)$/i.test(f)) || '.jpg').replace(/^.*\./, '.');
      compagnons.push({ id: d, poses, ext });
    }
  }
  return {
    dev: C.DEV, plateforme: process.platform,
    test: process.env.FLOCON_CAMERA_FACTICE === '1',
    // Logiciels à installer à la main (GCompris) pas encore là : leur tuile est cachée plutôt que de dire « pas installé ».
    absents: process.platform === 'win32' ? Object.entries(CAT.LOGICIELS).filter(([, l]) => l.manuel && !(l.chemins || []).map(developper).some((c) => fs.existsSync(c))).map(([k]) => k) : [],
    catalogue: { PERMIS: CAT.PERMIS, PREMIERS_PAS: CAT.PREMIERS_PAS, IDEES: CAT.IDEES, PROJETS: CAT.PROJETS, RUBRIQUES: CAT.RUBRIQUES, SECTIONS_MENU: CAT.SECTIONS_MENU, SITES: CAT.SITES, NIVEAUX_LOGICIELS: Object.fromEntries(Object.entries(CAT.LOGICIELS).filter(([, l]) => l.niveau).map(([k, l]) => [k, l.niveau])), EXPOSE_ETAPES: CAT.EXPOSE_ETAPES, INTENTIONS: CAT.INTENTIONS, ICONES: CAT.ICONES, ...require('./lib/fiches'), DEFIS: require('./lib/defis').DEFIS, PLACARD: require('./lib/defis').PLACARD, CATEGORIES_DEFIS: require('./lib/defis').CATEGORIES, METHODE: require('./lib/defis').METHODE, METHODE_ARTISTE: require('./lib/defis').METHODE_ARTISTE, COUPS_DE_POUCE: require('./lib/defis').COUPS_DE_POUCE },
    config: configPublique(), etat: lireJson(fichiers().etat, null), profil: lireJson(FICHIER_PROFIL, null), compagnons,
    surprise: surprisePublique()
  };
});

poser('seance', (id) => { seanceCourante = id; return true; });
// Niveau 4 : elle peut fermer Flocon. La fenêtre est créée « non fermable » (Windows ignore alors close()),
// on ne la rend fermable qu'à ce moment-là, et seulement au niveau 4, hors plein écran.
poser('fermer', () => {
  if (!fen || (config().niveau || 1) < 4 || pleinEcran) return false;
  fen.setClosable(true); fen.close(); return true;
});
// Fabrique (ou refait) le .docx d'un document de l'enfant. Sans marque (document d'une version précédente)
// ou retouché dans Writer depuis : on ne l'écrase jamais, on rend celui qui existe.
function fabriquerDocx(docx, contenu) {
  const marques = lireJson(FICHIER_DOCUMENTS, {}) || {};
  let garde = fs.existsSync(docx) && !(marques[docx] && Math.abs(fs.statSync(docx).mtimeMs - marques[docx]) < 2000);
  if (!garde) {
    try {
      fs.writeFileSync(docx, contenu());
      marques[docx] = fs.statSync(docx).mtimeMs; ecrireJson(FICHIER_DOCUMENTS, marques);
    } catch (e) { garde = fs.existsSync(docx); if (!garde) throw e; } // ouvert dans Writer : on l'ouvre tel quel
  }
  return garde;
}
function ouvrirDansWriter(docx) {
  const writer = (CAT.LOGICIELS.writer.chemins || []).map(developper).find((c) => fs.existsSync(c));
  if (writer) spawn(writer, [docx], { detached: true, stdio: 'ignore' }).unref(); else shell.openPath(docx);
}
poser('documentExpose', (fichier) => {
  const { p } = sur('exposes', fichier);
  const x = lireJson(p, null); if (!x) return { ok: false };
  const docx = p.replace(/\.json$/, '.docx');
  const garde = fabriquerDocx(docx, () => require('./lib/docx').exposeDocx(x, CAT.EXPOSE_ETAPES));
  ouvrirDansWriter(docx);
  return { ok: true, chemin: docx, garde };
});
// Un texte du cahier : « imprimer » (par le logiciel qui ouvre les .docx) ou « ouvrir » dans Writer.
poser('documentTexte', (fichier, action) => {
  const { p } = sur('textes', fichier);
  const x = lireJson(p, null); if (!x) return { ok: false };
  const docx = p.replace(/\.json$/, '.docx');
  const garde = fabriquerDocx(docx, () => require('./lib/docx').texteDocx(x));
  if (action === 'imprimer') {
    if (process.platform === 'win32') spawn('powershell.exe', ['-NoProfile', '-Command', 'Start-Process -FilePath $args[0] -Verb Print', docx], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } else ouvrirDansWriter(docx);
  return { ok: true, chemin: docx, garde };
});
poser('imprimer', (chemin) => {
  const permis = Object.values(dossiers()).map((d) => path.resolve(d));
  const c = path.resolve(String(chemin || ''));
  if (!permis.some((d) => c.startsWith(d + path.sep)) || !fs.existsSync(c)) return { ok: false };
  if (process.platform !== 'win32') return { ok: true, simule: true };
  // Images et PDF : imprimés par Flocon lui-même (le lecteur par défaut, souvent Edge, est interdit aux premiers niveaux).
  if (/\.(png|jpe?g|gif|webp)$/i.test(c)) {
    const tmp = path.join(os.tmpdir(), 'flocon-image-' + Date.now() + '.html');
    const url = require('url').pathToFileURL(c).href;
    fs.writeFileSync(tmp, `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}html,body{margin:0;height:100%}img{display:block;max-width:100%;max-height:277mm;margin:auto;object-fit:contain}</style></head><body><img src="${url}"></body></html>`, 'utf8');
    // Fenêtre d'aperçu posée au-dessus de Flocon : cachée, sa fenêtre d'impression Windows s'ouvrait derrière Flocon.
    const apercu = !process.env.FLOCON_CAMERA_FACTICE && fen && !fen.isDestroyed();
    const w = new BrowserWindow(Object.assign({ show: false, webPreferences: { javascript: false, sandbox: true, partition: 'flocon-pdf' } },
      apercu ? { parent: fen, modal: true, width: 820, height: 940, title: 'Impression', autoHideMenuBar: true, minimizable: false, alwaysOnTop: true } : {}));
    w.loadFile(tmp).then(() => { if (apercu) { w.show(); w.focus(); } w.webContents.print({ silent: false, printBackground: true }, () => { w.destroy(); try { fs.unlinkSync(tmp); } catch (e) { /* rien */ } }); });
    return { ok: true, dialogue: true };
  }
  if (/\.pdf$/i.test(c)) {
    // Une fenêtre Flocon montre le PDF ; son bouton imprimante (en haut à droite) ouvre l'impression.
    const w = new BrowserWindow({ width: 900, height: 1000, parent: fen || undefined, autoHideMenuBar: true, title: path.basename(c), webPreferences: { plugins: true, javascript: true, sandbox: true, partition: 'flocon-pdf-vue' } });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('file:')) e.preventDefault(); });
    w.loadURL(require('url').pathToFileURL(c).href);
    return { ok: true, apercu: true };
  }
  spawn('powershell.exe', ['-NoProfile', '-Command', 'Start-Process -FilePath $args[0] -Verb Print', c], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  return { ok: true };
});
poser('etat', () => { suivreBarre(); return { etat: lireJson(fichiers().etat, null), config: configPublique() }; });
// Courrier par le téléphone : elle publie ses lettres dans sa boîte, et lit les réponses déposées par le tableau parent.
poser('courrierPartager', (copie) => { ecrireJson(fichiers().courrier, copie); return true; });
poser('courrierReponses', () => lireJson(fichiers().reponses, []) || []);
// « Montrer » par le téléphone : une petite vignette JPEG de chaque image montrée (seulement des fichiers de son
// dossier personnel), reprise de la copie précédente quand rien n'a changé.
poser('montrerPartager', (copie) => {
  const f = fichiers().montrer; const avant = lireJson(f, null) || {};
  const deja = new Map((avant.montrees || []).filter((x) => x && x.vignette).map((x) => [x.ref, x.vignette]));
  const chez = path.resolve(os.homedir()).toLowerCase();
  const l = (Array.isArray(copie && copie.montrees) ? copie.montrees : []).slice(0, 20).map((x) => {
    const y = Object.assign({}, x); delete y.vignette;
    if (deja.has(x.ref)) y.vignette = deja.get(x.ref);
    else if (x.img) {
      try {
        const p = path.resolve(decodeURIComponent(new URL(x.img).pathname).replace(/^\/([A-Za-z]:)/, '$1'));
        if (p.toLowerCase().startsWith(chez + path.sep) || p.toLowerCase() === chez) {
          const im = nativeImage.createFromPath(p);
          if (!im.isEmpty()) { const t = im.getSize().width > 480 ? im.resize({ width: 480 }) : im; y.vignette = 'data:image/jpeg;base64,' + t.toJPEG(72).toString('base64'); }
        }
      } catch (e) { /* pas de vignette */ }
    }
    delete y.img; // le chemin de son fichier ne part pas : seulement la vignette
    return y;
  });
  ecrireJson(f, Object.assign({}, copie, { montrees: l }));
  return true;
});
poser('montrerReponses', () => lireJson(fichiers().montrerReponses, []) || []);
poser('demande', (d) => { const f = fichiers().demande; const cur = lireJson(f, {}) || {}; ecrireJson(f, Object.assign(cur, d, { le: new Date().toISOString() })); return true; });
poser('parent', (req) => { ecrireJson(fichiers().parent, Object.assign({}, req, { le: new Date().toISOString() })); return true; });
poser('profil', (p) => { if (p) ecrireJson(FICHIER_PROFIL, p); return lireJson(FICHIER_PROFIL, null); });
poser('mode', (plein) => { appliquerMode(!!plein); return true; });
poser('reduire', () => { if (fen && !pleinEcran) fen.minimize(); return true; });
// La vraie icône d'un logiciel installé (menu Flocon, barre des tâches), lue dans son exécutable.
// Seulement les logiciels du catalogue et leurs chemins déjà connus : l'interface ne donne qu'un nom (« scratch »),
// jamais un chemin. Rien n'est lancé. Hors Windows ou exe absent : null (l'interface garde son icône dessinée).
const LOGICIELS_A_ICONE = ['scratch', 'tuxpaint', 'mypaint', 'krita', 'audacity', 'writer', 'gcompris', 'edge'];
function exeIncredibox() {
  const a = CAT.SITES.incredibox && CAT.SITES.incredibox.appli; if (!a || !a.local) return null;
  const exe = /^Incredibox.*\.exe$/i;
  try {
    for (const d of fs.readdirSync(a.local.racine, { withFileTypes: true }).filter((x) => x.isDirectory() && a.local.dossier.test(x.name))) {
      const dd = path.join(a.local.racine, d.name);
      const ici = fs.readdirSync(dd, { withFileTypes: true });
      const f = ici.find((x) => x.isFile() && exe.test(x.name)); if (f) return path.join(dd, f.name);
      for (const s2 of ici.filter((x) => x.isDirectory())) { const g = fs.readdirSync(path.join(dd, s2.name), { withFileTypes: true }).find((x) => x.isFile() && exe.test(x.name)); if (g) return path.join(dd, s2.name, g.name); }
    }
  } catch (e) { /* pas de copie locale */ }
  return null;
}
const cacheIcones = new Map();
poser('iconeLogiciel', async (ref) => {
  if (process.platform !== 'win32' || typeof ref !== 'string') return null;
  if (cacheIcones.has(ref)) return cacheIcones.get(ref);
  let exe = null;
  if (ref === 'incredibox') exe = exeIncredibox();
  else if (LOGICIELS_A_ICONE.includes(ref) && CAT.LOGICIELS[ref]) exe = (CAT.LOGICIELS[ref].chemins || []).map(developper).find((c) => /\.exe$/i.test(c) && fs.existsSync(c)) || null;
  let url = null;
  if (exe) { try { const im = await app.getFileIcon(exe, { size: 'large' }); if (im && !im.isEmpty()) url = im.toDataURL(); } catch (e) { /* icône illisible */ } }
  cacheIcones.set(ref, url);
  return url;
});
poser('lancer', async (t) => {
  if (t.type === 'logiciel') return lancerLogiciel(t.ref);
  if (t.type === 'jeu') { await shell.openExternal('steam://rungameid/' + encodeURIComponent(t.ref)); return { ok: true }; }
  return { ok: false };
});
// Les fenêtres des logiciels lancés par Flocon dans cette séance (pour la barre de Flocon) :
// [{ ref, nom, titre, pid, processus }], une par processus. Un seul relevé PowerShell, gardé 1,5 s.
let dernierReleve = { le: 0, fenetres: [] };
function releverFenetres() {
  if (FACTICE) {
    // Banc d'essai : une fenêtre par logiciel lancé (pid fictif), pour brancher la barre hors Windows.
    return Promise.resolve(lances.map((l) => ({ pid: l.pid, processus: l.ref, chemin: '', titre: l.nom + ' (simulé)' })));
  }
  if (process.platform !== 'win32' || !lances.length) return Promise.resolve([]);
  if (Date.now() - dernierReleve.le < 1500) return Promise.resolve(dernierReleve.fenetres);
  return new Promise((ok) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', LO.scriptFenetres()], { windowsHide: true, timeout: 10000, encoding: 'utf8' }, (err, out) => {
      const fenetres = LO.lireLignes(out);
      if (!err || fenetres.length) dernierReleve = { le: Date.now(), fenetres };
      ok(fenetres);
    });
  });
}
async function fenetresLogiciels() { return LO.fenetresDesLancements(await releverFenetres(), lances); }
poser('fenetresLogiciels', () => fenetresLogiciels());
// Remet devant la fenêtre d'un logiciel lancé par Flocon. Seulement un pid de la liste ci-dessus : l'interface
// ne peut pas faire passer devant n'importe quel programme. En plein écran, Flocon reste toujours devant :
// la barre ne doit proposer ce geste qu'en mode bureau.
poser('premierPlanLogiciel', async (pid) => {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return { ok: false, raison: 'invalide' };
  if (pleinEcran) return { ok: false, raison: 'plein-ecran' };
  dernierReleve.le = 0; // relevé frais : la fenêtre a pu se fermer depuis
  const f = (await fenetresLogiciels()).find((x) => x.pid === n);
  if (!f) return { ok: false, raison: 'absente' };
  if (FACTICE || process.platform !== 'win32') return { ok: true, simule: true };
  const sortie = await new Promise((ok) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', LO.scriptPremierPlan(n)], { windowsHide: true, timeout: 10000, encoding: 'utf8' }, (e, so) => ok(String(so || '').trim())));
  noterLancement(`${f.nom} : remis au premier plan depuis la barre (${sortie || 'sans réponse'})`);
  return { ok: /ok/.test(sortie), raison: /ok/.test(sortie) ? undefined : (sortie || 'echec') };
});
// Un site qui existe aussi en application (Incredibox) : si l'application est installée (Steam ou Microsoft Store,
// achetée par le parent), on l'ouvre ; sinon la tuile ouvre le site.
// Le programme qu'un lanceur .cmd ou .bat démarre, et les variables qu'il pose (lib/lanceur.js, testé).
const LANCEUR = require('./lib/lanceur');
function exeDuLanceur(fichier) {
  let texte = ''; try { texte = fs.readFileSync(fichier, 'utf8'); } catch (e) { return null; }
  return LANCEUR.lireLanceur(texte, path.dirname(fichier), (c) => fs.existsSync(c));
}
poser('appliSite', async (ref) => {
  const t0 = Date.now();
  const a = (CAT.SITES[ref] || {}).appli;
  noterLancement(`${ref} : demandé (${a ? 'application connue' : 'pas d’application'}, ${process.platform})`);
  if (!a || process.platform !== 'win32') return { ok: false };
  const nom = CAT.SITES[ref].nom || ref;
  // Une copie posée par le parent sur le disque (ex. C:\Games\Incredibox…\Launcher.cmd) : cherchée sur deux niveaux.
  if (a.local) {
    const trouver = (d, prof) => {
      let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return null; }
      for (const re of a.local.lanceurs) { const f = l.find((x) => x.isFile() && re.test(x.name)); if (f) return path.join(d, f.name); }
      if (prof > 0) for (const x of l.filter((y) => y.isDirectory())) { const r = trouver(path.join(d, x.name), prof - 1); if (r) return r; }
      return null;
    };
    let dossiersAppli = []; try { dossiersAppli = fs.readdirSync(a.local.racine, { withFileTypes: true }).filter((x) => x.isDirectory() && a.local.dossier.test(x.name)).map((x) => path.join(a.local.racine, x.name)).sort().reverse(); } catch (e) { noterLancement(`${ref} : ${a.local.racine} illisible (${e.code || e.message})`); }
    noterLancement(`${ref} : ${dossiersAppli.length ? 'dossiers trouvés : ' + dossiersAppli.join(' ; ') : 'aucun dossier dans ' + a.local.racine}`);
    for (const d of dossiersAppli) {
      const c = trouver(d, 1); if (!c) { noterLancement(`${ref} : pas de lanceur dans ${d}`); continue; }
      noterLancement(`${ref} : ${c}`);
      // Un lanceur .cmd ne peut pas passer par cmd.exe : sur la session de l'enfant, l'invite de commandes et les
      // fichiers .cmd sont bloqués (DisableCMD). On lit donc le .cmd pour y trouver le programme qu'il démarre.
      const exe = /\.(cmd|bat)$/i.test(c) ? exeDuLanceur(c) : { exe: c, args: [], env: {} };
      // Les variables du lanceur, et le numéro Steam pour une version « steam » : sans lui, elle cherche Steam et se ferme.
      const env = exe ? Object.assign({}, process.env, LANCEUR.envSteam(exe.exe, a.steam), exe.env) : process.env;
      delete env.ELECTRON_RUN_AS_NODE;
      if (exe) noterLancement(`${ref} : ${exe.exe} ${exe.args.join(' ')} (variables : ${Object.keys(Object.assign({}, LANCEUR.envSteam(exe.exe, a.steam), exe.env)).join(', ') || 'aucune'})`);
      const p = exe ? spawn(exe.exe, exe.args, { detached: true, stdio: 'ignore', cwd: path.dirname(exe.exe), env }) : spawn('cmd.exe', ['/c', c], { detached: true, stdio: 'ignore', cwd: path.dirname(c), windowsHide: true });
      // S'il se referme tout de suite, on le note (pour comprendre sans deviner).
      const t1 = Date.now(); p.on('exit', (code) => { if (Date.now() - t1 < 15000) noterLancement(`${ref} : refermé après ${Math.round((Date.now() - t1) / 1000)} s (code ${code})`); });
      p.on('error', (e) => noterLancement(`${ref} : ne démarre pas (${e.message})`));
      p.unref();
      suivreLancement({ ref, nom, pid: exe ? p.pid : null, exe: exe ? exe.exe : c }, t0);
      return { ok: true };
    }
  }
  if (a.steam && jeuxSteam().some((j) => j.id === a.steam)) { noterLancement(`${ref} : Steam ${a.steam}`); await shell.openExternal('steam://rungameid/' + a.steam); suivreLancement({ ref, nom }, t0); return { ok: true }; }
  if (a.store && /^[\w.-]+$/.test(a.store)) {
    // D'abord le menu Démarrer déjà lu (immédiat) ; sinon l'ancienne recherche par PowerShell (plusieurs secondes).
    const m = await lireMenuDemarrer();
    const entree = m && m.liste.find((x) => /!/.test(x.AppID) && (LO.paquetDepuisAppId(x.AppID) || '').toLowerCase().includes(a.store.toLowerCase()));
    if (entree) {
      noterLancement(`${ref} : menu Démarrer ${entree.AppID}`);
      spawn('explorer.exe', ['shell:AppsFolder\\' + entree.AppID], { detached: true, stdio: 'ignore' }).unref();
      suivreLancement({ ref, nom, appId: entree.AppID }, t0);
      return { ok: true };
    }
    const cmd = `$p = Get-AppxPackage -Name '*${a.store}*' | Select-Object -First 1; if ($p) { $id = (Get-AppxPackageManifest $p).Package.Applications.Application | Select-Object -First 1 -ExpandProperty Id; Start-Process ('shell:AppsFolder\\' + $p.PackageFamilyName + '!' + $id); 'ok' }`;
    const sortie = await new Promise((ok) => { execFile('powershell.exe', ['-NoProfile', '-Command', cmd], { windowsHide: true, timeout: 20000 }, (e, so) => ok(String(so || ''))); });
    if (/ok/.test(sortie)) { noterLancement(`${ref} : Microsoft Store (${a.store})`); suivreLancement({ ref, nom }, t0); return { ok: true }; }
  }
  noterLancement(`${ref} : aucune application trouvée, le site s’ouvre à la place`);
  return { ok: false };
});
poser('urlAutorisee', (u) => CAT.urlAutorisee(u, domaines()));
// Les adresses où le téléphone joint le tableau parent : celles de cet ordinateur sur le réseau de la maison.
poser('adresseParent', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal && !/^169\.254\./.test(i.address)).map((i) => i.address);
  return { adresses: ips.map((ip) => 'http://' + ip + ':4747'), nom: 'http://' + os.hostname().toLowerCase() + ':4747' };
});
// ---------- Studio d'animation : un dossier par film dans Documents, « Mes animations » ----------
const versUrl = (p) => 'file:///' + p.replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
function dossierAnim(id) {
  const s = String(id || '');
  if (!/^[a-z0-9-]{1,40}$/.test(s)) throw new Error('film inconnu');
  return path.join(dossiers().animations, s);
}
const NOM_ANIM = /^[a-z0-9-]{1,40}\.(jpg|webm)$/;
poser('animListe', () => {
  const d = dossiers().animations; let ids = [];
  try { ids = fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory() && /^[a-z0-9-]{1,40}$/.test(x.name)).map((x) => x.name); } catch (e) { return []; }
  return ids.map((id) => {
    const p = lireJson(path.join(d, id, 'film.json'), null); if (!p) return null;
    const premiere = (p.images || [])[0];
    return { id, titre: p.titre, modifie: p.modifie, n: (p.images || []).length, vignette: premiere ? versUrl(path.join(d, id, premiere)) : '' };
  }).filter(Boolean).sort((a, b) => String(b.modifie || '').localeCompare(String(a.modifie || '')));
});
poser('animLire', (id) => lireJson(path.join(dossierAnim(id), 'film.json'), null));
poser('animOctets', (id, nom) => { if (!NOM_ANIM.test(String(nom))) return null; try { return fs.readFileSync(path.join(dossierAnim(id), nom)); } catch (e) { return null; } });
// Une image de ses dossiers (photos, créations, décors) en octets, pour la travailler dans le studio.
const DECORS_FLOCON = path.join(__dirname, 'ui', 'img', 'decors');
poser('lireOctets', (chemin) => {
  const c = path.resolve(String(chemin || ''));
  const permis = Object.values(dossiers()).concat([DECORS_FLOCON, PERSOS_FLOCON]).map((d) => path.resolve(d));
  if (!permis.some((d) => c.startsWith(d + path.sep)) || !EXT_IMG.test(c)) return null;
  try { return fs.readFileSync(c); } catch (e) { return null; }
});
poser('animDecors', () => {
  try { fs.mkdirSync(dossiers().decors, { recursive: true }); } catch (e) { /* rien */ }
  const tag = (l, origine) => l.map((f) => Object.assign(f, { origine }));
  return tag(listerRecursif(DECORS_FLOCON, EXT_IMG, 60).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), 'flocon').concat(tag(listerRecursif(dossiers().decors, EXT_IMG, 120), 'mes'), tag(listerRecursif(dossiers().creations, EXT_IMG, 120), 'creations'));
});
poser('animProjet', (id, projet) => { const d = dossierAnim(id); fs.mkdirSync(d, { recursive: true }); ecrireJson(path.join(d, 'film.json'), projet); return true; });
poser('animEcrire', (id, nom, donnees) => {
  if (!NOM_ANIM.test(String(nom))) throw new Error('nom refusé');
  const d = dossierAnim(id); fs.mkdirSync(d, { recursive: true });
  const p = path.join(d, nom); fs.writeFileSync(p, Buffer.from(donnees)); return versUrl(p);
});
poser('animEffacer', (id, nom) => { if (!NOM_ANIM.test(String(nom))) return false; try { fs.unlinkSync(path.join(dossierAnim(id), nom)); } catch (e) { /* déjà parti */ } return true; });
poser('animSupprimer', (id) => { fs.rmSync(dossierAnim(id), { recursive: true, force: true }); return true; });
poser('animExporter', (titre, donnees, ext) => {
  const e = ext === 'mp4' ? 'mp4' : 'webm'; // seulement ces deux formats de vidéo
  const dossier = dossiers().creations; fs.mkdirSync(dossier, { recursive: true });
  const base = (String(titre || 'Mon film').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 60)) || 'Mon film';
  let cible = path.join(dossier, base + '.' + e);
  for (let i = 2; fs.existsSync(cible); i++) cible = path.join(dossier, `${base} (${i}).${e}`);
  fs.writeFileSync(cible, Buffer.from(donnees)); return { ok: true, nom: path.basename(cible), url: versUrl(cible) };
});
// Mes mains : la photo d'une création faite loin de l'écran rejoint « Mes créations ».
poser('creationPhoto', (titre, donnees, ext) => {
  const e = ext === 'png' ? 'png' : 'jpg';
  const dossier = dossiers().creations; fs.mkdirSync(dossier, { recursive: true });
  const base = (String(titre || 'Ma création').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 60)) || 'Ma création';
  let cible = path.join(dossier, base + '.' + e);
  for (let i = 2; fs.existsSync(cible); i++) cible = path.join(dossier, `${base} (${i}).${e}`);
  fs.writeFileSync(cible, Buffer.from(donnees)); return { ok: true, nom: path.basename(cible), chemin: cible };
});
// Personnages de BD : les siens (Documents\Mes personnages, PNG détourés) et ceux de Flocon (img/personnages/index.json).
const PERSOS_FLOCON = path.join(__dirname, 'ui', 'img', 'personnages');
poser('persoListe', () => {
  try { fs.mkdirSync(dossiers().personnages, { recursive: true }); } catch (e) { /* rien */ }
  const miens = listerRecursif(dossiers().personnages, /\.png$/i, 300);
  let flocon = [];
  try {
    const l = lireJson(path.join(PERSOS_FLOCON, 'index.json'), []);
    flocon = (Array.isArray(l) ? l : []).map((x) => ({ id: String(x.id || ''), nom: String(x.nom || ''), poses: (x.poses || []).filter((q) => /^[\w .()-]+\.png$/i.test(String(q.fichier || '')) && fs.existsSync(path.join(PERSOS_FLOCON, q.fichier))).map((q) => ({ nom: String(q.nom || ''), chemin: path.join(PERSOS_FLOCON, q.fichier), url: versUrl(path.join(PERSOS_FLOCON, q.fichier)) })) })).filter((x) => x.poses.length);
  } catch (e) { flocon = []; }
  return { miens, flocon };
});
poser('persoEcrire', (nom, donnees) => {
  const d = dossiers().personnages; fs.mkdirSync(d, { recursive: true });
  const base = (String(nom || 'Mon personnage').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 50)) || 'Mon personnage';
  let cible = path.join(d, base + '.png');
  for (let i = 2; fs.existsSync(cible); i++) cible = path.join(d, `${base} (${i}).png`);
  fs.writeFileSync(cible, Buffer.from(donnees)); return { ok: true, nom: path.basename(cible, '.png'), chemin: cible, url: versUrl(cible) };
});
// Fichier pour l'imprimante 3D : seulement du STL, seulement dans « Mes créations 3D ».
poser('ecrireStl', (titre, donnees) => {
  const dossier = dossiers().cubes; fs.mkdirSync(dossier, { recursive: true });
  const base = (String(titre || 'Ma création').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 60)) || 'Ma création';
  const cible = path.join(dossier, base + '.stl'); fs.writeFileSync(cible, Buffer.from(donnees));
  return { ok: true, nom: path.basename(cible), chemin: cible };
});
// Un livret (histoire à choix, BD, coloriage à imprimer) : la page HTML préparée par Flocon devient un PDF
// dans « Mes créations », puis part à l'imprimante si on le demande. Fenêtre cachée, sans JavaScript ni réseau.
poser('fairePdf', async (titre, html, options) => {
  const o = options || {};
  const tmp = path.join(os.tmpdir(), 'flocon-pdf-' + process.pid + '-' + Date.now() + '.html');
  fs.writeFileSync(tmp, String(html || ''), 'utf8');
  // Pour imprimer, la fenêtre est un aperçu posé au-dessus de Flocon : cachée, sa fenêtre d'impression Windows
  // s'ouvrait derrière Flocon (plein écran, toujours devant), et rien ne semblait se passer.
  const apercu = !!o.imprimer && !process.env.FLOCON_CAMERA_FACTICE && fen && !fen.isDestroyed();
  const w = new BrowserWindow(Object.assign({ show: false, webPreferences: { javascript: false, sandbox: true, partition: 'flocon-pdf' } },
    apercu ? { parent: fen, modal: true, width: 820, height: 940, title: 'Impression', autoHideMenuBar: true, minimizable: false, alwaysOnTop: true } : {}));
  let garder = false;
  try {
    w.webContents.session.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|data):/.test(d.url) }));
    await w.loadFile(tmp);
    const pdf = await w.webContents.printToPDF({ pageSize: o.format === 'A5' ? 'A5' : 'A4', landscape: !!o.paysage, printBackground: true, margins: { marginType: 'none' } });
    const dossier = dossiers().creations; fs.mkdirSync(dossier, { recursive: true });
    const base = (String(titre || 'Mon livret').replace(/[<>:"/\\|?*\x00-\x1f]/g, '').trim().slice(0, 60)) || 'Mon livret';
    const cible = path.join(dossier, base + '.pdf'); fs.writeFileSync(cible, pdf);
    // Imprimer : la fenêtre d'impression de Windows s'ouvre ici même. (Avant, le PDF partait vers le lecteur PDF
    // par défaut, souvent Edge, interdit aux niveaux 1 et 2 : rien ne s'ouvrait.)
    if (o.imprimer && !process.env.FLOCON_CAMERA_FACTICE) {
      garder = true;
      const fin = () => { try { w.destroy(); } catch (e) { /* rien */ } try { fs.unlinkSync(tmp); } catch (e) { /* rien */ } };
      if (apercu) { w.show(); w.focus(); }
      setTimeout(() => w.webContents.print({ silent: false, printBackground: true, landscape: !!o.paysage, pageSize: o.format === 'A5' ? 'A5' : 'A4', margins: { marginType: 'none' } }, (ok, raison) => { if (!ok && raison && raison !== 'Print job canceled') console.error('impression : ' + raison); fin(); }), 50);
    }
    return { ok: true, nom: path.basename(cible), chemin: cible, imprime: !!o.imprimer };
  } finally { if (!garder) { w.destroy(); try { fs.unlinkSync(tmp); } catch (e) { /* rien */ } } }
});
poser('jeuxSteam', () => jeuxSteam());
poser('lireDoc', (dossier, fichier) => { const { p } = sur(dossier, fichier); return lireJson(p, null); });
poser('ecrireDoc', (dossier, fichier, contenu) => { const { p } = sur(dossier, fichier); ecrireJson(p, contenu); return true; });
// Permis niveau 2 : un dossier où l'on peut tout essayer (renommer, copier, créer des dossiers) sans risque.
// Il est remis à neuf à chaque fois qu'on l'ouvre depuis « Montre-moi ».
poser('entrainement', async () => {
  const d = path.join(app.getPath('documents'), 'Entraînement');
  try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* rien */ }
  fs.mkdirSync(path.join(d, 'Un dossier rangé'), { recursive: true });
  const decors = path.join(__dirname, 'ui', 'img', 'decors');
  [['La plage.jpg', 'plage.jpg'], ['Le château fort.jpg', 'dessin à renommer.jpg'], ['Sous la mer.jpg', path.join('Un dossier rangé', 'poisson.jpg')]].forEach(([a, b]) => { try { fs.copyFileSync(path.join(decors, a), path.join(d, b)); } catch (e) { /* rien */ } });
  fs.writeFileSync(path.join(d, 'mon texte.txt'), 'Ceci est un fichier pour s’entraîner. Tu peux le renommer, le copier ou le déplacer !\r\n', 'utf8');
  if (process.platform === 'win32') await shell.openPath(d);
  return { ok: true, chemin: d };
});
poser('effacerDoc', (dossier, fichier) => { if (!['histoires', 'bd', 'cubes'].includes(dossier) || !/\.json$/.test(String(fichier))) return false; const { p } = sur(dossier, fichier); try { fs.unlinkSync(p); } catch (e) { /* déjà parti */ } return true; });
poser('listerDocs', (dossier) => { const { d } = sur(dossier, ''); try { return fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => ({ fichier: f, ...(lireJson(path.join(d, f), {}) || {}) })); } catch (e) { return []; } });
poser('ouvrirDossier', (dossier) => { const { d } = sur(dossier, ''); fs.mkdirSync(d, { recursive: true }); return shell.openPath(d); });
poser('photos', () => listerRecursif(dossiers().photos, EXT_IMG, 300));
poser('musique', () => listerRecursif(dossiers().musique, EXT_SON, 400));
poser('livresAudio', () => listerRecursif(dossiers().livresAudio, EXT_SON, 400));
poser('creations', () => listerRecursif(dossiers().creations, /\.(jpe?g|png|gif|webp|bmp|mp4|webm|m4v|mov|mp3|m4a|ogg|wav)$/i, 300).map((f) => Object.assign(f, { type: EXT_IMG.test(f.chemin) ? 'image' : EXT_VID.test(f.chemin) ? 'video' : 'son' })));
poser('films', () => listerRecursif(dossiers().films, EXT_VID, 200));
poser('importerPhotos', () => importerPhotos());

// ---------- La corbeille de l'enfant ----------
// « Mettre à la corbeille » DÉPLACE le fichier (jamais de suppression) dans AppData\Roaming\Flocon\Corbeille\<id>\,
// et note d'où il vient dans corbeille.json ; « Remettre » le ramène à sa place d'origine (« (2) » si le nom est pris).
// L'enfant ne peut rien supprimer définitivement. Seuls ses dossiers à elle sont acceptés, chemins vérifiés ici.
const DOSSIER_CORBEILLE = path.join(DOSSIER_PROFIL, 'Corbeille');
const INDEX_CORBEILLE = path.join(DOSSIER_CORBEILLE, 'corbeille.json');
const ORIGINES_CORBEILLE = ['creations', 'bd', 'textes', 'histoires', 'cubes', 'animations'];
const EXT_CREATIONS = /\.(jpe?g|png|gif|webp|bmp|mp4|webm|m4v|mov|mp3|m4a|ogg|wav|pdf|mid|midi)$/i;
const dedans = (base, p) => { const b = path.resolve(base), c = path.resolve(p); return c !== b && c.startsWith(b + path.sep); };
// Le vrai chemin, raccourcis et jonctions de dossier suivis (fs.realpathSync) ; pour un chemin qui n'existe pas
// encore, celui de son plus proche dossier existant, suivi du reste.
function cheminReel(p) {
  let q = path.resolve(p); const reste = [];
  for (;;) {
    try { return path.join(fs.realpathSync(q), ...reste.reverse()); } catch (e) {
      const parent = path.dirname(q); if (parent === q) return path.resolve(p);
      reste.push(path.basename(q)); q = parent;
    }
  }
}
// Dans ses dossiers, en apparence ET en vrai : une jonction ne permet pas d'en sortir.
const dedansReel = (base, p) => dedans(base, p) && dedans(cheminReel(base), cheminReel(p));
function lireCorbeille() { const l = lireJson(INDEX_CORBEILLE, []); return Array.isArray(l) ? l : []; }
// Déplacer un fichier ou un dossier ; d'un disque à l'autre, copier puis retirer l'original.
function deplacer(de, vers) {
  fs.mkdirSync(path.dirname(vers), { recursive: true });
  try { fs.renameSync(de, vers); } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    fs.cpSync(de, vers, { recursive: true, errorOnExist: true }); fs.rmSync(de, { recursive: true, force: true });
  }
}
// L'élément à jeter : son chemin, vérifié, et le chemin relatif à son dossier d'origine.
function aJeter(origine, ref) {
  if (!ORIGINES_CORBEILLE.includes(origine)) throw new Error('dossier refusé');
  const base = dossiers()[origine];
  let p;
  if (origine === 'creations') p = path.resolve(String(ref || ''));
  else if (origine === 'animations') p = dossierAnim(ref);
  else { if (!/^[^\\/]{1,120}\.json$/.test(String(ref || ''))) throw new Error('fichier refusé'); p = path.join(base, path.basename(String(ref))); }
  if (!dedansReel(base, p)) throw new Error('hors de ses dossiers');
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink()) throw new Error('lien refusé');
  if (origine === 'animations' ? !st.isDirectory() : !st.isFile()) throw new Error('élément refusé');
  if (origine === 'creations' && !EXT_CREATIONS.test(p)) throw new Error('type refusé');
  return { base, p, rel: path.relative(base, p) };
}
poser('corbeilleMettre', (origine, ref, titre) => {
  const { p, rel } = aJeter(String(origine), ref);
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const d = path.join(DOSSIER_CORBEILLE, id);
  const elements = [path.basename(p)];
  deplacer(p, path.join(d, path.basename(p)));
  // Un texte du cahier part avec son document Word (même nom), s'il existe.
  const docx = p.replace(/\.json$/, '.docx');
  if (origine === 'textes' && fs.existsSync(docx)) { try { deplacer(docx, path.join(d, path.basename(docx))); elements.push(path.basename(docx)); } catch (e) { /* le texte suffit */ } }
  const l = lireCorbeille();
  l.unshift({ id, origine, rel, elements, titre: String(titre || path.basename(p)).slice(0, 120), le: new Date().toISOString() });
  ecrireJson(INDEX_CORBEILLE, l);
  return { ok: true, id };
});
poser('corbeilleListe', () => lireCorbeille().filter((x) => x && /^[a-z0-9]{6,30}$/.test(x.id) && fs.existsSync(path.join(DOSSIER_CORBEILLE, x.id))).map((x) => {
  const f = path.join(DOSSIER_CORBEILLE, x.id, (x.elements || [])[0] || '');
  const anim = x.origine === 'animations' ? lireJson(path.join(f, 'film.json'), null) : null;
  const vign = anim && (anim.images || [])[0] ? path.join(f, anim.images[0]) : (EXT_IMG.test(f) ? f : '');
  return { id: x.id, origine: x.origine, titre: x.titre, le: x.le, url: vign ? versUrl(vign) : '', video: EXT_VID.test(f) ? versUrl(f) : '' };
}));
poser('corbeilleRemettre', (id) => {
  if (!/^[a-z0-9]{6,30}$/.test(String(id || ''))) return { ok: false };
  const l = lireCorbeille(); const x = l.find((e) => e && e.id === id);
  if (!x || !ORIGINES_CORBEILLE.includes(x.origine)) return { ok: false };
  const base = dossiers()[x.origine]; const d = path.join(DOSSIER_CORBEILLE, id);
  const cible0 = path.join(base, String(x.rel || ''));
  if (!dedansReel(base, cible0)) return { ok: false };
  // Le nom est pris (elle a refait un dessin du même nom) : « Mon dessin (2).png ».
  const ext = x.origine === 'animations' ? '' : path.extname(cible0);
  let cible = cible0;
  for (let i = 2; fs.existsSync(cible); i++) cible = x.origine === 'animations' ? path.join(base, `${path.basename(cible0)}-${i}`) : cible0.slice(0, cible0.length - ext.length) + ` (${i})` + ext;
  const elements = Array.isArray(x.elements) ? x.elements : [];
  elements.forEach((nom, i) => {
    const de = path.join(d, path.basename(nom));
    if (!fs.existsSync(de)) return;
    const vers = i === 0 ? cible : cible.slice(0, cible.length - ext.length) + path.extname(nom);
    if (!fs.existsSync(vers)) deplacer(de, vers);
  });
  try { fs.rmdirSync(d); } catch (e) { /* pas vide : rien n'est jamais effacé */ }
  ecrireJson(INDEX_CORBEILLE, l.filter((e) => e !== x));
  return { ok: true, nom: path.basename(cible), origine: x.origine };
});
poser('casque', () => ({ dossier: dossierCasque() }));
poser('copierCasque', (chemins) => {
  const d = dossierCasque(); if (!d) return { ok: false };
  const permis = dossiers().musique; let n = 0;
  for (const c of chemins || []) { if (!path.resolve(c).startsWith(path.resolve(permis))) continue; try { fs.copyFileSync(c, path.join(d, path.basename(c))); n++; } catch (e) { /* rien */ } }
  return { ok: true, n };
});
poser('choisirFond', async () => {
  const r = await dialog.showOpenDialog(fen, { title: 'Choisis ta photo', defaultPath: dossiers().photos, properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  fs.mkdirSync(DOSSIER_PROFIL, { recursive: true });
  const dest = path.join(DOSSIER_PROFIL, 'fond' + path.extname(r.filePaths[0]).toLowerCase());
  fs.copyFileSync(r.filePaths[0], dest);
  return 'file:///' + dest.replace(/\\/g, '/') + '?t=' + Date.now();
});
poser('finir', () => {
  // Fin de séance : on ferme la session Windows. En test, on quitte simplement.
  if (C.DEV) { quitter = true; setTimeout(() => app.quit(), 300); return true; }
  setTimeout(() => spawn('shutdown.exe', ['/l'], { detached: true, stdio: 'ignore' }).unref(), 1500);
  return true;
});

// Réglages de LibreOffice pour son compte, posés une seule fois avant le premier lancement :
// affichage en onglets (comme Word), enregistrement en .docx/.pptx/.xlsx sans alerte, pas d'astuce au démarrage.
function reglagesLibreOffice() {
  if (process.platform !== 'win32') return;
  const f = path.join(app.getPath('appData'), 'LibreOffice', '4', 'user', 'registrymodifications.xcu');
  if (fs.existsSync(f)) return;
  const item = (chemin, prop, type, val) => `<item oor:path="${chemin}"><prop oor:name="${prop}" oor:op="fuse"><value>${val}</value></prop></item>`;
  const fab = (doc, filtre) => item(`/org.openoffice.Setup/Office/Factories/org.openoffice.Setup:Factory['${doc}']`, 'ooSetupFactoryDefaultFilter', 'string', filtre);
  const barre = (app2) => item(`/org.openoffice.Office.UI.ToolbarMode/Applications/org.openoffice.Office.UI.ToolbarMode:Application['${app2}']`, 'Active', 'string', 'notebookbar.ui');
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n'
    + [fab('com.sun.star.text.TextDocument', 'MS Word 2007 XML'), fab('com.sun.star.presentation.PresentationDocument', 'Impress MS PowerPoint 2007 XML'), fab('com.sun.star.sheet.SpreadsheetDocument', 'Calc MS Excel 2007 XML'),
      item('/org.openoffice.Office.Common/Save/Document', 'WarnAlienFormat', 'boolean', 'false'), item('/org.openoffice.Office.Common/Misc', 'ShowTipOfTheDay', 'boolean', 'false'),
      barre('Writer'), barre('Impress'), barre('Calc')].join('\n') + '\n</oor:items>\n';
  try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, xml, 'utf8'); } catch (e) { /* rien */ }
}

app.whenReady().then(() => {
  // Niveau 4 : si elle a fermé Flocon pendant cette séance, la relance automatique ne le rouvre pas.
  if ((config().niveau || 1) >= 4 && !process.argv.includes('--ouvrir')) {
    const f = lireJson(FICHIER_FERME, null); const e = lireJson(fichiers().etat, null);
    if (f && e && e.session && !e.session.fermee && e.session.id === f.seance) { app.quit(); return; }
  }
  try { fs.unlinkSync(FICHIER_FERME); } catch (e) { /* rien */ }
  reglagesLibreOffice();
  creerFenetre();
});
app.on('window-all-closed', () => { if (quitter) app.quit(); });
