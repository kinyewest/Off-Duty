// Tipsy City. The server and the game window both build the same city from this file,
// so what you see is always what you bump into.
//
// x goes east, z goes south, y is up. Everything is in meters.

import { CAR } from './config.js';
import { HOME, inHome, buildHome } from './home.js';
import { SHOPS, COUNTER, DECOR, OUT, MART, BANK, buildStores } from './shops.js';
import { LAUNDRY, inLaundry, lairAt } from './town.js';
import { buildLaundry, buildLairs } from './rooms.js';
import { BOARD, ORDER, RINGS } from './darts.js';

const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// Same "random" numbers every time, so everyone gets the same city.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// `lamp` only lights up after dark, and `sky` looks like the sky.
export const MAT = { plain: 0, brick: 1, rough: 2, wood: 3, tile: 4, lamp: 5, sky: 6 };

export const BLOCK = { x: 30, z: 24 }; // half size of the middle block, sidewalk included
export const ROAD = { x: 40, z: 34 }; // outer edge of the road loop
export const EDGE = { x: 47, z: 37 }; // the farthest anyone can walk, apart from a few places indoors
export const TOWN = { x0: -EDGE.x, z0: -EDGE.z, x1: EDGE.x, z1: HOME.z1 };
export const inTown = (x, z, r = 0) => (Math.abs(x) <= EDGE.x - r && Math.abs(z) <= EDGE.z - r) || inHome(x, z) || inLaundry(x, z) || !!lairAt(x, z);
export const CURB = 0.12;

export const BAR = { x0: -12, x1: 8, z0: 5, z1: 21, h: 4.4 };
export const DALE = { x: -9.9, z: 15.5, yaw: -Math.PI / 2 };
export const POLICE = { x0: -27, x1: -5, z0: -21, z1: 1, h: 4.4 };
// The holding cell. Its door is in the bars along z0, centered on `door`.
export const CELL = { x0: -18.2, x1: -9.8, z0: -5, z1: 0.7, door: -14, doorWidth: 1.4 };
// The bit of the cell's back wall that a car can go through. It's at the end of the alley next to Dale's.
// It's wider than the alley, so you can back out again even if you came in crooked.
export const WEAK = { x0: -17.3, x1: -10.7, z0: 0.7, z1: 1, h: 2.7 };
// Where prisoners go: off to the sides, so a rescue doesn't flatten anyone who stays put.
export const CELL_SPOTS = [
  { x: -16.9, z: -2.4 }, { x: -11.6, z: -2.4 }, { x: -16.9, z: -3.7 },
  { x: -11.6, z: -3.9 }, { x: -16.9, z: -1.1 }, { x: -11.6, z: -0.9 },
];
export const BUNK = { x: -10.41, y: 0.68, z: -2.5, yaw: 0 };
// Dale's back room. The door stays shut unless he opens it for you, and there's room for three to sleep.
export const inBack = (x, z) => x > BAR.x0 && x < -6 && z > BAR.z0 && z < 11;
export const BACK_DOOR = { x: -7.7, z: 11, wide: 1.4, h: 2.5 };
export const BACK_BEDS = [{ x: -11.05, y: 0.5, z: 8.4, yaw: Math.PI }, { x: -9.75, y: 0.16, z: 8.7, yaw: Math.PI }, { x: -8.65, y: 0.16, z: 8.7, yaw: Math.PI }];
export const BACK_SPOTS = [{ x: -10.2, z: 10.3 }, { x: -9.2, z: 10.3 }, { x: -7.2, z: 9.4 }, { x: -7.3, z: 8.4 }, { x: -9.2, z: 7.1 }, { x: -10.2, z: 7.1 }];
// Where the jailer hangs around. The first three are right by the cell.
export const JAILER_POSTS = [{ x: -14, z: -6.1 }, { x: -16, z: -6.1 }, { x: -12, z: -6.2 }, { x: -8, z: -3 }, { x: -20, z: -16.5 }];
export const POLICE_DOOR = { x: -16, z: -22.6 };

// Cars waiting at the curb, facing the way traffic goes on their side of the street.
const N = 0, S = Math.PI, E = -Math.PI / 2, W = Math.PI / 2;
export const PARKED = [
  { x: 6, z: 25.2, yaw: W, style: 'sedan', color: '#3f6f9e', name: 'Blue Goose' },
  { x: -20, z: 25.2, yaw: W, style: 'sedan', color: '#b5443c', name: 'Rusty Comet' },
  { x: 18, z: 32.8, yaw: E, style: 'taxi', color: '#e8b02e', name: 'taxi' },
  { x: -9, z: 32.8, yaw: E, style: 'van', color: '#7f8a70', name: 'Grocery Getter' },
  { x: -10, z: -25.2, yaw: E, style: 'police', color: '#22252f', name: 'police cruiser' },
  { x: -21, z: -25.2, yaw: E, style: 'police', color: '#22252f', name: 'police cruiser' },
  { x: 8, z: -32.8, yaw: W, style: 'sedan', color: '#c9c4bc', name: 'Sunday Cruiser' },
  { x: -31.2, z: -3, yaw: N, style: 'sport', color: '#7a4aa8', name: 'Purple Problem' },
  { x: 31.2, z: 3, yaw: S, style: 'sedan', color: '#3c8a72', name: 'Minty' },
  { x: 38.8, z: -8, yaw: N, style: 'van', color: '#b8603a', name: 'Moving Violation' },
  { x: -38.8, z: 9, yaw: S, style: 'sport', color: '#46536b', name: 'Midnight Refund' },
];

// The two lanes that go all the way around the block, as a point every meter or so.
// The outside lane runs counterclockwise and the inside one clockwise: everyone keeps right.
function lane(x, z, r) {
  const out = [];
  const line = (ax, az, bx, bz) => {
    const n = Math.round(Math.hypot(bx - ax, bz - az));
    for (let i = 0; i < n; i++) out.push({ x: ax + ((bx - ax) * i) / n, z: az + ((bz - az) * i) / n, bend: false });
  };
  const curve = (cx, cz, from) => {
    const n = Math.round((r * Math.PI) / 2);
    for (let i = 0; i < n; i++) {
      const a = from - (i / n) * (Math.PI / 2);
      out.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, bend: true });
    }
  };
  line(-x + r, z, x - r, z); curve(x - r, z - r, Math.PI / 2);
  line(x, z - r, x, -z + r); curve(x - r, -z + r, 0);
  line(x - r, -z, -x + r, -z); curve(-x + r, -z + r, -Math.PI / 2);
  line(-x, -z + r, -x, z - r); curve(-x + r, z - r, -Math.PI);
  return out;
}
export const LANES = [lane(36.4, 30.4, 6.5), lane(33.6, 27.6, 5).reverse()];

// Where players appear: inside the bar.
export const SPAWNS = [
  { x: -2, z: 17.5 }, { x: -0.6, z: 16 }, { x: -3.6, z: 16 },
  { x: -2, z: 14.4 }, { x: -0.4, z: 13.4 }, { x: -3.8, z: 13.2 },
];

export function isRoad(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax <= ROAD.x && az <= ROAD.z) return !(ax < BLOCK.x && az < BLOCK.z);
  if (x < -ROAD.x) return z > BLOCK.z && z < ROAD.z;
  if (x > ROAD.x) return z < -BLOCK.z && z > -ROAD.z;
  return false;
}

export function isCrosswalk(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  if (!isRoad(x, z)) return false;
  return (ax > BLOCK.x && az > BLOCK.z - 4 && az < BLOCK.z - 1) ||
    (az > BLOCK.z && ax > BLOCK.x - 4 && ax < BLOCK.x - 1);
}

