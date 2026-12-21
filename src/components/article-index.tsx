import Link from "next/link";

import { CATEGORY_LABEL } from "@/components/article-card";
import { RequireData } from "@/components/require-data";
import { formatDate } from "@/lib/format";
import type { Article } from "@/lib/types";

/**
 * Compact index rows (pattern from the reference in docs/REFERENCE.md, no
 * code, copy or data taken): hairline-separated
 * title rows with a category tag and date. Real article rows only; hides when
 * there are none; no view counts, because our data has none to show.
 */
export function ArticleIndex({
  articles,
  label = "Latest index",
}: {
  articles: Article[];
  label?: string;
}) {
  if (articles.length === 0) return null;
  return (
    <RequireData items={articles} kind="news">
      <section aria-label={label} className="mt-8">
        <h2 className="border-b border-bone/10 pb-2 font-display text-[12px] font-normal normal-case tracking-[0.02em] text-bone/60">
          {label}
        </h2>
        <ol className="divide-y divide-bone/10">
          {articles.map((article) => (
            <li key={article.id}>
              <Link
                href={`/news/${article.slug}`}
                className="group flex items-baseline gap-3 py-2.5 text-[13px] leading-[1.4] text-bone/75 transition-colors duration-200 hover:text-bone"
              >
                <span className="w-9 shrink-0 text-[10px] uppercase tracking-[0.08em] text-cobalt">
                  {CATEGORY_LABEL[article.category]}
                </span>
                <span className="min-w-0 flex-1 group-hover:underline group-hover:underline-offset-4">
                  {article.title}
                </span>
                <span className="shrink-0 text-[11px] text-bone/35 tnum">
                  {formatDate(article.publishedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </RequireData>
  );
}
