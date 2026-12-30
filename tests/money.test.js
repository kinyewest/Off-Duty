import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Sim } from '../server/sim.js';
import { COP_TYPES } from '../server/people.js';
import { CARD_LIMIT, COP, DAY, FOOD, ITEMS, MONEY, PLAYER, SHOTGUN, STARTING_CASH, STARTING_ITEMS, TALK } from '../shared/config.js';
import { CAR_WORTH, CHOP_SPOT, GEAR, GOODS, HAND_WORTH, OUT, RIDES, SHOPS, TICKET, WIG_PRICE, WORTH } from '../shared/shops.js';
import { inCell, inTown } from '../shared/city.js';

const DT = 1 / 20;
function setup(players = 1, { start = 'night', ...o } = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, peds: 0, cops: 0, jailer: false, traffic: 0, parked: false, keepers: true, regulars: false, start, send: (id, m) => log.push({ to: id, ...m }), ...o });
  const join = (name) => sim.players.get(sim.addPlayer(name));
  const ps = Array.from({ length: players }, (_, i) => join(['Ann', 'Ben', 'Cat'][i]));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const act = (p, t, m = {}) => sim.input(p.id, { t, ...m });
  const put = (c, x, z, yaw = c.yaw) => Object.assign(c, { x, z, y: 0.12, yaw, pitch: 0, history: [], path: null });
  // Walk up to a counter and look at whoever's behind it
  const go = (p, id) => { const s = SHOPS[id], [x, z] = OUT[s.face]; put(p, s.x + x * 0.8, s.z + z * 0.8, { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[s.face]); };
  const shown = (p) => log.filter((m) => m.t === 'shop' && m.to === p.id).at(-1);
  const buy = (p, shop, k, pay = 'cash') => { run(0.15); act(p, 'buy', { shop, k, pay }); return shown(p); };
  const keeper = (id) => sim.keeperOf(SHOPS[id]);
  const count = (p, type) => p.inv.filter((i) => i?.type === type).length;
  const notes = (p) => log.filter((m) => m.t === 'note' && m.to === p.id).map((m) => m.text);
  const inv = (p) => log.filter((m) => m.t === 'inv' && m.to === p.id).at(-1);
  const morning = () => { sim.clock = DAY.end - 0.01; run(0.2); };
  const evening = (...workers) => { for (const p of workers) sim.rest(p, 'work'); sim.clock = DAY.work - 0.01; run(0.2); };
  return { sim, ps, log, join, run, act, put, go, shown, buy, keeper, count, notes, inv, morning, evening };
}

test('you start with $27 and a card that\'s good for $5000', () => {
  const { ps: [p], inv, count } = setup();
  assert.equal(p.cash, STARTING_CASH);
  assert.deepEqual([inv(p).cash, inv(p).card, inv(p).debt, inv(p).frozen], [27, 5000, 0, false]);
  assert.equal(count(p, 'wallet'), 1);
});

test('every store has a counter you can walk up to, somebody behind it, and something to say', () => {
  const { sim, ps: [p], go, act, shown, log } = setup();
  for (const [id, s] of Object.entries(SHOPS)) {
    p.talkAt = 0;
    p.friends[s.who[0]] = 25; // the ones without a store only sell to people they know
    go(p, id);
    assert.ok(inTown(p.x, p.z) && sim.canStand(p.x, p.z), `room in front of ${s.name}`);
    const path = sim.nav.path(0, 29, p.x, p.z, { rushing: true });
    assert.ok(path && Math.hypot(path.at(-1).x - p.x, path.at(-1).z - p.z) < 0.8, `a way to ${s.name}`);
    if (!s.street) act(p, 'use', { id: `shop:${id}` });
    else act(p, 'use', { id: sim.keeperOf(s).id });
    const m = shown(p);
    assert.equal(m?.id, id, s.name);
    assert.equal(m.who, s.who[0]);
    assert.ok(m.says, `${s.name} says something`);
    log.length = 0;
    act(p, 'use', { id: sim.keeperOf(s).id });
    assert.equal(shown(p)?.id, id, `talking to ${s.who[0]} works too`);
  }
});

