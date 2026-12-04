// Edit one spend: name, amount, date, category, "Amma pays back", bike details, delete.
import { h } from '../dom.js';
import { CATEGORIES, money } from '../spending.js';
import { catKey } from '../categorise.js';
import { kannadaName } from '../extras.js';
import { closeSheet } from '../motion.js';
import { icon, CAT_ICONS } from '../icons.js';

function sheetShell(title, body) {
  const dlg = h('dialog', { class: 'gsheet' }, h('div', { class: 'gsheet-in' }, h('h2', {}, title), ...body));
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', e => { if (e.target === dlg) closeSheet(dlg); });
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

export function openSpendSheet(entry, ctx, data) {
  const { store } = ctx;
  if (entry.kind === 'amma-only') {
    const dlg = sheetShell(entry.name, [
      h('p', { class: 'big-amt' }, money(entry.amount)),
      h('p', { class: 'note' }, (entry.ammaPaid ? 'Paid by Amma. ' : 'On Amma\'s list. ') + 'It was added from the Amma tab, so change it there.'),
      h('div', { class: 'gsheet-actions' },
        h('button', { type: 'button', class: 'btn btn-line', onclick: () => closeSheet(dlg) }, 'Close'),
        h('button', { type: 'button', class: 'btn btn-pay', onclick: () => { closeSheet(dlg); ctx.go('amma'); } }, 'Open Amma tab'))]);
    return;
  }
  const spend = data.spends.find(s => s.id === entry.id) || entry;
  const expense = spend.expenseId ? data.expenses.find(e => e.id === spend.expenseId) : null;
  let category = spend.category ?? null;
  let amma = !!spend.amma;

  const name = h('input', { type: 'text', value: spend.name || '' });
  const amount = h('input', { type: 'number', inputmode: 'decimal', step: '0.01', value: spend.amount });
  const date = h('input', { type: 'date', value: spend.date || '' });
  const chips = h('div', { class: 'chips wrap' }, CATEGORIES.map(c => h('button', { type: 'button', class: 'chip' + (c === category ? ' on' : ''), 'data-cat': c, onclick: () => {
    category = c; chips.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.cat === c)); bikeBox.hidden = !isBike();
  } }, icon(CAT_ICONS[c]), c)));
  const isBike = () => /^Bike|Riding/.test(category || '');
  const b = spend.bike || {};
  const litres = h('input', { type: 'number', inputmode: 'decimal', step: '0.01', value: b.litres ?? '', placeholder: 'Litres' });
  const odo = h('input', { type: 'number', inputmode: 'numeric', value: b.odometerKm ?? '', placeholder: 'Odometer km' });
  const place = h('input', { type: 'text', value: b.place || '', placeholder: 'Place' });
  const full = h('input', { type: 'checkbox', checked: !!b.fullTank });
  const bikeBox = h('div', { class: 'bike-fields' },
    h('div', { class: 'two' }, field('Litres', litres), field('Odometer', odo)), field('Place', place),
    h('label', { class: 'check' }, full, h('span', {}, 'Full tank')));
  bikeBox.hidden = !isBike();

  const ammaMsg = h('p', { class: 'note warn', hidden: true });
  const toggle = h('button', { type: 'button', role: 'switch', 'aria-checked': String(amma), class: 'switch', onclick: () => {
    if (amma && expense && expense.paidBy) { ammaMsg.hidden = false; ammaMsg.textContent = 'Amma already paid this, so it stays on her list.'; return; }
    amma = !amma; toggle.setAttribute('aria-checked', String(amma));
  } }, h('span', {}));
  const ammaRow = h('div', { class: 'switch-row' }, h('div', {}, h('strong', {}, 'Amma pays back'),
    h('span', { class: 'meta' }, expense ? (expense.paidBy ? 'Paid by Amma' : 'On her list, unpaid') : 'Adds it to her list')), toggle);

  const items = data.spends.filter(s => s.parentId === spend.id);
  const itemsBox = items.length ? h('div', { class: 'order-items' }, h('span', { class: 'meta' }, 'In this order'),
    h('ul', {}, items.map(i => h('li', {}, h('span', {}, i.name), h('span', {}, money(i.amount)))))) : null;
  const src = { canara: 'From Canara email' + (spend.ref ? ' · UPI ' + spend.ref : ''), quick: 'Quick add', ixora: 'From Ixora', manual: 'Added by hand' }[spend.source] || '';

  const dlg = sheetShell('Edit expense', [
    src ? h('p', { class: 'meta' }, src) : null,
    field('What', name),
    h('div', { class: 'two' }, field('Amount (₹)', amount), field('Date', date)),
    h('span', { class: 'field-label' }, 'Category'), chips,
    bikeBox, itemsBox,
    spend.parentId ? null : ammaRow, ammaMsg,
    h('div', { class: 'gsheet-actions' },
      h('button', { type: 'button', class: 'btn btn-line', onclick: async () => {
        if (expense && expense.paidBy && !confirmInline()) return;
        await store.deleteSpend(spend, expense); closeSheet(dlg);
      } }, 'Delete'),
      h('button', { type: 'button', class: 'btn btn-pay', onclick: save }, 'Save'))]);

  let warned = false;
  function confirmInline() {
    if (warned) return true;
    warned = true; ammaMsg.hidden = false;
    ammaMsg.textContent = 'Amma already paid this. Tap Delete again to remove it from your spends only (her record stays).';
    return false;
  }

  async function save() {
    const amt = Number(amount.value);
    if (!(amt > 0) || !name.value.trim()) { dlg.querySelector('.gsheet-in').classList.add('shake'); return; }
    const patch = { name: name.value.trim(), amount: amt, date: date.value || null, category };
    if (isBike()) patch.bike = { litres: litres.value ? Number(litres.value) : null, fullTank: full.checked,
      place: place.value.trim() || null, odometerKm: odo.value ? Number(odo.value) : null };
    await store.updateSpend(spend.id, patch);
    if (category && category !== spend.category && store.learnCat) store.learnCat(catKey(patch.name), category);
    if (amma !== !!spend.amma) {
      const r = await store.setAmma({ ...spend, ...patch }, expense, amma, kannadaName(patch.name));
      if (r.action === 'refuse') { ammaMsg.hidden = false; ammaMsg.textContent = r.reason; return; }
    }
    closeSheet(dlg);
  }
}

function field(label, input) {
  return h('label', { class: 'field' }, h('span', {}, label), input);
}
