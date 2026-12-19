import { emailConfigured } from "./email";

/** Optional sign-in features, switched on by environment configuration. Exposed to the app at GET /api/v1/config. */
export function authFeatures() {
  const google = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  return {
    // The OAuth web client ID is public; the app needs it to request a Google ID token for this server.
    googleClientId: google ? process.env.GOOGLE_CLIENT_ID! : null,
    // Without a mail service, reset links are only printed to the server log, which is fine locally but not in production.
    passwordReset: emailConfigured() || process.env.NODE_ENV !== "production" || process.env.NIVARA_ENV === "demo",
  };
}
