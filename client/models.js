// People and items, built out of simple shapes. Everything faces -z.
import { mat, copy, move, rotX, rotY, rotZ, scale } from './math.js';

// Adds one shape at x,y,z (relative to `m`) with a size, color and optional tilt.
function part(r, m, shape, x, y, z, sx, sy, sz, color, { glow = 0, rx = 0, ry = 0, rz = 0 } = {}) {
  const k = move(copy(m), x, y, z);
  if (ry) rotY(k, ry);
  if (rx) rotX(k, rx);
  if (rz) rotZ(k, rz);
  r.add(shape, scale(k, sx, sy, sz), color, glow);
}

const DARK = '#1b1b21', STEEL = '#8b8f9a';
const LONG = ['gun', 'taser', 'shotgun']; // things you point at people
const POSES_WITH_ITEMS = ['wallet', 'walkie', 'cuffs', 'key', 'paperclip', 'hand', 'coffee', 'hotdog', 'donuts', 'scanner', 'cutters'];

// The origin is where your palm goes.
export function drawItem(r, m, type, { slide = 0, mag = 0, ready = true } = {}) {
  if (type === 'gun') {
    part(r, m, 'box', 0, 0.062, -0.075 + slide, 0.034, 0.042, 0.215, '#30323b');
    part(r, m, 'box', 0, 0.031, -0.068, 0.03, 0.026, 0.19, DARK);
    part(r, m, 'soft', 0, -0.028, 0.012, 0.034, 0.12, 0.052, '#25252c', { rx: 0.2 });
    part(r, m, 'box', 0, -0.03 - mag, 0.014, 0.022, 0.105, 0.034, STEEL, { rx: 0.2 });
    part(r, m, 'box', 0, -0.006, -0.062, 0.009, 0.007, 0.055, DARK);
    part(r, m, 'box', 0, 0.01, -0.089, 0.009, 0.036, 0.007, DARK);
    part(r, m, 'box', 0, 0.088, -0.172 + slide, 0.005, 0.011, 0.01, '#ff7a45', { glow: 0.8 });
    for (const x of [-0.009, 0.009]) part(r, m, 'box', x, 0.088, 0.022 + slide, 0.007, 0.011, 0.01, DARK);
    part(r, m, 'cyl', 0, 0.062, -0.184, 0.018, 0.01, 0.018, '#08080a', { rx: Math.PI / 2 });
  } else if (type === 'shotgun') {
    const wood = '#7a4a28', pump = slide * 1.6;
    part(r, m, 'box', 0, 0.045, -0.06, 0.036, 0.066, 0.24, '#30323b');
    part(r, m, 'box', 0.0185, 0.056, -0.05, 0.002, 0.022, 0.07, '#16161b');
    for (const [y, z, long, thick] of [[0.064, -0.42, 0.52, 0.025], [0.034, -0.385, 0.42, 0.023]]) part(r, m, 'cyl', 0, y, z, thick, long, thick, '#25262e', { rx: Math.PI / 2 });
    part(r, m, 'cyl', 0, 0.064, -0.682, 0.018, 0.006, 0.018, '#08080a', { rx: Math.PI / 2 });
    part(r, m, 'soft', 0, 0.034, -0.33 + pump, 0.05, 0.05, 0.15, wood);
    for (let i = 0; i < 4; i++) part(r, m, 'box', 0, 0.034, -0.375 + i * 0.03 + pump, 0.052, 0.044, 0.004, '#5b3519');
    part(r, m, 'box', 0, 0.082, -0.67, 0.006, 0.01, 0.01, '#ff7a45', { glow: 0.8 });
    part(r, m, 'soft', 0, -0.02, 0.03, 0.036, 0.11, 0.055, wood, { rx: 0.5 });
    part(r, m, 'soft', 0, 0.0, 0.16, 0.038, 0.075, 0.24, wood, { rx: 0.2 });
    part(r, m, 'box', 0, -0.028, 0.272, 0.036, 0.1, 0.014, '#1b1b21', { rx: 0.2 });
    part(r, m, 'box', 0, 0.0, -0.03, 0.008, 0.007, 0.06, DARK);
    if (mag > 0.01) part(r, m, 'cyl', 0, 0.0 - mag * 0.4, -0.08, 0.02, 0.06, 0.02, '#c4303b', { rx: Math.PI / 2 });
  } else if (type === 'cash') {
    part(r, m, 'box', 0, 0.045, -0.02, 0.066, 0.13, 0.03, '#7fb069');
    part(r, m, 'box', 0, 0.045, -0.0365, 0.05, 0.112, 0.003, '#a5cf8c');
    part(r, m, 'cyl', 0, 0.045, -0.038, 0.034, 0.004, 0.034, '#5e8f4c', { rx: Math.PI / 2 });
    part(r, m, 'box', 0, 0.045, -0.02, 0.07, 0.024, 0.034, '#f1ead8');
  } else if (type === 'coffee') {
    part(r, m, 'cyl', 0, 0.04, -0.025, 0.066, 0.12, 0.066, '#f7f3e8');
    part(r, m, 'cyl', 0, 0.036, -0.025, 0.07, 0.05, 0.07, '#9a6b42');
    part(r, m, 'cyl', 0, 0.106, -0.025, 0.074, 0.016, 0.074, '#33241d');
    part(r, m, 'cyl', 0.012, 0.117, -0.045, 0.014, 0.008, 0.014, '#1b1310');
  } else if (type === 'hotdog') {
    for (const s of [-1, 1]) part(r, m, 'soft', s * 0.026, 0.055, -0.03, 0.034, 0.17, 0.05, '#e0aa62', { rz: s * 0.04 });
    part(r, m, 'soft', 0, 0.055, -0.03, 0.036, 0.2, 0.066, '#b5482f');
    // Mustard, on the side you see and the side everybody else sees
    for (let i = 0; i < 14; i++) part(r, m, 'soft', (i % 2 ? 1 : -1) * 0.007, -0.014 + (i >> 1) * 0.023 + (i % 2) * 0.011, i % 4 < 2 ? -0.063 : 0.003, 0.02, 0.011, 0.008, '#ffd02e', { rz: (i % 2 ? 1 : -1) * 0.7, glow: 0.1 });
  } else if (type === 'donuts') {
    part(r, m, 'box', 0, 0.055, -0.1, 0.24, 0.07, 0.18, '#ff9fc4');
    part(r, m, 'box', 0, 0.092, -0.1, 0.244, 0.006, 0.184, '#ffc3da');
    part(r, m, 'box', 0, 0.0955, -0.1, 0.13, 0.002, 0.07, '#fff4e2');
    part(r, m, 'cyl', 0, 0.097, -0.1, 0.05, 0.003, 0.05, '#ff7fae');
    part(r, m, 'cyl', 0, 0.099, -0.1, 0.018, 0.003, 0.018, '#fff4e2');
  } else if (type === 'scanner') {
    part(r, m, 'soft', 0, 0.05, -0.012, 0.085, 0.13, 0.04, '#2b3040');
    part(r, m, 'box', 0, 0.076, 0.009, 0.062, 0.05, 0.004, '#0d2b1c');
    for (const [x, y] of [[-0.016, 0.084], [0.018, 0.072], [0.004, 0.09]]) part(r, m, 'box', x, y, 0.012, 0.007, 0.007, 0.002, '#3dff86', { glow: 0.55 });
    for (const [x, c] of [[-0.02, '#ff5a4f'], [0, '#ffc94d'], [0.02, '#63d471']]) part(r, m, 'cyl', x, 0.028, 0.009, 0.013, 0.006, 0.013, c, { rx: Math.PI / 2, glow: 0.4 });
    part(r, m, 'cyl', -0.03, 0.15, -0.012, 0.007, 0.09, 0.007, STEEL);
  } else if (type === 'cutters') {
    for (const s of [-1, 1]) {
      part(r, m, 'soft', s * 0.022, -0.005, -0.03, 0.02, 0.2, 0.022, '#d8472f', { rz: s * -0.1 });
      part(r, m, 'box', s * 0.012, 0.125, -0.03, 0.013, 0.08, 0.016, STEEL, { rz: s * 0.08 });
      part(r, m, 'soft', s * 0.014, 0.185, -0.03, 0.02, 0.06, 0.018, '#3a3d48', { rz: s * 0.28 });
    }
    part(r, m, 'cyl', 0, 0.115, -0.03, 0.022, 0.026, 0.022, '#c3c8d4', { rx: Math.PI / 2 });
  } else if (type === 'taser') {
    part(r, m, 'soft', 0, 0.05, -0.06, 0.046, 0.066, 0.2, '#f2c521');
    part(r, m, 'box', 0, 0.05, -0.165, 0.042, 0.052, 0.03, DARK);
    part(r, m, 'soft', 0, -0.028, 0.012, 0.036, 0.12, 0.052, '#22222a', { rx: 0.2 });
    part(r, m, 'box', 0, 0.086, 0.01, 0.018, 0.012, 0.03, ready ? '#59ff8c' : '#ff4a4a', { glow: 1.4 });
    for (const x of [-0.011, 0.011]) part(r, m, 'box', x, 0.05, -0.183, 0.005, 0.005, 0.014, '#9fe8ff', { glow: ready ? 1.2 : 0.1 });
  } else if (type === 'wallet') {
    part(r, m, 'soft', 0, 0.03, -0.02, 0.12, 0.088, 0.022, '#6b3f22');
    part(r, m, 'box', 0, 0.072, -0.02, 0.1, 0.03, 0.007, '#7fb069');
    part(r, m, 'box', 0.018, 0.066, -0.027, 0.066, 0.034, 0.004, '#4f7fd6');
    part(r, m, 'box', 0, 0.03, 0.0, 0.1, 0.004, 0.006, '#4a2a16');
  } else if (type === 'walkie') {
    part(r, m, 'soft', 0, 0.045, -0.01, 0.06, 0.16, 0.042, '#24262d');
    part(r, m, 'cyl', 0.02, 0.165, -0.01, 0.012, 0.12, 0.012, DARK);
    part(r, m, 'box', 0, 0.075, 0.012, 0.038, 0.03, 0.006, '#ffb347', { glow: 0.9 });
    for (let i = 0; i < 3; i++) part(r, m, 'box', 0, 0.035 - i * 0.014, 0.012, 0.036, 0.005, 0.006, '#4a4d58');
  } else if (type === 'torch') {
    part(r, m, 'cyl', 0, 0.03, -0.06, 0.042, 0.2, 0.042, '#24262d', { rx: Math.PI / 2 });
    part(r, m, 'cyl', 0, 0.03, -0.175, 0.066, 0.05, 0.066, '#3a3d48', { rx: Math.PI / 2 });
    part(r, m, 'cyl', 0, 0.03, -0.203, 0.056, 0.008, 0.056, '#fff6d8', { rx: Math.PI / 2, glow: 2.5 });
  } else if (type === 'key') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      part(r, m, 'soft', Math.cos(a) * 0.022, 0.03 + Math.sin(a) * 0.022, -0.02, 0.01, 0.015, 0.01, '#ffd34d', { rz: a, glow: 0.2 });
    }
    part(r, m, 'box', 0, 0.082, -0.02, 0.009, 0.066, 0.008, '#ffd34d', { glow: 0.2 });
    part(r, m, 'box', 0.012, 0.108, -0.02, 0.02, 0.01, 0.008, '#ffd34d', { glow: 0.2 });
  } else if (type === 'paperclip') {
    for (const [x, y, w, h] of [[-0.014, 0.05, 0.005, 0.09], [0.014, 0.05, 0.005, 0.09], [0, 0.095, 0.03, 0.005], [0, 0.005, 0.03, 0.005], [0.004, 0.045, 0.005, 0.06]]) {
      part(r, m, 'box', x, y, -0.02, w, h, 0.005, '#dfe4ee', { glow: 0.2 });
    }
  } else if (type === 'hand') {
    part(r, m, 'soft', 0, 0.05, -0.02, 0.085, 0.095, 0.045, '#e0ac7e');
    for (let f = 0; f < 4; f++) part(r, m, 'soft', -0.03 + f * 0.02, 0.12, -0.02, 0.018, 0.07, 0.022, '#e0ac7e');
    part(r, m, 'soft', 0.05, 0.06, -0.02, 0.022, 0.065, 0.025, '#e0ac7e', { rz: -0.5 });
    part(r, m, 'soft', 0, -0.005, -0.02, 0.06, 0.03, 0.042, '#b3202c');
  } else if (type === 'cuffs') {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        part(r, m, 'soft', s * 0.052 + Math.cos(a) * 0.035, 0.035 + Math.sin(a) * 0.035, -0.03, 0.013, 0.022, 0.014, '#c3c8d4', { rz: a });
      }
    }
    part(r, m, 'soft', 0, 0.035, -0.03, 0.034, 0.012, 0.012, STEEL);
  }
}

