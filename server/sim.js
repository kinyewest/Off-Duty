// The game itself. One Sim runs on the host's PC and decides everything that matters:
// who got hit, who's wanted, who has which item. Players only send what they're trying to do.
import {
  MAX_PLAYERS, NET, PLAYER, GUNS, SHOTGUN, TASER, COP, PED, CAR, WANTED, CROWD, INVENTORY, ITEMS, STARTING_ITEMS, STARTING_CASH, PLAYER_COLORS, MONEY, FRIENDS, BUZZ, DRUGS, FIRE, VOMIT,
} from '../shared/config.js';
import { SHOPS, DALES } from '../shared/shops.js';
import { REGULARS, lairAt, levelOf } from '../shared/town.js';
import { above } from '../shared/sewer.js';
import { legs } from '../shared/buzz.js';
import { buildCity, seededRandom, SPAWNS, DALE, POLICE_DOOR, inTown, groundHeight, JAILER_POSTS, inCell } from '../shared/city.js';
import { rayCity, rayPerson, canSee } from '../shared/physics.js';
import { near } from '../shared/near.js';
import { Nav } from './nav.js';
import { dist, yawTo, turn, isNum, round } from './util.js';
import { TOWNSFOLK, MORE_TOWNSFOLK, COPS, LINES, SHOUTS, randomLook, copLook, lookOf, DALE_LOOK, COP_TYPE_OF } from './people.js';
import { cuffMethods } from './cuffs.js';
import { jailMethods } from './jail.js';
import { carMethods } from './cars.js';
import { nightMethods } from './nights.js';
import { moneyMethods } from './money.js';
import { buzzMethods, SOBER } from './buzz.js';
import { friendMethods } from './friends.js';
import { mobMethods } from './mob.js';
import { barMethods } from './bar.js';
import { voiceMethods } from './voice.js';
import { fireMethods } from './fire.js';
import { sewerMethods } from './sewer.js';
import { otherMethods } from './otherside.js';
import { saveMethods, friendsFirst } from './saves.js';

const SLOTS = INVENTORY.hotbar + INVENTORY.bag;

export class Sim {
  // send(playerId, message) delivers a message to one player. `save` is a game to go on with, see server/saves.js.
  constructor({ send = () => {}, save = null, seed = Date.now(), peds = PED.count, cops = COP.count, jailer = true, traffic = CAR.traffic, parked = true, keepers = peds > 0, regulars = keepers, finds = peds > 0, start = 'night' } = {}) {
    this.send = send;
    this.rnd = seededRandom(seed);
    this.t = 1; // never 0, because dead: 0 means alive
    this.nextId = 1;
    this.players = new Map();
    this.npcs = new Map();
    this.items = new Map();
    this.cuffs = new Map();
    this.cellOpen = false;
    this.cellShutsAt = 0;
    this.city = buildCity();
    this.nav = new Nav(this.city.solids);
    const busy = [...(keepers ? Object.values(SHOPS) : []), ...(regulars ? REGULARS : [])].map((s) => s.who[0]); // they've got a store to run, or a spot to stand on
    this.names = [...TOWNSFOLK].sort(() => this.rnd() - 0.5).filter(([name]) => !busy.includes(name)).concat(MORE_TOWNSFOLK);
    if (save) this.names = friendsFirst(this.names, save);
    this.copNames = [...COPS];
    this.returning = []; // people waiting to come back
    this.pathBudget = 0;
    this.setupNights(start, cops);
    this.setupMoney(keepers, seed);
    this.setupBar();
    this.setupFire();
    this.setupSewer(finds, seed);
    this.setupOther();
    this.dale = this.addNpc('dale', { x: DALE.x, z: DALE.z });
    for (let i = 0; i < peds; i++) this.addNpc('ped', this.somewhere());
    for (let i = 0; i < cops; i++) this.addNpc('cop', this.somewhere());
    if (jailer) this.addNpc('cop', JAILER_POSTS[1]).posts = JAILER_POSTS;
    this.setupCars({ parked, traffic });
    if (regulars) for (const r of REGULARS) this.addRegular(r);
    this.host = '';
    this.saveSoon = false;
    if (save) this.loadSave(save);
  }

  of(list) { return list[Math.floor(this.rnd() * list.length)]; }
  tell(msg) { for (const id of this.players.keys()) this.send(id, msg); }
  say(npc, text) { this.tell({ t: 'say', id: npc.id, text }); }

  // ---- Players ------------------------------------------------------------------------
  // `host` is whoever sits at the PC the game runs on
  addPlayer(rawName, host = false) {
    if (this.players.size >= MAX_PLAYERS) return null;
    const clean = String(rawName ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16);
    const name = this.freeName(clean || 'Officer'), shirt = this.colorFor(name, host);
    const p = {
      id: this.nextId++, kind: 'player', name,
      look: { ...randomLook(this.rnd), shirt, size: 1, wide: 1 }, uniform: false, flat: PLAYER_COLORS.indexOf(shirt),
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: false, speed: 0, history: [],
      hp: PLAYER.hp, hurtAt: -99, dead: 0, stun: 0, tp: 0, movedAt: 0,
      inv: [], sel: 0, fireAt: 0, tazeAt: 0, reloading: 0,
      cash: STARTING_CASH, debt: 0, frozen: false, advanced: 0, vest: 0, rushUntil: 0, usedAt: 0, buyAt: 0, aim: false, rob: null,
      wanted: 0, wantedUntil: 0, seenAt: -99, seenX: 0, seenZ: 0, grab: 0, talkAt: 0,
      cuffing: null, heldBy: 0, struggle: 0, lost: false, picking: null,
      talk: null, noTalkUntil: 0, ran: false, jail: null, evidence: [], cleared: false,
      car: 0, seat: 0, fling: null, flungUntil: 0, rest: null, restAt: 0, upAt: null, downBy: '',
      ...SOBER(), litUntil: 0, fireUntil: 0, pumpAt: 0, away: null, crossAt: 0, lookAt: 0, friends: {}, chats: {}, favors: {}, job: null, jobs: 0, pool: false, round: null, mic: 0,
    };
    p.hair = { style: p.look.style, hair: p.look.hair };
    this.players.set(p.id, p);
    const old = this.recall(p, host && ![...this.players.values()].some((o) => o.name.toLowerCase() === this.host));
    if (!old) this.giveKit(p);
    this.send(p.id, { t: 'welcome', net: NET, id: p.id, flat: p.flat, cell: this.cellOpen, back: this.backOpen, people: [...this.npcs.values()].map((n) => this.card(n)),
      cars: [...this.cars.values(), ...this.scrapped.map((s) => s.car)].map((c) => this.carCard(c)), wall: !!this.wallDown, props: [...this.downProps.keys()] });
    this.arrive(p, old);
    this.sendInv(p);
    this.sendFriends(p);
    this.sendGas(p);
    this.send(p.id, this.poolCard());
    this.send(p.id, { t: 'board', records: this.records });
    this.roster();
    this.tell({ t: 'note', text: `${p.name} showed up` });
    return p.id;
  }

