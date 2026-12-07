/**
 * TTL cache with stale-while-revalidate, shared between instances when a Redis
 * REST store is configured.
 *
 * Three properties matter here:
 *
 * 1. **Stale reads never block a render.** Once a value exists it is served
 *    until `ttlMs + staleMs`, and the refresh runs behind the response. On a
 *    free API tier that is the difference between a fast page and a 429.
 * 2. **Concurrent readers share one request.** `inFlight` keys on the cache key,
 *    so ten simultaneous page renders still make one upstream call.
 * 3. **Instances agree.** Without the shared layer every instance keeps its own
 *    copy, and two instances serve different counts for the same collection:
 *    `/tournaments` reported 42 circuits while `/api/health` reported 0, because
 *    the health instance's provider windows had timed out. The Redis copy is what
 *    makes them agree. A failed round trip falls back to the local copy, never
 *    to an error.
 */

import { kvEnabled, kvGet, kvSet } from "@/lib/kv";

import { esportsConfig } from "./config";

interface CacheEntry<T> {
  value: T;
  freshUntil: number;
  staleUntil: number;
  /** How long the value was fresh for, kept for `/api/health`. */
  ttlMs: number;
  /** The extra window it may be served stale for. */
  staleMs: number;
}

/** Whether a read was answered from this instance or from the shared store. */
export type CacheSource = "local" | "shared";

interface LocalEntry<T> extends CacheEntry<T> {
  /** When to consult the shared store again, so reads mostly stay in-process. */
  recheckAt: number;
  source: CacheSource;
}

const store = new Map<string, LocalEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

/** Keeps a long-lived instance from accumulating dead keys indefinitely. */
const MAX_ENTRIES = 64;

/** How long a local copy is trusted without a shared read. */
const RECHECK_MS = 30_000;

const SHARED_PREFIX = "esports:";

/** A board document is a few hundred KB at most; anything bigger is not kept. */
const MAX_SHARED_BYTES = 512_000;

function prune(now: number): void {
  if (store.size < MAX_ENTRIES) return;
  for (const [key, entry] of store) {
    if (entry.staleUntil <= now) store.delete(key);
  }
  // Still full of live entries: drop the oldest insertion order.
  while (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next();
    if (oldest.done) break;
    store.delete(oldest.value);
  }
}

/**
 * Whether the shared layer may be used.
 *
 * Never during `next build`: prerendering runs with no provider credentials and
 * an empty board, so a build-time write would publish that empty board to every
 * instance for a whole TTL window, and a build-time read would make every page
 * dynamic.
 */
function sharedActive(): boolean {
  return esportsConfig.live && kvEnabled();
}

async function readShared<T>(key: string): Promise<CacheEntry<T> | undefined> {
  if (!sharedActive()) return undefined;

  const raw = await kvGet(SHARED_PREFIX + key);
  if (!raw) return undefined;

  try {
    const parsed = JSON.parse(raw) as Partial<CacheEntry<T>>;
    if (typeof parsed.freshUntil !== "number") return undefined;
    if (typeof parsed.staleUntil !== "number") return undefined;
    if (Date.now() >= parsed.staleUntil) return undefined;
    return {
      value: parsed.value as T,
      freshUntil: parsed.freshUntil,
      staleUntil: parsed.staleUntil,
      // An entry written by an older instance carries neither figure; a zero
      // window is reported honestly rather than guessed at.
      ttlMs: typeof parsed.ttlMs === "number" ? parsed.ttlMs : 0,
      staleMs: typeof parsed.staleMs === "number" ? parsed.staleMs : 0,
    };
  } catch {
    // A malformed document is treated as absent: the next refresh rewrites it.
    return undefined;
  }
}

function remember<T>(key: string, entry: CacheEntry<T>, source: CacheSource): void {
  const now = Date.now();
  prune(now);
  store.set(key, { ...entry, recheckAt: now + RECHECK_MS, source });
}

function writeShared<T>(key: string, entry: CacheEntry<T>): void {
  if (!sharedActive()) return;

  const body = JSON.stringify(entry);
  if (body.length > MAX_SHARED_BYTES) return;

  const seconds = Math.max(1, Math.ceil((entry.staleUntil - Date.now()) / 1000));
  // Background, and never surfaced: this reader already has the value.
  void kvSet(SHARED_PREFIX + key, body, seconds).catch(() => undefined);
}

