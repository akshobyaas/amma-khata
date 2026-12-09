// Home, written like a page of the khata: this month's total with a double rule, what Amma owes
// and what's left to tag as ledger lines, where the money went, then the latest entries.
import { h } from '../dom.js';
import { totals, money } from '../spending.js';
import { balance } from '../ledger.js';
import { todayIST } from '../format.js';
import { countTo } from '../motion.js';
import { watchAll, loading, ledgerLine, splitBar, marginDate } from './data.js';
import { icon, CAT_ICONS } from '../icons.js';
import { openSpendSheet } from './spend-sheet.js';

export function mount(el, ctx) {
  el.replaceChildren(loading());
  let shown = 0, data = null;
  const stop = watchAll(ctx.store, d => { data = d; render(); });

  function render() {
    const today = todayIST(), month = today.slice(0, 7);
    const m = totals(data.entries, { month });
    const untagged = data.entries.filter(e => e.category == null && !e.parentId);
    const due = Math.max(balance(data.expenses, data.payments), 0);
    const monthName = new Date(today + 'T00:00:00').toLocaleDateString('en-IN', { month: 'long' });
    const fig = h('div', { class: 'total-figure' }, money(shown));
    const recent = [...data.entries].filter(e => !e.parentId && e.date)
      .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 8);
    const toTag = untagged.reduce((s, e) => s + e.amount, 0);

    el.replaceChildren(h('section', { class: 'screen home' },
      h('header', { class: 'total' },
        h('h1', { class: 'total-month' }, 'Spent in ' + monthName),
        fig,
        h('p', { class: 'total-note' }, m.count + (m.count === 1 ? ' entry' : ' entries'))),
      h('ul', { class: 'lines' },
        ledgerLine('Amma owes', money(due), { onclick: () => ctx.go('amma'), tone: due > 0 ? 'owed' : '' }),
        untagged.length
          ? ledgerLine('Still to tag (' + untagged.length + ')', money(toTag), { tone: 'waiting', onclick: () => { sessionStorage.setItem('lekka-filter', 'untagged'); ctx.go('spends'); } })
          : ledgerLine(h('span', { class: 'with-ic' }, icon('check-circle', null, 'fill'), 'Everything is tagged'), '', { tone: 'done' })),
      m.total ? splitBar(m.byCategory, money) : null,
      h('h2', { class: 'section-title' }, 'Latest'),
      // like a khata, the date is written once per day
      h('ul', { class: 'khata' }, recent.map((e, i) => entryRow(e, () => openSpendSheet(e, ctx, data), { showDate: i === 0 || recent[i - 1].date !== e.date })))));
    countTo(fig, shown, m.total, money);
    shown = m.total;
  }
  return stop;
}

// One ledger row: date in the red margin, what it was, then the amount in its own column.
// showDate=false leaves the margin empty for rows under a day heading.
export function entryRow(e, onclick, { showDate = true } = {}) {
  const d = marginDate(e.date);
  const notes = [
    e.category ? h('span', { class: 'cat' }, icon(CAT_ICONS[e.category] || 'tag'), e.category) : h('span', { class: 'cat waiting' }, icon('circle-dashed'), 'To tag'),
    e.amma ? h('span', { class: 'note-amma' }, e.ammaPaid ? 'Amma paid' : 'Amma pays') : null,
    e.paid ? h('span', {}, 'of ' + money(e.paid)) : null,
  ].filter(Boolean);
  return h('li', { class: 'lrow' }, h('button', { type: 'button', onclick },
    h('span', { class: 'lmargin', 'aria-hidden': showDate ? null : 'true' }, showDate ? [h('b', {}, d.day), h('small', {}, d.mon)] : null),
    h('span', { class: 'lwhat' }, h('span', { class: 'lname' }, e.name), h('span', { class: 'lnotes' }, ...notes)),
    h('span', { class: 'lamt' }, money(e.amount))));
}
