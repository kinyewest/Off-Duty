import test from 'node:test';
import assert from 'node:assert/strict';
import { Turn, spring, step } from '../client/feel.js';

// A mouse that reports 125 times a second, moving steadily, on a screen that draws `fps` times a second
function turning(fps) {
  const turn = new Turn(), frames = [];
  let sent = 0, got = 0;
  for (let f = 1; f <= fps; f++) {
    while ((sent + 1) / 125 <= f / fps) { sent++; turn.add(0.01, 0.002); }
    const [yaw] = turn.take(1 / fps);
    got += yaw;
    frames.push(yaw);
  }
  return { turn, frames: frames.slice(20), sent, got };
}

test('turning is even when the mouse and the screen are out of step', () => {
  const { frames } = turning(165), mean = frames.reduce((a, b) => a + b) / frames.length;
  assert.ok(Math.min(...frames) > mean * 0.7, 'no frame stands still');
  assert.ok(Math.max(...frames) < mean * 1.3, 'no frame jumps');
});

test('no part of a turn gets lost, at any frame rate', () => {
  for (const fps of [30, 60, 165]) {
    const { turn, sent, got } = turning(fps);
    assert.ok(Math.abs(got + turn.yaw - sent * 0.01) < 1e-9);
    for (let i = 0; i < fps / 5; i++) turn.take(1 / fps);
    assert.ok(Math.abs(turn.yaw) < 1e-4, 'and it catches up right away');
  }
});

test('the hands settle, even on a slow computer', () => {
  for (const dt of [1 / 165, 1 / 60, 0.1]) {
    const s = [0, 0];
    for (let t = 0; t < 2; t += dt) assert.ok(Math.abs(spring(s, 1, dt)) < 1.2);
    assert.ok(Math.abs(s[0] - 1) < 0.01);
  }
});

test('a step has no sharp corner at the bottom', () => {
  assert.equal(step(0), 0);
  assert.ok(Math.abs(step(0.02) - 2 * step(0) + step(-0.02)) < 0.002);
});
