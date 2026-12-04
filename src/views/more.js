// More: theme, back-tap setting, export.
import { h } from '../dom.js';
import { savedTheme, saveTheme, applyTheme, resolveTheme } from '../theme.js';
import { toCSV } from '../extras.js';
import { todayIST } from '../format.js';
import { morph } from '../motion.js';
import { watchAll } from './data.js';
import { icon } from '../icons.js';

export function mount(el, ctx) {
  let data = null;
  const stop = watchAll(ctx.store, d => { data = d; });
  let theme = resolveTheme('owner', savedTheme());
  let openAdd = false;
  try { openAdd = localStorage.getItem('lekka-open-add') === '1'; } catch {}

  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Theme' });
  const drawSeg = () => seg.replaceChildren(...[['dark', 'Dark', 'moon'], ['light', 'Light', 'sun']].map(([k, l, ic]) =>
    h('button', { type: 'button', 'aria-pressed': String(theme === k), onclick: () => {
      theme = k; saveTheme(k); morph(() => { applyTheme(k, 'owner'); drawSeg(); });
    } }, icon(ic), l)));
  drawSeg();

  const sw = h('button', { type: 'button', role: 'switch', class: 'switch', 'aria-checked': String(openAdd), onclick: () => {
    openAdd = !openAdd; sw.setAttribute('aria-checked', String(openAdd));
    try { localStorage.setItem('lekka-open-add', openAdd ? '1' : '0'); } catch {}
  } }, h('span', {}));

  el.replaceChildren(h('section', { class: 'screen' },
    h('h1', { class: 'screen-title' }, 'More'),
    h('div', { class: 'card glass stack' },
      h('div', { class: 'row-line' }, h('strong', { class: 'with-ic' }, icon('sun'), 'Look'), seg)),
    h('div', { class: 'card glass stack' },
      h('div', { class: 'row-line' }, h('div', {}, h('strong', { class: 'with-ic' }, icon('zap'), 'Open on quick add'),
        h('span', { class: 'meta' }, 'Every launch opens the add box — handy for a back tap')), sw),
      h('p', { class: 'meta' }, 'Back tap: Good Lock → RegiStar → Back-Tap action → open the Lekka "Add expense" shortcut (long-press the Lekka icon shows it). If only "open app" is offered, turn the switch above on.')),
    h('div', { class: 'card glass stack' },
      h('div', { class: 'row-line' }, h('div', {}, h('strong', { class: 'with-ic' }, icon('download'), 'Download everything'), h('span', { class: 'meta' }, 'Spends, Amma\'s items and payments as one CSV')),
        h('button', { type: 'button', class: 'btn btn-pay small', onclick: () => {
          if (!data) return;
          const blob = new Blob([toCSV(data.expenses, data.payments, data.spends)], { type: 'text/csv' });
          const a = h('a', { href: URL.createObjectURL(blob), download: 'lekka-' + todayIST() + '.csv' });
          document.body.append(a); a.click(); a.remove();
        } }, 'CSV')))));
  return stop;
}
