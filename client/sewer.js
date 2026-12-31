// Life in the sewer: rats that run away from you, bubbles in the gunk, and gunk flying out of buckets.
import { MANHOLES, inGunk, inSewer, ladderTo, sewerMiddle, sewerOpen, sewerTile } from '../shared/sewer.js';
import { mat, copy, move, rotX, rotY, scale } from './math.js';
import { play } from './sound.js';

export const GUNKY = ['#8fae2c', '#7d9c24', '#a6b63a', '#5f7a1c', '#8a6f2c'];
const RATS = 9, NEAR = 22;
let rats = [], bubbles = [], dripAt = 0, squeakAt = 0;

const part = (r, m, shape, x, y, z, sx, sy, sz, color, rx = 0) => r.add(shape, scale(rotX(move(copy(m), x, y, z), rx), sx, sy, sz), color);
function drawRat(r, a, t) {
  const m = rotY(move(mat(), a.x, a.y + Math.abs(Math.sin(t * 22 + a.n)) * 0.02 * a.speed, a.z), a.yaw);
  part(r, m, 'puff', 0, 0.075, 0.02, 0.13, 0.12, 0.24, a.color); part(r, m, 'puff', 0, 0.09, -0.12, 0.085, 0.08, 0.13, a.color);
  part(r, m, 'puff', 0, 0.08, -0.19, 0.025, 0.025, 0.025, '#e79a9a');
  for (const s of [-1, 1]) { part(r, m, 'puff', s * 0.035, 0.135, -0.09, 0.04, 0.045, 0.015, '#e79a9a'); part(r, m, 'puff', s * 0.032, 0.105, -0.155, 0.014, 0.014, 0.014, '#17161b'); }
  for (let i = 0; i < 4; i++) part(r, m, 'box', Math.sin(t * (a.speed ? 18 : 3) + i * 0.7 + a.n) * 0.012 * (i + 1), 0.05, 0.16 + i * 0.055, 0.02 - i * 0.003, 0.018, 0.06, '#d08a8a');
}
// They run from corner to corner along the walkways, and swim when they have to
function next(a, me) {
  const { i, j } = sewerTile(a.x, a.z), at = sewerMiddle(i, j), sx = Math.sign(a.x - at.x) || 1, sz = Math.sign(a.z - at.z) || 1, ways = [[i, j, -sx, sz], [i, j, sx, -sz]];
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sewerOpen(i + di, j + dj)) ways.push([i + di, j + dj, sx, sz]);
  const spots = ways.map(([u, v, x, z]) => { const m = sewerMiddle(u, v); return { x: m.x + x * 1.85, z: m.z + z * 1.85 }; });
  const score = (s) => Math.hypot(s.x - me.x, s.z - me.z) + Math.random() * 6;
  a.to = spots.map((s) => [score(s), s]).sort((p, q) => q[0] - p[0])[0][1];
}
function newRat(me, n) {
  for (let k = 0; k < 12; k++) {
    const ang = Math.random() * 6.28, d = 7 + Math.random() * (NEAR - 9), { i, j } = sewerTile(me.x + Math.sin(ang) * d, me.z + Math.cos(ang) * d);
    if (!sewerOpen(i, j)) continue;
    const m = sewerMiddle(i, j), a = Math.random() < 0.5 ? 1.85 : -1.85, b = Math.random() < 0.5 ? 1.85 : -1.85;
    if (Math.hypot(m.x + a - me.x, m.z + b - me.z) < 6) continue;
    return { n, x: m.x + a, z: m.z + b, y: 0.12, yaw: Math.random() * 6, speed: 0, rest: Math.random() * 3, color: ['#4d443e', '#6b5d50', '#3a3638'][n % 3] };
  }
  return null;
}

export function drawSewer(r, me, t, dt, hear) {
  if (!inSewer(me.x, me.z)) { rats = []; bubbles = []; return; }
  rats = rats.filter((a) => Math.hypot(a.x - me.x, a.z - me.z) < NEAR + 6);
  if (rats.length < RATS) { const a = newRat(me, Math.floor(Math.random() * 99)); if (a) rats.push(a); }
  for (const a of rats) {
    const d = Math.hypot(a.x - me.x, a.z - me.z), scared = d < 5;
    a.rest -= dt;
    if (!a.to && (scared || a.rest < 0)) {
      next(a, me);
      if (scared && t > squeakAt) { squeakAt = t + 1.2; play('squeak', hear(a.x, a.z), 0.4, 14); }
    }
    a.speed = a.to ? (scared ? 1 : 0.6) : 0;
    if (a.to) {
      const dx = a.to.x - a.x, dz = a.to.z - a.z, l = Math.hypot(dx, dz), go = (scared ? 6 : 2.4) * dt;
      a.yaw = Math.atan2(-dx, -dz);
      if (l <= go) { Object.assign(a, a.to); a.to = null; a.rest = scared ? 0 : Math.random() * 3; } else { a.x += (dx / l) * go; a.z += (dz / l) * go; }
    }
    a.y += ((inGunk(a.x, a.z) ? 0.02 : 0.12) - a.y) * Math.min(1, dt * 14);
    drawRat(r, a, t);
  }
  if (bubbles.length < 14) {
    const b = { x: me.x + (Math.random() - 0.5) * 18, z: me.z + (Math.random() - 0.5) * 18, t: 0, size: 0.08 + Math.random() * 0.16, life: 0.7 + Math.random() };
    if (inGunk(b.x, b.z)) bubbles.push(b);
  }
  for (const b of bubbles) {
    b.t += dt;
    const k = Math.min(1, b.t / b.life), s = b.size * k;
    r.add('puff', scale(move(mat(), b.x, 0.07, b.z), s, s * 0.8, s), '#a9c93c', 0.15);
    if (k === 1 && Math.random() < 0.3) play('blub', hear(b.x, b.z), 0.25, 9);
  }
  bubbles = bubbles.filter((b) => b.t < b.life);
  if (t > dripAt) { dripAt = t + 0.6 + Math.random() * 2.5; play('drip', { d: 2 + Math.random() * 10, pan: Math.random() * 2 - 1 }, 0.35, 16); }
}

// Gunk on its way out of a bucket, as bits for the effects in main.js
export function splashOf(p, high) {
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), r = (n) => (Math.random() - 0.5) * n;
  return Array.from({ length: 46 }, () => {
    const go = 3.5 + Math.random() * 4.5, side = r(3.6);
    return { kind: 'bit', shape: 'puff', color: GUNKY[Math.floor(Math.random() * GUNKY.length)], size: 0.07 + Math.random() * 0.2, t: 0, life: 0.7 + Math.random() * 0.6,
      x: p.x + fx * 0.6 + r(0.25), y: p.y + high + r(0.25), z: p.z + fz * 0.6 + r(0.25), vx: fx * go - fz * side, vy: 1.6 + r(2.4), vz: fz * go + fx * side };
  });
}

// Where to walk when you're down here and want to be over there: the ladder that comes out the closest
export function wayUp(me, to) {
  if (!to || to.x > 900 || !inSewer(me.x, me.z)) return to;
  const h = ladderTo(to.x, to.z);
  return { ...to, name: `Ladder to ${nice(h.name)}`, x: h.ladder.x, y: 2.3, z: h.ladder.z, d: Math.hypot(h.ladder.x - me.x, h.ladder.z - me.z) };
}
export const nice = (s) => s.toLowerCase().replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());
export const manholes = MANHOLES;
export const wading = (me) => me.y < 0.08 && inGunk(me.x, me.z);
export const peekSewer = () => ({ rats, bubbles });
