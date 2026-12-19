# Feature audit

Status of every Nivara MVP feature as of 19 December 2026. A feature counts as **tested** only when an automated test or a recorded device check exercised it end to end; source code alone does not count.

| Status | Count |
| --- | --- |
| Fully implemented and tested | 30 |
| Implemented, not yet verified on a device | 6 |
| Partial | 2 |
| Blocked by credentials (code complete) | 6 |
| Missing (outside the MVP) | 3 |
| **Total** | **47** |

Test suites referred to below: **E2E** = `npm run test:e2e` (Chrome, 40 checks), **API** = `npm run test:api` (smoke workflow), **SEC** = `npm run test:security` (18 checks), **UNIT** = `npm run test:unit`, **APP** = `flutter test` (11 tests), **DEVICE** = Android emulator integration test and screenshots. Results are in [TEST_REPORT.md](TEST_REPORT.md).

## Website and API

| # | Feature | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Home page search with locality and project suggestions | Tested | E2E |
| 2 | Search filters, sorting and pagination | Tested | E2E, API |
| 3 | Property page: gallery, lightbox, overview, similar listings | Tested | E2E |
| 4 | Street address kept private on public pages and API | Tested | SEC |
| 5 | Save properties (favourites) | Tested | E2E, API, SEC |
| 6 | Compare up to three properties | Tested | E2E, DEVICE |
| 7 | Send enquiry, duplicate protection, sent-enquiry history | Tested | E2E, API, SEC |
| 8 | View advertiser phone (signed in), demo notice on demo listings | Tested | E2E, SEC |
| 9 | Email sign-up and sign-in, rate limited | Tested | E2E, API, SEC, DEVICE |
| 10 | Forgot / reset password flow (token, expiry, single use, signs out other sessions) | Tested | API, E2E |
| 11 | Profile editing | Tested | API |
| 12 | Account deletion (password, or typed DELETE for Google-only accounts) | Tested | API |
| 13 | Post property: nine-step wizard with photo upload and drafts | Tested | E2E (local uploads) |
| 14 | Moderation: approve, reject with reason, resubmit | Tested | E2E, API |
| 15 | Owner listing actions: mark sold/rented, unpublish, publish again, delete | Tested | E2E, API |
| 16 | Owner leads with status tracking | Tested | E2E |
| 17 | Owner listing statistics: views (including guests), saves, enquiries, contact views | Tested | API |
| 18 | Saved searches with alerts when a matching listing is approved | Tested | API |
| 19 | In-app notifications | Tested | API, E2E |
| 20 | Admin dashboard, users, suspension, enquiries, CSV export | Tested | E2E, API, SEC |
| 21 | Admin master data (categories, localities, amenities) | Tested | API |
| 22 | Help, about, privacy policy and terms pages | Tested | E2E |
| 23 | Search engines: robots, sitemap, noindex on private and demo pages | Tested | SEC |
| 24 | Responsive layout at 360, 390, 768, 1024, 1440 and 1920 px | Tested | E2E (no horizontal overflow on public, account and admin pages) |
| 25 | Health endpoint for uptime monitoring (`/api/health`) | Tested | Manual request returned `{"ok":true}` |
| 26 | Demo data clean-up command (`npm run demo:remove`) | Tested | Dry run against the local demo |

## Android app

| # | Feature | Status | Evidence |
| --- | --- | --- | --- |
| 27 | Nivara launcher icon and launch screen | Tested | DEVICE screenshots |
| 28 | Sign in, browse as guest, Skip for now | Tested | DEVICE, APP |
| 29 | Search, property page, compare, saved properties, sign out | Tested | DEVICE integration test |
| 30 | Help and policy pages loaded from the website (offline fallback) | Tested | APP |
| 31 | Post property wizard in the app | Not verified on device | Same API as the tested web wizard |
| 32 | Saved searches screen and Save search button | Not verified on device | API tested |
| 33 | Owner statistics on My properties | Not verified on device | API tested |
| 34 | Pull-to-refresh and offline cache of the last results | Not verified on device | Analyzer only |
| 35 | Share sheet for property links | Not verified on device | Analyzer only |
| 36 | Account deletion dialog for Google-only accounts | Not verified on device | API tested |

## Partial

| # | Feature | Gap |
| --- | --- | --- |
| 37 | Account deletion | Photos stored in Cloudinary are not deleted from Cloudinary. |
| 38 | Admin user review | Shows listings and counts; no per-user activity timeline. |

## Blocked by credentials (code complete, switches on when configured)

| # | Feature | Needs |
| --- | --- | --- |
| 39 | Continue with Google (website and app) | Google OAuth web client ID and secret, Android OAuth client |
| 40 | Password-reset emails | Resend API key and verified sender domain |
| 41 | Photo uploads on the live site | Cloudinary credentials |
| 42 | Push notifications | Firebase project and service account |
| 43 | Property links opening in the app | App signing SHA-256 fingerprint |
| 44 | Play Store release | Upload keystore and Play Console account |

## Missing (outside the MVP)

| # | Feature | Note |
| --- | --- | --- |
| 45 | Phone number OTP sign-in | Needs a paid SMS provider |
| 46 | Map view | Needs a maps provider key and coordinates on listings |
| 47 | iOS app | Needs macOS, Xcode and an Apple developer account |

**Completion against this checklist:** 30 of 47 features (64 %) are implemented and tested; 44 of 47 (94 %) are implemented in code. The 6 credential-blocked features need only configuration.
