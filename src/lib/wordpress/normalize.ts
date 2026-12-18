/**
 * WordPress → domain mapping.
 *
 * A CMS is untrusted input like any provider: the HTML arrives with entities,
 * inline styles and shortcodes, so text is stripped and every field is checked.
 * A post that cannot be mapped returns `null` and is dropped rather than being
 * rendered half-empty.
 */

import type {
  Article,
  ArticleBadge,
  ArticleBlock,
  ArticleCategory,
  ArticleSeo,
  TitleId,
} from "@/lib/types";

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

/** The rendered wrapper WordPress puts around every editable field. */
function renderedOf(value: unknown): string | undefined {
  const record = asRecord(value);
  return record ? asString(record.rendered) ?? asString(record.raw) : asString(value);
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  midot: "·",
  bull: "•",
};

function fromCodePoint(code: number): string {
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

export function decodeEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, code: string) => fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z][a-z0-9]*);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

/** Plain text from a rendered HTML fragment. */
export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Article body from rendered HTML.
 *
 * Headings open a block; paragraphs and list items fill it. Anything richer —
 * embeds, tables, shortcode output — is flattened into the paragraph it sits in
 * rather than dropped, so a story never renders empty.
 */
export function htmlToBlocks(html: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  let current: ArticleBlock | undefined;

  const pattern = /<(h2|h3|h4|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const text = stripHtml(match[2]);
    if (!text) continue;

    if (tag === "h2" || tag === "h3" || tag === "h4") {
      if (current && (current.heading || current.paragraphs.length > 0)) blocks.push(current);
      current = { heading: text, paragraphs: [] };
      continue;
    }

    if (!current) current = { paragraphs: [] };
    current.paragraphs.push(text);
  }

  if (current && (current.heading || current.paragraphs.length > 0)) blocks.push(current);

  if (blocks.length === 0) {
    const text = stripHtml(html);
    if (text) blocks.push({ paragraphs: [text] });
  }

  return blocks;
}

// ── Classification ─────────────────────────────────────────────────────────

const TITLE_HINTS: { id: TitleId; hints: string[] }[] = [
  { id: "valorant", hints: ["valorant", "vct"] },
  {
    id: "league-of-legends",
    hints: ["league of legends", "worlds", "msi", "lck", "lpl", "lec", "lcs", "lcp", "cblol"],
  },
  { id: "dota-2", hints: ["dota"] },
  { id: "cs2", hints: ["cs2", "counter-strike", "counter strike", "csgo"] },
  { id: "mobile-legends", hints: ["mobile legends", "mlbb", "mpl"] },
  { id: "wild-rift", hints: ["wild rift"] },
  { id: "rainbow-six-siege", hints: ["rainbow six", "r6"] },
  { id: "call-of-duty", hints: ["call of duty", "cod"] },
  { id: "overwatch-2", hints: ["overwatch"] },
  { id: "rocket-league", hints: ["rocket league"] },
  { id: "pubg", hints: ["pubg"] },
  { id: "fifa", hints: ["ea sports fc", "fifa"] },
  { id: "tekken-8", hints: ["tekken"] },
  { id: "king-of-glory", hints: ["honor of kings", "king of glory"] },
  { id: "starcraft-2", hints: ["starcraft"] },
];

function titleIdsFrom(haystack: string): TitleId[] {
  const matches: TitleId[] = [];
  for (const entry of TITLE_HINTS) {
    if (entry.hints.some((hint) => haystack.includes(hint))) matches.push(entry.id);
  }
  return matches;
}

interface Classification {
  category: ArticleCategory;
  badge?: ArticleBadge;
  sourcing?: Article["sourcing"];
}

function classify(terms: Term[]): Classification {
  // Headlines and display names can contain "unconfirmed" or "match report".
  // Only explicit WordPress category/tag slugs can assert a sourcing status.
  const slugs = new Set(terms
    .filter(({ taxonomy }) => taxonomy === "category" || taxonomy === "post_tag")
    .map(({ slug }) => slug));
  const confirmed = ["confirmed", "official", "official-announcement"].some((slug) => slugs.has(slug));
  const reported = ["sources", "sourced-report"].some((slug) => slugs.has(slug));
  const rumor = ["rumor", "rumour", "leak"].some((slug) => slugs.has(slug));
  const evidenceCount = Number(confirmed) + Number(reported) + Number(rumor);
  if (evidenceCount === 1 && !(confirmed && slugs.has("unconfirmed"))) {
    if (confirmed) return { category: "news", badge: "official", sourcing: "confirmed" };
    if (reported) return { category: "leaks", badge: "report", sourcing: "sources" };
    if (rumor) return { category: "leaks", badge: "rumor", sourcing: "rumour" };
  }
  const haystack = terms.map(({ name }) => name).join(" ").toLowerCase();

  if (/(roster|transfer|free agent)/.test(haystack)) {
    return { category: "news", badge: "roster-move" };
  }
  if (/(recap|result|playoff|final)/.test(haystack)) {
    return { category: "news", badge: "tournament-recap" };
  }
  if (/interview/.test(haystack)) return { category: "interviews" };
  if (/(feature|long read|analysis)/.test(haystack)) return { category: "features" };
  if (/guide/.test(haystack)) return { category: "guides" };
  if (/(tech|hardware|gear)/.test(haystack)) return { category: "gaming-tech" };

  return { category: "news" };
}

// ── Embeds ─────────────────────────────────────────────────────────────────

