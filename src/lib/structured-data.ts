import type { Article, EventItem } from "@/lib/types";
import { eventDayHref } from "@/lib/event-window";
import { absoluteUrl, DISCORD_INVITE, SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * Structured data.
 *
 * Every field is taken from the same source the canonical link and Open Graph
 * tags use, so the schema can never drift from the page metadata: `url` is the
 * canonical path, `headline`/`description` are the OG title/description, and
 * `datePublished` is the OG published time.
 */
export function newsArticleJsonLd(article: Article) {
  const canonical = `/news/${article.slug}`;
  const modified = article.updatedAt ?? article.publishedAt;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.dek,
    url: absoluteUrl(canonical),
    mainEntityOfPage: { "@type": "WebPage", "@id": absoluteUrl(canonical) },
    datePublished: article.publishedAt,
    dateModified: modified,
    inLanguage: "en-PH",
    articleSection: article.category,
    ...(article.tags.length > 0 ? { keywords: article.tags.join(", ") } : {}),
    ...(article.image
      ? {
          image: [absoluteUrl(article.image)],
          thumbnailUrl: absoluteUrl(article.image),
        }
      : {}),
    author: {
      "@type": "Person",
      name: article.author.name,
      jobTitle: article.author.role,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      email: "avanteesports@gmail.com",
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/brand/avante-mark.svg"),
      },
    },
  };
}

export interface Crumb {
  name: string;
  path: string;
}

/** BreadcrumbList for an article or hub page. */
export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/**
 * The events calendar as an `ItemList` of `SportsEvent` nodes.
 *
 * The dates, venue and city are the same values the calendar prints; the
 * attendance mode comes from the event's own format, and every listed date is a
 * scheduled event — "sold out" is availability, not a cancellation. An event
 * carries an `organizer` only when its own record names one: the calendar lists
 * tournaments the desk hosts and third-party ones it covers, so the markup
 * never claims the latter are ours.
 */
/** Schema.org distinguishes a virtual attendance endpoint from a physical venue.
 * https://schema.org/VirtualLocation — omit unverified online locations.
 */
function eventLocationJsonLd(event: EventItem) {
  if (event.format !== "online") {
    return {
      location: {
        "@type": "Place",
        name: event.venue,
        address: {
          "@type": "PostalAddress",
          addressLocality: event.city,
          addressCountry: event.country,
        },
      },
    };
  }
  if (typeof event.onlineLocationUrl === "string" && /^https:\/\/[^/?#@\s\\]+(?:[/?#][^\s\\]*)?$/i.test(event.onlineLocationUrl)) {
    try {
      const url = new URL(event.onlineLocationUrl);
      if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
        return { location: { "@type": "VirtualLocation", url: url.href } };
      }
    } catch {
      // An invalid or unknown attendance URL is not evidence of a location.
    }
  }
  return {};
}

export function eventsJsonLd(events: EventItem[]) {
  const attendanceMode = (format: EventItem["format"]) => {
    if (format === "online") return "https://schema.org/OnlineEventAttendanceMode";
    if (format === "hybrid") return "https://schema.org/MixedEventAttendanceMode";
    return "https://schema.org/OfflineEventAttendanceMode";
  };

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${SITE_NAME} events calendar`,
    url: absoluteUrl("/events"),
    itemListElement: events.map((event, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "SportsEvent",
        name: event.name,
        description: event.blurb,
        startDate: event.startDate,
        endDate: event.endDate,
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: attendanceMode(event.format),
        // The event's own day view, the same link the calendar's rows carry —
        // not the calendar root, which every row would share.
        url: absoluteUrl(eventDayHref(event.startDate)),
        ...(event.sourceUrl ? { sameAs: event.sourceUrl } : {}),
        ...eventLocationJsonLd(event),
        ...(event.organizer
          ? {
              organizer: {
                "@type": "Organization",
                name: event.organizer.name,
                url: event.organizer.url,
              },
            }
          : {}),
      },
    })),
  };
}

/**
 * The site as a searchable thing.
 *
 * `SearchAction` points at the newsroom's `?q=` filter, which is a real,
 * server-rendered view — the sitelinks search box is only eligible when the
 * target actually answers a query.
 */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: "Avante",
    url: SITE_URL,
    inLanguage: "en-PH",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/news?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/** The publishing organisation, emitted once in the root layout. */
export function organisationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    email: "avanteesports@gmail.com",
    logo: absoluteUrl("/brand/avante-logo-white.svg"),
    description:
      "Cebu-born esports media house: a newsroom, a creative studio, a talent agency and an event platform for Philippine esports.",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Cebu",
      addressCountry: "PH",
    },
    sameAs: [
      "https://www.facebook.com/avanteesports.gg",
      "https://www.instagram.com/avanteesports.gg",
      "https://www.threads.com/@avanteesports.gg",
      "https://www.tiktok.com/@avanteesports.gg",
      DISCORD_INVITE,
    ],
  };
}

/**
 * A division of the organisation, with the people on it.
 *
 * The roster comes from the same records the page prints, so a player named in
 * the markup is a player in the schema, and the team's profile is in `sameAs`
 * beside the organisation's own channels.
 */
export interface SportsTeamInput {
  name: string;
  path: string;
  description: string;
  /** The division's title; left out for a team a source page lists without one. */
  sport?: string;
  country?: string;
  sameAs: string[];
  athletes: { handle: string; fullName?: string; url: string }[];
  coaches: {
    handle: string;
    fullName?: string;
    role?: string;
    url?: string;
  }[];
}

export function sportsTeamJsonLd(team: SportsTeamInput) {
  const person = (entry: {
    handle: string;
    fullName?: string;
    role?: string;
    url?: string;
  }) => ({
    "@type": "Person",
    // The full name when the source publishes one, with the handle alongside:
    // a tag is how the player is known, and it is the only name for some.
    name: entry.fullName ?? entry.handle,
    alternateName: entry.handle,
    ...(entry.role ? { jobTitle: entry.role } : {}),
    ...(entry.url ? { url: entry.url } : {}),
  });

  return {
    "@context": "https://schema.org",
    "@type": "SportsTeam",
    name: team.name,
    url: absoluteUrl(team.path),
    description: team.description,
    ...(team.sport ? { sport: team.sport } : {}),
    ...(team.country
      ? { location: { "@type": "Place", name: team.country } }
      : {}),
    sameAs: team.sameAs,
    memberOf: {
      "@type": "SportsOrganization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    athlete: team.athletes.map(person),
    coach: team.coaches.map(person),
  };
}
