import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Load the file the way Apps Script will: plain script, no import/export.
const src = readFileSync(new URL('../src/canara.js', import.meta.url), 'utf8');
const ctx = { module: { exports: {} } };
vm.runInNewContext(src, ctx);
const { parseCanara, isAmma, matchCredit } = ctx.module.exports;

const body = (amt, date, payer, ref, kind = 'CREDITED') =>
  `Dear Customer,\n\nThanking you for banking with Canara Bank.\n\nAn amount of INR ${amt} has been ${kind} on ${date} to your account  XXX289 from ${payer} with UPI Ref No.:${ref}. Total Available Balance INR 1,672.96.If you are not expecting this credit or suspect any fraudulent activity, please contact: 18001030`;
const names = ['A T SRIDHAR', 'U A BHAVANTH'];
const plain = (o) => JSON.parse(JSON.stringify(o));

test('file has no import or export so it runs in Apps Script', () => {
  assert.doesNotMatch(src, /^\s*(import|export)\s/m);
});
test('parses the Aishwarya 1,000.00 credit', () => {
  assert.deepEqual(plain(parseCanara(body('1,000.00', '15/11/26', 'AISHWARYA KR', '234852670580'))),
    { amount: 1000, date: '2026-11-15', payer: 'AISHWARYA KR', upiRef: '234852670580' });
});
test('parses the U A BHAVANTH 2,000.00 credit as 2000', () => {
  const c = parseCanara(body('2,000.00', '11/11/26', 'U A BHAVANTH', '631597313720'));
  assert.equal(c.amount, 2000);
  assert.equal(c.payer, 'U A BHAVANTH');
});
test('parses the A T SRIDHAR 720.00 credit', () => {
  const c = parseCanara(body('720.00', '11/11/26', 'A T SRIDHAR', '132712428801'));
  assert.equal(c.amount, 720);
  assert.equal(c.upiRef, '132712428801');
});
test('parses a payer name containing a lowercase surname', () => {
  assert.equal(parseCanara(body('170.00', '16/11/26', 'Darshan J Pa', '632084893707')).payer, 'Darshan J Pa');
});
test('a debit alert returns null', () => {
  assert.equal(parseCanara(body('500.00', '16/11/26', 'X', '111111111111', 'DEBITED')), null);
});
test('unrelated text returns null', () => {
  assert.equal(parseCanara('Your OTP is 1234'), null);
});
test('isAmma matches her names ignoring case and spaces at the ends', () => {
  assert.equal(isAmma(' u a bhavanth ', names), true);
  assert.equal(isAmma('A T SRIDHAR', names), true);
});
test('isAmma compares only the first 12 characters', () => {
  assert.equal(isAmma('U A BHAVANTHU', names), true);
});
test('isAmma rejects other payers', () => {
  assert.equal(isAmma('AISHWARYA KR', names), false);
});
const credit = { amount: 720, date: '2026-11-11', payer: 'A T SRIDHAR', upiRef: '132712428801' };
const p = (id, amount, createdAt, status = 'waiting') => ({ id, amount, createdAt, status, expenseIds: [] });
test('the oldest waiting payment with the same amount is confirmed', () => {
  assert.deepEqual(plain(matchCredit(credit, [p('b', 720, 2), p('a', 720, 1)], new Set())), { action: 'confirm', paymentId: 'a' });
});
test('a reference already seen is a duplicate', () => {
  assert.equal(matchCredit(credit, [p('a', 720, 1)], new Set(['132712428801'])).action, 'duplicate');
});
test('no waiting payment with that amount needs checking', () => {
  assert.equal(matchCredit(credit, [p('a', 700, 1), p('b', 720, 1, 'confirmed')], new Set()).action, 'needs_check');
});
test('a stale UPI payment (needs_check, no ref) is confirmed when its email arrives late', () => {
  const ps = [{ id: 's', amount: 720, createdAt: 1, status: 'needs_check', method: 'upi', upiRef: null, expenseIds: [] }];
  assert.deepEqual(plain(matchCredit(credit, ps, new Set())), { action: 'confirm', paymentId: 's' });
});
test('a UPI payment the owner already confirmed by hand gets the ref attached, not a second credit', () => {
  const ps = [{ id: 'm', amount: 720, createdAt: 1, status: 'confirmed', method: 'upi', upiRef: null, expenseIds: [] }];
  assert.deepEqual(plain(matchCredit(credit, ps, new Set())), { action: 'attach', paymentId: 'm' });
});
test('cash payments of the same amount are never matched to a UPI credit', () => {
  const ps = [{ id: 'c', amount: 720, createdAt: 1, status: 'confirmed', method: 'cash', upiRef: null, expenseIds: [] }];
  assert.equal(matchCredit(credit, ps, new Set()).action, 'needs_check');
});
test('a waiting payment is preferred over attaching to a confirmed one', () => {
  const ps = [{ id: 'm', amount: 720, createdAt: 1, status: 'confirmed', method: 'upi', upiRef: null, expenseIds: [] },
              { id: 'w', amount: 720, createdAt: 2, status: 'waiting', method: 'upi', upiRef: null, expenseIds: [] }];
  assert.equal(matchCredit(credit, ps, new Set()).paymentId, 'w');
});

