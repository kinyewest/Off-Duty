// The streets of Tipsy City, and what's on every block. x goes east and z goes south, in meters.
// The old town is the part in the middle, with Dale's and the police station. See city.js for that.
import { seededRandom } from './random.js';

export const MAP = { x0: -233, z0: -193, x1: 237, z1: 193 }; // as far as anyone can go
export const HALF = 5; // from the middle of a road to the curb
const LANE = 1.4, CURBSIDE = 3.8; // where people drive and where they park

const down = (x, from, to, name) => ({ x, from, to, name }), across = (z, from, to, name) => ({ z, from, to, name });
export const ROADS = [
  // The loop around the old town, and the two ways out
  down(-35, -29, 29, 'BADGE ST'), down(35, -29, 29, 'LAST CALL ST'), across(-29, -35, 83, 'PRECINCT AVE'), across(29, -83, 35, 'DALE\'S WAY'),
  // Everything else
  down(-225, -185, 185, 'NOWHERE LN'), down(-155, -185, 185, 'MOWED LAWN AVE'), down(-83, -185, 185, 'WOBBLY BLVD'),
  down(83, -185, 185, 'HANGOVER BLVD'), down(155, -185, 185, 'POOR CHOICES AVE'), down(225, -185, 185, 'SALTY DR'),
  down(0, -185, -57, 'TALL ST'), down(0, 121, 185, 'SHORT ST'),
  across(-185, -225, 225, 'NORTHISH ST'), across(-121, -225, 225, 'MONEY ST'), across(-57, -225, 225, 'STUMBLE ST'),
  across(0, -225, -83, 'NAPTIME ST'), across(0, 83, 225, 'LIQUOR LN'),
  across(57, -225, 225, 'PARK IT ST'), across(121, -225, 225, 'REGRET RD'), across(185, -225, 225, 'SOUTHISH ST'),
];

export function isRoad(x, z) {
  for (const r of ROADS) {
    if (r.x !== undefined ? Math.abs(x - r.x) <= HALF && z >= r.from - HALF && z <= r.to + HALF : Math.abs(z - r.z) <= HALF && x >= r.from - HALF && x <= r.to + HALF) return true;
  }
  return false;
}

// Where roads meet, and which ways you can go from there
export const CORNERS = [];
for (const v of ROADS.filter((r) => r.x !== undefined)) for (const h of ROADS.filter((r) => r.z !== undefined)) {
  if (h.z < v.from || h.z > v.to || v.x < h.from || v.x > h.to) continue;
  const arms = { n: v.from < h.z, s: v.to > h.z, w: h.from < v.x, e: h.to > v.x };
  CORNERS.push({ id: CORNERS.length, x: v.x, z: h.z, arms, busy: Object.values(arms).filter(Boolean).length > 2, streets: [v.name, h.name] });
}
export function isCrosswalk(x, z) {
  for (const c of CORNERS) {
    const dx = x - c.x, dz = z - c.z, ax = Math.abs(dx), az = Math.abs(dz);
    if (ax < HALF && az > 6 && az < 9 && (dz < 0 ? c.arms.n : c.arms.s)) return true;
    if (az < HALF && ax > 6 && ax < 9 && (dx < 0 ? c.arms.w : c.arms.e)) return true;
  }
  return false;
}

