import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { leagueStage, leagueStripRows, leagueTitle, prettifySlug } from "../src/lib/esports/league-strip.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const base = {
  short: "LEC",
  titleId: "league-of-legends",
  status: "upcoming",
  startsAt: "2027-01-10T00:00:00.000Z",
  endsAt: "2027-01-20T00:00:00.000Z",
  rounds: [],
};

const FIXTURE = [
  { ...base, id: "t-lec", name: "lec-summer", leagueId: "ps-league-lec", status: "running", stage: "Summer Split" },
  { ...base, id: "t-lck", name: "Playoffs", leagueId: "ps-league-lck", stage: undefined },
  { ...base, id: "t-lpl", name: "lpl-spring", leagueId: "ps-league-lpl", stage: undefined },
  { ...base, id: "t-empty", name: "", leagueId: "ps-league-empty" },
  { ...base, id: "t-lec", name: "duplicate-id", leagueId: "ps-league-lec" },
];

test("league strip rows come only from real Tournament rows with no invented numbers", () => {
  const rows = leagueStripRows(FIXTURE);
  assert.equal(rows.length, 3, "unnamed and duplicate rows are dropped");
  assert.deepEqual(rows.map((row) => row.id), ["t-lec", "t-lck", "t-lpl"]);
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), ["href", "id", "initials", "stage", "title"]);
    assert.equal(row.href, "/leagues");
    assert.ok(row.title.length > 0);
    assert.doesNotMatch(`${row.title} ${row.stage} ${row.initials}`, /\d|%|\bK\b/i, "no view counts, ranks or numbers invented");
  }
  assert.equal(rows[0].title, "Lec Summer");
  assert.equal(rows[0].stage, "Summer Split");
  assert.equal(rows[1].title, "Lck", "a stage-only name falls back to the league id");
  assert.equal(rows[1].stage, "Playoffs");
  assert.equal(rows[2].stage, "upcoming");
  assert.equal(rows[0].initials, "LS");
  assert.deepEqual(leagueStripRows([]), [], "zero rows stay empty");
  assert.deepEqual(leagueStripRows([null, {}, { id: "x", name: "", leagueId: "y" }]), []);
  assert.equal(leagueStripRows(FIXTURE, 1).length, 1, "limit is respected");
  assert.equal(prettifySlug("ps-league-print"), "Ps League Print");
  assert.equal(leagueTitle({ name: "group", leagueId: "ps-league-worlds" }), "Worlds");
  assert.equal(leagueStage({ name: "group", status: "running" }), "Group");
});

test("home uses the strip component and hides it with zero rows, pattern only", () => {
  const home = read("../src/components/hub-home.tsx");
  const strip = read("../src/components/league-strip.tsx");
  const css = read("../src/app/globals.css");
  assert.match(home, /import \{ LeagueStrip \} from "@\/components\/league-strip";/);
  assert.match(home, /<LeagueStrip leagues=\{leagues\} \/>/);
  assert.doesNotMatch(home, /function leagueTitle|STAGE_WORDS|function prettifySlug/, "old local helpers moved to the pure module");
  assert.match(strip, /const rows = leagueStripRows\(leagues, 6, titleId\);/);
  assert.match(strip, /if \(rows\.length === 0\) return null;/);
  assert.match(strip, /overflow-x-auto/);
  assert.match(strip, /min-h-\[44px\]/);
  assert.doesNotMatch(home + strip, /sheepesports\.com|sheep esports/i, "pattern only, no reference link or copy");
  assert.match(css, /--motion-grid-duration:/);
});

test("league strip filters by supplied title id and labels with supplied text only", () => {
  const rows = leagueStripRows([
    { ...base, id: "t-lec", name: "lec-summer", leagueId: "ps-league-lec", titleId: "league-of-legends" },
    { ...base, id: "t-lck", name: "lck-spring", leagueId: "ps-league-lck", titleId: "lck" },
  ], 6, "lck");
  assert.equal(rows.length, 1, "only the supplied title row remains");
  assert.equal(rows[0].id, "t-lck");
  assert.equal(rows[0].title, "Lck Spring");
  const strip = read("../src/components/league-strip.tsx");
  assert.match(strip, /titleId\?: string/);
  assert.match(strip, /const label = typeof titleId === "string" \? titleId\.trim\(\) : "";/);
  assert.match(strip, /const heading = scope \? `Leagues — \$\{scope\}` : "Leagues";/);
  assert.match(strip, /const regionLabel = scope \? `Leagues for \$\{scope\}` : "Leagues";/);
  assert.match(strip, /aria-label={regionLabel}/);
  assert.doesNotMatch(strip.replace(/\/\*[\s\S]*?\*\//g, ""), /percent|average|rating|%/i, "heading only, no invented metric");
});
