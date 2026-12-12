# Engine data contract — adding a live data block to any Avante site

Four rules, then one working example. The packages are `@avante/datasource`
(adapter contract, cache, kill switches, auto-hide logic), `@avante/feed`
(RSS parsing, dedupe, timestamps, credit lines) and `@avante/esports`
(normalised match/team shapes). Sites vendor the pinned copies; see
`engine.lock.json` and `docs/engine-pin.md`.

1. **Server-side only.** Adapters fetch; components never call a provider.
2. **Every item carries credit metadata**: `source`, `sourceUrl`,
   `publishedAt`, `fetchedAt` (plus `licence` where it applies). The UI shows
   this as a small line under the block, never as body copy.
3. **Cache with a short TTL per kind** (matches 60s live / 10min otherwise,
   transfers 15min, news 10min, team data 24h). Serve the last good payload
   through an outage with its `fetchedAt`; never blank the page.
4. **Auto-hide.** A block renders only when `hasRenderableRows(items, { ttlMs })`
   is true — real rows, valid links, fresh fetch. One item stays one item.
   No placeholder, no sample row, no "coming soon". If the top of a page has
   nothing, show the honest line with the last fetch time per source.

Kill switches: `SOURCE_<NAME>=0` in the environment switches one source off;
its blocks drop out cleanly.

## Working example (the wire rail on the Avante Esports home page)

```ts
// server adapter — src/lib/esports/wire.ts
import { parseFeed, dedupeFeed, classifyFeedItem } from "@avante/feed";
import { createSourceCache, TTL_MS } from "@avante/datasource";

const cache = createSourceCache();
export async function getWireNews() {
  const fetchedAt = new Date().toISOString();
  const xml = await (await fetch("https://www.dexerto.com/feed/")).text();
  return dedupeFeed(parseFeed(xml, { source: "Dexerto", fetchedAt }))
    .map((r) => ({ ...r, category: classifyFeedItem(r) }));
}
export const getWireNewsCached = () => cache.get("wire-news", TTL_MS.news, getWireNews);

// component — renders only with real, fresh rows
<RequireData items={items} kind="news">
  <section>…rows…</section>
  <CreditLine source={items[0].source} publishedAt={items[0].publishedAt} fetchedAt={items[0].fetchedAt} />
</RequireData>
```

Refresh on a schedule through the engine job/heartbeat path
(`GET /api/esports/sync`, bearer `CRON_SECRET`) rather than only on page hits.
If a model is ever used for classification, it goes through the engine router
(free lanes first, paid only above the $0.25 reserve) and records the resolved
model and effort in the log; it may classify items we already have, never
write a story. Reasoning effort: minimal for fetch/normalise, low for dedupe,
balanced for category assignment, high only when two sources disagree — and
then the site shows the higher-trust row and keeps both in the record.
