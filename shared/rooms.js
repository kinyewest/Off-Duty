// Lucky's Laundry, and the little rooms behind the doors that only open for friends. See town.js for where they are.
import { HIDEOUTS, LAUNDRY, ROOM, REGULARS } from './town.js';
import { SHOPS, postOf } from './shops.js';

const SOCKS = [0xd8553f, 0x3f86c4, 0xe0b03a, 0x53a05f, 0x9458b5, 0xe08bb0, 0xf1ead8, 0x2f3646];

export function buildLaundry({ box, deco, solid, show, signs, lights, spots, MAT, CURB, rnd }, color) {
  const { x0, x1, z0, z1, h, door } = LAUNDRY, a = -375 / 7, b = -225 / 7, floor = CURB + 0.01, t = 0.3, brick = { mat: MAT.brick }, MINT = 0xb9d8c8;
  const of = (list) => list[Math.floor(rnd() * list.length)];
  // The rest of the building, around the part you can walk into
  box(a, 0, z0, x0, h, z0 + 12, color, brick);
  box(x1, 0, z0, b, h, z0 + 12, color, brick);
  box(x0, 0, z1, x1, h, z0 + 12, color, brick);
  let from = x0;
  for (const [l, r, lo, hi] of [[x0 + 0.4, door - 1.2, 0.9, 2.65], [door - 0.85, door + 0.85, 0, 2.65], [door + 1.25, x1 - 0.7, 0.9, 2.65]]) {
    box(from, 0, z0, l, h, z0 + t, color, brick);
    box(l, hi, z0, r, h, z0 + t, color, brick);
    if (lo) {
      box(l, 0, z0, r, lo, z0 + t, color, brick);
      solid(l, lo, z0, r, hi, z0 + t, { glass: true });
      const n = Math.max(1, Math.round((r - l) / 2));
      for (let i = 0; i <= n; i++) deco(l + ((r - l) * i) / n - 0.04, lo, z0 + 0.1, l + ((r - l) * i) / n + 0.04, hi, z0 + 0.2, 0xe5ddcb);
      deco(l, lo - 0.07, z0 - 0.06, r, lo, z0 + 0.36, 0xe5ddcb);
    }
    from = r;
  }
  box(from, 0, z0, x1, h, z0 + t, color, brick);
  for (const s of [-0.85, 0.85]) deco(door + s - 0.07, CURB, z0 - 0.04, door + s + 0.07, 2.7, z0 + t + 0.04, 0x2c5f57);
  deco(x0, 0, z0, x1, floor, z1, 0xd4d8cf, { mat: MAT.tile });
  deco(x0, 3.4, z0 + t, x1, 3.48, z1, 0xc9ccc4);
  for (const [ax, az, bx, bz] of [[x0, z0 + t, x0 + 0.02, z1], [x1 - 0.02, z0 + t, x1, z1], [x0, z1 - 0.02, x1, z1]]) {
    deco(ax, 0, az, bx, 3.4, bz, MINT, { mat: MAT.rough });
    deco(ax - 0.004, 1.15, az - 0.004, bx + 0.004, 1.27, bz + 0.004, 0x2c5f57);
  }

  // Washers down the west side and dryers along the back
  const machine = (x, z, east, dryer, i) => {
    const w = 0.43, d = 0.4, face = east ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], out = d + 0.01, fx = east ? x + out : x, fz = east ? z : z - out;
    for (const y of dryer ? [0.62, 1.62] : [0.62]) {
      show('bevel', x, y, z, east ? d * 2 : w * 2, 0.98, east ? w * 2 : d * 2, dryer ? 0xd9dde4 : 0xeef1f5);
      show('cyl', fx, y - 0.04, fz, 0.6, 0.05, 0.6, 0xa7adba, { rot: face });
      show('cyl', east ? fx + 0.012 : fx, y - 0.04, east ? fz : fz - 0.012, 0.46, 0.05, 0.46, dryer ? 0x3b2a22 : 0x35607a, { rot: face, glow: (i * 7 + (y > 1 ? 3 : 0)) % 4 === 0 ? 0.55 : 0.12 });
      const c = of(SOCKS); // somebody's laundry
      show('puff', east ? fx + 0.02 : fx, y - 0.12, east ? fz : fz - 0.02, east ? 0.06 : 0.3, 0.2, east ? 0.3 : 0.06, c);
      show('box', east ? fx : fx - 0.25, y + 0.38, east ? fz - 0.25 : fz, east ? 0.03 : 0.12, 0.06, east ? 0.12 : 0.03, (i + (y > 1)) % 3 ? 0x63d471 : 0xff5a4f, { glow: 0.9 });
      show('cyl', east ? fx : fx + 0.2, y + 0.38, east ? fz + 0.2 : fz, 0.11, 0.04, 0.11, 0x33363f, { rot: face });
    }
  };
  for (let i = 0; i < 9; i++) machine(x0 + 0.42, 38.0 + i * 0.95, true, false, i);
  solid(x0, 0, 37.5, x0 + 0.86, 1.12, 46.1);
  for (let i = 0; i < 9; i++) machine(-44.9 + i * 0.95, z1 - 0.42, false, true, i);
  solid(-45.4, 0, z1 - 0.86, -36.8, 2.12, z1);
  signs.push({ text: 'NO DYEING. NO DYING.', w: 3.6, h: 0.36, face: 'e', color: '#8c1f2b', x: x0 + 0.03, y: 2.1, z: 41.5 });
  signs.push({ text: 'LOST SOCKS: 4,812', w: 3, h: 0.34, face: 'n', color: '#2c5f57', x: -41, y: 2.75, z: z1 - 0.03 });
  signs.push({ text: 'IF IT SHRANK, IT WAS LIKE THAT', w: 4.6, h: 0.3, face: 'n', color: '#8c1f2b', x: -41, y: 2.4, z: z1 - 0.03 });

  // Folding table, baskets, and a machine that sells tiny boxes of soap
  box(-43.4, 0.8, 41.4, -41.9, 0.9, 44.3, 0xe9e4d6);
  for (const [x, z] of [[-43.3, 41.5], [-42, 41.5], [-43.3, 44.2], [-42, 44.2]]) deco(x - 0.05, CURB, z - 0.05, x + 0.05, 0.8, z + 0.05, 0x8d9099);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3 + (k % 2); i++) show('bevel', -42.9 + (k % 2) * 0.6, 0.93 + i * 0.065, 41.9 + k * 0.6, 0.42, 0.06, 0.34, of(SOCKS));
  for (const [x, z] of [[-41.2, 45.6], [-44.6, 45.9], [-39.2, 38.2]]) {
    show('cup', x, 0.36, z, 0.72, 0.46, 0.72, 0xf1ead8);
    for (let i = 0; i < 4; i++) show('puff', x + (rnd() - 0.5) * 0.3, 0.58 + rnd() * 0.06, z + (rnd() - 0.5) * 0.3, 0.3, 0.18, 0.28, of(SOCKS));
  }
  box(x1 - 0.8, CURB, 38.0, x1, 1.95, 39.1, 0x2c5f57);
  deco(x1 - 0.83, 0.75, 38.12, x1 - 0.8, 1.8, 38.98, 0xcfeee4, { glow: 0.7 });
  for (let i = 0; i < 12; i++) show('box', x1 - 0.85, 0.88 + (i % 4) * 0.24, 38.27 + Math.floor(i / 4) * 0.28, 0.03, 0.15, 0.16, of(SOCKS), { glow: 0.3 });
  signs.push({ text: 'SOAP $9', w: 0.9, h: 0.2, face: 'w', color: '#fff4e2', x: x1 - 0.82, y: 0.45, z: 38.55 });

  // ---- The Knitting Circle --------------------------------------------------------------
  const cx = -36.3, cz = 42.4;
  show('hex', cx, floor + 0.01, cz, 4.4, 0.02, 4.4, 0x7a2533); show('hex', cx, floor + 0.02, cz, 3.7, 0.02, 3.7, 0xc97a9a); show('hex', cx, floor + 0.03, cz, 2.6, 0.02, 2.6, 0xf1ead8);
  const agnes = postOf(SHOPS.circle);
  for (const [p, c] of [[agnes, 0x7a2533], ...REGULARS.filter((r) => r.sits).map((r) => [r, 0x4f6a58])]) {
    const s = Math.sin(p.yaw), k = Math.cos(p.yaw), rot = [0, p.yaw, 0];
    const put = (shape, x, y, z, sx, sy, sz, col, tilt = 0) => show(shape, p.x + x * k + z * s, y, p.z - x * s + z * k, sx, sy, sz, col, { rot: tilt ? [tilt, p.yaw, 0] : rot });
    put('bevel', 0, 0.32, 0.12, 0.74, 0.4, 0.7, c); put('bevel', 0, 0.86, 0.42, 0.78, 1.1, 0.2, c); // an armchair
    for (const e of [-0.4, 0.4]) put('bevel', e, 0.5, 0.1, 0.16, 0.5, 0.74, c);
    put('puff', 0, 0.55, 0.14, 0.6, 0.12, 0.56, 0xf1ead8);
  }
  show('hex', cx - 0.1, 0.34, cz, 0.1, 0.45, 0.1, 0x4a2c20, { mat: MAT.wood }); show('hex', cx - 0.1, 0.58, cz, 0.74, 0.05, 0.74, 0x6b4329, { mat: MAT.wood });
  solid(cx - 0.4, 0, cz - 0.32, cx + 0.2, 0.6, cz + 0.32);
  [[-0.28, -0.12, 0xd8553f], [-0.05, 0.16, 0x3f86c4], [0.08, -0.14, 0xe0b03a], [-0.24, 0.12, 0x9458b5]].forEach(([x, z, c]) => {
    show('puff', cx + x, 0.68, cz + z, 0.17, 0.17, 0.17, c);
    for (const r of [-0.5, 0.5]) show('hex', cx + x + r * 0.06, 0.76, cz + z, 0.012, 0.3, 0.012, 0xd3d8e4, { rot: [0.3, 0, r] });
  });
  for (const [x, z, c] of [[-33.1, 45.2, 0x4f8a5b], [-33.4, 45.6, 0xd8a23a], [-32.9, 45.8, 0xc4513f], [-33.2, 45.45, 0x3f76a8]]) show('puff', x, 0.3 + (c === 0x3f76a8 ? 0.3 : 0), z, 0.4, 0.38, 0.4, c);
  show('cone', -33.3, 0.17, 40.0, 0.4, 0.1, 0.4, 0x4a2c20); show('hex', -33.3, 0.95, 40.0, 0.05, 1.6, 0.05, 0x4a2c20);
  show('cup', -33.3, 1.85, 40.0, 0.56, 0.36, 0.56, 0xe8c48a, { rot: [Math.PI, 0, 0], glow: 0.7 }); show('puff', -33.3, 1.78, 40.0, 0.2, 0.2, 0.2, 0xfff0c0, { glow: 1.6 });
  lights.push({ x: -33.6, y: 1.9, z: 40.4, color: [1.0, 0.74, 0.46], power: 1.7, radius: 6.5, inside: true });
  signs.push({ text: 'THE KNITTING CIRCLE', w: 3.8, h: 0.42, face: 'w', color: '#7a2533', x: x1 - 0.03, y: 2.6, z: cz });
  signs.push({ text: 'EVERY NIGHT · NO QUESTIONS', w: 3.4, h: 0.24, face: 'w', color: '#7a2533', x: x1 - 0.03, y: 2.24, z: cz });
  [0xd8553f, 0xf1ead8, 0x3f86c4, 0xe0b03a, 0x53a05f].forEach((c, i) => deco(x1 - 0.05, 1.4, cz - 1.05 + i * 0.42, x1 - 0.02, 1.98, cz - 0.63 + i * 0.42, c)); // the scarf nobody's allowed to touch

  // Downstairs
  const d = -34.2;
  deco(d - 0.62, CURB, z1 - 0.08, d + 0.62, 2.36, z1, 0x4a2c20, { mat: MAT.wood }); deco(d - 0.52, CURB, z1 - 0.12, d + 0.52, 2.26, z1 - 0.06, 0x3a5a52, { mat: MAT.wood });
  deco(d - 0.52, CURB, z1 - 0.13, d + 0.52, CURB + 0.03, z1 - 0.1, 0xffb347, { glow: 1.4 }); show('puff', d + 0.4, 1.1, z1 - 0.15, 0.08, 0.08, 0.08, 0xe0bc56);
  signs.push({ text: 'BASEMENT. NOTHING DOWN HERE', w: 2.1, h: 0.2, face: 'n', color: '#7a2533', x: d, y: 2.55, z: z1 - 0.03 });

  for (const [x, z] of [[-43.5, 39.6], [-43.5, 44.6], [-38.2, 41.8]]) {
    deco(x - 0.9, 3.32, z - 0.13, x + 0.9, 3.4, z + 0.13, 0xeaf6ff, { glow: 1.5 });
    lights.push({ x, y: 3, z, color: [0.84, 0.95, 0.98], power: 1.35, radius: 7.5, inside: true });
  }
}

