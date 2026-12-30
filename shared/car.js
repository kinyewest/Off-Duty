// How cars move and crash. Your game window runs this for the car you're driving and the host runs
// it for all the others, so every car behaves the same.
//
// A car is { x, z, yaw, vx, vz, w, steer, style }. yaw 0 faces north (-z) like everybody else,
// w is how fast it's spinning, and steer is the angle of the front wheels. Left is positive.
import { CAR, CAR_STYLES } from './config.js';
import { rayBox } from './physics.js';
import { groundHeight } from './city.js';
import { near } from './near.js';

const HX = CAR.wide / 2, HZ = CAR.long / 2, A = CAR.axle;
const SPIN = (CAR.long ** 2 + CAR.wide ** 2) / 12; // how hard a car is to spin, for its weight
const STEP = 1 / 120;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Seats, looking down on the car: x is to the right, z is toward the back. The driver is first.
export const SEATS = [{ x: -0.38, z: 0.05 }, { x: 0.38, z: 0.05 }, { x: -0.5, z: 0.92 }, { x: 0.5, z: 0.92 }];
export const TANK = { x: -0.98, y: 0.86, z: 1.5 }; // the little door you put gas in
export const SEAT_EYE = 1.2; // how high your eyes are, sitting in a car
export const SEAT_DROP = 0.42; // how much lower that is than standing up

// A spot on the car to a spot in the city, and back.
export const fromCar = (c, x, z) => {
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
  return { x: c.x + x * k + z * s, z: c.z - x * s + z * k };
};
export const toCar = (c, x, z) => {
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z;
  return { x: dx * k - dz * s, z: dx * s + dz * k };
};
export const speedOf = (c) => Math.hypot(c.vx, c.vz);
export const forwardSpeed = (c) => -c.vx * Math.sin(c.yaw) - c.vz * Math.cos(c.yaw);
export const massOf = (c) => CAR_STYLES[c.style].mass;

// How far this spot is from the car's body. 0 means it's inside.
export function gapTo(c, x, z) {
  const p = toCar(c, x, z);
  return Math.hypot(Math.max(0, Math.abs(p.x) - HX), Math.max(0, Math.abs(p.z) - HZ));
}

// How high each corner of the car is, for driving up and down curbs.
export function wheelHeights(c) {
  return [[-0.8, -A], [0.8, -A], [-0.8, A], [0.8, A]].map(([x, z]) => {
    const p = fromCar(c, x, z);
    return groundHeight(p.x, p.z);
  });
}

// ---- Driving ------------------------------------------------------------------------------
// The most the front wheels turn at this speed. Any more and they'd only skid.
export const steerLimit = (u) => Math.min(CAR.steer, (CAR.grip * A * 2 * 1.5) / Math.max(1, u * u));

// A tire holds on until you ask too much of it, and then it slides.
const tire = (need, most) => {
  const n = Math.abs(need);
  return n <= most ? need : Math.sign(need) * most * (CAR.slide + (1 - CAR.slide) * (most / n));
};

