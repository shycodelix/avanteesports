#!/usr/bin/env node
/* Data gate: fails on a block rendering without data (external-data UI that
   never goes through RequireData), a missing credit line, a committed API
   key, or a stale payload served with no timestamp. */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const problems = [];
const walk = (dir, exts, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!p.includes("node_modules") && !p.includes(".next")) walk(p, exts, out); }
    else if (exts.some((e) => p.endsWith(e))) out.push(p);
  }
  return out;
};
const read = (p) => readFileSync(p, "utf8");

// 1. Committed secrets.
const KEY_RE = /(PANDASCORE_TOKEN|LIQUIPEDIA_API_KEY|RIOT_API_KEY|BALLCHASING_API_KEY)\s*=\s*["'][A-Za-z0-9_\-]{16,}["']/;
for (const f of walk(root, [".ts", ".tsx", ".js", ".mjs", ".json"])) {
  if (f.includes("node_modules") || f.includes(".next") || f.includes("package-lock")) continue;
  if (KEY_RE.test(read(f))) problems.push(`${f}: committed API key`);
}

// 2. Hub blocks must go through RequireData and carry a credit line.
const hub = join(root, "src/components/hub-home.tsx");
if (existsSync(hub)) {
  const src = read(hub);
  if (!src.includes("RequireData")) problems.push("hub-home.tsx: blocks do not go through RequireData");
  if (!src.includes("CreditLine")) problems.push("hub-home.tsx: external blocks have no credit line");
  if (/fetch]\(|fetch\(["']https?:\/\/(?!\/)/.test(src) && !src.includes("sourceUrl")) problems.push("hub-home.tsx: bare provider fetch in a component");
}

// 3. No provider fetch in client components (server adapters only).
for (const f of walk(join(root, "src/components"), [".tsx"])) {
  const src = read(f);
  if (src.startsWith('"use client"') && /api\.opendota\.com|api\.pandascore\.co|esports-api\.lolesports/.test(src)) {
    problems.push(`${f}: provider called from the browser`);
  }
}

// 4. Stale payloads must carry fetchedAt (checked in the wire adapter).
const wire = join(root, "src/lib/esports/wire.ts");
if (existsSync(wire) && !read(wire).includes("fetchedAt")) problems.push("wire.ts: items served without fetchedAt");

if (problems.length) {
  console.error(`check-datasources — ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✖ ${p}`);
  process.exit(1);
}
console.log("check-datasources ok: RequireData + credit lines present, no committed keys, no browser provider calls");
