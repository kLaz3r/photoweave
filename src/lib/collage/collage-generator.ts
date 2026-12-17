/**
 * Main collage generation — runs in a Web Worker for non-blocking rendering.
 * Uses a shared pipeline for preview and full-resolution export so both use
 * the same layout, face-cropping, border-trimming, and overlay logic.
 */
import type { CollageConfig, ImageBlock, LoadedImage } from "./config";
import type { FaceDetection } from "./face-detection";
import { applyFaceMargin, mergeFaceDetections } from "./face-detection";
import {
  colorHasAlpha,
  isValidHexColor,
  parseColorRGBA,
} from "./color-utils";
import { packLayout } from "./layouts";
import { smartResize, trimBorders } from "./image-processing";
import { drawImageWithShadow, drawImageSimple } from "./shadow";
import { smartFaceCrop } from "./face-crop";
import { renderTextOverlays } from "./text-overlay";
import { createCanvas, get2dContext } from "./canvas-utils";
import type { AnyCanvas } from "./canvas-utils";
import { effectiveDimensions, spacingToPixels } from "./dimensions";
import {
  createRotatedSource,
  cropSource,
  getDisplayDimensions,
  getImageCrop,
  getImageRotation,
  transformFaceForRotation,
} from "./image-transforms";
import { findTemplate } from "./templates";
import type { TemplateDefinition } from "./templates";
import {
  computeSlotImageOrder,
  getHeaderHeight,
  getNormalizedGaps,
  resolveTemplateSlots,
} from "./template-layouts";
import { createSeededRandom, hashString } from "./random";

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
  onProgress?: (completed: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Record<string, FaceDetection[]>> {
  const result: Record<string, FaceDetection[]> = {};
  if (!needsFaces(config) || typeof document === "undefined") return result;

  for (let i = 0; i < images.length; i++) {
    if (signal?.aborted) {
      const error = new Error("Render cancelled");
      error.name = "AbortError";
      throw error;
    }
    const img = images[i]!;
    result[img.id] = await getRawFaces(img);
    onProgress?.(i + 1, images.length);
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
  const rotation = getImageRotation(img);
  const crop = getImageCrop(img);

  // Pipeline: rotate -> crop -> pre-trim borders. Track source offsets so
  // cached face boxes (stored in original bitmap coordinates) stay aligned.
  const rotated = createRotatedSource(img.bitmap, rotation);
  const cropped = cropSource(rotated.canvas, crop);
  let srcCanvas: AnyCanvas = cropped.canvas;
  let faceOffsetX = cropped.offsetX;
  let faceOffsetY = cropped.offsetY;

  if (config.pretrimBorders) {
    const bounds = trimBorders(srcCanvas);
    const newW = Math.max(1, bounds.right - bounds.left);
    const newH = Math.max(1, bounds.bottom - bounds.top);
    if (newW !== srcCanvas.width || newH !== srcCanvas.height) {
      const trimmed = createCanvas(newW, newH);
      const tctx = get2dContext(trimmed);
      tctx.drawImage(
        srcCanvas,
        bounds.left,
        bounds.top,
        newW,
        newH,
        0,
        0,
        newW,
        newH,
      );
      srcCanvas = trimmed;
      faceOffsetX += bounds.left;
      faceOffsetY += bounds.top;
    }
  }

  // Face detection/cropping (coordinates mapped into srcCanvas space).
  let faces: FaceDetection[] = [];
  if (needsFaces(config)) {
    const rawFaces = await getRawFaces(img, knownFaces);
    const mapped = rawFaces
      .map((f) => {
        const rotatedFace = transformFaceForRotation(
          f,
          rotation,
          img.width,
          img.height,
        );
        return {
          ...rotatedFace,
          x1: clamp(rotatedFace.x1 - faceOffsetX, 0, srcCanvas.width),
          y1: clamp(rotatedFace.y1 - faceOffsetY, 0, srcCanvas.height),
          x2: clamp(rotatedFace.x2 - faceOffsetX, 0, srcCanvas.width),
          y2: clamp(rotatedFace.y2 - faceOffsetY, 0, srcCanvas.height),
        };
      })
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

function roundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  ctx.beginPath();
  if (r <= 0.5) {
    ctx.rect(x, y, w, h);
    return;
  }
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function isDarkColor(hex: string): boolean {
  const { r, g, b, a } = parseColorRGBA(hex);
  if (a < 40) return false;
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

function drawBackgroundTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: CollageConfig,
): void {
  const texture = config.backgroundTexture;
  if (texture === "none") return;
  const dark = isDarkColor(config.backgroundColor);
  const ink = dark ? "rgba(255,255,255,0.075)" : "rgba(0,0,0,0.06)";
  const unit = Math.max(8, Math.round(Math.min(w, h) / 45));

  ctx.save();
  if (texture === "dots") {
    ctx.fillStyle = ink;
    const step = unit * 2;
    for (let y = step / 2; y < h; y += step) {
      const offset = (Math.round(y / step) % 2) * (step / 2);
      for (let x = step / 2 + offset; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, unit * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (texture === "grid") {
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1, unit * 0.04);
    const step = unit * 2;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  } else {
    // Paper: subtle speckles + fine fibres.
    const rng = createSeededRandom(
      hashString(`${config.backgroundColor}:${Math.round(w)}x${Math.round(h)}`),
    );
    const count = Math.min(1400, Math.max(150, Math.round((w * h) / 2400)));
    ctx.fillStyle = ink;
    for (let i = 0; i < count; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = unit * (0.2 + rng() * 0.7);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((rng() - 0.5) * 0.7);
      ctx.fillRect(0, 0, len, Math.max(1, unit * 0.045));
      ctx.restore();
    }
    ctx.fillStyle = dark
      ? "rgba(255,255,255,0.035)"
      : "rgba(0,0,0,0.025)";
    for (let i = 0; i < count / 3; i++) {
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 0.5 + rng() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHeadline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  aspect: number,
  config: CollageConfig,
  template: TemplateDefinition,
): void {
  const headline = config.headline.trim();
  const subheadline = config.subheadline.trim();
  if (!template.features.headline || (!headline && !subheadline)) return;
  const headerNorm = getHeaderHeight(config, template, aspect);
  if (headerNorm <= 0) return;
  const gap = getNormalizedGaps(config.spacing, aspect);
  const marginX = gap.x * w;
  const bandTop = gap.y * h;
  const bandH = headerNorm * h;
  const maxWidth = Math.max(10, w - marginX * 2);
  const dark = isDarkColor(config.backgroundColor);
  const ink = dark ? "#FFFFFF" : "#1B1B1F";
  const muted = dark ? "rgba(255,255,255,0.72)" : "rgba(27,27,31,0.68)";

  const fitFont = (
    text: string,
    weight: string,
    family: string,
    maxSize: number,
  ): number => {
    let size = Math.max(8, Math.round(maxSize));
    ctx.font = `${weight} ${size}px ${family}`;
    const measured = ctx.measureText(text).width;
    if (measured > maxWidth && measured > 0) {
      size = Math.max(7, Math.floor(size * (maxWidth / measured)));
    }
    return size;
  };

  const serif = 'Georgia, "Times New Roman", serif';
  const sans = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (headline && subheadline) {
    const hSize = fitFont(headline, "700", serif, bandH * 0.42);
    const sSize = fitFont(subheadline, "500", sans, bandH * 0.22);
    ctx.fillStyle = ink;
    ctx.font = `700 ${hSize}px ${serif}`;
    ctx.fillText(headline, w / 2, bandTop + bandH * 0.38, maxWidth);
    ctx.fillStyle = muted;
    ctx.font = `500 ${sSize}px ${sans}`;
    ctx.fillText(subheadline, w / 2, bandTop + bandH * 0.76, maxWidth);
  } else {
    const text = headline || subheadline;
    const fontFamily = headline ? serif : sans;
    const weight = headline ? "700" : "500";
    const size = fitFont(text, weight, fontFamily, bandH * 0.5);
    ctx.fillStyle = headline ? ink : muted;
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    ctx.fillText(text, w / 2, bandTop + bandH / 2, maxWidth);
  }
  ctx.restore();
}

interface BlockMetrics {
  content: { x: number; y: number; w: number; h: number };
  framePx: number;
  bottomBand: number;
  radius: number;
}

function getBlockMetrics(
  block: ImageBlock,
  config: CollageConfig,
  template: TemplateDefinition,
): BlockMetrics {
  const style = block.style ?? "photo";
  const minDim = Math.max(1, Math.min(block.width, block.height));
  const factor = style === "polaroid" ? 0.18 : 0.12;
  let framePx = template.features.border
    ? Math.round(minDim * (config.borderWidth / 100) * factor)
    : 0;
  framePx = Math.max(0, Math.min(framePx, Math.floor(minDim * 0.28)));

  const radius =
    template.features.cornerRadius && style !== "film"
      ? Math.min(
          Math.min(block.width, block.height) / 2,
          minDim * (config.cornerRadius / 100) * 0.25,
        )
      : 0;

  if (style === "polaroid") {
    const frame = Math.max(3, framePx || Math.round(minDim * 0.03));
    const bottomBand = Math.round(frame * 2.6);
    return {
      content: {
        x: frame,
        y: frame,
        w: Math.max(1, block.width - frame * 2),
        h: Math.max(1, block.height - frame - bottomBand),
      },
      framePx: frame,
      bottomBand,
      radius,
    };
  }

  if (style === "film") {
    const frame = Math.max(1, framePx || Math.round(minDim * 0.035));
    return {
      content: {
        x: frame,
        y: frame,
        w: Math.max(1, block.width - frame * 2),
        h: Math.max(1, block.height - frame * 2),
      },
      framePx: frame,
      bottomBand: 0,
      radius: 0,
    };
  }

  return {
    content: {
      x: framePx,
      y: framePx,
      w: Math.max(1, block.width - framePx * 2),
      h: Math.max(1, block.height - framePx * 2),
    },
    framePx,
    bottomBand: 0,
    radius,
  };
}

function drawTemplateBlock(
  ctx: CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  block: ImageBlock,
  photo: LoadedImage,
  config: CollageConfig,
  template: TemplateDefinition,
  metrics: BlockMetrics,
): void {
  const style = block.style ?? "photo";
  const w = block.width;
  const h = block.height;
  const minDim = Math.max(1, Math.min(w, h));
  const frameColor = isValidHexColor(config.borderColor)
    ? config.borderColor
    : "#FFFFFF";
  const rotation = ((block.rotation ?? 0) * Math.PI) / 180;
  const cx = block.x + w / 2;
  const cy = block.y + h / 2;
  const radius = metrics.radius;
  const hasCard = style === "polaroid" || style === "film" || metrics.framePx > 0;
  const content = metrics.content;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.translate(-w / 2, -h / 2);

  // Drop shadow
  if (config.applyShadow) {
    const intensity = Math.max(0, Math.min(100, config.shadowIntensity)) / 100;
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${0.18 + 0.4 * intensity})`;
    ctx.shadowBlur = Math.max(2, minDim * (0.02 + 0.06 * intensity));
    ctx.shadowOffsetX = Math.max(1, minDim * 0.01);
    ctx.shadowOffsetY = Math.max(1, minDim * (0.014 + 0.018 * intensity));
    if (hasCard) {
      roundedPath(ctx, 0, 0, w, h, radius);
      ctx.fillStyle = style === "photo" ? frameColor : frameColor;
      ctx.fill();
    } else {
      roundedPath(ctx, 0, 0, w, h, radius);
      ctx.clip();
      ctx.drawImage(bitmap, content.x, content.y, content.w, content.h);
    }
    ctx.restore();
  }

  // Frame / card background
  if (hasCard) {
    roundedPath(ctx, 0, 0, w, h, radius);
    ctx.fillStyle = frameColor;
    ctx.fill();
  }

  // Image content
  ctx.save();
  const innerRadius =
    style === "film"
      ? 0
      : metrics.framePx > 0 && style !== "polaroid"
        ? Math.max(0, radius - metrics.framePx * 0.3)
        : style === "polaroid"
          ? Math.max(0, radius - metrics.framePx * 0.25)
          : radius;
  roundedPath(ctx, content.x, content.y, content.w, content.h, innerRadius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, content.x, content.y, content.w, content.h);
  ctx.restore();

  const darkFrame = isDarkColor(frameColor);

  // Polaroid caption below the photo
  if (style === "polaroid" && config.captionsEnabled) {
    const caption = (photo.caption ?? "").trim();
    if (caption) {
      const bandCenterY = content.y + content.h + metrics.bottomBand / 2;
      const fontSize = Math.max(
        7,
        Math.min(
          Math.round(metrics.bottomBand * 0.34),
          Math.round(content.h * 0.14),
        ),
      );
      let size = fontSize;
      const maxWidth = content.w * 0.92;
      const fontFamily = 'Georgia, "Times New Roman", serif';
      ctx.save();
      ctx.font = `500 ${size}px ${fontFamily}`;
      const measured = ctx.measureText(caption).width;
      if (measured > maxWidth && measured > 0) {
        size = Math.max(6, Math.floor(size * (maxWidth / measured)));
      }
      ctx.font = `500 ${size}px ${fontFamily}`;
      ctx.fillStyle = darkFrame ? "#F5F5F5" : "#222222";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(caption, w / 2, bandCenterY, maxWidth);
      ctx.restore();
    }
  }

  // Film contact sheet numbering
  if (
    style === "film" &&
    template.features.numbering &&
    config.showNumbers
  ) {
    const number = String(block.slotNumber ?? block.imageIndex + 1);
    const fontSize = Math.max(
      7,
      Math.round(Math.min(metrics.framePx * 0.75, content.h * 0.12)),
    );
    ctx.save();
    ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = darkFrame ? "rgba(255,255,255,0.85)" : "rgba(20,20,20,0.85)";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      number,
      w - Math.max(2, metrics.framePx * 0.25),
      h - Math.max(1, metrics.framePx * 0.12),
    );
    ctx.restore();
  }

  // Inline caption pill for non-polaroid templates that support captions
  if (
    style !== "polaroid" &&
    template.features.captions &&
    config.captionsEnabled
  ) {
    const caption = (photo.caption ?? "").trim();
    if (caption) {
      const fontSize = Math.max(7, Math.round(content.h * 0.075));
      const padX = fontSize * 0.6;
      const pillH = fontSize * 1.8;
      const maxWidth = content.w * 0.86;
      ctx.save();
      ctx.font = `500 ${fontSize}px system-ui, sans-serif`;
      const measured = Math.min(maxWidth, ctx.measureText(caption).width);
      const pillW = measured + padX * 2;
      const pillX = content.x + (content.w - pillW) / 2;
      const pillY = content.y + content.h - pillH - content.h * 0.03;
      roundedPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(caption, content.x + content.w / 2, pillY + pillH / 2, maxWidth);
      ctx.restore();
    }
  }

  // Scrapbook tape + stickers
  if (template.features.decorations && config.decorations) {
    const rng = createSeededRandom(
      hashString(`${photo.id}:${block.slotNumber ?? block.imageIndex}`),
    );
    ctx.save();
    // Tape strip across the top-left corner
    ctx.translate(w * (0.18 + rng() * 0.08), -h * 0.005);
    ctx.rotate(-0.45 + rng() * 0.2);
    ctx.fillStyle = "rgba(255, 226, 140, 0.72)";
    ctx.fillRect(-w * 0.12, 0, w * 0.24, Math.max(3, h * 0.075));
    ctx.restore();

    // Small circular sticker near bottom-right
    if ((block.slotNumber ?? block.imageIndex) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = ["#F59E0B", "#EC4899", "#14B8A6", "#8B5CF6"][
        (block.slotNumber ?? block.imageIndex) % 4
      ]!;
      ctx.beginPath();
      ctx.arc(
        w - Math.max(4, w * 0.05),
        h - Math.max(4, h * 0.06),
        Math.max(3, Math.min(w, h) * 0.035),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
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
): Promise<{ canvas: AnyCanvas; blocks: ImageBlock[] }> {
  const ctx = get2dContext(canvas);
  // Use the configured target aspect so preview and full-resolution export
  // resolve identical normalized template geometry.
  const targetDims = effectiveDimensions(config);
  const aspect = targetDims.w / Math.max(1, targetDims.h);

  // Background
  const rgba = parseColorRGBA(config.backgroundColor);
  const hasAlpha = colorHasAlpha(config.backgroundColor);
  if (config.transparentBackground || rgba.a === 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  } else {
    if (rgba.a < 255 || hasAlpha) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    ctx.fillStyle = config.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  drawBackgroundTexture(ctx, canvas.width, canvas.height, config);

  const template = findTemplate(config.templateId);
  let blocks: ImageBlock[];

  if (template) {
    const slots = resolveTemplateSlots(
      template,
      images.length,
      aspect,
      config,
    );
    const order = computeSlotImageOrder(
      images,
      slots.length,
      template,
      config,
    );
    blocks = slots.map((slot, index) => ({
      x: Math.round(slot.x * canvas.width),
      y: Math.round(slot.y * canvas.height),
      width: Math.max(1, Math.round(slot.width * canvas.width)),
      height: Math.max(1, Math.round(slot.height * canvas.height)),
      imageIndex: order[index] ?? index,
      rotation: slot.rotation,
      zIndex: slot.zIndex,
      style:
        slot.style ??
        (template.features.polaroid
          ? "polaroid"
          : template.features.film
            ? "film"
            : "photo"),
      captionSlot: slot.captionSlot,
      slotNumber: index + 1,
    }));
  } else {
    // Legacy fallback for unknown template ids.
    const imageDims = images.map((img) => getDisplayDimensions(img));
    blocks = packLayout(
      canvas.width,
      canvas.height,
      config.spacing,
      config.layoutStyle,
      imageDims,
    );
  }

  const spacingPx = spacingToPixels(canvas.width, canvas.height, config.spacing);

  if (template) {
    drawHeadline(ctx, canvas.width, canvas.height, aspect, config, template);
    const sorted = [...blocks].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
    for (let i = 0; i < sorted.length; i++) {
      const block = sorted[i]!;
      const srcImg = images[block.imageIndex] ?? images[0];
      if (!srcImg) continue;
      onProgress?.(Math.round((i / Math.max(1, sorted.length)) * 90));

      const metrics = getBlockMetrics(block, config, template);
      const renderBlock: ImageBlock = {
        ...block,
        width: metrics.content.w,
        height: metrics.content.h,
      };
      const imgBitmap = await prerenderImage(
        srcImg,
        renderBlock,
        config,
        knownFaces,
      );
      drawTemplateBlock(
        ctx,
        imgBitmap,
        block,
        srcImg,
        config,
        template,
        metrics,
      );
      imgBitmap.close();
      onProgress?.(
        Math.round(((i + 1) / Math.max(1, sorted.length)) * 100),
      );
    }
  } else {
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

  return { canvas, blocks };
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
  const result = await compositeOntoCanvas(
    canvas,
    images,
    config,
    knownFaces,
    onProgress,
  );
  return result.canvas;
}

export interface PreviewResult {
  canvas: AnyCanvas;
  blocks: ImageBlock[];
}

/**
 * Generate a low-res preview collage (max 500px on longest edge).
 * Works on both the main thread and inside a Web Worker.
 */
export async function generatePreview(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress?: (pct: number) => void,
  knownFaces?: Record<string, FaceDetection[]>,
): Promise<PreviewResult> {
  const dims = effectiveDimensions(config);
  const { w, h } = previewDimensions(dims.w, dims.h);

  const canvas = createCanvas(
    Math.max(1, Math.min(20000, w)),
    Math.max(1, Math.min(20000, h)),
  );

  const { blocks } = await compositeOntoCanvas(
    canvas,
    images,
    config,
    knownFaces,
    onProgress,
  );
  return { canvas, blocks };
}

/**
 * Clear cached face detections. Pass specific image ids to evict just those
 * entries, or omit to clear everything.
 */
export function clearFaceDetectionCache(ids?: Iterable<string>): void {
  if (!ids) {
    rawFaceCache.clear();
    return;
  }
  for (const id of ids) {
    rawFaceCache.delete(id);
  }
}
