// People and items, built out of simple shapes. Everything faces -z.
import { mat, copy, mul, move, rotX, rotY, rotZ, scale, rgb } from './math.js';
import { MADE } from './made.js';
import { face, hairNumber, IRISES } from './faces.js';

// Adds one shape at x,y,z (relative to `m`) with a size, color and optional tilt.
function part(r, m, shape, x, y, z, sx, sy, sz, color, { glow = 0, rx = 0, ry = 0, rz = 0 } = {}) {
  const k = move(copy(m), x, y, z);
  if (ry) rotY(k, ry);
  if (rx) rotX(k, rx);
  if (rz) rotZ(k, rz);
  r.add(shape, scale(k, sx, sy, sz), color, glow);
}

// Adds a part of the default person, see scripts/person.js. They're made for the right side, so the left one gets mirrored.
function body(r, m, name, color, kx = 1, ky = 1, kz = 1, glow = 0, material = 0) {
  const [, , mid, size] = MADE[name];
  r.add(name, scale(move(scale(copy(m), kx, ky, kz), ...mid), size, size, size), color, glow, material);
}

const DARK = '#1b1b21', STEEL = '#8b8f9a';
const LONG = ['gun', 'taser', 'shotgun', 'tommy', 'blaster']; // things you point at people
const POSES_WITH_ITEMS = ['wallet', 'walkie', 'cuffs', 'key', 'paperclip', 'hand', 'coffee', 'hotdog', 'donuts', 'scanner', 'cutters',
  'beer', 'whiskey', 'cocktail', 'regret', 'water', 'darts', 'cue', 'zoomies', 'moongum', 'numbskulls', 'package', 'boombox', 'soda', 'gascan', 'matches', 'bucket', 'shrooms'];
const BOTH_HANDS = ['shotgun', 'tommy', 'blaster']; // the other hand goes up front

// Deterministic 0..1 hash from person id + salt so townsfolk look varied and identical for everyone.
// People with a name have the same face in every game
const who = (p) => p.look?.seed ?? p.id;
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

