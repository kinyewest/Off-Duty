import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { COP_TYPES } from '../server/people.js';
import { CUFFS, JAIL, TALK, PLAYER, INVENTORY } from '../shared/config.js';
import { inCell, CELL, POLICE_DOOR } from '../shared/city.js';

const DT = 1 / 20, Z = 22.3;
function setup(players = 1) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, send: (id, m) => log.push({ to: id, ...m }) });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(`P${i + 1}`)));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const put = (c, x, z) => { Object.assign(c, { x, z, y: 0.12, history: [], path: null }); };
  const act = (p, t, o = {}) => sim.input(p.id, { t, ...o });
  const add = (kind, x, z = Z) => { const n = sim.addNpc(kind, { x, z }); put(n, x, z); return n; };
  const hold = (p, type) => { const i = p.inv.findIndex((s) => s?.type === type); if (i > 2) act(p, 'swap', { a: 0, b: i }); act(p, 'select', { slot: i > 2 ? 0 : i }); };
  const count = (p, type) => p.inv.filter((i) => i?.type === type).length;
  const cuff = (p, c, wrists) => { hold(p, 'cuffs'); act(p, 'use', { id: c.id }); for (let i = 0; i < wrists; i++) { run(0.3); act(p, 'latch'); } if (wrists < 2) act(p, 'cuffDone'); };
  const cuffsAround = () => sim.cuffs.size + [...sim.items.values()].filter((i) => i.item.type === 'cuffs').length + ps.reduce((n, p) => n + count(p, 'cuffs'), 0);
  const answer = (p, type) => { const i = p.talk.options.findIndex((o) => o.type === type); assert.ok(i >= 0, `no ${type} option`); act(p, 'answer', { i }); };
  const caught = (p, level, type) => { const c = add('cop', p.x + 1, p.z); c.type = type; p.wanted = level; sim.confront(p, c); return c; };
  return { sim, ps, log, run, put, act, add, hold, count, cuff, cuffsAround, answer, caught };
}

test('cuff both hands: you get a key, they can\'t do anything, and the key frees them', () => {
  const { sim, ps: [a, b], put, act, cuff, count, cuffsAround, run } = setup(2);
  put(a, 0, Z); put(b, 1.2, Z);
  cuff(a, b, 2);
  assert.equal(sim.handsCuffed(b), 2);
  assert.equal(count(a, 'cuffs'), 1);
  assert.equal(count(a, 'key'), 1);
  assert.equal(b.heldBy, 0);
  act(b, 'fire', { d: [0, 0, -1] });
  act(b, 'drop');
  assert.equal(count(b, 'gun'), 1);
  assert.equal(b.inv.find((i) => i.type === 'gun').ammo, 12);
  run(0.1);
  act(a, 'use', { id: b.id });
  assert.equal(sim.handsCuffed(b), 0);
  assert.equal(count(a, 'cuffs'), 2);
  assert.equal(count(a, 'key'), 0);
  assert.equal(cuffsAround(), 4);
});

test('a friend with the key can let you out too', () => {
  const { sim, ps: [a, b, c], put, act, cuff, count, hold } = setup(3);
  put(a, 0, Z); put(b, 1.2, Z); put(c, 0.5, Z - 1);
  cuff(a, b, 2);
  hold(a, 'key');
  act(a, 'drop');
  const key = [...sim.items.values()].find((i) => i.item.type === 'key');
  c.x = key.x; c.z = key.z;
  act(c, 'drop'); // make room in hand
  act(c, 'use', { id: key.id });
  assert.equal(count(c, 'key'), 1);
  put(c, 1, Z - 0.5);
  act(c, 'use', { id: b.id });
  assert.equal(sim.handsCuffed(b), 0);
});

test('mash Space to wriggle out, but only before the first click', () => {
  const { sim, ps: [a, b], put, act, hold, run, count } = setup(2);
  put(a, 0, Z); put(b, 1.2, Z);
  hold(a, 'cuffs');
  act(a, 'use', { id: b.id });
  assert.equal(b.heldBy, a.id);
  for (let i = 0; i < CUFFS.struggle; i++) { run(0.05); act(b, 'struggle'); }
  assert.equal(b.heldBy, 0);
  assert.equal(sim.cuffs.size, 0);
  assert.equal(count(a, 'cuffs'), 2);
});

