import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { filterEvents, eventFilterState } from "../src/lib/event-filter.ts";

const source = readFileSync(new URL("../src/data/culture.ts", import.meta.url), "utf8");
const rows = source.match(/export const events: EventItem\[\] = (\[[\s\S]*?\n\]);/);
assert.ok(rows, "calendar seed is present");
const fixture = runInNewContext(rows[1], { avanteOrganizer: null });
const titles = ["league-of-legends", "valorant"];
const NOW = "2026-12-21T09:00:00Z";

test("R-193: Predator League 2027 finals use organizer-sourced dates only", () => {
  const expected = [
    ["e-predator-lol-2027", "league-of-legends", "2027-01-09", /League of Legends/i, /6 January|06\/01|group stage/i],
    ["e-predator-valorant-2027", "valorant", "2027-01-10", /VALORANT/i, /7 January|07\/01|group stage/i],
  ];
  for (const [id, titleId, date, game, stage] of expected) {
    const event = fixture.find((row) => row.id === id);
    assert.ok(event, `${id} is listed`);
    assert.equal(event.titleId, titleId);
    assert.equal(event.startDate, date);
    assert.equal(event.endDate, date);
    assert.equal(event.format, "lan");
    assert.equal(event.city, "Ho Chi Minh City");
    assert.equal(event.country, "VN");
    assert.equal(event.venue, "Phu Tho Indoor Stadium");
    assert.equal(event.organizer?.name, "Acer Việt Nam"); // official source title: https://www.acervietnam.com.vn/predator-league
    assert.equal(new URL(event.organizer.url).hostname, "www.acervietnam.com.vn");
    assert.equal(event.sourceUrl, "https://www.acervietnam.com.vn/predator-league");
    assert.equal(event.draft, undefined);
    assert.equal(event.status, undefined, "no invented ticket status");
    assert.match(event.name, game);
    assert.match(event.blurb, stage, "the separate closed group stage is named plainly");
    // No invented start times, teams, stream or prize claims.
    const text = `${event.name} ${event.blurb}`;
    assert.doesNotMatch(text, /\b\d{1,2}:\d{2}\b|\b(?:AM|PM)\b/i, "no invented time");
    assert.doesNotMatch(text, /twitch|youtube|stream(?:ed|ing)?\s+(?:live|on)|watch live/i, "no invented stream");
    assert.doesNotMatch(text, /T1|G2|Gen\.?G|Paper Rex|Team Secret|Fnatic|ONIC|RRQ/i, "no invented teams");
    assert.doesNotMatch(text, /\$\s?\d|prize pool/i, "no invented prize");
  }
});

test("R-193: both finals appear in the public filtered calendar, one day each", () => {
  const state = eventFilterState({ format: "lan" }, titles.concat(["cs2", "rocket-league", "dota-2", "mobile-legends", "tekken-8"]));
  const events = filterEvents(fixture, state, NOW);
  const ids = events.map((event) => event.id);
  assert.ok(ids.includes("e-predator-lol-2027"));
  assert.ok(ids.includes("e-predator-valorant-2027"));
  assert.ok(ids.indexOf("e-predator-lol-2027") < ids.indexOf("e-predator-valorant-2027"));
  assert.ok(ids.indexOf("e-predator-valorant-2027") < ids.indexOf("e-vct-pacific-kickoff-2027"));
});
