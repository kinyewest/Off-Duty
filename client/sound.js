// Every sound in the game is made up on the spot out of noise and beeps. No sound files needed.
let ctx, master, noiseBuf, siren, music;
let volume = 0.7;

export function startSound() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = volume;
  const squash = ctx.createDynamicsCompressor();
  master.connect(squash).connect(ctx.destination);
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
}

export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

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

// Call every frame with where the listener is.
export function ambience({ barDistance, inside, hot, playing }) {
  if (!ctx) return;
  const now = ctx.currentTime;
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

const SOUNDS = {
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
  cuffs(o) { for (let i = 0; i < 6; i++) beep(o, { type: 'square', from: 2300, end: 1500, len: 0.02, vol: 0.25, at: i * 0.045 }); },
};
export function play(name, where = null, vol = 1, reach) {
  if (!ctx || ctx.state !== 'running') return;
  const o = out(where, vol, reach);
  if (o) SOUNDS[name](o);
}