export const inBar = (x, z) => x > BAR.x0 && x < BAR.x1 && z > BAR.z0 && z < BAR.z1;
export const inStation = (x, z) => x > POLICE.x0 && x < POLICE.x1 && z > POLICE.z0 && z < POLICE.z1;
export const inCell = (x, z) => x > CELL.x0 && x < CELL.x1 && z > CELL.z0 && z < CELL.z1 + 0.3;
// Things that are out of the way get parked underground, where nobody can bump into them.
const hide = (solid, gone, top) => { solid.y0 = gone ? -100 : 0; solid.y1 = gone ? -99 : top; };
export const setCellDoor = (city, open) => hide(city.cellDoor, open, 3);
export const setCellWall = (city, down) => hide(city.cellWall.solid, down, WEAK.h);
export const setBackDoor = (city, open) => hide(city.backDoor, open, BACK_DOOR.h);
export const setProp = (city, id, down) => hide(city.props[id].solid, down, city.props[id].top);
export const groundHeight = (x, z) => (isRoad(x, z) ? 0 : CURB);

export function buildCity() {
  const rnd = seededRandom(1987);
  const solids = []; // things you collide with
  const visuals = []; // things you see
  const signs = []; // text on walls
  const lights = [];
  const spots = []; // things you can press E on
  const props = []; // things a car can send flying

  const show = (shape, x, y, z, sx, sy, sz, color, o = {}) => {
    visuals.push({
      shape, x, y, z, sx, sy, sz,
      color: typeof color === 'number' ? hex(color) : color,
      glow: o.glow || 0, mat: o.mat || 0, rot: o.rot || null,
    });
  };
  const solid = (x0, y0, z0, x1, y1, z1, o = {}) => {
    solids.push({ x0, y0, z0, x1, y1, z1, glass: !!o.glass });
  };
  // Whatever `build` makes comes back as a separate piece, so it can break or move later.
  const piece = (x, z, build) => {
    const from = visuals.length;
    build();
    return { x, z, parts: visuals.splice(from).map((v) => ({ ...v, x: v.x - x, z: v.z - z })), solid: solids.at(-1) };
  };
  // A box from corner to corner that you can both see and bump into.
  const box = (x0, y0, z0, x1, y1, z1, color, o = {}) => {
    show('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, color, o);
    if (o.solid !== false) solid(x0, y0, z0, x1, y1, z1, o);
  };
  const deco = (x0, y0, z0, x1, y1, z1, color, o = {}) =>
    box(x0, y0, z0, x1, y1, z1, color, { ...o, solid: false });

  // ---- Ground -------------------------------------------------------------------------
  deco(-75, -0.5, -55, 75, 0, 55, 0x3b3d47, { mat: MAT.rough });
  const sidewalk = (x0, z0, x1, z1) =>
    deco(x0, -0.4, z0, x1, CURB, z1, 0x8f8c92, { mat: MAT.tile });
  sidewalk(-BLOCK.x, -BLOCK.z, BLOCK.x, BLOCK.z);
  sidewalk(-75, -EDGE.z, 75, -ROAD.z);
  sidewalk(-75, ROAD.z, 75, EDGE.z);
  sidewalk(-43, -ROAD.z, -ROAD.x, BLOCK.z);
  sidewalk(ROAD.x, -BLOCK.z, 43, ROAD.z);
  sidewalk(-75, 21, -43, BLOCK.z);
  sidewalk(43, -BLOCK.z, 75, -21);

  // Lane lines
  for (let x = -70; x < 70; x += 4) {
    if (x > -75 && x < 36) deco(x, 0, 28.9, x + 2, 0.012, 29.1, 0xe3bd4e);
    if (x > -38) deco(x, 0, -29.1, x + 2, 0.012, -28.9, 0xe3bd4e);
  }
  for (let z = -24; z < 24; z += 4) {
    deco(-35.1, 0, z, -34.9, 0.012, z + 2, 0xe3bd4e);
    deco(34.9, 0, z, 35.1, 0.012, z + 2, 0xe3bd4e);
  }
  // Crosswalks
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = BLOCK.x + 0.8 + i * 1.35;
      const x = sx * a, z = sz * (BLOCK.z - 2.5);
      deco(Math.min(x, x + sx * 0.7), 0, z - 1.4, Math.max(x, x + sx * 0.7), 0.014, z + 1.4, 0xd8d8dc);
      const b = sz * (BLOCK.z + 0.8 + i * 1.35), c = sx * (BLOCK.x - 2.5);
      deco(c - 1.4, 0, Math.min(b, b + sz * 0.7), c + 1.4, 0.014, Math.max(b, b + sz * 0.7), 0xd8d8dc);
    }
  }

  // ---- Buildings ----------------------------------------------------------------------
  // `face` is the side the front door is on: n, s, e or w. Stores have a counter instead of a door.
  const building = (x0, z0, x1, z1, h, color, face, name, o = {}) => {
    const shop = o.open ? null : Object.values(SHOPS).find((s) => s.name === name), skin = { mat: o.mat ?? MAT.brick };
    // `open` buildings have a real ground floor, built separately. Only the upstairs goes here.
    box(x0, shop ? COUNTER.top : o.open || 0, z0, x1, h, z1, color, skin);
    deco(x0 - 0.18, h, z0 - 0.18, x1 + 0.18, h + 0.45, z1 + 0.18, o.trim || 0x2f2b38);
    const onX = face === 'n' || face === 's';
    const out = face === 's' || face === 'e' ? 1 : -1;
    const plane = face === 's' ? z1 : face === 'n' ? z0 : face === 'e' ? x1 : x0;
    const lo = onX ? x0 : z0, hi = onX ? x1 : z1, mid = o.at ?? (lo + hi) / 2, door = shop ? (onX ? shop.x : shop.z) : mid;
    // Box stuck to the front wall: a0..a1 along it, y0..y1 up it, sticking out by d.
    const front = (a0, y0, a1, y1, d, c, opt = {}) => {
      const p0 = Math.min(plane, plane + out * d), p1 = Math.max(plane, plane + out * d);
      if (onX) deco(a0, y0, p0, a1, y1, p1, c, opt);
      else deco(p0, y0, a0, p1, y1, a1, c, opt);
    };
    if (!o.open) {
      // Windows, with a door or a counter in between
      const gap = shop ? COUNTER.half + 0.35 : 1;
      for (const [a, b] of [[lo + 0.5, door - gap], [door + gap, hi - 0.5]]) {
        if (b - a < 0.8) continue;
        if (o.garage && a > door) { garage(front, a, b, onX, plane, out, face); continue; }
        front(a, 0.75, b, 2.7, 0.06, o.glass || 0xe0a050, { glow: 0.35, mat: MAT.lamp });
        front(a - 0.15, 0.6, b + 0.15, 0.75, 0.14, 0x24212b);
      }
    }
    if (!o.open && !shop) {
      // Framed storefront door with transom pane & brass handle
      front(mid - 0.82, CURB, mid + 0.82, 2.68, 0.08, 0x24212b);
      front(mid - 0.72, CURB, mid + 0.72, 2.58, 0.12, o.door || 0x4b2f2a, { mat: MAT.wood });
      front(mid - 0.52, 1.55, mid + 0.52, 2.38, 0.14, o.glass || 0xe0a050, { glow: 0.25, mat: MAT.lamp });
      front(mid + 0.44, 1.12, mid + 0.54, 1.38, 0.19, 0xe0bc56);
    }
    if (shop) counter(shop, { lo, hi, door, plane, out, onX, deep: onX ? z1 - z0 : x1 - x0, color, skin });
    // Chunky low-poly storefront awning with scalloped front lip
    front(lo + 0.18, 2.92, hi - 0.18, 3.16, 0.88, o.awning || 0x8c2f39);
    front(lo + 0.18, 2.78, hi - 0.18, 2.92, 0.94, o.trim || 0x24212b);
    if (name) {
      const width = Math.min(hi - lo - 1, name.length * 0.52 + 1);
      front(mid - width / 2, 3.25, mid + width / 2, 4.25, 0.16, 0x18161f);
      const p = plane + out * 0.18;
      signs.push({
        text: name, w: width - 0.2, h: 0.8, face, color: o.sign || '#ffd166',
        x: onX ? mid : p, y: 3.75, z: onX ? p : mid,
      });
    }
    // Apartment windows above
    const n = Math.max(1, Math.floor((hi - lo - 1) / 2.4));
    const gap = (hi - lo) / n;
    for (let y = 5.2; y + 1.6 < h; y += 2.9) {
      for (let i = 0; i < n; i++) {
        const a = lo + gap * (i + 0.5);
        const lit = rnd() < 0.42;
        front(a - 0.62, y - 0.08, a + 0.62, y + 1.58, 0.05, 0x211e29);
        front(a - 0.5, y, a + 0.5, y + 1.5, 0.08,
          lit ? (rnd() < 0.5 ? 0xffd890 : 0xffb870) : 0x39445e, { glow: lit ? 0.8 : 0.06, mat: lit ? MAT.lamp : MAT.plain });
        front(a - 0.72, y - 0.2, a + 0.72, y - 0.08, 0.22, 0x6d6472);
      }
    }
    // Roof clutter: detailed low-poly HVAC unit with top fan shroud
    if (rnd() < 0.7) {
      const rx = x0 + (x1 - x0) * (0.25 + rnd() * 0.5), rz = z0 + (z1 - z0) * (0.3 + rnd() * 0.4);
      show('bevel', rx, h + 0.62, rz, 1.55, 1.24, 1.55, 0x7d828c);
      show('hex', rx, h + 1.28, rz, 0.92, 0.14, 0.92, 0x343844);
    }
  };

  // A hole in the front wall with a counter in it. The shopkeeper stands in there.
  function counter(shop, { lo, hi, door, plane, out, onX, deep, color, skin }) {
    const { half, top } = COUNTER, back = COUNTER.deep, a = door - half, b = door + half, wood = { mat: MAT.wood };
    // Like `box`, but measured along the front and in from it
    const put = (make, a0, y0, d0, a1, y1, d1, c, o) => {
      const p0 = Math.min(plane - out * d0, plane - out * d1), p1 = Math.max(plane - out * d0, plane - out * d1);
      if (onX) make(a0, y0, p0, a1, y1, p1, c, o); else make(p0, y0, a0, p1, y1, a1, c, o);
    };
    put(box, lo, 0, 0, a, top, deep, color, skin); put(box, b, 0, 0, hi, top, deep, color, skin); put(box, a, 0, back, b, top, deep, color, skin);
    const wall = { mat: MAT.rough, glow: 0.1 };
    put(deco, a, 0, 0, b, CURB + 0.01, back, 0x7a5a41, wood);
    put(deco, a, 0, back - 0.02, b, top, back, shop.paint, wall); put(deco, a, 0, 0.04, a + 0.02, top, back, shop.paint, wall); put(deco, b - 0.02, 0, 0.04, b, top, back, shop.paint, wall);
    put(deco, a, top - 0.03, 0.02, b, top, back, 0xd8d0bd, { glow: 0.12 });
    put(box, a, 0, 0.06, b, 1.06, 0.6, 0x5b4030, wood); put(deco, a - 0.08, 1.06, -0.14, b + 0.08, 1.13, 0.66, 0x8a5a34, wood);
    for (const s of [a, b]) put(deco, s - 0.09, CURB, -0.05, s + 0.09, top, 0.06, 0x2f2b38);
    put(deco, a, top - 0.12, -0.05, b, top + 0.06, 0.06, 0x2f2b38);
    DECOR[shop.id]((shape, x, y, d, wide, tall, thick, c, o = {}) => {
      const rot = o.rot || (!o.lie ? null : (o.lie === 'd') === onX ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]);
      const along = door + x, p = plane - out * d, sizes = o.lie || onX ? [wide, tall, thick] : [thick, tall, wide];
      show(shape, onX ? along : p, y, onX ? p : along, ...sizes, c, { ...o, rot });
    });
    const at = (d) => ({ x: onX ? door : plane - out * d, z: onX ? plane - out * d : door });
    signs.push({ text: shop.sketchy ? 'CASH ONLY' : 'CARDS OK', w: 1.7, h: 0.36, face: shop.face, color: shop.sketchy ? '#ffb0a0' : '#c9ffd8', ...at(0.045), y: 0.62 });
    lights.push({ ...at(0.75), y: 2.35, color: shop.sketchy ? [0.95, 0.9, 0.55] : [1.0, 0.86, 0.62], power: 2, radius: 5.5 });
  }
  // The chop shop's big door
  function garage(front, a, b, onX, plane, out, face) {
    front(a - 0.12, 0, b + 0.12, 2.84, 0.05, 0x2f2b38);
    for (let y = 0.12; y < 2.6; y += 0.3) front(a, y, b, y + 0.27, 0.1, 0x6d737f);
    front((a + b) / 2 - 0.25, 0.32, (a + b) / 2 + 0.25, 0.4, 0.15, 0x24212b);
    const p = plane + out * 0.12, mid = (a + b) / 2;
    signs.push({ text: 'WE BUY CARS', w: 4.2, h: 0.6, face, color: '#ffd166', x: onX ? mid : p, y: 1.95, z: onX ? p : mid });
    signs.push({ text: 'ANYBODY\'S CARS', w: 3.6, h: 0.36, face, color: '#ffd166', x: onX ? mid : p, y: 1.4, z: onX ? p : mid });
  }

  // Middle block
  building(12, 5, 27, 21, 8.6, 0x9c5a4a, 's', 'TIPSY MART', { awning: 0x2f7d5b, sign: '#8dffbd', open: MART.h });
  building(-27, 5, -16, 21, 11.4, 0x6d6a86, 's', 'CASH 4 STUFF', { awning: 0xb9812d });
  building(-27, -21, -5, 1, 9, 0x8b93a8, 'n', 'TIPSY CITY POLICE', {
    mat: MAT.rough, awning: 0x24407a, sign: '#9fc4ff', open: POLICE.h,
  });
  building(-1, -21, 12, 1, 11.4, 0xc2b08a, 'n', 'FIRST TIPSY BANK', {
    mat: MAT.rough, awning: 0x3f5b45, sign: '#ffe9a8', open: BANK.h,
  });
  building(16, -21, 27, 1, 14, 0xd4d3d6, 'n', 'HOSPITAL', {
    mat: MAT.rough, awning: 0xb13a3a, sign: '#ff8f8f', glass: 0xd8f1ff,
  });

  // Across the street, all the way around. This is also the edge of the map for now.
  const palette = [0x8a4b45, 0x7a6f8c, 0xa9775a, 0x5d7480, 0x96614f, 0x70805f, 0x8c7f77, 0x5f5a7c];
  const row = (names, start, end, make) => {
    const w = (end - start) / names.length;
    names.forEach((name, i) => {
      make(start + w * i, start + w * (i + 1), 8 + Math.floor(rnd() * 5) * 2.9,
        palette[Math.floor(rnd() * palette.length)], name);
    });
  };
  const awnings = [0x8c2f39, 0x2f5d7d, 0xb9812d, 0x3f6b48, 0x6d3f7a];
  // These two are half hidden by the building on the corner, so their front is off to one side.
  const AT = { 'GUNS & BUNS': SHOPS.guns.x, 'MATTRESS KINGDOM': -SHOPS.guns.x };
  const pick = (name) => ({ awning: awnings[Math.floor(rnd() * awnings.length)], at: AT[name], garage: name === SHOPS.chop.name });
  let homeColor = 0, washColor = 0;
  row(['', "LUCKY'S LAUNDRY", 'BIG SLICE PIZZA', 'HOTEL NIGHTCAP', 'CRUMBLE ARMS', 'GUNS & BUNS', ''], -75, 75, (a, b, h, c, n) => {
    const home = n === 'CRUMBLE ARMS';
    if (home) homeColor = c;
    if (n === "LUCKY'S LAUNDRY") washColor = c;
    building(a, EDGE.z, b, EDGE.z + 12, h, c, 'n', n, { ...pick(n), open: home ? POLICE.h : washColor === c && n.startsWith('LUCKY') ? LAUNDRY.h : 0 });
  });
  row(['', 'MATTRESS KINGDOM', "VINNY'S MEATS", 'TIPSY TATTOO', 'BAIL BONDS', 'DONUT EMERGENCY', ''],
    -75, 75, (a, b, h, c, n) => building(a, -EDGE.z - 12, b, -EDGE.z, h, c, 's', n, pick(n)));
  row(['KARAOKE JAIL', 'WIGS', 'CHOP SHOP AUTO', 'NOODLE HOLE'],
    -37, 21, (a, b, h, c, n) => building(-55, a, -43, b, h, c, 'e', n, pick(n)));
  row(['PET PSYCHIC', "MOE'S PAWN", 'GOLD TOOTH DENTAL', 'TINY GYM', 'LAST CALL TAXI'],
    -21, 37, (a, b, h, c, n) => building(43, a, 55, b, h, c, 'w', n, pick(n)));

  buildHome({ box, deco, solid, show, signs, lights, spots, MAT, CURB }, { front: POLICE.h, brick: homeColor });
  buildStores({ box, deco, solid, show, signs, lights, spots, MAT, CURB, rnd: seededRandom(4711) });
  buildLaundry({ box, deco, solid, show, signs, lights, spots, MAT, CURB, rnd: seededRandom(1312) }, washColor);
  buildLairs({ box, deco, solid, show, signs, lights, spots, MAT, CURB });

  // Road closed at the two ends that lead out of the neighborhood
  const closed = (x, z0, z1, face) => {
    solid(x - 0.5, 0, z0 - 1, x + 0.5, 30, z1 + 1, { glass: true });
    for (let z = z0 + 0.6; z < z1 - 1; z += 2.7) {
      show('bevel', x, 0.75, z + 1.1, 0.26, 0.42, 2.2, 0xf0ece4);
      for (let k = 0; k < 3; k++) deco(x - 0.15, 0.56, z + 0.15 + k * 0.75, x + 0.15, 0.94, z + 0.5 + k * 0.75, 0xe86428);
      for (const dz of [0.28, 1.92]) {
        show('box', x - 0.12, 0.28, z + dz, 0.08, 0.6, 0.14, 0x4b4e58, { rot: [0, 0, -0.22] });
        show('box', x + 0.12, 0.28, z + dz, 0.08, 0.6, 0.14, 0x4b4e58, { rot: [0, 0, 0.22] });
      }
      show('dome', x, 1.03, z + 1.1, 0.18, 0.16, 0.18, 0xffaa28, { glow: 1.4 }); // amber warning beacon
    }
    const out = face === 'e' ? 0.2 : -0.2;
    show('bevel', x, 1.55, (z0 + z1) / 2, 0.24, 0.94, 3.4, 0xe88628);
    signs.push({ text: 'ROAD CLOSED', w: 3.1, h: 0.7, face, color: '#1b1820', x: x + out, y: 1.55, z: (z0 + z1) / 2 });
  };
  closed(-46.5, 21, 37, 'e');
  closed(46.5, -37, -21, 'w');

  // ---- Dale's bar ---------------------------------------------------------------------
  let cellWall;
  const { x0: bx0, x1: bx1, z0: bz0, z1: bz1, h: bh } = BAR;
  const brick = 0x7b3f35, inner = 0x5a3b2e, t = 0.3;
  const wall = (x0, y0, z0, x1, y1, z1) => box(x0, y0, z0, x1, y1, z1, brick, { mat: MAT.brick });
  deco(bx0, 0, bz0, bx1, CURB + 0.01, bz1, 0x6e472f, { mat: MAT.wood });
  // Front wall: window, door, window
  wall(bx0, 0, bz1 - t, -10.5, bh, bz1);
  wall(-10.5, 0, bz1 - t, -5, 1, bz1);
  wall(-10.5, 2.9, bz1 - t, -5, bh, bz1);
  wall(-5, 0, bz1 - t, -3.1, bh, bz1);
  wall(-3.1, 2.65, bz1 - t, -0.9, bh, bz1);
  wall(-0.9, 0, bz1 - t, 1, bh, bz1);
  wall(1, 0, bz1 - t, 6.5, 1, bz1);
  wall(1, 2.9, bz1 - t, 6.5, bh, bz1);
  wall(6.5, 0, bz1 - t, bx1, bh, bz1);
  for (const [a, b] of [[-10.5, -5], [1, 6.5]]) {
    solid(a, 1, bz1 - t, b, 2.9, bz1, { glass: true });
    for (let x = a; x <= b + 0.01; x += (b - a) / 4) deco(x - 0.05, 1, bz1 - 0.2, x + 0.05, 2.9, bz1 - 0.1, 0x231c1c);
    deco(a, 1.9, bz1 - 0.2, b, 1.98, bz1 - 0.1, 0x231c1c);
  }
  // Back wall with the alley door
  wall(bx0, 0, bz0, 4, bh, bz0 + t);
  wall(4, 2.55, bz0, 5.8, bh, bz0 + t);
  wall(5.8, 0, bz0, bx1, bh, bz0 + t);
  // Sides and roof
  wall(bx0, 0, bz0 + t, bx0 + t, bh, bz1 - t);
  wall(bx1 - t, 0, bz0 + t, bx1, bh, bz1 - t);
  box(bx0, bh, bz0, bx1, bh + 0.35, bz1, 0x2f2b38);
  deco(bx0 - 0.15, bh + 0.35, bz1 - 0.2, bx1 + 0.15, bh + 0.95, bz1 + 0.15, 0x2a2233);
  // Dale's back room
  const partition = (x0, y0, z0, x1, y1, z1) => box(x0, y0, z0, x1, y1, z1, inner, { mat: MAT.wood });
  partition(-6.1, 0, bz0 + t, -5.9, bh, 11.1);
  partition(bx0 + t, 0, 10.9, -8.4, bh, 11.1);
  partition(-8.4, 2.5, 10.9, -7, bh, 11.1);
  partition(-7, 0, 10.9, -6.1, bh, 11.1);
  solid(BACK_DOOR.x - BACK_DOOR.wide / 2, 0, 10.92, BACK_DOOR.x + BACK_DOOR.wide / 2, BACK_DOOR.h, 11.08);
  const backDoor = solids.at(-1);
  signs.push({ text: 'STAFF ONLY', w: 1.3, h: 0.24, face: 's', color: '#ffb0a0', x: BACK_DOOR.x, y: 2.75, z: 11.12 });
  spots.push({ id: 'backdoor', kind: 'backdoor', x: BACK_DOOR.x, y: 1.5, z: 11 });
  // Somewhere to sleep when home isn't an option
  box(-11.5, CURB, 7.35, -10.6, 0.42, 9.45, 0x4d5a3c);
  deco(-11.48, 0.42, 7.37, -10.62, 0.5, 9.43, 0x7c8a5e); show('bevel', -11.05, 0.54, 7.68, 0.66, 0.14, 0.4, 0xe9e4d6);
  deco(-11.5, 0.46, 8.3, -10.6, 0.54, 9.46, 0x7a5a3a);
  for (const [b, c] of [[BACK_BEDS[1], 0x3f5a7a], [BACK_BEDS[2], 0x7a3f4a]]) {
    show('bevel', b.x, 0.17, b.z, 0.78, 0.12, 2.0, c);
    show('bevel', b.x, 0.24, b.z - 0.72, 0.56, 0.12, 0.34, 0xe9e4d6);
  }
  spots.push({ id: 'cot', kind: 'cot', x: -10.9, y: 0.6, z: 8.5 });
  box(-11.5, CURB, 5.6, -9.4, 1.0, 6.6, 0x8a6a42, { mat: MAT.wood });
  box(-11.3, 1.0, 5.7, -10.3, 1.7, 6.5, 0x7b5c39, { mat: MAT.wood });
  for (const [x, z] of [[-6.8, 6.2], [-6.8, 7.3], [-7.8, 6.1]]) {
    show('tire', x, 0.6, z, 0.82, 0.95, 0.82, 0x7a4a2a, { mat: MAT.wood }); // chunky low-poly barrel
    for (const y of [0.35, 0.85]) show('tire', x, y, z, 0.85, 0.07, 0.85, 0x3c3e48); // iron hoops
    solid(x - 0.35, 0, z - 0.35, x + 0.35, 1.07, z + 0.35);
  }
  // Counter, shelves, stools
  box(-8.6, CURB, 12.4, -7.8, 1.12, 18.6, 0x4a2c20, { mat: MAT.wood });
  deco(-8.75, 1.12, 12.3, -7.6, 1.2, 18.7, 0x8a5a34, { mat: MAT.wood });
  box(bx0 + t, CURB, 12.4, -11.2, 0.95, 18.6, 0x3e261c, { mat: MAT.wood });
  const bottle = [0x3f8f5a, 0xb5651d, 0x9bc4d8, 0x7a2533, 0xd9b340, 0x4a5fa8];
  for (let s = 0; s < 3; s++) {
    const y = 1.45 + s * 0.55;
    deco(bx0 + t, y - 0.05, 12.5, -11.35, y, 18.5, 0x6b4329, { mat: MAT.wood });
    for (let z = 12.75; z < 18.4; z += 0.27) {
      if (rnd() < 0.14) continue;
      const c = bottle[Math.floor(rnd() * bottle.length)], h = 0.2 + rnd() * 0.12;
      show('hex', -11.53, y + h / 2, z, 0.1, h, 0.1, c, { glow: 0.18 });
      show('cone', -11.53, y + h + 0.05, z, 0.07, 0.12, 0.07, c, { glow: 0.18 });
    }
  }
  for (let z = 13.2; z < 18.4; z += 1.2) {
    show('hex', -6.9, 0.45, z, 0.09, 0.7, 0.09, 0x969aa8);
    show('cone', -6.9, 0.17, z, 0.44, 0.1, 0.44, 0x7c808e);
    show('ring', -6.9, 0.34, z, 0.36, 0.36, 0.04, 0xb0b5c4, { rot: [Math.PI / 2, 0, 0] }); // chrome footrest
    show('bevel', -6.9, 0.84, z, 0.46, 0.14, 0.46, 0xa82e36); // cushioned red barstool seat
    solid(-7.08, 0, z - 0.18, -6.72, 0.88, z + 0.18);
  }
  // Beer taps
  for (const z of [17.2, 17.55, 17.9]) {
    show('hex', -8.3, 1.36, z, 0.06, 0.34, 0.06, 0xd8dce6);
    show('cup', -8.3, 1.58, z, 0.085, 0.19, 0.085, 0xe0aa38);
  }
  // Pool table
  box(0.4, 0.62, 9.2, 3.6, 0.92, 11, 0x54301e, { mat: MAT.wood });
  deco(0.55, 0.9, 9.35, 3.45, 0.935, 10.85, 0x1f8a57);
  for (const [x, z] of [[0.6, 9.4], [3.4, 9.4], [0.6, 10.8], [3.4, 10.8]]) show('bevel', x, 0.37, z, 0.2, 0.5, 0.2, 0x3d2215);
  for (let i = 0; i < 16; i++) rnd(); // the balls used to be glued on around here
  for (const x of [0.52, 2, 3.48]) for (const z of [9.32, 10.88]) show('hex', x, 0.925, z, 0.2, 0.03, 0.2, 0x0d0d10); // pockets
  spots.push({ id: 'pool', kind: 'pool', x: 2, y: 0.95, z: 10.1 });
  // Pool cues, on the wall by the alley door
  deco(6.3, 0.95, bz0 + t, 7.3, 1.02, bz0 + t + 0.1, 0x4a2c20, { mat: MAT.wood });
  deco(6.3, 1.75, bz0 + t, 7.3, 1.82, bz0 + t + 0.08, 0x4a2c20, { mat: MAT.wood });
  for (let i = 0; i < 5; i++) {
    show('hex', 6.42 + i * 0.19, 1.34, bz0 + t + 0.07, 0.035, 0.78, 0.035, 0x2a1c18);
    show('hex', 6.42 + i * 0.19, 2.08, bz0 + t + 0.07, 0.024, 0.78, 0.024, 0xd9b07a);
  }
  spots.push({ id: 'rack', kind: 'rack', x: 6.8, y: 1.5, z: bz0 + t + 0.1 });
  // Dartboard, on a square of cork for the ones that miss. Every wedge is where shared/darts.js says it is
  {
    const { y, z, r, rim } = BOARD, wall = bx1 - t, turn = Math.PI / 10, flat = [0, 0, Math.PI / 2];
    deco(wall - 0.03, y - 0.62, z - 0.62, wall, y + 0.62, z + 0.62, 0xa9825a);
    for (const [a, b, c, d] of [[-0.66, -0.66, 0.66, -0.6], [-0.66, 0.6, 0.66, 0.66]]) { deco(wall - 0.05, y + b, z + a, wall, y + d, z + c, 0x4a2c20); deco(wall - 0.05, y + a, z + b, wall, y + c, z + d, 0x4a2c20); }
    show('cyl', wall - 0.05, y, z, rim * 2, 0.06, rim * 2, 0x17161b, { rot: flat });
    const ring = (from, to, colors, out) => {
      for (let i = 0; i < 20; i++) {
        const a = i * turn, mid = (from + to) / 2, wide = 2 * mid * Math.tan(turn / 2) * 1.03;
        show('box', wall - out, y + Math.cos(a) * mid, z + Math.sin(a) * mid, 0.006, to - from, wide, colors[i % 2], { rot: [a, 0, 0] });
      }
    };
    ring(RINGS.outer, RINGS.triple[0], [0x1d1c21, 0xe9dcb8], 0.083);
    ring(RINGS.triple[1], RINGS.double[0], [0x1d1c21, 0xe9dcb8], 0.083);
    ring(...RINGS.triple, [0xc23b33, 0x2f8a4e], 0.085);
    ring(...RINGS.double, [0xc23b33, 0x2f8a4e], 0.085);
    show('cyl', wall - 0.084, y, z, RINGS.outer * 2, 0.008, RINGS.outer * 2, 0x2f8a4e, { rot: flat });
    show('cyl', wall - 0.087, y, z, RINGS.bull * 2, 0.01, RINGS.bull * 2, 0xc23b33, { rot: flat, glow: 0.15 });
    ORDER.forEach((n, i) => signs.push({ text: String(n), w: 0.075, h: 0.05, face: 'w', color: '#f3ead2', x: wall - 0.084, y: y + Math.cos(i * turn) * 0.295, z: z + Math.sin(i * turn) * 0.295 }));
    show('cup', wall - 0.1, 1.0, z + 0.95, 0.13, 0.15, 0.13, 0xd8553f); // darts to take
    for (const [dx, dz] of [[-0.02, -0.02], [0.02, 0.01], [0, 0.03]]) show('hex', wall - 0.1 + dx, 1.12, z + 0.95 + dz, 0.012, 0.14, 0.012, 0xffd34d);
    deco(wall - 0.2, 0.88, z + 0.8, wall, 0.92, z + 1.1, 0x4a2c20, { mat: MAT.wood });
    deco(BOARD.line - 0.03, CURB + 0.011, z - 0.5, BOARD.line + 0.03, CURB + 0.016, z + 0.5, 0xf3ead2); // stand behind this
    spots.push({ id: 'darts', kind: 'darts', x: wall - 0.1, y: 1.35, z: z + 0.3 });
  }
  // Booths by the window
  for (const x of [2.4, 5.6]) {
    show('hex', x, 0.82, 18, 1.18, 0.08, 1.18, 0x7a4b2d, { mat: MAT.wood });
    show('hex', x, 0.46, 18, 0.14, 0.7, 0.14, 0x3b3840);
    show('cone', x, 0.17, 18, 0.52, 0.1, 0.52, 0x3b3840);
    solid(x - 0.45, 0, 17.55, x + 0.45, 0.86, 18.45);
    for (const dz of [-1, 1]) {
      show('bevel', x, 0.38, 18 + dz, 0.66, 0.46, 0.52, 0x842c38);
      show('bevel', x, 0.72, 18 + dz * 1.2, 0.66, 0.46, 0.14, 0x6e232e); // booth backrest
      solid(x - 0.28, 0, 18 + dz - 0.22, x + 0.28, 0.7, 18 + dz + 0.22);
    }
  }
  // Retro arched low-poly jukebox
  show('bevel', -5.4, 0.92, 6.8, 0.6, 1.6, 1.2, 0x5c2b68);
  show('dome', -5.4, 1.82, 6.8, 0.62, 0.52, 1.22, 0x803c92, { glow: 0.25 });
  deco(-5.11, 0.92, 6.4, -5.05, 1.52, 7.2, 0x6fe3ff, { glow: 1 });
  deco(-5.11, 0.32, 6.4, -5.05, 0.78, 7.2, 0xff6fb5, { glow: 0.8 });
  for (const dz of [-0.52, 0.52]) show('hex', -5.08, 1.0, 6.8 + dz, 0.08, 1.45, 0.08, 0xffb347, { glow: 0.9 }); // neon pillars
  solid(-5.7, CURB, 6.2, -5.1, 1.7, 7.4);
  // Hanging pool-hall lamps
  for (const [x, z] of [[-7.6, 14], [-7.6, 17], [2, 10.1], [4, 17.6], [-2, 13], [-9, 8]]) {
    show('hex', x, 3.75, z, 0.035, 1.3, 0.035, 0x1c1a1f);
    show('cup', x, 3.06, z, 0.58, 0.24, 0.58, 0x2c6148, { rot: [Math.PI, 0, 0] }); // tapered conical shade
    show('puff', x, 2.92, z, 0.2, 0.2, 0.2, 0xfff0c0, { glow: 1.6 });
    lights.push({ x, y: 2.75, z, color: [1.0, 0.72, 0.42], power: 2.0, radius: 8, inside: true });
  }
  // Sign outside
  deco(-6.6, 4.45, bz1, 2.6, 5.95, bz1 + 0.25, 0x17131d);
  show('box', -2, 5.98, bz1 + 0.16, 9.3, 0.08, 0.1, 0xff3d78, { glow: 0.9 });
  show('box', -2, 4.42, bz1 + 0.16, 9.3, 0.08, 0.1, 0xff3d78, { glow: 0.9 });
  signs.push({ text: "DALE'S BAR", w: 8.6, h: 1.3, face: 's', color: '#ff86ad', glow: 1.1, x: -2, y: 5.2, z: bz1 + 0.27 });
  signs.push({ text: 'NO COPS (KIDDING)', w: 1.9, h: 0.36, face: 's', color: '#ffe2a0', x: 0.05, y: 1.7, z: bz1 + 0.02 });
  lights.push({ x: -2, y: 4.6, z: bz1 + 2, color: [1.0, 0.36, 0.55], power: 2.4, radius: 11 });

  // ---- Police station -----------------------------------------------------------------
  {
    const { x0, x1, z0, z1, h } = POLICE, c = CELL;
    const pwall = (a, y0, b, a1, y1, b1, color = 0x8b93a8) => box(a, y0, b, a1, y1, b1, color, { mat: MAT.rough });
    deco(x0, 0, z0, x1, CURB + 0.01, z1, 0x6f7686, { mat: MAT.tile });
    // Front, with the main door and two windows
    pwall(x0, 0, z0, -25.5, h, z0 + t); pwall(-19, 0, z0, -17, h, z0 + t);
    pwall(-17, 2.65, z0, -15, h, z0 + t); pwall(-15, 0, z0, -13, h, z0 + t); pwall(-6.5, 0, z0, x1, h, z0 + t);
    for (const [a, b] of [[-25.5, -19], [-13, -6.5]]) {
      pwall(a, 0, z0, b, 1, z0 + t); pwall(a, 2.7, z0, b, h, z0 + t);
      solid(a, 1, z0, b, 2.7, z0 + t, { glass: true });
      for (let x = a; x <= b + 0.01; x += (b - a) / 4) deco(x - 0.05, 1, z0 + 0.1, x + 0.05, 2.7, z0 + 0.2, 0x24407a);
    }
    // The back wall, behind the cell. The city went with the cheapest offer on the middle bit.
    pwall(x0, 0, z1 - t, WEAK.x0, h, z1, 0x7d7f8c); pwall(WEAK.x1, 0, z1 - t, x1, h, z1, 0x7d7f8c);
    pwall(WEAK.x0, WEAK.h, z1 - t, WEAK.x1, h, z1, 0x7d7f8c);
    cellWall = piece(0, 0, () => {
      for (const [a, b, y, l, turn] of [[-15.2, 1.1, 0.9, 0.9, 0.9], [-14.7, 1.55, 1.0, 0.7, -0.6], [-14.2, 1.2, 1.0, 0.8, 0.8], [-13.6, 1.75, 1.0, 0.8, 0.5], [-13.2, 1.3, 1.0, 0.7, -1.0], [-14.9, 0.55, 1.0, 0.6, -0.4], [-16.3, 1.5, 1.0, 0.8, 0.7], [-16.8, 0.8, 1.0, 0.6, -0.8], [-12, 1.1, 1.0, 0.9, -0.5], [-11.4, 1.7, 1.0, 0.6, 0.9]]) {
        show('box', a, b, z1 + 0.005, l, 0.035, 0.02, 0x3a3b44, { rot: [0, 0, turn] });
      }
      pwall(WEAK.x0, 0, z1 - t, WEAK.x1, WEAK.h, z1, 0x90887c);
    });
    Object.assign(cellWall.solid, { breaks: CAR.smash, slows: 0.62 });
    signs.push({ text: 'BUILT BY THE LOWEST BIDDER', w: 3.3, h: 0.34, face: 's', color: '#ffd166', x: -14, y: 3.1, z: z1 + 0.03 });
    pwall(x0, 0, z0 + t, x0 + t, h, z1 - t);
    // East side, with a side door onto the alley
    pwall(x1 - t, 0, z0 + t, x1, h, -14.2); pwall(x1 - t, 2.5, -14.2, x1, h, -12.6); pwall(x1 - t, 0, -12.6, x1, h, z1 - t);
    // Wall between the lobby and the back
    for (const [a, b] of [[x0 + t, -22], [-20.4, -9], [-7.4, x1 - t]]) pwall(a, 0, -11, b, h, -10.8, 0x5d6b8c);
    for (const [a, b] of [[-22, -20.4], [-9, -7.4]]) pwall(a, 2.5, -11, b, h, -10.8, 0x5d6b8c);
    // Front desk
    box(-24, CURB, -15.6, -18, 1.15, -14.9, 0x5b4030, { mat: MAT.wood });
    deco(-24.1, 1.15, -15.75, -17.9, 1.22, -14.8, 0x8a5a34, { mat: MAT.wood });
    deco(-21.8, 1.22, -15.3, -21.2, 1.62, -15.2, 0x20222b); deco(-21.75, 1.27, -15.19, -21.25, 1.58, -15.17, 0x7fd4ff, { glow: 0.8 });
    signs.push({ text: 'TAKE A NUMBER', w: 2.6, h: 0.42, face: 'n', color: '#dfe8ff', x: -21, y: 0.75, z: -15.62 });
    // Where you clock in
    deco(-19.55, 1.22, -15.5, -19.05, 1.8, -15.2, 0x59607a); deco(-19.48, 1.5, -15.52, -19.12, 1.72, -15.5, 0x9dffb0, { glow: 0.9 });
    deco(-19.45, 1.3, -15.53, -19.15, 1.34, -15.5, 0x17131d);
    signs.push({ text: 'CLOCK IN', w: 0.34, h: 0.13, face: 'n', color: '#0d2a18', x: -19.3, y: 1.61, z: -15.53 });
    spots.push({ id: 'work', kind: 'work', x: -19.3, y: 1.5, z: -15.4 });
    for (const x of [-12, -11, -10]) {
      show('bevel', x, 0.5, -19.8, 0.7, 0.14, 0.6, 0x3d5fa0); show('bevel', x, 0.9, -20.1, 0.7, 0.7, 0.12, 0x35538e);
      for (const dx of [-0.26, 0.26]) deco(x + dx - 0.03, CURB, -20.0, x + dx + 0.03, 0.45, -19.6, 0x2c2e38);
      solid(x - 0.35, 0, -20.2, x + 0.35, 0.57, -19.5);
    }
    // Office desks and cabinets: good cover if you're sneaking a friend out
    for (const [x, z] of [[-24, -8.2], [-20.7, -4.4], [-23.6, -2.4]]) {
      box(x - 0.9, CURB, z - 0.45, x + 0.9, 0.88, z + 0.45, 0x77614a, { mat: MAT.wood });
      show('bevel', x, 1.12, z - 0.01, 0.62, 0.42, 0.09, 0x222530); // monitor
      deco(x - 0.26, 0.96, z - 0.06, x + 0.26, 1.28, z - 0.04, 0x7fd4ff, { glow: 0.4 }); // screen
      deco(x + 0.45, 0.88, z - 0.25, x + 0.75, 0.95, z + 0.15, 0xe9e4d6);
      show('cup', x - 0.6, 0.94, z + 0.1, 0.1, 0.12, 0.1, 0xd8553f);
    }
    for (const [x, z] of [[-15.4, -10], [-14.6, -10], [-6, 0.1], [-6.8, 0.1]]) {
      box(x - 0.36, CURB, z - 0.36, x + 0.36, 1.75, z + 0.36, 0x59607a);
      for (let y = 0.5; y < 1.7; y += 0.4) deco(x - 0.1, y, z - 0.38, x + 0.1, y + 0.05, z - 0.36, 0xc3c8d4);
    }
    // Evidence locker
    box(x0 + t, CURB, -6.6, -26.1, 2.3, -4.6, 0x3e4a68);
    for (let z = -6.35; z < -4.8; z += 0.65) deco(-26.12, 0.3, z, -26.06, 2.15, z + 0.5, 0x5d6b8c);
    signs.push({ text: 'EVIDENCE', w: 1.7, h: 0.36, face: 'e', color: '#ffd166', x: -26.05, y: 2.55, z: -5.6 });
    deco(x0 + t, 2.32, -6.6, -26.07, 2.78, -4.6, 0x18161f);
    spots.push({ id: 'evidence', kind: 'evidence', x: -26, y: 1.3, z: -5.6 });
    // The cell
    const bar = (x, z) => show('hex', x, 1.5, z, 0.05, 2.8, 0.05, 0x9aa0ae);
    const rail = (ax, az, bx, bz) => { for (const y of [0.35, 1.5, 2.9]) deco(ax - 0.04, y, az - 0.04, bx + 0.04, y + 0.07, bz + 0.04, 0x7d8390); };
    const dl = c.door - c.doorWidth / 2, dr = c.door + c.doorWidth / 2;
    for (let x = c.x0; x <= c.x1; x += 0.19) if (x < dl || x > dr) bar(x, c.z0);
    rail(c.x0, c.z0, dl, c.z0); rail(dr, c.z0, c.x1, c.z0);
    deco(c.x0 - 0.06, 2.97, c.z0 - 0.06, c.x1 + 0.06, h, c.z0 + 0.06, 0x5d6b8c);
    for (const x of [c.x0, c.x1]) {
      for (let z = c.z0 + 0.19; z < c.z1; z += 0.19) bar(x, z);
      rail(x, c.z0, x, c.z1);
      deco(x - 0.06, 2.97, c.z0, x + 0.06, h, c.z1, 0x5d6b8c);
      solid(x - 0.06, 0, c.z0, x + 0.06, 3, c.z1, { glass: true });
    }
    // You can see, talk and shoot through bars, just not walk through them.
    solid(c.x0 - 0.06, 0, c.z0 - 0.06, dl, 3, c.z0 + 0.06, { glass: true });
    solid(dr, 0, c.z0 - 0.06, c.x1, 3, c.z0 + 0.06, { glass: true });
    solid(dl, 0, c.z0 - 0.06, dr, 3, c.z0 + 0.06, { glass: true });
    spots.push({ id: 'cell', kind: 'cell', x: c.door, y: 1.3, z: c.z0 });
    // Bunk, toilet, and the thoughts of previous guests
    box(-10.96, 0.45, -3.6, -9.86, 0.55, -1.4, 0x59607a);
    deco(-10.91, 0.55, -3.55, -9.91, 0.7, -1.45, 0xb9b4a4); show('bevel', -10.41, 0.76, -1.8, 0.8, 0.16, 0.5, 0xe9e4d6);
    spots.push({ id: 'bunk', kind: 'bunk', x: -10.4, y: 0.75, z: -2.5 });
    show('cup', -17.7, 0.35, 0.2, 0.44, 0.46, 0.44, 0xe9ecf2);
    show('ring', -17.7, 0.58, 0.2, 0.44, 0.44, 0.06, 0xf5f7fa, { rot: [Math.PI / 2, 0, 0] }); // toilet seat
    show('bevel', -17.7, 0.82, 0.52, 0.5, 0.5, 0.2, 0xe9ecf2); // tank
    solid(-17.9, 0, -0.02, -17.5, 0.58, 0.7);
    signs.push({ text: 'DALE WAS HERE', w: 1.8, h: 0.34, face: 'n', color: '#4a4c58', x: -12.6, y: 3.15, z: c.z1 - 0.02 }); // nobody knows how he got up there
    for (const [x, z] of [[-21, -17.5], [-10, -16.5], [-21.5, -6.5], [-14, -8], [-7.4, -6.5], [-14, -2]]) {
      deco(x - 0.9, h - 0.12, z - 0.15, x + 0.9, h - 0.04, z + 0.15, 0xe8f3ff, { glow: 1.5 });
      lights.push({ x, y: h - 0.5, z, color: [0.72, 0.86, 1.0], power: 1.7, radius: 9, inside: true });
    }
  }
  spots.push({ id: 'hospital', kind: 'hospital', x: 21.5, y: 1.4, z: -21.1 });

  // Pipes: handy if you've got one end of a pair of handcuffs
  const pipeSpot = (x, z) => spots.push({ id: `pipe${spots.length}`, kind: 'pipe', x, y: 1.1, z });
  for (const [x, z] of [[8.1, 10], [-12.1, 15], [7.2, 21.1], [7.58, 7], [-1.1, -8], [12.1, -12], [11.9, 13], [-15.9, 9], [-20, -36.9], [10, 36.9], [-42.9, -10], [42.9, 8]]) {
    show('cyl', x, 1.85, z, 0.1, 3.5, 0.1, 0x9a6a4a);
    for (const y of [0.6, 2.2]) show('cyl', x, y, z, 0.15, 0.08, 0.15, 0x6e4a35);
    pipeSpot(x, z);
  }

  // ---- Street stuff -------------------------------------------------------------------
  const lamp = (x, z, dx, dz) => {
    show('hex', x, 2.65, z, 0.13, 5.1, 0.13, 0x2a2c36);
    show('cone', x, 0.42, z, 0.36, 0.65, 0.36, 0x23252e); // fluted cast-iron base
    show('hex', x, 0.16, z, 0.42, 0.12, 0.42, 0x1d1f28);
    deco(Math.min(x, x + dx * 1.4) - 0.05, 5.12, Math.min(z, z + dz * 1.4) - 0.05,
      Math.max(x, x + dx * 1.4) + 0.05, 5.24, Math.max(z, z + dz * 1.4) + 0.05, 0x2a2c36);
    show('hood', x + dx * 1.38, 5.18, z + dz * 1.38, 0.56, 0.18, 0.56, 0x22242d); // lantern hood
    show('bevel', x + dx * 1.38, 5.04, z + dz * 1.38, 0.44, 0.12, 0.44, 0xffe4a8, { glow: 2, mat: MAT.lamp });
    solid(x - 0.1, 0, z - 0.1, x + 0.1, 5, z + 0.1);
    pipeSpot(x, z);
    lights.push({ x: x + dx * 1.4, y: 4.8, z: z + dz * 1.4, color: [1.0, 0.78, 0.48], power: 2.6, radius: 13 });
  };
  for (const x of [-18, 13]) { lamp(x, 23.5, 0, 1); lamp(x, -23.5, 0, -1); }
  for (const z of [-10, 10]) { lamp(-29.5, z, -1, 0); lamp(29.5, z, 1, 0); }
  lamp(-2, 34.5, 0, -1); lamp(-28, 34.5, 0, -1); lamp(28, 34.5, 0, -1);
  lamp(-2, -34.5, 0, 1); lamp(28, -34.5, 0, 1); lamp(-28, -34.5, 0, 1);
  // One sad light in the alley
  show('bevel', 7.9, 3.4, 3.2, 0.32, 0.22, 0.32, 0xcfffe0, { glow: 1.6 });
  lights.push({ x: 5, y: 3.2, z: 3.2, color: [0.6, 1.0, 0.75], power: 1.4, radius: 9 });

  const dumpster = (x, z) => {
    show('bevel', x, 0.68, z, 1.8, 1.12, 1.1, 0x2c6e49);
    for (const s of [-0.45, 0.45]) show('bevel', x + s, 1.3, z, 0.88, 0.14, 1.16, 0x1f232b, { rot: [0.06, 0, 0] }); // twin black lids
    for (const s of [-0.94, 0.94]) show('box', x + s, 0.78, z, 0.08, 0.18, 0.38, 0x1e4a32); // fork pockets
    solid(x - 0.9, 0.12, z - 0.55, x + 0.9, 1.25, z + 0.55);
  };
  dumpster(0.5, 3.9); dumpster(-22.5, 4.2); dumpster(14.7, -6);

  // Everything from here to the trees goes flying when a car hits it. `slows` is how much of its
  // speed the car keeps.
  const loose = (kind, slows, make) => (x, z) => {
    const p = piece(x, z, () => make(x, z));
    Object.assign(p.solid, { breaks: CAR.knock, slows, prop: props.length });
    props.push({ ...p, id: props.length, kind, top: p.solid.y1 });
  };
  const trash = loose('trash', 0.96, (x, z) => {
    show('cup', x, 0.54, z, 0.56, 0.84, 0.56, 0x4b5262); // tapered ribbed bin
    show('ring', x, 0.96, z, 0.62, 0.62, 0.09, 0x323642, { rot: [Math.PI / 2, 0, 0] });
    show('dome', x, 1.04, z, 0.58, 0.2, 0.58, 0x3a3f4d); // domed lid
    solid(x - 0.24, 0, z - 0.24, x + 0.24, 1.02, z + 0.24);
  });
  trash(9.3, 22.2); trash(-24, -22.4); trash(28.4, 16); trash(-28.4, -16);
  const hydrant = loose('hydrant', 0.86, (x, z) => {
    show('hex', x, 0.17, z, 0.34, 0.1, 0.34, 0xa82e28); // base flange
    show('hex', x, 0.45, z, 0.25, 0.56, 0.25, 0xd43b34); // body
    show('dome', x, 0.78, z, 0.3, 0.18, 0.3, 0xd43b34); // domed cap
    show('hex', x, 0.88, z, 0.09, 0.07, 0.09, 0xe0bc56); // top nut
    show('hex', x, 0.54, z, 0.12, 0.44, 0.12, 0xe0bc56, { rot: [0, 0, Math.PI / 2] }); // side nozzles
    solid(x - 0.14, 0, z - 0.14, x + 0.14, 0.86, z + 0.14);
  });
  hydrant(3.4, 23.4); hydrant(24, -23.4); hydrant(-29.2, 17);
  const bench = loose('bench', 0.9, (x, z) => {
    // Low-poly slatted wood bench with backrest & cast-iron legs. You sit facing the street
    const back = z < 0 ? 1 : -1;
    for (const dz of [-0.14, 0, 0.14]) show('bevel', x, 0.53, z + dz, 1.82, 0.06, 0.12, 0x946238, { mat: MAT.wood });
    for (const dy of [0.74, 0.92]) show('bevel', x, dy, z + back * 0.22, 1.82, 0.12, 0.055, 0x855630, { mat: MAT.wood, rot: [back * 0.18, 0, 0] });
    for (const s of [-0.72, 0.72]) {
      deco(x + s - 0.05, CURB, z - 0.2, x + s + 0.05, 0.52, z + 0.2, 0x262832);
      show('box', x + s, 0.76, z + back * 0.2, 0.08, 0.48, 0.08, 0x262832, { rot: [back * 0.18, 0, 0] });
    }
    solid(x - 0.9, 0.5, z - 0.22, x + 0.9, 0.58, z + 0.22);
  });
  bench(15.4, 22); bench(-17.6, 22); bench(9.4, -22);
  const carton = loose('carton', 0.99, (x, z) => {
    const h = 0.5 + rnd() * 0.25, w = 0.3 + rnd() * 0.08;
    show('bevel', x, CURB + h / 2, z, w * 2, h, w * 2, 0xbe905a);
    deco(x - w - 0.006, CURB + h * 0.45, z - 0.05, x + w + 0.006, CURB + h + 0.008, z + 0.05, 0xe0c492);
    solid(x - w, 0, z - w, x + w, CURB + h, z + w);
  });
  carton(-15.3, 7); carton(-15.4, 7.9); carton(-12.7, 9.6); carton(-12.6, 6.3); carton(-15.4, 13.4); carton(10.9, 8.4);
  const news = loose('news', 0.95, (x, z) => {
    show('bevel', x, 0.75, z, 0.48, 0.8, 0.42, 0xdc4438);
    show('wedge', x, 1.2, z, 0.5, 0.14, 0.44, 0xb8352b); // sloped hood
    deco(x - 0.19, 0.72, z + 0.21, x + 0.19, 1.06, z + 0.225, 0xf4f0e4, { glow: 0.1 });
    for (const a of [-0.17, 0.17]) deco(x + a - 0.035, CURB, z - 0.14, x + a + 0.035, 0.38, z + 0.14, 0x2c303a);
    solid(x - 0.24, 0, z - 0.2, x + 0.24, 1.15, z + 0.2);
  });
  news(-11, 21.6); news(28.3, 22.4); news(-28.3, -22.4); news(13.6, -21.5);
  const mailbox = loose('mailbox', 0.9, (x, z) => {
    show('bevel', x, 0.68, z, 0.52, 0.76, 0.52, 0x2d5eb2);
    show('dome', x, 1.16, z, 0.54, 0.26, 0.54, 0x2d5eb2); // vaulted hood
    show('box', x, 0.88, z + 0.26, 0.38, 0.1, 0.06, 0x1d3f7a); // mail slot
    show('box', x, 0.64, z, 0.54, 0.08, 0.54, 0xf0ece4); // stripe
    for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) deco(x + a - 0.035, CURB, z + b - 0.035, x + a + 0.035, 0.32, z + b + 0.035, 0x22304d);
    solid(x - 0.25, 0, z - 0.25, x + 0.25, 1.3, z + 0.25);
  });
  mailbox(-8, 23); mailbox(17.6, -23.2);
  const cone = loose('cone', 0.995, (x, z) => {
    show('bevel', x, 0.03, z, 0.42, 0.06, 0.42, 0xd85c24);
    show('cone', x, 0.38, z, 0.3, 0.64, 0.3, 0xee742c);
    show('cone', x, 0.42, z, 0.22, 0.14, 0.22, 0xf6f2e8, { glow: 0.15 }); // reflective band
    solid(x - 0.14, 0, z - 0.14, x + 0.14, 0.7, z + 0.14);
  });
  for (const z of [26, 28, 30, 32]) { cone(-44.6, z); cone(44.6, -z); }

  const tree = (x, z) => {
    // Low-poly stylized tree: planter curb, tapered hex trunk, multi-cluster faceted puff canopy
    show('hex', x, 0.19, z, 0.95, 0.14, 0.95, 0x6c6e78); // planter ring
    show('cone', x, 1.25, z, 0.38, 2.25, 0.38, 0x61422e); // tapered trunk
    show('puff', x, 3.0, z, 2.3, 1.85, 2.3, 0x457d46);
    show('puff', x + 0.55, 3.7, z - 0.35, 1.55, 1.35, 1.55, 0x589452);
    show('puff', x - 0.52, 3.45, z + 0.4, 1.45, 1.25, 1.45, 0x3b6e3d);
    solid(x - 0.14, 0, z - 0.14, x + 0.14, 2.3, z + 0.14);
  };
  tree(23.5, 23.2); tree(-9.5, 23.3); tree(-24.5, 23.2); tree(0.5, -23.3); tree(19, -23.3);
  tree(-29.2, 2); tree(29.2, -3); tree(-12, 35.2); tree(12, 35.2); tree(-15, -35.2); tree(15, -35.2);

  const cellDoor = solids.find((s) => s.glass && s.z0 === CELL.z0 - 0.06 && s.x0 === CELL.door - CELL.doorWidth / 2);
  return { solids, visuals, signs, lights, spots, props, cellDoor, cellWall, backDoor };
}
