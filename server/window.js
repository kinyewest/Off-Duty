// The game's own window: Microsoft Edge (or Chrome) without tabs or an address bar.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

function findBrowser(env) {
  return [
    [env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'],
    [env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'],
    [env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'],
    [env['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'],
    [env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'],
  ].filter(([dir]) => dir).map(([dir, rest]) => path.join(dir, rest)).find((f) => fs.existsSync(f));
}

// Windows can start a program with a compatibility setting on. Edge restarts itself to get rid of it,
// so don't pass it on.
export function browserEnv(env) {
  return Object.fromEntries(Object.entries(env).filter(([name]) => name.toUpperCase() !== '__COMPAT_LAYER'));
}

// `profile` is a folder just for the game, so its window never touches your real browser.
// `loaded()` says whether the window has loaded the game yet.
// Calls onClose() when you close the window, or onClose(why) if it never opened.
export function openWindow(address, profile, loaded, onClose) {
  const exe = findBrowser(process.env);
  if (!exe) return onClose('Off Duty needs Microsoft Edge or Google Chrome installed.');
  const browser = spawn(exe, [
    `--app=${address}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--start-maximized', '--disable-background-mode', '--hide-crash-restore-bubble', '--autoplay-policy=no-user-gesture-required',
    // Without these, Edge signs this window in to your Microsoft account and copies your passwords and history into it
    '--disable-sync', '--disable-features=Translate,msImplicitSignin',
  ], { stdio: 'ignore', env: browserEnv(process.env) });
  watchWindow(browser, path.join(profile, 'lockfile'), loaded, onClose);
  return browser;
}

// The process we start is not always the one that ends up showing the window: Edge can restart itself, and
// if a game window is already open it hands over to that one. Either way our process ends and the window
// stays. So go by the browser's lock file, which is there for as long as the window's browser is running.
export function watchWindow(browser, lock, loaded, onClose) {
  let running = true, locked = false, gone = 0;
  const done = (why) => { clearInterval(timer); onClose(why); };
  const timer = setInterval(() => {
    const there = fs.existsSync(lock);
    locked ||= there;
    gone = there || (running && !locked) ? 0 : gone + 1; // checks in a row without a browser
    if (loaded()) { if (gone >= 2) done(); }
    else if (gone >= 60) done('The game window did not open. Try starting it again.');
  }, 500);
  browser.on('exit', () => { running = false; });
  browser.on('error', (e) => done(`The game window did not open: ${e.message}`));
}
