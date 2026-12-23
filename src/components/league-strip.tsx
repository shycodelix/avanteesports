import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { leagueStripRows, prettifySlug } from "@/lib/esports/league-strip";
import type { Tournament } from "@/lib/types";

/**
 * Reference-style league label strip: one horizontal scroll row of league
 * names with split stage pills. Pattern only; every row is a real Tournament
 * supplied by the board, and zero rows hide the block. No numbers are invented.
 */
export function LeagueStrip({ leagues, titleId }: { leagues: Tournament[]; titleId?: string }) {
  const rows = leagueStripRows(leagues, 6, titleId);
  if (rows.length === 0) return null;
  const label = typeof titleId === "string" ? titleId.trim() : "";
  const scope = label ? prettifySlug(label) : "";
  const heading = scope ? `Leagues — ${scope}` : "Leagues";
  const regionLabel = scope ? `Leagues for ${scope}` : "Leagues";
  return (
    <section className="wrap py-8" aria-label={regionLabel}>
      <Reveal>
        <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
          <h2 className="text-[12px] font-normal uppercase tracking-[0.3px] text-bone/40">{heading}</h2>
          <Link
            href="/leagues"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-bone/55 transition-colors duration-150 hover:text-bone"
          >
            VIEW ALL <span aria-hidden>→</span>
          </Link>
        </div>
        <ul className="flex min-w-0 gap-2 overflow-x-auto pb-1" aria-label="League labels">
          {rows.map((row) => (
            <li key={row.id} className="shrink-0">
              <Link
                href={row.href}
                className="flex min-h-[44px] items-center gap-2 rounded-lg border border-bone/10 bg-ink-2 px-3 py-2 transition-colors duration-150 hover:bg-bone/[0.04]"
              >
                <span
                  className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded bg-bone/[0.06] text-[9px] font-bold text-bone/60"
                  aria-hidden
                >
                  {row.initials}
                </span>
                <span className="whitespace-nowrap text-[13px] font-medium text-bone">{row.title}</span>
                {row.stage && (
                  <span className="whitespace-nowrap rounded bg-bone/[0.06] px-1.5 py-0.5 text-[11px] uppercase tracking-[0.04em] text-bone/45">
                    {row.stage}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
