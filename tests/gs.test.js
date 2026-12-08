import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Load canara.js + Code.gs together, as Apps Script does with its files.
function load() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../src/canara.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(readFileSync(new URL('../apps-script/categorise.gs', import.meta.url), 'utf8'), ctx);
  vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  return ctx;
}
const body = (amt, payer, ref) => `An amount of INR ${amt} has been CREDITED on 16/11/26 to your account XXX289 from ${payer} with UPI Ref No.:${ref}. Total Available Balance INR 1.00.`;
const NAMES = ['A T SRIDHAR', 'U A BHAVANTH'];

function fakeIo({ expenses = [], payments = [], refs = [], messages = [], failOn = null, spends = [], cats = [] }) {
  const db = { expenses: structuredClone(expenses), payments: structuredClone(payments), refs: refs.map(id => ({ id })), spends: structuredClone(spends), cats: structuredClone(cats) };
  const sent = [];
  let last = 0;
  const io = {
    db, sent, reads: 0,
    now: () => 1_000_000_000,
    messages: () => messages,
    getLast: () => last, setLast: ms => { last = ms; },
    hasRef(id) { io.reads++; return db.refs.some(r => r.id === id); },
    spendsWithAmount(a) { const r = db.spends.filter(p => p.amount === a); io.reads += r.length || 1; return structuredClone(r); },
    paymentsWithAmount(a) { const r = db.payments.filter(p => p.amount === a); io.reads += r.length || 1; return structuredClone(r); },
    listWhere(col, field, value) { const r = db[col].filter(d => (d[field] ?? null) === value); io.reads += r.length || 1; return structuredClone(r); },
    list(col) { io.reads += db[col].length || 1; return structuredClone(db[col]); },
    newId: (() => { let n = 0; return () => 'new' + n++; })(),
    commit(writes) {
      if (failOn && writes.some(w => w.id === failOn)) throw new Error('commit failed');
      for (const w of writes) {
        const list = db[w.col];
        const i = list.findIndex(d => d.id === w.id);
        if (w.op === 'create') { if (i >= 0) throw new Error('exists'); list.push({ id: w.id, ...w.data }); }
        else Object.assign(list[i], w.data);
      }
    },
    notify(role, msg) { sent.push({ role, en: msg.en }); }
  };
  return io;
}
const waiting = (id, amount, createdAt, expenseIds = []) => ({ id, amount, createdAt, expenseIds, status: 'waiting', method: 'upi', upiRef: null });

