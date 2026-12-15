import { hasRenderableRows, TTL_MS } from "@avante/datasource";
import type { ReactNode } from "react";

/**
 * The auto-hide rule, written once. Every external-data block renders through
 * here: real rows, a valid link per row, and a fetch newer than the kind's
 * TTL — otherwise nothing renders and nothing takes its place.
 */
export function RequireData({
  items,
  kind = "news",
  children,
}: {
  items: unknown[] | null | undefined;
  kind?: keyof typeof TTL_MS;
  children: ReactNode;
}) {
  if (!items || items.length === 0) return null;
  if (!hasRenderableRows(items as never[], { ttlMs: TTL_MS[kind] })) return null;
  return <>{children}</>;
}
