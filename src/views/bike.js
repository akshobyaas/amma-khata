// Bike: Ixora's page of the khata — all-time total, fuel and mileage lines, month by month,
// where it went, orders and their items, latest entries.
import { h } from '../dom.js';
import { money } from '../spending.js';
import { countTo } from '../motion.js';
import { bikeStats, isBike } from '../bike.js';
import { watchAll, loading, ledgerLine, splitBar } from './data.js';
import { entryRow } from './home.js';
import { openSpendSheet } from './spend-sheet.js';

export function mount(el, ctx) {
  el.replaceChildren(loading());
  let shown = 0;
  const stop = watchAll(ctx.store, data => {
    const s = bikeStats(data.entries);
    const fig = h('div', { class: 'total-figure' }, money(shown));
    const months = Object.entries(s.monthly).slice(-8);
    const peak = Math.max(1, ...months.map(([, v]) => v));
    const bike = data.entries.filter(isBike);
    const orders = bike.filter(e => bike.some(i => i.parentId === e.id));
    const recent = bike.filter(e => !e.parentId).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 10);
    const short = v => v >= 1000 ? '₹' + (v / 1000).toFixed(1) + 'k' : money(v);

    el.replaceChildren(h('section', { class: 'screen bike' },
      h('header', { class: 'total' },
        h('h1', { class: 'total-month' }, 'Ixora, all time'),
        fig,
        h('p', { class: 'total-note' }, bike.filter(e => !e.parentId).length + ' entries on the Hunter 350')),
      h('ul', { class: 'lines' },
        ledgerLine('Petrol, per litre', s.avgPerLitre ? money(s.avgPerLitre) : 'No litres yet'),
        ledgerLine('Petrol bought', s.litres ? s.litres + ' L in ' + s.fills + ' fills' : s.fills + ' fills'),
        ledgerLine('Mileage', s.kmPerLitre ? s.kmPerLitre + ' km/L' : 'add km at fill-up', { tone: s.kmPerLitre ? '' : 'hint' })),
      months.length ? h('figure', { class: 'months' },
        h('figcaption', { class: 'section-title' }, 'Month by month'),
        h('div', { class: 'bars' }, months.map(([m, v], i) => h('div', { class: 'bar-col' + (i === months.length - 1 ? ' now' : ''), title: money(v) },
          h('span', { class: 'bar-amt' }, short(v)),
          h('i', { style: `--h:${Math.max(4, Math.round(v / peak * 100))}%` }),
          h('span', { class: 'bar-m' }, new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' })))))) : null,
      Object.keys(s.byCategory).length ? h('h2', { class: 'section-title' }, 'Where it went') : null,
      Object.keys(s.byCategory).length ? splitBar(s.byCategory, money) : null,
      orders.length ? h('h2', { class: 'section-title' }, 'Orders') : null,
      orders.length ? h('ul', { class: 'khata orders' }, orders.map(o => h('li', { class: 'order' }, h('details', {},
        h('summary', {}, h('span', { class: 'lmargin' }), h('span', { class: 'lname' }, o.name), h('span', { class: 'lamt' }, money(o.amount))),
        h('ul', {}, bike.filter(i => i.parentId === o.id).map(i => h('li', {}, h('span', {}, i.name), h('span', {}, money(i.amount))))))))) : null,
      h('h2', { class: 'section-title' }, 'Latest'),
      h('ul', { class: 'khata' }, recent.map(e => entryRow(e, () => openSpendSheet(e, ctx, data))))));
    countTo(fig, shown, s.total, money);
    shown = s.total;
  });
  return stop;
}
