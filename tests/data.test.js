import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchAll } from '../src/views/data.js';

// Home must not draw ₹0 / "All done" before every stream has loaded once.
test('watchAll waits for expenses, spends and categories before the first draw', () => {
  const fire = {};
  const store = {
    watch: cb => { fire.main = cb; return () => {}; },
    watchSpends: cb => { fire.spends = cb; return () => {}; },
    watchCats: cb => { fire.cats = cb; return () => {}; },
  };
  const calls = [];
  watchAll(store, d => calls.push(d));
  fire.main({ expenses: [], payments: [] });
  fire.spends([{ id: 's1', name: 'Tea', amount: 4000, date: '2026-12-05' }]);
  assert.equal(calls.length, 0);
  fire.cats({});
  assert.equal(calls.length, 1);
  assert.equal(calls[0].spends.length, 1);
  fire.spends([]);
  assert.equal(calls.length, 2);
});

test('watchAll still draws when the store has no spends or category streams', () => {
  const store = { watch: cb => { cb({ expenses: [], payments: [] }); return () => {}; } };
  const calls = [];
  watchAll(store, d => calls.push(d));
  assert.equal(calls.length, 1);
});
