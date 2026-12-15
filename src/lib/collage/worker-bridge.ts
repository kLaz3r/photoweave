/**
 * Main-thread bridge to the collage Web Worker.
 * Falls back to main-thread execution when OffscreenCanvas is unavailable.
 * Note: ImageBitmaps are copied (not transferred) to preserve them for preview.
 */
import type { CollageConfig, LoadedImage } from "./config";
import type { FaceDetection } from "./face-detection";
import { generateCollage, prepareFaces } from "./collage-generator";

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

/**
 * Generate a collage using a Web Worker when available.
 * Falls back to synchronous main-thread execution.
 */
async function generateOnMainThread(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress: ((pct: number) => void) | undefined,
  knownFaces: Record<string, FaceDetection[]>,
): Promise<ImageBitmap> {
  const canvas = await generateCollage(images, config, onProgress, knownFaces);
  return createImageBitmap(canvas);
}

export async function generateCollageWithWorker(
  images: LoadedImage[],
  config: CollageConfig,
  onProgress?: (pct: number) => void,
): Promise<ImageBitmap> {
  // MediaPipe can only run on the main thread, so detect faces up front and
  // hand the boxes to the worker (or use them directly in the fallback path).
  const knownFaces = await prepareFaces(images, config);

  // Check for OffscreenCanvas support
  if (typeof OffscreenCanvas === "undefined") {
    return generateOnMainThread(images, config, onProgress, knownFaces);
  }

  const worker = createWorker();
  if (!worker) {
    // Worker creation failed — fallback to main thread
    return generateOnMainThread(images, config, onProgress, knownFaces);
  }

  return new Promise((resolve, reject) => {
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
        onProgress?.(typeof percent === "number" ? percent : 0);
      } else if (type === "done" && imageBitmap) {
        resolve(imageBitmap);
        worker.terminate();
      } else if (type === "error") {
        reject(
          new Error(typeof message === "string" ? message : "Worker error"),
        );
        worker.terminate();
      }
    };

    worker.onerror = (err: ErrorEvent) => {
      reject(new Error(err.message || "Collage worker failed"));
      worker.terminate();
    };

    // Strip File objects before sending to worker (they aren't needed and waste memory)
    const transferImages = images.map(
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

    try {
      worker.postMessage({
        images: transferImages,
        config,
        facesByImageId: knownFaces,
      });
    } catch (err) {
      worker.terminate();
      reject(err instanceof Error ? err : new Error("Failed to start export"));
    }
  });
}

/**
 * Download a canvas as a file. Returns the encoded byte size.
 */
export async function downloadCanvas(
  canvas: HTMLCanvasElement,
  format: "jpeg" | "png",
  filename: string,
  jpegQuality = 0.9,
): Promise<number> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas toBlob failed"))),
      format === "png" ? "image/png" : "image/jpeg",
      format === "jpeg"
        ? Math.max(0.5, Math.min(1, jpegQuality))
        : undefined,
    );
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
  return blob.size;
}
