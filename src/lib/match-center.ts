import type { Match } from "@/lib/types";

/** Sheep-style match centre sections: live, upcoming, completed, in that order. */
export type MatchCenterBucket = "live" | "upcoming" | "completed";

export interface MatchCenter<T extends Match = Match> {
  live: T[];
  upcoming: T[];
  completed: T[];
}

/** Searchable text for one match: card fields plus an optional title label. */
export function matchCenterSearchText<T extends Match>(
  match: T,
  title?: { short?: string; name?: string },
): string {
  return [match.home.name, match.away.name, match.tournament, match.stage, title?.short, title?.name]
    .filter(Boolean)
    .join(" ");
}

export interface MatchCenterFilter<T extends Match = Match> {
  leagueId?: string;
  teamId?: string;
  query?: string;
  /** Optional caller-supplied text resolver over existing fields only. */
  haystack?: (match: T) => string;
}

/** Partition existing matches without adding, dropping or rewriting any match. */
export function matchCenterBuckets<T extends Match>(matches: readonly T[]): MatchCenter<T> {
  const center: MatchCenter<T> = { live: [], upcoming: [], completed: [] };
  for (const match of matches) {
    if (match.status === "live" || match.status === "upcoming" || match.status === "completed") {
      center[match.status].push(match);
    }
  }
  return center;
}

/** Filter by existing fields only; an empty filter returns the same arrays. */
export function filterMatchCenter<T extends Match>(center: MatchCenter<T>, filter: MatchCenterFilter<T> = {}): MatchCenter<T> {
  const query = (filter.query || "").trim().toLowerCase();
  const keep = (match: T) => {
    if (filter.leagueId && match.leagueId !== filter.leagueId) return false;
    if (filter.teamId && match.home.teamId !== filter.teamId && match.away.teamId !== filter.teamId) return false;
    if (!query) return true;
    const source = filter.haystack ? filter.haystack(match) : matchCenterSearchText(match);
    return source.toLowerCase().includes(query);
  };
  return {
    live: center.live.filter(keep),
    upcoming: center.upcoming.filter(keep),
    completed: center.completed.filter(keep),
  };
}

/** Counts and section metadata only; no derived numbers that are not in the data. */
export function matchCenterCounts<T extends Match>(center: MatchCenter<T>) {
  const sections: { id: MatchCenterBucket; count: number }[] = [
    { id: "live", count: center.live.length },
    { id: "upcoming", count: center.upcoming.length },
    { id: "completed", count: center.completed.length },
  ];
  return { total: sections.reduce((sum, section) => sum + section.count, 0), sections };
}