// input: { gas, steer, hand }, both from -1 to 1. No input means nobody is driving.
function roll(c, input, dt) {
  const style = CAR_STYLES[c.style], sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
  let u = -c.vx * sin - c.vz * cos; // forward
  let v = c.vx * cos - c.vz * sin; // to the right
  const gas = input ? input.gas : 0, hand = !!input?.hand;

  if (gas > 0) u += (u < -0.5 ? CAR.brake : CAR.accel * style.accel * Math.max(0, 1 - (u / (CAR.top * style.top)) ** 2)) * gas * dt;
  if (gas < 0) u += (u > 0.5 ? CAR.brake : CAR.accel * 0.7 * Math.max(0, 1 + u / CAR.reverse)) * gas * dt;
  const drag = (input ? (gas ? 0.2 : 1.2) : CAR.roll) + (hand ? CAR.handbrake : 0);
  u -= Math.sign(u) * Math.min(Math.abs(u), drag * dt);

  // Caught on a corner with your foot down? The tires spin, and the car squirms around it.
  c.against = Math.max(0, (c.against || 0) - dt);
  c.stuck = clamp((c.stuck || 0) + (gas && c.against && Math.hypot(u, v) < 1.6 ? 3 : -5) * dt, 0, 1);
  if (c.stuck) {
    const way = c.aroundX * cos - c.aroundZ * sin; // to the right, or to the left
    if (way && v * Math.sign(way) < 1.4) v += way * CAR.squirm * c.stuck * dt;
    const crooked = c.yaw - Math.round(c.yaw / (Math.PI / 2)) * (Math.PI / 2);
    const spin = Math.abs(c.steer) > 0.1 ? gas * Math.tan(c.steer) : way ? clamp(-3 * crooked, -0.9, 0.9) : c.w;
    c.w += (spin - c.w) * Math.min(1, 20 * dt) * c.stuck;
  }

  // When the back slides out, the front wheels drift toward where you're really going, like on a
  // real car. It's what lets you catch a slide.
  const slip = u > 2 ? Math.atan2(-(v + A * c.w), u) : 0;
  const want = input ? clamp(input.steer * steerLimit(hand ? u * 0.7 : u) + slip * 0.85, -CAR.steer - 0.1, CAR.steer + 0.1) : 0;
  const turn = (Math.abs(want) < Math.abs(c.steer) ? 5 : 3.2) * dt;
  c.steer += clamp(want - c.steer, -turn, turn);

  // Sideways grip, front and back
  const cs = Math.cos(c.steer), sn = Math.sin(c.steer);
  const front = (v - A * c.w) * cs + u * sn, back = v + A * c.w;
  const most = ((CAR.grip * style.grip * dt) / 2) * (1 - 0.85 * c.stuck), ease = (1 - Math.exp(-45 * dt)) / (1 + (A * A) / SPIN);
  const loose = hand && Math.abs(u) > 1 ? CAR.drift : 1;
  const jf = tire(-front * ease, most), jb = tire(-back * ease, most * loose);
  v += jf * cs + jb;
  u += jf * sn;
  c.w += ((jb - jf * cs) * A) / SPIN;
  c.w *= Math.exp(-0.5 * dt);
  c.skid = Math.abs(back) * ease > most * loose ? Math.abs(back) : hand && Math.abs(u) > 4 ? Math.abs(u) * 0.4 : 0;

  c.vx = -u * sin + v * cos;
  c.vz = -u * cos - v * sin;
  if (!gas && Math.abs(u) < 0.05 && Math.abs(v) < 0.05 && Math.abs(c.w) < 0.03) c.vx = c.vz = c.w = 0;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.yaw += c.w * dt;
}

// ---- Crashing -----------------------------------------------------------------------------
const boxOf = (c) => ({ x: c.x, z: c.z, yaw: c.yaw, hx: HX, hz: HZ });

// Corners of `a` that are inside `b`
function cornersIn(a, b, out) {
  const s = Math.sin(a.yaw), k = Math.cos(a.yaw);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = a.x + i * a.hx * k + j * a.hz * s, z = a.z - i * a.hx * s + j * a.hz * k;
    const p = toCar(b, x, z);
    if (Math.abs(p.x) <= b.hx + 0.03 && Math.abs(p.z) <= b.hz + 0.03) out.push({ x, z });
  }
}

// Seen from above, do these two boxes overlap? Says which way `a` has to go to get out of `b`,
// how far, and where they touch.
export function overlap(a, b) {
  const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw);
  const dx = a.x - b.x, dz = a.z - b.z;
  let depth = Infinity, nx = 0, nz = 0;
  for (const [ax, az] of [[ac, -as], [as, ac], [bc, -bs], [bs, bc]]) {
    const reach = Math.abs(ac * ax - as * az) * a.hx + Math.abs(as * ax + ac * az) * a.hz +
      Math.abs(bc * ax - bs * az) * b.hx + Math.abs(bs * ax + bc * az) * b.hz;
    const d = dx * ax + dz * az, deep = reach - Math.abs(d);
    if (deep <= 0) return null;
    if (deep < depth) { depth = deep; const s = d < 0 ? -1 : 1; nx = ax * s; nz = az * s; }
  }
  const points = [];
  cornersIn(a, b, points);
  cornersIn(b, a, points);
  if (!points.length) points.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  return { depth, nx, nz, points };
}

