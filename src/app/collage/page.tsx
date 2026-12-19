"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { CollageConfig } from "~/lib/collage/config";
import { getTemplate } from "~/lib/collage/templates";
import { shouldIgnoreHistoryShortcut } from "~/lib/keyboard";
import { useCollage } from "~/hooks/useCollage";
import { useFaceDetector } from "~/hooks/useFaceDetector";
import { CollageCanvas } from "~/components/collage/CollageCanvas";
import {
  EditorStepper,
  type EditorStep,
} from "~/components/collage/EditorStepper";
import { UploadStep } from "~/components/collage/UploadStep";

function StepLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center rounded-2xl border border-current/10 p-6 text-sm opacity-60">
      {label}
    </div>
  );
}

// Steps beyond upload are loaded on demand so the first paint stays light.
const LayoutStep = dynamic(
  () =>
    import("~/components/collage/LayoutStep").then((m) => m.LayoutStep),
  { ssr: false, loading: () => <StepLoading label="Loading layouts…" /> },
);
const CustomizeStep = dynamic(
  () =>
    import("~/components/collage/CustomizeStep").then((m) => m.CustomizeStep),
  { ssr: false, loading: () => <StepLoading label="Loading customization…" /> },
);
const ExportStep = dynamic(
  () => import("~/components/collage/ExportStep").then((m) => m.ExportStep),
  { ssr: false, loading: () => <StepLoading label="Loading export options…" /> },
);
const CropDialog = dynamic(
  () => import("~/components/collage/CropDialog").then((m) => m.CropDialog),
  { ssr: false },
);

const TOOLBAR_BUTTON_CLASS =
  "rounded-full border border-current/20 px-3 py-1.5 text-xs transition hover:bg-white/5 disabled:opacity-30";

const STEP_TITLES: Record<EditorStep, string> = {
  1: "Upload photos",
  2: "Choose a layout",
  3: "Customize",
  4: "Export",
};

const SAMPLE_PHOTO_FILES = [
  "photo-1.webp",
  "photo-2.webp",
  "photo-3.webp",
  "photo-4.webp",
  "photo-5.webp",
  "photo-6.webp",
];

