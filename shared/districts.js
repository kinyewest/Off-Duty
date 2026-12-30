// Everything outside the old town: downtown, the harbor, the suburbs, the park and the rest. map.js says what goes
// where, and this file builds it. Walls line up with a 3 meter grid, because that's how far apart the windows are.
import { MAP, ROADS, CORNERS, BLOCKS, HALF, isRoad } from './map.js';
import { SHOPS } from './shops.js';
import { seededRandom } from './random.js';

const up3 = (v) => Math.ceil(v / 3) * 3, down3 = (v) => Math.floor(v / 3) * 3;
const BASE = 4.5; // how high a ground floor is

const JOKES = {
  towers: ['SHREDDER & SONS', 'MEETINGS INC', 'TAX DODGE LLC', 'HOLD MUSIC RECORDS', 'NAP CONSULTING', 'SYNERGY, PROBABLY', 'BLAME & PARTNERS', 'UNPAID INTERNS CO', 'CTRL+ALT+DEFEAT', 'GENERIC BANK', 'LAWYER UP', 'PYRAMID SALES'],
  shops: ['SOCKS & NOTHING', 'VAPE CATHEDRAL', 'TWO FLAT TIRES', 'DISCOUNT DENTIST', 'THE THIRD WHEEL', 'HAUNTED LAMPS', 'MOSTLY SHOES', 'PSYCHIC (CLOSED)', 'WRONG NUMBER PHONES', 'SECONDHAND SOAP', 'UGLY RUGS', 'BIRD LAW'],
  flats: ['CRUMBLE COURT', 'THE LEAKY ARMS', 'NO VACANCY EVER', 'MOLD MANOR', 'THIN WALLS EAST', 'THIN WALLS WEST', 'RENT\'S DUE HOUSE', 'THE HALF BATH', 'ELEVATOR\'S OUT', 'STAIRS ONLY'],
  graves: ['HERE LIES BOB. HE LIED A LOT', 'TOLD YOU I WAS SICK', 'FREE WI-FI INSIDE', 'GONE FISHING', 'BRB', 'HE PRESSED THE BUTTON'],
};

