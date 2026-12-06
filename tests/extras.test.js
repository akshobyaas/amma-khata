import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kannadaName, itemSuggestions, monthSummary, toCSV } from '../src/extras.js';

test('kannadaName prefers a saved name, then the built-in list, ignoring case and spaces', () => {
  assert.equal(kannadaName('Petrol', {}), 'ಪೆಟ್ರೋಲ್');
  assert.equal(kannadaName(' vegetables ', {}), 'ತರಕಾರಿ');
  assert.equal(kannadaName('Petrol', { petrol: 'ಬೈಕ್ ಪೆಟ್ರೋಲ್' }), 'ಬೈಕ್ ಪೆಟ್ರೋಲ್');
  assert.equal(kannadaName('Bangalore trip', {}), null);
});
test('itemSuggestions lists past item names once, most recent first', () => {
  const ex = [{ item: 'Petrol', createdAt: 1 }, { item: 'Milk', createdAt: 3 }, { item: 'petrol', createdAt: 2 }];
  assert.deepEqual(itemSuggestions(ex), ['Milk', 'petrol']);
});
test('monthSummary totals spending and money received for one month', () => {
  const ex = [{ item: 'Petrol', amount: 1750, date: '2026-11-13' }, { item: 'Petrol', amount: 250, date: '2026-11-20' },
              { item: 'Milk', amount: 60, date: '2026-11-21' }, { item: 'Old', amount: 999, date: '2026-10-30' }];
  const ps = [{ amount: 1000, status: 'confirmed', createdAt: Date.parse('2026-11-15T10:00:00+05:30') },
              { amount: 500, status: 'waiting', createdAt: Date.parse('2026-11-16T10:00:00+05:30') },
              { amount: 300, status: 'confirmed', createdAt: Date.parse('2026-10-02T10:00:00+05:30') }];
  const s = monthSummary(ex, ps, '2026-11');
  assert.equal(s.spent, 2060);
  assert.equal(s.received, 1000);
  assert.deepEqual(s.top[0], { item: 'Petrol', amount: 2000 });
});
test('toCSV writes one row per expense and payment, quoting commas and quotes', () => {
  const csv = toCSV([{ item: 'Rice, 5kg "sona"', amount: 450, date: '2026-11-13', paidBy: null }],
                    [{ amount: 450, status: 'confirmed', method: 'upi', payerName: 'A T SRIDHAR', upiRef: '1327', createdAt: Date.parse('2026-11-14T09:00:00+05:30') }]);
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'Type,Date,Item or payer,Amount,Status,Reference,Full amount');
  assert.equal(lines[1], 'Expense,2026-11-13,"Rice, 5kg ""sona""",450,Unpaid,,');
  assert.equal(lines[2], 'Payment,2026-11-14,A T SRIDHAR,450,confirmed,1327,');
});

test('toCSV adds his own spends as Spend rows, with category in Status and ref', () => {
  const csv = toCSV([], [], [
    { name: 'Tea', amount: 40, date: '2026-12-04', category: 'Food', source: 'quick' },
    { name: 'Kreato', amount: 11.52, date: '2026-12-04', category: null, source: 'canara', ref: '670472116034' },
    { name: 'Fuel', amount: 908, date: null, category: 'Bike-Fuel', source: 'ixora' }]);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines.includes('Spend,2026-12-04,Tea,40,Food,,'));
  assert.ok(lines.includes('Spend,2026-12-04,Kreato,11.52,To tag,670472116034,'));
  assert.ok(lines.includes('Spend,,Fuel,908,Bike-Fuel,,'));
});

test('CSV: Amount is his share and Full amount shows the whole bill for split spends', () => {
  const csv = toCSV([], [], [
    { name: 'Dinner', amount: 1200, share: 300, date: '2026-12-06', category: 'Food' },
    { name: 'Tea', amount: 40, date: '2026-12-06', category: 'Food' },
  ]).split(/\r?\n/);
  assert.match(csv[0], /,Full amount$/);
  assert.match(csv.find(l => l.includes('Dinner')), /,300,Food,,1200$/);
  assert.match(csv.find(l => l.includes('Tea')), /,40,Food,,$/);
});
