import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { COP, DAY, JAIL, PLAYER, UNIFORM, WANTED } from '../shared/config.js';
import { BACK_DOOR, buildCity, CELL_SPOTS, DALE, inBack, inBar, inCell, inTown, setBackDoor } from '../shared/city.js';
import { FLATS, inHome } from '../shared/home.js';
import { canSee } from '../shared/physics.js';
import { Nav } from '../server/nav.js';
import { skyAt } from '../client/sky.js';

const DT = 1 / 20;
function setup(players = 1, { start = 'morning', cops = 0, peds = 0 } = {}) {
  const log = [];
  const sim = new Sim({ seed: 5, peds, cops, finds: false, jailer: false, traffic: 0, start, send: (id, m) => log.push({ to: id, ...m }) });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(`P${i + 1}`)));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, o = {}) => sim.input(p.id, { t, ...o });
  const put = (c, x, z) => Object.assign(c, { x, z, y: 0.12, history: [], path: null });
  // Walk up to something and press E
  const use = (p, id) => { const s = sim.city.spots.find((o) => o.id === id); put(p, s.x, s.z); act(p, 'use', { id }); };
  const types = (p) => p.inv.filter(Boolean).map((i) => i.type);
  const notes = (p) => log.filter((m) => m.t === 'note' && m.to === p.id).map((m) => m.text);
  const jailed = (p) => sim.bust(p, { name: 'A cop' });
  const escape = (p) => { jailed(p); put(p, -14, -8); run(0.1); };
  return { sim, ps, log, run, act, put, use, types, notes, jailed, escape };
}
const KIT = ['gun', 'taser', 'wallet', 'walkie', 'cuffs', 'cuffs'];

test('a whole day: wake up at home, uniform, work, Dale\'s, bed', () => {
  const { sim, ps: [p], run, use, types, log } = setup();
  assert.equal(sim.clock, DAY.wake);
  assert.ok(inHome(p.x, p.z));
  assert.equal(sim.goalOf(p), 'uniform');
  use(p, `uniform${p.flat}`);
  assert.equal(p.uniform, true);
  assert.equal(sim.lookOf(p).shirt, UNIFORM.shirt);
  assert.equal(sim.goalOf(p), 'work');
  use(p, 'work');
  assert.equal(p.rest, 'work');
  run(DAY.nod + 0.2);
  assert.ok(Math.abs(sim.clock - DAY.evening) < 1);
  assert.ok(inBar(p.x, p.z));
  assert.equal(p.uniform, false);
  assert.deepEqual(types(p), KIT);
  use(p, `bed${p.flat}`);
  assert.equal(p.rest, 'bed');
  assert.equal(sim.pose(p), 'sleep');
  run(DAY.nod + 0.2);
  assert.equal(sim.day, 2);
  assert.ok(sim.isMorning());
  assert.ok(inHome(p.x, p.z));
  assert.deepEqual(log.filter((m) => m.t === 'day').map((m) => [m.day, m.morning]), [[1, true], [1, false], [2, true]]);
});

test('the clock: 30 real minutes a night, and it moves on without you', () => {
  assert.equal((DAY.end - DAY.evening) * DAY.minute, 30 * 60);
  const { sim, ps: [p], run, notes } = setup();
  sim.clock = DAY.work - 31;
  run(DAY.minute * 1.5);
  assert.ok(notes(p).some((t) => /late for work/.test(t)));
  run(DAY.minute * 30.5);
  assert.ok(!sim.isMorning(), 'nine o\'clock came and went');
  assert.ok(inBar(p.x, p.z));
  sim.clock = DAY.end - 0.5;
  run(DAY.minute);
  assert.equal(sim.day, 2);
  assert.ok(inHome(p.x, p.z));
});

test('work needs your own uniform, in the morning, without cops on your tail', () => {
  const { sim, ps: [a, b], use, notes, run, put } = setup(2);
  use(a, 'work');
  assert.equal(a.rest, null);
  use(a, `uniform${b.flat}`);
  assert.equal(a.uniform, false, 'that one belongs to somebody else');
  use(a, `uniform${a.flat}`);
  sim.report(a, 1);
  use(a, 'work');
  assert.equal(a.rest, null);
  sim.settle(a);
  sim.clock = DAY.evening;
  use(a, 'work');
  assert.equal(a.rest, null);
  use(b, `bed${a.flat}`);
  assert.equal(b.rest, null, 'not your bed');
  assert.equal(notes(a).length > 3, true);
  // Too far away to reach
  put(a, 0, 0);
  sim.input(a.id, { t: 'use', id: `bed${a.flat}` });
  run(0.1);
  assert.equal(a.rest, null);
});

