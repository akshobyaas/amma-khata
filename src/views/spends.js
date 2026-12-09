// Every spend as one ledger: search, category chips, running total; each day opens with its date and total.
import { h } from '../dom.js';
import { CATEGORIES, totals, money } from '../spending.js';
import { todayIST } from '../format.js';
import { watchAll, loading, dayLabel, marginDate } from './data.js';
import { entryRow } from './home.js';
import { openSpendSheet } from './spend-sheet.js';
import { icon } from '../icons.js';

export function mount(el, ctx) {
  el.replaceChildren(loading());
  let data = null, q = '', filter = 'all';
  try { const f = sessionStorage.getItem('lekka-filter'); if (f) { filter = f; sessionStorage.removeItem('lekka-filter'); } } catch {}
  const search = h('input', { type: 'search', class: 'search', placeholder: 'Search spends', oninput: e => { q = e.target.value.toLowerCase(); draw(); } });
  const chipRow = h('div', { class: 'chips' });
  const sum = h('p', { class: 'running' });
  const list = h('div', { class: 'groups' });
  el.replaceChildren(h('section', { class: 'screen' }, h('h1', { class: 'screen-title' }, 'Spends'), h('label', { class: 'search-wrap' }, icon('search'), search), chipRow, sum, list));
  const stop = watchAll(ctx.store, d => { data = d; draw(); });

  function chips() {
    const used = new Set(data.entries.map(e => e.category).filter(Boolean));
    const opts = [['all', 'All'], ['untagged', 'To tag'], ...CATEGORIES.filter(c => used.has(c)).map(c => [c, c])];
    chipRow.replaceChildren(...opts.map(([k, label]) => h('button', { type: 'button', class: 'chip' + (k === filter ? ' on' : ''), onclick: () => { filter = k; draw(); } }, label)));
  }

  function draw() {
    if (!data) return;
    chips();
    const today = todayIST();
    const rows = data.entries.filter(e => !e.parentId)
      .filter(e => filter === 'all' || (filter === 'untagged' ? e.category == null : e.category === filter))
      .filter(e => !q || (e.name + ' ' + (e.category || '')).toLowerCase().includes(q));
    const t = totals(rows);
    sum.replaceChildren(h('span', {}, rows.length + (rows.length === 1 ? ' entry' : ' entries')), h('b', {}, money(t.total)));
    const groups = new Map();
    for (const e of [...rows].sort((a, b) => (b.date || '0000') .localeCompare(a.date || '0000') || b.createdAt - a.createdAt)) {
      const k = e.date || '';
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(e);
    }
    const dayRow = (iso, es) => {
      const d = marginDate(iso || null);
      return h('li', { class: 'lday' }, h('span', { class: 'lmargin' }, h('b', {}, d.day), h('small', {}, d.mon)),
        h('h3', { class: 'lday-name' }, dayLabel(iso || null, today)), h('span', { class: 'lamt' }, money(totals(es).total)));
    };
    list.replaceChildren(rows.length
      ? h('ul', { class: 'khata' }, [...groups].flatMap(([iso, es]) => [dayRow(iso, es), ...es.map(e => entryRow(e, () => openSpendSheet(e, ctx, data), { showDate: false }))]))
      : h('p', { class: 'empty-big' }, filter === 'untagged' ? h('span', { class: 'with-ic' }, icon('check-circle', null, 'fill'), 'All tagged') : 'Nothing here yet'));
  }
  return stop;
}
