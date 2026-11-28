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
