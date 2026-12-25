import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import Module from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");

require.extensions[".ts"] = (loaded, filename) => {
  const source = require("node:fs").readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  loaded._compile(compiled, filename);
};

const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  const mapped = request.startsWith("@/") ? path.join(root, "src", request.slice(2)) : request;
  return originalResolveFilename.call(this, mapped, parent, isMain, options);
};

const { extractHltvTeam } = require("../src/lib/esports/web-extractors/hltv.ts");
const { extractLiquipediaTeam } = require("../src/lib/esports/web-extractors/liquipedia.ts");
const { scrapeVlrTeam } = require("../src/lib/esports/web-scraper.ts");
const { mapPandaScoreStanding } = require("../src/lib/esports/standings.ts");

async function withFixtureResponse(fixture, contentType, action) {
  const previousFetch = globalThis.fetch;
  const body = await readFile(new URL(`./fixtures/${fixture}`, import.meta.url), "utf8");
  globalThis.fetch = async () =>
    new Response(body, { status: 200, headers: { "content-type": contentType } });

  try {
    return await action();
  } finally {
    globalThis.fetch = previousFetch;
  }
}

test("HLTV team extraction maps its roster, logo and source attribution", async () => {
  const profile = await withFixtureResponse("hltv-team.html", "text/html", () =>
    extractHltvTeam({
      source: "hltv",
      url: "https://www.hltv.org/team/6667/faze",
      game: "cs2",
      slug: "faze-clan",
    }),
  );

  assert.equal(profile?.name, "FaZe Clan");
  assert.equal(profile?.logoUrl, "https://www.hltv.org/img/faze-logo.png");
  assert.deepEqual(profile?.players.map((player) => player.ign), ["Ropz", "frozen"]);
  assert.equal(profile?.sourceUrl, "https://www.hltv.org/team/6667/faze-clan");
  assert.equal(profile?.attribution, "HLTV.org");
});

test("Liquipedia wikitext maps player fields, staff and file-name images", async () => {
  const profile = await withFixtureResponse("liquipedia-team.json", "application/json", () =>
    extractLiquipediaTeam({
      source: "liquipedia",
      url: "https://liquipedia.net/dota2/Team_Spirit",
      game: "dota-2",
      slug: "team-spirit",
    }),
  );

  assert.equal(profile?.name, "Team Spirit");
  assert.equal(profile?.tag, "Spirit");
  assert.equal(profile?.logoUrl, "https://liquipedia.net/dota2/Special:FilePath/Spirit_logo.png");
  assert.equal(profile?.players[0]?.ign, "Yatoro");
  assert.equal(profile?.players[0]?.flag, "UA");
  assert.equal(profile?.players[0]?.photoUrl, "https://liquipedia.net/dota2/Special:FilePath/Yatoro.png");
  assert.equal(profile?.staff[0]?.handle, "Silent");
  assert.equal(profile?.staff[0]?.department, "coaching");
});

test("VLR team extraction keeps the team's country and the player's own flag", async () => {
  const team = await withFixtureResponse("vlr-team.html", "text/html", () => scrapeVlrTeam(2));

  assert.equal(team?.name, "Sentinels");
  assert.equal(team?.tag, "SEN");
  assert.equal(team?.country, "United States");
  assert.equal(team?.players[0]?.handle, "zekken");
  assert.equal(team?.players[0]?.country, "US");
  assert.equal(team?.players[0]?.photoUrl, "https://images.vlr.gg/zekken.png");
});



test("PandaScore standings preserve tied ranks and normalize optional team records", async () => {
  const rows = JSON.parse(
    await readFile(new URL("./fixtures/pandascore-standings.json", import.meta.url), "utf8"),
  );
  const standings = rows.map(mapPandaScoreStanding).filter(Boolean);

  assert.deepEqual(standings.map((row) => row.rank), [3, 3]);
  assert.equal(standings[0].teamId, "394");
  assert.equal(standings[0].wins, 5);
  assert.equal(standings[0].gameTies, 1);
  assert.equal(standings[0].logoUrl, "https://cdn.pandascore.co/team-heretics.png");
  assert.equal(standings[1].logoUrl, undefined);
  assert.equal(mapPandaScoreStanding({ rank: -1, team: { id: 0, name: "invalid" } }), null);
});



const { fuzzyScore } = require("../src/lib/fuzzy-search.ts");
const { registerDismissLayer } = require("../src/lib/dismiss-stack.ts");

test("fuzzy search prioritizes direct matches and supports subsequences", () => {
  assert.equal(fuzzyScore("VCT", "vct"), 0);
  assert.equal(fuzzyScore("VCT 2027", "vct"), 1);
  assert.equal(fuzzyScore("VCT 2027 partnership", "partnership"), 2);
  // "leg" is contiguous inside "league", so it scores as a substring…
  assert.equal(fuzzyScore("League of Legends", "leg"), 2);
  // …while these letters only match in order, across the words.
  assert.ok(fuzzyScore("League of Legends", "lol") >= 3);
  assert.equal(fuzzyScore("League of Legends", "xyz"), -1);
});

test("Escape dismisses only the topmost registered overlay", () => {
  const originalWindow = globalThis.window;
  const listeners = new Map();
  globalThis.window = {
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name, listener) => {
      if (listeners.get(name) === listener) listeners.delete(name);
    },
  };

  const dismissed = [];
  let removeFirst;
  let removeSecond;
  try {
    removeFirst = registerDismissLayer(() => dismissed.push("first"));
    removeSecond = registerDismissLayer(() => dismissed.push("second"));
    const event = {
      key: "Escape",
      prevented: false,
      preventDefault() { this.prevented = true; },
      stopImmediatePropagation() {},
    };

    listeners.get("keydown")(event);
    assert.equal(event.prevented, true);
    assert.deepEqual(dismissed, ["second"]);
    removeSecond();
    listeners.get("keydown")(event);
    assert.deepEqual(dismissed, ["second", "first"]);
  } finally {
    removeSecond?.();
    removeFirst?.();
    globalThis.window = originalWindow;
  }
});

const {
  MAX_REVALIDATE_PATHS,
  parseRevalidate,
  revalidateAuthorised,
  revalidateConfigured,
} = require("../src/lib/revalidate.ts");

test("revalidate plan accepts paths and tags, with single-value shorthand", () => {
  const plan = parseRevalidate({
    paths: ["/news", "/news/one", "/news"],
    tags: ["wordpress:posts"],
  });
  assert.deepEqual(plan, {
    ok: true,
    paths: ["/news", "/news/one"],
    tags: ["wordpress:posts"],
  });

  const shorthand = parseRevalidate({ path: "/leagues", tag: "esports:board" });
  assert.deepEqual(shorthand, { ok: true, paths: ["/leagues"], tags: ["esports:board"] });
});

