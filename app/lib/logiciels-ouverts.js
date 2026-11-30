'use strict';
// Les logiciels extérieurs lancés par Flocon (Scratch, Krita, LibreOffice, Minecraft…) :
//  - savoir quand leur fenêtre apparaît (pour retirer le message d'attente et noter le temps dans le journal) ;
//  - lister leurs fenêtres ouvertes (pour les montrer dans la barre de Flocon) ;
//  - en remettre une au premier plan.
// Sans module natif : Windows est interrogé par PowerShell (Get-Process, MainWindowTitle).
// Tout ce qui décide (lecture, correspondance) est fait ici en JavaScript pur, testable hors de Windows
// (tests/logiciels-ouverts.test.js).

// Noms de processus qui trahissent un logiciel quand son chemin ne suffit pas : programmes de Windows (calc.exe
// rend la main à « CalculatorApp »), applications du Store, lanceurs qui ouvrent un autre programme.
const PROCESSUS = {
  calculatrice: ['CalculatorApp', 'Calculator', 'calc'],
  magneto: ['SoundRec', 'VoiceRecorder', 'SoundRecorder'],
  camera: ['WindowsCamera'],
  minecraft: ['Minecraft.Windows', 'MinecraftLauncher', 'Minecraft', 'javaw'],
  stopmotion: ['StopMotionStudio', 'Stop Motion Studio', 'StopMotion'],
  edge: ['msedge'],
  incredibox: ['Incredibox'],
  writer: ['soffice.bin', 'soffice', 'swriter'],
  impress: ['soffice.bin', 'soffice', 'simpress']
};
// Les applications du Store (Calculatrice, Minecraft Bedrock…) montrent souvent leur fenêtre par
// « ApplicationFrameHost », un programme de Windows partagé : seul le titre de la fenêtre dit qui elle est.
const HOTE_STORE = 'applicationframehost';
const TITRES = {
  calculatrice: ['Calculatrice', 'Calculator'],
  magneto: ['Magnétophone', 'Enregistreur', 'Sound Recorder'],
  camera: ['Caméra', 'Camera'],
  minecraft: ['Minecraft'],
  stopmotion: ['Stop Motion'],
  incredibox: ['Incredibox']
};
// Dossiers trop larges pour servir de « racine » (tout Windows y est) : là, seuls les noms de processus comptent.
const RACINES_INTERDITES = /^[a-z]:\\windows(\\|$)/i;

const minus = (s) => String(s || '').toLowerCase();
const sansExe = (s) => minus(s).replace(/\.exe$/, '');

// Get-StartApps donne { Name, AppID }. Même règle qu'avant (main.js, idDemarrer) : le nom exact d'abord,
// sinon le plus court qui le contient (« GCompris » et non « GCompris Teachers »), sauf si exact est demandé.
function choisirEntreeMenu(liste, nom, exact) {
  const n = minus(nom); if (!n) return null;
  const c = (liste || []).filter((m) => m && m.Name && m.AppID && minus(m.Name).includes(n));
  const e = c.find((m) => minus(m.Name) === n);
  if (e) return e.AppID;
  if (exact || !c.length) return null;
  return c.slice().sort((a, b) => a.Name.length - b.Name.length)[0].AppID;
}
// La sortie JSON de Get-StartApps : un objet seul quand il n'y a qu'une entrée, rien quand il n'y en a pas.
function lireMenu(texte) {
  let x; try { x = JSON.parse(String(texte || '').trim() || '[]'); } catch (e) { return null; }
  if (x && !Array.isArray(x) && Array.isArray(x.value)) x = x.value;
  if (!Array.isArray(x)) x = x ? [x] : [];
  return x.filter((m) => m && typeof m.Name === 'string' && typeof m.AppID === 'string').map((m) => ({ Name: m.Name, AppID: m.AppID }));
}

// « Microsoft.MinecraftUWP_8wekyb3d8bbwe!App » → « Microsoft.MinecraftUWP » (le dossier dans WindowsApps commence ainsi).
function paquetDepuisAppId(id) {
  const m = /^([\w.-]+?)_[a-z0-9]+!/i.exec(String(id || ''));
  return m ? m[1] : null;
}

