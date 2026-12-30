// What you can do at Dale's, and what it does to you: drinks, what Kev and Donny sell, pool, darts and the pool cue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { BUZZ, CUE, DAY, DRINKS, DRUGS, MOB, PLAYER, VOMIT } from '../shared/config.js';
import { DALES, GOODS } from '../shared/shops.js';
import { groundHeight, inBar } from '../shared/city.js';
import { legs, wobble } from '../shared/buzz.js';
import { BLACK, POCKETS, POOL, firstHit, playOut, rackUp, strike } from '../shared/pool.js';
import { BOARD, DART, ORDER, dartScore } from '../shared/darts.js';

const DT = 1 / 20, STREET = 29;
function setup(players = 1, { start = 'night', ...o } = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: true, regulars: false, start, send: (id, m) => log.push({ to: id, ...m }), ...o });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(['Ann', 'Ben', 'Cat'][i])));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, m = {}) => sim.input(p.id, { t, ...m });
  const put = (c, x, z, yaw = 0) => Object.assign(c, { x, z, y: groundHeight(x, z), yaw, pitch: 0, history: [], path: null });
  const notes = (p) => log.filter((m) => m.t === 'note' && m.to === p.id).map((m) => m.text);
  const got = (p, t) => log.filter((m) => m.t === t && m.to === p.id);
  // Look at something and click
  const click = (p, x = p.x, y = p.y + 1.2, z = p.z - 3) => {
    const d = [x - p.x, y - p.y - PLAYER.eye, z - p.z], l = Math.hypot(...d);
    act(p, 'fire', { d: d.map((v) => v / l) });
  };
  const order = (p, k, pay = 'cash') => { run(0.15); put(p, DALES.x, DALES.z - 1.4, Math.PI); act(p, 'buy', { shop: 'dale', k, pay }); return got(p, 'shop').at(-1); };
  const count = (p, type) => p.inv.filter((i) => i?.type === type).length;
  return { sim, ps, log, run, act, put, notes, got, click, order, count };
}

// ---- Drinks ---------------------------------------------------------------------------------
test('order a beer, drink it, and your gun is back in your hand', () => {
  const { sim, ps: [p], act, put, order, click, got } = setup();
  put(p, DALES.x, DALES.z - 1.4);
  act(p, 'use', { id: sim.dale.id });
  assert.deepEqual(got(p, 'shop').at(-1).goods.map((g) => g.k), ['beer', 'whiskey', 'cocktail', 'regret', 'water', 'round']);
  assert.equal(order(p, 'beer').how, 'cash');
  assert.deepEqual([p.cash, sim.held(p).type], [27 - GOODS.beer.price, 'beer']);
  click(p);
  assert.deepEqual([p.drunk, sim.held(p).type], [DRINKS.beer, 'gun']);
  assert.equal(got(p, 'yum').at(-1).what, 'beer');
});

test('the bar is closed in the morning', () => {
  const { sim, ps: [p], act, put, got } = setup(1, { start: 'morning' });
  put(p, DALES.x, DALES.z - 1.4);
  act(p, 'use', { id: sim.dale.id });
  assert.equal(got(p, 'shop').length, 0);
  act(p, 'buy', { shop: 'dale', k: 'beer', pay: 'cash' });
  assert.equal(p.cash, 27);
});

test('Dale cuts you off, but water is always fine and free', () => {
  const { ps: [p], order, click, count } = setup();
  p.drunk = BUZZ.cutoff + 2;
  assert.equal(order(p, 'whiskey').how, 'no');
  assert.equal(count(p, 'whiskey'), 0);
  assert.notEqual(order(p, 'water').how, 'no');
  assert.equal(p.cash, 27);
  click(p);
  assert.ok(Math.abs(p.drunk - (BUZZ.cutoff + 2 + DRINKS.water)) < 0.1, `${p.drunk}`);
});