test('time only skips once everybody is ready', () => {
  const { sim, ps: [a, b], use, act, run } = setup(2, { start: 'night' });
  use(a, `bed${a.flat}`);
  run(20);
  assert.equal(sim.day, 1);
  assert.deepEqual(sim.status(a).rest, { how: 'bed', wait: ['P2'] });
  // Lying down means no shooting and no wandering off, until you get up
  act(a, 'fire', { d: [0, 0, -1] });
  act(a, 'move', { n: a.tp, x: a.x + 0.3, y: a.y, z: a.z, yaw: 0, pitch: 0 });
  assert.equal(a.inv[0].ammo, 12);
  act(a, 'rise');
  assert.equal(a.rest, null);
  run(1);
  use(a, `bed${a.flat}`);
  use(b, `bed${b.flat}`);
  assert.equal(sim.day, 1, 'give it a second');
  run(DAY.nod + 0.2);
  assert.equal(sim.day, 2);
  assert.notEqual(a.flat, b.flat);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3);
});

test('getting shot, tased or cuffed wakes you up', () => {
  const { sim, ps: [a, b], use, run, put } = setup(2, { start: 'night' });
  for (const [what, wake] of [['shot', () => sim.hurt(a, 5, b)], ['tased', () => sim.tase(a, b)], ['cuffed', () => { sim.input(b.id, { t: 'swap', a: 0, b: b.inv.findIndex((i) => i?.type === 'cuffs') }); sim.startCuffing(b, a); }]]) {
    use(a, `bed${a.flat}`);
    assert.equal(a.rest, 'bed', what);
    put(b, a.x + 1, a.z);
    wake();
    assert.equal(a.rest, null, what);
    run(8);
  }
});

test('jail at night: sleep on the bunk, wake up in the cell, and get let out', () => {
  const { sim, ps: [p], run, use, jailed, types } = setup(1, { start: 'night' });
  jailed(p);
  use(p, 'bunk');
  assert.equal(p.rest, 'bunk');
  run(DAY.nod + 0.2);
  assert.equal(sim.day, 2);
  assert.ok(p.jail && inCell(p.x, p.z));
  run(JAIL.morning + 0.5);
  assert.equal(p.jail, null);
  assert.deepEqual(types(p).sort(), [...KIT].sort());
  assert.equal(p.wanted, 0);
});

test('nobody waits for you in the morning when you\'re in jail, and you\'re out by the evening', () => {
  const { sim, ps: [a, b], run, use, jailed, types } = setup(2);
  jailed(a);
  use(b, `uniform${b.flat}`);
  use(b, 'work');
  run(DAY.nod + 0.2);
  assert.ok(!sim.isMorning());
  assert.equal(a.jail, null);
  assert.ok(inBar(a.x, a.z));
  assert.deepEqual(types(a), KIT);
});

test('escaped prisoners can\'t go home, stay wanted, and get caught unless they hide', () => {
  const { sim, ps: [p], run, use, escape, log } = setup(1, { start: 'night' });
  escape(p);
  assert.equal(p.wanted, 3);
  run(WANTED.duration + 5);
  assert.equal(p.wanted, 3, 'they never give up on you');
  use(p, `bed${p.flat}`);
  assert.equal(p.rest, null);
  sim.clock = DAY.end - 0.5;
  run(DAY.minute);
  assert.ok(p.jail && inCell(p.x, p.z));
  assert.equal(p.wanted, 0);
  assert.equal(log.filter((m) => m.t === 'busted').length, 1, 'only the first arrest gets the big announcement');
});

test('hide at Dale\'s: he lets you in, you sleep there, and skip work', () => {
  const { sim, ps: [p], run, act, put, use, escape, types } = setup(1, { start: 'night' });
  escape(p);
  put(p, DALE.x + 2, DALE.z);
  act(p, 'use', { id: sim.dale.id });
  assert.equal(sim.backOpen, true);
  put(p, -9, 9);
  run(1);
  assert.equal(sim.backOpen, false, 'he shuts it behind you');
  use(p, 'cot');
  assert.equal(p.rest, 'cot');
  run(DAY.nod + 0.2);
  assert.equal(sim.day, 2);
  assert.ok(inBack(p.x, p.z));
  assert.equal(p.wanted, 3);
  assert.equal(sim.goalOf(p), 'hide');
  // Sleep through the day, and you're still there at night, with whatever you had on you
  use(p, 'cot');
  run(DAY.nod + 0.2);
  assert.ok(!sim.isMorning());
  assert.ok(inBack(p.x, p.z));
  assert.equal(p.wanted, 3);
  assert.deepEqual(types(p), []);
  // From the inside the door just opens
  put(p, BACK_DOOR.x, 10.3);
  act(p, 'use', { id: 'backdoor' });
  assert.equal(sim.backOpen, true);
});

