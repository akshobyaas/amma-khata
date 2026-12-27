import { h, langToggle, shortDate } from '../dom.js';
import { icon } from '../icons.js';
import { t } from '../i18n.js';
import { balance, unpaid } from '../ledger.js';
import { inr, payPlan, parseAmount } from '../format.js';
import { historyList, datedRows, band as coverBand } from './shared.js';
import { upiLink } from '../upi.js';
import { qrPng } from '../qr.js';
import { kannadaName } from '../extras.js';
import { countTo, playOnce, closeSheet, animateCancel } from '../motion.js';

// Opens regular WhatsApp (not WhatsApp Business) on Android; elsewhere falls back to wa.me.
function whatsAppLink(payee, text) {
  const web = 'https://wa.me/' + payee.wa + '?text=' + encodeURIComponent(text);
  if (!/Android/i.test(navigator.userAgent)) return web;
  return 'intent://send?phone=' + payee.wa + '&text=' + encodeURIComponent(text) +
    '#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=' + encodeURIComponent(web) + ';end';
}

// Amma's screen: balance, the unpaid page of the khata, and the pay bar.
export function mountAmma(root, { store, payee, getLang, setLang, notice = null, openLink = url => { location.href = url; } }) {
  document.body.classList.add('no-blur');
  const picked = new Set();
  let data = { expenses: [], payments: [] };
  let seenConfirmed = null;   // ids of confirmed payments already known, to flash new ones once
  let flash = null;           // payment just confirmed
  let flashTimer = null;

  const stop = store.watch(next => {
    data = next;
    const mineConfirmed = data.payments.filter(p => p.status === 'confirmed' && p.by === store.uid);
    if (seenConfirmed) {
      const fresh = mineConfirmed.find(p => !seenConfirmed.has(p.id));
      if (fresh) {
        flash = fresh;
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => { flash = null; render(); }, 8000);
      }
    }
    seenConfirmed = new Set(mineConfirmed.map(p => p.id));
    render();
  });

  const log = (action, detail) => { try { store.log && store.log(action, detail); } catch {} };
  let lastOpen = 0;
  const logOpen = () => { if (Date.now() - lastOpen > 10 * 60e3) { lastOpen = Date.now(); log('open'); } };
  logOpen();
  const onVisible = () => { if (document.visibilityState === 'visible') logOpen(); };
  document.addEventListener('visibilitychange', onVisible);

  let paying = false;
  async function pay(choice) {
    const plan = payPlan(choice, data.expenses, data.payments);
    if (!(plan.amount > 0) || paying) return;
    paying = true;
    log('pay', { kind: choice.kind, amount: plan.amount, items: plan.expenseIds.length });
    try { await store.startPayment(plan); } finally { paying = false; }
    picked.clear();
    // No auto-open: GPay blocks link payments to personal UPI IDs. The waiting panel shows how to pay.
  }

  function otherAmountSheet(lang) {
    const input = h('input', { type: 'number', inputmode: 'decimal', min: '1', step: '1', required: true, id: 'other-amt' });
    const dlg = h('dialog', { 'aria-labelledby': 'other-title' },
      h('form', { method: 'dialog', onsubmit: e => {
        e.preventDefault();
        const amount = parseAmount(input.value);
        if (amount == null) { input.focus(); return; }
        closeSheet(dlg); pay({ kind: 'other', amount });
      } },
        h('h2', { id: 'other-title' }, t('otherAmount', lang)),
        h('label', { class: 'field' }, h('span', {}, t('enterAmount', lang) + ' (₹)'), input),
        h('div', { class: 'sheet-actions' },
          h('button', { type: 'button', class: 'btn btn-line', onclick: () => closeSheet(dlg) }, t('cancel', lang)),
          h('button', { type: 'submit', class: 'btn btn-pay' }, t('pay', lang)))));
    dlg.addEventListener('close', () => dlg.remove());
    animateCancel(dlg);
    document.body.append(dlg);
    dlg.showModal();
    input.focus();
  }

  // Persistent pieces, so state changes can animate instead of being rebuilt.
  const barInner = h('div', { class: 'paybar-inner' });
  const paybar = h('div', { class: 'paybar' }, barInner);
  const seen = new Set();
  let firstRender = true, lastDue = 0, lastBarKey = null;

  function state() {
    const lang = getLang();
    const due = balance(data.expenses, data.payments);
    const open = unpaid(data.expenses);
    const waiting = data.payments.filter(p => p.status === 'waiting' && p.by === store.uid)
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    const busy = new Set(data.payments.filter(p => p.status === 'waiting').flatMap(p => p.expenseIds));
    for (const id of [...picked]) if (!open.some(e => e.id === id) || busy.has(id)) picked.delete(id);
    const pickedTotal = open.filter(e => picked.has(e.id)).reduce((s, e) => s + e.amount, 0);
    return { lang, due, open, waiting, busy, pickedTotal };
  }

  function renderBar(st) {
    const { lang, due, waiting, pickedTotal } = st;
    let key, bar;
    if (flash) {
      key = 'ok';
      bar = h('div', { class: 'status ok', role: 'status' },
        h('span', { class: 'check', 'aria-hidden': 'true' }, icon('check', null, 'bold')),
        h('div', {}, h('h2', {}, t('confirmed', lang)), h('p', {}, inr(flash.amount))));
    } else if (waiting) {
      key = 'wait';
      const amt = waiting.amount;
      const copyBtn = h('button', { type: 'button', class: 'btn-quiet', onclick: async () => {
        log('copy', { amount: amt });
        try { await navigator.clipboard.writeText(String(amt)); copyBtn.replaceChildren(h('span', { class: 'with-ic' }, icon('check', null, 'bold'), t('copied', lang))); } catch {}
      } }, t('copyAmount', lang));
      const qrBox = h('div', { class: 'qr-box' });
      const shareBtn = h('button', { type: 'button', class: 'btn btn-pay', onclick: async () => {
        const blob = await qrPng(upiLink({ ...payee, amount: amt, note: 'Lekka' }), amt);
        const file = new File([blob], 'lekka-' + amt + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text: 'Lekka · ' + inr(amt) }); log('share', { amount: amt, result: 'shared' }); }
          catch { log('share', { amount: amt, result: 'closed' }); }
        } else {
          log('share', { amount: amt, result: 'shown' });
          const url = URL.createObjectURL(blob);
          qrBox.replaceChildren(h('img', { src: url, alt: 'QR ' + inr(amt), class: 'qr-img' }),
            h('a', { class: 'btn btn-line', href: url, download: 'lekka-' + amt + '.png', style: 'display:flex;align-items:center;justify-content:center;text-decoration:none' }, t('saveQr', lang)));
        }
      } }, t('shareQr', lang));
      bar = h('div', { class: 'status', role: 'status' },
        h('h2', {}, t('sendTo', lang) + ' ' + inr(amt)),
        h('p', {}, h('span', { class: 'dot', 'aria-hidden': 'true' }), t('qrAmmaHint', lang)),
        shareBtn, qrBox,
        h('details', { class: 'more-ways', ontoggle: ev => { if (ev.target.open) log('otherWays'); } }, h('summary', {}, t('moreWays', lang)),
          h('div', { class: 'quiet-row' },
            h('a', { class: 'btn-quiet', onclick: () => log('whatsapp'), href: whatsAppLink(payee, 'Lekka · ' + inr(amt) + ' · ' + payee.pa) }, t('openWhatsApp', lang)),
            copyBtn,
            h('button', { type: 'button', class: 'btn-quiet', onclick: () => { log('tryUpi'); openLink(upiLink({ ...payee, amount: amt, note: 'Lekka' })); } }, t('tryUpi', lang)))),
        h('div', { class: 'quiet-row' },
          h('button', { type: 'button', class: 'btn-quiet', onclick: () => { log('didntPay', { amount: amt }); store.cancelPayment(waiting.id); } }, t('didntPay', lang))));
    } else if (pickedTotal > 0) {
      key = 'sel';
      bar = [h('button', { type: 'button', class: 'btn btn-pay', onclick: () => pay({ kind: 'selected', ids: [...picked] }) },
               t('paySelected', lang) + ' ', h('span', { class: 'amt-live' }, inr(pickedTotal))),
             h('div', { class: 'quiet-row' },
               h('button', { type: 'button', class: 'btn-quiet', onclick: clearPicked }, t('clear', lang)),
               h('button', { type: 'button', class: 'btn-quiet', onclick: () => otherAmountSheet(lang) }, t('otherAmount', lang)))];
    } else {
      key = 'all';
      const allAmt = Math.max(due, 0);
      bar = [h('button', { type: 'button', class: 'btn btn-pay', disabled: allAmt === 0, onclick: () => pay({ kind: 'all' }) },
               t('payAll', lang) + ' ' + inr(allAmt)),
             allAmt > 0 ? h('p', { class: 'note', style: 'text-align:center;margin:8px 0 0' }, t('orTick', lang)) : null,
             h('div', { class: 'quiet-row' },
               h('button', { type: 'button', class: 'btn-quiet', onclick: () => otherAmountSheet(lang) }, t('otherAmount', lang)))];
    }
    const prevAmt = barInner.querySelector('.amt-live');
    barInner.replaceChildren(...[].concat(bar));
    if (key !== lastBarKey) playOnce(barInner, 'swap-in');
    else if (prevAmt) playOnce(barInner.querySelector('.amt-live'), 'bump');
    lastBarKey = key;
  }

  function clearPicked() {
    picked.clear();
    root.querySelectorAll('.ledger input[type=checkbox]').forEach(b => { b.checked = false; });
    root.querySelectorAll('.row.is-picked').forEach(r => r.classList.remove('is-picked'));
    renderBar(state());
  }

  function render() {
    const st = state();
    const { lang, due, open, waiting, busy } = st;
    document.documentElement.lang = lang;

    const band = coverBand(lang, due, open, langToggle(lang, to => { log('lang', { to }); setLang(to); }));
    const fig = band.querySelector('.figure');
    if (fig) countTo(fig, firstRender ? 0 : lastDue, Math.abs(due), n => inr(n));
    lastDue = Math.abs(due);

    let i = 0;
    const rows = open.length
      ? datedRows(open, lang, e => {
          const isBusy = busy.has(e.id);
          const tick = h('span', { class: 'tick', 'aria-hidden': 'true' });
          let li;
          const box = h('input', { type: 'checkbox', id: 'x-' + e.id, checked: picked.has(e.id), disabled: isBusy || !!waiting,
            onchange: ev => {
              ev.target.checked ? picked.add(e.id) : picked.delete(e.id);
              li.classList.toggle('is-picked', ev.target.checked);
              if (ev.target.checked) playOnce(tick, 'pop');
              renderBar(state());
            } });
          const isNew = !seen.has(e.id);
          seen.add(e.id);
          li = h('li', { class: 'row' + (picked.has(e.id) ? ' is-picked' : '') + (isBusy ? ' is-waiting' : '') + (isNew ? ' enter' : ''),
              style: isNew ? '--i:' + (firstRender ? Math.min(i++, 10) : 0) : null },
            h('label', { for: 'x-' + e.id },
              h('span', { class: 'cell' }, box, tick),
              h('span', { class: 'what' }, h('span', { class: 'name', lang: lang }, lang === 'kn' ? (e.itemKn || kannadaName(e.item, {}) || e.item) : e.item),
                isBusy ? h('span', { class: 'meta' }, t('statusWaiting', lang)) : null),
              h('span', { class: 'amt' }, inr(e.amount))));
          return li;
        })
      : [h('li', { class: 'empty' }, t('allClear', lang))];

    root.replaceChildren(
      band, notice,
      h('main', { class: 'sheet-page' + (firstRender ? ' first' : '') },
        h('h2', { class: 'page-title' }, t('unpaidItems', lang)),
        h('ul', { class: 'ledger' }, rows),
        h('h2', { class: 'page-title' }, t('history', lang)),
        historyList(data.payments, lang, { expenses: data.expenses })),
      paybar);
    renderBar(st);
    firstRender = false;
  }

  return () => { stop(); clearTimeout(flashTimer); document.removeEventListener('visibilitychange', onVisible); };
}
