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
  ImageRotation,
  LoadedImage,
  OutputFormat,
} from "~/lib/collage/config";
import { DEFAULT_COLLAGE_CONFIG } from "~/lib/collage/config";
import {
  extensionForFormat,
  formatFileSize,
  sanitizeExportFilename,
} from "~/lib/collage/export-options";
import {
  clearFaceDetectionCache,
} from "~/lib/collage/collage-generator";
import {
  clampCrop,
  normalizeRotation,
} from "~/lib/collage/image-transforms";
import {
  computeScaledDimensions,
  createThumbnailBlob,
  getMaxSourceDimension,
  isHeicFile,
} from "~/lib/collage/upload-utils";
import { createCanvas, get2dContext } from "~/lib/collage/canvas-utils";
import {
  generateCollageWithWorker,
  generatePreviewWithWorker,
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
import {
  downloadProjectJson,
  loadProjectFromDb,
  normalizeConfig,
  projectFromJson,
  projectToJson,
  saveProjectToDb,
  type CollageProject,
} from "~/lib/collage/project-store";
import toast from "react-hot-toast";
import { useUndoRedo } from "~/hooks/useUndoRedo";

interface CollageState {
  images: LoadedImage[];
  config: CollageConfig;
}

interface LoadImageMetadata {
  rotation?: ImageRotation;
  crop?: ImageCrop;
  caption?: string;
}

let imageIdCounter = 0;

function createImageId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${imageIdCounter++}`;
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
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
  const [uploadProgress, setUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewTokenRef = useRef(0);
  const previewAbortRef = useRef<AbortController | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const isGeneratingRef = useRef(false);

  // Every decoded bitmap is tracked (keyed by image id) so it can be released
  // once no current state or undo/redo snapshot references it anymore.
  const trackedBitmapsRef = useRef<Map<string, ImageBitmap>>(new Map());
  const mountedRef = useRef(true);

  const stateRef = useRef<CollageState>({
    images: [],
    config: DEFAULT_COLLAGE_CONFIG,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const tracked = trackedBitmapsRef.current;
    const tokenRef = previewTokenRef;
    const timerRef = previewTimerRef;
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      tokenRef.current++;
      previewAbortRef.current?.abort();
      exportAbortRef.current?.abort();
      for (const bitmap of tracked.values()) {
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
    historyVersion,
    pushConfigChange,
    pushAction,
    undo,
    redo,
    getSnapshots,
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

  // Close bitmaps that are no longer referenced by current state or history
  // snapshots (including those evicted by maxHistory) and evict their faces.
  useEffect(() => {
    const liveIds = new Set<string>();
    for (const img of stateRef.current.images) liveIds.add(img.id);
    for (const img of images) liveIds.add(img.id);
    for (const snapshot of getSnapshots()) {
      for (const img of snapshot.images) liveIds.add(img.id);
    }
    const removedIds: string[] = [];
    for (const [id, bitmap] of trackedBitmapsRef.current) {
      if (liveIds.has(id)) continue;
      try {
        bitmap.close();
      } catch {
        // Already closed.
      }
      trackedBitmapsRef.current.delete(id);
      removedIds.push(id);
    }
    if (removedIds.length > 0) {
      clearFaceDetectionCache(removedIds);
    }
  }, [images, historyVersion, getSnapshots]);

  // Derive grid optimization info
  const [gridInfo, setGridInfo] = useState<GridInfo | null>(null);

  // Debounced preview generation (300ms), rendered off the main thread when
  // OffscreenCanvas/workers are available.
  useEffect(() => {
    const token = ++previewTokenRef.current;

    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;

    if (images.length < 2) {
      setPreviewCanvas(null);
      setPreviewBlocks([]);
      setIsPreviewLoading(false);
      return;
    }

    previewTimerRef.current = setTimeout(() => {
      previewTimerRef.current = null;
      const controller = new AbortController();
      previewAbortRef.current = controller;
      setIsPreviewLoading(true);
      void (async () => {
        try {
          const { bitmap, blocks } = await generatePreviewWithWorker(
            images,
            config,
            controller.signal,
          );
          if (token !== previewTokenRef.current || controller.signal.aborted) {
            bitmap.close();
            return;
          }
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            bitmap.close();
            throw new Error("Could not create preview canvas");
          }
          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();
          if (token !== previewTokenRef.current) return;
          setPreviewCanvas(canvas);
          setPreviewBlocks(blocks);
        } catch (err) {
          if (controller.signal.aborted || isAbortError(err)) return;
          if (token !== previewTokenRef.current) return;
          console.error("Preview failed:", err);
          toast.error(
            "Failed to generate preview. Try adjusting your settings.",
          );
        } finally {
          if (previewAbortRef.current === controller) {
            previewAbortRef.current = null;
          }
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
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
    };
  }, [images, config]);

  // Update grid info when relevant params change
  useEffect(() => {
    if (config.layoutStyle !== "grid" || images.length < 2) {
      setGridInfo(null);
      return;
    }
    const { w, h } = effectiveDimensions(config);
    setGridInfo(calculateOptimalGrid(images.length, w, h, config.spacing));
  }, [images.length, config]);

  const loadFiles = useCallback(
    async (
      files: File[],
      metadata?: Array<LoadImageMetadata | undefined>,
    ): Promise<LoadedImage[]> => {
      if (files.length === 0) return [];

      const totalAfter = stateRef.current.images.length + files.length;
      const maxSourceDim = getMaxSourceDimension(totalAfter);
      const results = new Array<LoadedImage | null>(files.length).fill(null);
      let completed = 0;
      let failedHeic = 0;
      let failedOther = 0;
      let nextIndex = 0;

      setUploadProgress({ completed: 0, total: files.length });

      const processFile = async (
        file: File,
        index: number,
      ): Promise<LoadedImage> => {
        let decoded = await createImageBitmap(file);
        try {
          const dims = computeScaledDimensions(
            decoded.width,
            decoded.height,
            maxSourceDim,
          );

          if (dims.scaled) {
            const canvas = createCanvas(dims.width, dims.height);
            const ctx = get2dContext(canvas);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(decoded, 0, 0, dims.width, dims.height);
            const scaledBitmap = await createImageBitmap(canvas);
            decoded.close();
            decoded = scaledBitmap;
          }

          const width = decoded.width;
          const height = decoded.height;
          if (width === 0 || height === 0) {
            throw new Error(`Image has zero dimensions: ${file.name}`);
          }

          const thumbnailBlob = await createThumbnailBlob(decoded);
          if (!mountedRef.current) {
            decoded.close();
            throw new Error("Component unmounted while loading images");
          }
          const id = createImageId();
          trackedBitmapsRef.current.set(id, decoded);
          const meta = metadata?.[index];

          return {
            id,
            bitmap: decoded,
            width,
            height,
            aspect: width / height,
            file,
            thumbnailBlob,
            ...(meta?.rotation !== undefined
              ? { rotation: normalizeRotation(meta.rotation) }
              : {}),
            ...(meta?.crop ? { crop: clampCrop(meta.crop) } : {}),
            ...(meta?.caption ? { caption: meta.caption } : {}),
          };
        } catch (err) {
          try {
            decoded.close();
          } catch {
            // Already closed.
          }
          throw err;
        }
      };

      const worker = async () => {
        while (mountedRef.current) {
          const index = nextIndex++;
          if (index >= files.length) break;
          const file = files[index]!;
          try {
            results[index] = await processFile(file, index);
          } catch (err) {
            if (isHeicFile(file)) {
              failedHeic++;
            } else {
              failedOther++;
            }
            if (mountedRef.current) {
              console.error("Failed to decode image:", file.name, err);
            }
          }
          completed++;
          if (mountedRef.current) {
            setUploadProgress({ completed, total: files.length });
          }
        }
      };

      try {
        const concurrency = Math.min(2, files.length);
        await Promise.all(
          Array.from({ length: concurrency }, () => worker()),
        );
      } finally {
        if (mountedRef.current) setUploadProgress(null);
      }

      const loaded = results.filter(
        (item): item is LoadedImage => item !== null,
      );

      if (!mountedRef.current) {
        for (const item of loaded) {
          try {
            item.bitmap.close();
          } catch {
            // Already closed.
          }
          trackedBitmapsRef.current.delete(item.id);
        }
        return [];
      }

      if (failedHeic > 0 && failedOther === 0) {
        toast.error(
          `${
            failedHeic === 1
              ? "1 HEIC/HEIF photo could not be decoded by this browser and was"
              : `${failedHeic} HEIC/HEIF photos could not be decoded by this browser and were`
          } skipped. Convert them to JPG/PNG or set iPhone Camera to “Most Compatible” and try again.`,
        );
      } else if (failedHeic + failedOther > 0) {
        const total = failedHeic + failedOther;
        const base =
          total === 1
            ? "1 file could not be read as an image"
            : `${total} files could not be read as images`;
        const heicNote =
          failedHeic > 0
            ? ` (${failedHeic} HEIC/HEIF — convert to JPG if needed)`
            : "";
        toast.error(
          `${base} and ${total === 1 ? "was" : "were"} skipped${heicNote}.`,
        );
      }

      return loaded;
    },
    [],
  );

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

  /** Build a portable snapshot of the current collage and photos. */
  const buildProject = useCallback((): CollageProject => {
    const current = stateRef.current;
    return {
      version: 1,
      savedAt: Date.now(),
      config: current.config,
      images: current.images.map((img) => ({
        id: img.id,
        name: img.file.name,
        type: img.file.type,
        lastModified: img.file.lastModified,
        blob: img.file,
        rotation: img.rotation,
        crop: img.crop,
        caption: img.caption,
      })),
    };
  }, []);

  const hydrateProject = useCallback(
    async (project: CollageProject) => {
      const files = project.images.map((image) => {
        const type = image.type || "application/octet-stream";
        return new File([image.blob], image.name, {
          type,
          lastModified: image.lastModified,
        });
      });
      const metadata = project.images.map((image) => ({
        rotation: image.rotation,
        crop: image.crop,
        caption: image.caption,
      }));
      const loaded = await loadFiles(files, metadata);
      if (loaded.length === 0) {
        throw new Error("None of the project photos could be loaded.");
      }
      const nextConfig = normalizeConfig(project.config);
      let heroImageId: string | null = null;
      if (nextConfig.heroImageId) {
        const index = project.images.findIndex(
          (image) => image.id === nextConfig.heroImageId,
        );
        if (index >= 0) {
          heroImageId = loaded[index]?.id ?? null;
        }
      }
      nextConfig.heroImageId = heroImageId;
      pushAction(stateRef.current);
      setImages(loaded);
      setConfig(nextConfig);
    },
    [loadFiles, pushAction],
  );

  const saveProject = useCallback(async () => {
    if (stateRef.current.images.length === 0) {
      toast.error("Add some photos before saving a project.");
      return;
    }
    try {
      await saveProjectToDb(buildProject());
      toast.success("Project saved locally in this browser.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the project.",
      );
    }
  }, [buildProject]);

  const openSavedProject = useCallback(async () => {
    try {
      const project = await loadProjectFromDb();
      if (!project) {
        toast.error("No saved project found on this device.");
        return;
      }
      await hydrateProject(project);
      toast.success(
        `Opened saved project (${project.images.length} ${
          project.images.length === 1 ? "photo" : "photos"
        }).`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not open saved project.",
      );
    }
  }, [hydrateProject]);

  const exportProjectFile = useCallback(async () => {
    if (stateRef.current.images.length === 0) {
      toast.error("Add some photos before exporting a project file.");
      return;
    }
    try {
      const project = buildProject();
      const json = await projectToJson(project);
      const base = sanitizeExportFilename(project.config.exportFilename);
      downloadProjectJson(`${base}-project.json`, json);
      toast.success("Project file downloaded.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not export the project file.",
      );
    }
  }, [buildProject]);

  const importProjectFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const project = await projectFromJson(text);
        await hydrateProject(project);
        toast.success(
          `Imported project (${project.images.length} ${
            project.images.length === 1 ? "photo" : "photos"
          }).`,
        );
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not import the project file.",
        );
      }
    },
    [hydrateProject],
  );

  const cancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  // Full-resolution export using Worker
  const exportCollage = useCallback(
    async (outputFormat?: OutputFormat) => {
      if (images.length < 2) return;
      if (isGeneratingRef.current) return;

      if (isExportSizeTooLarge(config)) {
        const { w, h } = effectiveDimensions(config);
        const megapixels = ((w * h) / 1_000_000).toFixed(1);
        toast.error(
          `Export size ${w} × ${h}px (${megapixels} MP) is too large for the browser canvas. Lower the DPI, use a smaller size, or switch to pixel mode.`,
        );
        return;
      }

      isGeneratingRef.current = true;
      setIsGenerating(true);
      setProgress(0);
      setLastExport(null);
      const controller = new AbortController();
      exportAbortRef.current = controller;

      let bitmap: ImageBitmap | null = null;
      try {
        // Use worker for full-res generation
        bitmap = await generateCollageWithWorker(
          images,
          config,
          (pct) => {
            if (mountedRef.current) setProgress(pct);
          },
          { signal: controller.signal },
        );
        if (controller.signal.aborted) {
          bitmap.close();
          bitmap = null;
          const abortErr = new Error("Export cancelled");
          abortErr.name = "AbortError";
          throw abortErr;
        }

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

        const base = sanitizeExportFilename(config.exportFilename);
        const filename = `${base}${extensionForFormat(fmt)}`;

        const { bytes, blob } = await downloadCanvas(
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
          blob,
        };
        setLastExport(result);
        toast.success(
          `Exported ${filename} · ${canvas.width} × ${canvas.height} px · ${formatFileSize(bytes)}`,
        );
      } catch (err) {
        if (isAbortError(err)) {
          toast("Export cancelled");
          return;
        }
        console.error("Export failed:", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Export failed. Please try again.",
        );
      } finally {
        bitmap?.close();
        if (exportAbortRef.current === controller) {
          exportAbortRef.current = null;
        }
        isGeneratingRef.current = false;
        if (mountedRef.current) setIsGenerating(false);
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
    uploadProgress,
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
    cancelExport,
    saveProject,
    openSavedProject,
    exportProjectFile,
    importProjectFile,
    undo: handleUndo,
    redo: handleRedo,
    canUndo,
    canRedo,
  };
}
