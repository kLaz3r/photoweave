/**
 * Main collage generation — runs in a Web Worker for non-blocking rendering.
 * Uses a shared pipeline for preview and full-resolution export so both use
 * the same layout, face-cropping, border-trimming, and overlay logic.
 */
import type { CollageConfig, ImageBlock, LoadedImage } from "./config";
import type { FaceDetection } from "./face-detection";
import { applyFaceMargin, mergeFaceDetections } from "./face-detection";
import { colorHasAlpha, parseColorRGBA } from "./color-utils";
import { masonryPack } from "./layouts/masonry";
import { gridPack } from "./layouts/grid";
import { scatteredPack } from "./layouts/scattered";
import { centeredPack } from "./layouts/centered";
import { spiralPack } from "./layouts/spiral";
import { smartResize, trimBorders } from "./image-processing";
import { drawImageWithShadow, drawImageSimple } from "./shadow";
import { smartFaceCrop } from "./face-crop";
import { renderTextOverlays } from "./text-overlay";
import { createCanvas, get2dContext } from "./canvas-utils";
import type { AnyCanvas } from "./canvas-utils";
import { effectiveDimensions, spacingToPixels } from "./dimensions";

// Dynamic import for face detection so workers don't pull in MediaPipe.
let _detectFaces:
  | ((canvas: HTMLCanvasElement | OffscreenCanvas) => Promise<FaceDetection[]>)
  | null = null;

async function loadFaceDetection() {
  if (_detectFaces) return;
  if (typeof document === "undefined") return;
  const fd = await import("./face-detection");
  _detectFaces = fd.detectFaces;
}

/** Raw face detections in original image coordinates, keyed by image id. */
const rawFaceCache = new Map<string, FaceDetection[]>();

/** Convert canvas dimensions for preview (max 500px on longest edge). */
function previewDimensions(w: number, h: number): { w: number; h: number } {
  const maxDim = 500;
  if (w <= maxDim && h <= maxDim) return { w, h };
  if (w > h) return { w: maxDim, h: Math.round((h / w) * maxDim) };
  return { w: Math.round((w / h) * maxDim), h: maxDim };
}

function packLayout(
  canvasW: number,
  canvasH: number,
  spacing: number,
  layoutStyle: CollageConfig["layoutStyle"],
  imageDims: { width: number; height: number; aspect: number }[],
): ImageBlock[] {
  switch (layoutStyle) {
    case "masonry":
      return masonryPack(canvasW, canvasH, spacing, imageDims);
    case "grid":
      return gridPack(canvasW, canvasH, spacing, imageDims);
    case "scattered":
      return scatteredPack(canvasW, canvasH, spacing, imageDims);
    case "centered":
      return centeredPack(canvasW, canvasH, spacing, imageDims);
    case "spiral":
      return spiralPack(canvasW, canvasH, spacing, imageDims);
  }
}

function needsFaces(config: CollageConfig): boolean {
  return config.faceAwareCropping || config.debugFaces;
}

/**
 * Detect faces on the main thread (downscaled for speed) and cache the result
 * in original image coordinates. Throws if the detector cannot be loaded.
 */
async function detectRawFaces(img: LoadedImage): Promise<FaceDetection[]> {
  if (typeof document === "undefined") return [];

  const cached = rawFaceCache.get(img.id);
  if (cached) return cached;

  await loadFaceDetection();
  if (!_detectFaces) return [];

  const MAX_DETECTION = 1600;
  const maxSrc = Math.max(img.width, img.height);
  const scale = maxSrc > MAX_DETECTION ? MAX_DETECTION / maxSrc : 1;

  const faceCanvas = createCanvas(
    img.width * scale,
    img.height * scale,
  );
  const faceCtx = get2dContext(faceCanvas);
  faceCtx.drawImage(img.bitmap, 0, 0, faceCanvas.width, faceCanvas.height);

  let faces = await _detectFaces(faceCanvas);
  if (scale < 1) {
    faces = faces.map((f) => ({
      ...f,
      x1: f.x1 / scale,
      y1: f.y1 / scale,
      x2: f.x2 / scale,
      y2: f.y2 / scale,
    }));
  }

  rawFaceCache.set(img.id, faces);
  return faces;
}

