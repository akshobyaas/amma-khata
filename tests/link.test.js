import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planAmmaToggle, ammaAmount } from '../src/link.js';

const spend = { id: 's1', name: 'Petrol', amount: 500 };

test('switching on with no Amma item creates one', () => {
  assert.deepEqual(planAmmaToggle(spend, null, true), { action: 'create' });
});
test('switching off an unpaid Amma item deletes it', () => {
  assert.deepEqual(planAmmaToggle({ ...spend, expenseId: 'e1' }, { id: 'e1', paidBy: null }, false), { action: 'delete' });
});
test('switching off an item Amma already paid is refused', () => {
  const r = planAmmaToggle({ ...spend, expenseId: 'e1' }, { id: 'e1', paidBy: 'p9' }, false);
  assert.equal(r.action, 'refuse');
  assert.match(r.reason, /already paid/i);
});
test('nothing to do when the switch already matches', () => {
  assert.deepEqual(planAmmaToggle({ ...spend, expenseId: 'e1' }, { id: 'e1', paidBy: null }, true), { action: 'none' });
  assert.deepEqual(planAmmaToggle(spend, null, false), { action: 'none' });
});
test('a link whose Amma item is gone is cleaned up when switched off', () => {
  assert.deepEqual(planAmmaToggle({ ...spend, expenseId: 'e1' }, null, false), { action: 'unlink' });
});

test('Amma is asked for his share of a split bill, else the whole amount', () => {
  assert.equal(ammaAmount({ amount: 1200, share: 300 }), 300);
  assert.equal(ammaAmount({ amount: 450 }), 450);
  assert.equal(ammaAmount({ amount: 100, share: 100 }), 100);
  assert.equal(ammaAmount({ amount: 100, share: null }), 100);
});
