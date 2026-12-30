import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { GUN, TASER, PLAYER, WANTED, COP, PED } from '../shared/config.js';
import { moveActor } from '../shared/physics.js';
import { buildCity, SPAWNS, CURB } from '../shared/city.js';

const DT = 1 / 20;
function setup({ peds = 0, cops = 0, players = 1, jailer = false } = {}) {
  const log = [];
  const sim = new Sim({ seed: 7, peds, cops, jailer, traffic: 0, send: (id, m) => log.push({ id, ...m }) });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(`P${i + 1}`)));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const put = (c, x, z, yaw = 0) => { c.x = x; c.z = z; c.y = 0.12; c.yaw = yaw; c.history = []; c.path = null; };
  const aim = (p, c, h = 1.0) => [c.x - p.x, c.y + h - (p.y + PLAYER.eye), c.z - p.z];
  const unit = (v) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
  const shoot = (p, c, h) => sim.input(p.id, { t: 'fire', d: unit(aim(p, c, h)) });
  const slot = (p, type) => { sim.input(p.id, { t: 'select', slot: p.inv.findIndex((i) => i?.type === type) }); };
  return { sim, ps, log, run, put, shoot, slot };
}
// The south sidewalk: long, straight, open.
const Z = 22.3;

test('you start with the right stuff and swap it like the doc says', () => {
  const { sim, ps: [p] } = setup();
  assert.deepEqual(p.inv.filter(Boolean).map((i) => i.type), ['gun', 'taser', 'wallet', 'walkie', 'cuffs', 'cuffs']);
  assert.equal(p.cash, 27);
  assert.equal(p.debt, 0);
  sim.input(p.id, { t: 'swap', a: 0, b: 3 });
  assert.equal(p.inv[0].type, 'walkie');
  assert.equal(p.inv[3].type, 'gun');
  for (const bad of [{ a: -1, b: 2 }, { a: 0, b: 99 }, { a: 0.5, b: 1 }, { a: 'x', b: 1 }]) sim.input(p.id, { t: 'swap', ...bad });
  assert.equal(p.inv.filter(Boolean).length, 6);
});

test('drop with Q and pick up with E, without copying the item', () => {
  const { sim, ps: [p], run } = setup();
  sim.input(p.id, { t: 'drop' });
  assert.equal(p.inv[0], null);
  assert.equal(sim.items.size, 1);
  run(1);
  const [it] = sim.items.values();
  assert.ok(it.y < 1.3);
  sim.input(p.id, { t: 'use', id: it.id });
  sim.input(p.id, { t: 'use', id: it.id });
  assert.equal(sim.items.size, 0);
  assert.equal(p.inv.filter((i) => i?.type === 'gun').length, 1);
});

test('gun: runs dry, reloads, and never runs out of mags', () => {
  const { sim, ps: [p], run } = setup();
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < GUN.mag; i++) { sim.input(p.id, { t: 'fire', d: [0, 0, -1] }); run(0.25); }
    assert.equal(p.inv[0].ammo, 0);
    sim.input(p.id, { t: 'reload' });
    run(GUN.reload + 0.1);
    assert.equal(p.inv[0].ammo, GUN.mag);
  }
});

test('gun: cannot fire faster than allowed', () => {
  const { sim, ps: [p] } = setup();
  for (let i = 0; i < 10; i++) sim.input(p.id, { t: 'fire', d: [0, 0, -1] });
  assert.equal(p.inv[0].ammo, GUN.mag - 1);
});

test('friends can shoot each other with no wanted level, and respawn at the bar', () => {
  const { sim, ps: [a, b], put, shoot, run } = setup({ players: 2 });
  put(a, 0, Z); put(b, 6, Z);
  shoot(a, b, 1.62);
  assert.ok(b.dead);
  assert.equal(a.wanted, 0);
  run(PLAYER.respawn + 0.2);
  assert.equal(b.dead, 0);
  assert.equal(b.hp, PLAYER.hp);
  assert.ok(SPAWNS.some((s) => s.x === b.x && s.z === b.z));
});

