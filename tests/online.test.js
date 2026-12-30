// Playing with friends somewhere else: the meeting point, and how they get into the host's game.
// The direct line between two PCs (client/online.js) needs a real browser, so that isn't in here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Meeting, LIMITS, MEET } from '../online/meet.js';
import { runMeeting } from '../scripts/meet.js';
import { Game } from '../server/host.js';
import { NET } from '../shared/config.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function room(options) {
  const all = new Set(), box = { t: 0 };
  const meeting = new Meeting({ sockets: () => [...all], ice: ['ice'], now: () => box.t, ...options });
  const come = (first, ip = '1.1.1.1') => {
    const s = { data: {}, ip, got: [], open: true, send: (m) => s.got.push(m), close: () => { if (!s.open) return; s.open = false; all.delete(s); meeting.closed(s); } };
    s.say = (m) => meeting.message(s, typeof m === 'string' ? m : JSON.stringify(m));
    s.last = () => s.got.at(-1);
    all.add(s);
    if (first) s.say({ v: MEET, ...first });
    return s;
  };
  return Object.assign(box, { come, all, meeting });
}
const wrongOf = (code) => (code === '0000' ? '0001' : '0000');

test('a friend with the code finds the host, and they can talk', () => {
  const r = room(), host = r.come({ t: 'host' }), { code } = host.last();
  assert.match(code, /^\d{4}$/);
  const guest = r.come({ t: 'join', code }, '2.2.2.2'), other = r.come({ t: 'join', code }, '3.3.3.3');
  assert.deepEqual(guest.last(), { t: 'found', ice: ['ice'] });
  const [a, b] = host.got.filter((m) => m.t === 'knock').map((m) => m.id);
  guest.say({ t: 'to', data: 'hi' });
  assert.deepEqual(host.last(), { t: 'from', id: a, data: 'hi' });
  host.say({ t: 'to', id: b, data: 'yo' });
  assert.deepEqual(other.last(), { t: 'from', data: 'yo' });
  assert.equal(guest.last().t, 'found', 'only the one it was for');
});

test('one host can\'t talk to somebody else\'s guests', () => {
  const r = room(), host = r.come({ t: 'host' }), bad = r.come({ t: 'host' }, '6.6.6.6');
  const guest = r.come({ t: 'join', code: host.last().code });
  bad.say({ t: 'to', id: host.last().id, data: 'come to my game' });
  assert.equal(guest.last().t, 'found');
});

test('guessing codes gets you locked out, also when the meeting point took a nap', () => {
  let kept;
  const r = room({ keep: (w) => { kept = w; } }), { code } = r.come({ t: 'host' }).last();
  for (let i = 0; i < LIMITS.wrong; i++) { const g = r.come({ t: 'join', code: wrongOf(code) }, '6.6.6.6'); assert.equal(g.last().why, 'code'); assert.equal(g.open, false); }
  assert.equal(r.come({ t: 'join', code }, '6.6.6.6').last().why, 'wait');
  assert.equal(r.come({ t: 'join', code }, '2.2.2.2').last().t, 'found', 'everybody else can still join');
  const again = room({ wrong: JSON.parse(JSON.stringify(kept)) });
  assert.equal(again.come({ t: 'join', code: '1234' }, '6.6.6.6').last().why, 'wait');
  r.t = LIMITS.forget + 1;
  assert.equal(r.come({ t: 'join', code }, '6.6.6.6').last().t, 'found');
});

test('you get your own code back after losing the connection, but nobody else does', () => {
  const r = room(), host = r.come({ t: 'host' }), { code, key } = host.last();
  const thief = r.come({ t: 'host', want: code, key: 'nope' }, '6.6.6.6');
  assert.notEqual(thief.last().code, code);
  assert.equal(host.open, true);
  const back = r.come({ t: 'host', want: code, key });
  assert.equal(back.last().code, code);
  assert.equal(host.open, false);
  back.close();
  assert.equal(r.come({ t: 'host', want: code }).last().code, code, 'nobody has it anymore');
});

