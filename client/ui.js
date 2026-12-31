// Everything drawn flat on top of the 3D view: hotbar, inventory, name tags, warnings.
import { FIRE, INVENTORY, ITEMS, GUNS, MONEY } from '../shared/config.js';
import { apply } from './math.js';

export const $ = (id) => document.getElementById(id);
export const dollars = (n) => `$${n.toLocaleString('en-US')}`;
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
  shotgun: '<path d="M4 24h38v5H4z" fill="#8f94a5"/><path d="M8 30h28v4H8z" fill="#59607a"/><path d="M14 29h16v8H14z" fill="#9a5c33"/><path d="M38 22h12v13H38z" fill="#d9dbe4"/><path d="M48 24l13 11v11h-6l-9-12-3 8h-6l3-9z" fill="#9a5c33"/>',
  cash: '<g transform="rotate(-8 32 32)"><rect x="8" y="24" width="48" height="26" rx="3" fill="#4f7f3f"/><rect x="8" y="17" width="48" height="26" rx="3" fill="#7fc06a"/><circle cx="32" cy="30" r="8" fill="#cfeec0"/><path d="M35 26q-6-3-6 1t5 3 0 5q-3 1-6-1m4-11v14" fill="none" stroke="#4f7f3f" stroke-width="2"/></g>',
  coffee: '<path d="M16 20h32l-4 38H20z" fill="#f7f3e8"/><path d="M18 31h28l-2 15H20z" fill="#9a6b42"/><rect x="13" y="12" width="38" height="9" rx="3" fill="#4a332a"/>',
  hotdog: '<g transform="rotate(-24 32 32)"><rect x="6" y="18" width="52" height="28" rx="14" fill="#e0aa62"/><rect x="2" y="25" width="60" height="14" rx="7" fill="#c4513f"/><path d="M9 32q5-7 9 0t9 0 9 0 9 0 9 0" fill="none" stroke="#ffd02e" stroke-width="3.500" stroke-linecap="round"/></g>',
  donuts: '<path d="M4 27l8-11h40l8 11v25H4z" fill="#ff9fc4"/><path d="M4 27h56v4H4z" fill="#e0709c"/><circle cx="32" cy="41" r="9" fill="#e0aa62"/><circle cx="32" cy="40" r="8" fill="#fff0f6"/><circle cx="32" cy="41" r="3" fill="#e0709c"/>',
  soda: '<path d="M18 12h28v42H18z" fill="#d8322f"/><path d="M18 27h28v13H18z" fill="#fff4e2"/><path d="M21 6h22l3 6H18zM18 54h28l-3 5H21z" fill="#cfd4e0"/><path d="M23 12h4v42h-4z" fill="#fff" opacity=".35"/>',
  gascan: '<path d="M10 22h34l8 8v30H10z" fill="#d8392f"/><path d="M18 22v-9h20v9h-6v-4h-8v4z" fill="#a52722"/><path d="M44 22l12-14 4 4-11 15z" fill="#e8c454"/><path d="M17 30l24 23M41 30L17 53" stroke="#a52722" stroke-width="4"/>',
  shrooms: '<path d="M26 34h12l3 24H23z" fill="#f1e4cf"/><path d="M6 36C6 4 58 4 58 36z" fill="#d8433c"/><circle cx="22" cy="24" r="5" fill="#fff6e8"/><circle cx="38" cy="18" r="4" fill="#fff6e8"/><circle cx="46" cy="29" r="4" fill="#fff6e8"/><path d="M6 36h52v3H6z" fill="#e8cfae"/>',
  blaster: '<path d="M8 22h30v14H8z" fill="#8a4fe0"/><path d="M8 28h30v3H8z" fill="#5fe8ff"/><path d="M38 25h14v8H38z" fill="#f2e6ff"/><path d="M50 21h8v16h-8z" fill="#ff5fa0"/><path d="M12 36h8v18h-8z" fill="#5b2f86"/><ellipse cx="32" cy="42" rx="7" ry="9" fill="#fbf3df"/><path d="M25 40h14v4H25z" fill="#b6ff5f"/>',
  bucket: '<path d="M14 24C14 2 50 2 50 24" fill="none" stroke="#59607a" stroke-width="4"/><path d="M10 24h44l-6 34H16z" fill="#9aa3b2"/><path d="M8 20h48v8H8z" fill="#c3cad6"/><path d="M13 40h38l-1 5H14z" fill="#7f8797"/>',
  matches: '<path d="M8 32h48v26H8z" fill="#d8a23a"/><path d="M8 50h48v8H8z" fill="#4a2c20"/><path d="M18 14h4v20h-4zm12-4h4v24h-4zm12 4h4v20h-4z" fill="#f1dcae"/><circle cx="20" cy="13" r="5" fill="#c4303b"/><path d="M32-2q9 8 5 14a6 6 0 01-10 0q-3-6 5-14z" fill="#ff9a2e"/><circle cx="44" cy="13" r="5" fill="#c4303b"/>',
  scanner: '<path d="M18 4h3v16h-3z" fill="#8f94a5"/><rect x="13" y="16" width="38" height="44" rx="6" fill="#59607a"/><rect x="18" y="22" width="28" height="19" rx="2" fill="#0f3a26"/><path d="M23 34h3v3h-3zm8-7h3v3h-3zm8 6h3v3h-3z" fill="#5cff9a"/><circle cx="22" cy="50" r="3" fill="#ff5a4f"/><circle cx="32" cy="50" r="3" fill="#ffc94d"/><circle cx="42" cy="50" r="3" fill="#63d471"/>',
  cutters: '<g fill="none" stroke-linecap="round"><path d="M30 30L16 58M34 30l14 28" stroke="#e0533f" stroke-width="7"/><path d="M34 30l-6-14 4-10M30 30l6-14-4-10" stroke="#c3c8d4" stroke-width="6"/></g><circle cx="32" cy="28" r="4" fill="#59607a"/>',
  tommy: '<path d="M4 20h34v6H4z" fill="#8f94a5"/><path d="M8 17h2v12H8zm5 0h2v12h-2zm5 0h2v12h-2z" fill="#59607a"/><path d="M26 17h24v12H26z" fill="#d9dbe4"/><path d="M14 28h6v13h-6z" fill="#9a5c33"/><circle cx="32" cy="38" r="11" fill="#59607a"/><circle cx="32" cy="38" r="5" fill="#8f94a5"/><path d="M42 28h7l3 14h-7zm8-9l12 7v10l-12-6z" fill="#9a5c33"/>',
  beer: '<path d="M44 26h6q8 0 8 9v6q0 9-8 9h-6v-6h5q3 0 3-4v-4q0-4-3-4h-5z" fill="#d9dbe4"/><path d="M13 20h32v38H13z" fill="#f0a52c"/><path d="M19 28h4v24h-4zm8 0h4v24h-4zm8 0h4v24h-4z" fill="#ffc861"/><path d="M10 20a8 8 0 0111-9 9 9 0 0116-1 8 8 0 0111 10q0 6-5 6-3 0-4 4-1 3-4 0t-6-2-6 0-6 1q-7 0-7-9z" fill="#fffaf0"/>',
  whiskey: '<path d="M10 14h44l-5 44H15z" fill="#d9e6ee"/><path d="M13 32h38l-3 22H16z" fill="#c46a1c"/><path d="M25 25h14v14H25z" transform="rotate(18 32 32)" fill="#f2fbff" opacity=".85"/><path d="M10 14h44l-.6 5H10.600z" fill="#f7fcff"/>',
  cocktail: '<path d="M46 4L36 26" stroke="#ff5c8a" stroke-width="4"/><path d="M16 20h32l-6 38H22z" fill="#ffd85a"/><path d="M17.500 30h29L45 40H19z" fill="#f7a02b"/><path d="M19 40h26l-3 18H22z" fill="#d8322f"/><path d="M4 18q8-15 24-8L20 22z" fill="#3fb8c4"/><path d="M18 14l8 18" stroke="#c9a06a" stroke-width="2.500"/><circle cx="46" cy="21" r="5" fill="#c4182c"/>',
  regret: '<path d="M18 6h28v8H18z" fill="#c9a54a"/><path d="M14 17q0-3 4-3h28q4 0 4 3v36q0 6-6 6H20q-6 0-6-6z" fill="#8fc232"/><path d="M22 26h20v22H22z" fill="#f1ead8"/><path d="M32 28c6 0 8 4 8 8 0 3-2 4-2 7H26c0-3-2-4-2-7 0-4 2-8 8-8z" fill="#24212b"/><circle cx="28.500" cy="36" r="2.200" fill="#f1ead8"/><circle cx="35.500" cy="36" r="2.200" fill="#f1ead8"/><circle cx="19" cy="52" r="2" fill="#d4ff6a"/><circle cx="45" cy="21" r="2" fill="#d4ff6a"/>',
  water: '<path d="M12 10h40l-5 48H17z" fill="#dff2fb"/><path d="M14 24q9 6 18 0t18 0l-3.500 31H17.500z" fill="#6fc6ec"/><path d="M12 10h40l-.6 6H12.600z" fill="#f7fcff"/>',
  darts: '<g transform="rotate(45 32 32)"><path d="M31 2h2v20h-2z" fill="#d9dbe4"/><path d="M28 20h8v18h-8z" fill="#e0bc56"/><path d="M28 24h8v2h-8zm0 5h8v2h-8zm0 5h8v2h-8z" fill="#7a5a20"/><path d="M31 38h2v10h-2z" fill="#17122a"/><path d="M32 42l12 9v12l-12-6-12 6V51z" fill="#e0533f"/><path d="M31 44h2v16h-2z" fill="#ffd02e"/></g>',
  cue: '<g transform="rotate(45 32 32)"><path d="M30.500-4h3v5h-3z" fill="#3f76a8"/><path d="M30 1h4l1.500 34h-7z" fill="#e0b478"/><path d="M28.500 35h7v3h-7z" fill="#ffd34d"/><path d="M28.500 38h7l1 30h-9z" fill="#4a2c20"/></g><circle cx="49" cy="47" r="9" fill="#1c1c22"/><circle cx="49" cy="45" r="4.500" fill="#f7f3e8"/>',
  zoomies: '<rect x="17" y="6" width="30" height="12" rx="3" fill="#f7f3e8"/><path d="M19 18h26v38q0 4-4 4H23q-4 0-4-4z" fill="#ff8a2b"/><path d="M19 26h26v24H19z" fill="#fff4e2"/><path d="M35 25L24 40h7l-3 13 12-17h-7z" fill="#ffc400"/>',
  moongum: '<path d="M18 4h9v20h-9zm12 4h9v16h-9z" fill="#d8dcf8"/><rect x="13" y="16" width="38" height="44" rx="5" fill="#6f7fe0"/><path d="M39 28a12 12 0 10 3 17 10 10 0 01-3-17z" fill="#fff6c8"/><circle cx="43" cy="30" r="1.800" fill="#fff6c8"/><circle cx="21" cy="52" r="1.500" fill="#fff6c8"/>',
  numbskulls: '<path d="M14 14l4-6 4 5 5-6 5 6 5-6 5 6 4-5 4 6v42q0 5-5 5H19q-5 0-5-5z" fill="#7a4f96"/><path d="M32 23c9 0 13 6 13 12 0 5-4 6-4 11H23c0-5-4-6-4-11 0-6 4-12 13-12z" fill="#f7f3e8"/><circle cx="26.500" cy="36" r="3.500" fill="#24212b"/><circle cx="37.500" cy="36" r="3.500" fill="#24212b"/><path d="M27 46v4m5-4v4m5-4v4" stroke="#24212b" stroke-width="2.500"/>',
  package: '<path d="M7 20h50v36H7z" fill="#c4965f"/><path d="M7 20l6-7h38l6 7z" fill="#dbb07a"/><path d="M28 13h8v43h-8zM7 34h50v7H7z" fill="#e986b0"/><path d="M32 14q-12-14-15-6-1 5 15 6 16-1 15-6-3-8-15 6z" fill="#f2a6c6"/>',
  boombox: '<path d="M14 20V9h36v11h-5v-6H19v6z" fill="#8f94a5"/><rect x="3" y="18" width="58" height="36" rx="5" fill="#59607a"/><circle cx="16" cy="38" r="10" fill="#17122a"/><circle cx="48" cy="38" r="10" fill="#17122a"/><circle cx="16" cy="38" r="4" fill="#e0533f"/><circle cx="48" cy="38" r="4" fill="#e0533f"/><path d="M27 32h10v10H27z" fill="#e8c454"/><path d="M10 22h34v3H10z" fill="#d9dbe4"/><circle cx="53" cy="23.500" r="2.500" fill="#ff3b3b"/>',
  // Things that don't go in your pockets, only in store windows
  talk: '<path d="M8 10h48q4 0 4 4v26q0 4-4 4H30L16 57V44H8q-4 0-4-4V14q0-4 4-4z" fill="#fff4e2"/><circle cx="19" cy="27" r="4" fill="#17122a"/><circle cx="32" cy="27" r="4" fill="#17122a"/><circle cx="45" cy="27" r="4" fill="#17122a"/>',
  file: '<path d="M6 14h20l5 6h27v36H6z" fill="#d8a23a"/><path d="M12 24h40v28H12z" fill="#f7f3e8"/><path d="M6 28h52v28H6z" fill="#ffc94d"/><path d="M16 37h32v10H16z" fill="none" stroke="#c4303b" stroke-width="3"/><path d="M20 42h24" stroke="#c4303b" stroke-width="3"/>',
  vest: '<path d="M16 8h9q7 8 14 0h9l5 14-4 5v29H15V27l-4-5z" fill="#4a4f66"/><path d="M18 27h28v7H18z" fill="#d9dbe4"/><path d="M19 39h11v12H19zm15 0h11v12H34z" fill="#343745"/>',
  ticket: '<g transform="rotate(-10 32 32)"><rect x="8" y="12" width="48" height="40" rx="4" fill="#ffc94d"/><rect x="13" y="29" width="38" height="17" rx="2" fill="#a8adbb"/><path d="M16 18h32v5H16z" fill="#c4303b"/><path d="M19 38l6-5 5 6 6-6 9 6" fill="none" stroke="#fff4e2" stroke-width="4"/></g>',
  wig: '<path d="M32 6c17 0 23 12 22 28-1 9 2 14 4 18-6 4-13 3-16-3 2-10 1-19-4-25-5 5-14 7-19 6 0 7 1 13 3 19-3 6-10 7-16 3 3-5 5-10 4-18C9 18 15 6 32 6z" fill="currentColor"/>',
  car: '<path d="M4 34q1-6 8-7l7-11q2-3 6-3h15q4 0 6 3l7 11q7 1 8 7v11H4z" fill="currentColor"/><path d="M19 26l5-8h7v8zm15 0v-8h6l5 8z" fill="#cfeaff"/><circle cx="17" cy="46" r="7" fill="#17122a"/><circle cx="47" cy="46" r="7" fill="#17122a"/><circle cx="17" cy="46" r="3" fill="#d9dbe4"/><circle cx="47" cy="46" r="3" fill="#d9dbe4"/>',
});
export const icon = (type) => (type ? `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[type]}</svg>` : '');

