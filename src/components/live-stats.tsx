import { cn } from "@/lib/cn";
import { SourceCredit } from "@/components/source-credit";
import { summariseBoard } from "@/lib/esports/summary";
import type { LiveBoard } from "@/lib/esports/types";

/**
 * The live stats block.
 *
 * Four counts, one row per provider, and the best records from completed
 * matches. It shows nothing it cannot count: when no provider answered it says
 * so, and a provider that is not configured is named as not configured rather
 * than drawn as healthy. That is the whole rule of this block — a number on
 * this page is always a row a provider returned.
 */
export function LiveStats({ board, className }: { board: LiveBoard; className?: string }) {
  const summary = summariseBoard(board);

  const figures = [
    { label: "Live", value: summary.live },
    { label: "Fixtures", value: summary.upcoming },
    { label: "Results", value: summary.results },
    { label: "Tournaments", value: summary.tournaments },
  ];

  return (
    <section className={cn("border border-bone/15 bg-ink-2", className)} aria-label="Live statistics">
      <div className="grid grid-cols-2 divide-bone/10 border-b border-bone/10 sm:grid-cols-4 sm:divide-x">
        {figures.map((figure) => (
          <div key={figure.label} className="px-4 py-4">
            <span className="text-[10px] uppercase tracking-[0.18em] text-bone/40">{figure.label}</span>
            <p className="mt-1 font-display text-2xl text-bone tnum">{figure.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-0 md:grid-cols-[1fr_1fr] md:divide-x md:divide-bone/10">
        <div className="border-b border-bone/10 px-4 py-4 md:border-b-0">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[10px] uppercase tracking-[0.18em] text-bone/40">Feeds</h2>
            <span className="text-[10px] text-bone/35 tnum">
              {summary.answering}/{summary.providers.length} answering
            </span>
          </div>
          {summary.providers.length === 0 ? (
            <p className="mt-2 text-[12px] leading-relaxed text-bone/50">
              No provider is connected, so there is nothing to count.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {summary.providers.map((provider) => (
                <li key={provider.id} className="flex items-center justify-between gap-3 text-[12px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        provider.ok ? "bg-cobalt" : provider.configured ? "bg-bone/40" : "bg-bone/20",
                      )}
                      aria-hidden
                    />
                    <span className="truncate text-bone/70">{provider.id}</span>
                  </span>
                  <span className="shrink-0 text-[11px] text-bone/40 tnum">
                    {provider.ok
                      ? `${provider.items} · ${provider.latencyMs} ms`
                      : provider.configured
                        ? "no answer"
                        : "not set up"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-4 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[10px] uppercase tracking-[0.18em] text-bone/40">Records</h2>
            <span className="text-[10px] text-bone/35">From results</span>
          </div>
          {summary.topTeams.length === 0 ? (
            <p className="mt-2 text-[12px] leading-relaxed text-bone/50">
              No completed matches from a provider yet, so no record is shown.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {summary.topTeams.map((team) => (
                <li
                  key={`${team.titleId}:${team.teamId}`}
                  className="flex items-center justify-between gap-3 text-[12px]"
                >
                  <span className="truncate text-bone/70">{team.name}</span>
                  <span className="shrink-0 text-[11px] text-bone/40 tnum">
                    {team.wins}–{team.losses}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-bone/10 px-4 py-2">
        <SourceCredit
          label={
            summary.providers.length
              ? summary.providers.map((provider) => provider.id).join(", ")
              : "no provider connected"
          }
        />
      </div>
    </section>
  );
}
