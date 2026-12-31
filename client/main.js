// The game window: reads your keyboard and mouse, talks to the host, and draws what's going on.
import { Turn, spring, step } from './feel.js';
import { NET, PLAYER, GUN, GUNS, TASER, TICK_RATE, CUFFS, DAY, UNIFORM, ITEMS, MONEY, DRINKS, DRUGS, CUE, FIRE, VOMIT, bribePrice } from '../shared/config.js';
import { buildCity, inBar, inBack, inStation, groundHeight, setCellDoor, setBackDoor, CELL, BACK_DOOR, DALE } from '../shared/city.js';
import { FLATS, inHome } from '../shared/home.js';
import { SHOPS, inStore } from '../shared/shops.js';
import { hideout, inLaundry, lairAt } from '../shared/town.js';
import { above, inSewer, manhole } from '../shared/sewer.js';
import { legs } from '../shared/buzz.js';
import { DART } from '../shared/darts.js';
import { POOL } from '../shared/pool.js';
import { moveActor, rayCity, rayPerson, canSee } from '../shared/physics.js';
import { Renderer } from './gl.js';
import { skyAt } from './sky.js';
import { drawPerson, drawHands, drawItem, drawUniform } from './models.js';
import { setupMap, drawMap, drawArea, pinned, setPin } from './map.js';
import { mat, copy, move, rotX, rotY, rotZ, scale, perspective, FAR, lerp, lerpAngle, clamp } from './math.js';
import { startSound, setVolume, setVoiceVolume, play, ambience } from './sound.js';
import { hostOnline, joinOnline } from './online.js';
import { setupVoice, voiceKey, wantsRadio, stepVoice, leaveVoice, hearFriend, micState, voiceOf, isTalking, overRadio, testMic, micTested, changeMic, listMics, peekVoice } from './voice.js';
import { setupCars, showroom, startCars, setRide, riding, driving, stopDriving, sitDown, tilt, seated, carOf, placeCars, driveCar, bumped, pushOut, aimAtCar, aimAtTank, ownedCars, carMessages, poseCars, drawCars, hearCars, carHud, peekCars } from './cars.js';
import { tripSky, drawGoobers, otherMessages, drawTrip } from './otherside.js';
import { GOOBERS } from '../shared/otherside.js';
import { fireMessages, clearFire, drawFire, peekFire } from './fire.js';
import { drawSewer, splashOf, wayUp, wading, nice, GUNKY } from './sewer.js';
import { barMessages, clearBar, leaveTable, aimPool, stepPool, playPool, poolCamera, drawTable, drawDarts, dartTags, drawBooms, peekBar } from './bar.js';
import { openSlots, closeSlots, slotsOpen } from './slots.js';
import { tipsy, soberUp, drift, tilted, stretched, stumble, steering, drawBuzz } from './buzz.js';
import { $, setupBag, drawSlots, resetBag, feed, big, blackout, drawStatus, drawRide, drawClock, drawJob, drawRest, drawGoal, dayCard, prompt, hitMark, pain, gooed, pop, dollars, drawTags, drawSubtitles, drawVoices, drawVolumes } from './ui.js';
import { setupShop, openShop, closeShop, shopping, shopKey } from './shop.js';
import { busy, cuffing, cuffTarget, talkingTo, stopGames, startCuff, endCuff, drawCuffing, aimCuff, startPick, pressPick, startTalk, gameKey, stepGames, peek } from './games.js';

const DELAY = [0.1, 0.45]; // others are drawn a blink in the past so they move smoothly. Longer if the connection is bumpy
const debug = new URLSearchParams(location.search).has('debug');
const city = buildCity();
let gfx;
try {
  gfx = new Renderer($('view'));
  gfx.setCity(city);
} catch (e) {
  $('menuNote').textContent = e.message;
  $('menuMain').hidden = true;
  throw e;
}

// ---- Settings, remembered on this PC ----------------------------------------------------
const desktop = window.desktop; // what the app adds to a normal web page: see desktop/bridge.cjs
const settings = { name: '', sens: 1, vol: 0.7, gfx: 'high', voice: 'hold', voices: 1, mic: '', loud: {} };
try { Object.assign(settings, desktop ? desktop.load() : JSON.parse(localStorage.getItem('offduty') || '{}')); } catch { /* start fresh */ }
const save = () => (desktop ? desktop.save(settings) : localStorage.setItem('offduty', JSON.stringify(settings)));
$('name').value = settings.name;
$('sens').value = settings.sens;
$('vol').value = settings.vol;
$('gfx').value = settings.gfx;
gfx.quality = settings.gfx;
setVolume(settings.vol);
$('sens').oninput = (e) => { settings.sens = Number(e.target.value); save(); };
$('vol').oninput = (e) => { settings.vol = Number(e.target.value); setVolume(settings.vol); save(); };
$('gfx').onchange = (e) => { settings.gfx = gfx.quality = e.target.value; save(); };
// Voice chat, see voice.js
settings.loud = { ...settings.loud };
$('voices').value = settings.voices;
$('voice').value = settings.voice;
setVoiceVolume(settings.voices);
$('voices').oninput = (e) => { settings.voices = Number(e.target.value); setVoiceVolume(settings.voices); save(); };
$('voice').onchange = (e) => { settings.voice = e.target.value; save(); };
$('micPick').onchange = (e) => { settings.mic = e.target.value; changeMic(); save(); };
$('micTest').onclick = () => testMic(!micTested());
setupVoice(settings, {
  send: (m) => send(m),
  sendBytes: (bytes) => { if (ws?.readyState === 1 && ws.bufferedAmount < 20000) ws.send(bytes); },
  tell: (text) => feed(text),
});
async function fillMics() {
  const names = [...new Set((await listMics()).map((m) => m.name))];
  $('micPick').replaceChildren(new Option('What Windows picked', ''), ...names.map((n) => new Option(n, n)));
  $('micPick').value = names.includes(settings.mic) ? settings.mic : '';
}
function fillVolumes() {
  drawVolumes(me ? [...roster.values()].filter((p) => p.id !== me.id) : [], settings.loud, (key, v) => { settings.loud[key] = v; save(); }, me?.owner && kick);
}
// The bar in the settings that moves when you talk
function showMic() {
  const { state, why, level, name } = micState(), on = state === 'on' && (micTested() || !!me), put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  $('micBar').classList.toggle('on', on);
  $('micBar').firstChild.style.width = `${on ? Math.round(level * 100) : 0}%`;
  put('micTest', micTested() ? 'Stop' : 'Test it');
  put('micSays', state === 'broken' ? why : !micTested() ? '' : on ? `Listening to ${name}. If the bar moves when you talk, it works` : 'Turning on your microphone...');
  if (state === 'on' && $('micPick').length < 2) fillMics(); // now we may know what they're called
}

if (desktop) {
  $('quit').hidden = $('fullRow').hidden = false;
  $('quit').onclick = () => desktop.quit();
  $('full').onchange = (e) => desktop.setFull(e.target.checked);
  desktop.onFull((on) => { $('full').checked = on; });
  desktop.about().then(({ full, askIcons }) => { $('full').checked = full; $('icons').hidden = !askIcons; });
  $('iconsYes').onclick = async () => {
    const done = await desktop.icons(true);
    $('icons').hidden = done;
    $('menuNote').textContent = done ? 'Done! Look for Off Duty on your desktop.' : "Windows didn't let me add those icons.";
  };
  $('iconsNo').onclick = () => { desktop.icons(false); $('icons').hidden = true; };
}

// ---- State ------------------------------------------------------------------------------
let ws = null, screen = 'menu'; // menu, play, bag, shop, pause
let me = null; // you
let people = new Map(); // everyone else: id -> { card, look, now, ... }
let roster = new Map();
let snaps = [], clockGap = null, delay = DELAY[0], bumpy = 0, items = [];
const EMPTY = { slots: [], sel: 0, cash: 0, card: 0, whose: '', debt: 0, frozen: false };
let inv = EMPTY, status = null;
let effects = [], said = new Map(), aimed = null, left = false;
const keys = new Set();
let friends = new Map(), jobsDone = 0, records = {}, loves = []; // see server/friends.js and server/bar.js
let tipped = false; // you know how to talk to your friends
let shake = 0, links = [], strain = 0, cellOpen = false, doorSlide = 0, backOpen = false, backSwing = 0, lookedAt = 0, upAt = 0, dingAt = 0;
const MENU_SKY = skyAt(18.3 * 60);
setupCars({ city, send: (m) => send(m), burst: (...a) => burst(...a), hear: (x, z) => (me ? hear(x, z) : { d: 999, pan: 0 }), jolt: (hard) => { shake = Math.max(shake, Math.min(2, hard * 0.11)); } });

function newMe({ id, flat, owner }) {
  return {
    id, flat, owner, bedYaw: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, grounded: true, tp: -1, crouch: 0, walk: 0,
    sel: 0, fireAt: 0, tazeAt: 0, reloadAt: 0, kick: 0, ads: 0, lower: 1, item: null, swayX: 0, swayY: 0, recoil: 0,
    look: { shirt: '#d8553f', skin: '#e0ac7e' }, aiming: false, useAt: 0, use: 0, side: 0, low: 1, pull: 0, pulling: false, onAir: false, air: 0,
  };
}

// ---- Connecting -------------------------------------------------------------------------
async function api(path) {
  const res = await fetch(path, { method: 'POST' });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || 'Something went wrong');
  return body;
}
// Pick a save first, unless this copy of the game doesn't save anything
async function choose(how) {
  $('menuNote').textContent = '';
  const { saves } = await api('/api/saves').catch(() => ({}));
  if (!saves) return start(how);
  openSlots(how === 'solo' ? 'Play solo' : 'Host for friends', saves, { play: (slot) => start(how, slot), erase: async (slot) => (await api(`/api/erase?slot=${slot}`)).saves });
}
// ---- Friends from anywhere, see online.js. The code on your screen works for them and for friends on your Wi-Fi ----
let door = null, kicked = false;
function showCode(code) {
  $('code').hidden = !code;
  if (!code) return;
  const b = document.createElement('b');
  b.textContent = code;
  $('code').replaceChildren(door && !door.up ? 'Join code (Wi-Fi only)' : 'Join code', b);
}
// Asks the meeting point for a code. Gives up waiting after a few seconds, but keeps trying while you play.
function openDoor(address) {
  return new Promise((resolve) => {
    const mine = door = { up: false, code: '' };
    const wait = setTimeout(resolve, 5000);
    Object.assign(mine, hostOnline(address, {
      code: async (code) => {
        if (door !== mine) return;
        Object.assign(mine, { up: true, code });
        clearTimeout(wait);
        resolve(code);
        if (mine.open) { await api(`/api/code?code=${code}`); showCode(code); }
      },
      trouble: () => { mine.up = false; resolve(); if (mine.open && door === mine) showCode(mine.code); },
    }));
  });
}
api('/api/online').then(({ meet }) => { if (meet) $('where').textContent = 'Friends can join from anywhere with your code.'; }, () => {});
function closeDoor() { door?.close(); door = null; }
addEventListener('pagehide', () => { closeDoor(); ws?.close(); }); // say goodbye, or your friends wait 15 seconds for you
// Kicking somebody also changes the code, or they'd be right back
async function kick(id) {
  send({ t: 'kick', id });
  if (door?.up) door.newCode(); else await api('/api/code');
}

