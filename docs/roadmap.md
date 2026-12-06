# Roadmap

The desk's follow-up work, by category, with what has already shipped marked.
Open items distinguish evidence and engineering constraints from configuration
that only an operator can provide.

## Performance

- **Shipped — responsive editorial images.** Local pubmats carry their native
  dimensions (`src/lib/image-dimensions.ts`), so `Pubmat` serves sized variants
  through `next/image` instead of shipping a 3.7 MB PNG. Division portraits use
  the same path.
- **Shipped — no oversized remote through the optimizer.** Source CDNs for
  portraits are not in `images.remotePatterns`, so `PlayerPortrait` requests them
  `unoptimized` and a blocked or slow host cannot stall the optimizer.
- **Shipped — AVIF and WebP output**, with `poweredByHeader` off
  (`next.config.ts`).
- **Shipped — field Web Vitals samples.** `PerformanceMetrics` reports LCP, INP,
  CLS, FCP and TTFB to `/api/performance`; validated, query-free samples go to the
  deployment logs without a user identifier. The host controls log retention.
- **Open — measure before changing anything else.** Compare real route-level LCP
  and command-palette INP samples over time. The homepage remains unchanged until
  field data shows a specific bottleneck; no production p75 has been measured here.

## UX & motion

- **Shipped — mobile header reflow.** Phone widths use the brand mark and compact,
  44px touch targets; the menu panel respects the device's bottom safe area.
- **Shipped — unverified cosplay desk disabled.** Its seed-only page is removed from
  the homepage, hub grid, footer, mobile menu and sitemap until a verified source is
  connected.
- **Shipped — one motion vocabulary.** Grid entrances, skeleton pulses, the live
  badge and the ticker all read their timing from tokens in `globals.css`
  (`--motion-grid-*`, `--motion-enter-ease`, `--motion-skeleton-cycle`), and every
  loop is off under `prefers-reduced-motion`.
- **Shipped — route-specific skeletons** (`route-skeleton.tsx` plus each route's
  `loading.tsx`), so a slow provider shows the shape of the page it is filling.
- **Shipped — keyboard paths**: `Cmd/Ctrl + K` search, `Esc` dismiss, arrow
  navigation inside the palette, a skip link, and a `:focus-visible` ring on
  every interactive element.
- **Shipped — theme contrast guard.** `scripts/check-theme-contrast.mjs` checks
  solid text, muted text and accent tokens against dark and light surfaces in CI.
  Light-mode muted text has its own stronger alpha steps; the muted text on the
  dark-theme paper section is also lifted. The lightest muted token was darkened.
- **Open — visual QA.** Automated token checks do not replace browser sampling of
  all component states, or a screen-reader/accessibility audit.

## Automation

- **Shipped — CI** (`.github/workflows/ci.yml`): install, lint, typecheck and
  build on every push to `main` and every pull request.
- **Shipped — scheduled board sync** (`.github/workflows/sync.yml`): calls
  `GET /api/esports/sync` every six hours, which forces every provider read and
  the team extractors, and exits quietly when `CRON_SECRET` is not set.
- **Shipped — source health** at `/status` and in the sync response: each
  provider and each extracted page reports its own rows and failure note.
- **Shipped — failure and empty-roster alerts.** The sync endpoint returns 503
  for configured-provider errors, failed team pages, zero-row parses or stats
  errors; the scheduled workflow posts the report to Discord when configured.
- **Shipped — run summaries and retained reports.** Each scheduled run writes a
  GitHub Actions summary and archives its response for 30 days, including degraded
  and failed runs.
- **Shipped — Node 24 action runtimes.** CI uses `actions/checkout@v5` and
  `actions/setup-node@v5`; sync reports use `actions/upload-artifact@v6`, removing
  the Node 20 deprecation warning from the workflow actions.
- **Open — production observation.** Add `CRON_SECRET` and
  `DISCORD_SYNC_WEBHOOK` to GitHub Actions secrets, then review the scheduled run
  history over time. No week of production sync health is claimed yet.

## SEO & data

- **Shipped — per-route cards.** Articles, authors, teams and the division each
  render their own Open Graph and Twitter image from the brand mark
  (`src/lib/og.tsx`, `src/lib/editorial-social-image.tsx`), with alt text and a
  canonical URL on every route.
- **Shipped — structured data**: `Organization`, `NewsArticle` +
  `BreadcrumbList`, `SportsTeam` with athletes and coaches.
- **Shipped — sitemap and robots** driven by live state: the transfers entry
  disappears with the feed, the empty Gaming & tech desk is withheld until it has
  an article, and pages without a trustworthy timestamp omit `lastModified` rather
  than claiming a fresh edit on each regeneration. The division's timestamp follows
  scraper health rather than `now`.
- **Shipped — web app manifest** (`src/app/manifest.ts`) and an
  `apple-icon.tsx` rendered from the same mark, so a home-screen tile and a
  crawler both get the brand rather than a fallback.
- **Shipped — Search Console verification hook.** Set
  `GOOGLE_SITE_VERIFICATION` to publish Google's ownership meta tag; sitemap
  submission and index coverage still require an owner to use Search Console.
- **Shipped — provider tournament standings.** `/leagues` reads PandaScore's
  all-plans tournament standings endpoint, normalizes group/bracket rows, preserves
  tied ranks, caches results, and shows per-title filters and source attribution.
  It does not relabel event ranks as circuit points.
- **Open — circuit points and invite states.** PandaScore exposes event standings,
  not the VCT regional points, Dota invite states, Valve regional rankings, or
  cross-season MPL points described in `/stats`. Those still need an authorized
  source that publishes those exact values.

## Developer experience

- **Shipped — one extraction boundary.** Liquipedia, VLR.gg and HLTV all reduce
  to `TeamProfile` before anything above them sees a payload
  (`src/lib/esports/web-extractors/`), and one shared fetch path owns the
  User-Agent, per-host spacing, timeout and 429 handling.
- **Shipped — parser versioning.** Every cache key carries its parser version, so
  a fixed parser is not stuck behind a stale snapshot for its whole window.
- **Shipped — typography and tokens documented** in `DESIGN.md`; extraction and
  provider behaviour in `docs/content-pipeline.md`.
- **Shipped — parser fixtures.** `npm test` exercises HLTV, Liquipedia and VLR
  extraction against checked-in response fixtures without contacting those sites.
- **Shipped — lockfile-backed ESLint.** `eslint` `10.16.0` and
  `eslint-config-next` `16.4.6` are exact `devDependencies`, so `npm ci`
  installs the linter and `npm run lint` is a plain `eslint .`.

## Waiting on an operator

These production checks and data sources need operator access or configuration:

- `TEAM_EXTRACTOR_TARGETS` — more team pages to read.
- `WORDPRESS_API_URL`, `WORDPRESS_WEBHOOK_SECRET` — the headless CMS.
- `PANDASCORE_TOKEN` — fixtures and tournament windows.
- An authorized source for circuit points/invite states — PandaScore event
  standings are now live, but do not contain the circuit-level values.
- `CRON_SECRET` and `DISCORD_SYNC_WEBHOOK` — GitHub Actions secrets for scheduled
  sync and Discord failure alerts.
- `GOOGLE_SITE_VERIFICATION` — a Search Console owner must provide the HTML
  verification token; sitemap submission and index coverage are still manual.
- A production social-preview debugger/account — required for real platform unfurl
  checks; metadata in source alone is not proof of a live unfurl.
- `TRANSFERS_FEED_URL` — a verified roster-change feed; until then the tab stays
  switched off by design.

## Recommended next sequence

The remaining work is a mix of operator gates, production evidence and manual QA:

1. **P0 — set a stable session secret.** Configure `AUTH_SECRET` in production
   before promoting signup; do not rely on the instance-generated fallback.
2. **P0 — use shared profile storage.** Configure Upstash and confirm account
   profiles survive redeploys rather than depending on the container filesystem.