test("revalidate plan refuses off-site paths, bad tags and empty bodies", () => {
  for (const path of ["//evil.example", "https://evil.example", "/news and more", "/a\\b"]) {
    const plan = parseRevalidate({ paths: [path] });
    assert.equal(plan.ok, false, `${path} should be refused`);
    assert.match(plan.error, /Invalid path/);
  }

  const badTag = parseRevalidate({ tags: ["word press"] });
  assert.equal(badTag.ok, false);
  assert.match(badTag.error, /Invalid tag/);

  const empty = parseRevalidate({});
  assert.equal(empty.ok, false);
  assert.match(empty.error, /Provide paths, tags, or both/);

  const notObject = parseRevalidate(["array"]);
  assert.equal(notObject.ok, false);

  const tooMany = parseRevalidate({
    paths: Array.from({ length: MAX_REVALIDATE_PATHS + 1 }, (_, index) => `/p/${index}`),
  });
  assert.equal(tooMany.ok, false);
  assert.match(tooMany.error, /At most/);
});

test("revalidate authorisation accepts header, bearer and token, and nothing without a secret", () => {
  const previous = process.env.REVALIDATE_SECRET;
  const previousWebhook = process.env.WORDPRESS_WEBHOOK_SECRET;

  try {
    delete process.env.REVALIDATE_SECRET;
    delete process.env.WORDPRESS_WEBHOOK_SECRET;
    assert.equal(revalidateConfigured(), false);
    assert.equal(
      revalidateAuthorised(new Headers({ "x-revalidate-secret": "anything" }), new URLSearchParams()),
      false,
    );

    process.env.REVALIDATE_SECRET = "s3cret-value";
    assert.equal(revalidateConfigured(), true);

    const withHeader = new Headers({ "x-revalidate-secret": "s3cret-value" });
    assert.equal(revalidateAuthorised(withHeader, new URLSearchParams()), true);

    const withBearer = new Headers({ authorization: "Bearer s3cret-value" });
    assert.equal(revalidateAuthorised(withBearer, new URLSearchParams()), true);

    const withToken = new Headers();
    assert.equal(
      revalidateAuthorised(withToken, new URLSearchParams("token=s3cret-value")),
      true,
    );

    assert.equal(revalidateAuthorised(new Headers({ "x-revalidate-secret": "nope" }), new URLSearchParams()), false);
  } finally {
    if (previous === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = previous;

    if (previousWebhook === undefined) delete process.env.WORDPRESS_WEBHOOK_SECRET;
    else process.env.WORDPRESS_WEBHOOK_SECRET = previousWebhook;
  }
});


const { cached, cacheSnapshot, cacheWarmerAt } = require("../src/lib/esports/cache.ts");

test("cache snapshot reports the TTL, stale window and source", async () => {
  const key = "unit:snapshot";
  const value = await cached(key, 60_000, async () => ({ ok: true }), 240_000);
  assert.deepEqual(value, { ok: true });

  const entry = cacheSnapshot().find((item) => item.key === key);
  assert.ok(entry, "the key is in the snapshot");
  assert.equal(entry.ttlMs, 60_000);
  assert.equal(entry.staleMs, 240_000);
  assert.equal(entry.source, "local");
  assert.equal(entry.fresh, true);
  assert.ok(entry.expiresInMs > 0);
});


const { boardEtag, hasEtag } = require("../src/lib/etag.ts");

test("entity tags key on the board read and the filters the route accepted", () => {
  assert.equal(
    boardEtag("matches", "2026-11-22T12:00:00.000Z"),
    '"matches-2026-11-22T12:00:00.000Z-all"',
  );
  assert.equal(
    boardEtag("matches", "2026-11-22T12:00:00.000Z", "valorant", "live"),
    '"matches-2026-11-22T12:00:00.000Z-valorant-live"',
  );
  // A filter the route refused is not part of the tag either.
  assert.equal(
    boardEtag("stats", "2026-11-22T12:00:00.000Z", undefined),
    '"stats-2026-11-22T12:00:00.000Z-all"',
  );
});

test("a poller that already holds the tag gets a 304, not a payload", () => {
  const etag = boardEtag("ticker", "2026-11-22T12:00:00.000Z");
  const headers = (value) =>
    new Headers(value === undefined ? {} : { "if-none-match": value });

  assert.equal(hasEtag(headers(undefined), etag), false);
  assert.equal(hasEtag(headers(etag), etag), true);
  // A weak tag, or one of several in a list, compares the same.
  assert.equal(hasEtag(headers(`W/${etag}`), etag), true);
  assert.equal(hasEtag(headers(`"other", ${etag}`), etag), true);
  assert.equal(hasEtag(headers('"other"'), etag), false);
  // A tag quoted inside another one is not the same document.
  assert.equal(hasEtag(headers(`"x${etag}y"`), etag), false);
});

const { EVENT_WINDOWS, allowedDay, inEventWindow, spansDay } = require("../src/lib/event-window.ts");

test("calendar presets measure from the desk clock and skip finished dates", () => {
  const reference = "2026-11-22T12:00:00.000Z";
  assert.deepEqual([...EVENT_WINDOWS], ["month", "30d"]);

  // No preset narrows the whole calendar.
  assert.equal(inEventWindow("2026-11-01T10:00:00.000Z", reference, "all"), true);
  assert.equal(inEventWindow("2026-11-28T10:00:00.000Z", reference, "month"), true);
  assert.equal(inEventWindow("2026-12-02T10:00:00.000Z", reference, "month"), false);
  assert.equal(inEventWindow("2026-12-02T10:00:00.000Z", reference, "30d"), true);
  assert.equal(inEventWindow("2027-01-10T10:00:00.000Z", reference, "30d"), false);

  // A finished date is not a place we will be next.
  assert.equal(inEventWindow("2026-11-01T10:00:00.000Z", reference, "month"), false);
  assert.equal(inEventWindow("2026-11-01T10:00:00.000Z", reference, "30d"), false);

  // The day boundary is the desk's: 22:00 UTC on the 21st is already the 22nd
  // in Manila, so the window has not started yet from the reader's clock.
  assert.equal(
    inEventWindow("2026-11-21T22:00:00.000Z", "2026-11-21T15:00:00.000Z", "30d"),
    true,
  );

  // A day view shows an event on every day it covers, in the desk's zone.
  assert.equal(
    spansDay("2026-11-21T10:00:00.000Z", "2026-11-23T10:00:00.000Z", "2026-11-22"),
    true,
  );
  assert.equal(
    spansDay("2026-11-21T10:00:00.000Z", "2026-11-23T10:00:00.000Z", "2026-11-24"),
    false,
  );

  // An unparseable date is shown rather than silently dropped.
  assert.equal(inEventWindow("not-a-date", reference, "month"), true);

  // A calendar row links to the day its date starts on, in the desk's zone.
  const { eventDayHref } = require("../src/lib/event-window.ts");
  assert.equal(eventDayHref("2026-11-21T22:00:00.000Z"), "/events?day=2026-11-22");
  assert.equal(eventDayHref("not-a-date"), "/events");
});

const { getHubNav, transfersAvailable } = require("../src/lib/content.ts");

test("the transfers desk stays off until a verified feed is configured", () => {
  const previous = process.env.TRANSFERS_FEED_URL;

  try {
    delete process.env.TRANSFERS_FEED_URL;
    assert.equal(transfersAvailable(), false);
    assert.equal(
      getHubNav().some((hub) => hub.href === "/transfers"),
      false,
      "the desk is absent from the navigation without a feed",
    );

    // A blank value is not a feed either.
    process.env.TRANSFERS_FEED_URL = "   ";
    assert.equal(transfersAvailable(), false);

    process.env.TRANSFERS_FEED_URL = "https://feeds.example/transfers.json";
    assert.equal(transfersAvailable(), true);
    assert.equal(
      getHubNav().some((hub) => hub.href === "/transfers"),
      true,
    );
  } finally {
    if (previous === undefined) delete process.env.TRANSFERS_FEED_URL;
    else process.env.TRANSFERS_FEED_URL = previous;
  }
});


const { allowedValue, canonicalPath } = require("../src/lib/site.ts");

test("a filtered calendar canonicalises to itself and refuses unknown values", () => {
  assert.equal(canonicalPath("/events", { when: undefined, day: undefined }), "/events");
  assert.equal(canonicalPath("/events", { when: "30d" }), "/events?when=30d");
  assert.equal(canonicalPath("/events", { day: "2026-11-22" }), "/events?day=2026-11-22");
  // Keys are sorted, so two filter sets never produce two canonicals.
  assert.equal(
    canonicalPath("/events", { when: "month", format: "lan" }),
    "/events?format=lan&when=month",
  );
  // `all` is the unfiltered view, not a filter of its own.
  assert.equal(canonicalPath("/events", { when: "all" }), "/events");

  // Literal `q=all` is a search, so filter navigation keeps it; named filters drop `all`.
  assert.equal(canonicalPath("/matches", { q: "all", status: "live" }), "/matches?q=all&status=live");
  assert.equal(canonicalPath("/matches", { q: "all", day: "2026-12-22" }), "/matches?day=2026-12-22&q=all");
  assert.equal(canonicalPath("/matches", { q: "all", status: "all" }), "/matches?q=all");

  // A value the page does not know never reaches the canonical.
  assert.equal(allowedValue("bogus", EVENT_WINDOWS), undefined);
  assert.equal(allowedValue("month", EVENT_WINDOWS), "month");

  // A day from a URL is validated: `Date` rolls 31 February into March, so the
  // value has to round-trip before it can filter the calendar.
  assert.equal(allowedDay("2026-11-22"), "2026-11-22");
  assert.equal(allowedDay("2026-02-31"), undefined);
  assert.equal(allowedDay("22-11-2026"), undefined);
  assert.equal(allowedDay(""), undefined);
  assert.equal(allowedDay(undefined), undefined);
});

const { TICKER_UPCOMING_LIMIT, tickerPayload } = require("../src/lib/board-payload.ts");

test("the ticker payload caps upcoming rows and keeps the board read time", () => {
  const board = {
    generatedAt: "2026-11-22T12:00:00.000Z",
    degraded: false,
    live: [{ id: "live-1" }],
    upcoming: Array.from({ length: 12 }, (_, index) => ({ id: `up-${index}` })),
    results: [],
    tournaments: [],
    teamRecords: [],
    health: [],
  };

  const payload = tickerPayload(board);
  assert.equal(TICKER_UPCOMING_LIMIT, 8);
  assert.equal(payload.generatedAt, board.generatedAt);
  assert.equal(payload.upcoming.length, 8);
  assert.equal(payload.upcoming[0].id, "up-0");
  // Live rows are capped by the board itself, so they pass through untouched.
  assert.deepEqual(payload.live, board.live);
});

test("the cache reports when this instance last read, for the warm step", async () => {
  await cached("unit:warmer", 60_000, async () => ({ ok: true }), 1_000);

  const warmerAt = cacheWarmerAt();
  assert.equal(typeof warmerAt, "string");
  const age = Date.now() - Date.parse(warmerAt);
  assert.ok(age >= 0 && age < 60_000, `the last read was ${age}ms ago`);
  assert.ok(
    cacheSnapshot().some((entry) => entry.key === "unit:warmer" && entry.fresh),
    "the key it read is in the snapshot",
  );
});


// ── Route payload contracts ─────────────────────────────────────────────────
//
// The JSON routes are a contract with the pages and any poller; the keys below
// are what the UI reads. Each route is invoked with every provider read stubbed
// to fail, so the assertions hold offline and describe the degraded shape a
// real outage produces: empty rails, a generatedAt, and consistent counts.

const matchesRoute = require("../src/app/api/matches/route.ts");
const statsRoute = require("../src/app/api/stats/route.ts");
const tournamentsRoute = require("../src/app/api/tournaments/route.ts");
const tickerRoute = require("../src/app/api/ticker/route.ts");
const healthRoute = require("../src/app/api/health/route.ts");
const syncRoute = require("../src/app/api/esports/sync/route.ts");
const { NextRequest } = require("next/server");

async function withFailingProviders(action) {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response("provider unavailable", { status: 503 });
  try {
    return await action();
  } finally {
    globalThis.fetch = previousFetch;
  }
}

function assertKeys(payload, keys, label) {
  for (const key of keys) {
    assert.ok(key in payload, `${label} keeps ${key}`);
  }
}

test("the board routes answer their documented payload shape while degraded", async () => {
  await withFailingProviders(async () => {
    const matches = await matchesRoute.GET(
      new Request("http://localhost/api/matches?title=valorant&status=live"),
    );
    assert.equal(matches.status, 200);
    const matchesPayload = await matches.json();
    assertKeys(
      matchesPayload,
      ["generatedAt", "degraded", "count", "matches"],
      "/api/matches",
    );
    assert.equal(matchesPayload.count, matchesPayload.matches.length);
    assert.equal(typeof matchesPayload.generatedAt, "string");

    const stats = await statsRoute.GET(new Request("http://localhost/api/stats"));
    assert.equal(stats.status, 200);
    const statsPayload = await stats.json();
    assertKeys(
      statsPayload,
      ["generatedAt", "degraded", "teams", "players", "teamRecords", "openDota"],
      "/api/stats",
    );
    assert.ok(Array.isArray(statsPayload.teamRecords));

    const tournaments = await tournamentsRoute.GET(
      new Request("http://localhost/api/tournaments?status=upcoming"),
    );
    assert.equal(tournaments.status, 200);
    const tournamentsPayload = await tournaments.json();
    assertKeys(
      tournamentsPayload,
      ["generatedAt", "degraded", "count", "tournaments"],
      "/api/tournaments",
    );
    assert.equal(tournamentsPayload.count, tournamentsPayload.tournaments.length);

    // The strip's own feed keeps its capped shape whatever the providers do.
    const ticker = await tickerRoute.GET(new Request("http://localhost/api/ticker"));
    assert.equal(ticker.status, 200);
    const tickerPayload = await ticker.json();
    assertKeys(
      tickerPayload,
      ["generatedAt", "degraded", "live", "upcoming"],
      "/api/ticker",
    );
    assert.ok(tickerPayload.upcoming.length <= TICKER_UPCOMING_LIMIT);

    // Same read, same tag: carrying the tag back costs no payload at all.
    const matchesEtag = matches.headers.get("etag");
    assert.ok(matchesEtag, "/api/matches sets an entity tag");
    assert.equal(
      (
        await matchesRoute.GET(
          new Request("http://localhost/api/matches?title=valorant&status=live", {
            headers: { "if-none-match": matchesEtag },
          }),
        )
      ).status,
      304,
    );

    const tickerEtag = ticker.headers.get("etag");
    assert.ok(tickerEtag, "/api/ticker sets an entity tag");
    assert.equal(
      (
        await tickerRoute.GET(
          new Request("http://localhost/api/ticker", {
            headers: { "if-none-match": tickerEtag },
          }),
        )
      ).status,
      304,
    );

    // The palette's index answers the same contract.
    const searchRoute = require("../src/app/api/search/route.ts");
    const search = await searchRoute.GET(new Request("http://localhost/api/search"));
    assert.equal(search.status, 200);
    const searchPayload = await search.json();
    assertKeys(searchPayload, ["items"], "/api/search");
    assert.ok(Array.isArray(searchPayload.items));
    assert.ok(
      searchPayload.items.every(
        (item) =>
          typeof item.label === "string" &&
          item.label.length <= 120 &&
          (item.hint ?? "").length <= 80,
      ),
      "every palette row fits its line",
    );
    const searchEtag = search.headers.get("etag");
    assert.ok(searchEtag, "/api/search sets an entity tag");
    assert.equal(
      (
        await searchRoute.GET(
          new Request("http://localhost/api/search", {
            headers: { "if-none-match": searchEtag },
          }),
        )
      ).status,
      304,
    );

    // The public health snapshot stays public and keeps its summary keys.
    const health = await healthRoute.GET(
      new NextRequest("http://localhost/api/health"),
    );
    assert.equal(health.status, 200);
    const healthPayload = await health.json();
    assertKeys(
      healthPayload,
      [
        "live",
        "degraded",
        "providers",
        "counts",
        "detail",
        "cacheShared",
        "warmerAt",
        "checkedAt",
      ],
      "/api/health",
    );
    assert.equal(healthPayload.detail, "public");
    assert.equal("setup" in healthPayload, false);
    assert.equal("cache" in healthPayload, false);
    assert.equal(typeof healthPayload.cacheShared, "boolean");
  });
});

test("health reserves setup and cache diagnostics for authorised operators", async () => {
  const previousSecret = process.env.REVALIDATE_SECRET;
  const previousWebhookSecret = process.env.WORDPRESS_WEBHOOK_SECRET;
  process.env.REVALIDATE_SECRET = "health-operator-secret";
  delete process.env.WORDPRESS_WEBHOOK_SECRET;

  try {
    await withFailingProviders(async () => {
      const response = await healthRoute.GET(
        new NextRequest("http://localhost/api/health", {
          headers: { "x-revalidate-secret": "health-operator-secret" },
        }),
      );
      const payload = await response.json();

      assert.equal(payload.detail, "operator");
      assert.ok(payload.setup, "deployment setup is available to the operator");
      assert.ok(Array.isArray(payload.cache), "cache entries are available to the operator");
      assert.equal(response.headers.get("cache-control"), "private, no-store");
    });
  } finally {
    if (previousSecret === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = previousSecret;

    if (previousWebhookSecret === undefined) delete process.env.WORDPRESS_WEBHOOK_SECRET;
    else process.env.WORDPRESS_WEBHOOK_SECRET = previousWebhookSecret;
  }
});

test("the sync answers its report shape and refuses an anonymous caller", async () => {
  const anonymous = await syncRoute.GET(new Request("http://localhost/api/esports/sync"));
  assert.equal(anonymous.status, 401);

  const previousSecret = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "test-cron-secret";
  try {
    await withFailingProviders(async () => {
      const response = await syncRoute.GET(
        new Request("http://localhost/api/esports/sync", {
          headers: { authorization: "Bearer test-cron-secret" },
        }),
      );
      const payload = await response.json();
      assertKeys(
        payload,
        [
          "ok",
          "issues",
          "refreshedAt",
          "matches",
          "ticker",
          "tournaments",
          "tournamentStandings",
          "teamProfiles",
          "teamSources",
          "providers",
        ],
        "/api/esports/sync",
      );
      assert.equal(typeof payload.ok, "boolean");
      assert.ok(Array.isArray(payload.issues));
      assert.ok(Array.isArray(payload.providers));
    });
  } finally {
    if (previousSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousSecret;
  }
});


// ── The CMS boundary ────────────────────────────────────────────────────────
//
// WordPress posts are untrusted input: the rendered HTML is stripped to text,
// entities are decoded, and a post that cannot be fully mapped is dropped
// rather than rendered half-empty.

const { decodeEntities, mapWordPressPost, stripHtml } = require(
  "../src/lib/wordpress/normalize.ts",
);

test("CMS text is stripped and entity-decoded before it reaches a page", () => {
  assert.equal(stripHtml("<p>Hello <b>world</b><script>alert(1)</script></p>"), "Hello world");
  assert.equal(stripHtml("<style>.x{color:red}</style>Tail"), "Tail");
  assert.equal(stripHtml("<p>A</p><p>B</p>"), "A B");
  assert.equal(decodeEntities("A &amp; B &#8212; C &#x2014; D"), "A & B — C — D");
  assert.equal(decodeEntities("5 &lt; 6 &gt; 4"), "5 < 6 > 4");
});

test("a malformed CMS post is dropped, not rendered half-empty", () => {
  assert.equal(mapWordPressPost(null), null);
  assert.equal(mapWordPressPost("not a post"), null);
  assert.equal(mapWordPressPost({ id: 1 }), null, "no slug, title or date");
  assert.equal(mapWordPressPost({ id: "x", slug: "s" }), null, "id must be a number");
  assert.equal(
    mapWordPressPost({
      id: 7,
      slug: "post",
      title: { rendered: "A real title" },
      date_gmt: "2026-11-20T10:00:00",
      content: { rendered: "" },
    }),
    null,
    "an empty body renders no story",
  );

  const article = mapWordPressPost({
    id: 7,
    slug: "post",
    title: { rendered: "A real title" },
    date_gmt: "2026-11-20T10:00:00",
    content: { rendered: "<p>One paragraph.</p><h2>Next</h2><p>Two.</p>" },
  });
  assert.ok(article);
  assert.equal(article.slug, "post");
  assert.equal(article.title, "A real title");
  assert.equal(article.blocks.length, 2);
  assert.equal(article.blocks[0].paragraphs[0], "One paragraph.");
  assert.equal(article.blocks[1].heading, "Next");
});


test("WordPress sourcing never comes from a substring in a story term", () => {
  const post = (terms) => mapWordPressPost({
    id: 19, slug: "sample-news", title: { rendered: "A newsroom story" },
    date_gmt: "2026-12-17T10:00:00", content: { rendered: "<p>Article body.</p>" },
    _embedded: { "wp:term": [terms] },
  });
  const term = (name, slug, taxonomy = "post_tag") => ({ name, slug, taxonomy });
  for (const tags of [
    [term("Match Report", "match-report")],
    [term("Unconfirmed", "unconfirmed")],
    [term("Confirmed", "unrelated")],
    [term("Confirmed", "confirmed", "series")],
    [term("Confirmed", "confirmed"), term("Rumour", "rumour")],
    [term("Confirmed", "confirmed"), term("Unconfirmed", "unconfirmed")],
    [term("Sourced Report", "sourced-report"), term("Rumour", "rumour")],
  ]) {
    const article = post(tags);
    assert.equal(article.sourcing, undefined, tags.map(({ slug }) => slug).join(", "));
    assert.equal(article.badge, undefined);
    assert.equal(article.category, "news");
  }
  assert.equal(post([term("Localised confirmation", "confirmed", "category")]).sourcing, "confirmed");
  const report = post([term("Report", "sourced-report")]);
  assert.equal(report.sourcing, "sources");
  assert.equal(report.badge, "report");
  const rumor = post([term("Rumor", "rumor"), term("Rumour", "rumour")]);
  assert.equal(rumor.sourcing, "rumour");
  assert.equal(rumor.badge, "rumor");
  assert.equal(post([term("Tournament Final", "tournament-final")]).badge, "tournament-recap");
});

// ── The Vitals ingest ───────────────────────────────────────────────────────

const performanceRoute = require("../src/app/api/performance/route.ts");

test("the Vitals ingest refuses oversized, malformed and invalid samples", async () => {
  const post = (body) =>
    performanceRoute.POST(
      new Request("http://localhost/api/performance", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      }),
    );

  assert.equal(
    (await post(JSON.stringify({ name: "LCP", value: 1, rating: "good", path: "/" }))).status,
    204,
  );
  assert.equal((await post("x".repeat(2_048))).status, 413, "a body over the 1 KB cap");
  assert.equal((await post("not json")).status, 400);
  assert.equal(
    (await post(JSON.stringify({ name: "NOPE", value: 1, rating: "good", path: "/" }))).status,
    400,
    "unknown metric",
  );
  assert.equal(
    (await post(JSON.stringify({ name: "LCP", value: -1, rating: "good", path: "/" }))).status,
    400,
    "negative value",
  );
  assert.equal(
    (await post(JSON.stringify({ name: "LCP", value: 1, rating: "great", path: "/" }))).status,
    400,
    "unknown rating",
  );
  assert.equal(
    (await post(JSON.stringify({ name: "LCP", value: 1, rating: "good", path: "/news?x" }))).status,
    400,
    "a query string would break the log grouping",
  );
  assert.equal(
    (await post(JSON.stringify({ name: "LCP", value: 1, rating: "good", path: "//evil" }))).status,
    400,
    "an off-site path",
  );
});


// ── The desk clock ──────────────────────────────────────────────────────────

const { formatDateRange } = require("../src/lib/format.ts");

test("date ranges are measured in Manila, not UTC", () => {
  // Both instants are 1 Dec on the desk's clock: UTC month arithmetic would
  // have printed "30–1 Dec".
  assert.equal(
    formatDateRange("2026-11-30T17:00:00.000Z", "2026-11-30T20:00:00.000Z"),
    "1 Dec 2026",
  );
  assert.equal(formatDateRange("2026-11-20", "2026-11-23"), "20–23 Nov 2026");
  assert.equal(formatDateRange("2026-11-20", "2026-11-20"), "20 Nov 2026");
  assert.equal(
    formatDateRange("2026-11-28", "2026-12-02"),
    "28 Nov – 2 Dec 2026",
  );
});



// ── Entity tags ────────────────────────────────────────────────────────────
//
// The tag is what a poller costs nothing with: a weak tag or a list from a
// proxy must compare the same as the strong tag the route produced.

test("entity tags match a weak tag and a list, and refuse a different one", () => {
  const tag = boardEtag(
    "matches",
    "2026-12-04T00:00:00.000Z",
    "valorant",
    "live",
  );
  const withHeader = (value) => new Headers({ "if-none-match": value });

  assert.equal(hasEtag(withHeader(tag), tag), true);
  assert.equal(hasEtag(withHeader(`W/${tag}`), tag), true, "a weak tag");
  assert.equal(
    hasEtag(withHeader(`"stale", W/${tag}, "other"`), tag),
    true,
    "a comma-separated list",
  );
  // A proxy may pad the header around the comma; the tag still compares.
  assert.equal(hasEtag(withHeader(`"stale" , ${tag} ,`), tag), true, "padded list");
  assert.equal(hasEtag(withHeader('"other"'), tag), false, "a stale tag");
  assert.equal(hasEtag(new Headers(), tag), false, "no tag at all");

  // An absent filter keeps its place, so "no filter" is one tag rather than a
  // shorter one that a different set of filters could collide with.
  assert.equal(
    boardEtag("matches", "t"),
    boardEtag("matches", "t", "all"),
    "an absent filter is `all`",
  );
  assert.notEqual(
    boardEtag("matches", "t", "valorant", "live"),
    boardEtag("matches", "t", "valorant", "upcoming"),
    "a different filter is a different tag",
  );
});



// ── Sitemap, robots and manifest ───────────────────────────────────────────
//
// These three files are a crawler's whole picture of the desk: what is listed,
// what is withheld while it is switched off, and what an installed app is
// called.

const robotsFile = require("../src/app/robots.ts");
const manifestFile = require("../src/app/manifest.ts");
const sitemapFile = require("../src/app/sitemap.ts");

test("robots keeps the private pages out and points at an absolute sitemap", () => {
  const robots = robotsFile.default();
  const first = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules;

  assert.equal(first.allow, "/");
  assert.deepEqual(first.disallow, ["/api/", "/account", "/status"]);
  assert.match(robots.sitemap, /^https:\/\/[^/]+\/sitemap\.xml$/);
  assert.equal(robots.host, robots.sitemap.replace(/\/sitemap\.xml$/, ""));
});

test("the manifest keeps its identity, start URL and shortcuts", () => {
  const manifest = manifestFile.default();

  assert.equal(manifest.id, "/", "a stable installed identity");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.scope, "/");
  assert.ok(manifest.shortcuts.length >= 7, "every desk has a shortcut");
  for (const shortcut of manifest.shortcuts) {
    assert.ok(shortcut.url.startsWith("/"), `${shortcut.name} is same-site`);
    assert.ok(shortcut.name.length > 0 && shortcut.short_name.length > 0);
  }
  assert.equal(manifest.icons[0].src, "/brand/avante-mark.svg");
});

test("the sitemap lists each page once and withholds what is off", async () => {
  const previousTransfers = process.env.TRANSFERS_FEED_URL;
  delete process.env.TRANSFERS_FEED_URL;

  let entries;
  try {
    await withFailingProviders(async () => {
      entries = await sitemapFile.default();
    });
  } finally {
    if (previousTransfers !== undefined) process.env.TRANSFERS_FEED_URL = previousTransfers;
  }

  const paths = entries.map((entry) => new URL(entry.url).pathname);
  for (const entry of entries) {
    assert.match(entry.url, /^https:\/\//, "every entry is absolute");
  }
  assert.equal(paths.includes("/transfers"), false, "the transfers desk is switched off");
  assert.equal(paths.includes("/account"), false, "a private page is never submitted");
  assert.equal(
    paths.filter((path) => path === "/teams/avante-esports").length,
    1,
    "the division is listed once, under its canonical path",
  );
  assert.equal(
    new Set(paths).size,
    paths.length,
    "no page is submitted twice",
  );

  // The gaming & tech desk is withheld while it has no article, and appears
  // once the desk has one — the same gate the hub grid applies.
  const techArticles = await withFailingProviders(() =>
    require("../src/lib/content.ts").getArticles({ category: "gaming-tech" }),
  );
  assert.equal(
    paths.includes("/gaming-tech"),
    techArticles.length > 0,
    "the desk's presence follows its article count",
  );
});



// ── Boundaries that read their environment at module load ──────────────────
//
// The store directory, the CMS address and the live switch are read once, when
// the module first loads. A test proves one by dropping the module from the
// require cache, setting the variable, and loading a fresh copy.

function loadFresh(environment, modules) {
  const previous = {};
  for (const [name, value] of Object.entries(environment)) {
    previous[name] = process.env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  for (const moduleName of modules) {
    delete require.cache[require.resolve(path.join(root, moduleName))];
  }

  const restore = () => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    for (const moduleName of modules) {
      delete require.cache[require.resolve(path.join(root, moduleName))];
    }
  };
  return { restore, load: (module) => require(path.join(root, module)) };
}

test("the calendar's date column names both months of a range that crosses one", () => {
  const { eventDayParts } = require("../src/lib/format.ts");

  assert.deepEqual(eventDayParts("2026-11-30", "2026-12-02"), {
    figure: "30",
    caption: "Nov – Dec 2",
  });
  assert.deepEqual(eventDayParts("2026-11-20", "2026-11-23"), {
    figure: "20–23",
    caption: "Nov",
  });
  assert.deepEqual(eventDayParts("2026-11-22", "2026-11-22"), {
    figure: "22",
    caption: "Nov",
  });
});

test("a hand-written poller may send the tag without its quotes", () => {
  const tag = boardEtag("ticker", "2026-12-04T00:00:00.000Z");
  const bare = tag.slice(1, -1);

  assert.equal(hasEtag(new Headers({ "if-none-match": bare }), tag), true);
  assert.equal(hasEtag(new Headers({ "if-none-match": "other" }), tag), false);
});

test("a session cookie is refused when its body, signature or shape is wrong", () => {
  const previousSecret = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "test-secret-with-more-than-thirty-two-characters";

  try {
    const { createSessionToken, verifySessionToken } = require("../src/lib/auth/session.ts");
    const token = createSessionToken("email:abc");
    assert.equal(verifySessionToken(token)?.sub, "email:abc", "an untouched token verifies");

    const [body, mac] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ sub: "email:someone-else", iat: 0, exp: 4_102_444_800 }),
    ).toString("base64url");

    assert.equal(verifySessionToken(`${forged}.${mac}`), undefined, "a body with another user's id");
    assert.equal(verifySessionToken(`${body}.${mac.slice(0, -2)}`), undefined, "a truncated signature");
    assert.equal(verifySessionToken(`${body}.`), undefined, "no signature");
    assert.equal(verifySessionToken("garbage"), undefined, "a token with no dot");
    assert.equal(verifySessionToken(""), undefined, "an empty token");
  } finally {
    if (previousSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = previousSecret;
  }
});

