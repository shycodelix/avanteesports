import { allowedValue } from "./site.ts";
import { EVENT_WINDOWS, allowedDay, overlapsEventWindow, spansDay } from "./event-window.ts";
import type { EventWindow } from "./event-window.ts";
import { eventSearchTerms, eventSearchValue, matchesEventSearch } from "./event-search.ts";
import type { EventFormat, EventItem, TitleId } from "./types.ts";

export type EventFilterParams = {
  day?: string;
  format?: string;
  title?: string;
  when?: string;
  q?: string;
};

export type EventFilterState = {
  format: EventFormat | "all";
  titleId: TitleId | "all";
  when: EventWindow;
  day?: string;
  q: string;
  terms: string[];
};

/** Turn raw URL parameters into the only filter values the page trusts. */
export function eventFilterState(
  params: EventFilterParams,
  titleIds: readonly TitleId[],
): EventFilterState {
  const q = eventSearchValue(params.q);
  return {
    format: allowedValue(params.format, ["lan", "online", "hybrid"] as const) ?? "all",
    titleId: allowedValue(params.title, titleIds) ?? "all",
    when: allowedValue(params.when, EVENT_WINDOWS) ?? "all",
    day: allowedDay(params.day),
    q,
    terms: eventSearchTerms(q),
  };
}

/** Filter the calendar fixture rows in the one order the page prints them. */
export function filterEvents(
  events: readonly EventItem[],
  state: EventFilterState,
  referenceIso: string,
): EventItem[] {
  return Array.from(events)
    .filter((event) => {
      if (event.draft) return false;
      if (state.format !== "all" && event.format !== state.format) return false;
      if (state.titleId !== "all" && event.titleId !== state.titleId) return false;
      if (!matchesEventSearch(event, state.terms)) return false;
      return state.day
        ? spansDay(event.startDate, event.endDate, state.day)
        : overlapsEventWindow(event.startDate, event.endDate, referenceIso, state.when);
    })
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
}
