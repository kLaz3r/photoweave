/**
 * Main-thread bridge to the collage Web Worker.
 * Falls back to main-thread execution when OffscreenCanvas is unavailable.
 * Note: ImageBitmaps are copied (not transferred) to preserve them for preview.
 */
import type {
  CollageConfig,
  ImageBlock,
  LoadedImage,
  OutputFormat,
} from "./config";
import type { FaceDetection } from "./face-detection";
import {
  generateCollage,
  generatePreview,
  prepareFaces,
} from "./collage-generator";

const PREPARE_PROGRESS_SHARE = 15;

function abortError(): Error {
  const error = new Error("Render cancelled");
  error.name = "AbortError";
  return error;
}

/** Load and return a new Worker instance. */
function createWorker(): Worker | null {
  try {
    return new Worker(new URL("./collage-worker.ts", import.meta.url), {
      type: "module",
    });
  } catch {
    return null;
  }
}

/** Strip File objects/thumbnails before sending to worker. */
function toWorkerImages(images: LoadedImage[]) {
  return images.map(
    ({ id, bitmap, width, height, aspect, rotation, crop, caption }) => ({
      id,
      bitmap,
      width,
      height,
      aspect,
      rotation,
      crop,
      caption,
    }),
  );
}

function needsFaces(config: CollageConfig): boolean {
  return config.faceAwareCropping || config.debugFaces;
}

/**
 * Generate a collage using a Web Worker when available.
 * Falls back to synchronous main-thread execution.
 */
async function generateOnMainThread(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress: ((pct: number) => void) | undefined,
  knownFaces: Record<string, FaceDetection[]>,
  signal?: AbortSignal,
): Promise<ImageBitmap> {
  if (signal?.aborted) throw abortError();
  const canvas = await generateCollage(images, config, onProgress, knownFaces);
  if (signal?.aborted) throw abortError();
  return createImageBitmap(canvas);
}

export interface GenerateCollageOptions {
  signal?: AbortSignal;
}

export async function generateCollageWithWorker(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress?: (pct: number) => void,
  options: GenerateCollageOptions = {},
): Promise<ImageBitmap> {
  const { signal } = options;

  const withFaces = needsFaces(config);
  // MediaPipe can only run on the main thread, so detect faces up front and
  // hand the boxes to the worker (or use them directly in the fallback path).
  const knownFaces = await prepareFaces(
    images,
    config,
    (completed, total) => {
      if (withFaces && total > 0) {
        onProgress?.(
          Math.round((completed / total) * PREPARE_PROGRESS_SHARE),
        );
      }
    },
    signal,
  );
  if (signal?.aborted) throw abortError();

  const mapProgress = (pct: number) =>
    withFaces
      ? Math.round(
          PREPARE_PROGRESS_SHARE +
            (pct / 100) * (100 - PREPARE_PROGRESS_SHARE),
        )
      : pct;

  // Check for OffscreenCanvas support
  if (typeof OffscreenCanvas === "undefined") {
    return generateOnMainThread(
      images,
      config,
      onProgress ? (p) => onProgress(mapProgress(p)) : undefined,
      knownFaces,
      signal,
    );
  }

  const worker = createWorker();
  if (!worker) {
    // Worker creation failed — fallback to main thread
    return generateOnMainThread(
      images,
      config,
      onProgress ? (p) => onProgress(mapProgress(p)) : undefined,
      knownFaces,
      signal,
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      signal?.removeEventListener("abort", onAbort);
    };
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      worker.terminate();
      fn();
    };
    const onAbort = () => {
      finish(() => reject(abortError()));
    };
    signal?.addEventListener("abort", onAbort, { once: true });

    worker.onmessage = (
      e: MessageEvent<{
        type?: string;
        percent?: number;
        imageBitmap?: ImageBitmap;
        message?: string;
      }>,
    ) => {
      const { type, percent, imageBitmap, message } = e.data ?? {};
      if (type === "progress") {
        onProgress?.(mapProgress(typeof percent === "number" ? percent : 0));
      } else if (type === "done" && imageBitmap) {
        finish(() => resolve(imageBitmap));
      } else if (type === "error") {
        finish(() =>
          reject(
            new Error(typeof message === "string" ? message : "Worker error"),
          ),
        );
      }
    };

    worker.onerror = (err: ErrorEvent) => {
      finish(() => reject(new Error(err.message || "Collage worker failed")));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }

    try {
      worker.postMessage({
        kind: "export",
        images: toWorkerImages(images),
        config,
        facesByImageId: knownFaces,
      });
    } catch (err) {
      finish(() =>
        reject(err instanceof Error ? err : new Error("Failed to start export")),
      );
    }
  });
}

export interface PreviewBitmapResult {
  bitmap: ImageBitmap;
  blocks: ImageBlock[];
}

