import type { Tournament } from "@/lib/types";

export interface TournamentCalendarRow {
  id: string;
  title: string;
  href: string;
  startsAt: string;
  endsAt: string;
  status: string;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isoDate(value: unknown): string {
  const text = clean(value);
  if (!text) return "";
  return Number.isFinite(Date.parse(text)) ? text : "";
}

/**
 * Build a compact calendar from real Tournament rows. Every date and status
 * comes from a supplied field; no count, rating, percentage or view number is
 * added. Rows with no id, no name, no valid start date or duplicate id are
 * dropped, and zero rows hide.
 */
export function tournamentCalendarRows(leagues: Tournament[], limit = 4): TournamentCalendarRow[] {
  const max = Number.isInteger(limit) ? Math.min(6, Math.max(1, limit)) : 4;
  const seen = new Set<string>();
  const rows: TournamentCalendarRow[] = [];
  for (const league of Array.isArray(leagues) ? leagues : []) {
    if (!league || typeof league !== "object") continue;
    const id = clean(league.id);
    if (!id || seen.has(id)) continue;
    const title = clean(league.short) || clean(league.name);
    if (!title) continue;
    const startsAt = isoDate(league.startsAt);
    if (!startsAt) continue;
    const endsAt = isoDate(league.endsAt);
    seen.add(id);
    rows.push({
      id,
      title,
      href: `/leagues/${encodeURIComponent(id)}`,
      startsAt,
      endsAt: endsAt && Date.parse(endsAt) >= Date.parse(startsAt) ? endsAt : "",
      status: clean(league.status),
    });
    if (rows.length >= max) break;
  }
  return rows;
}
