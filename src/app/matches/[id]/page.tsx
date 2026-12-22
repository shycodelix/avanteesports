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
import { matchCenterBuckets, matchCenterCounts } from "@/lib/match-center";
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
  const boardCenter = matchCenterBuckets([...board.live, ...board.upcoming, ...board.results]);
  const boardCounts = matchCenterCounts(boardCenter);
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
        <section aria-labelledby="series-heading" className="match-scoreboard-enter section-rise max-w-2xl overflow-hidden rounded-xl border border-bone/10 bg-ink-2">
          <div className="flex items-center justify-between gap-3 border-b border-bone/10 px-5 py-3">
            <h2 id="series-heading" className="font-display text-xl">{scoreLabel}</h2>
            <StatusBadge status={match.status} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-4 sm:gap-5 sm:px-5">
            {sideRows.map(({ key, team }) => {
              const isHome = key === "home";
              const winner = key === score.winner;
              return (
                <div key={key} className={`min-w-0 ${isHome ? "" : "order-3 text-right"}`}>
                  <Link href={`/teams/${encodeURIComponent(team.id)}`} className={`${linkClass} min-w-0 gap-2 ${isHome ? "" : "flex-row-reverse"}`}>
                    <TeamBadge team={team} size="sm" />
                    <span className="wrap-break-word">{team.name}</span>
                  </Link>
                  <p className="mt-1 text-[10px] text-bone/45">
                    {winner ? "Winner · " : ""}
                    {key === "home" ? homeForm.length : awayForm.length} recent
                  </p>
                </div>
              );
            })}
            <div className={`order-2 col-start-2 row-start-1 px-1 text-center ${match.status === "upcoming" ? "max-w-[88px]" : ""}`}>
              {match.status === "upcoming" ? (
                <span className="block text-[11px] leading-tight text-bone/55">{formatKickoff(match.startsAt)}</span>
              ) : (
                <span className="flex items-center justify-center gap-2 font-display text-3xl leading-none text-bone tnum">
                  {sideRows[0].points ?? <><span aria-hidden>–</span><span className="sr-only">Score unavailable</span></>}
                  <span className="text-bone/30" aria-hidden>:</span>
                  {sideRows[1].points ?? <><span aria-hidden>–</span><span className="sr-only">Score unavailable</span></>}
                </span>
              )}
            </div>
          </div>
          <div className="border-t border-bone/10 px-5 py-3">
            {match.status === "upcoming" && <p className="text-sm text-bone/65">No score before kickoff.</p>}
            {match.note && <p className="mt-3 text-sm text-bone/65">{match.note}</p>}
            {match.maps && match.maps.length > 0 && (
              <div className="mt-2">
                <h3 className="font-display text-base">Map results</h3>
                <ul className="mt-2">
                  {match.maps.map((map, index) => (
                    <li key={`${index}-${map.name}`} className="flex items-center justify-between gap-3 border-b border-bone/10 py-2 text-[13px] text-bone/70">
                      <span className="min-w-0 truncate">{map.name}</span>
                      <span className="flex shrink-0 items-center gap-2 tnum">
                        <span>{map.scoreA}</span>
                        <span className="text-bone/25" aria-hidden>–</span>
                        <span>{map.scoreB}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {match.stream && <a href={match.stream} target="_blank" rel="noreferrer" className={`${linkClass} mt-2`}>Watch / source →</a>}
            <SourceCredit label={match.source} className="mt-3" />
          </div>
        </section>

        <nav aria-label="Match centre sections" className="section-rule mt-4 flex max-w-2xl flex-wrap gap-x-4 gap-y-2 py-3 text-[12px] text-bone/65">
          {boardCounts.sections.map((section) => (
            <Link
              key={section.id}
              prefetch={false}
              href={canonicalPath("/matches", { status: section.id })}
              className={`${linkClass} px-0`}
            >
              {section.id === "live" ? "Live" : section.id === "upcoming" ? "Upcoming" : "Results"} {section.count}
            </Link>
          ))}
        </nav>

        <section aria-labelledby="form-heading" className="section-rule section-rise section-rise-late mt-8 max-w-2xl">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="form-heading" className="font-display text-xl tracking-[-0.02em]">Recent form</h2>
            <span className="text-[10px] text-bone/40">Last completed provider results</span>
          </div>
          <div className="card-grid-motion mt-3 grid gap-3 sm:grid-cols-2">
            <TeamForm teamName={home.name} results={homeForm} />
            <TeamForm teamName={away.name} results={awayForm} />
          </div>
          {formSources.length > 0 && (
            <CreditLine source={formSources.join(" · ")} fetchedAt={board.generatedAt} />
          )}
        </section>
      </div>
    </>
  );
}