  // Wallets, cars and debts go by name, so no two people can have the same one.
  freeName(name) {
    const taken = (s) => [...this.players.values()].some((p) => p.name.toLowerCase() === s.toLowerCase());
    let free = name;
    for (let n = 2; taken(free); n++) free = `${name} ${n}`;
    return free;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.talk) this.endTalk(p);
    if (p.cuffing) this.endCuffing(p);
    if (p.pool) this.leavePool(p);
    if (p.car) this.unseat(p);
    const k = this.cuffOf(p);
    if (k) this.removeCuffs(k);
    this.remember(p);
    this.players.delete(id);
    this.roster();
    this.tell({ t: 'note', text: `${p.name} went home` });
  }

  roster() {
    this.tell({ t: 'roster', players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, look: this.lookOf(p), flat: p.flat, uniform: p.uniform })) });
  }

  giveKit(p) {
    p.inv = new Array(SLOTS).fill(null);
    p.stash = null; // your prison wallet
    STARTING_ITEMS.forEach((type, i) => { p.inv[i] = this.makeItem(type, p); });
    p.sel = 0;
  }

  makeItem(type, p) { return GUNS[type] ? { type, ammo: GUNS[type].mag } : type === 'gascan' ? { type, gas: 0 } : type === 'bucket' ? { type, gunk: 0 } : type === 'matches' ? { type, left: FIRE.matches } : type === 'wallet' ? { type, owner: p.id, name: p.name } : { type }; }

  sendInv(p) {
    const card = this.cardOf(p); // -1 without a card
    this.send(p.id, { t: 'inv', slots: p.inv, stash: p.stash, sel: p.sel, cash: p.cash, card: card ? this.cardLeft(card) : -1, whose: card && card !== p ? card.name : '', debt: p.debt, frozen: p.frozen });
  }

  // Back at the bar after dying
  spawn(p) {
    const escaped = p.wanted >= 3;
    this.freshen(p);
    this.settle(p);
    if (p.lost) this.regrow(p);
    if (escaped) {
      // Nobody forgets a jailbreak just because you died. If a cop got you, you're going back.
      if (p.downBy === 'cop') return this.bust(p, { name: 'The police' });
      p.wanted = 3;
    } else {
      // Dying gets you out of jail, and Dale has your things.
      Object.assign(p, { jail: null, cleared: false });
      this.takeEvidence(p);
    }
    const spot = this.spotFor(p, SPAWNS);
    this.teleport(p, spot.x, spot.z, 0);
  }

  teleport(p, x, z, yaw, y = groundHeight(x, z)) {
    if (p.car) this.unseat(p);
    p.flungUntil = 0;
    p.x = x; p.z = z; p.y = y; p.yaw = yaw; p.pitch = 0;
    p.tp++;
    p.movedAt = this.t;
    p.history = [];
    this.send(p.id, { t: 'tp', n: p.tp, x: p.x, y: p.y, z: p.z, yaw });
  }

  held(p) { return p.inv[p.sel]; } // -1 is empty hands

  // Everything a player's PC can ask for. Nothing in here is trusted.
  input(id, m) {
    const p = this.players.get(id);
    if (!p || !m || typeof m !== 'object') return;
    if (m.t === 'move') return this.move(p, m);
    if (m.t === 'aim') { p.aim = !!m.on; return; }
    if (m.t === 'mic') { p.mic = m.how === 1 || m.how === 2 ? m.how : 0; return; }
    if (p.dead) return;
    if (m.t === 'drive') return this.drive(p, m);
    if (m.t === 'bump') return this.bump(p, m);
    if (m.t === 'answer') return this.answer(p, m.i);
    if (p.talk) return;
    if (p.rest) { if (m.t === 'rise') this.getUp(p); return; }
    if (p.out) return;
    if (p.away && !['select', 'fire', 'reload'].includes(m.t)) return; // nothing over there is yours
    if (m.t === 'poolShot') return this.poolShot(p, m);
    if (m.t === 'poolLeave') return this.leavePool(p);
    if (p.pool) return;
    if (m.t === 'puke') return this.puke(p); // you don't need your hands for that
    if (m.t === 'latch') return this.latch(p);
    if (m.t === 'cuffDone') return this.endCuffing(p);
    if (m.t === 'struggle') return this.struggle(p);
    if (m.t === 'picked') return this.picked(p);
    if (m.t === 'pickStop') { p.picking = null; return; }
    if (p.cuffing || p.heldBy) return;
    if (m.t === 'select' && Number.isInteger(m.slot) && m.slot >= -1 && m.slot < INVENTORY.hotbar) {
      if (m.slot !== p.sel) p.reloading = 0;
      p.sel = m.slot;
    } else if (m.t === 'swap') this.swap(p, m.a, m.b);
    else if (p.stun > this.t) return;
    else if (m.t === 'exit') this.getOut(p);
    else if (m.t === 'use') this.use(p, m.id);
    else if (m.t === 'pick') this.startPick(p, 'cuffs');
    else if (m.t === 'rip') this.rip(p);
    else if (this.handsCuffed(p) === 2) return;
    else if (m.t === 'fire') this.fire(p, m);
    else if (m.t === 'tank') this.tank(p, m.id);
    else if (m.t === 'buy') this.buy(p, m);
    else if (m.t === 'reload') this.reload(p);
    else if (m.t === 'drop') this.drop(p);
  }

  move(p, m) {
    if (m.n !== p.tp || p.dead || p.rest) return;
    if (![m.x, m.y, m.z, m.yaw, m.pitch].every(isNum)) return;
    p.yaw = m.yaw;
    p.pitch = Math.max(-1.55, Math.min(1.55, m.pitch));
    p.crouch = !!m.crouch;
    const flung = this.t < p.flungUntil; // a car just hit them
    if (p.car || (p.stun > this.t && !flung) || p.talk || p.heldBy || p.pool) return;
    const dt = Math.min(1, this.t - p.movedAt);
    const d = Math.hypot(m.x - p.x, m.z - p.z);
    const legal = d <= (flung ? 30 : PLAYER.sprint * 1.3 * this.pace(p)) * dt + 1.2 && m.y > -1 && m.y < 20 && inTown(m.x, m.z);
    const a = this.anchor(p);
    const stuck = a && Math.hypot(m.x - a.x, m.z - a.z) > Math.max(a.max + 1.5, Math.hypot(p.x - a.x, p.z - a.z) + 0.1);
    const barred = p.jail && !p.away && !this.cellOpen && !this.wallDown && !inCell(m.x, m.z);
    if (!legal || stuck || barred) return this.teleport(p, p.x, p.z, p.yaw);
    if (dt > 0) p.speed = d / dt;
    p.x = m.x; p.y = m.y; p.z = m.z;
    p.movedAt = this.t;
  }

  // How fast they can run right now. What just wore off still counts for a moment, because of lag.
  pace(p) { return legs({ rush: p.rushUntil + 0.5 - this.t, trip: { zoomies: p.trip.zoomies || p.slowUntil > this.t + DRUGS.zoomies.crash - 0.5 ? 1 : 0 } }); }

  swap(p, a, b) {
    if (![a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= INVENTORY.stash) || a === b) return;
    if (a === p.sel || b === p.sel) p.reloading = 0;
    if (a === INVENTORY.stash) [a, b] = [b, a];
    if (b !== INVENTORY.stash) [p.inv[a], p.inv[b]] = [p.inv[b], p.inv[a]];
    else if (p.inv[a]?.type === 'package') return this.note(p, 'It has a BOW on it. No');
    else {
      [p.inv[a], p.stash] = [p.stash, p.inv[a]];
      if (p.stash) this.note(p, this.of(['Oh. OH. Okay. It\'s in', 'Walk normal. Just walk normal', 'That\'s where that lives now', 'Nobody will ever look in there']));
    }
    this.sendInv(p);
  }

  drop(p) {
    const it = this.held(p);
    if (!it) return;
    p.inv[p.sel] = null;
    p.reloading = 0;
    if (it.type === 'wallet' && it.owner === p.id) { it.cash = p.cash; p.cash = 0; } // that's where you keep it
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const room = rayCity(p.x, p.y + 1.2, p.z, dx, 0, dz, 1.6, this.city.solids) - 0.2;
    const go = Math.max(0, Math.min(1.4, room));
    this.placeItem(it, p.x + dx * go, p.y + 1.1, p.z + dz * go);
    this.sendInv(p);
  }

  placeItem(it, x, y, z) {
    if (this.items.size >= 80) this.items.delete(this.items.keys().next().value);
    let floor = groundHeight(x, z);
    for (const s of near(this.city.solids, x, z)) {
      if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y1 <= y + 0.1 && s.y1 > floor) floor = s.y1;
    }
    const id = this.nextId++;
    this.items.set(id, { id, item: it, x, y, z, floor, vy: 0, yaw: this.rnd() * 6.28 });
  }

  use(p, id) {
    if (p.car) return;
    const cuffed = this.handsCuffed(p) === 2, car = this.cars.get(id);
    if (car) return this.getIn(p, car);
    if (typeof id === 'string') return this.useSpot(p, id, cuffed);
    const it = this.items.get(id);
    if (it) {
      if (cuffed) return this.note(p, 'Not with your hands behind your back');
      if (Math.hypot(it.x - p.x, it.y - p.y - 1, it.z - p.z) > PLAYER.reach + 0.8) return;
      if (it.item.type === 'cash') { this.items.delete(id); return this.earn(p, it.item.amount); }
      const order = [...(p.sel < 0 ? [] : [p.sel]), ...p.inv.keys()];
      const slot = order.find((i) => !p.inv[i]);
      if (slot === undefined) return this.send(p.id, { t: 'note', text: 'Your pockets are full' });
      p.inv[slot] = it.item;
      const { cash = 0, owner, name } = it.item, whose = owner && owner !== p.id ? `${name}'s ${ITEMS[it.item.type].name.toLowerCase()}` : ITEMS[it.item.type].name;
      if (cash) { p.cash += cash; it.item.cash = 0; }
      this.items.delete(id);
      this.sendInv(p);
      this.note(p, `Picked up: ${whose}${cash ? `, with $${cash} in it` : ''}`);
      return;
    }
    const c = this.char(id);
    if (!c || c === p || c.dead || dist(c, p) > PLAYER.reach + 1) return;
    if (c.car) return this.getIn(p, this.cars.get(c.car));
    if (!cuffed) {
      const leash = this.leashOf(p), k = this.cuffOf(c);
      if (leash) {
        if (leash === k) leash.held = 0;
        else this.attach(p, leash, c);
        return;
      }
      if (k && p.inv.some((i) => i?.type === 'key' && i.cuff === k.id)) return this.removeCuffs(k, p);
      if (k && p.inv.some((i) => i?.type === 'cutters')) return this.removeCuffs(k, false);
      if (this.held(p)?.type === 'cuffs' && !(this.npcs.get(id) && p.job?.id === id && p.job.kind === 'deliver')) return this.startCuffing(p, c);
    }
    const n = this.npcs.get(id);
    if (n?.shop) { if (!cuffed && p.talkAt <= this.t) this.openShop(p, SHOPS[n.shop]); return; }
    if (!n || n.stun > this.t || p.talkAt > this.t) return;
    p.talkAt = this.t + 0.8;
    if (n.state === 'flee' || n.state === 'call') return this.say(n, 'STAY AWAY FROM ME!');
    if (n.kind === 'cop' && !p.jail && !n.talkWith && (p.wanted || this.held(p)?.type === 'wallet')) return this.payOff(p, n);
    if (n.kind === 'cop' && n.target) return this.say(n, 'DON\'T MOVE!');
    if (n.kind === 'cop' && p.jail && !n.talkWith) {
      if (this.t < p.noTalkUntil) return this.say(n, 'I\'m not listening.');
      return this.startTalk(p, n, 'cell', 0, 'What do you want?');
    }
    n.chatUntil = this.t + 3;
    n.chatWith = p.id;
    if (n.kind === 'dale' && this.hide(p)) return;
    if (n.kind === 'ped') return n.talkWith && this.players.get(n.talkWith)?.talk?.npc === n.id ? this.note(p, `${n.name} is talking to somebody`) : this.chat(p, n);
    if (n.kind === 'dale' && !this.isMorning() && !cuffed) return this.openShop(p, DALES);
    this.say(n, this.of(this.isMorning() ? { dale: LINES.daleMorning, cop: LINES.copMorning }[n.kind] : LINES[n.mood]));
  }

  // ---- Shooting -----------------------------------------------------------------------
  reload(p) {
    const it = this.held(p), gun = GUNS[it?.type];
    if (!gun || it.ammo >= gun.mag || p.reloading) return;
    p.reloading = this.t + gun.reload * (p.lost ? 2 : 1);
    this.tell({ t: 'reload', id: p.id });
  }

  fire(p, m) {
    const it = this.held(p), gun = GUNS[it?.type];
    if (!it || (p.car && p.seat === 0) || this.onAir(p)) return;
    const thrown = ['darts', 'cue', 'boombox'].includes(it.type);
    if (ITEMS[it.type].click && !thrown) return this.useUp(p, it);
    if ((!gun && it.type !== 'taser' && !thrown) || (thrown && p.car)) return;
    if (!Array.isArray(m.d) || m.d.length !== 3 || !m.d.every(isNum)) return;
    const len = Math.hypot(...m.d);
    if (len < 0.5 || len > 1.5) return;
    let d = m.d.map((v) => v / len);
    if (thrown) return this.hurl(p, it, d);
    d = this.shaky(p, d);
    if (gun) {
      if (p.fireAt > this.t + 0.06 || p.reloading) return;
      if (it.ammo <= 0) return this.reload(p);
      it.ammo--;
      p.fireAt = Math.max(p.fireAt, this.t) + gun.cooldown;
      this.sendInv(p);
    } else {
      if (p.tazeAt > this.t + 0.03) return;
      p.tazeAt = this.t + TASER.cooldown;
    }
    const eye = p.y + (p.crouch ? PLAYER.crouchEye : PLAYER.eye);
    // Check against where everyone was on the shooter's screen, so lag doesn't eat your shots.
    const when = isNum(m.at) ? Math.max(this.t - 0.6, Math.min(this.t, m.at)) : this.t;
    const me = p.car ? this.pastPosition(p, when) : p; // out of a moving car, that includes you
    if (it.type === 'shotgun') this.blast(p, me.x, eye - p.y + me.y, me.z, d, when);
    else this.shoot(p, it.type, me.x, eye - p.y + me.y, me.z, d, when);
  }

  // A shotgun fires a handful of pellets, and whoever that kills goes flying.
  blast(by, x, y, z, d, when) {
    const flat = Math.hypot(d[0], d[2]) || 1, side = [d[2] / flat, 0, -d[0] / flat], up = [-side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1]];
    const hit = new Set(), down = new Set();
    for (let i = 0; i < SHOTGUN.pellets; i++) {
      const a = this.rnd() * Math.PI * 2, r = i ? Math.sqrt(this.rnd()) * SHOTGUN.spread : 0;
      const to = d.map((v, k) => v + (side[k] * Math.cos(a) + up[k] * Math.sin(a)) * r), l = Math.hypot(...to);
      const c = this.shoot(by, i ? 'pellet' : 'shotgun', x, y, z, to.map((v) => v / l), when, hit);
      if (!c?.dead || down.has(c)) continue;
      down.add(c);
      if (!c.car) this.fling(c, d[0] * 8, 3, d[2] * 8, 0);
    }
  }

  // Fires a gun or taser and works out what it hit. `before` is who the rest of the same shotgun blast hit.
  shoot(by, weapon, ox, oy, oz, [dx, dy, dz], when = this.t, before = null) {
    const gun = before ? SHOTGUN : GUNS[weapon], max = (gun || TASER).range;
    if (by.away) return this.shootOther(by, weapon, gun, ox, oy, oz, [dx, dy, dz], when);
    let { reach, car } = this.rayCars([ox, oy, oz], [dx, dy, dz], rayCity(ox, oy, oz, dx, dy, dz, max, this.city.solids), by.car, when);
    let hit = null, head = false;
    for (const c of [...this.players.values(), ...this.npcs.values()]) {
      if (c === by || c.dead) continue;
      if (by.kind !== 'player' && c.kind !== 'player') continue;
      const was = this.pastPosition(c, when);
      const r = rayPerson(ox, oy, oz, dx, dy, dz, { ...was, crouch: c.crouch || c.sits }, c.stun > this.t || this.pose(c) === 'sleep');
      if (r && r.t < reach) { reach = r.t; hit = c; head = r.head; car = null; }
    }
    // Is there gas where that ended up?
    const gas = !hit && !car && this.shotGas([ox, oy, oz], [dx, dy, dz], reach, by.id);
    if (gas) reach = gas.reach;
    const to = [ox + dx * reach, oy + dy * reach, oz + dz * reach].map(round);
    this.tell({ t: 'shot', by: by.id, w: weapon, to, hit: hit?.id || 0, head, wall: !hit && reach < max - 0.01 });
    if (gun && weapon !== 'pellet') this.scare(by, ox, oz);
    if (car && gun) this.shootCar(car, by);
    if (gas) gas.go();
    if (hit) {
      if (gun) this.hurt(hit, by.kind !== 'player' ? COP.gunDamage : head ? gun.head : gun.body, by, true);
      else this.tase(hit, by);
      if (by.kind === 'player' && hit.kind !== 'player' && !before?.has(hit)) this.crime(by, gun ? 2 : 1, hit);
      before?.add(hit);
    }
    return hit;
  }

  pastPosition(c, when) {
    for (let i = c.history.length - 1; i > 0; i--) {
      const a = c.history[i - 1], b = c.history[i];
      if (a.t <= when && b.t >= when) {
        const k = b.t > a.t ? (when - a.t) / (b.t - a.t) : 0;
        const yaw = a.yaw === undefined ? undefined : a.yaw + (b.yaw - a.yaw) * k; // only cars keep track of this
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw };
      }
    }
    return c;
  }

  hurt(c, amount, by, shot = false) {
    if (c.dead) return;
    if (c.kind === 'dale') return this.say(c, 'Really? In MY bar?');
    if (c.rest) this.getUp(c); // rise and shine
    if (shot && c.vest) {
      const soaked = Math.min(c.vest, amount);
      c.vest -= soaked;
      amount -= soaked;
      if (!c.vest) { this.note(c, 'Your vest is finished'); this.roster(); }
    }
    if (c.trip?.numbskulls) {
      const later = amount * (1 - DRUGS.numbskulls.armor); // that's a problem for in a minute
      c.owed += later * DRUGS.numbskulls.later;
      amount -= later;
    }
    if (c.talk?.chat) this.endTalk(c);
    c.hp -= amount;
    c.hurtAt = this.t;
    this.upset(by, c, c.hp > 0 ? FRIENDS.hurt : FRIENDS.killed);
    this.jobHit(by, c, c.hp > 0 ? 'hurt' : 'dead');
    if (c.hp > 0) {
      if (c.kind === 'ped') this.flee(c, by);
      if (c.kind === 'player') this.send(c.id, { t: 'hurt', from: [round(by.x), round(by.z)] });
      return;
    }
    c.hp = 0;
    c.dead = this.t;
    c.stun = 0;
    // The car keeps rolling without them.
    if (c.car && c.seat === 0) Object.assign(this.cars.get(c.car), { n: this.cars.get(c.car).n + 1, heardAt: -99, leftAt: this.t });
    if (c.kind === 'player') {
      if (c.wanted < 3) c.wanted = 0;
      c.reloading = 0;
      c.downBy = by.kind;
      this.send(c.id, { t: 'died', by: by.name, jail: c.wanted >= 3 && by.kind === 'cop' });
      this.tell({ t: 'note', text: `${by.name} took out ${c.name}` });
      this.dropCash(c, Math.floor(c.cash / 2));
    } else {
      if (by.kind === 'player') this.dropCash(c);
      this.returning.push({ kind: c.kind, id: c.id, at: this.t + (c.kind === 'cop' ? COP.respawn : PED.respawn) });
    }
  }

  tase(c, by) {
    if (c.kind === 'dale') return this.say(c, 'That tickles. Knock it off.');
    if (c.kind === 'player') {
      if (c.rest) this.getUp(c);
      if (c.talk?.chat) this.endTalk(c);
      c.stun = Math.max(c.stun, this.t + TASER.playerStun);
      c.reloading = 0;
      this.send(c.id, { t: 'tased' });
    } else {
      c.stun = this.t + TASER.stun;
      c.path = null;
      if (by.kind === 'player') this.dropCash(c);
      this.upset(by, c, by.job?.id === c.id ? 0 : FRIENDS.tased); // Agnes explained it to them
      this.jobHit(by, c, 'tase');
      this.say(c, this.of(SHOUTS.tased));
      if (c.kind === 'ped') { this.flee(c, by); c.callAt += TASER.stun; }
    }
    if (this.rnd() < TASER.peeChance) {
      this.tell({ t: 'pee', id: c.id, x: round(c.x), z: round(c.z) });
      if (c.kind !== 'player') c.sayLater = { at: this.t + TASER.stun + 0.6, text: this.of(SHOUTS.pee) };
    }
  }

  // ---- Crime --------------------------------------------------------------------------
  // Friends shooting friends is fine. Townsfolk are not.
  crime(p, level, victim) {
    victim.paid?.delete(p.id); // no deal covers that
    const eyes = (n) => n.kind !== 'dale' && !n.dead && !n.heldBy && n.stun <= this.t && n !== victim &&
      this.sees(n, 1.6, p, 1.3);
    for (const n of this.npcs.values()) {
      if (n.kind === 'cop' && dist(n, p) < COP.sight && eyes(n) && (this.copSees(n, p) || (dist(n, p) < COP.ears && !this.paidOff(n, p)))) this.report(p, level);
      if (n.kind === 'ped' && dist(n, p) < PED.witnessRange && eyes(n)) this.flee(n, p, level);
    }
    // Shooting or tasing a cop always counts: they know exactly who did it.
    if (victim.kind === 'cop') this.report(p, level);
    if (victim.kind === 'ped' && !victim.dead) this.flee(victim, p, level);
  }

  report(p, level) {
    if (p.dead || p.jail || (p.talk && !p.talk.chat)) return;
    if (p.talk) this.endTalk(p); // that can wait
    const fresh = !p.wanted;
    p.wanted = Math.max(p.wanted, level);
    this.spotted(p);
    if (fresh) this.tell({ t: 'wanted', id: p.id, level });
  }

  spotted(p) {
    p.seenAt = this.t;
    p.seenX = p.x;
    p.seenZ = p.z;
    p.wantedUntil = this.t + (p.wanted >= 2 ? WANTED.worse : WANTED.duration);
  }

  scare(by, x, z) {
    for (const n of this.npcs.values()) {
      if (n.dead || n === by) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (n.kind === 'ped' && d < 22) this.flee(n, by);
      if (n.kind === 'cop' && d < 40 && !n.target && by.kind === 'player') {
        n.state = 'look';
        n.lookUntil = this.t + 12;
        n.goal = { x, z };
        n.path = null;
      }
    }
  }

  // Run away. If they saw a crime they'll phone it in once they feel safe.
  flee(n, from, crimeLevel = 0) {
    if (n.dead) return;
    // Your friends didn't see anything
    if (crimeLevel && from.kind === 'player' && !this.sketchy(n) && !n.sits && levelOf(from.friends[n.name]) < 2) {
      if (!n.report || n.report.id !== from.id) {
        n.report = { id: from.id, level: crimeLevel };
        n.callAt = this.t + PED.callDelay[0] + this.rnd() * (PED.callDelay[1] - PED.callDelay[0]);
      } else n.report.level = Math.max(n.report.level, crimeLevel);
    }
    if (n.state !== 'flee' && n.state !== 'call') {
      n.path = null;
      if (n.stun <= this.t && this.rnd() < 0.6) this.say(n, this.of(from.inv && ['cue', 'darts'].includes(this.held(from)?.type) ? SHOUTS.hit : SHOUTS.flee));
    }
    if (n.state !== 'call') n.state = 'flee';
    n.scaredOf = { x: from.x, z: from.z };
    n.calmAt = this.t + 14;
  }

  // ---- Townsfolk and cops -------------------------------------------------------------
  // Shopkeepers bring their own name and looks.
  addNpc(kind, at, { who: known, look, shop = '' } = {}) {
    const n = {
      id: this.nextId++, kind, x: at.x, y: groundHeight(at.x, at.z), z: at.z, yaw: this.rnd() * 6.28,
      hp: kind === 'cop' ? COP.hp : PED.hp, dead: 0, stun: 0, speed: 0, history: [], path: null,
      state: 'walk', waitUntil: 0, think: this.rnd() * 0.3, chatUntil: 0, calmAt: 0, callAt: 0, report: null,
      target: null, grab: 0, gunAt: 0, tazeAt: 0, aimSince: 0, heldBy: 0, talkWith: 0, dazed: 0, posts: null,
      car: 0, seat: 0, fling: null, dodge: null, paid: new Map(), // who paid them to look away, and until when
      shop, crouch: false, upUntil: 0, robber: 0, angryAt: 0, angryUntil: 0, cash: 0,
    };
    if (kind !== 'dale' && !shop) n.cash = this.between(kind === 'cop' ? MONEY.copPockets : MONEY.pockets);
    if (kind === 'dale') {
      Object.assign(n, { name: 'Dale', job: 'owns the bar', mood: 'dale', look: DALE_LOOK, yaw: DALE.yaw, state: 'stand' });
    } else if (kind === 'cop') {
      const name = this.copNames.shift() || 'Officer Smith';
      Object.assign(n, { name, job: 'on duty', mood: 'cop', look: lookOf(name, copLook(this.rnd)), type: COP_TYPE_OF[name] || 'softie' });
    } else {
      const who = known || this.names.shift() || ['Somebody', 'just visiting', 'cool'];
      Object.assign(n, { name: who[0], job: who[1], mood: who[2], look: look || lookOf(who[0], randomLook(this.rnd)), who });
    }
    this.npcs.set(n.id, n);
    this.tell({ t: 'person', person: this.card(n) });
    return n;
  }

  card(n) { return { id: n.id, kind: n.kind, name: n.name, job: n.job, look: n.look, shop: n.shop }; }

  comeBack() {
    this.returning = this.returning.filter((r) => {
      if (r.at > this.t) return true;
      const old = this.npcs.get(r.id);
      // Whoever takes over the store waits a bit if you're standing right there
      if (old?.post && !this.unseen(old.post.x, old.post.z, 6) && (r.tries = (r.tries || 0) + 1) < 8) { r.at = this.t + 4; return true; }
      if (old?.car) this.unseat(old);
      this.forget(r.id);
      if (r.kind === 'cop') {
        if (old) this.copNames.push(old.name);
        Object.assign(this.addNpc('cop', POLICE_DOOR), { posts: old?.posts || null, nights: !!old?.nights });
        return false;
      }
      if (old?.shop) { this.addKeeper(SHOPS[old.shop]); return false; }
      if (old?.post) { this.addRegular(REGULARS.find((o) => o.who[0] === old.name)); return false; }
      if (old?.who) this.names.push(old.who);
      // Come back somewhere nobody is looking.
      let at = this.somewhere();
      for (let i = 0; i < 12 && !this.unseen(at.x, at.z); i++) at = this.somewhere();
      this.addNpc('ped', at);
      return false;
    });
  }

  // ---- A big city with a small crowd ---------------------------------------------------
  // A piece of sidewalk that's not too far from the middle of the old town, or from `at`
  somewhere(at = null, min = 0, max = 80) { return this.nav.strollNear(at?.x || 0, at?.z || 0, min, max, this.rnd) || this.nav.randomSidewalk(this.rnd); }
  // Where somebody on foot might be off to: the bar, or around a few corners
  errandFor(n) {
    if (this.rnd() < this.thirst() && Math.hypot(n.x + 2, n.z - 13) < 110) return this.nav.randomBarSpot(this.rnd);
    return this.somewhere(n, 12, 60);
  }
  forget(id) { this.npcs.delete(id); this.tell({ t: 'gone', id }); }
  // How far the closest player is
  closest(x, z) { let best = Infinity; for (const p of this.players.values()) { const at = this.outside(p); best = Math.min(best, Math.hypot(at.x - x, at.z - z)); } return best; }
  outside(p) { return p.away || lairAt(p.x, p.z) || above(p.x, p.z) || p; } // for somebody in a hideout, that's its front door. In the sewer it's the closest manhole
  hidden(x, z) {
    return ![...this.players.values()].some((p) => { const d = Math.hypot(p.x - x, p.z - z); return d < 30 || (d < 130 && canSee(p.x, p.y + 1.6, p.z, x, 1.4, z, this.city.solids)); });
  }
  // Whoever has the least going on around them gets the next one
  loneliest(kind) {
    const ps = [...this.players.values()], count = (p) => { let n = 0; for (const o of this.npcs.values()) if (o.kind === kind && !o.post && !o.posts && dist(o, p) < 100) n++; return n; };
    return ps.length < 2 ? ps[0] : ps.map((p) => [count(p), p]).sort((a, b) => a[0] - b[0])[0][1];
  }
  // Once in a while, somebody who's too far away to matter turns up around the corner instead.
  stepCrowd() {
    if (this.t < (this.crowdAt || 0) || !this.players.size) return;
    this.crowdAt = this.t + 0.5;
    let moves = 4;
    for (const n of this.npcs.values()) {
      if (!moves) break;
      if (!['ped', 'cop'].includes(n.kind) || n.post || n.posts || n.shop || n.car || n.dead || n.fling || n.stun > this.t || n.dazed > this.t || n.report || n.heldBy || n.talkWith && this.players.get(n.talkWith)?.talk?.npc === n.id) continue;
      if ((n.kind === 'ped' && n.state !== 'walk') || n.sees || this.cuffOf(n) || (this.returning.length && this.returning.some((r) => r.id === n.id))) continue;
      if ([...this.players.values()].some((p) => p.job?.id === n.id)) continue; // Agnes wants a word with this one
      const [min, max, gone] = CROWD[n.kind === 'cop' ? 'cops' : 'peds'];
      if (this.closest(n.x, n.z) < gone || !this.hidden(n.x, n.z)) continue;
      const near = this.loneliest(n.kind);
      if (n.kind === 'cop' && near.wanted) continue; // no fresh cops around the corner while you're getting away
      const at = this.somewhere(this.outside(near), min, max);
      if (!this.hidden(at.x, at.z)) continue;
      Object.assign(n, { x: at.x, z: at.z, y: groundHeight(at.x, at.z), path: null, waitUntil: 0, history: [] });
      moves--;
    }
  }

  // Plans a walk to x,z. Says null if too many people are asking for directions right now.
  goTo(n, x, z, rushing) {
    if (this.pathBudget <= 0 || this.nav.work > 9000) return null;
    this.pathBudget--;
    n.path = this.nav.route(n.x, n.z, x, z, { rushing });
    return !!n.path;
  }

  // Walks along the current path. Returns true when there's nowhere left to go.
  follow(n, speed, dt) {
    let left = speed * dt;
    while (left > 0 && n.path?.length) {
      const to = n.path[0], d = dist(n, to);
      if (d <= left) {
        n.x = to.x; n.z = to.z;
        left -= d;
        n.path.shift();
      } else {
        n.x += ((to.x - n.x) / d) * left;
        n.z += ((to.z - n.z) / d) * left;
        n.yaw = turn(n.yaw, yawTo(n, to), 9 * dt);
        left = 0;
      }
    }
    n.y = groundHeight(n.x, n.z);
    n.speed = n.path?.length ? speed : 0;
    return !n.path?.length;
  }

  // Someone who saw a crime phones it in once they've got away. True while they're busy with that.
  phone(n) {
    if (n.state === 'call') {
      if (this.t < n.callAt + PED.callTime) return true;
      const p = this.players.get(n.report?.id);
      if (p) {
        this.report(p, n.report.level);
        this.send(p.id, { t: 'note', text: `${n.name} called the cops on you` });
      }
      n.report = null;
      n.state = 'flee';
      n.calmAt = this.t + 8;
      return true;
    }
    if (n.state !== 'flee' || !n.report || this.t < n.callAt || this.handsCuffed(n) === 2) return false;
    n.state = 'call';
    n.callAt = this.t;
    n.path = null;
    this.say(n, this.of(SHOUTS.call));
    return true;
  }

  stepPed(n, dt) {
    if (n.shop) return this.stepKeeper(n, dt);
    if (n.upUntil > this.t) {
      const p = this.players.get(n.robber); // that's a gun
      if (p) n.yaw = turn(n.yaw, yawTo(n, p), 10 * dt);
      n.speed = 0;
      return;
    }
    if (n.dodge) {
      const x = n.x + n.dodge.x * PED.run * dt, z = n.z + n.dodge.z * PED.run * dt;
      if (this.t < n.dodge.until && this.nav.cost[this.nav.cell(x, z)]) {
        Object.assign(n, { x, z, y: groundHeight(x, z), speed: PED.run });
        n.yaw = turn(n.yaw, Math.atan2(-n.dodge.x, -n.dodge.z), 14 * dt);
        return;
      }
      n.dodge = null;
    }
    if (this.phone(n)) { n.speed = 0; return; }
    if (n.state === 'flee') {
      if (this.t > n.calmAt) { n.state = 'walk'; n.path = null; return; }
      if (!n.path?.length) {
        // Of a few random spots, run to the one farthest from the scary person.
        let best = null, bestD = -1;
        for (let i = 0; i < 6; i++) {
          const s = this.somewhere(n, 25, 70);
          const d = dist(s, n.scaredOf) - 0.5 * dist(s, n);
          if (d > bestD || !best) { best = s; bestD = d; }
        }
        this.goTo(n, best.x, best.z, true);
      }
      this.follow(n, PED.run, dt);
      return;
    }
    if (n.chatUntil > this.t) {
      const p = this.players.get(n.chatWith);
      if (p) n.yaw = turn(n.yaw, yawTo(n, p), 6 * dt);
      n.speed = 0;
      return;
    }
    if (n.post) return this.stepRegular(n, dt);
    if (n.waitUntil > this.t) { n.speed = 0; return; }
    if (!n.path?.length) {
      const s = this.errandFor(n);
      this.goTo(n, s.x, s.z, false);
      if (!n.path?.length) { n.speed = 0; return; }
    }
    if (this.follow(n, PED.walk, dt)) n.waitUntil = this.t + 1 + this.rnd() * 7;
  }

  copSees(n, p, far = COP.sight) {
    const d = dist(n, p);
    if (d > far || n.blindUntil > this.t || this.paidOff(n, p)) return false;
    if (d > COP.closeSense && n.target !== p.id) {
      const facing = (-Math.sin(n.yaw) * (p.x - n.x) - Math.cos(n.yaw) * (p.z - n.z)) / d;
      if (facing < COP.fov) return false;
    }
    const top = p.crouch ? 0.9 : 1.5;
    return this.sees(n, 1.62, p, top);
  }

  stepCop(n, dt) {
    // Look around a few times a second, not every tick.
    n.think -= dt;
    if (n.think <= 0) {
      n.think = 0.2;
      let best = null, bestD = Infinity;
      n.sees = 0;
      for (const p of this.players.values()) {
        if (!p.wanted || p.dead || p.jail || (p.talk && !p.talk.chat)) continue;
        // They lost you? Then the next one has to get a good look at you first.
        const d = dist(n, p), hunted = n.target === p.id || this.t - p.seenAt < WANTED.lostAfter, sees = this.copSees(n, p, hunted ? COP.sight : COP.knows);
        if (n.target !== p.id && d > COP.knows && this.chasing(p) >= COP.chasers) continue; // they've got it covered
        if (sees) this.spotted(p);
        // Radio: everyone chases while somebody has eyes on you.
        const known = this.t - p.seenAt < WANTED.lostAfter && d < COP.radio && !this.paidOff(n, p);
        const score = d - (sees ? 100 : 0);
        if ((sees || known) && score < bestD) { best = p; bestD = score; n.sees = sees ? p.id : 0; }
      }
      if (best && n.target !== best.id) {
        if (n.sees && !n.target) this.say(n, this.of(SHOUTS.spot));
        n.grab = 0;
        n.aimSince = this.t;
        n.path = null;
      }
      if (!best && n.target) {
        const p = this.players.get(n.target);
        n.state = 'walk';
        n.path = null;
        if (p?.wanted && !p.dead) {
          n.state = 'look';
          n.lookUntil = this.t + WANTED.searchTime;
          n.goal = { x: p.seenX, z: p.seenZ };
          if (this.rnd() < 0.5) this.say(n, this.of(SHOUTS.lost));
        }
      }
      n.target = best ? best.id : null;
      n.replan = true;
    }

    if (n.dazed > this.t) { n.speed = 0; return; }
    const p = n.target && this.players.get(n.target);
    if (p && p.wanted && !p.dead && !(p.talk && !p.talk.chat)) return this.chase(n, p, dt);

    n.grab = 0;
    if (n.state === 'look') {
      if (this.t > n.lookUntil) { n.state = 'walk'; n.path = null; return; }
      if (n.goal) {
        if (this.goTo(n, n.goal.x, n.goal.z, true) !== null) n.goal = null;
      } else if (!n.path?.length) {
        // Poke around nearby
        const s = this.nav.point(this.nav.nearest(n.x + (this.rnd() - 0.5) * 26, n.z + (this.rnd() - 0.5) * 26));
        this.goTo(n, s.x, s.z, true);
      }
      this.follow(n, COP.run * 0.75, dt);
      return;
    }
    if (n.chatUntil > this.t) {
      const who = this.players.get(n.chatWith);
      if (who) n.yaw = turn(n.yaw, yawTo(n, who), 6 * dt);
      n.speed = 0;
      return;
    }
    if (n.waitUntil > this.t) { n.speed = 0; n.yaw += Math.sin(this.t * 0.7 + n.id) * dt * 0.6; return; }
    if (!n.path?.length) {
      const s = !n.posts ? this.somewhere(n, 15, 65) : this.rnd() < 0.7 ? n.posts[Math.floor(this.rnd() * 3)] : this.of(n.posts);
      this.goTo(n, s.x, s.z, !!n.posts);
    }
    if (this.follow(n, COP.walk, dt)) n.waitUntil = this.t + 1 + this.rnd() * 4;
  }

  chase(n, p, dt) {
    const d = dist(n, p), sees = n.sees === p.id, pace = this.paceOf(p);
    n.state = 'chase';
    // In a car they have to stop you first, and then reach in through the window.
    if (sees && d < COP.grabRange + (p.car ? 0.7 : 0) && Math.abs(p.y - n.y) < 1.6 && !(p.car && pace > 2)) {
      n.speed = 0;
      n.yaw = turn(n.yaw, yawTo(n, p), 10 * dt);
      n.grab += dt;
      if (n.grab >= COP.grabTime) this.confront(p, n);
      return;
    }
    n.grab = Math.max(0, n.grab - dt * 2);

    const ready = this.t - n.aimSince > COP.aim;
    if (sees && ready && p.stun <= this.t) {
      if (p.wanted >= 2 && d < COP.gunRange && this.t > n.gunAt && this.mayShoot(n, p, d)) {
        n.gunAt = this.t + COP.gunCooldown * (0.8 + this.rnd() * 0.5);
        this.copShoot(n, p, 'gun', 0.55 - d * 0.018 - (pace > 4.5 ? 0.22 : 0) - (p.car ? Math.min(0.25, pace * 0.02) : 0));
        return;
      }
      if (p.wanted === 1 && d < COP.taserRange && this.t > n.tazeAt && !(p.dodgeUntil > this.t)) {
        n.tazeAt = this.t + COP.taserCooldown;
        p.dodgeUntil = this.t + COP.taserCooldown / 2; // one at a time, please
        this.copShoot(n, p, 'taser', pace > 4.5 ? 0.35 : 0.55);
        return;
      }
    }
    // Killers get shot at from a distance; everyone else gets run down.
    if (p.wanted >= 2 && sees && d < 7 && p.stun <= this.t && p.hp > 40) {
      n.speed = 0;
      n.path = null;
      n.yaw = turn(n.yaw, yawTo(n, p), 10 * dt);
      return;
    }
    if (n.replan || !n.path?.length) {
      const x = sees ? p.x : p.seenX, z = sees ? p.z : p.seenZ;
      if (this.goTo(n, x, z, true)) n.replan = false;
    }
    this.follow(n, COP.run, dt);
    if (sees) n.yaw = turn(n.yaw, yawTo(n, p), 10 * dt);
  }

  chasing(p) { let k = 0; for (const n of this.npcs.values()) if (n.kind === 'cop' && n.target === p.id && !n.dead) k++; return k; }
  // The closest ones shoot, everybody else runs
  mayShoot(n, p, d) {
    let closer = 0;
    for (const o of this.npcs.values()) if (o !== n && o.kind === 'cop' && !o.dead && o.stun <= this.t && o.sees === p.id && dist(o, p) < d) closer++;
    return closer < COP.shooters;
  }

  copShoot(n, p, weapon, chance) {
    n.yaw = yawTo(n, p);
    const oy = n.y + 1.45;
    let dx = p.x - n.x, dy = p.y + (p.car ? 1.55 : p.crouch ? 0.6 : 1.05) - oy, dz = p.z - n.z;
    const d = Math.hypot(dx, dy, dz);
    dx /= d; dy /= d; dz /= d;
    if (this.rnd() > chance) {
      // Miss to one side, by enough to actually miss.
      const side = (this.rnd() < 0.5 ? -1 : 1) * (0.55 + this.rnd() * 0.5) / d;
      const sx = -dz * side, sz = dx * side;
      dx += sx; dz += sz; dy += (this.rnd() * 0.5) / d;
      const l = Math.hypot(dx, dy, dz);
      dx /= l; dy /= l; dz /= l;
    }
    this.shoot(n, weapon, n.x, oy, n.z, [dx, dy, dz]);
  }

  // ---- One tick -----------------------------------------------------------------------
  step(dt) {
    this.t += dt;
    this.pathBudget = 6;
    this.nav.work = 0;
    this.stepCars(dt);
    for (const p of this.players.values()) {
      if (p.fling) this.stepFling(p, dt);
      this.stepPlayer(p, dt);
    }
    for (const n of this.npcs.values()) {
      if (n.fling) this.stepFling(n, dt);
      if (n.dead || n.stun > this.t || n.fling) { n.speed = 0; continue; }
      if (n.sayLater && this.t > n.sayLater.at) { this.say(n, n.sayLater.text); n.sayLater = null; }
      if (n.car) continue; // busy driving
      const talker = n.talkWith && this.players.get(n.talkWith);
      if (talker?.talk?.npc === n.id) { n.speed = 0; n.path = null; n.yaw = turn(n.yaw, yawTo(n, talker), 8 * dt); continue; }
      if (n.kind !== 'dale' && this.stepCuffed(n, dt)) continue;
      if (n.kind === 'ped') this.stepPed(n, dt);
      else if (n.kind === 'cop') this.stepCop(n, dt);
      else n.yaw = turn(n.yaw, n.chatUntil > this.t && this.players.has(n.chatWith) ? yawTo(n, this.players.get(n.chatWith)) : DALE.yaw, 4 * dt);
    }
    this.comeBack();
    this.stepCrowd();
    this.stepCuffs();
    this.stepJail();
    this.stepNights(dt);
    this.stepBar(dt);
    this.stepMob(dt);
    this.stepFire(dt);
    this.stepOther(dt);
    for (const it of this.items.values()) {
      if (it.y <= it.floor) continue;
      it.vy -= PLAYER.gravity * dt;
      it.y = Math.max(it.floor, it.y + it.vy * dt);
    }
    for (const c of [...this.players.values(), ...this.npcs.values()]) {
      c.history.push({ t: this.t, x: c.x, y: c.y, z: c.z });
      if (c.history.length > 14) c.history.shift();
    }
  }

  stepPlayer(p) {
    const dt = 1 / 20;
    if (p.dead) {
      if (this.t > p.dead + PLAYER.respawn) this.spawn(p);
      return;
    }
    this.stepRob(p, dt);
    this.stepBuzz(p, dt);
    if (this.t - p.movedAt > 0.3) p.speed = 0;
    if (p.hp < PLAYER.hp && this.t - p.hurtAt > PLAYER.regenDelay) p.hp = Math.min(PLAYER.hp, p.hp + PLAYER.regenRate * dt);
    if (p.reloading && this.t >= p.reloading) {
      p.reloading = 0;
      const it = this.held(p);
      if (GUNS[it?.type]) { it.ammo = GUNS[it.type].mag; this.sendInv(p); }
    }
    // Escaped prisoners stay wanted until somebody catches them
    if (p.wanted && p.wanted < 3 && this.t > p.wantedUntil) {
      p.wanted = 0;
      this.send(p.id, { t: 'note', text: 'The cops gave up on you' });
    }
  }

  pose(c) {
    if (c.dead) return 'dead';
    if (c.out) return 'sleep';
    if (c.stun > this.t) return 'stun';
    if (c.rest && c.rest !== 'work') return 'sleep';
    if (c.pool) return 'cue';
    if (this.cuffs.size && this.handsCuffed(c) === 2) return 'cuffed';
    if (c.kind === 'player') return this.onAir(c) ? 'radio' : p2(c);
    if (c.upUntil > this.t) return 'up';
    if (c.angryUntil > this.t) return 'gun';
    if (c.state === 'call') return 'call';
    if (c.state === 'flee') return 'flee';
    if (c.state === 'chase') return this.players.get(c.target)?.wanted >= 2 ? 'gun' : 'taser';
    if (c.sits && !c.speed && dist(c, c.post) < 0.3) return 'sit';
    return '';
  }

  // What this player needs to draw this moment: everybody close enough to see, and their friends. Without `to`, everything.
  snapshotFor(to, all = this.snapshot()) {
    const close = (x, z) => Math.abs(x - to.x) < CROWD.sight && Math.abs(z - to.z) < CROWD.sight, mates = new Set([...this.players.values()].map((p) => p.car).filter(Boolean));
    if (to.job?.id) mates.add(to.job.id);
    return { ...all, ...(to.away && { goobs: this.gooberCards() }), people: all.people.filter((p) => this.players.has(p[0]) || close(p[1], p[3]) || mates.has(p[0])), items: all.items.filter((i) => close(i[2], i[4])),
      cars: all.cars.filter((c) => close(c[1], c[2]) || mates.has(c[0]) || this.cars.get(c[0])?.own) };
  }
  snapshot() {
    const people = [];
    for (const c of [...this.players.values(), ...this.npcs.values()]) {
      people.push([c.id, round(c.x), round(c.y), round(c.z), round(c.yaw), round(c.pitch || 0), round(c.speed), this.pose(c), c.crouch ? 1 : 0,
        (this.cuffs.size && this.handsCuffed(c)) | (c.lost ? 4 : 0) | (c.drunk + c.high > BUZZ.driving ? 8 : 0) | (c.gooUntil > this.t ? 16 : 0) | (c.spew ? 32 : 0) | (c.fireUntil > this.t ? 64 : 0) | (c.litUntil > this.t ? 128 : 0) | (c.inv && this.held(c)?.gunk ? 256 : 0), this.cuffs.size ? this.cuffOf(c)?.id || 0 : 0, c.car, c.seat]);
    }
    // Cuffs with something on the other end: [who, other person or 0, x, z]
    const links = [];
    for (const k of this.cuffs.values()) {
      if (k.hands === 1 && (k.held || k.b)) links.push([k.a, k.held || k.b.id || 0, k.b?.x || 0, k.b?.z || 0]);
    }
    // The last one is how much cash it is, or whose hand or wallet
    const items = [...this.items.values()].map((i) => [i.id, i.item.type, round(i.x), round(i.y), round(i.z), round(i.yaw), i.item.amount || i.item.name || 0]);
    const booms = [...this.booms.values()].map((b) => [b.id, round(b.x), round(b.y), round(b.z), round(b.at - this.t)]);
    return { t: 'snap', at: round(this.t * 10) / 10, people, items, links, booms, cars: this.carSnapshot() };
  }

  // Things only you need to know.
  status(p) {
    const hands = this.handsCuffed(p), a = hands ? this.anchor(p) : null;
    return {
      t: 'me', day: this.day, clock: round(this.clock), goal: this.goalOf(p), uniform: p.uniform,
      rest: p.rest ? { how: p.rest, wait: this.stillUp().map((o) => o.name) } : 0,
      hold: p.talk ? 'talk' : p.heldBy ? 'cuff' : p.rest ? 'rest' : p.pool ? 'pool' : '', cuff: hands ? { hands, at: a && [round(a.x), round(a.z), a.id, a.max] } : 0,
      leash: p.cuffing ? 0 : this.leashOf(p)?.a || 0, jail: p.jail ? Math.max(1, Math.ceil(p.jail.until - this.t)) : 0, lost: p.lost,
      hp: Math.ceil(p.hp), wanted: p.wanted, hot: p.wanted > 0 && this.t - p.seenAt < WANTED.lostAfter,
      left: p.wanted && p.wanted < 3 ? Math.ceil(p.wantedUntil - this.t) : 0,
      dead: p.dead ? Math.max(0, round(p.dead + PLAYER.respawn - this.t)) : 0,
      fire: p.fireUntil > this.t ? 1 : 0, lit: Math.max(0, Math.ceil(p.litUntil - this.t)), sick: Math.ceil(p.sick), spill: p.sick >= 100 ? Math.max(1, Math.ceil(p.fullAt + VOMIT.hold - this.t)) : 0,
      drunk: Math.ceil(p.drunk), high: Math.ceil(p.high), out: p.out ? Math.max(0.1, round(p.out - this.t)) : 0, slow: Math.max(0, Math.ceil(p.slowUntil - this.t)), head: Math.max(0, Math.ceil(p.headUntil - this.t)),
      trip: Object.fromEntries(Object.entries(p.trip).map(([type, until]) => [type, Math.max(1, Math.ceil(until - this.t))])), job: this.jobStatus(p),
      away: p.away ? { left: Math.max(0, Math.ceil(p.away.until - this.t)), kills: p.away.kills } : 0,
      vest: Math.ceil(p.vest), rush: Math.max(0, Math.ceil(p.rushUntil - this.t)), rob: p.rob && !p.rob.done && p.rob.need > 1 ? round(p.rob.held / p.rob.need) : 0,
      stun: Math.max(0, round(p.stun - this.t)), reload: p.reloading ? Math.max(0, round(p.reloading - this.t)) : 0,
      grab: round(Math.max(0, ...[...this.npcs.values()].filter((n) => n.target === p.id).map((n) => n.grab / COP.grabTime))),
    };
  }

  broadcast() {
    const snap = this.snapshot();
    for (const p of this.players.values()) {
      this.send(p.id, this.snapshotFor(p, snap));
      this.send(p.id, this.status(p));
    }
  }
}

Object.assign(Sim.prototype, cuffMethods, jailMethods, carMethods, nightMethods, moneyMethods, buzzMethods, friendMethods, mobMethods, barMethods, fireMethods, sewerMethods, otherMethods, voiceMethods, saveMethods);

// What a player is holding, as other people see it.
function p2(p) {
  const it = p.inv[p.sel];
  return it ? it.type : '';
}