async function start(how, slot = 0) {
  startSound();
  settings.name = $('name').value.trim();
  save();
  const note = (t) => { $('menuNote').textContent = t; };
  const buttons = document.querySelectorAll('#menu button');
  buttons.forEach((b) => { b.disabled = true; });
  try {
    let to = `ws://${location.host}/play`, code;
    const { meet } = how === 'solo' ? {} : await api('/api/online');
    if (how === 'solo') await api(`/api/solo?slot=${slot}`);
    closeDoor();
    if (how === 'host') {
      note('Opening your game to your friends...');
      code = (await api(`/api/host?slot=${slot}&code=${(meet && await openDoor(meet)) || ''}`)).code;
      if (door) {
        door.open = true;
        if (!door.up) { door.code = code; door.want(code); } else if (door.code !== code) ({ code } = await api(`/api/code?code=${door.code}`)); // it came in just now
      }
    }
    if (how === 'join') {
      code = $('joinCode').value.trim();
      if (!/^\d{4}$/.test(code)) throw new Error('Type the 4-digit code your friend sees.');
      note('Looking for that game...');
      const near = await api(`/api/find?code=${code}${meet ? '&quick=1' : ''}`).catch((e) => { if (!meet) throw e; });
      to = near ? `ws://${near.host}:${near.port}/play` : await joinOnline(meet, code);
    }
    await connect(to, code);
    showCode(code);
    if (door && !door.up) feed('Couldn\'t get online. For now, only friends on your Wi-Fi can join');
    note('');
  } catch (e) {
    closeDoor();
    note(e.message);
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}
// `to` is an address, or somebody we're already connected to
function connect(to, code) {
  return new Promise((resolve, reject) => {
    const sock = typeof to === 'string' ? new WebSocket(to) : to;
    sock.binaryType = 'arraybuffer';
    let joined = false, why = 'Could not connect to that game.';
    const giveUp = setTimeout(() => sock.close(), 6000);
    const hello = () => sock.send(JSON.stringify({ t: 'hello', net: NET, name: settings.name, code }));
    if (sock.readyState === 1) hello(); else sock.onopen = hello;
    sock.onmessage = (e) => {
      if (typeof e.data !== 'string') { if (ws === sock) hearFriend(e.data); return; }
      const m = JSON.parse(e.data);
      if (m.t === 'no') { why = m.why; return; }
      if (m.t === 'welcome' && m.net !== NET) { why = 'Your friend needs to get the newest Off Duty first.'; sock.close(); return; }
      if (m.t === 'welcome') {
        joined = true;
        clearTimeout(giveUp);
        ws = sock;
        enter(m);
        resolve();
        return;
      }
      if (ws === sock) on[m.t]?.(m);
    };
    sock.onclose = () => {
      clearTimeout(giveUp);
      if (!joined) return reject(new Error(why));
      if (ws === sock) toMenu(kicked ? 'You got kicked out of that game.' : left ? '' : 'Lost the connection to the game.');
    };
  });
}
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

function enter(m) {
  me = newMe(m);
  people = new Map(m.people.map((p) => [p.id, person(p)]));
  roster.clear(); said.clear();
  snaps = []; clockGap = null; delay = DELAY[0]; bumpy = 0; items = []; effects = []; status = null; left = kicked = false;
  links = []; strain = 0; upAt = 0; inv = EMPTY;
  friends = new Map(); jobsDone = 0; records = {}; loves = []; tipped = false;
  stopGames();
  leaveVoice();
  clearBar();
  clearFire();
  soberUp();
  blackout(null);
  dayCard(null);
  on.cell({ open: m.cell });
  on.back({ open: m.back });
  startCars(m);
  setupMap(city);
  $('menu').hidden = true;
  $('hud').hidden = false;
  $('feed').replaceChildren();
  setScreen('play');
}
function toMenu(text) {
  closeDoor();
  ws = null; me = null; status = null;
  keys.clear();
  stopGames();
  leaveVoice();
  leaveTable();
  soberUp();
  blackout(null);
  showroom();
  big(null);
  dayCard(null);
  setScreen('menu');
  closeSlots();
  $('menu').hidden = false;
  $('hud').hidden = true;
  $('menuNote').textContent = text;
  api('/api/leave').catch(() => {});
}
const person = (card) => ({ card, look: card.look, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, walk: Math.random() * 6, pose: '', downFor: 0, stepAt: 0 });

// ---- Things the host tells us -----------------------------------------------------------
const now = () => performance.now() / 1000;
const hear = (x, z) => {
  const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
  return { d, pan: d < 0.1 ? 0 : (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / d };
};
const at = (id) => (id === me.id ? me : people.get(id));
const on = {
  code(m) { showCode(m.code); },
  kicked() { left = true; kicked = true; },
  roster(m) {
    roster = new Map(m.players.map((p) => [p.id, p]));
    for (const p of m.players) {
      if (p.id === me.id) me.look = p.look;
      else if (people.has(p.id)) people.get(p.id).look = p.look;
      else people.set(p.id, person({ ...p, kind: 'player' }));
    }
    for (const [id, p] of people) if (p.card.kind === 'player' && !roster.has(id)) people.delete(id);
    if (!$('pause').hidden) fillVolumes();
    if (tipped || roster.size < 2 || settings.voice === 'off') return;
    tipped = true;
    feed(settings.voice === 'hold' ? 'Hold V to talk to people close by, or B for your walkie-talkie' : 'Your microphone is on. Hold B for your walkie-talkie');
  },
  person(m) { people.set(m.person.id, person(m.person)); },
  snap(m) {
    const gap = m.at - now();
    // Trust the quickest messages; slow ones just had a bad trip.
    clockGap = clockGap === null || Math.abs(gap - clockGap) > 0.5 ? gap : gap > clockGap ? lerp(clockGap, gap, 0.3) : lerp(clockGap, gap, 0.01);
    // How far back do we need to be to always have the next one in time?
    let i = snaps.length;
    while (i > 0 && snaps[i - 1].at > m.at) i--; // over the internet a newer one can overtake it
    const latest = i === snaps.length;
    if (i) bumpy = Math.max(bumpy - 0.0005, Math.min(0.5, clockGap - gap + m.at - snaps[i - 1].at));
    snaps.splice(i, 0, { at: m.at, people: new Map(m.people.map((p) => [p[0], p])), cars: new Map(m.cars.map((c) => [c[0], c])), booms: m.booms, goobs: new Map((m.goobs || []).map((g) => [g[0], g])) });
    if (snaps.length > 30) snaps.shift();
    if (!latest) return;
    items = m.items;
    links = m.links;
  },
  gone(m) { people.delete(m.id); }, // for good. People who are just far away aren't in the news, but they'll be back
  me(m) { status = m; },
  // Somebody handed you something while your hands were empty
  hand(m) { me.sel = m.slot; },
  inv(m) {
    const more = m.cash - inv.cash;
    if (more && inv !== EMPTY) {
      pop(more);
      if (more > 0 && screen !== 'shop') play('kaching', null, 0.5);
    }
    inv = m;
    drawSlots(inv, me.sel);
  },
  tp(m) {
    Object.assign(me, { x: m.x, y: m.y, z: m.z, vx: 0, vy: 0, vz: 0, tp: m.n, grounded: true });
    me.stairs = 0;
    if (m.yaw !== undefined) { turn.clear(); me.yaw = me.bedYaw = m.yaw; me.pitch = 0; }
  },
  ride(m) { setRide(m, me); closeBag(); if (!m.car) me.reloadAt = 0; },
  bump(m) { bumped(m, now()); },
  // A car sent you flying
  fling(m) { Object.assign(me, { vx: m.vx, vy: m.vy, vz: m.vz, grounded: false, flying: true }); shake = 1.6; pain(); },
  note(m) { feed(m.text); if (m.text.startsWith('Picked up')) play('pickup'); },
  say(m) {
    const p = people.get(m.id);
    if (!p) return;
    said.delete(m.id); // so whoever spoke last is last
    said.set(m.id, { key: `${m.id}-${now()}`, text: m.text, from: now(), until: now() + 2.2 + m.text.length * 0.045 });
    play(/[A-Z]{4}/.test(m.text) ? 'scream' : 'talk', hear(p.x, p.z), 0.5, 22);
  },
  shot(m) {
    const by = at(m.by);
    if (!by) return;
    const from = muzzle(by, m.by === me.id);
    if (m.by !== me.id) {
      if (m.w !== 'pellet') {
        play(m.w, hear(by.x, by.z), 0.9, 80);
        muzzleFlash(from, m.w);
      }
    } else if (m.hit) {
      hitMark(m.head);
      if (now() - dingAt > 0.05) play(m.head ? 'head' : 'ding', null, 0.5); // once per shotgun blast is plenty
      dingAt = now();
    }
    const zap = m.w === 'taser', loud = m.w !== 'pellet' || Math.random() < 0.3;
    effects.push({ kind: zap ? 'wire' : 'trace', from, to: m.to, hit: m.hit, by: m.by, t: 0, life: zap ? 0.7 : 0.07, color: m.w === 'blaster' ? '#8affc8' : '#ffe6a3' });
    if (m.hit) {
      const v = at(m.hit);
      if (loud) play('hit', hear(m.to[0], m.to[2]), 0.7);
      if (!zap) burst(m.to, m.goob ? '#ff9ad5' : v?.card?.kind === 'dale' ? '#ffe28a' : '#b3202c', m.goob ? 4 : 9);
    } else if (m.wall) {
      if (loud) play('wall', hear(m.to[0], m.to[2]), 0.5);
      burst(m.to, '#c9bfae', 5);
    }
  },
  reload(m) { const p = at(m.id); if (p && m.id !== me.id) play('reload', hear(p.x, p.z), 0.4, 15); },
  hurt() { leaveShop(); pain(); shake = Math.max(shake, 0.5); play('hit', null, 0.6); },
  tased() { leaveShop(); shake = 2; play('taser'); $('zap').animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }, { opacity: 0 }], TASER.playerStun * 1000); },
  pee(m) { effects.push({ kind: 'puddle', x: m.x, z: m.z, t: 0, life: 40 }); if (m.id === me.id) feed('You peed yourself'); },
  wanted(m) {
    if (m.id === me.id) play('wanted');
    else feed(`${roster.get(m.id)?.name || 'Someone'} is wanted`);
  },
  cell(m) { cellOpen = m.open; setCellDoor(city, m.open); if (me && snaps.length) play('cuffs', hear(CELL.door, CELL.z0), 0.8); },
  back(m) { backOpen = m.open; setBackDoor(city, m.open); if (me && snaps.length) play('door', hear(BACK_DOOR.x, BACK_DOOR.z), 0.8, 25); },
  rustle(m) { play('rustle', hear(m.x, m.z), 0.6, 12); },
  // Stores: `how` is empty when you've just walked up to one
  shop(m) {
    if (!m.how && screen === 'play') setScreen('shop');
    if (screen === 'shop') openShop(m, inv);
  },
  shopEnd() { leaveShop(); },
  yum(m) { const p = at(m.id); if (p) play(m.what === 'coffee' || m.what in DRINKS ? 'drink' : m.what === 'zoomies' ? 'pills' : 'eat', m.id === me.id ? null : hear(p.x, p.z), 0.7, 14); },
  // ---- Dale's, and the people you know. The rest is in bar.js
  friends(m) { friends = new Map(m.list); jobsDone = m.jobs; },
  heart(m) {
    const p = people.get(m.id);
    if (!p) return;
    loves.push({ id: m.id, up: m.up, t: now() });
    if (loves.length > 12) loves.shift();
    play(m.up ? 'heart' : 'sad', hear(p.x, p.z), 0.5, 20);
  },
  board(m) { records = m.records; },
  won(m) { const p = at(m.id); if (!p) return; play('win', m.id === me.id ? null : hear(p.x, p.z), 0.6, 20); for (const c of ['#ffc94d', '#ff5c8a', '#63d471', '#6db7ff']) burst([p.x, p.y + 2, p.z], c, 7, [0, 2, 0]); },
  swing(m) {
    const p = at(m.id), v = m.hit && at(m.hit);
    if (p && m.id !== me.id) { play('whoosh', hear(p.x, p.z), 0.5, 15); p.swungAt = now(); }
    if (!v) return;
    play('thwack', hear(v.x, v.z), 0.9, 30);
    if (m.id === me.id) { hitMark(false); shake = Math.max(shake, 0.35); }
  },
  broke(m) { const p = at(m.id); if (!p) return; play('snap', hear(p.x, p.z), 0.9, 25); burst([p.x - Math.sin(p.yaw) * 0.7, p.y + 1.2, p.z - Math.cos(p.yaw) * 0.7], '#d9b07a', 12); },
  goo(m) {
    const p = at(m.id);
    if (!p) return;
    const color = m.gunk ? GUNKY[0] : '#a8b84a';
    burst([p.x, p.y + 1.3, p.z], color, 14);
    if (!wading(p)) effects.push({ kind: 'puddle', color, x: p.x, z: p.z, t: 0, life: 40 });
    if (m.id === me.id) { gooed(); play('splash', null, 0.8); shake = Math.max(shake, 0.6); }
  },
  cross() { stopGames(); closeBag(); leaveTable(); leaveShop(); if (screen !== 'play' && screen !== 'pause') setScreen('play'); blackout('You ate too many.', true); play('cross', null, 0.8); feed('Something is clucking. Click to shoot, R to reload, 1 and 2 to switch'); },
  back2(m) { play('cross', null, 0.5); blackout(m.text, true); feed(m.text); },
  splat(m) {
    const s = GOOBERS[m.kind].size;
    play('splat', hear(m.x, m.z), Math.min(1.2, 0.5 + s * 0.25), 45);
    for (const [c, n] of [['#ffffff', 9], ['#6f93ad', 6], ['#ff7fb8', 7]]) burst([m.x, m.y + 0.5 * s, m.z], c, Math.round(n * Math.sqrt(s)), [0, 1.5, 0], 0.07 * s);
    effects.push({ kind: 'puddle', color: '#ff7fb8', x: m.x, z: m.z, t: 0, life: 12 });
    if (m.kind === 'mother') { shake = 1.4; feed('MOTHER GOOBER is down!'); }
  },
  sewer(m) { feed(m.down ? 'You\'re in the sewer. No cop is paid enough to follow you down here' : `You're back on the street: ${nice(m.name)}`); if (m.down && !inv.slots.some((i) => i?.type === 'bucket')) feed('All this gunk, and you didn\'t bring a bucket'); },
  lid(m) { play('lid', hear(m.x, m.z), 0.7, 30); },
  scoop(m) { play('scoop', m.id === me.id ? null : hear(m.x, m.z), 0.8, 20); const p = at(m.id); if (p) burst([p.x - Math.sin(p.yaw) * 0.8, p.y + 0.3, p.z - Math.cos(p.yaw) * 0.8], GUNKY[0], 10); },
  dump(m) {
    const p = at(m.id), mine = m.id === me.id;
    play('gunk', mine ? null : hear(m.x, m.z), 0.9, 25);
    if (!p) return;
    effects.push(...splashOf(p, mine ? 1.25 : 1));
    if (!inSewer(m.x, m.z)) for (const [d, s] of [[0, 0], [0.9, 0.5], [0.8, -0.5]]) effects.push({ kind: 'puddle', color: GUNKY[d ? 1 : 0], x: m.x - Math.sin(p.yaw) * d + Math.cos(p.yaw) * s, z: m.z - Math.cos(p.yaw) * d - Math.sin(p.yaw) * s, t: 0, life: 40 });
  },
  puke(m) {
    const p = at(m.id);
    if (m.spew) effects.push({ kind: 'spew', by: m.id, t: 0, life: VOMIT.seconds });
    play('puke', m.id === me.id ? null : hear(m.x, m.z), 0.8, 20);
    effects.push({ kind: 'puddle', color: '#a8b84a', x: m.x, z: m.z, t: 0, life: 40 });
    if (p) burst([p.x - Math.sin(p.yaw) * 0.3, p.y + (m.id === me.id ? eyeHeight() - 0.1 : 1.5), p.z - Math.cos(p.yaw) * 0.3], '#a8b84a', 16, [-Math.sin(p.yaw) * 2, 0, -Math.cos(p.yaw) * 2]);
    if (m.id === me.id) shake = Math.max(shake, 0.8);
  },
  out(m) { stopGames(); closeBag(); leaveTable(); blackout('That was one too many.'); play('drop', null, 0.7); },
  woke(m) { blackout(m.text, true); },
  place(m) { play('door', null, 0.6); if (m.inside) feed(`You're in ${m.name}. Nobody will look for you here`); },
  job(m) { if (m.id === me.id) play('win', null, 0.4); },
  boom(m) {
    const h = hear(m.x, m.z);
    const size = m.size || 1;
    play('boom', h, 1.3 * Math.min(1.2, size), 150);
    shake = Math.max(shake, clamp((2.3 - h.d / 14) * Math.min(1.3, size), 0, 2.6));
    effects.push({ kind: 'blast', at: [m.x, m.y + 0.3, m.z], t: 0, life: 0.45 });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28, up = Math.random(), far = (1 + Math.random() * 3.2) * size, flat = Math.sqrt(1 - up * up);
      effects.push({ kind: 'puff', at: [m.x, m.y, m.z], to: [Math.cos(a) * flat * far, 0.3 + up * far, Math.sin(a) * flat * far], size: (0.8 + Math.random() * 1.7) * size, t: 0, life: 0.8 + Math.random() * 1.3 });
    }
    burst([m.x, m.y + 0.3, m.z], '#33363f', 30, [0, 4, 0], 0.12);
    burst([m.x, m.y + 0.3, m.z], '#ffb347', 18, [0, 5, 0], 0.04);
  },
  // Time skipped ahead
  day(m) {
    leaveTable();
    blackout(null);
    stopGames();
    closeBag();
    said.clear();
    effects = [];
    dayCard(m);
    upAt = now() + 1.8;
    play(m.back ? 'door' : m.morning ? 'alarm' : 'punch', null, 0.6);
  },
  cuffStart(m) { const p = people.get(m.id); if (p) { closeBag(); startCuff(m, p, send); } },
  cuffEnd() { endCuff(); },
  click(m) { play('cuffs', hear(m.x, m.z), 0.7, 25); },
  pickStart(m) { closeBag(); startPick(m, send); },
  talk(m) { closeBag(); startTalk(m.chat ? { ...m, name: `${m.name}  ${hearts(m.name)}` } : m, send); },
  talkEnd() { stopGames(); },
  rip(m) { burst([m.x, m.y, m.z], '#b3202c', 26); play('hit', hear(m.x, m.z)); play('scream', hear(m.x, m.z)); if (m.id === me.id) { pain(); shake = 2; } },
  died(m) { stopGames(); leaveTable(); blackout(null); stopDriving(); status = { ...status, hp: 0, dead: PLAYER.respawn }; big('WASTED', `${m.by} got you. ${m.jail ? 'Back to your cell you go.' : 'Dale will patch you up.'}`); closeBag(); },
  busted(m) {
    play('cuffs'); play('busted');
    stopGames();
    leaveTable();
    blackout(null);
    big('BUSTED', `${m.by} took all your stuff and locked you up.`);
    closeBag();
    setTimeout(() => { if (!status?.dead) big(null); }, 2600);
  },
};

