// Where you end up if you eat too many of Bilbottom's mushrooms: an island in the middle of nothing, full of goobers.
// It's far outside of town, like the hideouts and the sewer.
import { seededRandom } from './random.js';

export const OTHER = { x: 1600, z: 0, half: 30 }; // the island is a square, `half` is from the middle to the edge
export const GOOBERS = { // half chicken, half shark, all bad ideas
  goober: { hp: 30, size: 1, speed: 4.1, bite: 9, name: 'A goober' },
  zippy: { hp: 14, size: 0.7, speed: 5.8, bite: 6, name: 'A zippy goober' },
  chonk: { hp: 130, size: 1.7, speed: 2.7, bite: 20, name: 'A chonky goober' },
  mother: { hp: 700, size: 3.2, speed: 3.2, bite: 34, name: 'MOTHER GOOBER' },
};
export const KINDS = Object.keys(GOOBERS);
export const inOther = (x, z) => Math.abs(x - OTHER.x) < OTHER.half && Math.abs(z - OTHER.z) < OTHER.half;
// The part of a goober you can hit is a ball
export const ballOf = (g) => { const s = GOOBERS[g.kind].size; return { x: g.x, y: g.y + 0.5 * s, z: g.z, r: 0.48 * s }; };

export const BIL = { x: -9, z: 80 }; // where Bilbottom stands, in the park

