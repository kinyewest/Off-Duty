// Saving a game and picking it up again later.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Sim } from '../server/sim.js';
import { Game } from '../server/host.js';
import { Slots } from '../server/slots.js';
import { tidySave } from '../server/saves.js';
import { CARD_LIMIT, DAY, ITEMS, NET, PLAYER_COLORS, SAVE } from '../shared/config.js';
import { CELL_SPOTS, POLICE_DOOR, inBack, inBar, inCell } from '../shared/city.js';
import { RIDE_SPOTS } from '../shared/shops.js';
import { gapTo } from '../shared/car.js';
import { inHome } from '../shared/home.js';
import { lairAt } from '../shared/town.js';

const DT = 1 / 20;
function play(save = null, { start = 'night', ...o } = {}) {
  const log = [];
  const sim = new Sim({ seed: 11, save, finds: false, peds: 6, cops: 0, jailer: false, traffic: 0, parked: false, start, send: (id, m) => log.push({ ...m, to: id }), ...o });
  const join = (name, host = false) => sim.players.get(sim.addPlayer(name, host));
  const run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) sim.step(DT); };
  const card = (p) => log.filter((m) => m.t === 'day' && m.to === p.id).at(-1);
  // Quits, writes it all to disk, and opens it again
  const again = (o) => play(tidySave(JSON.parse(JSON.stringify(sim.toSave()))), o);
  return { sim, log, join, run, card, again };
}
const folder = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offduty-saves-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'saves'); // it doesn't exist yet
};
const have = (p) => p.inv.map((i) => i?.type || '');

test('you come back right where you were, with everything you had', () => {
  const one = play(), a = one.join('Ann', true), { sim } = one;
  Object.assign(a, { cash: 1234, debt: 300, vest: 50, jobs: 2, drunk: 30, uniform: true, friends: { 'Omar Haddad': 60, Kev: -40 } });
  a.inv[0].ammo = 5;
  a.inv[8] = { type: 'moongum' };
  Object.assign(sim, { day: 4, clock: 23 * 60 });
  sim.records.darts = { name: 'Ann', points: 88 };
  sim.placeItem({ type: 'donuts' }, 0, 1, 29);
  sim.teleport(a, 3, 29, 1);
  const two = one.again(), b = two.join('ann', true);
  assert.deepEqual([two.sim.day, two.sim.clock, two.sim.isMorning()], [4, 23 * 60, false]);
  assert.deepEqual([b.cash, b.debt, b.vest, b.jobs, b.drunk, b.uniform], [1234, 300, 50, 2, 30, true]);
  assert.deepEqual(b.friends, a.friends);
  assert.deepEqual([have(b), b.inv[0].ammo], [have(a), 5]);
  assert.deepEqual([b.x, b.z, b.yaw], [3, 29, 1]);
  assert.deepEqual(b.look, a.look);
  assert.equal(two.sim.cardOf(b), b, 'your card still works');
  assert.deepEqual(two.sim.records.darts, { name: 'Ann', points: 88 });
  assert.deepEqual([...two.sim.items.values()].map((i) => i.item.type), ['donuts']);
  assert.equal(two.card(b).back, 23 * 60);
});

test('friends get their things back whenever they join, even two saves later', () => {
  const one = play(), a = one.join('Ann', true), b = one.join('Ben');
  Object.assign(b, { cash: 777, friends: { Kev: 30 } });
  a.inv[7] = b.inv[2]; // Ann stole Ben's wallet
  b.inv[2] = null;
  one.sim.stores.get('mart').mad.add(b.id);
  const { shirt } = b.look;
  const two = one.again();
  two.join('Ann', true);
  const three = two.again(), c = three.join('Ann', true);
  assert.equal(three.sim.cardOf({ inv: [c.inv[7]] }), null, 'Ben isn\'t here');
  const stranger = three.join('Zed'), d = three.join('Ben');
  assert.deepEqual([d.cash, d.friends.Kev, d.look.shirt], [777, 30, shirt], 'and his own front door');
  assert.notEqual(stranger.look.shirt, shirt);
  assert.equal(three.sim.cardOf({ inv: [c.inv[7]] }), d, 'it\'s still Ben\'s card');
  assert.ok(three.sim.stores.get('mart').mad.has(d.id));
});

