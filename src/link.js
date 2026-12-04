// The "Amma pays back" switch on one of Akshobya's spends.
// Turning it on puts the spend on Amma's list; turning it off takes it off — never once she has paid it.
export function planAmmaToggle(spend, expense, on) {
  if (on) return spend.expenseId && expense ? { action: 'none' } : { action: 'create' };
  if (!spend.expenseId) return { action: 'none' };
  if (!expense) return { action: 'unlink' };
  if (expense.paidBy) return { action: 'refuse', reason: 'Already paid by Amma, so it stays on her list.' };
  return { action: 'delete' };
}
