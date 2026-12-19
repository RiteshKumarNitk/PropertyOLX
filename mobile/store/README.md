# Google Play release kit

Everything needed to publish the Nivara Android app. Files in this folder:

- `play-store-icon-512.png` — store icon (regenerate with `npm run app:icons`)
- `screenshots/` — five phone screenshots, 1080 × 2160 (home, explore, property, sign in, account). They show labelled demo listings; replace them with real listings once available.

## 1. Create the upload keystore (once, keep it forever)

Run on your own computer, outside the project folder. Choose strong passwords and store the file and passwords in a password manager; if they are lost you cannot update the app.

```
keytool -genkeypair -v -keystore nivara-upload.jks -alias nivara -keyalg RSA -keysize 2048 -validity 10000
```

Never commit the keystore or its passwords. `.gitignore` excludes `.env*`; keep the keystore outside the repository.

## 2. Build the signed app bundle

From `mobile`, in PowerShell:

```
$env:NIVARA_ANDROID_KEYSTORE="C:\keys\nivara-upload.jks"
$env:NIVARA_ANDROID_STORE_PASSWORD="…"
$env:NIVARA_ANDROID_KEY_ALIAS="nivara"
$env:NIVARA_ANDROID_KEY_PASSWORD="…"
flutter build appbundle
```

The bundle is `build/app/outputs/bundle/release/app-release.aab`. It uses the live site; for a custom domain add `--dart-define=API_BASE_URL=https://<domain>`. Raise `version:` in `pubspec.yaml` (for example `1.0.1+2`) for every upload, and update `appVersion` in `lib/api.dart`.

For push notifications add `--dart-define=ENABLE_FCM=true --dart-define=FIREBASE_API_KEY=… --dart-define=FIREBASE_APP_ID=… --dart-define=FIREBASE_SENDER_ID=… --dart-define=FIREBASE_PROJECT_ID=…`.

## 3. Play Console

1. Create the app: name **Nivara**, app, free, default language English (India).
2. **Testing → Internal testing:** create a release, upload the `.aab`, add testers by email, roll out. Test for about a week.
3. **App integrity → App signing:** Google re-signs the app. Copy the **SHA-256** and **SHA-1** of the *app signing key*:
   - SHA-256 → Vercel variable `ANDROID_CERT_SHA256` (property links then open in the app).
   - SHA-1 → Google Cloud Console → OAuth client of type *Android*, package `in.nivara.nivara` (Google sign-in in the app).
4. Complete **Store listing**, **Data safety**, **Content rating**, **Target audience** (18+), **Ads** (no ads) and **Privacy policy** (`https://property99.vercel.app/privacy`).
5. Promote the tested release to **Production**.

## Store listing text

**App name:** Nivara: Jaipur Property

**Short description (80 characters max):**
Buy, rent or sell homes, plots and commercial space in Jaipur. Post free.

**Full description:**

Nivara helps you find your next home in Jaipur.

Search flats, independent houses, villas, plots, offices, shops and warehouses by locality, budget, bedrooms and property type. Compare up to three properties side by side, save your favourites and get notified when a new listing matches a search you saved.

Found something you like? Send an enquiry or view the advertiser's phone number in one tap.

Selling or renting out? Post your property free in a few simple steps with photos. Every listing is reviewed by our team before it goes live, and you can track views, saves and enquiries from your dashboard.

• Search by locality, project or landmark across Jaipur
• Filters for budget, BHK, area, furnishing and more
• Save searches and get alerts for new matches
• Compare properties side by side
• Contact owners, brokers and builders directly
• Post your property free and track its performance
• Browse as a guest; sign in only when you need to

**Category:** House & Home. **Contact email:** your support address. **Website:** https://property99.vercel.app

## Data safety answers

Data is encrypted in transit (HTTPS). Users can delete their account in the app (Account → Settings → Delete account) and on the website. No data is sold or used for advertising.

| Data type | Collected | Shared | Optional | Purpose |
| --- | --- | --- | --- | --- |
| Name | Yes | No* | Required for an account | Account management, App functionality |
| Email address | Yes | No* | Required for an account | Account management, App functionality |
| Phone number | Yes | No* | Optional (enquiries, listings) | App functionality |
| Photos | Yes (listing photos) | No | Optional | App functionality |
| Other user-generated content (listings, enquiry messages) | Yes | No* | Optional | App functionality |
| App interactions (saved properties, saved searches, recently viewed) | Yes | No | Optional | App functionality, personalisation |
| Device or other IDs (push token) | Yes, if notifications are allowed | No | Optional | App functionality |

\* Enquiry details are passed to the advertiser at the user's request, which Google Play does not count as sharing. Service providers that process data on Nivara's behalf (hosting, database, image storage, email, push) are also not "sharing" under Play's definitions.

The app does not collect location, contacts, financial or health data.
