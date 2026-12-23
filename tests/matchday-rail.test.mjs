import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { matchdayRows } from "../src/lib/esports/matchday-rail.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const FIXTURE = [
  { id: "m1", startsAt: "2027-01-10T10:00:00.000Z", tournament: "LEC", home: { short: "AV", name: "Avante" }, away: { short: "T1", name: "T1" } },
  { id: "m2", startsAt: "2027-01-10T13:30:00.000Z", tournament: "LCK", home: { name: "Gen.G" }, away: { short: "HLE", name: "Hanwha" } },
  { id: "m3", startsAt: "2027-01-11T09:00:00.000Z", tournament: "", home: { short: "G2" }, away: { short: "FNC" } },
  { id: "m1", startsAt: "2027-01-10T10:00:00.000Z", tournament: "LEC", home: { short: "AV" }, away: { short: "T1" } },
  { id: "bad-time", startsAt: "not-a-date", home: { short: "A" }, away: { short: "B" } },
  { id: "no-away", startsAt: "2027-01-12T10:00:00.000Z", home: { short: "A" }, away: {} },
  { id: "", startsAt: "2027-01-12T10:00:00.000Z", home: { short: "A" }, away: { short: "B" } },
];

test("matchday rail groups only real fixture rows and invents no numbers", () => {
  const rows = matchdayRows(FIXTURE);
  assert.equal(rows.length, 2, "duplicate, bad-time, unnamed and id-less rows are dropped");
  assert.deepEqual(rows.map((row) => row.dateKey), ["2027-01-10", "2027-01-11"]);
  assert.equal(rows[0].dateLabel, "Sun 10 Jan");
  assert.equal(rows[0].matches.length, 2);
  assert.deepEqual(rows[0].matches.map((m) => m.id), ["m1", "m2"]);
  assert.equal(rows[0].matches[0].time, "18:00");
  assert.equal(rows[0].matches[0].home, "AV");
  assert.equal(rows[0].matches[1].away, "HLE");
  assert.equal(rows[0].matches[1].home, "Gen.G", "falls back to the real team name when short is absent");
  assert.equal(rows[0].matches[0].href, "/matches/m1");
  for (const row of rows) {
    for (const match of row.matches) {
      assert.deepEqual(Object.keys(match).sort(), ["away", "home", "href", "id", "time", "tournament"]);
      assert.doesNotMatch(`${match.home} ${match.away} ${match.tournament}`, /%|\bK\b/i, "no invented ratings, counts or percentages");
    }
  }
  assert.deepEqual(matchdayRows([]), [], "zero rows stay empty");
  assert.deepEqual(matchdayRows([null, {}, { id: "x", startsAt: "2027-01-10T10:00:00.000Z" }]), []);
  assert.equal(matchdayRows(FIXTURE, 1).length, 1, "limit caps real days");
});

test("home uses the matchday rail component, hides it with zero rows, pattern only", () => {
  const home = read("../src/components/hub-home.tsx");
  const rail = read("../src/components/matchday-rail.tsx");
  assert.match(home, /import \{ MatchdayRail \} from "@\/components\/matchday-rail";/);
  assert.match(home, /<MatchdayRail matches=\{schedule\} \/>/);
  assert.match(rail, /const rows = matchdayRows\(matches, limit, tournament\);/);
  assert.match(rail, /if \(rows\.length === 0\) return null;/);
  assert.match(rail, /overflow-x-auto/);
  assert.match(rail, /min-h-\[44px\]/);
  assert.doesNotMatch(home + rail, /sheepesports\.com|sheep esports/i, "pattern only, no reference link or copy");
});

test("matchday rail filters by supplied tournament and labels with supplied text only", () => {
  const rows = matchdayRows(FIXTURE, 4, "LCK");
  assert.equal(rows.length, 1, "only the supplied tournament day remains");
  assert.equal(rows[0].dateKey, "2027-01-10");
  assert.equal(rows[0].matches.length, 1);
  assert.equal(rows[0].matches[0].id, "m2");
  assert.equal(rows[0].matches[0].tournament, "LCK");
  assert.equal(matchdayRows(FIXTURE, 4, "unknown").length, 0, "unknown tournament yields no row");
  const rail = read("../src/components/matchday-rail.tsx");
  assert.match(rail, /tournament\?: string/);
  assert.match(rail, /const label = typeof tournament === "string" \? tournament\.trim\(\) : "";/);
  assert.match(rail, /const heading = label \? `Matchday rail — \$\{label\}` : "Matchday rail";/);
  assert.match(rail, /const regionLabel = label \? `Matchday rail for \$\{label\}` : "Matchday rail";/);
  assert.match(rail, /aria-label={regionLabel}/);
  assert.match(rail, />{heading}<\/h2>/);
  assert.doesNotMatch(rail.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "heading only, no invented metric");
});

test("matchday rail accepts a supplied limit for real fixture days only", () => {
  const limited = matchdayRows(FIXTURE, 1, "");
  assert.equal(limited.length, 1, "limit caps real fixture days");
  assert.equal(limited[0].dateKey, "2027-01-10");
  const rail = read("../src/components/matchday-rail.tsx");
  assert.match(rail, /limit\?: number/);
  assert.match(rail, /const rows = matchdayRows\(matches, limit, tournament\);/);
  assert.doesNotMatch(rail.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "limit adds no invented metric");
});

test("matchday rail lists real matches in kickoff order when fixture rows arrive reversed", () => {
  const unsorted = [
    { id: "late", startsAt: "2027-01-10T13:30:00.000Z", tournament: "LEC", home: { short: "B" }, away: { short: "C" } },
    { id: "early", startsAt: "2027-01-10T10:00:00.000Z", tournament: "LEC", home: { short: "A" }, away: { short: "D" } },
  ];
  const rows = matchdayRows(unsorted);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].matches.map((m) => m.id), ["early", "late"], "kickoff order, not input order");
  assert.deepEqual(rows[0].matches.map((m) => m.time), ["18:00", "21:30"]);
  for (const match of rows[0].matches) {
    assert.deepEqual(Object.keys(match).sort(), ["away", "home", "href", "id", "time", "tournament"]);
  }
});
