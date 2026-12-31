// Saving a game and picking it up again later. What gets saved: the day and the time, everybody's things, friends
// and trouble, the cars they bought and whatever is lying around. The town itself starts fresh every time.
//
//   this.gone    everybody who isn't here right now, by name. Joining under the same name gets you your things back
//   this.host    whose PC this is, so they can change their name and still be themselves
//
// server/slots.js puts what toSave() returns in a file. A save file could be old, broken or made by hand, so
// tidySave() only lets things through that the game knows.
import { CARD_LIMIT, DAY, FIRE, GUNS, INVENTORY, ITEMS, MONEY, PLAYER, PLAYER_COLORS, SAVE } from '../shared/config.js';
import { BACK_SPOTS, CELL_SPOTS, POLICE_DOOR, inCell } from '../shared/city.js';
import { gapTo } from '../shared/car.js';
import { RIDES, RIDE_SPOTS, SHOPS } from '../shared/shops.js';
import { inSewer } from '../shared/sewer.js';
import { round } from './util.js';

const SLOTS = INVENTORY.hotbar + INVENTORY.bag, RICHEST = 1e9;

export const saveMethods = {
  // ---- What's yours ---------------------------------------------------------------------
  keep(p) {
    const at = p.away || (p.rest && p.rest !== 'work' && p.upAt ? p.upAt : p); // not in the bed, next to it. And not in another dimension
    return {
      id: p.id, name: p.name, look: p.look, hair: p.hair, uniform: p.uniform, inv: (p.away || p).inv, stash: p.stash, evidence: p.evidence,
      cash: p.cash, debt: p.debt, frozen: p.frozen, advanced: p.advanced, vest: p.vest, lost: p.lost, drunk: p.drunk,
      friends: p.friends, favors: p.favors, jobs: p.jobs,
      wanted: p.wanted, left: p.wanted ? Math.max(0, p.wantedUntil - this.t) : 0, jail: p.jail ? Math.max(1, p.jail.until - this.t) : 0, cleared: p.cleared,
      day: this.day, morning: this.isMorning(), at: p.dead ? null : [at.x, at.z, at.yaw], by: p.dead ? p.downBy : '',
    };
  },
  // Leaving doesn't pay your debt, and it doesn't get you out of jail either.
  remember(p) {
    p.job = null; // Agnes finds somebody else
    const mine = p.away || p;
    mine.inv = mine.inv.map((i) => (i?.type === 'package' ? null : i));
    this.gone.set(p.name.toLowerCase(), this.keep(p));
    this.saveSoon = true;
  },
  recall(p, host) {
    const mine = p.name.toLowerCase(), key = host && !this.gone.has(mine) ? this.host : mine, old = this.gone.get(key);
    if (host) this.host = mine;
    if (!old) return null;
    this.gone.delete(key);
    const { hair, inv, stash, evidence, cash, debt, frozen, advanced, vest, lost, drunk, friends, favors, jobs } = old;
    Object.assign(p, { hair, inv, stash, evidence, cash, debt, frozen, advanced, vest, lost, drunk, friends, favors, jobs });
    p.look = { ...old.look, shirt: p.look.shirt };
    const theirs = [...this.items.values()].map((i) => i.item).concat(...[...this.players.values(), ...this.gone.values()].flatMap((o) => [o.inv, o.evidence, o.stash]));
    for (const i of theirs) if (i?.owner === old.id) Object.assign(i, { owner: p.id, name: p.name });
    for (const c of this.cars.values()) if (c.own === old.name) c.own = p.name;
    for (const s of this.stores.values()) if (s.mad.delete(old.id)) s.mad.add(p.id);
    return old;
  },
  // Your color is your front door too, so you get the same one again if nobody took it.
  colorFor(name, host) {
    const old = this.gone.get(name.toLowerCase()) || (host ? this.gone.get(this.host) : null), used = new Set([...this.players.values()].map((p) => p.look.shirt));
    const theirs = new Set([...this.gone.values()].map((o) => o.look.shirt)), free = PLAYER_COLORS.filter((c) => !used.has(c));
    return free.find((c) => c === old?.look.shirt) || free.find((c) => !theirs.has(c)) || free[0] || PLAYER_COLORS[0];
  },

  // Where you show up: at home in the morning, at the bar at night, or right where you were if time didn't move on without you
  arrive(p, old) {
    const same = old && old.day === this.day && old.morning === this.isMorning();
    // You left while you were dead. That doesn't change how it ends
    if (same && !old.at) {
      Object.assign(p, { uniform: old.uniform, wanted: old.wanted, wantedUntil: this.t + old.left, downBy: old.by });
      return this.spawn(p);
    }
    if (same) {
      Object.assign(p, { uniform: old.uniform, cleared: old.cleared });
      if (old.jail) {
        p.jail = { until: this.t + old.jail };
        const cell = this.spotFor(p, CELL_SPOTS);
        this.teleport(p, cell.x, cell.z, 0);
        return this.dayCard(p, 'You\'re still in jail.', [], true);
      }
      if (old.wanted) Object.assign(p, { wanted: old.wanted, wantedUntil: this.t + old.left });
      const at = this.standNear(old.at[0], old.at[1]);
      this.teleport(p, at.x, at.z, old.at[2]);
      return this.dayCard(p, p.wanted ? 'The cops are still looking for you.' : !this.isMorning() ? 'Right where you left off.' : p.uniform ? 'Get to work by 9:00.' : 'Put on your uniform and get to work by 9:00.', [], true);
    }
    this.takeEvidence(p);
    p.drunk = 0; // you slept it off
    if (old?.wanted >= 3) {
      p.wanted = 3;
      const at = this.spotFor(p, BACK_SPOTS);
      this.teleport(p, at.x, at.z, 0);
      return this.dayCard(p, 'You\'re in Dale\'s back room. Every cop in town knows your face.', [], true);
    }
    if (!this.isMorning()) return this.spawn(p);
    this.wakeAtHome(p);
    this.dayCard(p, 'Put on your uniform and get to work by 9:00.');
  },

  // As close to there as you can stand. A car could be parked there by now, and the cell could be shut again.
  standNear(x, z) {
    const car = [...this.cars.values()].find((c) => gapTo(c, x, z) < PLAYER.radius + 0.1), beside = car && (this.besideCar(car, 0) || this.besideCar(car, 1));
    if (beside) return beside;
    if (inCell(x, z)) return { x: POLICE_DOOR.x, z: POLICE_DOOR.z - 0.4 };
    return this.canStand(x, z) ? { x, z } : this.nav.point(this.nav.nearest(x, z));
  },

  // ---- The whole game -------------------------------------------------------------------
  toSave() {
    const people = [...this.gone.values(), ...[...this.players.values()].map((p) => this.keep(p))].slice(-SAVE.people), names = new Map(people.map((o) => [o.id, o.name]));
    // Numbers mean nothing the next time you play, so things go by whose they are
    const item = (i) => (!i || i.type === 'package' ? null : i.type === 'key' ? { type: 'cuffs' } : 'owner' in i ? { ...i, owner: names.get(i.owner) || '' } : i);
    return {
      v: SAVE.version, saved: Date.now(), host: this.host, day: this.day, clock: round(this.clock), records: this.records, chopped: this.chopped,
      people: people.map(({ id, ...o }) => ({ ...o, inv: o.inv.map(item), stash: item(o.stash), evidence: o.evidence.map(item) })),
      items: [...this.items.values()].map((i) => [item(i.item), round(i.x), round(i.y), round(i.z)]).filter(([i]) => i),
      cars: [...this.cars.values()].filter((c) => c.own).map((c) => ({ style: c.style, color: c.color, own: c.own, hp: Math.round(c.hp), at: [c.x, c.z, c.yaw].map(round), home: c.home })),
      stores: [...this.stores].map(([id, s]) => ({ id, till: s.till, mad: [...s.mad].map((o) => names.get(o)).filter(Boolean) })),
    };
  },
  // `d` has been through tidySave()
  loadSave(d) {
    const { host, day, clock, records, chopped } = d, ids = new Map();
    Object.assign(this, { host, day, clock, records, chopped });
    for (const o of d.people) {
      o.id = this.nextId++;
      ids.set(o.name.toLowerCase(), o.id);
      this.gone.set(o.name.toLowerCase(), o);
    }
    const whose = (i) => { if (i && 'owner' in i) i.owner = ids.get(i.owner.toLowerCase()) || 0; return i; };
    for (const o of d.people) { o.inv.forEach(whose); whose(o.stash); o.evidence.forEach(whose); }
    for (const [id, i] of this.items) if (inSewer(i.x, i.z)) this.items.delete(id); // what washed up is in the save
    for (const [i, x, y, z] of d.items) this.placeItem(whose(i), x, y, z);
    for (const c of d.cars) {
      const home = RIDE_SPOTS.find((s) => s.x === c.home?.x && s.z === c.home?.z) || this.lot();
      if (!home) continue;
      const [x, z, yaw] = c.at, at = this.roomFor(x, z, yaw) ? { x, z, yaw } : home;
      this.addCar({ ...at, home, style: c.style, name: RIDES.find((r) => r.style === c.style).car, own: c.own, color: c.color }).hp = c.hp;
    }
    for (const { id, till, mad } of d.stores) Object.assign(this.stores.get(id), { till, mad: new Set(mad.map((name) => ids.get(name.toLowerCase())).filter(Boolean)) });
  },
};

