import { articles as articleSeed } from "@/data/articles";
import {
  agencyPillars,
  caseHighlights,
  creators,
  inquiryRoutes,
  processSteps,
  serviceLines,
} from "@/data/agency";
import { brand, pillars, socials, values } from "@/data/brand";
import { titles, teams, teamById, titleById } from "@/data/catalogue";
import { events as eventSeed } from "@/data/culture";
import { hubs as hubSeed } from "@/data/hubs";
import { capabilities, studioProjects, talent } from "@/data/studio";
import { SEED_NOW } from "@/lib/clock";
import { overlapsEventWindow } from "@/lib/event-window";
import { getLiveBoard, getProviderHealth } from "@/lib/esports";
import { getOpenDotaStats } from "@/lib/esports/providers/opendota-stats";
import { getPandaScoreTournamentStandings } from "@/lib/esports/providers/pandascore-standings";
import {
  fetchWordPressArticle,
  fetchWordPressArticles,
  fetchWordPressSlugs,
} from "@/lib/wordpress/client";
import type {
  AgencyPillar,
  Article,
  ArticleBadge,
  ArticleCategory,
  Brand,
  BrandValue,
  CaseHighlight,
  CreatorProfile,
  EventFormat,
  EventItem,
  GameTitle,
  HubDefinition,
  InquiryRoute,
  Match,
  MatchStatus,
  Player,
  ProcessStep,
  ServiceLine,
  StudioProject,
  Team,
  TitleId,
  Tournament,
  TournamentStatus,
  Transfer,
  TransferStatus,
  Capability,
  Pillar,
  SocialLink,
} from "@/lib/types";

/** Competition data comes only from connected providers. */
export { getLiveBoard, getOpenDotaStats, getProviderHealth, SEED_NOW };

/**
 * Content reads are cached or revalidated by their routes. Competition data
 * comes from `@/lib/esports`; editorial site content remains in `@/data`.
 */

export const ALL = "all" as const;

// ── Titles, teams, players ──────────────────────────────────────────────────

export function getTitles(): GameTitle[] {
  return titles;
}

export function getTitle(id: TitleId): GameTitle | undefined {
  return titleById.get(id);
}

export function getTeams(): Team[] {
  return teams;
}

export function getTeam(id: string): Team | undefined {
  return teamById.get(id);
}

/** Never throws: unknown ids fall back to a neutral monogram. */
export function getTeamOrFallback(
  id: string,
  name?: string,
  short?: string,
  logoUrl?: string,
): Team {
  const known = teamById.get(id);
  if (known) return { ...known, logoUrl: logoUrl ?? known.logoUrl };
  return {
    id,
    name: name ?? id,
    short: short ?? (name ?? id).slice(0, 3).toUpperCase(),
    titleId: "league-of-legends",
    region: "Global",
    accent: "#6b7280",
    logoUrl,
  };
}

export function getTalent(): Player[] {
  return talent;
}

export function getCapabilities(): Capability[] {
  return capabilities;
}

// ── News ───────────────────────────────────────────────────────────────────

export type ArticleSort = "newest" | "trending";

export interface ArticleFilter {
  category?: ArticleCategory | typeof ALL;
  titleId?: TitleId | typeof ALL;
  tag?: string;
  q?: string;
  sort?: ArticleSort;
  limit?: number;
}

