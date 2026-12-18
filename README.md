# Avante Esports — platform & creative studio

An esports organisation site that doubles as a creative studio portfolio and a
multi-title scene hub. Built with **Next.js 16 (App Router)**, **React 19**,
**TypeScript**, **Tailwind CSS v4**, **Lenis** and **GSAP ScrollTrigger**, with
**framer-motion** for the menu and lightbox. `npm install && npm run dev` is the
local setup; runtime data feeds are enabled by default, with credentialed sources
skipped until configured — see section 3.

---

## 1. Architecture

```
src/
├─ app/
│  ├─ layout.tsx              fonts, metadata, header, live ticker, title pills, footer
│  ├─ page.tsx                org + studio landing (hero, wire, work, roster, hubs)
│  ├─ news/page.tsx           newsroom: lead story, breaking rail, feed, filters
│  ├─ news/[slug]/page.tsx    article template (SSG per story, related stories)
│  ├─ matches/page.tsx        provider-supplied live matches, fixtures and results
│  ├─ tournaments/page.tsx    provider tournament listings and available details
│  ├─ transfers/page.tsx      roster-move tracker; empty until a verified source is connected
│  ├─ account/page.tsx        email + Google sign-in, favourites, follows and saved stories
│  ├─ stats/page.tsx          provider recent team form + OpenDota Dota 2 stats
│  ├─ about/page.tsx          agency portfolio: four pillars, work, roster, inquiry
│  ├─ leagues/page.tsx        PandaScore tournament standings where published
│  ├─ events/page.tsx         calendar grouped by month
│  ├─ gaming-tech/page.tsx    hardware / patch / design desk
│  ├─ sitemap.ts, robots.ts   generated from the same content boundary as the pages
│  └─ api/                    ticker · matches · tournaments · transfers · stats · health
│                             revalidate · auth/{signin,callback,session,signout}
│                             account/preferences
├─ components/                presentation only; no data fetching
├─ data/                      editorial, brand, culture and title reference data
└─ lib/
   ├─ types.ts                the domain model everything is typed against
   ├─ content.ts              content adapter — the single read boundary
   ├─ clock.ts                fixed reference time for the events calendar
   ├─ esports/                free provider layer: cache, http, normalize, providers
   ├─ auth/                   Google/Apple OAuth, signed session cookie, reader store
   ├─ wordpress/              headless CMS reads, HTML→blocks, Yoast/RankMath passthrough
   ├─ format.ts               deterministic dates (Asia/Manila) and countdowns
   ├─ cn.ts                   class joiner
   └─ lenis-store.ts          module-level Lenis handle
```

**Data flow:** pages → `lib/content.ts` → editorial content or the esports provider
layer. Competition pages never use fixture datasets: they show provider-returned
records only, and provider gaps stay empty. Team names from match feeds are kept with
the normalized match so unknown teams still display correctly.

**Design system:** tokens live in `src/app/globals.css` under `@theme` — graphite
surfaces (`ink`), warm paper (`bone`), one structural accent (`cobalt`) used for
links, structure and focus, and one status colour (`live` red) reserved for live
state. Type is Bricolage Grotesque (display) and Instrument Sans (UI/data), both
loaded through `next/font` and self-hosted at build time. Cards are square-cornered
with 1px structural borders rather than shadows; radius is a deliberate non-feature.

### Motion layer

| Piece | File | Behaviour |
| --- | --- | --- |
| Smooth scroll | `components/smooth-scroll.tsx` | One Lenis instance for the tab, driven by GSAP's ticker (`autoRaf: false`), synced with `ScrollTrigger.update`. Resets on route change, resolves `#hash` on navigation, intercepts in-page anchors with an 88px header offset. |
| Reveals | `components/reveal.tsx` | GSAP `fromTo` in a layout effect; supports child staggering. Hidden state is applied by JS only, so content is visible without JS or with reduced motion. |
| Parallax | `components/parallax-media.tsx` | Scrub-linked `yPercent` on an over-scanned image inside `overflow-hidden`. |
| Hero entrance | `globals.css` (`.hero-line`, `.hero-fade`) | One CSS-only orchestrated moment on first paint; no scroll dependency, no hydration cost. |
| Menu / lightbox | `framer-motion` | `AnimatePresence` overlays that pause Lenis via `lib/lenis-store.ts`. |

`prefers-reduced-motion` short-circuits Lenis, the reveals, the parallax and the
marquee. Filtering is URL-driven (plain links + a native `GET` form), so every
view works before hydration and is shareable.

### Reference patterns adopted

* **`darkroomengineering/lenis` GSAP recipe** — `lenis.on("scroll", ScrollTrigger.update)`,
  `gsap.ticker.add(t => lenis.raf(t * 1000))`, `gsap.ticker.lagSmoothing(0)`,
  `autoRaf: false`. Never two rAF loops.
