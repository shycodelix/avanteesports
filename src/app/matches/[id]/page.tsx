import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CreditLine } from "@/components/credit-line";
import { PageHeader } from "@/components/page-header";
import { SourceCredit } from "@/components/source-credit";
import { StatusBadge } from "@/components/status-badge";
import { TeamBadge } from "@/components/team-badge";
import { TeamForm } from "@/components/team-form";
import { titleById } from "@/data/catalogue";
import { getLiveBoard, getTeamOrFallback } from "@/lib/content";
import { manilaDay } from "@/lib/event-window";
import { formatKickoff } from "@/lib/format";
import { findMatch, seriesScore } from "@/lib/match-display";
import { recentForm } from "@/lib/match-form";
import { canonicalPath } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Match details",
  robots: { index: false, follow: true },
};

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const board = await getLiveBoard();
  const match = findMatch([...board.live, ...board.upcoming, ...board.results], id);
  if (!match) notFound();

  const home = getTeamOrFallback(match.home.teamId, match.home.name, match.home.short, match.home.logoUrl);
  const away = getTeamOrFallback(match.away.teamId, match.away.name, match.away.short, match.away.logoUrl);
  const kickoffDay = manilaDay(match.startsAt);
  const calendarHref = canonicalPath("/matches", { title: match.titleId, day: kickoffDay });
  const score = seriesScore(match);
  const sideRows = [
    { key: "home", team: home, points: score.home },
    { key: "away", team: away, points: score.away },
  ] as const;
  const title = titleById.get(match.titleId);
  const scoreLabel = match.status === "upcoming" ? "Matchup" : match.source === "opendota" ? "Game result" : "Series score";
  const homeForm = recentForm(board.results, { id: home.id, name: home.name }, 5);
  const awayForm = recentForm(board.results, { id: away.id, name: away.name }, 5);
  const formSources = [...new Set([...homeForm, ...awayForm].map((row) => row.source).filter(Boolean))];
  const linkClass = "inline-flex min-h-11 items-center px-1 text-[13px] text-bone/70 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt active:text-cobalt";

  return (
    <>
      <PageHeader
        label={match.tournament}
        title={`${home.name} vs ${away.name}`}
        description={[title?.short, match.stage, `BO${match.bestOf}`, `${formatKickoff(match.startsAt)} PHT`].filter(Boolean).join(" · ")}
      >
        <nav aria-label="Match navigation" className="mt-4 flex flex-wrap gap-x-4">
          <Link prefetch={false} href={calendarHref} className={linkClass}>← {kickoffDay ? "Matchday calendar" : "Title calendar"}</Link>
          <Link prefetch={false} href="/matches" className={linkClass}>All matches</Link>
        </nav>
      </PageHeader>
      <div className="wrap py-10">
        <section aria-labelledby="series-heading" className="max-w-2xl border border-bone/10 bg-ink-2 px-5 py-4">
          <div className="flex items-center justify-between gap-3 border-b border-bone/10 pb-3">
            <h2 id="series-heading" className="font-display text-xl">{scoreLabel}</h2>
            <StatusBadge status={match.status} />
          </div>
          <ul>
            {sideRows.map(({ key, team, points }) => (
              <li key={key} className="flex items-center justify-between gap-3 border-b border-bone/10 py-2">
                <Link href={`/teams/${encodeURIComponent(team.id)}`} className={`${linkClass} min-w-0 gap-2`}>
                  <TeamBadge team={team} size="sm" />
                  <span className="wrap-break-word">{team.name}</span>
                </Link>
                {key === score.winner && <span className="ml-auto text-[11px] text-bone/65">Winner</span>}
                {match.status !== "upcoming" && (
                  <span className="shrink-0 font-display text-2xl tnum">
                    {points ?? <><span aria-hidden>–</span><span className="sr-only">Score unavailable</span></>}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {match.status === "upcoming" && <p className="mt-3 text-sm text-bone/65">No score before kickoff.</p>}
          {match.note && <p className="mt-3 text-sm text-bone/65">{match.note}</p>}
          {match.maps && match.maps.length > 0 && (
            <div className="mt-5">
              <h3 className="font-display text-base">Map results</h3>
              <ul className="mt-2">
                {match.maps.map((map, index) => (
                  <li key={`${index}-${map.name}`} className="flex justify-between gap-3 border-b border-bone/10 py-2 text-[13px] text-bone/70">
                    <span>{map.name}</span>
                    <span className="tnum">{map.scoreA} – {map.scoreB}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {match.stream && <a href={match.stream} target="_blank" rel="noreferrer" className={`${linkClass} mt-2`}>Watch / source →</a>}
          <SourceCredit label={match.source} className="mt-3" />
        </section>

        {(homeForm.length > 0 || awayForm.length > 0) && (
          <section aria-labelledby="form-heading" className="mt-8 max-w-2xl">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="form-heading" className="font-display text-xl tracking-[-0.02em]">Recent form</h2>
              <span className="text-[10px] text-bone/40">Last completed provider results</span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <TeamForm teamName={home.name} results={homeForm} />
              <TeamForm teamName={away.name} results={awayForm} />
            </div>
            <CreditLine source={formSources.join(" · ") || match.source} fetchedAt={board.generatedAt} />
          </section>
        )}
      </div>
    </>
  );
}
