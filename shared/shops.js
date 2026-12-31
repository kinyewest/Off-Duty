// The stores in Tipsy City: where they are, who runs them, and what they sell.
//
// `card` means they take your credit card. The sketchy ones only want cash, and the `street` ones don't have a
// store at all. `know` is how well you have to know them before they'll sell you anything, see FRIENDS in config.js.
// x, z is the middle of the counter and `face` is the side customers stand on: n, s, e or w.
// The keeper stands `back` meters behind it.
import { BIL } from './otherside.js';
import { MONEY } from './config.js';

const look = (skin, hair, style, shirt, pants, wide = 1, size = 1) => ({ skin, hair, style, shirt, pants, wide, size });

// What things cost, and what they do
export const GOODS = {
  coffee: { price: 4, about: 'Run faster for a minute' },
  hotdog: { price: 6, about: 'Gives back most of your health' },
  soda: { price: 3, about: 'Fizzy. Cars hate it' },
  gascan: { price: 15, about: 'Empty. Fill it up at a pump' },
  bucket: { price: 8, about: 'Empty. The sewer has something for it' },
  matches: { price: 2, about: 'Eight of them. Be responsible' },
  paperclip: { price: 2, about: 'Opens more than you\'d think' },
  donuts: { price: 12, about: 'No cop can say no to these' },
  shotgun: { price: 650, about: 'For when subtle isn\'t working' },
  vest: { price: 150, name: 'Bulletproof vest', about: 'Takes the next 100 damage for you' },
  scanner: { price: 90, about: 'See every cop, even through walls' },
  cutters: { price: 45, about: 'Cuts anybody out of handcuffs' },
  beer: { price: 5, about: 'A beer. It\'s cold. That\'s all it needs to be' },
  whiskey: { price: 9, about: 'Older than you, and meaner' },
  cocktail: { price: 14, about: 'Tastes like juice. It is not juice' },
  regret: { price: 20, about: 'Dale makes it in the bathtub. Don\'t' },
  water: { price: 0, about: 'It\'s free. Drink it' },
  zoomies: { price: 20, about: 'Run like you stole something' },
  moongum: { price: 25, about: 'Makes you weigh about as much as a cat' },
  numbskulls: { price: 30, about: 'Nothing hurts. For now' },
  shrooms: { price: 9, about: 'Found them himself. Three is too many' },
  boombox: { price: 75, about: 'It drops the bass, and then the building' },
  tommy: { price: 850, about: 'Thirty rounds. Hold on to your hat' },
};
export const TICKET = { price: 5, prizes: [[0.002, 500], [0.02, 50], [0.08, 10], [0.14, 5]] }; // [chance, dollars]

// What CASH 4 STUFF gives you for things
export const WORTH = { gun: 60, taser: 45, shotgun: 240, walkie: 15, cuffs: 6, scanner: 35, cutters: 18, donuts: 4 };
export const GEAR = { gun: 75, taser: 60, walkie: 20, cuffs: 8 }; // ...and what the station bills you to replace them
export const HAND_WORTH = 120; // at Vinny's. Don't ask
export const CAR_WORTH = { sedan: 80, taxi: 90, van: 110, sport: 220, police: 300 };
export const CHOP_SPOT = { x: -38.5, z: 0, r: 7 }; // where to leave them

export const WIGS = [
  { name: 'The Rockstar', style: 'long', hair: '#ff5c8a' },
  { name: 'The Grandma', style: 'bun', hair: '#d9dbe4' },
  { name: 'The Punk', style: 'mohawk', hair: '#53d66a' },
  { name: 'The Disco', style: 'afro', hair: '#7a3f1d' },
  { name: 'The Clown', style: 'clown', hair: '#ff5136' },
  { name: 'The Cue Ball', style: 'bald', hair: '#5a3a22' },
];
export const WIG_PRICE = 45;

export const RIDES = [
  { k: 'taxi', name: 'Retired taxi', car: 'retired taxi', style: 'taxi', price: 900, about: 'Runs. Mostly. Yours to keep' },
  { k: 'sport', name: 'The Bad Decision', car: 'Bad Decision', style: 'sport', price: 3800, about: 'Fastest thing in town, in your color' },
];
// Where the car you bought is waiting: along the curb, up the street from the taxi place
export const RIDE_SPOTS = [[38.8, 17, 0], [38.8, 11.6, 0], [38.8, 6.2, 0], [38.8, 0.8, 0], [31.2, 9, Math.PI], [31.2, 14.6, Math.PI]].map(([x, z, yaw]) => ({ x, z, yaw }));

