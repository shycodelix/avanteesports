/**
 * Domain model for the Avante platform.
 *
 * Everything the site renders is described here, so a CMS, a stats provider or
 * a transfer wire can be mapped onto these shapes without touching the views.
 */

export type TitleId =
  | "league-of-legends"
  | "valorant"
  | "cs2"
  | "rocket-league"
  | "dota-2"
  | "mobile-legends"
  | "tekken-8"
  | "overwatch-2"
  | "pubg"
  | "call-of-duty"
  | "rainbow-six-siege"
  | "fifa"
  | "king-of-glory"
  | "wild-rift"
  | "starcraft-2"
  | "starcraft-brood-war";

export type Genre =
  | "MOBA"
  | "Tactical FPS"
  | "Arena"
  | "Fighting"
  | "Battle Royale"
  | "Sports"
  | "RTS";

export interface GameTitle {
  id: TitleId;
  name: string;
  short: string;
  genre: Genre;
}

export type Region = "EMEA" | "Americas" | "APAC" | "Korea" | "China" | "Global";

export interface Team {
  id: string;
  name: string;
  short: string;
  titleId: TitleId;
  region: Region;
  /** Monochrome brand tint used when no provider logo is available. */
  accent: string;
  logoUrl?: string;
  /** The source's light-ground variant, tried only when `logoUrl` fails. */
  lightLogoUrl?: string;
}

export interface Player {
  id: string;
  handle: string;
  fullName: string;
  role: string;
  teamId: string;
  titleId: TitleId;
  country: string;
  joined: string;
  /** Set for the org's own lineup, used on the studio/roster section. */
  portraitTone?: string;
}

export type MatchStatus = "live" | "upcoming" | "completed";

export interface MatchSide {
  teamId: string;
  name?: string;
  short?: string;
  logoUrl?: string;
  score: number | null;
}

export interface TeamRecord {
  titleId: TitleId;
  teamId: string;
  name: string;
  logoUrl?: string;
  wins: number;
  losses: number;
  played: number;
}

export interface MatchMap {
  name: string;
  scoreA: number;
  scoreB: number;
}

export interface Match {
  id: string;
  titleId: TitleId;
  leagueId: string;
  /** Provider tournament id when the source supplies one. */
  tournamentId?: string;
  tournament: string;
  stage: string;
  status: MatchStatus;
  /** ISO 8601 UTC timestamp normalized from the provider. */
  startsAt: string;
  bestOf: 1 | 3 | 5 | 7;
  home: MatchSide;
  away: MatchSide;
  stream?: string;
  venue?: string;
  /** Broadcast context, e.g. "Winners' final · series tied 1–1". */
  note?: string;
  maps?: MatchMap[];
}

export type ArticleCategory =
  | "news"
  | "leaks"
  | "interviews"
  | "features"
  | "guides"
  | "gaming-tech";

export interface ArticleQuote {
  text: string;
  attribution: string;
}

export interface ArticleBlock {
  heading?: string;
  paragraphs: string[];
  quote?: ArticleQuote;
}

export interface Author {
  name: string;
  role: string;
  avatarUrl?: string;
}

/**
 * The badge a story carries on the wire.
 *
 * Separate from `ArticleCategory` on purpose: a category is where a story is
 * filed, a badge is what kind of claim it makes. A `features` piece can carry a
 * `roster-move` badge, and a `news` piece with no sourcing carries none.
 */
export type ArticleBadge =
  | "official"
  | "report"
  | "rumor"
  | "roster-move"
  | "tournament-recap";

/** SEO overrides a headless CMS may carry (Yoast / RankMath pass-through). */
export interface ArticleSeo {
  title?: string;
  description?: string;
  canonical?: string;
  ogImage?: string;
  noindex?: boolean;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  dek: string;
  category: ArticleCategory;
  titleIds: TitleId[];
  tags: string[];
  author: Author;
  publishedAt: string;
  /** CMS revision instant. Falls back to `publishedAt` in structured data. */
  updatedAt?: string;
  readMinutes: number;
  featured?: boolean;
  trending?: boolean;
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  sourceUrl?: string;
  photoCredit?: string;
  /** A leak/report needs a visible sourcing status. */
  sourcing?: "confirmed" | "sources" | "rumour";
  /** Overrides the derived badge. Omit and the desk decides from the story. */
  badge?: ArticleBadge;
  /** Where the story was filed, so syndicated entries can be labelled. */
  origin?: "desk" | "wordpress";
  seo?: ArticleSeo;
  blocks: ArticleBlock[];
}

