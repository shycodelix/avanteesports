/**
 * Canonical origin used by metadata, robots and the sitemap.
 *
 * `NEXT_PUBLIC_SITE_URL` can override the production domain when needed.
 */
export const SITE_NAME = "Avante Esports";
export const SITE_LOCALE = "en_PH";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://avanteesports.vercel.app"
).replace(/\/+$/, "");

/** Official Discord: the second place support and enquiries are answered. */
export const DISCORD_INVITE = "https://discord.gg/YjEVdVfAjc";

export const SUPPORT_EMAIL = "avanteesports@gmail.com";

/** Absolute form of a site-relative path, for structured data. */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * The origin this deployment is actually reached on.
 *
 * `NEXT_PUBLIC_SITE_URL` pins it when set. Otherwise the proxy headers decide,
 * because absolute URLs built from the published domain point at a host that does
 * not resolve until the site is live there — a shared preview link then unfurls
 * into a blank image box, since the unfurler fetches an image that is not there.
 */
export function requestOrigin(headers: { get(name: string): string | null }): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const forwardedHost = headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = headers.get("x-forwarded-proto") === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`;
  }

  const host = headers.get("host");
  if (host) return `https://${host}`;

  return SITE_URL;
}

/**
 * Canonical path for a route, carrying its filter state.
 *
 * Filtered views canonicalise to themselves instead of collapsing into the hub
 * root. `all` and empty values are dropped for named filters, which keeps
 * `/matches?title=all` and `/matches` on a single canonical; a literal `q=all`
 * search is kept. Free-text search (`q`) is excluded from page metadata on
 * purpose: a query string is a lookup, not a version of the page.
 */
/**
 * Open Graph fields that live on the root layout.
 *
 * Next replaces the inherited `openGraph` object as soon as a page sets any
 * field on it, and a page that sets no `images` loses the file-based card —
 * which is how a shared link ended up unfurling into a blank box. Every page
 * builds its tags from this base, so the card and its absolute URL survive.
 */
export interface SocialCard {
  /** Route of the generated card, e.g. `/leagues/opengraph-image`. */
  url: string;
  alt: string;
}

export function openGraphBase(
  url: string,
  type: "website" | "article" = "website",
  card?: SocialCard,
): {
  siteName: string;
  locale: string;
  type: "website" | "article";
  url: string;
  images: { url: string; width: number; height: number; alt: string }[];
} {
  return {
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    type,
    url,
    images: [
      {
        // Resolved against `metadataBase`, so the shared link carries an
        // absolute HTTPS URL on the published domain. A page with its own
        // generated card passes it in; everything else uses the root card.
        url: card?.url ?? "/opengraph-image",
        width: 1200,
        height: 630,
        alt: card?.alt ?? `${SITE_NAME} — logo and wordmark`,
      },
    ],
  };
}

/**
 * The Twitter card fields for a route.
 *
 * The root layout sets them too, but a page that sets any `twitter` field
 * replaces the inherited object, and one without `images` then unfurls blank.
 * Pages with their own card build their tags from here.
 */
export function twitterBase(card: SocialCard): {
  card: "summary_large_image";
  images: { url: string; alt: string }[];
} {
  return {
    card: "summary_large_image",
    images: [{ url: card.url, alt: card.alt }],
  };
}

/** Filter values are free text in the URL, so keep only ones the page knows. */
export function allowedValue<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | undefined {
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

export function canonicalPath(
  path: string,
  filters: Record<string, string | undefined> = {},
): string {
  const search = new URLSearchParams();
  for (const key of Object.keys(filters).sort()) {
    const value = filters[key];
    // `all` is the default for named filters, but a literal `q=all` is a search.
    if (!value || (key !== "q" && value === "all")) continue;
    search.set(key, value);
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
