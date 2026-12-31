// Days and nights: the clock, going to work, where you sleep, and hiding in Dale's back room.
//
// Everybody shares one clock (this.clock, in minutes after midnight). It runs through the morning and the
// night. Work and sleep get skipped, but only once the whole group is ready, or when time's up.
import { COP, DAY, JAIL, MONEY, PLAYER, UNIFORM, WANTED } from '../shared/config.js';
import { BACK_BEDS, BACK_DOOR, BACK_SPOTS, BUNK, POLICE_DOOR, SPAWNS, CELL_SPOTS, groundHeight, inBack, inBar, setBackDoor } from '../shared/city.js';
import { FLATS, inHome } from '../shared/home.js';
import { hideout, lairAt } from '../shared/town.js';
import { BUZZ } from '../shared/config.js';
import { SOBER } from './buzz.js';
import { LINES } from './people.js';

const near = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) < d;

// What E does with each of these
const USE = {
  uniform(p, s) {
    if (s.flat !== p.flat) return this.note(p, 'Those aren\'t your clothes');
    p.uniform = !p.uniform;
    this.roster();
    this.tell({ t: 'rustle', x: s.x, z: s.z });
    this.note(p, !p.uniform ? 'Back in your own clothes' : this.isMorning() ? 'Looking sharp. Now get to work' : 'You know you\'re off duty, right?');
  },
  bed(p, s) {
    if (s.flat !== p.flat) return this.note(p, 'That\'s not your bed');
    if (this.isMorning()) return this.note(p, 'You just got up. Work starts at 9:00');
    if (p.wanted >= 3) return this.note(p, 'The cops know where you live. Hide at Dale\'s');
    if (this.chased(p)) return this.note(p, 'You can\'t sleep with the cops after you');
    this.rest(p, 'bed', [FLATS[p.flat].bed]);
  },
  cot(p) {
    if (this.isMorning() && p.wanted < 3) return this.note(p, 'No time for a nap. Work starts at 9:00');
    if (this.chased(p)) return this.note(p, 'They\'re right outside. Give it a second');
    this.rest(p, 'cot', BACK_BEDS);
  },
  bunk(p) {
    if (!p.jail) return this.note(p, 'You could sleep here. You could also not');
    this.rest(p, 'bunk', [BUNK]);
  },
  work(p) {
    if (!this.isMorning()) return this.note(p, 'You\'re off duty. Go enjoy it');
    if (p.wanted >= 3) return this.note(p, 'Your face is on the wall behind the desk. Leave');
    if (this.chased(p)) return this.note(p, 'Not with half the station after you');
    if (!p.uniform) return this.note(p, 'You can\'t work in that. Your uniform is at home');
    this.rest(p, 'work');
    for (const o of this.players.values()) if (o !== p) this.note(o, `${p.name} is at work`);
  },
  backdoor(p) {
    if (!inBack(p.x, p.z)) return this.note(p, 'Locked. Ask Dale if you\'re in trouble');
    this.openBack(false);
  },
  // A friend's place, see friends.js
  hideout(p, s) { this.knockOn(p, hideout(s.lair)); },
  exit(p, s) { this.stepOut(p, hideout(s.lair)); },
  couch(p, s) {
    if (this.isMorning() && p.wanted < 3) return this.note(p, 'No time for a nap. Work starts at 9:00');
    this.rest(p, 'couch', hideout(s.lair).room.beds);
  },
};