test('cuffed to a pipe: you can\'t leave, and yanking costs you a hand', () => {
  const { sim, ps: [a, b], put, act, cuff, run, count, cuffsAround, log } = setup(2);
  const pipe = sim.city.spots.find((s) => s.kind === 'pipe' && s.z > 21 && s.z < 22);
  put(a, pipe.x, Z + 0.3); put(b, pipe.x + 1, Z + 0.3);
  cuff(a, b, 1);
  assert.equal(sim.status(a).leash, b.id);
  act(a, 'use', { id: pipe.id });
  assert.equal(sim.status(a).leash, 0);
  assert.equal(sim.anchor(b).max, CUFFS.pipeLeash);
  // Trying to just walk away
  for (let i = 0; i < 40; i++) { run(0.05); act(b, 'move', { n: b.tp, x: b.x + 0.3, y: 0.12, z: b.z, yaw: 0, pitch: 0 }); }
  assert.ok(Math.hypot(b.x - pipe.x, b.z - pipe.z) < CUFFS.pipeLeash + 1.6);
  put(b, pipe.x + CUFFS.pipeLeash, Z);
  act(b, 'rip');
  assert.ok(b.lost);
  assert.equal(sim.cuffs.size, 0);
  assert.ok(log.some((m) => m.t === 'rip'));
  assert.equal(cuffsAround(), 4);
  // Pick up the hand, take it to the hospital
  const hand = [...sim.items.values()].find((i) => i.item.type === 'hand');
  const hospital = sim.city.spots.find((s) => s.kind === 'hospital');
  put(b, hospital.x, hospital.z - 1);
  act(b, 'use', { id: hospital.id });
  assert.ok(b.lost, 'no hand, no surgery');
  put(b, hand.x, hand.z);
  act(b, 'use', { id: hand.id });
  assert.equal(count(b, 'hand'), 1);
  put(b, hospital.x, hospital.z - 1);
  act(b, 'use', { id: hospital.id });
  assert.equal(b.lost, false);
  assert.equal(count(b, 'hand'), 0);
});

test('cuff two people together', () => {
  const { sim, ps: [a], put, act, add, cuff, run } = setup();
  put(a, 0, Z);
  const x = add('ped', 1.2), y = add('ped', -1.2);
  cuff(a, x, 1);
  act(a, 'use', { id: y.id });
  assert.equal(sim.handsCuffed(x), 1);
  assert.equal(sim.handsCuffed(y), 1);
  run(5);
  assert.ok(Math.hypot(x.x - y.x, x.z - y.z) < 2.5);
});

test('leading someone around by the cuffs', () => {
  const { ps: [a], put, add, cuff, run } = setup();
  put(a, 0, Z);
  const n = add('ped', 1.2);
  cuff(a, n, 1);
  for (let i = 0; i < 60; i++) { a.x -= 0.15; run(0.05); }
  run(1);
  assert.ok(Math.hypot(n.x - a.x, n.z - a.z) < 1.6, `they were ${Math.hypot(n.x - a.x, n.z - a.z).toFixed(1)} m away`);
});

test('someone with both hands cuffed can\'t phone the cops', () => {
  const { sim, ps: [a], put, add, cuff, run } = setup();
  put(a, 0, Z);
  const n = add('ped', 1.2);
  cuff(a, n, 2);
  sim.flee(n, a, 1);
  run(14);
  assert.equal(a.wanted, 0);
});

test('cops only get cuffed if they\'re down', () => {
  const { sim, ps: [a], put, add, cuff } = setup();
  put(a, 0, Z);
  const cop = add('cop', 1.2);
  cuff(a, cop, 2);
  assert.equal(sim.handsCuffed(cop), 0);
  assert.equal(a.wanted, 1);
  cop.stun = sim.t + 5;
  cuff(a, cop, 2);
  assert.equal(sim.handsCuffed(cop), 2);
});

test('pick your way out, but not instantly', () => {
  const { sim, ps: [a, b], put, act, cuff, run, cuffsAround } = setup(2);
  put(a, 0, Z); put(b, 1.2, Z);
  cuff(a, b, 2);
  act(b, 'pick');
  act(b, 'picked');
  assert.equal(sim.handsCuffed(b), 2);
  act(b, 'pick');
  run(3);
  act(b, 'picked');
  assert.equal(sim.handsCuffed(b), 0);
  assert.equal(cuffsAround(), 4);
});

test('people leaving or dying never leaves broken cuffs behind', () => {
  for (const how of ['leave', 'die', 'cuffer leaves']) {
    const { sim, ps: [a, b], put, cuff, run } = setup(2);
    put(a, 0, Z); put(b, 1.2, Z);
    cuff(a, b, 1);
    if (how === 'leave') sim.removePlayer(b.id);
    if (how === 'die') sim.hurt(b, 999, a);
    if (how === 'cuffer leaves') sim.removePlayer(a.id);
    run(0.5);
    if (how === 'cuffer leaves') assert.equal(sim.anchor(b), null);
    else assert.equal(sim.cuffs.size, 0);
  }
});

test('every kind of cop can be talked down, with the right words', () => {
  for (const [name, type] of Object.entries(COP_TYPES)) {
    const { ps: [p], put, caught, answer } = setup();
    put(p, 0, Z);
    caught(p, 1, name);
    answer(p, type.best);
    assert.equal(p.talk, null, name);
    assert.equal(p.wanted, 0);
    assert.equal(p.jail, null);
    assert.equal(p.cash, name === 'greedy' ? 27 - TALK.bribe : 27);
  }
});

