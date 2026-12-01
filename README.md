# Wallet

Open **Start Wallet.cmd** to launch the app in your browser at <http://localhost:5188>. From a terminal in this folder, run `npm start`. The app uses React, IBM Carbon, Firebase Authentication and Cloud Firestore.

## Your wallet

Select **Download Wallet** on Overview or **Install Wallet** on the sign-in page or in **Your account** to install the web app. Installation works from localhost on this PC or from an HTTPS deployment on a phone. The service worker caches versioned JavaScript, CSS and fonts. Firebase records use Firestore's in-memory cache. On a connection failure, the installed app offers a retry screen. Opening balances and saving ledger entries requires a connection to Firebase.

Open `/login` to sign in using your user ID or email. User IDs use the internal Firebase email alias `<user-id>@wallet-id.invalid`. Email-based accounts continue to use their original sign-in address. New wallets start at ₹0 with an empty transaction history. Mobile navigation provides direct access to Overview, Transactions, Savings and Udhari. Existing monthly budgets remain available at `/budgets`. All amounts are stored in integer paise.

The month selector controls transactions, category budgets and spending totals. Savings and Udhari show records across all dates. Total balance includes transactions through the end of the selected month. Select a transaction or budget to edit or delete it.

## Firebase project

The local launch uses the web app configuration in `.env.local` for `truebuddy-62969`. For personal wallets, the project needs the Email/Password sign-in provider, the default Firestore database and owner-only access to the Wallet collections.

- The account profile is saved at `walletUsers/{uid}` with a login ID. Firebase Authentication manages the password.
- Transactions are saved at `walletUsers/{uid}/transactions/{transactionId}`.
- Udhari entries and their repayments are saved at `walletUsers/{uid}/udhari/{entryId}`.
- Savings placements are saved at `walletUsers/{uid}/savings/{entryId}`.
- Monthly limits are saved at `walletUsers/{uid}/budgets/{month}_{category}`.

The file `firestore.rules` contains the tested Wallet rules. For an existing shared project, merge the `match /walletUsers/{uid}` block into the existing `match /databases/{database}/documents` block in the Firebase console. Preserve rules for the other apps. Check that any existing wildcard grants also enforce owner-only access to Wallet data. The local launcher does not deploy cloud rules.

## Local Firebase development

Stop the current server before switching modes. Run `npm run dev:local` to start the app with Firebase Auth and Firestore emulators on this PC. This mode uses a separate demo project and requires Java 21 or later. Stop with Ctrl+C to export emulator data into `.wallet-data`; the next run imports that snapshot. Emulator accounts are local to this mode.

Use `npm run build` for a production build in `dist`. To reinstall the locked dependencies, use `npm ci`.

## Verification and release

Run `npm test` for currency, date and configuration checks. With JDK 21 on PATH, run `npx playwright install chromium` once and then `npm run test:integration`. On Windows with Edge installed, setting `$env:WALLET_BROWSER_CHANNEL = 'msedge'` in PowerShell selects Edge instead. The suite starts disposable Auth and Firestore emulators on the ports in `firebase.json` and a separate Vite instance on port 5199. Stop any existing emulator using those ports before running the suite. The test run discards its data on exit.

Production builds require the four Firebase web settings in `.env.example`. Serve the contents of `dist` over HTTPS and configure the host to serve `index.html` for application routes. Use an authorized Firebase Auth domain. The GitHub checks workflow builds with dummy settings to validate compilation. Build again with the target project's settings for a release.

Ledger changes require a connection to Firebase. If another session changes an entry during an edit, close and reopen the form to review the latest values. Repayments use the current remaining balance.

The overview listens to the latest six months and uses Firestore sums for the earlier balance. Apply the composite indexes in `firestore.indexes.json` to enable the historical aggregation in production. While an index builds, the overview queries older records directly. The transaction list reads its selected month. Savings and Udhari load 50 records at a time, apply filters to the loaded records and show full-ledger totals. Server totals refresh when relevant live records change, when Wallet returns to the foreground and every minute while it is visible.
