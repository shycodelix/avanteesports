import assert from "node:assert/strict";
import { createRequire } from "node:module";
import Module from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { mapOpenDotaMatch, mapPandaScoreMatch } from "../src/lib/esports/normalize.ts";
import { competitionKey, competitions } from "../src/lib/competition.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");

const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  const mapped = request.startsWith("@/") ? path.join(root, "src", request.slice(2)) : request;
  return originalResolveFilename.call(this, mapped, parent, isMain, options);
};

require.extensions[".ts"] = (loaded, filename) => {
  const source = require("node:fs").readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  loaded._compile(compiled, filename);
};

function pandaMatch({
  id,
  status = "not_started",
  beginAt = null,
  scheduledAt = null,
  home = { teamId: String(id), name: `Home ${id}` },
  away = { teamId: String(id).padStart(4, "0"), name: `Away ${id}` },
  homeScore = null,
  awayScore = null,
  forfeit = false,
  tournamentId = 77,
  tournamentName = "Fixture Cup",
}) {
  return {
    id,
    status,
    forfeit,
    begin_at: beginAt,
    scheduled_at: scheduledAt,
    tournament: { id: tournamentId, name: tournamentName },
    league: { name: "Fixture League" },
    serie: { full_name: "Fixture Series" },
    videogame: { id: 3, slug: "cs-go" },
    opponents: [
      { opponent: { id: home.teamId, name: home.name } },
      { opponent: { id: away.teamId, name: away.name } },
    ],
    results:
      homeScore === null && awayScore === null
        ? []
        : [
            { team_id: home.teamId, score: homeScore ?? 0 },
            { team_id: away.teamId, score: awayScore ?? 0 },
          ],
    streams_list: [],
  };
}

function isoAt(hour) {
  return new Date(Date.UTC(2027, 0, 1, hour)).toISOString();
}

async function boardWithPandaScoreFixtures() {
  const upcoming = [
    // Stale postponed clock and same-ID confirmed reschedule.
    pandaMatch({ id: 204, status: "postponed", scheduledAt: "2026-12-30T00:00:00Z" }),
    pandaMatch({ id: 201, status: "canceled", scheduledAt: "2026-12-31T00:00:00Z" }),
    pandaMatch({
      id: 202,
      status: "canceled",
      scheduledAt: "2026-12-31T01:00:00Z",
      forfeit: true,
      home: { teamId: "201", name: "Canceled Home" },
      away: { teamId: "202", name: "Canceled Away" },
      homeScore: 2,
      awayScore: 0,
    }),
    pandaMatch({ id: 203, status: "postponed", scheduledAt: "2026-12-31T02:00:00Z" }),
    pandaMatch({ id: 205, status: "canceled", scheduledAt: "2027-01-03T00:00:00Z", forfeit: true }),
    ...Array.from({ length: 11 }, (_, index) =>
      pandaMatch({
        id: index + 1,
        status: "not_started",
        beginAt: isoAt(index),
        home: { teamId: `home-${index + 1}`, name: `Genuine Home ${index + 1}` },
        away: { teamId: `away-${index + 1}`, name: `Genuine Away ${index + 1}` },
      }),
    ),
    pandaMatch({
      id: 204,
      status: "not_started",
      beginAt: isoAt(11),
      scheduledAt: "2026-12-30T00:00:00Z",
      home: { teamId: "home-204", name: "Rescheduled Home" },
      away: { teamId: "away-204", name: "Rescheduled Away" },
    }),
  ];

  const running = [
    pandaMatch({ id: 101, status: "running", beginAt: "2026-12-27T10:00:00Z" }),
    pandaMatch({ id: 206, status: "canceled", scheduledAt: "2026-12-27T09:00:00Z" }),
    pandaMatch({ id: 207, status: "postponed", scheduledAt: "2026-12-27T08:00:00Z" }),
  ];

  const past = [
    pandaMatch({
      id: 301,
      status: "finished",
      beginAt: "2026-12-20T10:00:00Z",
      home: { teamId: "301", name: "Played Home" },
      away: { teamId: "302", name: "Played Away" },
      homeScore: 2,
      awayScore: 1,
    }),
    pandaMatch({
      id: 208,
      status: "canceled",
      scheduledAt: "2026-12-21T10:00:00Z",
      home: { teamId: "401", name: "Canceled Past Home" },
      away: { teamId: "402", name: "Canceled Past Away" },
      homeScore: 2,
      awayScore: 0,
    }),
    pandaMatch({
      id: 209,
      status: "canceled",
      scheduledAt: "2026-12-22T10:00:00Z",
      forfeit: true,
      home: { teamId: "403", name: "Forfeit Home" },
      away: { teamId: "404", name: "Forfeit Away" },
      homeScore: 2,
      awayScore: 0,
    }),
    pandaMatch({
      id: 210,
      status: "postponed",
      scheduledAt: "2026-12-23T10:00:00Z",
      home: { teamId: "405", name: "Postponed Home" },
      away: { teamId: "406", name: "Postponed Away" },
      homeScore: 1,
      awayScore: 1,
    }),
  ];

  const tournament = {
    id: 77,
    name: "Fixture Cup",
    slug: "fixture-cup",
    begin_at: "2026-12-01T00:00:00Z",
    end_at: "2027-02-01T00:00:00Z",
    videogame: { id: 3, slug: "cs-go" },
    league: { name: "Fixture League" },
    teams_count: 8,
  };

  const json = (value) =>
    new Response(JSON.stringify(value), {
      status: 200,
      headers: { "content-type": "application/json" },
    });

  const previousFetch = globalThis.fetch;
  const previousToken = process.env.PANDASCORE_TOKEN;
  const previousLive = process.env.ESPORTS_LIVE;
  process.env.PANDASCORE_TOKEN = "pandascore-fixture-test-token";
  process.env.ESPORTS_LIVE = "1";
  globalThis.fetch = async (rawUrl) => {
    const { pathname } = new URL(String(rawUrl));
    if (pathname === "/videogames") return json([{ id: 3, slug: "cs-go", name: "CS2" }]);
    if (pathname === "/matches/running") return json(running);
    if (pathname === "/matches/upcoming") return json(upcoming);
    if (pathname === "/matches/past") return json(past);
    if (pathname === "/tournaments/upcoming") return json([tournament]);
    if (pathname === "/tournaments/running" || pathname === "/tournaments/past") return json([]);
    if (pathname.endsWith("/proMatches")) return json([]);
    return json([]);
  };

  try {
    for (const key of Object.keys(require.cache)) {
      if (key.startsWith(path.join(root, "src"))) delete require.cache[key];
    }
    const { getLiveBoard } = require("../src/lib/esports/index.ts");
    return await getLiveBoard();
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.PANDASCORE_TOKEN;
    else process.env.PANDASCORE_TOKEN = previousToken;
    if (previousLive === undefined) delete process.env.ESPORTS_LIVE;
    else process.env.ESPORTS_LIVE = previousLive;
  }
}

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

