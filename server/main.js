// Starts Off Duty: serves the game to its own window on this PC and runs the game behind it.
//   node server/main.js              play
//   node server/main.js --no-window  just run it (for testing), then open the address it prints
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Game, listen, findGame } from './host.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const game = new Game();
let port = 0;

// Only the game's own window may talk to this server, not some random website you have open.
const ours = (req) => {
  const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  if (!hosts.includes(req.headers.host)) return false;
  return !req.headers.origin || hosts.some((h) => req.headers.origin === `http://${h}`);
};

const server = http.createServer(async (req, res) => {
  const reply = (status, body, type = 'application/json') => {
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  try {
    if (!ours(req)) return reply(403, { error: 'no' });
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST') {
      if (url.pathname === '/api/solo') { game.start(); return reply(200, { ok: true }); }
      if (url.pathname === '/api/host') { game.start(); return reply(200, { code: await game.openLan() }); }
      if (url.pathname === '/api/leave') { game.stop(); return reply(200, { ok: true }); }
      if (url.pathname === '/api/find') {
        const code = url.searchParams.get('code') || '';
        if (!/^\d{4}$/.test(code)) return reply(400, { error: 'Codes are 4 digits' });
        const found = await findGame(code);
        return found ? reply(200, found) : reply(404, { error: 'No game with that code on this Wi-Fi' });
      }
      return reply(404, { error: 'not found' });
    }
    const name = url.pathname === '/' ? '/client/index.html' : decodeURIComponent(url.pathname);
    const file = path.resolve(ROOT, `.${name}`);
    const allowed = ['client', 'shared'].some((d) => file.startsWith(path.join(ROOT, d) + path.sep));
    const type = TYPES[path.extname(file)];
    if (!allowed || !type || !fs.existsSync(file)) return reply(404, 'Not found', 'text/plain');
    reply(200, fs.readFileSync(file), type);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) reply(500, { error: 'Something broke' });
  }
});

server.on('upgrade', (req, socket) => {
  socket.on('error', () => {});
  if (!ours(req) || req.url !== '/play') return socket.destroy();
  game.connect(req, socket, { needCode: false });
});

port = await listen(server, Number(option('--port')) || 47420, '127.0.0.1');
const address = `http://localhost:${port}/`;
console.log(`Off Duty is running at ${address}`);

if (!args.includes('--no-window')) openWindow();

function openWindow() {
  const env = process.env;
  const browsers = [
    [env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'],
    [env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'],
    [env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'],
    [env['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'],
    [env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'],
  ].filter(([dir]) => dir).map(([dir, rest]) => path.join(dir, rest));
  const exe = browsers.find((f) => fs.existsSync(f));
  if (!exe) {
    console.error(`Off Duty needs Microsoft Edge or Google Chrome installed. You can also open ${address} yourself.`);
    return;
  }
  // Its own profile, so the game window never touches your real browser tabs or logins.
  // One per port, so you can open the game twice and test with two players on one PC.
  const profile = path.join(env.LOCALAPPDATA || ROOT, 'OffDuty', `window-${port}`);
  const win = spawn(exe, [
    `--app=${address}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--start-maximized', '--disable-background-mode', '--disable-features=Translate', '--autoplay-policy=no-user-gesture-required',
  ], { stdio: 'ignore' });
  // Closing the window quits the game.
  win.on('exit', () => { game.stop(); process.exit(0); });
  win.on('error', (e) => { console.error(e); process.exit(1); });
}

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { game.stop(); process.exit(0); });
