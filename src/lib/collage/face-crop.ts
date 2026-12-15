/**
 * Face-aware smart crop: uses the largest crop rectangle with the target
 * aspect ratio that fits in the source image, shifted so detected faces are
 * centered as much as bounds allow. Works in pixels on both canvas types.
 */
import { createCanvas, get2dContext } from "./canvas-utils";
import type { AnyCanvas } from "./canvas-utils";

export interface FaceDetection {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  score: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface FaceCropRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Compute the source-pixel crop rectangle for a target aspect ratio, shifted
 * to center the detected faces while staying inside the source bounds.
 */
export function computeFaceCropRect(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  faces: FaceDetection[],
): FaceCropRect | null {
  if (!faces.length || srcW <= 0 || srcH <= 0) return null;

  const targetAspect =
    Math.max(1, Math.round(targetW)) / Math.max(1, Math.round(targetH));

  // Largest crop window with the target aspect ratio that fits in the source.
  let cropW = srcW;
  let cropH = srcH;
  if (srcW / srcH > targetAspect) {
    cropW = srcH * targetAspect;
  } else {
    cropH = srcW / targetAspect;
  }

  // Focal point: center of the single face, or of the bounding box of all faces.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const face of faces) {
    if (face.x1 < minX) minX = face.x1;
    if (face.y1 < minY) minY = face.y1;
    if (face.x2 > maxX) maxX = face.x2;
    if (face.y2 > maxY) maxY = face.y2;
  }
  const focusX = (minX + maxX) / 2;
  const focusY = (minY + maxY) / 2;

  return {
    left: clamp(focusX - cropW / 2, 0, Math.max(0, srcW - cropW)),
    top: clamp(focusY - cropH / 2, 0, Math.max(0, srcH - cropH)),
    width: cropW,
    height: cropH,
  };
}

export function smartFaceCrop(
  source: AnyCanvas | ImageBitmap,
  faces: FaceDetection[],
  targetW: number,
  targetH: number,
): OffscreenCanvas | HTMLCanvasElement | null {
  const rect = computeFaceCropRect(
    source.width,
    source.height,
    targetW,
    targetH,
    faces,
  );
  if (!rect) return null;

  const outW = Math.max(1, Math.round(targetW));
  const outH = Math.max(1, Math.round(targetH));
  const result = createCanvas(outW, outH);
  const ctx = get2dContext(result);

  ctx.drawImage(
    source,
    rect.left,
    rect.top,
    rect.width,
    rect.height,
    0,
    0,
    outW,
    outH,
  );

  return result as OffscreenCanvas | HTMLCanvasElement;
}
