// Everybody's face. Heads are flat in front, and eyes, mouths and beards get painted on as a texture. It's one big
// sheet of pictures: a face is one pair of eyes, one mouth and maybe some hair on top of each other, see gl.js.
export const EYES = ['open', 'happy', 'smug', 'angry', 'scared', 'sad', 'drunk', 'shut', 'dizzy', 'dead'];
export const MOUTHS = ['flat', 'smile', 'smirk', 'grin', 'frown', 'teeth', 'scream', 'crooked', 'snore', 'wobbly', 'talk1', 'talk2', 'talk3', 'tongue', 'clown'];
export const BEARDS = ['none', 'mustache', 'beard', 'stubble', 'goatee'];
export const IRISES = ['#6b4426', '#3f7fc4', '#4c9a5c', '#a8762e', '#55606e'];
export const SHEET = 8; // pictures in a row, and there are 4 rows
const EYES_AT = 0, MOUTHS_AT = EYES.length, BEARDS_AT = MOUTHS_AT + MOUTHS.length;

// The number that tells the graphics card which face it is
export const face = (eyes, mouth, beard = 'none', iris = 0) => {
  const at = (list, name, from) => { const i = list.indexOf(name); if (i < 0) throw new Error(`There's no ${name} face`); return from + i; };
  return 16 + at(EYES, eyes, EYES_AT) + 32 * at(MOUTHS, mouth, MOUTHS_AT) + 1024 * at(BEARDS, beard, BEARDS_AT) + 32768 * iris;
};
// Hair color, squeezed into one number
export const hairNumber = ([r, g, b]) => Math.round(r * 31) * 1024 + Math.round(g * 31) * 32 + Math.round(b * 31);

const INK = '#241a18', LIP = '#7a352f', INSIDE = '#4a1418', WHITE = '#fbf8f0';