test('it wears off, and food and coffee help', () => {
  const { sim, ps: [p], run } = setup();
  p.drunk = 50;
  run(20);
  assert.ok(Math.abs(p.drunk - (50 - 20 * BUZZ.fade)) < 0.1);
  const before = p.drunk;
  sim.swallow(p, 'hotdog');
  assert.ok(Math.abs(p.drunk - (before - BUZZ.food)) < 0.1, 'you can eat when you\'re drunk, even if you\'re not hurt');
  sim.swallow(p, 'coffee');
  assert.ok(Math.abs(p.drunk - (before - BUZZ.food - BUZZ.coffee)) < 0.1);
  p.drunk = 0;
  p.sick = 100;
  assert.match(sim.swallow(p, 'hotdog'), /coming back up/);
});

test('one too many: you pass out, can\'t do anything, and wake up somewhere', () => {
  const { sim, ps: [p, friend], run, click, act, got, notes } = setup(2);
  p.drunk = 95;
  p.inv[0] = { type: 'whiskey' };
  click(p);
  assert.ok(p.out);
  assert.equal(got(p, 'out').length, 1);
  assert.equal(sim.pose(p), 'sleep');
  assert.ok(notes(friend).some((t) => /Ann had one too many/.test(t)));
  act(p, 'use', { id: 'darts' });
  act(p, 'drop');
  assert.ok(p.inv[1], 'can\'t drop things in your sleep');
  run(BUZZ.sleep + 0.2);
  assert.equal(p.out, 0);
  assert.ok(p.drunk <= BUZZ.after);
  assert.ok(got(p, 'woke').at(-1).text);
  assert.ok(sim.canStand(p.x, p.z), 'not stuck in a wall');
});

test('being drunk ruins your aim, your legs are fine until the Zoomies wear off', () => {
  const { sim, ps: [p], run } = setup();
  const d = [0, 0, -1], off = () => { let sum = 0; for (let i = 0; i < 400; i++) { const [x, y] = sim.shaky(p, d); sum += Math.hypot(x, y); } return sum / 400; };
  assert.equal(sim.shaky(p, d), d, 'sober');
  p.drunk = BUZZ.wobble;
  assert.equal(off(), 0, 'one beer is nothing');
  p.drunk = 100;
  const bad = off();
  assert.ok(bad > 0.04 && bad <= BUZZ.aim, `${bad}`);
  assert.equal(wobble({ drunk: 60, high: 60 }), 1);
  p.drunk = 0;
  assert.equal(legs({}), 1);
  sim.swallow(p, 'zoomies');
  assert.equal(sim.pace(p), DRUGS.zoomies.speed);
  run(DRUGS.zoomies.seconds + 0.2);
  assert.ok(p.slowUntil > sim.t && !p.trip.zoomies);
  run(1);
  assert.equal(sim.pace(p), 1);
  assert.equal(legs({ slow: 3 }), DRUGS.zoomies.slow);
});

test('Numbskulls: it hurts less now, and more later', () => {
  const { sim, ps: [p], run } = setup();
  sim.swallow(p, 'numbskulls');
  sim.hurt(p, 60, { id: 0, kind: 'crash', name: 'A test', x: 0, z: 0 });
  assert.ok(Math.abs(p.hp - (100 - 60 * DRUGS.numbskulls.armor)) < 0.01, `${p.hp}`);
  const owed = 60 * (1 - DRUGS.numbskulls.armor) * DRUGS.numbskulls.later;
  assert.ok(Math.abs(p.owed - owed) < 0.01);
  run(DRUGS.numbskulls.seconds - 0.5);
  assert.equal(p.hp, PLAYER.hp);
  run(0.6);
  assert.ok(Math.abs(p.hp - (PLAYER.hp - owed)) < 0.5, `${p.hp}`);
  assert.equal(p.owed, 0);
});

