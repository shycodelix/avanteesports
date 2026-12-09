"use client";

import { useId } from "react";

import { cn } from "@/lib/cn";

/**
 * The Avante mark, drawn inline at native resolution.
 *
 * The three shapes are the organisation's own artwork from
 * `public/brand/avante-mark.svg`, separated so one lockup can be painted in two
 * or three channels instead of a single flat fill. It is vector, not a raster,
 * so every size and every `devicePixelRatio` stays sharp and nothing is
 * downscaled. Colours fall back to the active colourway's tokens, which means
 * switching capsules repaints every mark on the page without a re-render.
 */
export type AvanteLogoVariant = "two-tone" | "tricolor" | "duotone-split" | "outline" | "jersey";

export interface AvanteLogoProps {
  /** Which channel split the mark is painted in. */
  variant?: AvanteLogoVariant;
  /** The long sweep — the mark's dominant shape. */
  primary?: string;
  /** The counter-shape under the sweep. */
  secondary?: string;
  /** Third channel. Tricolour paints the inner blade with it; the other two-tone variants fold it into `secondary`. */
  tertiary?: string;
  /** Outline and sticker edge. Defaults to `primary`. */
  stroke?: string;
  /** Extra classes on the `<svg>`; sizing belongs here. */
  className?: string;
  /** Accessible name. Omit for a decorative mark sitting beside visible text. */
  title?: string;
}

const SWEEP =
  "M7178.53,4346.04c4.44-13.92-57.12,37.34-141.21,117.52c-165.74,158.86-390.59,357.81-493.2,437.19 c-36.59,29-102.17,80.2-146.42,114.75c-344.31,273.22-726.49,468.18-983.12,500.76l-2.18,0.31c-36.54,5.07-73.63,5.16-109.95-1.5 c-214.09-39.57-511.26-192.07-821.14-417.36c-227.28-165.57-421.14-329.59-685.05-581.77 c-125.91-119.92-229.29-214.04-229.29-207.69c0,5.16,55.93,127.51,125.11,270.02c68.78,142.95,143.22,299.41,165.74,348.67 c22.5,48.85,65.58,140.57,96.93,203.32c30.99,63.57,95.72,198.96,145.21,302.19c48.69,103.24,150.85,317.27,226.09,474.53 c75.62,157.67,179.8,376.85,231.69,485.25c100.93,212.87,218.43,457.9,436.03,912.52c75.23,157.62,179.8,376.46,231.33,484.88 c51.88,109.59,143.12,277.03,159.22,310.34l80.08-159.87c40.63-82.6,86.87-178.69,102.17-212.87 c14.89-34.55,74.43-160.82,132.35-281.56c100.13-206.52,141.21-294.24,308.96-646.87c98.17-205.29,244.59-511.87,381.31-793.84 c64.78-133.42,117.47-243.86,117.47-246.99c0-6.35,115.02-247.42,312.16-654.02c43.04-88.57,98.97-206.52,123.87-260.9 c24.54-54.02,86.07-183.49,136.77-286.73C7130.28,4453.28,7174.09,4358.36,7178.53,4346.04z";

const BLADE =
  "M6063.05,2897.19c-191.85,465.03-502.85,969.74-637.6,1031.28c-40.63,18.67-45.05,18.67-78.43,6.35 c-86.07-33.39-288.81-314.12-448.13-620.68c-156.07-300.21-258.24-543.27-333.86-799.01c-61.17-202.16-82.87-327.19-82.87-467.01 c0-106.44,2.4-117.15,63.57-298.61c93.73-275.21,292.86-864.49,438.48-1293.01c68.78-206.52,151.65-448.71,183-537.3 c30.19-88.57,91.28-266.84,133.52-395.51c48.25-144.94,80.83-228.34,86.07-218.79c7.64,14.72,98.97,280.37,332.7,968.94 c64.78,191.81,216.39,637.39,335.09,988.77c121.47,357.81,221.68,669.54,226.89,708.04 C6308.43,2155.4,6227.6,2495.34,6063.05,2897.19z ";

const ARC =
  "M8850.7,1773.8c-438.07,227.15-879.74,744.55-1452.54,1706.36 c-64.37,108.4-133.52,221.19-152.89,250.19c-36.59,54.38-511.26,507.92-722.44,689.37c-138,119.12-343.51,273.22-454.53,343.1 c-121.47,76.25-296.86,159.66-411.13,195.37c-89.32,27.79-122.71,33.39-243.37,36.15c-115.46,3.2-154.06,1.16-219.64-16.68 c-242.57-63.57-577.23-258.5-927.19-540.07c-181.04-146.15-452.13-392.36-598.57-542.47 c-100.13-102.07-129.52-139.75-171.39-221.99c-63.57-123.12-219.64-374.49-326.25-525.79 c-44.25-62.77-100.13-142.95-123.87-177.52c-66.77-95.72-287.62-378.45-431.59-552.75c-207.95-250.19-455.76-478.53-720.45-665.17 c-17.29-11.52-8.44-12.68,59.13-9.55c279.16,11.52,914.34,57.17,999.25,71.09c315.8,52.05,578.45,181.45,816.17,404.68 c184.24,173.14,196.29,190.64,535.43,809.29c59.13,106.44,125.91,230.31,150.42,276.37c59.5,111.6,232.93,425.68,299.67,542.47 c170.95,301.39,366.86,557.93,484.35,634.99c77.63,52.42,159.27,62.77,235.74,29.39c98.17-41.7,249.82-206.52,401.84-434.87 c55.93-84.57,142-239.06,299.26-542.47c160.5-310.92,483.55-847.06,647.25-1074.58c129.16-180.29,275.52-349.06,361.64-418.96 c95.72-77.42,195.1-122.32,366.06-164.82c313.4-77.42,615.03-111.6,1119.92-126.27l242.14-6.35L8850.7,1773.8z";

