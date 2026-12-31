// The sewer, manholes, and buckets of gunk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { tidySave } from '../server/saves.js';
import { DAY, GUNK, WANTED } from '../shared/config.js';
import { GOODS, SHOPS } from '../shared/shops.js';
import { MANHOLES, SEWER, STASHES, above, inGunk, inSewer, ladderTo } from '../shared/sewer.js';
import { groundHeight, inTown, isRoad, isCrosswalk } from '../shared/city.js';
import { moveActor } from '../shared/physics.js';

const DT = 1 / 20, STREET = 29;
function setup(players = 1, o = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: true, regulars: false, finds: true, send: (id, m) => log.push({ ...m, to: id }), ...o });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(['Ann', 'Ben'][i])));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, m = {}) => sim.input(p.id, { t, ...m });
  const put = (c, x, z, yaw = 0) => Object.assign(c, { x, z, y: groundHeight(x, z), yaw, pitch: 0, history: [], path: null });
  const hold = (p, type, o = {}) => { p.sel = 0; p.inv[0] = { ...sim.makeItem(type, p), ...o }; return p.inv[0]; };
  const click = (p) => { run(0.4); act(p, 'fire'); };
  const notes = (p) => log.filter((m) => m.t === 'note' && m.to === p.id).map((m) => m.text);
  return { sim, ps, log, run, act, put, hold, click, notes };
}

test('you can walk from every ladder to every other ladder and every dry corner', () => {
  const { sim } = setup(), step = 0.5, first = MANHOLES[0].stand, key = (x, z) => `${Math.round(x / step)},${Math.round(z / step)}`;
  const snap = (v) => Math.round(v / step) * step, start = [snap(first.x), snap(first.z)], been = new Set([key(...start)]), todo = [start];
  while (todo.length) {
    const [x, z] = todo.pop();
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const a = [x + dx, z + dz], k = key(...a);
      if (been.has(k) || !sim.canStand(...a)) continue;
      been.add(k); todo.push(a);
    }
  }
  assert.ok(been.size > 3000);
  for (const at of [...MANHOLES.map((h) => h.stand), ...STASHES]) assert.ok(been.has(key(snap(at.x), snap(at.z))), JSON.stringify(at));
  for (const k of been) { const [x, z] = k.split(',').map((n) => n * step); assert.ok(inSewer(x, z) && inTown(x, z)); }
});

test('manholes are in the street and out of the way, and the walkways are easy to climb onto', () => {
  assert.equal(MANHOLES.length, 10);
  const { sim } = setup();
  for (const h of MANHOLES) {
    assert.ok(isRoad(h.x, h.z) && !isCrosswalk(h.x, h.z) && sim.canStand(h.x, h.z), h.name);
    assert.equal(above(h.stand.x, h.stand.z), h);
    assert.equal(ladderTo(h.x + 3, h.z), h);
  }
  assert.equal(above(0, STREET), undefined);
  // Wade out of the gunk, up onto the walkway
  const z = SEWER.z0 + 3.5 * SEWER.tile, me = { x: SEWER.x0 + 7.5 * SEWER.tile, y: 0, z, vx: 0, vy: 0, vz: 3, grounded: true };
  assert.ok(inGunk(me.x, me.z));
  for (let i = 0; i < 40; i++) { me.vz = 3; moveActor(me, DT, sim.city.solids); }
  assert.ok(!inGunk(me.x, me.z) && me.y > 0.1 && inSewer(me.x, me.z), JSON.stringify(me));
});

test('climb down one manhole and come up another one', () => {
  const { sim, ps: [p], act, put, run, log } = setup(), a = MANHOLES.find((h) => h.id === 'E'), b = MANHOLES.find((h) => h.id === 'K');
  put(p, a.x + 1, a.z);
  act(p, 'use', { id: 'ladder:E' });
  assert.ok(!inSewer(p.x, p.z), 'you have to be there');
  act(p, 'use', { id: 'manhole:E' });
  assert.ok(inSewer(p.x, p.z) && sim.canStand(p.x, p.z));
  assert.ok(log.some((m) => m.t === 'sewer' && m.down));
  run(1);
  assert.ok(inSewer(p.x, p.z));
  put(p, b.stand.x, b.stand.z);
  act(p, 'use', { id: 'ladder:K' });
  assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 0.1);
});

