import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { Nav } from '../server/nav.js';
import { CROWD } from '../shared/config.js';
import { buildCity, inTown } from '../shared/city.js';
import { MAP, ROADS, LANES, CORNERS, BLOCKS, MORE_PARKED, areaAt, isRoad, lanesAt } from '../shared/map.js';
import { near } from '../shared/near.js';
import { rayCity, canSee } from '../shared/physics.js';
import { seededRandom } from '../shared/random.js';
import { SHOPS } from '../shared/shops.js';

const DT = 1 / 20, city = buildCity(), nav = new Nav(city.solids);
const walk = (from, to) => {
  let [x, z] = from, far = 0;
  for (let i = 0; i < 40; i++) {
    const path = nav.route(x, z, ...to);
    if (!path) return null;
    for (const p of path) { far += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
    if (Math.hypot(x - to[0], z - to[1]) < 1.5) return far;
  }
  return null;
};

test('the whole city is there, and it is the same one for everybody', () => {
  const again = buildCity();
  assert.equal(JSON.stringify(again.solids), JSON.stringify(city.solids));
  assert.deepEqual([again.visuals.length, again.signs.length], [city.visuals.length, city.signs.length]);
  for (const v of city.visuals) assert.ok([v.x, v.y, v.z, v.sx, v.sy, v.sz].every(Number.isFinite) && v.sx > 0 && v.sy > 0 && v.sz > 0, `a broken ${v.shape}`);
  assert.ok(BLOCKS.length > 25 && ROADS.length > 15);
});

test('nothing is built on a street', () => {
  for (const s of city.solids) {
    if (s.x0 > 900 || s.glass || s.y0 > 2 || s.y1 < 0.5 || s.prop !== undefined) continue;
    const xs = [s.x0 + 0.05, (s.x0 + s.x1) / 2, s.x1 - 0.05], zs = [s.z0 + 0.05, (s.z0 + s.z1) / 2, s.z1 - 0.05];
    for (const x of xs) for (const z of zs) assert.ok(!isRoad(x, z), `something on the road at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  for (const c of MORE_PARKED) assert.ok(isRoad(c.x, c.z), `${c.name} is parked on a street`);
});

test('every lane stays on the road, without gaps, and lets you change your mind at a corner', () => {
  let choices = 0;
  LANES.forEach((l, lane) => l.forEach((p, i) => {
    const q = l[(i + 1) % l.length];
    assert.ok(isRoad(p.x, p.z), `lane ${lane} leaves the road at ${p.x}, ${p.z}`);
    assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 1.3, `lane ${lane} jumps`);
    choices = Math.max(choices, lanesAt(lane, i).length);
  }));
  assert.ok(choices > 3);
  assert.ok(CORNERS.filter((c) => c.busy).length > 30);
});

test('you can walk to every part of town and to every store', () => {
  for (const b of BLOCKS) assert.ok(walk([0, 29], [b.x0 + 1, b.z0 + 1]), `a way to the ${b.kind} at ${b.x0}, ${b.z0}`);
  for (const s of Object.values(SHOPS)) {
    if (s.street) continue;
    const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[s.face];
    assert.ok(walk([0, 29], [s.x + dx * 1.2, s.z + dz * 1.2]), `a way to ${s.name}`);
  }
  assert.ok(walk([-228, -190], [234, 190]) > 600, 'from one end to the other');
});

test('the edge of the city holds, and houses count as walls', () => {
  assert.ok(inTown(MAP.x0 + 2, 0) && inTown(-190, 57) && !inTown(0, 40) && !inTown(MAP.x1 + 1, 0));
  for (const [x, z, dx, dz] of [[-231, 0, -1, 0], [235, 10, 1, 0], [0, -191, 0, -1], [0, 191, 0, 1]]) assert.ok(city.solids.some((s) => [0, 1, 2, 3, 4, 5].some((d) => x + dx * d > s.x0 - 0.5 && x + dx * d < s.x1 + 0.5 && z + dz * d > s.z0 - 0.5 && z + dz * d < s.z1 + 0.5 && s.y1 > 20)), `a way out at ${x}, ${z}`);
  assert.equal(areaAt(0, 0), 'OLD TOWN');
  assert.equal(areaAt(0, 89), 'TIPSY PARK');
});

test('looking up walls by where they are finds exactly the same ones as checking them all', () => {
  const rnd = seededRandom(8), all = [...city.solids], at = () => [MAP.x0 + rnd() * (MAP.x1 - MAP.x0), MAP.z0 + rnd() * (MAP.z1 - MAP.z0)];
  for (let i = 0; i < 1500; i++) {
    const [x, z] = at(), r = rnd() * 6, touching = (s) => s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r;
    assert.deepEqual(near(city.solids, x - r, z - r, x + r, z + r).filter(touching).map((s) => s.n), all.filter(touching).map((s) => s.n));
    const [bx, bz] = at(), dx = bx - x, dz = bz - z, l = Math.hypot(dx, dz);
    assert.equal(rayCity(x, 1.5, z, dx / l, 0, dz / l, l, city.solids), rayCity(x, 1.5, z, dx / l, 0, dz / l, l, all));
    assert.equal(canSee(x, 1.6, z, bx, 1.2, bz, city.solids), canSee(x, 1.6, z, bx, 1.2, bz, all));
  }
});

test('the crowd is wherever you are, and nobody pops up in front of you', () => {
  const sim = new Sim({ seed: 6 }), p = sim.players.get(sim.addPlayer('Ann'));
  const around = (kind) => [...sim.npcs.values()].filter((n) => n.kind === kind && !n.car && !n.shop && Math.hypot(n.x - p.x, n.z - p.z) < 100).length;
  sim.teleport(p, -190, 49, 0);
  const was = new Map();
  for (let i = 0; i < 30 / DT; i++) {
    sim.step(DT);
    p.hp = 100;
    for (const n of sim.npcs.values()) {
      const o = was.get(n.id);
      if (o && Math.hypot(n.x - o.x, n.z - o.z) > 4 && !n.car && !o.car) assert.ok(Math.hypot(n.x - p.x, n.z - p.z) > 30, `${n.name} appeared out of nowhere`);
      was.set(n.id, { x: n.x, z: n.z, car: n.car });
    }
  }
  assert.ok(around('ped') > 12, `${around('ped')} people around`);
  assert.ok(around('cop') >= 2, `${around('cop')} cops around`);
  assert.ok([...sim.cars.values()].filter((c) => c.ai && Math.hypot(c.x - p.x, c.z - p.z) < CROWD.sight).length > 4, 'and some traffic');
});

test('you only hear about what is close, and always about your friends', () => {
  const sim = new Sim({ seed: 2 }), a = sim.players.get(sim.addPlayer('Ann')), b = sim.players.get(sim.addPlayer('Ben'));
  sim.teleport(a, -220, 180, 0); sim.teleport(b, 232, -180, 0);
  sim.step(DT);
  const all = sim.snapshot(), mine = sim.snapshotFor(a, all);
  assert.ok(mine.people.some((p) => p[0] === b.id) && mine.people.some((p) => p[0] === a.id));
  assert.ok(mine.people.length < all.people.length && mine.cars.length < all.cars.length);
  for (const p of mine.people) if (!sim.players.has(p[0])) assert.ok(Math.abs(p[1] - a.x) <= CROWD.sight && Math.abs(p[3] - a.z) <= CROWD.sight);
});

test('cops chase you across town', () => {
  const sim = new Sim({ seed: 3, peds: 0, cops: 1, traffic: 0, jailer: false }), p = sim.players.get(sim.addPlayer('Ann')), cop = [...sim.npcs.values()].find((n) => n.kind === 'cop');
  sim.teleport(p, 120, 57, 0);
  Object.assign(cop, { x: -100, z: 57, path: null });
  const from = Math.hypot(cop.x - p.x, cop.z - p.z);
  for (let i = 0; i < 25 / DT; i++) { sim.goTo(cop, p.x, p.z, true); sim.step(DT); if (!sim.npcs.has(cop.id)) break; }
  assert.ok(Math.hypot(cop.x - p.x, cop.z - p.z) < from - 40, 'and gets a lot closer');
});
