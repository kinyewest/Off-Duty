// What there is to see at Dale's: the pool table while you're playing, darts in the air and in the wall.
// And boomboxes, wherever somebody throws one.
//
// The host only says how the cue ball got hit. We play the same shot here (shared/pool.js), so it's smooth.
import { BLACK, COLORS, POOL, STEP, firstHit, moving, roll, strike } from '../shared/pool.js';
import { BOARD, dartAt } from '../shared/darts.js';
import { mat, copy, move, rotX, rotY, rotZ, scale, clamp, lerp, lerpAngle } from './math.js';
import { dart, drawItem } from './models.js';
import { play } from './sound.js';
import { $ } from './ui.js';

let table = null, balls = [], waiting = null, late = 0;
const stick = { yaw: -Math.PI / 2, lift: 0.35, held: 0, power: 0, hitAt: -9, eye: null, look: null, sent: 0 };
let flying = new Map(), stuck = [], scores = [], booms = new Map();

export function clearBar() {
  table = waiting = null; balls = []; late = 0;
  flying = new Map(); stuck = []; scores = []; booms = new Map();
  leaveTable();
}
export function leaveTable() { if ($('pool').hidden && !stick.eye) return; stick.eye = null; stick.held = stick.power = 0; $('pool').hidden = true; }

// ---- Pool -------------------------------------------------------------------------------
const lay = (flat) => { balls = COLORS.map((_, i) => ({ x: flat[i * 2], z: flat[i * 2 + 1], vx: 0, vz: 0, in: flat[i * 2] < 0 })); };
const TABLE = { x: POOL.x, z: POOL.z };

export const barMessages = {
  pool(m, { t, hear, me }) {
    table = m;
    if (m.shot) {
      lay(m.balls);
      strike(balls, ...m.shot);
      waiting = null;
      late = 0;
      if (m.by === me.id) stick.hitAt = t;
      play('stick', m.by === me.id ? null : hear(balls[0].x, balls[0].z), 0.25 + m.shot[2] * 0.6, 20);
    } else if (moving(balls)) waiting = m.balls; // let it finish rolling first
    else lay(m.balls);
  },
  rack(m, { hear }) { play('rack', hear(TABLE.x, TABLE.z), 0.6, 18); },
  dart(m) { flying.set(m.id, { f: m.f, t: 0 }); },
  stuck(m, { t, hear, at }) {
    flying.delete(m.id);
    const who = m.who && at(m.who), [x, y, z] = m.at;
    play(who ? 'hit' : 'stuck', hear(x, z), 0.7, 25);
    stuck.push({ by: m.by, d: m.d, at: who ? [x - who.x, y - who.y, z - who.z] : m.at, who: m.who || 0, until: who ? t + 8 : Infinity });
    if (stuck.length > 40) stuck.shift();
    if (m.text) scores.push({ text: m.text, t, big: /BULL|Triple|Double/.test(m.text) });
  },
  clear(m) { stuck = stuck.filter((s) => s.by !== m.by); },
  boombox(m, { hear, me }) { play('tune', m.by === me.id ? null : hear(m.x, m.z), 0.9, 50); },
  clunk(m, { hear }) { play('clank', hear(m.x, m.z), 0.5, 30); },
};

// Whose turn it is, if you're playing
export const myShot = (me) => !!table && table.turn === me.id && !table.over && !moving(balls) && !waiting && performance.now() / 1000 > stick.sent + 0.6;
export function aimPool(dx, dy, careful) {
  stick.yaw -= dx * (careful ? 0.0004 : 0.0016);
  stick.lift = clamp(stick.lift + dy * 0.0016, 0, 1);
}

// The balls keep rolling whether you're playing or not
export function stepPool(dt, hear) {
  if (moving(balls)) {
    const heard = [];
    for (late += dt; late >= STEP; late -= STEP) roll(balls, heard);
    let left = 4; // a good break is loud enough with this many clicks at once
    for (const [what, hard, i] of heard) {
      if (what === 'in') play('pocket', hear(balls[i].x, balls[i].z), 0.8, 20);
      else if (hard > 0.12 && left-- > 0) play(what === 'ball' ? 'clack' : 'rail', hear(balls[i].x, balls[i].z), Math.min(1, hard / 3.5) * (what === 'ball' ? 0.8 : 0.5), 20);
    }
  } else if (waiting) { lay(waiting); waiting = null; }
}

