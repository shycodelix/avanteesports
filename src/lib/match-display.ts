import type { Match } from "@/lib/types";

/** Provider IDs are opaque and belong in a single route segment. */
export function matchPath(id: string): string {
  return `/matches/${encodeURIComponent(id)}`;
}

/** App Router may preserve encoded delimiters; prefer an exact provider ID. */
export function findMatch<T extends { id: string }>(matches: readonly T[], id: string): T | undefined {
  const exact = matches.find((entry) => entry.id === id);
  if (exact) return exact;
  try {
    const decoded = decodeURIComponent(id);
    return decoded === id ? undefined : matches.find((entry) => entry.id === decoded);
  } catch {
    return undefined;
  }
}

/** Scheduled placeholders are not scores; incomplete results do not pick a winner. */
export function seriesScore(match: Pick<Match, "status" | "home" | "away">) {
  const home = match.status === "upcoming" ? null : match.home.score;
  const away = match.status === "upcoming" ? null : match.away.score;
  const winner =
    match.status === "completed" && home !== null && away !== null && home !== away
      ? home > away ? "home" : "away"
      : null;
  return { home, away, winner } as const;
}
