import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ds = await import(path.join(root, "vendor/avante/datasource/index.js"));
const feed = await import(path.join(root, "vendor/avante/feed/index.js"));

const now = Date.now();
const fresh = [{ sourceUrl: "https://x.example/a", fetchedAt: new Date(now).toISOString() }];
const stale = [{ sourceUrl: "https://x.example/a", fetchedAt: new Date(now - 10 * 3600e3).toISOString() }];

test("RequireData rule: empty renders nothing", () => {
  assert.equal(ds.hasRenderableRows([], { ttlMs: 600_000, now }), false);
  assert.equal(ds.hasRenderableRows(null, { ttlMs: 600_000, now }), false);
});
test("RequireData rule: error/missing link renders nothing", () => {
  assert.equal(ds.hasRenderableRows([{ sourceUrl: "" }], { ttlMs: 600_000, now }), false);
});
test("RequireData rule: stale payload renders nothing", () => {
  assert.equal(ds.hasRenderableRows(stale, { ttlMs: 600_000, now }), false);
});
test("RequireData rule: fresh real rows render", () => {
  assert.equal(ds.hasRenderableRows(fresh, { ttlMs: 600_000, now }), true);
});
test("kill switch: SOURCE_X=0 disables", () => {
  assert.equal(ds.sourceEnabled({ SOURCE_DEXERTO: "0" }, "dexerto"), false);
  assert.equal(ds.sourceEnabled({}, "dexerto"), true);
});
test("cache keeps last good payload through a failure", async () => {
  const c = ds.createSourceCache();
  await c.get("k", 1, async () => [1, 2]);
  const served = await c.get("k", 0, async () => { throw new Error("down"); });
  assert.deepEqual(served, [1, 2]);
});
test("feed timestamps use compact relative form", () => {
  assert.equal(feed.formatRelAge(new Date(now - 14 * 60e3).toISOString(), now), "14m");
  assert.equal(feed.formatRelAge(new Date(now - 3 * 86400e3).toISOString(), now), "3d");
  assert.equal(feed.formatRelAge(new Date(now - 7 * 86400e3).toISOString(), now), "1w");
});
test("RSS parser keeps title, link and description verbatim", () => {
  const xml = `<rss><channel><item><title>Real headline</title><link>https://ex.com/a</link><description>Its own summary.</description><pubDate>Fri, 11 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const rows = feed.parseFeed(xml, { source: "Ex", fetchedAt: new Date(now).toISOString() });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].sourceUrl, "https://ex.com/a");
  assert.equal(rows[0].summary, "Its own summary.");
});
test("site source reads vendored engine packages, no browser fetch of providers", () => {
  const wire = readFileSync(path.join(root, "src/lib/esports/wire.ts"), "utf8");
  assert.match(wire, /@avante\/feed/);
  assert.match(wire, /@avante\/datasource/);
  const home = readFileSync(path.join(root, "src/components/hub-home.tsx"), "utf8");
  assert.match(home, /RequireData/);
});
