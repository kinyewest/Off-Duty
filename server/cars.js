// Cars: getting in and out, townsfolk traffic, stealing, crashing, and running people over.
//
// If a player is driving, their own game window moves the car and tells us where it is. We move all
// the others: traffic, parked cars that got hit, and cars somebody jumped out of.
import { CAR, CAR_STYLES, CROWD, PLAYER, JAIL } from '../shared/config.js';
import { PARKED, LANES, WEAK, onMap, inTown, groundHeight, setCellWall, setProp, inCell } from '../shared/city.js';
import { rayBox, canSee } from '../shared/physics.js';
import { CORNERS, lanesAt } from '../shared/map.js';
import { near, between } from '../shared/near.js';
import { SEATS, SEAT_DROP, fromCar, toCar, speedOf, forwardSpeed, gapTo, massOf, wheelHeights, steerLimit, overlap, stepCars, rayCar } from '../shared/car.js';
import { CAR_LINES } from './people.js';

const HX = CAR.wide / 2, HZ = CAR.long / 2, BODY = 0.28; // how much room a person needs next to a car
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round = (n, k = 100) => Math.round(n * k) / k;
const boxOf = (c, grow = 0) => ({ x: c.x, z: c.z, yaw: c.yaw, hx: HX + grow, hz: HZ + grow });
const solidBox = (s) => ({ x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, yaw: 0, hx: (s.x1 - s.x0) / 2, hz: (s.z1 - s.z0) / 2 });

const TRAFFIC = [
  { style: 'taxi', color: '#e8b02e', name: 'taxi' }, { style: 'sedan', color: '#d9d2a6', name: 'Lemon' },
  { style: 'van', color: '#c9ced8', name: 'Bread Van' }, { style: 'sedan', color: '#8c4a5e', name: 'Dented Duchess' },
  { style: 'taxi', color: '#e8b02e', name: 'taxi' }, { style: 'sedan', color: '#6f8f5a', name: 'Pickle' },
  { style: 'sport', color: '#c8472f', name: 'Midlife Crisis' }, { style: 'sedan', color: '#56606e', name: 'Office Special' },
];

