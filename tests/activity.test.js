import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describe, timeline } from '../src/activity.js';

test('describe turns each action into a plain sentence', () => {
  assert.equal(describe({ action: 'open' }), 'Opened Lekka');
  assert.equal(describe({ action: 'lang', detail: { to: 'kn' } }), 'Switched to Kannada');
  assert.equal(describe({ action: 'pay', detail: { kind: 'all', amount: 19216, items: 20 } }), 'Tapped Pay all · ₹19,216 (20 items)');
  assert.equal(describe({ action: 'pay', detail: { kind: 'selected', amount: 500, items: 1 } }), 'Tapped Pay for ticked items · ₹500 (1 item)');
  assert.equal(describe({ action: 'pay', detail: { kind: 'other', amount: 2000, items: 3 } }), 'Chose another amount · ₹2,000 (3 items)');
  assert.equal(describe({ action: 'share', detail: { amount: 500, result: 'shared' } }), 'Shared the QR for ₹500');
  assert.equal(describe({ action: 'share', detail: { amount: 500, result: 'closed' } }), 'Opened share for ₹500 but closed it');
  assert.equal(describe({ action: 'share', detail: { amount: 500, result: 'shown' } }), 'Saw the QR for ₹500 (no share option)');
  assert.equal(describe({ action: 'didntPay', detail: { amount: 500 } }), 'Tapped "I didn\'t pay" · ₹500');
  assert.equal(describe({ action: 'reminders', detail: { result: 'on' } }), 'Turned reminders on');
  assert.equal(describe({ action: 'mystery' }), 'mystery');
});

test('timeline merges logs with bank confirmations, newest first, only from Amma phones', () => {
  const devices = [{ id: 'a', role: 'amma', label: "Amma's phone" }, { id: 'o', role: 'owner', label: 'Mine' }];
  const logs = [
    { id: 'l1', by: 'a', at: 100, action: 'open' },
    { id: 'l2', by: 'o', at: 150, action: 'open' },
    { id: 'l3', by: 'a', at: 300, action: 'share', detail: { amount: 500, result: 'shared' } }];
  const payments = [
    { id: 'p1', status: 'confirmed', upiRef: '123', amount: 500, resolvedAt: 400, payerName: 'U A BHAVANTH' },
    { id: 'p2', status: 'confirmed', method: 'cash', amount: 50, resolvedAt: 200 }];
  const t = timeline(logs, payments, devices);
  assert.deepEqual(t.map(x => x.text), [
    'Bank email: ₹500 received from U A BHAVANTH',
    'Shared the QR for ₹500',
    'Opened Lekka']);
  assert.equal(t[1].who, "Amma's phone");
});