test('a matching Amma credit confirms the waiting payment and marks its items paid', () => {
  const g = load();
  const io = fakeIo({
    expenses: [{ id: 'e0', amount: 1750, paidBy: null }],
    payments: [waiting('p1', 1750, 5, ['e0'])],
    messages: [{ body: body('1,750.00', 'U A BHAVANTH', '111122223333'), time: 2_000_000_000 }]
  });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.db.payments[0].status, 'confirmed');
  assert.equal(io.db.payments[0].upiRef, '111122223333');
  assert.equal(io.db.expenses[0].paidBy, 'p1');
  assert.ok(io.db.refs.some(r => r.id === '111122223333'));
  assert.deepEqual(io.sent.map(s => s.role).sort(), ['amma', 'owner']);
});
test('the same email read twice is counted once', () => {
  const g = load();
  const m = { body: body('720.00', 'A T SRIDHAR', '132712428801'), time: 2_000_000_000 };
  const io = fakeIo({ payments: [waiting('p1', 720, 1), waiting('p2', 720, 2)], messages: [m, m] });
  g.runCheck(io, NAMES, 0);
  g.runCheck(io, NAMES, 0);
  assert.deepEqual(io.db.payments.map(p => p.status), ['confirmed', 'waiting']);
});
test('a credit from someone else is ignored', () => {
  const g = load();
  const io = fakeIo({ payments: [waiting('p1', 1000, 1)], messages: [{ body: body('1,000.00', 'AISHWARYA KR', '234852670580'), time: 2_000_000_000 }] });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.db.payments[0].status, 'waiting');
  assert.equal(io.sent.length, 0);
});
test('an Amma credit with no waiting payment becomes a needs-check payment for the owner', () => {
  const g = load();
  const io = fakeIo({ messages: [{ body: body('500.00', 'A T SRIDHAR', '999988887777'), time: 2_000_000_000 }] });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.db.payments.length, 1);
  assert.equal(io.db.payments[0].status, 'needs_check');
  assert.equal(io.db.payments[0].payerName, 'A T SRIDHAR');
  assert.deepEqual(io.sent.map(s => s.role), ['owner']);
});
test('emails from before the start time are skipped', () => {
  const g = load();
  const io = fakeIo({ messages: [{ body: body('500.00', 'A T SRIDHAR', '999988887777'), time: 100 }] });
  g.runCheck(io, NAMES, 200);
  assert.equal(io.db.payments.length, 0);
});
test('a waiting payment older than a day moves to needs_check', () => {
  const g = load();
  const io = fakeIo({ payments: [waiting('p1', 100, 1_000_000_000 - 86_400_001), waiting('p2', 100, 1_000_000_000 - 1000)] });
  g.runStale(io);
  assert.deepEqual(io.db.payments.map(p => p.status), ['needs_check', 'waiting']);
});
test('nightly tells Amma about new items once', () => {
  const g = load();
  const io = fakeIo({ expenses: [{ id: 'a', item: 'Milk', amount: 60, notifiedAt: null, paidBy: null }, { id: 'b', item: 'Old', amount: 5, notifiedAt: 1, paidBy: null }] });
  g.runNightly(io);
  g.runNightly(io);
  assert.equal(io.sent.length, 1);
  assert.match(io.sent[0].en, /1 new.*₹60/);
});
test('morning reminds Amma when something has been unpaid for 2 or more days', () => {
  const g = load();
  const io = fakeIo({ expenses: [{ id: 'a', amount: 5210, date: '2026-11-13', paidBy: null }] });
  io.now = () => Date.parse('2026-11-15T08:00:00+05:30');
  g.runMorning(io);
  assert.equal(io.sent.length, 1);
  assert.match(io.sent[0].en, /₹5,210/);
});
test('morning stays quiet when the only unpaid items are from yesterday or today', () => {
  const g = load();
  const io = fakeIo({ expenses: [{ id: 'a', amount: 60, date: '2026-11-14', paidBy: null }] });
  io.now = () => Date.parse('2026-11-15T08:00:00+05:30');
  g.runMorning(io);
  assert.equal(io.sent.length, 0);
});
test('morning stays quiet when nothing is due', () => {
  const g = load();
  const io = fakeIo({ expenses: [{ id: 'a', amount: 100, date: '2026-11-01', paidBy: 'p' }], payments: [{ id: 'p', amount: 100, status: 'confirmed' }] });
  io.now = () => Date.parse('2026-11-15T08:00:00+05:30');
  g.runMorning(io);
  assert.equal(io.sent.length, 0);
});
test('isDeadToken spots FCM errors for phones that are gone', () => {
  const g = load();
  assert.equal(g.isDeadToken('404 { "status": "NOT_FOUND", "errorCode": "UNREGISTERED" }'), true);
  assert.equal(g.isDeadToken('400 INVALID_ARGUMENT The registration token is not a valid FCM registration token'), true);
  assert.equal(g.isDeadToken('503 UNAVAILABLE'), false);
});
test('Firestore values round-trip', () => {
  const g = load();
  const obj = { a: 'x', n: 1750, d: 12.5, b: true, z: null, l: ['e0', 'e1'] };
  assert.deepEqual(JSON.parse(JSON.stringify(g.fromFields(g.toFields(obj)))), obj);
});
test('apps-script/canara.gs is an exact copy of src/canara.js', () => {
  assert.equal(readFileSync(new URL('../apps-script/canara.gs', import.meta.url), 'utf8'),
               readFileSync(new URL('../src/canara.js', import.meta.url), 'utf8'));
});

const msg = (amt, payer, ref, time = 2_000_000_000) => ({ body: body(amt, payer, ref), time });
test('a run with no new emails reads nothing from Firestore', () => {
  const g = load();
  const io = fakeIo({ payments: [waiting('p1', 720, 1)], messages: [msg('720.00', 'A T SRIDHAR', '132712428801', 50)] });
  io.setLast(100);
  g.runCheck(io, NAMES, 0);
  assert.equal(io.reads, 0);
});
test('the last-processed time moves forward so emails are not re-read', () => {
  const g = load();
  const io = fakeIo({ payments: [waiting('p1', 720, 1)], messages: [msg('720.00', 'A T SRIDHAR', '132712428801', 500)] });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.getLast(), 500);
  const before = io.reads;
  g.runCheck(io, NAMES, 0);
  assert.equal(io.reads, before);
});
test('a confirmed-by-hand UPI payment gets its ref attached without a second credit', () => {
  const g = load();
  const io = fakeIo({ payments: [{ ...waiting('m', 720, 1), status: 'confirmed' }], messages: [msg('720.00', 'A T SRIDHAR', '132712428801')] });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.db.payments.length, 1);
  assert.equal(io.db.payments[0].upiRef, '132712428801');
  assert.ok(io.db.refs.some(r => r.id === '132712428801'));
});
test('one failing email does not stop later ones, and is retried next run', () => {
  const g = load();
  const io = fakeIo({ payments: [waiting('bad', 100, 1), waiting('ok', 200, 2)], failOn: 'bad',
    messages: [msg('100.00', 'A T SRIDHAR', '111111111111', 300), msg('200.00', 'A T SRIDHAR', '222222222222', 400)] });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.db.payments.find(p => p.id === 'ok').status, 'confirmed');
  assert.ok(io.getLast() < 300, 'last time must stay before the failed email');
});
test('pageUrl encodes the page token', () => {
  const g = load();
  assert.equal(g.pageUrl('https://x/docs', 'expenses', 'a+b/c='), 'https://x/docs/expenses?pageSize=300&pageToken=a%2Bb%2Fc%3D');
  assert.equal(g.pageUrl('https://x/docs', 'expenses', ''), 'https://x/docs/expenses?pageSize=300');
});

