import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { inEventWindow, spansDay } from "../src/lib/event-window.ts";

test("live calendar presets use a request-time reference instead of the frozen editorial seed", () => {
  const page = readFileSync(new URL("../src/app/events/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /SEED_NOW/);
  assert.equal(inEventWindow("2026-11-28T12:00:00+08:00", "2026-12-18T03:00:00Z", "month"), false);
  assert.equal(inEventWindow("2026-12-30T12:00:00+08:00", "2026-12-18T03:00:00Z", "month"), true);
});

test("relative filters and shared day links use Manila dates at midnight", () => {
  const nextDay = "2026-12-31T16:00:00Z"; // January 1 in Manila.
  assert.equal(inEventWindow("2026-12-31T15:59:00Z", nextDay, "30d"), false);
  assert.equal(inEventWindow("2027-01-30T16:00:00Z", nextDay, "30d"), true);
  assert.equal(inEventWindow("2027-01-31T16:00:00Z", nextDay, "30d"), false);
  assert.equal(spansDay("2026-12-31T15:00:00Z", nextDay, "2027-01-01"), true);
});
