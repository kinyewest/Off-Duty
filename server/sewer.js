// Going down into the sewer, what washes up there, and buckets full of gunk.
//
// A bucket is { type: 'bucket', gunk: 0 or 1 }. One bucket is good for everybody in front of you.
import { GUNK } from '../shared/config.js';
import { groundHeight, seededRandom } from '../shared/city.js';
import { STASHES, inGunk, inSewer, manhole } from '../shared/sewer.js';
import { SHOUTS } from './people.js';
import { dist } from './util.js';

export const sewerMethods = {
  // A town without people in it doesn't throw anything away. The sewer has its own dice, so the rest of the town rolls the same.
  setupSewer(people, seed) {
    this.tide = seededRandom((seed ^ 0x51c0f3a7) >>> 0);
    this.flushed = people;
    this.washUp();
  },
  // Every night there's something new in the dry corners
  washUp() {
    for (const [id, i] of this.items) if (inSewer(i.x, i.z)) this.items.delete(id);
    if (this.flushed) for (const { x, z } of STASHES) {
      const type = GUNK.finds[Math.floor(this.tide() * GUNK.finds.length)], [lo, hi] = GUNK.cash;
      const item = type === 'cash' ? { type, amount: Math.round(lo + this.tide() * (hi - lo)) } : this.makeItem(type);
      this.placeItem(item, x + (this.tide() - 0.5) * 2, groundHeight(x, z) + 0.1, z + (this.tide() - 0.5) * 2);
    }
  },

  climb(p, s) {
    if (p.car || p.rest || p.stun > this.t || p.talk || p.heldBy) return;
    if (this.anchor(p) || this.leashOf(p)) return this.note(p, 'Not while you\'re cuffed to something');
    const h = manhole(s.to), down = s.kind === 'manhole';
    const at = down ? h.stand : { ...this.standNear(h.x, h.z), yaw: p.yaw };
    this.teleport(p, at.x, at.z, at.yaw);
    this.send(p.id, { t: 'sewer', down, name: h.name });
    this.tell({ t: 'lid', x: h.x, z: h.z });
    if (down) return;
    const near = [...this.npcs.values()].find((n) => !n.dead && !n.car && n.stun <= this.t && dist(n, p) < 8);
    if (near) this.say(near, this.of(SHOUTS.smell));
  },

  // ---- Buckets --------------------------------------------------------------------------
  // Is there gunk right in front of you, or are you standing in it?
  byGunk(p) {
    for (let d = 0; d <= GUNK.scoop; d += 0.3) if (inGunk(p.x - Math.sin(p.yaw) * d, p.z - Math.cos(p.yaw) * d)) return true;
    return false;
  },
  scoop(p) {
    const it = this.held(p);
    if (it?.type !== 'bucket') return this.note(p, p.inv.some((i) => i?.type === 'bucket') ? 'Not with your bare hands. Hold your bucket' : 'You\'d need a bucket. TIPSY MART has them');
    if (it.gunk) return this.note(p, 'Your bucket is full. Go find somebody who deserves it');
    if (!this.byGunk(p)) return this.note(p, 'It\'s empty. There\'s plenty to fill it with in the sewer');
    it.gunk = 1;
    this.sendInv(p);
    this.tell({ t: 'scoop', id: p.id, x: p.x, z: p.z });
  },
  bucket(p, it) {
    if (!it.gunk) return this.scoop(p);
    if (p.car) return this.note(p, 'Not in the car. You\'d have to live with it');
    it.gunk = 0;
    this.sendInv(p);
    this.tell({ t: 'dump', id: p.id, x: p.x - Math.sin(p.yaw) * 1.8, z: p.z - Math.cos(p.yaw) * 1.8 });
    const hit = this.inFront(p, GUNK.reach, GUNK.wide);
    for (const c of hit) this.pukedOn(p, c, true);
    if (hit.length > 2) this.note(p, `${hit.length} people with one bucket. Beautiful`);
    if (hit.length) return;
    const near = [...this.npcs.values()].find((n) => !n.dead && !n.car && n.stun <= this.t && dist(n, p) < 7);
    if (near) this.say(near, this.of(SHOUTS.gross));
  },
  // Everybody on foot in front of somebody, with nothing in between
  inFront(p, reach, wide) {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    return [...this.players.values(), ...this.npcs.values()].filter((c) => {
      if (c === p || c.dead || c.car) return false;
      const d = dist(c, p);
      return d <= reach && Math.abs(c.y - p.y) <= 1.5 && (d <= 0.5 || ((c.x - p.x) * fx + (c.z - p.z) * fz) / d >= wide) && this.sees(p, 1.5, c, c.crouch ? 0.7 : 1.2);
    });
  },
};
