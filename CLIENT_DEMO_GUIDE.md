# Client demo guide

How to show Nivara to a client, either on the live site or on a laptop with the local demo.

## Option A: the live site (no setup)

- Website: https://property99.vercel.app — 28 public demo listings in Jaipur, each marked **Demo**.
- Android: install the test APK (Desktop → `Nivara-test.apk`, or `mobile/build/app/outputs/flutter-apk/app-release.apk`). It uses the live site.
- Sign up with any real email to show the signed-in features. The demo accounts on the live site are locked on purpose.
- Listings you post during a demo go to moderation; approving them needs the administrator account.

## Option B: the local demo (full control, admin included)

1. Terminal 1: `npm run demo:setup` (first time only), then `npm run demo:db` — keep it open.
2. Terminal 2: `npm run demo:migrate`, `npm run demo:seed`, `npm run demo:dev`. Open http://localhost:3300.
3. `npm run demo:credentials` prints the local sign-in details (administrator, customer, owner, broker). They exist only in `.env.demo` on this machine; never share them or reuse them elsewhere.
4. Android emulator: `flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3300` from `mobile`.

## Suggested 10-minute walkthrough

1. **Home** — search "Jagatpura", pick the suggestion, show filters (budget, BHK, type) and sorting.
2. **Save search** — on the results press *Save search*; explain alerts for new matching listings.
3. **Property page** — gallery and full-screen photos, overview, similar listings; *Compare* two properties.
4. **Contact** — *View phone* (signed in; demo listings show a demo notice) and *Send enquiry*.
5. **Post a property** — sign in as the owner, walk the nine steps, upload a photo, submit for review.
6. **Admin** — sign in as the administrator: dashboard, approve or reject with a reason, users, enquiries, CSV export.
7. **Owner dashboard** — the approved listing with views, saves, enquiries and contact views; lead status.
8. **App** — the same journey on Android: launch screen, guest browsing, sign in, Explore, Compare, Saved, Account.
9. **Trust pages** — Help and support, Privacy policy, Terms.

## Talking points and limits

- Demo listings are fictional and labelled; they are hidden from Google and can be removed with one command.
- Not yet switched on, waiting for accounts: Google sign-in, password-reset emails, photo uploads on the live site, push notifications.
- Screenshots of every page at six screen widths are in `docs/screenshots/`.