test('isAmma accepts a name cut short on either side (8+ letters)', () => {
  const four = ['A T SRIDHAR', 'U A BHAVANTH', 'SHRIDHAR', 'A T SREED'];
  assert.equal(isAmma('A T SREEDHAR', four), true);
  assert.equal(isAmma('SHRIDHAR A T', four), true);
  assert.equal(isAmma('A T SRIDH', four), true);
  assert.equal(isAmma('A T S', four), false);
  assert.equal(isAmma('DEEPIKA G K', four), false);
});

const reqDebit = ctx.module.exports;
const DEBIT1 = 'Dear Customer, Thanking you for banking with Canara Bank. An amount of INR 50.00 has been DEBITED on 04/12/26 from your account XXX289 to VISHAKANTEGO with UPI Ref No.:125733396269. Total Available Balance INR 8,999.19.To report fraud & stop further debit transaction, Call : 18001030.';
const DEBIT2 = 'An amount of INR 11.52 has been DEBITED on 04/12/26 from your account XXX289 to Kreato with UPI Ref No.:670472116034. Total Available Balance INR 8,987.67.To report fraud';

test('parseCanaraDebit reads amount, date, payee and UPI ref — never the balance', () => {
  assert.deepEqual(plain(reqDebit.parseCanaraDebit(DEBIT1)), { amount: 50, date: '2026-12-04', payee: 'VISHAKANTEGO', ref: '125733396269' });
  assert.deepEqual(plain(reqDebit.parseCanaraDebit(DEBIT2)), { amount: 11.52, date: '2026-12-04', payee: 'Kreato', ref: '670472116034' });
  assert.ok(!JSON.stringify(reqDebit.parseCanaraDebit(DEBIT1)).includes('8999'));
});
test('credit emails are not debits, and debits are not credits', () => {
  assert.equal(reqDebit.parseCanaraDebit('An amount of INR 820.00 has been CREDITED on 02/11/26 to your account XXX289 from A T SRIDHAR with UPI Ref No.:123456789012.'), null);
  assert.equal(reqDebit.parseCanaraCredit ? null : reqDebit.parseCanara(DEBIT1), null);
});

test('matchDebit: same ref skips, a matching quick add is attached, otherwise new', () => {
  const d = { amount: 40, date: '2026-12-04', payee: 'TEA STALL', ref: '999' };
  assert.deepEqual(plain(reqDebit.matchDebit(d, [{ id: 'a', amount: 40, ref: '999', source: 'canara', date: '2026-12-04' }])), { action: 'skip' });
  assert.deepEqual(plain(reqDebit.matchDebit(d, [{ id: 'q', amount: 40, ref: null, source: 'quick', date: '2026-12-04' }])), { action: 'attach', id: 'q' });
  assert.deepEqual(plain(reqDebit.matchDebit(d, [{ id: 'q', amount: 40, ref: null, source: 'quick', date: '2026-12-03' }])), { action: 'attach', id: 'q' });
  assert.deepEqual(plain(reqDebit.matchDebit(d, [{ id: 'q', amount: 40, ref: null, source: 'quick', date: '2026-12-01' }])), { action: 'new' });
  assert.deepEqual(plain(reqDebit.matchDebit(d, [{ id: 'q', amount: 41, ref: null, source: 'quick', date: '2026-12-04' }])), { action: 'new' });
  assert.deepEqual(plain(reqDebit.matchDebit(d, [{ id: 'i', amount: 40, ref: null, source: 'ixora', date: '2026-12-04' }])), { action: 'new' });
  assert.deepEqual(plain(reqDebit.matchDebit({ ...d, amount: 11.52 }, [{ id: 'q', amount: 11.52, source: 'manual', date: '2026-12-04' }])), { action: 'attach', id: 'q' });
});

// Card payments come in a different email: no payee, no UPI ref.
const CARD = 'Dear Customer, Thanking you for banking with Canara Bank. A/C XXX289 linked to card  debited Rs INR 773.30 on 08/12/26 POS txn.Avl Bal is Rs INR 893.37.To report fraud & stop further debit SMS SUSPECT to 56161.';

test('parseCanaraDebit reads a card (POS) payment — never the balance', () => {
  assert.deepEqual(plain(reqDebit.parseCanaraDebit(CARD)), { amount: 773.3, date: '2026-12-08', payee: 'Card payment', ref: null, card: true });
  assert.ok(!JSON.stringify(reqDebit.parseCanaraDebit(CARD)).includes('893'));
});

test('card ATM and online wording get their own names', () => {
  assert.equal(reqDebit.parseCanaraDebit(CARD.replace('POS txn', 'ATM txn')).payee, 'ATM cash');
  assert.equal(reqDebit.parseCanaraDebit(CARD.replace('POS txn', 'ECOM txn')).payee, 'Online card payment');
  assert.equal(reqDebit.parseCanaraDebit(CARD.replace('INR 773.30', 'INR 1,773.30')).amount, 1773.3);
});
