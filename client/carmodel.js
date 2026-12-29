// What cars look like, inside and out, built from the same simple shapes as everything else.
// The front is -z and the origin is on the ground in the middle of the car.
import { CAR, CAR_STYLES } from '../shared/config.js';
import { mat, copy, mul, move, rotX, rotY, rotZ, scale } from './math.js';

const DARK = '#17171c', TRIM = '#c3c7d0', CLOTH = '#4d4048', INSIDE = '#2c2831', GLASS = '#93a9cc';
const models = {};

// Parts that don't move on their own. `color` can be 'paint', which is whatever color this car is.
// `near` parts are only worth drawing up close.
function build(style) {
  const parts = [], [roof, r0, r1] = CAR_STYLES[style].roof;
  const put = (near, shape, x, y, z, sx, sy, sz, color, { rx = 0, ry = 0, rz = 0, glow = 0, when = '' } = {}) => {
    const m = move(mat(), x, y, z);
    if (ry) rotY(m, ry);
    if (rx) rotX(m, rx);
    if (rz) rotZ(m, rz);
    parts.push({ shape, m: scale(m, sx, sy, sz), color, glow, when, near });
  };
  const far = (...a) => put(false, ...a), near = (...a) => put(true, ...a);
  const both = (fn) => { fn(-1); fn(1); };
  // A bar from one point to another, for the window frames
  const post = (x0, y0, z0, x1, y1, z1, w, color) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz);
    far('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, l + 0.05, w * 1.15, color, { rx: Math.atan2(dz, dy), rz: -Math.asin(dx / l) });
  };
  const police = style === 'police', van = style === 'van', sport = style === 'sport';
  const door = police ? '#f0f0f4' : 'paint', tail = van ? 1.05 : 0.95;

  // Body
  far('box', 0, 0.31, 0, 1.66, 0.1, 4.1, DARK);
  far('soft', 0, 0.59, -1.5, 1.9, 0.66, 1.46, 'paint');
  far('soft', 0, van ? 0.92 : 0.88, -1.4, 1.62, 0.16, 1.26, 'paint');
  far('soft', 0, 0.28 + (tail - 0.28) / 2, 1.72, 1.9, tail - 0.26, 1.0, 'paint');
  both((s) => {
    far('soft', s * 0.89, 0.6, 0.25, 0.13, 0.68, 2.36, door);
    far('box', s * 0.9, 0.3, 0, 0.1, 0.1, 2.5, DARK);
    near('box', s * 0.955, 0.62, 0.42, 0.012, 0.52, 0.014, DARK);
    near('box', s * 0.955, 0.62, -0.72, 0.012, 0.5, 0.014, DARK);
    for (const z of [0.24, 1.0]) near('soft', s * 0.965, 0.79, z, 0.03, 0.035, 0.16, TRIM);
    for (const z of [-CAR.axle, CAR.axle]) far('cyl', s * 0.945, 0.36, z, 0.84, 0.03, 0.84, DARK, { rz: Math.PI / 2 });
    // Lights
    far('soft', s * 0.67, 0.67, -2.17, 0.36, 0.2, 0.14, '#fff3cf', { glow: 0.25, when: 'on' });
    near('soft', s * 0.67, 0.52, -2.2, 0.2, 0.07, 0.08, '#ffb347', { glow: 0.3 });
    far('soft', s * 0.7, 0.72, 2.18, 0.38, 0.17, 0.12, '#d8323a', { glow: 0.45, when: 'brakes' });
    near('soft', s * 0.42, 0.72, 2.19, 0.14, 0.12, 0.1, '#f1f1ea', { glow: 0.05, when: 'back' });
    // Mirrors
    near('soft', s * 1.03, 1.0, -0.62, 0.19, 0.13, 0.09, 'paint');
    near('box', s * 1.03, 1.0, -0.573, 0.14, 0.09, 0.01, GLASS, { glow: 0.15 });
  });
  far('soft', 0, 0.42, -2.19, 1.88, 0.2, 0.18, police ? DARK : TRIM);
  far('soft', 0, 0.42, 2.19, 1.88, 0.2, 0.18, police ? DARK : TRIM);
  far('box', 0, 0.64, -2.215, 0.86, 0.2, 0.03, DARK);
  for (let i = 0; i < 4; i++) near('box', 0, 0.57 + i * 0.047, -2.232, 0.84, 0.014, 0.012, TRIM);
  near('box', 0, 0.55, 2.225, 0.42, 0.15, 0.02, '#f3efe2');
  near('box', 0, 0.55, 2.237, 0.3, 0.05, 0.006, '#2f3b57');
  near('box', 0, 0.42, -2.285, 0.42, 0.13, 0.02, '#f3efe2');

  // Roof and window frames
  const back = van ? 2.12 : 1.62;
  far('soft', 0, roof, (r0 + r1) / 2, 1.54, 0.12, r1 - r0 + 0.12, 'paint');
  near('box', 0, roof - 0.055, (r0 + r1) / 2, 1.3, 0.02, r1 - r0 - 0.1, '#d8cfc4');
  both((s) => {
    post(s * 0.82, 0.9, -0.9, s * 0.69, roof, r0, 0.065, 'paint');
    post(s * 0.86, 0.9, 0.5, s * 0.71, roof, 0.46, 0.055, 'paint');
    post(s * 0.84, 0.92, back, s * 0.7, roof, r1, 0.075, 'paint');
    if (van) post(s * 0.86, 0.9, 1.3, s * 0.71, roof, 1.28, 0.055, 'paint');
  });
  near('soft', 0, roof - 0.09, r0 + 0.1, 1.2, 0.03, 0.18, '#b9afa6'); // sun visors

  // Inside
  far('box', 0, 0.34, 0.2, 1.68, 0.04, 2.3, INSIDE);
  far('box', 0, 0.58, -0.75, 1.7, 0.5, 0.04, INSIDE);
  far('soft', 0, 0.8, -0.74, 1.72, 0.3, 0.44, INSIDE);
  near('soft', -0.38, 0.95, -0.7, 0.46, 0.12, 0.28, DARK);
  near('box', 0, 0.62, -0.4, 0.22, 0.4, 0.42, INSIDE);
  near('box', 0, 0.84, -0.515, 0.24, 0.09, 0.02, DARK);
  near('box', -0.02, 0.85, -0.528, 0.14, 0.035, 0.01, '#ffb347', { glow: 1.1, when: 'dash' });
  for (const x of [-0.09, 0.09]) near('cyl', x, 0.845, -0.52, 0.035, 0.05, 0.035, TRIM, { rx: Math.PI / 2 });
  near('soft', 0.42, 0.8, -0.53, 0.44, 0.14, 0.03, '#38333f'); // glovebox
  both((s) => {
    near('box', s * 0.82, 0.62, 0.25, 0.02, 0.5, 2.1, '#3b343d');
    near('soft', s * 0.8, 0.74, 0.1, 0.07, 0.06, 0.5, CLOTH);
    far('soft', s * 0.39, 0.42, 0.12, 0.52, 0.22, 0.56, CLOTH);
    far('soft', s * 0.39, 0.78, 0.42, 0.5, 0.68, 0.15, CLOTH, { rx: 0.16 });
    near('soft', s * 0.39, 1.16, 0.48, 0.26, 0.17, 0.1, CLOTH, { rx: 0.16 });
  });
  far('soft', 0, 0.42, 1.0, 1.56, 0.22, 0.52, CLOTH);
  far('soft', 0, 0.76, 1.3, 1.56, 0.62, 0.16, CLOTH, { rx: 0.18 });
  near('box', 0, roof - 0.15, r0 + 0.02, 0.018, 0.12, 0.018, DARK);
  near('soft', 0, roof - 0.2, r0 + 0.02, 0.27, 0.075, 0.035, DARK);
  near('box', 0, roof - 0.2, r0 + 0.041, 0.24, 0.055, 0.004, GLASS, { glow: 0.25 });

  if (style === 'taxi') {
    far('soft', 0, roof + 0.13, 0.25, 0.6, 0.18, 0.24, '#ffe9a0', { glow: 0.9 });
    near('box', 0, roof + 0.13, 0.125, 0.36, 0.05, 0.02, DARK);
    near('box', 0, roof + 0.13, 0.375, 0.36, 0.05, 0.02, DARK);
    both((s) => { for (let i = 0; i < 12; i++) near('box', s * 0.958, 0.52 + (i % 2) * 0.07, -0.78 + i * 0.18, 0.012, 0.07, 0.18, DARK); });
  }
  if (police) {
    far('box', 0, roof + 0.09, 0.2, 1.16, 0.05, 0.26, DARK);
    far('soft', -0.32, roof + 0.17, 0.2, 0.46, 0.13, 0.22, '#ff3b45', { glow: 0.5, when: 'red' });
    far('soft', 0.32, roof + 0.17, 0.2, 0.46, 0.13, 0.22, '#3b6bff', { glow: 0.5, when: 'blue' });
    both((s) => {
      near('soft', s * 0.958, 0.62, 0.02, 0.02, 0.2, 0.2, '#ffd34d', { glow: 0.2 });
      near('box', s * 0.36, 0.56, -2.31, 0.06, 0.46, 0.05, DARK);
    });
    for (const y of [0.4, 0.72]) near('box', 0, y, -2.32, 1.1, 0.05, 0.05, DARK);
  }
  if (sport) {
    far('soft', 0, 1.16, 2.0, 1.76, 0.05, 0.34, 'paint');
    both((s) => {
      far('box', s * 0.6, 1.04, 1.98, 0.05, 0.22, 0.14, DARK);
      far('box', s * 0.16, 0.963, -1.4, 0.16, 0.012, 0.9, '#f4efe6');
      far('box', s * 0.16, roof + 0.062, 0.38, 0.16, 0.012, 1.2, '#f4efe6');
      near('cyl', s * 0.5, 0.33, 2.24, 0.1, 0.16, 0.1, TRIM, { rx: Math.PI / 2 });
    });
    far('soft', 0, 0.99, -1.2, 0.5, 0.12, 0.42, DARK);
  }
  if (van) {
    both((s) => { near('box', s * 0.5, roof + 0.09, 0.7, 0.04, 0.05, 2.1, DARK); });
    for (const z of [-0.1, 0.7, 1.5]) near('box', 0, roof + 0.12, z, 1.1, 0.03, 0.05, DARK);
    far('soft', 0, roof + 0.24, 0.75, 0.8, 0.24, 1.1, '#9a5c33'); // somebody's luggage
    near('soft', 0.05, roof + 0.4, 0.5, 0.5, 0.14, 0.4, '#3f7f8a');
  }
  return parts;
}

