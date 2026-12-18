import { parseFeed } from "@avante/feed";
import { cached } from "./cache";
import { esportsConfig } from "./config";
import { PUBLISHERS, publisherLinks, type Publisher } from "./publisher-links";

async function fetchUpdates(publisher: Publisher) {
  const response = await fetch(`https://store.steampowered.com/feeds/news/app/${publisher.app}/`, {
    headers: { Accept: "application/rss+xml", "User-Agent": esportsConfig.userAgent },
    redirect: "error",
    signal: AbortSignal.timeout(esportsConfig.timeoutMs),
    next: { revalidate: 1800 },
  });
  if (!response.ok) throw new Error("Publisher feed unavailable");
  const xml = await response.text();
  if (xml.length > 2_000_000 || !/<rss(?:\s|>)/i.test(xml)) throw new Error("Expected a bounded RSS feed");
  return publisherLinks(parseFeed(xml, { source: "Valve", fetchedAt: new Date().toISOString() }), publisher);
}

export async function getPublisherUpdates() {
  if (!esportsConfig.live) return [];
  const sources = await Promise.allSettled(PUBLISHERS.map((publisher) =>
    cached(`publisher:${publisher.app}`, 30 * 60_000, () => fetchUpdates(publisher)),
  ));
  return sources.flatMap((source) => source.status === "fulfilled" ? source.value : []);
}