test('a new code makes the old one useless', () => {
  const r = room(), host = r.come({ t: 'host' }), { code } = host.last();
  host.say({ t: 'new' });
  const now = host.last().code;
  assert.notEqual(now, code);
  assert.equal(r.come({ t: 'join', code }).last().why, 'code');
  assert.equal(r.come({ t: 'join', code: now }).last().t, 'found');
});

test('nonsense, old versions and too much of anything get you out', () => {
  const r = room(), host = r.come({ t: 'host' }), { code } = host.last();
  for (const bad of ['', 'x', 'null', '5', '[]', '{}', 'x'.repeat(LIMITS.message + 1)]) { const s = r.come(null, '6.6.6.6'); s.say(bad); assert.equal(s.open, false, bad.slice(0, 9)); }
  const old = r.come(null); old.say({ t: 'join', code, v: MEET - 1 }); assert.equal(old.last().why, 'old');
  for (const code of [null, 1234, {}, '12345']) assert.equal(r.come({ t: 'join', code }, `9.9.9.${typeof code}`).last().why, 'code');
  const chatty = r.come({ t: 'join', code });
  for (let i = 0; i <= LIMITS.relays; i++) chatty.say({ t: 'to', data: i });
  assert.equal(chatty.open, false);
  for (let i = 0; i < LIMITS.guests; i++) r.come({ t: 'join', code });
  assert.equal(r.come({ t: 'join', code }).last().why, 'full');
  for (let i = 0; i < LIMITS.perIp; i++) r.come({ t: 'host' }, '7.7.7.7');
  assert.equal(r.come({ t: 'host' }, '7.7.7.7').last().why, 'full');
});

test('the meeting point works over real connections too', async () => {
  const m = await runMeeting();
  try {
    const come = (first) => new Promise((done) => { const ws = new WebSocket(m.address), got = []; ws.onopen = () => ws.send(JSON.stringify({ v: MEET, ...first })); ws.onmessage = (e) => { got.push(e.data); if (got.length === 1) done({ ws, got }); }; });
    const host = await come({ t: 'host' }), { code } = JSON.parse(host.got[0]);
    host.ws.send('ping');
    const guest = await come({ t: 'join', code }), long = 'x'.repeat(9000);
    guest.ws.send(JSON.stringify({ t: 'to', data: long }));
    await wait(150);
    assert.equal(host.got[1], 'pong');
    assert.equal(JSON.parse(host.got.at(-1)).data, long);
  } finally { m.stop(); }
});

