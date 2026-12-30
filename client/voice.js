// Voice chat. What you say goes from the microphone, in pieces of 20 milliseconds and squeezed small (Opus), to the
// host. The host passes it on to whoever can hear you (server/voice.js), and on their side it goes the same way back.
//
// The microphone stays off until you need it: when you first hold a button to talk, or when a friend shows up and you
// picked "Always on". It goes off again when you're alone. While you're in another window, nothing gets sent.
import { VOICE } from '../shared/config.js';
import { soundBox, startSound, play } from './sound.js';
import { Gate, RATE, loudness } from './flow.js';
import { clamp, lerp } from './math.js';

const TAIL = 0.2; // you keep talking this long after letting go, so the end of your sentence makes it
const SILENT = -62; // decibels. Even whispering is louder
const HEADSTART = 4; // pieces from just before you got loud enough to be heard
const now = () => performance.now() / 1000;

let opts = { voice: 'hold', mic: '', loud: {} }, link = { send() {}, sendBytes() {}, tell() {} };
const mic = { state: 'off', why: '', level: 0, stream: null, source: null, ear: null, coder: null, stamp: 0, gate: null, recent: [], triedAt: 0, turn: 0, name: '', spoke: 0, best: -99 };
const you = { near: 0, radio: 0, how: 0, used: false, testing: false, away: false, friends: 0, toldAt: -99 };
const held = new Set();

// `settings` is the game's own list of settings. We only look at these:
//   voice   'hold' a key to talk, 'open' all the time, or 'off'
//   mic     the name of the microphone, or '' for the one Windows uses
//   loud    how loud each friend is, by name
export function setupVoice(settings, how) {
  opts = settings;
  link = how;
  addEventListener('blur', () => { you.away = true; held.clear(); });
  addEventListener('focus', () => { you.away = false; });
  navigator.mediaDevices?.addEventListener('devicechange', () => { if (mic.state === 'broken') mic.state = 'off'; });
}
// V is talking, B is the walkie-talkie. Says if it was one of those.
export function voiceKey(code, down) {
  if (code !== 'KeyV' && code !== 'KeyB') return false;
  if (down) held.add(code); else held.delete(code);
  return true;
}
export const wantsRadio = () => held.has('KeyB') && opts.voice !== 'off';
export const onAir = () => you.how === 2;
export const micState = () => ({ state: mic.state, why: mic.why, name: mic.name, level: mic.level, how: you.how, on: opts.voice !== 'off' && you.friends > 0 });

// ---- Your side ----------------------------------------------------------------------------
let ready = null;
function getReady() {
  startSound();
  ready ||= soundBox().ctx.audioWorklet.addModule('/client/voicebox.js');
  return ready;
}

