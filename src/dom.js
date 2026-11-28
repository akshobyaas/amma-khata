// Tiny element builder: h('div', {class: 'x', onclick: fn}, child, 'text')
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

export function langToggle(lang, onChange) {
  // The white pill slides to the chosen language first, then the screen switches.
  const group = h('div', { class: 'lang', role: 'group', 'aria-label': 'Language / ಭಾಷೆ', 'data-lang': lang });
  const b = (code, label) => h('button', { type: 'button', 'aria-pressed': String(lang === code), lang: code, onclick: () => {
    if (code === lang) return;
    group.dataset.lang = code;
    const slow = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    setTimeout(() => onChange(code), slow ? 220 : 0);
  } }, label);
  group.append(b('en', 'EN'), b('kn', 'ಕನ್ನಡ'));
  return group;
}

export function shortDate(iso, lang) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(lang === 'kn' ? 'kn-IN' : 'en-IN', { day: 'numeric', month: 'short' });
}

export function longDate(iso, lang) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(lang === 'kn' ? 'kn-IN' : 'en-IN', { day: 'numeric', month: 'long' });
}
