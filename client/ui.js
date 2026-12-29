// Everything drawn flat on top of the 3D view: hotbar, inventory, name tags, warnings.
import { INVENTORY, ITEMS, GUN } from '../shared/config.js';
import { apply } from './math.js';

export const $ = (id) => document.getElementById(id);
const show = (id, on) => { $(id).hidden = !on; };

const ICONS = {
  gun: '<path d="M6 16h48v11H33l-3 7h-7l-5 18H7l5-22H6z" fill="#d9dbe4"/><path d="M6 16h48v4H6z" fill="#8f94a5"/><path d="M24 28h8l-2 5h-6z" fill="#17122a"/>',
  taser: '<path d="M6 15h46v14H33l-3 6h-7l-5 17H7l5-21H6z" fill="#ffd02e"/><path d="M46 15h8v14h-8z" fill="#33303f"/><path d="M34 3l-7 11h6l-3 9 10-12h-6l4-8z" fill="#8fe9ff"/>',
  wallet: '<path d="M12 12h36v14H12z" fill="#7fc06a"/><rect x="7" y="18" width="50" height="33" rx="6" fill="#9a5c33"/><path d="M41 29h16v11H41a5.500 5.500 0 010-11z" fill="#6b3f22"/><circle cx="44" cy="34.500" r="2.500" fill="#ffd34d"/>',
  walkie: '<path d="M39 3h5v18h-5z" fill="#8f94a5"/><rect x="18" y="17" width="28" height="43" rx="6" fill="#59607a"/><rect x="23" y="23" width="18" height="10" rx="2" fill="#ffb347"/><path d="M23 39h18v3H23zm0 6h18v3H23zm0 6h18v3H23z" fill="#2a2d3b"/>',
  cuffs: '<g fill="none" stroke="#d9dbe4" stroke-width="6"><circle cx="18" cy="38" r="12"/><circle cx="46" cy="38" r="12"/><path d="M22 22q10-12 20 0" stroke-width="4" stroke-dasharray="5 3"/></g>',
};
Object.assign(ICONS, {
  key: '<g fill="none" stroke="#ffd34d" stroke-width="6"><circle cx="20" cy="32" r="11"/><path d="M31 32h26M48 32v10M57 32v8"/></g>',
  paperclip: '<path d="M44 18L22 40a7 7 0 0010 10l22-22a12 12 0 00-17-17L14 34a17 17 0 0024 24l14-14" fill="none" stroke="#d9dbe4" stroke-width="4" stroke-linecap="round"/>',
  hand: '<path d="M18 34V18a4 4 0 018 0V10a4 4 0 018 0v2a4 4 0 018 0v6a4 4 0 018 0v20q0 14-14 14H30q-6 0-10-7L10 34a4 4 0 017-4z" fill="#e0ac7e"/><path d="M26 50h20v7q-10 5-20 0z" fill="#c4303b"/>',
});
export const icon = (type) => (type ? `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[type]}</svg>` : '');

// ---- Hotbar and inventory ---------------------------------------------------------------
let slots = [], picked = -1, drag = null, onSwap = () => {};

export function setupBag(swap) {
  onSwap = swap;
  for (const id of ['bagHot', 'bagRest']) {
    $(id).addEventListener('pointerdown', (e) => {
      const from = slotOf(e.target);
      if (from >= 0) { e.preventDefault(); drag = { from, x: e.clientX, y: e.clientY, moved: false }; }
    });
  }
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (!drag.moved || !slots[drag.from]) return;
    if (!drag.ghost) {
      drag.ghost = document.createElement('div');
      drag.ghost.id = 'ghost';
      drag.ghost.innerHTML = icon(slots[drag.from].type);
      document.body.append(drag.ghost);
    }
    drag.ghost.style.left = `${e.clientX}px`;
    drag.ghost.style.top = `${e.clientY}px`;
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const { from, moved, ghost } = drag;
    drag = null;
    ghost?.remove();
    const to = slotOf(document.elementFromPoint(e.clientX, e.clientY));
    if (moved) { if (to >= 0 && to !== from && slots[from]) onSwap(from, to); picked = -1; }
    else if (picked < 0) { if (slots[from]) picked = from; }
    else { if (picked !== from) onSwap(picked, from); picked = -1; }
    drawBag();
  });
}
const slotOf = (el) => Number(el?.closest?.('#bag .slot')?.dataset.slot ?? -1);

