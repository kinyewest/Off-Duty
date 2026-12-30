// The cars in your window: driving one, watching the rest, and the mess they leave behind.
//
// Your own car is moved right here, so steering feels instant, and the host hears about it 30 times
// a second. Every other car follows what the host says, just like people do.
import { CAR, PLAYER } from '../shared/config.js';
import { PARKED, WEAK, groundHeight, seededRandom, setCellWall, setProp } from '../shared/city.js';
import { SEATS, TANK, SEAT_EYE, SEAT_DROP, fromCar, toCar, speedOf, forwardSpeed, gapTo, wheelHeights, stepCars, rayCar } from '../shared/car.js';
import { moveActor } from '../shared/physics.js';
import { near } from '../shared/near.js';
import { drawCar } from './carmodel.js';
import { mat, copy, mul, move, rotX, rotY, rotZ, scale, apply, lerp, clamp } from './math.js';
import { play, engines } from './sound.js';

const HX = CAR.wide / 2, HZ = CAR.long / 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const round = (n) => Math.round(n * 1000) / 1000;
const jitter = (n) => (Math.random() - 0.5) * 2 * n;

let world; // things we borrow from the game window: { city, send, burst, hear, jolt }
let cars = new Map(), ride = null, props = [], wall = [], rubble = [], wallAt = 0;
let marks = [], puffs = [];
let sentAt = 0, droveAt = -9, hurry = false, thump = null, thumpAt = -9;
const bumps = new Map();

export function setupCars(borrowed) {
  world = borrowed;
  const cook = (parts) => parts.map((v) => {
    const m = move(mat(), v.x, v.y, v.z);
    if (v.rot) { rotX(m, v.rot[0]); rotY(m, v.rot[1]); rotZ(m, v.rot[2]); }
    return { shape: v.shape, m: scale(m, v.sx, v.sy, v.sz), color: v.color, glow: v.glow, mat: v.mat };
  });
  props = world.city.props.map((p) => ({ ...p, look: cook(p.parts), fly: null }));
  wall = cook(world.city.cellWall.parts);
  const rnd = seededRandom(7);
  for (let i = 0; i < 48; i++) {
    const s = 0.1 + rnd() * 0.24, x = WEAK.x0 + 0.1 + rnd() * (WEAK.x1 - WEAK.x0 - 0.2), z = WEAK.z0 + (rnd() - 0.6) * 4.4;
    const m = rotY(move(mat(), x, groundHeight(x, z) + s * 0.3, z), rnd() * 6);
    rubble.push({ m: scale(rotX(m, (rnd() - 0.5) * 0.7), s * 1.5, s * 0.8, s), color: rnd() < 0.6 ? '#90887c' : '#6f6a63' });
  }
  showroom();
}

const newCar = (card) => ({
  ...card, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0, steer: 0, hp: CAR.hp, on: false, brakes: false, horn: false,
  shown: false, wheels: mat(), body: mat(), high: null, was: [0, 0], lean: [0, 0], leaning: [0, 0], sway: [0, 0], swaying: [0, 0], spin: 0, slip: 0,
  hitUntil: -9, touchedAt: -9, loose: false, off: null, tracks: null, puffAt: 0,
});

// Behind the menu there's no game going on, so just show some parked cars.
export function showroom() {
  cars = new Map(PARKED.map((p, i) => [-1 - i, { ...newCar({ id: -1 - i, style: p.style, color: p.color, name: p.name }), x: p.x, z: p.z, yaw: p.yaw, shown: true }]));
  tidy(false, []);
}
export function startCars(m) {
  cars = new Map(m.cars.map((c) => [c.id, newCar(c)]));
  tidy(m.wall, m.props);
}
function tidy(wallDown, down) {
  ride = null; marks = []; puffs = []; thump = null;
  bumps.clear();
  setCellWall(world.city, wallDown);
  wallAt = wallDown ? -9 : 0;
  for (const p of props) {
    const gone = down.includes(p.id);
    setProp(world.city, p.id, gone);
    p.fly = gone ? { x: p.x + 1.1, z: p.z + 0.7, y: 0, vx: 0, vy: 0, vz: 0, turn: p.id, tip: Math.PI / 2, still: true } : null;
  }
}