// A police uniform on a hanger, facing -z. The origin is the middle of the shirt.
export function drawUniform(r, m, { shirt, pants }) {
  part(r, m, 'box', 0, 0.33, 0, 0.018, 0.12, 0.018, STEEL);
  part(r, m, 'soft', 0, 0.27, 0, 0.44, 0.04, 0.04, '#6b4329');
  for (const s of [-1, 1]) {
    part(r, m, 'soft', s * 0.095, -0.55, 0.02, 0.175, 0.68, 0.1, pants);
    part(r, m, 'soft', s * 0.25, -0.04, 0, 0.13, 0.52, 0.12, shirt, { rz: s * 0.13 });
  }
  part(r, m, 'soft', 0, 0, 0, 0.45, 0.58, 0.15, shirt);
  part(r, m, 'box', 0, 0.02, -0.074, 0.045, 0.36, 0.02, '#121829');
  part(r, m, 'soft', -0.11, 0.12, -0.075, 0.06, 0.075, 0.02, '#ffd34d', { glow: 0.3 });
  part(r, m, 'box', 0, -0.26, 0, 0.36, 0.045, 0.14, '#1c1715');
  part(r, m, 'box', 0, -0.26, -0.075, 0.05, 0.036, 0.02, '#c9a54a');
  const hat = move(copy(m), 0, 0.42, -0.03);
  part(r, hat, 'cyl', 0, 0, 0, 0.285, 0.07, 0.3, '#141a2c');
  part(r, hat, 'soft', 0, 0.057, 0, 0.36, 0.08, 0.37, '#22315c');
  part(r, hat, 'soft', 0, -0.025, -0.165, 0.23, 0.022, 0.13, '#0d0f16');
  part(r, hat, 'soft', 0, 0.04, -0.17, 0.055, 0.06, 0.03, '#ffd34d', { glow: 0.3 });
}

