import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ArticleCard } from "@/components/article-card";
import { CreditLine } from "@/components/credit-line";
import { FollowTeamButton } from "@/components/follow-team";
import { MatchCard } from "@/components/match-card";
import { PageHeader } from "@/components/page-header";
import { TeamBadge } from "@/components/team-badge";
import { FormPills, TeamForm } from "@/components/team-form";
import { TeamRoster } from "@/components/team-roster";
import { TeamStaffGroups } from "@/components/team-staff";
import { titleById } from "@/data/catalogue";
import { getArticles, getLiveBoard, getTeam } from "@/lib/content";
import { getTeamProfile } from "@/lib/esports/web-extractors";
import { recentForm } from "@/lib/match-form";
import type { ExtractedPlayer, ExtractedStaff } from "@/lib/esports/web-extractors/types";
import { profileForVlrTeam } from "@/lib/esports/web-extractors/vlr";
import { openGraphBase } from "@/lib/site";
import { sportsTeamJsonLd } from "@/lib/structured-data";
import type { Match, Team, TitleId } from "@/lib/types";

import ValorantTeamPage from "@/app/teams/avante-esports/page";

/**
 * One page for every team the platform can see.
 *
 * A team discovered by the extraction pipeline, a team only known by a VLR
 * number, a catalogue side and a provider side all resolve here. The route is a
 * slug, not a page component per team: adding a team to `TEAM_EXTRACTOR_TARGETS`
 * publishes its page, and every field it could not read is shown as absent
 * rather than filled in.
 */

interface TeamPageProps {
  params: Promise<{ slug: string }>;
}

/** A `/teams/vlr-<id>` read fetches a page on demand; give it room to finish. */
export const maxDuration = 60;

type Board = Awaited<ReturnType<typeof getLiveBoard>>;

/** `/teams/vlr-25782` reads that team's public page instead of the board. */
const VLR_ID = /^vlr-(\d+)$/;

/** Avante's own VALORANT team number on VLR — the division page's same team. */
const AVANTE_VLR_ID = 25782;

/** The curated division page that owns this path. */
const DIVISION_SLUG = "avante-esports";

interface TeamView {
  slug: string;
  name: string;
  tag?: string;
  game: TitleId;
  region?: string;
  country?: string;
  logoUrl?: string;
  lightLogoUrl?: string;
  socials: { label: string; href: string }[];
  players: ExtractedPlayer[];
  staff: ExtractedStaff[];
  /** The page the profile was read from, when it was read rather than curated. */
  source?: { label: string; url: string; attribution: string; fetchedAt?: string };
}

function fromProfile(profile: {
  slug: string;
  name: string;
  tag?: string;
  game: TitleId;
  region?: string;
  country?: string;
  logoUrl?: string;
  lightLogoUrl?: string;
  socials: { label: string; href: string }[];
  players: ExtractedPlayer[];
  staff: ExtractedStaff[];
  sourceUrl: string;
  attribution: string;
  fetchedAt: string;
}): TeamView {
  return {
    slug: profile.slug,
    name: profile.name,
    tag: profile.tag,
    game: profile.game,
    region: profile.region,
    country: profile.country,
    logoUrl: profile.logoUrl,
    lightLogoUrl: profile.lightLogoUrl,
    socials: profile.socials,
    players: profile.players,
    staff: profile.staff,
    source: {
      label: profile.attribution,
      url: profile.sourceUrl,
      attribution: profile.attribution,
      fetchedAt: profile.fetchedAt,
    },
  };
}

function fromTeam(team: Team): TeamView {
  return {
    slug: team.id,
    name: team.name,
    tag: team.short,
    game: team.titleId,
    region: team.region,
    logoUrl: team.logoUrl,
    lightLogoUrl: team.lightLogoUrl,
    socials: [],
    players: [],
    staff: [],
  };
}

