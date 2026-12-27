import { h, shortDate, longDate } from '../dom.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { inr, groupByDate, fill } from '../format.js';
import { animateCancel } from '../motion.js';
import { paidItems } from '../ledger.js';

const stateKey = { waiting: 'statusWaiting', confirmed: 'statusConfirmed', needs_check: 'statusNeedsCheck', cancelled: 'statusCancelled', personal: 'statusPersonal' };
const istDay = ms => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10);

export function historyList(payments, lang, { showCancelled = false, expenses = [] } = {}) {
  const list = payments.filter(p => showCancelled || p.status !== 'cancelled')
    .sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  if (!list.length) return h('ul', { class: 'ledger history' }, h('li', { class: 'empty' }, t('noPayments', lang)));
  // A payment row opens to show the items it paid for, newest first.
  return h('ul', { class: 'ledger history' }, list.flatMap(p => {
    const items = p.status === 'confirmed' ? paidItems(p, expenses) : [];
    const sub = items.length ? h('li', { class: 'paid-items', hidden: true },
      h('ul', {}, items.map(e => h('li', {},
        h('span', { class: 'pi-date' }, shortDate(e.date, lang)),
        h('span', { class: 'pi-name' }, e.item),
        h('span', { class: 'pi-amt' }, inr(e.amount)))))) : null;
    const toggle = sub ? (ev) => {
      const row = ev.currentTarget; const open = sub.hidden;
      sub.hidden = !open; row.setAttribute('aria-expanded', String(open));
    } : null;
    const row = h('li', { class: 'row' + (sub ? ' has-items' : ''), onclick: toggle,
        role: sub ? 'button' : null, tabindex: sub ? '0' : null, 'aria-expanded': sub ? 'false' : null,
        onkeydown: sub ? (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.currentTarget.click(); } } : null },
      h('span', { class: 'badge' + (p.status === 'confirmed' ? ' ok' : ''), 'aria-hidden': 'true' }, p.status === 'confirmed' ? icon('check', null, 'bold') : ''),
      h('span', { class: 'what' },
        h('span', { class: 'name' }, shortDate(istDay(p.createdAt), lang)),
        h('span', { class: 'state ' + (p.status === 'needs_check' ? 'waiting' : p.status) },
          t(stateKey[p.status], lang) + (p.method === 'cash' ? ', ' + t('cash', lang) : '')),
        p.payerName ? h('span', { class: 'meta' }, p.payerName) : null,
        items.length ? h('span', { class: 'meta items-count' }, (items.length === 1 ? t('oneItem', lang) : fill(t('nItems', lang), { n: items.length })), icon('chevron-right', null, 'bold')) : null),
      h('span', { class: 'amt' }, inr(p.amount)));
    return sub ? [row, sub] : [row];
  }));
}

// Rows grouped under one date line per day, the way a khata is written.
export function datedRows(items, lang, rowFor) {
  return groupByDate(items).flatMap(g => [
    h('li', { class: 'date-row' }, h('span', {}, longDate(g.date, lang))),
    ...g.items.map(rowFor)
  ]);
}

// The cover band: label, the balance written as a ledger total (double rule), and a plain summary line.
export function band(lang, due, open, toggle, small = false) {
  const label = due > 0 ? t('balance', lang) : due < 0 ? t('credit', lang) : t('allClear', lang);
  const since = open.length ? longDate(open[0].date, lang) : null;
  const sub = since ? fill(t(open.length === 1 ? 'oneItemSince' : 'itemsSince', lang), { n: open.length, d: since }) : null;
  return h('header', { class: 'band' },
    h('div', { class: 'band-top' }, h('span', { class: 'band-label' }, label), toggle),
    h('div', { class: 'figure total' + (small ? ' small' : '') }, inr(Math.abs(due))),
    sub ? h('p', { class: 'band-sub' }, sub) : null);
}

// A tickable list of unpaid items for sheets. Returns { el, ids() }.
export function pickList(open, preselected, lang, onChange = () => {}) {
  const chosen = new Set(preselected);
  const el = h('ul', { class: 'ledger pick' }, open.map(e => {
    const box = h('input', { type: 'checkbox', id: 'pk-' + e.id, checked: chosen.has(e.id),
      onchange: ev => { ev.target.checked ? chosen.add(e.id) : chosen.delete(e.id); onChange(); } });
    return h('li', { class: 'row' }, h('label', { for: 'pk-' + e.id },
      h('span', { class: 'cell' }, box, h('span', { class: 'tick', 'aria-hidden': 'true' })),
      h('span', { class: 'what' }, h('span', { class: 'name' }, e.item), h('span', { class: 'meta' }, shortDate(e.date, lang))),
      h('span', { class: 'amt' }, inr(e.amount))));
  }));
  return { el, ids: () => open.filter(e => chosen.has(e.id)).map(e => e.id) };
}

export function sheet(titleText, body, actions) {
  const dlg = h('dialog', { 'aria-label': titleText }, h('h2', {}, titleText), body, h('div', { class: 'sheet-actions' }, actions));
  dlg.addEventListener('close', () => dlg.remove());
  animateCancel(dlg);
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}
