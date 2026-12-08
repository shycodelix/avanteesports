import { NextResponse } from "next/server";

import { getChiroStats, getLastGoodChiroBoard } from "@/lib/esports/providers/chiro";

/**
 * `GET /api/chiro` — the Valorant pro board from chiro.gg/data/query.
 *
 * A failure with no history is answered with 503 and `no-store`: it is not a
 * cacheable fact about the corpus, and caching it would keep a recovered
 * upstream hidden behind a stale error. A failure *with* history is answered
 * with the last good board, marked `stale`, also `no-store` — real, dated
 * numbers beat an error, as long as nothing lets a reader mistake them for
 * live ones. A success is cacheable for half an hour at the edge, matching
 * the TTL the provider read already sits behind.
 */
export const revalidate = 1800;

export async function GET(request: Request) {
  const result = await getChiroStats();

  if (!result.ok) {
    const stale = getLastGoodChiroBoard();
    if (stale) {
      return NextResponse.json(
        {
          ok: true,
          data: stale,
          stale: true,
          reason: result.reason,
          detail: result.detail,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      {
        ok: false,
        source: "chiro.gg/data/query",
        reason: result.reason,
        detail: result.detail,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "120" },
      },
    );
  }

  const etag = `"chiro-${result.data.month}-${result.data.built}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  return NextResponse.json(result, {
    headers: {
      ETag: etag,
      "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
    },
  });
}