// ---- Your seat --------------------------------------------------------------------------
export const riding = () => (ride && cars.get(ride.car)?.shown ? ride : null);
export const driving = () => !!riding() && ride.seat === 0;
export const carOf = (id) => cars.get(id);
export const ownedCars = () => [...cars.values()].filter((c) => c.own && c.shown);
export const stopDriving = () => { if (ride) ride.mine = false; };

export function setRide(m, me) {
  const c = cars.get(m.car), before = ride?.car === m.car ? ride : null;
  if (!c) { ride = null; return; }
  ride = { car: m.car, seat: m.seat, n: m.n, mine: m.seat === 0, yaw: before ? before.yaw : m.at[2] };
  c.shown = true;
  if (ride.mine) {
    [c.x, c.z, c.yaw, c.vx, c.vz, c.w, c.steer] = m.at;
    c.loose = false; c.off = null; c.hitUntil = droveAt = -9;
    bumps.clear();
  }
  if (!before) { me.yaw = m.at[2]; me.pitch = -0.04; }
}

// Puts you in your seat and turns your head along with the car.
export function sitDown(me) {
  const c = cars.get(ride.car), s = SEATS[ride.seat], eye = apply(c.body, s.x, SEAT_EYE, s.z - 0.1);
  Object.assign(me, { x: eye[0], y: eye[1] - PLAYER.eye, z: eye[2], vx: c.vx * 0.25, vy: 0, vz: c.vz * 0.25, grounded: true, crouch: 0 });
  me.yaw += wrap(c.yaw - ride.yaw);
  ride.yaw = c.yaw;
}
// How much the car is tipping, as seen by someone looking `yaw`
export function tilt(yaw) {
  const c = cars.get(ride.car), a = wrap(yaw - c.yaw), s = Math.sin(a), k = Math.cos(a);
  const nose = c.nose + c.lean[0], side = c.side + c.lean[1];
  return { pitch: (nose * k + side * s) * 0.7, roll: (side * k - nose * s) * 0.7 };
}
// Where somebody in a car is
export function seated(p) {
  const c = cars.get(p.car), s = SEATS[p.seat];
  if (!c?.shown) return null;
  const at = apply(c.body, s.x, 0, s.z);
  return { x: at[0], y: at[1] - SEAT_DROP, z: at[2], car: c, base: move(copy(c.body), s.x, -0.44, s.z) };
}

// ---- Other cars -------------------------------------------------------------------------
// A smooth curve through two spots, going the right speed at each end
const curve = (a, va, b, vb, k, h) => {
  const q = k * k, c = q * k;
  return (2 * c - 3 * q + 1) * a + (c - 2 * q + k) * h * va + (3 * q - 2 * c) * b + (c - q) * h * vb;
};
// Everything we aren't driving goes where the host says. `a` and `b` are the messages on either side of now.
export function placeCars(a, b, k, dt, t) {
  for (const c of cars.values()) {
    const A = a.cars.get(c.id), B = b.cars.get(c.id);
    c.shown = !!(A && B);
    if (!c.shown) continue;
    c.hp = B[8];
    c.on = !!(B[9] & 1);
    c.burnt = !!(B[9] & 8);
    c.doomed = !!(B[9] & 16);
    const mine = ride?.mine && ride.car === c.id;
    if (mine && t - droveAt < 0.4) continue;
    c.brakes = !!(B[9] & 2);
    c.horn = !!(B[9] & 4);
    if (t < c.hitUntil) continue; // we just hit it, so it's sliding on its own for a moment
    const towed = Math.hypot(B[1] - A[1], B[2] - A[2]) > 5, u = towed ? 1 : k, h = b.at - a.at;
    const x = curve(A[1], A[4], B[1], B[4], u, h), z = curve(A[2], A[5], B[2], B[5], u, h);
    const yaw = A[3] + curve(0, A[6], wrap(B[3] - A[3]), B[6], u, h);
    if (c.loose) { c.loose = false; c.off = [c.x - x, c.z - z, wrap(c.yaw - yaw)]; }
    if (c.off) {
      if (towed || Math.hypot(c.off[0], c.off[1]) > 4) c.off = null;
      else for (let i = 0; i < 3; i++) c.off[i] *= Math.exp(-7 * dt);
    }
    c.x = x + (c.off?.[0] || 0); c.z = z + (c.off?.[1] || 0); c.yaw = yaw + (c.off?.[2] || 0);
    c.vx = lerp(A[4], B[4], u); c.vz = lerp(A[5], B[5], u); c.w = lerp(A[6], B[6], u); c.steer = lerp(A[7], B[7], u);
    if (towed) c.tracks = null;
  }
}

