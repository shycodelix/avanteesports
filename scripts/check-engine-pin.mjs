#!/usr/bin/env node

/*
 * A pin is a claim about a commit, not a forty-character string, so this checks
 * the claim. Three ways in, for three situations:
 *
 *   node scripts/check-engine-pin.mjs                    the lock's shape only
 *   node scripts/check-engine-pin.mjs .engine-source     a checkout sitting at
 *                                                        the pin
 *   node scripts/check-engine-pin.mjs --remote [dir]     no checkout at all:
 *                                                        fetch origin/master
 *                                                        and check ancestry
 *                                                        there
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

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(await readFile(path.join(root, "engine.lock.json"), "utf8"));

if (lock.repository !== "shycodelix/avante" || !/^[a-f0-9]{40}$/.test(lock.revision)) {
  console.error("engine.lock.json must name shycodelix/avante and pin a full commit SHA");
  process.exit(1);
}

const engineUrl = `https://github.com/${lock.repository}`;
const args = process.argv.slice(2);
const remoteMode = args.includes("--remote");
const source = args.find((arg) => !arg.startsWith("--"));

/** Run git against `checkout`, returning stdout and throwing on failure. */
function git(checkout, ...argv) {
  return execFileSync("git", ["-C", checkout, ...argv], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function onOriginMaster(checkout) {
  try {
    git(checkout, "merge-base", "--is-ancestor", lock.revision, "origin/master");
    return true;
  } catch {
    return false;
  }
}

function hasCommit(checkout) {
  try {
    git(checkout, "cat-file", "-e", `${lock.revision}^{commit}`);
    return true;
  } catch {
    return false;
  }
}

/** Fetch `origin/master` into an existing repository, or fail with the reason. */
function fetchOriginMaster(checkout) {
  const attempts = [
    ["fetch", "--quiet", "origin", "master:refs/remotes/origin/master"],
    ["fetch", "--quiet", "--prune", "origin", "+refs/heads/master:refs/remotes/origin/master"],
  ];
  const fetched = attempts.some((argv) => {
    try {
      git(checkout, ...argv);
      return true;
    } catch {
      return false;
    }
  });
  if (!fetched) {
    console.error(`could not fetch origin/master from ${engineUrl}`);
    process.exit(1);
  }
}

if (remoteMode) {
  const temporary = !source;
  const checkout = source ? path.resolve(root, source) : mkdtempSync(path.join(os.tmpdir(), "avante-pin-"));
  try {
    if (temporary) {
      execFileSync("git", ["init", "--quiet", checkout], { stdio: "ignore" });
      git(checkout, "remote", "add", "origin", engineUrl);
    }
    fetchOriginMaster(checkout);

    // Two separate failures, because they need different fixes: a sha the
    // remote has never served is a typo or an unpushed commit, while a sha on a
    // side branch is a pin that will pass here and vanish on the next rebase.
    if (!hasCommit(checkout)) {
      console.error(`Pinned revision ${lock.revision} is not in ${engineUrl} at all`);
      process.exit(1);
    }
    if (!onOriginMaster(checkout)) {
      console.error(`Pinned revision ${lock.revision} is not on origin/master of ${engineUrl}`);
      process.exit(1);
    }
  } finally {
    if (temporary) rmSync(checkout, { recursive: true, force: true });
  }

  console.log(`Avante Engine pinned to ${lock.revision} (on origin/master of ${lock.repository})`);
} else if (source) {
  const checkout = path.resolve(root, source);
  let head;
  try {
    head = git(checkout, "rev-parse", "HEAD").trim();
  } catch {
    console.error(`${checkout} is not a git checkout`);
    process.exit(1);
  }
  if (head !== lock.revision) {
    console.error(`Engine checkout is ${head}; expected ${lock.revision}`);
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
  } else if (!onOriginMaster(checkout)) {
    console.error(`Pinned revision ${lock.revision} is not on origin/master of ${checkout}`);
    process.exit(1);
  }

  console.log(`Avante Engine pinned to ${lock.revision}`);
} else {
  console.log(`Avante Engine pinned to ${lock.revision} (shape only; pass --remote to check the branch)`);
}
