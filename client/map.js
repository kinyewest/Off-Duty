// The map (M): the whole city from above, where everybody is, and a pin you can put anywhere.
import { MAP, ROADS, BLOCKS, AREAS, HALF, areaAt } from '../shared/map.js';
import { SHOPS } from '../shared/shops.js';
import { HOME } from '../shared/home.js';
import { POLICE, WING } from '../shared/city.js';
import { LAUNDRY } from '../shared/town.js';
import { inSewer } from '../shared/sewer.js';
import { BIL, inOther } from '../shared/otherside.js';
import { nice, manholes } from './sewer.js';
import { $ } from './ui.js';

const WIDE = MAP.x1 - MAP.x0, TALL = MAP.z1 - MAP.z0, EDGE = 14; // meters of water and trees around it
const GREEN = { park: '#5d9a52', houses: '#6f9a5c', graves: '#5b8052', school: '#6f9a5c', fair: '#b39a70' };
// The places worth a number on the map
const PLACES = [
  { name: 'Dale\'s Bar', x: -2, z: 13, at: [-2, 23] },
  { name: 'Your building', x: (HOME.x0 + HOME.x1) / 2, z: 43, at: [(HOME.x0 + HOME.x1) / 2, 35.6] },
  { name: 'Police station', x: -21, z: -14, at: [-16, -24.4] },
  { name: 'Bilbottom', x: BIL.x, z: BIL.z, at: [BIL.x, BIL.z + 1.6] },
  { name: 'Laundromat', x: (LAUNDRY.x0 + LAUNDRY.x1) / 2, z: 42, at: [LAUNDRY.door, 35.6] },
  ...Object.values(SHOPS).filter((s) => !s.street).map((s) => {
    const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[s.face];
    return { name: named(s.name), x: s.x - dx * 3, z: s.z - dz * 3, at: [s.x + dx * 1.4, s.z + dz * 1.4] };
  }),
];
function named(s) { return s.toLowerCase().replace(/(^|[\s&])([a-z])/g, (_, a, b) => a + b.toUpperCase()); }

let paper, pin = null, city, hover = -1, hoverAt = null;
export const pinned = () => pin;
export function setPin(x, z, name = 'Your pin') {
  pin = x === null ? null : { x, z, name, y: 2.2 };
  $('mapClear').hidden = !pin;
}

export function setupMap(c) {
  city = c;
  setPin(null);
  $('mapList').replaceChildren(...PLACES.map((p, i) => {
    const b = document.createElement('button'), n = document.createElement('b');
    b.type = 'button';
    n.textContent = i + 1;
    b.append(n, p.name);
    b.onclick = () => (pin?.name === p.name ? setPin(null) : setPin(...p.at, p.name));
    b.onmouseenter = b.onfocus = () => { hover = i; };
    b.onmouseleave = b.onblur = () => { hover = -1; };
    return b;
  }));
  $('mapClear').onclick = () => setPin(null);
  const under = (e) => { const r = $('mapView').getBoundingClientRect(); return [MAP.x0 - EDGE + ((e.clientX - r.left) / r.width) * (WIDE + EDGE * 2), MAP.z0 - EDGE + ((e.clientY - r.top) / r.height) * (TALL + EDGE * 2)]; };
  $('mapView').onmousemove = (e) => { hoverAt = under(e); };
  $('mapView').onmouseleave = () => { hoverAt = null; };
  $('mapView').onclick = (e) => {
    const [x, z] = under(e);
    if (pin && Math.hypot(pin.x - x, pin.z - z) < 7) return setPin(null);
    const hole = manholes.find((h) => Math.hypot(h.x - x, h.z - z) < 6);
    if (hole) return setPin(hole.x, hole.z, `Manhole: ${nice(hole.name)}`);
    const near = PLACES.map((p) => [Math.hypot(p.x - x, p.z - z), p]).sort((a, b) => a[0] - b[0])[0];
    if (near[0] < 5) return setPin(...near[1].at, near[1].name);
    setPin(Math.min(MAP.x1 - 1, Math.max(MAP.x0 + 1, x)), Math.min(MAP.z1 - 1, Math.max(MAP.z0 + 1, z)));
  };
}

