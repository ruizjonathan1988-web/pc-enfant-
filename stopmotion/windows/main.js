// Stop Motion – Montage : coquille Windows autour de web/montage.html.
// Electron 22 : la dernière version qui tourne encore sur Windows 7 et 8 (32 et 64 bits).
const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('path');

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Micro pour la voix off uniquement.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));
  // Chaque fichier (vidéo, images, projet) ouvre « Enregistrer sous », puis montre le fichier dans l'Explorateur.
  session.defaultSession.on('will-download', (e, item) => {
    item.once('done', (ev, state) => { if (state === 'completed') shell.showItemInFolder(item.getSavePath()); });
  });
  const w = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600,
    title: 'Stop Motion – Montage', backgroundColor: '#d5dbe0',
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  w.loadFile(path.join(__dirname, 'app', 'index.html'));
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-prevent-unload', (e) => {
    const r = dialog.showMessageBoxSync(w, { type: 'question', buttons: ['Quitter', 'Rester'], defaultId: 1, cancelId: 1,
      message: 'Quitter le montage ?', detail: 'Pense à « Enregistrer le projet » si tu veux le reprendre plus tard.' });
    if (r === 0) e.preventDefault();
  });
});
app.on('window-all-closed', () => app.quit());
