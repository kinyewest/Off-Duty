// The renderer: takes a pile of simple shapes and turns them into the picture on screen.
// Everything in the game is one of four shapes (box, cylinder, sphere, soft box), stretched and colored.
import { mat, move, rotX, rotY, rotZ, scale, mul, ortho, invertRigid, rgb } from './math.js';
import { BAR, POLICE, WING } from '../shared/city.js';
import { HOME } from '../shared/home.js';
import { MART, BANK } from '../shared/shops.js';
import { LAUNDRY, ROOMS } from '../shared/town.js';
import { SEWER } from '../shared/sewer.js';
import { skyAt } from './sky.js';
import { MADE, FRONT } from './made.js';
import { paintFaces, SHEET, IRISES } from './faces.js';

// Shader code for "is this spot inside that building?" so street light stays out and lamp light stays in.
const indoors = (b) => `(step(${(b.x0 + 0.28).toFixed(2)}, vPos.x) * step(vPos.x, ${(b.x1 - 0.28).toFixed(2)}) *
    step(${(b.z0 + 0.28).toFixed(2)}, vPos.z) * step(vPos.z, ${(b.z1 - 0.28).toFixed(2)}) * step(vPos.y, ${(b.h + 0.02).toFixed(2)}))`;

const STRIDE = 21; // matrix (16) + color (3) + glow + material
const MAX_LIGHTS = 32;
const SHADOW_HALF = 36;
const SQUARE = 12; // the city gets cut into squares this many meters wide, so the ones nobody can see get skipped
// Small things are too small to see from far away: [up to this size, drawn up to this many meters away]
const SIZES = [[0.45, 60], [1.1, 105], [3.2, 190], [Infinity, Infinity]];