* **App Router caveat handled** — the provider lives in the root layout (survives
  navigation, no re-init flash) and resets scroll per `pathname`, followed by
  `ScrollTrigger.refresh()` after the new tree commits.
* **`next/image` everywhere** — AVIF/WebP, explicit `sizes`, `priority` only on
  the hero and article lead image.
* **ISR-friendly reads** — `revalidate` exported per route: 60s for live matches
  and the ticker, 120s news, 300s tournaments and transfers, 600s landing/leagues/
  tech/events, 1800s stats. Article routes are statically generated from
  `generateStaticParams`.
* **URL as state** — no client filter store to fall out of sync with the address bar.

---

## 2. Content & API wiring

Everything renders through `src/lib/content.ts`. Each function is `async` and
returns the types in `src/lib/types.ts`; replace the body with a `fetch()` and the
UI keeps working.

| Adapter | Currently reads | Point it at | Suggested route |
| --- | --- | --- | --- |
| `getArticles`, `getArticleBySlug`, `getArticleSlugs`, `getRelatedArticles` | `data/articles.ts` + headless WordPress when `WORDPRESS_API_URL` is set | WordPress REST API (`/wp-json/wp/v2/posts`) | `GET /api/articles?category=&title=&sort=&q=` |
| `getMatches`, `getLiveMatches`, `getUpcomingMatches`, `getRecentResults` | `lib/esports` provider board | PandaScore, OpenDota and VLR; no fixture fallback | `GET /api/matches?title=&status=` |
| Tournament standings | PandaScore tournament endpoint; tables appear only when published | Event ranks and ties are preserved; not circuit points | Server-rendered `/leagues` |
| `getTransfers`, `getTransferCounts` | Empty until a transfer source is connected | No editorial or placeholder moves are served | `GET /api/transfers?title=&status=&team=` |
| `getLiveBoard` | `lib/esports` provider board | PandaScore, OpenDota, VLR; Liquipedia LPDB only with approved access | `GET /api/ticker`, `GET /api/matches?title=&status=` |
| `getTournamentList`, `getTournament`, `getActiveTournaments` | `lib/esports` provider board | PandaScore tournaments and Liquipedia LPDB when configured | `GET /api/tournaments?title=&status=` |
| Dota 2 team and player stats | OpenDota | Provider rankings and selected pro-player aggregates only | `GET /api/stats?title=` |
| `getAgencyPillars`, `getServiceLines`, `getCaseHighlights`, `getCreators`, `getProcessSteps`, `getInquiryRoutes` | `data/agency.ts` | CMS portfolio collection | `GET /api/about` |
| `getEvents`, `getUpcomingEvents` | `data/culture.ts` | Calendar / ticketing source | `GET /api/events` |
| `getStudioProjects`, `getCapabilities` | `data/studio.ts` | CMS case-study collection | `GET /api/studio` |
| `getTitles`, `getTeam`, `getTalent` | `data/catalogue.ts` | Teams/titles reference service | `GET /api/reference` |

### Field mapping notes

* **Articles** need `slug` (unique, URL-safe), `category`, `titleIds`, `tags`,
  `author`, `publishedAt` (ISO), `readMinutes`, optional `image`/`imageAlt`,
  `featured`/`trending`, `sourcing` (`confirmed | sources | rumour`) for leak
  badges, and `blocks[]` (`heading?`, `paragraphs[]`, `quote?`). Rich text from a
  CMS maps cleanly onto blocks; keep the quote as a first-class block so pull
  quotes stay styled.
* **Matches** need `status` (`live | upcoming | completed`), ISO `startsAt`,
  `bestOf`, `home`/`away` with `teamId` + nullable `score`, plus `leagueId`,
  `tournament`, `stage`, optional `note`, `venue`, `stream`, `maps[]`.
* **Transfers:** no transfer provider is connected, so no moves or roster
  snapshots are published. Add a verified source before exposing transfer rows.
  The model carries five statuses — `confirmed`, `verbal`, `report`, `rumour`,
  `free-agent` — so a feed's own vocabulary maps without being flattened.
* **Events** use date-only `startDate`/`endDate` (`YYYY-MM-DD`) with a `format`
  (`lan | online | hybrid`) and `status` (`on-sale | invite-only | free-entry |
  sold-out`).

### Live behaviour

Competition data has one server-side read boundary: `getLiveBoard()` in
`src/lib/esports/index.ts`. PandaScore, OpenDota, VLR and approved Liquipedia LPDB
access contribute in parallel, each allowed to fail on its own. Results are
normalised, cached, de-duplicated and split into live / upcoming / completed; the
board never substitutes fixture data when providers return none.

The ticker polls `/api/ticker` every 60 seconds, sending the board's entity tag
back so an unchanged window answers `304` and costs no payload; the route reads
the same cached board and reserves a fixed-height strip. Every board-backed JSON
route builds and matches that tag through `src/lib/etag.ts`. `/matches` uses ISR
(`revalidate = 60`) for the near-live board. Provider team names, acronyms and HTTPS logo URLs travel
with normalized match rows. Failed or missing logos fall back to the monochrome
Avante mark. Tournament stage schedules are assembled only from matches carrying
the matching PandaScore tournament id.

