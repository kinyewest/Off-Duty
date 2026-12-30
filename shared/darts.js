// The dartboard at Dale's, what each bit of it is worth, and how things fly when you throw them.
import { BOOM, PLAYER } from './config.js';
import { groundHeight } from './city.js';
import { near } from './near.js';

// It hangs on the east wall. `line` is how close you may stand if you want it to count.
export const BOARD = { x: 7.6, y: 1.72, z: 13.4, r: 0.26, rim: 0.33, line: 5.3 };
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]; // clockwise from the top
export const RINGS = { bull: 0.018, outer: 0.04, triple: [0.133, 0.163], double: [0.231, BOARD.r] };
export const DART = { speed: 15, gravity: 5, damage: 12, head: 26, cooldown: 0.35, zero: 2.4, longest: 2.2 };

// How far above and to the right of the middle it landed, looking at the board
export function dartScore(up, right) {
  const r = Math.hypot(up, right);
  if (r > BOARD.r) return { points: 0, text: 'Miss' };
  if (r < RINGS.bull) return { points: 50, text: 'BULLSEYE' };
  if (r < RINGS.outer) return { points: 25, text: 'Outer bull, 25' };
  const turn = Math.PI / 10, i = Math.floor((Math.atan2(right, up) + turn / 2 + Math.PI * 2) / turn) % 20, n = ORDER[i];
  if (r > RINGS.triple[0] && r < RINGS.triple[1]) return { points: n * 3, text: `Triple ${n}!` };
  if (r > RINGS.double[0]) return { points: n * 2, text: `Double ${n}` };
  return { points: n, text: String(n) };
}

// Where a dart is, this many seconds after it left your hand. `f` is [x, y, z, vx, vy, vz].
export const dartAt = (f, t) => [f[0] + f[3] * t, f[1] + f[4] * t - (DART.gravity * t * t) / 2, f[2] + f[5] * t];
// Throwing toward d, with your eyes at x,y,z. It leaves your hand a bit lower than that, but from the line
// it lands right on the dot.
export function throwFrom(x, y, z, d) {
  const eyes = [x, y, z], hand = eyes.map((n, i) => n + d[i] * 0.3 - (i === 1 ? 0.06 : 0)), t = (DART.zero - 0.3) / DART.speed;
  return [...hand, ...hand.map((n, i) => (eyes[i] + d[i] * DART.zero - n) / t + (i === 1 ? (DART.gravity * t) / 2 : 0))];
}

// ---- The boombox bounces around until it goes off ------------------------------------------
export const TOSS = 1 / 60, HALF = 0.16;
// Moves `b` ({x,y,z,vx,vy,vz}) one TOSS further. Returns how hard it hit something, if it did.
export function toss(b, solids) {
  let bump = 0;
  const inside = () => near(solids, b.x - HALF, b.z - HALF, b.x + HALF, b.z + HALF).find((s) => b.x + HALF > s.x0 && b.x - HALF < s.x1 && b.y + HALF > s.y0 && b.y - HALF < s.y1 && b.z + HALF > s.z0 && b.z - HALF < s.z1);
  b.vy -= PLAYER.gravity * TOSS;
  for (const [at, v, lo, hi] of [['x', 'vx', 'x0', 'x1'], ['z', 'vz', 'z0', 'z1'], ['y', 'vy', 'y0', 'y1']]) {
    b[at] += b[v] * TOSS;
    const s = inside();
    if (!s) continue;
    b[at] = b[v] > 0 ? s[lo] - HALF - 1e-3 : s[hi] + HALF + 1e-3;
    bump = Math.max(bump, Math.abs(b[v]));
    b[v] *= -BOOM.bounce;
    if (at === 'y') { b.vx *= 0.8; b.vz *= 0.8; }
  }
  const floor = groundHeight(b.x, b.z) + HALF;
  if (b.y < floor) {
    b.y = floor;
    bump = Math.max(bump, Math.abs(b.vy));
    b.vy = b.vy < -0.8 ? -b.vy * BOOM.bounce : 0;
    b.vx *= 0.8; b.vz *= 0.8;
  }
  return bump;
}
