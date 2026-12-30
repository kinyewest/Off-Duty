// The Knitting Circle: errands for Agnes, what she trusts you with after that, and what a boombox does.
//
//   p.jobs   how many errands you've done for her
//   p.job    the one you're on: { kind, id, who, style, until }
import { BOOM, FRIENDS, ITEMS, MOB } from '../shared/config.js';
import { WEAK } from '../shared/city.js';
import { DROP, HIDEOUTS } from '../shared/town.js';
import { TOSS, toss } from '../shared/darts.js';
import { speedOf } from '../shared/car.js';
import { dist, round } from './util.js';
import { DEBT, ERRANDS } from './smalltalk.js';

export const AGNES = 'Agnes Bloom';
const JOBS = {
  deliver: { name: 'Deliver a package', about: 'Don\'t open it, don\'t shake it, don\'t let a cop see it', icon: 'package' },
  collect: { name: 'Collect some money', about: 'Somebody forgot to pay for their scarf', icon: 'cash' },
  zap: { name: 'Teach somebody a lesson', about: 'With your taser, dearie. We\'re not animals', icon: 'taser' },
  car: { name: 'Borrow a car', about: 'I need one for bingo. Don\'t ask the owner', icon: 'car' },
};
const KINDS = Object.keys(JOBS), STYLES = { sedan: 'a sedan', taxi: 'a taxi', van: 'a van', sport: 'a sports car', police: 'a police car' };