export const SHOPS = {
  mart: {
    name: 'TIPSY MART', verb: 'Buy something', x: 15, z: 17, face: 'e', back: 1.75, card: true, sells: ['coffee', 'hotdog', 'soda', 'gascan', 'matches', 'bucket', 'paperclip'],
    who: ['Earl Buck', 'cashier', 'tired'], look: look('#e0ac7e', '#8c8c92', 'cap', '#2f7d5b', '#23232b', 1.1),
    hello: ['Coffee\'s fresh. Ish.', 'Touch it, you bought it.', 'Bathroom\'s broken. Always has been.'],
    thanks: ['Have a day.', 'No refunds.', 'Need a bag? We\'re out of bags.'],
  },
  bank: {
    name: 'FIRST TIPSY BANK', verb: 'Talk to the teller', x: 5.5, z: -11.2, face: 'n', back: 1.7, card: true,
    who: ['Rhonda Fitch', 'bank teller', 'nervous'], look: look('#f6d7be', '#b0432e', 'bun', '#3f5b45', '#2f3b57', 0.95),
    hello: ['Oh! A customer. Hi. Hello.', 'Is this a robbery? No? Great!', 'Your debt is very important to us.'],
    thanks: ['Thank you! Please leave slowly.', 'The bank loves you. Legally.', 'There. That wasn\'t so scary.'],
  },
  stuff: {
    name: 'CASH 4 STUFF', verb: 'Sell your stuff', x: -43, z: 13.75, face: 'e', sketchy: true, paint: 0x8a7a4e,
    who: ['Penny Nichols', 'buys anything', 'grumpy'], look: look('#c68b5c', '#2b1d16', 'long', '#b9812d', '#4a4238', 1.15),
    hello: ['Put it on the counter. Let me see.', 'I\'ll give you half of what it\'s worth. Half of that, actually.', 'I don\'t ask where you got it.'],
    thanks: ['Pleasure.', 'It\'s mine now. No take-backs.', 'Sold. To me.'],
    empty: 'You\'ve got nothing I want.',
  },
  wigs: {
    name: 'WIGS', verb: 'Try on a wig', x: -43, z: -15.25, face: 'e', card: true, paint: 0xe7a8c4,
    who: ['Stacy Malone', 'wig stylist', 'cool'], look: look('#9a6440', '#ff5c8a', 'mohawk', '#7a4f96', '#23232b', 0.95),
    hello: ['Running from something? Aren\'t we all.', 'Sit. Don\'t touch the merchandise.', 'New hair, new you. Cops hate it.'],
    thanks: ['Your own mother wouldn\'t know you.', 'Gorgeous. Wear it everywhere.', 'It\'s glued on. You\'ll be fine.'],
  },
  chop: {
    name: 'CHOP SHOP AUTO', verb: 'Sell a car', x: -43, z: -5.3, face: 'e', sketchy: true, paint: 0x5b5f66,
    who: ['Lenny Cruz', 'mechanic', 'shady'], look: look('#c68b5c', '#2b1d16', 'short', '#4a5b6e', '#2f3646', 1.1),
    hello: ['Leave the car by the curb and walk away.', 'Got a car for me? Whose? Never mind.', 'I fix cars. Into money.'],
    thanks: ['What car? I don\'t see a car.', 'Gone in six seconds. New record.', 'You were never here. Neither was that.'],
    empty: 'Park it out front, then we talk.',
  },
  meats: {
    name: 'VINNY\'S MEATS', verb: 'Sell some "meat"', x: -23.2, z: -37, face: 's', sketchy: true, paint: 0xd3d6d2,
    who: ['Gus Pappas', 'butcher', 'shady'], look: look('#e0ac7e', '#2b1d16', 'bald', '#d6d2c8', '#4b5a4a', 1.3, 1.04),
    hello: ['We buy meat. We don\'t ask what kind.', 'Vinny\'s not here. Vinny\'s never here.'],
    thanks: ['Beautiful cut.', 'Great fingers on this one.'],
    empty: 'I buy meat. Fresh. You find a hand lying around, you come see me.',
  },
  bail: {
    name: 'BAIL BONDS', verb: 'Bail somebody out', x: 21.43, z: -37, face: 's', card: true, paint: 0x7d6a52,
    who: ['Hank Dobbs', 'bail bondsman', 'grumpy'], look: look('#f1c9a5', '#8c8c92', 'short', '#6d2f3a', '#2f3b57', 1.2),
    hello: ['Who is it this time?', 'You cops keep me in business, you know that?'],
    thanks: ['They\'ll be out front. Go get them.', 'See you tomorrow.'],
    empty: 'Nobody you know is locked up. Give it an hour.',
  },
  donut: {
    name: 'DONUT EMERGENCY', verb: 'Buy donuts', x: 42.86, z: -37, face: 's', card: true, paint: 0xf4b9cf, sells: ['donuts', 'coffee'],
    who: ['Trish Bell', 'donut baker', 'friendly'], look: look('#f1c9a5', '#d9b36a', 'bun', '#e08bb0', '#6b5b46', 1.1),
    hello: ['What\'s your emergency, hon?', 'Glazed or jelly? Trick question. Both.', 'You\'re a cop, right? I can always tell.'],
    thanks: ['Crisis averted!', 'Share them. Or don\'t. I won\'t tell.', 'Come back soon, hon!'],
  },
  guns: {
    name: 'GUNS & BUNS', verb: 'Buy guns. Or buns', x: 37.57, z: 37, face: 'n', card: true, paint: 0x7f8a5e, sells: ['shotgun', 'vest', 'hotdog'],
    who: ['Buck Bunyan', 'sells guns and buns', 'loud'], look: look('#e0ac7e', '#a8702f', 'cap', '#c4513f', '#4b5a4a', 1.3, 1.05),
    hello: ['WELCOME TO GUNS AND BUNS! PICK ONE!', 'THE BUNS ARE FRESH! THE GUNS ARE TOO!', 'HUNTING SOMETHING? HUNGRY?'],
    thanks: ['ENJOY YOUR GUN! OR BUN!', 'ONE HAPPY CUSTOMER!', 'POINT IT AWAY FROM THE BUNS!'],
  },
  pawn: {
    name: 'MOE\'S PAWN', verb: 'See what Moe\'s got', x: 43, z: -3.6, face: 'w', sketchy: true, paint: 0x4e5a52, sells: ['scanner', 'cutters'],
    who: ['Moe', 'pawnbroker', 'shady'], look: look('#f6d7be', '#3f3352', 'short', '#3a3a44', '#23232b', 0.95, 0.96),
    hello: ['None of this is stolen. Why, who\'s asking?', 'Cash only. Cards leave tracks.', 'Fell off a truck. Several trucks.'],
    thanks: ['You didn\'t get it here.', 'No receipt. No questions.'],
  },
  rides: {
    name: 'LAST CALL TAXI', verb: 'Buy a car', x: 43, z: 31.2, face: 'w', card: true, paint: 0xd9b765,
    who: ['Rico Salt', 'used car salesman', 'shady'], look: look('#c68b5c', '#2b1d16', 'short', '#d8a23a', '#d6d2c8', 1.05),
    hello: ['What do I gotta do to put you in a car today?', 'We sell more taxis than we drive. Long story.', 'You look like somebody who makes bad decisions. I love that.'],
    thanks: ['She\'s all yours! Don\'t read the paperwork!', 'It\'s parked right there. No returns!'],
  },
  kev: {
    name: 'KEV', verb: 'Talk to Kev', x: 9.6, z: 9.1, face: 's', back: 0.6, sketchy: true, street: true, know: 1, sells: ['moongum', 'zoomies'],
    who: ['Kev', 'nobody knows', 'cool'], look: look('#9a6440', '#2b1d16', 'afro', '#4f8a5b', '#2f3b57', 0.95, 1.03),
    hello: ['Sup. You didn\'t see me. I barely see me.', 'It\'s all natural, man. I don\'t know what nature, but.', 'You\'re cool. For a cop. That\'s weird, right?'],
    thanks: ['Enjoy. Don\'t operate anything heavy. Like a car.', 'First one\'s... no, they all cost money.', 'You\'ll feel that in your knees.'],
    strange: ['Sell WHAT? I\'m just standing here, man.', 'I don\'t know you. Do I know you?', 'I only sell to friends. Not that I sell. Friends of what?'],
  },
  donny: {
    name: 'DONNY TWO-SHOES', verb: 'Talk to Donny', x: 13.4, z: -4.2, face: 'n', back: 0.6, sketchy: true, street: true, know: 1, sells: ['numbskulls', 'zoomies'],
    who: ['Donny Two-Shoes', 'shoe salesman', 'shady'], look: look('#f1c9a5', '#3f3352', 'cap', '#7a4f96', '#23232b', 1.05),
    hello: ['Shoes? What shoes? Oh, right. SHOES. Yes.', 'What size are you? In shoes. And in general.', 'Keep your voice down. The hospital can hear us.'],
    thanks: ['These go great with sneakers.', 'Pleasure doing shoes with you.', 'Don\'t take two. Fine. Take two.'],
    strange: ['I sell shoes, officer. That\'s it. SHOES.', 'You smell like a badge.', 'Come back when I know your face.'],
  },
  circle: {
    name: 'THE KNITTING CIRCLE', verb: 'Talk to Agnes', x: -36.4, z: 42.4, face: 'w', back: 1.4, sketchy: true, street: true, know: 1, sits: true, sells: ['boombox', 'tommy'],
    who: ['Agnes Bloom', 'knitting champion', 'friendly'], look: look('#f6d7be', '#d9dbe4', 'bun', '#c97a9a', '#6b5b46', 1.12, 0.94),
    hello: ['Hello, dearie. Are you eating enough?', 'Sit up straight. Now, about that favor.', 'I made you a scarf. It\'s itchy. You\'ll wear it.', 'Knit one, bury two. Oh, it\'s just a rhyme.'],
    thanks: ['Such a good kid.', 'You remind me of my nephew. He\'s gone now.', 'Lovely. Mind the blood on your shoe, dearie.'],
    strange: ['Oh, hello! Are you here for the knitting?', 'We\'re a knitting circle, dearie. We knit.', 'You look hungry. Do you have any donuts?'],
  },
};
// The ones farther away. They only need to know what they sell.
Object.assign(SHOPS, {
  burger: {
    name: 'BURGER MORGUE', verb: 'Order something', x: 120, z: -9, face: 's', card: true, paint: 0xc4473f, sells: ['hotdog', 'coffee', 'donuts'],
    who: ['Frank Coffin', 'fry cook', 'tired'], look: look('#f1c9a5', '#2b1d16', 'cap', '#c4473f', '#23232b', 1.2),
    hello: ['Welcome to Burger Morgue. We\'re out of burgers.', 'Everything here died doing what it loved.', 'You want fries with that? We\'re out of fries.'],
    thanks: ['Rest in peace. I mean, enjoy.', 'Next! Please don\'t let there be a next.', 'It\'s mostly beef.'],
  },
  coffee: {
    name: 'GROUNDS FOR ARREST', verb: 'Buy coffee', x: -42, z: -66, face: 's', card: true, paint: 0x7a5236, sells: ['coffee', 'donuts'],
    who: ['Juniper Lee', 'barista', 'cool'], look: look('#e0ac7e', '#5fa08c', 'bun', '#3a3f4a', '#6b5b46', 0.95),
    hello: ['Name for the cup? I\'m spelling it wrong anyway.', 'It\'s nine dollars. Kidding. It should be.', 'You look like a decaf person. Sorry.'],
    thanks: ['Careful, it\'s hot. Legally I have to say that.', 'Order for... Blarg?', 'See you in an hour.'],
  },
  armor: {
    name: 'VEST FRIENDS', verb: 'Look at the vests', x: 120, z: 9, face: 'n', card: true, paint: 0x4e5a52, sells: ['vest', 'scanner', 'cutters'],
    who: ['Barb Dwyer', 'sells armor', 'grumpy'], look: look('#c68b5c', '#d9b36a', 'short', '#4e5a52', '#2f3646', 1.15, 1.03),
    hello: ['Somebody shooting at you? Good. For business.', 'Try it on. I\'ll get the bat.', 'We test every vest. Ask about the last guy. Don\'t.'],
    thanks: ['If it doesn\'t work, bring it back.', 'Aim for the vest, people!', 'You two look great together.'],
  },
  gas: {
    name: 'GAS & SIP', verb: 'Buy something', x: -105, z: 18, face: 's', card: true, paint: 0xe0b03a, sells: ['coffee', 'hotdog', 'soda', 'gascan', 'matches', 'bucket', 'paperclip'],
    who: ['Dale Junior', 'pump attendant', 'weird'], look: look('#e0ac7e', '#a8702f', 'long', '#e8702c', '#2f3b57', 1.05),
    hello: ['No relation to the bar. We don\'t talk about it.', 'The hot dogs have been turning since March.', 'Cars don\'t need gas in this town. I\'ve noticed.'],
    thanks: ['Drive safe. Or whatever you do.', 'The restroom key is the size of a canoe.', 'Bye, stranger.'],
  },
  fish: {
    name: 'THE CODFATHER', verb: 'See what fell off the boat', x: 216, z: -30, face: 'e', sketchy: true, paint: 0x3f6f8a, sells: ['cutters', 'hotdog', 'shotgun'],
    who: ['Sal Mackerel', 'fishmonger', 'shady'], look: look('#c68b5c', '#2b1d16', 'bald', '#e8e2d4', '#2f3b57', 1.3, 1.02),
    hello: ['I\'m gonna make you a filet you can\'t refuse.', 'You come to me, on the day of my fish sale.', 'It\'s fresh. It was swimming on somebody\'s boat this morning.'],
    thanks: ['Someday I may ask you for a favor. Bring a cooler.', 'Sleep well. Not with the fishes.', 'You saw nothing. You smelled plenty.'],
  },
});
// In the park, next to a mushroom that's bigger than he is. He sells to anybody
SHOPS.bilbottom = {
  name: 'BILBOTTOM', verb: 'Talk to Bilbottom', x: BIL.x, z: BIL.z, face: 's', back: 0.6, sketchy: true, street: true, sells: ['shrooms'],
  who: ['Bilbottom', 'mushroom expert', 'weird'], look: look('#f1c9a5', '#d9dbe4', 'long', '#7a4f96', '#5b6b3a', 1.25, 0.88),
  hello: ['Bilbottom greets you. Bilbottom is me.', 'One for a giggle. Two for a wiggle. Three? Say hi to the goobers for me.', 'They grow where I sleep. I sleep where they grow.', 'You look like somebody who\'s stuck in ONE dimension.'],
  thanks: ['Chew. Don\'t think.', 'If a chicken with fins talks to you, do NOT talk back.', 'See you on the other side. Or this one.', 'No refunds in any dimension.'],
};
for (const [id, s] of Object.entries(SHOPS)) Object.assign(s, { id, back: s.back ?? 1.15 });