export const carMethods = {
  // ---- The cars in the city -----------------------------------------------------------
  setupCars({ parked, traffic }) {
    this.cars = new Map();
    this.wallDown = 0; // when somebody drove through the cell wall, or 0
    this.downProps = new Map(); // street stuff that got knocked over -> when
    this.traffic = traffic;
    this.slowAt = this.parkAt = 0;
    this.taken = new Map(); // corners somebody is driving across right now -> who, and since when
    if (parked) for (const o of PARKED) this.addCar({ ...o, home: { x: o.x, z: o.z, yaw: o.yaw } });
    for (let i = 0; i < traffic; i++) {
      // A few around the old town, and the rest anywhere
      const lane = i < 6 ? i % 2 : Math.floor(this.rnd() * LANES.length), at = Math.floor(((i + 0.4) / (i < 6 ? Math.min(6, traffic) : traffic)) * LANES[lane].length);
      const car = this.addCar({ ...TRAFFIC[i % TRAFFIC.length], x: 0, z: 0, yaw: 0 });
      this.toLane(car, this.addNpc('ped', LANES[lane][at]), lane, at);
    }
  },

  // `own` is the name of whoever bought it, if it's not just somebody's car
  addCar({ x, z, yaw, style, color, name, home = null, own = '' }) {
    const c = {
      id: this.nextId++, style, color, name, home, own, x, y: 0, z, yaw, vx: 0, vz: 0, w: 0, steer: 0, skid: 0, input: null,
      hp: CAR.hp, seats: [0, 0, 0, 0], ai: null, history: [],
      n: 0, heardAt: -99, fast: 0, brakes: false, horn: 0, // from whoever is driving
      by: 0, leftAt: 0, crashAt: -99, junk: null, burnt: false, boomAt: 0, boomBy: 0, // the last ones are in fire.js
    };
    this.cars.set(c.id, c);
    return c;
  },
  carCard(c) { return { id: c.id, style: c.style, color: c.color, name: c.name, own: c.own }; },

  carReset(car, x, z, yaw) {
    Object.assign(car, { x, z, yaw, vx: 0, vz: 0, w: 0, steer: 0, hp: CAR.hp, input: null, ai: null, history: [], fast: 0, brakes: false, by: 0, leftAt: this.t, junk: null, burnt: false, boomAt: 0 });
  },
  toLane(car, driver, lane, i) {
    const l = LANES[lane], a = l[i], b = l[(i + 1) % l.length];
    this.carReset(car, a.x, a.z, Math.atan2(-(b.x - a.x), -(b.z - a.z)));
    car.ai = { lane, i, side: 0, want: 0, wait: 0, stuck: 0, back: 0, tries: 0, dazed: 0, corner: -1, honkAt: 0, passed: 0, sayAt: 0 };
    Object.assign(driver, { state: 'walk', path: null, dodge: null });
    this.sit(driver, car, 0);
  },

  // Whose game window is moving this car right now, if anyone's
  driven(car) {
    const p = this.players.get(car.seats[0]);
    return p && !p.dead && this.t - car.heardAt < 0.4 ? p : null;
  },
  driverOf(car) { return car.seats[0] ? this.char(car.seats[0]) : null; },
  // Who gets blamed for what this car does
  blame(car) {
    const d = this.driverOf(car), last = this.players.get(car.by);
    if (d && !d.dead) return d;
    return last && this.t - car.leftAt < 6 ? last : { id: 0, kind: 'car', name: 'A runaway car', x: car.x, z: car.z };
  },
  paceOf(c) { return c.car ? speedOf(this.cars.get(c.car)) : c.speed; },

  // ---- Getting in and out -------------------------------------------------------------
  sit(c, car, seat) {
    car.seats[seat] = c.id;
    Object.assign(c, { car: car.id, seat, crouch: false, speed: 0 });
    this.seatPeople(car);
    if (seat === 0) this.startCar(car, c);
    if (c.kind !== 'player') return;
    if (seat === 0) { car.n++; car.ai = null; car.by = c.id; car.heardAt = this.t; car.lag = 0; }
    this.sendRide(c);
    this.tell({ t: 'door', x: round(car.x), z: round(car.z) });
  },
  sendRide(p) {
    const c = this.cars.get(p.car);
    this.send(p.id, c ? { t: 'ride', car: c.id, seat: p.seat, n: c.n, at: [c.x, c.z, c.yaw, c.vx, c.vz, c.w, c.steer] } : { t: 'ride', car: 0 });
  },
  // Takes someone out of their seat without putting them anywhere yet
  unseat(c) {
    const car = this.cars.get(c.car);
    if (!car) return;
    car.seats[c.seat] = 0;
    car.leftAt = this.t;
    if (c.seat === 0) { car.n++; car.input = null; car.ai = null; car.brakes = false; }
    Object.assign(c, { car: 0, seat: 0, y: groundHeight(c.x, c.z) });
    if (c.kind === 'player') this.sendRide(c);
  },
  seatPeople(car) {
    car.seats.forEach((id, i) => {
      const c = id && this.char(id);
      if (!c) { car.seats[i] = 0; return; }
      const at = fromCar(car, SEATS[i].x, SEATS[i].z);
      c.x = at.x; c.z = at.z; c.y = car.y - SEAT_DROP;
      if (c.kind !== 'player') { c.yaw = car.yaw; c.speed = 0; }
    });
  },

  // Pressing E next to a car. You drive unless a friend already is.
  getIn(p, car) {
    if (p.car || gapTo(car, p.x, p.z) > CAR.reach + 0.5 || Math.abs(p.y - car.y) > 1.2) return;
    if (speedOf(car) > 4) return this.note(p, 'It\'s going too fast');
    if (this.anchor(p) || this.leashOf(p)) return this.note(p, 'Not while you\'re cuffed to something');
    const free = (i) => { const c = this.char(car.seats[i]); return !c || c.dead; };
    const driver = this.driverOf(car), tied = this.handsCuffed(p) === 2;
    const seat = !tied && (free(0) || driver.kind !== 'player') ? 0 : [1, 2, 3].find(free);
    if (seat === undefined) return this.note(p, 'No seats left');
    const old = this.char(car.seats[seat]);
    if (old) this.pullOut(car, old, p);
    const wasEmpty = !old && !car.by;
    this.sit(p, car, seat);
    // Borrowing a parked car is fine. Borrowing a police cruiser is not.
    if (seat === 0 && car.style === 'police' && wasEmpty) this.crime(p, 1, {});
    if (seat === 0 && car.hp <= 0) this.note(p, 'This one\'s dead. Find another car');
  },

  // Somewhere to stand next to a car, starting with your own door
  besideCar(car, seat) {
    const s = SEATS[seat].x < 0 ? -1 : 1, z = SEATS[seat].z, from = fromCar(car, 0, z);
    const spots = [[s * 1.45, z], [s * 1.45, z + 1], [s * 1.45, z - 1], [-s * 1.45, z], [0, HZ + 0.6], [0, -HZ - 0.6], [s * 2, z], [-s * 2, z]]
      .map(([x, b]) => fromCar(car, x, b)).filter((at) => this.canStand(at.x, at.z) && this.canWalk(from, at));
    return spots.find((at) => !this.carComing(at, car)) || spots[0] || null; // look before you open the door
  },
  // Is a car about to drive over this spot?
  carComing(at, not) {
    return [...this.cars.values()].some((c) => {
      const v = speedOf(c);
      if (c === not || v < 3) return false;
      const dx = at.x - c.x, dz = at.z - c.z, along = (dx * c.vx + dz * c.vz) / v;
      return along > -HZ && along < v * 1.3 + HZ && Math.abs(dx * c.vz - dz * c.vx) / v < HX + 0.5;
    });
  },
  canStand(x, z, r = 0.34) {
    if (!inTown(x, z, r)) return false;
    if (near(this.city.solids, x - r, z - r, x + r, z + r).some((s) => s.y0 < 1.7 && s.y1 > 0.5 && x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1)) return false;
    return ![...this.cars.values()].some((c) => gapTo(c, x, z) < r - 0.02);
  },
  // Nothing solid in between, bars and windows included
  canWalk(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
    return !between(this.city.solids, a.x, a.z, b.x, b.z).some((s) => s.y0 < 1.2 && s.y1 > 0.5 && rayBox(a.x, 0.8, a.z, dx / d, 0, dz / d, s) < d);
  },

  // Returns false if there's no way out.
  getOut(p, force = false) {
    const car = this.cars.get(p.car);
    if (!car) return true;
    const { vx, vz } = car, speed = speedOf(car);
    let at = this.besideCar(car, p.seat);
    if (!at && !force) { this.note(p, 'The doors are blocked'); return false; }
    at ||= this.nav.point(this.nav.nearest(car.x, car.z));
    this.teleport(p, at.x, at.z, p.yaw);
    this.tell({ t: 'door', x: round(car.x), z: round(car.z) });
    if (speed > CAR.bail) {
      this.hurt(p, (speed - CAR.bail) * 4, { id: 0, kind: 'crash', name: 'The road', x: car.x, z: car.z });
      this.fling(p, vx * 0.8, 2, vz * 0.8, 1);
    }
    return true;
  },

  // Out you go. The seat's taken.
  pullOut(car, c, by) {
    const at = this.besideCar(car, c.seat) || { x: by.x, z: by.z };
    this.unseat(c);
    Object.assign(c, { x: at.x, z: at.z, y: groundHeight(at.x, at.z), path: null, history: [] });
    if (c.dead || c.kind === 'player') return;
    c.stun = Math.max(c.stun, this.t + 1.3);
    this.say(c, this.of(CAR_LINES.stolen));
    this.crime(by, 1, c);
  },
  // A driver who has had enough gets out and walks.
  quitDriving(n, car) {
    const at = this.besideCar(car, 0);
    if (!at) return;
    this.unseat(n);
    Object.assign(n, { x: at.x, z: at.z, y: groundHeight(at.x, at.z), path: null, history: [] });
    this.say(n, this.of(CAR_LINES.quit));
  },

  // ---- What a driver's game window tells us -------------------------------------------
  drive(p, m) {
    const car = this.cars.get(p.car);
    if (!car || p.seat !== 0 || m.n !== car.n || ![m.x, m.z, m.yaw, m.vx, m.vz, m.w, m.steer].every(isNum)) return;
    const late = this.t - car.heardAt, was = { vx: car.vx, vz: car.vz };
    // Their window sends the moment they were there. Move it to our clock, so it looks smooth to everyone.
    // From far away it's always a bit old. Then we only even out what changes, or cars would jump through walls.
    const old = isNum(m.at) ? clamp(this.t - m.at, -0.06, 1) : 0;
    car.lag = old < (car.lag ?? 0) ? old : (car.lag ?? 0) + (old - (car.lag ?? 0)) * 0.02;
    const age = clamp(old - Math.max(0, car.lag - 0.06), -0.06, 0.15);
    const x = m.x + m.vx * age, z = m.z + m.vz * age, speed = Math.hypot(m.vx, m.vz);
    const close = speed < 45 && Math.abs(m.w) < 30 && Math.hypot(x - car.x, z - car.z) < 32 * Math.min(1, late) + 3;
    if (close) this.plow({ ...car, x, z, yaw: m.yaw, vx: m.vx, vz: m.vz }, Math.max(speed, car.fast));
    const legal = close && onMap(x, z) && !near(this.city.solids, m.x, m.z).some((s) => s.y0 < 1 && s.y1 > 0.5 && m.x > s.x0 && m.x < s.x1 && m.z > s.z0 && m.z < s.z1);
    if (!legal) { car.n++; this.tell({ t: 'wall', down: !!this.wallDown }); return this.sendRide(p); }
    Object.assign(car, { x, z, yaw: m.yaw + m.w * age, vx: m.vx, vz: m.vz, w: m.w, steer: clamp(m.steer, -1, 1), heardAt: this.t, brakes: !!m.b });
    if (m.h) car.horn = this.t + 0.15;
    // Nothing but a crash changes your speed this quickly.
    const jolt = Math.hypot(m.vx - was.vx, m.vz - was.vz) - 26 * Math.max(0.05, late);
    if (late < 0.3 && jolt > 1) this.crash(car, jolt);
  },

  // Their car hit another one. They work out how hard, and we pass it on.
  bump(p, m) {
    const car = this.cars.get(p.car), o = this.cars.get(m.id);
    if (!car || p.seat !== 0 || !o || o === car || ![m.vx, m.vz, m.w].every(isNum) || Math.hypot(o.x - car.x, o.z - car.z) > 7) return;
    const v = Math.hypot(m.vx, m.vz), k = Math.min(1, 18 / (v || 1)), vx = m.vx * k, vz = m.vz * k, w = clamp(m.w, -8, 8);
    const them = this.driven(o);
    if (them) return this.send(them.id, { t: 'bump', id: car.id, vx, vz, w });
    o.vx += vx; o.vz += vz; o.w += w;
    this.crash(o, v * k);
  },

  // ---- Crashing -----------------------------------------------------------------------
  // `hard` is how much speed the car lost all at once.
  crash(car, hard) {
    if (hard < 1 || this.t - car.crashAt < 0.12) return;
    car.crashAt = this.t;
    const driver = this.driven(car);
    for (const id of this.players.keys()) if (id !== driver?.id) this.send(id, { t: 'crash', id: car.id, x: round(car.x), z: round(car.z), v: round(hard) });
    if (hard > CAR.hurt) car.hp = Math.max(0, car.hp - (hard - CAR.hurt) * 3);
    if (hard > CAR.hurtPeople) {
      const by = { id: 0, kind: 'crash', name: 'Bad driving', x: car.x, z: car.z };
      for (const id of car.seats) if (id) this.hurt(this.char(id), (hard - CAR.hurtPeople) * 5, by);
    }
    if (car.ai) {
      car.ai.dazed = Math.max(car.ai.dazed, this.t + Math.min(4, 0.8 + hard * 0.25));
      this.complain(car, 'crash');
    }
  },
  complain(car, about) {
    const n = this.driverOf(car);
    if (!n || n.dead || n.kind === 'player' || this.t < car.ai.sayAt) return;
    car.ai.sayAt = this.t + 4;
    this.say(n, this.of(CAR_LINES[about]));
  },
  // Things a car can go straight through: street stuff, and the back of the jail
  smash(car, solid) {
    if (solid.prop === undefined) this.breakWall(car);
    else this.knock(solid.prop, car);
    return true;
  },
  // The same for cars we aren't moving ourselves
  plow(car, speed) {
    if (speed < CAR.knock * 0.7) return;
    for (const p of this.city.props) {
      if (this.downProps.has(p.id) || Math.abs(p.x - car.x) > 3.4 || Math.abs(p.z - car.z) > 3.4) continue;
      if (overlap(boxOf(car, 0.12), solidBox(p.solid))) this.knock(p.id, car);
    }
    if (!this.wallDown && speed > CAR.smash * 0.8 && overlap(boxOf(car, 0.25), solidBox(this.city.cellWall.solid))) this.breakWall(car);
  },
  knock(id, car) {
    this.downProps.set(id, this.t);
    setProp(this.city, id, true);
    this.tell({ t: 'knock', id, vx: round(car.vx), vz: round(car.vz) });
  },
  breakWall(car, who = null) {
    this.wallDown = this.t;
    setCellWall(this.city, true);
    this.tell({ t: 'wall', down: true, vx: round(car.vx), vz: round(car.vz) });
    const by = who || this.blame(this.cars.get(car.id) || car);
    for (const p of this.players.values()) if (p.jail) this.note(p, 'The wall is GONE. Get out of there!');
    this.scare(by, (WEAK.x0 + WEAK.x1) / 2, WEAK.z1);
    if (by.kind === 'player') this.crime(by, 1, {});
  },

  // ---- People and cars ----------------------------------------------------------------
  // A slow car nudges people aside. A fast one doesn't.
  hitPeople() {
    for (const car of this.cars.values()) {
      for (const c of [...this.players.values(), ...this.npcs.values()]) {
        const dx = c.x - car.x, dz = c.z - car.z;
        if (Math.abs(dx) > 3 || Math.abs(dz) > 3 || c.car || c.dead || c.kind === 'dale' || c.shop || c.sits || c.y > car.y + 1.2) continue;
        const p = toCar(car, c.x, c.z), side = HX + BODY - Math.abs(p.x), end = HZ + BODY - Math.abs(p.z);
        if (side <= 0 || end <= 0) continue;
        // How fast is this bit of the car coming at them?
        const vx = car.vx + car.w * dz, vz = car.vz - car.w * dx, s = Math.sin(car.yaw), k = Math.cos(car.yaw);
        const right = vx * k - vz * s, back = vx * s + vz * k;
        const into = Math.max(Math.abs(p.x) < HX && p.z * back > 0 ? Math.abs(back) : 0, p.x * right > 0 ? Math.abs(right) : 0);
        if (into >= CAR.runOver) { if (this.t - (c.carHitAt || -9) > 0.7) this.runOver(car, c, into, vx, vz); continue; }
        if (c.kind === 'player' || c.fling) continue; // players' own windows keep them out of cars
        const out = side < end ? fromCar(car, Math.sign(p.x || 1) * (HX + BODY), p.z) : fromCar(car, p.x, Math.sign(p.z || 1) * (HZ + BODY));
        if (this.nav.cost[this.nav.cell(out.x, out.z)]) { c.x = out.x; c.z = out.z; }
        if (c.path && this.t > (c.replanAt || 0)) { c.path = null; c.replanAt = this.t + 0.8; }
      }
    }
  },

  runOver(car, c, into, vx, vz) {
    c.carHitAt = this.t;
    const by = this.blame(car);
    this.tell({ t: 'thud', id: c.id, car: car.id, x: round(c.x), z: round(c.z), v: round(into) });
    this.hurt(c, (into - 1.8) * 9, by);
    this.fling(c, vx * 0.95, 1.6 + into * 0.2, vz * 0.95, c.kind === 'player' ? 1 : 2.2);
    if (car.ai) { car.ai.dazed = this.t + 1.5; this.complain(car, 'oops'); }
    if (by.kind === 'player' && c.kind !== 'player') this.crime(by, c.dead ? 2 : 1, c);
  },

  // Sends someone through the air. Players do their own flying, unless they're dead.
  fling(c, vx, vy, vz, stun) {
    if (!c.dead) { c.stun = Math.max(c.stun, this.t + stun); c.path = null; c.reloading = 0; }
    if (c.kind === 'player' && !c.dead) {
      c.flungUntil = this.t + 2;
      this.send(c.id, { t: 'fling', vx: round(vx), vy: round(vy), vz: round(vz) });
    } else c.fling = { vx, vy, vz };
  },
  stepFling(c, dt) {
    const f = c.fling, x = c.x + f.vx * dt, z = c.z + f.vz * dt;
    const hit = !inTown(x, z) ||
      near(this.city.solids, x - 0.25, z - 0.25, x + 0.25, z + 0.25).some((s) => s.y0 < c.y + 0.6 && s.y1 > c.y + 0.3 && x + 0.25 > s.x0 && x - 0.25 < s.x1 && z + 0.25 > s.z0 && z - 0.25 < s.z1);
    if (hit) { f.vx *= -0.3; f.vz *= -0.3; } else { c.x = x; c.z = z; }
    f.vy -= PLAYER.gravity * dt;
    c.y += f.vy * dt;
    const floor = groundHeight(c.x, c.z);
    if (c.y > floor) return;
    c.y = floor;
    f.vy = f.vy < -3 ? -f.vy * 0.3 : 0;
    f.vx *= Math.exp(-5 * dt); f.vz *= Math.exp(-5 * dt);
    if (!f.vy && Math.hypot(f.vx, f.vz) < 0.4) c.fling = null;
  },

  // Pedestrians who see you coming get out of the way. Usually.
  dodge(car) {
    const speed = speedOf(car), honk = car.horn > this.t;
    if (speed < 5 && !honk) return;
    for (const n of this.npcs.values()) {
      if (n.kind !== 'ped' || n.shop || n.sits || n.car || n.dead || n.dodge || n.stun > this.t || this.t < (n.dodgeAt || 0)) continue;
      const p = toCar(car, n.x, n.z), front = -p.z - HZ;
      if (front < 0 || front > Math.max(speed * 1.1, honk ? 9 : 0) || Math.abs(p.x) > 1.7) continue;
      n.dodgeAt = this.t + 3;
      if (this.rnd() > (honk ? 0.95 : 0.7)) continue;
      const side = fromCar({ ...car, x: 0, z: 0 }, p.x < 0 ? -1 : 1, 0);
      n.dodge = { x: side.x, z: side.z, until: this.t + 0.75 };
      n.path = null;
      if (this.rnd() < 0.5) this.say(n, this.of(CAR_LINES.dodge));
    }
  },

  // ---- Townsfolk behind the wheel -----------------------------------------------------
  // What's in this lane up ahead, and how far?
  ahead(car, side, far) {
    const l = LANES[car.ai.lane];
    const cars = [...this.cars.values()].filter((o) => o !== car && Math.hypot(o.x - car.x, o.z - car.z) < far + 5);
    const people = [...this.players.values(), ...this.npcs.values()].filter((c) => !c.car && !c.dead && Math.hypot(c.x - car.x, c.z - car.z) < far + 3);
    for (let k = 2; k < far; k++) {
      const p = shifted(l, car.ai.i + k, side);
      const o = cars.find((c) => gapTo(c, p.x, p.z) < 1.05);
      if (o) return { gap: k - HZ - 0.4, car: o };
      const who = people.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < 1.35);
      if (who) return { gap: k - HZ - 0.8, who };
    }
    return null;
  },

  // One car at a time across a busy corner. Returns how far away it is if we have to wait for somebody.
  giveWay(car, far) {
    const ai = car.ai, l = LANES[ai.lane];
    if (l[ai.i].corner >= 0) ai.corner = l[ai.i].corner; // already on it
    for (let k = l[ai.i].corner >= 0 ? 0 : 1; k < far + 3; k++) {
      const id = l[(ai.i + k) % l.length].corner;
      if (id < 0) continue;
      const c = CORNERS[id], had = this.taken.get(id), other = had && had.car !== car.id && this.cars.get(had.car);
      const waiting = other && other.ai && this.driverOf(other) && Math.hypot(other.x - c.x, other.z - c.z) < 20 && other.ai.corner === id && (this.t - had.at < 9 || LANES[other.ai.lane][other.ai.i].corner === id);
      if (waiting && k > 0) return k - HZ - 1.2;
      if (!waiting && had?.car !== car.id) {
        // It's ours. This is also where drivers decide where they're really going
        if (k > 1 && !ai.want && !ai.side) {
          const others = lanesAt(ai.lane, ai.i);
          if (others.length > 1) { 
            const [lane, i] = this.of(others), to = LANES[lane], off = (j) => { const p = to[(j + to.length) % to.length]; return Math.hypot(p.x - car.x, p.z - car.z); };
            ai.lane = lane;
            ai.i = ([-2, -1, 0, 1, 2].reduce((a, k) => (off(i + k) < off(a) ? i + k : a), i) + to.length) % to.length;
          }
        }
        this.taken.set(id, { car: car.id, at: this.t });
        ai.corner = id;
      }
      return Infinity;
    }
    return Infinity;
  },

  // Follow the lane, don't hit anybody, and complain about everything.
  steerTraffic(car, n, dt) {
    const ai = car.ai, u = forwardSpeed(car);
    let l = LANES[ai.lane];
    if (n.dead || n.stun > this.t) { car.input = null; return; }
    if (car.hp <= 0 || ai.tries > 4 || ai.wait > 28) { car.input = null; return this.quitDriving(n, car); }
    this.phone(n);
    if (n.state === 'flee' && this.t > n.calmAt) n.state = 'walk';
    const input = car.input = { gas: 0, steer: 0, hand: false }, scared = n.state === 'flee' || n.state === 'call';
    const hold = () => { if (u > 0.6) input.gas = -0.8; else input.hand = true; };
    if (ai.dazed > this.t) return hold();

    // Where along the lane are we?
    let best = 0, near = Infinity;
    const look = (j) => { const p = l[(j + l.length) % l.length], d = Math.hypot(p.x - car.x, p.z - car.z); if (d < near) { near = d; best = (j + l.length) % l.length; } };
    for (let k = -3; k < 12; k++) look(ai.i + k);
    if (near > 8) for (let j = 0; j < l.length; j++) look(j);
    ai.i = best;

    // Steer at a point a little way down the lane
    ai.side += clamp(ai.want - ai.side, -2.6 * dt, 2.6 * dt);
    const aim = shifted(l, best + Math.round(3.6 + Math.max(0, u) * 0.4), ai.side), q = toCar(car, aim.x, aim.z);
    const turn = Math.atan2(-q.x, -q.z), wheel = Math.atan((2 * CAR.axle * 2 * Math.sin(turn)) / Math.max(2, Math.hypot(q.x, q.z)));
    input.steer = Math.abs(turn) > 1.6 ? Math.sign(turn) : clamp(wheel / steerLimit(u), -1, 1);
    if (ai.back > this.t) { input.gas = -0.7; input.steer *= -1; return; }

    let bend = false;
    for (let k = 0; k < 4 + Math.max(0, u); k++) bend ||= l[(best + k) % l.length].bend;
    let want = CAR.cruise * CAR_STYLES[car.style].top * (scared ? 1.75 : 1) * (bend ? (scared ? 0.6 : 0.62) : 1);
    const far = 5 + (u * u) / 12 + Math.max(0, u) * 0.4, wait = this.giveWay(car, far), block = this.ahead(car, ai.side, far);
    if (wait < Infinity) want = Math.min(want, Math.sqrt(11 * Math.max(0, wait)));
    // Standing in line for a corner? Then nobody should try to get around us, or around whoever's behind us
    if (wait < 6 || this.t - (block?.car?.ai?.inLine ?? -99) < 0.3) ai.inLine = this.t;
    if (block && !(scared && block.who)) {
      // Following a moving car is fine. Just don't end up in its trunk.
      const lead = block.car ? Math.max(0, -block.car.vx * Math.sin(car.yaw) - block.car.vz * Math.cos(car.yaw)) : 0;
      want = Math.min(want, Math.sqrt(lead * lead + 11 * Math.max(0, block.gap - 1)));
    }
    if (want < 0.5 && u < 0.6) {
      ai.wait += dt;
      ai.stuck = 0;
      const rude = block?.who?.kind === 'player' || (block?.car && this.driverOf(block.car)?.kind !== 'ped');
      if (ai.wait > (rude ? 1.4 : 3) && this.t > ai.honkAt) {
        ai.honkAt = this.t + 1.8 + this.rnd() * 2.5;
        car.horn = this.t + 0.35 + this.rnd() * 0.3;
        if (rude) this.complain(car, 'honk');
      }
      // Go around a parked car, or creep up on someone who won't move
      const theirs = block?.car && this.driverOf(block.car);
      if (block?.car && this.t - (ai.inLine ?? -99) > 1 && l[(best + 14) % l.length].corner < 0 && ai.wait > (theirs && !theirs.dead ? 7 : 1.8) && !ai.want && !this.ahead(car, 2.8, 15)) { ai.want = 2.8; ai.passed = 0; }
      if (block?.who && ai.wait > 6) want = 1.2;
    } else if (u > 1.5) ai.wait = 0;
    if (ai.want) {
      ai.passed += Math.max(0, u) * dt;
      if (ai.passed > 11 && !this.ahead(car, 0, 9)) ai.want = 0;
    }

    // Wheels spinning, going nowhere? Back up and try again.
    if (want > 1.5 && Math.abs(u) < 0.35) ai.stuck += dt;
    else if (u > 2) { ai.stuck = 0; if (u > 4) ai.tries = 0; }
    if (ai.stuck > 1.2) { ai.stuck = 0; ai.tries++; ai.back = this.t + 1 + this.rnd() * 0.6; }

    if (want < 0.3) return hold();
    const more = want - u;
    input.gas = more > 0 ? Math.min(1, more * 0.7) : u > 0.6 ? Math.max(-1, more * 0.4) : 0;
  },

  // ---- One tick -----------------------------------------------------------------------
  stepCars(dt) {
    const ours = [], still = [], theirs = [];
    for (const car of this.cars.values()) {
      if (this.driven(car)) {
        // Between messages, assume they kept going.
        car.x += car.vx * dt; car.z += car.vz * dt; car.yaw += car.w * dt;
        car.fast = Math.max(speedOf(car), car.fast - 40 * dt);
        this.plow(car, car.fast);
        theirs.push(car);
        continue;
      }
      const n = this.driverOf(car);
      if (car.ai && n) this.steerTraffic(car, n, dt);
      else { car.ai = null; car.input = null; }
      car.brakes = !!car.input && (car.input.gas < 0 || car.input.hand);
      (car.input || car.vx || car.vz || car.w ? ours : still).push(car);
    }
    stepCars(ours, still, this.city.solids, dt, {
      smash: (car, solid) => this.smash(car, solid),
      wall: (car, hard) => this.crash(car, hard),
      car: (a, b, hard) => { this.crash(a, hard); this.crash(b, (hard * massOf(a)) / massOf(b)); },
    });
    // Their windows sort out crashes with us, but never let two cars end up inside each other.
    for (const a of theirs) {
      for (const b of [...ours, ...still]) {
        const o = Math.hypot(a.x - b.x, a.z - b.z) < 4.9 && overlap(boxOf(b), boxOf(a));
        if (o && o.depth > 0.25) { b.x += o.nx * o.depth * 0.25; b.z += o.nz * o.depth * 0.25; }
      }
    }
    for (const car of this.cars.values()) {
      const h = wheelHeights(car);
      car.y = (h[0] + h[1] + h[2] + h[3]) / 4;
      this.seatPeople(car);
      this.dodge(car);
      car.history.push({ t: this.t, x: car.x, y: car.y, z: car.z, yaw: car.yaw });
      if (car.history.length > 14) car.history.shift();
    }
    this.hitPeople();
    if (this.t > this.parkAt) {
      this.parkAt = this.t + 0.5;
      this.nav.park([...this.cars.values()].filter((c) => speedOf(c) < 0.4));
    }
    if (this.t > this.slowAt) { this.slowAt = this.t + 1; this.tidyUp(); }
  },

  // ---- Putting things back when nobody is looking -------------------------------------
  unseen(x, z, near = 14) {
    return ![...this.players.values()].some((p) => {
      const d = Math.hypot(p.x - x, p.z - z);
      return d < near || (d < 60 && canSee(p.x, p.y + 1.6, p.z, x, 1.2, z, this.city.solids));
    });
  },
  roomFor(x, z, yaw, car) {
    const b = { x, z, yaw, hx: HX + 0.4, hz: HZ + 0.4 };
    return ![...this.cars.values()].some((c) => c !== car && Math.hypot(c.x - x, c.z - z) < 6 && overlap(boxOf(c), b)) &&
      ![...this.players.values(), ...this.npcs.values()].some((c) => !c.car && gapTo({ x, z, yaw }, c.x, c.z) < 0.5);
  },
  tidyUp() {
    for (const [id, at] of this.downProps) {
      const p = this.city.props[id];
      if (this.t - at > 60 && this.unseen(p.x, p.z, 20)) this.standUp(id);
    }
    // What the chop shop took apart gets put back together and sold to somebody
    this.scrapped = this.scrapped.filter(({ car, at }) => {
      const h = car.home;
      if (this.t < at || !h || !this.unseen(h.x, h.z) || !this.roomFor(h.x, h.z, h.yaw, car)) return true;
      this.cars.set(car.id, car);
      this.carReset(car, h.x, h.z, h.yaw);
      return false;
    });
    let driving = 0;
    for (const car of this.cars.values()) {
      if (car.ai) { driving++; continue; }
      if (car.seats.some(Boolean)) continue;
      const h = car.home, away = h && Math.hypot(car.x - h.x, car.z - h.z) > 1.5, gone = this.t - car.leftAt;
      if (h && (away || car.hp < CAR.hp) && gone > CAR.tow && this.unseen(car.x, car.z) && this.unseen(h.x, h.z) && this.roomFor(h.x, h.z, h.yaw, car)) this.carReset(car, h.x, h.z, h.yaw);
    }
    this.moveTraffic();
    if (driving >= this.traffic) return;
    // Somebody who isn't doing much takes an abandoned car back out on the road.
    const sold = this.scrapped.find((s) => !s.car.home && this.t > s.at);
    const car = sold?.car || [...this.cars.values()].find((c) => !c.home && !c.ai && !c.seats.some(Boolean) && this.t - c.leftAt > 25 && this.unseen(c.x, c.z));
    const who = car && [...this.npcs.values()].find((n) => n.kind === 'ped' && !n.shop && !n.post && !n.car && !n.dead && n.state === 'walk' && n.stun <= this.t && !n.fling && !n.report && !this.cuffOf(n) && !n.heldBy && this.unseen(n.x, n.z));
    if (!who) return;
    const lane = Math.floor(this.rnd() * LANES.length), i = Math.floor(this.rnd() * LANES[lane].length), at = LANES[lane][i];
    if (!this.unseen(at.x, at.z, 25) || !this.roomFor(at.x, at.z, 0, car) || !this.roomFor(at.x, at.z, Math.PI / 2, car)) return;
    if (sold) { this.cars.set(car.id, car); this.scrapped.splice(this.scrapped.indexOf(sold), 1); }
    this.toLane(car, who, lane, i);
  },
  // Cars that drove out of everybody's sight come back down some other street
  moveTraffic() {
    if (!this.players.size) return;
    const [min, max, gone] = CROWD.cars;
    for (const car of this.cars.values()) {
      const n = car.ai && this.driverOf(car);
      if (!n || n.kind === 'player' || n.dead || n.report || car.seats.slice(1).some(Boolean) || this.closest(car.x, car.z) < gone || !this.hidden(car.x, car.z)) continue;
      for (let k = 0; k < 25; k++) {
        const lane = Math.floor(this.rnd() * LANES.length), i = Math.floor(this.rnd() * LANES[lane].length), at = LANES[lane][i], d = this.closest(at.x, at.z);
        if (d < min || d > max || at.corner >= 0 || at.bend || !this.hidden(at.x, at.z) || !this.roomFor(at.x, at.z, 0, car) || !this.roomFor(at.x, at.z, Math.PI / 2, car)) continue;
        this.toLane(car, n, lane, i);
        break;
      }
    }
  },
  // Puts back something a car knocked over, unless something's in the way.
  standUp(id) {
    const p = this.city.props[id];
    if (!this.canStand(p.x, p.z, 0.6)) return;
    this.downProps.delete(id);
    setProp(this.city, id, false);
    this.tell({ t: 'stand', id });
  },
  // The hole in the cell gets fixed once everyone's out of the way. `now` skips the wait.
  fixWall(now = false) {
    if (!this.wallDown || (!now && this.t - this.wallDown < JAIL.rebuild)) return;
    const near = (c, r) => c.x > WEAK.x0 - r && c.x < WEAK.x1 + r && c.z > WEAK.z0 - r && c.z < WEAK.z1 + r;
    if ([...this.players.values(), ...this.npcs.values()].some((c) => !c.car && near(c, 0.6))) return;
    for (const car of this.cars.values()) {
      if (!near(car, 3) && !inCell(car.x, car.z)) continue;
      const h = car.home;
      if (car.seats.some(Boolean) || !h || !this.roomFor(h.x, h.z, h.yaw, car) || (!now && !this.unseen(car.x, car.z))) return;
      this.carReset(car, h.x, h.z, h.yaw); // nobody in it, so it gets towed
    }
    this.wallDown = 0;
    setCellWall(this.city, false);
    this.tell({ t: 'wall', down: false });
  },

  // ---- Bullets and eyes ---------------------------------------------------------------
  // Where a car was a moment ago, for people shooting at what's on their screen
  carThen(car, when) { return speedOf(car) < 0.1 ? car : { ...car, ...this.pastPosition(car, when) }; },
  rayCars(o, d, max, skip, when = this.t) {
    let best = max, hit = null;
    for (const car of this.cars.values()) {
      if (car.id === skip) continue;
      const t = rayCar(...o, ...d, this.carThen(car, when));
      if (t < best) { best = t; hit = car; }
    }
    return { reach: best, car: hit };
  },
  // Can someone at `a` see `b`? You can crouch behind a car, but you can't hide by sitting in one.
  sees(a, ha, b, hb) {
    if (!canSee(a.x, a.y + ha, a.z, b.x, b.y + hb, b.z, this.city.solids)) return false;
    const dx = b.x - a.x, dy = b.y + hb - a.y - ha, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1;
    for (const car of this.cars.values()) {
      if (car.id === a.car || car.id === b.car) continue;
      if (rayCar(a.x, a.y + ha, a.z, dx / d, dy / d, dz / d, car, true) < d) return false;
    }
    return true;
  },
  shootCar(car, by) {
    car.hp = Math.max(0, car.hp - 2);
    const n = this.driverOf(car);
    if (n && n.kind === 'ped' && !n.dead) this.flee(n, by);
  },

  carSnapshot() {
    return [...this.cars.values()].map((c) => {
      const d = this.driverOf(c), on = d && !d.dead && c.hp > 0;
      return [c.id, round(c.x), round(c.z), round(c.yaw, 1000), round(c.vx), round(c.vz), round(c.w), round(c.steer), Math.ceil(c.hp),
        (on ? 1 : 0) | (c.brakes ? 2 : 0) | (c.horn > this.t ? 4 : 0) | (c.burnt ? 8 : 0) | (c.boomAt ? 16 : 0)];
    });
  },
};

// A point on the lane, moved over to the left by `side`
function shifted(lane, i, side) {
  const p = lane[(i + lane.length) % lane.length];
  if (!side) return p;
  const a = lane[(i - 1 + lane.length) % lane.length], b = lane[(i + 1) % lane.length], d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: p.x + ((b.z - a.z) / d) * side, z: p.z - ((b.x - a.x) / d) * side };
}
