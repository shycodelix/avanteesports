import type { EventItem } from "./types.ts";

/** The calendar must not turn an online platform into a physical place. */
export function eventLocationLabel(event: EventItem, { includeDuplicateVenue = false } = {}): string {
  if (event.format === "online") return event.platform ? `Online · ${event.platform}` : "Online";
  const venue = includeDuplicateVenue || event.venue !== event.city ? `${event.venue} · ` : "";
  return `${venue}${event.city}, ${event.country}`;
}
