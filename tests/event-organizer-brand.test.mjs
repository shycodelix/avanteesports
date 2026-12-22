import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

// Source: https://www.acervietnam.com.vn/predator-league
// The official page title and body name the organiser "Acer Việt Nam".
const source = readFileSync(new URL("../src/data/culture.ts", import.meta.url), "utf8");
const rows = source.match(/export const events: EventItem\[\] = (\[[\s\S]*?\n\]);/);
assert.ok(rows, "calendar seed is present");
const events = runInNewContext(rows[1], { avanteOrganizer: null });

test("Predator League 2027 rows keep the source's Vietnamese organiser brand", () => {
  for (const id of ["e-predator-lol-2027", "e-predator-valorant-2027"]) {
    const event = events.find((row) => row.id === id);
    assert.ok(event, id);
    assert.equal(event.organizer.name, "Acer Việt Nam", `${id} must keep the official diacritics`);
    assert.equal(event.organizer.name.normalize("NFC"), "Acer Việt Nam");
    assert.ok(event.organizer.name.normalize("NFD").replace(/[^\p{M}]/gu, "").length >= 2, "diacritics survive normalization");
    assert.equal(new URL(event.organizer.url).hostname, "www.acervietnam.com.vn");
    assert.equal(new URL(event.sourceUrl).pathname, "/predator-league");
  }
  assert.equal(
    events.some((row) => row.organizer?.name === "Acer Vietnam"),
    false,
    "no row may use the ASCII-only organiser name",
  );
});
