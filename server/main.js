// The game behind the window: hands the window its files and runs the city, for this PC only.
// The app (desktop/main.js) starts this. To test in a browser instead, run it by hand and open the address it prints:
//   node server/main.js --port 47420
// With --only-this-pc nobody else on the Wi-Fi can join, so Windows doesn't ask about the firewall.
// With --evening the first day starts at the bar, for when you don't feel like going to work.
// With --meet <address> friends meet somewhere else than what's in shared/config.js. See scripts/meet.js.
// With --saves <folder> there are 5 save slots, and that's where they go.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game, listen, findGame } from './host.js';
import { Slots } from './slots.js';
import { ONLINE } from '../shared/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const slots = option('--saves') ? new Slots(path.resolve(option('--saves'))) : null;
const game = new Game({ ...(args.includes('--only-this-pc') && { door: '127.0.0.1' }), start: args.includes('--evening') ? 'night' : 'morning', slots });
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
    const url = new URL(req.url, 'http://localhost'), slot = Number(url.searchParams.get('slot') || 0);
    if (req.method === 'POST') {
      if (slot !== 0 && !slots?.good(slot)) return reply(400, { error: 'There\'s no such save' });
      if (url.pathname === '/api/saves') return reply(200, { saves: slots?.list() || null });
      if (url.pathname === '/api/erase') { if (slot && !(game.sim && game.slot === slot)) slots.erase(slot); return reply(200, { saves: slots?.list() || null }); }
      if (url.pathname === '/api/solo') { game.start(slot); return reply(200, { ok: true }); }
      if (url.pathname === '/api/online') return reply(200, { meet: option('--meet') ?? ONLINE.meet });
      if (url.pathname === '/api/host') { game.start(slot); return reply(200, { code: await game.openLan(url.searchParams.get('code')) }); }
      if (url.pathname === '/api/code') return reply(200, { code: game.setCode(url.searchParams.get('code')) });
      if (url.pathname === '/api/leave') { game.stop(); return reply(200, { ok: true }); }
      if (url.pathname === '/api/find') {
        const code = url.searchParams.get('code') || '';
        if (!/^\d{4}$/.test(code)) return reply(400, { error: 'Codes are 4 digits' });
        const found = await findGame(code, { wait: url.searchParams.has('quick') ? 1200 : 2500 });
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
    if (!res.headersSent) reply(500, { error: /newer version/.test(e.message) ? e.message : 'Something broke' });
  }
});

server.on('upgrade', (req, socket) => {
  socket.on('error', () => {});
  if (!ours(req) || !['/play', '/friend'].includes(req.url)) return socket.destroy();
  const online = req.url === '/friend';
  game.connect(req, socket, { needCode: online, online });
});

port = await listen(server, Number(option('--port') ?? 47420), '127.0.0.1');
const address = `http://127.0.0.1:${port}/`;
console.log(`Off Duty is running at ${address}`);
process.parentPort?.postMessage({ address }); // tells the app it can open the window

// Closing the game saves it first. After that it just stops, without saying goodbye to every connection: Windows
// would keep our port busy for two more minutes.
const quit = () => { game.save(); process.kill(process.pid, 'SIGKILL'); };
process.parentPort?.on('message', ({ data }) => { if (data === 'quit') quit(); });
for (const why of ['SIGINT', 'SIGTERM']) process.on(why, quit);
