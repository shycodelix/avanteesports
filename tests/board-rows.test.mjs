/* ---------------------------------------------------------------------------
   Every board row carries its provider and a link.

   The bug this holds down: `shown[0].source` read a field the row type did not
   have, because the rail typed its matches as `Match` while the provider rows
   are `BoardMatch`. A row built from `Match` still renders — with a blank
   credit — so nothing caught it until `tsc` did.

   Two claims, both tested:
   1. `boardRows` keeps `source` from the match it was given and always produces
      a non-empty `sourceUrl`, including for a match with no `stream`.
   2. The rail builds its rows through `boardRows`, and its three lists and
      `MatchRows` are typed `BoardMatch[]`, so a row type that drops `source`
      fails `tsc` (tests/board-rows is the run-time half of that).
   --------------------------------------------------------------------------- */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { BOARD_FALLBACK_URL, boardRows } from "../src/lib/esports/board-rows.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rail = readFileSync(path.join(root, "src/components/hub-home.tsx"), "utf8");

const PROVIDERS = ["pandascore", "opendota", "liquipedia", "vlr"];
const STREAM = "https://twitch.tv/example";

/** A deterministic generator, so a failure names the same case every run. */
function cases(count) {
  let seed = 0x5eed;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  return Array.from({ length: count }, (_, i) => ({
    id: `m${i}`,
    source: PROVIDERS[Math.floor(next() * PROVIDERS.length)],
    stream: next() < 0.5 ? null : STREAM,
    fetchedAt: new Date(1_700_000_000_000 + i * 1000).toISOString(),
  }));
}

test("board rows always carry a source beside a source URL", () => {
  for (const m of cases(200)) {
    const [row] = boardRows([m], m.fetchedAt);
    assert.equal(row.source, m.source, "the row keeps the provider it came from");
    assert.ok(PROVIDERS.includes(row.source), "the source is a known provider");
    assert.equal(typeof row.sourceUrl, "string");
    assert.ok(row.sourceUrl.length > 0, "a rendered row always has a link");
  }
});

test("a row with no stream still has a link, and it is the board's own page", () => {
  // A live match without a stream tag is the case that makes `m.stream ??` matter.
  const [row] = boardRows([{ id: "m", source: "opendota", stream: null }], "2026-01-01T00:00:00.000Z");
  assert.equal(row.sourceUrl, BOARD_FALLBACK_URL);
});

test("the rail renders only rows built by boardRows", () => {
  assert.match(rail, /const shown = boardRows\(tab === "schedule" \? schedule : results, fetchedAt\)/);
  assert.doesNotMatch(rail, /const shown = \(tab/, "the map moved into boardRows; a copy here would drift");
  for (const field of ["schedule", "results", "live"]) {
    assert.match(
      rail,
      new RegExp(`\\b${field}: BoardMatch\\[\\]`),
      `${field} is a list of provider rows, not Match rows`,
    );
  }
  assert.match(rail, /function MatchRows\(\{ matches \}: \{ matches: BoardMatch\[\] \}\)/);
});
