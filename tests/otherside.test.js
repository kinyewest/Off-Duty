// Bilbottom, his mushrooms, and the dimension full of goobers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { tidySave } from '../server/saves.js';
import { DAY, TRIP } from '../shared/config.js';
import { GOODS, SHOPS } from '../shared/shops.js';
import { GOOBERS, OTHER, ballOf, inOther } from '../shared/otherside.js';
import { CELL_SPOTS, groundHeight } from '../shared/city.js';

const DT = 1 / 20, STREET = 29;
function setup(players = 1, o = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: true, regulars: false, send: (id, m) => log.push({ ...m, to: id }), ...o });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(['Ann', 'Ben'][i])));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, m = {}) => sim.input(p.id, { t, ...m });
  const put = (c, x, z, yaw = 0) => Object.assign(c, { x, z, y: groundHeight(x, z), yaw, pitch: 0, history: [], path: null });
  const eat = (p, n = 3) => { for (let i = 0; i < n; i++) { run(0.4); p.sel = 0; p.inv[0] = { type: 'shrooms' }; act(p, 'fire'); } };
  const cross = (p) => { eat(p); run(TRIP.delay + 0.2); assert.ok(p.away); };
  const aim = (p, g) => { const b = ballOf(g), d = [b.x - p.x, b.y - p.y - 1.62, b.z - p.z], l = Math.hypot(...d); return d.map((v) => v / l); };
  return { sim, ps, log, run, act, put, eat, cross, aim };
}

test('Bilbottom sells mushrooms in the park to anybody', () => {
  const { sim, ps: [p], act, put } = setup(), s = SHOPS.bilbottom, bil = [...sim.npcs.values()].find((n) => n.name === 'Bilbottom');
  assert.ok(bil && GOODS.shrooms.price && !s.know);
  assert.ok(sim.canStand(s.x, s.z + 1.2));
  put(p, bil.x, bil.z + 1.6);
  p.cash = 50;
  act(p, 'use', { id: bil.id });
  sim.t += 1;
  act(p, 'buy', { shop: 'bilbottom', k: 'shrooms', how: 'cash' });
  assert.ok(p.inv.some((i) => i?.type === 'shrooms'), JSON.stringify(sim.t));
  assert.equal(p.cash, 50 - GOODS.shrooms.price);
});

test('two is weird, three is another dimension', () => {
  const { sim, ps: [p], put, eat, run, log } = setup();
  put(p, 3, STREET);
  const inv = p.inv;
  eat(p, 2);
  run(3);
  assert.equal(p.away, null);
  eat(p, 1);
  run(TRIP.delay + 0.2);
  assert.ok(p.away && inOther(p.x, p.z) && sim.canStand(p.x, p.z));
  assert.deepEqual(p.inv.filter(Boolean).map((i) => i.type), ['blaster', 'shotgun']);
  assert.equal(p.away.inv, inv, 'your own things are safe');
  assert.ok(log.some((m) => m.t === 'cross'));
});

test('after two minutes you are back where you were, with your own things', () => {
  const { sim, ps: [p], put, cross, run, log } = setup();
  put(p, 3, STREET);
  p.hp = 70; p.hurtAt = 1e9;
  cross(p);
  const { inv } = p.away, had = inv.map((i) => i?.type);
  for (let i = 0; i < TRIP.seconds - 2; i++) { run(1); assert.ok(p.away); p.hp = 100; }
  assert.ok(sim.goobers.size > 5 && sim.mother);
  p.hp = 1e6;
  run(3);
  assert.equal(p.away, null);
  assert.deepEqual([p.x, p.z, p.hp > 60, p.dead], [3, STREET, true, 0]);
  assert.deepEqual(p.inv.map((i) => i?.type), had);
  assert.equal(sim.goobers.size, 0);
  assert.ok(log.some((m) => m.t === 'back2' && m.text.includes('wore off')));
});

test('goobers come for you, and when they get you, you wake up in the real world', () => {
  const { sim, ps: [p], put, cross, run, log } = setup();
  put(p, 3, STREET);
  const cash = p.cash;
  cross(p);
  for (let i = 0; i < 600 && p.away; i++) run(0.1);
  assert.equal(p.away, null, 'standing still is a bad plan');
  assert.deepEqual([p.dead, p.x, p.z, p.cash], [0, 3, STREET, cash]);
  assert.ok(p.hp > 50);
  assert.ok(log.some((m) => m.t === 'back2' && m.text.includes('got you')));
});

