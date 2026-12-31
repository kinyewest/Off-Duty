// Getting caught, talking your way out of it, and the holding cell.
import { INVENTORY, ITEMS, JAIL, TALK, CUFFS, PLAYER, WANTED, MONEY, bribePrice } from '../shared/config.js';
import { SHOPS } from '../shared/shops.js';
import { CELL, CELL_SPOTS, POLICE_DOOR, setCellDoor, inCell } from '../shared/city.js';
import { COP_TYPES, TALK_LINES, CAR_LINES, BRIBE_LINES } from './people.js';
import { SOBER } from './buzz.js';
import { CHAT } from './smalltalk.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const jailMethods = {
  note(p, text) { this.send(p.id, { t: 'note', text }); },

  // ---- Talking ------------------------------------------------------------------------
  // A cop has you by the collar. You get a chance to talk, unless you broke out of jail.
  confront(p, cop) {
    if (p.car) { this.getOut(p, true); this.say(cop, this.of(CAR_LINES.out)); }
    if (p.wanted >= 3) return this.bust(p, cop);
    p.stun = p.out = 0;
    for (const n of this.npcs.values()) if (n.target === p.id) Object.assign(n, { target: null, grab: 0, state: 'walk', path: null, waitUntil: this.t + 2 });
    const need = Math.min(3, (p.wanted >= 2 ? 3 : 2) + (p.ran ? 1 : 0));
    const lines = this.isMorning() && p.wanted < 2 ? TALK_LINES.early : TALK_LINES.caught[Math.min(2, p.wanted) - 1];
    this.startTalk(p, cop, 'arrest', need, `${this.of(lines)} ${COP_TYPES[cop.type].hint}`);
  },

  startTalk(p, cop, goal, need, text) {
    if (p.talk) this.endTalk(p);
    if (p.cuffing) this.endCuffing(p);
    if (p.pool) this.leavePool(p);
    this.getUp(p);
    p.reloading = 0;
    p.talk = { npc: cop.id, goal, need, score: 0, round: 0, used: [], options: [], until: 0 };
    cop.talkWith = p.id;
    this.ask(p, text);
  },

  ask(p, text) {
    const k = p.talk, cop = this.npcs.get(k.npc);
    const line = (type) => ({ type, text: this.of(TALK_LINES.say[type]).replace('$N', `$${this.bribe(p)}`) });
    if (k.goal === 'cell') {
      k.options = [...(p.cash >= TALK.bigBribe ? [{ type: 'pay', text: `Here's $${TALK.bigBribe}. Open the door.` }] : []), { type: 'out', text: 'Come on, let me out of here.' }, { type: 'clip', text: 'Got a paperclip I could borrow?' }, { type: 'bye', text: 'Never mind.' }];
    } else {
      const types = ['bribe', 'friend', 'guilt', 'excuse'].filter((t) => !k.used.includes(t) && (t !== 'bribe' || this.canBribe(p)));
      k.options = types.sort(() => this.rnd() - 0.5).slice(0, 3).map(line);
      // Always leave the line this cop falls for on the table.
      const best = COP_TYPES[cop.type].best;
      if (types.includes(best) && !k.options.some((o) => o.type === best)) k.options[0] = line(best);
      // Donuts work on all of them.
      if (this.hasDonuts(p) && !k.used.includes('donut')) {
        if (k.options.length > 2) k.options.splice(k.options.findIndex((o) => o.type !== best), 1);
        k.options.unshift(line('donut'));
      }
      k.options.push(k.goal === 'arrest' ? { type: 'run', text: 'Shove them and run' } : { type: 'bye', text: 'Forget it.' });
    }
    k.until = this.t + TALK.seconds;
    this.send(p.id, { t: 'talk', id: cop.id, name: cop.name, text, options: k.options.map((o) => o.text), seconds: TALK.seconds });
  },

  // It costs more if you're already locked up
  bribe(p) { return p.jail ? TALK.bigBribe : bribePrice(Math.max(1, p.wanted)); },
  // Walk up to any cop and slip them some cash. If they're after you, everybody calls it off. If they're not, that one
  // won't see what you do next.
  payOff(p, n) {
    const price = bribePrice(p.wanted), chased = p.wanted > 0;
    if (!chased && this.paidOff(n, p)) return this.say(n, this.of(BRIBE_LINES.again));
    if (p.cash < price) {
      this.say(n, this.of(BRIBE_LINES.broke));
      return this.note(p, `${n.name} wants $${price}. You have $${p.cash}`);
    }
    p.cash -= price;
    this.sendInv(p);
    if (chased) this.settle(p);
    n.paid.set(p.id, this.t + TALK.blind);
    this.say(n, this.of(chased ? BRIBE_LINES.took : BRIBE_LINES.away));
    this.note(p, chased ? `${n.name} called it off. Nobody's looking for you` : `${n.name} won't notice a thing for the next ${TALK.blind / 60} minutes`);
  },
  paidOff(n, p) { return n.paid.get(p.id) > this.t; },
  canBribe(p) { return p.cash >= this.bribe(p); },
  hasDonuts(p) { return p.inv.some((i) => i?.type === 'donuts'); },

  answer(p, i) {
    const k = p.talk, o = k && Number.isInteger(i) && k.options[i], cop = k && this.npcs.get(k.npc);
    if (!o || !cop) return;
    if (k.chat) return this.chatAnswer(p, cop, o); // that's not a cop at all
    const type = COP_TYPES[cop.type];
    if (o.type === 'bye') return this.endTalk(p);
    if (o.type === 'run') {
      this.endTalk(p);
      p.ran = true;
      cop.waitUntil = this.t + TALK.shoveTime;
      cop.dazed = this.t + TALK.shoveTime;
      this.spotted(p);
      return this.say(cop, 'HEY!');
    }
    if (o.type === 'out' || o.type === 'clip') {
      k.goal = o.type;
      k.need = o.type === 'out' ? 3 : 1;
      return this.ask(p, `${o.type === 'out' ? 'You know I can\'t do that.' : 'A paperclip. In a jail cell. Why?'} ${type.hint}`);
    }
    if (o.type === 'bribe' || o.type === 'pay') {
      if (!this.canBribe(p)) return;
      p.cash -= this.bribe(p);
      this.sendInv(p);
      if (k.goal === 'arrest') cop.paid.set(p.id, this.t + TALK.blind);
      if (o.type === 'pay') { k.goal = 'out'; return this.wonTalk(p, cop); }
    }
    if (o.type === 'donut') {
      if (!this.hasDonuts(p)) return;
      p.inv[p.inv.findIndex((i) => i?.type === 'donuts')] = null;
      this.sendInv(p);
    }
    k.used.push(o.type);
    k.round++;
    const points = type.likes[o.type] ?? 2;
    k.score += points;
    const reply = this.of(o.type === 'donut' ? TALK_LINES.donut : points >= 2 ? TALK_LINES.great : points === 1 ? TALK_LINES.okay : TALK_LINES.bad);
    if (k.score >= k.need) return this.wonTalk(p, cop);
    if (k.round >= 2) return this.lostTalk(p, cop);
    this.ask(p, reply);
  },

  wonTalk(p, cop) {
    const { goal } = p.talk;
    this.endTalk(p);
    this.say(cop, this.of(TALK_LINES.won[goal]));
    if (goal === 'arrest') { this.settle(p); this.note(p, `${cop.name} let you go`); }
    if (goal === 'out') {
      p.jail = null;
      p.cleared = true;
      this.openCell();
      this.note(p, 'You\'re free to go. Your stuff is in the evidence locker.');
    }
    if (goal === 'clip' && this.give(p, { type: 'paperclip' })) this.note(p, 'Got a paperclip. Try the cell door.');
  },

  lostTalk(p, cop) {
    const { goal } = p.talk;
    this.endTalk(p);
    if (goal === 'arrest') return this.bust(p, cop);
    this.say(cop, this.of(TALK_LINES.lost));
    p.noTalkUntil = this.t + TALK.retry;
  },

  endTalk(p) {
    const cop = p.talk && this.npcs.get(p.talk.npc);
    if (cop) cop.talkWith = 0;
    p.talk = null;
    this.send(p.id, { t: 'talkEnd' });
  },

  // Clean slate: not wanted, and nobody is about to report you.
  settle(p) {
    Object.assign(p, { wanted: 0, wantedUntil: 0, seenAt: -99, ran: false });
    for (const n of this.npcs.values()) {
      if (n.report?.id === p.id) n.report = null;
      if (n.target === p.id) Object.assign(n, { target: null, grab: 0, state: 'walk', path: null, waitUntil: this.t + 1.5 });
    }
  },

  give(p, item) {
    const slot = p.inv.findIndex((i) => !i);
    if (slot < 0) { this.note(p, 'Your pockets are full'); return false; }
    p.inv[slot] = item;
    this.sendInv(p);
    return true;
  },

  // ---- The cell -----------------------------------------------------------------------
  // `quiet` leaves out the announcement, for when you get caught between days
  bust(p, cop, quiet = false) {
    this.fixWall(true); // no walking straight back out
    this.getUp(p);
    if (p.talk) this.endTalk(p);
    if (p.cuffing) this.endCuffing(p);
    const k = this.cuffOf(p);
    if (k) this.removeCuffs(k);
    this.settle(p);
    // Everything on you goes in the evidence locker. What you shouldn't have had in the first place doesn't come back.
    const hot = p.inv.filter((i) => ITEMS[i?.type]?.hot);
    p.evidence = [...(p.evidence || []), ...p.inv.filter((i) => i && i.type !== 'paperclip' && !hot.includes(i))];
    // Nobody checks your prison wallet. If that's where your real wallet is, you keep your cash too.
    const hidden = p.stash?.type === 'wallet' && p.stash.owner === p.id;
    if (p.cash && !hidden) { p.evidence.push({ type: 'cash', amount: p.cash }); p.cash = 0; }
    p.inv = new Array(INVENTORY.hotbar + INVENTORY.bag).fill(null);
    if (p.pool) this.leavePool(p);
    if (hot.length) this.note(p, `They found the ${ITEMS[hot[0].type].name.toLowerCase()} on you. That's extra`);
    Object.assign(p, SOBER(), { drunk: p.drunk, jail: { until: this.t + JAIL.sentence + (hot.length ? JAIL.extra : 0) }, cleared: false, picking: null, stun: 0, reloading: 0, grab: 0, noTalkUntil: 0 });
    this.sendInv(p);
    const spot = CELL_SPOTS[[...this.players.keys()].indexOf(p.id) % CELL_SPOTS.length];
    this.teleport(p, spot.x, spot.z, 0);
    this.tell({ t: 'note', text: `${cop.name} locked up ${p.name}` });
    if (!quiet) this.send(p.id, { t: 'busted', by: cop.name });
    if (p.stash) this.note(p, `They didn't find the ${ITEMS[p.stash.type].name.toLowerCase()} in your prison wallet`);
  },

  openCell() {
    this.cellShutsAt = this.t + JAIL.doorOpen;
    if (this.cellOpen) return;
    this.cellOpen = true;
    setCellDoor(this.city, true);
    this.tell({ t: 'cell', open: true });
  },

  stepJail() {
    this.fixWall();
    if (this.cellOpen && this.t > this.cellShutsAt) {
      this.cellOpen = false;
      setCellDoor(this.city, false);
      this.tell({ t: 'cell', open: false });
    }
    for (const p of this.players.values()) {
      if (p.talk) {
        const cop = this.npcs.get(p.talk.npc);
        // A friend dealt with the cop, or you walked out of earshot.
        if (p.dead || !cop || cop.dead || cop.stun > this.t || cop.heldBy || dist(cop, p) > 5) this.endTalk(p);
        else if (this.t > p.talk.until) {
          if (p.talk.goal === 'arrest') this.lostTalk(p, cop); // saying nothing is an answer too
          else { if (p.talk.chat) this.say(cop, this.of(CHAT.silent)); this.endTalk(p); }
        }
      }
      if (!p.jail || p.dead || p.away) continue; // your body never left
      if (!inCell(p.x, p.z)) {
        p.jail = null;
        p.wanted = 3;
        p.wantedUntil = this.t + WANTED.duration;
        this.tell({ t: 'note', text: `${p.name} broke out of jail!` });
        this.send(p.id, { t: 'wanted', id: p.id });
      } else if (this.t > p.jail.until && !p.rest) {
        p.jail = null;
        if (p.talk) this.endTalk(p);
        this.takeEvidence(p);
        this.teleport(p, POLICE_DOOR.x, POLICE_DOOR.z - 0.4, 0);
        this.note(p, 'You did your time. Here\'s your stuff.');
      }
    }
  },

  // Returns how many of your things you got back.
  takeEvidence(p) {
    let n = 0;
    p.evidence = p.evidence.filter((i) => { if (i.type !== 'cash') return true; p.cash += i.amount; n++; return false; });
    while (p.evidence.length) {
      // Hotbar things go back in the hotbar when there's room.
      const slot = p.inv.findIndex((i) => !i);
      if (slot < 0) break;
      p.inv[slot] = p.evidence.shift();
      n++;
    }
    if (n) this.sendInv(p);
    return n;
  },

  // ---- Things in the city you can press E on --------------------------------------------
  useSpot(p, id, cuffed) {
    const s = this.city.spots.find((o) => o.id === id);
    if (!s || Math.hypot(s.x - p.x, s.z - p.z) > PLAYER.reach + 0.8 || this.useNightSpot(p, s, cuffed) || cuffed) return;
    if (s.kind === 'shop') return this.openShop(p, SHOPS[s.shop]);
    if (s.kind === 'pump') return this.usePump(p, s);
    if (s.kind === 'manhole' || s.kind === 'ladder') return this.climb(p, s);
    if (s.kind === 'gunk') return this.scoop(p);
    if (s.kind === 'pipe') {
      const k = this.leashOf(p);
      if (k && !p.cuffing) this.attach(p, k, { x: s.x, z: s.z });
    } else if (s.kind === 'pool') this.joinPool(p);
    else if (s.kind === 'darts') this.takeDarts(p);
    else if (s.kind === 'rack') this.takeCue(p);
    else if (s.kind === 'cell') {
      if (this.cellOpen) return;
      if (p.jail) {
        if (p.inv.some((i) => i?.type === 'paperclip')) return this.startPick(p, 'cell');
        return this.note(p, 'Locked. A cop could let you out, or a friend from outside.');
      }
      const someone = [...this.players.values()].some((o) => o.jail);
      this.openCell();
      if (someone) this.crime(p, 1, {});
    } else if (s.kind === 'evidence') {
      if (!p.evidence?.length) return this.note(p, 'Nothing of yours in here');
      if (!p.cleared) this.crime(p, 1, {});
      const n = this.takeEvidence(p);
      this.note(p, n ? 'Got your stuff back' : 'Your pockets are full');
    } else if (s.kind === 'hospital') {
      if (!p.lost) return this.note(p, 'You look fine. Come back when something falls off.');
      const own = p.inv.some((i) => i?.type === 'hand' && i.owner === p.id);
      this.regrow(p);
      this.note(p, own ? 'Good as new. Mostly.' : 'You didn\'t bring your hand, so they gave you somebody else\'s.');
      this.note(p, `The hospital put $${own ? MONEY.hospital : MONEY.newHand} on your card`);
      this.charge(p, own ? MONEY.hospital : MONEY.newHand);
      this.tell({ t: 'click', x: p.x, z: p.z });
    }
  },

  // ---- Picking locks ------------------------------------------------------------------
  startPick(p, what) {
    const hands = this.handsCuffed(p);
    if (what === 'cuffs' && !hands) return;
    if (what === 'cuffs' && hands === 1 && p.inv.some((i) => i?.type === 'cutters')) {
      this.removeCuffs(this.cuffOf(p), false);
      return this.note(p, 'Snip. You\'re free');
    }
    if (p.heldBy || p.cuffing || p.talk || (what === 'cell' && hands === 2)) return;
    const pins = what === 'cell' ? JAIL.pins : hands === 2 ? CUFFS.pinsBoth : CUFFS.pinsOne;
    p.picking = { what, at: this.t, pins };
    this.send(p.id, { t: 'pickStart', what, pins, easy: what === 'cuffs' && hands === 1 });
  },

  picked(p) {
    const k = p.picking;
    p.picking = null;
    // Nobody is this fast.
    if (!k || this.t - k.at < k.pins * 0.25) return;
    if (k.what === 'cuffs') {
      const c = this.cuffOf(p);
      if (c) { this.removeCuffs(c); this.note(p, 'You slipped the cuffs'); }
    } else if (p.jail && dist(p, { x: CELL.door, z: CELL.z0 }) < PLAYER.reach + 1.2) {
      const slot = p.inv.findIndex((i) => i?.type === 'paperclip');
      if (slot < 0) return;
      p.inv[slot] = null;
      this.sendInv(p);
      this.openCell();
      this.note(p, 'It\'s open. Go, go, go!');
    }
  },
};
