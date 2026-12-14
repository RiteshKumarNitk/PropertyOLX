# Database schema

Prisma is the source of truth. State → City → Locality normalizes geography. Listings reference dynamic categories, furnishing, facing and area units. Property images preserve ordering and amenities use a join table. Indian rupee amounts and areas use PostgreSQL decimal columns. Search uses normalized square feet.

Better Auth owns User, Session, Account, Verification and RateLimit. Profiles extend users. Favourites and recently viewed records use composite keys. Enquiries use a unique daily property and phone key. Approval history, contact events and audit entries support operational review. Listing deletion is soft. Account deletion removes owned data and anonymizes outbound leads.

Use Neon pooled connections for application traffic and a direct URL for migrations. See https://neon.com/docs/connect/connection-pooling.
