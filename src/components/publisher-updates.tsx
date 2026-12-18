import { SectionHeading } from "@/components/section-heading";
import { formatDayMonth } from "@/lib/format";
import type { PublisherLink } from "@/lib/esports/publisher-links";

export function PublisherUpdates({ updates }: { updates: PublisherLink[] }) {
  if (!updates.length) return null;
  const groups = new Map<PublisherLink["game"], PublisherLink[]>();
  for (const update of updates) {
    const rows = groups.get(update.game) ?? [];
    rows.push(update);
    groups.set(update.game, rows);
  }
  return (
    <section className="wrap py-10" aria-label="Publisher updates">
      <SectionHeading eyebrow="Official sources" title="Publisher updates" />
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        {[...groups].map(([game, rows]) => (
          <section key={game} className="border-y border-bone/15">
            <h3 className="py-3 text-sm font-semibold text-bone">{game} · Valve</h3>
            <ul>
              {rows.map((update) => (
                <li key={update.url} className="border-t border-bone/10">
                  <a className="flex min-h-11 items-baseline gap-3 py-3 text-sm text-bone hover:underline focus-visible:underline" href={update.url}>
                    <time className="w-16 shrink-0 text-[11px] text-bone/65" dateTime={update.publishedAt}>{formatDayMonth(update.publishedAt)}</time>
                    <span>{update.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
