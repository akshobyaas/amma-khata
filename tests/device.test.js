import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessDeviceName } from '../src/device.js';

test('uses the phone model when Chrome reports one', () => {
  assert.equal(guessDeviceName({ model: 'SM-S948B', userAgent: 'Mozilla/5.0 (Linux; Android 16)' }), 'SM-S948B');
});
test('falls back to the kind of device', () => {
  assert.equal(guessDeviceName({ model: '', userAgent: 'Mozilla/5.0 (Linux; Android 16; K)' }), 'Android phone');
  assert.equal(guessDeviceName({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }), 'Windows laptop');
  assert.equal(guessDeviceName({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' }), 'iPhone');
  assert.equal(guessDeviceName({ userAgent: 'Something else' }), 'This device');
});
