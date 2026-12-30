// Finding walls quickly. The city has thousands of them, so they're sorted into squares, and whoever wants to know
// what they're bumping into only looks at the squares around them. Plain lists of walls work too, just slower.
const SIZE = 8, WIDE = 4096;
const at = (v) => Math.floor(v / SIZE) + 1024;
const NONE = [];
let turn = 0;

export function sortWalls(solids) {
  const squares = new Map();
  solids.forEach((s, n) => {
    s.n = n; s.seen = 0;
    for (let i = at(s.x0); i <= at(s.x1); i++) for (let j = at(s.z0); j <= at(s.z1); j++) {
      const key = i * WIDE + j;
      if (squares.has(key)) squares.get(key).push(s); else squares.set(key, [s]);
    }
  });
  solids.squares = squares;
  return solids;
}

const inOrder = (a, b) => a.n - b.n;
// Every wall that could touch this rectangle, and maybe a few more
export function near(solids, x0, z0, x1 = x0, z1 = z0) {
  if (!solids.squares) return solids;
  const i0 = at(x0), i1 = at(x1), j0 = at(z0), j1 = at(z1);
  if (i0 === i1 && j0 === j1) return solids.squares.get(i0 * WIDE + j0) || NONE;
  const out = [];
  turn++;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    for (const s of solids.squares.get(i * WIDE + j) || NONE) if (s.seen !== turn) { s.seen = turn; out.push(s); }
  }
  return out.sort(inOrder);
}

// Every wall that could be on the way from a to b
export function between(solids, ax, az, bx, bz) {
  if (!solids.squares) return solids;
  let i = at(ax), j = at(az);
  const i1 = at(bx), j1 = at(bz);
  if (i === i1 && j === j1) return solids.squares.get(i * WIDE + j) || NONE;
  const dx = bx - ax, dz = bz - az, si = Math.sign(dx), sj = Math.sign(dz), out = [];
  // How far along we are when we cross into the next square, each way
  const edge = (k, s) => (k - 1024 + (s > 0 ? 1 : 0)) * SIZE;
  let ti = si ? (edge(i, si) - ax) / dx : Infinity, tj = sj ? (edge(j, sj) - az) / dz : Infinity;
  const di = si ? SIZE / Math.abs(dx) : Infinity, dj = sj ? SIZE / Math.abs(dz) : Infinity;
  turn++;
  for (let n = Math.abs(i1 - i) + Math.abs(j1 - j); n >= 0; n--) {
    for (const s of solids.squares.get(i * WIDE + j) || NONE) if (s.seen !== turn) { s.seen = turn; out.push(s); }
    if (ti < tj) { i += si; ti += di; } else { j += sj; tj += dj; }
  }
  return out;
}