// p: { x, y, z, yaw, pitch, speed, walk (step cycle), pose, crouch, look, t, id }
// In a car it also has: base (where the seat is), turn (which way they look, compared to the car),
// wheel (how far the steering wheel is turned, only for the driver)
export function drawPerson(r, p) {
  const L = p.look, W = L.wide, sleeps = p.pose === 'sleep', down = p.pose === 'dead' || p.pose === 'stun' || sleeps, sits = !!p.base;
  const shake = p.pose === 'stun' ? 1 : 0;
  const wob = (k) => Math.sin(p.t * 47 + k * 2.1) * 0.16 * shake;
  const root = sits ? copy(p.base) : rotY(move(mat(), p.x, p.y, p.z), p.yaw);
  scale(root, L.size, L.size, L.size);
  const fall = sleeps ? 1 : down && !sits ? Math.min(1, p.downFor / 0.28) : 0;
  if (fall) {
    move(root, wob(0) * 0.12, 0.17 * fall, 0);
    rotX(root, (Math.PI / 2) * fall);
    move(root, 0, -0.85 * fall, 0);
  }
  const run = Math.min(1, p.speed / 5), go = Math.min(1, p.speed / 1.2);
  const stride = go * (0.42 + run * 0.5);
  const s = Math.sin(p.walk), low = p.crouch && !down ? 0.42 : 0;
  const bob = Math.abs(Math.cos(p.walk)) * 0.045 * go - low;
  const lean = sits ? (p.pose === 'dead' ? -0.5 : 0.1) : down ? 0 : -run * 0.16 - low * 0.5;

  // Legs
  for (const side of [-1, 1]) {
    const swing = sits ? 1.52 : side * s * stride + low * 2.1 + wob(side);
    const bend = sits ? 0.62 : Math.max(0, -side * Math.cos(p.walk)) * stride * 1.3 + low * 4.1 + 0.05 + Math.abs(wob(side + 3));
    const leg = rotX(move(copy(root), side * 0.095 * W, 0.87 + bob, 0), swing);
    part(r, leg, 'soft', 0, -0.2, 0, 0.165 * W, 0.5, 0.19, L.pants);
    rotX(move(leg, 0, -0.41, 0), -bend);
    part(r, leg, 'soft', 0, -0.18, 0, 0.135, 0.44, 0.15, L.pants);
    rotX(move(leg, 0, -0.4, 0), bend - swing);
    part(r, leg, 'soft', 0, -0.015, -0.055, 0.125, 0.11, 0.29, '#1f1b1c');
  }

  const aiming = LONG.includes(p.pose);
  const twist = !sits || down ? 0 : aiming ? Math.max(-2.2, Math.min(2.2, p.turn)) : Math.max(-1, Math.min(1, p.turn)) * 0.2;
  const up = rotX(rotY(move(copy(root), 0, 0.87 + bob, 0), twist), lean);
  // Body
  part(r, up, 'soft', 0, 0.02, 0, 0.36 * W, 0.24, 0.25 * W, L.pants);
  part(r, up, 'box', 0, 0.115, 0, 0.35 * W, 0.045, 0.235 * W, '#1c1715');
  part(r, up, 'box', 0, 0.115, -0.12 * W, 0.05, 0.036, 0.02, '#c9a54a');
  part(r, up, 'soft', 0, 0.35, 0, 0.42 * W, 0.56, 0.265 * W, L.shirt);
  if (!p.headless) part(r, up, 'cyl', 0, 0.63, 0, 0.11, 0.12, 0.11, L.skin);
  if (L.style === 'police') {
    part(r, up, 'soft', -0.1, 0.47, -0.125 * W, 0.055, 0.07, 0.02, '#ffd34d', { glow: 0.25 });
    part(r, up, 'box', 0, 0.42, -0.128 * W, 0.045, 0.3, 0.02, '#121829');
  } else if (L.style === 'dale') {
    part(r, up, 'soft', 0, 0.22, -0.05, 0.4 * W, 0.62, 0.22 * W, '#e6e0d2');
  } else {
    part(r, up, 'box', 0, 0.6, -0.055, 0.1, 0.03, 0.06, '#efe9dd');
  }
  if (L.vest) {
    part(r, up, 'soft', 0, 0.35, 0, 0.455 * W, 0.44, 0.305 * W, '#23252e');
    for (const s of [-1, 1]) { part(r, up, 'box', s * 0.12 * W, 0.58, 0, 0.055, 0.06, 0.2 * W, '#23252e'); part(r, up, 'box', s * 0.1 * W, 0.24, -0.152 * W, 0.11, 0.085, 0.03, '#343745'); }
    part(r, up, 'box', 0, 0.45, -0.154 * W, 0.2 * W, 0.05, 0.012, '#e9edf5');
  }

  if (!p.headless) drawHead(r, p, up, down, lean, wob, sits && !down ? Math.max(-1.3, Math.min(1.3, p.turn - twist)) : 0);
  drawArms(r, p, up, { down, lean, s, stride, run, wob, sits, aiming });
}

