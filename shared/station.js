// The police station: lobby, front desk, desks, booking, the cells, and a wing in the back with everything else.
// Rooms in the wing are on both sides of a hallway that ends at a back door on Dale's Way.
import { CAR } from './config.js';
import { POLICE, WING, CELL, WEAK } from './city.js';

const T = 0.3; // how thick the outside walls are
const GRAY = 0x8b93a8, DARK = 0x7d7f8c, BLUE = 0x5d6b8c, NAVY = 0x24407a, STEEL = 0x59607a, WOOD = 0x77614a, GOLD = 0xe0bc56, PAPER = 0xe9e4d6;
export const HALL = { x0: -21.4, x1: -19.4 };

export function buildStation({ box, deco, solid, show, signs, lights, spots, piece, MAT, CURB }) {
  const { x0, x1, z0, z1, h } = POLICE, c = CELL, w = WING, wood = { mat: MAT.wood }, floor = CURB + 0.01;
  const sign = (text, wide, tall, face, x, y, z, color = '#ffd166', o = {}) => signs.push({ text, w: wide, h: tall, face, color, x, y, z, ...o });
  // A wall from `a` to `b` along x or z, with holes in it: [from, to, bottom, top, glass]
  const wall = (dir, p0, p1, a, b, holes = [], color = GRAY, trim = false) => {
    const put = (s, y0, e, y1, make = box, c = color, o = { mat: MAT.rough }, fat = 0) => (dir === 'x' ? make(s, y0, p0 - fat, e, y1, p1 + fat, c, o) : make(p0 - fat, y0, s, p1 + fat, y1, e, c, o));
    let at = a;
    const full = (s, e) => {
      if (e - s < 0.01) return;
      put(s, 0, e, h);
      if (trim) { put(s, 1.05, e, 1.13, deco, NAVY, {}, 0.012); put(s, 0, e, 0.27, deco, 0x3a4157, {}, 0.012); }
    };
    for (const [s, e, bottom, top, glass] of holes) {
      full(at, s);
      if (bottom) put(s, 0, e, bottom);
      put(s, top, e, h);
      if (glass) {
        if (dir === 'x') solid(s, bottom, p0, e, top, p1, { glass: true }); else solid(p0, bottom, s, p1, top, e, { glass: true });
        const n = Math.max(1, Math.round((e - s) / 1.6)), mid = (p0 + p1) / 2;
        for (let i = 0; i <= n; i++) {
          const k = s + ((e - s) * i) / n;
          if (dir === 'x') deco(k - 0.05, bottom, mid - 0.05, k + 0.05, top, mid + 0.05, NAVY); else deco(mid - 0.05, bottom, k - 0.05, mid + 0.05, top, k + 0.05, NAVY);
        }
      } else {
        // A door frame
        for (const k of [s, e]) {
          if (dir === 'x') deco(k - 0.06, 0, p0 - 0.03, k + 0.06, top + 0.06, p1 + 0.03, 0x3a4157); else deco(p0 - 0.03, 0, k - 0.06, p1 + 0.03, top + 0.06, k + 0.06, 0x3a4157);
        }
      }
      at = e;
    }
    full(at, b);
  };
  const lamp = (x, z, alongZ = false, power = 1.7, radius = 9, color = [0.72, 0.86, 1.0]) => {
    const [a, b] = alongZ ? [0.15, 0.9] : [0.9, 0.15];
    deco(x - a - 0.06, h - 0.07, z - b - 0.06, x + a + 0.06, h - 0.02, z + b + 0.06, 0x59607a);
    deco(x - a, h - 0.12, z - b, x + a, h - 0.05, z + b, 0xe8f3ff, { glow: 1.5 });
    lights.push({ x, y: h - 0.5, z, color, power, radius, inside: true });
  };
  // Somewhere to sit, facing n, s, e or w
  const chair = (x, z, face, color = 0x3d5fa0, back = 0x35538e) => {
    const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[face];
    show('bevel', x, 0.52, z, 0.56, 0.1, 0.56, color);
    show('bevel', x - dx * 0.25, 0.92, z - dz * 0.25, dx ? 0.09 : 0.56, 0.6, dx ? 0.56 : 0.09, back);
    for (const a of [-0.21, 0.21]) for (const b of [-0.21, 0.21]) deco(x + a - 0.02, CURB, z + b - 0.02, x + a + 0.02, 0.48, z + b + 0.02, 0x2c2e38);
    solid(x - 0.28, 0, z - 0.28, x + 0.28, 0.57, z + 0.28);
  };
  // A desk somebody works at. They sit on the `face` side of it.
  const desk = (x, z, face, mess = 0) => {
    const s = face === 's' ? 1 : -1;
    box(x - 0.9, CURB, z - 0.44, x + 0.9, 0.86, z + 0.44, WOOD, wood);
    deco(x - 0.94, 0.86, z - 0.47, x + 0.94, 0.91, z + 0.47, 0x8f765a, wood);
    show('bevel', x, 1.18, z - s * 0.14, 0.62, 0.42, 0.07, 0x222530); deco(x - 0.05, 0.9, z - s * 0.14 - 0.04, x + 0.05, 1.0, z - s * 0.14 + 0.04, 0x222530);
    deco(x - 0.27, 1.01, z - s * 0.1 - 0.01, x + 0.27, 1.35, z - s * 0.1 + 0.01, 0x7fd4ff, { glow: 0.45 });
    deco(x - 0.24, 0.91, z + s * 0.14 - 0.08, x + 0.24, 0.94, z + s * 0.14 + 0.08, 0x2c2e38); // keyboard
    show('cup', x - 0.62, 0.97, z + 0.1, 0.1, 0.12, 0.1, [0xd8553f, 0x3f9e6a, 0xe8c454][mess % 3]);
    for (let i = 0; i <= mess % 4; i++) deco(x + 0.45, 0.91 + i * 0.035, z - 0.22 + i * 0.02, x + 0.78, 0.94 + i * 0.035, z + 0.18 + i * 0.02, i % 2 ? 0xd8a23a : PAPER);
    for (let y = 0.3; y < 0.8; y += 0.24) deco(x + 0.5, y, z + s * 0.45 - 0.01, x + 0.75, y + 0.03, z + s * 0.45 + 0.01, 0xc3c8d4);
  };
  const cabinet = (x, z) => {
    box(x - 0.36, CURB, z - 0.36, x + 0.36, 1.55, z + 0.36, STEEL);
    for (let y = 0.3; y < 1.4; y += 0.34) { deco(x - 0.32, y, z + 0.36, x + 0.32, y + 0.3, z + 0.38, 0x6b7390); deco(x - 0.1, y + 0.16, z + 0.38, x + 0.1, y + 0.2, z + 0.41, 0xc3c8d4); }
  };
  const flag = (x, z, color, stripe) => {
    show('cyl', x, 1.3, z, 0.045, 2.4, 0.045, GOLD); show('cone', x, 0.2, z, 0.34, 0.16, 0.34, 0x5b4030); show('sphere', x, 2.54, z, 0.1, 0.1, 0.1, GOLD);
    deco(x + 0.02, 1.15, z - 0.05, x + 0.4, 2.4, z + 0.05, color); deco(x + 0.02, 1.6, z - 0.06, x + 0.4, 1.85, z + 0.06, stripe);
    solid(x - 0.1, 0, z - 0.1, x + 0.1, 2.4, z + 0.1);
  };

  // ---- Floors ---------------------------------------------------------------------------
  const tile = { mat: MAT.tile };
  deco(x0, 0, z0, x1, floor, -10.9, 0x8a8f9c, tile); deco(x0, 0, -10.9, x1, floor, z1, 0x646b7b, tile); deco(w.x0, 0, z1, w.x1, floor, w.z1, 0x747a88, tile);
  const rug = (a, b, d, e, color, o = {}) => deco(a, floor, b, d, floor + 0.006, e, color, o);
  rug(-26.7, -4.4, -21.9, 0.7, 0x6e472f, wood); // the chief gets real wood
  rug(-26.7, 12.6, -21.6, 20.7, 0x3d4a6b); rug(-26.7, 6.6, -21.6, 12.4, 0x7fa0a8, tile);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 11; j++) if ((i + j) % 2) rug(-19.2 + i * 0.725, 12.6 + j * 0.735, -19.2 + (i + 1) * 0.725, 12.6 + (j + 1) * 0.735, 0xd9d3c4);
  // The city seal, right where everybody walks in
  show('cyl', -16, floor + 0.004, -16.9, 2.7, 0.012, 2.7, GOLD); show('cyl', -16, floor + 0.008, -16.9, 2.45, 0.014, 2.45, NAVY);
  show('cyl', -16, floor + 0.012, -16.9, 1.5, 0.016, 1.5, 0xe9ecf2); show('cyl', -16, floor + 0.016, -16.9, 1.3, 0.018, 1.3, NAVY);
  for (let i = 0; i < 5; i++) show('box', -16, floor + 0.022, -16.9, 0.2, 0.014, 1.2, GOLD, { rot: [0, (i * Math.PI) / 5, 0] });

  // ---- Outside walls --------------------------------------------------------------------
  wall('x', z0, z0 + T, x0, x1, [[-25.5, -19, 1, 2.7, true], [-17, -15, 0, 2.65], [-13, -6.5, 1, 2.7, true]]);
  wall('z', x0, x0 + T, z0 + T, z1 - T, [[-19.5, -13, 1.5, 2.7, true], [-9.6, -6, 1.9, 2.7, true], [-3.4, -0.4, 1.3, 2.7, true]]);
  wall('z', x1 - T, x1, z0 + T, z1 - T, [[-14.2, -12.6, 0, 2.5]]); // with a side door onto the alley
  wall('z', w.x0, w.x0 + T, z1 - T, w.z1 - T, [[7.4, 11.6, 2.0, 2.7, true]]);
  wall('z', w.x1 - T, w.x1, z1, w.z1 - T, [[13.6, 16.6, 1.6, 2.7, true]]);
  wall('x', w.z1 - T, w.z1, w.x0, w.x1, [[-25.9, -22.4, 1, 2.7, true], [-21.2, -19.6, 0, 2.5], [-18.6, -16.9, 1, 2.7, true]]);
  // The back wall, behind the cell. The city went with the cheapest offer on the middle bit.
  wall('x', z1 - T, z1, x0 + T, WEAK.x0, [[HALL.x0, HALL.x1, 0, 2.7]], DARK);
  box(WEAK.x1, 0, z1 - T, x1, h, z1, DARK, { mat: MAT.rough }); box(WEAK.x0, WEAK.h, z1 - T, WEAK.x1, h, z1, DARK, { mat: MAT.rough });
  const cellWall = piece(0, 0, () => {
    for (const [a, b, y, l, turn] of [[-15.2, 1.1, 0.9, 0.9, 0.9], [-14.7, 1.55, 1.0, 0.7, -0.6], [-14.2, 1.2, 1.0, 0.8, 0.8], [-13.6, 1.75, 1.0, 0.8, 0.5], [-13.2, 1.3, 1.0, 0.7, -1.0], [-14.9, 0.55, 1.0, 0.6, -0.4], [-15.4, 1.9, 1.0, 0.6, 0.7], [-12, 1.1, 1.0, 0.9, -0.5], [-11.4, 1.7, 1.0, 0.6, 0.9]]) {
      show('box', a, b, z1 + 0.005, l, 0.035, 0.02, 0x3a3b44, { rot: [0, 0, turn] });
    }
    box(WEAK.x0, 0, z1 - T, WEAK.x1, WEAK.h, z1, 0x90887c, { mat: MAT.rough });
  });
  Object.assign(cellWall.solid, { breaks: CAR.smash, slows: 0.62 });
  sign('BUILT BY THE LOWEST BIDDER', 3.3, 0.34, 's', -14, 3.1, z1 + 0.03);

  // ---- The front, from the street -------------------------------------------------------
  for (const x of [-17.45, -14.55]) {
    box(x - 0.24, 0, z0 - 0.5, x + 0.24, 2.76, z0 - 0.02, 0xc9ccd6, { mat: MAT.rough });
    deco(x - 0.32, 0, z0 - 0.58, x + 0.32, 0.3, z0, 0xa5a9b6); deco(x - 0.3, 2.55, z0 - 0.56, x + 0.3, 2.76, z0, 0xa5a9b6);
    // The blue lamps every police station has
    show('hex', x, 2.05, z0 - 0.62, 0.1, 0.1, 0.24, 0x2a2c36); show('sphere', x, 2.2, z0 - 0.78, 0.34, 0.34, 0.34, 0x4d8dff, { glow: 1.8 });
  }
  lights.push({ x: -16, y: 2.4, z: z0 - 1.6, color: [0.35, 0.55, 1.0], power: 1.8, radius: 7 });
  deco(-17.1, 0, z0 - 0.9, -14.9, CURB + 0.03, z0, 0xb4b7c2);
  deco(x0 - 0.02, 0, z0 - 0.06, x1 + 0.02, 0.45, z0, 0x6a7186); deco(x0 - 0.06, 0, z0, x0, 0.45, w.z1, 0x6a7186);
  deco(x0 - 0.04, 3.0, z0, x0, 3.3, w.z1, NAVY); // a blue stripe all the way down Badge St
  sign('POLICE', 7, 1.5, 'w', x0 - 0.05, 6.4, -10, '#cfe0ff'); sign('POLICE', 5, 1.1, 'w', x0 - 0.05, 9.6, 11, '#cfe0ff');
  for (const [from, to, floors] of [[z0, z1, [4.9]], [z1, w.z1, [4.9, 7.6]]]) for (const y of floors) for (let z = from + 1.5; z < to - 1; z += 2.6) {
    if (y < 7 && from === z0 && Math.abs(z + 10) < 4.3) continue; // behind the letters
    deco(x0 - 0.05, y, z - 0.6, x0, y + 1.4, z + 0.6, 0x211e29); deco(x0 - 0.08, y + 0.08, z - 0.5, x0, y + 1.32, z + 0.5, Math.round(z * 7) % 3 ? 0x39445e : 0xffd890, { glow: Math.round(z * 7) % 3 ? 0.06 : 0.8, mat: Math.round(z * 7) % 3 ? MAT.plain : MAT.lamp });
  }
  // Flagpole
  show('cyl', -20.4, 3.6, -22.4, 0.09, 7, 0.09, 0xc3c8d4); show('sphere', -20.4, 7.15, -22.4, 0.2, 0.2, 0.2, GOLD); show('hex', -20.4, 0.2, -22.4, 0.5, 0.2, 0.5, 0x9a9eac);
  deco(-20.36, 5.9, -22.42, -18.8, 6.95, -22.38, NAVY); deco(-20.36, 6.3, -22.43, -18.8, 6.55, -22.37, GOLD);
  solid(-20.5, 0, -22.5, -20.3, 7, -22.3);
  sign('STAFF ONLY. YOU\'RE STAFF', 2.3, 0.26, 's', -20.4, 2.62, w.z1 + 0.02, '#dfe8ff');

  // ---- Lobby ----------------------------------------------------------------------------
  wall('x', -11, -10.8, x0 + T, x1 - T, [[-22, -20.4, 0, 2.5], [-9, -7.4, 0, 2.5]], BLUE, true);
  deco(-18.6, 3.05, -11.06, -11.4, 3.95, -11, NAVY); deco(-18.6, 3.0, -11.07, -11.4, 3.05, -11, GOLD); deco(-18.6, 3.95, -11.07, -11.4, 4.0, -11, GOLD);
  sign('TIPSY CITY POLICE DEPT.', 6.6, 0.5, 'n', -15, 3.62, -11.08, '#ffffff'); sign('TO PROTECT AND SOBER UP', 4, 0.24, 'n', -15, 3.2, -11.08);
  // Front desk
  box(-24, CURB, -15.6, -18, 1.15, -14.9, 0x5b4030, wood); deco(-24.1, 1.15, -15.75, -17.9, 1.22, -14.8, 0x8a5a34, wood);
  for (let x = -23.7; x < -18.2; x += 1.15) deco(x, 0.25, -15.64, x + 0.95, 1.02, -15.6, 0x6b4a36, wood);
  box(-24, CURB, -14.9, -23.4, 1.15, -12.9, 0x5b4030, wood); deco(-24.1, 1.15, -14.8, -23.3, 1.22, -12.8, 0x8a5a34, wood);
  deco(-21.8, 1.22, -15.3, -21.2, 1.62, -15.2, 0x20222b); deco(-21.75, 1.27, -15.19, -21.25, 1.58, -15.17, 0x7fd4ff, { glow: 0.8 });
  sign('TAKE A NUMBER', 2.6, 0.42, 'n', -21, 0.75, -15.66, '#dfe8ff');
  show('dome', -20.3, 1.27, -15.45, 0.18, 0.12, 0.18, GOLD); // ding
  deco(-23.1, 1.22, -15.45, -22.7, 1.42, -15.1, 0xb13a3a); deco(-23.05, 1.4, -15.4, -22.75, 1.46, -15.15, 0x8f2c2c); // the phone nobody picks up
  // Where you clock in
  deco(-19.55, 1.22, -15.5, -19.05, 1.8, -15.2, STEEL); deco(-19.48, 1.5, -15.52, -19.12, 1.72, -15.5, 0x9dffb0, { glow: 0.9 });
  deco(-19.45, 1.3, -15.53, -19.15, 1.34, -15.5, 0x17131d);
  sign('CLOCK IN', 0.34, 0.13, 'n', -19.3, 1.61, -15.53, '#0d2a18');
  spots.push({ id: 'work', kind: 'work', x: -19.3, y: 1.5, z: -15.4 });
  // Dispatch, and the city on the wall behind it
  box(-26.7, CURB, -14.4, -25.9, 0.9, -11.5, 0x4a5068); deco(-26.7, 0.9, -14.45, -25.85, 0.96, -11.45, 0x2f3446);
  for (const z of [-13.9, -12.95, -12]) { deco(-26.55, 1.02, z - 0.38, -26.48, 1.55, z + 0.38, 0x20222b); deco(-26.48, 1.06, z - 0.34, -26.46, 1.51, z + 0.34, z === -12.95 ? 0x9dffb0 : 0x7fd4ff, { glow: 0.6 }); deco(-26.2, 0.96, z - 0.2, -26, 0.99, z + 0.2, 0x20222b); }
  sign('DISPATCH', 1.8, 0.3, 'e', -26.68, 3.2, -12.95, '#9fc4ff');
  deco(-26, 1.3, -11.05, -22.7, 2.8, -11, 0x3a4157); deco(-25.9, 1.4, -11.07, -22.8, 2.7, -11.04, 0x3f6b43);
  for (let i = 0; i < 5; i++) deco(-25.6 + i * 0.62, 1.4, -11.08, -25.52 + i * 0.62, 2.7, -11.06, 0xd9d3c4);
  for (const y of [1.65, 2.05, 2.4]) deco(-25.9, y, -11.085, -22.8, y + 0.06, -11.065, 0xd9d3c4);
  for (const [x, y, k] of [[-25.2, 2.2, 0xff4d4d], [-24.1, 1.85, 0xff4d4d], [-23.3, 2.5, 0xff4d4d], [-24.4, 2.25, 0x4d8dff]]) show('sphere', x, y, -11.1, 0.09, 0.09, 0.09, k, { glow: 1.4 });
  // Metal detector. It has never once worked
  for (const x of [-17.25, -14.75]) { box(x - 0.13, CURB, -19.1, x + 0.13, 2.4, -18.5, 0xc3c8d4); deco(x - 0.14, 1.6, -19.12, x + 0.14, 1.75, -19.08, 0x53d66a, { glow: 1.2 }); }
  deco(-17.38, 2.4, -19.1, -14.62, 2.72, -18.5, 0xaab0be); sign('BEEP IF ARMED', 1.7, 0.22, 'n', -16, 2.56, -19.12, '#17131d');
  // Waiting for somebody to call your number
  for (const x of [-12.2, -11.4, -10.6, -9.8, -9]) chair(x, -19.9, 's');
  for (const z of [-19.4, -18.6, -17.8, -17]) chair(-5.75, z, 'w');
  box(-11.2, CURB, -18, -9.8, 0.5, -17.3, 0x5b4030, wood); deco(-10.9, 0.5, -17.9, -10.5, 0.53, -17.5, 0xd8553f); deco(-10.35, 0.5, -17.75, -10, 0.52, -17.4, 0x3f76a8);
  box(-6.25, CURB, -12.2, -5.3, 2.1, -11.2, 0xc4303b); deco(-6.28, 0.9, -12.05, -6.25, 1.95, -11.55, 0xffe6b0, { glow: 0.7 }); // faces you as you walk over
  for (let i = 0; i < 9; i++) deco(-6.3, 1.02 + Math.floor(i / 3) * 0.32, -12 + (i % 3) * 0.15, -6.28, 1.22 + Math.floor(i / 3) * 0.32, -11.9 + (i % 3) * 0.15, [0x3f9e6a, 0xe8a030, 0x3f76a8][i % 3]);
  sign('SNACKS, PROBABLY', 0.85, 0.16, 'w', -6.27, 0.6, -11.75, '#ffffff');
  deco(-13, 1.25, -11.05, -9.3, 2.75, -11, 0x9a7a4e, wood); sign('WANTED', 1.5, 0.28, 'n', -11.1, 2.55, -11.07, '#ff5136');
  for (let i = 0; i < 6; i++) {
    const x = -12.6 + i * 0.58, y = 1.45 + (i % 2) * 0.12;
    deco(x, y, -11.07, x + 0.45, y + 0.66, -11.05, 0xf1e4c4); deco(x + 0.12, y + 0.2, -11.085, x + 0.33, y + 0.5, -11.07, [0xe0ac7e, 0x9a6440, 0xf1c9a5][i % 3]); deco(x + 0.1, y + 0.44, -11.09, x + 0.35, y + 0.54, -11.07, [0x2b1d16, 0xb0432e, 0x8c8c92, 0xff5c8a][i % 4]);
  }
  flag(-19.2, -11.5, 0xb13a3a, 0xf7f3e8); flag(-14.1, -11.5, NAVY, GOLD);

  // ---- The big room -----------------------------------------------------------------------
  [-24.4, -17.6, -12.9].forEach((x, i) => { desk(x, -8.47, 'n', i); desk(x, -7.55, 's', i + 2); });
  for (const [x, z, f] of [[-24.4, -9.4, 's'], [-24.1, -6.6, 'n'], [-17.6, -9.4, 's'], [-12.9, -9.4, 's']]) chair(x, z, f, 0x2c2e38, 0x24262f);
  for (const x of [-15.65, -14.9]) cabinet(x, -10.4);
  // The case nobody can solve
  deco(-19.9, 1.25, -10.8, -16.6, 2.75, -10.76, 0xf4f6fa); deco(-19.95, 1.2, -10.8, -16.55, 1.25, -10.72, STEEL);
  sign('WHO IS EATING THE DONUTS?', 2.9, 0.26, 's', -18.25, 2.55, -10.74, '#c4303b');
  const clue = [[-19.4, 1.6], [-18.5, 2.05], [-17.6, 1.5], [-17, 2.1]];
  clue.forEach(([x, y], i) => { deco(x - 0.17, y - 0.2, -10.76, x + 0.17, y + 0.2, -10.745, 0xffffff); deco(x - 0.11, y - 0.1, -10.745, x + 0.11, y + 0.14, -10.74, [0xe0ac7e, 0xc68b5c, 0xe08bb0, 0x6f4529][i]); });
  clue.slice(1).forEach(([x, y], i) => { const [a, b] = clue[i]; show('box', (x + a) / 2, (y + b) / 2, -10.735, Math.hypot(x - a, y - b), 0.018, 0.01, 0xd8322f, { rot: [0, 0, Math.atan2(y - b, x - a)] }); });

  // ---- The chief's office, with windows to glare through ------------------------------------
  wall('x', -4.6, -4.4, x0 + T, -21.8, [[-26.2, -24, 1, 2.6, true], [-23.5, -22, 0, 2.5]], BLUE, true);
  wall('z', -21.9, -21.7, -4.4, z1 - T, [[-3.4, -0.8, 1, 2.6, true]], BLUE, true);
  sign('CHIEF', 1.1, 0.3, 'n', -22.75, 2.75, -4.63); 
  box(-25.6, CURB, -1.9, -23.2, 0.9, -0.95, 0x5b3324, wood); deco(-25.7, 0.9, -2, -23.1, 0.97, -0.85, 0x7a4630, wood);
  sign('THE BOSS', 0.7, 0.13, 'n', -24.4, 1.05, -1.93); deco(-24.8, 0.97, -1.92, -24, 1.13, -1.86, 0x2c2e38);
  show('ring', -23.6, 1.02, -1.4, 0.24, 0.24, 0.1, 0xe08bb0, { rot: [Math.PI / 2, 0, 0] }); show('ring', -23.55, 1.09, -1.36, 0.22, 0.22, 0.09, 0xc98a4a, { rot: [Math.PI / 2, 0, 0] }); // evidence
  show('cyl', -25.3, 1.06, -1.4, 0.07, 0.18, 0.07, 0x2c2e38); show('cone', -25.3, 1.24, -1.4, 0.3, 0.2, 0.3, 0x2f7d5b, { glow: 0.5 });
  show('bevel', -24.4, 0.62, -0.3, 0.66, 0.14, 0.6, 0x3a2620); show('bevel', -24.4, 1.15, -0.02, 0.66, 0.95, 0.12, 0x3a2620); solid(-24.7, 0, -0.55, -24.1, 0.7, 0.1);
  box(-26.7, CURB, -0.2, -26, 1.1, 0.6, 0x3a3f4a); show('cyl', -26, 0.7, 0.2, 0.26, 0.05, 0.26, 0xc3c8d4, { rot: [0, 0, Math.PI / 2] }); // the safe
  for (const [x, k] of [[-25.6, 0x8a5a34], [-24.4, GOLD], [-23.2, 0x8a5a34]]) { deco(x - 0.34, 1.75, 0.66, x + 0.34, 2.5, 0.7, k); deco(x - 0.27, 1.82, 0.65, x + 0.27, 2.43, 0.67, PAPER); }

  // ---- Booking: name, fingers, and a photo you'll hate ---------------------------------------
  box(-9.5, CURB, -8, -8.9, 1.08, -5.9, WOOD, wood); deco(-9.58, 1.08, -8.08, -8.82, 1.14, -5.82, 0x8f765a, wood);
  deco(-9.35, 1.14, -7.7, -9.05, 1.2, -7.2, 0x2c2e38); deco(-9.3, 1.2, -7.65, -9.1, 1.21, -7.25, 0x53d66a, { glow: 0.8 }); deco(-9.4, 1.14, -6.8, -9, 1.17, -6.3, PAPER);
  sign('BOOKING', 1.5, 0.3, 's', -8.2, 2.85, -10.77, '#9fc4ff');
  deco(-5.33, 0.13, -8.9, -5.3, 2.6, -6.5, 0xf4f6fa);
  for (let i = 0; i < 8; i++) deco(-5.345, 1.0 + i * 0.2, -8.9, -5.33, 1.012 + i * 0.2, -6.5, i % 2 ? 0x9aa0ae : 0x24262f);
  for (const [t, y] of [['4', 1.22], ['5', 1.52], ['6', 1.83], ['7', 2.13]]) sign(t, 0.3, 0.2, 'w', -5.36, y, -8.7, '#24262f');
  sign('SAY CHEESE', 1.2, 0.2, 'w', -5.36, 2.45, -7.6, '#c4303b');
  for (const a of [0, 2.1, 4.2]) show('cyl', -7.35 + Math.cos(a) * 0.16, 0.75, -7.7 + Math.sin(a) * 0.16, 0.035, 1.3, 0.035, 0x2c2e38, { rot: [Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25] });
  show('bevel', -7.35, 1.48, -7.7, 0.3, 0.22, 0.24, 0x24262f); show('cyl', -7.15, 1.48, -7.7, 0.13, 0.14, 0.13, 0x59607a, { rot: [0, 0, Math.PI / 2] }); solid(-7.5, 0, -7.85, -7.2, 1.6, -7.55);

  // ---- The cells --------------------------------------------------------------------------
  const bar = (x, z) => show('hex', x, 1.5, z, 0.05, 2.8, 0.05, 0x9aa0ae);
  const rail = (ax, az, bx, bz) => { for (const y of [0.35, 1.5, 2.9]) deco(ax - 0.04, y, az - 0.04, bx + 0.04, y + 0.07, bz + 0.04, 0x7d8390); };
  const dl = c.door - c.doorWidth / 2, dr = c.door + c.doorWidth / 2, end = x1 - T;
  for (let x = c.x0; x <= c.x1; x += 0.19) if (x < dl || x > dr) bar(x, c.z0);
  for (let x = c.x1 + 0.19; x < end; x += 0.19) bar(x, c.z0);
  rail(c.x0, c.z0, dl, c.z0); rail(dr, c.z0, c.x1, c.z0); rail(c.x1, c.z0, end, c.z0);
  deco(c.x0 - 0.06, 2.97, c.z0 - 0.06, end, h, c.z0 + 0.06, BLUE);
  for (const x of [c.x0, c.x1]) {
    for (let z = c.z0 + 0.19; z < c.z1; z += 0.19) bar(x, z);
    rail(x, c.z0, x, c.z1);
    deco(x - 0.06, 2.97, c.z0, x + 0.06, h, c.z1, BLUE);
    solid(x - 0.06, 0, c.z0, x + 0.06, 3, c.z1, { glass: true });
  }
  // You can see, talk and shoot through bars, just not walk through them.
  solid(c.x0 - 0.06, 0, c.z0 - 0.06, dl, 3, c.z0 + 0.06, { glass: true });
  solid(dr, 0, c.z0 - 0.06, c.x1, 3, c.z0 + 0.06, { glass: true });
  solid(dl, 0, c.z0 - 0.06, dr, 3, c.z0 + 0.06, { glass: true });
  solid(c.x1, 0, c.z0 - 0.06, end, 3, c.z0 + 0.06, { glass: true });
  spots.push({ id: 'cell', kind: 'cell', x: c.door, y: 1.3, z: c.z0 });
  sign('CELL 1', 1.1, 0.34, 'n', c.door, 3.45, c.z0 - 0.08, '#ffffff'); sign('DRUNK TANK', 2, 0.34, 'n', -7.55, 3.45, c.z0 - 0.08, '#ffffff');
  // Bunk, toilet, and the thoughts of previous guests
  box(-10.96, 0.45, -3.6, -9.86, 0.55, -1.4, STEEL);
  deco(-10.91, 0.55, -3.55, -9.91, 0.7, -1.45, 0xb9b4a4); show('bevel', -10.41, 0.76, -1.8, 0.8, 0.16, 0.5, PAPER);
  spots.push({ id: 'bunk', kind: 'bunk', x: -10.4, y: 0.75, z: -2.5 });
  const toilet = (x, z) => {
    show('cup', x, 0.35, z, 0.44, 0.46, 0.44, 0xe9ecf2); show('ring', x, 0.58, z, 0.44, 0.44, 0.06, 0xf5f7fa, { rot: [Math.PI / 2, 0, 0] });
    show('bevel', x, 0.82, z + 0.32, 0.5, 0.5, 0.2, 0xe9ecf2); solid(x - 0.2, 0, z - 0.22, x + 0.2, 0.58, z + 0.5);
  };
  toilet(-17.7, 0.2); toilet(-9.2, 0.2);
  sign('DALE WAS HERE', 1.8, 0.34, 'n', -12.6, 3.15, c.z1 - 0.02, '#4a4c58'); // nobody knows how he got up there
  box(-6.1, 0.4, -4.4, -5.36, 0.5, -0.2, STEEL); sign('ME TOO', 0.9, 0.26, 'n', -7.2, 2, c.z1 - 0.02, '#4a4c58');
  show('cyl', -6.6, 0.16, -2.6, 0.09, 0.26, 0.09, 0x4f8a5b, { rot: [Math.PI / 2, 0, 0.6] }); // evidence of a good night

  // ---- The back hallway ---------------------------------------------------------------------
  const back = w.z1 - T, west = w.x0 + T, east = w.x1 - T;
  wall('z', HALL.x0 - 0.2, HALL.x0, z1, back, [[2.9, 4.4, 0, 2.5], [8.7, 10.2, 0, 2.5], [15.8, 17.3, 0, 2.5]], BLUE, true);
  wall('z', HALL.x1, HALL.x1 + 0.2, z1, back, [[3.7, 5.1, 0, 2.5], [6.2, 7.6, 0, 2.5], [8.7, 12.1, 0, 2.7], [14.4, 15.9, 0, 2.5]], BLUE, true);
  for (const z of [6.4, 12.4]) wall('x', z, z + 0.2, west, HALL.x0 - 0.2, [], BLUE, true);
  wall('x', 5.4, 5.6, HALL.x1 + 0.2, east, [[-18.8, -16.7, 1, 2.3, true]], BLUE); wall('x', 8.3, 8.5, HALL.x1 + 0.2, east, [], BLUE); wall('x', 12.4, 12.6, HALL.x1 + 0.2, east, [], BLUE, true);
  const over = (text, wide, face, z) => sign(text, wide, 0.27, face, face === 'e' ? HALL.x0 + 0.02 : HALL.x1 - 0.02, 2.75, z, '#ffffff');
  over('EVIDENCE', 1.5, 'e', 3.65); over('LOCKER ROOM', 1.9, 'e', 9.45); over('BRIEFING ROOM', 2.1, 'e', 16.55);
  over('INTERROGATION', 1.45, 'w', 4.4); over('WATCHING', 1.2, 'w', 6.9); over('ARMORY', 1.4, 'w', 10.4); over('BREAK ROOM', 1.7, 'w', 15.15);
  deco(-20.8, 3.2, back - 0.05, -20, 3.5, back, 0x1f7a3d, { glow: 0.5 }); sign('EXIT', 0.6, 0.22, 'n', -20.4, 3.35, back - 0.06, '#ffffff');

  // Evidence: whatever they took off you, and thirty years of other people's stuff
  box(west, CURB, 2.4, -26.1, 2.3, 4.9, 0x3e4a68);
  for (let z = 2.5; z < 4.7; z += 0.6) { deco(-26.12, 0.3, z, -26.06, 2.15, z + 0.5, BLUE); deco(-26.06, 1.2, z + 0.4, -26.03, 1.35, z + 0.44, 0xc3c8d4); }
  sign('EVIDENCE', 1.7, 0.36, 'e', -26.05, 2.55, 3.65); deco(west, 2.32, 2.4, -26.07, 2.78, 4.9, 0x18161f);
  spots.push({ id: 'evidence', kind: 'evidence', x: -26, y: 1.3, z: 3.65 });
  const shelf = (z, open) => {
    solid(-25.4, 0, z - 0.25, -22.1, 2.3, z + 0.25);
    for (const x of [-25.4, -23.75, -22.1]) deco(x - 0.03, CURB, z - 0.25, x + 0.03, 2.3, z + 0.25, STEEL);
    [0.35, 1.0, 1.65].forEach((y, r) => {
      deco(-25.4, y, z - 0.25, -22.1, y + 0.04, z + 0.25, STEEL);
      for (let i = 0; i < 6; i++) {
        if ((i * 5 + r * 3 + open) % 7 === 0) continue;
        const x = -25.12 + i * 0.55;
        show('bevel', x, y + 0.22, z, 0.44, 0.35, 0.4, (i + r) % 3 ? 0xbe905a : 0xa87c4a); deco(x - 0.12, y + 0.14, z + open * 0.2 - 0.01, x + 0.12, y + 0.28, z + open * 0.2 + 0.01, PAPER);
      }
    });
  };
  shelf(1.3, 1); shelf(6.1, -1);

  // Locker room
  for (let i = 0; i < 9; i++) {
    const z = 6.95 + i * 0.6;
    deco(-26.12, 0.2, z - 0.27, -26.09, 2.05, z + 0.27, 0x4d6a9a); for (let k = 0; k < 3; k++) deco(-26.09, 1.75 + k * 0.07, z - 0.14, -26.08, 1.78 + k * 0.07, z + 0.14, 0x24262f); deco(-26.09, 1.1, z + 0.17, -26.06, 1.28, z + 0.21, 0xc3c8d4);
  }
  box(west, CURB, 6.6, -26.12, 2.15, 12.4, 0x35507c);
  box(-24.6, 0.45, 7.6, -24.1, 0.53, 11.4, 0x946238, wood); for (const z of [8, 11]) deco(-24.45, CURB, z - 0.05, -24.25, 0.45, z + 0.05, STEEL);
  show('bevel', -24.35, 0.58, 8.3, 0.4, 0.1, 0.5, NAVY); show('cup', -24.35, 0.62, 10.6, 0.3, 0.16, 0.3, 0x141a2c); // somebody's uniform, and a hat
  for (const x of [-23.6, -22.7]) { deco(x - 0.32, 0.95, 12.1, x + 0.32, 1.05, 12.4, 0xe9ecf2); show('cup', x, 0.95, 12.2, 0.42, 0.2, 0.36, 0xe9ecf2); show('cyl', x, 1.18, 12.32, 0.04, 0.24, 0.04, 0xc3c8d4); deco(x - 0.3, 1.45, 12.37, x + 0.3, 2.15, 12.4, 0xbfe3ee, { glow: 0.25 }); }
  solid(-23.95, 0, 12, -22.35, 1.1, 12.4);
  sign('WASH YOUR HANDS, DETECTIVE', 1.7, 0.17, 'n', -23.15, 2.35, 12.38, '#24407a');

  // Briefing room
  deco(west, 1.2, 14.6, -26.66, 2.95, 18.8, 0xf4f6fa, { glow: 0.35 }); deco(west, 2.95, 14.5, -26.6, 3.05, 18.9, 0x24262f);
  sign('TODAY\'S PLAN', 2.3, 0.4, 'e', -26.64, 2.6, 16.7, '#24407a'); sign('1. BE ON TIME', 2.4, 0.26, 'e', -26.64, 2.15, 16.7, '#24262f'); sign('2. STOP SHOOTING PEOPLE', 3.4, 0.26, 'e', -26.64, 1.8, 16.7, '#24262f'); sign('3. DONUTS AT 10', 2.4, 0.26, 'e', -26.64, 1.45, 16.7, '#c4303b');
  box(-25.9, CURB, 13.5, -25.3, 1.2, 14.2, 0x5b4030, wood); deco(-25.95, 1.2, 13.42, -25.2, 1.27, 14.28, 0x8a5a34, wood);
  for (const x of [-24.4, -23.2]) for (const z of [14.2, 15.1, 18.2, 19.1]) chair(x, z, 'w', 0x24407a, 0x1d3566);

  // Interrogation, and the room where everybody watches
  box(-18.2, 0.78, 2.35, -16.9, 0.86, 3.15, 0x9aa0ae); for (const x of [-18.1, -17]) for (const z of [2.45, 3.05]) deco(x - 0.03, CURB, z - 0.03, x + 0.03, 0.78, z + 0.03, STEEL);
  solid(-18.2, 0, 2.35, -16.9, 0.78, 3.15);
  chair(-17.55, 1.6, 's', STEEL, 0x4a5068); chair(-17.55, 3.75, 'n', STEEL, 0x4a5068);
  show('ring', -17.55, 0.9, 2.55, 0.16, 0.16, 0.04, 0xc3c8d4, { rot: [Math.PI / 2, 0, 0] }); show('cup', -17.1, 0.92, 2.95, 0.09, 0.12, 0.09, PAPER);
  show('cyl', -17.55, 3.3, 2.75, 0.02, 2, 0.02, 0x24262f); show('cone', -17.55, 2.28, 2.75, 0.55, 0.3, 0.55, 0x2f3446); show('sphere', -17.55, 2.14, 2.75, 0.15, 0.15, 0.15, 0xfff0c0, { glow: 2.4 });
  lights.push({ x: -17.55, y: 2.0, z: 2.75, color: [1.0, 0.86, 0.6], power: 1.9, radius: 5, inside: true });
  sign('THIS IS A MIRROR', 1.4, 0.16, 'n', -17.75, 2.42, 5.38, '#dfe8ff'); // it's a window
  box(-18.5, 0.8, 5.62, -16.7, 0.88, 6.0, WOOD, wood); deco(-18.2, 0.88, 5.7, -17.8, 0.98, 5.95, 0x24262f); show('ring', -17.2, 0.93, 5.82, 0.2, 0.2, 0.08, 0xc98a4a, { rot: [Math.PI / 2, 0, 0] });

  // Armory. You get to look
  for (let z = 8.75; z < 12.1; z += 0.19) show('hex', HALL.x1 + 0.1, 1.38, z, 0.045, 2.6, 0.045, 0x9aa0ae);
  for (const y of [0.2, 1.4, 2.6]) deco(HALL.x1 + 0.05, y, 8.7, HALL.x1 + 0.15, y + 0.08, 12.1, 0x7d8390);
  solid(HALL.x1 + 0.04, 0, 8.7, HALL.x1 + 0.16, 2.7, 12.1, { glass: true });
  deco(HALL.x1 - 0.02, 1.1, 10.25, HALL.x1 + 0.22, 1.4, 10.5, GOLD); // a very big lock
  deco(east - 0.05, 0.7, 8.8, east, 2.5, 12.1, 0x3a4157);
  for (let i = 0; i < 6; i++) { const z = 9.15 + i * 0.52; deco(east - 0.13, 0.95, z - 0.03, east - 0.06, 1.75, z + 0.03, 0x24262f); deco(east - 0.14, 0.75, z - 0.05, east - 0.06, 1.12, z + 0.05, 0x6e472f, wood); deco(east - 0.16, 1.02, z - 0.02, east - 0.06, 1.2, z + 0.1, 0x2f3446); deco(east - 0.14, 2.05, z - 0.14, east - 0.06, 2.13, z + 0.12, 0x24262f); }
  for (const z of [9.1, 10.2, 11.3]) { show('bevel', -17.4, 0.42, z, 0.7, 0.55, 0.85, 0x5b6b45); deco(-17.76, 0.42, z - 0.25, -17.74, 0.58, z + 0.25, 0xe8c454); }

  // Break room
  box(-17, CURB, 12.7, east, 1.05, 14.1, 0x4d6a9a); deco(-17.06, 1.05, 12.64, east, 1.12, 14.16, 0xd9d3c4);
  show('bevel', -16.6, 1.36, 13, 0.36, 0.48, 0.34, 0x24262f); show('cup', -16.72, 1.24, 13, 0.16, 0.18, 0.16, 0x6b3a1e); show('bevel', -16.62, 1.3, 13.7, 0.36, 0.34, 0.52, 0xc3c8d4);
  box(-17.15, CURB, 19.85, east, 2.1, 20.7, 0xe9ecf2); deco(-17.18, 1.45, 19.85, -17.15, 1.48, 20.7, 0x9aa0ae); deco(-17.2, 1.55, 19.95, -17.15, 1.95, 20, STEEL); deco(-17.17, 0.9, 20.2, -17.15, 1.2, 20.5, 0xffd34d); // somebody wrote DON'T TOUCH MY YOGURT on that
  show('cyl', -17.3, 0.8, 17.7, 1.1, 0.07, 1.1, 0xd9d3c4); show('cyl', -17.3, 0.45, 17.7, 0.12, 0.66, 0.12, STEEL); solid(-17.7, 0, 17.3, -16.9, 0.84, 18.1);
  deco(-17.6, 0.84, 17.45, -17.05, 0.92, 17.95, 0xf4b9cf); for (let i = 0; i < 5; i++) show('ring', -17.48 + (i % 3) * 0.16, 0.96, 17.58 + Math.floor(i / 3) * 0.2, 0.15, 0.15, 0.06, [0xc98a4a, 0xe08bb0, 0x6b3a1e][i % 3], { rot: [Math.PI / 2, 0, 0] });
  chair(-17.3, 16.75, 's', 0xc4513f, 0xa8402f); chair(-17.3, 18.65, 'n', 0xc4513f, 0xa8402f);
  sign('YOUR MOTHER DOESN\'T WORK HERE', 2.2, 0.18, 'n', -17.9, 2.2, back - 0.02, '#24407a');

  // ---- Lights ---------------------------------------------------------------------------------
  for (const [x, z] of [[-21, -17.8], [-10, -17], [-16, -14], [-23.8, -9.8], [-15.5, -7.6], [-8, -9.3], [-24.3, -2.6], [-14, -2.2], [-7.6, -2.2]]) lamp(x, z);
  for (const [x, z, power, radius] of [[-20.4, 3.2, 1.3, 6], [-20.4, 10.4, 1.4, 7], [-20.4, 17.6, 1.4, 7], [-24, 3.7, 1.6, 6.5], [-24.2, 9.5, 1.6, 6.5], [-24.2, 16.6, 1.7, 7.5], [-17.8, 10.4, 1.3, 5], [-18, 16.6, 1.7, 7]]) lamp(x, z, true, power, radius);
  lamp(-18, 7, true, 0.8, 4, [0.5, 0.62, 0.9]);
  return cellWall;
}
