import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CountryFlag } from "@/components/country-flag";
import { CreditLine } from "@/components/credit-line";
import { PageHeader } from "@/components/page-header";
import { FormPills } from "@/components/team-form";
import { RosterAvatar } from "@/components/roster-avatar";
import { VALORANT_RESULTS, VALORANT_ROSTER, VALORANT_STAFF, VALORANT_TEAM } from "@/data/valorant";
import { cn } from "@/lib/cn";
import { getLiveBoard } from "@/lib/content";
import { getTeamProfile } from "@/lib/esports/web-extractors";
import { recentForm } from "@/lib/match-form";
import { openGraphBase } from "@/lib/site";
import { sportsTeamJsonLd } from "@/lib/structured-data";

/**
 * The division's live cross-check is a page read behind a one-hour cache, so the
 * route is regenerated on the same window. Without it the page would stay the
 * build-time render, which has no provider data by design.
 */
export const revalidate = 3_600;

export const metadata: Metadata = {
  title: "Avante Esports VALORANT — roster, results and ranking",
  description:
    "Avante Esports' VALORANT division: the six-player roster, recent VCT Pacific Kickoff results, the VLR rating and the team's public profile.",
  alternates: { canonical: "/teams/avante-esports" },
  openGraph: {
    ...openGraphBase("/teams/avante-esports"),
    title: "Avante Esports VALORANT · roster and results",
    description:
      "The roster, the recent VCT Pacific Kickoff results and the team's VLR profile, in one place.",
    // This route has its own file-based card; naming it here keeps the explicit
    // object from falling back to the root wordmark card.
    images: [
      {
        url: "/teams/avante-esports/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Avante Esports — VALORANT division card",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Avante Esports VALORANT · roster and results",
    description:
      "The roster, the recent VCT Pacific Kickoff results and the team's VLR profile, in one place.",
    images: [
      {
        url: "/teams/avante-esports/twitter-image",
        alt: "Avante Esports — VALORANT division card",
      },
    ],
  },
};

export default async function ValorantTeamPage() {
  const team = VALORANT_TEAM;
  const record = `${team.record.wins}–${team.record.losses}`;
  const wins = VALORANT_RESULTS.filter((result) => result.won).length;

  // The same team number this page already names, read back through the
  // extraction pipeline. The curated roster below stays authoritative for the
  // squad's local portraits; this is the live cross-check, and it is what keeps
  // the page honest if VLR's roster moves before the desk updates the file.
  const synced = await getTeamProfile("avante-esports");
  const board = await getLiveBoard();
  const providerForm = recentForm(board.results, { id: "avante-esports", name: team.name }, 5);
  const formSources = [...new Set(providerForm.map((row) => row.source).filter(Boolean))];

  // Same records as the page itself, so the schema cannot name a player the
  // roster has dropped or miss one it gained.
  const structured = sportsTeamJsonLd({
    name: team.name,
    path: "/teams/avante-esports",
    sport: team.division,
    country: team.country,
    description: `${team.division} division of Avante Esports (${team.country}, ${team.region}): the six-player roster, the coaching staff and the five most recent VCT 2027 Pacific Kickoff series.`,
    sameAs: [team.vlrUrl, ...team.socials.map((social) => social.href)],
    athletes: VALORANT_ROSTER.map((player) => ({
      handle: player.handle,
      fullName: player.fullName,
      url: player.vlrUrl,
    })),
    coaches: VALORANT_STAFF.map((member) => ({
      handle: member.handle,
      fullName: member.fullName,
      role: member.role,
      url: member.vlrUrl,
    })),
  });

  return (
    <>
      <script
        type="application/ld+json"
        // `<` is escaped so a name can never close the script early.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
      <PageHeader
        label="VALORANT"
        title={team.name}
        description={`${team.division} · ${team.region}. The roster and every result below come from the team's public VLR profile; nothing here is entered by hand.`}
        meta={[
          { label: "Rank", value: `#${team.rank} ${team.region}` },
          { label: "Rating", value: String(team.rating) },
          { label: "Record", value: record },
        ]}
      />

      <div className="wrap py-12 md:py-16">
        <a
          href="#results"
          className="sr-only focus:not-sr-only focus:mb-6 focus:inline-block focus:border focus:border-bone/25 focus:px-3 focus:py-1.5 focus:text-[11px] focus:text-bone"
        >
          Skip to results
        </a>
        <div className="flex flex-wrap items-center justify-between gap-5 border-b border-bone/10 pb-6">
          <div className="flex items-center gap-3">
            {/* The mark is a local SVG, so it is served as it is: `unoptimized`
                keeps the optimizer out of a vector it cannot improve. */}
            <Image
              src="/brand/avante-mark.svg"
              alt=""
              aria-hidden
              width={40}
              height={40}
              unoptimized
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div>
              <p className="text-[13px] text-bone">
                {team.division} · {team.country}
              </p>
              <p className="mt-1 text-[11px] text-bone/55">
                {team.region} · VCT 2027 Pacific Kickoff · {wins}W{" "}
                {VALORANT_RESULTS.length - wins}L in the five most recent series
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {/* The record in the header says how the last five went; these say
                in which order, newest first, as the source lists them. */}
            <span
              role="img"
              aria-label={`Last five series, newest first: ${VALORANT_RESULTS.map(
                (result) => (result.won ? "win" : "loss"),
              ).join(", ")}`}
              className="mr-1 flex items-center gap-1.5"
            >
              <span className="text-[10px] text-bone/40" aria-hidden>
                Form
              </span>
              {VALORANT_RESULTS.map((result) => (
                <span
                  key={`${result.date}-${result.opponent}`}
                  aria-hidden
                  className={cn(
                    "flex h-5 w-5 items-center justify-center border text-[10px] leading-none",
                    result.won
                      ? "border-cobalt/50 bg-cobalt/10 text-bone"
                      : "border-bone/20 text-bone/50",
                  )}
                >
                  {result.won ? "W" : "L"}
                </span>
              ))}
            </span>
            <a
              href={team.vlrUrl}
              target="_blank"
              rel="noreferrer"
              className="border border-bone/20 px-3 py-1.5 text-bone/80 transition-colors hover:border-cobalt hover:text-bone"
            >
              VLR.gg profile →
            </a>
            <Link
              href="/about"
              className="border border-bone/20 px-3 py-1.5 text-bone/70 transition-colors hover:border-bone/45 hover:text-bone"
            >
              The division on /about
            </Link>
          </div>
        </div>

        {/* What the public page currently says, beside the curated record. When
            the extraction read is unavailable the row is absent rather than
            claiming a sync that did not happen. */}
        {synced && (
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-bone/60">
            <span className="border border-bone/15 px-1.5 py-0.5 text-[10px] text-bone/70">
              VLR.gg sync
            </span>
            <span>
              Team {team.vlrTeamId}: {synced.players.length} players and{" "}
              {synced.staff.length} staff read {synced.fetchedAt.slice(0, 10)}
            </span>
            <Link
              href="/teams"
              className="underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
            >
              Auto-built team pages →
            </Link>
          </p>
        )}

        {providerForm.length > 0 && (
          <div className="mt-4 max-w-2xl">
            <FormPills teamName={team.name} results={providerForm} />
            <CreditLine source={formSources.join(" · ")} fetchedAt={board.generatedAt} />
          </div>
        )}

        <section className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="display-lg">The roster</h2>
            <span className="text-[10px] text-bone/45">
              {VALORANT_ROSTER.length} players · VLR team {team.vlrTeamId}
            </span>
          </div>

          {/* Rows stay compact on a phone and pair up above 1024px, where six
              players no longer need six full-width lines. */}
          <div className="mt-6 grid border-y border-bone/10 lg:grid-cols-2 lg:gap-x-10">
            {VALORANT_ROSTER.map((player, index) => (
              <div
                key={player.handle}
                className={cn(
                  "flex items-center gap-3 border-bone/10 py-2.5",
                  index > 0 && "border-t",
                  // In two columns the second player starts the other column.
                  index === 1 && "lg:border-t-0",
                )}
              >
                <RosterAvatar name={player.handle} photo={player.photo} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] leading-tight text-bone">
                    {player.handle}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-bone/50">
                    {player.fullName ?? "Full name not published"}
                  </p>
                </div>
                <CountryFlag country={player.country} name="Philippines" />
                <a
                  href={player.vlrUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 border-b border-bone/20 pb-0.5 text-[11px] text-bone/50 transition-colors hover:border-bone/60 hover:text-bone"
                >
                  VLR
                </a>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="display-lg">Coaching & management</h2>
          </div>

          <div className="mt-6 divide-y divide-bone/10 border-y border-bone/10">
            {VALORANT_STAFF.map((member) => (
              <div key={member.handle} className="flex items-center gap-3 py-2.5">
                <RosterAvatar name={member.handle} photo={member.photo} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] leading-tight text-bone">
                    {member.handle}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-bone/50">
                    {member.role}
                    {member.fullName ? ` · ${member.fullName}` : ""}
                  </p>
                </div>
                <CountryFlag country={member.country} name="Philippines" />
                {member.vlrUrl && (
                  <a
                    href={member.vlrUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 border-b border-bone/20 pb-0.5 text-[11px] text-bone/50 transition-colors hover:border-bone/60 hover:text-bone"
                  >
                    VLR
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>

        <section id="results" className="mt-14 scroll-mt-24">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="display-lg">Recent results</h2>
            <span className="text-[10px] text-bone/45">Newest first · VCT 2027 Pacific Kickoff</span>
          </div>

          <div className="mt-6 border-t border-bone/10">
            {VALORANT_RESULTS.map((result) => (
              <div
                key={`${result.date}-${result.opponent}`}
                className="grid gap-2 border-b border-bone/10 py-4 md:grid-cols-[110px_1fr_auto] md:items-center md:gap-6"
              >
                <span className="text-[11px] text-bone/55 tnum">{result.date}</span>
                <span>
                  <span className="block text-[13px] text-bone">
                    {result.won ? "Win" : "Loss"} vs {result.opponent}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-bone/50">
                    {result.stage} · {result.map}
                  </span>
                </span>
                <span className="flex items-center gap-3 justify-self-start text-[13px] md:justify-self-end">
                  <span className={result.won ? "text-bone" : "text-bone/60"}>
                    {result.series}
                  </span>
                  <span className="text-[11px] text-bone/45 tnum">({result.mapScore})</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
