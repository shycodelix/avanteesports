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
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(root, "scripts", "check-engine-pin.mjs");
const PIN = path.join(root, "scripts", "pin-engine.mjs");
const REVISION = path.join(root, "scripts", "engine-revision.mjs");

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
  // The checker asks the engine's run list which revision is green; that module
  // is copied too, so the fixture has the same imports the real checkout does.
  copyFileSync(REVISION, path.join(consumer, "scripts", "engine-revision.mjs"));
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

function run(f, args, script = "check-engine-pin.mjs", extra = {}) {
  // Replace transports outside production code. Explicit user-supplied fixture
  // overrides and branch-only diagnostics are tested separately.
  let env = { ...process.env, AVANTE_ENGINE_URL: f.url, ...extra };
  if (!args.includes("--branch-only") && !("AVANTE_ENGINE_URL" in extra)) {
    const mocked = extra.AVANTE_ENGINE_RUNS
      ? installHttpFixture(f, `return Response.json(${readFileSync(extra.AVANTE_ENGINE_RUNS, "utf8")});`).env
      : extra.NODE_OPTIONS ? extra : installHttpFixture(f, "return Response.json({ workflow_runs: [] });").env;
    env = {
      ...process.env, ...extra, ...mocked, AVANTE_ENGINE_URL: "", AVANTE_ENGINE_RUNS: "",
      GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.${f.url}.insteadOf`,
      GIT_CONFIG_VALUE_0: "https://github.com/shycodelix/avante",
    };
  }
  return spawnSync(process.execPath, [path.join("scripts", script), ...args], {
    cwd: f.consumer, encoding: "utf8", env,
  });
}

/**
 * A workflow listing as the engine's API answers with it, written to a file the
 * checker reads instead of the network. `green` is the sha of the run that
 * passed; a run on a side branch is included to prove `chooseRun` filters it.
 */
function listing(f, green) {
  const file = path.join(f.dir, "runs.json");
  writeFileSync(
    file,
    JSON.stringify({
      workflow_runs: [
        { head_branch: "master", status: "completed", conclusion: "success", head_sha: green, run_number: 342 },
        { head_branch: "side", status: "completed", conclusion: "success", head_sha: f.onSide, run_number: 343 },
      ],
    }),
  );
  return file;
}

test("the tip of master passes an explicitly unverified branch-only diagnostic", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote", "--branch-only", "--sha", f.tip]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /at the head of origin\/master/);
    assert.match(result.stdout, /upstream CI not checked/i);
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

test("a pin behind the tip passes when it is the newest revision whose engine suite passed", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, ["--remote", "--sha", f.behind], "check-engine-pin.mjs", {
      AVANTE_ENGINE_RUNS: listing(f, f.behind),
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /is 1 commit behind the tip of origin\/master/);
    assert.match(result.stdout, /newest revision whose `Avante Engine` run passed, \[#342\]/);
  } finally {
    f.cleanup();
  }
});

test("a pin past the engine's drift limit fails even when its run passed", () => {
  // The engine's own sync refuses a consumer more than 25 commits behind, so a
  // green revision 26 back is not an acceptable pin. This fixture is 1 back, so
  // the limit is checked with the longer ladder built here.
  const f = fixture(INVENTED);
  try {
    const seed = path.join(f.dir, "seed");
    let head = f.tip;
    for (let i = 0; i < 26; i += 1) {
      writeFileSync(path.join(seed, `step-${i}.txt`), `${i}\n`);
      git(seed, "add", ".");
      git(seed, "commit", "-qm", `step ${i}`);
      head = git(seed, "rev-parse", "HEAD");
    }
    git(seed, "push", "-q", "origin", "HEAD:master");
    const result = run(f, ["--remote", "--sha", f.behind], "check-engine-pin.mjs", {
      AVANTE_ENGINE_RUNS: listing(f, f.behind),
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /refuses a consumer more than 25 commits behind/);
  } finally {
    f.cleanup();
  }
});

test("a pin behind the tip fails when a newer revision passed instead", () => {
  const f = fixture(INVENTED);
  try {
    // The green run is at the tip, so a pin one commit back is still a lie.
    const result = run(f, ["--remote", "--sha", f.behind], "check-engine-pin.mjs", {
      AVANTE_ENGINE_RUNS: listing(f, f.tip),
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /is 1 commit behind the tip of origin\/master/);
    assert.match(result.stderr, /not the newest revision whose `Avante Engine` run passed/);
  } finally {
    f.cleanup();
  }
});

test("a side-branch run does not make a behind pin green", () => {
  const f = fixture(INVENTED);
  try {
    // Only the side-branch run exists, so there is no green revision to match.
    const file = path.join(f.dir, "runs.json");
    writeFileSync(
      file,
      JSON.stringify({
        workflow_runs: [
          { head_branch: "side", status: "completed", conclusion: "success", head_sha: f.behind, run_number: 7 },
        ],
      }),
    );
    const result = run(f, ["--remote", "--sha", f.behind], "check-engine-pin.mjs", { AVANTE_ENGINE_RUNS: file });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /none found/);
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
    const offMaster = run(f, [f.onSide], "pin-engine.mjs", { AVANTE_ENGINE_RUNS: listing(f, f.tip) });
    assert.equal(offMaster.status, 1, "a pin off master must fail");
    assert.equal(f.lock(), INVENTED, "the previous revision has to come back");

    const stale = run(f, [f.behind], "pin-engine.mjs", { AVANTE_ENGINE_RUNS: listing(f, f.tip) });
    assert.equal(stale.status, 1, "a pin behind the tip must fail");
    assert.equal(f.lock(), INVENTED, "the previous revision has to come back");

    const accepted = run(f, [f.tip], "pin-engine.mjs", { AVANTE_ENGINE_RUNS: listing(f, f.tip) });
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

/**
 * A child process whose global fetch always answers 403 rate limit. The checker
 * itself calls newestGreen, so this fakes the GitHub run-list answer without a
 * network call. Git fetch is not affected: the git config below maps the real
 * engine URL onto the fixture remote, so the checker takes the normal remote
 * path instead of the fixture's no-API shortcut.
 */
function runWithRateLimit403(f, args) {
  const hook = path.join(f.dir, "fetch-403.mjs");
  writeFileSync(
    hook,
    'globalThis.fetch = async () => new Response(JSON.stringify({ message: "API rate limit exceeded" }), { status: 403, headers: { "content-type": "application/json", "retry-after": "0.01" } });\n',
  );
  const env = {
    ...process.env,
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.${f.url}.insteadOf`,
    GIT_CONFIG_VALUE_0: "https://github.com/shycodelix/avante",
  };
  delete env.AVANTE_ENGINE_URL;
  delete env.AVANTE_ENGINE_RUNS;
  return spawnSync(process.execPath, ["--import", pathToFileURL(hook).href, path.join("scripts", "check-engine-pin.mjs"), ...args], {
    cwd: f.consumer,
    encoding: "utf8",
    env,
  });
}

// R-543 intended to distinguish throttling from real drift. A relationship
// alone does not prove successful CI; the strict release check must defer.
test("R442: R-543 unavailable listing is deferred, not a green release", () => {
  const f = fixture(INVENTED);
  try {
    const result = runWithRateLimit403(f, ["--remote", "--sha", f.behind]);
    assert.equal(result.status, 75, result.stderr);
    assert.match(result.stderr, /defer/i);
    assert.doesNotMatch(result.stdout, /run list read|newest revision whose/);
    assert.doesNotMatch(result.stderr, /not the newest|none found/);
  } finally {
    f.cleanup();
  }
});

test("R-543 rate-limited run list still fails a pin past the 25-commit drift limit", () => {
  const f = fixture(INVENTED);
  try {
    const seed = path.join(f.dir, "seed");
    for (let i = 0; i < 26; i += 1) {
      writeFileSync(path.join(seed, `rate-limit-step-${i}.txt`), `${i}\n`);
      git(seed, "add", ".");
      git(seed, "commit", "-qm", `rate limit drift ${i}`);
    }
    git(seed, "push", "-q", "origin", "HEAD:master");
    const result = runWithRateLimit403(f, ["--remote", "--sha", f.behind]);
    assert.equal(result.status, 1, "a pin past the drift limit must fail even when the run list is rate-limited");
    assert.match(result.stderr, /refuses a consumer more than 25 commits behind/);
  } finally {
    f.cleanup();
  }
});

test("engine:pin --dry-run checks a candidate and leaves the lock alone", () => {
  const f = fixture(INVENTED);
  try {
    const result = run(f, [f.tip, "--dry-run"], "pin-engine.mjs", { AVANTE_ENGINE_RUNS: listing(f, f.tip) });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(f.lock(), INVENTED, "a dry run must not write the lock");
    assert.match(result.stdout, /dry run: engine\.lock\.json still pins/);
  } finally {
    f.cleanup();
  }
});

function installHttpFixture(f, expression) {
  const file = path.join(f.dir, "http.mjs");
  const count = path.join(f.dir, "calls");
  writeFileSync(file, `import { appendFileSync } from 'node:fs'; import {execFileSync} from 'node:child_process';
    globalThis.setTimeout = (cb) => cb();
    globalThis.fetch = async (url) => { if (url !== "https://api.github.com/repos/shycodelix/avante/actions/workflows/engine.yml/runs?branch=master&status=success&per_page=10") throw new Error("wrong API: "+url); appendFileSync(${JSON.stringify(count)}, '1'); ${expression} };`);
  return { env: { NODE_OPTIONS: `--import=${file}`, AVANTE_ENGINE_RUNS: "" }, count: () => readFileSync(count, "utf8") };
}

test("manual release rejects an unverified tip even when already pinned", (t) => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const env = { AVANTE_ENGINE_RUNS: listing(f, f.behind) };
  const lock = path.join(f.consumer, "engine.lock.json");
  for (const current of [INVENTED, f.tip]) {
    const before = JSON.stringify({ repository: "shycodelix/avante", revision: current });
    writeFileSync(lock, before);
    const r = run(f, [f.tip], "pin-engine.mjs", env);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /not the newest revision whose .*run passed/);
    assert.equal(readFileSync(lock, "utf8"), before);
  }
});