for (const [k, fn] of Object.entries(carMessages)) on[k] = (m) => fn(m, now());
for (const [k, fn] of Object.entries(fireMessages)) on[k] = (m) => fn(m, { t: now(), hear, at, me });
for (const [k, fn] of Object.entries(otherMessages)) on[k] = (m) => fn(m, { t: now(), hear });
for (const [k, fn] of Object.entries(barMessages)) on[k] = (m) => fn(m, { t: now(), hear, at, me });

function muzzle(p, mine) {
  const yaw = p.yaw, pitch = p.pitch || 0, eye = p.y + (mine ? eyeHeight() : 1.38);
  const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const long = { shotgun: 0.42, tommy: 0.3, blaster: 0.3 }[mine ? me.item : p.pose] || 0;
  const side = mine ? 0.14 * (1 - me.ads) : 0.12, out = (mine ? 0.6 : 0.75) + long;
  return [p.x + f[0] * out + Math.cos(yaw) * side, eye + f[1] * out - (mine ? 0.09 : 0), p.z + f[2] * out - Math.sin(yaw) * side];
}
function muzzleFlash(p, weapon) {
  effects.push({ kind: 'flash', at: p, color: weapon === 'taser' ? '#9fe8ff' : weapon === 'blaster' ? '#8affc8' : '#ffd27a', t: 0, life: 0.05, big: { gun: 1, shotgun: 1.8, tommy: 1.1, blaster: 0.9 }[weapon] || 0.5 });
}
function burst(p, color, n, push = [0, 0, 0], big = 0) {
  for (let i = 0; i < n; i++) {
    effects.push({
      kind: 'bit', x: p[0], y: p[1], z: p[2], vx: push[0] + (Math.random() - 0.5) * 3.5, vy: push[1] + Math.random() * 3, vz: push[2] + (Math.random() - 0.5) * 3.5,
      color, size: 0.025 + Math.random() * (0.04 + big), t: 0, life: (0.5 + Math.random() * 0.4) * (big ? 2 : 1),
    });
  }
}

// ---- Controls ---------------------------------------------------------------------------
$('solo').onclick = () => choose('solo');
$('host').onclick = () => choose('host');
$('slotsBack').onclick = closeSlots;
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !me && slotsOpen()) closeSlots(); });
$('join').onclick = () => start('join');
$('joinCode').onkeydown = (e) => { if (e.key === 'Enter') start('join'); };
$('resume').onclick = () => { if (me) setScreen('play'); else showSettings(false); };
$('settings').onclick = () => showSettings(true);
$('leave').onclick = () => { left = true; ws?.close(); };
for (const id of ['solo', 'host', 'join', 'settings']) $(id).disabled = false; // everything's loaded
setupBag((a, b) => send({ t: 'swap', a, b }));
setupShop((m) => send(m), () => leaveShop());

// The same panel works as the pause menu and as the settings on the main menu.
function showSettings(on) {
  $('pause').hidden = !on;
  $('pause').classList.toggle('settings', !me);
  $('pauseTitle').textContent = me ? 'Paused' : 'Settings';
  $('pauseNote').hidden = $('leave').hidden = !me;
  $('resume').textContent = me ? 'Back to it' : 'Done';
  if (on) { fillMics(); fillVolumes(); } else testMic(false);
}
function setScreen(s) {
  screen = s;
  showSettings(s === 'pause');
  $('bag').hidden = s !== 'bag';
  $('shop').hidden = s !== 'shop';
  $('map').hidden = s !== 'map';
  if (s !== 'shop') closeShop();
  resetBag();
  if (s === 'play') grabMouse(now() + 2);
  else {
    keys.clear();
    mouse.fire = mouse.aim = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
// It can be refused for about a second after Esc, so keep asking. After that, a click does it.
function grabMouse(until) {
  if (debug || screen !== 'play' || document.pointerLockElement) return;
  const ask = (how) => Promise.resolve($('view').requestPointerLock(how));
  // Straight from the mouse, without Windows speeding it up when you move fast
  ask({ unadjustedMovement: true }).catch((e) => { if (e?.name === 'NotSupportedError') return ask(); throw e; }).catch(() => { if (now() < until) setTimeout(grabMouse, 150, until); });
}
const mouse = { fire: false, aim: false, fresh: false };
const atTable = () => status?.hold === 'pool'; // playing pool
let escHeld = false;
const locked = () => debug || !!document.pointerLockElement;
const closeBag = () => { if (screen === 'bag' || screen === 'shop') setScreen('play'); };
const leaveShop = () => { if (screen === 'shop') setScreen('play'); };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && screen === 'play' && me) setScreen('pause'); });
addEventListener('blur', () => { keys.clear(); mouse.fire = mouse.aim = escHeld = false; });

