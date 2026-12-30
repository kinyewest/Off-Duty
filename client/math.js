// 4x4 matrices, the bookkeeping behind every 3D thing on screen. Column-major, like WebGL wants.
export const mat = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export const copy = (a) => new Float32Array(a);

export function mul(a, b, out = new Float32Array(16)) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
}

// These change `m` in place: move, spin, stretch.
export function move(m, x, y, z) {
  for (let r = 0; r < 4; r++) m[12 + r] += m[r] * x + m[4 + r] * y + m[8 + r] * z;
  return m;
}
function spin(m, a, b, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let r = 0; r < 4; r++) {
    const p = m[a + r], q = m[b + r];
    m[a + r] = p * c + q * s;
    m[b + r] = q * c - p * s;
  }
  return m;
}
export const rotX = (m, a) => spin(m, 4, 8, a);
export const rotY = (m, a) => spin(m, 8, 0, a);
export const rotZ = (m, a) => spin(m, 0, 4, a);
export function scale(m, x, y, z) {
  for (let r = 0; r < 4; r++) { m[r] *= x; m[4 + r] *= y; m[8 + r] *= z; }
  return m;
}

export const FAR = 450; // how far away you can see anything, in meters
export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2), m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = (2 * far * near) / (near - far);
  return m;
}
export function ortho(half, near, far) {
  const m = mat();
  m[0] = 1 / half; m[5] = 1 / half; m[10] = -2 / (far - near); m[14] = -(far + near) / (far - near);
  return m;
}
// Undo a matrix made only of moves and spins.
export function invertRigid(a) {
  const m = mat();
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) m[c * 4 + r] = a[r * 4 + c];
  for (let r = 0; r < 3; r++) m[12 + r] = -(a[12] * m[r] + a[13] * m[4 + r] + a[14] * m[8 + r]);
  return m;
}
export function apply(m, x, y, z) {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
}

const seen = new Map();
export function rgb(color) {
  if (Array.isArray(color)) return color;
  let c = seen.get(color);
  if (!c) {
    const n = parseInt(color.slice(1), 16);
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    seen.set(color, c);
  }
  return c;
}
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
