import type { TeamRecord } from "@/lib/types";

export interface TeamRecordRow {
  id: string;
  titleId: string;
  name: string;
  wins: number;
  losses: number;
  played: number;
  href: string;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/**
 * Build a compact team record list from supplied TeamRecord rows. Every number
 * is copied from the row; nothing is calculated, rounded or invented. Rows
 * with no team id, no name, missing or non-integer counts, or a repeated
 * provider/team key are dropped, and zero rows hide.
 */
export function teamRecordRows(records: TeamRecord[], limit = 6, titleId = "", teamId = ""): TeamRecordRow[] {
  const max = Number.isInteger(limit) ? Math.min(12, Math.max(1, limit)) : 6;
  const wantedTitle = clean(titleId);
  const wantedTeam = clean(teamId);
  const seen = new Set<string>();
  const rows: TeamRecordRow[] = [];
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || typeof record !== "object") continue;
    const suppliedTeam = clean(record.teamId);
    const name = clean(record.name);
    if (!suppliedTeam || !name) continue;
    if (!count(record.wins) || !count(record.losses) || !count(record.played)) continue;
    const rowTitle = clean(record.titleId);
    if (wantedTitle && rowTitle !== wantedTitle) continue;
    if (wantedTeam && suppliedTeam !== wantedTeam) continue;
    const key = `${rowTitle}:${suppliedTeam}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      id: key,
      titleId: rowTitle,
      name,
      wins: record.wins,
      losses: record.losses,
      played: record.played,
      href: `/teams/${encodeURIComponent(suppliedTeam)}`,
    });
    if (rows.length >= max) break;
  }
  return rows;
}
