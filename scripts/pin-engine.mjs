#!/usr/bin/env node
// --latest resolves the newest green revision; a manual SHA must match it.
// All failures, including rate limits, occur before the first lock write.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { verifyRemote } from "./check-engine-pin.mjs";
import { PinDeferred } from "./engine-revision.mjs";

async function main() {
  const arg = process.argv[2] ?? "";
  if (arg !== "--latest" && !/^[a-f0-9]{40}$/.test(arg)) throw new Error("engine:pin needs a full 40-character sha or --latest");
  const lockPath = new URL("../engine.lock.json", import.meta.url);
  const original = readFileSync(lockPath, "utf8");
  const lock = JSON.parse(original);
  const { revision, green } = await verifyRemote(arg === "--latest" ? undefined : arg, { release: true, label: "Candidate revision" });
  if (readFileSync(lockPath, "utf8") !== original) throw new PinDeferred("Engine pin deferred: consumer lock changed during verification.");
  if (process.argv.includes("--dry-run")) return console.log(`dry run: engine.lock.json still pins ${lock.revision}`);
  if (lock.revision !== revision) {
    writeFileSync(lockPath, `${JSON.stringify({ ...lock, revision }, null, 2)}\n`);
    console.log(`engine.lock.json: ${lock.revision} -> ${revision}`);
  } else {
    console.log(`engine.lock.json already pins ${revision}`);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `revision=${revision}\nrun_url=${green.html_url ?? ""}\nrun_started_at=${green.run_started_at ?? ""}\n`);
  }
}

try { await main(); }
catch (error) { console.error(error.message); process.exitCode = error instanceof PinDeferred ? 75 : 1; }
