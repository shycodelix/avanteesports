import type { Article } from "./types";

export type NewsSourcing = "confirmed" | "reported";

export function parseNewsSourcing(value: unknown): NewsSourcing | undefined {
  return value==="confirmed" || value==="reported" ? value : undefined;
}

export function matchesNewsSourcing(
  article: Pick<Article, "sourcing" | "badge">,
  view?: NewsSourcing,
): boolean {
  if(!view)return true;
  if(article.sourcing==="confirmed")return view==="confirmed";
  if(article.sourcing==="sources" || article.sourcing==="rumour")return view==="reported";
  if(view==="confirmed")return article.badge==="official";
  return article.badge==="report" || article.badge==="rumor";
}