addEventListener('keydown', (e) => {
  if (screen === 'menu' && e.code === 'Escape') showSettings(false);
  if (screen === 'menu' || !me) return;
  if (voiceKey(e.code, true)) { e.preventDefault(); return; }
  if (e.code === 'KeyI' && !e.repeat) { if (screen === 'play' && !status?.dead && !atTable()) setScreen('bag'); else if (screen === 'bag') setScreen('play'); return; }
  if (e.code === 'KeyM' && !e.repeat) { if (screen === 'play' && !status?.dead && !status?.rest && !atTable() && !busy()) { if (status?.away) feed('Nobody ever made a map of this place'); else setScreen('map'); } else if (screen === 'map') setScreen('play'); return; }
  if (e.code === 'Escape') { if (e.repeat) return; if (screen === 'play') setScreen('pause'); else escHeld = true; return; }
  if (screen === 'map') return;
  if (screen === 'shop') {
    if (!/^F\d/.test(e.code)) e.preventDefault();
    if (e.code === 'KeyE' && !e.repeat) leaveShop();
    else if (!e.repeat) shopKey(e.code);
    return;
  }
  if (screen !== 'play') return;
  if (e.code === 'KeyE' && status?.rest && !e.repeat) { send({ t: 'rise' }); return; }
  if (e.code === 'Space' && status?.hold === 'cuff' && !e.repeat) { e.preventDefault(); send({ t: 'struggle' }); return; }
  if (busy()) { e.preventDefault(); if (!e.repeat) gameKey(e.code); return; }
  if (atTable()) { e.preventDefault(); if (e.code === 'KeyE' && !e.repeat) send({ t: 'poolLeave' }); return; }
  if (['Space', 'Tab', 'KeyS', 'KeyF', 'KeyR', 'KeyD'].includes(e.code) || e.ctrlKey) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (/^Digit[123]$/.test(e.code)) { const slot = Number(e.code[5]) - 1; pick(slot === me.sel ? -1 : slot); } // the same one again puts it away
  if (e.code === 'KeyH' && !riding()) pick(me.sel < 0 ? me.last ?? 0 : -1);
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyQ' && inv.slots[me.sel]) { send({ t: 'drop' }); play('drop'); }
  if (e.code === 'KeyE' && riding()) send({ t: 'exit' });
  else if (e.code === 'KeyE' && aimed) send({ t: aimed.tank ? 'tank' : 'use', id: aimed.id });
  if (e.code === 'KeyG' && status?.spill > 0) send({ t: 'puke' });
  if (e.code === 'KeyF' && status?.cuff) send({ t: 'pick' });
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  voiceKey(e.code, false);
  // Letting go of Esc also lets go of the mouse, so a panel can't close before that.
  if (e.code === 'Escape' && escHeld && screen !== 'menu' && screen !== 'play') setScreen('play');
  if (e.code === 'Escape') escHeld = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
$('view').addEventListener('mousedown', (e) => {
  if (screen !== 'play') return;
  if (!locked()) { setScreen('play'); return; }
  if (e.button === 0) { mouse.fire = mouse.fresh = true; if (busy()) { mouse.fresh = false; pressPick(); } }
  if (e.button === 2) mouse.aim = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.aim = false; });
addEventListener('mousemove', (e) => {
  if (screen !== 'play' || !locked() || !me || status?.dead || talkingTo()) return;
  if (cuffing()) { aimCuff(e.movementX * settings.sens, e.movementY * settings.sens); return; }
  if (atTable()) { aimPool(e.movementX * settings.sens, e.movementY * settings.sens, mouse.aim); return; }
  const k = 0.0022 * settings.sens * (1 - me.ads * 0.4) * (1 - me.pull * 0.55);
  lookedAt = now();
  turn.add(-e.movementX * k, -e.movementY * k);
});
addEventListener('wheel', (e) => { if (screen === 'play' && me) pick(((me.sel + 1 + (e.deltaY > 0 ? 1 : 3)) % 4) - 1); }, { passive: true });

function pick(slot) {
  if (slot === me.sel || busy() || atTable()) return;
  if (me.sel >= 0) me.last = me.sel;
  me.sel = slot; // -1 is empty hands
  me.pulling = false;
  me.reloadAt = me.use = 0;
  me.lower = 1;
  send({ t: 'select', slot });
  drawSlots(inv, slot);
}
function reload() {
  const it = inv.slots[me.sel], gun = GUNS[it?.type];
  if (!gun || it.ammo >= gun.mag || me.reloadAt || stopped()) return;
  me.reloadAt = now();
  send({ t: 'reload' });
  play('reload', null, 0.6);
}
const stopped = () => !status || now() < upAt || status.dead > 0 || status.stun > 0 || !!status.hold || busy();
const reloadTime = () => (GUNS[me.item] || GUN).reload * (status?.lost ? 2 : 1);
const eyeHeight = () => lerp(PLAYER.eye, PLAYER.crouchEye, me.crouch);
const facing = () => [-Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch)];

function tryFire(t) {
  const it = inv.slots[me.sel], fresh = mouse.fresh;
  mouse.fresh = false;
  // Darts go when you let go of the button
  if (it?.type === 'darts' && !riding()) {
    if (mouse.fire && !me.pulling) me.pulling = t >= me.useAt;
    if ((mouse.fire || !me.pulling) && !(fresh && !mouse.fire)) return;
    me.pulling = false;
    if (t < me.useAt || status.cuff?.hands === 2) return;
    me.useAt = t + DART.cooldown + 0.05;
    me.use = 1;
    const d = facing(), wild = (1 - me.pull) * 0.05; // throw it without taking your time, and it goes wherever it likes
    send({ t: 'fire', d: d.map((v) => v + (Math.random() - 0.5) * 2 * wild) });
    play('whoosh', null, 0.25);
    return;
  }
  me.pulling = false;
  if (!mouse.fire && !fresh) return;
  if (!it || stopped() || me.reloadAt || status.cuff?.hands === 2 || driving()) return;
  const gun = GUNS[it.type];
  if (gun) {
    if ((!fresh && !gun.auto) || t < me.fireAt) return;
    if (it.ammo <= 0) { if (fresh) play('dry'); reload(); return; }
    me.fireAt = (t - me.fireAt < 0.03 ? me.fireAt : t) + gun.cooldown;
  } else if (['cue', 'boombox'].includes(it.type)) {
    if (!fresh || t < me.useAt || riding()) return;
    me.useAt = t + CUE.cooldown;
    me.use = 1;
    send({ t: 'fire', d: facing() });
    play('whoosh', null, 0.6);
    return;
  } else if (ITEMS[it.type].click) {
    // Eating, drinking, dropping a twenty
    if ((!fresh && !(it.type === 'gascan' && it.gas)) || t < me.useAt) return;
    me.useAt = t + 0.4;
    me.use = it.type === 'gascan' || it.type === 'matches' ? 0 : 1;
    if (it.type === 'gascan') me.pourAt = t;
    send({ t: 'fire' });
    return;
  } else if (it.type === 'taser') {
    if (!fresh || t < me.tazeAt) return;
    me.tazeAt = t + TASER.cooldown;
  } else return;
  const d = facing(), spread = gun ? (0.012 + Math.hypot(me.vx, me.vz) * 0.004 + (me.grounded ? 0 : 0.03)) * (1 - me.ads * 0.85) : 0;
  for (let i = 0; i < 3; i++) d[i] += (Math.random() - 0.5) * 2 * spread;
  const l = Math.hypot(...d);
  send({ t: 'fire', d: d.map((v) => v / l), at: clockGap === null ? undefined : now() + clockGap - delay });
  play(it.type, null, 0.8);
  muzzleFlash(muzzle(me, true), it.type);
  me.kick = 1;
  if (gun) me.recoil += { shotgun: 0.07, tommy: 0.011, blaster: 0.006 }[it.type] || 0.02;
  if (gun?.auto) me.yaw += (Math.random() - 0.5) * 0.012;
  if (it.type === 'shotgun') shake = Math.max(shake, 0.5);
}

// ---- Every frame ------------------------------------------------------------------------
const turn = new Turn();
// Turns you as far as the mouse says, with your hands a little behind
function lookAround(dt) {
  if (screen !== 'play' || status?.dead || cuffing() || atTable()) turn.clear();
  const [yaw, pitch] = turn.take(dt);
  me.yaw += yaw;
  me.pitch = clamp(me.pitch + pitch, -1.5, 1.5);
  me.swayX = spring(me.lagX ||= [0, 0], clamp(yaw / dt * 0.007, -0.03, 0.03), dt);
  me.swayY = spring(me.lagY ||= [0, 0], clamp(-pitch / dt * 0.007, -0.03, 0.03), dt);
}

let lastMove = 0;
function control(dt) {
  const t = now(), free = screen === 'play' && !stopped();
  const k = (c) => (free && keys.has(c) ? 1 : 0);
  let fx = k('KeyD') - k('KeyA'), fz = k('KeyS') - k('KeyW');
  const l = Math.hypot(fx, fz) || 1;
  fx /= l; fz /= l;
  const crouching = !riding() && (k('KeyC') || k('ControlLeft'));
  if (riding()) {
    if (driving()) {
      const input = status?.dead || status?.stun > 0 ? null : { gas: k('KeyW') - k('KeyS'), steer: steering(k('KeyA') - k('KeyD'), t, dt), hand: !!k('Space') };
      driveCar(input, !!k('KeyH'), dt, t, t + (clockGap || 0));
    }
    poseCars(dt, t);
    sitDown(me);
    // Eyes back on the road
    const c = carOf(riding().car);
    if (driving() && t - lookedAt > 1.4 && Math.hypot(c.vx, c.vz) > 3 && !busy()) {
      me.yaw = lerpAngle(me.yaw, c.yaw, 1 - Math.exp(-3.5 * dt));
      me.pitch = lerp(me.pitch, -0.04, 1 - Math.exp(-3.5 * dt));
    }
    finishMove(dt, t, free, 0);
    return;
  }
  poseCars(dt, t);
  if (status?.rest) { me.vx = me.vy = me.vz = 0; finishMove(dt, t, false, 0); return; }
  me.crouch = lerp(me.crouch, crouching, 1 - Math.exp(-14 * dt));
  if (me.flying && me.grounded && me.vy <= 0 && Math.hypot(me.vx, me.vz) < 1) me.flying = false;
  const sprinting = !crouching && k('ShiftLeft') && fz < 0 && !mouse.aim && !(status?.head > 0);
  const speed = (crouching ? PLAYER.crouch : sprinting ? PLAYER.sprint : PLAYER.walk) * legs(status || {}) * (1 - tipsy() * 0.22);
  if (fx || fz) fx += stumble(t); // a few drinks in, straight ahead isn't
  me.low = status?.trip?.moongum ? DRUGS.moongum.gravity : 1;
  const s = Math.sin(me.yaw), c = Math.cos(me.yaw), grip = 1 - Math.exp(-(me.flying ? (me.grounded ? 5 : 0.3) : me.grounded ? 14 : 3) * dt);
  me.vx = lerp(me.vx, (fx * c + fz * s) * speed, grip);
  me.vz = lerp(me.vz, (fz * c - fx * s) * speed, grip);
  if (k('Space') && me.grounded) { me.vy = PLAYER.jump; me.grounded = false; }
  const y = me.y, fell = me.vy, up = me.grounded;
  if (!status?.dead) { moveActor(me, dt, city.solids); pushOut(me, dt); }
  if (up && me.grounded) me.stairs = clamp((me.stairs || 0) + y - me.y, -0.5, 0.5); // your eyes take a moment to follow you up a curb
  else if (me.grounded && fell < -2) (me.dip ||= [0, 0])[1] += Math.max(-1.6, fell * 0.17); // your knees bend when you land
  tugOnCuffs(dt, sprinting);
  // Don't stand inside people
  for (const p of people.values()) {
    if (p.pose === 'dead' || p.pose === 'stun' || !p.shown || p.car) continue;
    const dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.02 && d < 0.5 && Math.abs(p.y - me.y) < 1.5) {
      const push = Math.min(0.5 - d, 2.5 * dt);
      const next = { ...me, vx: (dx / d) * push / dt, vz: (dz / d) * push / dt, vy: 0 };
      moveActor(next, dt, city.solids);
      me.x = next.x; me.z = next.z;
    }
  }
  const pace = Math.hypot(me.vx, me.vz), before = me.walk;
  if (me.grounded && pace > 0.5) {
    me.walk += pace * dt * 2.1;
    if (Math.floor(before / Math.PI) !== Math.floor(me.walk / Math.PI)) play(wading(me) ? 'squelch' : 'step', null, crouching ? 0.06 : 0.16 + pace * 0.03);
  }
  finishMove(dt, t, free, crouching);
}

