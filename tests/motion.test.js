import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easeOut, between } from '../src/motion.js';

test('easeOut starts at 0, ends at 1 and moves fastest at the start', () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.ok(easeOut(0.25) > 0.25);
});
test('between interpolates from one number to another', () => {
  assert.equal(between(5210, 3460, 0), 5210);
  assert.equal(between(5210, 3460, 1), 3460);
  assert.equal(between(0, 100, 0.5), 50);
});

import { slideDir, morph } from '../src/motion.js';

test('slideDir says which way a screen should slide', () => {
  assert.equal(slideDir(0, 2), 'left');
  assert.equal(slideDir(3, 1), 'right');
  assert.equal(slideDir(1, 1), 'none');
});

test('morph runs the update directly when view transitions are missing', async () => {
  let n = 0;
  await morph(() => { n++; }, { doc: {} , reduced: false });
  assert.equal(n, 1);
});

test('morph skips the view transition when motion is reduced', async () => {
  let n = 0, used = false;
  const doc = { startViewTransition: () => { used = true; return { finished: Promise.resolve() }; } };
  await morph(() => { n++; }, { doc, reduced: true });
  assert.equal(n, 1);
  assert.equal(used, false);
});

test('morph uses the view transition when it can', async () => {
  let used = false;
  const doc = { startViewTransition: fn => { used = true; fn(); return { finished: Promise.resolve() }; } };
  let n = 0;
  await morph(() => { n++; }, { doc, reduced: false });
  assert.equal(used, true);
  assert.equal(n, 1);
});
