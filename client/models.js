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

const SHOE_COLORS = ['#23222a', '#5a3926', '#294066', '#383b45', '#8c342b', '#3a664c'];
const IRIS_COLORS = ['#3b2a1e', '#2c5c8f', '#3d7049', '#6e522d', '#242228'];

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
  const civ = L.style !== 'police' && L.style !== 'dale' && L.style !== 'clown' && !L.vest;
  const clown = L.style === 'clown';
  const shoeCol = L.style === 'police' ? '#15161c' : clown ? '#e03535' : SHOE_COLORS[Math.floor(pick(p.id, 11) * SHOE_COLORS.length)];
  const soleCol = L.style === 'police' ? '#2c2e38' : '#f2eee4';
  const pantsDark = tint(L.pants, 0.82);

  // Legs — chunky stylized pants & sneakers/boots
  for (const side of [-1, 1]) {
    const swing = sits ? 1.52 : side * s * stride + low * 2.1 + wob(side);
    const bend = sits ? 0.62 : Math.max(0, -side * Math.cos(p.walk)) * stride * 1.3 + low * 4.1 + 0.05 + Math.abs(wob(side + 3));
    const leg = rotX(move(copy(root), side * 0.102 * W, 0.87 + bob, 0), swing);
    part(r, leg, 'limb', 0, -0.2, 0, 0.19 * W, 0.49, 0.21, L.pants);
    rotX(move(leg, 0, -0.41, 0), -bend);
    part(r, leg, 'limb', 0, -0.18, 0, 0.155, 0.44, 0.168, L.pants);
    part(r, leg, 'cyl', 0, -0.345, 0, 0.145, 0.045, 0.155, pantsDark); // chunky pant cuff
    rotX(move(leg, 0, -0.4, 0), bend - swing);
    const sw = clown ? 0.165 : 0.148, sl = clown ? 0.36 : 0.305;
    part(r, leg, 'shoe', 0, -0.002, -0.058, sw, 0.115, sl, shoeCol);
    part(r, leg, 'soft', 0, -0.048, -0.058, sw + 0.008, 0.034, sl + 0.01, soleCol); // thick chunky sole
    if (L.style !== 'police') {
      // Sneaker toe cap & tongue accent
      part(r, leg, 'dome', 0, -0.032, -0.058 - sl * 0.34, sw * 0.86, 0.055, sl * 0.26, soleCol);
    }
  }

  const aiming = LONG.includes(p.pose);
  const twist = !sits || down ? 0 : aiming ? Math.max(-2.2, Math.min(2.2, p.turn)) : Math.max(-1, Math.min(1, p.turn)) * 0.2;
  const up = rotX(rotY(move(copy(root), 0, 0.87 + bob, 0), twist), lean);
  const shirtDark = tint(L.shirt, 0.78);
  const shirtLight = tint(L.shirt, 1.16);
  // Deterministic civilian outfit style: 0=varsity jacket, 1=open jacket, 2=hoodie, 3=striped tee
  const outfitRoll = civ ? pick(p.id, 23) : 1;
  const varsity = civ && outfitRoll < 0.25;
  const jacket = civ && outfitRoll >= 0.25 && outfitRoll < 0.52;
  const hoodie = civ && outfitRoll >= 0.52 && outfitRoll < 0.78;
  const striped = civ && outfitRoll >= 0.78;

  // Body
  part(r, up, 'pelvis', 0, 0.025, 0, 0.38 * W, 0.24, 0.27 * W, L.pants);
  part(r, up, 'soft', 0, 0.115, 0, 0.37 * W, 0.058, 0.26 * W, '#1e1918'); // belt
  part(r, up, 'box', 0, 0.115, -0.132 * W, 0.064, 0.048, 0.024, '#e0bc56'); // buckle
  part(r, up, 'torso', 0, 0.355, 0, 0.465 * W, 0.56, 0.3 * W, L.shirt);
  if (!p.headless) part(r, up, 'cyl', 0, 0.625, 0, 0.125, 0.13, 0.125, L.skin);

  if (L.style === 'police') {
    // Iconic chunky police uniform: collar, tie, tie-clip, 3D gold badge, pockets, epaulets, utility belt
    for (const side of [-1, 1]) {
      part(r, up, 'wedge', side * 0.068, 0.59, -0.118 * W, 0.082, 0.062, 0.032, shirtLight, { rz: side * -0.38, rx: 0.25 });
      part(r, up, 'soft', side * 0.115 * W, 0.44, -0.145 * W, 0.09, 0.082, 0.022, shirtDark);
      part(r, up, 'box', side * 0.185 * W, 0.595, 0, 0.095, 0.028, 0.06, '#151f38', { rz: side * -0.14 });
      part(r, up, 'soft', side * 0.175 * W, 0.115, -0.045 * W, 0.075, 0.085, 0.08, '#16171f'); // utility pouches
    }
    part(r, up, 'box', 0, 0.43, -0.148 * W, 0.046, 0.29, 0.02, '#101626');
    part(r, up, 'wedge', 0, 0.27, -0.146 * W, 0.048, 0.056, 0.02, '#101626', { rx: Math.PI });
    part(r, up, 'box', 0, 0.41, -0.159 * W, 0.044, 0.012, 0.008, '#d4d8e2'); // tie clip
    part(r, up, 'soft', -0.115 * W, 0.468, -0.156 * W, 0.062, 0.076, 0.024, '#ffd34d', { glow: 0.32 });
  } else if (L.style === 'dale') {
    // Dale's chunky bartender apron + pocket + tucked red rag
    part(r, up, 'torso', 0, 0.24, -0.058, 0.435 * W, 0.62, 0.235 * W, '#f0eadc');
    part(r, up, 'soft', 0, 0.22, -0.184, 0.24 * W, 0.135, 0.028, '#ddd6c4');
    part(r, up, 'soft', 0.14 * W, 0.13, -0.155, 0.075, 0.16, 0.04, '#c84238', { rz: 0.15 }); // bar towel
    part(r, up, 'torus', 0, 0.59, -0.01, 0.185, 0.185, 0.045, '#f0eadc', { rx: Math.PI / 2 });
  } else if (clown) {
    // Ruffled clown collar + big bow tie + pom-pom buttons
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      part(r, up, 'sphere', Math.cos(a) * 0.125, 0.585, Math.sin(a) * 0.115, 0.085, 0.058, 0.085, '#fff8eb');
    }
    for (const side of [-1, 1]) part(r, up, 'wedge', side * 0.06, 0.555, -0.15 * W, 0.072, 0.082, 0.032, '#ffcf38', { rz: side * Math.PI / 2 });
    part(r, up, 'sphere', 0, 0.555, -0.158 * W, 0.045, 0.045, 0.035, '#ff3535');
    for (const y of [0.42, 0.29]) part(r, up, 'sphere', 0, y, -0.155 * W, 0.05, 0.05, 0.034, y > 0.36 ? '#38b6ff' : '#ffcf38');
  } else if (varsity) {
    // Chunky varsity / bomber jacket with ribbed waist hem, collar trim, and chest letter patch
    part(r, up, 'soft', 0, 0.145, 0, 0.41 * W, 0.07, 0.285 * W, '#f0eadc');
    part(r, up, 'torus', 0, 0.595, -0.01, 0.2, 0.2, 0.07, '#f0eadc', { rx: Math.PI / 2 });
    part(r, up, 'soft', 0, 0.37, -0.156 * W, 0.028, 0.44, 0.032, '#f0eadc'); // zip/button placket
    part(r, up, 'soft', -0.115 * W, 0.45, -0.16 * W, 0.075, 0.085, 0.024, '#ffd152'); // varsity patch
  } else if (jacket) {
    // Open jacket with contrasting undershirt, popped collar & lapels
    part(r, up, 'soft', 0, 0.36, -0.154 * W, 0.135 * W, 0.47, 0.052, '#f0ebe0');
    for (const side of [-1, 1]) part(r, up, 'wedge', side * 0.085 * W, 0.50, -0.162 * W, 0.072, 0.16, 0.032, shirtDark, { rz: side * -0.18 });
    part(r, up, 'torus', 0, 0.595, 0.01, 0.21, 0.21, 0.075, shirtDark, { rx: Math.PI / 2 });
  } else if (hoodie) {
    // Chunky hoodie with big rolled hood behind neck, kangaroo pocket, waist hem & drawstrings
    part(r, up, 'soft', 0, 0.145, 0, 0.41 * W, 0.068, 0.285 * W, shirtDark);
    part(r, up, 'soft', 0, 0.585, 0.105 * W, 0.31 * W, 0.13, 0.165, shirtDark);
    part(r, up, 'soft', 0, 0.24, -0.154 * W, 0.27 * W, 0.13, 0.045, shirtDark);
    for (const side of [-1, 1]) part(r, up, 'cyl', side * 0.048, 0.49, -0.162 * W, 0.014, 0.14, 0.014, '#f5f1e6');
  } else if (striped) {
    // Bold horizontal chest stripe + crisp collar
    part(r, up, 'soft', 0, 0.41, -0.022, 0.48 * W, 0.115, 0.335 * W, '#f2ece0');
    part(r, up, 'torus', 0, 0.6, -0.01, 0.185, 0.185, 0.068, '#f2ece0', { rx: Math.PI / 2 });
  } else {
    part(r, up, 'torus', 0, 0.6, -0.01, 0.185, 0.185, 0.068, '#f2ece0', { rx: Math.PI / 2 });
  }

  if (L.vest) {
    part(r, up, 'torso', 0, 0.36, 0, 0.505 * W, 0.46, 0.345 * W, '#222632');
    for (const side of [-1, 1]) {
      part(r, up, 'soft', side * 0.135 * W, 0.585, 0, 0.072, 0.075, 0.23 * W, '#222632');
      part(r, up, 'soft', side * 0.115 * W, 0.24, -0.178 * W, 0.12, 0.1, 0.048, '#34394a');
    }
    part(r, up, 'soft', 0, 0.455, -0.184 * W, 0.22 * W, 0.06, 0.026, '#eef2fa');
  }

  if (!p.headless) drawHead(r, p, up, down, lean, wob, sits && !down ? Math.max(-1.3, Math.min(1.3, p.turn - twist)) : 0);
  drawArms(r, p, up, {
    down, lean, s, stride, run, wob, sits, aiming,
    longSleeve: L.style === 'police' || varsity || jacket || hoodie,
    sleeveCol: varsity ? '#eee8dc' : L.shirt,
  });
}

