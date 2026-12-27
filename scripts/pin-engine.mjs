#!/usr/bin/env node
// --latest resolves the newest green revision; a manual SHA must match it.
// Upstream verification failures occur before the first lock write; the receipt rechecks actual bytes.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { verifyRemote } from "./check-engine-pin.mjs";
import { PinDeferred } from "./engine-revision.mjs";

async function main() {
  const arg = process.argv[2] ?? "";
  if (arg !== "--latest" && !/^[a-f0-9]{40}$/.test(arg)) throw new Error("engine:pin needs a full 40-character sha or --latest");
  const lockPath = new URL("../engine.lock.json", import.meta.url);
  const original = readFileSync(lockPath);
  const lock = JSON.parse(original.toString("utf8"));
  if (lock?.repository !== "shycodelix/avante" || typeof lock.revision !== "string" || !/^[a-f0-9]{40}$/.test(lock.revision)) {
    throw new Error("engine.lock.json must name shycodelix/avante and pin a full commit SHA");
  }
  const { revision, green } = await verifyRemote(arg === "--latest" ? undefined : arg, { release: true, previous: lock.revision, label: "Candidate revision" });
  if (!readFileSync(lockPath).equals(original)) throw new PinDeferred("Engine pin deferred: consumer lock changed during verification.");
  if (process.argv.includes("--dry-run")) return console.log(`dry run: engine.lock.json still pins ${lock.revision}`);
  const verified = lock.revision === revision ? original : Buffer.from(`${JSON.stringify({ ...lock, revision }, null, 2)}\n`);
  if (lock.revision !== revision) {
    writeFileSync(lockPath, verified);
    console.log(`engine.lock.json: ${lock.revision} -> ${revision}`);
  } else {
    console.log(`engine.lock.json already pins ${revision}`);
  }
  if (!readFileSync(lockPath).equals(verified)) throw new PinDeferred("Engine pin deferred: consumer lock changed before emitting proof.");
  if (process.env.GITHUB_OUTPUT) {
    const lockSha256 = createHash("sha256").update(verified).digest("hex");
    appendFileSync(process.env.GITHUB_OUTPUT, `revision=${revision}\nrun_url=${green.html_url ?? ""}\nrun_started_at=${green.run_started_at ?? ""}\nlock_sha256=${lockSha256}\n`);
  }
}

try { await main(); }
catch (error) { console.error(error.message); process.exitCode = error instanceof PinDeferred ? 75 : 1; }
