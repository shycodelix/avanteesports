import type { Metadata } from "next";

import { allowedValue, canonicalPath, openGraphBase, twitterBase } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

import { MerchLookbook } from "@/components/merch-lookbook";
import { PageHeader } from "@/components/page-header";
import { COLORWAYS } from "@/lib/colorway";

// Brand pages revalidate on the teams hub's window, so a capsule rename is
// picked up within the hour without making the route dynamic.
export const revalidate = 3_600;

export const metadata: Metadata = {
  title: "Merch & jersey lookbook",
  description:
    "The Avante Esports colourway capsules and jersey lockups — match jersey, hoodie chest and cap sticker drawn in vector, previewed in every capsule.",
  alternates: { canonical: canonicalPath("/merch") },
  openGraph: openGraphBase("/merch", "website", {
    url: "/opengraph-image",
    alt: "Avante Esports merch and jersey lookbook",
  }),
  twitter: twitterBase({
    url: "/twitter-image",
    alt: "Avante Esports merch and jersey lookbook",
  }),
};

export default function MerchPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Merch", path: "/merch" },
            ]),
          ).replace(/</g, "\\u003c"),
        }}
      />
      <PageHeader
        label="Merch"
        title={
          <>
            The caps,
            <br />
            in every capsule.
          </>
        }
        description="Four colourway capsules, one mark system. Switch the capsule to preview the match jersey, hoodie chest and cap sticker — what changes is the accent channels only, the ground and the cut stay."
        meta={[
          { label: "Capsules", value: String(COLORWAYS.length) },
          { label: "Mark variants", value: "4" },
          { label: "Plates", value: "3" },
        ]}
      />
      <MerchLookbook />

      <section aria-labelledby="capsule-index" className="wrap pb-16 md:pb-24">
        <h2 id="capsule-index" className="sr-only">
          Every capsule
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {COLORWAYS.map((colorway, index) => (
            <article
              key={colorway.id}
              className="flex min-w-0 flex-col border border-bone/10 bg-ink-2 p-5"
            >
              <h3 className="font-display text-[1.15rem] leading-tight tracking-[-0.02em] text-bone">
                {colorway.label}
              </h3>
              <p className="mt-2 text-[12px] leading-relaxed text-bone/55">{colorway.note}</p>
              <span
                aria-hidden
                className="mt-4 block h-1.5 w-full"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${colorway.swatches[0]} 0 34%, ${colorway.swatches[1]} 34% 67%, ${colorway.swatches[2]} 67% 100%)`,
                }}
              />
              <p className="tnum mt-2 text-[10px] text-bone/35">
                {colorway.swatches.map((swatch) => swatch.toUpperCase()).join(" · ")}
              </p>
              <p className="tnum mt-1 text-[10px] text-bone/35">
                Paper steps · {colorway.paper.map((swatch) => swatch.toUpperCase()).join(" · ")}
              </p>
              <p className="mt-1 text-[10px] text-bone/35">
                Capsule {String(index + 1).padStart(2, "0")} — the dark steps follow the site
                switcher; the paper steps are what a light surface must use instead.
              </p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
