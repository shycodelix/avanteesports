#!/usr/bin/env node

/*
 * engine-revision — the newest engine revision whose own CI passed on master.
 *
 * A pin is a claim that a revision builds and runs, so the claim may only be
 * made about a commit whose `Avante Engine` workflow already finished
 * successfully on `master`. Reading that from the public API is what lets a
 * scheduled run move this repository's pin without a credential in another
 * repository: a cross-repository dispatch needs a token, a public read does not.
 *
 *   node scripts/engine-revision.mjs          print the revision
 *   node scripts/engine-revision.mjs --json   the run it chose, in full
 *
 * `chooseRun` is the whole decision and it is pure, so `tests/engine-revision`
 * can hold it to a listing without a network call. GITHUB_TOKEN is used when it
 * is present, so a scheduled run is not throttled, and it is optional: the same
 * answer comes from an anonymous read.
 */

import { fileURLToPath } from "node:url";

const API = "https://api.github.com";
const ENGINE = "shycodelix/avante";
const WORKFLOW = "engine.yml";
const BRANCH = "master";

/**
 * The run whose `head_sha` this repository may pin, or null when the listing
 * holds none. `status=success` is the query; the branch, the conclusion and
 * the shape of the sha are read again here, because a re-run, or a run from a
 * side branch the query did not filter out, is not a revision to pin.
 */
export function chooseRun(listing, branch = BRANCH) {
  const runs = Array.isArray(listing?.workflow_runs) ? listing.workflow_runs : [];
  return (
    runs.find(
      (entry) =>
        entry.head_branch === branch &&
        entry.status === "completed" &&
        entry.conclusion === "success" &&
        typeof entry.head_sha === "string" &&
        /^[0-9a-f]{40}$/.test(entry.head_sha),
    ) ?? null
  );
}

/**
 * The newest revision whose `Avante Engine` workflow passed on `master`, or null.
 *
 * `AVANTE_ENGINE_RUNS` names a JSON file holding a workflow listing, so the
 * pin checker can be tested against a listing instead of the network; without
 * it the public API answers.
 */
export async function newestGreen(token = "", { allowFixture = true } = {}) {
  const local = allowFixture && (process.env.AVANTE_ENGINE_RUNS || "").trim();
  const listing = local
    ? JSON.parse((await import("node:fs")).readFileSync(local, "utf8"))
    : await request(
        `/repos/${ENGINE}/actions/workflows/${WORKFLOW}/runs?branch=${BRANCH}&status=success&per_page=10`,
        token,
      );
  return chooseRun(listing);
}

// This is a wait budget, not a cap on a server-mandated cooldown. Never
// shorten a cooldown to fit a job; leave the next scheduled run to try again.
const WAIT_BUDGET_MS = 15_000;
export class PinDeferred extends Error {}

// Unavailable evidence is different from a readable list with no passing
// run. Release checks always defer, never infer CI from Git ancestry alone.
export class RunListUnavailableError extends PinDeferred {
  constructor(reason, message) {
    super(`Engine pin deferred: run list unavailable (${reason}): ${message}`);
    this.name = "RunListUnavailableError";
    this.reason = reason;
    this.unavailable = true;
  }
}

async function request(path, token) {
  const headers = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const start = Date.now();
  async function read(retried) {
    let response, text;
    try {
      response = await fetch(`${API}${path}`, { headers });
      text = await response.text();
    } catch (error) {
      throw new RunListUnavailableError("offline", String(error.message).split("\n")[0]);
    }
    if (response.ok) return JSON.parse(text);
    const retry = response.headers.get("retry-after");
    const exhausted = response.headers.get("x-ratelimit-remaining") === "0";
    const limited = response.status === 429 ||
      (response.status === 403 && (exhausted || retry !== null || /rate limit/i.test(text)));
    if (!limited) throw new Error(`${path} answered ${response.status}: ${text.trim().slice(0, 200)}`);

    // GitHub documents seconds for Retry-After and UTC epoch seconds for reset.
    // With no usable future deadline GitHub asks clients to wait at least 1min.
    const now = Date.now();
    const reset = response.headers.get("x-ratelimit-reset");
    const delay = Math.max(
      /^\d+$/.test(retry ?? "") ? Number(retry) * 1000 : 0,
      exhausted && /^\d+$/.test(reset ?? "") ? Number(reset) * 1000 - now : 0,
    ) || 60_000;
    if (retried || delay > WAIT_BUDGET_MS - (now - start)) {
      throw new RunListUnavailableError("rate-limited", `GitHub ${response.status}; cooldown ${Math.ceil(delay / 1000)}s. No further request this run.`);
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (Date.now() - start > WAIT_BUDGET_MS) throw new RunListUnavailableError("rate-limited", "wait budget elapsed; no further request this run.");
    return read(true); // at most one retry
  }
  return read(false);
}

const isMain = process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  const token = (process.env.GITHUB_TOKEN || "").trim();
  const json = process.argv.includes("--json");

  if (process.env.AVANTE_ENGINE_RUNS) {
    console.error("Fixture listings are not allowed for public Engine run selection.");
    process.exit(1);
  }
  const run = await newestGreen(token, { allowFixture: false });

  if (!run) {
    console.error(`No successful ${WORKFLOW} run on ${BRANCH} of ${ENGINE}; nothing to pin.`);
    process.exit(1);
  }

  if (json) {
    console.log(JSON.stringify({ revision: run.head_sha, run: run.html_url, number: run.run_number }, null, 2));
  } else {
    console.log(run.head_sha);
  }

  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    const { appendFileSync } = await import("node:fs");
    try {
      appendFileSync(
        summary,
        [
          "## Engine revision",
          "",
          `- Revision: \`${run.head_sha}\``,
          `- Engine run: [#${run.run_number}](${run.html_url})`,
          `- Run started: ${run.run_started_at ?? "unknown"}`,
          "",
        ].join("\n"),
      );
    } catch {
      // A missing summary is a missing note, not a missing revision.
    }
  }

  const output = process.env.GITHUB_OUTPUT;
  if (output) {
    const { appendFileSync } = await import("node:fs");
    // The run that justified the pin travels with it, so a later summary can
    // show which green run a revision answers to without re-querying the API.
    appendFileSync(
      output,
      `revision=${run.head_sha}\nrun_url=${run.html_url ?? ""}\nrun_started_at=${run.run_started_at ?? ""}\n`,
    );
  }
}
