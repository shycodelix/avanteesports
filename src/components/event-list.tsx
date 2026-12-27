import { StatusBadge } from "@/components/status-badge";
import { overlapsEventWindow } from "@/lib/event-window";
import { eventLocationLabel } from "@/lib/event-location";
import { eventDayParts, formatDateRange, formatMonth } from "@/lib/format";
import type { EventItem } from "@/lib/types";

export function EventList({ events, referenceIso }: { events: EventItem[]; referenceIso: string }) {
  if (events.length === 0) {
    return (
      <p className="section-rule section-rise border-t border-bone/10 py-10 text-sm text-bone/45">
        Nothing on the calendar for this filter yet. Try another desk.
      </p>
    );
  }

  const groups = new Map<string, EventItem[]>();
  for (const event of events) {
    const key = formatMonth(event.startDate);
    const bucket = groups.get(key) ?? [];
    bucket.push(event);
    groups.set(key, bucket);
  }

  return (
    <div>
      {Array.from(groups.entries()).map(([month, list]) => {
        const headingId = `event-month-${month.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        return (
          <section
            key={month}
            aria-labelledby={headingId}
            className="section-rule section-rise grid gap-4 border-t border-bone/15 pt-6 md:grid-cols-[150px_1fr] md:gap-8"
          >
            <h2
              id={headingId}
              className="font-display text-lg tracking-[-0.02em] text-bone/70 md:sticky md:top-24 md:self-start"
            >
              {month}
            </h2>

          <ul>
            {list.map((event) => {
              const day = eventDayParts(event.startDate, event.endDate);

              return (
                <li
                  key={event.id}
                  className="grid gap-3 border-b border-bone/10 py-6 first:pt-0 md:grid-cols-[92px_1fr_auto] md:items-start md:gap-6"
                >
                  <div className="flex items-baseline gap-2 md:block">
                    {/* The full range is the readable form; the big figure and
                        its caption are decoration beside it, because "30" and
                        "Nov – Dec 2" read separately say less than the range. */}
                    <span className="sr-only">
                      {formatDateRange(event.startDate, event.endDate)}
                    </span>
                    <span aria-hidden className="font-display text-2xl leading-none tracking-tight text-bone tnum">
                      {day.figure}
                    </span>
                    <span aria-hidden className="text-[11px] text-bone/40 md:mt-1 md:block">
                      {day.caption}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg leading-snug tracking-[-0.02em] text-bone">
                      {event.name}
                    </h3>
                    <p className="mt-1 text-[11px] text-bone/40">
                      {eventLocationLabel(event)}
                      {event.format !== "online" && ` · ${event.format === "lan" ? "On site" : event.format}`}
                    </p>
                    <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-bone/55">
                      {event.blurb}
                    </p>
                    {event.sourceUrl && (
                      <a className="mt-2 inline-block text-xs text-bone/80 underline underline-offset-4" href={event.sourceUrl} aria-label={`Official details for ${event.name}`}>
                        Official details
                      </a>
                    )}
                    {event.spectatorDates && (
                      <p className="mt-2 text-xs text-bone/70">
                        Public spectator dates: {formatDateRange(event.spectatorDates.startDate, event.spectatorDates.endDate)}.{" "}
                        <a className="text-bone/80 underline underline-offset-4" href={event.spectatorDates.sourceUrl} aria-label={`Official spectator tickets for ${event.name}`}>
                          Official tickets
                        </a>
                      </p>
                    )}
                  </div>

                  {event.status && overlapsEventWindow(event.startDate, event.endDate, referenceIso, "upcoming") && (
                    <div className="flex md:justify-end">
                      <StatusBadge status={event.status} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          </section>
        );
      })}
    </div>
  );
}