test("a deferred run lookup leaves even a non-formatted consumer lock byte-identical", (t) => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const lock = path.join(f.consumer, "engine.lock.json");
  const original = JSON.stringify({ repository: "shycodelix/avante", revision: INVENTED });
  writeFileSync(lock, original);
  const http = installHttpFixture(f, 'return new Response("quota", { status: 429, headers: {"retry-after":"60"} });');
  const r = run(f, [f.tip], "pin-engine.mjs", http.env);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /defer/i);
  assert.doesNotMatch(r.stderr, /not the newest|none found/i);
  assert.equal(http.count(), "1");
  assert.equal(readFileSync(lock, "utf8"), original);
});

test("scheduled release asks once and accepts a successful ancestor", (t) => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const runs = readFileSync(listing(f, f.behind), "utf8");
  const http = installHttpFixture(f, `return Response.json(${runs});`);
  const r = run(f, ["--latest"], "pin-engine.mjs", http.env);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(http.count(), "1");
  assert.match(r.stdout, /#342/);
  assert.equal(f.lock(), f.behind);
});

test("a master ref that moves while reading green evidence cannot authorize a release", (t) => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const runs = readFileSync(listing(f, f.tip), "utf8");
  const remote = path.join(f.dir, "remote.git");
  const http = installHttpFixture(f, `execFileSync('git',['-C',${JSON.stringify(remote)},'update-ref','refs/heads/master','${f.onSide}','${f.tip}']); return Response.json(${runs});`);
  const r = run(f, [f.tip], "pin-engine.mjs", http.env);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /master changed|not on origin\/master/);
  assert.equal(http.count(), "1");
  assert.equal(f.lock(), INVENTED);
});

