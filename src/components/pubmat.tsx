import Image from "next/image";

import { cn } from "@/lib/cn";
import { imageDimensions } from "@/lib/image-dimensions";

/**
 * An editorial image frame that never crops.
 *
 * Esports pubmats are built as 4:5, 9:16 or 16:9 posters with the roster, the
 * sponsor strip and the event lockup baked into the edges. Cropping one cuts a
 * player's head off or deletes a sponsor, so:
 *
 * - `natural` lets the file set its own height. Nothing is cut, nothing is
 *   letterboxed; used for the article hero where the pubmat is the content.
 * - a named ratio keeps a fixed frame for card grids, and `object-contain`
 *   letterboxes a portrait pubmat inside it rather than trimming it. `15/17`
 *   is the native ratio of the editorial pubmats, so a card frame sits flush
 *   around the poster with no bands.
 */
export type PubmatRatio = "16/9" | "16/10" | "4/3" | "1/1" | "4/5" | "15/17" | "9/16" | "natural";

const RATIO_CLASS: Record<Exclude<PubmatRatio, "natural">, string> = {
  "16/9": "aspect-[16/9]",
  "16/10": "aspect-[16/10]",
  "4/3": "aspect-[4/3]",
  "1/1": "aspect-square",
  "4/5": "aspect-[4/5]",
  "15/17": "aspect-[15/17]",
  "9/16": "aspect-[9/16]",
};

export interface PubmatProps {
  src: string;
  alt: string;
  ratio?: PubmatRatio;
  priority?: boolean;
  /** A fetch hint for grids below the fold; the LCP candidate keeps "auto". */
  fetchPriority?: "high" | "low" | "auto";
  sizes?: string;
  width?: number;
  height?: number;
  className?: string;
  frameClassName?: string;
}

export function Pubmat({
  src,
  alt,
  ratio = "natural",
  priority = false,
  fetchPriority = "auto",
  sizes,
  width,
  height,
  className,
  frameClassName,
}: PubmatProps) {
  const remote = src.startsWith("http");
  const naturalSize = imageDimensions(src, width, height);

  if (ratio === "natural") {
    return (
      <div
        className={cn(
          "overflow-hidden border border-bone/10 bg-ink-3",
          frameClassName,
        )}
      >
        {/* Keep natural proportions; known dimensions let Next serve a responsive variant. */}
        {naturalSize ? (
          <Image
            src={src}
            alt={alt}
            width={naturalSize.width}
            height={naturalSize.height}
            sizes={sizes ?? "100vw"}
            priority={priority}
            fetchPriority={fetchPriority}
            unoptimized={remote}
            className={cn("block h-auto w-full bg-transparent object-contain", className)}
          />
        ) : (
          // Unknown natural size: the poster still sets its own height, so it
          // needs no reserved box — zero dimensions plus `w-full h-auto` is the
          // plain `<img>` behaviour, without an unsized element in the markup.
          <Image
            src={src}
            alt={alt}
            width={0}
            height={0}
            sizes={sizes ?? "100vw"}
            priority={priority}
            fetchPriority={fetchPriority}
            unoptimized={remote}
            className={cn("block h-auto w-full bg-transparent object-contain", className)}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden border border-bone/10 bg-ink-3",
        RATIO_CLASS[ratio],
        frameClassName,
      )}
    >
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        fetchPriority={fetchPriority}
        sizes={sizes}
        // A CMS-hosted file cannot be optimised at build time; it is already
        // served from the editor's own CDN.
        unoptimized={remote}
        className={cn("object-contain", className)}
      />
    </div>
  );
}
