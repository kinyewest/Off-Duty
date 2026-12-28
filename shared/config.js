// Every number you might want to tweak lives here. Distances are meters, times are seconds.

export const MAX_PLAYERS = 6; // you + up to 5 friends
export const TICK_RATE = 20;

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

export const TASER = {
  range: 9,
  cooldown: 3,
  stun: 4,
  playerStun: 2.5,
  peeChance: 0.4,
};

export const COP = {
  count: 5,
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

export const INVENTORY = { hotbar: 3, bag: 9 };

export const ITEMS = {
  gun: { name: 'Gun' },
  taser: { name: 'Taser' },
  wallet: { name: 'Wallet' },
  walkie: { name: 'Walkie-talkie' },
  cuffs: { name: 'Handcuffs' },
};

export const STARTING_ITEMS = ['gun', 'taser', 'wallet', 'walkie', 'cuffs', 'cuffs'];
export const STARTING_CASH = 27;
export const CARD_LIMIT = 5000;
