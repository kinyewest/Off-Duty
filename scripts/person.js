// Cuts the default person (models/person.glb) into the parts that move. Everybody in town is made of these, see
// client/models.js. The model looks along +z with its arms and legs out. The parts look along -z, like the rest of
// the game, are in meters, and hang straight down from the joint they turn around.
const TALL = 1.82;
// Where the joints are in the model, on the side that ends up on the right
const SHOULDER = [-0.125, 0.25, -0.006], ELBOW = [-0.235, 0.15, -0.008], WRIST = [-0.352, 0.062, 0.004];
const HIP = [-0.056, -0.045, 0], KNEE = [-0.085, -0.255, -0.02], ANKLE = [-0.11, -0.44, -0.034];
const FACE = { x: 0.049, low: 0.346, high: 0.456, z: 0.081 }, HEAD = [0, 0.42, 0.012]; // the flat front of the head, and its middle
// The same in meters, the way the game sees it: left, bottom, width, height, front
export const FRONT = [-FACE.x * TALL, (FACE.low - HEAD[1]) * TALL, FACE.x * 2 * TALL, (FACE.high - FACE.low) * TALL, -(FACE.z - HEAD[2]) * TALL];

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

// Which edges belong to the same hole
function loops(edges) {
  const at = new Map(), out = [], key = (p) => p.map((v) => Math.round(v * 1e5)).join();
  for (const e of edges) for (const p of e) at.set(key(p), [...(at.get(key(p)) || []), e]);
  const left = new Set(edges);
  for (const first of edges) {
    if (!left.delete(first)) continue;
    const loop = [first];
    for (const e of loop) for (const p of e) for (const next of at.get(key(p))) if (left.delete(next)) loop.push(next);
    out.push(loop);
  }
  return out;
}

// Keep what's on the side of the plane that `n` points to, and close the hole
function slice(triangles, at, n) {
  const kept = [], edge = [], far = (p) => dot(sub(p, at), n);
  for (const t of triangles) {
    const d = t.map(far), out = [], cut = [];
    for (let k = 0; k < 3; k++) {
      const a = t[k], b = t[(k + 1) % 3], da = d[k], db = d[(k + 1) % 3];
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const p = a.map((v, i) => v + ((b[i] - v) * da) / (da - db)); out.push(p); cut.push(p); }
    }
    for (let k = 2; k < out.length; k++) kept.push([out[0], out[k - 1], out[k]]);
    if (cut.length === 2) edge.push(cut);
  }
  for (const loop of loops(edge)) {
    const all = loop.flat(), mid = [0, 1, 2].map((i) => all.reduce((s, p) => s + p[i], 0) / all.length);
    for (const [a, b] of loop) kept.push(dot(cross(sub(a, mid), sub(b, mid)), n) < 0 ? [mid, a, b] : [mid, b, a]);
  }
  return kept;
}

export function cutPerson({ corners, triangles }) {
  const at = (i) => corners.slice(i * 3, i * 3 + 3);
  let all = [];
  for (let i = 0; i < triangles.length; i += 3) all.push([at(triangles[i]), at(triangles[i + 1]), at(triangles[i + 2])]);
  // Two loose bits inside the shoes
  all = all.filter((t) => !t.every((p) => p[1] > -0.4565 && p[1] < -0.4535));
  // Faces get painted on, so the front has to be really flat
  const flat = ([x, y, z]) => (y < 0.335 || y > 0.475 || z < 0.03 ? [x, y, z] : z > 0.055 ? [x * 1.25, y, FACE.z] : [x * 1.14, y, z]);

  const part = (planes, turn, triangles = all) => {
    for (const [p, n] of planes) triangles = slice(triangles, p, unit(n));
    return triangles.map((t) => t.map(turn));
  };
  const still = (o, k = [1, 1, 1]) => (p) => [-(p[0] - o[0]) * TALL * k[0], (p[1] - o[1]) * TALL * k[1], -(p[2] - o[2]) * TALL * k[2]];
  // Turn a bone so it hangs straight down, and stretch it to the length the game wants
  const hang = (from, to, long) => {
    const down = unit(sub(to, from)), side = unit(cross(down, [0, 0, 1])), front = cross(side, down), k = long / (Math.hypot(...sub(to, from)) * TALL);
    return (p) => { const d = sub(p, from); return [dot(d, side) * TALL * Math.sign(-side[0]), -dot(d, down) * TALL * k, -dot(d, front) * TALL * Math.sign(front[2])]; };
  };
  const along = (a, b) => sub(b, a), back = (a, b) => sub(a, b), on = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // First everything that's too high or low, so there's only one hole to close at a time
  const arm = [[[0, -0.03, 0], [0, 1, 0]], [[-0.112, 0, 0], [-1, 0, 0]]], leg = [[[0, -0.045, 0], [0, -1, 0]], [[0, 0, 0], [-1, 0, 0]]];
  return {
    // Around the middle of the head
    phead: part([[[0, 0.342, 0], [0, 1, 0]]], still(HEAD), all.map((t) => t.map(flat))),
    // From the hips up
    ptorso: part([[[0, -0.004, 0], [0, 1, 0]], [[0, 0.322, 0], [0, -1, 0]], [[-0.114, 0, 0], [1, 0, 0]], [[0.114, 0, 0], [-1, 0, 0]]], still([0, -0.022, 0])),
    ppelvis: part([[[0, -0.095, 0], [0, 1, 0]], [[0, 0.004, 0], [0, -1, 0]]], still([0, -0.022, 0]), all.filter((t) => t.every((p) => Math.abs(p[0]) < 0.14))),
    // From the shoulder, the elbow and the wrist
    pupper: part([...arm, [on(SHOULDER, ELBOW, 1.05), back(SHOULDER, ELBOW)]], hang(SHOULDER, ELBOW, 0.27)),
    plower: part([...arm, [on(ELBOW, WRIST, -0.04), along(ELBOW, WRIST)], [on(ELBOW, WRIST, 1.02), back(ELBOW, WRIST)]], hang(ELBOW, WRIST, 0.235)),
    phand: part([...arm, [WRIST, along(ELBOW, WRIST)]], hang(WRIST, on(ELBOW, WRIST, 2), 0.27)),
    // From the hip, the knee and the ankle
    pthigh: part([...leg, [on(HIP, KNEE, 1.04), back(HIP, KNEE)]], hang(HIP, KNEE, 0.41)),
    pshin: part([...leg, [on(HIP, KNEE, 1), along(KNEE, ANKLE)], [on(KNEE, ANKLE, 1.03), back(KNEE, ANKLE)]], hang(KNEE, ANKLE, 0.4)),
    pshoe: part([leg[1], [[0, -0.443, 0], [0, -1, 0]], [[0, -0.477, 0], [0, 1, 0]]], still(ANKLE)),
    psole: part([leg[1], [[0, -0.477, 0], [0, -1, 0]]], still(ANKLE)),
  };
}

// Back to a list of corners, with every corner in there once
export function weld(triangles) {
  const seen = new Map(), corners = [], list = [];
  for (const p of triangles.flat()) {
    const key = p.map((v) => Math.round(v * 1e5)).join();
    if (!seen.has(key)) { seen.set(key, corners.length / 3); corners.push(...p); }
    list.push(seen.get(key));
  }
  const good = [];
  for (let i = 0; i < list.length; i += 3) if (new Set(list.slice(i, i + 3)).size === 3) good.push(...list.slice(i, i + 3));
  return { corners, triangles: good };
}
