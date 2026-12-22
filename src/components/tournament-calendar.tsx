import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { tournamentCalendarRows } from "@/lib/esports/tournament-calendar";
import type { Tournament } from "@/lib/types";

function dayLabel(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

/**
 * Reference-style tournament calendar: real start and end dates only, shown
 * from the supplied board rows. Pattern only; zero rows hide the block. No
 * numbers are invented.
 */
export function TournamentCalendar({ leagues }: { leagues: Tournament[] }) {
  const rows = tournamentCalendarRows(leagues);
  if (rows.length === 0) return null;
  return (
    <section className="wrap py-4" aria-label="Tournament calendar">
      <Reveal>
        <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
          <h2 className="text-[12px] font-normal uppercase tracking-[0.3px] text-bone/40">Tournament calendar</h2>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Tournament calendar rows">
          {rows.map((row) => (
            <li key={row.id} className="min-w-0 rounded-lg border border-bone/10 bg-ink-2">
              <Link
                href={row.href}
                className="flex min-h-[44px] items-center justify-between gap-2 border-b border-bone/10 px-3 py-2 text-[13px] font-medium text-bone transition-colors duration-150 hover:bg-bone/[0.04]"
              >
                <span className="truncate">{row.title}</span>
                <span aria-hidden className="text-bone/40">→</span>
              </Link>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-3 py-2 text-[12px] text-bone/70">
                <time dateTime={row.startsAt}>{dayLabel(row.startsAt)}</time>
                {row.endsAt ? (
                  <>
                    <span aria-hidden className="text-bone/30">–</span>
                    <time dateTime={row.endsAt}>{dayLabel(row.endsAt)}</time>
                  </>
                ) : null}
                {row.status ? <span className="text-bone/40">{row.status}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
