// Paying cops off, the prison wallet, empty hands, and getting away with things.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { tidySave } from '../server/saves.js';
import { Nav } from '../server/nav.js';
import { CELL, WING, buildCity, inStation } from '../shared/city.js';
import { COP, INVENTORY, JAIL, TALK, WANTED, bribePrice } from '../shared/config.js';

const DT = 1 / 20, Z = 22.3, STASH = INVENTORY.stash;
function setup(players = 1) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, send: (id, m) => log.push({ to: id, ...m }) });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(`P${i + 1}`)));
  const put = (c, x, z = Z, yaw = 0) => Object.assign(c, { x, z, y: 0.12, yaw, history: [], path: null });
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, o = {}) => sim.input(p.id, { t, ...o });
  const cop = (x, z = Z, yaw = 0) => put(sim.addNpc('cop', { x, z }), x, z, yaw);
  const hold = (p, type) => act(p, 'select', { slot: p.inv.findIndex((i) => i?.type === type) });
  return { sim, ps, log, put, run, act, cop, hold };
}

test('a bribe makes every cop forget about you, whatever you did', () => {
  for (const level of [1, 2, 3]) {
    const { sim, ps: [p], put, act, cop } = setup();
    put(p, 0);
    const near = cop(1.5), far = cop(12, Z, Math.PI / 2);
    p.wanted = level;
    p.cash = bribePrice(level) - 1;
    near.target = far.target = p.id;
    act(p, 'use', { id: near.id });
    assert.deepEqual([p.wanted, p.cash], [level, bribePrice(level) - 1], 'a dollar short');
    p.cash += 6;
    sim.t += 1;
    act(p, 'use', { id: near.id });
    assert.deepEqual([p.wanted, p.cash, near.target, far.target], [0, 5, null, null]);
  }
});

test('a cop you paid sees nothing, but the others still do, and it wears off', () => {
  const { sim, ps: [p], put, act, cop, hold } = setup();
  put(p, 0);
  p.cash = 100;
  const n = cop(1.5, Z, Math.PI / 2), victim = put(sim.addNpc('ped', { x: 0, z: Z }), -2);
  act(p, 'use', { id: n.id });
  assert.equal(p.cash, 100, 'just talking');
  sim.t += 1;
  hold(p, 'wallet');
  act(p, 'use', { id: n.id });
  assert.equal(p.cash, 100 - TALK.lookAway);
  sim.t += 1;
  act(p, 'use', { id: n.id });
  assert.equal(p.cash, 100 - TALK.lookAway, 'only pays once');
  sim.crime(p, 1, victim);
  assert.equal(p.wanted, 0);
  const other = cop(5, Z, Math.PI / 2);
  sim.crime(p, 1, victim);
  assert.equal(p.wanted, 1);
  sim.settle(p);
  sim.npcs.delete(other.id);
  sim.t += TALK.blind + 1;
  sim.crime(p, 1, victim);
  assert.equal(p.wanted, 1);
});

test('tasing the cop you paid ends the deal', () => {
  const { sim, ps: [p], put, cop } = setup();
  put(p, 0);
  const n = cop(2);
  n.paid.set(p.id, sim.t + 100);
  sim.crime(p, 1, n);
  assert.equal(p.wanted, 1);
  assert.ok(!sim.paidOff(n, p));
});

test('cops behind you and far away miss things now', () => {
  const { sim, ps: [p], put, cop } = setup();
  const victim = put(sim.addNpc('ped', { x: 0, z: Z }), -2);
  put(p, 0);
  cop(COP.ears + 4, Z, -Math.PI / 2); // looking the other way
  sim.crime(p, 1, victim);
  assert.equal(p.wanted, 0);
});

test('the prison wallet: one thing, and it stays put when they lock you up', () => {
  const { sim, ps: [p], put, act, run } = setup();
  p.inv[5] = { type: 'paperclip' };
  act(p, 'swap', { a: 5, b: STASH });
  assert.equal(p.stash.type, 'paperclip');
  assert.equal(p.inv[5], null);
  assert.equal(p.inv.length, INVENTORY.hotbar + INVENTORY.bag);
  sim.bust(p, { name: 'Officer Test' });
  assert.equal(p.inv.filter(Boolean).length, 0);
  assert.equal(p.stash.type, 'paperclip');
  act(p, 'swap', { a: STASH, b: 0 });
  assert.deepEqual([p.stash, p.inv[0].type], [null, 'paperclip']);
  put(p, CELL.door, CELL.z0 + 1);
  act(p, 'use', { id: 'cell' });
  run(JAIL.pins * 0.3);
  act(p, 'picked');
  assert.ok(sim.cellOpen);
});

