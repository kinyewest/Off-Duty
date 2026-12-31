// Bilbottom's mushrooms, and the place they take you when you eat too many. See shared/otherside.js.
//
//   p.crossAt    when it's going to happen, or 0
//   p.away       where you really are, and what you had on you, while you're over there. null when you're here
//   goobers      everybody over there shares them: { id, kind, x, y, z, hp, ... }
import { PLAYER, TRIP } from '../shared/config.js';
import { groundHeight } from '../shared/city.js';
import { moveActor, raySphere, rayCity } from '../shared/physics.js';
import { GOOBERS, KINDS, OTHER, ballOf } from '../shared/otherside.js';
import { dist, round } from './util.js';

const GEAR = () => [{ type: 'blaster', ammo: 40 }, { type: 'shotgun', ammo: 4 }];

export const otherMethods = {
  setupOther() { this.goobers = new Map(); this.openedAt = 0; this.hatchAt = 0; this.mother = false; },
  tripping() { return [...this.players.values()].filter((p) => p.away); },
  tellTripping(m) { for (const p of this.tripping()) this.send(p.id, m); },

  // Another one goes down
  mushroom(p) {
    if (p.away || p.crossAt) return;
    if (p.high < TRIP.enough) return this.note(p, p.high < TRIP.enough / 2 ? 'The sidewalk is breathing. It\'s doing great' : 'You can hear the color green. One more and you\'re GONE');
    p.crossAt = this.t + TRIP.delay;
    this.note(p, 'Uh oh');
  },
  crossOver(p) {
    p.crossAt = 0;
    if (this.anchor(p) || this.leashOf(p) || p.heldBy || p.cuffing || p.talk || p.out || p.rest || this.handsCuffed(p) >= 2) return this.note(p, 'You almost left, but something is holding on to you');
    if (p.car) this.getOut(p, true);
    if (p.dead) return;
    const others = this.tripping(), { x, z, yaw, inv, sel, hp } = p;
    if (!others.length) this.goobers.clear();
    if (!others.length) Object.assign(this, { openedAt: this.t, hatchAt: this.t + TRIP.quiet, mother: false });
    if (p.rob) p.rob = null;
    p.away = { x, z, yaw, inv, sel, hp, until: this.t + TRIP.seconds, kills: 0 };
    const slots = inv.map(() => null), [a, b] = GEAR();
    slots[0] = a; slots[1] = b;
    Object.assign(p, { inv: slots, sel: 0, hp: PLAYER.hp, high: 0, trip: {}, owed: 0, sinking: 0, slowUntil: 0, reloading: 0, litUntil: 0, fireUntil: 0, fling: null, stun: 0, picking: null });
    const n = others.length;
    this.teleport(p, OTHER.x + (n % 2 ? 1.2 : 0) * (n > 1 ? -1 : 1), OTHER.z + (n > 1 ? 1.2 : 0), n * 1.6);
    this.sendInv(p);
    this.send(p.id, { t: 'cross' });
    for (const o of this.players.values()) if (o !== p) this.note(o, o.away ? `${p.name} is here too!` : `${p.name} ate too many mushrooms and left this dimension`);
  },
  // Back to where you really were. `died` is what got you, if something did
  snapBack(p, { died = '', quiet = false } = {}) {
    const { x, z, yaw, inv, sel, hp, kills } = p.away;
    p.away = null;
    Object.assign(p, { inv, sel, hp, reloading: 0, high: TRIP.after, trip: { shrooms: this.t + TRIP.glow }, fling: null, hurtAt: this.t });
    const at = p.jail ? { x, z } : this.standNear(x, z);
    this.teleport(p, at.x, at.z, yaw);
    this.sendInv(p);
    if (!this.tripping().length) this.goobers.clear();
    const old = this.records.goobers, best = kills > (old?.kills || 0);
    if (best) { this.records.goobers = { name: p.name, kills }; this.tell({ t: 'board', records: this.records }); }
    if (quiet) return;
    p.stun = this.t + 1.5;
    this.send(p.id, { t: 'back2', kills, text: `${died ? `${died} got you.` : 'The mushrooms wore off.'} You popped ${kills} goober${kills === 1 ? '' : 's'}.${best ? ' That\'s a record!' : old ? ` The record is ${old.kills}, by ${old.name}.` : ''}` });
  },
  endTrips() { for (const p of this.players.values()) { p.crossAt = 0; if (p.away) this.snapBack(p, { quiet: true }); } },

  hurtAway(p, n, by) {
    if (!p.away) return;
    p.hp -= n;
    p.hurtAt = this.t;
    if (p.hp <= 0) return this.snapBack(p, { died: GOOBERS[by.kind].name });
    this.send(p.id, { t: 'hurt', from: [round(by.x), round(by.z)] });
  },

  // ---- Goobers --------------------------------------------------------------------------
  stepOther(dt) {
    for (const p of this.players.values()) {
      if (p.crossAt && this.t > p.crossAt) { if (p.dead) p.crossAt = 0; else this.crossOver(p); }
      if (p.away && this.t > p.away.until) this.snapBack(p);
    }
    const here = this.tripping();
    if (!here.length) return;
    const age = this.t - this.openedAt, k = Math.min(1, age / TRIP.seconds);
    if (!this.mother && age > TRIP.mother && this.hatch('mother')) { // she doesn't wait for a free spot
      this.mother = true;
      this.tellTripping({ t: 'note', text: 'MOTHER GOOBER is here, and she counted her eggs' });
    }
    if (this.t > this.hatchAt && this.goobers.size < TRIP.most + (here.length - 1) * 8) {
      this.hatchAt = this.t + (TRIP.hatch[0] + (TRIP.hatch[1] - TRIP.hatch[0]) * k) / (1 + (here.length - 1) * 0.6);
      const roll = this.tide();
      this.hatch(age > 35 && roll < 0.16 ? 'chonk' : age > 15 && roll < 0.42 ? 'zippy' : 'goober');
    }
    for (const g of this.goobers.values()) this.stepGoober(g, here, dt);
  },
  // Somewhere along the edge, and not in your face
  hatch(kind) {
    const here = this.tripping(), h = OTHER.half - 2.5;
    for (let i = 0; i < 30; i++) {
      const a = this.tide() * 2 * h - h, side = Math.floor(this.tide() * 4), [dx, dz] = [[a, -h], [a, h], [-h, a], [h, a]][side], x = OTHER.x + dx, z = OTHER.z + dz;
      if (!this.canStand(x, z) || here.some((p) => Math.hypot(p.x - x, p.z - z) < 11)) continue;
      const g = { id: this.nextId++, kind, x, y: groundHeight(x, z), z, yaw: 0, vx: 0, vy: 0, vz: 0, grounded: true, hp: GOOBERS[kind].hp, biteAt: 0, close: false, lean: this.tide() < 0.5 ? 1 : -1, hopAt: 0, history: [] };
      this.goobers.set(g.id, g);
      return g;
    }
    return null;
  },
  stepGoober(g, here, dt) {
    const s = GOOBERS[g.kind], p = here.filter((o) => o.away).sort((a, b) => dist(a, g) - dist(b, g))[0];
    if (!p) return;
    const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 1, reach = 0.75 + s.size * 0.45, close = d < reach && Math.abs(p.y - g.y) < 1.1 + s.size * 0.6;
    g.yaw = Math.atan2(-dx, -dz);
    if (close) {
      if (!g.close) g.biteAt = Math.max(g.biteAt, this.t + 0.3); // you get a moment to back off
      else if (this.t > g.biteAt) { g.biteAt = this.t + 0.95; this.tellTripping({ t: 'chomp', id: g.id, x: round(g.x), z: round(g.z) }); this.hurtAway(p, s.bite, g); }
    }
    g.close = close;
    let vx = close ? 0 : (dx / d) * s.speed, vz = close ? 0 : (dz / d) * s.speed;
    if (this.t < g.aroundUntil) { [vx, vz] = [vx * 0.25 - vz * g.lean, vz * 0.25 + vx * g.lean]; } // walk around whatever's in the way
    for (const o of this.goobers.values()) { // some personal space
      if (o === g) continue;
      const ox = g.x - o.x, oz = g.z - o.z, l = Math.hypot(ox, oz), want = (s.size + GOOBERS[o.kind].size) * 0.42;
      if (l < want && l > 0.01) { vx += (ox / l) * 3; vz += (oz / l) * 3; }
    }
    Object.assign(g, { vx, vz });
    if (g.grounded && this.t > g.hopAt && !close) { g.hopAt = this.t + 0.5 + this.tide() * 2; g.vy = 2.6 + this.tide() * 1.6; g.grounded = false; }
    const { x, z } = g;
    moveActor(g, dt, this.city.solids, 0.9 * s.size);
    if (!close && Math.hypot(g.x - x, g.z - z) < Math.hypot(vx, vz) * dt * 0.35) { if (!(this.t < g.aroundUntil)) g.lean = this.tide() < 0.5 ? 1 : -1; g.aroundUntil = this.t + 0.7; }
    g.history.push({ t: this.t, x: g.x, y: g.y, z: g.z });
    if (g.history.length > 14) g.history.shift();
  },

  // A shot over there only hits goobers. Your friends are safe, more or less.
  shootOther(by, weapon, gun, ox, oy, oz, [dx, dy, dz], when) {
    let reach = rayCity(ox, oy, oz, dx, dy, dz, gun.range, this.city.solids), hit = null;
    for (const g of this.goobers.values()) {
      const at = ballOf({ ...this.pastPosition(g, when), kind: g.kind }), l = raySphere(ox, oy, oz, dx, dy, dz, at.x, at.y, at.z, at.r);
      if (l < reach) { reach = l; hit = g; }
    }
    const to = [ox + dx * reach, oy + dy * reach, oz + dz * reach].map(round);
    this.tellTripping({ t: 'shot', by: by.id, w: weapon, to, hit: hit?.id || 0, goob: true, head: false, wall: !hit && reach < gun.range - 0.01 });
    if (!hit) return null;
    hit.hp -= gun.body;
    if (hit.hp > 0 || !this.goobers.delete(hit.id)) return null;
    by.away.kills++;
    this.tellTripping({ t: 'splat', x: round(hit.x), y: round(hit.y), z: round(hit.z), kind: hit.kind, by: by.id });
    return null;
  },
  gooberCards() { return [...this.goobers.values()].map((g) => [g.id, round(g.x), round(g.y), round(g.z), round(g.yaw), KINDS.indexOf(g.kind), round(g.hp / GOOBERS[g.kind].hp), g.close ? 1 : 0]); },
};
