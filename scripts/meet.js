// Runs the meeting point on this PC, for testing online play without the internet:
//   node scripts/meet.js 47430
//   node server/main.js --port 47420 --meet ws://127.0.0.1:47430
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Meeting, LIMITS } from '../online/meet.js';
import { acceptSocket } from '../server/ws.js';

export function runMeeting(port = 0, options = {}) {
  const all = new Set(), meeting = new Meeting({ sockets: () => [...all], ...options });
  const server = http.createServer((req, res) => { res.writeHead(404); res.end(); });
  server.on('upgrade', (req, socket) => {
    socket.on('error', () => {});
    const link = acceptSocket(req, socket, { most: LIMITS.message, text: true });
    if (!link) return;
    const s = { data: {}, ip: req.socket.remoteAddress, send: (m) => link.send(JSON.stringify(m)), close: () => link.close() };
    all.add(s);
    link.onmessage = (text) => (text === 'ping' ? link.send('pong') : meeting.message(s, text));
    link.onclose = () => { all.delete(s); meeting.closed(s); };
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done({
    address: `ws://127.0.0.1:${server.address().port}`, meeting, sockets: all,
    stop: () => { for (const s of all) s.close(); server.close(); server.closeAllConnections(); },
  })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Meeting point at ${(await runMeeting(Number(process.argv[2] || 47430))).address}`);
