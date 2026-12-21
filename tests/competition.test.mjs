import assert from "node:assert/strict";
import test from "node:test";
import { mapOpenDotaMatch, mapPandaScoreMatch } from "../src/lib/esports/normalize.ts";
import { competitionKey, competitions } from "../src/lib/competition.ts";

test("a league slug is not a provider ID, even when all names match", () => {
  const rows = [45, 46, undefined, "45", 0].map((leagueid, i) => mapOpenDotaMatch({
    leagueid, match_id: i+1, league_name: "Summer Cup", start_time: 1800000000,
    radiant_name: "Ruby", dire_name: "Violet", duration: 600,
  }));
  assert.deepEqual(rows.map(row => row.competitionId), ["45", "46", undefined, "45", undefined]);
  const key = "opendota:dota-2:45";
  const { options, selected } = competitions(rows, key);
  assert.equal(options.length, 2);
  assert.equal(new Set(options.map(o => o.label)).size, 2);
  assert.deepEqual(rows.filter(row => competitionKey(row) === selected), [rows[0], rows[3]]);
  for (const query of [[key], [key,key], "stale", "Summer Cup"]) {
    assert.equal(competitions(rows, query).selected, undefined);
  }
  assert.deepEqual(competitions([], key), {options: [], selected: undefined});
});

test("PandaScore keeps its existing tournament join without crossing feeds or games", () => {
  const raw = { id: 21, tournament: {id: 45}, begin_at: "2027-01-01T12:00:00Z",
    opponents: ["Red", "Blue"].map(name => ({opponent:{name}})) };
  const dota = mapPandaScoreMatch(raw, "dota-2");
  assert.equal(dota.tournamentId, "ps-45");
  assert.equal(competitionKey(dota), "pandascore:dota-2:45");
  assert.equal(competitionKey(mapPandaScoreMatch(raw, "cs2")), "pandascore:cs2:45");
  assert.equal(competitionKey(mapPandaScoreMatch({...raw, tournament:{name:"Cup"}}, "cs2")), undefined);
});
