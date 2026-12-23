import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { matchdayRows } from "@/lib/esports/matchday-rail";
import type { BoardMatch } from "@/lib/esports/types";

/**
 * Reference-style matchday rail: one horizontal scroll row of real match days
 * with the real kickoff time and side names. Pattern only; zero rows hide the
 * block. No count, rating or view number is invented.
 */
export function MatchdayRail({ matches, tournament, limit }: { matches: BoardMatch[]; tournament?: string; limit?: number }) {
  const rows = matchdayRows(matches, limit, tournament);
  if (rows.length === 0) return null;
  const label = typeof tournament === "string" ? tournament.trim() : "";
  const heading = label ? `Matchday rail — ${label}` : "Matchday rail";
  const regionLabel = label ? `Matchday rail for ${label}` : "Matchday rail";
  return (
    <section className="wrap py-8" aria-label={regionLabel}>
      <Reveal>
        <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
          <h2 className="text-[12px] font-normal uppercase tracking-[0.3px] text-bone/40">{heading}</h2>
          <Link
            href="/matches"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-bone/55 transition-colors duration-150 hover:text-bone"
          >
            VIEW ALL <span aria-hidden>→</span>
          </Link>
        </div>
        <ol className="flex min-w-0 gap-2 overflow-x-auto pb-1" aria-label="Matchdays">
          {rows.map((row) => (
            <li key={row.dateKey} className="min-w-[230px] shrink-0 rounded-lg border border-bone/10 bg-ink-2">
              <p className="border-b border-bone/10 px-3 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-bone/45">
                {row.dateLabel}
              </p>
              <ul>
                {row.matches.map((match) => (
                  <li key={match.id} className="border-b border-bone/10 last:border-b-0">
                    <Link
                      href={match.href}
                      className="flex min-h-[44px] items-center gap-2 px-3 py-2 text-[12px] text-bone transition-colors duration-150 hover:bg-bone/[0.04]"
                    >
                      <span className="w-10 shrink-0 text-bone/45 tnum">{match.time}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {match.home} <span aria-hidden>vs</span> {match.away}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
}
