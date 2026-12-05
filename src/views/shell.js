// Akshobya's app: five tabs that slide into each other, a floating glass tab bar and a gold ＋.
import { h } from '../dom.js';
import { morph, slideDir } from '../motion.js';
import { icon } from '../icons.js';

export const TABS = [
  { id: 'home', label: 'Home', icon: 'house' },
  { id: 'spends', label: 'Spends', icon: 'receipt-text' },
  { id: 'amma', label: 'Amma', icon: 'heart-handshake' },
  { id: 'bike', label: 'Bike', icon: 'motorbike' },
  { id: 'more', label: 'More', icon: 'settings-2' },
];

const loaders = {
  home: () => import('./home.js'),
  spends: () => import('./spends.js'),
  amma: async () => { const m = await import('./owner.js'); return { mount: m.mountOwner }; },
  bike: () => import('./bike.js'),
  more: () => import('./more.js'),
};


export function tabFromHash(hash) {
  const id = String(hash || '').replace(/^#/, '');
  return TABS.some(t => t.id === id) ? id : 'home';
}

export function mountShell(root, ctx) {
  document.body.classList.add('has-tabs');
  const view = h('main', { class: 'tab-view' });
  const buttons = new Map();
  const indicator = h('span', { class: 'tab-ind', 'aria-hidden': 'true' });
  const bar = h('nav', { class: 'tabbar glass-bar vt-tabbar', 'aria-label': 'Sections' }, indicator,
    TABS.map(t => {
      const b = h('button', { type: 'button', class: 'tab', 'data-tab': t.id, onclick: () => go(t.id) }, icon(t.icon), icon(t.icon, null, 'fill'), h('span', {}, t.label));
      buttons.set(t.id, b);
      return b;
    }));
  const fab = h('button', { type: 'button', class: 'fab vt-fab', 'aria-label': 'Add expense', onclick: () => ctx.quickAdd && ctx.quickAdd({ from: fab }) }, icon('plus', null, 'bold'));
  root.replaceChildren(view, fab, bar);

  let current = null, unmount = null, token = 0;
  ctx = { ...ctx, quickAdd: opts => import('./quickadd.js').then(m => m.openQuickAdd(ctx.store, opts)) };
  const shellCtx = { ...ctx, go };

  function place(id) {
    const i = TABS.findIndex(t => t.id === id);
    indicator.style.transform = `translateX(${i * 100}%)`;
    buttons.forEach((b, k) => b.setAttribute('aria-current', k === id ? 'page' : 'false'));
  }

  async function show(id) {
    const mine = ++token;
    const mod = await loaders[id]();
    if (mine !== token) return;
    const from = TABS.findIndex(t => t.id === current), to = TABS.findIndex(t => t.id === id);
    await morph(() => {
      if (unmount) unmount();
      const el = h('div', { class: 'tab-page', 'data-tab': id });
      view.replaceChildren(el);
      unmount = mod.mount(el, shellCtx) || null;
      current = id;
      place(id);
      window.scrollTo(0, 0);
    }, { dir: current ? slideDir(from, to) : null });
  }

  function go(id) {
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    show(id);
  }

  const onHash = () => {
    if (location.hash === '#add') { ctx.quickAdd && ctx.quickAdd({ full: true }); return; }
    const id = tabFromHash(location.hash);
    if (id !== current) show(id);
  };
  window.addEventListener('popstate', onHash);
  window.addEventListener('hashchange', onHash);
  show(tabFromHash(location.hash));
  // Back tap: the "Add expense" app shortcut opens #add; or, if he turned it on, every fresh launch opens quick add.
  let openAdd = false;
  try { openAdd = localStorage.getItem('lekka-open-add') === '1'; } catch {}
  if (location.hash === '#add' || (openAdd && !location.hash)) ctx.quickAdd({ full: true });

  return () => {
    window.removeEventListener('popstate', onHash);
    window.removeEventListener('hashchange', onHash);
    if (unmount) unmount();
    document.body.classList.remove('has-tabs');
  };
}
