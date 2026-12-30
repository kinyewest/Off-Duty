import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { CAR, JAIL, PLAYER } from '../shared/config.js';
import { buildCity, inCell, isRoad, LANES, setCellWall, setProp } from '../shared/city.js';
import { speedOf, forwardSpeed, gapTo, stepCars, toCar } from '../shared/car.js';

const DT = 1 / 20, EAST = -Math.PI / 2, WEST = Math.PI / 2, NORTH = 0;
function setup({ players = 1, traffic = 0, parked = false, peds = 0 } = {}) {
  const log = [];
  const sim = new Sim({ seed: 5, peds, cops: 0, jailer: false, traffic, parked, send: (id, m) => log.push({ to: id, ...m }) });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(`P${i + 1}`)));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const put = (c, x, z, yaw = 0) => { Object.assign(c, { x, z, yaw, y: isRoad(x, z) ? 0 : 0.12, history: [], path: null }); };
  const act = (p, t, o = {}) => sim.input(p.id, { t, ...o });
  const add = (kind, x, z) => { const n = sim.addNpc(kind, { x, z }); put(n, x, z); return n; };
  const car = (x = 0, z = 29, yaw = EAST, o = {}) => sim.addCar({ x, z, yaw, style: 'sedan', color: '#ffffff', name: 'test car', ...o });
  const getIn = (p, c) => { put(p, c.x, c.z + (Math.abs(Math.sin(c.yaw)) > 0.5 ? 1.6 : 0)); if (Math.abs(Math.sin(c.yaw)) <= 0.5) p.x = c.x - 1.6; act(p, 'use', { id: c.id }); };
  const got = (p, t) => log.filter((m) => m.to === p.id && m.t === t);
  return { sim, ps, log, run, put, act, add, car, getIn, got };
}
// Does what a driver's game window does: moves the car on its own, and tells the host about it.
function wheel(sim, p) {
  const at = sim.cars.get(p.car), me = { ...at, input: null }, n = at.n;
  const solids = sim.city.solids.map((s) => ({ ...s }));
  return (seconds, input) => {
    for (let i = 0; i < Math.round(seconds / DT) * 2; i++) {
      me.input = input;
      const others = [...sim.cars.values()].filter((c) => c.id !== me.id).map((c) => ({ ...c })), hits = new Map();
      stepCars([me], others, solids, DT / 2, {
        smash(_, s) { s.y0 = -100; s.y1 = -99; return true; },
        car(_, b, hard, spot, g) { const h = hits.get(b.id) || { vx: 0, vz: 0, w: 0 }; hits.set(b.id, { vx: h.vx + g.vx, vz: h.vz + g.vz, w: h.w + g.w }); },
      });
      for (const [id, g] of hits) sim.input(p.id, { t: 'bump', id, ...g });
      sim.input(p.id, { t: 'drive', n, at: sim.t, x: me.x, z: me.z, yaw: me.yaw, vx: me.vx, vz: me.vz, w: me.w, steer: me.steer });
      if (i % 2) sim.step(DT);
    }
    return me;
  };
}
const GAS = { gas: 1, steer: 0, hand: false }, BRAKE = { gas: -1, steer: 0, hand: false }, COAST = { gas: 0, steer: 0, hand: false };

test('a car speeds up, turns, stops, and never goes through a building', () => {
  const { solids } = buildCity(), c = { x: -20, z: 29, yaw: EAST, vx: 0, vz: 0, w: 0, steer: 0, style: 'sedan' };
  const drive = (s, input) => { c.input = input; for (let i = 0; i < s * 60; i++) stepCars([c], [], solids, 1 / 60); };
  drive(2, GAS);
  assert.ok(forwardSpeed(c) > 12, `only ${forwardSpeed(c)} m/s after 2 s`);
  assert.ok(Math.abs(c.z - 29) < 0.1, 'drifted off a straight line');
  const yaw = c.yaw;
  drive(0.5, { gas: 0, steer: 1, hand: false });
  assert.ok(c.yaw > yaw + 0.2, 'left is left');
  drive(3, { gas: -1, steer: 0, hand: false });
  assert.ok(forwardSpeed(c) < 0, 'brakes, then backs up');
  drive(12, GAS);
  assert.ok(Math.abs(c.x) < 47 && Math.abs(c.z) < 37, `ended up at ${c.x}, ${c.z}`);
  c.input = null;
  for (let i = 0; i < 600; i++) stepCars([c], [], solids, 1 / 60);
  assert.equal(speedOf(c), 0, 'rolls to a stop with nobody in it');
});

