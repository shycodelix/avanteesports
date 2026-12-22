import type { Match } from "@/lib/types";

/** Sheep-style match centre sections: live, upcoming, completed, in that order. */
export type MatchCenterBucket = "live" | "upcoming" | "completed";

export interface MatchCenter {
  live: Match[];
  upcoming: Match[];
  completed: Match[];
}

export interface MatchCenterFilter {
  leagueId?: string;
  teamId?: string;
  query?: string;
}

/** Partition existing matches without adding, dropping or rewriting any match. */
export function matchCenterBuckets(matches: readonly Match[]): MatchCenter {
  const center: MatchCenter = { live: [], upcoming: [], completed: [] };
  for (const match of matches) {
    if (match.status === "live" || match.status === "upcoming" || match.status === "completed") {
      center[match.status].push(match);
    }
  }
  return center;
}

/** Filter by existing fields only; an empty filter returns the same arrays. */
export function filterMatchCenter(center: MatchCenter, filter: MatchCenterFilter = {}): MatchCenter {
  const query = (filter.query || "").trim().toLowerCase();
  const keep = (match: Match) => {
    if (filter.leagueId && match.leagueId !== filter.leagueId) return false;
    if (filter.teamId && match.home.teamId !== filter.teamId && match.away.teamId !== filter.teamId) return false;
    if (!query) return true;
    const haystack = [match.tournament, match.stage, match.home.name, match.away.name].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(query);
  };
  return {
    live: center.live.filter(keep),
    upcoming: center.upcoming.filter(keep),
    completed: center.completed.filter(keep),
  };
}

/** Counts and section metadata only; no derived numbers that are not in the data. */
export function matchCenterCounts(center: MatchCenter) {
  const sections: { id: MatchCenterBucket; count: number }[] = [
    { id: "live", count: center.live.length },
    { id: "upcoming", count: center.upcoming.length },
    { id: "completed", count: center.completed.length },
  ];
  return { total: sections.reduce((sum, section) => sum + section.count, 0), sections };
}
