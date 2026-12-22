import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { tournamentFactRows } from "@/lib/esports/tournament-facts";
import type { Tournament } from "@/lib/types";

/**
 * Reference-style tournament facts board: one compact row of real league
 * facts with the real values supplied by the board. Pattern only; zero rows
 * hide the block. No numbers are invented.
 */
export function TournamentFacts({ leagues }: { leagues: Tournament[] }) {
  const rows = tournamentFactRows(leagues);
  if (rows.length === 0) return null;
  return (
    <section className="wrap py-8" aria-label="Tournament facts">
      <Reveal>
        <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
          <h2 className="text-[12px] font-normal uppercase tracking-[0.3px] text-bone/40">Tournament facts</h2>
          <Link
            href="/leagues"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-bone/55 transition-colors duration-150 hover:text-bone"
          >
            VIEW ALL <span aria-hidden>→</span>
          </Link>
        </div>
        <ul className="flex min-w-0 gap-2 overflow-x-auto pb-1" aria-label="Tournament facts rows">
          {rows.map((row) => (
            <li key={row.id} className="min-w-[230px] shrink-0 rounded-lg border border-bone/10 bg-ink-2">
              <Link
                href={row.href}
                className="flex min-h-[44px] items-center justify-between gap-2 border-b border-bone/10 px-3 py-2 text-[13px] font-medium text-bone transition-colors duration-150 hover:bg-bone/[0.04]"
              >
                <span className="truncate">{row.title}</span>
                <span aria-hidden className="text-bone/40">→</span>
              </Link>
              <dl className="grid gap-1 px-3 py-2">
                {row.facts.map((fact) => (
                  <div key={fact.label} className="flex items-baseline justify-between gap-3 text-[12px]">
                    <dt className="text-bone/40">{fact.label}</dt>
                    <dd className="truncate text-bone/75">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
