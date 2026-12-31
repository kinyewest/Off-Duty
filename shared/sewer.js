// The sewer under the city. It's a lot smaller than the city on top of it, so going under is also the quick way across.
// Like the hideouts it's way outside of town, and you get in and out through manholes.
//
//   .  a tunnel, with gunk down the middle     o  the big pool     *  a dry corner where things wash up
//   A-L  a dry end with a ladder. MANHOLES says where it comes out
const PLAN = [
  '#########################',
  '#A....###*...B######....#',
  '#####.######.#######.##.#',
  '#####................##C#',
  '#####.###K#.########.####',
  '#####.####oooo######.*###',
  '#H........oooo........D##',
  '#####.####oooo####.######',
  '#*....####oooo####.....*#',
  '#####.######.#####.######',
  '#####.....##.E####.######',
  '#####.###...........*####',
  '##G...######.#####.######',
  '########*....F###......L#',
  '#########################',
];
const T = 5, HALF = T / 2, X0 = 1200, Z0 = -37, HIGH = 3.3, SIDE = 1; // SIDE: from the middle of a tunnel to the walkway
export const SEWER = { x0: X0, z0: Z0, x1: X0 + PLAN[0].length * T, z1: Z0 + PLAN.length * T, h: HIGH, tile: T };
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

const tileAt = (i, j) => PLAN[j]?.[i] || '#', open = (i, j) => tileAt(i, j) !== '#', wet = (c) => c === '.' || c === 'o';
const middle = (i, j) => ({ x: X0 + (i + 0.5) * T, z: Z0 + (j + 0.5) * T });
const each = (go) => PLAN.forEach((row, j) => [...row].forEach((c, i) => go(c, i, j, middle(i, j))));

export function inSewer(x, z) {
  return x > X0 && x < SEWER.x1 && z > Z0 && z < SEWER.z1 && open(Math.floor((x - X0) / T), Math.floor((z - Z0) / T));
}
// Are you standing in it?
export function inGunk(x, z) {
  if (!inSewer(x, z)) return false;
  const i = Math.floor((x - X0) / T), j = Math.floor((z - Z0) / T), c = tileAt(i, j), m = middle(i, j), dx = x - m.x, dz = z - m.z;
  if (!wet(c) || c === 'o') return c === 'o';
  const ax = Math.abs(dx) < SIDE, az = Math.abs(dz) < SIDE;
  return ax && az || ax && wet(tileAt(i, j + Math.sign(dz))) || az && wet(tileAt(i + Math.sign(dx), j));
}

// Where the ladders come out: in the street, a step away from the middle of the road
const UP = {
  A: [-190, -58.6, 'STUMBLE ST'], B: [1.6, -145, 'TALL ST'], C: [190, -58.6, 'THE HARBOR'],
  H: [-120, 1.6, 'NAPTIME ST'], K: [-12, -30.6, 'THE POLICE STATION'], D: [118, 1.6, 'LIQUOR LN'],
  E: [12, 30.6, 'DALE\'S WAY'], G: [-84.6, 90, 'WOBBLY BLVD'], F: [-30, 122.6, 'REGRET RD'], L: [119, 122.6, 'THE SMOKESTACKS'],
};
export const MANHOLES = [], STASHES = []; // STASHES: where things wash up
each((c, i, j, m) => {
  if (c === '*') STASHES.push(m);
  if (!UP[c]) return;
  const [x, z, name] = UP[c], [dx, dz] = DIRS.find(([a, b]) => open(i + a, j + b)); // the way into the tunnels
  MANHOLES.push({ id: c, name, x, z, ladder: { x: m.x - dx * (HALF - 0.12), z: m.z - dz * (HALF - 0.12) }, stand: { x: m.x - dx * 1.2, z: m.z - dz * 1.2, yaw: Math.atan2(-dx, -dz) }, dx, dz });
});
const closest = (list, x, z) => list.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b));
export const manhole = (id) => MANHOLES.find((h) => h.id === id);
// Which manhole you're closest to while you're down there. As far as the city knows, that's where you are.
export const above = (x, z) => (inSewer(x, z) ? manhole(closest(MANHOLES.map((h) => ({ id: h.id, ...h.ladder })), x, z).id) : undefined);
// The ladder that gets you closest to somewhere up in the city
export const ladderTo = (x, z) => closest(MANHOLES, x, z);

const SIGNS = [ // [column, row, the wall it's on, text]
  [11, 3, 'n', 'NO SWIMMING'], [7, 3, 'n', 'YOU ARE HERE. SORRY'], [16, 3, 's', 'MIND THE GUNK'], [3, 6, 's', 'FISHING PERMIT REQUIRED'],
  [10, 5, 'n', 'THE DEEP END'], [16, 6, 'n', 'PLEASE FLUSH'], [16, 11, 's', 'EMPLOYEES MUST WASH EVERYTHING'], [21, 8, 'n', 'IT GETS WORSE'],
  [7, 10, 'n', 'DO NOT TASTE'], [4, 8, 's', 'WHO TOOK MY BOOTS'], [22, 1, 'n', 'TIPSY CITY SEWER: 4 DAYS WITHOUT AN ACCIDENT'], [20, 13, 'n', 'SMELLS LIKE HOME'],
];

