# Lekka (ಲೆಕ್ಕ)

One free app for Akshobya's money:

- **Amma's list:** he adds what he spent for her, she pays any part back by UPI, and Canara Bank's emails confirm each payment.
- **His own spending:** every Canara UPI and card debit lands in Lekka by itself; quick add (also from a back tap) covers cash and other banks. Categories are guessed and learned.
- **The bike:** Ixora's fuel, service and parts history, with price per litre and month-by-month spend.
- **Split bills:** `dinner 1200 split 4` counts only his ₹300.

Amma's phone shows only her list, in Kannada or English. His side is private.

- **App:** static web app on GitHub Pages (`index.html`, `app.js`, `src/`), installable as a phone app.
- **Data and notifications:** Firebase on the free Spark plan. No billing card.
- **Bank emails and reminders:** Google Apps Script in his Gmail (`apps-script/`).

Try the screens without setup: run `python -m http.server` here and open `localhost:8000/?demo=owner` or `?demo=amma` (demo mode only works on your own computer).

Run the tests with `npm test` (Node 20+).

---

## Setup (once)

### 1. Firebase project

1. At [console.firebase.google.com](https://console.firebase.google.com), **Add project** (`amma-khata`), Analytics off, stay on **Spark (free)**.
2. **Authentication → Sign-in method → Anonymous → Enable.**
3. **Firestore Database → Create database**, production mode, **asia-south1 (Mumbai)**.
4. Firestore **Rules** tab: paste all of `firestore.rules`, **Publish**.
5. Firestore **Data** tab: collection `config`, document `setup`, with two long secrets: `ownerKey` (his phone) and `ammaKey` (Amma's phone). Each phone joins once with its key; Amma's key can never act as his.
6. **Project settings → Your apps → Web**: register `amma-khata` (no Hosting) and copy the config into `firebase-config.js`.
7. **Project settings → Cloud Messaging → Web Push certificates → Generate key pair** → `vapidKey` in `firebase-config.js`.
8. **Project settings → Service accounts → Generate new private key.** Keep the JSON private; `.gitignore` blocks the usual names.
9. Google Cloud console → **APIs & Services → Credentials → Browser key** → **Websites**: allow `https://akshobyaas.github.io/*` and `https://amma-khata.firebaseapp.com/*`.

`firebase-config.js` being public is normal for Firebase web apps; the rules, the setup keys and the website lock on the key control access.

### 2. Put the app online

Repo **Settings → Pages → Deploy from a branch → `main` / root**. Live at `https://akshobyaas.github.io/amma-khata/`.

### 3. Gmail script

1. [script.google.com](https://script.google.com) → **New project** (`Amma Khata`).
2. **Project Settings → Show "appsscript.json"**, then replace it with `apps-script/appsscript.json`.
3. Replace `Code.gs` with `apps-script/Code.gs`, and add script files `canara` and `categorise` with `apps-script/canara.gs` and `apps-script/categorise.gs`.
4. **Project Settings → Script Properties**:

   | Property | Value |
   | --- | --- |
   | `PROJECT_ID` | `project_id` from the JSON key |
   | `SA_EMAIL` | `client_email` from the JSON key |
   | `SA_KEY` | `private_key` from the JSON key, the whole `-----BEGIN…END PRIVATE KEY-----\n` block |
   | `AMMA_NAMES` | `A T SRIDHAR,U A BHAVANTH,SHRIDHAR,A T SREED` (how her name appears in Canara emails) |
   | `APP_URL` | `https://akshobyaas.github.io/amma-khata/` |

5. Run `setup` once and allow access. It sets `START_MS` / `DEBIT_START_MS` (only emails after this moment count) and these triggers:
   - every 5 min: read new Canara credit and debit emails
   - hourly: flag payments still waiting after 24 h
   - 9 pm: "N payments to tag" reminder to his phone
   - 11 pm and 8 am: Amma's reminders
6. Run `testPush`: both phones should get a notification.

### 4. Phones

- **His:** Chrome → `…/amma-khata/#setup-owner`, enter `ownerKey`, turn on reminders, **⋮ → Install app**. For the back tap: Good Lock → RegiStar → Back-Tap → Open app → tap Lekka → **Add expense** (or More → Open on quick add).
- **Amma's:** Chrome → `…/amma-khata/#setup-amma`, enter `ammaKey`, tap **ಜ್ಞಾಪನೆಗಳನ್ನು ಆನ್ ಮಾಡಿ**, **⋮ → Add to Home screen**, then set Chrome (and the app) battery to **Unrestricted**.

## How the money is read

- **Amma's payments:** he sends a QR for the items she's paying for; that records a *waiting* payment. When a Canara **credit** email from one of `AMMA_NAMES` arrives, the oldest waiting payment with the same amount is confirmed and its UPI reference saved, so one email never counts twice. Anything that matches nothing, or waits over 24 h, shows under **Needs checking**. Cash: **Record cash**.
- **His spending:** each Canara **debit** email (UPI, or card: POS, ATM, online) becomes a spend. If he quick-added the same amount that day or the day before, the email joins that entry instead. UPI debits are keyed by their UPI reference, card debits by the Gmail message. The balance in these emails is never read.
- **Categories:** guessed from the name (`src/categorise.js`); when he changes one, Lekka remembers it for that exact name.

## Files

| Path | What it does |
| --- | --- |
| `app.js`, `src/launch.js`, `src/deferred-store.js` | start-up, role, the instant add box on a back tap |
| `src/db.js` | Firestore reads and writes (his saves apply offline and upload later) |
| `src/ledger.js` | Amma's balance, unpaid items, allocation, edit lock, 24 h rule |
| `src/spending.js`, `src/link.js` | his spends and Amma's items as one list, totals, splits, Amma toggle |
| `src/canara.js` | reads Canara credit/debit emails and matches them (copied to `apps-script/canara.gs`) |
| `src/categorise.js` | category guesses (copied to `apps-script/categorise.gs`) |
| `src/quickadd.js`, `src/bike.js` | quick-add parsing; bike totals, fuel price, mileage |
| `src/views/` | the screens: `home`, `spends`, `owner` (his Amma tab), `bike`, `more`, `amma` (her screen) |
| `src/theme.js`, `styles.css`, `fonts/` | black / white / amber `#FFBA08` / red `#C50022`; Anek Kannada for both scripts |
| `src/icons.js` | Phosphor icons (MIT) |
| `apps-script/Code.gs` | email reading, reminders, push sending |
| `firebase-messaging-sw.js` | notifications, and serving the app from the phone for an instant start |
| `firestore.rules` | who can read and write what |
| `dev/` | demo data and a screenshot helper for local testing |
| `docs/` | design notes and plans behind the bigger changes |
