// The desktop app's own bits: its icons, the name and icon inside the .exe, and who may talk to the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { addIcons, fixIcons } from '../desktop/icons.js';
import { brand } from '../scripts/brand.js';

const folder = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offduty-desktop-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

// Stands in for Electron: an "icon" here is a small text file
const shell = {
  writeShortcutLink(file, how, link) {
    if (!fs.existsSync(path.dirname(file))) return false;
    fs.writeFileSync(file, JSON.stringify(link));
    return true;
  },
  readShortcutLink: (file) => JSON.parse(fs.readFileSync(file, 'utf8')),
};
const target = (dir) => shell.readShortcutLink(path.join(dir, 'Off Duty.lnk')).target;

test('the icons follow the game to a new folder, and deleted ones stay deleted', (t) => {
  const desk = folder(t), menu = folder(t);
  assert.equal(addIcons(shell, [desk, menu], 'C:\\Old\\Off Duty.exe'), true);
  assert.deepEqual([target(desk), target(menu)], ['C:\\Old\\Off Duty.exe', 'C:\\Old\\Off Duty.exe']);
  fs.rmSync(path.join(menu, 'Off Duty.lnk'));
  fixIcons(shell, [desk, menu], 'C:\\New\\Off Duty.exe');
  assert.equal(target(desk), 'C:\\New\\Off Duty.exe');
  assert.equal(fs.existsSync(path.join(menu, 'Off Duty.lnk')), false);
});

test('a broken icon gets repaired, and a missing folder is not a crash', (t) => {
  const desk = folder(t);
  fs.writeFileSync(path.join(desk, 'Off Duty.lnk'), 'not an icon');
  fixIcons(shell, [desk, path.join(desk, 'nope')], 'C:\\New\\Off Duty.exe');
  assert.equal(target(desk), 'C:\\New\\Off Duty.exe');
  assert.equal(addIcons(shell, [desk, path.join(desk, 'nope')], 'C:\\New\\Off Duty.exe'), false);
});

test('the .exe gets our name and icon, and nothing else in it changes', (t) => {
  // node.exe is a real Windows program with resources of its own, so practice on that
  const exe = path.join(folder(t), 'copy.exe'), ico = fs.readFileSync(new URL('../desktop/icon.ico', import.meta.url));
  fs.copyFileSync(process.execPath, exe);
  const before = fs.readFileSync(exe);
  brand(exe, { ico, name: 'Off Duty', version: '1.2.3' });
  const after = fs.readFileSync(exe), has = (b, text) => b.includes(Buffer.from(text, 'utf16le'));
  assert.equal(after.length, before.length);
  assert.ok(has(after, 'Off Duty') && has(after, '1.2.3') && !has(before, 'Off Duty'));
  const picture = ico.subarray(ico.readUInt32LE(ico.length ? 6 + 12 : 0)).subarray(0, 1128);
  assert.ok(after.includes(picture) && !before.includes(picture));
  // Everything that changed sits together in the resources, plus the 4 bytes that say how big they are
  let first = before.length, last = 0, outside = 0;
  const start = after.indexOf(picture) & ~0xffff;
  for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) { if (i < 4096) outside++; else { first = Math.min(first, i); last = i; } }
  assert.ok(outside <= 4, `${outside} bytes changed at the front of the file`);
  assert.ok(last - first < 400_000 && Math.abs(first - start) < 400_000, 'something outside the resources changed');
});

test('the game only talks to its own window', async (t) => {
  const game = spawn(process.execPath, ['server/main.js', '--port', '47931'], { cwd: path.resolve(import.meta.dirname, '..') });
  t.after(() => game.kill());
  const address = await new Promise((r) => { let said = ''; game.stdout.on('data', (d) => { said += d; const m = said.match(/http:\/\/\S+/); if (m) r(m[0]); }); });
  const ask = (where, headers = {}, method = 'GET') => new Promise((r) => {
    http.request(new URL(where, address), { method, headers }, (res) => { let body = ''; res.on('data', (d) => { body += d; }); res.on('end', () => r({ status: res.statusCode, body })); }).end();
  });
  assert.match((await ask('/')).body, /<title>Off Duty<\/title>/);
  assert.equal((await ask('/client/main.js')).status, 200);
  assert.equal((await ask('/', { host: 'evil.example' })).status, 403);
  assert.equal((await ask('/api/solo', { origin: 'https://evil.example' }, 'POST')).status, 403);
  for (const file of ['/server/main.js', '/package.json', '/client/..%2fpackage.json', '/client/%2e%2e/server/sim.js']) assert.equal((await ask(file)).status, 404, file);
});
