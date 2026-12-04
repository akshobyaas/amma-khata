# Lekka as one app for all my money — design

Date: 5 Dec 2026 · Owner: Akshobya · Status: draft for approval

## Why

Akshobya tracks money in two apps today: **Lekka** (what Amma owes him, with her own simple screen) and **Ixora** (his Hunter 350's costs, on a Google Sheet). Everyday spending (food, shopping) isn't tracked anywhere. He wants **one app for all his expense handling**, where logging takes one tap and nothing slips through, while **Amma's screen stays simple**.

## Goals

1. One app, one database: Amma's dues, bike costs and all other spending.
2. Spending gets in with almost no effort:
   - Canara debits are logged automatically from the bank emails.
   - Anything else (cash, other banks) is added from a one-box quick add, opened by a Samsung back tap.
3. Categories are mostly automatic and learn from his choices.
4. Ixora's history moves over with its details kept, then Ixora retires.
5. A new look: pitch black / milk white with gold and red accents, glassy translucent surfaces, smooth slides and morphing transitions.

## Non-goals

- Changing how Amma pays or what she sees (beyond the new light theme).
- Reading other banks' emails or SMS. Those payments are added by hand.
- Budgets, savings goals or investment tracking (can come later).
- Ixora's refund records (removed by his choice; see Migration).

## Anti-goals (a failure even if it works)

- Amma's screen gets busier, darker, or shows any of his own spending.
- A logged-in-the-background bank debit is wrong or doubled, so his totals can't be trusted.
- Quick add takes more than "tap, type `tea 40`, done".
- Animations make the app feel slow or janky on Amma's Oppo F23.

## Approaches considered

- **A. Grow Lekka into the one app** — chosen. Keeps Amma's flow, Firebase push, QR matching and security rules exactly as they are; adds his spending on top.
- B. Move everything into Ixora's Google Sheet — rejected: Amma's notifications, payment matching and per-role security depend on Firebase.
- C. Keep both apps with a shared dashboard — rejected: still two places to type, the thing he wants gone.

## Decided by Akshobya

- Approach A.
- **Amma:** light theme only (milk white, black text, gold and red accents).
- **His side:** switchable dark (pitch black) / light, same palette.
- **Canara debits auto-logged**; untagged ones trigger a reminder; other banks/cash added by hand.
- **Quick add** from a Samsung back tap: one line → name, amount, today's date; category automatic.
- **Ixora migration:** keep everything (orders with their items, fuel litres, full/partial tank, place, odometer, mileage stats) **except refunds**.
- **Style:** modern and animated — glass/translucent surfaces, morphing UI, slide transitions.

## Design

### 1. Data (Firestore)

The existing `expenses` collection stays as **Amma's list** so her screen, the QR flow and the Gmail matcher keep working untouched. His own spending gets a new collection:

`spends/{id}` — owner-only (read/write `isOwner()`):

| field | meaning |
|---|---|
| `amount` | rupees (number; paise allowed for imported Ixora rows) |
| `date` | `YYYY-MM-DD`, or `null` for undated Ixora history (never invented) |
| `name` | what it was ("Tea", "SWIGGY", "Petrol") |
| `category` | one of the categories below, or `null` = **To tag** |
| `source` | `canara` (from email) · `quick` (quick add) · `manual` · `ixora` (imported) |
| `ref` | UPI/bank reference for Canara debits (dedupe key) |
| `amma` | `true` if Amma should pay this back; then `expenseId` links to the matching `expenses` doc |
| `bike` | optional `{ litres, fullTank, place, odometerKm }` |
| `parentId` | for an order's item rows (Ixora orders); the order row carries the total |
| `createdAt` | ms |

**Categories (start set):** Bike-Fuel, Bike-Service, Bike-Parts, Riding gear, Food, Groceries, Travel, Shopping, Bills & recharge, Health, College, Fun, Other. Ixora's categories map onto the Bike-* ones; he can rename/add later.

**"Amma pays back" switch:** turning it on creates the matching item in `expenses` (same name, amount, date) and stores the link; turning it off deletes that item only while it is still unpaid. One typed entry → appears in both his spending and Amma's list.

**Amma's existing items** (the 22 open ones and history) also show inside his spending under their categories, read from `expenses`, so nothing is counted twice: an `expenses` item with no linked `spends` row is shown as a spend of its own.

### 2. Canara debits (Gmail script)

- `parseCanara` learns the **debit** email format (needs one sample debit email from Akshobya). It already handles credits.
- Each new debit becomes a `spends` row: `source: canara`, `ref` = UPI ref (skips if the ref exists), `name` = payee as written in the email, `category` from the auto-categoriser (below) or `null`.
- **Reminder:** one evening notification to his phones if any `spends` have `category == null`: "3 payments to tag · ₹460". Not one per payment.
- The script reads only emails newer than the last one it saw (same `LAST_MS` pattern), so no history flood.

### 3. Quick add + back tap

- New route `#add` opens straight into a full-screen glass sheet with **one text box**, keyboard up.
- Parsing: the last number is the amount, the rest is the name (`tea 40`, `40 tea`, `petrol 500 full 4.5L` → litres 4.5, full tank). Date = today (IST). Enter saves; a toast shows "Tea · ₹40 · Food" with **Undo** and a tap to change the category.
- Manifest gets an app shortcut **"Add expense" → `./#add`** (shows on long-press of the icon).
- Back tap: Good Lock → RegiStar → Back-tap action. If RegiStar can launch an app shortcut, point it at "Add expense". If it can only open the app, Lekka offers a setting **"Open on quick add"** so the back tap lands in the box. (Confirm on his phone during build.)

### 4. Auto-categoriser (pure, tested)

`categorise(name, learned)`:
1. **Learned:** exact payee/name he tagged before → that category (stored in `cats/{nameKey}`, owner-only, like the `names` collection for Kannada).
2. **Built-in words:** petrol/fuel/hp/indian oil → Bike-Fuel; swiggy/zomato/cafe/hotel/tea → Food; jio/airtel/recharge/electricity → Bills; ola/uber/bus/train/irctc/redbus → Travel; amazon/flipkart/myntra → Shopping; pharmacy/hospital → Health; …
3. Otherwise `null` → "To tag".
Tagging anything teaches rule 1 for that name.

### 5. His screens (owner)

Bottom tab bar (glass, floating), screens slide between each other:

- **Home** — this month's spend (big figure), Amma's balance due, "To tag" count, category ring, recent entries.
- **Spends** — searchable list with category chips and a running total; tap = edit sheet (category, Amma switch, bike details).
- **Amma** — today's owner screen (dues, Send QR, needs checking, history, Amma's activity, phones).
- **Bike** — Ixora's stats: total, by category, fuel fills/litres/avg ₹ per litre/mileage when odometer readings exist, monthly chart, orders with their items.
- **More** — theme switch (dark/light), CSV export of everything, settings (open on quick add), Kannada names.
- A gold **＋** floating button opens quick add from anywhere.

