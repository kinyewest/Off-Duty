// Puddles of gas, flames, and matches flying through the air. The host decides what burns, see server/fire.js.
import { mat, copy, move, scale, rotX, rotY, rotZ, lerp } from './math.js';
import { groundHeight } from '../shared/city.js';
import { TANK, fromCar } from '../shared/car.js';
import { FIRE } from '../shared/config.js';
import { play } from './sound.js';

let gas = new Map(), flying = [], crackleAt = 0;
export function clearFire() { gas = new Map(); flying = []; }
const put = (t, [id, x, z, r, lit]) => {
  const old = gas.get(id);
  gas.set(id, { x, z, r, y: groundHeight(x, z), from: old ? old.r : 0, at: t, lit: lit ? old?.lit || t : 0, seed: (id * 0.618) % 1 });
};

export const fireMessages = {
  gasAll(m, { t }) { gas = new Map(); for (const g of m.list) put(t, g); },
  gas(m, { t, hear }) { const lit = m.g[4] && !gas.get(m.g[0])?.lit; put(t, m.g); if (lit) play('ignite', hear(m.g[1], m.g[2]), 0.6, 45); },
  gasGone(m) { gas.delete(m.id); },
  pour(m, { at, hear, me }) { const p = at(m.id); if (p) play('pour', m.id === me.id ? null : hear(p.x, p.z), 0.5, 14); },
  pump(m, { hear }) { play('pump', hear(m.x, m.z), 0.7, 25); },
  strike(m, { at, hear, me }) { const p = at(m.id); if (p) play('strike', m.id === me.id ? null : hear(p.x, p.z), 0.6, 14); },
  match(m, { t, at }) { const p = at(m.id); if (p) flying.push({ x: p.x, y: p.y + 1.3, z: p.z, to: m, t }); },
};

// One flame, `s` meters wide, that never looks the same twice: tall tongues with a hot middle, and sparks
function flame(r, x, y, z, s, t, seed) {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + seed * 9, out = i ? s * 0.27 : 0, lick = 0.72 + Math.sin(t * (9 + i * 2.3) + seed * 40 + i * 2) * 0.28, h = s * (i ? 0.85 : 1.5) * lick, w = s * (i ? 0.36 : 0.5) * (1.15 - lick * 0.2);
    const m = rotX(rotZ(move(mat(), x + Math.cos(a) * out, y, z + Math.sin(a) * out), Math.sin(t * 6 + i + seed * 20) * 0.2), Math.cos(t * 5 + i * 2 + seed * 11) * 0.2);
    r.add('cone', scale(move(copy(m), 0, h / 2 - 0.06, 0), w, h, w), i % 2 ? '#cf2f0c' : '#e8540f', 0.6);
    r.add('cone', scale(move(m, 0, h * 0.3 - 0.06, 0), w * 0.62, h * 0.6, w * 0.62), '#ff9d22', 0.95);
  }
  for (let i = 0; i < 2; i++) {
    const k = (t * (0.9 + seed * 0.5) + i * 0.5 + seed) % 1, w = 0.05 * (1 - k);
    r.add('box', scale(rotY(move(mat(), x + Math.sin(k * 7 + i * 3 + seed * 9) * s * 0.35, y + s * (0.7 + k * 1.5), z + Math.cos(k * 6 + i) * s * 0.3), t * 5), w, w, w), '#ffb84a', 1.8);
  }
}
function smoke(r, x, y, z, s, t, seed) {
  const k = (t * 0.45 + seed) % 1, w = s * (0.3 + k * 0.6) * Math.sin(k * Math.PI);
  if (w > 0.02) r.add('puff', scale(move(mat(), x + k * 0.4, y + s * 1.2 + k * 2, z), w, w, w), '#3a363c', 0.03);
}

