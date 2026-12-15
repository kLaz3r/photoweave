"use client";

import { ImageUploader } from "./ImageUploader";
import { StepIntro } from "./StepIntro";
import { primaryButtonClass } from "./step-styles";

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
  onNext,
}: UploadStepProps) {
  const ready = images.length >= 2;

  return (
    <div>
      <StepIntro
        number="01"
        title="Upload photos"
        description="Drag your photos here. JPG, PNG, WebP, HEIC and other supported formats."
      />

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