test('shoot goobers: they pop, you get the credit, and nobody calls the cops', () => {
  const { sim, ps: [p, o], put, cross, run, act, aim } = setup(2);
  put(p, 3, STREET); put(o, 5, STREET);
  cross(p); cross(o);
  sim.goobers.clear(); sim.hatchAt = 1e9;
  put(p, OTHER.x, OTHER.z); put(o, OTHER.x, OTHER.z - 2);
  const g = sim.hatch('goober');
  for (let i = 0; i < 20 && sim.goobers.size; i++) { Object.assign(g, { x: OTHER.x, y: 0.12, z: OTHER.z - 4, history: [] }); act(p, 'fire', { d: aim(p, g) }); run(0.15); }
  assert.equal(sim.goobers.size, 0);
  assert.equal(p.away.kills, 1);
  assert.deepEqual([o.hp, p.wanted], [100, 0], 'right through your friend');
  assert.equal(sim.snapshotFor(p).goobs.length, 0);
  assert.equal(sim.snapshotFor({ ...o, away: null }).goobs, undefined);
  p.sel = 1; p.fireAt = 0;
  const h = Object.assign(sim.hatch('goober'), { x: OTHER.x, y: 0.12, z: OTHER.z - 4 });
  act(p, 'fire', { d: aim(p, h) });
  assert.equal(p.away.kills, 2, 'the shotgun works too');
});

test('goobers find their way around the mushrooms', () => {
  const { sim, ps: [p], put, cross, run } = setup();
  put(p, 3, STREET);
  cross(p);
  sim.goobers.clear();
  const all = Array.from({ length: 24 }, (_, i) => { sim.hatchAt = 1e9; return sim.hatch(['goober', 'zippy', 'chonk'][i % 3]); });
  assert.ok(all.every(Boolean));
  for (let i = 0; i < 160; i++) { p.hp = 100; run(0.1); }
  const close = all.filter((g) => Math.hypot(g.x - p.x, g.z - p.z) < 6).length;
  assert.ok(close >= 21, `${close} of 24 made it`);
  assert.ok(all.every((g) => inOther(g.x, g.z)));
});

test('you can\'t bring anything back or drop anything there, and a save knows where you really are', () => {
  const { sim, ps: [p], put, cross, act } = setup();
  put(p, 3, STREET);
  p.inv[5] = { type: 'donuts' };
  cross(p);
  const before = sim.items.size;
  act(p, 'drop'); act(p, 'swap', { a: 0, b: p.inv.length });
  assert.deepEqual([sim.items.size, p.inv[0].type, p.stash || null], [before, 'blaster', null]);
  const save = tidySave(JSON.parse(JSON.stringify(sim.toSave()))), me = save.people[0];
  assert.deepEqual([me.at[0], me.at[1], me.inv[5]], [3, STREET, { type: 'donuts' }]);
  assert.ok(!me.inv.some((i) => i?.type === 'blaster'));
  sim.removePlayer(p.id);
  const again = sim.players.get(sim.addPlayer('Ann'));
  assert.equal(again.inv[5].type, 'donuts');
  assert.ok(!inOther(again.x, again.z));
});

test('tripping in a jail cell isn\'t breaking out, and the morning wakes you up', () => {
  const { sim, ps: [p], put, cross, run } = setup();
  const [c] = CELL_SPOTS;
  put(p, c.x, c.z);
  p.jail = { until: sim.t + 500 };
  cross(p);
  run(5);
  assert.ok(p.jail && p.wanted === 0);
  sim.snapBack(p);
  run(0.5);
  assert.deepEqual([p.x, p.z, !!p.jail], [c.x, c.z, true]);
  p.jail = null; put(p, 3, STREET); p.stun = 0;
  cross(p);
  sim.clock = DAY.end - 0.001;
  run(1);
  assert.equal(p.away, null);
  assert.ok(!inOther(p.x, p.z) && !p.inv.some((i) => i?.type === 'blaster'));
});

test('every kind of goober makes sense', () => { for (const g of Object.values(GOOBERS)) assert.ok(g.hp > 0 && g.size > 0 && g.speed < 6.3, 'you can always outrun it'); });
