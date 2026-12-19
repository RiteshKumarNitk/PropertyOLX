# Nivara real estate marketplace

Nivara is an original marketplace for residential and commercial properties. The responsive storefront, admin console and Flutter app share a Next.js REST API and one PostgreSQL database. Development data depicts fictional Jaipur listings in Jagatpura, Mansarovar, Vaishali Nagar, Malviya Nagar and Ajmer Road.

## Run locally
ss
### Restart the local demo

From the project root, run `npm run demo:setup` and `npm run demo:db` in one terminal. Keep it open. In a second terminal, run `npm run demo:migrate`, `npm run demo:seed` and `npm run demo:dev`. Open the local URL printed by Next.js. The demo uses its own local database and persists under the ignored .pg-dev directory. Run `npm run demo:credentials` to display the local demo sign-in details.

Requirements are Node.js 24 LTS with npm, PostgreSQL or a Neon development branch, and Flutter stable for the mobile client.

1. Copy .env.example to .env. Set DATABASE_URL and DIRECT_URL to your development database connection strings. With Neon, use the pooled host for DATABASE_URL and the direct host for DIRECT_URL. If the Neon CLI writes .env.local, Prisma and Next.js read that file before .env. Local PostgreSQL can use the same URL for both fields.
2. Set BETTER_AUTH_URL to http://localhost:3000 and generate BETTER_AUTH_SECRET with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
3. Set ADMIN_EMAIL to a fresh address. Set a strong ADMIN_PASSWORD. Set SEED_DEMO=true for fictional listings.
4. Run `npm ci`, `npx prisma migrate deploy`, `npx prisma db seed` and `npm run dev`.
5. Open the website at http://localhost:3000. Sign in with the seeded administrator at /login and open /admin. Buyers and advertisers register from the sign-in page.

Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to enable uploads. Each upload is server-authorized, decoded and resized before reaching Cloudinary. The largest accepted photo is 4 MiB. The web wizard compresses larger supported files before transmission. The development seed uses local photography and requires no storage configuration.

### Optional sign-in features

These switch on automatically when their settings exist (in Vercel → Project → Settings → Environment Variables) and stay hidden until then. The app reads them from `GET /api/v1/config`, so it needs no rebuild.

- **Forgot password:** set `RESEND_API_KEY` and `EMAIL_FROM` (for example `Nivara <no-reply@your-domain>`; verify the domain in Resend). Reset links expire after one hour, can be used once and sign the user out on other devices. Locally and in the demo, the link is printed in the server log instead of being emailed.
- **Continue with Google:** in Google Cloud Console create an OAuth client of type *Web application*, with the authorised redirect URI `https://<your-domain>/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. For the Android app, also create an OAuth client of type *Android* with package `in.nivara.nivara` and the SHA-1 of the signing certificate (`keytool -list -v -keystore <keystore>`; for Play App Signing use the SHA-1 shown in Play Console). The app uses the web client ID, which it receives from the server.
- **Property links open in the app:** set `ANDROID_CERT_SHA256` to the SHA-256 fingerprint of the app signing certificate (comma-separate several). It is published at `/.well-known/assetlinks.json`.

Help, privacy and terms text lives in `lib/legal.ts` and is shared by the website and the app. Have the privacy policy and terms reviewed by a legal adviser before launch. An administrator can replace a page's text from Admin → Settings.

## Flutter

Run `flutter pub get` from mobile. Regenerate the launcher icon, launch screen and Play Store icon with `node scripts/build-app-icons.mjs`. The app uses the live website (https://property99.vercel.app) by default, so `flutter run` and release builds need no extra flags. To work against a local server on an Android emulator use `flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000` (3300 for the local demo). If the client reaches the server through a different host alias, set AUTH_ORIGIN to the exact BETTER_AUTH_URL origin. Use the platform installation and signing workflows for release builds. Native Flutter uses a signed Better Auth bearer session and stores it in secure storage.

For push, register the Android and iOS app IDs with Firebase, enable iOS Push Notifications and Remote Notifications in Xcode, and upload an APNs key to Firebase for iOS. Set FIREBASE_SERVICE_ACCOUNT_JSON on the server. Provide build defines ENABLE_FCM=true, FIREBASE_API_KEY, FIREBASE_APP_ID, FIREBASE_SENDER_ID and FIREBASE_PROJECT_ID for the respective app. In-app notifications are available independently.

For a signed Android app bundle, set NIVARA_ANDROID_KEYSTORE to the upload keystore path and set NIVARA_ANDROID_STORE_PASSWORD, NIVARA_ANDROID_KEY_ALIAS and NIVARA_ANDROID_KEY_PASSWORD in the release environment. Run `flutter build appbundle` (it targets the live website; pass --dart-define=API_BASE_URL=https://... only for another HTTPS host). For iOS configure the Apple team, provisioning and entitlements in Xcode before building the release archive.

Provider references are [Firebase Cloud Messaging for Flutter](https://firebase.google.com/docs/cloud-messaging/flutter/get-started), [Cloudinary uploads](https://cloudinary.com/documentation/image_upload_api_reference) and [Neon pooling](https://neon.com/docs/connect/connection-pooling).

## Deploy

Create an isolated Neon branch for preview deployments and provision the production database separately. Apply migrations once from the release environment using DIRECT_URL. Seed production with SEED_DEMO=false and a temporary bootstrap admin secret, then remove ADMIN_PASSWORD from the runtime configuration. Use separate databases and Better Auth secrets for local, preview and production.

On Vercel, import the root Next.js app with Node.js 24. Set the application URL to the exact HTTPS origin of the deployment, configure the database and provider secrets, and use `npm run build`. For a VPS use `npm ci`, `npm run build` and `npm start` behind an HTTPS reverse proxy. Preserve Host, Origin and authenticated headers, configure forwarded client addresses through trusted infrastructure and cap multipart request bodies at 4.4 MB. Keep environment values outside source control.

Before launch, verify real Cloudinary and FCM delivery, deploy the reviewed support and policy copy, sign and exercise the Android and iOS release builds, and verify account and media retention behavior. Uploaded media persists in Cloudinary after deleting an account or removing a listing photo and requires provider-side cleanup.

## Checks and documentation

- [Project plan](PROJECT_PLAN.md)
- [Database schema](DATABASE_SCHEMA.md)
- [API documentation](API_DOCUMENTATION.md)
- [Verification report](TEST_REPORT.md)
- [Development checklist](DEVELOPMENT_PROGRESS.md)

Run the API integration suite with npm test against a disposable database and running server. Set RUN_NIVARA_SMOKE=true and provide DATABASE_URL, BETTER_AUTH_URL, ADMIN_EMAIL and ADMIN_PASSWORD. The suite writes temporary test accounts and records.

Demo photography comes from [Unsplash](https://unsplash.com/license) and illustrates the fictional listings.
