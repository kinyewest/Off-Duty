// Every number you might want to tweak lives here. Distances are meters, times are seconds.

export const MAX_PLAYERS = 6; // you + up to 5 friends
export const TICK_RATE = 20;

// The clock. It only runs in the morning and at night: work and sleep get skipped.
// Times of day are minutes after midnight, and keep counting up past it, so 28 * 60 is 4 AM.
export const DAY = {
  minute: 3, // how many real seconds one minute on the clock takes
  wake: 7 * 60,
  work: 9 * 60, // be at the station by now
  evening: 18 * 60, // after work, at Dale's. From here to the end is 30 real minutes
  nightShift: 21 * 60, // when more cops come out
  lastCall: 27 * 60, // a reminder to go to bed
  end: 28 * 60, // the night's over, wherever you are
  nod: 1.4, // how long you're lying down before it skips ahead, in real seconds
};

export const PLAYER = {
  radius: 0.32,
  height: 1.75,
  eye: 1.62,
  crouchEye: 1.05,
  walk: 3.8,
  sprint: 6.3,
  crouch: 1.9,
  jump: 5.0,
  gravity: 15,
  hp: 100,
  regenDelay: 6,
  regenRate: 12,
  respawn: 4,
  reach: 2.6,
};

export const GUN = {
  mag: 12,
  cooldown: 0.17,
  reload: 1.4,
  range: 90,
  body: 34,
  head: 100,
};

export const SHOTGUN = {
  mag: 4,
  cooldown: 0.9,
  reload: 2.1,
  range: 45,
  body: 15, // each pellet
  head: 24,
  pellets: 8,
  spread: 0.055,
};
export const GUNS = { gun: GUN, shotgun: SHOTGUN };

export const TASER = {
  range: 9,
  cooldown: 3,
  stun: 4,
  playerStun: 2.5,
  peeChance: 0.4,
};

export const COP = {
  count: 5,
  night: 3, // this many more after dark
  shift: 15, // seconds between them walking out of the station
  hp: 120,
  walk: 1.6,
  run: 5.3,
  sight: 38,
  fov: Math.cos((65 * Math.PI) / 180), // sees 65 degrees to each side
  closeSense: 5, // notices a wanted player this close, even from behind
  grabRange: 1.5,
  grabTime: 1.0,
  gunRange: 22,
  gunCooldown: 1.0,
  gunDamage: 13,
  taserRange: 6.5,
  taserCooldown: 6,
  respawn: 25,
};

export const PED = {
  count: 22,
  hp: 70,
  walk: 1.35,
  run: 4.4,
  witnessRange: 28,
  callDelay: [4, 7], // how long a witness runs before phoning the cops
  callTime: 3, // how long the call takes (your window to stop it)
  respawn: 18,
};

export const WANTED = {
  duration: 600, // 10 minutes, restarts whenever a cop sees you
  lostAfter: 4, // cops stop knowing exactly where you are after this
  searchTime: 20,
};

export const CUFFS = {
  reach: 2.4,
  timeLimit: 12, // how long you can fiddle with someone's wrists
  struggle: 14, // Space presses to wriggle free before the first cuff clicks
  pipeLeash: 1.3,
  personLeash: 1.8,
  dragSpeed: 5,
  ripTime: 1.6, // how long you have to sprint against the cuffs before your hand comes off
  pinsOne: 3, // lock-picking is easier with a free hand
  pinsBoth: 5,
  npcFreeAfter: 90,
};

export const JAIL = {
  sentence: 180, // how long until they let you go on their own
  morning: 25, // ...and how long you still have to sit there if you slept it off
  doorOpen: 12, // the cell door swings shut again after this
  rebuild: 100, // how long the hole in the wall stays after someone drives through it
  pins: 4,
};

export const TALK = {
  seconds: 10, // to pick an answer
  bribe: 20,
  bigBribe: 100, // if you shot somebody
  retry: 20, // how long a cop ignores you after a bad attempt from the cell
  shoveTime: 1.8,
};

