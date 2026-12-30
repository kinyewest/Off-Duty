// Voices come in bumps: nothing for a moment, then three pieces at once. Queue evens that out, and Gate decides
// whether what the microphone hears is somebody talking. Neither one touches the real sound card, so tests can run them.
export const RATE = 48000; // samples a second. Everything about voices uses this
const ms = (n) => (n * RATE) / 1000, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// How loud a piece of sound is, in decibels. 0 is as loud as it gets, and a quiet room is around -60.
export function loudness(piece) {
  let sum = 0;
  for (const v of piece) sum += v * v;
  return 10 * Math.log10(sum / piece.length + 1e-9);
}

// One person's voice on its way to your ears. It waits a moment before it starts playing. If it runs dry in the middle
// of a sentence the Wi-Fi is bumpy, so from then on it waits longer. If it has fallen behind it plays a little faster.
const SHORTEST = ms(60), LONGEST = ms(200);
export class Queue {
  constructor() {
    this.ring = new Float32Array(RATE);
    this.at = this.end = 0; // what's still to play is in between
    this.wait = SHORTEST;
    this.playing = false;
    this.speed = 1;
    this.last = 0;
    this.quiet = Infinity; // how long nothing has played
    this.waited = this.started = this.seen = 0;
    this.least = Infinity;
  }
  get left() { return this.end - this.at; }

  push(piece) {
    if (!this.playing && this.left <= 0) {
      this.wait = this.quiet < ms(250) ? Math.min(LONGEST, this.wait + ms(25)) : Math.max(SHORTEST, this.wait - ms(10));
      this.at = this.end = this.waited = 0;
    }
    for (const v of piece) this.ring[this.end++ % RATE] = v;
    if (this.left > ms(700)) this.at = this.end - this.wait; // hopelessly behind
  }

  pull(out) {
    if (!this.playing) {
      this.quiet += out.length;
      if (this.left > 0) this.waited += out.length;
      // "Yo" is too short to ever fill it up, so it doesn't wait for more forever
      if (this.left <= 0 || (this.left < this.wait && this.waited < this.wait)) return this.fade(out, 0);
      this.playing = true;
      this.speed = 1;
      this.started = this.seen = 0;
      this.least = Infinity;
    }
    for (let i = 0; i < out.length; i++) {
      if (this.left < 1) {
        this.playing = false;
        this.quiet = 0;
        return this.fade(out, i);
      }
      const n = Math.floor(this.at), part = this.at - n, a = this.ring[n % RATE], b = this.left > 1 ? this.ring[(n + 1) % RATE] : a;
      out[i] = this.last = (a + (b - a) * part) * Math.min(1, ++this.started / 150); // starting at full blast would click
      this.at += this.speed;
    }
    this.least = Math.min(this.least, this.left);
    if ((this.seen += out.length) < ms(500)) return;
    // What was never used in the last half a second is only making them sound late
    this.speed = 1 + 0.1 * clamp((this.least - this.wait + ms(15)) / ms(60), 0, 1);
    if (this.speed === 1) this.at = Math.round(this.at);
    this.seen = 0;
    this.least = Infinity;
  }

  // Stopping dead would click too
  fade(out, from) { for (let i = from; i < out.length; i++) out[i] = this.last *= 0.94; }
}

// Is somebody talking, or is that just the fan? It knows how quiet your room gets, and you have to be louder than that.
export class Gate {
  constructor() { this.lows = []; this.low = 0; this.n = this.row = this.left = 0; }
  // `db` is how loud the latest piece was. Goes on for half a second after you stop, or every pause would cut you off.
  hear(db) {
    this.low = Math.min(this.low, db);
    const room = Math.min(this.low, ...this.lows);
    if (++this.n === 25) {
      this.lows.push(this.low);
      if (this.lows.length > 6) this.lows.shift();
      this.low = this.n = 0;
    }
    this.row = db > clamp(room + 12, -55, -32) ? this.row + 1 : 0; // a mouse click is over before it counts
    if (this.row >= 3) this.left = 25;
    else if (this.left) this.left--;
    return this.left > 0;
  }
}
