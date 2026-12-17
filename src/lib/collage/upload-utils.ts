import { createCanvas, get2dContext } from "./canvas-utils";

const HEIC_EXTENSION_RE = /\.(heic|heif)$/i;
const HEIC_MIME_TYPES = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

/**
 * Detect HEIC/HEIF uploads so we can explain browser decoding limits instead
 * of showing a generic "could not read image" error.
 */
export function isHeicFile(file: {
  name: string;
  type?: string;
}): boolean {
  if (file.type && HEIC_MIME_TYPES.has(file.type.toLowerCase())) return true;
  return HEIC_EXTENSION_RE.test(file.name);
}

/**
 * Choose a working-source resolution cap based on how many photos the project
 * will hold. Each photo occupies roughly one slot of the final collage, so
 * large batches do not need full camera resolution for every image.
 */
export function getMaxSourceDimension(totalImages: number): number {
  if (totalImages > 80) return 1100;
  if (totalImages > 40) return 1280;
  if (totalImages > 20) return 1400;
  if (totalImages > 10) return 1800;
  if (totalImages > 4) return 2200;
  return 3000;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number; scaled: boolean } {
  const longest = Math.max(width, height);
  if (longest <= maxDimension || longest <= 0) {
    return { width, height, scaled: false };
  }
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scaled: true,
  };
}

/** Create a small WebP thumbnail blob for fast, low-memory UI previews. */
export async function createThumbnailBlob(
  bitmap: ImageBitmap,
  maxDimension = 320,
  quality = 0.82,
): Promise<Blob | null> {
  const dims = computeScaledDimensions(bitmap.width, bitmap.height, maxDimension);
  const canvas = createCanvas(dims.width, dims.height);
  const ctx = get2dContext(canvas);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, dims.width, dims.height);

  try {
    if ("convertToBlob" in canvas && typeof canvas.convertToBlob === "function") {
      return await canvas.convertToBlob({ type: "image/webp", quality });
    }
    const htmlCanvas = canvas as HTMLCanvasElement;
    if (typeof htmlCanvas.toBlob === "function") {
      return await new Promise<Blob | null>((resolve) => {
        htmlCanvas.toBlob((blob) => resolve(blob), "image/webp", quality);
      });
    }
    return null;
  } catch {
    return null;
  }
}