function shapes() {
  const make = () => ({ v: [], i: [] });
  const box = make();
  for (const [n, u, w] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) {
    const at = box.v.length / 6;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      for (let k = 0; k < 3; k++) box.v.push((n[k] + u[k] * a + w[k] * b) / 2);
      box.v.push(...n);
    }
    box.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const cyl = make(), N = 18;
  for (let k = 0; k <= N; k++) {
    const a = (k / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    cyl.v.push(c / 2, -0.5, s / 2, c, 0, s, c / 2, 0.5, s / 2, c, 0, s);
    if (k < N) { const p = k * 2; cyl.i.push(p, p + 1, p + 3, p, p + 3, p + 2); }
  }
  for (const y of [-1, 1]) {
    const at = cyl.v.length / 6;
    cyl.v.push(0, y / 2, 0, 0, y, 0);
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      cyl.v.push(Math.cos(a) / 2, y / 2, Math.sin(a) / 2, 0, y, 0);
      if (k < N) cyl.i.push(at, at + 1 + k + (y > 0 ? 1 : 0), at + 1 + k + (y > 0 ? 0 : 1));
    }
  }
  // e = 1 is a ball; smaller gets boxier with rounded corners.
  const ball = (e, U, V) => {
    const m = make();
    const p = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const a = (i / U) * Math.PI * 2, b = (j / V - 0.5) * Math.PI;
      const cb = Math.cos(b), sb = Math.sin(b), ca = Math.cos(a), sa = Math.sin(a);
      const n = [p(cb, 2 - e) * p(ca, 2 - e), p(sb, 2 - e), p(cb, 2 - e) * p(sa, 2 - e)];
      const l = Math.hypot(...n) || 1;
      m.v.push((p(cb, e) * p(ca, e)) / 2, p(sb, e) / 2, (p(cb, e) * p(sa, e)) / 2, n[0] / l, n[1] / l, n[2] / l);
      if (i < U && j < V) { const q = j * (U + 1) + i; m.i.push(q, q + U + 1, q + U + 2, q, q + U + 2, q + 1); }
    }
    return m;
  };
  // Convert any indexed mesh into crisp flat-shaded low-poly triangles (one face normal per tri)
  const flatShade = (src) => {
    const m = make(), v = src.v, idx = src.i;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 6, b = idx[t + 1] * 6, c = idx[t + 2] * 6;
      const ax = v[a], ay = v[a + 1], az = v[a + 2];
      const bx = v[b], by = v[b + 1], bz = v[b + 2];
      const cx = v[c], cy = v[c + 1], cz = v[c + 2];
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-7) continue;
      nx /= l; ny /= l; nz /= l;
      // Ensure normal agrees with average vertex normal (outward)
      const avg = (v[a + 3] + v[b + 3] + v[c + 3]) * nx + (v[a + 4] + v[b + 4] + v[c + 4]) * ny + (v[a + 5] + v[b + 5] + v[c + 5]) * nz;
      if (avg < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const at = m.v.length / 6;
      m.v.push(ax, ay, az, nx, ny, nz, bx, by, bz, nx, ny, nz, cx, cy, cz, nx, ny, nz);
      m.i.push(at, at + 1, at + 2);
    }
    return m;
  };
  // Build a closed 1x1x1 lofted mesh from cross-section rings [{ y, rx, rz, ox, oz, sq }]
  // Rings go bottom -> top. `sq` is superellipse exponent (2 = circle, >2 = squircle/boxier).
  const loft = (rings, U = 10, flat = false) => {
    const m = make();
    const p = (v, k) => Math.sign(v) * Math.abs(v) ** k;
    const R = rings.length;
    const pt = (j, i) => {
      const r = rings[j], a = ((i + 0.5) / U) * Math.PI * 2, e = 2 / (r.sq || 2);
      return [
        (r.ox || 0) + r.rx * p(Math.cos(a), e),
        r.y,
        (r.oz || 0) + r.rz * p(Math.sin(a), e),
      ];
    };
    const pts = [];
    for (let j = 0; j < R; j++) {
      const row = [];
      for (let i = 0; i <= U; i++) row.push(pt(j, i % U));
      pts.push(row);
    }
    for (let j = 0; j < R; j++) {
      const r = rings[j];
      const pole = r.rx < 1e-4 && r.rz < 1e-4;
      for (let i = 0; i <= U; i++) {
        const cur = pts[j][i];
        let nx = 0, ny = j === 0 ? -1 : 1, nz = 0;
        if (!pole) {
          const im = (i - 1 + U) % U, ip = (i + 1) % U;
          const pu = pts[j][ip], mu = pts[j][im];
          const tux = pu[0] - mu[0], tuy = pu[1] - mu[1], tuz = pu[2] - mu[2];
          const pv = pts[Math.min(R - 1, j + 1)][i], mv = pts[Math.max(0, j - 1)][i];
          const tvx = pv[0] - mv[0], tvy = pv[1] - mv[1], tvz = pv[2] - mv[2];
          nx = tvy * tuz - tvz * tuy;
          ny = tvz * tux - tvx * tuz;
          nz = tvx * tuy - tvy * tux;
          const l = Math.hypot(nx, ny, nz);
          if (l > 1e-6) { nx /= l; ny /= l; nz /= l; }
          else { nx = Math.cos(((i + 0.5) / U) * Math.PI * 2); ny = 0; nz = Math.sin(((i + 0.5) / U) * Math.PI * 2); }
        }
        m.v.push(cur[0], cur[1], cur[2], nx, ny, nz);
        if (i < U && j < R - 1) {
          const q = j * (U + 1) + i;
          m.i.push(q, q + U + 1, q + U + 2, q, q + U + 2, q + 1);
        }
      }
    }
    // Flat caps when end rings are open
    for (const [j, dir] of [[0, -1], [R - 1, 1]]) {
      const r = rings[j];
      if (r.rx < 1e-4 && r.rz < 1e-4) continue;
      const at = m.v.length / 6;
      m.v.push(r.ox || 0, r.y, r.oz || 0, 0, dir, 0);
      for (let i = 0; i <= U; i++) {
        const cur = pts[j][i];
        m.v.push(cur[0], cur[1], cur[2], 0, dir, 0);
        if (i < U) m.i.push(at, at + 1 + i + (dir > 0 ? 1 : 0), at + 1 + i + (dir > 0 ? 0 : 1));
      }
    }
    return flat ? flatShade(m) : m;
  };
  // Torus lying in the XY plane (ring faces -z/+z), fitting inside 1x1x1
  const makeTorus = (tube = 0.14, U = 16, V = 8) => {
    const m = make(), R = 0.5 - tube;
    for (let i = 0; i <= U; i++) {
      const u = (i / U) * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= V; j++) {
        const v = (j / V) * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        const rad = R + tube * cv;
        m.v.push(rad * cu, rad * su, tube * sv, cv * cu, cv * su, sv);
        if (i < U && j < V) {
          const q = i * (V + 1) + j;
          m.i.push(q, q + V + 1, q + V + 2, q, q + V + 2, q + 1);
        }
      }
    }
    return m;
  };
  // Faceted low-poly sphere/puff (for afros, hair buns, foliage, stylized round props)
  const puff = flatShade(ball(1, 9, 5));
  // Dome (flat bottom at -0.5, crisp low-poly hemisphere up to +0.5)
  const dome = loft([
    { y: -0.5, rx: 0.5, rz: 0.5 },
    { y: -0.22, rx: 0.48, rz: 0.48 },
    { y: 0.1, rx: 0.41, rz: 0.41 },
    { y: 0.38, rx: 0.25, rz: 0.25 },
    { y: 0.5, rx: 0, rz: 0 },
  ], 10, true);
  // Cone / frustum (wide bottom, narrow top)
  const cone = loft([
    { y: -0.5, rx: 0.5, rz: 0.5 },
    { y: 0.5, rx: 0.08, rz: 0.08 },
  ], 12, true);
  // Crisp octagonal low-poly limb (tapered, clean facets like Perfect Heist 2 / Schedule I)
  const limb = loft([
    { y: -0.5, rx: 0.31, rz: 0.32, sq: 2.2 },
    { y: -0.15, rx: 0.4, rz: 0.41, sq: 2.3 },
    { y: 0.22, rx: 0.5, rz: 0.49, oz: -0.02, sq: 2.5 },
    { y: 0.5, rx: 0.44, rz: 0.44, sq: 2.4 },
  ], 8, true);
  // Crisp low-poly stylized V-taper torso (broad squared shoulders, flat front chest plane, tapered waist)
  const torso = loft([
    { y: -0.5, rx: 0.36, rz: 0.38, sq: 3.4 },
    { y: -0.18, rx: 0.41, rz: 0.44, oz: -0.01, sq: 3.5 },
    { y: 0.18, rx: 0.5, rz: 0.49, oz: -0.03, sq: 3.6 },
    { y: 0.42, rx: 0.5, rz: 0.44, oz: 0, sq: 3.6 },
    { y: 0.5, rx: 0.34, rz: 0.32, sq: 3.0 },
  ], 8, true);
  // Crisp low-poly hips / pelvis
  const pelvis = loft([
    { y: -0.5, rx: 0.44, rz: 0.43, sq: 3.2 },
    { y: 0.0, rx: 0.5, rz: 0.5, sq: 3.5 },
    { y: 0.5, rx: 0.44, rz: 0.44, sq: 3.4 },
  ], 8, true);
  // Crisp low-poly stylized head (Schedule I / Perfect Heist 2): chiseled jaw, flat face plane, sculpted cranium
  const head = loft([
    { y: -0.5, rx: 0.24, rz: 0.25, oz: -0.04, sq: 2.8 },
    { y: -0.32, rx: 0.41, rz: 0.42, oz: -0.03, sq: 3.2 },
    { y: -0.04, rx: 0.5, rz: 0.48, oz: -0.01, sq: 3.2 },
    { y: 0.28, rx: 0.49, rz: 0.49, oz: 0.01, sq: 2.8 },
    { y: 0.46, rx: 0.35, rz: 0.36, oz: 0.01, sq: 2.4 },
    { y: 0.5, rx: 0.14, rz: 0.15, oz: 0.01, sq: 2.2 },
  ], 8, true);
  // Crisp angular low-poly sneaker/boot facing -z
  const shoe = loft([
    { y: -0.5, rx: 0.49, rz: 0.5, oz: 0, sq: 3.6 },
    { y: -0.14, rx: 0.5, rz: 0.5, oz: -0.01, sq: 3.6 },
    { y: 0.14, rx: 0.44, rz: 0.4, oz: 0.08, sq: 3.0 },
    { y: 0.5, rx: 0.38, rz: 0.26, oz: 0.21, sq: 2.8 },
  ], 8, true);
  // Crisp low-poly stylized hand/fist
  const hand = loft([
    { y: -0.5, rx: 0.38, rz: 0.36, sq: 3.4 },
    { y: 0.05, rx: 0.5, rz: 0.46, sq: 3.6 },
    { y: 0.5, rx: 0.42, rz: 0.4, sq: 3.0 },
  ], 8, true);
  // Crisp low-poly hair cap shell
  const haircap = loft([
    { y: -0.5, rx: 0.49, rz: 0.49, oz: 0.02, sq: 3.0 },
    { y: -0.08, rx: 0.5, rz: 0.5, oz: 0.01, sq: 3.0 },
    { y: 0.28, rx: 0.44, rz: 0.45, sq: 2.8 },
    { y: 0.5, rx: 0.22, rz: 0.24, sq: 2.4 },
  ], 8, true);
  // Crisp octagonal flared police peaked cap crown
  const peaked = loft([
    { y: -0.5, rx: 0.37, rz: 0.38, sq: 2.6 },
    { y: -0.05, rx: 0.41, rz: 0.42, sq: 2.6 },
    { y: 0.3, rx: 0.5, rz: 0.5, oz: -0.04, sq: 3.2 },
    { y: 0.5, rx: 0.44, rz: 0.45, oz: -0.03, sq: 3.0 },
  ], 8, true);
  // Crisp beveled cap visor / bill pointing -z
  const visor = loft([
    { y: -0.5, rx: 0.48, rz: 0.5, oz: 0, sq: 3.0 },
    { y: 0.1, rx: 0.5, rz: 0.5, oz: 0, sq: 3.0 },
    { y: 0.5, rx: 0.42, rz: 0.4, oz: 0.08, sq: 2.6 },
  ], 8, true);
  // Crisp low-poly wedge (for hair spikes, lapels, noses, slopes)
  const wedge = loft([
    { y: -0.5, rx: 0.5, rz: 0.5, sq: 3.6 },
    { y: 0.05, rx: 0.36, rz: 0.46, oz: 0.04, sq: 3.2 },
    { y: 0.5, rx: 0.08, rz: 0.28, oz: 0.1, sq: 2.6 },
  ], 6, true);
  // Straight-sided band with the same cut corners as heads and bodies, so it hugs them (hair, belts, shirt stripes)
  const band = loft([
    { y: -0.5, rx: 0.5, rz: 0.5, sq: 3.4 },
    { y: 0.5, rx: 0.5, rz: 0.5, sq: 3.4 },
  ], 8, true);
  // Curved crescent / half-torus arc in XY plane
  const makeArc = (tube = 0.16, U = 10, V = 6) => {
    const m = make(), R = 0.5 - tube;
    for (let i = 0; i <= U; i++) {
      const u = (i / U) * Math.PI, cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= V; j++) {
        const v = (j / V) * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
        const rad = R + tube * cv;
        m.v.push(rad * cu, rad * su - 0.15, tube * sv, cv * cu, cv * su, sv);
        if (i < U && j < V) {
          const q = i * (V + 1) + j;
          m.i.push(q, q + V + 1, q + V + 2, q, q + V + 2, q + 1);
        }
      }
    }
    return flatShade(m);
  };
  // Beveled / chamfered low-poly box (crisp angled edges for guns, gadgets, boxes, cars)
  const bevel = loft([
    { y: -0.5, rx: 0.43, rz: 0.43, sq: 5 },
    { y: -0.38, rx: 0.5, rz: 0.5, sq: 5 },
    { y: 0.38, rx: 0.5, rz: 0.5, sq: 5 },
    { y: 0.5, rx: 0.43, rz: 0.43, sq: 5 },
  ], 8, true);
  // Tapered low-poly cup / bucket (narrow bottom, wide top)
  const cup = loft([
    { y: -0.5, rx: 0.35, rz: 0.35 },
    { y: 0.5, rx: 0.5, rz: 0.5 },
  ], 10, true);
  // Flat-shaded 6-sided hexagonal prism (barrels, bolts, flashlights, pipes)
  const hex = loft([
    { y: -0.5, rx: 0.5, rz: 0.5 },
    { y: 0.5, rx: 0.5, rz: 0.5 },
  ], 6, true);
  // Flat-shaded low-poly ring / torus: a chunky one (handcuffs, keys, donuts) and a thin one (steering wheels)
  const ring = flatShade(makeTorus(0.15, 12, 6)), hoop = flatShade(makeTorus(0.045, 16, 6));
  // Sloped low-poly car hood / nose (faces -z, gently slopes down toward front)
  const hood = loft([
    { y: -0.5, rx: 0.48, rz: 0.5, sq: 5.5 },
    { y: 0.1, rx: 0.5, rz: 0.5, sq: 5.5 },
    { y: 0.42, rx: 0.46, rz: 0.44, oz: 0.05, sq: 5.0 },
    { y: 0.5, rx: 0.41, rz: 0.36, oz: 0.11, sq: 4.5 },
  ], 8, true);
  // Sloped low-poly car rear trunk / deck (faces -z, tapers toward rear +z)
  const trunk = loft([
    { y: -0.5, rx: 0.48, rz: 0.5, sq: 5.5 },
    { y: 0.15, rx: 0.5, rz: 0.5, sq: 5.5 },
    { y: 0.45, rx: 0.46, rz: 0.45, oz: -0.04, sq: 5.0 },
    { y: 0.5, rx: 0.42, rz: 0.4, oz: -0.07, sq: 4.5 },
  ], 8, true);
  // Beveled low-poly car roof cap
  const roofcap = loft([
    { y: -0.5, rx: 0.5, rz: 0.5, sq: 5.5 },
    { y: 0.15, rx: 0.48, rz: 0.48, sq: 5.0 },
    { y: 0.5, rx: 0.41, rz: 0.43, sq: 4.2 },
  ], 8, true);
  // Chunky beveled low-poly tire (Y-axis cylinder with chamfered tread shoulders)
  const tire = loft([
    { y: -0.5, rx: 0.41, rz: 0.41 },
    { y: -0.36, rx: 0.5, rz: 0.5 },
    { y: 0.36, rx: 0.5, rz: 0.5 },
    { y: 0.5, rx: 0.41, rz: 0.41 },
  ], 12, true);
  // The ones out of a model file, see scripts/model.js. Every triangle is flat
  const made = ([corners, triangles]) => {
    const list = (text, Kind) => new Kind(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
    const at = list(corners, Int16Array), m = make();
    const tri = list(triangles, Uint16Array);
    for (let t = 0; t < tri.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((n) => at[tri[t + k] * 3 + n] / 65534));
      const u = b.map((v, n) => v - a[n]), w = c.map((v, n) => v - a[n]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n);
      if (!l) continue;
      for (const p of [a, b, c]) { m.i.push(m.v.length / 6); m.v.push(...p, ...n.map((v) => v / l)); }
    }
    return m;
  };
  return {
    ...Object.fromEntries(Object.entries(MADE).map(([name, model]) => [name, made(model)])),
    box, cyl, sphere: ball(1, 16, 10), soft: ball(0.42, 20, 12),
    torus: makeTorus(0.14, 16, 8), puff, dome, cone, limb, torso, pelvis, head, shoe, hand, haircap, peaked, visor, wedge,
    band, arc: makeArc(0.16, 10, 6), bevel, cup, hex, ring, hoop, hood, trunk, roofcap, tire,
  };
}

