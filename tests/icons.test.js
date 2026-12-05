import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT_ICONS, hasIcon, iconMarkup, WEIGHTS } from '../src/icons.js';
import { CATEGORIES } from '../src/spending.js';

test('every category and the tab bar have a real icon', () => {
  for (const c of [...CATEGORIES, 'To tag']) assert.ok(hasIcon(CAT_ICONS[c]), c);
  for (const n of ['house', 'receipt-text', 'heart-handshake', 'motorbike', 'settings-2', 'plus']) assert.ok(hasIcon(n), n);
});

test('icons are Phosphor shapes with regular, bold, fill and duotone weights', () => {
  assert.deepEqual(WEIGHTS, ['regular', 'bold', 'fill', 'duotone']);
  for (const n of ['house', 'motorbike', 'fuel', 'plus']) for (const w of WEIGHTS) {
    const m = iconMarkup(n, w);
    assert.match(m, /^<path /, n + ' ' + w);
    assert.doesNotMatch(m, /<svg|stroke-width/, n + ' ' + w);
  }
  assert.match(iconMarkup('fuel', 'duotone'), /opacity="0.2"/);
  assert.notEqual(iconMarkup('house', 'regular'), iconMarkup('house', 'fill'));
});

test('unknown icon or weight falls back instead of breaking', () => {
  assert.equal(iconMarkup('nope', 'regular'), iconMarkup('circle-dashed', 'regular'));
  assert.equal(iconMarkup('house', 'thin'), iconMarkup('house', 'regular'));
});
