import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

import { eventFilterState, filterEvents } from "../src/lib/event-filter.ts";
import { eventDayHref } from "../src/lib/event-window.ts";
import { formatDateRange } from "../src/lib/format.ts";

const source = readFileSync(new URL("../src/data/culture.ts", import.meta.url), "utf8");
const rows = source.match(/export const events: EventItem\[\] = (\[[\s\S]*?\n\]);/);
assert.ok(rows, "calendar seed is present");
const fixture = runInNewContext(rows[1], { avanteOrganizer: null });
const titles = ["league-of-legends", "valorant", "cs2", "rocket-league", "dota-2", "mobile-legends", "tekken-8"];
const NOW = "2026-12-20T09:00:00Z";

test("the filter uses the existing fixture data and never publishes a draft", () => {
  const state = eventFilterState({}, titles);
  const events = filterEvents(fixture, state, NOW);
  assert.deepEqual(events.map((event) => event.id), [
    "e-kespa", "e-rlcs-worlds", "e-invitational", "e-offseason", "e-craft-night",
    "e-predator-lol-2027", "e-predator-valorant-2027",
    "e-vct-pacific-kickoff-2027", "e-m8-knockouts", "e-blast-bounty",
    "e-pgl-bucharest-2027", "e-iem-krakow",
  ]);
  assert.ok(!events.some((event) => event.draft));
  assert.equal(events.length, fixture.filter((event) => !event.draft).length);
});

test("format and title narrow the same fixture rows and combine without losing a match", () => {
  const cs2 = filterEvents(fixture, eventFilterState({ format: "lan", title: "cs2" }, titles), NOW);
  assert.deepEqual(cs2.map((event) => event.id), ["e-blast-bounty", "e-pgl-bucharest-2027", "e-iem-krakow"]);
  const hybrid = filterEvents(fixture, eventFilterState({ format: "hybrid" }, titles), NOW);
  assert.deepEqual(hybrid.map((event) => event.id), ["e-offseason"]);
  const valorant = filterEvents(fixture, eventFilterState({ title: "valorant" }, titles), NOW);
  assert.deepEqual(valorant.map((event) => event.id), ["e-offseason", "e-predator-valorant-2027", "e-vct-pacific-kickoff-2027"]);
});

test("unknown query values fall back to the unfiltered view, not a chip", () => {
  const state = eventFilterState({ format: "bogus", title: "not-a-title", when: "never", day: "2027-02-29" }, titles);
  assert.equal(state.format, "all");
  assert.equal(state.titleId, "all");
  assert.equal(state.when, "all");
  assert.equal(state.day, undefined);
  assert.equal(state.q, "");
  assert.equal(filterEvents(fixture, state, NOW).length, 12);
});

test("a day wins over when; Manila overlap and accent-free search apply to fixture rows", () => {
  const day = filterEvents(fixture, eventFilterState({ day: "2027-01-20", when: "month" }, titles), NOW);
  assert.deepEqual(day.map((event) => event.id), ["e-vct-pacific-kickoff-2027", "e-blast-bounty", "e-pgl-bucharest-2027"]);
  const krakow = filterEvents(fixture, eventFilterState({ q: "  KRAKOW   tauron " }, titles), NOW);
  assert.deepEqual(krakow.map((event) => event.id), ["e-iem-krakow"]);
  const nextMonth = filterEvents(fixture, eventFilterState({ when: "30d" }, titles), NOW);
  assert.ok(nextMonth.some((event) => event.id === "e-blast-bounty"));
  assert.ok(!nextMonth.some((event) => event.id === "e-iem-krakow"));
  assert.ok(!nextMonth.some((event) => event.id === "e-kespa"));
});

test("Predator search finds both finals; title and day isolate one; LAN matches and online does not", () => {
  const lol = fixture.find((event) => event.id === "e-predator-lol-2027");
  const valorant = fixture.find((event) => event.id === "e-predator-valorant-2027");
  for (const [event, titleId, day] of [
    [lol, "league-of-legends", "2027-01-09"],
    [valorant, "valorant", "2027-01-10"],
  ]) {
    assert.ok(event);
    assert.equal(event.titleId, titleId);
    assert.equal(event.format, "lan");
    assert.equal(event.startDate, day);
    assert.equal(event.endDate, day);
    assert.equal(event.city, "Ho Chi Minh City");
    assert.equal(event.country, "VN");
    assert.equal(event.venue, "Phu Tho Indoor Stadium");
    assert.equal(event.organizer.name, "Acer Việt Nam");
    assert.equal(new URL(event.organizer.url).hostname, "www.acervietnam.com.vn");
    assert.equal(new URL(event.sourceUrl).hostname, "www.acervietnam.com.vn");
    assert.equal(new URL(event.sourceUrl).pathname, "/predator-league");
    assert.equal(event.status, undefined);
    assert.doesNotMatch(event.blurb, /Avante|sold out/i);
  }
  const search = filterEvents(fixture, eventFilterState({ q: "predator league" }, titles), NOW);
  assert.deepEqual(search.map((event) => event.id), [
    "e-predator-lol-2027",
    "e-predator-valorant-2027",
  ]);
  assert.deepEqual(
    filterEvents(fixture, eventFilterState({ title: "league-of-legends", day: "2027-01-09" }, titles), NOW).map((event) => event.id),
    ["e-predator-lol-2027"],
  );
  assert.deepEqual(
    filterEvents(fixture, eventFilterState({ title: "valorant", day: "2027-01-10" }, titles), NOW).map((event) => event.id),
    ["e-predator-valorant-2027"],
  );
  for (const [title, day, expected] of [
    ["league-of-legends", "2027-01-09", "e-predator-lol-2027"],
    ["valorant", "2027-01-10", "e-predator-valorant-2027"],
  ]) {
    assert.deepEqual(
      filterEvents(fixture, eventFilterState({ title, q: "predator" }, titles), NOW).map((event) => event.id),
      [expected],
    );
    assert.deepEqual(
      filterEvents(fixture, eventFilterState({ day, q: "predator" }, titles), NOW).map((event) => event.id),
      [expected],
    );
  }
  const lan = filterEvents(fixture, eventFilterState({ format: "lan", q: "predator" }, titles), NOW);
  assert.deepEqual(lan.map((event) => event.id), [
    "e-predator-lol-2027",
    "e-predator-valorant-2027",
  ]);
  assert.deepEqual(
    filterEvents(fixture, eventFilterState({ format: "online", q: "predator" }, titles), NOW),
    [],
  );
  for (const day of ["2027-01-06", "2027-01-07"]) {
    assert.deepEqual(
      filterEvents(fixture, eventFilterState({ day }, titles), NOW),
      [],
      `closed group day ${day} is not a public calendar row`,
    );
  }
  assert.deepEqual(
    filterEvents(fixture, eventFilterState({ q: "phu tho" }, titles), NOW).map((event) => event.id),
    ["e-predator-lol-2027", "e-predator-valorant-2027"],
  );
  assert.equal(eventDayHref(lol.startDate), "/events?day=2027-01-09");
  assert.equal(eventDayHref(valorant.startDate), "/events?day=2027-01-10");
  assert.equal(formatDateRange(lol.startDate, lol.endDate), "9 Jan 2027");
  assert.equal(formatDateRange(valorant.startDate, valorant.endDate), "10 Jan 2027");
});

test("the events page passes only validated values to FilterBar", () => {
  const page = readFileSync(new URL("../src/app/events/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /current=\{\{[^}]*params\.format/);
  assert.match(page, /filterEvents\(/);
  assert.match(page, /eventFilterState\(/);
});
