import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";

import { eventFilterState, filterEvents } from "../src/lib/event-filter.ts";
import { eventDayHref, overlapsEventWindow } from "../src/lib/event-window.ts";
import { formatDateRange } from "../src/lib/format.ts";
import { eventSearchTerms, matchesEventSearch } from "../src/lib/event-search.ts";
import { eventLocationLabel } from "../src/lib/event-location.ts";

// Resolve only the existing Next path aliases for the real structured-data module.
// Node 22.15+ synchronous loader hooks: https://nodejs.org/download/release/v22.15.0/docs/api/module.html
const aliases = {
  "@/lib/event-window": new URL("../src/lib/event-window.ts", import.meta.url).href,
  "@/lib/site": new URL("../src/lib/site.ts", import.meta.url).href,
};
const hook = registerHooks({ resolve(specifier, context, nextResolve) {
  return nextResolve(Object.hasOwn(aliases, specifier) ? aliases[specifier] : specifier, context);
} });
let eventsJsonLd;
try { ({ eventsJsonLd } = await import("../src/lib/structured-data.ts")); }
finally { hook.deregister(); }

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
    "e-blast-bounty-asia-open-2026", "e-blast-bounty-asia-closed-2027",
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
  assert.equal(filterEvents(fixture, state, NOW).length, 14);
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

// R-435: dates and stages from BLAST's own qualifier notice, not an assumed venue.
const OPEN = "e-blast-bounty-asia-open-2026";
const CLOSED = "e-blast-bounty-asia-closed-2027";
const QUALIFIERS = "https://blast.tv/cs/news/blast-bounty-qualifier-information-2027";
const TICKETS = "https://tickets.blast.tv/counter-strike/malta/";
const item = (row) => eventsJsonLd([row]).itemListElement[0].item;

test("R435 real seed has exactly two sourced, date-only online CS2 qualifier rows", () => {
  const online = Array.from(fixture).filter((event) => event.format === "online");
  assert.deepEqual(online.map((event) => event.id), [OPEN, CLOSED]);
  assert.equal(new Set(fixture.map((event) => event.id)).size, fixture.length);
  for (const [id, start, end] of [
    [OPEN, "2026-12-30", "2026-12-30"],
    [CLOSED, "2027-01-02", "2027-01-04"],
  ]) {
    const event = fixture.find((row) => row.id === id);
    assert.ok(event, id);
    assert.equal(event.titleId, "cs2");
    assert.equal(event.format, "online");
    assert.equal(event.startDate, start);
    assert.equal(event.endDate, end);
    assert.equal(event.sourceUrl, QUALIFIERS);
    for (const key of ["city", "country", "venue", "onlineLocationUrl", "status", "organizer", "spectatorDates"]) {
      assert.equal(Object.hasOwn(event, key), false, `${id}: no invented ${key}`);
    }
    assert.doesNotMatch(event.blurb, /\bAvante\b|\b23:59\b|\bUTC\b|\bPHT\b/i);
  }
  const open = fixture.find((event) => event.id === OPEN);
  const closed = fixture.find((event) => event.id === CLOSED);
  assert.equal(open.platform, "5E Platform");
  assert.match(open.blurb, /Hero Esports/);
  assert.equal(Object.hasOwn(closed, "platform"), false, "the closed platform is not specified");
});