const TROUBLE = {
  NotFoundError: 'I can\'t find a microphone',
  NotAllowedError: 'Windows won\'t let me use your microphone. Look in its settings, under Privacy, Microphone',
  NotReadableError: 'Another program is using your microphone',
};
async function openMic() {
  const turn = ++mic.turn; // if you pick another microphone while this one is still waking up, this one is too late
  Object.assign(mic, { state: 'opening', triedAt: now() });
  let stream = null;
  try {
    await getReady();
    const { ctx } = soundBox(), which = opts.mic && (await listMics()).find((m) => m.name === opts.mic);
    const ask = (id) => navigator.mediaDevices.getUserMedia({ audio: {
      ...(id && { deviceId: { exact: id } }), channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
    } });
    // It has to be "exact". With "ideal" you always get the one Windows uses, whatever you picked
    stream = await (which ? ask(which.id).catch(() => ask()) : ask());
    if (turn !== mic.turn || mic.state !== 'opening') { stream.getTracks().forEach((t) => t.stop()); return; } // you left while it was opening
    const source = ctx.createMediaStreamSource(stream), ear = new AudioWorkletNode(ctx, 'ear', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    Object.assign(mic, { state: 'on', stream, source, ear, gate: new Gate(), recent: [], name: stream.getTracks()[0].label.replace(/^Default - /, ''), spoke: 0, best: -99 });
    if (opts.mic && mic.name !== opts.mic) link.tell(`I can't use ${opts.mic} right now, so I'm listening to ${mic.name}`);
    ear.port.onmessage = ({ data }) => { if (mic.ear === ear) hearYourself(data); };
    source.connect(ear);
    stream.getTracks()[0].onended = () => { if (mic.ear === ear) { closeMic(); trouble('Your microphone got unplugged'); } };
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    if (turn !== mic.turn || mic.state !== 'opening') return;
    trouble(TROUBLE[e.name] || 'Your microphone doesn\'t work');
  }
}
function trouble(why) {
  Object.assign(mic, { state: 'broken', why, triedAt: now() });
  link.tell(`${why}. You can still hear everybody`);
}
function closeMic() {
  mic.stream?.getTracks().forEach((t) => t.stop());
  mic.source?.disconnect();
  mic.ear?.port.postMessage(0);
  if (mic.coder?.state === 'configured') mic.coder.close();
  Object.assign(mic, { state: 'off', level: 0, stream: null, source: null, ear: null, coder: null, recent: [] });
  sayHow(0);
}

// The host needs to know if you're talking, and into what
function sayHow(how) {
  if (how === you.how) return;
  if ((how === 2) !== (you.how === 2)) play(how === 2 ? 'radioOn' : 'radioOff', null, 0.35);
  you.how = how;
  link.send({ t: 'mic', how });
}
// Another 20 milliseconds of you
function hearYourself(piece) {
  const db = loudness(piece), t = now(), loud = mic.gate.hear(db), hands = opts.voice === 'open' && loud && !you.away;
  mic.level = Math.max(clamp((db + 55) / 45, 0, 1), mic.level * 0.85);
  mic.recent.push(piece);
  if (mic.recent.length > HEADSTART) mic.recent.shift();
  const how = !you.friends || opts.voice === 'off' ? 0 : you.radio > t ? 2 : you.near > t || hands ? 1 : 0, before = you.how;
  sayHow(how);
  if (mic.spoke >= 0 && you.friends && !you.away && opts.voice !== 'off') noticeSilence(db, how);
  if (!how) return;
  for (const p of !before && hands ? mic.recent : [piece]) squeeze(p);
}
// You think you're talking, but there's nothing there: the wrong microphone, or it's muted. Better hear it from us
// than from your friends. Holding the button you'd notice in 2 seconds. "Always on" gets a minute, you may just be quiet.
function noticeSilence(db, how) {
  mic.best = Math.max(mic.best, db);
  if (mic.best > SILENT) mic.spoke = -1; // it works
  else if ((mic.spoke += how ? VOICE.piece : opts.voice === 'open' ? VOICE.piece / 30 : 0) > 2) {
    mic.spoke = -1;
    link.tell(`I can't hear anything from ${mic.name || 'your microphone'}. Press Esc and pick another one, or check if it's muted`);
  }
}
function squeeze(piece) {
  if (mic.coder?.state !== 'configured') {
    mic.coder = new AudioEncoder({
      output: (chunk) => { const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); link.sendBytes(bytes); },
      error: () => {}, // it closes itself, and the next piece gets a new one
    });
    mic.coder.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: VOICE.bits, opus: { application: 'voip', signal: 'voice', frameDuration: VOICE.piece * 1e6 } });
  }
  const sound = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: piece.length, numberOfChannels: 1, timestamp: mic.stamp, data: piece });
  mic.stamp += VOICE.piece * 1e6;
  mic.coder.encode(sound);
  sound.close();
}

// ---- Their side ---------------------------------------------------------------------------
const boxes = new Map(); // player id -> everything between them and your ears
// Rough enough to sound like a radio, and soft enough to understand every word
const CRUNCH = Float32Array.from({ length: 257 }, (_, i) => (Math.tanh((i / 128 - 1) * 3.2) + i / 128 - 1) / 2);

function newBox(id) {
  const { ctx, voices, noise } = soundBox();
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const mouth = new AudioWorkletNode(ctx, 'mouth', { numberOfInputs: 0, outputChannelCount: [1] });
  const own = gain(1), wall = filter('lowpass', 20000), near = gain(0), side = ctx.createStereoPanner();
  mouth.connect(own).connect(wall).connect(near).connect(side).connect(voices);
  // A walkie-talkie only gets the middle of your voice across, and it crackles
  const crunch = ctx.createWaveShaper(), air = gain(0), hiss = ctx.createBufferSource(), hush = gain(0.008);
  crunch.curve = CRUNCH;
  hiss.buffer = noise; hiss.loop = true; hiss.start();
  own.connect(filter('highpass', 320)).connect(filter('lowpass', 3600, 0.8)).connect(crunch).connect(air).connect(voices);
  hiss.connect(filter('bandpass', 2300)).connect(hush).connect(air);
  const box = { id, mouth, own, wall, near, side, air, hiss, reader: null, stamp: 0, how: 0, at: 0, level: 0, onAir: false, blocked: 0, wallIs: 0, lookAt: 0 };
  boxes.set(id, box);
  return box;
}
function dropBox(box) {
  box.mouth.port.postMessage(0);
  box.hiss.stop();
  for (const n of [box.mouth, box.own, box.wall, box.near, box.side, box.air, box.hiss]) n.disconnect();
  if (box.reader?.state === 'configured') box.reader.close();
  boxes.delete(box.id);
}

