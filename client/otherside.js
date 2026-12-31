// The other dimension: its sky, the goobers, and what they sound like. The rules are in server/otherside.js.
import { GOOBERS, KINDS } from '../shared/otherside.js';
import { mat, copy, move, rotX, rotY, rotZ, scale, lerp, lerpAngle } from './math.js';
import { play } from './sound.js';
import { $ } from './ui.js';

const seen = new Map(); // how far along everybody's waddle is, and when they last got hit
let cluckAt = 0;

// Pink, purple and whatever comes after purple
export function tripSky(t) {
  const w = (n, k) => 0.5 + 0.5 * Math.sin(t * 0.35 * k + n);
  return {
    low: [0.75 + 0.25 * w(0, 1), 0.25 + 0.25 * w(2, 1.3), 0.45 + 0.4 * w(4, 0.8)], mid: [0.32 + 0.3 * w(1, 0.9), 0.12 + 0.2 * w(3, 1.2), 0.62 + 0.25 * w(5, 1)], top: [0.06, 0.1 + 0.25 * w(2.5, 0.7), 0.3 + 0.25 * w(0.5, 1.1)],
    glow: [1, 0.5, 0.9], light: [1.35, 1.05, 1.2], up: [0.5, 0.42, 0.72], down: [0.42, 0.3, 0.45], lamps: 1, stars: 0.9, moon: 0, sun: [0.42, 0.72, 0.55],
  };
}

const part = (r, m, shape, x, y, z, sx, sy, sz, color, { rx = 0, ry = 0, rz = 0, glow = 0 } = {}) => {
  const p = move(copy(m), x, y, z);
  if (ry) rotY(p, ry);
  if (rx) rotX(p, rx);
  if (rz) rotZ(p, rz);
  r.add(shape, scale(p, sx, sy, sz), color, glow);
};
const SKINS = { goober: ['#6f93ad', '#eef2f2', '#d8433c'], zippy: ['#e0a02c', '#fff3cf', '#c4303b'], chonk: ['#5a5f8a', '#dfe2f2', '#e0533f'], mother: ['#7a3f8f', '#f3dcf0', '#ffd34d'] };

// A shark that lost an argument with a chicken. It faces -z and stands on the ground
export function drawGoober(r, { x, y, z, yaw, kind, walk = 0, t = 0, n = 0, bite = 0, hurt = 0, air = 0 }) {
  const s = GOOBERS[kind].size, [skin, belly, comb] = SKINS[kind].map((c) => (hurt > 0.35 ? '#ffffff' : c)), sway = Math.sin(walk);
  const m = scale(rotZ(rotY(move(mat(), x, y, z), yaw), sway * 0.09), s, s, s), glow = hurt * 0.8, p = (...a) => part(r, m, ...a);
  for (const side of [-1, 1]) { // chicken legs
    const step = Math.sin(walk + (side > 0 ? Math.PI : 0)), fz = air ? 0.08 : step * 0.13, fy = air ? 0.03 : Math.max(0, Math.cos(walk + (side > 0 ? Math.PI : 0))) * 0.07;
    p('limb', side * 0.11, 0.14 + fy * 0.5, fz * 0.5, 0.045, 0.24, 0.045, '#f0932c');
    for (const a of [-0.45, 0, 0.45]) p('box', side * 0.11 + Math.sin(a) * 0.05, 0.018 + fy, fz - 0.05, 0.028, 0.03, 0.12, '#f0932c', { ry: -a });
  }
  const b = rotX(move(copy(m), 0, 0.46, 0), -0.12 - bite * 0.35), q = (...a) => part(r, b, ...a);
  q('puff', 0, 0, 0.02, 0.44, 0.44, 0.66, skin, { glow }); q('puff', 0, -0.065, -0.03, 0.39, 0.36, 0.58, belly, { glow });
  q('wedge', 0, 0.29, 0.06, 0.05, 0.27, 0.26, skin, { rx: -0.3, glow }); // the fin
  const tail = Math.sin(t * 9 + n) * 0.35; // and the other fin
  q('cone', Math.sin(tail) * 0.06, 0.03, 0.38, 0.17, 0.3, 0.17, skin, { rx: Math.PI / 2, glow });
  q('wedge', Math.sin(tail) * 0.13, 0.15, 0.54, 0.045, 0.3, 0.17, skin, { rx: 0.55, ry: tail, glow }); q('wedge', Math.sin(tail) * 0.13, -0.05, 0.52, 0.045, 0.2, 0.14, skin, { rx: 2.4, ry: tail, glow });
  const flap = air ? Math.sin(t * 34 + n) * 0.9 : 0.15 + Math.abs(sway) * 0.35 + bite * 0.8;
  for (const side of [-1, 1]) { q('puff', side * 0.27, 0.03, 0.05, 0.17, 0.085, 0.34, belly, { rz: side * flap, glow }); q('puff', side * 0.32, 0.03 + flap * 0.06, 0.15, 0.12, 0.06, 0.24, skin, { rz: side * flap, glow }); }
  // Beak on top, shark in the middle
  const open = 0.12 + bite * 0.6 + Math.max(0, Math.sin(t * 3 + n * 2)) * 0.1;
  q('cone', 0, 0.045 + open * 0.05, -0.41, 0.23, 0.26, 0.15, '#f5a623', { rx: -Math.PI / 2 + open * 0.5, glow });
  q('cone', 0, -0.075 - open * 0.08, -0.36, 0.2, 0.2, 0.1, '#e08a1c', { rx: -Math.PI / 2 - open, glow });
  q('box', 0, -0.02, -0.315, 0.17, 0.07 + open * 0.08, 0.05, '#7a1f2c');
  for (let i = -2; i <= 2; i++) { q('cone', i * 0.036, 0.005, -0.365 + Math.abs(i) * 0.02, 0.03, 0.055, 0.03, '#ffffff', { rx: Math.PI }); if (i % 2 === 0) q('cone', i * 0.033, -0.055 - open * 0.06, -0.36 + Math.abs(i) * 0.02, 0.026, 0.045, 0.026, '#ffffff'); }
  for (let i = 0; i < 3; i++) q('puff', 0, 0.225 + (i === 1 ? 0.035 : 0), -0.2 + i * 0.075, 0.06, 0.12, 0.09, comb, { glow });
  for (const side of [-1, 1]) { // eyes that don't agree on where to look
    q('puff', side * 0.125, 0.15, -0.225, 0.135, 0.14, 0.12, '#ffffff', { glow: 0.15 });
    q('puff', side * 0.125 + Math.sin(t * 1.7 + n + side) * 0.02, 0.15 + Math.cos(t * 1.3 + n * side) * 0.02, -0.283, 0.055, 0.06, 0.03, '#17121c');
    q('puff', side * 0.055, -0.17, -0.27, 0.05, 0.1, 0.04, comb);
  }
  if (kind === 'mother') { for (let i = 0; i < 5; i++) q('cone', Math.cos(i * 1.257) * 0.09, 0.36, -0.1 + Math.sin(i * 1.257) * 0.09, 0.05, 0.12, 0.05, '#ffd34d', { glow: 0.5 }); q('cyl', 0, 0.3, -0.1, 0.23, 0.06, 0.23, '#ffd34d', { glow: 0.4 }); }
}

