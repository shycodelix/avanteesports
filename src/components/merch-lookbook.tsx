"use client";

import { useState } from "react";

import { AvanteLogo, type AvanteLogoVariant } from "@/components/avante-logo";
import { cn } from "@/lib/cn";
import { COLORWAYS, type ColorwayId } from "@/lib/colorway";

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
const VARIANTS: { id: AvanteLogoVariant; label: string; note: string }[] = [
  { id: "tricolor", label: "Tricolour", note: "All three channels, one mark" },
  { id: "two-tone", label: "Two-tone", note: "Primary and counter-shape only" },
  { id: "duotone-split", label: "Duotone split", note: "Diagonal gradient across the sweep" },
  { id: "outline", label: "Outline", note: "Stroke only, for sticker and thread" },
];

export function MerchLookbook() {
  const [colorwayId, setColorwayId] = useState<ColorwayId>("core");
  const [variant, setVariant] = useState<AvanteLogoVariant>("tricolor");
  const colorway = COLORWAYS.find((entry) => entry.id === colorwayId) ?? COLORWAYS[0];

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
      </div>

      <div
        style={scoped}
        className="grid gap-4 border border-bone/10 bg-ink-2 p-4 md:grid-cols-3 md:p-6"
      >
        {/* Match jersey: diagonal colour-blocking, the mark at full bleed. */}
        <figure className="m-0 min-w-0">
          <div
            aria-hidden
            className="relative flex aspect-[3/4] flex-col overflow-hidden"
            style={{
              backgroundImage:
                "linear-gradient(152deg, var(--color-accent-1) 0 18%, transparent 18% 46%)," +
                "linear-gradient(152deg, var(--color-accent-3) 46% 54%, transparent 54% 100%)," +
                "linear-gradient(298deg, var(--color-accent-2) 0 12%, transparent 12%)",
              backgroundColor: "var(--color-ink)",
            }}
          >
            <div className="h-[30%] w-[42%] p-2">
              <AvanteLogo variant={variant} title={undefined} />
            </div>
            <p className="tnum mt-auto p-4 text-[64px] font-extrabold leading-none tracking-[-0.06em] text-bone">
              01
            </p>
          </div>
          <figcaption className="mt-3 border-t border-bone/10 pt-2 text-[11px] leading-snug text-bone/55">
            Match jersey — diagonal cuts in {colorway.label.toLowerCase()}, mark {variant}.
          </figcaption>
        </figure>

        {/* Hoodie chest: outline mark over the grid, quiet and large. */}
        <figure className="m-0 min-w-0">
          <div
            aria-hidden
            className="grid-lines relative flex aspect-[3/4] items-center justify-center p-6"
            style={{ backgroundColor: "var(--color-ink)" }}
          >
            <div className="h-[62%] w-[62%]">
              <AvanteLogo variant="outline" />
            </div>
          </div>
          <figcaption className="mt-3 border-t border-bone/10 pt-2 text-[11px] leading-snug text-bone/55">
            Hoodie chest — single-channel embroidery, outline at stitch weight.
          </figcaption>
        </figure>

        {/* Cap sticker: duotone split on the raised tile, hard edge. */}
        <figure className="m-0 min-w-0">
          <div
            aria-hidden
            className="relative flex aspect-[3/4] flex-col items-center justify-center gap-4"
            style={{ backgroundColor: "var(--color-ink-3)" }}
          >
            <div className="h-[34%] w-[34%]">
              <AvanteLogo variant="duotone-split" title={undefined} />
            </div>
            <span
              className="brand-mask block h-8 w-[7.5rem]"
              style={{
                WebkitMaskSize: "120px auto",
                maskSize: "120px auto",
                backgroundColor: "var(--color-bone)",
              }}
            />
            <span aria-hidden className="tricolor-rule h-[3px] w-24" />
          </div>
          <figcaption className="mt-3 border-t border-bone/10 pt-2 text-[11px] leading-snug text-bone/55">
            Cap sticker — duotone split, wordmark and tricolour rule as the edge.
          </figcaption>
        </figure>
      </div>

      <p className="mt-4 max-w-2xl text-[11px] leading-relaxed text-bone/35">
        Every plate is vector, not a bitmap: the marks render at the size the
        layout gives them and stay sharp on any screen. {colorway.note}
      </p>
    </section>
  );
}