test('killers have to be extra convincing, and the wrong words land you in a cell', () => {
  const { ps: [p], put, caught, answer } = setup();
  put(p, 0, Z);
  caught(p, 2, 'softie');
  answer(p, 'guilt');
  assert.ok(p.talk, 'one good line is not enough');
  answer(p, 'friend');
  assert.equal(p.jail, null);
  assert.equal(p.wanted, 0);
  caught(p, 2, 'softie');
  answer(p, 'guilt');
  answer(p, p.talk.options.find((o) => ['bribe', 'excuse'].includes(o.type)).type);
  assert.ok(p.jail);
  assert.ok(inCell(p.x, p.z));
});

test('shove and run', () => {
  const { sim, ps: [p], put, caught, answer } = setup();
  put(p, 0, Z);
  const cop = caught(p, 1, 'buddy');
  answer(p, 'run');
  assert.equal(p.talk, null);
  assert.equal(p.wanted, 1);
  assert.ok(cop.dazed > sim.t);
});

test('cell: can\'t walk through the bars, and you get your stuff back after your time', () => {
  const { sim, ps: [p], put, run, act } = setup();
  put(p, 0, Z);
  sim.bust(p, { name: 'Officer Test' });
  assert.equal(p.inv.filter(Boolean).length, 0);
  run(0.5);
  act(p, 'move', { n: p.tp, x: CELL.door, y: 0.12, z: CELL.z0 - 0.5, yaw: 0, pitch: 0 });
  assert.ok(inCell(p.x, p.z));
  act(p, 'use', { id: 'cell' });
  assert.equal(sim.cellOpen, false);
  run(JAIL.sentence);
  assert.equal(p.jail, null);
  assert.equal(p.wanted, 0);
  assert.equal(p.inv.filter(Boolean).length, 6);
  assert.ok(Math.hypot(p.x - POLICE_DOOR.x, p.z - POLICE_DOOR.z) < 2);
});

test('get a paperclip from a cop, pick the cell, and you\'re VERY wanted', () => {
  const { sim, ps: [p], put, run, act, add, answer, count } = setup();
  sim.bust(p, { name: 'Officer Test' });
  const cop = add('cop', CELL.door, CELL.z0 - 1);
  cop.type = 'softie';
  cop.posts = [{ x: cop.x, z: cop.z }];
  put(p, CELL.door, CELL.z0 + 1);
  act(p, 'use', { id: cop.id });
  answer(p, 'clip');
  answer(p, 'guilt');
  assert.equal(count(p, 'paperclip'), 1);
  sim.npcs.delete(cop.id);
  act(p, 'use', { id: 'cell' });
  run(2);
  act(p, 'picked');
  assert.ok(sim.cellOpen);
  assert.equal(count(p, 'paperclip'), 0);
  put(p, CELL.door, CELL.z0 - 1);
  run(0.1);
  assert.equal(p.wanted, 3);
  assert.equal(p.jail, null);
  // Grab your things on the way out
  const locker = sim.city.spots.find((s) => s.kind === 'evidence');
  put(p, locker.x + 1, locker.z);
  act(p, 'use', { id: 'evidence' });
  assert.equal(p.inv.filter(Boolean).length, 6);
  run(JAIL.doorOpen + 1);
  assert.equal(sim.cellOpen, false);
});

test('escapees don\'t get to talk', () => {
  const { sim, ps: [p], put, caught } = setup();
  put(p, 0, Z);
  p.wanted = 3;
  caught(p, 3, 'softie');
  assert.equal(p.talk, null);
  assert.ok(p.jail);
  assert.equal(sim.players.size, 1);
});

test('a friend can bust you out from the outside', () => {
  const { sim, ps: [p, friend], put, act } = setup(2);
  sim.bust(p, { name: 'Officer Test' });
  put(friend, CELL.door, CELL.z0 - 1);
  act(friend, 'use', { id: 'cell' });
  assert.ok(sim.cellOpen);
  assert.equal(friend.wanted, 0, 'nobody saw');
});

test('junk messages can\'t break any of it', () => {
  const { sim, ps: [a, b], put, act, run, caught } = setup(2);
  put(a, 0, Z); put(b, 1.2, Z);
  const junk = ['latch', 'cuffDone', 'struggle', 'pick', 'picked', 'pickStop', 'rip', 'answer'];
  for (const t of junk) for (const i of [undefined, -1, 99, 'x', {}, 0.5]) act(a, t, { i });
  for (const id of ['cell', 'evidence', 'hospital', 'nope', '__proto__', a.id, 99999]) act(a, 'use', { id });
  caught(a, 1, 'softie');
  for (const i of [undefined, -1, 99, 'x', '__proto__', null]) act(a, 'answer', { i });
  assert.ok(a.talk);
  run(1);
  assert.equal(a.lost, false);
  assert.equal(sim.cuffs.size, 0);
  assert.equal(a.inv.length, INVENTORY.hotbar + INVENTORY.bag);
  assert.ok(PLAYER.reach);
});