// Le dossier d'installation d'un logiciel : le premier dossier sous Program Files (ou une autre racine connue).
// « C:\Program Files\LibreOffice\program\swriter.exe » → « C:\Program Files\LibreOffice » : ainsi soffice.bin,
// que swriter.exe lance avant de se fermer, est reconnu. Sous Windows lui-même : rien (trop large).
function racineInstallation(exe, racines) {
  const e = String(exe || ''); if (!e) return null;
  const bas = minus(e);
  const r = (racines || []).filter(Boolean).map((x) => String(x).replace(/\\+$/, '')).sort((a, b) => b.length - a.length).find((x) => bas.startsWith(minus(x) + '\\'));
  let res;
  if (r) { const suite = e.slice(r.length + 1).split('\\'); res = suite.length > 1 ? r + '\\' + suite[0] : null; }
  else res = e.replace(/\\[^\\]+$/, '');
  if (!res || RACINES_INTERDITES.test(res) || !/\\/.test(res)) return null;
  return res;
}

// Ce que Flocon retient d'un lancement pour reconnaître ensuite sa fenêtre.
function empreinte({ ref, nom, pid, exe, appId, depuis }, racines) {
  const noms = (PROCESSUS[ref] || []).slice();
  if (exe) { const base = sansExe(String(exe).split('\\').pop()); if (base && !noms.map(sansExe).includes(base)) noms.push(base); }
  return {
    ref: String(ref || ''), nom: String(nom || ref || ''),
    pid: Number(pid) || null,
    racine: exe ? racineInstallation(exe, racines) : null,
    paquet: paquetDepuisAppId(appId),
    noms: noms.map(sansExe),
    titres: (TITRES[ref] || []).map(minus),
    depuis: depuis || Date.now()
  };
}

// Une fenêtre (lue par PowerShell) appartient-elle à ce lancement ?
function correspond(f, l) {
  if (!f || !l) return false;
  if (l.pid && f.pid === l.pid) return true;
  const ch = minus(f.chemin);
  if (l.racine && ch.startsWith(minus(l.racine) + '\\')) return true;
  if (l.paquet && ch.includes('\\windowsapps\\' + minus(l.paquet) + '_')) return true;
  const p = sansExe(f.processus);
  if (p === HOTE_STORE) return !!(l.titres && l.titres.length && f.titre && l.titres.some((t) => minus(f.titre).includes(t)));
  return !!(l.noms && l.noms.includes(p));
}

// Une ligne par fenêtre : « pid|processus|chemin|titre » (le titre peut contenir des « | »). « -- » sépare deux relevés.
function lireLignes(texte) {
  const res = [];
  for (const brute of String(texte || '').split(/\r?\n/)) {
    const l = brute.replace(/^\uFEFF/, '');
    if (!l || l === '--') continue;
    const morceaux = l.split('|');
    if (morceaux.length < 4) continue;
    const pid = Number(morceaux[0]);
    if (!Number.isInteger(pid) || pid <= 0) continue;
    res.push({ pid, processus: morceaux[1], chemin: morceaux[2], titre: morceaux.slice(3).join('|').trim() });
  }
  return res;
}

// Les fenêtres des logiciels lancés par Flocon, une par processus. Le lancement le plus récent l'emporte
// quand deux se ressemblent (Writer et Impress partagent soffice.bin : le titre dit lequel est ouvert).
function fenetresDesLancements(fenetres, lancements) {
  const ls = (lancements || []).slice().sort((a, b) => b.depuis - a.depuis);
  const vus = new Set(); const res = [];
  for (const f of fenetres || []) {
    if (vus.has(f.pid)) continue;
    const l = ls.find((x) => correspond(f, x)); if (!l) continue;
    vus.add(f.pid);
    res.push({ ref: l.ref, nom: l.nom, titre: f.titre || l.nom, pid: f.pid, processus: f.processus });
  }
  return res;
}

// Le script PowerShell qui relève les fenêtres de la session de l'enfant.
//  - sans boucle : un seul relevé (liste pour la barre) ;
//  - avec boucle : un relevé toutes les pauseMs, au plus dureeS secondes, et seulement tant que Flocon (pidFlocon) vit.
//    Jamais de boucle sans fin : un PowerShell oublié ne doit pas rester derrière Flocon.
function scriptFenetres(o) {
  o = o || {};
  const releve = "Get-Process | Where-Object { $_.SessionId -eq $s -and $_.MainWindowHandle -ne 0 } | ForEach-Object { '' + $_.Id + '|' + $_.ProcessName + '|' + $_.Path + '|' + $_.MainWindowTitle }";
  const debut = '[Console]::OutputEncoding = [Text.Encoding]::UTF8; $s = (Get-Process -Id $PID).SessionId; ';
  if (!o.boucle) return debut + releve;
  const duree = Math.max(1, Math.min(300, Math.round(Number(o.dureeS) || 60)));
  const pause = Math.max(200, Math.min(5000, Math.round(Number(o.pauseMs) || 800)));
  const vivant = Number.isInteger(o.pidFlocon) && o.pidFlocon > 0 ? ' -and (Get-Process -Id ' + o.pidFlocon + ' -ErrorAction SilentlyContinue)' : '';
  return debut + '$fin = (Get-Date).AddSeconds(' + duree + '); while ((Get-Date) -lt $fin' + vivant + ') { ' + releve + "; '--'; Start-Sleep -Milliseconds " + pause + ' }';
}

