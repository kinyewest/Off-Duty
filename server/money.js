// Money: your cash, your card and what you owe on it, the stores, and faster ways to get paid.
//
// Cash is a number on each player (p.cash). The card is in your wallet: whoever has the wallet can use it,
// and the bill (p.debt) goes to whoever it belongs to. Stores and prices are in shared/shops.js.
import { PLAYER, COP, ITEMS, STARTING_ITEMS, GUNS, CARD_LIMIT, MONEY, FOOD, BUZZ, DRINKS, FRIENDS, MOB, INVENTORY } from '../shared/config.js';
import { SHOPS, DALES, GOODS, TICKET, WORTH, GEAR, HAND_WORTH, CAR_WORTH, CHOP_SPOT, WIGS, WIG_PRICE, RIDES, RIDE_SPOTS, postOf } from '../shared/shops.js';
import { POLICE_DOOR, seededRandom } from '../shared/city.js';
import { rayCity, rayPerson } from '../shared/physics.js';
import { speedOf } from '../shared/car.js';
import { hearts } from '../shared/town.js';
import { dist, turn, yawTo } from './util.js';
import { LINES, SHOP_LINES, SHOUTS } from './people.js';

const dollars = (n) => `$${n.toLocaleString('en-US')}`;
const capital = (s) => s[0].toUpperCase() + s.slice(1);