// While you're at the table: where you look from, and hitting the ball. `mouse` is what's pressed.
export function playPool(dt, t, me, mouse, send, sway) {
  const mine = myShot(me), c = balls[0];
  stick.yaw += sway[0] * 0.35;
  if (!mine) stick.held = stick.power = 0;
  else if (mouse.fire) {
    // Fills up, and then goes back down if you wait too long
    stick.held += dt / 1.25;
    const k = stick.held % 2;
    stick.power = k < 1 ? k : 2 - k;
  } else if (stick.held) {
    if (stick.power > 0.02) { send({ t: 'poolShot', x: -Math.sin(stick.yaw), z: -Math.cos(stick.yaw), power: stick.power }); stick.sent = t; }
    stick.held = 0;
  }
  // Behind the cue ball when it's your turn. Otherwise you step back and watch.
  const dx = -Math.sin(stick.yaw), dz = -Math.cos(stick.yaw), up = stick.lift;
  const from = mine && c ? c : TABLE, back = mine ? lerp(0.95, 0.42, up) : 1.55, high = mine ? lerp(0.34, 1.35, up) : 1.0 + up * 0.35;
  const eye = [from.x - dx * back, POOL.y + high, from.z - dz * back], look = [from.x + dx * lerp(0.5, 0.12, up) * (mine ? 1 : 0), POOL.y, from.z + dz * lerp(0.5, 0.12, up) * (mine ? 1 : 0)];
  const k = stick.eye ? 1 - Math.exp(-(mine && mouse.fire ? 20 : 7) * dt) : 1;
  stick.eye = (stick.eye || eye).map((v, i) => lerp(v, eye[i], k));
  stick.look = (stick.look || look).map((v, i) => lerp(v, look[i], stick.eye ? k : 1));
  drawTableHud(me, mine);
}
// A camera that sits where you're looking from
export function poolCamera(roll = 0) {
  const [x, y, z] = stick.eye, dx = stick.look[0] - x, dy = stick.look[1] - y, dz = stick.look[2] - z;
  const m = move(mat(), x, y, z);
  rotY(m, Math.atan2(-dx, -dz));
  rotX(m, Math.atan2(dy, Math.hypot(dx, dz)));
  return rotZ(m, roll);
}

export function drawTable(r, me, playing, t) {
  balls.forEach((b, i) => {
    if (b.in) return;
    const m = move(mat(), b.x, POOL.y + POOL.r, b.z);
    rotX(m, b.z / POOL.r); rotZ(m, -b.x / POOL.r);
    r.add('sphere', scale(copy(m), POOL.r * 2, POOL.r * 2, POOL.r * 2), COLORS[i], i ? 0.06 : 0.16);
    if (i === BLACK) for (const s of [-1, 1]) r.add('cyl', scale(move(copy(m), 0, s * POOL.r * 0.9, 0), POOL.r * 0.95, POOL.r * 0.24, POOL.r * 0.95), '#f3f0e6', 0.1);
  });
  if (!playing || !balls[0] || balls[0].in) return;
  const c = balls[0], dx = -Math.sin(stick.yaw), dz = -Math.cos(stick.yaw), just = t - stick.hitAt;
  const mine = myShot(me);
  if (mine) {
    // Where it's going, in little dots, and where whatever it hits first goes after that
    const { far, who } = firstHit(balls, dx, dz), y = POOL.y + 0.004;
    for (let d = 0.09; d < far; d += 0.075) r.add('cyl', scale(move(mat(), c.x + dx * d, y, c.z + dz * d), 0.011, 0.004, 0.011), '#ffffff', 0.7);
    const hx = c.x + dx * far, hz = c.z + dz * far;
    r.add('torus', scale(rotX(move(mat(), hx, y + 0.004, hz), Math.PI / 2), POOL.r * 2, POOL.r * 2, 0.008), '#ffffff', 0.7);
    if (who > 0) {
      const b = balls[who], nx = (b.x - hx) / (POOL.r * 2), nz = (b.z - hz) / (POOL.r * 2);
      for (let d = 0.055; d < 0.3; d += 0.03) r.add('cyl', scale(move(mat(), b.x + nx * d, y, b.z + nz * d), 0.009, 0.004, 0.009), COLORS[who], 0.9);
    }
  }
  if (!mine && just > 0.35) return;
  // The stick: pulled back while you hold the button, then straight through the ball
  const pull = just < 0.35 ? lerp(-0.1, 0.12, clamp(just / 0.35, 0, 1)) : 0.02 + stick.power * 0.26, lift = 0.1, at = just < 0.35 ? stick.from || c : c;
  if (mine) stick.from = { x: c.x, z: c.z };
  const len = 0.985 + POOL.r + pull, m = move(mat(), at.x - dx * len, POOL.y + POOL.r + Math.sin(lift) * len - 0.02, at.z - dz * len);
  drawItem(r, rotX(rotY(m, stick.yaw), -lift), 'cue');
}