// What Cloudflare gives us, pretended. It forgets everything except what's written on the connections and in storage.
test('the Cloudflare version survives falling asleep', async () => {
  const fs = await import('node:fs'), text = fs.readFileSync(new URL('../online/worker.js', import.meta.url), 'utf8')
    .replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }')
    .replace("'./meet.js'", `'${new URL('../online/meet.js', import.meta.url)}'`);
  globalThis.WebSocketRequestResponsePair = class {};
  const { Lobby } = await import(`data:text/javascript,${encodeURIComponent(text)}`), sockets = [], disk = new Map(), env = { ICE: '[{"urls":"stun:x"}]' };
  let ready;
  const ctx = { setWebSocketAutoResponse() {}, blockConcurrencyWhile: (f) => { ready = f(); }, getWebSockets: () => sockets, storage: { get: async (k) => disk.get(k), put: async (k, v) => disk.set(k, structuredClone(v)) } };
  const wake = async () => { const l = new Lobby(ctx, env); await ready; return l; };
  const come = () => { let note = { ip: '1.1.1.1', data: {} }; const ws = { readyState: 1, got: [], serializeAttachment: (n) => { note = structuredClone(n); }, deserializeAttachment: () => structuredClone(note), send: (t) => ws.got.push(JSON.parse(t)), close: () => { ws.readyState = 3; } }; sockets.push(ws); return ws; };
  const host = come(), guest = come();
  (await wake()).webSocketMessage(host, JSON.stringify({ v: MEET, t: 'host' }));
  const { code, ice } = host.got[0];
  assert.deepEqual(ice, [{ urls: 'stun:x' }]);
  (await wake()).webSocketMessage(guest, JSON.stringify({ v: MEET, t: 'join', code }));
  (await wake()).webSocketMessage(guest, JSON.stringify({ t: 'to', data: 1 }));
  (await wake()).webSocketMessage(host, JSON.stringify({ t: 'to', id: host.got[1].id, data: 2 }));
  assert.equal(host.got.at(-1).data, 1);
  assert.equal(guest.got.at(-1).data, 2);
  for (let i = 0; i < LIMITS.wrong; i++) (await wake()).webSocketMessage(come(), JSON.stringify({ v: MEET, t: 'join', code: wrongOf(code) }));
  const late = come(); (await wake()).webSocketMessage(late, JSON.stringify({ v: MEET, t: 'join', code }));
  assert.equal(late.got[0].why, 'wait');
  host.readyState = 3; (await wake()).webSocketClose(host);
  assert.equal(guest.readyState, 3, 'the host is gone, so nobody is waiting for you');
});

// ---- The host's side ------------------------------------------------------------------------------
test('only the host can kick, and kicked friends need the new code', async () => {
  const http = await import('node:http'), game = new Game({ discoveryPort: 47925 }), door = http.createServer();
  door.on('upgrade', (req, socket) => { const online = req.url === '/friend'; game.connect(req, socket, { needCode: online, online }); });
  await new Promise((r) => door.listen(0, '127.0.0.1', r));
  const come = (path, name, code) => new Promise((done) => {
    const ws = new WebSocket(`ws://127.0.0.1:${door.address().port}${path}`), p = { ws, got: [], send: (m) => ws.send(JSON.stringify(m)), last: (t) => p.got.filter((m) => m.t === t).at(-1) };
    ws.onopen = () => p.send({ t: 'hello', net: NET, name, code });
    ws.onmessage = (e) => { const m = JSON.parse(e.data); p.got.push(m); if (m.t === 'welcome' || m.t === 'no') done(p); };
    ws.onclose = () => { p.gone = true; done(p); };
  });
  game.start();
  try {
    assert.equal((await come('/friend', 'Early', '1234')).gone, true, 'not hosting yet');
    assert.equal(await game.openLan('0420'), '0420');
    const ann = await come('/play', 'Ann'), bo = await come('/friend', 'Bo', '0420'), cy = await come('/friend', 'Cy', '0420');
    assert.equal(ann.last('welcome').owner, true);
    assert.equal(bo.last('welcome').owner, false);
    bo.send({ t: 'kick', id: cy.last('welcome').id });
    bo.send({ t: 'kick', id: ann.last('welcome').id });
    ann.send({ t: 'kick', id: ann.last('welcome').id });
    await wait(150);
    assert.equal(game.sim.players.size, 3);
    ann.send({ t: 'kick', id: bo.last('welcome').id });
    ann.send({ t: 'kick', id: 'nobody' });
    await wait(150);
    assert.ok(bo.last('kicked') && bo.gone);
    assert.equal(game.sim.players.size, 2);
    const code = game.setCode('nonsense');
    assert.match(code, /^\d{4}$/);
    game.setCode('5555');
    await wait(50);
    assert.equal(cy.last('code').code, '5555');
    for (let i = 0; i < 7; i++) assert.equal((await come('/friend', 'Bo', '0420')).last('no').why, 'Wrong code');
    assert.ok((await come('/friend', 'Bo', '5555')).last('welcome'), 'one friend\'s mistakes don\'t lock out the others');
  } finally { game.stop(); door.close(); door.closeAllConnections(); }
});
