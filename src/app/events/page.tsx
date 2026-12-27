import type { Metadata } from "next";
import Link from "next/link";

import { canonicalPath, openGraphBase, twitterBase } from "@/lib/site";
import { breadcrumbJsonLd, eventsJsonLd } from "@/lib/structured-data";
import { formatWeekday } from "@/lib/format";
import { eventFilterState, filterEvents } from "@/lib/event-filter";

import { EventList } from "@/components/event-list";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { getEvents, getTitles } from "@/lib/content";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; format?: string; title?: string; when?: string; q?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const state = eventFilterState(params, getTitles().map((title) => title.id));
  const canonical = canonicalPath("/events", {
    day: state.day,
    format: state.format,
    title: state.titleId,
    when: state.when,
  });
  const card = {
    url: "/events/opengraph-image",
    alt: "Events calendar — Avante Esports",
  };

  return {
    title: "Events",
    description:
      "LANs, online cups, studio nights and build evenings: the Avante events calendar across every title we cover.",
    alternates: { canonical },
    openGraph: openGraphBase(canonical, "website", card),
    twitter: twitterBase(card),
  };
}

export const revalidate = 600;

interface EventsPageProps {
  searchParams: Promise<{ day?: string; format?: string; title?: string; when?: string; q?: string }>;
}

export default async function EventsPage({ searchParams }: EventsPageProps) {
  const params = await searchParams;
  const [calendar, titles] = await Promise.all([
    getEvents(),
    Promise.resolve(getTitles()),
  ]);
  // A hand-typed or stale URL falls back to the unfiltered view rather than
  // rendering an empty calendar that looks like a genuine empty result. All
  // relative filters share one request-time instant, read in Manila.
  const referenceIso = new Date().toISOString();
  const state = eventFilterState(params, titles.map((title) => title.id));
  const events = filterEvents(calendar, state, referenceIso);
  const { day, format, titleId, when, q } = state;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Events", path: "/events" },
            ]),
          ).replace(/</g, "\\u003c"),
        }}
      />
      {events.length > 0 && (
        <script
          type="application/ld+json"
          // `<` is escaped so a name can never close the script early.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(eventsJsonLd(events)).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <PageHeader
        label="Events"
        title={
          <>
            Where the scene
            <br />
            gets in a room.
          </>
        }
        description="LANs, online cups and watch parties we host or cover. Calendar dates follow the organisers’ published schedule; individual fixture times are on the matches desk."
        meta={[
          { label: "On the calendar", value: String(events.length) },
          { label: "Calendar filters", value: "PHT" },
        ]}
      />

      <FilterBar
        basePath="/events"
        groups={[
          {
            key: "format",
            label: "Format",
            options: [
              { value: "all", label: "Everything" },
              { value: "lan", label: "On site" },
              { value: "online", label: "Online" },
              { value: "hybrid", label: "Hybrid" },
            ],
          },
          {
            key: "title",
            label: "Title",
            options: [
              { value: "all", label: "All titles" },
              ...titles.map((title) => ({ value: title.id, label: title.short })),
            ],
          },
          {
            key: "when",
            label: "When",
            options: [
              { value: "all", label: "Every date" },
              { value: "month", label: "This month" },
              { value: "30d", label: "Next 30 days" },
            ],
          },
        ]}
        extraFilters={[{ key: "day", label: "Day" }]}
        current={{ day, format, title: titleId, when, q }}
        searchPlaceholder="Search events"
        resultLabel={
          q
            ? `${events.length} results for “${q}”`
            : `${events.length} dates in view`
        }
      />

      <div className="wrap py-12 md:py-16">
        {day && (
          // A day is not one of the filter groups, so it states itself here:
          // the reader followed a link to one date and should be told that the
          // rest of the calendar is hidden, with the way back.
          <div className="section-rise mb-8 flex flex-wrap items-center justify-between gap-3 border border-bone/15 bg-ink-2 px-4 py-3 text-[11px] text-bone/60">
            <span aria-live="polite">
              Only{" "}
              <span className="text-bone">{formatWeekday(day)}</span>. The rest of
              the calendar is hidden.
            </span>
            <Link
              href={`/events${params.when ? `?when=${params.when}` : ""}`}
              className="border-b border-bone/25 pb-0.5 text-bone/70 transition-colors hover:border-cobalt hover:text-bone"
            >
              Whole calendar
            </Link>
          </div>
        )}

        {/* The calendar has its own empty state; a filtered view gets one that
            names the window rather than repeating the generic notice. */}
        {events.length > 0 && <EventList events={events} referenceIso={referenceIso} />}

        {events.length === 0 && (
          <div className="section-rule section-rise border border-bone/15 bg-ink-2 p-8">
            <h2 className="display-lg">
              {day
                ? "Nothing on this day."
                : when === "all"
                  ? "No date in this view."
                  : "Nothing in this window."}
            </h2>
            <p className="mt-3 max-w-md text-sm text-bone/55">
              {day
                ? "No listed event covers it. The rest of the calendar is one click away."
                : when === "all"
                  ? "No event matches these filters. Try fewer search terms or clear the filters."
                  : "No listed event falls inside this window. The whole calendar is one click away."}
            </p>
            <Link
              href="/events"
              className="mt-6 inline-flex border-b border-bone/25 pb-1 text-[12px] text-bone/70 transition-colors hover:border-cobalt hover:text-bone"
            >
              Every date on the calendar
            </Link>
          </div>
        )}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-bone/10 pt-5 text-[11px] text-bone/35">
          <span>
            For press and creator accreditation at Avante-hosted events, contact our team.
          </span>
          <a
            href="mailto:avanteesports@gmail.com"
            className="text-bone/60 underline decoration-bone/30 underline-offset-4 transition-colors hover:text-bone"
          >
            avanteesports@gmail.com
          </a>
        </div>
      </div>
    </>
  );
}
