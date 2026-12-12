import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { CreditLine } from "@/components/credit-line";
import { getLiveBoard } from "@/lib/content";
import { formatKickoff } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `Match ${decodeURIComponent(id)}`, robots: { index: false, follow: true } };
}

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wanted = decodeURIComponent(id);
  const board = await getLiveBoard();
  const match = [...board.live, ...board.upcoming, ...board.results].find((m) => m.id === wanted);
  if (!match) notFound();

  return (
    <>
      <PageHeader
        label={match.tournament}
        title={`${match.home.name ?? match.home.short} vs ${match.away.name ?? match.away.short}`}
        description={`${match.stage} · BO${match.bestOf} · ${formatKickoff(match.startsAt)}`}
      />
      <div className="wrap py-10">
        <div className="grid max-w-2xl gap-3">
          {[
            { side: match.home, won: (match.home.score ?? -1) > (match.away.score ?? -2) },
            { side: match.away, won: (match.away.score ?? -1) > (match.home.score ?? -2) },
          ].map(({ side, won }) => (
            <div key={side.teamId} className="flex items-center justify-between border-b border-bone/10 py-3">
              <Link href={`/teams/${side.teamId}`} className={`text-[15px] hover:underline hover:underline-offset-4 ${won && match.status === "completed" ? "text-bone" : "text-bone/75"}`}>
                {side.name ?? side.short ?? side.teamId}
              </Link>
              <span className="font-display text-2xl tnum">{side.score ?? "–"}</span>
            </div>
          ))}
        </div>
        {match.maps && match.maps.length > 0 && (
          <ul className="mt-8 max-w-2xl">
            {match.maps.map((map) => (
              <li key={map.name} className="flex justify-between border-b border-bone/10 py-2 text-[13px] text-bone/70">
                <span>{map.name}</span>
                <span className="tnum">{map.scoreA} – {map.scoreB}</span>
              </li>
            ))}
          </ul>
        )}
        {match.stream && (
          <p className="mt-6 text-[12px]">
            <a href={match.stream} target="_blank" rel="noreferrer" className="text-bone/70 underline decoration-bone/25 underline-offset-4 hover:text-bone">Watch / source →</a>
          </p>
        )}
        <CreditLine source={match.source} fetchedAt={match.startsAt} />
        <p className="mt-8 text-[11px] text-bone/35">
          <Link href="/matches" className="hover:text-bone">← All matches</Link>
        </p>
      </div>
    </>
  );
}
