// The pool table at Dale's, and how the balls roll. The host and every window run these exact same numbers,
// so the host only has to say how the cue ball got hit and everybody sees the same shot.
// That only works with plain math: no sin, cos or hypot in here, they can differ a hair between programs.

const X0 = 0.55, X1 = 3.45, Z0 = 9.35, Z1 = 10.85, R = 0.034;
export const POOL = {
  x0: X0, x1: X1, z0: Z0, z1: Z1, x: (X0 + X1) / 2, z: (Z0 + Z1) / 2, y: 0.935, r: R,
  top: 6.2, // the hardest you can hit it
  reach: 3.2, // how close to the table you have to be to play
};
export const HEAD = { x: X0 + (X1 - X0) * 0.25, z: POOL.z }, FOOT = { x: X0 + (X1 - X0) * 0.7, z: POOL.z };
// Where the balls go: the four corners, and the two in the middle, which are pickier
export const POCKETS = [
  ...[[X0 - 0.012, Z0 - 0.012], [X1 + 0.012, Z0 - 0.012], [X0 - 0.012, Z1 + 0.012], [X1 + 0.012, Z1 + 0.012]].map(([x, z]) => ({ x, z, r: 0.086 })),
  ...[[POOL.x, Z0 - 0.045], [POOL.x, Z1 + 0.045]].map(([x, z]) => ({ x, z, r: 0.08 })),
];
const MOUTH = 0.062; // half the gap in the cushion at a middle pocket
const SLOW = 0.3, DRAG = 0.42, BOUNCE = 0.76, RUB = 0.97, KNOCK = 0.95;
export const STEP = 1 / 240;

// Ball 0 is the cue ball and the last one is black. In between are nine colors.
export const COLORS = ['#f3f0e6', '#e3b52c', '#2f55b5', '#c43a32', '#6b3a93', '#e07a2c', '#2f8c4c', '#8c2f39', '#3fb8c4', '#e986b0', '#1c1c22'];
export const BLACK = COLORS.length - 1;

const tidy = (n) => Math.round(n * 1e4) / 1e4; // so it survives the trip over the Wi-Fi
const ball = (x, z) => ({ x: tidy(x), z: tidy(z), vx: 0, vz: 0, in: false });

// A fresh rack: a triangle of ten, with the black one in the middle of it.
export function rackUp() {
  const spots = [], side = R * 2 + 0.0006, deep = side * 0.866;
  for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) spots.push([FOOT.x + row * deep, FOOT.z + (i - row / 2) * side]);
  const black = spots.splice(4, 1)[0];
  return [ball(HEAD.x, HEAD.z), ...spots.map(([x, z]) => ball(x, z)), ball(...black)];
}

// Hits the cue ball toward x,z. Power goes from 0 to 1.
export function strike(balls, x, z, power) {
  const l = Math.sqrt(x * x + z * z) || 1, v = 0.35 + (POOL.top - 0.35) * Math.max(0, Math.min(1, power));
  balls[0].vx = tidy((x / l) * v);
  balls[0].vz = tidy((z / l) * v);
}
export const moving = (balls) => balls.some((b) => b.vx || b.vz);

// One tiny step. `heard` collects what you'd hear: [what, how hard, which ball].
export function roll(balls, heard) {
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.in || (!b.vx && !b.vz)) continue;
    b.x += b.vx * STEP;
    b.z += b.vz * STEP;
    const v = Math.sqrt(b.vx * b.vx + b.vz * b.vz), left = v - (SLOW + DRAG * v) * STEP, k = left > 0.005 ? left / v : 0;
    b.vx *= k; b.vz *= k;
    for (const p of POCKETS) {
      const dx = b.x - p.x, dz = b.z - p.z;
      if (dx * dx + dz * dz < p.r * p.r) b.in = true;
    }
    if (b.in) { b.vx = b.vz = 0; heard?.push(['in', v, i]); continue; }
    if (b.x < X0 + R || b.x > X1 - R) {
      b.x = b.x < X0 + R ? 2 * (X0 + R) - b.x : 2 * (X1 - R) - b.x;
      b.vx *= -BOUNCE; b.vz *= RUB;
      heard?.push(['rail', v, i]);
    }
    if ((b.z < Z0 + R || b.z > Z1 - R) && Math.abs(b.x - POOL.x) > MOUTH) {
      b.z = b.z < Z0 + R ? 2 * (Z0 + R) - b.z : 2 * (Z1 - R) - b.z;
      b.vz *= -BOUNCE; b.vx *= RUB;
      heard?.push(['rail', v, i]);
    }
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (a.in) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (b.in || (!a.vx && !a.vz && !b.vx && !b.vz)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, dd = dx * dx + dz * dz;
      if (dd >= 4 * R * R || dd < 1e-12) continue;
      const d = Math.sqrt(dd), nx = dx / d, nz = dz / d, push = (2 * R - d) / 2;
      a.x -= nx * push; a.z -= nz * push;
      b.x += nx * push; b.z += nz * push;
      const into = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (into <= 0) continue;
      const give = into * (1 + KNOCK) / 2;
      a.vx -= give * nx; a.vz -= give * nz;
      b.vx += give * nx; b.vz += give * nz;
      if (into > 0.05) heard?.push(['ball', into, i]);
    }
  }
}

// Plays a shot to the end all at once. Gives back how long it takes and which balls went in, in order.
export function playOut(balls) {
  const down = [];
  let steps = 0;
  while (moving(balls) && steps < 240 * 14) {
    const heard = [];
    roll(balls, heard);
    steps++;
    for (const [what, , i] of heard) if (what === 'in') down.push(i);
  }
  for (const b of balls) { b.x = tidy(b.x); b.z = tidy(b.z); b.vx = b.vz = 0; }
  return { seconds: steps * STEP, down };
}

// Somewhere near x,z with nothing in the way, for a ball that has to come back out
export function freeSpot(balls, { x, z }) {
  for (let k = 0; k < 40; k++) {
    const at = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * R;
    if (at > X0 + R && at < X1 - R && !balls.some((b) => !b.in && (b.x - at) * (b.x - at) + (b.z - z) * (b.z - z) < 4.2 * R * R)) return { x: tidy(at), z };
  }
  return { x, z };
}

// What the cue ball would hit first going that way: how far, and which ball (or -1 for a cushion)
export function firstHit(balls, dx, dz) {
  const c = balls[0];
  let far = Infinity, who = -1;
  for (let i = 1; i < balls.length; i++) {
    const b = balls[i];
    if (b.in) continue;
    const x = b.x - c.x, z = b.z - c.z, along = x * dx + z * dz, off = x * x + z * z - along * along;
    if (along <= 0 || off > 4 * R * R) continue;
    const t = along - Math.sqrt(4 * R * R - off);
    if (t < far) { far = t; who = i; }
  }
  const wall = Math.min(dx > 0 ? (X1 - R - c.x) / dx : dx < 0 ? (X0 + R - c.x) / dx : Infinity, dz > 0 ? (Z1 - R - c.z) / dz : dz < 0 ? (Z0 + R - c.z) / dz : Infinity);
  return wall < far ? { far: Math.max(0, wall), who: -1 } : { far: Math.max(0, far), who };
}
