import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../server/sim.js';
import { TOWNSFOLK, MORE_TOWNSFOLK } from '../server/people.js';

test('everybody in town has a name of their own, because it goes in front of what they say', () => {
  const everyone = [...TOWNSFOLK, ...MORE_TOWNSFOLK].map(([name]) => name);
  assert.equal(new Set(everyone).size, everyone.length);
  const sim = new Sim({ seed: 3 });
  for (let i = 0; i < 20 * 120; i++) {
    sim.step(1 / 20);
    if (i % 200) continue;
    const names = [...sim.npcs.values()].map((n) => n.name);
    assert.ok(!names.includes('Somebody'), `after ${i / 20} seconds`);
  }
});
