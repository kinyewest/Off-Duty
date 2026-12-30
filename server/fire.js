// Gas, matches, and everything you shouldn't do with them.
//
//   this.gas       puddles: { id, x, z, y, r, n (splashes), by, lit, out }. `lit` is when it caught fire, `out` when it stops
//   this.sparks    things that are about to catch fire or blow up: { at, go }
//   this.pumpsOut  gas pumps that blew up -> when they work again
//   car.junk       what somebody put in the gas tank: { what, by }
//   car.boomAt     when the car blows up, and car.boomBy is whose fault that is
import { CAR, FIRE, ITEMS, PLAYER } from '../shared/config.js';
import { groundHeight } from '../shared/city.js';
import { PUMPS } from '../shared/shops.js';
import { rayCity, raySphere } from '../shared/physics.js';
import { TANK, fromCar, speedOf } from '../shared/car.js';
import { round } from './util.js';
import { SHOUTS } from './people.js';

export const fireMethods = {
  setupFire() { this.gas = new Map(); this.sparks = []; this.pumpsOut = new Map(); },
  clearFire() {
    this.setupFire();
    for (const c of [...this.players.values(), ...this.npcs.values()]) c.fireUntil = 0;
    for (const c of this.cars.values()) c.boomAt = 0;
    this.tell({ t: 'gasAll', list: [] });
  },
  gasCard(g) { return [g.id, round(g.x), round(g.z), round(g.r), g.lit ? 1 : 0]; },
  // For somebody who just showed up
  sendGas(p) { this.send(p.id, { t: 'gasAll', list: [...this.gas.values()].map((g) => this.gasCard(g)) }); },
  // Who gets blamed, even if they left
  starter(id, x, z) { return this.players.get(id) || { id: 0, kind: 'fire', name: 'A fire', x, z }; },

  // ---- Pouring --------------------------------------------------------------------------
  // Just past your feet, unless there's a wall there
  spotAhead(p, far) {
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), go = Math.max(0, Math.min(far, rayCity(p.x, p.y + 0.6, p.z, dx, 0, dz, far + 0.3, this.city.solids) - 0.3));
    return { x: p.x + dx * go, z: p.z + dz * go };
  },
  pour(p, it) {
    if (p.car) return this.note(p, 'Get out of the car first');
    if (!it.gas) return this.note(p, 'It\'s empty. Fill it up at GAS & SIP');
    it.gas--;
    const { x, z } = this.spotAhead(p, 0.9);
    this.spill(x, z, p.id);
    this.tell({ t: 'pour', id: p.id });
    this.sendInv(p);
  },
  // Pour twice in the same spot and the puddle gets bigger
  spill(x, z, by) {
    let g = [...this.gas.values()].find((o) => !o.lit && Math.hypot(o.x - x, o.z - z) < 0.6);
    if (g) Object.assign(g, { n: g.n + 1, by, r: Math.min(FIRE.biggest, FIRE.puddle * Math.sqrt(1 + (g.n) * 0.55)), dryAt: this.t + FIRE.dry });
    else {
      if (this.gas.size >= FIRE.most) this.dryUp([...this.gas.values()].find((o) => !o.lit) || this.gas.values().next().value);
      g = { id: this.nextId++, x, z, y: groundHeight(x, z), r: FIRE.puddle, n: 1, by, lit: 0, out: 0, dryAt: this.t + FIRE.dry };
      this.gas.set(g.id, g);
    }
    this.tell({ t: 'gas', g: this.gasCard(g) });
    // Pouring gas on a fire works the way you think it does
    if ([...this.gas.values()].some((o) => o.lit && Math.hypot(o.x - x, o.z - z) < o.r + g.r)) this.light(g, by);
    return g;
  },
  dryUp(g) { this.gas.delete(g.id); this.tell({ t: 'gasGone', id: g.id }); },

  // ---- The pumps ------------------------------------------------------------------------
  usePump(p, s) {
    if (this.pumpsOut.get(s.pump) > this.t) return this.note(p, 'OUT OF ORDER. Wonder why');
    if (p.pumpAt > this.t) return;
    p.pumpAt = this.t + 0.5;
    const it = this.held(p), can = it?.type === 'gascan' && it;
    if (can && can.gas >= FIRE.can) return this.note(p, 'It\'s full. Go have fun');
    const price = can ? Math.ceil(((FIRE.can - can.gas) / FIRE.can) * FIRE.fill) : FIRE.splash;
    const no = this.settleUp(p, {}, price, p.cash >= price ? 'cash' : 'card', 'Gas');
    if (no) return this.note(p, no);
    if (can) { can.gas = FIRE.can; this.note(p, 'Filled it up. That\'s a lot of gas'); }
    else for (let i = 0; i < 3; i++) { const at = this.spotAhead(p, 0.5); this.spill(at.x, at.z, p.id); }
    this.tell({ t: 'pump', x: s.x, z: s.z });
    this.sendInv(p);
  },
  blowPump(i, by) {
    if (this.pumpsOut.get(i) > this.t) return;
    this.pumpsOut.set(i, this.t + FIRE.pump);
    const { x, z } = PUMPS[i];
    for (let k = 0; k < 5; k++) { const a = k * 1.257; this.light(this.spill(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5, by), by); }
    this.explode({ x, y: 0.8, z }, this.starter(by, x, z), FIRE.pumpBoom);
  },

  // ---- Matches --------------------------------------------------------------------------
  // The first click lights one, and the second one drops it where you're looking
  strike(p, it) {
    if (p.car) return this.note(p, 'Not in the car. It smells like gas in here');
    if (this.t > p.litUntil) {
      if (it.left < 1) return this.matchGone(p, it);
      it.left--;
      p.litUntil = this.t + FIRE.match;
      this.tell({ t: 'strike', id: p.id });
      return this.sendInv(p);
    }
    p.litUntil = 0;
    const eye = p.y + (p.crouch ? PLAYER.crouchEye : PLAYER.eye), k = Math.cos(p.pitch || 0), d = [-Math.sin(p.yaw) * k, Math.sin(p.pitch || 0), -Math.cos(p.yaw) * k];
    const go = Math.max(0, rayCity(p.x, eye, p.z, ...d, FIRE.toss, this.city.solids) - 0.1), x = p.x + d[0] * go, z = p.z + d[2] * go, by = p.id;
    this.tell({ t: 'match', id: p.id, x: round(x), z: round(z) });
    this.sparks.push({ at: this.t + 0.4, go: () => this.ignite(x, z, 0.2, by) });
    this.matchGone(p, it);
  },
  matchGone(p, it) {
    if (it.left > 0) return;
    const slot = p.inv.indexOf(it);
    if (slot >= 0) this.usedUp(p, slot);
  },
  // Lit, and still in your hand
  litMatch(p) { const it = this.held(p); return p.litUntil > this.t && it?.type === 'matches' ? it : null; },

  // ---- Gas tanks ------------------------------------------------------------------------
  // Pressing E on the little door on the side of a car
  tank(p, id) {
    const car = this.cars.get(id), it = this.held(p);
    if (!car || !it || p.car) return;
    const at = fromCar(car, TANK.x, TANK.z);
    if (Math.hypot(at.x - p.x, at.z - p.z) > PLAYER.reach + 0.5 || speedOf(car) > 1.5) return;
    if (it.type === 'matches') {
      if (!this.litMatch(p)) return this.note(p, 'Light a match first');
      if (car.burnt) return this.note(p, 'There\'s nothing left in there to burn');
      p.litUntil = 0;
      this.matchGone(p, it);
      this.tell({ t: 'tank', id: car.id, what: 'match' });
      this.note(p, 'RUN!');
      this.doom(car, p.id, FIRE.fuse);
      return this.hotStuff(p);
    }
    if (!FIRE.junk.includes(it.type)) return;
    if (car.burnt || car.hp <= 0) return this.note(p, 'This car has been through enough');
    if (car.junk) return this.note(p, 'There\'s already something in there');
    car.junk = { what: it.type, by: p.id };
    this.usedUp(p);
    this.tell({ t: 'tank', id: car.id, what: it.type });
    this.note(p, `You put ${it.type === 'donuts' ? 'the donuts' : `a ${ITEMS[it.type].name.toLowerCase()}`} in the gas tank. Now wait for somebody to start it`);
    this.hotStuff(p);
    const driver = this.driverOf(car);
    if (driver && !driver.dead) this.startCar(car, driver); // it's already running
  },
  // Somebody turned the key
  startCar(car, who) {
    if (!car.junk || car.boomAt || car.hp <= 0) return;
    const { what, by } = car.junk;
    car.junk = null;
    this.tell({ t: 'splutter', id: car.id });
    if (who.kind === 'player') this.note(who, `Why does the engine smell like ${{ soda: 'soda', hotdog: 'hot dogs', donuts: 'donuts' }[what]}?`);
    else this.say(who, this.of(SHOUTS.splutter));
    this.doom(car, by, FIRE.start);
  },
  doom(car, by, wait) { if (!car.boomAt && !car.burnt) Object.assign(car, { boomAt: this.t + wait, boomBy: by }); },
  blowUp(car) {
    Object.assign(car, { boomAt: 0, junk: null, burnt: true, hp: 0 });
    const by = this.starter(car.boomBy, car.x, car.z);
    this.tell({ t: 'carBoom', id: car.id });
    this.explode({ x: car.x, y: car.y + 0.7, z: car.z }, by, 1);
    // What was in the tank ends up on the street
    for (const [x, z] of [[-1.7, 0.8], [1.7, -0.6], [0, 2.8]]) { const at = fromCar(car, x, z); this.light(this.spill(at.x, at.z, car.boomBy), car.boomBy); }
  },

  // ---- Fire -----------------------------------------------------------------------------
  // Fire gets to this spot. Does anything there care?
  ignite(x, z, far, by, y = groundHeight(x, z)) {
    let lit = false;
    for (const g of [...this.gas.values()]) if (!g.lit && Math.abs(g.y - y) < 0.7 && Math.hypot(g.x - x, g.z - z) < g.r + far) { this.light(g, by); lit = true; }
    for (const it of [...this.items.values()]) if (it.item.type === 'gascan' && Math.abs(it.y - y) < 1 && Math.hypot(it.x - x, it.z - z) < 0.4 + far) { this.blowCan(it, by); lit = true; }
    return lit;
  },
  light(g, by) {
    if (g.lit) return;
    const alone = ![...this.gas.values()].some((o) => o.lit && this.t - o.lit < 4 && Math.hypot(o.x - g.x, o.z - g.z) < 8), who = this.starter(by, g.x, g.z);
    Object.assign(g, { lit: this.t, out: this.t + FIRE.burn + Math.min(6, g.n), by, spread: false });
    this.tell({ t: 'gas', g: this.gasCard(g) });
    // A lot of gas in one place doesn't just burn
    if (g.n >= FIRE.blows) this.sparks.push({ at: this.t + 0.5, go: () => this.explode({ x: g.x, y: g.y + 0.3, z: g.z }, who, 0.6) });
    if (!alone) return;
    this.scare(who, g.x, g.z);
    if (who.kind === 'player') this.crime(who, 1, {});
  },
  // Blows up a gas can that's lying around. An empty one only rattles.
  blowCan(it, by) {
    const { gas } = it.item;
    if (!gas || !this.items.has(it.id) || it.doomed) return;
    it.doomed = true;
    this.sparks.push({ at: this.t + 0.25, go: () => {
      if (!this.items.delete(it.id)) return; // somebody picked it up. Brave
      this.explode({ x: it.x, y: it.y + 0.2, z: it.z }, this.starter(by, it.x, it.z), this.canPower(gas));
    } });
  },
  canPower(gas) { return 0.5 + 0.5 * (gas / FIRE.can); },
  // What a bullet does on its way: { reach, go } for the first thing that burns, or null
  shotGas([ox, oy, oz], [dx, dy, dz], reach, by) {
    let best = null;
    for (const it of this.items.values()) {
      if (it.item.type !== 'gascan' || !it.item.gas) continue;
      const t = raySphere(ox, oy, oz, dx, dy, dz, it.x, it.y + 0.22, it.z, 0.3);
      if (t < reach) { reach = t; best = { reach: t, go: () => this.blowCan(it, by) }; }
    }
    if (best) return best;
    const x = ox + dx * reach, y = oy + dy * reach, z = oz + dz * reach;
    const pump = PUMPS.findIndex((p) => Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.4 && y > 0.25 && y < 2);
    if (pump >= 0) return { reach, go: () => this.blowPump(pump, by) };
    return y < groundHeight(x, z) + 0.15 ? { reach, go: () => this.ignite(x, z, 0.12, by) } : null;
  },
  // Everything around an explosion that burns too
  chain({ x, z }, size, by) {
    const soon = (d, go) => this.sparks.push({ at: this.t + 0.1 + d * 0.05, go });
    for (const g of this.gas.values()) { const d = Math.hypot(g.x - x, g.z - z); if (!g.lit && d < 4 * size + g.r) soon(d, () => this.gas.has(g.id) && this.light(g, by)); }
    for (const it of this.items.values()) { const d = Math.hypot(it.x - x, it.z - z); if (it.item.type === 'gascan' && d < 4.5 * size) soon(d, () => this.blowCan(it, by)); }
    PUMPS.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < 3.5 * size) soon(d + 4, () => this.blowPump(i, by)); });
  },

  // Standing in it is a bad idea
  setOnFire(c, by) {
    if (c.dead || c.kind === 'dale') return;
    const fresh = !(c.fireUntil > this.t);
    c.fireUntil = this.t + FIRE.person;
    c.fireBy = by;
    if (!fresh) return;
    c.burnAt = this.t;
    const who = this.starter(by, c.x, c.z);
    if (c.kind === 'player') return this.note(c, 'YOU\'RE ON FIRE! Get out of there!');
    this.say(c, this.of(SHOUTS.fire));
    if (who.kind === 'player') this.crime(who, 2, c);
  },
  stepFire(dt) {
    const soon = this.sparks;
    this.sparks = [];
    for (const s of soon) if (this.t >= s.at) s.go(); else this.sparks.push(s);
    for (const g of [...this.gas.values()]) {
      if (this.t > (g.lit ? g.out : g.dryAt)) { this.dryUp(g); continue; }
      if (!g.lit) continue;
      if (!g.spread && this.t - g.lit > FIRE.spread) {
        g.spread = true;
        this.ignite(g.x, g.z, g.r + 0.15, g.by, g.y);
        PUMPS.forEach((p, i) => { if (Math.hypot(p.x - g.x, p.z - g.z) < g.r + 0.8) this.sparks.push({ at: this.t + 2, go: () => this.blowPump(i, g.by) }); });
      }
      for (const c of [...this.players.values(), ...this.npcs.values()]) if (!c.car && !c.dead && Math.abs(c.y - g.y) < 0.6 && Math.hypot(c.x - g.x, c.z - g.z) < g.r + 0.15) this.setOnFire(c, g.by);
      for (const car of this.cars.values()) {
        if (car.burnt || Math.hypot(car.x - g.x, car.z - g.z) > CAR.long / 2 + g.r) continue;
        const s = Math.sin(car.yaw), k = Math.cos(car.yaw), dx = g.x - car.x, dz = g.z - car.z;
        if (Math.abs(dx * k - dz * s) > CAR.wide / 2 + g.r * 0.6 || Math.abs(dx * s + dz * k) > CAR.long / 2 + g.r * 0.6) continue;
        car.hp = Math.max(0, car.hp - FIRE.car * dt);
        if (!car.hp) this.doom(car, g.by, 1);
      }
      // Somebody left a gas can in the middle of it
      for (const it of [...this.items.values()]) if (it.item.type === 'gascan' && Math.hypot(it.x - g.x, it.z - g.z) < g.r + 0.2) this.blowCan(it, g.by);
    }
    for (const c of [...this.players.values(), ...this.npcs.values()]) {
      if (c.dead) { c.fireUntil = 0; continue; }
      if (!(c.fireUntil > this.t) || this.t < c.burnAt) continue;
      c.burnAt = this.t + 0.5;
      const by = this.starter(c.fireBy, c.x, c.z);
      this.hurt(c, FIRE.hurt / 2, by);
      if (c.kind !== 'player') continue;
      // You're holding WHAT?
      const can = [...c.inv, c.stash].find((i) => i?.type === 'gascan' && i.gas);
      if (can) { const power = this.canPower(can.gas); can.gas = 0; this.sendInv(c); this.explode({ x: c.x, y: c.y + 0.8, z: c.z }, by, power); }
    }
    for (const car of [...this.cars.values()]) if (car.boomAt && this.t >= car.boomAt) this.blowUp(car);
    for (const p of this.players.values()) if (p.litUntil && (this.t > p.litUntil || this.held(p)?.type !== 'matches' || p.dead)) {
      p.litUntil = 0;
      for (const it of p.inv) if (it?.type === 'matches') this.matchGone(p, it); // that was the last one
    }
  },
};