// ---- Driving ----------------------------------------------------------------------------
// input: { gas, steer, hand } or null if you can't reach the wheel. `clock` is what time the host thinks it is.
export function driveCar(input, horn, dt, t, clock) {
  const c = cars.get(ride?.car);
  if (!c || !ride.mine) return;
  droveAt = t;
  const u = forwardSpeed(c);
  if (input && c.hp <= 0 && !(Math.abs(u) > 0.5 && input.gas * u < 0)) input.gas = 0; // brakes still work on a dead car
  c.input = input;
  c.horn = horn;
  c.brakes = !!input && (input.hand || (input.gas < 0 && u > 0.5) || (input.gas > 0 && u < -0.5));
  const near = [...cars.values()].filter((o) => o !== c && o.shown && Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14);
  const sliding = near.filter((o) => t < o.hitUntil), rest = near.filter((o) => t >= o.hitUntil);
  for (const o of sliding) o.input = null;
  thump = null;
  stepCars([c, ...sliding], rest, world.city.solids, dt, {
    smash(car, solid) {
      if (solid.prop === undefined) breakWall(car.vx, car.vz); else knock(solid.prop, car.vx, car.vz);
      if (car === c) { world.jolt(solid.prop === undefined ? 14 : 2.5); hurry = true; }
      return true;
    },
    wall(car, hard, spot) { if (car === c) feel(hard, spot, c); },
    car(a, b, hard, spot, gave) {
      b.hitUntil = t + 0.45;
      b.loose = true;
      if (a !== c) return;
      const g = bumps.get(b.id) || { vx: 0, vz: 0, w: 0 };
      bumps.set(b.id, { vx: g.vx + gave.vx, vz: g.vz + gave.vz, w: g.w + gave.w });
      b.touchedAt = t;
      feel(hard, spot, b);
    },
  });
  if (thump && thump.hard > 1 && t - thumpAt > 0.12) {
    thumpAt = t;
    hurry = true;
    world.jolt(thump.hard);
    crunch(thump.hard, thump.x, thump.z, thump.color, null);
  }
  if (!hurry && t - sentAt < 0.028) return;
  sentAt = t;
  hurry = false;
  for (const [id, g] of bumps) if (Math.hypot(g.vx, g.vz) + Math.abs(g.w) > 0.03) world.send({ t: 'bump', id, vx: round(g.vx), vz: round(g.vz), w: round(g.w) });
  bumps.clear();
  world.send({
    t: 'drive', n: ride.n, at: round(clock), x: round(c.x), z: round(c.z), yaw: round(c.yaw), vx: round(c.vx), vz: round(c.vz),
    w: round(c.w), steer: round(c.steer), b: c.brakes ? 1 : 0, h: horn ? 1 : 0,
  });
}
function feel(hard, spot, o) { if (!thump || hard > thump.hard) thump = { hard, x: spot.x, z: spot.z, color: o.color }; }

