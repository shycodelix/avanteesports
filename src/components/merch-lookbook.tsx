"use client";

import { useEffect, useState, type ReactNode } from "react";

import { AvanteLogo, type AvanteLogoVariant } from "@/components/avante-logo";
import { cn } from "@/lib/cn";
import { COLORWAYS, isColorwayId, type Colorway } from "@/lib/colorway";

/**
 * The merch and jersey lookbook.
 *
 * The plates are the point: three lockups — match jersey, hoodie chest, cap
 * sticker — drawn as inline vector at the size the layout gives them, so every
 * `devicePixelRatio` renders the same sharp edges and nothing is downscaled
 * into a thumbnail. The chosen capsule is applied as scoped custom properties
 * on the plates container only: previewing a capsule here never repaints the
 * site or writes to `localStorage` — that is what the header's capsule switch
 * is for.
 */

/** The mark variants a plate can wear. */
const VARIANTS: { id: AvanteLogoVariant; label: string }[] = [
  { id: "tricolor", label: "Tricolour" },
  { id: "two-tone", label: "Two-tone" },
  { id: "duotone-split", label: "Duotone split" },
  { id: "outline", label: "Outline" },
  { id: "jersey", label: "Jersey lockup" },
];

/**
 * One plate is data, not JSX: the garment, the mark it wears and the caption
 * that says what it is. A fourth garment is one more entry here.
 */
interface Plate {
  id: string;
  /** The garment name, above the plate. */
  title: string;
  /** The mark variant this garment actually wears, whatever is selected. */
  fixedVariant?: AvanteLogoVariant;
  /** One line under the plate naming the garment and its cut. */
  caption: string;
  body: (variant: AvanteLogoVariant, colorway: Colorway) => ReactNode;
}

const PLATES: Plate[] = [
  {
    id: "jersey",
    title: "Match jersey",
    caption: "Match jersey — diagonal colour-blocking on the shared jersey cut, mark in the selected variant.",
    body: (variant) => (
      <div
        aria-hidden
        className="jersey-cut relative flex aspect-[3/4] flex-col overflow-hidden"
        style={{
          backgroundImage:
            "linear-gradient(152deg, var(--color-accent-1) 0 18%, transparent 18% 46%)," +
            "linear-gradient(152deg, var(--color-accent-3) 46% 54%, transparent 54% 100%)," +
            "linear-gradient(298deg, var(--color-accent-2) 0 12%, transparent 12%)",
          backgroundColor: "var(--color-ink)",
        }}
      >
        {/* The mark gets the jersey's own ink ground: the plate's diagonal
            blocks are painted with the same accent tokens the mark's channels
            use, so a channel drawn on its own block disappears. A solid panel
            under the print is what a real jersey gives its chest mark. */}
        <div
          className="h-[30%] w-[42%] p-2"
          style={{ backgroundColor: "var(--color-ink)" }}
        >
          <AvanteLogo variant={variant} />
        </div>
        <p className="tnum mt-auto p-4 text-[64px] font-extrabold leading-none tracking-[-0.06em] text-bone">
          01
        </p>
      </div>
    ),
  },
  {
    id: "hoodie",
    title: "Hoodie chest",
    fixedVariant: "outline",
    caption: "Hoodie chest — single-channel embroidery, outline at stitch weight over the grid.",
    body: () => (
      <div
        aria-hidden
        className="grid-lines relative flex aspect-[3/4] items-center justify-center p-6"
        style={{ backgroundColor: "var(--color-ink)" }}
      >
        <div className="h-[62%] w-[62%]">
          <AvanteLogo variant="outline" />
        </div>
      </div>
    ),
  },
  {
    id: "sticker",
    title: "Cap sticker",
    fixedVariant: "duotone-split",
    caption: "Cap sticker — duotone split on the raised tile, wordmark and tricolour rule as the edge.",
    body: (_variant, colorway) => (
      <div
        aria-hidden
        className="relative flex aspect-[3/4] flex-col items-center justify-center gap-4"
        style={{ backgroundColor: "var(--color-ink-3)" }}
      >
        <div className="h-[34%] w-[34%]">
          <AvanteLogo variant="duotone-split" />
        </div>
        <span
          className="brand-mask block h-8 w-[7.5rem]"
          style={{
            WebkitMaskSize: "120px auto",
            maskSize: "120px auto",
            backgroundColor: "var(--color-bone)",
          }}
        />
        <span
          aria-hidden
          className="block h-[3px] w-24"
          style={{
            backgroundImage: `linear-gradient(90deg, ${colorway.swatches[0]} 0 34%, ${colorway.swatches[1]} 34% 67%, ${colorway.swatches[2]} 67% 100%)`,
          }}
        />
      </div>
    ),
  },
];