async function refresh<T>(
  key: string,
  ttlMs: number,
  staleMs: number,
  load: () => Promise<T>,
  consultShared: boolean,
): Promise<T> {
  const pending = inFlight.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = (async () => {
    try {
      if (consultShared) {
        // Another instance may have refreshed this while we were cold or stale,
        // in which case this request needs no upstream call at all.
        const shared = await readShared<T>(key);
        if (shared && Date.now() < shared.freshUntil) {
          remember(key, shared, "shared");
          return shared.value;
        }
      }

      const value = await load();
      const now = Date.now();
      const entry: CacheEntry<T> = {
        value,
        freshUntil: now + ttlMs,
        staleUntil: now + ttlMs + staleMs,
        ttlMs,
        staleMs,
      };
      remember(key, entry, "local");
      writeShared(key, entry);
      return value;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  return promise;
}

/**
 * Read through the cache.
 *
 * @param key       Stable key for the collection.
 * @param ttlMs     How long a value is served without any refresh.
 * @param load      Produces a fresh value. Must handle its own errors if it can
 *                  recover; a rejection propagates to the caller.
 * @param staleMs   Extra window in which the previous value is still served
 *                  while a refresh runs in the background. Defaults to 4× TTL.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  staleMs: number = ttlMs * 4,
): Promise<T> {
  const now = Date.now();
  const local = store.get(key) as LocalEntry<T> | undefined;

  if (local && now < local.freshUntil) return local.value;

  if (local && now < local.recheckAt) {
    // Known stale, and checked moments ago: serve it and refresh behind it.
    void refresh(key, ttlMs, staleMs, load, true).catch(() => undefined);
    return local.value;
  }

  if (local && now < local.staleUntil) {
    // Stale: ask the shared store once, in case another instance is fresher.
    const shared = await readShared<T>(key);
    if (shared && shared.freshUntil > local.freshUntil) {
      remember(key, shared, "shared");
      return shared.value;
    }
    remember(key, local, "local");
    void refresh(key, ttlMs, staleMs, load, true).catch(() => undefined);
    return local.value;
  }

  return refresh(key, ttlMs, staleMs, load, true);
}

/** Diagnostics for the health route. */
export function cacheSnapshot(): {
  key: string;
  fresh: boolean;
  expiresInMs: number;
  ttlMs: number;
  staleMs: number;
  source: CacheSource;
}[] {
  const now = Date.now();
  return Array.from(store.entries()).map(([key, entry]) => ({
    key,
    fresh: now < entry.freshUntil,
    expiresInMs: Math.max(0, entry.staleUntil - now),
    ttlMs: entry.ttlMs,
    staleMs: entry.staleMs,
    source: entry.source,
  }));
}

/** Whether entries are shared with the other instances. */
export function cacheShared(): boolean {
  return sharedActive();
}

/**
 * When this instance last completed a read, and which collection it read.
 *
 * An entry's own read time is its `freshUntil` minus its TTL, so the newest of
 * those is the last successful upstream read an operator can point at. The key
 * names what that read was for — `board:live`, `stats:opendota` — because the
 * time alone cannot tell a warm board beside a cold provider from the reverse.
 * It is observability, not proof across instances: another instance answers the
 * next request and reports its own reads.
 */
export function cacheWarmer(): { key: string; at: string } | null {
  let newest = 0;
  let newestKey = "";
  for (const [key, entry] of store) {
    const readAt = entry.freshUntil - entry.ttlMs;
    if (readAt > newest) {
      newest = readAt;
      newestKey = key;
    }
  }
  return newest > 0 ? { key: newestKey, at: new Date(newest).toISOString() } : null;
}

/**
 * When this instance last completed a read, or null when it has not read yet.
 *
 * The time alone, for a caller with no room for the collection; `cacheWarmer`
 * is the same fact with the key that names it.
 */
export function cacheWarmerAt(): string | null {
  return cacheWarmer()?.at ?? null;
}

/**
 * Refresh now, skipping the shared read so the provider really is called.
 *
 * Used by the authenticated sync endpoint, which exists to force a read; the
 * in-flight deduplication and the shared write still apply.
 */
export async function refreshCached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  staleMs: number = ttlMs * 4,
): Promise<T> {
  return refresh(key, ttlMs, staleMs, load, false);
}
