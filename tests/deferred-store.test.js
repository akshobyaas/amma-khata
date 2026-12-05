import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deferredStore } from '../src/deferred-store.js';

function fakeReal() {
  const calls = [];
  return { calls,
    addSpend: async d => { calls.push(['add', d]); return 'id1'; },
    learnCat: async (k, c) => { calls.push(['learn', k, c]); },
    watchCats: cb => { calls.push(['watch']); cb({ tea: 'Food' }); return () => calls.push(['stop']); } };
}

test('calls made before Firebase is ready wait, then run on the real store', async () => {
  const d = deferredStore();
  const p = d.store.addSpend({ name: 'Tea', amount: 4000 });
  const real = fakeReal();
  d.ready(real);
  assert.equal(await p, 'id1');
  assert.deepEqual(real.calls[0], ['add', { name: 'Tea', amount: 4000 }]);
});

test('watchers subscribe once ready and can be stopped before or after', async () => {
  const d = deferredStore();
  const got = [];
  const stop = d.store.watchCats(c => got.push(c));
  const real = fakeReal();
  d.ready(real);
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(got, [{ tea: 'Food' }]);
  stop();
  assert.deepEqual(real.calls.at(-1), ['stop']);

  const d2 = deferredStore();
  const stop2 = d2.store.watchCats(() => assert.fail('should not run'));
  stop2();
  d2.ready(fakeReal());
  await new Promise(r => setTimeout(r, 0));
});

test('a store without a method does not break the add box', async () => {
  const d = deferredStore();
  const stop = d.store.watchSpends(() => {});
  d.ready({});
  await new Promise(r => setTimeout(r, 0));
  stop();
});