function matchesQuery(article: Article, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    article.title,
    article.dek,
    article.tags.join(" "),
    article.author.name,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

/**
 * One story, one row.
 *
 * The desk's own file wins a slug collision: a CMS post can never silently
 * replace an article that was written and checked here.
 */
function dedupeBySlug(list: Article[]): Article[] {
  const seen = new Map<string, Article>();
  for (const article of list) {
    if (!seen.has(article.slug)) seen.set(article.slug, article);
  }
  return Array.from(seen.values());
}

function sortArticles(list: Article[], sort: ArticleSort): Article[] {
  return [...list].sort((a, b) => {
    if (sort === "trending") {
      const score = (article: Article) =>
        (article.trending ? 2 : 0) + (article.featured ? 1 : 0);
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
    }
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });
}

export async function getArticles(filter: ArticleFilter = {}): Promise<Article[]> {
  const {
    category = ALL,
    titleId = ALL,
    tag,
    q = "",
    sort = "newest",
    limit,
  } = filter;

  // Headless WordPress posts join the desk's own file. Without
  // `WORDPRESS_API_URL` the CMS read returns nothing and no request is made.
  const [deskArticles, cmsArticles] = await Promise.all([
    Promise.resolve(articleSeed),
    fetchWordPressArticles(),
  ]);

  const filtered = dedupeBySlug([...deskArticles, ...cmsArticles]).filter((article) => {
    if (category !== ALL && article.category !== category) return false;
    if (titleId !== ALL && !article.titleIds.includes(titleId)) return false;
    if (tag && !article.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      return false;
    }
    return matchesQuery(article, q);
  });

  const sorted = sortArticles(filtered, sort);
  return limit ? sorted.slice(0, limit) : sorted;
}

export async function getFeaturedArticle(): Promise<Article | undefined> {
  const list = await getArticles({ sort: "newest" });
  return list.find((article) => article.featured) ?? list[0];
}

export async function getArticleBySlug(slug: string): Promise<Article | undefined> {
  return articleSeed.find((article) => article.slug === slug) ?? fetchWordPressArticle(slug);
}

export async function getArticleSlugs(): Promise<string[]> {
  const cmsSlugs = await fetchWordPressSlugs();
  return Array.from(new Set([...articleSeed.map((article) => article.slug), ...cmsSlugs]));
}

export async function getRelatedArticles(
  article: Article,
  limit = 3,
): Promise<Article[]> {
  const all = await getArticles();
  const candidates = all.filter((entry) => entry.id !== article.id);
  const scored = candidates
    .map((entry) => {
      const sharedTitles = entry.titleIds.filter((id) =>
        article.titleIds.includes(id),
      ).length;
      const sharedTags = entry.tags.filter((tag) => article.tags.includes(tag)).length;
      return {
        entry,
        score: sharedTitles * 2 + sharedTags + (entry.category === article.category ? 1 : 0),
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        Date.parse(b.entry.publishedAt) - Date.parse(a.entry.publishedAt),
    );

  return scored.slice(0, limit).map((item) => item.entry);
}

export function getArticleCategories(): { value: ArticleCategory | typeof ALL; label: string }[] {
  return [
    { value: ALL, label: "Everything" },
    { value: "news", label: "News" },
    { value: "leaks", label: "Leaks" },
    { value: "interviews", label: "Interviews" },
    { value: "features", label: "Features" },
    { value: "guides", label: "Guides" },
    { value: "gaming-tech", label: "Gaming & tech" },
  ];
}

// ── Matches ────────────────────────────────────────────────────────────────

export interface MatchFilter {
  titleId?: TitleId | typeof ALL;
  leagueId?: string | typeof ALL;
  status?: MatchStatus | typeof ALL;
  limit?: number;
}

const STATUS_WEIGHT: Record<MatchStatus, number> = {
  live: 0,
  upcoming: 1,
  completed: 2,
};

export async function getMatches(filter: MatchFilter = {}): Promise<Match[]> {
  const { titleId = ALL, leagueId = ALL, status = ALL, limit } = filter;
  const board = await getLiveBoard();
  const filtered = [...board.live, ...board.upcoming, ...board.results].filter((match) => {
    if (titleId !== ALL && match.titleId !== titleId) return false;
    if (leagueId !== ALL && match.leagueId !== leagueId) return false;
    if (status !== ALL && match.status !== status) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const weight = STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status];
    if (weight !== 0) return weight;
    const aTime = Date.parse(a.startsAt);
    const bTime = Date.parse(b.startsAt);
    return a.status === "completed" ? bTime - aTime : aTime - bTime;
  });

  return limit ? sorted.slice(0, limit) : sorted;
}

export async function getLiveMatches(): Promise<Match[]> {
  return getMatches({ status: "live" });
}

export async function getUpcomingMatches(limit = 6): Promise<Match[]> {
  return getMatches({ status: "upcoming", limit });
}

export async function getRecentResults(limit = 6): Promise<Match[]> {
  return getMatches({ status: "completed", limit });
}

export async function getMatchesForTeam(teamId: string, limit = 4): Promise<Match[]> {
  const list = await getMatches();
  return list
    .filter((match) => match.home.teamId === teamId || match.away.teamId === teamId)
    .slice(0, limit);
}

// ── Transfers ──────────────────────────────────────────────────────────────

export interface TransferFilter {
  titleId?: TitleId | typeof ALL;
  status?: TransferStatus | typeof ALL;
  league?: string | typeof ALL;
  /** Matches either side of the move, so "where did they come from" works too. */
  team?: string | typeof ALL;
  q?: string;
  limit?: number;
}

export async function getTransfers(filter: TransferFilter = {}): Promise<Transfer[]> {
  // No verified feed exists yet, so no filter can match anything. Reading the
  // argument here keeps the signature honest for the day a source is connected.
  void filter;
  return [];
}

export async function getTransferCounts(): Promise<Record<TransferStatus, number>> {
  return { confirmed: 0, verbal: 0, report: 0, rumour: 0, "free-agent": 0 };
}

// ── Events ─────────────────────────────────────────────────────────────────

export interface EventFilter {
  format?: EventFormat | typeof ALL;
  titleId?: TitleId | typeof ALL;
}

export async function getEvents(filter: EventFilter = {}): Promise<EventItem[]> {
  const { format = ALL, titleId = ALL } = filter;

  return eventSeed
    .filter((event) => {
      if (event.draft) return false;
      if (format !== ALL && event.format !== format) return false;
      if (titleId !== ALL && event.titleId !== titleId) return false;
      return true;
    })
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
}

export async function getUpcomingEvents(limit = 3, referenceIso = new Date().toISOString()): Promise<EventItem[]> {
  const list = await getEvents();
  return list
    .filter((event) => overlapsEventWindow(event.startDate, event.endDate, referenceIso, "upcoming"))
    .slice(0, limit);
}

// ── Studio ─────────────────────────────────────────────────────────────────

export async function getStudioProjects(): Promise<StudioProject[]> {
  return studioProjects;
}

// ── Brand ──────────────────────────────────────────────────────────────────

export function getBrand(): Brand {
  return brand;
}

export function getPillars(): Pillar[] {
  return pillars;
}

export function getValues(): BrandValue[] {
  return values;
}

export function getSocials(): SocialLink[] {
  return socials;
}

// ── News badges & the breaking rail ────────────────────────────────────────

/**
 * What kind of claim a story makes.
 *
 * A badge is derived, not stored, so the wire stays consistent: a story marked
 * `rumour` cannot render an "official" badge, and the desk never has to keep two
 * fields in agreement by hand. `article.badge` is the explicit override for the
 * cases the derivation cannot see — a roster move reported as news, a recap
 * filed under features.
 */
export function getArticleBadge(article: Article): ArticleBadge | undefined {
  if (article.badge) return article.badge;

  if (article.sourcing === "rumour") return "rumor";
  if (article.sourcing === "sources") return "report";
  if (article.sourcing === "confirmed") return "official";
  if (article.category === "leaks") return "rumor";

  const tags = article.tags.map((tag) => tag.toLowerCase());
  if (tags.some((tag) => tag.includes("transfer") || tag.includes("roster") || tag.includes("signing"))) {
    return "roster-move";
  }
  if (tags.some((tag) => tag.includes("recap") || tag.includes("final") || tag.includes("playoffs"))) {
    return "tournament-recap";
  }

  return undefined;
}

/** The newest stories that carry a badge — the breaking rail's contents. */
export async function getBreakingArticles(limit = 5): Promise<Article[]> {
  const articles = await getArticles({ sort: "newest" });
  const badged = articles.filter((article) => getArticleBadge(article) !== undefined);
  return (badged.length >= 3 ? badged : articles).slice(0, limit);
}

// ── Tournaments ────────────────────────────────────────────────────────────

export interface TournamentFilter {
  titleId?: TitleId | typeof ALL;
  status?: TournamentStatus | typeof ALL;
  limit?: number;
}

export async function getTournamentList(
  filter: TournamentFilter = {},
): Promise<Tournament[]> {
  const { titleId = ALL, status = ALL, limit } = filter;
  const { tournaments } = await getLiveBoard();

  const filtered = tournaments.filter((tournament) => {
    if (titleId !== ALL && tournament.titleId !== titleId) return false;
    if (status !== ALL && tournament.status !== status) return false;
    return true;
  });

  return limit ? filtered.slice(0, limit) : filtered;
}

export async function getTournament(id: string): Promise<Tournament | undefined> {
  const { tournaments } = await getLiveBoard();
  return tournaments.find((tournament) => tournament.id === id);
}

export async function getActiveTournaments(limit = 3): Promise<Tournament[]> {
  return getTournamentList({ status: "active", limit });
}

// ── Stats ──────────────────────────────────────────────────────────────────

// ── Agency / portfolio ─────────────────────────────────────────────────────

export function getAgencyPillars(): AgencyPillar[] {
  return agencyPillars;
}

export function getServiceLines(pillarId?: string): ServiceLine[] {
  if (!pillarId || pillarId === ALL) return serviceLines;
  return serviceLines.filter((line) => line.pillarId === pillarId);
}

export function getCaseHighlights(): CaseHighlight[] {
  return caseHighlights;
}

export function getCreators(): CreatorProfile[] {
  return creators;
}

export function getProcessSteps(): ProcessStep[] {
  return processSteps;
}

export function getInquiryRoutes(): InquiryRoute[] {
  return inquiryRoutes;
}

// ── Hubs ───────────────────────────────────────────────────────────────────

/**
 * Whether the transfers desk has a verified feed to render.
 *
 * No free source supplies verified roster changes yet, so the tab is off rather
 * than shown empty: `false` hides the nav entry, the footer hub, the search,
 * sitemap and homepage entries, and `/transfers` renders a notice instead of
 * placeholder rows. Set `TRANSFERS_FEED_URL` to a verified feed to switch it on.
 */
export function transfersAvailable(): boolean {
  return Boolean(process.env.TRANSFERS_FEED_URL?.trim());
}

export async function getHubs(): Promise<HubDefinition[]> {
  const [news, matchList, transferList, eventList, tournamentList, openDota, board] =
    await Promise.all([
      getArticles(),
      getMatches(),
      getTransfers(),
      getEvents(),
      getTournamentList(),
      getOpenDotaStats(),
      getLiveBoard(),
    ]);
  const standings = await getPandaScoreTournamentStandings(board.tournaments);
  const statRows = [...openDota.teams, ...openDota.players, ...board.teamRecords];

  const counts: Record<string, number> = {
    news: news.length,
    matches: matchList.length,
    leagues: standings.tables.length,
    transfers: transferList.length,
    events: eventList.length,
    tournaments: tournamentList.length,
    stats: statRows.length,
    "gaming-tech": news.filter((article) => article.category === "gaming-tech").length,
  };

  const transfers = transfersAvailable();

  return hubSeed
    .filter((hub) => hub.id !== "transfers" || transfers)
    .filter((hub) => hub.id !== "gaming-tech" || counts["gaming-tech"] > 0)
    .map((hub) => ({
      id: hub.id,
      href: hub.href,
      name: hub.name,
      description: hub.description,
      count: `${counts[hub.id] ?? 0} ${hub.unit}`,
    }));
}

export function getHubNav(
  articles: Article[] = articleSeed,
): { href: string; name: string }[] {
  const transfers = transfersAvailable();
  const hasGamingTech = articles.some((article) => article.category === "gaming-tech");
  return hubSeed
    .filter((hub) => hub.id !== "transfers" || transfers)
    .filter((hub) => hub.id !== "gaming-tech" || hasGamingTech)
    .map((hub) => ({ href: hub.href, name: hub.name }));
}
