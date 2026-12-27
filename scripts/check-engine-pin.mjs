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

import { RunListUnavailableError, newestGreen } from "./engine-revision.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(await readFile(path.join(root, "engine.lock.json"), "utf8"));

if (lock.repository !== "shycodelix/avante" || !/^[a-f0-9]{40}$/.test(lock.revision)) {
  console.error("engine.lock.json must name shycodelix/avante and pin a full commit SHA");
  process.exit(1);
}


const engineUrl = process.env.AVANTE_ENGINE_URL || `https://github.com/${lock.repository}`;
const args = process.argv.slice(2);
const remoteMode = args.includes("--remote");
const source = args.find((arg) => !arg.startsWith("--") && !/^[0-9a-f]{7,40}$/.test(arg));
const shaIndex = args.indexOf("--sha");
const candidate = shaIndex >= 0 ? String(args[shaIndex + 1] ?? "").trim() : "";
const revision = candidate || lock.revision;
const label = candidate ? "Candidate revision" : "Pinned revision";

// `--sha` is the only way a revision the lock does not name reaches the checks,
// so its shape is validated here rather than trusting the caller.
if (!/^[a-f0-9]{40}$/.test(revision)) {
  console.error(`--sha must be a full 40-character sha, got ${JSON.stringify(revision)}`);
  process.exit(1);
}

/** Run git against `checkout`, returning stdout and throwing on failure. */
function git(checkout, ...argv) {
  return execFileSync("git", ["-C", checkout, ...argv], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function onOriginMaster(checkout) {
  try {
    git(checkout, "merge-base", "--is-ancestor", revision, "origin/master");
    return true;
  } catch {
    return false;
  }
}

function hasCommit(checkout) {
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
function fetchOriginMaster(checkout) {
  const attempts = [
    ["fetch", "--quiet", "origin", "+refs/heads/*:refs/remotes/origin/*"],
    ["fetch", "--quiet", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"],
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
    console.error(`could not fetch branches from ${engineUrl}`);
    process.exit(1);
  }
  try {
    git(checkout, "rev-parse", "--verify", "origin/master");
  } catch {
    console.error(`${engineUrl} has no master branch to compare against`);
    process.exit(1);
  }
}

if (remoteMode) {
  const temporary = !source;
  const checkout = source ? path.resolve(root, source) : mkdtempSync(path.join(os.tmpdir(), "avante-pin-"));
  let branchHead = "";
  let behind = null;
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
      console.error(`${label} ${revision} is not in ${engineUrl} at all`);
      process.exit(1);
    }
    if (!onOriginMaster(checkout)) {
      console.error(`${label} ${revision} is not on origin/master of ${engineUrl}`);
      process.exit(1);
    }

    // Read inside the checkout: the throwaway clone is gone by the time this
    // prints. The distance to the branch head is what a reader actually wants —
    // a pin that is current says nothing about how far behind the branch it is.
    branchHead = git(checkout, "rev-parse", "origin/master").trim();
    behind = Number(git(checkout, "rev-list", "--count", `${revision}..origin/master`).trim());
  } finally {
    if (temporary) {
      // A git process can still be writing `.git` when the check is done, and
      // rmSync then throws ENOTEMPTY — which failed this gate with a message
      // about a temp directory rather than about a pin. The verdict is already
      // decided at this point; a directory that will not go is not a finding.
      try {
        rmSync(checkout, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch {
        // Left for the runner's own cleanup.
      }
    }
  }

  // Ancestry is not enough: a pin sixty commits behind `master` is still an
  // ancestor, so it would pass above while claiming to be the engine this site
  // builds against. The distance is what names the fix, so it is always printed.
  //
  // The tip is not the only honest revision either. A pin says the engine this
  // site builds against passes its own suite, and the tip can be red — on
  // 13 Dec 2026 the tip 71e03fcc failed the engine's `Test` job while ff75345,
  // 18 commits back, was green. Demanding the tip then made the two claims
  // contradict, and the daily pin run failed every day: it resolved the newest
  // green revision, and this check refused it. So a pin behind the tip is
  // accepted only when it is that newest green revision — the same answer
  // `engine-revision.mjs` gives the pin workflow, so the two cannot disagree.
  //
  // A fixture remote (`AVANTE_ENGINE_URL`) has no runs to consult, so there the
  // older rule stands: behind the tip is behind. A genuine 403/429 rate limit
  // or offline run list is different: the pin is still checked against the
  // branch and the drift limit, and passage is decided by that relationship
  // alone. A readable listing with no passing run, or a passing run for another
  // revision, still fails.
  if (branchHead !== revision) {
    const distance =
      `${label} ${revision} is ${behind} commit${behind === 1 ? "" : "s"} behind the tip of ` +
      `origin/master (${branchHead}) of ${lock.repository}`;

    // A fixture remote has no runs to consult; anything else asks the API.
    if (process.env.AVANTE_ENGINE_URL && !process.env.AVANTE_ENGINE_RUNS) {
      console.error(distance);
      process.exit(1);
    }

    // The engine's own sync refuses a consumer more than 25 commits behind
    // ("pinned … is N commits behind … (limit 25)"), so a green revision older
    // than that is not a pin the engine accepts either. Checked here, where the
    // distance is already known, so the failure arrives before the engine's
    // suite does.
    const DRIFT_LIMIT = 25;
    if (behind > DRIFT_LIMIT) {
      console.error(`${distance}; the engine's sync refuses a consumer more than ${DRIFT_LIMIT} commits behind`);
      process.exit(1);
    }

    let green = null;
    let unavailable = null;
    try {
      green = await newestGreen((process.env.GITHUB_TOKEN || "").trim());
    } catch (error) {
      if (error instanceof RunListUnavailableError || error?.unavailable) {
        unavailable = error;
      } else {
        console.error(`${distance}, and the engine's run list could not be read (${String(error.message).split("\n")[0]})`);
        process.exit(1);
      }
    }
    if (unavailable) {
      console.log(
        `Avante Engine ${candidate ? "candidate" : "pinned"} to ${revision} ` +
          `(${distance}; run list unavailable (${unavailable.reason || "rate-limited or offline"}): newest passing run not read; ` +
          `passage is decided by the pin/commit relationship alone: pin is on origin/master within ${DRIFT_LIMIT} commits)`,
      );
    } else if (!green || green.head_sha !== revision) {
      console.error(
        `${distance}, and it is not the newest revision whose \`Avante Engine\` run passed ` +
          `(${green ? green.head_sha : "none found"})`,
      );
      process.exit(1);
    } else {
      console.log(
        `Avante Engine ${candidate ? "candidate" : "pinned"} to ${revision} ` +
          `(${distance}; it is the newest revision whose \`Avante Engine\` run passed, ` +
          `[#${green.run_number}]; run list read)`,
      );
    }
  } else {
    console.log(
      `Avante Engine ${candidate ? "candidate" : "pinned"} to ${revision} ` +
        `(at the head of origin/master of ${lock.repository})`,
    );
  }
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
  } else if (!onOriginMaster(checkout)) {
    console.error(`${label} ${revision} is not on origin/master of ${checkout}`);
    process.exit(1);
  }

  console.log(`Avante Engine pinned to ${revision}`);
} else {
  console.log(`Avante Engine pinned to ${revision} (shape only; pass --remote to check the branch)`);
}
