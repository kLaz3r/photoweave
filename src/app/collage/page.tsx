"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CollageConfig } from "~/lib/collage/config";
import { useCollage } from "~/hooks/useCollage";
import { useFaceDetector } from "~/hooks/useFaceDetector";
import { CollageCanvas } from "~/components/collage/CollageCanvas";
import {
  EditorStepper,
  type EditorStep,
} from "~/components/collage/EditorStepper";
import { UploadStep } from "~/components/collage/UploadStep";
import { LayoutStep } from "~/components/collage/LayoutStep";
import { CustomizeStep } from "~/components/collage/CustomizeStep";
import { ExportStep } from "~/components/collage/ExportStep";

export default function CollagePage() {
  const [step, setStep] = useState<EditorStep>(1);

  const {
    images,
    config,
    setConfig,
    previewCanvas,
    isPreviewLoading,
    isGenerating,
    progress,
    gridInfo,
    addImages,
    replaceImages,
    removeImage,
    removeImagesFromEnd,
    clearImages,
    shuffleImages,
    sortImagesChronologically,
    exportCollage,
    refreshPreview,
    undo,
    redo,
    canUndo,
    canRedo,
    reorderImages,
  } = useCollage();

  const {
    isLoading: faceLoading,
    isReady: faceReady,
    isError: faceError,
    error: faceErrorMsg,
    ensureLoaded,
  } = useFaceDetector();

  const updateConfig = useCallback(
    (patch: Partial<CollageConfig>) => {
      setConfig({ ...config, ...patch });
    },
    [config, setConfig],
  );

  const addPhotosInputRef = useRef<HTMLInputElement>(null);

  const handleAddPhotos = useCallback(() => {
    addPhotosInputRef.current?.click();
  }, []);

  const handleRemoveN = useCallback(
    (count: number) => {
      removeImagesFromEnd(count);
    },
    [removeImagesFromEnd],
  );

  // Reuse object URLs across reorders; only create/revoke for added/removed images.
  const thumbUrlCacheRef = useRef(new Map<string, string>());

  const thumbnails = useMemo(() => {
    return images.map((img) => {
      let previewUrl = thumbUrlCacheRef.current.get(img.id);
      if (!previewUrl) {
        previewUrl = URL.createObjectURL(img.file);
        thumbUrlCacheRef.current.set(img.id, previewUrl);
      }
      return {
        id: img.id,
        previewUrl,
        size: img.file.size,
      };
    });
  }, [images]);

  useEffect(() => {
    const ids = new Set(images.map((img) => img.id));
    for (const [id, url] of thumbUrlCacheRef.current) {
      if (!ids.has(id)) {
        URL.revokeObjectURL(url);
        thumbUrlCacheRef.current.delete(id);
      }
    }
  }, [images]);

  useEffect(() => {
    const cache = thumbUrlCacheRef.current;
    return () => {
      for (const url of cache.values()) URL.revokeObjectURL(url);
      cache.clear();
    };
  }, []);

  const handleFiles = useCallback(
    (files: File[]) => void addImages(files),
    [addImages],
  );

  const handleReplaceFiles = useCallback(
    (files: File[]) => void replaceImages(files),
    [replaceImages],
  );

  const handleRemove = useCallback(
    (id: string) => {
      const index = images.findIndex((img) => img.id === id);
      if (index !== -1) removeImage(index);
    },
    [images, removeImage],
  );

  const handleReorder = useCallback(
    (from: number, to: number) => reorderImages(from, to),
    [reorderImages],
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo]);

  return (
    <main className="text-text container mx-auto mt-16 mb-16 px-2 sm:mt-24 sm:mb-16 sm:px-4">
      <section className="relative rounded-[20px] border border-[color:color-mix(in_oklch,var(--theme-text)_10%,transparent)] bg-[linear-gradient(180deg,color-mix(in_oklch,var(--theme-background)_60%,transparent),color-mix(in_oklch,var(--theme-background)_30%,transparent))] p-4 shadow-2xl backdrop-blur-2xl sm:rounded-[28px] sm:p-6 md:p-8 lg:p-10">
        <div
          className="absolute inset-0 -z-10 rounded-[20px] bg-[radial-gradient(1200px_600px_at_10%_-10%,rgba(168,149,255,0.28),rgba(255,255,255,0)_60%),radial-gradient(1200px_600px_at_110%_110%,rgba(255,160,140,0.35),rgba(255,255,255,0)_60%)] sm:rounded-[28px]"
          aria-hidden
        />

        {/* Hidden file input for "Add Photos" in GridOptimization */}
        <input
          ref={addPhotosInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) void addImages(files);
            e.target.value = "";
          }}
        />

        <header className="mb-6 flex flex-col gap-1">
          <h1 className="font-display text-3xl sm:text-4xl">
            Collage <span className="text-gradient">Maker</span>
          </h1>
          <p className="text-sm opacity-60 sm:text-base">
            Create a collage in four simple steps — everything stays in your
            browser.
          </p>
        </header>

        <EditorStepper
          currentStep={step}
          onStepChange={setStep}
          hasEnoughImages={images.length >= 2}
        />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-8">
          {/* Active step content */}
          <div className="min-w-0">
            {step === 1 && (
              <UploadStep
                images={thumbnails}
                onFiles={handleFiles}
                onReplace={handleReplaceFiles}
                onRemove={handleRemove}
                onClear={clearImages}
                onShuffle={shuffleImages}
                onSortChronologically={sortImagesChronologically}
                onReorder={handleReorder}
                onNext={() => setStep(2)}
              />
            )}

            {step === 2 && (
              <LayoutStep
                config={config}
                updateConfig={updateConfig}
                imageCount={images.length}
                gridInfo={gridInfo}
                onAddPhotos={handleAddPhotos}
                onRemovePhotos={handleRemoveN}
                onBack={() => setStep(1)}
                onNext={() => setStep(3)}
              />
            )}

            {step === 3 && (
              <CustomizeStep
                config={config}
                updateConfig={updateConfig}
                onFaceDetectorLoading={faceLoading}
                onFaceDetectorReady={faceReady}
                onFaceDetectorError={faceError ? faceErrorMsg : null}
                onEnsureFaceDetector={ensureLoaded}
                onBack={() => setStep(2)}
                onNext={() => setStep(4)}
              />
            )}

            {step === 4 && (
              <ExportStep
                config={config}
                updateConfig={updateConfig}
                imageCount={images.length}
                isGenerating={isGenerating}
                onExport={() => void exportCollage()}
                onBack={() => setStep(3)}
              />
            )}
          </div>

          {/* Persistent live preview */}
          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl sm:text-2xl">Live Preview</h2>
              <span className="rounded-full border border-current/10 px-2.5 py-1 text-[10px] uppercase tracking-wide opacity-50">
                {images.length} {images.length === 1 ? "photo" : "photos"}
              </span>
            </div>

            <CollageCanvas
              canvas={previewCanvas}
              isPreviewLoading={isPreviewLoading}
              isGenerating={isGenerating && !previewCanvas}
              progress={progress}
            />

            {images.length < 2 && (
              <p className="text-xs opacity-60">
                Add at least 2 photos to generate a preview and export a
                collage.
              </p>
            )}

            {/* Progress bar (visible even when canvas shows) */}
            {isGenerating && (
              <div>
                <div className="mb-1 text-xs opacity-60">
                  Rendering: {progress}%
                </div>
                <div
                  className="h-2 w-full rounded-full bg-white/10"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-[color:var(--theme-accent)] transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!canUndo}
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  className="flex flex-1 items-center justify-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs transition enabled:hover:bg-white/5 disabled:opacity-30 sm:px-4 sm:py-2 sm:text-sm"
                  onClick={() => undo()}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <polyline points="1 4 1 10 7 10" />
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                  Undo
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  aria-label="Redo"
                  title="Redo (Ctrl+Y)"
                  className="flex flex-1 items-center justify-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs transition enabled:hover:bg-white/5 disabled:opacity-30 sm:px-4 sm:py-2 sm:text-sm"
                  onClick={() => redo()}
                >
                  Redo
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <polyline points="23 4 23 10 17 10" />
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                  </svg>
                </button>
              </div>
              {previewCanvas && (
                <button
                  type="button"
                  className="w-full rounded-full border border-current/20 px-4 py-2 text-sm transition hover:bg-white/5"
                  onClick={refreshPreview}
                >
                  Refresh Preview
                </button>
              )}
            </div>

            <div className="h-px w-full bg-current/10" />
            <p className="text-xs opacity-50 sm:text-sm">
              All processing happens locally in your browser
            </p>
          </aside>
        </div>
      </section>
    </main>
  );
}
