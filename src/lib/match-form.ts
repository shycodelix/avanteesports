import type { Match } from "@/lib/types";

export type FormOutcome = "W" | "L" | "D";

export interface TeamFormRow {
  id: string;
  opponent: string;
  outcome: FormOutcome;
  score: string;
  startsAt: string;
  href: string;
  source?: string;
}

type FormMatch = Match & { source?: string };

function sameSide(side: { teamId: string; name?: string }, team: { id: string; name?: string }): boolean {
  if (side.teamId === team.id) return true;
  const wanted = (team.name ?? "").trim().toLowerCase();
  return Boolean(wanted) && (side.name ?? "").trim().toLowerCase() === wanted;
}

function winnerOf(match: FormMatch): "home" | "away" | null {
  if (match.status !== "completed") return null;
  const home = match.home.score;
  const away = match.away.score;
  if (home === null || away === null || home === away) return null;
  return home > away ? "home" : "away";
}

function formHref(id: string): string {
  return `/matches/${encodeURIComponent(id)}`;
}

/**
 * Recent completed results for one team, newest first, from the provider board.
 * Unknown scores stay "–" and never become a win or loss; every row links to the
 * match page and keeps the source provider for the credit line.
 */
/** Compact relative age for result rows ("14m ago", "3d ago"). Invalid or future stamps stay blank. */
export function relativeAge(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then) || now < then) return "";
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function recentForm(
  matches: readonly FormMatch[],
  team: { id: string; name?: string },
  limit = 5,
): TeamFormRow[] {
  const cap = Number.isFinite(Number(limit)) ? Math.min(10, Math.max(1, Math.trunc(Number(limit)))) : 5;
  return matches
    .filter((match) => match.status === "completed")
    .filter((match) => sameSide(match.home, team) || sameSide(match.away, team))
    .slice()
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
    .slice(0, cap)
    .map((match) => {
      const homeSide = sameSide(match.home, team);
      const other = homeSide ? match.away : match.home;
      const winner = winnerOf(match);
      const ownScore = homeSide ? match.home.score : match.away.score;
      const otherScore = homeSide ? match.away.score : match.home.score;
      const outcome: FormOutcome =
        winner === null ? "D" : (winner === "home") === homeSide ? "W" : "L";
      return {
        id: match.id,
        opponent: other.name || other.short || other.teamId,
        outcome,
        score: ownScore === null || otherScore === null ? "–" : `${ownScore}–${otherScore}`,
        startsAt: match.startsAt,
        href: formHref(match.id),
        ...(match.source ? { source: match.source } : {}),
      };
    });
}
