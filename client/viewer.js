// Standalone model & city viewer using the real Renderer and draw functions.
// Not linked from the game.
import { Renderer } from './gl.js';
import { skyAt } from './sky.js';
import { drawPerson, drawHands, drawItem, drawUniform } from './models.js';
import { drawCar } from './carmodel.js';
import { mat, copy, mul, move, rotX, rotY, rotZ, scale, perspective } from './math.js';
import { buildCity, PARKED } from '../shared/city.js';
import { UNIFORM } from '../shared/config.js';
import { SEATS } from '../shared/car.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'people';
const subParam = params.get('sub') || '';
const staticMode = params.get('static') !== '0';

const canvas = document.getElementById('view');
const cross = document.getElementById('cross');
const info = document.getElementById('info');
const subBar = document.getElementById('sub');

document.querySelectorAll('#tabs button').forEach((b) => {
  if (b.dataset.v === view) b.classList.add('on');
  b.onclick = () => { location.search = `?view=${b.dataset.v}`; };
});

const gfx = new Renderer(canvas);
const cityMode = view === 'city';
let city = null;
let cityProps = [];
let cityWall = [];

function cookParts(parts) {
  return parts.map((v) => {
    const m = move(mat(), v.x, v.y, v.z);
    if (v.rot) { rotX(m, v.rot[0]); rotY(m, v.rot[1]); rotZ(m, v.rot[2]); }
    return { shape: v.shape, m: scale(m, v.sx, v.sy, v.sz), color: v.color, glow: v.glow, mat: v.mat };
  });
}

if (cityMode) {
  city = buildCity();
  gfx.setCity(city);
  cityProps = city.props.map((p) => ({ ...p, look: cookParts(p.parts) }));
  cityWall = cookParts(city.cellWall.parts);
} else {
  // Studio floor around z = 100 so indoor lighting never applies
  gfx.setCity({
    visuals: [
      { shape: 'box', x: 0, y: -0.25, z: 100, sx: 80, sy: 0.5, sz: 80, color: [0.58, 0.6, 0.64], glow: 0, mat: 0, rot: null },
    ],
    signs: [],
    lights: [],
  });
}

const timeHour = Number(params.get('hour') || (cityMode ? 11 : 11));
gfx.sky = skyAt(timeHour * 60);

// ---- Camera state ---------------------------------------------------------------------
const cam = { x: 0, y: 2, z: 105, yaw: 0, pitch: -0.1, orbit: !cityMode, tx: 0, ty: 1, tz: 100, dist: 6 };

const CITY_SPOTS = {
  street: { label: 'Dale\'s Street', x: 1, y: 3.2, z: 33, yaw: 0.15, pitch: -0.06 },
  bar: { label: 'Dale\'s Bar', x: -1.5, y: 1.75, z: 19.2, yaw: 0.55, pitch: -0.08 },
  station: { label: 'Police Station', x: -16, y: 1.85, z: -18.5, yaw: Math.PI + 0.25, pitch: -0.08 },
  cell: { label: 'Jail Cell', x: -14, y: 1.75, z: -7.5, yaw: Math.PI, pitch: -0.08 },
  mart: { label: 'Tipsy Mart', x: 19.5, y: 1.75, z: 19, yaw: 0.2, pitch: -0.08 },
  bank: { label: 'Bank', x: 5.5, y: 1.85, z: -18.5, yaw: Math.PI, pitch: -0.08 },
  home: { label: 'Apartments', x: 10.5, y: 1.75, z: 42.5, yaw: 0.4, pitch: -0.08 },
  alley: { label: 'Alley & Props', x: 10, y: 2.2, z: 25, yaw: 0.8, pitch: -0.1 },
  overview: { label: 'Overview', x: -42, y: 24, z: 42, yaw: -0.78, pitch: -0.45 },
};

const HANDS_ITEMS = ['gun', 'shotgun', 'tommy', 'blaster', 'shrooms', 'taser', 'beer', 'whiskey', 'cocktail', 'regret', 'water', 'darts', 'cue', 'zoomies', 'moongum', 'numbskulls', 'package', 'boombox', 'soda', 'gascan', 'matches', 'bucket', 'coffee', 'hotdog', 'donuts', 'cuffs', 'walkie', 'wallet', 'scanner', 'cutters', 'key', 'paperclip', 'hand', 'cash', 'torch', ''];
let handItem = params.get('item') ?? 'gun';
let handAds = Number(params.get('ads') || 0);
let carFar = params.get('far') === '1';
let carLights = params.get('lights') !== '0';