// The part that's the same on foot and in a car: shooting, whatever's in your hands, and telling the host.
function finishMove(dt, t, free, crouching) {
  const [side, up] = drift(t, dt, status || {}, me.pull);
  if (free) { me.yaw += side; me.pitch = clamp(me.pitch + up, -1.5, 1.5); }
  me.pull = lerp(me.pull, me.pulling ? 1 : 0, 1 - Math.exp(-11 * dt));
  if (atTable()) { playPool(dt, t, me, screen === 'play' ? mouse : {}, send, [side, up]); mouse.fresh = false; } else leaveTable();
  me.air = lerp(me.air, me.onAir ? 1 : 0, 1 - Math.exp(-14 * dt));
  if (free && !me.onAir) tryFire(t); else { mouse.fresh = false; me.pulling = false; }
  const it = inv.slots[me.sel], gun = GUNS[it?.type];
  if (me.reloadAt && t > me.reloadAt + reloadTime()) me.reloadAt = 0;
  if (stopped() || !gun) me.reloadAt = 0;
  const chewing = me.use > 0.35 && ITEMS[me.item]?.click; // finish your bite before it's gone
  if (me.item !== (it?.type || null) && !chewing) {
    if (me.sel === me.had) me.fireAt = Math.max(me.fireAt, t + 0.5); // your gun just came back into your hand. Don't shoot Dale
    me.had = me.sel;
    me.item = it?.type || null;
    me.lower = 1;
  }
  me.lower = Math.max(0, me.lower - dt * 4);
  me.kick = Math.max(0, me.kick - dt * (me.item === 'shotgun' ? 3.6 : 9));
  me.use = Math.max(0, me.use - dt * 3);
  me.pitch = clamp(me.pitch + me.recoil * Math.min(1, dt * 25), -1.5, 1.5);
  me.recoil *= Math.max(0, 1 - dt * 25);
  // Aiming at somebody up close is how you rob them, so the host wants to know
  const aiming = !!(mouse.aim && gun && !me.reloadAt && free && !me.onAir);
  if (aiming !== me.aiming) { me.aiming = aiming; send({ t: 'aim', on: aiming }); }
  me.ads = lerp(me.ads, aiming ? 1 : 0, 1 - Math.exp(-16 * dt));

  if (t - lastMove > 1 / (TICK_RATE * 1.5) && me.tp >= 0) {
    lastMove = t;
    const r = (n) => Math.round(n * 1000) / 1000;
    send({ t: 'move', n: me.tp, x: r(me.x), y: r(me.y), z: r(me.z), yaw: r(me.yaw), pitch: r(me.pitch), crouch: crouching ? 1 : 0 });
  }
}

// Cuffed to something: you can only go so far, and sprinting against it ends badly.
function tugOnCuffs(dt, sprinting) {
  const c = status?.cuff?.at;
  let pulling = false;
  if (c && !status.dead) {
    const o = c[2] && people.get(c[2])?.shown ? people.get(c[2]) : { x: c[0], z: c[1] };
    const dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz);
    if (d > c[3]) {
      const out = -(me.vx * dx + me.vz * dz) / d;
      pulling = sprinting && out > 2.5 && !status.lost;
      const v = Math.min(d - c[3], 9 * dt) / dt;
      const next = { ...me, vx: (dx / d) * v, vz: (dz / d) * v, vy: 0 };
      moveActor(next, dt, city.solids);
      me.x = next.x; me.z = next.z;
    }
  }
  strain = clamp(strain + (pulling ? dt / CUFFS.ripTime : -dt * 0.7), 0, 1);
  if (pulling) shake = Math.max(shake, strain * 0.6);
  if (strain >= 1) { strain = 0; send({ t: 'rip' }); }
}

// The two messages from the host on either side of what's on screen now, and how far along we are.
function between() {
  if (clockGap === null || !snaps.length) return null;
  const t = now() + clockGap - delay;
  let i = snaps.length - 1;
  while (i > 0 && snaps[i].at > t) i--;
  const a = snaps[i], b = snaps[Math.min(i + 1, snaps.length - 1)];
  return { a, b, k: b.at > a.at ? clamp((t - a.at) / (b.at - a.at), 0, 1) : 0 };
}
function placePeople({ a, b, k }, dt) {
  for (const [id, p] of people) {
    const A = a.people.get(id) || b.people.get(id), B = b.people.get(id) || A;
    p.shown = !!A;
    if (!A) continue;
    const jump = Math.hypot(B[1] - A[1], B[3] - A[3]) > 3 ? 1 : k;
    p.x = lerp(A[1], B[1], jump); p.y = lerp(A[2], B[2], jump); p.z = lerp(A[3], B[3], jump);
    p.yaw = lerpAngle(A[4], B[4], k); p.pitch = lerp(A[5], B[5], k);
    p.speed = lerp(p.speed, B[6], 1 - Math.exp(-12 * dt));
    p.pose = A[7]; p.crouch = A[8]; p.flags = A[9]; p.cuff = A[10]; p.car = A[11]; p.seat = A[12];
    const seat = p.car && seated(p);
    p.base = seat ? seat.base : null;
    if (seat) {
      p.x = seat.x; p.y = seat.y; p.z = seat.z; p.speed = 0;
      p.turn = Math.atan2(Math.sin(p.yaw - seat.car.yaw), Math.cos(p.yaw - seat.car.yaw));
      p.wheel = seat.car.steer * 2.6;
    }
    const down = p.pose === 'dead' || p.pose === 'stun';
    p.downFor = down ? p.downFor + dt : 0;
    const before = p.walk;
    p.walk += (p.speed * 2.1 + (p.speed > 0.2 ? 1 : 0)) * dt;
    if (p.speed > 0.4 && Math.floor(before / Math.PI) !== Math.floor(p.walk / Math.PI)) play(wading(p) ? 'squelch' : 'step', hear(p.x, p.z), p.speed > 3 ? 0.4 : 0.16, 16);
  }
}

