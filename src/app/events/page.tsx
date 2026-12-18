import type { Metadata } from "next";
import Link from "next/link";

import { allowedValue, canonicalPath, openGraphBase, twitterBase } from "@/lib/site";
import { breadcrumbJsonLd, eventsJsonLd } from "@/lib/structured-data";
import { EVENT_WINDOWS, allowedDay, overlapsEventWindow, spansDay } from "@/lib/event-window";
import { formatWeekday } from "@/lib/format";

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
  const canonical = canonicalPath("/events", {
    day: allowedDay(params.day),
    format: allowedValue(params.format, ["lan", "online", "hybrid"] as const),
    title: allowedValue(params.title, getTitles().map((title) => title.id)),
    when: allowedValue(params.when, EVENT_WINDOWS),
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
  // A hand-typed or stale URL falls back to the unfiltered view rather than
  // rendering an empty calendar that looks like a genuine empty result.
  const format = allowedValue(params.format, ["lan", "online", "hybrid"] as const) ?? "all";
  const titleId = allowedValue(params.title, getTitles().map((title) => title.id)) ?? "all";
  // All relative filters in this response share one instant, interpreted in
  // Manila by the calendar helpers, rather than a frozen editorial seed.
  const referenceIso = new Date().toISOString();
  const when = allowedValue(params.when, EVENT_WINDOWS) ?? "all";
  // One day is its own view: it wins over a preset, so a shared link to a date
  // opens on that date rather than on a window that happens to contain it.
  const day = allowedDay(params.day);
  // The calendar's own names, venues and cities are what a reader searches; an
  // empty query is simply the unfiltered view.
  const q = params.q ?? "";
  const needle = q.trim().toLowerCase();

  const [calendar, titles] = await Promise.all([
    getEvents({ format, titleId }),
    Promise.resolve(getTitles()),
  ]);
  const events = calendar.filter((event) => {
    if (
      needle &&
      !`${event.name} ${event.venue} ${event.city} ${event.country} ${event.blurb}`
        .toLowerCase()
        .includes(needle)
    ) {
      return false;
    }
    return day
      ? spansDay(event.startDate, event.endDate, day)
      : overlapsEventWindow(event.startDate, event.endDate, referenceIso, when);
  });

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
        description="Arena weekends, online cups and the watch parties we host across the Philippines. Dates are local to the venue; everything else is on the matches desk."
        meta={[
          { label: "On the calendar", value: String(events.length) },
          { label: "Time zone", value: "PHT" },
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
        current={{ day, format: params.format, title: params.title, when: params.when, q: params.q }}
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
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-bone/15 bg-ink-2 px-4 py-3 text-[11px] text-bone/60">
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
        {events.length > 0 && <EventList events={events} />}

        {events.length === 0 && (
          <div className="border border-bone/15 bg-ink-2 p-8">
            <h2 className="display-lg">
              {day
                ? "Nothing on this day."
                : when === "all"
                  ? "No date in this view."
                  : "Nothing in this window."}
            </h2>
            <p className="mt-3 max-w-md text-sm text-bone/55">
              {day
                ? "No Avante date covers it. The rest of the calendar is one click away."
                : when === "all"
                  ? "No date matches this format and title yet. The whole calendar is still there."
                  : "No Avante date falls inside this window. The whole calendar is one click away."}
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
            Press and creator accreditation opens four weeks before each arena
            event.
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