function setOrbit(tx, ty, tz, dist, yaw, pitch) {
  cam.orbit = true; cam.tx = tx; cam.ty = ty; cam.tz = tz; cam.dist = dist; cam.yaw = yaw; cam.pitch = pitch;
}
function setFree(x, y, z, yaw, pitch) {
  cam.orbit = false; cam.x = x; cam.y = y; cam.z = z; cam.yaw = yaw; cam.pitch = pitch;
}

if (view === 'people') {
  setOrbit(0, 1.05, 100, 6.2, Math.PI, -0.08);
} else if (view === 'poses') {
  setOrbit(0, 1.0, 100, 8.8, Math.PI, -0.14);
} else if (view === 'items') {
  setOrbit(0, 0.7, 100, 3.6, Math.PI, -0.25);
} else if (view === 'hands') {
  setFree(0, 1.62, 100, 0, 0);
  cross.style.display = 'block';
} else if (view === 'cars') {
  setOrbit(0, 1.0, 100, 12.5, Math.PI + 0.35, -0.22);
} else if (view === 'city') {
  const sp = CITY_SPOTS[subParam] || CITY_SPOTS.street;
  setFree(sp.x, sp.y, sp.z, sp.yaw, sp.pitch);
}

// URL camera overrides
if (params.has('cx')) {
  setFree(
    Number(params.get('cx')),
    Number(params.get('cy') || 2),
    Number(params.get('cz') || 105),
    Number(params.get('yaw') || 0),
    Number(params.get('pitch') || 0),
  );
} else if (params.has('dist')) {
  cam.dist = Number(params.get('dist'));
  if (params.has('yaw')) cam.yaw = Number(params.get('yaw'));
  if (params.has('pitch')) cam.pitch = Number(params.get('pitch'));
  if (params.has('tx')) cam.tx = Number(params.get('tx'));
  if (params.has('ty')) cam.ty = Number(params.get('ty'));
  if (params.has('tz')) cam.tz = Number(params.get('tz'));
}

// Sub-controls
function addBtn(label, onClick, active = false) {
  const b = document.createElement('button');
  b.textContent = label;
  if (active) b.classList.add('on');
  b.onclick = onClick;
  subBar.append(b);
  return b;
}

if (view === 'people') {
  addBtn('Front', () => setOrbit(0, 1.05, 100, 6.2, Math.PI, -0.08));
  addBtn('Back', () => setOrbit(0, 1.05, 100, 6.2, 0, -0.08));
  addBtn('Close Face', () => setOrbit(-1.8, 1.55, 100, 1.7, Math.PI + 0.25, -0.05));
  addBtn('Police & Dale', () => setOrbit(3.8, 1.05, 100, 3.0, Math.PI - 0.25, -0.08));
  addBtn('Far', () => setOrbit(0, 1.2, 100, 22, Math.PI, -0.1));
} else if (view === 'poses') {
  addBtn('Front', () => setOrbit(0, 1.0, 100, 8.8, Math.PI, -0.14));
  addBtn('Side', () => setOrbit(0, 1.0, 100, 8.8, Math.PI / 2, -0.1));
  addBtn('Back', () => setOrbit(0, 1.0, 100, 8.8, 0, -0.14));
} else if (view === 'items') {
  addBtn('All Items', () => setOrbit(0, 0.7, 100, 3.6, Math.PI, -0.25));
  addBtn('Guns Close', () => setOrbit(-1.5, 0.9, 100, 1.5, Math.PI + 0.5, -0.15));
  addBtn('Food Close', () => setOrbit(0.7, 0.5, 100, 1.5, Math.PI - 0.3, -0.25));
} else if (view === 'hands') {
  const sel = document.createElement('select');
  for (const it of HANDS_ITEMS) {
    const o = document.createElement('option');
    o.value = it; o.textContent = it || '(empty)';
    if (it === handItem) o.selected = true;
    sel.append(o);
  }
  sel.onchange = () => { handItem = sel.value; };
  subBar.append(sel);
  const bAds = addBtn(handAds ? 'ADS: ON' : 'ADS: OFF', () => {
    handAds = handAds ? 0 : 1;
    bAds.textContent = handAds ? 'ADS: ON' : 'ADS: OFF';
    bAds.classList.toggle('on', !!handAds);
  }, !!handAds);
} else if (view === 'cars') {
  addBtn('Lineup', () => setOrbit(0, 1.0, 100, 12.5, Math.PI + 0.35, -0.22));
  addBtn('Sedan Close', () => setOrbit(-6.4, 0.9, 100, 4.8, Math.PI + 0.6, -0.2));
  addBtn('Police Close', () => setOrbit(0, 0.9, 100, 4.8, Math.PI + 0.6, -0.2));
  addBtn('Sport Close', () => setOrbit(3.2, 0.9, 100, 4.8, Math.PI + 0.6, -0.2));
  addBtn('Van Close', () => setOrbit(6.4, 1.0, 100, 5.2, Math.PI + 0.6, -0.2));
  addBtn('Driver POV', () => setFree(-0.38, 1.18, 99.9, 0, -0.05));
  const bFar = addBtn(carFar ? 'LOD: Far' : 'LOD: Close', () => {
    carFar = !carFar;
    bFar.textContent = carFar ? 'LOD: Far' : 'LOD: Close';
    bFar.classList.toggle('on', carFar);
  }, carFar);
  const bL = addBtn(carLights ? 'Lights: ON' : 'Lights: OFF', () => {
    carLights = !carLights;
    bL.textContent = carLights ? 'Lights: ON' : 'Lights: OFF';
    bL.classList.toggle('on', carLights);
  }, carLights);
} else if (view === 'city') {
  for (const [k, sp] of Object.entries(CITY_SPOTS)) {
    addBtn(sp.label, () => setFree(sp.x, sp.y, sp.z, sp.yaw, sp.pitch), subParam === k);
  }
  addBtn('Day', () => { gfx.sky = skyAt(11 * 60); });
  addBtn('Evening', () => { gfx.sky = skyAt(18.3 * 60); });
  addBtn('Night', () => { gfx.sky = skyAt(22.5 * 60); });
}

