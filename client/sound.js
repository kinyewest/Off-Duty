// Every sound in the game is made up on the spot out of noise and beeps. No sound files needed.
import { RATE } from './flow.js';

let ctx, master, voices, noiseBuf, siren, music, motors = [];
let volume = 0.7, voiceVolume = 1;

export function startSound() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext({ sampleRate: RATE });
  master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  // Your friends go around all that, so a shotgun doesn't push them away
  voices = ctx.createGain();
  voices.gain.value = voiceVolume;
  voices.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  siren = ctx.createGain();
  siren.gain.value = 0;
  const o = ctx.createOscillator(), wob = ctx.createOscillator(), depth = ctx.createGain(), soft = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = 760; wob.frequency.value = 0.45; depth.gain.value = 240; soft.type = 'lowpass'; soft.frequency.value = 900;
  wob.connect(depth).connect(o.frequency);
  o.connect(soft).connect(siren).connect(master);
  o.start(); wob.start();

  music = { out: ctx.createGain(), tone: ctx.createBiquadFilter(), next: ctx.currentTime + 0.1, beat: 0 };
  music.out.gain.value = 0;
  music.tone.type = 'lowpass';
  music.out.connect(music.tone).connect(master);
  setInterval(playMusic, 200);
  motors = [0, 1, 2, 3].map(newMotor);
}

// One car's worth of noise: an engine, squealing tires, and a horn. Always running, usually silent.
function newMotor() {
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const pan = ctx.createStereoPanner();
  pan.connect(master);
  const engine = gain(0, pan), tone = filter('lowpass', 300, 1, engine), low = gain(0.6, tone), rough = gain(0.35, tone);
  const tires = gain(0, pan), squeal = filter('bandpass', 1100, 5, tires), hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuf; hiss.loop = true; hiss.connect(squeal); hiss.start(0, Math.random() * 0.5);
  const horn = gain(0, pan), brass = filter('lowpass', 1500, 1, horn);
  return { id: 0, pan, engine, tone, saw: osc('sawtooth', 50, low), sub: osc('square', 25, rough), tires, squeal, horn, a: osc('sawtooth', 370, brass), b: osc('sawtooth', 466, brass) };
}
const PITCH = { sedan: 1, taxi: 0.94, police: 0.9, sport: 1.22, van: 0.78 };
// Call every frame with the closest few cars.
export function engines(list, t = 0) {
  if (!ctx) return;
  const now = ctx.currentTime, to = (param, v, quick = 0.05) => param.setTargetAtTime(v, now, quick);
  const free = motors.filter((m) => !list.some((c) => c.id === m.id));
  for (const m of free) { to(m.engine.gain, 0, 0.1); to(m.tires.gain, 0); to(m.horn.gain, 0, 0.02); m.id = 0; }
  for (const c of list) {
    const m = motors.find((x) => x.id === c.id) || free.pop();
    if (!m) continue;
    m.id = c.id;
    const k = PITCH[c.style], f = (34 + c.rpm * 92) * k;
    to(m.pan.pan, Math.max(-0.8, Math.min(0.8, c.pan)));
    to(m.saw.frequency, f); to(m.sub.frequency, f / 2);
    to(m.tone.frequency, (160 + c.rpm * 520 + c.push * 420) * (c.mine ? 0.8 : 1));
    to(m.engine.gain, c.on ? c.near * (0.05 + c.rpm * 0.04 + c.push * 0.045) * (c.mine ? 1.2 : 1) : 0, 0.08);
    to(m.squeal.frequency, 850 + c.skid * 500); to(m.tires.gain, c.skid * c.near * 0.6);
    const siren = c.style === 'police' ? 620 + 330 * Math.abs(((t * 2.6) % 2) - 1) : 0;
    to(m.a.frequency, siren || 370 * k, 0.02); to(m.b.frequency, siren ? siren * 1.01 : 466 * k, 0.02);
    to(m.horn.gain, c.horn ? c.near * (siren ? 0.13 : 0.17) : 0, 0.02);
  }
}

export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
export function setVoiceVolume(v) { voiceVolume = v; if (voices) voices.gain.value = v; }
// What voice chat (voice.js) builds on
export const soundBox = () => (ctx ? { ctx, voices, noise: noiseBuf } : null);

