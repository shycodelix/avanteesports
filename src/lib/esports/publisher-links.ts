export const PUBLISHERS = [
  { game: "Dota 2", app: "570" },
  { game: "Counter-Strike 2", app: "730" },
] as const;

export type Publisher = (typeof PUBLISHERS)[number];
type FeedLink = { title: string; sourceUrl: string; publishedAt: string };
export type PublisherLink = { title: string; url: string; publishedAt: string; game: Publisher["game"] };

export function publisherLinks(rows: FeedLink[], publisher: Publisher): PublisherLink[] {
  const cards = new Map<string, PublisherLink>();
  const path = new RegExp(`^/news/app/${publisher.app}/view/[0-9]+/?$`);
  for (const row of rows) {
    let url: URL;
    try { url = new URL(row.sourceUrl); } catch { continue; }
    const date = Date.parse(row.publishedAt);
    const title = row.title.trim().slice(0, 160);
    if (url.origin !== "https://store.steampowered.com" || url.username || url.password || !path.test(url.pathname) || !title || !Number.isFinite(date)) continue;
    const canonical = url.origin + url.pathname.replace(/\/$/, "");
    cards.set(canonical, { title, url: canonical, publishedAt: new Date(date).toISOString(), game: publisher.game });
  }
  return [...cards.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 4);
}