interface Term {
  name: string;
  taxonomy?: string;
  slug?: string;
}

function embeddedTerms(post: Record<string, unknown>): Term[] {
  const embedded = asRecord(post._embedded);
  const groups = asArray(embedded?.["wp:term"]);
  const terms: Term[] = [];

  for (const group of groups) {
    for (const raw of asArray(group)) {
      const term = asRecord(raw);
      const name = asString(term?.name);
      if (!name) continue;
      terms.push({ name, taxonomy: asString(term?.taxonomy), slug: asString(term?.slug) });
    }
  }

  return terms;
}

function embeddedImage(
  post: Record<string, unknown>,
): { url: string; alt?: string; width?: number; height?: number } | undefined {
  const embedded = asRecord(post._embedded);
  const media = asArray(embedded?.["wp:featuredmedia"]).map(asRecord).find(Boolean);
  if (!media) return undefined;

  const url = asString(media.source_url);
  if (!url) return undefined;
  const dimensions = asRecord(media.media_details);
  return {
    url,
    alt: asString(media.alt_text),
    width: asNumber(dimensions?.width),
    height: asNumber(dimensions?.height),
  };
}

function embeddedAuthor(post: Record<string, unknown>): { name: string; avatarUrl?: string } {
  const embedded = asRecord(post._embedded);
  const author = asArray(embedded?.author).map(asRecord).find(Boolean);
  const name = asString(author?.name) ?? "Avante desk";

  const avatars = asRecord(author?.avatar_urls);
  const avatarUrl =
    (asString(avatars?.["96"]) ?? asString(avatars?.["48"])) || undefined;

  return { name, avatarUrl };
}

function toIso(value: unknown): string | undefined {
  const raw = asString(value);
  if (!raw) return undefined;
  const normalised = raw.endsWith("Z") || /[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw}Z`;
  const parsed = Date.parse(normalised);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

/** Yoast and RankMath both expose their head data over REST when installed. */
function mapSeo(post: Record<string, unknown>): ArticleSeo | undefined {
  const seo: ArticleSeo = {};

  const yoast = asRecord(post.yoast_head_json);
  if (yoast) {
    const title = asString(yoast.og_title) ?? asString(yoast.title);
    const description = asString(yoast.og_description) ?? asString(yoast.description);
    const canonical = asString(yoast.canonical) ?? asString(yoast.og_url);
    const ogImage = asArray(yoast.og_image)
      .map(asRecord)
      .map((entry) => asString(entry?.url))
      .find(Boolean);

    if (title) seo.title = decodeEntities(title);
    if (description) seo.description = decodeEntities(description);
    if (canonical) seo.canonical = canonical;
    if (ogImage) seo.ogImage = ogImage;

    const robots = asRecord(yoast.robots);
    if (robots && asString(robots.index) === "noindex") seo.noindex = true;
  }

  const rankMathTitle = asString(post.rank_math_title) ?? asString(post.rank_math_og_title);
  const rankMathDescription =
    asString(post.rank_math_description) ?? asString(post.rank_math_og_description);
  if (!seo.title && rankMathTitle) seo.title = decodeEntities(rankMathTitle);
  if (!seo.description && rankMathDescription) seo.description = decodeEntities(rankMathDescription);

  return Object.keys(seo).length > 0 ? seo : undefined;
}

export function mapWordPressPost(raw: unknown): Article | null {
  const root = asRecord(raw);
  if (!root) return null;

  const id = asNumber(root.id);
  const slug = asString(root.slug);
  const title = renderedOf(root.title) ? stripHtml(renderedOf(root.title) ?? "") : undefined;
  const publishedAt = toIso(root.date_gmt) ?? toIso(root.date);
  if (id === undefined || !slug || !title || !publishedAt) return null;

  const contentHtml = renderedOf(root.content) ?? "";
  const blocks = htmlToBlocks(contentHtml);
  if (blocks.length === 0) return null;

  const excerptHtml = renderedOf(root.excerpt) ?? "";
  const dek =
    stripHtml(excerptHtml) ||
    blocks.find((block) => block.paragraphs.length > 0)?.paragraphs[0] ||
    title;

  const terms = embeddedTerms(root);
  const termNames = terms.map((term) => term.name);
  const classification = classify(terms);
  const image = embeddedImage(root);
  const author = embeddedAuthor(root);

  const titleIds = titleIdsFrom(
    [title, dek, termNames.join(" "), blocks[0]?.paragraphs[0] ?? ""].join(" ").toLowerCase(),
  );

  const wordCount = stripHtml(contentHtml).split(/\s+/).filter(Boolean).length;
  const seo = mapSeo(root);
  const updatedAt = toIso(root.modified_gmt) ?? toIso(root.modified);

  return {
    id: `wp-${id}`,
    slug,
    title,
    dek,
    category: classification.category,
    titleIds,
    tags: termNames.slice(0, 6),
    author: { name: author.name, role: "Newsroom", avatarUrl: author.avatarUrl },
    publishedAt,
    updatedAt: updatedAt && updatedAt !== publishedAt ? updatedAt : undefined,
    readMinutes: Math.max(1, Math.round(wordCount / 220)),
    image: image?.url ?? seo?.ogImage,
    imageAlt: image?.alt ?? title,
    imageWidth: image?.width,
    imageHeight: image?.height,
    sourcing: classification.sourcing,
    badge: classification.badge,
    origin: "wordpress",
    seo,
    blocks,
  };
}