export const nightMethods = {
  // A real game starts on the first morning. With 'night' you go straight to the bar.
  setupNights(start, cops) {
    this.day = 1;
    this.clock = start === 'morning' ? DAY.wake : DAY.evening;
    this.nightCops = cops ? COP.night : 0;
    this.shiftAt = 0;
    this.backOpen = this.backForSomeone = false;
    this.backShutsAt = this.coverAt = 0;
  },

  isMorning() { return this.clock < DAY.work; },
  chased(p) { return p.wanted > 0 && this.t - p.seenAt < WANTED.lostAfter; },
  lookOf(p) { return { ...p.look, ...(p.uniform ? UNIFORM : null), vest: p.vest > 0 }; },
  // How likely the townsfolk are to end up at Dale's
  thirst() { return this.isMorning() ? 0.04 : this.clock < DAY.nightShift ? 0.18 : 0.32; },
  // Everybody gets their own spot out of a list
  spotFor(p, spots) { return spots[[...this.players.keys()].indexOf(p.id) % spots.length]; },

  // What the game points you at
  goalOf(p) {
    if (p.jail || p.dead || p.rest || (p.wanted >= 3 && lairAt(p.x, p.z))) return '';
    if (p.wanted >= 3) return this.isMorning() || this.clock >= DAY.lastCall ? 'hide' : '';
    if (this.isMorning()) return p.uniform ? 'work' : 'uniform';
    return this.clock >= DAY.lastCall ? 'home' : '';
  },

  useNightSpot(p, s, cuffed) {
    if (!USE[s.kind]) return false;
    // You can sleep with your hands behind your back. Getting dressed is another story.
    if (!cuffed || ['bed', 'cot', 'bunk', 'couch', 'hideout', 'exit'].includes(s.kind)) USE[s.kind].call(this, p, s);
    return true;
  },

  // ---- Lying down (or clocking in) and waiting for the others --------------------------
  rest(p, how, beds) {
    Object.assign(p, { rest: how, restAt: this.t, upAt: { x: p.x, z: p.z, yaw: p.yaw }, reloading: 0 });
    if (!beds) return;
    const others = [...this.players.values()].filter((o) => o !== p && o.rest);
    // All the beds are taken? The floor's free.
    const bed = beds.find((b) => !others.some((o) => near(o, b, 0.3))) || { x: p.x, y: groundHeight(p.x, p.z), z: p.z, yaw: p.yaw };
    this.teleport(p, bed.x, bed.z, bed.yaw, bed.y);
  },
  getUp(p) {
    if (!p.rest) return;
    const lying = p.rest !== 'work';
    p.rest = null;
    if (lying) this.teleport(p, p.upAt.x, p.upAt.z, p.upAt.yaw);
  },
  // Who the clock is waiting for. In the morning that's not the people in jail: they can't get to work.
  stillUp() { return [...this.players.values()].filter((p) => !p.rest && !(p.jail && this.isMorning())); },

  // ---- The clock ----------------------------------------------------------------------
  stepNights(dt) {
    this.stepBack();
    const morning = this.isMorning(), was = this.clock, players = [...this.players.values()];
    const resting = players.filter((p) => p.rest);
    if (resting.length && !this.stillUp().length && resting.every((p) => this.t - p.restAt > DAY.nod)) return morning ? this.toEvening() : this.toMorning();
    this.clock += dt / DAY.minute;
    if (this.clock >= (morning ? DAY.work : DAY.end)) return morning ? this.toEvening() : this.toMorning();

    const passed = (time) => was < time && this.clock >= time, busy = (p) => p.jail || p.rest || p.dead;
    if (passed(DAY.work - 30)) for (const p of players) if (!busy(p) && p.wanted < 3) this.note(p, '8:30. You\'re going to be late for work');
    if (passed(DAY.lastCall)) for (const p of players) if (!busy(p)) this.note(p, p.wanted >= 3 ? '3:00 AM. Get to Dale\'s back room before the cops find you' : '3:00 AM. One more hour, then it\'s bedtime');
    if (!morning && this.clock > DAY.nightShift && this.t > this.shiftAt) {
      this.shiftAt = this.t + COP.shift;
      if ([...this.npcs.values()].filter((n) => n.nights).length < this.nightCops) this.addNpc('cop', POLICE_DOOR).nights = true;
    }
  },

  // Back on your feet, and out of whatever you were in the middle of
  freshen(p) {
    if (p.talk) this.endTalk(p);
    if (p.cuffing) this.endCuffing(p);
    if (p.pool) this.leavePool(p);
    Object.assign(p, SOBER(), {
      hp: PLAYER.hp, dead: 0, stun: 0, grab: 0, reloading: 0, crouch: false, fling: null, flungUntil: 0,
      picking: null, heldBy: 0, rest: null, ran: false, noTalkUntil: 0, aim: false, rob: null, rushUntil: 0,
    });
  },
  wakeAtHome(p) {
    const f = FLATS[p.flat];
    this.teleport(p, f.wake.x, f.wake.z, f.wake.yaw);
  },
  // The black screen with a few words on it that everybody gets when time skips, and what it did to your money
  // `back` means time didn't skip: you just got here.
  dayCard(p, text, money = [], back = false) { this.send(p.id, { t: 'day', day: this.day, morning: this.isMorning(), text, money, ...(back && { back: Math.floor(this.clock) }) }); },

  // 9:00. The day goes by, and everyone ends up at Dale's.
  toEvening() {
    this.endTrips();
    this.clock = DAY.evening;
    this.uncuffEveryone();
    for (const p of this.players.values()) {
      const escaped = p.wanted >= 3, worked = p.rest === 'work', jailed = !!p.jail, lair = !p.dead && lairAt(p.x, p.z);
      this.freshen(p);
      this.dropJob(p);
      if (escaped && lair) {
        this.dayCard(p, `You slept all day in ${lair.name}. They're still looking for you.`);
        continue;
      }
      if (escaped) {
        const at = this.spotFor(p, BACK_SPOTS);
        this.teleport(p, at.x, at.z, 0);
        this.dayCard(p, 'You slept all day in Dale\'s back room. They\'re still looking for you.');
        continue;
      }
      this.settle(p);
      Object.assign(p, { jail: null, cleared: false, uniform: false });
      const money = this.payday(p, worked);
      this.sendInv(p);
      const at = this.spotFor(p, SPAWNS);
      this.teleport(p, at.x, at.z, 0);
      this.dayCard(p, jailed ? 'They let you out at noon. The night is yours until 4:00 AM.' : worked ? 'You survived your shift. The night is yours until 4:00 AM.'
        : 'You never showed up for work. The captain noticed.', money);
    }
    this.freshCity();
    this.roster();
    this.saveSoon = true;
  },

  // 4:00, or everybody's asleep. You wake up where you slept.
  toMorning() {
    this.endTrips();
    this.day++;
    this.clock = DAY.wake;
    this.openStores();
    this.uncuffEveryone();
    for (const p of this.players.values()) {
      const slept = p.rest, inBackRoom = inBack(p.x, p.z) && !p.dead, lair = !p.dead && lairAt(p.x, p.z), money = this.interest(p), rough = p.drunk > BUZZ.hungover;
      this.freshen(p);
      this.dropJob(p);
      this.forgive(p);
      if (rough) {
        p.headUntil = this.t + BUZZ.headache;
        money.push('Your head is pounding. Coffee or water would help');
      }
      if (p.jail) {
        p.jail.until = this.t + JAIL.morning;
        const at = this.spotFor(p, CELL_SPOTS);
        this.teleport(p, at.x, at.z, 0);
        this.dayCard(p, 'You wake up in jail. They\'ll let you out in a minute.', money);
      } else if (lair && (p.wanted >= 3 || slept === 'couch')) {
        if (p.wanted < 3) this.settle(p);
        const at = this.spotFor(p, lair.room.spots);
        this.teleport(p, at.x, at.z, 0);
        this.dayCard(p, p.wanted >= 3 ? `You wake up in ${lair.name}. No work for you: every cop in town knows your face.` : `You wake up in ${lair.name}. Your uniform is at home.`, money);
      } else if (p.wanted >= 3 && !inBackRoom) {
        this.bust(p, { name: 'The morning shift' }, true);
        this.dayCard(p, 'The cops found you before you found a place to hide. You wake up in jail.', money);
      } else if (p.wanted >= 3 || slept === 'cot') {
        if (p.wanted < 3) this.settle(p);
        const at = this.spotFor(p, BACK_SPOTS);
        this.teleport(p, at.x, at.z, 0);
        this.dayCard(p, p.wanted >= 3 ? 'You wake up in Dale\'s back room. No work for you: every cop in town knows your face.' : 'You wake up in Dale\'s back room. Your uniform is at home.', money);
      } else {
        this.settle(p);
        this.wakeAtHome(p);
        this.dayCard(p, slept ? 'Put on your uniform and get to work by 9:00.' : 'Somebody dragged you home last night. Work starts at 9:00.', money);
      }
    }
    this.freshCity();
    this.roster();
    this.saveSoon = true;
  },

  uncuffEveryone() {
    for (const k of [...this.cuffs.values()]) {
      // Whoever has the key gets their handcuffs back
      this.removeCuffs(k, [...this.players.values()].find((p) => p.inv.some((i) => i?.type === 'key' && i.cuff === k.id)));
    }
  },

  // Hours went by: things got cleaned up, and the townsfolk are somewhere else by now.
  // What you leave at home or in Dale's back room stays there, and nobody touches a lost hand or wallet.
  freshCity() {
    for (const [id, i] of this.items) if (!['hand', 'wallet'].includes(i.item.type) && !inHome(i.x, i.z) && !inBack(i.x, i.z) && !lairAt(i.x, i.z)) this.items.delete(id);
    for (const n of [...this.npcs.values()]) {
      if (n.nights && this.isMorning()) { this.forget(n.id); this.copNames.push(n.name); continue; }
      if (n.kind === 'dale' || n.dead) continue;
      Object.assign(n, { state: 'walk', report: null, target: null, grab: 0, stun: 0, dazed: 0, fling: null, dodge: null, sayLater: null, path: null, waitUntil: 0, chatUntil: 0, upUntil: 0, angryUntil: 0, history: [] });
      if (!n.shop) n.cash = this.between(n.kind === 'cop' ? MONEY.copPockets : MONEY.pockets);
      if (n.post && !n.shop) Object.assign(n, { x: n.post.x, z: n.post.z, yaw: n.post.yaw });
      if (n.car || n.posts || n.post) continue; // still driving, guarding the cell, or where they always are
      const at = n.kind === 'ped' && this.rnd() < this.thirst() ? this.nav.randomBarSpot(this.rnd) : this.somewhere();
      Object.assign(n, { x: at.x, z: at.z, y: groundHeight(at.x, at.z) });
    }
    this.returning = this.returning.filter((r) => this.npcs.has(r.id));
    for (const r of this.returning) Object.assign(r, { at: 0, tries: 99 }); // no waiting until you look away
    for (const { car } of this.scrapped) this.cars.set(car.id, car);
    this.scrapped = [];
    for (const car of this.cars.values()) {
      if (car.seats.some(Boolean)) continue;
      const h = car.home;
      if (!h) car.leftAt = -999; // somebody takes it back out on the road
      else if (this.roomFor(h.x, h.z, h.yaw, car)) this.carReset(car, h.x, h.z, h.yaw);
    }
    for (const id of [...this.downProps.keys()]) this.standUp(id);
    this.booms.clear();
    this.clearFire();
    this.washUp();
    this.darts.clear();
    this.cellShutsAt = this.backShutsAt = 0;
    this.fixWall(true);
  },

  // ---- Dale's back room ---------------------------------------------------------------
  // He lets you in if you're in trouble, or if one of your friends is hiding in there.
  hide(p) {
    if (inBack(p.x, p.z)) return false;
    if (!p.wanted && ![...this.players.values()].some((o) => o !== p && inBack(o.x, o.z))) return false;
    this.say(this.dale, this.of(LINES.hide));
    this.openBack(true);
    return true;
  },
  openBack(forSomeone) {
    this.backForSomeone = forSomeone;
    this.backShutsAt = this.t + 6;
    if (this.backOpen) return;
    this.backOpen = true;
    setBackDoor(this.city, true);
    this.tell({ t: 'back', open: true });
  },
  stepBack() {
    const players = [...this.players.values()].filter((p) => !p.dead), hiding = players.filter((p) => p.wanted && inBack(p.x, p.z));
    if (this.backOpen) {
      if (players.some((p) => Math.abs(p.x - BACK_DOOR.x) < 1.1 && Math.abs(p.z - BACK_DOOR.z) < 0.6)) return;
      // Dale shuts it behind you as soon as everybody who needs it is in
      const early = this.backForSomeone && hiding.length && !players.some((p) => p.wanted && inBar(p.x, p.z) && !inBack(p.x, p.z));
      if (this.t < this.backShutsAt && !early) return;
      this.backOpen = false;
      setBackDoor(this.city, false);
      this.tell({ t: 'back', open: false });
    }
    if (!hiding.length || this.t < this.coverAt) return;
    const nosy = [...this.npcs.values()].find((n) => n.kind === 'cop' && !n.dead && n.state !== 'walk' && inBar(n.x, n.z));
    if (!nosy) return;
    this.coverAt = this.t + 14;
    this.say(this.dale, this.of(LINES.cover));
    // Everybody trusts Dale, so they go look somewhere else
    if (nosy.state === 'look') Object.assign(nosy, { lookUntil: this.t + 2, goal: null, path: null });
  },
};
