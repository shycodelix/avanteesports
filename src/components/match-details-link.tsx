import Link from "next/link";

import { matchPath } from "@/lib/match-display";

export function MatchDetailsLink({ id, home, away }: { id: string; home: string; away: string }) {
  return (
    <Link
      prefetch={false}
      href={matchPath(id)}
      aria-label={`Match details: ${home} vs ${away}`}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 text-[12px] text-bone/70 underline-offset-4 transition-colors hover:text-bone hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt active:text-cobalt"
    >
      Match details <span aria-hidden>→</span>
    </Link>
  );
}
