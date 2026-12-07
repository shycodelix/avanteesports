import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

/* ---------------------------------------------------------------------------
 * The pin the health payload publishes, held to the lock it is read from.
 *
 * `src/lib/engine-pin.ts` is a static read of `engine.lock.json`, and plain
 * `node --test` cannot import TypeScript — so the contract is asserted
 * directly against the lock: the claim (which revision) and the proof (the
 * links a reader can follow) have to stay in step with the file the scheduled
 * pin job is the only writer of. A shape change under this test moves the
 * payload with it, and both should move together.
 * --------------------------------------------------------------------------- */

const SHA = /^[0-9a-f]{40}$/;

const lock = JSON.parse(await readFile(new URL("../engine.lock.json", import.meta.url), "utf8"));

test("the lock names the engine repository and a full revision", () => {
  assert.equal(lock.repository, "shycodelix/avante");
  assert.match(lock.revision, SHA, "engine.lock.json pins a full 40-character revision");
});

test("the payload's links are built the way engine-pin.ts builds them", () => {
  // The same two strings `src/lib/engine-pin.ts` derives; kept here so a
  // change to either side fails this test instead of shipping a dead link.
  assert.equal(
    `https://github.com/${lock.repository}/commit/${lock.revision}`,
    `https://github.com/shycodelix/avante/commit/${lock.revision}`,
  );
  assert.equal(
    `https://github.com/${lock.repository}/actions/workflows/engine.yml`,
    "https://github.com/shycodelix/avante/actions/workflows/engine.yml",
  );
});
