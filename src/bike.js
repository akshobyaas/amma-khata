// Ixora's bike numbers, now inside Lekka: totals, fuel, mileage, month by month.
const paise = n => Math.round((Number(n) || 0) * 100);
export const isBike = e => /^Bike-/.test(e.category || '') || e.category === 'Riding gear';

export function bikeStats(entries) {
  const rows = entries.filter(e => isBike(e) && !e.parentId);
  const by = {}, monthly = {};
  let total = 0;
  for (const e of rows) {
    const p = paise(e.amount);
    total += p; by[e.category] = (by[e.category] || 0) + p;
    if (e.date) { const m = e.date.slice(0, 7); monthly[m] = (monthly[m] || 0) + p; }
  }
  const fuel = rows.filter(e => e.category === 'Bike-Fuel');
  const withL = fuel.filter(e => e.bike && e.bike.litres);
  const litres = Math.round(withL.reduce((s, e) => s + e.bike.litres, 0) * 100) / 100;
  const paidL = withL.reduce((s, e) => s + paise(e.paid ?? e.amount), 0); // full fill price, even if split
  const odo = rows.filter(e => e.bike && e.bike.odometerKm != null && e.date).sort((a, b) => a.date.localeCompare(b.date));
  const km = odo.length >= 2 ? odo.at(-1).bike.odometerKm - odo[0].bike.odometerKm : null;
  // Litres burnt over that distance: fills after the first reading up to the last one.
  const between = km ? withL.filter(e => e.date > odo[0].date && e.date <= odo.at(-1).date).reduce((s, e) => s + e.bike.litres, 0) : 0;
  const r = x => x / 100;
  return {
    total: r(total), byCategory: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, r(v)])),
    fills: fuel.length, litres: withL.length ? litres : null,
    avgPerLitre: litres ? Math.round(paidL / litres) / 100 : null,
    km, kmPerLitre: km && between ? Math.round(km / between * 10) / 10 : null,
    monthly: Object.fromEntries(Object.entries(monthly).sort().map(([k, v]) => [k, r(v)])),
  };
}