// Dale isn't one of the stores: he works for himself, he only opens at night, and he can't be robbed.
export const DALES = {
  id: 'dale', name: 'DALE\'S BAR', x: -7.7, z: 15.5, card: true, sells: ['beer', 'whiskey', 'cocktail', 'regret', 'water'],
  hello: [
    'Rough shift, huh? What are you having?', 'The usual? You don\'t have a usual. We should fix that.', 'Taps are working again. Mostly.', 'If you\'re ever in trouble, just ask. I\'ve got a back room.',
    'Table\'s free, if you want to lose at pool.', 'You can throw darts at anything in here except me.', 'Kev\'s out in the alley again. He won\'t talk to strangers.',
    'Agnes at the laundromat is the sweetest lady in town. Bring her donuts. Don\'t ask about the basement.', 'Make some friends in this town. You never know when you\'ll need a place to sleep.',
  ],
  thanks: ['Cheers.', 'Don\'t throw up on the pool table.', 'That\'s the spirit. Literally.', 'I never saw you drink that.'],
  enough: ['Water. You\'re having water.', 'That\'s enough for you, bud.', 'How many fingers am I holding up? ...No.'],
};

export const OUT = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
// Where the keeper stands, looking at the customer
export const postOf = ({ x, z, face, back }) => ({ x: x - OUT[face][0] * back, z: z - OUT[face][1] * back, yaw: { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }[face] });