An optional authenticated `GET /api/esports/sync` refreshes the provider board for
an external scheduler. Set `CRON_SECRET` and send it as a Bearer token. A run makes
up to six PandaScore window requests; schedule it no more often than every five
minutes, noting the in-memory cache is per server instance. The same run forces a
fresh OpenDota stats read, so the timestamp it returns is the read's own and not
the previous hour's cache.

Provider calls are always server-side, so keys never reach the browser. Put them
in `.env.local` / Vercel env vars.

### Media

Drop new artwork in `public/images` and reference it by absolute path
(`/images/foo.jpg`). `next/image` handles sizing; add `width`/`height` or use the
existing `fill` + aspect-ratio wrappers. Keep source images ≥1600px wide for
16:9 crops.

**Pubmats are never cropped.** An esports pubmat bakes the roster, the sponsor
strip and the event lockup into its edges, so `components/pubmat.tsx` is the only
image frame used by the newsroom:

* `ratio="natural"` (article hero) renders the file at its own aspect — nothing
  cut, nothing letterboxed.
* a named ratio (`15/17` cards and lead — the editorial pubmats' native shape)
  keeps the grid tidy and uses `object-contain`, so the poster sits flush in the
  frame without letterboxing bands.

Remote CMS images are passed through `unoptimized` because their origin is the
editor's CDN, not this build.

### Expanding the hub

* **New title:** add to `titles` and `teams` in `data/catalogue.ts`, then to
  `TitleId` in `lib/types.ts`. Filters, badges and match cards pick it up.
* **Standings:** connect a provider before adding league tables; `/leagues` stays
  empty until standings data is available.
* **New vertical:** add an entry to `data/hubs.ts` and a route under `src/app/`.
  Navigation, the footer and the landing directory are generated from that list.

---

## 3. The free esports data layer

`src/lib/esports/` is a self-contained adapter layer with no dependencies beyond
`fetch`. It exists so the hub can show real competition data on a zero budget
without any page becoming fragile.

### What each provider gives, and what it costs

| Provider | Key | Free tier | Contributes |
| --- | --- | --- | --- |
| **PandaScore** | `PANDASCORE_TOKEN` or Vercel `PandaScore` | 1,000 req/hour; fixtures and results are free | Running, upcoming and past matches and tournaments across 15 supported esports titles; global feeds request up to 100 records per status window |
| **OpenDota** | none | Keyless public API | Dota 2 pro matches, team ratings and selected pro-player aggregates |
| **Liquipedia (LPDB v3)** | `LIQUIPEDIA_API_KEY` | Approved access required; **parked**, the board does not call it | — |
| **VLR community mirror** | none | Shared mirror | VALORANT live and upcoming match list |

OpenDota's `/live` endpoint carries no team names, so Dota 2 matches come from
`/proMatches`; its stats panel supplies team ratings and selected pro-player
aggregates. The stats hub also derives per-title recent win-loss records from
provider-scored completed matches, clearly separated from official standings.
PandaScore per-map and cross-title player performance stats are not part of the free
feed. No transfer history is exposed because the connected sources do not provide
verified roster-change events. Liquipedia LPDB access requires approval; the public
MediaWiki API is not used for structured ingestion.

### Live switch

```
ESPORTS_LIVE=0        # disable runtime provider calls; unset enables them
```

Production builds skip provider calls and render empty competition states, so
builds do not depend on upstream services. At runtime the feeds are enabled by
default; set the switch to `0` to disable outbound requests. Providers that need
credentials are skipped until configured, and `/api/health` reports which providers
answered.

### Setup check

`/status` (noindex) lists every feed, account method and content source with the
environment variable behind it, and `/api/health` returns the same as JSON. Check
them after setting credentials: they show which provider answered, how many rows
it returned and why another one did not.

PandaScore videogame ids are not trusted from the built-in map alone: the
provider layer reads `/videogames` once a day and filters on the ids the API
reports, so a renamed game (`cs-go` → `cs2`) keeps working. If a filtered window
is rejected, it is retried unfiltered and rows are mapped by their videogame.

### Caching

`lib/esports/cache.ts` is a stale-while-revalidate TTL cache: a fresh value is
served directly, a stale one is served *and* refreshed behind the response, and
concurrent readers share one in-flight request. Windows are per collection —
5min for live, upcoming and match results, 1h for tournaments and OpenDota stats —
which keeps the 1,000/hour PandaScore quota comfortable while the UI stays
current. `lib/esports/http.ts` adds a 3.5s timeout, one retry on 5xx/429 only (never on a 4xx, because a bad
token is not transient), and a two-second gate for Liquipedia.

The cache is per server instance. That is the right trade at this scale: a cold
start costs one upstream request, and no shared store is needed. If it ever is,
swap the `store` in `cache.ts` for Redis behind the same `cached()` signature.

### Normalisation and failure

Every provider response passes through `lib/esports/normalize.ts`, the only place
a raw JSON field is read. Guards are hand-written rather than schema-library
based specifically so `npm ci` stays honest — no new dependency, no lockfile
churn. A record that does not fit returns `null` and is dropped; a provider that
throws contributes an empty array and a health note. If no provider returns usable
matches or tournaments, `LiveBoard.degraded` is `true` and `DataFreshness` says
"No provider data".

### Scraped team pages

`lib/esports/web-scraper.ts` reads a team's public VLR page directly when no
API carries it — roster, staff, socials and the team's own country, and nothing
else: fixtures stay on the source. It fetches with a descriptive User-Agent and a
6s timeout, keeps one request per host every 1.5s, honours `Retry-After` on a
429, caches for an hour under the `scraper:teams` tag, and yields nothing
rather than a half-parsed team when the markup has changed.

**`PARSER_VERSION` is part of the cache key** — bump it whenever `ITEM`,
`ALIAS`, `REAL`, `FLAG` or the social patterns change. The snapshot is shared
by every instance, so a parse written by an older parser outlives the deploy
that fixed it: an empty roster stayed empty for the whole hour until the version
was bumped. `/status` reports the last page read, how many rows it produced and
why it produced none.

### Direct web extractors and auto-built team pages

`lib/esports/web-extractors/` reads team pages straight from the sites that
publish them, with no key of any kind:

- `liquipedia.ts` — the MediaWiki action API (`action=parse&prop=wikitext`) on
  the game wikis, parsed for the infobox, the roster and the staff templates.
- `vlr.ts` — the VLR.gg team page, reusing `web-scraper.ts`'s roster reader and
  adding the pipeline's slug, game, staff departments and the desk's own
  portraits for Avante's division.
- `hltv.ts` — the HLTV team profile: its crest, roster block and staff headings.
- `targets.ts` — the seed URLs plus anything in `TEAM_EXTRACTOR_TARGETS`.

Each extractor returns one `TeamProfile` and nothing else; fields the page does
not publish stay absent. `index.ts` caches the board for six hours, isolates a
failure per target, and renames a slug collision by game rather than merging two
organisations.

`/teams/[slug]` is the only page a team needs. It renders whatever the profile
carries — game badge, crest with the dark-crest transposition, roster cards with
portraits, staff split into coaching, management and leadership — followed by
fixtures, results and related coverage from the board and the newsroom. A team
with no profile still resolves if the catalogue or a provider knows it. Adding a
team is a URL, never a page component.

### Attribution

Liquipedia content is CC-BY-SA. Any page that renders it must name Liquipedia
and link back to the source wiki; the team pages do, and so does the directory.
VLR.gg and HLTV profiles are credited and linked on the page they were read from.

### Env reference

| Variable | Required | Purpose |
| --- | --- | --- |
| `ESPORTS_LIVE` | no | Runtime feeds are enabled by default; `0` disables provider calls. Production builds skip providers and show no competition fixtures |
| `PANDASCORE_TOKEN` | only for PandaScore | Bearer token from `pandascore.co` |
| `LIQUIPEDIA_API_KEY` | only for LPDB | Approved access key requested from Liquipedia |
| `VLR_API_URL` | no | Point at your own mirror in production |
| `CRON_SECRET` | optional | Bearer secret protecting `GET /api/esports/sync` |
| `ESPORTS_USER_AGENT` | no | Descriptive UA with a contact address (Liquipedia requires one) |
| `TEAM_EXTRACTOR_TARGETS` | no | Extra team-page URLs (comma separated) for the direct extractors; seeds live in `web-extractors/targets.ts` |
| `NEXT_PUBLIC_SITE_URL` | no | Canonical origin for metadata, robots and the sitemap |
| `GOOGLE_SITE_VERIFICATION` | no | HTML meta verification token from Search Console; does not submit the sitemap |
| `AUTH_SECRET` | required for accounts | Signs the session cookie; without it sign-in answers 503 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Google OAuth client; redirect URI `/api/auth/callback/google` |
| `APPLE_ID` + (`APPLE_SECRET` or `APPLE_TEAM_ID`/`APPLE_KEY_ID`/`APPLE_PRIVATE_KEY`) | no | Sign in with Apple; redirect URI `/api/auth/callback/apple` |
| `AUTH_URL` | no | Public origin for OAuth redirect URIs when a proxy rewrites the host |
| `AUTH_STORE_PATH` | no | Directory for `users.json`; defaults to `./.data` |
| `WORDPRESS_API_URL` | no | Headless WordPress base URL; unset serves the local desk only |
| `WORDPRESS_WEBHOOK_SECRET` | no | Secret for `POST /api/revalidate/wordpress`; unset answers 503, a wrong one 401 |
| `TRANSFERS_FEED_URL` | no | Verified roster-change feed; unset switches the transfers desk off |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | no | Shared store for profiles and the board cache; unset keeps both per instance |

---

## 4. Run & deploy

The homepage is articles-first: below the header, the live ticker and title
pills, it opens on the newsroom, then the featured creators, then the compact
transfers and fixtures strips. The brand story, pillars and values live on
`/about`, along with the support and enquiry routes.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (Turbopack)
npm start
npm run typecheck  # tsc --noEmit
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, parser fixtures, theme contrast
checks, lint, typecheck and the production build on every pull request and push to
`main`. It also checks out the Avante Engine revision pinned in `engine.lock.json`
and runs the Engine test suite before site verification; no Engine runtime is
bundled into the public site. ESLint is a pinned `devDependencies` entry, so
`npm ci` installs the linter and `npm run lint` runs `eslint .`. `npm run verify`
chains the site checks locally and validates the Engine pin. Two reports run after the build: `npm run inventory` prints every page
route with its rendering mode and metadata source, and `scripts/js-budgets.mjs`
measures the gzipped client bundle against `docs/js-budgets.json` (see
`docs/js-budgets.md` for why CI reports before it enforces).

**Vercel:** push to GitHub, import the repo, accept the detected Next.js preset —
no build settings or rewrites are required. Set `NEXT_PUBLIC_SITE_URL=https://avanteesports.vercel.app`
when the custom domain is attached. PandaScore and approved Liquipedia feeds start
once their credentials are configured. Fonts are self-hosted through `next/font`.

Runtime feeds are enabled by default. The homepage Publisher Updates rail reads
Valve’s public Steam RSS feeds for Dota 2 and Counter-Strike 2 without keys. It
links to headlines and dates only, retains distinct repeated patch titles,
caches each title separately, and omits an empty or unavailable section. These
are publisher announcements, not fixtures, scores, or Avante reporting.
OpenDota is keyless; the VLR adapter stays
disabled until an authorized mirror URL is configured. Add `PANDASCORE_TOKEN` to
enable multi-title fixtures and tournament coverage. `.env.example` lists optional
settings and `ESPORTS_LIVE=0` disables provider calls.

**Container:** the repo ships a `Dockerfile` at its root, because this is a server
app — ISR and the `/api/*` route handlers mean `next start`, not a static export.
Three stages: lockfile install, `npm run build`, then a runtime image carrying
only `node_modules`, `.next`, `public` and the config. The base is pinned to
`node:22-slim`, the app listens on `0.0.0.0` at `${PORT:-8080}`, and no secret is
baked in — provider keys arrive as environment variables at runtime. Publishing
builds this file and runs the image; Vercel ignores it, so both paths keep
working. `.dockerignore` keeps `.git`, `.next`, `node_modules`, `artifacts` and
local `.env*` files out of the build context so the lockfile install is the only
one that happens.

**Notes on this build:** competition pages show provider-returned data only.
PandaScore covers 15 documented esports titles with up to 100 records per global
status request; the matches results rail keeps that fetched window. Team form is
derived from scored results, not presented as official standings. OpenDota provides Dota 2 ratings and selected player aggregates. The free
sources do not provide verified transfer-history events, so the transfers desk is
switched off rather than shown empty: no nav entry, footer hub, search entry or
sitemap line, and `/transfers` renders a notice with a way back to News, Matches
and Teams. Set `TRANSFERS_FEED_URL` to a verified feed and the desk returns.
Editorial articles and portfolio content remain separate.
`SEED_NOW` in `lib/clock.ts` is used only for the static events calendar.


---

## 5. Reader accounts (email, Google)

Signing up with an email and password is the built-in method; Google is an
optional shortcut that appears when its credentials exist. Apple is parked behind
`AUTH_APPLE=1`: the flow is in the code, but it needs a paid Apple Developer
account, so it is neither offered nor reported. Every desk stays readable
without an account. The implementation is dependency-free on purpose —
`npm ci` in the Dockerfile and CI runs from the committed lockfile, and adding
an auth package would mean regenerating it.

`AUTH_SECRET` signs the session cookie, and it is the one setting worth adding.
Left unset, a secret is generated on first use and written to
`<AUTH_STORE_PATH>/auth-secret` (mode 0600; `.data/` is ignored by git), so email
accounts work on a fresh deployment with nothing configured at all. It lives on
the container's filesystem: a redeploy that replaces that filesystem issues a new
secret and signs everyone out, and two instances would not share one. Set
`AUTH_SECRET` once that matters; `AUTH_ACCOUNTS=0` turns every method off.

| Piece | File | Behaviour |
| --- | --- | --- |
| Provider config | `lib/auth/config.ts` | Reads Google and Apple credentials at call time; `authMethods()` drives the interface |
| Signing secret | `lib/auth/secret.ts` | `AUTH_SECRET`, else a generated secret kept beside the profile store, else memory only |
| Credentials | `lib/auth/credentials.ts` | scrypt from `node:crypto` with the parameters encoded in the stored string, constant-time verification, email and password validation |
| Rate limit | `lib/auth/rate-limit.ts` | Six failed attempts per address and 24 per host per 15 minutes, in memory per instance |
| Authorisation | `lib/auth/oauth.ts` | Authorisation-code flow with PKCE (S256). Apple gets `response_mode=form_post` and an ES256 client-secret JWT signed from the `.p8` key |
| Session | `lib/auth/session.ts` | HMAC-SHA256 signed cookie (`sub`, `iat`, `exp`), 30 days, httpOnly, `sameSite=lax` |
| Profiles | `lib/auth/store.ts`, `lib/kv.ts` | Shared Redis REST store when `UPSTASH_REDIS_REST_URL`/`_TOKEN` are set; otherwise a JSON file at `AUTH_STORE_PATH` (default `./.data/users.json`) with serialised temp-file+rename writes and an in-memory fallback on a read-only filesystem |
| Board cache | `lib/esports/cache.ts` | TTL + stale-while-revalidate with in-flight deduplication. The same Redis store shares it between instances; without it each instance holds its own copy and two of them can serve different counts for the same collection |
| Routes | `app/api/auth/*`, `app/api/account/preferences` | `email/{signup,signin}`, `signin/:provider`, `callback/:provider` (GET + POST), `session`, `signout`, preference toggles |
| UI | `components/account-menu.tsx`, `components/email-auth-form.tsx`, `components/bookmark-button.tsx`, `app/account/page.tsx` | Header trigger + profile drawer, email form, save button, account page |

One address, one account. Signing up with an address that already has an account
is refused with the method that owns it, so a reader is never left with two
identities they cannot reconcile; signing in never confirms whether an address
exists. There is no verification mail (no mail service is configured) and no
password reset, so the form points at the desk's address instead of a dead link.

### Making Google work

Google is an ordinary OAuth client the site owner registers — no third party
holds the accounts. `/status` prints the exact callback URL for the host you are
on; copy it character for character, including the scheme.

1. Google Cloud Console → APIs & Services → Credentials → *Create credentials* →
   *OAuth client ID* → **Web application**.
2. Add `<origin>/api/auth/callback/google` as an authorised redirect URI. Add the
   published domain as well if you also test on the preview host.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

A provider that answers `redirect_uri_mismatch` is telling you the URI it
expected; the account page prints both URIs next to the error. `AUTH_URL` pins
the origin those URIs are built from when the site sits behind a proxy.

Apple, when it is switched back on, follows the same pattern: a Services ID with
*Sign in with Apple*, a `.p8` key, and `AUTH_APPLE=1` with its four values.


Session state is read from `/api/auth/session` on the client rather than from a
cookie in the root layout, so editorial routes keep their ISR cache. Profile
shape: `id`, `email`, `name`, `avatarUrl`, `provider`, `favoriteGames`,
`followedTeams`, `bookmarkedArticles`, `createdAt`, `updatedAt`.

**Where profiles live.** By default they are a JSON file in the container, which
survives requests but not a redeploy, and which a second instance would not see.
Setting `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` moves them to a
shared Redis document (free tier is ample): every instance reads the same store,
an account made on one works on another, and a redeploy keeps it. `/status`
reports which backend is in use, and a lookup that misses always re-reads, so a
reader who signed up elsewhere can sign in immediately. The document is written
whole, so two simultaneous writers resolve last-write-wins — fine for profiles,
not for anything that must merge.

The container filesystem is ephemeral: mount a volume and point `AUTH_STORE_PATH`
at it if accounts must survive a restart and no shared store is configured. That volume keeps the generated signing
secret too; with `AUTH_SECRET` set, only the profiles depend on it.

---

## 6. Headless WordPress & SEO

Set `WORDPRESS_API_URL` and the newsroom reads `/wp-json/wp/v2/posts?_embed=1`
with a 300-second ISR window. The value may be the site root or a full REST base
(`…/wp-json/wp/v2`); both are reduced to the same endpoint. Without it no request
is made and the local desk renders alone. `wordpress/` carries a Docker Compose
stack, HTTPS and hardening notes for running your own install — see
[`wordpress/README.md`](wordpress/README.md).

* **Mapping** (`lib/wordpress/normalize.ts`) — rendered HTML becomes
  `ArticleBlock[]` (headings open a block, paragraphs and list items fill it),
  entities are decoded, categories and tags are classified separately from
  the story's sourcing status, and title tags are matched to `TitleId`.
* **Sourcing labels** — editors use exact WordPress category or tag slugs:
  `confirmed`, `official`, or `official-announcement` for confirmed news;
  `sources` or `sourced-report` for reporting; `rumor`, `rumour`, or `leak`
  for rumours. Missing and conflicting labels leave stories unclassified.
  Display names such as “Match Report” and “Unconfirmed” are never proof.
* **SEO passthrough** — Yoast `yoast_head_json` and RankMath fields become
  `Article.seo`; the article route uses them for title, description, canonical
  and `robots`, with Open Graph `article` fields and a Twitter large-image card
  built from the full pubmat.
* **Structured data** — `NewsArticle` (+ `BreadcrumbList` on every article) and
  one `Organization` node from the root layout, all generated by
  `lib/structured-data.ts` from the same values the metadata uses.
* **Webhook** — `POST /api/revalidate/wordpress` takes
  `WORDPRESS_WEBHOOK_SECRET` as an `X-Webhook-Secret` header, a bearer token or
  `?token=`, and revalidates `/`, `/news`, the story's own path and the
  `wordpress:posts` cache tag, so publishing in WordPress refreshes the desk at
  once. Without the variable the route answers 503, and a wrong secret 401.
* **Operator revalidation** — `POST /api/revalidate` is the general hook beside
  the WordPress one: `{"paths":["/news"],"tags":["wordpress:posts"]}` (or single
  `path`/`tag` values) refreshes up to 20 of each, authenticated with
  `REVALIDATE_SECRET`, falling back to `WORDPRESS_WEBHOOK_SECRET`. Paths must be
  same-site (`//host` and schemes are refused), tags are limited to
  `A-Za-z0-9:_-`, and an invalid body gets a 400 naming the offending value. A
  deployment with no secret answers 503; `/api/health` reports which state it is
  in under `setup.sync.revalidate` for a caller that sends the secret — the
  public response carries provider state and counts only. The validation and
  authorisation rules live in `lib/revalidate.ts` and are unit tested without a
  server.
* **Transfers desk** — switched off while no verified roster-change feed exists:
  `TRANSFERS_FEED_URL` unset removes the nav entry, the footer hub, the search
  and sitemap entries, and `/transfers` renders a notice instead of rows.
* **Discovery** — `sitemap.xml` lists every hub, team, circuit and story (CMS
  included, using `dateModified`); `feed.xml` serves the newsroom as RSS 2.0 from
  the same read boundary and is linked from every page's `<head>`; and
  `robots.txt` allows everything except `/api/`, `/account` and `/status`.

Contact for partnerships, press, support and any concern about the site:
**avanteesports@gmail.com** (footer, header menu, landing contact block, account
page, `Organization` JSON-LD and the provider `User-Agent`), with support tickets
in the Discord server at `https://discord.gg/YjEVdVfAjc`.

The desk's channels are Facebook, Instagram, Threads and TikTok, all under the
handle `@avanteesports.gg`, plus the Discord server; they are listed in the
footer, the header icon strip and the `Organization` `sameAs` data. Bylines arrive typed by hand in each story,
so `lib/authors.ts` maps the known spellings onto one writer — otherwise one
reporter gets two author pages (`Casva R.D.` for `Casval R.D.`, `Jose Manuel
Miranda` for `Jose Miranda`).


---

## 7. Keeping it fresh

The board, the OpenDota aggregates and the team extractors are all read behind a
cache window, so a deployment nobody visits keeps serving what it last read. With
`CRON_SECRET` set, `GET /api/esports/sync` forces every read and returns one JSON
body naming each provider's and each page's health. Configured-provider errors,
failed team-page reads, zero-roster parses and stats errors return HTTP 503 so the
scheduled job can alert. `.github/workflows/sync.yml` calls it every six hours and
posts failures to Discord when the repository secret `DISCORD_SYNC_WEBHOOK` is set.
The job also needs `CRON_SECRET` (and, on another domain, the repository variable
`SITE_URL`); without the cron secret it exits without calling anything.

A full-page failure renders `src/app/global-error.tsx` — the boundary above the
layout, which owns its own document because the layout's stylesheet cannot be
relied on at that point. Segment failures still fall into `src/app/error.tsx` with
the shell intact.

Anonymous Core Web Vitals samples are sent to `POST /api/performance` and written
to the deployment's application logs with only the metric, value, rating and page
path (no query string or user identifier). The host's log retention controls how
long these field samples remain available; homepage changes should wait for enough
real LCP data rather than optimizing against a preview.

Follow-up work by category, with what has shipped marked, lives in
[`docs/roadmap.md`](docs/roadmap.md).


---

## 8. Checks & workflows

`npm run verify` runs one order locally and in CI — tests, the theme contrast
tokens, the environment inventory, lint, the route inventory against
`docs/routes.md`, `tsc --noEmit` and `next build`. CI runs it as a single step,
then the DOM audit against the app that build produced, then the client JS
budget.

| Command | Checks |
| --- | --- |
| `npm test` | HLTV, Liquipedia, VLR and PandaScore extraction against checked-in fixtures; fuzzy search; Escape dismissal; revalidation rules; the cache snapshot; entity tags (strong, weak, bare and padded); calendar presets and the desk clock's date ranges; the transfers gate; the ticker payload; the warmer time; the degraded board payloads and the sync report; session-cookie forgery; the CMS boundary (non-JSON, timeout, wrong shape); the crawler contracts (robots, sitemap, manifest); the failed-attempt limiter and sign-out; the shared store's persistence flag; the provider mappers against junk payloads; the extractor targets and the logo chain |
| `node scripts/check-theme-contrast.mjs` | solid and opacity-modified text, accents and the live colour against dark and light surfaces, at a 4.5:1 floor |
| `npm run env` | prints every variable the code reads with the file that reads it; `--check` fails on one missing from `.env.example` |
| `npm run inventory` | prints each page route's rendering mode and metadata; `--check` fails on one missing from `docs/routes.md` |
| `npm run audit:dom` | starts the built app with providers off (`npm run build` first) and asserts one `<h1>` per route, one `<main>`, an `en` `lang`, and a labelled `<nav>` per landmark, sampling the dynamic routes from `sitemap.xml`; a failure names the route and what it shipped wrong, and is a real regression in the page's structure, not a flake |
| `npm run lint` | ESLint with the Next.js config, run from the pinned `devDependencies` (`eslint` 10.16.0 and `eslint-config-next` 16.4.6) that `npm ci` installs |
| `node scripts/js-budgets.mjs` | gzipped client JS against `docs/js-budgets.json`; `--report` prints without failing |
| `node scripts/dom-audit.mjs` | one `h1` and one `<main>` per page, labelled `<nav>`s, a stated `lang`, parseable JSON-LD, the unfurl tags on every indexed page (`og:image` and its alt, `twitter:image`, `twitter:card`, `og:title`, `og:url`, `og:description`; `noindex` pages exempt), and a 1200×630 PNG from every generated card; needs `npm run build` first, and CI runs it after verify |

### What ships where

| Surface | Where it lives | Gate |
| --- | --- | --- |
| Command palette, with team crests and story pubmats | `components/command-palette*.tsx`, fed by `/api/search` | Crest URLs are validated before they reach `src`; labels and hints are capped |
| Share cards (1200×630) | each route's `opengraph-image.tsx`; story and team cards size text to fit | `audit:dom` requests every card and checks size and type |
| Unfurl tags | `openGraphBase` / `twitterBase` in `lib/site.ts` | `audit:dom` requires `og:title`, `og:url`, `og:description`, the image and its alt, and the Twitter pair |
| Transfers desk | `/transfers`, tab in the header | Withheld until `TRANSFERS_FEED_URL` names a verified source |
| Competition data | `lib/esports/**` | `ESPORTS_LIVE=0` switches every outbound call off |
| Scheduled refresh | `.github/workflows/sync.yml` | Dispatch or six-hourly; needs `CRON_SECRET` |
| Path and tag refresh | `.github/workflows/revalidate.yml` | Dispatch only; needs `REVALIDATE_SECRET` |
| Lint lock | `.github/workflows/lock-lint.yml` | Dispatch only; builds and audits before it commits |

Two workflows are not per-push:

* **`.github/workflows/sync.yml`** — every six hours, or by dispatch. Needs the
  `CRON_SECRET` repository secret, and `SITE_URL` when the site is not the
  default host; `DISCORD_SYNC_WEBHOOK` posts failures. Without the secret it
  exits without calling anything.
* **`.github/workflows/revalidate.yml`** — by dispatch only, for refreshing paths
  and tags without a release. Needs `REVALIDATE_SECRET`. It fails first when the
  deployment reports revalidation unconfigured (the repository secret and the
  deployment's disagree), proves a wrong secret answers 401 and an off-site path
  400, then revalidates what it was asked for and writes each result to the
  run's summary.

### Security posture

* Every response carries `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy:
  strict-origin-when-cross-origin` and a minimal `Permissions-Policy`
  (`next.config.ts`); `poweredByHeader` is off.
* The production image runs as the image's own `node` user (`USER node` in the
  `Dockerfile`), since the runtime writes its ISR and fetch caches under
  `.next/cache` and nothing else needs root.
* Reader sessions are HMAC-signed, verified with a timing-safe comparison, and
  set `HttpOnly`, `SameSite=Lax` and `Secure` on https
  (`lib/auth/session.ts`); email signup and sign-in are rate limited per
  address and per request key (`lib/auth/rate-limit.ts`).
* The Web Vitals ingest caps its body at 1 KB and validates the metric, value,
  rating and path before logging a sample (`api/performance/route.ts`); the
  preferences endpoint bounds every list and accepts only known title ids
  (`api/account/preferences/route.ts`).
* CMS and provider payloads are treated as untrusted input: WordPress HTML is
  stripped to text with entities decoded (`lib/wordpress/normalize.ts`), and
  the boundary's guards are asserted in `npm test`.