// ---- Behind the doors ---------------------------------------------------------------------
// `at` puts something in the room, measured from its northwest corner.
const LAIRS = {
  hotel: {
    wall: 0x7d3b41, floor: 0x5b2530, bed: 0xd8d2c0, lamp: [1.0, 0.72, 0.46], text: 'ROOM 0', small: 'IT ISN\'T ON THE LIST',
    fill(put, text) {
      put('bevel', 0.5, 0.42, 1.4, 0.62, 0.6, 1.2, 0x4a2c20); put('bevel', 0.45, 1.0, 1.4, 0.4, 0.5, 0.7, 0x24212b); put('box', 0.66, 1.0, 1.4, 0.02, 0.36, 0.52, 0x7fd4ff, { glow: 0.6 });
      for (const [x, c] of [[2.4, 0xd8a23a], [3.6, 0x4f8a5b]]) { put('box', x, 1.75, 0.05, 0.86, 0.66, 0.05, 0xc9a54a); put('box', x, 1.75, 0.08, 0.72, 0.52, 0.03, c); put('puff', x, 1.65, 0.1, 0.3, 0.2, 0.02, 0xf1ead8); }
      put('bevel', 3.2, 0.36, 5.2, 0.7, 0.5, 0.6, 0x3f5b45); put('bevel', 3.2, 0.8, 5.5, 0.7, 0.7, 0.16, 0x3f5b45); text('DO NOT DISTURB. EVER', 1.5, 2.55, 5.94, 1.9, 'n');
    },
  },
  mattress: {
    wall: 0x5b6fa0, floor: 0x8a7a5a, bed: 0xf1ead8, lamp: [1.0, 0.82, 0.56], text: 'THE NAP LAB', small: 'EVERYTHING IS A BED IF YOU\'RE BRAVE',
    fill(put) {
      [0xf1ead8, 0xc97a9a, 0xd8e4f0, 0xe0b03a, 0xf1ead8, 0x53a05f].forEach((c, i) => put('bevel', 1.2 + (i % 2) * 0.06, 0.24 + i * 0.25, 1.15, 2.0, 0.24, 1.5, c));
      for (let i = 0; i < 4; i++) put('bevel', 3.1 + i * 0.3, 1.08, 0.5 + (i % 2) * 0.05, 0.24, 1.9, 0.9, [0xd8e4f0, 0xf1ead8, 0xc97a9a, 0xd8e4f0][i], { rz: -0.08 });
      for (const [x, z, c] of [[3.4, 5.2, 0xd8553f], [4.0, 5.3, 0x3f86c4], [3.7, 4.95, 0xe0b03a]]) put('puff', x, 0.26, z, 0.7, 0.3, 0.5, c);
    },
  },
  tattoo: {
    wall: 0x35323f, floor: 0x24212b, bed: 0x4f8a5b, lamp: [0.85, 0.55, 1.0], text: 'NO REGERTS', small: 'NO REFUNDS EITHER',
    fill(put, text) {
      put('hex', 1.5, 0.3, 1.5, 0.6, 0.3, 0.6, 0x8d9099); put('bevel', 1.5, 0.56, 1.5, 0.7, 0.18, 1.5, 0x7a2533); put('bevel', 1.5, 0.92, 0.72, 0.66, 0.8, 0.16, 0x7a2533, { rx: -0.35 });
      for (let i = 0; i < 9; i++) { const c = [0xf1ead8, 0xe9dcb8][i % 2], x = 2.7 + (i % 5) * 0.52, y = 1.45 + (i > 4) * 0.58; put('box', x, y, 0.04, 0.42, 0.5, 0.02, c); put(['puff', 'cone', 'ring', 'wedge', 'hex'][i % 5], x, y, 0.06, 0.22, 0.24, 0.03, [0xc4513f, 0x2f3b57, 0x4f8a5b][i % 3]); }
      put('box', 0.4, 0.95, 3.4, 0.6, 0.06, 1.1, 0x59607a); for (let i = 0; i < 6; i++) put('hex', 0.4, 1.06, 3.0 + i * 0.16, 0.07, 0.16, 0.07, SOCKS[i], { glow: 0.2 });
      text('WASH YOUR HANDS', 0.04, 1.7, 3.4, 1.6, 'e');
    },
  },
  noodle: {
    wall: 0xb0563a, floor: 0x6e6a5e, bed: 0xe9dcb8, lamp: [1.0, 0.78, 0.5], text: 'STAFF NOODLES', small: 'THE BROTH KNOWS YOUR SECRETS',
    fill(put) {
      put('bevel', 1.6, 0.52, 0.55, 2.6, 0.8, 0.8, 0x9aa0ae); for (const [x, c] of [[0.8, 0x59607a], [1.6, 0x7a4b2d], [2.4, 0x59607a]]) { put('cyl', x, 1.12, 0.55, 0.5, 0.4, 0.5, c); put('cyl', x, 1.33, 0.55, 0.42, 0.02, 0.42, 0xe8b468, { glow: 0.3 }); }
      put('box', 1.6, 1.95, 0.22, 2.8, 0.05, 0.4, 0x6b4329); for (let i = 0; i < 7; i++) put('cup', 0.5 + i * 0.36, 2.06, 0.22, 0.26, 0.16, 0.26, i % 2 ? 0xf1ead8 : 0xc4513f);
      for (const [x, y, z] of [[3.7, 0.36, 0.6], [4.2, 0.36, 0.7], [3.95, 0.72, 0.62]]) put('soft', x, y, z, 0.56, 0.42, 0.44, 0xe9dcb8);
    },
  },
  gym: {
    wall: 0x4b5a6e, floor: 0x33363f, bed: 0xc4513f, lamp: [0.86, 0.94, 1.0], text: 'NO PAIN NO RENT', small: 'PLEASE STOP CRYING ON THE EQUIPMENT',
    fill(put) {
      put('hex', 1.4, 2.7, 1.5, 0.03, 0.6, 0.03, 0x9aa0ae); put('cyl', 1.4, 1.75, 1.5, 0.42, 1.3, 0.42, 0x8c2f39); put('cyl', 1.4, 1.75, 1.5, 0.43, 0.08, 0.43, 0xf1ead8);
      put('box', 3.4, 0.55, 0.4, 1.9, 0.08, 0.4, 0x24212b); put('box', 3.4, 0.95, 0.35, 1.9, 0.08, 0.4, 0x24212b);
      for (const y of [0.68, 1.08]) for (let i = 0; i < 4; i++) { const x = 2.75 + i * 0.44; put('hex', x, y, 0.38, 0.05, 0.3, 0.05, 0xd3d8e4, { rz: Math.PI / 2 }); for (const s of [-0.13, 0.13]) put('hex', x + s, y, 0.38, 0.18, 0.09, 0.18, 0x3a3e4a, { rz: Math.PI / 2 }); }
      put('box', 0.02, 1.4, 3.4, 0.02, 2.02, 1.92, 0x24212b); put('box', 0.03, 1.4, 3.4, 0.03, 1.9, 1.8, 0x86aebe);
      for (const [z, w] of [[3.05, 0.16], [3.4, 0.06]]) put('box', 0.05, 1.42, z, 0.01, 1.3, w, 0xe3f3fa, { rx: 0.5, glow: 0.12 }); put('bevel', 3.4, 0.2, 5.0, 1.8, 0.08, 0.7, 0x3f86c4);
    },
  },
  basement: {
    wall: 0x4a4038, floor: 0x3a342e, bed: 0xc97a9a, lamp: [0.62, 0.95, 0.66], text: 'KNITTING SUPPLIES', small: 'COUNT YOUR FINGERS BEFORE YOU LEAVE',
    fill(put, text) {
      put('box', 1.8, 0.82, 1.5, 1.9, 0.08, 1.0, 0x6b4329); for (const [x, z] of [[1, 1.1], [2.6, 1.1], [1, 1.9], [2.6, 1.9]]) put('box', x, 0.45, z, 0.08, 0.7, 0.08, 0x4a2c20); // counting table
      for (let i = 0; i < 7; i++) put('bevel', 1.15 + (i % 4) * 0.36, 0.9 + (i > 3) * 0.07, 1.4 + (i > 3) * 0.1, 0.28, 0.08, 0.15, 0x78b05e);
      put('bevel', 2.45, 0.95, 1.6, 0.2, 0.18, 0.26, 0x33363f); put('puff', 1.3, 0.98, 1.75, 0.22, 0.22, 0.22, 0xd8553f);
      put('box', 2.4, 1.75, 0.04, 2.6, 1.1, 0.03, 0xa9825a); // everybody she knows, and how
      const pins = [[1.4, 2.0], [2.0, 1.5], [2.5, 2.05], [3.0, 1.55], [3.4, 2.0]];
      pins.forEach(([x, y], i) => { put('box', x, y, 0.07, 0.24, 0.28, 0.01, 0xf1ead8); put('head', x, y + 0.02, 0.08, 0.11, 0.13, 0.02, [0xf1c9a5, 0x9a6440, 0xe0ac7e, 0x6f4529, 0xc68b5c][i]); if (i) { const [ax, ay] = pins[i - 1], l = Math.hypot(x - ax, y - ay); put('box', (x + ax) / 2, (y + ay) / 2, 0.095, l, 0.012, 0.01, 0xc4513f, { rz: Math.atan2(y - ay, x - ax), glow: 0.2 }); } });
      for (const [x, y, z] of [[0.5, 0.36, 3.3], [0.5, 0.36, 4.1], [0.5, 0.86, 3.6]]) { put('box', x, y, z, 0.7, 0.48, 0.7, 0x8a6a42, {}); put('box', x + 0.36, y, z, 0.01, 0.2, 0.4, 0x4a2c20); }
      text('YARN', 0.88, 0.36, 3.3, 0.5, 'e'); text('MORE YARN', 0.88, 0.36, 4.1, 0.56, 'e'); text('NOT YARN', 0.88, 0.86, 3.6, 0.56, 'e');
    },
  },
};