test("the profile store reports non-persistence instead of failing when it cannot write", async () => {
  // A directory path that runs through a regular file cannot be created, which
  // fails the same way a read-only filesystem does — and also as root.
  const os = require("node:os");
  const fs = require("node:fs");
  const blocker = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "avante-store-")), "file");
  fs.writeFileSync(blocker, "not a directory");

  delete globalThis.__avanteUserStore;
  const fresh = loadFresh(
    {
      AUTH_STORE_PATH: path.join(blocker, "store"),
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
      KV_REST_API_URL: undefined,
      KV_REST_API_TOKEN: undefined,
    },
    ["src/lib/auth/store.ts", "src/lib/kv.ts"],
  );

  try {
    const store = fresh.load("src/lib/auth/store.ts");
    const user = await store.createEmailUser({
      email: "reader@example.com",
      name: "Reader",
      passwordHash: "hash",
    });
    assert.equal(user.email, "reader@example.com", "sign-up still succeeds");

    const health = await store.accountStoreHealth();
    assert.equal(health.persistent, false, "the failed write is reported");
    assert.equal(health.backend, "file");
    assert.equal(health.users, 1, "the profile is kept in memory");
    assert.equal((await store.getUser(user.id))?.id, user.id, "and can still be read back");
  } finally {
    fresh.restore();
    delete globalThis.__avanteUserStore;
  }
});