function drawHead(r, p, up, down, lean, wob, turn) {
  const L = p.look, scared = ['flee', 'stun', 'call', 'up'].includes(p.pose);
  const head = rotY(move(copy(up), 0, 0.775, -0.005), turn);
  rotX(head, down ? (p.base ? -0.5 : 0) : (p.pitch || 0) * 0.6 - lean);
  rotZ(head, wob(5));
  const skinDark = tint(L.skin, 0.88);
  const irisCol = IRIS_COLORS[Math.floor(pick(p.id, 17) * IRIS_COLORS.length)];
  const browCol = L.style === 'bald' ? '#5a3a22' : L.hair;

  // Bigger, expressive chunky head (Schedule I / Perfect Heist 2 proportions)
  part(r, head, 'head', 0, 0, 0, 0.305, 0.34, 0.305, L.skin);

  // Expressive sculpted nose (bridge + round bulbous tip)
  if (L.style !== 'clown') {
    part(r, head, 'wedge', 0, -0.002, -0.156, 0.044, 0.064, 0.046, skinDark, { rx: -0.22 });
    part(r, head, 'sphere', 0, -0.028, -0.168, 0.048, 0.044, 0.044, skinDark);
  }

  for (const side of [-1, 1]) {
    // Sculpted ears
    part(r, head, 'dome', side * 0.152, -0.01, 0.01, 0.066, 0.048, 0.08, skinDark, { rz: side * -Math.PI / 2 });
    if (p.pose === 'dead') {
      for (const a of [-0.8, 0.8]) part(r, head, 'box', side * 0.065, 0.036, -0.15, 0.06, 0.015, 0.014, DARK, { rz: a });
      continue;
    }
    const big = scared ? 1.28 : 1, blink = p.pose === 'sleep' || ((p.t * 0.7 + p.id * 0.37) % 3 < 0.09 && !scared);
    // Expressive eyes with colored iris, pupil, catchlight, and sculpted upper eyelids
    part(r, head, 'sphere', side * 0.064, 0.034, -0.135, 0.072 * big, blink ? 0.012 : 0.076 * big, 0.042, '#faf8f2');
    if (!blink) {
      part(r, head, 'sphere', side * 0.062, 0.032, -0.153, 0.042, 0.044, 0.014, irisCol);
      part(r, head, 'sphere', side * 0.062, 0.032, -0.159, 0.024, 0.026, 0.01, '#141110');
      part(r, head, 'sphere', side * 0.062 + 0.01, 0.042, -0.163, 0.011, 0.011, 0.006, '#ffffff', { glow: 0.25 });
      if (!scared) {
        // Upper eyelid arc gives personality instead of wide-eyed stare
        part(r, head, 'arc', side * 0.064, 0.046, -0.149, 0.078, 0.056, 0.03, skinDark, { rz: side * 0.08 });
      }
    }
    // Thick expressive curved eyebrows
    part(r, head, 'arc', side * 0.064, 0.092 + (scared ? 0.024 : 0), -0.146, 0.082, 0.04, 0.032,
      browCol, { rz: side * (scared ? -0.34 : L.style === 'police' ? 0.18 : 0.08) });
  }

  // Expressive mouth
  if (scared) {
    part(r, head, 'sphere', 0, -0.092, -0.138, 0.074, 0.088, 0.036, '#4a1518');
  } else if (p.pose === 'sleep') {
    const s = 0.7 + Math.sin(p.t * 1.6 + p.id) * 0.4;
    part(r, head, 'sphere', 0, -0.092, -0.138, 0.058, 0.058 * s, 0.034, '#4a1518');
  } else if (L.style === 'clown') {
    part(r, head, 'arc', 0, -0.086, -0.144, 0.14, 0.07, 0.03, '#e03030', { rz: Math.PI });
  } else if (L.style === 'police') {
    part(r, head, 'soft', 0, -0.092, -0.146, 0.086, 0.018, 0.022, '#6b322d');
  } else {
    // Subtle goofy grin/smirk on civilians
    part(r, head, 'arc', 0, -0.086, -0.145, 0.098, 0.045, 0.024, '#7a3832', { rz: Math.PI + (pick(p.id, 31) - 0.5) * 0.25 });
  }

  // Deterministic civilian glasses & facial hair (skip police/dale/clown)
  if (!['police', 'dale', 'clown'].includes(L.style)) {
    const hasGlasses = pick(p.id, 41) < 0.26;
    if (hasGlasses) {
      const frameCol = pick(p.id, 43) < 0.5 ? '#1a1920' : '#633f24';
      for (const side of [-1, 1]) {
        part(r, head, 'torus', side * 0.064, 0.034, -0.162, 0.088, 0.078, 0.022, frameCol);
        part(r, head, 'box', side * 0.138, 0.036, -0.075, 0.012, 0.014, 0.18, frameCol);
      }
      part(r, head, 'box', 0, 0.036, -0.162, 0.048, 0.014, 0.014, frameCol);
    }
    const beardRoll = !['long', 'bun'].includes(L.style) ? pick(p.id, 53) : 1;
    if (beardRoll < 0.15) {
      // Chunky curved mustache
      part(r, head, 'arc', 0, -0.07, -0.156, 0.135, 0.06, 0.038, L.hair);
    } else if (beardRoll < 0.28) {
      // Goatee / trimmed beard
      part(r, head, 'head', 0, -0.125, -0.118, 0.165, 0.095, 0.095, L.hair);
      part(r, head, 'arc', 0, -0.068, -0.154, 0.12, 0.052, 0.034, L.hair);
    }
  }
  hat(r, head, L);
}

