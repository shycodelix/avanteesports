"use client";
import { useState } from "react";
import Link from "next/link";
import { formatRelAge } from "@avante/feed";
import { RequireData } from "@/components/require-data";
import { CreditLine } from "@/components/credit-line";
import { Pubmat } from "@/components/pubmat";
import { Reveal } from "@/components/reveal";
import { TeamBadge } from "@/components/team-badge";
import { formatDate, formatDayMonth, formatKickoff, formatTime } from "@/lib/format";
import { getTeamOrFallback } from "@/lib/content";
import { boardRows } from "@/lib/esports/board-rows";
import type { BoardMatch } from "@/lib/esports/types";
import type { FeedItem } from "@/lib/esports/wire";
import type { Article, Tournament } from "@/lib/types";

const label = "text-[12px] font-normal uppercase tracking-[0.3px] text-bone/40";
const toggle = (active: boolean) =>
  `inline-flex h-11 items-center rounded-md px-[14px] text-[12px] transition-colors duration-150 ${active ? "font-medium text-bone" : "text-bone/50 hover:text-bone/80"}`;

function teamFor(m: BoardMatch, side: "home" | "away") {
  const entry = m[side];
  return getTeamOrFallback(entry.teamId, entry.name, entry.short, entry.logoUrl);
}

/** PandaScore tournament names arrive as slugs (`cs-go-united21-…`); the same
 *  words, readable. `short` carries the slug there, so it is never the title.
 *  When the name is only a stage word ("Playoffs"), the league it belongs to
 *  is named by `leagueId` — shown prettified, minus its `ps-league-` prefix. */
function prettifySlug(value: string): string {
  return value
    .split("-")
    .filter(Boolean)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

const STAGE_WORDS = new Set(["playoffs", "group", "play-in", "regular-season", "knockout", "quarterfinals", "semifinals", "final"]);

function leagueTitle(league: Tournament): string {
  if (!STAGE_WORDS.has(league.name.trim().toLowerCase())) return prettifySlug(league.name);
  return prettifySlug(league.leagueId.replace(/^ps-league-/, ""));
}

function MatchCardRow({ m }: { m: BoardMatch }) {
  const home = teamFor(m, "home");
  const away = teamFor(m, "away");
  // Providers send 0 for an unplayed match; only a live/completed match has a score.
  const played = m.status !== "upcoming";
  return (
    <li>
      <Link
        href={`/matches/${encodeURIComponent(m.id)}`}
        className="group grid gap-1.5 border-b border-bone/10 px-3 py-3 transition-colors duration-150 hover:bg-bone/[0.04]"
      >
        <span className="flex items-center justify-between gap-3 text-[11px] text-bone/40">
          <span className="tnum">
            {formatDayMonth(m.startsAt)} · {formatTime(m.startsAt)}
          </span>
          <span className="flex items-center gap-2">
            <span className="uppercase tracking-[0.5px]">BO{m.bestOf}</span>
            <span className="max-w-[9rem] truncate text-bone/35">{m.tournament}</span>
          </span>
        </span>
        <span className="flex items-center gap-2 py-0.5">
          <TeamBadge team={home} size="sm" />
          <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-bone">{home.short ?? home.name}</span>
          <span className="tnum text-[12px] text-bone/60">{played ? (m.home.score ?? "–") : "–"}</span>
        </span>
        <span className="flex items-center gap-2 py-0.5">
          <TeamBadge team={away} size="sm" />
          <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-bone">{away.short ?? away.name}</span>
          <span className="tnum text-[12px] text-bone/60">{played ? (m.away.score ?? "–") : "–"}</span>
        </span>
      </Link>
    </li>
  );
}

function MatchRows({ matches }: { matches: BoardMatch[] }) {
  return (
    <ul>
      {matches.map((m) => (
        <MatchCardRow key={m.id} m={m} />
      ))}
    </ul>
  );
}

function RailHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="mb-2 px-1">
      <h2 className="font-display text-[36px] font-normal uppercase leading-none text-bone">{title}</h2>
      <Link
        href={href}
        className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-bone/55 transition-colors duration-150 hover:text-bone"
      >
        VIEW ALL <span aria-hidden>→</span>
      </Link>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-[22px] items-center rounded bg-bone/[0.06] px-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-bone/55">
      {children}
    </span>
  );
}

