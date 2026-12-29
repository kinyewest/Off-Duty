// The Crumble Arms, on the south side of the city. Every player has their own tiny apartment here.
import { PLAYER_COLORS } from './config.js';

export const HOME = { x0: 75 / 7, x1: 225 / 7, z0: 37, z1: 49, h: 3 };
export const inHome = (x, z) => x > HOME.x0 && x < HOME.x1 && z > HOME.z0 - 0.1 && z < HOME.z1;

// `at` turns "this far from the west wall, this far from the window" into a place in the city.
// Apartments 5 and 6 are at the back of the building, so they're the other way around.
const WEST = 11, EAST = 31.85, WIDE = 4.25, DEEP = 4.6;
export const FLATS = [[WEST, 37.3, 1], [15.45, 37.3, 1], [23.15, 37.3, 1], [EAST - WIDE, 37.3, 1], [WEST, 48.7, -1], [EAST - WIDE, 48.7, -1]].map(([x, z, dir], i) => {
  const at = (across, back) => ({ x: x + across, z: z + back * dir });
  return {
    x, z, dir, at, door: x + 2.5, color: parseInt(PLAYER_COLORS[i].slice(1), 16),
    bed: { ...at(0.64, 1.4), y: 0.62, yaw: dir > 0 ? Math.PI : 0 }, // lying down, with your head by the window
    wake: { ...at(1.75, 2.85), yaw: -Math.PI / 2 }, // looking at your uniform
    closet: at(3.6, 2.65),
  };
});

const POSTERS = ['HANG IN THERE', 'WORLD\'S OKAYEST COP', 'CALL MOM', 'LIVE LAUGH ARREST', 'RENT WAS DUE FRIDAY', 'DO NOT LEND DALE MONEY'];
const shade = (c, k) => [16, 8, 0].reduce((sum, s) => sum + (Math.min(255, Math.round(((c >> s) & 255) * k)) << s), 0);

