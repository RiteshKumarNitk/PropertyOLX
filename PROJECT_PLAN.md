# Nivara implementation plan

Nivara serves buyers, tenants and property advertisers through a public Next.js storefront and Flutter client. A protected Next.js admin area uses the same domain services and PostgreSQL schema. Better Auth manages web sessions and signed bearer tokens for native clients. Cloudinary handles listing photography and Firebase delivers device notifications.

The reference platform's home page was unavailable to the research tool. The product brief guided the search, discovery and lead journeys, with an original Nivara visual identity.

Core journeys are discovery → property → enquiry, draft → submit → moderation → publish, and enquiry → owner follow-up. The storefront covers home, search, detail, authentication, saved homes, posting, dashboard and informational pages. The admin area covers moderation, users, master data, banners, leads and settings. The mobile app follows the same discovery and listing workflows.

Implementation order: schema and migration, shared API and authentication, storefront and owner tools, admin, Flutter, then integration testing. See DEVELOPMENT_PROGRESS.md for the release checklist.