const WALL = { x: 0, z: 0, vx: 0, vz: 0, w: 0 };

// Bounces `a` off `b` where they touch. Returns how much speed the hit took out of `a`.
function bounce(a, b, o, ia, ib) {
  const { nx, nz } = o;
  const spots = o.points.map((p) => ({ ax: p.x - a.x, az: p.z - a.z, bx: p.x - b.x, bz: p.z - b.z, n: 0, t: 0, goal: 0 }));
  const give = (p, jx, jz) => {
    a.vx += jx * ia; a.vz += jz * ia; a.w += ((p.az * jx - p.ax * jz) * ia) / SPIN;
    if (!ib) return;
    b.vx -= jx * ib; b.vz -= jz * ib; b.w -= ((p.bz * jx - p.bx * jz) * ib) / SPIN;
  };
  const heavy = (p, x, z) => ia * (1 + (p.az * x - p.ax * z) ** 2 / SPIN) + ib * (1 + (p.bz * x - p.bx * z) ** 2 / SPIN);
  const speed = (p, x, z) => (a.vx + a.w * p.az - b.vx - b.w * p.bz) * x + (a.vz - a.w * p.ax - b.vz + b.w * p.bx) * z;
  for (let i = 0; i < 6; i++) {
    // Work out every spot first, then push them all at once. One at a time would twist the car.
    const pushes = spots.map((p) => {
      const vn = speed(p, nx, nz);
      if (!i) p.goal = vn < -1 ? -vn * CAR.bounce : 0;
      const n = Math.max(0, p.n + (p.goal - vn) / heavy(p, nx, nz) / spots.length);
      // Scraping along it slows you down too
      const t = clamp(p.t - speed(p, -nz, nx) / heavy(p, -nz, nx) / spots.length, -0.25 * n, 0.25 * n);
      const push = [n - p.n, t - p.t];
      p.n = n; p.t = t;
      return push;
    });
    spots.forEach((p, k) => { const [n, t] = pushes[k]; give(p, nx * n - nz * t, nz * n + nx * t); });
  }
  return spots.reduce((sum, p) => sum + p.n, 0) * ia;
}

const inTheWay = (s, x, z) => s.y0 < 1.4 && s.y1 > 0.35 && x + 2.4 > s.x0 && x - 2.4 < s.x1 && z + 2.4 > s.z0 && z - 2.4 < s.z1;
const wallBox = (s) => ({ x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, yaw: 0, hx: (s.x1 - s.x0) / 2, hz: (s.z1 - s.z0) / 2 });

function touchWalls(c, solids, on) {
  const hits = [];
  for (const s of near(solids, c.x - 2.4, c.z - 2.4, c.x + 2.4, c.z + 2.4)) {
    if (!inTheWay(s, c.x, c.z)) continue;
    const o = overlap(boxOf(c), wallBox(s));
    if (o) hits.push({ s, depth: o.depth });
  }
  // Deepest first. Otherwise a car sliding along a wall trips over the seams between its pieces.
  hits.sort((a, b) => b.depth - a.depth);
  const caught = []; // what the bumpers are up against
  for (const { s } of hits) {
    const o = overlap(boxOf(c), wallBox(s));
    if (!o) continue;
    const into = -(c.vx * o.nx + c.vz * o.nz);
    if (s.breaks && into >= s.breaks && on.smash?.(c, s, into)) {
      c.vx *= s.slows; c.vz *= s.slows; c.w *= s.slows;
      continue;
    }
    const hard = bounce(c, WALL, o, 1, 0);
    if (Math.abs(o.nx * Math.sin(c.yaw) + o.nz * Math.cos(c.yaw)) > 0.7) caught.push({ s, o });
    c.x += o.nx * o.depth; c.z += o.nz * o.depth;
    if (hard > 0) on.wall?.(c, hard, o.points[0], s);
  }
  if (caught.length) wayAround(c, caught);
}

