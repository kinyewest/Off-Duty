// Drinks, and the things Kev and Donny sell: what they do to you, and how they wear off.
//
//   p.drunk, p.high   0 to 100. Together they mess up your aim, your feet and your steering (shared/buzz.js)
//   p.trip            what's working right now, and when it stops: { zoomies, moongum, numbskulls }
//   p.slowUntil       after the Zoomies comes the opposite of Zoomies
//   p.owed            damage the Numbskulls are saving for later
//   p.headUntil       a hangover
//   p.out             out cold until then
import { BUZZ, COP, DRINKS, DRUGS, FOOD, ITEMS, MOB, PLAYER } from '../shared/config.js';
import { inHome } from '../shared/home.js';
import { wobble } from '../shared/buzz.js';
import { LOST, lairAt } from '../shared/town.js';
import { speedOf } from '../shared/car.js';
import { dist } from './util.js';
import { SHOUTS } from './people.js';

// All of it out of your system
export const SOBER = () => ({ drunk: 0, high: 0, trip: {}, slowUntil: 0, owed: 0, headUntil: 0, out: 0, pukeAt: 0, eyed: 0, sinking: 0 });

export const buzzMethods = {
  // You ate, drank or chewed it. Returns why you'd rather not, if there's a reason.
  swallow(p, type) {
    const less = (n) => { p.drunk = Math.max(0, p.drunk - n); };
    if (type === 'water' || type === 'coffee') p.headUntil = 0;
    if (type in DRINKS) {
      p.drunk = Math.max(0, Math.min(BUZZ.out, p.drunk + DRINKS[type]));
      if (p.drunk >= BUZZ.out) this.passOut(p);
    } else if (type in DRUGS) {
      p.high = Math.min(100, p.high + DRUGS[type].high);
      p.trip[type] = this.t + DRUGS[type].seconds;
      if (type === 'zoomies') p.slowUntil = 0;
      const n = !p.wanted && !p.car && this.copWatching(p, MOB.sight);
      if (n) { this.say(n, this.of(SHOUTS.hot)); this.report(p, 1); }
    } else if (type === 'coffee') {
      p.rushUntil = this.t + FOOD.coffee;
      less(BUZZ.coffee);
    } else {
      if (p.hp >= PLAYER.hp && p.drunk < 1) return 'You\'re not hungry. Save it for when you\'re hurt';
      p.hp = Math.min(PLAYER.hp, p.hp + FOOD[type]);
      less(BUZZ.food);
    }
    return '';
  },

  // Your hands don't always do what you want them to. `d` is where you meant to aim.
  shaky(p, d) {
    const far = wobble(p) * BUZZ.aim;
    if (!far) return d;
    const a = this.luck() * Math.PI * 2, r = Math.sqrt(this.luck()) * far, flat = Math.hypot(d[0], d[2]) || 1;
    const x = -d[2] / flat, z = d[0] / flat, side = Math.cos(a) * r, up = Math.sin(a) * r;
    const to = [d[0] + x * side, d[1] + up, d[2] + z * side], l = Math.hypot(...to);
    return to.map((v) => v / l);
  },

  // That was one too many.
  passOut(p) {
    if (p.talk) this.endTalk(p);
    if (p.cuffing) this.endCuffing(p);
    if (p.pool) this.leavePool(p);
    if (p.car) this.getOut(p, true);
    if (p.dead) return; // that wasn't a great moment to let go of the wheel
    p.out = this.t + BUZZ.sleep;
    Object.assign(p, { stun: p.out, reloading: 0, fling: null, flungUntil: 0, rob: null });
    this.send(p.id, { t: 'out', seconds: BUZZ.sleep });
    for (const o of this.players.values()) if (o !== p) this.note(o, `${p.name} had one too many`);
  },
  wakeUp(p) {
    Object.assign(p, { out: 0, stun: 0, drunk: Math.min(p.drunk, BUZZ.after) });
    const stays = p.jail || p.wanted || p.heldBy || this.cuffOf(p) || inHome(p.x, p.z) || lairAt(p.x, p.z);
    const spots = stays ? [] : LOST.filter((s) => this.canStand(s.x, s.z) && dist(s, p) > 6);
    if (!spots.length) return this.send(p.id, { t: 'woke', text: 'You wake up on the floor. Again.' });
    const s = spots[Math.floor(this.luck() * spots.length)];
    this.teleport(p, s.x, s.z, this.luck() * 6.28);
    this.send(p.id, { t: 'woke', text: s.text });
  },

  puke(p) {
    p.pukeAt = 0;
    p.drunk = Math.max(0, p.drunk - 6);
    const go = p.car ? 0 : 0.7;
    this.tell({ t: 'puke', id: p.id, x: p.x - Math.sin(p.yaw) * go, z: p.z - Math.cos(p.yaw) * go });
    const near = [...this.npcs.values()].filter((n) => !n.dead && n.stun <= this.t && dist(n, p) < 5);
    if (near.length) this.say(near[0], this.of(SHOUTS.gross));
  },

  stepBuzz(p, dt) {
    if (p.out) { if (this.t >= p.out) this.wakeUp(p); return; }
    p.drunk = Math.max(0, p.drunk - BUZZ.fade * dt);
    p.high = Math.max(0, p.high - BUZZ.fade * (Object.keys(p.trip).length ? 1 : 5) * dt);
    for (const type of Object.keys(p.trip)) if (this.t > p.trip[type]) { delete p.trip[type]; this.comeDown(p, type); }
    if (p.dead) return;
    if (p.drunk < BUZZ.puke) p.pukeAt = 0;
    else if (!p.pukeAt) p.pukeAt = this.t + this.between(BUZZ.pukeEvery);
    else if (this.t > p.pukeAt) this.puke(p);
    if (this.t < p.lookAt) return;
    p.lookAt = this.t + 0.25;
    this.watched(p);
    const way = this.t < p.sinking && this.wayOut(p);
    if (!way) return;
    this.teleport(p, way.x, way.z, p.yaw);
    this.note(p, 'Somebody had to help you climb back out');
  },

  comeDown(p, type) {
    if (type === 'zoomies') {
      p.slowUntil = this.t + DRUGS.zoomies.crash;
      this.note(p, 'And that\'s the end of the zoom');
    } else if (type === 'moongum') {
      p.sinking = this.t + 15;
      this.note(p, 'You weigh a normal amount again');
    } else {
      const { owed } = p;
      p.owed = 0;
      this.note(p, owed > 1 ? 'Oh. THERE it is. Ow' : 'You can feel your face again');
      if (owed > 1) this.hurt(p, owed, { id: 0, kind: 'numb', name: 'A delayed ouch', x: p.x, z: p.z });
    }
  },
  // If you jumped in somewhere with Moon Gum that you can't walk out of: the closest place where you can
  wayOut(p) {
    if (p.car || p.jail || p.rest || p.pool || p.y > 1.4 || lairAt(p.x, p.z)) return null;
    const at = this.nav.point(this.nav.nearest(p.x, p.z));
    return dist(p, at) > 1 || !this.canWalk(p, at) ? at : null;
  },

  // A cop who has a good look at you right now
  copWatching(p, range) {
    for (const n of this.npcs.values()) {
      if (n.kind === 'cop' && !n.dead && !n.heldBy && !n.talkWith && n.stun <= this.t && dist(n, p) < range && this.copSees(n, p)) return n;
    }
    return null;
  },
  // They notice what's in your hand, and how you're driving. You get a second to do something about it.
  watched(p) {
    const car = p.car && p.seat === 0 && this.cars.get(p.car);
    const hot = !p.car && ITEMS[this.held(p)?.type]?.hot, swerving = car && p.drunk + p.high >= BUZZ.driving && speedOf(car) > 4;
    const n = (hot || swerving) && !p.wanted && !p.jail && !p.rest && !(p.talk && !p.talk.chat) && this.copWatching(p, hot ? MOB.sight : COP.sight * 0.6);
    if (!n) { p.eyed = 0; return; }
    if (++p.eyed === 1 && hot) this.note(p, 'A cop is looking at you. Put that away!');
    if (p.eyed < 5) return;
    p.eyed = 0;
    this.say(n, this.of(hot ? SHOUTS.hot : SHOUTS.swerving));
    this.report(p, 1);
  },
};
