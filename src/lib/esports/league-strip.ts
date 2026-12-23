import type { Tournament } from "@/lib/types";

const STAGE_WORDS = new Set([
  "playoffs",
  "group",
  "play-in",
  "regular-season",
  "knockout",
  "quarterfinals",
  "semifinals",
  "final",
]);

/** Readable words for a provider slug; never invents a label. */
export function prettifySlug(value: string): string {
  return String(value ?? "")
    .split("-")
    .filter(Boolean)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

/** The league label; a stage-only tournament name falls back to its leagueId. */
export function leagueTitle(league: Pick<Tournament, "name" | "leagueId">): string {
  const name = String(league?.name ?? "").trim();
  if (!STAGE_WORDS.has(name.toLowerCase())) return prettifySlug(name);
  return prettifySlug(String(league?.leagueId ?? "").replace(/^ps-league-/, ""));
}

/** The split label under a league: provider stage, stage word, or status only. */
export function leagueStage(league: Pick<Tournament, "stage" | "name" | "status">): string {
  const stage = String(league?.stage ?? "").trim();
  if (stage) return stage;
  const name = String(league?.name ?? "").trim();
  if (STAGE_WORDS.has(name.toLowerCase())) return prettifySlug(name);
  return String(league?.status ?? "").trim();
}

export interface LeagueStripRow {
  id: string;
  title: string;
  stage: string;
  initials: string;
  href: string;
}

/**
 * Compact labelled league rows for the sheepesports-style league label strip.
 * Every row comes from a real Tournament row; no count, rank, rating or view
 * number is added. Empty or unnamed rows are dropped and zero rows stay empty.
 */
export function leagueStripRows(leagues: Tournament[], limit = 6, titleId = ""): LeagueStripRow[] {
  const max = Number.isInteger(limit) ? Math.min(9, Math.max(1, limit)) : 6;
  const wantedTitle = String(titleId ?? "").trim();
  const rows: LeagueStripRow[] = [];
  const seen = new Set<string>();
  for (const league of Array.isArray(leagues) ? leagues : []) {
    if (!league || typeof league !== "object") continue;
    const id = String(league.id ?? "").trim();
    const title = leagueTitle(league);
    if (!id || !title) continue;
    if (wantedTitle && String(league.titleId ?? "").trim() !== wantedTitle) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    const initials = title.split(/\s+/).slice(0, 2).map((word) => word[0] ?? "").join("").toUpperCase();
    rows.push({ id, title, stage: leagueStage(league), initials, href: "/leagues" });
    if (rows.length >= max) break;
  }
  return rows;
}