// The origin is where your palm goes.
export function drawItem(r, m, type, { slide = 0, mag = 0, ready = true, lit = false, full = false } = {}) {
  if (type === 'gun') {
    // Low-poly tactical service pistol (muzzle at z=-0.184, sights at y=0.088)
    part(r, m, 'bevel', 0, 0.062, -0.075 + slide, 0.035, 0.043, 0.215, '#343844'); // beveled slide
    part(r, m, 'box', 0.011, 0.068, -0.055 + slide, 0.016, 0.02, 0.052, '#a8aebc'); // ejection port / silver chamber
    for (let i = 0; i < 4; i++) part(r, m, 'box', 0, 0.062, -0.005 + i * 0.011 + slide, 0.037, 0.03, 0.004, '#20222b'); // slide serrations
    part(r, m, 'bevel', 0, 0.03, -0.068, 0.031, 0.026, 0.194, '#1b1d24'); // lower polymer frame
    part(r, m, 'box', 0, 0.016, -0.128, 0.022, 0.008, 0.06, '#282a34'); // under-rail
    part(r, m, 'bevel', 0, -0.028, 0.012, 0.034, 0.122, 0.052, '#24262f', { rx: 0.2 }); // grip
    part(r, m, 'box', 0, -0.026, 0.012, 0.037, 0.082, 0.034, '#181920', { rx: 0.2 }); // grip texture panel
    part(r, m, 'box', 0, -0.03 - mag, 0.014, 0.022, 0.105, 0.034, STEEL, { rx: 0.2 }); // magazine
    part(r, m, 'box', 0, -0.086 - mag, 0.024, 0.032, 0.014, 0.048, DARK, { rx: 0.2 }); // mag baseplate
    part(r, m, 'box', 0, -0.006, -0.062, 0.009, 0.007, 0.056, DARK); // trigger guard bottom
    part(r, m, 'box', 0, 0.01, -0.089, 0.009, 0.036, 0.007, DARK); // trigger guard front
    part(r, m, 'box', 0, 0.008, -0.052, 0.006, 0.024, 0.008, STEEL, { rx: 0.35 }); // trigger
    part(r, m, 'box', 0, 0.088, -0.172 + slide, 0.0055, 0.012, 0.01, '#ff7a45', { glow: 0.85 }); // front sight
    for (const x of [-0.009, 0.009]) {
      part(r, m, 'box', x, 0.088, 0.022 + slide, 0.007, 0.012, 0.012, DARK);
      part(r, m, 'box', x, 0.089, 0.029 + slide, 0.004, 0.004, 0.002, '#eef2fa', { glow: 0.4 }); // rear white dots
    }
    part(r, m, 'hex', 0, 0.062, -0.184, 0.02, 0.012, 0.02, '#08080a', { rx: Math.PI / 2 }); // muzzle bore
  } else if (type === 'shotgun') {
    // Low-poly pump-action shotgun (muzzle at z=-0.682, bead sight at y=0.082, z=-0.67)
    const wood = '#8c542c', woodDark = '#62381a', pump = slide * 1.6;
    part(r, m, 'bevel', 0, 0.045, -0.06, 0.04, 0.068, 0.245, '#323540'); // receiver
    part(r, m, 'box', 0.02, 0.056, -0.05, 0.004, 0.022, 0.072, '#14151b'); // ejection port
    part(r, m, 'box', 0.019, 0.056, -0.05, 0.003, 0.014, 0.042, '#b0b5c2'); // bolt carrier
    part(r, m, 'hex', 0, 0.064, -0.42, 0.027, 0.52, 0.027, '#262832', { rx: Math.PI / 2 }); // main barrel
    part(r, m, 'hex', 0, 0.034, -0.385, 0.024, 0.42, 0.024, '#20222b', { rx: Math.PI / 2 }); // mag tube
    part(r, m, 'box', 0, 0.048, -0.57, 0.028, 0.046, 0.018, '#3d404d'); // barrel clamp
    part(r, m, 'hex', 0, 0.064, -0.682, 0.02, 0.008, 0.02, '#08080a', { rx: Math.PI / 2 }); // muzzle bore
    part(r, m, 'bevel', 0, 0.034, -0.33 + pump, 0.052, 0.052, 0.16, wood); // pump forend
    for (let i = 0; i < 4; i++) part(r, m, 'box', 0, 0.034, -0.378 + i * 0.032 + pump, 0.055, 0.046, 0.006, woodDark);
    part(r, m, 'box', 0, 0.082, -0.67, 0.006, 0.011, 0.01, '#ff7a45', { glow: 0.85 }); // front bead sight
    part(r, m, 'bevel', 0, -0.02, 0.032, 0.038, 0.112, 0.058, wood, { rx: 0.5 }); // grip neck
    part(r, m, 'bevel', 0, 0.0, 0.162, 0.04, 0.082, 0.245, wood, { rx: 0.2 }); // buttstock
    part(r, m, 'bevel', 0, -0.028, 0.275, 0.04, 0.106, 0.018, '#1a1b22', { rx: 0.2 }); // recoil pad
    part(r, m, 'box', 0, 0.0, -0.03, 0.009, 0.008, 0.062, DARK);
    part(r, m, 'box', 0, 0.012, -0.058, 0.009, 0.026, 0.008, DARK);
    if (mag > 0.01) {
      part(r, m, 'hex', 0, 0.0 - mag * 0.4, -0.08, 0.022, 0.055, 0.022, '#cf323c', { rx: Math.PI / 2 });
      part(r, m, 'hex', 0, 0.0 - mag * 0.4, -0.052, 0.023, 0.016, 0.023, '#e0bc56', { rx: Math.PI / 2 }); // brass shell rim
    }
  } else if (type === 'cash') {
    // Crisp low-poly wad of bills with paper currency band
    part(r, m, 'bevel', 0, 0.045, -0.02, 0.072, 0.136, 0.032, '#78b05e');
    part(r, m, 'box', 0, 0.045, -0.037, 0.056, 0.118, 0.003, '#a4d488');
    part(r, m, 'box', 0, 0.045, -0.003, 0.056, 0.118, 0.003, '#a4d488');
    part(r, m, 'hex', 0, 0.045, -0.039, 0.034, 0.004, 0.034, '#4e823d', { rx: Math.PI / 2 });
    part(r, m, 'bevel', 0, 0.045, -0.02, 0.076, 0.028, 0.036, '#f4ede0');
  } else if (type === 'coffee') {
    // Tapered low-poly paper coffee cup with cardboard sleeve & sip lid
    part(r, m, 'cup', 0, 0.042, -0.025, 0.072, 0.124, 0.072, '#f7f3e8');
    part(r, m, 'cup', 0, 0.038, -0.025, 0.076, 0.052, 0.076, '#a47044');
    part(r, m, 'cyl', 0, 0.106, -0.025, 0.08, 0.014, 0.08, '#2f211a');
    part(r, m, 'cup', 0, 0.116, -0.025, 0.074, 0.014, 0.074, '#3c2a21', { rx: Math.PI });
    part(r, m, 'box', 0.012, 0.124, -0.048, 0.018, 0.008, 0.014, '#18110e');
  } else if (type === 'hotdog') {
    // Chunky low-poly split bun + plump sausage + zigzag mustard
    for (const s of [-1, 1]) part(r, m, 'bevel', s * 0.027, 0.055, -0.03, 0.036, 0.175, 0.052, '#e4ae60', { rz: s * 0.06 });
    part(r, m, 'limb', 0, 0.055, -0.03, 0.042, 0.21, 0.068, '#bd482c');
    // Mustard squiggle on both sides
    for (let i = 0; i < 12; i++) {
      part(r, m, 'box', (i % 2 ? 1 : -1) * 0.007, -0.012 + (i >> 1) * 0.024 + (i % 2) * 0.011, i % 4 < 2 ? -0.064 : 0.004, 0.022, 0.011, 0.008, '#ffd42e', { rz: (i % 2 ? 1 : -1) * 0.65, glow: 0.12 });
    }
  } else if (type === 'donuts') {
    // Crisp low-poly pink bakery box with lid overhang & frosted donut emblem
    part(r, m, 'box', 0, 0.055, -0.1, 0.24, 0.072, 0.18, '#ff98c0');
    part(r, m, 'box', 0, 0.092, -0.1, 0.252, 0.012, 0.192, '#ffb8d4'); // overhanging lid
    part(r, m, 'box', 0, 0.099, -0.1, 0.135, 0.004, 0.078, '#fff4e2'); // bakery label
    part(r, m, 'ring', 0, 0.104, -0.1, 0.062, 0.062, 0.016, '#ff6ea4', { rx: Math.PI / 2 }); // frosted donut logo
    part(r, m, 'box', 0, 0.076, -0.007, 0.06, 0.02, 0.005, '#ff7fae'); // front tuck tab
  } else if (type === 'scanner') {
    // Chunky low-poly police radar scanner
    part(r, m, 'bevel', 0, 0.05, -0.012, 0.09, 0.136, 0.044, '#2a3042');
    part(r, m, 'box', 0, 0.078, 0.011, 0.068, 0.054, 0.006, '#0a2618'); // screen bezel
    for (const [x, y] of [[-0.016, 0.086], [0.018, 0.074], [0.004, 0.092]]) part(r, m, 'box', x, y, 0.015, 0.008, 0.008, 0.003, '#44ff8e', { glow: 0.6 });
    part(r, m, 'box', 0, 0.064, 0.015, 0.052, 0.004, 0.002, '#24a85a', { glow: 0.35 });
    for (const [x, c] of [[-0.022, '#ff5a4f'], [0, '#ffc94d'], [0.022, '#63d471']]) part(r, m, 'box', x, 0.026, 0.012, 0.014, 0.012, 0.008, c, { glow: 0.4 });
    part(r, m, 'cone', -0.032, 0.155, -0.012, 0.012, 0.1, 0.012, STEEL);
    part(r, m, 'puff', -0.032, 0.205, -0.012, 0.015, 0.015, 0.015, '#d3d8e4');
  } else if (type === 'cutters') {
    // Heavy-duty low-poly red-handled bolt cutters
    for (const s of [-1, 1]) {
      part(r, m, 'limb', s * 0.024, -0.005, -0.03, 0.024, 0.205, 0.024, '#de442c', { rz: s * -0.11 });
      part(r, m, 'box', s * 0.018, 0.092, -0.03, 0.026, 0.018, 0.026, '#1f2028', { rz: s * -0.11 }); // handle guard
      part(r, m, 'box', s * 0.012, 0.132, -0.03, 0.015, 0.075, 0.016, STEEL, { rz: s * 0.08 });
      part(r, m, 'wedge', s * 0.015, 0.192, -0.03, 0.024, 0.068, 0.02, '#3a3e4c', { rz: s * 0.32 });
    }
    part(r, m, 'hex', 0, 0.12, -0.03, 0.026, 0.028, 0.026, '#cdd2de', { rx: Math.PI / 2 });
  } else if (type === 'taser') {
    // Chunky low-poly yellow tactical taser (prongs at z=-0.183, LED at y=0.086)
    part(r, m, 'bevel', 0, 0.05, -0.06, 0.048, 0.068, 0.202, '#f5c822');
    part(r, m, 'box', 0, 0.052, -0.055, 0.051, 0.02, 0.135, '#1e2028'); // black side stripe
    part(r, m, 'bevel', 0, 0.05, -0.165, 0.044, 0.054, 0.032, DARK); // cartridge nose
    part(r, m, 'bevel', 0, -0.028, 0.012, 0.036, 0.122, 0.052, '#22242c', { rx: 0.2 }); // grip
    part(r, m, 'box', 0, 0.086, 0.01, 0.02, 0.013, 0.03, ready ? '#59ff8c' : '#ff4a4a', { glow: 1.4 }); // status LED
    for (const x of [-0.011, 0.011]) part(r, m, 'box', x, 0.05, -0.183, 0.0055, 0.0055, 0.015, '#9fe8ff', { glow: ready ? 1.2 : 0.1 });
  } else if (type === 'wallet') {
    // Crisp low-poly leather bifold wallet with cash & credit card peeking out
    part(r, m, 'bevel', 0, 0.03, -0.02, 0.124, 0.09, 0.026, '#704122');
    part(r, m, 'box', 0, 0.074, -0.02, 0.102, 0.032, 0.008, '#7fb069'); // cash bill
    part(r, m, 'box', 0.018, 0.068, -0.028, 0.068, 0.036, 0.005, '#467cd6'); // credit card
    part(r, m, 'box', 0.002, 0.072, -0.031, 0.014, 0.01, 0.002, '#e8c454'); // gold EMV chip
    part(r, m, 'box', 0, 0.03, -0.005, 0.126, 0.016, 0.008, '#4e2c16'); // clasp strap
  } else if (type === 'walkie') {
    // Chunky low-poly police walkie-talkie
    part(r, m, 'bevel', 0, 0.045, -0.01, 0.064, 0.162, 0.044, '#242730');
    part(r, m, 'cone', 0.02, 0.168, -0.01, 0.015, 0.125, 0.015, DARK);
    part(r, m, 'hex', -0.014, 0.132, -0.01, 0.018, 0.018, 0.018, '#3d414e'); // volume knob
    part(r, m, 'box', 0, 0.078, 0.014, 0.042, 0.032, 0.006, '#ffb347', { glow: 0.9 });
    part(r, m, 'box', -0.034, 0.068, -0.01, 0.008, 0.038, 0.016, '#d8453a'); // PTT button
    for (let i = 0; i < 3; i++) part(r, m, 'box', 0, 0.035 - i * 0.014, 0.014, 0.038, 0.005, 0.006, '#4a4e5c');
  } else if (type === 'torch') {
    // Heavy-duty low-poly police flashlight
    part(r, m, 'hex', 0, 0.03, -0.06, 0.044, 0.2, 0.044, '#242730', { rx: Math.PI / 2 });
    part(r, m, 'box', 0, 0.052, -0.09, 0.014, 0.01, 0.024, '#d8453a'); // switch
    part(r, m, 'cup', 0, 0.03, -0.175, 0.072, 0.054, 0.072, '#3a3e4c', { rx: -Math.PI / 2 });
    part(r, m, 'ring', 0, 0.03, -0.2, 0.07, 0.07, 0.014, STEEL);
    part(r, m, 'hex', 0, 0.03, -0.203, 0.058, 0.008, 0.058, '#fff6d8', { rx: Math.PI / 2, glow: 2.5 });
  } else if (type === 'key') {
    // Crisp low-poly brass handcuff key
    part(r, m, 'ring', 0, 0.03, -0.02, 0.052, 0.052, 0.012, '#ffd34d', { glow: 0.2 });
    part(r, m, 'box', 0, 0.084, -0.02, 0.01, 0.068, 0.008, '#ffd34d', { glow: 0.2 });
    part(r, m, 'box', 0.012, 0.106, -0.02, 0.022, 0.01, 0.008, '#ffd34d', { glow: 0.2 });
    part(r, m, 'box', 0.009, 0.092, -0.02, 0.016, 0.008, 0.008, '#e6b835', { glow: 0.15 });
  } else if (type === 'paperclip') {
    for (const [x, y, w, h] of [[-0.014, 0.05, 0.006, 0.092], [0.014, 0.05, 0.006, 0.092], [0, 0.096, 0.034, 0.006], [0, 0.004, 0.034, 0.006], [0.004, 0.045, 0.006, 0.062]]) {
      part(r, m, 'box', x, y, -0.02, w, h, 0.006, '#e2e7f2', { glow: 0.2 });
    }
  } else if (type === 'hand') {
    // Chunky low-poly severed hand matching the new character hands
    part(r, m, 'hand', 0, 0.05, -0.02, 0.088, 0.098, 0.048, '#e0ac7e');
    for (let f = 0; f < 4; f++) part(r, m, 'limb', -0.03 + f * 0.02, 0.122, -0.02, 0.019, 0.072 - Math.abs(f - 1.5) * 0.007, 0.022, '#e0ac7e');
    part(r, m, 'limb', 0.052, 0.062, -0.02, 0.022, 0.065, 0.024, '#e0ac7e', { rz: -0.52 });
    part(r, m, 'dome', 0, -0.004, -0.02, 0.064, 0.034, 0.044, '#b3202c', { rx: Math.PI });
    part(r, m, 'hex', 0, -0.016, -0.02, 0.022, 0.016, 0.022, '#f2eee4'); // bone tip
  } else if (type === 'tommy') {
    // The kind with the round magazine (muzzle at z=-0.56, sight at y=0.095)
    const wood = '#8c542c', woodDark = '#62381a';
    part(r, m, 'bevel', 0, 0.05, -0.05 + slide * 0.4, 0.044, 0.064, 0.27, '#2b2e38'); // receiver
    part(r, m, 'box', 0.023, 0.062, -0.03 + slide, 0.006, 0.016, 0.05, '#b0b5c2'); // the bit that rattles
    part(r, m, 'hex', 0, 0.056, -0.34, 0.028, 0.34, 0.028, '#23252e', { rx: Math.PI / 2 }); // barrel
    for (let i = 0; i < 6; i++) part(r, m, 'hex', 0, 0.056, -0.22 - i * 0.03, 0.044, 0.011, 0.044, '#363a47', { rx: Math.PI / 2 }); // cooling rings
    part(r, m, 'hex', 0, 0.056, -0.53, 0.038, 0.06, 0.038, '#1b1d24', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, 0.056, -0.562, 0.02, 0.006, 0.02, '#08080a', { rx: Math.PI / 2 }); // muzzle
    part(r, m, 'hex', 0, -0.052 - mag, -0.115, 0.165, 0.062, 0.165, '#343844', { rx: Math.PI / 2 }); // the drum
    part(r, m, 'hex', 0, -0.052 - mag, -0.149, 0.115, 0.008, 0.115, '#4b5061', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, -0.052 - mag, -0.154, 0.034, 0.01, 0.034, STEEL, { rx: Math.PI / 2 });
    part(r, m, 'bevel', 0, -0.034, 0.012, 0.034, 0.12, 0.05, wood, { rx: 0.25 }); // grip
    part(r, m, 'bevel', 0, -0.012, -0.315, 0.034, 0.105, 0.044, wood, { rx: 0.2 }); // front grip
    part(r, m, 'bevel', 0, 0.01, 0.18, 0.038, 0.076, 0.23, wood, { rx: 0.18 }); // stock
    part(r, m, 'bevel', 0, -0.016, 0.29, 0.04, 0.1, 0.02, woodDark, { rx: 0.18 });
    part(r, m, 'box', 0, 0.094, -0.5, 0.006, 0.026, 0.01, '#ff7a45', { glow: 0.85 }); // front sight
    for (const x of [-0.009, 0.009]) part(r, m, 'box', x, 0.09, 0.05, 0.006, 0.014, 0.01, DARK);
  } else if (type === 'blaster') {
    // You've never seen it before, and you know exactly how it works (muzzle at z=-0.56, sight at y=0.095)
    part(r, m, 'bevel', 0, 0.045, -0.06 + slide * 0.4, 0.06, 0.075, 0.28, '#8a4fe0'); part(r, m, 'box', 0, 0.045, -0.06 + slide * 0.4, 0.063, 0.012, 0.284, '#5fe8ff', { glow: 0.9 });
    part(r, m, 'cyl', 0, 0.052, -0.33, 0.034, 0.3, 0.034, '#f2e6ff', { rx: Math.PI / 2 });
    for (let i = 0; i < 4; i++) part(r, m, 'torus', 0, 0.052, -0.25 - i * 0.062, 0.085 - i * 0.008, 0.085 - i * 0.008, 0.05, ['#ff5fa0', '#ffd34d', '#b6ff5f', '#5fe8ff'][i], { glow: 0.7 });
    part(r, m, 'cone', 0, 0.052, -0.51, 0.09, 0.1, 0.09, '#ff5fa0', { rx: Math.PI / 2 }); part(r, m, 'puff', 0, 0.052, -0.553, 0.05, 0.05, 0.02, '#fff3a0', { glow: 1.8 });
    part(r, m, 'puff', 0, -0.045 - mag, -0.13, 0.1, 0.12, 0.1, '#fbf3df'); part(r, m, 'puff', 0, -0.045 - mag, -0.13, 0.104, 0.045, 0.104, '#b6ff5f', { glow: 0.9 }); // it runs on eggs
    part(r, m, 'bevel', 0, -0.034, 0.012, 0.034, 0.12, 0.05, '#5b2f86', { rx: 0.25 }); part(r, m, 'bevel', 0, -0.012, -0.315, 0.034, 0.105, 0.044, '#5b2f86', { rx: 0.2 });
    part(r, m, 'bevel', 0, 0.012, 0.17, 0.042, 0.074, 0.2, '#5b2f86', { rx: 0.18 });
    part(r, m, 'box', 0, 0.094, -0.44, 0.006, 0.03, 0.01, '#ffd34d', { glow: 1 }); for (const x of [-0.009, 0.009]) part(r, m, 'box', x, 0.09, 0.05, 0.006, 0.014, 0.01, '#ffd34d', { glow: 0.5 });
  } else if (type === 'shrooms') {
    // Three of them, in a paper bag that has seen things
    part(r, m, 'soft', 0, 0.02, -0.025, 0.085, 0.09, 0.055, '#b98d5a'); part(r, m, 'box', 0, 0.062, -0.025, 0.08, 0.012, 0.05, '#8a6a42');
    for (const [x, y, z, s, c, a] of [[0.004, 0.105, -0.03, 1, '#d8433c', 0.05], [-0.027, 0.09, -0.02, 0.72, '#a65fd0', 0.35], [0.03, 0.088, -0.022, 0.66, '#e8702a', -0.4]]) {
      part(r, m, 'cone', x, y - 0.018 * s, z, 0.024 * s, 0.07 * s, 0.024 * s, '#f1e4cf', { rz: a }); part(r, m, 'dome', x - Math.sin(a) * 0.014, y + 0.022 * s, z, 0.066 * s, 0.045 * s, 0.066 * s, c, { rz: a });
      part(r, m, 'puff', x - Math.sin(a) * 0.014 + 0.008, y + 0.03 * s, z + 0.024 * s, 0.015 * s, 0.013 * s, 0.01, '#fff6e8', { glow: 0.3 });
    }
  } else if (type === 'beer') {
    // A pint with a proper handle
    part(r, m, 'hex', 0, 0.045, -0.03, 0.088, 0.13, 0.088, '#e8a02c', { glow: 0.16 });
    part(r, m, 'hex', 0, -0.016, -0.03, 0.094, 0.014, 0.094, '#dfe8ee');
    for (const a of [0.4, 1.4, 2.6, 3.7, 4.8]) part(r, m, 'box', Math.sin(a) * 0.041, 0.04, -0.03 + Math.cos(a) * 0.041, 0.01, 0.1, 0.01, '#f6c765', { ry: a });
    part(r, m, 'puff', 0, 0.115, -0.03, 0.1, 0.05, 0.1, '#fffaf0'); // foam
    part(r, m, 'puff', 0.03, 0.1, -0.06, 0.05, 0.05, 0.05, '#fffaf0');
    part(r, m, 'torus', -0.062, 0.045, -0.03, 0.07, 0.09, 0.03, '#dfe8ee');
  } else if (type === 'whiskey') {
    part(r, m, 'hex', 0, 0.02, -0.03, 0.082, 0.03, 0.082, '#d6e2ea');
    part(r, m, 'hex', 0, 0.05, -0.03, 0.078, 0.034, 0.078, '#c46a1c', { glow: 0.22 });
    part(r, m, 'torus', 0, 0.092, -0.03, 0.086, 0.086, 0.018, '#e6f0f6', { rx: Math.PI / 2 });
    for (let i = 0; i < 6; i++) part(r, m, 'box', Math.sin(i * 1.047) * 0.039, 0.076, -0.03 + Math.cos(i * 1.047) * 0.039, 0.016, 0.04, 0.004, '#c9dbe6', { ry: i * 1.047 });
    part(r, m, 'box', 0.01, 0.074, -0.036, 0.034, 0.03, 0.034, '#f2fbff', { rx: 0.4, rz: 0.5, glow: 0.1 }); // one ice cube
  } else if (type === 'cocktail') {
    // Red at the bottom, yellow at the top, and an umbrella so you know it's serious
    [['#d8322f', 0.0, 0.056], ['#f0752a', 0.036, 0.064], ['#f7b32b', 0.072, 0.072], ['#ffd85a', 0.106, 0.08]].forEach(([c, y, w]) => part(r, m, 'hex', 0, y, -0.03, w, 0.037, w, c, { glow: 0.22 }));
    part(r, m, 'torus', 0, 0.126, -0.03, 0.09, 0.09, 0.014, '#e6f0f6', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0.022, 0.13, -0.05, 0.008, 0.15, 0.008, '#ff5c8a', { rz: -0.25 }); // straw
    part(r, m, 'hex', -0.026, 0.15, -0.024, 0.005, 0.09, 0.005, '#c9a06a', { rz: 0.35 });
    part(r, m, 'cone', -0.042, 0.195, -0.024, 0.095, 0.036, 0.095, '#3fb8c4', { rz: 0.35 }); // umbrella
    part(r, m, 'puff', 0.03, 0.134, -0.004, 0.026, 0.026, 0.026, '#c4182c');
  } else if (type === 'regret') {
    // Whatever Dale makes in the bathtub
    part(r, m, 'hex', 0, 0.035, -0.03, 0.094, 0.11, 0.094, '#7fae2c', { glow: 0.5 });
    part(r, m, 'hex', 0, 0.1, -0.03, 0.08, 0.026, 0.08, '#cfe0c4');
    part(r, m, 'hex', 0, 0.122, -0.03, 0.09, 0.022, 0.09, '#c9a54a'); // jar lid
    for (const [x, y] of [[-0.024, 0.0], [0.02, 0.03], [-0.006, 0.066]]) part(r, m, 'puff', x, y, -0.079, 0.014, 0.014, 0.01, '#d4ff6a', { glow: 0.8 });
    part(r, m, 'box', 0, 0.03, 0.018, 0.056, 0.056, 0.004, '#f1ead8');
    part(r, m, 'head', 0, 0.034, 0.022, 0.032, 0.036, 0.008, '#2b2b33');
  } else if (type === 'water') {
    part(r, m, 'cup', 0, 0.045, -0.03, 0.078, 0.12, 0.078, '#cfeaf7');
    part(r, m, 'cyl', 0, 0.098, -0.03, 0.074, 0.008, 0.074, '#8fd4f0', { glow: 0.2 });
    part(r, m, 'torus', 0, 0.106, -0.03, 0.084, 0.084, 0.012, '#f2fbff', { rx: Math.PI / 2 });
  } else if (type === 'darts') {
    dart(r, move(copy(m), 0, 0.05, -0.05));
  } else if (type === 'cue') {
    // From the fat end to the tip
    part(r, m, 'hex', 0, 0.02, 0.1, 0.036, 0.34, 0.036, '#2a1c18', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, 0.02, 0.28, 0.038, 0.03, 0.038, '#1b1b21', { rx: Math.PI / 2 });
    for (const z of [-0.075, -0.09]) part(r, m, 'hex', 0, 0.02, z, 0.036, 0.008, 0.036, '#e0bc56', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, 0.02, -0.3, 0.031, 0.42, 0.031, '#c98f4e', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, 0.02, -0.72, 0.023, 0.44, 0.023, '#e0b478', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, 0.02, -0.955, 0.022, 0.03, 0.022, '#f7f3e8', { rx: Math.PI / 2 });
    part(r, m, 'hex', 0, 0.02, -0.976, 0.02, 0.012, 0.02, '#3f76a8', { rx: Math.PI / 2 }); // chalk
  } else if (type === 'zoomies') {
    // A little orange bottle with a lightning bolt on it
    part(r, m, 'hex', 0, 0.03, -0.025, 0.06, 0.086, 0.06, '#ff8a2b', { glow: 0.15 });
    part(r, m, 'hex', 0, 0.086, -0.025, 0.066, 0.028, 0.066, '#f7f3e8');
    part(r, m, 'box', 0, 0.03, 0.004, 0.048, 0.05, 0.006, '#fff4e2');
    part(r, m, 'box', 0.004, 0.041, 0.008, 0.008, 0.026, 0.004, '#ffd02e', { rz: -0.5, glow: 0.7 });
    part(r, m, 'box', -0.004, 0.021, 0.008, 0.008, 0.026, 0.004, '#ffd02e', { rz: -0.5, glow: 0.7 });
  } else if (type === 'moongum') {
    part(r, m, 'bevel', 0, 0.035, -0.02, 0.062, 0.1, 0.026, '#6f7fe0');
    part(r, m, 'box', 0, 0.082, -0.02, 0.05, 0.028, 0.018, '#d8dcf8'); // two sticks poking out
    part(r, m, 'box', 0.01, 0.094, -0.02, 0.016, 0.03, 0.014, '#b4f0e0');
    part(r, m, 'puff', 0, 0.036, -0.005, 0.036, 0.036, 0.012, '#fff6c8', { glow: 0.6 });
    part(r, m, 'puff', 0.011, 0.042, 0.001, 0.028, 0.028, 0.008, '#6f7fe0');
  } else if (type === 'numbskulls') {
    // A bag of candy skulls
    part(r, m, 'soft', 0, 0.03, -0.025, 0.088, 0.1, 0.05, '#7a4f96');
    part(r, m, 'wedge', 0, 0.09, -0.025, 0.08, 0.034, 0.02, '#5c3a74');
    part(r, m, 'head', 0, 0.03, 0.0, 0.046, 0.05, 0.016, '#f7f3e8', { glow: 0.12 });
    for (const x of [-0.01, 0.01]) part(r, m, 'box', x, 0.033, 0.008, 0.011, 0.012, 0.004, '#2b2b33');
    part(r, m, 'head', 0.026, 0.092, -0.03, 0.036, 0.04, 0.034, '#e986b0', { rz: 0.5 });
    part(r, m, 'head', -0.022, 0.098, -0.02, 0.034, 0.038, 0.032, '#b4f0e0', { rz: -0.3 });
  } else if (type === 'package') {
    // Brown paper and pink yarn. Agnes wraps them herself
    part(r, m, 'box', 0, 0.075, -0.1, 0.22, 0.13, 0.17, '#b98d5a');
    part(r, m, 'box', 0, 0.075, -0.1, 0.224, 0.134, 0.016, '#e986b0');
    part(r, m, 'box', 0, 0.075, -0.1, 0.018, 0.134, 0.174, '#e986b0');
    for (const s of [-1, 1]) part(r, m, 'torus', s * 0.026, 0.152, -0.1, 0.05, 0.036, 0.02, '#e986b0', { rz: s * 0.5 });
    part(r, m, 'puff', 0, 0.148, -0.1, 0.022, 0.022, 0.022, '#c4688f');
    part(r, m, 'box', 0.066, 0.142, -0.05, 0.05, 0.004, 0.03, '#fff4e2');
  } else if (type === 'soda') {
    part(r, m, 'hex', 0, 0.035, -0.03, 0.07, 0.13, 0.07, '#d8322f');
    part(r, m, 'hex', 0, 0.04, -0.03, 0.0715, 0.035, 0.0715, '#fff4e2');
    for (const [y, w] of [[0.103, 0.064], [-0.033, 0.062]]) part(r, m, 'hex', 0, y, -0.03, w, 0.012, w, '#cfd4e0');
    part(r, m, 'box', 0.004, 0.112, -0.036, 0.018, 0.004, 0.028, STEEL); // tab
  } else if (type === 'gascan') {
    // Red, dented, and hung from its handle
    part(r, m, 'bevel', 0, -0.17, -0.05, 0.17, 0.27, 0.3, '#c9302a');
    part(r, m, 'wedge', 0, -0.015, -0.05, 0.15, 0.05, 0.27, '#a52722');
    for (const s of [-1, 1]) { part(r, m, 'box', s * 0.086, -0.17, -0.05, 0.008, 0.2, 0.03, '#a52722', { rx: 0.7 }); part(r, m, 'box', s * 0.086, -0.17, -0.05, 0.008, 0.2, 0.03, '#a52722', { rx: -0.7 }); }
    part(r, m, 'box', 0, 0.012, 0.0, 0.026, 0.026, 0.15, '#7d1f1b'); // handle
    for (const z of [-0.07, 0.07]) part(r, m, 'box', 0, -0.012, z, 0.026, 0.05, 0.024, '#7d1f1b');
    part(r, m, 'hex', 0, 0.035, -0.2, 0.032, 0.17, 0.032, '#e8c454', { rx: -0.75 }); // spout
    part(r, m, 'hex', 0, -0.02, -0.14, 0.055, 0.03, 0.055, '#24212b');
  } else if (type === 'matches') {
    part(r, m, 'box', 0, 0.015, -0.02, 0.055, 0.026, 0.075, '#d8a23a');
    part(r, m, 'box', 0, 0.029, -0.02, 0.046, 0.003, 0.06, '#c4303b');
    part(r, m, 'box', 0.029, 0.015, -0.02, 0.003, 0.022, 0.074, '#4a2c20');
    // The one you're about to regret
    part(r, m, 'box', 0, 0.085, -0.05, 0.007, 0.12, 0.007, '#e6cfa0', { rx: -0.2 });
    part(r, m, 'puff', 0, 0.147, -0.062, 0.014, 0.018, 0.014, lit ? '#2b1d16' : '#c4303b');
    if (lit) { const f = 1 + Math.sin(performance.now() * 0.02) * 0.12; part(r, m, 'puff', 0, 0.17, -0.062, 0.022 * f, 0.05, 0.022 * f, '#f0701a', { glow: 1.1 }); part(r, m, 'puff', 0, 0.164, -0.062, 0.013, 0.03, 0.023, '#ffd24a', { glow: 1.6 }); }
  } else if (type === 'bucket') {
    // It used to be for mopping
    part(r, m, 'cup', 0, -0.21, -0.03, 0.27, 0.25, 0.27, '#9aa3b2');
    part(r, m, 'cyl', 0, -0.092, -0.03, 0.285, 0.022, 0.285, '#c3cad6'); part(r, m, 'cyl', 0, -0.2, -0.03, 0.262, 0.016, 0.262, '#7f8797');
    part(r, m, 'cyl', 0, -0.08, -0.03, 0.25, 0.008, 0.25, full ? '#8fae2c' : '#2b2e36', { glow: full ? 0.2 : 0 });
    if (full) for (const [x, z, s] of [[0.04, -0.07, 0.09], [-0.05, 0.0, 0.07], [0.02, 0.03, 0.05]]) part(r, m, 'puff', x, -0.07, z, s, s * 0.6, s, '#a6c03a', { glow: 0.2 });
    if (full) for (const [x, h] of [[-0.05, 0.1], [0.03, 0.06]]) part(r, m, 'puff', x, -0.1 - h / 2, 0.105, 0.035, h, 0.03, '#8fae2c', { glow: 0.15 });
    for (const s of [-1, 1]) { part(r, m, 'box', 0, -0.035, -0.03 + s * 0.095, 0.01, 0.13, 0.01, STEEL, { rx: s * 0.75 }); part(r, m, 'puff', 0, -0.085, -0.03 + s * 0.14, 0.03, 0.03, 0.02, '#59607a'); }
    part(r, m, 'box', 0, 0.012, -0.0, 0.024, 0.024, 0.13, '#7a4b2d'); // wooden grip
  } else if (type === 'boombox') {
    // Two big speakers and a red light that wasn't in the manual
    part(r, m, 'bevel', 0, -0.1, -0.03, 0.36, 0.19, 0.1, '#33363f');
    part(r, m, 'box', 0, -0.03, 0.022, 0.3, 0.03, 0.006, '#8b8f9a');
    for (const s of [-1, 1]) {
      part(r, m, 'hex', s * 0.108, -0.112, 0.022, 0.12, 0.014, 0.12, '#9aa0ae', { rx: Math.PI / 2 });
      part(r, m, 'hex', s * 0.108, -0.112, 0.028, 0.094, 0.014, 0.094, '#17161b', { rx: Math.PI / 2 });
      part(r, m, 'puff', s * 0.108, -0.112, 0.034, 0.036, 0.036, 0.014, '#e0533f');
      part(r, m, 'box', s * 0.15, 0.005, -0.03, 0.02, 0.05, 0.026, '#8b8f9a');
    }
    part(r, m, 'bevel', 0, -0.112, 0.024, 0.074, 0.062, 0.012, '#e8c454');
    part(r, m, 'box', 0, -0.106, 0.032, 0.05, 0.024, 0.004, '#17161b');
    part(r, m, 'box', 0, 0.026, -0.03, 0.32, 0.018, 0.03, '#59607a'); // handle
    part(r, m, 'puff', 0.0, -0.03, 0.03, 0.018, 0.018, 0.012, '#ff3b3b', { glow: 1.6 });
    part(r, m, 'hex', 0.13, 0.06, -0.05, 0.006, 0.17, 0.006, STEEL, { rz: -0.5 });
  } else if (type === 'cuffs') {
    // Two crisp low-poly steel cuff rings + keyhole lock blocks + 3-link chain
    for (const s of [-1, 1]) {
      part(r, m, 'ring', s * 0.054, 0.035, -0.03, 0.082, 0.082, 0.018, '#cfd4e0');
      part(r, m, 'box', s * 0.02, 0.035, -0.03, 0.018, 0.026, 0.018, '#9aa0ae'); // lock block
    }
    for (let i = -1; i <= 1; i++) part(r, m, 'ring', i * 0.012, 0.035, -0.03, 0.018, 0.018, 0.012, STEEL, { rx: i % 2 ? 0 : Math.PI / 2 });
  }
}

