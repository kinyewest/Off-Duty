// Off Duty as a desktop app. This file makes the window. The game itself runs behind it, in server/main.js.
import { app, BrowserWindow, Menu, dialog, ipcMain, session, shell, utilityProcess } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { addIcons, fixIcons } from './icons.js';

const ROOT = path.resolve(import.meta.dirname, '..');
// "Off Duty.exe" --game-port=47499 runs a separate copy next to the normal one, for testing.
// Add --evening to skip the first morning, or --meet=ws://127.0.0.1:47430 to test online play (scripts/meet.js).
const port = app.commandLine.getSwitchValue('game-port');
const HOME = path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'OffDuty', port ? `test-${port}` : 'app');
const options = ['--saves', path.join(HOME, 'saves'), ...(port ? ['--port', port, '--only-this-pc'] : []), ...(port && app.commandLine.hasSwitch('meet') ? ['--meet', app.commandLine.getSwitchValue('meet')] : []), ...(app.commandLine.hasSwitch('evening') ? ['--evening'] : [])];
app.setPath('userData', HOME);
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops often have a slow graphics card and a fast one

// ---- What to remember. `icons` is 'ask', 'yes' or 'no', and `player` is what's in the game's own settings ----
const FILE = path.join(HOME, 'settings.json');
const settings = { full: true, icons: 'ask', player: {} };
try { Object.assign(settings, JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch { /* first time playing */ }
function remember(changes) {
  Object.assign(settings, changes);
  try { fs.writeFileSync(FILE, JSON.stringify(settings)); } catch { /* not worth stopping the game for */ }
}

let win = null, address = '';

function fail(why) {
  if (win && !win.isDestroyed()) win.hide(); // in full screen it could cover the message
  dialog.showErrorBox('Off Duty hit a problem', `${why}\n\nTry starting it again.`);
  app.exit(1);
}

// Starts the game and gives back the address the window should show.
function startGame() {
  return new Promise((resolve) => {
    const game = utilityProcess.fork(path.join(ROOT, 'server', 'main.js'), options, { serviceName: 'Off Duty game', stdio: ['ignore', 'ignore', 'pipe'] });
    let said = '';
    game.stderr.on('data', (d) => { said = (said + d).slice(-1500); });
    game.once('message', (m) => resolve(m.address));
    // Quitting waits until the game has saved. That takes no time at all, but if it's stuck we don't wait forever.
    let quitting = false, gone = false;
    const done = () => { if (gone) return; gone = true; if (quitting) app.quit(); };
    app.on('will-quit', (e) => {
      if (gone) return;
      e.preventDefault();
      if (quitting) return;
      quitting = true;
      game.postMessage('quit');
      setTimeout(() => { game.kill(); done(); }, 3000);
    });
    game.once('exit', (code) => { if (!quitting) fail(`The game stopped by itself (${code}). ${said}`.trim()); done(); });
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
  ipcMain.on('load', (e) => { e.returnValue = ours(e) ? settings.player : {}; });
  ipcMain.on('save', (e, player) => { if (ours(e)) remember({ player }); });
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
  // The game gets to hold on to your mouse, and to hear you if you use the voice chat. No camera or anything else
  const fine = (what, kinds) => what === 'pointerLock' || (what === 'media' && kinds.length > 0 && kinds.every((k) => k === 'audio'));
  session.defaultSession.setPermissionRequestHandler((page, what, answer, more) => answer(fine(what, more?.mediaTypes || [])));
  session.defaultSession.setPermissionCheckHandler((page, what, from, more) => fine(what, [more?.mediaType]));
  win = new BrowserWindow({
    title: 'Off Duty', width: 1280, height: 720, minWidth: 900, minHeight: 660, fullscreen: settings.full,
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
// Electron takes 3 more seconds to tidy up after itself. If you opened the game again in that time, it would
// think it was still open. Everything worth keeping is saved by now, so just stop.
app.on('quit', () => process.kill(process.pid));
if (!app.requestSingleInstanceLock()) app.quit(); // already open: that window comes to the front instead
else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.whenReady().then(open).catch((e) => fail(e.stack));
}
