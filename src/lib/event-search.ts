type SearchableEvent = {
  name: string;
  venue?: string;
  city?: string;
  country?: string;
  platform?: string;
  blurb: string;
};

// R-239: whole MIT transliterate part in vendor/transliterate. It folds
// Vietnamese marks and non-decomposing Latin letters (Ł, ø, ß) alike.
import transliterate from "../../vendor/transliterate/index.js";

const normalize = (value: string) => transliterate(String(value ?? "")).toLowerCase();

export function eventSearchValue(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}

export function eventSearchTerms(query: string): string[] {
  return normalize(eventSearchValue(query)).split(/\s+/).filter(Boolean);
}

export function matchesEventSearch(event: SearchableEvent, terms: string[]): boolean {
  if (!terms.length) return true;
  const text = normalize([event.name, event.venue, event.city, event.country, event.platform, event.blurb].join(" "));
  return terms.every((term) => text.includes(term));
}
