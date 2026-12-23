import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { teamRecordRows } from "../src/lib/esports/team-records.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const FIXTURE = [
  { titleId: "dota2", teamId: "team-spirit", name: "Team Spirit", wins: 12, losses: 5, played: 17 },
  { titleId: "cs2", teamId: "vitality", name: "Vitality", wins: 7, losses: 3, played: 10 },
  { titleId: "dota2", teamId: "team-spirit", name: "Duplicate", wins: 99, losses: 0, played: 99 },
  { titleId: "cs2", teamId: "", name: "No id", wins: 1, losses: 1, played: 2 },
  { titleId: "cs2", teamId: "no-name", name: "", wins: 1, losses: 1, played: 2 },
  { titleId: "cs2", teamId: "negative", name: "Negative", wins: -1, losses: 1, played: 2 },
  { titleId: "cs2", teamId: "fraction", name: "Fraction", wins: 1.5, losses: 1, played: 2 },
  { titleId: "cs2", teamId: "missing", name: "Missing played", wins: 2, losses: 1 },
  { titleId: "cs2", teamId: "nan", name: "NaN played", wins: 2, losses: 1, played: Number.NaN },
  null,
];

test("team record rows copy supplied counts only and drop bad or repeated rows", () => {
  const rows = teamRecordRows(FIXTURE);
  assert.equal(rows.length, 2, "bad and duplicate rows are dropped");
  assert.deepEqual(rows[0], {
    id: "dota2:team-spirit",
    titleId: "dota2",
    name: "Team Spirit",
    wins: 12,
    losses: 5,
    played: 17,
    href: "/teams/team-spirit",
  });
  assert.equal(rows[1].wins, 7);
  assert.equal(rows[1].losses, 3);
  assert.equal(rows[1].played, 10);
  assert.equal(rows[1].href, "/teams/vitality");
  assert.deepEqual(teamRecordRows([]), [], "zero rows stay empty");
  assert.deepEqual(teamRecordRows([null, {}]), []);
  assert.equal(teamRecordRows(FIXTURE, 1).length, 1, "limit caps real rows");
});

test("team record helper has no derived or invented numbers", () => {
  const helper = read("../src/lib/esports/team-records.ts");
  assert.doesNotMatch(helper, /wins\s*[+\-*/%]|losses\s*[+\-*/%]|played\s*[+\-*/%]/, "no arithmetic on supplied counts");
  assert.doesNotMatch(helper, /toFixed|Math\.round|percent|average|rating/i, "no derived statistics");
  assert.match(helper, /wins: record\.wins/);
  assert.match(helper, /losses: record\.losses/);
  assert.match(helper, /played: record\.played/);
});

test("home uses the team record component, hides zero rows and passes real board records", () => {
  const home = read("../src/components/hub-home.tsx");
  const page = read("../src/app/page.tsx");
  const board = read("../src/components/team-record-strip.tsx");
  assert.match(home, /import \{ TeamRecordStrip \} from "@\/components\/team-record-strip";/);
  assert.match(home, /<TeamRecordStrip records=\{teamRecords\} \/>/);
  assert.match(page, /teamRecords=\{board\.teamRecords\}/);
  assert.match(board, /const rows = teamRecordRows\(records\);/);
  assert.match(board, /if \(rows\.length === 0\) return null;/);
  assert.match(board, /min-h-\[44px\]/);
  assert.match(board, /\{row\.wins\}W–\{row\.losses\}L/);
  assert.match(board, /\{row\.played\} played/);
  assert.doesNotMatch(board.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "pattern only, no invented metric");
});
