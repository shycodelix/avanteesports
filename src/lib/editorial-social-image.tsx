import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "@/lib/image-response";
import { brandImage, markDataUri, OG_SIZE } from "@/lib/og";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 3_500;
const MIME_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export interface EditorialSocialCard {
  title: string;
  kicker: string;
  description: string;
  byline?: string;
  image?: string;
  imageAlt?: string;
  initials?: string;
}

function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts.at(-1)?.[0]}` : value.slice(0, 2))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "") || "AV";
}

/**
 * Long text is set smaller rather than cut mid-line.
 *
 * The column clips at 420px so a card never spills into the footer; at one
 * fixed size a 100-character headline lost its last line, which reads as a
 * broken card rather than a shortened one.
 */
function titleSize(title: string): number {
  if (title.length <= 52) return 49;
  if (title.length <= 84) return 42;
  return 35;
}

function descriptionSize(description: string): number {
  return description.length <= 120 ? 21 : 19;
}

function allowedRemoteHost(hostname: string): boolean {
  if (hostname === "gravatar.com" || hostname.endsWith(".gravatar.com")) return true;
  const configured = process.env.WORDPRESS_API_URL?.trim();
  if (!configured) return false;

  try {
    return new URL(configured).hostname === hostname;
  } catch {
    return false;
  }
}

async function dataUri(src?: string): Promise<string | undefined> {
  if (!src) return undefined;

  if (src.startsWith("/images/")) {
    const root = path.resolve(process.cwd(), "public", "images");
    const file = path.resolve(process.cwd(), "public", `.${src}`);
    const relative = path.relative(root, file);
    if (relative.startsWith("..") || path.isAbsolute(relative)) return undefined;

    try {
      const bytes = await readFile(file);
      if (bytes.byteLength > MAX_IMAGE_BYTES) return undefined;
      const mime = MIME_BY_EXTENSION[path.extname(file).toLowerCase()];
      return mime ? `data:${mime};base64,${bytes.toString("base64")}` : undefined;
    } catch {
      return undefined;
    }
  }

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" || !allowedRemoteHost(url.hostname)) return undefined;

  try {
    const response = await fetch(url, {
      headers: { Accept: "image/avif,image/webp,image/png,image/jpeg" },
      next: { revalidate: 3_600 },
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
    if (!response.ok || new URL(response.url).hostname !== url.hostname) return undefined;

    const mime = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (!mime || !["image/jpeg", "image/png", "image/webp"].includes(mime)) return undefined;

    const declaredSize = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) return undefined;

    const reader = response.body?.getReader();
    if (!reader) return undefined;

    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > MAX_IMAGE_BYTES) {
          await reader.cancel();
          return undefined;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return undefined;
  }
}

export async function editorialSocialImage(card: EditorialSocialCard): Promise<ImageResponse> {
  const [image, mark] = await Promise.all([dataUri(card.image), Promise.resolve(markDataUri())]);
  const fallback = card.initials ? initials(card.initials) : undefined;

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
          padding: "48px 58px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            color: "#cbc6ba",
            fontSize: 19,
            letterSpacing: 2,
            textTransform: "uppercase",
          }}
        >
          <div style={{ display: "flex" }}>{card.kicker}</div>
          <div style={{ display: "flex", color: "#9c978b" }}>Avante Esports</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 42, height: 438 }}>
          <div
            style={{
              width: 330,
              height: 420,
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              border: "1px solid #34393a",
              background: "#161d20",
            }}
          >
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt={card.imageAlt ?? ""}
                width={330}
                height={420}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            ) : fallback ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  height: "100%",
                  color: "#cbb776",
                  fontSize: 112,
                  fontWeight: 700,
                  letterSpacing: -4,
                }}
              >
                {fallback}
              </div>
            ) : mark ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mark} alt="" width={190} height={190} style={{ objectFit: "contain" }} />
            ) : (
              <div style={{ display: "flex", color: "#cbb776", fontSize: 96, fontWeight: 700 }}>
                AV
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              flex: 1,
              minWidth: 0,
              maxHeight: 420,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                color: "#cbb776",
                fontSize: 18,
                letterSpacing: 2,
                textTransform: "uppercase",
              }}
            >
              {card.byline ?? "Avante Esports"}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 18,
                fontSize: titleSize(card.title),
                lineHeight: 1.02,
                letterSpacing: -1.5,
                fontWeight: 700,
              }}
            >
              {card.title}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 18,
                color: "#cbc6ba",
                fontSize: descriptionSize(card.description),
                lineHeight: 1.25,
              }}
            >
              {card.description}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #2a2f31",
            paddingTop: 16,
            color: "#9c978b",
            fontSize: 19,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {mark && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mark} alt="" width={28} height={28} style={{ objectFit: "contain" }} />
            )}
            <div style={{ display: "flex" }}>Built to move forward.</div>
          </div>
          <div style={{ display: "flex" }}>avanteesports.vercel.app</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}

export { brandImage };