// The walk-up counters: how wide the opening is to each side, how deep, and how high
export const COUNTER = { half: 1.3, deep: 1.95, top: 2.75 };

// What's behind each one. `on` puts something down: along the counter, up, and back from the street.
const row = (n, wide, make) => { for (let i = 0; i < n; i++) make((i - (n - 1) / 2) * wide, i); };
export const DECOR = {
  stuff(on) {
    on('box', -0.75, 1.85, 1.75, 0.62, 0.44, 0.3, 0x24212b); on('box', -0.75, 1.87, 1.59, 0.5, 0.32, 0.01, 0x7fd4ff, { glow: 0.5 });
    on('soft', 0.1, 1.85, 1.75, 0.34, 0.42, 0.14, 0xb5651d); on('cyl', 0.1, 2.25, 1.75, 0.05, 0.5, 0.05, 0x4a2c20);
    on('cyl', 0.62, 1.82, 1.72, 0.3, 0.36, 0.3, 0xd8b45c); on('box', 0.95, 1.78, 1.75, 0.3, 0.3, 0.28, 0x8c2f39); on('sphere', 0.98, 0.98, 1.75, 0.5, 0.5, 0.36, 0x3f76a8);
    for (const [x, y] of [[-0.9, 0.9], [-0.3, 0.8], [0.35, 0.95]]) on('box', x, y * 0.5 + 0.13, 1.7, 0.5, y, 0.36, 0xb98d5a);
  },
  wigs(on) {
    const hair = [0xff5c8a, 0xd9dbe4, 0x53d66a, 0x7a3f1d, 0xff5136, 0xffd34d];
    row(5, 0.5, (x, i) => { for (const y of [1.62, 2.18]) { on('head', x, y + 0.14, 1.78, 0.19, 0.24, 0.19, 0xf1e6d6); on('hex', x, y + 0.02, 1.78, 0.07, 0.08, 0.07, 0xf1e6d6); on('haircap', x, y + 0.24, 1.8, 0.24, 0.16, 0.24, hair[(i + (y > 2 ? 2 : 0)) % 6]); if ((i + (y > 2 ? 1 : 0)) % 2) on('limb', x, y + 0.1, 1.86, 0.24, 0.34, 0.09, hair[(i + (y > 2 ? 2 : 0)) % 6]); } });
    on('bevel', 0.86, 1.32, 0.42, 0.34, 0.42, 0.05, 0xcfe9f7, { glow: 0.15 });
  },
  chop(on) {
    row(3, 0.72, (x) => { for (const y of [0.42, 1.95]) { on('tire', x, y, 1.78, 0.64, 0.22, 0.64, 0x1c1c22, { lie: 'd' }); on('hex', x, y, 1.72, 0.32, 0.15, 0.32, 0x9aa0ae, { lie: 'd' }); } });
    on('box', -0.4, 1.2, 1.84, 1.2, 0.5, 0.04, 0xb23434);
    row(6, 0.18, (x, i) => on('box', x - 0.4, 1.2, 1.8, 0.035, 0.26 + (i % 3) * 0.06, 0.03, 0xd3d8e4)); on('bevel', 0.75, 1.24, 1.7, 0.52, 0.3, 0.36, 0x59607a);
  },
  meats(on) {
    on('hex', 0, 2.52, 1.55, 0.04, 2.5, 0.04, 0x9aa0ae, { lie: 'a' });
    row(7, 0.36, (x, i) => { on('hex', x, 2.42, 1.55, 0.02, 0.2, 0.02, 0xd3d8e4); if (i % 3 === 1) { on('limb', x, 2.02, 1.55, 0.34, 0.66, 0.24, 0xb84a42); on('hex', x, 1.66, 1.55, 0.07, 0.2, 0.07, 0xf1e6d6); } else for (let k = 0; k < 4; k++) on('limb', x, 2.26 - k * 0.17, 1.55, 0.09, 0.18, 0.09, 0x9c3a2e); });
    on('bevel', 0.7, 1.16, 0.5, 0.52, 0.06, 0.32, 0xc9a06a); on('bevel', 0.72, 1.22, 0.5, 0.24, 0.08, 0.16, 0xc4473f);
  },
  bail(on) {
    row(3, 0.62, (x) => { on('bevel', x - 0.35, 0.72, 1.75, 0.56, 1.4, 0.36, 0x59607a); for (const y of [0.4, 0.85, 1.25]) on('box', x - 0.35, y, 1.56, 0.2, 0.04, 0.03, 0xd3d8e4); });
    row(5, 0.45, (x, i) => { on('box', x, 1.95, 1.9, 0.36, 0.46, 0.03, 0xf1ead8); on('head', x, 1.98, 1.87, 0.16, 0.2, 0.04, [0xf1c9a5, 0x9a6440, 0xe0ac7e, 0x6f4529, 0xc68b5c][i]); on('haircap', x, 2.08, 1.87, 0.18, 0.08, 0.05, 0x2b1d16); on('box', x, 1.79, 1.87, 0.24, 0.06, 0.02, 0x24212b); });
  },
  donut(on) {
    const glaze = [0xff8fb8, 0x5b3423, 0xf7f3e8, 0xffc94d];
    for (const y of [1.55, 1.95, 2.35]) { on('box', 0, y - 0.04, 1.74, 2.5, 0.03, 0.36, 0xf7f3e8); row(8, 0.29, (x, i) => { on('ring', x, y + 0.085, 1.72, 0.23, 0.23, 0.24, 0xd99a55, { rot: [-0.4, 0, 0] }); on('ring', x, y + 0.092, 1.702, 0.222, 0.222, 0.2, glaze[(i + Math.round(y * 5)) % 4], { rot: [-0.4, 0, 0] }); }); } // leaning back, so you can tell they're donuts
    for (let k = 0; k < 3; k++) on('bevel', 0.92, 1.17 + k * 0.11, 0.42, 0.42, 0.1, 0.34, 0xff9fc4);
    on('dome', -0.95, 2.44, 0.9, 0.22, 0.18, 0.22, 0xff3b3b, { glow: 1.3 });
  },
  guns(on) {
    on('box', 0, 2.02, 1.9, 2.4, 1.0, 0.04, 0x8a5a34);
    for (const y of [1.72, 2.02, 2.32]) { on('box', -0.35, y, 1.84, 1.0, 0.05, 0.04, 0x25252c); on('bevel', -0.72, y - 0.05, 1.84, 0.36, 0.11, 0.05, 0x6b3f22); }
    row(2, 0.36, (x) => { for (const y of [1.85, 2.2]) { on('bevel', x + 0.7, y, 1.84, 0.22, 0.06, 0.04, 0x25252c); on('bevel', x + 0.78, y - 0.08, 1.84, 0.06, 0.14, 0.04, 0x25252c); } });
    row(5, 0.3, (x) => { on('dome', x - 0.5, 1.22, 0.42, 0.26, 0.17, 0.24, 0xd99a4e); on('dome', x - 0.5, 1.27, 0.42, 0.2, 0.1, 0.18, 0xe8b468); });
  },
  pawn(on) {
    for (const [x, y, w, h] of [[-0.8, 1.75, 0.6, 0.42], [-0.72, 2.2, 0.44, 0.34]]) { on('box', x, y, 1.76, w, h, 0.3, 0x24212b); on('box', x, y, 1.6, w - 0.1, h - 0.1, 0.01, 0x8fe9ff, { glow: 0.35 }); }
    on('cyl', 0.05, 2.15, 1.88, 0.42, 0.04, 0.42, 0xe9e4d6, { lie: 'd' }); on('box', 0.05, 2.21, 1.85, 0.025, 0.14, 0.01, 0x1c1a1f); on('box', 0.1, 2.15, 1.85, 0.1, 0.025, 0.01, 0x1c1a1f);
    on('soft', 0.7, 1.72, 1.76, 0.34, 0.42, 0.13, 0x9c2f35); on('cyl', 0.7, 2.14, 1.76, 0.05, 0.5, 0.05, 0x3d2215);
    row(4, 0.24, (x, i) => on('cyl', x - 0.5, 1.17, 0.42, 0.12, 0.04, 0.12, i % 2 ? 0xffd34d : 0xd3d8e4)); on('box', 0, 1.5, 1.74, 2.5, 0.03, 0.4, 0x4a2c20);
  },
  rides(on) {
    on('box', 0, 1.95, 1.9, 1.7, 0.8, 0.04, 0x6b4329);
    for (const y of [1.72, 1.98, 2.22]) row(7, 0.22, (x) => { on('cyl', x, y, 1.85, 0.07, 0.02, 0.07, 0xffd34d, { lie: 'd', glow: 0.2 }); on('box', x, y - 0.07, 1.85, 0.02, 0.09, 0.012, 0xd3d8e4); });
    on('box', 0.85, 1.26, 0.42, 0.46, 0.2, 0.2, 0xffd34d, { glow: 0.6 }); row(5, 0.08, (x, i) => on('box', x + 0.85, 1.22, 0.31, 0.07, 0.05, 0.01, i % 2 ? 0x1c1a1f : 0xfff4e2));
    on('cyl', 0, 2.68, 1.0, 0.5, 0.05, 0.5, 0xfff0c0, { glow: 0.8 });
  },
};