export function MerchLookbook() {
  const [colorwayId, setColorwayId] = useState<Colorway["id"]>("core");
  const [variant, setVariant] = useState<AvanteLogoVariant>("tricolor");
  const [copied, setCopied] = useState(false);
  const colorway = COLORWAYS.find((entry) => entry.id === colorwayId) ?? COLORWAYS[0];

  // A lookbook state is a link: `?capsule=…&variant=…` opens the shared view.
  // The read is deferred one microtask because it runs after mount — the
  // server render never sees the address bar, so there is no hydration
  // mismatch, and a synchronous setState here would trip the effect lint.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const capsule = params.get("capsule");
    const mark = params.get("variant");
    if (!capsule && !mark) return;
    queueMicrotask(() => {
      if (isColorwayId(capsule)) setColorwayId(capsule);
      if (VARIANTS.some((entry) => entry.id === mark)) setVariant(mark as AvanteLogoVariant);
    });
  }, []);

  async function share() {
    const url = new URL(window.location.href);
    url.searchParams.set("capsule", colorway.id);
    url.searchParams.set("variant", variant);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // A clipboard the page cannot write: the button says nothing happened.
    }
  }

  // Scoped, not global: the plates read these through the same
  // `var(--color-accent-*)` tokens the site utilities use, but a preview here
  // leaves the reader's chosen capsule — and the `<html>` attribute — alone.
  const scoped = {
    "--color-accent-1": colorway.swatches[0],
    "--color-accent-2": colorway.swatches[1],
    "--color-accent-3": colorway.swatches[2],
  } as React.CSSProperties;

  return (
    <section aria-label="Jersey and merch lookbook" className="wrap py-12 md:py-16">
      <div className="mb-8 flex flex-wrap gap-8">
        <div>
          <h2 className="text-[11px] text-bone/40">Capsule</h2>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Colourway capsule">
            {COLORWAYS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setColorwayId(entry.id)}
                aria-pressed={entry.id === colorwayId}
                className={cn(
                  "flex items-center gap-2 border px-2.5 py-1.5 text-[11px] transition-colors",
                  entry.id === colorwayId
                    ? "border-accent-1/60 bg-ink-2 text-bone"
                    : "border-bone/15 text-bone/60 hover:border-bone/40 hover:text-bone",
                )}
              >
                <span aria-hidden className="flex gap-0.5">
                  {entry.swatches.map((swatch, index) => (
                    <span
                      key={index}
                      className="block h-2.5 w-1.5"
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </span>
                {entry.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h2 className="text-[11px] text-bone/40">Mark</h2>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Logo variant">
            {VARIANTS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setVariant(entry.id)}
                aria-pressed={entry.id === variant}
                className={cn(
                  "border px-2.5 py-1.5 text-[11px] transition-colors",
                  entry.id === variant
                    ? "border-accent-1/60 bg-ink-2 text-bone"
                    : "border-bone/15 text-bone/60 hover:border-bone/40 hover:text-bone",
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h2 className="text-[11px] text-bone/40">Share</h2>
          <div className="mt-2">
            <button
              type="button"
              onClick={share}
              className="border border-bone/15 px-2.5 py-1.5 text-[11px] text-bone/60 transition-colors hover:border-bone/40 hover:text-bone"
            >
              {copied ? "Link copied" : "Copy this view"}
            </button>
            <span role="status" className="sr-only">
              {copied ? "The lookbook link is copied." : ""}
            </span>
          </div>
        </div>
      </div>

      <div
        style={scoped}
        className="grid gap-4 border border-bone/10 bg-ink-2 p-4 md:grid-cols-3 md:p-6"
      >
        {PLATES.map((plate) => {
          const worn = plate.fixedVariant ?? variant;
          return (
            <figure key={plate.id} className="m-0 min-w-0">
              <p className="mb-2 text-[11px] tracking-[0.02em] text-bone/55">{plate.title}</p>
              {plate.body(worn, colorway)}
              <figcaption className="mt-3 border-t border-bone/10 pt-2 text-[11px] leading-snug text-bone/55">
                {plate.caption}
              </figcaption>
            </figure>
          );
        })}
      </div>

      <p className="mt-4 max-w-2xl text-[11px] leading-relaxed text-bone/35">
        Every plate is vector, not a bitmap: the marks render at the size the
        layout gives them and stay sharp on any screen. {colorway.note}
      </p>
    </section>
  );
}
