import { createSourceCache, sourceEnabled, TTL_MS } from "@avante/datasource";
import { parseFeed, dedupeFeed, classifyFeedItem, type FeedRow } from "@avante/feed";
import { esportsConfig } from "./config";

export type { FeedRow };
export type FeedCategory = "news" | "leaks" | "interviews" | "features";

export interface FeedItem extends FeedRow {
  category: FeedCategory;
  clicks: number;
}

export interface SourceStatus {
  id: string;
  enabled: boolean;
  rows: number;
  fetchedAt: string;
  note?: string;
}

/** Free RSS feeds verified to return real rows (probed 2026-12-12). A feed
    that stops returning rows drops out through RequireData, not a blank.
    Dot Esports removed its public feed (the URL now serves HTML), so it is
    out until a real feed URL exists — Dexerto alone carries the wire. */
export const RSS_FEEDS = [
  { source: "Dexerto", url: "https://www.dexerto.com/feed/" },
] as const;

export const cache = createSourceCache();

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": esportsConfig.userAgent, Accept: "application/rss+xml, application/xml, text/xml" },
    next: { revalidate: 600 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

export async function getWireNews(): Promise<{ items: FeedItem[]; status: SourceStatus[] }> {
  const fetchedAt = new Date().toISOString();
  const status: SourceStatus[] = [];
  const rows: FeedRow[] = [];
  for (const feed of RSS_FEEDS) {
    const id = feed.source.toLowerCase().replace(/[^a-z]+/g, "");
    if (!sourceEnabled(process.env, id) || !esportsConfig.live) {
      status.push({ id, enabled: false, rows: 0, fetchedAt, note: "switched off" });
      continue;
    }
    try {
      const parsed = parseFeed(await fetchText(feed.url), { source: feed.source, fetchedAt });
      rows.push(...parsed);
      status.push({ id, enabled: true, rows: parsed.length, fetchedAt });
    } catch (error) {
      status.push({ id, enabled: true, rows: 0, fetchedAt, note: error instanceof Error ? error.message : "fetch failed" });
    }
  }
  const items = dedupeFeed(rows).map((r) => ({ ...r, category: classifyFeedItem(r) as FeedCategory, clicks: 0 }));
  return { items, status };
}

export async function getWireNewsCached(): Promise<{ items: FeedItem[]; status: SourceStatus[] }> {
  if (!esportsConfig.live) return { items: [], status: [] };
  return cache.get("wire-news", TTL_MS.news, getWireNews);
}