// One dart, pointing at -z. The origin is where your fingers go.
export function dart(r, m) {
  part(r, m, 'cone', 0, 0, -0.085, 0.006, 0.06, 0.006, '#d3d8e4', { rx: -Math.PI / 2 }); // tip
  part(r, m, 'hex', 0, 0, -0.025, 0.013, 0.07, 0.013, '#a8adbb', { rx: Math.PI / 2 });
  for (const z of [-0.045, -0.03, -0.015]) part(r, m, 'hex', 0, 0, z, 0.0155, 0.006, 0.0155, '#e0bc56', { rx: Math.PI / 2 });
  part(r, m, 'hex', 0, 0, 0.045, 0.007, 0.08, 0.007, '#1b1b21', { rx: Math.PI / 2 });
  for (let i = 0; i < 2; i++) part(r, m, 'box', 0, 0, 0.09, i ? 0.05 : 0.003, i ? 0.003 : 0.05, 0.05, i ? '#ffd34d' : '#d8453a', { glow: 0.12 });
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
// `flags` also says who's had a few: 8 means they can't stand still.
// In a car it also has: base (where the seat is), turn (which way they look, compared to the car),
// wheel (how far the steering wheel is turned, only for the driver)
export function drawPerson(r, p) {
  const L = p.look, W = L.wide, sleeps = p.pose === 'sleep', down = p.pose === 'dead' || p.pose === 'stun' || sleeps, sits = !!p.base;
  const shake = p.pose === 'stun' ? 1 : 0;
  const wob = (k) => Math.sin(p.t * 47 + k * 2.1) * 0.16 * shake;
  const chair = p.pose === 'sit', root = sits ? copy(p.base) : rotY(move(mat(), p.x, p.y, p.z), p.yaw);
  if (p.flags & 8 && !down && !sits) { rotZ(root, Math.sin(p.t * 1.5 + p.id) * 0.085); rotX(root, Math.sin(p.t * 1.1 + p.id * 2) * 0.07); }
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
  const bob = chair ? -0.36 : Math.abs(Math.cos(p.walk)) * 0.045 * go - low;
  const lean = chair ? 0.06 : sits ? (p.pose === 'dead' ? -0.5 : 0.1) : down ? 0 : -run * 0.16 - low * 0.5 - (p.flags & 32 ? 0.45 : 0);
  const civ = L.style !== 'police' && L.style !== 'dale' && L.style !== 'clown' && !L.vest;
  const clown = L.style === 'clown';
  const shoeCol = L.style === 'police' ? '#15161c' : clown ? '#e03535' : SHOE_COLORS[Math.floor(pick(who(p), 11) * SHOE_COLORS.length)];
  const soleCol = L.style === 'police' ? '#2c2e38' : '#f2eee4';

  // Legs — chunky stylized pants & sneakers/boots
  for (const side of [-1, 1]) {
    // In a car your legs are stretched out, or your shoes would stick out underneath
    const swing = chair ? 1.5 : sits ? 1.66 : side * s * stride + low * 2.5 + wob(side);
    const bend = chair ? 1.45 : sits ? 0.2 : Math.max(0, -side * Math.cos(p.walk)) * stride * 1.3 + low * 4.95 + 0.05 + Math.abs(wob(side + 3));
    const leg = rotX(move(copy(root), side * 0.102 * W, 0.87 + bob, 0), swing);
    body(r, leg, 'pthigh', L.pants, side * W, 1, W);
    rotX(move(leg, 0, -0.41, 0), -bend);
    part(r, leg, 'puff', 0, 0, -0.004, 0.125 * W, 0.13, 0.14 * W, L.pants); // knee
    body(r, leg, 'pshin', L.pants, side * W, 1, W);
    rotX(move(leg, 0, -0.4, 0), bend - swing);
    const big = clown ? 1.4 : 1.08;
    body(r, move(leg, 0, 0.049, 0), 'pshoe', shoeCol, side * big, 1, big);
    body(r, leg, 'psole', soleCol, side * big * 1.03, 1, big * 1.02);
  }

  const aiming = LONG.includes(p.pose);
  const twist = !sits || down ? 0 : aiming ? Math.max(-2.2, Math.min(2.2, p.turn)) : Math.max(-1, Math.min(1, p.turn)) * 0.2;
  const up = rotX(rotY(move(copy(root), 0, 0.87 + bob, 0), twist), lean);
  const shirtDark = tint(L.shirt, 0.78);
  const shirtLight = tint(L.shirt, 1.16);
  // Deterministic civilian outfit style: 0=varsity jacket, 1=open jacket, 2=hoodie, 3=striped tee
  const outfitRoll = civ ? pick(who(p), 23) : 1;
  const varsity = civ && outfitRoll < 0.25;
  const jacket = civ && outfitRoll >= 0.25 && outfitRoll < 0.52;
  const hoodie = civ && outfitRoll >= 0.52 && outfitRoll < 0.78;
  const striped = civ && outfitRoll >= 0.78;

  // Body
  body(r, up, 'ppelvis', L.pants, 0.95 * W, 1, W);
  part(r, up, 'band', 0, 0.052, -0.01 * W, 0.372 * W, 0.05, 0.285 * W, '#1c1818'); // crisp belt
  part(r, up, 'box', 0, 0.052, -0.153 * W, 0.064, 0.048, 0.022, '#e0bc56'); // buckle
  body(r, up, 'ptorso', L.shirt, 1.06 * W, 1, W);
  if (!p.headless) part(r, up, 'cyl', 0, 0.635, 0.006, 0.14, 0.13, 0.14, L.skin);

  if (p.flags & 16) {
    // Somebody threw up on them
    for (const [x, y, w, h] of [[-0.05, 0.5, 0.2, 0.15], [0.09, 0.4, 0.15, 0.2], [-0.1, 0.32, 0.12, 0.17], [0.02, 0.22, 0.1, 0.16], [0.12, 0.16, 0.07, 0.1]]) part(r, up, 'puff', x * W, y, -0.155 * W, w, h, 0.075, y > 0.35 ? '#a8b84a' : '#93a53c');
    for (const side of [-1, 1]) part(r, up, 'puff', side * 0.17 * W, 0.59, -0.02, 0.13, 0.07, 0.14, '#a8b84a');
  }
  if (L.style === 'police') {
    // Crisp low-poly police uniform: collar, tie, tie-clip, 3D gold badge, pockets, epaulets, utility belt
    for (const side of [-1, 1]) {
      part(r, up, 'wedge', side * 0.068, 0.59, -0.118 * W, 0.082, 0.062, 0.03, shirtLight, { rz: side * -0.38, rx: 0.25 });
      if (!L.vest) part(r, up, 'box', side * 0.115 * W, 0.44, -0.142 * W, 0.088, 0.08, 0.018, shirtDark);
      part(r, up, 'box', side * 0.185 * W, 0.595, 0, 0.095, 0.026, 0.058, '#151f38', { rz: side * -0.14 });
      part(r, up, 'box', side * 0.175 * W, 0.115, -0.045 * W, 0.072, 0.082, 0.078, '#16171f'); // utility pouches
    }
    if (!L.vest) {
      part(r, up, 'box', 0, 0.43, -0.145 * W, 0.044, 0.29, 0.018, '#101626');
      part(r, up, 'wedge', 0, 0.27, -0.144 * W, 0.046, 0.056, 0.018, '#101626', { rx: Math.PI });
      part(r, up, 'box', 0, 0.41, -0.156 * W, 0.042, 0.012, 0.008, '#d4d8e2'); // tie clip
    }
    // A bulletproof vest covers all that, so then the badge goes on the vest
    part(r, up, 'box', -0.115 * W, L.vest ? 0.352 : 0.468, (L.vest ? -0.16 : -0.154) * W, 0.058, 0.072, 0.022, '#ffd34d', { glow: 0.32 });
  } else if (L.style === 'dale') {
    // Dale's bartender apron + pocket + tucked red rag
    part(r, up, 'torso', 0, 0.24, -0.075, 0.435 * W, 0.62, 0.23 * W, '#f0eadc');
    part(r, up, 'box', 0, 0.22, -0.166 * W, 0.23 * W, 0.13, 0.02, '#dcd5c3');
    part(r, up, 'box', 0.14 * W, 0.13, -0.155 * W, 0.07, 0.16, 0.036, '#c84238', { rz: 0.14 });
    part(r, up, 'torus', 0, 0.59, -0.01, 0.18, 0.18, 0.04, '#f0eadc', { rx: Math.PI / 2 });
  } else if (clown) {
    // Faceted clown collar + bow tie + buttons
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      part(r, up, 'puff', Math.cos(a) * 0.125, 0.585, Math.sin(a) * 0.115, 0.088, 0.058, 0.088, '#fff8eb');
    }
    for (const side of [-1, 1]) part(r, up, 'wedge', side * 0.06, 0.555, -0.148 * W, 0.072, 0.082, 0.03, '#ffcf38', { rz: side * Math.PI / 2 });
    part(r, up, 'puff', 0, 0.555, -0.156 * W, 0.044, 0.044, 0.034, '#ff3535');
    for (const y of [0.42, 0.29]) part(r, up, 'puff', 0, y, -0.152 * W, 0.048, 0.048, 0.032, y > 0.36 ? '#38b6ff' : '#ffcf38');
  } else if (varsity) {
    // Tailored low-poly varsity / bomber jacket
    part(r, up, 'band', 0, 0.145, 0, 0.41 * W, 0.065, 0.286 * W, '#f0eadc');
    part(r, up, 'box', 0, 0.595, -0.005, 0.19, 0.05, 0.19, '#f0eadc');
    part(r, up, 'box', 0, 0.37, -0.148 * W, 0.026, 0.44, 0.02, '#f0eadc');
    part(r, up, 'box', -0.115 * W, 0.45, -0.152 * W, 0.072, 0.082, 0.018, '#ffd152');
  } else if (jacket) {
    // Tailored open low-poly jacket: flush tee strip + crisp lapels + collar (no square box corners!)
    part(r, up, 'box', 0, 0.36, -0.136 * W, 0.125 * W, 0.45, 0.026, '#f0ebe0');
    for (const side of [-1, 1]) {
      part(r, up, 'wedge', side * 0.076 * W, 0.495, -0.148 * W, 0.062, 0.15, 0.024, shirtDark, { rz: side * -0.16 });
    }
    part(r, up, 'box', 0, 0.595, 0.02, 0.21, 0.058, 0.17, shirtDark);
  } else if (hoodie) {
    // Crisp low-poly hoodie: squared waist hem, angled hood behind neck, kangaroo pocket & drawstrings
    part(r, up, 'band', 0, 0.145, 0, 0.41 * W, 0.065, 0.286 * W, shirtDark);
    part(r, up, 'wedge', 0, 0.59, 0.115 * W, 0.3 * W, 0.14, 0.17, shirtDark, { rx: -0.35 });
    part(r, up, 'box', 0, 0.24, -0.146 * W, 0.26 * W, 0.125, 0.032, shirtDark);
    for (const side of [-1, 1]) part(r, up, 'box', side * 0.048, 0.49, -0.154 * W, 0.013, 0.14, 0.012, '#f5f1e6');
  } else if (striped) {
    // Two clean chest stripes that follow the shape of the body + crisp collar
    part(r, up, 'band', 0, 0.43, -0.009 * W, 0.47 * W, 0.05, 0.297 * W, '#f2ece0');
    part(r, up, 'band', 0, 0.335, -0.006 * W, 0.433 * W, 0.05, 0.283 * W, '#f2ece0');
    part(r, up, 'box', 0, 0.595, -0.005, 0.18, 0.048, 0.18, '#f2ece0');
  } else {
    part(r, up, 'box', 0, 0.595, -0.005, 0.18, 0.048, 0.18, '#f2ece0');
  }

  if (L.vest) {
    part(r, up, 'torso', 0, 0.36, 0, 0.505 * W, 0.46, 0.34 * W, '#222632');
    for (const side of [-1, 1]) {
      part(r, up, 'box', side * 0.135 * W, 0.585, 0, 0.07, 0.072, 0.225 * W, '#222632');
      part(r, up, 'box', side * 0.115 * W, 0.24, -0.172 * W, 0.115, 0.095, 0.042, '#34394a');
    }
    part(r, up, 'box', 0, 0.455, -0.178 * W, 0.215 * W, 0.058, 0.022, '#eef2fa');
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
  const head = rotY(move(copy(up), 0, 0.785, -0.005), turn);
  rotX(head, down ? (p.base ? -0.5 : 0) : (p.pitch || 0) * 0.6 - lean);
  rotZ(head, wob(5));
  const [eyes, mouth] = expression(p, L, scared, down);
  const iris = Math.floor(pick(who(p), 17) * IRISES.length);
  body(r, head, 'phead', L.skin, 1.14 + pick(who(p), 61) * 0.1, 1.09 + pick(who(p), 67) * 0.07, 1.12, hairNumber(rgb(L.style === 'bald' ? '#5a3a22' : L.hair)), face(eyes, mouth, beardOf(who(p), L), iris));

  // Deterministic civilian glasses & facial hair (skip police/dale/clown)
  if (!['police', 'dale', 'clown'].includes(L.style)) {
    const hasGlasses = pick(who(p), 41) < 0.26;
    if (hasGlasses) {
      const frameCol = pick(who(p), 43) < 0.5 ? '#1a1920' : '#633f24';
      for (const side of [-1, 1]) {
        part(r, head, 'torus', side * 0.052, -0.012, -0.158, 0.088, 0.08, 0.018, frameCol);
        part(r, head, 'box', side * 0.128, -0.008, -0.075, 0.012, 0.014, 0.18, frameCol);
      }
      part(r, head, 'box', 0, -0.008, -0.158, 0.03, 0.012, 0.012, frameCol);
    }
  }
  hat(r, scale(head, 0.9, 0.97, 0.96), L);
}

const PLAIN = ['police', 'dale', 'clown'];
function beardOf(id, L) {
  if (L.style === 'dale') return 'beard';
  if (PLAIN.includes(L.style) || ['long', 'bun'].includes(L.style)) return 'none';
  const roll = pick(id, 53);
  return roll < 0.14 ? 'mustache' : roll < 0.27 ? 'beard' : roll < 0.36 ? 'goatee' : roll < 0.52 ? 'stubble' : 'none';
}

// What somebody's face looks like right now: which eyes, and which mouth
const MOODS = [['open', 'flat'], ['open', 'smile'], ['happy', 'smile'], ['happy', 'grin'], ['smug', 'smirk'], ['open', 'smirk'], ['sad', 'frown'], ['smug', 'flat']];
function expression(p, L, scared, down) {
  if (p.pose === 'dead') return ['dead', 'tongue'];
  if (p.pose === 'stun') return ['dizzy', 'wobbly'];
  if (p.pose === 'sleep') return ['shut', Math.sin(p.t * 1.6 + p.id) > 0 ? 'snore' : 'flat'];
  let [eyes, mouth] = L.style === 'police' ? ['open', 'flat'] : L.style === 'clown' ? ['happy', 'clown'] : L.style === 'dale' ? ['open', 'smile'] : MOODS[Math.floor(pick(who(p), 31) * MOODS.length)];
  if (p.flags & 8) [eyes, mouth] = ['drunk', 'crooked'];
  if (p.flags & 32) return ['shut', 'scream'];
  if (p.pose === 'cuffed') [eyes, mouth] = ['sad', 'frown'];
  if (LONG.includes(p.pose)) [eyes, mouth] = ['angry', 'teeth'];
  if (scared) [eyes, mouth] = ['scared', p.pose === 'up' ? 'wobbly' : 'scream'];
  else if ((p.t * 0.7 + p.id * 0.37) % 3 < 0.09) eyes = 'shut'; // blink
  if (p.voice > 0.05 && !down) mouth = p.voice > 0.6 ? 'talk3' : p.voice > 0.3 ? 'talk2' : 'talk1';
  return [eyes, mouth];
}

// `lift` swings the whole arm forward, `bend` folds the elbow.
function drawArms(r, p, up, { down, lean, s, stride, run, wob, sits, aiming, longSleeve, sleeveCol }) {
  const L = p.look, W = L.wide, pitch = p.pitch || 0, breathe = Math.sin(p.t * 1.7 + p.id) * 0.03;
  const sc = sleeveCol || L.shirt;
  const sleeveDark = tint(sc, 0.84);
  for (const side of p.hideArms ? [] : [-1, 1]) {
    let lift = -side * s * stride * 0.9 + breathe, bend = 0.25 + run * 1.1, out = side * 0.1, inward = 0, item = null;
    const calls = side > 0 && (p.pose === 'call' || p.pose === 'radio');
    if (sits && p.seat === 0 && !down && !calls) {
      // Hands on the wheel
      lift = 1.33 - lean + side * Math.sin(p.wheel || 0) * 0.2; bend = 0.34; out = 0; inward = side * 0.12 + Math.cos(p.wheel || 0) * side * 0.02;
    } else if (aiming) {
      lift = Math.PI / 2 - 0.06 + pitch - lean; bend = 0.05; out = 0; inward = side > 0 ? 0.18 : -0.48;
      if (side > 0) item = p.pose;
    } else if (p.pose === 'sit') {
      lift = 0.75 + Math.sin(p.t * 5 + side * 1.5) * 0.05; bend = 1.15; inward = side * 0.42; item = 'needle'; // knitting
    } else if (p.pose === 'cuffed') {
      lift = -0.6; bend = 0.3; out = -side * 0.22;
    } else if (side > 0 && POSES_WITH_ITEMS.includes(p.pose)) {
      lift = 0.45; bend = 1.25; item = p.pose;
    } else if (calls) {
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
    const arm = move(copy(up), side * 0.24 * W, 0.505, 0);
    rotZ(arm, out);
    rotY(arm, inward);
    rotX(arm, lift);
    // Shoulder and upper arm
    part(r, arm, 'puff', 0, -0.005, 0, 0.15, 0.16, 0.165, sc);
    body(r, arm, 'pupper', sc, side);
    if (L.style === 'police') {
      part(r, arm, 'box', side * 0.072, -0.1, 0, 0.014, 0.068, 0.056, '#ffd34d'); // police sleeve patch
    }
    rotX(move(arm, 0, -0.27, 0), bend);
    part(r, arm, 'puff', 0, 0, 0, 0.1, 0.1, 0.11, longSleeve ? sc : L.skin); // elbow
    body(r, arm, 'plower', longSleeve ? sc : L.skin, side);
    if (side < 0 && p.flags & 4) {
      part(r, arm, 'dome', 0, -0.25, 0, 0.088, 0.055, 0.092, '#b3202c', { rx: Math.PI });
    } else if (!item || !GRIPS[item]) {
      body(r, move(copy(arm), 0, -0.232, 0), 'phand', L.skin, side);
    }
    if ((p.flags & 3) === 2 || ((p.flags & 3) === 1 && side < 0)) {
      part(r, arm, 'torus', 0, -0.225, 0, 0.135, 0.135, 0.045, '#d3d8e4', { rx: Math.PI / 2, glow: 0.15 });
    }
    if (item === 'needle') {
      part(r, arm, 'hex', 0, -0.34, 0.02, 0.014, 0.26, 0.014, '#d3d8e4', { rx: 0.7, rz: side * 0.5 });
      if (side < 0) { part(r, arm, 'box', 0.06, -0.36, -0.03, 0.2, 0.012, 0.26, '#c97a9a', { rx: 0.3 }); part(r, arm, 'box', 0.06, -0.37, 0.14, 0.2, 0.2, 0.014, '#e0b03a', { rx: 0.2 }); }
    } else if (item) {
      const hand = rotX(move(copy(arm), 0, -0.3, -0.02), calls ? -lift - bend : -Math.PI / 2); // a walkie-talkie stays upright
      if (!LONG.includes(item) && !calls) rotX(hand, item === 'donuts' || item === 'package' ? 0.15 : item === 'cue' ? 1.05 : 0.5);
      drawItem(r, hand, item, { lit: !!(p.flags & 128), full: !!(p.flags & 256) });
      if (GRIPS[item] && !(side < 0 && p.flags & 4)) {
        const [x, y, z] = holdItem(r, hand, item, L.skin);
        part(r, hand, 'limb', x * 0.6, y * 0.6, z + 0.02, 0.07, 0.1, 0.07, longSleeve ? sc : L.skin, { rx: Math.PI / 2 });
      }
    }
  }
}

function hat(r, m, L) {
  const h = L.hair, hDark = tint(h, 0.8), hLight = tint(h, 1.15);
  const cap = () => part(r, m, 'haircap', 0, 0.092, 0.024, 0.326, 0.228, 0.322, h);
  if (L.style === 'short') {
    cap();
    part(r, m, 'band', 0, -0.008, 0.083, 0.318, 0.175, 0.19, h);
    // Crisp sculpted low-poly swept hair quiff
    part(r, m, 'wedge', -0.015, 0.168, -0.115, 0.23, 0.088, 0.15, hLight, { rx: 0.28, rz: -0.22 });
    part(r, m, 'wedge', 0.07, 0.155, -0.11, 0.14, 0.068, 0.115, h, { rx: 0.22, rz: 0.22 });
    for (const s of [-1, 1]) part(r, m, 'box', s * 0.144, 0.035, -0.054, 0.034, 0.1, 0.044, hDark); // sideburns
  }
  if (L.style === 'long') {
    cap();
    part(r, m, 'limb', 0, -0.085, 0.135, 0.335, 0.48, 0.142, h);
    for (const s of [-1, 1]) {
      part(r, m, 'limb', s * 0.15, -0.04, 0.02, 0.086, 0.34, 0.108, h, { rz: s * 0.08 });
      part(r, m, 'limb', s * 0.136, -0.16, 0.07, 0.09, 0.24, 0.102, hDark, { rz: s * 0.12 });
    }
    part(r, m, 'wedge', -0.055, 0.145, -0.112, 0.185, 0.068, 0.095, hLight, { rx: 0.24, rz: 0.22 });
    part(r, m, 'wedge', 0.075, 0.14, -0.112, 0.14, 0.062, 0.09, h, { rx: 0.24, rz: -0.24 });
  }
  if (L.style === 'bun') {
    cap();
    part(r, m, 'band', 0, -0.006, 0.083, 0.318, 0.17, 0.19, h);
    part(r, m, 'puff', 0, 0.255, 0.08, 0.165, 0.155, 0.165, h);
    part(r, m, 'torus', 0, 0.195, 0.075, 0.145, 0.145, 0.045, '#ff5c8a', { rx: Math.PI / 2 });
    part(r, m, 'wedge', -0.055, 0.14, -0.112, 0.16, 0.06, 0.085, hLight, { rx: 0.22, rz: 0.2 });
  }
  if (L.style === 'mohawk') {
    part(r, m, 'box', 0, 0.155, 0.01, 0.074, 0.072, 0.305, hDark);
    for (let i = 0; i < 5; i++) {
      part(r, m, 'wedge', 0, 0.24 - i * 0.01, -0.125 + i * 0.068, 0.075, 0.18, 0.095, i % 2 ? hLight : h, { rx: -0.3 + i * 0.15 });
    }
  }
  if (L.style === 'afro') {
    // Crisp faceted low-poly afro cloud + retro headband
    part(r, m, 'puff', 0, 0.23, 0.065, 0.54, 0.46, 0.5, h);
    for (const [x, y, z, s] of [
      [-0.2, 0.23, 0.03, 0.27], [0.2, 0.23, 0.03, 0.27],
      [-0.12, 0.34, 0.04, 0.26], [0.12, 0.34, 0.04, 0.26],
      [0, 0.18, 0.2, 0.29],
    ]) {
      part(r, m, 'puff', x, y, z, s, s, s, h);
    }
    part(r, m, 'torus', 0, 0.12, -0.005, 0.35, 0.35, 0.065, '#ff7a45', { rx: Math.PI / 2 - 0.14 });
  }
  if (L.style === 'clown') {
    for (const s of [-1, 1]) {
      for (const [y, z, big] of [[0.09, 0.02, 0.22], [-0.02, 0.07, 0.19], [0.16, 0.08, 0.185]]) {
        part(r, m, 'puff', s * 0.195, y, z, big, big, big, h);
      }
    }
    part(r, m, 'puff', 0, -0.015, -0.18, 0.082, 0.082, 0.082, '#ff2e2e', { glow: 0.24 });
  }
  if (L.style === 'cap') {
    part(r, m, 'dome', 0, 0.138, 0.008, 0.335, 0.185, 0.345, L.pants);
    part(r, m, 'visor', 0, 0.082, -0.195, 0.28, 0.032, 0.2, tint(L.pants, 0.8), { rx: 0.16 });
    part(r, m, 'box', 0, 0.135, -0.165, 0.082, 0.062, 0.018, '#f5f0e2');
    part(r, m, 'puff', 0, 0.232, 0.01, 0.036, 0.026, 0.036, tint(L.pants, 1.25));
  }
  if (L.style === 'police') {
    part(r, m, 'cyl', 0, 0.128, 0.005, 0.312, 0.075, 0.322, '#141a2c');
    part(r, m, 'peaked', 0, 0.198, 0, 0.4, 0.125, 0.41, '#22315c');
    part(r, m, 'visor', 0, 0.105, -0.175, 0.275, 0.03, 0.155, '#0b0d14', { rx: 0.18 });
    part(r, m, 'box', 0, 0.135, -0.16, 0.245, 0.015, 0.016, '#e0bc56');
    part(r, m, 'box', 0, 0.182, -0.19, 0.058, 0.072, 0.026, '#ffd34d', { glow: 0.32 });
  }
  if (L.style === 'dale') {
    part(r, m, 'band', 0, 0.005, 0.068, 0.316, 0.14, 0.184, h); // bald on top, hair around the back
    part(r, m, 'head', 0, -0.125, -0.072, 0.275, 0.175, 0.205, h);
    part(r, m, 'arc', 0, -0.068, -0.164, 0.185, 0.085, 0.045, hDark);
  }
}

// ---- Hands. Four fingers and a thumb that close around whatever they're holding ----
// A piece of finger from a to b
function bone(r, m, a, b, wide, color) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...d), y = d.map((v) => v / long);
  const up = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let x = [up[1] * y[2] - up[2] * y[1], up[2] * y[0] - up[0] * y[2], up[0] * y[1] - up[1] * y[0]];
  const l = Math.hypot(...x); x = x.map((v) => v / l);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const k = mul(m, new Float32Array([...x, 0, ...y, 0, ...z, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]));
  r.add('limb', scale(k, wide, long + wide * 0.55, wide), color, 0);
}