Object.assign(DECOR, {
  burger(on) {
    on('box', 0, 2.1, 1.88, 2.2, 0.7, 0.05, 0x24212b); row(4, 0.52, (x, i) => { on('dome', x, 2.22, 1.82, 0.34, 0.16, 0.08, 0xd99a4e); on('box', x, 2.1, 1.82, 0.34, 0.06, 0.06, 0x6b3f22); on('box', x, 1.95, 1.84, 0.3, 0.08, 0.02, i % 2 ? 0xffd34d : 0xf1ead8, { glow: 0.3 }); });
    on('bevel', -0.7, 0.85, 1.7, 0.9, 1.5, 0.4, 0xb0b5c4); on('bevel', 0.4, 0.8, 1.7, 0.9, 1.4, 0.4, 0x9aa0ae); on('box', 0.4, 1.52, 1.62, 0.7, 0.04, 0.4, 0x24212b);
  },
  coffee(on) {
    for (const y of [1.6, 2.1]) { on('box', 0, y, 1.78, 2.4, 0.04, 0.34, 0x8a5a34); row(8, 0.28, (x, i) => on('cup', x, y + 0.13, 1.76, 0.15, 0.2, 0.15, [0xf1ead8, 0x5fa08c, 0xd8553f][i % 3])); }
    on('bevel', -0.7, 1.4, 0.45, 0.6, 0.5, 0.36, 0xb0b5c4); on('cyl', -0.7, 1.7, 0.45, 0.16, 0.2, 0.16, 0x3b2a22); on('dome', 0.8, 1.26, 0.45, 0.4, 0.26, 0.34, 0xcfe9f7, { glow: 0.12 });
  },
  armor(on) {
    row(4, 0.58, (x, i) => { on('torso', x, 1.85, 1.75, 0.46, 0.62, 0.24, [0x3a3f4a, 0x4e5a3c, 0x2f3b57, 0xd98fb0][i]); on('box', x, 1.95, 1.61, 0.22, 0.08, 0.02, 0xf1ead8); });
    on('box', 0, 2.3, 1.8, 2.4, 0.05, 0.1, 0x59607a); on('bevel', 0.8, 1.25, 0.45, 0.24, 0.26, 0.16, 0x24212b); on('hex', 0.88, 1.5, 0.45, 0.02, 0.3, 0.02, 0x9aa0ae);
  },
  gas(on) {
    const c = [0xe3b52c, 0xc43a32, 0x2f8c4c, 0x2f55b5, 0xe07a2c]; for (const y of [0.9, 1.4, 1.9]) { on('box', 0, y, 1.78, 2.4, 0.04, 0.34, 0xd3d8e4); row(9, 0.25, (x, i) => on('bevel', x, y + 0.17, 1.76, 0.18, 0.28, 0.14, c[(i + Math.round(y * 2)) % 5])); }
    on('dome', -0.8, 1.3, 0.45, 0.5, 0.32, 0.34, 0xcfe9f7, { glow: 0.12 }); row(3, 0.14, (x) => on('limb', x - 0.8, 1.2, 0.45, 0.07, 0.26, 0.07, 0xa84a32, { lie: 'd' }));
  },
  fish(on) {
    on('box', 0, 1.18, 0.4, 2.3, 0.1, 0.5, 0xe4f2f8, { glow: 0.12 });
    row(5, 0.42, (x, i) => { on('soft', x, 1.28, 0.4, 0.36, 0.12, 0.16, [0x8fb8c4, 0xe08a5a, 0x9aa0ae][i % 3]); on('cone', x + 0.2, 1.28, 0.4, 0.14, 0.12, 0.05, 0x59707a); });
    on('box', 0, 2.1, 1.88, 2.2, 0.06, 0.05, 0x5b4030); row(4, 0.5, (x) => { on('soft', x, 1.8, 1.8, 0.16, 0.56, 0.1, 0x7fa0b0); on('hex', x, 2.09, 1.8, 0.02, 0.1, 0.02, 0xd3d8e4); });
  },
});