/**
 * How strong a roster claim is.
 *
 * Ordered from strongest to weakest on the desk: an organisation said it, a
 * contract is agreed but unsigned, a named outlet reported it, it is
 * circulating, or the player is between teams.
 */
export type TransferStatus = "confirmed" | "verbal" | "report" | "rumour" | "free-agent";

export interface Transfer {
  id: string;
  playerHandle: string;
  playerName: string;
  role: string;
  fromTeam: string;
  toTeam: string;
  titleId: TitleId;
  league: string;
  status: TransferStatus;
  date: string;
  note: string;
  reportedBy: string;
  contractUntil?: string;
  /**
   * Editorial confidence, shown as the source indicator. Derived from `status`
   * when absent, so older wire entries keep working untouched.
   */
  credibility?: "high" | "medium" | "low";
  /** The named sources behind a report, beyond the byline. */
  sources?: string[];
  /** Team logos when the supplying feed carries them. */
  fromLogoUrl?: string;
  toLogoUrl?: string;
  /** Where the move was reported, linked from the source column. */
  sourceUrl?: string;
}

export interface CosplayEntry {
  id: string;
  name: string;
  character: string;
  franchise: string;
  location: string;
  photographer: string;
  builder: string;
  tags: string[];
  image?: string;
  imageAlt?: string;
  quote?: string;
}

export type EventFormat = "lan" | "online" | "hybrid";
export type EventStatus = "on-sale" | "invite-only" | "free-entry" | "sold-out";

interface EventBase {
  id: string;
  /** Retained in the seed, but excluded from all public calendar views. */
  draft?: true;
  name: string;
  titleId?: TitleId;
  startDate: string;
  endDate: string;
  status?: EventStatus;
  sourceUrl?: string;
  blurb: string;
  /**
   * Set only when the event's own record names its organiser: the calendar
   * lists dates the desk hosts and third-party tournaments it covers, so the
   * schema must not claim the latter are ours.
   */
  organizer?: { name: string; url: string };
}

/** Dates when the public can attend a physical competition, not competition dates. */
export interface EventSpectatorDates {
  startDate: string;
  endDate: string;
  sourceUrl: string;
}

type PhysicalEvent = {
  city: string;
  country: string;
  venue: string;
  platform?: never;
  onlineLocationUrl?: never;
} & (
  | { format: "lan"; spectatorDates?: EventSpectatorDates }
  | { format: "hybrid"; spectatorDates?: never }
);

type OnlineEvent = {
  format: "online";
  city?: never;
  country?: never;
  venue?: never;
  platform?: string;
  /** Only an organiser-verified virtual venue URL, not the source article. */
  onlineLocationUrl?: string;
  spectatorDates?: never;
};

export type EventItem = EventBase & (PhysicalEvent | OnlineEvent);

export interface StudioProject {
  id: string;
  client: string;
  project: string;
  year: number;
  disciplines: string[];
  summary: string;
  metrics: { label: string; value: string }[];
  image: string;
  imageAlt: string;
  imageFit?: "cover" | "contain";
  /** Layout ratio for the editorial rail. */
  ratio: "wide" | "tall";
}

export interface Capability {
  id: string;
  name: string;
  summary: string;
  items: string[];
}

export interface Pillar {
  id: string;
  name: string;
  /** The one-line promise that sits under the pillar name. */
  lead: string;
  summary: string;
  items: string[];
}

export interface BrandValue {
  id: string;
  name: string;
  summary: string;
}

export interface SocialLink {
  id: "facebook" | "instagram" | "tiktok" | "threads" | "discord";
  label: string;
  /** The account handle, or the server name for an invite. */
  handle: string;
  href: string;
}

export interface Brand {
  name: string;
  tagline: string;
  location: string;
  region: string;
  founded: number;
  /** When the org was officially rebooted, shown beside the founding year. */
  rebooted?: number;
  intro: string;
  whoWeAre: string;
  vision: string;
  mission: string;
  belief: string;
  horizon: string;
  email: string;
}

