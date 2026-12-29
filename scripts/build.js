// Makes the PC download: dist/Off Duty/ (open "Off Duty.bat") and a zip of it to send to friends.
// Uses only what's already on a Windows PC, plus the Node.js running this script.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const DIST = path.join(ROOT, 'dist'), OUT = path.join(DIST, 'Off Duty');
const windir = process.env.WINDIR || 'C:\\Windows';

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'runtime'), { recursive: true });
for (const d of ['client', 'server', 'shared', 'package.json']) fs.cpSync(path.join(ROOT, d), path.join(OUT, 'game', d), { recursive: true });
fs.copyFileSync(process.execPath, path.join(OUT, 'runtime', 'node.exe'));

// A plain text start file, because antivirus programs often mistake small homemade .exe files for viruses
fs.copyFileSync(path.join(ROOT, 'launcher', 'Off Duty.bat'), path.join(OUT, 'Off Duty.bat'));

const zip = path.join(DIST, `OffDuty-${version}.zip`);
fs.rmSync(zip, { force: true });
execFileSync(path.join(windir, 'System32', 'tar.exe'), ['-a', '-cf', zip, '-C', DIST, 'Off Duty'], { stdio: 'inherit' });
console.log(`Game folder: ${OUT}`);
console.log(`Zip to share: ${zip} (${Math.round(fs.statSync(zip).size / 1e6)} MB)`);
