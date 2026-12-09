/* ---------------------------------------------------------------------------
   The pin checker is the only thing standing between a side-branch commit and a
   lock that looks current until the next rebase, so its outcomes are tested
   against a real (local) remote rather than a mock: `AVANTE_ENGINE_URL` points
   the script at a bare repository built here.

   Fails to be right in three different ways, which is why they are separate
   cases: a revision the remote has never served, one it serves off `master`,
   and one that is on `master` but behind its tip.
   --------------------------------------------------------------------------- */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(root, "scripts", "check-engine-pin.mjs");
const PIN = path.join(root, "scripts", "pin-engine.mjs");

const INVENTED = "d92a46a3ef7ee4b4b7a4bc7b4b4b4c9d5f4a2b1c";

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

/**
 * A bare remote with two commits on `master` — an older one and the tip — and a
 * third commit only on `side`, plus a consumer directory holding the lock and a
 * copy of the script (the script derives its root from its own location, so the
 * copy is the fixture). `master: false` builds a remote whose only branch is
 * `side`.
 */
function fixture(revision, { master = true } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "avante-pin-"));
  const remote = path.join(dir, "remote.git");
  const seed = path.join(dir, "seed");
  const consumer = path.join(dir, "consumer");

  execFileSync("git", ["init", "--quiet", "--bare", remote], { stdio: "ignore" });
  mkdirSync(seed);
  git(seed, "init", "--quiet");
  git(seed, "config", "user.email", "pin@example.com");
  git(seed, "config", "user.name", "pin test");
  git(seed, "remote", "add", "origin", remote);

  writeFileSync(path.join(seed, "engine.txt"), "first\n");
  git(seed, "add", "engine.txt");
  git(seed, "commit", "-qm", "on master");
  if (master) git(seed, "push", "-q", "origin", "HEAD:master");
  const behind = git(seed, "rev-parse", "HEAD");

  writeFileSync(path.join(seed, "side.txt"), "side\n");
  git(seed, "add", "side.txt");
  git(seed, "commit", "-qm", "on a side branch");
  git(seed, "push", "-q", "origin", "HEAD:side");
  const onSide = git(seed, "rev-parse", "HEAD");

  // A second commit on `master` on top of the first, so the older one is a real
  // ancestor of the tip rather than a revision the branch has left behind.
  if (master) {
    git(seed, "checkout", "-q", "--detach", behind);
    writeFileSync(path.join(seed, "tip.txt"), "tip\n");
    git(seed, "add", "tip.txt");
    git(seed, "commit", "-qm", "tip of master");
    git(seed, "push", "-q", "origin", "HEAD:master");
  }
  const tip = git(seed, "rev-parse", "HEAD");

  mkdirSync(path.join(consumer, "scripts"), { recursive: true });
  copyFileSync(SCRIPT, path.join(consumer, "scripts", "check-engine-pin.mjs"));
  copyFileSync(PIN, path.join(consumer, "scripts", "pin-engine.mjs"));
  writeFileSync(path.join(consumer, "package.json"), '{"name":"pin-fixture"}\n');
  writeFileSync(
    path.join(consumer, "engine.lock.json"),
    `${JSON.stringify({ repository: "shycodelix/avante", revision }, null, 2)}\n`,
  );

  return {
    dir,
    consumer,
    tip,
    behind,
    onSide,
    url: `file://${remote}`,
    lock: () => JSON.parse(readFileSync(path.join(consumer, "engine.lock.json"), "utf8")).revision,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

function run(f, args, script = "check-engine-pin.mjs") {
  return spawnSync(process.execPath, [path.join("scripts", script), ...args], {
    cwd: f.consumer,
    encoding: "utf8",
    env: { ...process.env, AVANTE_ENGINE_URL: f.url },
  });
}

test("the tip of master passes --remote", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote", "--sha", f.tip]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /candidate to [0-9a-f]{40} \(at the head of origin\/master/);
  } finally {
    f.cleanup();
  }
});

test("a revision behind the tip of master fails, and names the distance", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote", "--sha", f.behind]);
    assert.equal(result.status, 1, "a pin behind the tip must not pass");
    assert.match(result.stderr, /is 1 commit behind the tip of origin\/master/);
    assert.match(result.stderr, new RegExp(f.tip), "the message has to name the tip");
  } finally {
    f.cleanup();
  }
});

test("a revision the remote never served fails, and says so", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /is not in .* at all/);
  } finally {
    f.cleanup();
  }
});

test("a revision on a side branch fails even though the remote has it", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote", "--sha", f.onSide]);
    assert.equal(result.status, 1, "a pin off master must not pass");
    assert.match(result.stderr, /is not on origin\/master/);
    assert.doesNotMatch(result.stderr, /at all/, "the commit exists; the branch is the problem");
  } finally {
    f.cleanup();
  }
});

test("--sha refuses a revision that is not a full sha", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote", "--sha", "bed29e2"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /full 40-character sha/);
  } finally {
    f.cleanup();
  }
});

test("engine:pin writes the tip, and reverts a pin that is off master or behind it", () => {
  const f = fixture(INVENTED);
  try {
    const offMaster = run(f, [f.onSide], "pin-engine.mjs");
    assert.equal(offMaster.status, 1, "a pin off master must fail");
    assert.equal(f.lock(), INVENTED, "the previous revision has to come back");

    const stale = run(f, [f.behind], "pin-engine.mjs");
    assert.equal(stale.status, 1, "a pin behind the tip must fail");
    assert.equal(f.lock(), INVENTED, "the previous revision has to come back");

    const accepted = run(f, [f.tip], "pin-engine.mjs");
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.equal(f.lock(), f.tip);
    assert.match(accepted.stdout, new RegExp(`${INVENTED} -> ${f.tip}`));
  } finally {
    f.cleanup();
  }
});

test("--remote fails clearly when the remote has no master branch", () => {
  const f = fixture(INVENTED, { master: false });
  try {
    const result = run(f, ["--remote", "--sha", f.onSide]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /has no master branch to compare against/);
  } finally {
    f.cleanup();
  }
});

test("engine:pin --dry-run checks a candidate and leaves the lock alone", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, [f.tip, "--dry-run"], "pin-engine.mjs");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(f.lock(), INVENTED, "a dry run must not write the lock");
    assert.match(result.stdout, /dry run: engine\.lock\.json still pins/);
  } finally {
    f.cleanup();
  }
});
