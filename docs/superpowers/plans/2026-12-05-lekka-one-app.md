# Lekka One-App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow Lekka into Akshobya's single money app — his own spending (auto-logged Canara debits, one-box quick add, auto categories), Ixora's bike history and stats, and Amma's dues — with a black/milk-white/gold/red glass look, while Amma's screen stays simple and light.

**Architecture:** Same static PWA (vanilla ES modules, no build) on GitHub Pages + Firebase Spark + the Gmail Apps Script. A new owner-only `spends` collection holds his spending; Amma's `expenses` collection and the QR/matching flow stay untouched and are linked to spends by an "Amma pays back" switch. Pure logic (parsing, categorising, totals, Ixora mapping) lives in small tested modules; screens are thin.

**Tech Stack:** HTML/CSS/JS ES modules, Firebase JS SDK 10.14.1 (gstatic), Firestore, FCM, Google Apps Script (V8), `node --test`, Playwright screenshots (dev/shoot.py).

**Spec:** `docs/superpowers/specs/2026-12-05-lekka-one-app-design.md`

## Global Constraints

- Everything stays free: Firebase Spark, GitHub Pages, Apps Script. No paid APIs, no build step, no new npm runtime deps.
- Firebase SDK version stays `10.14.1` from `https://www.gstatic.com/firebasejs/10.14.1`.
- Every string shown on Amma's screen exists in both `en` and `kn` in `src/i18n.js` (parity test enforces). His screens may be English-only.
- Amma's screen: light theme only; **no `backdrop-filter`** on her screen; her flow (Pay, QR, I didn't pay, history) unchanged.
- His theme: `dark` (base `#000000`, text `#FAF7F0`) or `light` (base `#FAF7F0`, text `#0B0B0B`); accents gold `#D4A646`, red `#B3122E` in both.
- All motion respects `prefers-reduced-motion`; blur falls back to a solid surface when `backdrop-filter` is unsupported.
- Dates are IST `YYYY-MM-DD`; a date is never invented (undated imported rows stay `null`).
- The bank **balance is never stored** anywhere.
- `spends` and `cats` are owner-only in Firestore rules; Amma can never read them.
- A spend with a UPI `ref` is never stored twice (ref is the dedupe key).
- Existing 80 tests keep passing.

## Review Focus

1. **Same payment logged twice** — he quick-adds "tea 40" and the Canara debit for ₹40 arrives later. Expect: the debit attaches to the quick-add row (same amount, same or next day, no ref yet) instead of creating a second spend. Test in Task 9.
2. **Amma link after payment** — turning "Amma pays back" off on a spend whose Amma item is already paid. Expect: refused with a message; the paid item is never deleted. Test in Task 4.
3. **Paise amounts** — Canara debits like ₹11.52 and Ixora rows like ₹854.05. Expect: stored exactly, shown as ₹11.52, totals not rounded away. Test in Task 3.
4. **Undated Ixora rows** — 12 rows with no date. Expect: counted in all-time and bike totals, excluded from monthly figures, listed under "No date". Test in Task 3/10.
5. **Theme flash** — opening the app in dark mode shows a white flash first. Expect: theme applied before first paint from `localStorage`. Test in Task 1.

---

### Task 1: Theme tokens and switch

**Files:**
- Create: `src/theme.js`
- Modify: `styles.css` (token block at top; replace hard-coded colours with variables), `index.html` (inline pre-paint script in `<head>`), `app.js` (apply role theme)
- Test: `tests/theme.test.js`

**Interfaces:**
- Produces: `THEMES` (`{ dark: {...vars}, light: {...vars} }`), `resolveTheme(role, saved) → 'light'|'dark'` (amma → always `'light'`; owner → `saved` if valid else `'dark'`), `applyTheme(name, root = document.documentElement)` sets `data-theme`, `saveTheme(name)` (localStorage key `lekka-theme`, try/catch).

