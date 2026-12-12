/* @avante/feed — RSS parsing, cross-source dedupe, ordering, compact
   timestamps ("14m", "3d", "1w" as measured on the reference), keyword
   classification, and the small credit line rendered under every block. */

export function stripTags(html) {
  return String(html || "")
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

function tag(xml, name, item) {
  const m = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? stripTags(m[1]) : "";
}

/** Parse RSS 2.0 / Atom items into normalised feed rows. Summary is the
    feed's own description, trimmed to two lines-worth; never rewritten. */
export function parseFeed(xml, { source, fetchedAt }) {
  const items = [...String(xml).matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map((m) => m[1]);
  const entries = [...String(xml).matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)].map((m) => m[1]);
  const rows = [];
  for (const item of items) {
    const link = tag(item, "link", item) || (item.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "");
    const title = tag(item, "title", item);
    if (!title || !/^https?:\/\//.test(link)) continue;
    rows.push({
      id: `${source}:${link}`,
      title,
      summary: tag(item, "description", item).slice(0, 280),
      sourceUrl: link,
      source,
      publishedAt: tag(item, "pubDate", item) || tag(item, "dc:date", item),
      fetchedAt,
      category: tag(item, "category", item).toLowerCase(),
      imageUrl: item.match(/<enclosure[^>]*url="([^"]+)"/i)?.[1],
    });
  }
  for (const item of entries) {
    const link = item.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? "";
    const title = tag(item, "title", item);
    if (!title || !/^https?:\/\//.test(link)) continue;
    rows.push({
      id: `${source}:${link}`, title, summary: tag(item, "summary", item).slice(0, 280),
      sourceUrl: link, source, publishedAt: tag(item, "published", item) || tag(item, "updated", item),
      fetchedAt, category: "", imageUrl: undefined,
    });
  }
  return rows;
}

export function dedupeFeed(rows) {
  const seen = new Map();
  for (const row of rows) {
    const key = row.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || !seen.has(key)) seen.set(key, row);
  }
  return [...seen.values()].sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0));
}

export const LEAK_WORDS = ["leak", "reportedly", "set to join", "expected to", "verbal agreement", "sources"];
export const INTERVIEW_WORDS = ["interview", "sits down", "opens up", "reacts to", "tells us"];

/** Keyword classification only — no model, nothing invented. */
export function classifyFeedItem(row) {
  const t = `${row.title} ${row.summary || ""}`.toLowerCase();
  if (INTERVIEW_WORDS.some((w) => t.includes(w))) return "interviews";
  if (LEAK_WORDS.some((w) => t.includes(w))) return "leaks";
  return "news";
}

/** "just now" | "14m" | "7h" | "3d" | "1w" — the reference's compact form. */
export function formatRelAge(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const mins = Math.floor((now - t) / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}

/** The small credit line under any block carrying external data. */
export function creditLine(item) {
  const parts = [item.source, formatRelAge(item.publishedAt || item.fetchedAt)];
  if (item.licence) parts.push(item.licence);
  return parts.filter(Boolean).join(" · ");
}
