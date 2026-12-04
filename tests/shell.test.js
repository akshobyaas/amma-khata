import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TABS, tabFromHash } from '../src/views/shell.js';

test('five tabs in order', () => {
  assert.deepEqual(TABS.map(t => t.id), ['home', 'spends', 'amma', 'bike', 'more']);
});
test('hash picks a tab, anything else falls back to home', () => {
  assert.equal(tabFromHash('#bike'), 'bike');
  assert.equal(tabFromHash('#add'), 'home');
  assert.equal(tabFromHash(''), 'home');
  assert.equal(tabFromHash('#setup-owner'), 'home');
});