test('going to bed drunk gives you a hangover, and coffee fixes it', () => {
  const { sim, ps: [p], run } = setup();
  p.drunk = 70;
  sim.clock = DAY.end - 0.01;
  run(0.2);
  assert.equal(p.drunk, 0);
  assert.ok(p.headUntil > sim.t);
  assert.ok(sim.status(p).head > 0);
  sim.swallow(p, 'coffee');
  assert.equal(sim.status(p).head, 0);
});

test('cops notice what\'s in your hand, but give you a second to put it away', () => {
  for (const quick of [true, false]) {
    const { sim, ps: [p], run, put, act, notes } = setup();
    put(p, 0, STREET);
    p.inv[0] = { type: 'moongum' };
    const cop = sim.addNpc('cop', { x: 6, z: STREET });
    const watch = (s) => { for (let i = 0; i < s / DT; i++) { put(cop, 6, STREET, Math.PI / 2); run(DT); } };
    watch(0.6);
    assert.ok(notes(p).some((t) => /Put that away/.test(t)));
    assert.equal(p.wanted, 0);
    if (quick) act(p, 'select', { slot: 1 });
    watch(1.5);
    assert.equal(p.wanted, quick ? 0 : 1);
  }
});

test('they don\'t see it from far away, or in your bag', () => {
  const { sim, ps: [p], run, put } = setup();
  put(p, 0, STREET);
  p.inv[0] = { type: 'zoomies' };
  p.inv[5] = { type: 'moongum' };
  const cop = sim.addNpc('cop', { x: MOB.sight + 3, z: STREET });
  const watch = (x) => { for (let i = 0; i < 40; i++) { put(cop, x, STREET, Math.PI / 2); run(DT); } };
  watch(MOB.sight + 3);
  p.sel = 1;
  watch(6);
  assert.equal(p.wanted, 0);
});

// ---- Pool -----------------------------------------------------------------------------------
const table = (sim) => { const g = sim.pool; return { g, only: (...keep) => g.balls.forEach((b, i) => { if (i && !keep.includes(i)) b.in = true; }), at: (i, x, z) => Object.assign(g.balls[i], { x, z, in: false }) }; };
// Puts a ball in front of a corner pocket with the white one right behind it
const setUp = (t, i) => { const q = POCKETS[0]; t.at(i, q.x + 0.12, q.z + 0.12); t.at(0, q.x + 0.4, q.z + 0.4); return { x: -1, z: -1, power: 0.12 }; };

test('pool: you take turns, and only the one whose turn it is can shoot', () => {
  const { sim, ps: [a, b], act, put, run } = setup(2);
  put(a, 2, 8.6); put(b, 2, 11.6);
  act(a, 'use', { id: 'pool' }); act(b, 'use', { id: 'pool' });
  const { g } = table(sim);
  assert.deepEqual(g.who, [a.id, b.id]);
  assert.equal(sim.status(a).hold, 'pool');
  act(b, 'poolShot', { x: 1, z: 0, power: 1 });
  assert.equal(g.shots, 0, 'not your turn');
  act(a, 'poolShot', { x: 0, z: 1, power: 0.1 });
  assert.equal(g.shots, 1);
  act(a, 'poolShot', { x: 0, z: 1, power: 0.1 });
  assert.equal(g.shots, 1, 'wait for the balls to stop');
  run(8);
  assert.equal(g.who[g.turn], b.id);
  act(b, 'poolLeave');
  assert.deepEqual([g.who, b.pool], [[a.id], false]);
  assert.equal(g.who[g.turn], a.id);
});

test('pool: everybody\'s window shows the same shot as the host', () => {
  const { sim, ps: [a, b], act, put, run, got } = setup(2);
  put(a, 2, 8.6);
  act(a, 'use', { id: 'pool' });
  for (const [x, z, power] of [[1, 0.012, 1], [0.3, 0.9, 0.7], [-0.8, 0.1, 0.9]]) {
    act(a, 'poolShot', { x, z, power });
    const m = JSON.parse(JSON.stringify(got(b, 'pool').at(-1))), balls = [];
    for (let i = 0; i < m.balls.length; i += 2) balls.push({ x: m.balls[i], z: m.balls[i + 1], vx: 0, vz: 0, in: m.balls[i] < 0 });
    strike(balls, ...m.shot);
    playOut(balls);
    sim.pool.balls.forEach((o, i) => assert.ok(o.in === balls[i].in && (o.in || (o.x === balls[i].x && o.z === balls[i].z)), `ball ${i}`));
    run(15);
  }
});

