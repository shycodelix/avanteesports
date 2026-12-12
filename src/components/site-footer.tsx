import Link from "next/link";

import { SocialLinks } from "@/components/social-links";
import { getBrand, getSocials, getTitles } from "@/lib/content";
import { DISCORD_INVITE } from "@/lib/site";

/**
 * The studio work moved to `/about` with the rest of the organisation's story,
 * so these point at pages rather than the header anchors they used to.
 */
const STUDIO_LINKS = [
  { href: "/about", label: "What we do" },
  { href: "/about", label: "Studio work" },
  { href: "/merch", label: "Merch lookbook" },
  { href: "/about", label: "Rosters" },
  { href: "mailto:avanteesports@gmail.com?subject=Work%20with%20Avante", label: "Start a project" },
];

const EXPLORE_LINKS = [
  { href: "/news", label: "News" },
  { href: "/matches", label: "Matches" },
  { href: "/leagues", label: "Leagues" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/events", label: "Events" },
  { href: "/stats", label: "Stats" },
];

export async function SiteFooter() {
  const [titles, socials, brand] = await Promise.all([
    Promise.resolve(getTitles()),
    Promise.resolve(getSocials()),
    Promise.resolve(getBrand()),
  ]);

  return (
    <footer className="relative overflow-hidden border-t border-bone/10 bg-ink">
      <div className="wrap pt-14 sm:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-12 md:gap-x-8">
          <div className="col-span-2 md:col-span-5">
            <p className="max-w-sm text-[14px] leading-[1.6] text-bone/55">
              {brand.intro}
            </p>
            <SocialLinks
              links={socials}
              variant="icons"
              className="mt-5 gap-2"
            />
            <p className="mt-4 text-[11px] text-bone/35">
              Partnerships, press, support and any concern about this site.
            </p>
            <a
              href={DISCORD_INVITE}
              className="mt-2 inline-flex min-h-[44px] items-center text-[12px] text-bone/55 underline decoration-bone/20 underline-offset-4 transition-colors hover:text-bone"
            >
              Support tickets in the Avante Discord
            </a>
          </div>

          <nav aria-label="Explore" className="md:col-span-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-bone/45">Explore</h2>
            <ul className="mt-4 space-y-0.5">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-[44px] items-center text-[14px] text-bone/55 transition-colors hover:text-bone"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Games" className="md:col-span-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-bone/45">Games</h2>
            <ul className="mt-4 space-y-0.5">
              {titles.slice(0, 6).map((title) => (
                <li key={title.id}>
                  <Link
                    href={`/news?title=${title.id}`}
                    className="inline-flex min-h-[44px] items-center text-[14px] text-bone/55 transition-colors hover:text-bone"
                  >
                    {title.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="col-span-2 md:col-span-3">
            <nav aria-label="Company">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-bone/45">Company</h2>
              <ul className="mt-4 space-y-0.5">
                {STUDIO_LINKS.map((link) => (
                  <li key={`${link.href}-${link.label}`}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-[44px] items-center text-[14px] text-bone/55 transition-colors hover:text-bone"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <a
              href="mailto:avanteesports@gmail.com"
              className="mt-6 inline-flex min-h-[44px] items-center border-b border-bone/25 pb-0.5 text-[13px] text-bone/80 transition-colors hover:border-cobalt hover:text-bone"
            >
              avanteesports@gmail.com
            </a>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-bone/10 py-6 text-[13px] text-bone/45">
          <p>© 2026 Avante Esports. All rights reserved.</p>
          <p>
            {brand.location} · est. {brand.founded}
            {brand.rebooted ? ` · rebooted ${brand.rebooted}` : ""}
          </p>
        </div>
      </div>

      <div
        aria-hidden
        className="pointer-events-none select-none overflow-hidden px-3"
      >
        <span className="block translate-y-[14%] font-display text-[19vw] font-extrabold leading-none tracking-[-0.06em] text-bone/[0.055]">
          AVANTE
        </span>
      </div>
    </footer>
  );
}
