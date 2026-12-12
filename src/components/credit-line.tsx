import { creditLine } from "@avante/feed";

/** Small credit line under any block with external data. Never body copy. */
export function CreditLine({ source, publishedAt, fetchedAt, licence }: { source: string; publishedAt?: string; fetchedAt?: string; licence?: string }) {
  return (
    <p className="mt-2 text-[10px] text-bone/35">
      {creditLine({ source, publishedAt, fetchedAt, licence })}
    </p>
  );
}
