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

// Deterministic 0..1 hash from person id + salt so townsfolk look varied and identical for everyone.
function pick(id, salt) {
  let h = Math.imul(((id || 0) ^ (salt * 0x45d9f3b)) >>> 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x165667b1);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const tinted = {};
function tint(hex, k) {
  if (typeof hex !== 'string' || hex[0] !== '#' || hex.length !== 7) return hex;
  const key = hex + k;
  if (!tinted[key]) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
    tinted[key] = '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
  }
  return tinted[key];
}

const SHOE_COLORS = ['#222026', '#4a3123', '#27364f', '#34363e', '#69342b'];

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
  // Hanger hook & wooden bar
  part(r, m, 'torus', 0, 0.36, 0, 0.06, 0.06, 0.04, STEEL);
  part(r, m, 'cyl', 0, 0.31, 0, 0.016, 0.06, 0.016, STEEL);
  part(r, m, 'soft', 0, 0.27, 0, 0.46, 0.036, 0.038, '#7a4d2f');
  for (const s of [-1, 1]) {
    part(r, m, 'limb', s * 0.095, -0.55, 0.02, 0.17, 0.68, 0.11, pants);
    part(r, m, 'limb', s * 0.24, -0.04, 0, 0.125, 0.52, 0.12, shirt, { rz: s * 0.13 });
    part(r, m, 'box', s * 0.17, 0.25, 0, 0.08, 0.024, 0.045, '#18223d', { rz: s * -0.1 }); // epaulets
  }
  part(r, m, 'torso', 0, 0, 0, 0.45, 0.58, 0.17, shirt);
  // Collar, tie, badge, chest pockets
  for (const s of [-1, 1]) {
    part(r, m, 'wedge', s * 0.055, 0.24, -0.078, 0.07, 0.06, 0.024, tint(shirt, 1.15), { rz: s * -0.35, rx: 0.2 });
    part(r, m, 'box', s * 0.11, 0.09, -0.082, 0.085, 0.085, 0.016, tint(shirt, 0.85));
  }
  part(r, m, 'box', 0, 0.04, -0.082, 0.04, 0.34, 0.018, '#121829');
  part(r, m, 'wedge', 0, -0.145, -0.082, 0.042, 0.05, 0.018, '#121829', { rx: Math.PI });
  part(r, m, 'soft', -0.11, 0.12, -0.09, 0.055, 0.068, 0.018, '#ffd34d', { glow: 0.3 });
  part(r, m, 'soft', 0, -0.25, 0, 0.37, 0.05, 0.16, '#1c1715');
  part(r, m, 'box', 0, -0.25, -0.082, 0.055, 0.042, 0.022, '#d4af4a');
  const hat = move(copy(m), 0, 0.42, -0.03);
  part(r, hat, 'cyl', 0, 0, 0, 0.275, 0.065, 0.285, '#141a2c');
  part(r, hat, 'peaked', 0, 0.065, 0, 0.36, 0.105, 0.37, '#22315c');
  part(r, hat, 'visor', 0, -0.018, -0.155, 0.24, 0.026, 0.14, '#0d0f16', { rx: 0.16 });
  part(r, hat, 'box', 0, 0.01, -0.145, 0.22, 0.012, 0.014, '#d4af4a');
  part(r, hat, 'soft', 0, 0.055, -0.165, 0.054, 0.062, 0.026, '#ffd34d', { glow: 0.3 });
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
  const civ = L.style !== 'police' && L.style !== 'dale' && !L.vest;
  const shoeCol = L.style === 'police' ? '#17171c' : L.style === 'clown' ? '#d83838' : SHOE_COLORS[Math.floor(pick(p.id, 11) * SHOE_COLORS.length)];
  const soleCol = L.style === 'police' ? '#2c2d36' : '#e9e5dc';
  const pantsDark = tint(L.pants, 0.84);

  // Legs
  for (const side of [-1, 1]) {
    const swing = sits ? 1.52 : side * s * stride + low * 2.1 + wob(side);
    const bend = sits ? 0.62 : Math.max(0, -side * Math.cos(p.walk)) * stride * 1.3 + low * 4.1 + 0.05 + Math.abs(wob(side + 3));
    const leg = rotX(move(copy(root), side * 0.098 * W, 0.87 + bob, 0), swing);
    part(r, leg, 'limb', 0, -0.2, 0, 0.175 * W, 0.49, 0.195, L.pants);
    rotX(move(leg, 0, -0.41, 0), -bend);
    part(r, leg, 'limb', 0, -0.18, 0, 0.142, 0.44, 0.155, L.pants);
    part(r, leg, 'cyl', 0, -0.355, 0, 0.125, 0.035, 0.135, pantsDark); // pant cuff
    rotX(move(leg, 0, -0.4, 0), bend - swing);
    part(r, leg, 'shoe', 0, -0.005, -0.052, 0.13, 0.105, 0.285, shoeCol);
    part(r, leg, 'soft', 0, -0.05, -0.052, 0.134, 0.028, 0.292, soleCol); // chunky sole
  }

  const aiming = LONG.includes(p.pose);
  const twist = !sits || down ? 0 : aiming ? Math.max(-2.2, Math.min(2.2, p.turn)) : Math.max(-1, Math.min(1, p.turn)) * 0.2;
  const up = rotX(rotY(move(copy(root), 0, 0.87 + bob, 0), twist), lean);
  const shirtDark = tint(L.shirt, 0.82);
  const shirtLight = tint(L.shirt, 1.14);
  const jacket = civ && pick(p.id, 23) < 0.32;
  const hoodie = civ && !jacket && pick(p.id, 29) < 0.28;

  // Body
  part(r, up, 'pelvis', 0, 0.025, 0, 0.365 * W, 0.24, 0.255 * W, L.pants);
  part(r, up, 'soft', 0, 0.115, 0, 0.355 * W, 0.052, 0.245 * W, '#1e1918'); // belt
  part(r, up, 'box', 0, 0.115, -0.124 * W, 0.058, 0.044, 0.022, '#d4af4a'); // buckle
  part(r, up, 'torso', 0, 0.355, 0, 0.44 * W, 0.56, 0.28 * W, L.shirt);
  if (!p.headless) part(r, up, 'cyl', 0, 0.63, 0, 0.112, 0.13, 0.112, L.skin);

  if (L.style === 'police') {
    // Police uniform details: collar, tie, badge, chest pockets, epaulets, utility pouches
    for (const side of [-1, 1]) {
      part(r, up, 'wedge', side * 0.062, 0.59, -0.11 * W, 0.072, 0.056, 0.028, shirtLight, { rz: side * -0.35, rx: 0.25 });
      part(r, up, 'box', side * 0.105 * W, 0.44, -0.134 * W, 0.082, 0.075, 0.018, shirtDark);
      part(r, up, 'box', side * 0.17 * W, 0.595, 0, 0.085, 0.024, 0.055, '#18223d', { rz: side * -0.14 });
      part(r, up, 'soft', side * 0.155 * W, 0.115, -0.05 * W, 0.06, 0.07, 0.065, '#16161c'); // belt pouches
    }
    part(r, up, 'box', 0, 0.43, -0.136 * W, 0.042, 0.29, 0.018, '#121829');
    part(r, up, 'wedge', 0, 0.27, -0.134 * W, 0.044, 0.052, 0.018, '#121829', { rx: Math.PI });
    part(r, up, 'soft', -0.105 * W, 0.465, -0.143 * W, 0.054, 0.068, 0.02, '#ffd34d', { glow: 0.28 });
  } else if (L.style === 'dale') {
    // Dale's bartender apron + neck strap + front pocket
    part(r, up, 'torso', 0, 0.24, -0.055, 0.415 * W, 0.62, 0.22 * W, '#ece6d8');
    part(r, up, 'soft', 0, 0.21, -0.172, 0.23 * W, 0.13, 0.025, '#dcd5c5');
    part(r, up, 'cyl', 0, 0.59, -0.01, 0.16, 0.032, 0.16, '#ece6d8');
  } else if (L.style === 'clown') {
    // Colorful clown bow-tie & pom-pom buttons
    for (const side of [-1, 1]) part(r, up, 'wedge', side * 0.055, 0.57, -0.132 * W, 0.065, 0.075, 0.03, '#ffcf38', { rz: side * Math.PI / 2 });
    part(r, up, 'sphere', 0, 0.57, -0.138 * W, 0.04, 0.04, 0.032, '#ff3b3b');
    for (const y of [0.43, 0.31]) part(r, up, 'sphere', 0, y, -0.142 * W, 0.042, 0.042, 0.028, y > 0.38 ? '#38b6ff' : '#ffcf38');
  } else if (jacket) {
    // Open jacket with contrasting undershirt & lapels (follows chest curve cleanly)
    part(r, up, 'soft', 0, 0.36, -0.138 * W, 0.125 * W, 0.46, 0.045, '#ece7dc');
    for (const side of [-1, 1]) part(r, up, 'wedge', side * 0.078 * W, 0.50, -0.148 * W, 0.062, 0.15, 0.028, shirtDark, { rz: side * -0.16 });
  } else if (hoodie) {
    // Hoodie hood rolled behind neck + front kangaroo pocket
    part(r, up, 'soft', 0, 0.58, 0.095 * W, 0.28 * W, 0.11, 0.14, shirtDark);
    part(r, up, 'soft', 0, 0.22, -0.135 * W, 0.25 * W, 0.12, 0.035, shirtDark);
    for (const side of [-1, 1]) part(r, up, 'cyl', side * 0.045, 0.5, -0.14 * W, 0.012, 0.13, 0.012, '#f2eee4');
  } else {
    // Clean crew/polo collar
    part(r, up, 'torus', 0, 0.6, -0.01, 0.17, 0.17, 0.065, '#f0eae0', { rx: Math.PI / 2 });
  }

  if (L.vest) {
    part(r, up, 'torso', 0, 0.36, 0, 0.48 * W, 0.45, 0.32 * W, '#232630');
    for (const side of [-1, 1]) {
      part(r, up, 'soft', side * 0.125 * W, 0.58, 0, 0.065, 0.07, 0.22 * W, '#232630');
      part(r, up, 'soft', side * 0.105 * W, 0.24, -0.16 * W, 0.115, 0.095, 0.04, '#343848');
    }
    part(r, up, 'box', 0, 0.45, -0.162 * W, 0.21 * W, 0.055, 0.015, '#e9edf5');
  }

  if (!p.headless) drawHead(r, p, up, down, lean, wob, sits && !down ? Math.max(-1.3, Math.min(1.3, p.turn - twist)) : 0);
  drawArms(r, p, up, { down, lean, s, stride, run, wob, sits, aiming, longSleeve: L.style === 'police' || jacket || hoodie });
}

