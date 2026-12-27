import { competitionId } from "../competition.ts";
import type { MatchStatus, TitleId, Tournament } from "@/lib/types";
import { pandaScoreTitleId } from "./games.ts";
import type { BoardMatch, ProviderId } from "./types";

/**
 * Upstream → domain mapping.
 *
 * Every provider is untrusted input. These mappers are the only place a raw JSON
 * field is read, and none of them throw: a record that does not fit returns
 * `null` and is dropped, which is why one malformed row can never blank a board.
 * The guards are hand-written rather than schema-library based so the app keeps
 * its zero-runtime-dependency install (`npm ci` on a clean checkout).
 */

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 && trimmed !== "-" ? trimmed : undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

export function asHttpsImageUrl(value: unknown): string | undefined {
  const raw = asString(value);
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function asBestOf(value: unknown): 1 | 3 | 5 | 7 {
  const number = asNumber(value);
  return number === 1 || number === 3 || number === 5 || number === 7 ? number : 3;
}

/** Stable ids for teams and leagues that arrive as names only. */
export function slugId(prefix: string, value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${prefix}-${slug || "unknown"}`;
}

function idString(value: unknown): string | undefined {
  const number = asNumber(value);
  if (number !== undefined) return String(number);
  return asString(value);
}

/** ISO string from an ISO date, a unix second count, or a numeric string. */
export function toIso(value: unknown): string | undefined {
  if (typeof value === "string" && Number.isNaN(Number(value))) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
  }
  const seconds = asNumber(value);
  if (seconds === undefined || seconds <= 0) {
    if (typeof value === "string") {
      const parsed = Date.parse(value);
      if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
    }
    return undefined;
  }
  // Anything smaller than this is a year, not a unix timestamp.
  if (seconds < 100_000_000) return undefined;
  return new Date(seconds * 1000).toISOString();
}

const LIVE_WORDS = new Set(["running", "live", "in_progress", "inprogress", "playing", "started", "current"]);
const DONE_WORDS = new Set(["finished", "completed", "ended", "resolved", "closed"]);

export function toStatus(value: unknown): MatchStatus {
  const raw = asString(value)?.toLowerCase() ?? "";
  if (LIVE_WORDS.has(raw)) return "live";
  if (DONE_WORDS.has(raw)) return "completed";
  return "upcoming";
}

/**
 * Attach the provider tag.
 *
 * The parameter is `Omit<BoardMatch, "source">`: every mapper below builds a
 * plain `Match` and this is what makes it a `BoardMatch`, so requiring the field
 * it adds would be circular.
 */
function withSource(
  match: Omit<BoardMatch, "source">,
  source: ProviderId,
): BoardMatch {
  return { ...match, source };
}

// ── PandaScore ─────────────────────────────────────────────────────────────

/**
 * PandaScore `/matches/running|upcoming|past`, mapped onto `Match`.
 *
 * Free-plan fields only: opponents, results, league/serie/tournament context,
 * the scheduled start and the stream list. Per-map detail is a paid tier, so
 * `maps` is left undefined rather than faked.
 */
export function mapPandaScoreMatch(raw: unknown, fallbackTitleId?: TitleId): BoardMatch | null {
  const root = asRecord(raw);
  if (!root) return null;
  const providerStatus = asString(root.status)?.toLowerCase() ?? "";
  if (providerStatus === "canceled" || providerStatus === "postponed") return null;
  const videogame = asRecord(root.videogame);
  const titleId =
    pandaScoreTitleId(videogame) ??
    pandaScoreTitleId(root.videogame_id) ??
    pandaScoreTitleId(root.videogame_slug) ??
    fallbackTitleId;
  if (!titleId) return null;

  const opponents = asArray(root.opponents);
  const homeRoot = asRecord(opponents[0]);
  const awayRoot = asRecord(opponents[1]);
  const homeTeam = homeRoot ? asRecord(homeRoot.opponent) : null;
  const awayTeam = awayRoot ? asRecord(awayRoot.opponent) : null;

  const homeName = asString(homeTeam?.name) ?? asString(homeTeam?.acronym);
  const awayName = asString(awayTeam?.name) ?? asString(awayTeam?.acronym);
  if (!homeName || !awayName) return null;

  const startsAt =
    toIso(root.begin_at) ?? toIso(root.scheduled_at) ?? toIso(root.original_scheduled_at);
  if (!startsAt) return null;

  const scores = new Map<string, number>();
  for (const entry of asArray(root.results)) {
    const row = asRecord(entry);
    if (!row) continue;
    const teamId = idString(row.team_id);
    const score = asNumber(row.score);
    if (teamId && score !== undefined) scores.set(teamId, score);
  }

  const homeId = idString(homeTeam?.id);
  const awayId = idString(awayTeam?.id);
  const homeTeamId = homeId ? `ps-team-${homeId}` : slugId("ps-team", homeName);
  const awayTeamId = awayId ? `ps-team-${awayId}` : slugId("ps-team", awayName);

  const league = asRecord(root.league);
  const serie = asRecord(root.serie);
  const tournament = asRecord(root.tournament);

  const leagueName = asString(league?.name) ?? "PandaScore fixture";
  const tournamentName = asString(tournament?.name) ?? leagueName;
  const stage =
    asString(serie?.full_name) ??
    asString(tournament?.name) ??
    asString(root.name) ??
    "Fixture";

  const streams = asArray(root.streams_list);
  const mainStream = asRecord(streams.find((entry) => asRecord(entry)?.main === true));
  const stream = mainStream ? asString(mainStream.raw_url) ?? asString(mainStream.embed_url) : undefined;

  const id = idString(root.id);
  if (!id) return null;

  return withSource(
    {
      id: `ps-${id}`,
      titleId,
      leagueId: slugId("ps-league", leagueName),
      competitionId: competitionId(tournament?.id),
      tournamentId: idString(tournament?.id)
        ? `ps-${idString(tournament?.id)}`
        : undefined,
      tournament: tournamentName,
      stage,
      status: toStatus(root.status),
      startsAt,
      bestOf: asBestOf(root.number_of_games),
      home: {
        teamId: homeTeamId,
        name: homeName,
        short: asString(homeTeam?.acronym),
        logoUrl: asHttpsImageUrl(homeTeam?.image_url ?? homeTeam?.logo_url),
        score: homeId ? scores.get(homeId) ?? null : null,
      },
      away: {
        teamId: awayTeamId,
        name: awayName,
        short: asString(awayTeam?.acronym),
        logoUrl: asHttpsImageUrl(awayTeam?.image_url ?? awayTeam?.logo_url),
        score: awayId ? scores.get(awayId) ?? null : null,
      },
      stream,
      note: asString(tournament?.name),
    },
    "pandascore",
  );
}

// ── OpenDota ───────────────────────────────────────────────────────────────

/**
 * OpenDota `/proMatches`, mapped onto `Match`.
 *
 * OpenDota's `/live` endpoint carries no team names, so it cannot drive a
 * scoreboard on its own. `/proMatches` does, which makes Dota 2 the one title
 * where the results rail comes from a provider that is genuinely complete.
 */
export function mapOpenDotaMatch(raw: unknown): BoardMatch | null {
  const root = asRecord(raw);
  if (!root) return null;

  const radiant = asString(root.radiant_name);
  const dire = asString(root.dire_name);
  if (!radiant || !dire) return null;

  const startSeconds = asNumber(root.start_time);
  const startsAt = toIso(startSeconds);
  if (!startsAt) return null;

  const duration = asNumber(root.duration) ?? 0;
  const finished = duration > 0;

  // `radiant_score`/`dire_score` are kills, not series wins — rendering 37–19 as
  // a series score would be a fabricated result. A finished game is one result,
  // so it maps to 1–0 for the side the provider says won; if the verdict is
  // missing, the scores stay empty rather than guessed.
  const radiantWin = typeof root.radiant_win === "boolean" ? root.radiant_win : undefined;
  const homeScore = finished && radiantWin !== undefined ? (radiantWin ? 1 : 0) : null;
  const awayScore = finished && radiantWin !== undefined ? (radiantWin ? 0 : 1) : null;

  // series_type: 0 = BO1, 1 = BO3, 2 = BO5.
  const series = asNumber(root.series_type);
  const bestOf: 1 | 3 | 5 | 7 = series === 1 ? 3 : series === 2 ? 5 : 1;

  const leagueName = asString(root.league_name) ?? "Dota 2 pro match";
  const matchId = idString(root.match_id);
  if (!matchId) return null;

  return withSource(
    {
      id: `od-${matchId}`,
      titleId: "dota-2",
      leagueId: slugId("od-league", leagueName),
      competitionId: competitionId(root.leagueid),
      tournament: leagueName,
      stage: bestOf === 1 ? "Best of 1" : `Best of ${bestOf}`,
      status: finished ? "completed" : "live",
      startsAt,
      bestOf,
      home: {
        teamId: slugId("od-team", radiant),
        name: radiant,
        logoUrl: asHttpsImageUrl(root.radiant_logo),
        score: homeScore,
      },
      away: {
        teamId: slugId("od-team", dire),
        name: dire,
        logoUrl: asHttpsImageUrl(root.dire_logo),
        score: awayScore,
      },
      note: finished ? `Duration ${Math.round(duration / 60)} min` : "In progress",
    },
    "opendota",
  );
}

// ── VLR (VALORANT community feed) ──────────────────────────────────────────

/** The mirror wraps rows differently between deployments; unwrap defensively. */
export function vlrSegments(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const root = asRecord(payload);
  if (!root) return [];

  const direct = asArray(root.data);
  if (direct.length > 0) return direct;

  const data = asRecord(root.data);
  if (data) {
    const segments = asArray(data.segments);
    if (segments.length > 0) return segments;
    const matches = asArray(data.matches);
    if (matches.length > 0) return matches;
  }

  return asArray(root.segments);
}

export function mapVlrMatch(raw: unknown, fallbackStatus: MatchStatus): BoardMatch | null {
  const root = asRecord(raw);
  if (!root) return null;

  const homeName = asString(root.team1) ?? asString(root.team_1);
  const awayName = asString(root.team2) ?? asString(root.team_2);
  if (!homeName || !awayName) return null;

  const startsAt =
    toIso(root.unix_timestamp) ?? toIso(root.timestamp) ?? toIso(root.date);
  if (!startsAt) return null;

  const homeScore = asNumber(root.score1) ?? asNumber(root.score_1) ?? null;
  const awayScore = asNumber(root.score2) ?? asNumber(root.score_2) ?? null;

  const event = asString(root.match_event) ?? "VALORANT";
  const series = asString(root.match_series) ?? asString(root.tournament) ?? "Series";

  const page = asString(root.match_page);
  const id =
    idString(root.id) ??
    idString(root.match_id) ??
    (page ? page.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") : undefined);
  if (!id) return null;

  return withSource(
    {
      id: `vlr-${id}`,
      titleId: "valorant",
      leagueId: slugId("vlr-league", event),
      tournament: event,
      stage: series,
      status:
        homeScore !== null && awayScore !== null && fallbackStatus === "upcoming"
          ? "live"
          : fallbackStatus,
      startsAt,
      bestOf: asBestOf(root.best_of),
      home: {
        teamId: slugId("vlr-team", homeName),
        name: homeName,
        logoUrl: asHttpsImageUrl(root.team1_logo ?? root.team_1_logo),
        score: homeScore,
      },
      away: {
        teamId: slugId("vlr-team", awayName),
        name: awayName,
        logoUrl: asHttpsImageUrl(root.team2_logo ?? root.team_2_logo),
        score: awayScore,
      },
      stream: page ? `https://www.vlr.gg${page.startsWith("/") ? page : `/${page}`}` : undefined,
    },
    "vlr",
  );
}

