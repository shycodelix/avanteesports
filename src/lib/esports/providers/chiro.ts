import { gunzipSync } from "node:zlib";

import { cached } from "../cache";

/**
 * chiro.gg/data/query — the open Valorant pro corpus.
 *
 * Chiro publishes its data as static shards rather than a JSON endpoint: the
 * page carries a `query_url` pointer to a manifest, and the manifest lists one
 * gzipped CSV per dataset per month. So a read is three steps — page, manifest,
 * month shard — and each step is guarded here before the next is attempted.
 *
 * Two rules shape the rest of this module:
 *
 * 1. **Nothing is invented.** Every figure below is summed from the rows that
 *    were actually read, and the board carries the month, the build stamp and
 *    the sample size so a reader can see what the numbers describe. A failed
 *    read returns a typed failure, never a zero-filled table.
 * 2. **The page never waits on this.** The whole read sits behind the shared TTL
 *    cache, so one upstream fetch serves every instance for half an hour, and a
 *    slow or missing upstream surfaces as an explicit unavailable state with a
 *    retry instead of a hang.
 */

const ORIGIN = "https://chiro.gg";
const QUERY_PAGE = `${ORIGIN}/data/query`;
const CACHE_KEY = "chiro:valorant-players";
const CACHE_TTL_MS = 30 * 60 * 1000;

/**
 * The last board this instance read successfully, kept so the API route can
 * answer an outage with real, dated numbers instead of only an error. It is
 * per-instance on purpose: the TTL cache already handles cross-instance
 * sharing, and a stale-if-error fallback that reached across instances would
 * need a write path the cache does not expose.
 */
let lastGoodBoard: ChiroBoard | null = null;

/** The most recent successful read, or null before the first one lands. */
export function getLastGoodChiroBoard(): ChiroBoard | null {
  return lastGoodBoard;
}

/** A month of player rows is ~350 KB gzipped; beyond this it is not our corpus. */
const MAX_SHARD_BYTES = 12 * 1024 * 1024;
/** Defensive cap on parsed rows, so a malformed shard cannot exhaust memory. */
export const MAX_ROWS = 120_000;
/** A player with fewer maps than this is not ranked — one good map is noise. */
export const MIN_PLAYER_MAPS = 6;
const MIN_TEAM_MAPS = 10;

export type ChiroFailureReason = "timeout" | "upstream" | "shape";

export interface ChiroPlayerLine {
  id: number;
  player: string;
  team: string;
  region: string;
  maps: number;
  /** Mean VLR rating across the maps in the shard. */
  rating: number;
  acs: number;
  kd: number;
  kast: number;
  adr: number;
}

export interface ChiroTeamLine {
  team: string;
  region: string;
  maps: number;
  wins: number;
  winPct: number;
  rating: number;
}

export interface ChiroBoard {
  source: "chiro.gg/data/query";
  dataset: "players";
  /** Month the shard covers, `YYYY-MM`. */
  month: string;
  /** Chiro's own corpus build stamp, straight from the page. */
  built: string;
  players: ChiroPlayerLine[];
  teams: ChiroTeamLine[];
  /** Every player-map row read, before the ranking cut. */
  sampledRows: number;
  /** Distinct players and teams in the shard. */
  sampledPlayers: number;
  sampledTeams: number;
}

export type ChiroStats =
  | { ok: true; data: ChiroBoard }
  | { ok: false; reason: ChiroFailureReason; detail: string };

class ChiroError extends Error {
  readonly reason: ChiroFailureReason;

  constructor(reason: ChiroFailureReason, detail: string) {
    super(detail);
    this.name = "ChiroError";
    this.reason = reason;
  }
}

/** One GET with a hard ceiling; anything slower is reported, not awaited. */
async function get(
  url: string,
  as: "text" | "bytes",
  timeoutMs: number,
): Promise<string | Uint8Array> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      // Revalidate rather than `no-store`: an ISR render that touches this must
      // not be forced dynamic. The TTL cache in `cache.ts` holds it far longer.
      next: { revalidate: 1800 },
      signal: controller.signal,
      headers: {
        Accept: as === "text" ? "text/html,application/json" : "application/gzip,application/octet-stream",
        "Accept-Encoding": "gzip",
        "User-Agent": "AvanteEsports/1.0 (+https://avanteesports.gg)",
      },
    });

    if (!response.ok) {
      throw new ChiroError("upstream", `${response.status} ${response.statusText}`);
    }

    if (as === "text") return await response.text();

    const length = Number(response.headers.get("content-length") ?? "0");
    if (length > MAX_SHARD_BYTES) {
      throw new ChiroError("shape", `shard is ${length} bytes, over the cap`);
    }
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_SHARD_BYTES) {
      throw new ChiroError("shape", `shard is ${buffer.byteLength} bytes, over the cap`);
    }
    return new Uint8Array(buffer);
  } catch (error) {
    if (error instanceof ChiroError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ChiroError("timeout", `no answer within ${timeoutMs}ms`);
    }
    throw new ChiroError(
      "upstream",
      error instanceof Error ? error.message : "network error",
    );
  } finally {
    clearTimeout(timer);
  }
}

