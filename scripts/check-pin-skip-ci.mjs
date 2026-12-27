#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   R-545: an engine pin never moves in a [skip ci] commit.

   Reads real local git data, offline after a fetch. It checks HEAD and the
   last N commits (default 25) that touched engine.lock.json. Use as a local
   and pre-push check: CI checkouts are shallow unless the workflow fetches
   more history, so the full walk needs a fetch outside CI.

     node scripts/check-pin-skip-ci.mjs [--root DIR] [--limit N]
   --------------------------------------------------------------------------- */

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

const PIN_FILES = ["engine.lock.json"];
const DEFAULT_LIMIT = 25;
const SKIP_MARKER = /\[(?:skip[ -]?ci|ci[ -]?skip)\]/i;

function parseArgs(argv) {
  let root = process.cwd();
  let limit = DEFAULT_LIMIT;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--root") {
      const value = argv[++i];
      if (!value) throw new Error("--root needs a directory");
      root = resolve(value);
    } else if (arg === "--limit") {
      const value = Number(argv[++i]);
      if (!Number.isInteger(value) || value < 1) throw new Error("--limit needs a positive integer");
      limit = value;
    } else {
      throw new Error(`unknown option ${arg}`);
    }
  }
  return { root, limit };
}

function git(root, args) {
  return execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function check(root, limit) {
  const top = git(root, ["rev-parse", "--show-toplevel"]);
  for (const file of PIN_FILES) {
    if (!existsSync(join(top, file))) throw new Error(`missing pin file ${file}`);
  }
  const tip = git(top, ["rev-parse", "HEAD"]);
  const candidates = [];
  const seen = new Set();
  const add = (sha, isTip) => {
    if (seen.has(sha)) {
      if (isTip) candidates.find((item) => item.sha === sha).isTip = true;
      return;
    }
    seen.add(sha);
    candidates.push({ sha, isTip });
  };
  add(tip, true);
  const walked = git(top, ["log", `-n${limit}`, "--format=%H", "--", ...PIN_FILES])
    .split("\n")
    .filter(Boolean);
  for (const sha of walked) add(sha, sha === tip);

  const violations = [];
  for (const { sha, isTip } of candidates) {
    const message = git(top, ["show", "-s", "--format=%B", sha]);
    const marker = message.match(SKIP_MARKER);
    if (!marker) continue;
    const files = git(top, [
      "diff-tree", "--no-commit-id", "--name-only", "--root", "-r", sha, "--", ...PIN_FILES,
    ]).split("\n").filter(Boolean);
    violations.push({
      sha,
      isTip,
      files,
      marker: marker[0],
      subject: message.split("\n")[0].trim(),
    });
  }
  return { top, tip, count: candidates.length, violations };
}

function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(`pin skip-ci guard: ${error.message}`);
    return 2;
  }
  try {
    const result = check(options.root, options.limit);
    if (result.violations.length === 0) {
      console.log(
        `pin skip-ci guard: OK (tip ${result.tip.slice(0, 12)}, ${result.count} commit(s) checked; no [skip ci] or [ci skip] on the tip or last ${options.limit} pin commits)`,
      );
      return 0;
    }
    for (const item of result.violations) {
      const where = item.files.length ? item.files.join(", ") : "tip (no pin file changed)";
      console.error(
        `pin skip-ci guard: FAIL commit ${item.sha} file ${where} carries ${item.marker}: ${item.subject}`,
      );
    }
    console.error(
      `pin skip-ci guard: ${result.violations.length} violation(s); a pin never moves in a [skip ci] commit`,
    );
    return 1;
  } catch (error) {
    const detail = error.stderr ? String(error.stderr).trim() : error.message;
    console.error(`pin skip-ci guard: ${detail}`);
    return 2;
  }
}

process.exit(main());
