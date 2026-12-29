// Pathfinding: how pedestrians and cops get around without walking into walls.
import { EDGE, isRoad, isCrosswalk, inBar, inStation } from '../shared/city.js';

const CELL = 0.5;
const W = Math.round((EDGE.x * 2) / CELL);
const H = Math.round((EDGE.z * 2) / CELL);
const ROAD_COST = 4;
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export class Nav {
  constructor(solids) {
    this.cost = new Float32Array(W * H); // 0 means blocked
    this.sidewalk = []; // places a pedestrian might want to go
    this.bar = [];
    const pad = 0.3;
    const walls = solids.filter((s) => s.y0 < 1.7 && s.y1 > 0.45);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = this.x(i), z = this.z(j);
        if (walls.some((s) => x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad)) continue;
        const road = isRoad(x, z) && !isCrosswalk(x, z);
        this.cost[j * W + i] = road ? ROAD_COST : 1;
      }
    }
    this.keepReachable();
    for (let c = 0; c < W * H; c++) {
      if (this.cost[c] !== 1) continue;
      const x = this.x(c % W), z = this.z(Math.floor(c / W));
      if (inBar(x, z)) {
        if (x > -6 && z > 11.5) this.bar.push(c);
      } else if (!isRoad(x, z) && !inStation(x, z)) this.sidewalk.push(c);
    }
    this.g = new Float32Array(W * H);
    this.from = new Int32Array(W * H);
    this.mark = new Uint32Array(W * H);
    this.run = 0;
  }

  x(i) { return -EDGE.x + (i + 0.5) * CELL; }
  z(j) { return -EDGE.z + (j + 0.5) * CELL; }

  cell(x, z) {
    const i = Math.min(W - 1, Math.max(0, Math.floor((x + EDGE.x) / CELL)));
    const j = Math.min(H - 1, Math.max(0, Math.floor((z + EDGE.z) / CELL)));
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

  // Closest walkable cell, for when a target is standing on a table.
  nearest(x, z) {
    const c = this.cell(x, z);
    if (this.cost[c]) return c;
    const ci = c % W, cj = (c - ci) / W;
    for (let r = 1; r < 14; r++) {
      let best = -1, bestD = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= W || j >= H || !this.cost[j * W + i]) continue;
        const d = (this.x(i) - x) ** 2 + (this.z(j) - z) ** 2;
        if (d < bestD) { bestD = d; best = j * W + i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  point(c) { return { x: this.x(c % W), z: this.z(Math.floor(c / W)) }; }

  randomSidewalk(rnd) { return this.point(this.sidewalk[Math.floor(rnd() * this.sidewalk.length)]); }
  randomBarSpot(rnd) { return this.point(this.bar[Math.floor(rnd() * this.bar.length)]); }

  // Can you walk straight from a to b? With avoidRoads, stepping onto a road counts as no.
  straight(ax, az, bx, bz, avoidRoads) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2);
    for (let k = 1; k <= n; k++) {
      const c = this.cost[this.cell(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)];
      if (!c || (avoidRoads && c > 1)) return false;
    }
    return true;
  }

  // Returns a list of points to walk through, or null if there's no way there.
  path(ax, az, bx, bz, { rushing = false } = {}) {
    const start = this.nearest(ax, az), goal = this.nearest(bx, bz);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [this.point(goal)];
    const run = ++this.run;
    const { g, from, mark, cost } = this;
    const gi = goal % W, gj = (goal - gi) / W;
    const guess = (c) => {
      const dx = Math.abs((c % W) - gi), dy = Math.abs(Math.floor(c / W) - gj);
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
    };
    const heap = [];
    const push = (c, f) => {
      let i = heap.push([f, c]) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          let m = i;
          const l = 2 * i + 1, r = l + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    g[start] = 0; from[start] = -1; mark[start] = run;
    push(start, guess(start));
    let found = false;
    while (heap.length) {
      const [f, c] = pop();
      if (c === goal) { found = true; break; }
      if (f > g[c] + guess(c) + 1e-3) continue; // an older, worse copy
      const i = c % W, j = (c - i) / W;
      for (const [di, dj, len] of DIRS) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const n = b * W + a;
        if (!cost[n] || (di && dj && (!cost[j * W + a] || !cost[b * W + i]))) continue;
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
}
