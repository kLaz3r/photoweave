import type {
  ImageCrop,
  ImageRotation,
  LoadedImage,
} from "./config";
import type { FaceDetection } from "./face-detection";
import { createCanvas, get2dContext } from "./canvas-utils";
import type { AnyCanvas } from "./canvas-utils";

export const DEFAULT_IMAGE_CROP: ImageCrop = {
  zoom: 1,
  centerX: 0.5,
  centerY: 0.5,
};

export function normalizeRotation(value: number): ImageRotation {
  const normalized = ((Math.round(value / 90) * 90) % 360 + 360) % 360;
  return normalized as ImageRotation;
}

export function getImageRotation(
  img: Pick<LoadedImage, "rotation">,
): ImageRotation {
  return normalizeRotation(img.rotation ?? 0);
}

export function clampCrop(crop: ImageCrop): ImageCrop {
  const zoom = Math.min(4, Math.max(1, Number.isFinite(crop.zoom) ? crop.zoom : 1));
  const half = 0.5 / zoom;
  const clampCenter = (value: number) =>
    Math.min(1 - half, Math.max(half, Number.isFinite(value) ? value : 0.5));
  return {
    zoom,
    centerX: clampCenter(crop.centerX),
    centerY: clampCenter(crop.centerY),
  };
}

export function getImageCrop(img: Pick<LoadedImage, "crop">): ImageCrop {
  return clampCrop(img.crop ?? DEFAULT_IMAGE_CROP);
}

export function isDefaultCrop(crop: ImageCrop): boolean {
  const clamped = clampCrop(crop);
  return (
    clamped.zoom <= 1.0001 &&
    Math.abs(clamped.centerX - 0.5) < 0.001 &&
    Math.abs(clamped.centerY - 0.5) < 0.001
  );
}

/** Display dimensions for layout packing (rotation-aware, crop keeps aspect). */
export function getDisplayDimensions(img: {
  width: number;
  height: number;
  rotation?: ImageRotation;
}): { width: number; height: number; aspect: number } {
  const rotation = normalizeRotation(img.rotation ?? 0);
  const swap = rotation === 90 || rotation === 270;
  const width = swap ? img.height : img.width;
  const height = swap ? img.width : img.height;
  return { width, height, aspect: width / height };
}

/**
 * Return a canvas with the image rotated clockwise by 0/90/180/270 degrees.
 * For rotation 0 the original bitmap is returned (no copy).
 */
export function createRotatedSource(
  bitmap: ImageBitmap,
  rotation: ImageRotation,
): { canvas: AnyCanvas; width: number; height: number; rotated: boolean } {
  const w = bitmap.width;
  const h = bitmap.height;

  if (rotation === 0) {
    return {
      canvas: bitmap as unknown as AnyCanvas,
      width: w,
      height: h,
      rotated: false,
    };
  }

  const swap = rotation === 90 || rotation === 270;
  const outW = swap ? h : w;
  const outH = swap ? w : h;
  const canvas = createCanvas(outW, outH);
  const ctx = get2dContext(canvas);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(bitmap, -w / 2, -h / 2);
  return { canvas, width: outW, height: outH, rotated: true };
}

export interface CroppedSource {
  canvas: AnyCanvas;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  cropped: boolean;
}

/** Apply a normalized zoom/pan crop to a rotated source canvas. */
export function cropSource(source: AnyCanvas, crop: ImageCrop): CroppedSource {
  const normalized = clampCrop(crop);
  if (isDefaultCrop(normalized)) {
    return {
      canvas: source,
      width: source.width,
      height: source.height,
      offsetX: 0,
      offsetY: 0,
      cropped: false,
    };
  }

  const srcW = source.width;
  const srcH = source.height;
  const cropW = srcW / normalized.zoom;
  const cropH = srcH / normalized.zoom;
  const left = (normalized.centerX - 0.5 / normalized.zoom) * srcW;
  const top = (normalized.centerY - 0.5 / normalized.zoom) * srcH;
  const outW = Math.max(1, Math.round(cropW));
  const outH = Math.max(1, Math.round(cropH));

  const canvas = createCanvas(outW, outH);
  const ctx = get2dContext(canvas);
  ctx.drawImage(source, left, top, cropW, cropH, 0, 0, outW, outH);

  return {
    canvas,
    width: outW,
    height: outH,
    offsetX: left,
    offsetY: top,
    cropped: true,
  };
}

/** Map a face box from original image coordinates into rotated coordinates. */
export function transformFaceForRotation(
  face: FaceDetection,
  rotation: ImageRotation,
  srcW: number,
  srcH: number,
): FaceDetection {
  let { x1, y1, x2, y2 } = face;
  switch (rotation) {
    case 90: {
      const nx1 = srcH - y2;
      const nx2 = srcH - y1;
      const ny1 = x1;
      const ny2 = x2;
      x1 = nx1;
      x2 = nx2;
      y1 = ny1;
      y2 = ny2;
      break;
    }
    case 180: {
      const nx1 = srcW - x2;
      const nx2 = srcW - x1;
      const ny1 = srcH - y2;
      const ny2 = srcH - y1;
      x1 = nx1;
      x2 = nx2;
      y1 = ny1;
      y2 = ny2;
      break;
    }
    case 270: {
      const nx1 = y1;
      const nx2 = y2;
      const ny1 = srcW - x2;
      const ny2 = srcW - x1;
      x1 = nx1;
      x2 = nx2;
      y1 = ny1;
      y2 = ny2;
      break;
    }
    case 0:
      break;
  }
  return { ...face, x1, y1, x2, y2 };
}

/** Draw a rotated + cropped preview of an image into a target canvas. */
export function drawImageCropPreview(
  target: HTMLCanvasElement,
  img: LoadedImage,
  crop: ImageCrop,
): void {
  const rotation = getImageRotation(img);
  const rotated = createRotatedSource(img.bitmap, rotation);
  const normalized = clampCrop(crop);
  const srcW = rotated.width;
  const srcH = rotated.height;
  const cropW = srcW / normalized.zoom;
  const cropH = srcH / normalized.zoom;
  const left = (normalized.centerX - 0.5 / normalized.zoom) * srcW;
  const top = (normalized.centerY - 0.5 / normalized.zoom) * srcH;

  const maxDim = 560;
  const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
  target.width = Math.max(1, Math.round(cropW * scale));
  target.height = Math.max(1, Math.round(cropH * scale));

  const ctx = get2dContext(target);
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(
    rotated.canvas,
    left,
    top,
    cropW,
    cropH,
    0,
    0,
    target.width,
    target.height,
  );
}