const morning = () => status.clock < DAY.work;
// Dale opens up for you, or to let you in with a friend who's already hiding there
const level = (name) => friends.get(name) || 0, hearts = (name) => (level(name) < 0 ? '' : '♥'.repeat(level(name)) + '♡'.repeat(3 - level(name)));
const needsHiding = () => !inBack(me.x, me.z) && (status.wanted > 0 || [...people.values()].some((p) => p.card.kind === 'player' && p.shown && p.pose !== 'dead' && inBack(p.x, p.z)));
function spotText(s) {
  if (s.kind === 'bed') return s.flat !== me.flat || morning() ? '' : 'Go to sleep';
  if (s.kind === 'cot' || s.kind === 'couch') return !morning() ? 'Sleep here' : status.wanted >= 3 ? 'Sleep until tonight' : '';
  if (s.kind === 'exit') return 'Go outside';
  if (s.kind === 'hideout') { const h = hideout(s.lair); return (h.jobs ? jobsDone >= h.jobs : level(h.who[0]) > 1) ? `Go inside. ${h.who[0]} won't mind` : h.jobs ? 'Try the basement door' : 'Knock on the door'; }
  if (s.kind === 'bunk') return !status.jail ? '' : morning() ? 'Sleep until tonight' : 'Sleep until morning';
  if (status.cuff?.hands === 2) return '';
  if (s.kind === 'pool') return `Play pool${records.pool ? ` (${records.pool.name}'s record: ${records.pool.shots} shots)` : ''}`;
  if (s.kind === 'darts') return me.item === 'darts' ? '' : `${inv.slots.some((i) => i?.type === 'darts') ? 'Get your darts back' : 'Take three darts'}${records.darts ? ` (${records.darts.name}'s record: ${records.darts.points})` : ''}`;
  if (s.kind === 'rack') return inv.slots.some((i) => i?.type === 'cue') ? 'Put the pool cue back' : 'Take a pool cue';
  if (s.kind === 'uniform') return s.flat !== me.flat ? '' : status.uniform ? 'Take off your uniform' : 'Put on your uniform';
  if (s.kind === 'work') return morning() ? 'Clock in' : '';
  if (s.kind === 'backdoor') return backOpen ? '' : inBack(me.x, me.z) ? 'Open the door' : 'Try the door';
  if (s.kind === 'shop') {
    const n = [...people.values()].find((p) => p.shown && p.card.shop === s.shop);
    return !n || n.pose === 'dead' || n.pose === 'stun' ? 'Empty the register' : n.pose || n.crouch ? '' : SHOPS[s.shop].verb;
  }
  if (s.kind === 'pump') { const can = me.item === 'gascan' && inv.slots[me.sel]; return can && can.gas >= FIRE.can ? 'Your gas can is full' : can ? `Fill up your gas can (${dollars(Math.ceil(((FIRE.can - can.gas) / FIRE.can) * FIRE.fill))})` : `Pour gas on the floor (${dollars(FIRE.splash)})`; }
  if (s.kind === 'manhole') return 'Climb down into the sewer';
  if (s.kind === 'ladder') return `Climb up to ${nice(manhole(s.to).name)}`;
  if (s.kind === 'gunk') return me.item === 'bucket' && !inv.slots[me.sel]?.gunk ? 'Fill your bucket with gunk' : '';
  if (s.kind === 'pipe') return status.leash ? 'Cuff them to this' : '';
  if (s.kind === 'evidence') return 'Open the evidence locker';
  if (s.kind === 'hospital') return status.lost ? 'Get your hand put back on' : 'Hospital';
  if (cellOpen) return '';
  if (!status.jail) return 'Open the cell';
  return inv.slots.some((i) => i?.type === 'paperclip') ? 'Pick the cell lock' : 'Try the cell door';
}
const myName = () => roster.get(me.id)?.name;
const whose = (name) => (name === myName() ? 'your' : `${name}'s`);
const theCar = (c) => `${c.own ? whose(c.own) : 'the'} ${c.name}`;
function itemText(type, more) {
  if (type === 'cash') return `Pick up ${dollars(more)}`;
  return `Pick up ${more ? `${whose(more)} ${type === 'hand' ? 'hand' : 'wallet'}` : ITEMS[type].name.toLowerCase()}`;
}
function carText(c) {
  const inside = [...people.values()].filter((p) => p.shown && p.car === c.id && p.pose !== 'dead');
  const driver = inside.find((p) => p.seat === 0), what = theCar(c), cuffed = status.cuff?.hands === 2;
  if (status.leash) return '';
  if (inside.length > 3) return 'No seats left';
  if (driver?.card.kind === 'player') return `Get in with ${driver.card.name}`;
  if (cuffed) return `Get in ${what}`;
  if (driver) return `Take ${what} from ${driver.card.name}`;
  return c.hp > 0 ? `Drive ${what}` : `Get in ${what} (it's wrecked)`;
}
function personText(id, p) {
  const name = p.card.name, s = SHOPS[p.card.shop];
  if (s) return status.cuff?.hands === 2 || (p.pose && p.pose !== 'sit') || p.crouch ? '' : s.street && level(name) > 0 ? `Buy something from ${name} ${hearts(name)}` : s.street ? `${s.verb} ${hearts(name)}` : s.verb;
  if (status.job?.id === id && p.pose !== 'stun' && status.job.kind !== 'zap') return status.job.kind === 'deliver' ? `Give ${name} the package` : `Ask ${name} for Agnes's money`;
  if (status.cuff?.hands !== 2) {
    if (status.leash) return status.leash === id ? `Let go of ${name}` : p.cuff ? '' : `Cuff them to ${name}`;
    if (p.cuff && inv.slots.some((i) => i?.type === 'key' && i.cuff === p.cuff)) return `Uncuff ${name}`;
    if (p.cuff && inv.slots.some((i) => i?.type === 'cutters')) return `Cut ${name}'s cuffs`;
    if (inv.slots[me.sel]?.type === 'cuffs') return `Cuff ${name}`;
  }
  if (p.card.kind === 'cop' && p.pose !== 'stun' && !status.jail && (status.wanted || me.item === 'wallet')) {
    const price = dollars(bribePrice(status.wanted)), short = inv.cash < bribePrice(status.wanted) ? ` (you have ${dollars(inv.cash)})` : '';
    return status.wanted ? `Bribe ${name}: ${price}${short}` : `Pay ${name} ${price} to look the other way${short}`;
  }
  if (p.card.kind === 'dale' && !backOpen && needsHiding()) return 'Ask Dale to hide you';
  if (p.card.kind === 'dale' && !morning() && status.cuff?.hands !== 2) return 'Order a drink';
  if (level(name) < 0) return `${name} doesn't want to talk to you`;
  return p.card.kind === 'player' || p.pose === 'stun' ? '' : `Talk to ${name} (${p.card.job})${p.card.kind === 'ped' ? ` ${hearts(name)}` : ''}`;
}

// The pool table is big, so looking at any part of it counts
function onTable(o, d) {
  const far = d[1] < -0.05 ? (POOL.y - o[1]) / d[1] : 2;
  return { x: clamp(o[0] + d[0] * far, POOL.x0, POOL.x1), y: POOL.y, z: clamp(o[2] + d[2] * far, POOL.z0, POOL.z1) };
}

// What are you looking at that E would do something to?
function look() {
  if (screen !== 'play' || stopped() || riding()) { aimed = null; prompt(null); return; }
  const o = [me.x, me.y + eyeHeight(), me.z], d = facing();
  const wall = rayCity(...o, ...d, PLAYER.reach, city.solids);
  let best = null, bestScore = 0.9;
  for (const [id, type, x, y, z, , more] of items) {
    const v = [x - o[0], y + 0.05 - o[1], z - o[2]], l = Math.hypot(...v);
    if (l > PLAYER.reach) continue;
    const dot = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (l || 1);
    if (dot > bestScore) { bestScore = dot; best = { id, text: itemText(type, more) }; }
  }
  if (!best) {
    let closest = Infinity;
    for (const s of city.spots) {
      const at = s.kind === 'pool' ? onTable(o, d) : s, v = [at.x - o[0], at.y - o[1], at.z - o[2]], l = Math.hypot(...v);
      if (l > PLAYER.reach || l > wall + 0.6) continue;
      // How far past the middle of it you're looking. Beds are big and low, so those are easier.
      const ahead = v[0] * d[0] + v[1] * d[1] + v[2] * d[2], miss = Math.sqrt(Math.max(0, l * l - ahead * ahead)) - (['bed', 'cot', 'bunk', 'couch'].includes(s.kind) ? 0.4 : 0);
      if (ahead <= 0 || miss > Math.max(0.5, l * 0.51) || miss >= closest) continue;
      const text = spotText(s);
      if (text) { closest = miss; best = { id: s.id, text }; }
    }
  }
  if (!best || status.leash) {
    let near = wall + 0.4; // reach over the bar to talk to Dale
    for (const [id, p] of people) {
      if (!p.shown || p.pose === 'dead' || p.car) continue;
      const text = personText(id, p);
      if (!text) continue;
      const h = rayPerson(...o, ...d, p, p.pose === 'stun');
      const counter = p.card.kind === 'dale' ? PLAYER.reach + 0.6 : near;
      if (h && h.t < Math.min(counter, PLAYER.reach + 0.6)) { near = h.t; best = { id, text }; }
    }
  }
  if (!best) {
    const c = aimAtCar(o, d, me, Math.min(wall + 0.1, PLAYER.reach + 0.8)), text = c && carText(c);
    if (text) best = { id: c.id, text };
  }
  // The gas tank, if you've got something for it
  const stuffing = FIRE.junk.includes(me.item), tank = (stuffing || me.item === 'matches') && status.cuff?.hands !== 2 && aimAtTank(o, d, PLAYER.reach);
  if (tank && !tank.burnt && !tank.doomed) best = { id: tank.id, tank: true, text: stuffing ? `Put the ${ITEMS[me.item].name.toLowerCase()} in the gas tank` : status.lit ? 'Drop the match in the gas tank' : 'Light a match first (click)' };
  aimed = best;
  prompt(best?.text, canRob(o, d));
}
// Is there somebody at the other end of your gun who might have some money on them?
function canRob(o, d) {
  if (!GUNS[me.item] || me.aiming || status.jail || status.cuff?.hands === 2) return false;
  let near = rayCity(...o, ...d, MONEY.robReach, city.solids), who = null;
  for (const p of people.values()) {
    if (!p.shown || p.pose === 'dead' || p.car || Math.hypot(p.x - me.x, p.z - me.z) > MONEY.robReach + 1) continue;
    const h = rayPerson(...o, ...d, p, p.pose === 'stun');
    if (h && h.t < near) { near = h.t; who = p; }
  }
  return who?.card.kind === 'ped' && !(who.card.shop && (who.pose || who.crouch)); // no use robbing someone who's hiding
}

// Where the game sends you next, and what it says about it
function goal() {
  const lair = lairAt(me.x, me.z);
  if (lair) return status.wanted < 3 ? null : { text: morning() ? 'Lie low. You can sleep until tonight' : 'You\'re safe in here. Get some sleep', name: 'Somewhere to sleep', ...lair.room.beds[0], y: 1.2 };
  const spot = (id) => city.spots.find((s) => s.id === id);
  switch (status.goal) {
    case 'uniform': return { text: 'Put on your uniform', name: 'Your uniform', ...FLATS[me.flat].closet, y: 1.95 };
    case 'work': return { text: 'Get to work by 9:00', name: 'Work', ...spot('work'), y: 2 };
    case 'home': return { text: 'Go home and get some sleep', name: 'Your bed', ...FLATS[me.flat].bed, y: 1.3 };
    case 'hide':
      if (inBack(me.x, me.z)) return { text: morning() ? 'Lie low. You can sleep until tonight' : 'You\'re safe back here. Get some sleep', name: 'Somewhere to sleep', ...spot('cot'), y: 1.2 };
      if (backOpen) return { text: 'Get in the back room, quick!', name: 'Back room', ...BACK_DOOR, y: 2 };
      return { text: 'Ask Dale to hide you', name: 'Dale', ...DALE, y: 2.3 };
    default: return null;
  }
}

// Where Agnes sent you
function errand(t) {
  const { job } = status, p = job && people.get(job.id);
  if (!job?.at || status.rest || t < upAt || screen === 'bag' || screen === 'shop' || lairAt(me.x, me.z)) return null;
  const [x, z] = p?.shown ? [p.x, p.z] : job.at;
  return { name: p ? p.card.name : 'Bring it here', x, y: 2.35, z, d: Math.hypot(x - me.x, z - me.z) };
}

function drawEffects(dt) {
  effects = effects.filter((e) => (e.t += dt) < e.life);
  if (effects.length > 400) effects.splice(0, effects.length - 400);
  const line = (a, b, w, color, glow) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
    if (l < 0.01) return;
    const m = move(mat(), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    rotY(m, Math.atan2(-dx, -dz));
    rotX(m, Math.asin(clamp(dy / l, -1, 1)));
    gfx.add('box', scale(m, w, w, l), color, glow);
  };
  for (const e of effects) {
    const k = e.t / e.life;
    if (e.kind === 'trace') line(e.from.map((v, i) => lerp(v, e.to[i], k * 0.7)), e.to, 0.014, e.color, 3);
    if (e.kind === 'wire') {
      const to = e.hit && at(e.hit) ? [at(e.hit).x, at(e.hit).y + 0.35 + 0.6 * (1 - k), at(e.hit).z] : e.to;
      const from = at(e.by) ? muzzle(at(e.by), e.by === me?.id) : e.from;
      let last = from;
      for (let i = 1; i <= 8; i++) {
        const p = from.map((v, a) => lerp(v, to[a], i / 8) + (i < 8 ? (Math.random() - 0.5) * 0.09 : 0));
        line(last, p, 0.008, '#a8ecff', 3);
        last = p;
      }
      gfx.flash(...to, [0.5 * Math.random(), 0.9 * Math.random(), 1.2 * Math.random()], 4);
    }
    if (e.kind === 'flash') {
      const s = 0.1 * e.big * (0.7 + Math.random() * 0.6);
      gfx.add('sphere', scale(move(mat(), ...e.at), s, s, s), e.color, 4);
      gfx.flash(...e.at, e.big >= 1 ? [2.6, 1.7, 0.8] : [0.6, 1.4, 1.8], 9);
    }
    if (e.kind === 'bit') {
      e.vy -= 12 * dt;
      e.x += e.vx * dt; e.z += e.vz * dt;
      e.y = Math.max(groundHeight(e.x, e.z) + 0.01, e.y + e.vy * dt);
      const s = e.size * (1 - k);
      gfx.add(e.shape || 'box', scale(rotY(move(mat(), e.x, e.y, e.z), e.t * 9), s, s, s), e.color);
    }
    if (e.kind === 'spew') {
      const p = at(e.by), mine = e.by === me?.id;
      if (p) for (let i = 0; i < 4; i++) {
        const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), r = () => (Math.random() - 0.5) * 0.9, go = 4 + Math.random() * 1.6;
        effects.push({ kind: 'bit', x: p.x + dx * (mine ? 0.75 : 0.35), y: p.y + (mine ? eyeHeight() - 0.25 : 1.55), z: p.z + dz * (mine ? 0.75 : 0.35), vx: dx * go + r(), vy: 1 + r() + Math.sin(p.pitch || 0) * 3, vz: dz * go + r(),
          color: ['#a8b84a', '#93a53c', '#c9c06a', '#d08a3a'][Math.floor(Math.random() * 4)], size: 0.07 + Math.random() * 0.1, t: 0, life: 0.9, shape: 'puff' });
      }
    }
    if (e.kind === 'puddle') {
      const s = 0.95 * Math.min(1, e.t / 1.5);
      gfx.add('cyl', scale(move(mat(), e.x, groundHeight(e.x, e.z) + 0.022, e.z), s, 0.012, s * 0.8), e.color || '#e6cf3f');
    }
    if (e.kind === 'blast') gfx.flash(...e.at, [9 * (1 - k), 5.2 * (1 - k), 2.2 * (1 - k)], 26);
    if (e.kind === 'puff') {
      const out = 1 - (1 - k) ** 3, s = e.size * Math.sin(Math.min(1, 0.12 + k) * Math.PI) ** 0.7;
      const [color, glow] = k < 0.12 ? ['#fff3c4', 4] : k < 0.3 ? ['#ffb13d', 2.4] : k < 0.5 ? ['#e0532a', 1.1] : ['#7d7888', 0.05];
      if (s > 0.02) gfx.add('puff', scale(rotY(move(mat(), e.at[0] + e.to[0] * out, e.at[1] + e.to[1] * out + k * 0.6, e.at[2] + e.to[2] * out), e.size * 9 + k), s, s, s), color, glow);
    }
  }
}

// Chains, and the cell door sliding open
function drawCuffs(dt) {
  const hand = (id) => {
    const p = id === me.id ? me : people.get(id);
    if (!p) return null;
    return [p.x - Math.cos(p.yaw) * 0.26, p.y + (p.pose === 'stun' ? 0.25 : 0.86), p.z + Math.sin(p.yaw) * 0.26];
  };
  for (const [a, b, x, z] of links) {
    const from = hand(a), to = b ? hand(b) : [x, 1.05, z];
    if (!from || !to) continue;
    const l = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), n = Math.min(40, Math.max(4, Math.round(l / 0.07)));
    for (let i = 0; i <= n; i++) {
      const u = i / n, m = move(mat(), lerp(from[0], to[0], u), lerp(from[1], to[1], u) - Math.sin(u * Math.PI) * Math.max(0, 0.35 - l * 0.2), lerp(from[2], to[2], u));
      gfx.add('ring', scale(rotY(m, i % 2 ? 0 : Math.PI / 2), 0.048, 0.042, 0.016), '#cfd4e0', 0.1);
    }
    if (!b) gfx.add('ring', scale(rotX(move(mat(), x, 1.05, z), Math.PI / 2), 0.19, 0.19, 0.036), '#d3d8e4', 0.15);
  }
  doorSlide = lerp(doorSlide, cellOpen ? 1 : 0, 1 - Math.exp(-7 * dt));
  const x0 = CELL.door - CELL.doorWidth / 2 + doorSlide * (CELL.doorWidth - 0.05), z = CELL.z0 - 0.1;
  for (let x = 0.06; x < CELL.doorWidth; x += 0.18) gfx.add('hex', scale(move(mat(), x0 + x, 1.5, z), 0.055, 2.8, 0.055), '#c9a54a');
  for (const y of [0.2, 1.3, 2.85]) gfx.add('bevel', scale(move(mat(), x0 + CELL.doorWidth / 2, y, z), CELL.doorWidth, 0.08, 0.07), '#a88a3c');
  gfx.add('bevel', scale(move(mat(), x0 + 0.14, 1.3, z - 0.02), 0.2, 0.28, 0.1), '#59607a');
}