test('people you know are in town when you come back, and look the same', () => {
  const one = play(), a = one.join('Ann', true);
  const pal = [...one.sim.npcs.values()].filter((n) => n.kind === 'ped' && !n.post && !n.shop).at(-1);
  a.friends = { [pal.name]: 55 };
  const two = one.again({ seed: 99, peds: 3 }), same = [...two.sim.npcs.values()].find((n) => n.name === pal.name);
  assert.ok(same);
  assert.deepEqual([same.look, same.mood, same.job], [pal.look, pal.mood, pal.job]);
});

test('the car you bought is where you parked it', () => {
  const one = play(), a = one.join('Ann', true), home = RIDE_SPOTS[1];
  const car = one.sim.addCar({ ...home, home, style: 'sport', name: 'Bad Decision', own: 'Ann', color: '#3f86c4' });
  one.sim.addCar({ x: 20, z: 29, yaw: 1.57, style: 'taxi', name: 'some taxi', color: '#e8b02e' });
  Object.assign(car, { x: 0, z: 29, yaw: 1.5, hp: 40 });
  one.sim.teleport(a, 0, 29, 0); // in the driver's seat, more or less
  const two = one.again(), b = two.join('Ann', true), [mine, ...more] = two.sim.cars.values();
  assert.equal(more.length, 0, 'the taxi wasn\'t yours');
  assert.deepEqual([mine.style, mine.own, mine.name, mine.hp, mine.x, mine.z, mine.color], ['sport', 'Ann', 'Bad Decision', 40, 0, 29, '#3f86c4']);
  assert.deepEqual([mine.home.x, mine.home.z], [home.x, home.z]);
  assert.ok(gapTo(mine, b.x, b.z) > 0.3, 'you\'re next to it, not inside it');
});

test('quitting doesn\'t get you out of jail', () => {
  const one = play(), a = one.join('Ann', true);
  a.cash = 50;
  one.sim.bust(a, { name: 'A cop' });
  one.run(5);
  const left = a.jail.until - one.sim.t, two = one.again(), b = two.join('Ann', true);
  assert.ok(inCell(b.x, b.z) && Math.abs(b.jail.until - two.sim.t - left) < 0.2);
  assert.deepEqual([b.cash, b.inv.some(Boolean)], [0, false]);
  assert.match(two.card(b).text, /jail/);
  b.jail.until = two.sim.t;
  two.run(0.2);
  assert.equal(b.cash, 50);
  assert.ok(have(b).includes('gun'));
});

test('quitting doesn\'t shake off the cops, and escaped prisoners stay escaped', () => {
  for (const wanted of [2, 3]) {
    const one = play(), a = one.join('Ann', true);
    one.sim.teleport(a, 0, 29, 0);
    Object.assign(a, { wanted, wantedUntil: one.sim.t + 200 });
    const two = one.again(), b = two.join('Ann', true);
    assert.equal(b.wanted, wanted);
    if (wanted === 2) { assert.ok(Math.abs(two.sim.status(b).left - 200) < 2); two.run(1); assert.equal(b.wanted, 2); }
  }
});

test('hiding somewhere? You still are', () => {
  const one = play(), a = one.join('Ann', true), h = one.sim.city.spots.find((s) => s.id === 'door:hotel');
  a.friends['Omar Haddad'] = 60;
  one.sim.teleport(a, h.x, h.z, 0);
  one.sim.input(a.id, { t: 'use', id: h.id });
  const two = one.again(), b = two.join('Ann', true);
  assert.equal(lairAt(b.x, b.z)?.id, 'hotel');
});

test('nobody gets stuck in a cell that shut in the meantime, or in bed', () => {
  const one = play(), a = one.join('Ann', true), b = one.join('Ben');
  one.sim.teleport(a, CELL_SPOTS[0].x, CELL_SPOTS[0].z, 0); // let out, but not out yet
  a.cleared = true;
  a.evidence = [{ type: 'taser' }];
  const bed = one.sim.city.spots.find((s) => s.id === `bed${b.flat}`);
  one.sim.teleport(b, bed.x, bed.z, 0);
  one.sim.input(b.id, { t: 'use', id: bed.id });
  assert.equal(b.rest, 'bed');
  const two = one.again(), c = two.join('Ann', true), d = two.join('Ben');
  assert.ok(!inCell(c.x, c.z) && Math.hypot(c.x - POLICE_DOOR.x, c.z - POLICE_DOOR.z) < 2);
  assert.deepEqual([c.cleared, c.evidence.length], [true, 1], 'your things are still in the locker');
  assert.deepEqual([d.rest, two.sim.canStand(d.x, d.z), inHome(d.x, d.z)], [null, true, true]);
});