test('walls stop bullets', () => {
  const { sim, ps: [a, b], put, shoot } = setup({ players: 2 });
  put(a, -14, 12); put(b, 0, 12);
  shoot(a, b);
  assert.equal(b.hp, PLAYER.hp);
});

test('taser stuns, only reaches so far, and has to recharge', () => {
  const { sim, ps: [a, b], put, shoot, slot, run } = setup({ players: 2 });
  slot(a, 'taser');
  put(a, 0, Z); put(b, TASER.range + 3, Z);
  shoot(a, b);
  assert.equal(b.stun, 0);
  run(TASER.cooldown + 0.1);
  put(a, 0, Z); put(b, 4, Z);
  shoot(a, b);
  assert.ok(b.stun > sim.t);
  assert.equal(b.hp, PLAYER.hp);
});

test('a crime a cop sees gets you wanted; one nobody sees does not', () => {
  for (const seen of [true, false]) {
    const { sim, ps: [p], put, shoot } = setup();
    const ped = sim.addNpc('ped', { x: 5, z: Z }), cop = sim.addNpc('cop', { x: seen ? 14 : -40, z: seen ? Z : -36 });
    put(p, 0, Z); put(ped, 5, Z); put(cop, cop.x, cop.z, Math.PI / 2);
    shoot(p, ped, 1.62);
    assert.ok(ped.dead);
    assert.equal(p.wanted, seen ? 2 : 0);
  }
});

test('a witness phones it in, unless you stop the call', () => {
  for (const stopped of [false, true]) {
    const { sim, ps: [p], put, shoot, run } = setup();
    const victim = sim.addNpc('ped', { x: 5, z: Z }), witness = sim.addNpc('ped', { x: 12, z: Z });
    put(p, 0, Z); put(victim, 5, Z); put(witness, 12, Z);
    shoot(p, victim, 1.62);
    assert.equal(p.wanted, 0);
    assert.equal(witness.state, 'flee');
    if (stopped) sim.hurt(witness, 999, p);
    run(PED.callDelay[1] + PED.callTime + 1);
    assert.equal(p.wanted, stopped ? 0 : 2);
  }
});

test('cops run you down, and saying nothing gets you locked up', () => {
  const { sim, ps: [p], put, run, log } = setup({ cops: 0 });
  const cop = sim.addNpc('cop', { x: 25, z: Z });
  put(p, 0, Z); put(cop, 25, Z, Math.PI / 2);
  sim.report(p, 1);
  run(8);
  assert.ok(p.talk, 'you get a chance to talk first');
  run(12);
  assert.ok(log.some((m) => m.t === 'busted' && m.id === p.id));
  assert.equal(p.wanted, 0);
  assert.ok(p.jail);
  assert.equal(p.inv.filter(Boolean).length, 0);
  assert.equal(p.evidence.length, 7, 'all your stuff, and your cash');
  assert.equal(p.cash, 0);
  assert.equal(sim.players.size, 1);
});

test('getting busted settles it: old witnesses do not call it in again', () => {
  const { sim, ps: [p], put, shoot, run } = setup();
  const victim = sim.addNpc('ped', { x: 5, z: Z }), witness = sim.addNpc('ped', { x: 12, z: Z });
  put(p, 0, Z); put(victim, 5, Z); put(witness, 12, Z);
  shoot(p, victim, 1.62);
  assert.ok(witness.report);
  sim.bust(p, { name: 'Officer Test' });
  run(PED.callDelay[1] + PED.callTime + 1);
  assert.equal(p.wanted, 0);
});

test('cops shoot back at killers', () => {
  const { sim, ps: [p], put, run, log } = setup();
  const cop = sim.addNpc('cop', { x: 15, z: Z });
  put(p, 0, Z); put(cop, 15, Z, Math.PI / 2);
  sim.report(p, 2);
  run(12);
  assert.ok(log.some((m) => m.t === 'shot' && m.by === cop.id && m.w === 'gun'));
  assert.ok(log.some((m) => m.t === 'hurt' && m.id === p.id));
});

