import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("match centre page imports and uses the visible match-center module", () => {
  assert.ok(existsSync(new URL("src/lib/match-center.ts", root)), "src/lib/match-center.ts must exist for the wired pages");
  const page = read("src/app/matches/page.tsx");
  assert.match(page, /from "@\/lib\/match-center"/);
  assert.match(page, /matchCenterBuckets\(/);
  assert.match(page, /filterMatchCenter\(/);
  assert.match(page, /matchCenterCounts\(/);
  assert.match(page, /const live = matchCenter\.live;/);
  assert.match(page, /const upcoming = matchCenter\.upcoming;/);
  assert.match(page, /const results = matchCenter\.completed/);
});

test("match detail page shows board counts from the match-center module", () => {
  const page = read("src/app/matches/[id]/page.tsx");
  assert.match(page, /from "@\/lib\/match-center"/);
  assert.match(page, /matchCenterBuckets\(/);
  assert.match(page, /matchCenterCounts\(/);
  assert.match(page, /boardCounts\.sections\.map\(/);
});