test('friends fill up the seats, driver first, and get out next to the car', () => {
  const { sim, ps, run, car, getIn, act, got } = setup({ players: 5 }), c = car();
  for (const p of ps) getIn(p, c);
  assert.deepEqual(ps.map((p) => p.car && p.seat), [0, 1, 2, 3, 0]);
  assert.equal(ps[4].car, 0);
  assert.ok(got(ps[4], 'note').some((m) => m.text === 'No seats left'));
  assert.equal(got(ps[0], 'ride').at(-1).seat, 0);
  run(0.2);
  assert.ok(ps.slice(0, 4).every((p) => gapTo(c, p.x, p.z) === 0));
  act(ps[1], 'exit');
  assert.equal(ps[1].car, 0);
  assert.ok(gapTo(c, ps[1].x, ps[1].z) > 0.3);
  assert.equal(ps[1].hp, PLAYER.hp);
  assert.equal(c.seats[1], 0);
  assert.equal(sim.snapshot().cars[0][0], c.id);
});

test('the driver\'s own window moves the car, and passengers come along', () => {
  const { sim, ps: [a, b], car, getIn } = setup({ players: 2 }), c = car(-20);
  getIn(a, c); getIn(b, c);
  const go = wheel(sim, a);
  const me = go(2, GAS);
  assert.ok(c.x > -8 && Math.abs(c.x - me.x) < 0.8, `host thinks ${c.x}, driver thinks ${me.x}`);
  assert.ok(Math.abs(b.x - c.x) < 1);
  go(2, BRAKE); go(1, COAST);
  assert.ok(speedOf(c) < 8);
  assert.equal(a.hp, PLAYER.hp);
});

test('the host doesn\'t fall for impossible driving', () => {
  const { sim, ps: [a, b], car, getIn, act, got, run } = setup({ players: 2 }), c = car();
  getIn(a, c); getIn(b, c);
  const say = (p, o) => act(p, 'drive', { n: c.n, at: sim.t, x: c.x, z: c.z, yaw: c.yaw, vx: 0, vz: 0, w: 0, steer: 0, ...o });
  run(0.1);
  say(b, { x: 2 });
  assert.equal(c.x, 0, 'only the driver drives');
  say(a, { x: NaN }); say(a, { x: 'far' }); say(a, { n: c.n - 1, x: 1 });
  assert.equal(c.x, 0);
  const n = c.n;
  say(a, { x: 30 });
  assert.equal(c.x, 0, 'no teleporting');
  assert.equal(c.n, n + 1);
  assert.deepEqual(got(a, 'ride').at(-1).at.slice(0, 2), [0, 29]);
  say(a, { vx: 400 });
  assert.equal(c.vx, 0, 'no rocket cars');
  say(a, { x: -14, z: 2, yaw: 0, vz: -15 });
  assert.equal(sim.wallDown, 0, 'no breaking the jail from across the street');
  // Right up against Dale's front wall, then inside it
  Object.assign(c, { x: -8, z: 22.2 });
  say(a, { x: -8, z: 20.9 });
  assert.equal(c.z, 22.2, 'no parking inside walls');
});

test('getting run over hurts, and everyone knows who did it', () => {
  const { sim, ps: [a], car, getIn, add, run, log } = setup(), c = car(-30);
  const ped = add('ped', 0, 29);
  Object.assign(ped, { path: [], stun: 99 });
  getIn(a, c);
  const go = wheel(sim, a);
  go(2.2, GAS);
  add('cop', 6, 23);
  go(1.2, GAS);
  assert.ok(ped.dead, `still at ${ped.hp} hp`);
  assert.ok(a.wanted >= 2);
  assert.ok(log.some((m) => m.t === 'thud' && m.id === ped.id));
  assert.ok(Math.hypot(ped.x, ped.z - 29) > 2, 'went flying');
  run(3);
  assert.equal(ped.fling, null);
  assert.ok(ped.y >= 0 && ped.y < 0.2, 'and came back down');
});

