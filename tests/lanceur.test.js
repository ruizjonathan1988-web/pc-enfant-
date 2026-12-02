'use strict';
const assert = require('assert');
const L = require('../app/lib/lanceur');
const D = 'C:\\Games\\Incredibox.v2025.12.10\\Incredibox.v2025.12.10';
const EXE = D + '\\Incredibox_steam.exe';
const existe = (p) => p.toLowerCase() === EXE.toLowerCase();

// La forme habituelle : une variable, puis le programme.
let r = L.lireLanceur('@echo off\r\nset SteamAppId=1545450\r\nstart Incredibox_steam.exe', D, existe);
assert.deepStrictEqual(r, { exe: EXE, args: [], env: { SteamAppId: '1545450' } });
r = L.lireLanceur('set "SteamGameId=1545450"\nstart "" "%~dp0Incredibox_steam.exe" --fullscreen', D, existe);
assert.deepStrictEqual(r, { exe: EXE, args: ['--fullscreen'], env: { SteamGameId: '1545450' } });
console.log('lanceur : ok');

// Sécurité : pas de PATH, pas d'interpréteur, rien hors du dossier.
r = L.lireLanceur('set PATH=C:\\x\nset ELECTRON_RUN_AS_NODE=1\nIncredibox_steam.exe', D, existe);
assert.deepStrictEqual(r.env, {}, 'variables dangereuses ignorées');
assert.strictEqual(L.lireLanceur('cmd.exe /c Incredibox_steam.exe', D, () => true), null, 'une ligne qui passe par cmd.exe est refusée');
assert.strictEqual(L.lireLanceur('start ..\\..\\Windows\\notepad.exe', D, () => true), null, 'rien hors du dossier');
assert.strictEqual(L.lireLanceur('rem Incredibox_steam.exe', D, existe), null);
console.log('sécurité : ok');

// Sans variable dans le lanceur : le numéro Steam du catalogue, seulement pour une version « steam ».
assert.deepStrictEqual(L.envSteam(EXE, '1545450'), { SteamAppId: '1545450', SteamGameId: '1545450' });
assert.deepStrictEqual(L.envSteam(D + '\\Incredibox.exe', '1545450'), {});
console.log('steam : ok');
