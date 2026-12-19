# Test report

Latest run: 19 December 2026 on Windows 11, Node.js 24, Next.js 16, Flutter 3.47, Chrome, and an Android 15 (API 35) emulator. Automated suites run against the local demo database (`npm run demo:db`, `npm run demo:dev`); they never write to production.

## Results

| Suite | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | Pass |
| Unit tests | `npm run test:unit` | 8 of 8 pass |
| API smoke workflow | `npm run test:api` | Pass |
| Security checks | `npm run test:security` | 18 of 18 pass |
| Browser end-to-end | `npm run test:e2e` | 41 of 41 pass |
| Production build | `npm run demo:build` | Pass |
| Flutter analyzer | `flutter analyze` | No issues |
| Flutter tests | `flutter test` | 11 of 11 pass |
| Android journey on emulator | `flutter test integration_test/app_test.dart -d emulator-5554 --dart-define=API_BASE_URL=http://10.0.2.2:3300 --dart-define=E2E_PASSWORD=…` | Pass |
| Signed release APK and AAB | `flutter build apk --release` / `appbundle` with a throwaway keystore | Built, installed and launched against the live site |

## What the suites cover

- **API smoke:** cookie and bearer sessions, origin rejection, ownership rules, listing drafts, validation, moderation (reject, resubmit, approve), public visibility, search filters, favourites, recent views, contact privacy, duplicate enquiries, lead states, admin statistics and master data, suspension, the full password-reset flow (token, single use, sessions revoked, old password refused), saved searches (normalising, duplicates, limits, ownership) and alerts on approval (never to the owner), view counting without changing `updatedAt`, owner statistics, help and config endpoints, account deletion.
- **Security:** see [SECURITY_AUDIT.md](SECURITY_AUDIT.md).
- **Browser end-to-end:** customer journey (suggestions, filters, sorting, property page, lightbox, sign-up, save, save search, demo phone notice, enquiry, compare); forgot and reset password pages; help, privacy, terms and about; owner wizard with photo upload; admin reject/approve; owner leads; mark sold; layout without horizontal overflow at 360, 390, 768, 1024, 1440 and 1920 px on public, account and admin pages; mobile filter sheet.
- **Flutter tests:** formatting helpers, API address rules, design screens, sign-in options (guest, Google and reset shown only when the server enables them), help pages rendered from the website's sections.
- **Android journey:** intro, home, sign-in against the real auth server, Explore, property page, compare bar, Saved, Settings, sign out.

## Live site checks (production, read-only)

- `GET /api/v1/properties` returns the 28 public demo listings; photos load on the explore, home and property pages.
- The live sign-in endpoint accepts the app's origin (a deliberately wrong password returned 401, not 403).
- HTTPS, HSTS and security headers present.

## Not tested

Live Cloudinary upload, Firebase push delivery, Google sign-in, password-reset email delivery and App Link verification, because their credentials are not configured. iOS was not built (requires macOS). See [FEATURE_AUDIT.md](FEATURE_AUDIT.md) for features not yet verified on a device.
