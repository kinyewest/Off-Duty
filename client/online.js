// Playing with friends who aren't on your Wi-Fi. The two PCs meet at the meeting point (online/meet.js) with the 4-digit
// code, and then talk straight to each other. The host's window hands everything a friend says to the game, and back.
//
// There are two lines between them. On the sure one everything arrives, in order. On the loose one things can get lost
// or arrive late, and then we skip them: that's for where everybody is and what they say, where only the newest counts.
const MEET = 1, HELLO = 6000, CONNECT = 20000;

// ---- The loose line: [what it is][number, 4 bytes][the rest] --------------------------------
const SNAP = 1, ME = 2, VOICE = 3, MOVE = 4, DRIVE = 5;
const START = [['{"t":"snap"', SNAP], ['{"t":"me"', ME], ['{"t":"move"', MOVE], ['{"t":"drive"', DRIVE]];
const kindOf = (text) => START.find(([s]) => text.startsWith(s))?.[1] || 0;
const words = new TextEncoder(), read = new TextDecoder();
const through = async (bytes, machine) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(machine)).arrayBuffer());
let packed = { text: '', bytes: null }; // everybody gets the same city, so it only needs squeezing once
function pack(text) {
  if (packed.text !== text) packed = { text, bytes: through(words.encode(text), new CompressionStream('deflate-raw')) };
  return packed.bytes;
}

// One friend, and the two lines to them. `heard` gets text or an ArrayBuffer, like from a WebSocket.
class Wire {
  constructor(ice, { signal, heard, open, closed }) {
    Object.assign(this, { heard, onopen: open, onclosed: closed, sent: 0, slow: 0, last: {}, opened: false, over: false });
    this.pc = new RTCPeerConnection({ iceServers: ice });
    this.sure = this.pc.createDataChannel('sure', { negotiated: true, id: 0 });
    this.loose = this.pc.createDataChannel('loose', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    for (const line of [this.sure, this.loose]) {
      line.binaryType = 'arraybuffer';
      line.onopen = () => { if (!this.opened && this.sure.readyState === 'open' && this.loose.readyState === 'open') { this.opened = true; clearTimeout(this.late); this.onopen(); } };
      line.onclose = () => this.close();
    }
    this.sure.onmessage = ({ data }) => { if (typeof data === 'string') this.heard(data); };
    this.loose.onmessage = ({ data }) => { if (typeof data !== 'string') this.unpack(data).catch(() => {}); };
    this.pc.onicecandidate = ({ candidate }) => { if (candidate) signal({ ice: candidate.toJSON() }); };
    // Bad internet gets a few seconds to come back
    this.pc.onconnectionstatechange = () => {
      const { connectionState: is } = this.pc;
      clearTimeout(this.lost);
      if (is === 'failed') this.close();
      if (is === 'disconnected') this.lost = setTimeout(() => this.close(), 8000);
    };
    this.signal = signal;
    this.early = []; // addresses that came in before the hello did
    this.late = setTimeout(() => this.close(), CONNECT);
  }

  async call() {
    await this.pc.setLocalDescription();
    this.signal({ sdp: this.pc.localDescription.toJSON() });
  }
  // What the other side said through the meeting point. One thing at a time
  hear(data) { this.busy = (this.busy || Promise.resolve()).then(() => this.take(data)).catch(() => this.close()); }
  async take(data) {
    if (this.over) return;
    if (data?.sdp) {
      await this.pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') await this.call();
      for (const ice of this.early.splice(0)) await this.pc.addIceCandidate(ice).catch(() => {});
    } else if (data?.ice) {
      if (this.pc.remoteDescription) await this.pc.addIceCandidate(data.ice).catch(() => {});
      else if (this.early.length < 40) this.early.push(data.ice);
    }
  }

  send(data) {
    if (this.over || !this.opened) return;
    try {
      if (typeof data !== 'string') return this.put(VOICE, new Uint8Array(data));
      const kind = kindOf(data);
      if (!kind) return this.sure.send(data);
      if (kind !== SNAP) return this.put(kind, words.encode(data));
      const n = ++this.sent;
      pack(data).then((bytes) => this.put(kind, bytes, n)).catch(() => {});
    } catch { this.close(); }
  }
  put(kind, bytes, n = ++this.sent) {
    if (this.over || this.loose.readyState !== 'open') return;
    // If their internet can't keep up, skip some, and send the city half as often for a while. Waiting in line only
    // makes everything late.
    const line = this.loose.bufferedAmount;
    if (kind === SNAP) {
      if (line > 600) { this.slow = 200; return; }
      if (this.slow && this.slow-- % 2) return;
    } else if (line > 6000) return;
    const all = new Uint8Array(5 + bytes.length);
    all[0] = kind;
    new DataView(all.buffer).setUint32(1, n);
    all.set(bytes, 5);
    this.loose.send(all);
  }
  async unpack(data) {
    if (data.byteLength < 6 || data.byteLength > 65536) return;
    const view = new DataView(data), kind = view.getUint8(0), n = view.getUint32(1), body = new Uint8Array(data, 5);
    const old = () => n <= (this.last[kind] || 0) - (kind === SNAP ? 24 : 0); // the city from a moment ago still helps to move smoothly
    if (kind < SNAP || kind > DRIVE || old()) return;
    if (kind === VOICE) { this.last[kind] = n; return this.heard(data.slice(5)); }
    const text = read.decode(kind === SNAP ? await through(body, new DecompressionStream('deflate-raw')) : body);
    if (this.over || old() || kindOf(text) !== kind) return;
    this.last[kind] = Math.max(n, this.last[kind] || 0);
    this.heard(text);
  }
  get waiting() { return this.sure.bufferedAmount + this.loose.bufferedAmount; }

  close() {
    if (this.over) return;
    this.over = true;
    clearTimeout(this.late);
    clearTimeout(this.lost);
    this.pc.close();
    this.onclosed(this.opened);
  }
}

function meet(address, hello, heard, closed) {
  const ws = new WebSocket(address), say = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const late = setTimeout(() => ws.close(), HELLO), beat = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000);
  let over = false;
  const end = () => { if (over) return; over = true; clearTimeout(late); clearInterval(beat); closed(); };
  ws.onopen = () => say({ v: MEET, ...hello() });
  ws.onmessage = ({ data }) => { clearTimeout(late); if (data !== 'pong') heard(JSON.parse(data)); };
  ws.onclose = end;
  return { say, close: () => { ws.close(); end(); } }; // a line that went dead can take a minute to close
}

