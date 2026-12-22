import type { Tournament } from "@/lib/types";

export interface TournamentFactRow {
  id: string;
  title: string;
  href: string;
  facts: { label: string; value: string }[];
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Build a compact facts board from real Tournament rows. Every value comes
 * from a supplied field; no count, rating, percentage or view number is added.
 * Rows with no id, no name or no real facts are dropped, and zero rows hide.
 */
export function tournamentFactRows(leagues: Tournament[], limit = 4): TournamentFactRow[] {
  const max = Number.isInteger(limit) ? Math.min(6, Math.max(1, limit)) : 4;
  const seen = new Set<string>();
  const rows: TournamentFactRow[] = [];
  for (const league of Array.isArray(leagues) ? leagues : []) {
    if (!league || typeof league !== "object") continue;
    const id = clean(league.id);
    if (!id || seen.has(id)) continue;
    const title = clean(league.short) || clean(league.name);
    if (!title) continue;
    const facts: { label: string; value: string }[] = [];
    const push = (label: string, value: string) => {
      if (value) facts.push({ label, value });
    };
    push("Prize", clean(league.prizePool));
    if (typeof league.teamCount === "number" && Number.isFinite(league.teamCount) && league.teamCount > 0) {
      push("Teams", String(league.teamCount));
    }
    push("Format", clean(league.format));
    push("Stage", clean(league.stage));
    push("Venue", clean(league.venue));
    if (facts.length === 0) continue;
    seen.add(id);
    rows.push({ id, title, href: `/leagues/${encodeURIComponent(id)}`, facts });
    if (rows.length >= max) break;
  }
  return rows;
}