test('cops lose you when you go down there', () => {
  const { sim, ps: [p], act, put, run } = setup(), h = MANHOLES.find((o) => o.id === 'E');
  const cop = put(sim.addNpc('cop', { x: h.x, z: h.z }), h.x + 9, h.z, Math.PI / 2);
  put(p, h.x, h.z);
  sim.report(p, 1);
  run(0.5);
  assert.equal(cop.target, p.id);
  act(p, 'use', { id: `manhole:${h.id}` });
  run(12);
  assert.equal(cop.target, null);
  assert.ok(!inSewer(cop.x, cop.z));
  run(WANTED.duration);
  assert.equal(p.wanted, 0);
});

test('not while you\'re cuffed, and not from inside a car', () => {
  const { sim, ps: [p, o], act, put } = setup(2), h = MANHOLES[0];
  put(p, h.x, h.z); put(o, h.x + 1, h.z);
  p.heldBy = o.id;
  act(p, 'use', { id: `manhole:${h.id}` });
  assert.ok(!inSewer(p.x, p.z));
});

test('buy a bucket, fill it up, and dump it on somebody', () => {
  for (const id of ['mart', 'gas']) assert.ok(SHOPS[id].sells.includes('bucket') && GOODS.bucket && SHOPS[id].sells.length < 8);
  const { sim, ps: [p, friend], act, put, run, hold, click, notes, log } = setup(2), h = MANHOLES[0], mid = SEWER.x0 + 7.5 * SEWER.tile, row = SEWER.z0 + 3.5 * SEWER.tile;
  const it = hold(p, 'bucket');
  assert.equal(it.gunk, 0);
  put(p, 0, STREET);
  click(p);
  assert.equal(it.gunk, 0, 'no gunk up here');
  put(p, mid, row + 1.8, 0);
  click(p);
  assert.equal(it.gunk, 1);
  click(p); // onto nobody
  assert.equal(it.gunk, 0);
  act(p, 'use', { id: 'gunk:7:3' });
  assert.equal(it.gunk, 1, 'E works too');

  put(p, h.x, h.z);
  const ned = put(sim.addNpc('ped', { x: h.x, z: h.z }), h.x, h.z - 2.5), behind = put(sim.addNpc('ped', { x: h.x, z: h.z }), h.x, h.z + 2.5);
  put(friend, h.x + 0.8, h.z - 2);
  click(p);
  assert.ok(ned.gooUntil > sim.t && friend.gooUntil > sim.t && !(behind.gooUntil > sim.t));
  assert.deepEqual([it.gunk, p.inv[0]], [0, it], 'you keep the bucket');
  assert.ok(notes(friend).some((n) => n.includes('gunk')));
  assert.ok(log.some((m) => m.t === 'goo' && m.gunk && m.id === ned.id) && log.some((m) => m.t === 'dump'));
  assert.equal(p.wanted, 0);
  run(1);
});

test('a cop with gunk in their eyes can\'t see you, but isn\'t happy about it', () => {
  const { sim, ps: [p], put, hold, click } = setup();
  const cop = put(sim.addNpc('cop', { x: 0, z: STREET }), 0, STREET - 2.5, Math.PI);
  put(p, 0, STREET);
  hold(p, 'bucket', { gunk: 1 });
  click(p);
  assert.equal(p.wanted, 1);
  assert.ok(cop.blindUntil > sim.t + GUNK.blind - 1);
  assert.ok(!sim.copSees(cop, p));
});

test('things wash up every night, and a full bucket is still full after a save', () => {
  const { sim, ps: [p], put } = setup(), down = (s) => [...s.items.values()].filter((i) => inSewer(i.x, i.z));
  assert.equal(down(sim).length, STASHES.length);
  const [first] = down(sim);
  sim.items.delete(first.id);
  p.inv[0] = { type: 'bucket', gunk: 1 };
  const save = tidySave(JSON.parse(JSON.stringify(sim.toSave())));
  assert.deepEqual(save.people[0].inv[0], { type: 'bucket', gunk: 1 });
  const again = new Sim({ seed: 5, peds: 0, cops: 0, finds: true, save });
  assert.equal(down(again).length, STASHES.length - 1, 'what you took stays gone');
  put(p, MANHOLES[0].stand.x, MANHOLES[0].stand.z);
  sim.clock = DAY.end - 0.01;
  for (let i = 0; i < 40; i++) sim.step(DT);
  assert.ok(!inSewer(p.x, p.z), 'somebody dragged you home');
  assert.equal(down(sim).length, STASHES.length);
});
