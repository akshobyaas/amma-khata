import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, resolveTheme } from '../src/theme.js';

test('Amma always gets the light theme', () => {
  assert.equal(resolveTheme('amma', 'dark'), 'light');
  assert.equal(resolveTheme('amma', null), 'light');
});

test('owner defaults to dark and keeps a valid saved choice', () => {
  assert.equal(resolveTheme('owner', null), 'dark');
  assert.equal(resolveTheme('owner', 'light'), 'light');
  assert.equal(resolveTheme('owner', 'pink'), 'dark');
});

test('palette: pitch black / milk white bases, same gold and red accents', () => {
  assert.equal(THEMES.dark.base, '#000000');
  assert.equal(THEMES.light.base, '#FAF7F0');
  for (const k of ['dark', 'light']) {
    assert.equal(THEMES[k].gold, '#D4A646');
    assert.equal(THEMES[k].red, '#B3122E');
  }
});
