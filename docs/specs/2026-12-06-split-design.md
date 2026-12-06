# Split a spend — design (small change)

## Why
When Akshobya pays a group bill and friends pay him back later, the whole debit counts as his
spending, so his monthly total looks bigger than what he really spent. He wants totals to show only
his own share. Tracking who owes him is out of scope (option B, maybe later).

## Approaches considered
1. **Store `share` next to the full `amount`** — chosen. Totals use the share; the bank amount stays,
   so Canara matching (quick add ↔ bank email, findBankTwin, matchDebit) keeps working; unsplit = remove share.
2. Overwrite `amount` with the share — rejected: breaks bank matching (duplicates) and loses the full bill.
3. Reuse order items (parent bill + child share) — rejected: built for itemised bike orders; two rows for one dinner.

## Design
- **Data:** a spend may have `share` (rupees, 0 < share < amount). No share = not split. No rules change
  needed (spends are owner-only and unvalidated per field).
- **combine():** an entry's `amount` becomes `share ?? amount`, and split entries carry `paid` (the full
  amount). Every total (Home, Spends, ring, Bike, To-tag sum) already reads `entry.amount`, so they all use
  the share with no other changes.
- **Rows:** a split entry shows "₹300" with "of ₹1,200" in its meta line.
- **Edit sheet:** a "Split" row: an amount box for "My share" plus ÷2 ÷3 ÷4 buttons; a clear button
  removes the split. Share must be more than 0 and less than the full amount.
- **Quick add:** `dinner 1200 split 4` → amount 1200, share 300 (rounded to the paisa). `split N` with
  N from 2 to 20. The preview shows "₹300 your share of ₹1,200".
- **CSV:** adds a "Full amount" column; "Amount" is his share.

## Calls made during design
- **Bike fuel price per litre** uses the full amount paid (the litres are the whole fill); the bike
  *total* uses his share.
- **Split + "Amma pays":** Amma's item is created for his share, not the whole bill.
- Rounding: share = round(amount / N, 2).

## Left to the builder
Exact placement and styling of the Split row in the edit sheet, matching the existing bike-fields row.