test("the CMS client degrades to an empty desk on a non-JSON body and on a timeout", async () => {
  const fresh = loadFresh(
    { WORDPRESS_API_URL: "https://cms.example.test" },
    ["src/lib/wordpress/config.ts", "src/lib/wordpress/client.ts"],
  );
  const previousFetch = globalThis.fetch;

  try {
    const client = fresh.load("src/lib/wordpress/client.ts");
    assert.equal(client.wordpressConfigured(), true);

    globalThis.fetch = async () =>
      new Response("<html>maintenance</html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    assert.deepEqual(await client.fetchWordPressArticles(), [], "a non-JSON body");
    assert.equal(await client.fetchWordPressArticle("anything"), undefined);

    globalThis.fetch = async () => {
      throw new DOMException("The operation timed out", "TimeoutError");
    };
    assert.deepEqual(await client.fetchWordPressArticles(), [], "a timeout");
    assert.deepEqual(await client.fetchWordPressSlugs(), []);

    globalThis.fetch = async () => new Response("{}", { status: 200 });
    assert.deepEqual(await client.fetchWordPressArticles(), [], "an object where a list belongs");
  } finally {
    globalThis.fetch = previousFetch;
    fresh.restore();
  }
});

test("ESPORTS_LIVE=0 stops the extractors from calling any provider", async () => {
  const fresh = loadFresh(
    { ESPORTS_LIVE: "0" },
    ["src/lib/esports/config.ts", "src/lib/esports/web-extractors/index.ts"],
  );
  const previousFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response("unexpected", { status: 200 });
  };

  try {
    const config = fresh.load("src/lib/esports/config.ts");
    assert.equal(config.esportsConfig.live, false);

    const extractors = fresh.load("src/lib/esports/web-extractors/index.ts");
    assert.deepEqual((await extractors.getTeamProfiles()).profiles, []);
    assert.deepEqual((await extractors.refreshTeamProfiles()).profiles, []);
    assert.equal(calls, 0, "no outbound request while the switch is off");
  } finally {
    globalThis.fetch = previousFetch;
    fresh.restore();
  }
});


