// A small WebSocket server: the live connection between each player and the host.
import { createHash } from 'node:crypto';

const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE = 4096; // players only ever send tiny messages

// Turns an HTTP "upgrade" request into a connection, or returns null if it isn't a valid one.
// `most` is the longest message we take, and with `text` you get messages just like they came in.
export function acceptSocket(req, socket, { most = MAX_MESSAGE, text = false } = {}) {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13') {
    socket.destroy();
    return null;
  }
  const accept = createHash('sha1').update(key + MAGIC).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  socket.setTimeout(0);
  return new Connection(socket, most, text);
}

class Connection {
  constructor(socket, most, text) {
    Object.assign(this, { socket, most, text });
    this.buf = Buffer.alloc(0);
    this.open = true;
    this.onmessage = () => {};
    this.onbytes = () => {}; // voices. Everything else is text
    this.onclose = () => {};
    this.lastHeard = Date.now();
    socket.on('data', (d) => this.read(d));
    socket.on('error', () => this.end());
    socket.on('close', () => this.end());
  }

  read(data) {
    if (!this.open) return;
    this.lastHeard = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, data]) : data;
    while (this.open && this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1];
      const op = b0 & 15;
      let len = b1 & 127, at = 2;
      if (len === 127) return this.close();
      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        at = 4;
      }
      // Browsers always mask and never need to split messages this small.
      if (!(b1 & 128) || !(b0 & 128) || len > this.most) return this.close();
      if (this.buf.length < at + 4 + len) return;
      const mask = this.buf.subarray(at, at + 4);
      const body = Buffer.from(this.buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < len; i++) body[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(at + 4 + len);
      if (op === 8) return this.close();
      if (op === 9) this.frame(10, body);
      if (op === 1 && this.text) this.onmessage(body.toString('utf8'));
      else if (op === 1) {
        let msg;
        try { msg = JSON.parse(body.toString('utf8')); } catch { return this.close(); }
        this.onmessage(msg);
      }
      if (op === 2) this.onbytes(body);
    }
  }

  frame(op, body) {
    if (!this.open || this.socket.destroyed) return;
    const n = body.length;
    const head = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (n >= 126) {
      head[0] = 128 | op;
      if (n < 65536) { head[1] = 126; head.writeUInt16BE(n, 2); }
      else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
    }
    this.socket.write(Buffer.concat([head, body]));
  }

  send(text) { this.frame(1, Buffer.from(text)); }
  sendBytes(bytes) { this.frame(2, bytes); }
  ping() { this.frame(9, Buffer.alloc(0)); }
  get backedUp() { return this.socket.writableLength > 512 * 1024; }
  get behind() { return this.socket.writableLength > 32 * 1024; } // too late for a voice, but not for the rest

  close() {
    if (!this.open) return;
    this.frame(8, Buffer.alloc(0));
    this.socket.end();
    this.end();
  }

  end() {
    if (!this.open) return;
    this.open = false;
    this.socket.destroySoon?.();
    this.onclose();
  }
}
