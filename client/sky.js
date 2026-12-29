// What the sky and the light look like at any time of day.
import { lerp } from './math.js';

// Each line is one moment, and everything in between gets blended.
//   low, mid, top   the sky at the horizon, a bit higher, and straight up
//   glow            the haze around the sun or moon
//   light           the light coming from it
//   up, down        the light from everywhere else, for things that face up or down
//   lamps, stars    how bright they are
const MOMENTS = [
  { at: 0, low: [0.06, 0.047, 0.115], mid: [0.024, 0.025, 0.07], top: [0.007, 0.009, 0.03], glow: [0.13, 0.17, 0.3], light: [0.13, 0.18, 0.35], up: [0.062, 0.08, 0.18], down: [0.045, 0.045, 0.085], lamps: 1, stars: 1 },
  { at: 3.5, low: [0.07, 0.05, 0.117], mid: [0.025, 0.026, 0.072], top: [0.008, 0.01, 0.032], glow: [0.13, 0.17, 0.3], light: [0.13, 0.18, 0.35], up: [0.066, 0.083, 0.18], down: [0.05, 0.048, 0.088], lamps: 1, stars: 1 },
  { at: 5.2, low: [0.4, 0.2, 0.2], mid: [0.14, 0.11, 0.22], top: [0.03, 0.045, 0.14], glow: [0.4, 0.2, 0.1], light: [0, 0, 0], up: [0.2, 0.21, 0.36], down: [0.16, 0.13, 0.17], lamps: 1, stars: 0.4 },
  { at: 7, low: [0.8, 0.53, 0.34], mid: [0.4, 0.42, 0.56], top: [0.12, 0.2, 0.44], glow: [1, 0.6, 0.28], light: [1.7, 1.1, 0.66], up: [0.4, 0.42, 0.6], down: [0.34, 0.28, 0.27], lamps: 0, stars: 0 },
  { at: 9, low: [0.6, 0.68, 0.76], mid: [0.28, 0.45, 0.7], top: [0.09, 0.23, 0.55], glow: [0.9, 0.75, 0.5], light: [1.8, 1.5, 1.12], up: [0.46, 0.53, 0.7], down: [0.38, 0.36, 0.34], lamps: 0, stars: 0 },
  { at: 17, low: [0.66, 0.6, 0.55], mid: [0.32, 0.4, 0.58], top: [0.09, 0.18, 0.42], glow: [1, 0.7, 0.4], light: [1.75, 1.25, 0.8], up: [0.42, 0.45, 0.62], down: [0.36, 0.31, 0.3], lamps: 0, stars: 0 },
  { at: 18.3, low: [0.59, 0.26, 0.16], mid: [0.26, 0.125, 0.26], top: [0.043, 0.043, 0.125], glow: [1, 0.5, 0.2], light: [1.5, 0.8, 0.46], up: [0.34, 0.33, 0.55], down: [0.3, 0.2, 0.22], lamps: 0.8, stars: 0.25 },
  { at: 19.3, low: [0.47, 0.16, 0.15], mid: [0.15, 0.075, 0.2], top: [0.024, 0.026, 0.088], glow: [0.9, 0.35, 0.16], light: [0.85, 0.34, 0.2], up: [0.2, 0.2, 0.37], down: [0.165, 0.125, 0.16], lamps: 1, stars: 0.6 },
  { at: 19.9, low: [0.27, 0.11, 0.16], mid: [0.085, 0.055, 0.155], top: [0.017, 0.019, 0.064], glow: [0.3, 0.15, 0.15], light: [0, 0, 0], up: [0.12, 0.13, 0.27], down: [0.095, 0.08, 0.125], lamps: 1, stars: 0.85 },
  { at: 21, low: [0.066, 0.051, 0.12], mid: [0.026, 0.027, 0.074], top: [0.008, 0.01, 0.033], glow: [0.13, 0.17, 0.3], light: [0.13, 0.18, 0.35], up: [0.066, 0.085, 0.19], down: [0.048, 0.048, 0.09], lamps: 1, stars: 1 },
];
// Where the sun is: the hour, how far around from north (90 is east), and how high up, in degrees
const SUN = [[5.2, 58, 4], [9, 95, 36], [12, 180, 62], [15, 203, 48], [18.3, 217, 18], [19.9, 232, 2]];
const RISES = SUN[0][0], SETS = SUN.at(-1)[0];
const toward = (around, up) => {
  const a = (around * Math.PI) / 180, b = (up * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)];
};
const MOON = toward(141, 47);

// `minutes` is the time on the clock, like the host sends it: 25 * 60 is 1 AM.
export function skyAt(minutes) {
  const h = (((minutes / 60) % 24) + 24) % 24;
  let i = MOMENTS.length - 1;
  while (MOMENTS[i].at > h) i--;
  const a = MOMENTS[i], b = MOMENTS[(i + 1) % MOMENTS.length], end = b.at > a.at ? b.at : b.at + 24, k = (h - a.at) / (end - a.at);
  const sky = {};
  for (const key of Object.keys(a)) if (key !== 'at') sky[key] = Array.isArray(a[key]) ? a[key].map((v, c) => lerp(v, b[key][c], k)) : lerp(a[key], b[key], k);
  // The moon takes over while the sun is down
  sky.moon = h <= RISES || h >= SETS ? 1 : 0;
  if (sky.moon) { sky.sun = MOON; return sky; }
  const n = SUN.findIndex(([at]) => at >= h), [t0, around0, up0] = SUN[n - 1], [t1, around1, up1] = SUN[n], d = (h - t0) / (t1 - t0);
  sky.sun = toward(lerp(around0, around1, d), lerp(up0, up1, d));
  return sky;
}
