// Getting to know people, places to hide, Agnes's errands and what she sells you after that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { AGNES } from '../server/mob.js';
import { DEBT } from '../server/smalltalk.js';
import { BOOM, DAY, FRIENDS, GUNS, MOB, PED, PLAYER } from '../shared/config.js';
import { GEAR, GOODS, OUT, SHOPS, WORTH } from '../shared/shops.js';
import { DROP, HIDEOUTS, hideout, lairAt, levelOf } from '../shared/town.js';
import { WEAK, groundHeight, inBack } from '../shared/city.js';
import { inHome } from '../shared/home.js';

const DT = 1 / 20, STREET = 29;
function setup(players = 1, { start = 'night', ...o } = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: true, regulars: true, start, send: (id, m) => log.push({ ...m, to: id }), ...o });
  const ps = Array.from({ length: players }, (_, i) => sim.players.get(sim.addPlayer(['Ann', 'Ben', 'Cat'][i])));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, m = {}) => sim.input(p.id, { t, ...m });
  const put = (c, x, z, yaw = 0) => Object.assign(c, { x, z, y: groundHeight(x, z), yaw, pitch: 0, history: [], path: null });
  const notes = (p) => log.filter((m) => m.t === 'note' && m.to === p.id).map((m) => m.text);
  const got = (p, t) => log.filter((m) => m.t === t && m.to === p.id);
  const who = (name) => [...sim.npcs.values()].find((n) => n.name === name);
  // Walk up to somebody and press E
  const meet = (p, n) => { p.talkAt = 0; put(p, n.x - Math.sin(n.yaw) * 0.9, n.z - Math.cos(n.yaw) * 0.9); act(p, 'use', { id: n.id }); };
  const say = (p, type) => act(p, 'answer', { i: p.talk.options.findIndex((k) => k.type === type) });
  const use = (p, id) => { const s = sim.city.spots.find((k) => k.id === id); put(p, s.x, s.z); act(p, 'use', { id }); };
  const buy = (p, shop, k, pay = 'cash') => { run(0.15); const s = SHOPS[shop], [x, z] = OUT[s.face]; put(p, s.x + x * 0.8, s.z + z * 0.8); act(p, 'buy', { shop, k, pay }); return got(p, 'shop').at(-1); };
  const count = (p, type) => p.inv.filter((i) => i?.type === type).length;
  const aim = (p, x, y, z) => { const d = [x - p.x, y - p.y - PLAYER.eye, z - p.z], l = Math.hypot(...d); return d.map((v) => v / l); };
  // Somebody far enough away for Agnes to have business with
  const local = (x, z, mood) => { const n = sim.addNpc('ped', { x, z }); put(n, x, z); if (mood) n.mood = mood; return n; };
  return { sim, ps, log, run, act, put, notes, got, who, meet, say, use, buy, count, aim, local };
}

// ---- Friends --------------------------------------------------------------------------------
test('saying the right thing makes friends, and saying the wrong thing doesn\'t', () => {
  const { sim, ps: [p], who, meet, say, got } = setup();
  const omar = who('Omar Haddad'); // he's tired, so be nice
  meet(p, omar);
  assert.equal(sim.status(p).hold, 'talk');
  assert.ok(got(p, 'talk').at(-1).options.length >= 3);
  say(p, 'nice');
  assert.equal(p.friends[omar.name], FRIENDS.best);
  assert.ok(p.talk, 'one more round');
  say(p, 'bye');
  assert.equal(p.talk, null);
  const walt = who('Walt Humphrey');
  meet(p, walt);
  const wrong = p.talk.options.find((o) => !['brag', 'joke', 'nice', 'bye'].includes(o.type));
  say(p, wrong.type);
  assert.deepEqual([p.friends[walt.name], p.talk], [FRIENDS.bad, null]);
});

test('there\'s always something great to say to anybody, every time', () => {
  const { sim, ps: [p], meet, local } = setup();
  for (let n = local(10, STREET); n.name !== 'Somebody'; n = local(10, STREET)) {
    const { best } = sim.aboutThem(n);
    meet(p, n);
    const types = p.talk.options.map((o) => o.type);
    assert.ok(types.includes(best), `${n.mood}: ${types}`);
    assert.equal(types.at(-1), 'bye');
    assert.equal(new Set(types).size, types.length);
    sim.endTalk(p);
    sim.npcs.delete(n.id);
  }
});

