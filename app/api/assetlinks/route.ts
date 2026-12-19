// Served at /.well-known/assetlinks.json (rewrite in next.config.ts) so Android opens shared
// property links straight in the Nivara app. Set ANDROID_CERT_SHA256 to the SHA-256 fingerprint(s)
// of the app signing certificate, comma-separated (Play Console → App integrity → App signing).
export const dynamic = "force-dynamic";

export function GET() {
  const fingerprints = (process.env.ANDROID_CERT_SHA256 || "").split(",").map(f => f.trim().toUpperCase()).filter(f => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f));
  const statements = fingerprints.length ? [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: process.env.ANDROID_PACKAGE_NAME || "in.nivara.nivara", sha256_cert_fingerprints: fingerprints },
  }] : [];
  return Response.json(statements, { headers: { "Cache-Control": "public, max-age=3600" } });
}
