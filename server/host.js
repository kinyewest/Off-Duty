// Runs a game on this PC. Solo games stay on this PC only. Hosting opens a second door that
// friends on the same Wi-Fi can come through, but only with the 4-digit code. Friends from somewhere else
// come in through the host's own window (client/online.js), and still need the code.
import http from 'node:http';
import dgram from 'node:dgram';
import os from 'node:os';
import { randomInt } from 'node:crypto';
import { Sim } from './sim.js';
import { acceptSocket } from './ws.js';
import { NET, SAVE, TICK_RATE, VOICE } from '../shared/config.js';

export const DISCOVERY_PORT = 47421;
const LAN_PORT = 47422;
const MAX_WRONG_CODES = 5;
const MESSAGES = 150; // most one player may send every second, not counting their voice

// Says yes that many times a second, and no to the rest. Asking too much makes the wait longer.
function limit(perSecond) {
  let left = perSecond, last = Date.now();
  return () => {
    const now = Date.now();
    left = Math.min(perSecond, left + ((now - last) / 1000) * perSecond) - 1;
    last = now;
    return left >= 0;
  };
}

export class Game {
  constructor({ discoveryPort = DISCOVERY_PORT, door = '0.0.0.0', start = 'morning', slots = null } = {}) {
    this.discoveryPort = discoveryPort;
    this.begin = start; // when the first day starts, see server/nights.js
    this.door = door; // who can knock: 0.0.0.0 is everyone on the network, 127.0.0.1 is just this PC
    this.slots = slots; // where games get saved (server/slots.js), or null
    this.slot = 0; // the one we're playing in, or 0 if this game doesn't get saved
    this.fullAt = 0;
    this.links = new Map(); // player id -> connection
    this.sim = null;
    this.code = null;
    this.lan = null;
    this.udp = null;
    this.wrong = new Map(); // address -> { count, until }
  }

  // Goes on with what's in that slot, or starts a new game there if it's empty
  start(slot = 0) {
    this.stop();
    const save = this.slots?.good(slot) ? this.slots.read(slot) : null;
    if (save?.newer) throw new Error('A newer version of Off Duty made that save. Get the newest one to play it');
    this.slot = this.slots?.good(slot) ? slot : 0;
    this.sim = new Sim({ start: this.begin, save, send: (id, msg) => this.links.get(id)?.send(typeof msg === 'string' ? msg : JSON.stringify(msg)) });
    let last = performance.now(), owed = 0;
    this.timer = setInterval(() => {
      const now = performance.now();
      owed = Math.min(0.25, owed + (now - last) / 1000);
      last = now;
      let stepped = false;
      while (owed >= 1 / TICK_RATE) {
        this.sim.step(1 / TICK_RATE);
        owed -= 1 / TICK_RATE;
        stepped = true;
      }
      if (stepped) this.broadcast();
      if (this.sim.saveSoon) this.save();
    }, 10);
    this.saver = setInterval(() => this.save(), SAVE.every * 1000);
    this.pinger = setInterval(() => {
      for (const link of this.links.values()) {
        if (Date.now() - link.lastHeard > 15000) link.close();
        else link.ping();
      }
    }, 4000);
  }

  save() {
    const { sim } = this;
    if (!sim) return;
    sim.saveSoon = false;
    if (!this.slot || !(sim.players.size + sim.gone.size) || this.slots.write(this.slot, sim.toSave())) return;
    if (Date.now() < this.fullAt) return;
    this.fullAt = Date.now() + 60000;
    sim.tell({ t: 'note', text: 'Couldn\'t save the game! Is your disk full?' });
  }

  broadcast() {
    const snap = this.sim.snapshot();
    for (const [id, link] of this.links) {
      const p = this.sim.players.get(id);
      if (!p || link.backedUp) continue;
      link.send(JSON.stringify(this.sim.snapshotFor(p, snap)));
      link.send(JSON.stringify(this.sim.status(p)));
    }
  }

  // Somebody said something. In front of the sound goes who it was, and how you're hearing it.
  passOn(id, sound) {
    if (!this.sim) return;
    for (const [to, how] of this.sim.hearers(id)) {
      const link = this.links.get(to);
      if (!link || link.behind) continue;
      const bytes = Buffer.allocUnsafe(5 + sound.length);
      bytes.writeUInt32LE(id, 0);
      bytes[4] = how;
      sound.copy(bytes, 5);
      link.sendBytes(bytes);
    }
  }

  stop() {
    this.save();
    clearInterval(this.saver);
    clearInterval(this.timer);
    clearInterval(this.pinger);
    for (const link of [...this.links.values()]) link.close();
    this.links.clear();
    this.closeLan();
    this.sim = null;
  }

  closeLan() {
    this.lan?.close();
    this.lan?.closeAllConnections?.();
    try { this.udp?.close(); } catch { /* already closed */ }
    this.lan = this.udp = this.code = null;
  }

  // Lets friends on the same network in. Returns the code to give them.
  async openLan(want) {
    if (this.code) return this.code;
    const code = isCode(want) ? want : anyCode();
    this.lan = http.createServer((req, res) => { res.writeHead(404); res.end(); });
    this.lan.on('upgrade', (req, socket) => {
      socket.on('error', () => {});
      if (req.url !== '/play') return socket.destroy();
      this.connect(req, socket, { needCode: true });
    });
    this.lanPort = await listen(this.lan, LAN_PORT, this.door);
    this.udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.udp.on('error', () => {});
    // Friends' PCs shout "who has code 1234?" and we answer if it's us.
    this.udp.on('message', (data, from) => {
      if (data.length > 200 || this.blocked(from.address)) return;
      let q;
      try { q = JSON.parse(data.toString()); } catch { return; }
      if (q?.offduty !== 1 || q.code !== this.code) return;
      this.udp.send(JSON.stringify({ offduty: 1, code: this.code, port: this.lanPort }), from.port, from.address);
    });
    await new Promise((done) => {
      this.udp.once('error', done);
      this.udp.bind(this.discoveryPort, this.door, done);
    });
    this.code = code;
    return code;
  }

