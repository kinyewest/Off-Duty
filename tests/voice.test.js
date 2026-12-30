// Voice chat: who hears who, how the host passes it on, and how it comes out in one piece.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { Game } from '../server/host.js';
import { NET, VOICE } from '../shared/config.js';
import { HIDEOUTS } from '../shared/town.js';
import { Gate, Queue, RATE, loudness } from '../client/flow.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STREET = 29, FAR = STREET - VOICE.reach - 5;
function setup() {
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: false });
  const [a, b] = ['Ann', 'Ben'].map((n) => sim.players.get(sim.addPlayer(n)));
  const mic = (p, how) => sim.input(p.id, { t: 'mic', how });
  Object.assign(a, { x: 0, z: STREET }); Object.assign(b, { x: 5, z: STREET });
  return { sim, a, b, mic, hears: () => sim.hearers(a.id) };
}
const lose = (p) => { p.inv = p.inv.map((i) => (i?.type === 'walkie' ? null : i)); };

test('people close by hear you talk, and people far away don\'t', () => {
  const { a, b, mic, hears } = setup();
  assert.deepEqual(hears(), [], 'not talking');
  mic(a, 1);
  assert.deepEqual(hears(), [[b.id, VOICE.near]]);
  b.z = FAR;
  assert.deepEqual(hears(), []);
  mic(a, 0);
  assert.deepEqual(hears(), []);
});

test('the walkie-talkie works everywhere, if you both have one', () => {
  const { sim, a, b, mic, hears } = setup();
  mic(a, 2);
  assert.deepEqual(hears(), [[b.id, VOICE.near | VOICE.radio]]);
  assert.equal(sim.pose(a), 'radio');
  b.z = FAR;
  assert.deepEqual(hears(), [[b.id, VOICE.radio]]);
  const mine = b.inv;
  lose(b);
  assert.deepEqual(hears(), []);
  b.inv = mine;
  lose(a);
  assert.deepEqual(hears(), []);
  assert.notEqual(sim.pose(a), 'radio');
});

test('no walkie-talkie while you\'re tased or in cuffs, and the dead don\'t talk', () => {
  const { sim, a, b, mic, hears } = setup();
  mic(a, 2);
  a.stun = sim.t + 2;
  assert.deepEqual(hears(), [[b.id, VOICE.near]], 'you can still scream');
  a.stun = 0;
  a.heldBy = b.id;
  assert.deepEqual(hears(), [[b.id, VOICE.near]]);
  a.heldBy = 0;
  a.dead = sim.t;
  assert.deepEqual(hears(), []);
});

test('you can\'t shoot with a walkie-talkie in your hand', () => {
  const { sim, a, mic } = setup();
  mic(a, 2);
  const { ammo } = a.inv[0];
  sim.input(a.id, { t: 'fire', d: [0, 0, -1] });
  assert.equal(a.inv[0].ammo, ammo);
  mic(a, 0);
  sim.input(a.id, { t: 'fire', d: [0, 0, -1] });
  assert.equal(a.inv[0].ammo, ammo - 1);
});

test('two hideouts next to each other don\'t share a wall', () => {
  const { a, b, mic, hears } = setup(), middle = ({ room: r }) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });
  Object.assign(a, middle(HIDEOUTS[0])); Object.assign(b, middle(HIDEOUTS[1]));
  mic(a, 1);
  assert.deepEqual(hears(), []);
  Object.assign(b, middle(HIDEOUTS[0]));
  assert.equal(hears().length, 1);
});

test('nonsense from a player\'s microphone is nothing', () => {
  const { a, mic, hears } = setup();
  for (const how of [3, -1, '2', null, {}, NaN]) { mic(a, how); assert.deepEqual(hears(), []); }
});