// `lift` swings the whole arm forward, `bend` folds the elbow.
function drawArms(r, p, up, { down, lean, s, stride, run, wob, sits, aiming, longSleeve, sleeveCol }) {
  const L = p.look, W = L.wide, pitch = p.pitch || 0, breathe = Math.sin(p.t * 1.7 + p.id) * 0.03;
  const sc = sleeveCol || L.shirt;
  const sleeveDark = tint(sc, 0.84);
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
    const arm = move(copy(up), side * 0.242 * W, 0.53, 0);
    rotZ(arm, out);
    rotY(arm, inward);
    rotX(arm, lift);
    // Rounded chunky shoulder + upper arm
    part(r, arm, 'sphere', 0, -0.01, 0, 0.15, 0.15, 0.155, sc);
    part(r, arm, 'limb', 0, -0.14, 0, 0.145, 0.31, 0.15, sc);
    if (L.style === 'police') {
      part(r, arm, 'soft', side * 0.072, -0.1, 0, 0.016, 0.068, 0.058, '#ffd34d'); // police sleeve patch
    }
    if (!longSleeve) part(r, arm, 'cyl', 0, -0.255, 0, 0.132, 0.036, 0.136, sleeveDark); // rolled cuff
    rotX(move(arm, 0, -0.27, 0), bend);
    part(r, arm, 'limb', 0, -0.12, 0, 0.108, 0.285, 0.112, longSleeve ? sc : L.skin);
    if (longSleeve) part(r, arm, 'cyl', 0, -0.22, 0, 0.098, 0.034, 0.102, sleeveDark);
    if (side < 0 && p.flags & 4) {
      part(r, arm, 'dome', 0, -0.25, 0, 0.088, 0.055, 0.092, '#b3202c', { rx: Math.PI });
    } else {
      part(r, arm, 'hand', 0, -0.278, 0, 0.102, 0.118, 0.112, L.skin);
      part(r, arm, 'soft', -side * 0.042, -0.266, -0.034, 0.038, 0.056, 0.042, L.skin, { rz: side * 0.48 }); // thumb
    }
    if ((p.flags & 3) === 2 || ((p.flags & 3) === 1 && side < 0)) {
      part(r, arm, 'torus', 0, -0.225, 0, 0.135, 0.135, 0.045, '#d3d8e4', { rx: Math.PI / 2, glow: 0.15 });
    }
    if (item) {
      const hand = rotX(move(copy(arm), 0, -0.3, -0.02), -Math.PI / 2);
      if (!LONG.includes(item)) rotX(hand, item === 'donuts' ? 0.15 : 0.5);
      drawItem(r, hand, item);
    }
  }
}