test('a slow car just pushes people out of the way', () => {
  const { sim, ps: [a, b], car, getIn, add, put } = setup({ players: 2 }), c = car(-4), ped = add('ped', 0.5, 29);
  ped.stun = 99;
  put(b, 20, 29);
  getIn(a, c);
  const go = wheel(sim, a);
  for (let i = 0; i < 40; i++) go(DT, forwardSpeed(c) < 1.6 ? { ...GAS, gas: 0.4 } : COAST);
  assert.equal(ped.hp, ped.maxHp ?? ped.hp);
  assert.equal(ped.dead, 0);
  assert.equal(a.wanted, 0);
  assert.ok(gapTo(c, ped.x, ped.z) > 0.2, 'nobody inside the car');
});

test('hitting a friend sends them flying, but it isn\'t a crime', () => {
  const { sim, ps: [a, b], car, getIn, put, got } = setup({ players: 2 }), c = car(-14);
  put(b, 0, 29);
  getIn(a, c);
  wheel(sim, a)(2.4, GAS);
  assert.ok(b.hp < PLAYER.hp || b.dead);
  assert.equal(got(b, 'fling').length || Number(!!b.dead), 1);
  assert.equal(a.wanted, 0);
});

test('however crooked you came in, you can back out of the cell again', () => {
  const city = buildCity();
  setCellWall(city, true);
  city.props.forEach((p, i) => { if (p.kind === 'carton') setProp(city, i, true); });
  for (const [x, z, yaw] of [[-14, -2.5, 0.1], [-12.2, -2.2, 0], [-12.6, -1.6, 0.33], [-17.1, -2.3, 0], [-16.6, -2.5, -0.25]]) {
    const c = { x, z, yaw, vx: 0, vz: 0, w: 0, steer: 0, style: 'sedan', input: BRAKE };
    for (let i = 0; i < 8 * 60 && c.z < 7; i++) stepCars([c], [], city.solids, 1 / 60);
    assert.ok(c.z >= 7, `from ${x}, ${z} it only got to ${c.x.toFixed(1)}, ${c.z.toFixed(1)}`);
  }
});

test('ramming the back of the jail breaks your friend out', () => {
  const { sim, ps: [a, b], car, getIn, put, add, act, run, got } = setup({ players: 2 });
  const home = { x: -21, z: -25.2, yaw: EAST }, c = car(-14, 17, NORTH, { home });
  b.wanted = 1;
  sim.bust(b, add('cop', 0, -26));
  assert.ok(b.jail && inCell(b.x, b.z));
  const walk = (x, z) => { for (let i = 0; i < 60 && Math.hypot(b.x - x, b.z - z) > 0.1; i++) { const d = Math.hypot(x - b.x, z - b.z), k = Math.min(1, 0.2 / d); act(b, 'move', { n: b.tp, x: b.x + (x - b.x) * k, y: 0.12, z: b.z + (z - b.z) * k, yaw: 0, pitch: 0 }); sim.step(DT); } };
  walk(-16.9, 3);
  assert.ok(inCell(b.x, b.z), 'the wall works until somebody breaks it');
  put(b, -16.9, -2.4);
  const jailer = add('cop', -14, -7);
  Object.assign(jailer, { yaw: Math.PI, waitUntil: 1e9 }); // keeping an eye on the cell
  getIn(a, c);
  const go = wheel(sim, a);
  go(1.9, GAS);
  assert.ok(sim.wallDown, `car got to ${c.z}`);
  assert.ok(sim.city.cellWall.solid.y1 < 0);
  assert.ok(a.wanted >= 1, 'the jailer noticed');
  sim.npcs.delete(jailer.id); // lunch break
  assert.ok(b.hp === PLAYER.hp && !b.dead, 'staying off to the side is safe');
  assert.ok(got(b, 'wall').some((m) => m.down));
  go(1.8, BRAKE); // back out
  assert.ok(c.z > 4, `stuck at ${c.z}`);
  walk(-15.4, 0); walk(-15.4, 3);
  assert.equal(b.jail, null);
  assert.equal(b.wanted, 3);
  // Later, when everybody's gone, the city fixes it (badly).
  put(b, 20, 30);
  act(a, 'exit');
  Object.assign(c, { x: -14, z: 1, vx: 0, vz: 0, w: 0, leftAt: sim.t });
  put(a, 22, 30);
  run(JAIL.rebuild + 1);
  assert.equal(sim.wallDown, 0);
  assert.equal(sim.city.cellWall.solid.y1, 2.7);
  assert.ok(Math.hypot(c.x - home.x, c.z - home.z) < 0.1, 'and tows the car');
});

