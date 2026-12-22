# Reference measurements — Sheep Esports

Measured in a real browser (desktop 1280×800 for the index, phone 393×852 for
/matches and article pages) on 2026-12-12. Every value below names its source
URL. These are layout measurements only: no copy, code, logo or photography was
taken from the reference.

## Index block order (`/en/all`)

1. Header: Games selector, News / Matches / Leagues / Transfers / Tierlists,
   search (⌘K), Sign in. Source: https://www.sheepesports.com/en/all
2. **Matches** — Schedule / Results toggle, then compact match rows
   (`16 Jan · 12:00 am`, `BO3`, league code, `VIT – GX –`).
3. **Latest News** — one lead card (image left, headline right).
4. **Recent transfers** — compact rows: player, relative age (`3d`), `to` team.
5. **Leagues** — label row of league + split pills (`LEC Summer`, `LCK Playoffs`…).
6. **Top performance** — one player line: rating number, name, K/D/A, opponent.
7. **Trending Articles** — numbered list 1–5 with view counts (`14.4K`) and age.
8. **Recent Articles** — title rows with relative age (`14m`, `7h`).
9. **Leaks** rail — lead card + compact cards, tags under each title.
10. **Featured articles** rail.
11. **Interviews** rail.
12. **Explore all articles** grid.
13. Footer: Explore / Games / Company / Account / Legal columns.

## Type and spacing (measured, `getComputedStyle` on the live page)

- Body: Geist, 16px / 24px, near-white on near-black. Source: /en/all
- Block headings (`h3`): Geist 12px, weight 400, muted (`oklab(0.91 / 0.3)`),
  sentence case ("Recent transfers", "Top performance"). Source: /en/all
- Lead headline: Bebas Neue ~31px, weight 500, uppercase feel via condensed
  face. Rail lead headlines: Bebas Neue 36px / 37.8px. Source: /en/all
- Card titles in rails: Geist 13px, weight 500, line-height 17.9px.
- Toggle buttons: 12px, padding `0 10px`, height 26px, radius 6px; active is
  weight 500 + near-white, inactive weight 400 + grey. Source: /en/all
- Timestamps: relative, compact — `14m`, `24m`, `59m`, `7h`, `9h`, `3d`, `1w`.
  Match rows use absolute `16 Jan · 12:00 am`. Dates in rails: `DD.MM.YYYY`.
- Team codes: 2–4 letters (`VIT`, `GX`, `MKOI`, `SHFT`, `G2`, `TH`).
- Tags: small uppercase chips/words under titles (game, league, team, category
  such as LEAK / INTERVIEW), plus view counts (`6.5K`, `24.8K`) on trending.
- Cards: square corners (radius 0), no visible border weight beyond hairlines.

## Subpages measured

- `/en/all/matches` (phone 393px): Live filter button, league filter, spoiler
  toggle, horizontal date strip (day number + weekday, selected day filled),
  matches grouped under day headings ("Saturday 16 January"), league label per
  group, rows show `FT` or start time, teams with codes and score `1 - 2`.
- `/en/all/articles`: search field, sort ("Newest first"), tabs Latest /
  Trending / Featured / Interviews / Leaks / Tier lists / Guides, filter
  buttons Event / Team / Player / Author / Tag; lead story card then list.
- `/en/all/leagues`: "All leagues" list, one row per league with Follow button;
  below, latest articles mentioning leagues.
- `/en/all/transfers`: year + league switcher, per-team roster-diff cards
  (role, old player → new player). Our version uses a dated feed instead —
  we have no verified roster-diff source, so this block hides without one.
- `/en/all/tierlists`: interactive maker (S–D tiers, drag cards). Not rebuilt:
  no real team pool source is guaranteed; a maker over empty data would be a
  placeholder. Listed under go-next.
- One match page (`/en/all/matches/<league…>`) and one article page were
  opened: the article page shows tags row, byline + `DD.MM.YY - HH:MM`,
  read time, trending rank chip, body, related rail. The match-page URL hit a
  Cloudflare human check in the measuring browser and was not retried, per
  policy; match-page structure was inferred from the matches list rows
  (scoreboard + league context) instead. Source:
  https://www.sheepesports.com/en/articles/g2-mikyx-i-expect-us-to-win-everything-in-europe/en

## Motion

No scroll-driven reveals observed on the index; interaction is the
Schedule/Results tab switch, filter chips (active = filled/pressed state),
card hover (title underline/brighten), and horizontal scroll on the league
label row. Our tokens already carry the easing:
`--motion-enter-ease: cubic-bezier(0.16, 1, 0.3, 1)`, 260ms grid enter with
40ms stagger (globals.css). We reuse those, nothing new.

## What we take, in our brand

Same block order and rhythm (12px block labels, compact rows, relative
timestamps `14m/3d/1w`, 2–4 letter codes, tab toggle at 26px/radius 6px),
rendered in Avante black (`#0a0c0d`) / bone (`#f1ede3`) with our display face.
Every block goes through `RequireData`: no real rows, no block.

## R-149 pass (2026-12-19): match and team form

Sheep's team pages carry a form strip and compact result rows, and its match
presentation keeps the two sides in one scoreboard rhythm. Avante Esports now
adapts that pattern in `src/lib/match-form.ts` and `src/components/team-form.tsx`:

- Match pages show both sides' last five completed provider results, newest
  first, as W/L/– chips plus opponent, score and match link.
- Team pages show the same derived W/L/– strip under the team header.
- Only real completed provider rows are rendered; missing scores stay `–` and
  never become a win or loss. The block hides when there are no rows.
- Every form block credits the provider(s) that supplied the results.

This is pattern-only absorption. No Sheep Esports code, copy, logo, photography
or data was copied, and no view counts, ratings or traits are invented.

## R-155 pass (2026-12-20): match list, match detail, team presentation and form empty state

Sheep's schedule/results switch and two-sided scoreboard rhythm are now carried
through the full match flow, still pattern-only:

- **Match list:** `src/app/matches/page.tsx` adds compact state tabs (`All`,
  `Live`, `Upcoming`, `Results`) in a rounded group with a filled active state;
  the links preserve title, search and kickoff-day filters. Result rows show a
  relative age (`14m ago`, `3d ago`, `2w ago`) from the provider kickoff stamp,
  and the results list enters with the existing `card-grid-motion` stagger.
- **Match detail:** the series panel becomes a two-side scoreboard with the two
  teams either side of the central score (or kickoff time before kickoff), recent
  row counts per side, map scores with tabular numerals, and the existing enter
  motion. Recent form is always rendered for both sides; when a provider window
  has zero completed rows the form card shows a plain empty state instead of
  disappearing or inventing a W/L chip.
- **Team presentation:** the generic `/teams/[slug]` page now shows the form
  strip beside the full compact form card (or its empty state) and credits only
  providers that actually supplied rows. The dedicated `/teams/avante-esports`
  page keeps its curated VALORANT team Form and curated results untouched.
- **Motion:** match cards lift 2 px and form-row chevrons nudge 3 px on hover,
  using the existing ease and duration tokens inside the existing
  `prefers-reduced-motion: no-preference` block; no motion was removed.
- **Zero-row rule:** the live host still has no provider keys. Counts, form rows
  and fixture cards appear only from real provider rows; zero rows render the
  existing match empty state and the new truthful form empty state.

No Sheep Esports code, copy, logo, photography or data was copied; all rows
come from Avante's own provider board and credits remain in-block.

## R-164 pass (2026-12-20): event filter over the existing fixture data

`src/lib/event-filter.ts` now holds one pure filter path for `/events`:
`eventFilterState` validates the URL parameters against the allowed formats,
titles, windows and Manila days, and `filterEvents` filters the existing
`src/data/culture.ts` fixture rows (drafts never published, format and title
intersected, day beating window, accent-free search, date-sorted). The page
passes only those validated values to `FilterBar`, so an unknown `?format=` or
`?title=` falls back to the full calendar instead of rendering an active chip
with no selected option. No new provider keys or network calls were added.
`tests/event-filter.test.mjs` proves the filter against the fixture rows and
is part of `npm test`.


## R-193 pass (2026-12-21): Predator League 2027 finals

Two organiser-sourced rows now sit in `src/data/culture.ts`:

- `e-predator-lol-2027`: League of Legends Grand Final, 2027-01-09, Phu Tho
  Indoor Stadium, Ho Chi Minh City, VN, LAN.
- `e-predator-valorant-2027`: VALORANT Grand Final, 2027-01-10, same venue.

Organizer and source: Acer Vietnam,
https://www.acervietnam.com.vn/predator-league. The blurbs name the separate
closed group stages (6 January for League of Legends, 7 January for VALORANT,
New World Saigon, no audience). No start times, teams, stream links, ticket
status or prize figures are invented. `tests/predator-league.test.mjs` is part
of `npm test`.

## R-193 pass (2026-12-21): compact article index rows

The reference's "Recent Articles" block is title rows with a date beside them,
not image cards. `/news` now adds `src/components/article-index.tsx` in the
sidebar:

- Hairline-separated rows: category label, title link to the local article,
  and the publication date. Rows are real articles only.
- `RequireData` gates the block; zero rows hides it. No view counts or ratings
  are shown because our data has none.
- Hover brightens the title and underlines it with the existing 200ms colour
  transition. No motion was removed.

Pattern only: no Sheep Esports code, copy, logo, photography or data was
copied. `tests/article-index.test.mjs` is part of `npm test`.

## R-267 pass (2026-12-23 01:31 Manila): league label strip

The home Leagues block now uses a horizontal scroll strip of league labels with split stage pills, adapted from Sheep Esports' league label row pattern only. `src/lib/esports/league-strip.ts` reduces real `Tournament` rows to `{ id, title, stage, initials, href }`; `src/components/league-strip.tsx` renders them with existing bone/ink tokens, 44 px targets and the existing 150 ms colour transition. Empty or unnamed provider rows are dropped and zero rows hide the block. No view counts, ratings, ranks or other numbers are invented; no Sheep Esports code, copy, logo, photography or data was copied. `tests/league-strip.test.mjs` is part of `npm test`.

- R-267 engine pin: consumers moved to `603a4bd9aa80a3e8c2deeaa9d7155c203a5f9d6a` after Avante Engine run `51141079228` passed; the league strip remains fixture-only and tests 2/2.