// Dale's jukebox only knows one song: a slow 12-bar blues.
const CHORDS = [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7];
function playMusic() {
  if (ctx.state !== 'running') return;
  const step = 60 / 92;
  if (music.next < ctx.currentTime - 1) music.next = ctx.currentTime;
  while (music.next < ctx.currentTime + 0.5) {
    const root = CHORDS[Math.floor(music.beat / 4) % 12], b = music.beat % 4, t = music.next;
    const note = (semi, when, len, vol, type) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = 55 * 2 ** (semi / 12);
      g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + len);
      o.connect(g).connect(music.out); o.start(when); o.stop(when + len);
    };
    note(root + [0, 4, 7, 9][b], t, 0.55, 0.5, 'triangle');
    if (b % 2) for (const k of [28, 31, 34]) note(root + k, t + step * 0.66, 0.25, 0.07, 'square');
    if (music.beat % 8 > 3 && Math.random() < 0.7) {
      const blues = [36, 39, 41, 42, 43, 46, 48];
      note(blues[Math.floor(Math.random() * 7)], t + (Math.random() < 0.5 ? step * 0.66 : 0), 0.45, 0.13, 'sawtooth');
    }
    music.next += step;
    music.beat++;
  }
}

// Call every frame with where the listener is. `nature` is 'birds', 'crickets' or nothing.
let chirpAt = 0;
export function ambience({ barDistance, inside, hot, playing, nature, muffled }) {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (nature && now > chirpAt && ctx.state === 'running') {
    chirpAt = now + (nature === 'birds' ? 0.7 + Math.random() * 2.6 : 0.5 + Math.random() * 0.9);
    const o = out({ d: 3, pan: Math.random() * 2 - 1 }, (nature === 'birds' ? 0.11 : 0.05) * (muffled ? 0.3 : 1));
    if (o) NATURE[nature](o);
  }
  music.out.gain.setTargetAtTime(playing ? (inside ? 0.2 : 0.16 * Math.max(0, 1 - barDistance / 26)) : 0.1, now, 0.3);
  music.tone.frequency.setTargetAtTime(inside || !playing ? 5000 : 420, now, 0.2);
  siren.gain.setTargetAtTime(hot ? 0.035 : 0, now, 0.4);
}