test("a fixture remote and invented successful run cannot authorize a public release lock", (t) => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const lock = path.join(f.consumer, "engine.lock.json");
  const original = readFileSync(lock, "utf8");
  for (const overrides of [
    { AVANTE_ENGINE_URL: f.url, AVANTE_ENGINE_RUNS: listing(f, f.tip) },
    { AVANTE_ENGINE_URL: f.url, AVANTE_ENGINE_RUNS: "" },
    { AVANTE_ENGINE_URL: "", AVANTE_ENGINE_RUNS: listing(f, f.tip) },
  ]) {
    const r = run(f, [f.tip], "pin-engine.mjs", overrides);
    assert.notEqual(r.status, 0, "private fixture data must not attest a release for shycodelix/avante");
    assert.match(r.stderr, /fixture overrides.*not allowed/i);
    assert.equal(readFileSync(lock, "utf8"), original);
  }
});

test("workflow refuses a changed checkout lock that differs from the resolved SHA before committing", (t) => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const workflow = readFileSync(path.join(root, ".github/workflows/engine-pin.yml"), "utf8");
  const script = workflow.split("      - name: Commit the pin\n")[1].split("        run: |\n")[1].split("\n      - name:")[0];
  git(f.consumer, "init", "--quiet");
  git(f.consumer, "config", "user.name", "pin test");
  git(f.consumer, "config", "user.email", "pin@example.com");
  git(f.consumer, "add", "engine.lock.json");
  git(f.consumer, "commit", "-qm", "fixture lock");
  const head = git(f.consumer, "rev-parse", "HEAD");
  const lockPath = path.join(f.consumer, "engine.lock.json");
  writeFileSync(lockPath, JSON.stringify({ repository: "shycodelix/avante", revision: f.behind }));
  // No remote is configured: even the RED case can't push outside the fixture.
  const r = spawnSync("bash", ["-eu", "-c", script], { cwd: f.consumer, encoding: "utf8", env: { ...process.env, REV: f.tip } });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /did not land/);
  assert.equal(git(f.consumer, "rev-parse", "HEAD"), head);
});