// The six sides of what a camera can see
const sidesOf = (m) => [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].map(([k, s]) => {
  const p = [0, 4, 8, 12].map((c) => m[c + 3] + s * m[c + k]), l = Math.hypot(p[0], p[1], p[2]);
  return p.map((v) => v / l);
});
const ballIn = (sides, x, y, z, r) => sides.every((s) => s[0] * x + s[1] * y + s[2] * z + s[3] > -r);
const boxIn = (sides, b) => sides.every((s) => s[0] * b[s[0] > 0 ? 3 : 0] + s[1] * b[s[1] > 0 ? 4 : 1] + s[2] * b[s[2] > 0 ? 5 : 2] + s[3] > 0);

// A pile of the same shape, each one with its own place, size and color
class Pile {
  constructor() { this.count = 0; this.data = new Float32Array(STRIDE * 64); }
  room(n) {
    let size = this.data.length;
    while (size < (this.count + n) * STRIDE) size *= 2;
    if (size > this.data.length) { const d = new Float32Array(size); d.set(this.data); this.data = d; }
  }
  add(m, c, glow, material) {
    this.room(1);
    let at = this.count * STRIDE;
    this.data.set(m, at); at += 16;
    this.data[at] = c[0]; this.data[at + 1] = c[1]; this.data[at + 2] = c[2]; this.data[at + 3] = glow; this.data[at + 4] = material;
    this.count++;
  }
  // Copy some out of another pile
  take(other, from, to) {
    this.room(to - from);
    this.data.set(other.data.subarray(from * STRIDE, to * STRIDE), this.count * STRIDE);
    this.count += to - from;
  }
}

