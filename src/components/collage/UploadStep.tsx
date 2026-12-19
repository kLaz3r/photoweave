"use client";

import { ImageUploader } from "./ImageUploader";
import { StepIntro } from "./StepIntro";
import { primaryButtonClass, secondaryButtonClass } from "./step-styles";

interface UploadStepProps {
  images: Array<{ previewUrl: string; id: string; size?: number }>;
  uploadProgress: { completed: number; total: number } | null;
  onFiles: (files: File[]) => void;
  onReplace: (files: File[]) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onShuffle: () => void;
  onSortChronologically: () => void;
  onReorder: (from: number, to: number) => void;
  onUseSamples: () => void;
  samplesLoading?: boolean;
  onNext: () => void;
}

export function UploadStep({
  images,
  uploadProgress,
  onFiles,
  onReplace,
  onRemove,
  onClear,
  onShuffle,
  onSortChronologically,
  onReorder,
  onUseSamples,
  samplesLoading = false,
  onNext,
}: UploadStepProps) {
  const ready = images.length >= 2;

  return (
    <div>
      <StepIntro
        number="01"
        title="Upload photos"
        description="Drag your photos here. JPG, PNG, WebP, GIF and BMP are supported; HEIC/HEIF depends on your browser."
      />

      <p className="mb-4 text-xs leading-relaxed opacity-55">
        Photos stay on your device and are automatically downscaled to a
        working resolution (up to 3000 px on the longest edge for small sets,
        lower for large batches) to keep memory use in check. Using many
        high-resolution photos or very large export sizes uses more memory;
        if the browser struggles, try fewer photos or a smaller export size.
      </p>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/10 bg-white/[0.03] p-3 text-xs">
        <span className="opacity-60">
          Just exploring? Load a ready-made set of six sample photos.
        </span>
        <button
          type="button"
          onClick={onUseSamples}
          disabled={samplesLoading}
          className={`${secondaryButtonClass} text-xs disabled:opacity-50`}
        >
          {samplesLoading ? "Loading samples…" : "Try sample photos"}
        </button>
      </div>

      <ImageUploader
        images={images}
        uploadProgress={uploadProgress}
        onFiles={onFiles}
        onReplace={onReplace}
        onRemove={onRemove}
        onClear={onClear}
        onShuffle={onShuffle}
        onSortChronologically={onSortChronologically}
        onReorder={onReorder}
      />

      <div className="mt-6 flex flex-col gap-3 border-t border-current/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs opacity-60 sm:text-sm">
          {ready
            ? `${images.length} photos ready — arrange them below or continue to choose a layout.`
            : "Add at least 2 photos to build a collage."}
        </p>
        <button
          type="button"
          disabled={!ready}
          onClick={onNext}
          className={primaryButtonClass}
        >
          Continue to layout →
        </button>
      </div>
    </div>
  );
}
