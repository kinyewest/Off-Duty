// The up-close stuff: putting cuffs on someone, picking a lock, and talking to a cop.
// Only one of these runs at a time, and your feet stay put while it does.
import { move, copy, rotX, rotZ, scale, clamp, lerp } from './math.js';
import { pinch } from './models.js';
import { play } from './sound.js';
import { $ } from './ui.js';

let game = null, talk = null;
export const busy = () => !!game || !!talk;
export const talkingTo = () => talk?.id;
export const cuffTarget = () => (game?.kind === 'cuff' ? game.id : 0);
export const cuffing = () => game?.kind === 'cuff';

export function stopGames() {
  game = null;
  talk = null;
  $('mini').hidden = true;
  $('talk').hidden = true;
}

// ---- Cuffing: push the cuff onto each wrist with the mouse ---------------------------------
const WRIST = [[-0.13, 0.03], [0.13, 0.03]];

export function startCuff(m, target, send) {
  stopGames();
  game = { kind: 'cuff', name: target.card.name, look: target.look, send, x: 0, y: -0.17, done: [m.latched > 0, false], wait: 0.4 };
  if (m.latched) game.x = -0.02;
  game.id = m.id;
  hint();
}
function hint() {
  const one = game.done[0] || game.done[1];
  $('mini').hidden = false;
  $('mini').className = 'top';
  $('pick').hidden = true;
  $('miniTitle').textContent = one ? 'Now the other wrist' : `Cuffing ${game.name}`;
  $('miniText').innerHTML = one
    ? 'Hold left click and push the cuff on, or press <kbd>E</kbd> to stop here and cuff the other end to something'
    : 'Hold left click and push the cuff onto a wrist. <kbd>E</kbd> to cancel';
}
export function endCuff() { if (game?.kind === 'cuff') stopGames(); }

const wrists = (t) => WRIST.map(([x, y], i) => {
  const s = game.done[i] ? 0.3 : 1;
  return [x + Math.sin(t * 2.3 + i * 2) * 0.022 * s, y + Math.sin(t * 3.1 + i) * 0.016 * s];
});

// Shapes right in front of the camera, like your own hands.
export function drawCuffing(r, camera, t, dt, holding, skin) {
  if (game?.kind !== 'cuff') return;
  const g = game, at = wrists(t), Z = -0.62;
  const put = (shape, x, y, z, sx, sy, sz, color, o = {}) => {
    const m = move(copy(camera), x, y, z);
    if (o.rx) rotX(m, o.rx);
    if (o.rz) rotZ(m, o.rz);
    r.add(shape, scale(m, sx, sy, sz), color, o.glow || 0);
  };
  at.forEach(([x, y], i) => {
    const lean = i ? -0.38 : 0.38;
    const along = (d) => [x - Math.sin(lean) * d, y + Math.cos(lean) * d];
    put('limb', ...along(0.36), Z, 0.15, 0.46, 0.15, g.look.shirt, { rz: lean });
    put('limb', ...along(0.08), Z, 0.072, 0.27, 0.07, g.look.skin, { rz: lean });
    put('hand', x, y - 0.06, Z, 0.088, 0.112, 0.054, g.look.skin);
    for (let f = 0; f < 4; f++) put('limb', x - 0.03 + f * 0.02, y - 0.135, Z + 0.003, 0.019, 0.075 - Math.abs(f - 1.4) * 0.008, 0.024, g.look.skin);
    put('limb', x + (i ? -1 : 1) * 0.05, y - 0.075, Z + 0.012, 0.022, 0.07, 0.026, g.look.skin, { rz: (i ? -1 : 1) * 0.45 });
  });
  const ring = (x, y, shut) => {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      if (!shut && k > 1 && k < 5) continue; // open at the top until it clicks
      put('box', x + Math.cos(a) * 0.047, y + Math.sin(a) * 0.019, Z - Math.sin(a) * 0.043, 0.014, 0.028, 0.018, '#d3d8e4', { rx: 0.42 - Math.PI / 2, rz: a, glow: 0.12 });
    }
    put('box', x, y - 0.021, Z + 0.048, 0.026, 0.024, 0.018, '#9aa0ae', { rx: 0.42 }); // the lock
  };
  const chain = (a, b) => {
    for (let k = 1; k < 9; k++) {
      const u = k / 9;
      put('ring', lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * 0.03, Z + 0.045, 0.018, 0.018, 0.01, '#8b8f9a', { rz: k % 2 });
    }
  };
  const me = [g.x, g.y], on = at.filter((_, i) => g.done[i]);
  for (const w of on) ring(w[0], w[1], true);
  if (on.length < 2) {
    ring(me[0], me[1], false);
    chain(on[0] || [g.x + 0.12, g.y - 0.09], me);
    if (!on.length) ring(g.x + 0.12, g.y - 0.09, false);
    pinch(r, move(copy(camera), g.x, g.y - 0.05, Z + 0.06), skin);
    put('limb', g.x + 0.03, g.y - 0.21, Z + 0.09, 0.078, 0.24, 0.078, skin, { rz: 0.15 });
  }

  // Did it go on? You have to be holding it, right at the wrist.
  g.wait -= dt;
  if (!holding || g.wait > 0) return;
  const i = at.findIndex(([x, y], n) => !g.done[n] && Math.hypot(x - g.x, y - g.y) < 0.03);
  if (i < 0) return;
  g.done[i] = true;
  g.wait = 0.35;
  g.x += i ? -0.1 : 0.1;
  g.y -= 0.12;
  play('cuffs');
  g.send({ t: 'latch' });
  if (!g.done[0] || !g.done[1]) hint();
}
export function aimCuff(dx, dy) {
  if (game?.kind !== 'cuff') return;
  game.x = clamp(game.x + dx * 0.0006, -0.3, 0.3);
  game.y = clamp(game.y - dy * 0.0006, -0.25, 0.2);
}