test('a friend who missed a day wakes up at home, or walks into the bar', () => {
  const one = play(), a = one.join('Ann', true), b = one.join('Ben'), c = one.join('Cat');
  one.sim.teleport(b, 0, 29, 0);
  one.sim.bust(c, { name: 'A cop' });
  Object.assign(a, { wanted: 3 });
  b.drunk = 60;
  for (const { id } of [a, b, c]) one.sim.removePlayer(id);
  one.sim.clock = DAY.end - 0.01;
  one.run(0.2);
  const [d, e, f] = [one.join('Ann'), one.join('Ben'), one.join('Cat')];
  assert.ok(inBack(d.x, d.z) && d.wanted === 3, 'escaped, so hiding at Dale\'s');
  assert.deepEqual([inHome(e.x, e.z), e.drunk], [true, 0]);
  assert.deepEqual([inHome(f.x, f.z), f.jail, have(f).includes('gun')], [true, null, true], 'they let Cat go');
  one.sim.removePlayer(e.id);
  one.sim.clock = DAY.work - 0.01;
  one.run(0.2);
  const g = one.join('Ben');
  assert.ok(inBar(g.x, g.z));
});

test('changing your name on your own PC keeps your save', () => {
  const one = play(), a = one.join('Ann', true), home = RIDE_SPOTS[0];
  a.cash = 500;
  one.sim.addCar({ ...home, home, style: 'taxi', name: 'retired taxi', own: 'Ann', color: '#e8b02e' });
  const two = one.again();
  assert.equal(two.join('Somebody').cash, 27, 'that\'s not the owner of this PC');
  const b = two.join('Annie', true);
  assert.deepEqual([b.name, b.cash, b.inv[2].name, [...two.sim.cars.values()][0].own], ['Annie', 500, 'Annie', 'Annie']);
  assert.equal(two.sim.cardOf(b), b);
  // and from now on that's the name it goes by
  const three = two.again();
  assert.equal(three.sim.host, 'annie');
  assert.equal(three.join('Annie', true).cash, 500);
});

test('handcuffs, packages and other things that can\'t last', () => {
  const one = play(), a = one.join('Ann', true), b = one.join('Ben');
  a.inv[8] = { type: 'key', cuff: 123 };
  a.inv[9] = { type: 'package' };
  a.job = { kind: 'deliver', id: 1, who: 'x', style: '', until: 9999 };
  one.sim.placeItem({ type: 'key', cuff: 5 }, 0, 1, 29);
  b.inv[8] = { type: 'hand', owner: a.id, name: 'Ann' };
  a.lost = true;
  const two = one.again(), c = two.join('Ann', true), d = two.join('Ben');
  assert.deepEqual([c.inv[8].type, c.inv[9], c.job, c.lost], ['cuffs', null, null, true]);
  assert.deepEqual([...two.sim.items.values()].map((i) => i.item.type), ['cuffs']);
  assert.deepEqual(d.inv[8], { type: 'hand', owner: c.id, name: 'Ann' });
  assert.ok(c.friends['Agnes Bloom'] === undefined, 'and Agnes isn\'t mad about it');
});

test('one save with one of everything', () => {
  const one = play(), a = one.join('Ann', true);
  a.inv = Object.keys(ITEMS).filter((t) => !['key', 'package', 'blaster'].includes(t)).slice(0, a.inv.length).map((type) => one.sim.makeItem(type, a));
  const rest = Object.keys(ITEMS).filter((t) => !['key', 'package', 'blaster'].includes(t)).slice(a.inv.length);
  a.evidence = rest.map((type) => (type === 'cash' ? { type, amount: 5 } : one.sim.makeItem(type, a)));
  one.sim.bust(a, { name: 'A cop' });
  const d = tidySave(JSON.parse(JSON.stringify(one.sim.toSave())));
  assert.deepEqual(d.people[0].evidence.map((i) => i.type).filter((t) => t !== 'cash').sort(), a.evidence.map((i) => i.type).filter((t) => t !== 'cash').sort());
});