// R442 integration regressions: actual entry scripts, real local Git transport,
// synthetic HTTP only; a fake cannot provide public release evidence.
test("R442 strict remote at tip must read the run list even when an ancestor is green", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const http = installHttpFixture(f, `return Response.json(${readFileSync(listing(f, f.behind), "utf8")});`);
  const r = run(f, ["--remote", "--sha", f.tip], "check-engine-pin.mjs", http.env);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /not the newest revision whose .*run passed/);
  assert.equal(http.count(), "1");
});
test("R442 strict remote tip reads one exact green run, not branch-only evidence", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const http = installHttpFixture(f, `return Response.json(${readFileSync(listing(f, f.tip), "utf8")});`);
  const r = run(f, ["--remote", "--sha", f.tip], "check-engine-pin.mjs", http.env);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(http.count(), "1");
  assert.match(r.stdout, /run list read/);
  assert.doesNotMatch(r.stdout, /upstream CI not checked/);
});
test("R442 strict remote refuses a fixture origin or fixture listing", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const r = run(f, ["--remote", "--sha", f.tip], "check-engine-pin.mjs", { AVANTE_ENGINE_URL: f.url, AVANTE_ENGINE_RUNS: listing(f, f.tip) });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /fixture|diagnostic/i);
  const diag = run(f, ["--remote", "--branch-only", "--sha", f.tip], "check-engine-pin.mjs", { AVANTE_ENGINE_URL: f.url, AVANTE_ENGINE_RUNS: listing(f, f.tip) });
  assert.equal(diag.status, 0, diag.stderr);
  assert.match(diag.stdout, /branch-only.*upstream CI not checked/i);
  assert.doesNotMatch(diag.stdout, /newest revision whose|run list read/);
});
test("R442 strict remote rejects a caller checkout; explicit diagnostic rejects a deleted master", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const source = path.join(f.dir, "snapshot");
  execFileSync("git", ["clone", "-q", f.url, source], { stdio: "ignore" });
  const r = run(f, ["--remote", "--sha", f.tip, source], "check-engine-pin.mjs", { AVANTE_ENGINE_URL: f.url, AVANTE_ENGINE_RUNS: listing(f, f.tip) });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /fixture|checkout|diagnostic/i);
  const good = run(f, ["--remote", "--branch-only", "--sha", f.tip, source]);
  assert.equal(good.status, 0, good.stderr);
  git(path.join(f.dir, "remote.git"), "update-ref", "-d", "refs/heads/master");
  const gone = run(f, ["--remote", "--branch-only", "--sha", f.tip, source]);
  assert.notEqual(gone.status, 0);
  assert.match(gone.stderr, /master branch|master.*(changed|unavailable)/i);
});
test("R442 strict checker cannot attest an old ref after HTTP lookup moves master", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const remote = path.join(f.dir, "remote.git");
  const runs = readFileSync(listing(f, f.behind), "utf8");
  const http = installHttpFixture(f, `execFileSync('git',['-C',${JSON.stringify(remote)},'update-ref','refs/heads/master','${f.onSide}','${f.tip}']); return Response.json(${runs});`);
  const r = run(f, ["--remote", "--sha", f.behind], "check-engine-pin.mjs", http.env);
  assert.equal(r.status, 75, r.stderr);
  assert.match(r.stderr, /master changed/i);
  assert.equal(http.count(), "1");
});
test("R442 strict lookup unavailable (rate, offline, body) never succeeds or writes a lock", t => {
  for (const expression of [
    'return new Response("slow", {status:429,headers:{"retry-after":"60"}});',
    'throw new Error("offline");',
    'return {text: async () => { throw new Error("body offline"); }};',
  ]) {
    const f = fixture(INVENTED); t.after(f.cleanup);
    const lock = path.join(f.consumer, "engine.lock.json");
    const original = readFileSync(lock, "utf8");
    const http = installHttpFixture(f, expression);
    const r = run(f, ["--remote", "--sha", f.behind], "check-engine-pin.mjs", http.env);
    assert.equal(r.status, 75, r.stderr);
    assert.match(r.stderr, /defer/i);
    assert.doesNotMatch(r.stdout, /run list read|newest revision whose/);
    assert.equal(http.count(), "1");
    const w = run(f, ["--latest"], "pin-engine.mjs", http.env);
    assert.equal(w.status, 75, w.stderr);
    assert.equal(http.count(), "11");
    assert.equal(readFileSync(lock, "utf8"), original);
  }
});
test("R442 manual and scheduled release must not roll back an existing on-master pin", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const lock = path.join(f.consumer, "engine.lock.json");
  const before = JSON.stringify({repository:"shycodelix/avante",revision:f.tip});
  for (const arg of ["--latest", f.behind]) {
    writeFileSync(lock, before);
    const r = run(f, [arg], "pin-engine.mjs", { AVANTE_ENGINE_RUNS: listing(f, f.behind) });
    assert.equal(r.status, 75, r.stderr);
    assert.match(r.stderr, /backward|rollback|roll back/i);
    assert.equal(readFileSync(lock, "utf8"), before);
  }
});
test("R442 malformed SHA array is not proof or a valid lock", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const lock = path.join(f.consumer, "engine.lock.json");
  const before = readFileSync(lock, "utf8");
  const http = installHttpFixture(f, `return Response.json({workflow_runs:[{head_branch:"master",status:"completed",conclusion:"success",head_sha:[${JSON.stringify(f.tip)}]}]});`);
  const r = run(f, ["--latest"], "pin-engine.mjs", http.env);
  assert.notEqual(r.status, 0);
  assert.equal(readFileSync(lock, "utf8"), before);
  const bad = JSON.stringify({ repository: "shycodelix/avante", revision: [f.tip] });
  writeFileSync(lock, bad);
  const shape = run(f, [], "check-engine-pin.mjs");
  assert.notEqual(shape.status, 0);
  assert.equal(readFileSync(lock, "utf8"), bad);
});
test("R442 exact no-op verifies once and returns verified lock bytes digest", t => {
  const f = fixture(INVENTED); t.after(f.cleanup);
  const lock = path.join(f.consumer, "engine.lock.json");
  const before = JSON.stringify({repository:"shycodelix/avante",revision:f.tip});
  writeFileSync(lock,before);
  const output=path.join(f.dir,"output");
  const http=installHttpFixture(f,`return Response.json(${readFileSync(listing(f,f.tip),"utf8")});`);
  const r=run(f,[f.tip],"pin-engine.mjs",{...http.env,GITHUB_OUTPUT:output});
  assert.equal(r.status,0,r.stderr);
  assert.equal(http.count(),"1");
  assert.equal(readFileSync(lock,"utf8"),before);
  assert.match(readFileSync(output,"utf8"),new RegExp("lock_sha256="+createHash("sha256").update(before).digest("hex")));
});
test("R442 workflow refuses a wrong repository or changed lock bytes before staging", t => {
  const f=fixture(INVENTED); t.after(f.cleanup);
  const workflow=readFileSync(path.join(root,".github/workflows/engine-pin.yml"),"utf8");
  const script=workflow.split("      - name: Commit the pin\n")[1].split("        run: |\n")[1].split("\n      - name:")[0];
  git(f.consumer,"init","--quiet");
  git(f.consumer,"config","user.name","pin test");
  git(f.consumer,"config","user.email","pin@example.com");
  git(f.consumer,"add","engine.lock.json");
  git(f.consumer,"commit","-qm","fixture lock");
  const before=git(f.consumer,"rev-parse","HEAD");
  const lock=path.join(f.consumer,"engine.lock.json");
  const correct=JSON.stringify({repository:"shycodelix/avante",revision:f.tip});
  const wrong=JSON.stringify({repository:"wrong/repository",revision:f.tip});
  for(const [data,digest] of [[wrong,createHash("sha256").update(wrong).digest("hex")],[correct+"\n",createHash("sha256").update(correct).digest("hex")]]) {
    writeFileSync(lock,data);
    const r=spawnSync("bash",["-eu","-c",script],{cwd:f.consumer,encoding:"utf8",env:{...process.env,REV:f.tip,LOCK_SHA256:digest}});
    assert.equal(r.status,1,r.stderr);
    assert.equal(git(f.consumer,"rev-parse","HEAD"),before);
    assert.equal(git(f.consumer,"diff","--cached","--name-only"),"");
  }
});