test('Dale only opens up for people in trouble, and their friends', () => {
  const { sim, ps: [a, b], run, act, put, use } = setup(2, { start: 'night' });
  const ask = (p) => { run(1); put(p, DALE.x + 2, DALE.z); act(p, 'use', { id: sim.dale.id }); };
  ask(a);
  assert.equal(sim.backOpen, false);
  put(a, BACK_DOOR.x, 11.8);
  act(a, 'use', { id: 'backdoor' });
  assert.equal(sim.backOpen, false, 'locked from the outside');
  a.wanted = 1; a.wantedUntil = 1e9;
  ask(a);
  assert.equal(sim.backOpen, true);
  // It never shuts on somebody standing in the doorway
  put(a, BACK_DOOR.x, 11);
  run(9);
  assert.equal(sim.backOpen, true);
  put(a, -9, 8);
  run(0.2);
  assert.equal(sim.backOpen, false);
  ask(b);
  assert.equal(sim.backOpen, true, 'checking on a friend');
  use(b, 'cot');
  assert.equal(b.rest, 'cot');
});

test('cops can\'t see or walk into the back room, and Dale sends them away', () => {
  const { sim, ps: [p], run, put, log } = setup(1, { start: 'night' });
  put(p, -9, 9.5);
  const cop = sim.addNpc('cop', { x: -6, z: 13 });
  sim.report(p, 2);
  for (let i = 0; i < 40 * 20; i++) {
    sim.step(DT);
    assert.ok(!inBack(cop.x, cop.z), 'a cop got in');
    assert.equal(cop.sees === p.id && cop.state === 'chase', false, 'a cop saw through the wall');
  }
  assert.equal(p.hp, PLAYER.hp);
  assert.equal(p.jail, null);
  assert.ok(log.some((m) => m.t === 'say' && m.id === sim.dale.id), 'Dale covers for you');
  assert.ok(!inBar(cop.x, cop.z) || cop.state === 'walk');
  // The door itself blocks the view too
  const city = buildCity(), look = () => canSee(BACK_DOOR.x, 1.6, 13, BACK_DOOR.x, 1.2, 9, city.solids);
  assert.equal(look(), false);
  setBackDoor(city, true);
  assert.equal(look(), true);
});

test('dying doesn\'t make them forget a jailbreak', () => {
  const { sim, ps: [a, b], run, escape } = setup(2, { start: 'night' });
  escape(a);
  sim.hurt(a, 500, b);
  run(PLAYER.respawn + 0.2);
  assert.ok(inBar(a.x, a.z));
  assert.equal(a.wanted, 3);
  const cop = sim.addNpc('cop', { x: 0, z: 22 });
  sim.hurt(a, 500, cop);
  run(PLAYER.respawn + 0.2);
  assert.ok(a.jail && inCell(a.x, a.z), 'a cop got you, so back to the cell');
  // For everything else, dying still wipes the slate clean
  sim.report(b, 2);
  sim.hurt(b, 500, cop);
  run(PLAYER.respawn + 0.2);
  assert.equal(b.wanted, 0);
  assert.ok(inBar(b.x, b.z));
});

test('a new day cleans up the city, but not your apartment', () => {
  const { sim, ps: [a, b], run, act, put } = setup(2, { start: 'night', cops: 2, peds: 6 });
  const flat = FLATS[a.flat].wake, drop = (x, z, type) => sim.placeItem({ type, owner: a.id }, x, 1, z);
  drop(flat.x, flat.z, 'taser'); drop(0, 0, 'gun'); drop(3, 22, 'hand'); drop(-9, 9, 'walkie');
  sim.knock(sim.city.props.findIndex(Boolean), { vx: 1, vz: 0 });
  put(a, 0, 22.3); put(b, 1.2, 22.3);
  act(a, 'swap', { a: 0, b: a.inv.findIndex((i) => i?.type === 'cuffs') });
  act(a, 'use', { id: b.id });
  for (let i = 0; i < 2; i++) { run(0.3); act(a, 'latch'); }
  assert.equal(sim.cuffs.size, 1);
  const victim = [...sim.npcs.values()].find((n) => n.kind === 'ped');
  sim.hurt(victim, 500, a);
  const car = [...sim.cars.values()].find((c) => c.home);
  car.x += 1.5;
  sim.clock = DAY.end - 0.1;
  run(1);
  assert.equal(sim.day, 2);
  assert.deepEqual([...sim.items.values()].map((i) => i.item.type).sort(), ['hand', 'taser', 'walkie']);
  assert.equal(sim.downProps.size, 0);
  assert.equal(sim.cuffs.size, 0);
  assert.ok(Math.abs(car.x - car.home.x) < 0.1);
  assert.equal(a.wanted, 0);
  assert.ok(![...sim.npcs.values()].some((n) => n.dead || n.report));
});