function drawHead(r, p, up, down, lean, wob, turn) {
  const L = p.look, scared = ['flee', 'stun', 'call', 'up'].includes(p.pose);
  const head = rotY(move(copy(up), 0, 0.77, -0.005), turn);
  rotX(head, down ? (p.base ? -0.5 : 0) : (p.pitch || 0) * 0.6 - lean);
  rotZ(head, wob(5));
  part(r, head, 'soft', 0, 0, 0, 0.265, 0.31, 0.275, L.skin);
  part(r, head, 'soft', 0, -0.022, -0.142, 0.042, 0.062, 0.05, L.skin);
  for (const side of [-1, 1]) {
    part(r, head, 'soft', side * 0.136, -0.01, 0.01, 0.035, 0.075, 0.055, L.skin);
    if (p.pose === 'dead') {
      for (const a of [-0.8, 0.8]) part(r, head, 'box', side * 0.058, 0.03, -0.138, 0.052, 0.012, 0.012, DARK, { rz: a });
      continue;
    }
    const big = scared ? 1.35 : 1, blink = p.pose === 'sleep' || ((p.t * 0.7 + p.id * 0.37) % 3 < 0.09 && !scared);
    part(r, head, 'sphere', side * 0.058, 0.03, -0.122, 0.062 * big, blink ? 0.01 : 0.066 * big, 0.04, '#f7f5ef');
    if (!blink) part(r, head, 'sphere', side * 0.056, 0.028, -0.141, 0.025, 0.028, 0.014, '#17130f');
    part(r, head, 'soft', side * 0.058, 0.085 + (scared ? 0.02 : 0), -0.132, 0.068, 0.017, 0.03,
      L.style === 'bald' ? '#5a3a22' : L.hair, { rz: side * (scared ? -0.3 : 0.1) });
  }
  if (scared) part(r, head, 'sphere', 0, -0.088, -0.128, 0.06, 0.075, 0.03, '#4a1518');
  else if (p.pose === 'sleep') { const s = 0.7 + Math.sin(p.t * 1.6 + p.id) * 0.4; part(r, head, 'sphere', 0, -0.088, -0.128, 0.05, 0.05 * s, 0.03, '#4a1518'); }
  else part(r, head, 'soft', 0, -0.088, -0.133, 0.085, 0.016, 0.02, '#7c3b35');
  hat(r, head, L);
}