// ---- Mouse & keyboard controls --------------------------------------------------------
let dragging = false, lx = 0, ly = 0;
const keys = new Set();
canvas.addEventListener('mousedown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lx, dy = e.clientY - ly;
  lx = e.clientX; ly = e.clientY;
  cam.yaw -= dx * 0.007;
  cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch - dy * 0.007));
});
canvas.addEventListener('wheel', (e) => {
  if (!cam.orbit) return;
  cam.dist = Math.max(0.8, Math.min(60, cam.dist * (1 + e.deltaY * 0.001)));
}, { passive: true });
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));

// ---- Scene data -----------------------------------------------------------------------
const HAIR_LINEUP = [
  { name: 'bald', look: { style: 'bald', hair: '#3b2b20', skin: '#e8b990', shirt: '#d8553f', pants: '#35425e', wide: 1.02, size: 1 } },
  { name: 'short', look: { style: 'short', hair: '#4a3020', skin: '#d49a6a', shirt: '#3f86c4', pants: '#2f3545', wide: 1, size: 1 } },
  { name: 'long', look: { style: 'long', hair: '#c98838', skin: '#f0c4a0', shirt: '#e0b03a', pants: '#3b4a68', wide: 0.94, size: 0.98 } },
  { name: 'bun', look: { style: 'bun', hair: '#252028', skin: '#9a6644', shirt: '#53a05f', pants: '#2b2d38', wide: 0.96, size: 0.99 } },
  { name: 'mohawk', look: { style: 'mohawk', hair: '#e84078', skin: '#e0ac7e', shirt: '#9458b5', pants: '#22242d', wide: 1.06, size: 1.02 } },
  { name: 'afro', look: { style: 'afro', hair: '#221d1a', skin: '#7c4c30', shirt: '#e07a3a', pants: '#3a465c', wide: 1.04, size: 1.01 } },
  { name: 'clown', look: { style: 'clown', hair: '#ff4838', skin: '#f5e4d4', shirt: '#e08bb0', pants: '#3b6db8', wide: 1.08, size: 1 } },
  { name: 'cap', look: { style: 'cap', hair: '#3a2b1f', skin: '#d8a274', shirt: '#4f9c7a', pants: '#b5443c', wide: 1, size: 1 } },
  { name: 'police', look: { style: 'police', hair: '#2a221c', skin: '#e0ac7e', shirt: '#2b3f73', pants: '#1d2540', wide: 1.04, size: 1.02 } },
  { name: 'dale', look: { style: 'dale', hair: '#7c7670', skin: '#d69e76', shirt: '#5d3b2e', pants: '#2d2a32', wide: 1.15, size: 1.03 } },
  { name: 'vest', look: { style: 'short', hair: '#28242c', skin: '#e0ac7e', shirt: '#2b3f73', pants: '#1d2540', wide: 1.04, size: 1.02, vest: true } },
];