3. **P0 — verify account durability.** Exercise signup, sign-in, preferences and
   bookmarks across a redeploy and separate instances before calling accounts durable.
4. **P0 — configure scheduled sync.** Add matching `CRON_SECRET` values to the
   deployment and GitHub Actions; add `DISCORD_SYNC_WEBHOOK` if alerts are wanted.
5. **P0 — observe scheduled sync.** Dispatch the workflow, then review seven days
   of summaries and retained reports before calling production sync healthy.
6. **P1 — establish a field-performance baseline.** Aggregate Web Vitals by route
   and coarse device class for at least 28 days; one 4.3-second PandaScore read is
   not a user-facing p75 or a reason to change the homepage.
7. **P1 — sample responsive layouts.** Capture the documented 320, 375, 768, 1024
   and 1440 CSS-pixel widths and record any overflow or clipped content.
8. **P1 — verify visual accessibility states.** Check 200% text, both themes,
   reduced motion and keyboard paths against the rendered pages.
9. **P1 — run assistive-technology QA.** Use VoiceOver on representative routes;
   automated token and DOM checks are not a screen-reader audit.
10. **P1 — verify Search Console ownership.** Provide `GOOGLE_SITE_VERIFICATION`
    and submit the sitemap from the owner's Search Console account.
11. **P1 — review indexing.** Check Search Console coverage, canonicals and excluded
    routes after verification; do not infer indexing from source metadata alone.
12. **P1 — test live social unfurls.** Use platform debuggers to verify real Open
    Graph cards; generated metadata is not proof of a live platform fetch.
13. **Shipped — narrow public diagnostics.** `/api/health` keeps deployment setup
    and per-entry cache keys behind revalidation authorization; the anonymous body
    retains the board summary, counts and aggregate cache state.
14. **P2 — source circuit points and invite states.** Obtain documented, licensed
    data for the exact competition values, with attribution and update cadence.
15. **P2 — enable roster transfers only from a verified feed.** Record provenance
    and fallback behavior before configuring `TRANSFERS_FEED_URL`.
16. **Shipped — lock lint dependencies.** `eslint` `10.16.0` and
    `eslint-config-next` `16.4.6` are pinned exact in `devDependencies`, the
    lockfile was regenerated by npm, and `npm run lint` runs `eslint .`.
17. **P2 — extend deterministic auth and sync coverage.** Keep health/sync response
    contracts and auth failure/recovery cases fixture-driven and offline.
18. **P3 — select a CMS only when the editor workflow requires one.** Keep verified
    seed content until ownership, roles, preview and migration requirements are clear.

Items 1–5, 10–12, 14–15 and 18 need operator access, production evidence or an
authorized source; the remaining QA and coverage items need their stated browser,
device or test environment. Do not mark them complete without that evidence.


## Still open

_Status after the skeleton and drill pass:_ every batch item that could be
finished without operator access is done, and the *Shipped* sections below record
when. What is left is blocked by the environment, not by a decision:

- **Prune oversized pubmats.** `public/images/*.png` still holds several files
  over 3 MB. `Pubmat` already serves sized variants, so no page waits on them;
  re-encoding needs a machine with an image encoder.
- **Reproduce the Engine suite locally.** `engine.lock.json` pins
  `cf6c687…`, and CI checks that revision out, verifies the pin and runs its
  Rust, SDK and WebAssembly tests before site verification. This environment has
  no Rust or `wasm-pack` toolchain, so an Engine failure can only be reproduced
  in CI until one is installed.
- **Landmark and heading audit.** One `h1` per route and a labelled `<nav>` per
  landmark can only be asserted against a built page in a browser.

Everything that needs a secret, a licensed source or production evidence stays
under *Waiting on an operator* above.


## Shipped — the lint lock pass

- **Lint runs from the lockfile.** `eslint` `10.16.0` and `eslint-config-next`
  `16.4.6` are exact `devDependencies`, `package-lock.json` was regenerated by
  npm (it also records the root `engines` field it was missing), and
  `npm run lint` is a plain `eslint .` instead of a pinned `npm exec` download.
  The resolver in `eslint.config.mjs` now finds the installed config.
- **No dead lint binding.** The unused `originalSet` in the shared-store test is
  gone, so lint reports no warnings.
- **The Engine checkout is out of lint scope.** CI checks the Engine out into
  `.engine-source/`, and flat config no longer skips dot-directories, so
  `eslint .` was reading the Engine's own scripts and failing the *Verify* step
  on `@next/next/no-assign-module-variable`. `eslint.config.mjs` now ignores
  `.engine-source/**`; `npm run verify` passes with that checkout present, which
  is the state CI lints in.


## Shipped — latest pass

- **One entity tag for the board routes.** `src/lib/etag.ts` builds the tag and
  matches `If-None-Match` (weak tags and comma-separated lists included) for
  `/api/matches`, `/api/stats`, `/api/tournaments` and `/api/ticker`; the ticker
  client sends the tag it already holds, so an unchanged window costs no payload.
  Those routes answer `304` instead of a body, so they lose the file-level
  prerender and keep their cache window in `Cache-Control`.
- **Validated filters on every hub.** `/tournaments` now uses the same
  `allowedValue` guard as its metadata, so a hand-typed `?title=` or `?status=`
  falls back to the unfiltered circuit instead of an empty list.
- **Calendar date presets.** `/events` accepts `?when=month|30d`, measured from
  the desk's reference instant in `src/lib/event-window.ts`, so a preset link
  shows the same window on any device; a hand-typed value falls back.
- **Public-status assertion in CI.** The scheduled sync fails when
  `/api/health` answers anything but `detail: "public"`, or includes a `setup`
  block, to a caller without the revalidation secret.
- **Newsroom sitemap timestamp.** `/news` carries `lastModified` from its newest
  story. `/authors` still has none: a byline has no source timestamp.
- **Final lint warnings cleared.** The division page's brand mark and the pubmat's
  unknown-size fallback both go through `next/image`, so no `no-img-element`
  warning is left.


## Shipped — one day, warmth and the strip's contract

- **A day is its own calendar view.** `/events?day=YYYY-MM-DD` (validated in
  `src/lib/event-window.ts`, `Date` roll-over refused) wins over a preset, is in
  the canonical URL, states that the rest of the calendar is hidden, and has its
  own empty state.
- **The ticker payload is a contract, not route code.** `tickerPayload` in
  `src/lib/board-payload.ts` caps upcoming rows at eight and passes live rows
  through, so the shape a poller depends on is asserted in `npm test`.
- **Warmth is reportable.** `/api/health` returns `warmerAt`, the last read this
  instance completed, computed from the cache entries; the scheduled sync prints
  it beside the board's `degraded` state and the sync's own `ok`.
- **No false alarms for instance variance.** A `degraded` health report with a
  healthy sync warns instead of failing: the two requests can land on different
  instances, so a mismatch is not proof of a fault. The hard gates stay the ones
  that depend on configuration alone (`detail: "public"`, no `setup`).
- **One tag shape.** `boardEtag` always carries a placeholder per filter, so an
  unfiltered read has one tag (`"matches-<read>-all"`) instead of a shorter one.
- **The palette announces the group.** Keyboard moves that cross a group boundary
  are announced, not only the option's own label.


## Shipped — the search pass

- **The search fields actually search.** `/matches`, `/events` and
  `/tournaments` parse the FilterBar's `q` against the rows they print — team
  names, tournament and title on the board; name, venue, city and blurb on the
  calendar; name, summary and title on the circuit — and the result count names
  the query, as `/news`, `/stats` and `/leagues` already did.
