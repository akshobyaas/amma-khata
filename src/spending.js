// Akshobya's own spending: one list built from his spends and Amma's items, with totals.
// Pure — no Firebase, no DOM. Amounts are summed in paise so ₹11.52 stays exact.
import { inr } from './format.js';

export const CATEGORIES = ['Bike-Fuel', 'Bike-Service', 'Bike-Parts', 'Riding gear', 'Food', 'Groceries',
  'Travel', 'Shopping', 'Bills & recharge', 'Health', 'College', 'Fun', 'Other'];

export const money = inr;
const paise = n => Math.round((Number(n) || 0) * 100);
const rupees = p => p / 100;

// Every entry once: spends as they are, plus Amma's items that no spend links to.
export function combine(spends, expenses, categorise = () => null) {
  const byId = new Map(expenses.map(e => [e.id, e]));
  const linked = new Set();
  const out = spends.map(s => {
    const ex = s.expenseId ? byId.get(s.expenseId) : null;
    if (ex) linked.add(ex.id);
    // Split bill: only his share counts; the full bill stays on the spend for bank matching.
    const share = s.share > 0 && s.share < s.amount ? s.share : null;
    return {
      ...(share ? { paid: s.amount, share } : {}),
      id: s.id, name: s.name, amount: share ?? s.amount, date: s.date ?? null, category: s.category ?? null,
      source: s.source || 'manual', amma: !!s.amma, ammaPaid: !!(ex && ex.paidBy), ref: s.ref || null,
      bike: s.bike || null, parentId: s.parentId || null, note: s.note || '', check: !!s.check,
      createdAt: s.createdAt || 0, kind: 'spend', expenseId: s.expenseId || null,
    };
  });
  for (const e of expenses) {
    if (linked.has(e.id)) continue;
    out.push({
      id: 'amma-' + e.id, name: e.item, amount: e.amount, date: e.date ?? null,
      category: categorise(e.item) || 'Other', source: 'amma', amma: true, ammaPaid: !!e.paidBy,
      ref: null, bike: null, parentId: null, note: '', check: false, createdAt: e.createdAt || 0,
      kind: 'amma-only', expenseId: e.id,
    });
  }
  return out;
}

// Order items are details of their order: never added to totals a second time.
export const counted = entries => entries.filter(e => !e.parentId);

export function totals(entries, { month = null } = {}) {
  const rows = counted(entries).filter(e => !month || (e.date && e.date.startsWith(month)));
  const by = {};
  let total = 0, untagged = 0;
  for (const e of rows) {
    const p = paise(e.amount);
    total += p;
    if (e.category == null) untagged++;
    const c = e.category ?? 'To tag';
    by[c] = (by[c] || 0) + p;
  }
  const byCategory = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, rupees(v)]));
  return { total: rupees(total), byCategory, untagged, count: rows.length };
}

// He quick-adds "tea 40" after the bank email for ₹40 already arrived: reuse that untagged bank entry
// (same amount, today or yesterday) instead of counting the tea twice.
export function findBankTwin(p, today, spends) {
  const prev = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  const c = n => Math.round(Number(n) * 100);
  return spends.filter(s => s.source === 'canara' && s.category == null && c(s.amount) === c(p.amount) && (s.date === today || s.date === prev))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null;
}