- [ ] Step 1: Write failing tests: `resolveTheme('amma','dark') === 'light'`; `resolveTheme('owner',null) === 'dark'`; `resolveTheme('owner','light') === 'light'`; `resolveTheme('owner','pink') === 'dark'`; `THEMES.dark.base === '#000000'`, `THEMES.light.base === '#FAF7F0'`, both have `gold:'#D4A646'`, `red:'#B3122E'`.
- [ ] Step 2: Run `node --test tests/theme.test.js` — Expected: FAIL (module missing).
- [ ] Step 3: Implement `src/theme.js`. In `styles.css` define `:root[data-theme=light]` and `:root[data-theme=dark]` custom properties (`--base --surface --glass --text --text-soft --rule --gold --red --paid`) and switch existing rules to them. In `index.html` add a 3-line inline script before CSS that reads `lekka-theme` and the stored role hint and sets `data-theme` (prevents flash; default `light` until role known).
- [ ] Step 4: Run `npm test` — Expected: all pass.
- [ ] Step 5: Screenshot `?demo=amma` and `?demo=owner` (both themes) at 360×800; confirm Amma is milk-white with gold pay button and red figure.
- [ ] Step 6: Commit `feat: black/milk-white/gold/red theme with owner switch`.

### Task 2: Glass surfaces and motion helpers

**Files:**
- Modify: `src/motion.js`, `styles.css`
- Test: `tests/motion.test.js`

