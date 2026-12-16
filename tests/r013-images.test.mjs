// R-013 #47 and #49: real Avante data with credit, native images with boxes.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".tsx")) out.push(p);
  }
  return out;
}
const files = walk("src");

test("#47 live blocks carry SourceCredit and the team data is the real VLR record", () => {
  for (const f of ["src/components/live-stats.tsx", "src/components/chiro-stats.tsx"]) {
    const src = readFileSync(f, "utf8");
    assert.match(src, /import \{ SourceCredit \} from "@\/components\/source-credit"/, f);
    assert.match(src, /<SourceCredit/, f);
  }
  assert.ok(existsSync("docs/ATTRIBUTION.md"));
  const data = readFileSync("src/data/valorant.ts", "utf8");
  assert.match(data, /vlrTeamId: 25782/);
  assert.match(data, /vlrUrl: "https:\/\/www\.vlr\.gg\/team\/25782/);
  assert.match(data, /export const VALORANT_ROSTER/);
  assert.match(data, /export const VALORANT_RESULTS/);
  const about = readFileSync("src/app/about/page.tsx", "utf8");
  assert.match(about, /VALORANT_ROSTER/);
  assert.match(about, /VALORANT_RESULTS|VALORANT_TEAM\.record/);
});

test("#49 every raw img has width and height, every next/image consumer has sizes or dimensions", () => {
  const raw = [];
  const nextImages = [];
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/<img\s[\s\S]*?\/?>/g)) {
      const tag = m[0];
      assert.match(tag, /\bwidth=\{?\d/, `${f}: img width`);
      assert.match(tag, /\bheight=\{?\d/, `${f}: img height`);
      raw.push(f);
    }
    if (src.includes('from "next/image"')) {
      for (const m of src.matchAll(/<Image\b[\s\S]*?\/?>/g)) {
        const tag = m[0];
        assert.ok(/sizes=/.test(tag) || (/\bwidth=/.test(tag) && /\bheight=/.test(tag)) || /fill\b/.test(tag), `${f}: Image needs sizes/width+height`);
      }
      nextImages.push(f);
    }
  }
  assert.ok(raw.length >= 5, `raw img count ${raw.length}`);
  assert.ok(nextImages.length >= 4, `next/image consumers ${nextImages.length}`);
});
