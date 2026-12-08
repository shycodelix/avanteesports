import type { MetadataRoute } from "next";

import { SITE_NAME } from "@/lib/site";

/**
 * The web app manifest.
 *
 * It decides the name, colour and icon a reader sees when they add the desk to a
 * home screen, and it gives crawlers the site's own title and summary instead of
 * a guess. Next links it from every page automatically, so there is no `<link>`
 * to keep in step by hand. The icon is the existing brand mark rather than a
 * second copy of the logo kept only for this file.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — esports media house`,
    short_name: SITE_NAME,
    description:
      "Cebu-born esports media house: competition coverage, a creative studio, a talent agency and an event platform across every title.",
    start_url: "/",
    scope: "/",
    // Stable identity for the installed app, whatever else in this file changes.
    id: "/",
    display: "standalone",
    background_color: "#0a0c0d",
    theme_color: "#0a0c0d",
    lang: "en",
    categories: ["news", "sports", "entertainment"],
    shortcuts: [
      { name: "Newsroom", short_name: "News", url: "/news" },
      { name: "Matches & live scores", short_name: "Matches", url: "/matches" },
      { name: "Tournament standings", short_name: "Leagues", url: "/leagues" },
      { name: "Circuits & brackets", short_name: "Circuits", url: "/tournaments" },
      { name: "Team & player stats", short_name: "Stats", url: "/stats" },
      { name: "Events calendar", short_name: "Events", url: "/events" },
      { name: "Team directory", short_name: "Teams", url: "/teams" },
      { name: "Merch & jersey lookbook", short_name: "Merch", url: "/merch" },
    ],
    icons: [
      {
        src: "/brand/avante-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
