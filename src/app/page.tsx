import { SourceCredit } from "@/components/source-credit";
import type { Metadata } from "next";
import Link from "next/link";

import { Suspense } from "react";
import { PublisherUpdates } from "@/components/publisher-updates";
import { getPublisherUpdates } from "@/lib/esports/publisher-updates";
import { HubHome } from "@/components/hub-home";
import { SectionHeading } from "@/components/section-heading";
import { StatusBadge } from "@/components/status-badge";
import { openGraphBase } from "@/lib/site";
import {
  getArticles,
  getLiveBoard,
  getTransfers,
  getUpcomingEvents,
} from "@/lib/content";
import { getWireNewsCached } from "@/lib/esports/wire";
import { formatDateRange } from "@/lib/format";
import { formatRelAge } from "@avante/feed";
import { eventDayHref } from "@/lib/event-window";
import { eventLocationLabel } from "@/lib/event-location";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: openGraphBase("/"),
};

// Per-request: provider boards are empty at build time by design, and an
// auto-hidden block must never be prerendered blank.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const updates = getPublisherUpdates();
  const [articles, board, events, wire, transferRows] = await Promise.all([
    getArticles(),
    getLiveBoard(),
    getUpcomingEvents(3),
    getWireNewsCached().catch(() => ({ items: [], status: [] })),
    getTransfers(),
  ]);

  const lead = articles.find((a) => a.featured) ?? articles[0];
  const deskRest = articles.filter((a) => a.id !== lead?.id);
  const byCat = (c: string) => wire.items.filter((i) => i.category === c);

  const leagues = board.tournaments.slice(0, 10);
  const transfers = transferRows.slice(0, 5).map((t) => ({
    playerHandle: t.playerHandle,
    relAge: formatRelAge(t.date),
    fromTeam: t.fromTeam,
    toTeam: t.toTeam,
    href: t.sourceUrl ?? "/transfers",
  }));
  const topTeams = board.teamRecords.slice(0, 5).map((r) => ({
    name: r.name,
    detail: `${r.wins}W–${r.losses}L`,
    sourceUrl: "https://avanteesports.vercel.app/matches",
    fetchedAt: board.generatedAt,
  }));
  const statusLines = [
    ...wire.status.map((s) => `${s.id}: ${s.rows} rows · fetched ${s.fetchedAt}${s.note ? ` · ${s.note}` : ""}`),
    ...board.health.map((h) => `${h.id}: ${h.items} rows${h.note ? ` · ${h.note}` : ""}`),
  ];

  return (
    <>
      <h1 className="sr-only">Avante Esports — news, matches, leagues and transfers</h1>
      <HubHome
        schedule={board.upcoming}
        results={board.results}
        deskLead={lead}
        deskRest={deskRest}
        wireLatest={wire.items}
        wireLeaks={byCat("leaks")}
        wireInterviews={byCat("interviews")}
        wireFeatures={byCat("features")}
        leagues={leagues}
        teamRecords={board.teamRecords}
        topTeams={topTeams}
        statusLines={statusLines}
        live={board.live}
        fetchedAt={board.generatedAt}
        transfers={transfers}
      />

      <Suspense fallback={null}><LivePublisherUpdates updates={updates} /></Suspense>

      {events.length > 0 && (
        <section className="wrap py-16">
          <SectionHeading
            eyebrow="Calendar"
            title="Upcoming events"
            action={{ href: "/events", label: "Full calendar" }}
          />
          <div className="mt-8 border-t border-bone/15">
            {events.map((event) => (
              <div key={event.id} className="border-b border-bone/10 py-5">
                <Link
                  href={eventDayHref(event.startDate)}
                  className="group grid gap-3 transition-colors hover:bg-bone/[0.02] md:grid-cols-[150px_1fr_auto] md:items-center md:gap-6"
                >
                  <span className="text-[11px] text-bone/45 tnum">{formatDateRange(event.startDate, event.endDate)}</span>
                  <span>
                    <span className="block text-[15px] leading-snug text-bone">{event.name}</span>
                    <span className="mt-1 block text-[11px] text-bone/40">{eventLocationLabel(event, { includeDuplicateVenue: true })}</span>
                  </span>
                  {event.status && <StatusBadge status={event.status} className="justify-self-start md:justify-self-end" />}
                </Link>
                {event.sourceUrl && (
                  <SourceCredit
                    label={event.organizer?.name ?? `Official details for ${event.name}`}
                    href={event.sourceUrl}
                    className="mt-2 md:ml-[174px]"
                  />
                )}
                {event.spectatorDates && (
                  <SourceCredit
                    label={`Public spectator dates: ${formatDateRange(event.spectatorDates.startDate, event.spectatorDates.endDate)} · Official tickets`}
                    href={event.spectatorDates.sourceUrl}
                    className="mt-2 md:ml-[174px]"
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

async function LivePublisherUpdates({ updates }: { updates: ReturnType<typeof getPublisherUpdates> }) {
  return <PublisherUpdates updates={await updates} />;
}