function drawTableHud(me, mine) {
  $('pool').hidden = !table;
  if (!table) return;
  const rolling = moving(balls), left = balls.filter((b, i) => i && !b.in).length, alone = table.who.length < 2;
  const say = table.over ? 'That\'s the game' : rolling ? '' : mine ? (left === 1 ? 'Sink the black one!' : 'Your turn') : `${table.who.find(([id]) => id === table.turn)?.[1] || ''} is up`;
  const who = table.who.map(([id, name, n]) => `${id === table.turn && !alone ? '▸ ' : ''}${id === me.id ? 'You' : name} ${n}`).join('   ');
  const text = `${say}|${who}|${alone ? `${table.shots} shot${table.shots === 1 ? '' : 's'} · ` : ''}${left} left`;
  if ($('pool').dataset.is !== text) {
    $('pool').dataset.is = text;
    $('poolSay').textContent = say || '\u00a0';
    $('poolWho').textContent = who;
    $('poolLeft').textContent = text.split('|')[2];
  }
  $('poolPower').style.width = `${stick.power * 100}%`;
  $('poolPower').parentElement.classList.toggle('ready', mine);
}

// ---- Darts and boomboxes ------------------------------------------------------------------
const pointed = (x, y, z, dx, dy, dz) => rotX(rotY(move(mat(), x, y, z), Math.atan2(-dx, -dz)), Math.asin(clamp(dy, -1, 1)));

export function drawDarts(r, t, dt, at) {
  for (const [id, k] of flying) {
    const a = dartAt(k.f, k.t), b = dartAt(k.f, k.t += dt), d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1;
    if (k.t > 2.5) { flying.delete(id); continue; }
    if (b[0] > BOARD.x - 0.06 && a[0] < BOARD.x + 1) b[0] = BOARD.x - 0.06; // we'll hear where it landed any moment now
    dart(r, pointed(...b, ...d.map((v) => v / l)));
  }
  stuck = stuck.filter((s) => t < s.until);
  for (const s of stuck) {
    const o = s.who && at(s.who);
    if (s.who && (!o || o.shown === false)) continue;
    // It's in there by the tip, not by the middle
    const [x, y, z] = o ? [s.at[0] + o.x, s.at[1] + o.y, s.at[2] + o.z] : s.at;
    dart(r, pointed(x - s.d[0] * 0.1, y - s.d[1] * 0.1, z - s.d[2] * 0.1, ...s.d));
  }
}
// What each dart was worth, floating in front of the board
export function dartTags(t, me) {
  const far = Math.max(2.3, Math.hypot(me.x - BOARD.x, me.z - BOARD.z));
  scores = scores.filter((s) => t - s.t < 2);
  // The newest one right above the board, and the ones before it on top of that
  return scores.map((s, i) => ({ key: `d${s.t}${i}`, kind: s.big ? 'score big' : 'score', text: s.text, x: BOARD.x - 0.1, y: BOARD.y + 0.42 + (scores.length - 1 - i) * far * 0.066, z: BOARD.z }));
}

// `list` is where the host says they are: [id, x, y, z, seconds left]
export function drawBooms(r, a, b, k, t) {
  const was = new Map((a.booms || []).map((o) => [o[0], o])), seen = new Set();
  for (const o of b.booms || []) {
    const from = was.get(o[0]) || o, left = lerp(from[4], o[4], k), [x, y, z] = [1, 2, 3].map((i) => lerp(from[i], o[i], k));
    seen.add(o[0]);
    const s = booms.get(o[0]) || { spin: 0, x, z };
    s.spin += Math.hypot(x - s.x, z - s.z) * 3;
    s.x = x; s.z = z;
    booms.set(o[0], s);
    const thump = Math.abs(Math.sin(t * (6 + (3 - left) * 4))), m = move(mat(), x, y, z);
    rotY(m, o[0]); rotX(m, -s.spin);
    drawItem(r, scale(move(m, 0, 0.1, 0.02), 1 + thump * 0.06, 1 + thump * 0.1, 1), 'boombox');
    r.flash(x, y + 0.3, z, [1.1 * thump, 0.15 * thump, 0.1 * thump], 3.5);
  }
  for (const id of booms.keys()) if (!seen.has(id)) booms.delete(id);
}

// For the automatic playtests
export const peekBar = () => ({ table, balls, stick, flying: [...flying.values()], stuck, rolling: moving(balls), waiting: !!waiting, turnTo(yaw) { stick.yaw = yaw; } });