export const CAR = {
  long: 4.4,
  wide: 1.9,
  axle: 1.35, // the wheels are this far in front of and behind the middle
  top: 21, // meters per second, before the style below changes it
  reverse: 7,
  accel: 8,
  brake: 14,
  handbrake: 5,
  roll: 3.5, // how quickly a car with nobody driving slows down
  steer: 0.6, // how far the front wheels turn, in radians
  grip: 16, // how hard you can corner before the tires let go
  slide: 0.72, // how much of that is left once they have
  drift: 0.22, // back tires with the handbrake on
  bounce: 0.18,
  squirm: 6, // how eagerly a car that's caught on a corner slides off it
  hp: 100,
  hurt: 4, // crashes harder than this damage the car
  hurtPeople: 9, // ...and harder than this, the people in it
  runOver: 2.5, // getting hit slower than this is just a shove
  smash: 8, // how fast you have to hit the back of the jail
  knock: 1.8, // how fast you have to hit a trash can
  reach: 1.7, // how close you have to be to get in
  bail: 4.5, // jump out faster than this and it hurts
  traffic: 6, // cars with townsfolk driving them
  cruise: 8.5, // how fast they go
  tow: 120, // an abandoned car nobody can see goes home after this
};

// What kinds of cars there are. The numbers multiply the ones above, and `roof` is how high it is
// and where it starts and ends, front to back.
export const CAR_STYLES = {
  sedan: { top: 1, accel: 1, grip: 1, mass: 1, roof: [1.5, -0.42, 1.18] },
  taxi: { top: 0.96, accel: 0.95, grip: 1, mass: 1, roof: [1.5, -0.42, 1.18] },
  police: { top: 1.14, accel: 1.2, grip: 1.06, mass: 1.1, roof: [1.5, -0.42, 1.18] },
  sport: { top: 1.24, accel: 1.35, grip: 1.08, mass: 0.9, roof: [1.48, -0.3, 1.05] },
  van: { top: 0.84, accel: 0.8, grip: 0.9, mass: 1.45, roof: [1.78, -0.6, 2.08] },
};

// One for each player, so you can tell your friends apart: your shirt, your front door and your blanket.
export const PLAYER_COLORS = ['#d8553f', '#3f86c4', '#e0b03a', '#53a05f', '#9458b5', '#e08bb0'];

export const UNIFORM = { shirt: '#2b3f73', pants: '#1d2540', style: 'police' };

export const INVENTORY = { hotbar: 3, bag: 9 };

// `click` is what clicking does while you're holding it, for things that aren't weapons.
export const ITEMS = {
  gun: { name: 'Gun' },
  shotgun: { name: 'Shotgun' },
  taser: { name: 'Taser' },
  wallet: { name: 'Wallet', click: 'Click to drop some cash' },
  walkie: { name: 'Walkie-talkie' },
  cuffs: { name: 'Handcuffs' },
  key: { name: 'Handcuff key' },
  paperclip: { name: 'Paperclip' },
  hand: { name: 'Severed hand' },
  cash: { name: 'Cash' },
  coffee: { name: 'Coffee', click: 'Click to drink it' },
  hotdog: { name: 'Hot dog', click: 'Click to eat it' },
  donuts: { name: 'Box of donuts', click: 'Click to eat, or bribe a cop' },
  scanner: { name: 'Police scanner' },
  cutters: { name: 'Bolt cutters' },
};

export const STARTING_ITEMS = ['gun', 'taser', 'wallet', 'walkie', 'cuffs', 'cuffs'];
export const STARTING_CASH = 27;
export const CARD_LIMIT = 5000; // owe this much and the card stops working until you've paid it ALL back

export const MONEY = {
  pay: 120, // for a day at the station
  interest: 0.1, // how much your debt grows every morning
  advance: 100, // cash you can get from your card at the bank, once a day...
  fee: 20, // ...and what that costs
  bail: 300,
  hospital: 200, // for putting your hand back on. Goes on your card, even if it's blocked
  newHand: 350, // ...or somebody else's, if you didn't bring yours
  pockets: [4, 38], // how much cash people carry
  copPockets: [12, 50],
  till: [70, 160], // what's in a store's register every night...
  bankTill: [400, 700], // ...and at the bank
  tip: 20, // how much a click with your wallet drops
  most: 9999, // the bank stops counting here
  chop: 0.8, // every car you sell in one night is worth this much of the one before
  scrap: 240, // seconds until a sold car is back on the street
  robReach: 5, // how close you have to be to rob somebody...
  mugTime: 0.8, // ...and how many seconds you have to aim at them,
  tillTime: 3, // for what's in a register,
  bankTime: 6, // or at the bank
};

export const FOOD = {
  hotdog: 60, // health, right away
  donuts: 40,
  coffee: 60, // seconds
  rush: 1.25, // how much faster coffee makes you
  vest: 100, // damage a vest takes for you
};