test('buying things with cash and with the card', () => {
  const { ps: [p], go, buy, count, inv, put } = setup();
  go(p, 'mart');
  assert.equal(buy(p, 'mart', 'hotdog', 'card').how, 'card');
  assert.deepEqual([p.cash, p.debt, count(p, 'hotdog')], [27, GOODS.hotdog.price, 1]);
  assert.equal(inv(p).card, CARD_LIMIT - GOODS.hotdog.price);
  assert.equal(buy(p, 'mart', 'coffee', 'cash').how, 'cash');
  assert.deepEqual([p.cash, p.debt, count(p, 'coffee')], [27 - GOODS.coffee.price, GOODS.hotdog.price, 1]);
  p.cash = 1;
  assert.equal(buy(p, 'mart', 'paperclip').how, 'no', 'not enough');
  assert.equal(p.cash, 1);
  // No room left
  while (p.inv.includes(null)) buy(p, 'mart', 'paperclip', 'card');
  const { debt } = p;
  assert.equal(buy(p, 'mart', 'coffee', 'card').how, 'no');
  assert.equal(p.debt, debt);
  // Too far away
  p.inv[11] = null;
  put(p, 0, 29);
  buy(p, 'mart', 'coffee', 'card');
  assert.equal(p.inv[11], null);
});

test('junk from a cheater does nothing', () => {
  const { sim, ps: [p], go, act, run } = setup();
  go(p, 'bank');
  const before = JSON.stringify([p.cash, p.debt, p.inv]);
  for (const m of [{}, { shop: '__proto__', k: 'x' }, { shop: 'constructor', k: 'x' }, { shop: 'mart', k: 'coffee' }, { shop: 'bank', k: 'back20', pay: 'card' }, { shop: 'bank', k: '__proto__' }, { shop: ['bank'], k: 'all' }, { shop: 'bank', k: null }]) {
    run(0.15);
    act(p, 'buy', m);
  }
  assert.equal(JSON.stringify([p.cash, p.debt, p.inv]), before);
  act(p, 'aim', { on: 'yes' }); act(p, 'aim');
  run(0.2);
  assert.ok(sim.players.has(p.id));
});

test('sketchy stores only take cash', () => {
  const { ps: [p], go, buy, count } = setup();
  go(p, 'pawn');
  p.cash = 200;
  assert.match(buy(p, 'pawn', 'scanner', 'card').says, /Cash only/);
  assert.deepEqual([p.cash, p.debt, count(p, 'scanner')], [200, 0, 0]);
  buy(p, 'pawn', 'scanner');
  assert.deepEqual([p.cash, count(p, 'scanner')], [200 - GOODS.scanner.price, 1]);
  assert.ok(Object.values(SHOPS).filter((s) => s.sketchy).length >= 3);
});

test('max out the card and it stays dead until ALL of it is paid back', () => {
  const { sim, ps: [p], go, buy, morning, inv, count } = setup();
  p.debt = CARD_LIMIT - 10;
  go(p, 'donut');
  assert.equal(buy(p, 'donut', 'donuts', 'card').how, 'no', 'over the limit');
  assert.ok(!p.frozen, 'getting declined is not the same as hitting the limit');
  go(p, 'mart');
  buy(p, 'mart', 'hotdog', 'card'); buy(p, 'mart', 'coffee', 'card');
  assert.equal(p.debt, CARD_LIMIT);
  assert.ok(p.frozen, 'exactly at the limit counts');
  assert.equal(inv(p).card, 0);
  assert.match(buy(p, 'mart', 'paperclip', 'card').says, /DECLINED/);
  go(p, 'bank');
  p.cash = CARD_LIMIT - 100;
  buy(p, 'bank', 'some');
  assert.equal(p.debt, 100);
  assert.ok(p.frozen, 'almost is not all');
  assert.equal(inv(p).card, 0);
  p.cash = 100;
  buy(p, 'bank', 'all');
  assert.deepEqual([p.cash, p.debt, p.frozen], [0, 0, false]);
  go(p, 'mart');
  const had = count(p, 'paperclip');
  buy(p, 'mart', 'paperclip', 'card');
  assert.equal(count(p, 'paperclip'), had + 1, 'it works again');
  // Interest can push you over the edge too
  p.debt = CARD_LIMIT - 100;
  morning();
  assert.ok(p.frozen);
  assert.equal(p.debt, (CARD_LIMIT - 100) * (1 + MONEY.interest));
  for (let i = 0; i < 40; i++) morning();
  assert.equal(p.debt, MONEY.most, 'it stops somewhere');
  assert.ok(sim.day > 40);
});

test('debt grows every morning, and no debt means no interest', () => {
  const { ps: [a, b], log, morning } = setup(2);
  a.debt = 105;
  morning();
  assert.deepEqual([a.debt, b.debt], [116, 0], 'rounded up, of course');
  const card = (p) => log.filter((m) => m.t === 'day' && m.to === p.id).at(-1);
  assert.match(card(a).money.join(' '), /\$11 in interest.*\$116/);
  assert.deepEqual(card(b).money, []);
});

