import { h, langToggle, shortDate } from '../dom.js';
import { icon } from '../icons.js';
import { loading, ledgerLine, splitBar } from './data.js';
import { t } from '../i18n.js';
import { balance, unpaid, allocate, canEdit, isStale, pickable, mergePlan } from '../ledger.js';
import { inr, todayIST, parseAmount, fill } from '../format.js';
import { timeline } from '../activity.js';
import { kannadaName, nameKey, itemSuggestions, monthSummary, toCSV } from '../extras.js';
import { historyList, pickList, sheet, datedRows, band as coverBand } from './shared.js';
import { upiLink } from '../upi.js';
import { qrPng } from '../qr.js';
import { countTo, closeSheet } from '../motion.js';

// Akshobya's screen: add expenses, check payments, record cash.
export function mountOwner(root, { store, payee, getLang, setLang, notice = null }) {
  let data = { expenses: [], payments: [] };
  let names = {}, devices = [];
  root.classList.add('his-khata');   // his side's khata look; Amma's own screen keeps hers
  root.replaceChildren(loading());
  const stopData = store.watch(next => { data = next; render(); });
  const stopNames = store.watchNames ? store.watchNames(n => { names = n; }) : () => {};
  const stopDevices = store.watchDevices ? store.watchDevices(d => { devices = d; if (!firstRender) render(); }) : () => {};
  // Amma's activity lives in its own box, refilled in place so new events never disturb a form you're typing in.
  let logs = [];
  const actBox = h('div', { class: 'activity' });
  const stopLogs = store.watchLogs ? store.watchLogs(l => { logs = l; fillActivity(); }) : () => {};
  const stop = () => { stopData(); stopNames(); stopDevices(); stopLogs(); };

  function fillActivity() {
    const items = timeline(logs, data.payments, devices).slice(0, 60);
    if (!items.length) { actBox.replaceChildren(h('p', { class: 'empty' }, 'Nothing yet. Amma\'s taps will show up here.')); return; }
    const day = ms => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', weekday: 'short' }).format(ms);
    const time = ms => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(ms);
    const today = day(Date.now()), yest = day(Date.now() - 864e5);
    const out = []; let last = null;
    for (const x of items) {
      const d = day(x.at);
      if (d !== last) { out.push(h('li', { class: 'act-day' }, d === today ? 'Today' : d === yest ? 'Yesterday' : d)); last = d; }
      out.push(h('li', { class: 'act' + (x.bank ? ' bank' : '') },
        h('span', { class: 'act-time' }, time(x.at)),
        h('span', { class: 'act-text' }, x.text, devices.filter(v => v.role === 'amma').length > 1 && !x.bank ? h('span', { class: 'meta' }, ' · ' + x.who) : null)));
    }
    actBox.replaceChildren(h('ul', { class: 'act-list' }, out));
  }
  const seen = new Set();
  let firstRender = true, lastDue = 0;

  function field(label, input) { return h('label', { class: 'field' }, h('span', {}, label), input); }

  function checkSheet(p, lang) {
    const open = pickable(data.expenses, data.payments, p.id);
    const pre = p.expenseIds && p.expenseIds.length ? p.expenseIds : allocate(p.amount, open).expenseIds;
    const split = h('p', { class: 'note split-note' });
    const picked = () => open.filter(e => picker.ids().includes(e.id)).reduce((s, e) => s + e.amount, 0);
    const rest = () => Math.max(0, p.amount - picked());
    const showSplit = () => {
      const r = rest(), k = picked();
      split.hidden = !(k > 0 && r > 0);
      split.textContent = fill(t('splitNote', lang), { items: inr(k), rest: inr(r) });
    };
    const picker = pickList(open, pre, lang, showSplit);
    const who = [p.payerName, p.upiRef && 'UPI ' + p.upiRef].filter(Boolean).join(' · ');
    // A bank credit with no items and Amma's waiting payment within two days may be the same money sent at a different amount.
    const isBank = x => !!x.upiRef && x.status === 'needs_check' && !(x.expenseIds || []).length;
    const near = x => Math.abs(x.createdAt - p.createdAt) < 2 * 864e5;
    const partners = isBank(p) ? data.payments.filter(x => x.status === 'waiting' && near(x))
      : p.status === 'waiting' ? data.payments.filter(x => isBank(x) && near(x)) : [];
    const merge = partners.length ? h('div', { class: 'merge' }, h('p', { class: 'note' }, t('mergeNote', lang)),
      partners.map(x => h('button', { type: 'button', class: 'btn btn-line sheet-wide', onclick: async () => {
        const [bank, waiting] = isBank(p) ? [p, x] : [x, p];
        await store.mergePayment(bank.id, mergePlan(bank, waiting)); closeSheet(dlg);
      } }, fill(t(isBank(p) ? 'sameAsHers' : 'sameAsBank', lang), { amt: inr(x.amount) })))) : null;
    const dlg = sheet(t('needsChecking', lang) + ' · ' + inr(p.amount),
      [who ? h('p', { class: 'note' }, who) : null, merge, h('p', { class: 'note' }, t('coversItems', lang)), picker.el, split],
      [h('button', { type: 'button', class: 'btn btn-line', onclick: async () => { await store.rejectPayment(p.id); closeSheet(dlg); } }, t('notReceived', lang)),
       h('button', { type: 'button', class: 'btn btn-ink', onclick: async () => { await store.resolvePayment(p.id, picker.ids(), picked() > 0 ? rest() : 0); closeSheet(dlg); } }, t('confirmReceived', lang)),
       h('button', { type: 'button', class: 'btn-quiet sheet-wide', onclick: async () => { await store.markPersonal(p.id); closeSheet(dlg); } }, t('myMoney', lang))]);
    showSplit();
  }

  function cashSheet(lang) {
    const open = pickable(data.expenses, data.payments);
    const amt = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off' });
    let picker = pickList(open, [], lang);
    const pickBox = h('div', {}, picker.el);
    const err = h('p', { class: 'error', role: 'alert', hidden: true }, t('enterAmount', lang));
    amt.addEventListener('input', () => {
      const a = parseAmount(amt.value);
      if (a != null) { picker = pickList(open, allocate(a, open).expenseIds, lang); pickBox.replaceChildren(picker.el); }
    });
    const dlg = sheet(t('recordCash', lang),
      [field(t('amount', lang) + ' (₹)', amt), err, h('p', { class: 'note' }, t('coversItems', lang)), pickBox],
      [h('button', { type: 'button', class: 'btn btn-line', onclick: () => closeSheet(dlg) }, t('cancel', lang)),
       h('button', { type: 'button', class: 'btn btn-ink', onclick: async () => {
         const a = parseAmount(amt.value);
         if (a == null) { err.hidden = false; amt.focus(); return; }
         await store.recordCash({ amount: a, expenseIds: picker.ids() }); closeSheet(dlg);
       } }, t('save', lang))]);
    amt.focus();
  }

  // Makes a QR for the ticked items and shares it (WhatsApp → Amma). Recorded as waiting only once shared,
  // so her payment from that QR auto-confirms.
  function sendQrSheet(lang) {
    const open = pickable(data.expenses, data.payments);
    const total = () => open.filter(e => picker.ids().includes(e.id)).reduce((s, e) => s + e.amount, 0);
    const label = h('p', { class: 'note' });
    const update = () => { label.textContent = t('amount', lang) + ': ' + inr(total()); };
    const picker = pickList(open, open.map(e => e.id), lang, update);
    const box = h('div', {}, picker.el);
    const err = h('p', { class: 'error', role: 'alert', hidden: true });
    let busy = false;
    const shareBtn = h('button', { type: 'button', class: 'btn btn-ink', onclick: async () => {
      const ids = picker.ids(), amount = total();
      if (!amount || busy) return;
      busy = true;
      try {
        const blob = await qrPng(upiLink({ ...payee, amount, note: 'Lekka' }), amount);
        const file = new File([blob], 'lekka-' + amount + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text: 'Lekka · ' + inr(amount) }); }
          catch (e) { if (e && e.name === 'AbortError') return; throw e; }
          await store.startPayment({ amount, expenseIds: ids });
          closeSheet(dlg);
        } else {
          // No share sheet (e.g. laptop): show the image to save, then record once sent.
          const url = URL.createObjectURL(blob);
          box.replaceChildren(
            h('img', { src: url, alt: 'QR ' + inr(amount), style: 'width:100%;max-width:320px;display:block;margin:0 auto' }),
            h('p', { class: 'note' }, t('qrSaveHint', lang)),
            h('a', { class: 'btn btn-line', href: url, download: file.name, style: 'display:flex;align-items:center;justify-content:center;text-decoration:none' }, t('saveQr', lang)));
          shareBtn.textContent = t('iSentIt', lang);
          shareBtn.onclick = async () => { await store.startPayment({ amount, expenseIds: ids }); closeSheet(dlg); };
        }
      } catch (e) {
        err.hidden = false; err.textContent = String(e && e.message || e);
      } finally { busy = false; }
    } }, t('shareQr', lang));
    update();
    const dlg = sheet(t('sendQr', lang), [h('p', { class: 'note' }, t('coversItems', lang)), box, label, err],
      [h('button', { type: 'button', class: 'btn btn-line', onclick: () => closeSheet(dlg) }, t('cancel', lang)), shareBtn]);
  }

  function editSheet(e, lang) {
    const item = h('input', { type: 'text', value: e.item });
    const amt = h('input', { type: 'text', inputmode: 'decimal', value: String(e.amount) });
    const date = h('input', { type: 'date', value: e.date });
    const kn = h('input', { type: 'text', value: e.itemKn || kannadaName(e.item, names) || '', lang: 'kn' });
    const dlg = sheet(t('edit', lang),
      [field(t('item', lang), item), field(t('knName', lang), kn), field(t('amount', lang) + ' (₹)', amt), field(t('date', lang), date)],
      [h('button', { type: 'button', class: 'btn btn-line', onclick: async () => { await store.deleteExpense(e.id); closeSheet(dlg); } }, t('delete', lang)),
       h('button', { type: 'button', class: 'btn btn-ink', onclick: async () => {
         const a = parseAmount(amt.value);
         if (!item.value.trim() || a == null || !date.value) return;
         const knVal = kn.value.trim();
         await store.updateExpense(e.id, { item: item.value.trim(), amount: a, date: date.value, itemKn: knVal || null });
         if (knVal && knVal !== kannadaName(item.value, {})) await store.saveName(nameKey(item.value), knVal);
         closeSheet(dlg);
       } }, t('save', lang))]);
  }

  function addForm(lang) {
    const list = h('datalist', { id: 'past-items' }, itemSuggestions(data.expenses).slice(0, 40).map(n => h('option', { value: n })));
    const item = h('input', { type: 'text', placeholder: t('item', lang), 'aria-label': t('item', lang), autocomplete: 'off', enterkeyhint: 'next', list: 'past-items' });
    const amt = h('input', { type: 'text', inputmode: 'decimal', placeholder: '₹', 'aria-label': t('amount', lang), autocomplete: 'off' });
    const date = h('input', { type: 'date', value: todayIST(), 'aria-label': t('date', lang) });
    const err = h('p', { class: 'error full', role: 'alert', hidden: true }, t('item', lang) + ' + ' + t('amount', lang));
    return h('form', { class: 'add', onsubmit: async ev => {
      ev.preventDefault();
      const a = parseAmount(amt.value);
      if (!item.value.trim() || a == null) { err.hidden = false; return; }
      await store.addExpense({ item: item.value.trim(), amount: a, date: date.value || todayIST(), itemKn: kannadaName(item.value, names) });
      item.value = ''; amt.value = ''; item.focus();
    } }, list, item, amt, date, h('button', { type: 'submit', class: 'btn btn-ink' }, t('addExpense', lang)), err);
  }

  function summaryCard(lang) {
    const m = monthSummary(data.expenses, data.payments, todayIST().slice(0, 7));
    return h('section', { class: 'summary' },
      h('ul', { class: 'lines' },
        ledgerLine(t('spent', lang), inr(m.spent)),
        ledgerLine(t('received', lang), inr(m.received), { tone: 'received' })),
      m.top.length ? splitBar(Object.fromEntries(m.top.map(x => [x.item, x.amount])), inr) : null);
  }

  function phonesList(lang) {
    if (!devices.length) return null;
    return h('ul', { class: 'phones' }, devices.map(d => h('li', {},
      h('span', { class: 'what' },
        h('span', { class: 'name' }, d.label || (d.role === 'amma' ? "Amma's phone" : 'Phone')),
        h('span', { class: 'meta' }, t(d.role === 'amma' ? 'roleAmma' : 'roleOwner', lang) + ', ' +
          t(d.fcmToken ? 'remindersOnShort' : 'remindersOffShort', lang) + (d.id === store.uid ? ', ' + t('thisPhone', lang) : ''))),
      d.id === store.uid ? null : h('button', { type: 'button', class: 'btn-quiet', onclick: () => {
        const dlg = sheet(t('remove', lang), [h('p', { class: 'note' }, fill(t('removePhoneQ', lang), { name: d.label || d.role }))],
          [h('button', { type: 'button', class: 'btn btn-line', onclick: () => closeSheet(dlg) }, t('cancel', lang)),
           h('button', { type: 'button', class: 'btn btn-ink', onclick: async () => { await store.removeDevice(d.id); closeSheet(dlg); } }, t('remove', lang))]);
      } }, t('remove', lang)))));
  }

  function exportCsv() {
    const blob = new Blob([toCSV(data.expenses, data.payments)], { type: 'text/csv' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'lekka-' + todayIST() + '.csv' });
    document.body.append(a); a.click(); a.remove();
  }

  function render() {
    fillActivity();
    const lang = getLang();
    document.documentElement.lang = lang;
    const due = balance(data.expenses, data.payments);
    const open = unpaid(data.expenses);
    const now = Date.now();
    const toCheck = data.payments.filter(p => p.status === 'needs_check' || p.status === 'waiting')
      .sort((a, b) => a.createdAt - b.createdAt);
    const busy = new Set(data.payments.filter(p => p.status === 'waiting').flatMap(p => p.expenseIds));

    // Payments to look at: ledger lines with the highlighter, tap to check.
    const alerts = toCheck.length ? h('ul', { class: 'lines checks' }, toCheck.map(p => ledgerLine(
      h('span', { class: 'check-what' }, h('span', { class: 'll-hi' }, t(p.status === 'needs_check' || isStale(p, now) ? 'needsChecking' : 'statusWaiting', lang)),
        p.payerName ? h('small', {}, p.payerName) : null),
      inr(p.amount), { tone: 'waiting', onclick: () => checkSheet(p, lang) }))) : null;

    let i = 0;
    const isNew = id => { const n = !seen.has(id); seen.add(id); return n; };
    const rows = open.length ? datedRows(open, lang, e => { const fresh = isNew(e.id); return h('li', { class: 'row' + (busy.has(e.id) ? ' is-waiting' : '') + (fresh ? ' enter' : ''),
        style: fresh ? '--i:' + (firstRender ? Math.min(i++, 10) : 0) : null },
      canEdit(e, data.payments)
        ? h('button', { type: 'button', class: 'icon-btn row-actions', 'aria-label': t('edit', lang) + ' ' + e.item, onclick: () => editSheet(e, lang) }, icon('pencil', null, 'bold'))
        : h('span', { class: 'badge', 'aria-hidden': 'true' }, '·'),
      h('span', { class: 'what' }, h('span', { class: 'name' }, e.item),
        busy.has(e.id) ? h('span', { class: 'meta' }, t('statusWaiting', lang))
          : (e.itemKn || kannadaName(e.item, names)) ? h('span', { class: 'meta', lang: 'kn' }, e.itemKn || kannadaName(e.item, names)) : null),
      h('span', { class: 'amt' }, inr(e.amount))); })
      : [h('li', { class: 'empty' }, t('allClear', lang))];

    const bandEl = coverBand(lang, due, open, langToggle(lang, setLang), true);
    const fig = bandEl.querySelector('.figure');
    if (fig) countTo(fig, firstRender ? 0 : lastDue, Math.abs(due), n => inr(n));
    lastDue = Math.abs(due);
    root.replaceChildren(
      bandEl,
      notice,
      h('main', { class: 'sheet-page' + (firstRender ? ' first' : '') },
        alerts,
        addForm(lang),
        h('h2', { class: 'page-title' }, t('unpaidItems', lang)),
        h('ul', { class: 'ledger' }, rows),
        h('h2', { class: 'page-title' }, t('history', lang)),
        historyList(data.payments, lang, { showCancelled: true, expenses: data.expenses }),
        h('h2', { class: 'page-title' }, "Amma's activity"),
        actBox,
        h('h2', { class: 'page-title' }, t('thisMonth', lang)),
        summaryCard(lang),
        devices.length ? h('h2', { class: 'page-title' }, t('phones', lang)) : null,
        phonesList(lang),
        h('div', { style: 'padding:18px 16px 0;text-align:center' },
          h('button', { type: 'button', class: 'btn-quiet', onclick: exportCsv }, t('exportCsv', lang)))),
      h('div', { class: 'paybar' }, h('div', { class: 'paybar-inner' },
        h('button', { type: 'button', class: 'btn btn-ink', disabled: !open.length, onclick: () => sendQrSheet(lang) }, t('sendQr', lang)),
        h('div', { class: 'quiet-row' },
          h('button', { type: 'button', class: 'btn-quiet', onclick: () => cashSheet(lang) }, t('recordCash', lang))))));
    firstRender = false;
  }

  return stop;
}
