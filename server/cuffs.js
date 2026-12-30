// Handcuffs. Each pair in use is one entry in sim.cuffs:
//   a      who's wearing it
//   hands  1 or 2 of their wrists
//   held   id of the player still holding the other end, or 0
//   b      what the other end is locked to: { x, z } for a pipe, { id } for a person, or null
import { CUFFS, FRIENDS } from '../shared/config.js';
import { SHOUTS } from './people.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const cuffMethods = {
  char(id) { return this.players.get(id) || this.npcs.get(id); },

  cuffOf(c) {
    for (const k of this.cuffs.values()) if (k.a === c.id || k.b?.id === c.id) return k;
    return null;
  },

  handsCuffed(c) {
    const k = this.cuffOf(c);
    return !k ? 0 : k.a === c.id ? k.hands : 1;
  },

  // What someone is stuck to, or null if they can walk off.
  anchor(c) {
    const k = this.cuffOf(c);
    if (!k || k.hands === 2) return null;
    const id = k.a === c.id ? k.held || k.b?.id : k.a;
    if (id) {
      const o = this.char(id);
      return o ? { x: o.x, z: o.z, id, max: CUFFS.personLeash } : null;
    }
    return k.b ? { x: k.b.x, z: k.b.z, id: 0, max: CUFFS.pipeLeash } : null;
  },

  leashOf(p) {
    for (const k of this.cuffs.values()) if (k.held === p.id) return k;
    return null;
  },

  startCuffing(p, c) {
    if (p.lost) return this.note(p, 'You need two hands for that');
    if (this.cuffOf(p)) return this.note(p, 'You\'re a little tied up yourself');
    if (c.dead || c.heldBy || c.jail || c.talk || p.car || c.car || dist(p, c) > CUFFS.reach) return;
    if (c.kind === 'dale') return this.say(c, 'Put those away. This is a classy place.');
    if (c.shop) return this.say(c, 'Hands off! I\'m WORKING!');
    if (c.sits) return this.say(c, 'I\'m KNITTING, dear.');
    const mine = this.cuffOf(c);
    if (mine && (mine.a !== c.id || mine.hands === 2 || mine.b)) return this.note(p, `${c.name} is already cuffed`);
    if (c.kind === 'cop' && c.stun <= this.t) {
      this.say(c, 'Are you trying to cuff ME?!');
      return this.crime(p, 1, c);
    }
    if (c.rest) this.getUp(c); // a rude way to wake up
    p.cuffing = { id: c.id, cuff: mine?.id || 0, at: this.t, last: this.t };
    c.heldBy = p.id;
    c.struggle = 0;
    this.send(p.id, { t: 'cuffStart', id: c.id, latched: mine ? 1 : 0 });
  },

  // One wrist clicked shut.
  latch(p) {
    const w = p.cuffing, c = w && this.char(w.id);
    if (!c || this.t - w.last < 0.1) return; // the game window waits 0.35+, so this only stops cheaters
    w.last = this.t;
    let k = this.cuffs.get(w.cuff);
    if (!k) {
      if (this.held(p)?.type !== 'cuffs') return this.endCuffing(p);
      k = { id: this.nextId++, a: c.id, hands: 1, held: p.id, b: null, since: this.t };
      this.cuffs.set(k.id, k);
      w.cuff = k.id;
      p.inv[p.sel] = { type: 'key', cuff: k.id };
      this.sendInv(p);
      Object.assign(c, { path: null, reloading: 0 });
      if (c.kind !== 'player') {
        c.target = null;
        this.crime(p, 1, c);
        this.upset(p, c, p.job?.id === c.id ? 0 : FRIENDS.cuffed);
        this.say(c, this.of(SHOUTS.cuffed));
        this.jobHit(p, c, 'cuff');
      }
      return;
    }
    k.hands = 2;
    k.held = 0;
    this.endCuffing(p);
  },

  endCuffing(p) {
    const c = p.cuffing && this.char(p.cuffing.id);
    if (c) c.heldBy = 0;
    if (p.cuffing) this.send(p.id, { t: 'cuffEnd' });
    p.cuffing = null;
  },

  // The person being cuffed is mashing Space.
  struggle(c) {
    const p = this.players.get(c.heldBy);
    if (!p?.cuffing || p.cuffing.cuff || c.stun > this.t || this.t - (c.struggleAt || 0) < 0.04) return;
    c.struggleAt = this.t;
    if (++c.struggle < CUFFS.struggle) return;
    this.endCuffing(p);
    this.note(p, `${c.name} wriggled out`);
    this.note(c, 'You wriggled out. RUN!');
  },

  // Lock the loose end to a pipe ({x,z}) or another person.
  attach(p, k, to) {
    const c = this.char(k.a);
    if (!c) return;
    if (to.id) {
      if (to.dead || to.jail || to.talk || to.car || this.cuffOf(to) || dist(c, to) > 3.5) return this.note(p, 'That won\'t work');
      if (to.kind === 'dale' || to.shop || to.sits) return this.say(to, 'Leave me out of it.');
      if (to.kind === 'cop' && to.stun <= this.t) { this.say(to, 'Hands OFF!'); return this.crime(p, 1, to); }
      k.b = { id: to.id };
      Object.assign(to, { path: null, reloading: 0 });
      if (to.kind !== 'player') { to.target = null; this.say(to, this.of(SHOUTS.cuffed)); this.crime(p, 1, to); }
      this.note(p, `${c.name} and ${to.name} are stuck together now`);
    } else {
      if (dist(c, to) > 4) return this.note(p, 'Bring them closer');
      k.b = { x: to.x, z: to.z };
      const d = dist(p, to) || 1;
      const at = this.nav.point(this.nav.nearest(to.x + ((p.x - to.x) / d) * 0.7, to.z + ((p.z - to.z) / d) * 0.7));
      if (c.kind === 'player') this.teleport(c, at.x, at.z, c.yaw);
      else Object.assign(c, { x: at.x, z: at.z, path: null });
    }
    k.held = 0;
    k.since = this.t;
    this.tell({ t: 'click', x: c.x, z: c.z });
  },

  // Take a pair off. The key stops existing, and the cuffs go to `to` or land on the floor. If `to` is false, they got cut.
  removeCuffs(k, to = null) {
    this.cuffs.delete(k.id);
    const isKey = (i) => i?.type === 'key' && i.cuff === k.id;
    let given = to === false;
    for (const p of this.players.values()) {
      let changed = false;
      if (p.cuffing?.cuff === k.id) this.endCuffing(p);
      p.inv.forEach((i, s) => {
        if (!isKey(i)) return;
        p.inv[s] = p === to && !given ? { type: 'cuffs' } : null;
        given ||= p === to;
        changed = true;
      });
      if (isKey(p.stash)) { p.stash = p === to && !given ? { type: 'cuffs' } : null; given ||= p === to; changed = true; }
      if (p.evidence) p.evidence = p.evidence.filter((i) => !isKey(i));
      if (changed) this.sendInv(p);
    }
    for (const [id, i] of this.items) if (isKey(i.item)) this.items.delete(id);
    const c = this.char(k.a);
    if (!given && c) this.placeItem({ type: 'cuffs' }, c.x, c.y + 0.9, c.z);
    if (c) this.tell({ t: 'click', x: c.x, z: c.z });
  },

  // Pulled too hard. Off it comes.
  rip(p) {
    const a = this.anchor(p);
    if (!a || p.lost || dist(p, a) < a.max - 0.5) return;
    p.lost = true;
    p.hp = Math.max(1, p.hp - 30);
    p.hurtAt = this.t;
    this.removeCuffs(this.cuffOf(p));
    this.placeItem({ type: 'hand', owner: p.id, name: p.name }, p.x, p.y + 0.9, p.z);
    this.tell({ t: 'rip', id: p.id, x: p.x, y: p.y + 0.9, z: p.z });
    this.tell({ t: 'note', text: `${p.name} pulled their own hand off` });
    this.note(p, 'Grab your hand and get it to the hospital');
  },

  // Makes them whole again and gets rid of the spare hand, wherever it ended up.
  regrow(p) {
    p.lost = false;
    const mine = (i) => i?.type === 'hand' && i.owner === p.id;
    for (const o of this.players.values()) {
      if (!o.inv.some(mine)) continue;
      o.inv = o.inv.map((i) => (mine(i) ? null : i));
      this.sendInv(o);
    }
    for (const [id, i] of this.items) if (mine(i.item)) this.items.delete(id);
  },

  stepCuffs() {
    for (const p of this.players.values()) {
      const w = p.cuffing;
      if (!w) continue;
      const c = this.char(w.id);
      if (!c || c.dead || p.dead || p.stun > this.t || p.talk || dist(p, c) > 3 || this.t - w.at > CUFFS.timeLimit) this.endCuffing(p);
    }
    for (const k of [...this.cuffs.values()]) {
      const a = this.char(k.a), b = k.b?.id ? this.char(k.b.id) : null;
      if (!a || a.dead || (k.b?.id && (!b || b.dead))) { this.removeCuffs(k); continue; }
      const holder = k.held && this.players.get(k.held);
      if (k.held && (!holder || holder.dead || holder.jail || dist(holder, a) > 6)) k.held = 0;
      // Somebody eventually helps the townsfolk out.
      if (a.kind !== 'player' && b?.kind !== 'player' && !k.held && this.t - k.since > CUFFS.npcFreeAfter) this.removeCuffs(k);
    }
  },

  // A cuffed pedestrian or cop. Returns true if being cuffed is all they can do right now.
  stepCuffed(n, dt) {
    if (n.heldBy) { n.speed = 0; return true; }
    const k = this.cuffOf(n);
    if (!k) return false;
    const a = this.anchor(n), hands = this.handsCuffed(n);
    if (!a) {
      if (n.kind === 'cop' && hands === 2) { n.speed = 0; return true; }
      return false;
    }
    if (this.t > (n.moanAt || 0)) {
      if (n.moanAt) this.say(n, this.of(SHOUTS.cuffed));
      n.moanAt = this.t + 9 + this.rnd() * 9;
    }
    // One free hand is all you need to call the cops.
    if (n.kind === 'ped' && n.report && this.t >= n.callAt) {
      if (n.state !== 'call') { n.state = 'call'; n.callAt = this.t; n.path = null; this.say(n, this.of(SHOUTS.call)); }
      this.stepPed(n, dt);
      return true;
    }
    if (a.id && dist(n, a) > 1.1) {
      if (this.t > (n.dragAt || 0)) { n.dragAt = this.t + 0.25; this.goTo(n, a.x, a.z, true); }
      this.follow(n, CUFFS.dragSpeed, dt);
    } else { n.speed = 0; n.path = null; }
    return true;
  },
};