test('cash from your card at the bank: once a day, and it costs extra', () => {
  const { ps: [p], go, buy, morning } = setup();
  go(p, 'bank');
  buy(p, 'bank', 'advance');
  assert.deepEqual([p.cash, p.debt], [27 + MONEY.advance, MONEY.advance + MONEY.fee]);
  assert.equal(buy(p, 'bank', 'advance').how, 'no');
  morning();
  go(p, 'bank');
  buy(p, 'bank', 'advance');
  assert.equal(p.cash, 27 + MONEY.advance * 2);
});

test('payday: only if you worked, and lost gear comes out of it', () => {
  const { sim, ps: [a, b], log, act, evening } = setup(2, { start: 'morning' });
  a.inv[0].ammo = 3;
  a.inv[8] = { type: 'donuts' };
  b.inv[0] = b.inv[1] = null;
  evening(a);
  assert.equal(a.cash, 27 + MONEY.pay);
  assert.equal(a.inv[0].ammo, 12);
  assert.equal(a.inv[8]?.type, 'donuts', 'what you bought is yours');
  assert.deepEqual([b.cash, b.debt], [27, GEAR.gun + GEAR.taser], 'no pay to take it out of, so it goes on the card');
  assert.deepEqual(b.inv.filter(Boolean).map((i) => i.type).sort(), [...STARTING_ITEMS].sort());
  assert.match(log.filter((m) => m.t === 'day' && m.to === b.id).at(-1).money.join(), /gun and taser/);
  // Whatever the cops took comes back too, money included
  sim.bust(a, { name: 'A cop' });
  assert.equal(a.cash, 0);
  sim.clock = DAY.wake;
  evening();
  assert.equal(a.cash, 27 + MONEY.pay);
  assert.equal(a.debt, 0);
  assert.equal(a.inv.filter((i) => i?.type === 'gun').length, 1);
  act(a, 'select', { slot: 0 });
});

