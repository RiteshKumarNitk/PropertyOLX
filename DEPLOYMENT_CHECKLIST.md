# Deployment checklist

## Every release of the website

1. Run the checks locally (local demo database running: `npm run demo:db`, server: `npm run demo:dev`):
   - `npm run typecheck`, `npm run test:unit`, `npm run test:api`, `npm run test:security`, `npm run test:e2e`
   - `npm run demo:build` (production build)
2. If `prisma/migrations` has a new folder, apply it to production **before** pushing:
   `npx prisma migrate deploy` (uses `DIRECT_URL` from `.env.local`). Check with `npx prisma migrate status`.
3. Commit and push to `main`. Vercel builds and deploys automatically.
4. After the deploy finishes, check:
   - `https://<site>/api/health` returns `{"ok":true,...}`
   - `https://<site>/explore` lists properties
   - Sign in and open the dashboard

## Vercel environment variables

| Variable | Required | Value |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon **pooled** connection string |
| `DIRECT_URL` | Yes | Neon **direct** connection string |
| `BETTER_AUTH_URL` | Yes | `https://property99.vercel.app` (or the custom domain) |
| `BETTER_AUTH_SECRET` | Yes | 32+ random bytes, e.g. `openssl rand -base64 32` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For uploads | From the Cloudinary dashboard |
| `RESEND_API_KEY`, `EMAIL_FROM` | For password reset | Resend API key; `Nivara <no-reply@your-domain>` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For Google sign-in | OAuth client of type Web application; redirect URI `https://<site>/api/auth/callback/google` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | For push | Service account JSON, one line |
| `ANDROID_CERT_SHA256` | For app links | SHA-256 of the app signing certificate |

Never set `NIVARA_ENV=demo`, `LOCAL_UPLOADS`, `SEED_DEMO`, `ALLOW_REMOTE_DEMO_SEED` or `ADMIN_PASSWORD` in Vercel.

## First launch, once

- [ ] Rotate the Neon password and `BETTER_AUTH_SECRET`, update Vercel, redeploy
- [ ] Add Cloudinary variables and post a test listing with a photo
- [ ] Create the administrator account (see [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md))
- [ ] Add support email and phone in Admin → Settings (shown on Help and support)
- [ ] Legal review of `/privacy` and `/terms`
- [ ] Set up an uptime monitor on `/api/health`
- [ ] Remove demo listings when real listings exist: `npm run demo:remove` (dry run), then `npm run demo:remove -- --yes`

## Android release

See [mobile/store/README.md](mobile/store/README.md) for the keystore, the signed app bundle and the Play Console steps.