test('more cops come out late, and go home in the morning', () => {
  const { sim, run } = setup(1, { start: 'night', cops: 2 });
  const cops = () => [...sim.npcs.values()].filter((n) => n.kind === 'cop').length;
  run(30);
  assert.equal(cops(), 2);
  sim.clock = DAY.nightShift + 1;
  run(COP.shift * (COP.night + 1));
  assert.equal(cops(), 2 + COP.night);
  sim.clock = DAY.end - 0.1;
  run(1);
  assert.equal(cops(), 2);
  assert.equal(new Set(sim.copNames).size, sim.copNames.length, 'nobody\'s name is in there twice');
});

test('everybody has their own apartment, and can walk to it from the street', () => {
  const { sim, ps } = setup(6);
  assert.equal(new Set(ps.map((p) => p.flat)).size, 6);
  const nav = new Nav(buildCity().solids);
  for (const p of ps) {
    assert.ok(nav.free(nav.cell(p.x, p.z)), `P${p.flat + 1} woke up inside something`);
    assert.ok(nav.path(0, 35, p.x, p.z), `P${p.flat + 1} can't get in`);
    assert.ok(sim.city.spots.find((s) => s.id === `bed${p.flat}`));
  }
  assert.ok(inTown(FLATS[4].wake.x, FLATS[4].wake.z));
  assert.ok(!inTown(0, 40), 'no walking into the other buildings');
});

test('junk can\'t break it', () => {
  const { sim, ps: [p], act, use, run } = setup();
  for (const id of ['bed', 'bed99', 'uniform-1', 'cot', 'bunk', 'work', 'backdoor', '', null, {}, [], 7.5]) act(p, 'use', { id });
  act(p, 'rise');
  use(p, 'bunk');
  assert.equal(p.rest, null);
  for (let i = 0; i < 5; i++) { use(p, `uniform${p.flat}`); }
  assert.equal(p.uniform, true);
  run(0.5);
  sim.removePlayer(p.id);
  run(5);
  assert.equal(sim.players.size, 0);
});

test('six players all fit in the back room and the cell', () => {
  const { sim, ps, run, use } = setup(6, { start: 'night' });
  for (const p of ps) { p.wanted = 3; use(p, 'cot'); }
  run(DAY.nod + 0.2);
  assert.equal(sim.day, 2);
  assert.ok(ps.every((p) => inBack(p.x, p.z)));
  for (const p of ps) sim.bust(p, { name: 'x' });
  for (const p of ps) use(p, 'bunk');
  sim.clock = DAY.end - 0.1;
  run(1);
  assert.ok(ps.every((p) => p.jail && inCell(p.x, p.z)));
  assert.ok(CELL_SPOTS.length >= 6 || new Set(ps.map((p) => `${p.x},${p.z}`)).size > 1);
});

test('the sky makes sense at every minute of the day', () => {
  let before = skyAt(0);
  for (let m = 0; m <= 28 * 60; m++) {
    const s = skyAt(m);
    for (const v of [s.sun, s.low, s.mid, s.top, s.glow, s.light, s.up, s.down]) assert.ok(v.length === 3 && v.every((n) => Number.isFinite(n)), `minute ${m}`);
    assert.ok(Math.abs(Math.hypot(...s.sun) - 1) < 1e-6);
    // The sun and the moon only swap places while neither of them is shining
    const jump = Math.hypot(...s.sun.map((v, i) => v - before.sun[i]));
    if (jump > 0.1) assert.ok(Math.max(...s.light, ...before.light) < 0.06, `the light jumps at minute ${m}`);
    before = s;
  }
  assert.equal(skyAt(9 * 60).lamps, 0);
  assert.equal(skyAt(25 * 60).lamps, 1);
});
