import { planAmmaToggle, ammaAmount } from './link.js';
import { todayIST } from './format.js';
// Firestore-backed store. The views only use this API, so tests can swap in a fake store.
const V = '10.14.1';
const base = `https://www.gstatic.com/firebasejs/${V}`;

export async function createStore(firebaseConfig) {
  const { initializeApp } = await import(`${base}/firebase-app.js`);
  const { getAuth, signInAnonymously, onAuthStateChanged } = await import(`${base}/firebase-auth.js`);
  const fs = await import(`${base}/firebase-firestore.js`);
  const { initializeFirestore, persistentLocalCache, collection, doc, getDoc, setDoc, addDoc,
          updateDoc, deleteDoc, onSnapshot, writeBatch, query, orderBy, limit } = fs;

  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = initializeFirestore(app, { localCache: persistentLocalCache() });

  // His edits apply on the phone at once and upload when there is signal, so the screen never waits
  // on the network (a petrol pump with no data used to freeze quick add). Real failures go to onWriteError.
  let onWriteError = e => console.error('write failed', e);
  const bg = (p) => { p.catch(e => onWriteError(e)); return Promise.resolve(); };

  const user = await new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, u => { if (u) { stop(); resolve(u); } });
    signInAnonymously(auth).catch(reject);
  });
  const uid = user.uid;
  const now = () => Date.now();

  return {
    app, uid,
    async myDevice() {
      const s = await getDoc(doc(db, 'devices', uid));
      return s.exists() ? s.data() : null;
    },
    async bindDevice(role, key, label = 'Phone') {
      await setDoc(doc(db, 'devices', uid), { role, key, label, fcmToken: null, lang: 'kn', at: now() });
    },
    async saveToken(fcmToken) { await updateDoc(doc(db, 'devices', uid), { fcmToken }); },
    async setLang(lang) { await updateDoc(doc(db, 'devices', uid), { lang }); },

    watch(cb) {
      let expenses = null, payments = null;
      const list = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
      const emit = () => { if (expenses && payments) cb({ expenses, payments }); };
      const a = onSnapshot(collection(db, 'expenses'), s => { expenses = list(s); emit(); });
      const b = onSnapshot(collection(db, 'payments'), s => { payments = list(s); emit(); });
      return () => { a(); b(); };
    },

    addExpense({ item, amount, date, itemKn = null }) {
      return bg(setDoc(doc(collection(db, 'expenses')), { item, itemKn, amount, date, createdAt: now(), notifiedAt: null, paidBy: null }));
    },

    // Owner only: saved Kannada names ({ 'petrol': 'ಪೆಟ್ರೋಲ್' }) and the list of set-up phones.
    watchNames(cb) {
      return onSnapshot(collection(db, 'names'), s => {
        const out = {}; s.docs.forEach(d => { out[d.id] = d.data().kn; }); cb(out);
      }, () => cb({}));
    },
    saveName(key, kn) { return bg(setDoc(doc(db, 'names', key), { kn })); },
    // Activity log: never blocks the app if a write fails.
    log(action, detail = {}) {
      return addDoc(collection(db, 'logs'), { by: uid, at: now(), action, detail }).catch(() => {});
    },
    watchLogs(cb) {
      return onSnapshot(query(collection(db, 'logs'), orderBy('at', 'desc'), limit(80)),
        s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => cb([]));
    },
    watchDevices(cb) {
      return onSnapshot(collection(db, 'devices'), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => cb([]));
    },
    removeDevice(id) { return deleteDoc(doc(db, 'devices', id)); },

    // Akshobya's own spending (owner-only) and the categories he has taught it.
    watchSpends(cb) {
      return onSnapshot(collection(db, 'spends'), s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => cb([]));
    },
    async addSpend(data) {
      const ref = doc(collection(db, 'spends'));
      bg(setDoc(ref, { category: null, amma: false, expenseId: null, createdAt: now(), ...data }));
      return ref.id;
    },
    updateSpend(id, patch) { return bg(updateDoc(doc(db, 'spends', id), patch)); },
    onWriteError(fn) { onWriteError = fn; },
    // Deleting a spend also takes its unpaid Amma item off her list; a paid one stays.
    async deleteSpend(spend, expense = null) {
      const b = writeBatch(db);
      b.delete(doc(db, 'spends', spend.id));
      if (spend.expenseId && expense && !expense.paidBy) b.delete(doc(db, 'expenses', spend.expenseId));
      return bg(b.commit());
    },
    watchCats(cb) {
      return onSnapshot(collection(db, 'cats'), s => {
        const out = {}; s.docs.forEach(d => { out[d.id] = d.data().category; }); cb(out);
      }, () => cb({}));
    },
    learnCat(key, category) { return bg(setDoc(doc(db, 'cats', key), { category })); },
    // "Amma pays back" switch. Returns the plan's action; 'refuse' carries a reason.
    async setAmma(spend, expense, on, itemKn = null) {
      const plan = planAmmaToggle(spend, expense, on);
      const b = writeBatch(db);
      if (plan.action === 'create') {
        const ref = doc(collection(db, 'expenses'));
        b.set(ref, { item: spend.name, itemKn, amount: ammaAmount(spend), date: spend.date || todayIST(), createdAt: now(), notifiedAt: null, paidBy: null });
        b.update(doc(db, 'spends', spend.id), { amma: true, expenseId: ref.id });
      } else if (plan.action === 'delete') {
        b.delete(doc(db, 'expenses', spend.expenseId));
        b.update(doc(db, 'spends', spend.id), { amma: false, expenseId: null });
      } else if (plan.action === 'unlink') {
        b.update(doc(db, 'spends', spend.id), { amma: false, expenseId: null });
      } else return plan;
      bg(b.commit());
      return plan;
    },
    updateExpense(id, patch) { return bg(updateDoc(doc(db, 'expenses', id), patch)); },
    deleteExpense(id) { return bg(deleteDoc(doc(db, 'expenses', id))); },

    async startPayment({ amount, expenseIds }) {
      const r = await addDoc(collection(db, 'payments'), {
        amount, expenseIds, method: 'upi', status: 'waiting', by: uid,
        upiRef: null, payerName: null, createdAt: now(), resolvedAt: null
      });
      return r.id;
    },
    cancelPayment(id) { return updateDoc(doc(db, 'payments', id), { status: 'cancelled', resolvedAt: now() }); },

    // Owner: confirm a payment by hand and mark the items it covers as paid.
    async resolvePayment(id, expenseIds, ownMoney = 0) {
      const b = writeBatch(db);
      b.update(doc(db, 'payments', id), { status: 'confirmed', expenseIds, ownMoney, resolvedAt: now() });
      expenseIds.forEach(e => b.update(doc(db, 'expenses', e), { paidBy: id }));
      await b.commit();
    },
    // A bank credit and Amma's waiting payment are the same money: the bank one keeps her items, hers is cancelled.
    async mergePayment(bankId, plan) {
      const b = writeBatch(db);
      b.update(doc(db, 'payments', bankId), { ...plan.bank, resolvedAt: now() });
      plan.markPaid.forEach(e => b.update(doc(db, 'expenses', e), { paidBy: bankId }));
      b.update(doc(db, 'payments', plan.cancel), { status: 'cancelled', resolvedAt: now() });
      await b.commit();
    },
    markPersonal(id) { return updateDoc(doc(db, 'payments', id), { status: 'personal', resolvedAt: now() }); },
    rejectPayment(id) { return updateDoc(doc(db, 'payments', id), { status: 'cancelled', resolvedAt: now() }); },
    async recordCash({ amount, expenseIds }) {
      const ref = doc(collection(db, 'payments'));
      const b = writeBatch(db);
      b.set(ref, { amount, expenseIds, method: 'cash', status: 'confirmed', by: uid,
                   upiRef: null, payerName: null, createdAt: now(), resolvedAt: now() });
      expenseIds.forEach(e => b.update(doc(db, 'expenses', e), { paidBy: ref.id }));
      await b.commit();
    }
  };
}