// ---- What's on each block -------------------------------------------------------------------
const COLS = [-225, -155, -83, 0, 83, 155, 225], ROWS = [-185, -121, -57, 0, 57, 121, 185];
const PLAN = [
  ['graves', 'school', 'towers', 'towers', 'towers', 'containers'],
  ['houses', 'market', 'towers', 'hall', 'casino', 'warehouses'],
  ['houses', 'houses', '', '', 'shops', 'fish'],
  ['houses', 'gas', '', '', 'shops', 'motel'],
  ['houses', 'houses', 'park', '', 'flats', 'fair'],
  ['houses', 'flats', 'flats', 'flats', 'factory', 'tanks'],
];
export const BLOCKS = [];
PLAN.forEach((row, j) => row.forEach((kind, i) => {
  if (kind) BLOCKS.push({ kind, id: `${i}${j}`, x0: COLS[i] + HALF, x1: COLS[i + (kind === 'park' ? 2 : 1)] - HALF, z0: ROWS[j] + HALF, z1: ROWS[j + 1] - HALF });
}));
export const AREAS = [
  ['OLD TOWN', 0, 0], ['DOWNTOWN', -20, -130], ['THE STRIP', 119, -89], ['HARBOR', 192, -100], ['MIDTOWN', 119, 0], ['THE BEACH-ISH', 192, 50],
  ['TIPSY PARK', 0, 89], ['LITTLE CRUMBLE', -48, 153], ['SMOKESTACKS', 119, 153], ['THE SUBURBS', -190, 28], ['UPHILL', -190, -141],
].map(([name, x, z]) => ({ name, x, z }));
// The part of town you're in, for the corner of the screen
export function areaAt(x, z) {
  if (Math.abs(x) < 78 && Math.abs(z) < 52) return 'OLD TOWN';
  if (x > 150) return z < 0 ? 'HARBOR' : z < 121 ? 'THE BEACH-ISH' : 'SMOKESTACKS';
  if (x > 83) return z < -121 ? 'DOWNTOWN' : z < -57 ? 'THE STRIP' : z < 121 ? 'MIDTOWN' : 'SMOKESTACKS';
  if (x > -83) return z < 0 ? 'DOWNTOWN' : z < 121 ? 'TIPSY PARK' : 'LITTLE CRUMBLE';
  return z < -121 ? 'UPHILL' : z > 121 && x > -155 ? 'LITTLE CRUMBLE' : 'THE SUBURBS';
}

// ---- Where people drive ---------------------------------------------------------------------
// A trip from corner to corner and back to the first one, as a point every meter or so. Everyone keeps right.
function trip(stops) {
  const n = stops.length, out = [];
  const way = (a, b) => ({ x: Math.sign(b[0] - a[0]), z: Math.sign(b[1] - a[1]) });
  const turns = stops.map((s, i) => {
    const a = way(stops[(i + n - 1) % n], s), b = way(s, stops[(i + 1) % n]);
    const right = b.x === -a.z && b.z === a.x, r = right ? 5 : 6.5;
    const p = { x: s[0] + (-a.z - b.z) * LANE, z: s[1] + (a.x + b.x) * LANE };
    return { a, b, r, in: { x: p.x - a.x * r, z: p.z - a.z * r }, out: { x: p.x + b.x * r, z: p.z + b.z * r }, mid: { x: p.x - a.x * r + b.x * r, z: p.z - a.z * r + b.z * r } };
  });
  turns.forEach((t, i) => {
    const bends = Math.round((t.r * Math.PI) / 2);
    for (let k = 0; k < bends; k++) {
      const u = (k / bends) * (Math.PI / 2), c = Math.cos(u), s = Math.sin(u);
      out.push({ x: t.mid.x - t.b.x * t.r * c + t.a.x * t.r * s, z: t.mid.z - t.b.z * t.r * c + t.a.z * t.r * s, bend: true });
    }
    const to = turns[(i + 1) % n].in, d = Math.hypot(to.x - t.out.x, to.z - t.out.z), m = Math.max(1, Math.round(d));
    for (let k = 0; k < m; k++) out.push({ x: t.out.x + ((to.x - t.out.x) * k) / m, z: t.out.z + ((to.z - t.out.z) * k) / m, bend: false });
  });
  return out;
}