/** The page's inline config: where the manifest and shards live, and the build. */
export function readPointer(html: string): {
  queryUrl: string;
  queryRoot: string;
  /** The page's own stamp; the manifest carries the authoritative one. */
  built?: string;
} {
  // The config sits inside the page's inline JSON, so keys arrive quoted:
  // `"query_url":"/lab-query.<hash>.json"`. Accept either quoting.
  const pointer = (key: string) =>
    new RegExp(`"?${key}"?\\s*:\\s*"([^"]+)"`).exec(html)?.[1];
  const queryUrl = pointer("query_url");
  const queryRoot = pointer("query_root");
  const built = pointer("build");
  if (!queryUrl || !queryRoot) {
    throw new ChiroError("shape", "the query page no longer exposes query_url/query_root");
  }
  return { queryUrl, queryRoot, ...(built ? { built } : {}) };
}

interface ShardFile {
  file: string;
  rows: number;
}

interface Shard {
  month: string;
  files: ShardFile[];
}

/** The manifest's player shards, oldest first, validated down to what we use. */
export function readPlayerShards(manifest: unknown): Shard[] {
  const datasets = (manifest as { datasets?: Record<string, unknown> })?.datasets;
  const players = datasets?.players as { shards?: unknown } | undefined;
  const shards = players?.shards;
  if (!Array.isArray(shards) || shards.length === 0) {
    throw new ChiroError("shape", "the manifest carries no player shards");
  }

  return shards.map((entry) => {
    const shard = entry as { month?: unknown; files?: unknown };
    const files = Array.isArray(shard.files) ? shard.files : [];
    const file = files[0] as ShardFile | undefined;
    if (typeof shard.month !== "string" || !file || typeof file.file !== "string") {
      throw new ChiroError("shape", "a player shard is missing its month or file");
    }
    return { month: shard.month, files: [file] };
  });
}

/**
 * A quote-aware CSV reader.
 *
 * Event names are free text and Chiro escapes them as CSV should, so splitting
 * on commas corrupts any row whose event contains one. This keeps the quotes'
 * meaning and drops the final empty line a trailing newline produces.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      quoted = true;
      continue;
    }
    if (character === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
      continue;
    }
    field += character;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }

  return rows;
}

interface Accumulator {
  player: string;
  team: string;
  region: string;
  maps: number;
  rating: number;
  acs: number;
  kills: number;
  deaths: number;
  kast: number;
  adr: number;
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/**
 * Rank a month's player rows.
 *
 * Averages are per-map means, matching how VLR reports them; K/D is summed
 * kills over summed deaths, which is the figure that behaves correctly when
 * players have played different numbers of maps.
 */
