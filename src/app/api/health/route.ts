import { NextResponse, type NextRequest } from "next/server";

import { authMethods, missingProviderConfig, sessionSecretSource } from "@/lib/auth/config";
import { accountStoreHealth } from "@/lib/auth/store";
import { enginePin } from "@/lib/engine-pin";
import { getLiveBoard } from "@/lib/content";
import { cacheShared, cacheSnapshot, cacheWarmerAt } from "@/lib/esports/cache";
import { esportsConfig } from "@/lib/esports/config";
import { revalidateAuthorised, revalidateConfigured } from "@/lib/revalidate";
import { wordpressEnabled } from "@/lib/wordpress/config";

/**
 * `GET /api/health` — what the data layer is doing right now, and what is not
 * switched on yet.
 *
 * Names the providers that answered and says why the ones that did not failed.
 * The public response carries the board summary only: deployment setup and the
 * per-entry cache snapshot are returned to a caller holding the revalidation
 * secret, and are never cached.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Deployment detail — which credentials exist, where profiles are stored, how
  // many there are — is for an operator, not for anyone who reads a URL. The
  // public summary keeps the provider state a reader-facing status page needs.
  const operator = revalidateAuthorised(request.headers, request.nextUrl.searchParams);

  const board = await getLiveBoard();
  const store = operator ? await accountStoreHealth() : undefined;

  const setup = operator && store ? {
    competition: {
      live: esportsConfig.live,
      pandascore: esportsConfig.pandascore.token ? "configured" : "missing",
      pandascoreTokenSource: process.env.PANDASCORE_TOKEN?.trim()
        ? "PANDASCORE_TOKEN"
        : process.env.PandaScore?.trim()
          ? "PandaScore"
          : null,
      liquipedia: esportsConfig.liquipedia.key ? "configured" : "missing",
      vlr: esportsConfig.vlr.baseUrl ? "configured" : "missing",
    },
    accounts: {
      methods: authMethods(),
      secret: sessionSecretSource(),
      missing: {
        google: missingProviderConfig("google"),
        apple: missingProviderConfig("apple"),
      },
      store: { backend: store.backend, persistent: store.persistent, profiles: store.users },
    },
    cms: { wordpress: wordpressEnabled() },
    sync: {
      cronSecret: Boolean(process.env.CRON_SECRET?.trim()),
      // `POST /api/revalidate` answers 503 until one of the two secrets exists.
      revalidate: revalidateConfigured(),
    },
  } : undefined;

  return NextResponse.json(
    {
      live: esportsConfig.live,
      degraded: board.degraded,
      // A note can quote a failing URL; the host is not the public's business.
      providers: board.health.map((entry) => ({
        ...entry,
        ...(entry.note ? { note: entry.note.replace(/https?:\/\/\S+/g, "<url>") } : {}),
      })),
      counts: {
        live: board.live.length,
        upcoming: board.upcoming.length,
        results: board.results.length,
        tournaments: board.tournaments.length,
        teamRecords: board.teamRecords.length,
      },
      // The engine revision this build's simulation layer pins, with the proof
      // next to the claim: the commit it names and the engine workflow whose
      // green run chose it. Public by nature — the engine repository is.
      engine: {
        repository: enginePin.repository,
        revision: enginePin.revision,
        short: enginePin.short,
        commit: enginePin.commit,
        runs: enginePin.runs,
      },
      detail: operator ? "operator" : "public",
      ...(setup ? { setup } : {}),
      ...(operator
        ? {
            cache: cacheSnapshot().map((entry) => ({
              ...entry,
              key: entry.key.replace(/https?:\/\/\S+/g, "<url>").slice(0, 64),
            })),
          }
        : {}),
      // Whether the instances share one cache through the configured Redis
      // store, so a count this instance reports is the count every instance has.
      cacheShared: cacheShared(),
      // The last read this instance completed. The sync job reports it after
      // warming, so a run that hit a cold instance is visible rather than
      // assumed; another instance answers the next request.
      warmerAt: cacheWarmerAt(),
      checkedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": operator
          ? "private, no-store"
          : "public, s-maxage=60, stale-while-revalidate=120",
      },
    },
  );
}
