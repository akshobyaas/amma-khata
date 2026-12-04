// Sample data for ?demo=amma / ?demo=owner previews.
export function demoData() {
  const items = [['Petrol', 1750], ['Bangalore trip', 1540], ['Electricity', 95], ['Vegetables', 87],
    ['Socks', 320], ['Kerchief', 200], ['Body wash', 675], ['Face wash', 328], ['Body lotion', 215]];
  const expenses = items.map(([item, amount], i) => ({ id: 'e' + i, item, amount, date: '2026-11-13', createdAt: i, notifiedAt: null, paidBy: null }));
  expenses.push({ id: 'old1', item: 'Grocery', amount: 720, date: '2026-11-10', createdAt: -2, paidBy: 'pold1' });
  const payments = [{ id: 'pold1', amount: 720, expenseIds: ['old1'], method: 'upi', status: 'confirmed', by: 'u-amma', createdAt: Date.parse('2026-11-11T09:42:00Z'), resolvedAt: Date.parse('2026-11-11T09:47:00Z') }];
  payments.push({ id: 'pchk', amount: 2000, expenseIds: [], method: 'unmatched', status: 'needs_check', payerName: 'U A BHAVANTH', upiRef: '631597313720', createdAt: Date.parse('2026-11-16T09:00:00Z'), resolvedAt: null });
  // Akshobya's own spending: bike, food, one Canara debit still to tag, one linked to Amma ('e0' petrol).
  const d = (n) => new Date(Date.now() - n * 864e5 + 5.5 * 36e5).toISOString().slice(0, 10);
  const spends = [
    { id: 'sp1', name: 'Petrol', amount: 1750, date: '2026-11-13', category: 'Bike-Fuel', source: 'manual', amma: true, expenseId: 'e0', bike: { litres: 16.2, fullTank: true, place: 'Koorgally' } },
    { id: 'sp2', name: 'Tea', amount: 40, date: d(0), category: 'Food', source: 'quick' },
    { id: 'sp3', name: 'Kreato', amount: 11.52, date: d(0), category: null, source: 'canara', ref: '670472116034' },
    { id: 'sp4', name: 'VISHAKANTEGO', amount: 50, date: d(0), category: null, source: 'canara', ref: '125733396269' },
    { id: 'sp5', name: 'Swiggy', amount: 289, date: d(1), category: 'Food', source: 'canara', ref: '5512' },
    { id: 'sp6', name: 'Jio recharge', amount: 349, date: d(2), category: 'Bills & recharge', source: 'quick' },
    { id: 'sp7', name: 'Bus to Bangalore', amount: 210, date: d(3), category: 'Travel', source: 'quick' },
    { id: 'sp8', name: 'Route95 order #5597', amount: 1993.1, date: '2026-07-24', category: 'Bike-Parts', source: 'ixora' },
    { id: 'sp9', name: 'Vibration dampener', amount: 854.05, date: '2026-07-24', category: 'Bike-Parts', source: 'ixora', parentId: 'sp8' },
    { id: 'sp10', name: 'Phone mount + adapter', amount: 1139.05, date: '2026-07-24', category: 'Bike-Parts', source: 'ixora', parentId: 'sp8' },
    { id: 'sp11', name: 'Fuel', amount: 908, date: null, category: 'Bike-Fuel', source: 'ixora', bike: { litres: 8.2, fullTank: true } },
    { id: 'sp12', name: 'Fuel', amount: 847, date: '2026-09-17', category: 'Bike-Fuel', source: 'ixora', bike: { litres: 7.65 } },
    { id: 'sp13', name: 'Full service', amount: 1683, date: '2026-09-06', category: 'Bike-Service', source: 'ixora' },
    { id: 'sp14', name: 'Groceries', amount: 432, date: d(5), category: 'Groceries', source: 'manual' },
  ];
  return { expenses, payments, spends };
}