test("R442 standalone resolver refuses fixture-derived public output", t => {
  const f=fixture(INVENTED); t.after(f.cleanup);
  const output=path.join(f.dir,"output");
  const summary=path.join(f.dir,"summary");
  const r=run(f,["--json"],"engine-revision.mjs",{AVANTE_ENGINE_URL:"",AVANTE_ENGINE_RUNS:listing(f,f.tip),GITHUB_OUTPUT:output,GITHUB_STEP_SUMMARY:summary});
  assert.notEqual(r.status,0);
  assert.match(r.stderr,/fixture/i);
  assert.equal(existsSync(output),false);
  assert.equal(existsSync(summary),false);
  assert.doesNotMatch(r.stdout,/head_sha|revision/);
});
test("R442 workflow accepts exact verified canonical bytes for both pin change and no-op", t => {
  const f=fixture(INVENTED); t.after(f.cleanup);
  const workflow=readFileSync(path.join(root,".github/workflows/engine-pin.yml"),"utf8");
  const script=workflow.split("      - name: Commit the pin\n")[1].split("        run: |\n")[1].split("\n      - name:")[0];
  const remote=path.join(f.dir,"local-consumer.git");
  git(f.dir,"init","--quiet","--bare",remote);
  git(f.consumer,"init","--quiet");
  git(f.consumer,"config","user.name","pin test"); git(f.consumer,"config","user.email","pin@example.com");
  git(f.consumer,"add","engine.lock.json"); git(f.consumer,"commit","-qm","fixture lock");
  git(f.consumer,"remote","add","origin",remote);
  git(f.consumer,"push","-q","--set-upstream","origin","HEAD");
  const lock=path.join(f.consumer,"engine.lock.json");
  const bytes=JSON.stringify({repository:"shycodelix/avante",revision:f.tip});
  writeFileSync(lock,bytes);
  const env={...process.env,REV:f.tip,LOCK_SHA256:createHash("sha256").update(bytes).digest("hex")};
  const result=spawnSync("bash",["-eu","-c",script],{cwd:f.consumer,encoding:"utf8",env});
  assert.equal(result.status,0,result.stderr);
  const commit=git(f.consumer,"rev-parse","HEAD");
  assert.equal(git(f.consumer,"show","HEAD:engine.lock.json"),bytes);
  const noop=spawnSync("bash",["-eu","-c",script],{cwd:f.consumer,encoding:"utf8",env});
  assert.equal(noop.status,0,noop.stderr);
  assert.equal(git(f.consumer,"rev-parse","HEAD"),commit);
  assert.match(noop.stdout,/nothing to commit/);
});
test("R442 unchanged lock receipt hashes original raw bytes", t => {
  const f=fixture(INVENTED); t.after(f.cleanup);
  const lock=path.join(f.consumer,"engine.lock.json");
  const raw=Buffer.concat([Buffer.from(JSON.stringify({repository:"shycodelix/avante",revision:f.tip}).slice(0,-1)+',"note":"'),Buffer.from([0xff]),Buffer.from('"}')]);
  writeFileSync(lock,raw);
  const output=path.join(f.dir,"output");
  const http=installHttpFixture(f,`return Response.json(${readFileSync(listing(f,f.tip),"utf8")});`);
  const r=run(f,[f.tip],"pin-engine.mjs",{...http.env,GITHUB_OUTPUT:output});
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(readFileSync(lock),raw);
  assert.match(readFileSync(output,"utf8"),new RegExp("lock_sha256="+createHash("sha256").update(raw).digest("hex")));
});