// One that the graphics card can draw in one go
class Batch extends Pile {
  constructor(gl, mesh) {
    super();
    this.gl = gl;
    this.size = mesh.i.length;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), gl.STATIC_DRAW);
    for (const [loc, off] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 24, off); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.i), gl.STATIC_DRAW);
    this.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    for (const [loc, n, off] of [[2, 4, 0], [3, 4, 4], [4, 4, 8], [5, 4, 12], [6, 4, 16], [7, 1, 20]]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
  }
  upload() {
    if (!this.count) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buf);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.data.subarray(0, this.count * STRIDE), this.gl.DYNAMIC_DRAW);
  }
  draw() {
    if (!this.count) return;
    this.gl.bindVertexArray(this.vao);
    this.gl.drawElementsInstanced(this.gl.TRIANGLES, this.size, this.gl.UNSIGNED_SHORT, 0, this.count);
  }
}

const VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
layout(location=6) in vec4 aCol; layout(location=7) in float aMat;
uniform mat4 uVP; uniform mat4 uSunVP;
out vec3 vPos; out vec3 vNor; out vec4 vCol; flat out float vMat; out vec3 vSh;
#ifdef FACE
out vec3 vFace; flat out vec3 vHair;
#endif
invariant gl_Position;
void main() {
#ifdef FACE
  vFace = vec3((aPos.xy - vec2(${FRONT[0]}, ${FRONT[1]})) / vec2(${FRONT[2]}, ${FRONT[3]}), aPos.z);
  vHair = vec3(floor(aCol.a / 1024.0), mod(floor(aCol.a / 32.0), 32.0), mod(aCol.a, 32.0)) / 31.0;
#endif
  mat4 M = mat4(m0, m1, m2, m3);
  vec4 w = M * vec4(aPos, 1.0);
  vec3 s = vec3(dot(m0.xyz, m0.xyz), dot(m1.xyz, m1.xyz), dot(m2.xyz, m2.xyz));
  vNor = mat3(M) * (aNor / max(s, vec3(1e-8)));
  vPos = w.xyz; vCol = aCol; vMat = aMat;
  vec3 n = normalize(vNor);
  vSh = (uSunVP * vec4(w.xyz + n * 0.05, 1.0)).xyz * 0.5 + 0.5;
  gl_Position = uVP * w;
}`;

const SKY = `
uniform vec3 uSun, uLow, uMid, uTop, uGlow;
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(mix(uLow, uMid, smoothstep(0.0, 0.22, h)), uTop, smoothstep(0.15, 0.75, h));
  float s = max(dot(d, uSun), 0.0);
  return c + uGlow * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.3);
}
vec3 finish(vec3 c) {
  c *= 1.25;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}`;

const FRAG = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos; in vec3 vNor; in vec4 vCol; flat in float vMat; in vec3 vSh;
#ifdef FACE
in vec3 vFace; flat in vec3 vHair;
uniform sampler2D uPaint, uTint;
#endif
uniform vec3 uEye; uniform int uLights; uniform vec4 uLPos[${MAX_LIGHTS}]; uniform vec4 uLCol[${MAX_LIGHTS}];
uniform sampler2DShadow uShadow; uniform float uShadowOn;
uniform vec3 uLight, uUp, uDown; uniform float uLamps, uTime; // see sky.js
out vec4 color;
${SKY}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float grid(vec2 p, float w) { // 1 on the lines, fading out when too far away to draw cleanly
  vec2 f = fwidth(p), d = abs(fract(p - 0.5) - 0.5);
  vec2 l = 1.0 - smoothstep(vec2(w), vec2(w) + f * 1.2, d);
  return max(l.x, l.y) * clamp(1.4 - max(f.x, f.y) * 2.2, 0.0, 1.0);
}
#ifdef FACE
vec2 onSheet(float i, vec2 p) { return (vec2(mod(i, ${SHEET}.0), floor(i / ${SHEET}.0)) + vec2(p.x, 1.0 - p.y)) / vec2(${SHEET}.0, 4.0); }
// Paints a face on the flat front of a head, see faces.js
vec3 withFace(vec3 skin) {
  vec2 p = clamp(vFace.xy, 0.004, 0.996);
  float code = vMat - 16.0;
  vec2 eyes = onSheet(mod(code, 32.0), p), mouth = onSheet(mod(floor(code / 32.0), 32.0), p), beard = onSheet(mod(floor(code / 1024.0), 32.0), p);
  vec4 a = texture(uPaint, eyes), b = texture(uPaint, mouth);
  vec2 t = texture(uTint, eyes).rg, h = texture(uTint, beard).rg;
  if (vFace.z > ${(FRONT[4] + 0.02).toFixed(4)} || vFace.x < 0.0 || vFace.x > 1.0 || vFace.y < 0.0 || vFace.y > 1.0) return skin;
  float i = floor(code / 32768.0);
  vec3 iris = ${IRISES.map((c, k) => `${k < IRISES.length - 1 ? `i < ${k}.5 ? ` : ''}vec3(${rgb(c).map((v) => v.toFixed(3))})`).join(' : ')};
  skin = mix(skin, pow(vHair, vec3(2.2)), max(t.r, h.r));
  skin = mix(skin, pow(b.rgb / max(b.a, 0.001), vec3(2.2)), b.a);
  skin = mix(skin, pow(a.rgb / max(a.a, 0.001), vec3(2.2)), a.a);
  return mix(skin, pow(iris, vec3(2.2)), t.g);
}
#endif
float between(float v, float a, float b, float w) { return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }
void main() {
  if (vMat > 5.5 && vMat < 6.5) { // a window with nothing but sky behind it
    vec3 d = normalize(vPos - uEye);
    color = vec4(finish(sky(normalize(vec3(d.x, max(d.y, 0.02), d.z)))), 1.0);
    return;
  }
  vec3 n = normalize(vNor), a = abs(n);
  vec3 base = pow(vCol.rgb, vec3(2.2));
  float glow = vCol.a, glass = 0.0;
  vec2 uv = a.y > 0.6 ? vPos.xz : a.x > a.z ? vPos.zy : vPos.xy;
#ifdef FACE
  base = withFace(base); glow = 0.0;
#else
  if (vMat > 0.5 && vMat < 1.5) {
    vec2 b = uv / vec2(0.44, 0.17);
    b.x += 0.5 * mod(floor(b.y), 2.0);
    float far = clamp(1.4 - max(fwidth(b.x), fwidth(b.y)) * 2.0, 0.0, 1.0);
    base *= mix(1.0, 0.82 + 0.34 * hash(floor(b)), far);
    base = mix(base, base * 0.5 + 0.03, grid(b, 0.04) * 0.75);
  } else if (vMat > 1.5 && vMat < 2.5) {
    base *= 0.82 + 0.24 * noise(uv * 1.1) + 0.14 * noise(uv * 9.0);
  } else if (vMat > 2.5 && vMat < 3.5) {
    vec2 b = a.y > 0.6 ? uv.yx : uv;
    float row = floor(b.y / 0.19);
    base *= 0.8 + 0.25 * hash(vec2(row, 3.0)) + 0.16 * noise(vec2(b.x * 2.0 + row * 7.0, b.y * 26.0));
    base *= 1.0 - 0.45 * grid(vec2(0.5, b.y / 0.19), 0.03);
  } else if (vMat > 7.5) { // water
    vec2 q = vPos.xz * 0.55; float t = uTime * 0.35, near = 1.0 / (1.0 + length(uEye - vPos) * 0.03);
    vec2 bump = vec2(noise(q + t) - noise(q * 1.7 - t * 1.3), noise(q.yx - t * 0.8) - noise(q.yx * 1.9 + t));
    if (a.y > 0.5) n = normalize(vec3(bump.x * 0.16 * near, 1.0, bump.y * 0.16 * near));
    base *= 0.75 + 0.5 * noise(q * 0.6 + t * 0.4);
    glass = 1.0; glow = 0.0;
  } else if (vMat > 6.5) { // a wall full of windows. The glow says which kind of building it is
    float kind = glow; glow = 0.0;
    base *= 0.9 + 0.16 * noise(uv * 1.3);
    if (a.y < 0.5) {
      vec2 cell = vec2(uv.x, uv.y - 4.5) / 3.0, f = fract(cell), w = fwidth(cell) * 0.6, id = floor(cell);
      float side = floor((a.x > a.z ? vPos.x : vPos.z) * 0.5 + 0.25) + 17.0 * step(0.5, a.x);
      float pane = kind < 0.2 ? between(f.x, 0.27, 0.73, w.x) * between(f.y, 0.24, 0.78, w.y) : kind < 0.6 ? between(f.y, 0.26, 0.86, w.y) : between(f.y, 0.05, 0.97, w.y) * between(f.x, 0.02, 0.98, w.x);
      float bar = kind < 0.2 ? max(1.0 - smoothstep(0.014, 0.014 + w.x * 1.5, abs(f.x - 0.5)), 1.0 - smoothstep(0.014, 0.014 + w.y * 1.5, abs(f.y - 0.52))) : 1.0 - smoothstep(0.02, 0.02 + w.x * 1.5, 0.5 - abs(f.x - 0.5));
      pane *= 1.0 - bar * clamp(1.0 - max(w.x, w.y) * 4.0, 0.0, 1.0);
      if (kind < 0.2) base = mix(base, base * 1.35, between(f.x, 0.23, 0.77, w.x) * between(f.y, 0.17, 0.24, w.y)); // window sills
      float h = hash(id + side), lit = step(kind < 0.2 ? 0.52 : 0.62, h);
      vec3 room = mix(vec3(1.0, 0.62, 0.26), vec3(0.8, 0.88, 1.0), step(0.86, fract(h * 37.0)) + (kind < 0.2 ? 0.0 : 0.35)) * (0.35 + 0.5 * fract(h * 91.0));
      vec3 dark = mix(vec3(0.03, 0.045, 0.075), base * 0.25, kind > 0.6 ? 0.6 : 0.2);
      base = mix(base, mix(dark, room, lit * uLamps), pane);
      glow = pane * lit * uLamps * 0.42;
      glass = pane;
    }
  } else if (vMat > 4.5) { // only lights up after dark
    glass = step(a.y, 0.5);
    if (glass > 0.5 && vPos.y < 2.75) { // shop windows have shelves and boxes and who knows what behind them
      float n1 = hash(vec2(floor(uv.x / 0.62), 3.0)), n2 = hash(vec2(floor(uv.x / 0.34), 9.0));
      float stuff = max(step(uv.y, 0.95 + 0.75 * n1) * step(0.35, n1), step(uv.y, 1.1 + 0.2 * n2) * step(0.2, n2));
      base *= mix(1.0, 0.3 + 0.18 * n2, stuff) * (0.45 + 0.42 * smoothstep(0.6, 2.7, uv.y));
      base *= 1.0 - 0.85 * grid(vec2(uv.x / 1.9, 0.5), 0.02);
    }
    base = mix(vec3(0.03, 0.045, 0.075), base, uLamps);
    glow *= uLamps;
  } else if (vMat > 3.5) {
    base *= 0.88 + 0.16 * noise(uv * 2.3) + 0.08 * hash(floor(uv / 1.5));
    base *= 1.0 - 0.32 * grid(uv / 1.5, 0.012);
  }
#endif
  float in1 = ${[BAR, POLICE, { ...WING, z0: 0.4 }, HOME, MART, BANK, LAUNDRY, ROOMS, SEWER].map(indoors).reduce((a, b) => `max(${a}, ${b})`)};

  float sun = max(dot(n, uSun), 0.0);
  if (uShadowOn > 0.5 && sun > 0.0) {
    vec2 e = abs(vSh.xy - 0.5);
    if (max(e.x, e.y) < 0.49 && vSh.z < 1.0) {
      float s = 0.0, t = 1.0 / float(textureSize(uShadow, 0).x);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture(uShadow, vec3(vSh.xy + vec2(x, y) * t * 1.3, vSh.z - 0.0012));
      sun *= mix(s / 9.0, 1.0, smoothstep(0.42, 0.49, max(e.x, e.y)));
    }
  } else if (in1 > 0.5) sun = 0.0;
  vec3 outAmb = mix(uDown, uUp, n.y * 0.5 + 0.5);
  vec3 inAmb = mix(vec3(0.14, 0.09, 0.07), vec3(0.20, 0.14, 0.12), n.y * 0.5 + 0.5);
  vec3 light = mix(outAmb, inAmb, in1) + uLight * sun;
  for (int i = 0; i < uLights; i++) {
    bool inside = uLCol[i].w > 0.5;
    float share = uLCol[i].w > 1.5 ? 1.0 : inside ? mix(0.12, 1.0, in1) : 1.0 - in1;
    if (share <= 0.0) continue;
    vec3 d = uLPos[i].xyz - vPos;
    float r = length(d) / uLPos[i].w;
    if (r >= 1.0) continue;
    float fall = (1.0 - r * r); fall *= fall;
    light += uLCol[i].rgb * fall * share * (0.2 + 0.8 * max(dot(n, normalize(d)), 0.0));
  }
  vec3 view = normalize(uEye - vPos);
  vec3 c = base * light + base * glow * 1.8;
  // Glass reflects a bit of sky, and there is none in the sewer
  if (vPos.x > ${SEWER.x0.toFixed(1)}) glass = 0.0;
  if (glass > 0.02) { vec3 r = reflect(-view, n); r.y = abs(r.y) + 0.12; c += glass * sky(normalize(r)) * (0.16 + 0.6 * pow(1.0 - max(dot(n, view), 0.0), 3.0)); }
  c += uUp * 0.2 * pow(1.0 - max(dot(n, view), 0.0), 3.0) * (1.0 - in1);
  float dist = length(uEye - vPos);
  float fog = max((1.0 - exp(-pow(dist / 185.0, 1.7))) * 0.85, smoothstep(260.0, 430.0, dist));
  c = mix(c, sky(normalize(vec3(-view.x, max(-view.y, 0.02), -view.z))), fog * (1.0 - in1));
  color = vec4(finish(c), 1.0);
}`;

