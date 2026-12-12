import { cn } from "@/lib/cn";

/**
 * One small line under a block whose data came from somewhere else.
 *
 * The rule (AGENTS.md, docs/ATTRIBUTION.md): a block that shows another
 * source's data credits that source, quietly, in the block. The credit is a
 * sentence a reader can check, never a logo wall and never a claim about a
 * partnership.
 */
export function SourceCredit({
  label,
  href,
  updatedAt,
  className,
}: {
  /** Where the data came from. Name the source, not the vendor's slogan. */
  label: string;
  /** The source's own page, when it has one. */
  href?: string;
  /** When the data was read, in words a reader can act on. */
  updatedAt?: string;
  className?: string;
}) {
  const text = `Source · ${label}`;
  return (
    <p className={cn("text-[10px] leading-relaxed text-bone/40", className)}>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          className="underline decoration-bone/20 underline-offset-2 hover:text-bone/65 focus-visible:text-bone/65"
        >
          {text}
        </a>
      ) : (
        text
      )}
      {updatedAt ? <span className="text-bone/30"> · {updatedAt}</span> : null}
    </p>
  );
}
