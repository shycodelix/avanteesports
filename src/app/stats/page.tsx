import type { Metadata } from "next";
import Link from "next/link";

import { allowedValue, canonicalPath, openGraphBase, twitterBase } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

import { ChiroStatsPanel } from "@/components/chiro-stats";
import { DataFreshness } from "@/components/data-freshness";
import { FilterBar } from "@/components/filter-bar";
import { OpenDotaStatsPanel } from "@/components/opendota-stats";
import { PageHeader } from "@/components/page-header";
import { RecentTeamForm } from "@/components/recent-team-form";
import { getLiveBoard, getOpenDotaStats, getTitle, getTitles } from "@/lib/content";
import { CIRCUITS } from "@/lib/esports/circuits";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; q?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const canonical = canonicalPath("/stats", {
    title: allowedValue(params.title, getTitles().map((title) => title.id)),
  });

  const card = {
    url: "/stats/opengraph-image",
    alt: "Team and player stats — Avante Esports",
  };

  return {
    title: "Team & player stats",
    description:
      "Provider-derived recent team records across covered esports titles, with OpenDota team rankings and player aggregates for Dota 2.",
    alternates: { canonical },
    openGraph: openGraphBase(canonical, "website", card),
    twitter: twitterBase(card),
  };
}

export const dynamic = "force-dynamic";

interface StatsPageProps {
  searchParams: Promise<{ title?: string; q?: string }>;
}

export default async function StatsPage({ searchParams }: StatsPageProps) {
  const params = await searchParams;
  // Unknown values fall back to all titles rather than an empty desk.
  const titleId = allowedValue(params.title, getTitles().map((title) => title.id)) ?? "all";
  const q = params.q ?? "";
  const includesDota = titleId === "all" || titleId === "dota-2";

  const [titles, openDota, board] = await Promise.all([
    Promise.resolve(getTitles()),
    includesDota ? getOpenDotaStats() : Promise.resolve(null),
    getLiveBoard(),
  ]);
  const teamRecords = board.teamRecords.filter(
    (record) => titleId === "all" || record.titleId === titleId,
  );

  const needle = q.trim().toLowerCase();
  const teams = openDota?.teams.filter((team) =>
    `${team.tag} ${team.name}`.toLowerCase().includes(needle),
  ) ?? [];
  const players = openDota?.players.filter((player) =>
    `${player.handle} ${player.realName} ${player.team} ${player.country}`
      .toLowerCase()
      .includes(needle),
  ) ?? [];
  const filteredRecords = teamRecords.filter((record) =>
    record.name.toLowerCase().includes(needle),
  );
  const data = openDota ? { ...openDota, teams, players } : null;
  const titleCount = new Set([
    ...filteredRecords.map((record) => record.titleId),
    ...(teams.length > 0 || players.length > 0 ? ["dota-2"] : []),
  ]).size;
  const teamCount = new Set([
    ...filteredRecords.map((record) => `${record.titleId}:${record.teamId}`),
    ...teams.map((team) => `dota-2:opendota-${team.id}`),
  ]).size;

  // Each covered game keeps its own circuit frame. A points table is never
  // computed from match scores, so the panel states where the figure comes from
  // instead of printing an invented one.
  const circuits = CIRCUITS.filter(
    (circuit) => titleId === "all" || circuit.titleId === titleId,
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Stats", path: "/stats" },
            ]),
          ).replace(/</g, "\\u003c"),
        }}
      />
      <PageHeader
        label="Stats"
        title={
          <>
            What the feeds,
            <br />
            actually report.
          </>
        }
        description="Recent win-loss records come from scored provider results. OpenDota adds Dota 2 team ratings and player aggregates; no cross-game performance metric is inferred."
        meta={[
          { label: "Teams", value: String(teamCount) },
          { label: "Players", value: String(players.length) },
          { label: "Titles", value: String(titleCount) },
        ]}
      >
        <DataFreshness board={board} className="mt-6" />
      </PageHeader>

      <FilterBar
        basePath="/stats"
        groups={[
          {
            key: "title",
            label: "Title",
            options: [
              { value: "all", label: "All titles" },
              ...titles.map((title) => ({ value: title.id, label: title.short })),
            ],
          },
        ]}
        current={{ title: params.title, q: params.q }}
        searchPlaceholder="Search a team or player"
        resultLabel={`${filteredRecords.length} recent team records · ${players.length} players in this view`}
      />

      <div className="wrap py-12 md:py-16">
        {filteredRecords.length > 0 && <RecentTeamForm records={filteredRecords} />}

        {circuits.length > 0 && (
          <section className="mb-10 border border-bone/15 bg-ink-2 p-5 md:p-7">
            <header className="mb-5 border-b border-bone/10 pb-4">
              <h2 className="font-display text-2xl tracking-[-0.03em] text-bone">
                How each circuit keeps score
              </h2>
              <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-bone/55">
                Stats stay inside the game they came from. Circuit points and invite
                states are published by each circuit — they are never derived from
                match scores here, and two titles&rsquo; tables are never merged.
              </p>
            </header>

            <div className="grid gap-6 md:grid-cols-2">
              {circuits.map((circuit) => (
                <div key={circuit.titleId} className="min-w-0">
                  <h3 className="text-[12px] text-bone/85">
                    {getTitle(circuit.titleId)?.name ?? circuit.titleId} ·{" "}
                    {circuit.circuit}
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {circuit.parameters.map((parameter) => (
                      <span
                        key={parameter.label}
                        className="border border-bone/15 px-1.5 py-0.5 text-[10px] text-bone/65"
                      >
                        {parameter.label}
                      </span>
                    ))}
                  </div>
                  {circuit.statuses && (
                    <dl className="mt-3 space-y-1.5">
                      {circuit.statuses.map((status) => (
                        <div key={status.label}>
                          <dt className="text-[11px] text-bone/85">{status.label}</dt>
                          <dd className="text-[11px] leading-snug text-bone/60">
                            {status.meaning}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <p className="mt-3 text-[10px] leading-relaxed text-bone/55">
                    {circuit.pointsSource}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {data && <OpenDotaStatsPanel data={data} />}

        {/* Read after paint: three upstream requests and a few thousand rows are
            not something the page render should wait on. */}
        <ChiroStatsPanel />
        {!data && filteredRecords.length === 0 && (
          <div className="border border-bone/15 bg-ink-2 p-8">
            <h2 className="display-lg">No scored results for this title.</h2>
            <p className="mt-3 max-w-xl text-sm text-bone/55">
              Team records appear when a connected provider returns completed matches with scores.
            </p>
          </div>
        )}

        <div className="mt-14 flex flex-wrap items-start justify-between gap-6 border-t border-bone/10 pt-6">
          <p className="max-w-2xl text-[11px] leading-relaxed text-bone/35">
            OpenDota metrics retain their Dota 2 source meaning and are not
            normalised against other games.
          </p>
          <Link
            href="/tournaments"
            className="shrink-0 border-b border-bone/25 pb-1 text-[11px] text-bone/70 transition-colors hover:border-cobalt hover:text-bone"
          >
            Tournament coverage →
          </Link>
        </div>
      </div>
    </>
  );
}