export const mobMethods = {
  // ---- Errands ----------------------------------------------------------------------------
  // What Agnes has for you today, next to what she sells
  errands(p) {
    const list = [];
    if (p.wanted) list.push({ k: 'file', name: 'Lose your police file', about: p.wanted >= 3 ? 'A jailbreak? What jailbreak?' : 'My niece works at the station. Lovely girl', icon: 'file', price: MOB.file, how: 'cash', go: () => { this.settle(p); return 'You\'ve never done anything wrong in your life, dearie.'; } });
    if (p.job) return [...list, { k: 'quit', name: 'I can\'t do this job', about: this.jobText(p.job), icon: 'talk', price: 0, how: 'cash', go: () => { this.dropJob(p); return this.of(ERRANDS.failed); } }];
    for (const kind of [KINDS[p.jobs % 4], KINDS[(p.jobs + 1 + this.day) % 4 === p.jobs % 4 ? (p.jobs + 2) % 4 : (p.jobs + 1 + this.day) % 4]]) {
      const no = kind === 'deliver' && !p.inv.includes(null) ? 'Your pockets are full' : '';
      list.push({ k: `job:${kind}`, ...JOBS[kind], price: MOB[kind], how: 'job', no, go: () => this.startJob(p, kind) });
    }
    return list;
  },
  // Somebody who isn't too close, isn't busy, and isn't one of hers
  mark(p, kind) {
    const near = [...this.npcs.values()].filter((n) => n.kind === 'ped' && !n.dead && !n.car && !n.shop && !n.sits && n.name !== 'Dot Willis' && !this.cuffOf(n) && dist(n, p) > 28);
    const owners = near.filter((n) => HIDEOUTS.some((h) => h.who[0] === n.name));
    const list = kind === 'deliver' && owners.length ? owners : near.filter((n) => !n.post);
    return list[Math.floor(this.luck() * list.length)] || null;
  },
  startJob(p, kind) {
    const job = { kind, id: 0, who: '', style: '', until: this.t + MOB.time };
    if (kind === 'car') {
      const styles = Object.keys(STYLES).filter((s) => (s !== 'police' || p.jobs > 2) && [...this.cars.values()].some((c) => c.style === s && !c.own));
      if (!styles.length) return 'There\'s not one car left out there. What HAPPENED?';
      job.style = styles[Math.floor(this.luck() * styles.length)];
    } else {
      const n = this.mark(p, kind);
      if (!n) return 'Not right now, dearie. Come back in a minute.';
      Object.assign(job, { id: n.id, who: n.name });
      if (kind === 'deliver') this.give(p, { type: 'package' });
    }
    p.job = job;
    this.note(p, this.jobText(job));
    return this.of(ERRANDS.start);
  },
  jobText(job) {
    return { deliver: `Take the package to ${job.who}`, collect: `Get Agnes's money from ${job.who}`, zap: `Find ${job.who} and tase them`, car: `Bring ${STYLES[job.style]} to the laundromat` }[job.kind];
  },
  // What your game window needs to point the way
  jobStatus(p) {
    const { job } = p, n = job && this.npcs.get(job.id);
    return job ? { kind: job.kind, text: this.jobText(job), left: Math.max(0, Math.ceil(job.until - this.t)), at: job.kind === 'car' ? [DROP.x, DROP.z] : n ? [round(n.x), round(n.z)] : 0, id: job.id } : 0;
  },
  doneJob(p) {
    const { kind } = p.job, n = this.keeperOf({ id: 'circle' });
    p.job = null;
    p.jobs++;
    this.earn(p, MOB[kind]);
    this.note(p, `+$${MOB[kind]} from Agnes. "${this.of(ERRANDS.done)}"`);
    this.befriend(p, AGNES, FRIENDS.gift, n);
    this.sendFriends(p);
    this.tell({ t: 'job', id: p.id });
    const now = { [MOB.boombox]: 'Agnes will sell you a boombox now', [MOB.couch]: 'Agnes\'s basement is open for you now', [MOB.tommy]: 'Agnes trusts you with the BIG needles now' }[p.jobs];
    if (now) this.note(p, now);
  },
  dropJob(p, why = '') {
    if (!p.job) return;
    p.job = null;
    if (p.inv.some((i) => i?.type === 'package')) { p.inv = p.inv.map((i) => (i?.type === 'package' ? null : i)); this.sendInv(p); }
    this.befriend(p, AGNES, FRIENDS.bad * 2);
    if (why) this.note(p, `${why}. "${this.of(ERRANDS.failed)}"`);
  },

  // Talking to somebody Agnes sent you to. Returns true if this was about business.
  business(p, n) {
    const { job } = p;
    if (!job || job.id !== n.id) return false;
    if (job.kind === 'deliver') {
      const at = p.inv.findIndex((i) => i?.type === 'package');
      if (at < 0) { this.say(n, 'Weren\'t you supposed to bring me something?'); return true; }
      p.inv[at] = null;
      this.sendInv(p);
      this.say(n, this.of(ERRANDS.deliver));
      this.doneJob(p);
      return true;
    }
    if (job.kind !== 'collect') return false;
    const options = [...DEBT].sort(() => this.rnd() - 0.5).map((o) => ({ type: 'debt', ...o }));
    this.converse(p, n, { chat: true, goal: 'collect', options: [...options, { type: 'bye', text: 'Never mind.' }] }, this.of(ERRANDS.collect));
    return true;
  },
  collect(p, n, o) {
    this.endTalk(p);
    if (o.type === 'bye') return;
    if (o.best.includes(n.mood)) return this.paysUp(p, n);
    this.say(n, this.of(ERRANDS.wont));
    this.note(p, 'You\'ll have to make them. A gun, a taser or handcuffs usually helps');
    this.flee(n, p);
  },
  paysUp(p, n) {
    this.say(n, this.of(ERRANDS.pay));
    this.doneJob(p);
  },
  // You did something to somebody. Was it what Agnes asked for?
  jobHit(p, n, how) {
    const { job } = p;
    if (p.kind !== 'player' || !job || job.id !== n.id) return;
    if (how === 'dead') {
      if (job.kind === 'zap') this.dropJob(p, `I said a LESSON, not a funeral`);
      return; // for the other jobs, stepMob finds somebody else
    }
    if (job.kind === 'zap' && how === 'tase') { n.sayLater = { at: this.t + 1.2, text: this.of(ERRANDS.zapped) }; this.doneJob(p); }
    if (job.kind === 'collect') this.paysUp(p, n);
  },

  stepMob(dt) {
    this.stepBooms(dt);
    for (const p of this.players.values()) {
      const { job } = p;
      if (!job) continue;
      if (this.t > job.until) { this.dropJob(p, 'Too slow'); continue; }
      if (job.kind === 'deliver' && !p.jail && !p.inv.some((i) => i?.type === 'package') && ![...this.items.values()].some((i) => i.item.type === 'package')) { this.dropJob(p, 'The package is gone'); continue; }
      if (job.kind === 'car') {
        const car = p.car && p.seat === 0 && this.cars.get(p.car);
        if (!car || car.style !== job.style || dist(car, DROP) > DROP.r || speedOf(car) > 1) continue;
        for (const id of [...car.seats]) { const c = id && this.char(id); if (c?.kind === 'player') this.getOut(c, true); else if (c) this.quitDriving(c, car); }
        this.takeCar(car, p);
        this.doneJob(p);
        continue;
      }
      const n = this.npcs.get(job.id);
      if (n && !n.dead) continue;
      const other = this.mark(p, job.kind); // they're not coming back any time soon
      if (!other) continue;
      Object.assign(job, { id: other.id, who: other.name });
      this.note(p, `Change of plans. ${this.jobText(job)}`);
    }
  },

  // ---- Boomboxes --------------------------------------------------------------------------
  throwBoom(p, x, y, z, d) {
    const id = this.nextId++;
    this.booms.set(id, { id, by: p.id, x, y, z, vx: d[0] * BOOM.throw, vy: d[1] * BOOM.throw + 2.4, vz: d[2] * BOOM.throw, at: this.t + BOOM.fuse, spin: 0 });
    this.tell({ t: 'boombox', id, by: p.id, x: round(x), y: round(y), z: round(z) });
    this.hotStuff(p);
  },
  // Doing something with things you shouldn't have, in front of a cop
  hotStuff(p) { if (!p.wanted && this.copWatching(p, MOB.sight)) this.report(p, 1); },
  stepBooms(dt) {
    for (const b of this.booms.values()) {
      for (let left = dt; left > 1e-6; left -= TOSS) {
        const hard = toss(b, this.city.solids);
        if (hard > 2.5) this.tell({ t: 'clunk', x: round(b.x), y: round(b.y), z: round(b.z) });
      }
      if (this.t < b.at) continue;
      this.booms.delete(b.id);
      this.explode(b, this.players.get(b.by) || { id: 0, kind: 'boom', name: 'A boombox', x: b.x, z: b.z });
    }
  },
  // `size` is how big, compared to a boombox
  explode({ x, y, z }, by, size = 1) {
    const far = BOOM.radius * size;
    this.tell({ t: 'boom', x: round(x), y: round(y), z: round(z), size: round(size) });
    this.chain({ x, z }, size, by.id);
    let level = 1;
    for (const c of [...this.players.values(), ...this.npcs.values()]) {
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, c.y + 0.9 - y, dz), near = 1 - d / far;
      if (c.dead || near <= 0) continue;
      if (c.kind !== 'dale') this.hurt(c, BOOM.damage * near * (this.canWalk({ x, z }, c) ? 1 : 0.35), by);
      if (c.kind === 'dale') { this.say(c, 'You\'re paying for that.'); continue; }
      if (c.kind !== 'player') level = 2;
      const flat = Math.hypot(dx, dz) || 1, push = BOOM.push * near;
      if (!c.car && !c.shop) this.fling(c, (dx / flat) * push, 2 + push * 0.35, (dz / flat) * push, 1);
    }
    for (const car of this.cars.values()) {
      const dx = car.x - x, dz = car.z - z, d = Math.hypot(dx, dz) || 1, near = 1 - d / (far + 1);
      if (near <= 0) continue;
      car.hp = Math.max(0, car.hp - 90 * near);
      const them = this.driven(car), vx = (dx / d) * 9 * near, vz = (dz / d) * 9 * near, w = (this.luck() - 0.5) * 5 * near;
      if (them) this.send(them.id, { t: 'bump', id: 0, vx, vz, w });
      else { car.vx += vx; car.vz += vz; car.w += w; }
      if (car.ai) car.ai.dazed = this.t + 3;
    }
    for (const o of this.city.props) if (!this.downProps.has(o.id) && Math.hypot(o.x - x, o.z - z) < far * 0.6) this.knock(o.id, { vx: (o.x - x) * 2, vz: (o.z - z) * 2 });
    // Whatever's holding up the back of the jail, it isn't much
    if (!this.wallDown && Math.abs(x - (WEAK.x0 + WEAK.x1) / 2) < 5 && Math.abs(z - WEAK.z1) < 3.4) this.breakWall({ id: 0, vx: 0, vz: z > WEAK.z1 ? -6 : 6 }, by);
    this.scare(by, x, z);
    if (by.kind === 'player') this.crime(by, level, {});
  },
};