test('your cash is in your wallet, and so is your card', () => {
  const { ps: [a, b], sim, act, put, run, go, buy, notes, inv, evening } = setup(2);
  put(a, 0, 29); put(b, 0, 28);
  act(a, 'select', { slot: 2 });
  act(a, 'drop');
  assert.equal(a.cash, 0);
  assert.equal(inv(a).card, -1, 'no wallet, no card');
  run(1);
  b.inv[2] = null; // Ben lost his
  const w = [...sim.items.values()].find((i) => i.item.type === 'wallet');
  put(b, w.x, w.z);
  act(b, 'use', { id: w.id });
  assert.equal(b.cash, 27 * 2);
  assert.match(notes(b).at(-1), /Ann's wallet, with \$27/);
  assert.equal(inv(b).whose, 'Ann');
  go(b, 'guns');
  buy(b, 'guns', 'vest', 'card');
  assert.deepEqual([a.debt, b.debt, b.vest], [GOODS.vest.price, 0, FOOD.vest], 'thanks, Ann');
  assert.match(notes(a).at(-1), /Ben put \$150 on your card/);
  go(a, 'guns');
  assert.match(buy(a, 'guns', 'hotdog', 'card').says, /No wallet/);
  // The next evening Ann gets a new card, and the old one stops working
  sim.clock = DAY.wake;
  evening(a, b);
  assert.deepEqual([a, b].map((p) => p.inv.filter((i) => i?.type === 'wallet').map((i) => i.owner)), [[a.id], [b.id]]);
});

test('a cancelled card stays cancelled, even if a friend took it to jail or went home with it', () => {
  const { ps: [a, b], sim, join, morning, evening } = setup(2);
  const borrow = () => { const i = a.inv.findIndex((x) => x?.type === 'wallet'); b.inv[b.inv.indexOf(null)] = a.inv[i]; a.inv[i] = null; };
  const wallets = (p) => p.inv.filter((i) => i?.type === 'wallet').map((i) => i.name);
  borrow();
  sim.bust(b, { name: 'Officer Dunn' }, true);
  assert.equal(b.evidence.filter((i) => i.type === 'wallet').length, 2);
  evening();
  assert.deepEqual([wallets(a), wallets(b)], [['Ann'], ['Ben']]);
  borrow();
  assert.deepEqual([wallets(a), wallets(b)], [[], ['Ben', 'Ann']]);
  sim.removePlayer(b.id);
  morning();
  evening();
  assert.deepEqual([wallets(a), wallets(join('Ben'))], [['Ann'], ['Ben']]);
});

test('clicking with your wallet drops a twenty for somebody else', () => {
  const { ps: [a, b], sim, act, put, run } = setup(2);
  put(a, 0, 29); put(b, 0, 26);
  act(a, 'select', { slot: 2 });
  act(a, 'fire', { d: [0, 0, -1] });
  run(1);
  assert.equal(a.cash, 7);
  const c = [...sim.items.values()].find((i) => i.item.type === 'cash');
  put(b, c.x, c.z);
  act(b, 'use', { id: c.id });
  assert.equal(b.cash, 47);
  act(a, 'fire', { d: [0, 0, -1] }); run(0.5);
  act(a, 'fire', { d: [0, 0, -1] }); run(0.5);
  assert.equal(a.cash, 0);
  assert.equal([...sim.items.values()].filter((i) => i.item.type === 'cash').reduce((n, i) => n + i.item.amount, 0), 7);
});

test('food fixes you up, and coffee makes you faster', () => {
  const { ps: [p], act, run, put, sim } = setup();
  put(p, 0, 29);
  p.inv[0] = { type: 'hotdog' }; p.inv[1] = { type: 'coffee' };
  p.sick = 100;
  act(p, 'fire', { d: [0, 0, -1] });
  assert.equal(p.inv[0]?.type, 'hotdog', 'too full');
  p.sick = 0;
  p.hp = 20; p.hurtAt = sim.t; run(0.5);
  act(p, 'fire', { d: [0, 0, -1] });
  assert.equal(p.hp, 20 + FOOD.hotdog);
  assert.equal(p.inv[0], null);
  act(p, 'select', { slot: 1 }); run(0.5);
  act(p, 'fire', { d: [0, 0, -1] });
  assert.equal(p.inv[1], null);
  // Faster than you could run without it, for two seconds
  const speed = PLAYER.sprint * FOOD.rush * 1.2, x = p.x;
  for (let i = 0; i < 40; i++) { act(p, 'move', { n: p.tp, x: p.x + speed * DT, y: 0.12, z: p.z, yaw: 0, pitch: 0 }); run(DT); }
  assert.ok(p.x - x > speed * 1.9, 'the game lets you');
  run(FOOD.coffee);
  assert.equal(sim.status(p).rush, 0);
});

test('CASH 4 STUFF, and what a hand is worth at Vinny\'s', () => {
  const { ps: [a, b], go, buy, act, shown, count, notes } = setup(2);
  go(a, 'stuff');
  act(a, 'use', { id: 'shop:stuff' });
  assert.deepEqual(shown(a).goods.map((g) => g.k).sort(), ['chat', 'cuffs', 'gun', 'taser', 'walkie'], 'not your wallet');
  buy(a, 'stuff', 'cuffs'); buy(a, 'stuff', 'cuffs'); buy(a, 'stuff', 'cuffs');
  assert.deepEqual([a.cash, count(a, 'cuffs')], [27 + WORTH.cuffs * 2, 0]);
  go(a, 'meats');
  act(a, 'use', { id: 'shop:meats' });
  assert.equal(shown(a).says, SHOPS.meats.empty);
  a.inv[4] = { type: 'hand', owner: b.id, name: 'Ben' };
  const { cash } = a;
  buy(a, 'meats', 'hand4');
  assert.equal(a.cash, cash + HAND_WORTH);
  assert.match(notes(b).at(-1), /Ann sold your hand/);
});

test('selling things you get for free is never a good deal', () => {
  for (const [type, bill] of Object.entries(GEAR)) assert.ok(bill > WORTH[type], type);
  for (const [type, g] of Object.entries(GOODS)) assert.ok(!(WORTH[type] >= g.price), type);
  for (const r of RIDES) assert.ok(CAR_WORTH[r.style] < r.price, r.name);
});

test('the chop shop pays less for every car, and they turn up again later', () => {
  const { sim, ps: [p], go, buy, run, act, shown, put } = setup(1, { parked: true });
  const cars = [...sim.cars.values()].filter((c) => c.style === 'sedan').slice(0, 2);
  go(p, 'chop');
  act(p, 'use', { id: 'shop:chop' });
  assert.equal(shown(p).says, SHOPS.chop.empty, 'nothing out front yet');
  cars.forEach((c, i) => Object.assign(c, { x: CHOP_SPOT.x, z: CHOP_SPOT.z - 2.6 + i * 5.2, yaw: 0 }));
  run(0.2);
  buy(p, 'chop', `car${cars[0].id}`);
  const first = p.cash - 27;
  assert.equal(first, CAR_WORTH.sedan);
  buy(p, 'chop', `car${cars[1].id}`);
  assert.ok(p.cash - 27 - first < first);
  assert.ok(!sim.cars.has(cars[0].id));
  // Somebody who joins now still has to hear about it
  const late = [];
  sim.send = (id, m) => late.push(m);
  sim.removePlayer(sim.addPlayer('Late'));
  assert.ok(late.find((m) => m.t === 'welcome').cars.some((c) => c.id === cars[0].id));
  put(p, -20, -16.5); // in the station, where you can't see it happen
  run(MONEY.scrap + 5);
  assert.ok(sim.cars.has(cars[0].id));
  assert.ok(Math.hypot(cars[0].x - cars[0].home.x, cars[0].z - cars[0].home.z) < 0.1);
});

test('your own car: it shows up for everybody, and it can get sold', () => {
  const { sim, ps: [a, b], log, go, buy, run, notes } = setup(2);
  go(a, 'rides');
  assert.equal(buy(a, 'rides', 'sport', 'card').how, 'card');
  assert.equal(a.debt, RIDES.find((r) => r.k === 'sport').price);
  const car = [...sim.cars.values()].find((c) => c.own === 'Ann');
  assert.equal(car.color, a.look.shirt);
  for (const p of [a, b]) assert.ok(log.some((m) => m.t === 'car' && m.to === p.id && m.card.id === car.id && m.card.own === 'Ann'));
  assert.equal(buy(a, 'rides', 'sport', 'card').how, 'no', 'one is enough');
  Object.assign(car, { x: CHOP_SPOT.x, z: CHOP_SPOT.z });
  run(0.2);
  go(b, 'chop');
  buy(b, 'chop', `car${car.id}`);
  assert.ok(b.cash > 200);
  assert.match(notes(a).at(-1), /Ben sold your Bad Decision/);
  run(MONEY.scrap + 5);
  assert.ok(!sim.cars.has(car.id), 'that one is gone for good');
});

test('a new wig fools the cops, but not after a jailbreak', () => {
  const { sim, ps: [p], go, buy, run } = setup();
  go(p, 'wigs');
  sim.report(p, 2);
  buy(p, 'wigs', 'wig4', 'card');
  assert.equal(p.debt, 0, 'no service while they\'re right behind you');
  run(5);
  buy(p, 'wigs', 'wig4', 'card');
  assert.deepEqual([p.look.style, p.wanted, p.debt], ['clown', 0, WIG_PRICE]);
  p.wanted = 3;
  buy(p, 'wigs', 'wig1', 'card');
  assert.deepEqual([p.look.style, p.wanted], ['bun', 3]);
  buy(p, 'wigs', 'own', 'card');
  assert.deepEqual([p.look.style, p.look.hair], [p.hair.style, p.hair.hair]);
  assert.equal(p.debt, WIG_PRICE * 2, 'your own hair is free');
});

test('bail gets a friend out, with their stuff', () => {
  const { sim, ps: [a, b], go, buy, act, shown, run } = setup(2);
  go(a, 'bail');
  act(a, 'use', { id: 'shop:bail' });
  assert.deepEqual(shown(a).goods.map((g) => g.k), ['chat'], 'nothing to do here yet');
  sim.bust(b, { name: 'A cop' });
  assert.ok(inCell(b.x, b.z));
  buy(a, 'bail', `bail${b.id}`, 'card');
  assert.equal(b.jail, null);
  assert.ok(!inCell(b.x, b.z));
  assert.equal(b.cash, 27);
  assert.equal(b.inv.filter(Boolean).length, 6);
  assert.equal(a.debt, MONEY.bail);
  run(1);
  assert.equal(b.wanted, 0);
});

test('donuts work on every kind of cop', () => {
  for (const type of Object.keys(COP_TYPES)) {
    const { sim, ps: [p], act, put, run } = setup(1, { keepers: false });
    const cop = Object.assign(sim.addNpc('cop', { x: 1, z: 29 }), { type });
    put(p, 0, 29);
    p.inv[7] = { type: 'donuts' };
    sim.report(p, 1);
    sim.confront(p, cop);
    assert.ok(p.talk.options.length <= 4);
    act(p, 'answer', { i: p.talk.options.findIndex((o) => o.type === 'donut') });
    run(0.1);
    assert.deepEqual([p.wanted, p.jail, p.inv[7], p.cash], [0, null, null, 27], type);
  }
});

test('shooting somebody makes a bribe more expensive', () => {
  const { sim, ps: [p] } = setup(1, { keepers: false });
  const cop = Object.assign(sim.addNpc('cop', { x: 1, z: 29 }), { type: 'greedy' });
  p.wanted = 2;
  sim.confront(p, cop);
  assert.ok(!p.talk.options.some((o) => o.type === 'bribe'), '$27 is not enough');
  sim.endTalk(p);
  p.cash = 150;
  sim.confront(p, cop);
  assert.match(p.talk.options.find((o) => o.type === 'bribe').text, new RegExp(`\\$${TALK.bigBribe}`));
});

test('point a gun at somebody up close and they pay up. Just holding it does nothing', () => {
  const { sim, ps: [p], put, act, run, log } = setup(1, { keepers: false });
  const n = sim.addNpc('ped', { x: 0, z: 27 });
  const { cash } = n;
  assert.ok(cash >= MONEY.pockets[0] && cash <= MONEY.pockets[1]);
  const stay = () => { n.waitUntil = sim.t + 1; put(p, 0, 29.4, 0); };
  for (let i = 0; i < 40; i++) { stay(); run(DT); }
  assert.equal(p.cash, 27);
  act(p, 'aim', { on: true });
  run(0.3);
  assert.equal(sim.pose(n), 'up');
  assert.equal(p.cash, 27, 'give them a second');
  run(1);
  assert.equal(p.cash, 27 + cash);
  assert.equal(n.cash, 0);
  assert.ok(n.report, 'and they are going to call the cops');
  act(p, 'aim', { on: false });
  run(PLAYER.respawn + 12);
  assert.ok(p.wanted, 'there it is');
  assert.ok(log.some((m) => m.t === 'note' && /called the cops/.test(m.text)));
});

test('aiming at a cop is a bad idea', () => {
  const { sim, ps: [p], put, act, run } = setup(1, { keepers: false });
  const cop = sim.addNpc('cop', { x: 0, z: 27 });
  put(p, 0, 29.4, 0);
  cop.waitUntil = sim.t + 5;
  act(p, 'aim', { on: true });
  run(1.2);
  assert.equal(p.wanted, 1);
  assert.equal(p.cash, 27);
});

test('robbing a store: the register once a day, and they remember you', () => {
  const { sim, ps: [p], go, act, run, buy, keeper, log, morning, shown } = setup();
  const till = sim.stores.get('donut').till;
  assert.ok(till >= MONEY.till[0] && till <= MONEY.till[1]);
  go(p, 'donut');
  act(p, 'aim', { on: true });
  run(1.5);
  assert.equal(p.cash, 27, 'they are still filling the bag');
  assert.ok(sim.status(p).rob > 0.3 && sim.status(p).rob < 0.7);
  run(2);
  assert.equal(p.cash, 27 + till);
  act(p, 'aim', { on: false });
  run(0.6);
  assert.ok(keeper('donut').crouch, 'hiding behind the counter');
  run(25);
  assert.ok(p.wanted, 'Trish called it in');
  sim.settle(p);
  run(20);
  assert.equal(keeper('donut').crouch, false);
  log.length = 0;
  act(p, 'use', { id: 'shop:donut' });
  assert.ok(!shown(p), 'you are not welcome');
  buy(p, 'donut', 'coffee');
  assert.equal(p.cash, 27 + till);
  morning();
  go(p, 'donut');
  act(p, 'use', { id: 'shop:donut' });
  assert.ok(shown(p), 'all forgotten');
  assert.ok(sim.stores.get('donut').till > 0);
});

test('robbing the bank takes longer, pays more, and everybody knows right away', () => {
  const { sim, ps: [p], go, act, run } = setup();
  const { till } = sim.stores.get('bank');
  assert.ok(till >= MONEY.bankTill[0]);
  go(p, 'bank');
  act(p, 'aim', { on: true });
  run(MONEY.bankTime - 1);
  assert.equal(p.cash, 27);
  run(1.3);
  assert.equal(p.cash, 27 + till);
  assert.equal(p.wanted, 2);
});

test('sketchy stores don\'t call the cops. They shoot back', () => {
  const { sim, ps: [p], go, act, run, log, keeper } = setup();
  go(p, 'pawn');
  act(p, 'aim', { on: true });
  run(MONEY.tillTime + 0.3);
  assert.ok(p.cash > 27);
  act(p, 'aim', { on: false });
  run(6);
  const moe = keeper('pawn');
  assert.ok(log.some((m) => m.t === 'shot' && m.by === moe.id), 'Moe has a gun');
  assert.ok(!moe.report);
  run(30);
  assert.ok(!log.some((m) => /called the cops/.test(m.text || '')));
  assert.equal(p.dead ? 0 : p.wanted, 0);
  assert.equal(sim.keeperOf(SHOPS.pawn).name, 'Moe');
});

test('no shopkeeper, no problem: the register is right there. And somebody always comes back to work', () => {
  const { sim, ps: [p], go, act, run, keeper, put } = setup();
  const { till } = sim.stores.get('mart'), before = keeper('mart');
  go(p, 'mart');
  sim.hurt(before, 500, p);
  act(p, 'use', { id: 'shop:mart' });
  assert.equal(p.cash, 27 + till);
  act(p, 'use', { id: 'shop:mart' });
  assert.equal(p.cash, 27 + till);
  put(p, 0, -29);
  run(40);
  const after = keeper('mart');
  assert.ok(after && after.id !== before.id && !after.dead);
  assert.deepEqual([after.name, after.x, after.z], [before.name, before.x, before.z]);
});

test('shopkeepers stay put, whatever you do to them', () => {
  const { sim, ps: [p], act, go, run, keeper } = setup();
  const n = keeper('stuff'), { x, z } = n;
  go(p, 'stuff');
  act(p, 'select', { slot: 1 });
  p.inv[1] = { type: 'cuffs' };
  act(p, 'use', { id: n.id });
  assert.equal(p.cuffing, null, 'no cuffing people who are working');
  sim.tase(n, p); run(6);
  sim.scare(p, p.x, p.z); run(20);
  sim.dodge({ ...n, x: n.x, z: n.z + 3, vx: 0, vz: -20, yaw: 0, horn: sim.t + 5 }); run(2);
  assert.deepEqual([n.x, n.z, n.state], [x, z, 'walk']);
});

test('the shotgun: brutal up close, and a vest takes the edge off', () => {
  const { sim, ps: [a, b], put, act, run, log } = setup(2, { keepers: false });
  const n = sim.addNpc('ped', { x: 0, z: 26.6 }), { cash } = n;
  put(a, 0, 29, 0); put(b, 40, 29);
  a.inv[0] = sim.makeItem('shotgun', a);
  n.waitUntil = sim.t + 5;
  act(a, 'fire', { d: [0, -0.1, -0.995] });
  assert.equal(a.inv[0].ammo, SHOTGUN.mag - 1);
  assert.ok(n.dead, 'one shot is plenty');
  assert.equal(log.filter((m) => m.t === 'shot' && m.to === undefined).length, 0);
  assert.equal([...sim.items.values()].filter((i) => i.item.type === 'cash').reduce((t, i) => t + i.item.amount, 0), cash, 'they drop what they had');
  run(1.5);
  assert.ok(Math.hypot(n.x, n.z - 26.6) > 0.8, 'and they go flying');
  act(a, 'fire', { d: [0, 1, 0] }); run(1); act(a, 'fire', { d: [0, 1, 0] }); run(1); act(a, 'fire', { d: [0, 1, 0] }); run(1);
  act(a, 'fire', { d: [0, 1, 0] });
  run(SHOTGUN.reload + 0.1);
  assert.equal(a.inv[0].ammo, SHOTGUN.mag);

  b.vest = FOOD.vest;
  sim.hurt(b, 70, a, true);
  assert.deepEqual([b.hp, b.vest], [100, 30]);
  sim.hurt(b, 40, a, true);
  assert.deepEqual([b.hp, b.vest], [90, 0]);
  sim.hurt(b, 20, a);
  assert.equal(b.hp, 70);
  assert.ok(!sim.lookOf(b).vest);
});

test('bolt cutters get anybody out of cuffs', () => {
  const { sim, ps: [a, b], put, act, run, count } = setup(2);
  put(a, 0, 29); put(b, 1, 29);
  const cuff = (c, hands) => { const k = { id: sim.nextId++, a: c.id, hands, held: 0, b: hands === 1 ? { x: c.x, z: c.z } : null, since: sim.t }; sim.cuffs.set(k.id, k); };
  cuff(b, 2);
  a.inv[8] = { type: 'cutters' };
  act(a, 'select', { slot: 2 });
  act(a, 'use', { id: b.id });
  assert.equal(sim.cuffs.size, 0);
  cuff(a, 1);
  act(a, 'pick');
  run(0.1);
  assert.equal(sim.cuffs.size, 0);
  assert.equal(count(a, 'cutters'), 1);
  assert.equal(sim.items.size, 0, 'cut cuffs are no good to anybody');
});

test('dying costs you half your cash, and the hospital sends a bill', () => {
  const { sim, ps: [p], put, act, run } = setup();
  p.cash = 101;
  put(p, 0, 29);
  sim.hurt(p, 500, { id: 0, kind: 'crash', name: 'The road', x: 0, z: 0 });
  assert.equal(p.cash, 51);
  assert.equal([...sim.items.values()][0].item.amount, 50);
  run(PLAYER.respawn + 1);
  p.lost = true;
  const h = sim.city.spots.find((s) => s.kind === 'hospital');
  put(p, h.x, h.z - 1);
  act(p, 'use', { id: h.id });
  assert.deepEqual([p.lost, p.debt], [false, MONEY.newHand], 'somebody else\'s hand is not cheap');
});

test('leaving and coming back doesn\'t wipe your debt', () => {
  const { sim, ps: [a, b], join, go, buy } = setup(2);
  go(a, 'guns');
  buy(a, 'guns', 'shotgun', 'card');
  a.cash = 90;
  const ammo = a.inv.find((i) => i?.type === 'shotgun');
  b.inv[9] = { type: 'hand', owner: a.id, name: 'Ann' };
  sim.removePlayer(a.id);
  const c = join('ann');
  assert.notEqual(c.id, a.id);
  assert.deepEqual([c.cash, c.debt, c.look.skin], [90, GOODS.shotgun.price, a.look.skin]);
  assert.ok(c.inv.includes(ammo));
  assert.equal(b.inv[9].owner, c.id, 'it\'s still their hand');
  assert.equal(sim.cardOf(c), c);
  assert.deepEqual([join('Somebody else').cash, join('Ann2').debt], [27, 0]);
});

test('two people with the same name don\'t share a wallet', () => {
  const { sim, join, go, buy } = setup(0);
  const a = join('Officer'), b = join('officer');
  assert.deepEqual([a.name, b.name], ['Officer', 'officer 2']);
  a.debt = 300;
  go(b, 'rides');
  buy(b, 'rides', 'taxi', 'card');
  sim.removePlayer(b.id); sim.removePlayer(a.id);
  const c = join('Officer'), d = join('Officer');
  assert.deepEqual([c.debt, d.debt, d.name], [300, RIDES[0].price, 'Officer 2']);
  assert.equal([...sim.cars.values()].find((x) => x.own).own.toLowerCase(), d.name.toLowerCase());
});

test('scratch tickets pay back less than they cost', () => {
  const { sim, ps: [p] } = setup();
  p.cash = 0;
  for (let i = 0; i < 60000; i++) sim.scratch(p);
  const back = p.cash / (60000 * TICKET.price);
  assert.ok(back > 0.6 && back < 0.8, `${(back * 100).toFixed(0)}%`);
});

test('free coffee in uniform', () => {
  const { ps: [p], go, buy, count } = setup();
  p.uniform = true;
  go(p, 'donut');
  buy(p, 'donut', 'coffee');
  assert.deepEqual([p.cash, count(p, 'coffee')], [27, 1]);
  buy(p, 'donut', 'donuts');
  assert.equal(p.cash, 27 - GOODS.donuts.price);
});

test('everything you can buy or carry has a picture and a name', () => {
  const { sim, ps: [p], go, act, shown } = setup(2, { parked: true });
  const icons = fs.readFileSync(new URL('../client/ui.js', import.meta.url), 'utf8'), models = fs.readFileSync(new URL('../client/models.js', import.meta.url), 'utf8');
  p.inv = ['gun', 'taser', 'wallet', 'walkie', 'cuffs', 'shotgun', 'scanner', 'cutters', 'donuts', 'hand', null, null].map((type) => type && { type, owner: p.id, name: 'Ann' });
  p.debt = 600; p.cash = 550;
  const used = new Set(Object.keys(ITEMS));
  for (const [id, s] of Object.entries(SHOPS)) { p.friends[s.who[0]] = 25; go(p, id); act(p, 'use', { id: sim.keeperOf(s).id }); for (const g of shown(p).goods) { used.add(g.icon); assert.ok(g.name && g.about && g.price >= 0 && !('go' in g), g.k); } }
  for (const type of used) assert.ok(new RegExp(`\\n  ${type}: `).test(icons), `icon for ${type}`);
  for (const type of Object.keys(ITEMS)) assert.ok(models.includes(`'${type}'`), `model for ${type}`);
  assert.ok(sim.stores.size === Object.keys(SHOPS).length && COP.count > 0);
});