// Puts the people somebody made friends with first in line, so they're in town when you come back
export function friendsFirst(names, save) {
  const best = new Map();
  for (const o of save.people) for (const [name, n] of Object.entries(o.friends)) best.set(name, Math.max(best.get(name) || 0, n));
  return names.map((who, i) => [who, best.get(who[0]) || 0, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([who]) => who);
}

// ---- Reading a file nobody promised anything about -------------------------------------------
const num = (v, lo, hi, or = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
const whole = (...a) => Math.round(num(...a));
const word = (v, most = 40) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, most) : '');
const list = (v, most) => (Array.isArray(v) ? v.slice(0, most) : []);
const color = (v, or) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
const spot = (v) => (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Math.abs(n) < 2000) ? v : null);
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

function tidyItem(i) {
  if (!i || !has(ITEMS, i.type) || ['key', 'package', 'blaster'].includes(i.type)) return null;
  const it = { type: i.type };
  if (GUNS[i.type]) it.ammo = whole(i.ammo, 0, GUNS[i.type].mag);
  if (['wallet', 'hand'].includes(i.type)) Object.assign(it, { owner: word(i.owner), name: word(i.name) });
  if (i.type === 'wallet' && i.cash) it.cash = whole(i.cash, 0, RICHEST);
  if (i.type === 'cash') it.amount = whole(i.amount, 0, RICHEST);
  if (i.type === 'gascan') it.gas = whole(i.gas, 0, FIRE.can);
  if (i.type === 'bucket') it.gunk = whole(i.gunk, 0, 1);
  if (i.type === 'matches') it.left = whole(i.left, 1, FIRE.matches);
  if (i.type === 'darts') it.n = whole(i.n, 1, 3);
  if (i.type === 'cue') it.hits = whole(i.hits, 0, 99);
  if (has(ITEMS, i.was)) Object.assign(it, { was: i.was, back: whole(i.back, 0, SLOTS - 1) });
  return it;
}

