// What cars look like, inside and out, built from crisp flat-shaded low-poly shapes.
// The front is -z and the origin is on the ground in the middle of the car.
import { CAR, CAR_STYLES } from '../shared/config.js';
import { mat, copy, mul, move, rotX, rotY, rotZ, scale } from './math.js';

const DARK = '#16171d', WELL = '#0b0b0f', TRIM = '#c6cbd6', CLOTH = '#473c46', INSIDE = '#292630', GLASS = '#93b0d4', CHROME = '#dce2ec';
const models = {};

// Parts that don't move on their own. `color` can be 'paint', which is whatever color this car is.
// `near` parts are only worth drawing up close.
function build(style) {
  const parts = [], [roof, r0, r1] = CAR_STYLES[style].roof;
  const put = (near, shape, x, y, z, sx, sy, sz, color, { rx = 0, ry = 0, rz = 0, glow = 0, when = '' } = {}) => {
    const m = move(mat(), x, y, z);
    if (ry) rotY(m, ry);
    if (rx) rotX(m, rx);
    if (rz) rotZ(m, rz);
    parts.push({ shape, m: scale(m, sx, sy, sz), color, glow, when, near });
  };
  const far = (...a) => put(false, ...a), near = (...a) => put(true, ...a);
  const both = (fn) => { fn(-1); fn(1); };
  // A crisp angled pillar from one point to another, for the window frames (windows stay open!)
  const post = (x0, y0, z0, x1, y1, z1, w, color) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz);
    far('box', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, l + 0.05, w * 1.15, color, { rx: Math.atan2(dz, dy), rz: -Math.asin(dx / l) });
  };
  const police = style === 'police', van = style === 'van', sport = style === 'sport', taxi = style === 'taxi';
  const door = police ? '#f2f3f7' : 'paint';
  const roofCol = police ? '#f2f3f7' : 'paint';
  const tail = van ? 1.08 : sport ? 0.94 : 0.96;

  // ---- Chassis & Body Shell -----------------------------------------------------------
  far('box', 0, 0.3, 0, 1.68, 0.1, 4.12, DARK); // underbody
  // Sculpted sloped nose / engine bay
  far('hood', 0, 0.6, -1.5, 1.9, sport ? 0.6 : 0.66, 1.48, 'paint');
  far('bevel', 0, van ? 0.93 : sport ? 0.85 : 0.89, -1.38, 1.56, 0.13, 1.24, 'paint'); // hood crown ridge
  // Rear deck / trunk
  far('trunk', 0, 0.28 + (tail - 0.28) / 2, 1.72, 1.9, tail - 0.26, 1.02, 'paint');

  both((s) => {
    // Sculpted lower side doors & rocker panels
    far('bevel', s * 0.89, 0.6, 0.25, 0.14, 0.68, 2.38, door);
    far('box', s * 0.91, 0.29, 0, 0.11, 0.11, 2.52, DARK); // rocker skirt
    if (!taxi) near('box', s * 0.962, 0.56, 0.25, 0.016, 0.04, 2.26, sport ? DARK : TRIM); // side body molding
    // Door seams & handles
    near('box', s * 0.96, 0.62, 0.42, 0.012, 0.54, 0.015, DARK);
    near('box', s * 0.96, 0.62, -0.72, 0.012, 0.52, 0.015, DARK);
    for (const z of [0.24, 1.0]) near('bevel', s * 0.97, 0.79, z, 0.032, 0.036, 0.16, sport ? DARK : CHROME);
    // Flared low-poly wheel arches & dark wheel wells
    for (const z of [-CAR.axle, CAR.axle]) {
      far('cyl', s * 0.945, 0.4, z, 0.8, 0.03, 0.8, WELL, { rz: Math.PI / 2 });
      near('arc', s * 0.94, 0.46, z, 0.92, 0.72, 0.11, 'paint', { ry: Math.PI / 2 });
    }
    // Headlights (beveled housing + bright lens + amber turn signal)
    far('box', s * 0.67, 0.67, -2.18, 0.4, 0.22, 0.08, DARK);
    far('bevel', s * 0.67, 0.67, -2.21, 0.35, 0.17, 0.08, '#fff5d4', { glow: 0.25, when: 'on' });
    near('bevel', s * 0.67, 0.52, -2.21, 0.22, 0.068, 0.07, '#ffb347', { glow: 0.3 });
    // Taillights & reverse lights
    far('box', s * 0.69, 0.72, 2.18, 0.42, 0.2, 0.08, DARK);
    far('bevel', s * 0.69, 0.72, 2.21, 0.37, 0.15, 0.08, '#e03038', { glow: 0.45, when: 'brakes' });
    near('bevel', s * 0.41, 0.72, 2.21, 0.14, 0.12, 0.08, '#f4f4ec', { glow: 0.05, when: 'back' });
    // Angular low-poly side mirrors
    near('box', s * 0.96, 0.97, -0.62, 0.08, 0.036, 0.045, DARK);
    near('bevel', s * 1.04, 1.0, -0.62, 0.18, 0.12, 0.095, 'paint');
    near('box', s * 1.04, 1.0, -0.57, 0.14, 0.085, 0.01, GLASS, { glow: 0.15 });
  });

  // The little door you put gas in
  near('box', -0.957, 0.86, 1.5, 0.03, 0.2, 0.22, DARK);
  near('bevel', -0.972, 0.86, 1.5, 0.028, 0.16, 0.18, 'paint');
  near('box', -0.988, 0.86, 1.43, 0.012, 0.05, 0.02, CHROME);

  // Bumpers, grille & license plates
  const bumpCol = police || sport ? DARK : TRIM;
  far('bevel', 0, 0.4, -2.2, 1.9, 0.21, 0.2, bumpCol);
  far('bevel', 0, 0.4, 2.2, 1.9, 0.21, 0.2, bumpCol);
  far('box', 0, 0.65, -2.22, 0.88, 0.22, 0.04, DARK);
  for (let i = 0; i < 4; i++) near('box', 0, 0.58 + i * 0.046, -2.24, 0.84, 0.016, 0.014, sport ? '#353844' : CHROME);
  near('box', 0, 0.56, 2.23, 0.42, 0.15, 0.02, '#f4f0e4');
  near('box', 0, 0.56, 2.242, 0.3, 0.05, 0.006, '#2a3a5e');
  near('box', 0, 0.4, -2.305, 0.42, 0.13, 0.02, '#f4f0e4');
  if (!sport) near('hex', -0.54, 0.31, 2.22, 0.085, 0.15, 0.085, TRIM, { rx: Math.PI / 2 }); // exhaust pipe

  // ---- Roof & Open Window Pillars -----------------------------------------------------
  const back = van ? 2.12 : 1.62;
  far('roofcap', 0, roof + 0.01, (r0 + r1) / 2, 1.56, 0.13, r1 - r0 + 0.14, roofCol);
  near('box', 0, roof - 0.055, (r0 + r1) / 2, 1.32, 0.02, r1 - r0 - 0.1, '#d8cfc4'); // headliner
  both((s) => {
    post(s * 0.82, 0.9, -0.9, s * 0.69, roof, r0, 0.068, roofCol);
    post(s * 0.86, 0.9, 0.5, s * 0.71, roof, 0.46, 0.058, roofCol);
    post(s * 0.84, 0.92, back, s * 0.7, roof, r1, 0.08, roofCol);
    if (van) post(s * 0.86, 0.9, 1.3, s * 0.71, roof, 1.28, 0.058, roofCol);
  });
  near('bevel', 0, roof - 0.09, r0 + 0.1, 1.2, 0.032, 0.18, '#b9afa6'); // sun visors

  // ---- Interior (driver view & passengers) --------------------------------------------
  far('box', 0, 0.34, 0.2, 1.68, 0.04, 2.3, INSIDE); // floor
  far('box', 0, 0.58, -0.75, 1.7, 0.5, 0.04, INSIDE); // firewall
  far('bevel', 0, 0.8, -0.74, 1.72, 0.3, 0.44, INSIDE); // dashboard
  near('bevel', -0.38, 0.955, -0.7, 0.48, 0.125, 0.29, DARK); // instrument hood
  near('box', 0, 0.62, -0.4, 0.24, 0.4, 0.44, INSIDE); // center console
  near('hex', 0, 0.87, -0.32, 0.02, 0.14, 0.02, TRIM, { rx: 0.15 }); // gear shifter stalk
  near('puff', 0, 0.95, -0.31, 0.055, 0.055, 0.055, DARK); // shift knob
  near('box', 0, 0.84, -0.515, 0.25, 0.095, 0.022, DARK); // radio bezel
  near('box', -0.02, 0.85, -0.528, 0.14, 0.035, 0.01, '#ffb347', { glow: 1.1, when: 'dash' });
  for (const x of [-0.09, 0.09]) near('hex', x, 0.845, -0.52, 0.036, 0.05, 0.036, TRIM, { rx: Math.PI / 2 });
  near('bevel', 0.42, 0.8, -0.53, 0.44, 0.14, 0.032, '#38333f'); // glovebox
  both((s) => {
    near('box', s * 0.82, 0.62, 0.25, 0.022, 0.5, 2.1, '#3b343d'); // door cards
    near('bevel', s * 0.8, 0.74, 0.1, 0.075, 0.062, 0.52, CLOTH); // armrests
    far('bevel', s * 0.39, 0.42, 0.12, 0.52, 0.22, 0.56, CLOTH); // seat cushion
    far('bevel', s * 0.39, 0.78, 0.42, 0.5, 0.68, 0.15, CLOTH, { rx: 0.16 }); // seat back
    near('bevel', s * 0.39, 1.16, 0.48, 0.26, 0.17, 0.1, CLOTH, { rx: 0.16 }); // headrest
  });
  far('bevel', 0, 0.42, 1.0, 1.56, 0.22, 0.52, CLOTH); // rear bench
  far('bevel', 0, 0.76, 1.3, 1.56, 0.62, 0.16, CLOTH, { rx: 0.18 });
  near('box', 0, roof - 0.15, r0 + 0.02, 0.018, 0.12, 0.018, DARK);
  near('bevel', 0, roof - 0.2, r0 + 0.02, 0.27, 0.075, 0.036, DARK);
  near('box', 0, roof - 0.2, r0 + 0.041, 0.24, 0.055, 0.004, GLASS, { glow: 0.25 });

  // ---- Style-Specific Details ---------------------------------------------------------
  if (taxi) {
    far('wedge', 0, roof + 0.15, 0.25, 0.64, 0.2, 0.26, '#ffe998', { glow: 0.9 }); // angled TAXI roof sign
    near('box', 0, roof + 0.14, 0.12, 0.38, 0.055, 0.02, DARK);
    near('box', 0, roof + 0.14, 0.38, 0.38, 0.055, 0.02, DARK);
    both((s) => { for (let i = 0; i < 12; i++) near('box', s * 0.962, 0.52 + (i % 2) * 0.07, -0.78 + i * 0.18, 0.014, 0.07, 0.18, i % 2 ? '#f4f2ea' : DARK); });
  }
  if (police) {
    // Low-poly cruiser lightbar + push bumper + spotlight + gold star badges
    far('bevel', 0, roof + 0.095, 0.2, 1.2, 0.055, 0.28, DARK);
    far('bevel', -0.34, roof + 0.18, 0.2, 0.46, 0.135, 0.24, '#ff3540', { glow: 0.5, when: 'red' });
    far('bevel', 0.34, roof + 0.18, 0.2, 0.46, 0.135, 0.24, '#3668ff', { glow: 0.5, when: 'blue' });
    near('box', 0, roof + 0.175, 0.2, 0.2, 0.12, 0.22, CHROME); // center speaker housing
    near('hex', -0.84, 0.98, -0.84, 0.13, 0.11, 0.13, DARK, { rx: Math.PI / 2 }); // A-pillar spotlight
    near('hex', -0.84, 0.98, -0.9, 0.1, 0.012, 0.1, '#fff5d4', { rx: Math.PI / 2, glow: 0.5, when: 'on' });
    both((s) => {
      near('bevel', s * 0.962, 0.62, 0.02, 0.022, 0.22, 0.22, '#ffd34d', { glow: 0.22 }); // door badge
      near('box', s * 0.38, 0.57, -2.33, 0.068, 0.5, 0.06, DARK, { rx: -0.1 }); // push bar uprights
      near('hex', s * 0.5, 0.31, 2.23, 0.085, 0.14, 0.085, TRIM, { rx: Math.PI / 2 }); // twin exhausts
    });
    for (const y of [0.4, 0.72]) near('box', 0, y, -2.34, 1.16, 0.055, 0.055, DARK);
  }
  if (sport) {
    // Low-poly muscle/sport: front splitter, racing stripes, hood scoop, big wing, dual exhausts
    far('box', 0, 0.27, -2.23, 1.94, 0.05, 0.24, DARK); // front splitter lip
    far('bevel', 0, 1.18, 2.02, 1.82, 0.055, 0.36, 'paint'); // rear wing
    both((s) => {
      far('box', s * 0.91, 1.18, 2.02, 0.04, 0.14, 0.4, DARK); // wing endplates
      far('box', s * 0.58, 1.04, 1.98, 0.055, 0.24, 0.16, DARK); // wing struts
      far('box', s * 0.17, 0.92, -1.42, 0.16, 0.016, 1.05, '#f4efe6'); // hood racing stripes
      far('box', s * 0.17, roof + 0.078, 0.38, 0.16, 0.016, 1.22, '#f4efe6'); // roof stripes
      near('hex', s * 0.52, 0.32, 2.24, 0.11, 0.16, 0.11, CHROME, { rx: Math.PI / 2 }); // dual exhausts
    });
    far('wedge', 0, 0.97, -1.24, 0.54, 0.15, 0.46, DARK); // hood intake scoop
  }
  if (van) {
    // Retro camper/utility van: roof rack, luggage, cooler, rear spare tire
    both((s) => { near('box', s * 0.52, roof + 0.1, 0.72, 0.045, 0.055, 2.15, DARK); });
    for (const z of [-0.12, 0.72, 1.54]) near('box', 0, roof + 0.13, z, 1.12, 0.035, 0.055, DARK);
    far('bevel', -0.05, roof + 0.26, 0.8, 0.82, 0.25, 1.05, '#a46234'); // vintage suitcase
    near('box', -0.05, roof + 0.26, 0.8, 0.84, 0.04, 0.12, '#4a2e1a'); // suitcase strap
    near('bevel', 0.12, roof + 0.43, 0.5, 0.52, 0.16, 0.44, '#3a8494'); // camp cooler
    far('tire', 0.32, 0.78, 2.28, 0.62, 0.22, 0.62, DARK, { rx: Math.PI / 2 }); // rear-mounted spare tire
    near('hex', 0.32, 0.78, 2.38, 0.34, 0.06, 0.34, TRIM, { rx: Math.PI / 2 });
  }
  return parts;
}

