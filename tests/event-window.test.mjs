import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { calendarDayRail, inEventWindow, manilaDay, overlapsEventWindow, spansDay } from "../src/lib/event-window.ts";

test("live calendar presets use a request-time reference instead of the frozen editorial seed", () => {
  const page = readFileSync(new URL("../src/app/events/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /SEED_NOW/);
  assert.equal(inEventWindow("2026-11-28T12:00:00+08:00", "2026-12-18T03:00:00Z", "month"), false);
  assert.equal(inEventWindow("2026-12-30T12:00:00+08:00", "2026-12-18T03:00:00Z", "month"), true);
});

test("relative filters and shared day links use Manila dates at midnight", () => {
  const nextDay = "2026-12-31T16:00:00Z"; // January 1 in Manila.
  assert.equal(inEventWindow("2026-12-31T15:59:00Z", nextDay, "30d"), false);
  assert.equal(inEventWindow("2027-01-30T16:00:00Z", nextDay, "30d"), true);
  assert.equal(inEventWindow("2027-01-31T16:00:00Z", nextDay, "30d"), false);
  assert.equal(spansDay("2026-12-31T15:00:00Z", nextDay, "2027-01-01"), true);
});

test("organizer-verified calendar entries expose sources, not guessed ticket or roster claims", () => {
  const source = readFileSync(new URL("../src/data/culture.ts", import.meta.url), "utf8");
  const rows = source.match(/export const events: EventItem\[\] = (\[[\s\S]*?\n\]);/);
  assert.ok(rows, "calendar seed is present");
  const events = runInNewContext(rows[1], { avanteOrganizer: null });
  assert.equal(events.find(({ id }) => id === "e-open-day")?.draft, true);
  assert.ok(!events.some(({ id }) => ["e-lec-opening", "e-katowice"].includes(id)));
  for (const [id, start, end, host] of [
    ["e-predator-lol-2027", "2027-01-09", "2027-01-09", "www.acervietnam.com.vn"],
    ["e-predator-valorant-2027", "2027-01-10", "2027-01-10", "www.acervietnam.com.vn"],
    ["e-vct-pacific-kickoff-2027", "2027-01-11", "2027-01-31", "valorantesports.com"],
    ["e-m8-knockouts", "2027-01-14", "2027-01-19", "en.moonton.com"],
    ["e-blast-bounty", "2027-01-14", "2027-01-24", "blast.tv"],
    ["e-pgl-bucharest-2027", "2027-01-17", "2027-01-24", "www.pglesports.com"],
    ["e-iem-krakow", "2027-01-27", "2027-02-07", "pro.eslgaming.com"],
    ["e-rlcs-worlds", "2026-09-15", "2026-09-20", "www.rocketleague.com"],
  ]) {
    const event = events.find((row) => row.id === id);
    assert.ok(event, id);
    assert.equal(event.startDate, start);
    assert.equal(event.endDate, end);
    assert.equal(new URL(event.sourceUrl).hostname, host);
    assert.equal(event.status, undefined);
    assert.doesNotMatch(event.blurb, /Avante|sold out/i);
  }
  const final = events.find(({ id }) => id === "e-kespa");
  assert.equal(final.name, "2026 LoL KeSPA Cup Final");
  assert.equal(final.startDate, "2026-08-18");
  assert.equal(final.endDate, "2026-08-18");
  assert.equal(final.city, "Daejeon");
  assert.equal(final.venue, "Daejeon Esports Arena");
  assert.equal(final.organizer.name, "Korea e-Sports Association");
  assert.equal(final.sourceUrl, "https://e-sports.or.kr/news/media_view?brd_id=3BTO40NX0001");
  assert.equal(final.status, undefined);
  assert.equal(spansDay(final.startDate, final.endDate, "2026-08-18"), true);
  assert.equal(spansDay(final.startDate, final.endDate, "2026-11-25"), false);
  assert.equal(overlapsEventWindow(final.startDate, final.endDate, "2026-12-19T00:00:00Z", "upcoming"), false);
  assert.equal(overlapsEventWindow(final.startDate, final.endDate, "2026-12-19T00:00:00Z", "all"), true);
  const bucharest = events.find(({ id }) => id === "e-pgl-bucharest-2027");
  assert.equal(bucharest.titleId, "cs2");
  assert.equal(bucharest.format, "lan");
  assert.equal(bucharest.city, "Bucharest");
  assert.equal(bucharest.organizer.name, "PGL");
  assert.equal(spansDay(bucharest.startDate, bucharest.endDate, "2027-01-17"), true);
  assert.equal(spansDay(bucharest.startDate, bucharest.endDate, "2027-01-16"), false);
  const lolFinal = events.find(({ id }) => id === "e-predator-lol-2027");
  const valorantFinal = events.find(({ id }) => id === "e-predator-valorant-2027");
  assert.ok(lolFinal);
  assert.ok(valorantFinal);
  assert.equal(lolFinal.titleId, "league-of-legends");
  assert.equal(valorantFinal.titleId, "valorant");
  assert.equal(lolFinal.format, "lan");
  assert.equal(valorantFinal.format, "lan");
  assert.equal(lolFinal.venue, "Phu Tho Indoor Stadium");
  assert.equal(valorantFinal.venue, "Phu Tho Indoor Stadium");
  assert.equal(lolFinal.city, "Ho Chi Minh City");
  assert.equal(lolFinal.country, "VN");
  assert.equal(lolFinal.organizer.name, "Acer Việt Nam");
  assert.equal(lolFinal.organizer.url, "https://www.acervietnam.com.vn/");
  assert.equal(lolFinal.sourceUrl, "https://www.acervietnam.com.vn/predator-league");
  assert.equal(valorantFinal.sourceUrl, "https://www.acervietnam.com.vn/predator-league");
  assert.equal(spansDay(lolFinal.startDate, lolFinal.endDate, "2027-01-09"), true);
  assert.equal(valorantFinal.startDate, "2027-01-10");
  assert.equal(valorantFinal.endDate, "2027-01-10");
  assert.equal(spansDay(valorantFinal.startDate, valorantFinal.endDate, "2027-01-10"), true);
  assert.equal(spansDay(lolFinal.startDate, lolFinal.endDate, "2027-01-06"), false);
  assert.equal(spansDay(valorantFinal.startDate, valorantFinal.endDate, "2027-01-07"), false);
});

test("calendar presets include events that overlap the window, not only those ending inside it", () => {
  const now = "2026-12-18T09:00:00Z";
  assert.equal(overlapsEventWindow("2027-01-14", "2027-01-24", now, "30d"), true);
  assert.equal(overlapsEventWindow("2027-01-18", "2027-01-24", now, "30d"), false);
  assert.equal(overlapsEventWindow("2026-12-31", "2027-01-03", now, "month"), true);
  assert.equal(overlapsEventWindow("2026-12-11", "2026-12-17", now, "month"), false);
  assert.equal(overlapsEventWindow("2026-12-11", "2027-02-01", now, "month"), true);
});

test("event searches ignore accents and match terms across the event name and place",async()=>{
  const {eventSearchTerms, matchesEventSearch}=await import("../src/lib/event-search.ts");
  const krakow={name:"IEM Kraków 2027",city:"Kraków",country:"Poland",venue:"TAURON Arena",blurb:"Arena finals."};
  assert.deepEqual(eventSearchTerms("  KRAKOW   Tauron "),["krakow","tauron"]);
  assert.equal(matchesEventSearch(krakow,eventSearchTerms("TAURON krakow Poland")),true);
  assert.equal(matchesEventSearch(krakow,eventSearchTerms("kraków berlin")),false);
  assert.equal(matchesEventSearch(krakow,eventSearchTerms("  ")),true);
  assert.ok(eventSearchTerms("z".repeat(2000))[0].length<=120);
});

test("unbounded upcoming window keeps the whole end day, then drops the event at Manila midnight", () => {
  const start = "2027-01-14";
  const end = "2027-01-19";
  assert.equal(overlapsEventWindow(start, end, "2027-01-19T15:59:59Z", "upcoming"), true);
  assert.equal(overlapsEventWindow(start, end, "2027-01-19T16:00:00Z", "upcoming"), false);
  assert.equal(overlapsEventWindow("2027-05-01", "2027-05-02", "2027-01-19T16:00:00Z", "upcoming"), true);
  assert.equal(overlapsEventWindow(start, end, "2027-01-19T16:00:00Z", "all"), true);
  assert.equal(overlapsEventWindow("invalid", end, "2027-01-19T15:59:59Z", "upcoming"), false);
});

test("a seven-day match rail uses PHT kickoff dates across midnight and year boundaries", () => {
  const rail = calendarDayRail("2027-01-01", [
    "2026-12-31T15:59:59Z",
    "2026-12-31T16:00:00Z",
    "2027-01-01T15:59:59Z",
    "2027-01-01T16:00:00Z",
    "not scheduled",
  ]);
  assert.deepEqual(rail.days.map(({ day, count }) => [day, count]), [
    ["2026-12-29", 0], ["2026-12-30", 0], ["2026-12-31", 1], ["2027-01-01", 2],
    ["2027-01-02", 1], ["2027-01-03", 0], ["2027-01-04", 0],
  ]);
  assert.equal(manilaDay("2026-12-31T16:00:00Z"), "2027-01-01");
});

test("date rail jumps only to the nearest known fixtures outside the visible dates", () => {
  const rail = calendarDayRail("2028-02-29", [
    "2028-04-12T00:00:00Z", "2028-02-18T00:00:00Z",
    "2028-03-08T00:00:00Z", "2028-02-25T00:00:00Z",
  ]);
  assert.equal(rail.earlier, "2028-02-25");
  assert.equal(rail.later, "2028-03-08");
  assert.equal(rail.days.at(1).day, "2028-02-27");
  assert.equal(rail.days.at(-1).day, "2028-03-03");
  assert.equal(calendarDayRail("2027-02-29", []).days.length, 0);
  assert.equal(calendarDayRail("2027-01-01", []).earlier, undefined);
  assert.equal(calendarDayRail("2027-01-01", []).later, undefined);
});
