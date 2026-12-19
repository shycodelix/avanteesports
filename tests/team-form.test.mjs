import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { recentForm, relativeAge } from "../src/lib/match-form.ts";

function match(id, { status = "completed", home = 2, away = 1, startsAt = "2026-12-18T10:00:00.000Z", source = "pandascore", homeName, awayName, homeId = "avante", awayId = "rival" } = {}) {
  return {
    id,
    titleId: "cs2",
    leagueId: "league",
    tournament: "Test Cup",
    stage: "Final",
    status,
    startsAt,
    bestOf: 3,
    source,
    home: { teamId: homeId, ...(homeName ? { name: homeName } : {}), score: home },
    away: { teamId: awayId, ...(awayName ? { name: awayName } : {}), score: away },
  };
}

test("recent form is newest first, limited, and links back to each match", () => {
  const rows = recentForm(
    [
      match("old", { startsAt: "2026-12-10T10:00:00.000Z" }),
      match("new", { startsAt: "2026-12-18T10:00:00.000Z", home: 1, away: 2 }),
      match("mid", { startsAt: "2026-12-14T10:00:00.000Z" }),
    ],
    { id: "avante" },
    2,
  );
  assert.deepEqual(rows.map((row) => row.id), ["new", "mid"]);
  assert.deepEqual(rows.map((row) => row.outcome), ["L", "W"]);
  assert.equal(rows[0].score, "1–2");
  assert.equal(rows[0].href, "/matches/new");
  assert.equal(rows[0].opponent, "rival");
});

test("form matches a team by provider id or by name and flips the score for an away team", () => {
  const fixture = match("away-win", { home: 0, away: 2, homeName: "Rival", awayName: "Avante Esports" });
  const byName = recentForm([fixture], { id: "vlr-999", name: "Avante Esports" }, 5);
  assert.equal(byName.length, 1);
  assert.equal(byName[0].outcome, "W");
  assert.equal(byName[0].score, "2–0");
  assert.equal(byName[0].opponent, "Rival");
});

test("upcoming, live, incomplete and tied results never become a win or loss", () => {
  const rows = recentForm(
    [
      match("upcoming", { status: "upcoming", home: 0, away: 0 }),
      match("live", { status: "live", home: 2, away: 0 }),
      match("unknown", { home: null, away: 1 }),
      match("tied", { home: 1, away: 1 }),
    ],
    { id: "avante" },
    5,
  );
  assert.deepEqual(rows.map((row) => row.outcome), ["D", "D"]);
  assert.deepEqual(rows.map((row) => row.score), ["–", "1–1"]);
  assert.ok(rows.every((row) => row.outcome === "D" || row.outcome === "W" || row.outcome === "L"));
});

test("form hides cleanly when the board has no completed rows for the team", () => {
  assert.deepEqual(recentForm([], { id: "avante" }), []);
  assert.deepEqual(recentForm([match("other", { homeId: "other", awayId: "else", homeName: "Other", awayName: "Else" })], { id: "avante" }), []);
  const capped = recentForm(
    Array.from({ length: 20 }, (_, index) => match(`m${index}`, { startsAt: `2026-11-${String(index + 1).padStart(2, "0")}T10:00:00.000Z` })),
    { id: "avante" },
    50,
  );
  assert.equal(capped.length, 10);
});

test("the dedicated avante-esports team route renders the provider form strip and credit", () => {
  const source = readFileSync(new URL("../src/app/teams/avante-esports/page.tsx", import.meta.url), "utf8");
  assert.match(source, /recentForm\(board\.results, \{ id: "avante-esports", name: team\.name \}, 5\)/);
  assert.match(source, /<FormPills teamName=\{team\.name\} results=\{providerForm\} \/>/);
  assert.match(source, /<CreditLine source=\{formSources\.join\(" · "\)\} fetchedAt=\{board\.generatedAt\} \/>/);
  // The curated team Form stays the authoritative division streak.
  assert.match(source, /VALORANT_RESULTS\.map/);
  assert.match(source, /Last five series, newest first/);
});

test("relative result ages are deterministic, bounded and blank for invalid or future stamps", () => {
  const now = Date.parse("2026-12-20T12:00:00.000Z");
  assert.equal(relativeAge("2026-12-20T11:46:00.000Z", now), "14m ago");
  assert.equal(relativeAge("2026-12-20T09:00:00.000Z", now), "3h ago");
  assert.equal(relativeAge("2026-12-17T12:00:00.000Z", now), "3d ago");
  assert.equal(relativeAge("2026-12-06T12:00:00.000Z", now), "2w ago");
  assert.equal(relativeAge("2026-12-20T12:00:01.000Z", now), "");
  assert.equal(relativeAge("not-a-date", now), "");
});

test("the form blocks have a truthful empty state and never invent a W/L chip", () => {
  const source = readFileSync(new URL("../src/components/team-form.tsx", import.meta.url), "utf8");
  assert.match(source, /No completed provider results yet/);
  assert.match(source, /No completed provider results in the current provider window\. Nothing is filled in here\./);
  assert.match(source, /if \(results\.length === 0\) \{\s*return \(\s*<div className="overflow-hidden rounded-xl/);
  const empty = recentForm([], { id: "avante" });
  assert.equal(empty.length, 0);
});

test("match list, match detail and team pages carry the R-155 Sheep-style presentation", () => {
  const list = readFileSync(new URL("../src/app/matches/page.tsx", import.meta.url), "utf8");
  assert.match(list, /aria-label="Match state"/);
  assert.match(list, /Schedule &amp; results/);
  assert.match(list, /relativeAge\(match\.startsAt\)/);
  assert.match(list, /<ul className="card-grid-motion">/);
  assert.match(list, /matches\.length === 0 && <EmptyState \/>/);
  const detail = readFileSync(new URL("../src/app/matches/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(detail, /match-scoreboard-enter/);
  assert.match(detail, /<section aria-labelledby="form-heading"/);
  assert.match(detail, /<TeamForm teamName=\{home\.name\} results=\{homeForm\} \/>/);
  assert.match(detail, /<TeamForm teamName=\{away\.name\} results=\{awayForm\} \/>/);
  assert.doesNotMatch(detail, /\{\(homeForm\.length > 0 \|\| awayForm\.length > 0\) &&/);
  assert.match(detail, /formSources\.length > 0 && \(\s*<CreditLine/);
  const team = readFileSync(new URL("../src/app/teams/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(team, /import \{ FormPills, TeamForm \} from "@\/components\/team-form"/);
  assert.match(team, /<FormPills teamName=\{view\.name\} results=\{form\} \/>/);
  assert.match(team, /<TeamForm teamName=\{view\.name\} results=\{form\} \/>/);
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  assert.match(css, /match-card:hover/);
  assert.match(css, /team-form-row:hover \.team-form-chevron/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  const reference = readFileSync(new URL("../docs/REFERENCE.md", import.meta.url), "utf8");
  assert.match(reference, /R-155 pass \(2026-12-20\)/);
  assert.match(reference, /pattern-only/i);
  const attribution = readFileSync(new URL("../docs/ATTRIBUTION.md", import.meta.url), "utf8");
  assert.match(attribution, /continued 2026-12-19 and 2026-12-20/);
});