export function buildLairs({ box, deco, solid, show, signs, lights, spots, MAT, CURB }) {
  for (const h of HIDEOUTS) {
    const { x0, x1, z0, z1, door } = h.room, l = LAIRS[h.id], floor = CURB + 0.01, wall = { mat: MAT.rough };
    deco(x0 - 0.3, 0, z0 - 0.3, x1 + 0.3, floor, z1 + 0.3, l.floor, { mat: MAT.wood });
    deco(x0 - 0.3, ROOM.h, z0 - 0.3, x1 + 0.3, ROOM.h + 0.1, z1 + 0.3, 0x2f2b38);
    box(x0 - 0.3, 0, z0 - 0.3, x1 + 0.3, ROOM.h, z0, l.wall, wall); box(x0 - 0.3, 0, z1, x1 + 0.3, ROOM.h, z1 + 0.3, l.wall, wall);
    box(x0 - 0.3, 0, z0, x0, ROOM.h, z1, l.wall, wall); box(x1, 0, z0, x1 + 0.3, ROOM.h, z1, l.wall, wall);
    // The way out
    deco(door.x - 0.62, CURB, z1 - 0.06, door.x + 0.62, 2.34, z1, 0x24212b); deco(door.x - 0.52, CURB, z1 - 0.1, door.x + 0.52, 2.24, z1 - 0.04, 0x6b4329, { mat: MAT.wood });
    show('puff', door.x + 0.4, 1.1, z1 - 0.14, 0.08, 0.08, 0.08, 0xe0bc56);
    spots.push({ id: `exit:${h.id}`, kind: 'exit', lair: h.id, x: door.x, y: 1.2, z: z1 - 0.1 });
    spots.push({ id: `door:${h.id}`, kind: 'hideout', lair: h.id, x: h.x, y: 1.3, z: h.z });
    // Two places to sleep: something like a bed, and the floor
    const [bed, mat] = h.room.beds;
    deco(bed.x - 0.56, CURB, z0 + 0.2, bed.x + 0.56, 0.4, z0 + 2.44, 0x4a2c20, { mat: MAT.wood }); deco(bed.x - 0.54, 0.4, z0 + 0.24, bed.x + 0.54, 0.58, z0 + 2.42, 0xe9e4d6);
    deco(bed.x - 0.57, 0.48, z0 + 1.05, bed.x + 0.57, 0.63, z0 + 2.46, l.bed); show('bevel', bed.x, 0.65, z0 + 0.6, 0.72, 0.16, 0.42, 0xf7f3e8);
    solid(bed.x - 0.57, 0, z0 + 0.2, bed.x + 0.57, 0.6, z0 + 2.46);
    show('bevel', mat.x, 0.18, mat.z, 0.8, 0.12, 2.0, l.bed); show('bevel', mat.x, 0.25, z0 + 0.68, 0.56, 0.12, 0.34, 0xf7f3e8);
    spots.push({ id: `couch:${h.id}`, kind: 'couch', lair: h.id, x: (bed.x + mat.x) / 2, y: 0.6, z: z0 + 1.6 });
    signs.push({ text: l.text, w: Math.min(3.4, l.text.length * 0.27), h: 0.42, face: 'w', color: '#ffe2a0', glow: 0.8, x: x1 - 0.03, y: 2.3, z: z0 + 4 });
    signs.push({ text: l.small, w: Math.min(3.2, l.small.length * 0.1), h: 0.16, face: 'w', color: '#ffe2a0', x: x1 - 0.03, y: 1.95, z: z0 + 4 });
    l.fill((shape, x, y, z, sx, sy, sz, color, { rx = 0, rz = 0, ...o } = {}) => show(shape, x0 + x, y, z0 + z, sx, sy, sz, color, { ...o, rot: rx || rz ? [rx, 0, rz] : null }),
      (text, x, y, z, w, face) => signs.push({ text, w, h: w * 0.13, face, color: '#ffe2a0', x: x0 + x, y, z: z0 + z }));
    // Whatever's along the north wall is too solid to walk into
    solid(x0, 0, z0, x0 + 4.5, 2.4, z0 + (h.id === 'mattress' ? 1.95 : h.id === 'hotel' ? 0.1 : h.id === 'basement' || h.id === 'tattoo' ? 2.1 : 0.98));
    lights.push({ x: x0 + 3.4, y: 2.5, z: z0 + 3.2, color: l.lamp, power: 1.7, radius: 7, inside: true });
    show('hex', x0 + 3.4, 2.88, z0 + 3.2, 0.03, 0.24, 0.03, 0x1c1a1f); show('puff', x0 + 3.4, 2.7, z0 + 3.2, 0.2, 0.2, 0.2, 0xfff0c0, { glow: 1.6 });
  }
}
