import { OG_SIZE, teamImage } from "@/lib/og";

export const alt = "Merch & jersey lookbook — Avante Esports";
export const size = OG_SIZE;
export const contentType = "image/png";

/** The merch desk's card: the capsules and the plates, not a placeholder. */
export default function OpengraphImage() {
  return teamImage({
    name: "Merch & jersey lookbook",
    kicker: "Merch · colourway capsules",
    meta: ["4 capsules", "3 plates", "Vector at every size"],
  });
}
