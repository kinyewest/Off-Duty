// Plays two real connections against a real host, on this PC only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, findGame } from '../server/host.js';
import { NET } from '../shared/config.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function join(port, hello) {
  return new Promise((resolve) => {
    const got = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}/play`);
    const done = () => resolve({ ws, got, send: (m) => ws.send(JSON.stringify(m)), last: (t) => got.filter((m) => m.t === t).at(-1) });
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', net: NET, ...hello }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); got.push(m); if (m.t === 'welcome' || m.t === 'no') done(); };
    ws.onclose = done;
    ws.onerror = () => {};
  });
}

test('host with a code, find it, join it, see each other, leave', async () => {
  const game = new Game({ discoveryPort: 47921 });
  game.start();
  try {
    const code = await game.openLan();
    assert.match(code, /^\d{4}$/);
    const where = { discoveryPort: 47921, targets: ['127.0.0.1'], wait: 1500 };
    const found = await findGame(code, where);
    assert.equal(found.port, game.lanPort);
    const wrong = code === '0000' ? '0001' : '0000';
    assert.equal(await findGame(wrong, { ...where, wait: 400 }), null);

    const bad = await join(found.port, { name: 'Sneaky', code: wrong });
    assert.equal(bad.last('no').why, 'Wrong code');
    assert.equal(game.sim.players.size, 0);

    const a = await join(found.port, { name: 'Ann', code });
    const b = await join(found.port, { name: 'Bo', code });
    await wait(300);
    assert.deepEqual(a.last('roster').players.map((p) => p.name), ['Ann', 'Bo']);
    const bid = b.last('welcome').id;
    const tp = b.last('tp');
    b.send({ t: 'move', n: tp.n, x: tp.x + 0.5, y: tp.y, z: tp.z, yaw: 1, pitch: 0 });
    await wait(250);
    const seen = a.last('snap').people.find((p) => p[0] === bid);
    assert.equal(seen[1], Math.round((tp.x + 0.5) * 100) / 100);
    b.ws.close();
    await wait(250);
    assert.deepEqual(a.last('roster').players.map((p) => p.name), ['Ann']);
    a.ws.close();
  } finally { game.stop(); }
});

test('players with an older version hear why they can\'t join', async () => {
  const game = new Game({ discoveryPort: 47923 });
  game.start();
  try {
    const code = await game.openLan();
    const old = await join(game.lanPort, { name: 'Old', code, net: undefined }), newer = await join(game.lanPort, { name: 'New', code, net: NET + 1 });
    assert.match(old.last('no').why, /You need the newest/);
    assert.match(newer.last('no').why, /Your friend needs/);
    assert.equal(game.sim.players.size, 0);
  } finally { game.stop(); }
});

test('guessing codes gets you locked out', async () => {
  const game = new Game({ discoveryPort: 47922 });
  game.start();
  try {
    const code = await game.openLan();
    const wrong = code === '0000' ? '0001' : '0000';
    for (let i = 0; i < 5; i++) await join(game.lanPort, { name: 'x', code: wrong });
    const locked = await join(game.lanPort, { name: 'x', code });
    assert.equal(locked.last('welcome'), undefined);
  } finally { game.stop(); }
});
