# Nivara REST API

The [OpenAPI 3.1 contract](public/openapi.json) covers marketplace and Better Auth routes. It is served at /openapi.json. Import it into Swagger Editor or an API client.

Web clients use Better Auth session cookies with same-origin requests. Flutter stores the signed set-auth-token header from email sign-in and sends it as Authorization: Bearer. Sign-out revokes the server session. The session is checked against the current account status on each protected request.

Marketplace successes return a data field. Errors return error.message and may include validation issues. Better Auth uses its own response format. Listing search returns items, total, page and size. Admin/owner lists with a page parameter return up to 30 rows. The CSV export returns the first 5,000 rows matching the supplied filters.

Statuses include 400 for malformed JSON, 401 for sign-in, 403 for authorization or origin checks, 404 for unavailable resources, 409 for duplicate or concurrent changes, 413 for oversized uploads, 422 for validation, 429 for rate limits and 503 when image storage is unconfigured.

See [Better Auth bearer authentication](https://better-auth.com/docs/plugins/bearer) for the native header contract.