export function buildDistricts({ box, deco, solid, show, signs, lights, spots, building, make, MAT, CURB }, oldBuildings) {
  const rnd = seededRandom(2024), of = (list) => list[Math.floor(rnd() * list.length)], some = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const { lamp, tree, trash, hydrant, bench, news, mailbox, dumpster, cone, stop } = make;
  const names = Object.fromEntries(Object.entries(JOKES).map(([k, v]) => [k, [...v]]));
  const flat = (x0, z0, x1, z1, color, y = 0.012, mat = MAT.rough) => deco(x0, CURB - 0.05, z0, x1, CURB + y, z1, color, { mat });
  const sign = (text, x, y, z, w, h, face, color = '#ffd166', o = {}) => signs.push({ text, x, y, z, w, h, face, color, small: true, ...o });
  const GRASS = 0x5f8a45, DIRT = 0x7a6a50, STONE = 0xb9b2a4;

  // ---- Streets ------------------------------------------------------------------------------
  // Grass, water and hills past the edge of town
  deco(-420, -0.6, -360, MAP.x0, CURB - 0.02, 360, 0x4f7a3e, { mat: MAT.rough });
  deco(MAP.x1, -3, -360, 640, -1.1, 360, 0x1f5c78, { mat: MAT.water });
  deco(MAP.x0, -0.6, -360, MAP.x1, CURB - 0.02, MAP.z0 - 14, 0x4f7a3e, { mat: MAT.rough });
  deco(MAP.x0, -0.6, MAP.z1 + 14, MAP.x1, CURB - 0.02, 360, 0x4f7a3e, { mat: MAT.rough });
  deco(MAP.x0, -0.5, MAP.z0, MAP.x1, 0, MAP.z1, 0x3b3d47, { mat: MAT.rough });
  const walk = (x0, z0, x1, z1) => deco(x0, -0.4, z0, x1, CURB, z1, 0x8f8c92, { mat: MAT.tile });
  walk(MAP.x0, MAP.z0 - 14, -230, MAP.z1 + 14); walk(230, MAP.z0 - 14, MAP.x1, MAP.z1 + 14); walk(-230, MAP.z0 - 14, 230, -190); walk(-230, 190, 230, MAP.z1 + 14);
  for (const b of BLOCKS) walk(b.x0, b.z0, b.x1, b.z1);
  // Nobody leaves Tipsy City
  for (const [x0, z0, x1, z1] of [[MAP.x0 - 1, MAP.z0 - 1, MAP.x0, MAP.z1 + 1], [MAP.x1, MAP.z0 - 1, MAP.x1 + 1, MAP.z1 + 1], [MAP.x0, MAP.z0 - 1, MAP.x1, MAP.z0], [MAP.x0, MAP.z1, MAP.x1, MAP.z1 + 1]]) solid(x0, 0, z0, x1, 40, z1, { glass: true });

  for (const r of ROADS) {
    const v = r.x !== undefined, stops = CORNERS.filter((c) => (v ? c.x === r.x : c.z === r.z)).map((c) => (v ? c.z : c.x));
    for (let a = r.from + 6; a < r.to - 6; a += 4) {
      if (stops.some((s) => Math.abs(a + 1 - s) < 10)) continue;
      if (v) deco(r.x - 0.1, 0, a, r.x + 0.1, 0.014, a + 2, 0xe3bd4e); else deco(a, 0, r.z - 0.1, a + 2, 0.014, r.z + 0.1, 0xe3bd4e);
    }
  }
  const outside = (x, z) => Math.abs(x) > 79 || Math.abs(z) > 53; // the old town has its own street stuff
  for (const c of CORNERS) {
    for (const [arm, dx, dz] of [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]]) {
      if (!c.arms[arm]) continue;
      for (let i = 0; i < 7; i++) {
        const a = -HALF + 0.8 + i * 1.35, d0 = 6.1, d1 = 8.9;
        if (dz) deco(c.x + a, 0, Math.min(c.z + dz * d0, c.z + dz * d1), c.x + a + 0.7, 0.016, Math.max(c.z + dz * d0, c.z + dz * d1), 0xd8d8dc);
        else deco(Math.min(c.x + dx * d0, c.x + dx * d1), 0, c.z + a, Math.max(c.x + dx * d0, c.x + dx * d1), 0.016, c.z + a + 0.7, 0xd8d8dc);
      }
      // Whoever comes from there has to stop, on the right side of the road
      if (c.busy && outside(c.x, c.z)) stop(c.x + dx * 9.8 - dz * -5.7, c.z + dz * 9.8 + dx * -5.7, dx, dz);
    }
    if (!outside(c.x, c.z)) continue;
    const x = c.x + 6.1, z = c.z + 6.1;
    if (isRoad(x, z)) continue;
    show('hex', x, 1.6, z, 0.08, 3.1, 0.08, 0x3a3f4a);
    deco(x - 0.9, 2.82, z - 0.02, x + 0.9, 3.12, z + 0.02, 0x2f6b45); deco(x - 0.02, 2.5, z - 0.9, x + 0.02, 2.8, z + 0.9, 0x2f6b45);
    for (const [f, o] of [['s', 0.03], ['n', -0.03]]) sign(c.streets[1], x, 2.97, z + o, 1.7, 0.24, f, '#ffffff');
    for (const [f, o] of [['e', 0.03], ['w', -0.03]]) sign(c.streets[0], x + o, 2.65, z, 1.7, 0.24, f, '#ffffff');
  }
  let side = 1;
  for (const r of ROADS.slice(4)) {
    const v = r.x !== undefined, stops = CORNERS.filter((c) => (v ? c.x === r.x : c.z === r.z)).map((c) => (v ? c.z : c.x));
    for (let a = r.from + 16; a < r.to - 8; a += 31) {
      let at = a;
      while (stops.some((s) => Math.abs(s - at) < 11)) at += 3;
      side = -side;
      if (v) lamp(r.x + side * 6.4, at, -side, 0); else lamp(at, r.z + side * 6.4, 0, -side);
      const p = rnd(), b = at + 5, q = 6.5 * -side;
      if (stops.some((s) => Math.abs(s - b) < 12)) continue;
      const [x, z] = v ? [r.x + q, b] : [b, r.z + q];
      if (p < 0.2) trash(x, z); else if (p < 0.34) hydrant(x, z); else if (p < 0.42) mailbox(x, z); else if (p < 0.5) news(x, z);
    }
  }

  // ---- Pieces -------------------------------------------------------------------------------
  // Draws on a wall. `a` is how far along it, and `d` how far it sticks out.
  const onWall = (face, x0, z0, x1, z1) => {
    const flatX = face === 'n' || face === 's', out = face === 's' || face === 'e' ? 1 : -1, plane = face === 's' ? z1 : face === 'n' ? z0 : face === 'e' ? x1 : x0;
    return { lo: flatX ? x0 : z0, hi: flatX ? x1 : z1, plane, out, flatX,
      put(a0, y0, a1, y1, d, c, o) { const p0 = Math.min(plane, plane + out * d), p1 = Math.max(plane, plane + out * d); if (flatX) deco(a0, y0, p0, a1, y1, p1, c, o); else deco(p0, y0, a0, p1, y1, a1, c, o); },
      say(text, a, y, w, h, d, color, o) { const p = plane + out * d; sign(text, flatX ? a : p, y, flatX ? p : a, w, h, face, color, o); } };
  };
  const windows = (w, a, b, y0 = 0.75, y1 = 2.7) => { if (b - a < 0.5) return; w.put(a, y0, b, y1, 0.06, 0xe0a050, { glow: 0.35, mat: MAT.lamp }); w.put(a - 0.12, y0 - 0.14, b + 0.12, y0, 0.14, 0x24212b); };
  const door = (w, a, color = 0x4b2f2a, tall = 2.5) => { w.put(a - 0.8, CURB, a + 0.8, tall + 0.1, 0.08, 0x24212b); w.put(a - 0.7, CURB, a + 0.7, tall, 0.12, color, { mat: MAT.wood }); w.put(a - 0.48, 1.45, a + 0.48, tall - 0.2, 0.14, 0xe0a050, { glow: 0.25, mat: MAT.lamp }); w.put(a + 0.42, 1.1, a + 0.52, 1.35, 0.18, 0xe0bc56); };
  // look: 0 brick with windows, 0.45 long office windows, 0.8 all glass
  function tower(x0, z0, x1, z1, floors, color, face, name, { look = 0, trim = 0x2f2b38, awning = 0, sides = '', roof = true, sign: tint = '#ffd166', base = color } = {}) {
    const h = BASE + floors * 3;
    solid(x0, 0, z0, x1, h, z1);
    deco(x0, 0, z0, x1, BASE, z1, base, { mat: look ? MAT.rough : MAT.brick });
    if (floors) deco(x0, BASE, z0, x1, h, z1, color, { mat: MAT.windows, glow: look });
    deco(x0 - 0.12, BASE - 0.1, z0 - 0.12, x1 + 0.12, BASE + 0.12, z1 + 0.12, trim);
    deco(x0 - 0.15, h, z0 - 0.15, x1 + 0.15, h + 0.5, z1 + 0.15, trim);
    const w = onWall(face, x0, z0, x1, z1), mid = (w.lo + w.hi) / 2;
    windows(w, w.lo + 0.6, mid - 1.1); windows(w, mid + 1.1, w.hi - 0.6); door(w, mid);
    if (awning) { w.put(w.lo + 0.2, 2.9, w.hi - 0.2, 3.14, 0.9, awning); w.put(w.lo + 0.2, 2.78, w.hi - 0.2, 2.9, 0.96, trim); }
    if (name) { const wide = Math.min(w.hi - w.lo - 1, name.length * 0.5 + 1); w.put(mid - wide / 2, 3.25, mid + wide / 2, 4.2, 0.18, 0x18161f); w.say(name, mid, 3.73, wide - 0.2, 0.78, 0.2, tint); }
    for (const f of sides) { const s = onWall(f, x0, z0, x1, z1); for (let a = s.lo + 1.2; a + 2.4 < s.hi; a += 4.5) windows(s, a, Math.min(a + 3, s.hi - 0.8)); }
    if (!roof) return h;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, kind = rnd();
    if (floors > 9) {
      const n = some(1, 3) * 3 + BASE - 1.5, i = 3;
      if (x1 - x0 > 9 && z1 - z0 > 9) { deco(x0 + i, h, z0 + i, x1 - i, h + n, z1 - i, color, { mat: MAT.windows, glow: look }); deco(x0 + i - 0.15, h + n, z0 + i - 0.15, x1 - i + 0.15, h + n + 0.4, z1 - i + 0.15, trim); }
      show('cone', cx, h + n + 5, cz, 0.7, 10, 0.7, 0x9aa0ae); show('puff', cx, h + n + 10, cz, 0.7, 0.7, 0.7, 0xff3b30, { glow: 2 });
    } else if (kind < 0.3) {
      for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) show('box', cx + a, h + 1.2, cz + b, 0.14, 2.4, 0.14, 0x4a3a30);
      show('cyl', cx, h + 3.5, cz, 2.6, 2.4, 2.6, 0x7a5236, { mat: MAT.wood }); show('cone', cx, h + 5.2, cz, 2.9, 1.1, 2.9, 0x3b3f4a);
    } else if (kind < 0.8) { show('bevel', cx + 1.5, h + 0.95, cz, 1.8, 1.1, 1.8, 0x7d828c); show('hex', cx + 1.5, h + 1.55, cz, 1.1, 0.14, 1.1, 0x343844); }
    return h;
  }
  const lightAt = (x, y, z, color, power, radius) => lights.push({ x, y, z, color, power, radius });

  // A street of buildings on the north side of the block and another on the south side, with an alley in between
  function rows(b, { floors, colors, kind, look = () => 0, awnings = null, shop = null }) {
    const x0 = up3(b.x0 + 3), x1 = down3(b.x1 - 3), z0 = up3(b.z0 + 3), z1 = down3(b.z1 - 3), deep = Math.floor((z1 - z0 - 5) / 6) * 3;
    for (const face of ['n', 's']) {
      const za = face === 'n' ? z0 : z1 - deep, zb = za + deep, s = shop && SHOPS[shop].face === face ? SHOPS[shop] : null;
      const fill = (from, to) => {
        let a = from;
        while (a < to) {
          let wide = Math.min(to - a, 3 * some(4, 6));
          if (to - a - wide < 9) wide = to - a;
          const pool = names[kind], name = pool.length ? pool.splice(Math.floor(rnd() * pool.length), 1)[0] : '';
          const n = some(...floors), c = of(colors);
          tower(a, za, a + wide, zb, n, c, face, name, { look: look(), awning: awnings ? of(awnings) : 0, trim: of([0x2f2b38, 0x3a3f4a, 0x4a3a33]), sides: (a === x0 ? 'w' : '') + (a + wide === x1 ? 'e' : ''), sign: of(['#ffd166', '#8dffbd', '#9fc4ff', '#ff9dbb', '#ffe9a8']) });
          a += wide;
        }
      };
      if (!s) { fill(x0, x1); continue; }
      fill(x0, s.x - 6); fill(s.x + 6, x1);
      building(s.x - 6, za, s.x + 6, zb, 10.4, of(colors), face, s.name, { awning: 0xb13a3a, sign: '#ffe2a0' });
    }
    // The alley
    const mid = (z0 + z1) / 2;
    dumpster(x0 + 9, z0 + deep + 0.75); dumpster(x1 - 12, z1 - deep - 0.75);
    show('bevel', (x0 + x1) / 2, 3.4, z0 + deep + 0.15, 0.4, 0.24, 0.3, 0xcfffe0, { glow: 1.6 }); lightAt((x0 + x1) / 2, 3.1, mid, [0.6, 1, 0.75], 1.4, 10);
  }

  const BRICKS = [0x8a4b45, 0x7a6f8c, 0xa9775a, 0x5d7480, 0x96614f, 0x70805f, 0x8c7f77];
  const HOUSES = [0xd9cdb0, 0x9fb8c4, 0xc98f7a, 0xe0c36a, 0x9db58a, 0xc4a3b8, 0xe8e2d4, 0x7f97a8];
  function house(x, z, face, color) {
    const s = face === 's' ? 1 : -1, w = 9, d = 8, h = 3.3, roof = of([0x5a3a35, 0x3f4552, 0x6b4a38, 0x4a5a4a]), two = rnd() < 0.35, top = two ? h + 2.9 : h, front = z + s * d / 2, rise = 2.3;
    solid(x - w / 2, 0, z - d / 2, x + w / 2, top + 1, z + d / 2);
    deco(x - w / 2, 0, z - d / 2, x + w / 2, top, z + d / 2, color, { mat: MAT.wood });
    deco(x - w / 2 - 0.1, 0, z - d / 2 - 0.1, x + w / 2 + 0.1, 0.5, z + d / 2 + 0.1, 0x8d8780, { mat: MAT.rough });
    for (let k = 0; k < 5; k++) { const y = (k * rise) / 5, half = (d / 2) * (1 - (k + 1) / 5) + 0.02; if (half < 0.1) continue; deco(x - w / 2 + 0.05, top + y, z - half, x + w / 2 - 0.05, top + y + rise / 5, z + half, color, { mat: MAT.wood }); }
    const slope = Math.atan2(rise, d / 2), long = Math.hypot(d / 2, rise) + 0.6;
    for (const k of [-1, 1]) show('box', x, top + rise / 2 + 0.02, z + k * (d / 4 + 0.1), w + 0.9, 0.2, long, roof, { rot: [k * slope, 0, 0], mat: MAT.rough });
    deco(x + 2.4, top + 0.6, z - 0.4 - s, x + 3.2, top + rise + 0.9, z + 0.4 - s, 0x7b3f35, { mat: MAT.brick });
    const W = onWall(face, x - w / 2, z - d / 2, x + w / 2, z + d / 2);
    door(W, x - 1, of([0x8c2f39, 0x2f5d7d, 0x3f6b48, 0x4b2f2a]), 2.3);
    windows(W, x + 0.8, x + 3.4, 1.1, 2.4); windows(W, x - 3.8, x - 2.3, 1.1, 2.4);
    if (two) for (const a of [-2.8, 0, 2.8]) windows(W, x + a - 0.7, x + a + 0.7, 4.2, 5.5);
    for (const f of ['e', 'w']) windows(onWall(f, x - w / 2, z - d / 2, x + w / 2, z + d / 2), z - 1, z + 1, 1.1, 2.4);
    deco(x - 2.4, CURB, Math.min(front, front + s * 1.3), x + 0.4, 0.3, Math.max(front, front + s * 1.3), 0x8a6a4a, { mat: MAT.wood });
    deco(x - 2.6, 2.6, Math.min(front, front + s * 1.5), x + 0.6, 2.75, Math.max(front, front + s * 1.5), roof);
    for (const a of [-2.4, 0.4]) show('box', x + a, 1.45, front + s * 1.3, 0.12, 2.4, 0.12, 0xe8e2d4);
    show('puff', x - 0.2, 2.35, front + s * 0.2, 0.16, 0.2, 0.16, 0xffe4a8, { glow: 1.4 });
    lightAt(x - 0.2, 2.2, front + s * 1.2, [1, 0.8, 0.5], 1.3, 6);
  }
  function houses(b) {
    flat(b.x0 + 2.5, b.z0 + 2.5, b.x1 - 2.5, b.z1 - 2.5, GRASS);
    const n = Math.floor((b.x1 - b.x0 - 6) / 14), step = (b.x1 - b.x0 - 6) / n, mid = (b.z0 + b.z1) / 2;
    for (const face of ['n', 's']) for (let i = 0; i < n; i++) {
      const s = face === 's' ? 1 : -1, edge = face === 's' ? b.z1 : b.z0, x = b.x0 + 3 + step * (i + 0.42), z = edge - s * (deepLot(b) ? 13 : 11);
      house(x, z, face, of(HOUSES));
      const span = (a, c) => [Math.min(a, c), Math.max(a, c)], [pa, pb] = span(edge - s * 2.4, z + s * 5.2);
      flat(x - 1.6, pa, x - 0.4, pb, STONE, 0.02, MAT.tile);
      if (i % 2 === 0) { const [da, dc] = span(edge - s * 2.4, z - s); flat(x + 5.2, da, x + 7.9, dc, 0x77747a, 0.02); }
      if (rnd() < 0.6) tree(x + 3.4, edge - s * 5); else if (rnd() < 0.5) bush(x + 2.4, z + s * 5, 1.1);
      bush(x - 3.6, z + s * 4.7, 0.9);
      if (rnd() < 0.22) yard(x - 1, mid - (mid - z) * 0.35);
      // Fence between neighbors
      if (i < n - 1) fence(b.x0 + 3 + step * (i + 1), Math.min(mid, z), b.x0 + 3 + step * (i + 1), Math.max(mid, z));
    }
    fence(b.x0 + 3, mid, b.x1 - 3, mid);
  }
  const deepLot = (b) => b.z1 - b.z0 > 50;
  function fence(x0, z0, x1, z1) {
    const v = x0 === x1, long = v ? z1 - z0 : x1 - x0;
    for (const y of [0.45, 0.95]) deco(x0 - 0.04, y, z0 - 0.04, x1 + 0.04, y + 0.12, z1 + 0.04, 0xe8e2d4);
    for (let a = 0; a <= long; a += 1.1) { const x = v ? x0 : x0 + a, z = v ? z0 + a : z0; deco(x - 0.07, CURB, z - 0.07, x + 0.07, 1.25, z + 0.07, 0xf1ece0); }
    solid(x0 - 0.08, 0, z0 - 0.08, x1 + 0.08, 1.25, z1 + 0.08, { glass: true });
  }
  const bush = (x, z, r) => { show('puff', x, CURB + r * 0.35, z, r * 1.5, r, r * 1.3, 0x3f7040); show('puff', x + r * 0.5, CURB + r * 0.3, z + 0.1, r, r * 0.8, r, 0x4f8a48); };
  function yard(x, z) { // somebody's backyard
    if (rnd() < 0.5) { show('cyl', x, 0.45, z, 3.4, 0.7, 3.4, 0x3f86c4); show('cyl', x, 0.79, z, 3.1, 0.04, 3.1, 0x5fc4dc, { mat: MAT.water }); solid(x - 1.5, 0, z - 1.5, x + 1.5, 0.8, z + 1.5); }
    else { show('bevel', x, 0.75, z, 0.9, 0.6, 0.6, 0x2a2c33); show('dome', x, 1.12, z, 0.9, 0.3, 0.6, 0xa82e28); solid(x - 0.45, 0, z - 0.3, x + 0.45, 1.2, z + 0.3); }
  }
  const cols = (x, z, h, r, color) => { show('cyl', x, h / 2, z, r * 2, h, r * 2, color, { mat: MAT.rough }); solid(x - r * 0.8, 0, z - r * 0.8, x + r * 0.8, h, z + r * 0.8); };
  const flag = (x, z, color = 0xd8553f) => { show('hex', x, 4.5, z, 0.12, 9, 0.12, 0xd3d8e4); show('box', x + 0.95, 8.2, z, 1.8, 1.1, 0.05, color); show('box', x + 0.95, 8.2, z, 1.8, 0.3, 0.06, 0xffd34d); solid(x - 0.1, 0, z - 0.1, x + 0.1, 9, z + 0.1); };
  // A parking lot: painted lines from x0 to x1, and a lamp in the middle
  const lot = (x0, z0, x1, z1) => {
    flat(x0, z0, x1, z1, 0x44464f, 0.014);
    for (let x = x0 + 1; x <= x1 - 1; x += 3) for (const [a, b] of [[z0 + 0.5, z0 + 5.5], [z1 - 5.5, z1 - 0.5]]) deco(x - 0.06, CURB, a, x + 0.06, CURB + 0.026, b, 0xd8d8dc);
    lamp((x0 + x1) / 2, (z0 + z1) / 2, 1, 0);
  };

  // ---- The blocks ---------------------------------------------------------------------------
  const build = {
    towers(b) { rows(b, { kind: 'towers', floors: [7, 21], colors: [0x8d9aa8, 0x6b7a90, 0xb8b2a6, 0x5a6478, 0x9a8f86, 0x77889a], look: () => of([0.45, 0.45, 0.8, 0]), shop: b.id === '21' ? 'coffee' : null }); },
    shops(b) { rows(b, { kind: 'shops', floors: [1, 5], colors: BRICKS, awnings: [0x8c2f39, 0x2f5d7d, 0xb9812d, 0x3f6b48, 0x6d3f7a], shop: b.id === '42' ? 'burger' : 'armor' }); },
    flats(b) { rows(b, { kind: 'flats', floors: [2, 6], colors: BRICKS }); },
    houses,
    hall({ x0, z0, x1, z1 }) {
      // City Hall, with more steps than it needs
      const cx = (x0 + x1) / 2, a = up3(cx - 19), c = a + 39, za = up3(z0 + 4), zb = za + 21;
      deco(x0 + 3, CURB - 0.05, z0 + 3, x1 - 3, CURB + 0.012, z1 - 3, STONE, { mat: MAT.tile });
      tower(a, za, c, zb, 2, 0xd8d2c4, 's', '', { look: 0.45, trim: 0xc4bcaa, sides: 'we', roof: false, base: 0xd8d2c4 });
      for (let x = a + 3; x <= c - 3; x += 5.5) { cols(x, zb + 2.2, 8, 0.5, 0xece6d8); }
      box(a, 8, zb, c, 9.6, zb + 3.2, 0xe4decf, { mat: MAT.rough });
      sign('TIPSY CITY HALL', cx, 8.8, zb + 3.23, 15, 1.2, 's', '#3a3340');
      sign('COMPLAINTS: PLEASE DON\'T', cx, 3.6, zb + 0.22, 7, 0.5, 's', '#5a5348');
      for (let k = 0; k < 3; k++) deco(a + 2 - k, CURB, zb, c - 2 + k, 0.5 - k * 0.12, zb + 3.4 + k * 0.6, 0xcfc8b8, { mat: MAT.rough });
      show('cyl', cx, 13, za + 10, 9, 5, 9, 0xe4decf, { mat: MAT.rough }); show('dome', cx, 17.3, za + 10, 10, 4.6, 10, 0x5fa08c); show('cone', cx, 20.6, za + 10, 0.8, 2.6, 0.8, 0xe0bc56);
      statue(cx, z1 - 12);
      for (const x of [x0 + 8, x1 - 8]) { flag(x, z1 - 10); for (const z of [z1 - 20, z1 - 28]) tree(x, z); }
      for (const x of [cx - 12, cx + 12]) { bench(x, z1 - 9); lamp(x, z1 - 15, 0, 1); }
    },
    casino({ x0, z0, x1, z1 }) {
      const a = up3(x0 + 5), c = down3(x1 - 5), za = up3(z0 + 4), zb = za + 24, cx = (a + c) / 2, w = onWall('s', a, za, c, zb);
      tower(a, za, c, zb, 6, 0x6a2f5a, 's', '', { look: 0.45, trim: 0xd8a23a, sides: 'we', roof: false, base: 0x3a1f3a });
      w.put(a + 4, 5, c - 4, 9.5, 0.5, 0x17131d);
      sign('THE LUCKY LIVER', cx, 7.8, zb + 0.55, 24, 2.4, 's', '#ff5fa0', { glow: 1.25 }); sign('CASINO · BUFFET · REGRET', cx, 5.75, zb + 0.55, 16, 0.9, 's', '#ffe28a', { glow: 1.1 });
      for (const y of [4.95, 9.5]) w.put(a + 4, y, c - 4, y + 0.14, 0.62, 0xffc94d, { glow: 1.3 });
      for (let x = a + 1; x <= c - 1; x += 4) w.put(x, 0.2, x + 0.18, 22, 0.2, x % 8 < 4 ? 0xff3d78 : 0x45c8ff, { glow: 1.1 });
      box(cx - 9, 3.6, zb, cx + 9, 4.4, zb + 6, 0xd8a23a); for (const x of [cx - 8, cx + 8]) cols(x, zb + 5.2, 3.6, 0.35, 0xf1ead8);
      flat(cx - 2, zb, cx + 2, z1 - 3, 0xa3243f, 0.02);
      lightAt(cx, 5, zb + 7, [1, 0.35, 0.6], 3, 17); lightAt(cx - 16, 4, zb + 4, [0.4, 0.75, 1], 2.4, 13); lightAt(cx + 16, 4, zb + 4, [1, 0.75, 0.3], 2.4, 13);
      for (const x of [cx - 20, cx - 13, cx + 13, cx + 20]) palm(x, z1 - 7);
      fountain(cx - 14, zb + 9); fountain(cx + 14, zb + 9);
    },
    school({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, GRASS);
      const a = up3(x0 + 6), c = down3(x1 - 6), za = up3(z0 + 6);
      tower(a, za, c, za + 15, 1, 0xa8553f, 's', 'TIPSY ELEMENTARY', { sides: 'we', awning: 0x2f5d7d, sign: '#ffe9a8' });
      sign('FUTURE COPS OF AMERICA', (a + c) / 2, 6.1, za + 15.1, 11, 0.8, 's', '#fff4d8');
      const mid = (a + c) / 2, y0 = za + 22, y1 = z1 - 5;
      flat(mid + 3, y0, c, y1, 0x5a5f6b, 0.016); for (const z of [y0 + 0.6, y1 - 0.8]) deco(mid + 3.4, CURB, z, c - 0.4, CURB + 0.03, z + 0.12, 0xf1ece0);
      for (const [x, s] of [[mid + 4, 1], [c - 1, -1]]) { const z = (y0 + y1) / 2; show('hex', x, 1.7, z, 0.16, 3.3, 0.16, 0x3a3f4a); deco(x + s * 0.4 - 0.04, 2.7, z - 0.9, x + s * 0.4 + 0.04, 3.9, z + 0.9, 0xf1ece0); show('ring', x + s * 0.75, 3, z, 0.55, 0.55, 0.12, 0xe8702c, { rot: [Math.PI / 2, 0, 0] }); solid(x - 0.1, 0, z - 0.1, x + 0.1, 3.3, z + 0.1); }
      flat(mid - 1.5, za + 15, mid + 1.5, z1 - 2.5, STONE, 0.02, MAT.tile); flag(mid - 4, z1 - 8, 0x2f55b5);
      // Swings and a slide
      const px = a + 8, pz = y0 + 5;
      for (const s of [-3, 3]) { for (const k of [-1, 1]) show('box', px + s, 1.4, pz + k * 0.6, 0.12, 2.9, 0.12, 0xd8553f, { rot: [k * 0.4, 0, 0] }); solid(px + s - 0.2, 0, pz - 1, px + s + 0.2, 2.6, pz + 1); }
      show('box', px, 2.68, pz, 6.2, 0.12, 0.12, 0xd8553f); for (const s of [-1.4, 1.4]) { for (const k of [-0.25, 0.25]) show('box', px + s + k, 1.65, pz, 0.03, 2, 0.03, 0x9aa0ae); show('box', px + s, 0.65, pz, 0.6, 0.06, 0.26, 0x24212b); }
      show('box', px, 1.1, pz + 8, 0.8, 0.08, 3.8, 0xffd34d, { rot: [0.5, 0, 0] }); show('box', px, 1.05, pz + 6.3, 0.7, 1.9, 0.12, 0x2f8a4e); solid(px - 0.4, 0, pz + 6.2, px + 0.4, 2, pz + 8.6);
      for (const x of [a, a + 14]) tree(x, z1 - 6);
    },
    market({ x0, z0, x1, z1 }) {
      const a = up3(x0 + 5), c = down3(x1 - 5), za = up3(z0 + 4), zb = za + 21, w = onWall('s', a, za, c, zb), cx = (a + c) / 2;
      solid(a, 0, za, c, 7.5, zb); deco(a, 0, za, c, 7.5, zb, 0xd8d2c4, { mat: MAT.rough }); deco(a - 0.15, 7.5, za - 0.15, c + 0.15, 8.1, zb + 0.15, 0x2f7d5b);
      w.put(a, 4.4, c, 7.5, 0.25, 0x2f7d5b); w.say('BULK REGRET', cx, 6.1, 19, 2.2, 0.28, '#fff4d8', { glow: 1.1 }); w.say('BUY 40. NEED 1.', cx, 4.75, 7, 0.55, 0.28, '#ffd166');
      for (let x = a + 2; x + 5 < c; x += 6) windows(w, x, x + 5, 0.6, 3.4);
      box(cx - 4, 3.7, zb, cx + 4, 4, zb + 2.5, 0x24212b); lightAt(cx, 3.4, zb + 2, [1, 0.95, 0.8], 2.2, 13);
      lot(x0 + 4, zb + 5, x1 - 4, z1 - 3);
      for (const [x, z] of [[a + 7, zb + 2], [a + 8.2, zb + 2], [c - 9, zb + 2]]) cart(x, z);
    },
    gas({ x0, z0, x1, z1 }) {
      const s = SHOPS.gas;
      rows({ x0, x1: x0 + 27, z0, z1 }, { kind: 'shops', floors: [1, 2], colors: BRICKS, awnings: [0x8c2f39, 0x2f5d7d] });
      flat(x0 + 28, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x5a5c65, 0.014);
      building(s.x - 7.5, s.z - 9, s.x + 7.5, s.z, 5, 0xd8d2c4, 's', s.name, { mat: MAT.rough, awning: 0xe8702c, sign: '#ffe2a0' });
      const cz = s.z + 14;
      for (const x of [s.x - 9, s.x + 9]) cols(x, cz, 5, 0.3, 0xe8e2d4);
      deco(s.x - 12, 5, cz - 5, s.x + 12, 5.9, cz + 5, 0xe8702c); deco(s.x - 12.05, 5.35, cz - 5.05, s.x + 12.05, 5.55, cz + 5.05, 0xfff4d8, { glow: 0.5 }); deco(s.x - 10, 4.94, cz - 3.5, s.x + 10, 5, cz + 3.5, 0xfff6dc, { glow: 0.9, mat: MAT.lamp });
      for (const x of [s.x - 5, s.x + 5]) { box(x - 0.9, CURB, cz - 0.4, x + 0.9, 0.3, cz + 0.4, 0x9a9690); box(x - 0.5, 0.3, cz - 0.28, x + 0.5, 1.9, cz + 0.28, 0xc4382f); for (const k of [-1, 1]) deco(x - 0.35, 1.25, cz + k * 0.29 - 0.01, x + 0.35, 1.7, cz + k * 0.29 + 0.01, 0xbfe8d0, { glow: 0.5 }); show('box', x + 0.62, 1.1, cz, 0.1, 0.5, 0.12, 0x1c1c22); }
      lightAt(s.x - 5, 4.4, cz, [1, 0.95, 0.85], 2.4, 12); lightAt(s.x + 5, 4.4, cz, [1, 0.95, 0.85], 2.4, 12);
      cols(x1 - 6, z1 - 6, 7, 0.25, 0x59607a); deco(x1 - 7.8, 7, z1 - 6.2, x1 - 4.2, 10, z1 - 5.8, 0x24212b); for (const [f, o] of [['s', 0.23], ['n', -0.23]]) { sign('GAS & SIP', x1 - 6, 9.2, z1 - 6 + o, 3.3, 0.8, f, '#ffb347', { glow: 1.1 }); sign('$9.99 (EACH)', x1 - 6, 7.9, z1 - 6 + o, 3.2, 0.7, f, '#ff6a5a'); }
    },
    graves({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x56773f);
      const cx = (x0 + x1) / 2, za = z0 + 8, zb = za + 17;
      box(cx - 5, 0, za, cx + 5, 6, zb, 0xe0d8c8, { mat: MAT.rough });
      for (const k of [-1, 1]) show('box', cx + k * 2.8, 7.4, (za + zb) / 2, 6.8, 0.25, 18, 0x3f4552, { rot: [0, 0, -k * 0.62] });
      for (let k = 0; k < 6; k++) deco(cx - 4.9 + k * 0.82, 6 + k * 0.58, za + 0.1, cx + 4.9 - k * 0.82, 6.6 + k * 0.58, zb - 0.1, 0xe0d8c8, { mat: MAT.rough });
      box(cx - 2, 0, zb, cx + 2, 10, zb + 4, 0xe0d8c8, { mat: MAT.rough }); show('cone', cx, 13.5, zb + 2, 5, 7, 5, 0x3f4552); show('box', cx, 17.6, zb + 2, 0.16, 1.8, 0.16, 0xe0bc56); show('box', cx, 17.9, zb + 2, 0.9, 0.16, 0.16, 0xe0bc56);
      const w = onWall('s', cx - 2, zb, cx + 2, zb + 4); door(w, cx, 0x6b2f2a, 2.8); w.say('OUR LADY OF LAST CALL', cx, 4.1, 3.7, 0.36, 0.05, '#4b3a33');
      flat(cx - 1.2, zb + 4, cx + 1.2, z1 - 2.5, STONE, 0.02, MAT.tile);
      const text = names.graves;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) {
        const x = x0 + 7 + i * ((x1 - x0 - 14) / 11), z = z1 - 7 - j * 6.5;
        if (Math.abs(x - cx) < 3 || rnd() < 0.12) continue;
        show(rnd() < 0.5 ? 'bevel' : 'box', x, 0.62, z, 0.9, 1.1, 0.22, of([0x9a9690, 0x86847f, 0xb0aaa0]), { rot: [0, 0, (rnd() - 0.5) * 0.14] }); solid(x - 0.45, 0, z - 0.12, x + 0.45, 1.1, z + 0.12);
        if (text.length && rnd() < 0.35) { deco(x - 0.85, 0.35, z + 0.12, x + 0.85, 0.95, z + 0.16, 0x86847f); sign(text.pop(), x, 0.68, z + 0.17, 1.6, 0.2, 's', '#2b2830'); }
      }
      for (const [x, z] of [[x0 + 8, z0 + 9], [x0 + 15, z0 + 20], [x1 - 9, z0 + 10], [x1 - 16, z0 + 22]]) tree(x, z);
      fence(x0 + 3, z0 + 3, x1 - 3, z0 + 3); fence(x0 + 3, z0 + 3, x0 + 3, z1 - 3); fence(x1 - 3, z0 + 3, x1 - 3, z1 - 3);
    },
    containers({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x6b6a70, 0.014);
      const paint = [0xb5443c, 0x2f5d7d, 0xd8a23a, 0x3f7a5a, 0x8d9aa8, 0xc8682f];
      for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) {
        const x = x0 + 9 + i * 8.4, z = z0 + 8 + j * 7.6 + (j % 2) * 0.4, n = i === 2 ? 0 : rnd() < 0.15 ? 0 : some(1, 3);
        if (n) solid(x - 3, 0, z - 1.25, x + 3, n * 2.6 + CURB, z + 1.25);
        for (let k = 0; k < n; k++) { const c = of(paint), y = CURB + 1.3 + k * 2.6; show('box', x, y, z, 6, 2.5, 2.44, c, { mat: MAT.rough }); for (let q = -2.6; q <= 2.7; q += 0.87) show('box', x + q, y, z, 0.12, 2.3, 2.52, c); }
      }
      crane(x1 - 10, (z0 + z1) / 2);
      sign('FELL OFF A BOAT SHIPPING', x0 + 28, 3, z1 - 2.9, 10, 0.9, 's', '#ffd166'); deco(x0 + 22.5, 2.4, z1 - 3.1, x0 + 33.5, 3.6, z1 - 2.95, 0x24212b); for (const x of [x0 + 23, x0 + 33]) cols(x, z1 - 3.1, 3, 0.1, 0x3a3f4a);
    },
    warehouses({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x6b6a70, 0.014);
      const list = ['DEFINITELY JUST BOXES', 'NOTHING TO SEE STORAGE', 'ANCHOR MANAGEMENT', 'DO NOT KNOCK CO'];
      [[up3(x0 + 5), 'n'], [up3(x0 + 5), 's'], [up3(x0 + 33), 'n'], [up3(x0 + 33), 's']].forEach(([a, face], i) => {
        const za = face === 'n' ? up3(z0 + 4) : down3(z1 - 4) - 18, c = a + 21, zb = za + 18, color = of([0x7f8a94, 0x8c6f5a, 0x6f7f70, 0x94807a]);
        box(a, 0, za, c, 7, zb, color, { mat: MAT.rough });
        for (const k of [-1, 1]) show('box', (a + c) / 2 + k * 5.3, 8.1, (za + zb) / 2, 11.2, 0.25, 18.6, 0x4a4e58, { rot: [0, 0, -k * 0.2] });
        const w = onWall(face, a, za, c, zb);
        for (const m of [a + 5.5, c - 5.5]) { w.put(m - 2.6, 0, m + 2.6, 4.2, 0.06, 0x2f2b38); for (let y = 0.15; y < 4; y += 0.45) w.put(m - 2.4, y, m + 2.4, y + 0.4, 0.12, 0xa8adb8); }
        w.put(a + 3, 4.9, c - 3, 6.3, 0.15, 0x24212b); w.say(list[i], (a + c) / 2, 5.6, 14, 1, 0.17, '#ffe2a0'); lightAt((a + c) / 2, 4.6, w.plane + w.out * 2, [1, 0.85, 0.6], 1.8, 11);
      });
      for (let i = 0; i < 7; i++) crate(x0 + 30 + (i % 2) * 1.5, (z0 + z1) / 2 - 6 + i * 1.7, 1.2);
    },
    fish({ x0, z0, x1, z1 }) {
      const s = SHOPS.fish;
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x8a8078, 0.014, MAT.tile);
      building(s.x - 15, s.z - 6, s.x, s.z + 6, 7.5, 0x3f6f8a, 'e', s.name, { mat: MAT.wood, awning: 0xe8e2d4, sign: '#bfe8ff' });
      tower(up3(x0 + 4), up3(z0 + 4), up3(x0 + 4) + 30, up3(z0 + 4) + 12, 2, 0x8a4b45, 'n', 'NET LOSS SEAFOOD', { awning: 0x2f5d7d, sides: 'we' });
      tower(up3(x0 + 4), down3(z1 - 4) - 12, up3(x0 + 4) + 30, down3(z1 - 4), 2, 0x5d7480, 's', 'SEA SICK PHARMACY', { awning: 0x3f6b48, sides: 'we' });
      for (let i = 0; i < 6; i++) stall(x0 + 9 + i * 5.2, (z0 + z1) / 2 - 1.5, of([0xd8553f, 0x3f86c4, 0xe0b03a, 0x53a05f]));
    },
    motel({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x5a5c65, 0.014);
      const a = x0 + 5, c = x1 - 5, za = z0 + 5, zb = za + 9;
      box(a, 0, za, c, 6.4, zb, 0xe0b8a0, { mat: MAT.rough }); deco(a - 0.3, 6.4, za - 0.3, c + 0.3, 6.8, zb + 2, 0x3f8f94);
      deco(a, 3.1, zb, c, 3.3, zb + 1.7, 0xcfc8b8); for (let x = a + 1; x <= c; x += 7) show('box', x, 3.2, zb + 1.6, 0.16, 6.4, 0.16, 0xf1ece0);
      deco(a, 4.1, zb + 1.62, c, 4.2, zb + 1.7, 0xf1ece0);
      const w = onWall('s', a, za, c, zb);
      for (let x = a + 3, i = 1; x < c - 2; x += 5, i++) for (const y of [0, 3.3]) { w.put(x - 0.6, y + CURB, x + 0.6, y + 2.35, 0.08, of([0x3f8f94, 0xd8553f, 0xe0b03a])); w.put(x + 1, y + 1, x + 2.6, y + 2.2, 0.08, 0xffc070, { glow: 0.4, mat: MAT.lamp }); }
      const px = (a + c) / 2 - 6, pz = z1 - 12;
      box(px - 7, CURB, pz - 4.5, px + 7, 0.62, pz + 4.5, 0xe8e2d4, { mat: MAT.tile }); deco(px - 6.4, 0.55, pz - 3.9, px + 6.4, 0.66, pz + 3.9, 0x4fc0dc, { mat: MAT.water });
      for (let i = 0; i < 4; i++) lounger(px - 5 + i * 3.2, pz - 7);
      cols(x1 - 7, z1 - 7, 8, 0.25, 0xd8553f); deco(x1 - 11, 7.6, z1 - 7.2, x1 - 3, 11.6, z1 - 6.8, 0x17131d); for (const [f, o] of [['s', 0.23], ['n', -0.23]]) { sign('MOTEL 5½', x1 - 7, 10.4, z1 - 7 + o, 7, 1.7, f, '#5fe8d8', { glow: 1.2 }); sign('CLEAN-ISH SHEETS', x1 - 7, 8.6, z1 - 7 + o, 6, 0.7, f, '#ff9dbb'); }
      lightAt(x1 - 7, 6, z1 - 5, [0.4, 1, 0.9], 2, 12); for (const x of [x0 + 7, px + 11]) palm(x, z1 - 8);
    },
    park({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, GRASS);
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, path = (a, b, c, d) => flat(a, b, c, d, 0xc4b594, 0.02);
      path(x0 + 2.5, cz - 1.6, x1 - 2.5, cz + 1.6); path(cx - 1.6, z0 + 2.5, cx + 1.6, z1 - 2.5); path(cx - 46, z0 + 2.5, cx - 43, cz); path(cx + 43, cz, cx + 46, z1 - 2.5);
      show('cyl', cx, CURB, cz, 20, 0.08, 20, 0xc4b594, { mat: MAT.rough }); fountain(cx, cz, 2);
      // The pond. Nobody swims in it twice
      const px = cx + 42, pz = cz - 14;
      for (const [dx, dz, r] of [[0, 0, 17], [8, 2, 12], [-9, 1, 11]]) { show('cyl', px + dx, CURB + 0.01, pz + dz, r + 1.4, 0.1, r + 1.4, DIRT, { mat: MAT.rough }); show('cyl', px + dx, CURB + 0.05, pz + dz, r, 0.1, r, 0x2f7a8c, { mat: MAT.water }); }
      for (const [dx, dz] of [[-3, 1], [2, -3], [6, 3]]) duck(px + dx, pz + dz);
      // Bandstand
      const bx = cx - 40, bz = cz + 14;
      show('hex', bx, 0.4, bz, 9, 0.7, 9, 0x8a6a4a, { mat: MAT.wood }); solid(bx - 3.6, 0, bz - 3.6, bx + 3.6, 0.42, bz + 3.6);
      for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; show('hex', bx + Math.cos(a) * 3.8, 2.2, bz + Math.sin(a) * 3.8, 0.22, 3.4, 0.22, 0xf1ece0); solid(bx + Math.cos(a) * 3.8 - 0.1, 0, bz + Math.sin(a) * 3.8 - 0.1, bx + Math.cos(a) * 3.8 + 0.1, 3.9, bz + Math.sin(a) * 3.8 + 0.1); }
      show('cone', bx, 4.8, bz, 10, 2.4, 10, 0xa3243f); show('puff', bx, 3.6, bz, 0.4, 0.4, 0.4, 0xffe4a8, { glow: 1.6 }); lightAt(bx, 3.3, bz, [1, 0.8, 0.5], 2.2, 11);
      for (const [x, z, dx, dz] of [[cx - 9, cz - 3, 0, 1], [cx + 9, cz + 3, 0, -1], [cx - 28, cz + 3, 0, -1], [cx + 28, cz - 3, 0, 1], [cx - 62, cz - 3, 0, 1], [cx + 62, cz + 3, 0, -1], [cx - 3, cz + 20, 1, 0], [cx + 3, cz - 20, -1, 0]]) lamp(x, z, dx, dz);
      for (const x of [-70, -34, -20, 20, 32, 70]) bench(cx + x, cz + 3.2);
      for (let i = 0; i < 70; i++) {
        const x = x0 + 5 + rnd() * (x1 - x0 - 10), z = z0 + 5 + rnd() * (z1 - z0 - 10), big = rnd() < 0.72;
        const clear = Math.abs(z - cz) > 5 && Math.abs(x - cx) > 5 && Math.hypot(x - cx, z - cz) > 13 && Math.hypot(x - px, z - pz) > 17 && Math.hypot(x - bx, z - bz) > 8 && Math.abs(x - cx + 44.5) > 4 && Math.abs(x - cx - 44.5) > 4;
        if (clear) { if (big) tree(x, z); else bush(x, z, 0.8 + rnd() * 0.6); }
      }
      for (const [x, z, f, o] of [[cx + 6, z0 + 3.2, 'n', -0.1], [cx - 6, z1 - 3.2, 's', 0.1]]) { deco(x - 3, 0.9, z - 0.08, x + 3, 2, z + 0.08, 0x5b4030, { mat: MAT.wood }); for (const s of [-2.6, 2.6]) cols(x + s, z, 1.8, 0.1, 0x3d2a1e); sign('TIPSY PARK', x, 1.62, z + o, 5, 0.6, f); sign('KEEP OFF THE GRASS. OR DON\'T', x, 1.15, z + o, 5, 0.28, f, '#f1ead8'); }
    },
    fair({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0xa8906a, 0.014);
      const wx = x1 - 17, wz = (z0 + z1) / 2 - 4, R = 13, hub = R + 2.4;
      for (const s of [-1.6, 1.6]) { for (const k of [-1, 1]) show('box', wx + k * 4, hub / 2, wz + s, 0.5, hub * 1.15, 0.4, 0xe8e2d4, { rot: [0, 0, k * 0.51] }); }
      solid(wx - 8.5, 0, wz - 2, wx + 8.5, 3, wz + 2);
      show('cyl', wx, hub, wz, 1.6, 3.8, 1.6, 0xffc94d, { rot: [Math.PI / 2, 0, 0], glow: 0.4 });
      const cab = [0xd8553f, 0x3f86c4, 0xe0b03a, 0x53a05f, 0x9458b5, 0xff8fb8];
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8, x = wx + Math.cos(a) * R, y = hub + Math.sin(a) * R, b = a + Math.PI / 16, long = 2 * R * Math.sin(Math.PI / 16);
        for (const s of [-1.1, 1.1]) {
          show('box', wx + Math.cos(a) * R / 2, hub + Math.sin(a) * R / 2, wz + s, R, 0.14, 0.14, 0xf1ece0, { rot: [0, 0, a] });
          show('box', wx + Math.cos(b) * R * 0.98, hub + Math.sin(b) * R * 0.98, wz + s, 0.2, long, 0.2, k % 2 ? 0xff5fa0 : 0x5fe8ff, { rot: [0, 0, b], glow: 1 });
        }
        if (k % 2 === 0) { show('bevel', x, y - 0.9, wz, 1.5, 1.1, 1.5, cab[(k / 2) % 6]); show('dome', x, y + 0.35, wz, 1.7, 0.5, 1.7, 0xf1ece0); for (const s of [-0.6, 0.6]) show('box', x + s, y, wz, 0.06, 1, 0.06, 0x9aa0ae); }
      }
      lightAt(wx, 5, wz + 4, [1, 0.5, 0.8], 2.6, 18); lightAt(wx, 14, wz + 4, [0.5, 0.8, 1], 2, 16);
      for (const [x, z, c] of [[x0 + 11, z0 + 12, 0xd8553f], [x0 + 11, z1 - 13, 0x3f86c4]]) { show('cyl', x, 2, z, 11, 4, 11, 0xf1ece0); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; show('box', x + Math.cos(a) * 5.35, 2, z + Math.sin(a) * 5.35, 0.5, 4, 2.1, c, { rot: [0, -a, 0] }); } show('cone', x, 6, z, 13, 4.2, 13, c); show('puff', x, 8.3, z, 0.6, 0.6, 0.6, 0xffc94d, { glow: 0.6 }); solid(x - 4.6, 0, z - 4.6, x + 4.6, 5, z + 4.6); }
      for (let i = 0; i < 4; i++) stall(x0 + 26, z0 + 11 + i * 10, cab[i]);
      deco(x0 + 24, 4.2, z1 - 3.2, x0 + 40, 6, z1 - 2.9, 0x17131d); for (const x of [x0 + 24.5, x0 + 39.5]) cols(x, z1 - 3.05, 4.4, 0.22, 0xd8553f); sign('FAIR ENOUGH', x0 + 32, 5.1, z1 - 2.87, 14.5, 1.5, 's', '#ffc94d', { glow: 1.2 });
      flat(x0 + 28, z0 + 3, x0 + 36, z1 - 3, 0xc4b594, 0.02);
    },
    factory({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x5f5d63, 0.014);
      const a = up3(x0 + 5), c = down3(x1 - 5), za = up3(z0 + 4), zb = za + 24, w = onWall('s', a, za, c, zb), n = onWall('n', a, za, c, zb);
      box(a, 0, za, c, 9, zb, 0x7a4a3c, { mat: MAT.brick });
      for (let x = a; x < c - 1; x += 6) { show('box', x + 3, 10, (za + zb) / 2, 6.6, 0.25, 24.4, 0x4a4e58, { rot: [0, 0, 0.33] }); deco(x + 5.8, 9, za, x + 6, 11, zb, 0x9fc4cf, { glow: 0.2, mat: MAT.lamp }); }
      for (let x = a + 1.5; x + 4 < c; x += 6) { windows(w, x, x + 4, 4.6, 7.6); windows(n, x, x + 4, 4.6, 7.6); }
      for (const m of [a + 9, c - 9]) { w.put(m - 3, 0, m + 3, 4, 0.08, 0x2f2b38); for (let y = 0.15; y < 3.8; y += 0.45) w.put(m - 2.8, y, m + 2.8, y + 0.4, 0.13, 0x8d9099); }
      w.put((a + c) / 2 - 8, 2, (a + c) / 2 + 8, 3.6, 0.14, 0x24212b); w.say('SMOKE & SONS', (a + c) / 2, 2.98, 13, 1, 0.17, '#ffb347'); w.say('WE MAKE THE SMOKE', (a + c) / 2, 2.27, 8, 0.4, 0.17, '#cfc8d8');
      for (const x of [a + 2.5, a + 15, c - 15]) { cols(x, zb + 7, 24, 1.5, 0x9a5a48); for (const y of [19, 22]) show('cyl', x, y, zb + 7, 3.12, 1.2, 3.12, 0xe8e2d4); for (let k = 0; k < 4; k++) show('puff', x + k * 1.6, 26 + k * 2.6, zb + 7 - k, 3 + k * 1.3, 2.4 + k, 3 + k * 1.2, 0xa8a4b0); }
      for (let i = 0; i < 6; i++) crate(c - 4 - (i % 3) * 1.6, zb + 6 + Math.floor(i / 3) * 1.8, 1.3);
      cone(a + 36, zb + 4); cone(a + 38, zb + 4);
    },
    tanks({ x0, z0, x1, z1 }) {
      flat(x0 + 2.5, z0 + 2.5, x1 - 2.5, z1 - 2.5, 0x5f5d63, 0.014);
      for (const [dx, dz, r, h] of [[13, 14, 7, 8], [31, 14, 7, 8], [13, 34, 6, 10], [31, 34, 8, 7]]) {
        const x = x0 + dx, z = z0 + dz, k = r * 0.86;
        show('cyl', x, h / 2, z, r * 2, h, r * 2, 0xd3d0c8, { mat: MAT.rough }); show('dome', x, h + 0.7, z, r * 2, 1.5, r * 2, 0xb8b4ac); show('cyl', x, h * 0.6, z, r * 2 + 0.1, 0.7, r * 2 + 0.1, 0xd8553f);
        solid(x - k, 0, z - k, x + k, h, z + k); solid(x - r, 0, z - r * 0.5, x + r, h, z + r * 0.5); solid(x - r * 0.5, 0, z - r, x + r * 0.5, h, z + r);
      }
      for (const z of [z0 + 14, z0 + 34]) show('cyl', x0 + 22, 1.4, z, 0.5, 8, 0.5, 0xe0b03a, { rot: [0, 0, Math.PI / 2] });
      sign('PROBABLY JUST WATER', x0 + 13, 4.8, z0 + 21.1, 6.5, 0.7, 's', '#3a3340'); // on the first tank
      const tx = x1 - 11, tz = z0 + 27;
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { show('box', tx + a, 7, tz + b, 0.4, 14, 0.4, 0x59607a); solid(tx + a - 0.2, 0, tz + b - 0.2, tx + a + 0.2, 14, tz + b + 0.2); }
      show('cyl', tx, 17, tz, 10, 6.5, 10, 0x5fa08c, { mat: MAT.rough }); show('cone', tx, 21.6, tz, 10.6, 2.8, 10.6, 0x3f6f62); for (const [f, dx, dz] of [['w', -5.05, 0], ['e', 5.05, 0], ['s', 0, 5.05], ['n', 0, -5.05]]) sign('TIPSY', tx + dx, 17, tz + dz, 5.2, 2, f, '#fff4d8');
    },
  };

  // ---- Things standing around ---------------------------------------------------------------
  function statue(x, z) { // the founder. He lost his keys
    box(x - 2, CURB, z - 2, x + 2, 1.6, z + 2, 0x9a958a, { mat: MAT.rough }); box(x - 1.4, 1.6, z - 1.4, x + 1.4, 2.6, z + 1.4, 0xb0aa9c, { mat: MAT.rough });
    const g = 0x5f9a86;
    for (const s of [-0.3, 0.3]) { show('limb', x + s, 3.5, z, 0.5, 1.8, 0.5, g); show('shoe', x + s, 2.72, z + 0.1, 0.5, 0.26, 0.8, g); }
    show('torso', x, 5.1, z, 1.5, 1.6, 0.9, g); show('head', x, 6.5, z, 0.75, 0.95, 0.8, g); show('peaked', x, 7.05, z, 1.1, 0.35, 1.1, g);
    show('limb', x - 1, 5.9, z, 0.36, 1.6, 0.36, g, { rot: [0, 0, -2.6] }); show('limb', x + 0.9, 4.9, z + 0.2, 0.36, 1.5, 0.36, g, { rot: [0.3, 0, 0.3] }); show('cup', x - 1.45, 6.85, z, 0.5, 0.7, 0.5, 0xe0bc56);
    sign('CHUCK TIPSY, FOUNDER', x, 1.05, z + 2.03, 3.6, 0.4, 's', '#3a3340'); sign('"WHERE AM I"', x, 0.6, z + 2.03, 2, 0.3, 's', '#3a3340');
  }
  function fountain(x, z, k = 1) {
    show('cyl', x, 0.4, z, 5 * k, 0.6, 5 * k, 0xb9b2a4, { mat: MAT.rough }); show('cyl', x, 0.68, z, 4.5 * k, 0.08, 4.5 * k, 0x3f9ab8, { mat: MAT.water });
    show('cyl', x, 1.2, z, 0.6 * k, 1.8, 0.6 * k, 0xb9b2a4, { mat: MAT.rough }); show('cup', x, 2.1, z, 2 * k, 0.4, 2 * k, 0xb9b2a4); show('cone', x, 2.9, z, 0.5 * k, 1.5, 0.5 * k, 0xcfeefc, { glow: 0.3 });
    const r = 2.3 * k; solid(x - r * 0.8, 0, z - r * 0.8, x + r * 0.8, 0.72, z + r * 0.8);
  }
  function palm(x, z) {
    for (let i = 0; i < 4; i++) show('cone', x + i * 0.12, 0.8 + i * 1.5, z, 0.5 - i * 0.05, 1.6, 0.5 - i * 0.05, 0x8a6a44);
    for (let k = 0; k < 7; k++) { const a = (k * Math.PI * 2) / 7; show('bevel', x + 0.45 + Math.cos(a) * 1.2, 6.5, z + Math.sin(a) * 1.2, 2.6, 0.1, 0.6, k % 2 ? 0x4f8a48 : 0x3f7a40, { rot: [0, -a, -0.35] }); }
    solid(x - 0.2, 0, z - 0.2, x + 0.2, 5, z + 0.2);
  }
  function crate(x, z, s) { box(x - s / 2, 0, z - s / 2, x + s / 2, s + CURB, z + s / 2, of([0xa8825a, 0x94704a, 0xb8925f]), { mat: MAT.wood }); }
  function cart(x, z) { show('bevel', x, 0.8, z, 0.6, 0.5, 0.9, 0xb0b5c4); show('box', x, 1.1, z + 0.5, 0.6, 0.06, 0.06, 0xd8553f); solid(x - 0.3, 0, z - 0.45, x + 0.3, 1.1, z + 0.45); }
  function lounger(x, z) { show('bevel', x, 0.45, z, 0.7, 0.14, 1.6, 0xf1ece0); show('box', x, 0.75, z - 0.85, 0.7, 0.08, 0.8, 0x3f8f94, { rot: [-0.8, 0, 0] }); solid(x - 0.35, 0, z - 1, x + 0.35, 0.6, z + 0.8); }
  function duck(x, z) { show('puff', x, 0.32, z, 0.4, 0.28, 0.6, 0xf7f3e8); show('puff', x, 0.56, z - 0.25, 0.22, 0.24, 0.24, 0x2f7a4a); show('cone', x, 0.55, z - 0.42, 0.1, 0.18, 0.1, 0xe8a02c, { rot: [-Math.PI / 2, 0, 0] }); }
  function stall(x, z, c) {
    box(x - 1.4, CURB, z - 0.6, x + 1.4, 1.05, z + 0.6, 0x8a6a4a, { mat: MAT.wood });
    for (const [a, b] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) show('box', x + a, 1.35, z + b, 0.09, 2.5, 0.09, 0xe8e2d4);
    for (let k = 0; k < 6; k++) show('box', x - 1.25 + k * 0.5, 2.72, z, 0.5, 0.1, 2.4, k % 2 ? 0xf1ece0 : c);
    for (let k = 0; k < 4; k++) show('bevel', x - 1 + k * 0.65, 1.15, z, 0.5, 0.18, 0.8, [0xc4473f, 0xe0b03a, 0x8fb8c4, 0x53a05f][k]);
  }
  function crane(x, z) {
    const c = 0xe0a030;
    for (const [a, b] of [[-4, -6], [4, -6], [-4, 6], [4, 6]]) { show('box', x + a, 9, z + b, 0.8, 18, 0.8, c); solid(x + a - 0.4, 0, z + b - 0.4, x + a + 0.4, 18, z + b + 0.4); }
    for (const b of [-6, 6]) show('box', x, 12, z + b, 8, 0.6, 0.6, c); for (const a of [-4, 4]) show('box', x + a, 17.6, z, 0.8, 0.9, 13, c);
    show('box', x + 7, 18.6, z, 44, 1.2, 1.6, c); show('box', x, 23, z, 0.7, 9, 0.7, c); show('box', x + 9, 22.8, z, 19.5, 0.2, 0.2, 0x59607a, { rot: [0, 0, -0.42] }); show('box', x - 5.5, 22.8, z, 14, 0.2, 0.2, 0x59607a, { rot: [0, 0, 0.65] });
    show('bevel', x + 3, 16.9, z + 1.6, 2.4, 2.2, 2, 0xe8e2d4); show('box', x + 18, 13, z, 0.08, 10, 0.08, 0x24212b); show('box', x + 18, 7, z, 6, 2.5, 2.4, 0xb5443c); show('puff', x, 27.7, z, 0.6, 0.6, 0.6, 0xff3b30, { glow: 2 });
  }

  for (const b of BLOCKS) build[b.kind](b);

  // ---- The back of the old town, which used to be the edge of the world ------------------------
  for (const o of oldBuildings) {
    const a = up3(o.x0 + 0.4), c = down3(o.x1 - 0.4), z = o.south ? o.z1 : o.z0, top = 4.5 + down3(o.h - 5);
    deco(a, 4.5, Math.min(z, z + (o.south ? 0.05 : -0.05)), c, top, Math.max(z, z + (o.south ? 0.05 : -0.05)), o.color, { mat: MAT.windows });
    const w = onWall(o.south ? 's' : 'n', o.x0, o.z0, o.x1, o.z1);
    door(w, (a + c) / 2, 0x59607a); w.put(o.x0, 4.2, o.x1, 4.45, 0.15, 0x2f2b38);
    if (rnd() < 0.6) dumpster(a + 3, z + (o.south ? 0.8 : -0.8));
  }
  for (const [x0, x1, z0, z1, face] of [[-75, -55, -37, 21, 'w'], [55, 75, -21, 37, 'e']]) {
    const xa = face === 'w' ? x0 : x0 + 0, list = face === 'w' ? ['STILL NOT A FRONT', 'EGG STORAGE', 'LEFT HANDS ONLY', 'BEN\'S PENS'] : ['WEDNESDAY MUSEUM', 'JUST KEYS', 'GOOD ENOUGH HOTEL', 'HALF A BAKERY'];
    const n = 4, w = (z1 - z0) / n;
    list.forEach((name, i) => tower(xa, z0 + w * i, x1, z0 + w * (i + 1), some(1, 5), of(BRICKS), face, name, { awning: of([0x8c2f39, 0x2f5d7d, 0xb9812d, 0x3f6b48]), sides: i === 0 ? 'n' : i === n - 1 ? 's' : '' }));
  }

  // ---- What's past the edge -----------------------------------------------------------------
  for (const [z0, z1, face] of [[MAP.z0 - 13, MAP.z0 - 1, 's'], [MAP.z1 + 1, MAP.z1 + 13, 'n']]) {
    for (let x = up3(-230); x < 228;) {
      const w = 3 * some(5, 8), n = some(1, 6);
      deco(x, 0, z0, x + w, BASE, z1, of(BRICKS), { mat: MAT.brick }); deco(x, BASE, z0, x + w, BASE + n * 3, z1, of(BRICKS), { mat: MAT.windows, glow: rnd() < 0.3 ? 0.45 : 0 });
      deco(x - 0.1, BASE + n * 3, z0 - 0.1, x + w + 0.1, BASE + n * 3 + 0.4, z1 + 0.1, 0x2f2b38);
      const f = onWall(face, x, z0, x + w, z1); windows(f, x + 1, x + w / 2 - 1.2); windows(f, x + w / 2 + 1.2, x + w - 1); door(f, x + w / 2);
      x += w;
    }
  }
  for (let z = -200; z <= 200; z += 9) { const x = MAP.x0 - 4 - rnd() * 6; show('cone', x, 2, z, 0.8, 4, 0.8, 0x5a3f2c); show('puff', x, 5, z, 6, 5.5, 6, of([0x3f6b3c, 0x4a7a42, 0x365f36])); }
  for (let i = 0; i < 16; i++) { const r = 50 + rnd() * 40; show('puff', -330 - rnd() * 50, -6, -250 + i * 33, r, 30 + rnd() * 30, r, of([0x476f3c, 0x3d6437, 0x527a45])); }
  // The sea wall, a few piers, and boats nobody paid for
  deco(MAP.x1 - 0.25, -3, MAP.z0 - 14, MAP.x1, 0.35, MAP.z1 + 14, 0xa8a297, { mat: MAT.rough });
  for (const y of [0.7, 1.1]) deco(MAP.x1 - 0.2, y, MAP.z0, MAP.x1 - 0.1, y + 0.06, MAP.z1, 0x59607a);
  for (let z = MAP.z0 + 2; z < MAP.z1; z += 4) show('hex', MAP.x1 - 0.15, 0.7, z, 0.1, 0.95, 0.1, 0x59607a);
  for (const z of [-150, -88, -28, 30, 92, 150]) {
    deco(MAP.x1, -0.1, z - 1.5, MAP.x1 + 22, 0.1, z + 1.5, 0x8a6a4a, { mat: MAT.wood }); for (let x = 3; x < 22; x += 6) for (const s of [-1.5, 1.5]) show('cyl', MAP.x1 + x, -1, z + s, 0.4, 3.2, 0.4, 0x5b4030);
    const c = of([0xd8553f, 0x3f86c4, 0xe8e2d4, 0x3f7a5a]), bx = MAP.x1 + 10, bz = z + 4.4;
    show('bevel', bx, -0.6, bz, 9, 1.7, 3, c); show('bevel', bx, 0.2, bz, 8.4, 0.2, 2.6, 0xc9a06a); show('bevel', bx - 1.5, 1.2, bz, 2.8, 1.9, 1.9, 0xf1ece0); show('hex', bx + 1.6, 2.6, bz, 0.14, 4.8, 0.14, 0x8a6a4a);
  }
  // The lighthouse
  show('cyl', 300, 0, 168, 26, 4, 26, 0x6b6a70, { mat: MAT.rough }); for (let k = 0; k < 6; k++) show('cone', 300, 4 + k * 4, 168, 8 - k * 0.7, 4.1, 8 - k * 0.7, k % 2 ? 0xd8553f : 0xf1ece0); show('cyl', 300, 13, 168, 3.6, 26, 3.6, 0xf1ece0); show('cyl', 300, 27, 168, 4, 2.6, 4, 0xfff0c0, { glow: 2, mat: MAT.lamp }); show('cone', 300, 29.4, 168, 5, 2.4, 5, 0x3a3f4a);
  for (let z = -170; z < 180; z += 26) { bench(233.5, z); if (z % 52 === 0) trash(235.5, z + 3); }
}