interface PendingPreview {
  resolve: (result: PreviewBitmapResult) => void;
  reject: (error: Error) => void;
  cleanup: () => void;
}

let previewWorker: Worker | null = null;
let previewRequestId = 1;
const pendingPreviews = new Map<number, PendingPreview>();

function resetPreviewWorker(): void {
  previewWorker?.terminate();
  previewWorker = null;
  for (const pending of pendingPreviews.values()) {
    pending.cleanup();
    pending.reject(new Error("Preview worker failed"));
  }
  pendingPreviews.clear();
}

function getPreviewWorker(): Worker | null {
  if (previewWorker) return previewWorker;
  const worker = createWorker();
  if (!worker) return null;

  worker.onmessage = (
    e: MessageEvent<{
      type?: string;
      requestId?: number;
      imageBitmap?: ImageBitmap;
      blocks?: ImageBlock[];
      message?: string;
    }>,
  ) => {
    const { type, requestId, imageBitmap, blocks, message } = e.data ?? {};
    if (typeof requestId !== "number") {
      imageBitmap?.close();
      return;
    }
    const pending = pendingPreviews.get(requestId);
    if (!pending) {
      // Request was cancelled while the worker was still rendering.
      imageBitmap?.close();
      return;
    }
    if (type === "preview-done" && imageBitmap) {
      pendingPreviews.delete(requestId);
      pending.cleanup();
      pending.resolve({ bitmap: imageBitmap, blocks: blocks ?? [] });
    } else if (type === "error") {
      pendingPreviews.delete(requestId);
      pending.cleanup();
      pending.reject(new Error(message ?? "Preview worker error"));
    }
  };
  worker.onerror = (err: ErrorEvent) => {
    const message = err.message || "Preview worker failed";
    resetPreviewWorker();
    // Pending requests were rejected in resetPreviewWorker with a generic
    // message; acceptable since the fallback path handles subsequent renders.
    console.warn(message);
  };

  previewWorker = worker;
  return worker;
}

async function generatePreviewOnMainThread(
  images: LoadedImage[],
  config: CollageConfig,
  knownFaces: Record<string, FaceDetection[]>,
): Promise<PreviewBitmapResult> {
  const { canvas, blocks } = await generatePreview(
    images,
    config,
    undefined,
    knownFaces,
  );
  return { bitmap: await createImageBitmap(canvas), blocks };
}

/**
 * Render a low-resolution preview off the main thread using a reusable worker.
 * Falls back to main-thread rendering when workers/OffscreenCanvas are missing.
 */
export async function generatePreviewWithWorker(
  images: LoadedImage[],
  config: CollageConfig,
  signal?: AbortSignal,
): Promise<PreviewBitmapResult> {
  const knownFaces = await prepareFaces(images, config, undefined, signal);
  if (signal?.aborted) throw abortError();

  const useFallback =
    typeof OffscreenCanvas === "undefined" ||
    typeof Worker === "undefined" ||
    !getPreviewWorker();
  if (useFallback) {
    const result = await generatePreviewOnMainThread(
      images,
      config,
      knownFaces,
    );
    if (signal?.aborted) {
      result.bitmap.close();
      throw abortError();
    }
    return result;
  }

  const worker = previewWorker;
  if (!worker) {
    return generatePreviewOnMainThread(images, config, knownFaces);
  }

  return new Promise((resolve, reject) => {
    const requestId = previewRequestId++;
    const onAbort = () => {
      const pending = pendingPreviews.get(requestId);
      if (!pending) return;
      pendingPreviews.delete(requestId);
      pending.cleanup();
      pending.reject(abortError());
    };
    const cleanup = () => {
      signal?.removeEventListener("abort", onAbort);
    };
    pendingPreviews.set(requestId, { resolve, reject, cleanup });
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    try {
      worker.postMessage({
        kind: "preview",
        requestId,
        images: toWorkerImages(images),
        config,
        facesByImageId: knownFaces,
      });
    } catch (err) {
      const pending = pendingPreviews.get(requestId);
      if (pending) {
        pendingPreviews.delete(requestId);
        pending.cleanup();
        pending.reject(
          err instanceof Error ? err : new Error("Failed to start preview"),
        );
      }
    }
  });
}

/**
 * Download a canvas as a file. Returns the encoded blob and byte size.
 */
export async function downloadCanvas(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  filename: string,
  quality = 0.9,
): Promise<{ bytes: number; blob: Blob }> {
  const mimeType =
    format === "png"
      ? "image/png"
      : format === "webp"
        ? "image/webp"
        : "image/jpeg";
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas toBlob failed"))),
      mimeType,
      format === "png" ? undefined : Math.max(0.5, Math.min(1, quality)),
    );
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Give browsers extra time to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { bytes: blob.size, blob };
}