// Somebody else drove into you. If you already felt it in your own window, that's enough.
export function bumped(m, t) {
  const c = cars.get(ride?.car), o = cars.get(m.id);
  if (!c || !ride.mine || (o && t - o.touchedAt < 0.35)) return;
  c.vx += m.vx; c.vz += m.vz; c.w += m.w;
  const v = Math.hypot(m.vx, m.vz);
  hurry = true;
  if (v < 0.7 || t - thumpAt < 0.12) return;
  thumpAt = t;
  world.jolt(v);
  crunch(v, (c.x + (o?.x ?? c.x)) / 2, (c.z + (o?.z ?? c.z)) / 2, c.color, null);
}

// ---- Walking around cars ----------------------------------------------------------------
export function pushOut(me, dt) {
  const r = 0.3;
  for (const c of cars.values()) {
    if (!c.shown || Math.abs(c.x - me.x) > 3 || Math.abs(c.z - me.z) > 3 || me.y > c.y + 1.2) continue;
    const p = toCar(c, me.x, me.z), side = HX + r - Math.abs(p.x), end = HZ + r - Math.abs(p.z);
    if (side <= 0 || end <= 0) continue;
    const to = side < end ? fromCar(c, Math.sign(p.x || 1) * (HX + r), p.z) : fromCar(c, p.x, Math.sign(p.z || 1) * (HZ + r));
    const next = { ...me, vx: (to.x - me.x) / dt, vz: (to.z - me.z) / dt, vy: 0 };
    moveActor(next, dt, world.city.solids);
    me.x = next.x; me.z = next.z;
  }
}
// The car you're looking at, if you could get in it from here
export function aimAtCar(o, d, me, limit) {
  let best = null, near = limit;
  for (const c of cars.values()) {
    if (!c.shown || Math.abs(c.x - me.x) > 6 || Math.abs(c.z - me.z) > 6 || speedOf(c) > 4 || gapTo(c, me.x, me.z) > CAR.reach) continue;
    const t = Math.min(rayCar(...o, ...d, c), rayCar(...o, ...d, c, true));
    if (t < near) { near = t; best = c; }
  }
  return best;
}

// ---- Things the host tells us about -----------------------------------------------------
// Are you looking at the little door you put gas in?
export function aimAtTank(o, d, limit) {
  for (const c of cars.values()) {
    if (!c.shown || Math.abs(c.x - o[0]) > 5 || Math.abs(c.z - o[2]) > 5 || speedOf(c) > 1.5) continue;
    const at = fromCar(c, TANK.x, TANK.z), v = [at.x - o[0], c.y + TANK.y - o[1], at.z - o[2]], l = Math.hypot(...v), side = fromCar({ ...c, x: 0, z: 0 }, -1, 0);
    if (l < limit && v[0] * side.x + v[2] * side.z < 0.1 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l > 0.9) return c;
  }
  return null;
}

export const carMessages = {
  // One went up. It hops, and everything it had on it comes off
  carBoom(m, t) {
    const c = cars.get(m.id);
    if (!c) return;
    c.boomedAt = t;
    for (const [color, n] of [[c.color, 22], ['#24212b', 18], ['#dfe9f5', 8]]) world.burst([c.x, c.y + 0.9, c.z], color, n, [0, 5, 0], 0.16);
    if (ride?.car === m.id) world.jolt(14);
  },
  tank(m) { const c = cars.get(m.id); if (c) play(m.what === 'match' ? 'ignite' : 'stuff', world.hear(c.x, c.z), 0.6, 20); },
  splutter(m) { const c = cars.get(m.id); if (c) play('splutter', ride?.car === m.id ? null : world.hear(c.x, c.z), 1, 40); },
  crash(m, t) { if (t - (cars.get(m.id)?.touchedAt ?? -9) > 0.5) crunch(m.v, m.x, m.z, cars.get(m.id)?.color, world.hear(m.x, m.z)); },
  thud(m) {
    play('thud', world.hear(m.x, m.z), clamp(m.v / 8, 0.3, 1), 50);
    if (ride?.car === m.car) world.jolt(3);
  },
  door(m) { play('door', world.hear(m.x, m.z), 0.6, 20); },
  // Somebody bought one
  car(m) { if (!cars.has(m.card.id)) cars.set(m.card.id, newCar(m.card)); },
  // ...and somebody sold one, in pieces
  chop(m) {
    const color = cars.get(m.id)?.color || '#9a9aa4', y = groundHeight(m.x, m.z) + 0.6;
    play('chop', world.hear(m.x, m.z), 0.9, 60);
    for (const [c, n] of [[color, 26], ['#dfe9f5', 10], ['#24212b', 14]]) world.burst([m.x, y, m.z], c, n, [0, 2.5, 0], 0.14);
  },
  knock(m) { knock(m.id, m.vx, m.vz); },
  stand(m) { setProp(world.city, m.id, false); props[m.id].fly = null; },
  wall(m) {
    if (m.down) breakWall(m.vx || 0, m.vz || 0);
    else { setCellWall(world.city, false); wallAt = 0; }
  },
};