function stagedWorkflowFixture(t, unrelated) {
  const f=fixture(INVENTED); t.after(f.cleanup);
  const workflow=readFileSync(path.join(root,".github/workflows/engine-pin.yml"),"utf8");
  const script=workflow.split("      - name: Commit the pin\n")[1].split("        run: |\n")[1].split("\n      - name:")[0];
  git(f.consumer,"init","--quiet");
  git(f.consumer,"config","user.name","pin test");git(f.consumer,"config","user.email","pin@example.com");
  git(f.consumer,"add","engine.lock.json");git(f.consumer,"commit","-qm","fixture lock");
  const before=git(f.consumer,"rev-parse","HEAD");
  const bytes=JSON.stringify({repository:"shycodelix/avante",revision:f.tip});
  writeFileSync(path.join(f.consumer,"engine.lock.json"),bytes);
  git(f.consumer,"add","engine.lock.json");
  if (unrelated) {
    writeFileSync(path.join(f.consumer,"unrelated.txt"),"untouched staged work");
    git(f.consumer,"add","unrelated.txt");
  }
  // Preserve real Git operations except push. No live or fixture remote is
  // configured; the wrapper only records whether the workflow attempted it.
  const bin=path.join(f.dir,"bin");mkdirSync(bin);
  const marker=path.join(f.dir,"push-attempt");
  const realGit=execFileSync("which",["git"],{encoding:"utf8"}).trim();
  writeFileSync(path.join(bin,"git"),`#!/bin/sh\nif [ "$1" = "push" ]; then touch "${marker}"; exit 0; fi\nexec "${realGit}" "$@"\n`,{mode:0o755});
  const result=spawnSync("bash",["-eu","-c",script],{cwd:f.consumer,encoding:"utf8",env:{...process.env,PATH:bin+path.delimiter+process.env.PATH,REV:f.tip,LOCK_SHA256:createHash("sha256").update(bytes).digest("hex")}});
  return {f,before,bytes,marker,result};
}
test("R442 pre-staged verified lock is compared with HEAD and committed", t => {
  const {f,before,bytes,marker,result}=stagedWorkflowFixture(t,false);
  assert.equal(result.status,0,result.stderr);
  assert.notEqual(git(f.consumer,"rev-parse","HEAD"),before);
  assert.equal(git(f.consumer,"show","HEAD:engine.lock.json"),bytes);
  assert.equal(git(f.consumer,"diff-tree","--no-commit-id","--name-only","-r","HEAD"),"engine.lock.json");
  assert.equal(existsSync(marker),true);
});
test("R442 refuses unrelated staged paths before a verified lock commit", t => {
  const {f,before,marker,result}=stagedWorkflowFixture(t,true);
  assert.equal(result.status,1,result.stderr);
  assert.match(result.stdout,/unrelated staged/i);
  assert.equal(git(f.consumer,"rev-parse","HEAD"),before);
  assert.equal(git(f.consumer,"diff","--cached","--name-only"),"engine.lock.json\nunrelated.txt");
  assert.equal(existsSync(marker),false);
});