// ── The failed-attempt limiter ──────────────────────────────────────────────

const rateLimit = require("../src/lib/auth/rate-limit.ts");

test("the limiter answers 429 wording from per-address and per-IP buckets", () => {
  const request = new Request("http://localhost/api/auth/email/signin", {
    method: "POST",
    headers: { "x-forwarded-for": "198.51.100.7" },
  });
  const keys = rateLimit.attemptKeys(request, "limiter-test@example.com");

  assert.deepEqual(keys, ["email:limiter-test@example.com", "ip:198.51.100.7"]);
  assert.equal(rateLimit.retryAfterSeconds(keys), undefined, "an empty bucket is not limited");

  // Six failures on one address is the email limit; the IP bucket (24) has room.
  for (let index = 0; index < 6; index += 1) rateLimit.recordFailure(keys);
  assert.ok(
    Number.isFinite(rateLimit.retryAfterSeconds(keys)),
    "the sixth failure trips the address limit",
  );

  rateLimit.clearFailures(keys);
  assert.equal(rateLimit.retryAfterSeconds(keys), undefined, "a successful sign-in clears it");

  // A different address from the same IP is limited by the IP bucket alone
  // once that bucket reaches its own ceiling.
  const otherKeys = rateLimit.attemptKeys(request, "limiter-other@example.com");
  for (let index = 0; index < 24; index += 1) {
    rateLimit.recordFailure(rateLimit.attemptKeys(request, `flood-${index}@example.com`));
  }
  assert.ok(
    Number.isFinite(rateLimit.retryAfterSeconds(otherKeys)),
    "the twenty-fourth failure trips the IP limit for every address behind it",
  );
  rateLimit.clearFailures(Object.keys(rateLimit).length ? keys : keys);
  assert.ok(true);
});