function crunch(hard, x, z, color, where) {
  play('crash', where, clamp(hard / 11, 0.12, 1), 70);
  if (hard < 2.5) return;
  const n = Math.min(14, Math.round(hard * 1.2)), y = groundHeight(x, z) + 0.6;
  world.burst([x, y, z], color || '#9a9aa4', n);
  world.burst([x, y, z], '#dfe9f5', n);
}

// Street stuff goes flying in whatever direction the car was headed.
function knock(id, vx, vz) {
  const p = props[id], v = Math.hypot(vx, vz);
  if (!p || p.fly) return;
  setProp(world.city, id, true);
  const heavy = p.kind === 'bench' || p.kind === 'mailbox' ? 0.7 : p.kind === 'hydrant' ? 0.5 : 1.05;
  p.fly = { x: p.x, z: p.z, y: 0, vx: vx * heavy + jitter(0.6), vz: vz * heavy + jitter(0.6), vy: (1.6 + v * 0.22) * heavy, turn: 0, spin: jitter(4), tip: 0, dir: Math.atan2(-vx, -vz), still: false };
  play('clank', world.hear(p.x, p.z), clamp(v / 12, 0.35, 1), 45);
  if (p.kind === 'carton' || p.kind === 'trash' || p.kind === 'news') {
    world.burst([p.x, 0.7, p.z], p.kind === 'carton' ? '#b98a56' : '#e9e4d6', 8);
  }
}
function breakWall(vx, vz) {
  if (wallAt) return;
  wallAt = performance.now() / 1000;
  setCellWall(world.city, true);
  const x = (WEAK.x0 + WEAK.x1) / 2, push = [vx * 0.6, 2, vz * 0.6];
  play('smash', world.hear(x, WEAK.z1), 1, 90);
  const along = () => WEAK.x0 + Math.random() * (WEAK.x1 - WEAK.x0);
  for (const color of ['#90887c', '#6f6a63', '#a39a8c']) for (let i = 0; i < 8; i++) world.burst([along(), 0.5 + Math.random() * 1.8, WEAK.z0], color, 5, push, 0.13);
  for (let i = 0; i < 22; i++) puff(along(), 0.3 + Math.random() * 1.6, WEAK.z0, '#b5ada1', 0.7 + Math.random() * 0.8, 1.6, vx * 0.12, vz * 0.12);
  const d = ride ? 0 : world.hear(x, WEAK.z1).d;
  world.jolt(Math.max(0, 12 - d * 0.5));
}

function puff(x, y, z, color, size, life, vx = 0, vz = 0) {
  if (puffs.length > 160) puffs.shift();
  puffs.push({ x, y, z, vx: vx + jitter(0.4), vy: 0.5 + Math.random() * 0.6, vz: vz + jitter(0.4), color, size, life, t: 0 });
}