test('getting locked up again fixes the wall right away', () => {
  const { sim, ps: [a], add, car } = setup();
  sim.breakWall(car(-14, 9, NORTH));
  a.wanted = 1;
  sim.bust(a, add('cop', 0, -26));
  assert.equal(sim.wallDown, 0);
});

test('you can take a car from whoever is driving it, and they won\'t be happy', () => {
  const { sim, ps: [a], run, put, act, got, log } = setup({ traffic: 1 });
  const [c] = sim.cars.values(), n = sim.char(c.seats[0]);
  run(2);
  assert.ok(speedOf(c) > 4);
  put(a, c.x + 1, c.z);
  act(a, 'use', { id: c.id });
  assert.equal(a.car, 0, 'not while it\'s moving that fast');
  assert.ok(got(a, 'note').some((m) => m.text === 'It\'s going too fast'));
  Object.assign(c, { vx: 0, vz: 0, w: 0 });
  act(a, 'use', { id: n.id }); // looking at the driver works too
  assert.equal(a.car, c.id);
  assert.equal(a.seat, 0);
  assert.equal(n.car, 0);
  assert.ok(n.stun > sim.t);
  assert.ok(gapTo(c, n.x, n.z) > 0.2);
  assert.equal(n.state, 'flee');
  assert.ok(log.some((m) => m.t === 'say' && m.id === n.id));
  run(16);
  assert.ok(a.wanted >= 1, 'they called the cops');
});

test('traffic goes around the block without hitting anything', () => {
  const { sim, run, log } = setup({ traffic: 6, parked: true });
  const cars = [...sim.cars.values()].filter((c) => c.ai), far = new Map(cars.map((c) => [c.id, 0]));
  for (let i = 0; i < 90 / DT; i++) {
    sim.step(DT);
    for (const c of cars) {
      far.set(c.id, far.get(c.id) + speedOf(c) * DT);
      const l = LANES[c.ai.lane][c.ai.i];
      assert.ok(Math.hypot(l.x - c.x, l.z - c.z) < 1.5, `${c.name} left its lane`);
    }
  }
  run(0);
  assert.ok([...far.values()].every((d) => d > 250), [...far.values()].map(Math.round).join());
  assert.equal(log.filter((m) => m.t === 'crash' || m.t === 'thud').length, 0);
});

test('traffic stops for you, then lets you know how it feels', () => {
  const { sim, ps: [a], put, run } = setup({ traffic: 1 }), [c] = sim.cars.values();
  const l = LANES[c.ai.lane], spot = l[(c.ai.i + 25) % l.length];
  put(a, spot.x, spot.z);
  let honked = false;
  for (let i = 0; i < 9 / DT; i++) { sim.step(DT); honked ||= c.horn > sim.t; }
  assert.equal(a.hp, PLAYER.hp);
  assert.ok(speedOf(c) < 1.5 && gapTo(c, a.x, a.z) < 5);
  assert.ok(honked);
  put(a, 0, 0);
  run(3);
  assert.ok(speedOf(c) > 4, 'and drives on once you move');
});

test('passengers can shoot out the window, drivers have their hands full', () => {
  const { sim, ps: [a, b, x], car, getIn, put, act } = setup({ players: 3 }), c = car();
  getIn(a, c); getIn(b, c);
  sim.step(DT);
  put(x, b.x, b.z + 6);
  const aim = (p, c = x, h = 1) => { const v = [c.x - p.x, c.y + h - p.y - PLAYER.eye, c.z - p.z], l = Math.hypot(...v); return v.map((n) => n / l); };
  act(a, 'fire', { d: aim(a) });
  assert.equal(a.inv[0].ammo, 12);
  assert.equal(x.hp, PLAYER.hp);
  act(b, 'fire', { d: aim(b) });
  assert.equal(b.inv[0].ammo, 11);
  assert.ok(x.hp < PLAYER.hp);
  // And the people inside can be shot right back.
  act(x, 'fire', { d: aim(x, b, 1.62) });
  assert.ok(b.dead, 'a headshot through the window');
  assert.equal(c.hp, CAR.hp);
});