// Where the thing you hold is thickest for your fingers: middle x, y, z, then half its width and half its depth.
// `along`: it points forward, like a flashlight. `across`: a carrying handle. `flat`: it sits on your open hand.
const GRIPS = {
  gun: { at: [0, -0.034, 0.012], w: 0.018, d: 0.028, trigger: true },
  taser: { at: [0, -0.034, 0.012], w: 0.019, d: 0.028, trigger: true },
  shotgun: { at: [0, -0.03, 0.034], w: 0.02, d: 0.03, trigger: true },
  tommy: { at: [0, -0.04, 0.014], w: 0.018, d: 0.027, trigger: true },
  blaster: { at: [0, -0.04, 0.014], w: 0.018, d: 0.027, trigger: true },
  shrooms: { at: [0, 0.005, -0.025], w: 0.042, d: 0.026 },
  beer: { at: [0, 0.035, -0.03], w: 0.045, d: 0.045 },
  whiskey: { at: [0, 0.035, -0.03], w: 0.041, d: 0.041 },
  cocktail: { at: [0, 0.03, -0.03], w: 0.034, d: 0.034 },
  regret: { at: [0, 0.03, -0.03], w: 0.047, d: 0.047 },
  water: { at: [0, 0.03, -0.03], w: 0.036, d: 0.036 },
  coffee: { at: [0, 0.025, -0.025], w: 0.037, d: 0.037 },
  soda: { at: [0, 0.025, -0.03], w: 0.035, d: 0.035 },
  hotdog: { at: [0, 0.01, -0.03], w: 0.045, d: 0.034 },
  zoomies: { at: [0, 0.02, -0.025], w: 0.03, d: 0.03 },
  moongum: { at: [0, 0.012, -0.02], w: 0.031, d: 0.014 },
  numbskulls: { at: [0, 0.01, -0.025], w: 0.042, d: 0.024 },
  cash: { at: [0, 0.0, -0.02], w: 0.036, d: 0.018 },
  wallet: { at: [0, 0.01, -0.02], w: 0.061, d: 0.014 },
  walkie: { at: [0, 0.0, -0.01], w: 0.032, d: 0.022 },
  scanner: { at: [0, 0.01, -0.012], w: 0.045, d: 0.022 },
  cutters: { at: [0, -0.03, -0.03], w: 0.038, d: 0.013 },
  cuffs: { at: [0, 0.0, -0.03], w: 0.012, d: 0.012 },
  key: { at: [0, 0.0, -0.02], w: 0.014, d: 0.01 },
  paperclip: { at: [0, -0.005, -0.02], w: 0.014, d: 0.008 },
  darts: { at: [0, 0.018, -0.045], w: 0.009, d: 0.009 },
  hand: { at: [0, -0.005, -0.02], w: 0.033, d: 0.022 },
  torch: { at: [0, 0.03, -0.04], w: 0.022, d: 0.022, along: true },
  cue: { at: [0, 0.02, 0.05], w: 0.018, d: 0.018, along: true },
  gascan: { at: [0, 0.012, 0], w: 0.014, d: 0.014, along: true },
  bucket: { at: [0, 0.012, 0], w: 0.013, d: 0.013, along: true },
  boombox: { at: [0, 0.026, -0.03], w: 0.015, d: 0.01, across: true },
  donuts: { flat: 0.032 }, package: { flat: 0.024 }, matches: { flat: 0.016 },
};
const SUPPORT = { // the other hand on a gun
  gun: { at: [0, -0.044, 0.004], w: 0.036, d: 0.04, left: true, over: true },
  shotgun: { at: [0, 0.034, -0.33], w: 0.027, d: 0.027, along: true, left: true, side: true },
  tommy: { at: [0, -0.014, -0.315], w: 0.018, d: 0.023, left: true },
  blaster: { at: [0, -0.014, -0.315], w: 0.018, d: 0.023, left: true },
};

