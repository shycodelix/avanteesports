import type { Metadata } from "next";
import Link from "next/link";

import { allowedValue, canonicalPath, openGraphBase, twitterBase } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

import { DataFreshness } from "@/components/data-freshness";
import { FilterBar } from "@/components/filter-bar";
import { LiveStats } from "@/components/live-stats";
import { MatchCard } from "@/components/match-card";
import { MatchDetailsLink } from "@/components/match-details-link";
import { PageHeader } from "@/components/page-header";
import { SourceCredit } from "@/components/source-credit";
import { StatusBadge } from "@/components/status-badge";
import { TeamBadge } from "@/components/team-badge";
import { titleById } from "@/data/catalogue";
import { competitionKey, competitions } from "@/lib/competition";
import { getLiveBoard, getTeamOrFallback, getTitles } from "@/lib/content";
import { allowedDay, calendarDayRail, manilaDay } from "@/lib/event-window";
import { formatKickoff, formatWeekday } from "@/lib/format";
import { filterMatchCenter, matchCenterBuckets, matchCenterCounts } from "@/lib/match-center";
import { seriesScore } from "@/lib/match-display";
import { relativeAge } from "@/lib/match-form";
import type { Match } from "@/lib/types";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; status?: string; q?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const canonical = canonicalPath("/matches", {
    title: allowedValue(params.title, getTitles().map((title) => title.id)),
    status: allowedValue(params.status, ["live", "upcoming", "completed"] as const),
  });

  const card = {
    url: "/matches/opengraph-image",
    alt: "Matches and fixtures — Avante Esports",
  };

  return {
    title: "Matches & live tracker",
    description:
      "Live scores, upcoming fixtures and recent results from connected esports data providers. Coverage varies by title.",
    alternates: { canonical },
    openGraph: openGraphBase(canonical, "website", card),
    twitter: twitterBase(card),
  };
}

export const dynamic = "force-dynamic";

interface MatchesPageProps {
  searchParams: Promise<{ title?: string; status?: string; q?: string; day?: string | string[]; competition?: string | string[] }>;
}