test('pool: sink one and you go again, sink the white one and you don\'t', () => {
  const { sim, ps: [a, b], act, put, run } = setup(2);
  put(a, 2, 8.6); put(b, 2, 11.6);
  act(a, 'use', { id: 'pool' }); act(b, 'use', { id: 'pool' });
  const t = table(sim);
  t.only(1, 2, BLACK);
  act(a, 'poolShot', setUp(t, 1));
  run(8);
  assert.ok(t.g.balls[1].in);
  assert.deepEqual([t.g.who[t.g.turn], t.g.score[a.id]], [a.id, 1]);
  t.at(0, POCKETS[0].x + 0.3, POCKETS[0].z + 0.3);
  act(a, 'poolShot', { x: -1, z: -1, power: 0.3 });
  run(8);
  assert.equal(t.g.who[t.g.turn], b.id);
  assert.ok(!t.g.balls[0].in, 'the white one comes back');
});

test('pool: the black one goes last, or you lose', () => {
  const { sim, ps: [p], act, put, run, notes } = setup();
  put(p, 2, 8.6);
  act(p, 'use', { id: 'pool' });
  let t = table(sim);
  act(p, 'poolShot', setUp(t, BLACK));
  run(8);
  assert.ok(notes(p).some((n) => /too early/.test(n)));
  run(5);
  t = table(sim);
  assert.deepEqual([t.g.shots, t.g.over, t.g.balls.some((b) => b.in)], [0, 0, false], 'a fresh rack');
  // Now the right way
  t.only(BLACK);
  t.g.sunk = BLACK - 1;
  act(p, 'poolShot', setUp(t, BLACK));
  run(8);
  assert.deepEqual(sim.records.pool, { name: 'Ann', shots: 1 });
  assert.equal(sim.held(p).type, 'beer', 'on the house');
});

test('pool: walking off, getting shot or leaving the game gives up your spot', () => {
  const { sim, ps: [a, b, c], act, put, run } = setup(3);
  [[a, 2, 8.6], [b, 2, 11.6], [c, 5, 10.1]].forEach(([p, x, z]) => { put(p, x, z); act(p, 'use', { id: 'pool' }); });
  assert.equal(sim.pool.who.length, 3);
  sim.hurt(a, 999, b);
  run(0.1);
  assert.deepEqual(sim.pool.who, [b.id, c.id]);
  sim.removePlayer(b.id);
  assert.deepEqual(sim.pool.who, [c.id]);
  sim.teleport(c, 0, STREET, 0);
  run(0.1);
  assert.deepEqual([sim.pool.who, c.pool], [[], false]);
});

test('pool: somebody who never shoots loses their turn', () => {
  const { sim, ps: [a, b], act, put, run } = setup(2);
  put(a, 2, 8.6); put(b, 2, 11.6);
  act(a, 'use', { id: 'pool' }); act(b, 'use', { id: 'pool' });
  run(36);
  assert.equal(sim.pool.who[sim.pool.turn], b.id);
});

test('the pool table itself: a full rack, nothing overlaps, and balls stay on it', () => {
  const balls = rackUp();
  assert.equal(balls.length, BLACK + 1);
  for (const a of balls) for (const b of balls) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= POOL.r * 2);
  assert.ok(firstHit(balls, 1, 0).who > 0);
  assert.equal(firstHit(balls, -1, 0).who, -1, 'a cushion');
  for (let i = 0; i < 12; i++) {
    strike(balls, Math.cos(i * 2), Math.sin(i * 2), 1);
    assert.ok(playOut(balls).seconds < 14);
    for (const b of balls) assert.ok(b.in || (b.x > POOL.x0 && b.x < POOL.x1 && b.z > POOL.z0 && b.z < POOL.z1));
    if (balls[0].in) Object.assign(balls[0], { x: 1.2, z: 10.1, in: false });
  }
});

