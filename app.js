import { h, langToggle } from './src/dom.js';
import { t } from './src/i18n.js';
import { detectDeviceName } from './src/device.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);

function storedLang(fallback) {
  try { return localStorage.getItem('lang') || fallback; } catch { return fallback; }
}
function saveLang(lang) { try { localStorage.setItem('lang', lang); } catch {} }

function message(text) {
  root.replaceChildren(h('div', { class: 'setup' }, h('p', {}, text)));
}

async function loadStore() {
  // Demo data is for testing on this computer only; the live site ignores ?demo=.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const demo = local ? params.get('demo') : null;
  if (demo) {
    const { createFakeStore } = await import('./dev/fake-store.js');
    const { demoData } = await import('./dev/demo-data.js');
    return { demo: true, store: createFakeStore({ role: demo, ...demoData() }), payee: { pa: '6366594660@upi', pn: 'AKSHOBYA A S', wa: '916366594660' } };
  }
  const cfg = await import('./firebase-config.js');
  // Keeps the app up to date without clearing the cache (see firebase-messaging-sw.js).
  import('./src/push.js').then(m => m.registerWorker()).catch(e => console.warn('worker', e));
  if (cfg.firebaseConfig.apiKey === 'PASTE_HERE') {
    message('Firebase keys are missing. Fill in firebase-config.js (see README).');
    return null;
  }
  const { createStore } = await import('./src/db.js');
  return { store: await createStore(cfg.firebaseConfig), payee: cfg.payee, vapidKey: cfg.vapidKey };
}

function setupView(store, role, done) {
  let lang = storedLang(role === 'amma' ? 'kn' : 'en');
  let guessed = role === 'amma' ? "Amma's phone" : '';
  const draw = (err) => {
    const input = h('input', { type: 'password', id: 'key', autocomplete: 'off', required: true });
    const nameInput = h('input', { type: 'text', id: 'device-name', autocomplete: 'off', value: guessed, placeholder: t('phoneNameHint', lang) });
    root.replaceChildren(
      h('header', { class: 'band' }, h('div', { class: 'band-top' },
        h('span', { class: 'band-label' }, 'Lekka · ಲೆಕ್ಕ'), langToggle(lang, l => { lang = l; saveLang(l); draw(); }))),
      h('form', { class: 'setup', onsubmit: async e => {
        e.preventDefault();
        const label = nameInput.value.trim() || guessed || 'Phone';
        try { await store.bindDevice(role, input.value.trim(), label); saveLang(lang); history.replaceState(null, '', location.pathname); done(); }
        catch { guessed = nameInput.value; draw(true); }
      } },
        h('h1', { style: 'font-size:22px' }, t('setupTitle', lang)),
        h('label', { class: 'field' }, h('span', {}, t('phoneName', lang)), nameInput),
        h('label', { class: 'field' }, h('span', {}, t('setupKey', lang)), input),
        err ? h('p', { class: 'error', role: 'alert' }, t('setupWrong', lang)) : null,
        h('button', { class: 'btn btn-pay', type: 'submit' }, t('setupButton', lang))));
    input.focus();
  };
  draw(false);
  if (!guessed) detectDeviceName().then(n => {
    guessed = n;
    const el = document.getElementById('device-name');
    if (el && !el.value) el.value = n;
  });
}

// A back tap should feel instant: this phone already knows it is his (saved at the last launch), so the
// add box appears before Firebase connects, and a save made in that moment waits for the connection.
async function earlyAddBox() {
  let role = null, openAdd = false;
  try { role = localStorage.getItem('lekka-role'); openAdd = localStorage.getItem('lekka-open-add') === '1'; } catch {}
  const { launchMode } = await import('./src/launch.js');
  if (launchMode(role, location.hash, openAdd) !== 'add-only') return null;
  const [{ deferredStore }, { openQuickAdd }] = await Promise.all([import('./src/deferred-store.js'), import('./src/views/quickadd.js')]);
  const d = deferredStore();
  let exit = null, exitWanted = false;
  root.replaceChildren();
  openQuickAdd(d.store, { only: true, onExit: () => { history.replaceState(null, '', '#home'); if (exit) exit(); else exitWanted = true; } });
  return { ready: d.ready, onExit: fn => { exit = fn; if (exitWanted) fn(); } };
}

async function start() {
  const early = location.hash.startsWith('#setup-') ? null : await earlyAddBox();
  let loaded;
  const dropEarly = () => document.querySelectorAll('.qa-layer, .qa-toast').forEach(n => n.remove());
  try { loaded = await loadStore(); }
  catch (e) { dropEarly(); message('Could not connect. Check the internet and reopen the app.'); console.error(e); return; }
  if (!loaded) { dropEarly(); return; }
  const { store, payee, vapidKey } = loaded;

  const setup = location.hash.match(/^#setup-(amma|owner)$/);
  if (setup) return setupView(store, setup[1], start);

  const device = await store.myDevice();
  if (!device && early) { dropEarly(); try { localStorage.removeItem('lekka-role'); } catch {} }
  if (!device) return message(t('notSetUp', storedLang('kn')) + ' / ' + t('notSetUp', 'en'));

  const { resolveTheme, savedTheme, applyTheme } = await import('./src/theme.js');
  applyTheme(resolveTheme(device.role, savedTheme()), device.role);
  let lang = storedLang(device.role === 'amma' ? 'kn' : 'en');
  let unmount = null;
  const notice = h('div', { id: 'notice' });
  const ctx = {
    store, payee, notice,
    getLang: () => lang,
    setLang: l => { lang = l; saveLang(l); store.setLang(l).catch(() => {}); mount(); }
  };
  // A back tap opens only the add box; its close button opens the full app.
  const { launchMode } = await import('./src/launch.js');
  let openAdd = false;
  try { openAdd = localStorage.getItem('lekka-open-add') === '1'; } catch {}
  let addOnly = launchMode(device.role, location.hash, openAdd) === 'add-only';
  if (early) {
    addOnly = false;                       // the add box is already on screen
    if (device.role !== 'owner') return location.reload(); // phone changed hands: start over normally
    early.ready(store);
    early.onExit(() => mount());
    return;
  }

  async function mount() {
    if (unmount) unmount();
    if (addOnly) {
      addOnly = false;
      root.replaceChildren();
      const { openQuickAdd } = await import('./src/views/quickadd.js');
      openQuickAdd(store, { only: true, onExit: () => { history.replaceState(null, '', '#home'); mount(); } });
      unmount = null;
      return;
    }
    if (device.role === 'amma') { const { mountAmma } = await import('./src/views/amma.js'); unmount = mountAmma(root, ctx); }
    else {
      const { mountShell } = await import('./src/views/shell.js');
      unmount = mountShell(root, ctx);
    }
  }
  await mount();

  if (vapidKey && !loaded.demo) {
    const { offerPush } = await import('./src/push.js');
    offerPush(notice, store, vapidKey, () => lang, device);
  }
}

start();
