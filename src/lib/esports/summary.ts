import type { TeamRecord } from "@/lib/types";

import type { LiveBoard } from "./types";

/**
 * The numbers a stats block may show, and where each one came from.
 *
 * Every figure here is a count of rows the providers returned; nothing is
 * estimated, extrapolated or invented. A board with no data summarises to zero
 * counts and an empty team table, which the block renders as an honest "no
 * provider data" line instead of a zero that looks like a real result.
 */
export interface BoardSummary {
  live: number;
  upcoming: number;
  results: number;
  tournaments: number;
  titles: number;
  /** One entry per provider, in board order. */
  providers: { id: string; ok: boolean; configured: boolean; items: number; latencyMs: number; note?: string }[];
  /** Providers that answered. Zero means the block must say so. */
  answering: number;
  /** Team records from completed matches only, best record first. */
  topTeams: TeamRecord[];
}

/** How many team records the block has room for. */
const TOP_TEAMS = 6;

export function summariseBoard(board: LiveBoard): BoardSummary {
  const seenTitles = new Set<string>();
  for (const match of [...board.live, ...board.upcoming, ...board.results]) {
    seenTitles.add(match.titleId);
  }

  const topTeams = board.teamRecords
    .filter((record) => record.played > 0)
    .sort(
      (a, b) =>
        b.wins / b.played - a.wins / a.played ||
        b.wins - a.wins ||
        a.name.localeCompare(b.name),
    )
    .slice(0, TOP_TEAMS);

  return {
    live: board.live.length,
    upcoming: board.upcoming.length,
    results: board.results.length,
    tournaments: board.tournaments.length,
    titles: seenTitles.size,
    providers: board.health.map((entry) => ({
      id: entry.id,
      ok: entry.ok,
      configured: entry.configured,
      items: entry.items,
      latencyMs: entry.latencyMs,
      note: entry.note,
    })),
    answering: board.health.filter((entry) => entry.ok).length,
    topTeams,
  };
}
