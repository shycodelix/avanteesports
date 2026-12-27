/* R-545 pass 72: a pin never moves in a [skip ci] commit. */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "scripts", "check-pin-skip-ci.mjs");

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function makeRepo() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "esports-pin-skip-ci-"));
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "guard@example.com");
  git(dir, "config", "user.name", "pin guard");
  writeFileSync(path.join(dir, "README.md"), "fixture\n");
  git(dir, "add", "README.md");
  git(dir, "commit", "-qm", "base");
  return {
    dir,
    commit(message) {
      git(dir, "add", "-A");
      git(dir, "commit", "-qm", message);
      return git(dir, "rev-parse", "HEAD");
    },
    pin(revision, message = "build(engine): move pin") {
      writeFileSync(path.join(dir, "engine.lock.json"), `${JSON.stringify({ repository: "shycodelix/avante", revision }, null, 2)}\n`);
      return this.commit(message);
    },
    cleanup() {
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function run(root, args = []) {
  return spawnSync(process.execPath, [SCRIPT, "--root", root, ...args], { encoding: "utf8" });
}

test("R-545 clean history: a pin that moves in a normal commit passes", () => {
  const repo = makeRepo();
  try {
    repo.pin("a".repeat(40), "build(engine): pin verified head");
    const result = run(repo.dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /pin skip-ci guard: OK/);
    assert.match(result.stdout, /1 commit\(s\) checked/);
  } finally {
    repo.cleanup();
  }
});

test("R-545 fail-before/pass-after: a pin move in a [skip ci] commit fails and names commit and file", () => {
  const repo = makeRepo();
  try {
    const bad = repo.pin("b".repeat(40), "build(engine): pin head [skip ci]");
    const result = run(repo.dir);
    assert.equal(result.status, 1, "a pin move inside [skip ci] must fail");
    assert.match(result.stderr, new RegExp(bad));
    assert.match(result.stderr, /engine\.lock\.json/);
    assert.match(result.stderr, /\[skip ci\]/);
    assert.match(result.stderr, /a pin never moves in a \[skip ci\] commit/);
  } finally {
    repo.cleanup();
  }
});

test("R-545 [ci skip] on a pin move fails too", () => {
  const repo = makeRepo();
  try {
    const bad = repo.pin("c".repeat(40), "chore(engine): move pin [ci skip]");
    const result = run(repo.dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(bad));
    assert.match(result.stderr, /engine\.lock\.json/);
    assert.match(result.stderr, /\[ci skip\]/);
  } finally {
    repo.cleanup();
  }
});

test("R-545 tip carries [skip ci] even without a pin file change", () => {
  const repo = makeRepo();
  try {
    repo.pin("d".repeat(40), "build(engine): pin head");
    writeFileSync(path.join(repo.dir, "NOTES.md"), "docs only\n");
    const tip = repo.commit("docs: note [skip ci]");
    const result = run(repo.dir);
    assert.equal(result.status, 1, "the tip itself must not be a [skip ci] commit");
    assert.match(result.stderr, new RegExp(tip));
    assert.match(result.stderr, /tip/);
  } finally {
    repo.cleanup();
  }
});

test("R-545 walks the last N pin commits and finds an older [skip ci] pin move under a clean tip", () => {
  const repo = makeRepo();
  try {
    const bad = repo.pin("e".repeat(40), "build(engine): old pin [skip ci]");
    repo.pin("f".repeat(40), "build(engine): clean pin after bad");
    writeFileSync(path.join(repo.dir, "NOTES.md"), "clean tip\n");
    repo.commit("docs: clean tip");
    const result = run(repo.dir);
    assert.equal(result.status, 1, "an older bad pin commit is still inside the walk");
    assert.match(result.stderr, new RegExp(bad));
    assert.match(result.stderr, /engine\.lock\.json/);
  } finally {
    repo.cleanup();
  }
});

test("R-545 --limit bounds the walk to the last N pin commits", () => {
  const repo = makeRepo();
  try {
    repo.pin("1".repeat(40), "build(engine): old pin [skip ci]");
    repo.pin("2".repeat(40), "build(engine): clean pin 1");
    repo.pin("3".repeat(40), "build(engine): clean pin 2");
    assert.equal(run(repo.dir, ["--limit", "2"]).status, 0, "the old bad commit is outside the last two pin commits");
    const result = run(repo.dir, ["--limit", "3"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /engine\.lock\.json/);
  } finally {
    repo.cleanup();
  }
});

test("R-545 real current history passes in avanteesports", () => {
  const result = spawnSync(process.execPath, [SCRIPT], { cwd: ROOT, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /pin skip-ci guard: OK/);
  assert.match(result.stdout, /tip /);
});
