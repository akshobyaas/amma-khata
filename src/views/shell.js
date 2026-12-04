// Akshobya's app: five tabs that slide into each other, a floating glass tab bar and a gold ＋.
import { h } from '../dom.js';
import { morph, slideDir } from '../motion.js';

export const TABS = [
  { id: 'home', label: 'Home', icon: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  { id: 'spends', label: 'Spends', icon: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'amma', label: 'Amma', icon: 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z' },
  { id: 'bike', label: 'Bike', icon: 'M5.5 17.5a3 3 0 1 0 0-.01M18.5 17.5a3 3 0 1 0 0-.01M5.5 17.5 9 10h5l4.5 7.5M12 10l-2-4H7' },
  { id: 'more', label: 'More', icon: 'M5 12h.01M12 12h.01M19 12h.01' },
];

const loaders = {
  home: () => import('./home.js'),
  spends: () => import('./spends.js'),
  amma: async () => { const m = await import('./owner.js'); return { mount: m.mountOwner }; },
  bike: () => import('./bike.js'),
  more: () => import('./more.js'),
};

const svg = d => {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', d); s.append(p);
  return s;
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
      const b = h('button', { type: 'button', class: 'tab', 'data-tab': t.id, onclick: () => go(t.id) }, svg(t.icon), h('span', {}, t.label));
      buttons.set(t.id, b);
      return b;
    }));
  const fab = h('button', { type: 'button', class: 'fab vt-fab', 'aria-label': 'Add expense', onclick: () => ctx.quickAdd && ctx.quickAdd({ from: fab }) }, '＋');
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
