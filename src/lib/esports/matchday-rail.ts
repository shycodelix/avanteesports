import type { BoardMatch } from "./types";

export interface MatchdayRow {
  dateKey: string;
  dateLabel: string;
  matches: { id: string; href: string; time: string; home: string; away: string; tournament: string }[];
}

const dayKey = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Manila",
});

const dayLabel = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Manila",
});

const timeLabel = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Manila",
});

function teamLabel(team: { short?: string; name?: string } | null | undefined): string {
  const short = String(team?.short ?? "").trim();
  if (short) return short;
  return String(team?.name ?? "").trim();
}

/**
 * Group real fixture rows by their Manila calendar day for the matchday rail.
 * Every label comes from a real startsAt timestamp; no count, rank, rating or
 * view number is added. Rows with no id, bad time or unnamed sides are dropped
 * and zero rows stay empty.
 */
export function matchdayRows(matches: BoardMatch[], limit = 4, tournament = ""): MatchdayRow[] {
  const max = Number.isInteger(limit) ? Math.min(6, Math.max(1, limit)) : 4;
  const wantedTournament = String(tournament ?? "").trim();
  const groups = new Map<string, { row: MatchdayRow; order: Map<string, number> }>();
  for (const match of Array.isArray(matches) ? matches : []) {
    if (!match || typeof match !== "object") continue;
    const id = String(match.id ?? "").trim();
    const startsAt = String(match.startsAt ?? "").trim();
    const ms = Date.parse(startsAt);
    if (!id || !Number.isFinite(ms)) continue;
    const home = teamLabel(match.home);
    const away = teamLabel(match.away);
    if (!home || !away) continue;
    const matchTournament = String(match.tournament ?? "").trim();
    if (wantedTournament && matchTournament !== wantedTournament) continue;
    const date = new Date(ms);
    const dateKey = dayKey.format(date);
    if (!groups.has(dateKey) && groups.size >= max) continue;
    const bucket = groups.get(dateKey) ?? { row: { dateKey, dateLabel: dayLabel.format(date), matches: [] }, order: new Map<string, number>() };
    const row = bucket.row;
    if (row.matches.some((entry) => entry.id === id)) continue;
    row.matches.push({
      id,
      href: `/matches/${encodeURIComponent(id)}`,
      time: timeLabel.format(date),
      home,
      away,
      tournament: matchTournament,
    });
    bucket.order.set(id, ms);
    groups.set(dateKey, bucket);
  }
  return [...groups.values()]
    .sort((a, b) => a.row.dateKey.localeCompare(b.row.dateKey))
    .map(({ row, order }) => {
      row.matches.sort((a, b) => ((order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)) || a.id.localeCompare(b.id));
      return row;
    });
}