// The door to Dale's back room, and everybody's uniform waiting in their closet
function drawPlaces(dt) {
  backSwing = lerp(backSwing, backOpen ? 1 : 0, 1 - Math.exp(-9 * dt));
  const { x, z, wide, h } = BACK_DOOR, door = rotY(move(mat(), x - wide / 2, 0, z), backSwing * 1.75);
  gfx.add('bevel', scale(move(copy(door), wide / 2, h / 2 + 0.06, 0), wide - 0.03, h - 0.12, 0.075), '#47705c', 0, 3);
  for (const s of [-1, 1]) gfx.add('puff', scale(move(copy(door), wide - 0.14, 1.08, s * 0.072), 0.08, 0.08, 0.08), '#e0bc56', 0.1);
  if (!inHome(me.x, me.z) && Math.abs(me.z - FLATS[0].closet.z) > 14) return;
  FLATS.forEach((f, i) => {
    const wearing = [...roster.values()].some((p) => p.flat === i && p.uniform);
    if (!wearing) drawUniform(gfx, rotY(move(mat(), f.closet.x - 0.02, 1.38, f.closet.z), Math.PI / 2), UNIFORM);
  });
}

// Cops on the night shift carry flashlights, so you can see them coming
function flashlights(dark) {
  const cops = [...people.values()].filter((p) => p.shown && p.card.kind === 'cop').map((p) => ({ p, d: Math.hypot(p.x - me.x, p.z - me.z) }));
  for (const { p } of cops) p.torch = dark && !p.pose && !p.car && !inBar(p.x, p.z) && !inStation(p.x, p.z) && !inStore(p.x, p.z) && !inLaundry(p.x, p.z);
  for (const { p } of cops.filter(({ p, d }) => p.torch && d < 45).sort((a, b) => a.d - b.d).slice(0, 4)) {
    const f = [-Math.sin(p.yaw), -Math.cos(p.yaw)];
    for (const [far, up, bright, size] of [[2.2, 0.7, 0.9, 4], [5, 0.9, 0.6, 5.5]]) gfx.flash(p.x + f[0] * far, p.y + up, p.z + f[1] * far, [bright, bright * 0.92, bright * 0.7], size);
  }
}

// Who's talking, and where from
function talk(dt) {
  const friends = [];
  for (const [id, p] of people) {
    if (p.card.kind !== 'player') continue;
    friends.push({ id, name: p.card.name, ...hear(p.x, p.z), blocked: () => !canSee(me.x, me.y + eyeHeight(), me.z, p.x, p.y + 1.6, p.z, city.solids) });
  }
  const can = !status.dead && !status.out && status.stun <= 0 && status.hold !== 'cuff' && status.cuff?.hands !== 2 && inv.slots.some((i) => i?.type === 'walkie');
  const radio = wantsRadio() || (mouse.fire && me.item === 'walkie' && screen === 'play' && !driving());
  me.onAir = radio && can;
  stepVoice(dt, { friends, radio, can });
}

