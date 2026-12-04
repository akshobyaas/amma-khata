import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAT_ICONS, hasIcon } from '../src/icons.js';
import { CATEGORIES } from '../src/spending.js';

test('every category and the tab bar have a real icon', () => {
  for (const c of [...CATEGORIES, 'To tag']) assert.ok(hasIcon(CAT_ICONS[c]), c);
  for (const n of ['house', 'receipt-text', 'heart-handshake', 'motorbike', 'settings-2', 'plus']) assert.ok(hasIcon(n), n);
});
