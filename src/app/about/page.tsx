import type { Metadata } from "next";
import Link from "next/link";

import { DISCORD_INVITE, openGraphBase, twitterBase } from "@/lib/site";
import { VALORANT_ROSTER, VALORANT_TEAM } from "@/data/valorant";
import { CountryFlag } from "@/components/country-flag";
import { CreatorCard } from "@/components/creator-card";
import { PageHeader } from "@/components/page-header";
import { Reveal } from "@/components/reveal";
import { SectionHeading } from "@/components/section-heading";
import { enginePin } from "@/lib/engine-pin";
import {
  getAgencyPillars,
  getBrand,
  getCaseHighlights,
  getCreators,
  getInquiryRoutes,
  getProcessSteps,
  getServiceLines,
  getTalent,
  getTeam,
  getValues,
} from "@/lib/content";

const aboutCard = {
  url: "/about/opengraph-image",
  alt: "About Avante Esports — four pillars, one studio",
};

/** The engine's path from its own repository to this page, in four steps. */
const ENGINE_STEPS = [
  {
    title: "The engine changes",
    detail:
      "Work lands on the engine's master branch, in its own repository. It is written and tested there, not in this site.",
  },
  {
    title: "Its own CI passes",
    detail:
      "The engine runs its test suite on every commit. Only a commit whose run finished green becomes a candidate here.",
  },
  {
    title: "This site pins it",
    detail:
      "engine.lock.json names one exact commit. Our CI fetches that commit and fails if it is not the tip of master.",
  },
  {
    title: "Build, then report",
    detail:
      "The site builds against that pin, and /api/health reports the same revision, so the claim can be checked from outside.",
  },
];

export const metadata: Metadata = {
  title: "About & portfolio",
  description:
    "Avante Esports is a Cebu-born esports media house working across four pillars: events production & league operations, content creation, talent management, and esports & news coverage.",
  alternates: { canonical: "/about" },
  openGraph: {
    ...openGraphBase("/about", "website", aboutCard),
    title: "About & portfolio · Avante Esports",
    description:
      "Four pillars, one studio: events production, content creation, talent management and esports coverage — from Cebu, across the Philippines and SEA.",
  },
  twitter: twitterBase(aboutCard),
};

export const revalidate = 600;

