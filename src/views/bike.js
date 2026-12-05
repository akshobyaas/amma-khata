// Bike: Ixora's numbers inside Lekka — total, fuel, mileage, month by month, orders and their items.
import { h } from '../dom.js';
import { money } from '../spending.js';
import { todayIST } from '../format.js';
import { countTo } from '../motion.js';
import { bikeStats, isBike } from '../bike.js';
import { watchAll, loading, colorOf } from './data.js';
import { entryRow } from './home.js';
import { openSpendSheet } from './spend-sheet.js';

export function mount(el, ctx) {
  el.replaceChildren(loading());
  let shown = 0;
  const stop = watchAll(ctx.store, data => {
    const s = bikeStats(data.entries);
    const today = todayIST();
    const fig = h('div', { class: 'hero-figure' }, money(shown));
    const months = Object.entries(s.monthly).slice(-8);
    const peak = Math.max(1, ...months.map(([, v]) => v));
    const bike = data.entries.filter(isBike);
    const orders = bike.filter(e => bike.some(i => i.parentId === e.id));
    const recent = bike.filter(e => !e.parentId).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 10);
    const cats = Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]);

    el.replaceChildren(h('section', { class: 'screen bike' },
      h('p', { class: 'eyebrow' }, 'Ixora · Hunter 350 · all time'), fig,
      h('p', { class: 'hero-sub' }, bike.filter(e => !e.parentId).length + ' entries'),
      h('div', { class: 'cards2' },
        h('div', { class: 'card glass stagger' }, h('span', { class: 'card-label' }, 'Fuel'),
          h('strong', { class: 'card-figure' }, s.avgPerLitre ? money(s.avgPerLitre) + '/L' : '—'),
          h('span', { class: 'meta' }, s.fills + ' fills' + (s.litres ? ' · ' + s.litres + ' L' : ''))),
        h('div', { class: 'card glass stagger' }, h('span', { class: 'card-label' }, 'Mileage'),
          h('strong', { class: 'card-figure' }, s.kmPerLitre ? s.kmPerLitre + ' km/L' : '—'),
          h('span', { class: 'meta' }, s.km ? s.km + ' km tracked' : 'Add odometer km when you fill up'))),
      months.length ? h('div', { class: 'card glass stagger' }, h('span', { class: 'card-label' }, 'Month by month'),
        h('div', { class: 'bars' }, months.map(([m, v], i) => h('div', { class: 'bar-col', title: money(v) },
          h('span', { class: 'bar-amt' }, v >= 1000 ? '₹' + (v / 1000).toFixed(1) + 'k' : money(v)),
          h('i', { style: `--h:${Math.max(4, Math.round(v / peak * 100))}%;--i:${i}` }),
          h('span', { class: 'bar-m' }, new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' })))))) : null,
      cats.length ? h('div', { class: 'card glass stagger' }, h('span', { class: 'card-label' }, 'Where it went'),
        h('ul', { class: 'legend roomy' }, cats.map(([c, a]) => h('li', {}, h('i', { style: 'background:' + colorOf(c) }), h('span', {}, c), h('b', {}, money(a)))))) : null,
      orders.length ? h('h2', { class: 'section-title' }, 'Orders') : null,
      orders.length ? h('div', { class: 'orders' }, orders.map(o => h('details', { class: 'card glass order' },
        h('summary', {}, h('span', {}, o.name), h('b', {}, money(o.amount))),
        h('ul', {}, bike.filter(i => i.parentId === o.id).map(i => h('li', {}, h('span', {}, i.name), h('span', {}, money(i.amount)))))))) : null,
      h('h2', { class: 'section-title' }, 'Latest'),
      h('ul', { class: 'entries' }, recent.map((e, i) => entryRow(e, today, () => openSpendSheet(e, ctx, data), i)))));
    countTo(fig, shown, s.total, money);
    shown = s.total;
  });
  return stop;
}
