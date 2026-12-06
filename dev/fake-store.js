// In-memory store with the same API as src/db.js, for previewing screens without Firebase.
import { planAmmaToggle, ammaAmount } from '../src/link.js';

export function createFakeStore({ role = 'amma', expenses = [], payments = [], spends = [] } = {}) {
  const logCbs = [];
  const state = { expenses: structuredClone(expenses), payments: structuredClone(payments), names: {}, spends: structuredClone(spends), cats: {}, logs: [{ id: 'l0', by: 'u-amma', at: Date.parse('2026-11-29T15:50:00Z'), action: 'open', detail: {} }, { id: 'l1', by: 'u-amma', at: Date.parse('2026-11-29T15:51:00Z'), action: 'pay', detail: { kind: 'all', amount: 5210, items: 9 } }, { id: 'l2', by: 'u-amma', at: Date.parse('2026-11-29T15:52:00Z'), action: 'share', detail: { amount: 5210, result: 'closed' } }],
    devices: [{ id: 'u-owner', role: 'owner', label: "Akshobya's phone", fcmToken: 'x' }, { id: 'u-amma', role: 'amma', label: "Amma's phone", fcmToken: null }] };
  const subs = new Set();
  let n = 100;
  const emit = () => subs.forEach(cb => cb(structuredClone(state)));
  const spendCbs = [];
  const emitSpends = () => spendCbs.forEach(f => f());
  const now = () => Date.now();
  const find = (list, id) => state[list].find(x => x.id === id);
  return {
    uid: 'u-' + role,
    async myDevice() { return { role, lang: 'kn' }; },
    async bindDevice() {}, async saveToken() {}, async setLang() {},
    watchNames(cb) { queueMicrotask(() => cb({ ...state.names })); return () => {}; },
    async saveName(k, kn) { state.names[k] = kn; },
    log(action, detail = {}) { state.logs.unshift({ id: 'l' + Math.random(), by: this.uid, at: Date.now(), action, detail }); logCbs.forEach(f => f(structuredClone(state.logs))); },
    watchLogs(cb) { logCbs.push(cb); queueMicrotask(() => cb(structuredClone(state.logs))); return () => {}; },
    watchDevices(cb) { queueMicrotask(() => cb(structuredClone(state.devices))); return () => {}; },
    watchSpends(cb) { const f = () => cb(structuredClone(state.spends)); spendCbs.push(f); queueMicrotask(f); return () => {}; },
    async addSpend(data) { const id = 's' + n++; state.spends.push({ id, category: null, amma: false, expenseId: null, createdAt: now(), ...data }); emitSpends(); return id; },
    async updateSpend(id, patch) { Object.assign(find('spends', id), patch); emitSpends(); },
    async deleteSpend(spend, expense = null) {
      state.spends = state.spends.filter(x => x.id !== spend.id);
      if (spend.expenseId && expense && !expense.paidBy) state.expenses = state.expenses.filter(e => e.id !== spend.expenseId);
      emitSpends(); emit();
    },
    watchCats(cb) { queueMicrotask(() => cb({ ...state.cats })); return () => {}; },
    async learnCat(k, c) { state.cats[k] = c; },
    async setAmma(spend, expense, on, itemKn = null) {
      const plan = planAmmaToggle(spend, expense, on); const s = find('spends', spend.id);
      if (plan.action === 'create') { const id = 'e' + n++; state.expenses.push({ id, item: spend.name, itemKn, amount: ammaAmount(spend), date: spend.date, createdAt: now(), notifiedAt: null, paidBy: null }); Object.assign(s, { amma: true, expenseId: id }); }
      else if (plan.action === 'delete') { state.expenses = state.expenses.filter(e => e.id !== spend.expenseId); Object.assign(s, { amma: false, expenseId: null }); }
      else if (plan.action === 'unlink') Object.assign(s, { amma: false, expenseId: null });
      emit(); emitSpends(); return plan;
    },
    async removeDevice(id) { state.devices = state.devices.filter(d => d.id !== id); },
    watch(cb) { subs.add(cb); queueMicrotask(() => cb(structuredClone(state))); return () => subs.delete(cb); },
    async addExpense(e) { state.expenses.push({ id: 'e' + n++, createdAt: now(), notifiedAt: null, paidBy: null, ...e }); emit(); },
    async updateExpense(id, patch) { Object.assign(find('expenses', id), patch); emit(); },
    async deleteExpense(id) { state.expenses = state.expenses.filter(e => e.id !== id); emit(); },
    async startPayment({ amount, expenseIds }) {
      const id = 'p' + n++;
      state.payments.push({ id, amount, expenseIds, method: 'upi', status: 'waiting', by: 'u-amma', createdAt: now(), resolvedAt: null });
      emit(); return id;
    },
    async cancelPayment(id) { find('payments', id).status = 'cancelled'; emit(); },
    async resolvePayment(id, expenseIds, ownMoney = 0) {
      Object.assign(find('payments', id), { status: 'confirmed', expenseIds, ownMoney, resolvedAt: now() });
      expenseIds.forEach(e => (find('expenses', e).paidBy = id)); emit();
    },
    async markPersonal(id) { find('payments', id).status = 'personal'; emit(); },
    async rejectPayment(id) { find('payments', id).status = 'cancelled'; emit(); },
    async recordCash({ amount, expenseIds }) {
      const id = 'p' + n++;
      state.payments.push({ id, amount, expenseIds, method: 'cash', status: 'confirmed', createdAt: now(), resolvedAt: now() });
      expenseIds.forEach(e => (find('expenses', e).paidBy = id)); emit();
    },
    _confirm(id) { const p = find('payments', id); this.resolvePayment(id, p.expenseIds); }
  };
}