const tmp = mat();
const cooked = {};
// A beat-up car gets darker, a step at a time.
function paint(color, hp) {
  const k = hp > 66 ? 1 : hp > 33 ? 0.78 : hp > 0 ? 0.55 : 0.32, id = color + k;
  if (!cooked[id]) {
    const n = parseInt(color.slice(1), 16);
    cooked[id] = [16, 8, 0].map((b) => (((n >> b) & 255) / 255) * k + (1 - k) * 0.09);
  }
  return cooked[id];
}

const DICE = [[-0.045, 0.02], [0.03, -0.01]];

// c: { style, color, hp, steer, spin, on, brakes, back, siren, sway, speed }
// `wheels` is where the car sits on the road and `body` is that plus a bit of bounce and lean.
export function drawCar(r, c, wheels, body, t, close) {
  const parts = models[c.style] ||= build(c.style), color = c.burnt ? '#1f1c1d' : paint(c.color, c.hp);
  const flash = Math.floor(t * 5) % 2;
  for (const p of parts) {
    if (p.near && !close) continue;
    let glow = p.glow;
    if (p.when === 'on') glow = c.hp <= 0 ? 0 : c.on ? 1.6 : 0.25;
    else if (p.when === 'brakes') glow = c.hp <= 0 ? 0.05 : c.brakes ? 2.2 : c.on ? 0.7 : 0.25;
    else if (p.when === 'back') glow = c.back && c.on ? 1.8 : 0.05;
    else if (p.when === 'dash') glow = c.on ? 1.1 : 0;
    else if (p.when === 'red') glow = c.siren ? (flash ? 3 : 0.1) : 0.4;
    else if (p.when === 'blue') glow = c.siren ? (flash ? 0.1 : 3) : 0.4;
    r.add(p.shape, mul(body, p.m, tmp), p.color === 'paint' ? color : p.color, glow);
  }
  // Low-poly beveled tires & alloy/steelie rims
  const rimCol = c.style === 'police' ? '#252730' : c.style === 'sport' ? CHROME : '#9ba1b0';
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const m = move(copy(wheels), x * 0.85, 0.34, z * CAR.axle);
    if (z < 0) rotY(m, c.steer);
    r.add('tire', scale(rotZ(copy(m), Math.PI / 2), 0.68, 0.26, 0.68), DARK);
    if (!close) { r.add('hex', scale(rotZ(m, Math.PI / 2), 0.4, 0.275, 0.4), rimCol); continue; }
    rotX(m, -c.spin);
    r.add('hex', scale(rotZ(copy(m), Math.PI / 2), 0.42, 0.265, 0.42), rimCol);
    r.add('hex', scale(rotZ(copy(m), Math.PI / 2), 0.18, 0.285, 0.18), CHROME); // center hubcap
    if (c.style !== 'police') {
      for (let i = 0; i < 3; i++) r.add('box', scale(rotX(copy(m), (i * Math.PI) / 3), 0.278, 0.38, 0.055), TRIM);
    }
  }
  if (!close) return;
  // Crisp single-ring steering wheel, gauges, and fuzzy dice
  const w = rotZ(rotX(move(copy(body), -0.38, 0.93, -0.44), -0.45), c.steer * 2.6);
  r.add('hoop', scale(copy(w), 0.37, 0.37, 0.33), DARK); // thin, so you can see the gauges through it
  r.add('box', scale(copy(w), 0.32, 0.042, 0.024), DARK);
  r.add('box', scale(move(copy(w), 0, -0.075, 0), 0.042, 0.16, 0.024), DARK);
  r.add('bevel', scale(copy(w), 0.105, 0.092, 0.042), '#3b343d');
  for (const [x, v, k] of [[-0.47, c.speed / 28, '#59ff8c'], [-0.29, c.hp / 100, c.hp > 35 ? '#ffb347' : '#ff4a4a']]) {
    const g = move(copy(body), x, 0.965, -0.553);
    r.add('hex', scale(rotX(copy(g), Math.PI / 2), 0.13, 0.012, 0.13), '#0e0e14');
    r.add('box', scale(move(rotZ(move(copy(g), 0, 0, 0.012), 2.1 - Math.min(1, v) * 4.2), 0, 0.025, 0), 0.008, 0.055, 0.006), k, c.on ? 1.6 : 0.1);
  }
  const top = CAR_STYLES[c.style].roof;
  const hang = rotX(rotZ(move(copy(body), 0, top[0] - 0.24, top[1] + 0.06), c.sway[0]), c.sway[1]);
  for (const [x, y] of DICE) {
    r.add('box', scale(move(copy(hang), x * 0.4, -0.05 + y, 0), 0.004, 0.09, 0.004), '#f4efe6');
    r.add('bevel', scale(rotY(move(copy(hang), x, -0.12 + y, 0), x * 20), 0.056, 0.056, 0.056), '#ff5c8a', 0.15);
  }
}
