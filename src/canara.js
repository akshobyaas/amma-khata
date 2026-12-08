// Canara Bank credit-alert parser and payment matcher.
// Plain script (no import/export): the same text is copied into Apps Script as canara.gs.

var CANARA_RE = /INR\s+([\d,]+(?:\.\d+)?)\s+has been CREDITED on\s+(\d{2})\/(\d{2})\/(\d{2})\b.*?\bfrom\s+(.+?)\s+with UPI Ref No\.?:\s*(\d{12})/s;

function parseCanara(body) {
  var m = CANARA_RE.exec(String(body).replace(/\s+/g, ' '));
  if (!m) return null;
  return {
    amount: Number(m[1].replace(/,/g, '')),
    date: '20' + m[4] + '-' + m[3] + '-' + m[2],
    payer: m[5].trim(),
    upiRef: m[6]
  };
}

function nameKey(s) {
  return String(s).trim().toUpperCase().slice(0, 12);
}

// Banks cut names short (e.g. "A T SREED" for A T SREEDHAR), so one name may be the start
// of the other, as long as the shorter one has at least 8 characters.
function isAmma(payer, names) {
  var full = function (s) { return String(s).trim().toUpperCase().replace(/\s+/g, ' '); };
  var a = full(payer);
  return names.some(function (n) {
    var b = full(n);
    if (!a || !b) return false;
    if (a === b || nameKey(a) === nameKey(b)) return true;
    var short = a.length < b.length ? a : b, long = short === a ? b : a;
    return short.length >= 8 && long.indexOf(short) === 0;
  });
}

function matchCredit(credit, payments, seenRefs) {
  if (seenRefs.has(credit.upiRef)) return { action: 'duplicate' };
  var oldest = function (pred) {
    var list = payments.filter(function (p) { return p.amount === credit.amount && pred(p); })
      .sort(function (a, b) { return a.createdAt - b.createdAt; });
    return list.length ? list[0] : null;
  };
  var noRefUpi = function (p) { return p.method === 'upi' && !p.upiRef; };
  // 1. a payment still waiting  2. one that went stale before its email came
  var hit = oldest(function (p) { return p.status === 'waiting'; }) ||
            oldest(function (p) { return p.status === 'needs_check' && noRefUpi(p); });
  if (hit) return { action: 'confirm', paymentId: hit.id };
  // 3. one the owner already confirmed by hand: record the ref, don't credit again
  var manual = oldest(function (p) { return p.status === 'confirmed' && noRefUpi(p); });
  if (manual) return { action: 'attach', paymentId: manual.id };
  return { action: 'needs_check' };
}

// Akshobya's own payments: "INR 50.00 has been DEBITED on 04/12/26 from your account XXX289 to VISHAKANTEGO
// with UPI Ref No.:125733396269". The balance in the same email is deliberately not read.
var DEBIT_RE = /INR\s+([\d,]+(?:\.\d+)?)\s+has been DEBITED on\s+(\d{2})\/(\d{2})\/(\d{2})\s+from your account\s+\S+\s+to\s+(.+?)\s+with UPI Ref No\.?\s*:?\s*(\d+)/;

// Card payments: "A/C XXX289 linked to card debited Rs INR 773.30 on 08/12/26 POS txn.Avl Bal is ...".
// No payee and no ref; the script keys them by the Gmail message instead. Balance again not read.
var CARD_RE = /linked to card\s+debited\s+Rs\.?\s*INR\s+([\d,]+(?:\.\d+)?)\s+on\s+(\d{2})\/(\d{2})\/(\d{2})\s+([A-Za-z]+)\s+txn/i;
var CARD_KIND = { POS: 'Card payment', ATM: 'ATM cash', ECOM: 'Online card payment' };

function parseCanaraDebit(body) {
  var text = String(body).replace(/\s+/g, ' ');
  var m = DEBIT_RE.exec(text);
  if (m) return { amount: Number(m[1].replace(/,/g, '')), date: '20' + m[4] + '-' + m[3] + '-' + m[2], payee: m[5].trim(), ref: m[6] };
  var c = CARD_RE.exec(text);
  if (!c) return null;
  return { amount: Number(c[1].replace(/,/g, '')), date: '20' + c[4] + '-' + c[3] + '-' + c[2],
    payee: CARD_KIND[c[5].toUpperCase()] || 'Card payment', ref: null, card: true };
}

// A debit he already typed in (quick add / by hand, same amount, that day or the day before) gets the
// bank reference attached instead of becoming a second spend.
function matchDebit(debit, spends) {
  var cents = function (n) { return Math.round(Number(n) * 100); };
  if (spends.some(function (s) { return s.ref === debit.ref; })) return { action: 'skip' };
  var prev = new Date(Date.parse(debit.date + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  var twin = spends.filter(function (s) {
    return !s.ref && (s.source === 'quick' || s.source === 'manual') && cents(s.amount) === cents(debit.amount)
      && (s.date === debit.date || s.date === prev);
  }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || (a.createdAt || 0) - (b.createdAt || 0); })[0];
  return twin ? { action: 'attach', id: twin.id } : { action: 'new' };
}

if (typeof module !== 'undefined') module.exports = { parseCanaraDebit: parseCanaraDebit, matchDebit: matchDebit, parseCanara: parseCanara, isAmma: isAmma, matchCredit: matchCredit };