// `lift` swings the whole arm forward, `bend` folds the elbow.
function drawArms(r, p, up, { down, lean, s, stride, run, wob, sits, aiming }) {
  const L = p.look, W = L.wide, pitch = p.pitch || 0, breathe = Math.sin(p.t * 1.7 + p.id) * 0.03;
  for (const side of p.hideArms ? [] : [-1, 1]) {
    let lift = -side * s * stride * 0.9 + breathe, bend = 0.25 + run * 1.1, out = side * 0.1, inward = 0, item = null;
    if (sits && p.seat === 0 && !down && !(p.pose === 'call' && side > 0)) {
      // Hands on the wheel
      lift = 1.33 - lean + side * Math.sin(p.wheel || 0) * 0.2; bend = 0.34; out = 0; inward = side * 0.12 + Math.cos(p.wheel || 0) * side * 0.02;
    } else if (aiming) {
      lift = Math.PI / 2 - 0.06 + pitch - lean; bend = 0.05; out = 0; inward = side > 0 ? 0.18 : -0.48;
      if (side > 0) item = p.pose;
    } else if (p.pose === 'cuffed') {
      lift = -0.6; bend = 0.3; out = -side * 0.22;
    } else if (side > 0 && POSES_WITH_ITEMS.includes(p.pose)) {
      lift = 0.45; bend = 1.25; item = p.pose;
    } else if (p.pose === 'call' && side > 0) {
      lift = 0.85; bend = 2.15; out = 0.5; item = 'walkie';
    } else if (p.pose === 'up') {
      lift = 2.75 + Math.sin(p.t * 21 + side) * 0.04; bend = 0.35; out = side * 0.24;
    } else if (p.pose === 'flee' && !sits) {
      lift = 2.7 + Math.sin(p.walk * 1.3 + side) * 0.35; bend = 0.3; out = side * 0.3;
    } else if (sits) {
      lift = down ? 0.5 + wob(side) : 0.62; bend = down ? 0.3 : 1.05; out = side * 0.04; inward = side * 0.2;
    } else if (p.pose === 'sleep') {
      // One hand on your belly, one hanging off the bed
      lift = side < 0 ? 0.12 : 0.05; bend = side < 0 ? 1.5 : 0.2; out = side * 0.22; inward = side < 0 ? -1.3 : 0;
    } else if (p.torch && side < 0) {
      lift = 0.75 - lean; bend = 0.75; item = 'torch';
    } else if (down) {
      lift = wob(side + 7) * 2; bend = 0.3 + wob(side); out = side * 0.75;
    }
    const arm = move(copy(up), side * 0.232 * W, 0.53, 0);
    rotZ(arm, out);
    rotY(arm, inward);
    rotX(arm, lift);
    part(r, arm, 'soft', 0, -0.13, 0, 0.125, 0.33, 0.135, L.shirt);
    rotX(move(arm, 0, -0.27, 0), bend);
    part(r, arm, 'soft', 0, -0.12, 0, 0.088, 0.29, 0.095, L.style === 'police' ? L.shirt : L.skin);
    if (side < 0 && p.flags & 4) part(r, arm, 'soft', 0, -0.255, 0, 0.082, 0.04, 0.09, '#b3202c');
    else part(r, arm, 'soft', 0, -0.275, 0, 0.088, 0.1, 0.1, L.skin);
    if ((p.flags & 3) === 2 || ((p.flags & 3) === 1 && side < 0)) part(r, arm, 'cyl', 0, -0.225, 0, 0.115, 0.028, 0.12, '#d3d8e4', { glow: 0.15 });
    if (item) {
      const hand = rotX(move(copy(arm), 0, -0.3, -0.02), -Math.PI / 2);
      if (!LONG.includes(item)) rotX(hand, item === 'donuts' ? 0.15 : 0.5);
      drawItem(r, hand, item);
    }
  }
}