/**
 * The mark's paths live in the artwork's own Illustrator space (coordinates in
 * the thousands); `avante-mark.svg` — the published asset these paths were
 * taken from — wraps them in this transform to land them in the 1080 box. The
 * component applies the same wrapper, so the drawn mark and the published
 * asset are one geometry: without it the raw coordinates fall outside the
 * viewBox and every variant renders an empty plate.
 */
const MARK_SPACE = "translate(0, 910) scale(0.1, -0.1)";

/** The mark's bounds once MARK_SPACE is applied, read from the paths:
 *  x 190–891, y 100–980 — near-centred in the box, 701 wide × 880 tall. */

/**
 * The wordmark's own letter artwork, extracted from
 * `public/brand/avante-logo-white.svg` — the same six paths the site's brand
 * asset draws, so the jersey lockup and the published logo are one artwork,
 * not a lookalike. They live in the 1920×1080 letter space (x 664–1601,
 * y 412–545) and are transformed into the lockup below.
 */
const WORDMARK: string[] = [
  "M752.67,523.85v21.55H664.7l77.86-128h19.79l75.22,127.78h-25.95l-59.38-101.61l-48.61,80.28H752.67 L752.67,523.85z",
  "M952.39,412.79h24.63l-74.78,132.62h-19.79L804.6,412.79h24.41l63.12,106.89L952.39,412.79z",
  "M1077.98,523.85l-48.61-80.28l-59.38,101.61h-25.95l75.22-127.78h19.79l77.86,128h-84.89v-21.55 L1077.98,523.85L1077.98,523.85z",
  "M1152.95,412.79l120.3,100.95V412.79h21.55v132.62h-17.59L1157.13,444.9v100.73h-21.55V412.79H1152.95 L1152.95,412.79z",
  "M1314.6,412.79h159.01v21.77h-69.5v110.85h-21.77V434.56h-67.74V412.79z",
  "M1633.07,412.79v21.77h-117.88v34.75h117.88v21.55h-117.88v33.21h117.88v21.33h-139.66V412.79H1633.07z",
];

export function AvanteLogo({
  variant = "tricolor",
  primary = "var(--color-accent-1)",
  secondary = "var(--color-accent-2)",
  tertiary = "var(--color-accent-3)",
  stroke,
  className,
  title,
}: AvanteLogoProps) {
  const gradientId = `logo-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const split = variant === "duotone-split";
  const outline = variant === "outline";
  const edge = stroke ?? primary;
  const third = variant === "tricolor" || variant === "jersey" ? tertiary : secondary;

  if (variant === "jersey") {
    return (
      <svg
        viewBox="0 0 1080 1080"
        role={title ? "img" : undefined}
        aria-hidden={title ? undefined : true}
        aria-label={title}
        shapeRendering="geometricPrecision"
        className={cn("block h-full w-full", className)}
      >
        {/* The mark at 0.7 — its 701×880 box becomes 491×616, centred on x —
            over the wrapper that puts the artwork where the published asset
            puts it. The same three paths every other variant draws, so one
            artwork drives every lockup. */}
        <g transform="translate(162, 103) scale(0.7)">
          <g transform={MARK_SPACE}>
            <path d={SWEEP} fill={primary} />
            <path d={ARC} fill={third} stroke={stroke ? edge : undefined} strokeWidth={stroke ? 20 : undefined} strokeLinejoin="round" />
            <path d={BLADE} fill={secondary} stroke={stroke ? edge : undefined} strokeWidth={stroke ? 20 : undefined} strokeLinejoin="round" />
          </g>
        </g>
        {/* The wordmark: the site's real letter artwork at 0.523 — the six
            letters come out 490 wide, the same width as the mark above them,
            and land at y 837–906 so the whole stack (y 173–906) is centred
            with even margins. */}
        <g fill={tertiary} transform="translate(-52, 621) scale(0.523)">
          {WORDMARK.map((d) => (
            <path key={d.slice(0, 24)} d={d} />
          ))}
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 1080 1080"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      shapeRendering="geometricPrecision"
      className={cn("block h-full w-full", className)}
    >
      {split && (
        <defs>
          {/* userSpaceOnUse resolves in the space the referencing path is
              drawn in — the artwork's own space inside MARK_SPACE — so the
              vector spans the mark's real bounds, not the box's. */}
          <linearGradient id={gradientId} x1="1895" y1="1742" x2="8913" y2="8100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor={third} />
          </linearGradient>
        </defs>
      )}
      {/* Stroke widths are declared in the artwork's space, so the 0.1 scale
          MARK_SPACE applies is part of the arithmetic: 120 → 12 units of the
          box, the stitch weight the outline reads at; 60 → 6, the hairline
          the sticker edge wants. */}
      <g
        transform={MARK_SPACE}
        fill={outline ? "none" : split ? `url(#${gradientId})` : undefined}
        stroke={outline ? edge : undefined}
        strokeWidth={outline ? 120 : undefined}
        strokeLinejoin="round"
      >
        <path d={SWEEP} fill={outline || split ? undefined : primary} />
        <path
          d={ARC}
          fill={outline || split ? undefined : third}
          stroke={!outline && stroke ? edge : undefined}
          strokeWidth={!outline && stroke ? 60 : undefined}
        />
        <path
          d={BLADE}
          fill={outline || split ? undefined : secondary}
          stroke={!outline && stroke ? edge : undefined}
          strokeWidth={!outline && stroke ? 60 : undefined}
        />
      </g>
    </svg>
  );
}
