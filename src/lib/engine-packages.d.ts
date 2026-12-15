declare module "@avante/datasource" {
  export const TTL_MS: Readonly<Record<string, number>>;
  export function sourceEnabled(env: Record<string, string | undefined>, name: string): boolean;
  export function credit(input: { source: string; sourceUrl: string; publishedAt?: string; fetchedAt: string; licence?: string }): Record<string, string>;
  export function hasRenderableRows(items: unknown[], opts?: { ttlMs?: number; now?: number }): boolean;
  export function createSourceCache(): {
    get<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T>;
    peek(key: string): { value: unknown; at: number } | undefined;
  };
}
declare module "@avante/feed" {
  export function stripTags(html: string): string;
  export interface FeedRow { id: string; title: string; summary: string; sourceUrl: string; source: string; publishedAt: string; fetchedAt: string; category: string; imageUrl?: string }
  export function parseFeed(xml: string, opts: { source: string; fetchedAt: string }): FeedRow[];
  export function dedupeFeed(rows: FeedRow[]): FeedRow[];
  export function classifyFeedItem(row: FeedRow): "news" | "leaks" | "interviews";
  export function formatRelAge(iso: string, now?: number): string;
  export function creditLine(item: { source: string; publishedAt?: string; fetchedAt?: string; licence?: string }): string;
}
declare module "@avante/esports" {
  export const SOURCE_TRUST: readonly string[];
  export const SOURCE_CREDIT: Readonly<Record<string, { name: string; url: string; licence?: string }>>;
  export function teamCode(name: string, acronym?: string): string;
  export function seriesVerdict(radiantWin: unknown, finished: boolean): { home: number | null; away: number | null };
  export function resolveConflict<T extends Record<string, unknown>>(primary: T, secondary: T | null): T;
}
