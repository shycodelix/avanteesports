import { ImageResponse } from "@/lib/image-response";
import { MARK_DATA_URI } from "@/lib/og-assets";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * The 1200×630 card every shared link unfurls to.
 *
 * It carries the real mark, not only the word AVANTE: the SVG travels with the
 * bundle as a data URI (`og-assets.ts`), because satori cannot load a relative
 * file and a Worker has no filesystem to read `public/` from anyway. A request
 * for the unpublished domain would leave the card without its logo, and a link
 * that renders a blank box is worse than one that renders nothing, so the text
 * stays legible without the image.
 */

export const OG_SIZE = { width: 1200, height: 630 } as const;

export const OG_ALT = "Avante Esports — logo and wordmark";

/** The mark as the data URI satori inlines; there is no file to read. */
export function markDataUri(): string {
  return MARK_DATA_URI;
}

export function brandImage(): ImageResponse {
  const mark = markDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0a0c0d",
          color: "#f1ede3",
          padding: "64px 72px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 22,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: "#8b8f92",
          }}
        >
          <div style={{ display: "flex" }}>Esports media house · Cebu</div>
          <div style={{ display: "flex" }}>{SITE_URL.replace(/^https?:\/\//, "")}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          {mark && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mark} alt="" width={168} height={168} style={{ objectFit: "contain" }} />
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontSize: 118,
                lineHeight: 1,
                letterSpacing: -2,
                fontWeight: 700,
              }}
            >
              AVANTE
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 6,
                fontSize: 40,
                letterSpacing: 14,
                color: "#cbb776",
              }}
            >
              ESPORTS
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            borderTop: "1px solid #2a2f31",
            paddingTop: 24,
            fontSize: 26,
            color: "#cbc6ba",
          }}
        >
          <div style={{ display: "flex" }}>Built to move forward.</div>
          <div style={{ display: "flex", color: "#8b8f92", fontSize: 22 }}>
            {SITE_NAME}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}

/** One team's card: the mark, the team name, and the figures the page prints. */
export interface TeamCardData {
  name: string;
  /** What the team is — a division, a title and region, or the source it came from. */
  kicker: string;
  /** The same figures the page header prints, left to right. */
  meta: string[];
}

/**
 * A long name is set smaller rather than run off the card.
 *
 * Satori does not shrink a single flex child to fit: at one fixed size a name
 * like "Team Liquid Brazil", or a long org name, ran past the 1200px edge and
 * lost its last letters.
 */
function nameSize(name: string): number {
  if (name.length <= 18) return 96;
  if (name.length <= 26) return 72;
  return 56;
}

export function teamImage(data: TeamCardData): ImageResponse {
  const mark = markDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0a0c0d",
          color: "#f1ede3",
          padding: "64px 72px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 22,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: "#8b8f92",
          }}
        >
          <div style={{ display: "flex", minWidth: 0, flexShrink: 1, overflow: "hidden" }}>
            {data.kicker}
          </div>
          <div style={{ display: "flex", flexShrink: 0 }}>
            {SITE_URL.replace(/^https?:\/\//, "")}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          {mark && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mark} alt="" width={140} height={140} style={{ objectFit: "contain" }} />
          )}
          <div
            style={{
              display: "flex",
              flexShrink: 1,
              minWidth: 0,
              maxHeight: 300,
              overflow: "hidden",
              fontSize: nameSize(data.name),
              lineHeight: 1,
              letterSpacing: -2,
              fontWeight: 700,
            }}
          >
            {data.name}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 24,
            borderTop: "1px solid #2a2f31",
            paddingTop: 24,
            fontSize: 26,
            color: "#cbc6ba",
          }}
        >
          {data.meta.map((entry, index) => (
            <div
              key={`${index}-${entry}`}
              style={{
                display: "flex",
                minWidth: 0,
                flexShrink: 1,
                overflow: "hidden",
                ...(index === 0 ? { color: "#cbb776" } : {}),
              }}
            >
              {entry}
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
