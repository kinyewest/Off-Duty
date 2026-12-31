// What makes looking around and walking feel smooth.

// Your mouse and your screen don't tick at the same time: some frames get two mouse moves and some get none, and that
// looks like stutter. So a turn is spread over the next few hundredths of a second. None of it gets lost.
export class Turn {
  yaw = 0; pitch = 0;
  add(yaw, pitch) { this.yaw += yaw; this.pitch += pitch; }
  take(dt) {
    const k = 1 - Math.exp(-60 * dt), out = [this.yaw * k, this.pitch * k];
    this.yaw -= out[0]; this.pitch -= out[1];
    return out;
  }
  clear() { this.yaw = this.pitch = 0; }
}

// Something with a bit of weight to it: `s` is [where it is, how fast it's going], and it settles at `to`.
export function spring(s, to, dt, stiff = 170, drag = 20) {
  for (let left = Math.min(dt, 0.1); left > 1e-6;) {
    const h = Math.min(left, 0.008);
    s[1] += ((to - s[0]) * stiff - s[1] * drag) * h;
    s[0] += s[1] * h;
    left -= h;
  }
  return s[0];
}

// How high your head is while you walk, 0 to 1. Round at the bottom too, so a step never snaps.
export const step = (walk) => (1 - Math.cos(walk * 2)) / 2;
