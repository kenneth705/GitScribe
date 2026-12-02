import { app, BrowserWindow, ipcMain, protocol, net, Menu, shell } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { handlers, autoCommit, currentRoot } from './handlers';

const DEV_URL = process.env.GITSCRIBE_DEV_URL;
// Lets tests (and power users) run with an isolated settings folder.
if (process.env.GITSCRIBE_USER_DATA) app.setPath('userData', process.env.GITSCRIBE_USER_DATA);
const UI_DIR = path.join(__dirname, '..', 'dist');
const AUTO_COMMIT_MS = 3 * 60 * 1000;

// app:// serves the built UI; project:// serves images from the open project only.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'project', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

function insideDir(dir: string, p: string) {
  const rel = path.relative(dir, p);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function registerProtocols() {
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const rel = pathname === '/' || pathname === '' ? 'index.html' : decodeURIComponent(pathname);
    const p = path.normalize(path.join(UI_DIR, rel));
    if (!insideDir(UI_DIR, p)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(p).toString());
  });
  protocol.handle('project', (req) => {
    const root = currentRoot();
    if (!root) return new Response('No project', { status: 404 });
    const { pathname } = new URL(req.url);
    const p = path.normalize(path.join(root, decodeURIComponent(pathname)));
    if (!insideDir(root, p)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(p).toString());
  });
}

function registerIpc() {
  for (const [name, fn] of Object.entries(handlers)) {
    ipcMain.handle(`gs:${name}`, async (_e, ...args) => {
      try {
        return { ok: true, value: await (fn as (...a: unknown[]) => unknown)(...args) };
      } catch (err) {
        // Log which call failed and where, so an error toast can be traced back to its source.
        console.error(`[gitscribe] ${name} failed:`, (err as Error)?.stack ?? err);
        return { ok: false, error: (err as Error).message ?? String(err) };
      }
    });
  }
  ipcMain.on('gs:blur', () => void autoCommit());
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    title: 'GitScribe',
    backgroundColor: '#141416',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 14, y: 14 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  // External links open in the real browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    const allowed = DEV_URL ? url.startsWith(DEV_URL) : url.startsWith('app://');
    if (!allowed) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });

  // Spell-check suggestions in the right-click menu.
  win.webContents.on('context-menu', (_e, params) => {
    const items: Electron.MenuItemConstructorOptions[] = [];
    for (const s of params.dictionarySuggestions.slice(0, 5)) {
      items.push({ label: s, click: () => win.webContents.replaceMisspelling(s) });
    }
    if (params.misspelledWord) {
      items.push({
        label: 'Add to dictionary',
        click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
      });
      items.push({ type: 'separator' });
    }
    if (params.isEditable) items.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' });
    else if (params.selectionText) items.push({ role: 'copy' });
    if (items.length) Menu.buildFromTemplate(items).popup();
  });

  win.on('blur', () => void autoCommit());
  void win.loadURL(DEV_URL ?? 'app://ui/');
}

app.whenReady().then(() => {
  registerProtocols();
  registerIpc();
  createWindow();
  setInterval(() => void autoCommit(), AUTO_COMMIT_MS);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

let quitting = false;
/** Ask every window to save pending edits; resolve when they're done (or after 3 s). */
function flushRenderers(): Promise<void> {
  const wins = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed());
  if (!wins.length) return Promise.resolve();
  return new Promise((resolve) => {
    let left = wins.length;
    const done = () => {
      if (--left <= 0) {
        ipcMain.removeListener('gs:flushed', done);
        resolve();
      }
    };
    ipcMain.on('gs:flushed', done);
    for (const w of wins) w.webContents.send('gs:flush-request');
    setTimeout(() => {
      ipcMain.removeListener('gs:flushed', done);
      resolve();
    }, 3000);
  });
}

app.on('before-quit', async (e) => {
  if (quitting) return;
  e.preventDefault();
  quitting = true;
  await flushRenderers();
  await autoCommit();
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
