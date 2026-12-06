// Small helpers for naming, summaries and export. No Firebase, no DOM.

const IST = 5.5 * 3600 * 1000;
const istDay = ms => new Date(ms + IST).toISOString().slice(0, 10);
const key = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');

// Common items in Kannada, used until a name is saved for an item.
const BUILT_IN = {
  'petrol': 'ಪೆಟ್ರೋಲ್', 'diesel': 'ಡೀಸೆಲ್', 'vegetables': 'ತರಕಾರಿ', 'vegetable': 'ತರಕಾರಿ', 'veg': 'ತರಕಾರಿ',
  'electricity': 'ವಿದ್ಯುತ್ ಬಿಲ್', 'electricity bill': 'ವಿದ್ಯುತ್ ಬಿಲ್', 'current bill': 'ವಿದ್ಯುತ್ ಬಿಲ್',
  'grocery': 'ದಿನಸಿ', 'groceries': 'ದಿನಸಿ', 'chicken': 'ಚಿಕನ್', 'mutton': 'ಮಟನ್', 'fish': 'ಮೀನು',
  'egg': 'ಮೊಟ್ಟೆ', 'eggs': 'ಮೊಟ್ಟೆ', 'milk': 'ಹಾಲು', 'curd': 'ಮೊಸರು', 'rice': 'ಅಕ್ಕಿ', 'gas': 'ಗ್ಯಾಸ್',
  'socks': 'ಸಾಕ್ಸ್', 'medicine': 'ಔಷಧಿ', 'medicines': 'ಔಷಧಿ', 'fruits': 'ಹಣ್ಣು', 'soppu': 'ಸೊಪ್ಪು',
  'tomato': 'ಟೊಮೆಟೊ', 'onion': 'ಈರುಳ್ಳಿ', 'bus': 'ಬಸ್', 'auto': 'ಆಟೋ', 'recharge': 'ರೀಚಾರ್ಜ್',
  'rent': 'ಬಾಡಿಗೆ', 'water': 'ನೀರು', 'coins': 'ಚಿಲ್ಲರೆ', 'dry fruits': 'ಒಣ ಹಣ್ಣುಗಳು',
  'body wash': 'ಬಾಡಿ ವಾಶ್', 'face wash': 'ಫೇಸ್ ವಾಶ್', 'body lotion': 'ಬಾಡಿ ಲೋಷನ್', 'kerchief': 'ಕರವಸ್ತ್ರ',
  'uddina bele': 'ಉದ್ದಿನ ಬೇಳೆ'
};

export function kannadaName(item, saved = {}) {
  const k = key(item);
  return saved[k] || BUILT_IN[k] || null;
}
export const nameKey = key;

// Past item names, each once (latest spelling), most recent first.
export function itemSuggestions(expenses) {
  const seen = new Set(), out = [];
  for (const e of [...expenses].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))) {
    const k = key(e.item);
    if (!seen.has(k)) { seen.add(k); out.push(e.item); }
  }
  return out;
}

// Spending and money received in one month ('YYYY-MM'), with the biggest items.
export function monthSummary(expenses, payments, month) {
  const inMonth = expenses.filter(e => String(e.date).startsWith(month));
  const spent = inMonth.reduce((s, e) => s + e.amount, 0);
  const received = payments.filter(p => p.status === 'confirmed' && istDay(p.resolvedAt || p.createdAt).startsWith(month))
    .reduce((s, p) => s + p.amount - (p.ownMoney || 0), 0);
  const groups = new Map();
  for (const e of inMonth) {
    const k = key(e.item);
    const g = groups.get(k) || { item: e.item, amount: 0 };
    g.amount += e.amount; groups.set(k, g);
  }
  const top = [...groups.values()].sort((a, b) => b.amount - a.amount).slice(0, 5);
  return { spent, received, top };
}

const cell = v => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// Everything as one CSV: expenses then payments.
const split = s => s.share > 0 && s.share < s.amount;

export function toCSV(expenses, payments, spends = []) {
  const rows = [['Type', 'Date', 'Item or payer', 'Amount', 'Status', 'Reference', 'Full amount']];
  [...expenses].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(e =>
    rows.push(['Expense', e.date, e.item, e.amount, e.paidBy ? 'Paid' : 'Unpaid', '', '']));
  [...payments].sort((a, b) => a.createdAt - b.createdAt).forEach(p =>
    rows.push(['Payment', istDay(p.createdAt), p.payerName || (p.method === 'cash' ? 'Cash' : 'Amma'), p.amount, p.status, p.upiRef || '', '']));
  [...spends].sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))).forEach(s =>
    rows.push(['Spend', s.date || '', s.name, split(s) ? s.share : s.amount, s.category || 'To tag', s.ref || '', split(s) ? s.amount : '']));
  return rows.map(r => r.map(cell).join(',')).join('\n') + '\n';
}