export function rankPlayerRows(rows: string[][]): {
  players: ChiroPlayerLine[];
  teams: ChiroTeamLine[];
  sampledRows: number;
  sampledPlayers: number;
  sampledTeams: number;
} {
  const header = rows[0]?.map((name) => name.trim()) ?? [];
  const column = (name: string) => header.indexOf(name);
  const index = {
    playerId: column("player_id"),
    player: column("player"),
    team: column("team"),
    region: column("region"),
    rating: column("rating"),
    acs: column("acs"),
    k: column("k"),
    d: column("d"),
    kast: column("kast"),
    adr: column("adr"),
    won: column("won"),
  };

  for (const [key, position] of Object.entries(index)) {
    if (position < 0) {
      throw new ChiroError("shape", `the player shard has no "${key}" column`);
    }
  }

  const byPlayer = new Map<number, Accumulator>();
  const byTeam = new Map<string, ChiroTeamLine & { ratingSum: number }>();
  let sampledRows = 0;

  for (const row of rows.slice(1)) {
    if (row.length < header.length) continue;
    if (sampledRows >= MAX_ROWS) break;

    const id = Number(row[index.playerId]);
    const player = row[index.player]?.trim();
    const team = row[index.team]?.trim();
    if (!Number.isFinite(id) || !player || !team) continue;

    const rating = Number(row[index.rating]);
    const acs = Number(row[index.acs]);
    const kills = Number(row[index.k]);
    const deaths = Number(row[index.d]);
    const kast = Number(row[index.kast]);
    const adr = Number(row[index.adr]);
    if (![rating, acs, kills, deaths, kast, adr].every(Number.isFinite)) continue;

    sampledRows += 1;

    const current = byPlayer.get(id) ?? {
      player,
      team,
      region: row[index.region]?.trim() ?? "",
      maps: 0,
      rating: 0,
      acs: 0,
      kills: 0,
      deaths: 0,
      kast: 0,
      adr: 0,
    };
    current.maps += 1;
    current.rating += rating;
    current.acs += acs;
    current.kills += kills;
    current.deaths += deaths;
    current.kast += kast;
    current.adr += adr;
    // The most recent row wins the label: a mid-month transfer should read as
    // the team the player finished the month on.
    current.team = team;
    current.region = row[index.region]?.trim() ?? current.region;
    byPlayer.set(id, current);

    const teamEntry = byTeam.get(team) ?? {
      team,
      region: row[index.region]?.trim() ?? "",
      maps: 0,
      wins: 0,
      winPct: 0,
      rating: 0,
      ratingSum: 0,
    };
    teamEntry.maps += 1;
    teamEntry.wins += Number(row[index.won]) === 1 ? 1 : 0;
    teamEntry.ratingSum += rating;
    byTeam.set(team, teamEntry);
  }

  const players: ChiroPlayerLine[] = [...byPlayer.entries()]
    .filter(([, value]) => value.maps >= MIN_PLAYER_MAPS)
    .map(([id, value]) => ({
      id,
      player: value.player,
      team: value.team,
      region: value.region,
      maps: value.maps,
      rating: round(value.rating / value.maps),
      acs: round(value.acs / value.maps, 1),
      kd: round(value.kills / Math.max(1, value.deaths)),
      // KAST arrives as a percentage per map (58.0, not 0.58).
      kast: round(value.kast / value.maps, 1),
      adr: round(value.adr / value.maps, 1),
    }))
    .sort((first, second) => second.rating - first.rating || second.maps - first.maps)
    .slice(0, 12);

  const teams: ChiroTeamLine[] = [...byTeam.values()]
    .filter((value) => value.maps >= MIN_TEAM_MAPS)
    .map((value) => ({
      team: value.team,
      region: value.region,
      maps: value.maps,
      wins: value.wins,
      winPct: round((value.wins / value.maps) * 100, 1),
      rating: round(value.ratingSum / value.maps),
    }))
    .sort((first, second) => second.maps - first.maps || second.winPct - first.winPct)
    .slice(0, 8);

  return {
    players,
    teams,
    sampledRows,
    sampledPlayers: byPlayer.size,
    sampledTeams: byTeam.size,
  };
}

async function loadBoard(): Promise<ChiroBoard> {
  const html = await get(QUERY_PAGE, "text", 9_000);
  if (typeof html !== "string") throw new ChiroError("shape", "the query page was not text");

  const pointer = readPointer(html);

  const manifestRaw = await get(new URL(pointer.queryUrl, ORIGIN).toString(), "text", 9_000);
  if (typeof manifestRaw !== "string") throw new ChiroError("shape", "the manifest was not text");

  let manifest: unknown;
  try {
    manifest = JSON.parse(manifestRaw);
  } catch {
    throw new ChiroError("shape", "the manifest was not JSON");
  }

  const manifestBuilt = (manifest as { built?: unknown }).built;
  const built =
    typeof manifestBuilt === "string" && manifestBuilt.length > 0
      ? manifestBuilt
      : (pointer.built ?? "unknown");

  const shards = readPlayerShards(manifest);
  const latest = shards[shards.length - 1];
  const shardUrl = new URL(
    `${pointer.queryRoot}players/${latest.files[0].file}`,
    ORIGIN,
  ).toString();

  const compressed = await get(shardUrl, "bytes", 12_000);
  if (!(compressed instanceof Uint8Array)) {
    throw new ChiroError("shape", "the shard was not binary");
  }

  let text: string;
  try {
    text = gunzipSync(compressed).toString("utf8");
  } catch {
    throw new ChiroError("shape", "the shard was not gzip");
  }

  const ranked = rankPlayerRows(parseCsv(text));
  if (ranked.players.length === 0) {
    throw new ChiroError("shape", `no player cleared ${MIN_PLAYER_MAPS} maps in ${latest.month}`);
  }

  return {
    source: "chiro.gg/data/query",
    dataset: "players",
    month: latest.month,
    built,
    ...ranked,
  };
}

/**
 * The Valorant pro board, or a typed failure.
 *
 * Failures are not cached: the next visit retries, which is what a reader
 * pressing "Try again" expects. Successes are cached for half an hour and
 * served stale while they refresh.
 */
export async function getChiroStats(): Promise<ChiroStats> {
  try {
    const data = await cached(CACHE_KEY, CACHE_TTL_MS, loadBoard);
    lastGoodBoard = data;
    return { ok: true, data };
  } catch (error) {
    if (error instanceof ChiroError) {
      return { ok: false, reason: error.reason, detail: error.message };
    }
    return {
      ok: false,
      reason: "upstream",
      detail: error instanceof Error ? error.message : "unknown error",
    };
  }
}
