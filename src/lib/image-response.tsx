import { Resvg, initWasm } from "@resvg/resvg-wasm";
import type { ReactNode } from "react";
import satori from "satori";

import { FALLBACK_CARD_BASE64 } from "@/lib/og-fallback";
import { GEIST_REGULAR_BASE64, RESVG_WASM_BASE64 } from "@/lib/og-assets";

/**
 * The renderer behind every share card.
 *
 * This is the pipeline `next/og` wraps, driven directly: satori lays the markup
 * out and resvg rasterises the SVG. It is written out here because `next/og`
 * bundles its fallback font as a binary asset, which OpenNext renames to a `.bin`
 * file — a module type the Cloudflare Workers uploader cannot carry (only ES,
 * text and WebAssembly modules travel).
 *
 * The font and the rasteriser travel as bytes in the bundle: a Worker has no
 * filesystem to read, and it refuses to compile WebAssembly at request time. A
 * route that has to draw its card at request time on such a host therefore
 * answers with the prebuilt brand card instead of failing — see `og-fallback.ts`.
 * Prerendered cards, and every card on a Node server, are rendered in full.
 */

export interface ImageOptions {
  width: number;
  height: number;
  headers?: Record<string, string>;
  status?: number;
  statusText?: string;
}

function decode(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

let cachedFont: ArrayBuffer | undefined;

/** Decoded once per process: satori receives the same bytes on every render. */
function fontData(): ArrayBuffer {
  if (!cachedFont) cachedFont = decode(GEIST_REGULAR_BASE64).buffer as ArrayBuffer;
  return cachedFont;
}

/**
 * resvg refuses a second `initWasm`, and every bundled route gets its own copy
 * of this module, so the instance is shared through `globalThis` — one compile
 * per process rather than one per route that draws a card.
 */
function ensureRasteriser(): Promise<void> {
  const scope = globalThis as unknown as { __avanteResvg?: Promise<void> };
  scope.__avanteResvg ??= initWasm(decode(RESVG_WASM_BASE64)).catch((error) => {
    // A failed compile is retried on the next card rather than cached forever.
    scope.__avanteResvg = undefined;
    throw error;
  });
  return scope.__avanteResvg;
}

async function render(element: ReactNode, options: ImageOptions): Promise<Uint8Array> {
  await ensureRasteriser();

  const svg = await satori(element, {
    width: options.width,
    height: options.height,
    fonts: [{ name: "Geist", data: fontData(), weight: 400, style: "normal" }],
  });

  const image = new Resvg(svg, { fitTo: { mode: "width", value: options.width } });
  const rendered = image.render();
  const png = rendered.asPng();
  rendered.free();
  image.free();
  return png;
}

export class ImageResponse extends Response {
  constructor(element: ReactNode, options: ImageOptions) {
    // Rendered inside the stream so the constructor stays synchronous, the way
    // metadata routes expect — the bytes arrive once satori and resvg are done.
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(await render(element, options));
        } catch (error) {
          // A host that cannot rasterise at request time still has to answer an
          // unfurl with a real card, so the brand card stands in for this one.
          if (!FALLBACK_CARD_BASE64) {
            controller.error(error);
            return;
          }
          controller.enqueue(decode(FALLBACK_CARD_BASE64));
        }
        controller.close();
      },
    });

    super(body, {
      status: options.status ?? 200,
      statusText: options.statusText,
      headers: {
        "content-type": "image/png",
        "cache-control": "public, immutable, no-transform, max-age=31536000",
        ...options.headers,
      },
    });
  }
}
