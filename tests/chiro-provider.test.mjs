import assert from "node:assert/strict";
import Module from "node:module";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

// The same TS harness the web-extractor tests use: the provider is TypeScript,
// and these tests pin its pure parsing layer against fixtures typed here, so a
// chiro shape change fails CI instead of a live read.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");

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

const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  const mapped = request.startsWith("@/") ? path.join(root, "src", request.slice(2)) : request;
  return originalResolveFilename.call(this, mapped, parent, isMain, options);
};

const chiro = require("../src/lib/esports/providers/chiro.ts");
const { parseCsv, rankPlayerRows, readPointer, readPlayerShards } = chiro;

test("parseCsv keeps quoted commas and drops the trailing newline's empty row", () => {
  const rows = parseCsv('player_id,player\n1,"Reyna, main"\n2,sova\n');
  assert.deepEqual(rows, [
    ["player_id", "player"],
    ["1", "Reyna, main"],
    ["2", "sova"],
  ]);
});

test("parseCsv keeps an escaped quote inside a quoted field", () => {
  const rows = parseCsv('a,b\n"He said ""gg""",ok\n');
  assert.deepEqual(rows, [
    ["a", "b"],
    ['He said "gg"', "ok"],
  ]);
});

const HEADER = "player_id,player,team,region,rating,acs,k,d,kast,adr,won";
const row = (id, player, team, region, rating, acs, k, d, kast, adr, won) =>
  `${id},${player},${team},${region},${rating},${acs},${k},${d},${kast},${adr},${won}`;

/** One month of rows: alpha ranks, beta and gamma fall under the map cut. */
function monthRows() {
  const rows = [HEADER];
  for (let index = 0; index < 7; index += 1) {
    rows.push(row(1, "alpha", "Sentinels", "BR", 1.2 + index * 0.01, 150 + index, 20 + index, 10 + index, 60 + index, 130 + index, index % 2));
  }
  rows.push(row(2, "beta", "Sentinels", "BR", 1.4, 170, 25, 12, 70, 140, 1));
  rows.push(row(2, "beta", "LOUD", "BR", 1.5, 180, 30, 12, 72, 150, 1));
  for (let index = 0; index < 5; index += 1) {
    rows.push(row(3, "gamma", "Sentinels", "BR", 0.9 + index * 0.1, 120 + index, 15 + index, 12 + index, 55 + index, 110 + index, index % 2 === 0 ? 1 : 0));
  }
  return rows.join("\n") + "\n";
}

test("rankPlayerRows averages per map and sums kills over deaths", () => {
  const ranked = rankPlayerRows(parseCsv(monthRows()));

  assert.equal(ranked.sampledRows, 14, "every parseable row was sampled");
  assert.equal(ranked.sampledPlayers, 3, "three players appeared");
  assert.equal(ranked.sampledTeams, 2, "two teams appeared — beta's transfer row lands on LOUD");

  assert.equal(ranked.players.length, 1, "only alpha cleared the six-map cut");
  const alpha = ranked.players[0];
  assert.equal(alpha.player, "alpha");
  assert.equal(alpha.maps, 7);
  assert.equal(alpha.rating, 1.23, "the mean of 1.20..1.26 to two places");
  assert.equal(alpha.acs, 153, "the mean of 150..156 to one place");
  assert.equal(alpha.kd, 1.77, "summed kills 161 over summed deaths 91");
  assert.equal(alpha.kast, 63, "KAST arrives as a percentage per map");
  assert.equal(alpha.adr, 133);
});

test("rankPlayerRows keeps the team a player finished the month on", () => {
  const ranked = rankPlayerRows(parseCsv(monthRows()));
  // beta's rows straddle a transfer: one map on Sentinels, one on LOUD — so
  // the team table must count every row it read, ranked or not, and the club
  // a player's last row names is the club the board shows.
  assert.equal(ranked.teams[0].team, "Sentinels");
  assert.equal(ranked.teams[0].maps, 13, "7 alpha rows + 1 beta row + 5 gamma rows");
  assert.equal(ranked.teams[0].wins, 7, "alpha 3 + beta 1 + gamma 3 wins");
  assert.equal(ranked.teams[0].winPct, 53.8, "7 of 13 maps, one place");
  assert.equal(ranked.teams.length, 1, "LOUD's single row is under the ten-map cut");
});