export function buildSewer({ deco, solid, box, show, signs, lights, spots, MAT, CURB }) {
  const BRICK = 0x5f5d4a, WALK = 0x74746a, RUST = 0x7d4a2c, IRON = 0x3a3d44, { x1, z1 } = SEWER;
  // One big sheet of gunk under everything, and the walkways on top of it
  deco(X0, -0.1, Z0, x1, 0.07, z1, 0x6f8f22, { mat: MAT.water });
  deco(X0, HIGH, Z0, x1, HIGH + 0.2, z1, 0x4c4a3c, { mat: MAT.rough });
  PLAN.forEach((row, j) => { // solid bricks wherever there isn't a tunnel
    for (let i = 0; i < row.length; i++) {
      let to = i;
      while (row[to] === '#') to++;
      if (to > i) box(X0 + i * T, -0.1, Z0 + j * T, X0 + to * T, HIGH, Z0 + (j + 1) * T, BRICK, { mat: MAT.brick });
      i = to;
    }
  });
  let n = 0;
  each((c, i, j, { x, z }) => {
    if (c === '#') return;
    const slab = (a0, b0, a1, b1) => deco(x + a0, -0.05, z + b0, x + a1, CURB, z + b1, WALK, { mat: MAT.rough }), arms = DIRS.map(([a, b]) => wet(tileAt(i + a, j + b)));
    if (!wet(c)) slab(-HALF, -HALF, HALF, HALF);
    else if (c === '.') {
      for (const a of [-1, 1]) for (const b of [-1, 1]) slab(Math.min(a * SIDE, a * HALF), Math.min(b * SIDE, b * HALF), Math.max(a * SIDE, a * HALF), Math.max(b * SIDE, b * HALF));
      if (!arms[0]) slab(-SIDE, -HALF, SIDE, -SIDE);
      if (!arms[2]) slab(-SIDE, SIDE, SIDE, HALF);
      if (!arms[1]) slab(SIDE, -SIDE, HALF, SIDE);
      if (!arms[3]) slab(-HALF, -SIDE, -SIDE, SIDE);
    }
    if (wet(c)) spots.push({ id: `gunk:${i}:${j}`, kind: 'gunk', x, y: 0.1, z });
    n++;
    // Straight pieces get an arch every now and then, and pipes along the wall
    const along = arms[1] && arms[3] && !open(i, j - 1) && !open(i, j + 1), up = arms[0] && arms[2] && !open(i - 1, j) && !open(i + 1, j);
    if (c === '.' && (along || up)) {
      const part = (a0, y0, b0, a1, y1, b1, color, o) => (along ? deco(x + a0, y0, z + b0, x + a1, y1, z + b1, color, o) : deco(x + b0, y0, z + a0, x + b1, y1, z + a1, color, o));
      for (const s of [-1, 1]) {
        part(-0.25, CURB, s > 0 ? HALF - 0.22 : -HALF, 0.25, HIGH, s > 0 ? HALF : -HALF + 0.22, 0x5b573f, { mat: MAT.brick });
        for (const [k, y] of [[0.2, 0.62], [0.48, 0.34]]) part(-0.25, HIGH - y, s > 0 ? HALF - 0.22 - k * 1.5 : -HALF + 0.22 + (k - 0.2) * 1.5, 0.25, HIGH, s > 0 ? HALF - 0.22 - (k - 0.2) * 1.5 : -HALF + 0.22 + k * 1.5, 0x5b573f, { mat: MAT.brick });
      }
      part(-HALF, 2.35, -HALF + 0.02, HALF, 2.51, -HALF + 0.18, RUST); part(-HALF, 2.1, -HALF + 0.02, HALF, 2.2, -HALF + 0.12, 0x50654e);
      if (n % 3 === 0) { // something is coming out of the wall
        const [ox, oz, r] = along ? [0, HALF, [Math.PI / 2, 0, 0]] : [HALF, 0, [0, 0, Math.PI / 2]], a = along ? 1.4 : 0, b = along ? 0 : 1.4;
        show('cyl', x + ox + a, 1.25, z + oz + b, 0.7, 0.36, 0.7, IRON, { rot: r }); show('cyl', x + ox * 0.99 + a, 1.25, z + oz * 0.99 + b, 0.54, 0.38, 0.54, 0x1a1d12, { rot: r });
        show('bevel', x + ox * 0.94 + a, 0.6, z + oz * 0.94 + b, 0.24, 1.0, 0.24, 0x8fae2c, { glow: 0.12 }); show('puff', x + ox * 0.9 + a, CURB + 0.02, z + oz * 0.9 + b, 0.8, 0.07, 0.8, 0x8fae2c, { glow: 0.1 });
      }
    }
    // A lamp in a cage, every other piece
    if ((i + j) % 2 === 0 && !UP[c]) {
      const green = c === 'o';
      show('cyl', x, HIGH - 0.03, z, 0.36, 0.08, 0.36, IRON); show('puff', x, HIGH - 0.14, z, 0.24, 0.2, 0.24, green ? 0xc8f06a : 0xffd98a, { glow: 1.6 });
      lights.push({ x, y: HIGH - 0.4, z, color: green ? [0.72, 0.95, 0.4] : [1.0, 0.78, 0.45], power: 1.05, radius: 8.5, inside: true });
    }
  });

  // The biggest thing anybody ever flushed
  const pool = middle(11, 6), duck = 0xf4c531, dx = pool.x + HALF, dz = pool.z + HALF;
  show('puff', dx, 0.45, dz, 2.1, 1.2, 1.7, duck); show('puff', dx - 0.55, 1.35, dz, 1.05, 1.0, 1.0, duck); show('wedge', dx + 1.0, 0.85, dz, 0.5, 0.5, 0.7, duck, { rot: [0, 0, -0.4] });
  show('bevel', dx - 1.12, 1.27, dz, 0.42, 0.16, 0.5, 0xe8702a);
  for (const s of [-1, 1]) { show('puff', dx - 0.88, 1.52, dz + s * 0.3, 0.17, 0.2, 0.17, 0x17161b); show('puff', dx + 0.15, 0.6, dz + s * 0.78, 1.1, 0.6, 0.3, 0xe0ae22); }
  solid(dx - 0.95, 0, dz - 0.75, dx + 0.95, 1.8, dz + 0.75);

  for (const h of MANHOLES) {
    const { x, z } = h.ladder, side = h.dx ? [0, 1] : [1, 0], rail = (a, y0, y1, w) => deco(x + side[0] * a - w, y0, z + side[1] * a - w, x + side[0] * a + w, y1, z + side[1] * a + w, 0xc9a54a);
    for (const a of [-0.26, 0.26]) rail(a, CURB, HIGH, 0.03);
    for (let y = 0.4; y < HIGH; y += 0.32) deco(x - side[0] * 0.26 - 0.02, y, z - side[1] * 0.26 - 0.02, x + side[0] * 0.26 + 0.02, y + 0.04, z + side[1] * 0.26 + 0.02, 0xe0bc56);
    // Light from the street comes down the hole
    show('cyl', x + h.dx * 0.5, HIGH - 0.01, z + h.dz * 0.5, 1.1, 0.04, 1.1, 0xd8ecff, { glow: 1.5 });
    lights.push({ x: x + h.dx * 0.7, y: HIGH - 0.4, z: z + h.dz * 0.7, color: [0.75, 0.88, 1.0], power: 1.5, radius: 7, inside: true });
    const face = h.dx > 0 ? 'e' : h.dx < 0 ? 'w' : h.dz > 0 ? 's' : 'n', a = 1.45, w = 1.5;
    signs.push({ text: h.name, w, h: 0.3, face, color: '#ffe2a0', glow: 1.1, x: x - h.dx * 0.09 + side[0] * a, y: 1.85, z: z - h.dz * 0.09 + side[1] * a });
    signs.push({ text: 'THIS WAY UP', w: 1, h: 0.14, face, color: '#ffe2a0', x: x - h.dx * 0.09 + side[0] * a, y: 1.58, z: z - h.dz * 0.09 + side[1] * a });
    spots.push({ id: `ladder:${h.id}`, kind: 'ladder', to: h.id, x, y: 1.3, z });
    // The other end of it, in the street
    show('cyl', h.x, 0.012, h.z, 1.16, 0.03, 1.16, 0x23262c); show('cyl', h.x, 0.02, h.z, 0.98, 0.036, 0.98, 0x5a606b);
    for (const r of [-0.24, 0, 0.24]) deco(h.x - 0.32, 0.03, h.z + r - 0.03, h.x + 0.32, 0.046, h.z + r + 0.03, 0x33373f);
    for (const s of [-1, 1]) deco(h.x + s * 0.4 - 0.04, 0.03, h.z - 0.04, h.x + s * 0.4 + 0.04, 0.045, h.z + 0.04, 0x9ac43a, { glow: 0.5 });
    spots.push({ id: `manhole:${h.id}`, kind: 'manhole', to: h.id, x: h.x, y: 0.05, z: h.z });
  }

  for (const [i, j, wall, text] of SIGNS) {
    const m = middle(i, j), w = Math.min(2.1, text.length * 0.13);
    signs.push({ text, w, h: Math.min(0.3, w * 0.14), face: wall === 'n' ? 's' : 'n', color: '#d9e08a', x: m.x + 1.3 * (wall === 'n' ? 1 : -1), y: 1.75, z: m.z + (wall === 'n' ? -1 : 1) * (HALF - 0.02) });
  }
}

// For the rats: which way they can run from here
export const sewerTile = (x, z) => ({ i: Math.floor((x - X0) / T), j: Math.floor((z - Z0) / T) });
export const sewerMiddle = middle, sewerOpen = open;