// `front` is how high the street side goes before the upstairs starts, and `brick` is the color of the building.
export function buildHome({ box, deco, solid, show, signs, lights, spots, MAT, CURB }, { front, brick }) {
  const { x0, x1, z0, z1, h } = HOME, floor = CURB + 0.01, WALL = 0x968c78, TRIM = 0x4b3a33;
  const outer = (a, y0, b, c, y1, d) => box(a, y0, b, c, y1, d, brick, { mat: MAT.brick });
  const inner = (a, b, c, d, y0 = 0) => box(a, y0, b, c, h, d, WALL, { mat: MAT.rough });

  // ---- The outside --------------------------------------------------------------------
  let from = x0;
  const gaps = [...FLATS.slice(0, 4).map((f) => [f.x + 0.9, f.x + 3.1, 1, 2.35]), [20.6, 22.26, 0, 2.6]].sort((a, b) => a[0] - b[0]);
  for (const [a, b, lo, hi] of gaps) {
    outer(from, 0, z0, a, front, z0 + 0.3);
    outer(a, hi, z0, b, front, z0 + 0.3);
    if (lo) {
      outer(a, 0, z0, b, lo, z0 + 0.3);
      solid(a, lo, z0, b, hi, z0 + 0.3, { glass: true });
      for (let x = a; x <= b + 0.01; x += (b - a) / 2) deco(x - 0.04, lo, z0 + 0.1, x + 0.04, hi, z0 + 0.2, 0xe5ddcb);
      deco(a, lo - 0.08, z0 - 0.08, b, lo, z0 + 0.36, 0xe5ddcb);
    }
    from = b;
  }
  outer(from, 0, z0, x1, front, z0 + 0.3);
  outer(x0, 0, z1 - 0.3, x1, front, z1);
  outer(x0, 0, z0 + 0.3, WEST, front, z1 - 0.3);
  outer(EAST, 0, z0 + 0.3, x1, front, z1 - 0.3);
  deco(x0, 0, z0, x1, floor, z1, 0x7a5a41, { mat: MAT.wood });
  deco(WEST, h, z0 + 0.3, EAST, h + 0.1, z1 - 0.3, 0xc9c0ae);
  for (const x of [20.5, 22.36]) deco(x - 0.1, CURB, z0 - 0.06, x + 0.1, 2.7, z0 + 0.32, TRIM);
  deco(20.4, 2.6, z0 - 0.06, 22.46, 2.75, z0 + 0.32, TRIM);

  // ---- Hallways -----------------------------------------------------------------------
  inner(19.7, 37.3, 19.9, 42.1); inner(22.95, 37.3, 23.15, 42.1); // either side of the entrance
  inner(15.25, 37.3, 15.45, 41.9); inner(27.4, 37.3, 27.6, 41.9); // between neighbors
  inner(15.25, 44.1, 15.45, 48.7); inner(27.4, 44.1, 27.6, 48.7);
  inner(17.3, 44.1, 17.5, 48.7); inner(25.35, 44.1, 25.55, 48.7); // either side of the lobby
  const row = (za, zb, a, b, doors) => {
    for (const d of doors) {
      inner(a, za, d - 0.6, zb);
      inner(d - 0.6, za, d + 0.6, zb, 2.2);
      a = d + 0.6;
    }
    inner(a, za, b, zb);
  };
  row(41.9, 42.1, WEST, 19.7, [FLATS[0].door, FLATS[1].door]);
  row(41.9, 42.1, 23.15, EAST, [FLATS[2].door, FLATS[3].door]);
  row(43.9, 44.1, WEST, 17.5, [FLATS[4].door]);
  row(43.9, 44.1, 25.35, EAST, [FLATS[5].door]);
  deco(11.2, floor, 42.5, 31.65, floor + 0.01, 43.5, 0x6d2f3a);
  deco(20.75, floor, 37.5, 22.1, floor + 0.015, 38.4, 0x5b4a35);
  for (const x of [14.4, 21.43, 28.5]) {
    deco(x - 0.6, h - 0.08, 42.9, x + 0.6, h, 43.1, 0xfff6dc, { glow: 1.2 });
    lights.push({ x, y: h - 0.4, z: 43, color: [1.0, 0.88, 0.64], power: 1.0, radius: 6.5, inside: true });
  }
  for (const [x, text] of [[16.4, 'SUPER (GO AWAY)'], [26.45, 'BOILER ROOM']]) {
    deco(x - 0.5, CURB, 43.84, x + 0.5, 2.15, 43.9, 0x5a5348, { mat: MAT.wood });
    deco(x + 0.32, 1.05, 43.8, x + 0.4, 1.15, 43.84, 0xd8b45c);
    signs.push({ text, w: 0.86, h: 0.16, face: 'n', color: '#ffe2a0', x, y: 1.6, z: 43.82 });
  }

  // ---- Lobby --------------------------------------------------------------------------
  deco(20.2, CURB, 48.62, 22.66, 2.35, 48.7, 0x8d9099); // the elevator
  deco(21.41, CURB, 48.6, 21.45, 2.35, 48.63, 0x3b3d45);
  signs.push({ text: 'OUT OF ORDER', w: 1.5, h: 0.26, face: 'n', color: '#8c1f2b', x: 21.43, y: 1.5, z: 48.59 });
  signs.push({ text: 'SINCE 1987', w: 0.8, h: 0.15, face: 'n', color: '#8c1f2b', x: 21.43, y: 1.27, z: 48.59 });
  box(17.6, CURB, 45.1, 18.5, 0.52, 47.7, 0x5f6b45); // the couch nobody admits to owning
  deco(17.5, CURB, 45.1, 17.8, 1.0, 47.7, 0x525d3b);
  for (const z of [45.75, 47.05]) show('bevel', 18.15, 0.58, z, 0.74, 0.22, 1.24, 0x6d7a50);
  for (const z of [45.18, 47.62]) show('bevel', 18.08, 0.68, z, 0.86, 0.32, 0.18, 0x525d3b); // armrests
  FLATS.forEach((f, i) => { // mailboxes
    const y = 1.45 - Math.floor(i / 3) * 0.42, z = 45.2 + (i % 3) * 0.5;
    deco(25.2, y - 0.18, z - 0.22, 25.35, y + 0.18, z + 0.22, f.color);
    deco(25.19, y + 0.06, z - 0.14, 25.2, y + 0.1, z + 0.14, 0x1c1a1f);
  });
  box(24.5, CURB, 47.4, 25.3, 2.05, 48.6, 0x9c2f35); // snacks
  deco(24.47, 0.75, 47.55, 24.5, 1.85, 48.25, 0xcfeeff, { glow: 0.9 });
  for (let i = 0; i < 12; i++) show('box', 24.46, 0.92 + (i % 4) * 0.25, 47.68 + Math.floor(i / 4) * 0.22, 0.03, 0.14, 0.12, [0xe3b52c, 0xc43a32, 0x2f8c4c, 0x2f55b5, 0xe07a2c][i % 5], { glow: 0.3 });
  lights.push({ x: 23.9, y: 1.4, z: 47.9, color: [0.6, 0.85, 1.0], power: 0.9, radius: 4, inside: true });

  // ---- Apartments ---------------------------------------------------------------------
  FLATS.forEach((f, i) => {
    const { dir, color, door } = f;
    const span = (a, b, c, d) => { const p = f.at(a, b), q = f.at(c, d); return [Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z)]; };
    // A box measured from the west wall and the window, like `at`
    const put = (a, y0, b, c, y1, d, col, o = {}) => { const [ax, az, bx, bz] = span(a, b, c, d); deco(ax, y0, az, bx, y1, bz, col, o); };
    const block = (a, b, c, d, top) => { const [ax, az, bx, bz] = span(a, b, c, d); solid(ax, 0, az, bx, top, bz); };
    const wood = { mat: MAT.wood };

    // Front door, in your color
    const hall = f.at(0, DEEP + 0.2).z;
    for (const s of [-1, 1]) deco(door + s * 0.66 - 0.06, floor, hall - 0.03, door + s * 0.66 + 0.06, 2.3, hall + 0.03, color);
    deco(door - 0.72, 2.18, hall - 0.03, door + 0.72, 2.3, hall + 0.03, color);
    put(1.84, floor, DEEP - 1.15, 1.89, 2.16, DEEP - 0.02, color, wood);
    signs.push({ text: String(i + 1), w: 0.34, h: 0.34, face: dir > 0 ? 's' : 'n', color: '#fff4e2', x: door, y: 2.6, z: hall + dir * 0.02 });

    // Window
    if (dir < 0) {
      put(0.9, 1, 0, 3.1, 2.35, 0.02, 0xffffff, { mat: MAT.sky }); // no real view back here, so this one's painted on
      for (const a of [0.9, 2, 3.1]) put(a - 0.04, 1, 0, a + 0.04, 2.35, 0.05, 0xe5ddcb);
      put(0.86, 0.92, 0, 3.14, 1, 0.08, 0xe5ddcb); put(0.86, 2.35, 0, 3.14, 2.42, 0.05, 0xe5ddcb);
    }
    for (const a of [0.62, 3.0]) put(a, 0.85, 0.02, a + 0.38, 2.5, 0.09, shade(color, 0.75));
    put(0.55, 2.5, 0.03, 3.45, 2.55, 0.1, TRIM);
    put(0, floor, 0.02, 0.02, h, DEEP, shade(color, 0.42)); // one painted wall. The landlord doesn't know

    // Bed
    block(0.06, 0.2, 1.22, 2.46, 0.6);
    put(0.06, CURB, 0.2, 1.22, 1.05, 0.28, 0x6b4329, wood);
    put(0.08, CURB, 0.28, 1.2, 0.4, 2.44, 0x6b4329, wood);
    put(0.1, 0.4, 0.3, 1.18, 0.57, 2.42, 0xe9e4d6);
    put(0.07, 0.46, 1.05, 1.21, 0.62, 2.46, color);
    const pillow = f.at(0.64, 0.6);
    show('bevel', pillow.x, 0.64, pillow.z, 0.74, 0.18, 0.44, 0xf7f3e8);

    // Nightstand and the alarm clock you hate
    put(1.3, CURB, 0.28, 1.72, 0.6, 0.68, 0x7a5232, wood); block(1.3, 0.28, 1.72, 0.68, 0.6);
    put(1.4, 0.6, 0.4, 1.62, 0.72, 0.5, 0x1c1a1f); put(1.42, 0.62, 0.5, 1.6, 0.7, 0.505, 0xff4a3d, { glow: 1.4 });

    // Closet. The uniform hanging on it is drawn by the game window, because it comes and goes.
    put(3.68, CURB, 1.95, 4.23, 2.15, 3.35, 0x6e4a2f, wood); block(3.68, 1.95, 4.23, 3.35, 2.15);
    put(3.66, 0.2, 2.64, 3.68, 2.1, 2.66, 0x2d1f16);
    for (const b of [2.55, 2.75]) put(3.64, 1.0, b - 0.02, 3.68, 1.2, b + 0.02, 0xd8b45c);

    put(1.5, floor, 1.5, 3.3, floor + 0.012, 3.1, shade(color, 0.6));
    const [px, pz] = [f.at(0, 1.4).x + 0.03, f.at(0, 1.4).z];
    deco(px - 0.02, 1.42, pz - 0.78, px, 1.88, pz + 0.78, 0xefe6d0);
    signs.push({ text: POSTERS[i], w: 1.46, h: 0.34, face: 'e', color: '#4a2f4f', x: px + 0.01, y: 1.65, z: pz });

    // A table, and one thing that says something about you
    put(3.25, CURB, 0.25, 4.2, 0.78, 0.95, 0x8a6a42, wood); block(3.25, 0.25, 4.2, 0.95, 0.78);
    const top = f.at(3.72, 0.6), on = (shape, x, y, z, sx, sy, sz, c, o) => show(shape, top.x + x, 0.78 + y, top.z + z * dir, sx, sy, sz, c, o);
    [
      () => { on('bevel', 0, 0.26, 0, 0.72, 0.48, 0.14, 0x20222a); [0xd8d8d0, 0xd8c832, 0x35c0c8, 0x3cb44a, 0xc848c0, 0xc83232, 0x3246c8].forEach((c, k) => on('box', (k - 3) * 0.086, 0.27, 0.075, 0.086, 0.36, 0.01, c, { glow: 0.35 })); for (const s of [-1, 1]) on('hex', s * 0.12, 0.6, 0, 0.018, 0.26, 0.018, 0xb0b5c4, { rot: [0, 0, s * -0.45] }); }, // retro TV
      () => { on('cup', 0, 0.11, 0, 0.26, 0.22, 0.26, 0xb86428); on('puff', 0, 0.42, 0, 0.52, 0.52, 0.52, 0x4b8c48); on('puff', 0.14, 0.58, 0.08, 0.32, 0.32, 0.32, 0x5ca654); }, // potted plant
      () => { for (let k = 0; k < 4; k++) on('bevel', k % 2 ? 0.03 : -0.02, 0.03 + k * 0.052, 0, 0.45, 0.048, 0.45, 0xdcc5a0); }, // pizza boxes
      () => { on('bevel', 0, 0.2, 0, 0.72, 0.4, 0.35, 0x5fc4e8, { glow: 0.45 }); on('wedge', 0.1, 0.22, 0.18, 0.16, 0.1, 0.04, 0xff8a2b, { glow: 0.6, rot: [0, 0, Math.PI / 2] }); on('bevel', 0, 0.42, 0, 0.74, 0.05, 0.37, 0x1c1a1f); }, // fish tank
      () => { on('bevel', 0, 0.04, 0, 0.22, 0.08, 0.22, 0x3e261c); on('hex', 0, 0.18, 0, 0.055, 0.2, 0.055, 0xe8be38, { glow: 0.2 }); on('cup', 0, 0.36, 0, 0.22, 0.22, 0.22, 0xf0c63a, { glow: 0.25 }); }, // trophy cup
      () => { on('bevel', 0, 0.17, 0, 0.62, 0.34, 0.22, 0x7a3b2a, wood); for (const x of [-0.16, 0.16]) on('hex', x, 0.17, 0.115, 0.22, 0.03, 0.22, 0x24212b, { rot: [Math.PI / 2, 0, 0] }); }, // stereo
    ][i]();

    const lamp = f.at(2.4, 2.3);
    show('hex', lamp.x, 2.85, lamp.z, 0.035, 0.3, 0.035, 0x1c1a1f);
    show('cup', lamp.x, 2.64, lamp.z, 0.46, 0.2, 0.46, color, { rot: [Math.PI, 0, 0] });
    show('puff', lamp.x, 2.54, lamp.z, 0.17, 0.17, 0.17, 0xfff0c0, { glow: 1.6 });
    lights.push({ x: lamp.x, y: 2.4, z: lamp.z, color: [1.0, 0.76, 0.5], power: 1.15, radius: 6, inside: true });

    spots.push({ id: `bed${i}`, kind: 'bed', flat: i, y: 0.7, ...f.at(0.85, 1.5) });
    spots.push({ id: `uniform${i}`, kind: 'uniform', flat: i, y: 1.35, ...f.closet });
  });
}
