# Route index

Every page route under `src/app`, what owns its content, and how Next actually
renders it — read from each page's own source, not from intent. A page that
reads `searchParams` is marked `Dynamic (params)`, with the revalidation window
it declares beside it when it declares one.

`npm run inventory` prints the route list with the rendering mode and metadata
source read from each page's source; CI runs it with `--check`, so a new page
route that is not listed here fails the build.

| Route | Content | Rendering |
| --- | --- | --- |
| `/` | Live board, featured story, creators, hub cards | Dynamic |
| `/about` | Agency pillars, services, case highlights, roster, enquiries | Static · ISR 10m |
| `/account` | Reader account, saved stories, followed teams (noindex) | Dynamic |
| `/authors` | Author directory | Static · ISR 5m |
| `/authors/[slug]` | One author and their stories | SSG · ISR 5m |
| `/events` | Calendar from the culture file, grouped by month; date presets and one day | Dynamic (params) · declared ISR 600s |
| `/gaming-tech` | Gaming and tech desk; withheld from discovery while empty | Static · ISR 5m |
| `/leagues` | Provider-published tournament tables by title | Dynamic (filters) |
| `/matches` | Live board: scores, fixtures, results | Dynamic (live data) |
| `/matches/[id]` | One match: sides, score, kickoff, provider credit | Dynamic (live data) |
| `/merch` | Colourway capsules and jersey lockups | Static · ISR 1h |
| `/news` | Newsroom: lead story, breaking rail, feed, filters | Dynamic (filters) |
| `/news/[slug]` | One story, related reading, JSON-LD | SSG · ISR 5m |
| `/stats` | Recent team form and OpenDota Dota 2 aggregates | Dynamic (filters) |
| `/status` | Operator diagnostics (noindex) | Dynamic |
| `/teams` | Team directory, catalogue and extracted profiles | Dynamic |
| `/teams/[slug]` | One team: roster, staff, results, sources | Dynamic |
| `/teams/avante-esports` | The organisation's own division page | Static · ISR 1h |
| `/tournaments` | Provider tournament listings and brackets | Dynamic (filters) |
| `/transfers` | Roster-move tracker; off until a verified feed exists | Dynamic |

Two rules produce that split. A page that reads `searchParams` is dynamic,
because every filter combination is its own render; a page that only reads
content can prerender and revalidate. `/status` and `/account` stay dynamic on
purpose — they report state and identity rather than content.

`/about`, `/authors`, `/authors/[slug]`, `/gaming-tech`, `/news/[slug]` and
`/teams/avante-esports` only prerender because the root layout no longer reads
request headers for `metadataBase`; while it did, every route was dynamic and the
ISR windows declared on those pages had no effect.

Route handlers live beside these under `src/app/api` and in `src/app/feed.xml`
(`/feed.xml` itself is static with a 10m window), and are not page routes. The
board-backed JSON routes (`/api/matches`, `/api/stats`, `/api/tournaments` and
`/api/ticker`) share one entity tag per board read, so a poller that already
holds it gets a `304`; reading the request for that tag costs them their
prerender, and the CDN cache header carries the window instead.
