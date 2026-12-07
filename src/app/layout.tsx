import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Suspense } from "react";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";

import "./globals.css";
import { LiveTicker, LiveTickerFallback } from "@/components/live-ticker";
import { MotionProvider } from "@/components/motion-provider";
import { PerformanceMetrics } from "@/components/performance-metrics";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SmoothScrollLoader } from "@/components/smooth-scroll-loader";
import { TitleFilterBar, TitleFilterBarFallback } from "@/components/title-filter-bar";
import { COLORWAY_SCRIPT } from "@/lib/colorway";
import { getLiveBoard, getSocials, transfersAvailable } from "@/lib/content";
import { SITE_URL } from "@/lib/site";
import { organisationJsonLd, websiteJsonLd } from "@/lib/structured-data";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

const sans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

export const viewport: Viewport = {
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0c0d" },
  ],
};

/**
 * Runs before the first paint so the remembered theme is already on `<html>`.
 *
 * Without this a dark-mode reader would see one dark frame before the toggle
 * applied the light theme, and a light-mode reader the reverse. It reads the same
 * key as `components/theme-toggle.tsx`, falls back to the system preference and
 * fails quietly when storage is blocked.
 */
const THEME_SCRIPT = `(function(){try{var stored=localStorage.getItem("avante-theme");var light=stored?stored==="light":window.matchMedia("(prefers-color-scheme: light)").matches;document.documentElement.dataset.theme=light?"light":"dark";}catch(error){}})();`;

export function generateMetadata(): Metadata {
  const googleVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

  return {
    // A static base, not the request's host: reading headers here made every
    // route dynamic and threw away the ISR windows declared on the pages. The
    // published origin is where a shared link is opened, so it is the right base
    // for canonical URLs and cards; NEXT_PUBLIC_SITE_URL pins it elsewhere.
    metadataBase: new URL(SITE_URL),
    ...(googleVerification ? { verification: { google: googleVerification } } : {}),
    title: {
    default: "Avante Esports — Built to move forward",
    template: "%s · Avante Esports",
  },
  description:
    "Cebu-born esports media house. A newsroom, creative studio, talent agency and event platform for Philippine esports — competition, coverage and culture across every title.",
  keywords: [
    "Avante Esports",
    "Philippine esports",
    "Cebu esports",
    "esports media",
    "grassroots tournaments",
    "creator agency",
    "cosplay",
    "watch parties",
  ],
  authors: [{ name: "Avante Esports" }],
  creator: "@avanteesports.gg",
  openGraph: {
    type: "website",
    siteName: "Avante Esports",
    locale: "en_PH",
    // A page that sets its own `openGraph` replaces this object; one that does
    // not still unfurls under the site address rather than none.
    url: "/",
    title: "Avante Esports — Built to move forward",
    description:
      "Cebu-born esports media house: a newsroom, a creative studio, a talent agency and an event platform, all under one mark.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Avante Esports — logo and wordmark",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@avanteesports.gg",
    creator: "@avanteesports.gg",
    images: [{ url: "/twitter-image", alt: "Avante Esports — logo and wordmark" }],
  },
  };
}
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // One read for the whole shell: the ticker and the header's live counter are
  // the same cached board, so they can never disagree about what is on air.
  const board = await getLiveBoard();
  const socials = getSocials();

  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <Script id="theme" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        <Script id="colorway" strategy="beforeInteractive">
          {COLORWAY_SCRIPT}
        </Script>
        <MotionProvider>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(organisationJsonLd()).replace(/</g, "\\u003c"),
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(websiteJsonLd()).replace(/</g, "\\u003c"),
            }}
          />
          <SmoothScrollLoader />
          <link
            rel="alternate"
            type="application/rss+xml"
            title="Avante Esports — newsroom"
            href="/feed.xml"
          />
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-cobalt focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
          >
            Skip to content
          </a>
          <SiteHeader
            liveCount={board.live.length}
            socials={socials}
            transfers={transfersAvailable()}
          />
          <Suspense fallback={<LiveTickerFallback />}>
            <LiveTicker board={board} />
          </Suspense>
          {/* `useSearchParams` needs a boundary above it; the fallback is the
              same fixed-height strip, so the bar settles instead of shifting. */}
          <Suspense fallback={<TitleFilterBarFallback />}>
            <TitleFilterBar />
          </Suspense>
          <main id="main">{children}</main>
          <SiteFooter />
          <PerformanceMetrics />
        </MotionProvider>
      </body>
    </html>
  );
}
