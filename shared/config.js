// Every number you might want to tweak lives here. Distances are meters, times are seconds.

export const MAX_PLAYERS = 6; // you + up to 5 friends
export const TICK_RATE = 20;
export const NET = 14; // goes up when players with an older version can't join anymore

// The city is big, so people nobody can see move to where somebody can. Distances from the closest player.
export const CROWD = {
  peds: [38, 85, 105], // pedestrians show up this far away, at least and at most, and leave once they're this far
  cops: [50, 90, 115],
  cars: [70, 125, 150],
  sight: 165, // your PC only hears about people and cars closer than this
};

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
// Agnes sells these. You didn't hear it from me.
export const TOMMY = {
  mag: 30,
  cooldown: 0.09,
  reload: 2.4,
  range: 60,
  body: 15,
  head: 32,
  auto: true, // keeps going while you hold the button
};
// Only works in another dimension
export const BLASTER = { mag: 40, cooldown: 0.105, reload: 1.1, range: 70, body: 11, head: 11, auto: true };
export const GUNS = { gun: GUN, shotgun: SHOTGUN, tommy: TOMMY, blaster: BLASTER };

// The boombox: it plays a song, and then it doesn't.
export const BOOM = {
  throw: 9.5, // how fast it leaves your hand
  fuse: 3,
  radius: 6.5,
  damage: 130, // right next to it. It gets weaker the farther away you are
  push: 12,
  bounce: 0.38,
};

// Gas and matches
export const FIRE = {
  can: 15, // splashes in a full gas can
  fill: 12, // dollars for a full can...
  splash: 3, // ...and for pouring some on the floor, right out of the pump
  puddle: 0.7, // how big one splash is, in meters
  biggest: 1.8,
  most: 140, // puddles in the whole city
  dry: 240, // seconds until a puddle is gone
  burn: 9, // how long one burns
  spread: 0.16, // how long it takes to get to the next one
  blows: 5, // this many splashes in one place go BOOM
  person: 2.5, // how long you're on fire after you get out of it
  hurt: 16, // damage every second
  car: 14, // the same, for a car
  match: 10, // how long a match burns
  matches: 8, // in a box
  toss: 4, // how far you can throw one
  fuse: 3.5, // after a match goes in a gas tank
  start: 1.8, // after somebody starts a car with junk in the tank
  junk: ['soda', 'hotdog', 'donuts'], // things that don't belong in there
  pump: 150, // seconds until a pump that blew up is fixed
  pumpBoom: 1.5,
};

export const TASER = {
  range: 9,
  cooldown: 3,
  stun: 4,
  playerStun: 2.5,
  peeChance: 0.4,
};

export const COP = {
  count: 7,
  night: 5, // this many more after dark
  shift: 15, // seconds between them walking out of the station
  hp: 120,
  walk: 1.6,
  run: 4.9,
  sight: 28,
  knows: 13, // ...but one who isn't chasing you yet has to be this close to recognize you
  aim: 1.8, // seconds before the first shot
  chasers: 5, // more than this don't join in, unless you run right into them
  shooters: 2, // only this many shoot at once. The rest just yell
  radio: 70, // once one of them sees you, everybody this close joins in
  fov: Math.cos((55 * Math.PI) / 180), // sees 55 degrees to each side
  closeSense: 3.5, // notices a wanted player this close, even from behind
  ears: 9, // turns around if you do something bad this close
  grabRange: 1.5,
  grabTime: 1.7,
  gunRange: 18,
  gunCooldown: 1.4,
  gunDamage: 9,
  taserRange: 6.5,
  taserCooldown: 9,
  respawn: 25,
};

export const PED = {
  count: 38, // not counting the ones who always hang around in the same spot
  hp: 70,
  walk: 1.35,
  run: 4.4,
  witnessRange: 17,
  callDelay: [8, 12], // how long a witness runs before phoning the cops
  callTime: 5, // how long the call takes (your window to stop it)
  respawn: 18,
};

export const WANTED = {
  duration: 75, // seconds, restarts whenever a cop sees you
  worse: 120, // ...if you shot somebody
  lostAfter: 2.5, // cops stop knowing exactly where you are after this
  searchTime: 10,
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
  sentence: 120, // how long until they let you go on their own
  extra: 40, // ...and how much longer if they found something on you that you shouldn't have
  morning: 25, // ...and how long you still have to sit there if you slept it off
  doorOpen: 12, // the cell door swings shut again after this
  rebuild: 100, // how long the hole in the wall stays after someone drives through it
  pins: 4,
};

