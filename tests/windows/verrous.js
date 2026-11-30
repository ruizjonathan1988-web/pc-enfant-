'use strict';
// Fait poser les verrous par le vrai gardien installé, sur la ruche d'un enfant déjà chargée dans HKU.
//   Flocon.exe (ELECTRON_RUN_AS_NODE=1) verrous.js <gardien.js> <SID> <niveau> [aides]
// « aides » : comme si le parent avait coché « Aides de Windows pour lire et voir ».
const [, , gardien, sid, niveau, option] = process.argv;
const { execFileSync } = require('child_process');
// La ruche doit être visible : sinon le gardien ne fait rien, en silence (enfant non connectée).
execFileSync('reg', ['query', 'HKU\\' + sid], { stdio: 'ignore' });
require(gardien).verrous(sid, { niveau: Number(niveau), sites: ['vikidia.org'], aidesWindows: option === 'aides' });
