"use client";
import { useState } from "react";
import Link from "next/link";
import { formatRelAge } from "@avante/feed";
import { RequireData } from "@/components/require-data";
import { CreditLine } from "@/components/credit-line";
import { formatKickoff } from "@/lib/format";
import type { BoardMatch } from "@/lib/esports/types";
import type { FeedItem } from "@/lib/esports/wire";
import type { Article } from "@/lib/types";

const label = "text-[12px] font-normal text-bone/40";
const toggle = (active: boolean) =>
  `h-[26px] rounded-md px-[10px] text-[12px] transition-colors ${active ? "font-medium text-bone" : "text-bone/50 hover:text-bone/80"}`;

function MatchRows({ matches }: { matches: BoardMatch[] }) {
  return (
    <ul>
      {matches.map((m) => (
        <li key={m.id}>
          <Link href={`/matches/${encodeURIComponent(m.id)}`} className="group grid grid-cols-[110px_auto_1fr_auto] items-center gap-3 border-b border-bone/10 py-2 text-[12px] hover:bg-bone/[0.03]">
            <span className="tnum text-bone/50">{formatKickoff(m.startsAt)}</span>
            <span className="tnum text-bone/40">BO{m.bestOf} · {m.tournament}</span>
            <span className="flex items-center gap-2">
              <span className="font-medium text-bone">{m.home.short ?? m.home.name}</span>
              <span className="tnum text-bone/70">{m.home.score ?? "–"}</span>
              <span className="text-bone/30">–</span>
              <span className="tnum text-bone/70">{m.away.score ?? "–"}</span>
              <span className="font-medium text-bone">{m.away.short ?? m.away.name}</span>
            </span>
            <span className="text-bone/30 transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function HubHome({
  schedule, results, deskLead, deskRest, wireLatest, wireLeaks, wireInterviews, wireFeatures,
  leagues, topTeams, statusLines, live, fetchedAt,
}: {
  schedule: BoardMatch[]; results: BoardMatch[];
  deskLead?: Article; deskRest: Article[];
  wireLatest: FeedItem[]; wireLeaks: FeedItem[]; wireInterviews: FeedItem[]; wireFeatures: FeedItem[];
  leagues: { name: string; detail: string; href: string; sourceUrl: string; fetchedAt: string }[];
  topTeams: { name: string; detail: string; sourceUrl: string; fetchedAt: string }[];
  statusLines: string[]; live: BoardMatch[]; fetchedAt: string;
}) {
  const [tab, setTab] = useState<"schedule" | "results">("schedule");
  const shown = (tab === "schedule" ? schedule : results).map((m) => ({
    ...m,
    source: m.source,
    sourceUrl: m.stream ?? "https://avanteesports.vercel.app/matches",
    fetchedAt,
  }));
  const anyExternal = schedule.length || results.length || wireLatest.length || live.length;

  const wireRow = (n: FeedItem) => (
    <li key={n.id}>
      <a href={n.sourceUrl} target="_blank" rel="noreferrer" className="group flex items-baseline justify-between gap-4 border-b border-bone/10 py-2.5">
        <span className="text-[13px] leading-snug text-bone/85 group-hover:underline group-hover:underline-offset-4">{n.title}</span>
        <span className="shrink-0 text-[11px] text-bone/40 tnum">{formatRelAge(n.publishedAt)}</span>
      </a>
    </li>
  );
  const rail = (title: string, items: FeedItem[], href: string) => (
    <RequireData items={items} kind="news">
      <section className="wrap py-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className={label}>{title}</h2>
          <Link href={href} className="text-[11px] text-bone/45 hover:text-bone">View all →</Link>
        </div>
        <ul className="grid gap-x-10 md:grid-cols-2">
          {items.slice(0, 6).map(wireRow)}
        </ul>
        {items[0] && <CreditLine source={items[0].source} publishedAt={items[0].publishedAt} fetchedAt={items[0].fetchedAt} />}
      </section>
    </RequireData>
  );

  return (
    <>
      <RequireData items={live.map((m) => ({ sourceUrl: m.stream ?? "https://avanteesports.vercel.app/matches", fetchedAt }))} kind="liveMatch">
        <section className="wrap py-6">
          <h2 className={`${label} flex items-center gap-2`}>
            <span className="live-pulse h-1.5 w-1.5 rounded-full bg-live" aria-hidden /> Live now
          </h2>
          <div className="mt-3"><MatchRows matches={live} /></div>
        </section>
      </RequireData>

      {(schedule.length > 0 || results.length > 0) && (
        <section className="wrap py-8">
          <div className="mb-2 flex items-center justify-between">
            <h2 className={label}>Matches</h2>
            <div role="tablist" aria-label="Matches" className="flex gap-1">
              <button role="tab" aria-selected={tab === "schedule"} onClick={() => setTab("schedule")} className={toggle(tab === "schedule")}>Schedule</button>
              <button role="tab" aria-selected={tab === "results"} onClick={() => setTab("results")} className={toggle(tab === "results")}>Results</button>
            </div>
          </div>
          <RequireData items={shown} kind="matches">
            <MatchRows matches={shown.slice(0, 8)} />
            {shown[0] && <CreditLine source={shown[0].source} fetchedAt={fetchedAt} />}
          </RequireData>
          {shown.length === 0 && (
            <p className="py-2 text-[12px] text-bone/45">
              {tab === "schedule" ? "No upcoming fixtures right now." : "No recent results right now."}
            </p>
          )}
        </section>
      )}

      {deskLead && (
        <section className="wrap py-8">
          <h2 className={`${label} mb-4`}>Latest News</h2>
          <article className="group grid gap-6 md:grid-cols-2 md:items-center">
            {deskLead.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={deskLead.image} alt={deskLead.imageAlt ?? ""} className="aspect-[16/10] w-full bg-ink-3 object-cover" />
            )}
            <div>
              <h3 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] leading-[1.05] tracking-[-0.03em]">
                <Link href={`/news/${deskLead.slug}`} className="group-hover:underline group-hover:underline-offset-[6px]">{deskLead.title}</Link>
              </h3>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone/60">{deskLead.dek}</p>
              <p className="mt-4 text-[11px] text-bone/40">{deskLead.author.name} · {formatRelAge(deskLead.publishedAt)}</p>
            </div>
          </article>
        </section>
      )}

      <RequireData items={leagues} kind="tournaments">
        <section className="wrap py-8">
          <h2 className={`${label} mb-3`}>Leagues</h2>
          <div className="hide-scrollbar flex gap-2 overflow-x-auto pb-1">
            {leagues.map((l) => (
              <Link key={l.name} href={l.href} className="shrink-0 border border-bone/15 px-3 py-1.5 text-[12px] text-bone/80 transition-colors hover:border-bone/40 hover:text-bone">
                <span className="font-medium">{l.name}</span> <span className="text-bone/45">{l.detail}</span>
              </Link>
            ))}
          </div>
        </section>
      </RequireData>

      <RequireData items={topTeams} kind="tournaments">
        <section className="wrap py-8">
          <h2 className={`${label} mb-3`}>Top performance</h2>
          <ul>
            {topTeams.map((t) => (
              <li key={t.name} className="flex items-baseline gap-3 border-b border-bone/10 py-2.5 text-[13px]">
                <span className="font-medium text-bone">{t.name}</span>
                <span className="text-bone/50">{t.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      </RequireData>

      <RequireData items={wireLatest} kind="news">
        <section className="wrap py-8">
          <h2 className={`${label} mb-2`}>Recent Articles</h2>
          <ul>{wireLatest.slice(0, 5).map(wireRow)}</ul>
          {wireLatest[0] && <CreditLine source={wireLatest[0].source} publishedAt={wireLatest[0].publishedAt} fetchedAt={wireLatest[0].fetchedAt} />}
        </section>
      </RequireData>

      {rail("Leaks", wireLeaks, "/news?category=leaks")}
      {rail("Featured articles", wireFeatures, "/news?category=features")}
      {rail("Interviews", wireInterviews, "/news?category=interviews")}

      <RequireData items={wireLatest} kind="news">
        <section className="wrap py-8">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className={label}>Explore all articles</h2>
            <Link href="/news" className="text-[11px] text-bone/45 hover:text-bone">View all →</Link>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {wireLatest.slice(0, 9).map(wireRow)}
          </ul>
        </section>
      </RequireData>

      {deskRest.length > 0 && (
        <section className="wrap py-8">
          <h2 className={`${label} mb-2`}>From the Avante desk</h2>
          <ul>
            {deskRest.slice(0, 5).map((a) => (
              <li key={a.id}>
                <Link href={`/news/${a.slug}`} className="group flex items-baseline justify-between gap-4 border-b border-bone/10 py-2.5">
                  <span className="text-[13px] text-bone/85 group-hover:underline group-hover:underline-offset-4">{a.title}</span>
                  <span className="text-[11px] text-bone/40 tnum">{formatRelAge(a.publishedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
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