export function drawFire(r, t, eye, { people, cars, me, onFire, hear }) {
  const lights = [], glow = (x, y, z, k) => lights.push([Math.hypot(x - eye[0], z - eye[2]), x, y, z, k]);
  for (const g of gas.values()) {
    const far = Math.hypot(g.x - eye[0], g.z - eye[2]);
    if (far > 110) continue;
    const s = lerp(g.from, g.r, Math.min(1, (t - g.at) / 0.4)) * 2;
    r.add('cyl', scale(rotY(move(mat(), g.x, g.y + 0.016 + g.seed * 0.006, g.z), g.seed * 6), s, 0.01, s * 0.86), g.lit ? '#1d1614' : '#3c3527', g.lit ? 0.02 : 0.05);
    if (!g.lit) { r.add('cyl', scale(rotY(move(mat(), g.x + g.r * 0.15, g.y + 0.026 + g.seed * 0.006, g.z), g.seed * 6), s * 0.6, 0.01, s * 0.14), ['#5c4d66', '#48605f', '#665638'][Math.floor(g.seed * 3)], 0.08); continue; }
    const age = t - g.lit, big = Math.min(1, age * 4) * Math.max(0.25, Math.min(1, (FIRE.burn - age) / 2 + 0.25)), n = far > 45 ? 1 : g.r > 1 ? 4 : 3;
    for (let i = 0; i < n; i++) { const a = i * 2.1 + g.seed * 6, out = n > 1 ? g.r * 0.5 : 0; flame(r, g.x + Math.cos(a) * out, g.y + 0.1, g.z + Math.sin(a) * out, (0.75 + g.r * 0.25) * big, t, (g.seed + i * 0.37) % 1); }
    if (far < 60) smoke(r, g.x, g.y, g.z, big, t, g.seed);
    glow(g.x, g.y + 0.8, g.z, big);
    if (t > crackleAt && far < 25) { crackleAt = t + 0.12 + Math.random() * 0.15; play('crackle', hear(g.x, g.z), 0.35, 25); }
  }
  for (const [id, p] of people) if (p.shown && p.flags & 64) { for (let i = 0; i < 3; i++) flame(r, p.x + Math.sin(i * 2.1) * 0.16, p.y + (p.pose === 'dead' ? 0.1 : 0.35 + i * 0.4), p.z + Math.cos(i * 2.1) * 0.16, 0.5, t, (id * 0.37 + i * 0.3) % 1); glow(p.x, p.y + 1, p.z, 0.8); }
  for (const c of cars.values()) {
    if (!c.shown || !(c.doomed || (c.burnt && t - (c.boomedAt ?? -99) < 14))) continue;
    if (c.doomed) { const at = fromCar(c, TANK.x - 0.05, TANK.z); flame(r, at.x, c.y + TANK.y, at.z, 0.42, t, 0.3); glow(at.x, c.y + 1, at.z, 0.6); continue; }
    for (const [x, z, s] of [[0.2, -1.4, 0.8], [-0.3, 0.3, 0.7], [0.3, 1.6, 0.6]]) { const at = fromCar(c, x, z); flame(r, at.x, c.y + 0.9, at.z, s, t, Math.abs(x)); }
    glow(c.x, c.y + 1.5, c.z, 1);
  }
  flying = flying.filter((f) => t - f.t < 0.4);
  for (const f of flying) {
    const k = (t - f.t) / 0.4, x = lerp(f.x, f.to.x, k), z = lerp(f.z, f.to.z, k), y = lerp(f.y, groundHeight(f.to.x, f.to.z) + 0.03, k * k);
    r.add('box', scale(rotX(move(mat(), x, y, z), t * 20), 0.01, 0.09, 0.01), '#e6cfa0');
    r.add('puff', scale(move(mat(), x, y + 0.04, z), 0.05, 0.07, 0.05), '#ffc24a', 3);
    glow(x, y, z, 0.25);
  }
  // Only the closest ones light up the street
  lights.sort((a, b) => a[0] - b[0]);
  for (const [, x, y, z, k] of lights.slice(0, 4)) { const f = k * (0.85 + Math.sin(t * 17 + x) * 0.15); r.flash(x, y, z, [2 * f, 1 * f, 0.35 * f], 8); }
  if (onFire) r.flash(me.x, me.y + 1, me.z, [1.6, 0.7, 0.2], 5);
}
export const peekFire = () => ({ gas, flying });
