# Development checklist

## Implemented

- [x] Original Nivara storefront with responsive layout, local property photography, Jaipur demonstration data, category shortcuts, featured and recent listings, budget links, locality discovery and posting CTA.
- [x] Public search across property titles, projects, property types and locations with server filters, stable ordering and pagination.
- [x] Property gallery, details, deterministic similar results, saved properties and recent views for registered users. Signed-in contact actions record access events.
- [x] Better Auth email registration, web cookie sessions, native signed bearer sessions, profile editing and password-confirmed account deletion.
- [x] Listing editor with nine steps, drafts, multiple ordered photographs, moderation, rejection explanations, resubmission, feature controls, unpublishing and sold or rented statuses.
- [x] Enquiries with owner-side access rules, lead status, notifications and admin CSV export.
- [x] Admin dashboard backed by PostgreSQL, property previews and moderation, user activation and suspension, master-data CRUD, banners, reports and settings.
- [x] Flutter onboarding, exploration and filters, gallery, favourite and enquiry actions, listing editor, owner records, notifications, profile and informational screens.
- [x] Prisma schema, migrations, seed, environment template, REST contract and deployment instructions.

## Partial

- Application name, logo and social settings are rendered in the storefront. Mobile uses its build-time Nivara identity and reads support and policy settings from the API.
- User review shows associated listings and counts of sessions, enquiries and favourites. A unified per-user activity timeline is pending.
- Cloudinary uploads and FCM dispatch have configuration paths and error handling. Operational delivery needs a configured provider environment.
- Account deletion removes or anonymizes application records. Cloudinary asset cleanup currently requires provider-side handling.

## Pending

- Production deployment against the client’s account, release policy copy and app store distribution.
- Production image-retention workflow, provider operational testing and signed iOS and Android release acceptance.

## Blocked in the local environment

- Live Neon, Cloudinary and Firebase verification requires service configuration. Development integration tests use local PostgreSQL and an image fixture.
- iOS build and device acceptance require macOS/Xcode and an iOS simulator or device.
- See [TEST_REPORT.md](TEST_REPORT.md) for Android and application verification results.
