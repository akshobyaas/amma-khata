import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, combine, counted, totals, money } from '../src/spending.js';

const spends = [
  { id: 's1', name: 'Tea', amount: 40, date: '2026-12-04', category: 'Food', source: 'quick' },
  { id: 's2', name: 'Bike cable', amount: 3650, date: '2026-10-16', category: 'Bike-Parts', source: 'manual', amma: true, expenseId: 'e1' },
  { id: 's3', name: 'Kreato', amount: 11.52, date: '2026-12-04', category: null, source: 'canara', ref: '670472116034' },
  { id: 's4', name: 'Route95 order', amount: 1993.1, date: '2026-07-24', category: 'Bike-Parts', source: 'ixora' },
  { id: 's5', name: 'Mount', amount: 854.05, date: '2026-07-24', category: 'Bike-Parts', source: 'ixora', parentId: 's4' },
  { id: 's6', name: 'Fuel', amount: 908, date: null, category: 'Bike-Fuel', source: 'ixora' },
];
const expenses = [
  { id: 'e1', item: 'Bike cable', amount: 3650, date: '2026-10-16', paidBy: null },
  { id: 'e2', item: 'Milk', amount: 877, date: '2026-11-28', paidBy: null },
];

test('categories start with the bike ones and end with Other', () => {
  assert.equal(CATEGORIES[0], 'Bike-Fuel');
  assert.equal(CATEGORIES.at(-1), 'Other');
});

test('combine shows a linked Amma item once, through its spend', () => {
  const all = combine(spends, expenses);
  assert.equal(all.filter(e => e.name === 'Bike cable').length, 1);
  assert.equal(all.find(e => e.id === 's2').amma, true);
  assert.equal(all.find(e => e.id === 's2').ammaPaid, false);
});

test('combine adds an unlinked Amma item as its own entry', () => {
  const milk = combine(spends, expenses).find(e => e.name === 'Milk');
  assert.equal(milk.kind, 'amma-only');
  assert.equal(milk.amma, true);
  assert.equal(milk.category, 'Other');
  assert.equal(combine(spends, expenses, () => 'Groceries').find(e => e.name === 'Milk').category, 'Groceries');
});

test('order items are details: returned, but not counted again', () => {
  const all = combine(spends, expenses);
  assert.ok(all.some(e => e.id === 's5'));
  assert.ok(!counted(all).some(e => e.id === 's5'));
});

test('totals: all-time includes undated rows, a month skips them', () => {
  const all = combine(spends, []);
  const allTime = totals(all);
  assert.equal(allTime.total, 40 + 3650 + 11.52 + 1993.1 + 908);
  const dec = totals(all, { month: '2026-12' });
  assert.equal(dec.total, 51.52);
  assert.equal(dec.untagged, 1);
  assert.equal(dec.byCategory.Food, 40);
  assert.equal(allTime.byCategory['Bike-Fuel'], 908);
});

test('money keeps paise and Indian grouping', () => {
  assert.equal(money(11.52), '₹11.52');
  assert.equal(money(101167), '₹1,01,167');
  assert.equal(money(40), '₹40');
});

import { findBankTwin } from '../src/spending.js';
test('quick add after the bank email: the untagged Canara spend is reused, not doubled', () => {
  const spends = [
    { id: 'c1', amount: 40, date: '2026-12-04', source: 'canara', category: null, ref: '1' },
    { id: 'c2', amount: 40, date: '2026-12-01', source: 'canara', category: null, ref: '2' },
    { id: 'c3', amount: 40, date: '2026-12-04', source: 'canara', category: 'Food', ref: '3', named: true },
  ];
  assert.equal(findBankTwin({ amount: 40 }, '2026-12-04', spends).id, 'c1');
  assert.equal(findBankTwin({ amount: 40 }, '2026-12-05', spends).id, 'c1');
  assert.equal(findBankTwin({ amount: 41 }, '2026-12-04', spends), null);
  assert.equal(findBankTwin({ amount: 40 }, '2026-12-07', spends), null);
});

test('combine uses the share as the entry amount and keeps the full bill', () => {
  const spends = [
    { id: 'a', name: 'Dinner', amount: 1200, share: 300, date: '2026-12-06', category: 'Food' },
    { id: 'b', name: 'Tea', amount: 40, date: '2026-12-06', category: 'Food' },
    { id: 'c', name: 'Odd', amount: 100, share: 150, date: '2026-12-06', category: 'Food' },
  ];
  const es = combine(spends, [], () => null);
  const [a, b, c] = es;
  assert.equal(a.amount, 300); assert.equal(a.paid, 1200);
  assert.equal(b.amount, 40); assert.equal(b.paid, undefined);
  assert.equal(c.amount, 100); assert.equal(c.paid, undefined); // a share not below the bill is ignored
  assert.equal(totals(es, { month: '2026-12' }).total, 440);
});
