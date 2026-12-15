/**
 * Colourway capsules.
 *
 * The default capsule is the original mark — black and white — and every
 * colour capsule is a setting (Andy, 2026-12-11). The organisation's ground
 * stays dark, so the identity is carried by the
 * accent channels: `accent-1` is the structural accent (links, rules, focus,
 * selection, the dominant logo shape), `accent-2` the counter-shape and
 * `accent-3` the third channel of a tricolour lockup. A capsule is a named set
 * of those three values, and `[data-colorway="…"]` on `<html>` repaints every
 * view at once because the Tailwind utilities read the tokens at runtime.
 *
 * Validation is a hand-written schema rather than `zod`: the project does not
 * depend on it, and this is the only shape it would guard, so shipping a
 * validator library to the client for three strings would be weight without
 * protection. `parseColorway` is the same contract a schema would give — an
 * unknown or tampered value falls back to the default capsule instead of an
 * unstyled page.
 */
export const COLORWAY_STORAGE_KEY = "avante-colorway";

export const COLORWAY_IDS = [
  "mono",
  "core",
  "volt-cobalt",
  "sunset-mint",
  "carbon-lime",
] as const;

export type ColorwayId = (typeof COLORWAY_IDS)[number];

export interface Colorway {
  id: ColorwayId;
  /** Capsule number and name, as it reads in the switcher. */
  label: string;
  /** One line on where the pairing comes from. */
  note: string;
  /** Swatch preview in dark mode; the light theme shows its own darker steps. */
  swatches: readonly [string, string, string];
  /**
   * The same three channels darkened to clear 4.5:1 on a light surface —
   * mirrored from the engine SDK's `ui-rune.COLORWAYS`, which is the record
   * this file is the sync surface of.
   */
  paper: readonly [string, string, string];
}

export const COLORWAYS: readonly Colorway[] = [
  {
    id: "mono",
    label: "01 // Black & White",
    note: "The original mark: near-black ground, bone type and one neutral grey. The default.",
    swatches: ["#f6f3ec", "#0a0c0d", "#8a8a8a"],
    paper: ["#1a1a1a", "#000000", "#595959"],
  },
  {
    id: "core",
    label: "02 // Core Tricolour",
    note: "Electric vermilion, cyber mint and solar volt — the default house palette.",
    swatches: ["#ff2e55", "#00f0b5", "#ffb800"],
    paper: ["#c01036", "#006a50", "#7a5200"],
  },
  {
    id: "volt-cobalt",
    label: "03 // Two-Tone Volt & Cobalt",
    note: "A two-tone capsule: volt leads, cobalt answers.",
    swatches: ["#ffb800", "#4d8dff", "#ffb800"],
    paper: ["#7a5200", "#1f4fd8", "#7a5200"],
  },
  {
    id: "sunset-mint",
    label: "04 // Sunset Coral & Mint",
    note: "Warm sunset coral against the mint counter-shape.",
    swatches: ["#ff7a45", "#00f0b5", "#ff7a45"],
    paper: ["#9d3b16", "#006a50", "#9d3b16"],
  },
  {
    id: "carbon-lime",
    label: "05 // Carbon & Acid Lime",
    note: "Near-neutral carbon with acid lime as the only chroma.",
    swatches: ["#f1ede3", "#c6f24e", "#c6f24e"],
    paper: ["#2a2f33", "#4a6b00", "#4a6b00"],
  },
];

export const DEFAULT_COLORWAY: ColorwayId = "mono";

/** Narrowing check used by the switcher, the pre-paint script and the CSS. */
export function isColorwayId(value: unknown): value is ColorwayId {
  return (
    typeof value === "string" && (COLORWAY_IDS as readonly string[]).includes(value)
  );
}

/**
 * A stored capsule can be stale (a removed capsule, a hand-edited
 * `localStorage`, another site's key on the same origin), so it is never
 * trusted directly. An unknown value resolves to the default instead of
 * leaving `data-colorway` pointing at tokens that no longer exist.
 */
export function parseColorway(value: unknown): ColorwayId {
  return isColorwayId(value) ? value : DEFAULT_COLORWAY;
}

/** The capsule a resolved id belongs to. */
export function getColorway(id: ColorwayId): Colorway {
  return COLORWAYS.find((colorway) => colorway.id === id) ?? COLORWAYS[0];
}

/**
 * Runs with `beforeInteractive` in the root layout, before the first paint.
 *
 * Without it, a visitor on capsule 04 would see the core palette for one frame
 * and then a flash of coral as React hydrated. It reads the same key the
 * switcher writes, validates against the same id list and fails quietly when
 * storage is blocked (private mode keeps the default for the session).
 */
export const COLORWAY_SCRIPT = `(function(){try{var stored=localStorage.getItem("${COLORWAY_STORAGE_KEY}");var valid=${JSON.stringify(
  COLORWAY_IDS,
)};document.documentElement.dataset.colorway=valid.indexOf(stored)>=0?stored:"${DEFAULT_COLORWAY}";}catch(error){document.documentElement.dataset.colorway="${DEFAULT_COLORWAY}";}})();`;
