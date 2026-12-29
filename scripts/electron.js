// Electron is the empty app the game goes into: a window, and Node.js to run the game with.
// This gets the exact version below, checks it's the real one, and unpacks it into .electron/.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const VERSION = '45.8.2';
const SHA256 = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3';
const CACHE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.electron');
const TAR = path.join(process.env.WINDIR || 'C:\\Windows', 'System32', 'tar.exe');
export const tar = (...args) => execFileSync(TAR, args, { stdio: 'inherit' });

// Gives back the folder with electron.exe in it.
export async function getElectron() {
  const name = `electron-v${VERSION}-win32-x64.zip`, zip = path.join(CACHE, name), dir = path.join(CACHE, `v${VERSION}`);
  if (fs.existsSync(path.join(dir, 'electron.exe'))) return dir;
  fs.mkdirSync(CACHE, { recursive: true });
  if (!fs.existsSync(zip)) {
    const from = `https://github.com/electron/electron/releases/download/v${VERSION}/${name}`;
    console.log(`Downloading ${from}`);
    const res = await fetch(from);
    if (!res.ok) throw new Error(`Could not download Electron: ${res.status}`);
    fs.writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  }
  const found = createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
  if (found !== SHA256) throw new Error(`${zip} is not the Electron we expected. Delete it and try again.`);
  // Unpack next to it first, so a half-finished copy never counts
  const part = `${dir}.part`;
  fs.rmSync(part, { recursive: true, force: true });
  fs.mkdirSync(part);
  tar('-xf', zip, '-C', part);
  fs.renameSync(part, dir);
  return dir;
}

// npm start: play from this folder without building anything
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(CACHE, '..');
  execFileSync(path.join(await getElectron(), 'electron.exe'), [root, ...process.argv.slice(2)], { stdio: 'inherit' });
}
