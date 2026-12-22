import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { tournamentFactRows } from "../src/lib/esports/tournament-facts.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const FIXTURE = [
  { id: "lec-2027", name: "LEC 2027", short: "LEC", prizePool: "€250,000", teamCount: 10, format: "BO3", stage: "Spring", venue: "Berlin" },
  { id: "lck-2027", name: "LCK 2027", short: "", prizePool: "", teamCount: 8, format: "", stage: "", venue: "" },
  { id: "empty", name: "Empty", short: "E", prizePool: "", teamCount: 0, format: "", stage: "", venue: "" },
  { id: "lec-2027", name: "Duplicate", short: "DUP", prizePool: "$1", teamCount: 4 },
  { id: "", name: "No id", short: "N", prizePool: "$9" },
  { id: "bad", name: "", short: "", prizePool: "$1" },
  null,
];

test("tournament facts use only supplied fixture values and drop bad rows", () => {
  const rows = tournamentFactRows(FIXTURE);
  assert.equal(rows.length, 2, "empty, duplicate, id-less and unnamed rows are dropped");
  assert.equal(rows[0].id, "lec-2027");
  assert.equal(rows[0].title, "LEC");
  assert.deepEqual(rows[0].facts, [
    { label: "Prize", value: "€250,000" },
    { label: "Teams", value: "10" },
    { label: "Format", value: "BO3" },
    { label: "Stage", value: "Spring" },
    { label: "Venue", value: "Berlin" },
  ]);
  assert.deepEqual(rows[1].title, "LCK 2027", "falls back to the real name when short is absent");
  assert.deepEqual(rows[1].facts, [{ label: "Teams", value: "8" }], "missing fields add no fake numbers");
  for (const row of rows) {
    for (const fact of row.facts) {
      assert.doesNotMatch(fact.value, /%|\bview|\brating|\bK\b/i, "no invented percentages, ratings or view counts");
    }
  }
  assert.deepEqual(tournamentFactRows([]), [], "zero rows stay empty");
  assert.deepEqual(tournamentFactRows([null, {}]), []);
  assert.equal(tournamentFactRows(FIXTURE, 1).length, 1, "limit caps real rows");
});

test("home uses the tournament facts component, hides zero rows, pattern only", () => {
  const home = read("../src/components/hub-home.tsx");
  const board = read("../src/components/tournament-facts.tsx");
  assert.match(home, /import \{ TournamentFacts \} from "@\/components\/tournament-facts";/);
  assert.match(home, /<TournamentFacts leagues=\{leagues\} \/>/);
  assert.match(board, /const rows = tournamentFactRows\(leagues\);/);
  assert.match(board, /if \(rows\.length === 0\) return null;/);
  assert.match(board, /overflow-x-auto/);
  assert.match(board, /min-h-\[44px\]/);
  assert.doesNotMatch(home + board, /sheepesports\.com|sheep esports/i, "pattern only, no reference link or copy");
});