// ---- Every frame ------------------------------------------------------------------------
// Works out how each car sits on the road and how much it leans.
export function poseCars(dt, t) {
  const h = Math.min(dt, 0.033);
  const spring = (at, speed, i, goal, pull, drag) => { speed[i] += ((goal - at[i]) * pull - speed[i] * drag) * h; at[i] += speed[i] * h; };
  for (const c of cars.values()) {
    if (!c.shown) continue;
    const ground = wheelHeights(c), s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    c.high = (c.high || ground).map((v, i) => lerp(v, ground[i], 1 - Math.exp(-22 * dt)));
    const [fl, fr, bl, br] = c.high;
    c.y = (fl + fr + bl + br) / 4;
    c.nose = Math.atan((fl + fr - bl - br) / 2 / (CAR.axle * 2));
    c.side = Math.atan((fr + br - fl - bl) / 2 / 1.6);
    // Bodies lean out of a turn, dip when braking, and jerk when they hit something.
    const ax = clamp((c.vx - c.was[0]) / dt, -90, 90), az = clamp((c.vz - c.was[1]) / dt, -90, 90);
    const forward = -ax * s - az * k, right = ax * k - az * s;
    c.was = [c.vx, c.vz];
    spring(c.lean, c.leaning, 0, forward * 0.0042, 90, 11);
    spring(c.lean, c.leaning, 1, right * 0.0062, 90, 11);
    spring(c.sway, c.swaying, 0, right * 0.05, 60, 3);
    spring(c.sway, c.swaying, 1, forward * 0.05, 60, 3);
    c.wheels = rotZ(rotX(rotY(move(mat(), c.x, c.y, c.z), c.yaw), c.nose), c.side);
    const rumble = c.on ? Math.sin(t * 61 + c.id) * 0.0012 : 0;
    const up = t - (c.boomedAt ?? -9); // hop!
    if (up < 0.9) { move(c.wheels, 0, Math.sin((up / 0.9) * Math.PI) * 1.5, 0); rotX(c.wheels, Math.sin((up / 0.9) * Math.PI) * -0.4); }
    c.body = move(rotZ(rotX(move(copy(c.wheels), 0, 0.3 + rumble, 0), c.lean[0]), c.lean[1]), 0, -0.3, 0);
    c.speed = forwardSpeed(c);
    c.spin = (c.spin + (c.speed / 0.34) * dt) % (Math.PI * 200);
    const back = Math.abs(c.vx * k - c.vz * s + CAR.axle * c.w), v = speedOf(c);
    c.slip = v < 2.5 ? 0 : back > 1.8 ? back : c.input?.hand && c === cars.get(ride?.car) && v > 4 ? v * 0.35 : 0;
    leaveMess(c, t);
  }
}

function leaveMess(c, t) {
  const back = [-0.85, 0.85].map((x) => fromCar(c, x, CAR.axle));
  if (c.slip > 0) {
    if (c.tracks) {
      const far = Math.hypot(back[0].x - c.tracks[0].x, back[0].z - c.tracks[0].z);
      if (far > 0.3) {
        if (far < 3) back.forEach((b, i) => marks.push({ a: c.tracks[i], b, t }));
        c.tracks = back;
        if (marks.length > 320) marks.splice(0, marks.length - 320);
      }
    } else c.tracks = back;
    if (t > c.puffAt && c.slip > 2.4) {
      c.puffAt = t + 0.045;
      const b = back[Math.random() < 0.5 ? 0 : 1];
      puff(b.x, c.y + 0.15, b.z, '#cfcdd6', 0.4 + Math.min(0.5, c.slip * 0.05), 0.75, c.vx * 0.15, c.vz * 0.15);
    }
  } else c.tracks = null;
  if (c.hp < 36 && t > c.puffAt) {
    const dead = c.hp <= 0, hood = fromCar(c, jitter(0.4), -1.5);
    c.puffAt = t + (dead ? 0.09 : 0.2);
    puff(hood.x, c.y + 1, hood.z, dead ? '#2b2930' : '#8d8a92', dead ? 0.6 : 0.4, 1.3, c.vx * 0.4, c.vz * 0.4);
  }
}

