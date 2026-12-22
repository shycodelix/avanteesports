import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { tournamentCalendarRows } from "../src/lib/esports/tournament-calendar.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

const FIXTURE = [
  { id: "lec-2027", name: "LEC 2027", short: "LEC", status: "upcoming", startsAt: "2027-01-16T17:00:00.000Z", endsAt: "2027-04-11T20:00:00.000Z" },
  { id: "lck-2027", name: "LCK 2027", short: "", status: "live", startsAt: "2027-02-01T09:00:00.000Z", endsAt: "not-a-date" },
  { id: "bad-date", name: "Bad date", short: "BAD", status: "upcoming", startsAt: "soon", endsAt: "2027-03-01T00:00:00.000Z" },
  { id: "lec-2027", name: "Duplicate", short: "DUP", status: "live", startsAt: "2027-03-01T00:00:00.000Z", endsAt: "" },
  { id: "", name: "No id", short: "N", status: "upcoming", startsAt: "2027-03-02T00:00:00.000Z" },
  { id: "no-name", name: "", short: "", status: "upcoming", startsAt: "2027-03-03T00:00:00.000Z" },
  { id: "reversed", name: "Reversed", short: "REV", status: "upcoming", startsAt: "2027-05-10T00:00:00.000Z", endsAt: "2027-05-01T00:00:00.000Z" },
  null,
];

test("tournament calendar uses only supplied fixture dates and statuses", () => {
  const rows = tournamentCalendarRows(FIXTURE);
  assert.equal(rows.length, 3, "bad, duplicate, id-less, unnamed and date-less rows are dropped");
  assert.deepEqual(rows[0], {
    id: "lec-2027",
    title: "LEC",
    href: "/leagues/lec-2027",
    startsAt: "2027-01-16T17:00:00.000Z",
    endsAt: "2027-04-11T20:00:00.000Z",
    status: "upcoming",
  });
  assert.equal(rows[1].title, "LCK 2027", "falls back to the real name when short is absent");
  assert.equal(rows[1].startsAt, "2027-02-01T09:00:00.000Z");
  assert.equal(rows[1].endsAt, "", "an invalid end date is dropped, not guessed");
  assert.equal(rows[2].endsAt, "", "an end date before the start date is dropped");
  for (const row of rows) {
    assert.match(row.startsAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.doesNotMatch(row.title, /%|\bview|\brating|\bK\b/i, "no invented numbers");
  }
  assert.deepEqual(tournamentCalendarRows([]), [], "zero rows stay empty");
  assert.deepEqual(tournamentCalendarRows([null, {}]), []);
  assert.equal(tournamentCalendarRows(FIXTURE, 1).length, 1, "limit caps real rows");
});

test("home uses the tournament calendar component, hides zero rows, pattern only", () => {
  const home = read("../src/components/hub-home.tsx");
  const board = read("../src/components/tournament-calendar.tsx");
  assert.match(home, /import \{ TournamentCalendar \} from "@\/components\/tournament-calendar";/);
  assert.match(home, /<TournamentCalendar leagues=\{leagues\} \/>/);
  assert.match(board, /const rows = tournamentCalendarRows\(leagues\);/);
  assert.match(board, /if \(rows\.length === 0\) return null;/);
  assert.match(board, /<time dateTime=\{row\.startsAt\}>/);
  assert.match(board, /min-h-\[44px\]/);
  assert.doesNotMatch(home + board, /sheepesports\.com|sheep esports/i, "pattern only, no reference link or copy");
});