test('cars stop bullets and hide you if you crouch, but sitting in one doesn\'t', () => {
  const { sim, ps: [a, b], car, put, act, getIn } = setup({ players: 2 }), c = car(0, 29);
  put(a, 0, 26); put(b, 0, 32);
  b.crouch = true;
  sim.step(DT);
  assert.equal(sim.sees(a, 1.62, b, 0.95), false);
  b.crouch = false;
  assert.equal(sim.sees(a, 1.62, b, 1.55), true);
  const d = [0, 0.5 - 1.62, 3], l = Math.hypot(...d);
  act(a, 'fire', { d: d.map((v) => v / l) });
  assert.equal(b.hp, PLAYER.hp);
  assert.ok(c.hp < CAR.hp);
  getIn(b, c);
  sim.step(DT);
  assert.equal(sim.sees(a, 1.62, b, 1.55), true);
});

test('a cop can\'t grab you from a moving car, but a stopped one is fair game', () => {
  const { sim, ps: [a], car, getIn, add, put } = setup(), c = car(-20), cop = add('cop', -20, 27);
  getIn(a, c);
  a.wanted = 1; a.wantedUntil = sim.t + 600; a.knownAt = sim.t;
  const near = () => put(cop, c.x, c.z - 1.6, Math.PI);
  const go = wheel(sim, a);
  go(1, GAS);
  for (let i = 0; i < 30; i++) { near(); go(DT, COAST); }
  assert.equal(a.talk, null);
  assert.equal(a.jail, null);
  assert.equal(a.car, c.id);
  Object.assign(c, { vx: 0, vz: 0, w: 0, n: c.n + 1, heardAt: -9 }); // out of gas
  for (let i = 0; i < 40 && a.car; i++) { near(); sim.step(DT); }
  assert.equal(a.car, 0, 'pulled over');
  assert.ok(a.talk || a.jail);
});

test('jumping out at full speed is a bad idea', () => {
  const { sim, ps: [a], car, getIn, act, got } = setup(), c = car(-30);
  getIn(a, c);
  wheel(sim, a)(2, GAS);
  act(a, 'exit');
  assert.equal(a.car, 0);
  assert.ok(a.hp < PLAYER.hp && !a.dead);
  assert.equal(got(a, 'fling').length, 1);
  const x = c.x;
  for (let i = 0; i < 200; i++) sim.step(DT);
  assert.ok(c.x > x + 3 && speedOf(c) === 0, 'the car keeps rolling, then stops');
});

test('street stuff goes flying and is back later, when nobody is looking', () => {
  const { sim, ps: [a], car, getIn, put, act, run, log } = setup(), can = sim.city.props.find((p) => p.kind === 'cone' && p.x < 0);
  const c = car(can.x + 9.5, can.z, WEST);
  getIn(a, c);
  wheel(sim, a)(1.6, GAS);
  assert.ok(sim.downProps.has(can.id));
  assert.ok(can.solid.y1 < 0);
  assert.ok(log.some((m) => m.t === 'knock' && m.id === can.id));
  act(a, 'exit');
  put(a, -14, 3);
  sim.cars.delete(c.id);
  run(70);
  assert.ok(!sim.downProps.has(can.id));
  assert.equal(can.solid.y1, can.top);
});

test('nobody is left driving after they leave or die', () => {
  const { sim, ps: [a, b], car, getIn, run } = setup({ players: 2 }), c = car(-30), d = car(0, 27, WEST);
  getIn(a, c); getIn(b, d);
  wheel(sim, a)(1, GAS);
  sim.removePlayer(a.id);
  assert.deepEqual(c.seats, [0, 0, 0, 0]);
  const n = d.n;
  sim.hurt(b, 999, a);
  assert.ok(b.dead && d.n > n);
  run(PLAYER.respawn + 0.3);
  assert.equal(b.dead, 0);
  assert.equal(b.car, 0);
  assert.deepEqual(d.seats, [0, 0, 0, 0]);
  run(6);
  assert.equal(speedOf(c), 0);
});