// ---- Lock picking: stop the marker in the green, once per pin -------------------------------
export function startPick(m, send) {
  stopGames();
  game = { kind: 'pick', what: m.what, pins: m.pins, set: 0, easy: m.easy, pos: 0, dir: 1, send, flash: 0 };
  newZone();
  $('mini').hidden = false;
  $('mini').className = '';
  $('pick').hidden = false;
  $('miniTitle').textContent = m.what === 'cell' ? 'Picking the cell lock' : 'Picking your cuffs';
  $('miniText').innerHTML = 'Press <kbd>Space</kbd> when the marker is in the green. <kbd>E</kbd> to stop';
}
function newZone() {
  game.wide = (game.easy ? 0.2 : 0.14) - game.set * 0.01;
  game.zone = 0.08 + Math.random() * (0.84 - game.wide);
}
export function pressPick() {
  const g = game;
  if (g?.kind !== 'pick') return;
  if (g.pos >= g.zone && g.pos <= g.zone + g.wide) {
    g.set++;
    play('dry');
    if (g.set >= g.pins) {
      g.send({ t: 'picked' });
      play('cuffs');
      stopGames();
      return;
    }
  } else {
    g.set = Math.max(0, g.set - 1);
    g.flash = 0.25;
    play('drop');
  }
  newZone();
}

// ---- Talking to cops --------------------------------------------------------------------
export function startTalk(m, send) {
  stopGames();
  talk = { id: m.id, left: m.seconds, total: m.seconds, count: m.options.length, send, chat: !!m.chat };
  $('talkName').textContent = m.name;
  $('talkText').textContent = m.text;
  $('talkOptions').replaceChildren(...m.options.map((text, i) => {
    const b = document.createElement('button'), k = document.createElement('kbd');
    b.type = 'button';
    k.textContent = i + 1;
    b.append(k, text);
    b.onclick = () => answer(i);
    return b;
  }));
  $('talk').hidden = false;
  play('talk', null, 0.5);
}
function answer(i) {
  if (!talk || i >= talk.count || talk.sent) return;
  talk.sent = true;
  $('talkOptions').children[i].classList.add('chosen');
  talk.send({ t: 'answer', i });
}

// Returns true if one of these used the key press.
export function gameKey(code) {
  if (talk) {
    if (/^(Digit|Numpad)[1-4]$/.test(code)) answer(Number(code.at(-1)) - 1);
    if (talk.chat && code === 'KeyE') answer(talk.count - 1); // the last one always gets you out of it
    return true;
  }
  if (!game) return false;
  if (game.kind === 'cuff' && code === 'KeyE') game.send({ t: 'cuffDone' });
  if (game.kind === 'pick') {
    if (code === 'Space') pressPick();
    if (code === 'KeyE' || code === 'KeyF') { game.send({ t: 'pickStop' }); stopGames(); }
  }
  return true;
}

export function stepGames(dt) {
  if (talk) {
    talk.left = Math.max(0, talk.left - dt);
    $('talkTime').style.width = `${(talk.left / talk.total) * 100}%`;
  }
  if (game?.kind !== 'pick') return;
  const g = game, speed = (g.easy ? 0.75 : 0.95) + g.set * 0.12;
  g.pos += g.dir * speed * dt;
  if (g.pos > 1) { g.pos = 1; g.dir = -1; }
  if (g.pos < 0) { g.pos = 0; g.dir = 1; }
  g.flash -= dt;
  $('pickZone').style.left = `${g.zone * 100}%`;
  $('pickZone').style.width = `${g.wide * 100}%`;
  $('pickMark').style.left = `${g.pos * 100}%`;
  $('pickBar').classList.toggle('miss', g.flash > 0);
  const dots = '●'.repeat(g.set) + '○'.repeat(g.pins - g.set);
  if ($('pickPins').textContent !== dots) $('pickPins').textContent = dots;
}

// For the automatic playtests
export const peek = () => (game ? { ...game, send: undefined, look: undefined, at: game.kind === 'cuff' ? wrists(performance.now() / 1000) : 0 } : talk ? { kind: 'talk', left: talk.left } : null);
