// Makes the PC download: dist/Off Duty/ (open "Off Duty.exe") and a zip of it to send to friends.
// The zip takes a while, so "node scripts/build.js --no-zip" only makes the folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getElectron, tar } from './electron.js';
import { brand } from './brand.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const DIST = path.join(ROOT, 'dist'), OUT = path.join(DIST, 'Off Duty');

const electron = await getElectron();
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(electron, OUT, {
  recursive: true,
  // Leave out the demo page and the window text for 50 languages the game doesn't use
  filter: (from) => !/default_app\.asar$/.test(from) && !(/[\\/]locales[\\/]/.test(from) && !from.endsWith('en-US.pak')),
});
fs.mkdirSync(path.join(OUT, 'licenses'));
fs.renameSync(path.join(OUT, 'LICENSE'), path.join(OUT, 'licenses', 'Electron.txt'));
fs.renameSync(path.join(OUT, 'LICENSES.chromium.html'), path.join(OUT, 'licenses', 'Chromium.html'));
fs.rmSync(path.join(OUT, 'version'));

const exe = path.join(OUT, 'Off Duty.exe');
fs.renameSync(path.join(OUT, 'electron.exe'), exe);
brand(exe, { ico: fs.readFileSync(path.join(ROOT, 'desktop', 'icon.ico')), name: 'Off Duty', version });
for (const d of ['client', 'desktop', 'server', 'shared', 'package.json']) {
  // The model viewer is only for making the game
  fs.cpSync(path.join(ROOT, d), path.join(OUT, 'resources', 'app', d), { recursive: true, filter: (from) => !/[\\/]viewer\.(html|js)$/.test(from) });
}

console.log(`Game folder: ${OUT}`);

if (!process.argv.includes('--no-zip')) {
  const zip = path.join(DIST, `OffDuty-${version}.zip`);
  fs.rmSync(zip, { force: true });
  tar('-a', '-cf', zip, '-C', DIST, 'Off Duty');
  console.log(`Zip to share: ${zip} (${Math.round(fs.statSync(zip).size / 1e6)} MB)`);
}
