// Walking, bumping into things, and checking what a bullet or a pair of eyes would hit.
import { PLAYER } from './config.js';
import { groundHeight } from './city.js';
import { near, between } from './near.js';

const STEP = 0.34; // curbs and small ledges you can just walk up

const touches = (s, x, z, r) => x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1;

// Moves `a` ({x,y,z,vx,vy,vz,grounded}) by its speed and slides it along walls. `a.low` is for people on Moon Gum.
export function moveActor(a, dt, solids, height = PLAYER.height) {
  const r = PLAYER.radius;
  // Small steps, so nobody goes through a wall on a slow computer.
  const steps = Math.max(1, Math.ceil((Math.hypot(a.vx, a.vy, a.vz) * dt) / 0.2));
  const h = dt / steps, room = r + 0.25;
  const all = solids;
  for (let i = 0; i < steps; i++) {
    const step = a.grounded ? STEP : 0.05;
    solids = near(all, a.x - room, a.z - room, a.x + room, a.z + room);
    const blocks = (s) => s.y0 < a.y + height && s.y1 > a.y + step && touches(s, a.x, a.z, r);

    a.x += a.vx * h;
    for (const s of solids) {
      if (!blocks(s)) continue;
      a.x = a.vx > 0 ? s.x0 - r - 1e-4 : a.vx < 0 ? s.x1 + r + 1e-4 : a.x;
    }
    a.z += a.vz * h;
    for (const s of solids) {
      if (!blocks(s)) continue;
      a.z = a.vz > 0 ? s.z0 - r - 1e-4 : a.vz < 0 ? s.z1 + r + 1e-4 : a.z;
    }

    a.vy -= PLAYER.gravity * (a.low || 1) * h;
    const before = a.y;
    a.y += a.vy * h;
    let floor = groundHeight(a.x, a.z);
    for (const s of solids) {
      if (!touches(s, a.x, a.z, r - 0.02)) continue;
      if (s.y1 <= before + step + 1e-3 && s.y1 > floor) floor = s.y1;
      if (a.vy > 0 && s.y0 >= before + height - 0.05 && s.y0 < a.y + height) {
        a.y = s.y0 - height;
        a.vy = 0;
      }
    }
    const snap = a.grounded && a.vy <= 0 ? STEP : 0;
    if (a.vy <= 0 && a.y <= floor + snap) {
      a.y = floor;
      a.vy = 0;
      a.grounded = true;
    } else {
      a.grounded = false;
    }
  }
}

// Distance along the ray to a box, or Infinity.
export function rayBox(ox, oy, oz, dx, dy, dz, b) {
  let near = 0, far = Infinity;
  for (const [o, d, lo, hi] of [[ox, dx, b.x0, b.x1], [oy, dy, b.y0, b.y1], [oz, dz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return Infinity;
      continue;
    }
    const t0 = (lo - o) / d, t1 = (hi - o) / d;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
    if (near > far) return Infinity;
  }
  return near;
}

export function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const x = ox - cx, y = oy - cy, z = oz - cz;
  const b = x * dx + y * dy + z * dz;
  const c = x * x + y * y + z * z - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : Infinity;
}

// How far a bullet (or a look) gets before the city stops it. Glass doesn't stop either.
export function rayCity(ox, oy, oz, dx, dy, dz, max, solids) {
  let best = max;
  for (const s of between(solids, ox, oz, ox + dx * max, oz + dz * max)) {
    if (s.glass) continue;
    const t = rayBox(ox, oy, oz, dx, dy, dz, s);
    if (t < best) best = t;
  }
  if (dy < 0) best = Math.min(best, (oy - groundHeight(ox + dx * best, oz + dz * best)) / -dy);
  return Math.max(0, best);
}

export function canSee(ax, ay, az, bx, by, bz, solids) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const d = Math.hypot(dx, dy, dz);
  if (d < 0.01) return true;
  for (const s of between(solids, ax, az, bx, bz)) {
    if (!s.glass && rayBox(ax, ay, az, dx / d, dy / d, dz / d, s) < d) return false;
  }
  return true;
}

// Which part of a person a ray hits. Returns {t, head} or null.
export function rayPerson(ox, oy, oz, dx, dy, dz, p, lying) {
  if (lying) {
    const t = rayBox(ox, oy, oz, dx, dy, dz, {
      x0: p.x - 0.7, x1: p.x + 0.7, y0: p.y, y1: p.y + 0.5, z0: p.z - 0.7, z1: p.z + 0.7,
    });
    return t < Infinity ? { t, head: false } : null;
  }
  const drop = p.crouch ? 0.5 : 0;
  const head = raySphere(ox, oy, oz, dx, dy, dz, p.x, p.y + 1.62 - drop, p.z, 0.2);
  const body = rayBox(ox, oy, oz, dx, dy, dz, {
    x0: p.x - 0.29, x1: p.x + 0.29, y0: p.y, y1: p.y + 1.45 - drop, z0: p.z - 0.29, z1: p.z + 0.29,
  });
  if (head === Infinity && body === Infinity) return null;
  return head <= body ? { t: head, head: true } : { t: body, head: false };
}