export interface HubDefinition {
  id: string;
  href: string;
  name: string;
  description: string;
  count: string;
  accent?: boolean;
}

/**
 * One entry in the command palette's index.
 *
 * Deliberately flat: the palette filters and groups on the client, so the route
 * only has to describe what exists and where it lives.
 */
export interface SearchItem {
  id: string;
  group: "Pages" | "Teams" | "Stories" | "Tournaments" | "Titles" | "Authors";
  label: string;
  hint?: string;
  href: string;
  /** Short chip shown before the label, e.g. a game title's code. */
  badge?: string;
  logoUrl?: string;
}


// ── Tournament coverage ─────────────────────────────────────────────────────

export type TournamentStatus = "active" | "upcoming" | "completed";

export interface BracketMatch {
  id: string;
  label: string;
  /** Team ids; `getTeamOrFallback` renders an unknown bracket slot safely. */
  home: string;
  away: string;
  homeName?: string;
  awayName?: string;
  homeShort?: string;
  awayShort?: string;
  homeLogoUrl?: string;
  awayLogoUrl?: string;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  startsAt?: string;
  bestOf: 1 | 3 | 5 | 7;
  note?: string;
}

export interface BracketRound {
  name: string;
  matches: BracketMatch[];
}

export interface Tournament {
  id: string;
  /** Provider ID or slug for a detail endpoint; never a display identity. */
  externalId?: string;
  name: string;
  short: string;
  titleId: TitleId;
  leagueId: string;
  status: TournamentStatus;
  startsAt: string;
  endsAt: string;
  prizePool?: string;
  teamCount?: number;
  format?: string;
  stage?: string;
  venue?: string;
  stream?: string;
  summary?: string;
  /** Group table or bracket snapshot, one entry per round. */
  rounds: BracketRound[];
}

// ── Agency / portfolio ─────────────────────────────────────────────────────

export interface AgencyPillar {
  id: string;
  /** "01"–"04", rendered as a large tinted numeral in the editorial layout. */
  index: string;
  name: string;
  lead: string;
  summary: string;
  capabilities: string[];
  proof: { label: string; value: string }[];
}

export interface ServiceLine {
  id: string;
  name: string;
  pillarId: AgencyPillar["id"];
  summary: string;
  deliverables: string[];
}

export interface CaseHighlight {
  id: string;
  client: string;
  title: string;
  year: number;
  pillarId: AgencyPillar["id"];
  summary: string;
  tags: string[];
  metrics: { label: string; value: string }[];
}

export interface CreatorProfile {
  id: string;
  handle: string;
  role: string;
  titleId?: TitleId;
  focus: string;
  channels: string[];
  bio: string;
  accent: string;
  kind: "leadership" | "creator";
}

export interface ProcessStep {
  id: string;
  name: string;
  detail: string;
}

export interface InquiryRoute {
  id: string;
  name: string;
  detail: string;
  email: string;
}

// ── Reader accounts ────────────────────────────────────────────────────────

export type AuthProvider = "google" | "apple";

/** How an account is authenticated. Email is the built-in method. */
export type UserProvider = AuthProvider | "email";

/** Which sign-in methods this deployment has switched on. */
export interface AuthMethods {
  email: boolean;
  google: boolean;
  apple: boolean;
}

/**
 * A registered reader.
 *
 * The id is derived from the provider account (`google:<sub>`) or from the
 * email address (`email:<digest>`), not from a display name: Apple's private
 * relay address can change, and an account must survive that.
 */
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: UserProvider;
  /**
   * scrypt-encoded password for email accounts: `scrypt$N$r$p$salt$hash`.
   * Server-only — `toSessionUser` never copies it out.
   */
  passwordHash?: string;
  favoriteGames: TitleId[];
  followedTeams: string[];
  /** Article slugs the reader has saved. */
  bookmarkedArticles: string[];
  createdAt: string;
  updatedAt: string;
}

/** What the browser is allowed to know about the signed-in reader. */
export interface SessionUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: UserProvider;
  favoriteGames: TitleId[];
  followedTeams: string[];
  bookmarkedArticles: string[];
  createdAt: string;
}

export interface AuthProviderAvailability {
  google: boolean;
  apple: boolean;
}