// ── Sign-out ────────────────────────────────────────────────────────────────

const signoutRoute = require("../src/app/api/auth/signout/route.ts");
const { AUTH_COOKIES } = require("../src/lib/auth/config.ts");

test("sign-out clears the session cookie and answers nothing cacheable", async () => {
  const response = await signoutRoute.POST();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");

  const cookies = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie")];
  const cleared = cookies.find((cookie) => cookie?.startsWith(`${AUTH_COOKIES.session}=`));
  assert.ok(cleared, "the session cookie is set to be cleared");
  assert.match(cleared, /expires=thu, 01 jan 1970/i, "the cookie is expired, not kept");
});


// ── The shared profile store ────────────────────────────────────────────────

test("the shared profile store reports itself non-persistent when the Redis write fails", async () => {
  const previousSlot = globalThis.__avanteUserStore;
  const { restore, load } = loadFresh(
    {
      UPSTASH_REDIS_REST_URL: "https://kv.example",
      UPSTASH_REDIS_REST_TOKEN: "test-token",
    },
    ["src/lib/kv.ts", "src/lib/auth/store.ts"],
  );

  try {
    delete globalThis.__avanteUserStore;
    const kv = load("src/lib/kv.ts");
    kv.kvGet = async () => undefined; // an empty shared store
    kv.kvSet = async () => {
      throw new Error("redis unavailable");
    };

    const store = load("src/lib/auth/store.ts");
    const created = await store.createEmailUser({
      email: "shared-test@example.com",
      name: "Shared",
      passwordHash: "x".repeat(60),
    });
    assert.ok(created.id.startsWith("email:"), "the row is created in memory");

    const health = await store.accountStoreHealth();
    assert.equal(health.backend, "shared");
    assert.equal(health.persistent, false, "a throwing write is reported, not fatal");
    assert.ok(await store.getUser(created.id), "the reader is still served from memory");

    // A store that recovers keeps serving and reports persistent again.
    kv.kvSet = async () => true;
    const updated = await store.updateUser(created.id, { name: "Shared Again" });
    assert.equal(updated.name, "Shared Again");
    const after = await store.accountStoreHealth();
    assert.equal(after.persistent, true, "a healthy write clears the flag");
  } finally {
    globalThis.__avanteUserStore = previousSlot;
    restore();
  }
});


