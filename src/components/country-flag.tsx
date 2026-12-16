"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";

/**
 * A country's flag, fetched by its two-letter code.
 *
 * The codes are already on every player and staff record, so flags need no
 * assets of their own: `flagcdn.com` serves them publicly, and the country's name
 * is printed beside the flag. A code that is missing, malformed or fails to load
 * renders nothing rather than a broken image.
 */
export function CountryFlag({
  country,
  name,
  className,
}: {
  /** ISO 3166-1 alpha-2 code, as the record carries it. */
  country?: string;
  /** The country's name, for the accessible label. */
  name?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  const code = country?.trim().toLowerCase() ?? "";
  if (code.length !== 2 || failed) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      srcSet={`https://flagcdn.com/w80/${code}.png 2x`}
      width={22}
      height={12}
      alt={name ? `${name} flag` : ""}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("h-3 w-[1.1rem] shrink-0 border border-bone/15 object-cover", className)}
    />
  );
}
