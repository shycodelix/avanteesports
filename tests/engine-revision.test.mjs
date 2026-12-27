import assert from "node:assert/strict";
import test from "node:test";

import { chooseRun } from "../scripts/engine-revision.mjs";

/* ---------------------------------------------------------------------------
 * The decision the scheduled pin makes, held to listings instead of the API.
 *
 * The revision a pin moves to is the one thing here that a bad answer makes
 * expensive: it lands in `engine.lock.json`, in the CI checkout and in the
 * deployed build. So every way a listing can hold the wrong run is a case
 * below, and `chooseRun` is pure so they need no network.
 * --------------------------------------------------------------------------- */

const sha = (fill) => String(fill).repeat(40).slice(0, 40);

const run = (overrides = {}) => ({
  head_branch: "master",
  head_sha: sha("a"),
  status: "completed",
  conclusion: "success",
  run_number: 58,
  html_url: "https://github.com/shycodelix/avante/actions/runs/1",
  ...overrides,
});

test("the newest successful run on master is the one that is chosen", () => {
  const chosen = chooseRun({ workflow_runs: [run(), run({ head_sha: sha("b"), run_number: 57 })] });
  assert.equal(chosen.head_sha, sha("a"));
  assert.equal(chosen.run_number, 58);
});

test("a run from a side branch is never chosen, even when the query returned it", () => {
  const chosen = chooseRun({
    workflow_runs: [run({ head_branch: "freebuff/repin" }), run({ head_sha: sha("c") })],
  });
  assert.equal(chosen.head_sha, sha("c"), "the side branch is skipped, not pinned");
});

test("a run that did not finish successfully is never chosen", () => {
  const chosen = chooseRun({
    workflow_runs: [
      run({ conclusion: "failure" }),
      run({ status: "in_progress", conclusion: null }),
      run({ head_sha: sha("d") }),
    ],
  });
  assert.equal(chosen.head_sha, sha("d"));
});

test("a sha that is not a full 40-character revision is never chosen", () => {
  for (const candidate of ["abc1234", "ABC" + sha("e").slice(3), "", null, undefined]) {
    assert.equal(chooseRun({ workflow_runs: [run({ head_sha: candidate })] }), null, `${candidate}`);
  }
});

test("a listing with nothing to pin answers null instead of a revision", () => {
  assert.equal(chooseRun({ workflow_runs: [] }), null);
  assert.equal(chooseRun({}), null);
  assert.equal(chooseRun(null), null);
  assert.equal(chooseRun({ workflow_runs: "not a list" }), null);
});

import { newestGreen } from "../scripts/engine-revision.mjs";

// Exercise the real HTTP decoder and request policy; a virtual clock makes any
// premature request observable without sleeping or touching the public API.
function httpReplay(t, first, body = "rate limit", status = 429) {
  let now = 2_000_000;
  const calls = [];
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "setTimeout", (callback, ms) => { now += ms; callback(); });
  t.mock.method(globalThis, "fetch", async () => {
    calls.push(now);
    return calls.length === 1
      ? new Response(body, { status, headers: first })
      : Response.json({ workflow_runs: [run()] });
  });
  return calls;
}

test("429 Retry-After 60 defers without an early request when outside the 15s budget", async (t) => {
  const calls = httpReplay(t, { "retry-after": "60" });
  await assert.rejects(newestGreen(), /defer/i);
  assert.deepEqual(calls, [2_000_000]);
});

test("403 remaining zero waits until the future reset even without a rate-limit message", async (t) => {
  const calls = httpReplay(t, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "2012" }, "Forbidden", 403);
  assert.equal((await newestGreen()).head_sha, sha("a"));
  assert.deepEqual(calls, [2_000_000, 2_012_000]);
});

test("403 permission failure never retries", async (t) => {
  const calls = httpReplay(t, {}, "Resource not accessible by integration", 403);
  await assert.rejects(newestGreen(), /403/);
  assert.deepEqual(calls, [2_000_000]);
});

test("the later reset is authoritative when Retry-After also exists", async (t) => {
  const calls = httpReplay(t, { "retry-after": "2", "x-ratelimit-remaining": "0", "x-ratelimit-reset": "2010" });
  assert.equal((await newestGreen()).head_sha, sha("a"));
  assert.deepEqual(calls, [2_000_000, 2_010_000]);
});

test("a second 429 ends the job; there is no polling or fallback", async (t) => {
  let now = 2_000_000;
  const calls = [];
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "setTimeout", (cb, ms) => { now += ms; cb(); });
  t.mock.method(globalThis, "fetch", async () => {
    calls.push(now);
    return new Response("slow down", { status: 429, headers: { "Retry-After": "4" } });
  });
  await assert.rejects(newestGreen(), /defer/i);
  assert.deepEqual(calls, [2_000_000, 2_004_000]);
});

test("a public release cannot substitute a local fixture for real HTTP evidence", async (t) => {
  const old = process.env.AVANTE_ENGINE_RUNS;
  process.env.AVANTE_ENGINE_RUNS = "/nonexistent/r442-runs.json";
  t.after(() => { if (old === undefined) delete process.env.AVANTE_ENGINE_RUNS; else process.env.AVANTE_ENGINE_RUNS = old; });
  const calls = httpReplay(t, {}, "Resource not accessible by integration", 403);
  await assert.rejects(newestGreen("", { allowFixture: false }), /403/);
  assert.deepEqual(calls, [2_000_000]);
});

test("R442 non-string run SHA cannot be coerced into successful evidence", () => {
  assert.equal(chooseRun({ workflow_runs: [run({ head_sha: [sha("a")] })] }), null);
});
test("R442 throttle without a usable cooldown defers before waiting or retrying", async (t) => {
  const calls = httpReplay(t, {}, "secondary rate limit");
  await assert.rejects(newestGreen(), /defer/i);
  assert.deepEqual(calls, [2_000_000]);
});
