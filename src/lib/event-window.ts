/**
 * The calendar's date presets.
 *
 * A window is measured from the desk's reference instant rather than the
 * reader's clock, so a preset link shows the same dates on a phone in Manila and
 * on the server that rendered it. Both windows mean "from today on": an event
 * that has finished is not a place we will be next, and the default view (no
 * preset) still lists the whole calendar.
 */

export const EVENT_WINDOWS = ["month", "30d"] as const;

export type EventWindow = (typeof EVENT_WINDOWS)[number] | "all";

const DAY = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Manila",
});

/** The calendar day an instant falls on in the desk's own timezone. */
export function manilaDay(iso: string): string | undefined {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? undefined : DAY.format(date);
}

export function inEventWindow(
  iso: string,
  referenceIso: string,
  window: EventWindow,
): boolean {
  if (window === "all") return true;

  const day = manilaDay(iso);
  const today = manilaDay(referenceIso);
  // An unparseable date is shown rather than silently dropped from the calendar.
  if (!day || !today) return true;
  if (day < today) return false;

  if (window === "month") return day.slice(0, 7) === today.slice(0, 7);

  const days =
    (Date.parse(`${day}T00:00:00.000Z`) - Date.parse(`${today}T00:00:00.000Z`)) /
    86_400_000;
  return days <= 30;
}

/** Keep events that run on any day in the preset, including today's events. */
export function overlapsEventWindow(
  startIso: string,
  endIso: string,
  referenceIso: string,
  window: EventWindow | "upcoming",
): boolean {
  if (window === "all") return true;
  const start = manilaDay(startIso);
  const end = manilaDay(endIso);
  const today = manilaDay(referenceIso);
  if (window === "upcoming") return !!start && !!end && !!today && start <= end && end >= today;
  if (!start || !end || !today) return true;
  if (end < today) return false;
  return start <= today || inEventWindow(startIso, referenceIso, window);
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One calendar day from a URL, `YYYY-MM-DD`, or nothing.
 *
 * A day comes from a link a reader can type, so it is validated here: a
 * hand-typed date falls back to the whole calendar rather than an empty day
 * view that looks like a genuine one. `Date` rolls 31 February over into
 * March, so the value has to round-trip as well.
 */
export function allowedDay(value: string | undefined): string | undefined {
  if (!value || !DAY_PATTERN.test(value)) return undefined;

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return undefined;

  return parsed.toISOString().slice(0, 10) === value ? value : undefined;
}

/** Whether an event's own dates cover that day, in the desk's timezone. */
export function spansDay(startIso: string, endIso: string, day: string): boolean {
  const start = manilaDay(startIso);
  const end = manilaDay(endIso);
  // An unparseable date is shown rather than silently dropped.
  if (!start || !end) return true;
  return start <= day && day <= end;
}


/** A shareable link to the calendar day an event starts on. */
export function eventDayHref(startIso: string): string {
  const day = manilaDay(startIso);
  // An unparseable date falls back to the whole calendar rather than a dead
  // link to a day view that matches nothing.
  return day ? `/events?day=${day}` : "/events";
}

/**
 * Seven calendar dates centred on the selected day (or today). Counts and
 * earlier/later jumps are limited to the kickoff times the caller supplied.
 */
export function calendarDayRail(anchor: string | undefined, startsAt: readonly string[]) {
  const day = allowedDay(anchor);
  if (!day) return { days: [], earlier: undefined, later: undefined };
  const counts = new Map<string, number>();
  for (const start of startsAt) {
    const date = manilaDay(start);
    if (date) counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  const center = Date.parse(`${day}T00:00:00Z`);
  const days: { day: string; count: number }[] = [];
  for (let offset = -3; offset <= 3; offset += 1) {
    const date = allowedDay(new Date(center + offset * 86_400_000).toISOString().split("T")[0]);
    if (date) days.push({ day: date, count: counts.get(date) ?? 0 });
  }
  const listed = [...counts.keys()].sort();
  return {
    days,
    earlier: listed.findLast((date) => date < days[0].day),
    later: listed.find((date) => date > days[days.length - 1].day),
  };
}
