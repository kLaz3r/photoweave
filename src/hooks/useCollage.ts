/**
 * Main orchestration hook for the collage maker.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CollageConfig,
  ImageCrop,
  LoadedImage,
} from "~/lib/collage/config";
import { DEFAULT_COLLAGE_CONFIG } from "~/lib/collage/config";
import { sanitizeExportFilename } from "~/lib/collage/export-options";
import { clearFaceDetectionCache } from "~/lib/collage/collage-generator";
import { clampCrop, normalizeRotation } from "~/lib/collage/image-transforms";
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
import { usePreviewRenderer } from "~/hooks/usePreviewRenderer";
import { useCollageExport } from "~/hooks/useCollageExport";
import {
  useImageLoader,
  type LoadImageMetadata,
} from "~/hooks/useImageLoader";

interface CollageState {
  images: LoadedImage[];
  config: CollageConfig;
}

export function useCollage() {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [config, setConfig] = useState<CollageConfig>(DEFAULT_COLLAGE_CONFIG);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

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
    return () => {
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

  const currentImageCount = useCallback(
    () => stateRef.current.images.length,
    [],
  );

  const { loadFiles, uploadProgress } = useImageLoader({
    trackedBitmapsRef,
    mountedRef,
    currentImageCount,
  });

  const { previewCanvas, previewBlocks, isPreviewLoading, gridInfo } =
    usePreviewRenderer(images, config);

  const {
    isGenerating,
    progress,
    lastExport,
    exportCollage,
    cancelExport,
  } = useCollageExport(images, config);

  const markDirty = useCallback(() => {
    if (mountedRef.current) setHasUnsavedChanges(true);
  }, []);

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
      markDirty();
    }
  }, [undo, restoreState, markDirty]);

  const handleRedo = useCallback(() => {
    const current = stateRef.current;
    const restored = redo(current);
    if (restored) {
      restoreState(restored);
      markDirty();
    }
  }, [redo, restoreState, markDirty]);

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

  const addImages = useCallback(
    async (files: File[]) => {
      const loaded = await loadFiles(files);
      if (loaded.length === 0) return;
      pushAction(stateRef.current);
      setImages((prev) => [...prev, ...loaded]);
      markDirty();
    },
    [loadFiles, pushAction, markDirty],
  );

  const replaceImages = useCallback(
    async (files: File[]) => {
      const loaded = await loadFiles(files);
      if (loaded.length === 0) return;
      pushAction(stateRef.current);
      setImages(loaded);
      markDirty();
    },
    [loadFiles, pushAction, markDirty],
  );

  const removeImage = useCallback(
    (index: number) => {
      if (index < 0 || index >= stateRef.current.images.length) return;
      pushAction(stateRef.current);
      setImages((prev) => prev.filter((_, i) => i !== index));
      markDirty();
    },
    [pushAction, markDirty],
  );

  /** Remove the last `count` images as a single undoable action. */
  const removeImagesFromEnd = useCallback(
    (count: number) => {
      if (count <= 0 || stateRef.current.images.length === 0) return;
      pushAction(stateRef.current);
      setImages((prev) => prev.slice(0, Math.max(0, prev.length - count)));
      markDirty();
    },
    [pushAction, markDirty],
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
      markDirty();
    },
    [pushAction, markDirty],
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
      markDirty();
    },
    [pushAction, markDirty],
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
      markDirty();
    },
    [pushAction, markDirty],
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
      markDirty();
    },
    [pushAction, markDirty],
  );

  const setImageCaption = useCallback(
    (imageId: string, caption: string) => {
      if (!stateRef.current.images.some((img) => img.id === imageId)) return;
      pushAction(stateRef.current);
      setImages((prev) =>
        prev.map((img) => (img.id === imageId ? { ...img, caption } : img)),
      );
      markDirty();
    },
    [pushAction, markDirty],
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
    markDirty();
  }, [pushAction, markDirty]);

  const sortImagesChronologically = useCallback(() => {
    pushAction(stateRef.current);
    setImages((prev) =>
      [...prev].sort((a, b) => b.file.lastModified - a.file.lastModified),
    );
    markDirty();
  }, [pushAction, markDirty]);

  const clearImages = useCallback(() => {
    if (stateRef.current.images.length === 0) return;
    pushAction(stateRef.current);
    setImages([]);
    markDirty();
  }, [pushAction, markDirty]);

  const setConfigWithHistory = useCallback(
    (next: CollageConfig) => {
      pushConfigChange(stateRef.current);
      setConfig(next);
      markDirty();
    },
    [pushConfigChange, markDirty],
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
      const metadata: LoadImageMetadata[] = project.images.map((image) => ({
        ...(image.rotation !== undefined ? { rotation: image.rotation } : {}),
        ...(image.crop !== undefined ? { crop: image.crop } : {}),
        ...(image.caption !== undefined ? { caption: image.caption } : {}),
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
      if (mountedRef.current) setHasUnsavedChanges(false);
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
      if (mountedRef.current) setHasUnsavedChanges(false);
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
      if (mountedRef.current) setHasUnsavedChanges(false);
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
    hasUnsavedChanges,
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
