import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mapIxora } from '../src/ixora-map.js';
import { counted, totals } from '../src/spending.js';

const row = (o) => ({ kind: 'transaction', parent_id: null, notes: null, status: 'CONFIRMED_INCLUDED', place: null, odometer_km: null, ...o });
const sample = {
  transactions: [
    row({ id: 'ea-001', expenditure: 'Fuel', amount: 908, date: null, notes: '8.20 L — Full Tank', category: 'Fuel' }),
    row({ id: 'ea-002', expenditure: 'Fuel', amount: 847, date: '2026-09-17', notes: '7.65 L', category: 'Fuel', place: 'Sln, infosys' }),
    row({ id: 'r95-1', expenditure: 'Route95 order #1', amount: 1993.1, date: '2026-07-24', category: 'Accessories', status: 'CONFIRMED_NEW' }),
    row({ id: 'r95-1-1', kind: 'line_item', parent_id: 'r95-1', expenditure: 'Mount', amount: 854.05, date: '2026-07-24', category: 'Accessories' }),
    row({ id: 'dup', expenditure: 'Jacket', amount: 100, date: '2026-05-01', category: 'Riding Gear', status: 'DUPLICATE' }),
    row({ id: 'r95-9', expenditure: 'Route95 order #9', amount: 1469, date: '2026-08-01', category: 'Accessories', status: 'CANCELLED' }),
    row({ id: 'r95-9-1', kind: 'line_item', parent_id: 'r95-9', expenditure: 'Thing', amount: 1469, date: '2026-08-01', category: 'Accessories' }),
    row({ id: 'part', expenditure: 'Gloves', amount: 500, date: '2026-06-01', category: 'Riding Gear', status: 'CONFIRMED_NEW' }),
    row({ id: 'svc', expenditure: 'Full service', amount: 1683, date: '2026-09-06', category: 'Repairs', notes: 'Full Service Done: Yes' }),
  ],
  refunds: [{ id: 'rf-1', transaction_id: 'r95-9', amount: 1469 }, { id: 'rf-2', transaction_id: 'part', amount: 200 }],
};

test('maps rows to spends: categories, litres, full tank, place, order items', () => {
  const { spends, skipped } = mapIxora(sample.transactions, sample.refunds);
  const by = id => spends.find(s => s.ixoraId === id);
  assert.equal(by('ea-001').category, 'Bike-Fuel');
  assert.deepEqual(by('ea-001').bike, { litres: 8.2, fullTank: true, place: null, odometerKm: null });
  assert.equal(by('ea-001').date, null);
  assert.equal(by('ea-002').bike.place, 'Sln, infosys');
  assert.equal(by('svc').category, 'Bike-Service');
  assert.equal(by('part').category, 'Riding gear');
  assert.equal(by('r95-1-1').parentIxoraId, 'r95-1');
  assert.equal(by('r95-1').category, 'Bike-Parts');
  assert.equal(by('r95-1').source, 'ixora');
  assert.deepEqual(skipped.map(s => s.id).sort(), ['dup', 'r95-9', 'r95-9-1']);
});

test('refunds are folded in: partly refunded rows come in at their net amount', () => {
  const { spends } = mapIxora(sample.transactions, sample.refunds);
  assert.equal(spends.find(s => s.ixoraId === 'part').amount, 300);
});

test('expected total = counted transactions, net of refunds; items not added twice', () => {
  const { spends, expectedTotal } = mapIxora(sample.transactions, sample.refunds);
  assert.equal(expectedTotal, 908 + 847 + 1993.1 + 300 + 1683);
  const asEntries = spends.map(s => ({ ...s, parentId: s.parentIxoraId || null }));
  assert.equal(totals(counted(asEntries)).total, expectedTotal);
});

const real = new URL('../data/ixora.json', import.meta.url);
test('the real Ixora export maps to exactly Ixora\'s own net total (₹1,18,498.76)', { skip: !existsSync(real) }, () => {
  const d = JSON.parse(readFileSync(real, 'utf8'));
  const { spends, skipped, expectedTotal } = mapIxora(d.transactions, d.refunds);
  assert.equal(expectedTotal, 118498.76);
  const asEntries = spends.map(s => ({ ...s, parentId: s.parentIxoraId || null }));
  assert.equal(totals(counted(asEntries)).total, 118498.76);
  assert.equal(spends.filter(s => s.parentIxoraId).length, 7);
  assert.equal(spends.filter(s => s.date === null).length, 9); // 12 undated in Ixora, 3 of them are the skipped duplicates and cancelled order
  assert.deepEqual(skipped.map(s => s.id).sort(), ['lg-bash', 'm-jacket', 'r95-5771']);
});

test('Ixora rows filed under "Other" stay bike costs', () => {
  const { spends } = mapIxora([row({ id: 'hrz', expenditure: 'HRZ invoice', amount: 8498, date: null, category: 'Other' })], []);
  assert.equal(spends[0].category, 'Bike-Service');
});