// Draws every car, plus the street stuff, the back of the jail, skid marks and smoke.
export function drawCars(gfx, t, dt, eye) {
  const near = [...cars.values()].filter((c) => c.shown).map((c) => [Math.hypot(c.x - eye[0], c.z - eye[2]), c]).sort((a, b) => a[0] - b[0]);
  let lamps = 0;
  for (const [d, c] of near) {
    if (gfx.sees(c.x, c.y + 0.8, c.z, 3, 2)) drawCar(gfx, { ...c, back: c.speed < -0.3 || (c.input?.gas < 0 && c.speed < 0.5), siren: c.style === 'police' && c.on }, c.wheels, c.body, t, d < 22);
    if (!c.on || lamps > 3 || d > 45) continue;
    lamps++;
    // Headlights only show up once it gets dark
    const dark = gfx.sky.lamps;
    for (const [far, bright, size] of dark > 0.05 ? [[3.4, 0.95, 7.5], [8.5, 0.7, 9]] : []) {
      const beam = fromCar(c, 0, -HZ - far), k = bright * dark;
      gfx.flash(beam.x, c.y + 1, beam.z, [k, k * 0.88, k * 0.6], size);
    }
    if (c.style === 'police' && d < 30) {
      const on = Math.floor(t * 5) % 2, bar = fromCar(c, on ? -0.5 : 0.5, 0.2);
      gfx.flash(bar.x, c.y + 2, bar.z, on ? [1.5, 0.15, 0.2] : [0.15, 0.3, 1.7], 9);
    }
  }

  const put = (list, base) => { for (const v of list) gfx.add(v.shape, mul(base, v.m), v.color, v.glow, v.mat); };
  for (const p of props) {
    if (!p.fly) { if (gfx.sees(p.x, 0.6, p.z, 1.3, 1.3)) put(p.look, move(mat(), p.x, 0, p.z)); continue; }
    const f = p.fly;
    if (!f.still) tumble(p, f, dt);
    const m = rotY(rotX(rotY(move(mat(), f.x, groundHeight(f.x, f.z) + f.y + lerp(p.top / 2, 0.24, Math.abs(Math.sin(f.tip))), f.z), f.dir || 0), -f.tip), f.turn);
    put(p.look, move(m, 0, -p.top / 2, 0));
    if (p.kind === 'hydrant') spray(gfx, p, t, eye);
  }
  if (!wallAt) put(wall, mat());
  else for (const b of rubble) gfx.add('box', b.m, b.color, 0, 2);

  marks = marks.filter((m) => t - m.t < 24);
  for (const m of marks) {
    const dx = m.b.x - m.a.x, dz = m.b.z - m.a.z, x = (m.a.x + m.b.x) / 2, z = (m.a.z + m.b.z) / 2, old = clamp((24 - t + m.t) / 5, 0, 1);
    gfx.add('box', scale(rotY(move(mat(), x, groundHeight(x, z) + 0.012, z), Math.atan2(-dx, -dz)), 0.19 * old, 0.008, Math.hypot(dx, dz) + 0.05), '#24252c');
  }
  puffs = puffs.filter((p) => (p.t += dt) < p.life);
  for (const p of puffs) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const near = clamp((Math.hypot(p.x - eye[0], p.y - eye[1], p.z - eye[2]) - 0.4) / 3.6, 0, 1); // don't fill your whole view
    const s = p.size * near * Math.sin(Math.PI * Math.min(1, 0.12 + (p.t / p.life) * 0.88)) ** 0.7;
    gfx.add('puff', scale(move(mat(), p.x, p.y, p.z), s, s * 0.85, s), p.color, 0.04);
  }
}