test('hiding: cops lose you, but you stay wanted for a while', () => {
  const { sim, ps: [p], put, run } = setup();
  put(p, 0, Z);
  sim.report(p, 1);
  run(WANTED.lostAfter + 1);
  assert.equal(sim.status(p).hot, false);
  run(WANTED.duration - WANTED.lostAfter - 3);
  assert.equal(p.wanted, 1);
  run(5);
  assert.equal(p.wanted, 0);
});

test('no teleporting, and junk from a player is ignored', () => {
  const { sim, ps: [p], run } = setup();
  const { x, z } = p;
  run(0.05);
  sim.input(p.id, { t: 'move', n: p.tp, x: 40, y: 0, z: -30, yaw: 0, pitch: 0 });
  assert.equal(p.x, x);
  assert.equal(p.z, z);
  for (const junk of [null, 5, 'hi', [], {}, { t: 'move' }, { t: 'move', n: p.tp, x: NaN }, { t: 'fire' }, { t: 'fire', d: [1e9, 0, 0] },
    { t: 'fire', d: 'abc' }, { t: 'use', id: {} }, { t: 'select', slot: 99 }, { t: '__proto__' }]) sim.input(p.id, junk);
  run(0.5);
  assert.equal(p.inv[0].ammo, GUN.mag);
});

test('seven is too many', () => {
  const { sim } = setup({ players: 6 });
  assert.equal(sim.addPlayer('seventh'), null);
});

test('the full city runs for 3 minutes: nobody gets stuck or walks into a wall', () => {
  const { sim, run } = setup({ peds: PED.count, cops: COP.count, jailer: true });
  const walls = sim.city.solids.filter((s) => s.y0 < 1.5 && s.y1 > 0.5);
  const travelled = new Map(), last = new Map();
  let worst = 0;
  for (let i = 0; i < 180 * 20; i++) {
    const t0 = performance.now();
    sim.step(DT);
    worst = Math.max(worst, performance.now() - t0);
    if (i % 10) continue;
    for (const n of sim.npcs.values()) {
      if (n.kind === 'dale') continue;
      const inside = walls.find((s) => n.x > s.x0 && n.x < s.x1 && n.z > s.z0 && n.z < s.z1);
      assert.ok(!inside, `${n.name} is inside a wall at ${n.x.toFixed(1)}, ${n.z.toFixed(1)}`);
      const l = last.get(n.id);
      if (l) travelled.set(n.id, (travelled.get(n.id) || 0) + Math.hypot(n.x - l.x, n.z - l.z));
      last.set(n.id, { x: n.x, z: n.z });
    }
  }
  for (const [id, d] of travelled) if (!sim.npcs.get(id)?.post) assert.ok(d > 20, `${sim.npcs.get(id).name} only moved ${d.toFixed(1)} m`);
  assert.ok(worst < 200, `slowest tick took ${worst.toFixed(0)} ms`);
});

test('walking: walls block you, curbs do not, and you can walk out of the bar both ways', () => {
  const { solids } = buildCity();
  const walk = (x, z, vx, vz, s) => {
    const a = { x, y: CURB, z, vx: 0, vy: 0, vz: 0, grounded: true };
    for (let i = 0; i < s * 60; i++) { a.vx = vx; a.vz = vz; moveActor(a, 1 / 60, solids); }
    return a;
  };
  assert.ok(walk(-2, 17, 0, 4, 2).z > 22, 'front door');
  assert.ok(walk(4.9, 8, 0, -4, 1.5).z < 4, 'back door');
  assert.ok(walk(-4.2, 17, 0, 4, 3).z < 20.7, 'front wall');
  const street = walk(-2, 23, 0, 4, 2);
  assert.ok(street.y < 0.01, 'stepped down onto the road');
  assert.ok(walk(-2, 30, 0, -4, 1.8).y > 0.1, 'stepped up onto the sidewalk');
});