test('a present, and their favorite present', () => {
  const { ps: [p], who, meet, say, count } = setup();
  const omar = who('Omar Haddad'), tina = who('Tina Vance');
  p.inv[8] = { type: 'coffee' }; // what he likes best
  meet(p, omar);
  say(p, 'gift');
  assert.deepEqual([p.friends[omar.name], count(p, 'coffee')], [FRIENDS.favorite, 0]);
  say(p, 'bye');
  p.inv[8] = { type: 'hotdog' };
  meet(p, tina);
  say(p, 'gift');
  assert.equal(p.friends[tina.name], FRIENDS.gift);
});

test('nobody wants to talk all day long', () => {
  const { sim, ps: [p], run, who, meet, say } = setup();
  const omar = who('Omar Haddad');
  meet(p, omar); say(p, 'nice'); say(p, 'bye');
  run(1);
  meet(p, omar);
  assert.equal(p.talk, null);
  run(FRIENDS.again);
  meet(p, omar);
  assert.ok(p.talk);
  assert.equal(levelOf(p.friends[omar.name]), 0);
  sim.endTalk(p);
});

test('friends pay less, and get more for their stuff', () => {
  const { sim, ps: [p], buy } = setup();
  p.cash = 500;
  buy(p, 'mart', 'coffee');
  assert.equal(p.cash, 500 - GOODS.coffee.price);
  p.friends[SHOPS.mart.who[0]] = FRIENDS.levels[1];
  p.cash = 500;
  buy(p, 'mart', 'hotdog');
  assert.equal(p.cash, 500 - Math.ceil(GOODS.hotdog.price * FRIENDS.deal));
  const shown = sim.wares(p, SHOPS.mart).find((g) => g.k === 'hotdog');
  assert.equal(shown.was, GOODS.hotdog.price);
  p.friends[SHOPS.pawn.who[0]] = FRIENDS.levels[1];
  p.cash = 0;
  buy(p, 'stuff', 'taser');
  if (p.cash) assert.ok(p.cash >= WORTH.taser);
});

test('you can\'t get rich buying from one friend and selling to another', () => {
  for (const [type, worth] of Object.entries(WORTH)) {
    const best = Math.round(worth / FRIENDS.deal);
    if (GOODS[type]) assert.ok(best <= Math.ceil(GOODS[type].price * FRIENDS.deal), type);
    if (GEAR[type]) assert.ok(best <= GEAR[type], `${type} from the station`);
  }
});

test('the ones without a store only sell to people they know', () => {
  const { ps: [p], who, meet, buy, count, got } = setup();
  const kev = who(SHOPS.kev.who[0]);
  p.cash = 100;
  buy(p, 'kev', 'moongum');
  assert.equal(count(p, 'moongum'), 0);
  p.friends[kev.name] = FRIENDS.levels[0];
  meet(p, kev);
  assert.equal(got(p, 'shop').at(-1).id, 'kev');
  buy(p, 'kev', 'moongum');
  assert.equal(count(p, 'moongum'), 1);
  assert.equal(buy(p, 'kev', 'zoomies', 'card').how, 'no', 'cash only');
});

test('people remember what you did to them, but not forever', () => {
  const { sim, ps: [p], who, meet, run } = setup();
  const omar = who('Omar Haddad');
  p.friends[omar.name] = 10;
  sim.hurt(omar, 10, p);
  assert.equal(p.friends[omar.name], 10 + FRIENDS.hurt);
  Object.assign(omar, { state: 'walk', path: null });
  run(0.1);
  Object.assign(omar, { state: 'walk' });
  meet(p, omar);
  assert.equal(p.talk, null, 'not talking to you');
  sim.forgive(p);
  assert.ok(p.friends[omar.name] > FRIENDS.hate);
  sim.forgive(p);
  assert.equal(p.friends[omar.name], undefined);
});

test('your friends don\'t call the cops on you', () => {
  for (const pals of [true, false]) {
    const { sim, ps: [p], run, put, local } = setup();
    const victim = local(5, STREET), witness = local(9, STREET);
    if (pals) p.friends[witness.name] = FRIENDS.levels[1];
    put(p, 0, STREET);
    sim.shoot(p, 'gun', p.x, p.y + 1.62, p.z, [1, 0, 0]);
    assert.ok(victim.dead || victim.hp < PED.hp);
    run(PED.callDelay[1] + PED.callTime + 1);
    if (pals) assert.notEqual(witness.report?.id, p.id);
    else assert.ok(p.wanted > 0);
  }
});

