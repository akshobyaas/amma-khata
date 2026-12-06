import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bikeStats, isBike } from '../src/bike.js';

const e = (o) => ({ parentId: null, bike: null, date: '2026-09-01', ...o });
const entries = [
  e({ id: 'f1', category: 'Bike-Fuel', amount: 908, date: null, bike: { litres: 8.2, fullTank: true } }),
  e({ id: 'f2', category: 'Bike-Fuel', amount: 847, date: '2026-09-17', bike: { litres: 7.65 } }),
  e({ id: 'f3', category: 'Bike-Fuel', amount: 500, date: '2026-10-02' }),
  e({ id: 's1', category: 'Bike-Service', amount: 1683, date: '2026-09-06' }),
  e({ id: 'o1', category: 'Bike-Parts', amount: 1993.1, date: '2026-07-24' }),
  e({ id: 'o1a', category: 'Bike-Parts', amount: 854.05, date: '2026-07-24', parentId: 'o1' }),
  e({ id: 'g1', category: 'Riding gear', amount: 7400, date: '2026-05-01' }),
  e({ id: 'x', category: 'Food', amount: 40 }),
];

test('only bike and riding-gear entries count', () => {
  assert.equal(isBike({ category: 'Bike-Fuel' }), true);
  assert.equal(isBike({ category: 'Riding gear' }), true);
  assert.equal(isBike({ category: 'Food' }), false);
});

test('totals, fuel fills, litres and price per litre', () => {
  const s = bikeStats(entries);
  assert.equal(s.total, 908 + 847 + 500 + 1683 + 1993.1 + 7400);
  assert.equal(s.byCategory['Bike-Fuel'], 2255);
  assert.equal(s.fills, 3);
  assert.equal(s.litres, 15.85);
  assert.equal(s.avgPerLitre, Math.round((908 + 847) / 15.85 * 100) / 100);
});

test('mileage stays empty until there are two odometer readings', () => {
  assert.equal(bikeStats(entries).km, null);
  const withOdo = [...entries,
    e({ id: 'f4', category: 'Bike-Fuel', amount: 900, date: '2026-11-01', bike: { litres: 8, odometerKm: 10000 } }),
    e({ id: 'f5', category: 'Bike-Fuel', amount: 900, date: '2026-11-20', bike: { litres: 8, odometerKm: 10300 } })];
  const s = bikeStats(withOdo);
  assert.equal(s.km, 300);
  assert.equal(s.kmPerLitre, Math.round(300 / 8 * 10) / 10);
});

test('monthly totals skip undated rows', () => {
  const m = bikeStats(entries).monthly;
  assert.equal(m['2026-09'], 847 + 1683);
  assert.equal(Object.values(m).reduce((a, b) => a + b, 0), 847 + 500 + 1683 + 1993.1 + 7400);
});

test('bike price per litre uses the full amount paid; the total uses his share', () => {
  const s = bikeStats([{ id: 'f', name: 'Petrol', amount: 500, paid: 1000, category: 'Bike-Fuel', date: '2026-12-01', bike: { litres: 10 } }]);
  assert.equal(s.total, 500);
  assert.equal(s.avgPerLitre, 100);
});