const SIGN_VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; uniform mat4 uVP; out vec2 vUv;
void main() { vUv = aUv; gl_Position = uVP * vec4(aPos, 1.0); }`;
const SIGN_FRAG = `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uTex; uniform float uGlow, uFade; out vec4 color;
void main() { vec4 t = texture(uTex, vUv); if (t.a < 0.02) discard; color = vec4(min(t.rgb * uGlow, 1.0), t.a * uFade); }`;
const SKY_VERT = `#version 300 es
uniform mat4 uCam; uniform vec3 uTan; out vec3 vDir;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vDir = mat3(uCam) * vec3((p.x + uTan.z) * uTan.x, p.y * uTan.y, -1.0); gl_Position = vec4(p, 0.99999, 1.0);
}`;
const SKY_FRAG = `#version 300 es
precision highp float; in vec3 vDir; out vec4 color; uniform float uStars, uMoon; ${SKY}
void main() {
  vec3 d = normalize(vDir); vec3 c = sky(d);
  vec3 g = floor(d * 230.0); float h = fract(sin(dot(g, vec3(12.99, 78.23, 37.72))) * 43758.5453);
  c += vec3(0.85, 0.9, 1.0) * step(0.9986, h) * fract(h * 7919.0) * smoothstep(0.08, 0.5, d.y) * uStars;
  // The moon, with a bite out of it
  float disc = smoothstep(0.99925, 0.99945, dot(d, uSun)), bite = smoothstep(0.9989, 0.9993, dot(d, normalize(uSun + vec3(0.022, 0.012, 0.0))));
  c = mix(c, vec3(0.95, 0.95, 0.86), disc * (1.0 - bite * 0.93) * uMoon);
  c += vec3(1.0, 0.8, 0.5) * disc * (1.0 - uMoon) * 1.5;
  color = vec4(finish(c), 1.0);
}`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This PC could not start 3D graphics (WebGL 2).');
    this.quality = 'high';
    this.sky = skyAt(18.3 * 60);
    this.main = this.program(VERT, FRAG);
    // Heads get the same light as everything else, plus a face. On their own, so the rest of the city doesn't get slower.
    const withFace = (code) => code.replace('\n', '\n#define FACE\n');
    this.heads = this.program(withFace(VERT), withFace(FRAG));
    this.signs = this.program(SIGN_VERT, SIGN_FRAG);
    this.skyP = this.program(SKY_VERT, SKY_FRAG);
    const meshes = shapes();
    const set = () => Object.fromEntries(Object.entries(meshes).map(([k, m]) => [k, new Batch(gl, m)]));
    this.moving = set(); this.hands = set();
    this.target = this.moving;
    // The whole city, the squares it's cut into, and the bits of it that you see and that make a shadow right now
    this.still = Object.fromEntries(Object.keys(meshes).map((k) => [k, new Pile()]));
    this.squares = [];
    this.seen = { set: set() }; this.shade = { set: set() };
    // Faces stay on the graphics card's second and third shelf, so nothing else ever has to make room
    const { paint, tint } = paintFaces();
    gl.useProgram(this.heads.p);
    [paint, tint].forEach((sheet, i) => {
      gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4);
      gl.uniform1i(this.heads.u[i ? 'uTint' : 'uPaint'], i + 1);
    });
    gl.activeTexture(gl.TEXTURE0);
    this.flashes = [];
    this.signList = [];
    this.emptyVao = gl.createVertexArray();
    this.shadowSize = 2048;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  // Load the parts of the city that never move.
  setCity(city) {
    const gl = this.gl, squares = new Map();
    for (const v of city.visuals) {
      const r = Math.hypot(v.sx, v.sy, v.sz) / 2, half = v.rot ? [r, r, r] : [v.sx / 2, v.sy / 2, v.sz / 2];
      const size = SIZES.findIndex(([most]) => r <= most), wide = size < 2 ? SQUARE : SQUARE * 2;
      const key = Math.max(...half) > SQUARE ? v : `${size},${Math.floor(v.x / wide)},${Math.floor(v.z / wide)}`; // the biggest things are a square of their own
      if (!squares.has(key)) squares.set(key, { far: SIZES[size][1], box: [1, 1, 1, -1, -1, -1].map((s) => s * Infinity), list: [] });
      const { box, list } = squares.get(key);
      [v.x, v.y, v.z].forEach((c, i) => { box[i] = Math.min(box[i], c - half[i]); box[i + 3] = Math.max(box[i + 3], c + half[i]); });
      list.push(v);
    }
    this.squares = [...squares.values()].map(({ far, box, list }) => {
      const parts = {};
      for (const v of list) {
        const m = move(mat(), v.x, v.y, v.z), pile = this.still[v.shape];
        if (v.rot) { rotX(m, v.rot[0]); rotY(m, v.rot[1]); rotZ(m, v.rot[2]); }
        parts[v.shape] ||= [pile.count];
        pile.add(scale(m, v.sx, v.sy, v.sz), v.color, v.glow, v.mat);
        parts[v.shape][1] = pile.count;
      }
      return { far, box, parts: Object.entries(parts) };
    });
    this.lights = city.lights;
    const drawn = new Map(); // signs that say the same thing share a picture
    const right = { s: [1, 0], n: [-1, 0], e: [0, -1], w: [0, 1] };
    for (const s of city.signs) {
      const tall = !s.small ? 128 : s.h < 0.6 ? 64 : 96, look = [s.text, s.color, tall, (s.w / s.h).toFixed(2)].join('|');
      const paint = () => {
      const c = document.createElement('canvas');
      c.height = tall; c.width = Math.min(2048, Math.round((tall * s.w) / s.h));
      const g = c.getContext('2d');
      let size = Math.round(tall * 0.78);
      do { g.font = `900 ${size}px "Arial Black", Impact, sans-serif`; size -= 4; } while (g.measureText(s.text).width > c.width * 0.96 && size > 12);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.color;
      g.fillText(s.text, c.width / 2, tall * 0.53);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
      };
      if (!drawn.has(look)) drawn.set(look, paint());
      const tex = drawn.get(look), [rx, rz] = right[s.face], v = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        v.push(s.x + (rx * a * s.w) / 2, s.y + (b * s.h) / 2, s.z + (rz * a * s.w) / 2, (a + 1) / 2, (1 - b) / 2);
      }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      gl.bindVertexArray(null);
      // There's a wall behind every sign, so nobody can see the back. And you can't read a price tag from across town.
      this.signList.push({ tex, vao, glow: s.glow || 1, x: s.x, y: s.y, z: s.z, out: [-rz, rx], r: Math.hypot(s.w, s.h) / 2, far: s.h * 260 });
    }
  }

  // Say where you're looking from before you add things, and ask sees() what's worth adding
  look(camera, projection) { this.sides = sidesOf(mul(projection, invertRigid(camera))); }
  // Is any of this ball in view? Or, for something that's `tall`, its shadow?
  sees(x, y, z, r, tall = 0) {
    if (!this.sides || ballIn(this.sides, x, y, z, r)) return true;
    if (!tall || this.quality !== 'high') return false;
    const [sx, sy, sz] = this.sky.sun, end = Math.min(16, tall / Math.max(0.05, sy)) + r;
    for (let d = r; d < end; d += r) if (ballIn(this.sides, x - sx * d, y - sy * d, z - sz * d, r)) return true;
    return false;
  }

  // Pile up the squares of the city that are in view. If nothing changed, it's still the pile from the last frame.
  gather(pile, sides, eye) {
    const close = (s) => { const b = s.box, dx = Math.max(b[0] - eye[0], 0, eye[0] - b[3]), dz = Math.max(b[2] - eye[2], 0, eye[2] - b[5]); return dx * dx + dz * dz < s.far * s.far; };
    const squares = this.squares.filter((s) => close(s) && boxIn(sides, s.box)), old = pile.squares;
    if (old && old.length === squares.length && squares.every((s, i) => s === old[i])) return;
    pile.squares = squares;
    for (const b of Object.values(pile.set)) b.count = 0;
    for (const s of squares) for (const [shape, [from, to]] of s.parts) pile.set[shape].take(this.still[shape], from, to);
    for (const b of Object.values(pile.set)) b.upload();
  }

  begin() {
    for (const s of [this.moving, this.hands]) for (const b of Object.values(s)) b.count = 0;
    this.target = this.moving;
    this.flashes.length = 0;
  }

  add(shape, m, color, glow = 0, material = 0) { this.target[shape].add(m, rgb(color), glow, material); }
  // A quick burst of light, like a gunshot.
  flash(x, y, z, color, radius) { this.flashes.push({ x, y, z, color, radius, power: 1, any: true }); }

  // camera: where the eye is and which way it's turned, as a matrix.
  draw({ camera, projection, handProjection }) {
    const gl = this.gl, c = this.canvas;
    const ratio = this.quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 0.7;
    const w = Math.max(1, Math.round(c.clientWidth * ratio)), h = Math.max(1, Math.round(c.clientHeight * ratio));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const eye = [camera[12], camera[13], camera[14]];
    for (const s of [this.moving, this.hands]) for (const b of Object.values(s)) b.upload();
    const viewM = invertRigid(camera), vp = mul(projection, viewM), sides = sidesOf(vp);
    this.gather(this.seen, sides, eye);

    // Where the sun is looking from. Snapped to whole shadow pixels so edges don't crawl.
    const { sky } = this, [sx, sy, sz] = sky.sun;
    const yaw = Math.atan2(sx, sz), pitch = -Math.asin(sy);
    const sunCam = rotX(rotY(mat(), yaw), pitch);
    const rot = invertRigid(sunCam), texel = (SHADOW_HALF * 2) / this.shadowSize;
    const cx = eye[0] - camera[8] * 14, cz = eye[2] - camera[10] * 14;
    const lx = Math.round((rot[0] * cx + rot[8] * cz) / texel) * texel;
    const ly = Math.round((rot[1] * cx + rot[9] * cz) / texel) * texel;
    const lz = rot[2] * cx + rot[10] * cz;
    rot[12] = -lx; rot[13] = -ly; rot[14] = -lz - 60;
    const sunVP = mul(ortho(SHADOW_HALF, 1, 130), rot);
    const shadows = this.quality === 'high';

    const { p, u } = this.main;
    gl.useProgram(p);
    const paint = (u) => { for (const [name, v] of [['uSun', sky.sun], ['uLow', sky.low], ['uMid', sky.mid], ['uTop', sky.top], ['uGlow', sky.glow]]) gl.uniform3fv(u[name], v); };
    gl.activeTexture(gl.TEXTURE0);
    if (shadows) {
      this.gather(this.shade, sidesOf(sunVP), eye);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      gl.uniformMatrix4fv(u.uVP, false, sunVP);
      gl.uniform1i(u.uLights, 0);
      gl.colorMask(false, false, false, false);
      for (const s of [this.shade.set, this.moving]) for (const b of Object.values(s)) b.draw();
      gl.colorMask(true, true, true, true);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);

    // Only lights that reach something you can see, or your own hands
    const reaches = (l) => ballIn(sides, l.x, l.y, l.z, l.radius) || Math.hypot(l.x - eye[0], l.y - eye[1], l.z - eye[2]) < l.radius + 1;
    const near = [...this.flashes.filter(reaches), ...this.lights
      .filter((l) => (l.inside || sky.lamps > 0.02) && reaches(l))
      .map((l) => ({ ...l, d: Math.hypot(l.x - eye[0], l.z - eye[2]) })).sort((a, b) => a.d - b.d)].slice(0, MAX_LIGHTS);
    const lp = new Float32Array(MAX_LIGHTS * 4), lc = new Float32Array(MAX_LIGHTS * 4);
    near.forEach((l, i) => {
      lp.set([l.x, l.y, l.z, l.radius], i * 4);
      const power = l.power * (l.any || l.inside ? 1 : sky.lamps);
      lc.set([l.color[0] * power, l.color[1] * power, l.color[2] * power, l.any ? 2 : l.inside ? 1 : 0], i * 4);
    });
    const time = (performance.now() / 1000) % 3600;
    for (const { p, u } of [this.heads, this.main]) {
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uSunVP, false, sunVP);
      paint(u);
      gl.uniform3fv(u.uLight, sky.light); gl.uniform3fv(u.uUp, sky.up); gl.uniform3fv(u.uDown, sky.down);
      gl.uniform1f(u.uLamps, sky.lamps); if (u.uTime) gl.uniform1f(u.uTime, time);
      gl.uniform3fv(u.uEye, eye);
      gl.uniform1i(u.uShadow, 0); gl.uniform1f(u.uShadowOn, shadows ? 1 : 0);
      gl.uniform1i(u.uLights, near.length); gl.uniform4fv(u.uLPos, lp); gl.uniform4fv(u.uLCol, lc);
    }
    // Twice: first only how far away everything is, so the slow part (light and color) skips whatever is behind something else
    for (const paint of [false, true]) {
      gl.colorMask(paint, paint, paint, paint);
      for (const s of [this.seen.set, this.moving]) for (const b of Object.values(s)) if (!paint || b !== this.moving.phead) b.draw();
    }
    gl.useProgram(this.heads.p);
    this.moving.phead.draw();

    gl.useProgram(this.skyP.p);
    gl.uniformMatrix4fv(this.skyP.u.uCam, false, camera);
    gl.uniform3f(this.skyP.u.uTan, 1 / projection[0], 1 / projection[5], projection[8]);
    paint(this.skyP.u);
    gl.uniform1f(this.skyP.u.uStars, sky.stars);
    gl.uniform1f(this.skyP.u.uMoon, sky.moon);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(this.signs.p);
    gl.uniformMatrix4fv(this.signs.u.uVP, false, vp);
    gl.uniform1i(this.signs.u.uTex, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const s of this.signList) {
      const dx = eye[0] - s.x, dz = eye[2] - s.z;
      if (dx * s.out[0] + dz * s.out[1] <= 0 || Math.hypot(dx, dz) > s.far || !ballIn(sides, s.x, s.y, s.z, s.r)) continue;
      const d = Math.hypot(dx, dz);
      gl.uniform1f(this.signs.u.uGlow, s.glow);
      gl.uniform1f(this.signs.u.uFade, Math.exp(-((d / 185) ** 1.7)) * Math.min(1, (s.far - d) / 8)); // the haze gets them too
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.bindVertexArray(s.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // Your own hands go on top so they never poke through walls.
    if (handProjection) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(p);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.uniformMatrix4fv(u.uVP, false, mul(handProjection, viewM));
      for (const b of Object.values(this.hands)) b.draw();
    }
    gl.bindVertexArray(null);
    return vp;
  }
}
