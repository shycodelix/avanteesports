import type { Metadata } from "next";
import Link from "next/link";

import { allowedValue, canonicalPath, openGraphBase, twitterBase } from "@/lib/site";

import { ArticleCard } from "@/components/article-card";
import { ArticleIndex } from "@/components/article-index";
import { BreakingRail } from "@/components/breaking-rail";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import {
  getArticleCategories,
  getArticles,
  getBreakingArticles,
  getTitles,
} from "@/lib/content";
import { matchesNewsSourcing, parseNewsSourcing } from "@/lib/news-sourcing";
import { formatKickoff } from "@/lib/format";
import type { ArticleCategory, TitleId } from "@/lib/types";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; title?: string; sort?: string; sourcing?: string | string[] }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const canonical = canonicalPath("/news", {
    category: allowedValue(
      params.category,
      getArticleCategories().map((category) => category.value),
    ),
    title: allowedValue(params.title, getTitles().map((title) => title.id)),
    // Newest is the default ordering, so only the alternate one earns a URL.
    sort: allowedValue(params.sort, ["trending"] as const),
    sourcing: parseNewsSourcing(params.sourcing),
  });

  const card = { url: "/news/opengraph-image", alt: "The Avante newsroom" };

  return {
    title: "Newsroom",
    description:
      "Every story from the Avante desk, newest first: league news, reports, interviews, features, guides and gaming & tech coverage.",
    alternates: { canonical },
    openGraph: openGraphBase(canonical, "website", card),
    twitter: twitterBase(card),
  };
}

export const revalidate = 120;

interface NewsPageProps {
  searchParams: Promise<{
    category?: string;
    title?: string;
    sort?: string;
    q?: string;
    sourcing?: string | string[];
  }>;
}

export default async function NewsPage({ searchParams }: NewsPageProps) {
  const params = await searchParams;
  const category = (params.category ?? "all") as ArticleCategory | "all";
  const titleId = (params.title ?? "all") as TitleId | "all";
  const sort = params.sort === "trending" ? "trending" : "newest";
  const q = params.q ?? "";

  const sourcing = parseNewsSourcing(params.sourcing);
  const [allArticles, titles, breaking] = await Promise.all([
    getArticles({ category, titleId, sort, q }),
    Promise.resolve(getTitles()),
    getBreakingArticles(5),
  ]);

  const articles = allArticles.filter((article) => matchesNewsSourcing(article, sourcing));
  const [lead, ...rest] = articles;
  const visibleBreaking = sourcing ? breaking.filter((entry) => articles.some(({slug}) => slug === entry.slug)) : breaking;

  const current = {
    category: params.category,
    title: params.title,
    sort: sort === "trending" ? "trending" : undefined,
    q: q || undefined,
    sourcing,
  };

  return (
    <>
      <PageHeader
        label="Newsroom"
        title={
          <>
            Every story,
            <br />
            newest first.
          </>
        }
        description="League announcements, transfer reports, long-form features and the guides we wish existed. Filter by section or by the title you follow."
        meta={[
          { label: "Matching stories", value: String(articles.length) },
          {
            label: "Latest",
            value: articles[0] ? formatKickoff(articles[0].publishedAt) : "No stories yet",
          },
        ]}
      />

      <FilterBar
        basePath="/news"
        groups={[
          {
            key:"sourcing",label:"Sourcing",options:[
              {value:"all",label:"All stories"},
              {value:"confirmed",label:"Confirmed"},
              {value:"reported",label:"Reported / unconfirmed"},
            ],
          },
          { key: "category", label: "Section", options: getArticleCategories() },
          {
            key: "title",
            label: "Title",
            options: [
              { value: "all", label: "All titles" },
              ...titles.map((title) => ({ value: title.id, label: title.short })),
            ],
          },
          {
            key: "sort",
            label: "Order",
            options: [
              { value: "newest", label: "Newest" },
              { value: "trending", label: "Trending" },
            ],
          },
        ]}
        current={current}
        searchPlaceholder="Search the newsroom"
        resultLabel={
          q
            ? `${articles.length} results for “${q}”`
            : `${articles.length} stories · reporting from Cebu and across the Philippines`
        }
      />

      <div className="wrap py-12 md:py-16">
        {articles.length === 0 ? (
          <div className="border border-bone/15 bg-ink-2 p-8 md:p-12">
            <h2 className="display-lg">No stories match that filter.</h2>
            <p className="mt-3 max-w-md text-sm text-bone/55">
              {sourcing==="confirmed"?"No matching stories are marked confirmed.":sourcing==="reported"?"No matching stories are marked as reports or rumours.":"Nothing has been filed under this combination yet."} Clear a filter to broaden the view.
            </p>
            <Link
              href="/news"
              className="mt-6 inline-flex border-b border-bone/25 pb-1 text-[12px] text-bone/70 transition-colors hover:border-cobalt hover:text-bone"
            >
              Reset the newsroom
            </Link>
          </div>
        ) : (
          <>
            {lead && (
              <div className="section-rise">
                <ArticleCard article={lead} variant="lead" />
              </div>
            )}

            <div className="section-rule section-rise mt-14 grid gap-x-10 gap-y-12 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-bone/15 pb-3 lg:hidden">
                  <h2 className="font-display text-lg tracking-[-0.02em]">The feed</h2>
                  <span className="text-[10px] text-bone/35">{rest.length} more</span>
                </div>
                <div className="card-grid-motion grid gap-x-8 gap-y-10 sm:grid-cols-2">
                  {rest.map((article) => (
                    <ArticleCard key={article.id} article={article} />
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4">
                {visibleBreaking.length>0 && <BreakingRail articles={visibleBreaking} label="Breaking & latest" />}
                {rest.length>0 && <div className="section-rise section-rise-late"><ArticleIndex articles={rest.slice(0,5)} /></div>}
              </div>
            </div>

            <div className="section-rule section-rise section-rise-late mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-bone/10 pt-5 text-[11px] text-bone/35">
              <span>
                Showing {articles.length} {articles.length === 1 ? "story" : "stories"} in
                this view
              </span>
              <span>Filters live in the address, so every view can be shared</span>
            </div>
          </>
        )}
      </div>
    </>
  );
}