test("R435 actual day, title and format filters distinguish each online qualifier from Malta LAN", () => {
  for (const [day, expected] of [
    ["2026-12-29", []], ["2026-12-30", [OPEN]], ["2026-12-31", []],
    ["2027-01-01", []], ["2027-01-02", [CLOSED]], ["2027-01-03", [CLOSED]],
    ["2027-01-04", [CLOSED]], ["2027-01-05", []],
  ]) {
    const state = eventFilterState({ format: "online", title: "cs2", day }, titles);
    assert.deepEqual(filterEvents(fixture, state, NOW).map((event) => event.id), expected, day);
  }
  assert.deepEqual(filterEvents(fixture, eventFilterState({ format: "lan", title: "cs2", day: "2026-12-30" }, titles), NOW), []);
  assert.deepEqual(filterEvents(fixture, eventFilterState({ format: "online", title: "valorant", day: "2027-01-03" }, titles), NOW), []);
  assert.deepEqual(filterEvents(fixture, eventFilterState({ format: "online", title: "cs2", q: "rest of asia" }, titles), NOW).map((event) => event.id), [OPEN]);
  assert.deepEqual(filterEvents(fixture, eventFilterState({ format: "online", title: "cs2", q: "closed qualifier" }, titles), NOW).map((event) => event.id), [CLOSED]);
  assert.deepEqual(filterEvents(fixture, eventFilterState({ q: "BLAST" }, titles), NOW).map((event) => event.id), [OPEN, CLOSED, "e-blast-bounty"]);
  assert.deepEqual(filterEvents(fixture, eventFilterState({ q: "5E" }, titles), NOW).map((event) => event.id), [OPEN]);
  for (const day of ["2027-01-14", "2027-01-20", "2027-01-24"]) {
    assert.deepEqual(filterEvents(fixture, eventFilterState({ format: "lan", title: "cs2", day, q: "blast bounty" }, titles), NOW).map((event) => event.id), ["e-blast-bounty"], day);
  }
  for (const day of ["2027-01-13", "2027-01-25"]) {
    assert.deepEqual(filterEvents(fixture, eventFilterState({ format: "lan", title: "cs2", day, q: "blast bounty" }, titles), NOW), [], day);
  }
});

test("R435 search includes a known online platform without physical fields", () => {
  const online = { name: "Asia qualifier", format: "online", platform: "5E Platform", blurb: "Open event" };
  assert.equal(matchesEventSearch(online, eventSearchTerms("5e platform")), true);
  assert.equal(matchesEventSearch(online, eventSearchTerms("Ta Qali")), false);
});

test("R435 chronological first three upcoming rows roll over at Manila midnight", () => {
  const all = filterEvents(fixture, eventFilterState({}, titles), NOW);
  for (const [now, expected] of [
    ["2026-12-27T01:00:00Z", [OPEN, CLOSED, "e-predator-lol-2027"]],
    ["2026-12-30T15:59:59Z", [OPEN, CLOSED, "e-predator-lol-2027"]],
    ["2026-12-30T16:00:00Z", [CLOSED, "e-predator-lol-2027", "e-predator-valorant-2027"]],
    ["2027-01-04T15:59:59Z", [CLOSED, "e-predator-lol-2027", "e-predator-valorant-2027"]],
    ["2027-01-04T16:00:00Z", ["e-predator-lol-2027", "e-predator-valorant-2027", "e-vct-pacific-kickoff-2027"]],
  ]) {
    const upcoming = all.filter((event) => overlapsEventWindow(event.startDate, event.endDate, now, "upcoming"));
    assert.deepEqual(upcoming.slice(0, 3).map((row) => row.id), expected, now);
  }
});

test("R435 LAN competition and spectator dates are separate and existing schema dates and location remain unchanged", () => {
  const lan = fixture.find((event) => event.id === "e-blast-bounty");
  assert.ok(lan);
  assert.equal(lan.startDate, "2027-01-14");
  assert.equal(lan.endDate, "2027-01-24");
  assert.equal(lan.sourceUrl, "https://blast.tv/cs/tournaments/blast-premier-event-1-2027");
  assert.equal(lan.status, undefined);
  const schema = item(lan);
  assert.equal(schema.startDate, "2027-01-14");
  assert.equal(schema.endDate, "2027-01-24");
  assert.equal(schema.eventAttendanceMode, "https://schema.org/OfflineEventAttendanceMode");
  assert.equal(schema.location["@type"], "Place");
  assert.equal(schema.location.name, "BLAST Arena Studios");
  assert.equal(schema.location.address.addressLocality, "Ta’ Qali");
  assert.equal(schema.location.address.addressCountry, "MT");
  assert.equal(schema.sameAs, lan.sourceUrl);
  assert.equal(lan.spectatorDates?.startDate, "2027-01-21");
  assert.equal(lan.spectatorDates?.endDate, "2027-01-24");
  assert.equal(lan.spectatorDates?.sourceUrl, TICKETS);
});