// Closes a hand around something. Answers where the wrist is.
function grip(r, m, g, skin, back = 0) {
  const [x, y, z] = g.at, { w, d } = g, k = move(copy(m), x, y, z + back), dark = tint(skin, 0.93);
  if (g.left) scale(k, -1, 1, 1);
  if (g.across) scale(rotY(k, -Math.PI / 2), 1, -1, 1);
  if (g.along || g.across) rotX(k, -Math.PI / 2);
  const T = 0.0225, near = w < 0.012 ? -0.004 : -Math.min(w, 0.03);
  for (let i = 0; i < 4; i++) {
    const h = (1.5 - i) * 0.0215, c = i % 2 ? dark : skin, t = T * [0.98, 1.04, 1, 0.88][i], o = t * 0.4;
    const knuckle = [w + o + 0.003, h + 0.002, d * 0.35 + 0.006];
    if (g.trigger && !i) {
      // One finger where it shouldn't be yet
      bone(r, k, [w * 0.7, h + 0.01, -d - 0.046], [w + o, h + 0.004, -d * 0.3], t * 0.92, c);
      continue;
    }
    const bend = [w + o, h, -d - o * 0.6], over = [near, h, -d - o];
    bone(r, k, bend, knuckle, t, c);
    bone(r, k, over, bend, t * 0.95, c);
    if (w >= 0.012) bone(r, k, [-w - o * 0.8, h, -d * 0.45], over, t * 0.88, c);
  }
  // The palm goes around the back, and the thumb over the top
  part(r, k, 'bevel', w + 0.012, -0.004, d * 0.6 + 0.014, 0.034, 0.088, 0.05, skin, { ry: 0.35 });
  if (!g.over) part(r, k, 'bevel', w * 0.55 + 0.006, -0.008, d + 0.014, w + 0.034, 0.08, 0.03, skin);
  const top = g.side ? 0.03 : 0.042, base = [w * 0.6, top - 0.012, d + 0.014];
  const joint = [-w * 0.45 - 0.004, top + 0.004, d + 0.011];
  bone(r, k, joint, base, 0.027, skin);
  bone(r, k, [-w - 0.007, top + 0.008, d * 0.2 - 0.012], joint, 0.023, skin);
  const wrist = g.along ? [w * 0.7 + 0.008, 0, 0.055] : g.across ? [0.01, 0.0, 0.055] : [w * 0.7 + 0.008, -0.034, d + 0.03];
  return [x + (g.left ? -1 : 1) * wrist[0], y + wrist[1], z + back + wrist[2]];
}

