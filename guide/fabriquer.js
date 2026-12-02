'use strict';
// Fabrique « Guide Flocon.pdf » depuis guide/guide-parents.html, avec Electron (Chromium) :
//   electron guide/fabriquer.js [guide-complet]   (sous Linux sans écran : xvfb-run -a electron guide/fabriquer.js --no-sandbox)
// Sans argument : le guide des parents (« Guide Flocon.pdf ») ; avec « guide-complet » : « Guide complet Flocon.pdf ».
const { app, BrowserWindow } = require('electron');
const fs = require('fs'); const path = require('path');
const complet = process.argv.includes('guide-complet');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 900, height: 1200 });
  await w.loadFile(path.join(__dirname, complet ? 'guide-complet.html' : 'guide-parents.html'));
  await w.webContents.executeJavaScript('document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; }))))');
  const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
  const nom = complet ? 'Guide complet Flocon.pdf' : 'Guide Flocon.pdf';
  fs.writeFileSync(path.join(__dirname, '..', nom), pdf);
  console.log(nom + ' : ' + Math.round(pdf.length / 1024) + ' Ko');
  app.exit(0);
});