test("canceled and postponed PandaScore rows do not map to playable fixtures", () => {
  const canceled = mapPandaScoreMatch(
    pandaMatch({ id: 201, status: "canceled", scheduledAt: "2026-12-31T00:00:00Z" }),
  );
  const canceledForfeit = mapPandaScoreMatch(
    pandaMatch({
      id: 202,
      status: "canceled",
      scheduledAt: "2026-12-31T01:00:00Z",
      forfeit: true,
      homeScore: 2,
      awayScore: 0,
    }),
  );
  const postponed = mapPandaScoreMatch(
    pandaMatch({ id: 203, status: "postponed", scheduledAt: "2026-12-31T02:00:00Z" }),
  );
  assert.equal(canceled, null);
  assert.equal(canceledForfeit, null);
  assert.equal(postponed, null);

  for (const [status, expected] of [
    ["not_started", "upcoming"],
    ["running", "live"],
    ["finished", "completed"],
  ]) {
    const mapped = mapPandaScoreMatch(
      pandaMatch({ id: 9001, status, beginAt: isoAt(0) }),
    );
    assert.equal(mapped?.id, "ps-9001");
    assert.equal(mapped?.status, expected);
  }

  const stale = mapPandaScoreMatch(
    pandaMatch({ id: 204, status: "postponed", scheduledAt: "2026-12-30T00:00:00Z" }),
  );
  const rescheduled = mapPandaScoreMatch(
    pandaMatch({
      id: 204,
      status: "not_started",
      beginAt: isoAt(11),
      scheduledAt: "2026-12-30T00:00:00Z",
    }),
  );
  assert.equal(stale, null);
  assert.equal(rescheduled?.id, "ps-204");
  assert.equal(rescheduled?.startsAt, isoAt(11));
});

test("canceled and postponed PandaScore rows do not enter any board rail or change records and schedules", async () => {
  const board = await boardWithPandaScoreFixtures();
  const badIds = new Set([
    "ps-201",
    "ps-202",
    "ps-203",
    "ps-205",
    "ps-206",
    "ps-207",
    "ps-208",
    "ps-209",
    "ps-210",
  ]);

  assert.deepEqual(board.live.map((match) => match.id), ["ps-101"]);
  assert.equal(board.upcoming.length, 12);
  assert.deepEqual(
    board.upcoming.map((match) => match.id),
    [...Array.from({ length: 11 }, (_, index) => `ps-${index + 1}`), "ps-204"],
  );
  const upcomingReschedule = board.upcoming.filter((match) => match.id === "ps-204");
  assert.equal(upcomingReschedule.length, 1);
  assert.equal(upcomingReschedule[0]?.startsAt, isoAt(11));
  assert.deepEqual(board.results.map((match) => match.id), ["ps-301"]);

  for (const rail of [board.live, board.upcoming, board.results]) {
    assert.equal(rail.some((match) => badIds.has(match.id)), false);
  }

  const rounds = board.tournaments.find((item) => item.id === "ps-77")?.rounds ?? [];
  const scheduled = rounds.flatMap((round) => round.matches);
  assert.equal(scheduled.some((match) => badIds.has(match.id)), false);
  const scheduledReschedule = scheduled.filter((match) => match.id === "ps-204");
  assert.equal(scheduledReschedule.length, 1);
  assert.equal(scheduledReschedule[0]?.startsAt, isoAt(11));
  assert.ok(scheduled.some((match) => match.id === "ps-101"));
  assert.ok(scheduled.some((match) => match.id === "ps-301"));

  const playedHome = board.teamRecords.find((record) => record.teamId === "ps-team-301");
  const playedAway = board.teamRecords.find((record) => record.teamId === "ps-team-302");
  assert.equal(playedHome?.played, 1);
  assert.equal(playedHome?.wins, 1);
  assert.equal(playedAway?.played, 1);
  assert.equal(playedAway?.losses, 1);
  for (const teamId of ["ps-team-401", "ps-team-402", "ps-team-403", "ps-team-404", "ps-team-405", "ps-team-406"]) {
    assert.equal(board.teamRecords.some((record) => record.teamId === teamId), false);
  }
});
