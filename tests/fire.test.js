// Gas, matches, and cars that go boom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { tidySave } from '../server/saves.js';
import { CAR, FIRE, PLAYER } from '../shared/config.js';
import { GOODS, PUMPS, SHOPS } from '../shared/shops.js';
import { TANK, fromCar } from '../shared/car.js';
import { groundHeight } from '../shared/city.js';

const DT = 1 / 20, STREET = 29;
function setup(players = 1, o = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: true, regulars: false, send: (id, m) => log.push({ ...m, to: id }), ...o });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(['Ann', 'Ben'][i])));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, m = {}) => sim.input(p.id, { t, ...m });
  const put = (c, x, z, yaw = 0) => Object.assign(c, { x, z, y: groundHeight(x, z), yaw, pitch: 0, history: [], path: null });
  const notes = (p) => log.filter((m) => m.t === 'note' && m.to === p.id).map((m) => m.text);
  const booms = () => log.filter((m) => m.t === 'boom' && m.to === ps[0].id);
  const hold = (p, type, o = {}) => { p.sel = 0; p.inv[0] = { ...sim.makeItem(type, p), ...o }; return p.inv[0]; };
  const click = (p) => { run(0.4); act(p, 'fire'); };
  const car = (x = 0, z = STREET) => sim.addCar({ x, z, yaw: 0, style: 'sedan', color: '#ffffff', name: 'test car' });
  const byTank = (p, c) => { const at = fromCar(c, TANK.x - 0.7, TANK.z); put(p, at.x, at.z, -Math.PI / 2); };
  const shoot = (p, x, y, z) => { const d = [x - p.x, y - p.y - PLAYER.eye, z - p.z], l = Math.hypot(...d); hold(p, 'gun'); act(p, 'fire', { d: d.map((v) => v / l) }); };
  return { sim, ps, log, run, act, put, notes, booms, hold, click, car, byTank, shoot };
}

test('buy a gas can, fill it at the pump, or just pour gas on the floor', () => {
  const { sim, ps: [p], act, put, run, hold, notes } = setup();
  for (const id of ['gas', 'mart']) for (const type of ['gascan', 'matches', 'soda']) assert.ok(SHOPS[id].sells.includes(type) && GOODS[type]);
  put(p, PUMPS[0].x, PUMPS[0].z + 1.2, Math.PI);
  p.cash = 20;
  const can = hold(p, 'gascan');
  assert.equal(can.gas, 0);
  act(p, 'use', { id: 'pump0' });
  assert.deepEqual([can.gas, p.cash], [FIRE.can, 20 - FIRE.fill]);
  run(0.6);
  act(p, 'use', { id: 'pump0' });
  assert.equal(p.cash, 20 - FIRE.fill, 'you don\'t pay for a full can');
  p.sel = -1; run(0.6);
  act(p, 'use', { id: 'pump0' });
  assert.equal(p.cash, 20 - FIRE.fill - FIRE.splash);
  assert.ok(sim.gas.size > 0);
  // No cash? They take cards
  p.cash = 0; run(0.6);
  act(p, 'use', { id: 'pump0' });
  assert.equal(p.debt, FIRE.splash);
  put(p, 0, STREET); run(0.6);
  const n = sim.gas.size;
  act(p, 'use', { id: 'pump0' });
  assert.equal(sim.gas.size, n, 'too far away');
  assert.ok(notes(p).some((t) => /Filled/.test(t)));
});

