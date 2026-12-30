// People you'll always find in the same place, and the places that only open up for friends.
import { FRIENDS, MOB } from './config.js';

// How well somebody knows you: 0 not at all, 1 a bit, 2 a friend, 3 a best friend
export const levelOf = (points = 0) => FRIENDS.levels.filter((n) => points >= n).length;
export const hearts = (points) => '♥'.repeat(levelOf(points)) + '♡'.repeat(FRIENDS.levels.length - levelOf(points));

const look = (skin, hair, style, shirt, pants, wide = 1, size = 1) => ({ skin, hair, style, shirt, pants, wide, size });
const N = 0, S = Math.PI, E = -Math.PI / 2, W = Math.PI / 2;

// Lucky's Laundry, on the southwest corner. It's a real laundromat. Mostly.
export const LAUNDRY = { x0: -46, x1: -32.4, z0: 37, z1: 47.6, h: 4.4, door: -42.86 };
export const inLaundry = (x, z) => x > LAUNDRY.x0 && x < LAUNDRY.x1 && z > LAUNDRY.z0 - 0.1 && z < LAUNDRY.z1;
// Where Agnes wants her cars: at the curb right outside
export const DROP = { x: -42.4, z: 30.6, r: 5 };

// Places to hide. The owner of each one stands next to it, and lets you in once you're friends.
// `x, z` is the door and `yaw` is which way it faces. The last one is Agnes's, and she wants to see some work first.
export const HIDEOUTS = [
  { id: 'hotel', who: ['Omar Haddad', 'hotel clerk', 'tired'], look: look('#c68b5c', '#2b1d16', 'short', '#6d2f3a', '#23232b', 1), name: 'the hotel', x: 0, z: 37, yaw: N },
  { id: 'mattress', who: ['Walt Humphrey', 'mattress king', 'loud'], look: look('#f1c9a5', '#a8702f', 'short', '#d8a23a', '#2f3b57', 1.3, 1.04), name: 'Mattress Kingdom', x: -37.57, z: -37, yaw: S },
  { id: 'tattoo', who: ['Tina Vance', 'tattoo artist', 'cool'], look: look('#e0ac7e', '#53d66a', 'mohawk', '#23232b', '#4b5a4a', 0.95), name: 'the tattoo place', x: 0, z: -37, yaw: S },
  { id: 'noodle', who: ['Yuki Tan', 'noodle chef', 'friendly'], look: look('#f6d7be', '#2b1d16', 'bun', '#d6d2c8', '#4a4238', 0.95, 0.97), name: 'the Noodle Hole', x: -43, z: 13.75, yaw: E },
  { id: 'gym', who: ['Milo Grant', 'gym owner', 'loud'], look: look('#9a6440', '#2b1d16', 'bald', '#c4513f', '#23232b', 1.35, 1.06), name: 'Tiny Gym', x: 43, z: 19.6, yaw: W },
  { id: 'basement', who: ['Agnes Bloom'], jobs: MOB.couch, name: 'Agnes\'s basement', x: -34.2, z: LAUNDRY.z1, yaw: N },
];
export const hideout = (id) => HIDEOUTS.find((h) => h.id === id);
// Which way is out of that door
export const outOf = (h) => ({ x: -Math.sin(h.yaw), z: -Math.cos(h.yaw) });

// What's behind those doors. The rooms are way outside of town, so nobody can look in.
export const ROOM = { wide: 7, deep: 6, h: 3 };
HIDEOUTS.forEach((h, i) => {
  const x = 1000 + i * 14, z = 0;
  h.room = {
    x0: x, x1: x + ROOM.wide, z0: z, z1: z + ROOM.deep, door: { x: x + 1.5, z: z + ROOM.deep },
    spots: [[1.5, 4.7], [2.7, 4.4], [1.4, 3.6], [2.6, 3.3], [3.7, 4.2], [3.6, 3.1]].map(([a, b]) => ({ x: x + a, z: z + b })),
    beds: [{ x: x + 6.24, y: 0.62, z: z + 1.4, yaw: S }, { x: x + 5.1, y: 0.2, z: z + 1.4, yaw: S }],
  };
});
export const ROOMS = { x0: 999, x1: 999 + HIDEOUTS.length * 14, z0: -1, z1: ROOM.deep + 1, h: ROOM.h };
// Which of them you're in, if any
export const lairAt = (x, z) => (x < ROOMS.x0 ? undefined : HIDEOUTS.find(({ room: r }) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1));

// Everybody who hangs around in the same spot without running a store. The ones above stand next to their door.
export const REGULARS = [
  ...HIDEOUTS.filter((h) => !h.jobs).map((h) => { const o = outOf(h); return { who: h.who, look: h.look, x: h.x + o.x * 1.05 + o.z * 1.75, z: h.z + o.z * 1.05 - o.x * 1.75, yaw: h.yaw }; }),
  { who: ['Dot Willis', 'laundromat owner', 'friendly'], look: look('#6f4529', '#2b1d16', 'afro', '#5aa39a', '#2f3b57', 1.2), x: -40.6, z: 40.3, yaw: N },
  { who: ['Ethel Crumb', 'retired, from what she won\'t say', 'grumpy'], look: look('#e0ac7e', '#c3c8d4', 'bun', '#7a4f96', '#4a4238', 1.15, 0.95), x: -35.9, z: 44.2, yaw: 0.62, sits: true },
  { who: ['Mabel Ruiz', 'can\'t hear you', 'weird'], look: look('#c68b5c', '#eceef4', 'long', '#4f8a5b', '#3f3352', 1.05, 0.93), x: -35.9, z: 40.6, yaw: 2.52, sits: true },
];

// Where you might wake up after one drink too many
export const LOST = [
  { x: -1.4, z: 3.2, text: 'You wake up next to a dumpster. It\'s still warm.' },
  { x: 4.9, z: 7.4, text: 'You wake up behind the pool table. Somebody drew a mustache on you.' },
  { x: 5.5, z: -22.4, text: 'You wake up outside the bank, holding a pen. It\'s not your pen.' },
  { x: -44.2, z: 44.6, text: 'You wake up in the laundromat. You smell amazing.' },
  { x: 21.4, z: 45.4, text: 'You wake up in the lobby of your building. So close.' },
  { x: 21.5, z: -22.4, text: 'You wake up outside the hospital. They didn\'t want you.' },
  { x: -29, z: -20, text: 'You wake up on a street corner. A pigeon is judging you.' },
  { x: 14, z: 3, text: 'You wake up in an alley with one shoe on. No, wait. Both.' },
];
