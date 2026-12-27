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
 * The public run list could not be read: a 403/429 rate limit or a network
 * outage. The caller decides whether the pin/commit relationship is enough;
 * this error must not be confused with a readable listing that has no green run.
 */
export class RunListUnavailableError extends Error {
  constructor(message, reason) {
    super(message);
    this.name = "RunListUnavailableError";
    this.unavailable = true;
    this.reason = reason;
  }
}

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
        /^[0-9a-f]{40}$/.test(entry.head_sha || ""),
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
export async function newestGreen(token = "") {
  const local = (process.env.AVANTE_ENGINE_RUNS || "").trim();
  const listing = local
    ? JSON.parse((await import("node:fs")).readFileSync(local, "utf8"))
    : await request(
        `/repos/${ENGINE}/actions/workflows/${WORKFLOW}/runs?branch=${BRANCH}&status=success&per_page=10`,
        token,
      );
  return chooseRun(listing);
}

async function request(path, token, attempts = 4) {
  const headers = {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  let last = "";
  let rateLimited = false;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    let response;
    try {
      response = await fetch(`${API}${path}`, { headers });
    } catch (error) {
      throw new RunListUnavailableError(`${path} could not be reached (${error.message})`, "offline");
    }
    let text;
    try {
      text = await response.text();
    } catch (error) {
      throw new RunListUnavailableError(`${path} response could not be read (${error.message})`, "offline");
    }
    if (response.ok) return JSON.parse(text);
    last = `${path} answered ${response.status}: ${text.trim().slice(0, 200)}`;
    // The public run list shares a small per-address quota and can answer 403
    // or 429: wait and ask again. If it stays unavailable, the caller gets a
    // typed error so it can decide by the pin/commit relationship instead of
    // treating a rate limit as a wrong pin.
    rateLimited = response.status === 403 || response.status === 429;
    if (!rateLimited || attempt === attempts) break;
    const retryAfter = Number(response.headers.get("retry-after"));
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : attempt * 1500;
    await new Promise((resolve) => setTimeout(resolve, Math.min(waitMs, 15000)));
  }
  if (rateLimited) throw new RunListUnavailableError(last, "rate-limited");
  throw new Error(last);
}

const isMain = process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  const token = (process.env.GITHUB_TOKEN || "").trim();
  const json = process.argv.includes("--json");

  const run = await newestGreen(token);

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