// Quieter with distance, and off to the side it came from.
function out(where, vol, reach = 45) {
  const g = ctx.createGain();
  let gain = vol, pan = 0;
  if (where) {
    gain *= Math.max(0, 1 - where.d / reach) ** 1.6;
    pan = where.pan * Math.min(1, where.d / 3);
  }
  if (gain < 0.004) return null;
  g.gain.value = gain;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
  g.connect(p).connect(master);
  return g;
}
function noise(to, { type = 'lowpass', from, end, len, vol = 1, at = 0 }) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(to);
  s.start(t, Math.random() * 0.5); s.stop(t + len);
}
function beep(to, { type = 'sine', from, end = from, len, vol = 1, at = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(end, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(to); o.start(t); o.stop(t + len);
}

const NATURE = {
  birds(o) {
    const f = 2300 + Math.random() * 1700, up = Math.random() < 0.5 ? 1.35 : 0.75;
    for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) beep(o, { from: f * (1 + Math.random() * 0.12), end: f * up, len: 0.07 + Math.random() * 0.05, vol: 0.6, at: i * 0.11 });
  },
  crickets(o) { for (let i = 0; i < 4; i++) beep(o, { type: 'triangle', from: 4300, end: 4100, len: 0.035, vol: 0.6, at: i * 0.055 }); },
};
NATURE.weird = (o) => { const f = 220 * 2 ** ([0, 3, 5, 7, 10, 12, 15][Math.floor(Math.random() * 7)] / 12); beep(o, { type: 'triangle', from: f * 2, end: f * (Math.random() < 0.5 ? 1.9 : 2.12), len: 0.9, vol: 0.9 }); beep(o, { from: f, end: f * 1.03, len: 1.3, vol: 0.8, at: 0.05 }); };
const SOUNDS = {
  // Another dimension
  blaster(o) { beep(o, { type: 'square', from: 1500, end: 260, len: 0.1, vol: 0.4 }); beep(o, { type: 'triangle', from: 700, end: 120, len: 0.12, vol: 0.7 }); },
  cluck(o) { const f = 480 + Math.random() * 260; for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) beep(o, { type: 'sawtooth', from: f, end: f * 0.6, len: 0.06, vol: 0.35, at: i * 0.13 }); if (Math.random() < 0.4) beep(o, { type: 'sawtooth', from: f, end: f * 1.9, len: 0.22, vol: 0.35, at: 0.36 }); },
  bigcluck(o) { for (let i = 0; i < 2; i++) beep(o, { type: 'sawtooth', from: 170, end: 90, len: 0.16, vol: 0.7, at: i * 0.24 }); beep(o, { type: 'sawtooth', from: 150, end: 330, len: 0.6, vol: 0.6, at: 0.5 }); },
  chomp(o) { noise(o, { from: 2600, end: 400, len: 0.06, vol: 0.9 }); beep(o, { type: 'square', from: 260, end: 110, len: 0.07, vol: 0.4 }); },
  splat(o) { beep(o, { type: 'sawtooth', from: 900, end: 1900, len: 0.1, vol: 0.3 }); noise(o, { from: 2200, end: 160, len: 0.22, vol: 0.9, at: 0.05 }); beep(o, { from: 340, end: 760, len: 0.07, vol: 0.5, at: 0.06 }); },
  cross(o) { for (let i = 0; i < 14; i++) beep(o, { type: 'triangle', from: 160 * 1.16 ** i, end: 160 * 1.16 ** (i + 2), len: 0.3, vol: 0.35, at: i * 0.09 }); noise(o, { type: 'bandpass', from: 200, end: 4200, len: 1.5, vol: 0.5 }); },
  alarm(o) { for (let i = 0; i < 8; i++) beep(o, { type: 'square', from: 1046, len: 0.075, vol: 0.22, at: Math.floor(i / 4) * 0.62 + (i % 4) * 0.11 }); },
  punch(o) { noise(o, { from: 1800, end: 200, len: 0.09 }); beep(o, { type: 'square', from: 210, end: 90, len: 0.08, vol: 0.4 }); beep(o, { type: 'triangle', from: 1976, len: 0.7, vol: 0.3, at: 0.13 }); },
  rustle(o) { for (let i = 0; i < 4; i++) noise(o, { type: 'bandpass', from: 1500 + Math.random() * 1500, end: 900, len: 0.13, vol: 0.7, at: i * 0.12 }); },
  gun(o) { noise(o, { from: 7000, end: 300, len: 0.28 }); beep(o, { type: 'triangle', from: 190, end: 40, len: 0.2, vol: 0.9 }); noise(o, { from: 900, end: 90, len: 0.7, vol: 0.25 }); },
  taser(o) { for (let i = 0; i < 9; i++) { beep(o, { type: 'square', from: 1800 + Math.random() * 1600, end: 300, len: 0.035, vol: 0.3, at: i * 0.05 }); noise(o, { type: 'highpass', from: 3000, end: 5000, len: 0.03, vol: 0.5, at: i * 0.05 }); } },
  dry(o) { beep(o, { type: 'square', from: 1100, end: 500, len: 0.03, vol: 0.3 }); },
  reload(o) { for (const [at, f] of [[0.18, 700], [0.85, 500], [1.15, 1300]]) { noise(o, { type: 'bandpass', from: f * 2, end: f, len: 0.07, vol: 0.9, at }); beep(o, { type: 'square', from: f, end: f / 2, len: 0.03, vol: 0.2, at }); } },
  step(o) { noise(o, { from: 500 + Math.random() * 250, end: 90, len: 0.09 }); },
  hit(o) { noise(o, { from: 1200, end: 150, len: 0.1 }); beep(o, { from: 170, end: 60, len: 0.12, vol: 0.8 }); },
  wall(o) { noise(o, { type: 'bandpass', from: 3500, end: 700, len: 0.09 }); },
  ding(o) { beep(o, { type: 'triangle', from: 1500, len: 0.07, vol: 0.5 }); },
  head(o) { beep(o, { type: 'triangle', from: 1500, len: 0.07, vol: 0.5 }); beep(o, { type: 'triangle', from: 2250, len: 0.12, vol: 0.5, at: 0.05 }); },
  pickup(o) { beep(o, { from: 520, end: 900, len: 0.09, vol: 0.6 }); },
  drop(o) { beep(o, { from: 320, end: 130, len: 0.12, vol: 0.6 }); },
  talk(o) { for (let i = 0; i < 5; i++) beep(o, { type: 'triangle', from: 150 + Math.random() * 130, end: 130 + Math.random() * 90, len: 0.075, vol: 0.5, at: i * 0.085 }); },
  scream(o) { beep(o, { type: 'sawtooth', from: 620 + Math.random() * 300, end: 380, len: 0.45, vol: 0.3 }); },
  busted(o) { for (const [i, f] of [392, 349, 311, 196].entries()) beep(o, { type: 'sawtooth', from: f, len: i === 3 ? 0.9 : 0.24, vol: 0.35, at: i * 0.26 }); },
  wanted(o) { for (const [i, f] of [440, 440, 659].entries()) beep(o, { type: 'square', from: f, len: 0.13, vol: 0.25, at: i * 0.14 }); },
  crash(o) {
    noise(o, { from: 3200, end: 110, len: 0.5 }); beep(o, { type: 'triangle', from: 130, end: 34, len: 0.3 });
    for (let i = 0; i < 5; i++) noise(o, { type: 'bandpass', from: 2000 + Math.random() * 3500, end: 1500, len: 0.06 + Math.random() * 0.08, vol: 0.7, at: 0.03 + Math.random() * 0.35 });
  },
  smash(o) {
    noise(o, { from: 5000, end: 60, len: 1.3 }); beep(o, { type: 'triangle', from: 90, end: 24, len: 0.9 });
    for (let i = 0; i < 14; i++) noise(o, { from: 500 + Math.random() * 1500, end: 120, len: 0.09, vol: 0.7, at: 0.15 + Math.random() * 1.1 });
  },
  thud(o) { beep(o, { type: 'triangle', from: 190, end: 42, len: 0.24 }); noise(o, { from: 2600, end: 120, len: 0.2 }); },
  clank(o) { for (const f of [620, 1130, 1710]) beep(o, { type: 'square', from: f * (0.9 + Math.random() * 0.2), end: f * 0.8, len: 0.14, vol: 0.2 }); noise(o, { from: 3200, end: 300, len: 0.14 }); },
  door(o) { noise(o, { from: 3000, end: 160, len: 0.11 }); beep(o, { type: 'triangle', from: 170, end: 62, len: 0.12, vol: 0.8 }); },
  splash(o) { noise(o, { type: 'highpass', from: 2200, end: 3400, len: 0.35, vol: 0.5 }); },
  shotgun(o) {
    noise(o, { from: 5200, end: 110, len: 0.5 }); beep(o, { type: 'triangle', from: 150, end: 28, len: 0.34 }); noise(o, { from: 700, end: 60, len: 1.1, vol: 0.4 });
    for (const [at, f] of [[0.42, 2600], [0.56, 1900]]) noise(o, { type: 'bandpass', from: f, end: f / 2.4, len: 0.06, vol: 0.5, at }); // pumping it
  },
  kaching(o) { noise(o, { type: 'highpass', from: 2500, end: 4200, len: 0.05, vol: 0.4 }); for (const [at, f] of [[0.05, 2093], [0.13, 2794]]) beep(o, { type: 'triangle', from: f, len: 0.5, vol: 0.4, at }); },
  card(o) { for (const [at, f] of [[0, 1318], [0.1, 1760]]) beep(o, { type: 'square', from: f, len: 0.09, vol: 0.2, at }); },
  nope(o) { for (const at of [0, 0.15]) beep(o, { type: 'square', from: 196, end: 170, len: 0.12, vol: 0.35, at }); },
  win(o) { for (const [i, f] of [523, 659, 784, 1047, 784, 1047].entries()) beep(o, { type: 'square', from: f, len: i === 5 ? 0.5 : 0.12, vol: 0.22, at: i * 0.1 }); },
  // Agnes's favorite gun, a boombox, and what happens to it
  tommy(o) { noise(o, { from: 6000, end: 420, len: 0.14 }); beep(o, { type: 'triangle', from: 230, end: 60, len: 0.1, vol: 0.8 }); noise(o, { type: 'bandpass', from: 2600, end: 1500, len: 0.04, vol: 0.4, at: 0.03 }); },
  tune(o) {
    let at = 0;
    for (let i = 0; at < 2.95; i++) { // it speeds up
      beep(o, { type: 'triangle', from: 120, end: 42, len: 0.12, vol: 0.9, at });
      beep(o, { type: 'square', from: [330, 392, 494, 392][i % 4], len: 0.09, vol: 0.16, at });
      if (i % 2) noise(o, { type: 'highpass', from: 5000, end: 7000, len: 0.04, vol: 0.3, at });
      at += Math.max(0.09, 0.3 - i * 0.013);
    }
  },
  boom(o) {
    noise(o, { from: 9000, end: 50, len: 1.5 }); noise(o, { from: 400, end: 30, len: 2.4, vol: 0.9 }); beep(o, { type: 'triangle', from: 120, end: 18, len: 1.1 });
    for (let i = 0; i < 9; i++) noise(o, { type: 'bandpass', from: 900 + Math.random() * 2600, end: 500, len: 0.07, vol: 0.5, at: 0.3 + Math.random() * 1.2 });
  },
  // Gas and fire
  strike(o) { noise(o, { type: 'highpass', from: 3200, end: 6500, len: 0.16, vol: 0.6 }); noise(o, { type: 'bandpass', from: 900, end: 2400, len: 0.4, vol: 0.5, at: 0.12 }); },
  ignite(o) { noise(o, { from: 300, end: 2400, len: 0.3, vol: 0.8 }); noise(o, { from: 900, end: 120, len: 0.8, vol: 0.7, at: 0.2 }); },
  crackle(o) { for (let i = 0; i < 3; i++) noise(o, { type: 'bandpass', from: 1500 + Math.random() * 2500, end: 900, len: 0.025, vol: 0.6, at: Math.random() * 0.15 }); noise(o, { from: 420, end: 260, len: 0.3, vol: 0.3 }); },
  pour(o) { for (let i = 0; i < 4; i++) beep(o, { from: 260 + Math.random() * 160, end: 480, len: 0.07, vol: 0.4, at: i * 0.09 }); noise(o, { type: 'highpass', from: 2400, end: 1700, len: 0.4, vol: 0.25 }); },
  pump(o) { for (const at of [0, 0.35, 0.7]) beep(o, { type: 'square', from: 1318, len: 0.05, vol: 0.12, at }); noise(o, { from: 700, end: 500, len: 1.1, vol: 0.4 }); },
  stuff(o) { noise(o, { from: 900, end: 200, len: 0.14, vol: 0.8 }); beep(o, { from: 180, end: 90, len: 0.12, at: 0.12 }); },
  splutter(o) { for (let i = 0; i < 9; i++) { beep(o, { type: 'sawtooth', from: 95 + Math.random() * 50, end: 45, len: 0.09, vol: 0.6, at: i * 0.17 + Math.random() * 0.05 }); noise(o, { from: 700, end: 140, len: 0.07, vol: 0.5, at: i * 0.17 }); } beep(o, { from: 300, end: 1300, len: 1.5, vol: 0.25 }); },
  // Pool and darts
  clack(o) { beep(o, { type: 'triangle', from: 2100, end: 1500, len: 0.035, vol: 0.9 }); noise(o, { type: 'bandpass', from: 3600, end: 2400, len: 0.025, vol: 0.6 }); },
  rail(o) { beep(o, { from: 190, end: 95, len: 0.09, vol: 0.9 }); noise(o, { from: 700, end: 120, len: 0.06, vol: 0.5 }); },
  stick(o) { beep(o, { type: 'triangle', from: 900, end: 480, len: 0.04 }); noise(o, { type: 'bandpass', from: 1900, end: 900, len: 0.04, vol: 0.7 }); },
  pocket(o) { beep(o, { from: 260, end: 110, len: 0.12, vol: 0.9 }); for (let i = 0; i < 4; i++) noise(o, { from: 500, end: 160, len: 0.07, vol: 0.5, at: 0.1 + i * 0.075 }); },
  rack(o) { for (let i = 0; i < 9; i++) beep(o, { type: 'triangle', from: 1700 + Math.random() * 500, end: 1400, len: 0.03, vol: 0.5, at: Math.random() * 0.4 }); },
  whoosh(o) { noise(o, { type: 'bandpass', from: 500, end: 1900, len: 0.16, vol: 0.7 }); },
  stuck(o) { beep(o, { from: 330, end: 120, len: 0.07 }); noise(o, { from: 2400, end: 300, len: 0.05 }); },
  thwack(o) { noise(o, { from: 3800, end: 260, len: 0.1 }); beep(o, { type: 'triangle', from: 420, end: 90, len: 0.11 }); },
  snap(o) { for (const at of [0, 0.03, 0.07]) noise(o, { type: 'bandpass', from: 4200, end: 1300, len: 0.045, at }); beep(o, { type: 'square', from: 700, end: 160, len: 0.06, vol: 0.5 }); },
  // Walkie-talkies
  radioOn(o) { noise(o, { type: 'bandpass', from: 2600, end: 1700, len: 0.05, vol: 0.9 }); beep(o, { type: 'square', from: 1240, len: 0.07, vol: 0.16, at: 0.04 }); },
  radioOff(o) { noise(o, { type: 'bandpass', from: 1700, end: 2700, len: 0.17, vol: 0.9 }); noise(o, { type: 'bandpass', from: 900, end: 600, len: 0.05, vol: 0.6, at: 0.16 }); },
  // Down in the sewer
  squeak(o) { for (let i = 0; i < 3; i++) beep(o, { type: 'triangle', from: 2600 + Math.random() * 900, end: 3400, len: 0.05, vol: 0.4, at: i * 0.08 }); },
  drip(o) { beep(o, { from: 1300 + Math.random() * 700, end: 480, len: 0.06, vol: 0.6 }); beep(o, { from: 700, end: 300, len: 0.12, vol: 0.2, at: 0.13 }); },
  blub(o) { beep(o, { from: 110 + Math.random() * 60, end: 260, len: 0.12, vol: 0.8 }); },
  squelch(o) { noise(o, { type: 'bandpass', from: 380 + Math.random() * 200, end: 950, len: 0.13, vol: 0.9 }); beep(o, { from: 120, end: 210, len: 0.09, vol: 0.4, at: 0.06 }); },
  lid(o) { SOUNDS.clank(o); noise(o, { type: 'bandpass', from: 900, end: 350, len: 0.5, vol: 0.6, at: 0.08 }); beep(o, { type: 'triangle', from: 210, end: 160, len: 0.5, vol: 0.4, at: 0.5 }); },
  scoop(o) { SOUNDS.squelch(o); for (let i = 0; i < 4; i++) beep(o, { from: 150 + i * 45, end: 330 + i * 40, len: 0.09, vol: 0.6, at: 0.1 + i * 0.09 }); },
  gunk(o) { noise(o, { from: 1700, end: 140, len: 0.4, vol: 1 }); for (let i = 0; i < 5; i++) noise(o, { type: 'bandpass', from: 700 + Math.random() * 500, end: 260, len: 0.09, vol: 0.7, at: 0.15 + Math.random() * 0.4 }); },
  // How the night is going
  pills(o) { for (let i = 0; i < 6; i++) noise(o, { type: 'bandpass', from: 5200, end: 3600, len: 0.03, vol: 0.7, at: i * 0.055 }); SOUNDS.drink(o); },
  puke(o) { for (let i = 0; i < 3; i++) { beep(o, { type: 'sawtooth', from: 150 + Math.random() * 40, end: 70, len: 0.24, vol: 0.4, at: i * 0.3 }); noise(o, { type: 'bandpass', from: 900, end: 300, len: 0.28, vol: 0.8, at: 0.05 + i * 0.3 }); } SOUNDS.splash(o); },
  heart(o) { for (const [at, f] of [[0, 784], [0.09, 1047]]) beep(o, { type: 'triangle', from: f, len: 0.16, vol: 0.5, at }); },
  sad(o) { for (const [at, f] of [[0, 392], [0.12, 294]]) beep(o, { type: 'triangle', from: f, end: f * 0.94, len: 0.2, vol: 0.5, at }); },
  eat(o) { for (let i = 0; i < 3; i++) noise(o, { type: 'bandpass', from: 900 + Math.random() * 600, end: 300, len: 0.09, at: i * 0.17 }); },
  drink(o) { for (let i = 0; i < 3; i++) beep(o, { from: 230, end: 430, len: 0.09, vol: 0.7, at: i * 0.19 }); beep(o, { type: 'triangle', from: 300, end: 190, len: 0.4, vol: 0.3, at: 0.66 }); },
  chop(o) { for (let i = 0; i < 3; i++) { beep(o, { type: 'sawtooth', from: 190, end: 430, len: 0.2, vol: 0.2, at: i * 0.28 }); SOUNDS.clank(o); } noise(o, { from: 3000, end: 100, len: 0.9, vol: 0.6 }); },
  cuffs(o) { for (let i = 0; i < 6; i++) beep(o, { type: 'square', from: 2300, end: 1500, len: 0.02, vol: 0.25, at: i * 0.045 }); },
};
export function play(name, where = null, vol = 1, reach) {
  if (!ctx || ctx.state !== 'running') return;
  const o = out(where, vol, reach);
  if (o) SOUNDS[name](o);
}