const slotHtml = (i, sel) => {
  const it = slots[i];
  return `<button type="button" class="slot${i === sel ? ' on' : ''}${i === picked ? ' picked' : ''}" data-slot="${i}" title="${it ? ITEMS[it.type].name : 'Empty'}">` +
    `${i < INVENTORY.hotbar ? `<b>${i + 1}</b>` : ''}${icon(it?.type)}</button>`;
};
let lastSel = 0;
export function drawSlots(inv, sel) {
  slots = inv.slots;
  lastSel = sel;
  $('hotbar').innerHTML = [0, 1, 2].map((i) => slotHtml(i, sel).replace('<button type="button"', '<div').replace('</button>', '</div>')).join('');
  $('money').textContent = `$${inv.cash} cash · $${inv.card.toLocaleString('en-US')} left on your card`;
  drawBag();
}
function drawBag() {
  const n = INVENTORY.hotbar;
  $('bagHot').innerHTML = slots.slice(0, n).map((_, i) => slotHtml(i, lastSel)).join('');
  $('bagRest').innerHTML = slots.slice(n).map((_, i) => slotHtml(i + n, -1)).join('');
}
export function resetBag() { picked = -1; drag?.ghost?.remove(); drag = null; }

// ---- Messages ---------------------------------------------------------------------------
export function feed(text) {
  const p = document.createElement('p');
  p.textContent = text;
  $('feed').append(p);
  while ($('feed').children.length > 6) $('feed').firstChild.remove();
  setTimeout(() => p.remove(), 6000);
}
export function big(title, text) {
  show('big', !!title);
  if (title) { $('bigTitle').textContent = title; $('bigText').textContent = text; }
}

