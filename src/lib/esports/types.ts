import type { Match, TeamRecord, Tournament } from "@/lib/types";

/**
 * The normalised surface every provider is reduced to.
 *
 * Nothing outside `src/lib/esports` sees a provider's own shape: a PandaScore
 * match, an OpenDota live game and a VLR row all come out as `BoardMatch`, and
 * the app keeps reading the `Match` contract it already knew.
 */
export type ProviderId = "pandascore" | "opendota" | "liquipedia" | "vlr";

export interface ProviderHealth {
  id: ProviderId;
  /** Whether the credentials or switch this provider needs are present. */
  configured: boolean;
  ok: boolean;
  /** Human-readable reason for a degraded read. Never contains a secret. */
  note?: string;
  items: number;
  latencyMs: number;
}

export interface BoardMatch extends Match {
  source: ProviderId;
  competitionId?: string;
}

export interface LiveBoard {
  /** ISO timestamp of the read that produced this board. */
  generatedAt: string;
  live: BoardMatch[];
  upcoming: BoardMatch[];
  results: BoardMatch[];
  tournaments: Tournament[];
  teamRecords: TeamRecord[];
  health: ProviderHealth[];
  /** True when no provider returned any usable matches or tournaments. */
  degraded: boolean;
}

export interface ProviderResult<T> {
  items: T[];
  health: ProviderHealth;
}

export function emptyHealth(
  id: ProviderId,
  configured: boolean,
  note?: string,
): ProviderHealth {
  return { id, configured, ok: false, note, items: 0, latencyMs: 0 };
}

/**
 * One note per distinct warning.
 *
 * The same warning can arrive through two fetches — both matches and
 * tournaments read the videogame list — and joining them without this repeats
 * it, which reads to a reader as though the fault happened twice.
 */
export function joinNotes(...notes: (string | undefined)[]): string | undefined {
  const unique = Array.from(
    new Set(notes.filter((note): note is string => Boolean(note))),
  );
  return unique.length > 0 ? unique.join(" · ") : undefined;
}