// Does the wall end close by? Remember which way that is, in case the car gets stuck here.
function wayAround(c, caught) {
  const flat = Math.abs(caught[0].o.nz) > 0.7, at = flat ? c.x : c.z; // flat walls run east to west
  let lo = Infinity, hi = -Infinity;
  for (const { s } of caught) { lo = Math.min(lo, flat ? s.x0 : s.z0); hi = Math.max(hi, flat ? s.x1 : s.z1); }
  const less = at + HX - lo, more = hi - at + HX, way = Math.min(less, more) > 1.8 ? 0 : less < more ? -1 : 1;
  c.against = 0.15;
  c.aroundX = flat ? way : 0;
  c.aroundZ = flat ? 0 : way;
}

// a and b are both cars. Tells `on.car` what it did to b, in case someone else is in charge of b.
function touchCar(a, b, on) {
  if (Math.abs(a.x - b.x) > 4.9 || Math.abs(a.z - b.z) > 4.9) return;
  const o = overlap(boxOf(a), boxOf(b));
  if (!o) return;
  const ia = 1 / massOf(a), ib = 1 / massOf(b), { vx, vz, w } = b;
  const hard = bounce(a, b, o, ia, ib), share = ia / (ia + ib);
  a.x += o.nx * o.depth * share; a.z += o.nz * o.depth * share;
  b.x -= o.nx * o.depth * (1 - share); b.z -= o.nz * o.depth * (1 - share);
  on.car?.(a, b, hard, o.points[0], { vx: b.vx - vx, vz: b.vz - vz, w: b.w - w });
}

// Moves every car in `moving` (each one steered by its own `input`) and crashes them into walls,
// each other, and the cars in `resting`, which only move if they get hit.
//   on.smash(car, solid, speed)     hit something breakable. Return true if it broke.
//   on.wall(car, hard, spot, solid) hit something that isn't
//   on.car(a, b, hard, spot, gave)  hit another car
export function stepCars(moving, resting, solids, dt, on = {}) {
  const steps = Math.max(1, Math.ceil(dt / STEP - 1e-6)), h = dt / steps;
  for (let n = 0; n < steps; n++) {
    for (const c of moving) {
      roll(c, c.input, h);
      touchWalls(c, solids, on);
    }
    for (let i = 0; i < moving.length; i++) {
      for (let j = i + 1; j < moving.length; j++) touchCar(moving[i], moving[j], on);
      for (const r of resting) touchCar(moving[i], r, on);
    }
  }
}

// ---- Bullets and eyes -----------------------------------------------------------------------
const BODY = { x0: -HX, x1: HX, y0: 0.25, y1: 0.95, z0: -HZ, z1: HZ };
const COVER = { ...BODY, y1: 1.25 }; // good enough to hide behind if you crouch

// How far a ray gets before it hits this car. Windows are open, so bullets go through those.
export function rayCar(ox, oy, oz, dx, dy, dz, c, cover = false) {
  if (Math.abs(ox - c.x) > 95) return Infinity;
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), o = toCar(c, ox, oz), y = c.y || 0;
  const lx = dx * k - dz * s, lz = dx * s + dz * k;
  if (cover) return rayBox(o.x, oy - y, o.z, lx, dy, lz, COVER);
  const [h, z0, z1] = CAR_STYLES[c.style].roof;
  return Math.min(rayBox(o.x, oy - y, o.z, lx, dy, lz, BODY), rayBox(o.x, oy - y, o.z, lx, dy, lz, { x0: -0.74, x1: 0.74, y0: h - 0.05, y1: h + 0.05, z0, z1 }));
}
