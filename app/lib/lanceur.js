'use strict';
// Lire un lanceur .cmd ou .bat (ex. C:\Games\Incredibox…\Launcher.cmd) sans passer par cmd.exe, bloqué sur la
// session de l'enfant : le programme qu'il démarre, ses options simples, et les variables qu'il pose avant
// (« set SteamAppId=1545450 » : sans elle, une version Steam cherche Steam et se referme sans rien montrer).
// Module pur (tests/lanceur.test.js) ; main.js fait le lancement.
const path = require('path');

// Jamais ces variables-là : elles changeraient quels programmes Windows trouve ou comment Node se comporte.
const VARIABLES_INTERDITES = /^(path|pathext|comspec|systemroot|windir|systemdrive|appdata|localappdata|userprofile|homedrive|homepath|temp|tmp|programdata|programfiles.*|node_.*|electron_.*|psmodulepath)$/i;
const INTERPRETEURS = /^(cmd|powershell|pwsh|wscript|cscript|mshta|rundll32|regsvr32|reg|msiexec|explorer)\.exe$/i;

function lireLanceur(texte, dossier, existe) {
  const env = {};
  const remplacer = (l) => l.replace(/%~dp0\\?/gi, dossier + '\\').replace(/%cd%\\?/gi, dossier + '\\');
  for (const brute of String(texte || '').split(/\r?\n/)) {
    const ligne = remplacer(brute.trim()).replace(/^@/, '');
    if (!ligne || /^(rem\b|::)/i.test(ligne)) continue;
    // set NOM=valeur, ou set "NOM=valeur"
    const s = ligne.match(/^set\s+"?([A-Za-z_][\w]{0,40})=([^"%]*)"?\s*$/i);
    if (s) { if (!VARIABLES_INTERDITES.test(s[1])) env[s[1]] = s[2].trim().slice(0, 200); continue; }
    if (!/\.exe\b/i.test(ligne)) continue;
    const morceaux = (ligne.match(/"[^"]*"|\S+/g) || []).map((m) => m.replace(/^"|"$/g, ''));
    const i = morceaux.findIndex((m) => /\.exe$/i.test(m));
    if (i < 0) continue;
    const cand = path.win32.resolve(dossier, morceaux[i]);
    // Sécurité : seulement un programme rangé dans le dossier du lanceur, jamais un interpréteur de commandes,
    // et seulement des options simples (« --kiosk », « -fullscreen ») : le .cmd a pu être modifié.
    const rel = path.win32.relative(dossier, cand);
    if (!rel || rel.startsWith('..') || path.win32.isAbsolute(rel)) continue;
    if (INTERPRETEURS.test(path.win32.basename(cand))) continue;
    if (existe(cand)) return { exe: cand, args: morceaux.slice(i + 1).filter((m) => /^--?[a-z][\w-]*(=[\w.-]+)?$/i.test(m)), env };
  }
  return null;
}

// Une version Steam lancée hors de Steam a besoin de connaître son numéro (sinon elle demande à Steam de la relancer).
function envSteam(exe, steamId) {
  if (!steamId || !/steam/i.test(path.win32.basename(exe || ''))) return {};
  return { SteamAppId: String(steamId), SteamGameId: String(steamId) };
}

module.exports = { lireLanceur, envSteam };