  // The old code stops working. People who are in already stay in.
  setCode(want) {
    if (!this.code) return null;
    this.code = isCode(want) ? want : anyCode();
    for (const link of this.links.values()) link.send(JSON.stringify({ t: 'code', code: this.code }));
    return this.code;
  }

  kick(id) {
    const link = this.links.get(id);
    if (!link || link.owner) return;
    this.sim.tell({ t: 'note', text: `${this.sim.players.get(id)?.name} got kicked out` });
    link.send(JSON.stringify({ t: 'kicked' }));
    link.close();
  }

  blocked(address) {
    const w = this.wrong.get(address);
    return !!w && w.count >= MAX_WRONG_CODES && Date.now() < w.until;
  }

  wrongCode(address) {
    const w = this.wrong.get(address);
    const count = w && Date.now() < w.until ? w.count + 1 : 1;
    if (this.wrong.size > 1000) this.wrong.clear();
    this.wrong.set(address, { count, until: Date.now() + 60000 });
  }

  // With `online` it's a friend from somewhere else. The meeting point counts their wrong codes
  connect(req, socket, { needCode, online = false }) {
    const address = online ? 'online' : req.socket.remoteAddress;
    if (online && !this.code) return socket.destroy();
    if (!this.sim || (needCode && this.blocked(address))) return socket.destroy();
    const link = acceptSocket(req, socket);
    if (!link) return;
    let id = null;
    link.owner = !needCode;
    const mayAsk = limit(MESSAGES), mayTalk = limit(VOICE.rate);
    const refuse = (why) => { link.send(JSON.stringify({ t: 'no', why })); link.close(); };
    const late = setTimeout(() => { if (!id) link.close(); }, 5000);
    link.onbytes = (sound) => { if (id && sound.length && sound.length <= VOICE.most && mayTalk()) this.passOn(id, sound); };
    link.onmessage = (m) => {
      if (!mayAsk()) return;
      if (id && link.owner && m?.t === 'kick') return this.kick(m.id);
      if (id) return this.sim?.input(id, m);
      if (m?.t !== 'hello') return link.close();
      if (needCode && m.code !== this.code) {
        if (!online) this.wrongCode(address);
        return refuse('Wrong code');
      }
      if (m.net !== NET) return refuse(m.net > NET ? 'Your friend needs to get the newest Off Duty first' : 'You need the newest Off Duty to join that game');
      // The player id is only known after joining, so hold the first messages until then.
      const waiting = [];
      const real = this.sim.send;
      this.sim.send = (to, msg) => (this.links.has(to) ? real(to, msg) : waiting.push(msg));
      try { id = this.sim.addPlayer(m.name, !needCode); } finally { this.sim.send = real; }
      if (!id) return refuse('That game is full');
      this.links.set(id, link);
      for (const msg of waiting) link.send(JSON.stringify(msg.t === 'welcome' ? { ...msg, owner: link.owner } : msg));
    };
    link.onclose = () => {
      clearTimeout(late);
      if (!id) return;
      this.links.delete(id);
      this.sim?.removePlayer(id);
    };
  }
}

const isCode = (code) => typeof code === 'string' && /^\d{4}$/.test(code);
const anyCode = () => String(randomInt(0, 10000)).padStart(4, '0');

export function listen(server, port, address) {
  return new Promise((resolve, reject) => {
    const tryPort = (p) => {
      const fail = (e) => {
        server.off('listening', ok);
        if (e.code === 'EADDRINUSE' && p !== 0) tryPort(p < port + 10 ? p + 1 : 0);
        else reject(e);
      };
      const ok = () => { server.off('error', fail); resolve(server.address().port); };
      server.once('error', fail);
      server.once('listening', ok);
      server.listen(p, address);
    };
    tryPort(port);
  });
}

// Asks the local network who is hosting the game with this code.
export function findGame(code, { discoveryPort = DISCOVERY_PORT, wait = 2500, targets } = {}) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    const ask = Buffer.from(JSON.stringify({ offduty: 1, code }));
    let timer, again;
    const finish = (found) => {
      clearTimeout(timer);
      clearInterval(again);
      try { sock.close(); } catch { /* already closed */ }
      resolve(found);
    };
    sock.on('error', () => finish(null));
    sock.on('message', (data, from) => {
      try {
        const a = JSON.parse(data.toString());
        if (a.offduty === 1 && a.code === code && Number.isInteger(a.port) && a.port > 0 && a.port < 65536) {
          finish({ host: from.address, port: a.port });
        }
      } catch { /* not for us */ }
    });
    sock.bind(0, () => {
      sock.setBroadcast(true);
      const shout = () => {
        for (const to of targets || broadcastAddresses()) sock.send(ask, discoveryPort, to, () => {});
      };
      shout();
      again = setInterval(shout, 500);
      timer = setTimeout(() => finish(null), wait);
    });
  });
}

function broadcastAddresses() {
  const out = new Set(['127.0.0.1', '255.255.255.255']);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list) {
      if (n.family !== 'IPv4' || n.internal) continue;
      const ip = n.address.split('.').map(Number), mask = n.netmask.split('.').map(Number);
      out.add(ip.map((b, i) => (b & mask[i]) | (~mask[i] & 255)).join('.'));
    }
  }
  return out;
}
