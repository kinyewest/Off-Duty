// What the world looks like after a few drinks, or after whatever Kev sold you. The meter in the corner is here too.
import { BUZZ, DRUGS, ITEMS } from '../shared/config.js';
import { howDrunk, wobble } from '../shared/buzz.js';
import { lerp } from './math.js';
import { $, icon } from './ui.js';

let woozy = 0, high = 0, sore = 0, was = [0, 0], look = '';
export const tipsy = () => woozy;
export function soberUp() { woozy = high = sore = 0; was = [0, 0]; tintView(''); $('buzz').hidden = $('sick').hidden = true; }

// Your head doesn't stay where you put it: how far your view drifted since the last frame, [sideways, up].
// Holding something steady takes some effort even when you're sober, and `steady` says how hard you're trying.
export function drift(t, dt, s, steady) {
  const k = 1 - Math.exp(-1.6 * dt);
  woozy = lerp(woozy, wobble(s), k);
  high = lerp(high, Object.keys(s.trip || {}).length ? Math.min(1, s.high / 60) : 0, k);
  sore = lerp(sore, s.head > 0 ? 1 : 0, k);
  const far = woozy * 0.055 + steady * (0.0075 + woozy * 0.012);
  const now = [(Math.sin(t * 0.83) + Math.sin(t * 1.37 + 2)) * far, (Math.sin(t * 1.13 + 1) + Math.sin(t * 0.61)) * far * 0.6];
  const moved = [now[0] - was[0], now[1] - was[1]];
  was = now;
  return moved;
}

// How crooked your head is, and how much wider or narrower everything looks
export const tilted = (t) => Math.sin(t * 0.71) * woozy * 0.12 + Math.sin(t * 1.9) * high * 0.012;
export const stretched = (t) => Math.sin(t * 0.93) * woozy * 0.13 + Math.sin(t * 2.2) * high * 0.05 + sore * Math.max(0, Math.sin(t * 6.8)) ** 6 * -0.045;

// The feet: which way they'd rather go, and how fast
export const stumble = (t) => (Math.sin(t * 1.21) * 0.6 + Math.sin(t * 2.63 + 1) * 0.4) * woozy;
// The wheel: it wanders off, and it listens late
let wheel = 0;
export function steering(want, t, dt) {
  if (woozy < 0.01) { wheel = want; return want; }
  wheel = lerp(wheel, want, 1 - Math.exp(-lerp(16, 2.6, woozy) * dt));
  return Math.max(-1, Math.min(1, wheel + (Math.sin(t * 1.05) * 0.6 + Math.sin(t * 2.4 + 1) * 0.4) * woozy * 0.75));
}

function tintView(text) {
  if (look === text) return;
  look = text;
  $('view').style.filter = text;
}
// Rounded, so it only changes a few times a second
export function drawBuzz(s, t) {
  const n = (v, step) => (Math.round(v / step) * step).toFixed(2), list = [];
  const blur = woozy > 0.12 ? woozy * (1.1 + Math.sin(t * 0.8) * 0.9) : 0;
  if (blur > 0.2) list.push(`blur(${n(blur, 0.25)}px)`);
  if (high > 0.05) {
    if (s.trip.numbskulls) list.push(`grayscale(${n(high * 0.5, 0.1)}) contrast(1.15)`);
    else if (s.trip.shrooms) list.push(`hue-rotate(${n(Math.sin(t * 0.9) * 110 * Math.min(1, s.high / 80), 5)}deg) saturate(${n(1.3 + s.high * 0.012, 0.1)})`);
    else if (s.trip.moongum) list.push(`hue-rotate(${n(Math.sin(t * 0.6) * 75 * high, 5)}deg) saturate(1.4)`);
    else list.push(`saturate(${n(1 + high * 0.9, 0.1)}) contrast(1.1)`);
  } else if (sore > 0.1) list.push(`brightness(${n(1 + sore * 0.22, 0.05)}) contrast(0.92)`);
  tintView(list.join(' '));

  // Only there while something's coming up
  const full = s.spill > 0;
  $('sick').hidden = !s.sick;
  $('sick').classList.toggle('full', full);
  $('sickBar').style.width = `${s.sick}%`;
  const say = full ? `Press G to throw up. You can hold it for ${s.spill}s` : s.sick >= 60 ? 'You don\'t feel so good' : 'Your stomach gurgles';
  if ($('sickSay').textContent !== say) $('sickSay').textContent = say;

  const on = s.drunk > 0 || s.high > 0 || s.slow > 0 || s.head > 0;
  $('buzz').hidden = !on;
  if (!on) return;
  const word = s.drunk > 0 ? howDrunk(s.drunk) : s.high > 0 ? 'HIGH' : s.head > 0 ? 'HUNGOVER' : 'COMING DOWN';
  if ($('buzzWord').textContent !== word) $('buzzWord').textContent = word;
  $('buzz').classList.toggle('bad', s.drunk >= BUZZ.wasted);
  $('buzzDrunk').style.width = `${Math.min(100, s.drunk)}%`;
  $('buzzHigh').style.width = `${Math.min(100 - Math.min(100, s.drunk), s.high)}%`;
  const rows = Object.entries(s.trip).map(([type, left]) => `${icon(type)}<span>${ITEMS[type].name} ${left}s</span>`);
  if (s.slow > 0 && !s.trip.zoomies) rows.push(`${icon('zoomies')}<span>Zoomed out ${Math.min(s.slow, DRUGS.zoomies.crash)}s</span>`);
  if (s.head > 0) rows.push(`${icon('water')}<span>Your head hurts. Coffee or water helps</span>`);
  const html = rows.map((r) => `<p>${r}</p>`).join('');
  if ($('buzzNow').dataset.is !== html) { $('buzzNow').innerHTML = html; $('buzzNow').dataset.is = html; }
}