test('handcuffs and cars', () => {
  const { sim, ps: [a, b], car, getIn, put, act, run } = setup({ players: 2 }), c = car(), pipe = sim.city.spots.find((s) => s.kind === 'pipe');
  const cuff = (wrists) => { act(a, 'swap', { a: 0, b: a.inv.findIndex((i) => i?.type === 'cuffs') }); act(a, 'use', { id: b.id }); for (let i = 0; i < wrists; i++) { run(0.3); act(a, 'latch'); } if (wrists < 2) act(a, 'cuffDone'); };
  put(a, 0, 26); put(b, 1.2, 26);
  cuff(2);
  assert.equal(sim.handsCuffed(b), 2);
  getIn(b, c);
  assert.equal(b.seat, 1, 'both hands cuffed: passenger only, even with nobody driving');
  act(b, 'exit');
  sim.removeCuffs(sim.cuffOf(b));
  put(a, pipe.x, pipe.z); put(b, pipe.x + 0.6, pipe.z + 0.6);
  a.inv[0] = { type: 'cuffs' };
  cuff(1);
  getIn(a, c);
  assert.equal(a.car, 0, 'not while you\'re holding on to somebody');
  put(a, pipe.x, pipe.z);
  act(a, 'use', { id: pipe.id });
  assert.ok(sim.anchor(b));
  Object.assign(c, { x: pipe.x + 2, z: pipe.z });
  getIn(b, c);
  assert.equal(b.car, 0, 'cuffed to a pipe: no joyride');
});

test('ramming a parked car shoves it, and ramming a friend tells their window', () => {
  const { sim, ps: [a, b], car, getIn, got } = setup({ players: 2 }), c = car(-20), d = car(-6), e = car(-20, 26.4);
  getIn(a, c);
  wheel(sim, a)(2.6, GAS);
  assert.ok(d.x > -5, `parked car only got to ${d.x}`);
  assert.ok(c.hp < CAR.hp && d.hp < CAR.hp);
  assert.equal(overlapping(c, d), false);
  getIn(b, e);
  wheel(sim, b)(0.2, COAST);
  sim.input(a.id, { t: 'bump', id: e.id, vx: 5, vz: 0, w: 1 });
  Object.assign(c, { x: e.x - 5 });
  sim.input(a.id, { t: 'bump', id: e.id, vx: 5, vz: 0, w: 1 });
  assert.equal(got(b, 'bump').length, 1, 'only from close by');
  assert.equal(got(b, 'bump')[0].vx, 5);
});
const overlapping = (a, b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([i, j]) => {
  const s = Math.sin(a.yaw), k = Math.cos(a.yaw), x = i * 0.7, z = j * 2;
  const p = toCar(b, a.x + x * k + z * s, a.z - x * s + z * k);
  return Math.abs(p.x) < 0.95 && Math.abs(p.z) < 2.2;
});

test('people walk around parked cars', () => {
  const { sim, car, run } = setup(), c = car(0, 23, EAST); // on the sidewalk, because of course
  run(1);
  const path = sim.nav.path(-6, 22.6, 8, 22.6);
  assert.ok(path.length > 1);
  let last = sim.nav.point(sim.nav.nearest(-6, 22.6));
  for (const p of path) {
    for (let k = 0; k <= 1; k += 0.05) assert.ok(gapTo(c, last.x + (p.x - last.x) * k, last.z + (p.z - last.z) * k) > 0);
    last = p;
  }
});

test('an abandoned car goes home once nobody can see it', () => {
  const { sim, ps: [a], car, put, run } = setup(), home = { x: 6, z: 25.2, yaw: WEST }, c = car(38, -20, NORTH, { home });
  c.leftAt = sim.t; c.hp = 40;
  put(a, -14, 3);
  run(CAR.tow - 5);
  assert.equal(c.x, 38);
  run(8);
  assert.ok(Math.hypot(c.x - 6, c.z - 25.2) < 0.1);
  assert.equal(c.hp, CAR.hp);
});
