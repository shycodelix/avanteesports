import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const news = read("../src/app/news/page.tsx");
const article = read("../src/app/news/[slug]/page.tsx");
const match = read("../src/app/matches/[id]/page.tsx");
const events = read("../src/app/events/page.tsx");
const eventList = read("../src/components/event-list.tsx");
const css = read("../src/app/globals.css");

test("newsroom lead, feed and footer use section shapes with staggered reveal", () => {
  assert.match(news, /<div className="section-rise">/);
  assert.match(news, /className="section-rule section-rise mt-14 grid gap-x-10 gap-y-12 lg:grid-cols-12"/);
  assert.match(news, /section-rise section-rise-late"><ArticleIndex/);
  assert.match(news, /className="section-rule section-rise section-rise-late mt-14 flex flex-wrap/);
  assert.doesNotMatch(news, /sheepesports\.com/i, "pattern only, no reference link");
});

test("article body and related section rise with the same section motion", () => {
  assert.match(article, /className=\{index === 0 \? "section-rise" : "section-rise section-rise-late"\}/);
  assert.match(article, /className="section-rule section-rise border-t border-bone\/10 bg-ink-2"/);
  assert.doesNotMatch(article, /sheepesports\.com/i);
});

test("match detail scoreboard and recent-form sections share the section shapes", () => {
  assert.match(match, /className="match-scoreboard-enter section-rise max-w-2xl/);
  assert.match(match, /className="section-rule section-rise section-rise-late mt-8 max-w-2xl"/);
  assert.doesNotMatch(match, /sheepesports\.com/i);
});

test("section motion uses the existing tokens and stays inside the no-preference guard", () => {
  const block = css.slice(css.indexOf("/* R-197: section shapes"), css.indexOf("/* Marquee"));
  assert.match(block, /\.section-rise\s*\{\s*animation:\s*card-grid-enter var\(--motion-grid-duration\) var\(--motion-enter-ease\) both;/);
  assert.match(block, /\.section-rise-late\s*\{\s*animation-delay:\s*var\(--motion-grid-stagger\);/);
  assert.match(block, /\.section-rule::before\s*\{[^}]*transform:\s*scaleX\(0\)/s);
  assert.match(block, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.doesNotMatch(block, /animation:\s*none/);
});

test("R-203: events calendar month sections, day notice and empty state reuse the section shapes", () => {
  assert.match(events, /className="section-rise mb-8 flex flex-wrap items-center/);
  assert.match(events, /className="section-rule section-rise border border-bone\/15 bg-ink-2 p-8"/);
  assert.match(eventList, /className="section-rule section-rise border-t border-bone\/10 py-10 text-sm text-bone\/45"/);
  assert.match(eventList, /className="section-rule section-rise grid gap-4 border-t border-bone\/15 pt-6 md:grid-cols-\[150px_1fr\] md:gap-8"/);
  assert.doesNotMatch(events + eventList, /sheepesports\.com/i, "pattern only, no reference link");
  assert.doesNotMatch(events + eventList, /motion-grid-(duration|distance|stagger):/, "reuses existing tokens, adds none");
});