test('best friends slip you some cash, once a day', () => {
  const { sim, ps: [p], who, meet, run } = setup();
  const omar = who('Omar Haddad');
  p.friends[omar.name] = FRIENDS.levels[2];
  meet(p, omar);
  const [lo, hi] = FRIENDS.favor;
  assert.ok(p.cash >= 27 + lo && p.cash <= 27 + hi);
  const had = p.cash;
  run(1);
  meet(p, omar);
  sim.endTalk(p);
  assert.equal(p.cash, had);
});

test('drinks for everybody: the whole bar likes you, and your friends get a beer', () => {
  const { sim, ps: [a, b], put, count, local } = setup(2);
  const n = local(0, 6), out = local(0, STREET);
  put(a, -4, 6); put(b, -3, 6);
  sim.buyRound(a);
  assert.deepEqual([a.friends[n.name], a.friends[out.name]], [FRIENDS.round, undefined]);
  assert.deepEqual([count(a, 'beer'), count(b, 'beer')], [1, 1]);
});

// ---- Places to hide --------------------------------------------------------------------------
test('every hideout: friends get in, strangers don\'t, and there\'s a way back out', () => {
  const { sim, ps: [p], use, run } = setup();
  for (const h of HIDEOUTS) {
    use(p, `door:${h.id}`);
    assert.equal(lairAt(p.x, p.z), undefined, `${h.name} is locked`);
    if (h.jobs) p.jobs = h.jobs; else p.friends[h.who[0]] = FRIENDS.levels[1];
    use(p, `door:${h.id}`);
    assert.equal(lairAt(p.x, p.z)?.id, h.id);
    assert.ok(sim.canStand(p.x, p.z), 'room to stand');
    for (const s of h.room.spots) assert.ok(sim.canStand(s.x, s.z) && lairAt(s.x, s.z) === h);
    run(0.2);
    use(p, `exit:${h.id}`);
    assert.equal(lairAt(p.x, p.z), undefined);
    assert.ok(Math.hypot(p.x - h.x, p.z - h.z) < 1.5 && sim.canStand(p.x, p.z), `outside ${h.name}`);
    assert.ok(sim.nav.path(0, STREET, p.x, p.z, { rushing: true }), 'and you can walk away from there');
  }
});

test('one friend in the group is enough, once they\'re inside', () => {
  const { ps: [a, b], use } = setup(2);
  a.friends['Omar Haddad'] = FRIENDS.levels[1];
  use(b, 'door:hotel');
  assert.equal(lairAt(b.x, b.z), undefined);
  use(a, 'door:hotel');
  use(b, 'door:hotel');
  assert.equal(lairAt(b.x, b.z)?.id, 'hotel');
});

test('hiding out: not with the cops behind you, but you can sleep there when you\'re very wanted', () => {
  const { sim, ps: [p], use, run } = setup();
  p.friends['Omar Haddad'] = FRIENDS.levels[1];
  Object.assign(p, { wanted: 3 });
  sim.spotted(p);
  use(p, 'door:hotel');
  assert.equal(lairAt(p.x, p.z), undefined, 'lose them first');
  p.seenAt = -99;
  use(p, 'door:hotel');
  use(p, 'couch:hotel');
  assert.equal(p.rest, 'couch');
  run(DAY.nod + 0.2);
  assert.ok(sim.isMorning() && sim.day === 2);
  assert.deepEqual([lairAt(p.x, p.z)?.id, p.wanted, p.jail], ['hotel', 3, null], 'safe and sound');
  use(p, 'couch:hotel');
  run(DAY.nod + 0.2);
  assert.ok(!sim.isMorning());
  assert.equal(lairAt(p.x, p.z)?.id, 'hotel');
});

test('sleeping on a friend\'s couch when you\'re not in trouble works too', () => {
  const { sim, ps: [p], use, run } = setup();
  p.friends['Tina Vance'] = FRIENDS.levels[1];
  use(p, 'door:tattoo');
  use(p, 'couch:tattoo');
  run(DAY.nod + 0.2);
  assert.equal(lairAt(p.x, p.z)?.id, 'tattoo');
  use(p, 'exit:tattoo');
  assert.equal(sim.goalOf(p), 'uniform');
  assert.ok(!inHome(p.x, p.z) && !inBack(p.x, p.z));
});

// ---- Agnes ------------------------------------------------------------------------------------
const knowsAgnes = (p, jobs = 0) => { p.friends[AGNES] = FRIENDS.levels[0]; p.jobs = jobs; };