- **A day is a chip.** `?day=` on `/events` joins the removable filter chips
  (`FilterBar`'s `extraFilters`), so the chip and "Clear filters" both remove
  the day view alongside every other filter.
- **Calendar rows link to their day.** `eventDayHref` in
  `src/lib/event-window.ts` builds the `/events?day=` link each homepage
  calendar row points at; an unparseable date falls back to the whole calendar.
- **The schema stops claiming every event.** `eventsJsonLd` emits `organizer`
  only when an event's own record names one: the three Avante-hosted dates
  carry it, and third-party tournaments on the calendar do not.
- **BreadcrumbList on `/gaming-tech`**, matching the other hubs.
- **Health reports the shared cache.** `/api/health` adds `cacheShared`,
  whether the Redis-backed shared layer is active, beside `warmerAt`.
- **The sync reports ticker rows.** `matches` still counts the whole board; the
  new `ticker` figure counts only what the strip would show (live plus the
  eight-row upcoming cap), and the scheduled workflow fetches `/api/ticker` to
  assert its payload shape — a row mismatch warns instead of failing, because
  the two reads can land on different instances.
- **One verify command.** `npm run verify` now includes lint, and CI runs it as
  a single step ahead of the JS budget.
- **Route inventory states declared windows.** Pages that read `searchParams`
  are labelled `Dynamic (params)`, with the page's declared revalidation window
  beside it, and `docs/routes.md` says the index is read from page source.


## Shipped — the media and contract pass

- **Below-fold media stays out of the way.** `Pubmat` carries `fetchPriority`,
  and the standard card grid requests its image at low priority, so the lead
  image keeps its place as the LCP candidate. The header's two fixed-size crest
  images gained `sizes`, so the wordmark's srcset is no longer sized for a
  1920px viewport. The `/about` portfolio grid the backlog described no longer
  exists — the page was rebuilt without an image grid — so that half of the
  item retired.
- **The palette's scorer is not in the eager chunk.** `fuzzy-search.ts` is
  dynamically imported on the first open of the palette; until it lands, a
  plain substring match ranks results, and the list re-ranks the moment it
  arrives.
- **The gsap audit is closed.** `smooth-scroll.tsx` is the only static importer
  of gsap/ScrollTrigger left; `reveal.tsx` and `parallax-media.tsx` already
  dynamically import both, so gsap ships with the smooth-scroll chunk alone.
- **Route payload contracts are asserted.** `npm test` invokes `/api/matches`,
  `/api/stats`, `/api/tournaments`, `/api/ticker`, `/api/health` and
  `/api/esports/sync` with every provider read stubbed to fail, and asserts the
  keys the UI reads, the 401 for an anonymous sync caller, and that the public
  health snapshot stays public. The fixture is the failure shape itself: empty
  rails, a `generatedAt`, and consistent counts.
- **`eventDayHref` is asserted** in the calendar preset test, alongside the
  window and day-validation checks.


## Shipped — the skeleton and drill pass

- **Each skeleton is its route's shape.** `/stats` paints the three panels in
  the order the page prints them — recent team records, the circuit frames, then
  the OpenDota tables — instead of a generic two-table panel, and
  `TableSkeleton` takes the real table's column count, so a four-figure record
  row no longer becomes a two-figure one. `/status` counts the rows each section
  holds (5, 4, 4), shows the environment line under each name, and paints the
  callback panel and the closing note; `/matches` gains the footer note. The page
  no longer reorders or shrinks under the reader when the providers answer.
- **The revalidation drill proves refusal, not only success.** The manual
  workflow reads `GET /api/revalidate` first and stops when the deployment
  reports itself unconfigured (its secret and the repository's do not match),
  probes a wrong secret for `401` and an off-site path for `400`, and only then
  issues the real request, writing all four results to the step summary.
- **The backlog states what is actually left.** The three remaining items —
  pubmat re-encoding, the lint dependency lock and the landmark/heading DOM
  test — are listed with the environment each one needs, and what earlier passes
  finished stays in its own section instead of in a "next" list.



## Shipped — the environment inventory pass

- **A variable the code reads cannot be missing from `.env.example`.**
  `scripts/env-inventory.mjs` lists every `process.env` read with the file that
  reads it, and `--check` — which `npm run verify` now runs — fails when one is
  not documented as an assignment there, rather than as a prose mention. It found
  seven that were not: the `PandaScore` token alias, `KV_REST_API_URL` /
  `KV_REST_API_TOKEN` and the auth aliases (`AUTH_GOOGLE_ID`,
  `AUTH_GOOGLE_SECRET`, `APPLE_CLIENT_ID`, `AUTH_APPLE_ID`,
  `AUTH_APPLE_SECRET`). A documented variable the code no longer reads is
  printed as a note, not a failure: deleting it is a judgement, not a bug.
- **The checks are written down.** `README.md` gains a *Checks & workflows*
  section naming what each script asserts, so the chain `verify` runs and the two
  workflows that are not per-push (`sync.yml`, `revalidate.yml`) are readable
  without opening them.


## Shipped — the landmark audit pass

- **One `h1` per route is now asserted against the built app, not read out of
  source.** `scripts/dom-audit.mjs` (`npm run audit:dom`) starts `next start`
  with providers disabled, serves every static route from `docs/routes.md`, and
  samples each dynamic `[slug]` route from `sitemap.xml`, then fails when a
  page ships zero or several `<h1>` elements or an unlabelled `<nav>`. It runs
  in CI after the verify step, so the DOM test the backlog had marked blocked on
  "a machine that can run the build and a browser" is closed: CI is that
  machine, and the audit needs no browser.
- **Two environment-blocked items remain**: pubmat re-encoding (needs an image
  toolchain here) and the lint dependency lock (needs npm to regenerate
  `package-lock.json`).


## Shipped — the first audit verdict

- **The audit earned its keep on its first run.** It failed `/` for shipping
  zero `<h1>` elements: every hub gets its heading from `PageHeader`, but the
  homepage's sections all used `SectionHeading`, whose heading is an `h2`.
  `SectionHeading` now takes `as` (`h1`/`h2`, default `h2`), and the homepage's
  newsroom section renders the page's one `h1`. Every other route already
  passed, as did the labelled-nav check.
- **The audit's dynamic samples stay local.** The sitemap's `<loc>` entries are
  absolute against the deployment host, so the first run sampled production
  URLs; the audit now keeps only the path and serves it from its own server.
- **The audit asserts the document too**: exactly one `<main>` landmark and a
  `lang` on `<html>` per route, beside the `h1` and nav checks.

## Open — next batch (ready for `go next`)

Code-addressable, verified against the current sources. What needs an operator
or a toolchain stays out of this list.

### Performance

1. `src/components/route-skeleton.tsx` + `src/app/leagues/loading.tsx` — a
   standings-table skeleton variant (grouped tables with rank/team/played/
   points columns and a per-table heading) replacing the generic fallback.
2. `src/components/route-skeleton.tsx` + `src/app/tournaments/loading.tsx` — a
   circuit-card variant matching `TournamentCard`'s header row, definition list
   and bracket placeholder, so the grid does not reflow when providers answer.
3. `src/components/route-skeleton.tsx` + `src/app/events/loading.tsx` — a
   calendar variant matching `EventList`: month label, date column rows and a
   status-badge slot.
4. `src/app/api/search/route.ts` — the palette index sets no cache policy: give
   it an entity tag and `public, s-maxage=120, stale-while-revalidate=300`, and
   answer `304` like the board routes, so a poller or repeat open costs nothing.
5. `src/components/command-palette.tsx` — prefetch `/api/search` when the
   trigger is first focused (idle callback), so opening the palette does not
   wait on the index read it currently starts only on open.

### UX & Motion

6. `src/components/event-list.tsx` — give each month `<section>` an
   `aria-labelledby` pointing at its month `h2` (id per month key), so the
   region is announced by the month it shows.
7. `src/components/site-footer.tsx` — wrap the link groups in
   `<nav aria-label="…">` elements so the footer exposes landmarks with the
   same labelling the header already has.
8. `src/components/filter-bar.tsx` — label the chips list
   (`aria-label="Active filters"`) so a screen reader names the region before
   reading the chips.
9. `src/components/match-card.tsx` — give the live pulse a visually hidden
   "Live" label beside its `aria-hidden` marker, so the state is text, not
   colour and motion alone.
10. `src/components/data-freshness.tsx` — include the board's `degraded` state
    in the stamp's accessible text, so a stale snapshot is announced, not only
    shown.

### Data & Automation

11. `tests/web-extractors.test.mjs` — extend the route contract tests with an
    entity-tag round trip: second call carrying the first response's
    `If-None-Match` answers `304` with no body for `/api/matches` and
    `/api/ticker`.
12. `tests/web-extractors.test.mjs` + `tests/fixtures/` — a malformed
    WordPress fixture asserting the sanitization contract: `stripHtml` removes
    script and style bodies, `decodeEntities` round-trips, and
    `mapWordPressPost` returns `null` for a partial post instead of rendering
    half a story.
13. `.github/workflows/sync.yml` — print the health response's `cacheShared`
    beside `warmerAt` in the step summary, so instance-sharing is visible in
    the scheduled run's record.
14. `scripts/dom-audit.mjs` — assert the `<html lang>` value starts with `en`
    (the desk publishes `en-PH`), not merely that the attribute exists.

### SEO & Accessibility

15. `src/app/manifest.ts` — shortcuts cover only News, Matches and Events: add
    `/leagues`, `/stats`, `/tournaments` and `/teams` so a home-screen jump
    reaches every competition desk.
16. `src/lib/structured-data.ts` + `src/app/events/page.tsx` — each
    `SportsEvent` item's `url` is the calendar root today; make it the event's
    own deep link (`/events?day=<start>` via `eventDayHref`) so the markup
    links the same view the page's rows do.
17. `src/app/transfers/opengraph-image.tsx` — a generated card like the other
    desks have, so a shared transfers link stops falling back to the root
    image (the desk stays off until a feed exists; the card still renders).
18. `src/components/title-filter-bar.tsx` — confirm it offers the same
    removable-chip and clear-affordance behaviour `filter-bar.tsx` shipped, and
    port whatever it lacks, so no hub keeps a weaker filter bar.

### Developer Experience

19. `docs/content-pipeline.md` — document the JSON route contracts the tests
    now assert (payload keys, `304` behaviour, the sync's 401/503), so an
    operator knows the poller surface without reading the tests.
20. `README.md` — name `npm run audit:dom`'s local invocation (`npm run build`
    first) beside the existing check table's entry, with what a failure means
    for a writer editing a page.


## Shipped — the twenty-item batch

- **`/leagues` has its own skeleton.** `route-skeleton.tsx` gains a `leagues`
  kind that paints grouped standings tables (heading, source note,
  rank/team/played/points rows) instead of reusing the tournaments card shape;
  `leagues/loading.tsx` uses it.
- **`/events`' skeleton matches `EventList`.** The fallback now paints the
  calendar's real shape — month heading beside borderless rows with a date
  column, name, venue line, blurb and badge slot — instead of card grids.
- **`/tournaments` needed nothing.** Its skeleton already mirrored
  `TournamentCard`; the roadmap item was stale and is retired.
- **`/api/search` answers the same tag contract as the board routes.** It
  already set a `s-maxage=300` window (the earlier audit read it wrong); it now
  also sets an entity tag derived from the board read and answers `304`.
- **The palette prefetches its index.** `loadIndex` is one guarded read,
  started by hover or focus on the trigger before the palette opens, so opening
  it no longer waits on the index fetch.
- **The calendar's month regions are labelled.** Each `<section>` points
  `aria-labelledby` at its month `h2`.
- **The footer exposes landmarks.** The desks, studio and follow groups are
  wrapped in labelled `<nav>` elements, symmetric with the header.
- **The filter chips list is named.** `aria-label="Active filters"` on the
  chips `<ul>`.
- **Two items needed nothing.** The live badge is already textual
  (`StatusBadge` prints "Live" beside its dot), and `DataFreshness` already
  announces degradation ("No provider data"); both roadmap items retired.
- **`title-filter-bar` needed no port either.** It is the global title strip,
  not a hub filter bar — its pills are links and need no chips or clear
  control; verdict recorded.
- **The entity-tag round trip is asserted** for `/api/matches`, `/api/ticker`
  and `/api/search`: the second call carrying the first response's tag answers
  `304`.
- **The CMS boundary is tested.** `stripHtml` removes script and style bodies,
  `decodeEntities` round-trips numeric and named entities, and
  `mapWordPressPost` returns `null` for a partial or empty post instead of
  rendering half a story.
- **The sync summary prints `cacheShared`** beside the instance's last read, so
  instance-sharing is visible in the scheduled run's record.
- **The audit asserts the language value**, not just the attribute: `<html
  lang>` must start with `en`.
- **Manifest shortcuts cover every competition desk**: news, matches, leagues,
  circuits, stats, events and teams.
- **Each `SportsEvent` links its own day view** (`/events?day=<start>` via
  `eventDayHref`) instead of the calendar root every row used to share.
- **`/transfers` has a generated card** (`teamImage` layout), so a shared
  transfers link unfurls with the desk's card even while the feed is off.
- **The contracts are documented.** `docs/content-pipeline.md` lists each JSON
  route's keys and refusal behaviour; the README's audit row says a failure is
  a real structural regression and names the route.


## Shipped — the security posture pass

- **Every response carries security headers.** `next.config.ts` adds
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin` and a minimal
  `Permissions-Policy` to every route; `poweredByHeader` was already off.
- **The production image no longer runs as root.** The runner stage copies its
  files with `--chown=node:node` and sets `USER node`, since the runtime writes
  its ISR and fetch caches under `.next/cache` and nothing else needs root.
- **The bracket's headings no longer skip a level.** Round names were `h4`
  under the tournament's `h2`; they are `h3` now, and each round is a
  `aria-labelledby` region.
- **Dead code removed.** `src/components/parallax-media.tsx` was defined and
  imported nowhere — the only component in the tree with no caller — and is
  deleted. (The header crest `sizes` fix extends to the footer wordmark.)
- **The security posture is written down** in the README: headers, the
  non-root image, signed session cookies, the rate-limited auth routes, the
  validated Vitals ingest and the stripped CMS boundary.
- **Audited and already hardened, no change needed:** every table carries a
  `caption` and `scope="col"` headers; external links carry `rel="noreferrer"`;
  the Vitals ingest caps and validates its payload; session cookies are
  signed, `HttpOnly`, `SameSite=Lax`, `Secure` on https; email signup and the
  preferences endpoint validate and bound their inputs; `CountryFlag` exposes
  its country's name to assistive tech.

## Open — next batch (ready for `go next`)

The codebase is converging: what is left is narrow and the operator-gated work
(secrets, licensed sources, real screenshots, device and screen-reader QA)
stays out of this list.

### Performance

1. `src/components/team-badge.tsx` — memoise the dark-crest luminance sample
   per logo URL in a module-level map, so a grid of thirty badges samples each
   crest once instead of on every render and navigation.
2. `src/components/smooth-scroll.tsx` — react to `prefers-reduced-motion`
   changing at runtime: listen for the media query's `change` event and tear
   Lenis down (or bring it back) without a reload.
3. `src/components/route-skeleton.tsx` — the `team` kind still paints two
   generic match grids; give it the profile's real order — identity row, roster
   table rows, staff groups, next-up and results rows.

### UX & Motion

4. `src/components/live-ticker.tsx` — the horizontal strip is a scrollable
   region reachable only by pointer on desktop; give its scroll container
   `tabIndex={0}` and an accessible name so keyboard readers can scroll it.
5. `src/components/reveal.tsx` — verify the `IntersectionObserver` unobserves
   after an element enters (one-shot), so settled sections stop being measured
   on every scroll frame; fix it if it keeps observing.
6. `src/components/email-auth-form.tsx` — audit the email and password fields'
   `autoComplete` values (`current-password` / `new-password` per form), and
   keep the reveal toggle compatible with password managers.

### Data & Automation

7. `scripts/dom-audit.mjs` — parse every inline `application/ld+json` block on
   each audited route and fail when one is malformed JSON, so schema breakage
   is caught by the same run that checks landmarks.
8. `tests/web-extractors.test.mjs` — contract tests for `/api/performance`
   through the same route-invocation harness: an oversized body answers `413`,
   an invalid metric `400`, a valid sample `204`.
9. `src/lib/auth/oauth.ts` — verify the OAuth CSRF `state` cookie is `HttpOnly`
   and `SameSite=Lax`, bounded in TTL, and compared timing-safely on callback;
   fix whatever is missing.

### SEO & Accessibility

10. `src/app/manifest.ts` — add `id: "/"` so the installed app's identity is
    stable if the manifest's other fields ever change.
11. `src/components/bracket-snapshot.tsx` — the round regions are labelled;
    follow up by asserting the bracket's live badge and "Final" states stay
    textual in the audit (no colour-only status).

### Developer Experience

12. `package.json` — declare `"engines": { "node": ">=22" }` so local installs
    match the pinned CI and Docker runtimes.
13. `src/app/teams/[slug]/page.tsx` — at 605 lines it is the largest page;
    extract the roster table and staff groups into
    `src/components/team-roster.tsx` and `src/components/team-staff.tsx` so the
    page reads as composition.
14. `src/components/account-menu.tsx` — same treatment at 417 lines: split the
    drawer shell from the preference rows into two files under
    `src/components/account/`.

HSTS remains host-configuration, not application code: the platform that
terminates TLS owns it.


## Shipped — the fourteen-item batch

- **CI caught the audit's own bug first.** The previous pass's edit to
  `scripts/dom-audit.mjs` left `locs` undefined and `xml` unused; lint failed
  the Verify step before anything else could run. Fixed, and the audit now also
  parses every inline `application/ld+json` block per route and fails on
  malformed JSON.
- **The crest luminance sample is remembered.** `team-badge.tsx` keeps one
  verdict per logo URL in a module-level map, so a standings table or directory
  grid samples each crest once instead of drawing a canvas per render.
- **Smooth scroll follows the reader's setting live.** `smooth-scroll.tsx`
  tracks the `prefers-reduced-motion` media query and tears Lenis down (or
  brings it back) without a reload when it changes mid-session.
- **The ticker strip is keyboard-reachable.** Its scroll container takes focus
  (`tabIndex={0}`) with a visible focus ring and an accessible name, so a
  pointer is no longer the only way to see the matches it hides.
- **The team profile skeleton paints the page's real order** — identity row,
  six roster cards with portrait slots, then fixtures and results grids —
  instead of two generic match grids.
- **The OAuth state comparison is constant-time.** `lib/auth/oauth.ts` compares
  the callback's state with `timingSafeEqual` after a length check; the state
  cookie itself was already `HttpOnly`, `SameSite=None` on https (Apple's form
  POST requires it), bounded to ten minutes.
- **The manifest identity is pinned** (`id: "/"`), and `package.json` declares
  `engines.node >= 22` to match CI and the Docker pin.
- **The Vitals ingest is tested**: 204 for a valid sample, 413 over the cap,
  400 for an unknown metric, negative value, unknown rating, a query string and
  an off-site path.
- **The two largest files are split.** `teams/[slug]/page.tsx` (605 lines)
  shrinks to 504 by moving the roster grid into `components/team-roster.tsx`
  and the staff groups into `components/team-staff.tsx`;
  `account-menu.tsx` (417 lines) shrinks to 317 by moving the signed-in
  preference rows into `components/account/preferences.tsx`. JSX moved, not
  redesigned.
- **Two items needed nothing.** `reveal.tsx` already observes once
  (`ScrollTrigger` runs with `once: true`), and `email-auth-form.tsx` already
  carries the right `autoComplete` values with a manager-friendly reveal
  toggle; both retired.


## Shipped — the exhaustion audit

- **CI is green on the whole previous batch** (`fbb4301`): lint, tests,
  typecheck, build, the DOM audit and the JS budget all passed in 52 seconds.
- **The audit swept the last unread components** — `source-indicator`,
  `breaking-rail`, `hub-grid`, `roster-avatar`, `creator-card`,
  `player-portrait` — and the auth routes (`callback`, email `signin`,
  `signout`), the theme toggle, follow and bookmark buttons, and the RSS route.
  All of them already do the right thing: monogram fallbacks on every portrait,
  accessible names on every control, `aria-pressed` on every toggle, uniform
  sign-in failures that do not reveal whether an address exists, OAuth
  failures redirected safely with the state cookie cleared, and an RSS feed
  with a cache window.
- **One real finding, fixed.** `PlayerPortrait` rendered a 112px source at
  32–56px without `sizes` — the same srcset mismatch the header and footer
  marks had — and now declares its rendered size.
- **The code-addressable backlog is exhausted.** Every item the audit has
  produced across these passes is shipped or retired, and the checks (verify,
  tests, contrast, environment inventory, route inventory, DOM audit, JS
  budgets) hold the ground that is left. What remains needs an operator or a
  toolchain this device does not have: pubmat re-encoding, the lint dependency
  lock, real manifest screenshots, Search Console verification and submission,
  a week of production sync and Web Vitals evidence, licensed sources for
  circuit points and transfers, and device/screen-reader QA. A future `go
  next` re-audits the tree first; it should expect to find work only where
  this record is out of date.


## Shipped — the lint-lock unlock

- **The lint dependency lock no longer needs a local checkout.** The item was
  gated on "an npm-capable checkout", and CI is one: a new
  `.github/workflows/lock-lint.yml` (dispatch-only) pins `eslint@10.16.0` and
  `eslint-config-next@16.4.6` into `package.json` and the lockfile, runs
  `npm run lint` against the installed toolchain — twice, once with the pinned
  script and once after switching it to plain `eslint .` — and only then
  commits both files together, so the main workflow's `npm ci` never sees a
  `package.json` its lockfile does not cover. A failing lint commits nothing,
  and re-running finds nothing to commit.
- **To finish the item**: dispatch *Lock lint dependencies* from the Actions
  tab once, let its push land, and the next verify run proves the locked
  toolchain. The lint row in the README describes both states.

The remaining operator-gated items are unchanged: pubmat re-encoding, real
manifest screenshots, Search Console verification and submission, a week of
production sync and Web Vitals evidence, licensed sources for circuit points
and transfers, and device/screen-reader QA.


## Shipped — the re-audit pass

- **The account page no longer prints the URL's error text.** The OAuth
  callback used to carry the failure message in a `reason` parameter the
  account page echoed into its alert box — arbitrary, attacker-craftable text
  on a page that also prints the callback URIs, which is a phishing vector.
  The callback now logs its diagnostic message to the deployment logs and
  redirects with the code alone; the page maps every known code to the desk's
  own words and gives unknown codes a generic line. The code-to-message map is
  in `src/app/account/page.tsx`.
- **The account page resolves its lists.** Followed teams show the team's name
  from the catalogue and link to its page; saved stories resolve against the
  desk's file plus the CMS, showing title, author and category instead of a
  URL fragment (a story deleted from its source still falls back to its slug).
- **One suspected finding retired.** The article page passes `StatusBadge` a
  `"sources"` status that looked undefined in the badge table; reading the rest
  of the file showed it is defined. No change.
- **CI is green on the previous pass** (`7d62d6c`), and `main` is unchanged
  since — the *Lock lint dependencies* workflow still awaits its one dispatch
  in the Actions tab.


## Shipped — the boundary sweep

- **Date ranges are measured on the desk's clock.** `formatDateRange` compared
  UTC months and printed UTC day numbers while every page renders in Manila, so
  a range whose instants shared a UTC month but sat on different Manila days
  (30 Nov 17:00–20:00 UTC) printed "30–1 Dec" for one Manila day, and a
  two-Manila-day range could lose a day. It now compares Manila days and
  numbers, collapses a one-day range, and the desk-clock test asserts all four
  shapes.
- **The rate limiter cannot grow without bound.** Its eviction only dropped
  expired buckets, so a flood of one-shot addresses with live buckets would
  push the map past its 5,000-key ceiling; it now drops the oldest insertions
  as a last resort, the same policy the provider cache uses.
- **Swept and already correct:** `lib/format.ts`'s pinned timezone contract,
  `wordpress/client.ts` (timeouts, guarded parsing, empty-list degradation),
  and `auth/rate-limit.ts`'s per-address and per-IP buckets.
- **CI is green on the previous pass** (`e034067`); the *Lock lint
  dependencies* workflow still awaits its dispatch in the Actions tab.



## Shipped — the card and store sweep

- **The card mark is read once per bundled route, not per unfurl.**
  `markDataUri()` in `src/lib/og.tsx` called `readFileSync` and base64-encoded
  the SVG on every call while its own doc claimed "once per process". It now
  caches the data URI, and a missing file is cached as `null` so a broken
  deploy does not re-open it for every shared link.
- **A long team name no longer runs off the 1200×630 card.** `teamImage` set
  every name at 96px with nothing shrinking or clipping it, so a name like
  "Team Liquid Brazil" lost its last letters. It now sizes by length (96 / 72 /
  56), shrinks and clips; the kicker row and the meta figures are bounded the
  same way, and a repeated meta figure no longer collides in the React key.
- **A failed write no longer stops the store saving.** `persist()` in
  `src/lib/auth/store.ts` queued writes with a bare `.then()`: one rejection
  (a profile that cannot be serialised, a store call that throws rather than
  returning `false`) left the chain rejected for the life of the process, so no
  profile was ever written again. The queue now recovers with
  `.catch(() => undefined)` before each write, and a failed write is reported
  as `persistent: false` instead.
- **Long headlines are no longer cut mid-line.** `editorial-social-image.tsx`
  set the title at one 49px size inside a column that clips at 420px; it now
  sizes by length (49 / 42 / 35) and sets a long description at 19px.
- **Swept and already correct:** the remote-image guard in
  `editorial-social-image.tsx` (https only, gravatar or the configured CMS
  host, redirect host re-check, MIME allowlist, `content-length` and streaming
  caps, abort timeout), `lib/kv.ts` (every failure returns `undefined`, never
  throws), and `lib/auth/secret.ts` (0600 atomic write, ≥32-character floor,
  memory fallback).
- **CI was green on the previous pass** (`5a33b78`). The *Lock lint
  dependencies* workflow still awaits its one dispatch in the Actions tab.



## Shipped — the card route and crest pass

- **Every generated card is audited, not only the pages.** `scripts/dom-audit.mjs`
  now finds each `opengraph-image` / `twitter-image` in the app tree, requests
  it from the built app, and requires a 200 `image/png` whose header says
  1200×630 — a generator that throws is a 500 no page check ever sees, and an
  unfurler crops a card of the wrong size. A dynamic card reuses the same
  sitemap sample the page audit used, and an empty desk is skipped with a note.
- **Every crest asks for its rendered size.** `TeamBadge` rendered a 1080px
  source at 24–40px with no `sizes`, so every badge in every table and grid
  downloaded the intrinsic size; it now declares "24px" / "32px" / "40px" by size,
  which also covers the bracket snapshot and standings tables.
- **The ticker's scroll region is named for a reader.** The focusable strip had
  an `aria-label` and no role, which leaves the label attached to nothing; it is
  now a `group`. A title-filtered strip with no matches says so, instead of
  rendering an empty row under a "0 scheduled" counter.
- **Retired, already correct:** the palette already announces "No results" in a
  polite live region; `openGraphBase` already sets `og:image:alt`; the card
  image data URI needs no per-source cache because each card renders one image;
  and `lenis-store` holds one instance with no subscriptions to leak.
- **CI was green on the previous pass** (`6f8d9cd`). The *Lock lint
  dependencies* workflow still awaits its one dispatch in the Actions tab.



## Shipped — the palette crest pass

- **The palette shows what it already downloads.** `/api/search` has always
  carried `logoUrl` (and a story's pubmat) per item and nothing rendered it.
  The dialog now shows a 20px crest beside the label — lazy, async and
  decorative — so a reader can pick a team or a story by its mark.
- **The crest is validated before it reaches `src`.** `isSearchItem` now
  requires `logoUrl` to be a same-site path or an https URL, under 500
  characters and free of backslashes; an unvalidated field was harmless only
  while it went unrendered.
- **Retired, already correct:** `article-card.tsx` already declares `sizes` for
  the lead and the standard pubmat; `/api/search`'s payload contract is
  already asserted in `npm test` (keys, an entity tag, a `304`); the OAuth
  callback already deletes the state cookie on every branch through
  `failure()` and on success; and CI's first card audit passed (`d0176d4`), so
  every generated card answers a 1200×630 PNG.
- **The card fallback order is written down** in `docs/content-pipeline.md`.



## Shipped — the provider budget and standings pass

- **A 429 is answered on the provider's own terms.** `lib/esports/http.ts`
  retried a rate-limited request after a fixed 250ms while PandaScore sends
  `Retry-After`: the retry spent the next request of a quota that had already
  run out. `ProviderError` now carries the header as `retryAfterMs` (seconds
  or a date), the backoff waits at least that long, and a wait longer than
  three seconds ends the retries so a page serves its cached value rather than
  holding the request open.
- **A standings row links to its team page when one exists.**
  `tournament-standings.tsx` printed every team name as plain text; a
  catalogued team now links to `/teams/{id}` through `teamById`, while a
  provider-only org stays text rather than pointing at a 404.
- **The entity-tag contract is tested.** `npm test` asserts a strong tag, a
  weak tag, a comma-separated list, a stale tag and no header, plus the
  placeholder that keeps "no filter" one tag.
- **Retired, already correct:** `article-card.tsx` already declares `sizes`
  for both pubmats; `/api/search`'s payload contract is already asserted;
  the OAuth callback already clears the state cookie on every branch; and
  CI's card audit passed on `d0176d4`.



## Shipped — the unfurl and palette-row pass

- **A page without its card fails the audit.** `scripts/dom-audit.mjs` now
  asserts that every audited route ships `og:image` and `og:image:alt`; the
  card audit covers the image, not the tag that points at it. Every route that
  sets its own `openGraph` already carries both (authors, news, teams,
  leagues, matches, events, tournaments, stats, about, transfers), and the rest
  inherit the root layout's entry, so the first run should be clean.
- **A card skipped for an empty desk is counted.** The audit printed one note
  per skipped card mid-run; the summary now states how many were skipped.
- **A palette hint cannot squeeze its label.** The hint carried `shrink-0` with
  no ceiling, so a long one pushed the label out of the row; it is now capped
  at 45% and truncated.
- **Retired, already correct:** `StandingsSkeleton` and `StatsSkeleton` already
  paint their pages' order and column counts; the OAuth callback clears the
  state cookie on every branch; `article-card.tsx` declares `sizes`; and the
  search payload contract is already asserted.



## Shipped — the preview-tag pass

- **The Twitter card's own image is audited.** `scripts/dom-audit.mjs` now
  asserts `twitter:image` beside `og:image` and its alt: a page that sets the
  Open Graph card but not its Twitter twin unfurls there without a picture.
  Every route sets both — through `openGraphBase`/`twitterBase`, an explicit
  pair, or the root layout's entry — so the first run should be clean.
- **The match card's skeleton keeps its rhythm.** `MatchCardSkeleton` stacked
  its rows at a wider gap and a 20px score block where the card spaces them
  at 10px with a 24px score, so a grid shifted when results landed; it now
  matches.
- **Retired, already correct:** `breaking-rail.tsx`'s headings were already
  `h2` under the page's `h1`; and the transfer tracker cannot link a team,
  because a move carries names rather than ids — a guessed slug would point
  at a 404.



## Shipped — the payload and card-shape pass

- **A palette row is one line, whatever the CMS sends.** `/api/search` built
  each row from a provider or CMS string, so a 300-character headline
  travelled in the index and squeezed the row it shares with its badge and
  hint. Labels are now capped at 120 characters and hints at 80, cut once at
  the payload boundary; `npm test` asserts it for every row.
- **The Twitter card's shape is audited.** A small card on a 1200×630 image
  letterboxes the mark, so `scripts/dom-audit.mjs` now requires
  `twitter:card` to be `summary_large_image` on every page, beside the
  `og:image`, its alt and `twitter:image` assertions.
- **A padded tag still matches.** The tag test now covers a proxy that pads
  the header around the comma (`"stale" , "matches-…" ,`).
- **Retired, already correct:** `cached()` already records `source: "shared"`
  when it takes a newer value from Redis while local is stale; `hasEtag`'s
  per-candidate `trim()` already handles whitespace before a comma.



## Shipped — the crawler-contract pass

- **The crawler's three files are asserted in `npm test`.** `robots.ts`
  allows `/`, disallows `/api/`, `/account` and `/status`, and points at an
  absolute sitemap whose host matches `host`; `manifest.ts` keeps `id`,
  `start_url`, `scope`, seven shortcuts that are same-site with names, and the
  brand mark as its icon; `sitemap.ts` submits no `/account`, withholds
  `/transfers` while `TRANSFERS_FEED_URL` is unset, makes every entry
  absolute, and submits no page twice — the division appears once, under
  `/teams/avante-esports`, rather than under its catalogue id. The catalogue
  has no `avante-esports` team row, so the explicit division entry is the
  only one.
- **The suite is the crawler's whole picture**: what is listed, what is
  withheld while it is switched off, and what an installed app is called.



## Shipped — the calendar and crest-link pass

- **A month-crossing range reads as one.** `event-list.tsx` printed
  "30–2" under a "November" heading for 30 Nov – 2 Dec: the reader cannot
  tell which 30 and which 2. The start day stays the big figure and the
  month line now reads "Nov – Dec 2"; a same-month range is unchanged.
- **A record row links to its team when the team has a page.**
  `recent-team-form.tsx` printed every name as text; a catalogued team now
  links to `/teams/{id}`, while a provider-only org stays text rather than
  pointing at a 404 — the same rule standings follows.
- **The unfurl's headline is audited.** `scripts/dom-audit.mjs` now requires
  `og:title` on every page, beside the image, its alt and the Twitter tags.
- **Left open knowingly:** `og:url` is not asserted yet, because the root
  layout's entry carries no `url` and `/status`, `/teams`, `/gaming-tech`
  and `/account` inherit it — each needs its own canonical first, or the
  unfurl would claim the homepage address for a different page.




## Shipped — the canonical-address and boundary-test pass

- **`og:url` is now audited, because every page carries its own.** The root
  layout's `openGraph` gained `url: "/"`, and `/status`, `/teams`, `/account`
  and `/authors` — the pages that set a canonical but no card — each build
  their entry from `openGraphBase`, so a shared link names that page's address
  rather than the homepage's. `scripts/dom-audit.mjs` also requires
  `og:description` and `twitter:title`.
- **The calendar's date column is a function.** `eventDayParts` in `format.ts`
  returns the figure and caption for one event; `event-list.tsx` renders it and
  `npm test` pins the month-crossing shape so "30–2" cannot return.
- **A bare tag matches.** `hasEtag` also accepts a tag a hand-written poller
  sends without its quotes.
- **The `/leagues` skeleton already matched.** A standings table has at most
  four columns (rank, team, W–L, game W–L–T) and the skeleton paints four; the
  "five columns" item was wrong and is retired. `/status` states the board
  cache's freshness windows beside the cache row, and already printed when it
  read ("Checked" in its header band), so that item was retired too.
- **Boundaries that read the environment at load are tested in `npm test`:** a
  forged, truncated or empty session cookie is refused; a profile store that
  cannot write keeps serving from memory and reports `persistent: false`; the
  CMS client returns an empty desk for a non-JSON body, a timeout and an
  object where a list belongs; `ESPORTS_LIVE=0` makes the extractors answer
  empty without a single outbound request.
- **`lock-lint.yml` proves the toolchain against a build.** After pinning it
  runs `npm ci`, `npm run build` and `npm run audit:dom` before committing.
- **README** has a "what ships where" table in section 8.
- **Not done, with the reason:** `docs/js-budgets.json` is unchanged — lowering
  a ceiling needs a measured build and this pass could not read one; the
  scheduled CI step prints the figures with `--report` semantics on failure.
- **Not code-addressable here, still open:** operator secrets, licensed
  sources, pubmat re-encoding, real manifest screenshots, Search Console, the
  lint-lock dispatch, production evidence windows and device/screen-reader QA.


## Shipped — the unskipped pass

- **CI runs the whole backlog.** Every commit since `442384e` carried
  `[skip ci]`, so the new tests and audit assertions had never been executed.
  This push is deliberately unskipped: `npm test` now runs the session-forgery,
  CMS-boundary, `ESPORTS_LIVE`, desk-clock, crawler-contract and entity-tag
  suites, and the DOM audit asserts the unfurl tags for the first time.
- **The audit's unfurl assertions were made honest before that run.** Twitter
  falls back to the Open Graph fields when `twitter:title` is absent, so the
  audit no longer demands it — the page was never wrong, the assertion was. A
  `noindex` page (`/account`, `/status`) is exempt from the unfurl fields
  entirely, and the closing summary now states how many pages, cards and
  skipped cards were checked.
- **Four hubs gained their Twitter card.** `/transfers`, `/teams`, `/authors`
  and `/gaming-tech` set `twitterBase` with the root card, so a shared link
  unfurls with a picture on X instead of a bare link.
- **The standings skeleton paints the rank column.** `TableSkeleton` takes a
  `rank` flag; `/leagues` uses it, so the fallback shows `Rank | Team | W–L |
  Game W–L–T` in the real table's order.
- **The sitemap test asserts the gaming & tech gate** by counting the desk's
  articles in-process, so the entry's presence follows the same rule the hub
  grid applies.
- README's `npm test` and `audit:dom` rows describe the new contracts.


## Shipped — the limiter and sign-out pass

- **The failed-attempt limiter is tested.** `npm test` now walks its buckets:
  an empty bucket is not limited, the sixth failure on one address trips the
  email ceiling while the IP bucket still has room, a successful sign-in clears
  it, and the twenty-fourth failure from one address trips the IP limit for
  every address behind it.
- **Sign-out is tested too**: it answers `no-store` and its `Set-Cookie`
  expires the session cookie rather than merely omitting it.
- **The calendar's date column is readable.** The big figure and its caption
  are decoration beside an `sr-only` line carrying the full range, so "30" and
  "Nov – Dec 2" no longer have to be assembled by ear.
- **Two items retired:** `/status`'s cache row already prints its freshness
  windows (`CACHE_WINDOWS`), and the palette's crest is a plain 20px `<img>`
  with no srcset, so a `sizes` attribute has nothing to select.
- The backlog run for `a14bbb2` was superseded by this push — the new run
  covers the same suites plus these.


## Shipped — the lint verdict pass

- **CI caught its first backlog failure, and it was lint, not the tests.** The
  `loadFresh` helper looped over a variable named `module`, which Next's
  `no-assign-module-variable` rule refuses even in a test file; the loop
  variable is `moduleName` now.
- **The shared profile store's persistence flag is tested.** With the Redis
  env set and a fresh module load, `kvSet` throwing reports
  `persistent: false` while the reader is still served from memory, and a
  recovered write clears the flag — the exact failure mode the flag exists to
  report. The global slot is saved and restored around the test, and the
  kv stubs are restored in `finally`.
- README's `npm test` row lists the new suites.


## Shipped — the mapper sweep

- **The provider mappers are tested against untrusted payloads.** One payload
  per mapper (PandaScore matches and tournaments, OpenDota, VLR, Liquipedia)
  carries fields the mapper never read — nested objects, mixed lists, nulls —
  and maps cleanly; a payload that fits nothing is dropped as `null`, never
  thrown, so one malformed row can never blank a board.
- **Two audit questions closed in source.** The bracket's heading ids carry the
  tournament id and the round index, so two brackets on one page can never
  share one (the comment now says so); and the match card's live note pairs its
  colour with visible text. The mapper test joins the README's `npm test` row,
  and `content-pipeline.md` documents the editorial conventions the checks
  hold: the calendar's `sr-only` date, `twitterBase`'s card-only shape, the
  card text sizing, and the fallback order.


## Shipped — the verification notes pass

- **The audit states its coverage.** The closing summary now separates indexed
  pages from `noindex`-exempt ones and prints the skipped-card count, so the
  unfurl-tag assertion's reach is visible in one line.
- **Three items retired on reading source.** The standings route already
  degrades per-row through the same tested `mapPandaScoreStanding` and turns a
  non-array payload into an issue rather than a throw, so the mapper's new
  fixture covers it. The search index cannot offer `/transfers` because it
  builds its Pages group from `getHubNav`, whose gate is already tested. And
  `fetch.ts` already paces per host at 1.5 seconds, times out at six, and
  honours a 429's `Retry-After` instead of retrying into the wall — documented
  in `content-pipeline.md` beside the ticker's reference-instant rule.


## Shipped — the targets and logo-chain pass

- **Operator targets are upgraded to https.** `parseTarget` accepted an
  explicitly typed `http://` URL and passed it through; these hosts are all
  served over https, so an http entry is upgraded instead, and a test walks the
  gate: duplicates of a seed dropped, unknown hosts refused, bare wiki
  addresses refused, blanks ignored, and every surviving target https.
- **The logo fallback chain is tested.** Primary mark first, then the source's
  light variant, then the Avante mark — one step per broken source, with
  `failedSource` naming the URL that just failed, and an Avante side resolving
  to the mark with no source at all.
- **DESIGN.md's known limits were read and remain true**: the contrast guard
  and the DOM audit now measure more than its limits page claims, so nothing to
  amend there without a rendered-browser pass.
- **CI on `cda05e5` was green at last check** (verify job still finishing); the
  next run carries the two new tests.


## Shipped — the oscillating crest fix

- **The new logo-chain test caught a real bug before it shipped.** With a
  single "last failed" URL, a badge whose primary and light variants both fail
  oscillates between the two broken sources forever and never reaches the
  Avante mark: each failure makes the resolver return the other source, whose
  failure makes it return the first again. `resolveTeamLogoUrl` now takes every
  failed URL (one or a list) and steps down past all of them, and
  `team-badge.tsx` keeps that list. The test asserts all three steps plus the
  reverse case — the primary is still available when only the light variant
  failed.
- **Dead code removed.** `source-indicator.tsx` had no importer anywhere — its
  three-pip credibility display was superseded by the transfer tracker's
  badges — and is deleted.
- **`circuits.ts` verified and retired.** Its `pointsSource` lines state where
  a figure would have to come from and never print an invented one; it is a
  frame, as its own comment says.



## Shipped — public health diagnostics

- **Per-entry cache diagnostics are no longer public.** `/api/health` now returns
  the setup block and cache-entry keys only to a caller with the revalidation
  secret, and marks that response `private, no-store`. Anonymous readers retain
  provider state, counts and aggregate cache status. The route-contract tests cover
  both the public omission and authorized operator response.
- `docs/content-pipeline.md` records the two response shapes. CI for `61382fd`
  confirmed the logo-chain regression; the local `ccd595c` fix addresses it, but
  that commit has not reached GitHub, so no CI verdict exists for it or this pass.



## Shipped — Avante Engine CI integration

- Website CI reads the full Engine commit from `engine.lock.json`, checks out that
  exact revision, verifies the checkout, and runs the Engine Rust, SDK and
  WebAssembly artifact tests before the website verification steps.
- The Engine source is not copied into the public site or included in its client
  bundle. There is no public Engine route, runtime, or game UI.

## Roadmap — next 20 items

These are open follow-ups, not commitments or shipped work. Priorities can move
when the stated source, device evidence or operator access arrives.

### Engine & developer workflow

1. **P1 — advance the Engine pin only to a passing revision.** Update the full
   commit SHA and confirm the Engine suite passes before changing `engine.lock.json`.
2. **P1 — define a stable SDK package contract.** Document supported exports,
   TypeScript types and compatibility expectations before site tooling imports it.
3. **P2 — align Node and Rust toolchains.** Keep local instructions and CI versions
   in sync so an Engine failure can be reproduced without changing site runtime.
4. **P2 — report artifact size changes in CI.** Compare generated WASM size with
   the Engine's own budget and flag regressions before a pin is updated.
5. **P2 — automate pin-update proposals.** Open reviewable changes only after the
   candidate Engine revision passes its own CI; never auto-merge the update.

### Website quality & accessibility

6. **P1 — run core website flows with screen readers.** Check navigation, search,
   account, matches and editorial pages with VoiceOver and desktop assistive tech.
7. **P1 — capture responsive and zoom evidence.** Verify 320, 375, 768, 1024 and
   1440 CSS-pixel widths at 75%, 100%, 150% and 200% browser zoom.
8. **P1 — test touch navigation and reading flows.** Confirm filters, menus, links
   and content controls remain usable on physical phones and tablets.
9. **P2 — measure reduced-motion and low-end performance.** Test real page flows
   with reduced motion and a throttled device profile; record frame timing.

### Competition data & editorial

10. **P1 — obtain an authorized source for circuit points and invites.** Map each
    title's season and tie rules only after a source publishes those exact values.
11. **P1 — switch transfers on only with a verified roster-change feed.** Record
    licensing, attribution, update cadence and correction ownership before setting
    `TRANSFERS_FEED_URL`.
12. **P2 — publish source freshness at the point of use.** Add per-provider checked
    times and stale-data copy to competition views after field observations show
    which timestamp helps readers judge a result.
13. **P2 — exercise provider schema drift against retained fixtures.** Add a fixture
    only for a documented payload change and assert that one malformed record does
    not blank neighboring rows.
14. **P3 — choose a CMS after editor roles are agreed.** Establish draft preview,
    publish permissions and migration ownership before moving the newsroom off its
    verified seed and current WordPress boundary.

### Accounts & privacy

15. **P0 — set a stable production `AUTH_SECRET`.** Verify the secret survives a
    deploy before promoting signup or OAuth as durable.
16. **P0 — move profile storage to a shared durable store.** Configure Upstash and
    verify the same account reads on separate instances and after a redeploy.
17. **P1 — rehearse account recovery and deletion.** Document session revocation,
    profile deletion and saved-item behavior, then test each with a disposable
    account before enabling additional auth providers.
18. **P1 — review retention and consent for new telemetry.** Require a documented
    purpose and retention window before adding any new collection.

### Operations & delivery

19. **P1 — verify production deployment and rollback after each release.** Check
    the Vercel deployment result and public-route smoke response; keep the previous
    production build available until the new one is confirmed.
20. **P1 — build a 28-day field baseline.** Review route-level Web Vitals by coarse
    device class before changing page payloads; synthetic checks alone are not user
    p75 evidence.