export default async function AboutPage() {
  const brand = getBrand();
  const pillars = getAgencyPillars();
  const services = getServiceLines();
  const cases = getCaseHighlights();
  const creators = getCreators();
  const process = getProcessSteps();
  const routes = getInquiryRoutes();
  const values = getValues();
  // The playing roster lives here, not on the homepage: it is who represents the
  // org, and the front page is the newsroom and the creators who publish.
  const roster = getTalent();

  return (
    <>
      <PageHeader
        label="About & portfolio"
        title={
          <>
            Four pillars,
            <br />
            one studio.
          </>
        }
        description={brand.whoWeAre}
        meta={[
          { label: "Based", value: brand.location },
          { label: "Est.", value: String(brand.founded) },
          ...(brand.rebooted
            ? [{ label: "Rebooted", value: String(brand.rebooted) }]
            : []),
          { label: "Pillars", value: String(pillars.length) },
        ]}
      >
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href={`mailto:${brand.email}?subject=Work%20with%20Avante`}
            className="group inline-flex items-center gap-3 bg-bone px-5 py-3 text-[12px] font-medium text-ink transition-colors hover:bg-cobalt hover:text-ink"
          >
            Work with Avante
            <span className="transition-transform duration-300 group-hover:translate-x-1">
              →
            </span>
          </a>
          <Link
            href="#track-record"
            className="inline-flex items-center gap-3 border border-bone/25 px-5 py-3 text-[12px] text-bone/80 transition-colors hover:border-bone/60 hover:text-bone"
          >
            See the track record
          </Link>
        </div>
      </PageHeader>

      {/* ── Positioning ──────────────────────────────────────────────────── */}
      <section className="wrap py-16 md:py-20">
        <div className="grid gap-10 border-b border-bone/15 pb-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="text-[10px] uppercase tracking-[0.12em] text-bone/35">
              Who we are
            </p>
            <p className="mt-4 font-display text-[clamp(1.35rem,2.4vw,2rem)] leading-[1.1] tracking-[-0.035em] text-bone/90">
              {brand.intro}
            </p>
          </div>
          <div className="grid gap-8 md:col-span-7 md:grid-cols-2">
            <div>
              <p className="text-[10px] text-bone/35">Vision</p>
              <p className="mt-3 text-[13px] leading-relaxed text-bone/70">
                {brand.vision}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-bone/35">Mission</p>
              <p className="mt-3 text-[13px] leading-relaxed text-bone/70">
                {brand.mission}
              </p>
            </div>
            <div className="md:col-span-2">
              <p className="text-[10px] text-bone/35">Where it is going</p>
              <p className="mt-3 text-[13px] leading-relaxed text-bone/70">
                {brand.horizon}
              </p>
            </div>
          </div>
        </div>

        <ul className="mt-8 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((value) => (
            <li key={value.id} className="border-t border-bone/10 pt-3">
              <p className="text-[12px] text-bone">{value.name}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-bone/45">
                {value.summary}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* ── The four pillars ─────────────────────────────────────────────── */}
      <section className="border-y border-bone/10 bg-ink-2">
        <div className="wrap py-16 md:py-24">
          <SectionHeading
            eyebrow="What we do"
            title="Events. Content. Talent. Coverage."
            description="Each pillar runs on its own team and its own P&L, and they share one production desk. That is why a tournament we run ships with the broadcast package, the highlight cut, the roster announcement and the write-up already in it."
          />

          <div className="mt-14 space-y-16">
            {pillars.map((pillar) => {
              const lines = services.filter((line) => line.pillarId === pillar.id);

              return (
                <article
                  key={pillar.id}
                  id={pillar.id}
                  className="scroll-mt-28 grid gap-8 border-t border-bone/15 pt-8 lg:grid-cols-12"
                >
                  <div className="lg:col-span-4">
                    <span
                      aria-hidden
                      className="block font-display text-[3.5rem] leading-none tracking-[-0.06em] text-bone/15 tnum"
                    >
                      {pillar.index}
                    </span>
                    <h3 className="mt-3 font-display text-[1.6rem] leading-[1.05] tracking-[-0.035em] text-bone">
                      {pillar.name}
                    </h3>
                    <p className="mt-2 text-[12px] text-cobalt">{pillar.lead}</p>
                    <p className="mt-4 text-[13px] leading-relaxed text-bone/55">
                      {pillar.summary}
                    </p>
                  </div>

                  <div className="lg:col-span-4">
                    <p className="text-[10px] uppercase tracking-[0.1em] text-bone/35">
                      Capabilities
                    </p>
                    <ul className="mt-3 space-y-1.5">
                      {pillar.capabilities.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[12px] leading-snug text-bone/65"
                        >
                          <span className="mt-[7px] h-1 w-1 shrink-0 bg-cobalt" aria-hidden />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="lg:col-span-4">
                    <p className="text-[10px] uppercase tracking-[0.1em] text-bone/35">
                      Proof
                    </p>
                    <dl className="mt-3 space-y-3">
                      {pillar.proof.map((row) => (
                        <div
                          key={row.label}
                          className="border-b border-bone/10 pb-2 last:border-b-0"
                        >
                          <dt className="text-[10px] text-bone/35">{row.label}</dt>
                          <dd className="mt-0.5 font-display text-[13px] text-bone/85 tnum">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    {lines.length > 0 && (
                      <ul className="mt-4 flex flex-wrap gap-1.5">
                        {lines.map((line) => (
                          <li
                            key={line.id}
                            className="border border-bone/12 px-2 py-1 text-[10px] text-bone/45"
                          >
                            {line.name}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Capabilities & services ──────────────────────────────────────── */}
      <section className="wrap py-16 md:py-24">
        <SectionHeading
          eyebrow="Capabilities matrix"
          title="What you can actually brief us on"
          description="Ten service lines, each owned by a pillar, each with named deliverables. Pick a line and there is a written scope behind it."
          action={{ href: `mailto:${brand.email}?subject=Brief`, label: "Send a brief" }}
        />

        <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((line) => {
            const pillar = pillars.find((entry) => entry.id === line.pillarId);
            return (
              <Reveal key={line.id} className="border-t border-bone/15 pt-4">
                <p className="text-[10px] text-bone/30">
                  {pillar?.index} · {pillar?.name.split(" ")[0]}
                </p>
                <h3 className="mt-2 font-display text-[1.15rem] leading-tight tracking-[-0.02em] text-bone">
                  {line.name}
                </h3>
                <p className="mt-2 text-[12px] leading-relaxed text-bone/50">
                  {line.summary}
                </p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {line.deliverables.map((item) => (
                    <li
                      key={item}
                      className="border border-bone/10 px-2 py-0.5 text-[10px] text-bone/40"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ── Track record ─────────────────────────────────────────────────── */}
      <section
        id="track-record"
        className="scroll-mt-24 border-y border-bone/10 bg-ink-3/60"
      >
        <div className="wrap py-16 md:py-24">
          <SectionHeading
            eyebrow="Track record"
            title="Work we can show"
            description="Every entry below ran end to end in-house: format, production, edit and publication."
          />

          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {cases.map((entry) => {
              const pillar = pillars.find((item) => item.id === entry.pillarId);
              return (
                <article
                  key={entry.id}
                  className="flex flex-col border border-bone/10 bg-ink p-6"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[10px] text-bone/35">{entry.client}</span>
                    <span className="text-[10px] text-bone/30 tnum">{entry.year}</span>
                  </div>
                  <h3 className="mt-3 font-display text-[1.35rem] leading-tight tracking-[-0.03em] text-bone">
                    {entry.title}
                  </h3>
                  <p className="mt-1 text-[10px] text-cobalt">{pillar?.name}</p>
                  <p className="mt-3 text-[12px] leading-relaxed text-bone/55">
                    {entry.summary}
                  </p>

                  <dl className="mt-auto flex flex-wrap gap-x-6 gap-y-2 border-t border-bone/10 pt-4">
                    {entry.metrics.map((metric) => (
                      <div key={metric.label}>
                        <dt className="text-[9px] text-bone/30">{metric.label}</dt>
                        <dd className="font-display text-[13px] text-bone/85 tnum">
                          {metric.value}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {entry.tags.map((tag) => (
                      <li
                        key={tag}
                        className="border border-bone/10 px-2 py-0.5 text-[10px] text-bone/40"
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Roster ───────────────────────────────────────────────────────── */}
      <section className="wrap py-16 md:py-24">
        <SectionHeading
          eyebrow="Talent management"
          title="The creator & leadership roster"
          description="Five people, one production desk behind them. Representation covers partnerships, growth strategy and the edit that keeps a channel publishing."
          action={{
            href: `mailto:${brand.email}?subject=Roster%20inquiry`,
            label: "Roster inquiry",
          }}
        />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => (
            <CreatorCard key={creator.id} creator={creator} />
          ))}
        </div>
      </section>

      {/* ── VALORANT division ───────────────────────────────────────────── */}
      <section className="wrap py-16 md:py-20">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-bone/45">
              <span className="h-1.5 w-1.5 bg-cobalt" aria-hidden />
              Competitive esports
            </p>
            <h2 className="mt-3 font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.02] tracking-[-0.035em] text-bone">
              Avante Esports VALORANT
            </h2>
            <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-bone/70">
              Our VALORANT division plays the VCT 2027 Pacific Kickoff, ranked
              #{VALORANT_TEAM.rank} in Asia-Pacific with a {VALORANT_TEAM.rating}{" "}
              rating and a {VALORANT_TEAM.record.wins}–{VALORANT_TEAM.record.losses}{" "}
              record. The six-player roster and every recent result are read from the
              team&apos;s public VLR profile.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-[12px]">
              <Link
                href="/teams/avante-esports"
                className="border border-bone/20 px-3 py-1.5 text-bone/80 transition-colors hover:border-cobalt hover:text-bone"
              >
                Roster & results →
              </Link>
              <a
                href={VALORANT_TEAM.vlrUrl}
                target="_blank"
                rel="noreferrer"
                className="text-bone/65 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
              >
                VLR.gg profile
              </a>
            </div>
          </div>

          <div className="md:col-span-5 md:col-start-8">
            <ul className="grid gap-2 border-t border-bone/15">
              {VALORANT_ROSTER.map((player) => (
                <li
                  key={player.handle}
                  className="flex items-baseline justify-between gap-4 border-b border-bone/10 py-2.5 text-[13px]"
                >
                  <span className="flex min-w-0 items-baseline gap-3">
                    <span className="truncate text-bone">{player.handle}</span>
                    <span className="truncate text-[11px] text-bone/50">
                      {player.fullName ?? "Full name not published"}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-bone/45">{player.country}</span>                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Playing roster ──────────────────────────────────────────────── */}
      <section className="border-y border-bone/10 bg-ink-2">
        <div className="wrap py-16 md:py-20">
          <SectionHeading
            eyebrow="Roster"
            title="The people on the stage"
            description="The players representing Avante across our titles. Fixtures and results for each of them live on the matches desk."
          />

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {roster.map((player) => {
              const team = getTeam(player.teamId);
              return (
                <article
                  key={player.id}
                  className="relative overflow-hidden border border-bone/10 bg-ink p-5"
                >
                  <div className="flex items-start justify-between text-[10px] text-bone/40">
                    <span>{team?.name ?? "Avante"}</span>
                    <span className="flex items-center gap-1.5">
                      {player.country}
                      <CountryFlag country={player.country} name={player.country} />
                    </span>
                  </div>
                  <h3 className="mt-8 font-display text-[1.6rem] leading-none tracking-[-0.04em] text-bone">
                    {player.handle}
                  </h3>
                  <p className="mt-2 text-[11px] text-bone/45">
                    {player.role} · {player.fullName}
                  </p>
                  <p className="mt-4 border-t border-bone/10 pt-3 text-[10px] text-bone/30">
                    With Avante since {player.joined}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Process ──────────────────────────────────────────────────────── */}
      <section className="border-y border-bone/10 bg-ink-2">
        <div className="wrap py-16 md:py-20">
          <SectionHeading
            eyebrow="How we work"
            title="Four steps, no status meetings"
          />
          <ol className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {process.map((step, index) => (
              <li key={step.id} className="border-t border-bone/15 pt-4">
                <span className="text-[10px] text-bone/30 tnum">
                  0{index + 1}
                </span>
                <h3 className="mt-2 font-display text-[1.05rem] tracking-[-0.02em] text-bone">
                  {step.name}
                </h3>
                <p className="mt-2 text-[11px] leading-relaxed text-bone/50">
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Avante Engine ────────────────────────────────────────────────── */}
      <section
        id="engine"
        className="scroll-mt-24 border-t border-bone/10 bg-ink-2"
      >
        <div className="wrap py-16 md:py-20">
          <SectionHeading
            eyebrow="Under the hood"
            title="The Avante Engine"
            description="The engine is our own software, kept in a public repository: the data layer behind the live numbers, and the design tokens behind the interfaces. This site pins one exact commit of it, and four steps take a change from there to here."
          />

          <ol className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {ENGINE_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="relative border-t border-bone/15 pt-5"
              >
                <span
                  aria-hidden
                  className="absolute -top-[5px] left-0 h-[9px] w-[9px] bg-cobalt"
                />
                <span className="text-[10px] text-bone/30 tnum">
                  0{index + 1}
                </span>
                <h3 className="mt-2 font-display text-[1.05rem] leading-tight tracking-[-0.02em] text-bone">
                  {step.title}
                </h3>
                <p className="mt-2 text-[11px] leading-relaxed text-bone/50">
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-col gap-5 border-t border-bone/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] leading-relaxed text-bone/55">
              This build is pinned to{" "}
              <a
                href={enginePin.commit}
                target="_blank"
                rel="noreferrer"
                className="text-bone/85 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
              >
                <span className="tnum">{enginePin.short}</span>
              </a>{" "}
              on{" "}
              <span className="text-bone/75">{enginePin.repository}</span>.
            </p>
            <a
              href={`https://github.com/${enginePin.repository}`}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex shrink-0 items-center gap-3 border border-bone/20 px-4 py-2.5 text-[12px] text-bone/80 transition-colors hover:border-cobalt hover:text-bone"
            >
              Read the source on GitHub
              <span
                aria-hidden
                className="transition-transform duration-300 group-hover:translate-x-1"
              >
                →
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* ── Inquiry ──────────────────────────────────────────────────────── */}
      <section id="work-with-us" className="scroll-mt-24">
        <div className="wrap py-16 md:py-24">
          <SectionHeading
            eyebrow="Work with Avante"
            title="Tell us what you are building"
            description="Three routes in, one inbox. Send the shape of the thing — a date, a budget band, a channel — and you get an answer that says yes, no, or what it would take."
          />

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {routes.map((route) => (
              <article
                key={route.id}
                className="flex flex-col border border-bone/10 bg-ink-2 p-6"
              >
                <h3 className="font-display text-[1.2rem] leading-tight tracking-[-0.02em] text-bone">
                  {route.name}
                </h3>
                <p className="mt-2 text-[12px] leading-relaxed text-bone/55">
                  {route.detail}
                </p>
                <a
                  href={`mailto:${route.email}?subject=${encodeURIComponent(route.name)}`}
                  className="mt-auto inline-flex items-center gap-2 border-t border-bone/10 pt-4 text-[11px] text-bone/70 transition-colors hover:text-bone"
                >
                  {route.email}
                  <span aria-hidden>→</span>
                </a>
              </article>
            ))}
          </div>

          <div className="mt-10 border border-bone/15 bg-ink-2 p-5">
            <h3 className="text-[10px] uppercase tracking-[0.12em] text-bone/35">
              Support & enquiries
            </h3>
            <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-bone/55">
              For anything about this site or the organisation — help with Google
              or Apple sign-in, a correction, a partnership — email{" "}
              <a
                href={`mailto:${brand.email}`}
                className="text-bone/80 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
              >
                {brand.email}
              </a>{" "}
              or open a ticket in the{" "}
              <a
                href={DISCORD_INVITE}
                className="text-bone/80 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
              >
                Avante Esports Discord
              </a>
              . Both reach the desk directly.
            </p>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-bone/15 pt-6">
            <p className="max-w-xl font-display text-[clamp(1.1rem,1.8vw,1.5rem)] leading-[1.15] tracking-[-0.03em] text-bone/85">
              {brand.belief}
            </p>
            <a
              href={`mailto:${brand.email}?subject=Work%20with%20Avante`}
              className="shrink-0 border-b border-bone/30 pb-1 text-[12px] text-bone/80 transition-colors hover:border-cobalt hover:text-bone"
            >
              {brand.email}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
