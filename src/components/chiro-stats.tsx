"use client";

import { useCallback, useEffect, useState } from "react";

import type { ChiroBoard, ChiroFailureReason } from "@/lib/esports/providers/chiro";

/**
 * The chiro.gg board, fetched after paint.
 *
 * The corpus read is three upstream requests and a few thousand rows, so it is
 * deliberately not part of the page render: `/stats` stays fast and static-ish,
 * and this panel carries its own loading, empty and error states. A failed read
 * says what happened and offers a retry — it never shows a zeroed table, because
 * a fake zero reads as a real result.
 */

type PanelState =
  | { status: "loading" }
  | { status: "ready"; data: ChiroBoard; staleReason?: ChiroFailureReason }
  | { status: "error"; reason: ChiroFailureReason; detail: string };

const FAILURE_COPY: Record<ChiroFailureReason, string> = {
  timeout: "The corpus did not answer in time.",
  upstream: "The corpus answered with an error.",
  shape: "The corpus changed shape and could not be read.",
};

function formatBuilt(value: string): string {
  if (value === "unknown") return "build stamp unavailable";
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return value;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(parsed));
}

function Column({
  label,
  numeric = false,
}: {
  label: string;
  numeric?: boolean;
}) {
  return (
    <th
      scope="col"
      className={`whitespace-nowrap px-2 py-2 text-[10px] font-normal tracking-[0.02em] text-bone/45 ${
        numeric ? "text-right" : "text-left"
      }`}
    >
      {label}
    </th>
  );
}

