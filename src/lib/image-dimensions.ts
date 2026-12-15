export interface ImageDimensions {
  width: number;
  height: number;
}

// The editorial pubmats are authored at this native poster size. Keeping the
// dimensions with the asset registry lets next/image serve responsive variants
// without changing the poster's complete, uncropped composition.
const LOCAL_IMAGE_DIMENSIONS: Record<string, ImageDimensions> = {
  "/images/ugreen-pop-mart-hacipupu.jpg": { width: 1500, height: 1700 },
  "/images/falcons-academy-mct-sea-knockouts.jpg": { width: 1500, height: 1700 },
  "/images/vct-2027-riot-confirms-new-partner.jpg": { width: 1500, height: 1700 },
  "/images/worlds-2026-road-to-the-summoners-cup.jpg": { width: 1500, height: 1700 },
  "/images/sibol-mlbb-asian-games.png": { width: 1500, height: 1700 },
  "/images/mpl-ph-s18-playoffs.png": { width: 1500, height: 1700 },
  "/images/pokemon-champions-meta-report.png": { width: 1500, height: 1700 },
  "/images/sibol-naraka-asian-games.png": { width: 1500, height: 1700 },
  "/images/aurora-gaming-ph-mpl-s18.png": { width: 1500, height: 1700 },
  "/images/black-clover-crunchyroll-fall-2026.png": { width: 1500, height: 1700 },
  "/images/mdl-graduates-mpl-ph-s18.png": { width: 1500, height: 1700 },
  "/images/sss-class-revival-hunter.png": { width: 1500, height: 1700 },
};

export function imageDimensions(
  src: string,
  width?: number,
  height?: number,
): ImageDimensions | undefined {
  if (Number.isFinite(width) && width && Number.isFinite(height) && height) {
    return { width, height };
  }

  let pathname = src.split(/[?#]/, 1)[0];
  if (/^https?:\/\//i.test(pathname)) {
    try {
      pathname = new URL(pathname).pathname;
    } catch {
      return undefined;
    }
  }

  return LOCAL_IMAGE_DIMENSIONS[pathname];
}