function drawHead(r, p, up, down, lean, wob, turn) {
  const L = p.look, scared = ['flee', 'stun', 'call', 'up'].includes(p.pose);
  const head = rotY(move(copy(up), 0, 0.77, -0.005), turn);
  rotX(head, down ? (p.base ? -0.5 : 0) : (p.pitch || 0) * 0.6 - lean);
  rotZ(head, wob(5));
  const skinDark = tint(L.skin, 0.9);
  const cheekCol = tint(L.skin, 0.96);

  // Sculpted chunky head, nose, and ears
  part(r, head, 'head', 0, 0, 0, 0.275, 0.315, 0.28, L.skin);
  if (L.style !== 'clown') {
    part(r, head, 'wedge', 0, -0.015, -0.145, 0.044, 0.068, 0.048, skinDark, { rx: -0.25 });
  }
  for (const side of [-1, 1]) {
    part(r, head, 'dome', side * 0.136, -0.008, 0.01, 0.058, 0.042, 0.072, skinDark, { rz: side * -Math.PI / 2 });
    if (p.pose === 'dead') {
      for (const a of [-0.8, 0.8]) part(r, head, 'box', side * 0.058, 0.032, -0.138, 0.054, 0.013, 0.013, DARK, { rz: a });
      continue;
    }
    const big = scared ? 1.32 : 1, blink = p.pose === 'sleep' || ((p.t * 0.7 + p.id * 0.37) % 3 < 0.09 && !scared);
    // Expressive chunky eyes
    part(r, head, 'sphere', side * 0.057, 0.032, -0.124, 0.064 * big, blink ? 0.011 : 0.07 * big, 0.038, '#f8f6f0');
    if (!blink) {
      part(r, head, 'sphere', side * 0.055, 0.03, -0.142, 0.029, 0.033, 0.014, '#181412');
      part(r, head, 'sphere', side * 0.055 + 0.008, 0.038, -0.148, 0.009, 0.009, 0.006, '#ffffff', { glow: 0.2 });
    }
    // Thick expressive eyebrows
    part(r, head, 'soft', side * 0.056, 0.088 + (scared ? 0.022 : 0), -0.134, 0.064, 0.02, 0.026,
      L.style === 'bald' ? '#5a3a22' : L.hair, { rz: side * (scared ? -0.32 : 0.12) });
  }

  // Mouth
  if (scared) {
    part(r, head, 'sphere', 0, -0.084, -0.126, 0.064, 0.078, 0.032, '#4a1518');
  } else if (p.pose === 'sleep') {
    const s = 0.7 + Math.sin(p.t * 1.6 + p.id) * 0.4;
    part(r, head, 'sphere', 0, -0.084, -0.126, 0.052, 0.052 * s, 0.032, '#4a1518');
  } else if (L.style === 'clown') {
    part(r, head, 'soft', 0, -0.084, -0.132, 0.115, 0.028, 0.024, '#e03434');
  } else {
    part(r, head, 'soft', 0, -0.084, -0.133, 0.086, 0.018, 0.022, '#7c3b35');
  }

  // Deterministic civilian glasses & facial hair (skip police/dale/clown)
  if (!['police', 'dale', 'clown'].includes(L.style)) {
    const hasGlasses = pick(p.id, 41) < 0.24;
    if (hasGlasses) {
      const frameCol = pick(p.id, 43) < 0.5 ? '#1c1b22' : '#5e3c24';
      for (const side of [-1, 1]) {
        part(r, head, 'torus', side * 0.058, 0.032, -0.148, 0.076, 0.068, 0.018, frameCol);
        part(r, head, 'box', side * 0.12, 0.034, -0.07, 0.01, 0.012, 0.16, frameCol);
      }
      part(r, head, 'box', 0, 0.034, -0.148, 0.044, 0.012, 0.012, frameCol);
    }
    const beardRoll = !['long', 'bun'].includes(L.style) ? pick(p.id, 53) : 1;
    if (beardRoll < 0.14) {
      // Chunky mustache
      part(r, head, 'soft', 0, -0.058, -0.144, 0.115, 0.028, 0.03, L.hair);
    } else if (beardRoll < 0.26) {
      // Goatee / trimmed beard
      part(r, head, 'soft', 0, -0.115, -0.115, 0.15, 0.085, 0.08, L.hair);
      part(r, head, 'soft', 0, -0.058, -0.142, 0.105, 0.024, 0.028, L.hair);
    }
  }
  void cheekCol;
  hat(r, head, L);
}

