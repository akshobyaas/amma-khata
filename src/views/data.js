// Everything his screens need, kept live: Amma's items and payments, his spends and learned categories.
import { combine } from '../spending.js';
import { categorise } from '../categorise.js';

export function watchAll(store, cb) {
  const d = { expenses: [], payments: [], spends: [], cats: {} };
  const emit = () => cb({ ...d, entries: combine(d.spends, d.expenses, name => categorise(name, d.cats)) });
  const stops = [
    store.watch(x => { d.expenses = x.expenses; d.payments = x.payments; emit(); }),
    store.watchSpends ? store.watchSpends(s => { d.spends = s; emit(); }) : () => {},
    store.watchCats ? store.watchCats(c => { d.cats = c; emit(); }) : () => {},
  ];
  return () => stops.forEach(f => f && f());
}

// One colour per category, amber/burgundy family first, for the ring and the dots.
export const CAT_COLORS = {
  'Bike-Fuel': '#FFBA08', 'Bike-Service': '#A3122F', 'Bike-Parts': '#E07A2F', 'Riding gear': '#8C5A2B',
  'Food': '#E9C46A', 'Groceries': '#7FB069', 'Travel': '#4EA8DE', 'Shopping': '#C77DFF', 'Bills & recharge': '#90A4AE',
  'Health': '#EF6F6C', 'College': '#5C7AEA', 'Fun': '#F28482', 'Other': '#8D8A88', 'To tag': '#B5B1AF',
};
export const colorOf = c => CAT_COLORS[c ?? 'To tag'] || '#8D8779';

export function dayLabel(iso, today) {
  if (!iso) return 'No date';
  if (iso === today) return 'Today';
  const y = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
  if (iso === y) return 'Yesterday';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
}
