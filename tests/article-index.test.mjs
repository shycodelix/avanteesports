import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(new URL("../src/components/article-index.tsx", import.meta.url), "utf8");
const news = readFileSync(new URL("../src/app/news/page.tsx", import.meta.url), "utf8");

test("compact index rows are pattern-only, data-gated and never invent view counts", () => {
  assert.match(component, /RequireData items=\{articles\}/);
  assert.match(component, /articles\.length === 0/);
  assert.match(component, /href=\{`\/news\/\$\{article\.slug\}`\}/);
  assert.match(component, /CATEGORY_LABEL\[article\.category\]/);
  assert.match(component, /formatDate\(article\.publishedAt\)/);
  assert.doesNotMatch(component, /sheepesports\.com|sheep esports/i, "no reference link or copy");
  const code = component.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(code, /\d+(?:\.\d+)?K|\brating\b|\b\d+\s+views?\b/i, "no invented counts or ratings");
  assert.match(component, /hover:text-bone/);
  assert.match(news, /import \{ ArticleIndex \} from "@\/components\/article-index"/);
  assert.match(news, /<ArticleIndex articles=\{rest\.slice\(0,5\)\} \/>/);
});
