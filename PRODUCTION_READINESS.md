# Production readiness

State of the live deployment at https://property99.vercel.app, 19 December 2026.

## Verdict

The website and the Android app work against the live site and pass their automated tests. **Before a public launch**, complete the blockers below; each needs an account or a key only the project owner can provide.

## Launch blockers

| # | Blocker | Owner | How |
| --- | --- | --- | --- |
| 1 | Rotate the Neon password and `BETTER_AUTH_SECRET` (exposed in a chat) | Project owner | Neon console → Roles → reset password; new secret with `openssl rand -base64 32`; update both in Vercel |
| 2 | Photo uploads | Project owner | Add the Cloudinary variables in Vercel |
| 3 | An administrator account on the live site | Project owner | `SEED_DEMO=false ADMIN_EMAIL=… ADMIN_PASSWORD=… npx prisma db seed` with the production `.env.local` |
| 4 | Legal review of the privacy policy and terms | Project owner | Text in `lib/legal.ts` |
| 5 | Upload keystore and Play Console account | Project owner | See [mobile/store/README.md](mobile/store/README.md) |
| 6 | Remove the 33 demo listings once real listings exist | Developer | `npm run demo:remove -- --yes` with the production `.env.local` |

## Integrations

"Tested" means a real request succeeded.

| Integration | Status | Notes |
| --- | --- | --- |
| Vercel hosting | Live and tested | HTTPS, security headers and HSTS confirmed on the live site |
| Neon PostgreSQL | Live and tested | Pooled `DATABASE_URL` for the app, direct `DIRECT_URL` for migrations; 3 migrations |
| Better Auth (email) | Live and tested | Live sign-in endpoint accepted the app's origin |
| Password reset email (Resend) | Code complete, not configured | `RESEND_API_KEY`, `EMAIL_FROM` |
| Google sign-in | Code complete, not configured | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` + Android OAuth client |
| Cloudinary | Code complete, not configured | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Firebase push | Code complete, not configured | `FIREBASE_SERVICE_ACCOUNT_JSON` on the server; `ENABLE_FCM` and Firebase defines in the app build |
| Android App Links | Code complete, not configured | `ANDROID_CERT_SHA256` |
| Uptime monitoring | Endpoint ready | Point UptimeRobot or Better Stack at `/api/health` (expects 200) |

## Operations

- **Backups:** Neon keeps point-in-time history (6 hours on the Free plan, up to 7 or 30 days on paid plans). Before risky changes create a Neon branch as a snapshot. Consider a paid plan before launch for a longer restore window.
- **Migrations:** Vercel does not run migrations. Run `npx prisma migrate deploy` with the production `DIRECT_URL` before deploying code that needs a new migration. All migrations so far are additive.
- **CORS and origin:** The API serves the website and the app from the same origin; mutating requests with a foreign `Origin` are refused. `BETTER_AUTH_URL` must be the live https address.
- **Rate limits:** Stored in the database and keyed on the client IP from Vercel's `X-Forwarded-For`.
- **Domain:** When moving to a custom domain, update `BETTER_AUTH_URL` in Vercel and build the app with `--dart-define=API_BASE_URL=https://<domain>` (this also sets the app-link domain), or change `liveSite` in `mobile/lib/api.dart` and `mobile/android/app/build.gradle.kts`.
- **Demo data:** 33 fictional listings are on the live site at the owner's request, labelled "Demo" and excluded from search engines. Their accounts have random passwords nobody holds.

See [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for the release steps and [SECURITY_AUDIT.md](SECURITY_AUDIT.md) for security items.