// An open hand, palm down
function openHand(r, m, skin) {
  const dark = tint(skin, 0.93);
  part(r, m, 'bevel', 0, -0.035, 0.012, 0.09, 0.034, 0.1, skin);
  for (let i = 0; i < 4; i++) {
    const f = rotY(rotX(move(copy(m), -0.033 + i * 0.022, -0.032, -0.038), 0.1), (1.5 - i) * 0.09), long = [0.072, 0.084, 0.079, 0.06][i], c = i % 2 ? dark : skin;
    part(r, f, 'limb', 0, 0, -long * 0.4, 0.0225, long, 0.024, c, { rx: Math.PI / 2 });
    part(r, f, 'limb', 0, -0.007, -long * 0.95, 0.0205, long * 0.62, 0.022, c, { rx: Math.PI / 2 - 0.3 });
  }
  const th = rotY(move(copy(m), -0.046, -0.038, 0.022), 0.75);
  part(r, th, 'limb', 0, 0, -0.03, 0.026, 0.082, 0.028, skin, { rx: Math.PI / 2 });
  return [0.01, -0.06, 0.08];
}

// The hand that goes with an item, or an empty one. Answers where the wrist is.
export function holdItem(r, m, item, skin) {
  const g = GRIPS[item];
  if (!g) return openHand(r, m, skin);
  if (!g.flat) return grip(r, m, g, skin);
  const [x, y, z] = openHand(r, move(copy(m), 0, g.flat, -0.03), skin);
  return [x, y + g.flat, z - 0.03];
}
// Pinched between your fingers, like a cuff you're about to put on somebody
export const pinch = (r, m, skin) => grip(r, m, { at: [0, 0, 0], w: 0.009, d: 0.012 }, skin);