// ── PandaScore ─────────────────────────────────────────────────────────────

export function mapPandaScoreTournament(
  raw: unknown,
  fallbackTitleId?: TitleId,
): Tournament | null {
  const root = asRecord(raw);
  if (!root) return null;
  const videogame = asRecord(root.videogame);
  const titleId =
    pandaScoreTitleId(videogame) ??
    pandaScoreTitleId(root.videogame_id) ??
    pandaScoreTitleId(root.videogame_slug) ??
    fallbackTitleId;
  if (!titleId) return null;

  const league = asRecord(root.league);
  const series = asRecord(root.serie);
  const name = asString(root.name) ?? asString(series?.full_name) ?? asString(league?.name);
  const startsAt =
    toIso(root.begin_at) ?? toIso(root.start_at) ?? toIso(root.scheduled_at);
  if (!name || !startsAt) return null;

  const endsAt = toIso(root.end_at) ?? toIso(root.ended_at) ?? startsAt;
  const startTime = Date.parse(startsAt);
  const endTime = Date.parse(endsAt);
  const status: Tournament["status"] =
    endTime < Date.now() ? "completed" : startTime > Date.now() ? "upcoming" : "active";
  const externalId = idString(root.id) ?? asString(root.slug);
  const id = externalId ?? slugId("ps-tournament", name);
  const leagueName = asString(league?.name) ?? name;
  const teams = asArray(root.teams);

  return {
    id: `ps-${id}`,
    externalId,
    name,
    short: asString(root.slug) ?? name.slice(0, 18),
    titleId,
    leagueId: slugId("ps-league", leagueName),
    status,
    startsAt,
    endsAt,
    prizePool: asString(root.prizepool),
    teamCount: asNumber(root.teams_count) ?? (teams.length || undefined),
    format: asString(root.tournament_type),
    rounds: [],
  };
}

