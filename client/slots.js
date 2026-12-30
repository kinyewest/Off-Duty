// The 5 save slots in the menu: go on with one, start a new one, or throw one away.
import { $, dollars, timeText } from './ui.js';

const LONG_AGO = 7 * 24 * 3600;
function ago(when) {
  const s = Math.max(0, (Date.now() - when) / 1000), of = (n, what) => `${n} ${what}${n === 1 ? '' : 's'} ago`;
  if (s < 90) return 'just now';
  if (s < 3600) return of(Math.round(s / 60), 'minute');
  if (s < 24 * 3600) return of(Math.round(s / 3600), 'hour');
  return s < LONG_AGO ? of(Math.round(s / 86400), 'day') : new Date(when).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

let sureOff = 0;
export function closeSlots() {
  clearTimeout(sureOff);
  $('slots').hidden = true;
  $('menuMain').hidden = false;
}
export const slotsOpen = () => !$('slots').hidden;

// `play(slot)` starts it, and `erase(slot)` gives back the list without it
export function openSlots(title, saves, { play, erase }) {
  clearTimeout(sureOff);
  $('menuMain').hidden = true;
  $('slots').hidden = false;
  $('slotsTitle').textContent = title;
  const add = (to, tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; to.append(e); return e; };
  $('slotList').replaceChildren(...saves.map((s, i) => {
    const row = document.createElement('div'), b = add(row, 'button'), slot = i + 1, words = document.createElement('span');
    add(b, 'kbd', slot);
    b.append(words);
    add(words, 'b', s ? s.newer ? 'Newer version' : `Day ${s.day} · ${timeText(s.clock)}` : 'New game');
    b.classList.toggle('empty', !s);
    b.disabled = !!s?.newer;
    b.onclick = () => play(slot);
    if (s) {
      add(words, 'small', s.newer ? 'Get the newest Off Duty to play this one' : `${s.who.length > 3 ? `${s.who.slice(0, 2).join(', ')} and ${s.who.length - 2} more` : s.who.join(', ')} · ${dollars(s.cash)} · ${ago(s.saved)}`);
      const x = add(row, 'button', 'Delete', 'erase');
      x.onclick = async () => {
        if (!x.classList.contains('sure')) {
          // Click it twice, so nobody loses a save by accident
          x.classList.add('sure');
          x.textContent = 'Sure?';
          clearTimeout(sureOff);
          sureOff = setTimeout(() => { x.classList.remove('sure'); x.textContent = 'Delete'; }, 2500);
          return;
        }
        openSlots(title, await erase(slot), { play, erase });
      };
    }
    return row;
  }));
}
