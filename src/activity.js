// Amma's activity log: plain sentences for what she did in Lekka, plus bank confirmations.
import { inr } from './format.js';

const items = n => n == null ? '' : ' (' + n + (n === 1 ? ' item)' : ' items)');

export function describe({ action, detail = {} }) {
  const d = detail || {};
  switch (action) {
    case 'open': return 'Opened Lekka';
    case 'lang': return 'Switched to ' + (d.to === 'kn' ? 'Kannada' : 'English');
    case 'pay': {
      const how = d.kind === 'all' ? 'Tapped Pay all' : d.kind === 'selected' ? 'Tapped Pay for ticked items' : 'Chose another amount';
      return how + ' · ' + inr(d.amount) + items(d.items);
    }
    case 'share':
      if (d.result === 'shared') return 'Shared the QR for ' + inr(d.amount);
      if (d.result === 'closed') return 'Opened share for ' + inr(d.amount) + ' but closed it';
      return 'Saw the QR for ' + inr(d.amount) + ' (no share option)';
    case 'didntPay': return 'Tapped "I didn\'t pay" · ' + inr(d.amount);
    case 'otherWays': return 'Opened "Other ways"';
    case 'whatsapp': return 'Tapped Open WhatsApp';
    case 'copy': return 'Copied the amount ' + inr(d.amount);
    case 'tryUpi': return 'Tapped Try UPI app';
    case 'reminders':
      return d.result === 'on' ? 'Turned reminders on'
        : d.result === 'blocked' ? 'Blocked reminders' : 'Reminders failed to turn on';
    default: return action;
  }
}

// Newest first. Only logs from Amma's phones; bank-confirmed payments appear as their own lines.
export function timeline(logs, payments, devices) {
  const label = Object.fromEntries(devices.map(d => [d.id, d]));
  const fromAmma = logs.filter(l => label[l.by] && label[l.by].role === 'amma')
    .map(l => ({ id: l.id, at: l.at, who: label[l.by].label || "Amma's phone", text: describe(l) }));
  const bank = payments.filter(p => p.status === 'confirmed' && p.upiRef && p.resolvedAt)
    .map(p => ({ id: 'bank-' + p.id, at: p.resolvedAt, who: 'Bank', bank: true,
      text: 'Bank email: ' + inr(p.amount) + ' received' + (p.payerName ? ' from ' + p.payerName : '') }));
  return [...fromAmma, ...bank].sort((a, b) => b.at - a.at);
}
