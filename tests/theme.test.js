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

test('palette: black / white bases, golden amber and strong red accents', () => {
  assert.equal(THEMES.dark.base, '#000000');
  assert.equal(THEMES.light.base, '#FFFFFF');
  for (const k of ['dark', 'light']) {
    assert.equal(THEMES[k].gold, '#FFBA08');
    assert.equal(THEMES[k].red, '#C50022');
  }
});

test('the stylesheet uses the new palette and none of the old one', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  for (const hex of ['#FFBA08', '#C50022', '#FFFFFF', '#000000']) assert.ok(css.includes(hex), hex);
  for (const old of ['#D4A646', '#B3122E', '#6D001A', '#FAF7F0', '212, 166, 70']) assert.ok(!css.includes(old), old);
});