// ---- Darts and the pool cue -------------------------------------------------------------------
const LINE = BOARD.x - DART.zero;
test('what every bit of the dartboard is worth', () => {
  assert.equal(dartScore(0, 0).points, 50);
  assert.equal(dartScore(0.03, 0).points, 25);
  assert.equal(dartScore(0.1, 0).points, 20);
  assert.equal(dartScore(0.148, 0).points, 60);
  assert.equal(dartScore(0.245, 0).points, 40);
  assert.equal(dartScore(0.3, 0).points, 0);
  assert.deepEqual([dartScore(0, 0.1).points, dartScore(-0.1, 0).points, dartScore(0, -0.1).points], [6, 3, 11], 'right, bottom and left');
  assert.equal(new Set(ORDER).size, 20);
});

test('three darts, a score, and your name on the wall', () => {
  const { sim, ps: [p], act, put, run, click, notes, got } = setup();
  put(p, LINE, BOARD.z);
  act(p, 'use', { id: 'darts' });
  assert.deepEqual([sim.held(p).type, sim.held(p).n], ['darts', 3]);
  for (let i = 0; i < 3; i++) { click(p, BOARD.x, BOARD.y, BOARD.z); run(1); }
  const [a, b, c] = got(p, 'stuck').map((m) => m.text);
  assert.ok(a && a === b && b === c, `${a} ${b} ${c}`);
  assert.equal(sim.records.darts.name, 'Ann');
  assert.ok(sim.records.darts.points >= 75, 'you hit what you aim at');
  assert.ok(notes(p).some((t) => /points/.test(t)));
  assert.equal(sim.held(p).type, 'gun', 'and your gun is back');
});

test('no standing right in front of the board', () => {
  const { sim, ps: [p], act, put, run, click } = setup();
  put(p, BOARD.x - 0.9, BOARD.z);
  act(p, 'use', { id: 'darts' });
  for (let i = 0; i < 3; i++) { click(p, BOARD.x, BOARD.y, BOARD.z); run(1); }
  assert.equal(sim.records.darts, null);
});

test('darts work on people too', () => {
  const { sim, ps: [a, b], act, put, run, click } = setup(2);
  put(a, LINE, BOARD.z);
  act(a, 'use', { id: 'darts' });
  put(b, LINE - 2, BOARD.z);
  click(a, b.x, b.y + 1.1, b.z);
  run(0.6);
  assert.equal(b.hp, 100 - DART.damage);
  const ped = sim.addNpc('ped', { x: LINE - 2, z: BOARD.z });
  put(b, LINE, 9); put(ped, LINE - 2, BOARD.z);
  click(a, ped.x, ped.y + 1.1, ped.z);
  run(0.6);
  assert.ok(ped.hp < 100 && ped.state === 'flee');
});

test('the pool cue hits people, and only lasts so long', () => {
  const { sim, ps: [a, b], act, put, run, click, notes, count } = setup(2);
  put(a, 6.3, 6);
  act(a, 'use', { id: 'rack' });
  assert.equal(sim.held(a).type, 'cue');
  for (let i = 0; i < CUE.snaps; i++) {
    put(a, 2, STREET); put(b, 2, STREET - 1.4);
    Object.assign(b, { hp: 100, fling: null, flungUntil: 0 });
    click(a, b.x, b.y + 1.2, b.z);
    assert.equal(b.hp, 100 - CUE.damage, `hit ${i + 1}`);
    run(CUE.cooldown + 0.1);
  }
  assert.equal(count(a, 'cue'), 0);
  assert.equal(sim.held(a).type, 'gun');
  assert.ok(notes(a).some((t) => /broke/.test(t)));
});

