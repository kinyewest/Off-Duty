// The meeting point: where a friend with a 4-digit code finds the PC that hosts the game. It introduces the two, and
// after that they talk to each other directly. The game itself never comes through here, and nothing gets kept.
// This file is only the rules. online/worker.js runs them on Cloudflare, scripts/meet.js on your own PC.
//
// A socket here is { data, ip, send(message), close() }. `data` is what we know about it, and is all we remember.
//   host  -> { t: 'host', want?, key? }   <- { t: 'code', code, key, ice }
//         -> { t: 'new' }                 <- the same, with another code
//         <- { t: 'knock', id }, { t: 'from', id, data }    -> { t: 'to', id, data }
//   guest -> { t: 'join', code }          <- { t: 'found', ice }, { t: 'from', data }    -> { t: 'to', data }
//   both  <- { t: 'no', why: 'code' | 'wait' | 'full' | 'old' }
export const MEET = 1; // goes up when older games can't use this anymore
export const LIMITS = {
  message: 12000, // characters
  hosts: 4000, // of the 10,000 codes, so most guesses stay wrong
  perIp: 6, // games hosted from one address
  guests: 12, // people at one host's door at the same time
  relays: 80, // messages one guest may send. It takes about 10
  wrong: 8, // wrong codes from one address...
  forget: 15 * 60e3, // ...in this many ms
};
const number = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

export class Meeting {
  // `sockets()` lists everybody who's connected, and `ice` is what their PCs use to find out their own address
  constructor({ sockets, ice = [], wrong = [], keep = () => {}, now = Date.now }) {
    Object.assign(this, { sockets, ice, keep, now, wrong: new Map(wrong) });
  }

  host(code) { return this.sockets().find((s) => s.data.is === 'host' && s.data.code === code); }
  guest(id) { return this.sockets().find((s) => s.data.is === 'guest' && s.data.id === id); }

  locked(ip) {
    const w = this.wrong.get(ip);
    return !!w && w[0] >= LIMITS.wrong && this.now() < w[1];
  }
  guessed(ip) {
    const t = this.now(), w = this.wrong.get(ip);
    for (const [who, [, until]] of this.wrong) if (until < t) this.wrong.delete(who);
    this.wrong.set(ip, w && t < w[1] ? [w[0] + 1, w[1]] : [1, t + LIMITS.forget]);
    this.keep([...this.wrong]);
  }

  refuse(s, why) { s.send({ t: 'no', why }); s.close(); }

  message(s, text) {
    let m;
    try { m = typeof text === 'string' && text.length <= LIMITS.message ? JSON.parse(text) : null; } catch { /* nonsense */ }
    if (!m || typeof m !== 'object') return s.close();
    const { is } = s.data;
    if (!is) {
      if (m.v !== MEET) return this.refuse(s, 'old');
      if (m.t === 'host') return this.open(s, m);
      if (m.t === 'join') return this.knock(s, m);
      return s.close();
    }
    if (is === 'host' && m.t === 'new') return this.give(s, this.freeCode());
    if (m.t !== 'to') return s.close();
    if (is === 'host') { const g = this.guest(m.id); if (g?.data.host === s.data.key) g.send({ t: 'from', data: m.data }); return; }
    if (s.data.sent >= LIMITS.relays) return s.close();
    s.data = { ...s.data, sent: s.data.sent + 1 };
    this.sockets().find((h) => h.data.is === 'host' && h.data.key === s.data.host)?.send({ t: 'from', id: s.data.id, data: m.data });
  }

  freeCode() {
    const taken = new Set(this.sockets().filter((s) => s.data.is === 'host').map((s) => s.data.code));
    for (;;) { const code = String(number(10000)).padStart(4, '0'); if (!taken.has(code)) return code; }
  }

  open(s, { want, key }) {
    // Back after losing the connection? Then you get your own code again, even if we didn't notice yet that you were gone.
    const good = typeof want === 'string' && /^\d{4}$/.test(want), old = good && this.host(want);
    const mine = !!old && typeof key === 'string' && old.data.key === key;
    if (mine) { old.data = {}; old.close(); }
    const hosts = this.sockets().filter((o) => o.data.is === 'host');
    if (hosts.length >= LIMITS.hosts || hosts.filter((o) => o.ip === s.ip).length >= LIMITS.perIp) return this.refuse(s, 'full');
    s.data = { is: 'host', key: crypto.randomUUID() };
    this.give(s, good && (mine || !old) ? want : this.freeCode());
  }
  give(s, code) {
    s.data = { ...s.data, code };
    s.send({ t: 'code', code, key: s.data.key, ice: this.ice });
  }

  knock(s, { code }) {
    if (this.locked(s.ip)) return this.refuse(s, 'wait');
    const host = typeof code === 'string' ? this.host(code) : null;
    if (!host) { this.guessed(s.ip); return this.refuse(s, 'code'); }
    if (this.sockets().filter((g) => g.data.is === 'guest' && g.data.host === host.data.key).length >= LIMITS.guests) return this.refuse(s, 'full');
    s.data = { is: 'guest', id: crypto.randomUUID(), host: host.data.key, sent: 0 };
    s.send({ t: 'found', ice: this.ice });
    host.send({ t: 'knock', id: s.data.id });
  }

  closed(s) {
    const { is, key } = s.data;
    s.data = {};
    if (is === 'host') for (const g of this.sockets()) if (g.data.is === 'guest' && g.data.host === key) g.close();
  }
}