// The part that never changes only gets drawn once per size
function drawPaper(w, h, k) {
  paper = Object.assign(document.createElement('canvas'), { width: w, height: h, k });
  const g = paper.getContext('2d'), X = (x) => (x - MAP.x0 + EDGE) * k, Z = (z) => (z - MAP.z0 + EDGE) * k, rect = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k); };
  g.fillStyle = '#3f6b43'; g.fillRect(0, 0, w, h);
  rect(MAP.x1, MAP.z0 - EDGE, MAP.x1 + EDGE, MAP.z1 + EDGE, '#2f6f93');
  rect(MAP.x0, MAP.z0, MAP.x1, MAP.z1, '#77727f');
  for (const b of BLOCKS) rect(b.x0 + 2, b.z0 + 2, b.x1 - 2, b.z1 - 2, GREEN[b.kind] || '#68636f');
  // Every building, from its walls
  for (const s of city.solids) {
    if (s.glass || s.x0 > 900 || s.y0 > 1 || s.y1 < 3 || s.x1 - s.x0 < 2.5 || s.z1 - s.z0 < 2.5) continue;
    rect(s.x0, s.z0, s.x1, s.z1, s.y1 > 24 ? '#b9b3c9' : s.y1 > 12 ? '#a39db2' : '#8f899c');
  }
  rect(-12, 5, 8, 21, '#d9603f');
  for (const b of [POLICE, WING]) rect(b.x0, b.z0, b.x1, b.z1, '#4f7fd0');
  for (const r of ROADS) r.x !== undefined ? rect(r.x - HALF, r.from - HALF, r.x + HALF, r.to + HALF, '#2c2738') : rect(r.from - HALF, r.z - HALF, r.to + HALF, r.z + HALF, '#2c2738');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.max(8, 5.4 * k)}px "Segoe UI", sans-serif`; g.fillStyle = '#c9bccb';
  for (const r of ROADS) {
    const v = r.x !== undefined, mid = v ? [-89, 89, 153, -153, 0].find((z) => z > r.from + 14 && z < r.to - 14) ?? (r.from + r.to) / 2 : [-119, 119, 190, -190, 0].find((x) => x > r.from + 14 && x < r.to - 14) ?? (r.from + r.to) / 2;
    g.save(); g.translate(v ? X(r.x) : X(mid), v ? Z(mid) : Z(r.z)); if (v) g.rotate(-Math.PI / 2); g.fillText(r.name, 0, 0.5); g.restore();
  }
  g.font = `900 ${Math.max(11, 8.5 * k)}px "Arial Black", sans-serif`; g.lineWidth = 4; g.strokeStyle = 'rgb(23 18 42 / 0.8)'; g.fillStyle = '#ffc94d'; g.lineJoin = 'round';
  for (const a of AREAS) { if (a.name === 'OLD TOWN') continue; g.strokeText(a.name, X(a.x), Z(a.z)); g.fillText(a.name, X(a.x), Z(a.z)); }
}

// `dots`: [{ x, z, yaw, name, color, car }]
export function drawMap(dots, goals) {
  const el = $('mapView'), box = el.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
  if (!w || !h) return;
  const k = w / (WIDE + EDGE * 2), X = (x) => (x - MAP.x0 + EDGE) * k, Z = (z) => (z - MAP.z0 + EDGE) * k;
  if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
  if (paper?.width !== w || paper.height !== h) drawPaper(w, h, k);
  const g = el.getContext('2d');
  g.drawImage(paper, 0, 0);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const label = (text, x, z, c) => { g.font = `800 ${13 * dpr}px "Segoe UI", sans-serif`; const half = g.measureText(text).width / 2 + 4; x = Math.min(w - half, Math.max(half, x)); g.lineWidth = 4 * dpr; g.strokeStyle = '#17122a'; g.strokeText(text, x, z); g.fillStyle = c; g.fillText(text, x, z); };
  // Manholes. The one you're pointing at says its name
  for (const h of manholes) {
    const near = hoverAt && Math.hypot(hoverAt[0] - h.x, hoverAt[1] - h.z) < 6, r = (near ? 7 : 4.5) * dpr;
    g.beginPath(); g.arc(X(h.x), Z(h.z), r, 0, 7); g.fillStyle = '#a6c03a'; g.strokeStyle = '#17122a'; g.lineWidth = 2 * dpr; g.fill(); g.stroke();
    if (near) label(`Manhole: ${nice(h.name)}`, X(h.x), Z(h.z) - 16 * dpr, '#c8e05a');
  }
  PLACES.forEach((p, i) => {
    const on = hover === i || pin?.name === p.name, r = (on ? 11 : 7.5) * dpr;
    g.beginPath(); g.arc(X(p.x), Z(p.z), r, 0, 7); g.fillStyle = on ? '#ffc94d' : '#fff4e2'; g.fill();
    g.font = `900 ${(on ? 13 : 9.5) * dpr}px "Segoe UI", sans-serif`; g.fillStyle = '#17122a'; g.fillText(i + 1, X(p.x), Z(p.z) + 0.5 * dpr);
  });
  if (hover >= 0) label(PLACES[hover].name, X(PLACES[hover].x), Z(PLACES[hover].z) - 21 * dpr, '#ffc94d');
  for (const o of [...goals, pin && { ...pin, color: '#5fe8ff' }]) {
    if (!o || o.x > 900) continue;
    const x = X(o.x), z = Z(o.z), s = 8 * dpr;
    g.beginPath(); g.moveTo(x, z); g.lineTo(x - s, z - s * 1.7); g.arc(x, z - s * 1.9, s, Math.PI, 0); g.closePath();
    g.fillStyle = o.color; g.strokeStyle = '#17122a'; g.lineWidth = 2 * dpr; g.fill(); g.stroke();
    label(o.name, x, z - s * 4, o.color);
  }
  for (const d of dots) {
    const s = (d.car ? 6 : 9) * dpr;
    g.save(); g.translate(X(d.x), Z(d.z)); g.strokeStyle = '#17122a'; g.lineWidth = 2.5 * dpr; g.fillStyle = d.color; g.beginPath();
    if (d.car) g.roundRect(-s, -s * 0.65, s * 2, s * 1.3, s * 0.4);
    else { g.rotate(-d.yaw); g.moveTo(0, -s * 1.3); g.lineTo(s * 0.9, s); g.lineTo(0, s * 0.5); g.lineTo(-s * 0.9, s); g.closePath(); }
    g.stroke(); g.fill(); g.restore();
    if (d.name) label(d.name, X(d.x), Z(d.z) + s * 2.2, d.color);
  }
}

// Which part of town this is, for the corner of the screen. It speaks up when that changes.
let area = '';
export function drawArea(x, z) {
  const now = inSewer(x, z) ? 'The Sewer' : inOther(x, z) ? 'Not Tipsy City' : x > 900 ? '' : named(areaAt(x, z)), el = $('area');
  if (now === area) return;
  area = now;
  el.textContent = now;
  el.animate([{ color: '#ffc94d', transform: 'translateX(-6px)' }, { color: '#ffc94d', transform: 'none', offset: 0.1 }, { color: '#ffc94d', offset: 0.7 }, {}], 3500);
}
