// Talking to each other. Everybody's voice goes through the host, and the host only passes it on to people who can
// hear it: whoever is close by, and everybody with a walkie-talkie when somebody talks into theirs.
//
//   p.mic   0 quiet, 1 talking, 2 talking into a walkie-talkie
//
// server/host.js passes on the sound itself. In here it's only about who gets it.
import { VOICE } from '../shared/config.js';
import { lairAt } from '../shared/town.js';
import { dist } from './util.js';

const hasWalkie = (p) => p.inv.some((i) => i?.type === 'walkie');

export const voiceMethods = {
  // Are they holding their walkie-talkie up to their mouth? That takes a hand, and it has to do what you want.
  onAir(p) { return p.mic === 2 && hasWalkie(p) && !p.dead && !p.heldBy && p.stun <= this.t && this.handsCuffed(p) < 2; },

  // Who hears them right now, as [player id, VOICE.near or VOICE.radio or both]
  hearers(id) {
    const p = this.players.get(id), out = [];
    if (!p?.mic || p.dead || p.out) return out;
    const air = this.onAir(p), room = lairAt(p.x, p.z);
    for (const o of this.players.values()) {
      if (o === p) continue;
      const how = (dist(o, p) < VOICE.reach && lairAt(o.x, o.z) === room ? VOICE.near : 0) | (air && hasWalkie(o) ? VOICE.radio : 0);
      if (how) out.push([o.id, how]);
    }
    return out;
  },
};
