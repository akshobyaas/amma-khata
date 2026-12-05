import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchMode } from '../src/launch.js';

test('back tap (#add) opens only the add box for him', () => {
  assert.equal(launchMode('owner', '#add', false), 'add-only');
});
test('"Open on quick add" opens only the add box on a plain launch', () => {
  assert.equal(launchMode('owner', '', true), 'add-only');
  assert.equal(launchMode('owner', '#spends', true), 'app');
});
test('normal launches and Amma always get the app', () => {
  assert.equal(launchMode('owner', '', false), 'app');
  assert.equal(launchMode('owner', '#home', false), 'app');
  assert.equal(launchMode('amma', '#add', true), 'app');
});