test('broken or made-up saves can\'t break the game', () => {
  for (const bad of [null, 0, '', 'hello', [], {}, { people: 'no' }, { people: {} }]) assert.equal(tidySave(bad), null);
  const junk = [null, undefined, -1, 1e99, NaN, 'x', '__proto__', {}, [], [[]], { type: 'gun' }, { type: '__proto__' }, true, '#zzzzzz', 'constructor'];
  let n = 0;
  const any = () => junk[n++ % junk.length], keys = ['name', 'look', 'hair', 'cash', 'debt', 'frozen', 'inv', 'evidence', 'vest', 'lost', 'friends', 'favors', 'jobs', 'uniform', 'drunk', 'wanted', 'left', 'jail', 'day', 'morning', 'at'];
  for (let i = 0; i < 24; i++) {
    const people = Array.from({ length: 4 }, (_, k) => ({ ...Object.fromEntries(keys.map((key) => [key, any()])), name: k ? any() : 'Ann' }));
    if (i % 2) { people[0].inv = junk; people[0].at = [any(), any(), any()]; people[0].look = { skin: any(), hair: any(), shirt: any(), pants: any(), style: any() }; }
    const d = tidySave({ v: 1, people, host: any(), day: any(), clock: any(), records: any(), chopped: any(), items: [[any(), 1, 1, 1], any(), [{ type: 'gun' }, any(), 1, 1]], cars: [any(), { style: any(), own: 'Ann', at: [0, 29, 0] }, { style: 'sport', own: 'Ann', at: [0, 29, 0], home: any(), color: any(), hp: any() }], stores: [any(), { id: any(), till: any(), mad: any() }, { id: 'mart', till: any(), mad: [any(), any()] }] });
    const two = play(d, { peds: 1 }), a = two.join('Ann', true);
    two.run(0.5);
    for (const v of [a.x, a.z, a.cash, a.debt, a.hp, two.sim.clock, two.sim.day]) assert.ok(Number.isFinite(v), `round ${i}`);
    assert.ok(two.sim.canStand(a.x, a.z) && PLAYER_COLORS.includes(a.look.shirt));
    assert.ok(tidySave(JSON.parse(JSON.stringify(two.sim.toSave()))));
  }
});

test('a maxed out card is still maxed out', () => {
  const one = play(), a = one.join('Ann', true);
  one.sim.charge(a, CARD_LIMIT);
  one.sim.payBack(a, 100);
  const b = one.again().join('Ann', true);
  assert.deepEqual([b.frozen, b.debt], [true, CARD_LIMIT - 100]);
});

// ---- The files --------------------------------------------------------------------------------
test('five slots: write one, list them, erase it', (t) => {
  const slots = new Slots(folder(t)), one = play(), a = one.join('Ann', true);
  one.join('Ben');
  a.cash = 640;
  assert.deepEqual(slots.list(), Array(SAVE.slots).fill(null));
  assert.equal(slots.write(3, one.sim.toSave()), true);
  const [x, y, z] = slots.list();
  assert.deepEqual([x, y, z.day, z.cash, z.who], [null, null, 1, 640, ['Ann', 'Ben']]);
  assert.ok(Math.abs(z.saved - Date.now()) < 5000);
  assert.deepEqual([slots.good(0), slots.good(1), slots.good(SAVE.slots), slots.good(SAVE.slots + 1), slots.good('1'), slots.good(1.5)], [false, true, true, false, false, false]);
  slots.erase(3);
  assert.deepEqual(slots.list(), Array(SAVE.slots).fill(null));
  assert.deepEqual(fs.readdirSync(slots.folder), []);
});

test('a broken file means you go back to the save before it', (t) => {
  const slots = new Slots(folder(t)), one = play(), a = one.join('Ann', true);
  a.cash = 1;
  slots.write(1, one.sim.toSave());
  a.cash = 2;
  slots.write(1, one.sim.toSave());
  assert.equal(slots.read(1).people[0].cash, 2);
  for (const broken of ['', '{"people":[{"na', '\0\0\0\0', 'null']) {
    fs.writeFileSync(slots.file(1), broken);
    assert.equal(slots.read(1).people[0].cash, 1);
  }
  fs.rmSync(slots.file(1)); // the PC died right in the middle of swapping them
  assert.equal(slots.read(1).people[0].cash, 1);
});

test('when saving doesn\'t work, the old save is still fine and you get told', (t) => {
  const slots = new Slots(folder(t)), game = new Game({ slots, start: 'night' });
  game.start(1);
  try {
    const a = game.sim.players.get(game.sim.addPlayer('Ann', true)), said = [];
    a.cash = 100;
    game.save();
    game.sim.send = (id, m) => { if (m.t === 'note') said.push(m.text); };
    fs.mkdirSync(slots.file(1, 'new')); // now it can't write there
    a.cash = 200;
    game.save(); game.save();
    assert.equal(slots.read(1).people[0].cash, 100);
    assert.deepEqual(said.filter((s) => /save/.test(s)).length, 1, 'once is enough');
    fs.rmSync(slots.file(1, 'new'), { recursive: true });
    game.save();
    assert.equal(slots.read(1).people[0].cash, 200);
  } finally { game.stop(); }
});