function hat(r, m, L) {
  const h = L.hair, hDark = tint(h, 0.8), hLight = tint(h, 1.15);
  const cap = () => part(r, m, 'haircap', 0, 0.092, 0.024, 0.33, 0.23, 0.325, h);
  if (L.style === 'short') {
    cap();
    part(r, m, 'soft', 0, 0.01, 0.125, 0.305, 0.22, 0.11, h);
    // Clean stylized swept quiff & side fringe
    part(r, m, 'wedge', -0.015, 0.17, -0.115, 0.23, 0.088, 0.15, hLight, { rx: 0.28, rz: -0.22 });
    part(r, m, 'soft', 0.065, 0.155, -0.11, 0.14, 0.065, 0.11, h, { rx: 0.22, rz: 0.18 });
    for (const s of [-1, 1]) part(r, m, 'soft', s * 0.15, 0.03, -0.01, 0.042, 0.115, 0.065, hDark); // sideburns
  }
  if (L.style === 'long') {
    cap();
    part(r, m, 'limb', 0, -0.085, 0.135, 0.34, 0.48, 0.145, h);
    for (const s of [-1, 1]) {
      part(r, m, 'limb', s * 0.152, -0.04, 0.02, 0.088, 0.34, 0.11, h, { rz: s * 0.08 });
      part(r, m, 'limb', s * 0.138, -0.16, 0.07, 0.092, 0.24, 0.105, hDark, { rz: s * 0.12 });
    }
    // Sweeping parted bangs hugging the brow cleanly
    part(r, m, 'soft', -0.055, 0.145, -0.112, 0.185, 0.068, 0.095, hLight, { rx: 0.24, rz: 0.22 });
    part(r, m, 'soft', 0.075, 0.14, -0.112, 0.14, 0.062, 0.09, h, { rx: 0.24, rz: -0.24 });
  }
  if (L.style === 'bun') {
    cap();
    part(r, m, 'soft', 0, 0.015, 0.12, 0.3, 0.2, 0.1, h);
    part(r, m, 'sphere', 0, 0.255, 0.08, 0.165, 0.155, 0.165, h);
    part(r, m, 'torus', 0, 0.195, 0.075, 0.145, 0.145, 0.045, '#ff5c8a', { rx: Math.PI / 2 }); // scrunchie
    part(r, m, 'soft', -0.055, 0.14, -0.112, 0.16, 0.06, 0.085, hLight, { rx: 0.22, rz: 0.2 });
  }
  if (L.style === 'mohawk') {
    part(r, m, 'soft', 0, 0.155, 0.01, 0.078, 0.075, 0.31, hDark);
    for (let i = 0; i < 5; i++) {
      part(r, m, 'wedge', 0, 0.24 - i * 0.01, -0.125 + i * 0.068, 0.075, 0.18, 0.095, i % 2 ? hLight : h, { rx: -0.3 + i * 0.15 });
    }
  }
  if (L.style === 'afro') {
    part(r, m, 'sphere', 0, 0.23, 0.065, 0.54, 0.46, 0.5, h);
    for (const [x, y, z, s] of [
      [-0.2, 0.23, 0.03, 0.27], [0.2, 0.23, 0.03, 0.27],
      [-0.12, 0.34, 0.04, 0.26], [0.12, 0.34, 0.04, 0.26],
      [0, 0.18, 0.2, 0.29],
    ]) {
      part(r, m, 'sphere', x, y, z, s, s, s, h);
    }
    part(r, m, 'torus', 0, 0.12, -0.005, 0.35, 0.35, 0.065, '#ff7a45', { rx: Math.PI / 2 - 0.14 }); // headband
  }
  if (L.style === 'clown') {
    for (const s of [-1, 1]) {
      for (const [y, z, big] of [[0.09, 0.02, 0.22], [-0.02, 0.07, 0.19], [0.16, 0.08, 0.185]]) {
        part(r, m, 'sphere', s * 0.195, y, z, big, big, big, h);
      }
    }
    part(r, m, 'sphere', 0, -0.015, -0.185, 0.084, 0.084, 0.084, '#ff2e2e', { glow: 0.24 });
  }
  if (L.style === 'cap') {
    part(r, m, 'dome', 0, 0.138, 0.008, 0.335, 0.185, 0.345, L.pants);
    part(r, m, 'visor', 0, 0.082, -0.195, 0.28, 0.032, 0.2, tint(L.pants, 0.8), { rx: 0.16 });
    part(r, m, 'soft', 0, 0.135, -0.165, 0.085, 0.065, 0.02, '#f5f0e2'); // front cap patch
    part(r, m, 'sphere', 0, 0.232, 0.01, 0.036, 0.026, 0.036, tint(L.pants, 1.25));
  }
  if (L.style === 'police') {
    part(r, m, 'cyl', 0, 0.128, 0.005, 0.312, 0.075, 0.322, '#141a2c');
    part(r, m, 'peaked', 0, 0.198, 0, 0.4, 0.125, 0.41, '#22315c');
    part(r, m, 'visor', 0, 0.105, -0.175, 0.275, 0.03, 0.155, '#0b0d14', { rx: 0.18 });
    part(r, m, 'box', 0, 0.135, -0.16, 0.245, 0.015, 0.016, '#e0bc56'); // gold cord
    part(r, m, 'soft', 0, 0.182, -0.19, 0.062, 0.074, 0.028, '#ffd34d', { glow: 0.32 });
  }
  if (L.style === 'dale') {
    // Receding side/back hair + big chunky bartender beard & walrus mustache
    part(r, m, 'soft', 0, 0.015, 0.095, 0.325, 0.18, 0.18, h);
    for (const s of [-1, 1]) part(r, m, 'soft', s * 0.148, 0.02, 0.035, 0.052, 0.15, 0.135, h);
    part(r, m, 'head', 0, -0.125, -0.072, 0.275, 0.175, 0.205, h);
    part(r, m, 'arc', 0, -0.068, -0.168, 0.185, 0.085, 0.048, hDark); // chunky walrus mustache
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
