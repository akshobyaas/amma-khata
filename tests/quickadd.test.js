import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuick } from '../src/quickadd.js';

test('name then amount, or amount then name', () => {
  assert.deepEqual(parseQuick('tea 40'), { name: 'Tea', amount: 40 });
  assert.deepEqual(parseQuick('40 tea'), { name: 'Tea', amount: 40 });
  assert.deepEqual(parseQuick('  masala   dosa 65 '), { name: 'Masala dosa', amount: 65 });
});
test('paise amounts and ₹ signs', () => {
  assert.deepEqual(parseQuick('auto 25.5'), { name: 'Auto', amount: 25.5 });
  assert.deepEqual(parseQuick('₹120 lunch'), { name: 'Lunch', amount: 120 });
  assert.deepEqual(parseQuick('lunch rs 120'), { name: 'Lunch', amount: 120 });
});
test('bike fuel details: litres and full tank', () => {
  assert.deepEqual(parseQuick('petrol 500 full 4.5L'), { name: 'Petrol', amount: 500, litres: 4.5, fullTank: true });
  assert.deepEqual(parseQuick('petrol 4.5 l 500'), { name: 'Petrol', amount: 500, litres: 4.5 });
});
test('no amount, no entry', () => {
  assert.equal(parseQuick('chai'), null);
  assert.equal(parseQuick(''), null);
  assert.equal(parseQuick('tea 0'), null);
});
test('a number with no name gets a generic name', () => {
  assert.deepEqual(parseQuick('150'), { name: 'Expense', amount: 150 });
});

test('"split N" saves his share of the bill', () => {
  assert.deepEqual(parseQuick('dinner 1200 split 4'), { name: 'Dinner', amount: 1200, share: 300 });
  assert.deepEqual(parseQuick('1000 snacks split 3'), { name: 'Snacks', amount: 1000, share: 333.33 });
  assert.deepEqual(parseQuick('split 2 cab 450'), { name: 'Cab', amount: 450, share: 225 });
});

test('"split" with 1 or more than 20 people is not a split', () => {
  assert.deepEqual(parseQuick('dinner 1200 split 1'), { name: 'Dinner', amount: 1200 });
  assert.deepEqual(parseQuick('dinner 1200 split 21'), { name: 'Dinner', amount: 1200 });
});