test('Agnes only talks business once she knows you', () => {
  const { sim, ps: [p], who, meet, say, got, local } = setup();
  local(0, -30);
  p.inv[8] = { type: 'donuts' };
  meet(p, who(AGNES));
  assert.equal(got(p, 'shop').length, 0);
  say(p, 'gift');
  if (p.talk) sim.endTalk(p);
  assert.ok(p.friends[AGNES] >= FRIENDS.levels[0], 'donuts did it');
  meet(p, who(AGNES));
  const goods = got(p, 'shop').at(-1).goods;
  assert.equal(goods.filter((g) => g.how === 'job').length, 2);
  assert.ok(goods.filter((g) => ['boombox', 'tommy'].includes(g.k)).every((g) => g.no));
});

test('delivering a package', () => {
  const { sim, ps: [p], buy, count, meet } = setup();
  knowsAgnes(p);
  buy(p, 'circle', 'job:deliver');
  assert.deepEqual([p.job.kind, count(p, 'package')], ['deliver', 1]);
  assert.ok(sim.status(p).job.at);
  const n = sim.npcs.get(p.job.id);
  meet(p, n);
  assert.deepEqual([p.job, count(p, 'package'), p.jobs, p.cash], [null, 0, 1, 27 + MOB.deliver]);
  assert.equal(sim.status(p).job, 0);
});

test('collecting money: say the right thing, or point something at them', () => {
  for (const nicely of [true, false]) {
    const { sim, ps: [p], buy, meet, act, run, put, local } = setup();
    const n = local(0, -30, 'nervous');
    knowsAgnes(p, 1);
    buy(p, 'circle', 'job:collect');
    assert.equal(p.job.id, n.id);
    meet(p, n);
    const right = DEBT.findIndex((o) => o.best.includes('nervous')), i = p.talk.options.findIndex((o) => (o.text === DEBT[right].text) === nicely);
    act(p, 'answer', { i });
    if (!nicely) {
      assert.ok(p.job, 'they ran');
      Object.assign(n, { state: 'walk', path: null });
      put(p, 0, STREET); put(n, 0, STREET - 1.6);
      act(p, 'aim', { on: true });
      for (let k = 0; k < 60 && p.job; k++) { put(n, 0, STREET - 1.6); run(DT); }
    }
    assert.deepEqual([p.job, p.jobs], [null, 2]);
    assert.ok(p.cash >= 27 + MOB.collect);
  }
});

test('teaching a lesson: with a taser, not a gun', () => {
  for (const how of ['taser', 'gun']) {
    const { sim, ps: [p], buy, put, local } = setup();
    const n = local(0, -30);
    knowsAgnes(p, 2);
    buy(p, 'circle', 'job:zap');
    put(p, 0, STREET); put(n, 0, STREET - 4);
    for (let i = 0; i < 4 && p.job; i++) { put(n, 0, STREET - 4); n.stun = 0; sim.shoot(p, how, p.x, 1.6, p.z, [0, -0.1, -1]); }
    assert.equal(p.job, null);
    assert.equal(p.jobs, how === 'taser' ? 3 : 2);
  }
});

test('borrowing a car for bingo', () => {
  const { sim, ps: [p], buy, put, act, run } = setup();
  knowsAgnes(p, 3);
  const car = sim.addCar({ x: 0, z: STREET, yaw: Math.PI / 2, style: 'van', color: '#ffffff', name: 'test van' });
  buy(p, 'circle', 'job:car');
  assert.equal(p.job.style, 'van');
  put(p, 0, STREET + 1.6);
  act(p, 'use', { id: car.id });
  assert.equal(p.car, car.id);
  run(0.2);
  assert.ok(p.job, 'not there yet');
  Object.assign(car, { x: DROP.x, z: DROP.z, vx: 0, vz: 0 });
  run(0.2);
  assert.deepEqual([p.job, p.jobs, p.car, sim.cars.has(car.id)], [null, 4, 0, false]);
});

test('too slow, giving up, or losing the package', () => {
  const { sim, ps: [p], buy, run, count, notes } = setup();
  knowsAgnes(p);
  buy(p, 'circle', 'job:deliver');
  p.job.until = sim.t;
  run(0.1);
  assert.deepEqual([p.job, count(p, 'package'), p.jobs], [null, 0, 0]);
  assert.ok(notes(p).some((t) => /Too slow/.test(t)));
  p.friends[AGNES] = 40;
  buy(p, 'circle', 'job:deliver');
  buy(p, 'circle', 'quit');
  assert.deepEqual([p.job, count(p, 'package')], [null, 0]);
  p.friends[AGNES] = 40;
  buy(p, 'circle', 'job:deliver');
  sim.bust(p, { name: 'A cop' });
  p.jail = null;
  run(0.1);
  assert.equal(p.job, null, 'the cops have it now');
});