// ---- The time, sleeping, and where to go next ---------------------------------------------
const timeText = (minutes) => {
  const h = Math.floor(minutes / 60) % 24, m = Math.floor(minutes % 60);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const write = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
export function drawClock({ clock, day }, goal, late) {
  write('time', timeText(clock));
  write('dayNow', `Day ${day}`);
  write('goal', goal || '');
  show('goal', !!goal);
  $('time').classList.toggle('late', !!late);
}
const RESTING = { work: 'You\'re at work', bed: 'You\'re in bed', cot: 'You\'re in the back room', bunk: 'You\'re in bed, sort of' };
export function drawRest(rest) {
  const waiting = rest && rest.wait.length > 0;
  $('sleep').className = !rest ? '' : waiting ? 'dozing' : 'asleep';
  show('sleepText', waiting);
  if (!waiting) return;
  const names = rest.wait.length > 2 ? `${rest.wait.slice(0, -1).join(', ')} and ${rest.wait.at(-1)}` : rest.wait.join(' and ');
  write('sleepWho', `${RESTING[rest.how]}. Waiting for ${names}`);
  write('sleepOut', rest.how === 'work' ? 'to leave' : 'to get up');
}
// The black screen between days
let cardOff = 0;
export function dayCard(m) {
  clearTimeout(cardOff);
  show('day', !!m);
  if (!m) return;
  $('dayTitle').textContent = m.morning ? `Day ${m.day}` : 'After work';
  $('dayTime').textContent = m.morning ? '7:00 AM' : '6:00 PM';
  $('dayText').textContent = m.text;
  $('day').getAnimations().forEach((a) => a.cancel());
  $('day').animate([{ opacity: 1 }, { opacity: 1, offset: 0.68 }, { opacity: 0 }], { duration: 4200, fill: 'forwards' });
  cardOff = setTimeout(() => show('day', false), 4200);
}
// A marker that floats over where you need to go, and slides along the edge of the screen when that's behind you
export function drawGoal(g, vp) {
  const on = !!g && g.d > 2.2;
  show('marker', on);
  if (!on) return;
  let [x, y, , depth] = apply(vp, g.x, g.y, g.z);
  if (depth < 0) { x = -x; y = -y; }
  const far = Math.max(Math.abs(x) / 0.9, y > 0 ? y / 0.62 : -y / 0.5);
  const off = depth < 0.1 || far > 1;
  if (off) { x /= far; y /= far; }
  $('marker').classList.toggle('off', off);
  write('markerName', g.name);
  write('markerFar', `${Math.round(g.d)} m`);
  $('marker').style.transform = `translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px) translate(-50%, -100%)`;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function drawStatus(me, item, tazeLeft, inv, strain) {
  $('hp').style.width = `${me.hp}%`;
  $('health').classList.toggle('low', me.hp <= 35);
  show('wanted', me.wanted > 0);
  if (me.wanted) {
    $('wanted').classList.toggle('cool', !me.hot);
    $('stars').textContent = ['', 'WANTED', 'WANTED: ARMED & DANGEROUS', 'ESCAPED PRISONER'][me.wanted];
    $('heat').textContent = me.hot ? 'Cops know where you are' : me.wanted >= 3 ? 'They lost you. Stay out of sight' : `They lost you. Lay low for ${clock(me.left)}`;
  }
  const bar = strain > 0.05 ? strain : me.grab;
  show('grab', bar > 0.02);
  $('grabText').textContent = strain > 0.05 ? 'YOUR HAND IS COMING OFF!' : 'GETTING CAUGHT. RUN!';
  $('grabBar').style.width = `${Math.min(1, bar) * 100}%`;
  let stuck = '';
  if (me.hold === 'cuff') stuck = 'Someone is cuffing you! Mash <kbd>Space</kbd>';
  else if (me.cuff) stuck = `${me.cuff.hands === 2 ? 'Both hands cuffed' : me.cuff.at ? 'You\'re cuffed to something. Sprinting away is a bad idea' : 'Cuff on one wrist'} · <kbd>F</kbd> to pick the lock`;
  else if (me.jail) stuck = `In the holding cell · Out in ${clock(me.jail)}, or find another way`;
  else if (me.leash) stuck = 'You\'ve got the other cuff. Press <kbd>E</kbd> on a pipe, a lamp post or someone else';
  else if (me.lost) stuck = 'You\'re missing a hand. Take it to the hospital';
  show('stuck', !!stuck);
  if ($('stuck').dataset.is !== stuck) { $('stuck').innerHTML = stuck; $('stuck').dataset.is = stuck; }
  let ammo = '';
  if (item?.type === 'gun') ammo = `${me.reload ? '··' : item.ammo} / ${GUN.mag}<small>${me.reload ? 'Reloading' : item.ammo ? 'Gun' : 'Press R'}</small>`;
  if (item?.type === 'taser') ammo = `${tazeLeft > 0 ? `${tazeLeft.toFixed(1)}s` : 'READY'}<small>Taser</small>`;
  if (item?.type === 'wallet') ammo = `$${inv.cash}<small>$${inv.card.toLocaleString('en-US')} left on card</small>`;
  if (item?.type === 'walkie') ammo = '<small>Walkie-talkie: coming soon</small>';
  if (item?.type === 'cuffs') ammo = '<small>Handcuffs: press E on someone</small>';
  if (['key', 'paperclip', 'hand'].includes(item?.type)) ammo = `<small>${ITEMS[item.type].name}</small>`;
  if ($('ammo').innerHTML !== ammo) $('ammo').innerHTML = ammo;
}
const KEYS = {
  walk: 'WASD move · Shift run · Space jump · C crouch · E interact · Q drop · I inventory · R reload',
  drive: 'W gas · S brake and reverse · A/D steer · Space handbrake · H horn · E get out',
  ride: 'Mouse to look and shoot out the window · 1-3 pick an item · R reload · E get out',
};
export function drawRide(car) {
  show('ride', !!car);
  show('hotbar', !car?.driving); // you need both hands, and it's in front of the wheel
  const keys = KEYS[!car ? 'walk' : car.driving ? 'drive' : 'ride'];
  if ($('keys').textContent !== keys) $('keys').textContent = keys;
  if (!car) return;
  $('mph').textContent = car.mph;
  $('carHp').style.width = `${car.hp}%`;
  $('ride').classList.toggle('low', car.hp <= 35);
}
export function prompt(text) {
  show('prompt', !!text);
  if (text && $('promptText').textContent !== text) $('promptText').textContent = text;
}
export function hitMark(head) {
  const m = $('mark');
  m.classList.toggle('head', head);
  m.animate([{ opacity: 1, transform: 'scale(1.2)' }, { opacity: 0, transform: 'scale(0.9)' }], 260);
}
export const pain = () => $('pain').animate([{ opacity: 1 }, { opacity: 0 }], 550);

// ---- Name tags and speech bubbles, stuck to people in the 3D world ------------------------
const tags = new Map();
export function drawTags(list, vp) {
  const w = innerWidth, h = innerHeight, live = new Set();
  for (const t of list) {
    const [x, y, , depth] = apply(vp, t.x, t.y, t.z);
    if (depth <= 0.1 || Math.abs(x) > 1.2 || Math.abs(y) > 1.2) continue;
    live.add(t.key);
    let el = tags.get(t.key);
    if (!el) {
      el = document.createElement('div');
      el.className = t.kind;
      $('tags').append(el);
      tags.set(t.key, el);
    }
    const id = `${t.who || ''}|${t.text}`;
    if (el.dataset.id !== id) {
      el.dataset.id = id;
      el.textContent = t.text;
      if (t.who) { const s = document.createElement('small'); s.textContent = t.who; el.prepend(s); }
    }
    el.style.transform = `translate(${((x + 1) / 2) * w}px, ${((1 - y) / 2) * h}px) translate(-50%, -100%)`;
  }
  for (const [k, el] of tags) if (!live.has(k)) { el.remove(); tags.delete(k); }
}