test("R435 actual online JSON-LD omits unverified locations, even if a source and platform are known", () => {
  const online = { id: "example", name: "Qualifier", format: "online", startDate: "2026-12-30", endDate: "2026-12-30", sourceUrl: QUALIFIERS, platform: "5E Platform", blurb: "An online qualifier" };
  const schema = item(online);
  assert.equal(schema.eventAttendanceMode, "https://schema.org/OnlineEventAttendanceMode");
  assert.equal(schema.sameAs, QUALIFIERS);
  assert.equal(schema.url.endsWith("/events?day=2026-12-30"), true);
  assert.equal(Object.hasOwn(schema, "location"), false);
  assert.equal(Object.hasOwn(schema, "organizer"), false);
});

test("R435 an explicit verified HTTPS virtual location is a VirtualLocation, not a Place; invalid links omit it", () => {
  // Synthetic future row, never a claimed BLAST join or stream link.
  const online = { id: "example", name: "Qualifier", format: "online", startDate: "2026-12-30", endDate: "2026-12-30", sourceUrl: QUALIFIERS, blurb: "An online qualifier" };
  const url = "https://example.test/stream";
  assert.deepEqual(item({ ...online, onlineLocationUrl: url }).location, { "@type": "VirtualLocation", url });
  const encoded = "HTTPS://example.test:8443/live%20stream?x=1#stage";
  assert.deepEqual(item({ ...online, onlineLocationUrl: encoded }).location, { "@type": "VirtualLocation", url: "https://example.test:8443/live%20stream?x=1#stage" });
  for (const bad of ["", "https://", "//example.test/stream", "https:example.test/stream", "https:///example.test/stream", "https:////example.test/stream", "https://@example.test/stream", "https:\\example.test\\stream", " https://example.test/stream ", "http://example.test/stream", "javascript:alert(1)", "https://user:pass@example.test/stream"]) {
    assert.equal(Object.hasOwn(item({ ...online, onlineLocationUrl: bad }), "location"), false, bad);
  }
});

test("R435 legacy hybrid, LAN organizer and source metadata remain physical and truthful", () => {
  const hybrid = fixture.find((event) => event.id === "e-offseason");
  const schema = item(hybrid);
  assert.equal(schema.eventAttendanceMode, "https://schema.org/MixedEventAttendanceMode");
  assert.equal(schema.location["@type"], "Place");
  assert.equal(schema.location.name, "Avante Studio");
  assert.equal(schema.location.address.addressLocality, "Cebu");
  assert.equal(schema.location.address.addressCountry, "PH");
  const predator = fixture.find((event) => event.id === "e-predator-lol-2027");
  const predSchema = item(predator);
  assert.equal(predSchema.organizer.name, "Acer Việt Nam");
  assert.equal(predSchema.organizer.url, predator.organizer.url);
  assert.equal(predSchema.sameAs, predator.sourceUrl);
  assert.equal(predSchema.location.address.addressCountry, "VN");
});


test("R435 shared location labels preserve list and home physical conventions while showing explicit online mode", () => {
  const open = fixture.find((event) => event.id === OPEN);
  const closed = fixture.find((event) => event.id === CLOSED);
  const pgl = fixture.find((event) => event.id === "e-pgl-bucharest-2027");
  const hybrid = fixture.find((event) => event.id === "e-offseason");
  assert.equal(eventLocationLabel(open), "Online · 5E Platform");
  assert.equal(eventLocationLabel(closed), "Online");
  assert.equal(eventLocationLabel(pgl), "Bucharest, RO");
  assert.equal(eventLocationLabel(pgl, { includeDuplicateVenue: true }), "Bucharest · Bucharest, RO");
  assert.equal(eventLocationLabel(hybrid), "Avante Studio · Cebu, PH");
});
