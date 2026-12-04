// One-off move of Ixora's bike history into Lekka spends.
// Rules (agreed with Akshobya): keep everything except refunds — refunds are folded into the amount,
// fully refunded / cancelled orders and Ixora's marked duplicates are not brought over. Dates are never invented.
const CAT = { 'Fuel': 'Bike-Fuel', 'Repairs': 'Bike-Service', 'Maintenance': 'Bike-Service', 'Accessories': 'Bike-Parts',
  'Modification': 'Bike-Parts', 'Riding Gear': 'Riding gear', 'Insurance': 'Bike-Service', 'Documentation': 'Bike-Service',
  'Other': 'Bike-Service' }; // everything in Ixora is a bike cost (its one "Other" row is the HRZ invoice)
const COUNTED = new Set(['CONFIRMED_INCLUDED', 'CONFIRMED_NEW']);
const paise = n => Math.round((Number(n) || 0) * 100);

export function mapIxora(rows, refunds = []) {
  const refunded = new Map();
  for (const r of refunds) refunded.set(r.transaction_id, (refunded.get(r.transaction_id) || 0) + paise(r.amount));
  const byId = new Map(rows.map(r => [r.id, r]));
  const spends = [], skipped = [];
  let expected = 0;

  for (const r of rows) {
    const parent = r.kind === 'line_item' ? byId.get(r.parent_id) : null;
    const status = (parent || r).status;
    if (status === 'DUPLICATE' || r.duplicate_of) { skipped.push({ id: r.id, reason: 'duplicate' }); continue; }
    const net = paise(r.amount) - (refunded.get(r.id) || 0);
    if (status === 'CANCELLED' || (r.kind !== 'line_item' && net <= 0)) { skipped.push({ id: r.id, reason: 'cancelled or fully refunded' }); continue; }
    if (parent && (parent.status === 'CANCELLED' || paise(parent.amount) - (refunded.get(parent.id) || 0) <= 0)) { skipped.push({ id: r.id, reason: 'order cancelled' }); continue; }

    const notes = String(r.notes || '');
    const litres = notes.match(/(\d+(?:\.\d+)?)\s*L\b/);
    const full = /full\s*tank/i.test(notes);
    const category = CAT[r.category] || 'Other';
    const isFuel = category === 'Bike-Fuel';
    const bike = isFuel || r.place || r.odometer_km != null
      ? { litres: litres ? Number(litres[1]) : null, fullTank: full, place: r.place || null, odometerKm: r.odometer_km ?? null } : null;
    const extra = [r.verified ? 'verified' : null, r.installed === true ? 'installed' : r.installed === false ? 'not installed' : null,
      r.related || null, r.order_reference ? 'order #' + r.order_reference : null].filter(Boolean).join(' · ');
    spends.push({
      ixoraId: r.id, parentIxoraId: parent ? parent.id : null,
      name: r.expenditure || r.category || 'Bike', amount: net / 100, date: r.date || null, category,
      source: 'ixora', ref: null, amma: false, expenseId: null, bike,
      note: [notes, extra].filter(Boolean).join(' · '), check: !COUNTED.has(status),
    });
    if (r.kind !== 'line_item' && COUNTED.has(status)) expected += net;
  }
  return { spends, skipped, expectedTotal: expected / 100 };
}
