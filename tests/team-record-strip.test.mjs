import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { teamRecordRows } from "../src/lib/esports/team-records.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const FIXTURE = JSON.parse(read("./fixtures/team-records.json"));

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
  assert.match(board, /const rows = teamRecordRows\(records, limit, titleId\);/);
  assert.match(board, /limit\?: number/);
  assert.match(board, /if \(rows\.length === 0\) return null;/);
  assert.match(board, /min-h-\[44px\]/);
  assert.match(board, /\{row\.wins\}W–\{row\.losses\}L/);
  assert.match(board, /\{row\.played\} played/);
  assert.doesNotMatch(board.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "pattern only, no invented metric");
});

test("team record strip honours a fixture limit using only supplied counts", () => {
  const rows = teamRecordRows(FIXTURE, 1);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], {
    id: "dota2:team-spirit",
    titleId: "dota2",
    name: "Team Spirit",
    wins: 12,
    losses: 5,
    played: 17,
    href: "/teams/team-spirit",
  });
  assert.equal(teamRecordRows(FIXTURE, 0).length, 1, "bad limit falls back to one row minimum");
});

test("team record strip filters by supplied title id without changing supplied counts", () => {
  const dota = teamRecordRows(FIXTURE, 6, "dota2");
  assert.equal(dota.length, 1, "only the supplied dota2 row remains");
  assert.deepEqual(dota[0], {
    id: "dota2:team-spirit",
    titleId: "dota2",
    name: "Team Spirit",
    wins: 12,
    losses: 5,
    played: 17,
    href: "/teams/team-spirit",
  });
  const cs2 = teamRecordRows(FIXTURE, 6, "  cs2 ");
  assert.equal(cs2.length, 1, "padded title id is trimmed and matches the cs2 row");
  assert.equal(cs2[0].wins, 7);
  assert.equal(cs2[0].losses, 3);
  assert.equal(cs2[0].played, 10);
  assert.equal(teamRecordRows(FIXTURE, 6, "lol").length, 0, "unknown title yields no row");
  assert.equal(teamRecordRows(FIXTURE, 1, "cs2").length, 1, "title filter and limit combine");
  assert.equal(teamRecordRows(FIXTURE, 6, "dota2 ").length, 1, "trailing padding is trimmed");
});

test("team record strip labels a supplied title filter and keeps supplied fixture counts", () => {
  const board = read("../src/components/team-record-strip.tsx");
  assert.match(board, /const label = typeof titleId === "string" \? titleId\.trim\(\) : "";/);
  assert.match(board, /const heading = scope \? \`Team records — \${scope}\` : "Team records";/);
  assert.match(board, /const regionLabel = scope \? \`Team records for \${scope}\` : "Team records";/);
  assert.match(board, /aria-label={regionLabel}/);
  assert.match(board, />{heading}<\/h2>/);
  assert.match(board, /const rows = teamRecordRows\(records, limit, titleId\);/);
  assert.doesNotMatch(board.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "heading only, no invented metric");
  const rows = teamRecordRows(FIXTURE, 6, "dota2");
  assert.equal(rows.length, 1, "fixture filter still returns one supplied row");
  assert.equal(rows[0].wins, 12);
  assert.equal(rows[0].losses, 5);
  assert.equal(rows[0].played, 17);
});

test("team record strip filters by supplied team id without changing supplied counts", () => {
  const vitality = teamRecordRows(FIXTURE, 6, "", "vitality");
  assert.equal(vitality.length, 1, "only the supplied vitality row remains");
  assert.deepEqual(vitality[0], {
    id: "cs2:vitality",
    titleId: "cs2",
    name: "Vitality",
    wins: 7,
    losses: 3,
    played: 10,
    href: "/teams/vitality",
  });
  const spirit = teamRecordRows(FIXTURE, 6, "", "  team-spirit ");
  assert.equal(spirit.length, 1, "padded team id is trimmed and matches the supplied row");
  assert.equal(spirit[0].wins, 12);
  assert.equal(teamRecordRows(FIXTURE, 6, "", "unknown").length, 0, "unknown team yields no row");
  assert.equal(teamRecordRows(FIXTURE, 6, "dota2", "vitality").length, 0, "team and title filters combine");
  assert.equal(teamRecordRows(FIXTURE, 1, "", "vitality").length, 1, "team filter and limit combine");
  const board = read("../src/components/team-record-strip.tsx");
  assert.match(board, /teamId\?: string/);
  assert.match(board, /const scopedRows = typeof teamId === "string" && teamId\.trim\(\) \? teamRecordRows\(records, limit, titleId, teamId\) : rows;/);
  assert.doesNotMatch(board.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "team filter adds no invented metric");
});

test("team record strip labels a supplied team filter with the supplied row name", () => {
  const board = read("../src/components/team-record-strip.tsx");
  assert.match(board, /const teamLabel = typeof teamId === "string" && teamId\.trim\(\) \? scopedRows\[0\]\.name : "";/);
  assert.match(board, /const scope = \[label, teamLabel\]\.filter\(Boolean\)\.join\(" · "\);/);
  assert.match(board, /const heading = scope \? `Team records — \$\{scope\}` : "Team records";/);
  assert.match(board, /const regionLabel = scope \? `Team records for \$\{scope\}` : "Team records";/);
  assert.ok(!/scope.*(?:wins|losses|played|percent|average|rating)/i.test(board.replace(/\/\*[\s\S]*?\*\//g, "")), "team label uses supplied text only");
  const rows = teamRecordRows(FIXTURE, 6, "", "vitality");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, "Vitality");
  assert.equal(rows[0].wins, 7);
  assert.equal(rows[0].losses, 3);
  assert.equal(rows[0].played, 10);
});
