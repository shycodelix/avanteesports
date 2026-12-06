#!/usr/bin/env node

/*
 * Move `engine.lock.json` to a revision only after the published branch agrees
 * that revision exists. A pin typed by hand is a promise nobody checked, and the
 * failure lands on the next machine that fetches it — so this writes, verifies,
 * and puts the old revision back when the check says no.
 *
 *   npm run engine:pin -- <full 40-character sha>
 *   npm run engine:pin -- <sha> --dry-run    check the candidate, touch nothing
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lockPath = path.join(root, "engine.lock.json");
const dryRun = process.argv.includes("--dry-run");
const revision = String(process.argv[2] ?? "").trim();

if (!/^[a-f0-9]{40}$/.test(revision)) {
  console.error(`engine:pin needs a full 40-character sha, got ${JSON.stringify(revision)}`);
  process.exit(1);
}

if (dryRun) {
  // Nothing is written, so there is nothing to restore: the check reads the
  // candidate from `--sha` and the lock stays exactly as it is.
  execFileSync(
    process.execPath,
    [path.join(root, "scripts", "check-engine-pin.mjs"), "--remote", "--sha", revision],
    { stdio: "inherit" },
  );
  console.log(`dry run: engine.lock.json still pins ${JSON.parse(readFileSync(lockPath, "utf8")).revision}`);
  process.exit(0);
}

const lock = JSON.parse(readFileSync(lockPath, "utf8"));
const previous = lock.revision;
const write = (value) => writeFileSync(lockPath, `${JSON.stringify({ ...lock, revision: value }, null, 2)}\n`);

if (previous === revision) {
  console.log(`engine.lock.json already pins ${revision}`);
  process.exit(0);
}

write(revision);

try {
  execFileSync(process.execPath, [path.join(root, "scripts", "check-engine-pin.mjs"), "--remote"], {
    stdio: "inherit",
  });
} catch {
  write(previous);
  console.error(`engine.lock.json restored to ${previous}: ${revision} did not pass the branch check`);
  process.exit(1);
}

console.log(`engine.lock.json: ${previous} -> ${revision}`);
