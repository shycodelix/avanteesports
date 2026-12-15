import type { Metadata } from "next";
import Link from "next/link";

import { allowedValue, canonicalPath, openGraphBase, twitterBase } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

import { DataFreshness } from "@/components/data-freshness";
import { FilterBar } from "@/components/filter-bar";
import { LiveStats } from "@/components/live-stats";
import { MatchCard } from "@/components/match-card";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { TeamBadge } from "@/components/team-badge";
import { titleById } from "@/data/catalogue";
import { getLiveBoard, getTeamOrFallback, getTitles } from "@/lib/content";
import { formatKickoff } from "@/lib/format";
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
  searchParams: Promise<{ title?: string; status?: string; q?: string }>;
}

function ResultRow({ match }: { match: Match }) {
  const home = getTeamOrFallback(match.home.teamId, match.home.name, match.home.short, match.home.logoUrl);
  const away = getTeamOrFallback(match.away.teamId, match.away.name, match.away.short, match.away.logoUrl);
  const homeWon = (match.home.score ?? 0) > (match.away.score ?? 0);
  const title = titleById.get(match.titleId);

  return (
    <li className="grid grid-cols-1 gap-1.5 border-b border-bone/10 py-4 transition-colors hover:bg-bone/[0.02] md:grid-cols-[92px_1fr_1fr_auto] md:items-center md:gap-6">
      <span className="hidden text-[11px] text-bone/40 tnum md:block">
        {formatKickoff(match.startsAt)}
      </span>
      <span className="flex min-w-0 items-center gap-2.5">
        <TeamBadge team={home} size="sm" />
        <span className={`flex-1 text-[13px] leading-tight ${homeWon ? "text-bone" : "text-bone/50"}`}>
          {home.name}
        </span>
        <span className="font-display text-sm text-bone tnum">{match.home.score}</span>
      </span>
      <span className="flex min-w-0 items-center gap-2.5">
        <TeamBadge team={away} size="sm" />
        <span className={`flex-1 text-[13px] leading-tight ${homeWon ? "text-bone/50" : "text-bone"}`}>
          {away.name}
        </span>
        <span className="font-display text-sm text-bone/70 tnum">{match.away.score}</span>
      </span>
      <span className="hidden justify-self-end text-[10px] text-bone/35 md:block">
        {title?.short} · {match.tournament}
      </span>
    </li>
  );
}

function EmptyState() {
  return (
    <div className="border border-bone/15 bg-ink-2 p-8">
      <h2 className="display-lg">No fixtures in this view.</h2>
      <p className="mt-3 max-w-md text-sm text-bone/55">
        No provider matches are available for this view. Try another title or
        status filter.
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
  const q = params.q ?? "";
  const needle = q.trim().toLowerCase();

  const [board, titles] = await Promise.all([
    getLiveBoard(),
    Promise.resolve(getTitles()),
  ]);

  const matches: Match[] = [...board.live, ...board.upcoming, ...board.results].filter(
    (match) => {
      if (titleId !== "all" && match.titleId !== titleId) return false;
      if (status !== "all" && match.status !== status) return false;
      if (!needle) return true;
      const title = titleById.get(match.titleId);
      return `${match.home.name} ${match.away.name} ${match.tournament} ${title?.short ?? ""} ${title?.name ?? ""}`
        .toLowerCase()
        .includes(needle);
    },
  );
  const live = matches.filter((match) => match.status === "live");
  const upcoming = matches.filter((match) => match.status === "upcoming");
  const results = matches
    .filter((match) => match.status === "completed")
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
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
          { label: "Fixtures", value: String(matches.length) },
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
        current={{ title: params.title, status: params.status, q: params.q }}
        searchPlaceholder="Search matches"
        resultLabel={
          q
            ? `${matches.length} results for “${q}”`
            : `${matches.length} fixtures in view`
        }
      />

      <div className="wrap py-12 md:py-16">
        {/* Every figure here is a count of provider rows, or the block says why not. */}
        <LiveStats board={board} className="mb-12" />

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
            <ul>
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