**Interfaces:**
- Produces: `morph(update, { reduced = reducedMotion() } = {}) → Promise` — runs `update()` inside `document.startViewTransition` when available and not reduced, else runs it directly; `slideDir(fromIndex, toIndex) → 'left'|'right'|'none'`.
- CSS classes: `.glass` (translucent + blur + gold hairline, solid fallback via `@supports not (backdrop-filter: blur(1px))`), `.glass-bar`, `.slide-left/.slide-right` view-transition animations, `.no-blur` (forced on Amma's root).

- [ ] Step 1: Failing tests: `slideDir(0,2)==='left'`, `slideDir(3,1)==='right'`, `slideDir(1,1)==='none'`; `morph` with a fake `document` lacking `startViewTransition` calls `update` once and resolves; with `reduced:true` and `startViewTransition` present it still calls `update` directly (spy not invoked).
- [ ] Step 2: Run, expect FAIL.
- [ ] Step 3: Implement; add CSS. Amma's mount adds `.no-blur` to `<body>`.
- [ ] Step 4: `npm test` all pass.
- [ ] Step 5: Commit `feat: glass surfaces and view-transition helpers`.

### Task 3: Spending maths (pure)

**Files:**
- Create: `src/spending.js`
- Test: `tests/spending.test.js`

**Interfaces:**
- Produces:
  - `CATEGORIES` = `['Bike-Fuel','Bike-Service','Bike-Parts','Riding gear','Food','Groceries','Travel','Shopping','Bills & recharge','Health','College','Fun','Other']`
  - `combine(spends, expenses) → Entry[]` where `Entry = { id, name, amount, date, category, source, amma, ammaPaid, ref, bike, parentId, kind:'spend'|'amma-only' }`; an `expenses` doc already linked from a spend (`spend.expenseId`) is not repeated; unlinked expenses appear as `kind:'amma-only'` with `category` from `categorise` or `'Other'`.
  - `counted(entries)` → entries excluding order item rows (`parentId` set).
  - `totals(entries, { month } = {}) → { total, byCategory, untagged, count }` — month filter `'YYYY-MM'` excludes `date===null`.
  - `money(n)` → display string keeping paise (`₹11.52`, `₹1,01,167`).

- [ ] Step 1: Failing tests: combine dedupes a linked expense; unlinked expense appears once as amma-only; order items excluded from totals but returned by combine; `totals(..., {month:'2026-12'})` skips null dates; `totals` all-time includes them; `money(11.52)==='₹11.52'`, `money(101167)==='₹1,01,167'`, `money(40)==='₹40'`; untagged counts `category===null`.
- [ ] Step 2: Run, FAIL.
- [ ] Step 3: Implement (amounts summed in paise integers internally).
- [ ] Step 4: Pass.
- [ ] Step 5: Commit `feat: spending maths`.

### Task 4: Store — spends, categories, Amma link

**Files:**
- Modify: `src/db.js`, `dev/fake-store.js`, `dev/demo-data.js` (a dozen sample spends incl. bike, food, one untagged Canara debit, one linked to Amma), `firestore.rules`
- Create: `src/link.js`
- Test: `tests/link.test.js`

**Interfaces:**
- Consumes: Task 3 `Entry` shape.
- Produces (store): `watchSpends(cb)`, `addSpend(data) → id`, `updateSpend(id, patch)`, `deleteSpend(id)`, `watchCats(cb)` (`{nameKey: category}`), `learnCat(nameKey, category)`; both real and fake.
- Produces (`src/link.js`): `planAmmaToggle(spend, expense, on) → { action:'create'|'delete'|'none'|'refuse', reason? }` — on & no link → create; off & linked & unpaid → delete; off & linked & paid → refuse ("Already paid by Amma"); otherwise none.
- Store `setAmma(spend, on)` uses `planAmmaToggle`, then in one batch creates the `expenses` doc (`item=name, amount, date, itemKn` via `kannadaName`) and writes `amma:true, expenseId`, or deletes it and clears both.
- Rules: `match /spends/{id} { allow read, write: if isOwner(); }`, `match /cats/{id} { allow read, write: if isOwner(); }`.

- [ ] Step 1: Failing tests for all four `planAmmaToggle` branches (Review Focus #2).
- [ ] Step 2: Run, FAIL. Step 3: implement `link.js`, store methods, fake store, rules. Step 4: `npm test` pass.
- [ ] Step 5: Commit `feat: spends store and Amma link`.

### Task 5: Quick-add parser and categoriser (pure)

**Files:**
- Create: `src/quickadd.js`, `src/categorise.js`
- Test: `tests/quickadd.test.js`, `tests/categorise.test.js`

**Interfaces:**
- `parseQuick(text) → { name, amount, litres?, fullTank? } | null` — last number (allowing `.`) not followed by `l`/`L` is the amount; `4.5l`/`4.5 L` → litres; word `full` → fullTank; name = remaining words, trimmed, first letter capitalised; null when no amount.
- `categorise(name, learned = {}) → category | null` — learned by `nameKey(name)` first, then built-in keyword table (spec §4), else null.
- `nameKey` reused from `src/extras.js`.

- [ ] Step 1: Failing tests: `'tea 40'`→`{name:'Tea',amount:40}`; `'40 tea'` same; `'petrol 500 full 4.5L'`→`{name:'Petrol',amount:500,litres:4.5,fullTank:true}`; `'chai'`→null; `'auto 25.5'`→25.5; categorise `'SWIGGY'`→Food, `'Indian Oil petrol'`→Bike-Fuel, `'jio recharge'`→Bills & recharge, `'VISHAKANTEGO'`→null, and with `learned={vishakantego:'Food'}` →Food.
- [ ] Step 2–4: FAIL, implement, PASS.
- [ ] Step 5: Commit `feat: quick-add parsing and auto categories`.

### Task 6: Owner shell — tabs and slides

**Files:**
- Create: `src/views/shell.js`
- Modify: `src/views/owner.js` (export its current screen as `mountAmmaTab(el, ctx)`; no behaviour change), `app.js` (owner → `mountShell`)

**Interfaces:**
- Consumes: Task 2 `morph`, `slideDir`; Task 1 theme.
- Produces: `mountShell(root, ctx)` with tabs `home|spends|amma|bike|more`, hash routes `#home #spends #amma #bike #more #add`; floating glass tab bar with a morphing gold indicator; gold ＋ FAB that opens quick add (Task 7). Each tab module exports `mount(el, ctx) → unmount`.

- [ ] Step 1: Implement shell; Amma tab = today's owner screen unchanged.
- [ ] Step 2: `npm test` pass (no regressions); screenshot `?demo=owner#amma` matches today's content.
- [ ] Step 3: Commit `feat: owner tabs with slide transitions`.

### Task 7: Quick add sheet + back-tap entry

**Files:**
- Create: `src/views/quickadd.js`
- Modify: `manifest.webmanifest` (add `"shortcuts":[{"name":"Add expense","short_name":"Add","url":"./#add","icons":[...]}]`), `src/views/shell.js`, `src/views/more.js` (setting "Open on quick add", localStorage `lekka-open-add`)

**Interfaces:**
- Consumes: `parseQuick`, `categorise`, store `addSpend`, `learnCat`, `todayIST`.
- Produces: `openQuickAdd(ctx, { from })` — glass sheet that grows from the FAB (or full-screen when opened via `#add`), one input autofocused, Enter saves `{source:'quick', date: todayIST(), category}`; toast "Tea · ₹40 · Food" with Undo (deletes) and tap-to-change category (calls `learnCat`).

- [ ] Step 1: Implement; on launch with `#add` or the setting on, open straight into the sheet.
- [ ] Step 2: Screenshot the sheet in both themes; type `tea 40` in Playwright and confirm the toast text.
- [ ] Step 3: Commit `feat: one-box quick add with back-tap shortcut`.

### Task 8: Spends, Home, More screens

**Files:**
- Create: `src/views/spends.js`, `src/views/home.js`, `src/views/more.js`, `src/views/spend-sheet.js`
- Modify: `src/extras.js` `toCSV` → `toCSV(expenses, payments, spends = [])` adds `Spend` rows (Type, Date, Name, Amount, Category, Reference)
- Test: extend `tests/extras.test.js` for the spends rows

**Interfaces:**
- Consumes: Tasks 3–5.
- Home: month figure (countTo), Amma balance (from `balance`), "To tag" card (opens Spends filtered to untagged), category ring (SVG), recent 8.
- Spends: search + category chips + running total; "To tag" filter; "No date" group; tap → `spend-sheet` (edit name/amount/date/category chips/Amma switch via `store.setAmma`, bike fields when a Bike-* category; delete).
- More: theme switch (Task 1), open-on-quick-add, CSV of everything, Kannada names link.

- [ ] Step 1: Failing test for `toCSV` spends rows. Step 2: FAIL. Step 3: implement screens + CSV. Step 4: PASS.
- [ ] Step 5: Screenshots of Home/Spends/sheet in dark and light at 360×800 and 412×915; no horizontal overflow.
- [ ] Step 6: Commit `feat: home, spends and more screens`.

### Task 9: Canara debits and tag reminder (Apps Script)

**Files:**
- Modify: `src/canara.js` and `apps-script/canara.gs` (kept identical), `apps-script/Code.gs`
- Create: `apps-script/categorise.gs` (generated copy of `src/categorise.js` without `export`; a test asserts the two match)
- Test: `tests/canara.test.js`, `tests/gs.test.js`

**Interfaces:**
- `parseCanaraDebit(body) → { amount, date:'YYYY-MM-DD', payee, ref } | null` (from `INR 50.00 has been DEBITED on 04/12/26 … to VISHAKANTEGO with UPI Ref No.:125733396269`); never returns the balance.
- `matchDebit(debit, spends) → { action:'attach', id } | { action:'new' } | { action:'skip' }` — skip if a spend has the same `ref`; attach to a spend with no ref, same amount, `source` quick/manual, date equal or one day earlier; else new.
- `runCheck` (existing) also handles debit emails: on `new` → commit a `spends` doc `{source:'canara', name: payee, amount, date, ref, category: categorise(payee, cats)}`; on `attach` → set `ref` on that spend.
- `runTagReminder(io)` — if any spends have `category == null`, `io.notify('owner', { en: n + ' payments to tag · ' + inr(sum) })`. Trigger daily 21:00 IST in `setup()`.

- [ ] Step 1: Failing tests: debit parse of both sample emails (₹50.00 VISHAKANTEGO, ₹11.52 Kreato); credit emails return null from the debit parser; `matchDebit` skip/attach/new incl. the next-day case (Review Focus #1); `runTagReminder` sends once with the right count and stays silent when none; gs copy equals src.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS.
- [ ] Step 5: Commit `feat: auto-log Canara debits and evening tag reminder`.

### Task 10: Bike tab and Ixora import

**Files:**
- Create: `src/bike.js`, `src/views/bike.js`, `src/ixora-map.js`, `tools/import-ixora.html`, `data/ixora.json` (converted from `Bike_Ledger.xlsx`, **not deployed**: add `data/` to a `.gitignore`-style exclusion — keep the JSON out of the public repo; the import page takes it via file picker)
- Test: `tests/bike.test.js`, `tests/ixora-map.test.js`

**Interfaces:**
- `mapIxora(rows, refunds) → { spends, skipped:[{id, reason}], expectedTotal }` — transactions & line items → spends (`source:'ixora'`, `ixoraId`, `parentId` mapped to the parent's new id at import time via `ixoraId`), category map Fuel→Bike-Fuel, Repairs→Bike-Service, Accessories/Modification→Bike-Parts, Riding Gear→Riding gear, Other→Other; `litres` parsed from notes (`8.20 L`), `fullTank` from "Full Tank", `place`, `odometerKm`; skip `DUPLICATE`, `CANCELLED`, and refund rows; net amount = amount − refunds for partially refunded; unknown statuses imported with `check:true`; `verified/installed/related` folded into `note`.
- `bikeStats(entries) → { total, byCategory, fills, litres, avgPerLitre, km, perKm, monthly }` (km/perKm null until ≥2 odometer readings).
- Import page: owner-signed-in, file picker for `ixora.json`, shows `expectedTotal` vs mapped total, writes in batches, skips rows whose `ixoraId` already exists.

- [ ] Step 1: Convert xlsx → `data/ixora.json` (python, in workspace) and write failing tests against it: 80 rows in, 2 duplicates + 1 cancelled skipped, 7 items carry `parentId`, mapped counted total equals Ixora's counted total computed with Ixora's own rule (transactions only, statuses CONFIRMED_INCLUDED/CONFIRMED_NEW, net of refunds); a `8.20 L — Full Tank` row → litres 8.2, fullTank true; bikeStats km null with no odometer.
- [ ] Step 2: FAIL. Step 3: implement map, stats, tab (stats cards, monthly bars, orders expandable to items), import page. Step 4: PASS.
- [ ] Step 5: Commit `feat: bike tab and Ixora import`.

### Task 11: Verification

- [ ] Step 1: `npm test` — all pass (80 existing + new).
- [ ] Step 2: Playwright pass at 360×800 (Amma, Oppo-size) and 412×915 (owner): every tab, both owner themes, quick add, spend sheet, Amma's pay → QR panel; check no horizontal overflow, tap targets ≥ 44px, no console errors.
- [ ] Step 3: Reduced-motion run: views still switch instantly and correctly.
- [ ] Step 4: Final whole-branch review against the spec and the Review Focus list.
- [ ] Step 5: Hand-off notes for Akshobya: push; publish new `firestore.rules`; paste `canara.gs`, `categorise.gs`, `Code.gs` and run `setup()` once (adds the 21:00 trigger); open `tools/import-ixora.html` on the laptop and load `ixora.json`; set the back tap.
