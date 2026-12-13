import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const theme = css.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1];
const light = css.match(/\[data-theme="light"\]\s*\{([\s\S]*?)\n\s*\}/)?.[1];
assert.ok(theme, "dark design tokens are present");
assert.ok(light, "light design tokens are present");

function color(block, name) {
  const value = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i").exec(block)?.[1];
  assert.ok(value, `missing --color-${name}`);
  return value;
}

function channels(hex) {
  return hex.slice(1).match(/../g).map((pair) => Number.parseInt(pair, 16) / 255);
}

function luminance(hex) {
  const [r, g, b] = channels(hex).map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function mix(foreground, background, opacity) {
  const fg = channels(foreground);
  const bg = channels(background);
  return `#${fg.map((channel, index) =>
    Math.round((channel * opacity + bg[index] * (1 - opacity)) * 255)
      .toString(16)
      .padStart(2, "0"),
  ).join("")}`;
}

function ratio(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function assertTextContrast(foreground, background, label) {
  const value = ratio(foreground, background);
  assert.ok(value >= 4.5, `${label}: ${value.toFixed(2)}:1 (needs 4.5:1)`);
}

const surfaces = ["ink", "ink-2", "ink-3"];
const textSteps = ["bone", "bone-2", "bone-3"];
const opacityRules = new Map();
for (const match of css.matchAll(/(?:\[data-theme="light"\]\s*)?\.text-bone\\\/(\d+)\s*\{\s*color:\s*color-mix\(in oklab,\s*var\(--color-bone\)\s+(\d+)%/gs)) {
  const isLight = match[0].startsWith('[data-theme="light"]');
  const steps = opacityRules.get(isLight ? "light" : "dark") ?? new Map();
  steps.set(Number(match[1]), Number(match[2]) / 100);
  opacityRules.set(isLight ? "light" : "dark", steps);
}

for (const [mode, tokens] of [["dark", theme], ["light", light]]) {
  const backgroundColors = surfaces.map((name) => color(tokens, name));
  const foregroundColors = textSteps.map((name) => color(tokens, name));

  for (const foreground of foregroundColors) {
    for (const background of backgroundColors) {
      assertTextContrast(foreground, background, `${mode} solid text on surface`);
    }
  }

  const opacity = opacityRules.get(mode);
  assert.ok(opacity, `${mode} muted text rules are present`);
  for (const step of [20, 25, 30, 35, 40, 45, 50, 55]) {
    assert.ok(opacity.has(step), `${mode} has a text-bone/${step} rule`);
    const foreground = color(tokens, "bone");
    for (const background of backgroundColors) {
      assertTextContrast(
        mix(foreground, background, opacity.get(step)),
        background,
        `${mode} text-bone/${step} on ${background}`,
      );
    }
  }

  for (const accent of ["cobalt", "cobalt-2"]) {
    for (const background of backgroundColors) {
      assertTextContrast(color(tokens, accent), background, `${mode} ${accent} on ${background}`);
    }
  }

  const liveContrastFloor = 3;
  for (const background of backgroundColors) {
    assert.ok(
      ratio(color(tokens, "live"), background) >= liveContrastFloor,
      `${mode} live status on ${background}: needs ${liveContrastFloor}:1`,
    );
  }
}

const darkTextOnPaper = color(theme, "ink");
const paper = color(theme, "bone");
const paperMutedOpacity = Number(
  /\.paper\s+\.text-ink\\\/55\s*\{\s*color:\s*color-mix\(in oklab,\s*var\(--color-ink\)\s+(\d+)%/s.exec(css)?.[1],
) / 100;
assert.ok(paperMutedOpacity > 0, "paper-muted text override is present");
assertTextContrast(
  mix(darkTextOnPaper, paper, paperMutedOpacity),
  paper,
  "muted text on the dark-theme paper section",
);

/*
 * Colourway capsules.
 *
 * Every capsule repaints links, rules and the logo channels, so each accent is
 * a text colour and must clear the same 4.5:1 floor against every surface it
 * can sit on. The light steps are separate declarations in the stylesheet; this
 * reads them rather than trusting a copy of the numbers here.
 */
function colorwayBlock(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`, "m").exec(css)?.[1];
}

const colorwayIds = [
  ...new Set(
    [...css.matchAll(/\[data-colorway="([a-z-]+)"\]/g)].map((match) => match[1]),
  ),
];
assert.deepEqual(
  [...colorwayIds].sort(),
  ["carbon-lime", "core", "mono", "sunset-mint", "volt-cobalt"],
  "the five colourway capsules are declared",
);

for (const id of colorwayIds) {
  const darkBlock = colorwayBlock(`[data-colorway="${id}"]`);
  const lightBlock = colorwayBlock(`[data-theme="light"][data-colorway="${id}"]`);
  assert.ok(darkBlock, `colourway ${id} has dark tokens`);
  assert.ok(lightBlock, `colourway ${id} has light tokens`);

  const dark = ["accent-1", "accent-2", "accent-3"].map((name) => color(darkBlock, name));
  const lightSteps = ["accent-1", "accent-2", "accent-3"].map((name) =>
    color(lightBlock, name),
  );

  for (const accent of dark) {
    for (const background of ["ink", "ink-2", "ink-3"].map((name) => color(theme, name))) {
      assertTextContrast(accent, background, `${id} dark accent on ${background}`);
    }
  }

  for (const accent of lightSteps) {
    for (const background of ["ink", "ink-2", "ink-3"].map((name) => color(light, name))) {
      assertTextContrast(accent, background, `${id} light accent on ${background}`);
    }
  }
}

console.log("Theme text and accent token contrast checks passed (4.5:1 text floor).");