function tumble(p, f, dt) {
  f.vy -= PLAYER.gravity * dt;
  f.y += f.vy * dt;
  const x = f.x + f.vx * dt, z = f.z + f.vz * dt;
  const hit = near(world.city.solids, x - 0.2, z - 0.2, x + 0.2, z + 0.2).some((s) => s.y0 < 0.6 && s.y1 > 0.4 && x + 0.2 > s.x0 && x - 0.2 < s.x1 && z + 0.2 > s.z0 && z - 0.2 < s.z1);
  if (hit) { f.vx *= -0.35; f.vz *= -0.35; } else { f.x = x; f.z = z; }
  const v = Math.hypot(f.vx, f.vz);
  f.tip += Math.min(9, 1.5 + v) * dt * (f.y > 0.02 ? 1 : 0.6);
  f.turn += f.spin * dt;
  if (f.y > 0) return;
  f.y = 0;
  if (f.vy < -2.5) { f.vy *= -0.32; play('clank', world.hear(f.x, f.z), 0.25, 30); } else f.vy = 0;
  const slow = Math.exp(-3.2 * dt);
  f.vx *= slow; f.vz *= slow; f.spin *= slow;
  if (f.vy || v > 0.5) return;
  // Settle down lying on its side
  const flat = Math.PI * (Math.floor(f.tip / Math.PI) + 0.5);
  f.tip = lerp(f.tip, flat, 1 - Math.exp(-9 * dt));
  if (Math.abs(f.tip - flat) < 0.02 && v < 0.05) f.still = true;
}

// Knock over a hydrant and this is what you get.
function spray(gfx, p, t, eye) {
  if (Math.hypot(p.x - eye[0], p.z - eye[2]) > 50) return;
  const y = groundHeight(p.x, p.z), put = (shape, x, up, z, sx, sy, sz, color, glow) => gfx.add(shape, scale(move(mat(), p.x + x, y + up, p.z + z), sx, sy, sz), color, glow);
  put('cyl', 0, 0.02, 0, 3.4, 0.012, 3, '#56758f', 0.05);
  const h = 2.5 + Math.sin(t * 9) * 0.12;
  put('soft', 0, h / 2, 0, 0.24, h, 0.24, '#cfe6f5', 0.18);
  for (let i = 0; i < 14; i++) {
    const k = (t * 1.15 + i * 0.618) % 1, a = i * 2.4, out = k * 1.5, s = 0.3 * (1 - k * 0.55);
    put('puff', Math.cos(a) * out, h + k * 1.3 - k * k * (h + 1.3), Math.sin(a) * out, s, s, s, i % 3 ? '#cfe6f5' : '#eaf6ff', 0.2);
  }
}

// ---- Sound ------------------------------------------------------------------------------
const GEARS = [0, 6.5, 12, 17.5, 23, 31];
export function hearCars(t) {
  const list = [];
  for (const c of cars.values()) {
    if (!c.shown || !(c.on || c.horn || c.slip)) continue;
    const mine = ride?.car === c.id, where = mine ? { d: 0, pan: 0 } : world.hear(c.x, c.z);
    if (where.d > 60) continue;
    const u = Math.abs(c.speed), g = Math.max(1, GEARS.findIndex((v) => v > u)), rpm = 0.28 + 0.72 * clamp((u - GEARS[g - 1]) / (GEARS[g] - GEARS[g - 1]), 0, 1) * (0.7 + 0.3 * Math.min(1, g / 3));
    const push = mine && ride.mine ? Math.abs(c.input?.gas || 0) : 0.4;
    list.push({
      id: c.id, d: where.d, pan: where.pan * Math.min(1, where.d / 4), mine, style: c.style, on: c.on, rpm: Math.max(rpm, 0.28 + push * 0.22), push,
      skid: clamp(c.slip / 7, 0, 1), horn: c.horn, near: Math.max(0, 1 - where.d / 60) ** 1.8,
    });
  }
  engines(list.sort((a, b) => a.d - b.d).slice(0, 4), t);
  for (const p of props) if (p.kind === 'hydrant' && p.fly && Math.random() < 0.12) play('splash', world.hear(p.x, p.z), 0.35, 22);
}

export function carHud() {
  const c = riding() && cars.get(ride.car);
  return c ? { mph: Math.round(speedOf(c) * 2.237), hp: c.hp, driving: ride.seat === 0 } : null;
}
export const peekCars = () => ({ cars, ride, props, marks, puffs, wallDown: !!wallAt });