/**
 * Get raw face detections for an image: prefer precomputed faces passed from
 * the main thread, then the main-thread cache, then detect on demand when a
 * DOM is available. Failures degrade gracefully to no faces.
 */
let lastFaceWarning: string | null = null;

async function getRawFaces(
  img: LoadedImage,
  knownFaces?: Record<string, FaceDetection[]>,
): Promise<FaceDetection[]> {
  if (knownFaces && img.id in knownFaces) {
    return knownFaces[img.id] ?? [];
  }
  try {
    return await detectRawFaces(img);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message !== lastFaceWarning) {
      lastFaceWarning = message;
      console.warn("Face detection failed:", err);
    }
    return [];
  }
}

/**
 * Pre-detect faces on the main thread so worker exports can use face-aware
 * cropping (MediaPipe cannot run inside the worker).
 */
export async function prepareFaces(
  images: LoadedImage[],
  config: CollageConfig,
): Promise<Record<string, FaceDetection[]>> {
  const result: Record<string, FaceDetection[]> = {};
  if (!needsFaces(config) || typeof document === "undefined") return result;

  for (const img of images) {
    result[img.id] = await getRawFaces(img);
  }
  return result;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

async function prerenderImage(
  img: LoadedImage,
  block: ImageBlock,
  config: CollageConfig,
  knownFaces?: Record<string, FaceDetection[]>,
): Promise<ImageBitmap> {
  // Pre-trim borders if requested, otherwise read directly from the bitmap.
  let srcCanvas: AnyCanvas;
  let trimLeft = 0;
  let trimTop = 0;

  if (config.pretrimBorders) {
    const raw = createCanvas(img.width, img.height);
    const rctx = get2dContext(raw);
    rctx.drawImage(img.bitmap, 0, 0);
    const bounds = trimBorders(raw);
    trimLeft = bounds.left;
    trimTop = bounds.top;
    const newW = Math.max(1, bounds.right - bounds.left);
    const newH = Math.max(1, bounds.bottom - bounds.top);
    if (newW === img.width && newH === img.height) {
      srcCanvas = raw;
    } else {
      const trimmed = createCanvas(newW, newH);
      const tctx = get2dContext(trimmed);
      tctx.drawImage(raw, bounds.left, bounds.top, newW, newH, 0, 0, newW, newH);
      srcCanvas = trimmed;
    }
  } else {
    srcCanvas = img.bitmap as unknown as AnyCanvas;
  }

  // Face detection/cropping (coordinates mapped into srcCanvas space).
  let faces: FaceDetection[] = [];
  if (needsFaces(config)) {
    const rawFaces = await getRawFaces(img, knownFaces);
    const mapped = rawFaces
      .map((f) => ({
        ...f,
        x1: clamp(f.x1 - trimLeft, 0, srcCanvas.width),
        y1: clamp(f.y1 - trimTop, 0, srcCanvas.height),
        x2: clamp(f.x2 - trimLeft, 0, srcCanvas.width),
        y2: clamp(f.y2 - trimTop, 0, srcCanvas.height),
      }))
      .filter((f) => f.x2 > f.x1 && f.y2 > f.y1);

    faces = mergeFaceDetections(mapped).map((f) => ({
      ...f,
      ...applyFaceMargin(
        f.x1,
        f.y1,
        f.x2,
        f.y2,
        srcCanvas.width,
        srcCanvas.height,
        config.faceMargin,
      ),
    }));
  }

  let blockCanvas: AnyCanvas;
  if (faces.length > 0 && config.faceAwareCropping) {
    blockCanvas =
      smartFaceCrop(srcCanvas, faces, block.width, block.height) ??
      smartResize(
        srcCanvas,
        block.width,
        block.height,
        config.maintainAspectRatio,
      );
  } else {
    blockCanvas = smartResize(
      srcCanvas,
      block.width,
      block.height,
      config.maintainAspectRatio,
    );
  }

  // Debug: draw face boxes + confidence labels.
  if (config.debugFaces && faces.length > 0) {
    const dbg = createCanvas(blockCanvas.width, blockCanvas.height);
    const dctx = get2dContext(dbg);
    dctx.drawImage(blockCanvas, 0, 0);
    dctx.strokeStyle = "lime";
    dctx.lineWidth = 2;
    const scaleX = blockCanvas.width / srcCanvas.width;
    const scaleY = blockCanvas.height / srcCanvas.height;

    for (const f of faces) {
      const sx1 = f.x1 * scaleX;
      const sy1 = f.y1 * scaleY;
      const sw = (f.x2 - f.x1) * scaleX;
      const sh = (f.y2 - f.y1) * scaleY;

      dctx.strokeRect(sx1, sy1, sw, sh);
      dctx.fillStyle = "lime";
      dctx.font = `${Math.max(10, Math.round(sh * 0.3))}px monospace`;
      dctx.fillText(`${Math.round(f.score * 100)}%`, sx1, sy1 - 4);
    }
    return await createImageBitmap(dbg);
  }

  return await createImageBitmap(blockCanvas);
}

/**
 * Render the collage onto an existing canvas (preview or full resolution).
 */
async function compositeOntoCanvas(
  canvas: AnyCanvas,
  images: LoadedImage[],
  config: CollageConfig,
  knownFaces?: Record<string, FaceDetection[]>,
  onProgress?: (pct: number) => void,
): Promise<AnyCanvas> {
  const ctx = get2dContext(canvas);

  // Background
  const rgba = parseColorRGBA(config.backgroundColor);
  const hasAlpha = colorHasAlpha(config.backgroundColor);
  if (rgba.a === 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  } else {
    if (rgba.a < 255 || hasAlpha) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    ctx.fillStyle = config.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Layout
  const imageDims = images.map((img) => ({
    width: img.width,
    height: img.height,
    aspect: img.width / img.height,
  }));

  const blocks = packLayout(
    canvas.width,
    canvas.height,
    config.spacing,
    config.layoutStyle,
    imageDims,
  );
  const spacingPx = spacingToPixels(canvas.width, canvas.height, config.spacing);

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!block) continue;
    const srcImg = images[block.imageIndex] ?? images[0];
    if (!srcImg) continue;

    onProgress?.(Math.round((i / Math.max(1, blocks.length)) * 90));

    const imgBitmap = await prerenderImage(srcImg, block, config, knownFaces);

    if (config.applyShadow) {
      drawImageWithShadow(
        ctx,
        imgBitmap,
        block.x,
        block.y,
        block.width,
        block.height,
        spacingPx,
      );
    } else {
      drawImageSimple(
        ctx,
        imgBitmap,
        block.x,
        block.y,
        block.width,
        block.height,
      );
    }

    imgBitmap.close();
    onProgress?.(Math.round(((i + 1) / Math.max(1, blocks.length)) * 100));
  }

  // Text overlays go on top of the photo blocks.
  renderTextOverlays(
    ctx,
    config.textOverlays,
    blocks,
    canvas.width,
    canvas.height,
    spacingPx * 2,
  );

  return canvas;
}