export function buildOtherSide({ deco, box, solid, show, signs, lights, MAT, CURB }) {
  const rnd = seededRandom(420), { x: X, z: Z, half: H } = OTHER, of = (list) => list[Math.floor(rnd() * list.length)];
  // Checkered, because of course it is
  const T = 4;
  for (let i = -H; i < H; i += T) for (let j = -H; j < H; j += T) deco(X + i, -0.4, Z + j, X + Math.min(H, i + T), CURB, Z + Math.min(H, j + T), ((i + j) / 2) % 4 === 0 ? 0xe86fc0 : 0x47c7bd, { mat: MAT.rough });
  deco(X - H, -3, Z - H, X + H, -0.4, Z + H, 0x5b2f86, { mat: MAT.rough }); show('cone', X, -21, Z, H * 1.9, 36, H * 1.9, 0x6d3aa0, { rot: [Math.PI, 0, 0] });
  // You can't walk off. You can look
  for (const [a, b, c, d] of [[-H - 1, -H - 1, H + 1, -H + 0.2], [-H - 1, H - 0.2, H + 1, H + 1], [-H - 1, -H, -H + 0.2, H], [H - 0.2, -H, H + 1, H]]) solid(X + a, 0, Z + b, X + c, 12, Z + d);
  for (let k = -H; k <= H; k += 6) for (const [x, z] of [[k, -H], [k, H], [-H, k], [H, k]]) { show('cone', X + x, 0.75, Z + z, 0.5, 1.4, 0.5, 0xffd34d); show('puff', X + x, 1.6, Z + z, 0.5, 0.5, 0.5, of([0xff5fa0, 0x5fe8ff, 0xb6ff5f]), { glow: 1.4 }); }

  const mushroom = (x, z, tall, wide, cap) => {
    show('cone', x, CURB + tall / 2, z, wide * 0.34, tall * 1.25, wide * 0.34, 0xf6ead6); solid(x - wide * 0.13, 0, z - wide * 0.13, x + wide * 0.13, CURB + tall, z + wide * 0.13);
    show('dome', x, CURB + tall + wide * 0.16, z, wide, wide * 0.5, wide, cap);
    show('cyl', x, CURB + tall - wide * 0.07, z, wide * 0.9, 0.08, wide * 0.9, 0xf3d9c0);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + x, r = wide * (k % 2 ? 0.34 : 0.2); show('puff', x + Math.cos(a) * r, CURB + tall + wide * (k % 2 ? 0.25 : 0.36), z + Math.sin(a) * r, wide * 0.14, wide * 0.08, wide * 0.14, 0xfff6e8, { glow: 0.5 }); }
  };
  const CAPS = [0xe0383f, 0x8a4fe0, 0xff8a2c, 0x2f8ce0];
  const taken = [[0, 0, 5]], room = (r) => { for (let k = 0; k < 60; k++) { const x = (rnd() - 0.5) * (H * 2 - 8), z = (rnd() - 0.5) * (H * 2 - 8); if (taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r)) { taken.push([x, z, r]); return [X + x, Z + z]; } } return null; };
  for (let i = 0; i < 10; i++) { const at = room(3.4); if (at) mushroom(...at, 3.4 + rnd() * 3, 3.6 + rnd() * 2.6, CAPS[i % 4]); }
  // Short fat ones you can jump on
  for (let i = 0; i < 9; i++) {
    const at = room(2.4), c = CAPS[(i + 1) % 4];
    if (!at) continue;
    show('cyl', at[0], 0.36, at[1], 1.0, 0.6, 1.0, 0xf6ead6); show('cyl', at[0], 0.72, at[1], 2.4, 0.2, 2.4, c); show('puff', at[0] + 0.5, 0.81, at[1] - 0.4, 0.5, 0.06, 0.5, 0xfff6e8, { glow: 0.4 });
    solid(at[0] - 0.95, 0, at[1] - 0.95, at[0] + 0.95, 0.82, at[1] + 0.95);
  }
  for (let i = 0; i < 9; i++) { // crystals, to hide behind
    const at = room(2.2), c = of([0x5fe8ff, 0xff5fa0, 0xb6ff5f]);
    if (!at) continue;
    show('cone', at[0], 1.3, at[1], 1.3, 2.8, 1.3, c, { glow: 0.45 }); show('cone', at[0] + 0.6, 0.8, at[1] + 0.3, 0.8, 1.7, 0.8, c, { glow: 0.45, rot: [0, 0, -0.35] }); show('cone', at[0] - 0.5, 0.7, at[1] - 0.4, 0.7, 1.4, 0.7, c, { glow: 0.45, rot: [0.3, 0, 0.3] });
    solid(at[0] - 0.5, 0, at[1] - 0.5, at[0] + 0.5, 2, at[1] + 0.5);
  }

  // Everything out there is looking at you
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.28 + rnd() * 0.3, d = 62 + rnd() * 70, x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d, y = 6 + rnd() * 42, s = 9 + rnd() * 9;
    if (i % 3 === 0) { // an eye
      const l = Math.hypot(d, y), n = [(X - x) / l, -y / l, (Z - z) / l], on = (o) => [x + n[0] * o, y + n[1] * o, z + n[2] * o];
      show('puff', x, y, z, s, s, s, 0xfdf6ee, { glow: 0.35 }); show('puff', ...on(s * 0.34), s * 0.5, s * 0.5, s * 0.5, of([0x3fa8ff, 0x62d45f, 0xff7a3c]), { glow: 0.4 }); show('puff', ...on(s * 0.5), s * 0.26, s * 0.26, s * 0.26, 0x120c1c);
    } else if (i % 3 === 1) { // a donut the size of a house
      const r = [rnd() * 3, rnd() * 3, 0]; show('torus', x, y, z, s * 1.6, s * 1.6, s * 1.2, 0xd9a05a, { rot: r, glow: 0.1 }); show('torus', x, y + s * 0.06, z, s * 1.62, s * 1.62, s * 0.9, 0xff7fb8, { rot: r, glow: 0.3 });
    } else { // a mushroom that's somebody else's problem
      show('cone', x, y - s * 0.4, z, s * 0.4, s, s * 0.4, 0xf6ead6, { glow: 0.2 }); show('dome', x, y + s * 0.25, z, s * 1.4, s * 0.7, s * 1.4, of(CAPS), { glow: 0.3 });
    }
  }
  for (const [x, z, face] of [[0, -H + 0.25, 's'], [0, H - 0.25, 'n'], [-H + 0.25, 0, 'e'], [H - 0.25, 0, 'w']]) signs.push({ text: of(['THIS IS FINE', 'CLUCK', 'YOU DID THIS', 'BILBOTTOM SAYS HI']), w: 9, h: 1.6, face, color: '#fff3a0', glow: 1.6, x: X + x, y: 5, z: Z + z });

  // Bilbottom's corner of the park, back in the real world
  const { x, z } = BIL, red = 0xd8433c;
  show('cone', x - 0.2, 1.3, z - 1.9, 1.0, 2.6, 1.0, 0xf1e4cf); show('dome', x - 0.2, 2.75, z - 1.9, 3.6, 1.5, 3.6, red); solid(x - 0.6, 0, z - 2.3, x + 0.2, 2.6, z - 1.5);
  for (const [a, b, h] of [[1.0, -2.0, 2.98], [-1.2, -1.4, 2.95], [0.2, -1.0, 2.98], [-0.3, -2.8, 3.0]]) show('puff', x + a, h, z + b, 0.5, 0.3, 0.5, 0xfff6e8);
  for (const [a, b, s] of [[-1.5, 0.2, 0.5], [-1.9, -0.5, 0.34], [1.5, -0.4, 0.42], [1.8, 0.3, 0.26], [1.2, 0.7, 0.3]]) { show('cone', x + a, CURB + s * 0.5, z + b, s * 0.36, s * 1.2, s * 0.36, 0xf1e4cf); show('dome', x + a, CURB + s, z + b, s, s * 0.5, s, s > 0.4 ? red : 0xa65fd0); }
  deco(x + 0.75, 0.95, z - 1.3, x + 2.25, 1.5, z - 1.24, 0x8a6a4a, { mat: MAT.wood }); for (const a of [0.9, 2.1]) deco(x + a - 0.04, CURB, z - 1.3, x + a + 0.04, 1.0, z - 1.24, 0x6b4e34);
  signs.push({ text: 'BILBOTTOM', w: 1.3, h: 0.24, face: 's', color: '#ffe2a0', glow: 1, x: x + 1.5, y: 1.31, z: z - 1.22 }, { text: 'SALAD INGREDIENTS', w: 1.2, h: 0.13, face: 's', color: '#ffe2a0', x: x + 1.5, y: 1.09, z: z - 1.22 });
  show('puff', x - 1.2, 2.25, z - 1.1, 0.2, 0.26, 0.2, 0xb6ff8a, { glow: 1.5 }); lights.push({ x: x - 0.4, y: 2.3, z: z + 0.2, color: [0.8, 1, 0.55], power: 1.5, radius: 7 });
}
