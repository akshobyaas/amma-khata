// One-box quick add. "tea 40" → Tea · ₹40 · Food · today. Opens from the gold ＋ or straight from a back tap (#add).
import { h } from '../dom.js';
import { parseQuick } from '../quickadd.js';
import { categorise, catKey } from '../categorise.js';
import { CATEGORIES, money, findBankTwin } from '../spending.js';
import { todayIST } from '../format.js';
import { reducedMotion } from '../motion.js';
import { icon, CAT_ICONS } from '../icons.js';

let openNow = null;

// only: launched by a back tap, so the add box is the whole screen. Saving clears it for the next one
// (Back closes Lekka); the close button opens the full app through onExit.
export function openQuickAdd(store, { from = null, full = false, only = false, onExit = null } = {}) {
  if (openNow) { openNow.focus(); return; }
  let cats = {}, spends = [];
  const stopCats = store.watchCats ? store.watchCats(c => { cats = c; preview(); }) : () => {};
  const stopSpends = store.watchSpends ? store.watchSpends(s => { spends = s; }) : () => {};

  const input = h('input', { type: 'text', class: 'qa-input', placeholder: 'tea 40', autocomplete: 'off',
    enterkeyhint: 'done', 'aria-label': 'What and how much', autocapitalize: 'sentences' });
  const hint = h('p', { class: 'qa-hint' }, 'Type what it was and the amount');
  const save = h('button', { type: 'submit', class: 'btn btn-pay qa-save', disabled: true }, 'Add');
  const close = h('button', { type: 'button', class: 'qa-close', 'aria-label': only ? 'Open Lekka' : 'Close', onclick: () => done(true) }, icon('x'));
  const form = h('form', { class: 'qa-card glass', onsubmit: e => { e.preventDefault(); submit(); } },
    h('div', { class: 'qa-top' }, h('span', { class: 'qa-title with-ic' }, icon('zap'), 'Add expense'), close),
    input, hint, save);
  const layer = h('div', { class: 'qa-layer' + (full || only ? ' full' : '') + (only ? ' only' : ''), onclick: e => { if (e.target === layer && !only) done(); } }, form);

  if (from && !full) {
    const r = from.getBoundingClientRect();
    form.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2 - window.innerHeight + 40}px`;
  }
  document.body.append(layer);
  requestAnimationFrame(() => layer.classList.add('in'));
  setTimeout(() => input.focus(), reducedMotion() ? 0 : 60);

  function preview() {
    const p = parseQuick(input.value);
    save.disabled = !p;
    if (!p) { hint.textContent = input.value.trim() ? 'Add an amount, like "tea 40"' : 'Type what it was and the amount'; hint.classList.remove('ok'); return; }
    const c = categorise(p.name, cats);
    hint.textContent = [p.name, p.share ? money(p.share) + ' your share of ' + money(p.amount) : money(p.amount), c || 'To tag', p.litres ? p.litres + ' L' : null, p.fullTank ? 'full tank' : null].filter(Boolean).join(' · ');
    hint.classList.add('ok');
  }
  input.addEventListener('input', preview);

  async function submit() {
    const p = parseQuick(input.value);
    if (!p) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); return; }
    const category = categorise(p.name, cats);
    const bike = p.litres || p.fullTank ? { litres: p.litres || null, fullTank: !!p.fullTank } : null;
    save.disabled = true; save.textContent = 'Saving…';
    const twin = findBankTwin(p, todayIST(), spends);
    let id;
    if (twin) { id = twin.id; await store.updateSpend(id, { name: p.name, category, bike, ...(p.share ? { share: p.share } : {}) }); }
    else id = await store.addSpend({ name: p.name, amount: p.amount, date: todayIST(), category, source: 'quick', bike, ...(p.share ? { share: p.share } : {}) });
    save.textContent = 'Add';
    toast(store, { id, ...p, amount: p.share ?? p.amount, category, merged: !!twin });
    if (!only) { done(); return; }
    input.value = ''; preview();
    hint.replaceChildren(h('span', { class: 'with-ic' }, icon('check-circle', null, 'fill'), 'Saved. Add another, or press Back.'));
    hint.classList.add('ok');
    input.focus();
  }

  function done(closing = false) {
    if (only && closing) { stopCats(); stopSpends(); openNow = null; layer.remove(); if (onExit) onExit(); return; }
    stopCats(); stopSpends();
    openNow = null;
    layer.classList.remove('in');
    layer.classList.add('out');
    setTimeout(() => layer.remove(), reducedMotion() ? 0 : 260);
    if (location.hash === '#add') history.replaceState(null, '', '#home');
  }
  openNow = { focus: () => input.focus() };
}

// "Tea · ₹40 · Food" with Undo and a row of categories to fix it in one tap (and teach it for next time).
function toast(store, s) {
  document.querySelectorAll('.qa-toast').forEach(t => t.remove());
  const label = h('span', { class: 'qa-toast-text' }, `${s.name} · ${money(s.amount)} · ${s.category || 'To tag'}${s.merged ? ' · matched bank payment' : ''}`);
  const chips = h('div', { class: 'qa-chips' }, CATEGORIES.map(c => h('button', { type: 'button', class: 'chip' + (c === s.category ? ' on' : ''), 'data-cat': c, onclick: async () => {
    await store.updateSpend(s.id, { category: c });
    if (store.learnCat) store.learnCat(catKey(s.name), c);
    s.category = c; label.textContent = `${s.name} · ${money(s.amount)} · ${c}`;
    chips.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.cat === c));
    restart();
  } }, icon(CAT_ICONS[c]), c)));
  // Undo removes a new entry; for one matched to a bank payment it only removes the name and category he gave it.
  const undo = h('button', { type: 'button', class: 'qa-undo with-ic', onclick: async () => {
    if (s.merged) await store.updateSpend(s.id, { category: null }); else await store.deleteSpend({ id: s.id });
    el.remove(); } }, icon('undo-2'), 'Undo');
  const el = h('div', { class: 'qa-toast glass', role: 'status' }, h('div', { class: 'qa-toast-row' }, label, undo), chips);
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  let timer;
  const restart = () => { clearTimeout(timer); timer = setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, 6000); };
  el.addEventListener('pointerdown', restart);
  restart();
}
