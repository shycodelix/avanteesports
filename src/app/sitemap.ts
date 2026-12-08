import type { MetadataRoute } from "next";

import { getAuthors } from "@/lib/authors";
import { getArticles, getEvents, getTeams, transfersAvailable } from "@/lib/content";
import { getTeamProfiles } from "@/lib/esports/web-extractors";
import { scraperHealth, scrapeVlrTeam } from "@/lib/esports/web-scraper";
import { VALORANT_RESULTS, VALORANT_TEAM } from "@/data/valorant";
import { SITE_URL } from "@/lib/site";

const HUBS: { path: string; priority: number; changeFrequency?: "daily" | "weekly" }[] = [
  { path: "", priority: 1 },
  { path: "/news", priority: 0.9 },
  { path: "/matches", priority: 0.9 },
  { path: "/tournaments", priority: 0.9 },
  { path: "/transfers", priority: 0.8 },
  { path: "/stats", priority: 0.8 },
  { path: "/about", priority: 0.8 },
  { path: "/merch", priority: 0.6, changeFrequency: "weekly" },
  { path: "/teams", priority: 0.7 },
  { path: "/authors", priority: 0.6 },
  { path: "/leagues", priority: 0.8 },
  { path: "/events", priority: 0.7 },
  { path: "/gaming-tech", priority: 0.7 },
];

/**
 * The catalogue id whose page is the VALORANT division page, and the path that
 * page declares as its canonical. Listing both would submit one page twice, so
 * the division is listed once, under the path its canonical names.
 */
const DIVISION_CATALOGUE_ID = "avante-val";
const DIVISION_PATH = "/teams/avante-esports";

export const revalidate = 3_600;

/**
 * Hubs plus every story, from the desk's own file and the CMS alike.
 *
 * `/account` is deliberately absent: it is a private page and is disallowed in
 * `robots.ts` as well. Pages without a source timestamp omit `lastModified` rather
 * than claiming that they changed every time the sitemap is regenerated.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, authors, extracted, events] = await Promise.all([
    getArticles(),
    getAuthors(),
    getTeamProfiles(),
    getEvents(),
  ]);
  // The calendar's own last change is the furthest date it lists.
  const latestEvent = events
    .map((event) => event.endDate ?? event.startDate)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);
  // The newsroom's own last change is its newest story; an undated story does
  // not claim one.
  const latestStory = articles
    .map((article) => article.updatedAt ?? article.publishedAt)
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);
  await scrapeVlrTeam(VALORANT_TEAM.vlrTeamId);
  const divisionScraper = scraperHealth(VALORANT_TEAM.vlrTeamId);
  const latestResult = VALORANT_RESULTS[0]?.date;
  const divisionModified = divisionScraper?.ok
    ? new Date(divisionScraper.at)
    : latestResult
      ? new Date(`${latestResult}T00:00:00.000Z`)
      : undefined;
  const transfers = transfersAvailable();
  const hubs = HUBS.filter((hub) => hub.path !== "/transfers" || transfers).filter(
    (hub) =>
      hub.path !== "/gaming-tech" ||
      articles.some((article) => article.category === "gaming-tech"),
  );

  return [
    ...hubs.map((hub) => ({
      url: `${SITE_URL}${hub.path}`,
      changeFrequency: hub.changeFrequency ?? ("daily" as const),
      priority: hub.priority,
      ...(hub.path === "/events" && latestEvent
        ? { lastModified: new Date(`${latestEvent}T00:00:00.000Z`) }
        : {}),
      ...(hub.path === "/news" && latestStory
        ? { lastModified: new Date(latestStory) }
        : {}),
    })),
    ...articles.map((article) => ({
      url: `${SITE_URL}/news/${article.slug}`,
      lastModified: new Date(article.updatedAt ?? article.publishedAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...getTeams()
      .filter((team) => team.id !== DIVISION_CATALOGUE_ID)
      .map((team) => ({
        url: `${SITE_URL}/teams/${team.id}`,
        changeFrequency: "daily" as const,
        priority: 0.5,
      })),
    // Auto-built profiles. The division is already listed below under the path
    // its canonical names, so its extracted copy is skipped rather than
    // submitted twice.
    ...extracted.profiles
      .filter((profile) => `/teams/${profile.slug}` !== DIVISION_PATH)
      .map((profile) => ({
        url: `${SITE_URL}/teams/${profile.slug}`,
        lastModified: new Date(profile.fetchedAt),
        changeFrequency: "daily" as const,
        priority: 0.5,
      })),
    {
      url: `${SITE_URL}${DIVISION_PATH}`,
      ...(divisionModified ? { lastModified: divisionModified } : {}),
      changeFrequency: "daily",
      priority: 0.6,
    },
    ...authors.map((author) => ({
      url: `${SITE_URL}/authors/${author.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