// ---- Hotbar and inventory ---------------------------------------------------------------
let slots = [], picked = -1, drag = null, onSwap = () => {};

export function setupBag(swap) {
  onSwap = swap;
  for (const id of ['bagHot', 'bagRest', 'bagStash']) {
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
  slots = [...inv.slots];
  slots[INVENTORY.stash] = inv.stash || null;
  lastSel = sel;
  $('hotbar').innerHTML = [0, 1, 2].map((i) => slotHtml(i, sel).replace('<button type="button"', '<div').replace('</button>', '</div>')).join('');
  $('money').textContent = `${dollars(inv.cash)} cash · ${plastic(inv)}`;
  drawPurse(inv);
  drawBag();
}
// People can call themselves <3 if they want to
const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// The card in your wallet, in words
const plastic = (inv) => (inv.card < 0 ? 'no wallet, so no card' : inv.whose ? `${inv.whose}'s card, with ${dollars(inv.card)} left` : inv.frozen ? 'your card is blocked' : `${dollars(inv.card)} left on your card`);
function drawPurse(inv) {
  write('cash', dollars(inv.cash));
  show('debt', inv.debt > 0);
  write('debt', `You owe ${dollars(inv.debt)}${inv.frozen ? ' · Card blocked' : ''}`);
}
// A little +$20 or -$20 next to your cash
export function pop(amount) {
  const el = document.createElement('span');
  el.className = amount < 0 ? 'pop less' : 'pop';
  el.textContent = `${amount < 0 ? '-' : '+'}${dollars(Math.abs(amount))}`;
  $('purse').append(el);
  el.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, offset: 0.6 }, { opacity: 0, transform: 'translateY(-34px)' }], 1500).onfinish = () => el.remove();
}
function drawBag() {
  const n = INVENTORY.hotbar;
  $('bagHot').innerHTML = slots.slice(0, n).map((_, i) => slotHtml(i, lastSel)).join('');
  $('bagRest').innerHTML = slots.slice(n, INVENTORY.stash).map((_, i) => slotHtml(i + n, -1)).join('');
  $('bagStash').innerHTML = slotHtml(INVENTORY.stash, -1);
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
export const timeText = (minutes) => {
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
const RESTING = { work: 'You\'re at work', bed: 'You\'re in bed', cot: 'You\'re in the back room', bunk: 'You\'re in bed, sort of', couch: 'You\'re at a friend\'s place' };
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
  $('dayTitle').textContent = m.morning || m.back ? `Day ${m.day}` : 'After work';
  $('dayTime').textContent = m.back ? timeText(m.back) : m.morning ? '7:00 AM' : '6:00 PM';
  $('dayText').textContent = m.text;
  $('dayMoney').replaceChildren(...m.money.map((line) => { const p = document.createElement('p'); p.textContent = line; p.classList.toggle('plus', line[0] === '+'); return p; }));
  const long = 4200 + m.money.length * 900; // time to read it
  $('day').getAnimations().forEach((a) => a.cancel());
  $('day').animate([{ opacity: 1 }, { opacity: 1, offset: 1 - 1350 / long }, { opacity: 0 }], { duration: long, fill: 'forwards' });
  cardOff = setTimeout(() => show('day', false), long);
}
// What Agnes is waiting for
export function drawJob(job) {
  show('job', !!job);
  if (job) write('job', `${job.text} · ${clock(job.left)}`);
}
// Lights out. With `back` you're waking up again, and `text` is where.
let outOff = 0;
export function blackout(text, back = false) {
  clearTimeout(outOff);
  show('out', !!text);
  if (!text) return;
  $('outText').textContent = text;
  $('out').getAnimations({ subtree: true }).forEach((a) => a.cancel());
  if (!back) { $('out').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, fill: 'forwards' }); return; }
  $('out').animate([{ opacity: 1 }, { opacity: 1, offset: 0.62 }, { opacity: 0 }], { duration: 4200, fill: 'forwards' });
  outOff = setTimeout(() => show('out', false), 4200);
}
// A marker that floats over where you need to go, and slides along the edge of the screen when that's behind you
export function drawGoal(g, vp, which = '') {
  const el = $(which ? `${which}Marker` : 'marker'), on = !!g && g.d > 2.2, put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  el.hidden = !on;
  if (!on) return;
  let [x, y, , depth] = apply(vp, g.x, g.y, g.z);
  if (depth < 0) { x = -x; y = -y; }
  const far = Math.max(Math.abs(x) / 0.9, y > 0 ? y / 0.62 : -y / 0.5);
  const off = depth < 0.1 || far > 1;
  if (off) { x /= far; y /= far; }
  el.classList.toggle('off', off);
  put(el.children[0], g.name);
  put(el.children[1], `${Math.round(g.d)} m`);
  el.style.transform = `translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px) translate(-50%, -100%)`;
}