export const TALK = {
  seconds: 10, // to pick an answer
  bribe: 20,
  bigBribe: 100, // if you shot somebody
  hugeBribe: 250, // if you broke out of jail
  lookAway: 40, // to a cop who isn't after you yet
  blind: 180, // how long a cop you paid sees nothing at all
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
  traffic: 16, // cars with townsfolk driving them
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

// ---- Dale's ---------------------------------------------------------------------------
// How much each drink does to you. The drunk meter goes up to 100.
export const DRINKS = { beer: 14, whiskey: 24, cocktail: 32, regret: 58, water: -30 };
export const BUZZ = {
  fade: 0.2, // how much wears off every second
  cutoff: 80, // Dale won't serve you anything stronger than water after this
  wobble: 18, // from here on your aim, your feet and your steering start to go
  aim: 0.11, // how far off your shots can go when it's really bad, in radians
  driving: 40, // cops can tell when somebody this far gone is behind the wheel
  wasted: 72,
  out: 100, // lights out
  sleep: 4.5, // seconds
  after: 48, // what's left in you when you wake up
  food: 8, // eating something helps a bit
  coffee: 15, // coffee helps more
  hungover: 40, // go to bed with more than this in you, and the morning is going to hurt
  headache: 100, // for this many seconds, or until you've had coffee or water
  round: 40, // drinks for everybody in the bar
};
// What Kev and Donny sell. It's all made up, and it all comes with a catch.
export const DRUGS = {
  zoomies: { high: 38, seconds: 45, speed: 1.45, crash: 14, slow: 0.62 }, // very fast, and then very slow
  moongum: { high: 34, seconds: 60, gravity: 0.3 },
  numbskulls: { high: 44, seconds: 60, armor: 0.35, later: 0.4 }, // you feel this much right away, and some of the rest when it wears off
  shrooms: { high: 34, seconds: 60 }, // one is nice, two is weird, and three is TRIP
};
// The dimension you go to when you've had enough of Bilbottom's mushrooms
export const TRIP = {
  enough: 90, // how high you have to be
  delay: 1.6, // seconds until it hits
  seconds: 120, // and then you're back
  quiet: 3.5, // before the first goober
  hatch: [1.5, 0.5], // seconds between goobers, at the start and at the end
  most: 18, // at the same time, and more if you're with friends
  mother: 75,
  after: 40, glow: 20, // how high you still are when you're back, and for how long it shows
};
// Booze and junk food fill up a meter, out of 100. When it's full you can throw up on people.
export const VOMIT = {
  fills: { beer: 18, whiskey: 24, cocktail: 30, regret: 60, hotdog: 35, donuts: 30, soda: 20, water: -30 },
  settle: 15, // seconds after your last bite or sip until it starts going down
  fade: 1.2, // how much goes away every second after that
  hold: 30, // how long you can keep it in once it's full. Then it comes out by itself
  seconds: 0.9, // how long it keeps coming, so you can turn and get more than one person
  reach: 3.4,
  wide: Math.cos((30 * Math.PI) / 180),
  sober: 15, // you're this much less drunk afterwards
  blind: 5, // seconds until a cop can see again
  goo: 45, // how long it stays on people
};
// What's in the sewer, and what you can do with it if you own a bucket
export const GUNK = {
  scoop: 1.8, // how far you can reach into it
  reach: 3.8, wide: Math.cos((34 * Math.PI) / 180), // where it goes when you dump it
  blind: 7, // seconds until a cop can see again
  finds: ['cash', 'cash', 'cash', 'cash', 'cash', 'cash', 'paperclip', 'beer', 'whiskey', 'donuts', 'matches', 'cutters', 'zoomies', 'walkie', 'bucket'], // things that wash up down there
  cash: [15, 90],
};
export const CUE = { reach: 2.1, damage: 22, cooldown: 0.65, snaps: 6 }; // it breaks after this many good hits

// ---- Getting to know people -------------------------------------------------------------
export const FRIENDS = {
  levels: [20, 50, 100], // they know you, you're friends, you're best friends
  best: 12, // saying just the right thing, and you get to say two things
  okay: 5,
  bad: -4,
  gift: 12,
  favorite: 30,
  again: 60, // seconds until you can have another real talk with the same person
  seconds: 14, // to pick what to say
  deal: 0.8, // what friends pay
  sale: 2, // for every time you buy something from them
  round: 9, // for buying everybody a drink
  hate: -30, // they won't even talk to you anymore
  puked: -20, hurt: -45, robbed: -35, tased: -25, cuffed: -20, killed: -120,
  favor: [15, 40], // best friends slip you some cash, once a day
};

// ---- The Knitting Circle ----------------------------------------------------------------
export const MOB = {
  time: 330, // seconds to get a job done
  deliver: 90, collect: 80, zap: 130, car: 190, // what they pay
  boombox: 1, couch: 2, tommy: 3, // how many jobs until Agnes trusts you with these
  file: 400, // what it costs to make your police file disappear. Works even after a jailbreak
  sight: 16, // how close a cop has to be to see what you're holding
};

// ---- Playing with friends somewhere else --------------------------------------------------
export const ONLINE = {
  meet: 'wss://offduty-meet.tipsycity.workers.dev', // where PCs find each other. See online/README.md. Empty: only on the same Wi-Fi
};

// ---- Talking to each other -------------------------------------------------------------
export const VOICE = {
  reach: 28, // how far your voice carries. A walkie-talkie works all over town
  close: 2.5, // getting any closer than this doesn't make you louder
  bits: 32000, // how much sound you send every second you're talking
  piece: 0.02, // ...in pieces this long, in seconds
  most: 400, // bytes in one piece. Anything bigger isn't a voice
  rate: 60, // most pieces a second from one player
  near: 1, radio: 2, // how you're hearing somebody. 3 is both at once
};

export const SAVE = {
  slots: 5,
  every: 15, // seconds between saves
  people: 40, // how many friends it remembers
  version: 1, // goes up when old versions of the game can't read our saves anymore
};

// One for each player, so you can tell your friends apart: your shirt, your front door and your blanket.
export const PLAYER_COLORS = ['#d8553f', '#3f86c4', '#e0b03a', '#53a05f', '#9458b5', '#e08bb0'];

export const UNIFORM = { shirt: '#2b3f73', pants: '#1d2540', style: 'police' };

// `stash` is the slot number of your prison wallet. It comes after all the pockets, and cops never look there.
export const INVENTORY = { hotbar: 3, bag: 9, stash: 12 };
// What it takes to make a cop forget about you
export const bribePrice = (wanted) => [TALK.lookAway, TALK.bribe, TALK.bigBribe, TALK.hugeBribe][wanted];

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
  soda: { name: 'Soda', click: 'Click to drink it, or put it in a gas tank' },
  gascan: { name: 'Gas can', click: 'Hold click to pour it out' },
  matches: { name: 'Matches', click: 'Click to light one' },
  bucket: { name: 'Bucket', click: 'Click by the gunk in the sewer to fill it up' },
  scanner: { name: 'Police scanner' },
  cutters: { name: 'Bolt cutters' },
  beer: { name: 'Beer', click: 'Click to drink it' },
  whiskey: { name: 'Whiskey', click: 'Click to drink it' },
  cocktail: { name: 'Tipsy Sunrise', click: 'Click to drink it' },
  regret: { name: 'The Regret', click: 'Click to drink it, if you must' },
  water: { name: 'Water', click: 'Click to drink it' },
  darts: { name: 'Darts', click: 'Hold to aim, let go to throw' },
  cue: { name: 'Pool cue', click: 'Click to swing it' },
  // `hot` means you shouldn't let a cop see you with it
  zoomies: { name: 'Zoomies', click: 'Click to take them', hot: true },
  moongum: { name: 'Moon Gum', click: 'Click to chew it', hot: true },
  numbskulls: { name: 'Numbskulls', click: 'Click to eat them', hot: true },
  package: { name: 'Agnes\'s package', hot: true },
  boombox: { name: 'Boombox', click: 'Click to throw it. Then run', hot: true },
  tommy: { name: 'Tommy gun', hot: true },
  shrooms: { name: 'Mushrooms', click: 'Click to eat one. How many is too many?', hot: true },
  blaster: { name: 'Goober blaster' },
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
  soda: 15,
  coffee: 60, // seconds
  rush: 1.25, // how much faster coffee makes you
  vest: 100, // damage a vest takes for you
};