// ---- Hosting ----------------------------------------------------------------------------------
// Keeps your game findable until you call close(). `code(c)` hears which code you got, and again if it changes.
export function hostOnline(address, { code, trouble }) {
  const guests = new Map(); // id -> { wire, ws }
  let point = null, mine = '', key, ice = [], over = false, again, tries = 0;
  const drop = (id) => { const g = guests.get(id); guests.delete(id); g?.wire.close(); g?.ws?.close(); };
  const greet = (id) => {
    if (guests.size >= 16) return;
    const g = { ws: null, wire: null, held: [] };
    g.wire = new Wire(ice, {
      signal: (data) => point?.say({ t: 'to', id, data }),
      open: () => {
        // To the game this is just another friend
        const ws = g.ws = new WebSocket(`ws://${location.host}/friend`);
        ws.binaryType = 'arraybuffer';
        ws.onmessage = ({ data }) => g.wire.send(data);
        ws.onopen = () => { for (const m of g.held.splice(0)) ws.send(m); };
        ws.onclose = () => setTimeout(() => drop(id), 300); // let the last words get there first
      },
      heard: (data) => {
        const size = data.length ?? data.byteLength;
        if (size > 4000) return drop(id);
        if (g.ws?.readyState === 1) g.ws.send(data);
        else if (typeof data === 'string' && g.held.length < 20) g.held.push(data);
      },
      closed: () => drop(id),
    });
    guests.set(id, g);
  };
  const connect = () => {
    point = meet(address, () => ({ t: 'host', ...(mine && { want: mine, key }) }), (m) => {
      if (m.t === 'code') { ({ key, ice } = m); tries = 0; mine = m.code; code(mine); }
      if (m.t === 'knock') greet(m.id);
      if (m.t === 'from') guests.get(m.id)?.wire.hear(m.data);
      if (m.t === 'no') trouble(m.why);
    }, () => {
      if (over) return;
      if (!tries) trouble('lost');
      again = setTimeout(connect, Math.min(60000, 2000 * 2 ** tries++));
    });
  };
  connect();
  return {
    want(c) { mine = c; }, // the code to ask for if we didn't get one yet
    newCode() { point?.say({ t: 'new' }); },
    close() { over = true; clearTimeout(again); point.close(); for (const id of [...guests.keys()]) drop(id); },
    guests,
  };
}

// ---- Joining ----------------------------------------------------------------------------------
const WHY = {
  code: 'No game with that code.', wait: 'Too many wrong codes. Try again in 15 minutes.', full: 'That game has a line at the door. Try again in a bit.',
  old: 'You need the newest Off Duty to play online.', '': 'Can\'t reach the internet right now.',
};
// Gives back something that works like a WebSocket, once you're connected.
export function joinOnline(address, code) {
  return new Promise((resolve, reject) => {
    let wire = null, why = WHY[''], welcome = false;
    const line = {
      readyState: 1, onmessage: null, onclose: null, late: null,
      get bufferedAmount() { return wire.waiting; },
      send: (data) => wire.send(data),
      close: () => wire.close(),
    };
    const point = meet(address, () => ({ t: 'join', code }), (m) => {
      if (m.t === 'no') why = WHY[m.why] || WHY[''];
      if (m.t === 'from') wire?.hear(m.data);
      if (m.t !== 'found' || wire) return;
      why = 'Found your friend\'s game, but your internet and theirs won\'t connect to each other. Another network, like a phone hotspot, may work.';
      wire = new Wire(m.ice, {
        signal: (data) => point.say({ t: 'to', data }),
        open: () => { resolve(line); point.close(); },
        heard: (data) => {
          if (typeof data === 'string' && data.startsWith('{"t":"welcome"')) welcome = true;
          if (welcome || (typeof data === 'string' && !kindOf(data))) line.onmessage?.({ data }); // the city can get here before the hello does
        },
        closed: () => { line.readyState = 3; point.close(); reject(new Error(why)); line.onclose?.(); },
      });
      wire.call().catch(() => wire.close());
    }, () => { if (!wire) reject(new Error(why)); });
  });
}
