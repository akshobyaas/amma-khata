// Motion that answers what the person does. Everything here is skipped when the phone asks for reduced motion.
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const between = (from, to, t) => from + (to - from) * t;

export function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Counts a figure from one amount to another.
export function countTo(el, from, to, format, ms = 650) {
  if (from === to || reducedMotion()) { el.textContent = format(to); return; }
  const start = performance.now();
  const step = now => {
    const t = Math.min(1, (now - start) / ms);
    el.textContent = format(Math.round(between(from, to, easeOut(t))));
    if (t < 1 && el.isConnected) requestAnimationFrame(step);
  };
  el.textContent = format(from);
  requestAnimationFrame(step);
}

// Plays a CSS class once (e.g. a pop), then removes it so it can play again.
export function playOnce(el, cls) {
  if (!el || reducedMotion()) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

// Slides a sheet down before closing it.
export function closeSheet(dlg) {
  if (!dlg.open) return;
  if (reducedMotion()) { dlg.close(); return; }
  dlg.classList.add('closing');
  let done = false;
  const finish = () => { if (done) return; done = true; dlg.classList.remove('closing'); dlg.close(); };
  dlg.addEventListener('animationend', finish, { once: true });
  setTimeout(finish, 400);
}

// Back gesture / Esc also slides the sheet down instead of snapping shut.
export function animateCancel(dlg) {
  dlg.addEventListener('cancel', e => { e.preventDefault(); closeSheet(dlg); });
}

// Which way a screen slides when moving between tabs.
export function slideDir(from, to) {
  return to > from ? 'left' : to < from ? 'right' : 'none';
}

// Runs a DOM update as a smooth "morph" (View Transitions) where the browser supports it,
// and straight away otherwise or when the phone asks for reduced motion.
export async function morph(update, { doc = globalThis.document, reduced = reducedMotion(), dir = null } = {}) {
  if (reduced || !doc || typeof doc.startViewTransition !== 'function') { await update(); return; }
  const root = doc.documentElement;
  if (root && dir) root.dataset.slide = dir;
  try { await doc.startViewTransition(() => update()).finished; }
  catch { /* a skipped transition still ran the update */ }
  finally { if (root && dir) delete root.dataset.slide; }
}
