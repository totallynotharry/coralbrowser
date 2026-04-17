const { app, BrowserWindow, ipcMain, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { ElectronBlocker } = require('@cliqz/adblocker-electron');
const Store = require('electron-store');

const store = new Store({
  defaults: {
    adBlockProfile: 'strict',
    stripTrackingParams: true,
    userAgentMask: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    antiFingerprinting: true,
    accentColor: '#00b3ff',
    theme: 'nord',
    wallpaper: '',
    tabLayout: 'vertical'
  }
});

let mainWindow;
let blocker;

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'fbclid', 'msclkid', 'mc_cid', 'mc_eid', 'igshid', 'ref', 'ref_src'
]);

function stripTrackingParamsFromUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    [...parsed.searchParams.keys()].forEach((key) => {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    });
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

async function configureAdblock(activeSession) {
  const listsPath = path.join(__dirname, 'lists', 'filter-lists.json');
  const listProfiles = JSON.parse(fs.readFileSync(listsPath, 'utf8'));
  const profile = store.get('adBlockProfile');
  const urls = listProfiles[profile] || listProfiles.strict;

  blocker = await ElectronBlocker.fromLists(fetch, urls, {
    enableCompression: true
  });
  blocker.enableBlockingInSession(activeSession);
}

function configurePrivacyFeatures(activeSession) {
  activeSession.setPermissionRequestHandler((_, permission, callback) => {
    const denyByDefault = ['media', 'geolocation', 'notifications', 'midiSysex', 'pointerLock'];
    if (denyByDefault.includes(permission)) {
      callback(false);
      return;
    }
    callback(true);
  });

  activeSession.webRequest.onBeforeRequest((details, callback) => {
    if (!store.get('stripTrackingParams') || !details.url.startsWith('http')) {
      callback({});
      return;
    }

    const cleanedUrl = stripTrackingParamsFromUrl(details.url);
    if (cleanedUrl !== details.url) {
      callback({ redirectURL: cleanedUrl });
      return;
    }
    callback({});
  });

  activeSession.webRequest.onBeforeSendHeaders((details, callback) => {
    if (store.get('userAgentMask')) {
      details.requestHeaders['User-Agent'] = store.get('userAgentMask');
    }
    callback({ requestHeaders: details.requestHeaders });
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 720,
    title: 'Coral Browser',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

ipcMain.handle('settings:get', () => store.store);
ipcMain.handle('settings:set', (_, key, value) => {
  store.set(key, value);
  return store.store;
});

ipcMain.handle('browser:select-file', async (_, filters) => {
  const response = await dialog.showOpenDialog({ properties: ['openFile'], filters });
  if (response.canceled || response.filePaths.length === 0) return null;
  return response.filePaths[0];
});

ipcMain.handle('browser:save-screenshot', async (_, dataUrl) => {
  const result = await dialog.showSaveDialog({
    defaultPath: `coral-screenshot-${Date.now()}.png`,
    filters: [{ name: 'PNG image', extensions: ['png'] }]
  });

  if (result.canceled || !result.filePath) return null;
  const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(result.filePath, base64Data, 'base64');
  return result.filePath;
});

app.whenReady().then(async () => {
  const activeSession = session.defaultSession;
  configurePrivacyFeatures(activeSession);
  await configureAdblock(activeSession);
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