const debit = (amt, payee, ref, date = '04/12/26') => `An amount of INR ${amt} has been DEBITED on ${date} from your account XXX289 to ${payee} with UPI Ref No.:${ref}. Total Available Balance INR 8,999.19.`;

test('a new Canara debit becomes an untagged spend (or tagged when the payee is known)', () => {
  const g = load();
  const io = fakeIo({ cats: [{ id: 'vishakantego', category: 'Food' }], messages: [
    { body: debit('50.00', 'VISHAKANTEGO', '125733396269'), time: 2_000_000_000 },
    { body: debit('11.52', 'Kreato', '670472116034'), time: 2_000_000_100 }] });
  g.runCheck(io, NAMES, 0);
  const [a, b] = io.db.spends;
  assert.equal(a.name, 'VISHAKANTEGO'); assert.equal(a.amount, 50); assert.equal(a.date, '2026-12-04');
  assert.equal(a.category, 'Food'); assert.equal(a.source, 'canara'); assert.equal(a.ref, '125733396269');
  assert.equal(b.category, null);
  assert.ok(!JSON.stringify(io.db.spends).includes('8999'), 'balance never stored');
  assert.equal(io.sent.length, 0, 'no notification per payment');
});
test('a debit he already quick-added gets the bank reference instead of a second spend', () => {
  const g = load();
  const io = fakeIo({ spends: [{ id: 'q1', name: 'Tea', amount: 40, date: '2026-12-04', source: 'quick', category: 'Food', ref: null }],
    messages: [{ body: debit('40.00', 'TEA POINT', '777777777777'), time: 2_000_000_000 }] });
  g.runCheck(io, NAMES, 0);
  assert.equal(io.db.spends.length, 1);
  assert.equal(io.db.spends[0].ref, '777777777777');
  assert.equal(io.db.spends[0].name, 'Tea');
});
test('the same debit email read twice is stored once', () => {
  const g = load();
  const m = { body: debit('50.00', 'VISHAKANTEGO', '125733396269'), time: 2_000_000_000 };
  const io = fakeIo({ messages: [m, m] });
  g.runCheck(io, NAMES, 0); g.runCheck(io, NAMES, 0);
  assert.equal(io.db.spends.length, 1);
});
test('debits from before the debit start time are left alone', () => {
  const g = load();
  const io = fakeIo({ messages: [{ body: debit('50.00', 'X SHOP', '1'), time: 1_000 }] });
  g.runCheck(io, NAMES, 0, 5_000);
  assert.equal(io.db.spends.length, 0);
});
test('evening reminder: one notification for untagged spends, silence when none', () => {
  const g = load();
  const io = fakeIo({ spends: [{ id: 'a', amount: 50, category: null }, { id: 'b', amount: 11.52, category: null }, { id: 'c', amount: 9, category: 'Food' }] });
  g.runTagReminder(io);
  assert.deepEqual(io.sent, [{ role: 'owner', en: '2 payments to tag · ₹61.52' }]);
  const quiet = fakeIo({ spends: [{ id: 'c', amount: 9, category: 'Food' }] });
  g.runTagReminder(quiet);
  assert.equal(quiet.sent.length, 0);
});
test('the script copy of the categoriser matches the app one', () => {
  const app = readFileSync(new URL('../src/categorise.js', import.meta.url), 'utf8').replace(/^export .*$/m, '').trim();
  const gs = readFileSync(new URL('../apps-script/categorise.gs', import.meta.url), 'utf8').trim();
  assert.equal(gs, app);
});

test('a card payment email becomes one spend, keyed by the Gmail message so it is never added twice', () => {
  const g = load();
  const card = { id: 'msg-abc', time: 2_000_000_000, body: 'A/C XXX289 linked to card  debited Rs INR 773.30 on 08/12/26 POS txn.Avl Bal is Rs INR 893.37.To report fraud' };
  const io = fakeIo({ messages: [card, card] });
  g.runCheck(io, NAMES, 0, 0);
  g.runCheck(io, NAMES, 0, 0);
  assert.equal(io.db.spends.length, 1);
  const s = io.db.spends[0];
  assert.equal(s.amount, 773.3); assert.equal(s.name, 'Card payment'); assert.equal(s.date, '2026-12-08');
  assert.equal(s.ref, 'card-msg-abc'); assert.equal(s.source, 'canara');
  assert.ok(!JSON.stringify(io.db.spends).includes('893'), 'balance never stored');
});

test('a card payment joins a quick add of the same amount instead of doubling it', () => {
  const g = load();
  const io = fakeIo({ spends: [{ id: 'q1', name: 'Dinner', amount: 773.3, date: '2026-12-08', source: 'quick', category: 'Food', ref: null }],
    messages: [{ id: 'msg-x', time: 2_000_000_000, body: 'A/C XXX289 linked to card debited Rs INR 773.30 on 08/12/26 POS txn.Avl Bal is Rs INR 1.00.' }] });
  g.runCheck(io, NAMES, 0, 0);
  assert.equal(io.db.spends.length, 1);
  assert.equal(io.db.spends[0].ref, 'card-msg-x');
  assert.equal(io.db.spends[0].name, 'Dinner');
});