export default function CollagePage() {
  const [step, setStep] = useState<EditorStep>(1);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [cropImageId, setCropImageId] = useState<string | null>(null);
  const [samplesLoading, setSamplesLoading] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const stepPanelRef = useRef<HTMLDivElement>(null);
  const previousStepRef = useRef<EditorStep>(1);

  const {
    images,
    config,
    setConfig,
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
    clearImages,
    shuffleImages,
    sortImagesChronologically,
    exportCollage,
    cancelExport,
    saveProject,
    openSavedProject,
    exportProjectFile,
    importProjectFile,
    undo,
    redo,
    canUndo,
    canRedo,
    reorderImages,
    swapImages,
    rotateImage,
    setImageCrop,
    setImageCaption,
  } = useCollage();

  const {
    isLoading: faceLoading,
    isReady: faceReady,
    isError: faceError,
    error: faceErrorMsg,
    ensureLoaded,
  } = useFaceDetector();

  const selectedImage =
    images.find((img) => img.id === selectedImageId) ?? null;
  const cropImage = images.find((img) => img.id === cropImageId) ?? null;

  useEffect(() => {
    if (selectedImageId && !images.some((img) => img.id === selectedImageId)) {
      setSelectedImageId(null);
    }
  }, [images, selectedImageId]);

  useEffect(() => {
    if (cropImageId && !images.some((img) => img.id === cropImageId)) {
      setCropImageId(null);
    }
  }, [images, cropImageId]);

  const updateConfig = useCallback(
    (patch: Partial<CollageConfig>) => {
      setConfig({ ...config, ...patch });
    },
    [config, setConfig],
  );

  const activeTemplate = getTemplate(config.templateId);

  const handleShuffle = useCallback(() => {
    updateConfig({
      shuffleSeed: config.shuffleSeed >= 99999 ? 1 : config.shuffleSeed + 1,
    });
  }, [config.shuffleSeed, updateConfig]);

  const addPhotosInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const handleAddPhotos = useCallback(() => {
    addPhotosInputRef.current?.click();
  }, []);

  const handleUndo = useCallback(() => {
    undo();
    setAnnouncement("Undid the last change.");
  }, [undo]);

  const handleRedo = useCallback(() => {
    redo();
    setAnnouncement("Redid the last change.");
  }, [redo]);

  const handleUseSamples = useCallback(async () => {
    if (samplesLoading) return;
    setSamplesLoading(true);
    try {
      const files = await Promise.all(
        SAMPLE_PHOTO_FILES.map(async (name) => {
          const response = await fetch(`/samples/${name}`);
          if (!response.ok) {
            throw new Error(`Could not load sample photo ${name}.`);
          }
          const blob = await response.blob();
          return new File([blob], name, {
            type: blob.type || "image/webp",
            lastModified: Date.now(),
          });
        }),
      );
      await addImages(files);
      setAnnouncement("Sample photos added.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load sample photos.",
      );
    } finally {
      setSamplesLoading(false);
    }
  }, [addImages, samplesLoading]);

  const handleOpenSaved = useCallback(async () => {
    if (
      images.length > 0 &&
      !window.confirm(
        `Replace your current ${images.length} ${
          images.length === 1 ? "photo" : "photos"
        } with the saved project? You can undo this change afterwards.`,
      )
    ) {
      return;
    }
    await openSavedProject();
  }, [images.length, openSavedProject]);

  const handleProjectFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (
        images.length > 0 &&
        !window.confirm(
          `Replace your current ${images.length} ${
            images.length === 1 ? "photo" : "photos"
          } with this project file? You can undo this change afterwards.`,
        )
      ) {
        return;
      }
      await importProjectFile(file);
    },
    [images.length, importProjectFile],
  );

  // Move focus to the active step panel and announce step changes.
  useEffect(() => {
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;
    stepPanelRef.current?.focus();
    setAnnouncement(`Step ${step} of 4: ${STEP_TITLES[step]}`);
  }, [step]);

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
        previewUrl = URL.createObjectURL(img.thumbnailBlob ?? img.file);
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

  // Warn before refreshing or closing while there are unsaved changes.
  useEffect(() => {
    if (images.length === 0 || !hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [images.length, hasUnsavedChanges]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const isHistoryShortcut = mod && (key === "z" || key === "y");
      if (isHistoryShortcut) {
        // Let inputs handle their own text undo/redo and ignore shortcuts while
        // a modal dialog is open.
        if (shouldIgnoreHistoryShortcut(e.target, Boolean(cropImageId))) {
          return;
        }
        if (key === "z" && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
        } else {
          e.preventDefault();
          handleRedo();
        }
      } else if (e.key === "Escape" && !cropImageId) {
        setSelectedImageId(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleUndo, handleRedo, cropImageId]);

  return (
    <main
      id="main-content"
      className="text-text container mx-auto mt-16 mb-16 px-2 sm:mt-24 sm:mb-16 sm:px-4"
    >
      <section className="relative rounded-[20px] border border-[color:color-mix(in_oklch,var(--theme-text)_10%,transparent)] bg-[linear-gradient(180deg,color-mix(in_oklch,var(--theme-background)_60%,transparent),color-mix(in_oklch,var(--theme-background)_30%,transparent))] p-4 shadow-2xl backdrop-blur-2xl sm:rounded-[28px] sm:p-6 md:p-8 lg:p-10">
        <div
          className="absolute inset-0 -z-10 rounded-[20px] bg-[radial-gradient(1200px_600px_at_10%_-10%,rgba(168,149,255,0.28),rgba(255,255,255,0)_60%),radial-gradient(1200px_600px_at_110%_110%,rgba(255,160,140,0.35),rgba(255,255,255,0)_60%)] sm:rounded-[28px]"
          aria-hidden
        />

        <div className="sr-only" role="status" aria-live="polite">
          {announcement}
        </div>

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
        <input
          ref={projectInputRef}
          type="file"
          accept="application/json,.json,.photoweave"
          className="hidden"
          onChange={(e) => void handleProjectFileChange(e)}
        />

        <header className="mb-4 flex flex-col gap-1">
          <h1 className="font-display text-3xl sm:text-4xl">
            Collage <span className="text-gradient">Maker</span>
          </h1>
          <p className="text-sm opacity-60 sm:text-base">
            Create a collage in four simple steps — everything stays in your
            browser.
          </p>
        </header>

        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="mr-auto text-xs opacity-50">
            Project — saved locally on this device, never uploaded
            {hasUnsavedChanges && images.length > 0 && (
              <span className="ml-2 text-[color:var(--theme-accent)]">
                • Unsaved changes
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => void saveProject()}
            className={TOOLBAR_BUTTON_CLASS}
          >
            Save project
          </button>
          <button
            type="button"
            onClick={() => void handleOpenSaved()}
            className={TOOLBAR_BUTTON_CLASS}
          >
            Open saved
          </button>
          <button
            type="button"
            onClick={() => void exportProjectFile()}
            className={TOOLBAR_BUTTON_CLASS}
          >
            Export project file
          </button>
          <button
            type="button"
            onClick={() => projectInputRef.current?.click()}
            className={TOOLBAR_BUTTON_CLASS}
          >
            Import project file
          </button>
        </div>

        <EditorStepper
          currentStep={step}
          onStepChange={setStep}
          hasEnoughImages={images.length >= 2}
        />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,430px)] lg:gap-8">
          {/* Centerpiece: large interactive preview */}
          <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <CollageCanvas
              canvas={previewCanvas}
              blocks={previewBlocks}
              images={images}
              isPreviewLoading={isPreviewLoading}
              isGenerating={isGenerating && !previewCanvas}
              progress={progress}
              selectedImageId={selectedImageId}
              onSelectImage={setSelectedImageId}
              onSwapImages={swapImages}
              onRemoveImage={handleRemove}
            />

            {selectedImage ? (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[color:color-mix(in_oklch,var(--theme-accent)_45%,transparent)] bg-[color:var(--theme-accent)]/5 p-3">
                <span className="mr-auto max-w-full truncate text-xs opacity-70">
                  Selected: <span className="font-medium opacity-90">{selectedImage.file.name}</span>
                </span>
                {activeTemplate.features.heroPhoto && (
                  <button
                    type="button"
                    onClick={() =>
                      updateConfig({ heroImageId: selectedImage.id })
                    }
                    disabled={config.heroImageId === selectedImage.id}
                    className={[
                      TOOLBAR_BUTTON_CLASS,
                      config.heroImageId === selectedImage.id
                        ? "border-[color:var(--theme-accent)] text-[color:var(--theme-accent)]"
                        : "",
                    ].join(" ")}
                  >
                    {config.heroImageId === selectedImage.id
                      ? "Main photo ✓"
                      : "Set as main"}
                  </button>
                )}
                {activeTemplate.features.captions && (
                  <input
                    key={`${selectedImage.id}:${selectedImage.caption ?? ""}`}
                    type="text"
                    defaultValue={selectedImage.caption ?? ""}
                    placeholder="Add caption..."
                    aria-label="Photo caption"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onBlur={(e) => {
                      if (e.target.value !== (selectedImage.caption ?? "")) {
                        setImageCaption(selectedImage.id, e.target.value);
                      }
                    }}
                    className="w-36 rounded-full border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none focus:border-[color:var(--theme-accent)]"
                  />
                )}
                <button
                  type="button"
                  aria-label="Rotate left"
                  title="Rotate photo 90° counter-clockwise"
                  onClick={() => rotateImage(selectedImage.id, -90)}
                  className={TOOLBAR_BUTTON_CLASS}
                >
                  ↺ Rotate left
                </button>
                <button
                  type="button"
                  aria-label="Rotate right"
                  title="Rotate photo 90° clockwise"
                  onClick={() => rotateImage(selectedImage.id, 90)}
                  className={TOOLBAR_BUTTON_CLASS}
                >
                  ↻ Rotate right
                </button>
                <button
                  type="button"
                  onClick={() => setCropImageId(selectedImage.id)}
                  className={TOOLBAR_BUTTON_CLASS}
                >
                  Adjust crop
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(selectedImage.id)}
                  className={`${TOOLBAR_BUTTON_CLASS} border-red-500/30 text-red-400 hover:bg-red-500/10`}
                >
                  Remove
                </button>
                <button
                  type="button"
                  aria-label="Clear selection"
                  title="Clear selection (Esc)"
                  onClick={() => setSelectedImageId(null)}
                  className={TOOLBAR_BUTTON_CLASS}
                >
                  ×
                </button>
              </div>
            ) : (
              <p className="text-xs opacity-50">
                Tip: Click a photo in the preview to rotate, crop or remove it.
                Drag one photo onto another — or use the arrow keys on a focused
                photo — to swap their positions.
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canUndo}
                aria-label="Undo"
                aria-keyshortcuts="Control+Z Meta+Z"
                title="Undo (Ctrl/Cmd+Z)"
                className="flex flex-1 items-center justify-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs transition enabled:hover:bg-white/5 disabled:opacity-30 sm:px-4 sm:py-2 sm:text-sm"
                onClick={handleUndo}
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
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
                title="Redo (Ctrl/Cmd+Shift+Z or Ctrl+Y)"
                className="flex flex-1 items-center justify-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs transition enabled:hover:bg-white/5 disabled:opacity-30 sm:px-4 sm:py-2 sm:text-sm"
                onClick={handleRedo}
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs opacity-50">
              <span>
                All processing happens locally in your browser
              </span>
              {images.length < 2 && (
                <span>Add at least 2 photos to preview and export.</span>
              )}
            </div>
          </div>

          {/* Active step content */}
          <div
            ref={stepPanelRef}
            tabIndex={-1}
            role="region"
            aria-label={`Step ${step} of 4: ${STEP_TITLES[step]}`}
            className="min-w-0 outline-none"
          >
            {step === 1 && (
              <UploadStep
                images={thumbnails}
                uploadProgress={uploadProgress}
                onFiles={handleFiles}
                onReplace={handleReplaceFiles}
                onRemove={handleRemove}
                onClear={clearImages}
                onShuffle={shuffleImages}
                onSortChronologically={sortImagesChronologically}
                onReorder={handleReorder}
                onUseSamples={() => void handleUseSamples()}
                samplesLoading={samplesLoading}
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
                onShuffle={handleShuffle}
                onBack={() => setStep(1)}
                onNext={() => setStep(3)}
              />
            )}

            {step === 3 && (
              <CustomizeStep
                config={config}
                updateConfig={updateConfig}
                imageOptions={images.map((img) => ({
                  id: img.id,
                  name: img.file.name,
                }))}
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
                progress={progress}
                lastExport={lastExport}
                onExport={() => void exportCollage()}
                onCancelExport={cancelExport}
                onBack={() => setStep(3)}
              />
            )}
          </div>
        </div>
      </section>

      {cropImage && (
        <CropDialog
          image={cropImage}
          onApply={(crop) => {
            setImageCrop(cropImage.id, crop);
            setCropImageId(null);
          }}
          onCancel={() => setCropImageId(null)}
          onRotate={(delta) => rotateImage(cropImage.id, delta)}
        />
      )}
    </main>
  );
}