/**
 * Generate a full-resolution collage. Works in both main thread and Web Worker.
 * Returns OffscreenCanvas in a worker when available, HTMLCanvasElement otherwise.
 */
export async function generateCollage(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress?: (pct: number) => void,
  knownFaces?: Record<string, FaceDetection[]>,
): Promise<AnyCanvas> {
  const dims = effectiveDimensions(config);
  const canvas = createCanvas(
    Math.max(1, Math.min(20000, dims.w)),
    Math.max(1, Math.min(20000, dims.h)),
  );
  return compositeOntoCanvas(canvas, images, config, knownFaces, onProgress);
}

/**
 * Generate a low-res preview collage (max 500px on longest edge).
 * Always returns HTMLCanvasElement (runs on main thread).
 */
export async function generatePreview(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress?: (pct: number) => void,
): Promise<HTMLCanvasElement> {
  const dims = effectiveDimensions(config);
  const { w, h } = previewDimensions(dims.w, dims.h);

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.min(20000, w));
  canvas.height = Math.max(1, Math.min(20000, h));

  await compositeOntoCanvas(canvas, images, config, undefined, onProgress);
  return canvas;
}

/** Clear cached face detections (e.g. when all images are removed). */
export function clearFaceDetectionCache(): void {
  rawFaceCache.clear();
}