function hat(r, m, L) {
  const h = L.hair;
  const cap = () => part(r, m, 'soft', 0, 0.098, 0.03, 0.29, 0.17, 0.275, h);
  if (L.style === 'short') { cap(); part(r, m, 'soft', 0, 0.02, 0.105, 0.27, 0.2, 0.1, h); }
  if (L.style === 'long') { cap(); part(r, m, 'soft', 0, -0.07, 0.115, 0.29, 0.42, 0.11, h); }
  if (L.style === 'bun') { cap(); part(r, m, 'sphere', 0, 0.2, 0.08, 0.14, 0.14, 0.14, h); }
  if (L.style === 'mohawk') part(r, m, 'soft', 0, 0.17, 0.02, 0.055, 0.2, 0.3, h);
  if (L.style === 'afro') { part(r, m, 'sphere', 0, 0.13, 0.06, 0.5, 0.44, 0.46, h); part(r, m, 'soft', 0, 0.115, -0.115, 0.27, 0.05, 0.05, '#ff7a45'); }
  if (L.style === 'clown') {
    for (const s of [-1, 1]) for (const [y, z, big] of [[0.07, 0.03, 0.2], [-0.03, 0.07, 0.16], [0.13, 0.08, 0.16]]) part(r, m, 'sphere', s * 0.17, y, z, big, big, big, h);
    part(r, m, 'sphere', 0, -0.022, -0.17, 0.066, 0.066, 0.066, '#ff3b3b', { glow: 0.2 });
  }
  if (L.style === 'cap') {
    part(r, m, 'soft', 0, 0.115, 0.01, 0.295, 0.15, 0.3, L.pants);
    part(r, m, 'soft', 0, 0.075, -0.19, 0.22, 0.025, 0.17, L.pants);
  }
  if (L.style === 'police') {
    part(r, m, 'cyl', 0, 0.115, 0.005, 0.285, 0.07, 0.3, '#141a2c');
    part(r, m, 'soft', 0, 0.172, 0, 0.36, 0.08, 0.37, '#22315c');
    part(r, m, 'soft', 0, 0.09, -0.165, 0.23, 0.022, 0.13, '#0d0f16');
    part(r, m, 'soft', 0, 0.155, -0.17, 0.055, 0.06, 0.03, '#ffd34d', { glow: 0.3 });
  }
  if (L.style === 'dale') {
    part(r, m, 'soft', 0, 0.0, 0.075, 0.292, 0.17, 0.17, h);
    part(r, m, 'soft', 0, -0.12, -0.085, 0.22, 0.15, 0.16, h);
    part(r, m, 'soft', 0, -0.058, -0.148, 0.13, 0.03, 0.035, h);
  }
}