test('a trail of gas burns from one end to the other', () => {
  const { sim, ps: [p], act, put, run, hold, click } = setup();
  const can = hold(p, 'gascan', { gas: 6 });
  for (let i = 0; i < 6; i++) { put(p, -6 + i * 1.1, STREET, -Math.PI / 2); click(p); }
  assert.deepEqual([can.gas, sim.gas.size], [0, 6]);
  click(p);
  assert.equal(sim.gas.size, 6, 'the can is empty');
  // Light a match at one end
  const first = [...sim.gas.values()][0];
  put(p, first.x - 2, STREET, -Math.PI / 2);
  p.pitch = -0.7;
  const box = hold(p, 'matches');
  click(p);
  assert.ok(p.litUntil > sim.t);
  assert.equal(box.left, FIRE.matches - 1);
  click(p);
  assert.equal(p.litUntil, 0);
  run(0.6);
  assert.ok(first.lit);
  assert.ok(![...sim.gas.values()].at(-1).lit, 'it takes a moment');
  run(1.5);
  assert.ok([...sim.gas.values()].every((g) => g.lit));
  run(FIRE.burn + 3);
  assert.equal(sim.gas.size, 0);
});

test('shoot gas and it lights, and a lot of it blows up', () => {
  const { sim, ps: [p], put, run, booms, shoot } = setup();
  put(p, 0, STREET);
  const g = sim.spill(0, STREET - 5, 0), far = sim.spill(9, STREET, 0);
  shoot(p, 2, 0, STREET - 5); run(0.5);
  assert.ok(!g.lit, 'missed');
  shoot(p, 0, 0, STREET - 5); run(1);
  assert.ok(g.lit && !far.lit);
  assert.equal(booms().length, 0);
  for (let i = 1; i < FIRE.blows; i++) sim.spill(9, STREET, 0);
  shoot(p, 9, 0, STREET); run(1);
  assert.equal(booms().length, 1);
});

test('a full gas can blows up when you shoot it, an empty one doesn\'t', () => {
  const { sim, ps: [p], put, run, booms, shoot } = setup();
  put(p, 0, STREET);
  sim.placeItem({ type: 'gascan', gas: 0 }, 0, 0, STREET - 9);
  shoot(p, 0, 0.2, STREET - 9); run(1);
  assert.deepEqual([booms().length, sim.items.size], [0, 1]);
  sim.placeItem({ type: 'gascan', gas: FIRE.can }, 9, 0, STREET);
  shoot(p, 9, 0.2, STREET); run(1);
  assert.deepEqual([booms().length, [...sim.items.values()].some((i) => i.item.gas)], [1, false]);
});

test('shooting a pump takes both of them out for a while', () => {
  const { sim, ps: [p], put, run, booms, shoot, act, notes } = setup();
  put(p, PUMPS[0].x, PUMPS[0].z + 14);
  shoot(p, PUMPS[0].x, 1.2, PUMPS[0].z); run(6);
  assert.ok(booms().length >= 1);
  put(p, PUMPS[0].x, PUMPS[0].z + 1.2);
  p.hp = 100; p.sel = -1;
  act(p, 'use', { id: 'pump0' });
  assert.match(notes(p).at(-1), /OUT OF ORDER/);
  sim.clearFire();
  act(p, 'use', { id: 'pump0' });
  assert.ok(sim.gas.size);
});

test('a lit match in the gas tank: run', () => {
  const { sim, ps: [p, friend], put, run, act, hold, click, car, byTank, booms } = setup(2), c = car();
  put(friend, 1.8, STREET);
  byTank(p, c);
  hold(p, 'matches');
  act(p, 'tank', { id: c.id });
  assert.equal(c.boomAt, 0, 'light it first');
  click(p);
  act(p, 'tank', { id: c.id });
  assert.ok(c.boomAt > sim.t);
  put(p, -30, STREET);
  run(FIRE.fuse - 0.2);
  assert.equal(booms().length, 0);
  run(0.5);
  assert.ok(booms().length >= 1);
  assert.deepEqual([c.burnt, c.hp], [true, 0]);
  assert.ok(friend.dead && !p.dead);
  sim.carReset(c, 0, STREET, 0);
  assert.deepEqual([c.burnt, c.hp], [false, CAR.hp]);
});