test('the host passes your voice on, and nothing too big or too much', async () => {
  const game = new Game({ discoveryPort: 47924 });
  game.start();
  try {
    const code = await game.openLan();
    const join = (name) => new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${game.lanPort}/play`), heard = [];
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => { ws.send(new Uint8Array([1, 2, 3])); ws.send(JSON.stringify({ t: 'hello', net: NET, name, code })); };
      ws.onmessage = (e) => { if (typeof e.data !== 'string') heard.push(Buffer.from(e.data)); else if (e.data.includes('"welcome"')) resolve({ ws, heard, id: JSON.parse(e.data).id }); };
    });
    const a = await join('Ann'), b = await join('Ben');
    a.ws.send(new Uint8Array([9])); // not talking yet
    a.ws.send(JSON.stringify({ t: 'mic', how: 2 }));
    a.ws.send(new Uint8Array([7, 8, 9]));
    a.ws.send(new Uint8Array(VOICE.most + 1));
    await wait(200);
    assert.deepEqual(a.heard, [], 'you don\'t hear yourself');
    assert.equal(b.heard.length, 1);
    assert.equal(b.heard[0].readUInt32LE(0), a.id);
    assert.deepEqual([...b.heard[0].subarray(4)], [VOICE.near | VOICE.radio, 7, 8, 9]);
    for (let i = 0; i < 500; i++) a.ws.send(new Uint8Array([1]));
    await wait(300);
    assert.ok(b.heard.length < 120, `${b.heard.length} got through`);
    a.ws.close(); b.ws.close();
  } finally { game.stop(); }
});

// ---- Sound --------------------------------------------------------------------------------------
const SIZE = VOICE.piece * RATE;
const tone = (n) => Float32Array.from({ length: n * SIZE }, (_, i) => Math.sin(i * 0.02) * 0.5);
// Sends pieces every 20 ms, each one late by late(i) ms, and returns what comes out
function listen(sound, late) {
  const q = new Queue(), out = [], block = new Float32Array(128), n = sound.length / SIZE;
  let next = 0, due = late(0), dry = 0;
  for (let t = 0; t < n * 20 + 1000; t += (128 / RATE) * 1000) {
    while (next < n && due <= t) { q.push(sound.subarray(next * SIZE, ++next * SIZE)); due = Math.max(due, next * 20 + late(next)); }
    const was = q.playing;
    q.pull(block);
    out.push(...block);
    if (was && !q.playing && next < n) dry++;
  }
  return { out, dry, q };
}

test('voices come out whole, even when the Wi-Fi is bumpy', () => {
  const sound = tone(100);
  for (const late of [() => 0, (i) => (i * 37) % 40]) {
    const { out, dry } = listen(sound, late), first = out.findIndex((v) => v !== 0);
    assert.equal(dry, 0);
    assert.ok(first > 0 && first < RATE * 0.12, 'and not too late');
    for (let i = 200; i < sound.length; i += 97) assert.ok(Math.abs(out[first - 1 + i] - sound[i]) < 1e-3, `sample ${i}`);
  }
});

test('after a hiccup it waits a bit longer, and catches up without clicks', () => {
  const { out, dry, q } = listen(tone(400), (i) => (i >= 50 && i < 60 ? 200 - (i - 50) * 20 : 0));
  assert.equal(dry, 1);
  assert.ok(q.wait > 0.06 * RATE);
  const end = out.findLastIndex((v) => Math.abs(v) > 1e-3);
  assert.ok(end < RATE * 8.15, 'caught up by the end');
  let jump = 0;
  for (let i = 1; i < out.length; i++) jump = Math.max(jump, Math.abs(out[i] - out[i - 1]));
  assert.ok(jump < 0.06, `jumped ${jump}`);
});

test('a very short word still gets played', () => {
  assert.ok(listen(tone(1), () => 0).out.filter((v) => v !== 0).length >= SIZE - 2);
});

test('"Always on" hears you, but not your fan', () => {
  const gate = new Gate(), fan = -45;
  let open = 0;
  for (let i = 0; i < 400; i++) open += gate.hear(fan + (i % 3));
  assert.equal(open, 0);
  for (let i = 0; i < 10; i++) open += gate.hear(-20);
  assert.ok(open >= 7);
  let after = 0;
  while (gate.hear(fan)) after++;
  assert.ok(after > 10 && after < 40, 'a pause doesn\'t cut you off');
  assert.ok(loudness(new Float32Array(SIZE)) < -80);
});
