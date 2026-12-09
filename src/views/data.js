// Everything his screens need, kept live: Amma's items and payments, his spends and learned categories.
import { h } from '../dom.js';
import { combine } from '../spending.js';
import { categorise } from '../categorise.js';

// Shown in a tab until its data has arrived.
export function loading() {
  return h('div', { class: 'loading', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Loading…');
}

export function watchAll(store, cb) {
  const d = { expenses: [], payments: [], spends: [], cats: {} };
  // Draw only once every stream has answered, so Home never flashes ₹0 or "All done" while loading.
  const waiting = new Set(['main', ...(store.watchSpends ? ['spends'] : []), ...(store.watchCats ? ['cats'] : [])]);
  const emit = (from) => {
    waiting.delete(from);
    if (waiting.size) return;
    cb({ ...d, entries: combine(d.spends, d.expenses, name => categorise(name, d.cats)) });
  };
  const stops = [
    store.watch(x => { d.expenses = x.expenses; d.payments = x.payments; emit('main'); }),
    store.watchSpends ? store.watchSpends(s => { d.spends = s; emit('spends'); }) : () => {},
    store.watchCats ? store.watchCats(c => { d.cats = c; emit('cats'); }) : () => {},
  ];
  return () => stops.forEach(f => f && f());
}

// Ledger pieces shared by Home, Spends and Bike.

// "Amma owes ........ ₹5,210": label, dotted leader, amount. A button when it leads somewhere.
export function ledgerLine(label, value, { onclick = null, tone = '' } = {}) {
  const kids = [h('span', { class: 'll-label' }, label), h('span', { class: 'll-leader', 'aria-hidden': 'true' }), h('b', { class: 'll-value' }, value)];
  return h('li', { class: 'll' + (tone ? ' ' + tone : '') }, onclick ? h('button', { type: 'button', onclick }, ...kids) : h('div', {}, ...kids));
}

// Where the money went: one bar split by share, inked darkest-first with red second, and a key.
export function splitBar(byCategory, money, max = 5) {
  const all = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const top = all.slice(0, max), rest = all.slice(max).reduce((t, [, v]) => t + v, 0);
  if (rest > 0) top.push(['Everything else', rest]);
  const total = top.reduce((t, [, v]) => t + v, 0) || 1;
  return h('figure', { class: 'split' },
    h('div', { class: 'split-bar', role: 'img', 'aria-label': top.map(([c, v]) => c + ' ' + money(v)).join(', ') },
      top.map(([, v], i) => h('i', { class: 's' + i, style: `flex-grow:${v / total}` }))),
    h('ul', { class: 'split-key' }, top.map(([c, v], i) => h('li', {}, h('i', { class: 's' + i, 'aria-hidden': 'true' }), h('span', {}, c), h('b', {}, money(v))))));
}

export function dayLabel(iso, today) {
  if (!iso) return 'No date';
  if (iso === today) return 'Today';
  const y = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
  if (iso === y) return 'Yesterday';
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: iso.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
}

// The date as written in a ledger's margin: day on top, short month under it.
export function marginDate(iso) {
  if (!iso) return { day: '–', mon: '' };
  const d = new Date(iso + 'T00:00:00');
  return { day: String(d.getDate()), mon: d.toLocaleDateString('en-IN', { month: 'short' }) };
}
