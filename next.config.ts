import type { NextConfig } from "next";

const config: NextConfig = {
  // The local demo builds into its own directory so it never clobbers a production build.
  distDir: process.env.NIVARA_DIST_DIR || ".next",
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
    localPatterns: [{ pathname: "/photos/**" }, { pathname: "/api/v1/media/**" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
  },
  devIndicators: false,
  // Android App Links: verifies that property links may open in the Nivara app (see app/api/assetlinks/route.ts).
  async rewrites() {
    return [{ source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" }];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      // Browsers honour HSTS only over HTTPS; it is sent by production builds outside the local demo.
      ...(process.env.NODE_ENV === "production" && process.env.NIVARA_ENV !== "demo"
        ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    ] }, { source: "/(admin|dashboard|saved|post|login|compare|forgot-password|reset-password)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    { source: "/(admin|dashboard|saved|post|login|compare|forgot-password|reset-password)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};
export default config;