/**
 * The catalogue and the provider board know the same org by different ids, so a
 * fixture belongs to this team when either the id or the name matches.
 */
function involves(match: Match, view: TeamView): boolean {
  const name = view.name.trim().toLowerCase();
  return [match.home, match.away].some(
    (side) =>
      side.teamId === view.slug ||
      (side.name ?? "").trim().toLowerCase() === name,
  );
}

async function resolveView(slug: string, board: Board): Promise<TeamView | undefined> {
  const vlr = VLR_ID.exec(slug);
  if (vlr) {
    const profile = await profileForVlrTeam(Number(vlr[1]));
    return profile ? fromProfile(profile) : undefined;
  }

  const extracted = await getTeamProfile(slug);
  if (extracted) return fromProfile(extracted);

  const known = getTeam(slug);
  if (known) return fromTeam(known);

  const match = [...board.live, ...board.upcoming, ...board.results].find(
    (entry) => entry.home.teamId === slug || entry.away.teamId === slug,
  );
  if (!match) return undefined;

  const side = match.home.teamId === slug ? match.home : match.away;

  return {
    slug,
    name: side.name ?? side.short ?? slug,
    tag: side.short,
    // The title comes from the fixture, not a default: a provider team carries
    // no game of its own, and guessing one labelled a CS2 side "League of
    // Legends" and made its record lookup miss.
    game: match.titleId,
    logoUrl: side.logoUrl,
    socials: [],
    players: [],
    staff: [],
  };
}

function canonicalPath(slug: string): string {
  const vlr = VLR_ID.exec(slug);
  if (slug === DIVISION_SLUG || slug === "avante-val" || Number(vlr?.[1]) === AVANTE_VLR_ID) {
    return `/teams/${DIVISION_SLUG}`;
  }
  return `/teams/${slug}`;
}

