import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

/** Applied to every response; the auth and ingest routes already no-store. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Public deployment marker: commit SHA and build time only, never env secrets.
function writeBuildMarker() {
  const envCommit = String(process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "").trim().toLowerCase();
  let commit = /^[0-9a-f]{40}$/.test(envCommit) ? envCommit : "";
  if (!commit) {
    try { commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim().toLowerCase(); } catch {}
  }
  if (!/^[0-9a-f]{40}$/.test(commit)) return;
  let engine = "";
  try {
    const revision = String(JSON.parse(readFileSync("engine.lock.json", "utf8")).revision || "").trim().toLowerCase();
    if (/^[0-9a-f]{40}$/.test(revision)) engine = revision;
  } catch {}
  mkdirSync("public", { recursive: true });
  writeFileSync("public/build.json", JSON.stringify({ commit, builtAt: new Date().toISOString(), ...(engine ? { engine } : {}) }, null, 2) + "\n");
}
writeBuildMarker();

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    // A published pubmat never changes its URL, so the optimizer's transformed
    // copy can be cached for a year instead of an hour — otherwise a busy day
    // re-encodes the same 3 MB source over and over.
    minimumCacheTTL: 31_536_000,
  },
  // Engine packages are vendored under vendor/avante/* (pinned in
  // engine.lock.json) and resolved through the tsconfig path mapping, so
  // Vercel needs no second project and no extra install step.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
