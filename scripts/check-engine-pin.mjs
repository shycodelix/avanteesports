#!/usr/bin/env node

/*
 * A pin is a claim about a commit, not a forty-character string, so this checks
 * the claim. Three ways in, for three situations:
 *
 *   node scripts/check-engine-pin.mjs                    the lock's shape only
 *   node scripts/check-engine-pin.mjs .engine-source     a checkout sitting at
 *                                                        the pin
 *   node scripts/check-engine-pin.mjs --remote          verify current master
 *                                                        and its newest green run
 *   node scripts/check-engine-pin.mjs --remote --branch-only [dir]
 *                                                        unverified diagnostic
 *
 * `--sha <rev>` checks a candidate revision instead of the one in the lock, so a
 * pin can be tried before it is written.
 *
 * The checkout mode cannot answer the question it is usually asked. It proves
 * some machine could fetch the sha, says nothing about whether the branch
 * carries it, and needs the pin to be carved into a directory first — so a pin
 * that was rebased away or landed on a side branch passes. `--remote` asks the
 * published branch itself, in a throwaway clone unless a directory is named.
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { newestGreen, PinDeferred } from "./engine-revision.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(await readFile(path.join(root, "engine.lock.json"), "utf8"));

if (lock?.repository !== "shycodelix/avante" || typeof lock.revision !== "string" || !/^[a-f0-9]{40}$/.test(lock.revision)) {
  console.error("engine.lock.json must name shycodelix/avante and pin a full commit SHA");
  process.exit(1);
}


const canonicalUrl = `https://github.com/${lock.repository}`;
const engineUrl = process.env.AVANTE_ENGINE_URL || canonicalUrl;
function validateSha(revision) {
  if (typeof revision !== "string" || !/^[a-f0-9]{40}$/.test(revision)) throw new Error(`--sha must be a full 40-character sha, got ${JSON.stringify(revision)}`);
}

/** Run git against `checkout`, returning stdout and throwing on failure. */
function git(checkout, ...argv) {
  const env = { ...process.env };
  delete env.GITHUB_TOKEN;
  return execFileSync("git", ["-C", checkout, ...argv], {
    encoding: "utf8", env,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function isAncestor(checkout, revision, descendant = "origin/master") {
  try {
    git(checkout, "merge-base", "--is-ancestor", revision, descendant);
    return true;
  } catch {
    return false;
  }
}

function hasCommit(checkout, revision) {
  try {
    git(checkout, "cat-file", "-e", `${revision}^{commit}`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Fetch every branch of the engine into `origin/*`, or fail with the reason.
 *
 * All heads, not just `master`: a pin that lands on a side branch has to be
 * reported as "off master", and a fetch of `master` alone cannot tell that apart
 * from a revision the remote never served. The two readings lead to different
 * fixes, so the fetch has to be able to produce both.
 */
function fetchOriginMaster(checkout, url = engineUrl) {
  const argv = ["fetch", "--quiet", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"];
  const fetched = [0, 1].some(() => {
    try {
      git(checkout, ...argv);
      return true;
    } catch {
      return false;
    }
  });
  if (!fetched) {
    throw new Error(`could not fetch branches from ${url}`);
  }
  try {
    git(checkout, "rev-parse", "--verify", "origin/master");
  } catch {
    throw new Error(`${url} has no master branch to compare against`);
  }
}

/** One fresh ref snapshot and at most one logical run lookup, never a caller-provided receipt. */
export async function verifyRemote(requested, { release = false, source, branchOnly = false, previous, label = "Pinned revision" } = {}) {
  // A checkout controlled by the caller or local listing is useful only as an
  // explicitly unverified diagnostic. Neither can attest public Engine CI.
  if ((release || !branchOnly) && (source || process.env.AVANTE_ENGINE_URL || process.env.AVANTE_ENGINE_RUNS)) {
    throw new Error("Fixture overrides and caller checkouts are not allowed for public Engine release pins; use --branch-only for diagnostics.");
  }
  if (branchOnly && (release || requested === undefined)) throw new Error("A branch-only diagnostic requires an explicit pin and cannot release it.");
  if (requested !== undefined) validateSha(requested);
  if (previous !== undefined) validateSha(previous);
  // With a diagnostic source checkout the user's own origin is authoritative
  // for the diagnostic only; never print potentially credentialed origin URLs.
  const url = branchOnly ? "the diagnostic origin" : canonicalUrl;
  const checkout = source ? path.resolve(root, source) : mkdtempSync(path.join(os.tmpdir(), "avante-pin-"));
  try {
    if (!source) {
      git(checkout, "init", "--quiet");
      git(checkout, "remote", "add", "origin", branchOnly ? engineUrl : canonicalUrl);
    }
    fetchOriginMaster(checkout, url);
    const head = git(checkout, "rev-parse", "origin/master").trim();
    let green;
    const readGreen = () => newestGreen((process.env.GITHUB_TOKEN || "").trim(), { allowFixture: false });
    if (requested === undefined) green = await readGreen();
    const revision = requested ?? green?.head_sha;
    if (!revision) throw new Error("No successful Avante Engine run on master; nothing to pin.");
    validateSha(revision);
    if (!hasCommit(checkout, revision)) throw new Error(`${label} ${revision} is not in ${url} at all`);
    if (!isAncestor(checkout, revision)) throw new Error(`${label} ${revision} is not on origin/master of ${url}`);
    const behind = Number(git(checkout, "rev-list", "--count", `${revision}..origin/master`).trim());
    const position = behind
      ? `${label} ${revision} is ${behind} commit${behind === 1 ? "" : "s"} behind the tip of origin/master (${head}) of ${branchOnly ? url : lock.repository}`
      : `${label} ${revision} is at the head of origin/master of ${branchOnly ? url : lock.repository}`;
    if (behind > 25) throw new Error(`${position}; the engine's sync refuses a consumer more than 25 commits behind`);
    if (!branchOnly && requested !== undefined) green = await readGreen();
    if (!branchOnly && green?.head_sha !== revision) {
      throw new Error(`${position}, and it is not the newest revision whose \`Avante Engine\` run passed (${green?.head_sha ?? "none found"})`);
    }
    // A lagged listing must not move an existing reachable pin backwards, even
    // though it can report a passing older commit. Invalid/off-master historical
    // locks are allowed to recover to a verified release.
    if (release && previous && previous !== revision && hasCommit(checkout, previous) &&
        isAncestor(checkout, previous) && !isAncestor(checkout, previous, revision)) {
      throw new PinDeferred("Engine pin deferred: would roll back an existing on-master pin or change its ancestry.");
    }
    // A deleted branch, changed remote ref, or failed live ref read cannot
    // authorize a release or strict CI check on an earlier snapshot.
    let liveHead;
    try {
      liveHead = git(checkout, "ls-remote", "--exit-code", "origin", "refs/heads/master").split(/\s/)[0];
    } catch {
      throw new PinDeferred("Engine pin deferred: live origin/master branch unavailable.");
    }
    if (liveHead !== head) throw new PinDeferred("Engine pin deferred: origin/master changed during verification.");
    console.log(branchOnly
      ? `${position}; branch-only diagnostic, upstream CI not checked`
      : `${position}; it is the newest revision whose \`Avante Engine\` run passed, [#${green.run_number}]; run list read`);
    return { revision, green };
  } finally {
    if (!source) {
      try { rmSync(checkout, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
      catch { /* The runner also disposes of its temporary checkout. */ }
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const shaIndex = args.indexOf("--sha");
  const revision = shaIndex >= 0 ? String(args[shaIndex + 1] ?? "").trim() : lock.revision;
  validateSha(revision);
  const source = args.find((arg, i) => !arg.startsWith("--") && (shaIndex < 0 || i !== shaIndex + 1));
  const label = shaIndex >= 0 ? "Candidate revision" : "Pinned revision";
  if (args.includes("--remote")) {
    await verifyRemote(revision, { source, label, branchOnly: args.includes("--branch-only") });
  } else if (args.includes("--branch-only")) {
    throw new Error("--branch-only requires --remote");
  } else if (source) {
    const checkout = path.resolve(root, source);
    let head;
    try {
      head = git(checkout, "rev-parse", "HEAD").trim();
    } catch {
      console.error(`${checkout} is not a git checkout`);
      process.exit(1);
    }
    if (head !== revision) {
      console.error(`Engine checkout is ${head}; expected ${revision}`);
      process.exit(1);
    }

    // A shallow CI checkout carries no remote-tracking refs, and a skipped
    // reachability check is a pin nobody verified. With the flag the script asks
    // for `origin/master` itself rather than trusting whatever it was given.
    if (args.includes("--fetch")) {
      fetchOriginMaster(checkout);
    }

    const hasRemote = (() => {
      try {
        git(checkout, "rev-parse", "--verify", "origin/master");
        return true;
      } catch {
        return false;
      }
    })();
    if (!hasRemote) {
      console.log("origin/master is not fetched here; reachability not checked");
    } else if (!isAncestor(checkout, revision)) {
      console.error(`${label} ${revision} is not on origin/master of ${checkout}`);
      process.exit(1);
    }

    console.log(`Avante Engine pinned to ${revision} (checkout only; upstream CI not checked)`);
  } else {
    console.log(`Avante Engine pinned to ${revision} (shape only; pass --remote to check the branch)`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { await main(); }
  catch (error) { console.error(error.message); process.exitCode = error instanceof PinDeferred ? 75 : 1; }
}
