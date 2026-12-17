/**
 * Web Worker entry point — runs collage generation and previews off the main thread.
 * Uses OffscreenCanvas to allow 2D drawing without a DOM.
 */
import { generateCollage, generatePreview } from "./collage-generator";
import type { CollageConfig, ImageBlock, LoadedImage } from "./config";
import type { FaceDetection } from "./face-detection";
import type { AnyCanvas } from "./canvas-utils";

interface WorkerInput {
  kind?: "export" | "preview";
  requestId?: number;
  images: LoadedImage[];
  config: CollageConfig;
  facesByImageId?: Record<string, FaceDetection[]>;
}

self.onmessage = async (e: MessageEvent<WorkerInput>) => {
  const {
    kind = "export",
    requestId,
    images,
    config,
    facesByImageId,
  } = e.data ?? {};
  try {
    const report = (percent: number) => {
      self.postMessage({ type: "progress", requestId, percent });
    };

    let canvas: AnyCanvas;
    let blocks: ImageBlock[] | undefined;
    if (kind === "preview") {
      const result = await generatePreview(
        images,
        config,
        report,
        facesByImageId,
      );
      canvas = result.canvas;
      blocks = result.blocks;
    } else {
      canvas = await generateCollage(images, config, report, facesByImageId);
    }

    // Transfer the rendered canvas as an ImageBitmap to avoid serialization cost.
    const bitmap = await createImageBitmap(canvas);

    const workerScope = self as unknown as {
      postMessage: (
        message: unknown,
        transfer: { transfer: Transferable[] },
      ) => void;
    };
    workerScope.postMessage(
      {
        type: kind === "preview" ? "preview-done" : "done",
        requestId,
        imageBitmap: bitmap,
        blocks,
      },
      { transfer: [bitmap] },
    );
  } catch (err) {
    self.postMessage({
      type: "error",
      requestId,
      message: err instanceof Error ? err.message : String(err),
    });
  } finally {
    // The main thread keeps its own bitmaps; these are structured clones that
    // are only needed for the duration of this render. Release them promptly.
    for (const img of images ?? []) {
      try {
        img.bitmap.close();
      } catch {
        // Already closed or not closable.
      }
    }
  }
};
