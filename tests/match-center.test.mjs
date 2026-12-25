import assert from "node:assert/strict";
import test from "node:test";

import { filterMatchCenter, matchCenterBuckets, matchCenterCounts, matchCenterSearchText } from "../src/lib/match-center.ts";

const side = (teamId, name) => ({ teamId, name, score: null });
const match = (id, status, leagueId = "lec", home = "t1", away = "t2") => ({
  id,
  titleId: "lol",
  leagueId,
  tournament: "LEC Summer",
  stage: "Week 1",
  status,
  startsAt: "2026-12-22T12:00:00Z",
  bestOf: 3,
  home: side(home, `Team ${home}`),
  away: side(away, `Team ${away}`),
});

test("matches partition into live, upcoming and completed in input order", () => {
  const input = [match("u1", "upcoming"), match("l1", "live"), match("c1", "completed"), match("l2", "live")];
  const center = matchCenterBuckets(input);
  assert.deepEqual(center.live.map((m) => m.id), ["l1", "l2"]);
  assert.deepEqual(center.upcoming.map((m) => m.id), ["u1"]);
  assert.deepEqual(center.completed.map((m) => m.id), ["c1"]);
  const total = center.live.length + center.upcoming.length + center.completed.length;
  assert.equal(total, input.length, "no match is lost or duplicated");
  assert.deepEqual(matchCenterCounts(center), {
    total: 4,
    sections: [{ id: "live", count: 2 }, { id: "upcoming", count: 1 }, { id: "completed", count: 1 }],
  });
});

test("filters compose over existing league, team and text fields only", () => {
  const center = matchCenterBuckets([
    match("a", "live", "lec", "g2", "fnc"),
    match("b", "upcoming", "lcs", "tl", "c9"),
    match("c", "completed", "lec", "g2", "mad"),
  ]);
  assert.deepEqual(filterMatchCenter(center).live.map((m) => m.id), ["a"]);
  assert.deepEqual(filterMatchCenter(center, { leagueId: "lec" }).upcoming, []);
  assert.deepEqual(filterMatchCenter(center, { teamId: "g2" }).completed.map((m) => m.id), ["c"]);
  assert.deepEqual(filterMatchCenter(center, { query: "Week 1" }).live.map((m) => m.id), ["a"]);
  assert.deepEqual(filterMatchCenter(center, { query: "nope" }).live, []);
});

test("an empty or all-filtered centre keeps all three named sections", () => {
  const center = matchCenterBuckets([match("c", "completed")]);
  assert.deepEqual(Object.keys(center), ["live", "upcoming", "completed"]);
  const filtered = filterMatchCenter(center, { teamId: "absent" });
  assert.deepEqual(matchCenterCounts(filtered).total, 0);
});

test("route search keeps a match stage visible on the card (R-475)", () => {
  const center = matchCenterBuckets([match("u1", "upcoming")]);
  const filtered = filterMatchCenter(center, {
    query: "Week 1",
    haystack: (row) => matchCenterSearchText(row, { short: "LEC", name: "League of Legends" }),
  });
  assert.deepEqual(filtered.upcoming.map((m) => m.id), ["u1"]);
});