// What the host sends: who it is (4 bytes), how you hear them (1 byte), and 20 milliseconds of them
export function hearFriend(data) {
  if (data.byteLength < 6 || !soundBox()) return;
  const head = new DataView(data), id = head.getUint32(0, true);
  let box = boxes.get(id);
  if (!box) {
    if (!ready || boxes.size > 8) { getReady(); return; }
    try { box = newBox(id); } catch { return; } // still loading
  }
  box.how = head.getUint8(4);
  box.at = now();
  if (box.reader?.state !== 'configured') {
    box.reader = new AudioDecoder({
      output: (sound) => {
        const piece = new Float32Array(sound.numberOfFrames);
        sound.copyTo(piece, { planeIndex: 0, format: 'f32-planar' });
        sound.close();
        box.level = Math.max(clamp((loudness(piece) + 48) / 34, 0, 1), box.level * 0.7);
        box.mouth.port.postMessage(piece, [piece.buffer]);
      },
      error: () => {},
    });
    box.reader.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 });
  }
  box.reader.decode(new EncodedAudioChunk({ type: 'key', timestamp: box.stamp, data: new Uint8Array(data, 5) }));
  box.stamp += VOICE.piece * 1e6;
}

// How loud somebody is from that far away
export const carries = (d) => clamp(1 - (d - VOICE.close) / (VOICE.reach - VOICE.close), 0, 1) ** 1.5;

// Every frame. `friends` is everybody else who's playing, as { id, name, d, pan, blocked } where blocked() says if
// there's a wall in between. `radio` is if you're trying to use your walkie-talkie, and `can` if you're able to.
export function stepVoice(dt, { friends, radio, can }) {
  const t = now(), talk = held.has('KeyV');
  you.friends = friends.length;
  if (friends.length) {
    if (talk) you.near = t + TAIL;
    if (radio && can) you.radio = t + TAIL; else if (!can) you.radio = 0;
    if (talk && !(radio && can) && t - you.toldAt > 90 && friends.every((f) => f.d > VOICE.reach)) {
      you.toldAt = t;
      link.tell('Nobody is close enough to hear you. Hold B to use your walkie-talkie');
    }
    if (talk || (radio && can)) {
      you.used = true;
      if (mic.state === 'broken' && t - mic.triedAt > 4) mic.state = 'off'; // maybe you plugged one in
    }
  } else you.near = you.radio = 0;
  const need = you.testing || (friends.length > 0 && opts.voice !== 'off' && (opts.voice === 'open' || you.used));
  if (need && mic.state === 'off') openMic();
  if (!need && mic.state !== 'off') closeMic();
  if (friends.length && !ready) getReady();

  const box = soundBox();
  if (!box) return;
  const at = box.ctx.currentTime, to = (param, v, quick = 0.04) => param.setTargetAtTime(v, at, quick);
  for (const b of [...boxes.values()]) {
    const f = friends.find((o) => o.id === b.id);
    if (!f) { dropBox(b); continue; }
    const talking = t - b.at < 0.3, air = talking && (b.how & VOICE.radio) > 0;
    if (!talking) b.level *= Math.exp(-14 * dt);
    if (air !== b.onAir) { b.onAir = air; play(air ? 'radioOn' : 'radioOff', null, 0.3); }
    if (talking && t > b.lookAt) { b.lookAt = t + 0.15; b.wallIs = f.blocked() ? 1 : 0; }
    b.blocked = lerp(b.blocked, b.wallIs, 1 - Math.exp(-8 * dt));
    const close = b.how & VOICE.near ? carries(f.d) * (1 - b.blocked * 0.45) : 0;
    to(b.own.gain, opts.loud[f.name.toLowerCase()] ?? 1);
    to(b.near.gain, close);
    to(b.wall.frequency, 20000 * (700 / 20000) ** b.blocked);
    to(b.side.pan, clamp(f.pan * Math.min(1, f.d / 2), -0.8, 0.8));
    to(b.air.gain, air ? 0.5 * (1 - close * 0.7) : 0, air ? 0.01 : 0.03); // right next to you, you don't need the walkie-talkie
  }
}
export function leaveVoice() {
  for (const b of [...boxes.values()]) dropBox(b);
  held.clear();
  Object.assign(you, { near: 0, radio: 0, used: false, friends: 0 });
  if (mic.state !== 'off') closeMic();
  you.how = 0;
}

// How loud somebody is talking right now, from 0 to 1, and if it's over the walkie-talkie
export const voiceOf = (id) => boxes.get(id)?.level || 0;
export const isTalking = (id) => now() - (boxes.get(id)?.at ?? -9) < 0.3;
export const overRadio = (id) => !!boxes.get(id)?.onAir;

// ---- Settings -----------------------------------------------------------------------------
export function testMic(on) { you.testing = on; if (mic.state === 'broken') mic.state = 'off'; }
export const micTested = () => you.testing;
// Somebody picked another microphone
export function changeMic() { if (mic.state !== 'off') closeMic(); }
export async function listMics() {
  const all = await navigator.mediaDevices?.enumerateDevices().catch(() => []) || [];
  // Windows' own choice is on the list twice more, under other names
  return all.filter((d) => d.kind === 'audioinput' && d.label && !['default', 'communications'].includes(d.deviceId)).map((d) => ({ id: d.deviceId, name: d.label }));
}
export const peekVoice = () => ({ mic, you, boxes, soundBox, held });
