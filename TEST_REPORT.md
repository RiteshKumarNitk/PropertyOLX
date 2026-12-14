# Test report

## Neon runtime check

On 14 December 2026, Prisma applied both migrations to the supplied Neon database using the direct endpoint. Seeding added Jaipur and the reference tables with demo listings disabled. The Next.js production build compiled, passed TypeScript checking and generated its routes. The production server started on local port 3100.

- GET / returned 200 and rendered the marketplace.
- GET /api/v1/masters returned 200 and read Jaipur, Jagatpura and 12 property categories over the pooled connection.
- GET /api/v1/properties?city=Jaipur&purpose=BUY returned 200 and zero public listings, as expected after a reference-only seed.

The CLI wrote the production link offline after browser authorization timed out. The linked project's control-plane deployment still requires an authenticated Neon CLI session.

Verification environment: Windows 11, Node.js 24, Next.js 16, Flutter 3.47 and a disposable local PostgreSQL instance. Marketplace tests used the same REST routes and Prisma schema as deployment.

| Check | Result |
| --- | --- |
| Prisma schema and migrations | Validated the schema, applied both migrations and seeded Jaipur records |
| Next.js production build | Passed compilation, TypeScript checks and route generation |
| Marketplace API smoke suite | Passed. Includes cookie and bearer sessions, origin rejection, role and ownership restrictions, draft validation, rejection and resubmission, public visibility, filters, favourites, recent views, contact privacy and tracking, duplicate leads, enquiry states, admin statistics, master data, owner and administrator unpublish rules, suspension and account deletion |
| Responsive Chrome flow | Passed at 1,440, 900 and 390 px. Covered the home page, search navigation, search results, property details and gallery, with no horizontal overflow or page errors. Unauthenticated admin navigation redirected to sign-in |
| Signed-in Chrome flow | Passed administrator cookie sign-in, database dashboard, listing preview, and owner draft creation, editing and deletion |
| Flutter analysis and unit tests | Analyzer passed. Two tests passed for price formatting and API-relative photographs |
| Android debug APK | Gradle assembled the debug APK. On an Android 35 emulator, installation, app launch, onboarding and the API-backed Jaipur home passed |
| Dependency audit | npm audit reported zero production dependency vulnerabilities at the time of the check |

The smoke test inserts a registered image fixture in the development database so it can exercise listing submission and image ownership. Live Cloudinary upload and Firebase delivery were unavailable. The full marketplace smoke suite exercised a local PostgreSQL instance. The separate Neon check above exercised the production build running locally against the hosted database.

The emulator smoke check verified the public Android journey. The emulator sign-in attempt reached the API and displayed its invalid-credentials response, but successful native UI sign-in was not confirmed. Native bearer issuance and authenticated API calls passed the separate API integration suite. iOS execution and signed releases were outside the Windows verification environment.

Reproduce the API suite by starting the application with a disposable database and seeded administrator, setting RUN_NIVARA_SMOKE=true, and running npm test. Run npm run typecheck and npm run build for the web app, and flutter analyze and flutter test from mobile for the client.