// `lift` swings the whole arm forward, `bend` folds the elbow.
function drawArms(r, p, up, { down, lean, s, stride, run, wob, sits, aiming, longSleeve }) {
  const L = p.look, W = L.wide, pitch = p.pitch || 0, breathe = Math.sin(p.t * 1.7 + p.id) * 0.03;
  const sleeveDark = tint(L.shirt, 0.85);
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
    // Rounded shoulder cap so arms blend into torso cleanly
    part(r, arm, 'sphere', 0, -0.01, 0, 0.135, 0.135, 0.14, L.shirt);
    part(r, arm, 'limb', 0, -0.14, 0, 0.132, 0.31, 0.138, L.shirt);
    if (!longSleeve) part(r, arm, 'cyl', 0, -0.255, 0, 0.118, 0.032, 0.122, sleeveDark); // sleeve cuff
    rotX(move(arm, 0, -0.27, 0), bend);
    part(r, arm, 'limb', 0, -0.12, 0, 0.095, 0.285, 0.1, longSleeve ? L.shirt : L.skin);
    if (longSleeve) part(r, arm, 'cyl', 0, -0.22, 0, 0.085, 0.028, 0.09, sleeveDark);
    if (side < 0 && p.flags & 4) {
      part(r, arm, 'dome', 0, -0.25, 0, 0.082, 0.05, 0.086, '#b3202c', { rx: Math.PI });
    } else {
      part(r, arm, 'hand', 0, -0.275, 0, 0.088, 0.105, 0.098, L.skin);
      part(r, arm, 'soft', -side * 0.035, -0.265, -0.028, 0.032, 0.048, 0.036, L.skin, { rz: side * 0.45 }); // thumb
    }
    if ((p.flags & 3) === 2 || ((p.flags & 3) === 1 && side < 0)) {
      part(r, arm, 'torus', 0, -0.225, 0, 0.125, 0.125, 0.042, '#d3d8e4', { rx: Math.PI / 2, glow: 0.15 });
    }
    if (item) {
      const hand = rotX(move(copy(arm), 0, -0.3, -0.02), -Math.PI / 2);
      if (!LONG.includes(item)) rotX(hand, item === 'donuts' ? 0.15 : 0.5);
      drawItem(r, hand, item);
    }
  }
}