const tmp = mat();
const cooked = {};
// A beat-up car gets darker, a step at a time.
function paint(color, hp) {
  const k = hp > 66 ? 1 : hp > 33 ? 0.78 : hp > 0 ? 0.55 : 0.32, id = color + k;
  if (!cooked[id]) {
    const n = parseInt(color.slice(1), 16);
    cooked[id] = [16, 8, 0].map((b) => (((n >> b) & 255) / 255) * k + (1 - k) * 0.09);
  }
  return cooked[id];
}

const RING = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  return scale(rotZ(move(mat(), Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0), a), 0.03, 0.085, 0.03);
});
const DICE = [[-0.045, 0.02], [0.03, -0.01]];

// c: { style, color, hp, steer, spin, on, brakes, back, siren, sway, speed }
// `wheels` is where the car sits on the road and `body` is that plus a bit of bounce and lean.
export function drawCar(r, c, wheels, body, t, close) {
  const parts = models[c.style] ||= build(c.style), color = paint(c.color, c.hp);
  const flash = Math.floor(t * 5) % 2;
  for (const p of parts) {
    if (p.near && !close) continue;
    let glow = p.glow;
    if (p.when === 'on') glow = c.hp <= 0 ? 0 : c.on ? 1.6 : 0.25;
    else if (p.when === 'brakes') glow = c.hp <= 0 ? 0.05 : c.brakes ? 2.2 : c.on ? 0.7 : 0.25;
    else if (p.when === 'back') glow = c.back && c.on ? 1.8 : 0.05;
    else if (p.when === 'dash') glow = c.on ? 1.1 : 0;
    else if (p.when === 'red') glow = c.siren ? (flash ? 3 : 0.1) : 0.4;
    else if (p.when === 'blue') glow = c.siren ? (flash ? 0.1 : 3) : 0.4;
    r.add(p.shape, mul(body, p.m, tmp), p.color === 'paint' ? color : p.color, glow);
  }
  // Wheels
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const m = move(copy(wheels), x * 0.85, 0.34, z * CAR.axle);
    if (z < 0) rotY(m, c.steer);
    r.add('cyl', scale(rotZ(copy(m), Math.PI / 2), 0.68, 0.25, 0.68), DARK);
    if (!close) { r.add('cyl', scale(rotZ(m, Math.PI / 2), 0.38, 0.27, 0.38), TRIM); continue; }
    rotX(m, -c.spin);
    r.add('cyl', scale(rotZ(copy(m), Math.PI / 2), 0.42, 0.262, 0.42), '#8f94a3');
    for (let i = 0; i < 3; i++) r.add('box', scale(rotX(copy(m), (i * Math.PI) / 3), 0.275, 0.38, 0.06), TRIM);
  }
  if (!close) return;
  // Steering wheel, gauges and the dice on the mirror
  const w = rotZ(rotX(move(copy(body), -0.38, 0.93, -0.44), -0.45), c.steer * 2.6);
  for (const m of RING) r.add('soft', mul(w, m, tmp), DARK);
  r.add('soft', scale(copy(w), 0.32, 0.045, 0.025), DARK);
  r.add('soft', scale(move(copy(w), 0, -0.07, 0), 0.045, 0.16, 0.025), DARK);
  r.add('soft', scale(copy(w), 0.1, 0.09, 0.04), '#3b343d');
  for (const [x, v, k] of [[-0.47, c.speed / 28, '#59ff8c'], [-0.29, c.hp / 100, c.hp > 35 ? '#ffb347' : '#ff4a4a']]) {
    const g = move(copy(body), x, 0.965, -0.553);
    r.add('cyl', scale(rotX(copy(g), Math.PI / 2), 0.13, 0.012, 0.13), '#0e0e14');
    r.add('box', scale(move(rotZ(move(copy(g), 0, 0, 0.012), 2.1 - Math.min(1, v) * 4.2), 0, 0.025, 0), 0.008, 0.055, 0.006), k, c.on ? 1.6 : 0.1);
  }
  const top = CAR_STYLES[c.style].roof;
  const hang = rotX(rotZ(move(copy(body), 0, top[0] - 0.24, top[1] + 0.06), c.sway[0]), c.sway[1]);
  for (const [x, y] of DICE) {
    r.add('box', scale(move(copy(hang), x * 0.4, -0.05 + y, 0), 0.004, 0.09, 0.004), '#f4efe6');
    r.add('soft', scale(rotY(move(copy(hang), x, -0.12 + y, 0), x * 20), 0.055, 0.055, 0.055), '#ff5c8a', 0.15);
  }
}
