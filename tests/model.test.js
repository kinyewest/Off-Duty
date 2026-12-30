import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readModel, packModel } from '../scripts/model.js';
import { MADE } from '../client/made.js';

const folder = new URL('../models/', import.meta.url);

test('client/made.js is up to date with the model files', () => {
  const files = fs.readdirSync(folder).filter((f) => f.endsWith('.glb'));
  assert.deepEqual(Object.keys(MADE).sort(), files.map((f) => f.slice(0, -4)).sort());
  for (const f of files) assert.deepEqual(MADE[f.slice(0, -4)], packModel(readModel(fs.readFileSync(new URL(f, folder)))), f);
});

test('models are light, and fit in a box of 1 by 1 by 1', () => {
  for (const [name, [corners, triangles]] of Object.entries(MADE)) {
    const c = new Int16Array(new Uint8Array(Buffer.from(corners, 'base64')).buffer), t = new Uint16Array(new Uint8Array(Buffer.from(triangles, 'base64')).buffer);
    assert.ok(t.length / 3 <= 6000, `${name} is too heavy`);
    assert.ok(t.every((i) => i < c.length / 3), name);
    assert.ok(Math.max(...c) >= 32766 && Math.min(...c) <= -32766, name);
  }
});

test('something that isn\'t a model gets turned down', () => assert.throws(() => readModel(Buffer.from('this is not a model at all')), /Not a .glb/));