test('you can\'t hit Dale, but he remembers', () => {
  const { sim, ps: [p], put, act, click, got } = setup();
  put(p, 6.3, 6);
  act(p, 'use', { id: 'rack' });
  put(p, sim.dale.x, sim.dale.z - 1.2, Math.PI);
  assert.ok(inBar(p.x, p.z));
  click(p, sim.dale.x, 1.3, sim.dale.z);
  assert.equal(p.wanted, 0);
  assert.equal(got(p, 'swing').length, 1);
});

// ---- Throwing up ----------------------------------------------------------------------------
test('junk food and booze fill the vomit meter, and it settles again', () => {
  const { sim, ps: [p], run, act, got } = setup();
  sim.swallow(p, 'hotdog');
  assert.equal(p.sick, VOMIT.fills.hotdog, 'you can eat junk even when you\'re not hurt');
  sim.swallow(p, 'coffee');
  assert.equal(p.sick, VOMIT.fills.hotdog);
  run(VOMIT.settle - 1);
  assert.equal(p.sick, VOMIT.fills.hotdog);
  act(p, 'puke');
  assert.equal(got(p, 'puke').length, 0, 'not enough in there');
  sim.swallow(p, 'water');
  assert.ok(p.sick < 10);
  run(VOMIT.settle + 10);
  assert.equal(sim.status(p).sick, 0);
});

test('a full meter and G: it gets whoever is in front of you', () => {
  const { sim, ps: [p, friend], run, act, put, got, notes } = setup(2);
  put(p, 0, 22.3); put(friend, 0.4, 20.2 + 0.6);
  const ped = put(sim.addNpc('ped', { x: 0, z: 22 }), 0, 24), far = put(sim.addNpc('ped', { x: 0, z: 22 }), 9, 22.3);
  put(friend, -1.8, 22.3);
  p.yaw = Math.PI; // facing the pedestrian
  for (const food of ['hotdog', 'donuts', 'hotdog']) sim.swallow(p, food);
  assert.ok(sim.status(p).spill > 0);
  assert.ok(notes(p).some((t) => /Press G/.test(t)));
  act(p, 'puke'); act(p, 'puke');
  run(0.3);
  assert.ok(ped.gooUntil > sim.t);
  assert.equal(ped.state, 'flee');
  assert.ok(!far.gooUntil && !friend.gooUntil);
  p.yaw = Math.PI / 2; // turn while it's still coming
  run(0.3);
  assert.ok(friend.gooUntil > sim.t);
  assert.match(notes(friend).at(-1), /Ann threw up on you/);
  run(1);
  assert.deepEqual([got(p, 'puke').length, p.sick, p.spew, p.wanted], [1, 0, null, 0]);
});

test('a cop who gets it can\'t see you for a bit, but knows it was you', () => {
  const { sim, ps: [p], run, act, put } = setup();
  put(p, 0, 22.3, Math.PI);
  const cop = put(sim.addNpc('cop', { x: 0, z: 24 }), 0, 24);
  Object.assign(p, { sick: 100, fullAt: sim.t });
  act(p, 'puke');
  run(0.2);
  assert.equal(p.wanted, 1);
  assert.ok(!sim.copSees(cop, p));
  run(VOMIT.blind - 1);
  assert.ok(Math.hypot(cop.x, cop.z - 24) < 0.1, 'busy wiping');
  run(1.5);
  assert.ok(cop.dazed <= sim.t);
});

test('hold it too long and it comes out by itself', () => {
  const { sim, ps: [p], run, got } = setup();
  for (let i = 0; i < 3; i++) sim.swallow(p, 'hotdog');
  run(VOMIT.hold - 1);
  assert.equal(got(p, 'puke').length, 0);
  run(2);
  assert.equal(got(p, 'puke').length, 1);
});
