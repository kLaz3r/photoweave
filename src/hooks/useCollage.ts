/**
 * Main orchestration hook for the collage maker.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CollageConfig,
  ExportResult,
  ImageBlock,
  ImageCrop,
  LoadedImage,
} from "~/lib/collage/config";
import { DEFAULT_COLLAGE_CONFIG } from "~/lib/collage/config";
import { formatFileSize } from "~/lib/collage/export-options";
import {
  clearFaceDetectionCache,
  generatePreview,
} from "~/lib/collage/collage-generator";
import {
  clampCrop,
  normalizeRotation,
} from "~/lib/collage/image-transforms";
import {
  generateCollageWithWorker,
  downloadCanvas,
} from "~/lib/collage/worker-bridge";
import {
  calculateOptimalGrid,
  type GridInfo,
} from "~/lib/collage/layouts/grid";
import {
  effectiveDimensions,
  isExportSizeTooLarge,
} from "~/lib/collage/dimensions";
import { colorHasAlpha } from "~/lib/collage/color-utils";
import toast from "react-hot-toast";
import { useUndoRedo } from "~/hooks/useUndoRedo";

interface CollageState {
  images: LoadedImage[];
  config: CollageConfig;
}

let imageIdCounter = 0;

function createImageId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${imageIdCounter++}`;
}

export function useCollage() {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [config, setConfig] = useState<CollageConfig>(DEFAULT_COLLAGE_CONFIG);
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(
    null,
  );
  const [previewBlocks, setPreviewBlocks] = useState<ImageBlock[]>([]);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastExport, setLastExport] = useState<ExportResult | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewTokenRef = useRef(0);

  // Every decoded bitmap is tracked so it can be released on unmount, while
  // undo/redo snapshots safely keep using live bitmaps.
  const trackedBitmapsRef = useRef<Set<ImageBitmap>>(new Set());

  const stateRef = useRef<CollageState>({
    images: [],
    config: DEFAULT_COLLAGE_CONFIG,
  });

  useEffect(() => {
    const tracked = trackedBitmapsRef.current;
    const tokenRef = previewTokenRef;
    const timerRef = previewTimerRef;
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      tokenRef.current++;
      for (const bitmap of tracked) {
        try {
          bitmap.close();
        } catch {
          // Bitmap was already closed elsewhere.
        }
      }
      tracked.clear();
      clearFaceDetectionCache();
    };
  }, []);

  const {
    canUndo,
    canRedo,
    pushConfigChange,
    pushAction,
    undo,
    redo,
  } = useUndoRedo<CollageState>({
    maxHistory: 50,
    debounceMs: 500,
  });

  const restoreState = useCallback(
    (state: CollageState) => {
      stateRef.current = state;
      setImages(state.images);
      setConfig(state.config);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    const current = stateRef.current;
    const restored = undo(current);
    if (restored) {
      restoreState(restored);
    }
  }, [undo, restoreState]);

  const handleRedo = useCallback(() => {
    const current = stateRef.current;
    const restored = redo(current);
    if (restored) {
      restoreState(restored);
    }
  }, [redo, restoreState]);

  // Sync stateRef whenever images or config change
  useEffect(() => {
    stateRef.current = { images, config };
  }, [images, config]);

  // Derive grid optimization info
  const [gridInfo, setGridInfo] = useState<GridInfo | null>(null);

  // Debounced preview generation (300ms)
  useEffect(() => {
    const token = ++previewTokenRef.current;

    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }

    if (images.length < 2) {
      setPreviewCanvas(null);
      setPreviewBlocks([]);
      setIsPreviewLoading(false);
      return;
    }

    previewTimerRef.current = setTimeout(() => {
      previewTimerRef.current = null;
      setIsPreviewLoading(true);
      void (async () => {
        try {
          const { canvas, blocks } = await generatePreview(images, config);
          if (token !== previewTokenRef.current) return;
          setPreviewCanvas(canvas);
          setPreviewBlocks(blocks);
        } catch (err) {
          if (token !== previewTokenRef.current) return;
          console.error("Preview failed:", err);
          toast.error(
            "Failed to generate preview. Try adjusting your settings.",
          );
        } finally {
          if (token === previewTokenRef.current) {
            setIsPreviewLoading(false);
          }
        }
      })();
    }, 300);

    return () => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
    };
  }, [images, config, previewNonce]);

  // Update grid info when relevant params change
  useEffect(() => {
    if (config.layoutStyle !== "grid" || images.length < 2) {
      setGridInfo(null);
      return;
    }
    const { w, h } = effectiveDimensions(config);
    setGridInfo(
      calculateOptimalGrid(images.length, w, h, config.spacing),
    );
  }, [images.length, config]);

  const loadFiles = useCallback(async (files: File[]): Promise<LoadedImage[]> => {
    const results = await Promise.allSettled(
      files.map(async (file): Promise<LoadedImage> => {
        const bitmap = await createImageBitmap(file);
        const width = bitmap.width;
        const height = bitmap.height;
        if (width === 0 || height === 0) {
          bitmap.close();
          throw new Error(`Image has zero dimensions: ${file.name}`);
        }
        return {
          id: createImageId(),
          bitmap,
          width,
          height,
          aspect: width / height,
          file,
        };
      }),
    );

    const loaded: LoadedImage[] = [];
    let failed = 0;
    for (const result of results) {
      if (result.status === "fulfilled") {
        loaded.push(result.value);
        trackedBitmapsRef.current.add(result.value.bitmap);
      } else {
        failed++;
        console.error("Failed to decode image:", result.reason);
      }
    }

    if (failed > 0) {
      toast.error(
        failed === 1
          ? "One file could not be read as an image and was skipped."
          : `${failed} files could not be read as images and were skipped.`,
      );
    }

    return loaded;
  }, []);

  const addImages = useCallback(
    async (files: File[]) => {
      const loaded = await loadFiles(files);
      if (loaded.length === 0) return;
      pushAction(stateRef.current);
      setImages((prev) => [...prev, ...loaded]);
    },
    [loadFiles, pushAction],
  );

  const replaceImages = useCallback(
    async (files: File[]) => {
      const loaded = await loadFiles(files);
      if (loaded.length === 0) return;
      pushAction(stateRef.current);
      setImages(loaded);
    },
    [loadFiles, pushAction],
  );

  const removeImage = useCallback(
    (index: number) => {
      if (index < 0 || index >= stateRef.current.images.length) return;
      pushAction(stateRef.current);
      setImages((prev) => prev.filter((_, i) => i !== index));
    },
    [pushAction],
  );

  /** Remove the last `count` images as a single undoable action. */
  const removeImagesFromEnd = useCallback(
    (count: number) => {
      if (count <= 0 || stateRef.current.images.length === 0) return;
      pushAction(stateRef.current);
      setImages((prev) => prev.slice(0, Math.max(0, prev.length - count)));
    },
    [pushAction],
  );

  const reorderImages = useCallback(
    (from: number, to: number) => {
      pushAction(stateRef.current);
      setImages((prev) => {
        const arr = [...prev];
        const [moved] = arr.splice(from, 1);
        if (moved !== undefined) arr.splice(to, 0, moved);
        return arr;
      });
    },
    [pushAction],
  );

  /** Swap the photos at two layout positions (drag-and-drop in preview). */
  const swapImages = useCallback(
    (from: number, to: number) => {
      if (from === to) return;
      if (
        from < 0 ||
        to < 0 ||
        from >= stateRef.current.images.length ||
        to >= stateRef.current.images.length
      ) {
        return;
      }
      pushAction(stateRef.current);
      setImages((prev) => {
        if (from >= prev.length || to >= prev.length) return prev;
        const arr = [...prev];
        const fromImg = arr[from];
        const toImg = arr[to];
        if (!fromImg || !toImg) return prev;
        arr[from] = toImg;
        arr[to] = fromImg;
        return arr;
      });
    },
    [pushAction],
  );

  const rotateImage = useCallback(
    (imageId: string, delta: number) => {
      if (!stateRef.current.images.some((img) => img.id === imageId)) return;
      pushAction(stateRef.current);
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageId
            ? {
                ...img,
                rotation: normalizeRotation((img.rotation ?? 0) + delta),
              }
            : img,
        ),
      );
    },
    [pushAction],
  );

  const setImageCrop = useCallback(
    (imageId: string, crop: ImageCrop) => {
      if (!stateRef.current.images.some((img) => img.id === imageId)) return;
      pushAction(stateRef.current);
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageId ? { ...img, crop: clampCrop(crop) } : img,
        ),
      );
    },
    [pushAction],
  );

  const setImageCaption = useCallback(
    (imageId: string, caption: string) => {
      if (!stateRef.current.images.some((img) => img.id === imageId)) return;
      pushAction(stateRef.current);
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageId ? { ...img, caption } : img,
        ),
      );
    },
    [pushAction],
  );

  const shuffleImages = useCallback(() => {
    pushAction(stateRef.current);
    setImages((prev) => {
      const arr = [...prev];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i]!;
        arr[i] = arr[j]!;
        arr[j] = tmp;
      }
      return arr;
    });
  }, [pushAction]);

  const sortImagesChronologically = useCallback(() => {
    pushAction(stateRef.current);
    setImages((prev) =>
      [...prev].sort((a, b) => b.file.lastModified - a.file.lastModified),
    );
  }, [pushAction]);

  const clearImages = useCallback(() => {
    if (stateRef.current.images.length === 0) return;
    pushAction(stateRef.current);
    setImages([]);
  }, [pushAction]);

  const setConfigWithHistory = useCallback(
    (next: CollageConfig) => {
      pushConfigChange(stateRef.current);
      setConfig(next);
    },
    [pushConfigChange],
  );

  const refreshPreview = useCallback(() => {
    setPreviewNonce((n) => n + 1);
  }, []);

  // Full-resolution export using Worker
  const exportCollage = useCallback(
    async (outputFormat?: "jpeg" | "png") => {
      if (images.length < 2) return;

      if (isExportSizeTooLarge(config)) {
        const { w, h } = effectiveDimensions(config);
        const megapixels = ((w * h) / 1_000_000).toFixed(1);
        toast.error(
          `Export size ${w} × ${h}px (${megapixels} MP) is too large for the browser canvas. Lower the DPI, use a smaller size, or switch to pixel mode.`,
        );
        return;
      }

      setIsGenerating(true);
      setProgress(0);
      setLastExport(null);

      let bitmap: ImageBitmap | null = null;
      try {
        // Use worker for full-res generation
        bitmap = await generateCollageWithWorker(
          images,
          config,
          setProgress,
        );

        // Render to canvas for download
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Could not create export canvas");

        const fmt = outputFormat ?? config.outputFormat;

        // JPEG has no alpha channel; flatten transparent backgrounds onto white.
        if (
          fmt === "jpeg" &&
          (config.transparentBackground ||
            colorHasAlpha(config.backgroundColor))
        ) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        bitmap = null;

        const ext = fmt === "png" ? ".png" : ".jpg";
        const filename = `photoweave-collage${ext}`;

        const bytes = await downloadCanvas(
          canvas,
          fmt,
          filename,
          config.exportQuality / 100,
        );
        const result: ExportResult = {
          filename,
          width: canvas.width,
          height: canvas.height,
          bytes,
          format: fmt,
        };
        setLastExport(result);
        toast.success(
          `Exported ${filename} · ${canvas.width} × ${canvas.height} px · ${formatFileSize(bytes)}`,
        );
      } catch (err) {
        console.error("Export failed:", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Export failed. Please try again.",
        );
      } finally {
        bitmap?.close();
        setIsGenerating(false);
      }
    },
    [images, config],
  );

  return {
    images,
    config,
    setConfig: setConfigWithHistory,
    previewCanvas,
    previewBlocks,
    isPreviewLoading,
    isGenerating,
    progress,
    lastExport,
    gridInfo,
    addImages,
    replaceImages,
    removeImage,
    removeImagesFromEnd,
    reorderImages,
    swapImages,
    rotateImage,
    setImageCrop,
    setImageCaption,
    shuffleImages,
    sortImagesChronologically,
    clearImages,
    exportCollage,
    refreshPreview,
    undo: handleUndo,
    redo: handleRedo,
    canUndo,
    canRedo,
  };
}