test('your wallet in there means your cash stays too, and a cop will take it to open the cell', () => {
  const { sim, ps: [p], put, act, cop } = setup();
  p.cash = 150;
  act(p, 'swap', { a: p.inv.findIndex((i) => i?.type === 'wallet'), b: STASH });
  sim.bust(p, { name: 'Officer Test' });
  assert.equal(p.cash, 150);
  put(p, CELL.door, CELL.z0 + 1);
  const n = cop(CELL.door, CELL.z0 - 1);
  act(p, 'use', { id: n.id });
  act(p, 'answer', { i: p.talk.options.findIndex((o) => o.type === 'pay') });
  assert.deepEqual([p.cash, p.jail, sim.cellOpen], [150 - TALK.bigBribe, null, true]);
});

test('the prison wallet is in the save, and payday doesn\'t hand out a second gun', () => {
  const { sim, ps: [p], act } = setup();
  act(p, 'swap', { a: 0, b: STASH });
  assert.equal(p.stash.type, 'gun');
  sim.payday(p, true);
  assert.equal([...p.inv, p.stash].filter((i) => i?.type === 'gun').length, 1);
  const saved = tidySave(JSON.parse(JSON.stringify(sim.toSave())));
  assert.equal(saved.people[0].stash.type, 'gun');
  assert.equal(tidySave({ people: [{ name: 'Old' }] }).people[0].stash, null, 'saves from before still work');
});

test('empty hands: nothing to shoot or drop, and pickups go in your pockets', () => {
  const { sim, ps: [p], put, act, log } = setup();
  put(p, 0);
  act(p, 'select', { slot: -1 });
  assert.equal(p.sel, -1);
  const had = p.inv.filter(Boolean).length, { ammo } = p.inv[0];
  act(p, 'fire', { d: [0, 0, -1] }); act(p, 'drop'); act(p, 'reload');
  assert.deepEqual([p.inv.filter(Boolean).length, p.inv[0].ammo, sim.items.size], [had, ammo, 0]);
  sim.placeItem({ type: 'coffee' }, 0, 1, Z - 0.5);
  act(p, 'use', { id: [...sim.items.keys()][0] });
  assert.ok(p.inv.some((i) => i?.type === 'coffee'));
  assert.ok(!Object.hasOwn(p.inv, '-1'));
  sim.handOver(p, { type: 'beer' });
  assert.equal(sim.held(p).type, 'beer', 'unless somebody puts it in your hand');
  assert.ok(log.some((m) => m.t === 'hand' && m.slot === p.sel));
  for (const slot of [-2, 3, 0.5, null, 'x']) act(p, 'select', { slot });
  assert.equal(sim.held(p).type, 'beer');
  for (const [a, b] of [[-1, 12], [12, 12], [13, 0], [12, 'x']]) act(p, 'swap', { a, b });
  assert.equal(p.stash, null);
});

test('stay out of sight and they give up in a couple of minutes', () => {
  assert.ok(WANTED.duration <= 180);
});

test('you can walk to every room in the station, and out the back', () => {
  const city = buildCity(), nav = new Nav(city.solids);
  const rooms = { 'front door': [-16, -22.5], lobby: [-13, -14], 'big room': [-20.4, -6], chief: [-22.7, -3], booking: [-8.2, -9.5], evidence: [-25, 3.7], lockers: [-23.2, 9.5], briefing: [-22.4, 16.5], interrogation: [-18.7, 4.4], watching: [-18.2, 7], break: [-18.4, 15], 'back door': [-20.4, 22] };
  for (const [name, [x, z]] of Object.entries(rooms)) {
    const at = nav.point(nav.nearest(x, z));
    assert.ok(Math.hypot(at.x - x, at.z - z) < 0.6, name);
    if (!name.endsWith('door')) assert.ok(inStation(x, z), name);
  }
  assert.ok(inStation((WING.x0 + WING.x1) / 2, WING.z1 - 1) && !inStation(-14, 10), 'the alley next to it is outside');
});