function MatchDateRail({
  rail,
  current,
  today,
  sourceLabel,
}: {
  rail: ReturnType<typeof calendarDayRail>;
  current: { title?: string; status?: string; q?: string; day?: string };
  today?: string;
  sourceLabel: string;
}) {
  const hrefFor = (day?: string) => canonicalPath("/matches", { ...current, day });
  const jumpClass = "inline-flex min-h-11 items-center px-2 text-xs text-bone/65 transition-colors hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-cobalt";
  return (
    <div className="border-b border-bone/10 bg-ink-2">
      <nav aria-label="Match dates in Philippine time" className="wrap py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <span className="text-xs font-medium text-bone/70">Kickoff date · PHT</span>
          <div className="flex flex-wrap items-center">
            {rail.earlier && <Link prefetch={false} href={hrefFor(rail.earlier)} className={jumpClass}>← Earlier fixtures</Link>}
            <Link prefetch={false} href={hrefFor()} aria-current={!current.day ? "true" : undefined} className={`${jumpClass} ${!current.day ? "underline underline-offset-4" : ""}`}>
              All dates
            </Link>
            {rail.later && <Link prefetch={false} href={hrefFor(rail.later)} className={jumpClass}>Later fixtures →</Link>}
          </div>
        </div>
        <ul className="flex gap-1.5 overflow-x-auto py-1">
          {rail.days.map(({ day, count }) => {
            const active = day === current.day;
            return (
              <li key={day} className="min-w-[86px] flex-1">
                <Link
                  prefetch={false}
                  href={hrefFor(day)}
                  aria-current={active ? "true" : undefined}
                  className={`flex min-h-[48px] flex-col justify-center gap-0.5 rounded-md border px-2 py-1.5 text-[11px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cobalt ${active ? "border-bone bg-bone text-ink" : "border-bone/15 text-bone/75 hover:border-bone/40 hover:text-bone"}`}
                >
                  <time dateTime={day} className="whitespace-nowrap font-medium">{formatWeekday(day)}</time>
                  <span>
                    {day === today ? "Today" : ""}
                    {day === today && count > 0 ? " · " : ""}
                    {count > 0 ? `${count} ${count === 1 ? "match" : "matches"}` : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {sourceLabel && <SourceCredit label={sourceLabel} className="mt-1" />}
      </nav>
    </div>
  );
}

function MatchStateTabs({
  current,
  liveCount,
}: {
  current: { title?: string; status?: string; q?: string; day?: string };
  liveCount: number;
}) {
  const items = [
    { key: undefined, label: "All" },
    { key: "live" as const, label: liveCount > 0 ? `Live ${liveCount}` : "Live" },
    { key: "upcoming" as const, label: "Upcoming" },
    { key: "completed" as const, label: "Results" },
  ];
  const tabClass = "inline-flex min-h-9 items-center rounded-md px-3 text-[11px] font-medium transition-colors sm:min-h-7 sm:px-2.5";
  return (
    <div className="border-b border-bone/10 bg-ink">
      <nav aria-label="Match state" className="wrap flex items-center justify-between gap-3 py-2.5">
        <span className="text-[11px] text-bone/45">Schedule &amp; results</span>
        <div className="inline-flex rounded-md border border-bone/15 bg-ink-2 p-0.5" role="group" aria-label="Filter matches by state">
          {items.map((item) => {
            const active = (current.status ?? undefined) === item.key;
            const href = canonicalPath("/matches", { ...current, status: item.key, day: current.day });
            return (
              <Link
                key={item.label}
                prefetch={false}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`${tabClass} ${active ? "bg-bone text-ink shadow-sm" : "text-bone/60 hover:text-bone"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function ResultRow({ match }: { match: Match }) {
  const home = getTeamOrFallback(match.home.teamId, match.home.name, match.home.short, match.home.logoUrl);
  const away = getTeamOrFallback(match.away.teamId, match.away.name, match.away.short, match.away.logoUrl);
  const score = seriesScore(match);
  const title = titleById.get(match.titleId);
  const age = relativeAge(match.startsAt);

  return (
    <li className="grid grid-cols-1 gap-1.5 border-b border-bone/10 py-4 transition-colors hover:bg-bone/[0.02] md:grid-cols-[92px_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center md:gap-5">
      <span className="hidden text-[11px] text-bone/40 tnum md:block">
        <time dateTime={match.startsAt}>{formatKickoff(match.startsAt)}</time>
        {age && <span className="mt-0.5 block text-[10px] text-bone/30">{age}</span>}
      </span>
      <span className="flex min-w-0 items-center gap-2.5">
        <TeamBadge team={home} size="sm" />
        <span className={`flex-1 text-[13px] leading-tight ${score.winner === "away" ? "text-bone/65" : "text-bone"}`}>
          {home.name}
        </span>
        <span className="font-display text-sm text-bone tnum">{score.home ?? "–"}</span>
      </span>
      <span className="flex min-w-0 items-center gap-2.5">
        <TeamBadge team={away} size="sm" />
        <span className={`flex-1 text-[13px] leading-tight ${score.winner === "home" ? "text-bone/65" : "text-bone"}`}>
          {away.name}
        </span>
        <span className="font-display text-sm text-bone/70 tnum">{score.away ?? "–"}</span>
      </span>
      <span className="flex min-w-0 items-center justify-between gap-3 md:justify-self-end">
        <span className="min-w-0 truncate text-[11px] text-bone/55 md:hidden lg:block lg:max-w-[12rem]">
          {title?.short} · {match.tournament}
        </span>
        <MatchDetailsLink id={match.id} home={home.name} away={away.name} />
      </span>
    </li>
  );
}

function EmptyState() {
  return (
    <div className="border border-bone/15 bg-ink-2 p-8">
      <h2 className="display-lg">No fixtures in this view.</h2>
      <p className="mt-3 max-w-md text-sm text-bone/55">
        No provider matches are available for this view. Try another date, title
        or status filter.
      </p>
      <Link
        href="/matches"
        className="mt-6 inline-flex border-b border-bone/25 pb-1 text-[12px] text-bone/70 transition-colors hover:border-cobalt hover:text-bone"
      >
        Show every match
      </Link>
    </div>
  );
}

export default async function MatchesPage({ searchParams }: MatchesPageProps) {
  const params = await searchParams;
  // Unknown values are dropped instead of being trusted into the filter.
  const titleId = allowedValue(params.title, getTitles().map((title) => title.id)) ?? "all";
  const status =
    allowedValue(params.status, ["live", "upcoming", "completed"] as const) ?? "all";
  // The board's own names are what a reader searches; an empty query is simply
  // the unfiltered board.
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const needle = q.toLowerCase();
  const day = allowedDay(typeof params.day === "string" ? params.day : undefined);
  const today = manilaDay(new Date().toISOString());

  const [board, titles] = await Promise.all([
    getLiveBoard(),
    Promise.resolve(getTitles()),
  ]);

  const fixtures = [...board.live, ...board.upcoming, ...board.results].filter(
    (row) => titleId === "all" || row.titleId === titleId,
  );
  const { options, selected } = competitions(fixtures, params.competition);
  const preFiltered = fixtures.filter((match) => !selected || competitionKey(match) === selected);
  const center = filterMatchCenter(matchCenterBuckets(preFiltered), {
    query: needle,
    haystack: (match) => {
      const title = titleById.get(match.titleId);
      return `${match.home.name} ${match.away.name} ${match.tournament} ${title?.short ?? ""} ${title?.name ?? ""}`;
    },
  });
  const statusCenter =
    status === "all"
      ? center
      : {
          live: status === "live" ? center.live : [],
          upcoming: status === "upcoming" ? center.upcoming : [],
          completed: status === "completed" ? center.completed : [],
        };
  const matchingFilters = [...statusCenter.live, ...statusCenter.upcoming, ...statusCenter.completed];
  const matches = day ? matchingFilters.filter((match) => manilaDay(match.startsAt) === day) : matchingFilters;
  const rail = calendarDayRail(day ?? today, matchingFilters.map((match) => match.startsAt));
  const sourceLabel = [...new Set(matchingFilters.map((match) => match.source))].sort().join(", ");
  const current = {
    title: titleId === "all" ? undefined : titleId,
    status: status === "all" ? undefined : status,
    competition: selected,
    q: q || undefined,
    day,
  };
  const matchCenter = matchCenterBuckets(matches);
  const live = matchCenter.live;
  const upcoming = matchCenter.upcoming;
  const results = matchCenter.completed
    .slice()
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  const counts = matchCenterCounts({ live, upcoming, completed: results });
  const filtered = status !== "all";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Matches", path: "/matches" },
            ]),
          ).replace(/</g, "\\u003c"),
        }}
      />
      <PageHeader
        label="Matches"
        title={
          <>
            The board,
            <br />
            as it happens.
          </>
        }
        description="Live scores, upcoming fixtures and recent results from connected providers. Coverage varies by title; times are shown in PHT."
        meta={[
          { label: "Live", value: String(live.length) },
          { label: "Fixtures", value: String(counts.total) },
        ]}
      >
        <DataFreshness board={board} className="mt-6" />
      </PageHeader>

      <FilterBar
        basePath="/matches"
        groups={[
          {
            key: "title",
            label: "Title",
            options: [
              { value: "all", label: "All titles" },
              ...titles.map((title) => ({ value: title.id, label: title.short })),
            ],
          },
          {
            key: "status",
            label: "State",
            options: [
              { value: "all", label: "Everything" },
              { value: "live", label: "Live" },
              { value: "upcoming", label: "Upcoming" },
              { value: "completed", label: "Results" },
            ],
          },
        ]}
        current={current}
        extraFilters={[{ key: "day", label: "Kickoff date" }, { key: "competition", label: "Competition" }]}
        searchPlaceholder="Search matches"
        resultLabel={
          q
            ? `${matches.length} results for “${q}”`
            : `${matches.length} fixtures in view`
        }
      />

      {options.length > 0 && (
        <form action="/matches" method="get" className="wrap flex flex-wrap items-center gap-3 py-3">
          {Object.entries(current).map(([key, value]) =>
            value && key !== "competition" ? <input key={key} name={key} type="hidden" value={value} /> : null,
          )}
          <label htmlFor="competition" className="text-xs font-medium text-bone/80">Competition</label>
          <select
            id="competition" name="competition" key={selected ?? "all"} defaultValue={selected ?? ""}
            className="min-h-11 min-w-0 max-w-full flex-1 rounded border border-bone/30 bg-ink-2 px-3 text-sm text-bone focus-visible:outline-2 focus-visible:outline-cobalt md:max-w-md"
          >
            <option value="">All competitions</option>
            {options.map(({value, label}) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="min-h-11 rounded bg-bone px-4 text-sm text-ink hover:bg-white focus-visible:outline-2 focus-visible:outline-cobalt active:opacity-80">
            Apply
          </button>
        </form>
      )}

      <MatchDateRail rail={rail} current={current} today={today} sourceLabel={sourceLabel} />
      <MatchStateTabs current={current} liveCount={live.length} />

      <div className="wrap py-12 md:py-16">
        {/* Every figure here is a count of provider rows, or the block says why not. */}
        {!selected && <LiveStats board={board} className="mb-12" />}

        {matches.length === 0 && <EmptyState />}

        {live.length > 0 && (
          <section className="mb-16">
            <div className="mb-5 flex items-center justify-between gap-4 border-b border-live/30 pb-3">
              <h2 className="flex items-center gap-2 font-display text-xl tracking-[-0.02em]">
                <span
                  className="live-pulse h-2 w-2 rounded-full bg-live"
                  aria-hidden
                />
                On air now
              </h2>
              <span className="text-[11px] text-bone/35">
                {live.length} broadcast{live.length > 1 ? "s" : ""}
              </span>
            </div>
            <div className="card-grid-motion grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {live.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          </section>
        )}

        {upcoming.length > 0 && (
          <section className={live.length > 0 ? "" : "mb-16"}>
            <div className="mb-5 flex items-center justify-between gap-4 border-b border-bone/15 pb-3">
              <h2 className="font-display text-xl tracking-[-0.02em]">Upcoming</h2>
              <span className="text-[11px] text-bone/35">{upcoming.length} scheduled</span>
            </div>
            <div className="card-grid-motion grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {upcoming.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          </section>
        )}

        {results.length > 0 && (
          <section className={upcoming.length > 0 || live.length > 0 ? "mt-16" : ""}>
            <div className="mb-3 flex items-center justify-between gap-4 border-b border-bone/15 pb-3">
              <h2 className="font-display text-xl tracking-[-0.02em]">Results</h2>
              <span className="text-[11px] text-bone/35">Newest first</span>
            </div>
            <ul className="card-grid-motion">
              {results.map((match) => (
                <ResultRow key={match.id} match={match} />
              ))}
            </ul>
          </section>
        )}

        {filtered && matches.length > 0 && (
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <StatusBadge status={status} />
            <span className="text-[11px] text-bone/35">
              Filtered view · clear it on the bar above
            </span>
          </div>
        )}

        <div className="mt-14 grid gap-6 border-t border-bone/10 pt-6 md:grid-cols-[1fr_auto] md:items-center">
          <p className="max-w-xl text-[11px] leading-relaxed text-bone/35">
            Only provider-supplied matches are shown. Availability and refresh
            state are shown above.
          </p>
          <span className="text-[11px] text-bone/35">
            {new Set(matches.map((match) => match.titleId)).size} titles · times in
            PHT
          </span>
        </div>
      </div>
    </>
  );
}
