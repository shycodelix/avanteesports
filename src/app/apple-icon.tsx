import { ImageResponse } from "@/lib/image-response";
import { markDataUri } from "@/lib/og";

/**
 * The icon iOS uses when the desk is added to a home screen.
 *
 * `icon.svg` already covers the browser tab, but a home-screen tile needs a
 * raster square, so this renders one from the same brand mark instead of keeping
 * a hand-exported copy that drifts from it. The ground is the canvas colour
 * rather than transparent: iOS puts its own rounded mask over whatever it gets,
 * and a transparent PNG would show the wallpaper through the mark.
 */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const mark = markDataUri();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0c0d",
        }}
      >
        {mark ? (
          <img src={mark} alt="" width={112} height={112} style={{ objectFit: "contain" }} />
        ) : (
          <div
            style={{
              display: "flex",
              fontSize: 64,
              fontWeight: 700,
              letterSpacing: -2,
              color: "#f1ede3",
            }}
          >
            AV
          </div>
        )}
      </div>
    ),
    { ...size },
  );
}
