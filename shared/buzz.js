// What being drunk or high does to you. The server uses this for your shots, and the game window for the rest.
// `s` is what the server knows about you: { drunk, high, trip, slow, rush }
import { BUZZ, DRUGS, FOOD } from './config.js';

// From 0, which is fine, to 1, which is really not
export const wobble = ({ drunk = 0, high = 0 }) => Math.max(0, Math.min(1, (drunk + high - BUZZ.wobble) / (100 - BUZZ.wobble)));
// How fast your legs go, compared to normal
export const legs = ({ rush = 0, trip = {}, slow = 0 }) => (rush > 0 ? FOOD.rush : 1) * (trip.zoomies > 0 ? DRUGS.zoomies.speed : slow > 0 ? DRUGS.zoomies.slow : 1);
// What the meter calls it
export const howDrunk = (n) => (n >= 90 ? 'ONE MORE AND YOU\'RE OUT' : n >= BUZZ.wasted ? 'WASTED' : n >= BUZZ.driving ? 'DRUNK' : n >= BUZZ.wobble ? 'TIPSY' : 'FEELING GOOD');
