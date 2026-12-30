// Pathfinding: how pedestrians and cops get around without walking into walls.
import { TOWN, inTown, isRoad, isCrosswalk, inBar, inStation } from '../shared/city.js';
import { inHome } from '../shared/home.js';
import { gapTo } from '../shared/car.js';

const CELL = 0.5;
const W = Math.round((TOWN.x1 - TOWN.x0) / CELL);
const H = Math.round((TOWN.z1 - TOWN.z0) / CELL);
const ROAD_COST = 4;
const BIG = 8; // cells in a big square, each way
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MOST = 16000; // give up on a path after looking at this many cells, and take it in stages
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

// The city never changes, so everything that takes a while to work out is only worked out once.
let known = null;

export class Nav {
  constructor(solids) {
    known ||= this.explore(solids);
    Object.assign(this, known);
    this.cars = new Uint8Array(W * H); // 1 where a car is standing right now
    this.parked = [];
    this.work = 0; // how many cells we've looked at this tick
  }

  explore(solids) {
    const cost = this.cost = new Float32Array(W * H); // 0 means blocked
    const pad = 0.3;
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = this.x(i), z = this.z(j);
        if (inTown(x, z)) cost[j * W + i] = isRoad(x, z) && !isCrosswalk(x, z) ? ROAD_COST : 1;
      }
    }
    for (const s of solids) {
      if (s.y0 >= 1.7 || s.y1 <= 0.45) continue;
      const lo = (v, from) => Math.max(0, Math.floor((v - pad - from) / CELL - 0.5) + 1), hi = (v, from, n) => Math.min(n - 1, Math.ceil((v + pad - from) / CELL - 0.5) - 1);
      for (let j = lo(s.z0, TOWN.z0); j <= hi(s.z1, TOWN.z0, H); j++) for (let i = lo(s.x0, TOWN.x0); i <= hi(s.x1, TOWN.x0, W); i++) cost[j * W + i] = 0;
    }
    this.keepReachable();
    const sidewalk = [], bar = [], strolls = new Uint8Array(W * H); // places a pedestrian might want to go
    for (let c = 0; c < W * H; c++) {
      if (cost[c] !== 1) continue;
      const x = this.x(c % W), z = this.z(Math.floor(c / W));
      if (inBar(x, z)) {
        if (x > -6 && z > 11.5) bar.push(c);
      } else if (!isRoad(x, z) && !inStation(x, z) && !inHome(x, z)) { sidewalk.push(c); strolls[c] = 1; }
    }
    return { cost, sidewalk, bar, strolls, ...this.rooms(cost), g: new Float32Array(W * H), from: new Int32Array(W * H), mark: new Uint32Array(W * H), clock: { run: 0 }, far: [], which: [] };
  }

  // For long walks: the city in big squares, and which ones you can get to from which. If a wall cuts a square in
  // two, it counts as two, so this never thinks you can walk through one.
  rooms(cost) {
    const room = new Int32Array(W * H).fill(-1), spots = [], next = [];
    for (let c = 0; c < W * H; c++) {
      if (!cost[c] || room[c] >= 0) continue;
      const id = spots.length, bi = Math.floor((c % W) / BIG), bj = Math.floor(Math.floor(c / W) / BIG), stack = [c], mine = [];
      room[c] = id;
      while (stack.length) {
        const d = stack.pop(), i = d % W, j = (d - i) / W;
        mine.push(d);
        for (const [di, dj] of STRAIGHT) {
          const a = i + di, b = j + dj, n = b * W + a;
          if (a < 0 || b < 0 || a >= W || b >= H || !cost[n] || room[n] >= 0 || Math.floor(a / BIG) !== bi || Math.floor(b / BIG) !== bj) continue;
          room[n] = id;
          stack.push(n);
        }
      }
      // The spot in it that's closest to its middle
      const mi = mine.reduce((sum, d) => sum + (d % W), 0) / mine.length, mj = mine.reduce((sum, d) => sum + Math.floor(d / W), 0) / mine.length;
      spots.push(mine.reduce((best, d) => ((d % W) - mi) ** 2 + (Math.floor(d / W) - mj) ** 2 < ((best % W) - mi) ** 2 + (Math.floor(best / W) - mj) ** 2 ? d : best));
      next.push(new Set());
    }
    for (let c = 0; c < W * H; c++) {
      if (room[c] < 0) continue;
      for (const n of [(c + 1) % W ? c + 1 : -1, c + W < W * H ? c + W : -1]) if (n >= 0 && room[n] >= 0 && room[n] !== room[c]) { next[room[c]].add(room[n]); next[room[n]].add(room[c]); }
    }
    return { room, spots, next: next.map((n) => [...n]) };
  }

  // Somewhere on the way to a place that's far off, about `reach` meters along. Null if you can't get there at all.
  toward(ax, az, bx, bz, reach = 45) {
    const start = this.nearest(ax, az), goal = this.nearest(bx, bz);
    if (start < 0 || goal < 0) return null;
    const from = this.room[goal], to = this.room[start], { spots, next } = this; // backwards, so we end up at our own feet
    const gone = new Map([[from, 0]]), via = new Map(), queue = new Heap();
    const apart = (p, q) => Math.hypot((spots[p] % W) - (spots[q] % W), Math.floor(spots[p] / W) - Math.floor(spots[q] / W)) * CELL;
    queue.push(from, 0);
    while (queue.size) {
      const r = queue.pop();
      this.work++;
      if (r === to) break;
      for (const n of next[r]) {
        const d = gone.get(r) + apart(r, n);
        if (d >= (gone.get(n) ?? Infinity)) continue;
        gone.set(n, d); via.set(n, r);
        queue.push(n, d + apart(n, to));
      }
    }
    if (!gone.has(to)) return null;
    let r = to;
    while (r !== from && gone.get(to) - gone.get(r) < reach) r = via.get(r);
    return r === from ? { x: bx, z: bz } : this.point(spots[r]);
  }

  x(i) { return TOWN.x0 + (i + 0.5) * CELL; }
  z(j) { return TOWN.z0 + (j + 0.5) * CELL; }

  cell(x, z) {
    const i = Math.min(W - 1, Math.max(0, Math.floor((x - TOWN.x0) / CELL)));
    const j = Math.min(H - 1, Math.max(0, Math.floor((z - TOWN.z0) / CELL)));
    return j * W + i;
  }

  // Throw out pockets nobody can walk to (inside closed buildings, for example).
  keepReachable() {
    const seen = new Uint8Array(W * H);
    const stack = [this.cell(0, 29)];
    seen[stack[0]] = 1;
    while (stack.length) {
      const c = stack.pop(), i = c % W, j = (c - i) / W;
      for (const [di, dj] of DIRS.slice(0, 4)) {
        const a = i + di, b = j + dj, n = b * W + a;
        if (a < 0 || b < 0 || a >= W || b >= H || seen[n] || !this.cost[n]) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    for (let c = 0; c < W * H; c++) if (!seen[c]) this.cost[c] = 0;
  }

  // Marks where cars are standing, so people walk around them.
  park(cars) {
    for (const c of this.parked) this.cars[c] = 0;
    this.parked = [];
    for (const car of cars) {
      for (let x = car.x - 2.8; x <= car.x + 2.8; x += CELL) for (let z = car.z - 2.8; z <= car.z + 2.8; z += CELL) {
        const c = this.cell(x, z), p = this.point(c);
        if (this.cars[c] || gapTo(car, p.x, p.z) > 0.3) continue;
        this.cars[c] = 1;
        this.parked.push(c);
      }
    }
  }
  free(c) { return this.cost[c] > 0 && !this.cars[c]; }

  // Closest walkable cell, for when a target is standing on a table.
  nearest(x, z) {
    const c = this.cell(x, z);
    if (this.free(c)) return c;
    const ci = c % W, cj = (c - ci) / W;
    for (let r = 1; r < 14; r++) {
      let best = -1, bestD = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= W || j >= H || !this.free(j * W + i)) continue;
        const d = (this.x(i) - x) ** 2 + (this.z(j) - z) ** 2;
        if (d < bestD) { bestD = d; best = j * W + i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  point(c) { return { x: this.x(c % W), z: this.z(Math.floor(c / W)) }; }

  // Somewhere on the sidewalk between `min` and `max` meters from here
  strollNear(x, z, min, max, rnd) {
    for (let k = 0; k < 40; k++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(min * min + rnd() * (max * max - min * min)), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (px < TOWN.x0 || px > TOWN.x1 || pz < TOWN.z0 || pz > TOWN.z1) continue;
      const c = this.cell(px, pz);
      if (this.strolls[c] && !this.cars[c]) return this.point(c);
    }
    return null;
  }
  randomSidewalk(rnd) { return this.point(this.sidewalk[Math.floor(rnd() * this.sidewalk.length)]); }
  randomBarSpot(rnd) { return this.point(this.bar[Math.floor(rnd() * this.bar.length)]); }

  // Can you walk straight from a to b? With avoidRoads, stepping onto a road counts as no.
  straight(ax, az, bx, bz, avoidRoads) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2);
    for (let k = 1; k <= n; k++) {
      const c = this.cell(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
      if (!this.free(c) || (avoidRoads && this.cost[c] > 1)) return false;
    }
    return true;
  }

  // Returns a list of points to walk through, or null if there's no way there. `most` is how many cells it may look at.
  path(ax, az, bx, bz, { rushing = false, most = Infinity } = {}) {
    const start = this.nearest(ax, az), goal = this.nearest(bx, bz);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [this.point(goal)];
    const run = ++this.clock.run;
    const { g, from, mark, cost } = this;
    const gi = goal % W, gj = (goal - gi) / W;
    const guess = (c) => {
      const dx = Math.abs((c % W) - gi), dy = Math.abs(Math.floor(c / W) - gj);
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
    };
    // Cells still to look at, best one first: how far each might be, and which one it is
    const far = this.far, which = this.which;
    far.length = which.length = 0;
    const push = (c, f) => {
      let i = far.length;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (far[p] <= f) break;
        far[i] = far[p]; which[i] = which[p];
        i = p;
      }
      far[i] = f; which[i] = c;
    };
    const dropFirst = () => {
      const f = far.pop(), c = which.pop(), n = far.length;
      if (!n) return;
      let i = 0;
      for (;;) {
        let m = 2 * i + 1;
        if (m >= n) break;
        if (m + 1 < n && far[m + 1] < far[m]) m++;
        if (far[m] >= f) break;
        far[i] = far[m]; which[i] = which[m];
        i = m;
      }
      far[i] = f; which[i] = c;
    };
    g[start] = 0; from[start] = -1; mark[start] = run;
    push(start, guess(start));
    let found = false;
    const enough = this.work + most;
    this.gaveUp = false;
    while (far.length) {
      if (this.work > enough) { this.gaveUp = true; break; }
      const f = far[0], c = which[0];
      dropFirst();
      this.work++;
      if (c === goal) { found = true; break; }
      if (f > g[c] + guess(c) + 1e-3) continue; // an older, worse copy
      const i = c % W, j = (c - i) / W;
      for (const [di, dj, len] of DIRS) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const n = b * W + a;
        if (!this.free(n) || (di && dj && (!this.free(j * W + a) || !this.free(b * W + i)))) continue;
        const ng = g[c] + len * (rushing ? 1 : cost[n]);
        if (mark[n] === run && g[n] <= ng) continue;
        mark[n] = run; g[n] = ng; from[n] = c;
        push(n, ng + guess(n));
      }
    }
    if (!found) return null;
    const cells = [];
    for (let c = goal; c !== -1; c = from[c]) cells.push(this.point(c));
    cells.reverse();
    // Cut out the zig-zags.
    const out = [];
    let at = 0;
    while (at < cells.length - 1) {
      let next = at + 1;
      for (let k = Math.min(cells.length - 1, at + 40); k > at + 1; k--) {
        if (this.straight(cells[at].x, cells[at].z, cells[k].x, cells[k].z, !rushing)) { next = k; break; }
      }
      out.push(cells[next]);
      at = next;
    }
    return out;
  }

  // The same, but for any distance: far away places are done in stages, so this only gets you some of the way.
  route(ax, az, bx, bz, o = {}) {
    if (Math.hypot(bx - ax, bz - az) < 55) {
      const path = this.path(ax, az, bx, bz, { ...o, most: MOST });
      if (path || !this.gaveUp) return path;
    }
    for (const reach of [45, 22]) {
      const via = this.toward(ax, az, bx, bz, reach);
      if (!via) return null;
      const path = this.path(ax, az, via.x, via.z, { ...o, most: MOST });
      if (path || !this.gaveUp) return path;
    }
    return null;
  }
}

// A to-do list that always hands you the lowest number first
class Heap {
  constructor() { this.what = []; this.f = []; }
  get size() { return this.f.length; }
  push(w, f) {
    let i = this.f.length;
    while (i > 0) { const p = (i - 1) >> 1; if (this.f[p] <= f) break; this.f[i] = this.f[p]; this.what[i] = this.what[p]; i = p; }
    this.f[i] = f; this.what[i] = w;
  }
  pop() {
    const first = this.what[0], f = this.f.pop(), w = this.what.pop(), n = this.f.length;
    let i = 0;
    if (n) {
      for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && this.f[m + 1] < this.f[m]) m++; if (this.f[m] >= f) break; this.f[i] = this.f[m]; this.what[i] = this.what[m]; i = m; }
      this.f[i] = f; this.what[i] = w;
    }
    return first;
  }
}