function WireCard({ item }: { item: FeedItem }) {
  return (
    <article className="group">
      <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl">
        {item.imageUrl ? (
          <Pubmat
            src={item.imageUrl}
            alt={item.title}
            ratio="16/10"
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
            fetchPriority="low"
            frameClassName="border-0 transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex aspect-[16/10] items-end bg-ink-3 p-4">
            <span className="text-[11px] uppercase tracking-[0.08em] text-bone/40">{item.source}</span>
          </div>
        )}
      </a>
      <CreditLine source={item.source} fetchedAt={item.fetchedAt} />
      <h3 className="mt-2 line-clamp-2 text-[15px] font-medium leading-[1.375] text-bone">
        <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="transition-colors group-hover:text-bone/80">
          {item.title}
        </a>
      </h3>
      {item.summary && <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-bone/50">{item.summary}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Chip>{item.category}</Chip>
      </div>
      <p className="mt-2 text-[11px] text-bone/40 tnum">
        {formatRelAge(item.publishedAt)}
      </p>
    </article>
  );
}

function WireLead({ item }: { item: FeedItem }) {
  return (
    <article className="group grid items-center gap-6 border-b border-bone/10 py-5 md:grid-cols-[420px_1fr] md:gap-6">
      <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl">
        {item.imageUrl ? (
          <Pubmat
            src={item.imageUrl}
            alt={item.title}
            ratio="16/10"
            sizes="(min-width: 768px) 420px, 100vw"
            frameClassName="border-0 transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex aspect-[16/10] items-end bg-ink-3 p-4">
            <span className="text-[11px] uppercase tracking-[0.08em] text-bone/40">{item.source}</span>
          </div>
        )}
      </a>
      <div className="min-w-0">
        <h3 className="line-clamp-3 font-display text-[30px] font-normal uppercase leading-[1.05] tracking-[-0.02em] text-bone lg:text-[36px]">
          <a href={item.sourceUrl} target="_blank" rel="noreferrer">
            {item.title}
          </a>
        </h3>
        {item.summary && (
          <p className="mt-3 line-clamp-3 max-w-xl text-[13px] leading-[1.625] text-bone/55">{item.summary}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Chip>{item.category}</Chip>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-bone/40 tnum">
          <span className="uppercase">{item.source}</span>
          <span>{formatDate(item.publishedAt)}</span>
          <span>{formatRelAge(item.publishedAt)}</span>
        </p>
      </div>
    </article>
  );
}

function TaggedRail({ title, items, href }: { title: string; items: FeedItem[]; href: string }) {
  if (items.length === 0) return null;
  const [lead, ...rest] = items;
  return (
    <RequireData items={items} kind="news">
      <section className="wrap py-10">
        <Reveal>
          <RailHeader title={title} href={href} />
          <WireLead item={lead} />
          {rest.length > 0 && (
            <>
              <ul className="hidden gap-6 pt-5 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                {rest.slice(0, 6).map((item) => (
                  <li key={item.id}>
                    <WireCard item={item} />
                  </li>
                ))}
              </ul>
              <ul className="sm:hidden">
                {rest.slice(0, 6).map((item) => (
                  <li key={item.id} className="border-b border-bone/10">
                    <WireCard item={item} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Reveal>
      </section>
    </RequireData>
  );
}

export function HubHome({
  schedule, results, deskLead, deskRest, wireLatest, wireLeaks, wireInterviews, wireFeatures,
  leagues, topTeams, statusLines, live, fetchedAt, transfers,
}: {
  schedule: BoardMatch[]; results: BoardMatch[];
  deskLead?: Article; deskRest: Article[];
  wireLatest: FeedItem[]; wireLeaks: FeedItem[]; wireInterviews: FeedItem[]; wireFeatures: FeedItem[];
  leagues: Tournament[];
  topTeams: { name: string; detail: string; sourceUrl: string; fetchedAt: string }[];
  statusLines: string[]; live: BoardMatch[]; fetchedAt: string;
  transfers: { playerHandle: string; relAge: string; fromTeam: string; toTeam: string; href: string }[];
}) {
  const [tab, setTab] = useState<"schedule" | "results">("schedule");
  const shown = boardRows(tab === "schedule" ? schedule : results, fetchedAt);
  const anyExternal = schedule.length || results.length || wireLatest.length || live.length;
  const trending = wireLatest.slice(0, 5);
  const recent = wireLatest.slice(0, 10);

  const numberRow = (n: FeedItem, i: number) => (
    <li key={n.id} className="border-b border-bone/10">
      <a
        href={n.sourceUrl}
        target="_blank"
        rel="noreferrer"
        className="group flex min-h-[68px] items-center gap-3 overflow-hidden px-3 py-2"
      >
        <span className="w-4 shrink-0 text-center text-[18px] font-bold tabular-nums text-bone">{i + 1}</span>
        {n.imageUrl && (
          <span className="relative hidden w-[70px] shrink-0 overflow-hidden rounded-md min-[420px]:block">
            <Pubmat
              src={n.imageUrl}
              alt=""
              ratio="16/10"
              sizes="70px"
              fetchPriority="low"
              frameClassName="border-0 transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[14px] leading-[1.25] text-bone group-hover:underline group-hover:underline-offset-4">
            {n.title}
          </span>
          <span className="mt-1 flex items-center gap-2 text-[11px] text-bone/40 tnum">
            <Chip>{n.category}</Chip>
            <span>{formatRelAge(n.publishedAt)}</span>
          </span>
        </span>
      </a>
    </li>
  );

  return (
    <>
      {/* Matches panel — above the fold. */}
      {(schedule.length > 0 || results.length > 0) && (
        <section className="wrap pt-6 pb-8" aria-label="Matches">
          <Reveal>
            <div className="overflow-hidden rounded-xl border border-bone/10 bg-ink-2">
              <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-bone/10 px-3">
                <h2 className={label}>Matches</h2>
                <div role="tablist" aria-label="Matches" className="flex items-center gap-0.5 rounded-lg bg-bone/[0.045] p-0.5">
                  <button type="button" role="tab" aria-selected={tab === "schedule"} onClick={() => setTab("schedule")} className={toggle(tab === "schedule")}>Schedule</button>
                  <button type="button" role="tab" aria-selected={tab === "results"} onClick={() => setTab("results")} className={toggle(tab === "results")}>Results</button>
                </div>
              </div>
              <RequireData items={shown} kind="matches">
                <div className="max-h-[540px] overflow-y-auto">
                  <MatchRows matches={shown.slice(0, 9)} />
                </div>
                {shown[0] && <CreditLine source={shown[0].source} fetchedAt={fetchedAt} />}
              </RequireData>
              {shown.length === 0 && (
                <p className="px-3 py-4 text-[12px] text-bone/45">
                  {tab === "schedule" ? "No upcoming fixtures right now." : "No recent results right now."}
                </p>
              )}
            </div>
          </Reveal>
        </section>
      )}

      <RequireData items={live.map((m) => ({ sourceUrl: m.stream ?? "https://avanteesports.vercel.app/matches", fetchedAt }))} kind="liveMatch">
        <section className="wrap py-4" aria-label="Live now">
          <h2 className={`${label} flex items-center gap-2`}>
            <span className="live-pulse h-1.5 w-1.5 rounded-full bg-live" aria-hidden /> Live now
          </h2>
          <div className="mt-3 overflow-hidden rounded-xl border border-bone/10 bg-ink-2">
            <MatchRows matches={live} />
          </div>
        </section>
      </RequireData>

      {/* Latest news lead. No view count exists in our data, so none is shown. */}
      {deskLead && (
        <section className="wrap py-8" aria-label="Latest news">
          <Reveal>
            <div className="mb-3 flex items-baseline justify-between gap-4 px-1">
              <h2 className={label}>Latest News</h2>
              <Link href="/news" className="inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-medium text-bone/55 transition-colors duration-150 hover:text-bone">
                VIEW ALL <span aria-hidden>→</span>
              </Link>
            </div>
            <article className="group grid overflow-hidden rounded-xl border border-bone/10 bg-ink-2 md:grid-cols-[380px_1fr]">
              <Link href={`/news/${deskLead.slug}`} className="relative block overflow-hidden bg-ink-3">
                {deskLead.image ? (
                  <Pubmat
                    src={deskLead.image}
                    alt={deskLead.imageAlt ?? ""}
                    ratio="15/17"
                    sizes="(min-width: 768px) 380px, 100vw"
                    frameClassName="border-0 transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex aspect-[15/17] items-end bg-ink-3 p-6">
                    <span className="text-[11px] uppercase tracking-[0.08em] text-bone/40">{deskLead.category}</span>
                  </div>
                )}
              </Link>
              <div className="flex min-w-0 flex-col justify-center gap-3 p-5 md:p-8">
                <h3 className="font-display text-[24px] font-medium uppercase leading-[1.05] tracking-[0.024em] text-bone md:text-[32px]">
                  <Link href={`/news/${deskLead.slug}`} className="transition-colors duration-150 group-hover:text-bone/80">
                    {deskLead.title}
                  </Link>
                </h3>
                {deskLead.dek && (
                  <p className="line-clamp-3 max-w-xl text-[13px] leading-[1.625] text-bone/55">{deskLead.dek}</p>
                )}
                <p className="text-[11px] text-bone/40 tnum">
                  {deskLead.author.name} · {formatRelAge(deskLead.publishedAt)}
                </p>
              </div>
            </article>
            {deskLead.photoCredit && <CreditLine source={deskLead.photoCredit} publishedAt={deskLead.publishedAt} />}
          </Reveal>
        </section>
      )}

      {/* Recent transfers — only when a verified feed supplies rows. */}
      {transfers.length > 0 && (
        <section className="wrap py-8" aria-label="Recent transfers">
          <Reveal>
            <h2 className={`${label} mb-2 px-1`}>Recent transfers</h2>
            <ul>
              {transfers.slice(0, 5).map((t) => (
                <li key={`${t.playerHandle}-${t.href}`} className="border-t border-bone/10 first:border-t-0">
                  <Link href={t.href} className="grid gap-1 px-3 py-2 transition-colors duration-150 hover:bg-bone/[0.04]">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-[14px] font-medium text-bone">{t.playerHandle}</span>
                      <span className="text-[12px] text-bone/40 tnum">{t.relAge}</span>
                    </span>
                    <span className="truncate text-[13px] text-bone/55">
                      {t.fromTeam} <span aria-hidden>→</span> {t.toTeam}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/transfers" className="mt-2 inline-flex min-h-[44px] items-center px-3 text-[14px] text-bone/70 transition-colors hover:text-bone">
              Transfers Hub →
            </Link>
          </Reveal>
        </section>
      )}

      {/* Leagues — real tournaments only. */}
      {leagues.length > 0 && (
        <section className="wrap py-8" aria-label="Leagues">
          <Reveal>
            <h2 className={`${label} mb-3 px-1`}>Leagues</h2>
            <ul className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {leagues.slice(0, 9).map((league) => (
                <li key={league.id} className="min-w-0">
                  <Link
                    href="/leagues"
                    className="flex min-h-[64px] min-w-0 items-center gap-3 rounded-lg border border-bone/10 bg-ink-2 px-3 py-2.5 transition-colors duration-150 hover:bg-bone/[0.04]"
                  >
                    <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded bg-bone/[0.06] text-[9px] font-bold text-bone/60" aria-hidden>
                      {leagueTitle(league).split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-bone">{leagueTitle(league)}</span>
                      <span className="block truncate text-[12px] text-bone/45">
                        {league.stage ?? (STAGE_WORDS.has(league.name.trim().toLowerCase()) ? prettifySlug(league.name) : league.status)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      )}

      {/* Top performance — real records only; no rating or K/D/A is supplied by our feeds. */}
      {topTeams.length > 0 && (
        <section className="wrap py-8" aria-label="Top performance">
          <Reveal>
            <h2 className={`${label} mb-3 px-1`}>Top performance</h2>
            <ul>
              {topTeams.slice(0, 5).map((t) => (
                <li key={t.name} className="border-b border-bone/10">
                  <span className="flex min-h-[44px] items-center justify-between gap-3 px-1 py-2.5">
                    <span className="text-[14px] font-medium text-bone">{t.name}</span>
                    <span className="text-[13px] text-bone/50 tnum">{t.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      )}

      {/* Trending + Recent, side by side on desktop. No view counts exist in our data. */}
      {(trending.length > 0 || recent.length > 0) && (
        <section className="wrap py-8" aria-label="Trending and recent articles">
          <Reveal>
            <div className="overflow-hidden rounded-xl border border-bone/10 bg-ink-2 md:grid md:grid-cols-2">
              {trending.length > 0 && (
                <div className="border-b border-bone/10 md:border-b-0 md:border-r">
                  <h2 className={`${label} border-b border-bone/10 px-3 py-3`}>
                    Trending Articles
                  </h2>
                  <ol>{trending.map(numberRow)}</ol>
                  <Link href="/news" className="flex min-h-[44px] items-center justify-center border-t border-bone/10 text-[12px] text-bone/55 transition-colors hover:text-bone">
                    More trending
                  </Link>
                </div>
              )}
              {recent.length > 0 && (
                <div>
                  <h2 className={`${label} border-b border-bone/10 px-3 py-3`}>Recent Articles</h2>
                  <ol>
                    {recent.slice(0, 10).map((n) => (
                      <li key={n.id} className="border-b border-bone/10">
                        <a href={n.sourceUrl} target="_blank" rel="noreferrer" className="group flex min-h-[68px] items-center gap-3 overflow-hidden px-3 py-2">
                          {n.imageUrl && (
                            <span className="relative hidden w-[70px] shrink-0 overflow-hidden rounded-md min-[420px]:block">
                              <Pubmat src={n.imageUrl} alt="" ratio="16/10" sizes="70px" fetchPriority="low" frameClassName="border-0 transition-transform duration-500 group-hover:scale-[1.03]" />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 text-[14px] leading-[1.25] text-bone group-hover:underline group-hover:underline-offset-4">{n.title}</span>
                            <span className="mt-1 flex items-center gap-2 text-[11px] text-bone/40 tnum">
                              <Chip>{n.category}</Chip>
                              <span>{formatRelAge(n.publishedAt)}</span>
                            </span>
                          </span>
                        </a>
                      </li>
                    ))}
                  </ol>
                  <Link href="/news" className="flex min-h-[44px] items-center justify-center border-t border-bone/10 text-[12px] text-bone/55 transition-colors hover:text-bone">
                    More recent
                  </Link>
                </div>
              )}
            </div>
          </Reveal>
        </section>
      )}

      <TaggedRail title="Leaks" items={wireLeaks} href="/news?category=leaks" />
      <TaggedRail title="Featured Articles" items={wireFeatures} href="/news?category=features" />
      <TaggedRail title="Interviews" items={wireInterviews} href="/news?category=interviews" />
      <TaggedRail title="Explore All Articles" items={wireLatest} href="/news" />

      {deskRest.length > 0 && (
        <section className="wrap py-8" aria-label="From the Avante desk">
          <Reveal>
            <h2 className={`${label} mb-2 px-1`}>From the Avante desk</h2>
            <ul>
              {deskRest.slice(0, 5).map((a) => (
                <li key={a.id} className="border-b border-bone/10">
                  <Link href={`/news/${a.slug}`} className="group flex min-h-[44px] items-center justify-between gap-4 px-1 py-2.5">
                    <span className="text-[13px] text-bone/85 group-hover:underline group-hover:underline-offset-4">{a.title}</span>
                    <span className="shrink-0 text-[11px] text-bone/40 tnum">{formatRelAge(a.publishedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      )}

      {!anyExternal && deskRest.length === 0 && (
        <section className="wrap py-16">
          <p className="text-[13px] text-bone/60">No data right now.</p>
          {statusLines.map((s) => (
            <p key={s} className="mt-1 text-[11px] text-bone/35">{s}</p>
          ))}
        </section>
      )}
    </>
  );
}