function teamSocialMetadata(slug: string, canonical: string, title: string, description: string) {
  const division = canonical === `/teams/${DIVISION_SLUG}`;
  const cardUrl = division
    ? `/teams/${DIVISION_SLUG}/opengraph-image`
    : `/teams/${encodeURIComponent(slug)}/opengraph-image`;
  const alt = `${title} — Avante Esports team card`;

  return {
    openGraph: {
      ...openGraphBase(canonical),
      title,
      description,
      images: [{ url: cardUrl, width: 1200, height: 630, alt }],
    },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images: [{ url: cardUrl.replace("opengraph-image", "twitter-image"), alt }],
    },
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Stories that name the team, matched on words rather than raw substrings. */
function mentions(article: { title: string; dek: string; tags: string[] }, name: string): boolean {
  const haystack = `${article.title} ${article.dek} ${article.tags.join(" ")}`.toLowerCase();
  const needle = name.trim().toLowerCase();
  if (needle.length < 3) return false;
  return new RegExp(`\\b${escapeRegExp(needle)}\\b`, "i").test(haystack);
}

export async function generateMetadata({ params }: TeamPageProps): Promise<Metadata> {
  const { slug } = await params;

  if (slug === "avante-val") {
    const title = "Avante Esports VALORANT — roster, results and ranking";
    const description =
      "Avante Esports' VALORANT division: the six-player roster, recent VCT Pacific Kickoff results, the VLR rating and the team's public profile.";
    return {
      title,
      description,
      alternates: { canonical: `/teams/${DIVISION_SLUG}` },
      ...teamSocialMetadata(
        slug,
        `/teams/${DIVISION_SLUG}`,
        "Avante Esports VALORANT · roster and results",
        description,
      ),
    };
  }

  const board = await getLiveBoard();
  const view = await resolveView(slug, board);
  if (!view) {
    return { title: "Team not found", robots: { index: false, follow: true } };
  }

  const canonical = canonicalPath(slug);
  const game = titleById.get(view.game);
  const division = canonical === `/teams/${DIVISION_SLUG}`;

  const roster =
    view.players.length > 0
      ? `${view.players.length} players and ${view.staff.length} staff`
      : `fixtures, results and form for ${game?.name ?? view.game}`;

  const description = division
    ? `${view.name} — the division's roster, staff and recent results, read from its public VLR page.`
    : `${view.name}${view.country ? ` — ${view.country}` : ""}: ${roster}, read from the team's public page. ${game?.name ?? view.game}.`;

  const title = division
    ? "Avante Esports VALORANT — roster, results and ranking"
    : `${view.name} roster, staff and results`;

  return {
    title,
    description,
    alternates: { canonical },
    ...teamSocialMetadata(
      slug,
      canonical,
      division ? "Avante Esports VALORANT · roster and results" : `${view.name} · Avante Esports`,
      description,
    ),
  };
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { slug } = await params;

  // The catalogued VALORANT side is the same division as its own page. Without
  // this the palette's "Avante" row opened a stub with no roster at all.
  if (slug === "avante-val") return <ValorantTeamPage />;

  const board = await getLiveBoard();
  const view = await resolveView(slug, board);
  if (!view) notFound();

  const game = titleById.get(view.game);
  const record = board.teamRecords.find(
    (entry) => entry.teamId === view.slug && entry.titleId === view.game,
  );

  const fixtures = [...board.live, ...board.upcoming].filter((match) => involves(match, view)).slice(0, 9);
  const results = board.results.filter((match) => involves(match, view)).slice(0, 9);
  const form = recentForm(board.results, { id: view.slug, name: view.name }, 5);
  const formSources = [...new Set(form.map((row) => row.source).filter(Boolean))];
  const related = (await getArticles({ titleId: view.game }))
    .filter((article) => mentions(article, view.name))
    .slice(0, 3);

  const badgeTeam: Team = {
    id: view.slug,
    name: view.name,
    short: view.tag ?? view.name.slice(0, 3).toUpperCase(),
    titleId: view.game,
    region: "Global",
    accent: "#cbb776",
    logoUrl: view.logoUrl,
    lightLogoUrl: view.lightLogoUrl,
  };

  const structured = sportsTeamJsonLd({
    name: view.name,
    path: `/teams/${view.slug}`,
    sport: game?.name,
    country: view.country,
    description: `${view.name}${view.region ? ` (${view.region})` : ""}: ${view.players.length} players and ${view.staff.length} staff, read from the team's public page.`,
    sameAs: [
      ...(view.source ? [view.source.url] : []),
      ...view.socials.map((link) => link.href),
    ],
    athletes: view.players.map((player) => ({
      handle: player.ign,
      fullName: player.realName,
      url: player.profileUrl ?? view.source?.url ?? "",
    })),
    coaches: view.staff.map((member) => ({
      handle: member.handle,
      fullName: member.name,
      role: member.role,
      url: member.profileUrl,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />

      <PageHeader
        label={game?.short ?? view.game}
        title={view.name}
        description={
          view.players.length > 0
            ? `${game?.name ?? view.game} · ${view.region ?? view.country ?? "Global"}. Roster, staff and links below are read from the team's public page; nothing here is entered by hand.`
            : `${game?.name ?? view.game} · ${view.region ?? "Global"}. Fixtures, results and form come from connected providers; nothing is entered by hand.`
        }
        meta={[
          { label: "Roster", value: String(view.players.length) },
          { label: "Staff", value: String(view.staff.length) },
          {
            label: "Record",
            value: record ? `${record.wins}–${record.losses}` : "—",
          },
        ]}
      />

      <div className="wrap py-12 md:py-16">
        <div className="flex flex-wrap items-start justify-between gap-5 border-b border-bone/10 pb-6">
          <div className="flex min-w-0 items-start gap-3">
            <TeamBadge team={badgeTeam} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-[13px] text-bone">
                {view.name}
                {view.tag ? <span className="text-bone/55"> · {view.tag}</span> : null}
              </p>
              <p className="mt-1 text-[11px] text-bone/60">
                {game?.name ?? view.game} · {view.region ?? "Region not published"}
                {view.country ? ` · ${view.country}` : ""}
              </p>
              {view.source && (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-bone/55">
                  <span className="border border-bone/15 px-1.5 py-0.5 text-[10px] text-bone/70">
                    {view.source.attribution}
                  </span>
                  <span>
                    read from{" "}
                    <a
                      href={view.source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
                    >
                      its public page
                    </a>
                    {view.source.fetchedAt ? ` · ${view.source.fetchedAt.slice(0, 10)}` : ""}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FollowTeamButton slug={view.slug} name={view.name} />
            {view.source && (
              <a
                href={view.source.url}
                target="_blank"
                rel="noreferrer"
                className="border border-bone/20 px-3 py-1.5 text-[11px] text-bone/80 transition-colors hover:border-cobalt hover:text-bone"
              >
                Source page →
              </a>
            )}
            <Link
              href={`/tournaments?title=${view.game}`}
              className="border border-bone/20 px-3 py-1.5 text-[11px] text-bone/70 transition-colors hover:border-cobalt hover:text-bone"
            >
              {game?.short ?? "Title"} circuits →
            </Link>
          </div>
        </div>

        {view.socials.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12px]">
            {view.socials.map((link) => (
              <a
                key={`${link.label}-${link.href}`}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="text-bone/65 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}

        <div className="mt-4 max-w-3xl">
          <FormPills teamName={view.name} results={form} />
          <div className="card-grid-motion mt-3 grid gap-3 sm:grid-cols-2">
            <TeamForm teamName={view.name} results={form} />
          </div>
          {formSources.length > 0 && (
            <CreditLine source={formSources.join(" · ")} fetchedAt={board.generatedAt} />
          )}
        </div>

        {view.players.length > 0 && (
          <section className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="display-lg">Active roster</h2>
              <span className="text-[10px] text-bone/45">
                {view.players.length} players · {view.players.filter((player) => player.isStarter).length} starting
              </span>
            </div>

            <TeamRoster players={view.players} country={view.country} />
          </section>
        )}

        <TeamStaffGroups staff={view.staff} country={view.country} />

        <section className="mt-12">
          <h2 className="display-lg">Next up</h2>
          {fixtures.length === 0 ? (
            <p className="mt-3 max-w-2xl text-[12px] text-bone/55">
              No upcoming fixtures for this team right now. Coverage varies by title
              and comes from the providers; nothing is filled in here.
            </p>
          ) : (
            <div className="card-grid-motion mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {fixtures.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-12">
          <h2 className="display-lg">Results</h2>
          {results.length === 0 ? (
            <p className="mt-3 max-w-2xl text-[12px] text-bone/55">
              No results returned for this team yet. Provider result windows are
              capped, so older fixtures stay on the full board.
            </p>
          ) : (
            <div className="card-grid-motion mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {results.map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
          )}
        </section>

        {related.length > 0 && (
          <section className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="display-lg">Related coverage</h2>
              <Link
                href={`/news?title=${view.game}`}
                className="text-[11px] text-bone/60 transition-colors hover:text-bone"
              >
                All {game?.short ?? "title"} stories →
              </Link>
            </div>
            <div className="card-grid-motion mt-5 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((article) => (
                <ArticleCard key={article.slug} article={article} variant="compact" />
              ))}
            </div>
          </section>
        )}

        <p className="mt-12 border-t border-bone/10 pt-5 text-[11px] leading-relaxed text-bone/55">
          {view.source
            ? `Roster, staff and links are read from the team's public page (${view.source.attribution}). `
            : ""}
          Fixtures and results come from connected providers, and team records are
          derived from scored results — never presented as official standings.{" "}
          <Link
            href="/matches"
            className="underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
          >
            Full board
          </Link>
          .
        </p>
      </div>
    </>
  );
}
