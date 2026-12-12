import type { NextConfig } from "next";

/** Applied to every response; the auth and ingest routes already no-store. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    // A published pubmat never changes its URL, so the optimizer's transformed
    // copy can be cached for a year instead of an hour — otherwise a busy day
    // re-encodes the same 3 MB source over and over.
    minimumCacheTTL: 31_536_000,
  },
  // Engine packages are vendored copies of packages/* in shycodelix/avante
  // (pinned in engine.lock.json); they ship with this repo so Vercel needs
  // no second project.
  transpilePackages: ["@avante/datasource", "@avante/feed", "@avante/esports"],
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
