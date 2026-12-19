# UI/UX audit

Review of the website and Android app, 19 December 2026. 99acres was used as a usability reference only; no branding, text or layouts were copied.

## Design system

- **Website:** navy brand (#153d60), ink text, a single amber accent, 6–8 px radii, compact spacing, one set of components (cards, rows, chips, panels, tables) in `app/globals.css`.
- **App:** plum (#251a34) and lime (#e0fa87) with an editorial serif for headings, defined in `mobile/lib/design.dart`. The launcher icon and launch screen use the same colours (`npm run app:icons`).
- Avoided: oversized hero text, gradients, card-in-card layouts and generic dashboard tiles.

## Verified

- No horizontal overflow at 360, 390, 768, 1024, 1440 and 1920 px on public, account and admin pages (automated in `npm run test:e2e`).
- Mobile filters open as a bottom sheet below 900 px and apply correctly (automated).
- Android screens checked on an emulator: launch screen, intro, home, sign-in, guest profile, property page.
- 87 page screenshots in `docs/screenshots/` (captured before the latest additions; re-capture with `node scripts/with-env.mjs .env.demo -- node scripts/screenshots.mjs docs/screenshots 360,390,768,1024,1440,1920`).

## Improvements made

| Area | Change |
| --- | --- |
| Search results | Compact list rows with key facts, sticky filters, active-filter chips, Save search |
| Property page | Gallery with lightbox, overview grid, private address, similar listings, sticky contact on mobile |
| Sign-in | Google button (when configured), Forgot password, Browse without signing in; app: Skip for now and Continue as guest |
| Guest experience | App profile explains the benefits of an account and links to help and policies |
| Owner dashboard | Views, saves, enquiries and contact views per listing |
| Trust pages | Full help, privacy and terms with side navigation (chips on mobile) |
| Admin | Tables scroll inside their panel on small screens instead of widening the page |
| App | Nivara icon and launch screen, pull-to-refresh, offline results, share sheet |

## Known issues

| Priority | Issue |
| --- | --- |
| Medium | Shop and warehouse demo listings reuse office photography |
| Low | In full-page screenshots the wizard's sticky action bar overlaps the last choice cards (normal scrolling is fine) |
| Low | Screenshots in `docs/screenshots/` predate the latest additions |