test("rankPlayerRows sorts by rating and requires every column", () => {
  const higher = [HEADER];
  for (let index = 0; index < 6; index += 1) {
    higher.push(row(9, "delta", "LOUD", "EU", 1.3, 160, 22, 10, 66, 135, 1));
  }
  higher.push(monthRows());
  const ranked = rankPlayerRows(parseCsv(higher.join("\n")));
  assert.equal(ranked.players[0].player, "delta", "a higher rating outranks more maps");

  // Region sits before rating in the provider's column order, so the fixture
  // carries region and is missing rating first.
  const headerless = parseCsv("player_id,player,team,region\n1,a,b,BR\n");
  assert.throws(
    () => rankPlayerRows(headerless),
    /no "rating" column/,
    "a shard missing a column is a shape failure, not a silent zero",
  );
});

test("the row cap truncates deterministically", () => {
  // One player per row, so the two rules are exercised separately: the row
  // cap stops the read at MAX_ROWS (not at the shard's size), and the six-map
  // ranking cut keeps a flood of single-map rows off the printed board.
  const rows = [HEADER];
  for (let index = 0; index < chiro.MAX_ROWS + 1; index += 1) {
    rows.push(row(index + 1, `flood-${index}`, "Sentinels", "BR", 1.2, 150, 20, 10, 60, 130, 1));
  }
  const ranked = rankPlayerRows(parseCsv(rows.join("\n")));
  assert.equal(ranked.sampledRows, chiro.MAX_ROWS, "the cap, not the shard size, is what the board reports");
  assert.equal(ranked.sampledPlayers, chiro.MAX_ROWS, "one player per row — nothing was merged past the cap");
  assert.equal(ranked.players.length, 0, "no single-map row clears the six-map cut, however many there are");

  // One player across the cap, so the cap's last row is a row boundary the
  // survivor's map count can name.
  const one = [HEADER];
  for (let index = 0; index < chiro.MAX_ROWS + 1; index += 1) {
    one.push(row(7, "cap", "Sentinels", "BR", 1.2, 150, 20, 10, 60, 130, 1));
  }
  const rankedOne = rankPlayerRows(parseCsv(one.join("\n")));
  assert.equal(rankedOne.sampledRows, chiro.MAX_ROWS, "the cap truncates at a row boundary");
  assert.equal(rankedOne.sampledPlayers, 1, "every row belongs to the one player");
  assert.equal(rankedOne.players.length, 1, "the survivor clears the six-map cut");
  assert.equal(rankedOne.players[0].maps, chiro.MAX_ROWS, "the cap's last row is where the read stopped");

  // The printed twelve, on rows that do rank: fifteen players with seven maps
  // each are cut to the board's size.
  const wide = [HEADER];
  for (let player = 0; player < 15; player += 1) {
    for (let map = 0; map < 7; map += 1) {
      wide.push(row(player + 1, `pro-${player}`, "LOUD", "EU", 1.1 + player * 0.01, 150, 20, 10, 60, 130, 1));
    }
  }
  const rankedWide = rankPlayerRows(parseCsv(wide.join("\n")));
  assert.equal(rankedWide.players.length, 12, "fifteen ranked players cut to the printed twelve");
});

test("readPointer reads the page's inline config with either quoting", () => {
  const pointer = readPointer(
    '<script>var C = {"query_url":"/lab-query.abc.json", query_root:"https://chiro.gg/data/", "build":"2026-12-01T00:00:00Z"};</script>',
  );
  assert.equal(pointer.queryUrl, "/lab-query.abc.json");
  assert.equal(pointer.queryRoot, "https://chiro.gg/data/");
  assert.equal(pointer.built, "2026-12-01T00:00:00Z");

  assert.throws(() => readPointer("<html>nothing here</html>"), /query_url\/query_root/);
});

test("readPlayerShards takes the latest month and refuses an empty manifest", () => {
  const shards = readPlayerShards({
    datasets: {
      players: {
        shards: [
          { month: "2026-11", files: [{ file: "players-2026-11.csv.gz", rows: 100 }] },
          { month: "2026-12", files: [{ file: "players-2026-12.csv.gz", rows: 120 }] },
        ],
      },
    },
  });
  assert.deepEqual(shards.map((shard) => shard.month), ["2026-11", "2026-12"]);
  assert.deepEqual(shards[1].files, [{ file: "players-2026-12.csv.gz", rows: 120 }]);

  assert.throws(() => readPlayerShards({}), /no player shards/);
  assert.throws(
    () => readPlayerShards({ datasets: { players: { shards: [{ month: "2026-12" }] } } }),
    /missing its month or file/,
  );
});
