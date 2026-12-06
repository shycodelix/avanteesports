#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(await readFile(path.join(root, "engine.lock.json"), "utf8"));

if (lock.repository !== "shycodelix/avante" || !/^[a-f0-9]{40}$/.test(lock.revision)) {
  console.error("engine.lock.json must name shycodelix/avante and pin a full commit SHA");
  process.exit(1);
}

const source = process.argv[2];
if (source) {
  const checkout = path.resolve(root, source);
  const revision = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  if (revision !== lock.revision) {
    console.error(`Engine checkout is ${revision}; expected ${lock.revision}`);
    process.exit(1);
  }

  // A well-formed SHA is not the same thing as a reachable one: a pin to a
  // commit that was never pushed (or was rebased away) builds on the machine
  // that made it and nowhere else. When the engine checkout has an
  // `origin/master`, the pin has to be on it.
  //
  // `--fetch`: a shallow CI checkout carries no remote-tracking refs, and a
  // skipped reachability check is a pin nobody verified. With the flag the
  // script asks for `origin/master` itself (two attempts, because a shallow
  // clone rejects a plain refspec and a full clone rejects `--depth`).
  if (process.argv.includes("--fetch")) {
    const attempts = [
      ["fetch", "--quiet", "origin", "master:refs/remotes/origin/master"],
      ["fetch", "--quiet", "--depth", "1", "origin", "master:refs/remotes/origin/master"],
    ];
    const fetched = attempts.some((args) => {
      try {
        execFileSync("git", ["-C", checkout, ...args], { stdio: "ignore" });
        return true;
      } catch {
        return false;
      }
    });
    if (!fetched) {
      console.error(`--fetch was asked for, but ${checkout} could not fetch origin/master`);
      process.exit(1);
    }
  }

  const hasRemote = (() => {
    try {
      execFileSync("git", ["-C", checkout, "rev-parse", "--verify", "origin/master"], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  })();
  if (!hasRemote) {
    console.log("origin/master is not fetched here; reachability not checked");
  } else {
    try {
      execFileSync("git", ["-C", checkout, "merge-base", "--is-ancestor", lock.revision, "origin/master"], {
        stdio: "ignore",
      });
    } catch {
      console.error(`Pinned revision ${lock.revision} is not on origin/master of ${checkout}`);
      process.exit(1);
    }
  }
}

console.log(`Avante Engine pinned to ${lock.revision}`);
