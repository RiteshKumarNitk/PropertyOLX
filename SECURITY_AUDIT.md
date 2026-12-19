# Security audit

Review of the Nivara website, REST API and Android app, 19 December 2026. Automated checks run with `npm run test:security` (18 checks, all passing) and `npm run test:api` against the local demo database.

## Controls in place

| Area | Control | Verified by |
| --- | --- | --- |
| Authentication | Better Auth; passwords hashed, minimum 10 characters; signed bearer tokens for the app | API, SEC |
| Rate limiting | Sign-in 8/min, sign-up 5/min, Google sign-in 10/min, password-reset request 3/min, reset 5/min per client IP; enquiries, contact views and uploads limited per user | SEC (sign-in returns 429) |
| Password reset | One-hour, single-use tokens; all sessions revoked after a reset; same response whether or not the email exists | API |
| Authorisation | Role cannot be set at sign-up or by profile edit; admin API returns 401/403 to others; owners cannot edit, delete or change status of other users' listings | SEC |
| Suspended users | Sessions rejected (401) | SEC, API |
| Account deletion | Requires the password (or typing DELETE for Google-only accounts); enquiries are anonymised | API |
| CSRF / origin | Mutating requests with a foreign `Origin` are rejected (403) | SEC |
| Input validation | Strict Zod schemas; unknown or forged listing fields return 422 | SEC |
| Privacy | Street address, phone, WhatsApp and email never in public listing data; phone shown only to signed-in users and each request recorded | SEC |
| Hidden listings | Draft, pending, rejected and sold listings return 404 and are absent from search | SEC |
| Uploads | Sign-in required, images only, 4 MiB limit, decoded and re-encoded server-side, only the uploader's own images accepted on a listing | SEC |
| CSV export | Cells starting with `= + - @` are neutralised (formula injection) | UNIT |
| Headers | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS in production | SEC, live site check |
| Search engines | Private pages, password pages and demo listings are `noindex`; demo deployments block all crawling | SEC |
| Mobile | Session in encrypted secure storage; release builds refuse plain HTTP or local API addresses | Gradle guard verified |
| Secrets | `.env*` ignored by git; signing keys read from environment variables, never committed | Repository review |

## Issues found and fixed during this audit

1. **Street address leaked by the public API** (`publicDetail` selected `address`). Fixed; now covered by a test.
2. **CSV formula injection** in admin exports. Fixed with `csvCell`.
3. **Google-only accounts could not delete their account** (deletion required a password). Fixed with a typed confirmation.
4. **Counting views would have changed `updatedAt`**, weakening the moderation conflict check. Views use a raw SQL increment.
5. **Concurrent queries on one connection** from batch transactions. Replaced with interactive transactions.

## Open items

| Priority | Item | Action |
| --- | --- | --- |
| High | The production database password and `BETTER_AUTH_SECRET` were pasted into a chat on 15 December 2026 | Rotate both in Neon and Vercel |
| Medium | Rate limits key on `X-Forwarded-For` | Vercel sets this header, so this is correct there; review the setting if hosting moves behind another proxy |
| Medium | Privacy policy and terms are drafted, not legally reviewed | Review with a legal adviser before launch |
| Low | Cloudinary images of deleted accounts remain in Cloudinary | Add a clean-up job when uploads go live |
| Low | No error tracking service | Add Sentry (free tier) after launch |

Dependency audit: run `npm audit --omit=dev` before each release.