// What you see of yourself: your right arm (and left, on guns) and whatever you're holding.
export function drawHands(r, camera, v) {
  const m = copy(camera);
  const aiming = LONG.includes(v.item), long = v.item === 'shotgun';
  const a = v.ads;
  move(m, 0.17 * (1 - a) + v.swayX, -0.15 * (1 - a) - (long ? 0.097 : 0.0915) * a + v.swayY - v.lower * 0.35, -0.42 + 0.02 * a + v.kick * 0.07);
  rotX(m, v.kick * 0.22 - v.lower * 0.9 + (v.reload > 0 ? Math.sin(v.reload * Math.PI) * 0.45 : 0));
  rotZ(m, v.reload > 0 ? Math.sin(v.reload * Math.PI) * 0.5 : 0);
  if (!v.item) move(m, 0.07, -0.13, 0.08);
  else if (!aiming) { move(m, -0.03 + (v.use || 0) * -0.1, -0.02 + (v.use || 0) * 0.07, (v.use || 0) * 0.16); rotX(m, 0.15 + (v.use || 0) * 0.5); rotY(m, 0.15); }
  const sleeve = v.look.shirt, skin = v.look.skin;
  const drop = v.reload > 0.12 && v.reload < 0.72 ? (v.reload < 0.42 ? (v.reload - 0.12) / 0.3 : (0.72 - v.reload) / 0.3) : 0;
  if (v.item) drawItem(r, m, v.item, { slide: v.kick * 0.045, mag: drop * 0.24, ready: v.ready });
  part(r, m, 'soft', 0.004, -0.035, 0.03, 0.062, 0.09, 0.078, skin);
  if (aiming) {
    for (let i = 0; i < 3; i++) part(r, m, 'soft', -0.003, -0.012 - i * 0.021, -0.016 + i * 0.005, 0.055, 0.021, 0.034, skin);
    part(r, m, 'soft', -0.02, 0.012, -0.012, 0.018, 0.022, 0.066, skin);
  } else if (v.item) part(r, m, 'soft', -0.022, 0.02, 0.016, 0.022, 0.066, 0.026, skin);
  const arm = rotX(rotY(move(copy(m), 0.01, -0.06, 0.08), 0.16), 0.5);
  part(r, arm, 'soft', 0, 0, 0.1, 0.07, 0.075, 0.26, skin);
  part(r, arm, 'soft', 0, 0, 0.31, 0.11, 0.115, 0.32, sleeve);
  if (aiming && !v.lost) {
    const l = long ? move(copy(m), -0.006, -0.012 - drop * 0.12, -0.33 + v.kick * 0.07 + drop * 0.22) : move(copy(m), -0.02 - drop * 0.02, -0.055 - drop * 0.24, -0.002);
    part(r, l, 'soft', -0.012, 0, 0, 0.06, 0.075, 0.075, skin);
    const la = rotX(rotY(move(l, -0.03, -0.02, 0.04), -0.5), 0.5);
    part(r, la, 'soft', 0, 0, 0.11, 0.068, 0.072, 0.26, skin);
    part(r, la, 'soft', 0, 0, 0.32, 0.108, 0.112, 0.32, sleeve);
  }
}
