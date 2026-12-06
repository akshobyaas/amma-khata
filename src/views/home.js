// Home: this month's spending, what Amma owes, what's left to tag, where the money went, latest entries.
import { h } from '../dom.js';
import { totals, money } from '../spending.js';
import { balance } from '../ledger.js';
import { todayIST } from '../format.js';
import { countTo } from '../motion.js';
import { watchAll, loading, colorOf, dayLabel } from './data.js';
import { icon, CAT_ICONS } from '../icons.js';
import { openSpendSheet } from './spend-sheet.js';

export function mount(el, ctx) {
  el.replaceChildren(loading());
  let shown = 0, data = null;
  const stop = watchAll(ctx.store, d => { data = d; render(); });

  function ring(byCategory, total) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('class', 'ring'); svg.setAttribute('aria-hidden', 'true');
    const r = 48, c = 2 * Math.PI * r; let off = 0;
    const base = document.createElementNS(ns, 'circle');
    Object.entries({ cx: 60, cy: 60, r, class: 'ring-base' }).forEach(([k, v]) => base.setAttribute(k, v));
    svg.append(base);
    for (const [cat, amt] of Object.entries(byCategory).sort((a, b) => b[1] - a[1])) {
      const len = total ? (amt / total) * c : 0;
      const s = document.createElementNS(ns, 'circle');
      Object.entries({ cx: 60, cy: 60, r, stroke: colorOf(cat === 'To tag' ? null : cat), 'stroke-dasharray': `${Math.max(len - 2, 0)} ${c}`,
        'stroke-dashoffset': -off, class: 'ring-seg' }).forEach(([k, v]) => s.setAttribute(k, v));
      svg.append(s); off += len;
    }
    return svg;
  }

  function render() {
    const today = todayIST(), month = today.slice(0, 7);
    const m = totals(data.entries, { month });
    const untagged = data.entries.filter(e => e.category == null && !e.parentId);
    const due = Math.max(balance(data.expenses, data.payments), 0);
    const monthName = new Date(today + 'T00:00:00').toLocaleDateString('en-IN', { month: 'long' });
    const fig = h('div', { class: 'hero-figure' }, money(shown));
    const top = Object.entries(m.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const recent = [...data.entries].filter(e => !e.parentId && e.date)
      .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 8);

    el.replaceChildren(h('section', { class: 'screen home' },
      h('p', { class: 'eyebrow' }, 'Spent in ' + monthName),
      fig,
      h('p', { class: 'hero-sub' }, m.count + (m.count === 1 ? ' entry' : ' entries') + ' this month'),
      h('div', { class: 'cards2' },
        h('button', { type: 'button', class: 'card glass stagger', onclick: () => ctx.go('amma') },
          h('span', { class: 'card-label' }, icon('heart-handshake'), 'Amma owes'), h('strong', { class: 'card-figure red' }, money(due))),
        h('button', { type: 'button', class: 'card glass stagger' + (untagged.length ? ' attention' : ''), onclick: () => { sessionStorage.setItem('lekka-filter', 'untagged'); ctx.go('spends'); } },
          h('span', { class: 'card-label' }, icon('tag'), 'To tag'),
          h('strong', { class: 'card-figure' }, untagged.length ? String(untagged.length) : h('span', { class: 'all-done' }, icon('check-circle', null, 'fill'), 'All done')),
          untagged.length ? h('span', { class: 'meta' }, money(untagged.reduce((s, e) => s + e.amount, 0))) : null)),
      top.length ? h('div', { class: 'card glass split stagger' }, ring(m.byCategory, m.total),
        h('ul', { class: 'legend' }, top.map(([c, a]) => h('li', {}, h('i', { style: 'background:' + colorOf(c === 'To tag' ? null : c) }), h('span', {}, c), h('b', {}, money(a)))))) : null,
      h('h2', { class: 'section-title' }, 'Latest'),
      h('ul', { class: 'entries' }, recent.map((e, i) => entryRow(e, today, () => openSpendSheet(e, ctx, data), i)))));
    countTo(fig, shown, m.total, money);
    shown = m.total;
  }
  return stop;
}

export function entryRow(e, today, onclick, i = 0) {
  return h('li', { class: 'entry stagger', style: `--i:${Math.min(i, 12)}` }, h('button', { type: 'button', onclick },
    h('span', { class: 'cat-tile', style: '--c:' + colorOf(e.category) }, icon(CAT_ICONS[e.category || 'To tag'] || 'tag', null, 'duotone')),
    h('span', { class: 'entry-what' }, h('span', { class: 'entry-name' }, e.name),
      h('span', { class: 'meta' }, [e.category || 'To tag', dayLabel(e.date, today), e.amma ? (e.ammaPaid ? 'Amma paid' : 'Amma pays') : null, e.paid ? 'of ' + money(e.paid) : null].filter(Boolean).join(' · '))),
    h('span', { class: 'entry-amt' }, money(e.amount))));
}
