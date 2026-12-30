import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readModel, packModel, shapesIn, frontIn } from '../scripts/model.js';
import { MADE, FRONT } from '../client/made.js';
import { face, EYES, MOUTHS, BEARDS, IRISES, SHEET, hairNumber } from '../client/faces.js';

const folder = new URL('../models/', import.meta.url);

test('client/made.js is up to date with the model files', () => {
  const files = fs.readdirSync(folder).filter((f) => f.endsWith('.glb'));
  const fresh = Object.assign({}, ...files.map((f) => shapesIn(f.slice(0, -4), fs.readFileSync(new URL(f, folder)))));
  assert.deepEqual(Object.keys(MADE).sort(), Object.keys(fresh).sort());
  for (const name in fresh) assert.deepEqual(MADE[name], packModel(fresh[name]), name);
  assert.deepEqual(FRONT, frontIn(MADE.phead));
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

test('the default person comes in parts, together about as heavy as the whole', () => {
  const parts = ['phead', 'ptorso', 'ppelvis', 'pupper', 'plower', 'phand', 'pthigh', 'pshin', 'pshoe', 'psole'];
  for (const p of parts) assert.ok(MADE[p], p);
  const heavy = (name) => Buffer.from(MADE[name][1], 'base64').length / 6;
  // Everything but the head, body and hips gets drawn twice
  const all = parts.reduce((sum, p, i) => sum + heavy(p) * (i < 3 ? 1 : 2), 0);
  assert.ok(all < 3500, `${all} triangles for one person`);
});

test('every face has its own number, and they all fit on the sheet', () => {
  assert.ok(EYES.length + MOUTHS.length + BEARDS.length <= SHEET * 4);
  const seen = new Set();
  for (const e of EYES) for (const m of MOUTHS) for (const b of BEARDS) IRISES.forEach((_, i) => seen.add(face(e, m, b, i)));
  assert.equal(seen.size, EYES.length * MOUTHS.length * BEARDS.length * IRISES.length);
  assert.ok([...seen].every((n) => n >= 16 && n < 2 ** 24 && Math.fround(n) === n));
  assert.throws(() => face('open', 'mustard'), /no mustard/);
  assert.equal(hairNumber([1, 1, 1]), 32767);
});