const POSE_LIST = [
  { label: 'idle', pose: '', speed: 0, walk: 0 },
  { label: 'walk', pose: '', speed: 2.2, walk: 0.9 },
  { label: 'run', pose: '', speed: 6.0, walk: 1.1 },
  { label: 'crouch', pose: '', speed: 0, walk: 0, crouch: 1 },
  { label: 'gun', pose: 'gun', speed: 0, walk: 0 },
  { label: 'shotgun', pose: 'shotgun', speed: 0, walk: 0 },
  { label: 'taser', pose: 'taser', speed: 0, walk: 0 },
  { label: 'hands up', pose: 'up', speed: 0, walk: 0 },
  { label: 'cuffed', pose: 'cuffed', speed: 0, walk: 0, flags: 2 },
  { label: 'call', pose: 'call', speed: 0, walk: 0 },
  { label: 'radio', pose: 'radio', speed: 0, walk: 0, voice: 0.7 },
  { label: 'flee', pose: 'flee', speed: 4.4, walk: 1.4 },
  { label: 'sleep', pose: 'sleep', speed: 0, walk: 0 },
  { label: 'stun', pose: 'stun', speed: 0, walk: 0, downFor: 0.4 },
  { label: 'dead', pose: 'dead', speed: 0, walk: 0, downFor: 0.4 },
  { label: 'no hand', pose: 'coffee', speed: 0, walk: 0, flags: 5 },
  { label: 'torch', pose: '', speed: 0, walk: 0, torch: true },
];

const ALL_ITEMS = [
  'gun', 'shotgun', 'taser', 'wallet', 'walkie', 'cuffs', 'key', 'paperclip',
  'hand', 'cash', 'coffee', 'hotdog', 'donuts', 'scanner', 'cutters', 'torch',
];

const CAR_LINEUP = [
  { style: 'sedan', color: '#3f6f9e' },
  { style: 'taxi', color: '#e8b02e' },
  { style: 'police', color: '#22252f' },
  { style: 'sport', color: '#b5443c' },
  { style: 'van', color: '#7f8a70' },
];

// Expose helper for scripting/inspection
window.viewer = {
  gfx,
  cam,
  setCam: setFree,
  setOrbit,
  setHour(h) { gfx.sky = skyAt(h * 60); },
  setHand(item, ads) { handItem = item; handAds = ads; },
  setCar(far, lights) { carFar = far; carLights = lights; },
  stats() {
    const count = (set) => Object.values(set).reduce((a, b) => a + b.count, 0);
    return { still: count(gfx.still), moving: count(gfx.moving), hands: count(gfx.hands) };
  },
};

function makeCamera() {
  if (cam.orbit) {
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    cam.x = cam.tx + sy * cp * cam.dist;
    cam.y = cam.ty - sp * cam.dist;
    cam.z = cam.tz + cy * cp * cam.dist;
  }
  return rotX(rotY(move(mat(), cam.x, cam.y, cam.z), cam.yaw), cam.pitch);
}

