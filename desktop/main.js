// Off Duty as a desktop app. This file makes the window. The game itself runs behind it, in server/main.js.
import { app, BrowserWindow, Menu, dialog, ipcMain, session, shell, utilityProcess } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { addIcons, fixIcons } from './icons.js';

const ROOT = path.resolve(import.meta.dirname, '..');
// "Off Duty.exe" --game-port=47499 runs a separate copy next to the normal one, for testing
const port = app.commandLine.getSwitchValue('game-port');
const HOME = path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'OffDuty', port ? `test-${port}` : 'app');
app.setPath('userData', HOME);
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops often have a slow graphics card and a fast one

// ---- What to remember about the window. `icons` is 'ask', 'yes' or 'no' ---------------------
const FILE = path.join(HOME, 'window.json');
const settings = { full: true, icons: 'ask' };
try { Object.assign(settings, JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { /* first time playing */ }
function remember(changes) {
  Object.assign(settings, changes);
  try { fs.writeFileSync(FILE, JSON.stringify(settings)); } catch { /* not worth stopping the game for */ }
}

let win = null, address = '';

function fail(why) {
  app.removeAllListeners('window-all-closed');
  dialog.showErrorBox('Off Duty hit a problem', `${why}\n\nTry starting it again.`);
  app.exit(1);
}

// Starts the game and gives back the address the window should show.
function startGame() {
  return new Promise((resolve) => {
    const game = utilityProcess.fork(path.join(ROOT, 'server', 'main.js'), port ? ['--port', port] : [], { serviceName: 'Off Duty game', stdio: 'pipe' });
    let said = '';
    for (const out of [game.stdout, game.stderr]) out.on('data', (d) => { said = (said + d).slice(-1500); });
    game.once('message', (m) => resolve(m.address));
    let quitting = false;
    app.once('will-quit', () => { quitting = true; game.kill(); });
    game.once('exit', (code) => { if (!quitting) fail(`The game stopped by itself (${code}).\n\n${said}`); });
  });
}

const iconPlaces = () => [app.getPath('desktop'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs')];

function listenToMenu() {
  // Only the game's own page gets to ask for things
  const ours = (e) => address && e.senderFrame?.url.startsWith(address);
  const canHaveIcons = app.isPackaged && !port;
  ipcMain.handle('about', (e) => ours(e) && { full: win.isFullScreen(), askIcons: canHaveIcons && settings.icons === 'ask' });
  ipcMain.on('full', (e, on) => { if (ours(e)) win.setFullScreen(!!on); });
  ipcMain.on('quit', (e) => { if (ours(e)) app.quit(); });
  ipcMain.handle('icons', (e, yes) => {
    if (!ours(e) || !canHaveIcons) return false;
    const done = yes && addIcons(shell, iconPlaces(), process.execPath);
    if (!yes || done) remember({ icons: yes ? 'yes' : 'no' });
    return done;
  });
  if (canHaveIcons && settings.icons === 'yes') fixIcons(shell, iconPlaces(), process.execPath);
}

async function open() {
  Menu.setApplicationMenu(null); // no File/Edit/View, and no shortcuts like Ctrl+W that would close the game
  session.defaultSession.setPermissionRequestHandler((page, what, answer) => answer(what === 'pointerLock'));
  session.defaultSession.setPermissionCheckHandler((page, what) => what === 'pointerLock');
  win = new BrowserWindow({
    title: 'Off Duty', width: 1280, height: 720, minWidth: 800, minHeight: 540, fullscreen: settings.full,
    backgroundColor: '#17122a', icon: path.join(import.meta.dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(import.meta.dirname, 'bridge.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false,
      spellcheck: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required',
    },
  });
  const page = win.webContents;
  // The window shows the game and nothing else
  page.setWindowOpenHandler(() => ({ action: 'deny' }));
  page.on('will-navigate', (e) => { if (!e.url.startsWith(address)) e.preventDefault(); });
  page.on('render-process-gone', (e, { reason }) => { if (reason !== 'clean-exit') fail(`The game window crashed (${reason}).`); });
  page.on('did-fail-load', (e, code, why, url, main) => { if (main && code !== -3) fail(`The game window did not load: ${why}`); });
  page.on('before-input-event', (e, key) => {
    if (key.type !== 'keyDown' || key.isAutoRepeat || !(key.key === 'F11' || (key.key === 'Enter' && key.alt))) return;
    e.preventDefault();
    win.setFullScreen(!win.isFullScreen());
  });
  for (const [event, full] of [['enter-full-screen', true], ['leave-full-screen', false]]) {
    win.on(event, () => { remember({ full }); page.send('full', full); });
  }
  address = await startGame();
  listenToMenu();
  await win.loadURL(address).catch(() => {}); // did-fail-load says why
}

app.on('window-all-closed', () => app.quit());
if (!app.requestSingleInstanceLock()) app.quit(); // already open: that window comes to the front instead
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.whenReady().then(open).catch((e) => fail(e.stack));
}