let before = performance.now(), spinner = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = clamp((ms - before) / 1000, 0.0005, 0.1), t = now();
  before = ms;
  if (!$('pause').hidden) showMic();
  gfx.begin();
  const aspect = Math.max(0.2, innerWidth / Math.max(1, innerHeight));
  if (!me || !status) {
    // Behind the menu: a slow look at Dale's from across the street
    spinner += dt;
    const camera = rotX(rotY(move(mat(), 3.5 + Math.sin(spinner * 0.12) * 4, 2.5, 34), 0.28 + Math.sin(spinner * 0.12) * 0.1), 0.05);
    const projection = perspective(0.95, aspect, 0.08, FAR);
    gfx.sky = MENU_SKY;
    ambience({ playing: false });
    stepVoice(dt, { friends: [] });
    poseCars(dt, t);
    gfx.look(camera, projection);
    drawCars(gfx, t, dt, [camera[12], camera[13], camera[14]]);
    hearCars(t);
    gfx.draw({ camera, projection });
    return;
  }
  delay += clamp(clamp(bumpy + 0.03, ...DELAY) - delay, -0.05 * dt, 0.15 * dt); // slowly, so nobody notices
  const moment = between();
  if (moment) placeCars(moment.a, moment.b, moment.k, dt, t);
  talk(dt);
  lookAround(dt);
  control(dt);
  if (moment) placePeople(moment, dt);
  stepPool(dt, hear);
  stepGames(dt);
  const cop = people.get(talkingTo() || shopping()?.npc);
  // Whoever you're buying from has better things to do now, or you got pushed away
  if (screen === 'shop' && (!cop?.shown || (cop.pose && cop.pose !== 'sit') || status.dead || status.stun > 0 || status.hold || Math.hypot(cop.x - me.x, cop.z - me.z) > 4.6)) leaveShop();
  if (cop?.shown) {
    // Look at whoever is talking to you
    const k = 1 - Math.exp(-9 * dt), dx = cop.x - me.x, dz = cop.z - me.z;
    me.yaw = lerpAngle(me.yaw, Math.atan2(-dx, -dz), k);
    me.pitch = lerp(me.pitch, cop.pose === 'sit' ? -0.4 : -0.12, k);
  }
  look();
  gfx.sky = status.away ? tripSky(t) : skyAt(status.clock);

  const dead = status.dead > 0, inCar = riding(), lying = status.rest && status.rest.how !== 'work';
  if (!dead && $('bigTitle').textContent === 'WASTED' && !$('big').hidden) big(null);
  shake = Math.max(0, shake - dt * 1.3);
  const pace = Math.hypot(me.vx, me.vz), bob = me.bob = lerp(me.bob || 0, me.grounded && !inCar ? Math.min(1, pace / 5) : 0, 1 - Math.exp(-10 * dt));
  me.stairs = inCar || lying ? 0 : (me.stairs || 0) * Math.exp(-14 * dt);
  const dip = spring(me.dip ||= [0, 0], 0, dt);
  me.tip = lerp(me.tip || 0, inCar || dead ? 0 : (me.vx * Math.cos(me.yaw) - me.vz * Math.sin(me.yaw)) * -0.0022, 1 - Math.exp(-8 * dt)); // lean a tiny bit when you walk sideways
  const eye = lying ? 0.32 : inCar ? PLAYER.eye - (dead ? 0.25 : 0) : dead ? 0.35 : status.stun > 0 ? lerp(0.5, eyeHeight(), clamp(1 - status.stun / 0.5, 0, 1)) : eyeHeight();
  me.eyeNow = lerp(me.eyeNow ?? eye, eye, 1 - Math.exp(-13 * dt));
  const lean = inCar ? tilt(me.yaw) : { pitch: 0, roll: 0 };
  if (lying) me.eyeNow = eye;
  // In bed your head is on the pillow, not in the middle of the mattress
  const pillow = lying ? 0.66 : 0;
  const camera = move(mat(), me.x + Math.sin(me.bedYaw) * pillow, me.y + me.eyeNow + me.stairs + dip + step(me.walk) * 0.04 * bob, me.z + Math.cos(me.bedYaw) * pillow);
  rotY(camera, me.yaw + Math.sin(t * 41) * 0.012 * shake);
  rotX(camera, me.pitch + lean.pitch + Math.sin(t * 53) * 0.012 * shake);
  rotZ(camera, (dead ? (inCar ? 0.5 : 1.1) : 0) + lean.roll + me.tip + tilted(t) + Math.sin(t * 37) * 0.02 * shake);
  const playing = atTable() && !dead;
  if (playing) camera.set(poolCamera(tilted(t)));
  const hud = carHud();
  me.wide = lerp(me.wide || 0, inCar ? Math.min(1, hud.mph / 55) : 0, 1 - Math.exp(-4 * dt)); // speed makes everything look wider
  const fast = me.fast = lerp(me.fast || 0, status.trip.zoomies ? Math.min(1, pace / 6) : 0, 1 - Math.exp(-5 * dt));
  const fov = playing ? 0.95 + stretched(t) * 0.5 : lerp(lerp(1.22 + me.wide * 0.2 + fast * 0.28 + stretched(t), { shotgun: 1.02, tommy: 1, blaster: 1 }[me.item] || 0.85, me.ads), 0.72, me.pull), lens = perspective(fov, aspect, 0.06, FAR);
  // Whoever you're buying from stands next to the list of things they sell, not behind it
  me.side = lerp(me.side, screen === 'shop' && innerWidth > 900 ? 0.36 : 0, 1 - Math.exp(-9 * dt));
  lens[8] = me.side;
  gfx.look(camera, lens);
  drawCars(gfx, t, dt, [camera[12], camera[13], camera[14]]);
  if (inCar) {
    // Your own arms and legs
    const c = carOf(inCar.car), at = seated({ car: inCar.car, seat: inCar.seat });
    drawPerson(gfx, { look: { wide: 1, size: 1, pants: '#2b3350', ...me.look }, base: at.base, seat: inCar.seat, turn: 0, wheel: c.steer * 2.6, headless: true, hideArms: inCar.seat !== 0, pose: dead ? 'dead' : status.stun > 0 ? 'stun' : me.onAir ? 'radio' : '', speed: 0, walk: 0, pitch: 0, flags: 0, t, id: me.id });
  }

  flashlights(gfx.sky.lamps > 0.6);
  const tags = [];
  for (const [id, p] of people) {
    if (!p.shown) continue;
    const d = Math.hypot(p.x - me.x, p.z - me.z), line = said.get(id);
    const mouth = line && t - line.from < 0.4 + line.text.length * 0.05 ? 0.4 + Math.sin(t * 23) * 0.35 : 0;
    if (gfx.sees(p.x, p.y + 0.9, p.z, 1.5, 2)) drawPerson(gfx, { ...p, id, t, voice: voiceOf(id) || mouth, hideArms: cuffTarget() === id });
    const top = p.y + (['dead', 'stun', 'sleep'].includes(p.pose) ? 0.8 : p.pose === 'sit' ? 1.6 : 2.05);
    // You only get what people say if nothing is in the way. In Dale's back room you can hear the bar through the wall.
    // Once you've started reading a line, you get to finish it.
    if (line && line.until > t && d < 26) line.heard ||= (d < 14 && inBack(me.x, me.z)) || canSee(me.x, me.y + me.eyeNow, me.z, p.x, p.y + 1.7, p.z, city.solids);
    if (line) line.near = d < 30;
    if (me.item === 'scanner' && p.card.kind === 'cop' && p.pose !== 'dead') tags.push({ key: `r${id}`, kind: 'radar', text: `${p.card.name} · ${Math.round(d)} m`, x: p.x, y: top, z: p.z });
    if (p.card.kind === 'player') tags.push({ key: `n${id}`, kind: isTalking(id) ? 'name loud' : 'name', text: p.pose === 'sleep' ? `${p.card.name} · zzz` : p.card.name, x: p.x, y: top, z: p.z });
  }
  for (const [id, line] of said) if (line.until < t) said.delete(id);
  // Three at a time, or you'd never keep up
  drawSubtitles([...said].filter(([id, line]) => line.heard && line.near && people.has(id)).slice(-3).map(([id, line]) => ({ ...line, who: people.get(id).card.name, cop: people.get(id).card.kind === 'cop' })));
  loves = loves.filter((l) => t - l.t < 1.3);
  loves.forEach((l) => { const p = people.get(l.id); if (p?.shown) tags.push({ key: `h${l.t}${l.id}`, kind: l.up ? 'heart' : 'heart broken', text: l.up ? '♥' : '♥', x: p.x, y: p.y + 2.25 + (t - l.t) * 0.45, z: p.z }); });
  tags.push(...(inBar(me.x, me.z) ? dartTags(t, me) : []));
  for (const c of ownedCars()) {
    if (inCar?.car === c.id || Math.hypot(c.x - me.x, c.z - me.z) > (c.own === myName() ? 80 : 14)) continue;
    const what = theCar(c);
    tags.push({ key: `o${c.id}`, kind: 'name', text: what[0].toUpperCase() + what.slice(1), x: c.x, y: c.y + 2, z: c.z });
  }
  for (const [id, type, x, y, z, yaw] of items) {
    const m = rotY(move(mat(), x, y + 0.06 + Math.sin(t * 2 + id) * 0.015, z), yaw);
    rotZ(m, Math.PI / 2);
    drawItem(gfx, scale(m, 1.35, 1.35, 1.35), type);
    if (aimed?.id === id) gfx.flash(x, y + 0.4, z, [0.9, 0.8, 0.5], 1.6);
  }
  drawEffects(dt);
  drawCuffs(dt);
  drawPlaces(dt);
  if (Math.hypot(me.x - 2, me.z - 13) < 30) { drawTable(gfx, me, playing, t); }
  drawDarts(gfx, t, dt, at);
  drawFire(gfx, t, [camera[12], camera[13], camera[14]], { people, cars: peekCars().cars, me, hear, onFire: status.fire });
  drawSewer(gfx, me, t, dt, hear);
  if (status.away && moment) drawGoobers(gfx, moment, t, dt, hear, me);
  drawTrip(status.away);
  if (moment) drawBooms(gfx, moment.a, moment.b, moment.k, t);

  const hands = !dead && !lying && !playing && status.stun <= 0 && !(inCar && inCar.seat === 0) && (cuffing() || (status.cuff?.hands !== 2 && status.hold !== 'cuff'));
  if (hands && cuffing()) {
    gfx.target = gfx.hands;
    drawCuffing(gfx, camera, t, dt, mouse.fire, me.look.skin);
    gfx.target = gfx.moving;
  } else if (hands) {
    gfx.target = gfx.hands;
    drawHands(gfx, camera, {
      item: me.air > 0.5 ? 'walkie' : me.item, look: me.look, ads: me.ads, kick: me.kick, pull: me.pull, talk: me.air,
      lower: Math.max(me.lower, Math.min(1, me.side * 4), me.item === 'walkie' ? 0 : 1 - Math.abs(me.air * 2 - 1)), use: Math.sin(me.use * Math.PI), ready: t > me.tazeAt, lit: status.lit > 0, full: !!inv.slots[me.sel]?.gunk, pour: me.pour = lerp(me.pour || 0, t - (me.pourAt ?? -9) < 0.5 ? 1 : 0, 1 - Math.exp(-14 * dt)),
      reload: me.reloadAt ? clamp((t - me.reloadAt) / reloadTime(), 0, 1) : 0, lost: status.lost,
      swayX: me.swayX * (1 - me.ads * 0.7) + Math.sin(me.walk) * 0.009 * bob * (1 - me.ads),
      swayY: me.swayY * (1 - me.ads * 0.7) - step(me.walk + 1.2) * 0.011 * bob * (1 - me.ads) + Math.sin(t * 1.6) * 0.0016,
    });
    gfx.target = gfx.moving;
  }
  const vp = gfx.draw({
    camera, projection: lens,
    handProjection: hands ? perspective(lerp(0.96, 0.8, me.ads), aspect, 0.01, 5) : null,
  });
  drawTags(tags, vp);
  const voice = micState(), online = roster.size > 1;
  drawStatus(status, inCar?.seat === 0 || screen === 'shop' ? null : inv.slots[me.sel], me.tazeAt - t, inv, strain, [...people.values()].filter((p) => p.shown && p.card.kind === 'cop' && p.pose !== 'dead').length, online, voice.how === 2);
  drawRide(hud, !!GUNS[me.item], screen === 'shop', playing, !voice.on ? '' : [settings.voice === 'hold' && 'V talk', inv.slots.some((i) => i?.type === 'walkie') && 'B walkie-talkie'].filter(Boolean).join(' · '));
  drawVoices({ ...voice, open: settings.voice === 'open' }, [...(voice.how === 2 ? ['You'] : []), ...[...roster.values()].filter((p) => overRadio(p.id)).map((p) => p.name)]);
  drawBuzz(status, t);
  drawJob(status.job);
  const want = status.away ? null : goal(), next = wayUp(me, want);
  drawClock(status, next?.text, !morning() && status.clock > DAY.end - 30 || morning() && status.clock > DAY.work - 30);
  drawRest(status.rest);
  drawGoal(next && !status.rest && screen !== 'bag' && screen !== 'shop' && screen !== 'map' && t > upAt ? { ...next, d: Math.hypot(next.x - me.x, next.z - me.z) } : null, vp);
  const sent = status.away ? null : errand(t), job = wayUp(me, sent), pin = pinned(), away = pin && Math.hypot(pin.x - me.x, pin.z - me.z);
  drawGoal(screen === 'map' ? null : job, vp, 'job');
  drawGoal(pin && screen === 'play' && !status.rest && (me.x < 900 || inSewer(me.x, me.z)) ? wayUp(me, { ...pin, d: away }) : null, vp, 'pin');
  if (pin && away < 5) { setPin(null); feed(`You made it: ${pin.name}`); }
  drawArea(me.x, me.z);
  if (screen === 'map') {
    if (status.dead) setScreen('play');
    const spot = lairAt(me.x, me.z) || above(me.x, me.z) || me, inside = me.x > 900;
    drawMap([
      ...ownedCars().map((c) => ({ x: c.x, z: c.z, color: '#7bd4a0', car: true, name: c.own === myName() ? 'Your car' : `${c.own}'s car` })),
      ...[...people.values()].filter((p) => p.shown && p.card.kind === 'player' && p.x < 900).map((p) => ({ x: p.x, z: p.z, yaw: p.yaw, name: p.card.name, color: '#ff9dbb' })),
      { x: spot.x, z: spot.z, yaw: inside ? 0 : me.yaw, name: inSewer(me.x, me.z) ? 'You, down there' : 'You', color: '#ff5c8a' },
    ], [want && { ...want, color: '#ffc94d' }, sent && { ...sent, color: '#ff9dbb' }]);
  }
  hearCars(t);
  const aimer = (GUNS[me.item] || me.item === 'taser' || (me.item === 'darts' && me.pull > 0.4)) && inCar?.seat !== 0;
  $('cross').className = aimer ? '' : 'dot';
  $('cross').style.setProperty('--gap', `${({ shotgun: 15, tommy: 7, blaster: 6 }[me.item] || 4) + pace * 1.6 + me.kick * 8}px`);
  $('cross').style.opacity = me.ads > 0.6 || dead || playing || busy() || screen === 'shop' ? 0 : 0.9;
  const hour = (status.clock / 60) % 24, indoors = inBar(me.x, me.z) || inStation(me.x, me.z) || inHome(me.x, me.z) || inStore(me.x, me.z) || inLaundry(me.x, me.z) || !!lairAt(me.x, me.z), under = inSewer(me.x, me.z);
  ambience({
    playing: true, inside: inBar(me.x, me.z), barDistance: Math.hypot(me.x + 2, me.z - 14) - 8, hot: status.hot,
    nature: under ? '' : status.away ? 'weird' : hour > 5 && hour < 12 ? 'birds' : hour > 20 || hour < 5 ? 'crickets' : '', muffled: indoors,
  });
}
requestAnimationFrame(frame);

if (debug) window.offduty = { get me() { return me; }, get status() { return status; }, get inv() { return inv; }, get items() { return items; }, people: () => people, get aimed() { return aimed; }, get code() { return $('code').querySelector('b')?.textContent; }, copy, gfx, peek, get strain() { return strain; }, get links() { return links; }, cars: peekCars, roster: () => roster, goal: () => (me && status ? goal() : null), get backOpen() { return backOpen; }, get screen() { return screen; }, shop: shopping, city, voice: peekVoice, settings, bar: peekBar, fire: peekFire, get friends() { return friends; }, get records() { return records; }, tipsy };
