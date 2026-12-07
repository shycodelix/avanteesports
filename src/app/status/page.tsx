import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";

import { PageHeader } from "@/components/page-header";
import {
  appleEnabled,
  authEnabled,
  missingProviderConfig,
  providerAvailability,
  sessionSecretSource,
} from "@/lib/auth/config";
import { originFromHeaders } from "@/lib/auth/oauth";
import { accountStoreHealth } from "@/lib/auth/store";
import { cacheShared, cacheWarmer } from "@/lib/esports/cache";
import { scraperHealth } from "@/lib/esports/web-scraper";
import { getProviderHealth } from "@/lib/content";
import { esportsConfig } from "@/lib/esports/config";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { openGraphBase } from "@/lib/site";
import type { ProviderHealth } from "@/lib/esports/types";
import { wordpressEnabled } from "@/lib/wordpress/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Feed status",
  description:
    "Which esports feeds, accounts and content sources this deployment can reach.",
  alternates: { canonical: "/status" },
  openGraph: openGraphBase("/status"),
  robots: { index: false, follow: false },
};

/** The freshness windows the board cache is configured with, in minutes. */
const CACHE_WINDOWS = Object.entries(esportsConfig.ttl)
  .map(([name, ms]) => `${name} ${Math.round(ms / 60_000)} min`)
  .join(" · ");

function State({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 border px-2 py-0.5 text-[10px] leading-4",
        ok
          ? "border-cobalt/50 bg-cobalt/10 text-bone"
          : "border-dashed border-bone/25 text-bone/45",
      )}
    >
      <span
        className={cn("h-1 w-1 rounded-full", ok ? "bg-cobalt" : "bg-bone/35")}
        aria-hidden
      />
      {label ?? (ok ? "Configured" : "Missing")}
    </span>
  );
}

function Row({
  name,
  state,
  env,
  detail,
  meta,
}: {
  name: string;
  state: React.ReactNode;
  env?: string;
  detail: string;
  meta?: string;
}) {
  return (
    <div className="grid gap-2 border-b border-bone/10 py-4 sm:grid-cols-12 sm:items-start sm:gap-4">
      <div className="sm:col-span-4">
        <h3 className="text-[13px] text-bone/85">{name}</h3>
        {env && <p className="mt-0.5 font-mono text-[10px] text-bone/30">{env}</p>}
      </div>
      <div className="sm:col-span-2">{state}</div>
      <div className="sm:col-span-6">
        <p className="text-[11px] leading-relaxed text-bone/45">{detail}</p>
        {meta && <p className="mt-1 text-[10px] text-bone/30">{meta}</p>}
      </div>
    </div>
  );
}

function healthMeta(entry: ProviderHealth | undefined): string | undefined {
  if (!entry) return undefined;
  const parts = [`${entry.items} items`, `${entry.latencyMs} ms`];
  if (entry.note) parts.push(entry.note);
  return parts.join(" · ");
}

