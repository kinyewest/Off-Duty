// The game has to quit when you close its window, and only then.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { watchWindow, browserEnv } from '../server/window.js';

// A pretend browser on a pretend clock
function setup(t) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offduty-window-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lock = path.join(dir, 'lockfile'), browser = new EventEmitter();
  const w = {
    quits: [], loaded: false, browser,
    start: () => watchWindow(browser, lock, () => w.loaded, (why) => w.quits.push(why)),
    open: () => fs.writeFileSync(lock, ''),
    shut: () => fs.rmSync(lock),
    end: () => browser.emit('exit', 0),
    seconds: (n) => { for (let i = 0; i < n * 10; i++) t.mock.timers.tick(100); },
    staysOn: () => { w.seconds(600); assert.deepEqual(w.quits, [], 'the game quit while its window was open'); },
    quitsOnClose: () => { w.shut(); w.seconds(1.5); assert.deepEqual(w.quits, [undefined]); },
  };
  return w;
}

test('closing the window quits the game', (t) => {
  const w = setup(t);
  w.start();
  w.open();
  w.loaded = true;
  w.staysOn();
  w.quitsOnClose(); // even though Edge itself takes a few more seconds to end
});

test('Edge restarting itself does not quit the game', (t) => {
  const w = setup(t);
  w.start();
  w.end(); // the Edge we started ends right away...
  w.seconds(8);
  w.open(); // ...and another one shows the window
  w.loaded = true;
  w.staysOn();
  w.quitsOnClose();
});

test('Edge restarting itself halfway through opening does not quit the game', (t) => {
  const w = setup(t);
  w.start();
  w.open();
  w.seconds(2);
  w.shut();
  w.end();
  w.seconds(8);
  w.open();
  w.loaded = true;
  w.staysOn();
  w.quitsOnClose();
});

test('starting the game while an old window is still open', (t) => {
  const w = setup(t);
  w.open();
  w.start();
  w.end(); // Edge hands over to the one that's already running
  w.loaded = true;
  w.staysOn();
  w.quitsOnClose();
});

test('a slow PC gets all the time it needs', (t) => {
  const w = setup(t);
  w.start();
  w.seconds(120);
  w.open();
  w.loaded = true;
  w.staysOn();
});

test('says so if the window never opens', (t) => {
  const w = setup(t);
  w.start();
  w.end();
  w.seconds(25);
  assert.deepEqual(w.quits, [], 'gave up too soon');
  w.seconds(300);
  assert.equal(w.quits.length, 1);
  assert.match(w.quits[0], /did not open/);
});

test('says why if the browser cannot be started', (t) => {
  const w = setup(t);
  w.start();
  w.browser.emit('error', new Error('blocked'));
  w.seconds(300);
  assert.equal(w.quits.length, 1);
  assert.match(w.quits[0], /blocked/);
});

test('a browser without a lock file still quits the game when it closes', (t) => {
  const w = setup(t);
  w.start();
  w.loaded = true;
  w.staysOn();
  w.end();
  w.seconds(1.5);
  assert.deepEqual(w.quits, [undefined]);
});

test('the Windows setting that makes Edge restart is not passed on', () => {
  assert.deepEqual(browserEnv({ __COMPAT_LAYER: 'DetectorsAppHealth', Path: 'x' }), { Path: 'x' });
});