function tidyPerson(o) {
  const name = word(o?.name, 24).trim();
  if (!name) return null;
  const l = o.look || {}, points = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).slice(0, 200).map(([k, n]) => [word(k), whole(n, -100, 1e6, 0)]));
  const look = { skin: color(l.skin, '#e0ac7e'), hair: color(l.hair, '#4a2c20'), shirt: color(l.shirt, PLAYER_COLORS[0]), pants: color(l.pants, '#33363f'), style: word(l.style, 16) || 'short', size: 1, wide: 1 };
  return {
    name, look, hair: { style: word(o.hair?.style, 16) || look.style, hair: color(o.hair?.hair, look.hair) }, uniform: o.uniform === true,
    inv: Array.from({ length: SLOTS }, (_, i) => tidyItem(list(o.inv, SLOTS)[i])), stash: tidyItem(o.stash), evidence: list(o.evidence, 60).map(tidyItem).filter(Boolean),
    cash: whole(o.cash, 0, RICHEST), debt: whole(o.debt, 0, MONEY.most), frozen: o.frozen === true || o.debt >= CARD_LIMIT, advanced: whole(o.advanced, 0, 1e6), vest: num(o.vest, 0, 200),
    lost: o.lost === true, drunk: num(o.drunk, 0, 99), friends: points(o.friends), favors: points(o.favors), jobs: whole(o.jobs, 0, 9999),
    wanted: whole(o.wanted, 0, 3), left: num(o.left, 0, 3600), jail: num(o.jail, 0, 3600), cleared: o.cleared === true, day: whole(o.day, 1, 1e6), morning: o.morning === true, at: spot(o.at), by: word(o.by, 16),
  };
}

// Returns null if there's nothing in there we can use
export function tidySave(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.people)) return null;
  const people = d.people.slice(-SAVE.people).map(tidyPerson).filter(Boolean), record = (r, what) => (r && word(r.name, 24) ? { name: word(r.name, 24), [what]: whole(r[what], 1, 999) } : null);
  return {
    v: SAVE.version, saved: num(d.saved, 0, 1e14), host: word(d.host, 24).toLowerCase(), day: whole(d.day, 1, 1e6), clock: num(d.clock, DAY.wake, DAY.end - 1), chopped: whole(d.chopped, 0, 99),
    records: { darts: record(d.records?.darts, 'points'), pool: record(d.records?.pool, 'shots'), goobers: record(d.records?.goobers, 'kills') }, people,
    items: list(d.items, 80).filter((i) => Array.isArray(i) && i.slice(1).every((n) => typeof n === 'number' && Math.abs(n) < 2000)).map(([i, x, y, z]) => [tidyItem(i), x, y, z]).filter(([i]) => i),
    cars: list(d.cars, 12).filter((c) => RIDES.some((r) => r.style === c?.style) && word(c.own, 24) && spot(c.at)).map((c) => ({ style: c.style, color: color(c.color, '#d8553f'), own: word(c.own, 24), hp: num(c.hp, 0, 100, 100), at: c.at, home: c.home })),
    stores: list(d.stores, 40).filter((s) => has(SHOPS, s?.id)).map((s) => ({ id: s.id, till: whole(s.till, 0, 5000), mad: list(s.mad, 40).map((n) => word(n, 24)) })),
  };
}
