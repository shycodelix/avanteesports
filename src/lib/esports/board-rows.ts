import type { BoardMatch } from "./types";

/** Where a row without a stream link sends the reader. */
export const BOARD_FALLBACK_URL = "https://avanteesports.vercel.app/matches";

/** A board row as the rail renders it: the match plus the link and the read time. */
export interface BoardRow extends BoardMatch {
  sourceUrl: string;
  fetchedAt: string;
}

/**
 * The rows one tab shows.
 *
 * `source` is carried, not recomputed: the credit line under the table names the
 * provider the row came from, so a row without it renders a blank credit. Typing
 * the argument as `BoardMatch` is what makes that a compile error rather than a
 * blank at run time — `Match` has no `source`.
 */
export function boardRows(matches: BoardMatch[], fetchedAt: string): BoardRow[] {
  return matches.map((m) => ({
    ...m,
    source: m.source,
    sourceUrl: m.stream ?? BOARD_FALLBACK_URL,
    fetchedAt,
  }));
}
