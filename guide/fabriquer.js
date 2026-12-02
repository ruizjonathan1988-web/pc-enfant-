'use strict';
// Fabrique « Guide Flocon.pdf » depuis guide/guide-parents.html, avec Electron (Chromium) :
//   electron guide/fabriquer.js   (sous Linux sans écran : xvfb-run -a electron guide/fabriquer.js --no-sandbox)
const { app, BrowserWindow } = require('electron');
const fs = require('fs'); const path = require('path');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 900, height: 1200 });
  await w.loadFile(path.join(__dirname, 'guide-parents.html'));
  await w.webContents.executeJavaScript('document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; }))))');
  const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
  fs.writeFileSync(path.join(__dirname, '..', 'Guide Flocon.pdf'), pdf);
  console.log('Guide Flocon.pdf : ' + Math.round(pdf.length / 1024) + ' Ko');
  app.exit(0);
});
