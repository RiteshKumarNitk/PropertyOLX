# Development progress

Updated 19 December 2026. The full feature-by-feature status, with test evidence, is in [FEATURE_AUDIT.md](FEATURE_AUDIT.md): 30 of 47 features implemented and tested, 44 of 47 implemented in code.

## Done

- Website: home search with suggestions, filters, sorting, pagination, property pages with gallery, compare, favourites, enquiries, contact reveal, saved searches with alerts.
- Accounts: email sign-up and sign-in, forgot/reset password, optional Google sign-in, profile, account deletion; guest browsing everywhere.
- Owners: nine-step listing wizard with photos and drafts, moderation feedback, leads, listing statistics (views, saves, enquiries, contact views), mark sold/rented, unpublish.
- Admin: dashboard, moderation, users and suspension, enquiries and CSV export, master data, banners, reports, settings.
- Trust and SEO: full help, privacy and terms (shared with the app), robots, sitemap, noindex for private and demo pages.
- Android app: Nivara icon and launch screen, guest mode and Skip for now, Google sign-in (when enabled), forgot password link, search, compare, saved properties and searches, owner tools, notifications, pull-to-refresh, offline results, share sheet, App Links; uses the live site by default.
- Operations: health endpoint, demo-data removal command, release build guard, signed build configuration, Play Store icon and listing text.
- Demo: 33 fictional Jaipur listings (local demo and, at the owner's request, the live site), clearly labelled.

## Waiting for the project owner

- Credentials: Cloudinary, Resend, Google OAuth, Firebase, app signing fingerprint (see [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md)).
- Rotate the exposed database password and auth secret.
- Administrator account on the live site; legal review of policies; Play Console account and upload keystore.

## Next (after launch)

Phone OTP sign-in, map view, iOS app, Cloudinary clean-up for deleted accounts, error tracking.