// ── The provider mappers against untrusted payloads ─────────────────────────

const {
  mapLiquipediaTournament,
  mapOpenDotaMatch,
  mapPandaScoreMatch,
  mapPandaScoreTournament,
  mapVlrMatch,
} = require("../src/lib/esports/normalize.ts");

test("a provider payload with unexpected extra fields maps instead of crashing", () => {
  // Fields a provider may add that the mappers never read: nested objects,
  // mixed lists, nulls. Every mapper ignores what it does not know.
  const junk = {
    unexpected_object: { nested: true },
    unexpected_list: [1, "two", null],
    nonsense: null,
  };

  const panda = mapPandaScoreMatch(
    {
      id: 42,
      opponents: [
        { opponent: { id: 1, name: "Home", acronym: "HOM" } },
        { opponent: { id: 2, name: "Away", acronym: "AWY" } },
      ],
      begin_at: "2026-11-22T10:00:00Z",
      status: "running",
      ...junk,
    },
    "cs2",
  );
  assert.ok(panda && panda.id === "ps-42", "the PandaScore row maps");

  const dota = mapOpenDotaMatch({
    match_id: 7,
    radiant_name: "Radiant",
    dire_name: "Dire",
    start_time: 1_763_900_000,
    duration: 2_400,
    radiant_win: true,
    series_type: 1,
    ...junk,
  });
  assert.ok(dota && dota.id === "od-7" && dota.home.score === 1, "the OpenDota row maps");

  const vlr = mapVlrMatch(
    { id: "9", team1: "Home", team2: "Away", unix_timestamp: 1_763_900_000, score1: 2, score2: 1, ...junk },
    "upcoming",
  );
  assert.ok(vlr && vlr.id === "vlr-9", "the VLR row maps");

  const psTournament = mapPandaScoreTournament(
    { id: 3, name: "Cup", begin_at: "2026-11-22T10:00:00Z", end_at: "2026-11-24T10:00:00Z", ...junk },
    "cs2",
  );
  assert.ok(psTournament && psTournament.id === "ps-3", "the PandaScore circuit maps");

  const lp = mapLiquipediaTournament(
    { name: "Cup", pagename: "Cup/2026", startdate: "2026-11-22", enddate: "2026-11-24", ...junk },
    "cs2",
  );
  assert.ok(lp && lp.id.startsWith("lp-"), "the Liquipedia circuit maps");

  // And a record that fits nothing is dropped, never thrown: one malformed row
  // can never blank a board.
  assert.equal(mapPandaScoreMatch({ ...junk }), null);
  assert.equal(mapOpenDotaMatch({ ...junk }), null);
  assert.equal(mapVlrMatch({ ...junk }, "upcoming"), null);
  assert.equal(mapPandaScoreTournament({ ...junk }), null);
  assert.equal(mapLiquipediaTournament({ ...junk }, "cs2"), null);
});