test('if the person you\'re looking for dies, it\'s somebody else\'s turn', () => {
  const { sim, ps: [p], buy, run, local } = setup();
  const one = local(0, -30), two = local(10, -30);
  knowsAgnes(p, 1);
  buy(p, 'circle', 'job:collect');
  const first = p.job.id, other = first === one.id ? two : one;
  sim.hurt(sim.npcs.get(first), 999, { id: 0, kind: 'crash', name: 'A bus', x: 0, z: 0 });
  run(0.1);
  assert.equal(p.job.id, other.id);
});

test('what Agnes sells you after a few jobs', () => {
  const { ps: [p], buy, count } = setup();
  p.cash = 5000;
  knowsAgnes(p);
  assert.equal(buy(p, 'circle', 'boombox').how, 'no');
  p.jobs = MOB.boombox;
  buy(p, 'circle', 'boombox');
  assert.equal(count(p, 'boombox'), 1);
  assert.equal(buy(p, 'circle', 'tommy').how, 'no');
  p.jobs = MOB.tommy;
  buy(p, 'circle', 'tommy');
  assert.equal(count(p, 'tommy'), 1);
});

test('Agnes can make your police file disappear, even after a jailbreak', () => {
  const { ps: [p], buy } = setup();
  knowsAgnes(p);
  Object.assign(p, { wanted: 3, cash: MOB.file });
  buy(p, 'circle', 'file');
  assert.deepEqual([p.wanted, p.cash], [0, 0]);
});

test('the boombox: throw it, run, and it takes the jail wall with it', () => {
  const { sim, ps: [p, friend], act, put, run, aim, local, got } = setup(2);
  const x = (WEAK.x0 + WEAK.x1) / 2, z = WEAK.z1 + 7;
  put(p, x, z);
  p.inv[0] = { type: 'boombox' };
  act(p, 'fire', { d: aim(p, x, 1.4, WEAK.z1) });
  assert.equal(sim.booms.size, 1);
  assert.equal(p.inv[0], null);
  sim.teleport(p, 0, STREET, 0);
  const n = local(x, WEAK.z1 + 2);
  put(friend, x + 30, z);
  run(BOOM.fuse - 0.3);
  assert.ok(!sim.wallDown);
  put(n, x, WEAK.z1 + 2);
  run(0.5);
  assert.equal(got(friend, 'boom').length, 1);
  assert.ok(sim.wallDown, 'the wall is gone');
  assert.ok(n.dead || n.hp < PED.hp);
  assert.equal(friend.hp, 100);
});

test('the tommy gun keeps firing until it\'s empty', () => {
  const { sim, ps: [p], act, put, run, got } = setup();
  put(p, 0, STREET);
  p.inv[0] = { type: 'tommy', ammo: GUNS.tommy.mag };
  for (let i = 0; i < 200 && p.inv[0].ammo; i++) { act(p, 'fire', { d: [0, 0, -1] }); run(DT); }
  assert.equal(got(p, 'shot').length, GUNS.tommy.mag);
  act(p, 'reload');
  run(GUNS.tommy.reload + 0.1);
  assert.equal(p.inv[0].ammo, GUNS.tommy.mag);
  assert.ok(sim.t < 40);
});

test('things you shouldn\'t have are gone when you get arrested', () => {
  const { sim, ps: [p], count, run } = setup();
  p.inv[7] = { type: 'tommy', ammo: 30 };
  p.inv[8] = { type: 'moongum' };
  sim.bust(p, { name: 'A cop' });
  const hot = p.jail.until - sim.t;
  p.jail.until = sim.t;
  run(0.2);
  assert.deepEqual([count(p, 'tommy'), count(p, 'moongum'), count(p, 'gun')], [0, 0, 1]);
  sim.bust(p, { name: 'A cop' });
  assert.ok(p.jail.until - sim.t < hot, 'and it costs you extra time');
});

test('hideout ids and doors match up', () => {
  assert.equal(hideout('hotel').who[0], 'Omar Haddad');
  for (const h of HIDEOUTS) for (const b of h.room.beds) assert.equal(lairAt(b.x, b.z), h);
});
