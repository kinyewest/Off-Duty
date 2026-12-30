// Getting to know people, and what you get out of it: better prices, people who don't call the cops on you, cash
// when you're broke, and doors that open when you need one. What everybody says is in smalltalk.js.
//
//   p.friends   what each person in town thinks of you, by name. See FRIENDS in shared/config.js for what it's worth
//   p.chats     when they'll have time to talk again
//   p.favors    the last day each of your best friends slipped you some cash
import { FRIENDS, ITEMS, PLAYER } from '../shared/config.js';
import { SHOPS } from '../shared/shops.js';
import { HIDEOUTS, hideout, lairAt, levelOf, outOf } from '../shared/town.js';
import { BAR } from '../shared/city.js';
import { dist, turn, yawTo } from './util.js';
import { LINES } from './people.js';
import { CHAT, FOLK, MOODS, SAY, WANTS } from './smalltalk.js';

const GIFTS = Object.keys(WANTS);
const inTheBar = (c) => c.x > BAR.x0 && c.x < BAR.x1 && c.z > BAR.z0 && c.z < BAR.z1;

export const friendMethods = {
  // 0 doesn't know you, 1 knows you, 2 is a friend, 3 is a best friend
  levelWith(p, name) { return levelOf(p.friends[name]); },
  hates(p, name) { return (p.friends[name] || 0) <= FRIENDS.hate; },
  sendFriends(p) {
    const list = Object.entries(p.friends).map(([name, n]) => [name, n <= FRIENDS.hate ? -1 : levelOf(n)]).filter(([, level]) => level);
    this.send(p.id, { t: 'friends', list, jobs: p.jobs });
  },

  // `n` is the person, if they're here to show it
  befriend(p, name, points, n = null) {
    const was = p.friends[name] || 0, now = Math.max(-100, Math.min(FRIENDS.levels[2] + 20, was + points));
    p.friends[name] = now;
    if (n) this.send(p.id, { t: 'heart', id: n.id, up: points > 0 });
    if (levelOf(now) === levelOf(was) && (now <= FRIENDS.hate) === (was <= FRIENDS.hate)) return;
    this.sendFriends(p);
    if (now < was) { if (now <= FRIENDS.hate) this.note(p, `${name} doesn't want to talk to you anymore`); return; }
    const level = levelOf(now), h = HIDEOUTS.find((o) => o.who[0] === name && !o.jobs), shop = Object.values(SHOPS).find((s) => s.who[0] === name);
    const news = { 1: ['knows your name now', shop?.know && 'and might sell you something'], 2: ['is your friend now', h ? `You can hide at ${h.name} whenever you want` : shop && !shop.know ? 'Everything is cheaper for you' : 'They won\'t call the cops on you'], 3: ['is one of your best friends now'] }[level];
    if (news) this.note(p, `${name} ${news[0]}${!news[1] ? '' : level === 1 ? ` ${news[1]}` : `. ${news[1]}`}`);
  },
  // They'll remember that.
  upset(p, n, points) {
    if (p.kind === 'player' && n.kind === 'ped' && n.name !== 'Somebody') this.befriend(p, n.name, points, n);
  },
  // A new day. Nobody stays mad forever.
  forgive(p) {
    for (const [name, n] of Object.entries(p.friends)) if (n < 0) { if (n > -30) delete p.friends[name]; else p.friends[name] = n + 30; }
    this.sendFriends(p);
  },

  // ---- Talking --------------------------------------------------------------------------
  aboutThem(n) { return { ...MOODS[n.mood], ...FOLK[n.name] }; },

  // E on somebody. They've got time for a real talk about once a minute.
  chat(p, n, open = '') {
    if (this.hates(p, n.name)) return this.say(n, this.of(CHAT.hate));
    if (this.business(p, n)) return;
    const level = this.levelWith(p, n.name);
    n.chatUntil = this.t + 3;
    n.chatWith = p.id;
    if (level === 3 && p.favors[n.name] !== this.day) {
      p.favors[n.name] = this.day;
      const amount = this.between(FRIENDS.favor);
      this.earn(p, amount);
      this.note(p, `${n.name} gave you $${amount}`);
      return this.say(n, this.of(CHAT.favor));
    }
    if (this.t < (p.chats[n.name] || 0)) return this.say(n, this.of(level > 1 ? CHAT.friend : this.rnd() < 0.5 ? CHAT.busy : LINES[n.mood]));
    p.chats[n.name] = this.t + FRIENDS.again;
    const m = this.aboutThem(n), hello = level && this.rnd() < 0.5 ? `${this.of(CHAT.known).replace('$P', p.name)} ` : '';
    this.converse(p, n, { chat: true, goal: 'chat', round: 0, used: [] }, open || (p.uniform && !hello && this.rnd() < 0.4 ? this.of(LINES.uniform) : hello + this.of(m.open)));
  },

  // Shows what they said and what you could say back
  converse(p, n, talk, text) {
    if (p.cuffing) this.endCuffing(p);
    p.reloading = 0;
    const k = p.talk = { ...talk, npc: n.id, until: this.t + FRIENDS.seconds };
    n.talkWith = p.id;
    k.options = k.goal === 'chat' ? this.chatOptions(p, n, k) : talk.options;
    this.send(p.id, { t: 'talk', id: n.id, name: n.name, text, options: k.options.map((o) => o.text), seconds: FRIENDS.seconds, chat: true });
  },
  chatOptions(p, n, k) {
    const m = this.aboutThem(n), shuffled = (list) => [...list].sort(() => this.rnd() - 0.5);
    const line = (type) => ({ type, text: this.of(SAY[type]).replace('$J', n.job) });
    const left = Object.keys(SAY).filter((type) => !k.used.includes(type)), bad = left.filter((type) => type !== m.best && !m.okay.includes(type));
    const okay = shuffled(left.filter((type) => m.okay.includes(type))), gift = k.used.includes('gift') ? null : this.giftFor(p, m);
    // Something great, something okay and something terrible, if there's room
    const says = [k.used.includes(m.best) ? okay[1] || okay[0] : m.best, okay[0], shuffled(bad)[0]];
    const list = shuffled([...new Set(gift ? [says[0], says[2]] : says)].filter(Boolean)).map(line);
    if (gift) list.push({ type: 'gift', item: gift, text: CHAT.give.replace('$G', ITEMS[gift].name) });
    list.push({ type: 'bye', text: this.of(CHAT.bye) });
    return list;
  },
  // What you've got on you that they'd like best
  giftFor(p, m) {
    const have = (type) => p.inv.some((i) => i?.type === type);
    return have(m.wants) ? m.wants : GIFTS.find(have) || null;
  },

  chatAnswer(p, n, o) {
    const k = p.talk, m = this.aboutThem(n);
    if (k.goal === 'collect') return this.collect(p, n, o);
    if (o.type === 'bye') return this.endTalk(p);
    let says, points;
    if (o.type === 'gift') {
      const at = p.inv.findIndex((i) => i?.type === o.item), love = o.item === m.wants;
      if (at < 0) return;
      p.inv[at] = null;
      this.sendInv(p);
      points = love ? FRIENDS.favorite : FRIENDS.gift;
      says = this.of(love ? CHAT.love : CHAT.thanks).replace('$W', WANTS[m.wants]);
    } else {
      points = o.type === m.best ? FRIENDS.best : m.okay.includes(o.type) ? FRIENDS.okay : FRIENDS.bad;
      says = this.of(points === FRIENDS.best ? m.great : points > 0 ? m.fine : m.bad);
    }
    this.befriend(p, n.name, points, n);
    k.used.push(o.type);
    // One more round, unless that went badly
    if (points > 0 && ++k.round < 2) return this.converse(p, n, k, says);
    this.endTalk(p);
    this.say(n, says);
  },

  // ---- Drinks for everybody ---------------------------------------------------------------
  buyRound(p) {
    const crowd = [...this.npcs.values()].filter((n) => n.kind === 'ped' && !n.dead && inTheBar(n));
    for (const n of crowd) if (!this.hates(p, n.name)) this.befriend(p, n.name, FRIENDS.round, n);
    for (const n of crowd.slice(0, 3)) this.say(n, this.of(CHAT.cheers));
    for (const o of this.players.values()) if (!o.dead && !o.jail && inTheBar(o)) this.handOver(o, { type: 'beer' });
    this.tell({ t: 'note', text: `${p.name} bought drinks for everybody at Dale's` });
    return 'Drinks for EVERYBODY? You lose a bet?';
  },

  // ---- Places to hide ---------------------------------------------------------------------
  // Whose door opens for you. If somebody in your group is already in there, you're with them.
  welcomeAt(p, h) {
    const knows = (o) => (h.jobs ? o.jobs >= h.jobs : this.levelWith(o, h.who[0]) >= 2);
    return knows(p) || [...this.players.values()].some((o) => o !== p && !o.dead && lairAt(o.x, o.z) === h && knows(o));
  },
  knockOn(p, h) {
    const owner = [...this.npcs.values()].find((n) => n.name === h.who[0] && !n.dead);
    const say = (list) => { const text = this.of(list); if (owner && dist(owner, p) < 9) this.say(owner, text); else this.note(p, `"${text}"`); };
    if (!this.welcomeAt(p, h)) {
      if (h.jobs) return this.note(p, p.jobs ? `Locked. Agnes might let you in after ${h.jobs - p.jobs} more job${h.jobs - p.jobs > 1 ? 's' : ''}` : 'A basement door. Something is humming down there. It\'s locked');
      return say(CHAT.strangers);
    }
    if (this.chased(p)) return this.note(p, 'Not with the cops right behind you. Lose them first');
    if (this.anchor(p) || this.leashOf(p)) return this.note(p, 'Not while you\'re cuffed to something');
    const at = this.spotFor(p, h.room.spots);
    this.teleport(p, at.x, at.z, 0);
    this.send(p.id, { t: 'place', name: h.name, inside: true });
    say(CHAT.knock);
  },
  stepOut(p, h) {
    const o = outOf(h);
    this.teleport(p, h.x + o.x * 0.9, h.z + o.z * 0.9, h.yaw);
    this.send(p.id, { t: 'place', name: h.name, inside: false });
  },
  lair(id) { return hideout(id); },

  // ---- People who are always in the same spot -----------------------------------------------
  addRegular(r) { this.quietly(() => Object.assign(this.addNpc('ped', r, { who: r.who, look: r.look }), { post: r, yaw: r.yaw, sits: !!r.sits })); },
  // Adds somebody without touching the dice that the rest of the town rolls
  quietly(add) {
    const { rnd } = this;
    this.rnd = this.luck;
    add();
    this.rnd = rnd;
  },
  // Wherever they ran off to, they walk back and stay there.
  stepRegular(n, dt) {
    if (dist(n, n.post) > 0.25) {
      if (!n.path?.length) this.goTo(n, n.post.x, n.post.z, false);
      if (n.path?.length) { if (!this.follow(n, PLAYER.crouch, dt)) return; }
      if (dist(n, n.post) < 1.2) Object.assign(n, { x: n.post.x, z: n.post.z, path: null });
      return;
    }
    n.speed = 0;
    let who = null, near = 4;
    for (const p of this.players.values()) if (!p.dead && dist(n, p) < near) { who = p; near = dist(n, p); }
    n.yaw = turn(n.yaw, who && !n.sits ? yawTo(n, who) : n.post.yaw, 5 * dt);
  },
};