export function ChiroStatsPanel() {
  const [state, setState] = useState<PanelState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // A shared filter belongs in the URL, so a filtered board is a link. The
  // initializer hydrates it from the address bar once, at mount — an effect
  // calling setState synchronously here would cascade instead.
  const [region, setRegion] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("chiro-region"),
  );
  /** Seconds until the route's Retry-After allows another read. */
  const [blocked, setBlocked] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetch("/api/chiro", { signal: controller.signal })
      .then(async (response) => {
        // A shared filter belongs in the URL, so a filtered board is a link:
        // the first read hydrates it from the address bar. It happens in this
        // callback, not the effect body — a synchronous setState there would
        // cascade a render before the fetch has even begun.
        if (attempt === 0 && typeof window !== "undefined") {
          const fromUrl = new URLSearchParams(window.location.search).get("chiro-region");
          if (fromUrl) setRegion((current) => current ?? fromUrl);
        }
        // The route answers a failed upstream with Retry-After; honouring it
        // here keeps a hammering reader from turning one outage into many.
        const retryAfter = Number(response.headers.get("retry-after") ?? "0");
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          setBlocked(Math.min(120, Math.ceil(retryAfter)));
        }
        const body: unknown = await response.json().catch(() => null);
        const payload = body as
          | { ok: true; data: ChiroBoard; stale?: boolean; reason?: ChiroFailureReason }
          | { ok: false; reason?: ChiroFailureReason; detail?: string }
          | null;

        if (!response.ok || !payload || payload.ok !== true) {
          const failure = payload && payload.ok === false ? payload : null;
          throw Object.assign(new Error(failure?.detail ?? "request failed"), {
            reason: failure?.reason ?? "upstream",
          });
        }
        return { data: payload.data, stale: payload.stale === true, reason: payload.reason };
      })
      .then(({ data, stale, reason }) => {
        if (cancelled) return;
        setState({ status: "ready", data, ...(stale ? { staleReason: reason ?? "upstream" } : {}) });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof Error && error.name === "AbortError") return;
        const reason =
          (error as { reason?: ChiroFailureReason }).reason ?? "upstream";
        setState({
          status: "error",
          reason,
          detail: error instanceof Error ? error.message : "unknown error",
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    // Reset from the event, not from the effect that reacts to it.
    setState({ status: "loading" });
    setBlocked(0);
    setAttempt((value) => value + 1);
  }, []);

  // The Retry-After countdown: one tick a second until the route allows a read.
  useEffect(() => {
    if (blocked <= 0) return;
    const timer = setInterval(
      () => setBlocked((value) => (value > 1 ? value - 1 : 0)),
      1000,
    );
    return () => clearInterval(timer);
  }, [blocked]);

  function applyRegion(next: string | null) {
    setRegion(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("chiro-region", next);
    else url.searchParams.delete("chiro-region");
    window.history.replaceState(null, "", url);
  }

  const board = state.status === "ready" ? state.data : null;
  const regions = board
    ? [...new Set([...board.players, ...board.teams].map((entry) => entry.region).filter(Boolean))].sort()
    : [];
  const players =
    board && region ? board.players.filter((entry) => entry.region === region) : (board?.players ?? []);
  const teams =
    board && region ? board.teams.filter((entry) => entry.region === region) : (board?.teams ?? []);

  return (
    <section className="mb-10 border border-bone/15 bg-ink-2">
      <span aria-hidden className="tricolor-rule block h-[3px]" />
      <div className="p-5 md:p-7">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-bone/10 pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl tracking-[-0.03em] text-bone">
              Valorant pro board
            </h2>
            <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-bone/55">
              Per-map rating, ACS, KAST and ADR summed from the open
              chiro.gg/data/query corpus. Figures are averages across every map in
              the month listed, not a live scoreboard.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="border border-bone/15 px-2 py-1 text-[10px] text-bone/55">
              Source · chiro.gg/data/query
            </span>
            {board && regions.length > 1 && (
              <label className="flex items-center gap-1.5 text-[10px] text-bone/45">
                Region
                <select
                  value={region ?? ""}
                  onChange={(event) => applyRegion(event.target.value || null)}
                  className="border border-bone/15 bg-ink px-1.5 py-1 text-[11px] text-bone"
                >
                  <option value="">All</option>
                  {regions.map((entry) => (
                    <option key={entry} value={entry}>
                      {entry}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </header>

        {state.status === "loading" && (
          <div className="py-8" role="status" aria-live="polite">
            <p className="text-[12px] text-bone/55">Reading the corpus…</p>
            <div className="mt-4 space-y-2" aria-hidden>
              {[0, 1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="route-skeleton-block h-6 border border-bone/10 bg-ink-3"
                  style={{ animationDelay: `${row * 90}ms` }}
                />
              ))}
            </div>
          </div>
        )}

        {state.status === "error" && (
          <div className="py-6" role="alert">
            <p className="text-[13px] text-bone">{FAILURE_COPY[state.reason]}</p>
            <p className="mt-2 max-w-xl text-[11px] leading-relaxed text-bone/55">
              No numbers are shown rather than stale or invented ones. The panel
              will read the corpus again on request.
            </p>
            <p className="mt-2 font-mono text-[10px] text-bone/35">{state.detail}</p>
            <button
              type="button"
              onClick={retry}
              disabled={blocked > 0}
              className="mt-4 border border-bone/25 px-3 py-1.5 text-[11px] text-bone/80 transition-colors hover:border-accent-1 hover:text-bone disabled:cursor-not-allowed disabled:border-bone/10 disabled:text-bone/35 disabled:hover:border-bone/10"
            >
              {blocked > 0 ? `Try again — the source asks for a pause (${blocked}s)` : "Try again"}
            </button>
          </div>
        )}

        {state.status === "ready" && (
          <>
            {state.staleReason && (
              <p
                role="status"
                className="mt-4 border border-accent-3/40 bg-ink-3 px-3 py-2 text-[11px] leading-relaxed text-bone/70"
              >
                The live corpus is unavailable ({FAILURE_COPY[state.staleReason].toLowerCase()})
                — these are the last numbers this instance read successfully, not a live board.
              </p>
            )}
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-[11px]">
              <div>
                <dt className="text-bone/45">Month</dt>
                <dd className="tnum mt-0.5 text-bone">{state.data.month}</dd>
              </div>
              <div>
                <dt className="text-bone/45">Player-maps read</dt>
                <dd className="tnum mt-0.5 text-bone">
                  {state.data.sampledRows.toLocaleString("en-GB")}
                </dd>
              </div>
              <div>
                <dt className="text-bone/45">Players / teams</dt>
                <dd className="tnum mt-0.5 text-bone">
                  {state.data.sampledPlayers.toLocaleString("en-GB")} /{" "}
                  {state.data.sampledTeams.toLocaleString("en-GB")}
                </dd>
              </div>
              <div>
                <dt className="text-bone/45">Corpus built</dt>
                <dd className="mt-0.5 text-bone">{formatBuilt(state.data.built)}</dd>
              </div>
            </dl>

            <div className="mt-6 grid gap-8 xl:grid-cols-12">
              <div className="min-w-0 xl:col-span-7">
                <h3 className="text-[11px] tracking-[0.02em] text-bone/55">
                  Players · top rating, min 6 maps
                </h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[26rem] border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-bone/10">
                        <Column label="Player" />
                        <Column label="Team" />
                        <Column label="Rating" numeric />
                        <Column label="ACS" numeric />
                        <Column label="K/D" numeric />
                        <Column label="KAST" numeric />
                        <Column label="ADR" numeric />
                        <Column label="Maps" numeric />
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((player, index) => (
                        <tr
                          key={player.id}
                          className="border-b border-bone/5 last:border-0"
                        >
                          <td className="whitespace-nowrap px-2 py-1.5 text-bone">
                            <span className="tnum mr-2 text-bone/35">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            {player.player}
                          </td>
                          <td className="max-w-[10rem] truncate px-2 py-1.5 text-bone/55">
                            {player.team}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-accent-1">
                            {player.rating.toFixed(2)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/80">
                            {player.acs.toFixed(1)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/80">
                            {player.kd.toFixed(2)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/80">
                            {player.kast.toFixed(1)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/80">
                            {player.adr.toFixed(1)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/45">
                            {player.maps}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {players.length === 0 && (
                  <p className="py-4 text-[11px] text-bone/55">
                    No ranked player rows from this region in the month read — clear the filter
                    to see every region.
                  </p>
                )}
              </div>

              <div className="min-w-0 xl:col-span-5">
                <h3 className="text-[11px] tracking-[0.02em] text-bone/55">
                  Teams · most maps, win rate
                </h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[18rem] border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-bone/10">
                        <Column label="Team" />
                        <Column label="Region" />
                        <Column label="Win %" numeric />
                        <Column label="Rating" numeric />
                        <Column label="Maps" numeric />
                      </tr>
                    </thead>
                    <tbody>
                      {teams.map((team) => (
                        <tr key={team.team} className="border-b border-bone/5 last:border-0">
                          <td className="max-w-[11rem] truncate px-2 py-1.5 text-bone">
                            {team.team}
                          </td>
                          <td className="px-2 py-1.5 uppercase text-bone/45">
                            {team.region || "—"}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-accent-2">
                            {team.winPct.toFixed(1)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/80">
                            {team.rating.toFixed(2)}
                          </td>
                          <td className="tnum px-2 py-1.5 text-right text-bone/45">
                            {team.maps}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {teams.length === 0 && (
                  <p className="py-4 text-[11px] text-bone/55">
                    No team cleared the ten-map cut in this region in the month read.
                  </p>
                )}
              </div>
            </div>

            <p className="mt-5 border-t border-bone/10 pt-3 text-[10px] leading-relaxed text-bone/35">
              Averages are per map, matching how VLR publishes them; K/D is summed
              kills over summed deaths. A player&rsquo;s team is the club on their
              most recent row in the month, so a mid-month transfer reads as the
              team they finished on. Nothing here is normalised across titles.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