export default async function StatusPage() {
  const [health, store, head] = await Promise.all([
    getProviderHealth(),
    accountStoreHealth(),
    headers(),
  ]);
  const byId = new Map(health.map((entry) => [entry.id, entry]));
  const providers = providerAvailability();
  const checkedAt = new Date().toISOString();

  const origin = originFromHeaders(head);
  const missing = {
    google: missingProviderConfig("google"),
    apple: missingProviderConfig("apple"),
  };
  const missingLabel = (provider: "google" | "apple"): string | undefined => {
    const list = missing[provider];
    return list.length > 0 ? `Missing: ${list.join(", ")}` : undefined;
  };

  const shared = store.backend === "shared";
  const onVolume = store.persistent && Boolean(process.env.AUTH_STORE_PATH?.trim());
  const scraper = scraperHealth();
  // The windows alone cannot say whether this instance ever read the board: a
  // fresh window on a cache that was never warmed is this container's first
  // request. The collection is named with it, so a warm board beside a cold
  // stats collection does not read as one last read of everything.
  const warmer = cacheWarmer();
  const cacheMeta = `Fresh for: ${CACHE_WINDOWS} · ${
    warmer ? `Read ${formatTime(warmer.at)} (${warmer.key})` : "Not read by this instance yet"
  }`;
  const storeLabel = shared
    ? "Shared"
    : store.persistent
      ? onVolume
        ? "On a volume"
        : "Ephemeral"
      : "Memory only";

  const secret = sessionSecretSource();
  const emailState =
    !authEnabled()
      ? { ok: false, label: "Off" }
      : secret === "environment"
        ? { ok: true, label: "AUTH_SECRET" }
        : secret === "file"
          ? { ok: true, label: "Generated" }
          : { ok: true, label: "In memory" };

  const emailDetail =
    secret === "environment"
      ? "Built-in sign-up and sign-in: scrypt-hashed passwords, eight-character minimum, six failed attempts per address per 15 minutes. Sessions are signed with AUTH_SECRET. No verification mail is sent — no mail service is configured."
      : secret === "file"
        ? "AUTH_SECRET is not set, so a signing secret was generated once and kept beside the profile store. Accounts work as they are; a redeploy that replaces the container filesystem issues a new secret and signs everyone out. Set AUTH_SECRET to keep sessions across redeploys."
        : "AUTH_SECRET is not set and the store directory is not writable, so the signing secret lives in memory only: sessions survive requests but not a restart. Set AUTH_SECRET for a stable one.";

  /**
   * How long this container has been up. The environment is read once at start,
   * so a key added to the deployment only appears after a restart — this is how
   * to tell "not set" from "set, but this container predates it".
   */
  const uptime = Math.floor(process.uptime());
  const uptimeLabel =
    uptime < 120
      ? `${uptime}s`
      : uptime < 7200
        ? `${Math.round(uptime / 60)} min`
        : `${Math.round(uptime / 3600)} h`;

  return (
    <>
      <PageHeader
        label="Status"
        title={
          <>
            What is
            <br />
            switched on.
          </>
        }
        description="The feeds, accounts and content sources this deployment can reach, and the environment variable behind each one. Nothing on this page exposes a credential."
        meta={[
          { label: "Checked", value: `${formatTime(checkedAt)} PHT` },
          { label: "Server up", value: uptimeLabel },
          { label: "Competition data", value: esportsConfig.live ? "Enabled" : "Disabled" },
        ]}
      />

      <div className="wrap py-12 md:py-16">
        <section>
          <h2 className="display-lg">Competition feeds</h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-bone/45">
            Competition pages render provider-returned data only. A feed that is missing or
            failing leaves its rows empty; nothing is substituted.
          </p>

          <div className="mt-6">
            <Row
              name="PandaScore"
              env="PANDASCORE_TOKEN"
              state={<State ok={Boolean(esportsConfig.pandascore.token)} />}
              detail="Running, upcoming and past matches and tournaments across every mapped title. The videogame list is read from the API daily, so a renamed game keeps working."
              meta={healthMeta(byId.get("pandascore"))}
            />
            <Row
              name="OpenDota"
              env="no key required"
              state={<State ok={byId.get("opendota")?.ok ?? false} label={byId.get("opendota")?.ok ? "Answering" : "Idle"} />}
              detail="Dota 2 pro matches, team ratings and selected pro-player aggregates."
              meta={healthMeta(byId.get("opendota"))}
            />
            <Row
              name="VLR mirror"
              env="VLR_API_URL"
              state={<State ok={Boolean(esportsConfig.vlr.baseUrl)} />}
              detail="Optional VALORANT feed, only from a mirror you are authorised to use."
              meta={healthMeta(byId.get("vlr"))}
            />
            <Row
              name="Board cache"
              env="UPSTASH_REDIS_REST_URL / _TOKEN"
              meta={cacheMeta}
              state={
                <State
                  ok={cacheShared()}
                  label={cacheShared() ? "Shared" : "Per instance"}
                />
              }
              detail={
                cacheShared()
                  ? "Provider payloads, the board and its counts are cached in the same Redis store as profiles, so every instance serves the same numbers."
                  : "Cached per server instance, so two instances can serve different counts for the same collection. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to share them."
              }
            />
            <Row
              name="Master switch"
              env="ESPORTS_LIVE"
              state={<State ok={esportsConfig.live} label={esportsConfig.live ? "On" : "Off"} />}
              detail="Set ESPORTS_LIVE=0 to stop all outbound provider calls and show empty competition states."
            />
          </div>
        </section>

        <section className="mt-14">
          <h2 className="display-lg">Reader accounts</h2>
          <div className="mt-6">
            <Row
              name="Email & password"
              env="AUTH_SECRET"
              state={<State ok={emailState.ok} label={emailState.label} />}
              detail={emailDetail}
            />
            <Row
              name="Google"
              env="GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET"
              state={<State ok={providers.google} />}
              detail="Optional. Authorisation-code flow with PKCE; the redirect URI below must be registered in the Google Cloud console exactly as written."
              meta={missingLabel("google")}
            />
            {appleEnabled() && (
              <Row
                name="Apple"
                env="APPLE_ID + APPLE_SECRET or APPLE_TEAM_ID / APPLE_KEY_ID / APPLE_PRIVATE_KEY"
                state={<State ok={providers.apple} />}
                detail="Parked behind AUTH_APPLE=1. The client secret JWT is signed here from the .p8 key, and the Apple return URL must match the callback below exactly."
                meta={missingLabel("apple")}
              />
            )}
            <Row
              name="Profile store"
              env={shared ? "UPSTASH_REDIS_REST_URL / _TOKEN" : "AUTH_STORE_PATH"}
              state={<State ok={shared || onVolume} label={storeLabel} />}
              detail={
                shared
                  ? "Profiles live in a Redis REST store shared by every instance, so an account made on one is usable on another and survives a redeploy."
                  : onVolume
                    ? "Profiles live in the directory AUTH_STORE_PATH points at, so accounts survive a restart of this instance."
                    : "Profiles are a JSON file on this container: they survive requests but not a restart or redeploy, and a second instance would not see them. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to share them."
              }
              meta={`${store.users} ${store.users === 1 ? "profile" : "profiles"} stored`}
            />
          </div>

          <div className="mt-8 border border-bone/15 bg-ink-2 p-5">
            <h3 className="text-[10px] uppercase tracking-[0.12em] text-bone/35">
              Callback URLs to register
            </h3>
            <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-bone/45">
              Built from the request host this page was reached on ({origin}). They must
              match the provider console byte for byte — a trailing slash, the wrong
              subdomain or a different protocol is what a <code>redirect_uri_mismatch</code>{" "}
              is. Set <code className="text-bone/60">AUTH_URL</code> to pin the origin when
              the site is reached through a proxy.
            </p>
            <ul className="mt-3 space-y-1.5 font-mono text-[11px] leading-relaxed text-bone/70">
              <li>
                <span className="text-bone/35">Google</span>{" "}
                {origin}/api/auth/callback/google
              </li>
              {appleEnabled() && (
                <li>
                  <span className="text-bone/35">Apple</span>{" "}
                  {origin}/api/auth/callback/apple
                </li>
              )}
            </ul>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="display-lg">Content & scheduling</h2>
          <div className="mt-6">
            <Row
              name="Team scraper"
              env="public VLR pages"
              state={
                <State
                  ok={scraper !== undefined && scraper.ok}
                  label={
                    scraper === undefined
                      ? "Idle"
                      : scraper.ok
                        ? `${scraper.rows} rows`
                        : "Empty"
                  }
                />
              }
              detail="Direct web extraction of a team's public VLR page for roster, staff and socials. A page that is blocked or has changed its markup is reported here instead of yielding half a team."
              meta={scraper?.note}
            />
            <Row
              name="Headless WordPress"
              env="WORDPRESS_API_URL"
              state={<State ok={wordpressEnabled()} />}
              detail="Reads /wp-json/wp/v2/posts with a five-minute ISR window and merges CMS stories into the newsroom. Unset, the desk's own articles render alone."
            />
            <Row
              name="Scheduled refresh"
              env="CRON_SECRET"
              state={<State ok={Boolean(process.env.CRON_SECRET?.trim())} />}
              detail="Protects GET /api/esports/sync for an external scheduler. Call it no more often than every five minutes."
            />
            <Row
              name="Transfers feed"
              env="no verified source"
              state={<State ok={false} label="Not connected" />}
              detail="The tracker is built and filtered, but no source supplies verified roster changes yet, so no rows are published."
            />
          </div>
        </section>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-bone/10 pt-5 text-[11px] text-bone/35">
          <span>
            Machine-readable copy at{" "}
            <Link
              href="/api/health"
              className="underline decoration-bone/25 underline-offset-4 transition-colors hover:text-bone"
            >
              /api/health
            </Link>
          </span>
          <span>
            The deployment detail in <code className="text-bone/50">/api/health</code> is
            returned only with the revalidation secret; the public body carries provider
            state and counts.
          </span>
          <span>
            Setup notes: <code className="text-bone/50">.env.example</code> and{" "}
            <code className="text-bone/50">README.md</code>
          </span>
        </div>
      </div>
    </>
  );
}