// The gas pumps out front of GAS & SIP
export const PUMPS = [-5, 5].map((x) => ({ x: SHOPS.gas.x + x, z: SHOPS.gas.z + 14 }));

// The two you can walk around in
export const MART = { x0: 12, x1: 27, z0: 5, z1: 21, h: 4.4 };
export const BANK = { x0: -1, x1: 12, z0: -21, z1: 1, h: 4.4 };
export const inStore = (x, z) => [MART, BANK].some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);

// ---- What they look like ----------------------------------------------------------------
// `rnd` is this file's own set of random numbers, so changing a shelf doesn't change the rest of the city.
export function buildStores({ box, deco, solid, show, signs, lights, spots, MAT, CURB, rnd }) {
  const t = 0.3, floor = CURB + 0.01, wood = { mat: MAT.wood }, tile = { mat: MAT.tile };
  const of = (list) => list[Math.floor(rnd() * list.length)];
  const SNACKS = [0xe3b52c, 0xc43a32, 0x2f8c4c, 0x2f55b5, 0xe07a2c, 0xd94f8a, 0x45b8c4, 0xf1ead8];
  for (const s of Object.values(SHOPS)) if (!s.street) spots.push({ id: `shop:${s.id}`, kind: 'shop', shop: s.id, x: s.x + OUT[s.face][0] * 0.05, y: 1.2, z: s.z + OUT[s.face][1] * 0.05 });

  // A front wall with a door in the middle and a window on each side. `windows` is [from, to, bottom, top].
  const shell = ({ x0, x1, z0, z1, h }, color, o, front, door, windows) => {
    const wall = (a, y0, b, c, y1, d) => box(a, y0, b, c, y1, d, color, o);
    const [za, zb] = front === 's' ? [z1 - t, z1] : [z0, z0 + t], [ya, yb] = front === 's' ? [z0, z0 + t] : [z1 - t, z1];
    let from = x0;
    for (const [a, b, lo, hi] of [windows[0], [door[0], door[1], 0, 2.75], windows[1]]) {
      wall(from, 0, za, a, h, zb);
      wall(a, hi, za, b, h, zb);
      if (lo) {
        wall(a, 0, za, b, lo, zb);
        solid(a, lo, za, b, hi, zb, { glass: true });
        for (let k = 0; k <= 3; k++) deco(a + ((b - a) * k) / 3 - 0.04, lo, za + 0.1, a + ((b - a) * k) / 3 + 0.04, hi, zb - 0.1, 0x2c2d36);
        deco(a, hi - 0.06, za + 0.1, b, hi, zb - 0.1, 0x2c2d36); deco(a, lo, za + 0.06, b, lo + 0.06, zb - 0.06, 0x2c2d36);
      }
      from = b;
    }
    wall(from, 0, za, x1, h, zb);
    for (const x of door) deco(x - 0.07, CURB, za - 0.04, x + 0.07, 2.75, zb + 0.04, 0x2c2d36);
    wall(x0, 0, ya, x1, h, yb);
    wall(x0, 0, z0 + t, x0 + t, h, z1 - t);
    wall(x1 - t, 0, z0 + t, x1, h, z1 - t);
  };
  const lamp = (x, y, z, color, power, radius, wide = 0.9) => {
    deco(x - wide, y, z - 0.16, x + wide, y + 0.07, z + 0.16, color === 'cold' ? 0xeaf6ff : 0xfff0d0, { glow: 1.5 });
    lights.push({ x, y: y - 0.35, z, color: color === 'cold' ? [0.82, 0.93, 1.0] : [1.0, 0.86, 0.62], power, radius, inside: true });
  };

  // ---- Tipsy Mart ---------------------------------------------------------------------
  {
    const { x0, x1, z0, z1, h } = MART, back = 9.6, top = 3.3;
    shell(MART, 0x9c5a4a, { mat: MAT.brick }, 's', [18.6, 20.4], [[12.9, 18.1, 0.85, 2.7], [20.9, 26.1, 0.85, 2.7]]);
    deco(x0, 0, z0, x1, floor, z1, 0xc9c4b2, tile);
    box(x0 + t, 0, back - 0.2, x1 - t, h, back, 0xd9d2bd, { mat: MAT.rough });
    deco(x0 + t, top, back, x1 - t, top + 0.08, z1 - t, 0xb9b6ac);
    for (const [a, b] of [[x0 + t, x0 + t + 0.02], [x1 - t - 0.02, x1 - t]]) { deco(a, 0, back, b, top, z1 - t, 0xd9d2bd, { mat: MAT.rough }); deco(a - 0.004, 1.02, back, b + 0.004, 1.16, z1 - t, 0x2f7d5b); }
    for (const x of [14.8, 19.5, 24.2]) for (const z of [12, 17.6]) lamp(x, top - 0.07, z, 'cold', 1.35, 7.5);

    // Drinks, all along the back
    box(13, CURB, back, 26.4, 2.45, back + 0.7, 0x24272f);
    signs.push({ text: 'COLD DRINKS · WARM BEER', w: 7, h: 0.36, face: 's', color: '#8dffbd', x: 19.7, y: 2.68, z: back + 0.03 });
    for (let d = 0; d < 6; d++) {
      const a = 13.2 + d * 2.18;
      deco(a, 0.35, back + 0.7, a + 2.02, 2.3, back + 0.715, 0x5f8fa8, { glow: 0.35 });
      for (let y = 0; y < 4; y++) {
        deco(a, 0.42 + y * 0.47, back + 0.71, a + 2.02, 0.45 + y * 0.47, back + 0.735, 0x24272f);
        for (let k = 0; k < 7; k++) if (rnd() > 0.1) show('cyl', a + 0.18 + k * 0.275, 0.62 + y * 0.47, back + 0.74, 0.15, 0.3, 0.06, of(SNACKS), { glow: 0.25 });
      }
      deco(a - 0.05, 0.3, back + 0.7, a, 2.35, back + 0.76, 0x3a3e4a); deco(a + 1.86, 1.0, back + 0.73, a + 1.9, 1.7, back + 0.79, 0xd3d8e4);
    }
    // Two rows of shelves full of snacks
    for (const z of [12.9, 15.6]) {
      box(17.6, CURB, z - 0.12, 24.6, 1.5, z + 0.12, 0x8d9099);
      solid(17.6, 0, z - 0.42, 24.6, 0.6, z + 0.42);
      for (const s of [-1, 1]) for (let y = 0; y < 3; y++) {
        const shelf = 0.24 + y * 0.43, deep = y ? 0.32 : 0.42;
        deco(17.6, shelf - 0.03, z + (s < 0 ? -deep : 0.12), 24.6, shelf, z + (s < 0 ? -0.12 : deep), 0xb9bcc6);
        for (let x = 17.8; x < 24.4; x += 0.29) {
          if (rnd() < 0.08) continue;
          const tall = 0.17 + rnd() * 0.15, wide = 0.1 + rnd() * 0.06, zz = z + s * (deep - 0.11);
          if (rnd() < 0.3) show('cyl', x, shelf + tall / 2, zz, wide * 1.2, tall, wide * 1.2, of(SNACKS), { glow: 0.06 });
          else deco(x - wide, shelf, zz - 0.07, x + wide, shelf + tall, zz + 0.07, of(SNACKS), { glow: 0.06 });
        }
      }
      for (const x of [17.6, 24.6]) deco(x - 0.04, CURB, z - 0.42, x + 0.04, 1.56, z + 0.42, 0x2f7d5b);
    }
    // The counter. Nobody but Earl gets back there
    box(14.2, CURB, 14, 15, 1.02, z1 - t, 0x3f5b4a);
    deco(14.12, 1.02, 13.9, 15.1, 1.09, z1 - t, 0xd8d3c4);
    box(x0 + t, CURB, 13.9, 14.2, 1.02, 14.25, 0x3f5b4a);
    deco(15, 0.2, 14.1, 15.02, 0.34, z1 - t - 0.1, 0xe3b52c);
    deco(14.35, 1.09, 18.05, 14.8, 1.27, 18.55, 0x2a2d38); deco(14.4, 1.27, 18.1, 14.62, 1.52, 18.5, 0x2a2d38); // the register
    deco(14.62, 1.3, 18.14, 14.63, 1.48, 18.46, 0x9dffb0, { glow: 0.8 });
    deco(14.28, 1.09, 14.75, 14.92, 1.16, 15.75, 0x59607a); // hot dogs that have seen things
    for (let i = 0; i < 6; i++) show('cyl', 14.36 + i * 0.1, 1.2, 15.25, 0.055, 0.8, 0.055, 0xa8472f, { rot: [Math.PI / 2, 0, 0] });
    for (const z of [14.76, 15.74]) deco(14.28, 1.16, z - 0.01, 14.92, 1.42, z + 0.01, 0xd8b45c);
    deco(14.28, 1.42, 14.75, 14.92, 1.46, 15.75, 0xc43a32, { glow: 0.25 });
    deco(14.3, 1.09, 19.35, 14.85, 1.75, 19.95, 0x33363f); deco(14.85, 1.45, 19.45, 14.86, 1.68, 19.85, 0xffb347, { glow: 0.7 }); // coffee
    show('cyl', 14.72, 1.2, 19.65, 0.17, 0.2, 0.17, 0x3e261c);
    for (let y = 0; y < 3; y++) {
      deco(x0 + t, 1.2 + y * 0.42, 14.7, 12.62, 1.23 + y * 0.42, 19.8, 0x8d9099);
      for (let z = 14.85; z < 19.7; z += 0.24) if (rnd() > 0.07) deco(12.36, 1.23 + y * 0.42, z - 0.08, 12.56, 1.23 + y * 0.42 + 0.16 + rnd() * 0.12, z + 0.08, of(SNACKS), { glow: 0.12 });
    }
    signs.push({ text: `COFFEE $${GOODS.coffee.price} · HOT DOG $${GOODS.hotdog.price}`, w: 3.6, h: 0.4, face: 'e', color: '#fff4e2', x: 14.66, y: 2.92, z: 17 });
    deco(14.55, 2.66, 15.1, 14.64, 3.18, 18.9, 0x2f7d5b);
    // Everything else a person needs at 3 AM
    box(22.4, CURB, 18.7, 25.4, 0.95, 19.75, 0xe9ecf2); deco(22.5, 0.95, 18.8, 25.3, 0.97, 19.65, 0x9fd8f0, { glow: 0.45 });
    signs.push({ text: 'ICE CREAM (OLD)', w: 2.3, h: 0.3, face: 'n', color: '#2f55b5', x: 23.9, y: 0.6, z: 18.69 });
    box(26, CURB, 12.2, x1 - t, 1.0, 14.6, 0x3a3e4a); // slushies
    [0xff4f7a, 0x3fa8ff, 0x7be04a].forEach((c, i) => { deco(26.05, 1.0, 12.35 + i * 0.75, 26.6, 1.75, 12.95 + i * 0.75, c, { glow: 0.55 }); deco(26.02, 1.75, 12.32 + i * 0.75, 26.62, 1.84, 12.98 + i * 0.75, 0x24272f); });
    signs.push({ text: 'NO REFUNDS. NO RESTROOM. NO.', w: 3.4, h: 0.3, face: 'w', color: '#8c1f2b', x: x1 - t - 0.03, y: 2.3, z: 16.8 });
    for (const [a, r] of [[-0.16, 0.22], [0.16, -0.22]]) show('box', 21.2 + a, 0.42, 17.2, 0.03, 0.62, 0.36, 0xf2c521, { rot: [0, 0, r] });
  }

  // ---- First Tipsy Bank ---------------------------------------------------------------
  {
    const { x0, x1, z0, z1, h } = BANK, back = -6.6, cream = 0xe0d6bd, brass = 0xc9a54a, dark = 0x4a2c20;
    shell(BANK, 0xc2b08a, { mat: MAT.rough }, 'n', [4.6, 6.4], [[0.1, 3.7, 0.9, 2.75], [7.3, 10.9, 0.9, 2.75]]);
    deco(x0, 0, z0, x1, floor, z1, 0xd8d0bd, tile);
    deco(4.75, floor, z0 + 0.1, 6.25, floor + 0.012, -12.1, 0x7a2533);
    box(x0 + t, 0, back, x1 - t, h, back + 0.2, cream);
    for (const [a, b] of [[x0 + t, x0 + t + 0.02], [x1 - t - 0.02, x1 - t]]) { deco(a, 0, z0 + t, b, h, back, cream); deco(a - 0.01, 0, z0 + t, b + 0.01, 1.0, back, dark, wood); }
    for (const [x, z] of [[5.5, -18.2], [1.4, -14.6], [9.6, -14.6], [2.2, -8.6], [8.8, -8.6]]) {
      show('hex', x, h - 0.35, z, 0.055, 0.7, 0.055, brass);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; show('puff', x + Math.cos(a) * 0.42, h - 0.72, z + Math.sin(a) * 0.42, 0.18, 0.2, 0.18, 0xfff0d0, { glow: 1.7 }); }
      show('ring', x, h - 0.82, z, 0.96, 0.96, 0.06, brass, { rot: [Math.PI / 2, 0, 0] });
      lights.push({ x, y: h - 1.1, z, color: [1.0, 0.86, 0.62], power: 1.5, radius: 8, inside: true });
    }
    // The counter goes all the way across, with bars on top. There's a gap to talk through
    box(x0 + t, CURB, -11.2, x1 - t, 1.08, -10.4, dark, wood);
    deco(x0 + t, 1.08, -11.32, x1 - t, 1.15, -10.3, 0xe9e2d0);
    for (const [a, b] of [[x0 + t, 4.75], [6.25, x1 - t]]) {
      for (let x = a + 0.12; x < b; x += 0.19) show('cyl', x, 1.72, -10.85, 0.035, 1.15, 0.035, brass);
      deco(a, 2.28, -10.92, b, 2.36, -10.78, brass);
      solid(a, 1.15, -10.92, b, 2.36, -10.78, { glass: true });
    }
    for (const x of [4.75, 6.25]) deco(x - 0.06, 1.15, -10.95, x + 0.06, 2.95, -10.75, dark, wood);
    deco(x0 + t, 2.95, -10.98, x1 - t, 3.55, -10.72, dark, wood);
    signs.push({ text: 'TELLER', w: 1.4, h: 0.36, face: 'n', color: '#ffe9a8', x: 5.5, y: 3.25, z: -11 });
    signs.push({ text: 'LOANS: YES', w: 2, h: 0.32, face: 'n', color: '#ffe9a8', x: 1.7, y: 3.25, z: -11 });
    signs.push({ text: 'MERCY: NO', w: 2, h: 0.32, face: 'n', color: '#ffe9a8', x: 9.3, y: 3.25, z: -11 });
    deco(5.95, 1.15, -10.85, 6.15, 1.4, -10.75, 0x20222b); show('cyl', 4.98, 1.19, -10.95, 0.1, 0.07, 0.1, brass); // a bell nobody answers
    // The vault
    const v = { x: 9.2, y: 1.65, z: back - 0.02 }, flat = { rot: [Math.PI / 2, 0, 0] };
    show('hex', v.x, v.y, v.z, 3.05, 0.18, 3.05, 0x555c76, flat); show('hex', v.x, v.y, v.z - 0.15, 2.55, 0.22, 2.55, 0x9aa2b2, flat); show('hex', v.x, v.y, v.z - 0.28, 1.52, 0.12, 1.52, 0x7d8494, flat);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; show('hex', v.x + Math.cos(a) * 1.08, v.y + Math.sin(a) * 1.08, v.z - 0.27, 0.14, 0.09, 0.14, 0xd8dde8, flat); }
    show('ring', v.x, v.y, v.z - 0.42, 1.02, 1.02, 0.08, brass);
    for (let k = 0; k < 3; k++) show('box', v.x, v.y, v.z - 0.41, 0.96, 0.07, 0.07, brass, { rot: [0, 0, (k * Math.PI) / 3] });
    show('puff', v.x, v.y, v.z - 0.43, 0.22, 0.22, 0.18, brass);
    signs.push({ text: 'NOTHING IN HERE', w: 2.6, h: 0.3, face: 'n', color: '#4a2c20', x: v.x, y: 3.5, z: back - 0.02 });
    signs.push({ text: `INTEREST: ${MONEY.interest * 100}% A DAY`, w: 3.6, h: 0.42, face: 'n', color: '#8c1f2b', x: 2.2, y: 2.9, z: back - 0.02 });
    signs.push({ text: 'READ THE FINE PRINT', w: 1.5, h: 0.16, face: 'n', color: '#8c1f2b', x: 2.2, y: 2.55, z: back - 0.02 });
    box(1.2, CURB, -8.5, 3, 0.85, -7.7, 0x77614a, wood); deco(1.8, 0.85, -8.15, 2.4, 1.28, -8.08, 0x20222b); deco(2.5, 0.85, -8.4, 2.85, 1.0, -8, 0xe9e4d6);
    // Waiting in line
    for (const x of [3.9, 7.1]) {
      for (let z = -18.4; z <= -13.2; z += 1.7) { show('hex', x, 0.6, z, 0.06, 0.95, 0.06, brass); show('cone', x, 0.17, z, 0.32, 0.1, 0.32, brass); show('puff', x, 1.1, z, 0.11, 0.11, 0.11, brass); }
      for (let z = -17.55; z < -13.2; z += 1.7) for (const [d, y] of [[-0.6, 0.93], [-0.3, 0.84], [0, 0.8], [0.3, 0.84], [0.6, 0.93]]) show('hex', x, y, z + d, 0.07, 0.44, 0.07, 0x8c1f2b, { rot: [Math.PI / 2 - d * 0.5, 0, 0] });
      solid(x - 0.05, 0, -18.45, x + 0.05, 1.05, -13.25, { glass: true });
    }
    box(x0 + t + 0.02, CURB, -17.6, 0.5, 1.02, -14.8, 0x6b4329, wood); deco(x0 + t, 1.02, -17.7, 0.58, 1.08, -14.7, 0xe9e2d0);
    for (const z of [-17, -16.2, -15.4]) { deco(-0.3, 1.08, z - 0.14, 0.2, 1.09, z + 0.14, 0xf7f3e8); show('hex', 0.35, 1.16, z, 0.02, 0.16, 0.02, 0x2f55b5); }
    signs.push({ text: 'FREE PEN (ONE)', w: 2, h: 0.28, face: 'e', color: '#4a2c20', x: x0 + t + 0.04, y: 1.75, z: -16.2 });
    signs.push({ text: 'YOUR MONEY IS OUR MONEY', w: 3.6, h: 0.34, face: 'w', color: '#4a2c20', x: x1 - t - 0.04, y: 2.3, z: -16 });
    for (const z of [-18.6, -17.2, -15.8, -14.4]) { show('bevel', 11, 0.42, z, 0.72, 0.5, 0.76, 0x3f5b45); show('bevel', 11.35, 0.82, z, 0.22, 0.8, 0.76, 0x34503c); solid(10.7, 0, z - 0.34, 11.5, 0.62, z + 0.34); }
    for (const [x, z] of [[-0.3, -19.9], [11.3, -20], [-0.2, -12.4], [11.2, -12.4]]) {
      show('cup', x, 0.36, z, 0.54, 0.52, 0.54, 0x945238); solid(x - 0.22, 0, z - 0.22, x + 0.22, 0.62, z + 0.22);
      show('puff', x, 1.05, z, 0.66, 0.96, 0.66, 0x4b8c48); show('puff', x + 0.1, 1.55, z - 0.06, 0.44, 0.56, 0.44, 0x5da256);
    }
  }
}