// Remet la fenêtre principale d'un processus au premier plan (et la restaure si elle est réduite).
// Flocon a le premier plan au moment du clic, et PowerShell est lancé par lui : Windows l'autorise.
// Si Add-Type est refusé, AppActivate (qui ne restaure pas une fenêtre réduite) sert de secours.
function scriptPremierPlan(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) throw new Error('identifiant de processus invalide');
  return "$p = Get-Process -Id " + n + " -ErrorAction SilentlyContinue; if (-not $p -or $p.MainWindowHandle -eq 0) { 'absent'; exit }; $h = $p.MainWindowHandle; " +
    "try { Add-Type -Namespace Flocon -Name Fen -MemberDefinition '[DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(System.IntPtr h); [DllImport(\"user32.dll\")] public static extern bool ShowWindowAsync(System.IntPtr h, int n); [DllImport(\"user32.dll\")] public static extern bool IsIconic(System.IntPtr h);' -ErrorAction Stop; " +
    "if ([Flocon.Fen]::IsIconic($h)) { [void][Flocon.Fen]::ShowWindowAsync($h, 9) }; if ([Flocon.Fen]::SetForegroundWindow($h)) { 'ok' } else { 'refuse' } } " +
    "catch { if ((New-Object -ComObject WScript.Shell).AppActivate(" + n + ")) { 'ok' } else { 'refuse' } }";
}

// Attend la fenêtre d'un lancement. lancerPs(script) rend un processus (stdout lisible, kill()).
// surOuvert(fenetre, ms, lent) quand elle apparaît ; surLent(ms) si rien au bout de delaiLentMs (le relevé continue
// jusqu'à dureeS, au cas où elle arrive quand même) ; surFin({ trouve, lent, ms }) quand la surveillance s'arrête,
// quelle qu'en soit la raison (fenêtre trouvée, durée écoulée, PowerShell en échec, arrêt demandé).
function attendreFenetre(lancement, o) {
  const debut = o.maintenant ? o.maintenant() : Date.now();
  const temps = () => (o.maintenant ? o.maintenant() : Date.now()) - debut;
  let fini = false, lent = false, reste = '';
  const p = o.lancerPs(scriptFenetres({ boucle: true, dureeS: o.dureeS || 90, pauseMs: o.pauseMs || 800, pidFlocon: o.pidFlocon }));
  const minuterie = setTimeout(() => { if (!fini) { lent = true; if (o.surLent) o.surLent(temps()); } }, o.delaiLentMs || 45000);
  const arreter = (trouve) => {
    if (fini) return; fini = true; clearTimeout(minuterie);
    try { p.kill(); } catch (e) { /* déjà fini */ }
    if (o.surFin) o.surFin({ trouve: !!trouve, lent, ms: temps() });
  };
  p.stdout.on('data', (b) => {
    if (fini) return;
    reste += b.toString();
    const blocs = reste.split(/\r?\n/); reste = blocs.pop();
    const f = lireLignes(blocs.join('\n')).find((x) => correspond(x, lancement));
    if (f) { if (o.surOuvert) o.surOuvert(f, temps(), lent); arreter(true); }
  });
  // PowerShell fini sans l'avoir vue (durée écoulée ou échec) : on s'arrête sans rien inventer.
  p.once('exit', () => arreter(false));
  p.once('error', () => arreter(false));
  return { arreter: () => arreter(false) };
}

module.exports = { PROCESSUS, TITRES, choisirEntreeMenu, lireMenu, paquetDepuisAppId, racineInstallation, empreinte, correspond, lireLignes, fenetresDesLancements, scriptFenetres, scriptPremierPlan, attendreFenetre };