// ── Liquipedia (LPDB v3) ───────────────────────────────────────────────────

export function mapLiquipediaTournament(
  raw: unknown,
  titleId: TitleId,
): Tournament | null {
  const root = asRecord(raw);
  if (!root) return null;

  const name = asString(root.name) ?? asString(root.pagename);
  if (!name) return null;

  const startsAt = toIso(root.startdate) ?? toIso(root.date);
  const endsAt = toIso(root.enddate) ?? startsAt;
  if (!startsAt || !endsAt) return null;

  const prizePool = asString(root.prizepool) ?? asString(root.prizepoolusd);
  const teamCount = asNumber(root.teamnumber) ?? asNumber(root.participantsnumber);

  const status: Tournament["status"] =
    Date.parse(endsAt) < Date.now()
      ? "completed"
      : Date.parse(startsAt) > Date.now()
        ? "upcoming"
        : "active";

  const id =
    asString(root.pagename)?.replace(/[^a-z0-9]+/gi, "-").toLowerCase() ??
    slugId("lp", name);

  return {
    id: `lp-${id}`,
    name,
    short: asString(root.abbreviation) ?? name.slice(0, 18),
    titleId,
    leagueId: slugId("lp-league", asString(root.series) ?? name),
    status,
    startsAt,
    endsAt,
    prizePool,
    teamCount,
    format: asString(root.format) ?? asString(root.type),
    stage: asString(root.stage),
    venue: asString(root.location),
    stream: asString(root.streamurl) ?? asString(root.twitch),
    summary: asString(root.summary),
    rounds: [],
  };
}
