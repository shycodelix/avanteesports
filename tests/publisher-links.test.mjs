import assert from "node:assert/strict";
import test from "node:test";
import { PUBLISHERS, publisherLinks } from "../src/lib/esports/publisher-links.ts";

const dota = PUBLISHERS[0];
const stamp = "2026-12-17T00:00:00.000Z";
const entry = (url, publishedAt = stamp) => ({ title: "Gameplay Update", sourceUrl: url, publishedAt });
const valve = "https://store.steampowered.com/news/app/";

test("selected publisher links use the exact HTTPS game and canonical article", () => {
  const rows = publisherLinks([
    entry(valve + "570/view/4?ignored=1"),
    entry(valve + "730/view/4"),
    entry("https://unrelated.example/news/app/570/view/4"),
    entry(valve + "570/view/8", "invalid"),
  ], dota);
  assert.deepEqual(rows, [{ title: "Gameplay Update", url: valve + "570/view/4", publishedAt: stamp, game: "Dota 2" }]);
});

test("deduplicates by canonical link, not repeated patch headline, and caps newest four", () => {
  const rows = publisherLinks([
    ...Array.from({ length: 7 }, (_, i) => entry(valve + `570/view/${i}`, `2026-12-${10 + i}T00:00:00Z`)),
    entry(valve + "570/view/4/?duplicate=1", "2026-12-14T00:00:00Z"),
  ], dota);
  assert.deepEqual(rows.map((r) => r.url), [6, 5, 4, 3].map((i) => valve + `570/view/${i}`));
});
