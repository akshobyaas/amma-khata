// In-memory store with the same API as src/db.js, for previewing screens without Firebase.
export function createFakeStore({ role = 'amma', expenses = [], payments = [] } = {}) {
  const logCbs = [];
  const state = { expenses: structuredClone(expenses), payments: structuredClone(payments), names: {}, logs: [{ id: 'l0', by: 'u-amma', at: Date.parse('2026-11-29T15:50:00Z'), action: 'open', detail: {} }, { id: 'l1', by: 'u-amma', at: Date.parse('2026-11-29T15:51:00Z'), action: 'pay', detail: { kind: 'all', amount: 5210, items: 9 } }, { id: 'l2', by: 'u-amma', at: Date.parse('2026-11-29T15:52:00Z'), action: 'share', detail: { amount: 5210, result: 'closed' } }],
    devices: [{ id: 'u-owner', role: 'owner', label: "Akshobya's phone", fcmToken: 'x' }, { id: 'u-amma', role: 'amma', label: "Amma's phone", fcmToken: null }] };
  const subs = new Set();
  let n = 100;
  const emit = () => subs.forEach(cb => cb(structuredClone(state)));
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
