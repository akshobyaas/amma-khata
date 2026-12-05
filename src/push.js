import { h } from './dom.js';
import { icon } from './icons.js';
import { t } from './i18n.js';
import { firebaseConfig } from '../firebase-config.js';

const base = 'https://www.gstatic.com/firebasejs/10.14.1';

// One worker does both jobs: notifications and keeping the app up to date.
export function registerWorker() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register(
    './firebase-messaging-sw.js?config=' + encodeURIComponent(JSON.stringify(firebaseConfig)),
    { scope: './', updateViaCache: 'none' });
}

async function register(store, vapidKey) {
  const { getMessaging, getToken, onMessage } = await import(`${base}/firebase-messaging.js`);
  const reg = await registerWorker();
  await navigator.serviceWorker.ready; // getToken can hang if the worker hasn't started yet
  const messaging = getMessaging(store.app);
  const token = await Promise.race([
    getToken(messaging, { vapidKey, serviceWorkerRegistration: reg }),
    new Promise((_, no) => setTimeout(() => no(new Error('timed out getting a notification token')), 20000))
  ]);
  if (token) await store.saveToken(token);
  // While the app is open, show the same notification the phone would show when closed.
  onMessage(messaging, m => {
    const n = m.notification || {};
    reg.showNotification(n.title || 'Lekka', { body: n.body || '', icon: 'icon-192.png' });
  });
  return token;
}

// Shows "Turn on reminders" until this device has a token, and shows any problem on screen.
export function offerPush(slot, store, vapidKey, getLang, device) {
  const say = (...kids) => slot.replaceChildren(h('p', { class: 'note with-ic', role: 'status', style: 'margin:12px 16px 0' }, ...kids));
  if (!('Notification' in window) || !('serviceWorker' in navigator)) { say(t('remindersUnsupported', getLang())); return; }

  async function turnOn() {
    // Show progress straight away: registering can take a few seconds.
    slot.replaceChildren(h('p', { class: 'note push-status', role: 'status', style: 'margin:12px 16px 0' },
      h('span', { class: 'spinner', 'aria-hidden': 'true' }), t('remindersTurningOn', getLang())));
    let p = Notification.permission;
    if (p === 'default') p = await Notification.requestPermission();
    const log = (r) => { try { store.log && store.log('reminders', { result: r }); } catch {} };
    if (p !== 'granted') { log('blocked'); say(t('remindersBlocked', getLang())); return; }
    try {
      const token = await register(store, vapidKey);
      if (!token) throw new Error('no token returned');
      log('on');
      say(icon('check-circle', null, 'fill'), t('remindersOn', getLang()));
      setTimeout(() => {
        const msg = slot.firstElementChild;
        if (!msg) return;
        msg.classList.add('fade-out');
        setTimeout(() => slot.replaceChildren(), 400);
      }, 2500);
    } catch (e) {
      console.error(e);
      log('failed');
      slot.replaceChildren(
        h('p', { class: 'error', role: 'alert', style: 'margin:12px 16px 4px' }, t('remindersFailed', getLang()) + ' ' + (e && e.message || e)),
        button());
    }
  }
  const button = () => h('button', { type: 'button', class: 'btn btn-line', style: 'margin:12px 16px 0;width:calc(100% - 32px)', onclick: turnOn },
    h('span', { class: 'with-ic' }, icon('bell', null, 'bold'), t('allowNotifications', getLang())));

  if (device && device.fcmToken && Notification.permission === 'granted') {
    register(store, vapidKey).catch(e => { console.error(e); slot.replaceChildren(button()); });
    return;
  }
  slot.replaceChildren(button());
}