let last = performance.now();
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ms - last) / 1000);
  last = ms;
  const t = staticMode ? 1.2 : ms / 1000;

  // WASD movement in free cam
  if (!cam.orbit) {
    const spd = (keys.has('ShiftLeft') ? 16 : 6) * dt;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    if (keys.has('KeyW')) { cam.x += fx * spd; cam.z += fz * spd; }
    if (keys.has('KeyS')) { cam.x -= fx * spd; cam.z -= fz * spd; }
    if (keys.has('KeyA')) { cam.x -= rx * spd; cam.z -= rz * spd; }
    if (keys.has('KeyD')) { cam.x += rx * spd; cam.z += rz * spd; }
    if (keys.has('KeyE')) cam.y += spd;
    if (keys.has('KeyQ')) cam.y -= spd;
  }

  gfx.begin();
  const camera = makeCamera();

  if (view === 'people') {
    const n = HAIR_LINEUP.length;
    HAIR_LINEUP.forEach((entry, i) => {
      const x = (i - (n - 1) / 2) * 0.92;
      drawPerson(gfx, {
        x, y: 0, z: 100, yaw: 0, pitch: 0, speed: 0, walk: 0,
        pose: '', crouch: 0, look: entry.look, t, id: i + 1, flags: 0,
      });
    });
    // Uniform on hanger to the right
    drawUniform(gfx, move(mat(), (n / 2 + 0.6) * 0.92, 1.38, 100), UNIFORM);
  } else if (view === 'poses') {
    POSE_LIST.forEach((ps, i) => {
      const col = i % 8, row = Math.floor(i / 8);
      const x = (col - 3.5) * 1.45, z = 100 + (row - 0.5) * 2.4;
      drawPerson(gfx, {
        x, y: 0, z, yaw: 0, pitch: 0, speed: ps.speed || 0, walk: ps.walk || 0,
        pose: ps.pose, crouch: ps.crouch || 0, downFor: ps.downFor || 0,
        flags: ps.flags || 0, torch: !!ps.torch,
        look: { style: i % 3 === 0 ? 'police' : i % 3 === 1 ? 'short' : 'bun', hair: '#3b281c', skin: '#e0ac7e', shirt: i % 3 === 0 ? '#2b3f73' : '#d8553f', pants: '#273046', wide: 1, size: 1 },
        t, id: 20 + i,
      });
    });
  } else if (view === 'items') {
    ALL_ITEMS.forEach((type, i) => {
      const col = i % 8, row = Math.floor(i / 8);
      const x = (col - 3.5) * 0.62, y = 1.05 - row * 0.65, z = 100;
      const m = rotY(move(mat(), x, y, z), (staticMode ? 0.5 : t * 0.8));
      drawItem(gfx, scale(m, 1.6, 1.6, 1.6), type, { ready: true });
    });
  } else if (view === 'hands') {
    gfx.target = gfx.hands;
    drawHands(gfx, camera, {
      item: handItem || null,
      look: { shirt: '#2b3f73', skin: '#e0ac7e' },
      ads: handAds, kick: 0, lower: 0, use: 0, ready: true, reload: 0, lost: false,
      swayX: 0, swayY: 0, pour: 0,
    });
    gfx.target = gfx.moving;
  } else if (view === 'cars') {
    CAR_LINEUP.forEach((c, i) => {
      const x = (i - 2) * 3.2, z = 100;
      const w = move(mat(), x, 0, z);
      const b = copy(w);
      drawCar(gfx, {
        style: c.style, color: c.color, hp: 100, steer: 0.2, spin: 0,
        on: carLights, brakes: carLights, back: carLights, siren: c.style === 'police' && carLights,
        sway: [0, 0], speed: 10,
      }, w, b, t, !carFar);
      // Put a driver in the police car so we can check seating/hands on wheel/roof clearance
      if (c.style === 'police') {
        const s = SEATS[0];
        drawPerson(gfx, {
          look: { style: 'police', hair: '#2a221c', skin: '#e0ac7e', shirt: '#2b3f73', pants: '#1d2540', wide: 1, size: 1 },
          base: move(copy(b), s.x, -0.44, s.z), seat: 0, turn: 0, wheel: 0.2 * 2.6,
          pose: '', speed: 0, walk: 0, pitch: 0, flags: 0, t, id: 99,
        });
      }
    });
  } else if (view === 'city') {
    // Draw city props and cell wall
    const put = (list, base) => { for (const v of list) gfx.add(v.shape, mul(base, v.m), v.color, v.glow, v.mat); };
    for (const p of cityProps) put(p.look, move(mat(), p.x, 0, p.z));
    put(cityWall, mat());
    // Draw parked cars
    PARKED.forEach((p, i) => {
      const m = rotY(move(mat(), p.x, 0, p.z), p.yaw);
      const d = Math.hypot(p.x - cam.x, p.z - cam.z);
      drawCar(gfx, {
        style: p.style, color: p.color, hp: 100, steer: 0, spin: 0,
        on: false, brakes: false, back: false, siren: false, sway: [0, 0], speed: 0,
      }, m, m, t, d < 22);
    });
  }

  const aspect = Math.max(0.2, innerWidth / Math.max(1, innerHeight));
  const fov = view === 'hands' ? (handAds ? (handItem === 'shotgun' ? 1.02 : 0.85) : 1.22) : 0.95;
  gfx.draw({
    camera,
    projection: perspective(fov, aspect, 0.06, 450),
    handProjection: view === 'hands' ? perspective(0.96 + (0.8 - 0.96) * handAds, aspect, 0.01, 5) : null,
  });

  const st = window.viewer.stats();
  info.textContent = `${view} | shapes: still=${st.still} moving=${st.moving} hands=${st.hands} | cam=(${cam.x.toFixed(1)}, ${cam.y.toFixed(1)}, ${cam.z.toFixed(1)}) yaw=${cam.yaw.toFixed(2)}`;
}

requestAnimationFrame(frame);