test('a save from a newer version is left alone', (t) => {
  const slots = new Slots(folder(t)), game = new Game({ slots });
  fs.mkdirSync(slots.folder);
  const theirs = JSON.stringify({ v: SAVE.version + 1, people: [], more: 'things' });
  fs.writeFileSync(slots.file(2), theirs);
  assert.deepEqual(slots.list()[1], { newer: true });
  assert.throws(() => game.start(2), /newer version/);
  game.stop();
  assert.equal(fs.readFileSync(slots.file(2), 'utf8'), theirs);
});

test('the game saves when somebody leaves, when a day ends and when you quit', async (t) => {
  const slots = new Slots(folder(t)), game = new Game({ slots, start: 'night' }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  game.start(4);
  try {
    await wait(60);
    assert.equal(slots.read(4), null, 'nothing to save yet');
    const a = game.sim.players.get(game.sim.addPlayer('Ann', true)), b = game.sim.players.get(game.sim.addPlayer('Ben'));
    b.cash = 321;
    game.sim.removePlayer(b.id);
    await wait(60);
    assert.equal(slots.read(4).people.find((o) => o.name === 'Ben').cash, 321);
    game.sim.clock = DAY.end - 0.001;
    await wait(200);
    assert.equal(slots.read(4).day, 2);
    a.cash = 999;
    game.stop();
    assert.equal(slots.read(4).people.find((o) => o.name === 'Ann').cash, 999);
    // Pick it up again, and leave slot 5 alone
    game.start(4);
    assert.equal(game.sim.players.get(game.sim.addPlayer('Ann', true)).cash, 999);
    game.start(0);
    game.sim.addPlayer('Ann', true);
    game.stop();
    assert.equal(slots.list().filter(Boolean).length, 1, 'a game without a slot doesn\'t get saved');
  } finally { game.stop(); }
});

test('the menu can see, start and erase saves, and quitting saves the game', async (t) => {
  const dir = folder(t), game = spawn(process.execPath, ['server/main.js', '--port', '47932', '--only-this-pc', '--evening', '--saves', dir], { cwd: path.resolve(import.meta.dirname, '..') });
  t.after(() => game.kill());
  const address = await new Promise((r) => { let said = ''; game.stdout.on('data', (d) => { said += d; const m = said.match(/http:\/\/\S+/); if (m) r(m[0]); }); });
  const ask = (where) => new Promise((r) => { http.request(new URL(where, address), { method: 'POST' }, (res) => { let body = ''; res.on('data', (d) => { body += d; }); res.on('end', () => r({ status: res.statusCode, ...JSON.parse(body) })); }).end(); });
  assert.deepEqual((await ask('/api/saves')).saves, Array(SAVE.slots).fill(null));
  for (const slot of ['6', '-1', '1.5', 'x', '../1']) assert.equal((await ask(`/api/solo?slot=${encodeURIComponent(slot)}`)).status, 400, slot);
  assert.equal((await ask('/api/solo?slot=2')).status, 200);
  const ws = new WebSocket(`${address.replace('http', 'ws')}play`);
  await new Promise((r) => { ws.onmessage = (e) => { if (JSON.parse(e.data).t === 'welcome') r(); }; ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', net: NET, name: 'Ann' })); });
  await ask('/api/erase?slot=2');
  await ask('/api/leave');
  const saved = (await ask('/api/saves')).saves;
  assert.deepEqual([saved[0], saved[1].who], [null, ['Ann']], 'you can\'t erase the one you\'re playing');
  assert.deepEqual((await ask('/api/erase?slot=2')).saves, Array(SAVE.slots).fill(null));
});

test('quitting while you\'re dead doesn\'t get an escaped prisoner out of anything', () => {
  for (const [by, jailed] of [['cop', true], ['player', false]]) {
    const one = play(), a = one.join('Ann', true);
    a.evidence = [{ type: 'shotgun', ammo: 4 }];
    a.inv.fill(null);
    Object.assign(a, { wanted: 3, wantedUntil: 0, dead: one.sim.t, hp: 0, downBy: by });
    const two = one.again(), b = two.join('Ann', true);
    assert.equal(!!b.jail, jailed, by);
    assert.ok(!have(b).includes('shotgun'), 'the cops still have it');
    assert.ok(b.evidence.some((i) => i.type === 'shotgun'));
    if (!jailed) assert.equal(b.wanted, 3);
    assert.equal(b.dead, 0);
  }
});