// What you see of yourself: your right arm (and left, on guns) and whatever you're holding.
export function drawHands(r, camera, v) {
  const m = copy(camera);
  const aiming = LONG.includes(v.item), long = BOTH_HANDS.includes(v.item);
  const a = v.ads;
  rotX(rotY(m, v.swayX * 1.6 * (1 - a)), v.swayY * -1.2 * (1 - a)); // your hands turn a little later than you do
  move(m, 0.17 * (1 - a) + v.swayX, -0.15 * (1 - a) - (v.item === 'tommy' || v.item === 'blaster' ? 0.112 : long ? 0.097 : 0.0915) * a + v.swayY - v.lower * 0.35, -0.42 + 0.02 * a + v.kick * 0.07);
  rotX(m, v.kick * 0.22 - v.lower * 0.9 + (v.reload > 0 ? Math.sin(v.reload * Math.PI) * 0.45 : 0));
  rotZ(m, v.reload > 0 ? Math.sin(v.reload * Math.PI) * 0.5 : 0);
  if (!v.item) { move(m, 0.01, 0.045, -0.05); rotX(m, 0.3); rotY(m, 0.3); rotZ(m, 0.3); }
  else if (v.item === 'cue') { rotY(m, 0.2 - (v.use || 0) * 1.4); rotX(m, 0.85 - (v.use || 0) * 0.85); move(m, 0, 0, -(v.use || 0) * 0.15); }
  else if (v.item === 'darts') { move(m, -0.02, 0.05 + (v.pull || 0) * 0.05, (v.pull || 0) * 0.12 - (v.use || 0) * 0.24); rotX(m, (v.use || 0) * -0.2); }
  else if (v.item === 'gascan') { move(m, 0.02, 0.05 + v.pour * 0.13, -0.16); rotY(m, 0.25); rotX(m, -v.pour * 0.95); }
  else if (v.item === 'bucket') { const go = v.use || 0; move(m, 0.03 - go * 0.06, 0.05 + go * 0.1, -0.24 - go * 0.16); rotY(m, 0.25); rotX(m, -go * 1.25); }
  else if (v.item === 'boombox') move(m, -0.02, 0.07 + (v.use || 0) * 0.2, -0.2);
  else if (!aiming) { move(m, -0.03 + (v.use || 0) * -0.1, -0.02 + (v.use || 0) * 0.07, (v.use || 0) * 0.16); rotX(m, 0.15 + (v.use || 0) * 0.5); rotY(m, 0.15); }
  const sleeve = v.look.shirt, skin = v.look.skin, cuff = tint(sleeve, 0.82);
  const drop = v.reload > 0.12 && v.reload < 0.72 ? (v.reload < 0.42 ? (v.reload - 0.12) / 0.3 : (0.72 - v.reload) / 0.3) : 0;
  if (v.item) drawItem(r, m, v.item, { slide: v.kick * 0.045, mag: drop * 0.24, ready: v.ready, lit: v.lit, full: v.full });
  // Crisp flat-shaded low-poly right hand & arm
  const [wx, wy, wz] = holdItem(r, m, v.item, skin);
  const arm = rotX(rotY(move(copy(m), wx, wy, wz), 0.16), 0.5);
  part(r, arm, 'limb', 0, 0, 0.1, 0.07, 0.26, 0.074, skin, { rx: Math.PI / 2 });
  part(r, arm, 'cyl', 0, 0, 0.175, 0.088, 0.026, 0.092, cuff, { rx: Math.PI / 2 });
  part(r, arm, 'limb', 0, 0, 0.31, 0.116, 0.32, 0.12, sleeve, { rx: Math.PI / 2 });
  if (aiming && !v.lost) {
    // The other hand: under the front of a long gun, or wrapped around the first one
    const l = move(copy(m), 0, -drop * (long ? 0.12 : 0.24), long ? drop * 0.22 : 0);
    const [lx, ly, lz] = grip(r, l, SUPPORT[v.item] || SUPPORT.gun, skin, v.item === 'shotgun' ? v.kick * 0.072 : 0);
    const la = rotX(rotY(move(l, lx, ly, lz), -0.5), 0.5);
    part(r, la, 'limb', 0, 0, 0.1, 0.07, 0.26, 0.074, skin, { rx: Math.PI / 2 });
    part(r, la, 'cyl', 0, 0, 0.07, 0.078, 0.022, 0.082, '#22242c', { rx: Math.PI / 2 }); // wristwatch band
    part(r, la, 'box', 0, 0.04, 0.07, 0.028, 0.008, 0.03, '#e8edf5'); // watch face
    part(r, la, 'cyl', 0, 0, 0.185, 0.086, 0.026, 0.09, cuff, { rx: Math.PI / 2 });
    part(r, la, 'limb', 0, 0, 0.32, 0.114, 0.32, 0.118, sleeve, { rx: Math.PI / 2 });
  }
}