function hat(r, m, L) {
  const h = L.hair, hDark = tint(h, 0.8);
  const cap = () => part(r, m, 'haircap', 0, 0.085, 0.022, 0.298, 0.21, 0.295, h);
  if (L.style === 'short') {
    cap();
    part(r, m, 'soft', 0, 0.015, 0.112, 0.275, 0.2, 0.1, h);
    // Chunky swept front quiff
    part(r, m, 'wedge', 0.02, 0.155, -0.105, 0.21, 0.085, 0.14, h, { rx: 0.35, rz: -0.18 });
    for (const s of [-1, 1]) part(r, m, 'soft', s * 0.135, 0.025, -0.015, 0.034, 0.095, 0.055, hDark); // sideburns
  }
  if (L.style === 'long') {
    cap();
    part(r, m, 'limb', 0, -0.08, 0.12, 0.3, 0.44, 0.125, h);
    for (const s of [-1, 1]) part(r, m, 'limb', s * 0.135, -0.04, 0.015, 0.07, 0.28, 0.095, h, { rz: s * 0.08 });
    part(r, m, 'soft', -0.035, 0.135, -0.095, 0.17, 0.065, 0.09, h, { rx: 0.25, rz: 0.18 });
    part(r, m, 'soft', 0.07, 0.13, -0.095, 0.11, 0.06, 0.085, hDark, { rx: 0.25, rz: -0.22 });
  }
  if (L.style === 'bun') {
    cap();
    part(r, m, 'soft', 0, 0.015, 0.11, 0.27, 0.18, 0.09, h);
    part(r, m, 'sphere', 0, 0.225, 0.075, 0.145, 0.135, 0.145, h);
    part(r, m, 'torus', 0, 0.175, 0.07, 0.125, 0.125, 0.038, '#e85d75', { rx: Math.PI / 2 }); // hair tie
  }
  if (L.style === 'mohawk') {
    part(r, m, 'soft', 0, 0.14, 0.01, 0.068, 0.07, 0.29, hDark);
    for (let i = 0; i < 4; i++) {
      part(r, m, 'wedge', 0, 0.215 - i * 0.008, -0.105 + i * 0.078, 0.062, 0.15, 0.09, h, { rx: -0.25 + i * 0.14 });
    }
  }
  if (L.style === 'afro') {
    part(r, m, 'sphere', 0, 0.21, 0.065, 0.48, 0.42, 0.45, h);
    for (const [x, y, z, s] of [[-0.17, 0.21, 0.04, 0.24], [0.17, 0.21, 0.04, 0.24], [0, 0.31, 0.06, 0.25], [0, 0.16, 0.18, 0.26]]) {
      part(r, m, 'sphere', x, y, z, s, s, s, h);
    }
    part(r, m, 'torus', 0, 0.11, 0.0, 0.315, 0.315, 0.055, '#ff7a45', { rx: Math.PI / 2 - 0.14 }); // headband
  }
  if (L.style === 'clown') {
    for (const s of [-1, 1]) {
      for (const [y, z, big] of [[0.08, 0.02, 0.19], [-0.02, 0.065, 0.165], [0.14, 0.075, 0.16]]) {
        part(r, m, 'sphere', s * 0.175, y, z, big, big, big, h);
      }
    }
    part(r, m, 'sphere', 0, -0.015, -0.165, 0.072, 0.072, 0.072, '#ff3535', { glow: 0.22 });
  }
  if (L.style === 'cap') {
    part(r, m, 'dome', 0, 0.125, 0.008, 0.305, 0.165, 0.315, L.pants);
    part(r, m, 'visor', 0, 0.075, -0.175, 0.255, 0.028, 0.18, tint(L.pants, 0.82), { rx: 0.14 });
    part(r, m, 'sphere', 0, 0.21, 0.01, 0.032, 0.024, 0.032, tint(L.pants, 1.2)); // top button
  }
  if (L.style === 'police') {
    part(r, m, 'cyl', 0, 0.115, 0.005, 0.285, 0.068, 0.295, '#141a2c');
    part(r, m, 'peaked', 0, 0.178, 0, 0.365, 0.11, 0.375, '#22315c');
    part(r, m, 'visor', 0, 0.095, -0.158, 0.245, 0.026, 0.14, '#0d0f16', { rx: 0.16 });
    part(r, m, 'box', 0, 0.122, -0.145, 0.22, 0.012, 0.014, '#d4af4a'); // gold cord
    part(r, m, 'soft', 0, 0.165, -0.172, 0.055, 0.064, 0.026, '#ffd34d', { glow: 0.3 });
  }
  if (L.style === 'dale') {
    // Receding side/back hair + thick chunky bartender beard & mustache
    part(r, m, 'soft', 0, 0.01, 0.085, 0.296, 0.16, 0.16, h);
    for (const s of [-1, 1]) part(r, m, 'soft', s * 0.132, 0.015, 0.03, 0.045, 0.13, 0.12, h);
    part(r, m, 'head', 0, -0.115, -0.065, 0.245, 0.15, 0.18, h);
    part(r, m, 'soft', 0, -0.055, -0.15, 0.15, 0.038, 0.04, hDark);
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
