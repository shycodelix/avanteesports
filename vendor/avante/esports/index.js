/* @avante/esports — normalised shapes, source trust order, team codes.
   Plain JS shapes only; consuming sites map these onto their own types and
   keep both rows when two sources disagree (the higher-trust row renders,
   the other stays in the record — never a merged invented number). */

export const SOURCE_TRUST = Object.freeze([
  "riot", "opendota", "liquipedia", "pandascore", "vlr", "ballchasing", "rss",
]);

export const SOURCE_CREDIT = Object.freeze({
  liquipedia: { name: "Liquipedia", url: "https://liquipedia.net", licence: "CC BY-SA 3.0" },
  riot: { name: "Riot Esports API", url: "https://esports-api.lolesports.com" },
  pandascore: { name: "PandaScore", url: "https://pandascore.co" },
  opendota: { name: "OpenDota", url: "https://opendota.com" },
  ballchasing: { name: "ballchasing.com", url: "https://ballchasing.com" },
  vlr: { name: "VLR.gg", url: "https://www.vlr.gg" },
});

/** 2–4 letter code from a provider acronym or the team name itself. */
export function teamCode(name, acronym) {
  const a = String(acronym || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (a.length >= 2 && a.length <= 5) return a;
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const initials = words.map((w) => w[0]).join("").toUpperCase();
    return initials.length >= 2 ? initials.slice(0, 4) : words[0].slice(0, 3).toUpperCase();
  }
  return (words[0] || "?").slice(0, 3).toUpperCase();
}

/** OpenDota kills are not series scores — map a finished game to a 1–0
    verdict only when the provider states the winner. */
export function seriesVerdict(radiantWin, finished) {
  if (!finished || typeof radiantWin !== "boolean") return { home: null, away: null };
  return radiantWin ? { home: 1, away: 0 } : { home: 0, away: 1 };
}

/**
 * Normalised match:
 * { id, game, league, tournament, stage, bestOf, status: live|upcoming|completed,
 *   startsAt, home:{teamId,name,code,score}, away:{…}, source, sourceUrl,
 *   publishedAt, fetchedAt, alternatives?: [] }
 */
export function normaliseMatch(raw) {
  if (!raw || !raw.home?.name || !raw.away?.name || !raw.startsAt) return null;
  return {
    id: raw.id, game: raw.game, league: raw.league || "", tournament: raw.tournament || "",
    stage: raw.stage || "", bestOf: raw.bestOf ?? 3, status: raw.status || "upcoming",
    startsAt: raw.startsAt,
    home: { teamId: raw.home.teamId, name: raw.home.name, code: teamCode(raw.home.name, raw.home.code), score: raw.home.score ?? null },
    away: { teamId: raw.away.teamId, name: raw.away.name, code: teamCode(raw.away.name, raw.away.code), score: raw.away.score ?? null },
    source: raw.source, sourceUrl: raw.sourceUrl || "", publishedAt: raw.publishedAt || "",
    fetchedAt: raw.fetchedAt, alternatives: [],
  };
}

/** Two sources, one fixture: render the higher-trust row, keep both. */
export function resolveConflict(primary, secondary) {
  if (!secondary || secondary.source === primary.source) return primary;
  const agree =
    primary.home.score === secondary.home.score && primary.away.score === secondary.away.score;
  return agree ? primary : { ...primary, alternatives: [secondary] };
}
