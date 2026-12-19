import Link from "next/link";

import { formatDayMonth } from "@/lib/format";
import type { TeamFormRow } from "@/lib/match-form";

const TONE: Record<TeamFormRow["outcome"], string> = {
  W: "border-cobalt/60 bg-cobalt/15 text-bone",
  L: "border-bone/15 text-bone/45",
  D: "border-bone/15 text-bone/35",
};

/** Compact W/L/D strip for a team header. Unknown results read "–". */
export function FormPills({ teamName, results }: { teamName: string; results: TeamFormRow[] }) {
  if (results.length === 0) {
    return (
      <p className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-bone/45">
        <span className="uppercase tracking-[0.3px]">Form</span>
        <span className="text-bone/40">No completed provider results yet</span>
      </p>
    );
  }
  return (
    <p className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-bone/45">
      <span className="uppercase tracking-[0.3px]">Form</span>
      <span className="flex items-center gap-1" aria-label={`${teamName} recent form: ${results.map((row) => row.outcome).join(" ")}`}>
        {results.map((row) => (
          <span
            key={row.id}
            className={`inline-flex h-5 w-5 items-center justify-center rounded-sm border text-[11px] font-medium ${TONE[row.outcome]}`}
          >
            {row.outcome === "D" ? "–" : row.outcome}
          </span>
        ))}
      </span>
      <span className="text-bone/35">last {results.length}</span>
    </p>
  );
}

/** Sheep-style form block: real completed provider rows only, never invented.
    An empty provider window keeps the block and states plainly that no rows exist. */
export function TeamForm({ teamName, results }: { teamName: string; results: TeamFormRow[] }) {
  if (results.length === 0) {
    return (
      <div className="overflow-hidden rounded-xl border border-bone/10 bg-ink-2" aria-label={`${teamName} recent form`}>
        <div className="flex items-center justify-between gap-3 border-b border-bone/10 px-3 py-2.5">
          <h3 className="min-w-0 truncate text-[12px] font-medium uppercase tracking-[0.3px] text-bone/70">{teamName}</h3>
          <span className="text-[10px] text-bone/35">No rows</span>
        </div>
        <p className="px-3 py-4 text-[12px] leading-relaxed text-bone/50">
          No completed provider results in the current provider window. Nothing is filled in here.
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-bone/10 bg-ink-2" aria-label={`${teamName} recent form`}>
      <div className="flex items-center justify-between gap-3 border-b border-bone/10 px-3 py-2.5">
        <h3 className="min-w-0 truncate text-[12px] font-medium uppercase tracking-[0.3px] text-bone/70">{teamName}</h3>
        <span className="flex shrink-0 items-center gap-1" aria-label={`${teamName} form: ${results.map((row) => row.outcome).join(" ")}`}>
          {results.map((row) => (
            <span
              key={row.id}
              className={`inline-flex h-5 w-5 items-center justify-center rounded-sm border text-[11px] font-medium ${TONE[row.outcome]}`}
            >
              {row.outcome === "D" ? "–" : row.outcome}
            </span>
          ))}
        </span>
      </div>
      <ul className="divide-y divide-bone/10">
        {results.map((row) => (
          <li key={row.id}>
            <Link
              href={row.href}
              className="team-form-row group flex min-h-[44px] items-center justify-between gap-3 px-3 py-2 text-[12px] transition-colors duration-150 hover:bg-bone/[0.04]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border text-[11px] font-medium ${TONE[row.outcome]}`}>
                  <span aria-hidden>{row.outcome === "D" ? "–" : row.outcome}</span>
                  <span className="sr-only">{row.outcome === "W" ? "Win" : row.outcome === "L" ? "Loss" : "Draw or unknown"}</span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-bone/80 group-hover:text-bone">{row.opponent}</span>
                  <span className="text-[10px] text-bone/35 tnum">{formatDayMonth(row.startsAt)}</span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-display text-sm text-bone/70 tnum">{row.score}</span>
                <span className="team-form-chevron text-bone/30 transition-transform duration-150" aria-hidden>→</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