// ── The extractor targets and the logo chain ────────────────────────────────

const { teamTargets } = require("../src/lib/esports/web-extractors/targets.ts");
const { AVANTE_LOGO_FALLBACK, resolveTeamLogoUrl } = require("../src/lib/team-logos.ts");

test("extractor targets are https, one per URL, and refuse pages that cannot be read", () => {
  const previous = process.env.TEAM_EXTRACTOR_TARGETS;
  process.env.TEAM_EXTRACTOR_TARGETS = [
    "http://www.vlr.gg/team/100/bad-host-scheme", // upgraded, not passed through
    "https://www.vlr.gg/team/25782/avante-esports", // duplicates a seed
    "https://example.com/unknown-game/team", // a host the pipeline cannot read
    "https://liquipedia.net/valorant", // a wiki without a page
    "   ", // blank
  ].join(",");

  try {
    const targets = teamTargets();
    const urls = targets.map((target) => target.url);

    assert.ok(targets.every((target) => target.url.startsWith("https://")), "every target is https");
    assert.equal(
      urls.filter((url) => url === "https://www.vlr.gg/team/25782/avante-esports").length,
      1,
      "a configured URL that duplicates a seed is dropped",
    );
    assert.equal(
      urls.some((url) => url.includes("example.com")),
      false,
      "a host the pipeline cannot read is refused",
    );
    assert.equal(
      urls.some((url) => url === "https://liquipedia.net/valorant"),
      false,
      "a wiki address without a page is refused",
    );
    // The upgraded entry is present once, as https.
    assert.equal(
      urls.filter((url) => url === "https://www.vlr.gg/team/100/bad-host-scheme").length,
      1,
      "an http entry is upgraded once",
    );
  } finally {
    if (previous === undefined) delete process.env.TEAM_EXTRACTOR_TARGETS;
    else process.env.TEAM_EXTRACTOR_TARGETS = previous;
  }
});

test("the team logo falls back down its chain, one step per broken source", () => {
  const base = { id: "t1", name: "Sentinels", titleId: "valorant", region: "Global", accent: "#000000" };
  const primary = "https://cdn.example/primary.png";
  const light = "https://cdn.example/light.png";

  assert.equal(resolveTeamLogoUrl({ ...base, logoUrl: primary }), primary, "the primary mark first");
  assert.equal(
    resolveTeamLogoUrl({ ...base, logoUrl: primary, lightLogoUrl: light }, primary),
    light,
    "the light variant when the primary failed",
  );
  assert.equal(
    resolveTeamLogoUrl({ ...base, logoUrl: primary, lightLogoUrl: light }, [primary, light]),
    AVANTE_LOGO_FALLBACK,
    "the Avante mark when every source failed",
  );
  assert.equal(
    resolveTeamLogoUrl({ ...base, logoUrl: primary, lightLogoUrl: light }, light),
    primary,
    "the primary is still available when only the light variant failed",
  );
  assert.equal(
    resolveTeamLogoUrl({ id: "avante-lol", name: "Anything", titleId: "league-of-legends", region: "x", accent: "#000" }),
    AVANTE_LOGO_FALLBACK,
    "an Avante side resolves to the mark with no source at all",
  );
});
