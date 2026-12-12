import type { Metadata } from "next";
import Link from "next/link";

import { HubHome } from "@/components/hub-home";
import { SectionHeading } from "@/components/section-heading";
import { StatusBadge } from "@/components/status-badge";
import { openGraphBase } from "@/lib/site";
import {
  getArticles,
  getLiveBoard,
  getUpcomingEvents,
} from "@/lib/content";
import { getWireNewsCached } from "@/lib/esports/wire";
import { formatDateRange } from "@/lib/format";
import { eventDayHref } from "@/lib/event-window";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: openGraphBase("/"),
};

// Per-request: provider boards are empty at build time by design, and an
// auto-hidden block must never be prerendered blank.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [articles, board, events, wire] = await Promise.all([
    getArticles(),
    getLiveBoard(),
    getUpcomingEvents(3),
    getWireNewsCached().catch(() => ({ items: [], status: [] })),
  ]);

  const lead = articles.find((a) => a.featured) ?? articles[0];
  const deskRest = articles.filter((a) => a.id !== lead?.id);
  const byCat = (c: string) => wire.items.filter((i) => i.category === c);

  const leagues = board.tournaments.slice(0, 10).map((t) => ({
    name: t.short || t.name,
    detail: t.status,
    href: "/leagues",
    sourceUrl: "https://avanteesports.vercel.app/leagues",
    fetchedAt: board.generatedAt,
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
      <section className="wrap pt-14 pb-2">
        <SectionHeading
          as="h1"
          eyebrow="Avante Esports"
          title="News and data, as it lands"
          description="Matches, transfers and the wire — every block here shows only when a real source returns real rows, credited at the foot of the block."
          action={{ href: "/news", label: "All stories" }}
        />
      </section>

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
        topTeams={topTeams}
        statusLines={statusLines}
        live={board.live}
        fetchedAt={board.generatedAt}
      />

      {events.length > 0 && (
        <section className="wrap py-16">
          <SectionHeading
            eyebrow="Calendar"
            title="Where we will be next"
            action={{ href: "/events", label: "Full calendar" }}
          />
          <div className="mt-8 border-t border-bone/15">
            {events.map((event) => (
              <Link
                key={event.id}
                href={eventDayHref(event.startDate)}
                className="group grid gap-3 border-b border-bone/10 py-5 transition-colors hover:bg-bone/[0.02] md:grid-cols-[150px_1fr_auto] md:items-center md:gap-6"
              >
                <span className="text-[11px] text-bone/45 tnum">{formatDateRange(event.startDate, event.endDate)}</span>
                <span>
                  <span className="block text-[15px] leading-snug text-bone">{event.name}</span>
                  <span className="mt-1 block text-[11px] text-bone/40">{event.venue} · {event.city}, {event.country}</span>
                </span>
                <StatusBadge status={event.status} className="justify-self-start md:justify-self-end" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
