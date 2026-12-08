import { NextResponse } from "next/server";

import { getAuthors } from "@/lib/authors";
import { COLORWAYS } from "@/lib/colorway";
import {
  getArticles,
  getHubNav,
  getLiveBoard,
  getTeams,
  getTitles,
  getTournamentList,
} from "@/lib/content";
import { boardEtag, hasEtag } from "@/lib/etag";
import type { SearchItem, TitleId } from "@/lib/types";

/**
 * `GET /api/search` — the index behind the command palette.
 *
 * One flat list of pages, teams, stories, tournaments and titles, built from the
 * same readers the pages use, so a result can never point at something the site
 * does not have. Capped on purpose: this is a jump list, not a search engine.
 */
export const dynamic = "force-dynamic";

const LIMITS = { stories: 120, tournaments: 40 } as const;

export async function GET(request: Request) {
  const [articles, tournaments, board, authors] = await Promise.all([
    getArticles(),
    getTournamentList({ limit: LIMITS.tournaments }),
    getLiveBoard(),
    getAuthors(),
  ]);
  const titles = getTitles();
  const shortById = new Map(titles.map((title) => [title.id, title.short]));

  /**
   * Provider teams come first: they are the ones with fixtures on this site.
   * The curated catalogue is appended for the orgs it describes, which have
   * pages even when no provider covers them.
   */
  const providerTeams = new Map<
    string,
    { id: string; name: string; titleId: string; logoUrl?: string }
  >();
  for (const match of [...board.live, ...board.upcoming, ...board.results]) {
    for (const side of [match.home, match.away]) {
      if (!side.name || providerTeams.has(side.teamId)) continue;
      providerTeams.set(side.teamId, {
        id: side.teamId,
        name: side.name,
        titleId: match.titleId,
        logoUrl: side.logoUrl,
      });
    }
  }
  const recordById = new Map(
    board.teamRecords.map((entry) => [entry.teamId, entry]),
  );

  const items: SearchItem[] = [
    { id: "page:/", group: "Pages", label: "Home", hint: "The board and the newsroom", href: "/" },
    ...getHubNav(articles).map((hub) => ({
      id: `page:${hub.href}`,
      group: "Pages" as const,
      label: hub.name,
      href: hub.href,
    })),
    {
      id: "page:/about",
      group: "Pages",
      label: "About the studio",
      hint: "Organisation, roster and work",
      href: "/about",
    },
    {
      id: "page:/merch",
      group: "Pages",
      label: "Merch lookbook",
      hint: `Colourway capsules and jersey plates · ${COLORWAYS.length} capsules`,
      href: "/merch",
    },
    {
      id: "page:/account",
      group: "Pages",
      label: "Your account",
      hint: "Follows, favourites and saved stories",
      href: "/account",
    },
    // The catalogued Avante sides each carry their title, so a search for
    // "avante" landed on whichever stub came first. The VALORANT side is the one
    // division with a real page, so it comes first and the catalogue's own
    // `avante-val` row is dropped rather than offered as a second, empty page.
    {
      id: "team:valorant:avante-esports",
      group: "Teams",
      label: "Avante",
      hint: "VALORANT · VCT 2027 Pacific Kickoff · #184 Asia-Pacific",
      href: "/teams/avante-esports",
      badge: "VAL",
      logoUrl: "/brand/avante-mark.svg",
    },
    {
      id: "team:league-of-legends:avante",
      group: "Teams",
      label: "Avante",
      hint: "League of Legends · APAC",
      href: "/teams/avante-lol",
      badge: "LoL",
      logoUrl: "/brand/avante-mark.svg",
    },
    ...[...providerTeams.values()].map((team) => {
      const record = recordById.get(team.id);
      return {
        id: `team:${team.id}`,
        group: "Teams" as const,
        label: team.name,
        hint: record ? `${record.wins}–${record.losses}` : "Team page",
        href: `/teams/${team.id}`,
        badge: shortById.get(team.titleId as TitleId),
        logoUrl: team.logoUrl,
      };
    }),
    ...getTeams()
      .filter((team) => !providerTeams.has(team.id))
      // The two catalogued Avante sides are the division pages above, not stubs.
      .filter((team) => team.id !== "avante-val" && team.id !== "avante-lol")
      .map((team) => ({
        id: `team:${team.titleId}:${team.id}`,
        group: "Teams" as const,
        label: team.name,
        hint: team.region,
        href: `/teams/${team.id}`,
        badge: shortById.get(team.titleId),
        logoUrl: team.logoUrl,
      })),
    {
      id: "page:/authors",
      group: "Pages",
      label: "Authors",
      hint: "Every byline on the desk",
      href: "/authors",
    },
    {
      id: "page:/teams",
      group: "Pages",
      label: "Teams",
      hint: "Every roster on the board",
      href: "/teams",
    },
    ...authors.map((author) => ({
      id: `author:${author.slug}`,
      group: "Authors" as const,
      label: author.name,
      hint: `${author.articles.length} ${
        author.articles.length === 1 ? "story" : "stories"
      }`,
      href: `/authors/${author.slug}`,
    })),
    ...articles.slice(0, LIMITS.stories).map((article) => ({
      id: `story:${article.slug}`,
      group: "Stories" as const,
      label: article.title,
      hint: article.titleIds
        .map((titleId) => shortById.get(titleId))
        .filter(Boolean)
        .join(" · "),
      href: `/news/${article.slug}`,
      logoUrl: article.image,
    })),
    ...tournaments.map((tournament) => ({
      id: `tournament:${tournament.id}`,
      group: "Tournaments" as const,
      label: tournament.name,
      hint: [tournament.short, shortById.get(tournament.titleId), tournament.status]
        .filter(Boolean)
        .join(" · "),
      href: `/tournaments?title=${tournament.titleId}`,
    })),
    ...titles.map((title) => ({
      id: `title:${title.id}`,
      group: "Titles" as const,
      label: title.name,
      hint: title.genre,
      href: `/tournaments?title=${title.id}`,
    })),
  ];

  // A CMS headline can be any length, and a palette row is one line: the
  // payload is cut here rather than letting a 300-character title squeeze the
  // row it shares with its badge and hint.
  const MAX_LABEL = 120;
  const MAX_HINT = 80;
  const rows = items.map((item) => ({
    ...item,
    label:
      item.label.length > MAX_LABEL ? `${item.label.slice(0, MAX_LABEL - 1)}…` : item.label,
    ...(item.hint && item.hint.length > MAX_HINT
      ? { hint: `${item.hint.slice(0, MAX_HINT - 1)}…` }
      : {}),
  }));

  // Same index, same tag: a palette that reopens inside the board's window
  // revalidates instead of re-downloading the rows it already holds.
  const etag = boardEtag("search", board.generatedAt, String(rows.length));
  const headers = {
    ETag: etag,
    "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
  };

  if (hasEtag(request.headers, etag)) {
    return new Response(null, { status: 304, headers });
  }

  return NextResponse.json({ items: rows }, { headers });
}