test('soda in the tank: whoever starts the car goes boom', () => {
  for (const type of FIRE.junk) {
    const { sim, ps: [p, friend], put, run, act, hold, car, byTank, booms, notes } = setup(2), c = car();
    byTank(p, c);
    hold(p, type);
    act(p, 'tank', { id: c.id });
    assert.deepEqual([p.inv[0], c.junk.what], [null, type]);
    put(p, -30, STREET);
    run(10);
    assert.equal(booms().length, 0, 'nothing happens until somebody starts it');
    put(friend, 1.6, STREET);
    act(friend, 'use', { id: c.id });
    assert.equal(friend.car, c.id);
    assert.match(notes(friend).at(-1), /smell like/);
    run(FIRE.start + 0.2);
    assert.ok(booms().length >= 1 && friend.dead && c.burnt, type);
    assert.ok(notes(p).some((t) => /Ann took out Ben/.test(t)));
  }
});

test('get out in time and you might live. A gun doesn\'t go in the tank', () => {
  const { sim, ps: [p], put, run, act, hold, car, byTank } = setup(), c = car();
  byTank(p, c);
  hold(p, 'gun');
  act(p, 'tank', { id: c.id });
  assert.equal(c.junk, null);
  put(p, 20, STREET);
  hold(p, 'soda');
  act(p, 'tank', { id: c.id });
  assert.equal(c.junk, null, 'too far');
  byTank(p, c);
  act(p, 'tank', { id: c.id });
  act(p, 'use', { id: c.id });
  act(p, 'exit');
  put(p, 12, STREET);
  run(3);
  assert.ok(c.burnt && !p.dead);
  assert.ok(sim.gas.size, 'and it leaves a mess');
});

test('fire hurts, burns cars down, and sets off the can in your pocket', () => {
  const { sim, ps: [p, friend], put, run, booms, car } = setup(2);
  put(p, 0, STREET); put(friend, 12, STREET);
  sim.light(sim.spill(0, STREET, 0), 0);
  run(1);
  assert.ok(p.hp < 100 && p.fireUntil > sim.t);
  put(p, 0, STREET - 12);
  run(FIRE.person + 0.6);
  const { hp } = p;
  run(1);
  assert.ok(p.hp >= hp, 'it goes out');
  friend.inv[5] = { type: 'gascan', gas: FIRE.can };
  sim.light(sim.spill(12, STREET, 0), 0);
  run(1);
  assert.equal(booms().length, 1);
  assert.ok(friend.dead);
  sim.clearFire();
  const c = car(-25, STREET);
  c.hp = 40;
  sim.light(sim.spill(-25, STREET + 1.5, 0), 0);
  run(6);
  assert.ok(c.burnt);
});

test('burning somebody is a crime, and they yell about it', () => {
  const { sim, ps: [p], put, run, log } = setup();
  const cop = put(sim.addNpc('cop', { x: 0, z: 22 }), 0, STREET);
  put(p, 3, STREET, Math.PI / 2);
  sim.light(sim.spill(0, STREET, p.id), p.id);
  run(0.3);
  assert.ok(cop.fireUntil > sim.t);
  assert.equal(p.wanted, 2);
  assert.ok(log.some((m) => m.t === 'say' && m.id === cop.id));
});

test('your gas can and matches are still there after a save, and new people see the puddles', () => {
  const { sim, ps: [p], log } = setup();
  p.inv[0] = { type: 'gascan', gas: 7 }; p.inv[1] = { type: 'matches', left: 3 };
  const inv = tidySave(JSON.parse(JSON.stringify(sim.toSave()))).people[0].inv;
  assert.deepEqual(inv.slice(0, 2), [{ type: 'gascan', gas: 7 }, { type: 'matches', left: 3 }]);
  sim.spill(0, STREET, p.id);
  const id = sim.addPlayer('Late');
  assert.equal(log.find((m) => m.t === 'gasAll' && m.to === id).list.length, 1);
});

test('your last match', () => {
  const { sim, ps: [p], put, run, hold, click } = setup();
  put(p, 0, STREET);
  hold(p, 'matches', { left: 1 });
  click(p);
  assert.ok(sim.held(p));
  run(FIRE.match + 0.2);
  assert.equal(sim.held(p), null);
});