// ---- Voice chat -------------------------------------------------------------------------
// The little microphone, and whoever is on the walkie-talkie right now
export function drawVoices({ state, how, level, on, open }, names) {
  const el = $('mic'), broken = state === 'broken';
  show('mic', on && (how > 0 || open || broken));
  const looks = how ? (how === 2 ? 'on radio' : 'on') : broken ? 'broken' : '';
  if (el.className !== looks) el.className = looks;
  if (how) el.style.setProperty('--loud', level.toFixed(2));
  const all = names.join('\n');
  show('air', names.length > 0);
  if ($('air').dataset.is === all) return;
  $('air').dataset.is = all;
  $('air').innerHTML = names.map((n) => `<p>${icon('walkie')}${safe(n)}</p>`).join('');
}
// A slider for every friend, in the pause menu
// How loud every friend is. If it's your game you can also kick them out: `kick(id)`
export function drawVolumes(friends, loud, change, kick) {
  show('volumes', friends.length > 0);
  $('volumes').replaceChildren(...friends.map(({ id, name }) => {
    const label = document.createElement('label'), input = document.createElement('input'), key = name.toLowerCase();
    Object.assign(input, { type: 'range', min: 0, max: 2, step: 0.1 });
    input.value = loud[key] ?? 1;
    const say = () => { text.data = input.valueAsNumber ? name : `${name} (muted)`; }, text = document.createTextNode('');
    input.oninput = () => { say(); change(key, input.valueAsNumber); };
    say();
    label.append(text, input);
    if (!kick) return label;
    const row = document.createElement('div'), out = document.createElement('button');
    out.textContent = 'Kick';
    out.title = `Kick ${name} out and change the join code`;
    // The first click only asks
    out.onclick = () => { if (out.dataset.sure) return kick(id); out.dataset.sure = 1; out.textContent = 'Sure?'; setTimeout(() => { delete out.dataset.sure; out.textContent = 'Kick'; }, 3000); };
    row.append(label, out);
    return row;
  }));
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function drawStatus(me, item, tazeLeft, inv, strain, cops, friends, onAir) {
  $('hp').style.width = `${me.hp}%`;
  show('vest', me.vest > 0);
  $('vestBar').style.width = `${me.vest}%`;
  show('rush', me.rush > 0);
  if (me.rush && $('rush').dataset.is !== String(me.rush)) { $('rush').innerHTML = `${icon('coffee')}${me.rush}s`; $('rush').dataset.is = me.rush; }
  $('health').classList.toggle('low', me.hp <= 35);
  show('wanted', me.wanted > 0);
  if (me.wanted) {
    $('wanted').classList.toggle('cool', !me.hot);
    $('stars').textContent = ['', 'WANTED', 'WANTED: ARMED & DANGEROUS', 'ESCAPED PRISONER'][me.wanted];
    $('heat').textContent = me.hot ? 'Cops know where you are' : me.wanted >= 3 ? 'They lost you. Stay out of sight' : `They lost you. Lay low for ${clock(me.left)}`;
    if (me.hot) $('heat').textContent += '. Run, or press E on a cop to bribe them';
  }
  const bar = strain > 0.05 ? strain : me.grab || me.rob, robbing = strain <= 0.05 && !me.grab;
  show('grab', bar > 0.02);
  $('grab').classList.toggle('good', robbing);
  $('grabText').textContent = strain > 0.05 ? 'YOUR HAND IS COMING OFF!' : robbing ? 'FILLING THE BAG. KEEP AIMING!' : 'GETTING CAUGHT. RUN!';
  $('grabBar').style.width = `${Math.min(1, bar) * 100}%`;
  let stuck = '';
  if (me.hold === 'cuff') stuck = 'Someone is cuffing you! Mash <kbd>Space</kbd>';
  else if (me.cuff) stuck = `${me.cuff.hands === 2 ? 'Both hands cuffed' : me.cuff.at ? 'You\'re cuffed to something. Sprinting away is a bad idea' : 'Cuff on one wrist'} · <kbd>F</kbd> to ${me.cuff.hands === 1 && inv.slots.some((i) => i?.type === 'cutters') ? 'cut it off' : 'pick the lock'}`;
  else if (me.jail) stuck = `In the holding cell · Out in ${clock(me.jail)}, or find another way`;
  else if (me.leash) stuck = 'You\'ve got the other cuff. Press <kbd>E</kbd> on a pipe, a lamp post or someone else';
  else if (me.lost) stuck = 'You\'re missing a hand. Take it to the hospital';
  show('stuck', !!stuck);
  if ($('stuck').dataset.is !== stuck) { $('stuck').innerHTML = stuck; $('stuck').dataset.is = stuck; }
  let ammo = '';
  const what = item && ITEMS[item.type], gun = GUNS[item?.type];
  if (gun) ammo = `${me.reload ? '··' : item.ammo} / ${gun.mag}<small>${me.reload ? 'Reloading' : item.ammo ? what.name : 'Press R'}</small>`;
  if (item?.type === 'taser') ammo = `${tazeLeft > 0 ? `${tazeLeft.toFixed(1)}s` : 'READY'}<small>Taser</small>`;
  if (what?.click) ammo = `<small>${what.name}: ${what.click[0].toLowerCase()}${what.click.slice(1)}</small>`;
  if (item?.type === 'gascan') ammo = item.gas ? `${item.gas} / ${FIRE.can}<small>Gas can: hold click to pour it out</small>` : '<small>Your gas can is empty. Fill it up at GAS & SIP</small>'.replace('&', '&amp;');
  if (item?.type === 'bucket' && item.gunk) ammo = 'FULL<small>Bucket of gunk: click to dump it on somebody</small>';
  if (item?.type === 'matches') ammo = me.lit ? `${me.lit}s<small>Click to drop it, or press E on a gas tank</small>` : `${item.left}<small>Matches: click to light one</small>`;
  if (item?.type === 'wallet') ammo = `${dollars(Math.min(inv.cash, MONEY.tip))}<small>Click to drop it · ${safe(plastic(inv))}</small>`;
  if (item?.type === 'scanner') ammo = `${cops}<small>Police scanner: ${cops === 1 ? 'cop' : 'cops'} out there</small>`;
  if (item?.type === 'cutters') ammo = '<small>Bolt cutters: press E on someone in cuffs</small>';
  if (item?.type === 'darts') ammo = `${'➶'.repeat(item.n || 0)}<small>${what.click}</small>`;
  if (item?.type === 'package') ammo = '<small>Agnes\'s package: don\'t let a cop see it</small>';
  else if (what?.hot) ammo = ammo.replace('</small>', '<br>Don\'t let a cop see it</small>');
  if (item?.type === 'walkie') ammo = onAir && friends ? 'ON AIR<small>Everybody with a walkie-talkie hears you</small>' : `<small>${friends ? 'Hold click to talk on the walkie-talkie' : 'Walkie-talkie: nobody\'s on the other end'}</small>`;
  if (item?.type === 'cuffs') ammo = '<small>Handcuffs: press E on someone</small>';
  if (['key', 'paperclip', 'hand'].includes(item?.type)) ammo = `<small>${what.name}</small>`;
  if ($('ammo').innerHTML !== ammo) $('ammo').innerHTML = ammo;
}
const KEYS = {
  walk: 'WASD move · Shift run · Space jump · C crouch · E interact · Q drop · H empty hands · I inventory · M map · R reload',
  gun: 'Click shoot · Right click aim, and rob people up close · R reload · E interact · Q drop · H put it away · I inventory · M map · Shift run',
  drive: 'W gas · S brake and reverse · A/D steer · Space handbrake · H horn · E get out',
  ride: 'Mouse to look and shoot out the window · 1-3 pick an item · R reload · E get out',
  pool: 'Mouse aim · Hold click, then let go to shoot · Right click aim carefully · E stop playing',
};
export function drawRide(car, armed, away, pool, voice) {
  $('keys').classList.toggle('off', away);
  show('ride', !!car);
  show('ammo', !pool);
  show('hotbar', !car?.driving && !pool); // you need both hands, and it's in front of the wheel
  const keys = KEYS[pool ? 'pool' : !car ? (armed ? 'gun' : 'walk') : car.driving ? 'drive' : 'ride'] + (voice ? ` · ${voice}` : '');
  if ($('keys').textContent !== keys) $('keys').textContent = keys;
  if (!car) return;
  $('mph').textContent = car.mph;
  $('carHp').style.width = `${car.hp}%`;
  $('ride').classList.toggle('low', car.hp <= 35);
}
export function prompt(text, rob = false) {
  show('prompt', !!text);
  show('rob', rob);
  if (text && $('promptText').textContent !== text) $('promptText').textContent = text;
}
export function hitMark(head) {
  const m = $('mark');
  m.classList.toggle('head', head);
  m.animate([{ opacity: 1, transform: 'scale(1.2)' }, { opacity: 0, transform: 'scale(0.9)' }], 260);
}
// Somebody got you with all of it
export const gooed = () => $('goo').animate([{ opacity: 0.97, transform: 'none' }, { opacity: 0.9, offset: 0.5, transform: 'translateY(4%)' }, { opacity: 0, transform: 'translateY(16%)' }], 4000);
export const pain = () => $('pain').animate([{ opacity: 1 }, { opacity: 0 }], 550);

// ---- Subtitles: who's talking, and what they say -----------------------------------------
const lines = new Map();
export function drawSubtitles(list) {
  const live = new Set();
  for (const { key, who, text, cop } of list) {
    live.add(key);
    if (lines.has(key)) continue;
    const p = document.createElement('p'), b = document.createElement('b');
    p.className = cop ? 'cop' : '';
    b.textContent = `${who}:`;
    p.append(b, text);
    $('subs').append(p); // the newest one goes at the bottom
    lines.set(key, p);
  }
  for (const [k, el] of lines) if (!live.has(k)) { el.remove(); lines.delete(k); }
}

// ---- Name tags, stuck to people in the 3D world ------------------------------------------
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
    if (el.className !== t.kind) el.className = t.kind;
    if (el.textContent !== t.text) el.textContent = t.text;
    el.style.transform = `translate(${((x + 1) / 2) * w}px, ${((1 - y) / 2) * h}px) translate(-50%, -100%)`;
  }
  for (const [k, el] of tags) if (!live.has(k)) { el.remove(); tags.delete(k); }
}
