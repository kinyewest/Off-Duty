// What there is to do at Dale's: pool, darts, and using either of those on people.
//
// Pool: everybody at the table takes turns, and you keep going while you're sinking balls. The black one goes last.
// We work out the whole shot right away and send how it was hit. The game windows play the same shot (shared/pool.js).
import { CUE, PLAYER } from '../shared/config.js';
import { BAR } from '../shared/city.js';
import { rayCity, rayPerson } from '../shared/physics.js';
import { BLACK, HEAD, POOL, freeSpot, playOut, rackUp, strike } from '../shared/pool.js';
import { BOARD, DART, dartAt, dartScore, throwFrom } from '../shared/darts.js';
import { dist, isNum, round } from './util.js';

const TURN = 35; // seconds to take your shot when somebody else is waiting
const inTheBar = (c) => c.x > BAR.x0 && c.x < BAR.x1 && c.z > BAR.z0 && c.z < BAR.z1;
const flatten = (balls) => balls.flatMap((b) => (b.in ? [-1, -1] : [b.x, b.z]));

export const barMethods = {
  setupBar() {
    this.pool = { balls: rackUp(), who: [], turn: 0, score: {}, shots: 0, sunk: 0, rollUntil: 0, down: null, over: 0, since: 0 };
    this.darts = new Map(); // in the air right now
    this.booms = new Map(); // see mob.js
    this.records = { darts: null, pool: null, goobers: null }; // { name, points } and { name, shots }
  },

  // ---- Pool -----------------------------------------------------------------------------
  // What everybody needs to draw the table. `shot` is [x, z, power], for a ball that's just been hit.
  poolCard(shot = 0, balls = this.pool.balls) {
    const g = this.pool;
    return { t: 'pool', balls: flatten(balls), shot, turn: g.who[g.turn] || 0, who: g.who.map((id) => [id, this.players.get(id)?.name || '', g.score[id] || 0]), shots: g.shots, over: !!g.over };
  },
  freshRack() {
    Object.assign(this.pool, { balls: rackUp(), score: {}, shots: 0, sunk: 0, down: null, over: 0, since: this.t });
    this.tell(this.poolCard());
    this.tell({ t: 'rack' });
  },
  joinPool(p) {
    const g = this.pool;
    if (p.pool) return this.leavePool(p);
    if (this.chased(p)) return this.note(p, 'Maybe lose the cops first');
    if (this.handsCuffed(p) || this.leashOf(p)) return this.note(p, 'You need both hands for that');
    if (p.lost) return this.note(p, 'It takes two hands. You\'ve got one');
    if (!g.who.length && (g.over || (g.shots && this.t - g.since > 45))) this.freshRack();
    if (!g.who.length) g.turn = 0;
    p.pool = true;
    p.reloading = 0;
    g.who.push(p.id);
    g.since = this.t;
    this.tell(this.poolCard());
    if (g.who.length === 1 && !g.shots) this.note(p, 'Sink all the colors. The black one goes LAST');
    else for (const id of g.who) if (id !== p.id) this.note(this.players.get(id), `${p.name} wants to play`);
  },
  leavePool(p) {
    const g = this.pool, at = g.who.indexOf(p.id);
    p.pool = false;
    if (at < 0) return;
    g.who.splice(at, 1);
    if (g.turn > at) g.turn--;
    if (g.turn >= g.who.length) g.turn = 0;
    g.since = this.t;
    this.tell(this.poolCard());
  },
  poolShot(p, m) {
    const g = this.pool;
    if (!p.pool || g.who[g.turn] !== p.id || g.down || g.over || this.t < g.rollUntil || ![m.x, m.z, m.power].every(isNum) || Math.hypot(m.x, m.z) < 0.1) return;
    let { x, z } = m;
    // A few beers in, the ball doesn't always go where the stick was pointing
    const [dx, , dz] = this.shaky(p, [x / Math.hypot(x, z), 0, z / Math.hypot(x, z)]);
    [x, z] = [dx, dz].map((n) => Math.round(n * 1e4) / 1e4);
    const power = Math.round(Math.max(0, Math.min(1, m.power)) * 1000) / 1000;
    const before = g.balls.map((b) => ({ ...b }));
    strike(g.balls, x, z, power);
    const { seconds, down } = playOut(g.balls);
    g.shots++;
    this.tell({ ...this.poolCard([x, z, power], before), by: p.id });
    Object.assign(g, { rollUntil: this.t + seconds + 0.35, down, shooter: p.id });
  },
  // The balls have stopped. What happened?
  settlePool() {
    const g = this.pool, { down } = g, p = this.players.get(g.shooter), names = () => g.who.map((id) => this.players.get(id)).filter(Boolean);
    g.down = null;
    g.since = this.t;
    const white = down.includes(0), colors = down.filter((i) => i && i !== BLACK).length;
    if (white) Object.assign(g.balls[0], freeSpot(g.balls, HEAD), { in: false });
    if (p) g.score[p.id] = (g.score[p.id] || 0) + colors;
    g.sunk += colors;
    const told = (text) => { for (const o of names()) this.note(o, text); };
    if (down.includes(BLACK)) {
      g.over = this.t + 4;
      if (g.sunk < BLACK - 1 || white) {
        told(`${p?.name || 'Somebody'} sank the black one ${white ? 'and the white one. That\'s a loss' : 'too early. That\'s a loss'}`);
      } else if (g.who.length > 1) {
        if (p) g.score[p.id]++;
        const best = names().sort((a, b) => (g.score[b.id] || 0) - (g.score[a.id] || 0))[0];
        told(`${best.name} wins with ${g.score[best.id] || 0} balls! Dale puts a beer in front of them`);
        this.handOver(best, { type: 'beer' });
        this.tell({ t: 'won', id: best.id });
      } else if (p) {
        const { shots } = g, old = this.records.pool, record = !old || shots < old.shots;
        if (record) this.records.pool = { name: p.name, shots };
        this.note(p, `Table cleared in ${shots} shots${record ? `. ${old ? 'That\'s a new record!' : 'Dale writes it on the wall'} Have a beer` : `. The record is ${old.shots}, by ${old.name}`}`);
        if (record) { this.handOver(p, { type: 'beer' }); this.tell({ t: 'board', records: this.records }); }
        this.tell({ t: 'won', id: p.id });
      }
      return this.tell(this.poolCard());
    }
    if (white) told(`${p?.name || 'Somebody'} sank the white one`);
    if (g.who.length && g.who[g.turn] === g.shooter && (white || !colors)) g.turn = (g.turn + 1) % g.who.length;
    this.tell(this.poolCard());
  },

  // ---- Darts -----------------------------------------------------------------------------
  // Three at a time, out of the cup next to the board
  takeDarts(p) {
    const mine = p.inv.find((i) => i?.type === 'darts');
    if (mine) mine.n = 3;
    else if (!this.handOver(p, { type: 'darts', n: 3 })) return;
    p.round = { n: 0, sum: 0 };
    this.sendInv(p);
    this.tell({ t: 'clear', by: p.id }); // their old ones come off the board
    const { darts } = this.records;
    this.note(p, `Three darts. ${darts ? `The record is ${darts.points}, by ${darts.name}` : 'Nobody has a record yet'}`);
  },
  throwDart(p, it, x, y, z, d) {
    const f = throwFrom(x, y, z, d).map((n) => Math.round(n * 1000) / 1000), id = this.nextId++;
    this.darts.set(id, { id, by: p.id, f, t: 0, far: p.x < BOARD.line + 0.3 });
    if (--it.n <= 0) this.usedUp(p); else this.sendInv(p);
    this.tell({ t: 'dart', id, by: p.id, f });
  },
  stepDarts(dt) {
    for (const k of this.darts.values()) {
      const p = this.players.get(k.by);
      for (let i = 0; i < 3 && this.darts.has(k.id); i++) {
        const a = dartAt(k.f, k.t), b = dartAt(k.f, k.t += dt / 3), d = b.map((v, j) => v - a[j]), l = Math.hypot(...d) || 1, [dx, dy, dz] = d.map((v) => v / l);
        const land = (t, more) => { this.darts.delete(k.id); this.tell({ t: 'stuck', id: k.id, by: k.by, at: [a[0] + dx * t, a[1] + dy * t, a[2] + dz * t].map((n) => Math.round(n * 1000) / 1000), d: [dx, dy, dz].map(round), ...more }); };
        const wall = rayCity(...a, dx, dy, dz, l + 0.5, this.city.solids);
        let reach = Math.min(wall, l), hit = null, head = false;
        for (const c of [...this.players.values(), ...this.npcs.values()]) {
          if (c.id === k.by || c.dead || Math.abs(c.x - a[0]) > 2 || Math.abs(c.z - a[2]) > 2) continue;
          const r = rayPerson(...a, dx, dy, dz, { x: c.x, y: c.y, z: c.z, crouch: c.crouch || c.sits }, c.stun > this.t || this.pose(c) === 'sleep');
          if (r && r.t < reach) { reach = r.t; hit = c; head = r.head; }
        }
        if (hit) {
          land(reach, { who: hit.id });
          if (!p) break;
          if (hit.kind === 'dale') this.say(hit, 'Everything except ME. I said that.');
          else {
            this.hurt(hit, head ? DART.head : DART.damage, p);
            if (hit.kind !== 'player') this.crime(p, 1, hit);
          }
          break;
        }
        const cross = dx > 0 ? (BOARD.x - a[0]) / dx : Infinity, up = a[1] + dy * cross - BOARD.y, right = a[2] + dz * cross - BOARD.z;
        if (cross >= 0 && cross <= reach + 0.12 && Math.hypot(up, right) < BOARD.rim) {
          const score = dartScore(up, right);
          land(cross, { text: k.far || !score.points ? score.text : 'Too close. Doesn\'t count' });
          if (p) this.scoreDart(p, k.far ? score.points : 0);
        } else if (wall <= l || dartAt(k.f, k.t)[1] < 0.02) { land(Math.min(wall, l)); if (p) this.scoreDart(p, 0); }
        else if (k.t > DART.longest) this.darts.delete(k.id);
      }
    }
  },
  scoreDart(p, points) {
    const r = p.round;
    if (!r || !inTheBar(p)) return;
    r.sum += points;
    if (++r.n < 3) return;
    p.round = null;
    const old = this.records.darts, record = r.sum > (old?.points || 0);
    if (record) { this.records.darts = { name: p.name, points: r.sum }; this.tell({ t: 'board', records: this.records }); this.tell({ t: 'won', id: p.id }); }
    for (const o of this.players.values()) {
      if (o === p) this.note(p, `${r.sum} points${record ? `. ${old ? 'NEW RECORD!' : 'Dale writes it on the wall'}` : r.sum ? '' : '. Ouch'}`);
      else if (inTheBar(o)) this.note(o, `${p.name} got ${r.sum} with three darts`);
    }
  },

  // ---- The pool cue ------------------------------------------------------------------------
  takeCue(p) {
    const at = p.inv.findIndex((i) => i?.type === 'cue');
    if (at < 0) { if (this.handOver(p, { type: 'cue', hits: 0 })) this.note(p, 'It\'s for playing pool. Technically'); return; }
    this.usedUp(p, at);
    this.note(p, 'You put the cue back. Dale nods');
  },
  swingCue(p, it, x, y, z, d) {
    const flat = Math.hypot(d[0], d[2]) || 1, fx = d[0] / flat, fz = d[2] / flat;
    let hit = null, near = CUE.reach;
    for (const c of [...this.players.values(), ...this.npcs.values()]) {
      const l = dist(c, p);
      if (c === p || c.dead || c.car || l > near || Math.abs(c.y - p.y) > 1.3 || ((c.x - p.x) * fx + (c.z - p.z) * fz) / (l || 1) < 0.55 || !this.canWalk(p, c)) continue;
      near = l; hit = c;
    }
    this.tell({ t: 'swing', id: p.id, hit: hit?.id || 0 });
    if (!hit) return;
    if (hit.kind === 'dale') return this.say(hit, 'Put that back where you found it.');
    this.hurt(hit, CUE.damage, p);
    if (!hit.dead) {
      if (hit.kind === 'player') this.fling(hit, fx * 4, 2, fz * 4, 0.5);
      else hit.stun = Math.max(hit.stun, this.t + 0.7);
    } else if (!hit.car) this.fling(hit, fx * 4, 2.5, fz * 4, 0);
    if (hit.kind !== 'player') this.crime(p, hit.dead ? 2 : 1, hit);
    it.hits = (it.hits || 0) + 1;
    if (it.hits < CUE.snaps) return;
    this.usedUp(p);
    this.tell({ t: 'broke', id: p.id });
    this.note(p, 'Your pool cue broke. That was a good one');
  },

  // ---- One tick --------------------------------------------------------------------------
  stepBar(dt) {
    const g = this.pool;
    this.stepDarts(dt);
    for (const id of [...g.who]) {
      const p = this.players.get(id);
      if (!p) { g.who = g.who.filter((o) => o !== id); continue; }
      if (p.dead || p.stun > this.t || p.talk || p.car || p.heldBy || p.jail || p.rest || Math.hypot(p.x - POOL.x, p.z - POOL.z) > POOL.reach + 0.6) this.leavePool(p);
    }
    if (g.down && this.t > g.rollUntil) this.settlePool();
    if (g.over && this.t > g.over) this.freshRack();
    if (g.who.length > 1 && !g.down && !g.over && this.t - g.since > TURN) {
      this.note(this.players.get(g.who[g.turn]), 'Too slow. Next!');
      g.turn = (g.turn + 1) % g.who.length;
      g.since = this.t;
      this.tell(this.poolCard());
    }
  },
  // Throwing or swinging what's in your hand
  hurl(p, it, d) {
    if (p.fireAt > this.t + 0.03) return;
    p.fireAt = this.t + (it.type === 'cue' ? CUE.cooldown : it.type === 'darts' ? DART.cooldown : 0.6);
    const x = p.x, y = p.y + (p.crouch ? PLAYER.crouchEye : PLAYER.eye), z = p.z, to = this.shaky(p, d);
    if (it.type === 'cue') return this.swingCue(p, it, x, y, z, d);
    if (it.type === 'darts') return this.throwDart(p, it, x, y, z, to);
    this.usedUp(p);
    this.throwBoom(p, x + to[0] * 0.4, y - 0.15, z + to[2] * 0.4, to);
  },
};
