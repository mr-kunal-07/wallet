# Wallet

Open **Start Wallet.cmd** to launch the app in your browser at <http://localhost:5188>. From a terminal in this folder, run `npm start`. The app uses React, IBM Carbon, Firebase Authentication and Cloud Firestore.

## Your wallet

Open `/login` to sign in using your user ID or email. User IDs use the internal Firebase email alias `<user-id>@wallet-id.invalid`. Email-based accounts continue to use their original sign-in address. New wallets start at ₹0 with an empty transaction history. Mobile navigation provides direct access to Overview, Transactions and Budgets. All amounts are stored in integer paise.

The month selector controls transactions, category budgets and spending totals. Total balance includes transactions through the end of the selected month. Select a transaction or budget to edit or delete it.

## Firebase project

The local launch uses the web app configuration in `.env.local` for `truebuddy-62969`. For personal wallets, the project needs the Email/Password sign-in provider, the default Firestore database and owner-only access to the Wallet collections.

- The account profile is saved at `walletUsers/{uid}` with a login ID. Firebase Authentication manages the password.
- Transactions are saved at `walletUsers/{uid}/transactions/{transactionId}`.
- Monthly limits are saved at `walletUsers/{uid}/budgets/{month}_{category}`.

The file `firestore.rules` contains the tested Wallet rules. For an existing shared project, merge the `match /walletUsers/{uid}` block into the existing `match /databases/{database}/documents` block in the Firebase console. Preserve rules for the other apps. Check that any existing wildcard grants also enforce owner-only access to Wallet data. The local launcher does not deploy cloud rules.

## Local Firebase development

Stop the current server before switching modes. Run `npm run dev:local` to start the app with Firebase Auth and Firestore emulators on this PC. This mode uses a separate demo project and requires Java 21 or later. Stop with Ctrl+C to export emulator data into `.wallet-data`; the next run imports that snapshot. Emulator accounts are local to this mode.

Use `npm run build` for a production build in `dist`. To reinstall the locked dependencies, use `npm ci`.
