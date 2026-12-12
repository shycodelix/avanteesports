"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

import { brand } from "@/data/brand";
import { cn } from "@/lib/cn";
import { getLenis } from "@/lib/lenis-store";
import type { SocialLink } from "@/lib/types";
import { SocialLinks } from "@/components/social-links";
import { AccountMenu } from "@/components/account-menu";
import { AvanteLogo } from "@/components/avante-logo";
import { ColorwaySwitcher } from "@/components/colorway-switcher";
import { CommandPalette } from "@/components/command-palette";
import { ThemeToggle } from "@/components/theme-toggle";
import { registerDismissLayer } from "@/lib/dismiss-stack";
import { useFocusTrap } from "@/lib/use-focus-trap";
import { useReturnFocus } from "@/lib/use-return-focus";

/** Primary routes, in the order the reader reaches for them. Transfers joins
 *  only when its verified feed is configured (see `transfers` prop). */
const NAV = [
  { href: "/news", label: "News" },
  { href: "/matches", label: "Matches" },
  { href: "/leagues", label: "Leagues" },
  { href: "/transfers", label: "Transfers" },
  { href: "/stats", label: "Stats" },
];

const MENU_LINKS = [
  { href: "/news", label: "News", note: "Reporting and league announcements" },
  { href: "/matches", label: "Matches", note: "Provider-supplied scores and fixtures" },
  { href: "/tournaments", label: "Tournaments", note: "Provider listings and available details" },
  { href: "/transfers", label: "Transfers", note: "Available when a verified source is connected" },
  { href: "/stats", label: "Stats", note: "OpenDota rankings and Dota 2 player aggregates" },
  { href: "/leagues", label: "Leagues", note: "Tournament standings from PandaScore" },
  { href: "/events", label: "Events", note: "LANs, online cups and studio nights" },
  { href: "/merch", label: "Merch", note: "Colourway capsules and the jersey lookbook" },
  { href: "/about", label: "About", note: "The studio, roster and portfolio" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/matches" && pathname === "/tournaments") return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({
  liveCount,
  socials,
  transfers,
}: {
  liveCount: number;
  socials: SocialLink[];
  /** False hides the transfers desk everywhere: there is no verified feed. */
  transfers: boolean;
}) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const nav = transfers ? NAV : NAV.filter((item) => item.href !== "/transfers");
  const menuLinks = transfers
    ? MENU_LINKS
    : MENU_LINKS.filter((link) => link.href !== "/transfers");

  useEffect(() => {
    if (!open) {
      getLenis()?.start();
      return;
    }

    getLenis()?.stop();
    const onPopState = () => setOpenPath(null);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      getLenis()?.start();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    return registerDismissLayer(() => setOpenPath(null));
  }, [open]);

  const menuTrigger = useRef<HTMLButtonElement>(null);
  useReturnFocus(open, menuTrigger);

  const menuPanel = useRef<HTMLDivElement>(null);
  useFocusTrap(open, menuPanel);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-bone/10 bg-ink/85 backdrop-blur-md">
        <div className="wrap flex h-16 items-center justify-between gap-2 sm:gap-4 md:h-[72px]">
          <Link
            href="/"
            className="group flex shrink-0 items-center"
            aria-label="Avante Esports — home"
          >
            {/* The emblem is inline vector on the small breakpoint; the wordmark
                is the same white artwork masked and tinted by the colourway, so
                both stay crisp and both follow the active capsule. */}
            <span className="block h-10 w-10 sm:hidden" aria-hidden>
              <AvanteLogo variant="tricolor" />
            </span>
            <span
              className="brand-mask hidden h-12 w-[10rem] transition-transform duration-300 group-hover:scale-[1.03] sm:block"
              aria-hidden
            />
          </Link>

          <nav aria-label="Primary" className="hidden items-center lg:flex">
            {nav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative px-3 py-2 text-[13px] transition-colors",
                    active ? "text-bone" : "text-bone/55 hover:text-bone",
                  )}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-3 -bottom-px h-px bg-cobalt" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <SocialLinks
              links={socials}
              variant="icons"
              className="mr-1 hidden gap-0.5 xl:flex"
            />
            <CommandPalette />
            <ColorwaySwitcher className="hidden sm:block" />
            <ThemeToggle />
            <AccountMenu />
            <Link
              href="/matches"
              className={cn(
                "hidden items-center gap-2 border px-2.5 py-1.5 text-[11px] transition-colors sm:inline-flex",
                liveCount > 0
                  ? "border-live/40 text-bone hover:border-live"
                  : "border-bone/15 text-bone/55 hover:border-bone/30 hover:text-bone",
              )}
            >
              <span className="relative flex h-1.5 w-1.5">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    liveCount > 0 ? "live-pulse bg-live" : "bg-bone/40",
                  )}
                />
              </span>
              {liveCount > 0 ? `${liveCount} on air` : "Off air"}
            </Link>

            <button
              type="button"
              ref={menuTrigger}
              onClick={() => setOpenPath(open ? null : pathname)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="flex h-11 w-11 shrink-0 items-center justify-center border border-bone/15 text-[12px] text-bone/80 transition-colors hover:border-bone/40 hover:text-bone sm:h-9 sm:w-auto sm:justify-start sm:gap-2 sm:px-3 lg:hidden"
            >
              <span className="hidden sm:inline">{open ? "Close" : "Menu"}</span>
              <span className="flex flex-col gap-[3px]" aria-hidden>
                <span
                  className={cn(
                    "block h-px w-3.5 bg-current transition-transform",
                    open && "translate-y-[4px] rotate-45",
                  )}
                />
                <span
                  className={cn(
                    "block h-px w-3.5 bg-current transition-opacity",
                    open && "opacity-0",
                  )}
                />
                <span
                  className={cn(
                    "block h-px w-3.5 bg-current transition-transform",
                    open && "-translate-y-[4px] -rotate-45",
                  )}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Sibling of the header, not a child: `backdrop-blur` on the header would
          otherwise become the containing block and collapse this fixed overlay. */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            ref={menuPanel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t border-bone/10 bg-ink outline-none md:top-[72px] lg:hidden"
            data-lenis-prevent
          >
            <nav aria-label="Hubs" className="wrap flex min-h-full flex-col pt-6 pb-[calc(1.5rem_+_env(safe-area-inset-bottom))]">
              <Link
                href="/"
                onClick={() => setOpenPath(null)}
                className="group flex items-baseline justify-between border-b border-bone/10 py-4"
              >
                <span className="font-display text-2xl tracking-tight">Studio</span>
                <span className="text-[11px] text-bone/40">Organisation & work</span>
              </Link>
              {menuLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpenPath(null)}
                  className="group border-b border-bone/10 py-4"
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="font-display text-2xl tracking-tight text-bone">
                      {link.label}
                    </span>
                    <span className="hidden shrink-0 text-[11px] text-bone/40 sm:block">
                      {link.note}
                    </span>
                  </span>
                </Link>
              ))}
              <div className="mt-6 flex items-center justify-between gap-4 border-t border-bone/10 pt-4">
                <span className="text-[11px] text-bone/40">Colourway</span>
                <ColorwaySwitcher />
              </div>
              <div className="mt-auto pt-8">
                <SocialLinks
                  links={socials}
                  variant="text"
                  className="text-[11px] text-bone/45"
                />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-bone/10 pt-4 text-[11px] text-bone/40">
                  <span>{brand.location.replace(", ", " · ")} · est. {brand.founded}</span>
                  <span className="flex items-center gap-2">
                    <kbd className="border border-bone/20 px-1 text-[10px]">Esc</kbd>
                    closes this menu
                  </span>
                  <a
                    className="text-bone/70 underline decoration-cobalt decoration-2 underline-offset-4"
                    href="mailto:avanteesports@gmail.com"
                  >
                    avanteesports@gmail.com
                  </a>
                </div>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
