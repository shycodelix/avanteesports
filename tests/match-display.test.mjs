import assert from "node:assert/strict";
import test from "node:test";

import { findMatch, matchPath, seriesScore } from "../src/lib/match-display.ts";

test("match details URLs encode the opaque provider id as one path segment", () => {
  assert.equal(matchPath("pandascore-42"), "/matches/pandascore-42");
  assert.equal(matchPath("a/b 50% #?"), "/matches/a%2Fb%2050%25%20%23%3F");
});

function fixture(status, homeScore, awayScore) {
  return { status, home: { score: homeScore }, away: { score: awayScore } };
}

test("an upcoming fixture does not treat provider zeroes as scores", () => {
  assert.deepEqual(seriesScore(fixture("upcoming", 0, 0)), { home: null, away: null, winner: null });
});

test("only a completed fixture with two different known scores has a winner", () => {
  assert.deepEqual(seriesScore(fixture("completed", 0, 2)), { home: 0, away: 2, winner: "away" });
  assert.deepEqual(seriesScore(fixture("completed", 2, 1)), { home: 2, away: 1, winner: "home" });
  assert.deepEqual(seriesScore(fixture("completed", 1, 1)), { home: 1, away: 1, winner: null });
});

test("missing and live scores stay visible without declaring a winner", () => {
  assert.deepEqual(seriesScore(fixture("completed", 1, null)), { home: 1, away: null, winner: null });
  assert.deepEqual(seriesScore(fixture("completed", null, null)), { home: null, away: null, winner: null });
  assert.deepEqual(seriesScore(fixture("live", 2, 0)), { home: 2, away: 0, winner: null });
});

test("match lookup accepts percent text preserved by the route matcher", () => {
  const row = { id: "od-final 50%" };
  assert.equal(findMatch([row], "od-final 50%"), row);
  assert.equal(findMatch([row], "od-final 50%25"), row);
  assert.equal(findMatch([row], "od-final%2050%25"), row);
});

test("match lookup prefers an exact id and treats unsupported input as missing", () => {
  const plain = { id: "game%" };
  const escaped = { id: "game%25" };
  assert.equal(findMatch([plain, escaped], escaped.id), escaped);
  assert.equal(findMatch([plain], "game%other"), undefined);
});