// Two sheets. `paint` has colors that are the same for everybody. `tint` says where hair (red) and irises (green) go.
export function paintFaces(size = 256) {
  const sheet = () => { const c = document.createElement('canvas'); c.width = size * SHEET; c.height = size * 4; return c; };
  const paint = sheet(), tint = sheet(), g = paint.getContext('2d'), t = tint.getContext('2d');
  t.fillStyle = '#000'; t.fillRect(0, 0, tint.width, tint.height);
  // Every picture is 100 by 100, with 0,0 at the top left
  const picture = (i, draw) => {
    for (const c of [g, t]) {
      c.save(); c.translate((i % SHEET) * size, Math.floor(i / SHEET) * size); c.scale(size / 100, size / 100);
      c.beginPath(); c.rect(1, 1, 98, 98); c.clip(); c.lineCap = c.lineJoin = 'round';
    }
    draw();
    g.restore(); t.restore();
  };
  const line = (c, color, width, ...points) => {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(...points[0]);
    for (const p of points.slice(1)) if (p.length === 2) c.lineTo(...p); else c.quadraticCurveTo(...p);
    c.stroke();
  };
  const blob = (c, color, x, y, w, h, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, w, h, turn, 0, Math.PI * 2); c.fill(); };
  const shape = (c, color, ...points) => { c.fillStyle = color; c.beginPath(); c.moveTo(...points[0]); for (const p of points.slice(1)) if (p.length === 2) c.lineTo(...p); else c.quadraticCurveTo(...p); c.closePath(); c.fill(); };
  const HAIR = '#f00', IRIS = '#0f0';

  // ---- Eyes, eyebrows and nose. `s` is -1 for the left eye and 1 for the right one ----
  const nose = () => line(g, 'rgba(70, 25, 15, 0.42)', 3.2, [51, 45], [57, 57], [49, 59]);
  const eye = (s, { w = 11, h = 11, top = 0, bottom = 0, tilt = 0, look = 0, down = 0, iris = 6.4, pupil = 3.2, lid = 3.2 } = {}) => {
    const x = 50 + s * 22, y = 39, cut = () => (c) => { // only what's between the eyelids
      c.beginPath(); c.moveTo(x - 20, y - h + 2 * h * top - s * tilt); c.lineTo(x + 20, y - h + 2 * h * top + s * tilt); c.lineTo(x + 20, y + h - 2 * h * bottom); c.lineTo(x - 20, y + h - 2 * h * bottom); c.clip();
    };
    for (const c of [g, t]) { c.save(); cut()(c); c.beginPath(); c.ellipse(x, y, w, h, 0, 0, Math.PI * 2); c.clip(); }
    blob(g, WHITE, x, y, w, h);
    const ix = x + look - s * 1.2, iy = y + down;
    blob(t, IRIS, ix, iy, iris, iris); blob(t, '#000', ix, iy, pupil, pupil); blob(t, '#000', ix + 2.2, iy - 2.4, 1.6, 1.6);
    blob(g, INK, ix, iy, pupil, pupil); blob(g, '#fff', ix + 2.2, iy - 2.4, 1.6, 1.6);
    g.restore(); t.restore();
    // The dark line of the eyelid
    if (top > 0.05) line(g, INK, lid, [x - w * 0.98, y - h + 2 * h * top - s * tilt * 0.55], [x + w * 0.98, y - h + 2 * h * top + s * tilt * 0.55]);
    else { g.strokeStyle = INK; g.lineWidth = lid; g.beginPath(); g.ellipse(x, y, w, h, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
  };
  const brow = (s, y, tilt = 0, width = 5.5) => line(t, HAIR, width, [50 + s * 11, y + tilt], [50 + s * 23, y - 2.5, 50 + s * 34, y - tilt * 0.6 + 1.5]);
  const both = (draw) => { nose(); draw(-1); draw(1); };
  const eyes = {
    open: () => both((s) => { eye(s); brow(s, 21); }),
    happy: () => both((s) => { eye(s, { bottom: 0.24 }); brow(s, 18, 1); line(g, 'rgba(70, 25, 15, 0.4)', 2.2, [50 + s * 14, 47], [50 + s * 22, 49.5, 50 + s * 31, 46]); }),
    smug: () => both((s) => { eye(s, { top: 0.4, look: 2.5 }); brow(s, s > 0 ? 16 : 25, s > 0 ? 1 : 0); }),
    angry: () => both((s) => { eye(s, { top: 0.27, tilt: -7, bottom: 0.12, iris: 5.6, pupil: 2.8 }); brow(s, 25, 7, 7); }),
    scared: () => both((s) => { eye(s, { w: 13, h: 14.5, iris: 4.6, pupil: 2.4 }); brow(s, 15, -5); }),
    sad: () => both((s) => { eye(s, { top: 0.2, tilt: 6, down: 2.5 }); brow(s, 20, -6); }),
    drunk: () => both((s) => { eye(s, { top: s > 0 ? 0.52 : 0.4, look: s * -2, down: 2 }); brow(s, s > 0 ? 24 : 19, -2); line(g, 'rgba(200, 60, 60, 0.5)', 3, [50 + s * 14, 52], [50 + s * 22, 55, 50 + s * 30, 51]); }),
    shut: () => both((s) => { line(g, INK, 3.6, [50 + s * 12, 40], [50 + s * 22, 45, 50 + s * 32, 40]); brow(s, 23); }),
    dizzy: () => both((s) => {
      blob(g, WHITE, 50 + s * 22, 39, 12, 12); g.strokeStyle = INK; g.lineWidth = 2.6; g.beginPath();
      for (let a = 0; a < 15; a += 0.2) g.lineTo(50 + s * 22 + Math.cos(a * s) * a * 0.72, 39 + Math.sin(a * s) * a * 0.72);
      g.stroke(); brow(s, 19, -4);
    }),
    dead: () => both((s) => { for (const k of [-1, 1]) line(g, INK, 4.6, [50 + s * 22 - 8, 39 - 8 * k], [50 + s * 22 + 8, 39 + 8 * k]); brow(s, 21, -2); }),
  };

  // ---- Mouths ----
  const open = (x, y, w, h, { teeth = 0.3, tongue = true } = {}) => {
    g.save(); g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = INSIDE; g.fillRect(0, 0, 100, 100);
    if (tongue) blob(g, '#c4505a', x, y + h * 0.95, w * 0.7, h * 0.6);
    if (teeth) { g.fillStyle = WHITE; g.fillRect(x - w, y - h, w * 2, h * 2 * teeth); }
    g.restore(); g.strokeStyle = LIP; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.stroke();
  };
  const laugh = (color, wide, deep) => {
    const p = [[50 - wide, 73], [50, 77, 50 + wide, 73], [50 + wide * 0.8, 73 + deep, 50, 73 + deep], [50 - wide * 0.8, 73 + deep, 50 - wide, 73]];
    shape(g, INSIDE, ...p); g.save(); g.clip(); g.fillStyle = WHITE; g.fillRect(0, 70, 100, 10); blob(g, '#c4505a', 50, 73 + deep, wide * 0.5, 5); g.restore(); line(g, color, 2.8, ...p);
  };
  const mouths = {
    flat: () => line(g, LIP, 3.8, [39, 78], [61, 78]),
    smile: () => line(g, LIP, 3.8, [35, 75], [50, 86, 65, 75]),
    smirk: () => line(g, LIP, 3.8, [38, 79], [55, 82, 65, 73]),
    grin: () => laugh(LIP, 18, 15),
    frown: () => line(g, LIP, 3.8, [36, 82], [50, 72, 64, 82]),
    teeth: () => { g.fillStyle = WHITE; g.beginPath(); g.roundRect(33, 72, 34, 12, 4); g.fill(); g.strokeStyle = LIP; g.lineWidth = 2.6; g.stroke(); for (const x of [41.5, 50, 58.5]) line(g, 'rgba(60, 30, 30, 0.55)', 1.3, [x, 73], [x, 83]); line(g, 'rgba(60, 30, 30, 0.55)', 1.3, [34, 78], [66, 78]); },
    scream: () => open(50, 79, 12, 15, { teeth: 0.2 }),
    crooked: () => line(g, LIP, 3.8, [35, 77], [43, 85, 50, 78], [58, 72, 66, 79]),
    snore: () => open(50, 79, 6, 6.5, { teeth: 0, tongue: false }),
    wobbly: () => line(g, LIP, 3.8, [32, 79], [37, 73, 41, 79], [45.5, 85, 50, 79], [54.5, 73, 59, 79], [63, 85, 68, 79]),
    talk1: () => open(50, 78, 11, 4, { teeth: 0.35 }),
    talk2: () => open(50, 79, 12, 8),
    talk3: () => open(50, 80, 10, 12, { teeth: 0.22 }),
    tongue: () => { line(g, LIP, 3.8, [36, 77], [64, 77]); shape(g, '#d4606a', [50, 78], [62, 78], [63, 93, 56, 93], [49, 93, 50, 78]); line(g, '#a53f4a', 1.6, [56, 79], [56, 86]); },
    clown: () => { shape(g, '#e02c2c', [24, 68], [50, 80, 76, 68], [72, 96, 50, 96], [28, 96, 24, 68]); laugh('#8f1414', 17, 14); },
  };

  // ---- Hair on your face ----
  const beards = {
    none: () => {},
    mustache: () => { for (const s of [-1, 1]) shape(t, HAIR, [50, 63], [50 + s * 14, 61, 50 + s * 22, 72], [50 + s * 11, 73, 50, 69.5]); },
    beard: () => {
      shape(t, HAIR, [0, 48], [9, 66, 24, 64], [38, 60, 50, 64], [62, 60, 76, 64], [91, 66, 100, 48], [100, 100], [0, 100]);
      shape(t, '#000', [33, 74], [50, 68, 67, 74], [64, 89, 50, 89], [36, 89, 33, 74]);
    },
    stubble: () => { t.globalAlpha = 0.3; beards.beard(); t.globalAlpha = 1; },
    goatee: () => { beards.mustache(); shape(t, HAIR, [39, 90], [50, 86, 61, 90], [60, 100], [40, 100]); },
  };
  EYES.forEach((n, i) => picture(EYES_AT + i, eyes[n]));
  MOUTHS.forEach((n, i) => picture(MOUTHS_AT + i, mouths[n]));
  BEARDS.forEach((n, i) => picture(BEARDS_AT + i, beards[n]));
  return { paint, tint };
}
