import Link from "next/link";

import { Reveal } from "@/components/reveal";
import { teamRecordRows } from "@/lib/esports/team-records";
import type { TeamRecord } from "@/lib/types";

/**
 * Team records from the supplied board rows. Wins, losses and games played are
 * copied as supplied; no percentage, rating or derived number is added. Zero
 * rows hide the block.
 */
export function TeamRecordStrip({ records, limit, titleId, teamId }: { records: TeamRecord[]; limit?: number; titleId?: string; teamId?: string }) {
  const rows = teamRecordRows(records, limit, titleId);
  if (rows.length === 0) return null;
  const scopedRows = typeof teamId === "string" && teamId.trim() ? teamRecordRows(records, limit, titleId, teamId) : rows;
  if (scopedRows.length === 0) return null;
  const label = typeof titleId === "string" ? titleId.trim() : "";
  const teamLabel = typeof teamId === "string" && teamId.trim() ? scopedRows[0].name : "";
  const scope = [label, teamLabel].filter(Boolean).join(" · ");
  const heading = scope ? `Team records — ${scope}` : "Team records";
  const regionLabel = scope ? `Team records for ${scope}` : "Team records";
  return (
    <section className="wrap py-4" aria-label={regionLabel}>
      <Reveal>
        <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
          <h2 className="text-[12px] font-normal uppercase tracking-[0.3px] text-bone/40">{heading}</h2>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Team records rows">
          {scopedRows.map((row) => (
            <li key={row.id} className="min-w-0 rounded-lg border border-bone/10 bg-ink-2">
              <Link
                href={row.href}
                className="flex min-h-[44px] items-center justify-between gap-2 border-b border-bone/10 px-3 py-2 text-[13px] font-medium text-bone transition-colors duration-150 hover:bg-bone/[0.04]"
              >
                <span className="truncate">{row.name}</span>
                <span className="text-bone/60 tnum">{row.wins}W–{row.losses}L</span>
              </Link>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-3 py-2 text-[12px] text-bone/70">
                <span>{row.played} played</span>
                {row.titleId ? <span className="text-bone/40">{row.titleId}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