// What each store has for you right now. `how` is how it's paid:
//   buy   cash or card      cash  cash only      card  card only      get  they pay you
//   job   Agnes pays you once it's done            talk  no money involved
// `no` is why you can't have it, and `go` is what happens when you do. It can return something for the keeper to say.
const WARES = {
  mart(p) {
    return [...this.shelf(p, 'mart'), {
      k: 'ticket', name: 'Scratch ticket', about: `Win up to $${TICKET.prizes[0][1]}. Cash only, it's the law`, icon: 'ticket', price: TICKET.price, how: 'cash', go: () => this.scratch(p),
    }];
  },
  donut(p) { return this.shelf(p, 'donut'); },
  guns(p) { return this.shelf(p, 'guns'); },
  pawn(p) { return this.shelf(p, 'pawn'); },
  kev(p) { return this.shelf(p, 'kev'); },
  donny(p) { return this.shelf(p, 'donny'); },
  bilbottom(p) { return this.shelf(p, 'bilbottom'); },
  // The ones out in the rest of the city
  ...Object.fromEntries(['burger', 'coffee', 'armor', 'gas', 'fish'].map((id) => [id, function (p) { return this.shelf(p, id); }])),

  dale(p) {
    const enough = p.drunk >= BUZZ.cutoff ? this.of(DALES.enough) : '';
    return [...this.shelf(p, 'dale').map((g) => (DRINKS[g.k] > 0 && enough ? { ...g, no: enough } : g)), {
      k: 'round', name: 'Drinks for everybody', about: 'Make the whole bar like you', icon: 'beer', price: BUZZ.round, how: 'buy', go: () => this.buyRound(p),
    }];
  },

  circle(p) {
    const more = (n) => `Do ${n} more job${n > 1 ? 's' : ''} for me first`;
    return [...this.errands(p), ...this.shelf(p, 'circle').map((g) => (p.jobs >= MOB[g.k] ? g : { ...g, no: more(MOB[g.k] - p.jobs) }))];
  },

  bank(p) {
    const back = (k, n, name, about) => ({ k, name, about, icon: 'cash', price: n, how: 'cash', go: () => this.payBack(p, n) });
    const list = [20, 100, 500].filter((n) => n < p.debt && n < p.cash).map((n) => back(`back${n}`, n, `Pay back $${n}`, 'Every bit helps'));
    if (p.debt > p.cash && p.cash) list.push(back('some', p.cash, 'Pay with everything on you', `You'd still owe ${dollars(p.debt - p.cash)}`));
    if (p.debt) list.push(back('all', p.debt, 'Pay it ALL back', p.frozen ? 'The only way to get your card working again' : 'No debt, no interest'));
    list.push({
      k: 'advance', name: `Get $${MONEY.advance} in cash`, about: `Puts $${MONEY.advance + MONEY.fee} on your card. Once a day`, icon: 'cash', price: MONEY.advance + MONEY.fee, how: 'card',
      no: p.advanced === this.day ? 'You already did that today' : '', go: () => { p.advanced = this.day; p.cash += MONEY.advance; },
    });
    return list;
  },

  stuff(p) {
    const types = [...new Set(p.inv.filter((i) => WORTH[i?.type]).map((i) => i.type))];
    return types.map((type) => {
      const n = p.inv.filter((i) => i?.type === type).length;
      return {
        k: type, name: ITEMS[type].name + (n > 1 ? ` (you have ${n})` : ''), about: GEAR[type] ? `A new one will cost you $${GEAR[type]}` : 'Gently used', icon: type, price: WORTH[type], how: 'get',
        go: () => { p.inv[p.inv.findIndex((i) => i?.type === type)] = null; p.reloading = 0; },
      };
    });
  },

  wigs(p) {
    const wearing = (w) => p.look.style === w.style && p.look.hair === w.hair;
    const list = WIGS.map((w, i) => ({
      k: `wig${i}`, name: w.name, about: p.wanted === 1 || p.wanted === 2 ? 'The cops won\'t know it\'s you' : 'It\'s very you', icon: 'wig', tint: w.hair, price: WIG_PRICE, how: 'buy',
      no: wearing(w) ? 'You\'re wearing it' : '', go: () => this.newHair(p, w),
    }));
    if (!wearing(p.hair)) list.push({ k: 'own', name: 'Your own hair', about: 'Take it all off', icon: 'wig', tint: p.hair.hair, price: 0, how: 'buy', go: () => this.newHair(p, p.hair) });
    return list;
  },

  chop(p) {
    const cars = [...this.cars.values()].filter((c) => !c.seats.some(Boolean) && speedOf(c) < 0.5 && dist(c, CHOP_SPOT) < CHOP_SPOT.r);
    return cars.slice(0, 6).map((c) => ({
      k: `car${c.id}`, name: capital(c.own ? `${c.own === p.name ? 'your' : `${c.own}'s`} ${c.name}` : c.name), about: c.hp <= 0 ? 'Wrecked. Good for parts' : c.style === 'police' ? 'Are you SERIOUS? ...Okay.' : c.hp < 60 ? 'A little dented' : 'Clean. No questions',
      icon: 'car', tint: c.color, price: Math.max(10, Math.round((CAR_WORTH[c.style] * (0.35 + c.hp / 154) * MONEY.chop ** this.chopped) / 5) * 5), how: 'get', go: () => this.chopCar(p, c),
    }));
  },

  meats(p) {
    return p.inv.flatMap((h, slot) => (h?.type !== 'hand' ? [] : [{
      k: `hand${slot}`, name: h.owner === p.id ? 'Your own hand' : `${h.name}'s hand`, about: h.owner === p.id ? 'You were attached to it once' : 'They might want that back', icon: 'hand', price: HAND_WORTH, how: 'get',
      go: () => {
        p.inv[slot] = null;
        const them = this.players.get(h.owner);
        if (them && them !== p) this.note(them, `${p.name} sold your hand to a butcher`);
      },
    }]));
  },

  bail(p) {
    return [...this.players.values()].filter((o) => o !== p && o.jail).map((o) => ({
      k: `bail${o.id}`, name: `Get ${o.name} out of jail`, about: 'With all their stuff', icon: 'cuffs', price: MONEY.bail, how: 'buy', go: () => this.bailOut(o, p),
    }));
  },

  rides(p) {
    return RIDES.map((r) => ({
      k: r.k, name: r.name, about: r.about, icon: 'car', tint: r.style === 'taxi' ? '#e8b02e' : p.look.shirt, price: r.price, how: 'buy',
      no: [...this.cars.values()].some((c) => c.own === p.name && c.style === r.style) ? 'You already own one' : this.lot() ? '' : 'The street is full. Try later', go: () => this.buyRide(p, r),
    }));
  },
};

export const moneyMethods = {
  setupMoney(keepers, seed) {
    this.luck = seededRandom((seed ^ 0x2b7e1516) >>> 0); // money rolls its own dice
    this.stores = new Map(Object.keys(SHOPS).map((id) => [id, { till: 0, mad: new Set() }]));
    this.scrapped = []; // cars the chop shop took apart
    this.gone = new Map(); // people who left, and what's theirs. See server/saves.js
    this.openStores();
    if (keepers) for (const s of Object.values(SHOPS)) this.addKeeper(s);
  },

  // A new day: full registers, and everybody's forgiven.
  openStores() {
    this.chopped = 0;
    for (const [id, store] of this.stores) {
      store.till = this.between(id === 'bank' ? MONEY.bankTill : MONEY.till);
      store.mad.clear();
    }
  },
  between([lo, hi]) { return Math.round(lo + this.luck() * (hi - lo)); },

  // ---- Your cash and your card --------------------------------------------------------
  earn(p, amount) {
    p.cash += amount;
    this.sendInv(p);
  },
  dropCash(c, amount = c.cash) {
    if (!amount) return;
    c.cash -= amount;
    this.placeItem({ type: 'cash', amount }, c.x + (this.luck() - 0.5) * 0.6, c.y + 0.9, c.z + (this.luck() - 0.5) * 0.6);
    if (c.kind === 'player') this.sendInv(c);
  },

  // Whose card you'd be paying with, or null if you don't have one on you
  cardOf(p) {
    const wallets = p.inv.filter((i) => i?.type === 'wallet');
    const w = wallets.find((i) => i.owner === p.id) || wallets[0];
    return (w && this.players.get(w.owner)) || null;
  },
  cardLeft(p) { return p.frozen ? 0 : Math.max(0, CARD_LIMIT - p.debt); },

  // Puts something on their card. If that's the limit, the card stops working until all of it is paid back.
  charge(p, amount) {
    p.debt = Math.min(MONEY.most, p.debt + amount);
    if (p.debt >= CARD_LIMIT && !p.frozen) {
      p.frozen = true;
      this.note(p, 'Your card is maxed out. Pay ALL of it back at the bank to use it again');
    }
    this.sendInv(p);
  },
  payBack(p, amount) {
    p.debt = Math.max(0, p.debt - amount);
    if (p.debt) return `Thank you! Only ${dollars(p.debt)} to go.`;
    const { frozen } = p;
    p.frozen = false;
    return frozen ? 'All of it?! Oh my. Your card works again.' : 'All paid. We\'ll miss you.';
  },

  // ---- Every day ----------------------------------------------------------------------
  // 6 PM: your things back, a new one of whatever you lost, and your pay. Returns what it says on the screen.
  payday(p, worked) {
    this.takeEvidence(p);
    p.evidence = [];
    const missing = [...STARTING_ITEMS], lost = [];
    for (const i of [...p.inv, p.stash]) {
      const at = missing.indexOf(i?.type);
      if (at >= 0 && (i.type !== 'wallet' || i.owner === p.id)) missing.splice(at, 1);
      if (GUNS[i?.type]) i.ammo = GUNS[i.type].mag;
    }
    for (const type of missing) {
      const slot = p.inv.indexOf(null);
      if (slot < 0) break;
      if (type === 'wallet') this.cancelCard(p);
      p.inv[slot] = this.makeItem(type, p);
      lost.push(type);
    }
    const bill = lost.reduce((sum, type) => sum + (GEAR[type] || 0), 0), pay = worked ? MONEY.pay : 0, lines = [];
    if (worked) lines.push(`+$${pay} for your shift`);
    if (bill) lines.push(`-$${bill} for the ${[...new Set(lost.filter((type) => GEAR[type]))].map((type) => ITEMS[type].name.toLowerCase()).join(' and ')} you lost`);
    if (pay >= bill) p.cash += pay - bill;
    else this.charge(p, bill - pay);
    return lines;
  },
  // 7 AM: the bank wants its cut.
  interest(p) {
    if (!p.debt) return [];
    const more = Math.min(MONEY.most - p.debt, Math.ceil(p.debt * MONEY.interest)), { frozen } = p;
    this.charge(p, more);
    const lines = [more ? `The bank added $${more} in interest. You owe ${dollars(p.debt)}` : `You owe ${dollars(p.debt)}. The bank stopped counting`];
    if (p.frozen && !frozen) lines.push('Your card is maxed out. Pay ALL of it back to use it again');
    return lines;
  },
  // A new wallet means a new card, so the old one is no use to anybody.
  cancelCard(p) {
    const old = (i) => i?.type === 'wallet' && i.owner === p.id;
    for (const o of this.players.values()) {
      o.evidence = o.evidence.filter((i) => !old(i));
      if (!o.inv.some(old)) continue;
      o.inv = o.inv.map((i) => (old(i) ? null : i));
      this.note(o, `${p.name}'s card got cancelled`);
      this.sendInv(o);
    }
    for (const [id, i] of this.items) {
      if (!old(i.item)) continue;
      p.cash += i.item.cash || 0; // somebody turned it in
      this.items.delete(id);
    }
    for (const o of this.gone.values()) { o.inv = o.inv.map((i) => (old(i) ? null : i)); o.evidence = o.evidence.filter((i) => !old(i)); }
  },

  // ---- Things you use up by clicking ----------------------------------------------------
  useUp(p, it) {
    if (p.usedAt > this.t - 0.35) return;
    p.usedAt = this.t;
    if (it.type === 'wallet') {
      const amount = Math.min(p.cash, MONEY.tip), dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
      if (!amount) return this.note(p, 'You\'re out of cash');
      p.cash -= amount;
      const go = Math.max(0, rayCity(p.x, p.y + 1.2, p.z, dx, 0, dz, 1.4, this.city.solids) - 0.2);
      this.placeItem({ type: 'cash', amount }, p.x + dx * go, p.y + 1.1, p.z + dz * go);
      return this.sendInv(p);
    }
    if (it.type === 'gascan') return this.pour(p, it);
    if (it.type === 'matches') return this.strike(p, it);
    if (it.type === 'bucket') return this.bucket(p, it);
    const slot = p.sel, no = this.swallow(p, it.type);
    if (no) return this.note(p, no);
    this.usedUp(p, slot);
    this.tell({ t: 'yum', id: p.id, what: it.type });
  },
  // It's gone. Back to whatever you were holding before somebody put this in your hand.
  usedUp(p, slot = p.sel) {
    const it = p.inv[slot], back = it?.was && p.inv[it.back]?.type === it.was;
    p.inv[slot] = back ? p.inv[it.back] : null;
    if (back) p.inv[it.back] = null;
    this.sendInv(p);
  },
  // Puts something right in your hand, and what you were holding in your bag. False if there's no room.
  handOver(p, item) {
    const slot = p.inv.indexOf(null);
    if (p.sel < 0 && slot >= 0) { p.sel = slot < INVENTORY.hotbar ? slot : 0; this.send(p.id, { t: 'hand', slot: p.sel }); } // your hands were empty
    const held = p.inv[p.sel];
    if (slot < INVENTORY.hotbar || !held) return this.give(p, item);
    p.inv[slot] = held;
    p.inv[p.sel] = { ...item, was: held.type, back: slot };
    p.reloading = 0;
    this.sendInv(p);
    return true;
  },

  // ---- Stores ---------------------------------------------------------------------------
  storeOf(id) { return id === 'dale' ? DALES : typeof id === 'string' && Object.hasOwn(SHOPS, id) ? SHOPS[id] : null; },
  keeperOf(s) { if (s === DALES) return this.dale; for (const n of this.npcs.values()) if (n.shop === s.id) return n; return null; },
  addKeeper(s) {
    const post = postOf(s), add = () => Object.assign(this.addNpc('ped', post, { who: s.who, look: s.look, shop: s.id }), { post, yaw: post.yaw, sits: !!s.sits });
    if (s.street) this.quietly(add); else add();
  },
  sketchy(n) { return !!n.shop && !!SHOPS[n.shop].sketchy; },

  // Pressing E at the counter, or on whoever is behind it
  openShop(p, s) {
    const n = this.keeperOf(s);
    if (!n || n.dead || n.stun > this.t) return this.emptyTill(p, s);
    if (!this.openFor(n)) return this.note(p, s.street ? `${n.name} doesn't want to talk right now` : `${n.name} is hiding. Give it a minute`);
    const no = this.refusal(p, s);
    if (no) return this.say(n, no);
    if (this.levelWith(p, n.name) < (s.know || 0)) return this.chat(p, n, this.of(s.strange));
    this.sendShop(p, s, n, this.of(s.hello));
  },
  openFor(n) { return (n.state === 'walk' || n.kind === 'dale') && !(n.angryUntil > this.t); },
  // Why they won't have you as a customer, if there's a reason
  refusal(p, s) {
    if (s === DALES) return this.isMorning() ? this.of(LINES.daleMorning) : '';
    if (this.stores.get(s.id).mad.has(p.id) || this.hates(p, s.who[0])) return this.of(SHOP_LINES.mad);
    return this.chased(p) ? this.of(SHOP_LINES.chased) : '';
  },
  // Everything you can do here. Friends get a better price, and you can always just talk.
  wares(p, s) {
    const list = WARES[s.id].call(this, p), level = s.who ? this.levelWith(p, s.who[0]) : 0;
    if (!s.who) return list;
    const deal = (g) => (level < 2 || s.id === 'bank' || !g.price || g.k === 'file' || g.how === 'job' ? g : { ...g, was: g.price, price: g.how === 'get' ? Math.round(g.price / FRIENDS.deal) : Math.ceil(g.price * FRIENDS.deal) });
    return [...list.slice(0, 8).map(deal), { k: 'chat', name: 'Just talk', about: `${hearts(p.friends[s.who[0]])}  ${['Get to know them', 'They know your name', 'A friend. Everything is cheaper', 'One of your best friends'][level]}`, icon: 'talk', price: 0, how: 'talk' }];
  },
  // `how` is how the last thing went: '' (just walked up), cash, card, get, win, job or no
  sendShop(p, s, n, says, how = '') {
    const goods = this.wares(p, s).map(({ go, best, ...g }) => g), empty = goods.every((g) => g.how === 'talk');
    this.send(p.id, {
      t: 'shop', id: s.id, name: s.name, npc: n.id, who: n.name, how, says: empty && !how && s.empty ? s.empty : says, cards: !s.sketchy, goods,
      info: s.id !== 'bank' ? '' : !p.debt ? 'You don\'t owe anything. Yet.' : `You owe ${dollars(p.debt)}. It grows ${MONEY.interest * 100}% every morning.${p.frozen ? ' Your card is blocked until you pay ALL of it.' : ''}`,
    });
  },

  // Nothing in here is trusted, so the whole list gets made again and checked.
  buy(p, m) {
    const s = this.storeOf(m.shop);
    if (!s || p.buyAt > this.t) return;
    p.buyAt = this.t + 0.1;
    const n = this.keeperOf(s), near = Math.hypot(s.x - p.x, s.z - p.z) < PLAYER.reach + 1.2 && !p.car;
    if (!near || !n || n.dead || n.stun > this.t || !this.openFor(n) || this.refusal(p, s) || (s.know && this.levelWith(p, n.name) < s.know)) return this.send(p.id, { t: 'shopEnd' });
    const g = this.wares(p, s).find((o) => o.k === m.k);
    if (g?.how === 'talk') { this.send(p.id, { t: 'shopEnd' }); return this.chat(p, n); }
    if (!g) return this.sendShop(p, s, n, 'That\'s gone. Pick something else.', 'no');
    const how = g.how === 'buy' ? (m.pay === 'card' ? 'card' : 'cash') : g.how, no = g.no || this.settleUp(p, s, g.price, how, g.name);
    if (no) return this.sendShop(p, s, n, no, 'no');
    const says = g.go();
    if (how === 'get') p.cash += g.price;
    if (s.who && g.price && how !== 'job') this.befriend(p, s.who[0], FRIENDS.sale);
    if (ITEMS[g.k]?.hot) this.hotStuff(p);
    this.sendInv(p);
    this.sendShop(p, s, n, says || this.of(s.thanks), says && g.k === 'ticket' && says !== SHOP_LINES.loser ? 'win' : how);
  },
  // Takes the money. Returns why not, if it didn't work.
  settleUp(p, s, price, how, what) {
    if (how === 'get' || how === 'job' || !price) return '';
    if (how === 'cash') {
      if (p.cash < price) return `That's ${dollars(price)}. You've got ${dollars(p.cash)}.`;
      p.cash -= price;
      return '';
    }
    if (s.sketchy) return 'Cash only.';
    const them = this.cardOf(p);
    if (!them) return 'No wallet, no card.';
    if (them.frozen) return 'DECLINED. The bank says you know why.';
    if (them.debt + price > CARD_LIMIT) return `DECLINED. There's only ${dollars(this.cardLeft(them))} left on this.`;
    this.charge(them, price);
    if (them !== p) this.note(them, `${p.name} put ${dollars(price)} on your card: ${what.toLowerCase()}`);
    return '';
  },

  shelf(p, id) { return this.storeOf(id).sells.map((type) => this.forSale(p, type)); },
  forSale(p, type) {
    const { price, about, name } = GOODS[type], free = type === 'coffee' && p.uniform;
    const g = { k: type, name: name || ITEMS[type].name, about: free ? 'On the house, officer' : about, icon: type, price: free ? 0 : price, how: 'buy' };
    if (type === 'vest') return { ...g, no: p.vest >= FOOD.vest ? 'You\'re wearing one' : '', go: () => { p.vest = FOOD.vest; this.roster(); } };
    return { ...g, no: p.inv.includes(null) ? '' : 'Your pockets are full', go: () => { if (ITEMS[type].click) this.handOver(p, this.makeItem(type, p)); else this.give(p, this.makeItem(type, p)); } };
  },

  scratch(p) {
    let roll = this.luck();
    for (const [chance, prize] of TICKET.prizes) {
      if (roll < chance) {
        p.cash += prize;
        if (prize < 500) return `Hey, $${prize}! Look at you.`;
        this.tell({ t: 'note', text: `${p.name} won $${prize} on a scratch ticket!` });
        return 'You WON?! Nobody ever WINS!';
      }
      roll -= chance;
    }
    return SHOP_LINES.loser;
  },
  newHair(p, { style, hair }) {
    p.look = { ...p.look, style, hair };
    this.roster();
    this.tell({ t: 'rustle', x: p.x, z: p.z });
    if (p.wanted >= 3) this.note(p, 'Every cop in town has your mugshot. Hair won\'t fix that');
    else if (p.wanted) { this.settle(p); this.note(p, 'The cops have no idea who you are now'); }
  },
  bailOut(o, by) {
    this.getUp(o);
    if (o.talk) this.endTalk(o);
    Object.assign(o, { jail: null, picking: null });
    this.takeEvidence(o);
    this.teleport(o, POLICE_DOOR.x, POLICE_DOOR.z - 0.4, 0);
    this.note(o, `${by.name} bailed you out`);
  },

  // A car that isn't coming back tonight. Well, maybe in a few minutes.
  takeCar(car, p, to = 'gave your $C away') {
    this.cars.delete(car.id);
    if (!car.own) this.scrapped.push({ car, at: this.t + MONEY.scrap });
    else for (const o of this.players.values()) if (o !== p && o.name === car.own) this.note(o, `${p.name} ${to.replace('$C', car.name)}`);
    this.tell({ t: 'chop', id: car.id, x: car.x, z: car.z });
  },
  chopCar(p, car) {
    this.chopped++;
    this.takeCar(car, p, 'sold your $C to the chop shop');
    // Nobody looks twice at a car going into a garage, unless they're a cop
    for (const n of this.npcs.values()) {
      if (n.kind === 'cop' && !n.dead && !n.heldBy && n.stun <= this.t && dist(n, p) < COP.sight && this.sees(n, 1.6, p, 1.3)) this.report(p, 1);
    }
  },
  // A free spot at the curb for a car somebody just bought
  lot() {
    const cars = [...this.cars.values()];
    return RIDE_SPOTS.find((s) => !cars.some((c) => c.own && c.home.x === s.x && c.home.z === s.z) && this.roomFor(s.x, s.z, s.yaw));
  },
  buyRide(p, r) {
    const home = this.lot(), car = this.addCar({ ...home, home, style: r.style, name: r.car, own: p.name, color: r.style === 'taxi' ? '#e8b02e' : p.look.shirt });
    this.tell({ t: 'car', card: this.carCard(car) });
    this.note(p, 'Your car is parked up the street');
  },

  // ---- Shopkeepers ----------------------------------------------------------------------
  // They never leave their post. When things get scary, they duck.
  stepKeeper(n, dt) {
    Object.assign(n, { x: n.post.x, z: n.post.z, speed: 0, path: null });
    const foe = n.angryUntil > this.t && this.players.get(n.angryAt), up = n.upUntil > this.t;
    if (foe && !foe.dead && dist(n, foe) < 20) {
      n.crouch = false;
      n.yaw = turn(n.yaw, yawTo(n, foe), 10 * dt);
      if (this.t > n.gunAt && this.sees(n, 1.45, foe, foe.crouch ? 0.8 : 1.2)) {
        n.gunAt = this.t + 0.9;
        this.copShoot(n, foe, 'gun', 0.55 - dist(n, foe) * 0.02);
      }
      return;
    }
    if (!up && !this.phone(n) && n.state === 'flee' && this.t > n.calmAt) n.state = 'walk';
    n.crouch = !up && n.state !== 'walk';
    let who = null, near = 5;
    for (const p of this.players.values()) if (!p.dead && dist(n, p) < near) { who = p; near = dist(n, p); }
    n.yaw = turn(n.yaw, who ? yawTo(n, who) : n.post.yaw, 6 * dt);
  },

  // ---- Robbing people -------------------------------------------------------------------
  // Aim a gun at somebody up close and they'll hand it over.
  stepRob(p, dt) {
    const armed = p.aim && GUNS[this.held(p)?.type] && !p.car && !p.talk && !p.rest && !p.heldBy && !p.jail && p.stun <= this.t && this.handsCuffed(p) < 2;
    const n = armed && this.inSights(p);
    if (!n) { if (p.rob && this.t - p.rob.last > 0.6) p.rob = null; return; }
    if (p.rob?.id !== n.id) p.rob = { id: n.id, held: 0, last: 0, done: false, need: 0.8 };
    const r = p.rob, first = !r.held, s = n.shop && SHOPS[n.shop];
    r.last = this.t;
    r.held += dt;
    if (n.kind === 'ped') {
      r.need = !s ? MONEY.mugTime : s.id === 'bank' ? MONEY.bankTime : MONEY.tillTime;
      if (!r.done && !(n.angryUntil > this.t)) Object.assign(n, { upUntil: this.t + 0.35, robber: p.id });
      if (first && n.stun <= this.t && (s || n.cash)) this.say(n, this.of(SHOUTS.handsUp));
    }
    if (r.done || r.held < r.need) return;
    r.done = true;
    if (n.kind === 'dale') return this.say(n, 'Put that away. You\'ll scare the regulars.');
    if (n.kind === 'cop') { this.say(n, this.of(SHOUTS.gunDown)); return this.crime(p, 1, n); }
    if (s) return this.robStore(p, s, n);
    if (!n.cash) { this.jobHit(p, n, 'rob'); return this.say(n, this.of(SHOUTS.broke)); }
    this.jobHit(p, n, 'rob');
    this.say(n, this.of(SHOUTS.robbed));
    this.upset(p, n, FRIENDS.robbed);
    this.earn(p, n.cash);
    n.cash = 0;
    this.crime(p, 1, n);
  },
  // Who's at the other end of your gun, if they're close enough to care
  inSights(p) {
    const eye = p.y + (p.crouch ? PLAYER.crouchEye : PLAYER.eye), flat = Math.cos(p.pitch);
    const d = [-Math.sin(p.yaw) * flat, Math.sin(p.pitch), -Math.cos(p.yaw) * flat];
    let reach = rayCity(p.x, eye, p.z, ...d, MONEY.robReach, this.city.solids), who = null;
    for (const n of this.npcs.values()) {
      if (n.dead || n.car || dist(n, p) > MONEY.robReach + 1) continue;
      const hit = rayPerson(p.x, eye, p.z, ...d, n, n.stun > this.t);
      if (hit && hit.t < reach) { reach = hit.t; who = n; }
    }
    return who;
  },
  robStore(p, s, n) {
    const got = this.till(p, s);
    if (!got) this.say(n, this.of(SHOUTS.broke));
    else this.tell({ t: 'note', text: `${p.name} robbed ${s.street ? n.name : s.name}` });
    this.upset(p, n, FRIENDS.robbed);
    this.silentAlarm(p, s, got);
    this.crime(p, s.id === 'bank' ? 2 : 1, n);
    // The sketchy ones can't call the cops, so they have their own way of dealing with it.
    if (!s.sketchy) return;
    Object.assign(n, { angryAt: p.id, angryUntil: this.t + 8, gunAt: this.t + 1.3 });
    this.say(n, this.of(SHOUTS.payback));
  },
  // Nobody behind the counter? Help yourself.
  emptyTill(p, s) {
    const got = this.till(p, s);
    if (!got) return this.note(p, s.street ? 'Their pockets are empty' : 'Nobody\'s here, and the register is empty');
    this.note(p, s.street ? 'You went through their pockets' : 'You emptied the register');
    this.silentAlarm(p, s, got);
    this.crime(p, s.id === 'bank' ? 2 : 1, {});
  },
  till(p, s) {
    const store = this.stores.get(s.id), got = store.till;
    store.till = 0;
    store.mad.add(p.id);
    if (got) this.earn(p, got);
    return got;
  },
  silentAlarm(p, s, got) {
    if (!got || s.id !== 'bank') return;
    this.report(p, 2);
    this.note(p, 'That was the silent alarm. RUN');
  },
};
