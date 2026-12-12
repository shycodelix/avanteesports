/* @avante/datasource — adapter contract, credit metadata, kill switches,
   last-good SWR cache in memory, and the auto-hide rule as pure logic.
   React rendering lives in the consuming site (RequireData); the rule itself
   (`hasRenderableRows`) is here so it can be tested without a DOM. */

export const TTL_MS = Object.freeze({
  liveMatch: 60_000,
  matches: 600_000,
  transfers: 900_000,
  news: 600_000,
  team: 86_400_000,
  tournaments: 3_600_000,
});

/** One env var per source; "0" switches the source off. */
export function sourceEnabled(env, name) {
  return env[`SOURCE_${name.toUpperCase()}`] !== "0";
}

/** Normalised item envelope every adapter returns. */
export function credit({ source, sourceUrl, publishedAt, fetchedAt, licence }) {
  return {
    source,
    sourceUrl: sourceUrl || "",
    publishedAt: publishedAt || "",
    fetchedAt,
    ...(licence ? { licence } : {}),
  };
}

/** The auto-hide question: real rows, a valid link, and not older than TTL. */
export function hasRenderableRows(items, { ttlMs, now = Date.now() } = {}) {
  if (!Array.isArray(items) || items.length === 0) return false;
  const ok = items.filter((item) => item && item.sourceUrl && /^https?:\/\//.test(item.sourceUrl));
  if (ok.length === 0) return false;
  if (ttlMs) {
    const freshest = Math.max(...ok.map((i) => Date.parse(i.fetchedAt || i.publishedAt || "") || 0));
    if (!freshest || now - freshest > ttlMs) return false;
  }
  return true;
}

/** In-memory SWR cache that keeps the last good payload through failures. */
export function createSourceCache() {
  const store = new Map();
  const inflight = new Map();
  return {
    async get(key, ttlMs, load) {
      const hit = store.get(key);
      if (hit && Date.now() - hit.at < ttlMs) return hit.value;
      if (inflight.has(key)) return inflight.get(key);
      const promise = (async () => {
        try {
          const value = await load();
          if (value && (!Array.isArray(value) || value.length > 0)) {
            store.set(key, { value, at: Date.now() });
          }
          return value;
        } catch (error) {
          if (hit) return hit.value; // serve last good, never blank
          throw error;
        } finally {
          inflight.delete(key);
        }
      })();
      inflight.set(key, promise);
      return promise;
    },
    peek(key) {
      return store.get(key);
    },
  };
}