// `a` and `b` are the two messages around what's on screen now
export function drawGoobers(r, { a, b, k }, t, dt, hear, me) {
  const now = b.goobs?.size ? b.goobs : a.goobs || new Map(), spoke = [];
  for (const [id, B] of now) {
    const A = a.goobs?.get(id) || B, x = lerp(A[1], B[1], k), y = lerp(A[2], B[2], k), z = lerp(A[3], B[3], k), kind = KINDS[B[5]];
    if (!seen.has(id)) seen.set(id, { walk: Math.random() * 6, x, z, hitAt: -9, biteAt: -9, hp: B[6] });
    const s = seen.get(id), went = Math.hypot(x - s.x, z - s.z);
    s.walk += Math.min(went, 1) * 9 / Math.sqrt(GOOBERS[kind].size);
    s.speed = lerp(s.speed || 0, went / Math.max(dt, 0.001), 0.2);
    Object.assign(s, { x, y, z, kind });
    if (B[6] < s.hp) s.hitAt = t;
    s.hp = B[6];
    const size = GOOBERS[kind].size;
    drawGoober(r, { x, y, z, yaw: lerpAngle(A[4], B[4], k), kind, walk: s.walk, t, n: id % 17, bite: Math.max(0, 1 - (t - s.biteAt) * 3.2), hurt: Math.max(0, 1 - (t - s.hitAt) * 9), air: y > 0.16 && y < 0.6 ? 1 : 0 });
    if (size > 1.5 && s.hp < 1) { // the big ones show how they're doing
      const m = rotY(move(mat(), x, y + size * 1.12, z), Math.atan2(me.x - x, me.z - z));
      r.add('box', scale(copy(m), size * 0.8, 0.09, 0.02), '#24172e'); r.add('box', scale(move(copy(m), -(1 - s.hp) * size * 0.38, 0, 0.02), size * 0.76 * s.hp, 0.06, 0.02), '#ff5a7a', 0.8);
    }
    spoke.push(s);
  }
  for (const id of seen.keys()) if (!now.has(id)) seen.delete(id);
  if (spoke.length && t > cluckAt) { const s = spoke[Math.floor(Math.random() * spoke.length)]; cluckAt = t + 0.25 + Math.random() * 0.9; play(s.kind === 'mother' ? 'bigcluck' : 'cluck', hear(s.x, s.z), 0.6, 26); }
}

export const otherMessages = {
  chomp(m, { t, hear }) { const s = seen.get(m.id); if (s) s.biteAt = t; play('chomp', hear(m.x, m.z), 0.8, 20); },
};

export function drawTrip(away) {
  $('trip').hidden = !away;
  if (!away) return;
  const time = `${Math.floor(away.left / 60)}:${String(away.left % 60).padStart(2, '0')}`, kills = `${away.kills} goober${away.kills === 1 ? '' : 's'} popped`;
  if ($('tripTime').textContent !== time) $('tripTime').textContent = time;
  if ($('tripKills').textContent !== kills) { $('tripKills').textContent = kills; if (away.kills) $('tripKills').animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], 180); }
  $('trip').classList.toggle('late', away.left <= 10);
}
