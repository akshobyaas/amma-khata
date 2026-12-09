import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayLabel, marginDate } from '../src/views/data.js';

test('day labels: Today, Yesterday, a date, and No date', () => {
  assert.equal(dayLabel('2026-12-05', '2026-12-05'), 'Today');
  assert.equal(dayLabel('2026-12-04', '2026-12-05'), 'Yesterday');
  assert.equal(dayLabel(null, '2026-12-05'), 'No date');
  assert.match(dayLabel('2026-11-13', '2026-12-05'), /13 Nov/);
  assert.match(dayLabel('2025-11-13', '2026-12-05'), /2025/);
});
test('the ledger margin shows the day and short month; undated entries show a dash', () => {
  assert.deepEqual(marginDate('2026-12-09'), { day: '9', mon: 'Dec' });
  assert.deepEqual(marginDate('2026-11-13'), { day: '13', mon: 'Nov' });
  assert.deepEqual(marginDate(null), { day: '–', mon: '' });
});