const loop = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const WEST = [-83, 29], EAST = [83, -29], [NW, NE, SE, SW] = loop(-35, -29, 35, 29);
const trips = [
  loop(-35, -29, 35, 29).reverse(), loop(-35, -29, 35, 29), // around the middle block
  [WEST, SW, NW, EAST, [83, 57], [-83, 57]], [WEST, SE, NE, EAST, [83, -57], [-83, -57]],
];
trips.push([...trips[2]].reverse(), [...trips[3]].reverse());
{
  // Every trip around a few blocks, both ways
  const runs = (r, a, b) => r.from <= a && r.to >= b;
  const downs = [-225, -155, -83, 0, 83, 155, 225], acrosses = [-185, -121, -57, 0, 57, 121, 185];
  for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) for (let k = 0; k < 7; k++) for (let l = k + 1; l < 7; l++) {
    const [x0, x1, z0, z1] = [downs[i], downs[j], acrosses[k], acrosses[l]];
    if (2 * (x1 - x0 + z1 - z0) > 430) continue;
    if (![x0, x1].every((x) => ROADS.some((r) => r.x === x && runs(r, z0, z1))) || ![z0, z1].every((z) => ROADS.some((r) => r.z === z && runs(r, x0, x1)))) continue;
    trips.push(loop(x0, z0, x1, z1), loop(x0, z0, x1, z1).reverse());
  }
}
export const LANES = trips.map(trip);

// Lanes overlap, so drivers can change their mind about where they're going. This is who else goes past here.
const spotKey = (p, q) => `${Math.round(p.x / 2)},${Math.round(p.z / 2)},${Math.round(Math.atan2(q.x - p.x, q.z - p.z) * 0.6366)}`;
const passing = new Map();
LANES.forEach((l, lane) => l.forEach((p, i) => {
  const c = CORNERS.find((o) => o.busy && Math.abs(p.x - o.x) < 6.5 && Math.abs(p.z - o.z) < 6.5);
  p.corner = c ? c.id : -1;
  if (p.bend || c) return;
  const key = spotKey(p, l[(i + 1) % l.length]);
  if (!passing.has(key)) passing.set(key, []);
  const list = passing.get(key);
  if (list.at(-1)?.[0] !== lane) list.push([lane, i]);
}));
export const lanesAt = (lane, i) => { const l = LANES[lane]; return passing.get(spotKey(l[i], l[(i + 1) % l.length])) || []; };

// ---- Cars along the curb ----------------------------------------------------------------------
const PAINT = [['#8d9aa8', 'Gray Area'], ['#a5563c', 'Pumpkin'], ['#2f4f6f', 'Blue Monday'], ['#6b7f52', 'Mossy'], ['#c2a14d', 'Mustard'], ['#5a4570', 'Grape Escape'], ['#d6d2c8', 'Milk Run'], ['#7d2f3a', 'Red Flag'], ['#3a3f4a', 'Tax Write-Off'], ['#4f8f94', 'Leaky Teal']];
export const MORE_PARKED = [];
{
  const rnd = seededRandom(77), styles = ['sedan', 'sedan', 'sedan', 'van', 'sport', 'taxi'];
  for (const r of ROADS.slice(4)) {
    const v = r.x !== undefined, stops = CORNERS.filter((c) => (v ? c.x === r.x : c.z === r.z)).map((c) => (v ? c.z : c.x));
    for (let a = r.from + 18; a < r.to - 18; a += 11) {
      if (rnd() > 0.13 || stops.some((s) => Math.abs(s - a) < 17)) continue;
      const side = rnd() < 0.5 ? 1 : -1, style = styles[Math.floor(rnd() * styles.length)], [color, name] = PAINT[Math.floor(rnd() * PAINT.length)];
      MORE_PARKED.push({ x: v ? r.x + side * CURBSIDE : a, z: v ? a : r.z + side * CURBSIDE, yaw: v ? (side > 0 ? 0 : Math.PI) : side > 0 ? -Math.PI / 2 : Math.PI / 2,
        style, ...(style === 'taxi' ? { color: '#e8b02e', name: 'taxi' } : { color, name }) });
    }
  }
}