### 6. Amma's screen

Same flow and content as now. New light theme (milk white, black text, gold for the pay button, red only for the balance). Animations kept gentle (no heavy blur on her phone — see Look).

### 7. Look and motion

- **Palette:** pitch black `#000`, milk white `#FAF7F0`, gold `#D4A646`, red `#B3122E`; light theme flips the base, accents stay.
- **Glass:** translucent cards and bars (`backdrop-filter: blur()` with a solid fallback), hairline gold borders, soft inner glow.
- **Motion:** screen-to-screen slides; tab bar indicator that morphs between tabs; quick-add sheet grows out of the ＋ button; numbers count up; list rows stagger in; cards morph into their edit sheet (View Transitions API where supported, fallback to slide/fade).
- **Performance guard:** blur radius capped and turned off automatically on low-end devices or when the phone asks for reduced motion; all motion respects `prefers-reduced-motion`. Amma's screen uses no backdrop blur.

### 8. Ixora migration (one-off)

- Source: Ixora's **live Google Sheet** (not `seed.js`, which is out of date), exported to CSV/JSON by Akshobya or read via Ixora's API with his vault key.
- Mapping: transactions → `spends` (bike categories mapped), line items → `spends` with `parentId` (order row keeps the order total; items are details and are not added again — same rule Ixora uses), fuel litres/full/place/odometer → `bike`.
- **Refunds dropped:** a refunded order is imported at its **net** amount (paid − refunded); a fully refunded/cancelled one is not imported. Refund rows themselves are not imported.
- Duplicates marked in Ixora are not imported. `NEEDS_REVIEW`/`UNKNOWN` rows: imported but flagged "check" so the totals match Ixora's counted total.
- Check: imported bike total must equal Ixora's net total on the day of the move. Ixora then becomes read-only and is retired.

### 9. Security

- `spends`, `cats` and anything else of his: `isOwner()` read/write only.
- Amma's rules unchanged; she can never read `spends`.
- The Gmail script writes `spends` with the service account (like today).

## Builder's calls (made by Claude, open to change)

- `spends` as a new collection rather than widening `expenses` — keeps Amma's matcher and rules untouched.
- The category list above, Food/Groceries split, Bike-* names.
- One evening tag reminder at 9 pm (not per payment).
- `NEEDS_REVIEW` Ixora rows imported but flagged, so nothing silently vanishes.
- Ixora's "verified", "installed", "related" fields go into a free-text note rather than their own fields.
- Build order: theme + motion → spends + quick add + categoriser → Canara debits → Bike screen + migration.

## Inputs received (5 Dec)

- **Canara debit email** (subject "UPI/IMPS/MB Transaction Alert"):
  `An amount of INR 50.00 has been DEBITED on 04/12/26 from your account XXX289 to VISHAKANTEGO with UPI Ref No.:125733396269. Total Available Balance INR …`
  → amount, date (DD/MM/YY), payee, UPI ref. The balance is **never stored**.
- **Ixora export** (`Bike_Ledger.xlsx`): 80 rows (73 transactions, 7 order items), Feb–Oct 2026, 12 undated; statuses 55 CONFIRMED_INCLUDED, 22 CONFIRMED_NEW, 2 DUPLICATE (skipped), 1 CANCELLED (Route95 #5771 ₹1,469, fully refunded → skipped, with its one refund row). Categories: Fuel 44, Accessories 19, Repairs 8, Riding Gear 7, Modification 1, Other 1. No odometer readings yet, so mileage appears once he logs some.

## Still needed from Akshobya

- Trying the back tap with RegiStar on his phone.
